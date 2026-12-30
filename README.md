# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen** is an open-source project for defending against external attacks and unauthorized actions by internal AI agents. One business rule follows a task across tools, channels and delegated work.

**Available today** · Review synthetic activity in a bilingual, offline Observer console. Replay can share a ledger across processes on one host. No live traffic is connected.

## Target architecture

![Agent reports observations to Core. Console supplies human approvals. Gateway checks requests with Core before they reach business resources.](docs/assets/architecture.drawio.svg)

In the planned self-hosted system, **Gateway** checks permissions and limits with **Core** before a request takes effect. **Agent** gathers runtime evidence and receipts. AI proposals go through isolated replay and human approval in **Console**.

[System design](docs/en/design.md) · [Observer, Guardian and Autonomous modes](ROADMAP.md#deployment-modes)

## Try it locally

Run one command from the repository root with Node.js 22.15 or later. No packages or API keys are required.

```sh
node scripts/console.mjs
```

Open the printed file URL. Select event 03 to see why a request for 50 copies exceeded the remaining 40. Switch between four examples, review the original events or export the report.

Open **Intelligence** to see which conclusions lose support after a correction. The page also compares denial shares across three synthetic windows.

[Observer guide](docs/en/observer.md) · [Replay your own synthetic records](docs/en/replay.md) · [Review candidate changes](docs/en/evaluation.md#review-candidate-changes) · [Run the tests](CONTRIBUTING.md)
