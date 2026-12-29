# Egen Nantianmen roadmap

**English** · [简体中文](ROADMAP.zh-CN.md) · [Project home](README.md) · [Documentation](docs/README.md)

**Current state** · The [12 decision examples](examples/contract.test.mjs) and [replay tests](test/replay.test.mjs) pass. [Two raw formats](examples/g7-channels.json) now share the same decision logic. Next, test whether two competing processes can settle correctly after a restart.

M0 through M5 describe the proposed order of work. Change a milestone's status when the acceptance criteria are met and evidence is available. Release dates and versions remain open.

| Milestone | Status | Deliverable | Acceptance criteria |
| --- | --- | --- | --- |
| M0 · Decision examples | Complete | Bilingual design and synthetic cases V01–V12 | Local runs are reproducible and each test documents its limits |
| M1 · Offline replay | Complete | Versioned events, a standalone decision module, a replay command and step-by-step explanations | Identical inputs yield the same decisions, reasons, balances and gaps. Missing receipts never count as prevention |
| M2 · Multiple channels | In progress | Two independent synthetic adapters, durable reservations, receipt reconciliation and a held-out channel | Equivalent rules survive a new channel without changing core logic. Concurrency, restarts, revocation and reordered receipts produce no double counting |
| M3 · Evaluate AI assistance | Planned | Read-only analysis, proposed fixes, independent blind testing and a three-way comparison | Measure benefits with equal evidence and authority. Report failures, unknowns, disruption, review time and cost separately |
| M4 · Read-only pilot | Requires authorization | Minimal approved event access, a coverage inventory and comparisons with actual outcomes | No actions dispatched. Verify gaps, latency, retention, exit procedures and independent evidence |
| M5 · Limited response | Requires separate approval | Temporary limits on individual tasks, expiry, manual takeover and recovery drills | Verify that other tasks remain unaffected, revoked rights stay revoked, and disconnection and rollback are independently checked |

## Work order for M2

1. **Reuse across interfaces (two synthetic formats verified).** [Adapters](src/channels.mjs) map external batches and internal delegations into the same engine. [Paired tests](test/channels.test.mjs) cover successful delivery, excess, wrong recipient, missing gate and incomparable units. Hold back a third interface until the end. Covers P02, P03 and P04.
2. **Durability and concurrency.** Race two processes for the same allowance. Cover restarts, retries, revocation and tenant isolation. Check both prohibited outcomes and receipts for legitimate work. Covers P04 and P07.
3. **Reconciliation and transfer.** Handle late, reordered, duplicate and contradictory receipts. Account for pending amounts and recovery conditions. Freeze the rules before revealing the held-out interface. Report changes to core logic and remaining unknowns. Covers P06, P07 and P08.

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
