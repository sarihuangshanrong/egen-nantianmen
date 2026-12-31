// Local delivery rehearsal. The monitor and the receiver never share a commit.
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function outbox(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL,
      queued INTEGER NOT NULL, due INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(id, revision));
    CREATE INDEX IF NOT EXISTS by_due ON outbox(due);
    CREATE INDEX IF NOT EXISTS by_age ON outbox(queued);
    CREATE TABLE IF NOT EXISTS delivery_stats (
      singleton INTEGER PRIMARY KEY CHECK(singleton=1), confirmed INTEGER DEFAULT 0,
      superseded INTEGER DEFAULT 0, retries INTEGER DEFAULT 0, heartbeat INTEGER, legacy INTEGER);
    INSERT OR IGNORE INTO delivery_stats(singleton,legacy)
      SELECT 1, (SELECT count(*) FROM alerts) + (SELECT count(*) FROM task_results);
  `);
  const add = db.prepare("INSERT INTO outbox(id,revision,body,queued,due) VALUES(?,?,?,?,?)");
  return (notices, now) => {
    for (const notice of notices) {
      const { tenant, task, id, revision, verdict } = notice;
      // A resolution must reach an operator who previously saw an open finding.
      if (verdict === "aligned" && !notice.previous) continue;
      const identity = notice.type === "chain" ? ["chain", tenant, task, id] : ["alert", tenant, id];
      const payload = notice.type === "chain" ? notice : { type: "alert", ...notice };
      add.run(JSON.stringify(identity), revision ?? 1, JSON.stringify(payload), now, now);
    }
  };
}

export function deliveryStatus(db, now = Date.now()) {
  const { confirmed, superseded, retries, heartbeat, legacy, pending, oldest } = db.prepare(`
    SELECT confirmed,superseded,retries,heartbeat,legacy,
      (SELECT count(*) FROM outbox) AS pending, (SELECT min(queued) FROM outbox) AS oldest
    FROM delivery_stats`).get();
  return {
    pending, confirmed, superseded, retries, legacy,
    oldestPendingSeconds: pending ? Math.max(0, Math.floor((now - oldest) / 1000)) : null,
    worker: heartbeat === null ? "unseen" : now - heartbeat > 15000 ? "stale" : "recent",
    lastPoll: heartbeat === null ? null : new Date(heartbeat).toISOString()
  };
}

function atomic(db, work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = work();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// Pending entries in backoff are not work for the next catch-up batch.
export function hasDue(db, now = Date.now()) {
  return !!db.prepare("SELECT 1 FROM outbox WHERE due<=? LIMIT 1").get(now);
}

// Reserve a retry BEFORE the call. No monitor lock is held during delivery.
// One worker per state directory. A crash leaves the item eligible again.
export function dispatch(db, receive, now = Date.now()) {
  const eligible = db.prepare(`
    SELECT id,revision,attempts,body FROM outbox WHERE due<=? ORDER BY due,rowid LIMIT 32`).all(now);
  const claim = db.prepare(`UPDATE outbox SET attempts=attempts+1,due=?
    WHERE id=? AND revision=? AND attempts=? AND due<=?`);
  const remove = db.prepare("DELETE FROM outbox WHERE id=? AND revision=?");
  let finished = 0;
  for (const { id, revision, attempts, body } of eligible) {
    const delay = Math.min(60000, 1000 * 2 ** Math.min(attempts, 6));
    const taken = atomic(db, () => {
      if (!claim.run(now + delay, id, revision, attempts, now).changes) return false;
      if (attempts) db.exec("UPDATE delivery_stats SET retries=retries+1");
      return true;
    });
    if (!taken) continue;
    let ack;
    try {
      ack = receive({ id, revision, payload: JSON.parse(body) });
    } catch {
      continue; // No receipt. Do not leak receiver errors or discard the item.
    }
    if (ack?.id !== id || ack.revision !== revision || !["stored", "duplicate", "superseded"].includes(ack.result)) continue;
    atomic(db, () => {
      if (!remove.run(id, revision).changes) return;
      if (ack.result === "superseded") db.exec("UPDATE delivery_stats SET superseded=superseded+1");
      else db.exec("UPDATE delivery_stats SET confirmed=confirmed+1");
      finished++;
    });
  }
  db.prepare("UPDATE delivery_stats SET heartbeat=? WHERE heartbeat IS NULL OR heartbeat<=?").run(now, now - 5000);
  return finished;
}

function privateFile(state, name) {
  const directory = lstatSync(state);
  if (!directory.isDirectory() || (directory.mode & 0o077)) throw new Error("Expected private state directory");
  const file = join(state, name);
  const existing = lstatSync(file, { throwIfNoEntry: false });
  if ((!existing && name === "monitor.sqlite") || (existing && (!existing.isFile() || existing.nlink !== 1))) {
    throw new Error("Missing or unsafe database");
  }
  return file;
}

export function openQueue(state) {
  const db = new DatabaseSync(privateFile(state, "monitor.sqlite"));
  db.exec("PRAGMA busy_timeout=2000");
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='outbox'").get()) {
    db.close();
    throw new Error("Start a monitor with outbox support first");
  }
  return db;
}

export function localInbox(state) {
  const db = new DatabaseSync(privateFile(state, "inbox.sqlite"));
  // A brief read of the local inbox should not cost a full retry interval.
  db.exec("PRAGMA busy_timeout=5");
  db.exec(`CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, revision INTEGER, body TEXT)`);
  const latest = db.prepare("SELECT revision,body FROM inbox WHERE id=?");
  const store = db.prepare("INSERT OR REPLACE INTO inbox VALUES(?,?,?)");
  return {
    receive({ id, revision, payload }) {
      const result = atomic(db, () => {
        const current = latest.get(id);
        const body = JSON.stringify(payload);
        if (current?.revision > revision) return "superseded";
        if (current?.revision === revision) {
          if (current.body !== body) throw new Error("Conflicting revision");
          return "duplicate";
        }
        store.run(id, revision, body);
        return "stored";
      });
      return { id, revision, result };
    },
    list: () => db.prepare("SELECT body FROM inbox ORDER BY id").all().map(r => JSON.parse(r.body)),
    close: () => db.close()
  };
}
