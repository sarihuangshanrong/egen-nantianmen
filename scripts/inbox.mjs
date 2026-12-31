// Run separately from the collector. No remote destinations or network calls.
import { parseArgs } from "node:util";
import { openQueue, localInbox, dispatch, hasDue, deliveryStatus } from "../src/delivery.mjs";

process.umask(0o077);
const { values: { state, once } } = parseArgs({ options: {
  state: { type: "string" }, once: { type: "boolean" }
} });
if (!state) {
  console.error("Usage / 用法: node scripts/inbox.mjs --state DIR [--once]");
  process.exit(2);
}
const db = openQueue(state);
const inbox = localInbox(state);
function tick() {
  dispatch(db, inbox.receive);
  if (!once) setTimeout(tick, hasDue(db) ? 5 : 1000);
}
tick();
if (once) {
  console.log(JSON.stringify(deliveryStatus(db)));
  inbox.close();
  db.close();
}
