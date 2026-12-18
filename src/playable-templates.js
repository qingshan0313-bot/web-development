
import { playableDocument } from "./playable-runtime.js";

// Stock copy only. User uploads are never part of the source catalog.
export const playableTemplates = {
  "first-reply": {
    label: "陌生消息 · 选第一句",
    hint: "一条开场消息，两种回复导致不同结局。适合 5 秒钩子。",
    color: "#6e55cd",
    fields: [
      ["character", "角色名", "深夜来信"],
      ["opening", "开场消息", "你也收到那条写错名字的消息了吗？"],
      ["choiceA", "回复 A", "先告诉我你的名字"], ["choiceB", "回复 B", "把消息转给我"],
      ["resultA", "回复 A 的结果", "他发来了落款。和你手里那封信一样。"],
      ["resultB", "回复 B 的结果", "他发来一张车票。今晚只剩最后一班。"],
    ],
  },
  "incoming-call": {
    label: "角色来电 · 接听或拒接",
    hint: "同一通来电，接通与拒接触发不同对话画面。",
    color: "#487f9b",
    fields: [
      ["character", "来电角色", "雨夜的旅人"], ["opening", "来电提示", "来自另一条时间线的来电"],
      ["choiceA", "接听按钮", "接听"], ["choiceB", "拒接按钮", "拒接"],
      ["resultA", "接通后的台词", "别开灯。我已经找到回来的路了。"],
      ["resultB", "拒接后的留言", "他留下一段讯息：我知道你不方便接，等你准备好再联系我。"],
    ],
  },
  "character-inbox": {
    label: "双角色收件箱 · 选一条消息",
    hint: "两位角色同时发来消息。从收件箱任选一个，进入专属剧情。",
    color: "#a15988",
    fields: [
      ["character", "收件箱标题", "未读消息"], ["opening", "收件箱提示", "两条消息同时送达。先读哪条？"],
      ["choiceA", "角色 A", "图书管理员"], ["clueA", "角色 A 的预览", "有人把信夹在了书里。"],
      ["choiceB", "角色 B", "末班车司机"], ["clueB", "角色 B 的预览", "你的座位还留着。"],
      ["resultA", "角色 A 的剧情", "翻开书页，他在一条未完成的句子下面签了你的名字。"],
      ["resultB", "角色 B 的剧情", "车门开了，车里的日历停在你第一次见到他的那天。"],
    ],
  },
  "clue-cards": {
    label: "三张线索卡 · 顺序解锁",
    hint: "连续翻开三张线索才到结局，适合悬疑、反转和世界观展示。",
    color: "#a36a38",
    fields: [
      ["character", "线索标题", "三件失物"], ["opening", "开场提示", "他离开前留下了三件东西。"],
      ["choiceA", "卡片 1 正面", "钥匙"], ["clueA", "卡片 1 背面", "编号 07，正好是你的房间号。"],
      ["choiceB", "卡片 2 正面", "照片"], ["clueB", "卡片 2 背面", "拍摄日期写的是明天。"],
      ["choiceC", "卡片 3 正面", "纸条"], ["clueC", "卡片 3 背面", "你知道在哪里找到我。"],
      ["next", "看结局按钮", "拼出真相"], ["resultA", "最终反转", "你打开 07 号房间，桌上放着一张还没拍过的合照。"],
    ],
  },
  "memory-check": {
    label: "记忆挑战 · 回答角色问题",
    hint: "先展示一条对话线索，再进入提问；答对与答错都能继续。",
    color: "#427b71",
    fields: [
      ["character", "出题角色", "旧日笔友"], ["opening", "开场线索", "要是迷路，就去桥边等我。"],
      ["next", "进入挑战按钮", "记住了"], ["question", "记忆问题", "我们说好了在哪里见？"],
      ["choiceA", "正确答案", "桥边"], ["choiceB", "干扰选项", "车站"],
      ["resultA", "答对反馈", "你还记得。桥边那盏灯我替你留着。"],
      ["resultB", "答错反馈", "差一点。是桥边，我会把路线发给你。"],
    ],
  },
};

