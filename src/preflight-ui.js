import { download } from "./media.js";
import { disposeVideo } from "./video.js";
import { inspectVideo } from "./preflight-media.js";
import { preflightDefaults, inspectBatch, preflightCsv, reviewScope, reviewSummary, issueLabels } from "./preflight-model.js";

const storageKey = "frame-preflight-rules-v1";
const resolutions = [
  ["1080x1920", "竖屏  ·  1080 × 1920"], ["1920x1080", "横屏  ·  1920 × 1080"],
  ["1080x1080", "方形  ·  1080 × 1080"], ["1080x1350", "竖屏  ·  1080 × 1350"],
  ["720x1280", "竖屏  ·  720 × 1280"], ["", "不限尺寸"],
];
const generatedFiles = new WeakMap();
const filters = { all: "全部", issues: "需复核", passed: "通过" };

export function setupPreflight(api, sendToNaming) {
  const { mountTool, upload, field, select, input, icon, on, signal, toast,
    escapeHTML: escape, registerUndo, recordEdit, addCleanup } = api;
  const $ = selector => document.querySelector(selector);
  let entries = [], filter = "all", issue = "", job = null, report = null, replaceAt = -1;
  const numeric = (id, label, hint, max, step = 1) =>
    field(label, input("pf-" + id, preflightDefaults[id], "number", `min="0" max="${max}" step="${step}" required`), hint);
  const margins = [["top", "上", 10], ["bottom", "下", 22], ["left", "左", 6], ["right", "右", 15]];
  mountTool("preflight", `<div class="pf-settings">
    ${upload("pf-files", "添加成片", "多选或拖入 · 最多 100 条视频", "video/*,.mp4,.mov,.webm", true, true)}
    <div id="pf-progress" hidden><span role="status"></span><progress></progress><button type="button">取消本批</button></div>
    <button id="pf-jump" class="button secondary" hidden></button>
    <div class="pf-heading"><strong>交付规格</strong><button id="pf-reset">恢复默认</button></div>
    <div id="pf-rules">
      ${field("画面尺寸", select("pf-resolution", resolutions, preflightDefaults.resolution))}
      <div class="field-row">${numeric("bitrate", "视频码率", "kbps", 1000000)}${numeric("tolerance", "容差", "± %", 100)}</div>
      <div class="field-row">${numeric("duration", "最长时长", "秒", 86400, 0.1)}${numeric("size", "大小上限", "MB", 100000, 0.1)}</div>
      <p class="pf-hint">码率、时长或大小填 0 表示不限。按视频轨平均码率检查，1 MB 按 1024² 字节计算。</p>
      <label class="pf-check"><input id="pf-requireAudio" type="checkbox" checked>检查是否包含音轨</label>
      <label class="pf-check"><input id="pf-checkDark" type="checkbox" checked>标出抽样画面中的疑似黑帧</label>
      <hr class="setting-divider">
      ${field("应交序号", input("pf-range", "", "text", 'placeholder="如 1-15，留空不查" maxlength="20"'), "选填")}
      <p class="pf-hint">优先读 Frame 命名中的序号，其他文件取最后一组独立的 1–4 位数字。按范围检查漏号、重号和越界。</p>
    </div>
    <button id="pf-send" class="button primary" disabled>转到智能命名</button>
    <p class="pf-hint">仅转入通过的成片。文件留在浏览器内，刷新后需重新添加。</p>
  </div>`, `<section class="pf-results">
    <div class="pf-toolbar" tabindex="-1"><div id="pf-filters" role="group" aria-label="筛选结果"></div><select id="pf-issue" aria-label="按问题类型筛选" hidden></select><button id="pf-clear">清空</button></div>
    <input id="pf-replacement" type="file" accept="video/*,.mp4,.mov,.webm" hidden>
    <p id="pf-warning" role="status" hidden></p>
    <div id="pf-list"></div>
    <div class="pf-footer"><span id="pf-summary" role="status"></span><button id="pf-copy" class="button secondary" hidden>返工摘要</button><button id="pf-csv" class="button secondary" disabled>导出清单</button></div>
    <dialog class="bench-dialog" id="pf-summary-dialog" aria-labelledby="pf-review-title">
      <div class="bench-title"><h2 id="pf-review-title">返工摘要</h2><form method="dialog"><button class="bar-icon" aria-label="关闭返工摘要">${icon("close")}</button></form></div>
      <p>只列出当前筛选内的待复核项和相关漏号。可编辑后复制。</p>
      <textarea id="pf-review-text" rows="9" aria-label="待复制的返工摘要"></textarea>
      <div class="bench-actions"><span id="pf-copy-state" role="status"></span><button class="button primary" id="pf-copy-now">复制摘要</button></div>
    </dialog>
    <dialog id="pf-viewer" aria-labelledby="pf-title">
      <div class="pf-heading"><strong id="pf-title"></strong><button id="pf-close" aria-label="关闭预览">${icon("close")}</button></div>
      <div class="pf-stage"><div id="pf-picture"><video playsinline controls preload="metadata"></video><div id="pf-mask"></div></div></div>
      <div class="pf-view-controls">
        <div class="pf-heading"><label class="pf-check"><input type="checkbox" id="pf-guides" checked>安全区参考</label><span>仅预览 · 边距占画面百分比</span></div>
        <div class="pf-margins">${margins.map(([id,label,value]) => `<label>${label} <input type="range" min="0" max="45" value="${value}" id="pf-${id}"><output></output></label>`).join("")}</div>
      </div>
    </dialog>
  </section>`);

  function applyRules(values) {
    for (const [key, fallback] of Object.entries(preflightDefaults)) {
      const control = $("#pf-" + key);
      const value = typeof values?.[key] === typeof fallback ? values[key] : fallback;
      if (control.type === "checkbox") control.checked = value;
      else {
        control.value = value;
        if (!control.validity.valid || control.selectedIndex === -1) control.value = fallback;
      }
    }
  }
  try { applyRules(JSON.parse(localStorage.getItem(storageKey))); } catch { applyRules(preflightDefaults); }

  function rules() {
    const values = {};
    for (const key of Object.keys(preflightDefaults)) {
      const control = $("#pf-" + key);
      if (!control.validity.valid) throw new Error(`请检查「${control.labels[0].innerText.trim()}」的数值。`);
      values[key] = control.type === "checkbox" ? control.checked :
        control.type === "number" ? control.valueAsNumber : control.value;
    }
    // The expected range belongs to a single delivery, not to future batches.
    try { localStorage.setItem(storageKey, JSON.stringify({ ...values, range: "" })); } catch {}
    return values;
  }

  function card({ file, index, frames, metadata: m, issues, note, sequence }) {
    const details = m ? [`${m.width} × ${m.height}`, `${m.duration.toFixed(2)} s`,
      m.bitrate ? `${m.bitrate} kbps` : "码率未知", m.fps ? `${m.fps.toFixed(2)} fps` : "帧率未知",
      m.audio == null ? "音轨未知" : m.audio ? "有音轨" : "无音轨"] : [];
    details.push(`${(file.size / 1048576).toFixed(2)} MB`);
    return `<article class="pf-card" data-index="${index}">
      <div class="pf-heading"><span class="pf-id">${String(index + 1).padStart(2, "0")}</span>
        <strong title="${escape(file.name)}">${escape(file.name)}</strong>
        <span class="pf-tag ${issues.length ? "review" : ""}">${issues.length ? "需复核" : "通过"}</span>
        <button data-recheck title="替换并重新检查，保留备注" aria-label="替换并重检 ${escape(file.name)}">${icon("refresh")}</button>
        <button data-remove aria-label="移除 ${escape(file.name)}">${icon("trash")}</button></div>
      <div class="pf-body">
        ${frames.length ? `<div class="pf-film">${frames.map((frame, i) =>
          `<button data-frame="${i}" aria-label="预览 ${escape(file.name)} ${frame.label}"><img alt="" src="${frame.url}"><span>${frame.label}</span></button>`).join("")}</div>` : ""}
        <div class="pf-meta">
          <p>${sequence == null ? "" : `序号 ${sequence} · `}${details.join(" · ")}</p>
          ${issues.length ? `<p class="pf-issues">${escape(issues.join(" · "))}</p>` : ""}
          <input data-note type="text" aria-label="${escape(file.name)} 的返工备注" placeholder="填写备注标为返工，清空可取消" maxlength="300" value="${escape(note)}">
        </div>
      </div></article>`;
  }

  function scope() {
    return report ? reviewScope(report,filter,issue) : {rows:[],missing:[]};
  }

  function render() {
    let warning = "";
    try {
      report = inspectBatch(entries, rules());
      if (report.missing.length) warning = `漏号 ${report.missing.length} 个 · ${report.missing.join("、")}`;
    } catch (error) {
      report = null;
      warning = error.message;
    }
    const picker = $("#pf-issue");
    const options = Object.keys(issueLabels).filter(key => report?.counts[key] || (key === "sequence" && report?.missing.length));
    if (!options.includes(issue) || filter === "passed") issue = "";
    picker.replaceChildren(new Option("所有问题类型",""),...options.map(key =>
      new Option(issueLabels[key]+" · " + report.counts[key] +
        (key === "sequence" && report.missing.length ? "，漏 " + report.missing.length : ""),key)));
    picker.value = issue;
    picker.hidden = filter === "passed" || !options.length;
    const {rows,missing} = scope();
    $("#pf-copy").hidden = !reviewSummary({rows,missing});
    $("#pf-copy").disabled = !!job;
    if (report && !missing.length) warning = "";
    const count = entries.length, passed = report?.passed.length ?? 0;
    const counts = { all: count, passed, issues: report ? count - passed : 0 };
    for (const id of Object.keys(filters)) {
      const button = $(`#pf-filters [data-filter="${id}"]`);
      button.setAttribute("aria-pressed", String(id === filter));
      button.querySelector("b").textContent = counts[id];
    }
    $("#pf-jump").hidden = !count;
    $("#pf-jump").textContent = report ? `查看结果 · ${counts.issues} 条需复核 ↓` : "查看规格问题 ↓";
    $("#pf-warning").textContent = warning;
    $("#pf-warning").hidden = !warning;
    $("#pf-list").innerHTML = rows.length ? rows.map(card).join("") : count ?
      `<p class="pf-empty">${report ? "此筛选下没有成片" : "修正规格后即可查看结果"}</p>` :
      `<button class="pf-empty" id="pf-add">${icon("video")}<strong>添加成片，开始检查</strong><span>逐条检查规格与重复内容，抽查开头、3 秒和结尾。<br>点击缩略图可播放视频、查看安全区。</span></button>`;
    $("#pf-summary").textContent = count ? `显示 ${rows.length} / ${count} 条 · 抽检不覆盖全片` : "视频不上传 · 不修改原件";
    $("#pf-send").textContent = passed ? `将 ${passed} 条通过项转入智能命名` : "转到智能命名";
    $("#pf-csv").textContent = filter === "issues" ? "导出返工清单" : filter === "passed" ? "导出通过清单" : "导出全部 CSV";
    if (issue) $("#pf-csv").textContent = "导出筛选结果";
    $("#pf-csv").disabled = !!job || !(rows.length || missing.length);
    $("#pf-clear").disabled = !!job || !count;
    $("#pf-send").disabled = !!job || !passed;
    $("#pf-files").disabled = !!job;
    $("#pf-progress").hidden = !job;
    $("#pf-list").inert = !!job;
  }

  async function addFiles(files, replacement = -1) {
    if (job || !files.length) return;
    if (replacement < 0 && entries.length + files.length > 100) return toast("每批最多 100 条，请分批添加。");
    const controller = new AbortController();
    job = controller;
    const stop = AbortSignal.any([signal, controller.signal]);
    const added = [];
    render();
    try {
      for (const [i, file] of files.entries()) {
        $("#pf-progress span").textContent = `检查 ${i + 1} / ${files.length} · ${file.name}`;
        $("#pf-progress progress").value = i / files.length;
        added.push(await inspectVideo(file, [...entries.filter((_,i)=>i!==replacement), ...added], stop));
        stop.throwIfAborted();
      }
      if (replacement >= 0) {
        if (added[0].error) return toast("新文件无法读取，已保留原片。");
        const previous = entries[replacement];
        recordEdit(() => { entries[replacement] = {...added[0],note:previous.note}; });
        toast(previous.note ? "已重检，原返工备注仍保留，确认后可清空。" : "已替换并重新检查。");
      } else {
        recordEdit(() => entries.push(...added));
      }
      filter = "all";
      issue = "";
      if (replacement < 0) $("#pf-list").scrollTop = 0;
    } catch (error) {
      if (!stop.aborted) toast(error.message);
    } finally {
      if (!signal.aborted && job === controller) {
        job = null;
        render();
        if (replacement >= 0) $(`#pf-list [data-index="${replacement}"] [data-recheck]`)?.focus();
      }
    }
  }

  function checkOutputs(results) {
    const existing = new Set(entries.map(row => row.file));
    const files = [];
    for (const {blob,name} of results) {
      if (!blob?.size) continue;
      if (!generatedFiles.has(blob)) generatedFiles.set(blob,new Map());
      const cached = generatedFiles.get(blob);
      if (!cached.has(name)) cached.set(name,new File([blob],name,{type:blob.type || "video/mp4"}));
      const file = cached.get(name);
      if (existing.has(file)) continue;
      files.push(file);
      existing.add(file);
    }
    filter = "all";
    issue = "";
    if (!files.length) {
      render();
      return toast("这些成片已经在本次质检中。");
    }
    return addFiles(files);
  }

  function cancel() {
    job?.abort();
    job = null;
  }
  const viewer = $("#pf-viewer"), video = $("#pf-picture video");
  let url;
  function release() {
    if (!url) return;
    disposeVideo(video);
    URL.revokeObjectURL(url);
    url = null;
  }
  function preview(entry, frame) {
    release();
    const { width, height } = entry.metadata;
    $("#pf-title").textContent = entry.file.name;
    $("#pf-picture").style.aspectRatio = `${width} / ${height}`;
    $("#pf-picture").style.width = `min(100%, ${56 * width / height}dvh)`;
    url = URL.createObjectURL(entry.file);
    video.src = url;
    video.currentTime = entry.frames[frame].time;
    viewer.showModal();
  }
  function guides() {
    $("#pf-mask").hidden = !$("#pf-guides").checked;
    for (const [id] of margins) {
      const slider = $("#pf-" + id);
      slider.disabled = !$("#pf-guides").checked;
      slider.nextElementSibling.textContent = $("#pf-mask").style[id] = slider.value + "%";
    }
  }
  viewer.addEventListener("input", guides, { signal });
  viewer.addEventListener("close", release, { signal });
  $("#pf-close").addEventListener("click", () => viewer.close(), { signal });
  guides();
  addCleanup(() => { cancel(); release(); });

  on($("#pf-files"), "change", event => {
    const files = Array.from(event.target.files);
    event.target.value = "";
    void addFiles(files);
  });
  on($("#pf-progress button"), "click", () => { cancel(); render(); toast("已取消本次添加，之前的结果已保留。"); });
  on($("#pf-rules"), "input", render);
  on($("#pf-reset"), "click", () => { applyRules(preflightDefaults); render(); });
  $("#pf-filters").innerHTML = Object.entries(filters).map(([id, label]) =>
    `<button data-filter="${id}">${label} <b></b></button>`).join("");
  on($("#pf-jump"), "click", () => {
    $(".pf-toolbar").focus({ preventScroll: true });
    $(".pf-toolbar").scrollIntoView({ block: "start" });
  });
  on($("#pf-filters"), "click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    filter = button.dataset.filter;
    issue = "";
    render();
    $("#pf-list").scrollTop = 0;
    $(`[data-filter="${filter}"]`).focus({ preventScroll: true });
  });
  on($("#pf-issue"), "change", event => {
    issue = event.target.value;
    render();
    $("#pf-list").scrollTop = 0;
  });
  on($("#pf-replacement"), "change", event => {
    const file = event.target.files[0], index = replaceAt;
    replaceAt = -1;
    event.target.value = "";
    if (file && entries[index]) void addFiles([file],index);
  });
  on($("#pf-list"), "click", event => {
    const button = event.target.closest("button");
    if (!button || job) return;
    if (button.id === "pf-add") return $("#pf-files").click();
    const i = Number(button.closest("[data-index]").dataset.index);
    if (button.hasAttribute("data-recheck")) {
      replaceAt = i;
      $("#pf-replacement").click();
    }
    else if (button.hasAttribute("data-remove")) { entries.splice(i, 1); render(); }
    else if (button.hasAttribute("data-frame")) preview(entries[i], Number(button.dataset.frame));
  });
  on($("#pf-list"), "input", event => {
    if (!event.target.hasAttribute("data-note")) return;
    entries[Number(event.target.closest("[data-index]").dataset.index)].note = event.target.value;
  });
  on($("#pf-list"), "change", event => {
    if (!event.target.hasAttribute("data-note")) return;
    render();
  });
  on($("#pf-clear"), "click", () => { entries = []; filter = "all"; render(); });
  on($("#pf-csv"), "click", () => {
    const {rows,missing} = scope();
    const csv = preflightCsv(rows,missing);
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `Frame_成片质检_${issueLabels[issue] || filters[filter]}.csv`);
  });
  const summaryDialog = $("#pf-summary-dialog");
  const reviewText = $("#pf-review-text");
  $("#pf-copy").addEventListener("click", () => {
    reviewText.value = reviewSummary(scope());
    $("#pf-copy-state").textContent = "";
    summaryDialog.showModal();
    $("#pf-copy-now").focus();
  },{signal});
  $("#pf-copy-now").addEventListener("click", async () => {
    const status = $("#pf-copy-state");
    try {
      await navigator.clipboard.writeText(reviewText.value);
      status.textContent = "已复制";
    } catch {
      reviewText.focus();
      reviewText.select();
      status.textContent = "文本已选中，请手动复制。";
    }
  },{signal});
  $("#pf-send").addEventListener("click", () => {
    if (report?.passed.length) sendToNaming(report.passed);
  }, { signal });
  registerUndo({
    controls: "#pf-rules input, #pf-rules select",
    capture: () => entries,
    restore(state) { cancel(); entries = state; filter = "all"; issue = ""; render(); },
  });
  render();
  return {checkOutputs};
}
