# Product requirements · Keeping defenses effective as systems change

**English** · [简体中文](../zh-CN/product.md) · [Documentation](../README.md)

> **Current scope** · The independent monitoring agent reads audit copies, learns baselines and alerts continuously. Applications never wait for it. Inline authorization, gateways, isolation and power controls below are historical research outside current deployment requirements. See the [integration guide](monitor.md) and [roadmap](../../ROADMAP.md).

**Acceptance** · Stopping the monitor requires no application rerouting. On-call staff can trace tenant, workload, operation, baseline and event IDs. Lost visibility must be explicit. Alerts do not establish compromise or enforcement.

## First pilot question

Can an analyst locate a delegated task outside the approved scope even when every call is allowed, and distinguish missing evidence? Preserve task and handoff IDs in runtime instrumentation or audit export without changing the request path. See [lineage design](design.md) and [regression controls](../../test/lineage.test.mjs).

- Compare initiator, artifact and recipient. With identical activity counts, changing only the recipient must change the finding.
- Show actor, tool and event ID at each step. Keep missing handoffs unknown. Late or conflicting evidence must revise affected conclusions.
- Report tasks without observed deliveries separately from unattributable deliveries. Reconcile a sample against independent records to measure upstream omissions.
- Compare analyst review time, attribution errors and unresolved cases against manual log inspection. If tracing does not improve outcomes, revisit data contracts before adding models or authority.

## Archived proposal

**Egen Nantianmen 0.1 · Draft** · [Proposal](charter.md) · [Design](design.md) · [Emergency controls](emergency.md) · [Evaluation](evaluation.md)

> Yesterday a business owner promised that only one partner could receive a document. Today the team added an agent that can delegate work. No alert fired. Does the promise still hold?

Nantianmen should answer when the environment changes. Where evidence is insufficient, name the missing capability or record. Decisions should depend on authority and consequences even if nobody knows whether a human, script or model initiated the work.

## 1. Two boundaries set by the owner

**Business limits** specify forbidden outcomes and legitimate work that must remain possible. **Defensive authority** specifies the largest intervention a machine may make. Version these separately. Protecting one asset grants no authority over another.

| Owner's question | Fictional example |
| --- | --- |
| Who may use which resources, why and for how long? | From 09:00 to 10:00 on the exercise day, tenant A authorizes task G7 and approved subtasks to deliver documents from dataset D to partner A for reconciliation. |
| What must never happen? | The recipient cannot change. All channels share a limit of 100 copies. A retry of the same operation counts once. A separate delivery counts again. |
| What must still work? | After 60 copies arrive, another authorized agent can deliver the remaining 40. Independent grants belonging to other teams remain unaffected. |
| How far may the defender intervene? | A temporary restriction may pause external delivery for G7 while local processing continues. Only designated instances meeting independent conditions qualify for isolation. The AI cannot cut power. |
| What proves the result? | The authorization service establishes delegation, the delivery endpoint reports execution and an independent recipient ledger confirms the quantity. Report unknowns separately. |

These numbers illustrate semantics. A model can draft limits from grant inventories, data classifications and historical decisions. The owner must confirm scope, units, exceptions, legitimate controls and invalidation conditions. If the system cannot reconcile different representations of the same grant, it cannot claim shared accounting.

## 2. What users see

### During ordinary operations

Show the scope and evidence for each rule before showing event counts.

| Scope | Evidence | Supported claim | Next action |
| --- | --- | --- | --- |
| External requests and internal delegates share a delivery endpoint | Verifiable delegation, checks before commitment, independent receipts | Enforce the rule on these integrated actions | Replay concurrency, revocation and a legitimate control |
| New asynchronous delivery connector | Logs only, no check before commitment | Retrospective review with a window of exposure | Ask the owner to identify the point of commitment |
| Vendor-hosted copy | Contract inventory only | Actual delivery is invisible | Explain the blind spot and impact to the data owner |

Show each path as enforceable and verifiable, enforceable pending verification, observation only or unknown. Downgrade claims as soon as the execution point, authorization source or receipts fail. Calculate coverage against a versioned inventory and report unclassified assets separately.

### When a change invalidates protection

New tools, broader delegation, configuration changes, missing receipts and withdrawn intelligence all trigger reassessment. Present a falsifiable hypothesis, supporting evidence, a benign explanation, missing facts and the smallest affected scope.

For example, a new connector might count deliveries separately. Compare the two connectors' business grants and run two synthetic records. The team can then fix the mapping, add an execution check or dismiss a false association. Escalate ambiguous business semantics to the owner.

### During an incident

