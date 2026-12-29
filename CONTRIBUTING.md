# Contributing to Egen Nantianmen

[中文贡献指南](#中文贡献指南)

We welcome issues and pull requests in English or Chinese. See the [roadmap](ROADMAP.md) for the current goal. Report suspected vulnerabilities through the [security policy](SECURITY.md).

## Propose a change

- **Example** · Pair a forbidden outcome with a legitimate task. Change one fact and state what evidence should change the decision. Use fictional data.
- **Documentation** · Start with the [documentation index](docs/README.md). Keep English and Chinese pages linked to each other. Preserve requirement, incident and test IDs. Flag translation help in your pull request if needed.
- **Interface** · Follow the [console and administration guide](docs/en/interface.md). Reuse the shared theme and check both languages, keyboard navigation and reduced motion.
- **Implementation** · Cite the relevant requirement and expected behavior. Add a regression test and explain what it cannot establish. Keep examples offline and independent of live credentials.

## Before opening a pull request

Use Node.js 22 from the repository root. No dependency installation is needed.

```sh
node --test
node scripts/check-docs.mjs
```

Describe the change, evidence, tests run and any remaining gaps. Keep proposals separate from measured results. When marking a milestone complete, link to reproducible evidence. Please keep both language versions aligned before merging.

## 中文贡献指南

欢迎使用中文或英文提交 Issue 和拉取请求。当前开发目标见[路线图](ROADMAP.zh-CN.md)。疑似漏洞请按[安全政策](SECURITY.md#中文安全政策)私密报告。

### 如何提出改动

- **补充样例** · 为禁止结果配一条相似的正常任务。只改变一个事实，说明什么证据应该改变判断。使用虚构数据。
- **完善文档** · 从[文档目录](docs/README.md)找到对应页面。保留双语互链和需求、事件、测试编号。如需翻译协助，请在拉取请求中注明。
- **界面设计** · 遵循[控制台与管理台设计规范](docs/zh-CN/interface.md)，复用共享主题，检查中英文、键盘操作和减少动效设置。
- **修改实现** · 说明关联需求和预期行为，补充回归测试，写明其验证边界。离线样例不接入真实系统或真实凭据。

### 提交拉取请求前

在仓库根目录使用 Node.js 22 执行以下命令，无需安装依赖。

```sh
node --test
node scripts/check-docs.mjs
```

说明改动、依据、已运行的检查和未解决的问题。区分提案与实测结果。将里程碑标为完成时，请附上可复核的证据。合并前同步中英文内容。
