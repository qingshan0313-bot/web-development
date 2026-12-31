import { mountEditorWorkspace } from "./editor-workspace.js";
import { mediaWindow, paintMedia } from "./media-slot.js";
import { categories, tools, searchTools, readToolIds, rememberTool } from "./tool-catalog.js";
import { endcardScenes, addFrameMaterial, sharedFrameMaterials } from "./endcard-scenes.js";
import { setupEndcard } from "./endcard-ui.js";
import { setupPlayable } from "./playable.js";
import { accountPresetControlIds, normalizeAccountPreset } from "./account-preset-model.js";
import { setupAccountPresetUI } from "./account-preset-ui.js";
import { copyUndoState, createUndoHistory } from "./undo-history.js";
import { download, zipFiles, loadImage, canvasBlob } from "./media.js";
import {
  loadVideo,
  disposeVideo,
  drawComposition,
  exportVideo,
} from "./video.js";
import { setupChatEditor } from "./chat-ui.js";
import { setupChoiceEditor } from "./choice-ui.js";
import { setupMixEditor } from "./mix-ui.js";
import { setupSmartEditor } from "./smart-ui.js";
import { formatTime, parseTime, subtitleIssues, shiftSubtitles, replaceSubtitleText, subtitleFile, languageFiles } from "./subtitle-model.js";
import { setupPreflight } from "./preflight-ui.js";
import {
  VIDEO_FORMATS,
  exportCanvasVideo,
  videoFilename,
} from "./video-export.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const chatStartupTemplate = $(".reference-chat-loading")?.cloneNode(true);
const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  layers: "m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5",
  video: "M3 5h14v14H3zM17 9l4-3v12l-4-3M8 9l5 3-5 3z",
  image: "M3 3h18v18H3zM3 16l6-6 5 5 3-3 4 4M15 7h.01",
  folder: "M3 6h7l2 3h9v11H3zM3 6V4h6l2 2",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z",
  shield: "M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zM8 12l3 3 5-6",
  help: "M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4M12 16h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-2 4 6 6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  close: "m6 6 12 12M6 18 18 6",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6",
  download: "M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5",
  play: "m8 5 11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  rewind: "M5 5v14m14-14L8 12l11 7z",
  refresh: "M20 8V3l-3 3A8 8 0 1 0 3 14M20 3h-5",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",
  check: "m5 12 4 4L19 6",
  plus: "M12 4v16M4 12h16",
  copy: "M8 8h12v13H8zM16 8V3H3v13h5",
  timer:
    "M9 2h6M12 2v3M18 7l2-2M12 9v5l3 2M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.grid}"/></svg>`;
const hydrateIcons = (root = document) =>
  $$("[data-icon]", root).forEach(
    (el) => (el.innerHTML = icon(el.dataset.icon)),
  );
function artwork(id) {
  const files = ["素材_001.mp4", "素材_002.mp4", "素材_003.mp4"];
  return {
    compose:
      '<div class="mini-screen"><div class="mini-mountain"></div><div class="mini-ruler"></div><div class="mini-phone"></div></div>',
    mix: `<div class="mix-card-art"><div><span>01 / HOOK</span>${icon("play")}</div>${icon("plus")}<div><span>02 / VIDEO</span>${icon("video")}</div></div>`,
    preflight: `<svg class="tool-vignette" viewBox="0 0 240 120" aria-hidden="true">
      <g transform="rotate(-7 88 60)">
        <rect x="53" y="17" width="74" height="90" rx="10" fill="white" stroke="#ccd1da"/>
        <rect x="60" y="24" width="60" height="64" rx="6" fill="#dce8ff" stroke="none"/>
        <path d="M84 46l16 10-16 10z" fill="#487cff" stroke="none"/>
        <path d="M62 96h47" stroke="#bdc9df" stroke-width="3"/>
      </g>
      <g class="floating-detail">
        <rect x="106" y="29" width="84" height="72" rx="10" fill="white" stroke="#dce0e9"/>
        <path d="M120 46l4 4 7-8m-11 23 4 4 7-8m-11 23 4 4 7-8" stroke="#1265ff" stroke-width="2.5"/>
        <path d="M141 47h34m-34 19h24m-24 19h30" stroke="#cdd6e5" stroke-width="4"/>
      </g></svg>`,
    rename: `<div class="rename-rows">${files.map((x) => `<div class="rename-row">${icon("file")}<span>${x}</span><em>✓</em></div>`).join("")}</div>`,
    smart: `<div class="rename-rows">${["读取画面 · 提取字段", "US_261115_QS_01.mp4", "命名就绪 · 保留原文件"].map((text, index) => `<div class="rename-row">${icon(index === 0 ? "image" : "file")}<span>${text}</span><em>${index === 0 ? "✦" : "✓"}</em></div>`).join("")}</div>`,
    subtitles: `<div class="subtitle-art"><div class="subtitle-wave">${Array.from({ length: 29 }, (_, i) => `<i style="height:${8 + Math.sin(i * 1.9) ** 2 * 23}px"></i>`).join("")}</div><div class="subtitle-line"><b>00:01</b><span>把每一个瞬间</span></div><div class="subtitle-line"><b>00:04</b><span>都变成值得记录的故事</span></div></div>`,
    chat: '<div class="chat-art"><div class="chat-bubble">今天，也要去看风景吗？</div><div class="chat-bubble reply">当然，出发吧。</div><div class="chat-bubble"><span class="typing-dots"><i></i><i></i><i></i></span></div></div>',
    timer:
      '<div class="timer-art"><span class="timer-digit">0</span><span class="timer-digit">0</span><span class="timer-colon">:</span><span class="timer-digit">1</span><span class="timer-digit">0</span></div>',
    "chat-simulator": `<svg class="tool-vignette" viewBox="0 0 240 120" fill="none">
      <g transform="rotate(-8 86 60)">
        <rect x="56" y="10" width="61" height="100" rx="13" fill="#24262c"/>
        <rect x="59" y="13" width="55" height="94" rx="10" fill="white"/>
        <path d="M81 18h11" stroke="#24262c" stroke-width="3" stroke-linecap="round"/>
        <circle cx="86" cy="39" r="12" fill="#dae8ff"/>
        <path d="M78 46q8-11 16 0a11 11 0 0 1-16 0" fill="#669cff"/>
        <circle cx="86" cy="36" r="4.5" fill="#669cff"/>
        <path d="M70 60h32M70 68h20M70 92h32" stroke="#e0e3e9" stroke-width="4" stroke-linecap="round"/>
      </g>
      <g class="floating-detail">
        <path fill="white" d="M105 28h53a12 12 0 0 1 0 24h-48l-13 5 1-7a12 12 0 0 1 7-22"/>
        <path d="M107 40h29m6 0h12" stroke="#a3abbb" stroke-width="4" stroke-linecap="round"/>
        <path fill="#1265ff" d="M128 60h50a12 12 0 0 1 8 21l1 8-14-5h-45a12 12 0 0 1 0-24"/>
        <path d="M130 72h23" stroke="white" stroke-width="4" stroke-linecap="round"/>
        <path d="m163 72 3 3 6-6m-1 6 6-6" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="91" y="84" width="33" height="17" rx="8.5" fill="white"/>
        <path d="M101 92.5h.1m6 0h.1m6 0h.1" stroke="#929bac" stroke-width="3.5" stroke-linecap="round"/>
      </g>
    </svg>`,
    endcard: `<svg class="tool-vignette" viewBox="0 0 240 120" fill="none">
      <g transform="rotate(-6 100 55)">
        <rect x="36" y="24" width="119" height="70" rx="8" fill="#292c33"/>
        <path d="M44 29h102M44 89h102" stroke="#fff" stroke-width="3" stroke-dasharray="5 6"/>
        <path fill="#d9e6fc" d="M41 34h109v50H41z"/>
        <circle cx="66" cy="47" r="7" fill="white"/>
        <path fill="#a2bdeb" d="m41 74 26-16 22 14 33-29 28 18v23H41z"/>
        <path fill="#648dd6" d="m41 80 11-7 20 6 26-18 52 21v2H41z"/>
      </g>
      <g class="floating-detail" transform="rotate(6 158 62)">
        <rect x="128" y="16" width="60" height="91" rx="10" fill="white"/>
        <rect x="142" y="29" width="32" height="32" rx="9" fill="#1265ff"/>
        <path fill="white" d="M158 56q-17-12-8-17 4-2 8 3 4-5 8-3 9 5-8 17"/>
        <path d="M142 70h32" stroke="#434955" stroke-width="4" stroke-linecap="round"/>
        <path d="M148 77h20" stroke="#c4c9d2" stroke-width="3" stroke-linecap="round"/>
        <path d="M158 84v10m-4-4 4 4 4-4m-11 5v2h14v-2" stroke="#1265ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`,
    playable: `<svg class="tool-vignette" viewBox="0 0 240 120" fill="none">
      <path d="M92 60h12q8 0 8-8v-9q0-8 8-8h15" stroke="#aeb6c5" stroke-width="2"/>
      <path d="M92 60h12q8 0 8 8v10q0 8 8 8h15" stroke="#1265ff" stroke-width="2"/>
      <circle cx="111" cy="60" r="4" fill="#1265ff" stroke="white" stroke-width="1.5"/>
      <rect x="37" y="22" width="57" height="76" rx="9" fill="white"/>
      <path d="M46 30h.1m5 0h.1m5 0h.1" stroke="#9ea7b7" stroke-width="3" stroke-linecap="round"/>
      <rect x="42" y="37" width="47" height="55" rx="5" fill="#262b36"/>
      <path d="M60 54v21l16-10.5z" fill="white" stroke="white" stroke-width="3" stroke-linejoin="round"/>
      <rect x="130" y="19" width="62" height="32" rx="9" fill="white"/>
      <rect x="130" y="70" width="62" height="32" rx="9" fill="#1265ff"/>
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="m141 40 5-10 5 10m-8-3h6m11-2h20" stroke="#929bac" stroke-width="2.5"/>
        <path d="M142 81v10h6a2.5 2.5 0 0 0 0-5h-6 5a2.5 2.5 0 0 0 0-5zm18 5h20" stroke="white" stroke-width="2.5"/>
        <path class="floating-detail" d="m178 82 24 10-10 3 6 10-6 3-6-10-5 8z" fill="#20242d" stroke="white" stroke-width="2.5"/>
      </g>
    </svg>`,
    choices: `<div class="choice-art"><div class="choice-line"><b>A</b><i></i></div><div class="choice-line selected"><b>B</b><i></i>${icon("check")}</div><div class="choice-line"><b>C</b><i></i></div></div>`,
    polaroid:
      '<div class="polaroid-art"><div class="polaroid-photo"></div></div><div class="polaroid-art second"><div class="polaroid-photo"></div></div>',
    bubbles: '<div class="bubble-sample">灵感，正在发生。</div>',
    palette: `<div class="palette-art">${'<span class="palette-swatch"></span>'.repeat(5)}</div>`,
  }[id] ?? "";
}

function loadTools(key) {
  try {
    return readToolIds(localStorage.getItem(key));
  } catch {
    return [];
  }
}
function saveTools(key, ids) {
  try {
    if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
    else localStorage.removeItem(key);
  } catch {
    // Keep the in-memory list usable when browser storage is unavailable.
  }
}
const favorites = new Set(loadTools("frame-favorites"));
const recentKey = "frame-recent-tools";
let recent = loadTools(recentKey).slice(0, 4);
let activeCategory = "all",
  expandedCategory = null,
  mobileNavigationOpen = false,
  toastTimeout,
  toolController,
  cleanups = [],
  currentTool = null,
  operationController = null;
