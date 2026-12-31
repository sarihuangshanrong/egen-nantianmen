# Egen Nantianmen roadmap

**English** · [简体中文](ROADMAP.zh-CN.md) · [Project home](README.md) · [Documentation](docs/README.md)

**Goal** · Give on-call teams continuous, traceable alerts without changing how applications handle requests. See the [monitoring guide](docs/en/monitor.md) for current limits. No production pilot has run.

## Delivery plan

| Order | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1 · Single host verified | [Continuous ingestion](scripts/agent.mjs), [baselines and alerts](src/monitor.mjs) | A [running process](test/agent.test.mjs) detects an append. Restart resumes. Duplicates, malformed rows and other tenants do not train this profile. Tested on synthetic data only. |
| 1b · Single host verified | [Task lineage](docs/en/design.md) | [Controls](test/lineage.test.mjs) distinguish matching recipients, scope drift and evidence gaps. Late or conflicting records revise earlier findings. |
| 2 · Verified locally | [Notification delivery and receiver](test/delivery.test.mjs) | A separate process receives, acknowledges, retries and deduplicates revisions. Pending count, oldest age and worker polls are visible. Enterprise delivery, disk recovery and external supervision remain open. |
| 3a · Offline verified | [Reconcile two exports](docs/en/monitor.md#check-two-audit-exports) | [Controls](test/normalize.test.mjs) preserve missing-parent gaps despite matched calls, exclude conflicts and omit raw fields in summaries. Source identity remains unverified. |
| 3b · Two local processes verified | [Distributed sentinels](docs/en/sentinels.md) | [Isolated state and disconnect controls](test/sentinels.test.mjs) distinguish recipient deviations from missing evidence. Advisories leave local verdicts intact. |
| 3c · Local synthetic test | [Cost of splitting feeds](docs/en/sentinels.md#cost-of-splitting-feeds) | [Burst controls](test/sentinel-load.test.mjs) measure memory, CPU, database growth, backlog and latency. One feed and healthy cooperation each identified 96 deviations. The drill queue dropped 176 summaries, leaving 88 deviations unidentified. Local alerts continued after disconnect. |
| 3c follow-up · Local synthetic test | [Running workers under backlog](docs/en/monitor.md#backlog-drill-with-running-workers) | [Collector and receiver](scripts/monitor-lag.mjs) ran 20 trials each with no backlog, about 1 MiB of routine input or 64 unknown notifications. Worst detection was 1,151 ms and worst local receipt 2,012 ms. All 1,280 unknowns survived with no false or missed reviews. No receipt arrived within 200 ms. |
| 3d · Next | Cross-host cooperation | Verify node identities, tenant authorization, replay handling, ordering, revocation and conflict revisions. Local monitoring must survive a console outage. |
| 3e · Planned | Existing enterprise audit pipelines | Preserve task and delegation IDs in runtime instrumentation or audit export without changing request routes. Map sanitized application and tool audit formats, units and privileges. Make gaps visible across rotation, backlog, truncation, reordering and full disks. Set storage limits and retention. |
| 4 · Planned | Triage and continuous learning | Separate tickets, false alarms and unknowns by tenant. Replay business peaks and rare anomalies. Compare false alarms per shift, detection lag and review time. Keep high-risk events out of automatic learning. |
| 5 · Separate approval | Read-only shadow pilot | Select one service team and one existing alert channel. Review minimization, access isolation, retention and exit first. Reconcile coverage, end-to-end latency percentiles, delivery rate and review outcomes. Stop the agent and verify service independence. |

Deliver one reproducible improvement at a time and review priorities every four cycles. Cycles 17–20 verified local lineage, notification receipts, export reconciliation and a two-process drill. Alert forwarding alone misses allowed delegations that trigger no local alert. Summaries reduce that blind spot, but each extra process has a cost. Measure that cost before choosing where to split feeds.

## Deployment modes

Applications and existing controls run independently. Nantianmen consumes audit copies and alerts on-call teams. Isolation, power decisions and approvals remain with separately authorized enterprise processes. The monitor has no enforcement privileges. Model assistance requires separate evaluation.

## Historical replay research

The findings below apply only to the [offline lab](docs/en/observer.md). Admissions, denials and reservations are simulated decisions and grant no monitoring privileges.

## Evidence for M2

1. **Reuse across interfaces (two synthetic formats verified).** [Adapters](src/channels.mjs) map external batches and internal delegations into the same engine. [Paired tests](test/channels.test.mjs) cover successful delivery, excess, wrong recipient, missing gate and incomparable units. These two formats formed the initial baseline. Covers P02, P03 and P04.
2. **Durability and concurrency (single-host synthetic tests passed).** [Two processes](test/store.test.mjs) compete for 40 remaining units. Only one request for 30 or 20 can reserve units. Two requests for 20 can both settle. Tests also cover restarts, duplicate receipts, revocation, tenant isolation and batch rejection. Covers P04 and P07.
3. **Reconciliation and transfer.** [Review tests](test/reconcile.test.mjs) cover reordered events, contradictory final states, independent evidence, revocation and over-limit corrections. After freezing the baseline at `e5f5304`, only the [adapter](src/channels.mjs) changed in the runtime. The [queue experiment](docs/en/replay.md#queue-transfer-test) demonstrates one synthetic transfer. It was not an independent blind trial. Covers P06, P07 and P08.

## Evidence for M1

Use the [replay guide](docs/en/replay.md) to run the [G7 input](examples/g7.json) and compare it with the [expected output](examples/g7.expected.json). The [command](scripts/replay.mjs) and original tests share a [decision module](src/ledger.mjs). The [acceptance tests](test/replay.test.mjs) cover two byte-identical runs, invalid field locations, revocations, conflicting receipts and paired cases. Covers P01, P02, P03, P04, P06, P07 and P08 in a single process with normalized synthetic data.

**Acceptance example.** Each row starts independently with 60 of 100 permitted deliveries already completed.

| New event | Expected result |
| --- | --- |
| A delegated task requests 40 more for the approved recipient | Reserve 40. Do not record delivery without a receipt |
| A different channel requests 50 more | Reject the request, show an excess of 10 and keep the original balance |
| A request sends one copy to an unauthorized recipient | Deny based on recipient scope regardless of the remaining allowance |
| A new channel exposes only retrospective logs | Mark it observation only. Do not claim prevention |

## Deciding whether to proceed

Follow the [evaluation plan](docs/en/evaluation.md) to compare existing practice, shared rules and AI assistance. M3 needs at least four paired harmful and legitimate cases in each of three change families. Expand AI analysis only if assistance reduces median paired recovery time in at least two families without increasing unresolved cases, harming legitimate work or exceeding budget. Otherwise retain the verified deterministic controls.

**Authority remains bounded.** M4 confers no production authority. Network isolation requires a separately approved workload list and [checks N1–N6](docs/en/emergency.md). Physical power-off always requires human confirmation. Stop expanding authority and revalidate after any cross-tenant error, unauthorized expansion of isolation or false success report.

A [synthetic counterexample and its legitimate counterpart](CONTRIBUTING.md) make a useful first contribution.
