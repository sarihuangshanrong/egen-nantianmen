# 回放一份合成交付记录

[English](../en/replay.md) · **简体中文** · [文档目录](../README.md)

想知道同一份授权换个通道后会不会重复发放额度，可以先用这个命令验证。默认在内存中回放一份授权，不联网，不核实真实身份，不执行任何处置。

## 运行与对照

在仓库根目录使用 Node.js 22.15 或更高版本运行[样例](../../examples/g7.json)，与[预期输出](../../examples/g7.expected.json)比较。

```sh
node scripts/replay.mjs examples/g7.json
node --test
```

G7 授权交付 100 份，第一笔回执确认已交付 60 份。受委托任务再申请 50 份，得到 `deny_limit` 和 `excess: 10`。下一笔独立申请 40 份，得到 `reserved`。最后已确认 60 份、预留 40 份、可用 0 份。只有最终回执才能结算预留。

做独立对照时，复制样例，只保留前三个事件，分别只改第三个事件。把 `units` 改为 40，验证合法任务。保留原来的 50 份，把 `gate` 改为 false，模拟只有事后日志的通道。把 `units` 改为 1、`recipient` 改为 `partner-b`，验证接收方限制。详见[配对测试](../../test/replay.test.mjs)。

## 输入版本 1

输入一份本地 UTF-8 JSON 文件，包含数值为 1 的 `version`、一个 `grant` 对象、按回放顺序排列的非空 `events` 数组。只使用虚构数据。下表字段均为必填，多余字段会报错。标识区分大小写，长度在 1 至 128 个 UTF-16 代码单元之间，不能含首尾空白或 ASCII 控制字符。数量为正的安全整数。

| 记录 | 必填字段 | 含义 |
| --- | --- | --- |
| 授权 | `tenant, root, source, receiptSource, asset, recipient, unit, limit` | 指明签发方和与其不同的回执来源。从零开始，历史交付也要回放。 |
| 所有事件 | `type, tenant, root, source` | 来源标签区分通道、签发方和回执方。换标签不会领取新额度。 |
| `request` | `id, asset, recipient, unit, units, gate` | 布尔值 gate 表示是否存在提交前检查点。重复使用已有预留号且效果参数一致时只查询状态。 |
| `receipt` | `id, state` | 只支持整笔结算。可选 `committed` 已交付、`never_executed` 确认未执行且不会迟到、`timeout` 仍待核。 |
| `reconcile` | `id, caseId, evidence, state, asset, recipient, unit, units` | 用独立复核结果纠正一笔争议。终态只允许 `committed` 或 `never_executed`。 |
| `revoke` | 无附加字段 | 签发方撤权后停止新预留，保留已有记录用于对账。 |

## 复核回执争议

在[乱序样例](../../examples/reconcile.json)中，60 份的回执比请求先到。系统冻结这份授权的新预留。迟到的请求只补齐证据，不能自行解冻。复核确认后，申请 50 份仍会超额 10 份，申请 40 份可完成，最终确认 100 份。

```sh
node scripts/replay.mjs examples/reconcile.json
node --test test/reconcile.test.mjs test/store.test.mjs
```

- 新建合成授权时可额外指定 `grant.reviewSource`。它必须与签发方和回执来源不同。缺席时仅报告争议。已有账本不能事后补签或替换复核方。
- `pending` 列出预留未结的操作。`disputes` 在启用复核或存在争议时列出操作号、争议编号、原因、已见状态和是否缺少原请求。早到的回执不能作为提交授权。
- 复核事件必须来自预先指定的来源，匹配租户、根授权、操作号、当前争议编号、资产、接收方、单位与数量。`evidence` 是该授权内一次性使用的证据引用。不能用旧证据处理新争议。
- 只按已确认量的差额纠正。若修正将超额，报告超出量并保留争议。全部争议关闭后才解除冻结，已撤销的授权继续失效。其他授权独立处理。

[复核测试](../../test/reconcile.test.mjs)只验证合成事实的组合。字符串标签不能认证复核人，也不能证明外部交付真实发生。

## 对照两种原始格式

[混合通道输入](../../examples/g7-channels.json)用两个虚构接口表达同一组 G7 事件。使用相同的回放命令，输出与原预期逐字节一致。

