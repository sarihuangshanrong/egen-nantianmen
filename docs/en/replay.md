# Replay a synthetic delivery record

**English** · [简体中文](../zh-CN/replay.md) · [Documentation](../README.md)

Use this when you need to know whether a new channel could spend the same allowance twice. The command models a single grant in memory. It makes no network calls, checks no real identity and takes no action.

## Try it

From the repository root with Node.js 22, run the [sample](../../examples/g7.json) and compare it with the [expected output](../../examples/g7.expected.json).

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
| `revoke` | No additional fields | The grant issuer stops new reservations. Existing entries remain available for reconciliation. |

## Read the result

Each step references a zero-based event index and source, with a decision, reason, evidence gaps and the balance after that step. Look at `pending` for IDs still awaiting settlement. A reservation consumes available units immediately. A timeout keeps them reserved. An unmatched or contradictory authoritative receipt sets `frozen` and holds new reservations for review. A frozen balance is disputed.

A denial is a policy decision. The `prevention_unverified` gap remains because the input provides no independent proof of enforcement. An observation-only channel cannot reserve units or establish prevention. The balance covers modeled reservations and receipts only. Invalid records return a nonzero status and an error on stderr without a partial report. A valid replay returns zero even when it contains denials or unresolved outcomes.

The input assumes normalized grants, units, delegation, channel capabilities and sources. Labels are assertions in a fixture. This version cannot authenticate a source, handle partial completion, persist across restarts or arbitrate concurrent workers. See the [roadmap](../../ROADMAP.md).
