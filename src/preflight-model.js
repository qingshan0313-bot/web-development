import { csvCell, fileSequence } from "./smart-model.js";

export const preflightDefaults = {
  resolution: "1080x1920", bitrate: 5000, tolerance: 20, duration: 0, size: 32,
  requireAudio: true, checkDark: true, range: "",
};

export function expectedSequence(text) {
  if (!text.trim()) return [];
  const pair = text.normalize("NFKC").trim().match(/^(\d{1,6})\s*[-–至]\s*(\d{1,6})$/);
  if (!pair || +pair[1] > +pair[2] || +pair[2] - +pair[1] >= 100)
    throw new Error("序号范围示例为 1-15，最多连续 100 条。");
  return Array.from({ length: +pair[2] - +pair[1] + 1 }, (_, i) => +pair[1] + i);
}

// Only equal-size files need byte comparisons. Bound temporary storage per pair.
export async function sameContent(a, b, signal) {
  if (a.size !== b.size) return false;
  const chunk = 1024 * 1024;
  for (let offset = 0; offset < a.size; offset += chunk) {
    signal?.throwIfAborted();
    const [left, right] = await Promise.all([a, b].map(async file =>
      new Uint8Array(await file.slice(offset, offset + chunk).arrayBuffer())));
    signal?.throwIfAborted();
    if (left.length !== right.length || left.length !== Math.min(chunk, a.size - offset))
      throw new Error("文件读取不完整，请重新添加。");
    for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
  }
  return true;
}

export function nearBlack(pixels) {
  let dark = 0;
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i] < 18 && pixels[i + 1] < 18 && pixels[i + 2] < 18) dark++;
  return dark * 4 > pixels.length * 0.98;
}

export function inspectBatch(entries, rules) {
  const expected = expectedSequence(rules.range);
  const numbered = entries.map(entry => fileSequence(entry.file.name));
  const seen = new Map();
  const rows = entries.map((entry, index) => {
    const { file, metadata, error, group, frames, note } = entry;
    const sequence = numbered[index];
    const issues = [];
    if (error) issues.push(error);
    if (metadata) {
      const { width, height, duration, bitrate, audio } = metadata;
      if (rules.resolution && rules.resolution !== `${width}x${height}`)
        issues.push(`尺寸应为 ${rules.resolution.replace("x", " × ")}`);
      if (rules.duration && duration > rules.duration + 0.001)
        issues.push(`时长超过 ${rules.duration} 秒`);
      if (rules.bitrate) {
        if (!bitrate) issues.push("无法确认视频码率");
        else if (Math.abs(bitrate - rules.bitrate) * 100 > rules.bitrate * rules.tolerance)
          issues.push(`码率${bitrate < rules.bitrate ? "偏低" : "偏高"}（目标 ${rules.bitrate} ±${rules.tolerance}%）`);
      }
      if (rules.requireAudio && !audio) issues.push(audio === false ? "缺少音轨" : "无法确认音轨");
      if (rules.checkDark) {
        const dark = frames.filter(frame => frame.dark).map(frame => frame.label);
        if (dark.length) issues.push(`疑似黑帧：${dark.join("、")}`);
      }
    }
    if (rules.size && file.size > rules.size * 1024 * 1024) issues.push(`文件超过 ${rules.size} MB`);
    if (seen.has(group)) issues.push(`与第 ${seen.get(group)} 条内容相同`);
    else if (group != null) seen.set(group, index + 1);
    if (expected.length) {
      if (sequence === null) issues.push("未找到序号");
      else if (!expected.includes(sequence)) issues.push(`序号 ${sequence} 超出范围`);
      else if (numbered.indexOf(sequence) !== numbered.lastIndexOf(sequence))
        issues.push(`序号 ${sequence} 重复`);
    }
    if (note?.trim()) issues.push("人工返工");
    return { ...entry, index, sequence, issues };
  });
  const missing = expected.filter(n => !numbered.includes(n));
  const passed = rows.filter(row => !row.issues.length);
  return { rows, missing, passed };
}

export function preflightCsv(rows, missing) {
  const lines = [["文件名", "序号", "结果", "问题", "返工备注", "尺寸", "时长 (s)", "平均视频码率 (kbps)", "平均帧率", "音轨", "大小 (MB)"]];
  for (const { file, sequence, issues, note, metadata: m } of rows) {
    lines.push([file.name, sequence, issues.length ? "需复核" : "通过", issues.join("；"), note,
      m ? `${m.width}x${m.height}` : "", m?.duration.toFixed(3),
      m?.bitrate, m?.fps?.toFixed(2), m?.audio == null ? "未知" : m.audio ? "有" : "无",
      (file.size / 1048576).toFixed(2)]);
  }
  for (const n of missing) lines.push(["", n, "漏号", "未导入该序号", "", "", "", "", "", "", ""]);
  return "\uFEFF" + lines.map(line => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
