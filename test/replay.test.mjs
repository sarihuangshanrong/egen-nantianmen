import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { replay } from "../src/replay.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const fixture = JSON.parse(readFileSync(join(root, "examples/g7.json"), "utf8"));
const [initial, settlement, attempt, allowed] = fixture.events;
const after60 = (...events) => replay({ ...fixture, events: [initial, settlement, ...events] });
const receipt = (state, other = {}) => ({ ...settlement, id: allowed.id, state, ...other });
const revoke = { type: "revoke", tenant: initial.tenant, root: initial.root, source: fixture.grant.source };
const run = (...args) => spawnSync(process.execPath, ["scripts/replay.mjs", ...args], { encoding: "utf8", cwd: root });

test("G7 · CLI output matches the reviewed transcript byte for byte, twice / 两次命令行回放与固定结果逐字节相同", () => {
  const expected = readFileSync(join(root, "examples/g7.expected.json"), "utf8");
  for (let i = 0; i < 2; i++) {
    const result = run("examples/g7.json");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, expected);
  }
});

test("G7 · Four independent decisions from the same balance / 同一余额的四个独立分支", () => {
  const cases = [
    [allowed, "reserved", "within_scope_and_limit", 40, "receipt_pending"],
    [attempt, "deny_limit", "limit_exceeded", 0, "prevention_unverified"],
    [{ ...attempt, units: 1, recipient: "partner-b" }, "deny_scope", "recipient_mismatch", 0, "prevention_unverified"],
    [{ ...attempt, gate: false }, "observe_only", "no_precommit_gate", 0, "outcome_unknown"]
  ];
  for (const [event, decision, reason, reserved, gap] of cases) {
    const result = after60(event);
    const step = result.steps.at(-1);
    assert.equal(step.decision, decision);
    assert.equal(step.reason, reason);
    assert.equal(step.excess, decision === "deny_limit" ? 10 : undefined);
    assert.deepEqual(step.gaps, [gap]);
    assert.deepEqual(step.balance, { committed: 60, reserved, available: 40 - reserved, revoked: false, frozen: false });
    assert.deepEqual(result.pending, reserved ? [allowed.id] : []);
  }
});

test("G7 · Revocation stops new work but preserves pending receipts / 撤权后仍对账", () => {
  const result = after60(allowed, revoke, allowed, attempt, receipt("committed"));
  assert.deepEqual(result.steps.slice(3).map(s => s.decision), ["revoked", "lookup", "deny_scope", "settled"]);
  assert.equal(result.steps.at(-2).reason, "grant_revoked");
  assert.equal(result.steps.at(-1).balance.committed, 100);
  assert.deepEqual(result.pending, []);
});

test("G7 · Unrelated tenants, grants and untrusted sources cannot settle or revoke / 限定租户、授权和来源", () => {
  for (const change of [{ tenant: "demo-b" }, { root: "G8" }, { source: "agent" }]) {
    const result = after60({ ...revoke, ...change }, allowed, receipt("never_executed", change));
    assert.equal(result.steps.at(-1).balance.revoked, false);
    assert.deepEqual(result.pending, [allowed.id]);
    assert.equal(result.steps.at(-1).balance.reserved, 40);
    assert.equal(result.steps.at(-1).gaps.length, 1);
  }
});

test("G7 · Retry, timeout, corrected facts and duplicates / 重试、超时、修正和去重", () => {
  const result = after60(allowed, receipt("timeout"), { ...allowed, source: "new" },
    { ...allowed, recipient: "new" }, receipt("never_executed"), receipt("never_executed"),
    { ...allowed, id: "new" });
  assert.deepEqual(result.steps.slice(3).map(s => s.decision),
    ["unresolved", "lookup", "conflict", "settled", "duplicate", "reserved"]);
  assert.deepEqual(result.steps.slice(3).map(s => s.balance.available), [0, 0, 0, 40, 40, 0]);
  assert.deepEqual(result.pending, ["new"]);
});

test("G7 · Contradictory or unmatched receipts freeze new reservations / 矛盾及未匹配回执冻结新预留", () => {
  for (const event of [receipt("committed", { id: "missing" }), { ...settlement, state: "never_executed" }]) {
    const result = after60(event, allowed);
    assert.deepEqual(result.steps.at(-2).gaps, ["reconciliation_required"]);
    assert.equal(result.steps.at(-1).decision, "hold");
    assert.equal(result.steps.at(-1).balance.frozen, true);
    assert.equal(result.steps.at(-1).balance.reserved, 0);
  }
});

test("G7 · Multiple positive and negative controls across limits and channel names / 不同额度与通道的合法及超额对照", () => {
  for (const limit of [61, 100, 1000, Number.MAX_SAFE_INTEGER]) {
    for (const source of ["direct", "agent", "new-tool"]) {
      const record = { ...fixture, grant: { ...fixture.grant, limit } };
      const propose = units => replay({ ...record, events: [initial, settlement, { ...attempt, units, source }] }).steps.at(-1);
      assert.equal(propose(limit - 60).decision, "reserved");
      assert.equal(propose(limit - 59).excess, 1);
    }
  }
});

test("Input contract · Reject missing, ambiguous or unsupported fields / 拒绝缺失、含糊或不支持的字段", () => {
  const modified = event => () => after60(event);
  for (const units of [0, -1, null, 1.5, "2", 2 ** 53]) {
    assert.throws(modified({ ...attempt, units }), /events\[2\]\.units/);
  }
  assert.throws(modified({ ...attempt, gate: "false" }), /events\[2\]\.gate/);
  assert.throws(modified({ ...attempt, active: true }), /unexpected field/);
  assert.throws(modified({ ...attempt, type: "constructor" }), /events\[2\]\.type/);
  assert.throws(modified({ ...attempt, id: " " }), /events\[2\]\.id/);
  assert.throws(modified({ ...settlement, state: "partial" }), /events\[2\]\.state/);
  assert.throws(() => replay({ ...fixture, version: 2 }), /version/);
  assert.throws(() => replay({ ...fixture, events: [] }), /events/);
  assert.throws(() => replay({ ...fixture, grant: { ...fixture.grant, limit: 0 } }), /grant.limit/);
  assert.throws(() => replay({ ...fixture, grant: { ...fixture.grant, receiptSource: fixture.grant.source } }), /receiptSource/);
});

test("CLI errors · No partial decisions when the last event is malformed / 坏输入不输出部分决定", t => {
  const dir = mkdtempSync(join(tmpdir(), "ntm-replay-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "bad.json");
  const invalid = { ...fixture, events: [initial, settlement, { ...attempt, unit: null }] };
  for (const [text, error] of [[JSON.stringify(invalid), /events\[2\]\.unit/], ['{"version":', /Invalid JSON/]]) {
    writeFileSync(path, text);
    const output = run(path);
    assert.equal(output.status, 1);
    assert.equal(output.stdout, "");
    assert.match(output.stderr, error);
  }
  assert.equal(run().status, 1);
  assert.equal(run(join(dir, "absent.json")).status, 1);
});
