import { chimiTemplates } from "./playable-chimi.js";
/**
 * H5 editor controls, kept out of the embedded creative and standalone exports.
 * The native mode selector is still the source of truth for settings and undo.
 */
const groups = new Map([
  ["Chimi · 英文试玩", Object.keys(chimiTemplates)],
  ["短对话与来电", ["first-reply", "incoming-call", "character-inbox"]],
  ["线索与挑战", ["clue-cards", "memory-check"]],
  ["日文剧情", ["rin", "branch"]],
  ["视频互动", ["story", "chat"]],
]);
const descriptions = {
  ...Object.fromEntries(Object.entries(chimiTemplates).map(([id,t])=>[id,t.hint])),
  "first-reply": "一条开场消息，两种回应和结局。适合快速开场。",
  "incoming-call": "接听和拒接走不同片段。适合悬念和来电钩子。",
  "character-inbox": "两位角色同时发来消息，挑一个进入专属剧情。",
  "clue-cards": "按顺序翻开三张卡片，最后揭晓真相。",
  "memory-check": "先读线索，再回答角色的问题。答错也能继续。",
  rin: "日文假名键支持滑动输入，两次输入推动对话。需添加背景。",
  branch: "两轮选择，四条路径。支持角色分段配音，需添加背景。",
  story: "第一段视频结束后选择继续，再切换到第二段。需两段视频。",
  chat: "循环视频上叠加可输入对话。可选日文假名键或系统键盘。",
};
const keywords = {
  "first-reply": "消息 聊天 开场 回复 分支 reply chat",
  "incoming-call": "接听 电话 来电 拒接 call",
  "character-inbox": "未读 收件箱 角色 联系人 inbox chat",
  "clue-cards": "卡片 翻牌 解谜 线索 puzzle clue",
  "memory-check": "记忆 测验 问答 quiz",
  rin: "日本 日语 假名 键盘 输入 kana japan",
  branch: "日本 日语 选择 配音 分支 japan branch",
  story: "剧情 两段 选项 story video",
  chat: "自由输入 聊天 键盘 video chat",
};
const tidy = (s) => s.normalize("NFKC").toLowerCase().trim();
export function playableTemplateMatches(query, name, group, id) {
  const haystack = tidy([name, group, id, descriptions[id], keywords[id]].filter(Boolean).join(" "));
  return tidy(query).split(/\s+/u).every((word) => haystack.includes(word));
}