const compactNavigation = window.matchMedia("(max-width: 950px)");
const navigationAnimations = new Set();
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(
    () => $("#toast").classList.remove("visible"),
    3500,
  );
}
function renderNavigation() {
  const navigation = $("#navigation");
  const previousPanels = new Map(
    $$(".nav-submenu", navigation)
      .filter((panel) => !panel.hidden)
      .map((panel) => [
        panel.id,
        {
          bounds: panel.getBoundingClientRect(),
          opacity: getComputedStyle(panel).opacity,
        },
      ]),
  );
  for (const animation of navigationAnimations) animation.cancel();
  navigationAnimations.clear();
  const groups = [
    ...categories,
    { id: "favorites", name: "我的收藏", icon: "star" },
  ];
  navigation.innerHTML = groups
    .map((category) => {
      const items = tools.filter(
        (tool) =>
          category.id === "all" ||
          (category.id === "favorites"
            ? favorites.has(tool.id)
            : tool.category === category.id),
      );
      const expandable = category.id !== "all";
      const expanded =
        expandable &&
        expandedCategory === category.id &&
        (!compactNavigation.matches || mobileNavigationOpen);
      const selected = activeCategory === category.id;
      const panelId = `nav-tools-${category.id}`;
      return `${category.id === "favorites" ? '<div class="nav-divider"></div>' : ""}<div class="nav-group">
      <button id="nav-category-${category.id}" class="nav-item ${selected ? "active" : ""}" data-category="${category.id}" aria-label="${category.name}" title="${category.name}" ${selected && !currentTool ? 'aria-current="page"' : ""} ${expandable ? `aria-expanded="${expanded}" aria-controls="${panelId}"` : ""}><span data-icon="${category.icon}"></span><span class="nav-text">${category.name}</span>${category.id === "all" ? "" : `<span class="nav-count">${items.length}</span>`}${expandable ? '<svg class="nav-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>' : ""}</button>
      ${expandable ? `<div id="${panelId}" class="nav-submenu" aria-labelledby="nav-category-${category.id}" ${expanded ? "" : "hidden"}><div class="nav-submenu-heading"><strong>${category.name}</strong><button type="button" data-action="close-navigation" aria-label="关闭工具菜单">${icon("close")}</button></div>${items.length ? items.map((tool) => `<button type="button" class="nav-tool ${selected && currentTool === tool.id ? "active" : ""}" data-nav-tool="${tool.id}" data-nav-category="${category.id}" ${selected && currentTool === tool.id ? 'aria-current="page"' : ""}><span class="nav-tool-dot" aria-hidden="true"></span><span>${tool.name}</span></button>`).join("") : '<p class="nav-empty">还没有收藏。<br>点击工具卡片上的星标添加。</p>'}</div>` : ""}
    </div>`;
    })
    .join("");
  hydrateIcons(navigation);
  positionNavigationMenu();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const panel of $$(".nav-submenu", navigation)) {
    const previous = previousPanels.get(panel.id);
    const opening = !panel.hidden;
    if (!opening && !previous) continue;
    const height = opening ? panel.getBoundingClientRect().height : 0;
    if (opening && previous && Math.abs(previous.bounds.height - height) < 1)
      continue;
    if (!opening) {
      panel.hidden = false;
      panel.inert = true;
      panel.setAttribute("aria-hidden", "true");
      if (compactNavigation.matches) {
        panel.style.setProperty("--nav-menu-left", `${previous.bounds.left}px`);
        panel.style.setProperty("--nav-menu-top", `${previous.bounds.top}px`);
        panel.style.setProperty(
          "--nav-menu-width",
          `${previous.bounds.width}px`,
        );
      }
    }
    const keyframes = compactNavigation.matches
      ? [
          {
            opacity: previous?.opacity || 0,
            transform: previous ? "translateX(0)" : "translateX(-8px)",
          },
          {
            opacity: opening ? 1 : 0,
            transform: opening ? "translateX(0)" : "translateX(-8px)",
          },
        ]
      : [
          {
            height: `${previous?.bounds.height || 0}px`,
            opacity: previous?.opacity || 0,
            overflow: "hidden",
          },
          {
            height: `${height}px`,
            opacity: opening ? 1 : 0,
            overflow: "hidden",
          },
        ];
    const animation = panel.animate(keyframes, {
      duration: opening ? 240 : 190,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    });
    navigationAnimations.add(animation);
    animation.finished
      .then(() => {
        if (!opening && panel.isConnected) panel.hidden = true;
      })
      .catch(() => {})
      .finally(() => navigationAnimations.delete(animation));
  }
}
function positionNavigationMenu() {
  if (!compactNavigation.matches || !mobileNavigationOpen || !expandedCategory)
    return;
  const menu = $(`#nav-tools-${expandedCategory}`);
  const trigger = $(`#nav-category-${expandedCategory}`);
  if (!menu || !trigger) return;
  const left = Math.round($(".sidebar").getBoundingClientRect().right + 8);
  menu.style.setProperty("--nav-menu-left", `${left}px`);
  menu.style.setProperty(
    "--nav-menu-width",
    `${Math.max(0, Math.min(264, window.innerWidth - left - 12))}px`,
  );
  const top = Math.max(
    12,
    Math.min(
      trigger.getBoundingClientRect().top,
      window.innerHeight - menu.offsetHeight - 12,
    ),
  );
  menu.style.setProperty("--nav-menu-top", `${top}px`);
}
function closeNavigationMenu(restoreFocus = false) {
  if (!mobileNavigationOpen) return;
  const category = expandedCategory;
  mobileNavigationOpen = false;
  renderNavigation();
  if (restoreFocus) $(`#nav-category-${category}`)?.focus();
}
function renderRecent() {
  const visible = activeCategory === "all" && !$("#search").value.trim() && recent.length > 0;
  $("#recent-tools").hidden = !visible;
  $("#recent-list").innerHTML = visible ? recent.map((id) => {
    const name = tools.find((tool) => tool.id === id).name;
    return `<span class="recent-item"><button type="button" data-recent-tool="${id}">${name}</button><button type="button" data-remove-recent="${id}" aria-label="从最近使用移除${name}" title="从最近使用移除">×</button></span>`;
  }).join("") : "";
}
window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== recentKey) return;
  const focused = document.activeElement;
  const restore = $("#recent-list").contains(focused);
  recent = loadTools(recentKey).slice(0, 4);
  renderRecent();
  if (restore) {
    const key = focused.dataset.removeRecent ? "removeRecent" : "recentTool";
    const buttons = $$("#recent-list button");
    (buttons.find(button => button.dataset[key] === focused.dataset[key]) || buttons[0] || $("#search")).focus({preventScroll:true});
  } else if (!recent.length && focused.matches('[data-action="clear-recent"]')) {
    $("#search").focus({preventScroll:true});
  }
});
function renderTools(updateNavigation = true) {
  $("#tool-total").textContent = String(tools.length);
  const query = $("#search").value.trim();
  const matches = searchTools(query);
  const resultsFor = (category) => matches.filter((tool) =>
    category === "all" || category === tool.category ||
    (category === "favorites" && favorites.has(tool.id)),
  );
  const visible = resultsFor(activeCategory);
  const filters = [...categories, { id: "favorites", name: "我的收藏" }];
  const categoryName = filters.find((c) => c.id === activeCategory).name;
  $("#section-title").innerHTML =
    activeCategory === "all" && !query
      ? categoryName
      : `${categoryName} <span id="tool-count">${visible.length}</span>`;
  if (!currentTool) $("#breadcrumb-current").textContent = categoryName;
  $("#filters").innerHTML = filters.map(({ id, name }) => {
    const active = activeCategory === id;
    const count = query ? ` <span>${resultsFor(id).length}</span>` : "";
    return `<button type="button" class="filter${active ? " active" : ""}" data-category="${id}" aria-pressed="${active}">${id === "all" ? "全部" : name}${count}</button>`;
  }).join("");
  renderRecent();
  $("#search-status").textContent = `${categoryName}，找到 ${visible.length} 个工具`;
  $("#search-shortcut").textContent = query && visible.length ? "↵" : "/";
  $("#tool-grid").innerHTML = visible
    .map(
      (t) =>
        `<article class="tool-card"><button class="favorite ${favorites.has(t.id) ? "active" : ""}" data-favorite="${t.id}" aria-label="${favorites.has(t.id) ? "取消收藏" : "收藏"}${t.name}" aria-pressed="${favorites.has(t.id)}">${icon("star")}</button><button class="card-open" data-open="${t.id}"><div class="card-art art-${t.id}" aria-hidden="true">${artwork(t.id)}</div><div class="card-content"><div class="card-title-line"><h3>${t.name}</h3>${t.tag ? `<span class="card-tag">${t.tag}</span>` : ""}</div><p>${t.description}</p><div class="card-footer"><span>${t.meta}</span>${icon("arrow")}</div></div></button></article>`,
    )
    .join("");
  $("#empty-state").hidden = visible.length > 0;
  const elsewhere = !visible.length && matches.length > 0 && Boolean(query);
  $("#empty-title").textContent = query ? "没有匹配的工具" : "这里暂时没有工具";
  $("#empty-text").textContent = elsewhere
    ? `其他分类中有 ${matches.length} 个匹配的工具。`
    : activeCategory === "favorites" && !query
      ? "点击工具卡片右上角的星标，把常用工具留在这里。"
      : "试试其他关键词，或切换分类。";
  const reset = $("#empty-state button");
  reset.textContent = elsewhere ? "查看全部匹配" : query ? "清空搜索" : "返回工作台";
  reset.dataset.action = elsewhere ? "all-matches" : query ? "clear-query" : "reset-search";
  if (updateNavigation) renderNavigation();
}
const undoHistory = createUndoHistory();
const toolStates = new Map();
let undoEditor = null;
let recordingUndo = false;

function syncUndoButton() {
  const button = $("#undo");
  const latest = undoHistory.latest;
  button.disabled = !latest || Boolean(operationController);
  button.title = latest
    ? `撤销${tools.find(({ id }) => id === latest.tool).name}的上一步（Ctrl / ⌘ + Z）`
    : "撤销（Ctrl / ⌘ + Z）";
}

const settingsControls =
  "#settings input[id]:not([type=file]):not([type=password]), #settings textarea[id], #settings select[id]";

function registerUndo({ capture = () => null, restore = () => {}, controls, preset = {} }) {
  const fields = controls ? $$(controls) : [];
  const readFields = () => fields.map((field) =>
    field.type === "checkbox" ? field.checked : field.value,
  );
  let previousFields = readFields();
  const tool = currentTool;
  const controlIds = accountPresetControlIds(tool);
  const presetFields = fields.filter(({ id }) => controlIds.includes(id));
  undoEditor = {
    capturePreset: () => normalizeAccountPreset(tool, {
      controls: Object.fromEntries(presetFields.map((field) => [
        field.id, field.type === "checkbox" ? field.checked : field.value,
      ])),
      ...preset.capture?.(),
    }),
    applyPreset(state) {
      const normalized = normalizeAccountPreset(tool, state);
      const model = preset.apply ? null : copyUndoState(capture());
      recordEdit(() => {
        for (const field of presetFields) {
          if (!Object.hasOwn(normalized.controls || {}, field.id)) continue;
          const value = normalized.controls[field.id];
          if (field.type === "checkbox") field.checked = value;
          else field.value = value;
        }
        if (preset.apply) preset.apply(normalized);
        else restore(model);
      });
    },
    capture: () => ({ model: copyUndoState(capture()), fields: readFields() }),
    before: () => ({ model: copyUndoState(capture()), fields: previousFields }),
    refreshFields: () => { previousFields = readFields(); },
    restore(state) {
      fields.forEach((field, index) => {
        if (field.type === "checkbox") field.checked = state.fields[index];
        else field.value = state.fields[index];
      });
      restore(copyUndoState(state.model));
      previousFields = readFields();
    },
  };
}

function recordEdit(edit, key) {
  const editor = undoEditor;
  if (!editor || recordingUndo) return edit();
  const tool = currentTool;
  const before = editor.before();
  recordingUndo = true;
  try {
    return edit();
  } finally {
    recordingUndo = false;
    if (undoEditor === editor) {
      undoHistory.record(tool, before, editor.capture(), key);
      editor.refreshFields();
      syncUndoButton();
    }
  }
}

// Used when a modal operation owns the editor until its asynchronous work finishes.
function beginUndoEdit() {
  const editor = undoEditor;
  const tool = currentTool;
  const before = editor.capture();
  return () => {
    if (undoEditor !== editor) return;
    undoHistory.record(tool, before, editor.capture());
    syncUndoButton();
  };
}

function undoLastEdit() {
  if (operationController || !undoHistory.latest) return false;
  const { tool, before } = undoHistory.pop();
  if (currentTool !== tool) openTool(tool, activeCategory, before);
  else undoEditor.restore(before);
  syncUndoButton();
  toast(`已撤销${tools.find(({ id }) => id === tool).name}的上一步。`);
  return true;
}

