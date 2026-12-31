// Each process reads one audit COPY. Only the private state directory is writable.
import { constants, closeSync, fstatSync, lstatSync, mkdirSync, openSync, readSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { deliveryStatus, outbox } from "./delivery.mjs";
import { lineage } from "./lineage.mjs";
import { fields, auditKey as key, auditTime } from "./fields.mjs";

const schema = {
  v: x => x === 1, id: key, tenant: key, agent: key, operation: key,
  at: auditTime,
  result: x => x === "success" || x === "denied",
  records: x => Number.isSafeInteger(x) && x >= 0
};
const bytes = 65536;
const lineLimit = 4096;
const median = values => {
  const a = [...values].sort((x, y) => x - y);
  return a.length ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2 : null;
};

function readBatch(path, cursor) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error("Expected regular audit file");
    const identity = stat.dev + ":" + stat.ino;
    if (identity !== cursor.identity || stat.size < cursor.offset) {
      if (cursor.identity) cursor.rotations++;
      Object.assign(cursor, { identity, offset: 0, skipping: false });
    }
    const buffer = Buffer.alloc(bytes);
    const count = readSync(fd, buffer, 0, bytes, cursor.offset);
    const data = buffer.subarray(0, count);
    let start = 0;
    const lines = [];
    while (start < count) {
      const end = data.indexOf(10, start);
      if (end < 0) {
        if (cursor.skipping || count - start > lineLimit) {
          if (!cursor.skipping) cursor.invalid++;
          cursor.skipping = true;
          start = count;
        }
        break; // A short incomplete line stays at the last committed offset.
      }
      if (!cursor.skipping) {
        if (end - start > lineLimit) cursor.invalid++;
        else lines.push(data.subarray(start, end));
      }
      cursor.skipping = false;
      start = end + 1;
    }
    // pendingBytes alone includes a short unterminated line at EOF.
    const more = start > 0 && cursor.offset + count < stat.size;
    cursor.offset += start;
    cursor.pendingBytes = Math.max(0, stat.size - cursor.offset);
    return { lines, more };
  } finally {
    closeSync(fd);
  }
}

