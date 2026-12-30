# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档目录](docs/README.md) · [开发路线图](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门**是防范外部攻击与内部 AI 智能体越权的开源项目。同一项任务即使更换工具、切换通道或委托给其他智能体，也应遵守同一条业务底线。

**当前可用**　通过双语离线 Observer 控制台复核合成请求与回执。回放支持同一台机器的多个进程共享账本。尚未接入真实流量。

## 目标架构

![Agent 将环境变化报告给 Core，Console 提供人工审批。内外部请求经 Gateway 向 Core 核验后才能访问业务资源。](docs/assets/architecture.zh-CN.drawio.svg)

在规划的私有化部署中，**Gateway** 在提交前向 **Core** 核验权限和额度。**Agent** 采集运行证据与业务回执。防守 AI 提出的策略先做隔离回放，再由负责人通过 **Console** 审批。

[系统设计](docs/zh-CN/design.md) · [观察、守护与自主防御三种模式](ROADMAP.zh-CN.md#部署模式)

## 本地体验

在仓库根目录使用 Node.js 22.15 或更高版本运行，无需安装依赖或配置 API 密钥。

```sh
node scripts/console.mjs
```

打开命令输出的本地文件链接。选择第 03 条事件，查看申请 50 份时为什么只剩 40 份可用。可切换四组合成样例，查看原始事件或导出报告。

打开「情报复核」，查看通报更正后哪些结论失去依据，并比较三个合成时间窗口的拒绝比例。

[Observer 使用指南](docs/zh-CN/observer.md) · [回放自己的合成记录](docs/zh-CN/replay.md) · [复核候选修正](docs/zh-CN/evaluation.md#复核候选修正) · [运行测试](CONTRIBUTING.md#中文贡献指南)
