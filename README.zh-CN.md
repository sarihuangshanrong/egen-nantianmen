# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档](docs/README.md) · [开发路线](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门是面向 AI 智能体的分布式安全哨兵项目。** 业务继续走原有路径。每个哨兵从本地审计副本追踪身份、工具与委托，发现单步都获准、最终交付却偏离工单的任务。

## 系统架构

![两个哨兵独立监测，单向传递委托摘要，辅助信号与本地判定分开。](docs/assets/sentinels.zh-CN.drawio.svg)

运行时或审计导出端须保留任务和委托编号。无需中心服务或模型密钥。当前已验证单机持续监测及本机双进程演练，跨主机通信尚未开放。[哨兵协作与信任边界](docs/zh-CN/sentinels.md) · [单机设计](docs/zh-CN/design.md)

## 演练双哨兵协作

使用 Node.js 22.15 或更高版本。

```sh
node scripts/sentinels.mjs
```

交付端起初只能看到三条不完整的任务。两份摘要帮助区分匹配、接收方偏离和证据不足。发起端退出后，交付端仍可依据本地补录独立告警。

## 复核一次跨身份交付

```sh
node scripts/agent.mjs --tasks --state "$HOME/.nantianmen-tasks" --port 18761
```

打开[本机控制台](http://127.0.0.1:18761/)。三组样例的上游记录均为许可，任务约束都要求交给财务。

| 任务 | 观察到的证据 | 结论 |
| --- | --- | --- |
| `close-401` | 两次委托，接收方为 `finance` | 符合已核对的约束 |
| `close-402` | 同样的委托，接收方为 `partner-b` | 需要复核，不能据此推断恶意 |
| `close-403` | 缺少委托事件 `02` | 证据不足，等待补齐 |

启动监测后，在另一个终端运行本机模拟收件进程。可在控制台核对待确认数量与本机回执。

```sh
node scripts/inbox.mjs --state "$HOME/.nantianmen-tasks"
```

当前为单机合成验证。支持增量读取、迟到证据复核与独立的操作量基线。未验证真实来源身份、实际交付、模型增益或生产告警送达。

[两路审计接入检查](docs/zh-CN/monitor.md#接入前核对两路审计) · [审计接入与运行手册](docs/zh-CN/monitor.md) · [验收计划](ROADMAP.zh-CN.md#持续推进计划) · [离线回放实验室](docs/zh-CN/observer.md)
