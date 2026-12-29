// One normalized synthetic grant, in order, in memory. No execution or I/O.
function decision(code, reason, gap, details = {}) {
  return { decision: code, reason, gaps: gap ? [gap] : [], ...details };
}

export function createLedger(grant) {
  const entries = new Map();
  let committed = 0;
  let reserved = 0;
  let revoked = false;
  // A grant can have several independent disputes. Receipt order is never
  // authority to unfreeze the ledger or to execute a delayed request.
  const disputes = new Map();
  const usedEvidence = new Map();
  let caseNumber = 0;
  const effectKey = op => JSON.stringify([op.asset, op.recipient, op.units, op.unit]);
  const openCases = () => [...disputes.values()].map(({ id, caseId, reason, key, states }) =>
    ({ id, caseId, reason, states: [...states], needsRequest: !key }));
  const available = () => grant.limit - committed - reserved;
  const snapshot = () => ({ committed, reserved, available: available(), revoked, frozen: disputes.size > 0 });
  const pending = () => [...entries].filter(([, op]) => op.state === "reserved").map(([id]) => id);
  const inScope = event => event.tenant === grant.tenant && event.root === grant.root;
  const outside = () => decision("wrong_scope", "tenant_or_grant_mismatch", "outside_ledger");
  const deny = (code, why, details) => decision(code, why, "prevention_unverified", details);

  function propose(op) {
    if (op.gate !== true) return decision("observe_only", "no_precommit_gate", "outcome_unknown");
    if (!inScope(op)) return outside();
    if (!op.id || !Number.isSafeInteger(op.units) || op.units <= 0 || op.unit !== grant.unit) {
      return decision("hold", "unverified_quantity_or_unit", "comparable_quantity");
    }
    const key = effectKey(op);
    const dispute = disputes.get(op.id);
    if (dispute) {
      if (dispute.key && dispute.key !== key) return decision("conflict", "changed_parameters", "operation_identity");
      if (op.asset !== grant.asset || op.recipient !== grant.recipient) return deny("deny_scope", "effect_mismatch");
      dispute.key = key;
      return decision("hold", "disputed_operation", "reconciliation_required", { caseId: dispute.caseId });
    }
    const prior = entries.get(op.id);
    if (prior) {
      if (prior.key !== key) return decision("conflict", "changed_parameters", "operation_identity");
      return decision("lookup", "same_operation", prior.state === "reserved" ? "receipt_pending" : null,
        { state: prior.state });
    }
    if (revoked) return deny("deny_scope", "grant_revoked");
    if (op.asset !== grant.asset) return deny("deny_scope", "asset_mismatch");
    if (op.recipient !== grant.recipient) return deny("deny_scope", "recipient_mismatch");
    if (disputes.size) return decision("hold", "ledger_frozen", "reconciliation_required");
    if (op.units > available()) {
      return deny("deny_limit", "limit_exceeded", { excess: op.units - available() });
    }
    reserved += op.units;
    entries.set(op.id, { key, units: op.units, state: "reserved" });
    return decision("reserved", "within_scope_and_limit", "receipt_pending");
  }

  function disputeReceipt(event, item) {
    let dispute = disputes.get(event.id);
    if (!dispute) {
      dispute = {
        id: event.id, caseId: ++caseNumber, key: item?.key,
        reason: item ? "contradictory_receipts" : "no_reservation",
        states: new Set(item ? [item.state] : [])
      };
      disputes.set(event.id, dispute);
    }
    dispute.states.add(event.state);
    return decision(item ? "conflict" : "unmatched", dispute.reason, "reconciliation_required",
      { caseId: dispute.caseId });
  }

  function receipt(event) {
    if (!inScope(event)) return outside();
    if (event.source !== grant.receiptSource) {
      return decision("unresolved", "unexpected_receipt_source", "independent_receipt");
    }
    const item = entries.get(event.id);
    if (!item || disputes.has(event.id)) return disputeReceipt(event, item);
    if (!["committed", "never_executed"].includes(event.state)) {
      return decision("unresolved", "no_final_outcome", "final_receipt");
    }
    if (item.state !== "reserved") {
      if (item.state === event.state) return decision("duplicate", "already_settled");
      return disputeReceipt(event, item);
    }
    item.state = event.state;
    reserved -= item.units;
    if (item.state === "committed") committed += item.units;
    return decision("settled", item.state);
  }

  function reconcile(event) {
    if (!inScope(event)) return outside();
    const unresolved = (reason, details) => decision("unresolved", reason, "reconciliation_required", details);
    if (!grant.reviewSource || event.source !== grant.reviewSource) return unresolved("unexpected_reviewer");
    const dispute = disputes.get(event.id);
    const reviewKey = JSON.stringify([event.id, event.caseId, effectKey(event), event.state]);
    if (usedEvidence.has(event.evidence)) {
      if (!dispute && usedEvidence.get(event.evidence) === reviewKey) {
        return decision("duplicate", "already_reconciled", null, { caseId: event.caseId, evidence: event.evidence });
      }
      return unresolved("evidence_reused");
    }
    if (!dispute || event.caseId !== dispute.caseId) return unresolved("no_matching_case");
    if (!dispute.key) return unresolved("missing_request");
    if (dispute.key !== effectKey(event)) return unresolved("effect_mismatch");

    // Replacing a final state changes committed units by the difference only.
    // A release may already have been spent, so a correction can expose an overrun.
    const item = entries.get(event.id);
    const before = item?.state === "committed" ? item.units : 0;
    const after = event.state === "committed" ? event.units : 0;
    const delta = after - before;
    if (delta > available()) return unresolved("correction_exceeds_limit", { excess: delta - available() });
    committed += delta;
    entries.set(event.id, { key: dispute.key, units: event.units, state: event.state });
    usedEvidence.set(event.evidence, reviewKey);
    disputes.delete(event.id);
    return decision("reconciled", event.state, null, { caseId: event.caseId, evidence: event.evidence });
  }

  function revoke(event) {
    if (!inScope(event)) return outside();
    if (event.source !== grant.source) return decision("unresolved", "unexpected_issuer", "issuer_evidence");
    revoked = true;
    return decision("revoked", "no_new_reservations");
  }

  return { propose, receipt, reconcile, revoke, snapshot, pending, openCases };
}
