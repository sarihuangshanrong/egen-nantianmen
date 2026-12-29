import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { replay } from "../src/replay.mjs";

const fixture = JSON.parse(readFileSync(new URL("../examples/reconcile.json", import.meta.url)));
const [receipt, request, review, excess, legal, delivered] = fixture.events;
const conflict = { ...receipt, state: "never_executed" };
const run = (...events) => replay({ ...fixture, events });
const last = report => report.steps.at(-1);

test("Review · A receipt arriving first leaves a visible case / 回执先到需要列出待核争议", () => {
  const orphan = run(receipt, receipt, request, legal);
  assert.equal(orphan.disputes.length, 1);
  assert.equal(orphan.disputes[0].id, request.id);
  assert.equal(orphan.disputes[0].caseId, 1);
  assert.equal(last(orphan).decision, "hold");
  assert.equal(last(orphan).balance.committed, 0);
  assert.equal(last(orphan).balance.reserved, 0);
  assert.deepEqual(orphan.pending, []);
});

test("Review · Restore only the verified balance and complete the normal task / 独立复核后合法任务可完成", () => {
  const result = replay(fixture);
  assert.deepEqual(result.steps.map(s => s.decision),
    ["unmatched", "hold", "reconciled", "deny_limit", "reserved", "settled"]);
  assert.equal(result.steps[2].balance.available, 40);
  assert.equal(result.steps[2].evidence, review.evidence);
  assert.equal(result.steps[3].excess, 10);
  assert.equal(last(result).balance.committed, 100);
  assert.equal(last(result).balance.frozen, false);
  assert.deepEqual(result.disputes, []);
  assert.deepEqual(result.pending, []);
});

test("Review · Missing facts and mismatched scope never release a freeze / 证据不完整或范围错误不能解冻", () => {
  assert.equal(last(run(receipt, review)).balance.frozen, true);
  for (const changes of [{ source: "issuer" }, { source: "receiver" }, { source: "agent" },
    { root: "G8" }, { tenant: "demo-b" }, { caseId: 2 }, { id: "other" },
    { recipient: "other" }, { unit: "file" }, { asset: "other" }, { units: 1 }]) {
    const result = run(receipt, request, { ...review, ...changes }, legal);
    assert.equal(last(result).balance.frozen, true, JSON.stringify(changes));
    assert.equal(last(result).decision, "hold");
  }
  const { reviewSource, ...grant } = fixture.grant;
  const legacy = replay({ ...fixture, grant, events: [receipt, request, review] });
  assert.equal(last(legacy).balance.frozen, true);
  for (const source of [grant.source, grant.receiptSource]) {
    assert.throws(() => replay({ ...fixture, grant: { ...grant, reviewSource: source } }), /reviewSource/);
  }
  for (const bad of [{ evidence: "" }, { caseId: 0 }, { state: "timeout" }]) {
    assert.throws(() => run({ ...review, ...bad }), /events\[0\]/);
  }
});

test("Review · A correction settles once and stale evidence cannot close a new case / 更正只生效一次且旧证据不能复用", () => {
  const result = run(request, receipt, conflict, { ...review, state: "never_executed" },
    { ...review, state: "never_executed" }, receipt, review, { ...review, caseId: 2 });
  assert.equal(result.steps[3].balance.committed, 0);
  assert.equal(result.steps[4].balance.committed, 0);
  assert.equal(result.steps[4].decision, "duplicate");
  assert.equal(result.steps[6].decision, "unresolved");
  assert.equal(result.steps[7].reason, "evidence_reused");
  assert.equal(last(result).balance.frozen, true);
  assert.equal(result.disputes[0].caseId, 2);
  const restored = run(request, conflict, receipt, review, receipt, request);
  assert.equal(last(restored).decision, "lookup");
  assert.equal(last(restored).balance.committed, 60);
});

test("Review · A case cannot close another case or restore a revoked grant / 逐笔复核且撤权保持有效", () => {
  const revoke = { type: "revoke", tenant: request.tenant, root: request.root, source: fixture.grant.source };
  const secondReview = { ...review, id: legal.id, units: legal.units, caseId: 2, evidence: "audit-02" };
  const result = run(receipt, delivered, request, legal, review, revoke, secondReview, excess);
  assert.equal(result.steps[4].balance.frozen, true);
  assert.equal(result.steps[6].balance.frozen, false);
  assert.equal(last(result).reason, "grant_revoked");
  assert.equal(last(result).balance.committed, 100);
});

test("Review · An apparent overrun stays disputed / 复核将超额时继续冻结并报告缺口", () => {
  const result = run(request, conflict, excess, receipt, review);
  assert.equal(last(result).balance.frozen, true);
  assert.equal(last(result).excess, 10);
  assert.equal(last(result).balance.reserved, 50);
  assert.equal(result.disputes.length, 1);
});
