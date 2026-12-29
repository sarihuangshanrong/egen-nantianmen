import { readFileSync } from "node:fs";
import { replay } from "../src/replay.mjs";

function main(args) {
  if (args.length !== 1) throw new Error("Usage / 用法: node scripts/replay.mjs <record.json>");
  const bytes = readFileSync(args[0], "utf8");
  let record;
  try {
    record = JSON.parse(bytes);
  } catch (error) {
    // Keep field validation paths distinct from JSON syntax errors.
    const location = error.message.match(/position \d+(?: \(line \d+ column \d+\))?/)?.[0];
    throw new Error("Invalid JSON / JSON 格式错误: " + (location ?? (error.message.includes("end of JSON") ? "EOF" : "$")));
  }
  console.log(JSON.stringify(replay(record), null, 2));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
