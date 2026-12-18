import { playableDocument } from "./playable-runtime.js";
export const keyboardCss = `.keys{display:grid;gap:5px;background:#201a23ed;border-radius:15px;padding:8px 5px}
.keys div{display:flex;gap:4px;justify-content:center}
.keys button{background:#fffaf8;color:#28212a;flex:0 1 9%;min-width:0;padding:0;height:clamp(32px,5vh,44px);border-radius:6px;font-size:16px;font-weight:500;box-shadow:0 2px #0005}
.keys .wide{flex:1;background:#d9d2da;font-size:13px;font-weight:bold}
.keys .space{flex:2.1;font-size:13px}
.keys button:active{background:#ffd1a8;transform:translateY(2px)}
.rin section:has(form) .line{padding:8px 12px}
.rin #art{background-position:center 40%}
@media(max-height:550px){.keys button{height:27px}.rin section:has(form){bottom:2%;max-height:78%}}

.keys .jp-row{display:grid;grid-template-columns:1fr 1.25fr 1.25fr 1.25fr 1fr}
.keys .jp-row .wide{font-size:clamp(9px,2.8cqw,13px)}
.keys button:focus-visible{outline:2px solid #c8aaff;outline-offset:1px}
.keys .kana{touch-action:none;user-select:none;-webkit-touch-callout:none}
.flick{position:fixed;transform:translate(-50%,-50%);pointer-events:none;display:grid;grid-template-columns:repeat(3,34px);grid-template-rows:repeat(3,34px);z-index:5}
.flick span{background:#322934;color:white;border-radius:7px;display:grid;place-items:center}
.flick span:nth-child(1){grid-area:2/2}.flick span:nth-child(2){grid-area:2/1}.flick span:nth-child(3){grid-area:1/2}.flick span:nth-child(4){grid-area:2/3}.flick span:nth-child(5){grid-area:3/2}.flick .hit{background:#7952df}
`;
export function keyboard(input, keys, update, start) {
  function add(tag, text, cls, parent) {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    parent.append(el);
    return el;
  }
  let mode = 0;
  let discard = () => {};
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ja", { granularity: "grapheme" }) : null;
  function graphemes(value) {
    return segmenter ? Array.from(segmenter.segment(value), p => p.segment) : Array.from(value);
  }
  const labels = { "⌫": "削除", "←": "左へ移動", "→": "右へ移動", "小゛゜": "小文字・濁点・半濁点", "ABC": "英字キーボード", "123": "数字と記号のキーボード" };
  function clearIfHidden() {
    if (document.hidden) discard();
  }
  const cancelFlick = () => discard();
  document.addEventListener("visibilitychange", clearIfHidden);
  window.addEventListener("blur", cancelFlick);
  const rows = [
    ["あいうえお", "かきくけこ", "さしすせそ"],
    ["たちつてと", "なにぬねの", "はひふへほ"],
    ["まみむめも", ["や", "", "ゆ", "", "よ"], "らりるれろ"],
    ["小゛゜", "わをんー〜", "、。？！…"],
  ];
  const marks =
    "あぁ いぃ うぅゔ えぇ おぉ かが きぎ くぐ けげ こご さざ しじ すず せぜ そぞ ただ ちぢ つっづ てで とど はばぱ ひびぴ ふぶぷ へべぺ ほぼぽ やゃ ゆゅ よょ わゎ".split(
      " ",
    );
  function press(k, preserveFocus = false) {
    if (!k) return;
    start();
    let a = input.selectionStart,
      b = input.selectionEnd;
    const last = graphemes(input.value.slice(0, a)).pop() || "";
    if (k === "←" || k === "→") {
      const right = graphemes(input.value.slice(b))[0] || "";
      const pos = a !== b ? (k === "←" ? a : b) : (k === "←" ? a - last.length : b + right.length);
      input.setSelectionRange(pos, pos);
    } else {
      if (k === "⌫") {
        if (a === b) a -= last.length;
        k = "";
      }
      if (k === "小゛゜") {
        if (a !== b) return;
        const group = marks.find((s) => last && s.includes(last));
        if (!group) return;
        k = group[(group.indexOf(last) + 1) % group.length];
        a -= last.length;
      }
      if (k === "スペース") k = " ";
      if (input.value.length - b + a + k.length <= input.maxLength)
        input.setRangeText(k, a, b, "end");
    }
    if (!preserveFocus) input.focus({ preventScroll: true });
    update();
  }
  function render() {
    discard();
    keys.replaceChildren();
    function key(row, label, fn, cls = "") {
      const el = add("button", label, cls, row);
      el.type = "button";
      if (labels[label]) el.setAttribute("aria-label", labels[label]);
      el.onmousedown = (e) => e.preventDefault();
      el.onclick = fn;
      return el;
    }
    function flick(row, chars) {
      const el = key(
        row,
        chars[0],
        (e) => {
          if (!e.detail) press(chars[0], true);
        },
        "kana",
      );
      el.setAttribute("aria-label", Array.from(chars).filter(Boolean).join("・"));
      let origin, tip;
      function index(e) {
        const dx = e.clientX - origin.x,
          dy = e.clientY - origin.y;
        return Math.max(Math.abs(dx), Math.abs(dy)) < 13
          ? 0
          : Math.abs(dx) > Math.abs(dy)
            ? dx < 0
              ? 1
              : 3
            : dy < 0
              ? 2
              : 4;
      }
      function move(e) {
        if (!origin || origin.id !== e.pointerId) return;
        const i = index(e);
        Array.from(tip.children).forEach((node, j) =>
          node.classList.toggle("hit", i === j),
        );
      }
      function clear() {
        origin = null;
        tip?.remove();
        tip = null;
        if (discard === clear) discard = () => {};
      }
      el.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        discard();
        el.setPointerCapture(e.pointerId);
        origin = { x: e.clientX, y: e.clientY, id: e.pointerId };
        discard = clear;
        const r = el.getBoundingClientRect();
        tip = add("div", "", "flick", document.body);
        tip.style.left =
          Math.max(54, Math.min(innerWidth - 54, r.left + r.width / 2)) + "px";
        tip.style.top =
          Math.max(54, Math.min(innerHeight - 54, r.top + r.height / 2)) + "px";
        tip.setAttribute("aria-hidden", "true");
        for (const c of chars) {
          const cell = add("span", c, "", tip);
          if (!c) cell.style.visibility = "hidden";
        }
        move(e);
      };
      el.onpointermove = move;
      el.onpointerup = (e) => {
        if (origin?.id === e.pointerId) {
          const c = chars[index(e)];
          clear();
          press(c);
        }
      };
      el.onlostpointercapture = el.onpointercancel = clear;
    }
    const toggle = (row, label, next) =>
      key(
        row,
        label,
        e => {
          mode = next;
          render();
          if (!e.detail) keys.querySelector("button")?.focus({ preventScroll: true });
        },
        "wide",
      );
    if (mode === 0) {
      rows.forEach((chars, i) => {
        const row = add("div", "", "jp-row", keys);
        if (i === 0) toggle(row, "ABC", 1);
        if (i === 1) toggle(row, "123", 2);
        if (i === 2) key(row, "←", e => press("←", !e.detail), "wide");
        if (i === 3) key(row, "→", e => press("→", !e.detail), "wide");
        for (const c of chars)
          c === "小゛゜" ? key(row, c, e => press(c, !e.detail), "kana") : flick(row, c);
        const k = ["⌫", "スペース", "？", "！"][i];
        key(row, k, e => press(k, !e.detail), "wide");
      });
    } else {
      for (const str of mode === 1
        ? ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
        : ["1234567890", "@#%&*+-=", "「」（）〜…、。"]) {
        const row = add("div", "", "", keys);
        for (const k of str) key(row, k, e => press(k, !e.detail));
      }
      const row = add("div", "", "", keys);
      toggle(row, "あ", 0);
      toggle(row, mode === 1 ? "123" : "ABC", mode === 1 ? 2 : 1);
      for (const k of ["スペース", "？", "！", "⌫"])
        key(row, k, e => press(k, !e.detail), "wide");
    }
  }
  render();
  return () => {
    discard();
    document.removeEventListener("visibilitychange", clearIfHidden);
    window.removeEventListener("blur", cancelFlick);
  };
}
const shell = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><title></title>
<style>
*{box-sizing:border-box}body{margin:0;background:#110e15;color:#fff;font:16px/1.55 -apple-system,"Hiragino Sans","Yu Gothic",sans-serif;display:grid;place-items:center;height:100vh;height:100dvh}main{position:relative;isolation:isolate;width:min(100%,56.25vh);height:100%;overflow:hidden;background:#17141a;--color:#754bfa;--light:#d1beff;--grad:linear-gradient(115deg,#8557ff,#5031df);container-type:inline-size}
main.rin{--light:#ffd9aa;--color:#c56549;--grad:linear-gradient(110deg,#d97451,#ab493e)}
#art{pointer-events:none;position:absolute;inset:0;z-index:-2;background:center 25%/cover no-repeat var(--image);transition:transform .9s}
main:before{content:"";position:absolute;inset:0;background:linear-gradient(#0d061655,transparent 20%,transparent 38%,#100c1c66 57%,#100b19ef 98%);z-index:-1}
header{display:flex;align-items:center;gap:8px;padding:max(16px,env(safe-area-inset-top)) 5% 0;text-shadow:0 1px 8px #1007}header strong{margin-left:auto;letter-spacing:-1px;font:900 26px/1 Arial;letter-spacing:-1px}.rin strong{font-size:21px}
button,input{font:inherit;color:inherit;border:none}button{cursor:pointer;touch-action:manipulation;font-weight:650;background:transparent;transition:transform .15s}button:active{transform:scale(.97)}button:focus-visible{outline:2px solid white;outline-offset:2px}header button{width:38px;height:38px;display:grid;place-items:center;border-radius:100%;background:#130f1c93;border:1px solid #fff4}svg{width:20px;height:20px;stroke:white;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round}
section{position:absolute;bottom:max(7%,calc(env(safe-area-inset-bottom) + 17px));width:90%;left:5%;max-height:80%;overflow:auto;scrollbar-width:none;font-size:clamp(14px,4cqw,18px)}
.card{border:1px solid #ffffff29;background:linear-gradient(135deg,#282434f5,#15121df5);border-radius:22px;padding:6% 5%;text-align:center;box-shadow:0 12px 32px #08051140}.intro{margin:0 3% 15%}.kicker{font-size:.72em;color:var(--light);font-weight:700;letter-spacing:.13em}h1{font-size:1.43em;line-height:1.4;margin:9px 0;text-wrap:balance}p{margin:8px 0 18px;font-size:.88em;color:#f4edf5df;text-wrap:pretty}
.primary,.option{width:100%;padding:13px 5px;border-radius:14px;background:var(--grad);box-shadow:inset 0 1px #fff4,0 3px #16083355;font-size:.98em}
.option{margin-top:9px;text-align:left;background:#fcfaff;color:#271d39;display:flex;align-items:center;gap:12px;padding:11px 12px}.option small{background:#ede7ff;color:#653ce5;font-weight:bold;border-radius:10px;padding:4px 10px}.option span{min-width:0;overflow-wrap:anywhere}.option small,.option:after{flex-shrink:0}.option:after{content:"›";margin-left:auto;color:#8f81ae;font-size:22px}
.line{background:#191621ed;padding:12px 16px;border-radius:17px 17px 17px 4px;width:fit-content;max-width:92%;margin-top:7px;overflow-wrap:anywhere;white-space:pre-line;border:1px solid #fff2;box-shadow:0 3px 14px #0e061b25}.me{margin-left:auto;background:var(--grad);border-radius:17px 17px 4px 17px}.meta{font-size:.74em;text-shadow:0 1px 4px #000;margin:5px}.right{text-align:right}.hint{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:20px;font-size:.82em;font-weight:bold}.hint:before,.hint:after{content:"";height:1px;background:#fff5;flex:1}
form{display:flex;gap:6px;background:#fffcf8;border-radius:26px;margin-top:18px;padding:5px}input{background:none;min-width:0;flex:1;outline:none;color:#261927;padding:6px 10px;font-size:16px}form button{background:var(--grad);color:white;font-size:14px;border-radius:24px;padding:9px 16px}form button:disabled{opacity:.55}
footer{position:absolute;bottom:max(1.3%,env(safe-area-inset-bottom));text-align:center;width:100%;font-size:clamp(8px,2.5cqw,11px);color:#ffffffac}.tags{font-size:.78em;margin:10px 0 18px;color:var(--light)}.line,.card,.option,form,.hint{animation:rise .28s ease-out both}@keyframes rise{from{opacity:0;translate:0 9px}}
@media(max-height:520px){main{width:min(100%,460px)}#art{background-position:50% 30%}section{bottom:3%;max-height:76%}.intro{margin:0}.card{padding:10px}.line,.option{padding:6px 11px}footer{display:none}form,.hint{margin-top:6px}header{padding-top:6px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}#art{transform:none!important}}
header strong{display:flex;align-items:center;gap:7px;font-size:21px;letter-spacing:-.6px}header img{width:35px;height:35px;object-fit:contain;border-radius:10px;flex-shrink:0}header strong span{min-width:0;overflow-wrap:anywhere}.brand{display:block;width:58px;height:58px;object-fit:contain;margin:0 auto 8px;border-radius:16px} .card .primary{background:linear-gradient(110deg,#8961eb,#643ad7)}

.rin section:has(form){bottom:max(4.7%,calc(env(safe-area-inset-bottom) + 20px));max-height:84%}
.rin form{margin:10px 0 8px}
${keyboardCss}
[hidden]{display:none!important}#art video{width:100%;height:100%;object-fit:cover}.card{overflow-wrap:anywhere}

/* Keep dialogue over the character's forearms, independent of the keyboard. */
.rin section:has(form){display:flex;flex-direction:column;overflow:hidden;top:44%;bottom:max(6.5%,calc(env(safe-area-inset-bottom) + 23px));max-height:none}
.rin .thread{display:flex;flex-direction:column;flex:0 1 22.5dvh;min-height:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;padding:3px 0 4px}
.rin .thread>*{flex:none}
.rin .thread>:first-child{margin-top:auto}
.rin .thread>:last-child{margin-bottom:auto}
.rin section:has(form) form{margin:auto 0 8px;flex:none}
.rin .keys{flex:none}
.rin .thread{margin-bottom:12px}
@media(max-height:1000px),(max-width:480px){
 .rin .thread:has(.me)>:nth-child(-n+2){display:none}
 .rin .thread:has(.me)>:nth-child(3){margin-top:auto}
 .rin .thread .meta{margin-block:1px;font-size:.68em}
 .rin section:has(form) .line{margin-top:3px;padding:6px 11px;line-height:1.35}
}
@media(max-height:720px){
 .rin section:has(form){top: min(44%,calc(93.5% - 337px))}
 .rin .thread:has(.me) .meta{display:none}
 .rin .thread .me{margin-top:auto}
}
@media(max-height:550px){.rin section:has(form){top:max(51px,calc(97% - 288px))}}
.rin .input-switch{flex:none;align-self:flex-end;padding:3px 10px;min-height:28px;margin:0 0 4px;background:#17131ee8;border:1px solid #fff4;border-radius:14px;font-size:11px}
.card .replay{margin-top:6px;padding:8px 10px;min-height:44px;color:var(--light)}
.rin section.native-input{overflow-y:auto}
.rin section.native-input .thread{flex:1 1 auto}
@media(max-height:385px){.rin section:has(form){overflow-y:auto}.rin .thread{flex:0 0 72px}}
.rin .waiting .keys{pointer-events:none;opacity:.7}
.rin #art video{width:100%;height:100%;object-fit:cover;object-position:center 35%}
@media(max-height:550px){.rin section:has(form){bottom:3%;max-height:calc(97% - 51px)}.rin section:has(form) form{margin:5px 0}.rin .keys{gap:3px;padding:4px}.rin .keys button{height:clamp(21px,6vh,28px)}}

@media(max-height:520px){.ghost section:has(.line):not(:has(.option)){top:clamp(56px,calc(100% - 175px),44.5%);bottom:auto;max-height:52%}}
.ghost #art video{width:100%;height:100%;object-fit:cover;object-position:50% 25%}
.ghost #art:has(video){transform:none!important}
/* A wide desktop window still contains a tall portrait creative. */
@media(min-height:521px){
 .ghost section{top:44.5%;bottom:auto;max-height:calc(51% - env(safe-area-inset-bottom))}
 .ghost .intro{margin:2% 3%}
 .ghost .line{line-height:1.36;padding:clamp(5px,1dvh,12px) 14px;margin-top:clamp(4px,.65dvh,8px)}
 .ghost .hint{margin-top:clamp(6px,1.3dvh,17px)}
 .ghost .option{margin-top:clamp(5px,.8dvh,10px);min-height:43px;padding:clamp(5px,.85dvh,11px) 12px}
 .ghost .option:after{line-height:1}
}
@media(min-height:521px) and (max-height:660px){
 .ghost .line{padding:5px 11px;margin-top:4px}
 .ghost .hint{margin-top:5px}
 .ghost .option{margin-top:5px;padding:4px 10px}
 .ghost .card{padding:10px}
}
</style>
<main class=""><div id="art" aria-hidden="true"></div><header><button id="sound" aria-label="音声を切り替える"><svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z"/><path id="waves" d="M16 9l6 6m0-6-6 6"/></svg></button><button id="restart" aria-label="最初から"><svg viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8 8 0 1 1 1 7"/></svg></button><strong><img hidden alt=""><span></span></strong></header>
<section aria-live="polite"></section><footer></footer></main>
`;
function scene(c, keyboard) {
  const ghost = c.mode === "branch",
    music = new Audio(),
    samples = Array.isArray(c.voices) ? c.voices : [],
    voice = new Audio(),
    $ = (s) => document.querySelector(s),
    box = $("section");
  document.title = c.brand ? c.brand + "｜" + c.end : c.end;
  $("main").className = ghost ? "ghost" : "rin";
  $("header span").textContent = c.brand;
  $("header span").hidden = !c.brand;
  $("header strong").hidden = !(c.brand || c.logo);
  $("footer").textContent = c.footer;
  if (c.logo) {
    $("header img").src = c.logo;
    $("header img").hidden = false;
  }
  let video;
  if (c.video) {
    video = document.createElement("video");
    $("#art").append(video);
    api.loopVideo(video, c.art, c.poster, c.animation);
  } else if (c.art)
    $("#art").style.setProperty("--image", 'url("' + c.art + '")');
  api.track(video, music, voice);
  if (c.music) music.src = c.music;
  if (!c.music && !samples.some(Boolean)) $("#sound").hidden = true;
  let disposeKeyboard, resetBranch, voiceEpoch = 0;
  let muted = false,
    begun = false,
    step = 0,
    timer;
  music.loop = true;
  music.volume = 0.34;
  function icons() {
    const off = muted || !begun;
    $("#waves").setAttribute(
      "d",
      off ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14",
    );
    $("#sound").setAttribute("aria-pressed", String(!off));
  }
  function start() {
    if (!api.interacted) return;
    api.wakeVideo();
    begun = true;
    icons();
    if (c.music && !muted && music.paused) music.play().catch(() => {});
  }
  $("#sound").onclick = () => {
    muted = begun ? !muted : false;
    music.muted = voice.muted = muted;
    start();
  };
  function wait(t, fn) {
    clearTimeout(timer);
    timer = setTimeout(fn, t);
  }
  function speak(i, fn) {
    if (!samples[i]) return wait(1350, fn);
    music.volume = 0.11;
    const epoch = ++voiceEpoch;
    function next() {
      if (epoch !== voiceEpoch) return;
      voiceEpoch++;
      voice.onended = voice.onerror = null;
      music.volume = 0.34;
      fn();
    }
    voice.onended = voice.onerror = next;
    voice.src = samples[i];
    voice.play().catch(() => {
      if (voice.onended === next) wait(1400, next);
    });
  }
  function add(tag, text, cls = "", parent = box) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    box.scrollTop = box.scrollHeight;
    return el;
  }
  function line(t, me = false) {
    return add("div", t, "line" + (me ? " me" : ""));
  }
  function btn(text, fn, parent = box) {
    const b = add("button", text, "primary", parent);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  function store() {
    if (c.preview) {
      $(".card button").textContent = "プレビュー完了";
      return;
    }
    const url =
      c.ios &&
      (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
        ? c.ios
        : c.android;
    try { if (new URL(url).protocol === "https:") api.open(url); } catch {}
  }
  function finish() {
    disposeKeyboard?.();
    box.replaceChildren();
    box.classList.remove("native-input", "waiting");
    $("#art").style.transform = "scale(1.04)";
    const card = add("div", "", "card");
    const logo = $("header img").cloneNode();
    logo.className = "brand";
    card.append(logo);
    if (c.brand) add("div", c.brand, "kicker", card);
    const heading = add("h1", c.end, "", card);
    heading.tabIndex = -1;
    if (c.summary) add("p", c.summary, "", card);
    if (c.tags) add("div", c.tags, "tags", card);
    btn(c.cta, store, card);
    btn("もう一度", restart, card).className = "replay";
    box.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }
  function restart() {
    clearTimeout(timer);
    voiceEpoch++;
    disposeKeyboard?.();
    disposeKeyboard = null;
    resetBranch?.();
    voice.onended = voice.onerror = null;
    voice.pause();
    voice.removeAttribute("src");
    voice.load();
    music.currentTime = 0;
    music.volume = 0.34;
    step = 0;
    $("#art").style.transform = "";
    init();
  }
  $("#restart").onclick = restart;
  const init = ghost ? branch() : chat();
  icons();
  init();

  function branch() {
    const rounds = [
      [
        [c.a, c.ra],
        [c.b, c.rb],
      ],
      [
        [c.a2, c.ra2],
        [c.b2, c.rb2],
      ],
    ];
    function choose() {
      add("div", c.prompt, "hint");
      rounds[step].forEach(([option, reply], i) => {
        const b = add("button", "", "option");
        add("small", i ? "B" : "A", "", b);
        add("span", option, "", b);
        b.onclick = () => {
          start();
          box.replaceChildren();
          line(option, true);
          $("#art").style.transform = "scale(1.07)";
          wait(330, () => {
            line(reply);
            speak((step ? 4 : 1) + i, () => {
              if (!step) {
                step++;
                $("#art").style.transform = "scale(1.13)";
                line(c.join);
                speak(3, choose);
              } else {
                line(c.last);
                wait(1850, finish);
              }
            });
          });
        };
      });
    }
    function init() {
      box.replaceChildren();
      const card = add("div", "", "card intro");
      add("h1", c.title, "", card);
      add("p", c.desc, "", card);
      btn(
        c.begin,
        () => {
          start();
          box.replaceChildren();
          $("#art").style.transform = "scale(1.06)";
          line(c.cry);
          let questionReady = false, voiceReady = false;
          const revealChoices = () => {
            if (questionReady && voiceReady) choose();
          };
          second = setTimeout(() => {
            line(c.ask);
            questionReady = true;
            revealChoices();
          }, 850);
          speak(0, () => {
            voiceReady = true;
            revealChoices();
          });
        },
        card,
      );
    }
    let second;
    resetBranch = () => clearTimeout(second);

    return init;
  }
  function chat() {
    let thread;
    function message(text, cls = "line") {
      const node = add("div", text, cls, thread);
      thread.scrollTop = thread.scrollHeight;
      return node;
    }
    function composer() {
      const f = add("form", ""),
        input = add("input", "", "", f),
        send = add("button", "送信", "", f);
      let composing = false;
      send.type = "submit";
      input.placeholder = c.hint;
      input.autocomplete = "off";
      input.maxLength = 90;
      input.enterKeyHint = "send";
      input.inputMode = "none";
      input.setAttribute("aria-label", "メッセージ");
      const keys = add("div", "", "keys");
      keys.setAttribute("aria-label", "日本語キーボード");
      keys.setAttribute("role", "group");
      const toggle = add("button", "端末のキーボード", "input-switch");
      toggle.type = "button";
      toggle.setAttribute("aria-pressed", "false");
      toggle.onclick = () => {
        const native = box.classList.toggle("native-input");
        keys.hidden = native;
        input.blur();
        input.inputMode = native ? "text" : "none";
        toggle.textContent = native ? "かなキーに戻る" : "端末のキーボード";
        toggle.setAttribute("aria-pressed", String(native));
        input.focus({ preventScroll: true });
      };
      box.insertBefore(toggle, f);

      function update() {
        send.disabled = composing || !input.value.trim();
      }
      input.oninput = update;
      input.addEventListener("compositionstart", () => { composing = true; update(); });
      input.addEventListener("compositionend", () => { composing = false; update(); });
      input.onkeydown = (e) => {
        if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault();
      };
      update();
      input.onfocus = start;
      input.onclick = start;
      disposeKeyboard = keyboard(input, keys, update, start);
      thread.scrollTop = thread.scrollHeight;
      f.onsubmit = (e) => {
        e.preventDefault();
        const t = input.value.trim();
        if (!t || composing || !f.isConnected) return;
        start();
        if (input.disabled) return;
        if (step++) return finish();
        input.blur();
        input.value = "";
        input.disabled = send.disabled = toggle.disabled = keys.inert = true;
        box.classList.add("waiting");
        message("あなた", "meta right");
        message(t, "line me");
        message("既読", "meta right");
        const status = message("入力中...");
        wait(1350, () => {
          status.remove();
          message(c.reply);
          box.classList.remove("waiting");
          input.disabled = toggle.disabled = keys.inert = false;
        });
      };
    }
    function init() {
      box.replaceChildren();
      box.classList.remove("waiting", "native-input");
      thread = add("div", "", "thread");
      message(c.who, "meta");
      message(c.hello);
      composer();
    }

    return init;
  }
}

export function buildScene(c) {
  return playableDocument(
    shell,
    "(" +
      scene.toString() +
      ")(" +
      JSON.stringify(c).replaceAll("<", "\\u003c") +
      "," +
      (c.mode === "rin" ? keyboard.toString() : "null") +
      ")",
  );
}
export const sceneLabels = {
  branch: {
    title: "标题",
    desc: "说明",
    begin: "开始按钮",
    cry: "开场惊呼",
    ask: "开场提问",
    prompt: "提示",
    a: "一轮 A",
    ra: "回应 A",
    b: "一轮 B",
    rb: "回应 B",
    join: "汇合",
    a2: "二轮 A",
    ra2: "回应 A",
    b2: "二轮 B",
    rb2: "回应 B",
    last: "结尾气泡",
    end: "结束标题",
    summary: "结束说明",
    tags: "标签",
    cta: "下载按钮",
  },
  rin: {
    who: "角色名",
    hello: "开场白",
    reply: "回复",
    hint: "输入提示",
    end: "结束标题",
    summary: "结束说明",
    tags: "引导",
    cta: "下载按钮",
  },
};
