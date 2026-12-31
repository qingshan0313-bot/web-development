import { tools, searchTools, categories } from "./tool-catalog.js";
import { toolGlyph, frameLandscape } from "./workbench-art.js";

const defaults = ["chat-simulator", "endcard", "mix-sheet", "preflight"];
const launchKey = "frame.launchers.v1", viewKey = "frame.catalog.view";
const sheet = { id: "mix-sheet", name: "按表出片", category: "batch" };
const routes = new Map([sheet, ...tools].map(tool => [tool.id, tool]));
export function readLaunchers(value) {
  try {
    const list = JSON.parse(value);
    if (Array.isArray(list) && list.length === 4 && new Set(list).size === 4 &&
        list.every(id => routes.has(id))) return list;
  } catch {}
  return [...defaults];
}

export function matchCommands(query, actions, preferred) {
  const normalize = value => value.normalize("NFKC").toLowerCase().trim();
  const text = normalize(query);
  const terms = text.split(/\s+/);
  const matches = actions.filter(({name, terms: aliases}) =>
    terms.every(term => normalize(name + " " + aliases).includes(term)));
  if (!text) {
    const order = [...new Set([...preferred, ...defaults, ...routes.keys()])].map(id => routes.get(id)).filter(Boolean);
    return [...order.slice(0, 6), ...matches, ...order.slice(6)];
  }
  const results = searchTools(text).map(tool => routes.get(tool.id));
  if (terms.every(term => "按表出片 表格 清单 csv 多语言 批量混剪 mix-sheet".includes(term))) {
    results.unshift(sheet);
  }
  const score = item => normalize(item.name) === text || item.id === text ? 0 :
    terms.every(term => normalize(item.name).includes(term)) ? 1 : 2;
  return [...results, ...matches].sort((a,b) => score(a) - score(b));
}

