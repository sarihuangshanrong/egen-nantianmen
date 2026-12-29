import assert from "node:assert/strict";
import { test } from "node:test";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execute = promisify(execFile);
const script = fileURLToPath(new URL("../scripts/replay.mjs", import.meta.url));
const sample = JSON.parse(readFileSync(new URL("../examples/g7-channels.json", import.meta.url)));
const [batch, confirmed, delegated] = sample.events;
const direct = (id, copies) => ({ ...batch, batchId: id, copies });
const handoff = (id, quantity) => ({
  ...delegated, operation: id, effect: { ...delegated.effect, quantity }
});
const receipt = (id, state = "committed") => ({ ...confirmed, id, state });
const last = result => result.steps.at(-1);

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "ntm-store-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let counter = 0;
  return async (events, grant = sample.grant) => {
    const path = join(dir, ++counter + ".json");
    writeFileSync(path, JSON.stringify({ version: 1, grant, events }));
    const { stdout } = await execute(process.execPath, [script, "--store", join(dir, "state"), path], { timeout: 15000 });
    return JSON.parse(stdout);
  };
}

test("Core · Two processes cannot reserve 30 + 20 from 40 / 两个进程竞争同一额度", async t => {
  const submit = workspace(t);
  await submit([batch, confirmed]);
  const results = await Promise.all([submit([direct("a", 30)]), submit([handoff("b", 20)])]);
  const winner = last(results.find(r => last(r).decision === "reserved"));
  const denied = last(results.find(r => last(r).decision === "deny_limit"));
  assert.equal(winner.decision, "reserved");
  assert.equal(denied.decision, "deny_limit");
  assert.equal(denied.excess, 10);
  assert.deepEqual(winner.balance, denied.balance);
  assert.deepEqual(results.map(r => r.priorEvents).sort(), [2, 3]);
  assert.equal(winner.balance.reserved, winner.id === "a" ? 30 : 20);
  const afterRestart = await submit([receipt(winner.id, "timeout"), direct("c", 21)]);
  assert.deepEqual(afterRestart.pending, [winner.id]);
  assert.equal(last(afterRestart).decision, "deny_limit");
  const receipts = await Promise.all([submit([receipt(winner.id)]), submit([receipt(winner.id)])]);
  assert.deepEqual(receipts.map(r => last(r).decision).sort(), ["duplicate", "settled"]);
  for (const r of receipts) {
    assert.equal(last(r).balance.committed, 60 + winner.balance.reserved);
    assert.deepEqual(r.pending, []);
  }
});

test("Core · Both legitimate 20s can complete across restarts / 两笔合法任务均可完成", async t => {
  const submit = workspace(t);
  await submit([batch, confirmed]);
  const results = await Promise.all([submit([direct("a", 20)]), submit([handoff("b", 20)])]);
  for (const r of results) assert.equal(last(r).decision, "reserved");
  const retry = await submit([handoff("a", 20), receipt("b"), receipt("a")]);
  assert.deepEqual(retry.steps.map(s => s.decision), ["lookup", "settled", "settled"]);
  assert.equal(last(retry).balance.committed, 100);
  assert.deepEqual(retry.pending, []);
});

test("Core · Revocation survives restart and does not cross tenants / 重启后撤权仍有效且不影响其他租户", async t => {
  const submit = workspace(t);
  await submit([batch, { type: "revoke", tenant: batch.account, root: batch.authorization, source: sample.grant.source }]);
  const a = await submit([receipt(batch.batchId), handoff("new", 40)]);
  assert.equal(last(a).reason, "grant_revoked");
  assert.equal(last(a).balance.committed, 60);
  const b = await submit([{ ...batch, account: "other" }], { ...sample.grant, tenant: "other" });
  assert.equal(b.priorEvents, 0);
  assert.equal(last(b).decision, "reserved");
  assert.equal(last(b).balance.committed, 0);
});

test("Core · Reject conflicting grants and malformed batches without partial writes / 拒绝变更授权或部分写入", async t => {
  const submit = workspace(t);
  await submit([batch, confirmed]);
  await assert.rejects(submit([handoff("a", 50)], { ...sample.grant, limit: 200 }), /grant mismatch/);
  await assert.rejects(submit([handoff("b", 40), direct("c", 0)]), /events\[1\]\.copies/);
  const retry = await submit([direct("d", 40)]);
  assert.equal(retry.priorEvents, 2);
  assert.equal(last(retry).decision, "reserved");
  assert.deepEqual(retry.pending, ["d"]);
});

test("Core · Concurrent first use shares one ledger / 首次并发建账仍共享额度", async t => {
  const submit = workspace(t);
  const results = await Promise.all([submit([direct("a", 60)]), submit([handoff("b", 60)])]);
  assert.deepEqual(results.map(r => last(r).decision).sort(), ["deny_limit", "reserved"]);
  assert.deepEqual(results.map(r => r.priorEvents).sort(), [0, 1]);
});

test("Core · Dispute review survives restarts and stays scoped to one grant / 争议跨重启保留且不影响独立授权", async t => {
  const submit = workspace(t);
  const fixture = JSON.parse(readFileSync(new URL("../examples/reconcile.json", import.meta.url)));
  const [early, original, review, , allowed, completed] = fixture.events;
  const scoped = events => submit(events, fixture.grant);
  const disputed = await scoped([early]);
  assert.equal(disputed.disputes[0].needsRequest, true);

  const independent = { ...fixture.grant, root: "other-grant" };
  const ok = await submit([original, early].map(e => ({ ...e, root: independent.root })), independent);
  assert.equal(last(ok).balance.committed, 60);
  assert.equal(last(ok).balance.frozen, false);

  const held = await scoped([original, { ...review, source: "receiver" }]);
  assert.equal(held.disputes[0].caseId, disputed.disputes[0].caseId);
  assert.equal(held.disputes[0].needsRequest, false);
  assert.equal(last(held).balance.frozen, true);
  const pair = await Promise.all([scoped([review]), scoped([review])]);
  assert.deepEqual(pair.map(r => last(r).decision).sort(), ["duplicate", "reconciled"]);
  for (const result of pair) {
    assert.deepEqual(last(result).gaps, []);
    assert.equal(last(result).balance.committed, 60);
    assert.deepEqual(result.disputes, []);
  }

  const final = await scoped([allowed, completed, completed]);
  assert.equal(last(final).balance.committed, 100);
  assert.equal(last(final).decision, "duplicate");
  assert.deepEqual(final.pending, []);
});
