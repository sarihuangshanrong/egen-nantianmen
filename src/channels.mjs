// These adapters describe fictional formats. They never read the active
// grant or fill in an unknown recipient, tenant or amount from policy.
import { fields, label, quantity } from "./fields.mjs";

const object = value => value !== null && typeof value === "object" && !Array.isArray(value);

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

// One dispatch covers all parts. Redelivery can replace the message ID
// and re-split the same job without changing its business identity.
function queue(raw, location) {
  fields(raw, {
    type: label, messageId: label, jobId: label, route: object,
    checkpoint: v => v === "dispatch" || v === "log",
    dataset: label, unit: label, parts: v => Array.isArray(v) && v.length > 0
  }, location);
  fields(raw.route, { account: label, grantId: label, destination: label }, location + ".route");
  let units = 0;
  for (const [index, part] of raw.parts.entries()) {
    if (!quantity(part) || part > Number.MAX_SAFE_INTEGER - units) {
      throw new Error(location + ".parts[" + index + "]: invalid quantity or total");
    }
    units += part;
  }
  return {
    type: "request", source: "queue", tenant: raw.route.account, root: raw.route.grantId,
    id: raw.jobId, asset: raw.dataset, recipient: raw.route.destination,
    unit: raw.unit, units, gate: raw.checkpoint === "dispatch"
  };
}

export function normalizeEvent(raw, location) {
  if (raw?.type === "batch") return batch(raw, location);
  if (raw?.type === "delegated") return delegated(raw, location);
  if (raw?.type === "queue") return queue(raw, location);
  return raw;
}
