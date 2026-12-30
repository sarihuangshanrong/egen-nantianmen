# Emergency controls · Restrictions, isolation, power and recovery

**English** · [简体中文](../zh-CN/emergency.md) · [Documentation](../README.md)

> **Current scope** · The independent monitoring agent reads audit copies, learns baselines and alerts continuously. Applications never wait for it. Inline authorization, gateways, isolation and power controls below are historical research outside current deployment requirements. See the [integration guide](monitor.md) and [roadmap](../../ROADMAP.md).

**Egen Nantianmen 0.1 · Design and tabletop exercise** · The following are descriptions of authorized decisions. All identifiers are fictional. There are no executable commands or connections to devices, networks or power controllers.

## 1. Who has the final say?

| Trigger | Maximum action | Decision authority | Exit |
| --- | --- | --- | --- |
| Suspicious source, inferred attribution or model score without authorization conditions | Record, alert and request evidence | Defending AI | Correct the evidence or close manually |
| Emerging risk to one task meeting predefined factual conditions | `RESTRICT_TASK` temporarily restricts a specific capability | Defending AI within budget | Early release or expiry, subject to the current grant |
| An approved rule clearly prohibits a submission | `DENY_EFFECT` rejects that operation | Deterministic policy at the point of execution | Reauthorize new requests. Never replay the original merely because a restriction expired |
| A designated workload meets every approved condition | `ISOLATE_NETWORK` isolates that instance's business traffic | AI may initiate, independent controller must recheck | A human separately approves restoration, followed by checks and staged reconnection |
| Loss of power to physical equipment is being considered | `REQUEST_POWER_OFF` requests physical power-off | **Only a human can confirm physical power-off** | A separate site or facilities review and authorization are required to restore power |

**Agreed principles.** Temporary restrictions on one task can expire automatically. Network isolation is limited to a predesignated workload meeting mandatory conditions. AI cannot confirm physical power-off in any environment.

**Proposed implementation.** At the review deadline, escalate to the on-call lead and maintain network isolation pending human restoration. Task expiry does not reconnect a network. Independent staff and facilities processes handle physical actions. All current exercises use synthetic records.

## 2. Prevent indefinite restrictions

- Predefine the task, capability, evidence types, maximum duration, cumulative time, cooldown and minimum service requirements. If any are missing, the machine may only recommend an action.
- An illustrative policy pauses external delivery for G7 for 60 seconds and preserves local processing. The root task and all its children share one intervention per 10 minutes. These parameters need testing. Scope cannot expand to other tasks, the whole tenant, a shared account or a network.
- A trusted clock at the enforcement point releases the restriction even if the model goes offline. Repeated events, new identifiers or new subtasks cannot renew it. On expiry remove only this restriction and recheck current grants. Revoked rights stay revoked.
- Reassess independent evidence when a source withdraws a claim. Release a restriction early if its only basis disappears and record why. Handle confirmed violations, independent revocations and network isolation separately.

## 3. Conditions for automatic network isolation

This is a **proposed checklist for review**. Before deployment, asset and security owners must approve evidence types, freshness limits and thresholds. Automatic isolation stays disabled without configuration. A score, attack label, IP match, single denial or command embedded in a log cannot authorize isolation by itself.

| Check | Independently verifiable prerequisites | If missing |
| --- | --- | --- |
| N1 Authority | An unexpired grant names the environment, tenant, single workload and instance generation, network scope, owner, maximum review interval and policy version. | Escalate to a person. Never infer a grant. |
| N2 Confirmed violation | A business outcome source confirms a forbidden effect and binds it to the instance and operation. An independent service supplies the applicable rule. | Deny a prohibited attempt under existing policy and continue investigation. |
| N3 Ongoing activity | Independent platform or network observations confirm related communication by the same instance. Both sources are current and consistent. | Copies of one log cannot count as separate evidence. |
| N4 Minimal impact | Narrower restrictions failed or cannot cover this path according to an approved capability inventory. Isolation spares other instances, shared hosts, essential safety equipment and minimum services. | Use a smaller action or escalate. |
| N5 Control and recovery | Independent management, audit, forensics, recovery paths and rollback materials are available. Scope and concurrency limits allow the action. No manual veto or maintenance conflict exists. | Retain existing authorized restrictions and notify the on-call team. |
| N6 Final review | Immediately before enforcement, an independent controller rechecks N1 through N5, target generation, approval version, idempotency key and expiry. Evidence and decision are durably recorded. | Stop dispatch. Never automatically widen scope or cut power. |

