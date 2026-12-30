# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档](docs/README.md) · [开发路线](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门是面向企业安全团队的旁路监测 Agent。** 它持续读取现有系统输出的审计副本，按租户、工作负载和操作学习行为基线，向值班人员报告异常和证据缺口。

业务服务沿用原有调用链。南天门不转发请求、不参与授权、不阻断操作。监测中断时，业务继续运行，监测覆盖可能出现缺口。

## 工作方式

```mermaid
flowchart LR
  subgraph business["企业现有业务"]
    A["外部入口 / 内部 Agent"] --> B["业务服务"] --> C["工具 / 数据资源"]
  end
  B -.异步审计副本.-> D["只读 NDJSON"]
  subgraph monitor["南天门 · 独立进程"]
    D --> E["增量采集与去重"] --> F["行为基线与异常分析"] --> G["分组告警"]
    E --> H["来源健康"]
  end
  G --> I["本机控制台 / JSON 输出"]
  H --> I
```

## 启动监测

使用 Node.js 22.15 或更高版本，无需模型密钥。以下命令只读取仓库内的合成审计副本。

```sh
node scripts/agent.mjs --demo --state "$HOME/.nantianmen-demo" --port 18761
```

打开 [本机控制台](http://127.0.0.1:18761/)，选择「操作数据量突增」。在 `audit-0019` 中，客服 Agent 一次导出 216 条记录，历史中位值为 24 条。值班人员可通过事件编号复核用途与接收方。异常本身不能证明数据泄露。

**当前阶段**　单机工程验证。支持持续读文件、断点恢复、滑动中位值、上游拒绝告警和数据源健康检查。尚未部署企业日志适配器、可靠告警投递、多用户权限或模型分析。

[审计接入与运行手册](docs/zh-CN/monitor.md) · [验收计划](ROADMAP.zh-CN.md#持续推进计划) · [离线回放实验室](docs/zh-CN/observer.md)
