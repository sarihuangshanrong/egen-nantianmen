# Observer · 只读交付报告

[English](../en/observer.md) · **简体中文** · [文档目录](../README.md)

Observer 帮助业务负责人核对同一份授权下的三个问题。规则做了什么决定？哪些交付有回执？哪些还要复核？工具读取一份完整的合成记录，复用[回放](replay.md)的内存判断，将报告写到标准输出。不连接数据库或真实业务，不执行处置。

## 运行报告

在仓库根目录使用 Node.js 22.15 或更高版本。省略路径时读取[综合样例](../../examples/observer.json)。

```sh
node scripts/observer.mjs
node scripts/observer.mjs examples/queue.json
node scripts/observer.mjs examples/reconcile.json
```

默认授权允许交付 100 份。回执确认 60 份，另有 25 份因超时保持预留，剩余可用 15 份。两次请求被规则拒绝。另一个通道只留下 12 份的事后日志，没有提交前检查。单凭日志无法确认交付，这 12 份不会改变模拟余额。

## 追溯证据

| 字段 | 含义 |
| --- | --- |
| `trace` | 每个输入事件对应一行。用从 0 开始的下标和 `path` 返回原始输入。每行保留来源、原始数据、适用时的标准化请求、判断、证据缺口及当时的余额。 |
| `denials`、`observations` | 被拒绝和只能观察的事件下标。只统计判断或观察次数。版本 1 无法证明拦截效果，`verifiedPreventions` 保持 `null`。 |
| `confirmed`、`released` | 目前没有争议的已交付和确认未执行记录。每笔关联原请求和最新有效结算或复核证据。重试和重复回执不重复计量。 |
| `pending`、`disputes` | 尚未结算的预留和需独立复核的争议。争议关联本租户、本授权下的相关事件。详见[争议复核](replay.md#复核回执争议)。 |
| `balance` | 最终账本快照。有争议的交付可能仍记在账上，但会从 `confirmedUnits` 中剔除。冻结或撤权期间，即使账面余额为正，`availableUnits` 仍为 `null`。 |

例如，沿着 `denials[0]` 找到 `trace[2]`。其队列记录包含 30 和 20 两个分片。规则将合计数量与剩余 40 份比较，指出超额 10 份。`prevention_unverified` 表示缺少执行端拦截证据。

报告包含输入原文，只使用虚构数据。工具不能认证来源，也不会补齐缺失的历史。详见[报告测试](../../test/observer.test.mjs)。
