import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitor } from "../src/monitor.mjs";

const intent = { tenant: "north", task: "report", initiator: "alice", artifact: "month-11", recipient: "finance" };
const step = (id, actor, tool, action, extra = {}) => ({
  v: 2, tenant: "north", task: "report", artifact: "month-11", result: "allowed",
  at: "2026-01-01T00:00:00.000Z", id, actor, tool, action, ...extra
});
const read = step("1", "alice", "vault", "read");
const hand = step("2", "alice", "runner", "delegate", { parent: "1", to: "bot" });
const pass = step("3", "bot", "queue", "delegate", { parent: "2", to: "worker" });
const send = step("4", "worker", "mail", "deliver", { parent: "3", recipient: "finance" });
const drift = { ...send, recipient: "partner-b" };

function fixture(t, intents = [intent]) {
  const state = mkdtempSync(join(tmpdir(), "ntm-links-"));
  const input = join(state, "feed");
  writeFileSync(input, "");
  const options = { input, state, intents };
  let m = monitor(options);
  t.after(() => { m.close(); rmSync(state, { recursive: true, force: true }); });
  return {
    get m() { return m; },
    restart() { m.close(); m = monitor(options); },
    add(...events) {
      appendFileSync(input, events.map(e => JSON.stringify(e) + "\n").join(""));
      return m.poll();
    }, options
  };
}

test("Same locally allowed calls, different end recipient / 逐步获准仍可偏离任务", t => {
  const f = fixture(t);
  const normal = f.add(read, hand, pass, send);
  assert.equal(normal[0].verdict, "aligned");
  const [risk] = f.add({ ...drift, id: "5" });
  assert.equal(risk.verdict, "review");
  assert.equal(risk.reason, "recipient_mismatch");
  assert.equal(risk.expected.recipient, "finance");
  assert.equal(risk.actual.recipient, "partner-b");
  assert.deepEqual(risk.path.map(e => e.tool), ["vault", "runner", "queue", "mail"]);
  assert.equal(f.m.view().profiles.length, 0);
  assert.deepEqual(f.add(pass, send, hand), []);
  assert.equal(f.m.view().duplicates, 3);
});

test("No inference across tasks or tenants, late parent restores a path / 证据迟到可修订", t => {
  const f = fixture(t);
  const [gap] = f.add(drift, pass, read, { ...hand, task: "other" }, { ...hand, tenant: "south" });
  assert.equal(gap.verdict, "unknown");
  assert.equal(gap.missing, "2");
  f.restart();
  const [linked] = f.add(hand);
  assert.equal(linked.verdict, "review");
  assert.equal(linked.revision, 2);
  assert.equal(linked.previous, "unknown");
  const [conflict] = f.add({ ...hand, to: "other" });
  assert.equal(conflict.verdict, "unknown");
  assert.equal(conflict.reason, "conflicting_id");
  f.restart();
  assert.equal(f.m.view().chains[0].revision, 3);
  assert.deepEqual(f.add(hand), []);
});

test("No inferred identity, artifact, chronology or cyclic parent / 拒绝拼接不可信链路", t => {
  const f = fixture(t);
  const results = f.add(read, hand, pass, { ...send, actor: "alice" },
    { ...send, id: "5", artifact: "other" }, { ...send, id: "6", at: "2025-12-31T23:59:59.000Z" },
    { ...pass, id: "7", actor: "worker", parent: "7" }, { ...send, id: "8", parent: "7" });
  assert.deepEqual(results.map(r => r.reason), ["actor_gap", "artifact_gap", "time_conflict", "cycle"]);
  assert(results.every(r => r.verdict === "unknown"));
});

test("Audit payload cannot supply or rewrite an independent task intent / 事件不能自证授权", t => {
  const f = fixture(t, []);
  const [gap] = f.add(read, hand, pass, { ...drift, expected: "partner-b" }, drift);
  assert.equal(gap.reason, "missing_intent");
  assert.equal(f.m.view().invalid, 1);
  f.m.close();
  assert.throws(() => monitor({ ...f.options, intents: [intent] }), /intent/i);
  assert.throws(() => monitor({ ...f.options, intents: [intent, intent] }), /duplicate/i);
});

test("Coverage separates unseen tasks, unresolved chains and revised deliveries / 完整分母", t => {
  const f = fixture(t, [intent, { ...intent, task: "silent" }]);
  assert.equal(f.m.view().coverage.withoutDelivery, 2);
  f.add(read, pass, send, { ...drift, id: "5" });
  assert.deepEqual(f.m.view().coverage, { intents: 2, withoutDelivery: 1, aligned: 0, review: 0, unknown: 2 });
  f.add(hand);
  f.restart();
  assert.deepEqual(f.m.view().coverage, { intents: 2, withoutDelivery: 1, aligned: 1, review: 1, unknown: 0 });
  f.add({ ...hand, actor: "other" });
  assert.deepEqual(f.m.view().coverage, { intents: 2, withoutDelivery: 1, aligned: 0, review: 0, unknown: 2 });
});

test("A partial task never borrows its missing parent from time proximity / 同时发生不能代替委托", t => {
  const f = fixture(t);
  const [gap] = f.add(read, { ...hand, id: "near" }, pass, drift);
  assert.equal(gap.reason, "missing_parent");
  assert.equal(gap.missing, "2");
  assert.equal(gap.actual.recipient, "partner-b");
  assert.equal(gap.actual.initiator, undefined);
});

test("Depth is bounded and tool names carry no policy meaning / 深度上限与工具迁移", t => {
  const f = fixture(t);
  const hops = Array.from({ length: 31 }, (_, i) =>
    ({ ...hand, tool: "new-runtime", id: "h" + i, to: "alice", parent: i ? "h" + (i - 1) : "1" }));
  const [good, gap] = f.add(read, ...hops, { ...send, actor: "alice", parent: "h29" },
    { ...send, actor: "alice", id: "end", parent: "h30" });
  assert.equal(good.verdict, "aligned");
  assert.equal(gap.reason, "depth_limit");
});
