const pending = [];
let arrival = 0;
export function appendSimulatorShot(shot) {
  pending.push({...shot,id:crypto.randomUUID(),arrival:++arrival});
}
export function sceneSnapshot() {
  return { arrival, shots: pending };
}
export function restoreScenes(snapshot) {
  // A scene sent from another tool after this edit is never discarded by Undo.
  const incoming = pending.filter(shot => shot.arrival > snapshot.arrival);
  pending.splice(0, pending.length, ...snapshot.shots, ...incoming);
  return incoming.length;
}
const materials = [];
export function endcardScenes() {
  return pending;
}
export function sharedFrameMaterials() {
  return materials;
}
export function addFrameMaterial(file) {
  if (!(file instanceof File) || !/^(image|video|audio)\//.test(file.type))
    throw Error("请选择图片、视频或音频");
  const old = materials.find(item => item.file === file);
  if (old) return old;
  if (materials.length >= 100) throw Error("素材库最多保留 100 项，请先移除不用的素材。");
  const item = { id: crypto.randomUUID(), file };
  materials.push(item);
  document.dispatchEvent(new Event("frame:shared-materials-changed"));
  return item;
}
async function openPlayer(signal, template = false) {
  signal?.throwIfAborted();
  const iframe = document.createElement("iframe");
  iframe.title = "尾版场景渲染器";
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: "fixed",
    left: "-4000px",
    top: "0",
    width: "1000px",
    height: "700px",
    pointerEvents: "none",
  });
  iframe.src = "./polybuzz-chat/index.html?preset-preview" + (template ? "&endcard" : "");
  const close = () => iframe.remove();
  try {
    await new Promise((resolve, reject) => {
      const done = (err) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        err ? reject(err) : resolve();
      };
      const abort = () => done(signal.reason);
      const timer = setTimeout(
        () => done(Error("模拟画面播放器加载超时")),
        15000,
      );
      signal?.addEventListener("abort", abort, { once: true });
      iframe.onload = () => done();
      iframe.onerror = () => done(Error("无法加载模拟画面播放器"));
      document.body.append(iframe);
    });
    const win = iframe.contentWindow;
    if (!win?.loadPresetPreview || !win.frameShotRender)
      throw Error("模拟画面播放器不可用");
    return {win, close};
  } catch (e) {
    close();
    throw e;
  }
}

export async function openEndcardPlayer(signal) {
  const {win, close} = await openPlayer(signal, true);
  signal.addEventListener("abort", close, {once: true});
  try {
    if (!win.frameEndcard) throw Error("请刷新页面加载最新的模拟界面");
    await win.frameEndcard.ready();
    signal.throwIfAborted();
    return win.frameEndcard;
  } catch (e) {
    close();
    throw e;
  }
}

export async function useSimulatorShot(saved, { signal } = {}) {
  const {win, close} = await openPlayer(signal);
  try {
    await win.loadPresetPreview(saved, { start: saved.start, end: saved.end });
    signal?.throwIfAborted();
    return {
      close,
      paint: (t) => win.frameShotRender.paint(t, saved.options),
      movie: (a, b, width, s, onProgress) =>
        win.frameShotRender.movie(a, b, saved.options, width, s, onProgress),
    };
  } catch (e) {
    close();
    throw e;
  }
}
