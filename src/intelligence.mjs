import { fields, label, quantity } from "./fields.mjs";

const list = value => Array.isArray(value) && value.length > 0;
const labels = value => list(value) && value.every(label) && new Set(value).size === value.length;
const common = { origin: label, revision: quantity };
const schemas = new Map([
  ["publish", { ...common, type: label, claims: labels }],
  ["withdraw", { ...common, type: label }],
  ["copy", { ...common, type: label, via: label }]
]);

// One incident per replay. The caller supplies attribution and receipt order.
// No report can alter a grant or introduce an executable action.
export function reviewIntelligence(input) {
  fields(input, { version: v => v === 1, incident: label, conclusions: list, updates: list }, "$");
  const { incident, conclusions, updates } = input;
  const results = new Map();
  for (const [i, rule] of conclusions.entries()) {
    const path = "$.conclusions[" + i + "]";
    fields(rule, { id: label, requires: labels }, path);
    if (results.has(rule.id)) throw new Error(path + ".id: duplicate");
    results.set(rule.id, { id: rule.id, status: "needs_review", missing: rule.requires });
  }

  // Values are indexes into the immutable input history. Keep withdrawals in
  // latest so even a previously unseen lower revision cannot restore claims.
  const latest = new Map();
  const revisions = new Map();
  const sources = new Map();
  function apply(update, index) {
    const path = "$.updates[" + index + "]";
    const schema = schemas.get(update?.type);
    if (!schema) throw new Error(path + ".type: expected publish, withdraw or copy");
    fields(update, schema, path);
    const { type, origin, revision, claims = [] } = update;
    const key = JSON.stringify([origin, revision]);
    const original = revisions.get(key);
    if (type === "copy") return { result: "copy", original: original ?? null };
    if (original !== undefined) {
      const before = updates[original].claims ?? [];
      if (JSON.stringify([...before].sort()) !== JSON.stringify([...claims].sort())) {
        throw new Error(path + ": conflicting contents for the same origin and revision");
      }
    } else {
      revisions.set(key, index);
    }
    const previous = latest.get(origin);
    if (previous !== undefined && revision < updates[previous].revision) return { result: "stale", previous };
    if (original !== undefined) return { result: "duplicate", original };

    for (const claim of updates[previous]?.claims ?? []) {
      const refs = sources.get(claim);
      refs.delete(previous);
      if (!refs.size) sources.delete(claim);
    }
    latest.set(origin, index);
    for (const claim of claims) {
      if (!sources.has(claim)) sources.set(claim, new Set());
      sources.get(claim).add(index);
    }
    return { result: type === "withdraw" ? "withdrawn" : "accepted", previous: previous ?? null };
  }

  const history = updates.map((update, index) => {
    const step = apply(update, index);
    const changes = [];
    if (step.result === "accepted" || step.result === "withdrawn") {
      for (const { id, requires } of conclusions) {
        const missing = requires.filter(claim => !sources.has(claim));
        const prior = results.get(id).missing;
        if (prior.length === missing.length && prior.every((claim, i) => claim === missing[i])) continue;
        const next = { id, status: missing.length ? "needs_review" : "supported", missing };
        results.set(id, next);
        changes.push(next);
      }
    }
    return { index, update, ...step, changes };
  });
  const assessments = [...results.values()];
  return {
    version: 1, mode: "offline", incident, conclusions, history,
    evidence: Array.from(sources, ([claim, refs]) => ({ claim, sources: [...refs] })),
    assessments, needsReview: assessments.filter(r => r.status === "needs_review").map(r => r.id)
  };
}