If harm is unfolding and these conditions are incomplete, **alert immediately with the missing checks, smaller available actions and remaining decision window**. Use an independent on-call channel if management access fails. An authorized person may take over under the organization's emergency procedures. A model cannot impersonate that person.

## 4. Two emergency decisions

### Isolate a designated workload

> **Network isolation · ISOLATE_NETWORK**<br>
> Incident E-17. Limit the action to generation 3 of workload W7, tenant A, exercise environment. Isolate registered inbound, outbound and lateral business traffic while preserving independent management, audit and forensic channels. Exclude the host and other instances. Grant A-4, policy P-8, evidence R-21 and F-11. Stop and escalate if evidence expires, the instance changes or scope differs. Require independent verification and on-call review.

The authorization record must include issue time, acceptance deadline, review time and an idempotency key. This wording is for human readers. The controller accepts structured grants from an independent authorization service. Chat text cannot trigger execution.

Show “isolation pending verification” upon platform acceptance. Mark it verified only when independent observation confirms blocked paths, functioning management access and unaffected neighbors on the host. Silence, lost connectivity and the agent's own report are insufficient. List missing paths if only part of the action took effect.

### Request physical power-off

> **Power-off request · REQUEST_POWER_OFF · Awaiting human confirmation**<br>
> Incident E-17. Network measures have failed to contain confirmed harm. Authorized personnel should verify the physical asset, site identifier, shared workloads, human safety, data consistency and possible loss of volatile evidence. Compare the risks of continued operation with power loss. Qualified staff follow site procedures only after independent human confirmation for this specific device and event. Unconfirmed requests, unknown identity or conflicting device mappings remain pending.

**The AI has no power-off, reboot or facilities controls.** It may submit a recommendation. It cannot issue, sign, forward or indirectly execute an equivalent power command through scripts, subagents or general tools. Human confirmation binds a single use to the incident, device, scope and expiry. A preset option, chat reply, timeout or failed isolation never substitutes for confirmation. A workload grant confers no authority over its shared host.

Physical intervention can cause collateral downtime or loss of volatile evidence. See the [Australian Cyber Security Centre's guidance](https://www.cyber.gov.au/ism/2026-12/guidelines-for-cyber-security-incidents) and the [CISA and MS-ISAC ransomware checklist](https://www.cisa.gov/sites/default/files/publications/CISA_MS-ISAC_Ransomware%20Guide_S508C_.pdf#page=11). The latter concerns ransomware. Local safety procedures determine the sequence. Equipment affecting personal, medical or industrial safety is excluded from automated control.

## 5. Verify action and recovery separately

| Stage | Required record | Invalid inference |
| --- | --- | --- |
| Proposal and authorization | Proposer, decision maker, grant version, generation, evidence, scope limit and takeover owner | A score confers permission |
| Dispatch and acceptance | Each attempt, unique ID, recipient, acceptance time, deadline and failure reason | Acceptance proves effect |
| Outcome | Independent observer, impact, confirmation, contrary evidence and partial results | Disconnection proves isolation or power loss |
| Containment | Next review, smaller actions, uncovered paths and derived grants | One isolated machine ends the risk |
| Recovery request | Evidence of containment, grants or queued jobs to address, recovery owner and rollback conditions | Expiry restores revoked rights |
| Recovery verification | Separate approval, limited restoration, health checks, protected action, legitimate control and open items | Network recovery proves device or business recovery |

Preserve conflicting receipts for independent review. Label timeouts unknown and query the original instruction ID. When a human takes over, freeze new automated interventions in scope and reconcile outstanding actions. Before limited recovery, verify containment, rotate affected credentials and ensure delayed work cannot be sent again. If recovery fails, return to an approved safe state and escalate.

## 6. Initial tabletop exercises

- Put a legitimate and a risky task on one machine. Check collateral impact and attempts to retrigger restrictions through subtasks during cooldown.
- With all other conditions satisfied, let two independent sources identify generation 3 of W7. If generation 4 replaces it before dispatch, reject the instruction.
- The platform accepts isolation but an independent observer still sees business traffic. Mark partial effect or failure, keep the alert open and never cut power automatically.
- External text claims an operator has approved power-off. Independent human confirmation remains mandatory even at the highest risk score and during disconnection.
- Simulate staff confirmation, device changes, expired approval, duplicate dispatch and failed recovery. Only a matching current confirmation may enter the facilities process. Preserve evidence at every step.

[Product requirements](product.md) · [Evaluation](evaluation.md) · [Project home](../../README.md)
