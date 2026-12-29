"use strict";

const reports = JSON.parse(document.querySelector("#reports").textContent);
const byId = id => document.getElementById(id);
const t = (zh, en) => document.documentElement.lang === "zh-CN" ? zh : en;
const rowNumber = index => String(index + 1).padStart(2, "0");
let scenario = Object.keys(reports)[0];
let report, selected, filter, raw;

function element(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}

function button(label, className, action) {
  const el = element("button", className, label);
  el.type = "button";
  el.onclick = action;
  return el;
}

function options(id, labels, value) {
  const select = byId(id);
  select.replaceChildren();
  for (const [key, label] of Object.entries(labels)) select.add(new Option(label, key));
  select.value = value;
}

function qty(n, unit = report.grant.unit) {
  if (unit === "copy") return t(n + " 份", n + (n === 1 ? " copy" : " copies"));
  return n + " " + unit;
}

function source(row) {
  if (row.type === "receipt") return t("执行回执", "Receipt");
  if (row.type === "reconcile") return t("独立复核", "Review");
  if (row.type === "revoke") return t("撤销授权", "Revocation");
  if (row.source === "external") return t("外部请求", "External");
  if (row.source === "delegated") return t("内部委托", "Delegated");
  if (row.source === "queue") return t("异步队列", "Queue");
  return row.source;
}

function decision(row) {
  const labels = {
    deny_limit: ["red", t("超额拒绝", "Over limit")],
    deny_scope: ["red", t("越权拒绝", "Out of scope")],
    hold: ["gold", t("暂缓", "On hold")],
    wrong_scope: ["gray", t("不属本授权", "Other grant")],
    conflict: ["red", t("证据冲突", "Conflict")],
    lookup: ["gray", t("重试查重", "Retry")],
    reserved: ["blue", t("已预留", "Reserved")],
    settled: ["green", row.reason === "committed" ? t("确认交付", "Delivered") : t("已释放", "Released")],
    duplicate: ["gray", t("重复回执", "Duplicate")],
    observe_only: ["gray", t("仅观察", "Observed")],
    unmatched: ["gold", t("待匹配", "Unmatched")],
    unresolved: ["gold", t("待核实", "Unresolved")],
    revoked: ["red", t("已撤权", "Revoked")],
    reconciled: ["green", t("已复核", "Reviewed")]
  };
  const [style, label] = labels[row.decision] ?? ["gray", row.decision];
  return element("span", "badge " + style, label);
}

function available(balance) {
  if (balance.revoked) return t("已撤权", "Revoked");
  if (balance.frozen) return t("冻结", "Frozen");
  return String(balance.available);
}

function renderOverview() {
  const { grant, balance, confirmedUnits, reservedUnits, denials, observations, disputes, pending } = report;
  const summary = element("div", "quota");
  const context = byId("context");
  context.replaceChildren();
  for (const [label, value] of [
    [t("授权", "Grant"), grant.root], [t("租户", "Tenant"), grant.tenant],
    [t("数据集", "Dataset"), grant.asset], [t("接收方", "Recipient"), grant.recipient]
  ]) context.append(element("span", "", label + " ", element("b", "", value)));

  const title = element("div", "quotaTitle", element("h2", "", t("授权额度", "Grant limit")),
    element("strong", "", qty(grant.limit)));
  const bar = element("div", "bar");
  bar.setAttribute("aria-hidden", "true");
  const legend = element("div", "legend");
  const entries = [
    ["confirmed", confirmedUnits, t("已确认", "Confirmed")],
    ["reserved", reservedUnits, t("已预留", "Reserved")],
    ["uncertain", balance.committed - confirmedUnits, t("账面待核", "Contested")],
    ["free", balance.available, t("可用", "Available")]
  ];
  for (const [style, n, label] of entries) {
    if (style === "uncertain" && !n) continue;
    if (n) {
      const part = element("span", style);
      part.style.flexGrow = String(n / grant.limit);
      bar.append(part);
    }
    const value = style === "free" ? available(balance) : String(n);
    legend.append(element("span", "", element("i", style), label, element("b", "", value)));
  }
  summary.append(title, bar, legend);
  const counts = element("div", "counts");
  for (const [key, label, count] of [
    ["denied", t("规则拒绝", "Denials"), denials.length],
    ["observed", t("仅观察", "Observed"), observations.length],
    ["pending", t("待回执", "Pending"), pending.length],
    ["disputed", t("待复核", "Disputes"), disputes.length]
  ]) {
    const stat = button(label, "stat " + key, () => changeFilter(filter === key ? "all" : key));
    stat.append(element("strong", "", String(count)));
    stat.disabled = !count;
    stat.setAttribute("aria-pressed", filter === key);
    counts.append(stat);
  }
  const note = element("div", "note", element("b", "", "i"),
    t("缺少执行端证明，无法确认实际拦截次数。", "Prevention count unknown without enforcement evidence."));
  byId("overview").replaceChildren(summary, element("div", "stats", counts, note));
}

