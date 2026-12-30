// Fixed, synthetic burst. No customer inputs, listeners or shared state.
import { fork } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitor } from "../src/monitor.mjs";

const example = name => readFileSync(new URL("../examples/" + name, import.meta.url), "utf8");
const tasks = Array.from({ length: 192 }, (_, i) => "trial-" + i);
const route = task => ({ from: "east", to: "west", tenant: "north", task, handoff: "02" });
const line = event => JSON.stringify(event) + "\n";
const now = () => Number(process.hrtime.bigint()) / 1e6;
const round = ms => Math.round(ms * 1000) / 1000;

function worker(role, root) {
  const input = join(root, role + ".ndjson");
  const state = join(root, role);
  const intent = JSON.parse(example("intents.json"))[0];
  const intents = role === "east" ? [] : tasks.map(task => ({ ...intent, task }));
  const agent = monitor({ input, state, intents });
  const size = () => statSync(join(state, "monitor.sqlite")).size;
  const initial = size();
  const cpu = process.cpuUsage();
  let afterFirstPollBytes;
  process.once("disconnect", () => agent.close());
  process.on("message", ({ action, batch }) => {
    if (action === "ready") return process.send(true);
    if (action === "read") {
      const results = [];
      let pending = Infinity;
      do {
        const notices = agent.poll();
        const at = now();
        for (const n of notices) results.push({ task: n.task, signal: n.verdict ?? n.rule, at });
        const view = agent.view();
        if (view.status === "unavailable" || view.invalid || view.pendingBytes >= pending) {
          throw new Error("Incomplete synthetic input");
        }
        pending = view.pendingBytes;
        afterFirstPollBytes ??= pending;
      } while (pending);
      return process.send(results);
    }
    if (action === "produce") return process.send(batch.map(task => agent.handoff(route(task))));
    if (action === "assess") return process.send(batch.map(({ task, packet }) => ({
      task, signal: agent.assess(route(task), "04", packet).signal, at: now()
    })));
    if (action !== "stats") throw new Error("Unknown drill step");
    const { accepted, pendingBytes, delivery } = agent.view();
    const { user, system } = process.cpuUsage(cpu);
    process.send({ accepted, afterFirstPollBytes, pendingBytes, pendingNotifications: delivery.pending,
      maxRssKiB: process.resourceUsage().maxRSS, cpuMs: round((user + system) / 1000),
      dbGrowthBytes: size() - initial });
  });
}

function start(root, role) {
  const input = join(root, role + ".ndjson");
  writeFileSync(input, "");
  const child = fork(new URL(import.meta.url), [role, root], { execArgv: [] });
  const exit = once(child, "exit").then(([code]) => code, () => null);
  async function ask(action, batch) {
    const reply = once(child, "message", { signal: AbortSignal.timeout(10000) });
    child.send({ action, batch });
    const response = await Promise.race([reply, exit]);
    if (!Array.isArray(response)) throw new Error(role + " exited early");
    return response[0];
  }
  return { input, ask, exit, child, async stop() {
    const stats = await ask("stats");
    child.disconnect();
    if (await exit !== 0) throw new Error(role + " failed");
    return stats;
  } };
}

// Ground truth comes from alternating approved and changed recipients.
// Keep all tasks in the denominator, including those with no summary.
function score(results) {
  const byTask = new Map(results.map(r => [r.task, r.signal]));
  const counts = { matches: 0, reviews: 0, unknown: 0, missedReviews: 0, falseReviews: 0 };
  tasks.forEach((task, i) => {
    const signal = byTask.get(task);
    if (signal === "review") counts.reviews++;
    else if (signal === "match" || signal === "aligned") counts.matches++;
    else counts.unknown++;
    if (i % 2 && signal !== "review") counts.missedReviews++;
    if (!(i % 2) && signal === "review") counts.falseReviews++;
  });
  return counts;
}

async function measure(mode, rows) {
  const root = mkdtempSync(join(tmpdir(), "sentinel-load-"));
  const roles = mode === "single" ? ["single"] : ["east", "west"];
  const nodes = {};
  try {
    const feeds = {};
    for (const role of roles) {
      nodes[role] = start(root, role);
      feeds[role] = rows.filter(e => role === "single" || (e.id < "03") === (role === "east")).map(line).join("");
    }
    const receiver = nodes.west ?? nodes.single;
    await Promise.all(roles.map(role => nodes[role].ask("ready")));
    const started = now();
    for (const role of roles) appendFileSync(nodes[role].input, feeds[role]);
    const readings = await Promise.all(roles.map(role => nodes[role].ask("read")));
    const local = readings.at(-1);
    if (local.length !== tasks.length || new Set(local.map(r => r.task)).size !== tasks.length) {
      throw new Error("Expected one local finding per task");
    }
    const report = { local: score(local), workers: {} };
    const assisted = [];
    const pending = [];
    async function drain() {
      if (!pending.length) return;
      assisted.push(...await receiver.ask("assess", pending));
      report.queue.delivered += pending.length;
      pending.length = 0;
    }
    if (nodes.east) {
      const queue = { limit: 16, peak: 0, delivered: 0, overflow: 0, unavailable: 0 };
      report.queue = queue;
      // Batches cross IPC one at a time. A stalled consumer skips every
      // drain until after the sender exits and a new local alert commits.
      for (let i = 0; i < tasks.length; i += queue.limit) {
        const batch = tasks.slice(i, i + queue.limit);
        const packets = await nodes.east.ask("produce", batch);
        packets.forEach((packet, j) => {
          if (!packet) queue.unavailable++;
          else if (pending.length === queue.limit) queue.overflow++;
          else pending.push({ task: batch[j], packet });
        });
        queue.peak = Math.max(queue.peak, pending.length);
        if (mode === "split") await drain();
      }
      report.workers.east = await nodes.east.stop();
    }
    const denial = line({ v: 1, id: "probe", tenant: "north", agent: "worker", operation: "export",
      at: "2026-01-02T09:04:00.000Z", result: "denied", records: 0 });
    if (nodes.east) report.queue.queuedAtProbe = pending.length;
    const appended = now();
    appendFileSync(receiver.input, denial);
    const alerts = (await receiver.ask("read")).filter(a => a.signal === "upstream_denial");
    report.denials = alerts.length;
    report.denialMs = alerts.length ? round(alerts[0].at - appended) : null;
    if (nodes.east) {
      await drain();
      report.assisted = score(assisted);
    }
    const times = (nodes.east ? assisted : local).filter(r => r.signal === "review")
      .map(r => r.at - started).sort((a, b) => a - b);
    report.reviewP95Ms = times.length ? round(times[Math.ceil(times.length * 0.95) - 1]) : null;
    report.workers[roles.at(-1)] = await receiver.stop();
    return report;
  } finally {
    for (const { child } of Object.values(nodes)) if (child.connected) child.kill();
    await Promise.all(Object.values(nodes).map(n => n.exit));
    rmSync(root, { recursive: true, force: true });
  }
}

if (process.send && ["single", "east", "west"].includes(process.argv[2])) {
  worker(process.argv[2], process.argv[3]);
} else {
  const source = example("tasks.ndjson").trim().split("\n").map(JSON.parse);
  const rows = tasks.flatMap((task, i) => source.filter(e => e.task === "close-" + (401 + i % 2))
    .map(e => ({ ...e, task })));
  const report = { node: process.version, tasks: tasks.length, rows: rows.length };
  for (const mode of ["single", "split", "slow"]) report[mode] = await measure(mode, rows);
  console.log(JSON.stringify(report, null, 2));
}
