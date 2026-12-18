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
#ad-brand-overlay{position:absolute;top:max(14px,env(safe-area-inset-top));left:5%;right:72px;display:flex;align-items:center;gap:8px;pointer-events:none;font-weight:750;text-shadow:0 1px 8px #000}#ad-brand-overlay img{width:34px;height:34px;object-fit:contain;border-radius:8px}#ad-brand-overlay span{overflow-wrap:anywhere;line-height:1.15}
</style>
<video playsinline muted></video><button id="sound" hidden>🔇</button><div id="empty"><b>▷</b><br>选择主视频开始预览</div><header id="ad-brand-overlay" hidden><img hidden alt=""><span hidden></span></header>
<div id="panel"><div id="messages"></div><form hidden><input maxlength="80" required autocomplete="off"><button aria-label="发送">➤</button></form><button id="go" hidden></button></div>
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
  function button(label, fn) {
    go.hidden = false;
    go.textContent = label;
    go.onclick = fn;
  }
  function download() {
    button(c.cta, () => {
      if (c.preview) {
        go.textContent = "预览结束 · 已模拟跳转";
        return;
      }
      const url =
        /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
          ? c.ios || c.android
          : c.android;
      api.open(url);
    });
  }
  if (!c.a) return;
  api.track(v);
  empty.hidden = true;
  sound.hidden = false;
  sound.onclick = () => {
    v.muted = !v.muted;
    sound.textContent = v.muted ? "🔇" : "🔊";
  };
  v.onerror = () => {
    empty.hidden = false;
    empty.textContent = "视频无法播放，请检查 MP4 编码";
  };
  function start() {
    v.play().catch((e) => {
      if (e.name === "NotAllowedError")
        button("▶", () => {
          go.hidden = true;
          start();
        });
    });
  }
  function load(src) {
    go.hidden = true;
    v.src = src;
    start();
  }
  if (c.chat) {
    v.loop = true;
    function msg(s, me) {
      const p = document.createElement("p");
      p.textContent = s;
      if (me) p.className = "me";
      q("#messages").append(p);
      return p;
    }
    msg(c.who + " · " + c.hello);
    form.hidden = false;
    entry.placeholder = c.hint;
    const keys = document.createElement("div");
    if (keyboard) {
      keys.className = "keys";
      entry.inputMode = "none";
      form.after(keys);
      keyboard(
        entry,
        keys,
        () => {},
        () => {},
      );
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!entry.value.trim() || form.hidden) return;
      keys.remove();
      entry.blur();
      form.hidden = true;
      msg(entry.value, true);
      const wait = msg("…");
      setTimeout(() => {
        wait.textContent = c.reply;
        download();
      }, 900);
    };
  } else if (c.b)
    v.onended = () =>
      button(c.choice, () => {
        v.onended = download;
        load(c.b);
      });
  load(c.a);
}
function build(c) {
  const html =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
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
const defaultStore =
  "https://play.google.com/store/apps/details?id=live.musetale.story";
const maxSize = 5000000;
function tooLarge(blob, status) {
  if (blob.size <= maxSize) return false;
  status.textContent = "文件超过 AppLovin 5 MB 上限，请压缩素材后重试";
  return true;
}
const mb = (n) => (n / 1000000).toFixed(2) + " MB";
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
    ["android", "默认下载链接 · Google Play", defaultStore],
  ];
  const controls = fields.map(([key, title, value]) =>
    field(
      title,
      input(
        "ad-" + key,
        value,
        "text",
        value ? 'maxlength="80"' : 'placeholder="https://"',
      ),
    ),
  );
  const frameTools = id =>
    `<button type="button" class="button secondary mini ad-frame-tools" data-frame-slot="${id}">转 9:16 · 画面生视频</button>`;
  const fileBox = (id, title) =>
    upload("ad-" + id, title, "竖屏 MP4 · 建议 720p", "video/mp4", false, true) + frameTools(id);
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
  const newModes = Object.keys(playableTemplates);
  const modes = ["rin", "branch", ...newModes];
  const template = m => Object.hasOwn(playableTemplates, m) ? playableTemplates[m] : null;
  const render = c => template(c.mode) ? buildPlayableTemplate(c) : buildScene(c);
  const names = (m) =>
    m === "branch"
      ? [...Object.keys(media), ...voices.map((_, i) => "v" + i)]
      : Object.keys(media);
  const label = (k) => media[k] || voices[Number(k.slice(1))];
  const accept = (k) =>
    k === "art"
      ? "image/jpeg,image/png,image/webp,video/mp4"
      : k === "logo"
        ? "image/jpeg,image/png,image/webp"
        : "audio/*";
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  const sceneFields = (m) => template(m) ? Object.fromEntries(templateFields(m).map(([key, label]) => [key, label])) : ({
    ...sceneLabels[m],
    brand: "品牌名",
    footer: "底部说明",
    ios: "iOS 专用链接（选填）",
    android: "默认下载链接 · Google Play",
  });
  const prefix = (m, k) => m + "-" + k;


  function brandPanel(m, name = "") {
    const brandingId = prefix(m, "brand"), logoId = prefix(m, "logo");
    return '<details open id="ad-' + m + '-branding"><summary>品牌与 Logo</summary>'
      + field("品牌名（可留空）", input("ad-" + brandingId, name, "text", 'maxlength="120" placeholder="不显示品牌名"'))
      + '<div class="ad-picker">' + upload("ad-" + logoId, "Logo", "PNG / WebP / JPG", accept("logo"), false, true)
      + '<button type="button" hidden id="ad-' + logoId + '-remove" aria-label="移除 Logo">×</button></div></details>';
  }
  function templateFields(m) {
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
    const templateKeys = templateFields(m);
    const headerAt = templateKeys.findIndex(([key]) => key === "brand");
    const cards = templateKeys.map(([key, label, value]) =>
      field(label, input("ad-" + prefix(m, key), value, "text",
        key === "ios" || key === "android" ? 'placeholder="https://" maxlength="2048"' : 'maxlength="140"'))
    );
    const assets = names(m).filter(k => k !== "logo").map(k => {
      const id = prefix(m, k);
      return '<div class="ad-picker">' + upload("ad-" + id, label(k), k === "art" ? "图片 / MP4 · 可选" : "可选", accept(k), false, true)
        + '<button type="button" hidden id="ad-' + id + '-remove" aria-label="移除' + label(k) + '">×</button></div>'
        + (k === "art" ? frameTools(id) : "");
    });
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
          k === "android"
            ? defaultStore
            : (presets[m][i] ??
                (k === "brand"
                  ? "AI Chat"
                  : k === "footer"
                    ? "このコンテンツは生成AIを活用して作成されています"
                    : "")),
          "text",
          k === "ios" || k === "android"
            ? 'placeholder="https://"'
            : 'maxlength="120"',
        ),
      ),
    );
    const picker = (k) =>
      `<div class="ad-picker">${upload("ad-" + prefix(m, k), label(k), k === "art" ? "JPG / PNG / WebP / MP4" : k === "logo" ? "PNG / WebP / JPG" : "MP3 / M4A", accept(k), false, true)}<button type="button" hidden id="ad-${prefix(m, k)}-remove" aria-label="移除${label(k)}">×</button></div>` + (k === "art" ? frameTools(prefix(m, k)) : "");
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
      '<p class="ad-help">9 个内置模板 · 5 个新玩法无需素材就能预览；导出前请填写自己的商店链接。</p>' +
      modes.map(panel).join("") +
      '<div id="ad-classic">' + brandPanel("story") + brandPanel("chat") +
      fileBox("a", "主视频") +
      `<div id="ad-story">${fileBox("b", "后续视频")}${controls[0]}</div><div id="ad-chat" hidden>${field(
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
      exportButton("导出 HTML") +
      '<p id="ad-status" role="status"></p>',
    `<div class="playable-stage"><iframe id="ad-preview" title="试玩预览"></iframe><button class="button secondary" id="ad-run">重新预览</button><small id="ad-size"></small><small>修改文案后重新预览 · 仅模拟商店跳转</small></div>`,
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
            preview();
          });
          return true;
        },
      }}));
    };
  }
  const pending = new Map();
  const backgrounds = new WeakMap();
  const mode = () => $("mode").value;
  function loadLocal(m) {
    if (!local || files[m + "Loaded"] || pending.has(m)) return;

    const snapshot = Object.keys(sceneFields(m)).map((k) => [
      k,
      $(prefix(m, k)).value,
    ]);
    const root = $("preview");
    const request = fetch("./local-media/" + m + ".json", { cache: "no-store" })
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
    if (media[k]) c[k] = url;
    else c.voices[+k.slice(1)] = url;
  }
  function scenePreview(m) {
    if (!template(m)) loadLocal(m);
    const c = sceneConfig(m);
    let bytes = 0;
    for (const k of names(m)) {
      const id = prefix(m, k),
        file = files[id];
      $(id + "-remove").hidden = !file;
      $(id).previousElementSibling.textContent =
        file?.name ||
        (k === "art"
          ? "图片或 MP4 · 点击或拖入"
          : k === "logo"
            ? "PNG / WebP / JPG"
            : "MP3 / M4A");
      if (!file) continue;
      const url = URL.createObjectURL(file);
      urls.push(url);
      assign(c, k, url);
      bytes += 4 * Math.ceil(file.size / 3) + 30;
    }
    const html = render({ ...c, preview: true });
    $("preview").srcdoc = html;
    bytes += new Blob([html]).size;
    $("size").textContent = pending.has(m)
      ? "正在加载本机素材…"
      : "预计导出 " + mb(bytes) + (bytes > maxSize ? " · 建议先压缩素材" : "");
    $("status").textContent = "";
  }
  async function exportScene(m) {
    const status = $("status");
    save.disabled = true;
    try {
      await pending.get(m);
      if (!save.isConnected || mode() !== m) return;
      const c = sceneConfig(m);
      const assets = names(m).map((k) => [k, files[prefix(m, k)]]);
      if (!assets[0][1] && !template(m)) {
        status.textContent = "请添加角色背景";
        return;
      }
      for (const k of Object.keys(sceneFields(m))) {
        if (k === "brand" || k === "footer" || k === "tags" || (k === "ios" && !c.ios)) continue;
        if (
          !c[k] ||
          (["ios", "android"].includes(k) &&
            (!URL.canParse(c[k]) || new URL(c[k]).protocol !== "https:"))
        ) {
          const el = $(prefix(m, k)),
            group = el.closest("details");
          if (group) group.open = true;
          el.focus();
          status.textContent = "请检查" + sceneFields(m)[k];
          return;
        }
      }
      status.textContent = "正在打包…";
      for (const [k, file] of assets)
        if (file) assign(c, k, await encode(file));
      if (!save.isConnected || mode() !== m) return;
      const blob = new Blob([render(c)], { type: "text/html" });
      if (tooLarge(blob, status)) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = template(m) ? m + ".html" : (m === "branch" ? "2a250" : "ef01") + "_JP.html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      status.textContent = "已生成 " + link.download + " · " + mb(blob.size);
    } catch {
      status.textContent = "文件读取失败，请重新选择素材";
    } finally {
      save.disabled = false;
    }
  }
  for (const m of modes) {
    for (const k of names(m)) {
      const id = prefix(m, k);
      $(id).onchange = () => {
        const f = $(id).files[0];
        $(id).value = "";
        if (!f) return;
        if (
          !(accept(k) === "audio/*"
            ? f.type.startsWith("audio/")
            : accept(k).split(",").includes(f.type)) ||
          !f.type
        ) {
          $("status").textContent = "请检查素材格式";
          return;
        }
        recordEdit(() => {
          files[id] = f;
          preview();
        });
      };
      $(id + "-remove").onclick = () =>
        recordEdit(() => {
          files[id] = null;
          preview();
        });
    }
    for (const key of Object.keys(sceneFields(m))) {
      const id = prefix(m, key);
      $(id).oninput = () => recordEdit(() => {}, id);
      if (key === "brand") $(id).onchange = preview;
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
      if (!accept("logo").split(",").includes(f.type)) {
        $("status").textContent = "请选择 PNG、WebP 或 JPG Logo";
        return;
      }
      recordEdit(() => {
        files[logo] = f;
        preview();
      });
    };
    $(logo + "-remove").onclick = () => recordEdit(() => {
      files[logo] = null;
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
    release();
    for (const m of modes) $(m).hidden = m !== mode();
    $("classic").hidden = modes.includes(mode());
    if (modes.includes(mode())) return scenePreview(mode());
    const c = config();
    $("story").hidden = c.chat;
    $("chat").hidden = !c.chat;
    $("story-branding").hidden = c.chat;
    $("chat-branding").hidden = !c.chat;
    const logoId = prefix(mode(), "logo");
    $(logoId + "-remove").hidden = !files[logoId];
    $(logoId).previousElementSibling.textContent = files[logoId]?.name || "PNG / WebP / JPG";
    const list = [files.a, c.chat ? null : files.b, files[logoId]];
    for (const key of ["a", "b"])
      $(key).previousElementSibling.textContent =
        files[key]?.name || "竖屏 MP4 · 建议 720p";
    const [a, b, logo] = list.map((f) => {
      if (!f) return null;
      const url = URL.createObjectURL(f);
      urls.push(url);
      return url;
    });
    $("preview").srcdoc = build({ ...c, preview: true, a, b, logo });
    const bytes = list.reduce(
      (sum, f) => sum + (f ? 4 * Math.ceil(f.size / 3) + 28 : 0),
      new Blob([build(c)]).size,
    );
    $("size").textContent = a
      ? "预计导出 " + mb(bytes) + (bytes > maxSize ? " · 建议先压缩视频" : "")
      : "视频仅在本机处理";
    $("status").textContent = "";
  }
  function register() {
    registerUndo({
      controls: settingsControls,
      capture: () => ({ ...files }),
      restore: (state) => {
        files = state;
        preview();
      },
    });
  }
  register();
  for (const key of ["a", "b"])
    $(key).onchange = () => {
      const file = $(key).files[0];
      $(key).value = "";
      if (!file) return;
      if (!/\.mp4$/i.test(file.name)) {
        $("status").textContent = "请选择 MP4 文件";
        return;
      }
      recordEdit(() => {
        files[key] = file;
        preview();
      });
    };
  $("keyboard").onchange = () => recordEdit(preview);
  $("mode").onchange = () => recordEdit(preview);
  for (const [key] of fields) $(key).oninput = () => recordEdit(() => {}, key);
  $("run").onclick = preview;
  cleanups.push(() => {
    $("preview")?.remove();
    release();
  });
  function encode(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }
  save.onclick = async () => {
    if (modes.includes(mode())) return exportScene(mode());
    const c = config(),
      a = files.a,
      b = c.chat ? null : files.b,
      status = $("status");
    if (!a || (!c.chat && !b)) {
      status.textContent = "请补齐视频";
      return;
    }
    for (const el of document.querySelectorAll("#settings input[type=text]")) {
      if (
        el.offsetWidth &&
        !el.id.endsWith("-brand") &&
        !(el.id === "ad-ios" && !el.value.trim()) &&
        (!el.value.trim() ||
          (el.id.match(/-(ios|android)$/) &&
            (!URL.canParse(el.value) ||
              new URL(el.value).protocol !== "https:")))
      ) {
        el.focus();
        status.textContent = "请补齐文案和 HTTPS 商店链接";
        return;
      }
    }
    save.disabled = true;
    status.textContent = "正在打包…";
    try {
      const logo = files[prefix(c.chat ? "chat" : "story", "logo")];
      c.a = await encode(a);
      c.b = await encode(b);
      c.logo = await encode(logo);
      if (!save.isConnected) return;
      const blob = new Blob([build(c)], { type: "text/html" }),
        link = document.createElement("a");
      if (tooLarge(blob, status)) return;
      link.href = URL.createObjectURL(blob);
      link.download = (c.chat ? "chat" : "story") + ".html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      status.textContent = "已生成 " + link.download + " · " + mb(blob.size);
    } catch {
      status.textContent = "读取失败，请重新选择视频";
    } finally {
      save.disabled = false;
    }
  };
  queueMicrotask(() => {
    if (save.isConnected && !$("preview").hasAttribute("srcdoc")) preview();
  });
}