function closeWorkspace() {
  mobileNavigationOpen = false;
  if (currentTool && undoEditor) toolStates.set(currentTool, undoEditor.capture());
  undoEditor = null;
  undoHistory.breakGroup();
  toolController?.abort();
  cleanups.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
  cleanups = [];
  currentTool = null;
  $("#workspace").hidden = true;
  $("#home").hidden = false;
  const breadcrumbTitle = $("#breadcrumb-current");
  breadcrumbTitle.removeAttribute("role");
  breadcrumbTitle.removeAttribute("aria-level");
  breadcrumbTitle.removeAttribute("tabindex");
  $("#processing-label").textContent = "浏览器处理";
  renderTools();
}
function on(element, event, handler) {
  const signal = toolController.signal;
  const track = ["input", "change", "click", "submit", "focusout"].includes(event)
    && $("#workspace").contains(element);
  element.addEventListener(event, track ? (e) => {
    const key = (e.type === "input" || e.type === "change") &&
      e.target.matches('textarea,input:not([type="checkbox"]):not([type="radio"])')
      ? e.target : null;
    const result = recordEdit(() => handler(e), key);
    if (e.type === "change") undoHistory.breakGroup();
    return result;
  } : handler, { signal });
}
function field(label, control, hint = "") {
  return `<label class="field"><span>${label}${hint ? `<small>${hint}</small>` : ""}</span>${control}</label>`;
}
function input(id, value, type = "text", extra = "") {
  return `<input id="${id}" type="${type}" value="${escapeHTML(value)}" ${extra}>`;
}
function select(id, options, value) {
  return `<select id="${id}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(value) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
}
function upload(id, title, hint, accept, multiple = false, compact = false, shape = "source") {
  const kind = multiple ? "batch" : accept.startsWith("audio/") ? "audio"
    : accept.startsWith("image/") ? "image" : accept.startsWith("video/") ? "video" : "file";
  const visual = kind === "image" || kind === "video";
  return `<label data-frame-shape="${visual ? shape : "square"}" data-media-kind="${kind}" class="upload-box ${compact ? "compact" : ""}" tabindex="0" role="button" aria-label="${title}">${mediaWindow(kind)}<strong>${title}</strong><small>${hint}</small><input id="${id}" type="file" accept="${accept}" ${multiple ? "multiple" : ""}></label>`;
}
function exportButton(label = "导出 PNG") {
  return `<button id="export" class="button primary export-button">${icon("download")}${label}</button>`;
}
function canvasPreview(width, height, empty = "", tall = false) {
  return `<div class="preview-surface ${tall ? "tall" : ""}"><canvas id="canvas" width="${width}" height="${height}" aria-label="素材预览"></canvas>${empty ? `<div id="preview-empty" class="preview-empty">${icon("video")}<h3>${empty}</h3><p>选择文件后，画面将在这里呈现。<br>你可以随时调整参数。</p></div>` : ""}</div><div class="preview-caption"><span id="preview-info">${width} × ${height} · 实时预览</span><button id="replay" hidden>${icon("play")}播放预览</button></div>`;
}

function previewTime(seconds) {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  return `${String(Math.floor(tenths / 600)).padStart(2, "0")}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
}

