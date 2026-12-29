import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { observe } from "../src/observer.mjs";

const fixture = name => JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
const mixed = fixture("observer");
const [request, receipt, denied] = mixed.events;
const report = (...events) => observe({ ...mixed, events });

test("Observer · A denial without enforcement evidence never counts as prevention / 拒绝不等于已阻止", () => {
  const result = observe(mixed);
  assert.equal(result.confirmedUnits, 60);
  assert.equal(result.reservedUnits, 25);
  assert.equal(result.availableUnits, 15);
  assert.equal(result.verifiedPreventions, null);
  assert.deepEqual(result.denials, [2, 3]);
  assert.deepEqual(result.observations, [4]);
  assert.deepEqual(result.confirmed, [{ id: "op-01", units: 60, requestIndex: 0, evidenceIndex: 1 }]);
  assert.deepEqual(result.pending, [{ id: "op-05", units: 25, requestIndex: 5 }]);
  assert.equal(result.trace[3].effect.recipient, "partner-b");
  assert.equal(result.trace[2].source, "queue");
  assert.equal(result.trace[2].effect.units, 50);
  assert.equal(result.trace[6].requestIndex, 5);
  for (const row of result.trace) {
    assert.equal(row.path, "$.events[" + row.index + "]");
    assert.deepEqual(row.input, mixed.events[row.index]);
  }
});

test("Observer · Untrusted or foreign receipts cannot replace local evidence / 未核实回执不改变归属", () => {
  const result = report(request, { ...receipt, tenant: "other" }, { ...receipt, source: "other" });
  assert.equal(result.confirmedUnits, 0);
  assert.equal(result.trace[1].requestIndex, undefined);
  assert.equal(result.pending.length, 1);
  assert.equal(result.pending[0].requestIndex, 0);
});

test("Observer · Duplicates, retries and closed disputes use a single final outcome / 已复核结果只计一次", () => {
  const result = report(request, receipt, request, receipt, denied);
  assert.equal(result.confirmedUnits, 60);
  assert.equal(result.confirmed.length, 1);
  const reviewed = observe(fixture("reconcile"));
  assert.equal(reviewed.confirmedUnits, 100);
  assert.equal(reviewed.confirmed[0].evidenceIndex, 2);
  assert.equal(reviewed.confirmed[0].requestIndex, 1);
  assert.deepEqual(reviewed.disputes, []);
  assert.deepEqual(reviewed.pending, []);
  assert.equal(observe(fixture("queue")).confirmedUnits, 100);
});

test("Observer · Contested quantities are excluded from confirmed totals / 争议发生时撤回已确认结论", () => {
  const dispute = { ...receipt, state: "never_executed" };
  const result = report(request, receipt, dispute);
  assert.equal(result.confirmedUnits, 0);
  assert.equal(result.availableUnits, null);
  assert.equal(result.balance.committed, 60);
  assert.equal(result.disputes[0].id, "op-01");
  assert.deepEqual(result.disputes[0].eventIndexes, [0, 1, 2]);
  assert.deepEqual(report(receipt).disputes[0].eventIndexes, [0]);
});

test("Observer · A correction can also retract previous evidence / 更正为未执行后不计入已交付", () => {
  const review = fixture("reconcile");
  const [early, original, decision] = review.events;
  const result = observe({ ...review, events: [original, early,
    { ...early, state: "never_executed" }, { ...decision, state: "never_executed" }] });
  assert.equal(result.confirmedUnits, 0);
  assert.deepEqual(result.confirmed, []);
  assert.deepEqual(result.released, [{ id: original.id, units: 60, requestIndex: 0, evidenceIndex: 3 }]);
  assert.equal(result.availableUnits, 100);
});

test("Observer · CLI emits a deterministic read-only report / 只读命令稳定输出且拒绝写入参数", () => {
  const cli = (...args) => spawnSync(process.execPath, ["scripts/observer.mjs", ...args],
    { cwd: new URL("../", import.meta.url), encoding: "utf8" });
  const result = cli("examples/observer.json");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), observe(mixed));
  assert.equal(cli().stdout, result.stdout);
  const bad = cli("--store", "unsafe", "examples/observer.json");
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, "");
  assert.throws(() => observe({ ...mixed, events: [request, null] }), /events\[1\]/);
});
