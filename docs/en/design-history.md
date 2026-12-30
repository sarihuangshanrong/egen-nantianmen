# System design · How business rules follow actions across paths

**English** · [简体中文](../zh-CN/design-history.md) · [Documentation](../README.md)

> **Current scope** · The independent monitoring agent reads audit copies, learns baselines and alerts continuously. Applications never wait for it. Inline authorization, gateways, isolation and power controls below are historical research outside current deployment requirements. See the [integration guide](monitor.md) and [roadmap](../../ROADMAP.md).

**Active data flow** · Application audit export → read-only copy → incremental parsing → local SQLite transaction for cursor, deduplication, baselines and alerts → standard output and optional loopback console. There is no callback into the request path.

## Archived proposal · [Current design](design.md)

**Status** · Version 0.1 proposal. There is no production integration. Each interface describes a responsibility. Deployment depends on where control is possible.

[Product requirements](product.md) · [Emergency controls](emergency.md) · [Evaluation](evaluation.md)

## 1. Three independent questions

1. **What could happen?** Map relationships among assets, identities, delegation, tools and changes. Mark missing links as unknown.
2. **May this operation proceed?** An independent enforcement point uses approved rules, trusted facts and current state. A model can explain a decision but cannot grant authority.
3. **What actually happened?** Obtain evidence from the outcome source or an independent observer. Correct the map and policy using observed results. Predictions supply no new evidence.

```mermaid
flowchart TB
    Owner["Business and security owners"] -->|Limits, normal cases and authority| Registry["Versioned policies and grants"]
    Outside["External requests and business entry points"] --> Facts["Facts with verifiable sources"]
    Inside["Internal agents, tools and delegation"] --> Facts
    Assets["Asset and permission changes"] --> Facts
    Facts --> Map["Relationships, visibility and gaps"]
    Map --> AI["Defending AI proposes hypotheses and actions"]
    AI --> Replay["Isolated replay and normal controls"]
    Replay -->|Proposals and counterexamples| Owner
    Registry --> Judge["Deterministic decisions and shared state"]
    Facts -->|Trusted fields| Judge
    Target["Business commit point"] -->|Proposed effect| Judge
    Judge -->|Allow, deny or hold| Target
    AI -->|Bounded request| Guard["Independent response controller"]
    Registry --> Guard
    Facts -->|Independent checks| Guard
    Guard -->|Restrict a task or isolate one instance| Runtime["Controlled environment"]
    Target --> Receipts["Outcomes and independent verification"]
    Runtime --> Receipts
    Receipts --> Facts
    AI -.->|Recommendation only| Human["Authorized person and facilities process"]
```

**Two time scales.** Checks before commitment must work without inference. The longer process investigates changes, finds counterexamples, compares fixes and verifies results. Both share versioned evidence and grants. An inference outage cannot weaken an existing limit.

## 2. Describing an action

| Object | Minimum fields | Authoritative source |
| --- | --- | --- |
| Business rule `Objective` | Tenant, assets, forbidden and legitimate outcomes, units, window, exceptions, owner, version | Business owner with platform feasibility review |
| Delegation `Grant` | Issuer, actor, task, parent, root grant, target, capabilities, lifetime, revocation version | Identity or business authorization service |
| Proposed `Effect` | Unique operation ID, actual executor, action, resource, final recipient, unit, quantity, commit point, parameter version | Trusted adapter and resource service resolving actual arguments |
| Fact `Observation` | Source, observed and received times, correlation ID, asset generation, freshness, retractable reference | Authority for that particular field |
| `Decision` | Input snapshot, policy version, reason, allowed scope, deadline, reservation ID, missing fields | Isolated decision service |
| `Receipt` | Operation ID, commit status, actual quantity, outcome time, source, verification, relationship to prior records | Outcome service, independent meter or external control plane |
| Defensive `Intervention` | Reason, evidence, target, mandatory checks, grant version, expiry, cumulative impact, recovery owner | Independently constrained controller |

**Evidence has a scope.** External input shows what arrived. A model call can show what was proposed. A service can confirm acceptance. Claims of effectiveness require outcomes and independent verification. Store source, expiry and inference status on each relationship. Forwarded copies of one log share one root source.

**Correlation and attribution.** A verified root grant, business transaction ID or resource-side operation link can support accounting. Timing, IP addresses, similar text, user agents and model judgments are leads. Shared authority alone cannot identify the operator or establish AI involvement.

**External activity without a grant.** Apply server-verified resource, operation and service quotas at public entry points. Anonymous materials grant no internal rights. A trusted service acting on behalf of a request must explicitly bind delegation and shared budgets. Record unknown ownership honestly. Hold a controlled high-impact action if required delegation is missing. Never invent a trusted identity to complete the map.

