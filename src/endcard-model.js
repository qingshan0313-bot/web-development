export const endTemplates = [
  [
    "心动选角",
    [
      ["双列选角", 2],
      ["自由聊天", 2.5],
      ["语音通话", 1.5],
      ["收尾", 2],
    ],
  ],
  [
    "来电反转",
    [
      ["回放", 1],
      ["自由聊天", 2.5],
      ["语音通话", 2.25],
      ["收尾", 1.75],
    ],
  ],
  [
    "解锁瞬间",
    [
      ["自由聊天", 2.5],
      ["视频解锁", 1.5],
      ["回放", 1.75],
      ["双列选角", 1.25],
      ["收尾", 1.5],
    ],
  ],
  [
    "定制恋人",
    [
      ["角色创建", 1.75],
      ["自由聊天", 2.5],
      ["AI 合照", 1.5],
      ["双列选角", 1.5],
      ["收尾", 1.75],
    ],
  ],
].map(([title, items]) => {
  let duration = 0;
  const scenes = items.map(([name, length]) => {
    const start = duration;
    duration += length;
    return { start, length, name };
  });
  return { title, scenes, duration };
});

export function endScene(template, t) {
  return (
    template.scenes.find((s) => t < s.start + s.length) ||
    template.scenes.at(-1)
  );
}
export function filterCast(
  cards,
  term = "",
  region = "",
  gender = "",
  tag = "",
) {
  const q = term.trim().toLowerCase();
  return cards.filter(
    (c) =>
      (!region || region === c.region) &&
      (!gender || gender === c.gender) &&
      (!tag || c.tags.includes(tag)) &&
      [c.title, c.cn, c.id].join(" ").toLowerCase().includes(q),
  );
}
export function castRows(rows) {
  if (!Array.isArray(rows)) throw Error("请导入角色数组 JSON");
  const clean = rows
    .filter(
      (r) =>
        r &&
        typeof r.title === "string" &&
        typeof r.url === "string" &&
        /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(r.url),
    )
    .map((r, i) => ({
      title: r.title,
      description: String(r.description || ""),
      interactions: String(r.interactions || ""),
      cn: String(r.cn || ""),
      id: String(r.id ?? i),
      region: String(r.region || ""),
      gender: String(r.gender || ""),
      tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
      url: r.url,
    }));
  if (!clean.length)
    throw Error("没有可用角色，需含 title、url（HTTPS 或内嵌图片）");
  return clean;
}

export function endcardSize(value) {
  return Number(value) === 720
    ? { width: 720, height: 1280, bitrate: 6000000 }
    : { width: 1080, height: 1920, bitrate: 10000000 };
}
