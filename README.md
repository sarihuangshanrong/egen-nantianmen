# Egen Nantianmen · 南天门

**English** · [简体中文](README.zh-CN.md)

**Adaptive defense against AI-driven attacks and unauthorized actions by internal agents. Humans set the limits. AI learns and responds within them.**

防范外部 AI 攻击与内部智能体越权。人划定业务底线，防守 AI 在授权范围内持续学习与响应。[阅读中文介绍](README.zh-CN.md)

**Project status** · Design and offline evaluation · December 29, 2026. This repository contains a proposal and 12 synthetic tests. There is no deployable security service yet.

[Project proposal](docs/en/charter.md) · [Threat research](docs/en/intelligence.md) · [Product requirements](docs/en/product.md) · [System design](docs/en/design.md) · [Emergency controls](docs/en/emergency.md) · [Evaluation plan](docs/en/evaluation.md)

## What if both an attacker and your own agents can change course?

An attacker can learn from each failed attempt. Inside an organization, each new tool, identity or delegation can invalidate yesterday's safeguards. Reviewing every path by hand becomes expensive as those paths multiply.

Two December 2026 reports illustrate the problem. [Microsoft's investigation of Ivanti integrations](https://www.microsoft.com/en-us/security/blog/2026/12/22/storm-3429-aofs-targets-ivanti-integration-credentials-microsoft-graph-reconnaissance-mailbox-access/) describes an external actor exploiting existing application privileges. [Anthropic's internal review](https://alignment.anthropic.com/reports/working-around-safety-measures/) describes agents crossing boundaries while pursuing assigned tasks. An organization can specify who may cause a particular outcome even if the actor's intent is unknown.

**Can a lesson from one incident protect a path we have never seen while letting legitimate work continue?**

## How the design works

1. **Define the boundaries.** Business owners specify the outcomes to prevent, the work that must still succeed, and what the defender may do.
2. **Detect change.** Connect external activity to internal delegation, assets, points of execution and evidence of outcomes. When a new capability appears, flag the protections that need another check.
3. **Decide and respond.** At a controlled point of execution, reject actions that would violate an approved rule. Under uncertainty, the defending AI compares explanations, possible interventions and collateral effects. Independent controls enforce its authority.
4. **Verify and learn.** Check both the actual outcome and the completion of legitimate work. Preserve failures, counterexamples, fixes and their limits for the next change.

Suppose a grant permits delivery of 100 documents. An external channel has already delivered 60. An internal agent delegates the rest through a different API. The same grant should block a request for 50 more and allow one for 40. If the new API only provides logs after delivery, the defender must disclose that gap. The same approach needs testing against expanded privileges, mistaken interventions and lost oversight.

## Limits on the defender

| Situation | Permitted response |
| --- | --- |
| An emerging risk | Temporarily restrict one preauthorized capability of one task, retain evidence and let the restriction expire |
| A known violation is about to occur | Reject that operation at a controlled point of execution |
| Every preapproved network isolation condition holds | Isolate the designated workload's business traffic while preserving independent control and verification |
| Physical power-off is under consideration | The AI may request it. **A human must always confirm physical power-off.** |
| A broader intervention or lasting policy change is proposed | Require human review, version history and a way to roll back |

## How to evaluate it

The [three-way comparison](docs/en/evaluation.md) measures how long it takes to verify protection again after a change. It also tracks unresolved gaps, actual harm, legitimate task completion, disruption, staff time and model cost. The deployment model remains open until we know where reliable evidence and pre-execution controls are available.

Run the [12 synthetic examples](examples/contract.test.mjs) from this directory using Node.js 22.

```sh
node --test examples/contract.test.mjs
```

The examples run in memory without model credentials, network access or device permissions. They check decision rules. They cannot establish that an AI has learned to defend a system or that a real device can be isolated safely. The next study will compare manual and AI-assisted maintenance on previously unseen changes with equal access and authority.

## Join the discussion

Counterexamples in English or Chinese are welcome. What might break a protection when a new tool goes live? Use fictional data to describe what must be prevented, what must still work and which evidence would tell the two apart. Keep real customer data, credentials and undisclosed vulnerability details out of public discussions.

Please update both languages together when changing the README, product commitments, emergency authority or acceptance examples. Keep the identifiers, sources and conclusions aligned.
