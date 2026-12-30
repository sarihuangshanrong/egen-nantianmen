"use strict";
const el = id => document.getElementById(id);
let en = false, selected, latest, painted, offline = false;
const t = (zh, english) => en ? english : zh;
const time = at => at ? at.slice(0, 19).replace("T", " ") + " UTC" : "—";
const labels = [...document.querySelectorAll("[data-en]")].map(node => [node, node.textContent]);
function node(tag, text, cls) {
  const item = document.createElement(tag);
  item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
const key = a => JSON.stringify([a.tenant, a.id]);
const title = a => a.rule === "volume_spike" ? t("操作数据量突增", "Volume spike") : t("上游拒绝请求", "Upstream denial");
function inspect(a) {
  selected = key(a);
  for (const row of el("alerts").children) row.setAttribute("aria-pressed", row.dataset.id === selected);
  const spike = a.rule === "volume_spike";
  const list = node("dl", "");
  const details = [
    [t("租户", "Tenant"), a.tenant],
    [t("工作负载", "Workload"), a.agent],
    [t("操作", "Operation"), a.operation],
    [t("首条事件", "First event"), a.id],
    [t("最新事件", "Last ingested"), a.lastId],
    [t("事件时间", "Last event time"), time(a.lastAt)]
  ];
  for (const [name, value] of details) list.append(node("dt", name), node("dd", value));
  const why = spike
    ? t("首笔成功操作涉及 " + a.records + " 条记录，之前 " + a.samples + " 个样本的中位值为 " + a.median + "。触发条件为至少 3 倍且增加至少 20 条。",
        "First success involved " + a.records + " rows. Prior median was " + a.median + " across " + a.samples + " samples. Threshold: at least 3× and 20 extra rows.")
    : t("拒绝由上游审计源报告。仅凭拒绝无法确定恶意意图。", "The upstream system reported a denial. Intent remains unknown.");
  const tip = spike
    ? t("复核任务工单、目标接收方及导出范围。", "Check the job ticket, recipient and export scope.")
    : t("核对调用身份、近期权限变更与重试记录。", "Check the caller, permission changes and retries.");
  el("evidence").replaceChildren(node("h2", title(a)), node("p", why), list, node("p", tip, "action"));
}
let delivery;
const chainKey = c => JSON.stringify([c.tenant, c.task, c.id]);
const verdict = c => ({
  review: t("需要复核", "Review"), aligned: t("符合约束", "Aligned"), unknown: t("证据不足", "Unknown")
})[c.verdict];

function showProof(c) {
  delivery = chainKey(c);
  for (const row of el("taskList").children) row.setAttribute("aria-pressed", row.dataset.id === delivery);
  const heading = node("div", "", "block");
  heading.append(node("h2", c.task + "  /  " + verdict(c), c.verdict),
    node("small", c.tenant + " · " + t("交付 ", "Delivery ") + c.id + " · r" + c.revision));
  const reasons = {
    missing_parent: t("缺少父事件", "Missing parent"), conflicting_id: t("事件编号冲突", "Conflicting event"),
    missing_intent: t("缺少独立任务约束", "Missing independent intent"), invalid_parent: t("父事件类型不符", "Invalid parent"),
    actor_gap: t("委托身份不连续", "Actor continuity lost"), artifact_gap: t("数据对象不连续", "Artifact continuity lost"),
    time_conflict: t("事件时间冲突", "Conflicting times"), cycle: t("父事件形成循环", "Cyclic parent links"),
    depth_limit: t("超出追踪深度", "Depth limit reached")
  };
  const explanation = c.verdict === "review"
    ? t("各步均获许可，交付链与工单不符。请核对差异字段和独立回执。", "Every step was allowed. Check scope differences and independent receipts.")
    : c.verdict === "aligned" ? t("三项约束均相符。尚未独立核验交付结果。", "All three fields match. Delivery remains unverified.")
      : (reasons[c.reason] ?? c.reason) + (c.missing ? " " + c.missing : "") + t("，无法核实整条任务。", ". Full task unverified.");
  const steps = node("ol", "");
  for (const e of c.path) {
    const li = node("li", "");
    const action = { read: t("读取", "Read"), delegate: t("委托", "Delegate"), deliver: t("交付", "Deliver") }[e.action];
    li.append(node("small", e.id + " · " + action), node("b", e.actor), node("small", e.tool));
    if (e.to || e.recipient) li.append(node("span", "→ " + (e.to ?? e.recipient)));
    steps.append(li);
  }
  const comparison = node("table", "");
  const props = ["initiator", "artifact", "recipient"];
  const header = comparison.createTHead().insertRow();
  for (const name of [t("来源","Source"), t("发起人","Initiator"), t("数据对象","Artifact"), t("接收方","Recipient")]) header.append(node("th", name));
  const body = comparison.createTBody();
  for (const [label, record] of [[t("工单","Intent"), c.expected], [t("审计","Audit"), c.actual]]) {
    const row = body.insertRow();
    row.insertCell().textContent = label;
    for (const field of props) {
      const cell = row.insertCell();
      cell.textContent = record?.[field] ?? "—";
      if (record === c.actual && c.differences?.includes(field)) cell.className = "review";
    }
  }
  const foot = node("small", c.previous ? t("上一版结论 · ", "Prior verdict · ") + verdict({ verdict: c.previous }) : "");
  el("taskProof").replaceChildren(heading, node("p", explanation), steps, comparison, foot);
}

function showChains(chains) {
  const { intents, withoutDelivery, aligned, review, unknown } = latest.coverage;
  el("lineage").hidden = !chains.length && !intents;
  el("taskArea").hidden = !chains.length;
  el("coverage").textContent = t("工单 ", "Intents ") + intents + t(" 份，其中未见交付 ", " · No delivery seen ") + withoutDelivery
    + t(" 份　｜　全部交付  ·  符合 ", "   |   All deliveries · Aligned ") + aligned
    + t("  ·  待复核 ", " · Review ") + review + t("  ·  未知 ", " · Unknown ") + unknown;
  if (!chains.length) return;
  const focused = document.activeElement?.dataset.id;
  const buttons = chains.map(c => {
    const b = node("button", "", "entry");
    b.dataset.id = chainKey(c);
    const label = node("div", "");
    label.append(node("strong", c.task), node("small", c.tenant + " / " + c.id));
    b.append(label, node("span", verdict(c), c.verdict));
    b.onclick = () => showProof(c);
    return b;
  });
  el("taskList").replaceChildren(...buttons);
  showProof(chains.find(c => chainKey(c) === delivery) ?? chains.find(c => c.verdict === "review") ?? chains[0]);
  buttons.find(b => b.dataset.id === focused)?.focus({ preventScroll: true });
}

function showDelivery(d) {
  const label = {
    unseen: t("未见收件进程轮询", "No worker poll observed"),
    stale: t("收件进程超过 15 秒未轮询", "No worker poll for over 15s"),
    recent: t("近期有收件轮询", "Recent worker poll")
  };
  el("worker").className = offline || d.worker !== "recent" ? "unknown" : "";
  el("worker").textContent = offline ? t("状态未知", "Status unknown") : label[d.worker] + " · " + time(d.lastPoll);
  const items = [
    [t("待确认", "Pending"), d.pending],
    [t("最久等待", "Oldest pending"), d.pending ? d.oldestPendingSeconds + "s" : "—"],
    [t("本机已确认", "Local receipts"), d.confirmed],
    [t("旧版已被取代", "Superseded"), d.superseded],
    [t("重试次数", "Retries"), d.retries]
  ];
  el("inboxSummary").replaceChildren(...items.map(([title, value]) => {
    const cell = node("span", title);
    cell.append(node("b", value));
    return cell;
  }));
  el("legacy").hidden = !d.legacy;
  el("legacy").textContent = t("启用队列前的历史结果，送达情况未知 ", "Before upgrade, delivery unknown · ") + d.legacy;
}

function render() {
  if (!latest) return;
  const { checkedAt, status, mode, accepted, duplicates, invalid, pendingBytes, alerts, profiles, lastAt, rotations } = latest;
  const state = {
    current: t("近期有数据", "Recent events"), waiting: t("等待首条数据", "Waiting for events"),
    stale: t("事件已超过 5 分钟", "Events over 5 min old"), clock_skew: t("来源时钟超前", "Clock ahead"),
    unavailable: t("无法读取来源", "Source unavailable")
  };
  el("mode").textContent = mode === "demo" ? t("合成样例 · 未接生产", "Synthetic data · No live connection") : t("指定审计副本 · 只读", "Audit copy · Read only");
  el("pulse").dataset.quiet = offline || status !== "current";
  el("pulse").textContent = offline ? t("连接中断 · 显示上次快照", "Disconnected · Last snapshot") : state[status];
  el("source").textContent = t("最近轮询 ", "Last poll ") + time(checkedAt) + t("　末条事件 ", " · Last event ") + time(lastAt) + t("　轮转 ", " · Rotations ") + rotations + t("　重复事件 ", " · Duplicates ") + duplicates;
  showDelivery(latest.delivery);
  const fingerprint = JSON.stringify({ ...latest, delivery: null, checkedAt: null, en });
  if (painted === fingerprint) return;
  painted = fingerprint;
  const chains = latest.chains ?? [];
  showChains(chains);
  const tasksOnly = chains.length && !alerts.length && !profiles.length;
  el("columns").hidden = !!tasksOnly;
  el("learning").hidden = !!tasksOnly;
  const count = chains.length ? [t("近期任务交付", "Recent deliveries"), chains.length]
    : [t("近期告警组","Recent alert groups"),alerts.length];
  const stats = [[t("已接收事件","Accepted"),accepted],count,
    [t("无效或冲突","Invalid or conflicting"),invalid],[t("待读字节","Pending bytes"),pendingBytes]];
  el("stats").replaceChildren(...stats.map(([label, value]) => {
    const b = node("div", "", "stat");
    b.append(node("small", label), node("b", value.toLocaleString()));
    return b;
  }));
  const focused = document.activeElement?.dataset.id;
  const buttons = alerts.map(a => {
    const row = node("button", "", "entry");
    row.dataset.id = key(a);
    const heading = node("div","");
    heading.append(node("strong", title(a), a.rule === "volume_spike" ? "spike" : "deny"),
      node("small", [a.tenant, a.agent, a.operation].join(" / ")));
    const detail = node("div", "");
    detail.append(node("span", a.hits + t(" 条", " events")), node("small", time(a.lastAt)));
    if (a.rule === "volume_spike") {
      heading.append(node("small", t("首笔 ", "Initial ") + a.records + t(" 条 · 基线 ", " rows · Median ") + a.median));
    }
    row.append(heading, detail);
    row.onclick = () => inspect(a);
    return row;
  });
  el("alerts").replaceChildren(...buttons);
  const initial = mode === "demo" ? alerts.find(a => a.rule === "volume_spike") : null;
  if (alerts.length) inspect(alerts.find(a => key(a) === selected) || initial || alerts[0]);
  else el("evidence").textContent = t("暂无告警。请同时核对数据源状态。", "No alerts. Check source health.");
  buttons.find(b => b.dataset.id === focused)?.focus({ preventScroll: true });
  el("profiles").replaceChildren(...profiles.map(p => {
    const row = node("tr", "");
    for (const v of [p.tenant,p.agent,p.operation,p.samples,p.samples < 5 ? t("学习中","Learning") : p.median]) row.append(node("td", v));
    return row;
  }));
}
el("language").onclick = () => {
  en = !en;
  document.documentElement.lang = en ? "en" : "zh-CN";
  el("language").textContent = t("English", "简体中文");
  for (const [element, zh] of labels) element.textContent = t(zh, element.dataset.en);
  render();
};
async function refresh() {
  try {
    const res = await fetch("/api/status", { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error();
    latest = await res.json();
    offline = false;
  } catch {
    offline = true;
    el("pulse").textContent = t("连接中断", "Disconnected");
  }
  render();
  setTimeout(refresh, 2000);
}
refresh();
