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
  const rows = [
    ["あいうえお", "かきくけこ", "さしすせそ"],
    ["たちつてと", "なにぬねの", "はひふへほ"],
    ["まみむめも", "や（ゆ）よ", "らりるれろ"],
    ["小゛゜", "わをんー〜", "、。？！…"],
  ];
  const marks =
    "あぁ いぃ うぅゔ えぇ おぉ かが きぎ くぐ けげ こご さざ しじ すず せぜ そぞ ただ ちぢ つっづ てで とど はばぱ ひびぴ ふぶぷ へべぺ ほぼぽ やゃ ゆゅ よょ わゎ".split(
      " ",
    );
  function press(k) {
    start();
    let a = input.selectionStart,
      b = input.selectionEnd;
    const last = Array.from(input.value.slice(0, a)).pop() || "";
    if (k === "←" || k === "→") {
      const right = Array.from(input.value.slice(b))[0] || "";
      const pos = k === "←" ? a - last.length : b + right.length;
      input.setSelectionRange(pos, pos);
    } else {
      if (k === "⌫") {
        if (a === b) a -= last.length;
        k = "";
      }
      if (k === "小゛゜") {
        const group = marks.find((s) => last && s.includes(last));
        if (!group) return;
        k = group[(group.indexOf(last) + 1) % group.length];
        a--;
      }
      if (k === "スペース") k = " ";
      if (input.value.length - b + a + k.length <= input.maxLength)
        input.setRangeText(k, a, b, "end");
    }
    input.focus({ preventScroll: true });
    update();
  }
  function render() {
    keys.replaceChildren();
    function key(row, label, fn, cls = "") {
      const el = add("button", label, cls, row);
      el.type = "button";
      el.onmousedown = (e) => e.preventDefault();
      el.onclick = fn;
      return el;
    }
    function flick(row, chars) {
      const el = key(
        row,
        chars[0],
        (e) => {
          if (!e.detail) press(chars[0]);
        },
        "kana",
      );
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
        if (!origin) return;
        const i = index(e);
        Array.from(tip.children).forEach((node, j) =>
          node.classList.toggle("hit", i === j),
        );
      }
      function clear() {
        origin = null;
        tip?.remove();
      }
      el.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        origin = { x: e.clientX, y: e.clientY };
        const r = el.getBoundingClientRect();
        tip = add("div", "", "flick", document.body);
        tip.style.left =
          Math.max(54, Math.min(innerWidth - 54, r.left + r.width / 2)) + "px";
        tip.style.top =
          Math.max(54, Math.min(innerHeight - 54, r.top + r.height / 2)) + "px";
        for (const c of chars) add("span", c, "", tip);
        move(e);
      };
      el.onpointermove = move;
      el.onpointerup = (e) => {
        if (origin) {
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
        () => {
          mode = next;
          render();
        },
        "wide",
      );
    if (mode === 0) {
      rows.forEach((chars, i) => {
        const row = add("div", "", "jp-row", keys);
        if (i === 0) toggle(row, "ABC", 1);
        if (i === 1) toggle(row, "123", 2);
        if (i === 2) key(row, "←", () => press("←"), "wide");
        if (i === 3) key(row, "→", () => press("→"), "wide");
        for (const c of chars)
          c === "小゛゜" ? key(row, c, () => press(c), "kana") : flick(row, c);
        const k = ["⌫", "スペース", "？", "！"][i];
        key(row, k, () => press(k), "wide");
      });
    } else {
      for (const str of mode === 1
        ? ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
        : ["1234567890", "@#%&*+-=", "「」〜…、。"]) {
        const row = add("div", "", "", keys);
        for (const k of str) key(row, k, () => press(k));
      }
      const row = add("div", "", "", keys);
      toggle(row, "あ", 0);
      toggle(row, mode === 1 ? "123" : "ABC", mode === 1 ? 2 : 1);
      for (const k of ["スペース", "？", "！", "⌫"])
        key(row, k, () => press(k), "wide");
    }
  }
  render();
}
const shell = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><title></title>
<style>
*{box-sizing:border-box}body{margin:0;background:#110e15;color:#fff;font:16px/1.55 -apple-system,"Hiragino Sans","Yu Gothic",sans-serif;display:grid;place-items:center;height:100vh;height:100dvh}main{position:relative;isolation:isolate;width:min(100%,56.25vh);height:100%;overflow:hidden;background:#17141a;--color:#754bfa;--light:#d1beff;--grad:linear-gradient(115deg,#8557ff,#5031df);container-type:inline-size}
main.rin{--light:#ffd9aa;--color:#c56549;--grad:linear-gradient(110deg,#d97451,#ab493e)}

#art.portrait-motion{animation:portrait-breath 4.8s ease-in-out infinite;transform-origin:center 52%}
@keyframes portrait-breath{0%,100%{scale:1.005}50%{translate:var(--drift) calc(var(--drift) * -.75);scale:var(--breath)}}
html[data-playable-inactive] #art.portrait-motion{animation-play-state:paused}
.mouth-patch,.mouth-guide{position:absolute;pointer-events:none}
.mouth-patch{mask-image:radial-gradient(ellipse at center,#000 46%,transparent 74%)}
.mouth-guide{border:1px dashed #fff;border-radius:45%;box-shadow:0 0 0 1px #0009}
#art{position:absolute;inset:0;z-index:-2;background:center 25%/cover no-repeat var(--image);transition:transform .9s}
main:before{content:"";position:absolute;inset:0;background:linear-gradient(#0d061655,transparent 20%,transparent 38%,#100c1c66 57%,#100b19ef 98%);z-index:-1}
header{display:flex;align-items:center;gap:8px;padding:max(16px,env(safe-area-inset-top)) 5% 0;text-shadow:0 1px 8px #1007}header strong{margin-left:auto;letter-spacing:-1px;font:900 26px/1 Arial;letter-spacing:-1px}.rin strong{font-size:21px}
button,input{font:inherit;color:inherit;border:none}button{cursor:pointer;touch-action:manipulation;font-weight:650;background:transparent;transition:transform .15s}button:active{transform:scale(.97)}button:focus-visible{outline:2px solid white;outline-offset:2px}header button{width:38px;height:38px;display:grid;place-items:center;border-radius:100%;background:#130f1c93;border:1px solid #fff4}svg{width:20px;height:20px;stroke:white;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round}
section{position:absolute;bottom:max(7%,calc(env(safe-area-inset-bottom) + 17px));width:90%;left:5%;max-height:80%;overflow:auto;scrollbar-width:none;font-size:clamp(14px,4cqw,18px)}
.card{border:1px solid #ffffff29;background:linear-gradient(135deg,#282434f5,#15121df5);border-radius:22px;padding:6% 5%;text-align:center;box-shadow:0 12px 32px #08051140}.intro{margin:0 3% 15%}.kicker{font-size:.72em;color:var(--light);font-weight:700;letter-spacing:.13em}h1{font-size:1.43em;line-height:1.4;margin:9px 0;text-wrap:balance}p{margin:8px 0 18px;font-size:.88em;color:#f4edf5df;text-wrap:pretty}
.primary,.option{width:100%;padding:13px 5px;border-radius:14px;background:var(--grad);box-shadow:inset 0 1px #fff4,0 3px #16083355;font-size:.98em}
.option{margin-top:9px;text-align:left;background:#fcfaff;color:#271d39;display:flex;align-items:center;gap:12px;padding:11px 12px}.option small{background:#ede7ff;color:#653ce5;font-weight:bold;border-radius:10px;padding:4px 10px}.option:after{content:"›";margin-left:auto;color:#8f81ae;font-size:22px}
.line{background:#191621ed;padding:12px 16px;border-radius:17px 17px 17px 4px;width:fit-content;max-width:92%;margin-top:7px;overflow-wrap:anywhere;white-space:pre-line;border:1px solid #fff2;box-shadow:0 3px 14px #0e061b25}.me{margin-left:auto;background:var(--grad);border-radius:17px 17px 4px 17px}.meta{font-size:.74em;text-shadow:0 1px 4px #000;margin:5px}.right{text-align:right}.hint{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:20px;font-size:.82em;font-weight:bold}.hint:before,.hint:after{content:"";height:1px;background:#fff5;flex:1}
form{display:flex;gap:6px;background:#fffcf8;border-radius:26px;margin-top:18px;padding:5px}input{background:none;min-width:0;flex:1;outline:none;color:#261927;padding:6px 10px;font-size:16px}form button{background:var(--grad);color:white;font-size:14px;border-radius:24px;padding:9px 16px}form button:disabled{opacity:.55}
footer{position:absolute;bottom:max(1.3%,env(safe-area-inset-bottom));text-align:center;width:100%;font-size:clamp(8px,2.5cqw,11px);color:#ffffffac}.tags{font-size:.78em;margin:10px 0 18px;color:var(--light)}.line,.card,.option,form,.hint{animation:rise .28s ease-out both}@keyframes rise{from{opacity:0;translate:0 9px}}
@media(max-height:520px){main{width:min(100%,460px)}#art{background-position:50% 30%}section{bottom:3%;max-height:76%}.intro{margin:0}.card{padding:10px}.line,.option{padding:6px 11px}footer{display:none}form,.hint{margin-top:6px}header{padding-top:6px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
header strong{display:flex;align-items:center;gap:7px;font-size:21px;letter-spacing:-.6px}header img{width:35px;border-radius:10px}.brand{display:block;width:58px;margin:0 auto 8px;border-radius:16px} .card .primary{background:linear-gradient(110deg,#8961eb,#643ad7)}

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
<main class=""><div id="art"></div><header><button id="sound" aria-label="音声を切り替える"><svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z"/><path id="waves" d="M16 9l6 6m0-6-6 6"/></svg></button><button id="restart" aria-label="最初から"><svg viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8 8 0 1 1 1 7"/></svg></button><strong><img hidden alt=""><span></span></strong></header>
<section aria-live="polite"></section><footer></footer></main>
`;
function portraitMotion(c, art, voice) {
  const m = c.motion;
  if (!(m?.strength || m?.mouth) || !c.art || c.video || c.animation) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (m.strength) art.classList.add("portrait-motion");
  art.style.setProperty("--drift", (m.strength * .5) + "%");
  art.style.setProperty("--breath", 1 + m.strength * .016);
  if (!m.mouth || !c.voices.some(Boolean)) return;

  const img = new Image();
  const patch = document.createElement("canvas");
  patch.className = "mouth-patch";
  patch.hidden = true;
  patch.setAttribute("aria-hidden", "true");
  art.append(patch);
  const ctx = patch.getContext("2d");
  let sx, sy, sw, sh, frame, guide, renderingSrc;
  const envelopes = new Map();

  function layout() {
    if (!img.naturalWidth) return;
    const x = img.naturalWidth * m.x / 100, y = img.naturalHeight * m.y / 100;
    const halfW = Math.min(img.naturalWidth * m.width / 200, x, img.naturalWidth - x);
    const halfH = Math.min(halfW * .43, y, img.naturalHeight - y);
    sx = x - halfW;
    sy = y - halfH;
    sw = halfW * 2;
    sh = halfH * 2;
    if (sw < 1 || sh < 1) return;
    const width = art.clientWidth, height = art.clientHeight;
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const [ax, ay] = getComputedStyle(art).backgroundPosition.split(" ").map(parseFloat);
    const left = (width - img.naturalWidth * scale) * ax / 100 + sx * scale;
    const top = (height - img.naturalHeight * scale) * ay / 100 + sy * scale;
    for (const node of [patch, guide]) {
      if (!node) continue;
      Object.assign(node.style, { left: left + "px", top: top + "px", width: sw * scale + "px", height: sh * scale + "px" });
    }
    patch.width = Math.min(192, Math.max(32, Math.round(sw)));
    patch.height = Math.max(16, Math.round(sh * patch.width / sw));
  }
  img.onload = () => {
    if (c.preview) {
      guide = document.createElement("div");
      guide.className = "mouth-guide";
      guide.setAttribute("aria-hidden", "true");
      art.append(guide);
      api.setTimeout(() => { guide?.remove(); guide = null; }, 3000);
    }
    layout();
    if (window.ResizeObserver) new ResizeObserver(layout).observe(art);
    else addEventListener("resize", layout);
  };
  img.src = c.art;

  // Decode only the current voice clip, locally. Capture envelope once; do not
  // route live playback through a Web Audio output (which can be blocked on mobile).
  function loadEnvelope(src) {
    if (!envelopes.has(src)) {
      const promise = (async () => {
        if (!/^(blob:|data:audio\/)/i.test(src)) return null;
        const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!Offline) return null;
        const buf = await new Offline(1, 1, 8000).decodeAudioData(await (await fetch(src)).arrayBuffer());
        const stride = Math.max(1, Math.round(buf.sampleRate / 40));
        const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
        const powers = new Float32Array(Math.ceil(channels[0].length / stride));
        let peak = 0;
        for (let block = 0; block < powers.length; block++) {
          const start = block * stride, end = Math.min(start + stride, channels[0].length);
          let sum = 0;
          for (let i = start; i < end; i++) {
            for (const channel of channels) sum += channel[i] * channel[i];
          }
          powers[block] = Math.sqrt(sum / ((end - start) * channels.length));
          peak = Math.max(peak, powers[block]);
        }
        const gate = Math.max(.006, peak * .13);
        return Float32Array.from(powers, (rms) => Math.max(0, Math.min(1, (rms - gate) / Math.max(.016, peak * .66))));
      })().catch(() => null);
      envelopes.set(src, promise);
    }
    return envelopes.get(src);
  }
  function reset() {
    renderingSrc = "";
    cancelAnimationFrame(frame);
    patch.hidden = true;
  }
  function paint(level) {
    if (!level || !sw || !sh) { patch.hidden = true; return; }
    const w = patch.width, h = patch.height;
    const jaw = level * h * .11 * m.mouth;
    const seam = h * .5;
    // Feather the deformation toward both corners, preserving the face outside
    // the manually placed mouth patch even on illustrated portraits.
    ctx.clearRect(0, 0, w, h);
    for (let col = 0; col < w; col++) {
      const gap = jaw * Math.pow(Math.sin(Math.PI * col / w), 1.8);
      const sourceX = sx + sw * col / w;
      ctx.drawImage(img, sourceX, sy, sw / w, sh / 2, col, 0, 1, seam);
      ctx.drawImage(img, sourceX, sy + sh / 2, sw / w, sh / 2, col, seam + gap, 1, h - seam - gap);
      if (gap > .12) {
        ctx.fillStyle = "#301920";
        ctx.fillRect(col, seam, 1, gap);
      }
    }
    patch.hidden = false;
  }
  async function follow() {
    const src = voice.currentSrc || voice.src;
    if (!src || renderingSrc === src || reduced.matches) return;
    reset();
    renderingSrc = src;
    const envelope = await loadEnvelope(src);
    if (!envelope || renderingSrc !== src) return;
    let last = -1, mark = -1;
    function draw() {
      if (voice.paused || voice.ended || reduced.matches || document.hidden) { reset(); return; }
      const i = voice.currentTime * 40, low = Math.floor(i), blend = i - low;
      const level = envelope[low] * (1 - blend) + (envelope[low + 1] || 0) * blend;
      const step = Math.round((level || 0) * 10) / 10;
      const now = Math.floor(i);
      if (now !== mark) {
        mark = now;
        if (step !== last || (patch.hidden && step)) { last = step; paint(step); }
      }
      frame = requestAnimationFrame(draw);
    }
    draw();
  }
  for (const event of ["playing", "seeked"]) voice.addEventListener(event, follow);
  for (const event of ["pause", "ended", "emptied", "error"]) voice.addEventListener(event, reset);
  reduced.addEventListener?.("change", () => reduced.matches ? reset() : !voice.paused && follow());
}

function scene(c, keyboard, portraitMotion) {
  const ghost = c.mode === "branch",
    music = new Audio(),
    samples = c.voices,
    voice = new Audio(),
    $ = (s) => document.querySelector(s),
    box = $("section");
  document.title = c.brand + "｜" + c.end;
  $("main").className = ghost ? "ghost" : "rin";
  $("header span").textContent = c.brand;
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
  portraitMotion?.(c, $("#art"), voice);
  if (c.music) music.src = c.music;
  if (!c.music && !samples.some(Boolean)) $("#sound").hidden = true;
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
    let done = false;
    function next() {
      if (done) return;
      done = true;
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
    api.open(url);
  }
  function finish() {
    box.replaceChildren();
    $("#art").style.transform = "scale(1.04)";
    const card = add("div", "", "card");
    const logo = $("header img").cloneNode();
    logo.className = "brand";
    card.append(logo);
    add("div", c.brand, "kicker", card);
    add("h1", c.end, "", card);
    add("p", c.summary, "", card);
    add("div", c.tags, "tags", card);
    btn(c.cta, store, card);
  }
  $("#restart").onclick = () => {
    clearTimeout(timer);
    voice.onended = voice.onerror = null;
    voice.pause();
    voice.removeAttribute("src");
    music.currentTime = 0;
    music.volume = 0.34;
    step = 0;
    $("#art").style.transform = "";
    init();
  };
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
          speak(0, choose);
          setTimeoutSafe();
        },
        card,
      );
    }
    let second;
    function setTimeoutSafe() {
      const first = box.firstChild;
      clearTimeout(second);
      second = setTimeout(() => {
        if (first.isConnected) line(c.ask);
      }, 850);
    }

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
      input.placeholder = c.hint;
      input.autocomplete = "off";
      input.maxLength = 90;
      input.enterKeyHint = "send";
      input.inputMode = "none";
      input.setAttribute("aria-label", "メッセージ");
      const keys = add("div", "", "keys");
      keys.setAttribute("aria-label", "日本語キーボード");

      function update() {
        send.disabled = !input.value.trim();
      }
      input.oninput = update;
      update();
      input.onfocus = start;
      input.onclick = start;
      keyboard(input, keys, update, start);
      thread.scrollTop = thread.scrollHeight;
      f.onsubmit = (e) => {
        e.preventDefault();
        const t = input.value.trim();
        if (!t || !f.isConnected) return;
        start();
        if (input.disabled) return;
        if (step++) return finish();
        input.blur();
        input.value = "";
        input.disabled = send.disabled = keys.inert = true;
        box.classList.add("waiting");
        message("あなた", "meta right");
        message(t, "line me");
        message("既読", "meta right");
        const status = message("入力中...");
        wait(1350, () => {
          status.remove();
          message(c.reply);
          box.classList.remove("waiting");
          input.disabled = keys.inert = false;
        });
      };
    }
    function init() {
      box.replaceChildren();
      box.classList.remove("waiting");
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
      (c.mode === "rin" ? keyboard.toString() : "null") + "," +
      (c.motion?.strength || c.motion?.mouth ? portraitMotion.toString() : "null") +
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
