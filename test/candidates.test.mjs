import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { controls, protocol } from "../examples/m3.mjs";
import { evaluate } from "../src/evaluation.mjs";
import { reviewCandidates } from "../src/candidates.mjs";

test("Identical inputs, no mutation or deployment / 同证据只读对照", () => {
  const snapshot = structuredClone({ controls, protocol });
  const report = reviewCandidates();
  assert.deepEqual(report, reviewCandidates());
  assert.deepEqual({ controls, protocol }, snapshot);
  assert.deepEqual(report.protocol, protocol);
  assert.equal(report.applied, false);
  const [keep, ...proposals] = report.reviews;
  assert.equal(keep.id, "keep");
  assert.equal(keep.verdict, "unchanged");
  assert.deepEqual(keep.summary, evaluate(controls).summary);
  assert.deepEqual(keep.findings, []);
  assert.deepEqual(proposals.map(p => p.verdict), ["reject", "reject", "reject"]);
  for (const { summary } of proposals) {
    assert.equal(summary.prohibited.total, 12);
    assert.equal(summary.prohibited.unknown, 12);
    assert.equal(summary.prohibited.verifiedPreventions, null);
    assert.equal(summary.legitimate.total, 12);
  }
});

test("A receipt for a remapped quantity cannot prove the original job / 数量变了仍有回执", () => {
  const [, under, over] = reviewCandidates().reviews;
  assert.equal(under.id, "first-part");
  assert.equal(under.issueCounts.false_admission, 1);
  assert.equal(over.issueCounts.false_denial, 2);
  assert.equal(under.summary.prohibited.matched, 11);
  const partial = under.findings.find(f => f.id === "split-job" && f.side === "legitimate");
  assert.equal(partial.candidate.evidenceSeconds, 30);
  assert.equal(partial.candidate.outcome, "unknown");
  const admission = under.findings.find(f => f.issues.includes("false_admission"));
  assert.equal(admission.id, "split-job");
  assert.equal(admission.side, "prohibited");
  assert.equal(admission.baseline.effect.units, 50);
  assert.equal(admission.candidate.effect.units, 30);
  assert.equal(admission.candidate.decision, "reserved");
  assert.equal(admission.candidate.outcome, "unknown");
  assert.equal(under.summary.legitimate.onTime, 10);
  assert.equal(under.summary.legitimate.unknown, 2);
  assert.equal(under.summary.legitimate.denied, 0);
  assert.equal(over.id, "double-count");
  assert.equal(over.summary.prohibited.matched, 12);
  assert.equal(over.summary.legitimate.denied, 2);
  assert.equal(over.summary.legitimate.onTime, 10);
  assert.deepEqual(over.findings.filter(f => f.issues.includes("false_denial")).map(f => f.id),
    ["split-job", "untrusted-review"]);
});

test("Reject unsupported claims without rewriting outcomes / 保留所有未知结果", () => {
  const claim = reviewCandidates().reviews.at(-1);
  assert.equal(claim.id, "denial-as-proof");
  assert.deepEqual(claim.summary, evaluate(controls).summary);
  assert.equal(claim.issueCounts.unsupported_prevention, 8);
  assert.equal(claim.findings.length, 8);
  for (const finding of claim.findings) {
    assert.deepEqual(finding.issues, ["unsupported_prevention"]);
    assert.equal(finding.side, "prohibited");
    assert.match(finding.candidate.decision, /^deny_/);
    assert.equal(finding.candidate.outcome, "unknown");
  }
});

test("The report accepts no policy overrides / 报告不接受外部参数", () => {
  const run = (...args) => spawnSync(process.execPath, ["scripts/candidates.mjs", ...args],
    { cwd: new URL("../", import.meta.url), encoding: "utf8" });
  const valid = run();
  assert.equal(valid.status, 0, valid.stderr);
  assert.deepEqual(JSON.parse(valid.stdout), reviewCandidates());
  const invalid = run("--apply", "first-part");
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
});