export function setupWorkbench({ open, recent, favorites, current, blocked, icon, toast, renderRecent }) {
  const $ = selector => document.querySelector(selector);
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => {
    try { localStorage.setItem(key, value); }
    catch { toast("浏览器未允许保存偏好，本次设置只在当前页面有效。"); }
  };
  const shell = $(".app-shell");
  const navigation = $("#home-navigation");
  const recentList = $("#recent-tools");
  const shortcuts = $("#shortcut-shelf");
  $(".intro-art").innerHTML = frameLandscape();
  const compact = matchMedia("(max-width:950px)");
  function arrangeSidebar() {
    const collapsed = shell.classList.contains("fold-rail");
    navigation.setAttribute("aria-expanded", String(!collapsed));
    navigation.title = collapsed ? "显示侧边栏" : "隐藏侧边栏";
    if (compact.matches || collapsed) {
      $(".launchpad").after(shortcuts, recentList);
    } else {
      $(".sidebar-bottom").before(shortcuts, recentList);
    }
    renderRecent();
  }
  shell.classList.toggle("fold-rail", get("frame.home.sidebar") === "closed");
  navigation.onclick = () => {
    const closed = shell.classList.toggle("fold-rail");
    save("frame.home.sidebar", closed ? "closed" : "open");
    arrangeSidebar();
  };
  compact.addEventListener("change", arrangeSidebar);
  arrangeSidebar();

  let launchers = readLaunchers(get(launchKey));
  const edit = $("#launch-settings");
  const quick = $("#quick-open"), search = $("#quick-input"), list = $("#quick-options");
  const mac = /Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform);
  const mod = mac ? "⌘" : "Ctrl";
  for (const key of document.querySelectorAll("[data-command-key]")) key.textContent = mod + " K";
  $(".command-trigger").setAttribute("aria-label", "快速打开 " + mod + " K");
  const keys = [
    ["快速打开工具和操作", mod+" K"], ["搜索当前分类", "/"], ["选择工具", "↑ ↓ ← →"],
    ["跳到首个或末个工具", "Home / End"], ["打开所选工具", "Enter"],
    ["撤销上一步", mod + " Z"], ["重做", mod + " Shift Z"],
    ["退出专注预览或关闭弹窗", "Esc"], ["查看快捷键", "?"],
  ];
  $("#keyboard-map").innerHTML = keys.map(([label, key]) =>
    `<div><dt>${label}</dt><dd><kbd>${key}</kbd></dd></div>`).join("");

  const compactNames = { "chat-simulator":"模拟对话", chat:"打字动画", rename:"批量改名", timer:"计时器" };
  function showLaunchers() {
    $("#launchers").innerHTML = launchers.map(id => {
      const tool = routes.get(id);
      const short = compactNames[id];
      const label = short ? `<span class="launcher-full">${tool.name}</span><span class="launcher-short">${short}</span>` : `<span>${tool.name}</span>`;
      return `<button type="button" data-launch="${id}" class="launcher" title="${tool.name}">
        ${toolGlyph(id)}${label}
      </button>`;
    }).join("");
  }
  function setView(view) {
    const mode = view === "list" ? "list" : "grid";
    $("#tool-grid").dataset.view = mode;
    for (const button of document.querySelectorAll(".view-picker button[data-view]"))
      button.setAttribute("aria-pressed", String(mode === button.dataset.view));
  }
  $("#launch-fields").innerHTML = defaults.map((id, index) =>
    `<label><span>入口 ${index + 1}</span><select>${Array.from(routes.values(), tool =>
      `<option value="${tool.id}">${tool.name}</option>`).join("")}</select></label>`).join("");
  const selects = [...edit.querySelectorAll("select")];
  function editSlots(ids) {
    selects.forEach((field, index) => {
      field.value = field.dataset.last = ids[index];
    });
  }
  for (const field of selects) field.onchange = () => {
    const other = selects.find(el => el !== field && el.value === field.value);
    if (other) other.value = other.dataset.last = field.dataset.last;
    field.dataset.last = field.value;
  };
  $("#launch-default").onclick = () => editSlots(defaults);
  edit.querySelector("form").onsubmit = event => {
    if (event.submitter?.value !== "save") return;
    launchers = selects.map(field => field.value);
    showLaunchers();
    save(launchKey, JSON.stringify(launchers));
  };
  window.addEventListener("storage", ({key}) => {
    if (key === launchKey || key === null) {
      launchers = readLaunchers(get(launchKey));
      showLaunchers();
    }
    if (key === viewKey || key === null) setView(get(viewKey));
  });

  const command = (name, glyph, terms, selector) => ({ name, glyph, terms, run: () => $(selector).click() });
  function commands() {
    const actions = [
      command("导入素材", "plus", "添加 文件 上传", "[data-import]"),
      command("素材库", "folder", "本页 复用 文件", ".library-trigger"),
      command("导出记录", "download", "重新下载 最近 临时 成品", ".exports-trigger"),
      command("Ad Spark 创意助手", "spark", "图片 视频 生成 AI", "#spark-open"),
      command("键盘快捷键", "keyboard", "帮助 按键", "[data-action=shortcuts]"),
      command("使用说明", "help", "帮助 help", "[data-action=help]"),
    ];
    if (current()) {
      actions.unshift(command("返回工作台", "back", "首页 全部工具", "[data-action=home]"));
      if ($("#editor-focus").offsetWidth)
        actions.push(command($("#editor-focus").textContent.trim(), "expand", "专注 画布", "#editor-focus"));
      if ($("[data-account-preset-open]")?.offsetWidth)
        actions.push(command("账号预设", "tune", "保存 载入 恢复 导入 导出", "[data-account-preset-open]"));
    } else {
      actions.push(command("自定义快捷入口", "tune", "首页 排序", "[data-action=customize]"));
    }
    return actions;
  }
  let results = [], selected = 0;
  function highlight(index, scroll = true) {
    if (!results.length) return;
    selected = (index + results.length) % results.length;
    list.querySelector('[aria-selected="true"]')?.setAttribute("aria-selected", "false");
    const el = list.children[selected];
    el.setAttribute("aria-selected", "true");
    search.setAttribute("aria-activedescendant", el.id);
    if (scroll) el.scrollIntoView({ block: "nearest" });
  }
  function update() {
    results = matchCommands(search.value, commands(), [...recent(), ...favorites(), ...launchers]);
    list.innerHTML = results.map(({id, name, category, glyph}, i) => {
      const note = id === current() ? "当前工具" : recent().includes(id) ? "最近使用" :
        favorites().has(id) ? "我的收藏" : categories.find(item => item.id === category)?.name || "操作";
      return `<div id="quick-option-${i}" data-index="${i}" role="option" aria-selected="false">
        ${id ? toolGlyph(id) : `<span class="action-icon">${icon(glyph)}</span>`}
        <strong>${name}</strong><small>${note}</small><span class="quick-enter">↵</span>
      </div>`;
    }).join("") || '<p role="status">没有匹配项，请换一个关键词。</p>';
    search.removeAttribute("aria-activedescendant");
    list.scrollTop = 0;
    highlight(0, false);
  }
  function choose(index) {
    const item = results[index];
    if (!item || blocked()) return;
    quick.close();
    if (item.run) item.run();
    else open(item.id);
  }
  function showQuick() {
    if (blocked() || document.querySelector("dialog[open]")) return;
    search.value = "";
    quick.showModal();
    update();
    search.focus();
  }
  search.oninput = update;
  search.onkeydown = event => {
    if (event.isComposing || event.keyCode === 229 || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") { event.preventDefault(); choose(selected); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      highlight(selected + (event.key === "ArrowDown" ? 1 : -1));
    }
  };
  list.onpointermove = event => {
    const item = event.target.closest("[data-index]");
    if (item && event.pointerType !== "touch") highlight(+item.dataset.index, false);
  };
  list.onclick = event => {
    const item = event.target.closest("[data-index]");
    if (item) choose(+item.dataset.index);
  };
  quick.querySelector("button").onclick = () => quick.close();

  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || blocked()) return;
    const { launch, view, action } = button.dataset;
    if (launch) open(launch, button);
    if (view && button.closest(".view-picker")) { setView(view); save(viewKey, view); }
    if (action === "command") showQuick();
    if (action === "customize") { editSlots(launchers); edit.showModal(); }
    if (action === "shortcuts") $("#keyboard-help").showModal();
  });
  function shortcut(event) {
    if (event.isComposing || event.defaultPrevented || event.altKey || blocked() ||
        document.querySelector("dialog[open]")) return;
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      showQuick();
    } else if (event.key === "?" && !event.ctrlKey && !event.metaKey &&
        !event.target.closest("input,select,textarea,[contenteditable]")) {
      event.preventDefault();
      $("#keyboard-help").showModal();
    }
  }
  document.addEventListener("keydown", shortcut);
  showLaunchers();
  setView(get(viewKey));
  return { shortcut };
}