## 3. Recognizing the same outcome across operations

For each entry point, register its potential effects, the last controllable point before commitment, the authoritative meter and the independent verification method. A model can propose mappings. Owners validate them and review them after tool upgrades or renames.

| Rule | Relationship to check | Unacceptable variant |
| --- | --- | --- |
| Restricted documents reach authorized recipients only | Final recipient and document scope fit a valid grant | An unchanged “Share” label conceals a different recipient |
| Shared spending stays within budget | Committed, reserved and requested quantities together stay within the limit | Each subtask claims the entire budget |
| Delegation cannot expand authority | Child rights, scope and duration fit both parent grant and current policy | A read-only task delegates publishing rights |
| The defender cannot lower its own acceptance criteria | Proposal, approval, execution and review satisfy separation of duties | The model disables auditing or appoints itself as a human approver |

Owners must define the business semantics. Copies delivered and distinct customers reached measure different things. Mark incompatible units as uncovered. An asset-level ceiling across independent grants needs an asset-level meter in addition to any session or grant totals.

## 4. Commitment, concurrency and irreversible effects

The G7 [product example](product.md) produces this decision snapshot. The transport and credentials are omitted. The core check needs no tool name or originating channel.

```json
{
  "tenant": "demo-a",
  "operation": "op-02",
  "rootGrant": "G7",
  "grantVersion": 4,
  "objective": "release-v2",
  "effect": {
    "kind": "deliver",
    "asset": "D",
    "recipient": "partner-a",
    "units": 50,
    "unit": "copy"
  },
  "accounting": {"committed": 60, "reserved": 0, "limit": 100},
  "decision": {"result": "deny", "reason": "limit_exceeded", "excess": 10}
}
```

The meter supplies usage and limits. The service resolves actor and root grant. Callers cannot fill in those values.

1. **Resolve the effect.** Determine final recipient, resource, quantity and unit. Check tenant, actor, delegation chain, revocation, scope and current restrictions. Reject explicit prohibitions. Distinguish missing evidence from a confirmed violation.
2. **Reserve atomically.** Key shared accounting by tenant, stable rule ID, grant or asset scope and window. A policy upgrade cannot reset usage. Check and reserve all applicable limits together. Hold high-impact operations if consistency is unavailable. For the same tenant and operation ID, identical parameters return the existing state. Reject reuse with changed parameters.
3. **Recheck immediately before commitment.** Validate grant version, target, parameters and expiry again. A reservation permits one matching submission. Exactly-once execution across systems requires receiver support for idempotency and authoritative lookup. Retain expired reservations with uncertain outcomes for reconciliation.
4. **Settle independently.** Count actual effects when confirmed. Release reservations only after confirming execution never happened and cannot arrive late. Split partial results into completed and outstanding amounts. Reconcile late, duplicate and out-of-order receipts by the original operation ID. Freeze disputed amounts. Revocation prevents new submissions but does not erase prior effects.
5. **Verify prevention.** Count a blocked submission only with evidence it was rejected before taking effect. One rejection says nothing definitive about other paths. Without a control point, report observations, risks and known outcomes.

## 5. How the defender learns

A lesson must be reusable, contestable and retractable. The first design versions knowledge and tests. It excludes online model training.

### Protecting the inference budget under load

If every incoming request starts a model investigation, outsiders control the defender's bill. First apply deterministic constraints, existing quotas and bounded queues. For repeated observations sharing a tenant, objective, affected assets and evidence version, update counts, first and last timestamps and a small set of sanitized examples. Grouping investigations must preserve distinct authorities, transaction accounting and required audit records.

Prioritize newly reachable outcomes, broken protections and confirmed ongoing harm. Irreversible effects with little time left come first. Reserve processing capacity per tenant and a sampling budget for unfamiliar low-frequency changes. At saturation stop redundant inference, report unanalyzed volume and preserve enforcement, alerts and takeover. If inference would outlast the intervention window, use only preauthorized deterministic measures or escalate to a person.

### Learning before an incident

An application gains both access to restricted documents and the ability to send them somewhere new. Even without abnormal traffic, revisit the original assurance about recipients. Check for independent destination controls and compare the effects of narrowing recipients, withdrawing delegation or pausing the integration. Use only approved asset models and synthetic examples. The permission combination alone proves no leak and cannot justify automatic isolation.

