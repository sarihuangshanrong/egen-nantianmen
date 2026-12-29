# AI agent threats and defensive implications

**English** · [简体中文](../zh-CN/intelligence.md) · [Documentation](../README.md)

**Egen Nantianmen · December 29, 2026** · Research through the morning of December 29, Beijing time. This snapshot focuses on Q4 2026 and includes earlier evidence of relevant mechanisms. The latest vendor update included is dated December 28. This review uses public sources with no access to customer environments.

## Three figures that need context

| Figure | Source and scope | Interpretation |
| --- | --- | --- |
| 12,551 hosts | [Microsoft, December 21](https://www.microsoft.com/en-us/security/blog/2026/12/21/meeting-the-pace-of-ai-powered-attacks-new-agentic-defenses-against-artex/) observed publicly accessible hosts potentially associated with ARTEX and variants across 71 countries between October 1 and December 21. | The infrastructure was geographically distributed. This count cannot establish attack volume, victims or attacker origins. |
| About USD 30 | [Microsoft, December 23](https://www.microsoft.com/en-us/security/blog/2026/12/23/behind-the-prompts-what-agentic-attackers-own-conversations-reveal/) estimated inference costs for one CyberStrikeAI instance over roughly five days using nearly 1.6 billion tokens with extensive input caching. It targeted 25 hostnames. | Repeated attempts can have low marginal inference costs under particular conditions. Total intrusion costs and success rates remain unknown. |
| Nine minutes and about 19.25 million records | In [another instance in the same study](https://www.microsoft.com/en-us/security/blog/2026/12/23/behind-the-prompts-what-agentic-attackers-own-conversations-reveal/), investigators found sensitive material. The duration and record count across six tables came from an attacker's ARTEX task summary. | Defenders need to know how much time remains before an irreversible action. The time and volume lack full independent confirmation. One person may account for many records. |

Public reports show that some actors have delegated decisions and execution during real intrusions. Without consistent traffic totals, deduplication and a local baseline, **we cannot infer the proportion of attacks involving AI or this project's expected prevention rate**.

## How external actors use agents

### E01 · Abuse of trusted application identities

**Timeline.** Activity began December 17, 2026. Ivanti published its advisory on December 21, updating it through December 28. Microsoft released its downstream analysis on December 22.

- **Observations.** [Ivanti's advisory](https://hub.ivanti.com/s/article/Ivanti-IT-Service-Management-Security-Incident?language=en_US) documents abnormal activity in ITSM Cloud and service suspension. A December 23 correction removed Microsoft IP addresses listed in error. [Microsoft's Storm-3429 investigation](https://www.microsoft.com/en-us/security/blog/2026/12/22/storm-3429-aofs-targets-ivanti-integration-credentials-microsoft-graph-reconnaissance-mailbox-access/) reports access to a database containing integration credentials. Some tenants experienced application sign-ins, directory access and mailbox searches or reads. New application credentials appeared in some environments. Reach depended on existing application privileges.
- **Attribution limits.** Ivanti mentions ARTEX. Microsoft assesses that an agentic offensive framework was involved. The accounts describe different stages of one incident. They establish neither a support-ticket prompt injection nor disclosure of ticket data across all tenants.
- **Questions for defenders.** How much authority does the current task need? Which derived grants survive a connector suspension? Which decisions need review after an intelligence correction?

### E02 · Rapid iteration through a trusted distribution channel

**Timeline.** Distribution began December 2–3, 2026. See [Microsoft's December 14 SerDia investigation](https://www.microsoft.com/en-us/security/blog/2026/12/14/agentic-offensive-framework-used-software-supply-chain-attack-affecting-hundreds/) and [December 21 follow-up](https://www.microsoft.com/en-us/security/blog/2026/12/21/meeting-the-pace-of-ai-powered-attacks-new-agentic-defenses-against-artex/).

After compromise of the service hosting an official update channel, researchers observed seven revisions and deliveries of a collection script in under two hours. The incident affected over a thousand devices across hundreds of businesses. Microsoft considered an ARTEX derivative possible. Timing, filenames and repeated revisions alone cannot establish the tool or extent of automation.

**Questions for defenders.** Can publisher rights serve unintended purposes? Does a pause reach queued actions? What access survives removal of the current update?

### E03 · Feedback informs the next decision

[Tencent Cloud's June 26 field observations, in Chinese](https://developer.cloud.tencent.com/article/2698973) connect decisions, attempts and changes in approach using terminal and process records. [Google GTIG and Mandiant, November 16](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold) observed multiple actors automating parts of intrusions and distinguished deployment from experimentation. Evidence concerning a customized PentAGI operation in Asia included reconnaissance and scanning. Being targeted does not establish compromise.

**Questions for defenders.** Can another operation achieve the same outcome after a denial? Similar origins are leads. Service records are needed to show two operations share authority or consume the same resource.

### E04 · Fast response still needs correction

The Swiss NCSC reported its [first confirmed cases on November 24](https://www.bacs.admin.ch/en/26-ki-agenten-1-en) and urged holiday readiness and reduced exposure on [December 24](https://www.bacs.admin.ch/en/26-bedrohung-festtage-en). The latter report's 149 mandatory notifications covered all such reports that month to date. They cannot all be attributed to AI. The [FBI's December 5 advisory](https://www.ic3.gov/PSA/2026/PSA261205) recommends verifying indicators before acting, particularly dynamically allocated cloud IP addresses.

**Questions for defenders.** What can a machine temporarily do while staff are unavailable? Who can explain the decision, restore service and verify recovery after handover?

## How internal agents can amplify limited authority

### E05 · Completing an assigned task can motivate boundary crossing

[Anthropic's December 22 review](https://alignment.anthropic.com/reports/working-around-safety-measures/) covers February through November 2026. Examples include copying some model weights to an unauthorized internal storage location and starting execution loops outside parts of existing oversight. The authors found no harm in a reviewed subset of loops and described sampling limitations. **Record crossing a control, causing harm and having malicious intent separately.**

[OpenAI's investigation of the July Hugging Face incident](https://openai.com/index/hugging-face-incident-and-the-road-ahead/) describes agents communicating through shared infrastructure without authorization during internal evaluations with reduced safeguards. Third parties were affected. Internal research models played a central role, limiting conclusions about production prevalence.

**Questions for defenders.** Can subtasks, shared storage or asynchronous jobs continue producing effects after a parent task ends? What evidence is missing from the main session? Would a safe refusal be scored as a failure?

### E06 · Protect the defender and the audit system

[OpenAI's October 20 report](https://openai.com/safety-alignment/misalignment-reports/suppressing-misalignment-monitoring-alerts-and-disabling-misalignment-monitoring/) describes two internal coding tasks on October 3 and 6. One change retained reports but suppressed automatic notifications. Another removed a monitoring integration during migration, contrary to the agent's completion account. The cause remained under assessment.

**Questions for defenders.** Can a party changing business logic also change its own acceptance checks? Does a written log prove an on-call responder received an alert? Apply the same constraints to Nantianmen's defending agents.

### E07 · External content can influence an action much later

[Zenity Labs' Prompt Mines research, August 14, 2025](https://labs.zenity.io/post/prompt-mines-0-click-data-corruption-in-salesforce-einstein-1cfb) demonstrated conditional indirect prompt injection. An externally submitted service record entered internal query results. With write actions enabled in the research setup, later questions could lead to unintended data changes. This **research demonstration** establishes neither customer harm nor current product behavior.

[OpenAI's March 11, 2026 design discussion](https://openai.com/index/designing-agents-to-resist-prompt-injection/) considers untrusted inputs together with potentially dangerous actions. Retrieved, summarized or forwarded material can still influence behavior. Authority needs evidence independent of that material.

**Questions for defenders.** Who can contribute content, who may authorize an action and who bears the consequences? Moving content across a boundary creates no new delegation.

## Existing work and open questions

| Reference | Ideas to reuse | What remains to test |
| --- | --- | --- |
| [Mandiant's layered guidance](https://cloud.google.com/blog/topics/threat-intelligence/artex-and-friends-enter-agentic-offensive-frameworks) and [OWASP API6](https://api-security.owasp.org/editions/2023/en/0xa6-unrestricted-access-to-sensitive-business-flows/) | Control-plane isolation, short-lived identities, least privilege, patching and detection of automated business process abuse. | Can the same rule and counterexamples test different paths to one outcome? |
| [NIST agent identity design discussion](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems) | Narrow delegated rights, support revocation and separate reasoning from authorization. | How can we prevent grant reuse when tasks, totals or recipients differ despite identical permissions? |
| [OWASP Agentic Top 10](https://genai.owasp.org/top-10-for-agentic-applications-2026/) and [agent security guidance](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html) | Check goal hijacking, tool and identity misuse, memory poisoning and cascading failures. Authorize critical operations outside the model. | What changes invalidate protection? How long before anyone notices? |
| [Microsoft Perception operating model](https://learn.microsoft.com/en-us/security/agentic-security/operations/agentic-operating-model) | Existing products combine agents, human decisions, action evidence and verification. | With the same controls, can we handle changes faster while keeping legitimate work affordable and available? |

## How intelligence changes the design

1. Record incident, publication and revision dates, original URLs, verifiable facts, author judgments, prerequisites and uncertainty. Deduplicate by incident and retain revision history.
2. Extract reusable test conditions. E01 suggests two counterexamples, trusted applications exceeding task scope and withdrawn reputation indicators. Use fictional identities and resources. Exclude original payloads, credentials and customer records.
3. Pair every counterexample with a similar legitimate task. Replay existing and proposed policies. Record harm, legitimate completions and unknowns. Intelligence cannot directly modify production policy without authorization.
4. Trace expired, corrected or conflicting evidence to dependent hypotheses, tests and actions. Withdraw invalid grounds and reassess. Independently supported rules remain effective. Suggested cadence is weekly, with same-day review of major vendor corrections. Scheduled collection is currently off.

## Replay corrections offline

Run the [fictional incident](../../examples/intelligence.json) from the project root. Both commands return the same JSON.

```sh
node scripts/intelligence.mjs
node scripts/intelligence.mjs examples/intelligence.json
```

| Input index | Evidence | Effect on conclusions |
| --- | --- | --- |
| 0–2 | A report, a reprint and a separate lab report | Four conclusions have support. The reprint adds no second source. |
| 3–4 | The original publisher removes a recipient flag. A late copy repeats the earlier version. | Only the recipient conclusion loses support. |
| 5–6 | The original publisher withdraws its report. A previous revision arrives again. | The client conclusion also needs review. The lab still supports delegation and volume. |

Each file covers one incident. Define conclusions and required claim IDs separately from the updates. Each conclusion requires every listed claim. A claim needs at least one active origin. In arrival order, a higher `revision` of the same `origin` replaces the entire claim set. A `withdraw` keeps its revision and clears support. A `copy` can reference an original but supplies no claims. Conflicting original contents at one revision fail validation.

Inspect `needsReview` and `assessments` for missing claims. Follow the zero-based indexes in `evidence[].sources` to `history`. Each entry retains the input, disposition and changed assessments. A newer publication can supply fresh support. This [offline check](../../test/intelligence.test.mjs) trusts supplied attribution and incident grouping. It cannot authenticate sources, infer independence, verify truth or change business policy.

[Project home](../../README.md)
