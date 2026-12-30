# 旁路 Agent · 接入与运行

[English](../en/monitor.md) · **简体中文** · [文档目录](../README.md)

**接入责任**　平台团队从现有审计管道异步复制已批准字段，安全团队运行独立 Agent，业务负责人核查告警。采集失败不能反压业务调用。将副本以只读方式挂载给独立账号，状态放在独立可写目录。无需业务系统调用南天门。上游系统保留所有授权与处置权。

## 运行

第一条命令读取现有数据后退出。第二条每秒从指定文件读取最多 64 KiB。两条命令均使用[同一合成输入](../../examples/audit.ndjson)，分别存储状态。运行长驻命令前确认端口空闲。按 Ctrl+C 停止。

```sh
node scripts/agent.mjs --demo --state "$HOME/.nantianmen-demo" --once
node scripts/agent.mjs --input examples/audit.ndjson --state "$HOME/.nantianmen-file" --port 18761
```

生产接入前先取得数据授权。在预演中将 `--input` 改成脱敏审计副本路径，换用新的专属 `--state` 目录。每个目录只运行一个读取进程。省略 `--port` 不启动 HTTP。指定端口后，仅监听 `127.0.0.1`，首页每两秒刷新。`/healthz` 只表示进程可响应，`/api/status` 返回来源、最近 100 组告警和 50 组近期基线。没有登录鉴权，共享主机请禁用 HTTP，不要把端口转发给其他人。

## 接入前核对两路审计

[离线适配器](../../src/normalize.mjs)接受两份已脱敏、封存的 NDJSON 文件。它演示字段契约，未接入任何厂商系统。只用前两个参数做检查。加 `--out` 写入新文件，目标已存在时不会覆盖。下面的命令创建独立临时目录后将结果送入真实的本地分析与收件流程。

```sh
trial=$(mktemp -d)
node scripts/normalize.mjs --runtime examples/runtime.ndjson --audit examples/tool-audit.ndjson --out "$trial/tasks.ndjson"
node scripts/agent.mjs --input "$trial/tasks.ndjson" --intents examples/intents.json --state "$trial/state" --once
node scripts/inbox.mjs --state "$trial/state" --once
```

| 证据来源 | 必须提供 |
| --- | --- |
| [运行时导出](../../examples/runtime.ndjson) | `tenant`、`call`、`actor`、`tool`、`action`、`task`、`id`。非读取事件须有 `parent`。 |
| [工具审计](../../examples/tool-audit.ndjson) | 同一组前五个字段，加 `at`、`artifact`、`result=allowed`。交付事件须有 `recipient`。 |
| 两路共同约束 | 委托事件都须有 `to`。同租户的 `call` 必须在快照中唯一标识一次调用，`id` 在租户与任务内唯一。共同字段须一致。 |

沿用 v2 的字段限制。每份快照最大 8 MiB，每行最多 4096 字节。要求换行结束，未知字段或坏行使整批失败。退出码 1 表示输入或输出错误，2 表示无可用配对，0 表示至少有一条输出候选，仍需核对 `gaps`。同一条记录重复导出仅计一次。编号冲突、委托对象不同或单边缺记录时排除相关调用，不按时间猜测。摘要的 `examples` 最多列出 10 个缺口的原始行号，从 1 开始。

本例两路各 11 条，配对输出 11 条，但双方第 10 行引用的父事件都缺失。保留子事件，分析器输出证据不足。父编号字段本身缺失时无法建立关联，须修正导出。被排除的调用不会进入下游分母，验收时同时保留适配摘要与监测结果。跨批次冲突未对账，修正快照后用新目录重放。

**信任边界**　`sourceAuthenticated=false` 表示没有验证来源身份。工单、运行时和工具侧应由不同的受控导出路径提供。若工具侧单独误报接收方，字段仍可一致。生产前须用独立交付回执抽查。不得将配对率报告成真实监测覆盖率。

## 任务链输入

`--tasks` 使用仓库内的合成任务。接入自备副本时，通过 `--intents` 单独传入工单快照，不能让事件自己声明预期值。更换快照须在新状态目录完整重放。事件格式、父子约束、修订和故障处理详见[系统设计](design.md)。

```sh
node scripts/agent.mjs --tasks --state "$HOME/.nantianmen-tasks" --once
node scripts/agent.mjs --input examples/tasks.ndjson --intents examples/intents.json --state "$HOME/.nantianmen-copy" --once
```

