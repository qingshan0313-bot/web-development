import { chimiTemplates, buildChimi, chimiAssets } from "./playable-chimi.js";
import { showMediaURL } from "./media-slot.js";
import { PLAYABLE_MAX_EXPORT_BYTES, estimatePlayableExport, inferPlayableMime,
  inspectPlayableAsset, lintPlayableDocument, playableBudgetMessage, playableFilename,
  readPlayableAssets, triggerPlayableDownload, validatePlayableDestinations,
} from "./playable-export-checks.js";
import { decoratePlayableEditor } from "./playable-editor.js";
import { createPlayableDrafts } from "./playable-drafts.js";
import { playableTemplates, buildPlayableTemplate } from "./playable-templates.js";
import { playableDocument } from "./playable-runtime.js";
import {
  buildScene,
  sceneLabels,
  keyboard,
  keyboardCss,
} from "./playable-scene.js";
const markup = `
<style>
*{box-sizing:border-box}body{margin:0;background:#11111c;color:white;font:16px system-ui}video{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}#sound{position:absolute;right:14px;top:16px;background:#161628aa;font-size:14px;padding:10px}button,input{font:inherit;border:0;border-radius:22px;padding:12px 18px}button{background:#7455ed;color:white;font-weight:bold;cursor:pointer}#panel{position:absolute;bottom:max(10%,env(safe-area-inset-bottom));left:6%;width:88%;display:grid;gap:10px;overflow-wrap:anywhere}#messages{display:grid;gap:8px;max-height:52vh;overflow:auto}#go{width:100%;box-shadow:0 5px 15px #120e3533}form{display:flex;gap:6px}input{min-width:0;flex:1}p{margin:0;padding:11px 15px;background:#171729df;border-radius:16px;width:fit-content;max-width:90%}.me{margin-left:auto;background:#6045cb}#empty{position:absolute;top:39%;width:100%;text-align:center;color:#c5c3e0;line-height:2}b{font-size:40px;color:#ac9dff}[hidden]{display:none!important}
#classic-replay{position:absolute;right:14px;top:max(60px,calc(env(safe-area-inset-top) + 49px));background:#161628cc;min-width:44px;min-height:44px;padding:8px}#sound{top:max(13px,env(safe-area-inset-top));min-height:44px}#ad-brand-overlay{position:absolute;top:max(14px,env(safe-area-inset-top));left:5%;right:72px;display:flex;align-items:center;gap:8px;pointer-events:none;font-weight:750;text-shadow:0 1px 8px #000}#ad-brand-overlay img{width:34px;height:34px;object-fit:contain;border-radius:8px}#ad-brand-overlay span{overflow-wrap:anywhere;line-height:1.15}
</style>
<video playsinline muted></video><button id="sound" type="button" hidden>🔇</button><button id="classic-replay" type="button" hidden aria-label="重玩">↻</button><div id="empty" role="status"><b aria-hidden="true">▷</b><br>添加主视频后可试玩</div><header id="ad-brand-overlay" hidden><img hidden alt=""><span hidden></span></header>
<div id="panel"><div id="messages" role="log" aria-live="polite"></div><form hidden><input aria-label="回复角色" maxlength="80" required autocomplete="off"><button aria-label="发送">➤</button></form><button id="go" type="button" hidden></button></div>
`;
function play(c, keyboard) {
  const q = (s) => document.querySelector(s),
    v = q("video"),
    go = q("#go"),
    form = q("form"),
    entry = q("input"),
    sound = q("#sound"),
    empty = q("#empty");
  const brand = q("#ad-brand-overlay");
  brand.hidden = !(c.brand || c.logo);
  if (c.brand) { q("#ad-brand-overlay span").textContent = c.brand; q("#ad-brand-overlay span").hidden = false; }
  if (c.logo) { q("#ad-brand-overlay img").src = c.logo; q("#ad-brand-overlay img").hidden = false; }
  const messages = q("#messages"), replay = q("#classic-replay");
  const defaultTitle = c.who || c.brand || "互动试玩";
  document.title = defaultTitle;
  if (!c.a) return;
  let generation = 0, response, keys;
  api.track(v);
  empty.hidden = true;
  sound.hidden = false;
  function updateSound() {
    sound.textContent = v.muted ? "🔇" : "🔊";
    sound.setAttribute("aria-label", v.muted ? "打开声音" : "关闭声音");
    sound.setAttribute("aria-pressed", String(!v.muted));
  }
  updateSound();
  sound.onclick = () => {
    v.muted = !v.muted;
    updateSound();
  };
  function button(label, fn, focus = false) {
    go.hidden = false;
    go.textContent = label;
    go.onclick = fn;
    if (focus) go.focus({ preventScroll: true });
  }
  function download(focus = false) {
    replay.hidden = false;
    button(c.cta, () => {
      if (c.preview) {
        go.textContent = "预览结束 · 已模拟跳转";
        return;
      }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const url = ios && c.ios ? c.ios : c.android;
      if (url) api.open(url);
    }, focus);
  }
  function mediaError() {
    empty.hidden = false;
    empty.textContent = "视频无法播放。请检查 MP4 编码，或重试。";
    button("重试播放", () => reset(true));
  }
  v.onerror = mediaError;
  function start(activeGeneration) {
    v.play().catch((e) => {
      if (activeGeneration !== generation || e.name === "AbortError") return;
      if (e.name === "NotAllowedError")
        button("播放视频", () => {
          go.hidden = true;
          start(activeGeneration);
        });
      else mediaError();
    });
  }
  function load(src, activeGeneration) {
    empty.hidden = true;
    go.hidden = true;
    v.src = src;
    start(activeGeneration);
  }
  function msg(text, me = false) {
    const p = document.createElement("p");
    p.textContent = text;
    if (me) p.className = "me";
    messages.append(p);
    messages.scrollTop = messages.scrollHeight;
    return p;
  }
  function reset(focus = false) {
    const activeGeneration = ++generation;
    if (response) clearTimeout(response);
    response = null;
    replay.hidden = true;
    empty.hidden = true;
    messages.replaceChildren();
    keys?.remove();
    entry.value = "";
    form.hidden = !c.chat;
    v.loop = Boolean(c.chat);
    v.onended = null;
    if (c.chat) {
      msg(c.who + " · " + c.hello);
      entry.placeholder = c.hint;
      if (keyboard) {
        keys = document.createElement("div");
        keys.className = "keys";
        entry.inputMode = "none";
        form.after(keys);
        keyboard(entry, keys, () => {}, () => {});
      }
      if (focus) entry.focus({ preventScroll: true });
    } else if (c.b) {
      v.onended = () => {
        if (activeGeneration !== generation) return;
        button(c.choice, () => {
          v.onended = () => {
            if (activeGeneration === generation) download();
          };
          load(c.b, activeGeneration);
        });
      };
    }
    load(c.a, activeGeneration);
  }
  replay.onclick = () => reset(true);
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = entry.value.trim();
    if (!value || form.hidden) return;
    keys?.remove();
    entry.blur();
    form.hidden = true;
    msg(value, true);
    const wait = msg("…");
    const activeGeneration = generation;
    response = setTimeout(() => {
      if (activeGeneration !== generation) return;
      wait.textContent = c.reply;
      messages.scrollTop = messages.scrollHeight;
      download(true);
    }, 900);
  };
  reset();
}
function build(c) {
  const html =
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    markup +
    (c.chat && c.kana
      ? "<style>" +
        keyboardCss +
        "#panel{bottom:4%;max-height:84%;overflow:auto}#messages{overflow:auto;max-height:35vh}</style>"
      : "");
  return playableDocument(
    html,
    "(" +
      play.toString() +
      ")(" +
      JSON.stringify(c).replaceAll("<", "\\u003c") +
      "," +
      (c.chat && c.kana ? keyboard.toString() : "null") +
      ")",
  );
}
export function setupPlayable({
  mountTool,
  field,
  input,
  select,
  upload,
  exportButton,
  registerUndo,
  settingsControls,
  recordEdit,
  cleanups,
}) {
  const $ = (key) => document.getElementById("ad-" + key);
  const fields = [
    ["choice", "剧情回复", "もう少しいる"],
    ["who", "角色名", "ユナ"],
    ["hello", "开场白", "あ、やっと来た！会いたかったよ。"],
    ["reply", "固定回复", "ほんと？もっと話そうよ！"],
    ["hint", "输入提示", "メッセージを入力"],
    ["cta", "下载按钮", "無料ダウンロード"],
    ["ios", "iOS 专用链接（选填）", ""],
    ["android", "默认下载链接（HTTPS）", ""],
  ];
  const controls = fields.map(([key, title, value]) =>
    field(
      title,
      input(
        "ad-" + key,
        value,
        "text",
        key === "ios" || key === "android" ? 'maxlength="2048" inputmode="url" placeholder="https://"' : 'maxlength="140"',
      ),
    ),
  );
  const frameTools = id =>
    `<button type="button" class="button secondary mini ad-frame-tools" data-frame-slot="${id}">转 9:16 · 画面生视频</button>`;
  const fileBox = (id, title) =>
    '<div class="ad-picker">' + upload("ad-" + id, title, "竖屏 MP4 · 建议 720p", "video/mp4", false, true, "portrait")
      + '<button type="button" hidden id="ad-' + id + '-remove" aria-label="移除' + title + '">×</button></div>' + frameTools(id);
  const presets = {
    branch: [
      "秘密の約束",
      "二人だけの物語。",
      "タップして返信する",
      "ねえ。",
      "今、話せる？",
      "あなたの返信は？",
      "もちろん。",
      "よかった。",
      "どうしたの？",
      "聞いてほしい。",
      "また会える？",
      "明日ね。",
      "待ってる。",
      "今から？",
      "迎えに行くよ。",
      "続きを話そう？",
      "秘密の約束",
      "もっと話そう。",
      "#約束",
      "無料ダウンロード",
    ],
    rin: [
      "ユナ",
      "やっと来たね。",
      "今、話せる？",
      "メッセージを入力...",
      "二人だけの時間",
      "もっと話そう。",
      "タップして続ける ↓",
      "無料ダウンロード",
    ],
  };
  const media = { art: "角色背景", logo: "Logo", music: "背景音乐" };
  const voices = [
    "开场",
    "第一轮 A",
    "第一轮 B",
    "汇合",
    "第二轮 A",
    "第二轮 B",
  ];
  const catalog = { ...playableTemplates, ...chimiTemplates };
  const newModes = Object.keys(catalog);
  const modes = ["rin", "branch", ...newModes];
  const template = m => Object.hasOwn(catalog, m) ? catalog[m] : null;
  const render = c => chimiTemplates[c.mode] ? buildChimi(c) : template(c.mode) ? buildPlayableTemplate(c) : buildScene(c);
  const quizMedia = Object.fromEntries(
    [["face","角色卡",4],["portrait","匹配结果图",4],["avatar","消息头像",4],["body","体型图",3]]
      .flatMap(([key,title,count])=>Array.from({length:count},(_,i)=>[key+i,title+" "+(i+1)]))
  );
  const names = (m) => {
    const common = Object.keys(media);
    if (m === "chimi-02") return [...common, "poster"];
    if (m === "chimi-05") return [...common, ...Object.keys(quizMedia)];
    if (m === "branch") return [...common, ...voices.map((_,i)=>"v"+i)];
    return common;
  };
  const extraImage = k => k === "poster" || Object.hasOwn(quizMedia,k);
  const label = k => k === "poster" ? "视频封面与头像" : quizMedia[k] || media[k] || voices[Number(k.slice(1))];
  const accept = (k) =>
    k === "art"
      ? "image/jpeg,image/png,image/webp,video/mp4"
      : k === "logo" || extraImage(k)
        ? "image/jpeg,image/png,image/webp"
        : "audio/*";
  const local = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("local-media");
  const sceneFields = (m) => template(m) ? Object.fromEntries(templateFields(m).map(([key, label]) => [key, label])) : ({
    ...sceneLabels[m],
    brand: "品牌名",
    footer: "底部说明",
    ios: "iOS 专用链接（选填）",
    android: "默认下载链接（HTTPS）",
  });
  const prefix = (m, k) => m + "-" + k;


  function brandPanel(m, name = "") {
    const brandingId = prefix(m, "brand"), logoId = prefix(m, "logo");
    return '<details open id="ad-' + m + '-branding"><summary>品牌与 Logo</summary>'
      + field("品牌名（可留空）", input("ad-" + brandingId, name, "text", 'maxlength="120" placeholder="不显示品牌名"'))
      + '<div class="ad-picker">' + upload("ad-" + logoId, "Logo", "PNG / WebP / JPG", accept("logo"), false, true, "logo")
      + '<button type="button" hidden id="ad-' + logoId + '-remove" aria-label="移除 Logo">×</button></div></details>';
  }
  function templateFields(m) {
    if (chimiTemplates[m]) return [...Object.values(template(m).groups).flat(),
      ["brand","品牌名","Chimi World"], ["ios","iOS 专用链接（选填）",""], ["android","默认下载链接（HTTPS）",""]];
    return [...template(m).fields,
      ["end", "结尾标题", "故事才刚刚开始"],
      ["cta", "下载按钮", "继续故事"],
      ["replay", "重玩按钮", "重玩"],
      ["brand", "品牌名", "互动故事"],
      ["soundOn", "播放配乐按钮", "播放配乐"],
      ["soundOff", "关闭配乐按钮", "关闭配乐"],
      ["footer", "底部说明（选填）", ""],
      ["ios", "iOS 专用链接（选填）", ""],
      ["android", "默认下载链接（HTTPS）", ""],
    ];
  }
  function templatePanel(m) {
    const preset = chimiTemplates[m];
    const templateKeys = templateFields(m);
    const options = {
      pace: [["1","标准"],["0.65","快速"],["1.5","舒缓"]],
      theme: [["original","模板原色"],["rose","玫红"],["violet","紫罗兰"],["blue","海蓝"]],
      volume: [["0.6","60%"],["0.25","25%"],["1","100%"]],
    };
    const headerAt = templateKeys.findIndex(([key]) => key === "brand");
    const cards = templateKeys.map(([key, label, value]) =>
      field(label, options[key] ? select("ad-" + prefix(m,key),options[key],value) :
        preset && (value.length > 72 || key.startsWith("desc")) ?
          '<textarea rows="4" maxlength="400" id="ad-' + prefix(m,key) + '">' + value.replaceAll("&","&amp;").replaceAll("<","&lt;") + '</textarea>' :
        input("ad-" + prefix(m, key), value, "text",
        key === "ios" || key === "android" ? 'placeholder="https://" maxlength="2048"' : 'maxlength="140"'))
    );
    const assets = names(m).filter(k => k !== "logo").map(k => {
      const id = prefix(m, k);
      return '<div class="ad-picker">' + upload("ad-" + id, label(k), k === "art" ? "图片 / MP4 · 可选" : "可选", accept(k), false, true, k.startsWith("face") ? "card" : k.startsWith("avatar") ? "square" : "portrait")
        + '<button type="button" hidden id="ad-' + id + '-remove" aria-label="移除' + label(k) + '">×</button></div>'
        + (k === "art" ? frameTools(id) : "");
    });
    if (preset) {
      const mediaGroups = preset.variant === 5
        ? assets.slice(0,2).join("") + ["角色卡","匹配结果图","消息头像","体型图"].map((title,i)=>
            "<details><summary>"+title+"</summary>"+assets.slice(2+i*4,6+i*4).join("")+"</details>"
          ).join("")
        : assets.join("");
      let offset=0;
      const sections=Object.entries(preset.groups).map(([title,group],i)=>{
        const controls=cards.slice(offset,offset+group.length);
        offset+=group.length;
        const first=group[0][0];
        const jump=first==="character" ? (preset.variant<3?"reply":preset.variant===5?"match":"") : first;
        const action=jump==="reply"?"预览回复":jump==="match"?"预览匹配":jump==="end"?"预览尾卡":
          jump.startsWith("choice")?"预览此结局":jump.startsWith("q")?"从本题预览":"";
        const tools='<div class="ad-group-tools">'+(action?'<button type="button" class="button mini secondary" data-chimi-jump="'+jump+'">'+action+'</button>':'')
          +'<button type="button" class="button mini secondary" data-chimi-reset="'+i+'">恢复本组默认值</button></div>';
        return '<details'+(i===0?' open':'')+'><summary>'+title+'</summary>'+tools+controls.join("")+'</details>';
      });
      return '<div hidden id="ad-'+m+'">'
        + '<details><summary>角色素材与配乐 · 可选</summary>'
        + '<button type="button" class="button secondary mini">从原版 HTML 替换素材</button><input type="file" hidden accept=".html" data-chimi="'+m+'">'
        + '<p class="ad-help" role="status">仅提取对应编号的 AppLovin 文件中的素材，保留文案与链接。</p>'
        + mediaGroups+'</details>'+sections[0]+brandPanel(m,"Chimi World").replace("<details open","<details")
        + sections.slice(1).join("")+cards.slice(-2).join("")+'</div>';
    }
    const storyCount = template(m).fields.length;
    return '<div hidden id="ad-' + m + '"><p class="ad-help">' + template(m).hint + '</p>'
      + brandPanel(m, "互动故事")
      + '<details><summary>角色素材 · 可选</summary>' + assets.join("") + '</details>'
      + '<details open><summary>剧情与选择</summary>' + cards.slice(0, storyCount).join("") + '</details>'
      + '<details><summary>结尾与按钮</summary>' + cards.slice(storyCount, -2).filter((_, i) => i + storyCount !== headerAt).join("") + '</details>'
      + cards.slice(-2).join("") + '</div>';
  }
  function panel(m) {
    if (template(m)) return templatePanel(m);
    const entries = Object.entries(sceneFields(m));
    const text = entries.map(([k, title], i) =>
      field(
        title,
        input(
          "ad-" + prefix(m, k),
          presets[m][i] ??
                (k === "brand"
                  ? "AI Chat"
                  : k === "footer"
                    ? "このコンテンツは生成AIを活用して作成されています"
                    : ""),
          "text",
          k === "ios" || k === "android"
            ? 'maxlength="2048" inputmode="url" placeholder="https://"'
            : 'maxlength="120"',
        ),
      ),
    );
    const picker = (k) =>
      `<div class="ad-picker">${upload("ad-" + prefix(m, k), label(k), k === "art" ? "JPG / PNG / WebP / MP4" : k === "logo" ? "PNG / WebP / JPG" : "MP3 / M4A", accept(k), false, true, k === "logo" ? "logo" : "portrait")}<button type="button" hidden id="ad-${prefix(m, k)}-remove" aria-label="移除${label(k)}">×</button></div>` + (k === "art" ? frameTools(prefix(m, k)) : "");
    return `<div hidden id="ad-${m}"><p class="ad-help">${m === "rin" ? "两次自由输入 · 点按或滑动日文假名键" : "两轮 A/B 选择 · 四条路径汇合"}。</p>${brandPanel(m, "AI Chat") + names(m).slice(0, 3).filter(k => k !== "logo").map(picker).join("")}${m === "branch" ? "<details><summary>角色配音 · 6 段</summary>" + names(m).slice(3).map(picker).join("") + "</details>" : ""}
 <details open><summary>互动文案</summary>${text.slice(0, -8).join("")}</details>
 <details><summary>结束页</summary>${text.slice(-8, -2).filter((_, i) => entries.at(i - 8)[0] !== "brand").join("")}</details>${text.slice(-2).join("")}</div>`;
  }
  mountTool(
    "playable",
    field(
      "试玩模板",
      select(
        "ad-mode",
        [
          ["rin", "日文聊天 · 双轮假名输入"],
          ["branch", "日文剧情 · 双轮选择"],
          ["story", "剧情互动 · 两段视频"],
          ["chat", "模拟聊天 · 单段循环"],
          ...newModes.map(m => [m, template(m).label]),
        ],
        "rin",
      ),
    ) +
      '<p class="ad-help">14 个内置模板 · 搜索 Chimi 可查看 5 套英文试玩；导出前请填写自己的商店链接。</p>' +
      modes.map(panel).join("") +
      '<div id="ad-classic">' + brandPanel("story") + brandPanel("chat") +
      `<div id="ad-story">${fileBox("a", "主视频")}${fileBox("b", "后续视频")}${controls[0]}</div><div id="ad-chat" hidden>${fileBox("chat-a", "循环背景视频")}${field(
        "键盘",
        select(
          "ad-keyboard",
          [
            ["kana", "日文假名 · 滑动输入"],
            ["system", "系统键盘"],
          ],
          "kana",
        ),
      )}${controls.slice(1, 5).join("")}</div>` +
      controls.slice(5).join("") +
      "</div>" +
      '<details id="ad-project"><summary>本机草稿与工程</summary><p class="ad-help">当前浏览器自动保存编辑内容和可用素材。工程 JSON 只含文案与设置，换电脑后需重新添加图片、视频和音频。</p><div class="ad-draft-actions"><button type="button" class="button secondary mini" id="ad-project-save">保存工程 JSON</button><button type="button" class="button secondary mini" id="ad-project-open">导入工程 JSON</button><input id="ad-project-file" type="file" accept=".json,application/json" hidden></div></details><p id="ad-draft-status" class="ad-help" role="status"></p>' +
      exportButton("导出 HTML") +
      '<button type="button" class="button secondary mini" id="ad-export-cancel" hidden>取消导出</button>' +
      '<p id="ad-status" role="status"></p>',
    `<div class="playable-stage"><iframe id="ad-preview" title="试玩预览" referrerpolicy="no-referrer" allow="autoplay"></iframe><button class="button secondary" id="ad-run">重新预览</button><small id="ad-size"></small><small>修改文案后重新预览 · 仅模拟商店跳转</small></div>`,
  );
  const save = document.getElementById("export");
  let files = {},
    urls = [];
  const release = () => {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
  };
  for (const button of document.querySelectorAll("[data-frame-slot]")) {
    const id = button.dataset.frameSlot;
    button.onclick = () => {
      const original = files[id];
      document.dispatchEvent(new CustomEvent("frame:portrait", { detail: {
        file: original, videoOnly: !id.endsWith("-art"),
        apply(file) {
          if (!button.isConnected) return false;
          if (files[id] !== original && !confirm("素材已更新，确认替换当前素材？")) return false;
          recordEdit(() => {
            files[id] = file;
            markDraft(id);
            preview();
          });
          return true;
        },
      }}));
    };
  }
  let jump="";
  const pending = new Map();
  const backgrounds = new WeakMap();
  const mode = () => $("mode").value;
  const settings = document.getElementById("settings");
  const draftFields = [...settings.querySelectorAll('input[id]:not([type=file]),textarea[id],select[id]')]
    .filter(el => el.id.startsWith("ad-") && el.id !== "ad-mode");
  const draftControls = Object.fromEntries(draftFields.map(el => [el.id.slice(3), el]));
  const fileInputs = [...settings.querySelectorAll('input[type=file][id^="ad-"]')]
    .filter(el => el.id !== "ad-project-file");
  const fieldRules = Object.fromEntries(Object.entries(draftControls).map(([key, el]) => [key, {
    maxLength: el.maxLength > 0 ? el.maxLength : 2048,
    ...(el.tagName === "SELECT" ? { values: [...el.options].map(option => option.value) } : {}),
    ...(el.type === "checkbox" ? { boolean: true } : {}),
    ...(/(?:^|-)(?:ios|android)$/.test(key) ? { https: true } : {}),
  }]));
  const assetRules = Object.fromEntries(fileInputs.map(el => [el.id.slice(3), el.accept]));
  const draftStatus = $("draft-status");
  const abortSetup = new AbortController();
  let restoringMedia = false, draftDirty = false, activePack = null;
  let draftEditedDuringRestore = false;
  const editsBeforeRestore = new Set();
  const statusLabels = {
    saving: "正在保存本机草稿…",
    saved: "本机草稿已保存",
    restored: "已恢复本机草稿",
    recovered: "已恢复上一次可用草稿",
    unreadable: "草稿无法读取，当前编辑未清除",
    unavailable: "浏览器未允许保存；建议保存工程 JSON",
    invalid: "有设置不能写入草稿，请检查或保存工程 JSON",
    "too-large": "草稿过大，部分素材可能需重新添加",
    conflict: "另一窗口保存了更新的草稿；当前编辑未覆盖它",
    "media-unavailable": "设置已保留；部分素材未能写入或恢复",
    cleared: "本机草稿已清除",
  };
  const drafts = createPlayableDrafts({
    modes: ["story", "chat", ...modes],
    fieldRules, assetRules,
    onStatus(info) {
      if (!draftStatus.isConnected) return;
      const count = value => Array.isArray(value) ? value.length : (+value || 0);
      const missing = count(info.missing), omitted = count(info.omitted);
      const msg = statusLabels[info.kind] || "";
      draftStatus.textContent = msg + (missing || omitted ? " · 部分素材需重新添加" : "");
    },
    capture: () => ({
      mode: mode(),
      fields: Object.fromEntries(Object.entries(draftControls).map(([key, el]) => [
        key, el.type === "checkbox" ? el.checked : el.value,
      ])),
      files,
    }),
  });
  function applyProject(state) {
    jump="";
    if (!state) return;
    for (const [key, value] of Object.entries(state.fields || {})) {
      const el = draftControls[key];
      if (!el) continue;
      if (el.type === "checkbox") el.checked = value;
      else el.value = value;
    }
    if (state.mode) $("mode").value = state.mode;
    // Do not let a localhost demo override an explicitly restored/imported project.
    files.rinLoaded = files.branchLoaded = true;
  }
  function markDraft(fileKey) {
    activePack?.abort();
    draftDirty = true;
    if (restoringMedia) {
      draftEditedDuringRestore = true;
      if (fileKey) editsBeforeRestore.add(fileKey);
      return;
    }
    drafts.schedule();
  }
  function flushDraft() {
    if (draftDirty && !restoringMedia) drafts.flush();
  }
  const savedDraft = drafts.restore();
  if (savedDraft?.mode) {
    applyProject(savedDraft);
    restoringMedia = true;
    Promise.resolve(savedDraft.media).then(media => {
      if (!save.isConnected) return;
      for (const [key, file] of Object.entries(media?.files || {}))
        if (!editsBeforeRestore.has(key) && !Object.hasOwn(files, key)) files[key] = file;
      register();
      preview();
    }).catch(() => {
      if (save.isConnected) draftStatus.textContent = "设置已恢复；本机素材需重新添加";
    }).finally(() => {
      restoringMedia = false;
      if (save.isConnected && draftEditedDuringRestore) markDraft();
    });
  } else {
    draftStatus.textContent = "编辑后自动保存在此浏览器";
  }
  const handleDraftActivity = event => {
    const el = event.target;
    if (el === $("project-file") || !el.id?.startsWith("ad-")) return;
    markDraft(el.type === "file" ? el.id.slice(3) : undefined);
  };
  settings.addEventListener("input", handleDraftActivity, { signal: abortSetup.signal });
  settings.addEventListener("change", handleDraftActivity, { signal: abortSetup.signal });
  window.addEventListener("pagehide", flushDraft, { signal: abortSetup.signal });
  $("project-save").onclick = () => {
    try {
      const data = drafts.toProject();
      const blob = new Blob([data], { type: "application/json" });
      triggerPlayableDownload(blob, "frame-" + mode() + ".playable.json");
      draftStatus.textContent = "工程 JSON 已保存 · 不含素材文件";
    } catch {
      draftStatus.textContent = "工程 JSON 未保存，请检查链接和文案长度";
    }
  };
  $("project-open").onclick = () => $("project-file").click();
  $("project-file").onchange = async () => {
    const input = $("project-file"), file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const state = await drafts.readProject(file);
      if (!save.isConnected) return;
      recordEdit(() => applyProject(state));
      markDraft();
      preview();
      draftStatus.textContent = "工程已导入 · 可撤销。本机素材不变；请检查角色图与音频。";
    } catch {
      if (save.isConnected) draftStatus.textContent = "未导入：请选择由 Frame 导出的有效工程 JSON";
    }
  };
  function loadLocal(m) {
    if (!local || files[m + "Loaded"] || pending.has(m)) return;

    const snapshot = Object.keys(sceneFields(m)).map((k) => [
      k,
      $(prefix(m, k)).value,
    ]);
    const root = $("preview");
    const request = fetch("./local-media/" + m + ".json", { cache: "no-store", signal: abortSetup.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!data) return;
        const items = await Promise.all(
          names(m).map(async (k) => {
            const uri = media[k] ? data[k] : data.voices?.[+k.slice(1)];
            if (!uri?.startsWith("data:")) return;
            const blob = await (await fetch(uri)).blob();
            return [
              prefix(m, k),
              new File([blob], label(k) + "." + blob.type.split("/")[1], {
                type: blob.type,
              }),
            ];
          }),
        );
        if (!root.isConnected || files[m + "Loaded"]) return;
        files[m + "Loaded"] = true;
        for (const [k, value] of snapshot) {
          const el = $(prefix(m, k));
          if (el.value === value && typeof data[k] === "string")
            el.value = data[k];
        }
        for (const item of items) {
          if (item && !(item[0] in files)) {
            files[item[0]] = item[1];
            if (item[0] === prefix(m, "art") && data.poster && data.animation)
              backgrounds.set(item[1], {
                poster: data.poster,
                animation: data.animation,
              });
          }
        }
        register();
      })
      .catch(() => {})
      .finally(() => {
        pending.delete(m);
        if (!root.isConnected) return;
        files[m + "Loaded"] = true;
        if (mode() === m) preview();
      });
    pending.set(m, request);
  }
  // Section previews are temporary and never enter project JSON or exports.

  for (const button of settings.querySelectorAll("[data-chimi-jump]")) {
    button.onclick=()=>{
      jump=button.dataset.chimiJump;
      preview();
      const rect=$("preview").getBoundingClientRect();
      if (rect.top<54 || rect.bottom>innerHeight) $("preview").scrollIntoView({block:"center"});
    };
  }
  for (const button of settings.querySelectorAll("[data-chimi-reset]")) {
    button.onclick=()=>{
      const m=mode();
      const group=Object.values(chimiTemplates[m].groups)[Number(button.dataset.chimiReset)];
      recordEdit(()=>{
        for(const [key,,value] of group) $(prefix(m,key)).value=value;
        markDraft();
        preview();
      });
    };
  }
  for (const picker of settings.querySelectorAll("[data-chimi]")) {
    const m=picker.dataset.chimi;
    const note=picker.nextElementSibling;
    picker.previousElementSibling.onclick=()=>picker.click();
    picker.onchange=async()=>{
      const source=picker.files[0];
      picker.value="";
      if(!source)return;
      picker.disabled=true;
      try {
        const assets=await chimiAssets(source,chimiTemplates[m].variant);
        if(!picker.isConnected || mode()!==m)return;
        recordEdit(()=>{
          for(const [k,file] of Object.entries(assets)){
            files[prefix(m,k)]=file;
            markDraft(prefix(m,k));
          }
          preview();
        });
        note.textContent="已替换 "+Object.keys(assets).length+" 项素材，可撤销。";
      } catch(e){note.textContent=e.message}
      finally{picker.disabled=false}
    };
  }
  function sceneConfig(m) {
    const c = {
      mode: m,
      voices: [],
      video: files[prefix(m, "art")]?.type === "video/mp4",
      ...backgrounds.get(files[prefix(m, "art")]),
    };
    for (const k of Object.keys(sceneFields(m)))
      c[k] = $(prefix(m, k)).value.trim();
    return c;
  }
  function assign(c, k, url) {
    if (media[k] || extraImage(k)) c[k] = url;
    else c.voices[+k.slice(1)] = url;
  }
  function showEstimate(descriptors, renderWithAssets) {
    const n = estimatePlayableExport(descriptors, renderWithAssets);
    $("size").dataset.estimatedBytes = String(n.totalBytes);
    $("size").textContent = playableBudgetMessage(n);
    return n;
  }
  function sceneAssets(m) {
    return names(m).map(k => ({
      key: k,
      label: label(k),
      kind: k === "art" ? "background" : k === "logo" || extraImage(k) ? "image" : "audio",
      file: files[prefix(m, k)],
    }));
  }
  function classicAssets(m) {
    return [
      { key: "a", label: m === "chat" ? "循环背景视频" : "主视频", kind: "video", file: files[m === "chat" ? "chat-a" : "a"] },
      { key: "b", label: "后续视频", kind: "video", file: m === "chat" ? null : files.b },
      { key: "logo", label: "Logo", kind: "image", file: files[prefix(m, "logo")] },
    ];
  }
  function sceneWithAssets(c, mediaData) {
    const next = { ...c, voices: [] };
    for (const [key, asset] of Object.entries(mediaData)) assign(next, key, asset);
    return render(next);
  }
  function scenePreview(m) {
    if (!template(m)) loadLocal(m);
    const c = sceneConfig(m);
    const mediaData = {};
    const descriptors = sceneAssets(m);
    for (const {key:k, file} of descriptors) {
      const id = prefix(m, k);
      $(id + "-remove").hidden = !file;
      $(id).previousElementSibling.textContent =
        file?.name ||
        (k === "art"
          ? "图片或 MP4 · 点击或拖入"
          : k === "logo" || extraImage(k)
            ? "PNG / WebP / JPG"
            : "MP3 / M4A");
      if (!file) { showMediaURL($(id), null); continue; }
      const url = URL.createObjectURL(file);
      showMediaURL($(id), file, url);
      urls.push(url);
      mediaData[k] = url;
    }
    $("preview").dataset.section = chimiTemplates[m] ? jump : "";
    $("preview").srcdoc = sceneWithAssets({ ...c, preview: true, ...(chimiTemplates[m] ? {jump} : {}) }, mediaData);
    if (pending.has(m)) {
      delete $("size").dataset.estimatedBytes;
      $("size").textContent = "正在加载本机素材…";
    } else showEstimate(descriptors, map => sceneWithAssets(c, map));
  }
  function setExportError(input, message) {
    const status = $("status");
    status.textContent = message;
    for(let group=input?.closest?.("details");group;group=group.parentElement.closest("details")) group.open=true;
    input?.focus?.();
  }
  function normalizedAsset(file, required) {
    const mime = inferPlayableMime(file);
    if (required === "audio" ? !mime.startsWith("audio/") :
      !required.split(",").includes(mime)) return null;
    if (file.type === mime) return file;
    return new File([file], file.name, {type: mime, lastModified: file.lastModified});
  }
  async function exportPlayable() {
    const m = mode(), isScene = modes.includes(m), status = $("status");
    const cancel = $("export-cancel");
    activePack?.abort();
    const controller = new AbortController();
    activePack = controller;
    const isCurrent = () => save.isConnected && !controller.signal.aborted &&
      mode() === m && activePack === controller;
    save.disabled = true;
    cancel.hidden = false;
    try {
      status.textContent = "正在检查素材和下载链接…";
      await pending.get(m);
      if (!isCurrent()) throw new DOMException("导出已取消", "AbortError");
      const configModel = isScene ? sceneConfig(m) : config();
      const descriptors = isScene ? sceneAssets(m) : classicAssets(m);
      if (!descriptors[0].file && !template(m))
        return setExportError($(isScene ? prefix(m, "art") : m === "chat" ? "chat-a" : "a")?.closest("label"), isScene ? "请添加角色背景" : "请添加主视频");
      if (m === "story" && !descriptors[1].file)
        return setExportError($("b").closest("label"), "请添加后续视频");
      const dest = validatePlayableDestinations(configModel);
      const keyOf = key => isScene ? prefix(m, key) : key;
      if (!dest.ok) return setExportError($(keyOf(dest.field)), dest.message);
      Object.assign(configModel, dest.destinations);
      const speechKeys = isScene ? Object.keys(sceneFields(m)) :
        m === "chat" ? ["who", "hello", "reply", "hint", "cta"] : ["choice", "cta"];
      for (const key of speechKeys) {
        if (["ios", "android", "brand", "footer", "tags", "locale"].includes(key)) continue;
        if (chimiTemplates[m] && /^(sub[0-6]|tip\d+)$/.test(key)) continue;
        if (!configModel[key]) return setExportError($(keyOf(key)), "请补齐「" + (isScene ? sceneFields(m)[key] : fields.find(([id]) => id === key)?.[1] || key) + "」");
      }
      const checked = [];
      for (const info of descriptors) {
        if (!isCurrent()) throw new DOMException("导出已取消", "AbortError");
        const value = await inspectPlayableAsset(info.file, info);
        if (value) checked.push(value);
      }
      const renderWithAssets = map => isScene ? sceneWithAssets(configModel, map) : build({ ...configModel, ...map });
      const estimate = estimatePlayableExport(checked, renderWithAssets);
      if (estimate.totalBytes > PLAYABLE_MAX_EXPORT_BYTES)
        throw new Error("预计超过 24 MB 浏览器打包保护值。请压缩素材再导出。");
      const packed = await readPlayableAssets(checked, {
        signal:controller.signal, isCurrent,
        onProgress:({finished,count,label}) => {
          status.textContent = "正在打包 " + (finished + 1) + "/" + count + " · " + label;
        },
      });
      if (!isCurrent()) throw new DOMException("导出已取消", "AbortError");
      const html = renderWithAssets(packed);
      const issues = lintPlayableDocument(html);
      if (issues.length) throw new Error("未导出：发现不能离线使用的素材或脚本（" + issues.join("、") + "）");
      const blob = new Blob([html], { type: "text/html" });
      if (blob.size > PLAYABLE_MAX_EXPORT_BYTES)
        throw new Error("实际包体超过 24 MB，请压缩素材再导出。");
      const filename = playableFilename(configModel.title || configModel.character || configModel.brand, m);
      triggerPlayableDownload(blob, filename);
      const final = { ...estimate, totalBytes: blob.size, availableBytes: estimate.budget - blob.size };
      status.textContent = "已生成 " + filename + " · " + playableBudgetMessage(final, {final: true}) + (dest.note ? " · " + dest.note : "");
    } catch (error) {
      if (save.isConnected) status.textContent = error?.name === "AbortError"
        ? "已取消导出；编辑内容和素材保留"
        : error?.message || "导出失败，请重试";
    } finally {
      if (activePack === controller) {
        activePack = null;
        save.disabled = false;
        cancel.hidden = true;
      }
    }
  }
  for (const m of modes) {
    for (const k of names(m)) {
      const id = prefix(m, k);
      $(id).onchange = () => {
        const f = $(id).files[0];
        $(id).value = "";
        if (!f) return;
        const asset = normalizedAsset(f, accept(k) === "audio/*" ? "audio" : accept(k));
        if (!asset) {
          $("status").textContent = "请检查素材格式";
          return;
        }
        recordEdit(() => {
          files[id] = asset;
          preview();
        });
      };
      $(id + "-remove").onclick = () =>
        recordEdit(() => {
          files[id] = null;
          markDraft(id);
          preview();
        });
    }
    for (const key of Object.keys(sceneFields(m))) {
      const id = prefix(m, key);
      $(id).oninput = () => recordEdit(() => {}, id);
      if (key === "brand" || $(id).tagName === "SELECT") $(id).onchange = preview;
    }
  }

  for (const m of ["story", "chat"]) {
    const brand = prefix(m, "brand"), logo = prefix(m, "logo");
    $(brand).oninput = () => recordEdit(() => {}, brand);
    $(brand).onchange = preview;
    $(logo).onchange = () => {
      const f = $(logo).files[0];
      $(logo).value = "";
      if (!f) return;
      const asset = normalizedAsset(f, accept("logo"));
      if (!asset) {
        $("status").textContent = "请选择 PNG、WebP 或 JPG Logo";
        return;
      }
      recordEdit(() => {
        files[logo] = asset;
        preview();
      });
    };
    $(logo + "-remove").onclick = () => recordEdit(() => {
      files[logo] = null;
      markDraft(logo);
      preview();
    });
  }
  function config() {
    return {
      kana: $("keyboard").value === "kana",
      chat: mode() === "chat",
      brand: $(prefix(mode(), "brand"))?.value.trim() || "",
      ...Object.fromEntries(fields.map(([key]) => [key, $(key).value.trim()])),
    };
  }
  function preview() {
    const previousUrls = urls;
    urls = [];
    try { renderPreview(); }
    finally {
      // Keep last preview URLs alive until the replacing srcdoc is assigned.
      previousUrls.forEach(url => URL.revokeObjectURL(url));
    }
  }
  function renderPreview() {
    for (const m of modes) $(m).hidden = m !== mode();
    $("classic").hidden = modes.includes(mode());
    $("preview").dataset.section="";
    if (modes.includes(mode())) return scenePreview(mode());
    const c = config();
    $("story").hidden = c.chat;
    $("chat").hidden = !c.chat;
    $("story-branding").hidden = c.chat;
    $("chat-branding").hidden = !c.chat;
    const logoId = prefix(mode(), "logo");
    $(logoId + "-remove").hidden = !files[logoId];
    $(logoId).previousElementSibling.textContent = files[logoId]?.name || "PNG / WebP / JPG";
    const descriptors = classicAssets(mode());
    const list = descriptors.map(({ file }) => file);
    for (const key of ["a", "b", "chat-a"]) {
      $(key).previousElementSibling.textContent = files[key]?.name || "竖屏 MP4 · 建议 720p";
      $(key + "-remove").hidden = !files[key];
    }
    const [a, b, logo] = list.map((f) => {
      if (!f) return null;
      const url = URL.createObjectURL(f);
      urls.push(url);
      return url;
    });
    const keys = [c.chat ? "chat-a" : "a", "b", logoId];
    [a,b,logo].forEach((url,i) => showMediaURL($(keys[i]), list[i], url));
    $("preview").srcdoc = build({ ...c, preview: true, a, b, logo });
    if (a) showEstimate(descriptors, map => build({ ...c, ...map }));
    else {
      delete $("size").dataset.estimatedBytes;
      $("size").textContent = "视频仅在本机处理";
    }
  }
  function register() {
    registerUndo({
      controls: settingsControls,
      capture: () => ({ ...files }),
      restore: (state) => {
        jump="";
        files = state;
        markDraft();
        preview();
      },
    });
  }
  register();
  for (const key of ["a", "b", "chat-a"]) {
    $(key).onchange = () => {
      const file = $(key).files[0];
      $(key).value = "";
      if (!file) return;
      const asset = normalizedAsset(file, "video/mp4");
      if (!asset) {
        $("status").textContent = "请选择 MP4 文件";
        return;
      }
      recordEdit(() => {
        files[key] = asset;
        preview();
      });
    };
    $(key + "-remove").onclick = () => recordEdit(() => {
      files[key] = null;
      markDraft(key);
      preview();
    });
  }
  $("keyboard").onchange = () => recordEdit(preview);
  $("mode").onchange = () => {jump="";recordEdit(preview)};
  for (const [key] of fields) $(key).oninput = () => recordEdit(() => {}, key);
  $("run").onclick = () => {jump="";preview()};
  cleanups.push(() => {
    flushDraft();
    activePack?.abort();
    abortSetup.abort();
    $("preview")?.remove();
    release();
  });
  $("export-cancel").onclick = () => activePack?.abort();
  save.onclick = exportPlayable;
  decoratePlayableEditor({ preview, cleanups });
  queueMicrotask(() => {
    if (save.isConnected && !$("preview").hasAttribute("srcdoc")) preview();
  });
}
