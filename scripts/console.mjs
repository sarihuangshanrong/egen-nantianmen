import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { reviewIntelligence } from "../src/intelligence.mjs";
import { trends } from "../src/trends.mjs";
import { observe } from "../src/observer.mjs";
import { renderConsole } from "../src/console/render.mjs";

function example(name) {
  return JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url), "utf8"));
}

function demos() {
  const queue = example("queue");
  const review = example("reconcile");
  return {
    mixed: observe(example("observer")),
    // Keep the legitimate delivery and retry. Omit only the over-limit request.
    normal: observe({ ...queue, events: queue.events.filter(event => event.jobId !== "op-02") }),
    disputed: observe({ ...review, events: review.events.slice(0, 2) }),
    reviewed: observe(review)
  };
}

// Keep these two independent examples out of user-supplied records.
function insights() {
  const input = example("intelligence");
  const intel = reviewIntelligence(input);
  const snapshots = input.updates.map((_, i) => {
    const { assessments, evidence, needsReview } = reviewIntelligence({ ...input, updates: input.updates.slice(0, i + 1) });
    return { assessments, evidence, needsReview };
  });
  return { intel, snapshots, windows: trends(example("trends")) };
}

function main(args) {
  if (args.length === 1 && args[0] === "--stdout") {
    process.stdout.write(renderConsole(demos(), insights()));
    return;
  }
  const input = args[0] && !args[0].startsWith("-") ? args.shift() : null;
  if (args.length && (args.length !== 2 || args[0] !== "--out" || !args[1].endsWith(".html"))) {
    throw new Error("Usage / 用法: node scripts/console.mjs [record.json] [--out report.html] | --stdout");
  }
  const reports = input ? { custom: observe(JSON.parse(readFileSync(input, "utf8"))) } : demos();
  const html = renderConsole(reports, input ? null : insights());
  const output = args[1] ?? join(mkdtempSync(join(tmpdir(), "nantianmen-")), "observer.html");
  writeFileSync(output, html, { flag: "wx", mode: 0o600 });
  console.log(pathToFileURL(output).href);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof SyntaxError ? "Invalid JSON / JSON 格式错误" : error.message);
  process.exitCode = 1;
}
