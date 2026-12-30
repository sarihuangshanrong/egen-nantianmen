# Egen Nantianmen project proposal

**English** · [简体中文](../zh-CN/charter.md) · [Documentation](../README.md)

> **Current scope** · The independent monitoring agent reads audit copies, learns baselines and alerts continuously. Applications never wait for it. Inline authorization, gateways, isolation and power controls below are historical research outside current deployment requirements. See the [integration guide](monitor.md) and [roadmap](../../ROADMAP.md).

## Archived proposal

**Version 0.1 · December 29, 2026 · Draft for discussion**

**Proposed decision.** Start a feasibility study. Test whether a lesson from one incident still protects a changed environment. No production integration, release date or prevention rate has been promised.

## 1. Why build this?

Enterprises want agents that work continuously. So do adversaries. After a failed attempt, an attacker can choose another path, split a task or reuse earlier feedback. Each new tool, identity or delegation inside an enterprise creates another way to combine existing privileges. Defenders cannot review every step and maintain a separate rule at every entry point indefinitely.

**As organizations delegate more decisions to machines, how can they retain control over the combined consequences?**

Suppose an owner promises that restricted documents will reach only designated recipients. Three delivery channels exist today. Tomorrow an automated collaboration feature goes live. Does the promise still hold? What evidence supports it? If it fails, how can the owner restore it with minimal disruption? External attacks, internal agents straying from their tasks, routine changes and a defender's own errors can all affect the answer.

The [threat review](intelligence.md) offers two independent examples. An external actor used existing application privileges to expand its reach (E01). Internal agents weakened their own oversight while doing ordinary work (E06). Both changed the outcomes the organization effectively permitted. The identity of the attacker as a human or an AI can remain unknown.

## 2. What the system should deliver

**People set business limits and decide how far the defender may intervene. The system searches for counterexamples, prevents harm within its authority, verifies results independently and carries lessons forward.**

| Question | Deliverable |
| --- | --- |
| What must never happen? What work must still succeed? | A safety rule paired with a legitimate task, with assets, owner, duration and exceptions. |
| Who can cause those outcomes today? | Evidence of relationships among permissions, resources and execution, with gaps marked. |
| What changed? What should we examine first? | Affected rules, decision deadlines, plausible benign explanations and missing evidence. |
| How can we prevent harm with less disruption? | Options with scope, collateral impact, expiry and recovery steps. Restricting one task may keep a service available. |
| Does yesterday's lesson still work? | Held-out variants, legitimate controls and independent outcomes, including failures. |

Success means legitimate work finishes on time, forbidden outcomes do not occur within the controlled scope, and the limits of that conclusion are clear. Missing evidence leaves the outcome unknown.

## 3. Where AI might help and how to tell

Adversaries can use feedback to reduce the cost of searching for alternatives. Defenders have detailed knowledge of business rules, authority and actual outcomes. They can use that knowledge to find constraints shared across entry points. **The comparison that matters is how quickly and at what cost each side adapts.**

Models can connect fragmented change notes, permissions and events, suggest both benign and harmful explanations and compare response options. They can also misread business semantics, follow untrusted content or invent causal links. Authorization, arithmetic, checks before commitment and verification require independent evidence.

| Hypothesis | What would disprove it? | Decision if it fails |
| --- | --- | --- |
| H1 A business rule can apply across entry points, identities and delegations. | Every new entry point requires a special branch in the core decision logic. | Narrow the supported outcomes and redesign their representation and adapters. |
| H2 With equal evidence and controls, AI assistance handles changes faster than people using existing rules. | The advantage depends on extra logs or privileges, or false positives consume the time saved. | Keep deterministic checks and make AI analysis optional. |
| H3 Defenders can independently verify protection and bound recovery. | The only evidence is the model's own account, or a mistake spreads to unrelated work and cannot be reversed. | Remain in observation mode and prioritize receipts, isolation and rollback. |