// The authored story and CTA are never translated automatically. Only player UI is localized.
const chrome = {
  "zh-CN": { back: "返回", preview: "预览不会跳转", link: "暂未配置下载链接", logo: "品牌标志", cards: "线索进度", right: "回答正确", wrong: "回答不对", from: "来自", accept: "通话已接通", missed: "语音留言", play: "播放背景", pause: "暂停背景" },
  "ja-JP": { back: "戻る", preview: "プレビューでは移動しません", link: "ダウンロード先が未設定です", logo: "ブランドロゴ", cards: "手がかりの進み具合", right: "正解", wrong: "不正解", from: "差出人", accept: "通話中", missed: "留守番電話", play: "背景を再生", pause: "背景を一時停止" },
  "ko-KR": { back: "뒤로", preview: "미리보기에서는 이동하지 않아요", link: "다운로드 링크가 설정되지 않았어요", logo: "브랜드 로고", cards: "단서 진행률", right: "정답", wrong: "오답", from: "보낸 사람", accept: "통화 연결됨", missed: "음성 메시지", play: "배경 재생", pause: "배경 일시정지" },
  en: { back: "Back", preview: "Preview does not open the store", link: "No download link is configured", logo: "Brand logo", cards: "Clue progress", right: "Correct", wrong: "Not quite", from: "From", accept: "Call connected", missed: "Voicemail", play: "Play background", pause: "Pause background" },
};

export function playableLocale(c) {
  const explicit = String(c.locale || c.lang || "").trim().toLowerCase();
  const aliases = { zh: "zh-CN", "zh-cn": "zh-CN", ja: "ja-JP", "ja-jp": "ja-JP", ko: "ko-KR", "ko-kr": "ko-KR", en: "en", "en-us": "en", "en-gb": "en" };
  if (Object.hasOwn(aliases, explicit)) return aliases[explicit];
  // The opening is a better locale indicator than secondary content which may retain starter text.
  const sample = String(c.opening || c.question || c.character || "").trim();
  if (/[\u3040-\u30ff\uff66-\uff9d]/u.test(sample)) return "ja-JP";
  if (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/u.test(sample)) return "ko-KR";
  if (/\p{Script=Han}/u.test(sample)) return "zh-CN";
  if (/[a-z]{2}/i.test(sample)) return "en";
  return "zh-CN";
}

const templateShell = '<main><div id="art" aria-hidden="true"></div><header><img id="logo" alt="" hidden><span id="brand"></span><div class="media-controls"><button id="motion" hidden></button><button id="sound" hidden></button></div></header><section id="stage" aria-labelledby="scene-title"></section><aside id="scene-status" class="sr-only" role="status"></aside><footer></footer></main>';
const templateCss = `<style>
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;background:#100e16;color:#fff;font:16px/1.45 system-ui,sans-serif;min-height:100vh;min-height:100dvh}
main{position:relative;isolation:isolate;overflow:hidden;width:min(100%,56.25vh);width:min(100%,56.25dvh);height:100vh;height:100dvh;background:radial-gradient(ellipse at 50% 23%,var(--color),#100e16 65%);display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}
#art{position:absolute;z-index:-2;inset:0;background:center 28%/cover no-repeat var(--art)}#art video{width:100%;height:100%;object-fit:cover;object-position:center 28%}
main:before{content:"";z-index:-1;position:absolute;inset:0;background:linear-gradient(#110e1677,transparent 20%,#110e1699 51%,#110e16ef)}
header{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 16px;padding-top:max(8px,env(safe-area-inset-top));font-weight:700;font-size:14px;overflow-wrap:anywhere;min-width:0}
header img{width:30px;height:30px;object-fit:contain;border-radius:7px;flex:none}
#brand{min-width:0;flex:1}
.media-controls{display:flex;flex-wrap:wrap;gap:6px;margin-inline-start:auto}.media-controls button{border-radius:22px;font-size:12px;min-block-size:44px}
section{align-self:end;max-height:100%;min-width:0;overflow-y:auto;overscroll-behavior:contain;padding:16px;scroll-padding:16px;display:grid;gap:9px}
section>*{margin:0;overflow-wrap:anywhere}h1{font-size:clamp(19px,5vw,29px);line-height:1.2}
p{white-space:pre-wrap;background:#151323ec;border:1px solid #ffffff34;padding:12px;border-radius:14px}
button{cursor:pointer;touch-action:manipulation;min-height:44px;min-width:0;text-align:start;font:inherit;color:inherit;font-weight:650;background:#292439;border:1px solid #ffffff40;border-radius:13px;padding:10px 13px;white-space:pre-wrap;overflow-wrap:anywhere}
button:focus-visible{outline:2px solid #fff;outline-offset:2px}button:disabled{opacity:.78;cursor:default}
.primary{background:var(--color);box-shadow:inset 0 0 0 600px #0004}.reject{background:#8c3153}
.minor{display:block;font-size:12px;color:#fae8ff;opacity:.9}.call{font-size:26px;width:44px;height:44px;display:grid;place-items:center;background:#fff2;border:1px solid #fff4;border-radius:50%}
.call-indicator{display:flex;align-items:center;gap:9px}.call-state,.verdict{font-size:13px;font-weight:650;color:#efe7ff}
.progress{font-size:13px;font-variant-numeric:tabular-nums;display:flex;align-items:center;gap:9px}.progress progress{flex:1;accent-color:#c3b0ff;height:6px}
.reply{text-align:end;margin-inline-start:12%;background:#43376b}
.clue-list{list-style:none;padding:0;display:grid;gap:7px}.clue-list li{padding:9px 12px;background:#261f31;border:1px solid #fff3;border-radius:12px;white-space:pre-wrap}.clue-list strong{display:block;font-size:13px;color:#f5eaff}
.cta-status{font-size:13px;display:block}.cta-status:empty,.media-controls:not(:has(button:not([hidden]))){display:none}
.back{background:transparent;border-color:#ffffff30;color:#f1e8ff}.inbox{background:#25233a}.result-actions{display:grid;gap:8px}.result-actions button{text-align:center}
footer{min-height:12px;font-size:11px;text-align:center;padding:6px 8px max(12px,env(safe-area-inset-bottom));overflow-wrap:anywhere}
footer:empty{padding-top:0}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
[hidden]{display:none!important}
@media(max-width:359px){header,section{padding-inline:12px}}
@media (orientation:landscape){main{width:min(100%,560px)}section{padding-block:9px}header{padding-block-end:4px}footer{padding-block-start:3px}}
@media (prefers-reduced-motion:no-preference){#stage[data-step]:not([data-step=""]) > h1{animation:arrive .18s ease-out}.call{animation:call-nudge .34s ease-out .15s 2}@keyframes arrive{from{opacity:.6;transform:translateY(3px)}to{opacity:1;transform:translateY(0)}}@keyframes call-nudge{0%,100%{transform:rotate(0)}30%{transform:rotate(-8deg)}70%{transform:rotate(8deg)}}}
</style>`;

