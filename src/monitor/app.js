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
  const fingerprint = JSON.stringify({ ...latest, checkedAt: null, en });
  if (painted === fingerprint) return;
  painted = fingerprint;
  const stats = [[t("已接收事件","Accepted"),accepted],[t("近期告警组","Recent alert groups"),alerts.length],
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
