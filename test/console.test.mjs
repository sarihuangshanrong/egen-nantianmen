import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Script } from "node:vm";
import { observe } from "../src/observer.mjs";

const cli = fileURLToPath(new URL("../scripts/console.mjs", import.meta.url));
const example = JSON.parse(readFileSync(new URL("../examples/observer.json", import.meta.url)));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: tmpdir(), encoding: "utf8" });

function extract(html) {
  return JSON.parse(html.match(/<script type="application\/json" id="reports">([\s\S]*?)<\/script>/)[1]);
}

function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), "ntm-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Console · One local page covers denials, normal completion, missing evidence and review / 离线四组对照", () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const path = fileURLToPath(result.stdout.trim());
  const html = readFileSync(path, "utf8");
  rmSync(path);
  rmdirSync(join(path, ".."));
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)=["'](?:https?:|\/\/)/i);
  assert.match(html, /交付审计/);
  assert.match(html, /Delivery review/);
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
  const { mixed, normal, disputed, reviewed } = extract(html);
  assert.deepEqual(mixed, observe(example));
  assert.equal(normal.confirmedUnits, 100);
  assert.equal(normal.denials.length, 0);
  assert.equal(normal.pending.length, 0);
  assert.equal(disputed.availableUnits, null);
  assert.equal(disputed.disputes.length, 1);
  assert.equal(reviewed.disputes.length, 0);
  assert.equal(reviewed.confirmedUnits, 100);
  assert.deepEqual(reviewed.trace.slice(0, disputed.trace.length), disputed.trace);
});

test("Console · Input text stays data, even with script end tags / 原文按数据保留", t => {
  const dir = directory(t);
  const input = join(dir, "record.json");
  const output = join(dir, "a page.html");
  const record = structuredClone(example);
  record.events[3].effect.targetLabel = '</script><script>throw "from input"</script>$&';
  writeFileSync(input, JSON.stringify(record));
  const result = run(input, "--out", output);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), pathToFileURL(output).href);
  const html = readFileSync(output, "utf8");
  assert.doesNotMatch(html, /<script>throw/);
  assert.deepEqual(extract(html), { custom: observe(record) });
});

test("Console · Invalid input leaves no output and existing files survive / 错误输入和已有文件受保护", t => {
  const dir = directory(t);
  const bad = join(dir, "bad.json");
  const existing = join(dir, "saved.html");
  writeFileSync(bad, "{}");
  writeFileSync(existing, "keep me");
  const fresh = join(dir, "fresh.html");
  for (const args of [[bad, "--out", fresh], ["--out", existing], ["--store"], ["--out"]]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(existsSync(fresh), false);
    assert.equal(readFileSync(existing, "utf8"), "keep me");
  }
});

test("Console · The map shares the project emblem, offline theme and motion controls / 离线天门与动效", t => {
  const output = join(directory(t), "map.html");
  const result = run("--out", output);
  assert.equal(result.status, 0, result.stderr);
  const html = readFileSync(output, "utf8");
  const logo = readFileSync(new URL("../docs/assets/logo.png", import.meta.url));
  const embedded = html.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
  assert.ok(embedded, "Expected an embedded project emblem");
  assert.equal(Buffer.from(embedded[1], "base64").equals(logo), true);
  assert.equal(html.split("data:image/png;base64,").length, 2);
  for (const id of ["motion", "audit-view", "map-view", "grant-dialog", "nodes"]) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  assert.ok(html.includes("prefers-reduced-motion"));
  assert.ok(html.includes("--aqua:"));
  assert.ok(!html.includes("@@"));
  assert.deepEqual(extract(html).mixed, observe(example));
});

test("Console · Attack drill follows a single denial, never a whole channel / 演练仅标记选中的拒绝事件", () => {
  const sky = readFileSync(new URL("../src/console/sky.js", import.meta.url), "utf8");
  const drill = new Script(sky + "\ndrillState").runInNewContext();
  const report = observe(example);
  assert.equal(report.trace[2].source, report.trace[4].source);
  assert.equal(drill(report, 2).active, 2);
  assert.equal(drill(report, 3).active, 3);
  for (const index of [0, 1, 4, 5, 6]) assert.equal(drill(report, index).active, null);
  const normal = observe({ ...example, events: example.events.slice(0, 2) });
  assert.equal(drill(normal, 1).visible, false);
  assert.equal(drill(normal, 1).active, null);
  assert.equal(report.verifiedPreventions, null);
  assert.deepEqual(report, observe(example));
});

function insights(html) {
  return JSON.parse(html.match(/<script type="application\/json" id="insights">([\s\S]*?)<\/script>/)[1]);
}

test("Demo · Portable output keeps each review tied to the original reports / 可移植复核包", () => {
  const output = spawnSync(process.execPath, [cli, "--stdout"], { cwd: tmpdir(), encoding: "utf8", maxBuffer: 8_000_000 });
  assert.equal(output.status, 0, output.stderr);
  assert.ok(output.stdout.startsWith("<!doctype html>"));
  const { intel, windows, snapshots } = insights(output.stdout);
  const readReport = name => {
    const script = fileURLToPath(new URL("../scripts/" + name + ".mjs", import.meta.url));
    return JSON.parse(spawnSync(process.execPath, [script], { cwd: tmpdir(), encoding: "utf8" }).stdout);
  };
  assert.deepEqual(intel, readReport("intelligence"));
  assert.deepEqual(windows, readReport("trends"));
  assert.equal(snapshots.length, intel.history.length);
  assert.deepEqual(snapshots.map(s => s.needsReview.length), [1, 1, 0, 1, 1, 2, 2]);
  assert.deepEqual(snapshots.at(-1).assessments, intel.assessments);
  for (const [i, snapshot] of snapshots.entries()) {
    for (const claim of snapshot.evidence) assert.ok(claim.sources.every(source => source <= i));
  }
  assert.equal(run("--stdout", "extra").status, 1);
});

test("Demo · Custom traces never include unrelated sample findings / 自定义记录隔离", t => {
  const path = join(directory(t), "custom.html");
  const input = fileURLToPath(new URL("../examples/observer.json", import.meta.url));
  const result = run(input, "--out", path);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(insights(readFileSync(path, "utf8")), null);
});
