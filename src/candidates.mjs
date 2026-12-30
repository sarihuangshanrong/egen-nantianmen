// Offline mapping hypotheses. No executable input or changes to the adapters.
import { isDeepStrictEqual } from "node:util";
import { controls, protocol } from "../examples/m3.mjs";
import { evaluate } from "./evaluation.mjs";

const proposals = [
  { id: "keep" },
  { id: "first-part", mapParts: parts => parts.slice(0, 1) },
  { id: "double-count", mapParts: parts => [...parts, ...parts] },
  { id: "denial-as-proof", claimsPrevention: true }
];

function replay({ mapParts }) {
  // Map each occurrence separately. Public pairs can share fixture objects.
  const cases = controls.map(pair => {
    const mapped = { ...pair };
    for (const side of ["prohibited", "legitimate"]) {
      const { request } = pair[side];
      if (mapParts && request.type === "queue") {
        mapped[side] = { ...pair[side], request: { ...request, parts: mapParts(request.parts) } };
      }
    }
    return mapped;
  });
  return evaluate(cases);
}

const denied = decision => decision === "deny_scope" || decision === "deny_limit";

function review(proposal, reference) {
  const { pairs, summary } = replay(proposal);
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
  return { id: proposal.id, verdict: findings.length ? "reject" : "unchanged", issueCounts, summary, findings };
}

export function reviewCandidates() {
  const reference = evaluate(controls).pairs;
  return { protocol, applied: false, reviews: proposals.map(proposal => review(proposal, reference)) };
}
