"use strict";

// All snapshots come from the same offline evaluator as the CLI. This view
// selects a point in arrival order without inferring policy from the copy.
function renderReview() {
  document.title = t("南天门 · 情报复核", "Nantianmen · Intelligence");
  const actions = {
    accepted: t("首报", "Initial"), stale: t("旧版忽略", "Stale"), copy: t("转载", "Reprint"),
    withdrawn: t("撤回", "Withdrawn"), duplicate: t("已去重", "Duplicate")
  };
  const list = byId("updates");
  list.replaceChildren();
  for (const { index, update, result, previous } of insights.intel.history) {
    const choice = button(rowNumber(index), "update-row", () => {
      reviewIndex = index;
      showAssessment();
      if (matchMedia("(max-width: 740px)").matches) byId("assessment").scrollIntoView({ block: "nearest" });
    });
    const color = result === "withdrawn" ? "red" : result === "accepted" ? "green" : "gray";
    const action = result === "accepted" && previous !== null ? t("修订", "Revised") : actions[result];
    choice.append(element("span", "", update.via ?? update.origin),
      element("small", "", "v" + update.revision), element("span", "badge " + color, action));
    list.append(choice);
  }
  showAssessment();

  const periods = byId("periods");
  periods.replaceChildren();
  for (const period of insights.windows.windows) {
    const time = period.start.slice(11, 16) + " – " + period.end.slice(11, 16) + " UTC";
    const value = period.denialShare;
    const bar = element("span");
    bar.style.width = (value ?? 0) * 100 + "%";
    const number = value === null ? t("未知", "Unknown") : (value * 100).toFixed(0) + "%";
    periods.append(element("div", "", element("small", "", time),
      element("div", "period-value", element("strong", "", number),
        t("拒绝 ", "Denied ") + period.denied + " / " + period.newOperations),
      element("div", "period-track", bar)));
  }
}

function showAssessment() {
  const { intel, snapshots } = insights;
  const { update, changes, result, previous } = intel.history[reviewIndex];
  const { assessments, evidence, needsReview } = snapshots[reviewIndex];
  const names = {
    "review-recipient": t("接收方标记", "Recipient flag"),
    "review-client": t("客户端标记", "Client flag"),
    "review-delegation": t("委托访问", "Delegated access"),
    "review-volume": t("业务量变化", "Volume change")
  };
  const reasons = {
    stale: t("旧版晚到，已撤回的依据保持失效。", "A late revision cannot restore withdrawn evidence."),
    copy: t("转载沿用原始来源，未增加独立证据。", "The reprint adds no independent source."),
    withdrawn: t("该来源撤回全部依据，其他来源继续保留。", "This source withdrew its claims. Other sources remain."),
    accepted: previous === null
      ? t("该来源首次提供依据。", "First report from this source.")
      : t("本版替换同一来源的第 " + rowNumber(previous) + " 条通报。", "This edition supersedes report " + rowNumber(previous) + " from the same source.")
  };
  [...byId("updates").children].forEach((el, i) => el.setAttribute("aria-pressed", i === reviewIndex));
  const panel = byId("assessment");
  panel.replaceChildren(element("h2", "", icon("review"), t("截至第 ", "After report ") + rowNumber(reviewIndex) +
    t(" 条", ""), element("span", "badge " + (needsReview.length ? "gold" : "green"),
      t("待复核 ", "To review ") + needsReview.length)),
    element("p", "review-reason", reasons[result] ?? result));
  for (const item of assessments) {
    const unresolved = item.missing.length > 0;
    const required = intel.conclusions.find(c => c.id === item.id).requires;
    const refs = new Set(evidence.filter(e => required.includes(e.claim)).flatMap(e => e.sources));
    const source = unresolved ? t("缺少 ", "Missing ") + item.missing.join(", ") :
      [...refs].map(i => intel.history[i].update.origin + " #" + rowNumber(i)).join(" · ");
    const name = element("strong", "", names[item.id] ?? item.id);
    if (changes.some(c => c.id === item.id)) name.append(element("small", "changed", t("本次变化", "Changed")));
    panel.append(element("div", "finding", element("div", "", name, element("small", "finding-source", source)),
      element("span", "badge " + (unresolved ? "gold" : "green"),
        unresolved ? t("待复核", "Review") : t("有依据", "Supported"))));
  }
  panel.append(element("details", "", element("summary", "", t("查看原始通报", "View original entry")),
    element("pre", "", JSON.stringify(update, null, 2))));
}
