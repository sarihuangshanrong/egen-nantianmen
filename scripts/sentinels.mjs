// Synthetic drill only. No listeners, shared database or customer inputs.
import { fork } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitor } from "../src/monitor.mjs";

const example = name => readFileSync(new URL("../examples/" + name, import.meta.url), "utf8");
const routes = ["close-401", "close-402", "close-403"].map(task =>
  ({ from: "east", to: "west", tenant: "north", task, handoff: "02" }));

function runNode(role, root) {
  const input = join(root, role + ".ndjson");
  const intents = role === "west" ? JSON.parse(example("intents.json")) : [];
  const agent = monitor({ input, state: join(root, role), intents });
  process.once("disconnect", () => agent.close());
  agent.poll();
  if (role === "east") {
    process.send(routes.map(route => agent.handoff(route)));
    return;
  }
  process.send({ local: agent.view().coverage });
  process.once("message", packets => {
    const results = routes.map((route, i) =>
      ({ task: route.task, ...agent.assess(route, "04", packets[i]) }));
    process.send({ results, local: agent.view().coverage });
    process.once("message", () => {
      const offline = agent.assess(routes[1], "04", null).signal;
      const notices = agent.poll();
      process.send({ offline, alerts: notices.map(n => n.rule ?? n.verdict), local: agent.view().coverage });
    });
  });
}

async function drill() {
  const root = mkdtempSync(join(tmpdir(), "nantianmen-pair-"));
  const children = [];
  function start(role) {
    const child = fork(new URL(import.meta.url), [role, root], { execArgv: [] });
    const exit = new Promise(resolve => {
      child.once("exit", resolve);
      child.once("error", () => resolve(null));
    });
    children.push({ child, exit });
    async function receive(message) {
      let timer;
      const reply = new Promise((resolve, reject) => {
        child.once("message", resolve);
        timer = setTimeout(() => reject(new Error(role + " timed out")), 5000);
      });
      try {
        if (message !== undefined) child.send(message);
        return await Promise.race([reply, exit.then(() => { throw new Error(role + " exited early"); })]);
      } finally {
        clearTimeout(timer);
      }
    }
    return { receive, async stop() {
      child.disconnect();
      if (await exit !== 0) throw new Error(role + " failed");
    } };
  }
  try {
    const rows = example("tasks.ndjson").trim().split("\n").map(JSON.parse);
    for (const role of ["east", "west"]) {
      writeFileSync(join(root, role + ".ndjson"), rows.filter(e => (e.id < "03") === (role === "east"))
        .map(e => JSON.stringify(e) + "\n").join(""));
    }
    const west = start("west");
    const before = await west.receive();
    const east = start("east");
    const packets = await east.receive();
    const assisted = await west.receive(packets);
    await east.stop();
    // Model a late copy from the local exporter, independent of peer traffic.
    const backfill = rows.filter(e => e.task === "close-402" && e.id < "03");
    appendFileSync(join(root, "west.ndjson"), backfill.map(e => JSON.stringify(e) + "\n").join(""));
    appendFileSync(join(root, "west.ndjson"), JSON.stringify({ v: 1, id: "05", agent: "worker", tenant: "north",
      at: "2026-01-02T09:04:00.000Z", result: "denied", operation: "export", records: 0 }) + "\n");
    const disconnected = await west.receive("offline");
    await west.stop();
    const summaryBytes = packets.filter(Boolean).map(p => Buffer.byteLength(JSON.stringify(p)));
    console.log(JSON.stringify({ before, summaryBytes, assisted, disconnected }, null, 2));
  } finally {
    for (const { child } of children) if (child.connected) child.kill();
    await Promise.all(children.map(c => c.exit));
    rmSync(root, { recursive: true, force: true });
  }
}

if (process.send && ["east", "west"].includes(process.argv[2])) runNode(process.argv[2], process.argv[3]);
else await drill();
