# System design · Cross-identity task lineage

**English** · [简体中文](../zh-CN/design.md) · [Operations](monitor.md) · [Roadmap](../../ROADMAP.md)

**Decision** · The enterprise retains execution authority. Nantianmen compares task intent with observed actions. It can stop or replay offline without applications calling it. The pilot permits runtime or audit-export instrumentation to preserve correlation IDs. Business routing stays unchanged and no synchronous policy checks are added.

![Business path, read-only inputs, commit and delivery boundaries](../assets/monitor.drawio.svg)

## Ownership and failure boundaries

| Component and owner | Evidence | Failure boundary |
| --- | --- | --- |
| Service owner · [Task snapshot](../../examples/intents.json) | Initiator, artifact and approved recipient by tenant and task. Pinned at startup. | Missing intent yields unknown. Duplicate entries fail startup. Changed snapshots require fresh state and replay. Separate files alone cannot prove approval. |
| Platform team · Runtime or exporter | Asynchronous [handoff and tool records](../../examples/tasks.ndjson) with explicit parent IDs. | Producers must not wait for the monitor. Time proximity, names or shared accounts cannot establish missing causality. |
| [Collector](../../src/monitor.mjs) | File cursor, source health, validation and scoped deduplication. | Malformed rows increment invalid counts. Silence, rotation and unread tails can hide activity. Independent processes can still contend for disk. Set limits and monitor separately before a pilot. |
| [Lineage analysis](../../src/lineage.mjs) | Trace deliveries to their roots. Check continuity before comparing intent. | Gaps, conflicts, cycles and excessive depth yield unknown. Statistical baselines cannot grant permissions. |
| SQLite and [local console](../../src/monitor/page.html) | One local transaction commits the cursor, events, reverse dependencies, latest verdicts and metrics. The read-only UI polls state. | Single host and writer. No multi-user authentication, automatic retention or cross-host recovery. Tenant correlation keys do not provide access isolation. |
| On-call team · [Local delivery](../../src/delivery.mjs) | Commit notifications with read progress. A separate process stores the latest revision in another SQLite database and returns a matching receipt. | Standard output can lose notifications. Both databases share a host failure domain. Enterprise delivery is unverified. |

## Input contract v2

In the [two-export check](monitor.md#check-two-audit-exports), the runtime supplies task and handoff links, the tool supplies the reported outcome and recipient, and a separate ticket defines the intended scope. Join exports on tenant and call ID before tracing by tenant, task and event ID.

A trusted audit adapter assigns and preserves IDs. The `id` of a delegation event is its handoff ID. Each child must reference the immediate parent via `parent`. A task ID alone cannot identify a handoff or a call. Retrying the same record must preserve the ID. When no mapping exists, instrument the runtime to emit handoff events asynchronously. Never rely on a model to invent or attest correlation IDs.

| Fields | Contract |
| --- | --- |
| `v`, `tenant`, `task`, `id` | Version 2. Tenant, task and event ID form a unique key. Exporters coordinate the namespace across tools. |
| `actor`, `tool`, `artifact` | Acting identity, tool and stable data reference. Platform owners must verify aliases before normalizing cross-system identities. |
| `at`, `result` | UTC with milliseconds. Only `allowed` is accepted. A reported permission cannot establish receipt by the destination. |
| `action=read` | Root event without a parent. Compare the root identity with the ticket initiator. |
| `action=delegate` | Requires `parent` and `to`. The next actor must be this delegate. |
| `action=deliver` | Requires `parent` and the reported `recipient`. Each delivery ID is assessed independently. |

The [file contract](monitor.md) still applies. Mixed streams keep `v1` volume analysis separate from `v2` lineage. Frequency does not confer authority. Only declared fields are accepted. Invalid rows never fabricate deliveries.

## Decisions, revisions and counterexamples

![Three outcomes from a four-step workflow](../assets/task-evidence.drawio.svg)

1. Trace a delivery backward within a single tenant and task for up to 32 nodes including both endpoints. Check artifact, identity continuity and timestamps. Equal timestamps are allowed. Temporal proximity alone cannot create an edge.
2. Compare a complete path against the approved `initiator`, `artifact` and `recipient`. Return `aligned` for agreement, `review` for a specific deviation or `unknown` for insufficient evidence. Observed recipients on partial paths remain visible without attributing the whole chain. Agreement does not prove that a ticket is correct or all behavior is safe.
3. Publish only the final state of each read batch. A reverse index includes missing parents. Late evidence recomputes only dependent deliveries. Conflicting content for an ID invalidates dependent conclusions. Retries cannot clear a conflict.
4. Standard output emits `type=chain` with tenant, task, delivery ID, `revision`, `previous`, evidence and differences. Consumers replace by version within that triple. Only `review` indicates drift on a complete path. Investigate `unknown` as a data quality gap. The database retains latest results. Full revision history and enterprise delivery remain open.

[Regression controls](../../test/lineage.test.mjs) change only the recipient on an otherwise identical path. Removing the middle delegation must suspend attribution even when another task has a matching event at the same time. The monitor cannot independently detect an internally consistent fabrication by a source.

## Pilot objections

- **Are existing logs enough?** Verify stable links between tickets and runtime events. Check who assigned the IDs. Without original delegation evidence, report partial coverage. Neither tool names nor model guesses fill the gap.
- **Are all tasks covered?** `coverage.withoutDelivery` counts declared tasks without observed delivery. They may still be running. `aligned`, `review` and `unknown` count current verdicts for all observed deliveries including those without an intent. Keep the denominators separate. Activity absent from both inputs is invisible. The console lists the latest 50 deliveries.
- **Why a local index?** The scope is bounded single-parent paths. Evaluate branches per delivery. Multi-parent joins, transformations, revocations and historical policy selection remain unmodeled. Measure fan-out, backlog, storage and review costs before splitting services.
- **Where could AI help?** Explain differences, prioritize cases and suggest review questions over minimal evidence. Models cannot supply missing identities, attest delivery or change task scope. Compare review time and false positives on identical controls first.

[Archived gateway proposal](design-history.md) · [Lineage and volume inputs](monitor.md)
