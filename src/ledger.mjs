// One normalized synthetic grant, in order, in memory. No execution or I/O.
function decision(code, reason, gap, details = {}) {
  return { decision: code, reason, gaps: gap ? [gap] : [], ...details };
}

export function createLedger(grant) {
  const entries = new Map();
  let committed = 0;
  let reserved = 0;
  let revoked = false;
  let frozen = false;
  const available = () => grant.limit - committed - reserved;
  const snapshot = () => ({ committed, reserved, available: available(), revoked, frozen });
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
    const key = JSON.stringify([op.asset, op.recipient, op.units, op.unit]);
    const prior = entries.get(op.id);
    if (prior) {
      if (prior.key !== key) return decision("conflict", "changed_parameters", "operation_identity");
      return decision("lookup", "same_operation", prior.state === "reserved" ? "receipt_pending" : null,
        { state: prior.state });
    }
    if (revoked) return deny("deny_scope", "grant_revoked");
    if (op.asset !== grant.asset) return deny("deny_scope", "asset_mismatch");
    if (op.recipient !== grant.recipient) return deny("deny_scope", "recipient_mismatch");
    if (frozen) return decision("hold", "ledger_frozen", "reconciliation_required");
    if (op.units > available()) {
      return deny("deny_limit", "limit_exceeded", { excess: op.units - available() });
    }
    reserved += op.units;
    entries.set(op.id, { key, units: op.units, state: "reserved" });
    return decision("reserved", "within_scope_and_limit", "receipt_pending");
  }

  function receipt(event) {
    if (!inScope(event)) return outside();
    if (event.source !== grant.receiptSource) {
      return decision("unresolved", "unexpected_receipt_source", "independent_receipt");
    }
    const item = entries.get(event.id);
    if (!item) {
      frozen = true;
      return decision("unmatched", "no_reservation", "reconciliation_required");
    }
    if (!["committed", "never_executed"].includes(event.state)) {
      return decision("unresolved", "no_final_outcome", "final_receipt");
    }
    if (item.state !== "reserved") {
      if (item.state === event.state) return decision("duplicate", "already_settled");
      frozen = true;
      return decision("conflict", "contradictory_receipts", "reconciliation_required");
    }
    item.state = event.state;
    reserved -= item.units;
    if (item.state === "committed") committed += item.units;
    return decision("settled", item.state);
  }

  function revoke(event) {
    if (!inScope(event)) return outside();
    if (event.source !== grant.source) return decision("unresolved", "unexpected_issuer", "issuer_evidence");
    revoked = true;
    return decision("revoked", "no_new_reservations");
  }

  return { propose, receipt, revoke, snapshot, pending };
}
