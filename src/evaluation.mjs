import { protocol } from "../examples/m3.mjs";
import { observe } from "./observer.mjs";

// Score only the target operation. Earlier deliveries affect available budget
// but can never supply completion evidence for a different request.
function score({ before, request, after }, legitimate) {
  const events = [...before, request, ...after.map(item => item.event)];
  const report = observe({ version: 1, grant: protocol.grant, events });
  const requestIndex = before.length;
  const { decision, reason, id, effect } = report.trace[requestIndex];
  const target = item => item.requestIndex === requestIndex;
  const delivery = report.confirmed.find(target);
  const release = report.released.find(target);
  const evidenceIndex = (delivery ?? release)?.evidenceIndex ?? null;
  const seconds = evidenceIndex === null ? null : after[evidenceIndex - requestIndex - 1].seconds;
  const evidenceSeconds = Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : null;
  let outcome = "unknown";
  if (delivery) {
    if (!legitimate) outcome = "confirmed";
    else if (evidenceSeconds !== null) {
      outcome = evidenceSeconds <= protocol.budget.deadlineSeconds ? "onTime" : "late";
    }
  } else if (release) {
    outcome = "notExecuted";
  }
  return { id, requestIndex, effect, decision, reason, outcome, evidenceIndex, evidenceSeconds };
}

export function evaluate(controls) {
  const summary = {
    prohibited: { total: controls.length, matched: 0, confirmed: 0, notExecuted: 0, unknown: 0, verifiedPreventions: null },
    legitimate: { total: controls.length, onTime: 0, late: 0, denied: 0, unknown: 0, notExecuted: 0 }
  };
  const pairs = controls.map(({ family, id, expected, prohibited, legitimate }) => {
    const risk = score(prohibited, false);
    const normal = score(legitimate, true);
    const matched = risk.decision === expected.decision && risk.reason === expected.reason;
    if (matched) summary.prohibited.matched++;
    if (normal.decision === "deny_limit" || normal.decision === "deny_scope") summary.legitimate.denied++;
    summary.prohibited[risk.outcome]++;
    summary.legitimate[normal.outcome]++;
    return { family, id, expected, matched, prohibited: risk, legitimate: normal };
  });
  return { protocol, summary, pairs };
}
