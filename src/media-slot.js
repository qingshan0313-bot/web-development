// The tool owns the source. Render only accepted media, including undo/restore.
export function mediaWindow(kind) {
  const paths = {
    batch:"M6 5h15v14H6zM3 8v13h15M10 12h7m-3.5-3.5v7",
    audio:"M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4",
    file:"M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4",
    video:"M3 5h18v14H3zM10 9l5 3-5 3z",
    image:"M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M16 8h.1",
  };
  return `<span class="frame-window" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[kind]}"/></svg></span>`;
}

export function paintMedia(control, source) {
  const host = control?.parentElement.querySelector(".frame-window");
  if (!host || host.currentMedia === source) return;
  host.currentMedia = source;
  host.querySelector("canvas")?.remove();
  if (!source) return;
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  if (!width || !height) return;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 320 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  host.append(canvas);
}

// Playable owns and revokes these URLs with its preview.
export function showMediaURL(input, file, url) {
  const host = input?.parentElement.querySelector(".frame-window");
  if (!host || file?.type.startsWith("audio/")) return;
  host.querySelector("img,video")?.remove();
  if (!file || !url) return;
  const video = file.type.startsWith("video/");
  const preview = document.createElement(video ? "video" : "img");
  if (video) {
    preview.muted = true;
    preview.playsInline = true;
    preview.preload = "metadata";
  }
  preview.src = url;
  host.append(preview);
}
