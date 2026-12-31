import { normalizeMixSettings } from "./mix-model.js";

const columns = [
  ["number", "序号", "编号", "sequence", "id"],
  ["language", "语言", "语种", "lang", "locale"],
  ["hook", "片头", "开头"],
  ["body", "正片", "成片", "主体"],
  ["tail", "尾版", "尾板", "片尾", "endcard", "outro"],
];
export const sheetLimit = 50;

// Excel paste uses tabs. CSV may contain commas, double quotes or CRLF inside fields.
function readTable(value) {
  const text = value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (text.length > 512 * 1024) throw new Error("清单过大，请分批导入。");
  const header = text.split("\n", 1)[0];
  const separator = header.includes("\t") ? "\t" : header.includes(";") ? ";" : ",";
  const lines = [];
  let field = "", fields = [], quoted = false, closed = false;
  for (let i = 0; i <= text.length; i++) {
    const char = text[i] ?? "\n";
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === separator || char === "\n") {
      fields.push(field.trim());
      field = "";
      closed = false;
      if (char === "\n") {
        if (fields.some(Boolean)) lines.push(fields);
        fields = [];
      }
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (closed && char.trim()) throw new Error("清单引号后存在多余字符。");
    else field += char;
  }
  if (quoted) throw new Error("清单中有未配对的双引号。");
  return lines;
}

export function readMixSheet(value) {
  const [headers, ...lines] = readTable(value);
  if (!headers || !lines.length) throw new Error("请粘贴表头和至少一行数据。");
  if (lines.length > sheetLimit) throw new Error(`单批最多 ${sheetLimit} 条，请拆分清单。`);
  const index = {};
  headers.forEach((header, i) => {
    const column = columns.find(names => names.includes(header.normalize("NFKC").toLowerCase()));
    if (!column) return;
    if (column[0] in index) throw new Error(`表头「${header}」重复。`);
    index[column[0]] = i;
  });
  for (const [key, label] of columns.slice(0, 4)) {
    if (!(key in index)) throw new Error(`未找到「${label}」列，请使用示例表头。`);
  }
  return lines.map((line, i) => {
    if (line.length > headers.length && line.slice(headers.length).some(Boolean))
      throw new Error(`第 ${i + 1} 条列数超出表头，文件名含逗号时请用双引号包围。`);
    const row = {};
    for (const [key] of columns) {
      const cell = line[index[key]] ?? "";
      if (cell.length > 1024 || /[\u0000-\u001f]/.test(cell))
        throw new Error(`第 ${i + 1} 条含换行、控制字符或过长内容。`);
      row[key] = cell.replace(/^'(?=[=+\-@])/, "");
    }
    return row;
  });
}

export function writeMixSheet(rows) {
  const cell = value => '"' + value.replace(/^[=+\-@]/, "'$&").replaceAll('"', '""') + '"';
  const data = rows.map(row => columns.map(([key]) => cell(row[key] || "")).join(","));
  return "\uFEFF" + [columns.map(([, label]) => label).join(","), ...data].join("\r\n") + "\r\n";
}

export function sheetExample(count = 3) {
  return Array.from({ length: count }, (_, i) => {
    const language = ["DE", "FR", "ES"][i % 3];
    return { number: String(i + 1).padStart(2, "0"), language,
      hook: "intro.mp4", body: "story.mp4", tail: `end-${language}.mp4` };
  });
}

const filenameKey = name => name.trim().normalize("NFC").toLowerCase();
const rowKey = row => [row.number.normalize("NFKC").replace(/^0+(?=\d)/, "").padStart(2, "0"),
  row.language.toUpperCase()].join("_");

// A file's per-import ID changes on replacement, including same-size, same-name edits.
// These keys are only for this tab. Never infer that older records still have output bytes.
export function buildSheetPlan(rows, pool, raw, results = new Map(), failures = new Map()) {
  const settings = normalizeMixSettings(raw);
  const { width, height, fps, format, fit, backgroundColor, videoBitsPerSecond,
    transition, transitionDuration, transparentBackground, prefix } = settings;
  const assets = new Map();
  for (const asset of pool) {
    const key = filenameKey(asset.name);
    if (!assets.has(key)) assets.set(key, []);
    assets.get(key).push(asset);
  }
  const counts = new Map();
  for (const row of rows) counts.set(rowKey(row), (counts.get(rowKey(row)) || 0) + 1);
  return rows.map((row, index) => {
    const id = rowKey(row);
    const problems = [];
    if (!/^\d{1,4}$/.test(row.number.normalize("NFKC"))) problems.push("序号须为 1–4 位数字");
    if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(row.language)) problems.push("语言请填 DE、FR 等代码");
    if (counts.get(id) > 1) problems.push("同一序号和语言重复");
    const clips = [];
    for (const [key, label] of columns.slice(2)) {
      if (key === "tail" && !row[key]) continue;
      const candidates = assets.get(filenameKey(row[key])) || [];
      const source = candidates[0];
      if (!row[key]) problems.push(`请填写${label}`);
      else if (!source) problems.push(`缺少${label}「${row[key]}」`);
      else if (candidates.length > 1) problems.push(`${label}有同名文件「${row[key]}」`);
      else if (!source.selected) problems.push(`${label}未勾选`);
      else if (!(source.end - source.start >= 1 / fps - 1e-7)) problems.push(`${label}不足一帧`);
      else clips.push(source);
    }
    const name = `${prefix.slice(0, 54)}_${row.language.toUpperCase()}_${id.split("_")[0]}.${format}`;
    const key = JSON.stringify([name, clips.map(c => [c.id, c.start, c.end, c.volume]),
      width, height, fps, fit, backgroundColor, format === "mov" ? transparentBackground : videoBitsPerSecond,
      transition, transition === "none" ? null : transitionDuration]);
    const saved = results.get(id);
    const result = !problems.length && saved?.key === key ? saved : null;
    const failure = failures.get(key);
    const status = problems.length ? "invalid" : result ? "done" : failure ? "failed" : saved ? "changed" : "ready";
    const duration = clips.reduce((n, clip) => n + clip.end - clip.start, 0);
    return { index, id, name, key, clips, settings, status, duration, result,
      message: problems.join(" · ") || failure || "" };
  });
}
