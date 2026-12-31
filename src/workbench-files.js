import { addFrameMaterial, sharedFrameMaterials } from "./endcard-scenes.js";
import { download } from "./media.js";

const extTypes = {
  png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", gif:"image/gif", webp:"image/webp",
  avif:"image/avif", heic:"image/heic", bmp:"image/bmp", mp4:"video/mp4", mov:"video/quicktime",
  m4v:"video/mp4", webm:"video/webm", mp3:"audio/mpeg", wav:"audio/wav", m4a:"audio/mp4",
  aac:"audio/aac", ogg:"audio/ogg", flac:"audio/flac", opus:"audio/opus",
  csv:"text/csv", tsv:"text/tab-separated-values", srt:"application/x-subrip", vtt:"text/vtt",
};
const extension = name => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() || "";
const limit = 100, recentLimit = 20, maxExportBytes = 512 * 1024 ** 2;
const names = {image:"图片", video:"视频", audio:"音频", subtitles:"字幕", sheet:"清单", file:"文件"};
const routes = [
  ["preflight","pf-files","成片质检 · 添加视频","video"],
  ["covers","cover-file","多尺寸封面 · 图片或视频取帧","image video",true],
  ["chat-simulator","mediaPicker","应用模拟对话 · 导入项目","image video audio"],
  ["mix-sheet","mix-pool-files","按表出片 · 添加清单素材","video"],
  ["mix-sheet","ms-upload","按表出片 · 载入清单","sheet",true],
  ["endcard","ec-files","尾版制作 · 追加正片","video"],
  ["endcard","ec-hero","尾版制作 · 替换主角","image",true],
  ["endcard","ec-photo","尾版制作 · 替换合照","image",true],
  ["endcard","ec-audio","尾版制作 · 替换当前配音","audio",true],
  ["smart","smart-files","智能命名 · 添加素材","video image"],
  ["compose","videos","视频居中 · 追加视频","video"],
  ["compose","background","视频居中 · 替换背景","image",true],
  ["mix","mix-hooks-files","批量混剪 · 添加片头","video"],
  ["mix","mix-bodies-files","批量混剪 · 添加正片","video"],
  ["polaroid","photo","相纸图 · 替换照片","image",true],
  ["palette","palette-image","图片取色 · 载入图片","image",true],
  ["subtitles","srt-file","字幕编辑 · 替换字幕","subtitles",true],
  ["rename","rename-files","批量重命名 · 追加文件","video audio image sheet subtitles"],
];
export function libraryKind(file) {
  const ext = extension(file.name);
  if (!file.size || !Object.hasOwn(extTypes, ext)) return "file";
  if (ext === "vtt" || ext === "srt") return "subtitles";
  if (ext === "csv" || ext === "tsv") return "sheet";
  const kind = extTypes[ext].split("/")[0];
  if (file.type && file.type !== "application/octet-stream" && !file.type.startsWith(kind + "/")) return "file";
  return kind;
}
export function libraryTargets(files, tool) {
  return matchingTargets(files.map(libraryKind),tool);
}
function matchingTargets(incoming, tool) {
  const kinds = new Set(incoming);
  return routes.filter(([, , , allowed, single]) => incoming.length && (!single || incoming.length === 1)
    && Array.from(kinds).every(kind => allowed.split(" ").includes(kind)))
    .map(([id, input, name]) => ({ id, input, name }))
    .sort((a, b) => Number(b.id === tool) - Number(a.id === tool));
}
function size(bytes) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1,Math.round(bytes / 1024)) + " KB";
}
function mediaFile(blob, name) {
  const type = extTypes[extension(name)];
  return new File([blob], name, {
    type: typeof type === "string" ? type : "application/octet-stream",
    lastModified: blob.lastModified || Date.now(),
  });
}
export function setupFileLibrary({icon, current, blocked, open, openCover, toast}) {
  const dialog = document.createElement("dialog");
  dialog.id = "file-library";
  dialog.className = "bench-dialog";
  dialog.setAttribute("aria-labelledby","lib-title");
  dialog.innerHTML = `
    <div class="bench-title"><h2 id="lib-title">本页文件</h2>
      <button type="button" class="bar-icon" id="lib-close" aria-label="关闭文件窗口">${icon("close")}</button>
    </div>
    <div class="lib-tools">
      <div class="view-picker lib-tabs" role="group" aria-label="文件来源">
        <button data-shelf="inputs" aria-pressed="true">素材库</button>
        <button data-shelf="outputs" aria-pressed="false">导出记录</button>
      </div>
      <label class="search">${icon("search")}<input type="search" id="lib-search" placeholder="搜索文件名" aria-label="搜索文件名" autocomplete="off"></label>
      <button class="button secondary" type="button" id="lib-add">${icon("plus")}导入</button>
    </div>
    <div class="lib-content">
      <div class="lib-collection">
        <div class="lib-selection"><label><input type="checkbox" id="lib-all">全选</label><span id="lib-count"></span>
          <button type="button" id="lib-remove">移除</button></div>
        <div class="lib-list"></div>
      </div>
      <div id="lib-preview"></div>
    </div>
    <div class="lib-alert"><span role="status" id="lib-status"></span><button id="lib-restore" hidden>撤销移除</button></div>
    <div class="lib-transfer">
      <button type="button" class="button secondary" id="lib-download">${icon("download")}下载</button>
      <select aria-label="选择目标工具" id="lib-target"></select>
      <button type="button" class="button primary" id="lib-open">打开</button>
    </div>
    <p class="lib-note"></p>`;
  const picker = document.createElement("input");
  picker.type = "file";
  picker.multiple = picker.hidden = true;
  picker.id = "lib-picker";
  picker.accept = Object.keys(extTypes).map(ext => "."+ext).join(",");
  dialog.append(picker);
  const drop = document.createElement("div");
  drop.className = "lib-drop";
  drop.hidden = true;
  drop.innerHTML = icon("folder") + "<strong>松开以添加到素材库</strong>";
  document.body.append(dialog, drop);
  const $ = selector => dialog.querySelector(selector);
  const collection = $(".lib-list"), preview = $("#lib-preview"), target = $("#lib-target");
  const search = $("#lib-search"), all = $("#lib-all");
  let shelf = "inputs", selected = new Set(), visible = [], targets = [], previewId, previewURL;
  let removed = null, removalTimer, dragDepth = 0;
  const documents = [], exports = [], seen = new WeakMap(), imported = new WeakMap();
  const items = () => shelf === "inputs" ? [...sharedFrameMaterials(), ...documents] : exports;
  const notice = message => { $("#lib-status").textContent = message; };
  const count = () => sharedFrameMaterials().length + documents.length;
  const syncCounts = () => {
    for (const badge of document.querySelectorAll("[data-library-badge]")) {
      const n = badge.dataset.libraryBadge === "inputs" ? count() : exports.length;
      badge.hidden = !n;
      badge.textContent = String(n);
    }
  };
  const isMedia = kind => ["image","video","audio"].includes(kind);
  function release() {
    preview.replaceChildren();
    previewId = null;
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
  }
  function showPreview(item) {
    if (previewId && previewId === item?.id) return;
    release();
    if (!item) {
      const empty = document.createElement("div");
      empty.className = "lib-empty";
      empty.innerHTML = icon(shelf === "inputs" ? "folder" : "download");
      const title = document.createElement("strong");
      const note = document.createElement("p");
      title.textContent = search.value ? "没有匹配的文件" : shelf === "inputs" ? "还没有素材" : "还没有导出记录";
      note.textContent = search.value ? "换一个文件名试试。" : shelf === "inputs" ?
        "导入或拖入视频、图片、音频、字幕或 CSV 清单。" : "在工具中导出后，可在这里重新下载或继续处理。";
      empty.append(title,note);
      preview.append(empty);
      return;
    }
    const {file,id} = item;
    previewId = id;
    const kind = libraryKind(file);
    const stage = document.createElement("div"), label = document.createElement("strong");
    stage.className = "lib-stage";
    label.textContent = file.name;
    label.dir = "auto";
    preview.append(stage,label);
    if (isMedia(kind)) {
      const media = document.createElement(kind === "image" ? "img" : kind);
      if (kind === "image") media.alt = file.name;
      else { media.controls = true; media.preload = "metadata"; media.playsInline = true; }
      media.onerror = () => { stage.textContent = "浏览器无法预览此文件，可下载到本机查看。"; };
      media.src = previewURL = URL.createObjectURL(file);
      stage.append(media);
    } else if (kind !== "file") {
      const pre = document.createElement("pre");
      stage.append(pre);
      file.slice(0,8192).text().then(text => { pre.textContent = text + (file.size>8192 ? "\n…" : ""); })
        .catch(() => { pre.textContent = "无法读取文件"; });
    } else stage.textContent = "此格式仅支持下载";
  }
  function selectedRows() { return visible.filter(item => selected.has(item.id)); }
  function refresh() {
    const chosen = selectedRows();
    const files = chosen.map(item => item.file);
    const last = target.value;
    targets = libraryTargets(files, location.hash === "#mix-sheet" ? "mix-sheet" : current());
    target.replaceChildren(...targets.map(({input,name}) => new Option(name,input)));
    if (!targets.length) target.add(new Option(files.length ? "当前选择仅支持下载" : "请先选择文件",""));
    if (last && targets.some(row => row.input === last)) target.value = last;
    $("#lib-download").disabled = files.length !== 1;
    $("#lib-open").disabled = target.disabled = !targets.length;
    $("#lib-remove").disabled = !files.length;
    all.disabled = !visible.length;
    all.indeterminate = !!files.length && files.length < visible.length;
    all.checked = !!files.length && files.length === visible.length;
    $("#lib-count").textContent = files.length ? `已选 ${files.length} / ${visible.length}` : `共 ${visible.length} 项`;
    for (const row of collection.children) {
      row.querySelector("input").checked = selected.has(row.dataset.id);
      row.classList.toggle("highlight", row.dataset.id === previewId);
      row.querySelector("button").setAttribute("aria-pressed", String(row.dataset.id === previewId));
    }
  }
  function render(preferred) {
    const keyword = search.value.trim().normalize("NFKC").toLowerCase();
    visible = items().filter(({file}) => file.name.normalize("NFKC").toLowerCase().includes(keyword));
    const candidates = new Set(visible.map(row => row.id));
    selected = new Set([...selected].filter(id => candidates.has(id)));
    const first = visible.find(row => row.id === preferred) || selectedRows()[0] || visible[0];
    if (!selected.size && first) selected.add(first.id);
    dialog.classList.toggle("no-files", !visible.length);
    $("#lib-add").hidden = shelf === "outputs";
    $(".lib-note").textContent = shelf === "inputs" ?
      "仅在本页临时保留，刷新后清空。最多 100 项，移除不会删除原文件。" :
      "仅在本页保留最近 20 个导出文件，合计最多 512 MB。刷新后清空。";
    for (const tab of dialog.querySelectorAll("[data-shelf]"))
      tab.setAttribute("aria-pressed",String(tab.dataset.shelf === shelf));
    collection.replaceChildren(...visible.map(({id,file,source}) => {
      const row = document.createElement("div");
      row.className = "lib-row";
      row.dataset.id = id;
      row.innerHTML = '<label><input type="checkbox"></label><button type="button"><bdi></bdi><small></small></button>';
      row.querySelector("input").setAttribute("aria-label","选择 " + file.name);
      row.querySelector("bdi").textContent = file.name;
      row.querySelector("small").textContent = (source || names[libraryKind(file)]) + " · " + size(file.size);
      row.querySelector("button").title = file.name;
      return row;
    }));
    showPreview(first);
    refresh();
    syncCounts();
  }
  function show(next = "inputs", ids = []) {
    if (blocked()) return;
    shelf = next;
    search.value = "";
    target.value = "";
    selected = new Set(ids);
    notice("");
    $("#lib-restore").hidden = !removed || removed.shelf !== shelf;
    render(ids[0]);
    if (!dialog.open) dialog.showModal();
    collection.querySelector(".highlight")?.scrollIntoView({block:"nearest"});
  }
  function add(files, reveal) {
    let skipped = 0;
    const ids = [];
    for (const file of files) {
      const kind = libraryKind(file);
      if (kind === "file") { skipped++; continue; }
      const old = imported.get(file);
      if (old && [...sharedFrameMaterials(),...documents].includes(old)) { ids.push(old.id); continue; }
      if (count() >= limit) { skipped++; continue; }
      const usable = file.type && file.type !== "application/octet-stream" ? file : mediaFile(file,file.name);
      const item = isMedia(kind) ? addFrameMaterial(usable) : {id:crypto.randomUUID(),file:usable};
      if (!isMedia(kind)) documents.push(item);
      imported.set(file,item);
      imported.set(usable,item);
      ids.push(item.id);
    }
    syncCounts();
    if (reveal) {
      show("inputs",ids);
      notice([ids.length ? `已选中 ${ids.length} 项` : "", skipped ? `跳过 ${skipped} 项，文件为空、格式不支持或素材库已满` : ""].filter(Boolean).join("。"));
    }
    return ids;
  }
  function record(blob,name,source) {
    if (!blob?.size || !name || /\.json$/i.test(name)) return;
    const existing = seen.get(blob)?.get(name);
    if (existing && exports.some(row => row.id === existing)) return;
    if (blob.size > maxExportBytes) {
      toast("导出文件超过 512 MB，请保留本次下载。本页不再缓存该文件。");
      return;
    }
    const entry = {id:crypto.randomUUID(),file:mediaFile(blob,name),source};
    if (!seen.has(blob)) seen.set(blob,new Map());
    seen.get(blob).set(name,entry.id);
    exports.unshift(entry);
    let total = exports.reduce((sum,item) => sum + item.file.size,0);
    while (exports.length > recentLimit || total > maxExportBytes) total -= exports.pop().file.size;
    syncCounts();
    if (dialog.open && shelf === "outputs") render(previewId);
  }

  function forgetRemoval() {
    clearTimeout(removalTimer);
    removed = null;
    $("#lib-restore").hidden = true;
  }
  function remove() {
    const changes = [];
    for (const list of shelf === "inputs" ? [sharedFrameMaterials(), documents] : [exports]) {
      for (let i=list.length-1;i>=0;i--) {
        if (selected.has(list[i].id)) changes.unshift({list, i, item:list.splice(i,1)[0]});
      }
    }
    forgetRemoval();
    removed = {shelf, changes};
    removalTimer = setTimeout(() => {
      if (!$("#lib-restore").hidden) {
        if (document.activeElement === $("#lib-restore")) search.focus({preventScroll:true});
        if ($("#lib-status").textContent.startsWith("已移除")) notice("");
      }
      forgetRemoval();
    },30000);
    render();
    document.dispatchEvent(new Event("frame:shared-materials-changed"));
    notice(`已移除 ${changes.length} 项，30 秒内可撤销。`);
    $("#lib-restore").hidden = false;
    $("#lib-restore").focus();
  }
  $("#lib-restore").onclick = () => {
    if (!removed || removed.shelf !== shelf) return;
    const {changes} = removed;
    const total = [...exports,...changes.map(change => change.item)].reduce((sum,item) => sum+item.file.size,0);
    if ((shelf === "inputs" && count()+changes.length>limit) ||
        (shelf === "outputs" && (exports.length+changes.length>recentLimit || total>maxExportBytes))) {
      notice("空间不足，无法恢复这批文件。");
      return;
    }
    for (const {list,i,item} of changes) list.splice(i,0,item);
    forgetRemoval();
    show(shelf,changes.map(change => change.item.id));
    document.dispatchEvent(new Event("frame:shared-materials-changed"));
    notice("已恢复移除的文件。");
    $("#lib-remove").focus();
  };
  collection.onchange = event => {
    const id = event.target.closest(".lib-row")?.dataset.id;
    if (!id) return;
    event.target.checked ? selected.add(id) : selected.delete(id);
    showPreview(event.target.checked ? visible.find(item => item.id === id) : selectedRows()[0] || visible[0]);
    notice("");
    refresh();
  };
  collection.onclick = event => {
    const id = event.target.closest("button")?.parentElement.dataset.id;
    if (!id) return;
    selected = new Set([id]);
    showPreview(visible.find(item => item.id === id));
    notice("");
    refresh();
  };
  all.onchange = () => {
    selected = new Set(all.checked ? visible.map(item => item.id) : []);
    notice("");
    refresh();
  };
  search.oninput = () => { selected.clear(); notice(""); render(); };
  $("#lib-remove").onclick = remove;
  $("#lib-add").onclick = () => picker.click();
  $("#lib-close").onclick = () => dialog.close();
  $("#lib-download").onclick = () => {
    const [row] = selectedRows();
    if (!row) return;
    download(row.file,row.file.name,false);
    notice("已请求下载，请查看浏览器下载列表。");
  };
  $("#lib-open").onclick = () => {
    const choice = targets.find(item => item.input === target.value);
    void deliver(choice,selectedRows().map(item => item.file));
  };
  async function deliver(choice, files, trigger) {
    if (!choice || !files.length || blocked()) return;
    try {
      const transfer = new DataTransfer();
      for (const file of files) transfer.items.add(file);
      if (dialog.open) dialog.close();
      const editor = trigger?.dataset.feature==="covers" ? openCover() : open(choice.id,trigger);
      const chat = choice.id === "chat-simulator";
      if (chat && !(await editor.ready)) {
        if (current() === choice.id) toast("模拟器加载失败，请重新加载。素材仍在本页。");
        return;
      }
      const root = chat ? document.querySelector(".reference-chat-frame")?.contentDocument : document;
      const input = root?.getElementById(choice.input);
      if (current() !== (choice.id === "mix-sheet" ? "mix" : choice.id)) return;
      if (!input || input.disabled || (files.length>1 && !input.multiple)) {
        toast("目标工具暂时无法接收，请稍后从素材库重试。");
        return;
      }
      input.files = transfer.files;
      input.dispatchEvent(new Event("change",{bubbles:true}));
    } catch {
      const message = "浏览器无法直接传入文件，请在工具中选择文件。";
      if (dialog.open) notice(message);
      else toast(message);
    }
  }
  for (const tab of dialog.querySelectorAll("[data-shelf]")) tab.onclick = () => show(tab.dataset.shelf);
  dialog.addEventListener("close",() => {
    if (dialog.open) return;
    release();
    visible = [];
    selected.clear();
    collection.replaceChildren();
    search.value = "";
  });
  picker.onchange = () => {
    const files = [...picker.files];
    picker.value = "";
    if (files.length) add(files,true);
  };
  document.addEventListener("click",event => {
    const button = event.target.closest("button");
    if (!button || blocked()) return;
    if (button.hasAttribute("data-import")) picker.click();
    if (button.dataset.library) show(button.dataset.library);
  });
  // Mirror only known media controls. Never collect account or project backups.
  document.querySelector("#workspace").addEventListener("change",event => {
    const input = event.target;
    if (input.type !== "file" || !input.files?.length || !routes.some(route => route[1] === input.id)) return;
    add(input.files,false);
  },true);
  document.addEventListener("frame:local-export",({detail}) => {
    if (detail?.blob instanceof Blob) record(detail.blob,detail.name,document.querySelector("#breadcrumb-current").textContent);
  });
  document.addEventListener("frame:shared-materials-changed", syncCounts);
  // Route through the same transfer path as the library. Never guess between
  // multiple valid slots (e.g. a hook and a body video for the same mix).
  function dropTarget(node) {
    if (dialog.open) return;
    if (current()==="covers" && node.closest(".cv-work"))
      return {id:"covers",highlight:document.querySelector(".cv-stage")};
    if (current()) return;
    const trigger=node.closest(".launchpad") ? document.querySelector(".make-cover")
      : node.closest("[data-open],[data-launch],[data-recent-tool],[data-nav-tool]");
    if (!trigger) return;
    const {feature,open,launch,recentTool,navTool}=trigger.dataset;
    return {trigger,id:feature || open || launch || recentTool || navTool,
      highlight:feature ? document.querySelector(".cover-demo") : trigger};
  }
  function routeFiles(files, destination) {
    const choices=destination && libraryTargets(files).filter(t=>t.id===destination.id);
    if (!choices?.length) { add(files,true); return; }
    const ids=add(files,false);
    if (ids.length!==files.length) {
      show("inputs",ids);
      notice("素材库空间不足，请移除部分文件后重试。");
      return;
    }
    if (choices.length>1) {
      show("inputs",ids);
      target.value=choices[0].input;
      notice("请先选择要放入的位置，再点打开。");
      target.focus();
      return;
    }
    void deliver(choices[0],files.map(file=>imported.get(file).file),destination.trigger);
  }
  document.addEventListener("paste", event => {
    if (event.defaultPrevented || blocked() || (current() && current()!=="covers") ||
        document.querySelector("dialog[open]") || event.target.closest("input,textarea,select,[contenteditable]")) return;
    const files = event.clipboardData?.files;
    if (files?.length!==1 || libraryKind(files[0])!=="image") return;
    event.preventDefault();
    routeFiles([files[0]],{id:"covers",trigger:current() ? null : document.querySelector(".make-cover")});
  });
  function accepts(event) {
    if (blocked() || document.querySelector("dialog[open]:not(#file-library)")) return false;
    if (event.defaultPrevented || (current()==="covers" && event.target.closest(".upload-box"))) return false;
    return (dialog.open || !current() || current()==="covers") && event.dataTransfer?.types?.includes("Files");
  }
  let hovered;
  function highlight(node) {
    if (node===hovered) return;
    hovered?.classList.remove("file-target");
    hovered=node;
    hovered?.classList.add("file-target");
  }
  function stopDrop() {
    highlight(null);
    drop.hidden = true;
    dialog.classList.remove("drop-over");
    dragDepth = 0;
  }
  document.addEventListener("dragenter",event => {
    if (!accepts(event)) return;
    event.preventDefault();
    dragDepth++;
    if (drop.hidden) drop.lastElementChild.textContent="拖到工具上直接打开，或松开加入素材库";
    drop.hidden = dialog.open;
    dialog.classList.toggle("drop-over",dialog.open);
  });
  document.addEventListener("dragover",event => {
    if (!accepts(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    const destination=dropTarget(event.target);
    // While dragging, browsers expose MIME hints but may withhold names. The
    // actual files are validated together on drop before opening any tool.
    const kinds=Array.from(event.dataTransfer.items || []).filter(item=>item.kind==="file").map(({type})=>{
      if (/^(image|video|audio)\//.test(type)) return type.split("/")[0];
      if (/csv|excel/i.test(type)) return "sheet";
      if (/vtt|subrip|text\/plain/i.test(type)) return "subtitles";
      return "file";
    });
    const options=destination && matchingTargets(kinds).filter(item=>item.id===destination.id);
    const valid=options?.length;
    highlight(valid ? destination.highlight : null);
    const hint = valid ? valid===1 ? (current()==="covers" ? "松开替换当前素材" : "松开打开"+options[0].name) : "松开选择素材位置" :
      destination || current() ? "松开加入素材库" : "拖到工具上直接打开，或松开加入素材库";
    if (drop.lastElementChild.textContent!==hint) drop.lastElementChild.textContent=hint;
  });
  document.addEventListener("dragleave",() => { if (--dragDepth <= 0) stopDrop(); });
  document.addEventListener("dragend",stopDrop);
  window.addEventListener("blur",stopDrop);
  document.addEventListener("drop",event => {
    stopDrop();
    if (!accepts(event)) return;
    event.preventDefault();
    const files=Array.from(event.dataTransfer.files);
    if (files.length) routeFiles(files,dropTarget(event.target));
  });
  return {syncCounts,record};
}
