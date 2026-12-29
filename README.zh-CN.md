# ![南天门 · Egen Nantianmen](docs/assets/banner.png)

[English](README.md) · **简体中文**

[文档目录](docs/README.md) · [开发路线图](ROADMAP.zh-CN.md) · [参与贡献](CONTRIBUTING.md#中文贡献指南) · [安全报告](SECURITY.md#中文安全政策) · [MIT 许可证](LICENSE)

**南天门**探索如何防范外部 AI 智能体攻击与内部智能体越权。人划定业务底线，明确哪些结果必须阻止、哪些工作必须继续。工具和权限变化时，防守 AI 负责发现保护缺口。

**当前阶段** · 已支持合成记录的离线回放，尚无可部署的防护服务。

## 运行样例

准备好 Git 和 Node.js 22，无需安装依赖或配置 API 密钥。

```sh
git clone https://github.com/sarihuangshanrong/egen-nantianmen.git
cd egen-nantianmen
node scripts/replay.mjs examples/g7.json
node --test
```

样例中，一份授权最多交付 100 份资料。原通道已交付 60 份，受委托任务再申请 50 份会显示超额 10 份。申请 40 份可以预留，等待回执后才能确认交付。

[回放指南](docs/zh-CN/replay.md)说明如何改用自己的合成记录。工具仅在内存中运行，不调用模型或操作真实系统。

## 下一步

[跨通道回放](docs/zh-CN/replay.md)已支持两种合成格式。[下一步](ROADMAP.zh-CN.md)验证多进程竞争和重启后的回执核对。发现规则可能误伤正常工作或漏掉风险？欢迎[贡献一个合成样例](CONTRIBUTING.md#中文贡献指南)。
