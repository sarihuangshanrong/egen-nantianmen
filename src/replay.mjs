import { createLedger } from "./ledger.mjs";

const label = value => typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= 128 && !/[\x00-\x1f\x7f]/.test(value);
const quantity = value => Number.isSafeInteger(value) && value > 0;
const scope = { tenant: label, root: label, source: label };
const effect = { asset: label, recipient: label, unit: label };
const grantFields = { ...scope, ...effect, limit: quantity, receiptSource: label };
const eventFields = new Map([
  ["request", { ...scope, ...effect, type: label, id: label, gate: value => typeof value === "boolean", units: quantity }],
  ["receipt", { ...scope, type: label, id: label, state: value => ["committed", "never_executed", "timeout"].includes(value) }],
  ["revoke", { ...scope, type: label }]
]);

function fields(object, schema, location) {
  if (!object || typeof object !== "object" || Array.isArray(object)) throw new Error(location + ": expected object");
  for (const [name, valid] of Object.entries(schema)) {
    if (!Object.hasOwn(object, name) || !valid(object[name])) throw new Error(location + "." + name + ": missing or invalid");
  }
  for (const name of Object.keys(object)) {
    if (!Object.hasOwn(schema, name)) throw new Error(location + ": unexpected field " + JSON.stringify(name));
  }
}

export function replay(record) {
  fields(record, {
    version: v => v === 1,
    grant: v => v !== null && typeof v === "object",
    events: v => Array.isArray(v) && v.length > 0
  }, "$");
  fields(record.grant, grantFields, "$.grant");
  if (record.grant.source === record.grant.receiptSource) throw new Error("$.grant.receiptSource: use a distinct source");
  const ledger = createLedger(record.grant);
  const steps = record.events.map((event, index) => {
    const schema = eventFields.get(event?.type);
    const location = "$.events[" + index + "]";
    if (!schema) throw new Error(location + ".type: expected request, receipt or revoke");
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
