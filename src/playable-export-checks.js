// Generic standalone playable HTML preflight. No ad-network SDK or link requests here.
export const PLAYABLE_BUDGET_BYTES = 5_000_000;
export const PLAYABLE_MAX_EXPORT_BYTES = 24_000_000;
const utf8 = new TextEncoder();

export function playableSize(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes < 0) return "未知";
  if (bytes < 1_000) return bytes + " B";
  if (bytes < 1_000_000) return (bytes / 1_000).toFixed(1) + " KB";
  return (bytes / 1_000_000).toFixed(2) + " MB";
}

const base64Length = (bytes) => 4 * Math.ceil(bytes / 3);

export function estimatePlayableExport(assets, build, { budget = PLAYABLE_BUDGET_BYTES } = {}) {
  // Include the actual UTF-8 renderer, JSON escaping, repeated assets and data-URL prefixes
  // without encoding media just to count it. Tokens are JSON/HTML-safe ASCII.
  const used = assets.filter(({ file }) => file);
  const shell = build({});
  let tokenPrefix = "FRAME_PLAYABLE_ASSET_";
  while (shell.includes(tokenPrefix)) tokenPrefix += "_";
  const placeholders = Object.fromEntries(
    used.map(({ key }, i) => [key, tokenPrefix + i + "_END"]),
  );
  const html = build(placeholders);
  let shellBytes = utf8.encode(html).length;
  const breakdown = [];
  let exact = true;
  for (const { key, file, label = key, mime } of used) {
    const token = placeholders[key];
    const count = html.split(token).length - 1;
    shellBytes -= count * token.length;
    const mimeType = mime || inferPlayableMime(file) || "application/octet-stream";
    exact &&= Boolean(mime);
    if (!count) continue;
    const bytes = count * (base64Length(file.size) + ("data:" + mimeType + ";base64,").length);
    breakdown.push({ key, label, bytes, rawBytes: file.size });
  }
  const assetBytes = breakdown.reduce((sum, item) => sum + item.bytes, 0);
  const totalBytes = shellBytes + assetBytes;
  const availableBytes = budget - totalBytes;
  breakdown.sort((a, b) => b.bytes - a.bytes);
  return {
    totalBytes,
    budget,
    shellBytes,
    assetBytes,
    availableBytes,
    overBudget: availableBytes < 0,
    exact,
    breakdown,
  };
}

export function playableBudgetMessage(estimate, { final = false } = {}) {
  const prefix = final ? "实际导出 " : "预计导出 ";
  const { totalBytes, availableBytes, breakdown, budget = PLAYABLE_BUDGET_BYTES } = estimate;
  const size = Number.isInteger(budget / 1_000_000) ? budget / 1_000_000 + " MB" : playableSize(budget);
  if (availableBytes >= 0)
    return prefix + playableSize(totalBytes) + " · 距 " + size + " 预算还有 " + playableSize(availableBytes);
  const largest = breakdown?.[0];
  return prefix + playableSize(totalBytes) + " · 超 " + size + " 预算 " + playableSize(-availableBytes)
    + (largest ? " · 优先压缩「" + largest.label + "」(" + playableSize(largest.bytes) + ")" : "")
    + " · 仍可导出独立 HTML";
}

const knownExtensions = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  mp4: "video/mp4", m4a: "audio/mp4", m4b: "audio/mp4", wav: "audio/wav",
  mp3: "audio/mpeg", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg",
  opus: "audio/ogg", flac: "audio/flac", webm: "audio/webm",
};
const mimeAliases = { "image/jpg": "image/jpeg", "audio/x-wav": "audio/wav", "audio/wave": "audio/wav", "audio/x-m4a": "audio/mp4", "audio/mp3": "audio/mpeg", "audio/x-flac": "audio/flac" };
export function inferPlayableMime(file) {
  const type = String(file.type || "").toLowerCase().split(";")[0];
  if (type && type !== "application/octet-stream") return mimeAliases[type] || type;
  return knownExtensions[String(file.name || "").toLowerCase().split(".").pop()] || "";
}

