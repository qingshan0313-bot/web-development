import { buildSheetPlan, readMixSheet, writeMixSheet, sheetExample, sheetLimit } from "./mix-sheet-model.js";
import { download } from "./media.js";
import { joinVideos } from "./video-join.js";

const labels = { ready: "待生成", invalid: "待修正", changed: "待更新", failed: "失败", done: "已生成" };
const fields = ["序号", "语言", "片头", "正片", "尾版"];
const keys = ["number", "language", "hook", "body", "tail"];
const $ = selector => document.querySelector(selector);

export function mixSheetMarkup() {
  return `<div class="ms-tabs" role="group" aria-label="混剪方式">
    <button data-ms="classic" aria-pressed="true">自由组合</button>
    <button data-ms="sheet" aria-pressed="false">按表出片</button>
  </div>
  <section class="ms-panel ms-only">
    <div class="ms-head"><div>
      <button data-ms="template">下载模板</button>
      <button data-ms="upload">导入 CSV</button>
      <button data-ms="paste">粘贴表格</button>
      <input type="file" id="ms-upload" accept=".csv,.tsv,.txt" hidden>
    </div></div>
    <div class="ms-entry" hidden>
      <label for="ms-text">粘贴 Excel 表格或 CSV，第一行保留列名</label>
      <textarea id="ms-text" rows="5" spellcheck="false" placeholder="序号,语言,片头,正片,尾版&#10;01,DE,intro.mp4,story.mp4,end-DE.mp4"></textarea>
      <div><button data-ms="cancel">取消</button><button data-ms="apply" class="button primary">应用清单</button></div>
    </div>
    <p id="ms-alert" role="alert" hidden></p>
    <div id="ms-empty">
      <strong>一行，一条成片</strong>
      <p>按文件名匹配片头、正片和可选的尾版。<br>语言用于命名，文案和配音沿用原素材。</p>
      <div class="ms-example" aria-label="表格填写示例"><span>01</span><b>DE</b><span>intro.mp4</span><span>story.mp4</span><span>end-DE.mp4</span></div>
      <button data-ms="add" class="button secondary">手动添加一行</button>
    </div>
    <div id="ms-data" hidden>
      <div class="ms-filters" role="group" aria-label="清单筛选"></div>
      <div class="ms-scroll"><table><thead><tr><th>选</th>${fields.map(field => `<th>${field}</th>`).join("")}<th>状态</th><th>操作</th></tr></thead><tbody id="ms-rows"></tbody></table></div>
      <datalist id="ms-files"></datalist>
      <div class="ms-tools"><button data-ms="add">＋ 添加行</button><button data-ms="select">选待处理</button><button data-ms="clear">取消勾选</button><button data-ms="save">保存清单</button><button data-ms="reset">清空清单</button></div>
      <p class="ms-status" id="ms-status" role="status"></p>
      <div class="ms-actions"><button data-ms="check" class="button secondary" hidden>转到质检</button><button data-ms="download" class="button secondary">下载已生成</button><button data-ms="render" class="button primary">生成所选</button></div>
    </div>
    <p class="ms-note">每批最多 50 条。清单和视频暂存在本页，刷新前请下载。</p>
  </section>`;
}