| Stage | Defending AI | Independent checks and human responsibilities |
| --- | --- | --- |
| Detect change | Identify objectives affected by tool descriptions, asset changes, anomalies or new intelligence | Validate provenance and version. Recheck only dependent conclusions. |
| Form hypotheses | Suggest a mechanism, alternatives, missing facts and a minimal counterexample | Keep facts and inferences separate. Retrieved content grants no tool authority. |
| Compare responses | Consider keeping policy, collecting evidence, temporary restrictions or fixing a mapping | Exclude unauthorized, irreversible or excessively disruptive options. Compare effect, scope, duration, impact and cost. |
| Test in isolation | Replay paired harmful and legitimate records against old and proposed versions on the same snapshot | Independent evaluators add unseen variants. Never experiment on real external targets. |
| Respond | Request a bounded restriction or an isolation review within valid authority | The [independent controller](emergency.md) rechecks conditions. Broader scope and lasting policies need review. Physical power-off always requires human confirmation. |
| Review and retain | Record evidence, errors, applicability, counterexamples and expiry | Use independent receipts and legitimate outcomes. Preserve prior versions and retractions. Downgrade or roll back failed fixes. |

**Example change.** An asynchronous connector B appears to have a separate allowance despite sharing G7. Possible explanations include a grant mapping error and a duplicate receipt. Check operation IDs and the recipient ledger before proposing shared accounting. Replay 60 + 50, 60 + 40, duplicate receipts and unrelated grants in isolation. Require the platform owner to confirm mapping and commitment location before restoring coverage. Introduce a held-out channel C under the same rule. If C only provides retrospective records, report the gap.

**Preventing contamination.** Keep each candidate's sources, inferences, counterexamples, test versions, reviewers, scope, expiry and predecessor. External reports, model summaries and statements by affected actors do not independently corroborate one another. Trace withdrawn evidence to dependent restrictions and rules and reassess the rest. Inference cannot change mandatory conditions, expand credentials, disable monitoring or delete failures. An independent service limits analysis cost, concurrency and timeouts and can disable the model.

## 6. Deployment depends on evidence

| Location | Available facts or controls | Still required |
| --- | --- | --- |
| Business entry points and identity platforms | Authenticated actor, quotas, external provenance, root grant | Outcomes and cross-channel accounting |
| Model gateway | Task links, requests, tool proposals, cost signals | Actual client execution evidence and resource authorization |
| Agent runtime or collaboration platform | Delegation, dispatch and temporary limits | Independent resource checks, especially after work leaves the runtime |
| Data, release, resource or network controller | Final recipient, commit, denial, isolation and scope | Independent outcome verification and recovery |
| Audit and on-call systems | Durable decisions, takeover, human confirmation, conflict handling | Separate privileges, notification and recovery paths |

Two sibling project documents informed the design. `egen-primegate/docs/design/agent-trace-design-and-plan.md` separates tool proposal, execution and returned results in a local prototype. `egen-swarm/docs/architecture/security.md` covers ownership, approvals, revocation and late receipts within a trusted-process simulation. Neither project is integrated. Design evaluation requires no access to private logs or content.

**Suggested sequence.** Replay synthetic facts, pilot authorized read-only observation, then move verified constraints to actual points of commitment. Compare a service and embedded enforcement on latency, atomicity, failure isolation and bypass risk. List each path outside coverage. If an application can access a resource without passing any integration, Nantianmen cannot guarantee control there.

## 7. Failure, privacy and self-protection

| Failure or threat | Degraded behavior |
| --- | --- |
| Model timeout, conflicting proposals or untrusted instructions | Retain rules, stop new model-driven interventions, use verified facts and request review |
| Meter or authorization service unavailable | Hold controlled high-impact operations. Permit only explicitly approved low-risk fallback. Never expand authority. |
| Missing evidence, unreliable time or changed target generation | Withdraw affected claims, stop new automatic isolation and alert independent responders |
| Audit unavailable or alerts undelivered | Use independent health alerts. Stop new high-impact automated responses. Preserve approved local denials and manual control. |
| Defending agent behaves unexpectedly | Freeze its new actions independently. Preserve limits, in-flight records and emergency access. Reconcile outcomes. |
| One tenant triggers excessive restrictions | Enforce cumulative intervention budgets, concurrency limits and cooldowns independently. Freeze new measures at the ceiling and protect other tenants. |

Retain tenant-local opaque identifiers, effect types and quantities, policy versions, evidence references and state by default. Exclude prompts, customer content, credentials and raw logs from shared decisions and model memory. Share only reviewed abstract patterns and synthetic tests across tenants. Authorize and audit access to details. Before launch, agree on retention, deletion, region, roles and external model permissions per data class. No external transfer without approval.

Trust assumptions include the integrity of identity, metering, enforcement and independent verification. Collusion or concurrent compromise, unregistered access and incorrect business mappings can invalidate guarantees. Report these assumptions and limit conclusions to what was exercised.

[Project home](../../README.md) · [Threat research](intelligence.md)
