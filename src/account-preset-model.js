import { normalizeChatProject } from "./chat-model.js";
import { CHOICE_DEFAULTS, CHOICE_FONTS, CHOICE_LIMIT, CHOICE_MODES, CHOICE_PRESETS, CHOICE_SIZES } from "./choice-model.js";
import { normalizeMixSettings } from "./mix-model.js";
import { normalizeSmartOptions, normalizeSmartSettings, normalizeSmartUniform } from "./smart-model.js";

const colorPattern = /^#[\da-f]{6}$/i;
const format = ["mp4", "mov", "webm"];
const isObject = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));

const controlRules = {
  compose: {
    "bg-color": "color", resolution: ["1280x720", "1920x1080", "1080x1080", "720x1280"],
    "video-scale": [30, 100], "video-format": format, "video-alpha": "boolean",
  },
  rename: { prefix: 80, start: [0, 999999], digits: ["2", "3", "4"], pattern: ["simple", "date", "original"] },
  subtitles: { "subtitle-source": 262144, "subtitle-duration": [0.1, 600] },
  polaroid: { caption: 35, "photo-date": 35, "paper-color": "color", "photo-text-color": "color" },
  bubbles: {
    "bubble-text": 100, "bubble-side": ["left", "right"], "bubble-color": "color",
    "bubble-text-color": "color", "bubble-size": [24, 64],
  },
  timer: {
    "timer-seconds": [1, 60], "timer-title": 24, "timer-end": 24,
    "timer-ratio": ["portrait", "landscape"], "timer-bg": "color", "timer-color": "color",
    "animation-format": format, "animation-alpha": "boolean",
  },
  palette: { "picked-color": "color" },
};

export const ACCOUNT_PRESET_PATH = "/api/presets";
export const ACCOUNT_PRESET_TOOLS = [...Object.keys(controlRules), "mix", "smart", "chat", "choices"];
export const ACCOUNT_PRESET_BYTES = 256 * 1024;

export function accountPresetControlIds(tool) {
  return Object.keys(controlRules[tool] || {});
}

function normalizeControls(tool, controls) {
  const settings = {};
  for (const [key, rule] of Object.entries(controlRules[tool] || {})) {
    const value = controls?.[key];
    if (value === undefined) continue;
    const text = typeof value === "string";
    let valid;
    if (rule === "boolean") valid = typeof value === "boolean";
    else if (rule === "color") valid = text && colorPattern.test(value);
    else if (typeof rule === "number") valid = text && value.length <= rule;
    else if (typeof rule[0] === "number") {
      const number = Number(value);
      valid = text && value.trim() && Number.isFinite(number) && number >= rule[0] && number <= rule[1];
    } else valid = rule.includes(value);
    if (!valid) throw new Error("部分参数无效，请检查当前设置后再保存。");
    settings[key] = value;
  }
  return settings;
}

const choiceEnums = {
  preset: Object.keys(CHOICE_PRESETS),
  shape: ["rounded", "pill", "ticket", "bevel"],
  finish: ["flat", "sheen", "glass", "neon"],
  columns: [1, 2],
  alignment: ["left", "center"],
  font: Object.keys(CHOICE_FONTS),
  weight: [400, 500, 700],
  mode: CHOICE_MODES.map(([id]) => id),
  cursorStyle: ["arrow", "dot"],
  resolution: Object.keys(CHOICE_SIZES),
  fps: [24, 25, 30, 50, 60],
  format: [...format, "png"],
  codec: ["vp9", "vp8"],
  backdrop: ["checker", "dark", "light"],
};

const choiceRanges = {
  width: [32, 96], height: [44, 240], gap: [0, 140], radius: [0, 64],
  x: [0, 100], y: [0, 100], stroke: [0, 12], shadow: [0, 32],
  opacity: [0, 100], activeOpacity: [0, 100], size: [14, 84], questionSize: [16, 84],
  passes: [1, 6], interval: [0.1, 1.5], scale: [0, 22], movement: [0.08, 0.8],
  cursorSize: [50, 180], delay: [0, 8], hold: [0.2, 8], target: [0.5, 30],
  hoverVolume: [0, 100], clickVolume: [0, 100],
};