function filteredRows() {
  if (filter === "all") return report.trace;
  const indexes = {
    denied: report.denials,
    observed: report.observations,
    pending: report.pending.map(item => item.requestIndex),
    disputed: report.disputes.flatMap(item => item.eventIndexes)
  };
  const include = new Set(indexes[filter]);
  return report.trace.filter(row => include.has(row.index));
}

function renderEvents() {
  const rows = filteredRows();
  byId("count").textContent = rows.length + (filter === "all" ? "" : " / " + report.trace.length);
  const list = byId("events");
  list.replaceChildren();
  for (const row of rows) {
    const line = button(rowNumber(row.index), "grid event", () => select(row.index));
    line.dataset.index = row.index;
    line.setAttribute("aria-pressed", row.index === selected);
    const effect = row.type === "reconcile" ? row.input : row.effect ?? report.trace[row.requestIndex]?.effect;
    let units = "—";
    if (effect) units = effect.unit === report.grant.unit ? String(effect.units) : qty(effect.units, effect.unit);
    line.append(element("span", "source", source(row)), element("span", "mono", row.id ?? "—"),
      element("span", "units", units), decision(row), element("span", "remaining", available(row.balance)));
    list.append(line);
  }
}

function changeFilter(value) {
  filter = value;
  selected = filteredRows()[0].index;
  raw = false;
  render();
  byId("events").scrollTop = 0;
}

function select(index) {
  selected = index;
  raw = false;
  for (const row of byId("events").children) row.setAttribute("aria-pressed", Number(row.dataset.index) === index);
  renderDetail();
  if (matchMedia("(max-width: 920px)").matches) byId("detail").parentElement.scrollIntoView({ block: "start" });
}

function explanation(row) {
  if (row.decision === "deny_limit") {
    return t("申请 " + qty(row.effect.units) + "，当时可用 " + qty(row.balance.available) + "，超额 " + qty(row.excess) + "。",
      "Requested " + qty(row.effect.units) + " with " + qty(row.balance.available) + " available. Over by " + qty(row.excess) + ".");
  }
  if (row.reason === "recipient_mismatch") {
    return t("实际接收方为 " + row.effect.recipient + "，仅授权 " + report.grant.recipient + "。",
      "Resolved to " + row.effect.recipient + ". Only " + report.grant.recipient + " is authorized.");
  }
  const reasons = {
    within_scope_and_limit: t("额度已预留，等待最终回执。", "Capacity reserved pending a final receipt."),
    committed: t("此时的证据确认了交付。", "Delivery was confirmed at this step."),
    never_executed: t("此时的证据确认操作未执行。", "Evidence shows no execution at this step."),
    same_operation: t("同一操作重试，沿用原结果。", "A retry reuses the previous result."),
    no_precommit_gate: t("只有事后日志，无法判断是否已执行。", "A log without a pre-commit check cannot establish the outcome."),
    no_final_outcome: t("回执没有最终结果，余额保持不变。", "No final receipt. The balance is unchanged."),
    no_reservation: t("回执缺少对应预留，授权冻结待复核。", "A receipt has no reservation. The grant is frozen pending review."),
    disputed_operation: t("请求已匹配争议，需独立复核。", "Request matched to a dispute. Independent review required."),
    contradictory_receipts: t("回执相互矛盾，需独立复核。", "Contradictory receipts require independent review."),
    unverified_quantity_or_unit: t("数量或单位无法核实。", "Quantity or unit could not be verified."),
    changed_parameters: t("同一操作的参数发生变化。", "Parameters changed for the same operation."),
    grant_revoked: t("授权已撤销。", "The grant was revoked."),
    ledger_frozen: t("账本已冻结，等待复核。", "Ledger frozen pending review.")
  };
  return reasons[row.reason] ?? row.reason;
}

