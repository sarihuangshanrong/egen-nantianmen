import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { monitor } from "../src/monitor.mjs";
import { dispatch, hasDue, localInbox } from "../src/delivery.mjs";

const root = new URL("../", import.meta.url);
const tasks = readFileSync(new URL("examples/tasks.ndjson", root), "utf8").trim().split("\n").map(JSON.parse);
const intents = JSON.parse(readFileSync(new URL("examples/intents.json", root)));
function setup(t) {
  const state = mkdtempSync(join(tmpdir(), "ntm-outbox-"));
  const input = join(state, "audit.copy");
  writeFileSync(input, "");
  const options = { state, input, intents };
  const agent = monitor(options);
  const db = new DatabaseSync(join(state, "monitor.sqlite"));
  const inbox = localInbox(state);
  t.after(() => {
    agent.close(); db.close(); inbox.close();
    rmSync(state, { recursive: true, force: true });
  });
  const append = (...events) => appendFileSync(input, events.map(e => JSON.stringify(e) + "\n").join(""));
  return { state, options, agent, db, inbox, append };
}

test("Commit before output survives restart, excludes routine matches / 提交后重启补发", t => {
  const { options, agent, db, inbox, append } = setup(t);
  append(...tasks);
  agent.poll();
  agent.close();
  const resumed = monitor(options);
  try {
    assert.deepEqual(resumed.poll(), []);
    assert.equal(resumed.view().delivery.pending, 2);
    dispatch(db, inbox.receive);
    assert.equal(resumed.view().delivery.pending, 0);
    assert.equal(resumed.view().delivery.confirmed, 2);
    assert.deepEqual(inbox.list().map(r => r.verdict).sort(), ["review", "unknown"]);
  } finally { resumed.close(); }
});

test("Delivery insert failure rolls the read cursor and all verdicts back / 事务原子性", t => {
  const { agent, db, append } = setup(t);
  append(...tasks);
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON outbox BEGIN SELECT raise(ABORT, 'full'); END");
  assert.throws(() => agent.poll(), /full/);
  assert.equal(agent.view().accepted, 0);
  assert.equal(agent.view().chains.length, 0);
  db.exec("DROP TRIGGER fail");
  assert.equal(agent.poll().length, 3);
  assert.equal(agent.view().delivery.pending, 2);
});

test("Receiver commit followed by lost ACK is idempotent / 回执丢失后重试去重", t => {
  const { agent, db, inbox, append } = setup(t);
  append(...tasks.slice(4, 8));
  agent.poll();
  const now = Date.now();
  dispatch(db, item => { inbox.receive(item); throw Error("lost"); }, now);
  assert.equal(inbox.list().length, 1);
  assert.equal(agent.view(now + 4000).delivery.pending, 1);
  assert.ok(agent.view(now + 4000).delivery.oldestPendingSeconds >= 4);
  assert.equal(dispatch(db, inbox.receive, now + 999), 0);
  assert.equal(dispatch(db, inbox.receive, now + 1000), 1);
  assert.equal(inbox.list().length, 1);
  assert.equal(agent.view().delivery.confirmed, 1);
  assert.equal(agent.view().delivery.retries, 1);
});

test("An older revision cannot overwrite the resolution / 迟到旧版不能重开已补齐的缺口", t => {
  const { agent, db, inbox, append } = setup(t);
  append(tasks[0], tasks[2], tasks[3]);
  agent.poll();
  const now = Date.now() + 60000;
  dispatch(db, () => { throw Error("offline"); }, now);
  append(tasks[1]);
  agent.poll();
  const later = Math.max(Date.now(), now + 10);
  dispatch(db, inbox.receive, later);
  assert.equal(inbox.list()[0].verdict, "aligned");
  dispatch(db, inbox.receive, later + 3000);
  assert.equal(inbox.list()[0].revision, 2);
  assert.equal(agent.view().delivery.confirmed, 1);
  assert.equal(agent.view().delivery.superseded, 1);
  assert.equal(agent.view().delivery.pending, 0);
});

test("Misbound acknowledgments never drain a pending record / 回执必须匹配编号和版本", t => {
  const { agent, db, append } = setup(t);
  append(...tasks.slice(4, 8));
  agent.poll();
  const now = Date.now();
  dispatch(db, m => ({ id: m.id, revision: m.revision + 1, result: "stored" }), now);
  dispatch(db, m => ({ id: "other", revision: m.revision, result: "stored" }), now + 2000);
  assert.equal(agent.view().delivery.pending, 1);
  assert.equal(agent.view().delivery.confirmed, 0);
});

