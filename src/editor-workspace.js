// The shell owns layout preferences. Keep them out of project history and exports.
export function mountEditorWorkspace(workspace, tool, signal) {
  const app = workspace.closest(".app-shell");
  const navigation = document.querySelector("#editor-navigation");
  const focus = document.querySelector("#editor-focus");
  const layout = workspace.querySelector(".editor-layout");
  const panel = layout?.querySelector(".preview-panel");
  const settings = layout?.querySelector(".settings-panel");
  const desktop = matchMedia("(min-width: 1100px)");
  const read = key => { try { return localStorage.getItem("frame.layout." + key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem("frame.layout." + key, value); } catch {} };
  const listen = (el, event, handler) => el.addEventListener(event, handler, {signal});
  app.classList.add("editing-tool");
  workspace.dataset.tool = tool;

  function setNav(expanded) {
    app.classList.toggle("with-navigation", expanded);
    navigation.setAttribute("aria-expanded", String(expanded));
    navigation.title = expanded ? "收起工具导航" : "展开工具导航";
  }
  setNav(read("navigation") === "open");
  listen(navigation, "click", () => {
    const open = !app.classList.contains("with-navigation");
    setNav(open);
    save("navigation", open ? "open" : "closed");
  });
  focus.hidden = !panel;
  let observer;
  signal.addEventListener("abort", () => {
    observer?.disconnect();
    app.classList.remove("editing-tool", "with-navigation");
    delete workspace.dataset.tool;
    focus.hidden = true;
  }, {once:true});
  if (!panel || !settings) return;

  // Stacked editors keep all fields in document order. A compact jump bar lets
  // touch and keyboard users get back to the canvas without losing their place.
  const jumps = document.createElement("nav");
  jumps.className = "editor-jumps";
  jumps.setAttribute("aria-label","编辑区域");
  jumps.hidden = true;
  const sections = [...layout.children].map(section => {
    const label = section === settings ? "设置" : "工具";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    listen(button,"click",() => {
      section.tabIndex = -1;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:"start",behavior:"instant"});
      markSection();
    });
    return {section,button};
  });
  layout.before(jumps);
  function markSection() {
    if (jumps.hidden) return;
    const available = sections.filter(({section})=>section.offsetHeight);
    const line = jumps.getBoundingClientRect().bottom + 28;
    const visible = item => {
      const rect = item.section.getBoundingClientRect();
      return Math.min(innerHeight,rect.bottom) - Math.max(line,rect.top);
    };
    const largest = available.sort((a,b)=>visible(b)-visible(a))[0];
    for (const item of sections) {
      if (item === largest) item.button.setAttribute("aria-current","location");
      else item.button.removeAttribute("aria-current");
    }
  }
  function arrangeJumps() {
    const stacked = !desktop.matches && Math.abs(settings.getBoundingClientRect().left-panel.getBoundingClientRect().left)<40;
    jumps.hidden = !stacked;
    if (!stacked) return;
    const ordered = sections.filter(({section})=>section.offsetHeight)
      .sort((a,b)=>a.section.getBoundingClientRect().top-b.section.getBoundingClientRect().top);
    if (jumps.children.length !== ordered.length || ordered.some((item,i)=>jumps.children[i]!==item.button))
      jumps.replaceChildren(...ordered.map(item=>item.button));
    markSection();
  }
  listen(window,"scroll",markSection);
  signal.addEventListener("abort",() => jumps.remove(),{once:true});
  function syncPanelLabels() {
    const preview = sections.find(item => item.section === panel);
    const heading = panel.querySelector(".panel-heading");
    if (preview) preview.button.textContent = heading?.firstChild?.textContent.trim() || "预览";
    const focusLabel = layout.classList.contains("ms-view") ? "专注清单" : "专注预览";
    focus.querySelector("span").textContent = layout.classList.contains("preview-only") ? "返回编辑" : focusLabel;
  }
  listen(layout, "frame:panel-label", syncPanelLabels);
  const setFocus = enabled => {
    layout.classList.toggle("preview-only", enabled);
    focus.setAttribute("aria-pressed", String(enabled));
    syncPanelLabels();
    if (enabled) panel.scrollIntoView({block:"start"});
  };
  setFocus(false);
  listen(focus, "click", () => setFocus(!layout.classList.contains("preview-only")));
  listen(document, "keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]") ||
        !layout.classList.contains("preview-only")) return;
    setFocus(false);
    focus.focus({preventScroll:true});
  });
  listen(desktop, "change", () => setFocus(false));

  // Three-column tools own their named tracks. Resize only the shared two-column layout.
  const resizable = layout.children.length === 2;
  const grip = document.createElement("div");
  const key = "settings." + tool;
  let preferred = Number(read(key)) || 0;
  if (resizable) {
    layout.classList.add("split-editor");
    grip.className = "editor-grip";
    grip.tabIndex = 0;
    grip.setAttribute("role", "separator");
    grip.setAttribute("aria-orientation", "vertical");
    grip.setAttribute("aria-label", "调整设置区宽度，左右键微调，双击恢复");
    grip.title = "拖动调整宽度，双击恢复";
    layout.append(grip);
  }
  function measure() {
    arrangeJumps();
    if (!desktop.matches) return;
    panel.classList.toggle("fits-editor", panel.offsetHeight + 90 <= innerHeight);
    if (!resizable || layout.classList.contains("preview-only")) return;
    const w = layout.clientWidth;
    const min = ["playable","endcard","chat","mix"].includes(tool) ? 360 : 310;
    const max = Math.max(min, Math.min(690, Math.floor(w * .48)));
    const base = Math.round(w * (["endcard","smart","mix"].includes(tool) ? .35 : .27));
    const size = Math.min(max, Math.max(min, preferred || Math.min(base, 540)));
    layout.style.setProperty("--settings-width", size + "px");
    grip.setAttribute("aria-valuemin", min);
    grip.setAttribute("aria-valuemax", max);
    grip.setAttribute("aria-valuenow", size);
  }
  function resize(value) {
    preferred = value;
    measure();
    if (value) preferred = Number(grip.getAttribute("aria-valuenow"));
  }
  const persist = () => save(key, String(preferred));
  listen(grip, "pointerdown", event => {
    if (event.button !== 0) return;
    grip.setPointerCapture(event.pointerId);
  });
  listen(grip, "pointermove", event => {
    if (grip.hasPointerCapture(event.pointerId))
      resize(Math.round(event.clientX - layout.getBoundingClientRect().left - grip.offsetWidth/2));
  });
  listen(grip, "lostpointercapture", persist);
  listen(grip, "dblclick", () => {resize(0);persist();});
  listen(grip, "keydown", event => {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const current = Number(grip.getAttribute("aria-valuenow"));
    resize(event.key==="Home" ? 1 : event.key==="End" ? 10000 : current+(event.key==="ArrowLeft"?-16:16));
    persist();
  });
  observer = new ResizeObserver(measure);
  observer.observe(layout);
  observer.observe(panel);
  listen(window, "resize", measure);
  measure();
}

