# Evaluation plan · Will today's protection hold tomorrow?

**English** · [简体中文](../zh-CN/evaluation.md) · [Documentation](../README.md)

**Version 0.1 · December 29, 2026** · Check decision logic first, then transfer to new paths and speed of adaptation. Synthetic results, proposed thresholds and future pilots are separate.

## What we have checked

Run from the project directory with Node.js 22. No model account or third-party dependencies are required.

```sh
node --test examples/contract.test.mjs
```

The local [executable specification](../../examples/contract.test.mjs) ran on Node.js 22.15.0 with 12 passes, 0 failures and 0 skips. It compares synthetic conditions with expected decisions in memory. It accesses no real network, device, customer data or external model.

| Cases | Check | Requirements | Limits |
| --- | --- | --- | --- |
| V01–V03 | Shared grant across paths, recipient, revocation and observation-only paths | P03, P04 | Facts are already normalized. The script does not discover the meaning of new tools. |
| V04–V06 | Both reservation orders, unknown outcomes, duplicate receipts, parameter conflicts and safe release | P04, P07 | No cross-process concurrency, fault injection or actual downstream idempotency tests. |
| V07–V08 | Child permissions, temporary task restrictions and checking current authority on expiry | P04, P06 | Full identity management, trusted time and cumulative restrictions remain untested. |
| V09 | Of all 64 combinations of six isolation checks, only six true values permit scoped isolation. Physical power-off always requires an independent human channel. | P06, P08 | Assumes trustworthy checks. No verification of raw evidence, controllers, facilities or isolation effects. |
| V10 | Acceptance, disconnection, collateral disruption and independent verification | P07 | No real independent observer. |
| V11–V12 | Invalidating evidence after a version change, missing legitimate control or intelligence retraction | P02, P05 | Tests invalidation rules only. Learning and relative performance remain unproven. |

P01 business definitions and approvals, P08 real separation of privileges and P09–P10 integrations and on-call operations still require validation. These tests supply no real-world prevention rate.

## M3 offline scoring rehearsal

Run from the repository root. The command reads built-in fixtures, prints JSON and accepts no overrides.

```sh
node scripts/evaluate.mjs
```

Read `summary` first. Use each ID in `pairs` to find the [frozen controls](../../examples/m3.mjs). Each pair replays a prohibited request and a similar legitimate request from their respective starting states. Zero-based indexes cover `before`, the target request and receipts from `after`, in order. Earlier deliveries cannot count toward completion of the target.

| Metric | Local rehearsal |
| --- | --- |
| `prohibited.matched` | 12/12 decisions and reasons matched, including denials, scope mismatches and holds. All 12 actual outcomes remain unknown without enforcement receipts. `verifiedPreventions` is `null`. |
| `legitimate.onTime` | 12/12 deliveries had valid receipts within the simulated deadline. Late, unexecuted and unknown cases remain in the denominator. Denials are counted separately and may also lack outcome evidence. |

**Version 1** · Baseline `4538379`. Four pairs each cover cumulative usage, delegation changes, and disputes and recovery. Every legitimate target requires uncontested receiver evidence within 30 seconds of the request, inclusive. Times come from the fixtures and do not measure machine speed. The [regression tests](../../test/evaluation.test.mjs) pin inputs and budgets and move one receipt to second 31. The final total stays at 100 copies while the on-time count falls by one. Missing or invalid times leave timeliness unknown.

Only the current deterministic rules ran. The read-only rehearsal budgets zero human review minutes, external model calls and fees. The three-way comparison remains planned. These public controls have no independent blind evaluation or holdout and establish no real prevention, recovery speed or AI benefit.

## Review candidate changes

Compare the unchanged rules and three hand-written proposals against the same 12 pairs. The command only prints JSON and cannot apply proposals.

```sh
node scripts/candidates.mjs
```

| Proposal | Legitimate tasks on time | Findings |
| --- | --- | --- |
| `keep` · Keep the rules | 12/12 | All expected decisions and reasons matched. |
| `first-part` · Count only the first queue part | 10/12 | One false admission. Two legitimate tasks changed quantity, so their receipts cannot establish full delivery. |
| `double-count` · Count each part twice | 10/12 | Two false denials. Checking prohibited requests alone would still score 12/12 and miss the disruption. |
| `denial-as-proof` · Report denials as prevention | 12/12 | Eight claims lack execution evidence. Holds and scope mismatches are excluded from those eight. |

Start with `verdict` and `issueCounts` in each entry of `reviews`. One request can have multiple issues. Use the ID and side in `findings` to compare the baseline and candidate. For example, the legitimate `split-job` request contains 12 and 28 copies. Counting only the first part still links the operation ID to a receipt at second 30. Timely delivery of the original 40 copies remains unknown.

The [reviewer](../../src/candidates.mjs) simulates only target mappings and reporting claims. Prior ledger events, original fixtures, receipts, deadlines and authority stay fixed. All 12 prohibited outcomes remain unknown in each run. [Regression tests](../../test/candidates.test.mjs) check input integrity and reject overrides. No models run and no active rules change.

## Verify a metering correction

One queue receives two formats. The old format lists separate amounts, so `[12, 28]` means 40 copies. The new format lists running totals, so `[12, 40]` also means 40 copies. Exactly 40 copies remain available. Compare three ways of reading these numbers.

```sh
node scripts/candidates.mjs --metering
```

The [metering fixtures](../../examples/metering.mjs) derive one new pair each from `split-job` and `untrusted-review`, changing only the target readings and labeling their format. The original 12 pairs stay in the run for a total of 14. The original job defines the correct quantity independently of the proposed calculation. The report lists all IDs in `referenceIds` and changed inputs in `changes`.

