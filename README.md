# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen is a distributed security sentinel project for AI agents.** Each sentinel reads local audit copies and traces delegated tasks across identities and tools. It can flag a delivery outside the approved scope even when every call was allowed. Application traffic follows its existing path.

## Architecture

![Independent monitors share a one-way handoff summary. Advisory signals remain separate from local verdicts.](docs/assets/sentinels.drawio.svg)

The runtime or exporter must preserve task and delegation IDs. No central service or model key is required. Continuous monitoring runs locally. Two processes on one machine demonstrate cooperation. Cross-host transport is pending. [Sentinels and trust boundaries](docs/en/sentinels.md) · [Single-node design](docs/en/design.md)

## Run the two-sentinel drill

Use Node.js 22.15 or later.

```sh
node scripts/sentinels.mjs
```

The delivery node initially sees three incomplete tasks. Two summaries distinguish a match, a recipient deviation and an unresolved gap. After the origin exits, a local audit backfill still triggers an independent alert.

## Inspect a delegated delivery

```sh
node scripts/agent.mjs --tasks --state "$HOME/.nantianmen-tasks" --port 18761
```

Open the [local console](http://127.0.0.1:18761/) and switch to English. All three synthetic tasks report allowed calls and require delivery to finance.

| Task | Evidence | Finding |
| --- | --- | --- |
| `close-401` | Two handoffs ending at `finance` | Matches the checked fields |
| `close-402` | Same handoffs ending at `partner-b` | Review the discrepancy. Intent remains unknown. |
| `close-403` | Missing delegation event `02` | Insufficient evidence, pending a late record |

After starting the monitor, run the local test receiver in another terminal. Compare pending notifications and local receipts in the console.

```sh
node scripts/inbox.mjs --state "$HOME/.nantianmen-tasks"
```

This single-host trial supports incremental reads, late evidence and separate volume baselines. Source authenticity, delivery outcomes, model benefits and production notification delivery remain unverified.

[Check two exports](docs/en/monitor.md#check-two-audit-exports) · [Input and operations guide](docs/en/monitor.md) · [Acceptance plan](ROADMAP.md#delivery-plan) · [Offline replay lab](docs/en/observer.md)
