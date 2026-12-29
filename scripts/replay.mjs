import { readFileSync } from "node:fs";
import { replay } from "../src/replay.mjs";

async function main(args) {
  const stored = args[0] === "--store";
  if (args.length !== (stored ? 3 : 1) || (stored && !args[1])) throw new Error("Usage / 用法: node scripts/replay.mjs [--store <directory>] <record.json>");
  const bytes = readFileSync(args.at(-1), "utf8");
  let record;
  try {
    record = JSON.parse(bytes);
  } catch (error) {
    // Keep field validation paths distinct from JSON syntax errors.
    const location = error.message.match(/position \d+(?: \(line \d+ column \d+\))?/)?.[0];
    throw new Error("Invalid JSON / JSON 格式错误: " + (location ?? (error.message.includes("end of JSON") ? "EOF" : "$")));
  }
  const result = stored
    ? (await import("../src/store.mjs")).appendReplay(args[1], record)
    : replay(record);
  console.log(JSON.stringify(result, null, 2));
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