export function setupMixSheet(api, host) {
  const { signal, on, toast, escapeHTML: esc, recordEdit, beginUndoEdit } = api;
  const { session, preview, locked, withOperation, downloadResults, previewJob } = host;
  const layout = $(".mix-workspace .editor-layout");
  const pane = $(".ms-panel");
  const state = () => session.sheet;
  const plan = () => buildSheetPlan(state().rows, session.pool, session.settings, state().results, state().failures);
  const printable = item => item.status !== "invalid" && item.status !== "done";
  let filter = "all", selectedPreview = "", revision = 0;
  const report = message => {
    $("#ms-alert").hidden = !message;
    $("#ms-alert").textContent = message || "";
  };
  function setSheet(active) {
    session.sheetMode = active;
    history.replaceState(history.state, "", active ? "#mix-sheet" : "#mix");
    layout.classList.toggle("ms-view", active);
    const name = active ? "按表出片" : "批量混剪";
    $("#breadcrumb-current").textContent = name;
    document.title = `${name} — Frame`;
    layout.querySelector(".preview-panel > .panel-heading").textContent = active ? "出片清单" : "作品预览";
    layout.dispatchEvent(new Event("frame:panel-label"));
    $("#mix-preview").hidden = active;
    $("[data-ms=sheet]").setAttribute("aria-pressed", String(active));
    $("[data-ms=classic]").setAttribute("aria-pressed", String(!active));
    if (active) {
      selectedPreview = "";
      preview.clear();
      render();
    } else {
      previewJob(session.queue.find(job => job.id === session.previewId) || session.queue[0]);
    }
  }

  function render() {
    if (!session.sheetMode || signal.aborted) return;
    const items = plan(), rows = state().rows;
    const done = items.filter(item => item.result);
    const pending = items.filter(item => printable(item) && rows[item.index].selected !== false);
    const counts = { all: items.length };
    for (const key of Object.keys(labels)) counts[key] = items.filter(item => item.status === key).length;
    if (!counts[filter]) filter = "all";
    $("#ms-empty").hidden = !!items.length;
    $("#ms-data").hidden = !items.length;
    $(".ms-filters").innerHTML = Object.keys(counts).filter(key => key === "all" || counts[key]).map(key =>
      `<button data-ms="filter" data-filter="${key}" aria-pressed="${key === filter}">${labels[key] || "全部"} ${counts[key]}</button>`).join("");
    $("#ms-files").innerHTML = session.pool.map(asset => `<option value="${esc(asset.name)}"></option>`).join("");
    $("#ms-rows").innerHTML = items.filter(item => filter === "all" || filter === item.status).map(item => {
      const { index, status, message } = item;
      const row = rows[index];
      const line = index + 1;
      const inputs = keys.map((key, i) =>
        `<td><input data-field="${key}" ${i > 1 ? 'list="ms-files"' : ""} value="${esc(row[key])}" title="${esc(row[key])}" aria-label="第 ${line} 条${fields[i]}" placeholder="${i === 4 ? "选填" : fields[i]}"></td>`).join("");
      return `<tr data-line="${index}" class="ms-${status}"><td><input data-field="selected" type="checkbox" aria-label="选择第 ${line} 条" ${printable(item) && row.selected !== false ? "checked" : ""} ${printable(item) ? "" : "disabled"}></td>${inputs}
        <td><span title="${esc(item.name)}">${labels[status]}</span></td>
        <td><button data-ms="preview" ${status === "invalid" ? "disabled" : ""}>预览</button><button data-ms="delete" aria-label="删除第 ${line} 条">×</button></td></tr>
        ${message ? `<tr class="ms-error"><td colspan="8">第 ${line} 条 · ${esc(message)}</td></tr>` : ""}`;
    }).join("");
    if (selectedPreview && !items.some(item => item.key === selectedPreview && item.status !== "invalid")) {
      selectedPreview = "";
      preview.clear();
      $("#mix-preview").hidden = true;
    }
    $("#ms-status").textContent = `已选 ${pending.length} 条 · 合计 ${pending.reduce((s, j) => s + j.duration, 0).toFixed(1)} 秒 · ${session.settings.width} × ${session.settings.height} · ${session.settings.format.toUpperCase()}`;
    const selectedOnly = filter !== "all";
    $("[data-ms=select]").disabled = !items.some(item => printable(item) && (!selectedOnly || item.status === filter));
    $("[data-ms=select]").textContent = selectedOnly ? "仅选当前待处理行" : "选待处理";
    $("[data-ms=render]").textContent = pending.length ? `生成所选 ${pending.length} 条` : "生成所选";
    $("[data-ms=download]").textContent = `下载全部成片（${done.length}）`;
    $("[data-ms=render]").disabled = locked() || !pending.length;
    $("[data-ms=download]").disabled = locked() || !done.length;
    $("[data-ms=check]").hidden = !done.length;
    $("[data-ms=check]").disabled = locked();
    $("[data-ms=check]").textContent = `转到质检（${done.length}）`;
    pane.inert = locked();
    $(".ms-tabs").inert = locked();
  }

  async function showPreview(item, scroll = true) {
    if (!item || item.status === "invalid") return;
    const [hook, body, tail] = item.clips;
    selectedPreview = item.key;
    $("#mix-preview").hidden = false;
    try {
      await preview.setPair(hook, body, item.settings, tail);
      if (signal.aborted || selectedPreview !== item.key) return;
      if (scroll) $("#mix-preview").scrollIntoView({ block: "nearest" });
    } catch (error) { if (!signal.aborted && error.name !== "AbortError") toast(error.message); }
  }

  function setRows(rows) {
    state().rows = rows;
    state().failures.clear();
    const ids = new Set(plan().map(item => item.id));
    for (const key of state().results.keys()) if (!ids.has(key)) state().results.delete(key);
    filter = "all";
    $(".ms-entry").hidden = true;
    report("");
    render();
  }

  async function run() {
    if (locked() || signal.aborted) return;
    const jobs = plan().filter(job => printable(job) && state().rows[job.index].selected !== false);
    if (!jobs.length) return;
    const finish = beginUndoEdit();
    report("");
    await withOperation("正在按表出片", async (stop, update) => {
      const completed = [];
      try {
        for (const [i, job] of jobs.entries()) {
          stop.throwIfAborted();
          try {
            const blob = await joinVideos(job.clips, {
              ...job.settings, signal: stop,
              onProgress: (p, msg) => update((i + p) / jobs.length, `${i + 1}/${jobs.length} · ${job.name} · ${msg}`),
            });
            stop.throwIfAborted();
            const result = { name: job.name, key: job.key, blob };
            state().results.set(job.id, result);
            state().failures.delete(job.key);
            completed.push(result);
          } catch (error) {
            if (stop.aborted || error.name === "AbortError") throw error;
            state().failures.set(job.key, error.message || "请检查视频编码");
          }
        }
        if (!completed.length) throw new Error("生成失败，请查看对应行的错误提示。");
        await downloadResults(completed, stop, update);
      } finally {
        finish();
        if (!signal.aborted && completed.length !== jobs.length)
          report(`已保留 ${completed.length} 条新成片。其他行修正后可继续生成。`);
      }
    });
    render();
  }

  function edit(event) {
    const target = event.target;
    if (!target.dataset.field || locked()) return;
    const index = Number(target.closest("tr").dataset.line);
    const key = target.dataset.field;
    state().rows[index][key] = key === "selected" ? target.checked : target.value.trim();
    if (key !== "selected") state().failures.clear();
    render();
  }
  on($("#ms-rows"), "change", edit);
  on($("#ms-upload"), "change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || locked()) return;
    const token = ++revision;
    try {
      if (file.size > 512 * 1024) throw new Error("清单过大，请分批导入。");
      const text = await file.text();
      if (signal.aborted || locked() || revision !== token) return;
      const rows = readMixSheet(text);
      if (!state().rows.length) recordEdit(() => setRows(rows));
      else {
        $("#ms-text").value = text;
        $(".ms-entry").hidden = false;
        report(`已读入 ${rows.length} 条，点击「应用清单」替换现有行。`);
      }
    } catch (error) { if (!signal.aborted) report(error.message); }
  });
  on($(".mix-output"), "click", event => {
    const button = event.target.closest("[data-ms]");
    if (!button || locked()) return;
    const action = button.dataset.ms;
    const index = Number(button.closest("[data-line]")?.dataset.line);
    const rows = state().rows;
    const save = (list, name) => download(new Blob([writeMixSheet(list)], { type: "text/csv;charset=utf-8" }), name);
    revision++;
    report("");
    if (action === "sheet" || action === "classic") return setSheet(action === "sheet");
    if (action === "template") return save(sheetExample(15), "Frame_出片模板.csv");
    if (action === "save") return save(rows, "Frame_出片清单.csv");
    if (action === "upload") return $("#ms-upload").click();
    if (action === "paste") {
      $(".ms-entry").hidden = false;
      $("#ms-text").value = rows.length ? writeMixSheet(rows).slice(1) : "";
      $("#ms-text").focus();
      $("#ms-text").select();
      return;
    }
    if (action === "cancel") { $(".ms-entry").hidden = true; return; }
    if (action === "apply") {
      try { setRows(readMixSheet($("#ms-text").value)); }
      catch (error) { report(error.message); }
      return;
    }
    if (action === "filter") filter = button.dataset.filter;
    if (action === "reset") {
      if (confirm("清空出片清单和本页生成的文件？已导入的素材会保留。")) setRows([]);
      return;
    }
    if (action === "delete") return setRows(rows.filter((_, i) => i !== index));
    if (action === "add") {
      if (rows.length >= sheetLimit) return report("每批最多 50 行。");
      const number = String(rows.length + 1).padStart(2, "0");
      setRows([...rows, { number, language: "", hook: "", body: "", tail: "" }]);
      $(`#ms-rows [data-line="${rows.length}"] [data-field=language]`)?.focus();
      $(".ms-scroll").scrollTop = $(".ms-scroll").scrollHeight;
      return;
    }
    if (action === "select" || action === "clear")
      for (const item of plan()) rows[item.index].selected = action === "select" && (filter === "all" || filter === item.status);
    if (action === "preview") return void showPreview(plan()[index]);
    if (action === "render") return queueMicrotask(run);
    if (action === "check" && !locked()) return api.checkOutputs(plan().flatMap(item => item.result ? [item.result] : []));
    if (action === "download") return void withOperation("正在打包成片", (stop, update) =>
      downloadResults(plan().flatMap(j => j.result ? [j.result] : []), stop, update));
    render();
  });
  return { setSheet, render, setRows, showPreview, plan };
}