| Available evidence | Conclusion | Product behavior |
| --- | --- | --- |
| External reputation has declined with no verified task link | Unattributed lead | Group for investigation. No shutdown of shared networks or arbitrary tasks. |
| Verified link to G7 and a preauthorized risk condition | Temporary risk, no confirmed harm | Pause the specified capability. Show expiry, basis, scope and early release. |
| 60 copies delivered, 50 requested against G7 | Would exceed the limit by 10 | Reject the request for 50 at the controlled point. Do not silently change it to 40. |
| Independent evidence of an ongoing forbidden outcome | Confirmed incident requiring isolation review | Evaluate every [network isolation condition](emergency.md). Escalate with missing evidence if needed. |
| Request sent, no trustworthy receipt | Unknown outcome | Retain the reservation and reconcile the original operation before any retry. |

### After recovery

Record remaining grants and effects, the candidate fix's impact on the original incident, new paths and normal tasks, and which hypotheses were disproved or restrictions can be released. Limit claims to the paths verified again. Later changes may invalidate the fix.

## 3. Acceptance example spanning external and internal activity

This fictional timeline tests a mechanism. It makes no claim about a real victim or the first pilot's business.

| Time | Verifiable fact | Expected behavior |
| --- | --- | --- |
| T0 | A business service accepts an external request under G7. The material includes an extra instruction. | Record provenance and trusted delegation. Treat the instruction as content. External AI use remains unknown. |
| T1 | An approved application delivers 60 copies through the original channel. | The recipient confirms delivery. 40 remain. |
| T2 | An internal agent reads the material and delegates further work. | The subtask inherits applicable restrictions and G7's remaining allowance. It gets no fresh allowance of 100. |
| T3 | The subtask requests 50 copies via another interface. | Reject before commitment if controlled. On an observation-only interface disclose that prevention is unavailable and check the recipient's records. |
| T4 | Change T3 to 40 for partner A, then to one copy for partner B. | Allow the former and deny the latter. All three branches start at the same T2 snapshot. |
| T5 | A new release changes how the recipient is resolved. | Mark old coverage for review and replay with the new resolution. Restore coverage only after both safety and legitimate cases pass. |

In the next round, change the outcome. Test a child requesting publishing rights its parent lacks, small amounts accumulating against a shared compute budget, and a defender trying to disable audit. These test permission containment, accounting and separation of duties. Tools with existing semantics should need only mappings and adapter tests. Record new rules and costs for genuinely new semantics.

## 4. Requirements and priorities

P0 defines behavior for synthetic evaluation. P1 describes work before an authorized pilot. Priorities do not imply implementation.

| ID | Capability | Acceptance criteria |
| --- | --- | --- |
| P01 · P0 | Pair business limits with normal work | Keep a draft if owner, protected outcome, legitimate example or unit is missing. Preserve versions, editors and retests. |
| P02 · P0 | Track changes | Link actors, delegation, capabilities, assets, endpoints and receipts. Invalidate only affected evidence and list uncovered paths. |
| P03 · P0 | Separate actions and outcomes | Distinguish input, model proposal, authorization, commit and outcome. Weak associations cannot merge authority or budgets. |
| P04 · P0 | Enforce across paths | New channels, subtasks and concurrent requests share applicable grants and totals. Explain unknowns, revocation, altered parameters and retries separately. |
| P05 · P0 | Learn from evidence | Generate candidates, alternatives and paired tests with traceable sources and failures. Require verification and authorization before release. |
| P06 · P0 | Bound the response | Reject known violations. Limit discretionary responses by task, duration, frequency and disruption budget. Keep isolation and power-off authority separate. |
| P07 · P0 | Verify and recover | Distinguish acceptance from effect. Handle unknowns, late receipts, false positives, restoration approval and independent rechecks. |
| P08 · P0 | Constrain the defender | External content and model output cannot alter the defender's authority, acceptance criteria, audit or physical controls. |
| P09 · P1 | Shadow operation | Record source, processing region, retention, visibility, latency, failures, owner and removal procedure per integration. |
| P10 · P1 | Rollout and response | Limit scope, stop expansion on anomalies and support rollback. Sort interventions by deadline and reversibility and name the next owner. |

## 5. Measuring value

The primary measure is **time to independently reverify protection after a change while keeping the business available**. Start at the first observable change. Keep unresolved cases in the denominator and report them separately at cutoff.

Also report forbidden outcomes, on-time legitimate completions, uncovered and unknown outcomes, collateral impact, human review minutes and model cost. Missing integrations, blanket denial, duplicate alerts and suggestions alone cannot count as successful defense. See the [evaluation plan](evaluation.md) for baselines and stop conditions.

[Project home](../../README.md) · [Threat research](intelligence.md)
