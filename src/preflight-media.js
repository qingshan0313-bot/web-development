import { loadMediabunny } from "./media-libraries.js";
import { loadVideo, disposeVideo } from "./video.js";
import { seekFrame } from "./smart-media.js";
import { smartRatio } from "./smart-model.js";
import { sameContent, nearBlack } from "./preflight-model.js";

async function trackStats(file, signal) {
  const stats = { audio: null, bitrate: null, fps: null };
  let input;
  const cancel = () => input?.dispose();
  try {
    const media = await loadMediabunny(signal);
    signal.throwIfAborted();
    input = new media.Input({ source: new media.BlobSource(file), formats: media.ALL_FORMATS });
    signal.addEventListener("abort", cancel, { once: true });
    stats.audio = Boolean(await input.getPrimaryAudioTrack());
    const video = await input.getPrimaryVideoTrack();
    if (video) {
      const packets = await video.computePacketStats();
      if (Number.isFinite(packets.averageBitrate)) stats.bitrate = Math.round(packets.averageBitrate / 1000);
      if (Number.isFinite(packets.averagePacketRate)) stats.fps = packets.averagePacketRate;
    }
  } catch {
    // Decodable in the browser does not guarantee the demuxer can read the tracks.
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) input?.dispose();
  }
  return stats;
}

async function samples(video, signal) {
  const d = video.duration;
  const times = [
    ["开头", Math.min(d * 0.08, 0.1)],
    [d >= 4 ? "3 秒" : "中段", d >= 4 ? 3 : d / 2],
    ["结尾", d - Math.min(0.12, d * 0.08)],
  ];
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 240 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const frames = [];
  for (const [label, time] of times) {
    await seekFrame(video, time, signal);
    signal.throwIfAborted();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dark = nearBlack(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    frames.push({ label, time, dark, url: canvas.toDataURL("image/jpeg", 0.82) });
  }
  return frames;
}

export async function inspectVideo(file, previous, signal) {
  const item = { file, note: "", group: crypto.randomUUID(), frames: [] };
  try {
    if (!file.size) throw new Error("文件为空");
    const checked = new Set();
    for (const other of previous) {
      if (other.error || checked.has(other.group)) continue;
      if (await sameContent(file, other.file, signal))
        return { ...item, group: other.group, metadata: other.metadata, frames: other.frames };
      checked.add(other.group);
    }
    const video = await loadVideo(file, { signal });
    try {
      const { videoWidth: width, videoHeight: height, duration } = video;
      item.frames = await samples(video, signal);
      item.metadata = { type: "video", width, height, duration, ratio: smartRatio(width, height) };
    } finally {
      disposeVideo(video);
    }
    Object.assign(item.metadata, await trackStats(file, signal));
  } catch (error) {
    signal.throwIfAborted();
    item.error = error.message || "视频读取失败";
  }
  return item;
}
