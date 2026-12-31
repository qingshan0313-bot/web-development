import { endScene, endSceneTypes } from "./endcard-model.js";

export function paintEnd(canvas, project, time) {
  const { template, hero, brand, cta, name, photo } = project;
  const scene = endScene(template, time),
    p = Math.max(0, Math.min(1, (time - scene.start) / scene.length)),
    kind = scene.name;
  const type = endSceneTypes[kind];
  if (type) {
    const next = template.scenes[template.scenes.indexOf(scene) + 1];
    const answers = type.phase === "incoming" && endSceneTypes[next?.name]?.phase === "connected";
    return project.simulator.paint(canvas, project, type.module, p * scene.length, scene.length,
      { ...type, answers });
  }
  const c = canvas.getContext("2d"),
    ink = "#17151e",
    accent = "#bbff74";
  // Paint all paths, glyphs and source assets at the selected output pixel grid.
  c.setTransform(canvas.width / 720, 0, 0, canvas.height / 1280, 0, 0);
  function box(x, y, w, h, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function cover(img, x, y, w, h, r = 0, z = 1) {
    if (!img) return;
    const k = Math.max(w / img.width, h / img.height) * z;
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.clip();
    c.drawImage(
      img,
      x + (w - img.width * k) / 2,
      y + (h - img.height * k) / 2,
      img.width * k,
      img.height * k,
    );
    c.restore();
  }
  function text(
    value,
    x,
    y,
    size,
    color = "white",
    align = "center",
    max = 630,
  ) {
    c.font = "600 " + size + "px system-ui,sans-serif";
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y, max);
  }
  function shade(y, h) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#120c2000");
    g.addColorStop(1, "#100b1bee");
    box(0, y, 720, h, 0, g);
  }
  box(0, 0, 720, 1280, 0, ink);
  cover(
    kind === "AI 合照" && photo ? photo : hero,
    0,
    0,
    720,
    1280,
    0,
    1 + p * 0.06,
  );
  shade(350, 930);
  box(0, 0, 720, 1280, 0, "#0e09192b");
  if (kind === "收尾") {
    shade(320, 760);
    text(brand, 360, 884, 78);
    text(name, 360, 956, 35);
    const d = 8 * Math.sin(12 * p);
    box(82 - d, 1020, 556 + 2 * d, 109, 55, accent);
    text(cta, 360, 1089, 38, ink, "center", 495);
  } else {
    if (kind === "视频解锁" && p < 0.5) box(0, 0, 720, 1280, 0, "#191327a8");
    text(
      kind === "回放"
        ? "▶  Replay"
        : kind === "AI 合照"
          ? "Our photo"
          : p < 0.5
            ? "Tap to unlock"
            : "Unlocked  ✓",
      360,
      979,
      43,
      accent,
    );
    text(name, 360, 1063, 55);
    box(65, 1145, 590, 7, 3, "#ffffff55");
    box(65, 1145, 590 * p, 7, 3, accent);
  }
  c.resetTransform();
}
