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

export function subtitleFile(rows) {
  const blocks = rows.map(({ start, end, text }, index) =>
    `${index + 1}\n${formatTime(parseTime(start), true)} --> ${formatTime(parseTime(end), true)}\n${text.trim()}`);
  return new Blob(["\uFEFF" + blocks.join("\n\n") + "\n"], { type: "application/x-subrip;charset=utf-8" });
}

// Tab-separated columns copied from a spreadsheet. Never alter the source track.
export function languageFiles(rows, text) {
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
    name: `Frame_字幕_${code}.srt`,
    blob: subtitleFile(replaceSubtitleText(rows, cells.map(parts => parts[i]).join("\n"))),
  }));
}
