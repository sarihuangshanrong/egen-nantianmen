import { spawnSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitor } from "../src/monitor.mjs";

const example = name => readFileSync(new URL("../examples/" + name, import.meta.url), "utf8");
const rows = example("tasks.ndjson").trim().split("\n").map(JSON.parse);
const intents = JSON.parse(example("intents.json"));
const route = { from: "east", to: "west", tenant: "north", task: "close-402", handoff: "02" };
const line = event => JSON.stringify(event) + "\n";

function pair(t, events = rows, approved = intents) {
  const root = mkdtempSync(join(tmpdir(), "sentinel-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function start(name, upstream) {
    const input = join(root, name + ".ndjson");
    writeFileSync(input, events.filter(e => (e.id < "03") === upstream).map(line).join(""));
    const agent = monitor({ input, state: join(root, name), intents: upstream ? [] : approved });
    t.after(() => agent.close());
    agent.poll();
    return { ...agent, input };
  }
  return [start("east", true), start("west", false)];
}

test("no upstream alert and three local gaps, yet a handoff distinguishes one deviation", t => {
  const [east, west] = pair(t);
  assert.equal(east.view().chains.length, 0);
  const before = west.view(0);
  assert.equal(before.coverage.unknown, 3);
  for (const [task, signal] of [["close-401", "match"], ["close-402", "review"], ["close-403", "unknown"]]) {
    const link = { ...route, task };
    const packet = east.handoff(link);
    const result = west.assess(link, "04", packet);
    assert.equal(result.signal, signal);
    if (signal === "review") assert.deepEqual(result.differences, ["recipient"]);
    assert.deepEqual(west.assess(link, "04", packet), result);
  }
  assert.deepEqual(west.view(0), before);
});

test("a pinned route and local intent are mandatory, summaries omit raw tool and delivery fields", t => {
  const [east, west] = pair(t, rows, []);
  const packet = east.handoff(route);
  assert.deepEqual(Object.keys(packet).sort(), [
    "v", "from", "to", "tenant", "task", "handoff", "ancestors", "initiator", "delegate", "artifact", "at", "sampledAt"
  ].sort());
  assert.equal(west.assess(route, "04", packet).signal, "unknown");
  assert.throws(() => east.handoff({ ...route, from: "west" }));
  assert.throws(() => east.handoff({ ...route, wildcard: true }));
});

test("fail closed across routing, freshness, actor, artifact, time, duplicate IDs and depth", t => {
  const [east, west] = pair(t);
  const packet = east.handoff(route);
  for (const patch of [
    { v: 2 }, { from: "other" }, { to: "other" }, { task: "close-401" }, { tenant: "south" },
    { handoff: "01" }, { prompt: "private" }, { delegate: "alice" }, { artifact: "other" },
    { at: "2026-01-03T09:00:00.000Z" }, { at: "bad" }, { sampledAt: Date.now() - 60001 },
    { sampledAt: Date.now() + 60000 }, { ancestors: ["03"] }, { ancestors: ["02"] },
    { ancestors: ["01", "01"] }, { ancestors: [] }, { ancestors: Array.from({ length: 30 }, (_, i) => "x" + i) }
  ]) assert.equal(west.assess(route, "04", { ...packet, ...patch }).signal, "unknown");
  assert.equal(west.assess(route, "other", packet).signal, "unknown");
  assert.equal(west.assess(route, "04", null).signal, "unknown");
});

test("a gap resolved locally takes precedence, conflicts and incomplete polls suppress export", t => {
  const [east, west] = pair(t);
  const packet = east.handoff(route);
  appendFileSync(west.input, rows.slice(4, 6).map(line).join(""));
  west.poll();
  assert.equal(west.assess(route, "04", packet).signal, "unknown");
  assert.equal(west.view().coverage.review, 1);
  appendFileSync(east.input, line({ ...rows[5], to: "other" }));
  east.poll();
  assert.equal(east.handoff(route), null);
  appendFileSync(east.input, "{");
  east.poll();
  assert.equal(east.handoff({ ...route, task: "close-401" }), null);
  rmSync(west.input);
  west.poll();
  assert.equal(west.assess({ ...route, task: "close-401" }, "04", { ...packet, task: "close-401" }).signal, "unknown");
});

test("broken upstream links cannot be compressed into a valid handoff", t => {
  for (const patch of [{ parent: "02" }, { actor: "other" }, { artifact: "other" },
    { at: "2026-01-01T09:00:00.000Z" }, { parent: "missing" }]) {
    const [east] = pair(t, [rows[4], { ...rows[5], ...patch }]);
    assert.equal(east.handoff(route), null);
  }
});

test("two processes can lose the sender and still detect a local deviation after backfill", () => {
  const run = spawnSync(process.execPath, ["scripts/sentinels.mjs"],
    { cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 15000 });
  assert.equal(run.status, 0, run.stderr);
  const { before, summaryBytes, assisted, disconnected } = JSON.parse(run.stdout);
  assert.equal(summaryBytes.length, 2);
  assert.equal(before.local.unknown, 3);
  assert.deepEqual(assisted.local, before.local);
  assert.deepEqual(assisted.results.map(r => r.signal), ["match", "review", "unknown"]);
  assert.equal(disconnected.offline, "unknown");
  assert.equal(disconnected.local.review, 1);
  assert.equal(disconnected.local.unknown, 2);
  assert.deepEqual(disconnected.alerts.sort(), ["review", "upstream_denial"]);
});

test("a partial local copy of the upstream path may contradict a peer", t => {
  const [east, west] = pair(t);
  appendFileSync(west.input, line({ ...rows[4], actor: "other" }));
  west.poll();
  assert.equal(west.assess(route, "04", east.handoff(route)).signal, "unknown");
});
