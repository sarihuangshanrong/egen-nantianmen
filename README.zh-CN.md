# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档目录](docs/README.md) · [开发路线图](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门**探索如何防范外部 AI 智能体攻击与内部智能体越权。人划定业务底线，明确哪些结果必须阻止、哪些工作必须继续。工具和权限变化时，防守 AI 负责发现保护缺口。

**当前阶段** · 研究与离线验证，尚无可部署的防护服务。

## 运行样例

准备好 Git 和 Node.js 22，无需安装依赖或配置 API 密钥。

```sh
git clone https://github.com/sarihuangshanrong/egen-nantianmen.git
cd egen-nantianmen
node --test examples/contract.test.mjs
```

预期 **12 组测试全部通过**。第一组验证共享额度。一份授权最多可交付 100 份资料，原通道已交付 60 份，受委托的子任务就只剩 40 份。更换工具不会重置额度。

[离线样例](examples/contract.test.mjs)只在内存中处理合成数据，不调用模型，也不会操作真实系统。

## 下一步

[下一个里程碑](ROADMAP.zh-CN.md)是开发离线回放工具，解释每次决策并标出缺失的证据。发现规则可能误伤正常工作或漏掉风险？欢迎[贡献一个合成样例](CONTRIBUTING.md#中文贡献指南)。