## 计量输入契约 v1

每行一条 UTF-8 JSON，换行结束，每条最多 4096 字节。使用普通追加文件。以下示例是上游已执行的操作。

```json
{"v":1,"id":"audit-0019","at":"2026-01-02T09:01:54.000Z","tenant":"north","agent":"support-bot","operation":"crm.export","result":"success","records":216}
```

- `at` 是带毫秒的 UTC 事件时间。使用去标识化的租户、工作负载、操作和事件编号，字符限定为英文字母、数字、点、下划线、冒号和短横线，首字符为字母或数字，最长 96 字符。
- `result` 是上游报告的 `success` 或 `denied`，`records` 是非负安全整数。同一操作须使用相同计量单位。不要传入用户内容、提示词、令牌或请求正文。未知字段、非法行和同租户同编号内容冲突均计为无效，不输出原文。相同事件重投只计重复。
- 以接收顺序更新每个租户、工作负载、操作的最近 21 个成功样本。至少有 5 个样本后，当本次记录数达到历史中位值的 3 倍且增加至少 20 条时，发出 `volume_spike`。拒绝事件发出 `upstream_denial`。两种事件都不参与学习。冷启动可能受异常样本影响，当前没有季节性、乱序校正或自动调参。

## 告警和处置

标准输出每行一个 JSON。每个范围、规则和 UTC 五分钟固定窗口仅在首次命中时输出 `type=alert`。用租户和 `id` 追溯首条证据，`lastId` 与 `hits` 可在状态快照复核。先检查工单、身份和接收方，再由现有值班流程决定是否处置。南天门不会触发网络或设备动作。

`type=source` 在启动、健康状态变化、无效计数或轮转次数变化时输出。超过五分钟没有近期事件为 `stale`，未来超过一分钟为 `clock_skew`，无法读取时为 `unavailable`，首次收到有效事件前为 `waiting`。静默不等于安全，来源失败应查上游写入、权限和积压。需要独立监控进程退出。

## 本机投递演练

先启动 Agent，再用另一个终端运行收件进程。两个进程使用同一个专属状态目录。只运行一个收件进程，无需网络或外部账户。

```sh
node scripts/inbox.mjs --state "$HOME/.nantianmen-tasks"
```

在全新状态目录运行任务样例。收件进程启动前有两条待确认，启动后应变为本机确认两条、待确认零条。首次符合工单不发通知。需要复核、证据不足、后续修订及每个计量告警组的首次命中进入队列。监测进程的来源健康事件仍只写标准输出和状态接口。

- [投递队列](../../src/delivery.mjs)与游标一起提交。每秒尝试最多 32 条到期记录，按 1、2、4 秒递增退避，最长 60 秒。加 `--once` 仅尝试一批。未收到匹配编号和版本的回执时，记录仍为待确认。
- 收件端在 `inbox.sqlite` 保存每个编号的最新版本。计量告警按租户和首事件编号，任务按租户、任务与交付编号区分。同版重试不重复写入，旧版迟到计入 `superseded`。本机确认数按通知版本累计，不能当作独立事件数量或人工已读人数。
- 在 `/api/status` 查看 `delivery`。最长等待从入队时刻计算。超过 15 秒没有新轮询标记为过期。进程退出后由外部监督程序负责重启。启用队列前的结果标为 `legacy`，不推断送达，也不自动补发。停止两个进程后再备份或清理同一状态目录。
- [故障测试](../../test/delivery.test.mjs)覆盖异常退出、事务回滚、回执丢失、错配和新旧版本乱序。本机回执只说明收件库已提交。没有企业发送通道、整机容灾或收件库丢失后的自动对账。长时间积压会占用磁盘，须限制试验范围。

## 故障边界

SQLite 将游标、去重、基线和告警一起提交，重启复用原目录。半行等待补齐。文件标识变化或发现缩短会从头读，旧文件未读尾部、快速截断后重新增长可能丢失。标准输出仍可能漏发，需另行运行收件进程完成本地确认。数据库会保留标识与历史，尚无自动清理或磁盘上限。试验须限制时长、监控磁盘、按组织政策清理状态及输出。Node.js 22 可能在标准错误显示 SQLite 实验性提示。

[采集测试](../../test/monitor.test.mjs) · [进程测试](../../test/agent.test.mjs) · [后续计划](../../ROADMAP.zh-CN.md)
