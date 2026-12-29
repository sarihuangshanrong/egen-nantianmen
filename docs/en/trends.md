# Reading changes in policy denials

**English** · [简体中文](../zh-CN/trends.md) · [Documentation](../README.md)

More requests can produce more denials. Nantianmen compares first decisions on distinct operations in equal windows under one grant. This helps a reviewer separate changes in volume from changes in the denial share. The metric describes policy decisions in a synthetic replay. The actual attack count, use of AI by an attacker and enforcement outcomes remain unknown.

## Run the comparison

Use Node.js 22.15 or later from the repository root. Both commands read the same [synthetic example](../../examples/trends.json) and emit identical JSON.

```sh
node scripts/trends.mjs
node scripts/trends.mjs examples/trends.json
```

| Window (UTC) | New operations | First decisions denied | Retries removed | Denial share | Change from previous window |
| --- | ---: | ---: | ---: | ---: | --- |
| 00–01 | 4 | 1 | 0 | 25% | Baseline |
| 01–02 | 8 | 2 | 1 | 25% | Volume doubled, share flat |
| 02–03 | 8 | 4 | 1 | 50% | Same volume, share up 25 percentage points |

The last queue entry in the second window repeats an external operation from the first. The last entry in the third retries a prior denial. Follow `requests[].firstSeen` and `path` to the two source events. Recipient changes in the last window warrant review. This small sample cannot establish an attack trend.

## Inputs and counting rules

- Supply `version`, [one grant and its events](replay.md), `start` in UTC with milliseconds, a positive integer `windowSeconds` and an ordered `windows` array. Each window is an array of events with an inclusive start and exclusive end. Use at least two windows and at least one event overall. The caller assigns events to windows. The tool cannot verify event times.
- All windows share one in-memory ledger. Receipts, revocations and reviews affect later decisions and stay outside the request count. Requests for other tenants or grants count separately under `outsideScope`.
- Each operation ID counts once within a grant. The ratio `denied / newOperations` uses only the first decision. Retries across channels or windows add no volume. Changes to the effect, checkpoint or decision require review.
- The `denialShare` is `null` with no new operations, missing checks, incomparable quantities or other inconclusive decisions. If either adjacent window lacks a share, `change.denialShare` is also `null`. A reservation awaiting a receipt has a known first decision. Check [Observer](observer.md) for its delivery outcome.

[Automated checks](../../test/trends.test.mjs) cover retries, empty windows, tenant boundaries and changed decisions. Comparisons describe the supplied data. Business mix, available capacity and changes in authorization can all affect the share. This tool runs offline, changes no policies and takes no action. Review corrections to external reports through the [intelligence process](intelligence.md).
