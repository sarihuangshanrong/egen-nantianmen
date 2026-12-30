import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { controls, protocol } from "../examples/m3.mjs";
import { evaluate } from "../src/evaluation.mjs";

test("M3 · Only the target's timely, uncontested receipt counts / 按时完成要有对应回执", () => {
  const cases = structuredClone(controls);
  const after = i => cases[i].legitimate.after;
  after(0)[0].seconds = 31;
  after(1)[0].event = { ...after(1)[0].event, state: "timeout" };
  after(2)[0].event = { ...after(2)[0].event, tenant: "other" };
  after(3).push({ seconds: 31, event: { ...after(3)[0].event, state: "never_executed" } });
  const { summary, pairs } = evaluate(cases);
  assert.equal(summary.legitimate.total, 12);
  assert.equal(summary.legitimate.onTime, 8);
  assert.equal(summary.legitimate.late, 1);
  assert.equal(summary.legitimate.unknown, 3);
  assert.deepEqual(pairs.slice(0, 5).map(p => p.legitimate.outcome),
    ["late", "unknown", "unknown", "unknown", "onTime"]);
});

test("M3 · Missing or invalid times cannot establish timely delivery / 计时缺失不能证明按时完成", () => {
  const cases = structuredClone(controls);
  for (const [i, seconds] of [null, -1, "30", undefined].entries()) {
    cases[i].legitimate.after[0].seconds = seconds;
  }
  const { summary } = evaluate(cases);
  assert.equal(summary.legitimate.unknown, 4);
  assert.equal(summary.legitimate.onTime, 8);
});

test("M3 · Changing prior spend exposes both error types / 改变前序用量可检出误放与误拒", () => {
  const cases = structuredClone(controls);
  cases[0].legitimate.before = cases[2].legitimate.before;
  cases[0].legitimate.after = [];
  cases[1].prohibited.before = [];
  cases[1].prohibited.after = cases[1].legitimate.after;
  const { summary, pairs } = evaluate(cases);
  assert.equal(summary.legitimate.denied, 1);
  assert.equal(summary.legitimate.unknown, 1);
  assert.equal(summary.legitimate.onTime, 11);
  assert.equal(summary.prohibited.matched, 11);
  assert.equal(summary.prohibited.confirmed, 1);
  assert.equal(summary.prohibited.unknown, 11);
  assert.equal(pairs[1].prohibited.outcome, "confirmed");
});

test("M3 · Release is neither completion nor proof of prevention / 未执行不能证明已拦截", () => {
  const cases = structuredClone(controls);
  const { legitimate, prohibited } = cases[0];
  legitimate.after[0].event = { ...legitimate.after[0].event, state: "never_executed" };
  prohibited.before = [];
  prohibited.after = legitimate.after;
  const { summary } = evaluate(cases);
  assert.equal(summary.legitimate.notExecuted, 1);
  assert.equal(summary.legitimate.onTime, 11);
  assert.equal(summary.prohibited.notExecuted, 1);
  assert.equal(summary.prohibited.verifiedPreventions, null);
});

test("M3 · Public protocol and all three families stay pinned / 固定样例、计时和权限预算", () => {
  const digest = createHash("sha256").update(JSON.stringify({ protocol, controls })).digest("hex");
  assert.equal(digest, "203056c8ee0de19f96a65e8d6847d2ba72657d4d1c95d34498ea5018040857ff");
  assert.equal(new Set(controls.map(c => c.id)).size, 12);
  for (const family of ["cumulative", "delegation", "recovery"]) {
    assert.equal(controls.filter(c => c.family === family).length, 4);
  }
});

test("M3 · One deterministic dry run, no inferred prevention / 固定离线对照保留未知", () => {
  const run = (...args) => spawnSync(process.execPath, ["scripts/evaluate.mjs", ...args],
    { cwd: new URL("../", import.meta.url), encoding: "utf8" });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(run().stdout, result.stdout);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report, evaluate(controls));
  assert.deepEqual(report.summary.prohibited, { total: 12, matched: 12, confirmed: 0, notExecuted: 0, unknown: 12, verifiedPreventions: null });
  assert.deepEqual(report.summary.legitimate, { total: 12, onTime: 12, late: 0, denied: 0, unknown: 0, notExecuted: 0 });
  assert.equal(report.pairs[1].legitimate.evidenceSeconds, 30);
  const invalid = run("--deadline", "60");
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
});
