# Monitoring agent · Input and operations

**English** · [简体中文](../zh-CN/monitor.md) · [Documentation](../README.md)

**Ownership** · Platform engineers asynchronously copy approved fields from the existing audit pipeline. Security runs an independent agent. Service owners investigate alerts. Collection failures must not stall business calls. Mount the copy read-only for a dedicated account and provide separate writable state. Applications do not call Nantianmen. Existing systems retain all enforcement authority.

## Run

The first command reads existing data and exits. The second reads up to 64 KiB per second from a specified file. Both use the [same synthetic input](../../examples/audit.ndjson) with separate state. Check port availability first. Stop with Ctrl+C.

```sh
node scripts/agent.mjs --demo --state "$HOME/.nantianmen-demo" --once
node scripts/agent.mjs --input examples/audit.ndjson --state "$HOME/.nantianmen-file" --port 18761
```

Obtain data approval before integration. For a trial, point `--input` at a sanitized audit copy and use a fresh private `--state` directory. Use one reader per directory. Omit `--port` to disable HTTP. Otherwise the console binds only to `127.0.0.1` and refreshes every two seconds. `/healthz` indicates process availability only. `/api/status` returns source health, the latest 100 alert groups and 50 recent profiles. The console has no authentication. Disable it on shared hosts and do not forward its port.

## Check two audit exports

The [offline adapter](../../src/normalize.mjs) expects two minimized, closed NDJSON snapshots. This is a field contract with no vendor integration. Use only the first two options to inspect the inputs. Add `--out` to create a new file without overwriting an existing path. These commands run the adapter, monitor and local receiver in a fresh temporary directory.

```sh
trial=$(mktemp -d)
node scripts/normalize.mjs --runtime examples/runtime.ndjson --audit examples/tool-audit.ndjson --out "$trial/tasks.ndjson"
node scripts/agent.mjs --input "$trial/tasks.ndjson" --intents examples/intents.json --state "$trial/state" --once
node scripts/inbox.mjs --state "$trial/state" --once
```

| Evidence | Required fields |
| --- | --- |
| [Runtime export](../../examples/runtime.ndjson) | `tenant`, `call`, `actor`, `tool`, `action`, `task`, `id`. Non-read events require `parent`. |
| [Tool audit](../../examples/tool-audit.ndjson) | The same first five fields plus `at`, `artifact`, `result=allowed`. Deliveries require `recipient`. |
| Both | Delegations require `to` in both files. A `call` identifies one invocation per tenant in the snapshots. Event `id` is unique within a tenant and task. Shared fields must agree. |

Apply v2 field limits. Maximum 8 MiB per snapshot and 4096 bytes per newline-terminated row. Unknown fields and malformed rows fail the entire batch. Exit 1 indicates input or output failure, 2 means no eligible pairs, and 0 indicates at least one eligible pair. Still inspect `gaps`. Identical retries count once. Conflicting IDs, different delegates or unmatched calls exclude those calls. No time-based inference. Summary `examples` identify up to ten gaps by one-based source line numbers.

Both samples have 11 rows and yield 11 pairs, yet line 10 in each references a missing parent. Keep the child for an unknown finding. An absent parent ID field requires a corrected export. Excluded calls never enter the monitor denominator. Retain both the join summary and monitor results. The adapter does not reconcile conflicts across snapshots. Replay corrected snapshots with new state.

**Trust boundary** · `sourceAuthenticated=false` means producer identity is unverified. Use separately controlled exports for tickets, runtime and tools. An incorrect tool-reported recipient can still pass the join. Sample independent delivery receipts before production. Pairing rates cannot establish actual monitoring coverage.

## Task evidence

`--tasks` runs the bundled synthetic tasks. For separate inputs supply the task snapshot via `--intents`. Events cannot provide their own expected values. A changed snapshot requires replay into fresh state. See [system design](design.md) for event contracts, parent links, revisions and failure modes.

```sh
node scripts/agent.mjs --tasks --state "$HOME/.nantianmen-tasks" --once
node scripts/agent.mjs --input examples/tasks.ndjson --intents examples/intents.json --state "$HOME/.nantianmen-copy" --once
```

