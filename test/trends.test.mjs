import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { trends } from "../src/trends.mjs";

const cli = (...args) => spawnSync(process.execPath, ["scripts/trends.mjs", ...args],
  { cwd: new URL("../", import.meta.url), encoding: "utf8" });
const fixture = JSON.parse(readFileSync(new URL("../examples/observer.json", import.meta.url)));
const [first, receipt, excessive, mismatch, logged] = fixture.events;
const windowed = (...windows) => ({
  version: 1, start: "2026-12-01T00:00:00.000Z", windowSeconds: 3600, grant: fixture.grant, windows
});
const analyze = (...windows) => trends(windowed(...windows)).windows;

test("Trends · More denials at constant share versus a genuine increase in share / 流量对照", () => {
  const output = cli();
  assert.equal(output.status, 0, output.stderr);
  assert.equal(output.stdout, cli("examples/trends.json").stdout);
  const { windows } = JSON.parse(output.stdout);
  assert.deepEqual(windows.map(w => w.newOperations), [4, 8, 8]);
  assert.deepEqual(windows.map(w => w.denied), [1, 2, 4]);
  assert.deepEqual(windows.map(w => w.denialShare), [0.25, 0.25, 0.5]);
  assert.deepEqual(windows.map(w => w.change), [
    null, { newOperations: "up", denialShare: "flat" }, { newOperations: "flat", denialShare: "up" }
  ]);
  assert.equal(windows[0].end, windows[1].start);
  assert.equal(windows[1].end, windows[2].start);
});

test("Trends · Resplit retries and repeated denials do not inflate demand / 跨窗口重试去重", () => {
  const retry = { ...excessive, parts: [20, 15, 15], messageId: "msg-later" };
  const [before, after] = analyze([first, receipt, excessive], [retry, first, mismatch]);
  assert.equal(before.newOperations, 2);
  assert.equal(before.denied, 1);
  assert.equal(after.newOperations, 1);
  assert.equal(after.denied, 1);
  assert.equal(after.retries, 2);
  assert.equal(after.requests[0].firstSeen, "$.windows[0][2]");
  assert.equal(after.requests[1].firstSeen, "$.windows[0][0]");
  assert.equal(after.requests[2].path, "$.windows[1][2]");
});

test("Trends · One ledger across windows, with receipts outside the denominator / 授权跨窗口连续", () => {
  const [, next, empty, last] = analyze([first], [receipt, excessive], [], [mismatch]);
  assert.equal(next.denialShare, 1);
  assert.equal(next.requests[0].decision, "deny_limit");
  assert.equal(next.requests.length, 1);
  assert.equal(empty.denialShare, null);
  assert.equal(empty.change.denialShare, null);
  assert.equal(last.change.denialShare, null);
});

test("Trends · Missing checks or a changed effect make a comparison inconclusive / 缺失与变参", () => {
  const [before, missing, changed, units] = analyze(
    [first], [logged, excessive], [{ ...first, copies: 11 }, mismatch], [{ ...excessive, jobId: "op-X", unit: "bytes" }]
  );
  assert.equal(before.denialShare, 0);
  assert.equal(missing.denied, 1);
  assert.equal(missing.unknowns, 1);
  assert.equal(changed.unknowns, 1);
  assert.equal(changed.retries, 0);
  for (const w of [missing, changed, units]) {
    assert.equal(w.denialShare, null);
    assert.equal(w.change.denialShare, null);
  }
});

test("Trends · Repeated logs and new outcomes remain visible / 同一操作再次出现证据不足", () => {
  const [, again] = analyze([logged], [logged, mismatch]);
  assert.equal(again.unknowns, 1);
  assert.equal(again.denialShare, null);
  const release = { ...receipt, state: "never_executed" };
  const [, reversed] = analyze([first, excessive], [release, excessive, mismatch]);
  assert.equal(reversed.requests[0].decision, "reserved");
  assert.equal(reversed.requests[0].kind, "changed");
  assert.equal(reversed.change.denialShare, null);
});

test("Trends · Unrelated tenants stay separate, even for the same operation ID / 租户隔离", () => {
  const [before, after] = analyze([{ ...first, account: "other" }, mismatch], [first]);
  assert.equal(before.outsideScope, 1);
  assert.equal(before.denialShare, 1);
  assert.equal(after.denialShare, 0);
  assert.equal(after.change.denialShare, "down");
});

test("Trends · Reject malformed time bounds and unsupported command options / 校验窗口和参数", () => {
  const input = windowed([first], [mismatch]);
  for (const patch of [
    { start: "2026-02-30T00:00:00.000Z" }, { windowSeconds: 0 }, { windowSeconds: 1.2 },
    { windowSeconds: Number.MAX_SAFE_INTEGER }, { windows: [[first]] }, { windows: [[null], []] }
  ]) assert.throws(() => trends({ ...input, ...patch }));
  assert.equal(cli("--store").status, 1);
});
