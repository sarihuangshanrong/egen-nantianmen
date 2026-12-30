import { reviewCandidates, reviewMetering } from "../src/candidates.mjs";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(JSON.stringify(reviewCandidates(), null, 2));
} else if (args.length === 1 && args[0] === "--metering") {
  console.log(JSON.stringify(reviewMetering(), null, 2));
} else {
  console.error("Usage / 用法: node scripts/candidates.mjs [--metering]");
  process.exitCode = 1;
}