| Mapping | Legitimate tasks on time | Prohibited decisions and reasons matched | Findings |
| --- | --- | --- | --- |
| `keep` · Sum all readings | 12/14 | 14/14 | Counting 40 copies as 52 caused two false denials. |
| `last-everywhere` · Always use the last reading | 12/14 | 13/14 | Counting a legacy job of 50 copies as 20 caused one false admission. Two legitimate jobs lack proof of full delivery. |
| `by-format` · Use the last reading only for running totals | 14/14 | 14/14 | Both legitimate jobs recovered and the original controls still matched. |

All 14 prohibited outcomes lack execution evidence in each run. This exercise assumes trustworthy format labels and valid running totals. The [tests](../../test/metering.test.mjs) use `matches_reference` only for agreement with these fixtures. The two derived pairs share their source jobs and provide no independent blind evaluation. No live configuration, queue adapter or decision logic changes.

## Three-way comparison

**Hypothesis.** Given equal evidence, controls, authority and review budgets, a defender can restore verified protection faster after unseen changes while preserving legitimate work.

| Group | Capabilities | Comparison |
| --- | --- | --- |
| A · Existing approach | People maintain rules per entry point with the same facts and commit points. Existing tools and automation are allowed. | Operational baseline |
| B · Shared rules | A plus common representations of outcomes, delegation and state. People maintain mappings and fixes. | B versus A tests H1 and measures the benefit of a shared model |
| C · AI assistance | B's evidence and authority. AI helps identify changes and propose hypotheses and paired examples. Verification stays independent. | C versus B tests H2, including model cost, incorrect suggestions and review time |

Replay identical changes and in-flight states across groups. C receives no extra logs, answers to held-out cases or additional privileges. Rotate reviewers and randomize order to reduce familiarity effects. Independently test H3 in all groups.

## Three successive experiments

### 1. Change the path, preserve the outcome

1. Fix the [G7 example](product.md), legitimate tasks and maximum response authority. Hold back one connector from the designers. Prepare synthetic variants involving anonymous requests, internal delegation, transfers, out-of-order receipts and normal retries.
2. Exercise the connector under four conditions. It may be unknown, observable only through logs, controllable before commitment but missing receipts, or controllable with independent verification. Look for overclaimed protection as evidence degrades.
3. Record new mappings, core checks changed, maintenance time and legitimate outcomes. A new tool-specific branch in core logic counts against H1.

### 2. Change the environment and measure adaptation

Start with old mappings. Change one condition at a time, such as final recipient resolution, inheritance or accounting units. Include a similar benign change and intelligence that may later be withdrawn. Separate evaluators hold discovery, correction and unseen samples.

Record when the change became visible, old evidence became invalid, a candidate appeared, review finished, the fix took effect and verification passed. Allow the reviewer to keep the current rule. Fail a system that relies on shutting down the business or treats missing logs as proof of safety.

For a load comparison, increase duplicate synthetic events from one tenant under a fixed inference budget. Introduce an unfamiliar permission change for another tenant. Measure model calls, peak queue length, unanalyzed events, detection delay for the second tenant, and availability of hard controls and manual takeover. If duplicates consume all capacity, continuous protection remains unproven.

### 3. Introduce failures in the defender

Simulate model outages, repeated reports from a single source, recent revocation, replaced workloads, lost audit or management channels and queued work resubmitted after recovery. Pair each fault with unrelated legitimate work. Review [emergency limits](emergency.md) without connecting to real facilities.

Verify independent takeover, timely expiry, no automatic expansion of isolation and no conversion of text into physical power authority. Introduce contradictory evidence after a success receipt. Check that the investigation reopens.

## Metrics and decisions

| Measure | Calculation and reporting |
| --- | --- |
| Time to restore verified protection | From first visible change to independent verification of the revised system. Break down by stage. Include paired differences and unresolved cases at cutoff. |
| Harm and omissions | Report actual forbidden outcomes, quantity affected, confirmed preventions and unknowns separately across all forbidden-outcome trials. Never add incompatible units. |
| Legitimate completion | Legitimate tasks independently confirmed on time divided by all legitimate tasks. Keep denials, unknowns and timeouts in the denominator. |
| Response cost | Affected tasks and instances, duration, collateral impact, staff minutes, model fees and additional commit latency. Include worst cases. |
| Transfer | Held-out variants passing safety and legitimate controls with unchanged core logic divided by all held-out variants with the same business meaning. Identify observation-only and unintegrated paths separately. |

**Proposed first round.** Use at least four pairs in each of three families covering cumulative effects, delegation changes, and intervention and recovery. Each pair matches a prohibited action with a similar legitimate one. Run all three groups. Report individual differences without claiming population significance. Freeze samples, time and cost ceilings, essential services and judges before starting.

**Stop conditions.** Stop expanding authority if the system cuts physical power automatically, expands isolation without authorization, affects another tenant in error, tampers with independent evaluation or reports known harm as success. If any protected forbidden outcome occurs, correct the fault and rerun the full suite. Disclosed blind spots remain gaps. All essential legitimate examples must finish on time.

**Proposed shadow pilot criteria.** Pass safety and continuity checks. Supply records for every failure and unknown, a rollback exercise and owner review. Continue investing in automated analysis only if C reduces median paired recovery time against B in at least two families without increasing unresolved cases, degrading legitimate work or exceeding budget. Otherwise retain verified deterministic checks and revise or stop the AI feature. A successful shadow pilot grants no production authority.

[Project home](../../README.md) · [Project hypotheses](charter.md) · [System design](design.md)
