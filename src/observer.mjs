// Build an evidence view over one complete synthetic trace. All policy and
// settlement decisions come from the replay engine, never from this report.
import { prepareReplay } from "./replay.mjs";

export function observe(record) {
  const { events, run } = prepareReplay(record);
  const { grant, steps, pending, disputes = [] } = run();
  const requests = new Map();
  const evidence = new Map();
  const related = new Map();
  const denials = [];
  const observations = [];

  const trace = steps.map(step => {
    const { index, id, decision } = step;
    const event = events[index];
    const scoped = id && event.tenant === grant.tenant && event.root === grant.root;
    if (scoped) {
      if (!related.has(id)) related.set(id, []);
      related.get(id).push(index);
      if (decision === "reserved" || (step.reason === "disputed_operation" && !requests.has(id))) {
        requests.set(id, { id, units: event.units, requestIndex: index });
      }
      if (decision === "settled" || decision === "reconciled") evidence.set(id, index);
    }
    if (decision === "deny_limit" || decision === "deny_scope") denials.push(index);
    if (decision === "observe_only") observations.push(index);

    const row = { ...step, path: "$.events[" + index + "]", input: record.events[index] };
    if (event.type === "request") {
      const { asset, recipient, unit, units, gate } = event;
      row.effect = { asset, recipient, unit, units, gate };
    } else if (scoped && requests.has(id)) {
      row.requestIndex = requests.get(id).requestIndex;
    }
    return row;
  });

  // A later contradiction withdraws a confirmation until a review resolves it.
  // Preserve the historical ledger numbers for comparison with the evidence.
  const disputed = new Set(disputes.map(item => item.id));
  const confirmed = [];
  const released = [];
  for (const [id, evidenceIndex] of evidence) {
    if (disputed.has(id)) continue;
    const target = steps[evidenceIndex].reason === "committed" ? confirmed : released;
    target.push({ ...requests.get(id), evidenceIndex });
  }
  const balance = steps.at(-1).balance;
  return {
    version: 1, mode: "offline", grant, balance,
    confirmedUnits: confirmed.reduce((total, item) => total + item.units, 0),
    reservedUnits: balance.reserved,
    availableUnits: balance.frozen || balance.revoked ? null : balance.available,
    verifiedPreventions: null, // Version 1 carries no independent prevention receipts.
    denials, observations, confirmed, released,
    pending: pending.map(id => requests.get(id)),
    disputes: disputes.map(item => ({ ...item, eventIndexes: related.get(item.id) })),
    trace
  };
}
