import { readFileSync } from "node:fs";
import { trends } from "../src/trends.mjs";

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || args[0]?.startsWith("-")) {
    throw new Error("Usage / 用法: node scripts/trends.mjs [windows.json]");
  }
  const path = args[0] ?? new URL("../examples/trends.json", import.meta.url);
  const result = trends(JSON.parse(readFileSync(path, "utf8")));
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? "Invalid JSON / JSON 格式错误" : error.message);
  process.exitCode = 1;
}
