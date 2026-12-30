import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { normalize } from "../src/normalize.mjs";

const root = new URL("../", import.meta.url);
const read = name => readFileSync(new URL("examples/" + name + ".ndjson", root), "utf8").trim().split("\n").map(JSON.parse);
const originals = read("tasks");
const runtime = read("runtime");
const audit = read("tool-audit");

test("Reordering, identical retries and missing parents / 顺序不提供因果证据", () => {
  const { rows, summary } = normalize([...runtime].reverse(), [...audit, audit[0]]);
  assert.deepEqual(rows, originals);
  assert.equal(summary.duplicates, 1);
  assert.equal(summary.emitted, 11);
  assert.deepEqual(summary.gaps, { missing_parent_record: 1 });
  assert.equal(summary.sourceAuthenticated, false);
});

test("Duplicate call or event identities quarantine every affected record / 不挑选冲突副本", () => {
  const conflict = { ...audit[3], recipient: "another" };
  for (const list of [[conflict, ...audit], [...audit, conflict]]) {
    const { rows, summary } = normalize(runtime, list);
    assert.equal(rows.length, 10);
    assert.equal(summary.gaps.ambiguous_call, 1);
    assert(!rows.some(r => r.task === "close-401" && r.action === "deliver"));
  }
  const extra = { ...runtime[3], call: "different" };
  const result = normalize([...runtime, extra], [...audit, { ...audit[3], call: extra.call }]);
  assert.equal(result.summary.gaps.ambiguous_event, 2);
  assert.equal(result.rows.length, 10);
});

test("No cross-tenant, same-time or same-name guesses / 不拼接不匹配的来源", () => {
  for (const field of ["tenant", "actor", "tool", "to"]) {
    const { rows, summary } = normalize(runtime, audit.map((a, i) => i === 1 ? { ...a, [field]: "elsewhere" } : a));
    assert.equal(rows.length, 10);
    assert.equal(summary.gaps.missing_parent_record, 2);
    if (field === "tenant") {
      assert.equal(summary.gaps.audit_only, 1);
      assert.equal(summary.gaps.runtime_only, 1);
    } else assert.equal(summary.gaps[field + "_mismatch"], 1);
  }
  const broken = structuredClone(runtime);
  delete broken[2].parent;
  assert.throws(() => normalize(broken, audit), /runtime.*3/);
});

test("CLI blocks overwrites and unexpected fields, emits verifiable v2 rows / 输出可复核且不覆盖", t => {
  const dir = mkdtempSync(join(tmpdir(), "ntm-sources-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "normalized.ndjson");
  const run = (...args) => spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  const build = source => run("scripts/normalize.mjs", "--runtime", "examples/runtime.ndjson", "--audit", source, "--out", output);
  const source = join(dir, "tool.ndjson");
  writeFileSync(source, JSON.stringify({ ...audit[0], prompt: "SECRET" }) + "\n");
  const bad = build(source);
  assert.notEqual(bad.status, 0);
  assert(!bad.stderr.includes("SECRET"));
  const ok = build("examples/tool-audit.ndjson");
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).emitted, 11);
  assert.notEqual(build("examples/tool-audit.ndjson").status, 0);
  const replay = run("scripts/agent.mjs", "--input", output, "--intents", "examples/intents.json", "--state", dir, "--once");
  assert.equal(replay.status, 0, replay.stderr);
  const snapshot = JSON.parse(replay.stdout.trim().split("\n").at(-1));
  assert.deepEqual(snapshot.coverage, { intents: 3, withoutDelivery: 0, aligned: 1, review: 1, unknown: 1 });
  assert.equal(snapshot.delivery.pending, 2);
});

test("Line references locate gaps without copying business fields / 按行定位不回显原文", () => {
  const { summary } = normalize(runtime, audit);
  assert.deepEqual(summary.examples, [{ code: "missing_parent_record", runtime: [10], audit: [10] }]);
  assert(!JSON.stringify(summary).includes("partner-b"));
  const other = normalize(runtime, []).summary;
  assert.equal(other.examples.length, 10);
  assert.equal(other.excludedCalls, 11);
  assert.equal(other.emitted, 0);
  assert.equal(other.gaps.runtime_only, 11);
});

test("Consistent but false records are outside the joiner's trust boundary / 一致性不能证明来源真实", () => {
  const faked = audit.map(a => a.recipient ? { ...a, recipient: "finance" } : a);
  const { rows, summary } = normalize(runtime, faked);
  assert.equal(summary.sourceAuthenticated, false);
  assert.equal(summary.excludedCalls, 0);
  assert.equal(rows[7].recipient, "finance");
});
