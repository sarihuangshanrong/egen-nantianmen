// Read-only, one boundary per assessment. The caller supplies a LOCAL route,
// never a route derived from the received document.
import { fields, auditKey, auditTime } from "./fields.mjs";

const routeSchema = { from: auditKey, to: auditKey, tenant: auditKey, task: auditKey, handoff: auditKey };
const ttl = 60000;
function scopeOf(route) {
  fields(route, routeSchema, "route");
  if (route.from === route.to) throw new Error("Expected distinct sentinels");
  return JSON.stringify([route.tenant, route.task]);
}

export function linkGap(parent, child) {
  if (parent.action === "deliver") return "invalid_parent";
  if (parent.artifact !== child.artifact) return "artifact_gap";
  if ((parent.to ?? parent.actor) !== child.actor) return "actor_gap";
  if (parent.at > child.at) return "time_conflict";
  return null;
}

const fresh = (sample, now) => Number.isSafeInteger(sample) && sample <= now && now - sample < ttl;

export function handoffs(get, latest, maxDepth) {
  const schema = {
    v: v => v === 1, ...routeSchema, initiator: auditKey, delegate: auditKey,
    artifact: auditKey, at: auditTime, sampledAt: Number.isSafeInteger,
    ancestors: ids => Array.isArray(ids) && ids.length > 0 && ids.length < maxDepth &&
      Array.from(ids).every(auditKey)
  };

  function handoff(route, sampledAt) {
    const scope = scopeOf(route);
    if (!fresh(sampledAt, Date.now())) return null;
    const visited = new Set();
    let id = route.handoff, boundary, child;
    while (visited.size < maxDepth - 1 && !visited.has(id)) {
      visited.add(id);
      const row = get.get(scope, id);
      if (!row || row.conflict) return null;
      const e = JSON.parse(row.body);
      if (!child) {
        if (e.action !== "delegate") return null;
        boundary = e;
      } else if (linkGap(e, child)) return null;
      if (e.action === "read") {
        return { v: 1, ...route, ancestors: [...visited].slice(1), initiator: e.actor,
          delegate: boundary.to, artifact: boundary.artifact, at: boundary.at, sampledAt };
      }
      child = e;
      id = e.parent;
    }
    return null;
  }

  function assess(route, leaf, packet, sampledAt) {
    const scope = scopeOf(route);
    if (!auditKey(leaf)) throw new Error("Invalid local delivery ID");
    const unknown = reason => ({ signal: "unknown", reason });
    const now = Date.now();
    if (!fresh(sampledAt, now)) return unknown("local_unavailable");
    if (!packet) return unknown("no_handoff");
    try { fields(packet, schema, "handoff"); } catch { return unknown("invalid_handoff"); }
    if (Object.keys(routeSchema).some(k => packet[k] !== route[k])) return unknown("route_mismatch");
    if (!fresh(packet.sampledAt, now)) return unknown("expired_or_future");
    const row = latest.get(scope, leaf);
    const local = row && JSON.parse(row.data);
    if (local?.reason !== "missing_parent" || local.missing !== route.handoff) return unknown("no_matching_gap");
    if (!local.expected) return unknown("missing_intent");
    const ids = [...packet.ancestors, route.handoff, ...local.path.map(e => e.id)];
    if (ids.length > maxDepth || new Set(ids).size !== ids.length) return unknown("ambiguous_path");
    // An ID-only prefix cannot establish equality with a partial local copy.
    if (packet.ancestors.some(id => get.get(scope, id))) return unknown("overlapping_evidence");
    const gap = linkGap({ to: packet.delegate, at: packet.at, artifact: packet.artifact }, local.path[0]);
    if (gap) return unknown(gap);
    const actual = { ...local.actual, initiator: packet.initiator };
    const differences = ["initiator", "artifact", "recipient"].filter(k => actual[k] !== local.expected[k]);
    return { signal: differences.length ? "review" : "match", differences };
  }
  return { handoff, assess };
}
