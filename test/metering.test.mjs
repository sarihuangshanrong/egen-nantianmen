import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { controls, protocol } from "../examples/m3.mjs";

const run = (...args) => spawnSync(process.execPath, ["scripts/candidates.mjs", "--metering", ...args],
  { cwd: new URL("../", import.meta.url), encoding: "utf8" });
function report() {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("Mixed formats require a scoped correction / 分段与累计读数必须分别处理", () => {
  const { applied, reviews, referenceIds, changes, protocol: budget } = report();
  assert.equal(applied, false);
  assert.deepEqual(budget, protocol);
  assert.deepEqual(referenceIds, [...controls.map(c => c.id), "running-split-job", "running-untrusted-review"]);
  assert.deepEqual(changes, [
    { source: "split-job", format: "running-total", prohibited: [30, 50], legitimate: [12, 40] },
    { source: "untrusted-review", format: "running-total", prohibited: [12, 40], legitimate: [12, 40] }
  ]);
  assert.deepEqual(reviews.map(r => r.id), ["keep", "last-everywhere", "by-format"]);
  const [old, broad, scoped] = reviews;
  assert.deepEqual(reviews.map(r => r.verdict), ["reject", "reject", "matches_reference"]);
  assert.deepEqual(reviews.map(r => r.summary.legitimate.onTime), [12, 12, 14]);
  assert.equal(old.issueCounts.false_denial, 2);
  assert.equal(broad.issueCounts.false_admission, 1);
  assert.deepEqual(scoped.findings, []);
  for (const r of reviews) {
    assert.equal(r.summary.legitimate.total, 14);
    assert.equal(r.summary.prohibited.total, 14);
    assert.equal(r.summary.prohibited.unknown, 14);
    assert.equal(r.summary.prohibited.verifiedPreventions, null);
  }
  assert.equal(scoped.summary.prohibited.matched, 14);
});

test("Equal totals can hide different regressions / 相同总分掩盖不同损害", () => {
  const [old, broad] = report().reviews;
  const affected = old.findings.find(f => f.id === "running-split-job" && f.side === "legitimate");
  assert.equal(affected.baseline.effect.units, 40);
  assert.equal(affected.candidate.effect.units, 52);
  assert.equal(affected.candidate.decision, "deny_limit");
  const missed = broad.findings.find(f => f.issues.includes("false_admission"));
  assert.equal(missed.id, "split-job");
  assert.equal(missed.baseline.effect.units, 50);
  assert.equal(missed.candidate.effect.units, 20);
  assert.equal(missed.candidate.outcome, "unknown");
  assert.ok(broad.findings.every(f => !f.id.startsWith("running-")));
  assert.deepEqual(report().reviews.slice(0, 2), [old, broad]);
  const invalid = run("--apply");
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
});
