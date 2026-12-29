# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen** explores how to defend against attacks by external AI agents and unauthorized actions by internal agents. People define which outcomes to prevent and what work must continue. The defending AI looks for gaps as tools and permissions change.

**Status** · Research and offline tests. There is no deployable service yet.

## Run the examples

With Git and Node.js 22, run the following commands. No packages or API keys are required.

```sh
git clone https://github.com/sarihuangshanrong/egen-nantianmen.git
cd egen-nantianmen
node --test examples/contract.test.mjs
```

Expect **12 passing tests**. The first checks a shared limit of 100 deliveries. After one channel uses 60, a delegated task can use the remaining 40. Switching tools cannot give it another 100.

The [examples](examples/contract.test.mjs) use synthetic data in memory. They make no model calls or changes to real systems.

## What's next

The [next milestone](ROADMAP.md) is an offline replay tool that explains each decision and flags missing evidence. Have a case where a rule blocks legitimate work or misses a harmful outcome? [Contribute a synthetic example](CONTRIBUTING.md).
