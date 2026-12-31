import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitor } from "../src/monitor.mjs";

const now = Date.parse("2026-01-02T04:01:00Z");
const event = (i, extra = {}) => ({
  v: 1, id: "evt-" + i, at: new Date(now + i * 1000).toISOString(), tenant: "acme",
  agent: "support", operation: "export", result: "success", records: 10, ...extra
});
const warm = [1, 2, 3, 4, 5].map(i => event(i));
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "ntm-monitor-"));
  const input = join(dir, "feed.ndjson");
  const state = join(dir, "private");
  writeFileSync(input, "");
  const live = new Set();
  t.after(() => {
    for (const m of live) m.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const open = () => {
    const m = monitor({ input, state });
    live.add(m);
    return m;
  };
  const send = (...rows) => appendFileSync(input, rows.map(r => JSON.stringify(r) + "\n").join(""));
  return { input, state, send, open };
}

test("A spike triggers once without training the baseline or mixing tenants / 异常不进入基线", t => {
  const { send, open, input } = setup(t);
  const m = open();
  send(...warm, event(6, { records: 29 }));
  const before = readFileSync(input);
  assert.equal(m.poll().length, 0);
  assert.deepEqual(readFileSync(input), before);
  send(event(7, { tenant: "another", records: 100 }), event(8, { operation: "sync", records: 100 }),
    event(9, { agent: "other", records: 100 }), event(10, { records: 150 }), event(11, { records: 170 }));
  const alerts = m.poll();
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].rule, "volume_spike");
  assert.equal(alerts[0].median, 10);
  assert.equal(alerts[0].records, 150);
  const view = m.view(now + 12000);
  assert.equal(view.alerts[0].hits, 2);
  assert.equal(view.alerts[0].lastId, "evt-11");
  assert.equal(view.profiles.find(p => p.agent === "support" && p.tenant === "acme" && p.operation === "export").samples, 6);
  assert.equal(view.status, "current");
  assert.equal(m.view(now + 360000).status, "stale");
});

test("Partial writes, retries, restart and rotation preserve progress / 断点与轮转", t => {
  const { input, open, send } = setup(t);
  const m = open();
  send(...warm);
  const partial = JSON.stringify(event(6, { records: 80 }));
  appendFileSync(input, partial.slice(0, 27));
  assert.deepEqual(m.poll(), []);
  m.close();
  appendFileSync(input, partial.slice(27) + "\n");
  const next = open();
  assert.equal(next.poll().length, 1);
  next.close();
  const again = open();
  assert.deepEqual(again.poll(), []);
  renameSync(input, input + ".old");
  again.poll();
  assert.equal(again.view().status, "unavailable");
  send(...warm, event(6, { records: 80 }), event(7));
  assert.deepEqual(again.poll(), []);
  const view = again.view();
  assert.equal(view.accepted, 7);
  assert.equal(view.duplicates, 6);
  assert.equal(view.rotations, 1);
  assert.equal(view.alerts.length, 1);
});

test("Reject malformed, oversized and conflicting evidence without leaking payloads / 坏行不影响后续告警", t => {
  const { input, send, open, state } = setup(t);
  appendFileSync(input, "bad\n" + "z".repeat(80000) + "\n");
  send(event(0, { prompt: "SECRET-PAYLOAD" }), event(1), event(1, { records: 999 }),
    event(2, { result: "denied" }), event(3, { result: "denied" }));
  const m = open();
  const alerts = [...m.poll(), ...m.poll()];
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].rule, "upstream_denial");
  const view = m.view();
  assert.equal(view.invalid, 4);
  assert.equal(view.profiles[0].samples, 1);
  assert.equal(view.alerts[0].hits, 2);
  assert(!JSON.stringify(view).includes("SECRET-PAYLOAD"));
  m.close();
  assert(!readFileSync(join(state, "monitor.sqlite")).includes("SECRET-PAYLOAD"));
});

test("Bounded history adapts, new five-minute windows alert again / 滑动学习与告警合并", t => {
  const { send, open } = setup(t);
  const m = open();
  send(...warm, ...Array.from({ length: 22 }, (_, i) => event(i + 6, { records: 15 })));
  assert.deepEqual(m.poll(), []);
  send(event(28, { records: 45 }), event(329, { records: 45 }));
  assert.equal(m.poll().length, 2);
  assert.equal(m.view().profiles[0].samples, 21);
  assert.equal(m.view().profiles[0].median, 15);
});

test("Unreadable feeds recover without mixing sources / 来源恢复与状态隔离", t => {
  const { input, state, open, send } = setup(t);
  const m = open();
  rmSync(input);
  m.poll();
  assert.equal(m.view().status, "unavailable");
  send(...warm);
  m.poll();
  assert.equal(m.view(now).accepted, 5);
  m.close();
  assert.throws(() => monitor({ input: input + ".other", state }), /separate/);
  writeFileSync(input, JSON.stringify(event(6)) + "\n");
  const again = open();
  again.poll();
  assert.equal(again.view().rotations, 1);
  assert.equal(again.view().accepted, 6);
});

test("Fast polling needs unread input beyond the buffer, not a partial tail or a stale cursor", t => {
  const { input, open, send } = setup(t);
  const agent = open();
  agent.poll();
  assert.equal(agent.hasBacklog(), false);
  send(...Array.from({ length: 950 }, (_, i) => event(i)));
  const tail = JSON.stringify(event(951, { result: "denied" }));
  appendFileSync(input, tail);
  agent.poll();
  assert.equal(agent.hasBacklog(), true);
  renameSync(input, input + ".old");
  agent.poll();
  assert.ok(agent.view().pendingBytes > 0);
  assert.equal(agent.hasBacklog(), false);
  renameSync(input + ".old", input);
  agent.poll();
  assert.equal(agent.hasBacklog(), true);
  agent.poll();
  assert.equal(agent.view().pendingBytes, Buffer.byteLength(tail));
  assert.equal(agent.hasBacklog(), false);
  appendFileSync(input, "\n");
  assert.equal(agent.poll()[0].id, "evt-951");
  assert.equal(agent.hasBacklog(), false);
});