// The parent owns phone scrolling. Keep dialogs inside the visible part of the
// frame, even when opened from a control far down the inspector.
export function connectSimulatorLayout(frame, doc) {
  const controller = new AbortController();
  const { signal } = controller;
  const sections = [
    [".stage", "预览"], ["#timelinePane", "时间轴"],
    ["#resourcesPane", "素材"], ["#propertiesPanel", "属性"],
  ];
  const jumps = document.createElement("nav");
  jumps.className = "simulator-jumps";
  jumps.setAttribute("aria-label","模拟器编辑区域");
  jumps.hidden = true;
  frame.after(jumps);
  const entries = sections.map(([selector,label], index) => {
    const section = doc.querySelector(selector);
    const button = document.createElement("button");
    button.textContent = label;
    button.type = "button";
    button.onclick = () => {
      const offset = index ? section.getBoundingClientRect().top : 0;
      window.scrollBy({top:frame.getBoundingClientRect().top+offset-54,behavior:"instant"});
      section.tabIndex = -1;
      section.focus({preventScroll:true});
      align();
    };
    jumps.append(button);
    return {section,button};
  });
  let compact, modal;
  function align() {
    if (!compact) return;
    const origin = frame.getBoundingClientRect().top;
    const top = Math.max(54,origin);
    if (modal) {
      doc.body.style.setProperty("--frame-dialog-top", Math.round(top-origin+10)+"px");
      doc.body.style.setProperty("--frame-dialog-height", Math.max(200,innerHeight-top-20)+"px");
      return;
    }
    const bottom = innerHeight-jumps.offsetHeight;
    let current = null, score = -1;
    for (const item of entries) {
      const rect = item.section.getBoundingClientRect();
      item.button.hidden = !rect.height;
      if (!rect.height) continue;
      const visible = Math.min(bottom,rect.bottom+origin)-Math.max(top,rect.top+origin);
      // A short section can share the viewport with a larger one. Prefer the
      // heading at the top after jumping, and the last panel at the very end.
      const pinned = Math.abs(rect.top+origin-top) <= 3;
      const last = item === entries.at(-1) && rect.bottom+origin <= bottom+3;
      const weight = visible + (pinned || last ? innerHeight : 0);
      if (weight>score) { current=item; score=weight; }
    }
    for (const item of entries) {
      if (item === current) item.button.setAttribute("aria-current","location");
      else item.button.removeAttribute("aria-current");
    }
  }
  function fit() {
    compact = frame.clientWidth <= 680;
    const body = doc.body;
    body.classList.toggle("frame-compact",compact);
    modal = compact && !!doc.querySelector("dialog[open]");
    jumps.hidden = !compact || modal;
    if (compact) {
      body.style.setProperty("--frame-stage-height", Math.max(360,Math.min(530,Math.round(innerHeight*.55)))+"px");
      body.style.setProperty("--frame-inspector-height", Math.max(465,innerHeight-108)+"px");
    }
    const height = compact ? body.scrollHeight + 2 + "px" : "";
    if (height !== frame.style.height) frame.style.height = height;
    align();
  }
  const layout = new ResizeObserver(fit);
  for (const panel of doc.querySelectorAll("body > header,body > main")) layout.observe(panel);
  const dialogs = new MutationObserver(fit);
  dialogs.observe(doc.body, {attributes:true,subtree:true,attributeFilter:["open"]});
  window.addEventListener("resize",fit,{signal});
  window.addEventListener("scroll",align,{passive:true,signal});
  fit();
  return () => {
    controller.abort();
    layout.disconnect();
    dialogs.disconnect();
    jumps.remove();
  };
}
