# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档](docs/README.md) · [开发路线](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门是面向企业的旁路监测 Agent。** 当任务从人交给智能体、再跨工具委托给其他身份时，每一步都可能获准，整条任务却偏离了工单。南天门将独立的任务约束与审计记录逐步核对，给值班人员可复查的证据。

## 系统架构

![业务调用与监测独立，工单和审计分别输入，在本地提交证据和结论。](docs/assets/monitor.zh-CN.drawio.svg)

业务服务不调用南天门。运行时或审计导出端须保留任务与委托编号，监测进程只读副本。已实现本机收件确认，虚线框内的企业告警平台尚未接通。[系统设计与故障边界](docs/zh-CN/design.md) · [任务链判定图](docs/assets/task-evidence.zh-CN.drawio.svg)

## 复核一次跨身份交付

使用 Node.js 22.15 或更高版本，无需模型密钥。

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