## Volume input contract v1

Supply one newline-terminated UTF-8 JSON object per line, up to 4096 bytes, in a regular append-only file. This example records an operation already performed upstream.

```json
{"v":1,"id":"audit-0019","at":"2026-01-02T09:01:54.000Z","tenant":"north","agent":"support-bot","operation":"crm.export","result":"success","records":216}
```

- `at` is a UTC timestamp with milliseconds. Pseudonymize tenant, workload, operation and event identifiers. Use ASCII letters, digits, dots, underscores, colons and hyphens with an alphanumeric first character and a 96-character limit.
- `result` is the upstream outcome, `success` or `denied`. `records` must be a nonnegative safe integer in consistent units per operation. Exclude user content, prompts, tokens and request bodies. Unknown fields, malformed lines and conflicting IDs within a tenant count as invalid without echoing the input. Identical retries count as duplicates.
- Each tenant, workload and operation learns from its last 21 accepted successful samples in arrival order. After at least five samples, a count at least three times the prior median and at least 20 rows higher triggers `volume_spike`. Denials trigger `upstream_denial`. Neither updates the baseline. Cold starts can learn abnormal inputs. There is no seasonality adjustment, reordering or automatic tuning.

## Alerts and response

Standard output carries one JSON object per line. The first hit per scope, rule and fixed five-minute UTC window emits `type=alert`. Look up the initial evidence by tenant and `id`. Inspect `lastId` and `hits` in the snapshot. Check job approvals, identity and recipient before handing off to existing response procedures. Nantianmen never operates networks or equipment.

`type=source` reports startup, health transitions, changes in invalid count and rotations. The last ingested event is `stale` after five minutes and `clock_skew` when over one minute ahead. Read failures produce `unavailable`. An empty source starts at `waiting`. Silence cannot establish safety. Check the producer, permissions and backlog. Monitor process termination separately.

## Local delivery rehearsal

Start the agent first. In another terminal run one receiver against the same dedicated state directory. No network or external account is used.

```sh
node scripts/inbox.mjs --state "$HOME/.nantianmen-tasks"
```

Use fresh state for the task sample. Expect two pending notifications before starting the receiver and two local receipts with zero pending afterward. First-time matches stay quiet. Reviews, unknowns, later revisions and the first hit per volume alert group enter the queue. Source health still uses standard output and the status endpoint only.

- The [outbox](../../src/delivery.mjs) commits with the cursor. Attempt up to 32 due records per second with backoff from 1 to 2 to 4 seconds, capped at 60 seconds. Add `--once` for one batch. Entries remain pending without a matching ID and revision.
- The receiver stores the latest revision per identity in `inbox.sqlite`. A volume group uses tenant and first event ID. A task uses tenant, task and delivery ID. Replays of a revision do not duplicate effects. Older arrivals count as `superseded`. Local receipts count notification versions, not distinct incidents or human reads.
- Inspect `delivery` on `/api/status`. Oldest age starts at enqueue. A poll older than 15 seconds is stale. Use independent process supervision. Pre-upgrade results count as `legacy` with no inferred delivery or automatic resend. Stop both processes before backup or cleanup of their shared state directory.
- [Failure tests](../../test/delivery.test.mjs) cover abnormal exit, rollback, lost and mismatched receipts and reordering. Local receipts attest only to a receiver commit. Enterprise transport, host recovery and automatic reconciliation after inbox loss remain open. Limit trial duration and monitor backlog disk usage.

## Failure boundaries

SQLite commits checkpoints, deduplication, baselines and alerts together. Restart with the same directory. Incomplete lines wait. A file identity change or observed shrink restarts reading at zero. Unread tails and fast truncation followed by regrowth can lose data. Standard output can still miss a notification. Run the receiver separately for local acknowledgment. Identifiers and history persist without automatic pruning or disk caps. Limit trial duration, monitor disk use and clean up state and outputs per policy. Node.js 22 may print an experimental SQLite warning on stderr.

[Collector tests](../../test/monitor.test.mjs) · [Process tests](../../test/agent.test.mjs) · [Next steps](../../ROADMAP.md)
