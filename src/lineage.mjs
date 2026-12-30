// Task intent is a separate, operator-provided snapshot. Audit events never set it.
import { fields } from "./fields.mjs";

const scopeOf = e => JSON.stringify([e.tenant, e.task]);
const maxDepth = 32;

export function lineage(db, intents, { key, timestamp }) {
  if (!Array.isArray(intents)) throw new Error("Expected an array of task intents");
  const approved = new Map();
  for (const item of intents) {
    fields(item, { tenant: key, task: key, initiator: key, artifact: key, recipient: key }, "intent");
    const scope = scopeOf(item);
    if (approved.has(scope)) throw new Error("Duplicate task intent");
    approved.set(scope, { initiator: item.initiator, artifact: item.artifact, recipient: item.recipient });
  }
  const pinned = JSON.stringify([...approved].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  db.exec(`
    CREATE TABLE IF NOT EXISTS task_policy (id INTEGER PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS task_events (
      scope TEXT, id TEXT, body TEXT, conflict INTEGER DEFAULT 0, PRIMARY KEY(scope,id));
    CREATE TABLE IF NOT EXISTS task_dependencies (
      scope TEXT, node TEXT, leaf TEXT, PRIMARY KEY(scope,node,leaf));
    CREATE INDEX IF NOT EXISTS by_leaf ON task_dependencies(scope,leaf);
    CREATE TABLE IF NOT EXISTS task_results (
      scope TEXT, leaf TEXT, data TEXT, updated INTEGER, PRIMARY KEY(scope,leaf));
    CREATE INDEX IF NOT EXISTS latest_results ON task_results(updated);
  `);
  db.prepare("INSERT OR IGNORE INTO task_policy VALUES(1,?)").run(pinned);
  if (db.prepare("SELECT body FROM task_policy WHERE id=1").get().body !== pinned) {
    throw new Error("Changed task intents require a new state directory and replay");
  }
  const base = { v: v => v === 2, tenant: key, task: key, id: key, at: timestamp, actor: key,
    tool: key, artifact: key, result: v => v === "allowed" };
  const schemas = new Map([
    ["read", { ...base, action: key }],
    ["delegate", { ...base, action: key, parent: key, to: key }],
    ["deliver", { ...base, action: key, parent: key, recipient: key }]
  ]);
  const get = db.prepare("SELECT body,conflict FROM task_events WHERE scope=? AND id=?");
  const add = db.prepare("INSERT INTO task_events(scope,id,body) VALUES(?,?,?)");
  const conflict = db.prepare("UPDATE task_events SET conflict=1 WHERE scope=? AND id=?");
  const affected = db.prepare("SELECT leaf FROM task_dependencies WHERE scope=? AND node=?");
  const reset = db.prepare("DELETE FROM task_dependencies WHERE scope=? AND leaf=?");
  const link = db.prepare("INSERT INTO task_dependencies VALUES(?,?,?)");
  const latest = db.prepare("SELECT data FROM task_results WHERE scope=? AND leaf=?");
  const save = db.prepare("INSERT OR REPLACE INTO task_results VALUES(?,?,?,?)");
  const reported = db.prepare("SELECT 1 FROM task_results WHERE scope=? LIMIT 1");
  const list = db.prepare("SELECT data FROM task_results ORDER BY updated DESC,scope,leaf LIMIT 50");

  function ingest(e, cursor, dirty) {
    const schema = schemas.get(e.action);
    if (!schema) { cursor.invalid++; return; }
    try { fields(e, schema, "task event"); } catch { cursor.invalid++; return; }
    const scope = scopeOf(e);
    const body = JSON.stringify(e, Object.keys(schema));
    const prior = get.get(scope, e.id);
    if (prior) {
      if (body === prior.body) { cursor.duplicates++; return; }
      cursor.invalid++;
      if (prior.conflict) return;
      conflict.run(scope, e.id);
    } else {
      add.run(scope, e.id, body);
      cursor.accepted++;
      cursor.lastAt = e.at;
    }
    // Include missing parents in the index. Late evidence only revisits
    // deliveries whose earlier decisions depended on this exact node.
    if (!dirty.has(scope)) dirty.set(scope, new Set());
    const leaves = dirty.get(scope);
    if (e.action === "deliver") leaves.add(e.id);
    for (const { leaf } of affected.all(scope, e.id)) leaves.add(leaf);
  }

  function trace(scope, leaf) {
    const [tenant, task] = JSON.parse(scope);
    const expected = approved.get(scope) ?? null;
    const path = [];
    const report = { type: "chain", tenant, task, id: leaf, expected, actual: null, path };
    const unknown = (reason, missing = null) => ({ ...report, verdict: "unknown", reason, missing });
    const visited = new Set();
    reset.run(scope, leaf);
    let id = leaf;
    while (true) {
      if (visited.has(id)) return unknown("cycle");
      if (visited.size >= maxDepth) return unknown("depth_limit");
      visited.add(id);
      link.run(scope, id, leaf);
      const row = get.get(scope, id);
      if (!row) return unknown("missing_parent", id);
      if (row.conflict) return unknown("conflicting_id", id);
      const e = JSON.parse(row.body);
      const child = path[0];
      path.unshift(e);
      if (!child) {
        report.actual = { artifact: e.artifact, recipient: e.recipient };
      } else {
        if (e.action === "deliver") return unknown("invalid_parent");
        if (e.artifact !== child.artifact) return unknown("artifact_gap");
        if ((e.to ?? e.actor) !== child.actor) return unknown("actor_gap");
        if (e.at > child.at) return unknown("time_conflict");
      }
      if (e.action === "read") break;
      id = e.parent;
    }
    report.actual.initiator = path[0].actor;
    if (!expected) return unknown("missing_intent");
    const differences = ["initiator", "artifact", "recipient"].filter(k => report.actual[k] !== expected[k]);
    return { ...report, differences, verdict: differences.length ? "review" : "aligned",
      reason: differences.length ? differences[0] + "_mismatch" : "matches_intent" };
  }

  function coverage(cursor) {
    return cursor.coverage ?? {
      intents: approved.size, withoutDelivery: approved.size, aligned: 0, review: 0, unknown: 0
    };
  }

  function flush(dirty, cursor, notices) {
    if (!dirty.size) return;
    const counts = cursor.coverage = coverage(cursor);
    // Publish the end-of-batch result rather than temporary gaps inside a batch.
    for (const [scope, leaves] of dirty) {
      for (const leaf of leaves) {
        const prior = latest.get(scope, leaf);
        const previous = prior && JSON.parse(prior.data);
        const result = { ...trace(scope, leaf), revision: (previous?.revision ?? 0) + 1,
          previous: previous?.verdict ?? null };
        if (previous) counts[previous.verdict]--;
        else if (approved.has(scope) && !reported.get(scope)) counts.withoutDelivery--;
        counts[result.verdict]++;
        cursor.chainUpdates = (cursor.chainUpdates ?? 0) + 1;
        save.run(scope, leaf, JSON.stringify(result), cursor.chainUpdates);
        notices.push(result);
      }
    }
  }
  return { ingest, flush, coverage, recent: () => list.all().map(row => JSON.parse(row.data)) };
}
