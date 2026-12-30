# Distributed security sentinels

**English** · [简体中文](../zh-CN/sentinels.md) · [Single-node design](design.md) · [Operations](monitor.md)

**Place sentinels at audit sources and trust boundaries.** Start with one sentinel where a trust domain already has a common audit copy. Consider exchanging summaries when tasks span domains that cannot share a feed. Each long-running process reads one append-only file and owns its state directory. Applications never wait for a sentinel. Decisions do not depend on a console.

![Business path, one-way summary and independent findings](../assets/sentinels.drawio.svg)

## Why forwarding alerts alone loses evidence

The origin sees a read and an allowed delegation. It has no delivery to report. The delivery node sees the recipient but lacks the delegation connecting the initiator to the worker. A recipient check alone could flag a delivery that cannot be attributed to the task. The nodes need evidence of the same task, handoff and artifact.

Run from the repository root. The driver splits the [synthetic audit](../../examples/tasks.ndjson) into two files, starts two child processes and relays summaries over local IPC. Only the delivery node loads [independent approvals](../../examples/intents.json). The drill opens no listening port and removes its temporary directory on completion.

```sh
node scripts/sentinels.mjs
```

| Phase | Expected result | Interpretation |
| --- | --- | --- |
| `before` | Three local `unknown` results | The delivery node has events 03 and 04. Each path lacks parent 02. |
| `assisted` | 401 matches, 402 has a different recipient, 403 remains unknown | Only two summaries exist. Neither node has event 02 for 403. All three local findings remain unknown. |
| `disconnected` | Advisory unknown, one local review and two unknowns | The origin process has exited. The drill separately simulates a local backfill of 01 and 02 for 402 and a new denial. The delivery node issues both notifications independently. |

## Cooperation boundaries

1. The caller selects the source, destination, tenant, task and handoff ID locally. The origin calls `handoff(route)` to trace the delegation back to a read. Gaps, conflicts, broken actor or artifact continuity and reversed time prevent export.
2. A summary carries a version, the five routing fields, ancestor IDs, initiator, delegate, artifact ID, delegation time and poll time. IDs allow duplicate and depth checks. Tool names, approvals, recipients and raw audit rows stay local. Each example JSON summary is 220 bytes before transport overhead. IDs and identities may still be sensitive.
3. The delivery node calls `assess(route, leaf, packet)` with its own route, delivery ID and local approval. The exact missing parent must match. Actor, artifact and time must connect across at most 32 distinct events. If any ancestor already exists locally, IDs alone cannot verify the overlapping records. The result stays unknown. Extra fields, future or expired snapshots, unread input and missing approvals preclude a match.
4. Both nodes require a completed poll less than 60 seconds old. Poll time alone cannot establish source freshness. A stagnant file can be read again. There is no authentication, revocation or replay protection. A well-formed forged summary can influence the advisory.
5. Advisories return only to the caller. They never change local findings, baselines, notification queues or permissions. A `match` cannot clear an alert. A `review` does not establish an attack. The long-running monitor sends nothing to peers automatically.

## Cost of splitting feeds

Run `node scripts/sentinel-load.mjs` from the repository root. The [burst drill](../../scripts/sentinel-load.mjs) alternates copies of 401 and 402 for 96 pairs of approved and changed recipients, 768 rows in all. Each scenario starts with fresh state and ends with one additional upstream denial. Repeat to compare JSON reports. The drill uses synthetic data and removes its temporary directory.

| Scenario | Deviations identified / 96 | Unknown tasks / 192 | Review P95 | Denial alert latency |
| --- | --- | --- | --- | --- |
| One feed, `single.local` | 96 | 0 | 18.2 ms | 1.31 ms |
| Drain each batch, `split.assisted` | 96 | 0 | 29.2 ms | 1.26 ms |
| Stalled consumer, `slow.assisted` | 8 | 176 | 27.6 ms | 0.98 ms |

Values are medians of five consecutive local runs on Node.js 22.20.0. No approved recipient triggered a review. Both split runs retained 192 local unknowns at the delivery node. A healthy peer consumed each batch of 16 summaries. A stalled peer waited until the origin exited and the delivery node independently recorded the denial. The drill queue was still full (`queuedAtProbe=16`). It dropped 176 later summaries (`overflow`), including 88 deviations (`missedReviews`). The report counts summaries that could not be generated separately under `unavailable`. This in-memory queue exists only in the driver and provides no persistence or retries.

- Timing starts at append and ends at local poll commit or advisory assessment. Polls run back to back. Measurements exclude the daemon's one-second interval and notification delivery. Read P95 alongside missed reviews because only identified deviations contribute to it.
- For the single worker, healthy origin and healthy delivery worker respectively, peak RSS was 53600, 52144 and 53056 KiB. CPU time after initialization was 24.6, 19.5 and 28.6 ms. The main databases grew by 700, 100 and 504 KiB. These figures exclude the driver. Peaks may occur at different times. File growth excludes temporary journals.
- The first polls left 86909, 7008 and 14631 unread bytes respectively. All feeds drained. With no inbox worker, 97 notifications remained pending on one feed versus 193 at the split delivery node. Advisories do not reduce local notifications. Prefer one shared audit copy within a trust domain where possible. This fixed burst cannot predict sustained capacity.

## Before deployment

The drill spans one handoff boundary under one operating system account. It does not establish host isolation or behavior during a real network outage. Next, verify node identity, route authorization, expiration and conflict revisions. A fleet console is optional. The current implementation uses deterministic correlation and local statistical baselines. A model must find additional anomalies within the same false alarm budget to justify adoption.

[Implementation](../../src/handoffs.mjs) · [Drill](../../scripts/sentinels.mjs) · [Controls and counterexamples](../../test/sentinels.test.mjs)