/** One playback clock drives the canvas, transport, and draggable playhead. */
function createAnimationTimeline({ duration, draw, segments, loop = () => false, onPlay, onPause }) {
  const panel = document.createElement("section");
  panel.className = "preview-timeline";
  panel.setAttribute("aria-label", "动画时间线");
  panel.innerHTML = `<div class="timeline-heading"><strong>时间线</strong><span>拖动查看任意时刻</span></div>
    <div class="timeline-transport"><button id="timeline-play" class="timeline-play" aria-label="播放预览" aria-pressed="false">${icon("play")}<span>播放</span></button><button id="timeline-restart" class="timeline-restart" aria-label="回到开头" title="回到开头">${icon("rewind")}</button><div class="timeline-clock"><output id="timeline-current">00:00.0</output><span>/</span><span id="timeline-duration"></span></div></div>
    <input id="timeline-seek" class="timeline-seek" type="range" min="0" step="0.01" value="0" aria-label="时间线进度">
    <div id="timeline-ticks" class="timeline-ticks" aria-hidden="true"></div><div id="timeline-segments" class="timeline-segments"></div>`;
  $(".preview-panel").append(panel);
  const playButton = $("#timeline-play", panel);
  const seekInput = $("#timeline-seek", panel);
  const currentOutput = $("#timeline-current", panel);
  let current = 0,
    playing = false,
    frame = 0,
    previousFrame = 0;
  let segmentElements = [];

  function render() {
    const total = duration();
    current = Math.max(0, Math.min(total, current));
    draw(current);
    seekInput.value = String(current);
    seekInput.style.setProperty("--played", `${(current / total) * 100}%`);
    seekInput.setAttribute(
      "aria-valuetext",
      `${previewTime(current)}，共 ${previewTime(total)}`,
    );
    currentOutput.value = previewTime(current);
    for (const { element, start, end } of segmentElements) {
      element.classList.toggle(
        "active",
        current >= start &&
          (current < end || (current === total && end === total)),
      );
    }
  }

  function updateButton() {
    playButton.innerHTML = `${icon(playing ? "pause" : "play")}<span>${playing ? "暂停" : "播放"}</span>`;
    playButton.setAttribute("aria-label", playing ? "暂停预览" : "播放预览");
    playButton.setAttribute("aria-pressed", String(playing));
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (playing) onPause?.();
    playing = false;
    updateButton();
  }

  function play() {
    if (playing) return;
    if (current >= duration()) current = 0;
    playing = true;
    updateButton();
    previousFrame = performance.now();
    onPlay?.(current);
    render();
    function tick(now) {
      current += (now - previousFrame) / 1000;
      previousFrame = now;
      render();
      if (current >= duration()) {
        pause();
        if (loop()) play();
      } else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function seek(time) {
    pause();
    current = time;
    render();
  }

  function refresh() {
    pause();
    const total = duration();
    seekInput.max = String(total);
    $("#timeline-duration", panel).textContent = previewTime(total);
    $("#timeline-ticks", panel).innerHTML = Array.from(
      { length: 5 },
      (_, i) => `<span>${previewTime((total * i) / 4)}</span>`,
    ).join("");
    let start = 0;
    const list = segments();
    $("#timeline-segments", panel).innerHTML = list
      .map(
        (segment) =>
          `<button class="timeline-segment" style="flex:${segment.length}" title="${escapeHTML(segment.label)}" aria-label="跳转到${escapeHTML(segment.label)}">${escapeHTML(segment.label)}</button>`,
      )
      .join("");
    segmentElements = $$(".timeline-segment", panel).map((element, i) => {
      const segment = { element, start, end: start + list[i].length };
      start = segment.end;
      return segment;
    });
    render();
  }

  on(playButton, "click", () => (playing ? pause() : play()));
  on($("#timeline-restart", panel), "click", () => seek(0));
  on(seekInput, "pointerdown", pause);
  on(seekInput, "input", () => seek(Number(seekInput.value)));
  on($("#timeline-segments", panel), "click", (event) => {
    const segment = segmentElements.find(
      (item) => item.element === event.target.closest(".timeline-segment"),
    );
    if (segment) seek(segment.start);
  });
  on(document, "keydown", (event) => {
    if (
      event.code !== "Space" ||
      event.repeat ||
      operationController ||
      document.querySelector("dialog[open]") ||
      event.target.closest(
        "input, textarea, select, button, a, [contenteditable]",
      )
    )
      return;
    event.preventDefault();
    playing ? pause() : play();
  });
  cleanups.push(pause);
  refresh();
  return { pause, refresh, render, play, seek, getCurrentTime: () => current };
}

function mountTool(id, settings, preview, sidebar = "") {
  $("#workspace").classList.toggle("chat-workspace", id === "chat");
  $("#workspace").classList.toggle("choice-workspace", id === "choices");
  $("#workspace").classList.toggle("mix-workspace", id === "mix");
  $("#workspace").classList.toggle("smart-workspace", id === "smart");
  $("#processing-label").textContent =
    id === "smart" ? "可选 AI 分析" : "浏览器处理";
  const tool = tools.find((t) => t.id === id);
  $("#workspace").innerHTML =
    `<button class="back-button" data-action="back">${icon("arrow")}返回工具台</button><div class="workspace-heading"><div><h1>${tool.name}</h1><p>${tool.subtitle}</p></div><div class="workspace-heading-actions"><span class="workspace-badge">${tool.format}</span>${["choices","playable","endcard","preflight"].includes(id) ? "" : '<button type="button" class="button secondary account-preset-open" data-account-preset-open aria-haspopup="dialog">账号预设</button>'}</div></div><div class="editor-layout"><section class="settings-panel"><div class="panel-heading">创作设置<small>01 / SETTINGS</small></div><div id="settings" class="settings-body">${settings}</div></section><section class="preview-panel"><div class="panel-heading">${["rename", "smart"].includes(id) ? "命名预览" : id === "subtitles" ? "字幕时间轴" : id === "preflight" ? "检查结果" : "作品预览"}<small>02 / PREVIEW</small></div>${preview}</section>${sidebar}</div>`;
  $("#breadcrumb-current").textContent = tool.name;
  $$(".upload-box").forEach((box) => {
    const fileInput = $("input", box);
    on(box, "keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });
    on(box, "dragover", (e) => {
      e.preventDefault();
      box.classList.add("dragover");
    });
    on(box, "dragleave", () => box.classList.remove("dragover"));
    on(box, "drop", (e) => {
      e.preventDefault();
      box.classList.remove("dragover");
      const dt = new DataTransfer();
      [...e.dataTransfer.files]
        .slice(0, fileInput.multiple ? undefined : 1)
        .forEach((f) => dt.items.add(f));
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
}
function previewContext() {
  const canvas = $("#canvas");
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true }) };
}
function number(id, min, max, fallback) {
  const value = Number($(id).value);
  return Math.max(
    min,
    Math.min(max, Number.isFinite(value) ? value : fallback),
  );
}
function font(size, weight = 400) {
  return `${weight} ${size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
}
function rounded(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  String(text)
    .split("\n")
    .forEach((paragraph) => {
      let line = "";
      for (const char of paragraph) {
        if (ctx.measureText(line + char).width > maxWidth && line) {
          lines.push(line);
          line = char;
        } else line += char;
      }
      lines.push(line);
    });
  return lines;
}
function linesText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 30) {
  const lines = wrapText(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return lines.length * lineHeight;
}
function scene(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#c9def2");
  sky.addColorStop(1, "#bdcbde");
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#f3f8ff";
  ctx.beginPath();
  ctx.arc(x + w * 0.75, y + h * 0.25, w * 0.08, 0, Math.PI * 2);
  ctx.fill();
  for (const [color, base, peaks] of [
    [
      "#99b9d4",
      0.85,
      [
        [0, 0.65],
        [0.3, 0.25],
        [0.62, 0.7],
        [0.9, 0.2],
        [1, 0.48],
      ],
    ],
    [
      "#6495bd",
      1,
      [
        [0, 0.9],
        [0.23, 0.55],
        [0.45, 0.86],
        [0.7, 0.45],
        [1, 0.8],
      ],
    ],
    [
      "#346495",
      1,
      [
        [0, 0.88],
        [0.25, 0.74],
        [0.55, 0.96],
        [0.85, 0.76],
        [1, 0.82],
      ],
    ],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    peaks.forEach((p) => ctx.lineTo(x + p[0] * w, y + p[1] * h));
    ctx.lineTo(x + w, y + h * base);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
function coverImage(ctx, image, x, y, w, h) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(
    image,
    x + (w - image.naturalWidth * scale) / 2,
    y + (h - image.naturalHeight * scale) / 2,
    image.naturalWidth * scale,
    image.naturalHeight * scale,
  );
  ctx.restore();
}
function cleanFilename(name) {
  const cleaned =
    name
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
      .replace(/[. ]+$/, "")
      .trim() || "未命名";
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(cleaned)
    ? `_${cleaned}`
    : cleaned;
}
function localDate() {
  const date = new Date();
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}
async function imageFile(file) {
  if (!file || !file.type.startsWith("image/"))
    throw new Error("请选择有效的图片文件。");
  if (file.size > 60 * 1024 * 1024)
    throw new Error("图片过大，请选择小于 60 MB 的图片。");
  return loadImage(file);
}
function errorToast(error) {
  if (error.name !== "AbortError")
    toast(error.message || "处理失败，请换一个文件重试。");
}
async function runOperation(title, action) {
  if (operationController) return;
  operationController = new AbortController();
  syncUndoButton();
  const overlay = document.createElement("div");
  overlay.className = "processing-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", title);
  overlay.innerHTML = `<div class="processing-card"><h3>${title}</h3><p>请保持当前页面在前台，完成后会自动下载。</p><div class="progress"><span id="operation-status">正在准备…</span><div class="progress-track"><div class="progress-fill"></div></div></div><button class="button secondary cancel-button">取消处理</button></div>`;
  document.body.append(overlay);
  const cancel = $("button", overlay);
  cancel.onclick = () => operationController?.abort();
  cancel.focus();
  const oldInert = $(".app-shell").inert;
  $(".app-shell").inert = true;
  const update = (value, label) => {
    $(".progress-fill", overlay).style.width =
      `${Math.max(0, Math.min(1, value)) * 100}%`;
    $("#operation-status", overlay).textContent =
      label || `正在处理 ${Math.round(value * 100)}%`;
  };
  try {
    await action(operationController.signal, update);
    if (!operationController.signal.aborted) toast("已生成文件，下载已开始。");
  } catch (error) {
    if (error.name === "AbortError") toast("已取消处理。");
    else errorToast(error);
  } finally {
    operationController = null;
    syncUndoButton();
    overlay.remove();
    $(".app-shell").inert = oldInert;
    $("#export")?.focus();
  }
}

function setupCompose() {
  const signal = toolController.signal;
  mountTool(
    "compose",
    upload(
      "videos",
      "添加视频",
      "拖入文件，支持多选 · MP4 / MOV / WebM",
      "video/*",
      true,
    ) +
      `<div id="video-files" class="file-list"></div><div id="batch-report" class="setting-hint" role="status" hidden></div>` +
      upload(
        "background",
        "添加背景图片",
        "可选，不添加时使用纯色背景",
        "image/*",
        false,
        true,
      ) +
      `<div id="background-status" class="setting-hint" hidden></div>` +
      field("背景颜色", input("bg-color", "#e8eef8", "color")) +
      field(
        "输出画幅",
        select(
          "resolution",
          [
            ["1280x720", "横屏 · 1280 × 720"],
            ["1920x1080", "横屏 · 1920 × 1080"],
            ["1080x1080", "方形 · 1080 × 1080"],
            ["720x1280", "竖屏 · 720 × 1280"],
          ],
          "1280x720",
        ),
      ) +
      field(
        "画面占比",
        input("video-scale", 92, "range", 'min="30" max="100"'),
        '<span id="scale-value">92%</span>',
      ) +
      field("输出格式", select("video-format", VIDEO_FORMATS, "mp4")) +
      `<label id="video-alpha-control" class="alpha-option" hidden><input id="video-alpha" type="checkbox" checked>透明留边（MOV · Alpha）<small>保留原视频内容，背景图和背景颜色不参与透明导出。</small></label>` +
      `<p class="setting-hint">支持 MP4、MOV 和 WebM，保留原声。批量文件会打包为 ZIP。</p>` +
      exportButton("导出视频"),
    canvasPreview(1280, 720, "为下一段作品，放入素材"),
  );
  const { canvas, ctx } = previewContext();
  let files = [],
    video = null,
    background = null,
    selected = 0,
    loadRevision = 0,
    backgroundRevision = 0,
    backgroundName = "",
    frame = 0;
  let completedResults = [],
    batchFailures = [],
    batchSummary = "";
  function renderBatchReport() {
    const report = $("#batch-report");
    report.hidden = !batchSummary;
    report.innerHTML = `<strong>${escapeHTML(batchSummary)}</strong>${batchFailures.length ? `<ul>${batchFailures.map(({ name, reason }) => `<li><b>${escapeHTML(name)}</b>：${escapeHTML(reason)}</li>`).join("")}</ul>` : ""}${completedResults.length ? `<p><button type="button" class="button secondary" data-download-completed>下载已完成的 ${completedResults.length} 个视频</button></p>` : ""}`;
  }
  async function downloadCompleted(signal, update) {
    if (signal.aborted) throw new DOMException("已取消", "AbortError");
    if (completedResults.length === 1) {
      download(completedResults[0].blob, completedResults[0].name);
      return;
    }
    const archive = await zipFiles(completedResults, {
      signal,
      onProgress: (progress) =>
        update(
          progress,
          `正在打包已完成的视频 · ${Math.round(progress * 100)}%`,
        ),
    });
    if (signal.aborted) throw new DOMException("已取消", "AbortError");
    download(archive, "Frame_视频合集.zip");
  }
  const options = () => {
    const [width, height] = $("#resolution").value.split("x").map(Number);
    return {
      width,
      height,
      bgImage: background,
      bgColor: $("#bg-color").value,
      fit: number("#video-scale", 30, 100, 92) / 100,
      format: $("#video-format").value,
      transparentBackground:
        $("#video-format").value === "mov" && $("#video-alpha").checked,
    };
  };
  const draw = () => {
    const opts = options();
    $("#video-alpha-control").hidden = opts.format !== "mov";
    $(".preview-surface").classList.toggle(
      "is-transparent",
      opts.transparentBackground,
    );
    if (canvas.width !== opts.width || canvas.height !== opts.height) {
      canvas.width = opts.width;
      canvas.height = opts.height;
    }
    if (video && video.readyState >= 2) drawComposition(ctx, video, opts);
    else if (opts.transparentBackground)
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    else {
      ctx.fillStyle = opts.bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    $("#scale-value").textContent = `${$("#video-scale").value}%`;
    $("#preview-info").textContent =
      `${canvas.width} × ${canvas.height} · ${video ? `${Math.round(video.duration)} 秒` : "实时预览"}`;
  };
  const tick = () => {
    if (video && !video.paused) {
      draw();
      frame = requestAnimationFrame(tick);
    }
  };
  const updateFiles = () => {
    $("#video-files").innerHTML = files
      .map(
        (f, i) =>
          `<div class="file-item ${i === selected ? "active" : ""}"><button data-select-video="${i}" aria-label="预览 ${escapeHTML(f.name)}">${icon("play")}</button><span>${escapeHTML(f.name)}</span><small>${(f.size / 1024 / 1024).toFixed(1)}M</small><button data-remove-video="${i}" aria-label="移除 ${escapeHTML(f.name)}">${icon("close")}</button></div>`,
      )
      .join("");
    $("#export").disabled = files.length === 0;
  };
  const showVideo = async (index) => {
    const revision = ++loadRevision;
    cancelAnimationFrame(frame);
    if (video) {
      disposeVideo(video);
      video = null;
    }
    selected = index;
    updateFiles();
    if (!files.length) {
      $("#preview-empty").hidden = false;
      $("#replay").hidden = true;
      draw();
      return;
    }
    try {
      const loaded = await loadVideo(files[index], { signal });
      if (revision !== loadRevision || signal.aborted) {
        disposeVideo(loaded);
        return;
      }
      video = loaded;
      video.muted = true;
      video.currentTime = 0;
      on(video, "loadeddata", draw);
      on(video, "seeked", draw);
      on(video, "ended", () => {
        $("#replay").innerHTML = `${icon("play")}播放预览`;
      });
      $("#preview-empty").hidden = true;
      $("#replay").hidden = false;
      $("#replay").innerHTML = `${icon("play")}播放预览`;
      draw();
    } catch (error) {
      if (revision === loadRevision && !signal.aborted) {
        errorToast(error);
        $("#preview-empty").hidden = false;
      }
    }
  };
  on($("#videos"), "change", async (e) => {
    const added = [...e.target.files].filter(
      (f) =>
        f.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(f.name),
    );
    if (!added.length) {
      toast("请选择视频文件。");
      return;
    }
    files.push(...added);
    e.target.value = "";
    await showVideo(files.length - added.length);
  });
  on($("#video-files"), "click", (e) => {
    const selectButton = e.target.closest("[data-select-video]");
    const remove = e.target.closest("[data-remove-video]");
    if (selectButton) showVideo(Number(selectButton.dataset.selectVideo));
    if (remove) {
      files.splice(Number(remove.dataset.removeVideo), 1);
      showVideo(Math.min(selected, Math.max(0, files.length - 1)));
    }
  });
  function renderBackground() {
    paintMedia($("#background"), background);
    const status = $("#background-status");
    status.hidden = !background;
    status.innerHTML = background
      ? `已添加：${escapeHTML(backgroundName)} <button id="remove-background" class="text-link">移除</button>`
      : "";
  }
  on($("#background"), "change", async (e) => {
    const revision = ++backgroundRevision;
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      const image = await imageFile(file);
      if (signal.aborted || revision !== backgroundRevision) return;
      recordEdit(() => {
        background = image;
        backgroundName = file.name;
        renderBackground();
        draw();
      });
    } catch (error) {
      if (!signal.aborted && revision === backgroundRevision) errorToast(error);
    }
  });
  on($("#settings"), "input", draw);
  on($("#background-status"), "click", (e) => {
    if (!e.target.closest("#remove-background")) return;
    backgroundRevision++;
    background = null;
    $("#background").value = "";
    backgroundName = "";
    renderBackground();
    draw();
  });
  on($("#batch-report"), "click", (e) => {
    if (
      !e.target.closest("[data-download-completed]") ||
      !completedResults.length
    )
      return;
    runOperation("正在下载已完成的视频", downloadCompleted);
  });
  on($("#replay"), "click", async () => {
    if (!video) return;
    if (video.paused) {
      if (video.ended) video.currentTime = 0;
      try {
        await video.play();
        $("#replay").textContent = "暂停预览";
        tick();
      } catch (error) {
        errorToast(error);
      }
    } else {
      video.pause();
      $("#replay").innerHTML = `${icon("play")}播放预览`;
    }
  });
  on($("#export"), "click", () => {
    if (!files.length) {
      toast("请先添加视频。");
      return;
    }
    video?.pause();
    const sourceFiles = [...files];
    const compositionOptions = options();
    completedResults = [];
    batchFailures = [];
    batchSummary = `正在处理 ${sourceFiles.length} 个视频…`;
    renderBatchReport();
    runOperation("正在合成视频", async (signal, update) => {
      const used = new Set();
      try {
        for (let i = 0; i < sourceFiles.length; i++) {
          if (signal.aborted) throw new DOMException("已取消", "AbortError");
          const f = sourceFiles[i];
          try {
            const blob = await exportVideo(f, {
              ...compositionOptions,
              signal,
              onProgress: (p, stage) =>
                update(
                  (i + p) / sourceFiles.length,
                  `${i + 1} / ${sourceFiles.length} · ${f.name} · ${stage || "正在处理"} · ${Math.round(p * 100)}%`,
                ),
            });
            let name = videoFilename(
              `${cleanFilename(f.name.replace(/\.[^.]+$/, ""))}_居中`,
              compositionOptions.format,
            );
            const base = name;
            let duplicate = 2;
            while (used.has(name.toLowerCase()))
              name = `${duplicate++}_${base}`;
            used.add(name.toLowerCase());
            completedResults.push({ name, blob });
          } catch (error) {
            if (signal.aborted || error.name === "AbortError") throw error;
            batchFailures.push({
              name: f.name,
              reason: error.message || "处理失败，请检查文件格式。",
            });
          }
        }
        batchSummary = `处理完成：${completedResults.length} / ${sourceFiles.length} 个成功${batchFailures.length ? `，${batchFailures.length} 个失败` : ""}。`;
        if (!completedResults.length) {
          throw new Error("没有可下载的视频，请查看下方各文件的失败原因。");
        }
        await downloadCompleted(signal, update);
      } catch (error) {
        if (signal.aborted || error.name === "AbortError") {
          batchSummary = `已取消处理，已保留 ${completedResults.length} 个完成的视频。${completedResults.length ? "可点击下方按钮下载。" : ""}`;
        } else if (completedResults.length) {
          batchSummary = `已保留 ${completedResults.length} 个完成的视频，下载未完成：${error.message || "请重试下载。"}`;
        }
        throw error;
      } finally {
        renderBatchReport();
      }
    });
  });
  cleanups.push(() => {
    loadRevision++;
    cancelAnimationFrame(frame);
    if (video) disposeVideo(video);
  });
  updateFiles();
  draw();
  registerUndo({
    controls: settingsControls,
    capture: () => ({ files, selected, background, backgroundName }),
    restore(state) {
      const reload = files.length !== state.files.length ||
        files.some((file, index) => file !== state.files[index]) ||
        selected !== state.selected;
      ({ files, selected, background, backgroundName } = state);
      backgroundRevision++;
      $("#background").value = "";
      renderBackground();
      if (reload) showVideo(selected);
      else draw();
    },
  });
}

function setupRename() {
  mountTool(
    "rename",
    upload(
      "rename-files",
      "添加素材文件",
      "拖入文件，支持任意类型与批量选择",
      "*",
      true,
    ) +
      field("名称前缀", input("prefix", "素材", "text", 'maxlength="80"')) +
      `<div class="field-row">${field("起始序号", input("start", 1, "number", 'min="0" max="999999"'))}${field(
        "序号位数",
        select(
          "digits",
          [
            [2, "2 位 · 01"],
            [3, "3 位 · 001"],
            [4, "4 位 · 0001"],
          ],
          3,
        ),
      )}</div>` +
      field(
        "命名规则",
        select(
          "pattern",
          [
            ["simple", "前缀_序号"],
            ["date", "前缀_日期_序号"],
            ["original", "前缀_原文件名_序号"],
          ],
          "simple",
        ),
      ) +
      `<p class="setting-hint">自动保留扩展名。你也可以直接编辑右侧的新名称。原始文件不会被修改。</p>` +
      exportButton("打包下载 ZIP"),
    `<div id="rename-table" class="rename-table-wrap"></div><div class="preview-caption"><span id="rename-info">等待添加文件</span><button id="clear-files">清空列表</button></div>`,
  );
  let files = [],
    names = [];
  function renameAll(preserveExisting = false) {
    const prefix = cleanFilename($("#prefix").value || "素材");
    const start = Math.floor(number("#start", 0, 999999, 1));
    names = files.map((file, i) => {
      if (preserveExisting && names[i] !== undefined) return names[i];
      const dot = file.name.lastIndexOf(".");
      const extension = dot > 0 ? file.name.slice(dot) : "";
      const original = dot > 0 ? file.name.slice(0, dot) : file.name;
      const sequence = String(start + i).padStart(
        Number($("#digits").value),
        "0",
      );
      const extra =
        $("#pattern").value === "date"
          ? `_${localDate()}`
          : $("#pattern").value === "original"
            ? `_${original}`
            : "";
      return cleanFilename(`${prefix}${extra}_${sequence}`) + extension;
    });
    render();
  }
  function render() {
    $("#export").disabled = !files.length;
    $("#rename-info").textContent = files.length
      ? `${files.length} 个文件 · ${(files.reduce((s, f) => s + f.size, 0) / 1024 / 1024).toFixed(1)} MB`
      : "等待添加文件";
    $("#rename-table").innerHTML = files.length
      ? `<table class="rename-table"><thead><tr><th>#</th><th>原文件名</th><th>新文件名</th></tr></thead><tbody>${files.map((f, i) => `<tr><td>${i + 1}</td><td class="old-name">${escapeHTML(f.name)}</td><td><input data-name-index="${i}" value="${escapeHTML(names[i])}" aria-label="文件 ${i + 1} 的新名称"></td></tr>`).join("")}</tbody></table>`
      : '<div class="list-placeholder">添加文件后，在这里预览新名称。</div>';
  }
  on($("#rename-files"), "change", (e) => {
    files.push(...e.target.files);
    e.target.value = "";
    renameAll(true);
  });
  on($("#settings"), "input", (e) => {
    if (e.target.type !== "file") renameAll();
  });
  on($("#rename-table"), "input", (e) => {
    if (e.target.matches("[data-name-index]"))
      names[Number(e.target.dataset.nameIndex)] = e.target.value;
  });
  on($("#clear-files"), "click", () => {
    files = [];
    names = [];
    render();
  });
  on($("#export"), "click", () => {
    const safeNames = names.map(cleanFilename);
    if (
      new Set(safeNames.map((n) => n.toLowerCase())).size !== safeNames.length
    ) {
      toast("存在重复文件名，请调整后导出。");
      return;
    }
    runOperation("正在打包素材", async (signal, update) => {
      update(0.2, "正在准备文件…");
      await new Promise((r) => setTimeout(r, 30));
      const blob = await zipFiles(
        files.map((blob, i) => ({ name: safeNames[i], blob })),
        {
          signal,
          onProgress: (progress) =>
            update(progress, `正在打包… ${Math.round(progress * 100)}%`),
        },
      );
      if (signal.aborted) throw new DOMException("已取消", "AbortError");
      download(blob, "Frame_重命名素材.zip");
      update(1);
    });
  });
  render();
  registerUndo({
    controls: settingsControls,
    capture: () => ({ files, names }),
    preset: { apply: () => renameAll() },
    restore(state) {
      ({ files, names } = state);
      render();
    },
  });
}

function setupSubtitles() {
  const signal = toolController.signal;
  mountTool(
    "subtitles",
    field(
      "字幕文案",
      '<textarea id="subtitle-source" rows="6" placeholder="每行一条字幕">把每一个瞬间\n都变成值得记录的故事\n现在，就开始吧。</textarea>',
      "每行一条",
    ) +
      field(
        "每条默认时长",
        input(
          "subtitle-duration",
          3,
          "number",
          'min="0.1" max="600" step="0.5"',
        ),
        "秒",
      ) +
      '<button id="generate-subtitles" class="button secondary" style="width:100%">生成时间轴</button><hr class="setting-divider">' +
      upload(
        "srt-file",
        "导入已有 SRT",
        "可选，支持 UTF-8 字幕文件",
        ".srt",
        false,
        true,
      ) +
      `<div class="subtitle-tools">
        <details open><summary>批量校时</summary>
          ${field("偏移量", input("sub-offset", 200, "number", 'step="1"'), "毫秒 · 负数提前")}
          <div class="field-row">
            ${field("从第几条", input("sub-first", "", "number", 'min="1" step="1" placeholder="首条"'))}
            ${field("到第几条", input("sub-last", "", "number", 'min="1" step="1" placeholder="末条"'))}
          </div>
          <button class="button secondary" id="sub-shift">应用偏移</button>
        </details>
        <details><summary>保留时间轴换译文</summary>
          <p class="setting-hint">每行对应一条字幕，条内换行用 \\n。请粘贴已翻译的文案。</p>
          <button class="text-link" id="sub-extract">提取当前文案</button>
          ${field("译文", '<textarea id="sub-translation" rows="5" placeholder="每行一条，顺序须与右侧一致"></textarea>')}
          ${field("文件名后缀", input("sub-language", "", "text", 'maxlength="24" placeholder="如 DE、FR 或 ES"'), "选填")}
          <button class="button secondary" id="sub-replace">只替换文字</button>
          <p class="setting-hint">多语言批量导出时，在上方译文框粘贴表格。首行写 DE、FR、ES 等语言代码，每种语言一列，按制表符分隔。打包保留原时间轴。</p>
          <button class="button secondary" id="sub-zip">打包多语言 SRT</button>
        </details>
        <p class="setting-hint">时间可填秒数或 HH:MM:SS.mmm。范围留空时，整条时间轴一起移动。</p>
      </div>` +
      exportButton("导出 SRT 字幕"),
    '<button type="button" id="sub-issues" hidden></button><div id="subtitle-list" class="subtitle-list"></div><button id="add-subtitle" class="button secondary add-subtitle">添加一条字幕</button><div class="preview-caption"><span id="subtitle-info"></span><span>精确至毫秒</span></div>',
  );
  let rows = [], importRevision = 0;
  function validate() {
    const issues = subtitleIssues(rows);
    const first = issues.findIndex(Boolean);
    const button = $("#sub-issues");
    button.hidden = first === -1;
    button.textContent = first === -1 ? "" : `${issues.filter(Boolean).length} 条待修正 · 第 ${first + 1} 条${issues[first]}，点击定位`;
    $$(".subtitle-row").forEach((node, index) => {
      node.classList.toggle("sub-invalid", Boolean(issues[index]));
      node.title = issues[index];
    });
    return first;
  }
  function locateIssue() {
    const first = validate();
    if (first === -1) return;
    const node = $$(".subtitle-row")[first];
    node.scrollIntoView({ block: "center" });
    $("input", node).focus({ preventScroll: true });
  }
  on($("#sub-issues"), "click", locateIssue);
  on($("#sub-shift"), "click", () => {
    try {
      const from = $("#sub-first"), to = $("#sub-last");
      if (!from.reportValidity() || !to.reportValidity()) return;
      const first = from.value ? from.valueAsNumber : 1;
      const last = to.value ? to.valueAsNumber : rows.length;
      const offset = $("#sub-offset").valueAsNumber;
      rows = shiftSubtitles(rows, offset, first, last);
      render();
      toast(`已将 ${last - first + 1} 条字幕${offset < 0 ? "提前" : "延后"} ${Math.abs(offset)} 毫秒。`);
    } catch (error) { errorToast(error); }
  });
  on($("#sub-extract"), "click", () => {
    const control = $("#sub-translation");
    control.value = rows.map(row => row.text.replaceAll("\n", "\\n")).join("\n");
    control.select();
  });
  on($("#sub-zip"), "click", async () => {
    if (validate() !== -1) return locateIssue();
    try {
      const files = languageFiles(rows, $("#sub-translation").value);
      const archive = await zipFiles(files, { signal });
      if (signal.aborted) return;
      download(archive, "Frame_多语言字幕.zip");
      toast(`已打包 ${files.length} 种语言，原字幕未修改。`);
    } catch (error) { if (!signal.aborted) errorToast(error); }
  });
  on($("#sub-replace"), "click", () => {
    if ($("#sub-translation").value.includes("\t")) return toast("检测到多列译文，请使用打包多语言 SRT。");
    try {
      rows = replaceSubtitleText(rows, $("#sub-translation").value);
      render();
      toast(`已替换 ${rows.length} 条文字，时间轴保持不变。`);
    } catch (error) { errorToast(error); }
  });
  function render() {
    $("#subtitle-list").innerHTML = rows
      .map(
        (row, i) =>
          `<div class="subtitle-row"><span>${String(i + 1).padStart(2, "0")}</span><input data-row="${i}" data-key="start" value="${escapeHTML(row.start)}" aria-label="字幕 ${i + 1} 开始时间"><input data-row="${i}" data-key="end" value="${escapeHTML(row.end)}" aria-label="字幕 ${i + 1} 结束时间"><textarea class="subtitle-text" data-row="${i}" data-key="text" rows="2" aria-label="字幕 ${i + 1} 文字">${escapeHTML(row.text)}</textarea><button data-delete-row="${i}" aria-label="删除字幕 ${i + 1}">${icon("trash")}</button></div>`,
      )
      .join("");
    $("#subtitle-info").textContent = `${rows.length} 条字幕`;
    $("#export").disabled = !rows.length;
    $("#sub-zip").disabled = $("#sub-shift").disabled = $("#sub-replace").disabled = $("#sub-extract").disabled = !rows.length;
    validate();
  }
  function generate() {
    const lines = $("#subtitle-source")
      .value.split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    const duration = number("#subtitle-duration", 0.1, 600, 3);
    rows = lines.map((text, i) => ({
      start: formatTime(i * duration),
      end: formatTime((i + 1) * duration),
      text,
    }));
    render();
  }
  on($("#generate-subtitles"), "click", generate);
  on($("#subtitle-list"), "input", (e) => {
    if (e.target.dataset.row !== undefined)
      rows[Number(e.target.dataset.row)][e.target.dataset.key] = e.target.value;
    validate();
  });
  on($("#subtitle-list"), "click", (e) => {
    const remove = e.target.closest("[data-delete-row]");
    if (remove) {
      rows.splice(Number(remove.dataset.deleteRow), 1);
      render();
    }
  });
  on($("#add-subtitle"), "click", () => {
    const end = rows.length ? parseTime(rows.at(-1).end) : 0;
    const start = Number.isFinite(end) ? end : 0;
    rows.push({
      start: formatTime(start),
      end: formatTime(start + number("#subtitle-duration", 0.1, 600, 3)),
      text: "新字幕",
    });
    render();
    $("#subtitle-list").scrollTop = $("#subtitle-list").scrollHeight;
  });
  on($("#srt-file"), "change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    const revision = ++importRevision;
    try {
      const text = (await file.text())
        .replace(/^\uFEFF/, "")
        .replace(/\r/g, "");
      if (signal.aborted || revision !== importRevision) return;
      const parsed = text
        .split(/\n\s*\n/)
        .filter((s) => s.trim())
        .map((block) => {
          const lines = block.split("\n");
          const timing = lines.findIndex((line) => line.includes("-->"));
          if (timing < 0)
            throw new Error("无法读取 SRT 时间轴，请检查文件格式。");
          const [start, end] = lines[timing].split("-->").map((x) => x.trim());
          if (
            !Number.isFinite(parseTime(start)) ||
            !Number.isFinite(parseTime(end))
          )
            throw new Error("SRT 中有无效的时间格式。");
          return {
            start: start.replace(",", "."),
            end: end.replace(",", "."),
            text: lines
              .slice(timing + 1)
              .join("\n")
              .replace(/\n+$/, ""),
          };
        });
      if (!parsed.length) throw new Error("字幕文件为空。");
      recordEdit(() => {
        rows = parsed;
        render();
      });
      toast(`已导入 ${rows.length} 条字幕。`);
    } catch (error) {
      errorToast(error);
    }
    e.target.value = "";
  });
  on($("#export"), "click", () => {
    if (validate() !== -1) return locateIssue();
    download(
      subtitleFile(rows),
      $("#sub-language").value.trim() ? `Frame_字幕_${cleanFilename($("#sub-language").value)}.srt` : "Frame_字幕.srt",
    );
    toast("SRT 字幕已导出。");
  });
  generate();
  registerUndo({
    controls: settingsControls,
    capture: () => rows,
    preset: {
      capture: () => ({ rows }),
      apply(state) {
        importRevision++;
        rows = state.rows;
        render();
      },
    },
    restore(state) {
      importRevision++;
      rows = state;
      render();
    },
  });
}

function setupPolaroid() {
  const signal = toolController.signal;
  mountTool(
    "polaroid",
    upload(
      "photo",
      "添加你的照片",
      "JPG / PNG / WebP · 可先体验示例",
      "image/*", false, false, "square",
    ) +
      field(
        "照片注释",
        input("caption", "把日子过成喜欢的样子。", "text", 'maxlength="35"'),
      ) +
      field(
        "日期 / 署名",
        input("photo-date", "A LITTLE MOMENT", "text", 'maxlength="35"'),
      ) +
      field("相纸颜色", input("paper-color", "#ffffff", "color")) +
      field("文字颜色", input("photo-text-color", "#475b77", "color")) +
      `<p class="setting-hint">图片自动居中裁切为方形。默认展示内置风景示例。</p>` +
      exportButton(),
    canvasPreview(1080, 1280, "", true),
  );
  const { canvas, ctx } = previewContext();
  let photo = null,
    revision = 0;
  function draw() {
    paintMedia($("#photo"), photo);
    ctx.fillStyle = $("#paper-color").value;
    ctx.fillRect(0, 0, 1080, 1280);
    if (photo) coverImage(ctx, photo, 70, 70, 940, 940);
    else scene(ctx, 70, 70, 940, 940);
    ctx.textAlign = "center";
    ctx.fillStyle = $("#photo-text-color").value;
    ctx.font = font(38);
    linesText(ctx, $("#caption").value, 540, 1098, 940, 48, 2);
    ctx.globalAlpha = 0.5;
    ctx.font = font(19);
    ctx.fillText($("#photo-date").value, 540, 1210);
    ctx.globalAlpha = 1;
  }
  on($("#photo"), "change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    const current = ++revision;
    try {
      const result = await imageFile(file);
      if (current !== revision || signal.aborted) return;
      recordEdit(() => {
        photo = result;
        draw();
      });
    } catch (error) {
      errorToast(error);
    }
  });
  on($("#settings"), "input", draw);
  on($("#export"), "click", async () => {
    try {
      download(await canvasBlob(canvas), "Frame_相纸图.png");
      toast("相纸图已导出。");
    } catch (error) {
      errorToast(error);
    }
  });
  draw();
  registerUndo({
    controls: settingsControls,
    capture: () => (photo),
    restore(state) {
      revision++;
      photo = state;
      draw();
    },
  });
}
function setupBubbles() {
  mountTool(
    "bubbles",
    field(
      "气泡内容",
      '<textarea id="bubble-text" maxlength="100">灵感，正在发生。</textarea>',
      "最多 100 字",
    ) +
      field(
        "气泡方向",
        select(
          "bubble-side",
          [
            ["right", "右侧 · 发出的消息"],
            ["left", "左侧 · 收到的消息"],
          ],
          "right",
        ),
      ) +
      `<div class="field-row">${field("气泡颜色", input("bubble-color", "#dceaff", "color"))}${field("文字颜色", input("bubble-text-color", "#254c88", "color"))}</div>` +
      field(
        "文字大小",
        input("bubble-size", 48, "range", 'min="24" max="64"'),
        "24 – 64 px",
      ) +
      `<p class="setting-hint">棋盘格代表透明区域，不会出现在导出的图片中。适合叠加到视频或设计画面。</p>` +
      exportButton("导出透明 PNG"),
    canvasPreview(1080, 600),
  );
  const { canvas, ctx } = previewContext();
  function draw() {
    ctx.clearRect(0, 0, 1080, 600);
    let size = number("#bubble-size", 24, 64, 48);
    ctx.font = font(size);
    let lines = wrapText(ctx, $("#bubble-text").value || " ", 830);
    while (lines.length * size * 1.5 + 60 > 500 && size > 12) {
      size -= 1;
      ctx.font = font(size);
      lines = wrapText(ctx, $("#bubble-text").value || " ", 830);
    }
    const width = Math.min(
      950,
      Math.max(180, ...lines.map((line) => ctx.measureText(line).width + 100)),
    );
    const height = Math.max(120, lines.length * size * 1.5 + 60);
    const x = (1080 - width) / 2,
      y = (600 - height) / 2;
    const right = $("#bubble-side").value === "right";
    rounded(
      ctx,
      x,
      y,
      width,
      height,
      right ? [36, 36, 8, 36] : [36, 36, 36, 8],
      $("#bubble-color").value,
    );
    ctx.fillStyle = $("#bubble-text-color").value;
    ctx.textAlign = "left";
    lines.forEach((line, i) =>
      ctx.fillText(line, x + 50, y + 45 + size + i * size * 1.5),
    );
  }
  on($("#settings"), "input", draw);
  on($("#export"), "click", async () => {
    if (!$("#bubble-text").value.trim()) {
      toast("先写下一句文字吧。");
      return;
    }
    try {
      download(await canvasBlob(canvas), "Frame_透明气泡.png");
      toast("透明气泡已导出。");
    } catch (error) {
      errorToast(error);
    }
  });
  draw();
  registerUndo({
    controls: settingsControls,
    restore(state) {
      draw();
    },
  });
}

function editorApi() {
  return {
    mountTool,
    canvasPreview,
    field,
    input,
    select,
    upload,
    escapeHTML,
    icon,
    createTimeline: createAnimationTimeline,
    on,
    signal: toolController.signal,
    registerUndo,
    recordEdit,
    beginUndoEdit,
    addCleanup: (cleanup) => cleanups.push(cleanup),
    toast,
    errorToast,
    runOperation,
  };
}

function setupChatAnimation() {
  setupChatEditor(editorApi());
}

function setupMix() {
  return setupMixEditor(editorApi());
}

function setupSmart() {
  return setupSmartEditor(editorApi());
}

function setupTimer() {
  const settings =
    field(
      "倒计时秒数",
      input("timer-seconds", 10, "number", 'min="1" max="60"'),
      "1 – 60 秒",
    ) +
    field(
      "标题",
      input("timer-title", "好事，即将发生。", "text", 'maxlength="24"'),
    ) +
    field(
      "结束文字",
      input("timer-end", "现在，开始吧。", "text", 'maxlength="24"'),
    ) +
    field(
      "画幅",
      select(
        "timer-ratio",
        [
          ["landscape", "横屏 · 1280 × 720"],
          ["portrait", "竖屏 · 720 × 1280"],
        ],
        "landscape",
      ),
    ) +
    `<div class="field-row">${field("背景色", input("timer-bg", "#214b97", "color"))}${field("文字色", input("timer-color", "#eef5ff", "color"))}</div>`;
  mountTool(
    "timer",
    settings +
      field("输出格式", select("animation-format", VIDEO_FORMATS, "mp4")) +
      `<label id="animation-alpha-control" class="alpha-option" hidden><input id="animation-alpha" type="checkbox" checked>透明背景（MOV · Alpha）<small>导出 ProRes 4444，方便叠加在剪辑画面上。</small></label>` +
      `<hr class="setting-divider"><p class="setting-hint">在画面下方播放、暂停或拖动时间线。确认效果后，导出无声 MP4、MOV 或 WebM 动画。</p>` +
      exportButton("导出动画"),
    canvasPreview(1280, 720),
  );
  const { canvas, ctx } = previewContext();
  const duration = () => Math.floor(number("#timer-seconds", 1, 60, 10)) + 1;
  function draw(time = 0) {
    const mov = $("#animation-format").value === "mov";
    const transparent = mov && $("#animation-alpha").checked;
    $("#animation-alpha-control").hidden = !mov;
    $(".preview-surface").classList.toggle("is-transparent", transparent);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const portrait = $("#timer-ratio").value === "portrait";
    const w = portrait ? 720 : 1280,
      h = portrait ? 1280 : 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const seconds = Math.floor(number("#timer-seconds", 1, 60, 10));
    const remaining = Math.max(
      0,
      seconds - Math.floor(Number.isFinite(time) ? time : 0),
    );
    if (!transparent) {
      ctx.fillStyle = $("#timer-bg").value;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = $("#timer-color").value;
    ctx.globalAlpha = 0.5;
    ctx.font = font(15);
    ctx.fillText("MAKE EVERY SECOND COUNT", w / 2, h * 0.26);
    ctx.globalAlpha = 1;
    ctx.font = font(portrait ? 107 : 150, 300);
    ctx.fillText(
      `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`,
      w / 2,
      h * 0.54,
    );
    ctx.globalAlpha = 0.8;
    ctx.font = font(27);
    ctx.fillText(
      remaining === 0 ? $("#timer-end").value : $("#timer-title").value,
      w / 2,
      h * 0.66,
    );
    ctx.globalAlpha = 0.18;
    rounded(ctx, w * 0.3, h * 0.75, w * 0.4, 3, 2, $("#timer-color").value);
    ctx.globalAlpha = 0.85;
    rounded(
      ctx,
      w * 0.3,
      h * 0.75,
      w * 0.4 * (remaining / seconds),
      3,
      2,
      $("#timer-color").value,
    );
    ctx.globalAlpha = 1;
    $("#preview-info").textContent =
      `${canvas.width} × ${canvas.height} · ${duration().toFixed(1)} 秒`;
  }
  const timeline = createAnimationTimeline({
    duration,
    draw,
    segments: () => [
      { label: "倒计时", length: duration() - 1 },
      { label: "结束", length: 1 },
    ],
  });
  on($("#settings"), "input", timeline.refresh);
  on($("#export"), "click", () => {
    timeline.pause();
    const format = $("#animation-format").value;
    const exportDuration = duration();
    runOperation("正在生成动画", async (signal, update) => {
      try {
        const blob = await exportCanvasVideo(canvas, draw, {
          format,
          duration: exportDuration,
          fps: 30,
          videoBitsPerSecond: 6000000,
          signal,
          onProgress: (progress, stage) =>
            update(
              progress,
              stage ||
                `正在生成 ${format.toUpperCase()} 动画 · ${Math.round(progress * 100)}%`,
            ),
        });
        if (signal.aborted) throw new DOMException("已取消", "AbortError");
        download(
          blob,
          videoFilename("Frame_数字计时器", format),
        );
      } finally {
        timeline.render();
      }
    });
  });
  registerUndo({
    controls: settingsControls,
    restore(state) {
      timeline.refresh();
    },
  });
}

function setupPalette() {
  const signal = toolController.signal;
  mountTool(
    "palette",
    upload(
      "palette-image",
      "添加一张图片",
      "从画面中寻找你的配色灵感",
      "image/*",
    ) +
      `<p class="setting-hint">点击右侧图片，拾取任意位置的颜色。点击色卡复制 HEX 色值。</p><label class="field"><span>当前选中色</span><div class="color-row"><input id="picked-color" type="color" value="#285cda" aria-label="当前颜色"><code id="picked-hex">#285CDA</code></div></label><button id="copy-color" class="button secondary" style="width:100%">${icon("copy")}复制当前颜色</button><button type="button" id="copy-palette" class="button secondary" style="width:100%;margin-top:8px">复制全部 HEX</button><hr class="setting-divider"><p class="setting-hint">代表色通过图片像素分组提取。默认展示内置风景示例。</p>` +
      exportButton("导出 PNG 色卡"),
    canvasPreview(1000, 650) +
      `<div id="palette-output" class="palette-output"></div><p class="swatch-help">点击色卡即可复制 · 从左至右按明度排列</p>`,
  );
  const { canvas, ctx } = previewContext();
  let colors = ["#346495", "#6495bd", "#99b9d4", "#c9def2", "#f3f8ff"],
    revision = 0,
    image = null;
  async function copy(value, label = value.toUpperCase()) {
    try {
      await navigator.clipboard.writeText(value.toUpperCase());
      toast(`已复制 ${label}`);
    } catch {
      const area = document.createElement("textarea");
      area.value = value.toUpperCase();
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      toast(
        ok ? `已复制 ${label}` : `色值：${value.toUpperCase()}`,
      );
    }
  }
  function setColor(color) {
    $("#picked-color").value = color;
    $("#picked-hex").textContent = color.toUpperCase();
  }
  function showColors() {
    const empty = !colors.length;
    $("#export").disabled = empty;
    $("#copy-palette").disabled = empty;
    $(".swatch-help").textContent = empty
      ? "没有可提取的代表色，请选择包含不透明区域的图片。"
      : "点击色卡即可复制 · 从左至右按明度排列";
    $("#palette-output").innerHTML = colors
      .map(
        (color) =>
          `<button class="color-chip" data-color="${color}" aria-label="复制色值 ${color}"><i style="background:${color}"></i><span>${color.toUpperCase()}</span></button>`,
      )
      .join("");
  }
  function extract() {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // Cover every preview pixel, including narrow stripes. Pack the three
    // 3-bit channels into a bounded index instead of allocating string keys.
    const groups = new Array(512);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2],
        key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const bucket = groups[key] ??= { r: 0, g: 0, b: 0, count: 0 };
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      bucket.count++;
    }
    const buckets = groups.filter(Boolean).sort((a, b) => b.count - a.count);
    const selected = [];
    for (const bucket of buckets) {
      const color = [bucket.r, bucket.g, bucket.b].map((v) =>
        Math.round(v / bucket.count),
      );
      if (
        selected.every(
          (other) => Math.hypot(...color.map((v, i) => v - other[i])) > 45,
        )
      )
        selected.push(color);
      if (selected.length === 5) break;
    }
    colors = selected
      .sort(
        (a, b) =>
          a[0] * 0.2126 +
          a[1] * 0.7152 +
          a[2] * 0.0722 -
          (b[0] * 0.2126 + b[1] * 0.7152 + b[2] * 0.0722),
      )
      .map(
        (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join(""),
      );
    showColors();
    if (colors[0]) setColor(colors[0]);
  }
  function drawImage() {
    paintMedia($("#palette-image"), image);
    if (!image) {
      canvas.width = 1000;
      canvas.height = 650;
      scene(ctx, 0, 0, 1000, 650);
      $("#preview-info").textContent = "1000 × 650 · 实时预览";
      return;
    }
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    $("#preview-info").textContent =
      `${image.naturalWidth} × ${image.naturalHeight} · 点击图片取色`;
  }
  drawImage();
  showColors();
  $("#canvas").style.cursor = "crosshair";
  on($("#palette-image"), "change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    const current = ++revision;
    try {
      const photo = await imageFile(file);
      if (current !== revision || signal.aborted) return;
      recordEdit(() => {
        image = photo;
        drawImage();
        extract();
      });
    } catch (error) {
      if (!signal.aborted && current === revision) errorToast(error);
    }
  });
  on(canvas, "click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(
        canvas.width - 1,
        Math.max(
          0,
          Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width),
        ),
      ),
      y = Math.min(
        canvas.height - 1,
        Math.max(
          0,
          Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height),
        ),
      );
    const data = ctx.getImageData(x, y, 1, 1).data;
    if (!data[3]) {
      toast("这里完全透明，已保留当前颜色。");
      return;
    }
    setColor(
      "#" +
        [data[0], data[1], data[2]]
          .map((v) => v.toString(16).padStart(2, "0"))
          .join(""),
    );
  });
  on($("#palette-output"), "click", (e) => {
    const chip = e.target.closest("[data-color]");
    if (chip) {
      setColor(chip.dataset.color);
      copy(chip.dataset.color);
    }
  });
  on($("#picked-color"), "input", (e) => setColor(e.target.value));
  on($("#copy-color"), "click", () => copy($("#picked-color").value));
  on($("#copy-palette"), "click", () => copy(colors.join(", "), `全部 ${colors.length} 个色值`));
  on($("#export"), "click", async () => {
    if (!colors.length) return;
    const output = document.createElement("canvas");
    output.width = 1200;
    output.height = 450;
    const context = output.getContext("2d");
    context.fillStyle = "#f7f9fb";
    context.fillRect(0, 0, 1200, 450);
    context.font = font(18, 500);
    context.fillStyle = "#5b7598";
    context.fillText("FRAME / COLOR NOTES", 45, 50);
    const width = 1110 / colors.length;
    colors.forEach((color, i) => {
      context.fillStyle = color;
      context.fillRect(45 + i * width, 85, width, 255);
      context.fillStyle = "#4a5e7a";
      context.font = font(20);
      context.fillText(color.toUpperCase(), 60 + i * width, 388);
    });
    try {
      download(await canvasBlob(output), "Frame_配色色卡.png");
      toast("配色色卡已导出。");
    } catch (error) {
      errorToast(error);
    }
  });
  registerUndo({
    controls: settingsControls,
    capture: () => ({ image, colors }),
    preset: {
      capture: () => ({ colors }),
      apply(state) {
        colors = state.colors;
        showColors();
        setColor($("#picked-color").value);
      },
    },
    restore(state) {
      revision++;
      ({ image, colors } = state);
      drawImage();
      showColors();
      setColor($("#picked-color").value);
    },
  });
}

