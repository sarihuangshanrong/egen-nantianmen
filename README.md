# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen** is an open-source project for defending against external attacks and unauthorized actions by internal AI agents. One business rule follows a task across tools, channels and delegated work.

**Available today** · Replay synthetic requests and receipts offline and share a ledger across processes on one host. No live traffic is connected.

## Target architecture

![Agent reports observations to Core. Console supplies human approvals. Gateway checks requests with Core before they reach business resources.](docs/assets/architecture.drawio.svg)

In the planned self-hosted system, **Gateway** checks permissions and limits with **Core** before a request takes effect. **Agent** gathers runtime evidence and receipts. AI proposals go through isolated replay and human approval in **Console**.

[System design](docs/en/design.md) · [Observer, Guardian and Autonomous modes](ROADMAP.md#deployment-modes)

## Try it locally

From the repository root with Node.js 22.15 or later, run the following commands. No packages or API keys are required.

```sh
node scripts/replay.mjs examples/g7-channels.json
node --test
```

The sample allows 100 deliveries. An external channel delivers 60. A delegated request for 50 exceeds the limit by 10. A request for 40 can reserve the remainder, but delivery stays unconfirmed until a receipt arrives.

[Replay your own synthetic records](docs/en/replay.md) · [Compare the expected output](examples/g7.expected.json)
