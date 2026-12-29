import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n?/g, "\n");

export function renderConsole(reports) {
  const js = read("app.js");
  const parts = {
    STYLE: read("style.css"),
    SCRIPT: js,
    DIGEST: createHash("sha256").update(js).digest("base64"),
    // Avoid the HTML parser interpreting any closing tag in the input.
    REPORTS: JSON.stringify(reports).replaceAll("<", "\\u003c")
  };
  return read("page.html").replace(/@@(STYLE|SCRIPT|DIGEST|REPORTS)@@/g, (_, key) => parts[key]);
}
