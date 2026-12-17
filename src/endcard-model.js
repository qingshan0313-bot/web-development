export const endTemplates = [
  ["通知反转", [["双屏滑动", 2], ["会话列表", 2], ["自由聊天", 3.5], ["语音通话", 2.5], ["收尾", 3]], [
    "Don’t open that message.", "Too late. I saw your name.", "Good. It was meant for you.", "Wait. Are you calling me?",
  ]],
  ["首页刷到他", [["双列选角", 3.5], ["自由聊天", 4.5], ["收尾", 3]], [
    "You lingered on my profile.", "Was it that obvious?", "I was hoping you’d stop.", "Then say something worth staying for.",
  ]],
  ["亲手造角色", [["角色创建", 4], ["自由聊天", 5], ["收尾", 3]], [
    "You wrote that I never get nervous.", "And yet?", "You’re the one exception.", "I think I’ll keep that bug.",
  ]],
  ["挂断又心动", [["语音通话", 3], ["会话列表", 2.5], ["自由聊天", 5.5], ["收尾", 3]], [
    "You let it go to voicemail.", "I wasn’t ready to hear your voice.", "I’ll text until you are.", "Give me a minute. Then call again.",
  ]],
  ["滑到他就打给他", [["滑动双列", 3.5], ["会话列表", 3], ["主动发消息", 4], ["拨出电话", 5.5]], [
    "I saw you stop on my card.", "I was about to text you.", "Why not call me instead?", "Okay. Pick up.",
  ]],
].map(([title, items, lines]) => {
  let duration = 0;
  const scenes = items.map(([name, length]) => {
    const start = duration;
    duration += length;
    return { start, length, name };
  });
  return { title, scenes, duration, lines };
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
