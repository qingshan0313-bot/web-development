#!/usr/bin/env node
import { parseArgs, promisify } from "node:util";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, lstat, stat, mkdir, realpath, rename, copyFile, constants, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { buildSheetPlan, readMixSheet, writeMixSheet, sheetExample, sheetLimit } from "../src/mix-sheet-model.js";
import { inspectBatch, preflightDefaults } from "../src/preflight-model.js";

const run = promisify(execFile);
const version = "1.0";
const contract = {
  name: "frame", version, localOnly: true, maxRows: sheetLimit,
  commands: {
    template: "frame template [--rows 15] [--csv]",
    plan: "frame plan --media DIR --sheet CSV_OR_JSON_OR_- [--out DIR]",
    render: "frame render --media DIR --sheet CSV_OR_JSON_OR_- --out DIR [--update]",
    check: "frame check --media DIR [--range 1-15] [--allow-silent] [--tolerance 20] [--max-mb 32]",
  },
  common: "--size 1080x1920 --kbps 5000 --json",
  rendering: "--fps 30 --prefix Frame --fit contain|cover. MP4/H.264, AAC if any input has audio.",
  input: "Use --sheet - for stdin. Supply a JSON array or {rows:[...]}, CSV, or tab-separated text. Media names are basenames in --media.",
  example: sheetExample(1)[0],
  environment: "Node.js 22+, ffprobe for plan/check, ffmpeg with libx264 for render. No network or credentials.",
  writes: "Only render writes files. To replace unchanged Frame-owned outputs after input edits, pass --update. Unknown files are always protected.",
  exitCodes: { 0: "success", 1: "invalid request or environment", 2: "review rows, files or missing numbers" },
};
const flags = new Set(["json", "help", "allow-silent", "update", "csv"]);
const options = Object.fromEntries([...flags, "rows", "media", "sheet", "size", "out", "kbps", "fps", "prefix", "fit", "range", "tolerance", "max-mb"].map(key =>
  [key, { type: flags.has(key) ? "boolean" : "string" }]));
function emit(response, code = 0) {
  process.stdout.write(JSON.stringify({ version, ok: code === 0, ...response }) + "\n");
  process.exitCode = code;
}
function number(raw, min, max, label) {
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new Error(`${label} 必须是 ${min}–${max} 的整数。`);
  return value;
}
async function exists(path) {
  try { return await lstat(path); } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function hash(file) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}
