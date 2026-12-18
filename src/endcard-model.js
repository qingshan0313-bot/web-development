export const endTemplates = [
  ["通知反转", [["双屏滑动", 2], ["会话列表", 2], ["自由聊天", 3.5], ["语音通话", 2.5], ["收尾", 3]], [
    "Don’t open that message yet. I wanted to hear your voice when you figured it out.", "Too late. I saw your name.", "Good. It was meant for you. I just wasn’t brave enough to tell you to your face.", "Wait. Are you calling me?",
  ]],
  ["首页刷到他", [["双列选角", 3.5], ["自由聊天", 4.5], ["收尾", 3]], [
    "You stayed on my profile a little longer than everyone else. I was hoping you’d say hi.", "Was it that obvious?", "I was hoping you’d stop. I’ve been trying to think of a better excuse to talk to you.", "Then say something worth staying for.",
  ]],
  ["亲手造角色", [["角色创建", 4], ["自由聊天", 5], ["收尾", 3]], [
    "You wrote that I never get nervous. That must've been before you looked at me like that.", "And yet?", "You’re the one exception. I keep forgetting what I was about to say when you get close.", "I think I’ll keep that bug.",
  ]],
  ["挂断又心动", [["语音通话", 3], ["会话列表", 2.5], ["自由聊天", 5.5], ["收尾", 3]], [
    "You let it go to voicemail. I’d pretend I wasn’t waiting, but you know I’m not that good at pretending.", "I wasn’t ready to hear your voice.", "Take your time. I’ll text you until you’re ready, even if I’d rather hear your voice.", "Give me a minute. Then call again.",
  ]],
  ["滑到他就打给他", [["滑动双列", 3.5], ["会话列表", 3], ["主动发消息", 4], ["拨出电话", 5.5]], [
    "You paused on my card longer than I expected. I was hoping you’d be the one to say hi.", "I was about to text you.", "I could keep texting, but I’d rather hear you say my name. Call me?", "Okay. Pick up.",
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
