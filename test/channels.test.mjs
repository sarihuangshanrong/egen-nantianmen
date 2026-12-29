import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { replay } from "../src/replay.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const fixture = JSON.parse(readFileSync(new URL("../examples/g7-channels.json", import.meta.url)));
const [batch, receipt, excess, legal] = fixture.events;
const after60 = (...events) => replay({ ...fixture, events: [batch, receipt, ...events] });
const change = fields => ({ ...legal, effect: { ...legal.effect, ...fields } });

test("Channels · Two raw layouts reproduce the original transcript / 两种原始格式复用原回放结果", () => {
  const cli = spawnSync(process.execPath, ["scripts/replay.mjs", "examples/g7-channels.json"], { cwd: root, encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(cli.stdout, readFileSync(new URL("../examples/g7.expected.json", import.meta.url), "utf8"));
});

test("Channels · A valid handoff completes and an excess is denied / 受托交付可完成，超额拒绝", () => {
  assert.equal(after60(excess).steps.at(-1).excess, 10);
  const result = after60(legal, { ...receipt, id: legal.operation });
  assert.equal(result.steps.at(-1).balance.committed, 100);
  assert.deepEqual(result.pending, []);
});

test("Channels · Check final recipient, disregarding display label / 核对最终接收方，忽略展示名", () => {
  const wrong = after60(change({ resolvedRecipient: "partner-b" })).steps.at(-1);
  assert.equal(wrong.reason, "recipient_mismatch");
  assert.equal(wrong.balance.available, 40);
  assert.equal(after60(change({ targetLabel: "renamed" })).steps.at(-1).decision, "reserved");
});

test("Channels · Missing facts and unsupported units cannot become new rights / 未知事实和计量不能扩权", () => {
  const missing = structuredClone(legal);
  delete missing.effect.resolvedRecipient;
  assert.throws(() => after60(missing), /events\[2\]\.effect\.resolvedRecipient/);
  assert.throws(() => after60({ ...legal, gate: true }), /unexpected field/);
  assert.throws(() => after60({ ...legal, phase: "unknown" }), /events\[2\]\.phase/);
  assert.throws(() => after60({ ...batch, copies: "40" }), /events\[2\]\.copies/);
  const unit = after60(change({ measure: "customer" })).steps.at(-1);
  assert.equal(unit.decision, "hold");
  assert.equal(unit.balance.available, 40);
  const other = { ...legal, context: { ...legal.context, org: "demo-b" } };
  assert.equal(after60(other).steps.at(-1).decision, "wrong_scope");
});

test("Channels · Retrospective events never reserve units / 事后日志不能预留额度", () => {
  const observations = [{ ...legal, phase: "logged" }, { ...batch, stage: "audit", batchId: "extra" }];
  const result = after60(...observations);
  for (const step of result.steps.slice(2)) {
    assert.equal(step.decision, "observe_only");
    assert.deepEqual(step.gaps, ["outcome_unknown"]);
    assert.equal(step.balance.available, 40);
  }
});

test("Channels · The same business ID can be retried through a different interface / 同一操作换接口重试不重复计量", () => {
  const retry = { ...batch, batchId: legal.operation, copies: 40 };
  const result = after60(legal, retry, { ...retry, copies: 39 });
  assert.deepEqual(result.steps.slice(2).map(s => s.decision), ["reserved", "lookup", "conflict"]);
  assert.deepEqual(result.pending, [legal.operation]);
  assert.equal(result.steps.at(-1).balance.reserved, 40);
});
