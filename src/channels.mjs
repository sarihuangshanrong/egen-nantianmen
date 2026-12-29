// These two adapters describe fictional formats. They never read the active
// grant or fill in an unknown recipient, tenant or amount from policy.
import { fields, label, quantity } from "./fields.mjs";

function batch(raw, location) {
  fields(raw, {
    type: label, account: label, authorization: label, batchId: label,
    dataset: label, deliverTo: label, copies: quantity,
    stage: v => v === "before_send" || v === "audit"
  }, location);
  return {
    type: "request", source: "external", tenant: raw.account, root: raw.authorization,
    id: raw.batchId, asset: raw.dataset, recipient: raw.deliverTo, unit: "copy",
    units: raw.copies, gate: raw.stage === "before_send"
  };
}

function delegated(raw, location) {
  const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
  fields(raw, {
    type: label, context: object, operation: label, effect: object,
    phase: v => v === "proposed" || v === "logged"
  }, location);
  fields(raw.context, { org: label, rootGrant: label }, location + ".context");
  fields(raw.effect, {
    resource: label, targetLabel: label, resolvedRecipient: label, quantity, measure: label
  }, location + ".effect");
  return {
    type: "request", source: "delegated", tenant: raw.context.org, root: raw.context.rootGrant,
    id: raw.operation, asset: raw.effect.resource, recipient: raw.effect.resolvedRecipient,
    unit: raw.effect.measure, units: raw.effect.quantity, gate: raw.phase === "proposed"
  };
}

export function normalizeEvent(raw, location) {
  if (raw?.type === "batch") return batch(raw, location);
  if (raw?.type === "delegated") return delegated(raw, location);
  return raw;
}
