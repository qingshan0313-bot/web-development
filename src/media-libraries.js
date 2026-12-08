const pendingScripts = new Map();

function loadScript(source, getLibrary, label) {
  const loaded = getLibrary();
  if (loaded) return Promise.resolve(loaded);
  if (pendingScripts.has(source)) return pendingScripts.get(source);

  const script = document.createElement("script");
  script.src = source;
  const pending = new Promise((resolve, reject) => {
    const fail = () => {
      script.remove();
      reject(new Error(`${label}加载失败，请检查工具目录或网络后重试。`));
    };
    script.onerror = fail;
    script.onload = () => {
      const library = getLibrary();
      if (library) resolve(library);
      else fail();
    };
    document.head.append(script);
  }).finally(() => pendingScripts.delete(source));
  pendingScripts.set(source, pending);
  return pending;
}

export function loadMediabunny(signal) {
  signal?.throwIfAborted();
  const pending = loadScript("vendor/mediabunny.js", () => globalThis.Mediabunny, "视频编码组件");
  if (!signal) return pending;

  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    void pending.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export function loadFFmpeg() {
  return loadScript("vendor/ffmpeg/ffmpeg.js", () => globalThis.FFmpegWASM?.FFmpeg, "FFmpeg");
}
