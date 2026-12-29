# Observer · Read-only delivery report

**English** · [简体中文](../zh-CN/observer.md) · [Documentation](../README.md)

Observer answers three questions for one grant. What did policy decide? What deliveries have evidence? What still needs review? It reads a complete synthetic trace, runs the same in-memory decisions as [replay](replay.md) and writes a report to standard output. No database, live connectors or actions are involved.

## Run the report

Use Node.js 22.15 or later in the repository root. Omit the path to use the [mixed example](../../examples/observer.json).

```sh
node scripts/observer.mjs
node scripts/observer.mjs examples/queue.json
node scripts/observer.mjs examples/reconcile.json
```

The default grant permits 100 copies. A receipt confirms 60. A timeout leaves 25 reserved and 15 available. Two requests were denied by policy. An additional log records 12 copies without a pre-commit check. The log does not establish delivery, so those 12 do not change the modeled balance.

## Follow the evidence

| Field | Interpretation |
| --- | --- |
| `trace` | One row for each input event. The zero-based index and `path` point back to the input. The row includes the source, original data, normalized request effect when applicable, decision, gaps and balance at that step. |
| `denials`, `observations` | Event indexes of denied requests and observation-only events. Count these as decisions or observations. Version 1 cannot prove prevention. `verifiedPreventions` stays `null`. |
| `confirmed`, `released` | Current undisputed deliveries and definitive non-execution. Each item links the original request and its latest authoritative settlement or review. Retries and duplicate receipts add no units. |
| `pending`, `disputes` | Open reservations and cases needing independent review. A dispute includes the related events in this tenant and grant. See [reconciliation](replay.md#review-receipt-disputes). |
| `balance` | Final ledger snapshot. A disputed delivery can remain on the ledger while excluded from `confirmedUnits`. When frozen or revoked, `availableUnits` is `null` even if the arithmetic balance is positive. |

For example, follow `denials[0]` to `trace[2]`. Its queue payload contains parts of 30 and 20. The rule compares their total with 40 available and reports an excess of 10. The `prevention_unverified` gap records the missing enforcement evidence.

Use fictional data only. The report includes raw input fields. It does not authenticate sources or reconstruct a missing history. [Observer tests](../../test/observer.test.mjs) cover these distinctions.