const sha = text => createHash("sha256").update(text).digest("hex");
const inputArgs = ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm"];
async function probe(file) {
  const { stdout } = await run("ffprobe", ["-v", "error", ...inputArgs, "-show_streams", "-show_format", "-of", "json", file], { windowsHide: true });
  const { streams, format } = JSON.parse(stdout);
  const v = streams.find(s => s.codec_type === "video" && !s.disposition?.attached_pic);
  const duration = Number(v?.duration || format.duration);
  if (!v || !(duration > 0 && Number.isFinite(duration))) throw new Error("无法读取有效视频时长。");
  const rotated = Math.abs(Number(v.side_data_list?.find(s => s.rotation != null)?.rotation || v.tags?.rotate)) % 180 === 90;
  const [a, b] = v.avg_frame_rate.split("/").map(Number);
  return { width: rotated ? v.height : v.width, height: rotated ? v.width : v.height, duration,
    fps: b ? +(a / b).toFixed(3) : null, bitrate: v.bit_rate ? Math.round(Number(v.bit_rate) / 1000) : null,
    audio: streams.some(s => s.codec_type === "audio"), videoIndex: v.index };
}
async function loadRows(path) {
  if (!path) throw new Error("请指定 --sheet 文件或 --sheet - 读取标准输入。");
  const stream = path === "-" ? process.stdin : createReadStream(path);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of stream) {
    bytes += chunk.length;
    if (bytes > 524288) throw new Error("清单不能超过 512 KB。");
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  if (!/^[\[{]/.test(text)) return readMixSheet(text);
  const value = JSON.parse(text);
  const rows = Array.isArray(value) ? value : value?.rows;
  if (!Array.isArray(rows) || !rows.length || rows.length > sheetLimit) throw new Error("JSON 需要 1–50 行。");
  return rows.map((row, i) => Object.fromEntries(["number", "language", "hook", "body", "tail"].map(key => {
    let cell = row?.[key] ?? "";
    if (key === "number" && typeof cell === "number") cell = String(cell);
    if (typeof cell !== "string" || cell.length > 1024 || /[\u0000-\u001f]/.test(cell))
      throw new Error(`第 ${i + 1} 行 ${key} 无效。`);
    return [key, cell.trim()];
  })));
}

async function encode(job, output) {
  const { width, height, fps, videoBitsPerSecond, fit } = job.settings;
  const useAudio = job.clips.some(clip => clip.metadata.audio);
  const args = ["-nostdin", "-v", "error", "-n"];
  const filters = [];
  const geometry = fit === "cover" ? `force_original_aspect_ratio=increase,crop=${width}:${height}`
    : `force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`;
  for (const [i, clip] of job.clips.entries()) {
    args.push(...inputArgs, "-i", clip.path);
    filters.push(`[${i}:${clip.metadata.videoIndex}]setpts=PTS-STARTPTS,scale=${width}:${height}:${geometry},setsar=1,fps=${fps},format=yuv420p[v${i}]`);
    if (useAudio) {
      const source = clip.metadata.audio ? `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad`
        : "anullsrc=r=48000:cl=stereo";
      filters.push(`${source},atrim=duration=${clip.end.toFixed(6)},asetpts=PTS-STARTPTS[a${i}]`);
    }
  }
  const segments = job.clips.map((_, i) => `[v${i}]${useAudio ? `[a${i}]` : ""}`).join("");
  filters.push(`${segments}concat=n=${job.clips.length}:v=1:a=${+useAudio}[out]${useAudio ? "[sound]" : ""}`);
  args.push("-filter_complex", filters.join(";"), "-map", "[out]", "-c:v", "libx264",
    "-b:v", String(videoBitsPerSecond), "-preset", "veryfast", "-pix_fmt", "yuv420p");
  if (useAudio) args.push("-map", "[sound]", "-c:a", "aac", "-b:a", "160k");
  args.push("-movflags", "+faststart", output);
  await run("ffmpeg", args, { windowsHide: true });
  const result = await probe(output);
  if (result.width !== width || result.height !== height || result.audio !== useAudio ||
      Math.abs(result.duration - job.duration) > 0.1 + job.clips.length / fps)
    throw new Error("成片尺寸、音轨或时长校验失败。");
}

async function main() {
  const { positionals, values: opt } = parseArgs({ options, allowPositionals: true });
  const [cmd = "describe"] = positionals;
  if (cmd === "describe" || cmd === "help" || opt.help) return emit(contract);
  if (positionals.length !== 1 || !Object.hasOwn(contract.commands, cmd)) throw new Error("未知命令，请运行 frame describe。");
  if (cmd === "template") {
    const rows = sheetExample(number(opt.rows ?? 15, 1, sheetLimit, "rows"));
    if (opt.csv) return process.stdout.write(writeMixSheet(rows));
    return emit({ rows });
  }
  if (!opt.media) throw new Error("请指定 --media 素材目录。");
  if (cmd === "render" && !opt.out) throw new Error("渲染需要 --out 输出目录。");
  const size = /^(\d+)x(\d+)$/i.exec(opt.size ?? "1080x1920");
  if (!size || Number(size[1]) % 2 || Number(size[2]) % 2) throw new Error("请使用偶数宽高，如 --size 1080x1920。");
  const settings = { width: number(size[1], 2, 3840, "width"), height: number(size[2], 2, 3840, "height"),
    fps: number(opt.fps ?? 30, 1, 60, "fps"), prefix: opt.prefix ?? "Frame", fit: opt.fit ?? "contain",
    videoBitsPerSecond: number(opt.kbps ?? 5000, cmd === "check" ? 0 : 1000, 20000, "kbps") * 1000 };
  const media = await realpath(opt.media);
  const out = opt.out ? resolve(opt.out) : null;
  if (out && (await exists(out)) && (await realpath(out)) === media) throw new Error("请将输出与原素材分目录存放。");
  const rows = cmd === "check" ? [] : await loadRows(opt.sheet);
  const norm = s => s.normalize("NFC").toLowerCase();
  const used = new Set(rows.flatMap(r => [r.hook, r.body, r.tail].map(norm)));
  const names = (await readdir(media, { withFileTypes: true })).filter(f => f.isFile() && /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name)
    && (cmd === "check" || used.has(norm(f.name)))).map(f => f.name).sort();
  const pool = [], entries = [], errors = new Map();
  for (const name of names) {
    const path = join(media, name);
    const file = { name, size: (await stat(path)).size };
    try {
      const metadata = await probe(path);
      const digest = await hash(path);
      pool.push({ path, name, id: digest, metadata, selected: true, volume: 1, start: 0, end: metadata.duration });
      entries.push({ file, metadata, group: digest, frames: [] });
    } catch (e) {
      if (e.code === "ENOENT") throw new Error("需要安装 FFmpeg 和 ffprobe 并加入 PATH。");
      const error = "无法读取视频 " + name;
      errors.set(norm(name), error);
      entries.push({ file, error });
    }
  }
  if (cmd === "check") {
    if (!entries.length) throw new Error("目录中没有支持的视频文件。");
    const rules = { ...preflightDefaults, resolution: `${settings.width}x${settings.height}`, bitrate: settings.videoBitsPerSecond / 1000,
      tolerance: number(opt.tolerance ?? 20, 0, 100, "tolerance"), size: number(opt["max-mb"] ?? 32, 0, 100000, "max-mb"),
      checkDark: false, requireAudio: !opt["allow-silent"], range: opt.range || "" };
    const { rows: audited, missing, passed } = inspectBatch(entries, rules);
    return emit({ command: cmd, rules, missing, passed: passed.length,
      files: audited.map(({ file, metadata, sequence, issues }) => ({ ...file, metadata, sequence, issues })) },
      passed.length === entries.length && !missing.length ? 0 : 2);
  }
  const jobs = buildSheetPlan(rows, pool, settings);
  const results = [];
  const cache = out && join(out, ".frame-cache");
  if (cache && await exists(cache)) {
    if (!(await lstat(cache)).isDirectory()) throw new Error("输出缓存目录不可用。");
  }
  for (const job of jobs) {
    const row = rows[job.index];
    const result = { row: job.index + 1, number: row.number, language: row.language, filename: job.name, status: job.status };
    results.push(result);
    if (job.status === "invalid") {
      result.error = [row.hook, row.body, row.tail].map(n => errors.get(norm(n))).find(Boolean) || job.message;
      continue;
    }
    result.duration = Number(job.duration.toFixed(3));
    if (!out) continue;
    const dest = join(out, job.name);
    const receipt = join(cache, sha(job.name) + ".json");
    const key = sha(version + job.key);
    const existing = await exists(dest);
    let previous;
    if (existing) {
      if ((await exists(receipt))?.isFile()) previous = JSON.parse(await readFile(receipt, "utf8"));
      if (!existing.isFile() || !previous || previous.hash !== await hash(dest)) {
        result.status = "conflict";
        result.error = "已有同名文件或成片被外部修改，已保护。";
        continue;
      }
      if (previous.key === key) { result.status = "unchanged"; continue; }
      result.status = "changed";
      if (cmd === "render" && !opt.update) { result.error = "重做已变更版本需传 --update。"; continue; }
    }
    if (cmd === "plan") continue;
    await mkdir(cache, { recursive: true });
    const temp = join(cache, randomUUID() + ".mp4");
    const info = temp + ".json";
    try {
      await encode(job, temp);
      const receiptData = { key, hash: await hash(temp) };
      await writeFile(info, JSON.stringify(receiptData), { flag: "wx" });
      if (existing) {
        if (await hash(dest) !== previous.hash) throw new Error("导出过程中目标文件已改变。");
        await rename(temp, dest);
      } else {
        await copyFile(temp, dest, constants.COPYFILE_EXCL);
      }
      await rename(info, receipt);
      result.status = existing ? "updated" : "rendered";
    } catch (e) {
      result.error = e.code === "ENOENT" ? "请检查 FFmpeg 是否已安装。" : (e.stderr || e.message).trim().slice(-500);
      result.status = "failed";
    } finally {
      await Promise.all([temp, info].map(file => unlink(file).catch(() => {})));
    }
  }
  const summary = {};
  for (const result of results) summary[result.status] = (summary[result.status] || 0) + 1;
  emit({ command: cmd, summary, rows: results }, results.some(r => r.error) ? 2 : 0);
}

main().catch(error => emit({ error: error.message }, 1));
