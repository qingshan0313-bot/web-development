import {
  CHOICE_DEFAULTS, CHOICE_FONTS, CHOICE_LIMIT, CHOICE_MODES, CHOICE_PRESETS,
  CHOICE_SIZES, buildChoiceSchedule, choiceHasAlpha, choicePreset, choiceTypography,
} from "./choice-model.js";
import { measureChoices, renderChoices } from "./choice-renderer.js";
import { createChoiceAudio, choiceAudioWav } from "./choice-audio.js";
import { canvasBlob, download, zipFiles } from "./media.js";
import { VIDEO_FORMATS, exportCanvasVideo, videoFilename } from "./video-export.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const TABS = [["content", "内容"], ["appearance", "外观"], ["animation", "动画"]];
const COLORS = [["fill", "底板"], ["border", "描边"], ["text", "文字"], ["active", "选中底色"], ["activeText", "选中文字"]];
const OPTION_LIMIT = 160;
const frameCount = (schedule, fps) => Math.ceil(schedule.duration * fps - 1e-7);

export function setupChoiceEditor(api) {
  const { mountTool, canvasPreview, field, input, select, escapeHTML, icon,
    createTimeline, on, addCleanup, registerUndo, runOperation } = api;
  const initialPreset = "twilight";
  let project = {
    ...structuredClone(CHOICE_DEFAULTS), ...choicePreset(initialPreset), preset: initialPreset,
    width: 86, height: 84, gap: 16, size: 30, weight: 700, questionColor: "#ffffff",
  };
  let family = CHOICE_PRESETS[initialPreset].family;
  let thumbnailKey = "";
  let schedule, layout, timeline, audioContext, audioSource;
  let tab = "content";

  const keyed = (key, html) => html.replace(/<(input|select)\b/, `<$1 data-choice-key="${key}"`);
  const text = (label, key, length) => field(label, keyed(key, input(`choice-${key}`, project[key], "text", `maxlength="${length}"`)));
  const menu = (label, key, entries) => field(label, keyed(key, select(`choice-${key}`, entries, project[key])));
  const color = (label, key) => field(label, keyed(key, input(`choice-${key}`, project[key], "color")));
  const check = (label, key) => `<label class="choice-check"><input type="checkbox" id="choice-${key}" data-choice-key="${key}">${label}</label>`;
  const slider = (label, key, min, max, unit, step = 1) =>
    `<div class="choice-slider"><label for="choice-${key}">${label}</label><output for="choice-${key}" data-choice-output="${key}" data-unit="${unit}"></output>
    ${keyed(key, input(`choice-${key}`, project[key], "range", `min="${min}" max="${max}" step="${step}"`))}</div>`;
  const heading = (title) => `<h3 class="choice-section-heading">${title}</h3>`;
  const pair = (first, second) => `<div class="field-row">${first}${second}</div>`;
  const positionMenu = (label, key) => menu(label, key, []);
  const content = `
    ${check("显示问题", "showQuestion")}
    <div id="choice-question-fields">${text("问题文字", "question", 120)}</div>
    <div class="choice-list-heading"><h3>选项</h3><span id="choice-count"></span></div>
    <div id="choice-rows"></div>
    <button type="button" id="choice-add" class="button secondary choice-add" data-choice-action="add">${icon("plus")}添加选项</button>
    <details class="choice-details"><summary>批量粘贴选项</summary>
      ${field("每行一个选项", '<textarea id="choice-paste" rows="3" placeholder="粘贴后替换当前选项"></textarea>')}
      <button type="button" class="button secondary" data-choice-action="paste">应用到选项</button>
      <p id="choice-paste-status" class="choice-feedback" role="status"></p>
    </details>`;
  const appearance = `
    ${heading("底板与排版")}
    ${pair(menu("形状", "shape", [["rounded", "圆角矩形"], ["pill", "胶囊"], ["ticket", "票券切口"], ["bevel", "四角切边"]]),
      menu("表面", "finish", [["flat", "纯色"], ["sheen", "微光渐变"], ["glass", "玻璃亮面"], ["neon", "发光描边"]]))}
    ${menu("选项排列", "columns", [[1, "纵向单列"], [2, "横向双列"]])}
    ${pair(slider("选项区宽度", "width", 32, 96, "%"), slider("选项高度", "height", 44, 240, "px"))}
    ${pair(slider("选项间距", "gap", 0, 140, "px"), slider("圆角 / 切角", "radius", 0, 64, "px"))}
    ${pair(slider("水平位置", "x", 0, 100, "%"), slider("垂直位置", "y", 0, 100, "%"))}
    ${pair(slider("描边宽度", "stroke", 0, 12, "px"), slider("底板阴影", "shadow", 0, 32, "px"))}
    ${pair(slider("底板不透明度", "opacity", 0, 100, "%"), slider("选中不透明度", "activeOpacity", 0, 100, "%"))}
    ${heading("字体与配色")}
    ${pair(menu("字体", "font", Object.keys(CHOICE_FONTS).map((name, index) => [name, ["无衬线", "衬线", "等宽"][index]])),
      menu("字重", "weight", [[400, "常规"], [500, "中等"], [700, "加粗"]]))}
    ${pair(slider("选项字号", "size", 14, 84, "px"), slider("问题字号", "questionSize", 16, 84, "px"))}
    ${pair(menu("选项对齐", "alignment", [["left", "靠左"], ["center", "居中"]]), check("显示 A / B / C", "letters"))}
    <div class="choice-color-grid">${COLORS.map(([key, label]) => color(label, key)).join("")}${color("悬停颜色", "hoverColor")}${color("问题文字", "questionColor")}</div>`;
  const animation = `
    ${menu("动画模式", "mode", CHOICE_MODES.map(([key, name]) => [key, name]))}
    <p id="choice-mode-note" class="choice-note"></p>
    <div id="choice-motion-fields">
      ${pair(positionMenu("首个悬停", "first"), slider("来回趟数", "passes", 1, 6, "趟"))}
      ${pair(slider("切换间隔", "interval", 0.1, 1.5, "秒", 0.05), slider("放大幅度", "scale", 0, 22, "%"))}
      <div id="choice-cursor-fields">
        ${pair(menu("光标形状", "cursorStyle", [["arrow", "箭头"], ["dot", "圆点"]]), color("光标颜色", "cursorColor"))}
        ${pair(slider("光标大小", "cursorSize", 50, 180, "%"), slider("光标移动时间", "movement", 0.08, 0.8, "秒", 0.02))}
        ${check("显示点击波纹", "ripple")}
      </div>
    </div>
    ${positionMenu("最终选择", "final")}
    ${pair(slider("开场等待", "delay", 0, 8, "秒", 0.05), slider("结尾停留", "hold", 0.2, 8, "秒", 0.05))}
    ${check("锁定总时长", "lock")}
    <div id="choice-target-fields">${slider("目标时长", "target", 0.5, 30, "秒", 0.05)}</div>
    ${heading("音效")}
    ${check("启用音效", "audio")}
    <div id="choice-audio-fields">
      ${pair(check("悬停音", "hover"), slider("悬停音量", "hoverVolume", 0, 100, "%"))}
      ${pair(check("确认音", "click"), slider("确认音量", "clickVolume", 0, 100, "%"))}
    </div>`;
  const output = `
    <button type="button" id="export" class="button primary export-button">${icon("download")}<span></span></button>
    <div class="choice-export-summary" id="choice-export-summary"></div>
    ${menu("画幅与分辨率", "resolution", Object.entries(CHOICE_SIZES).map(([key, size], index) =>
      [key, `${["竖屏", "竖屏", "横屏", "横屏", "方形"][index]} · ${size.join(" × ")}`]))}
    ${menu("帧率", "fps", [24, 25, 30, 50, 60].map((fps) => [fps, `${fps} fps`]))}
    ${menu("文件格式", "format", [...VIDEO_FORMATS, ["png", "PNG 帧序列 · ZIP"]])}
    <div id="choice-codec-fields">${menu("WebM 编码", "codec", [["vp9", "VP9"], ["vp8", "VP8"]])}</div>
    <div id="choice-alpha-fields">${check("透明背景", "alpha")}</div>
    <div id="choice-background-fields">${color("背景颜色", "background")}</div>
    <p id="choice-format-note" class="choice-note"></p>`;

  mountTool("choices",
    `<div class="choice-tabs" role="tablist" aria-label="选项动画设置">${TABS.map(([key, label]) =>
      `<button type="button" role="tab" id="choice-tab-${key}" aria-controls="choice-panel-${key}" data-choice-tab="${key}">${label}</button>`).join("")}</div>
    ${[content, appearance, animation].map((html, index) => {
      const key = TABS[index][0];
      return `<section id="choice-panel-${key}" class="choice-tab-panel" role="tabpanel" aria-labelledby="choice-tab-${key}">${html}</section>`;
    }).join("")}`,
    `<div class="choice-preview-toolbar">
      <button type="button" id="choice-tools-jump" class="button secondary" aria-controls="choice-tools">预设与导出</button>
      <label class="choice-check"><input id="choice-loop" type="checkbox">循环</label>
      <label><span>衬底</span>${select("choice-preview-bg", [["checker", "棋盘格"], ["dark", "深色"], ["light", "浅色"]], "checker")}</label>
    </div>${canvasPreview(720, 1280, "", true)}`,
    `<aside class="choice-tools settings-panel" id="choice-tools" aria-labelledby="choice-tools-heading">
      <div class="panel-heading"><h2 id="choice-tools-heading" tabindex="-1">预设与导出</h2><button type="button" class="button secondary account-preset-open" data-account-preset-open aria-haspopup="dialog" title="保存问题、选项、动画和导出设置">账号预设</button></div>
      <div class="choice-tools-body">
        <div class="choice-gallery-heading"><h3>气泡样式</h3><button type="button" data-choice-result>预览选中效果</button></div>
        <div class="choice-families" role="group" aria-label="气泡系列">
          <button type="button" data-family="pink">粉色</button>
          <button type="button" data-family="violet">紫色</button>
          <button type="button" data-family="classic">经典</button>
        </div>
        <div class="choice-style-options">
          <label class="choice-check"><input type="checkbox" id="choice-type-follow" checked>套用推荐排版</label>
          ${check("显示装饰", "ornaments")}
        </div>
        <div class="choice-presets">${Object.entries(CHOICE_PRESETS).map(([key, preset]) => `
          <button type="button" data-choice-preset="${key}" class="choice-preset" aria-pressed="false">
            <canvas width="560" height="244" aria-hidden="true"></canvas><span>${preset.label}</span>
          </button>`).join("")}</div>
        <p class="choice-style-note" role="status"></p>
        <section class="choice-export-fields" aria-labelledby="choice-export-heading">
          <h3 class="choice-section-heading" id="choice-export-heading">导出设置</h3>
          ${output}
        </section>
      </div>
    </aside>`);

  const editor = $(".editor-layout");
  const settings = $("#settings", editor);
  const tools = $("#choice-tools", editor);
  const canvas = $("#canvas");
  const ctx = canvas.getContext("2d");
  const stage = $(".preview-surface");
  const feedback = $("#choice-paste-status");
  const exportButton = $("#export");

  function selectTab(key, focus = false) {
    tab = key;
    TABS.forEach(([id]) => {
      const button = $(`#choice-tab-${id}`);
      button.tabIndex = key === id ? 0 : -1;
      button.setAttribute("aria-selected", String(key === id));
      $(`#choice-panel-${id}`).hidden = key !== id;
      if (focus && key === id) button.focus();
    });
  }

  function renderRows() {
    $("#choice-rows").innerHTML = project.options.map((option, index) => `
      <article class="choice-option" data-choice-index="${index}">
        <div class="choice-option-header">
          <label for="choice-option-${index}">选项 ${index + 1}</label>
          <button type="button" class="choice-pick" data-choice-action="choose"></button>
          <button type="button" class="choice-remove" data-choice-action="remove" aria-label="删除第 ${index + 1} 项" ${project.options.length === 1 ? "disabled" : ""}>${icon("trash")}</button>
        </div>
        <input class="text-input" id="choice-option-${index}" type="text" maxlength="${OPTION_LIMIT}" data-choice-option="text" value="${escapeHTML(option.text)}">
        <label class="choice-check">
          <input type="checkbox" data-choice-option="custom" ${option.colors ? "checked" : ""}>单独配色
        </label>
        <div class="choice-color-grid" ${option.colors ? "" : "hidden"}>
          ${COLORS.map(([key, label]) => field(label, `<input type="color" data-choice-option="${key}" value="${option.colors?.[key] ?? project[key]}">`)).join("")}
        </div>
      </article>`).join("");
    $("#choice-count").textContent = `${project.options.length} / ${CHOICE_LIMIT} 项`;
    $("#choice-add").disabled = project.options.length === CHOICE_LIMIT;
    const entries = project.options.map((_, index) => `<option value="${index}">选项 ${index + 1}</option>`).join("");
    $("#choice-first").innerHTML = entries;
    $("#choice-final").innerHTML = entries;
  }

  function syncFields() {
    for (const control of $$("[data-choice-key]", editor)) {
      const value = project[control.dataset.choiceKey];
      if (control.type === "checkbox") control.checked = value;
      else if (control.value !== String(value)) control.value = value;
    }
    for (const output of $$("[data-choice-output]", settings)) {
      const value = project[output.dataset.choiceOutput];
      output.value = `${value} ${output.dataset.unit}`;
    }
    $$(".choice-pick", settings).forEach((button, index) => {
      const selected = index === project.final;
      button.textContent = selected ? "最终选择" : "设为最终";
      button.setAttribute("aria-pressed", String(selected));
    });
    $$("[data-choice-preset]", tools).forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.choicePreset === project.preset));
    });
    $("#choice-loop").checked = project.loop;
    $("#choice-preview-bg").value = project.backdrop;
    $("#choice-question-fields").hidden = !project.showQuestion;
    $("#choice-motion-fields").hidden = project.mode === "reveal";
    $("#choice-cursor-fields").hidden = project.mode !== "cursor";
    $("#choice-target-fields").hidden = !project.lock;
    $("#choice-audio-fields").hidden = !project.audio;
    $("#choice-hover").disabled = project.mode === "reveal";
    $("#choice-hoverVolume").disabled = project.mode === "reveal" || !project.hover;
    $("#choice-clickVolume").disabled = !project.click;
    $("#choice-scale").disabled = project.mode !== "scale";
    $("#choice-mode-note").textContent = CHOICE_MODES.find(([key]) => key === project.mode)[2];
    $("#choice-codec-fields").hidden = project.format !== "webm";
    $("#choice-alpha-fields").hidden = project.format === "mp4";
    $("#choice-background-fields").hidden = choiceHasAlpha(project);
    $("#choice-format-note").textContent = {
      mp4: "H.264 视频，使用所选背景色。",
      mov: "ProRes 4444，适合导入剪辑软件。勾选透明背景即可保留透明通道。",
      webm: "适合用于网页或支持 WebM 的剪辑软件。",
      png: "逐帧生成 PNG 并打包下载，适合导入为图像序列。",
    }[project.format];
    $("span", exportButton).textContent = project.format === "png" ? "导出 PNG 序列" : `导出 ${project.format.toUpperCase()}`;
  }

  function syncPreview() {
    const [width, height] = CHOICE_SIZES[project.resolution];
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    schedule = buildChoiceSchedule(project);
    layout = measureChoices(ctx, project);
    stage.dataset.backdrop = project.backdrop;
    const size = `${width} × ${height} · ${project.fps} fps`;
    const seconds = `${Number(schedule.duration.toFixed(2))} 秒`;
    $("#preview-info").textContent = `${size} · ${seconds}${choiceHasAlpha(project) ? " · 透明" : ""}`;
    $("#choice-export-summary").textContent = `${seconds} · ${frameCount(schedule, project.fps)} 帧`;
    timeline?.refresh();
  }

  function stopSound() {
    audioSource?.stop();
    audioSource?.disconnect();
    audioSource = null;
  }

  function startSound(time) {
    if (!project.audio || !globalThis.AudioContext) return;
    const audio = createChoiceAudio(project, schedule, schedule.duration);
    if (!audio || time >= audio.duration) return;
    audioContext ||= new AudioContext();
    void audioContext.resume().catch(() => {});
    audioSource = audioContext.createBufferSource();
    audioSource.buffer = audio;
    audioSource.connect(audioContext.destination);
    audioSource.start(0, time);
  }

  addCleanup(() => {
    stopSound();
    if (audioContext) void audioContext.close().catch(() => {});
  });

  function update(rebuildRows = false) {
    if (rebuildRows) renderRows();
    syncFields();
    syncPreview();
    drawGallery();
  }

  selectTab(tab);
  update(true);
  timeline = createTimeline({
    duration: () => schedule.duration,
    segments: () => schedule.segments,
    draw: (time) => {
      renderChoices(ctx, project, schedule, layout, time);
      const label = time >= schedule.chosenAt && schedule.chosenAt > 0 ? "回到开场" : "预览选中效果";
      const result = $("[data-choice-result]", tools);
      if (result.textContent !== label) result.textContent = label;
    },
    loop: () => project.loop,
    onPlay: startSound,
    onPause: stopSound,
  });

  function drawGallery() {
    const active = CHOICE_PRESETS[project.preset];
    $(".choice-style-note", tools).textContent = "当前 · " + active.label +
      (project.options.some(o => o.colors) ? "　单独配色优先" : "　上方为常态，下方为选中效果");
    const other = project.options.findIndex((_, index) => index !== project.final);
    const snippets = [other < 0 ? 0 : other, project.final].map(index => {
      const value = Array.from(project.options[index].text.trim());
      return value.length > 12 ? value.slice(0, 11).join("") + "…" : value.join("") || "选项";
    });
    const follow = $("#choice-type-follow").checked;
    const nextKey = JSON.stringify([family, snippets, follow, project.ornaments, project.font, project.letters, project.alignment]);
    if (nextKey === thumbnailKey) return;
    thumbnailKey = nextKey;
    for (const button of $$("[data-family]", tools))
      button.setAttribute("aria-pressed", String(button.dataset.family === family));
    for (const button of $$("[data-choice-preset]", tools)) {
      const key = button.dataset.choicePreset;
      button.hidden = (CHOICE_PRESETS[key].family || "classic") !== family;
      if (button.hidden) continue;
      const sample = {
        ...CHOICE_DEFAULTS, ...choicePreset(key), preset: key, showQuestion: false,
        letters: project.letters, alignment: project.alignment, font: project.font,
        options: snippets.map(text => ({ text })), final: 1, width: 90, height: 100,
        gap: 16, size: 39, weight: 700, format: "png", ornaments: project.ornaments,
        ...(follow ? choiceTypography(key) : {}),
      };
      const preview = $("canvas", button).getContext("2d");
      const timing = buildChoiceSchedule(sample);
      renderChoices(preview, sample, timing, measureChoices(preview, sample, .9), timing.duration);
    }
  }

  on(tools, "click", (event) => {
    const tab = event.target.closest("[data-family]");
    if (tab) {
      family = tab.dataset.family;
      drawGallery();
    }
    if (event.target.closest("[data-choice-result]")) {
      timeline.seek(timeline.getCurrentTime() >= schedule.chosenAt && schedule.chosenAt > 0
        ? 0 : Math.min(schedule.duration, schedule.chosenAt + .4));
    }
  });

  const changeSetting = ({ target }) => {
    const key = target.dataset.choiceKey;
    if (!key) {
      const optionKey = target.dataset.choiceOption;
      if (!optionKey) return;
      const row = target.closest("[data-choice-index]");
      const option = project.options[Number(row.dataset.choiceIndex)];
      if (optionKey === "text") option.text = target.value;
      else if (optionKey === "custom") {
        if (target.checked) {
          option.colors = Object.fromEntries(COLORS.map(([name]) => [name, project[name]]));
          $$('input[type="color"]', row).forEach((control) => control.value = option.colors[control.dataset.choiceOption]);
        } else delete option.colors;
        $(".choice-color-grid", row).hidden = !target.checked;
      } else option.colors[optionKey] = target.value;
    } else {
      const value = typeof project[key] === "number" ? Number(target.value) :
        target.type === "checkbox" ? target.checked : target.value;
      project[key] = value;
    }
    update();
  };
  on(settings, "input", changeSetting);
  on(tools, "input", changeSetting);
  on($("#choice-type-follow"), "change", drawGallery);
  on(tools, "click", (event) => {
    const preset = event.target.closest("[data-choice-preset]")?.dataset.choicePreset;
    if (!preset) return;
    const themed = !!CHOICE_PRESETS[preset].family;
    const previous = CHOICE_PRESETS[project.preset];
    if (project.questionColor === (previous.family ? "#ffffff" : CHOICE_DEFAULTS.questionColor))
      project.questionColor = themed ? "#ffffff" : CHOICE_DEFAULTS.questionColor;
    const type = $("#choice-type-follow").checked ? choiceTypography(preset) : {};
    Object.assign(project, { shadow: 0 }, choicePreset(preset), type, { preset });
    update();
  });
  on($("#choice-tools-jump"), "click", () => {
    $("#choice-tools-heading").focus({ preventScroll: true });
    tools.scrollIntoView({ block: "start" });
  });
  on($("#choice-preview-bg"), "input", ({ target }) => {
    project.backdrop = target.value;
    stage.dataset.backdrop = project.backdrop;
  });
  on($("#choice-loop"), "input", ({ target }) => { project.loop = target.checked; });

  on($(".choice-tabs", settings), "keydown", (event) => {
    const index = TABS.findIndex(([key]) => key === event.target.dataset.choiceTab);
    if (index < 0) return;
    const next = {
      ArrowLeft: (index + TABS.length - 1) % TABS.length,
      ArrowRight: (index + 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(TABS[next][0], true);
  });

  on(settings, "click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.choiceTab) {
      selectTab(button.dataset.choiceTab);
      return;
    }
    const row = button.closest("[data-choice-index]");
    const index = Number(row?.dataset.choiceIndex);
    switch (button.dataset.choiceAction) {
      case "add":
        project.options.push({ text: "" });
        update(true);
        $(`#choice-option-${project.options.length - 1}`).focus();
        break;
      case "choose":
        project.final = index;
        update();
        if (timeline.getCurrentTime() >= schedule.chosenAt) timeline.seek(schedule.chosenAt);
        break;
      case "remove":
        project.options.splice(index, 1);
        for (const key of ["first", "final"]) {
          project[key] = Math.min(project.options.length - 1, project[key] - Number(project[key] > index));
        }
        update(true);
        $(`#choice-option-${Math.min(index, project.options.length - 1)}`).focus();
        break;
      case "paste": {
        const lines = $("#choice-paste").value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (!lines.length || lines.length > CHOICE_LIMIT || lines.some((line) => line.length > OPTION_LIMIT)) {
          feedback.textContent = `请输入 1–${CHOICE_LIMIT} 个选项，每项最多 ${OPTION_LIMIT} 字。`;
          return;
        }
        project.options = lines.map((text, index) => ({ ...project.options[index], text }));
        project.first = Math.min(project.first, lines.length - 1);
        project.final = Math.min(project.final, lines.length - 1);
        update(true);
        feedback.textContent = `已应用 ${lines.length} 个选项。`;
        break;
      }
    }
  });

  on(exportButton, "click", () => {
    const empty = project.options.findIndex(({ text }) => !text.trim());
    if (empty >= 0) {
      selectTab("content");
      const field = $(`#choice-option-${empty}`);
      field.focus();
      api.toast(`请填写或删除空白的选项 ${empty + 1}。`);
      return;
    }
    timeline.pause();
    const { format, fps, codec } = project;
    const [width, height] = CHOICE_SIZES[project.resolution];
    const snapshot = structuredClone(project);
    const exportSchedule = buildChoiceSchedule(snapshot);
    const frames = frameCount(exportSchedule, fps);
    const renderCanvas = document.createElement("canvas");
    renderCanvas.width = width;
    renderCanvas.height = height;
    const exportContext = renderCanvas.getContext("2d");
    const exportLayout = measureChoices(exportContext, snapshot);
    const draw = (time) => renderChoices(exportContext, snapshot, exportSchedule, exportLayout, time, {exportText:true});
    runOperation("正在导出选项动画", async (signal, updateProgress) => {
      if (format === "png") {
        const images = [];
        let bytes = 0;
        for (let index = 0; index < frames; index++) {
          signal.throwIfAborted();
          draw(index / fps);
          const blob = await canvasBlob(renderCanvas);
          bytes += blob.size;
          if (bytes > 256 * 1024 * 1024) throw new Error("PNG 序列超过 256 MiB，请缩短时长或降低分辨率。");
          images.push({ blob, name: `frame-${String(index + 1).padStart(5, "0")}.png` });
          updateProgress((index + 1) / frames * 0.85, `正在生成帧 ${index + 1} / ${frames}`);
        }
        const zip = await zipFiles(images, {
          signal, onProgress: (progress) => updateProgress(0.85 + progress * 0.15, "正在打包 PNG 序列"),
        });
        signal.throwIfAborted();
        download(zip, "Frame_选项动画_PNG序列.zip");
        return;
      }
      const audio = createChoiceAudio(snapshot, exportSchedule, frames / fps);
      const blob = await exportCanvasVideo(renderCanvas, draw, {
        format, fps, duration: exportSchedule.duration, webmCodec: codec,
        alpha: choiceHasAlpha(snapshot),
        proResDetail: true,
        audioBuffer: format !== "mov" ? audio : undefined,
        audioBlob: format === "mov" ? choiceAudioWav(audio) : undefined,
        onProgress: updateProgress, signal,
      });
      signal.throwIfAborted();
      download(blob, videoFilename("Frame_选项动画", format));
    });
  });

  function restoreProject(state) {
    project = state;
    family = CHOICE_PRESETS[project.preset]?.family || "classic";
    feedback.textContent = "";
    update(true);
  }
  registerUndo({
    capture: () => project,
    restore: restoreProject,
    preset: {
      capture: () => ({ project }),
      apply: (state) => restoreProject(state.project),
    },
  });
}