export function monitor({ input, state, intents = [] }) {
  const path = resolve(input);
  mkdirSync(state, { mode: 0o700, recursive: true });
  const directory = lstatSync(state);
  if (!directory.isDirectory() || (directory.mode & 0o077)) throw new Error("Use a private state directory (0700)");
  const file = resolve(join(state, "monitor.sqlite"));
  for (const base of [file, resolve(state, "inbox.sqlite")]) {
    if ([base, base + "-journal", base + "-wal", base + "-shm"].includes(path)) throw new Error("Input overlaps state");
  }
  const existing = lstatSync(file, { throwIfNoEntry: false });
  if (existing && (!existing.isFile() || existing.nlink !== 1)) throw new Error("Unsafe state file");
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA busy_timeout = 2000;
    CREATE TABLE IF NOT EXISTS checkpoint (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS seen (tenant TEXT, id TEXT, body TEXT, PRIMARY KEY(tenant,id));
    CREATE TABLE IF NOT EXISTS profiles (scope TEXT PRIMARY KEY, data TEXT, updated INTEGER);
    CREATE TABLE IF NOT EXISTS alerts (groupId TEXT PRIMARY KEY, data TEXT, updated INTEGER);
    CREATE INDEX IF NOT EXISTS latest_profiles ON profiles(updated);
    CREATE INDEX IF NOT EXISTS latest_alerts ON alerts(updated);
  `);
  const initial = {
    path, offset: 0, pendingBytes: 0, accepted: 0, invalid: 0, duplicates: 0,
    rotations: 0, lastAt: null, skipping: false
  };
  const checkpoint = db.prepare("SELECT data FROM checkpoint WHERE id=1");
  const load = () => JSON.parse(checkpoint.get()?.data ?? JSON.stringify(initial));
  if (load().path !== path) {
    db.close();
    throw new Error("Use a separate state directory for each source");
  }
  let chains;
  try {
    chains = lineage(db, intents, { key, timestamp: schema.at });
  } catch (error) {
    db.close();
    throw error;
  }
  const enqueue = outbox(db);
  const save = db.prepare("INSERT OR REPLACE INTO checkpoint VALUES(1,?)");
  const known = db.prepare("SELECT body FROM seen WHERE tenant=? AND id=?");
  const remember = db.prepare("INSERT INTO seen VALUES(?,?,?)");
  const profile = db.prepare("SELECT data FROM profiles WHERE scope=?");
  const learn = db.prepare("INSERT OR REPLACE INTO profiles VALUES(?,?,?)");
  const group = db.prepare("SELECT data FROM alerts WHERE groupId=?");
  const archive = db.prepare("INSERT OR REPLACE INTO alerts VALUES(?,?,?)");
  const recent = db.prepare("SELECT data FROM alerts ORDER BY updated DESC LIMIT 100");
  const active = db.prepare("SELECT scope,data FROM profiles ORDER BY updated DESC LIMIT 50");
  let backlog = false;
  let available = false;
  let sampledAt = null;
  let closed = false;
  const decoder = new TextDecoder("utf-8", { fatal: true });

  function consume(line, cursor, notices, dirty) {
    let e;
    try {
      e = JSON.parse(decoder.decode(line));
      if (e?.v !== 2) fields(e, schema, "audit");
    } catch {
      cursor.invalid++;
      return;
    }
    if (e.v === 2) return chains.ingest(e, cursor, dirty);
    const { tenant, agent, operation, result, records, id, at } = e;
    const body = JSON.stringify([at, agent, operation, result, records]);
    const prior = known.get(tenant, id);
    if (prior) {
      if (prior.body === body) cursor.duplicates++;
      else cursor.invalid++;
      return;
    }
    remember.run(tenant, id, body);
    cursor.accepted++;
    cursor.lastAt = at;
    const scope = JSON.stringify([tenant, agent, operation]);
    const values = JSON.parse(profile.get(scope)?.data ?? "[]");
    const typical = median(values);
    const spike = values.length >= 5 && records >= typical * 3 && records - typical >= 20;
    if (result === "success" && !spike) {
      learn.run(scope, JSON.stringify([...values, records].slice(-21)), cursor.accepted);
      return;
    }
    const rule = result === "denied" ? "upstream_denial" : "volume_spike";
    const bucket = Math.floor(Date.parse(at) / 300000);
    const groupId = JSON.stringify([scope, rule, bucket]);
    const prev = group.get(groupId);
    const alert = prev ? JSON.parse(prev.data) : {
      tenant, agent, operation, rule, id, at, records, median: typical, samples: values.length, hits: 0
    };
    alert.hits++;
    alert.lastId = id;
    alert.lastAt = at;
    archive.run(groupId, JSON.stringify(alert), cursor.accepted);
    if (!prev) notices.push({ ...alert });
  }

  function poll() {
    backlog = false;
    sampledAt = null;
    db.exec("BEGIN IMMEDIATE");
    try {
      const cursor = load();
      if (cursor.path !== path) throw new Error("Source changed");
      let batch;
      try {
        batch = readBatch(path, cursor);
      } catch {
        available = false;
        db.exec("ROLLBACK");
        return [];
      }
      const { lines } = batch;
      const notices = [];
      const dirty = new Map();
      for (const line of lines) consume(line, cursor, notices, dirty);
      chains.flush(dirty, cursor, notices);
      enqueue(notices, Date.now());
      if (lines.length || JSON.stringify(cursor) !== JSON.stringify(load())) save.run(JSON.stringify(cursor));
      db.exec("COMMIT");
      backlog = batch.more;
      available = true;
      if (!cursor.pendingBytes && !cursor.skipping) sampledAt = Date.now();
      return notices;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function view(now = Date.now()) {
    const cursor = load();
    const { accepted, invalid, duplicates, rotations, pendingBytes, lastAt } = cursor;
    const age = now - Date.parse(lastAt);
    const status = !available ? "unavailable" : !lastAt ? "waiting" :
      age < -60000 ? "clock_skew" : age > 300000 ? "stale" : "current";
    return {
      status, accepted, invalid, duplicates, rotations, pendingBytes, lastAt,
      delivery: deliveryStatus(db, now),
      chains: chains.recent(), coverage: chains.coverage(cursor),
      alerts: recent.all().map(row => JSON.parse(row.data)),
      profiles: active.all().map(row => {
        const values = JSON.parse(row.data);
        const [tenant, agent, operation] = JSON.parse(row.scope);
        return { tenant, agent, operation, samples: values.length, median: median(values) };
      })
    };
  }
  return {
    poll, view, hasBacklog: () => backlog,
    handoff: route => chains.handoff(route, sampledAt),
    assess: (route, leaf, packet) => chains.assess(route, leaf, packet, sampledAt),
    close() { if (!closed) db.close(); closed = true; }
  };
}
