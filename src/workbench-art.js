// All glyphs are local. The editor and export canvases never read dashboard artwork.
const symbols = {
  compose: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM9 3v18M15 3v18M4 12h2m12 0h2",
  mix: "M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 8l-.7-2.5a1 1 0 0 1 .8-1.2l16-3a1 1 0 0 1 1.2.8l.6 2.6zM7 4l2 2.8M13 2.8l2 2.8M10 12l5 2.5-5 2.8z",
  "mix-sheet": "M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 9h18M3 15h18M10 9v12",
  preflight: "M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7.5 12l3 3 6-6",
  rename: "M7 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6m5-14h3a2 2 0 0 1 2 2v3M8 3h5m-2.5 0v10m-2.5 0h5m1 5 5.6-5.6 2 2L16 20l-3 1 1-3Z",
  smart: "M12 2c.8 6 2.4 8 8 9-5.6 1-7.2 3-8 9-.8-6-2.4-8-8-9 5.6-1 7.2-3 8-9ZM20 2v4m-2-2h4M4 16v6m-3-3h6",
  subtitles: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 7h2m3 0h5M7 15h6m3 0h1",
  chat: "M4 4h16v5M4 9V4m8 0v16M8 20h8M2 14h5m10 0h5",
  "chat-simulator": "M20 11V7a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h1v4l5-4M7 9h7m-7 4h3M16 13h4a2 2 0 0 1 2 2v6l-3-1.5h-3a2 2 0 0 1-2-2V15a2 2 0 0 1 2-2Z",
  timer: "M9 2h6m-3 0v3m6 2 2-2m0 8.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 9v5l3 1.5",
  choices: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13a2.5 2.5 0 0 1 0 5h-13A2.5 2.5 0 0 1 3 6.5ZM9 19H5.5a2.5 2.5 0 0 1 0-5H9m3-2 9 4-3.5 1.5L16 21z",
  endcard: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4 5 4-5 4zm8 0v8",
  playable: "M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3m6-16h3a2 2 0 0 1 2 2v4M9 10l12 5-5 1-2 5zM6 7l1.5 1.5M11 5v2m3 2 2-2",
  polaroid: "M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 15h16M4 13l5-5 4 4 2-2 5 4M15 6.7h.1M10 18h4",
  bubbles: "M21 11a9 8 0 0 1-9 8c-2 0-3.5-.4-4.5-.9L3 20l1.4-4.5A8.1 8.1 0 0 1 3 11a9 8 0 0 1 18 0Zm-13 0h.15m3.8 0h.15m3.8 0h.15",
  palette: "M12 21a9 9 0 1 1 9-9c0 3-1.7 4-4 4h-2a1 1 0 0 0-1 1c0 1 .8 1.6.5 2.6-.3 1-1.1 1.4-2.5 1.4ZM7 12h.2M9 8h.2M13 7h.2M17 10h.2",
};

export function toolGlyph(id) {
  return `<span class="tool-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${symbols[id]}"/></svg></span>`;
}

// A sheet is loaded only when its tools are pinned. All photographs are decorative.
const plates = {
  production: ["chat-simulator", "endcard", "mix-sheet", "preflight"],
  studio: ["compose", "mix", "rename", "smart"],
  motion: ["subtitles", "chat", "timer", "choices"],
  design: ["playable", "polaroid", "bubbles", "palette"],
};
export function launchArt(id) {
  const sheet = Object.keys(plates).find(key => plates[key].includes(id));
  const position = plates[sheet].indexOf(id);
  return `<span class="cover" aria-hidden="true"><img src="covers/${sheet}.webp" alt="" width="1536" height="1024" class="frame-${position}" draggable="false"></span>`;
}
