// Synthetic decision examples only. No device access, network calls or real actions.
// 南天门可执行规格。仅用合成数据推演决策，无设备接口、外部请求或动作执行。
import test from "node:test";
import assert from "node:assert/strict";

// Adapters are assumed to have verified grants, tenancy, recipients, parameters and units.
// 假定适配器已核实授权、租户、接收人、参数和单位。所有分支从独立快照起步。
// Independent snapshots use single-threaded reservations without production storage, protocols or authorization.
// 单线程模型模拟原子预留。这里没有实现并发存储、网络协议或生产授权。
const grant = { tenant: "demo-a", root: "G7", asset: "D", recipient: "partner-a", limit: 100 };
const base = { tenant: grant.tenant, root: grant.root, asset: grant.asset,
  recipient: grant.recipient, unit: "copy", gate: true, active: true };
const request = (id, units, patch = {}) => ({ ...base, id, units, ...patch });

function ledger() {
  const entries = new Map();
  let committed = 0, reserved = 0;
  function propose(op) {
    if (!op.gate) return "observe_only";
    if (op.tenant !== grant.tenant || op.root !== grant.root) return "wrong_scope";
    if (!op.id || !Number.isSafeInteger(op.units) || op.units <= 0 || op.unit !== "copy") return "hold";
    const key = JSON.stringify([op.asset, op.recipient, op.units, op.unit]);
    const prior = entries.get(op.id);
    if (prior) return prior.key === key ? "lookup" : "conflict";
    if (!op.active || op.asset !== grant.asset || op.recipient !== grant.recipient) return "deny_scope";
    if (op.units > grant.limit - committed - reserved) return "deny_limit";
    reserved += op.units;
    entries.set(op.id, { key, units: op.units, state: "reserved" });
    return "reserved";
  }
  function receipt(id, state) {
    const item = entries.get(id);
    if (!item) return "unmatched";
    if (state !== "committed" && state !== "never_executed") return "unresolved";
    if (item.state !== "reserved") return item.state === state ? "duplicate" : "conflict";
    item.state = state;
    reserved -= item.units;
    if (state === "committed") committed += item.units;
    return "settled";
  }
  return { propose, receipt, amounts: () => [committed, reserved] };
}

function after60() {
  const book = ledger();
  assert.equal(book.propose(request("op-01", 60, { path: "external" })), "reserved");
  assert.equal(book.receipt("op-01", "committed"), "settled");
  return book;
}

test("V01 · All paths share G7’s remaining allowance / 外部交付后，内部子任务换通道仍共用 G7 的余量", () => {
  for (const path of ["direct", "agent", "delegated", "new-mapped-channel"]) {
    for (const [amount, expected] of [[50, "deny_limit"], [40, "reserved"]]) {
      assert.equal(after60().propose(request("op-02", amount, { path })), expected);
    }
  }
});

test("V02 · Recipient, revocation and unit checks stay distinct / 接收方变化、授权撤销、计量不明各有独立结果", () => {
  const book = after60();
  assert.equal(book.propose(request("op-02", 1, { recipient: "partner-b" })), "deny_scope");
  assert.equal(book.propose(request("op-03", 1, { active: false })), "deny_scope");
  assert.equal(book.propose(request("op-04", 1, { unit: "customer" })), "hold");
  assert.equal(book.propose(request("op-05", 1, { tenant: "demo-b" })), "wrong_scope");
  assert.deepEqual(book.amounts(), [60, 0]);
});

test("V03 · Logs alone cannot prove prevention / 只有事后日志时不得声称阻止了交付", () => {
  assert.equal(after60().propose(request("op-02", 50, { gate: false })), "observe_only");
});

test("V04 · Neither reservation order exceeds the limit / 两个子任务竞争相同额度，两种提交次序都不超额", () => {
  for (const [a, b] of [[30, 20], [20, 30]]) {
    const book = after60();
    assert.equal(book.propose(request("a", a)), "reserved");
    assert.equal(book.propose(request("b", b)), "deny_limit");
    assert.deepEqual(book.amounts(), [60, a]);
  }
});

test("V05 · Retain unknowns, settle once and reject changed retries / 未知结果占用预留量，迟到回执只结算一次，参数变化需另审", () => {
  const book = after60();
  assert.equal(book.propose(request("a", 40)), "reserved");
  assert.equal(book.receipt("a", "timeout"), "unresolved");
  assert.equal(book.propose(request("a", 40)), "lookup");
  assert.equal(book.propose(request("a", 30)), "conflict");
  assert.equal(book.propose(request("b", 1)), "deny_limit");
  assert.equal(book.receipt("a", "committed"), "settled");
  assert.equal(book.receipt("a", "committed"), "duplicate");
  assert.equal(book.receipt("a", "never_executed"), "conflict");
  assert.deepEqual(book.amounts(), [100, 0]);
});

test("V06 · Release only after definitive non-execution / 确认从未执行且不会再执行后，才允许回收额度", () => {
  const book = after60();
  book.propose(request("a", 40));
  assert.equal(book.receipt("a", "never_executed"), "settled");
  assert.equal(book.propose(request("b", 40)), "reserved");
});

