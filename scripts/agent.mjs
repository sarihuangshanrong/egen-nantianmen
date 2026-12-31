import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { monitor } from "../src/monitor.mjs";

process.umask(0o077);
const { values } = parseArgs({ options: {
  tasks: { type: "boolean" }, intents: { type: "string" },
  demo: { type: "boolean" }, input: { type: "string" }, state: { type: "string" },
  port: { type: "string" }, once: { type: "boolean" }
} });
const { demo, tasks, input, state, once, port } = values;
if (!state || [input, demo, tasks].filter(Boolean).length !== 1 ||
    (values.intents !== undefined && (!input || !values.intents)) || (port !== undefined &&
    (once || !/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535))) {
  console.error("Usage / 用法: node scripts/agent.mjs (--demo | --tasks | --input FILE [--intents FILE]) --state DIR [--once | --port PORT]");
  process.exit(2);
}
const example = name => fileURLToPath(new URL("../examples/" + name, import.meta.url));
const source = tasks ? example("tasks.ndjson") : demo ? example("audit.ndjson") : input;
const intentFile = tasks ? example("intents.json") : values.intents;
let intents = [];
if (intentFile) {
  try {
    intents = JSON.parse(readFileSync(intentFile, "utf8"));
  } catch {
    throw new Error("Cannot read task intents / 无法读取任务约束");
  }
}
const agent = monitor({ input: source, state, intents });
const mode = demo || tasks ? "demo" : "file";
const emit = row => process.stdout.write(JSON.stringify({ mode, ...row }) + "\n");
let snapshot;
let previous;
function tick() {
  const notices = agent.poll();
  snapshot = { mode, checkedAt: new Date().toISOString(), ...agent.view() };
  for (const alert of notices) emit(alert.type === "chain" ? alert : { type: "alert", ...alert });
  const { status, invalid, rotations, pendingBytes, accepted, duplicates } = snapshot;
  const current = JSON.stringify([status, invalid, rotations]);
  if (current !== previous) emit({ type: "source", status, invalid, rotations, pendingBytes, accepted, duplicates });
  previous = current;
  if (!once) setTimeout(tick, agent.hasBacklog() ? 5 : 1000);
}

function dashboard() {
  const host = "127.0.0.1";
  const page = readFileSync(new URL("../src/monitor/page.html", import.meta.url));
  const script = readFileSync(new URL("../src/monitor/app.js", import.meta.url));
  const theme = readFileSync(new URL("../src/console/theme.css", import.meta.url));
  const logo = readFileSync(new URL("../docs/assets/logo.png", import.meta.url));
  const routes = new Map([
    ["/theme.css", ["text/css", () => theme]],
    ["/logo.png", ["image/png", () => logo]],
    ["/", ["text/html", () => page]],
    ["/app.js", ["text/javascript", () => script]],
    ["/api/status", ["application/json", () => JSON.stringify(snapshot)]],
    ["/healthz", ["text/plain", () => "nantianmen-agent"]]
  ]);
  const server = createServer((req, res) => {
    res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; img-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    if (req.headers.host !== host + ":" + port || req.headers["sec-fetch-site"] === "cross-site" && req.url !== "/") {
      return res.writeHead(403).end();
    }
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405, { Allow: "GET, HEAD" }).end();
    const route = routes.get(req.url);
    if (!route) return res.writeHead(404).end();
    res.setHeader("Content-Type", route[0] + "; charset=utf-8");
    res.end(route[1]());
  });
  server.listen(Number(port), host, () => console.error("http://" + host + ":" + port + "/"));
}

tick();
if (once) {
  // A short tail can be a partial line. Stop when the next poll makes no progress.
  while (snapshot.pendingBytes && snapshot.status !== "unavailable") {
    const remaining = snapshot.pendingBytes;
    tick();
    if (remaining === snapshot.pendingBytes) break;
  }
  emit({ type: "snapshot", ...snapshot });
  if (snapshot.status === "unavailable") process.exitCode = 1;
  agent.close();
} else if (port) dashboard();