function normalizeChoiceProject(value) {
  const project = structuredClone(CHOICE_DEFAULTS);
  for (const [key, allowed] of Object.entries(choiceEnums)) {
    if (allowed.includes(value[key])) project[key] = value[key];
  }
  for (const [key, [min, max]] of Object.entries(choiceRanges)) {
    if (typeof value[key] === "number" && Number.isFinite(value[key])) {
      const number = key === "passes" ? Math.round(value[key]) : value[key];
      project[key] = Math.max(min, Math.min(max, number));
    }
  }
  for (const [key, fallback] of Object.entries(CHOICE_DEFAULTS)) {
    if (typeof fallback === "boolean" && typeof value[key] === "boolean") project[key] = value[key];
    if (typeof fallback === "string" && colorPattern.test(fallback) &&
        typeof value[key] === "string" && colorPattern.test(value[key])) project[key] = value[key];
  }
  if (typeof value.question === "string") project.question = value.question.slice(0, 120);
  if (Array.isArray(value.options) && value.options.length > 0) {
    project.options = value.options.slice(0, CHOICE_LIMIT).map((option) => {
      const entry = { text: typeof option?.text === "string" ? option.text.slice(0, 160) : "" };
      if (isObject(option?.colors)) {
        entry.colors = Object.fromEntries(["fill", "border", "text", "active", "activeText"].map((key) => [
          key, typeof option.colors[key] === "string" && colorPattern.test(option.colors[key]) ? option.colors[key] : project[key],
        ]));
      }
      return entry;
    });
  }
  for (const key of ["first", "final"]) {
    const index = Number.isInteger(value[key]) ? value[key] : project[key];
    project[key] = Math.max(0, Math.min(project.options.length - 1, index));
  }
  return project;
}

export function normalizeAccountPreset(tool, input) {
  if (!ACCOUNT_PRESET_TOOLS.includes(tool) || !isObject(input))
    throw new Error("预设格式无效。");
  if (tool === "choices") {
    if (!isObject(input.project)) throw new Error("缺少选项动画设置。");
    return { project: normalizeChoiceProject(input.project) };
  }
  if (tool === "chat") return { project: normalizeChatProject(input.project) };
  if (tool === "mix") return { settings: normalizeMixSettings(input.settings) };
  if (tool === "smart" && input.legacyUniformOnly === true) return {
    legacyUniformOnly: true, uniform: normalizeSmartUniform(input.uniform),
  };
  if (tool === "smart") return {
    settings: normalizeSmartSettings(input.settings),
    options: normalizeSmartOptions(input.options),
    uniform: normalizeSmartUniform(input.uniform),
  };
  const settings = { controls: normalizeControls(tool, input.controls) };
  if (tool === "subtitles") {
    settings.rows = Array.isArray(input.rows) ? input.rows.map((row) => ({
      start: typeof row?.start === "string" ? row.start : "",
      end: typeof row?.end === "string" ? row.end : "",
      text: typeof row?.text === "string" ? row.text : "",
    })) : [];
  }
  if (tool === "palette") {
    settings.colors = Array.isArray(input.colors)
      ? input.colors.filter((color) => typeof color === "string" && colorPattern.test(color)).slice(0, 24) : [];
  }
  return settings;
}

export const ACCOUNT_PRESET_BACKUP_FORMAT = "frame-account-presets";
export const ACCOUNT_PRESET_BACKUP_BYTES = ACCOUNT_PRESET_BYTES * 100 + 65536;

export function normalizeAccountPresetBackup(tool, input) {
  if (!isObject(input) || input.format !== ACCOUNT_PRESET_BACKUP_FORMAT || input.version !== 1 ||
      input.tool !== tool || !Array.isArray(input.presets) || input.presets.length > 100)
    throw new Error("请选择本工具的有效 Frame 预设备份文件。");
  const seen = new Set();
  const presets = input.presets.map(entry => {
    const name = typeof entry?.name === "string" ? entry.name.trim() : "";
    if (!name || name.length > 60 || /[\x00-\x1f\x7f]/.test(name) || seen.has(name.toLowerCase()))
      throw new Error("备份中存在无效或重复的预设名称。");
    seen.add(name.toLowerCase());
    const settings = normalizeAccountPreset(tool, entry.settings);
    if (new TextEncoder().encode(JSON.stringify({name, settings})).byteLength > ACCOUNT_PRESET_BYTES)
      throw new Error("备份中有预设超过 256 KiB。");
    return { name, settings };
  });
  return { format: ACCOUNT_PRESET_BACKUP_FORMAT, version: 1, tool, presets };
}
