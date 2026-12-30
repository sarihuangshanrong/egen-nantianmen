# ![Egen Nantianmen · 南天门](docs/assets/banner.png)

**English** · [简体中文](README.zh-CN.md)

[Documentation](docs/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

**Egen Nantianmen is an out-of-band monitoring agent for enterprise security teams.** It continuously reads copies of existing audit events, learns baselines per tenant, workload and operation, and surfaces anomalies and evidence gaps for investigation.

Business calls keep their existing route. Nantianmen never forwards requests, grants permissions or blocks operations. An outage can create a monitoring gap while business traffic continues.

## Architecture

```mermaid
flowchart LR
  subgraph business["Existing infrastructure"]
    A["External entry / Internal agent"] --> B["Application"] --> C["Tools / Data"]
  end
  B -.Async audit copy.-> D["Read-only NDJSON"]
  subgraph monitor["Nantianmen · Independent process"]
    D --> E["Tail and deduplicate"] --> F["Learn and detect"] --> G["Group alerts"]
    E --> H["Source health"]
  end
  G --> I["Local console / JSON output"]
  H --> I
```

## Run the monitor

Use Node.js 22.15 or later. No model keys are required. This command reads only the synthetic audit copy bundled with the repository.

```sh
node scripts/agent.mjs --demo --state "$HOME/.nantianmen-demo" --port 18761
```

Open the [local console](http://127.0.0.1:18761/), switch to English and select **Volume spike**. In `audit-0019` the support agent exported 216 rows against a median of 24. Use the event ID to verify the job and its recipient. A deviation alone cannot establish data loss.

**Current stage** · Single-host engineering trial. Continuous file ingestion, checkpoints, rolling medians, upstream denial alerts and source health are available. Enterprise collectors, reliable delivery, multi-user access controls and model analysis remain open.

[Input and operations guide](docs/en/monitor.md) · [Acceptance plan](ROADMAP.md#delivery-plan) · [Offline replay lab](docs/en/observer.md)
