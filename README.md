# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen** explores how to defend against attacks by external AI agents and unauthorized actions by internal agents. People define which outcomes to prevent and what work must continue. The defending AI looks for gaps as tools and permissions change.

**Status** · Offline replay for synthetic records is available. There is no deployable service yet.

## Run the examples

With Git and Node.js 22, run the following commands. No packages or API keys are required.

```sh
git clone https://github.com/sarihuangshanrong/egen-nantianmen.git
cd egen-nantianmen
node scripts/replay.mjs examples/g7.json
node --test
```

The sample permits 100 deliveries. After one channel uses 60, a delegated request for 50 exceeds the limit by 10. A request for 40 can reserve the remainder. Only a receipt can confirm delivery.

Use the [replay guide](docs/en/replay.md) to try your own synthetic records. The tool runs in memory without calling a model or changing a live system.

## What's next

[Replay](docs/en/replay.md) supports two synthetic channel formats. [Next](ROADMAP.md) we will test concurrent reservations and reconciliation after a restart. Have a case where a rule blocks legitimate work or misses a harmful outcome? [Contribute a synthetic example](CONTRIBUTING.md).
