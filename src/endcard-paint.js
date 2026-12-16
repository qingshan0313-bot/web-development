import { endScene } from "./endcard-model.js";

export function paintEnd(canvas, project, time) {
  const { template, hero, cast, lines, brand, cta, name, photo } = project;
  const scene = endScene(template, time),
    p = Math.max(0, Math.min(1, (time - scene.start) / scene.length)),
    kind = scene.name;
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
  if (kind === "双列选角") {
    text(brand, 34, 87, 46, "white", "left", 390);
    text("For you   ✦", 676, 86, 29, accent, "right", 230);
    c.save();
    c.beginPath();
    c.rect(0, 130, 720, 1150);
    c.clip();
    for (let i = 0; i < 8; i++) {
      const card = cast[i % cast.length],
        x = 24 + 343 * (i % 2),
        y = 140 + 462 * Math.floor(i / 2) - p * 510 + (i % 2 ? 60 : 0);
      cover(card.img, x, y, 329, 444, 28);
      box(x + 12, y + 363, 305, 66, 21, "#141119aa");
      text(card.title, x + 32, y + 406, 28, "white", "left", 265);
    }
    c.restore();
    shade(1090, 190);
  } else {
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
    if (kind === "自由聊天") {
      box(0, 0, 720, 130, 0, "#140f22a8");
      text("‹", 43, 83, 51);
      cover(hero, 90, 23, 84, 84, 42);
      text(name, 198, 78, 34, "white", "left", 385);
      text("•••", 640, 74, 29);
      let y = 1050;
      for (let i = Math.min(3, Math.floor(p * 4.4)); i >= 0; i--) {
        c.font = "600 29px system-ui";
        let row = "",
          rows = [];
        for (const ch of lines[i]) {
          if (c.measureText(row + ch).width > 465) {
            rows.push(row);
            row = "";
          }
          row += ch;
        }
        rows.push(row);
        const w = Math.min(
            534,
            Math.max(...rows.map((s) => c.measureText(s).width)) + 58,
          ),
          x = i % 2 ? 687 - w : 33,
          h = rows.length * 40 + 40;
        y -= h;
        box(x, y, w, h, 31, i % 2 ? accent : "#201d2aee");
        rows.forEach((s, j) =>
          text(
            s,
            x + 28,
            y + 50 + j * 40,
            29,
            i % 2 ? ink : "white",
            "left",
            w - 50,
          ),
        );
        y -= 19;
      }
      box(32, 1110, 656, 89, 44, "#ffffff36");
      text("Message…", 70, 1168, 28, "#ffffffc9", "left");
      text("➤", 631, 1168, 34, accent);
    } else if (kind === "语音通话") {
      text(name, 360, 174, 55);
      text("Incoming call…", 360, 238, 31);
      box(115, 1004, 134, 134, 67, "#ff5366");
      text("×", 182, 1091, 61);
      const a = 14 + 12 * Math.sin(p * 19);
      box(471 - a, 1004 - a, 134 + 2 * a, 134 + 2 * a, 67 + a, "#8affab51");
      box(471, 1004, 134, 134, 67, "#48dc83");
      text("☎", 538, 1090, 58);
    } else if (kind === "收尾") {
      shade(320, 760);
      text(brand, 360, 884, 78);
      text(name, 360, 956, 35);
      const d = 8 * Math.sin(12 * p);
      box(82 - d, 1020, 556 + 2 * d, 109, 55, accent);
      text(cta, 360, 1089, 38, ink, "center", 495);
    } else if (kind === "角色创建") {
      box(42, 793, 636, 381, 40, "#161021ed");
      text("Create your character", 360, 883, 40);
      text(
        name.slice(0, Math.ceil(name.length * p * 2)) + "│",
        360,
        986,
        40,
        accent,
      );
      text("＋   Personality     •     Voice", 360, 1095, 28);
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
  }
  c.resetTransform();
}
