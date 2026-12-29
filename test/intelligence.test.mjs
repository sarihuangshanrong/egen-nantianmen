import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { reviewIntelligence } from "../src/intelligence.mjs";
import { observe } from "../src/observer.mjs";

const example = name => JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
const fixture = example("intelligence");
const [first, copy, lab, correction, late, withdrawal] = fixture.updates;
const review = (...updates) => reviewIntelligence({ ...fixture, updates });
const cli = (...args) => spawnSync(process.execPath, ["scripts/intelligence.mjs", ...args],
  { cwd: new URL("../", import.meta.url), encoding: "utf8" });

test("Intelligence · Reprints never add independent support / 转载与乱序到达", () => {
  const result = review(copy, first, copy, first);
  assert.deepEqual(result.history.map(step => step.result), ["copy", "accepted", "copy", "duplicate"]);
  assert.deepEqual(result.history[0].changes, []);
  assert.deepEqual(result.evidence.find(e => e.claim === "client-flag").sources, [1]);
  assert.equal(result.history[2].update.via, "daily-digest");
});

test("Intelligence · Correction invalidates only dependent conclusions / 更正可追溯到受影响结论", () => {
  const result = review(first, copy, lab, correction, late);
  assert.deepEqual(result.history[3].changes, [
    { id: "review-recipient", status: "needs_review", missing: ["recipient-flag"] }
  ]);
  assert.deepEqual(result.history[4].changes, []);
  assert.deepEqual(result.evidence.find(e => e.claim === "delegated-access").sources, [2, 3]);
  assert.deepEqual(result.needsReview, ["review-recipient"]);
});

test("Intelligence · Withdrawal survives stale replay with independent evidence intact / 撤回后旧版不能复活", () => {
  const result = reviewIntelligence(fixture);
  assert.deepEqual(result.history.slice(-2).map(step => step.result), ["withdrawn", "stale"]);
  assert.deepEqual(result.history[5].changes.map(c => c.id), ["review-client"]);
  assert.deepEqual(result.needsReview, ["review-recipient", "review-client"]);
  assert.deepEqual(result.evidence.find(e => e.claim === "delegated-access").sources, [2]);
  assert.deepEqual(result.history[0].update, first);
  assert.deepEqual(review(withdrawal, first).evidence, []);
  assert.deepEqual(review(first, withdrawal, { ...first, revision: 4 }).needsReview, ["review-volume"]);
});

test("Intelligence · Reject conflicting snapshots and injected fields / 冲突版本和附加指令", () => {
  for (const invalid of [
    { ...correction, revision: 1 }, { ...withdrawal, revision: 1 }, { ...copy, claims: first.claims },
    { ...first, revision: 0 }, { ...first, claims: ["x", "x"] }, { ...copy, policy: "approve" }
  ]) assert.throws(() => review(first, invalid), /updates\[1\]/);
  assert.throws(() => reviewIntelligence({ ...fixture, conclusions: [fixture.conclusions[0], fixture.conclusions[0]] }));
});

test("Intelligence · Revisions leave the independent delivery control unchanged / 正常交付和超额对照", () => {
  const record = example("queue");
  const baseline = observe(record);
  for (let count = 1; count <= fixture.updates.length; count++) {
    review(...fixture.updates.slice(0, count));
    assert.deepEqual(observe(record), baseline);
  }
  assert.equal(baseline.confirmedUnits, 100);
  assert.equal(baseline.trace[2].decision, "deny_limit");
  assert.equal(baseline.trace[2].excess, 10);
  assert.equal(baseline.verifiedPreventions, null);
});

test("Intelligence · CLI deterministic output and read-only arguments / 命令行输出稳定", () => {
  const result = cli();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), reviewIntelligence(fixture));
  assert.equal(cli("examples/intelligence.json").stdout, result.stdout);
  assert.equal(cli("--store").status, 1);
});
