export function formatTime(seconds, srt = false) {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  const h = Math.floor(ms / 3600000),
    m = Math.floor(ms / 60000) % 60,
    s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${srt ? "," : "."}${String(ms % 1000).padStart(3, "0")}`;
}
export function parseTime(value) {
  if (/^\d+(\.\d+)?$/.test(value.trim())) return Number(value);
  const match = value.trim().match(/^(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match || Number(match[2]) > 59 || Number(match[3]) > 59) return NaN;
  return (
    Number(match[1]) * 3600 +
    Number(match[2]) * 60 +
    Number(match[3]) +
    Number(match[4].padEnd(3, "0")) / 1000
  );
}

function milliseconds(value) {
  return Math.round(parseTime(value) * 1000);
}

export function subtitleIssues(rows) {
  let previousEnd = 0;
  return rows.map(row => {
    const start = milliseconds(row.start), end = milliseconds(row.end);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end >= 3600000000)
      return "时间格式无效";
    if (end <= start) return "结束时间须晚于开始";
    const overlap = start < previousEnd;
    previousEnd = Math.max(previousEnd, end);
    if (overlap) return "与前面字幕重叠或顺序错误";
    if (!row.text.trim()) return "缺少文字";
    if (/\n\s*\n/.test(row.text.trim())) return "请删除字幕内部的空行";
    return "";
  });
}

export function shiftSubtitles(rows, delta, first = 1, last = rows.length) {
  if (!Number.isSafeInteger(delta) || delta === 0) throw new Error("请输入非零整数毫秒，负数提前，正数延后。");
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > rows.length)
    throw new Error(`请填写 1 到 ${rows.length} 之间的有效条目范围。`);
  const shifted = rows.map((row, i) => {
    if (i + 1 < first || i + 1 > last) return row;
    const start = milliseconds(row.start) + delta, end = milliseconds(row.end) + delta;
    if (start < 0) throw new Error(`第 ${i + 1} 条会提前到 0 秒以前，未修改。`);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end >= 3600000000)
      throw new Error(`第 ${i + 1} 条时间无效，未修改。`);
    return { ...row, start: formatTime(start / 1000), end: formatTime(end / 1000) };
  });
  const issues = subtitleIssues(shifted);
  const index = issues.findIndex(Boolean);
  if (index !== -1) throw new Error(`第 ${index + 1} 条${issues[index]}，未修改。`);
  return shifted;
}

export function replaceSubtitleText(rows, value) {
  const lines = value.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  if (!rows.length || lines.length !== rows.length)
    throw new Error(`需要 ${rows.length} 行，当前 ${lines.length} 行。原字幕未修改。`);
  return rows.map((row, index) => {
    const text = lines[index].trim().replaceAll("\\n", "\n");
    if (!text.trim() || /\n\s*\n/.test(text))
      throw new Error(`第 ${index + 1} 行存在空行，原字幕未修改。`);
    return { ...row, text: text.trim() };
  });
}

// Text tracks only. Never insert imported markup into the document or silently
// apply styles from an untrusted file. WebVTT inline cues remain editable text.
export function readSubtitleDocument(input, extension = "") {
  const text = String(input).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!text) throw new Error("字幕文件为空。");
  const vtt = /^WEBVTT(?:[ \t]|\n|$)/.test(text);
  if (!vtt && /\.vtt$/i.test(extension)) throw new Error("VTT 文件缺少 WEBVTT 标头。");
  const blocks = text.split(/\n[ \t]*\n(?:[ \t]*\n)*/);
  if (vtt && blocks.shift().includes("-->")) throw new Error("VTT 标头后应留一个空行。");
  const rows = [];
  let extras = false;
  const decode = value => value.replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g,
    (_, key) => ({ amp:"&", lt:"<", gt:">", nbsp:"\u00a0", lrm:"\u200e", rlm:"\u200f" })[key]);
  for (const block of blocks) {
    if (vtt && /^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(block)) {
      extras = true;
      continue;
    }
    const lines = block.split("\n");
    const i = rows.length + 1;
    if (!lines[0].includes("-->")) {
      if (!vtt && !/^\d+\s*$/.test(lines[0].trim()))
        throw new Error(`第 ${i} 条字幕的序号或分段有误。`);
      if (vtt) extras = true;
      lines.shift();
    }
    const match = lines.shift()?.trim().match(/^(\S+)\s*-->\s*(\S+)(?:[ \t]+(.+))?$/);
    if (!match || lines.some(line => /^\s*\d+[:.,\d]*\s*-->/.test(line)))
      throw new Error(`第 ${i} 条时间轴有误，请检查分隔空行。`);
    const toTime = str => {
      const full = vtt && /^\d\d:\d\d\.\d{3}$/.test(str) ? "00:" + str : str;
      if (vtt && !/^\d{2,3}:\d{2}:\d{2}\.\d{3}$/.test(full))
        throw new Error(`第 ${i} 条 VTT 时间格式无效。`);
      const seconds = parseTime(full);
      if (!Number.isFinite(seconds) || seconds >= 3600000)
        throw new Error(`第 ${i} 条时间格式无效。`);
      return formatTime(seconds);
    };
    if (match[3]) extras = true;
    let payload = lines.join("\n").trim();
    if (vtt) {
      const plain = payload.replace(/<\/?(?:c|b|i|u|ruby|rt|v|lang)(?:[. \t][^>\n]*)?>|<(?:\d{2,}:)?\d\d:\d\d\.\d{3}>/gi,"");
      if (plain !== payload) extras = true;
      payload = decode(plain);
    }
    if (!payload.trim()) throw new Error(`第 ${i} 条缺少文字。`);
    rows.push({start:toTime(match[1]), end:toTime(match[2]), text:payload});
  }
  if (!rows.length) throw new Error("文件里没有可读的字幕。");
  const issues = subtitleIssues(rows);
  const first = issues.findIndex(Boolean);
  if (first !== -1) throw new Error(`第 ${first + 1} 条${issues[first]}，当前字幕未修改。`);
  return { rows, format:vtt ? "vtt" : "srt", extras };
}

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined,{granularity:"grapheme"}) : null;
export function readingHint(row) {
  const ms = milliseconds(row.end) - milliseconds(row.start);
  if (!Number.isFinite(ms) || ms <= 0) return "";
  if (ms < 500) return "显示不足 0.5 秒";
  const text = row.text.replace(/\s/g,"");
  let length = 0;
  for (const _ of segmenter?.segment(text) || text) length++;
  return length * 1000 > ms * 20 ? `阅读较快（${Math.ceil(length * 1000 / ms)} 字符/秒）` : "";
}

export function subtitleFile(rows, format = "srt") {
  if (format === "vtt") {
    const escape = text => text.trim().replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const cues = rows.map(({start,end,text}) =>
      `${formatTime(parseTime(start))} --> ${formatTime(parseTime(end))}\n${escape(text)}`);
    return new Blob(["WEBVTT\n\n" + cues.join("\n\n") + "\n"], { type:"text/vtt;charset=utf-8" });
  }
  const blocks = rows.map(({ start, end, text }, index) =>
    `${index + 1}\n${formatTime(parseTime(start), true)} --> ${formatTime(parseTime(end), true)}\n${text.trim()}`);
  return new Blob(["\uFEFF" + blocks.join("\n\n") + "\n"], { type: "application/x-subrip;charset=utf-8" });
}

// Tab-separated columns copied from a spreadsheet. Never alter the source track.
export function languageFiles(rows, text, format = "srt") {
  const ext = format === "vtt" ? "vtt" : "srt";
  const [header, ...lines] = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  const codes = header.split("\t").map(code => code.trim().toUpperCase());
  if (codes.length < 2 || new Set(codes).size !== codes.length ||
      codes.some(code => !/^[A-Z]{2,3}(?:[-_][A-Z0-9]{2,8})?$/.test(code)))
    throw new Error("首行请填至少两个不同的语言代码，例如 DE、FR、ES，每列以制表符分开。");
  if (lines.length !== rows.length) throw new Error(`表头后需有 ${rows.length} 行译文，当前 ${lines.length} 行。`);
  const cells = lines.map((line, i) => {
    const parts = line.split("\t");
    if (parts.length !== codes.length || parts.some(value => !value.trim()))
      throw new Error(`第 ${i + 1} 条译文应有 ${codes.length} 列且不能为空。`);
    return parts;
  });
  return codes.map((code, i) => ({
    name: `Frame_字幕_${code}.${ext}`,
    blob: subtitleFile(replaceSubtitleText(rows, cells.map(parts => parts[i]).join("\n")),ext),
  }));
}
