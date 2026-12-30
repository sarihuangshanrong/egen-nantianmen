import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { test } from "node:test";

test("the same local burst distinguishes missing reviews from false alarms when a peer stalls", () => {
  const run = spawnSync(process.execPath, ["scripts/sentinel-load.mjs"],
    { cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 30000 });
  assert.equal(run.status, 0, run.stderr);
  const { single, split, slow } = JSON.parse(run.stdout);
  const complete = { matches: 96, reviews: 96, unknown: 0, missedReviews: 0, falseReviews: 0 };
  assert.deepEqual(single.local, complete);
  assert.deepEqual(split.assisted, complete);
  assert.deepEqual(split.local, { matches: 0, reviews: 0, unknown: 192, missedReviews: 96, falseReviews: 0 });
  assert.deepEqual(slow.local, split.local);
  assert.deepEqual(slow.assisted, { matches: 8, reviews: 8, unknown: 176, missedReviews: 88, falseReviews: 0 });
  assert.deepEqual(split.queue, { limit: 16, peak: 16, delivered: 192, overflow: 0, unavailable: 0, queuedAtProbe: 0 });
  assert.deepEqual(slow.queue, { ...split.queue, delivered: 16, overflow: 176, queuedAtProbe: 16 });
  for (const scenario of [single, split, slow]) {
    const workers = Object.values(scenario.workers);
    assert.equal(workers.length, scenario === single ? 1 : 2);
    assert.equal(workers.reduce((n, w) => n + w.accepted, 0), 769);
    assert.equal(scenario.denials, 1);
    for (const ms of [scenario.denialMs, scenario.reviewP95Ms]) assert.ok(Number.isFinite(ms) && ms >= 0);
    for (const w of workers) {
      assert.ok(w.maxRssKiB > 0 && w.cpuMs > 0 && w.dbGrowthBytes > 0);
      assert.ok(w.afterFirstPollBytes > 0);
      assert.equal(w.pendingBytes, 0);
    }
    assert.equal((scenario.workers.west ?? scenario.workers.single).pendingNotifications,
      scenario === single ? 97 : 193);
  }
  assert.doesNotMatch(run.stdout, /alice|finance|partner-b|month-11/);
});
