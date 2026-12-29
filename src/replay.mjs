import { createLedger } from "./ledger.mjs";
import { fields, label, quantity } from "./fields.mjs";
import { normalizeEvent } from "./channels.mjs";

const scope = { tenant: label, root: label, source: label };
const effect = { asset: label, recipient: label, unit: label };
const grantFields = { ...scope, ...effect, limit: quantity, receiptSource: label };
const eventFields = new Map([
  ["request", { ...scope, ...effect, type: label, id: label, gate: value => typeof value === "boolean", units: quantity }],
  ["receipt", { ...scope, type: label, id: label, state: value => ["committed", "never_executed", "timeout"].includes(value) }],
  ["reconcile", { ...scope, ...effect, type: label, id: label, units: quantity, caseId: quantity,
    evidence: label, state: value => value === "committed" || value === "never_executed" }],
  ["revoke", { ...scope, type: label }]
]);

export function prepareReplay(record) {
  fields(record, {
    version: v => v === 1,
    grant: v => v !== null && typeof v === "object",
    events: v => Array.isArray(v) && v.length > 0
  }, "$");
  const reviewEnabled = Object.hasOwn(record.grant, "reviewSource");
  fields(record.grant, reviewEnabled ? { ...grantFields, reviewSource: label } : grantFields, "$.grant");
  if (reviewEnabled && [record.grant.source, record.grant.receiptSource].includes(record.grant.reviewSource)) {
    throw new Error("$.grant.reviewSource: use an independent source");
  }
  if (record.grant.source === record.grant.receiptSource) throw new Error("$.grant.receiptSource: use a distinct source");
  const events = record.events.map((raw, index) => {
    const location = "$.events[" + index + "]";
    const event = normalizeEvent(raw, location);
    const schema = eventFields.get(event?.type);
    if (!schema) throw new Error(location + ".type: expected request, batch, delegated, receipt, reconcile or revoke");
    fields(event, schema, location);
    return event;
  });

  function run(previous = []) {
    const ledger = createLedger(record.grant);
    function apply(event) {
      if (event.type === "request") return ledger.propose(event);
      if (event.type === "receipt") return ledger.receipt(event);
      if (event.type === "reconcile") return ledger.reconcile(event);
      return ledger.revoke(event);
    }
    for (const event of previous) {
      const schema = eventFields.get(event?.type);
      if (!schema) throw new Error("Unsupported stored event");
      fields(event, schema, "stored event");
      apply(event);
    }
    const steps = events.map((event, index) => ({
      index, type: event.type, source: event.source, ...(event.id ? { id: event.id } : {}),
      ...apply(event), balance: ledger.snapshot()
    }));
    const disputes = ledger.openCases();
    return { version: 1, grant: record.grant, steps, pending: ledger.pending(),
      ...(reviewEnabled || disputes.length ? { disputes } : {}) };
  }
  return { events, run };
}

export function replay(record) {
  return prepareReplay(record).run();
}