document.addEventListener("frame:save-shared-material", event => {
 try{addFrameMaterial(event.detail?.file);event.preventDefault();toast("已加入本页共用素材");}
 catch(error){errorToast(error);}
});
window.frameSharedMaterials=()=>sharedFrameMaterials().map(({id,file})=>({id,file}));
function setupChatSimulator() {
  const workspace = $("#workspace");
  workspace.classList.remove("chat-workspace", "choice-workspace", "smart-workspace", "mix-workspace");
  workspace.classList.add("reference-chat-workspace");
  const shell = document.createElement("div");
  shell.className = "reference-chat-mount";
  const loading = chatStartupTemplate.cloneNode(true);
  const status = $("[role=status]", loading);
  const retry = $("[data-retry-chat-load]", loading);
  shell.append(loading);
  workspace.replaceChildren(shell);
  $("#breadcrumb-current").textContent = "应用模拟对话";
  $("#processing-label").textContent = "浏览器处理";
  const signal = toolController.signal;
  let frame, layoutObserver, deadline, slowNotice;
  const clearClocks = () => {
    clearTimeout(deadline);
    clearTimeout(slowNotice);
  };
  function start() {
    clearClocks();
    layoutObserver?.disconnect();
    frame?.remove();
    frame = document.createElement("iframe");
    frame.className = "reference-chat-frame";
    frame.title = "应用模拟对话";
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox");
    frame.setAttribute("aria-busy", "true");
    frame.inert = true;
    loading.hidden = false;
    retry.hidden = true;
    status.textContent = "正在打开 应用模拟对话…";
    frame.src = "./polybuzz-chat/index.html?frame";
    shell.prepend(frame);
    slowNotice = setTimeout(() => {
      status.textContent = "加载比平时慢，正在等待编辑器…";
    }, 4500);
    deadline = setTimeout(() => {
      status.textContent = "没能打开 应用模拟对话，请重试。";
      retry.hidden = false;
    }, 12000);
  }
  window.addEventListener("message", (event) => {
    if (event.origin===location.origin && event.source===frame?.contentWindow && event.data?.type==="frame:add-endcard-shot"){
      const shot=event.data.shot;
      if(shot?.project && ["chat","home"].includes(shot.project.module) && Number.isFinite(shot.start) && Number.isFinite(shot.end) && shot.end>shot.start){
        const list=endcardScenes();
        if(list.length>=20)return toast("尾版最多 20 段，请先删除不用的片段。");
        list.push({...shot,id:crypto.randomUUID()});toast("已加入尾版制作。");
      }
      return;
    }
    if (event.origin !== location.origin || event.source !== frame?.contentWindow ||
        event.data?.type !== "frame:chat-editor-ready" || loading.hidden) return;
    clearClocks();
    const doc = frame.contentDocument;
    // On phones, let Frame own the scroll instead of trapping it in a nested page.
    const fit = () => {
      const height = frame.clientWidth <= 680 ? doc.body.scrollHeight + 2 + "px" : "";
      if (height !== frame.style.height) frame.style.height = height;
    };
    layoutObserver = new ResizeObserver(fit);
    for (const panel of doc.querySelectorAll("body > header, body > main")) {
      layoutObserver.observe(panel);
    }
    frame.inert = false;
    frame.removeAttribute("aria-busy");
    loading.hidden = true;
    fit();
  }, { signal });
  retry.addEventListener("click", start, { signal });
  start();
  cleanups.push(() => {
    clearClocks();
    layoutObserver?.disconnect();
    shell.remove();
    workspace.classList.remove("reference-chat-workspace");
  });
}

