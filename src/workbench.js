import { tools, searchTools, categories } from "./tool-catalog.js";
import { toolGlyph } from "./workbench-art.js";
import { coverSizes, coverLandscape, cropRect, limit } from "./cover-model.js";

const defaults = ["chat-simulator", "endcard", "mix-sheet", "preflight"];
const homeKey = "frame.home.preferences.v1";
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

export function setupWorkbench({ open, recent, favorites, current, blocked, icon, toast, renderRecent, renderTools }) {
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
  const openCover = setupCoverDemo(open);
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
  const home = $("#home"), showIntro = $("#show-intro"), pinFirst = $("#pinned-first");
  function setPreferences(prefs) {
    home.classList.toggle("compact-home",prefs?.intro === false);
    home.classList.toggle("pinned-first",prefs?.pinned === true);
  }
  function loadPreferences() {
    let prefs;
    try {prefs=JSON.parse(get(homeKey));} catch {}
    setPreferences(prefs);
  }
  loadPreferences();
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

  const compactNames = { covers:"多版封面", "chat-simulator":"模拟对话", chat:"打字动画", rename:"批量改名", timer:"计时器" };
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
  $("#launch-default").onclick = () => {
    editSlots(defaults);
    showIntro.checked=true;
    pinFirst.checked=false;
  };
  edit.querySelector("form").onsubmit = event => {
    if (event.submitter?.value !== "save") return;
    launchers = selects.map(field => field.value);
    showLaunchers();
    const prefs={intro:showIntro.checked,pinned:pinFirst.checked};
    setPreferences(prefs);
    save(launchKey, JSON.stringify(launchers));
    save(homeKey,JSON.stringify(prefs));
    renderTools(false);
  };
  window.addEventListener("storage", ({key}) => {
    if (key === launchKey || key === null) {
      launchers = readLaunchers(get(launchKey));
      showLaunchers();
    }
    if (key === viewKey || key === null) setView(get(viewKey));
    if (key === homeKey || key === null) {
      loadPreferences();
      renderTools(false);
    }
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
      actions.push(command("自定义工作台", "tune", "首页 快捷入口 取景区 收藏置顶 排序", "[data-action=customize]"));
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
    if (action === "customize") {
      editSlots(launchers);
      showIntro.checked=!home.classList.contains("compact-home");
      pinFirst.checked=home.classList.contains("pinned-first");
      edit.showModal();
    }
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
  return { shortcut, openCover };
}

function setupCoverDemo(open) {
  const root = document.querySelector(".cover-demo");
  const gallery = document.querySelector(".demo-ratios");
  let adjusted = false;
  const state = {id:"9x16", x:.535, y:.5, zoom:1};
  const source = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(coverLandscape());
  for (const image of root.querySelectorAll("img")) image.src = source;
  const buttons = coverSizes.map(size => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = size.ratio;
    button.dataset.ratio = size.id;
    button.onclick = () => { adjusted = true; state.id = size.id; draw(); };
    return button;
  });
  gallery.replaceChildren(...buttons);
  const active = () => coverSizes.find(size=>size.id===state.id);
  function draw() {
    const rect = cropRect(1200,500,active(),state);
    state.x = (rect.x+rect.w/2)/1200;
    const offset = Math.round(100*rect.x/(1200-rect.w));
    root.setAttribute("aria-valuenow",offset);
    root.setAttribute("aria-valuetext",active().ratio+"，水平位置 "+offset+"%");
    root.style.setProperty("--crop-left",rect.x/12+"%");
    root.style.setProperty("--crop-width",rect.w/12+"%");
    for (const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.ratio===state.id));
  }
  let drag;
  root.onpointerdown = event => {
    if (!event.isPrimary || event.button!==0) return;
    const bounds = root.getBoundingClientRect();
    const x = (event.clientX-bounds.left)/bounds.width;
    const inside = Math.abs(x-state.x) <= cropRect(1200,500,active(),state).w/2400;
    drag = {bounds,delta:inside ? state.x-x : 0,id:event.pointerId};
    root.setPointerCapture(event.pointerId);
    root.classList.add("dragging");
    if (!inside) { adjusted = true; state.x = x; draw(); }
  };
  root.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    adjusted = true;
    state.x = (event.clientX-drag.bounds.left)/drag.bounds.width + drag.delta;
    draw();
  };
  root.onlostpointercapture = () => { drag = null; root.classList.remove("dragging"); };
  root.onkeydown = event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? .1 : .02;
    const next = {ArrowLeft:state.x-step,ArrowDown:state.x-step,ArrowRight:state.x+step,ArrowUp:state.x+step,Home:0,End:1}[event.key];
    if (!Number.isFinite(next)) return;
    event.preventDefault();
    adjusted = true;
    state.x = limit(next,0,1);
    draw();
  };
  const trigger = document.querySelector(".make-cover");
  function openCover() {
    const editor = open("covers",trigger);
    if (adjusted) editor?.fromDemo?.({...state});
    adjusted = false;
    return editor;
  }
  trigger.onclick = openCover;
  draw();
  return openCover;
}