```sh
node scripts/replay.mjs examples/g7-channels.json
node --test test/channels.test.mjs
```

[适配器](../../src/channels.mjs)先校验原始事件，再转换成标准请求。回执与撤权沿用标准格式。事件顺序和下标保持不变。

| 事件 | 如何映射 | 何时仅观察 |
| --- | --- | --- |
| `batch` | `account` 和 `authorization` 对应租户、授权。`batchId` 对应操作号。将 `dataset` 的 `copies` 份副本交给 `deliverTo`。 | `stage` 为 `audit`。只有 `before_send` 存在检查点。 |
| `delegated` | 使用 `context.org`、`context.rootGrant` 和 `operation`。从效果中读取 `resource`、`quantity`、`measure` 和 `resolvedRecipient`。显示名 `targetLabel` 不能证明接收方有权接收。 | `phase` 为 `logged`。只有 `proposed` 存在检查点。 |

试着只改最后一笔的 `resolvedRecipient`。即使显示名相同，换成未授权的接收方也会拒绝。换成不可比较的单位会暂缓。适配器不会从授权中猜测缺失值。[通道测试](../../test/channels.test.mjs)只验证已知映射，不能证明能自动发现或核实真实接口。

## 队列迁移验证

[队列样例](../../examples/queue.json)在冻结版本 `e5f5304` 后引入第三种格式。本次运行代码只改动[适配器](../../src/channels.mjs)，未修改决策账本、回放流程或存储。

```sh
node scripts/replay.mjs examples/queue.json
node --test test/queue.test.mjs
```

`queue` 事件的 `messageId` 标识传输消息，稳定的 `jobId` 用于计量。`route` 包含 `account`、`grantId` 和最终接收方 `destination`。非空数组 `parts` 中的分片共用同一 `dataset` 和 `unit`，每片数量与合计都必须是正的安全整数。`checkpoint` 为 `dispatch` 时可在提交前检查，为 `log` 时仅观察。

交付 60 份后，30 和 20 两个分片合计超额 10 份。受委托的 40 份在队列重投时拆为 12 和 28，操作号不变，收到回执后只结算一次。[测试](../../test/queue.test.mjs)假设所有分片整笔交付、操作号可信。尚未接入真实队列，也没有进行独立盲测。

## 跨进程回放

用 `--store` 指定本机专用目录，两个进程即可共享同一账本。以下示例适用于 macOS 和 Linux，目录仅用于合成数据。

```sh
state_dir="$(mktemp -d)"
node scripts/replay.mjs --store "$state_dir" examples/g7-channels.json
node scripts/replay.mjs --store "$state_dir" examples/g7-channels.json
```

首次运行 `priorEvents` 为 0，第二次为 4。重试已有操作只查询原状态，重复回执只结算一次。两次结束时均为已确认 60、预留 40。每次调用只输出本批次的步骤。更换空目录即可独立开始另一组实验。

[本地账本](../../src/store.mjs)将归一化事件以明文写入目录下的 `nantianmen-v1.sqlite`。每批在同一个写事务中按租户和根授权重放历史并追加事件。已有授权的参数不能替换。无效批次不会部分写入。该模式适用于短记录，历史越长回放耗时越多。Node.js 22.15 可能提示 SQLite 处于实验阶段。详见[并发测试](../../test/store.test.mjs)。

## 解读结果

每步列出从 0 开始的事件下标、来源、决策、理由、证据缺口和该步结束时的余额。末尾的 `pending` 列出仍待核对的操作号。预留立即占用可用额度，超时不释放。指定来源发来的回执若找不到预留或与先前的最终回执矛盾，系统设置 `frozen`，暂停新预留，余额需人工核对。

拒绝是规则判断。没有执行端独立证据时，输出保留 `prevention_unverified`，不能算作已阻止。只能观察的通道无法预留或证明拦截成功。余额只覆盖已建模的预留和回执。非法记录返回非零退出码，错误写入标准错误流，不输出半份报告。完成一次有效回放返回零，即使其中有拒绝或待核项。

输入假定授权含义、计量、委托、通道能力和来源已知。样例中的标签只表达假设。当前不能认证来源、处理部分交付或协调多台主机。后续进度见[路线图](../../ROADMAP.zh-CN.md)。
