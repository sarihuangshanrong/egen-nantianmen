import { closeSync, constants, fstatSync, openSync, readSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { normalize } from "../src/normalize.mjs";

function snapshot(file, side) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || !stat.size || stat.size > 8 * 1024 * 1024) throw new Error("invalid size");
    const data = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < data.length) {
      const n = readSync(fd, data, offset, data.length - offset, offset);
      if (!n) throw new Error("short snapshot");
      offset += n;
    }
    const end = fstatSync(fd);
    if (end.size !== stat.size || end.mtimeMs !== stat.mtimeMs || data.at(-1) !== 10) throw new Error("unstable");
    const lines = new TextDecoder("utf8", { fatal: true }).decode(data).slice(0, -1).split("\n");
    const rows = lines.map((line, i) => {
      try {
        if (Buffer.byteLength(line) > 4096) throw new Error();
        return JSON.parse(line);
      } catch { throw new Error(side + " invalid row " + (i + 1)); }
    });
    return { rows, inode: stat.dev + ":" + stat.ino };
  } finally { closeSync(fd); }
}

try {
  const { values } = parseArgs({ options: {
    runtime: { type: "string" }, audit: { type: "string" }, out: { type: "string" }
  } });
  if (!values.runtime || !values.audit || values.out === "") throw new Error();
  const runtime = snapshot(values.runtime, "runtime");
  const audit = snapshot(values.audit, "audit");
  if (runtime.inode === audit.inode) throw new Error();
  const { rows, summary } = normalize(runtime.rows, audit.rows);
  if (values.out && rows.length) {
    writeFileSync(values.out, rows.map(row => JSON.stringify(row) + "\n").join(""), { flag: "wx", mode: 0o600 });
  }
  console.log(JSON.stringify(summary));
  if (!rows.length) process.exitCode = 2;
} catch (error) {
  // Do not echo paths, arbitrary keys, JSON contents or parse error excerpts.
  console.error(/^(runtime|audit) invalid row \d+$/.test(error.message) ? error.message :
    "Check input snapshots and output path / 请检查输入快照与输出路径");
  process.exitCode = 1;
}
