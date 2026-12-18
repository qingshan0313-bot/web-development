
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

const templateShell = '<main><div id="art"></div><header><img id="logo" alt="" hidden><span id="brand"></span><button id="sound" hidden></button></header><section id="stage" aria-live="polite"></section><footer></footer></main>';
const templateCss = '<style>' +
  '*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;background:#100e16;color:#fff;font:16px/1.45 system-ui,sans-serif;min-height:100dvh}' +
  'main{position:relative;isolation:isolate;overflow:hidden;width:min(100%,56.25dvh);height:100dvh;background:radial-gradient(ellipse at 50% 23%,var(--color),#100e16 65%);display:grid;grid-template-rows:auto minmax(0,1fr) auto}' +
  '#art{position:absolute;z-index:-2;inset:0;background:center 28%/cover no-repeat var(--art)}#art video{width:100%;height:100%;object-fit:cover}main:before{content:"";z-index:-1;position:absolute;inset:0;background:linear-gradient(#110e1677,transparent 20%,#110e1699 51%,#110e16ef)}' +
  'header{display:flex;align-items:center;gap:9px;padding:17px 16px 8px;min-height:56px;font-weight:700;font-size:14px;overflow-wrap:anywhere}header img{width:30px;height:30px;object-fit:contain;border-radius:7px}#sound{margin-left:auto;border-radius:22px;white-space:nowrap;width:auto;font-size:12px;min-height:36px}' +
  'section{align-self:end;max-height:100%;overflow-y:auto;overscroll-behavior:contain;padding:16px;scroll-padding:16px;display:grid;gap:9px}section>*{margin:0;overflow-wrap:anywhere}h1{font-size:clamp(19px,5vw,29px);line-height:1.2}p{white-space:pre-wrap;background:#151323ec;border:1px solid #ffffff34;padding:12px;border-radius:14px}' +
  'button{cursor:pointer;touch-action:manipulation;min-height:44px;text-align:left;font:inherit;color:inherit;font-weight:650;background:#292439;border:1px solid #ffffff40;border-radius:13px;padding:10px 13px;white-space:pre-wrap;overflow-wrap:anywhere}button:focus-visible{outline:2px solid white;outline-offset:2px}button:disabled{opacity:.78;cursor:default}.primary{background:var(--color);box-shadow:inset 0 0 0 600px #0004}.reject{background:#8c3153}.minor{display:block;font-size:12px;color:#fae8ff;opacity:.9}.call{font-size:30px;margin-bottom:3px}.progress{font-size:13px;font-variant-numeric:tabular-nums}.reply{text-align:right;margin-left:12%;background:#43376b}.cta-status{font-size:13px;display:block}.cta-status:empty{display:none}footer{font-size:11px;text-align:center;padding:6px 8px max(12px,env(safe-area-inset-bottom));overflow-wrap:anywhere}[hidden]{display:none!important}' +
  '@media(max-height:510px) and (orientation:landscape){main{width:min(100%,520px)}section{justify-content:stretch;padding:8px 16px}header{min-height:36px;padding-block:4px}}' +
  '</style>';

function mountTemplate(c) {
  const $ = (id) => document.getElementById(id);
  const stage = $("stage");
  document.title = c.character;
  document.querySelector("main").style.setProperty("--color", c.color);
  document.querySelector("footer").textContent = c.footer;
  $("brand").textContent = c.brand;
  $("brand").hidden = !c.brand;
  if (c.logo) {
    $("logo").src = c.logo;
    $("logo").hidden = false;
  }
  let video, music;
  if (c.art && c.video) {
    video = document.createElement("video");
    $("art").append(video);
    api.loopVideo(video, c.art, c.poster, c.animation);
  } else if (c.art) $("art").style.setProperty("--art", 'url("' + c.art + '")');
  if (c.music) {
    music = new Audio(c.music);
    music.loop = true;
    music.volume = .35;
    const sound = $("sound");
    sound.hidden = false;
    sound.textContent = c.soundOn;
    sound.setAttribute("aria-pressed", "false");
    sound.onclick = async () => {
      if (!api.interacted) return;
      if (music.paused) await music.play().catch(() => {});
      else music.pause();
      sound.textContent = music.paused ? c.soundOn : c.soundOff;
      sound.setAttribute("aria-pressed", String(!music.paused));
    };
    // Muting explicitly pauses only music without affecting the portrait loop.
    api.track(music);
  }
  function add(tag, text, cls = "") {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    stage.append(e);
    return e;
  }
  function button(text, action, cls, sub) {
    const e = add("button", text, cls);
    e.type = "button";
    if (sub) {
      const hint = document.createElement("span");
      hint.className = "minor";
      hint.textContent = sub;
      e.append(hint);
    }
    e.onclick = action;
    return e;
  }
  function reset(heading, moveFocus = false) {
    stage.replaceChildren();
    const h = add("h1", heading);
    if (moveFocus) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    stage.scrollTop = 0;
    api.wakeVideo();
  }
  function finish(heading, message, selected = "") {
    reset(heading, true);
    if (selected) add("p", selected, "reply");
    add("p", message, "result");
    const feedback = add("span", "", "cta-status");
    button(c.cta, () => {
      if (c.preview) { feedback.textContent = "预览不会跳转"; return; }
      const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const target = ios && c.ios ? c.ios : c.android;
      try { if (new URL(target).protocol === "https:") api.open(target); } catch {}
    }, "primary");
    button(c.replay, () => initial(true));
  }
  function cards(index) {
    reset(c.character, true);
    add("span", (index + 1) + " / 3", "progress");
    add("p", [c.clueA, c.clueB, c.clueC][index]);
    if (index < 2) button([c.choiceB, c.choiceC][index], () => cards(index + 1));
    else button(c.next, () => finish(c.end, c.resultA), "primary");
  }
  function initial(focus = false) {
    reset(c.character, focus);
    if (c.mode === "incoming-call") add("div", "☎", "call").setAttribute("aria-hidden", "true");
    add("p", c.opening);
    switch (c.mode) {
      case "incoming-call":
        button(c.choiceA, () => finish(c.choiceA, c.resultA), "primary");
        button(c.choiceB, () => finish(c.choiceB, c.resultB), "reject");
        break;
      case "character-inbox":
        button(c.choiceA, () => finish(c.choiceA, c.resultA), "", c.clueA);
        button(c.choiceB, () => finish(c.choiceB, c.resultB), "", c.clueB);
        break;
      case "clue-cards":
        button(c.choiceA, () => cards(0), "primary");
        break;
      case "memory-check":
        button(c.next, () => {
          reset(c.question, true);
          button(c.choiceA, () => finish(c.end, c.resultA, c.choiceA));
          button(c.choiceB, () => finish(c.end, c.resultB, c.choiceB));
        }, "primary");
        break;
      default:
        button(c.choiceA, () => finish(c.end, c.resultA, c.choiceA));
        button(c.choiceB, () => finish(c.end, c.resultB, c.choiceB));
    }
  }
  initial();
}

export function buildPlayableTemplate(c) {
  if (!Object.hasOwn(playableTemplates, c.mode)) throw new TypeError("Unknown playable template");
  const data = JSON.stringify({ ...c, color: playableTemplates[c.mode].color }).replaceAll("<", "\\u003c");
  return playableDocument('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + templateCss + templateShell, "(" + mountTemplate.toString() + ")(" + data + ")");
}

