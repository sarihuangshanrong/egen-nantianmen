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

## 故障边界

SQLite 将游标、去重、基线和告警一起提交，重启复用原目录。半行等待补齐。文件标识变化或发现缩短会从头读，旧文件未读尾部、快速截断后重新增长可能丢失。标准输出没有送达确认，提交后进程退出可能漏发。数据库会保留标识与历史，尚无自动清理或磁盘上限。试验须限制时长、监控磁盘、按组织政策清理状态及输出。Node.js 22 可能在标准错误显示 SQLite 实验性提示。

[采集测试](../../test/monitor.test.mjs) · [进程测试](../../test/agent.test.mjs) · [后续计划](../../ROADMAP.zh-CN.md)
