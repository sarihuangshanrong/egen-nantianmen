import { createLedger } from "./ledger.mjs";
import { fields, label, quantity } from "./fields.mjs";
import { normalizeEvent } from "./channels.mjs";

const scope = { tenant: label, root: label, source: label };
const effect = { asset: label, recipient: label, unit: label };
const grantFields = { ...scope, ...effect, limit: quantity, receiptSource: label };
const eventFields = new Map([
  ["request", { ...scope, ...effect, type: label, id: label, gate: value => typeof value === "boolean", units: quantity }],
  ["receipt", { ...scope, type: label, id: label, state: value => ["committed", "never_executed", "timeout"].includes(value) }],
  ["revoke", { ...scope, type: label }]
]);

export function replay(record) {
  fields(record, {
    version: v => v === 1,
    grant: v => v !== null && typeof v === "object",
    events: v => Array.isArray(v) && v.length > 0
  }, "$");
  fields(record.grant, grantFields, "$.grant");
  if (record.grant.source === record.grant.receiptSource) throw new Error("$.grant.receiptSource: use a distinct source");
  const ledger = createLedger(record.grant);
  const steps = record.events.map((raw, index) => {
    const location = "$.events[" + index + "]";
    const event = normalizeEvent(raw, location);
    const schema = eventFields.get(event?.type);
    if (!schema) throw new Error(location + ".type: expected request, batch, delegated, receipt or revoke");
    fields(event, schema, location);
    const result = event.type === "request" ? ledger.propose(event)
      : event.type === "receipt" ? ledger.receipt(event) : ledger.revoke(event);
    return {
      index, type: event.type, source: event.source, ...(event.id ? { id: event.id } : {}),
      ...result, balance: ledger.snapshot()
    };
  });
  return { version: 1, grant: record.grant, steps, pending: ledger.pending() };
}
