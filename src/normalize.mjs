// Join two already minimized audit exports. No time-based or fuzzy fallback.
import { fields, auditKey, auditTime } from "./fields.mjs";

const common = { tenant: auditKey, call: auditKey, actor: auditKey, tool: auditKey,
  action: x => ["read", "delegate", "deliver"].includes(x) };
const runtime = { ...common, task: auditKey, id: auditKey };
const audit = { ...common, at: auditTime, artifact: auditKey, result: x => x === "allowed" };
const tuple = (...values) => JSON.stringify(values);
const eventKey = e => tuple(e.tenant, e.task, e.id);

function index(rows, side, summary, eventOwners) {
  const calls = new Map();
  const seen = new Set();
  for (const [i, row] of rows.entries()) {
    const schema = { ...(side === "runtime" ? runtime : audit) };
    if (row?.action === "delegate") schema.to = auditKey;
    if (side === "runtime" && row?.action !== "read") schema.parent = auditKey;
    if (side === "audit" && row?.action === "deliver") schema.recipient = auditKey;
    try { fields(row, schema, side); }
    catch { throw new Error(side + " invalid row " + (i + 1)); }
    const key = tuple(row.tenant, row.call);
    if (side === "runtime") {
      // Detect competing owners even if one of the calls lacks tool evidence.
      const event = eventKey(row);
      if (!eventOwners.has(event)) eventOwners.set(event, key);
      else if (eventOwners.get(event) !== key) eventOwners.set(event, null);
    }
    const canonical = JSON.stringify(row, Object.keys(schema));
    if (seen.has(canonical)) summary.duplicates++;
    else if (!calls.has(key)) calls.set(key, { row, line: i + 1 });
    else calls.get(key).conflict ??= i + 1;
    seen.add(canonical);
  }
  return calls;
}

export function normalize(runtimeRows, auditRows) {
  const summary = {
    runtimeRows: runtimeRows.length, auditRows: auditRows.length, emitted: 0,
    duplicates: 0, excludedCalls: 0, gaps: {}, examples: [], sourceAuthenticated: false
  };
  const owners = new Map();
  const spans = index(runtimeRows, "runtime", summary, owners);
  const evidence = index(auditRows, "audit", summary, owners);
  const rows = [];
  const references = new Map();
  const gap = (code, key) => {
    summary.gaps[code] = (summary.gaps[code] ?? 0) + 1;
    if (summary.examples.length >= 10) return;
    const lines = entry => entry ? [entry.line, entry.conflict].filter(Boolean) : [];
    summary.examples.push({ code, runtime: lines(spans.get(key)), audit: lines(evidence.get(key)) });
  };
  for (const key of new Set([...evidence.keys(), ...spans.keys()])) {
    const span = spans.get(key)?.row, record = evidence.get(key)?.row;
    let reason;
    if (spans.get(key)?.conflict || evidence.get(key)?.conflict) reason = "ambiguous_call";
    else if (!span) reason = "audit_only";
    else if (!record) reason = "runtime_only";
    else if (!owners.get(eventKey(span))) reason = "ambiguous_event";
    else {
      const mismatch = ["actor", "tool", "action", "to"].find(k => span[k] !== record[k]);
      if (mismatch) reason = mismatch + "_mismatch";
    }
    if (reason) {
      summary.excludedCalls++;
      gap(reason, key);
      continue;
    }
    const { task, id, parent } = span;
    const { call, ...facts } = record;
    references.set(eventKey(span), key);
    rows.push({ v: 2, task, id, ...facts, ...(parent ? { parent } : {}) });
  }
  // A known reference without a matching record is useful evidence of a gap.
  // Preserve the child so the monitor can report unknown and revise it later.
  const present = new Set(rows.map(eventKey));
  for (const e of rows) {
    if (e.parent && !present.has(tuple(e.tenant, e.task, e.parent))) gap("missing_parent_record", references.get(eventKey(e)));
  }
  summary.emitted = rows.length;
  return { rows, summary };
}
