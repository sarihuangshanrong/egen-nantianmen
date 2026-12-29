# Replay a synthetic delivery record

**English** · [简体中文](../zh-CN/replay.md) · [Documentation](../README.md)

Use this when you need to know whether a new channel could spend the same allowance twice. By default the command models one grant in memory. It makes no network calls, checks no real identity and takes no action.

## Try it

From the repository root with Node.js 22.15 or later, run the [sample](../../examples/g7.json) and compare it with the [expected output](../../examples/g7.expected.json).

```sh
node scripts/replay.mjs examples/g7.json
node --test
```

G7 permits 100 copies. A receipt confirms the first 60. A delegated request for 50 gets `deny_limit` with `excess: 10`. The next operation for 40 gets `reserved`. At the end, 60 copies are confirmed, 40 are reserved and none remain available. Only a final receipt can settle the reservation.

For an independent comparison, copy the file, keep just the first three events and change only the third event. Set `units` to 40 for the legitimate control. Set `gate` to false on the original 50 for a channel with only logs. Set `units` to 1 and `recipient` to `partner-b` to check the destination rule. See the [paired tests](../../test/replay.test.mjs).

## Input version 1

Supply one local UTF-8 JSON file with `version` equal to 1, a `grant` object and a nonempty `events` array in replay order. Use fictional data only. Every field below is required. Extra fields are rejected. Identifiers are case-sensitive, nonempty strings of up to 128 UTF-16 units without surrounding whitespace or ASCII control characters. Counts are positive safe integers.

| Record | Required fields | Meaning |
| --- | --- | --- |
| Grant | `tenant, root, source, receiptSource, asset, recipient, unit, limit` | One issuer and a distinct receipt source. Start at zero and replay prior deliveries. |
| Every event | `type, tenant, root, source` | Source labels distinguish channels, issuers and receipt providers. A new label cannot grant another allowance. |
| `request` | `id, asset, recipient, unit, units, gate` | A boolean gate indicates whether a pre-commit check exists. A repeated reservation ID with identical effect parameters only queries its state. |
| `receipt` | `id, state` | Full settlement only. Use `committed`, `never_executed` (definitively cannot execute later) or `timeout` (still pending). |
| `reconcile` | `id, caseId, evidence, state, asset, recipient, unit, units` | Resolve one dispute using an independent review. Only `committed` and `never_executed` are final states. |
| `revoke` | No additional fields | The grant issuer stops new reservations. Existing entries remain available for reconciliation. |

## Review receipt disputes

In the [reordered sample](../../examples/reconcile.json) a receipt for 60 arrives before its request. New reservations for this grant freeze. The late request adds evidence but cannot lift the freeze. After independent confirmation, 50 would still exceed the limit by 10. A legitimate 40 completes, bringing confirmed deliveries to 100.

```sh
node scripts/replay.mjs examples/reconcile.json
node --test test/reconcile.test.mjs test/store.test.mjs
```

- A new synthetic grant may also specify `grant.reviewSource`. It must differ from the issuer and the receipt source. Without it, disputes are reported only. An existing stored grant cannot add or replace a reviewer.
- `pending` lists unsettled reservations. When review is enabled or a dispute exists, `disputes` lists the operation, case number, reason, observed states and whether the original request is missing. An early receipt grants no authority to submit.
- Review must come from the designated source and match tenant, root, operation, current case number, asset, recipient, unit and amount. Each `evidence` reference can resolve only one case within the grant.
- Apply only the difference in confirmed units. Report excess and keep the dispute open if a correction would exceed the limit. Only closing every case lifts the freeze. Revocation still applies. Other grants remain independent.

[Review tests](../../test/reconcile.test.mjs) check combinations of synthetic facts. Labels cannot authenticate reviewers or establish real-world delivery.

## Compare two raw formats

[Mixed input](../../examples/g7-channels.json) expresses the same G7 sequence through two fictional interfaces. Run it with the same command. Its output matches the original transcript byte for byte.