function mountTemplate(c) {
  const $ = (id) => document.getElementById(id);
  const stage = $("stage");
  const status = $("scene-status");
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  document.title = c.character || c.brand || "Playable";
  document.querySelector("main").style.setProperty("--color", c.color);
  document.querySelector("footer").textContent = c.footer;
  $("brand").textContent = c.brand;
  $("brand").hidden = !c.brand;
  if (c.logo) {
    const logo = $("logo");
    logo.src = c.logo;
    logo.alt = c.brand ? "" : c.chrome.logo;
    logo.hidden = false;
  }
  let video, music, managedMotion = false;
  if (c.art && c.video) {
    video = document.createElement("video");
    $("art").append(video);
    if (motionPreference?.matches) {
      // A visible play control allows optional motion for viewers who suppress autoplay.
      const motion = $("motion");
      const still = c.poster;
      if (still) $("art").style.setProperty("--art", 'url("' + still + '")');
      video.muted = video.defaultMuted = video.loop = video.playsInline = true;
      video.preload = still ? "none" : "metadata";
      if (still) video.poster = still;
      else video.src = c.art;
      api.track(video);
      motion.hidden = false;
      const updateMotion = () => {
        motion.textContent = video.paused ? c.chrome.play : c.chrome.pause;
        motion.setAttribute("aria-pressed", String(!video.paused));
      };
      for (const event of ["play", "pause", "ended", "error"]) video.addEventListener(event, updateMotion);
      updateMotion();
      motion.addEventListener("click", async () => {
        if (!api.interacted) return;
        if (video.paused) {
          if (!video.getAttribute("src")) video.src = c.art;
          await video.play().catch(() => {});
        } else video.pause();
        updateMotion();
      });
    } else {
      managedMotion = true;
      api.loopVideo(video, c.art, c.poster, c.animation);
    }
  } else if (c.art) $("art").style.setProperty("--art", 'url("' + c.art + '")');
  if (c.music) {
    music = new Audio(c.music);
    music.preload = "none";
    music.loop = true;
    music.volume = .35;
    const sound = $("sound");
    const updateSound = () => {
      sound.textContent = music.paused ? c.soundOn : c.soundOff;
      sound.setAttribute("aria-pressed", String(!music.paused));
    };
    sound.hidden = false;
    for (const event of ["play", "pause", "ended", "error"]) music.addEventListener(event, updateSound);
    updateSound();
    sound.onclick = async () => {
      if (!api.interacted) return;
      if (music.paused) await music.play().catch(() => {});
      else music.pause();
      updateSound();
    };
    api.track(music);
  }
  $("brand").parentElement.hidden = !c.brand && !c.logo && !c.music && $("motion").hidden;
  function add(tag, text, cls = "", parent = stage) {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    parent.append(e);
    return e;
  }
  function button(text, action, cls, sub, parent = stage) {
    const e = add("button", text, cls, parent);
    e.type = "button";
    if (sub) add("span", sub, "minor", e);
    e.onclick = action;
    return e;
  }
  function reset(heading, step, moveFocus = false) {
    status.textContent = "";
    stage.replaceChildren();
    stage.dataset.step = step;
    const h = add("h1", heading);
    h.id = "scene-title";
    if (moveFocus) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    stage.scrollTop = 0;
    if (managedMotion) api.wakeVideo();
  }
  function replay() {
    for (const el of [music, video]) {
      if (el && el.readyState > 0) {
        try { el.currentTime = 0; } catch {}
      }
    }
    initial(true);
  }
  function finish(heading, message, options = {}) {
    reset(heading, "result", true);
    if (options.eyebrow) add("p", options.eyebrow, "verdict");
    if (options.selected) add("p", options.selected, "reply");
    add("p", message, "result");
    const feedback = add("span", "", "cta-status");
    const controls = add("div", "", "result-actions");
    button(c.cta, () => {
      let note;
      if (c.preview) note = c.chrome.preview;
      else {
        const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        const target = ios && c.ios ? c.ios : c.android;
        let url;
        try { url = new URL(target); } catch {}
        if (url?.protocol === "https:") api.open(url.href);
        else note = c.chrome.link;
      }
      if (note) {
        feedback.textContent = note;
        status.textContent = note;
      }
    }, "primary", "", controls);
    button(c.replay, replay, "", "", controls);
  }
  function cards(index) {
    reset(c.character, "card-" + index, true);
    const progress = add("div", (index + 1) + " / 3", "progress");
    const meter = add("progress", "", "", progress);
    meter.max = 3;
    meter.value = index + 1;
    meter.setAttribute("aria-label", c.chrome.cards);
    const evidence = add("ol", "", "clue-list");
    for (let i = 0; i <= index; i++) {
      const letter = "ABC"[i];
      const card = add("li", "", "", evidence);
      add("strong", c["choice" + letter], "", card);
      add("span", c["clue" + letter], "", card);
    }
    if (index < 2) button([c.choiceB, c.choiceC][index], () => cards(index + 1));
    else button(c.next, () => finish(c.end, c.resultA), "primary");
    button(c.chrome.back, () => index > 0 ? cards(index - 1) : initial(true), "back");
  }
  function initial(focus = false) {
    reset(c.character, focus ? "replay" : "", focus);
    if (c.mode === "incoming-call") add("div", "☎", "call").setAttribute("aria-hidden", "true");
    add("p", c.opening);
    switch (c.mode) {
      case "incoming-call":
        button(c.choiceA, () => finish(c.choiceA, c.resultA, { eyebrow: c.chrome.accept }), "primary");
        button(c.choiceB, () => finish(c.choiceB, c.resultB, { eyebrow: c.chrome.missed }), "reject");
        break;
      case "character-inbox":
        button(c.choiceA, () => finish(c.choiceA, c.resultA, { eyebrow: c.chrome.from + " · " + c.choiceA }), "inbox", c.clueA);
        button(c.choiceB, () => finish(c.choiceB, c.resultB, { eyebrow: c.chrome.from + " · " + c.choiceB }), "inbox", c.clueB);
        break;
      case "clue-cards":
        button(c.choiceA, () => cards(0), "primary");
        break;
      case "memory-check":
        button(c.next, () => {
          reset(c.question, "question", true);
          button(c.choiceA, () => finish(c.end, c.resultA, { selected: c.choiceA, eyebrow: c.chrome.right }));
          button(c.choiceB, () => finish(c.end, c.resultB, { selected: c.choiceB, eyebrow: c.chrome.wrong }));
          button(c.chrome.back, () => initial(true), "back");
        }, "primary");
        break;
      default:
        button(c.choiceA, () => finish(c.end, c.resultA, { selected: c.choiceA }));
        button(c.choiceB, () => finish(c.end, c.resultB, { selected: c.choiceB }));
    }
  }
  initial();
}

export function buildPlayableTemplate(c) {
  if (!Object.hasOwn(playableTemplates, c.mode)) throw new TypeError("Unknown playable template");
  const locale = playableLocale(c);
  const data = JSON.stringify({ ...c, color: playableTemplates[c.mode].color, chrome: chrome[locale] }).replaceAll("<", "\\u003c");
  return playableDocument('<!doctype html><html lang="' + locale + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + templateCss + templateShell, "(" + mountTemplate.toString() + ")(" + data + ")");
}
