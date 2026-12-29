# Observer · Read-only delivery report

**English** · [简体中文](../zh-CN/observer.md) · [Documentation](../README.md)

Observer answers three questions for one grant. What did policy decide? What deliveries have evidence? What still needs review? It reads a complete synthetic trace, runs the same in-memory decisions as [replay](replay.md) and writes a report to standard output. No database, live connectors or actions are involved.

## Explore the offline console

Run the first command for the built-in demo or the second for one synthetic input. Open the printed file URL in a browser.

```sh
node scripts/console.mjs
node scripts/console.mjs examples/queue.json --out queue-review.html
```

The first command creates a standalone HTML file in a new temporary directory. The second creates a named file and refuses to overwrite an existing one. The page runs without a server, credentials or network access. Close the tab and delete the HTML and any downloaded reports to clean up. All files include original inputs.

In **Overview**, select the gate to inspect the grant or an orbital node to filter events. Switch to **Delivery review** to hide the map and keep the selection. See the [interface preview and administration guide](interface.md).

In **Mixed activity**, choose **#03** or **#04** under **Attack drill**. The red line follows the selected policy denial from its source to the grant boundary. Row **05** shares the same queue as **03** and has no denial. Select it to clear the red signal. The drill illustrates a rule decision. It cannot establish malicious intent or successful enforcement. A custom input labels the shortcuts **Denials**. With no denials, the shortcuts disappear.

| Case | What to check |
| --- | --- |
| Mixed activity | Select the two denials to compare excess quantity and a changed recipient. Follow the pending request to its timeout. |
| Delivery and retry | The [queue trace](../../examples/queue.json) without the excessive request completes 100 copies. Redelivery adds no extra charge. |
| Frozen dispute | The first two [review events](../../examples/reconcile.json) leave the grant frozen. A receipt arrived before its request. |
| After review | The full trace confirms 60, denies 50 and confirms the remaining 40. Event 03 records the independent review. |

The event log uses one-based row numbers. Open **Raw event** to see the zero-based JSON path. The summary shows the final state. Each row shows the state immediately after that event. **Export JSON** saves the entire selected report, including events hidden by the filter.

## Review intelligence and volume

Open **Intelligence** in the built-in demo. Select rows 03, 04, 06 and 07. The review count moves from 0 to 1 to 2 and stays at 2 after a stale update. Each step uses only evidence available at that point. The [separate volume example](trends.md) shows the share of first decisions denied. There is no established causal link between the two examples.

**Export JSON** on this page saves the [correction history](intelligence.md#replay-corrections-offline), all intermediate snapshots and the comparison windows. The page numbers rows from one. JSON source indexes start at zero. Custom records omit both built-in analyses.

## Package the standalone page

The default Node command above creates the whole demo. Share the resulting HTML alone for local viewing without Node. The generator exits immediately. Close the tab and delete the file and any downloads to clean up.

For a container rehearsal, use the [one-shot Compose service](../../examples/compose.yaml) with a running container engine and an already available local `node:22.15.0-alpine` image. Run from the project root. Choose an unused output path because shell redirection can replace an existing file.

```sh
docker compose -f examples/compose.yaml config --quiet
docker compose -f examples/compose.yaml run --rm -T demo > nantianmen.html
```

The container reads project inputs through read-only mounts, runs without a network and sends HTML to standard output. Open the file only after a successful exit. The command removes the container. No server, port or persistent volume is needed. Verify that the page matches the local build from `node scripts/console.mjs --stdout`. Container runtime verification is pending.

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
