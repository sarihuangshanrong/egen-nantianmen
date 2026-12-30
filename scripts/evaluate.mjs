import { controls } from "../examples/m3.mjs";
import { evaluate } from "../src/evaluation.mjs";

if (process.argv.length !== 2) {
  console.error("Usage / 用法: node scripts/evaluate.mjs");
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(evaluate(controls), null, 2));
}