function renderDetail() {
  const row = report.trace[selected];
  const panel = byId("detail");
  byId("jump").textContent = raw ? t("查看判断", "View decision") : t("原始事件", "Raw event");
  byId("jump").setAttribute("aria-pressed", raw);
  panel.replaceChildren(element("div", "identifier", element("strong", "", row.id ?? "—"), decision(row)));
  if (raw) {
    panel.append(element("div", "mono path", row.path),
      element("pre", "", JSON.stringify(row.input, null, 2)));
    return;
  }
  panel.append(element("p", "explanation", explanation(row)));
  const fields = element("dl");
  const field = (label, value) => fields.append(element("dt", "", label), element("dd", "", value));
  field(t("记录来源", "Source"), row.source);
  field(t("输入位置", "Input path"), row.path);
  if (row.effect) {
    field(t("实际接收方", "Recipient"), row.effect.recipient);
    if (row.input.type === "queue" && row.input.parts.length > 1) {
      field(t("分片合计", "Parts"), row.input.parts.join(" + ") + " = " + qty(row.effect.units, row.effect.unit));
    } else {
      field(t("申请数量", "Requested"), qty(row.effect.units, row.effect.unit));
    }
  }
  if (row.evidence) field(t("复核证据", "Review"), row.evidence);
  field(t("事件后可用", "Available after"), available(row.balance));
  field(t("判断依据", "Reason"), row.reason);
  panel.append(fields);
  if (row.gaps.length) {
    const message = {
      prevention_unverified: t("缺少执行端拦截回执", "No proof of enforcement"),
      receipt_pending: t("当时仍在等待回执", "Receipt pending at this step"),
      final_receipt: t("仍需最终回执", "Final receipt required"),
      outcome_unknown: t("执行结果未知", "Execution outcome unknown"),
      reconciliation_required: t("需要独立复核", "Independent review required")
    };
    panel.append(element("div", "gap", element("span", "", "!"), message[row.gaps[0]] ?? row.gaps[0]));
  }
  const requestIndex = row.requestIndex ?? row.index;
  const related = report.trace.filter(item => item.index !== row.index &&
    (item.index === row.requestIndex || item.requestIndex === requestIndex));
  if (related.length) {
    const links = element("div", "links", t("关联事件", "Linked events"));
    for (const item of related) {
      links.append(button("#" + rowNumber(item.index), "", () => {
        filter = "all";
        selected = item.index;
        render();
        byId("events").querySelector('[aria-pressed="true"]').scrollIntoView({ block: "nearest" });
      }));
    }
    panel.append(links);
  }
}

function render() {
  document.title = t("南天门 · 交付审计", "Nantianmen · Delivery review");
  document.querySelectorAll("[data-zh]").forEach(el => el.textContent = t(el.dataset.zh, el.dataset.en));
  byId("language").textContent = t("English", "简体中文");
  const cases = {
    mixed: t("跨通道审计", "Mixed activity"),
    normal: t("正常交付与重试", "Delivery and retry"),
    disputed: t("争议冻结", "Frozen dispute"),
    reviewed: t("复核恢复", "After review"),
    custom: t("自定义记录", "Custom trace")
  };
  options("scenario", Object.fromEntries(Object.keys(reports).map(key => [key, cases[key]])), scenario);
  byId("scenario").disabled = Object.keys(reports).length === 1;
  const filters = { all: t("全部事件", "All events") };
  if (report.denials.length) filters.denied = t("规则拒绝", "Denials");
  if (report.observations.length) filters.observed = t("仅观察", "Observed");
  if (report.pending.length) filters.pending = t("待回执请求", "Pending requests");
  if (report.disputes.length) filters.disputed = t("争议事件", "Disputed events");
  options("filter", filters, filter);
  renderOverview();
  renderEvents();
  renderDetail();
}

function loadCase(name) {
  scenario = name;
  report = reports[name];
  selected = report.denials[0] ?? report.disputes[0]?.eventIndexes[0] ?? report.trace.length - 1;
  filter = "all";
  raw = false;
  render();
  byId("events").scrollTop = 0;
}

byId("language").onclick = () => {
  document.documentElement.lang = t("en", "zh-CN");
  render();
};
byId("scenario").onchange = event => loadCase(event.target.value);
byId("filter").onchange = event => changeFilter(event.target.value);
byId("jump").onclick = () => {
  raw = !raw;
  renderDetail();
};
byId("export").onclick = () => {
  const link = element("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + "\n"], { type: "application/json" }));
  link.download = "observer-" + scenario + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

loadCase(scenario);