test("Standalone local inbox confirms both volume alert groups after the reader exits / 独立收件进程", t => {
  const state = mkdtempSync(join(tmpdir(), "ntm-receiver-"));
  t.after(() => rmSync(state, { recursive: true, force: true }));
  const run = (name, ...args) => {
    const result = spawnSync(process.execPath, ["scripts/" + name + ".mjs", "--state", state, "--once", ...args],
      { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout.trim().split("\n").at(-1));
  };
  assert.equal(run("agent", "--demo").delivery.pending, 2);
  assert.equal(run("inbox").confirmed, 2);
  assert.equal(run("inbox").pending, 0);
  const snapshot = run("agent", "--demo");
  assert.equal(snapshot.delivery.confirmed, 2);
  assert.equal(snapshot.delivery.worker, "recent");
});

test("Abnormal process exit before stdout still leaves durable notifications / 提交后进程异常退出", t => {
  const state = mkdtempSync(join(tmpdir(), "ntm-exit-"));
  t.after(() => rmSync(state, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { monitor } from "./src/monitor.mjs";
    const agent = monitor({ input: "examples/audit.ndjson", state: process.argv[1] });
    agent.poll();
    process.exit(27);
  `, state], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 27, result.stderr);
  assert.equal(result.stdout, "");
  const inbox = localInbox(state);
  const db = new DatabaseSync(join(state, "monitor.sqlite"));
  try {
    assert.equal(dispatch(db, inbox.receive), 2);
    assert.deepEqual(inbox.list().map(r => r.rule).sort(), ["upstream_denial", "volume_spike"]);
  } finally { db.close(); inbox.close(); }
});

test("Old results are marked unverified, never silently re-sent / 升级不补发历史记录", t => {
  const { agent, options, db, append } = setup(t);
  append(...tasks);
  agent.poll();
  agent.close();
  db.exec("DROP TABLE delivery_stats; DROP TABLE outbox");
  const resumed = monitor(options);
  try {
    assert.deepEqual(resumed.poll(), []);
    assert.equal(resumed.view().delivery.pending, 0);
    assert.equal(resumed.view().delivery.confirmed, 0);
    assert.equal(resumed.view().delivery.legacy, 3);
  } finally { resumed.close(); }
});

test("Worker freshness is distinct from a delivery receipt / 心跳不能证明送达", t => {
  const { agent, db, inbox, append } = setup(t);
  const now = Date.now();
  dispatch(db, inbox.receive, now);
  append(...tasks);
  agent.poll();
  const d = agent.view(now + 16000).delivery;
  assert.equal(d.worker, "stale");
  assert.equal(d.pending, 2);
  assert.equal(d.confirmed, 0);
});

test("Catch-up respects backoff and serves a due retry ahead of newer arrivals", t => {
  const { agent, db, inbox, append } = setup(t);
  t.mock.timers.enable({ apis: ["Date"], now: 10000 });
  assert.equal(hasDue(db), false);
  append(...tasks.slice(4, 8));
  agent.poll();
  const start = Date.now();
  dispatch(db, () => { throw Error("offline"); }, start);
  assert.equal(hasDue(db, start + 999), false);
  assert.equal(hasDue(db, start + 1000), true);
  const add = batch => {
    append(...Array.from({ length: 40 }, (_, i) => ({ ...tasks.at(-1), task: batch + "-" + i })));
    agent.poll();
  };
  add("first");
  const due = db.prepare("SELECT due FROM outbox WHERE attempts=1").get().due;
  assert.equal(due, start + 1000);
  assert.equal(dispatch(db, inbox.receive, due), 32);
  assert.equal(hasDue(db, due), true);
  t.mock.timers.tick(1010);
  add("second");
  assert.equal(dispatch(db, inbox.receive, due + 10), 32);
  assert.equal(inbox.list().filter(row => row.verdict === "review").length, 1);
  assert.equal(agent.view().delivery.retries, 1);
  assert.equal(dispatch(db, inbox.receive, due + 20), 17);
  assert.equal(hasDue(db, due + 20), false);
  assert.equal(inbox.list().length, 81);
});

test("An inbox reader holding a lock leaves work pending until the next due retry", t => {
  const { agent, db, inbox, append, state } = setup(t);
  append(...tasks.slice(4, 8));
  agent.poll();
  const reader = new DatabaseSync(join(state, "inbox.sqlite"), { readOnly: true });
  const start = Date.now();
  try {
    reader.exec("BEGIN; SELECT * FROM inbox");
    assert.equal(dispatch(db, inbox.receive, start), 0);
    assert.equal(agent.view().delivery.pending, 1);
    assert.equal(inbox.list().length, 0);
  } finally { reader.close(); }
  assert.equal(dispatch(db, inbox.receive, start + 1000), 1);
  assert.equal(inbox.list().length, 1);
  assert.equal(agent.view().delivery.retries, 1);
});
