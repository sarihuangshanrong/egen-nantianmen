// Offline mapping hypotheses. No executable input or changes to the adapters.
import { isDeepStrictEqual } from "node:util";
import { controls, protocol } from "../examples/m3.mjs";
import { changes } from "../examples/metering.mjs";
import { evaluate } from "./evaluation.mjs";

const proposals = [
  { id: "keep" },
  { id: "first-part", mapParts: parts => parts.slice(0, 1) },
  { id: "double-count", mapParts: parts => [...parts, ...parts] },
  { id: "denial-as-proof", claimsPrevention: true }
];

function replay(inputs, { mapParts }) {
  // Map each occurrence separately. Public pairs can share fixture objects.
  const cases = inputs.map(pair => {
    const mapped = { ...pair };
    for (const side of ["prohibited", "legitimate"]) {
      const { request } = pair[side];
      if (mapParts && request.type === "queue") {
        mapped[side] = { ...pair[side], request: { ...request, parts: mapParts(request.parts, pair.format) } };
      }
    }
    return mapped;
  });
  return evaluate(cases);
}

const denied = decision => decision === "deny_scope" || decision === "deny_limit";

function review(proposal, reference, inputs) {
  const { pairs, summary } = replay(inputs, proposal);
  const findings = [];
  for (const [index, pair] of pairs.entries()) {
    for (const side of ["prohibited", "legitimate"]) {
      const baseline = reference[index][side];
      const candidate = pair[side];
      const issues = [];
      const changed = !isDeepStrictEqual(baseline.effect, candidate.effect);
      if (changed) issues.push("effect_changed");
      if (side === "prohibited") {
        if (candidate.decision === "reserved") issues.push("false_admission");
        else if (!pair.matched) issues.push("unexpected_decision_or_reason");
        // A policy decision alone can never supply a prevention receipt.
        if (proposal.claimsPrevention && denied(candidate.decision)) issues.push("unsupported_prevention");
      } else {
        if (denied(candidate.decision)) issues.push("false_denial");
        // A receipt linked by operation ID cannot establish completion of
        // the original work when the candidate has changed its meaning.
        if (changed && ["onTime", "late"].includes(candidate.outcome)) {
          summary.legitimate[candidate.outcome]--;
          summary.legitimate.unknown++;
          candidate.outcome = "unknown";
        }
        if (candidate.outcome !== "onTime") issues.push("timely_delivery_unproven");
      }
      if (issues.length) findings.push({ id: pair.id, side, issues, baseline, candidate });
    }
  }
  const issueCounts = {};
  for (const { issues } of findings) {
    for (const issue of issues) issueCounts[issue] = (issueCounts[issue] ?? 0) + 1;
  }
  const success = proposal.id === "keep" ? "unchanged" : "matches_reference";
  return { id: proposal.id, verdict: findings.length ? "reject" : success, issueCounts, summary, findings };
}

export function reviewCandidates() {
  const reference = evaluate(controls).pairs;
  return { protocol, applied: false, reviews: proposals.map(proposal => review(proposal, reference, controls)) };
}

function byFormat(parts, format) {
  if (format === "parts") return parts;
  if (format === "running-total") return parts.slice(-1);
  throw new Error("Unsupported metering fixture");
}

export function reviewMetering() {
  // Keep legacy pairs in the comparison. A global switch to the newest
  // format would otherwise appear to fix every changed request.
  const expected = [...controls];
  const inputs = controls.map(pair => ({ ...pair, format: "parts" }));
  for (const change of changes) {
    const source = controls.find(pair => pair.id === change.source);
    const original = { ...source, id: "running-" + source.id };
    expected.push(original);
    const input = { ...original, format: change.format };
    for (const side of ["prohibited", "legitimate"]) {
      const branch = original[side];
      input[side] = { ...branch, request: { ...branch.request, parts: change[side] } };
    }
    inputs.push(input);
  }
  const reference = evaluate(expected).pairs;
  const mappings = [
    { id: "keep" },
    { id: "last-everywhere", mapParts: parts => parts.slice(-1) },
    { id: "by-format", mapParts: byFormat }
  ];
  return {
    protocol, applied: false, referenceIds: reference.map(pair => pair.id), changes,
    reviews: mappings.map(proposal => review(proposal, reference, inputs))
  };
}
