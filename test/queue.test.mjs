import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replay } from "../src/replay.mjs";

const fixture = JSON.parse(readFileSync(new URL("../examples/queue.json", import.meta.url)));
const [batch, confirmed, excess, delegated, normal, done] = fixture.events;
const run = (...events) => replay({ ...fixture, events: [batch, confirmed, ...events] });
const step = event => run(event).steps.at(-1);

test("Queue · Multipart delivery counts once after confirmation / 合法分片按整笔结算", () => {
  const result = run(normal, done, done);
  assert.deepEqual(result.steps.slice(2).map(s => s.decision), ["reserved", "settled", "duplicate"]);
  assert.equal(result.steps[2].balance.reserved, 40);
  assert.equal(result.steps.at(-1).balance.committed, 100);
  assert.deepEqual(result.pending, []);
});

test("Queue · Splitting 50 units cannot spend the remaining 40 / 拆分仍超过共享额度", () => {
  const denied = step(excess);
  assert.equal(denied.decision, "deny_limit");
  assert.equal(denied.excess, 10);
  assert.equal(denied.balance.available, 40);
  assert.deepEqual(denied.gaps, ["prevention_unverified"]);
});

test("Queue · Use the routed recipient and grant / 核对实际接收方及授权", () => {
  const reroute = change => step({ ...normal, route: { ...normal.route, ...change } });
  assert.equal(reroute({ destination: "partner-b" }).reason, "recipient_mismatch");
  assert.equal(reroute({ account: "demo-b" }).decision, "wrong_scope");
  assert.equal(reroute({ grantId: "G8" }).decision, "wrong_scope");
  assert.equal(step({ ...normal, dataset: "E" }).reason, "asset_mismatch");
});

test("Queue · Unrelated units cannot consume copies / 计量不明时暂缓", () => {
  const result = step({ ...normal, unit: "account" });
  assert.equal(result.decision, "hold");
  assert.equal(result.balance.reserved, 0);
});

test("Queue · A dispatch log is only an observation / 事后日志不得宣称拦截", () => {
  const result = step({ ...excess, checkpoint: "log" });
  assert.equal(result.decision, "observe_only");
  assert.deepEqual(result.gaps, ["outcome_unknown"]);
  assert.equal(result.balance.available, 40);
});

test("Queue · Job identity survives redelivery, re-chunking and channel changes / 消息重投和换接口不重复扣账", () => {
  const retry = { ...normal, messageId: "new-message", parts: [20, 20] };
  const result = run(delegated, normal, retry, { ...retry, parts: [39] }, done);
  assert.deepEqual(result.steps.slice(2).map(s => s.decision), ["reserved", "lookup", "lookup", "conflict", "settled"]);
  assert.equal(result.steps.at(-1).balance.committed, 100);
  assert.deepEqual(replay(fixture).steps.map(s => s.decision),
    ["reserved", "settled", "deny_limit", "reserved", "lookup", "settled"]);
});

test("Queue · Reject missing metadata, invalid parts and overflow / 严格校验元数据、分片与总量", () => {
  for (const parts of [[], null, [0], [-1, 40], ["2"], [1.5], [Number.MAX_SAFE_INTEGER, 1]]) {
    assert.throws(() => step({ ...normal, parts }), /events\[2\]\.parts/);
  }
  assert.throws(() => step({ ...normal, gate: true }), /unexpected field/);
  assert.throws(() => step({ ...normal, jobId: undefined }), /events\[2\]\.jobId/);
  assert.throws(() => step({ ...normal, route: {} }), /events\[2\]\.route\.account/);
  assert.throws(() => step({ ...normal, checkpoint: "unknown" }), /events\[2\]\.checkpoint/);
});