export function decoratePlayableEditor({ preview, cleanups }) {
  const mode = document.getElementById("ad-mode");
  const frame = document.getElementById("ad-preview");
  const settings = mode?.closest("#settings");
  const stage = frame?.closest(".playable-stage");
  const exportButton = document.getElementById("export");
  const sourceSize = document.getElementById("ad-size");
  const sourceStatus = document.getElementById("ad-status");
  const rerun = document.getElementById("ad-run");
  if (!mode || !settings || !frame || !stage || !rerun || !sourceSize || !sourceStatus || !exportButton) return;
  const controller = new AbortController();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, { ...opts, signal: controller.signal });
  function node(tag, cls, content) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content != null) el.textContent = content;
    return el;
  }
  function button(label, fn, cls = "button secondary mini") {
    const b = node("button", cls, label);
    b.type = "button";
    on(b, "click", fn);
    return b;
  }
  const settingsTitle = settings.parentElement.querySelector(".panel-heading");
  const previewTitle = stage.parentElement.querySelector(".panel-heading");
  function jump(el) {
    if (!el) return;
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: "instant", block: "start" });
  }

  const options = new Map(Array.from(mode.options, (opt) => [opt.value, opt]));
  const selected = mode.value;
  const catalog = [];
  for (const [label, ids] of groups) {
    const group = node("optgroup");
    group.label = label;
    for (const id of ids) {
      const opt = options.get(id);
      if (!opt) continue;
      group.append(opt);
      catalog.push({ value: id, group: label, label: opt.textContent.trim() });
      options.delete(id);
    }
    if (group.childElementCount) mode.append(group);
  }
  if (options.size) {
    const group = node("optgroup");
    group.label = "其他模板";
    for (const opt of options.values()) {
      group.append(opt);
      catalog.push({ value: opt.value, group: group.label, label: opt.textContent.trim() });
    }
    mode.append(group);
  }
  mode.value = selected;

  const dialog = node("dialog", "ad-template-dialog");
  dialog.setAttribute("aria-label", "试玩模板库");
  const dialogHead = node("div", "ad-template-dialog-head");
  const dialogTitle = node("h2", "", "试玩模板库");
  const closer = button("关闭", () => dialog.close());
  dialogHead.append(dialogTitle, closer);
  const search = node("input", "ad-template-search");
  search.type = "search";
  search.placeholder = "搜玩法、关键词或语言";
  search.setAttribute("aria-label", "搜索试玩模板");
  const results = node("p", "ad-template-results");
  results.setAttribute("role", "status");
  const cards = node("div", "ad-template-cards");
  dialog.append(dialogHead, search, results, cards);
  settings.parentElement.append(dialog);
  const modeHint = node("p", "ad-editor-hint");
  modeHint.id = "ad-editor-mode-hint";
  mode.setAttribute("aria-describedby", [mode.getAttribute("aria-describedby"), modeHint.id].filter(Boolean).join(" "));
  const chooser = node("div", "ad-template-bar");
  const browse = button("浏览模板", () => {
    search.value = "";
    renderCards();
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
      search.focus();
    } else mode.focus();
  });
  browse.setAttribute("aria-haspopup", "dialog");
  const toPreview = button("跳到预览", () => jump(previewTitle));
  chooser.append(browse, toPreview);
  (mode.closest("label") || mode).after(chooser, modeHint);

  function renderCards() {
    const query = search.value;
    cards.replaceChildren();
    const matches = catalog.filter((item) => playableTemplateMatches(query, item.label, item.group, item.value));
    for (const item of matches) {
      const card = button("", () => {
        if (mode.value !== item.value) {
          mode.value = item.value;
          mode.dispatchEvent(new Event("change", { bubbles: true }));
        }
        dialog.close();
      }, "ad-template-card");
      card.dataset.mode = item.value;
      card.setAttribute("aria-pressed", String(item.value === mode.value));
      const title = node("strong", "", item.label);
      const tag = node("span", "ad-template-tag", item.group + (item.value === mode.value ? " · 当前模板" : ""));
      card.append(title, tag, node("small", "", descriptions[item.value] ?? "从模板开始编辑试玩。"));
      cards.append(card);
    }
    results.textContent = matches.length ? "找到 " + matches.length + " 个模板" : "没有匹配的模板。试试「来电」「日文」或「视频」。";
  }
  on(search, "input", renderCards);
  on(search, "keydown", (e) => {
    if (e.key !== "ArrowDown") return;
    const first = cards.querySelector("button");
    if (first) { e.preventDefault(); first.focus(); }
  });
  on(dialog, "keydown", (e) => {
    if (!e.target.matches(".ad-template-card") || !["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    const list = [...cards.querySelectorAll("button")];
    const i = list.indexOf(e.target);
    const target = e.key === "Home" ? list[0] : e.key === "End" ? list.at(-1) : e.key === "ArrowUp" ? list[i - 1] || search : list[i + 1] || list[0];
    e.preventDefault();
    target?.focus();
  });
  on(dialog, "close", () => { if (browse.isConnected) browse.focus(); });
  function syncMode() { modeHint.textContent = descriptions[mode.value] ?? ""; }
  on(mode, "change", syncMode);
  syncMode();

  const toolbar = node("div", "ad-preview-toolbar");
  const buttonRow = node("div", "ad-preview-controls");
  const toSettings = button("返回设置", () => jump(settingsTitle));
  const sizeGroup = node("div", "ad-preview-size-picker");
  sizeGroup.setAttribute("role", "group");
  sizeGroup.setAttribute("aria-label", "预览大小（不影响导出）");
  const sizes = [
    ["fit", "适应屏幕"],
    ["large", "放大检查"],
  ].map(([key, label]) => {
    const choice = button(label, () => {
      stage.dataset.viewport = key;
      for (const [value, el] of sizes) el.setAttribute("aria-pressed", String(value === key));
    });
    choice.setAttribute("aria-pressed", String(key === "fit"));
    return [key, choice];
  });
  sizeGroup.append(...sizes.map(([, el]) => el));
  buttonRow.append(sizeGroup, toSettings);
  const liveControl = node("label", "ad-live-control");
  const live = node("input");
  live.type = "checkbox";
  liveControl.append(live, node("span", "", "输入后自动预览"));
  const state = node("p", "ad-preview-state", "正在准备预览…");
  state.setAttribute("role", "status");
  const error = node("p", "ad-preview-note", "预览不会跳转商店；已导出的 HTML 不受这里的缩放设置影响。");
  toolbar.append(buttonRow, liveControl, state, error);
  frame.before(toolbar);
  stage.dataset.viewport = "fit";
  const oldHelp = [...stage.children].filter(el => el.tagName === "SMALL" && el !== sourceSize).at(-1);
  if (oldHelp) oldHelp.hidden = true;

  const budget = node("div", "ad-preview-budget");
  const budgetText = node("p", "ad-preview-budget-label");
  const meter = node("progress", "ad-preview-meter");
  meter.max = 5;
  meter.value = 0;
  meter.setAttribute("aria-label", "预计 HTML 体积，单位 MB");
  budget.hidden = true;
  budget.append(budgetText, meter);
  sourceSize.after(budget);
  function updateBudget() {
    const raw = sourceSize.dataset.estimatedBytes;
    const amount = sourceSize.textContent.match(/预计导出\s+(\d+(?:\.\d+)?)\s*MB/i);
    const n = raw !== undefined ? Number(raw) / 1000000 : amount ? Number(amount[1]) : NaN;
    budget.hidden = !Number.isFinite(n);
    sourceSize.hidden = Number.isFinite(n);
    if (!Number.isFinite(n)) return;
    budget.dataset.weight = n > 5 ? "over" : n >= 4 ? "near" : "ok";
    meter.value = Math.min(n, 5);
    meter.setAttribute("aria-valuetext", n.toFixed(2) + " MB，参考预算 5 MB");
    budgetText.textContent = raw !== undefined ? sourceSize.textContent :
      n.toFixed(2) + " / 5 MB · 预计体积" + (n > 5 ? "（建议压缩素材）" : n >= 4 ? "（接近参考预算）" : "");
  }

  let timer, busyTimer, stale = false, composing = false;
  function isEditingPreviewText(el) {
    return el?.matches("input[id], textarea[id]") && el.id.startsWith("ad-") &&
      (el.type === "text" || el.tagName === "TEXTAREA") &&
      !/-(?:ios|android)$/.test(el.id);
  }
  function markStale(message = "文案已修改，预览尚未更新。") {
    stale = true;
    state.textContent = message;
    state.dataset.state = "stale";
  }
  function schedulePreview() {
    clearTimeout(timer);
    markStale();
    if (!live.checked || composing) return;
    timer = setTimeout(() => {
      if (!frame.isConnected) return;
      if (document.hidden || document.activeElement === frame) {
        markStale("文案待更新。为避免打断试玩，请手动重新预览。");
        return;
      }
      preview();
    }, 550);
  }
  on(settings, "compositionstart", (e) => {
    if (!isEditingPreviewText(e.target)) return;
    composing = true;
    clearTimeout(timer);
  });
  on(settings, "compositionend", (e) => {
    if (!isEditingPreviewText(e.target)) return;
    composing = false;
    schedulePreview();
  });
  on(settings, "input", (e) => {
    if (isEditingPreviewText(e.target) && !e.isComposing && !composing) schedulePreview();
  });
  on(live, "change", () => {
    if (live.checked && stale) schedulePreview();
    else clearTimeout(timer);
  });
  on(rerun, "click", () => clearTimeout(timer), { capture: true });
  on(settings, "change", (e) => {
    if (e.target === mode || e.target.type === "file" || e.target.id === "ad-keyboard") {
      clearTimeout(timer);
      composing = false;
    }
  });

  function frameBusy(busy) {
    frame.setAttribute("aria-busy", String(busy));
    clearTimeout(busyTimer);
    if (busy) {
      state.dataset.state = "loading";
      state.textContent = "正在加载预览…";
      busyTimer = setTimeout(() => {
        frame.setAttribute("aria-busy", "false");
        state.dataset.state = "stale";
        state.textContent = "预览尚未加载，请试试重新预览。";
      }, 8000);
    }
  }
  on(frame, "load", () => {
    if (!frame.hasAttribute("srcdoc")) return;
    frameBusy(false);
    if (!stale) {
      state.dataset.state = "ready";
      state.textContent = frame.dataset.section ? "分段预览中 · 点「重新预览」从头开始，导出始终包含完整流程。" : "预览已更新，可以开始试玩。";
    }
  });

  function exportState() {
    exportButton.setAttribute("aria-busy", String(exportButton.disabled));
    const message = sourceStatus.textContent;
    if (/^(请|文件超过|读取失败|文件读取失败)/.test(message))
      sourceStatus.dataset.tone = "warning";
    else if (/^已生成/.test(message))
      sourceStatus.dataset.tone = "success";
    else sourceStatus.dataset.tone = "";
  }

  const observer = new MutationObserver((changes) => {
    const parents = new Set(changes.map(change => change.target.nodeType === 3 ? change.target.parentElement : change.target));
    if (parents.has(frame)) {
      syncMode();
      clearTimeout(timer);
      stale = false;
      frameBusy(true);
    }
    if (parents.has(sourceSize)) updateBudget();
    if (parents.has(sourceStatus) || parents.has(exportButton)) exportState();
  });
  observer.observe(frame, { attributes: true, attributeFilter: ["srcdoc"] });
  observer.observe(sourceSize, { childList: true, characterData: true, subtree: true });
  observer.observe(sourceStatus, { childList: true, characterData: true, subtree: true });
  observer.observe(exportButton, { attributes: true, attributeFilter: ["disabled"] });
  exportState();
  updateBudget();
  cleanups.push(() => {
    clearTimeout(timer);
    clearTimeout(busyTimer);
    observer.disconnect();
    controller.abort();
    for (const el of [dialog, chooser, modeHint, toolbar, budget]) el.remove();
  });
}