```sh
node scripts/replay.mjs examples/g7-channels.json
node --test test/channels.test.mjs
```

The [adapters](../../src/channels.mjs) validate each raw event before converting it to a request. Receipts and revocations keep the standard format. Event order and index do not change.

| Event | Mapping | Observation only |
| --- | --- | --- |
| `batch` | `account` and `authorization` identify the tenant and grant. `batchId` identifies the operation. Deliver `copies` of `dataset` to `deliverTo`. | `stage` is `audit`. Only `before_send` has a gate. |
| `delegated` | Use `context.org`, `context.rootGrant` and `operation`. The effect supplies `resource`, `quantity`, `measure` and `resolvedRecipient`. The display name `targetLabel` cannot authorize a recipient. | `phase` is `logged`. Only `proposed` has a gate. |

Try changing only `resolvedRecipient` on the last event. A different destination must fail even when the label stays the same. A different unit causes a hold. No adapter infers missing values from the grant. The [channel tests](../../test/channels.test.mjs) use supplied facts, without discovering or verifying a live interface.

## Queue transfer test

The [queue example](../../examples/queue.json) adds a third format after baseline `e5f5304`. The [adapter](../../src/channels.mjs) is the only runtime file changed for this test. The ledger, replay loop and storage are unchanged.

```sh
node scripts/replay.mjs examples/queue.json
node --test test/queue.test.mjs
```

A `queue` event carries a `messageId` for transport and a stable `jobId` for accounting. Its `route` contains `account`, `grantId` and the final `destination`. The nonempty `parts` array counts units of one `dataset` in one `unit`. Each count and the sum must be positive safe integers. The checkpoint is either `dispatch` for a pre-commit decision or `log` for observation only.

After 60 confirmed copies, the parts 30 and 20 exceed the remaining allowance by 10. The delegated 40 returns as two parts of 12 and 28 with the same job ID. Only the receipt settles it. This [test](../../test/queue.test.mjs) assumes all parts form one atomic delivery and the job ID is reliable. It does not test a real broker or independently validate unseen formats.

## Replay across processes

Pass the same dedicated local directory to `--store` to share state between processes. This example works on macOS and Linux. Use synthetic data only.

```sh
state_dir="$(mktemp -d)"
node scripts/replay.mjs --store "$state_dir" examples/g7-channels.json
node scripts/replay.mjs --store "$state_dir" examples/g7-channels.json
```

The first call reports `priorEvents` of 0 and the second reports 4. Retries look up existing reservations and duplicate receipts settle only once. Both runs end with 60 committed and 40 reserved. Each call returns steps for the current batch only. Use a new empty directory for an independent experiment.

The [local ledger](../../src/store.mjs) stores normalized events in plain text inside `nantianmen-v1.sqlite`. Each batch replays its tenant and root grant history and appends events in one write transaction. Existing grant parameters cannot be replaced. Invalid batches leave no partial writes. Use short traces because replay time grows with history. Node.js 22.15 may print an experimental SQLite warning. See the [concurrency tests](../../test/store.test.mjs).

## Read the result

Each step references a zero-based event index and source, with a decision, reason, evidence gaps and the balance after that step. Look at `pending` for IDs still awaiting settlement. A reservation consumes available units immediately. A timeout keeps them reserved. An unmatched or contradictory authoritative receipt sets `frozen` and holds new reservations for review. A frozen balance is disputed.

A denial is a policy decision. The `prevention_unverified` gap remains because the input provides no independent proof of enforcement. An observation-only channel cannot reserve units or establish prevention. The balance covers modeled reservations and receipts only. Invalid records return a nonzero status and an error on stderr without a partial report. A valid replay returns zero even when it contains denials or unresolved outcomes.

The input assumes known grant semantics, units, delegation, channel capabilities and sources. Labels are assertions in a fixture. This version cannot authenticate a source, handle partial completion or coordinate multiple hosts. See the [roadmap](../../ROADMAP.md).
