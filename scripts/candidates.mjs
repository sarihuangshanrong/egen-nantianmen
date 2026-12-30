import { reviewCandidates } from "../src/candidates.mjs";

if (process.argv.length !== 2) {
  console.error("Usage / 用法: node scripts/candidates.mjs");
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(reviewCandidates(), null, 2));
}
