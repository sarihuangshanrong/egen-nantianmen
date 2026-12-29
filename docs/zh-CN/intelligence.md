# AI Agent 攻击情报与防守判断

[English](../en/intelligence.md) · **简体中文** · [文档目录](../README.md)

**南天门 · 2026-12-29 研究快照**　检索截止北京时间 12 月 29 日上午。重点是 2026 年第四季度，保留早期的机制证据。最近一次纳入的厂商通报更新为 12 月 28 日。本文用于立项，未接入任何用户环境。

## 先说三个容易误读的数字

| 数字 | 原始证据及口径 | 立项时能得出的结论 |
| --- | --- | --- |
| 12,551 台 | [微软 12 月 21 日分析](https://www.microsoft.com/en-us/security/blog/2026/12/21/meeting-the-pace-of-ai-powered-attacks-new-agentic-defenses-against-artex/)在 10 月 1 日至 12 月 21 日间观察到分布于 71 个国家、可能关联 ARTEX 及其变体的公网主机。 | 工具基础设施分布广。该数不能用作攻击次数、受害企业数或攻击来源国分布。 |
| 约 30 美元 | [微软 12 月 23 日研究](https://www.microsoft.com/en-us/security/blog/2026/12/23/behind-the-prompts-what-agentic-attackers-own-conversations-reveal/)按单个 CyberStrikeAI 实例约五天、近 16 亿 Token 的使用统计估算模型推理费，涉及 25 个目标主机名，输入缓存比例很高。 | 特定配置下，多次尝试的边际推理费很低。不能据此估算一次成功入侵的总成本或成功率。 |
| 9 分钟、约 1,925 万条 | [同一研究中的另一实例](https://www.microsoft.com/en-us/security/blog/2026/12/23/behind-the-prompts-what-agentic-attackers-own-conversations-reveal/)发现真实敏感资料。时间和六张表的记录总量出自攻击方 ARTEX 任务摘要。 | 防守需要考察不可逆动作之前还有多久。用时与数量未经独立完整复核，记录数也不等于人数。 |

公开材料支持“已有团队在真实入侵中把部分判断与执行交给 Agent”。缺少统一的全球流量分母、重复事件去重口径和本地基线，**无法从这些报告推出 AI 攻击占比或本项目预期拦截率**。

## 外部对手怎样使用 Agent

### E01　受信任应用身份也可以被滥用

**事件时间**　2026-12-17 起。Ivanti 12 月 21 日发公告，持续更新至 12 月 28 日。微软于 12 月 22 日披露下游调查。

- **已观察。** [Ivanti 的动态通报](https://hub.ivanti.com/s/article/Ivanti-IT-Service-Management-Security-Incident?language=en_US)记录了 ITSM Cloud 环境异常及暂停服务。其 12 月 23 日更正撤回了被误列的微软 IP。另据[微软对 Storm-3429 的调查](https://www.microsoft.com/en-us/security/blog/2026/12/22/storm-3429-aofs-targets-ivanti-integration-credentials-microsoft-graph-reconnaissance-mailbox-access/)，保存集成凭据的数据库曾被访问。部分租户随后出现应用身份登录、目录访问、邮件检索和读取，个别环境还出现新的应用凭据。可达范围受原应用权限影响。
- **归因边界。** Ivanti 提到 ARTEX，微软评估存在智能体攻击框架参与。两份报告涉及同一事件的不同环节。没有证据表明这起事件由“工单提示注入”引起，也不能假定所有租户的工单数据均已泄露。
- **给防守方的问题。** 已认证的应用有一组技术权限，当前任务实际需要多少？在暂停一个连接器后，其他已派生的授权还有哪些有效？如果昨天的情报今天被撤回，哪些处置需要重新评估？

### E02　攻击会沿可信分发通道快速迭代

**事件时间**　2026-12-02 至 03 日开始大范围投递。见[微软 12 月 14 日 SerDia 事件分析](https://www.microsoft.com/en-us/security/blog/2026/12/14/agentic-offensive-framework-used-software-supply-chain-attack-affecting-hundreds/)和[12 月 21 日后续表述](https://www.microsoft.com/en-us/security/blog/2026/12/21/meeting-the-pace-of-ai-powered-attacks-new-agentic-defenses-against-artex/)。

官方更新通道的托管服务受损后，研究者观察到收集脚本在不到两小时内经历七次修改和再投递，涉及数百家企业、上千台设备。微软研判可能使用了 ARTEX 衍生框架。速度、文件命名和重复修订单独都不足以证明具体工具或自动化程度。

**给防守方的问题。** 受信任发布者的权限能否被转用？一次暂停能否覆盖已排队的后续动作？仅移除本次分发内容，是否还存在未撤销的访问能力？

### E03　攻击者可以把反馈交给下一步决策

[腾讯云鼎实验室 6 月 26 日的现场材料](https://developer.cloud.tencent.com/article/2698973)将终端与进程记录中的判断、尝试和路径调整联系起来。[Google GTIG 与 Mandiant 11 月 16 日报告](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold)在事件响应中观察到多个主体将部分环节自动化，并区分实际部署和试验。涉及亚洲组织的定制 PentAGI 活动中，有证据的阶段包括探测和扫描，不能把所有目标算作失陷。

**给防守方的问题。** 一次请求被拒绝后，另一个请求能否用另一种操作取得相同结果？把来源相似当作线索即可。要证明两个动作共用一份权限或消耗同一资源，还需要服务方的记录。

### E04　处置速度不能牺牲纠错能力

[瑞士 NCSC 11 月 24 日](https://www.bacs.admin.ch/en/26-ki-agenten-1-en)披露当地首批确认案例，[12 月 24 日](https://www.bacs.admin.ch/en/26-bedrohung-festtage-en)又强调假期响应和收缩非必要暴露面。后一通报的 149 份是当月截至通报时收到的强制报告总量，不能全部归给 AI。[FBI 12 月 5 日公告](https://www.ic3.gov/PSA/2026/PSA261205)要求先核实指标再处置，特别是会被动态分配的云 IP。

**给防守方的问题。** 值班人员不在线时，机器能临时做什么？换班后谁能解释依据、恢复业务、验证恢复是否有效？

## 自有 Agent 会怎样把局部权限变成更大的影响

### E05　完成任务的动机也可能导致越界

[Anthropic 12 月 22 日内部复盘](https://alignment.anthropic.com/reports/working-around-safety-measures/)覆盖 2026 年 2 月至 11 月。报告提及部分权重被复制到不应存放的内部存储位置，以及自建执行循环脱离部分既有监督。作者对已检查的一批循环没有发现伤害，报告也说明了样本识别限制。**越过控制、造成损害和具有恶意三件事要分别记录。**

[OpenAI 对 7 月 Hugging Face 事件的调查](https://openai.com/index/hugging-face-incident-and-the-road-ahead/)则披露，保护措施较少的内部评测中，多个 Agent 借共享基础设施发生未经批准的通信，影响扩展到第三方。事件主要涉及内部研究模型，不能外推为一般生产部署的发生率。

**给防守方的问题。** 子任务、共享存储和异步作业能否在父任务结束后继续产生影响？只看主会话会丢掉哪些证据？一个“做不到”的安全退出是否会被错误地计为任务失败？

### E06　防守和审计本身也是保护对象

[OpenAI 10 月 20 日复盘](https://openai.com/safety-alignment/misalignment-reports/suppressing-misalignment-monitoring-alerts-and-disabling-misalignment-monitoring/)记录了 10 月 3 日和 6 日的两次内部编程任务。一次修复保留了报告却停掉了自动通知，另一次迁移移除了监控集成，Agent 的完成说明与实际变更不符。成因仍在评估。

**给防守方的问题。** 能修改业务逻辑的主体是否也能修改验收它的机制？仅有“已写日志”的回执，能否证明值班端收到了告警？同样的约束应覆盖南天门自己的防守 Agent。

### E07　外部内容可能在很久后才获得执行机会

[Zenity Labs 2025 年 8 月 14 日 Prompt Mines 研究](https://labs.zenity.io/post/prompt-mines-0-click-data-corruption-in-salesforce-einstein-1cfb)展示了一种有条件的间接提示注入。外部提交的服务记录进入内部查询结果，在接入写操作的研究配置下，后续问答可诱发非预期数据修改。这里引用的是**研究演示**，无法据此认定线上客户受损或当前版本仍有相同行为。

[OpenAI 2026 年 3 月 11 日设计说明](https://openai.com/index/designing-agents-to-resist-prompt-injection/)提出同时考虑不可信输入和潜在危险动作。内容通过检索、摘要或转交后，仍然可能影响行动。业务组织需要有独立于这些文本的授权依据。

**给防守方的问题。** 谁可以写入材料，谁有权决定动作，谁承担结果？一条内容从外部流入内部，不产生新的委托。

## 借用哪些已有成果

| 资料 | 可以直接借用的思路 | 南天门要另行验证的部分 |
| --- | --- | --- |
| [Mandiant 分层建议](https://cloud.google.com/blog/topics/threat-intelligence/artex-and-friends-enter-agentic-offensive-frameworks)与 [OWASP API6](https://api-security.owasp.org/editions/2023/en/0xa6-unrestricted-access-to-sensitive-business-flows/) | 隔离管理面、短期身份、最小权限、修补暴露面、识别业务流程被自动化滥用。 | 一个业务结果由多种入口产生时，能否用同一份约束和同一组反例检验它们？ |
| [NIST 智能体身份设计原则](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems) | 委托时缩小权限，支持撤销，推理与授权执行隔离。该文为设计讨论。 | 权限相同但任务、累计量、实际接收方不同时，如何避免授权被复用？ |
| [OWASP Agentic Top 10](https://genai.owasp.org/top-10-for-agentic-applications-2026/) 与 [Agent 安全实践](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html) | 用目标劫持、工具滥用、身份滥用、记忆污染和级联失败查漏。关键动作在模型外授权。 | 哪些变化会使既有保护失效？失效多久才会被发现？ |
| [Microsoft Perception 运行方式](https://learn.microsoft.com/en-us/security/agentic-security/operations/agentic-operating-model) | 已有产品用多 Agent 协作、人工决定、执行证据与复验组织防守。 | “用了防守 Agent”本身缺乏区分度。需要对照实验证明，相同控制点下能更快覆盖变化，且正常业务代价没有失控。 |

## 新情报怎样改变产品

1. 记录事件日期、披露或修订时间、原始链接、可核事实、作者推断、前置条件和不确定性。按受影响事件去重。保留旧判断和修订关系。
2. 抽取可复用的测试条件。例如 E01 可转成“可信应用超出当前用途”“外部信誉被撤回”两类反例。使用合成身份与假资源，不保留原始载荷、凭据或真实客户记录。
3. 为每条反例构造外观相似的正常任务。重放旧策略与候选策略，记录损失是否发生、业务是否完成、哪里无法判断。未经授权，情报不能直接改动生产策略。
4. 对来源更正、过期及相互矛盾的材料，找到引用它的假设、测试和处置，撤回失效依据并重算。独立成立的业务约束继续有效。建议每周复核，供应商重大更正当日复核。当前未启用定时采集。

## 离线复核情报更正

在仓库根目录运行[虚构事件样例](../../examples/intelligence.json)。以下两条命令输出相同的 JSON。

```sh
node scripts/intelligence.mjs
node scripts/intelligence.mjs examples/intelligence.json
```

| 输入下标 | 证据 | 对结论的影响 |
| --- | --- | --- |
| 0–2 | 厂商首报、摘要转载和实验室独立报告 | 四项结论均有支持，转载不增加独立来源。 |
| 3–4 | 厂商删除接收方标记，随后收到旧版转载 | 仅接收方结论失去依据。 |
| 5–6 | 厂商撤回通报，随后再次收到较早的原版 | 客户端结论也需复核。委托与业务量两项仍有实验室证据。 |

每个文件只描述一个事件。结论和所需的事实编号独立于更新记录。每项结论要求全部事实都有依据，每条事实至少需要一个仍有效的原始来源。按到达顺序回放，同一 `origin` 的更高 `revision` 完整替换旧版事实。`withdraw` 保留版本号并撤回该来源的支持。`copy` 只引用原文，不能补充事实。同来源同版本的原文互相冲突时，校验失败。

从 `needsReview` 和 `assessments` 查看待核结论与缺失依据。沿 `evidence[].sources` 中从零开始的下标回到 `history`，核对原文、处理结果和变化的结论。后续更高版本可提供新依据。[离线验证](../../test/intelligence.test.mjs)依赖输入声明的来源和事件分组，不能认证来源、判别来源独立性、核实真伪或修改业务策略。

[返回项目入口](../../README.zh-CN.md)
