# Egen Nantianmen roadmap

**English** · [简体中文](ROADMAP.zh-CN.md) · [Project home](README.md) · [Documentation](docs/README.md)

**Current state** · The [12 decision examples](examples/contract.test.mjs) and [replay tests](test/replay.test.mjs) pass. [Three synthetic interfaces](examples/queue.json) share the same decision logic. The [single-host ledger](docs/en/replay.md#replay-across-processes) passes concurrency and restart tests. [Receipt review](docs/en/replay.md#review-receipt-disputes) passes offline checks. The [bilingual Observer console](docs/en/observer.md) traces decisions to offline evidence. [Window comparisons](docs/en/trends.md) separate volume changes from changes in policy denials. The [intelligence replay](docs/en/intelligence.md#replay-corrections-offline) traces corrections and retractions. The portable HTML works offline. Container execution is still pending.

M0 through M5 describe the proposed order of work. Change a milestone's status when the acceptance criteria are met and evidence is available. Release dates and versions remain open.

| Milestone | Status | Deliverable | Acceptance criteria |
| --- | --- | --- | --- |
| M0 · Decision examples | Complete | Bilingual design and synthetic cases V01–V12 | Local runs are reproducible and each test documents its limits |
| M1 · Offline replay | Complete | Versioned events, a standalone decision module, a replay command and step-by-step explanations | Identical inputs yield the same decisions, reasons, balances and gaps. Missing receipts never count as prevention |
| M2 · Multiple channels | Complete in simulation | Two independent synthetic adapters, durable reservations, receipt reconciliation and a held-out channel | Equivalent rules survive a new channel without changing core logic. Concurrency, restarts, revocation and reordered receipts produce no double counting |
| M3 · Evaluate AI assistance | Offline calibration | Read-only analysis, proposed fixes, independent blind testing and a three-way comparison | Measure benefits with equal evidence and authority. Report failures, unknowns, disruption, review time and cost separately |
| M4 · Read-only pilot | Requires authorization | Minimal approved event access, a coverage inventory and comparisons with actual outcomes | No actions dispatched. Verify gaps, latency, retention, exit procedures and independent evidence |
| M5 · Limited response | Requires separate approval | Temporary limits on individual tasks, expiry, manual takeover and recovery drills | Verify that other tasks remain unaffected, revoked rights stay revoked, and disconnection and rollback are independently checked |

## Delivery plan

**Near-term goal** · A business owner can run a synthetic demo with one command, distinguish policy denials from confirmed outcomes and unknowns, and trace each result to its evidence. The initial Observer is read-only and offline.

| Order | Deliverable | Acceptance criteria |
| --- | --- | --- |
| 1 · Verified | Receipt review | In the [reordered example](examples/reconcile.json), missing evidence keeps the grant frozen. After review an excess is denied, legitimate work completes and a separate grant remains unaffected. |
| 2 · Verified | Third interface for M2 | The [queue tests](test/queue.test.mjs) cover legitimate delivery, excess, recipient change, incomparable units, observation only and retries without changing core logic. |
| 3 · Verified | [Read-only Observer report](docs/en/observer.md) | Reproduce decisions, confirmed outcomes, pending reservations and disputes. Link each to a source and event. Never count a denial as prevention without execution evidence. |
| 4 · Verified | [Offline Console demo](docs/en/observer.md) | Start from a clean copy with one command and inspect bilingual results for legitimate, prohibited and missing-evidence cases. No credentials, network requests or actions. |
| 5a · Verified | [Compare synthetic windows](docs/en/trends.md) | Separate volume from the denial share, remove retries and withhold comparisons where evidence is missing. |
| 5b · Verified | [Corrections to intelligence](test/intelligence.test.mjs) | Deduplicate attributed offline reports, trace corrections to the affected claims and verify that independent conclusions and normal controls survive. |
| 6a · Verified locally | [Portable demo](docs/en/observer.md#package-the-standalone-page) | Open the standalone file offline, inspect corrections and windows, export evidence and clean up. |
| 6b · Config checked | [Compose rehearsal](examples/compose.yaml) | With a local image and engine, verify generation, exit, output parity and cleanup. |
| 6c · Verified locally | [M3 offline scoring rehearsal](docs/en/evaluation.md#m3-offline-scoring-rehearsal) | Freeze 12 pairs in three families, scoring rules and read-only budgets. All 12 legitimate tasks finished on time. Outcomes of all 12 prohibited requests remain unknown. |
| 6d · Verified locally | [Review candidate changes](docs/en/evaluation.md#review-candidate-changes) | Three manual proposals produced one false admission, two false denials and eight unsupported prevention claims respectively. The rules stayed unchanged. |
| 6e · Verified locally | [Verify a metering correction](docs/en/evaluation.md#verify-a-metering-correction) | Using the declared format restored timely completion from 12/14 to 14/14 with no false admissions. All 14 prohibited outcomes remain unknown. |
| 6f · Next offline | Check missing or conflicting format evidence | Withhold a conclusion for ambiguous readings. Show the evidence gap and verify that unrelated jobs still complete. |

Select one reproducible gap per iteration. Record user outcomes before and after, remaining uncertainty and the next check. Fix unauthorized actions, disrupted work and false success claims first. Reprioritize every four accepted increments. Continue offline when live access lacks authorization. If no useful hypothesis remains, stop changing code and document why.

**First four increments** · The command, two adapters, local shared ledger and receipt review are reproducible. A frozen ledger previously hid which operation needed review. Users can now trace the dispute and verify recovery. This made transfer the next question to test. Real identity checks, multi-host consistency and production response remain unverified.

**Increments five through eight** · A queue adapter reused the decision core. Observer and its offline console now distinguish denials from proven outcomes. The window comparison shows that twice as many denials can reflect volume alone. A repeated log initially hid a missing check in a later window. A regression test now keeps that share unknown. Prioritize corrections to evidence before packaging. No live attack detection or AI benefit has been demonstrated.

**Increments nine through twelve** · The map now traces simulated denials to individual events. An observation on the same channel clears the warning. Independent sources keep two assessments supported after withdrawal. The standalone file brings both reviews together while keeping unrelated examples out of custom traces. Prioritize frozen evaluation controls over additional visual work. Check container execution separately when a local runtime is available.

## Deployment modes

The [target architecture](docs/en/design.md) is self-hosted. **Core** makes decisions and reconciles receipts. **Gateway** enforces approved rules at the point of action. **Agent** observes changes. **Console** handles review, approval and takeover. The AI proposes changes for replay and review. It has no authority to approve its own proposals.

| Mode | What users can do | Evidence required before use |
| --- | --- | --- |
| Observer | Review exposures, missing evidence and simulated decisions without changing live work | Use synthetic events first. A read-only pilot requires M4 approval and a documented way to disconnect. |
| Guardian | Enforce selected approved rules at a verified checkpoint | M5 approval per scope. Demonstrate enforcement and legitimate completion independently, including rollback. |
| Autonomous | Allow bounded responses to changing risk within a preapproved scope | Separate authorization, time limits, independent checks and human takeover. Network isolation requires N1–N6. Physical power-off always requires a person. |

Modes describe authority per integration. Adding a connector or completing a milestone cannot automatically increase authority. The first packaging target is a single-host Docker Compose demo with synthetic inputs. Kubernetes and multi-node operation require separate validation.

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