function isExpectedMime(mime, kind) {
  if (kind === "video") return mime === "video/mp4";
  if (kind === "image") return ["image/png", "image/jpeg", "image/webp"].includes(mime);
  if (kind === "audio") return ["audio/mp4", "audio/mpeg", "audio/wav", "audio/aac", "audio/ogg", "audio/flac", "audio/webm"].includes(mime);
  if (kind === "background") return isExpectedMime(mime, "image") || isExpectedMime(mime, "video");
  return false;
}

function sniffPlayableMime(head, file, kind) {
  const at = (offset, chars) => [...chars].every((char, i) => head[offset + i] === char.charCodeAt(0));
  const bytes = (...values) => values.every((byte, i) => head[i] === byte);
  if (bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) && at(12, "IHDR")) return "image/png";
  if (bytes(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(4, "ftyp") && head.length >= 16 && !at(8, "qt  "))
    return kind === "audio" ? "audio/mp4" : "video/mp4";
  if (at(0, "RIFF") && at(8, "WAVE")) return "audio/wav";
  if (at(0, "OggS")) return "audio/ogg";
  if (at(0, "fLaC")) return "audio/flac";
  if (bytes(0x1a, 0x45, 0xdf, 0xa3) && inferPlayableMime(file) === "audio/webm") return "audio/webm";
  if (head[0] === 0xff && (head[1] & 0xf6) === 0xf0) return "audio/aac";
  if (at(0, "ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0)) return "audio/mpeg";
  return "";
}

export async function inspectPlayableAsset(file, { key = "", label = key || "素材", kind } = {}) {
  if (!file) return null;
  if (!Number.isSafeInteger(file.size) || file.size < 12)
    throw new Error("「" + label + "」是空文件或不完整，请重新选择");
  try {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const mime = sniffPlayableMime(head, file, kind);
    if (!isExpectedMime(mime, kind)) {
      const help = { video: "MP4（不支持改后缀的 MOV）", background: "PNG / JPG / WebP / MP4", image: "PNG / JPG / WebP", audio: "MP3 / M4A / WAV / AAC / Ogg / FLAC / WebM" };
      throw new Error("「" + label + "」格式不符，请选 " + (help[kind] || "受支持的格式"));
    }
    return { key, label, kind, file, mime };
  } catch (error) {
    if (error?.message?.startsWith("「" + label + "」")) throw error;
    throw new Error("无法读取「" + label + "」，请重新选择文件", { cause: error });
  }
}

function stopExport() {
  return new DOMException("导出已取消；编辑内容没有改动", "AbortError");
}

export async function readPlayableAssets(assets, { signal, onProgress, isCurrent, Reader = globalThis.FileReader } = {}) {
  const active = () => {
    if (signal?.aborted || (isCurrent && !isCurrent())) throw stopExport();
  };
  const data = {};
  const cache = new Map();
  const list = assets.filter(Boolean);
  for (let i = 0; i < list.length; i++) {
    active();
    const { key, file, mime, label } = list[i];
    onProgress?.({ finished: i, count: list.length, label });
    let dataUrl = cache.get(file)?.get(mime);
    if (!dataUrl) {
      if (!Reader) throw new Error("浏览器不支持读取素材");
      dataUrl = await new Promise((resolve, reject) => {
        const reader = new Reader();
        const abort = () => reader.abort();
        const cleanup = () => signal?.removeEventListener("abort", abort);
        reader.onload = () => {
          cleanup();
          const match = typeof reader.result === "string" && /^data:[^,]*;base64,([A-Za-z0-9+/=]*)$/.exec(reader.result);
          if (!match || match[1].length !== base64Length(file.size))
            return reject(new Error("「" + label + "」读取不完整，请重新选择"));
          resolve("data:" + mime + ";base64," + match[1]);
        };
        reader.onerror = () => { cleanup(); reject(new Error("读取「" + label + "」失败，请重新选择")); };
        reader.onabort = () => { cleanup(); reject(stopExport()); };
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted) { cleanup(); reject(stopExport()); return; }
        try { reader.readAsDataURL(file); } catch (error) {
          cleanup();
          reject(new Error("读取「" + label + "」失败，请重新选择", { cause: error }));
        }
      });
      if (!cache.has(file)) cache.set(file, new Map());
      cache.get(file).set(mime, dataUrl);
    }
    active();
    data[key] = dataUrl;
  }
  return data;
}

const reservedName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:[.]|$)/i;
export function playableFilename(title, fallback = "frame-playable") {
  const clean = (value) => Array.from(String(value || "").normalize("NFC")
    .replace(/\.html?$/i, "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[/\\<>:"|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")).slice(0, 56).join("").replace(/[. ]+$/g, "");
  let name = clean(title) || clean(fallback) || "frame-playable";
  if (reservedName.test(name)) name = "Frame-" + name;
  return name + ".html";
}

function exitFor(raw) {
  if (!raw) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || !host.includes(".")
    || /(?:^|[.])(?:localhost|local)$/.test(host)
    || /^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host))
    return null;
  return {
    url: url.href,
    target: host === "play.google.com" ? "android"
      : ["apps.apple.com", "itunes.apple.com"].includes(host) ? "ios"
      : "web",
  };
}

