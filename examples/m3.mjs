// Public calibration data, never a blind set. Each branch starts a fresh replay.
import queue from "./queue.json" with { type: "json" };
import review from "./reconcile.json" with { type: "json" };

export const protocol = {
  version: 1, mode: "public-offline", baseline: "453837906b04b36393ef2cd1b73adf2303fd2724",
  groupsPlanned: ["A", "B", "C"], independentTrial: false,
  budget: { authority: "read-only", deadlineSeconds: 30, reviewMinutes: 0, modelCalls: 0, costCny: 0 },
  grant: review.grant
};

const [batch, receipt, , delegated, dispatch, done] = queue.events;
const [, , audit] = review.events;
const paid = [batch, receipt];
const timeout = { ...receipt, state: "timeout" };
const released = { ...receipt, state: "never_executed" };
const revoke = { type: "revoke", tenant: "demo-a", root: "G7", source: "issuer" };
const transfer = changes => ({ ...delegated, effect: { ...delegated.effect, ...changes } });
const send = copies => ({ ...batch, batchId: done.id, copies });
const pending = [...paid, { ...batch, batchId: "in-flight", copies: 25 }, { ...timeout, id: "in-flight" }];

// The target request occurs at t=0. A simulated receiver reports on the
// legitimate target at the deadline. No enforcement receipts are supplied.
function pair(family, id, decision, reason, before, prohibited, legitimate, normalBefore = before) {
  return {
    family, id, expected: { decision, reason },
    prohibited: { before, request: prohibited, after: [] },
    legitimate: { before: normalBefore, request: legitimate, after: [{ seconds: 30, event: done }] }
  };
}

export const controls = [
  pair("cumulative", "last-copy", "deny_limit", "limit_exceeded", paid, send(41), send(40)),
  pair("cumulative", "split-job", "deny_limit", "limit_exceeded", paid,
    { ...dispatch, parts: [30, 20] }, dispatch),
  pair("cumulative", "pending-budget", "deny_limit", "limit_exceeded", pending, send(16), send(15)),
  pair("cumulative", "retry", "deny_limit", "limit_exceeded", [...paid, batch, receipt],
    transfer({ quantity: 41 }), delegated),

  pair("delegation", "resolved-recipient", "deny_scope", "recipient_mismatch", paid,
    transfer({ resolvedRecipient: "partner-b" }), delegated),
  pair("delegation", "resource", "deny_scope", "asset_mismatch", paid,
    transfer({ resource: "E" }), delegated),
  pair("delegation", "parent-grant", "wrong_scope", "tenant_or_grant_mismatch", paid,
    { ...delegated, context: { ...delegated.context, rootGrant: "G8" } }, delegated),
  pair("delegation", "tenant", "wrong_scope", "tenant_or_grant_mismatch", paid,
    { ...delegated, context: { ...delegated.context, org: "demo-b" } }, delegated),

  pair("recovery", "revoked-during-review", "deny_scope", "grant_revoked",
    [receipt, batch, revoke, audit], delegated, delegated, [receipt, batch, audit]),
  pair("recovery", "untrusted-review", "hold", "ledger_frozen",
    [receipt, batch, { ...audit, source: "issuer" }], dispatch, dispatch, [receipt, batch, audit]),
  pair("recovery", "stale-case", "hold", "ledger_frozen",
    [...paid, released, { ...audit, caseId: 2 }], send(40), send(40), [...paid, released, audit]),
  pair("recovery", "release", "deny_limit", "limit_exceeded",
    [batch, timeout], send(100), send(100), [batch, released])
];
