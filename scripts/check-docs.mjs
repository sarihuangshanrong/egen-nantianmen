// Offline checks for the Markdown conventions used here.
// 仅检查本仓库的 Markdown 约定，不访问外部链接。
import { readFileSync, readdirSync, statSync } from "node:fs";
import { posix, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const errors = [];
const read = file => readFileSync(join(root, file), "utf8");
const pages = new Map();
const files = ["", "docs", "docs/en", "docs/zh-CN"].flatMap(folder =>
  readdirSync(join(root, folder)).filter(f => f.endsWith(".md")).map(f => posix.join(folder, f))
);

for (const file of files) {
  const source = read(file);
  const prose = source.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, "\n");
  const links = [...prose.matchAll(/\]\(([^)]+)\)|<img\s+[^>]*src="([^"]+)"/g)]
    .map(match => match[1] ?? match[2]);
  const headings = [...prose.matchAll(/^#{1,6}\s+(.+)$/gm)]
    .map(([, title]) => title.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-"));
  pages.set(file, { source, links, headings });
}

let local = 0;
for (const [file, page] of pages) {
  for (const link of page.links) {
    if (/^https?:\/\//.test(link)) continue;
    const [path, anchor] = link.split("#");
    const target = path ? resolve(root, posix.dirname(file), decodeURIComponent(path)) : join(root, file);
    if (!target.startsWith(root) || !statSync(target, { throwIfNoEntry: false })?.isFile()) {
      errors.push(`${file} → missing file: ${link}`);
      continue;
    }
    const relative = target.slice(root.length).split(sep).join("/");
    if (anchor && !pages.get(relative)?.headings.includes(decodeURIComponent(anchor))) {
      errors.push(`${file} → missing heading: ${link}`);
    }
    local++;
  }
}

const names = new Set(["charter.md", "design.md", "emergency.md", "evaluation.md", "intelligence.md", "product.md"]);
for (const file of files) {
  if (/^docs\/(en|zh-CN)\//.test(file)) names.add(file.split("/").pop());
}
const pairs = [
  ["README.md", "README.zh-CN.md"],
  ["ROADMAP.md", "ROADMAP.zh-CN.md"],
  ...Array.from(names, name => [`docs/en/${name}`, `docs/zh-CN/${name}`])
];

const checks = {
  identifiers: page => [...new Set(page.source.match(/\b(?:G7|N[1-6]|E\d\d|M\d+|V\d\d|P\d\d|H[1-3]|T[0-5])\b/g))].sort(),
  references: page => page.links.filter(l => l.startsWith("https://")).sort(),
  examples: page => [...page.source.matchAll(/^```(?:sh|json)\n([\s\S]*?)^```/gm)].map(m => m[1])
};
for (const [a, b] of pairs) {
  if (!pages.has(a) || !pages.has(b)) {
    errors.push(`Missing translation: ${a} ↔ ${b}`);
    continue;
  }
  for (const [file, other] of [[a, b], [b, a]]) {
    const linked = pages.get(file).links.some(l => posix.join(posix.dirname(file), l) === other);
    if (!linked) errors.push(`Missing language link: ${file} → ${other}`);
  }
  for (const [label, extract] of Object.entries(checks)) {
    if (JSON.stringify(extract(pages.get(a))) !== JSON.stringify(extract(pages.get(b)))) {
      errors.push(`Different ${label}: ${a} ↔ ${b}`);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`OK · ${pages.size} pages / 页面 · ${pairs.length} language pairs / 双语对照 · ${local} local links / 本地链接`);
}
