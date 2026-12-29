import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n?/g, "\n");

export function renderConsole(reports, insights = null) {
  const js = [read("sky.js"), read("patrol.js"), read("review.js"), read("app.js")].join("\n");
  const logo = readFileSync(new URL("../../docs/assets/logo.png", import.meta.url)).toString("base64");
  const parts = {
    STYLE: [read("theme.css"), read("style.css"), read("review.css"), '.emblem{background-image:url("data:image/png;base64,' + logo + '")}'].join("\n"),
    SCRIPT: js,
    DIGEST: createHash("sha256").update(js).digest("base64"),
    // Avoid the HTML parser interpreting any closing tag in the input.
    INSIGHTS: JSON.stringify(insights).replaceAll("<", "\\u003c"),
    REPORTS: JSON.stringify(reports).replaceAll("<", "\\u003c")
  };
  return read("page.html").replace(/@@(STYLE|SCRIPT|DIGEST|INSIGHTS|REPORTS)@@/g, (_, key) => parts[key]);
}
