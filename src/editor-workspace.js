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

  const setFocus = enabled => {
    layout.classList.toggle("preview-only", enabled);
    focus.setAttribute("aria-pressed", String(enabled));
    focus.querySelector("span").textContent = enabled ? "返回编辑" : "专注预览";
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