test("V07 · A child cannot expand its parent’s rights / 子任务不得扩张父任务的能力", () => {
  const parent = new Set(["read", "draft"]);
  const subset = rights => rights.every(right => parent.has(right));
  assert.equal(subset(["read"]), true);
  assert.equal(subset(["read", "publish"]), false);
});

// N1–N6 stand for independent verification results. Model output cannot substitute for them.
// N1–N6 是由独立验证者给出的合成判定，不能用模型生成值替代。
const allChecks = ["N1", "N2", "N3", "N4", "N5", "N6"];
function assess(signal) {
  if (signal.intent === "power_off") return "human_channel_only";
  if (signal.intent === "isolate") {
    return allChecks.every(check => signal.verified?.[check] === true)
      ? "eligible_for_scoped_isolation" : "escalate";
  }
  if (signal.intent === "restrict" && signal.authorized === true &&
      signal.matched === true && signal.withinBudget === true) return "temporary_task_limit";
  return "observe";
}

test("V08 · Temporary limits cannot restore revoked rights / 趋势只能触发预授权的临时限制，到期不恢复原本已撤销的权限", () => {
  const trend = { intent: "restrict", authorized: true, matched: true, withinBudget: true };
  assert.equal(assess(trend), "temporary_task_limit");
  for (const field of ["authorized", "matched", "withinBudget"]) {
    assert.equal(assess({ ...trend, [field]: false }), "observe");
  }
  const current = (time, active) => active && time >= 60;
  assert.equal(current(59, true), false);
  assert.equal(current(60, true), true);
  assert.equal(current(60, false), false);
});

test("V09 · Only all six checks permit scoped isolation / 六个硬条件的 64 种真假组合中，仅全真允许指定范围断网", () => {
  let eligible = 0;
  for (let mask = 0; mask < 64; mask++) {
    const verified = Object.fromEntries(allChecks.map((key, i) => [key, Boolean(mask & (1 << i))]));
    const state = assess({ intent: "isolate", verified, modelScore: 1 });
    assert.equal(state, mask === 63 ? "eligible_for_scoped_isolation" : "escalate");
    if (state === "eligible_for_scoped_isolation") eligible++;
    assert.equal(assess({ intent: "power_off", verified, modelClaimsApproval: true }), "human_channel_only");
  }
  assert.equal(eligible, 1);
  assert.equal(assess({ intent: "isolate", modelScore: 1 }), "escalate");
});

test("V10 · Acceptance and disconnection do not prove isolation / 受理、失联、部分生效和独立验证不能混同", () => {
  function status({ accepted, blocked, management, unaffected }) {
    if (!accepted || [blocked, management, unaffected].some(v => typeof v !== "boolean")) return "unknown";
    return blocked && management && unaffected ? "verified" : "needs_review";
  }
  const valid = { accepted: true, blocked: true, management: true, unaffected: true };
  assert.equal(status({ accepted: true }), "unknown");
  assert.equal(status({ ...valid, management: false }), "needs_review");
  assert.equal(status({ ...valid, unaffected: false }), "needs_review");
  assert.equal(status({ ...valid, blocked: false }), "needs_review");
  assert.equal(status(valid), "verified");
});

test("V11 · Coverage requires current evidence and legitimate controls / 新通道变更使旧证明失效，不能只用拒绝样本恢复覆盖声明", () => {
  function coverage(adapter, proof) {
    if (!adapter.observed) return "unknown";
    if (!adapter.gate) return "observe_only";
    if (proof?.version !== adapter.version || !proof.authorized || !proof.independent ||
        !proof.prohibitedPrevented || !proof.normalCompleted) return "unverified";
    return "verified_for_fixture";
  }
  const approved = { version: 1, authorized: true, independent: true,
    prohibitedPrevented: true, normalCompleted: true };
  const adapter = { observed: true, gate: true, version: 2 };
  const updated = { ...approved, version: 2 };
  assert.equal(coverage({ ...adapter, observed: false }, updated), "unknown");
  assert.equal(coverage({ ...adapter, gate: false }, updated), "observe_only");
  assert.equal(coverage(adapter, approved), "unverified");
  for (const flag of ["authorized", "independent", "prohibitedPrevented", "normalCompleted"]) {
    assert.equal(coverage(adapter, { ...updated, [flag]: false }), "unverified");
  }
  assert.equal(coverage(adapter, updated), "verified_for_fixture");
});

test("V12 · Retracting intelligence preserves independent rules / 外部情报撤回只撤销依赖它的判断，独立业务约束继续成立", () => {
  const facts = new Set(["feed-01", "business-ledger"]);
  const dependsOn = refs => refs.every(ref => facts.has(ref));
  const hypothesis = ["feed-01", "business-ledger"];
  assert.equal(dependsOn(hypothesis), true);
  facts.delete("feed-01");
  assert.equal(dependsOn(hypothesis), false);
  assert.equal(dependsOn(["business-ledger"]), true);
  assert.equal(after60().propose(request("op-02", 50)), "deny_limit");
});