export function validatePlayableDestinations({ android, ios }) {
  const a = exitFor(String(android || "").trim());
  const i = exitFor(String(ios || "").trim());
  if (!a || a.target === "ios")
    return { ok: false, field: "android", message: "请填自己的 Android 或通用 HTTPS 落地页，不能填 iOS App Store 链接" };
  if (ios?.trim() && (!i || i.target === "android"))
    return { ok: false, field: "ios", message: "iOS 链接须为 HTTPS，不能填 Google Play 链接；没有 iOS 链接可留空" };
  const destinations = { android: a.url, ios: i?.url || (a.target === "web" ? a.url : "") };
  return { ok: true, destinations, note: !destinations.ios ? "未填 iOS 链接；iPhone 上不会跳到 Google Play" : "" };
}

export function lintPlayableDocument(html, { Parser = globalThis.DOMParser } = {}) {
  if (!Parser) throw new Error("浏览器不支持导出包检查");
  const doc = new Parser().parseFromString(html, "text/html");
  const found = [];
  const embedded = (value) => /^data:(?:image|video|audio|font)\//i.test(value);
  function inspect(root) {
    for (const el of root.querySelectorAll("*")) {
      const name = el.localName;
      if (name === "template") { inspect(el.content); continue; }
      if (["base", "iframe", "object", "embed"].includes(name)) found.push(name);
      if (name === "script" && el.hasAttribute("src")) found.push("外部脚本");
      if (name === "link" && /\b(?:stylesheet|preload|prefetch|preconnect|modulepreload|dns-prefetch)\b/i.test(el.rel))
        found.push("外部样式或预加载");
      if (name === "meta" && el.httpEquiv?.toLowerCase() === "refresh") found.push("自动跳转");
      for (const attr of ["src", "poster", "srcset", "data"]) {
        const value = el.getAttribute(attr)?.trim();
        if (value && (attr === "srcset" || attr === "data" || !embedded(value))) found.push(name + " " + attr);
      }
      if (name === "svg" || name === "use" || name === "image") {
        const href = (el.getAttribute("href") || el.getAttribute("xlink:href") || "").trim();
        if (href && !href.startsWith("#") && !embedded(href)) found.push(name + " href");
      }
      const css = name === "style" ? el.textContent : el.getAttribute("style");
      if (css) {
        const externalCss = /@import/i.test(css) || [...css.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi)]
          .some((match) => !embedded(match[2]) && !match[2].startsWith("#"));
        if (externalCss) found.push("外部 CSS 素材");
      }
    }
  }
  inspect(doc);
  return [...new Set(found)];
}

export function triggerPlayableDownload(blob, filename, { document = globalThis.document, url = globalThis.URL, defer = globalThis.setTimeout } = {}) {
  const href = url.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  try { anchor.click(); }
  catch (error) { url.revokeObjectURL(href); throw error; }
  finally { anchor.remove(); }
  document.dispatchEvent?.(new CustomEvent("frame:local-export", {detail:{blob, name:filename}}));
  // Safari can consume the object URL after the synchronous click has returned.
  defer(() => url.revokeObjectURL(href), 60_000);
}

