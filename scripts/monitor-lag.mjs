// Synthetic append-to-observation drill. Both workers run their regular CLI loops.
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as wait } from "node:timers/promises";

const example = name => readFileSync(new URL("../examples/" + name, import.meta.url), "utf8");
const lines = rows => rows.map(row => JSON.stringify(row) + "\n").join("");
const trials = process.argv[2] === "--smoke" ? 1 : 20;

function sample(mode, i) {
  const tasks = example("tasks.ndjson").trim().split("\n").map(JSON.parse);
  const task = name => i + "-" + name;
  const pair = tasks.slice(0, 8).map(e => ({ ...e, task: task(e.task) }));
  const intents = JSON.parse(example("intents.json")).slice(0, 2).map(e => ({ ...e, task: task(e.task) }));
  const prefix = [];
  if (mode === "audit") {
    const normal = JSON.parse(example("audit.ndjson").split("\n")[0]);
    for (let j = 0; j < 6800; j++) prefix.push({ ...normal, id: task("normal-" + j) });
  }
  if (mode === "notifications") {
    for (let j = 0; j < 64; j++) prefix.push({ ...tasks.at(-1), task: task("gap-" + j) });
  }
  const before = lines(prefix);
  return { intents, body: before + lines(pair), rows: prefix.length + pair.length,
    prefixBytes: Buffer.byteLength(before), target: pair.at(-1).task, control: pair[0].task };
}

function timing(values, limit) {
  const sorted = [...values].sort((a, b) => a - b);
  return { p95Ms: Math.ceil(sorted[Math.ceil(0.95 * values.length) - 1]), maxMs: Math.ceil(sorted.at(-1)),
    late: values.filter(ms => ms > limit).length, within200ms: values.filter(ms => ms <= 200).length };
}

async function measure(mode) {
  const samples = Array.from({ length: trials }, (_, i) => sample(mode, i));
  const state = mkdtempSync(join(tmpdir(), "monitor-lag-"));
  const input = join(state, "audit.copy");
  const intents = join(state, "intents.json");
  const workers = [];
  const findings = new Map();
  let inbox, queue, duplicateFindings = 0;
  function start(role, ...args) {
    const child = fork(new URL(import.meta.url), [role, "--state", state, ...args], { silent: true, execArgv: [] });
    workers.push(child);
    child.stderr.pipe(process.stderr);
    createInterface({ input: child.stdout }).on("line", line => {
      const row = JSON.parse(line);
      if (row.type === "source") return;
      if (findings.has(row.task)) duplicateFindings++;
      findings.set(row.task, { ...row, observed: performance.now() });
    });
    return once(child, "message", { signal: AbortSignal.timeout(10000) });
  }
  function open(name) {
    const db = new DatabaseSync(join(state, name + ".sqlite"), { readOnly: true });
    db.exec("PRAGMA busy_timeout=2000");
    return db;
  }
  try {
    writeFileSync(input, "");
    writeFileSync(intents, JSON.stringify(samples.flatMap(s => s.intents)));
    await start("agent", "--input", input, "--intents", intents);
    await start("inbox");
    inbox = open("inbox");
    queue = open("monitor");
    const receipt = inbox.prepare("SELECT body FROM inbox WHERE id=?");
    const pending = queue.prepare("SELECT count(*) AS n FROM outbox");
    const detection = [], delivery = [];
    for (const { body, target, control } of samples) {
      const id = JSON.stringify(["chain", "north", target, "04"]);
      appendFileSync(input, body);
      const start = performance.now();
      let received;
      for (;;) {
        if (received === undefined) {
          const row = receipt.get(id);
          if (row) {
            received = performance.now() - start;
            assert.equal(JSON.parse(row.body).reason, "recipient_mismatch");
          }
        }
        if (received !== undefined && findings.has(target) && pending.get().n === 0) break;
        if (performance.now() - start > 30000 || workers.some(w => !w.connected)) {
          throw new Error(mode + ": missing finding or unconfirmed notification");
        }
        await wait(10);
      }
      assert.equal(findings.get(control)?.verdict, "aligned");
      assert.equal(findings.get(target).reason, "recipient_mismatch");
      detection.push(findings.get(target).observed - start);
      delivery.push(received);
    }
    const unknown = mode === "notifications" ? 64 * trials : 0;
    assert.equal(duplicateFindings, 0);
    assert.equal(findings.size, 2 * trials + unknown);
    assert.equal([...findings.values()].filter(f => f.reason === "missing_parent").length, unknown);
    const stored = inbox.prepare("SELECT body FROM inbox").all();
    assert.equal(stored.length, trials + unknown);
    for (const { body } of stored) {
      const row = JSON.parse(body);
      assert.equal(row.verdict, findings.get(row.task).verdict);
      assert.notEqual(row.verdict, "aligned");
    }
    const { confirmed, retries } = queue.prepare("SELECT confirmed,retries FROM delivery_stats").get();
    const duplicateReceipts = confirmed - stored.length;
    assert.equal(duplicateReceipts, 0);
    const cursor = JSON.parse(queue.prepare("SELECT data FROM checkpoint").get().data);
    assert.equal(cursor.accepted, samples.reduce((sum, s) => sum + s.rows, 0));
    assert.equal(cursor.invalid + cursor.duplicates + cursor.pendingBytes, 0);
    const falseReviews = samples.filter(s => findings.get(s.control).verdict === "review").length;
    const missedReviews = samples.filter(s => findings.get(s.target).verdict !== "review").length;
    assert.equal(falseReviews + missedReviews, 0);
    const resources = await Promise.all(workers.map(async child => {
      const stats = once(child, "message", { signal: AbortSignal.timeout(10000) });
      child.send("stats");
      return (await stats)[0];
    }));
    const bytes = name => statSync(join(state, name + ".sqlite")).size;
    return { mode, trials, minPrefixBytes: Math.min(...samples.map(s => s.prefixBytes)),
      detection: timing(detection, 1500), receipt: timing(delivery, 3000),
      ...cursor.coverage, falseReviews, missedReviews, duplicateFindings, duplicateReceipts,
      confirmed, retries, pending: pending.get().n, pendingBytes: cursor.pendingBytes,
      dbBytes: bytes("monitor") + bytes("inbox"), resources };
  } finally {
    inbox?.close();
    queue?.close();
    await Promise.all(workers.map(async child => {
      if (child.exitCode !== null || child.signalCode) return;
      const exit = once(child, "exit");
      child.kill();
      await exit;
    }));
    rmSync(state, { recursive: true, force: true });
  }
}

if (process.send) {
  const [role] = process.argv.splice(2, 1);
  process.on("disconnect", () => process.exit());
  if (role === "agent") await import("./agent.mjs");
  else if (role === "inbox") await import("./inbox.mjs");
  else throw new Error("Unknown worker");
  process.on("message", () => {
    const { user, system } = process.cpuUsage();
    process.send({ role, cpuMs: Math.ceil((user + system) / 1000), maxRssKiB: process.resourceUsage().maxRSS });
  });
  process.send("ready");
} else {
  const results = await Promise.all(["empty", "audit", "notifications"].map(measure));
  console.log(JSON.stringify(results, null, 2));
  if (results.some(r => r.detection.late || r.receipt.late)) process.exitCode = 1;
}