function openTool(id, sourceCategory = activeCategory, undoState) {
  const tool = tools.find((item) => item.id === id);
  if (!tool) return;
  activeCategory =
    sourceCategory === "favorites" && favorites.has(id)
      ? "favorites"
      : tool.category;
  expandedCategory = activeCategory;
  closeWorkspace();
  currentTool = id;
  toolController = new AbortController();
  $("#home").hidden = true;
  $("#workspace").hidden = false;
  const editor = ({
    compose: setupCompose,
    preflight: () => setupPreflight(editorApi(), rows => openTool("smart").importChecked(rows)),
    mix: setupMix,
    rename: setupRename,
    smart: setupSmart,
    subtitles: setupSubtitles,
    polaroid: setupPolaroid,
    bubbles: setupBubbles,
    palette: setupPalette,
    chat: setupChatAnimation,
    "chat-simulator": setupChatSimulator,
    timer: setupTimer,
    endcard: () => setupEndcard(editorApi()),
    playable: () => setupPlayable({ mountTool, field, input, select, upload, exportButton, registerUndo, settingsControls, recordEdit, cleanups }),
    choices: () => setupChoiceEditor(editorApi()),
  })[id]();
  const state = undoState || toolStates.get(id);
  toolStates.delete(id);
  if (state && undoEditor) undoEditor.restore(state);
  const presetEditor = undoEditor;
  if (presetEditor && !["playable", "preflight"].includes(id)) setupAccountPresetUI({
    button: $("[data-account-preset-open]", $("#workspace")),
    tool: id,
    title: tool.name,
    inline: id === "smart" && location.hostname.endsWith(".chatgpt.site") ? $("#smart-quick-preset", $("#workspace")) : null,
    signal: toolController.signal,
    capture: presetEditor.capturePreset,
    apply: (settings) => presetEditor.applyPreset(settings),
    toast,
    cleanup: (cleanup) => cleanups.push(cleanup),
  });
  syncUndoButton();
  renderNavigation();
  window.scrollTo({ top: 0, behavior: "instant" });
  const workspace = $("#workspace");
  const oldHeading = $(".workspace-heading", workspace);
  const actions = $(".workspace-heading-actions", workspace);
  const settingsHeading = $(".settings-panel > .panel-heading", workspace);
  if (actions && settingsHeading) {
    $(".workspace-badge", actions)?.remove();
    const namingHelp = $("#smart-help-button", workspace);
    if (namingHelp) actions.prepend(namingHelp);
    if (actions.children.length) {
      actions.classList.add("workspace-tool-actions");
      settingsHeading.classList.add("panel-heading-with-actions");
      settingsHeading.append(actions);
    }
  }
  mountEditorWorkspace(workspace, id, toolController.signal);
  oldHeading?.remove();
  $(".back-button", workspace)?.remove();
  const heading = $("#breadcrumb-current");
  heading.setAttribute("role", "heading");
  heading.setAttribute("aria-level", "1");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  document.title = `${tool.name} — Frame`;
  recent = rememberTool(recent, id);
  saveTools(recentKey, recent);
  history.replaceState(null, "", `#${id}`);
  return editor;
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("button,a");
  if (!target) return;
  if (target.dataset.removeRecent) {
    const index = recent.indexOf(target.dataset.removeRecent);
    if (index < 0) return;
    recent.splice(index, 1);
    saveTools(recentKey, recent);
    renderRecent();
    const remaining = $$("#recent-list [data-remove-recent]");
    (remaining[Math.min(index, remaining.length - 1)] || $("#search")).focus({ preventScroll: true });
    toast("已从最近使用中移除，收藏不受影响。");
    return;
  }
  if (target.dataset.navTool) {
    openTool(target.dataset.navTool, target.dataset.navCategory);
    return;
  }
  if (target.dataset.open || target.dataset.recentTool) {
    openTool(target.dataset.open || target.dataset.recentTool, activeCategory);
    return;
  }
  if (target.dataset.category) {
    const category = target.dataset.category;
    const fromSidebar = Boolean(target.closest("#navigation"));
    const collapse =
      fromSidebar &&
      !currentTool &&
      activeCategory === category &&
      expandedCategory === category &&
      (!compactNavigation.matches || mobileNavigationOpen);
    closeWorkspace();
    activeCategory = category;
    if (category === "all" && fromSidebar) $("#search").value = "";
    expandedCategory = category === "all" || collapse ? null : category;
    mobileNavigationOpen =
      compactNavigation.matches &&
      fromSidebar &&
      Boolean(expandedCategory);
    renderTools();
    if (fromSidebar)
      $(`#nav-category-${category}`)?.focus({ preventScroll: true });
    else $(`#filters [data-category="${category}"]`)?.focus({ preventScroll: true });
    document.title = "Frame — 素材工具台";
    history.replaceState(null, "", location.pathname);
    return;
  }
  if (target.dataset.favorite) {
    const id = target.dataset.favorite;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveTools("frame-favorites", [...favorites]);
    const index = $$("#tool-grid .favorite").indexOf(target);
    renderTools();
    const remaining = $$("#tool-grid .favorite");
    (remaining[Math.min(index, remaining.length - 1)] || $("#empty-state button")).focus({ preventScroll: true });
    return;
  }
  const action = target.dataset.action;
  if (action === "batch-sheet") { openTool("mix").showSheet(); return; }
  if (action === "browse-tools") {
    $("#toolbox").scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    const heading = $("#section-title");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    return;
  }
  if (action === "close-navigation") {
    closeNavigationMenu(true);
    return;
  }
  if (
    action === "back" ||
    action === "home" ||
    target.classList.contains("brand")
  ) {
    e.preventDefault();
    if (action === "home" || target.classList.contains("brand")) {
      activeCategory = "all";
      $("#search").value = "";
    }
    closeWorkspace();
    document.title = "Frame — 素材工具台";
    history.replaceState(null, "", location.pathname);
    if (target.classList.contains("brand"))
      requestAnimationFrame(() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        }),
      );
  }
  if (action === "undo") undoLastEdit();
  if (action === "help") $("#help-dialog").showModal();
  if (action === "close-help") $("#help-dialog").close();
  if (action === "clear-recent") {
    recent = [];
    saveTools(recentKey, recent);
    renderTools(false);
    $("#search").focus({ preventScroll: true });
    toast("已清空最近使用的工具记录。");
  }
  if (action === "clear-query") {
    $("#search").value = "";
    renderTools(false);
    $("#search").focus();
  }
  if (action === "reset-search" || action === "all-matches") {
    activeCategory = "all";
    expandedCategory = null;
    mobileNavigationOpen = false;
    if (action === "reset-search") $("#search").value = "";
    renderTools();
    $("#search").focus();
  }
});
$("#search").addEventListener("input", () => renderTools(false));
$("#search").addEventListener("keydown", (event) => {
  if (event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
  const first = $("#tool-grid .card-open");
  if (event.key === "Escape") {
    event.preventDefault();
    if (event.target.value) {
      event.target.value = "";
      renderTools(false);
    } else event.target.blur();
  } else if (event.key === "ArrowDown" && first) {
    event.preventDefault();
    first.focus();
  } else if (event.key === "Enter" && first && event.target.value.trim()) {
    event.preventDefault();
    first.click();
  }
});
$("#tool-grid").addEventListener("keydown", (event) => {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    $("#search").focus();
    return;
  }
  if (!event.target.matches(".card-open")) return;
  const cards = $$("#tool-grid .card-open");
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    cards[event.key === "Home" ? 0 : cards.length - 1].focus();
    return;
  }
  if (!event.key.startsWith("Arrow")) return;
  const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(" ").length;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
  if (!step) return;
  event.preventDefault();
  const index = cards.indexOf(event.target) + step;
  if (index < 0 && event.key === "ArrowUp") $("#search").focus();
  else if (event.key === "ArrowDown" && index >= cards.length &&
    Math.floor(cards.indexOf(event.target) / columns) < Math.floor((cards.length - 1) / columns))
    cards.at(-1).focus();
  else cards[index]?.focus();
});
document.addEventListener("pointerdown", (event) => {
  if (mobileNavigationOpen && !event.target.closest("#navigation"))
    closeNavigationMenu();
});
document.addEventListener("focusin", (event) => {
  if (mobileNavigationOpen && !event.target.closest("#navigation"))
    closeNavigationMenu();
});
compactNavigation.addEventListener("change", () => {
  mobileNavigationOpen = false;
  renderNavigation();
});
window.addEventListener("resize", positionNavigationMenu);
$("#navigation").addEventListener("scroll", positionNavigationMenu);
document.addEventListener("focusout", () => undoHistory.breakGroup(), true);
document.addEventListener("keydown", (e) => {
  if (!e.defaultPrevented && !e.isComposing && !e.shiftKey && !e.altKey &&
      (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" &&
      !e.target.closest('[contenteditable="true"], input[type="password"], #search, #chat-paste-content, #smart-option-form') &&
      !$("dialog[open]") && undoLastEdit()) {
    e.preventDefault();
    return;
  }
  if (e.key === "Escape" && mobileNavigationOpen) {
    e.preventDefault();
    closeNavigationMenu(true);
    return;
  }
  if (
    e.key === "/" &&
    !currentTool &&
    !e.defaultPrevented && !e.isComposing && !e.altKey && !e.metaKey && !e.ctrlKey &&
    !e.target.isContentEditable && !e.target.matches("input,textarea,select") &&
    !$("dialog[open]")
  ) {
    e.preventDefault();
    $("#search").focus();
  }
  if (e.key === "Escape" && operationController) operationController.abort();
});
function followToolLink() {
  if (operationController) {
    history.replaceState(
      null,
      "",
      currentTool ? `#${currentTool}` : location.pathname,
    );
    return;
  }
  const id = location.hash.slice(1);
  if (id === "mix-sheet") { openTool("mix").showSheet(); return; }
  if (id === currentTool) return;
  if (tools.some((tool) => tool.id === id)) openTool(id);
  else if (currentTool) {
    closeWorkspace();
    document.title = "Frame — 素材工具台";
  }
}
window.addEventListener("hashchange", followToolLink);

// 登录提示不限制本地工具；访客状态仅控制弹窗，不授予账号权限。
(async function initGlobalAuthGate() {
  const dialog = $("#auth-gate-dialog");
  const status = $("#auth-gate-status");
  const googleBtnBox = $("#auth-google-btn-container");
  const profileBox = $("#global-user-profile");
  const avatar = $("#global-user-avatar");
  const userName = $("#global-user-name");
  const logoutBtn = $("#global-logout-btn");
  const loginBtn = $("#global-login-btn");
  const guestBtn = $("#auth-guest-btn");
  if (!dialog) return;

  // Guest access is already local. Only open sign-in on an explicit account action.
  function continueAsGuest() {
    dialog.close();
    loginBtn?.focus();
  }

  function updateProfileUI(user) {
    if (user && (user.name || user.email || user.id)) {
      if (profileBox) profileBox.hidden = false;
      if (loginBtn) loginBtn.hidden = true;
      if (userName) userName.textContent = user.name || user.email || "已登录";
      if (user.picture && avatar) {
        avatar.src = user.picture;
        avatar.hidden = false;
      } else if (avatar) {
        avatar.hidden = true;
      }
      if (dialog.open) dialog.close();
    } else {
      if (profileBox) profileBox.hidden = true;
      if (loginBtn) loginBtn.hidden = false;
    }
  }

  guestBtn?.addEventListener("click", continueAsGuest);
  loginBtn?.addEventListener("click", () => {
    if (!dialog.open) dialog.showModal();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    continueAsGuest();
  });

  const chatGPTBtn = $("#auth-chatgpt-btn");
  let siteAuth = location.hostname.endsWith(".chatgpt.site");
  function siteAuthPath(action) {
    const returnTo = currentTool ? "/#" + currentTool : "/";
    return "/" + action + "-with-chatgpt?return_to=" + encodeURIComponent(returnTo);
  }
  function configureProvider() {
    chatGPTBtn.hidden = !siteAuth;
    googleBtnBox.hidden = siteAuth;
    if (siteAuth) chatGPTBtn.href = siteAuthPath("signin");
  }
  configureProvider();
  chatGPTBtn.addEventListener("click", () => {
    chatGPTBtn.href = siteAuthPath("signin");
  });
  function installSiteLogout() {
    const link = document.createElement("a");
    link.id = logoutBtn.id;
    link.className = logoutBtn.className;
    link.textContent = logoutBtn.textContent;
    link.target = "_top";
    link.href = siteAuthPath("signout");
    link.addEventListener("click", () => { link.href = siteAuthPath("signout"); });
    logoutBtn.replaceWith(link);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {}
      location.reload();
    });
  }

  try {
    const res = await fetch("/api/auth/config", { cache: "no-store" });
    if (!res.ok) throw new Error("无法连接认证服务");
    const data = await res.json();
    siteAuth = data.provider === "chatgpt";
    configureProvider();
    if (siteAuth) {
      if (logoutBtn) installSiteLogout();
      updateProfileUI(data.user);
      return;
    }
    if (data.user) {
      updateProfileUI(data.user);
      return;
    }

    // 未登录时显示登录选择，访客刷新同一个标签页不重复弹出。
    updateProfileUI(null);

    const clientId = data.googleClientId;
    if (clientId) {
      let verifying = false;
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (!window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (resp) => {
            if (!resp?.credential || verifying) return;
            verifying = true;
            status.textContent = "正在验证登录…";
            try {
              const authRes = await fetch("/api/auth/google", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential: resp.credential }),
              });
              const authData = await authRes.json();
              if (!authRes.ok || !authData.user) throw new Error(authData.error || "登录失败");
              buttonResizeObserver.disconnect();
              updateProfileUI(authData.user);
              window.dispatchEvent(new CustomEvent("frame:google-sign-in", {
                detail: { googleClientId: clientId, user: authData.user },
              }));
            } catch (err) {
              status.textContent = err.message || "登录失败，请重试";
              verifying = false;
            }
          },
        });
        let renderedWidth = 0;
        const buttonResizeObserver = new ResizeObserver(() => {
          const width = googleBtnBox.clientWidth;
          if (!width || width === renderedWidth) return;
          renderedWidth = width;
          googleBtnBox.replaceChildren();
          window.google.accounts.id.renderButton(googleBtnBox, {
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "rectangular",
            width,
            locale: "zh-CN",
          });
        });
        buttonResizeObserver.observe(googleBtnBox);
      };
      document.head.appendChild(script);
    } else {
      googleBtnBox.innerHTML = '<span style="font-size:12px;color:#94a3b8;">Google 登录未配置</span>';
    }
  } catch (err) {
    // Keep the workspace accessible if authentication is offline.
    if (loginBtn) loginBtn.hidden = false;
    if (status) status.textContent = "暂时无法连接登录服务，你仍可使用本地工具。";
    console.warn("Auth config check error:", err);
  }
})();
hydrateIcons();
renderTools();
followToolLink();
delete document.documentElement.dataset.chatBoot;

