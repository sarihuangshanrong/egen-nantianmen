// Optional single-host store for small synthetic traces. Rebuild the ledger
// under a write lock so another process cannot spend the same allowance.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { prepareReplay } from "./replay.mjs";

export function appendReplay(directory, record) {
  const { events, run } = prepareReplay(record);
  const { tenant, root } = record.grant;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, "nantianmen-v1.sqlite"));
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    db.exec("BEGIN IMMEDIATE");
    db.exec(`
      CREATE TABLE IF NOT EXISTS grants (
        tenant TEXT NOT NULL, root TEXT NOT NULL, config TEXT NOT NULL,
        PRIMARY KEY (tenant, root)
      );
      CREATE TABLE IF NOT EXISTS events (
        seq INTEGER PRIMARY KEY, tenant TEXT NOT NULL, root TEXT NOT NULL, payload TEXT NOT NULL,
        FOREIGN KEY (tenant, root) REFERENCES grants (tenant, root)
      );
      CREATE INDEX IF NOT EXISTS events_by_grant ON events (tenant, root, seq);
    `);
    const row = db.prepare("SELECT config FROM grants WHERE tenant = ? AND root = ?").get(tenant, root);
    if (!row) {
      db.prepare("INSERT INTO grants VALUES (?, ?, ?)").run(tenant, root, JSON.stringify(record.grant));
    } else if (!isDeepStrictEqual(JSON.parse(row.config), record.grant)) {
      throw new Error("$.grant: grant mismatch for an existing tenant and root");
    }

    const prior = db.prepare("SELECT payload FROM events WHERE tenant = ? AND root = ? ORDER BY seq");
    let priorEvents = 0;
    function* history() {
      for (const entry of prior.iterate(tenant, root)) {
        priorEvents++;
        yield JSON.parse(entry.payload);
      }
    }
    const result = run(history());
    const insert = db.prepare("INSERT INTO events (tenant, root, payload) VALUES (?, ?, ?)");
    for (const event of events) insert.run(tenant, root, JSON.stringify(event));
    db.exec("COMMIT");
    return { ...result, priorEvents };
  } finally {
    // Closing also rolls back any unfinished transaction.
    db.close();
  }
}