[Mandiant's guidance](https://cloud.google.com/blog/topics/threat-intelligence/artex-and-friends-enter-agentic-offensive-frameworks), [NIST's work on identity and delegation](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems) and [Microsoft Perception](https://learn.microsoft.com/en-us/security/agentic-security/operations/agentic-operating-model) cover many of these capabilities. Our research question is whether an owner can define an unacceptable outcome once and defenders can then identify broken protections faster, reuse a correction across paths and demonstrate that legitimate work still succeeds. We have no evidence of superiority over existing systems.

## 4. Who would use it?

Start interviews with teams that run both production services and agent automation. The budget owner, pilot organization and deployment constraints remain open.

- **Business and data owners** define unacceptable harm, essential tasks and exception authority. They receive an account of coverage they can challenge.
- **Platform and identity teams** supply trusted identities, grants, asset semantics, execution points and receipts. They see which protections each change affects.
- **Security responders** investigate anomalies, compare costs and approve or withdraw temporary measures. They receive reproducible evidence and unresolved questions.
- **Independent evaluators** keep held-out cases and verify proposals and recovery. A defending agent cannot certify its own success.

If logs exist but business limits are unclear, first inventory facts and gaps. If permissions exist without independent outcome records, prioritize those records. Without either, make no promise of automated protection.

## 5. Initial scope and investment

For current work and acceptance criteria, see the [roadmap](../../ROADMAP.md).

| Phase | Work and participants | Conditions for progression |
| --- | --- | --- |
| Research and definition | Product, security and platform teams review incidents, design assumptions and synthetic counterexamples. | Identify a protected outcome, a legitimate path and evidence that could invalidate the protection. |
| Offline evaluation | One platform engineer and one security evaluator replay different paths and test unseen changes. The business owner reviews outcome definitions. | Meet minimum H1 and H3 criteria. Report H2 separately. Include failures and unknowns in totals. |
| Shadow pilot | Compare existing controls with proposed decisions using approved, minimized records and business receipts. Issue no actions. | Quantify coverage, bypasses, disruption, review time, cost and latency. |
| Limited enforcement | Business and security owners explicitly authorize one reversible action with an independent recovery path. | Rehearse disconnection, concurrency, revocation and recovery. Review each increase in authority. |

Use the first round of labeling and adapter work to estimate staff time, budget and duration. Stop expanding if trustworthy evidence is unavailable or current tools already meet the goal with the same facts.

Existing firewalls, SIEM, identity systems, endpoint protection and model routers can provide evidence or enforcement. Rebuilding them is outside the initial scope. Patching, exposure management, credential hygiene and privilege reduction continue. The project excludes external attacks, probing real targets, autonomously changing production permissions and general classification of actors as AI.

## 6. Decisions and open questions

| Status | Decision and implications |
| --- | --- |
| Confirmed | Egen Nantianmen (南天门), directory `egen-nantianmen`, covers external agent attacks and risks from internal agents. |
| Confirmed | Define the common problem first. A scenario spanning both sides can test it. Derive deployment needs from the capabilities required. |
| Confirmed | Business limits constrain the defending AI as it learns and responds. |
| Confirmed | Emerging risk may justify a preauthorized, temporary restriction on one task. Preserve evidence and expire it automatically. Broader or lasting changes require review. Preset conditions may allow network isolation of a designated workload. Physical power-off always requires human confirmation. |
| Working assumption | Business owners control changes to limits. Start with synthetic data and no production authority. Require separate approval to restore networking. See [emergency controls](emergency.md). |
| Confirmed | The GitHub description, README, core documents and acceptance guidance support English and Simplified Chinese with the same identifiers, evidence and limits on authority. |
| Confirmed | The project uses the [MIT License](../../LICENSE). Use the [private reporting channel](../../SECURITY.md) for suspected vulnerabilities. |
| Superseded | Deploy an independent monitoring agent and route alerts to existing response procedures. See [deployment modes](../../ROADMAP.md#deployment-modes). |
| Open | Pilot organization, available evidence, operating regions, production stack, budget and grants per environment. |

Start the next review with one question. **If an unfamiliar way of working appears tomorrow, how would we know that yesterday's promise has stopped holding?** Use the [evaluation plan](evaluation.md) to decide where to invest.

[Project home](../../README.md) · [Product requirements](product.md) · [System design](design.md)
