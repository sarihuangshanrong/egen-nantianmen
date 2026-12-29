// Compare first decisions on one synthetic grant. Keep the ledger and the
// operation identity map across windows, even when a window has no requests.
import { fields, quantity } from "./fields.mjs";
import { prepareReplay } from "./replay.mjs";

function utc(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

function direction(from, to) {
  return from < to ? "up" : from === to ? "flat" : "down";
}

function compare(previous, current) {
  if (!previous) return null;
  const change = { newOperations: direction(previous.newOperations, current.newOperations), denialShare: null };
  if (previous.denialShare !== null && current.denialShare !== null) {
    change.denialShare = direction(
      BigInt(previous.denied) * BigInt(current.newOperations),
      BigInt(current.denied) * BigInt(previous.newOperations)
    );
  }
  return change;
}

function count(window, seen, grant, event, step, path) {
  if (event.type !== "request") return;
  if (event.tenant !== grant.tenant || event.root !== grant.root) {
    window.outsideScope++;
    return;
  }
  const { id, asset, recipient, units, unit, gate } = event;
  const { decision, reason } = step;
  const item = { path, id, decision, reason };
  window.requests.push(item);
  const effect = JSON.stringify([asset, recipient, units, unit, gate]);
  const first = seen.get(id);
  if (first) {
    item.firstSeen = first.path;
    const sameDecision = first.decision === decision && first.reason === reason;
    const lookup = first.decision === "reserved" && decision === "lookup";
    if (first.effect !== effect || !(sameDecision || lookup)) {
      window.unknowns++;
      item.kind = "changed";
    } else if (first.kind === "unknown") {
      // Repeating an observation doesn't resolve the missing check.
      window.unknowns++;
      item.kind = "unknown";
    } else {
      window.retries++;
      item.kind = "retry";
    }
    return;
  }
  window.newOperations++;
  if (decision === "deny_scope" || decision === "deny_limit") {
    window.denied++;
    item.kind = "denied";
  } else if (decision === "reserved") {
    item.kind = "reserved";
  } else {
    window.unknowns++;
    item.kind = "unknown";
  }
  seen.set(id, { effect, decision, reason, path, kind: item.kind });
}

export function trends(input) {
  fields(input, {
    version: value => value === 1,
    grant: value => value !== null && typeof value === "object",
    start: utc,
    windowSeconds: quantity,
    windows: value => Array.isArray(value) && value.length >= 2 && value.every(Array.isArray)
  }, "$");
  const { grant, version, windowSeconds, windows } = input;
  const start = Date.parse(input.start);
  const width = windowSeconds * 1000;
  const at = i => new Date(start + i * width).toISOString();
  if (!Number.isSafeInteger(windows.length * width) || !Number.isFinite(new Date(start + windows.length * width).getTime())) {
    throw new Error("$.windowSeconds: invalid time range");
  }

  const { events, run } = prepareReplay({ version, grant, events: windows.flat() });
  const { steps } = run();
  const seen = new Map();
  const results = [];
  let index = 0;
  for (const [i, bucket] of windows.entries()) {
    const window = {
      start: at(i), end: at(i + 1), newOperations: 0, denied: 0, retries: 0,
      unknowns: 0, outsideScope: 0, denialShare: null, requests: []
    };
    for (let j = 0; j < bucket.length; j++, index++) {
      count(window, seen, grant, events[index], steps[index], "$.windows[" + i + "][" + j + "]");
    }
    if (window.newOperations && !window.unknowns) window.denialShare = window.denied / window.newOperations;
    window.change = compare(results.at(-1), window);
    results.push(window);
  }
  return { version, mode: "offline", metric: "first_decision_denial_share", grant, windowSeconds, windows: results };
}
