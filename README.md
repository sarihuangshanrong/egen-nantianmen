# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen is an out-of-band monitoring agent for enterprise security teams.** A task can move from a human to an agent and across tools with every call allowed, yet depart from its approved scope. Nantianmen compares audit evidence against an independent task record so an operator can investigate.

## Architecture

![Business calls remain independent. Task approvals and audit events enter separately and commit locally.](docs/assets/monitor.drawio.svg)

Business services never call Nantianmen. The runtime or audit exporter must preserve task and delegation IDs. The monitor only reads copies. The local inbox acknowledges notifications. The dashed enterprise integration is planned. [System design and failure boundaries](docs/en/design.md) · [Task evidence diagram](docs/assets/task-evidence.drawio.svg)

## Inspect a delegated delivery

Use Node.js 22.15 or later. No model keys are required.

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
