# Egen Nantianmen roadmap

**English** · [简体中文](ROADMAP.zh-CN.md) · [Project home](README.md) · [Documentation](docs/README.md)

**Current state** · The [12 offline examples](examples/contract.test.mjs) pass. Next, contributors should be able to replay their own synthetic records and see whether a rule still holds when the path changes.

M0 through M5 describe the proposed order of work. Change a milestone's status when the acceptance criteria are met and evidence is available. Release dates and versions remain open.

| Milestone | Status | Deliverable | Acceptance criteria |
| --- | --- | --- | --- |
| M0 · Decision examples | Complete | Bilingual design and synthetic cases V01–V12 | Local runs are reproducible and each test documents its limits |
| M1 · Offline replay | Next | Versioned events, a standalone decision module, a replay command and step-by-step explanations | Identical inputs yield the same decisions, reasons, balances and gaps. Missing receipts never count as prevention |
| M2 · Multiple channels | Planned | Two independent synthetic adapters, durable reservations, receipt reconciliation and a held-out channel | Equivalent rules survive a new channel without changing core logic. Concurrency, restarts, revocation and reordered receipts produce no double counting |
| M3 · Evaluate AI assistance | Planned | Read-only analysis, proposed fixes, independent blind testing and a three-way comparison | Measure benefits with equal evidence and authority. Report failures, unknowns, disruption, review time and cost separately |
| M4 · Read-only pilot | Requires authorization | Minimal approved event access, a coverage inventory and comparisons with actual outcomes | No actions dispatched. Verify gaps, latency, retention, exit procedures and independent evidence |
| M5 · Limited response | Requires separate approval | Temporary limits on individual tasks, expiry, manual takeover and recovery drills | Verify that other tasks remain unaffected, revoked rights stay revoked, and disconnection and rollback are independently checked |

## First contributions for M1

1. **Define inputs.** Version the required fields for grants, actions, revocations and receipts. Adapt the [G7 example](docs/en/product.md) into paired cases that start at the same usage and lead to different decisions. Covers P01 and P03.
2. **Extract decision logic.** Separate shared accounting, scope, idempotency and reservations from the test harness. Preserve the existing cases as regression tests. Covers P04.
3. **Deliver an offline command.** Read local JSON events. For each operation, explain the decision, reasons, sources and state change. Report invalid input locations and exit unsuccessfully on invalid data. Covers P02 and P07.
4. **Publish replay evidence.** Check in inputs and expected outputs, verify repeatability, document usage in both languages and list unverified assumptions. Covers P06 and P08.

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
