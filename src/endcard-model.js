// Scene labels are also used by free arrangements. Keep the call direction and
// the rendering instructions together so preview, audio and MP4 use one plan.
export const endSceneTypes = {
  双列选角: { module: "home" },
  双屏滑动: { module: "collage" },
  滑动双列: { module: "home-follow" },
  会话列表: { module: "inbox" },
  主动发消息: { module: "chat-send" },
  自由聊天: { module: "chat" },
  角色创建: { module: "create" },
  锁屏消息: { module: "alert" },
  未接来电: { module: "alert", missed: true },
  角色来电: { module: "call", phase: "incoming" },
  再次来电: { module: "call", phase: "incoming" },
  聊天来电: { module: "call", phase: "incoming", over: "chat-send" },
  首页来电: { module: "call", phase: "incoming", over: "home-follow" },
  视频来电: { module: "call", phase: "incoming", video: true },
  语音接通: { module: "call", phase: "connected" },
  视频接通: { module: "call", phase: "connected", video: true },
  通话结束: { module: "call", phase: "ended" },
  拨出电话: { module: "call-out" },
};

export const endGroups = [
  ["incoming", "角色打给我"],
  ["outgoing", "我打给角色"],
  ["classic", "旧版"],
];

const incoming = [
  ["滑到他，他打来", "刷双列 → 聊天 → 来电",
    [["滑动双列", 3.5], ["会话列表", 3], ["主动发消息", 4], ["角色来电", 5.5]],
    ["You came back.", "You noticed?", "Can I call you?", "I was hoping you would."]],
  ["没接，他又打来", "未接 → 消息 → 再响",
    [["角色来电", 2.5], ["未接来电", 1.5], ["主动发消息", 5], ["再次来电", 4]],
    ["Bad time?", "I panicked.", "Want me to try again?", "Please."]],
  ["聊到一半来电", "聊天横幅 → 语音接通",
    [["会话列表", 2], ["主动发消息", 4.5], ["聊天来电", 2.5], ["语音接通", 3]],
    ["I owe you an apology.", "For what?", "I lied about being over you.", "Say it out loud."]],
  ["晚安变视频", "聊天 → 等你接视频",
    [["主动发消息", 5], ["视频来电", 4]],
    ["Goodnight.", "Still here?", "One last smile before I sleep?", "Turn your camera on."]],
  ["锁屏上的秘密", "锁屏消息 → 聊天 → 来电",
    [["锁屏消息", 2.5], ["主动发消息", 5.5], ["角色来电", 4]],
    ["I kept your note.", "All these years?", "Want me to read it to you?", "You still know my number?"]],
  ["刷首页时来电", "首页横幅 → 语音接通",
    [["滑动双列", 3], ["首页来电", 3], ["语音接通", 3]],
    ["You almost scrolled past me.", "Almost.", "Got a minute to talk?", "Make it two."]],
  ["挂断后才表白", "接听 → 挂断 → 消息",
    [["角色来电", 2.5], ["语音接通", 2.5], ["通话结束", 1], ["主动发消息", 6]],
    ["I forgot to say one thing.", "What?", "I'm in love with you.", "I know. You said it before you hung up."]],
  ["开场就接视频", "视频来电 → 视频接通",
    [["视频来电", 3], ["视频接通", 4]],
    ["Can you see me?", "Yeah.", "Why are you smiling?", "Because you called."]],
];

const outgoing = [
  ["滑到他就打给他", "刷双列 → 聊天 → 拨出",
    [["滑动双列", 3.5], ["会话列表", 3], ["主动发消息", 4], ["拨出电话", 5.5]],
    ["You paused on my card longer than I expected. I was hoping you’d be the one to say hi.", "I was about to text you.", "I could keep texting, but I’d rather hear you say my name. Call me?", "Okay. Pick up."]],
  ["看到未接就回拨", "未接 → 消息 → 回拨",
    [["未接来电", 2], ["主动发消息", 5], ["拨出电话", 5]],
    ["Sorry, wrong number.", "Twice?", "Okay. I missed your voice.", "Pick up."]],
];

// Preserve the original stories for projects that still use a branded CTA.
const classic = [
  ["通知反转", "消息 → 角色来电 → 收尾", [["双屏滑动", 2], ["会话列表", 2], ["自由聊天", 3.5], ["角色来电", 2.5], ["收尾", 3]], [
    "Don’t open that message yet. I wanted to hear your voice when you figured it out.", "Too late. I saw your name.", "Good. It was meant for you. I just wasn’t brave enough to tell you to your face.", "Wait. Are you calling me?",
  ]],
  ["首页刷到他", "双列 → 聊天 → 收尾", [["双列选角", 3.5], ["自由聊天", 4.5], ["收尾", 3]], [
    "You stayed on my profile a little longer than everyone else. I was hoping you’d say hi.", "Was it that obvious?", "I was hoping you’d stop. I’ve been trying to think of a better excuse to talk to you.", "Then say something worth staying for.",
  ]],
  ["亲手造角色", "创建 → 聊天 → 收尾", [["角色创建", 4], ["自由聊天", 5], ["收尾", 3]], [
    "You wrote that I never get nervous. That must've been before you looked at me like that.", "And yet?", "You’re the one exception. I keep forgetting what I was about to say when you get close.", "I think I’ll keep that bug.",
  ]],
  ["挂断又心动", "角色来电 → 聊天 → 收尾", [["角色来电", 3], ["会话列表", 2.5], ["自由聊天", 5.5], ["收尾", 3]], [
    "You let it go to voicemail. I’d pretend I wasn’t waiting, but you know I’m not that good at pretending.", "I wasn’t ready to hear your voice.", "Take your time. I’ll text you until you’re ready, even if I’d rather hear your voice.", "Give me a minute. Then call again.",
  ]],
];

export const endTemplates = Object.entries({ incoming, outgoing, classic }).flatMap(
  ([group, stories]) => stories.map(([title, summary, items, lines]) => {
    let duration = 0;
    const scenes = items.map(([name, length]) => {
      const start = duration;
      duration += length;
      return { start, length, name };
    });
    return { group, title, summary, scenes, duration, lines };
  }),
);

export function endCallSounds(template) {
  return template.scenes.flatMap(({ name, start, length }) => {
    const phase = endSceneTypes[name]?.phase;
    if (phase === "incoming") return [{ kind: "ring", start, length }];
    if (phase === "ended") return [{ kind: "end", start, length }];
    return [];
  });
}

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
