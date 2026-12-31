import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";

const cwd = new URL("../", import.meta.url);
function fixture(t) {
  const state = mkdtempSync(join(tmpdir(), "ntm-sample-"));
  t.after(() => rmSync(state, { recursive: true, force: true }));
  return state;
}

test("CLI streams distinct alerts once and reports evidence after restart / 告警与重启", t => {
  const state = fixture(t);
  const run = (...args) => spawnSync(process.execPath, ["scripts/agent.mjs", "--state", state, ...args],
    { cwd, encoding: "utf8" });
  const read = () => {
    const result = run("--demo", "--once");
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim().split("\n").map(JSON.parse);
  };
  const first = read();
  assert.deepEqual(first.map(item => item.type), ["alert", "alert", "source", "snapshot"]);
  assert.equal(first[0].mode, "demo");
  assert.equal(first[0].records, 216);
  assert.equal(first[0].median, 24);
  const second = read();
  assert.deepEqual(second.map(item => item.type), ["source", "snapshot"]);
  assert.equal(second.at(-1).accepted, 23);
  assert.deepEqual(second.at(-1).alerts.map(a => a.hits), [2, 2]);
  assert.equal(run("--demo", "--input", "other").status, 2);
  assert.equal(run("--demo", "--port", "0.0.0.0").status, 2);
});

test("A running process reads a later audit append without business callbacks / 异步增量读取", { timeout: 12000 }, async t => {
  const state = fixture(t);
  const input = join(state, "copy.ndjson");
  const rows = readFileSync(new URL("examples/audit.ndjson", cwd), "utf8").split("\n");
  writeFileSync(input, rows.slice(0, 7).join("\n") + "\n");
  const p = spawn(process.execPath, ["scripts/agent.mjs", "--input", input, "--state", state], { cwd });
  t.after(async () => {
    if (p.exitCode === null && !p.signalCode) {
      const done = once(p, "exit");
      p.kill();
      await done;
    }
  });
  const lines = createInterface({ input: p.stdout });
  for await (const line of lines) {
    const row = JSON.parse(line);
    if (row.type === "source") {
      assert.equal(row.accepted, 7);
      appendFileSync(input, rows[18] + "\n");
    } else {
      assert.equal(row.mode, "file");
      assert.equal(row.rule, "volume_spike");
      assert.equal(row.id, "audit-0019");
      assert.equal(row.median, 24);
      return;
    }
  }
  assert.fail("Agent stopped before reading the append");
});

test("Task CLI emits 3 distinct outcomes and persists them / 三种结论与重启恢复", t => {
  const state = fixture(t);
  const run = (...args) => spawnSync(process.execPath, ["scripts/agent.mjs", "--state", state, "--once", ...args],
    { cwd, encoding: "utf8" });
  const read = () => {
    const result = run("--tasks");
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim().split("\n").map(JSON.parse);
  };
  const first = read().filter(row => row.type === "chain");
  assert.deepEqual(first.map(row => row.verdict), ["aligned", "review", "unknown"]);
  assert.deepEqual(first[1].path.map(e => e.id), ["01", "02", "03", "04"]);
  assert.equal(first[2].missing, "02");
  const second = read();
  assert.equal(second.filter(row => row.type === "chain").length, 0);
  assert.equal(second.at(-1).chains.length, 3);
  assert.equal(run("--tasks", "--intents", "examples/intents.json").status, 2);
});

test("Running workers catch up without dropping unknowns or notifying on a match", () => {
  const run = spawnSync(process.execPath, ["scripts/monitor-lag.mjs", "--smoke"],
    { cwd, encoding: "utf8", timeout: 35000 });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const results = JSON.parse(run.stdout);
  assert.deepEqual(results.map(r => r.mode), ["empty", "audit", "notifications"]);
  assert.ok(results[1].minPrefixBytes >= 1024 * 1024);
  for (const r of results) {
    const unknown = r.mode === "notifications" ? 64 : 0;
    assert.deepEqual([r.trials, r.aligned, r.review, r.unknown, r.confirmed], [1, 1, 1, unknown, unknown + 1]);
    assert.equal(r.duplicateReceipts + r.duplicateFindings + r.pending + r.pendingBytes, 0);
  }
});
