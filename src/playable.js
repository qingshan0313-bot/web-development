const markup = `
<style>
*{box-sizing:border-box}body{margin:0;background:#11111c;color:white;font:16px system-ui}video{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}#sound{position:absolute;right:14px;top:16px;background:#161628aa;font-size:14px;padding:10px}button,input{font:inherit;border:0;border-radius:22px;padding:12px 18px}button{background:#7455ed;color:white;font-weight:bold;cursor:pointer}#panel{position:absolute;bottom:max(10%,env(safe-area-inset-bottom));left:6%;width:88%;display:grid;gap:10px;overflow-wrap:anywhere}#messages{display:grid;gap:8px;max-height:52vh;overflow:auto}#go{width:100%;box-shadow:0 5px 15px #120e3533}form{display:flex;gap:6px}input{min-width:0;flex:1}p{margin:0;padding:11px 15px;background:#171729df;border-radius:16px;width:fit-content;max-width:90%}.me{margin-left:auto;background:#6045cb}#empty{position:absolute;top:39%;width:100%;text-align:center;color:#c5c3e0;line-height:2}b{font-size:40px;color:#ac9dff}[hidden]{display:none!important}
</style>
<video playsinline muted></video><button id="sound" hidden>🔇</button><div id="empty"><b>▷</b><br>选择主视频开始预览</div>
<div id="panel"><div id="messages"></div><form hidden><input maxlength="80" required autocomplete="off"><button aria-label="发送">➤</button></form><button id="go" hidden></button></div>
`;
function play(c) {
  const q = (s) => document.querySelector(s),
    v = q("video"),
    go = q("#go"),
    form = q("form"),
    entry = q("input"),
    sound = q("#sound"),
    empty = q("#empty");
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
          ? c.ios
          : c.android;
      if (window.mraid?.open) window.mraid.open(url);
      else location.href = url;
    });
  }
  if (!c.a) return;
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
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) v.pause();
    else if (!v.ended) start();
  });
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
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!entry.value.trim() || form.hidden) return;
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
  return (
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    (c.preview ? "" : '<script src="mraid.js"><\/script>') +
    markup +
    "<script>(" +
    play.toString() +
    ")(" +
    JSON.stringify(c).replaceAll("<", "\\u003c") +
    ")<\/script>"
  );
}
const mb = (n) => (n / 1048576).toFixed(2) + " MB";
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
    ["cta", "下载按钮", "今すぐダウンロード"],
    ["ios", "iOS 商店链接", ""],
    ["android", "Android 商店链接", ""],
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
  const fileBox = (id, title) =>
    upload("ad-" + id, title, "竖屏 MP4 · 建议 720p", "video/mp4", false, true);
  mountTool(
    "playable",
    field(
      "试玩模板",
      select(
        "ad-mode",
        [
          ["story", "剧情互动 · 两段视频"],
          ["chat", "模拟聊天 · 单段循环"],
        ],
        "story",
      ),
    ) +
      fileBox("a", "主视频") +
      `<div id="ad-story">${fileBox("b", "后续视频")}${controls[0]}</div><div id="ad-chat" hidden>${controls.slice(1, 5).join("")}</div>` +
      controls.slice(5).join("") +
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
  function config() {
    return {
      chat: $("mode").value === "chat",
      ...Object.fromEntries(fields.map(([key]) => [key, $(key).value.trim()])),
    };
  }
  function preview() {
    release();
    const c = config();
    $("story").hidden = c.chat;
    $("chat").hidden = !c.chat;
    const list = [files.a, c.chat ? null : files.b];
    for (const key of ["a", "b"])
      $(key).previousElementSibling.textContent =
        files[key]?.name || "竖屏 MP4 · 建议 720p";
    const [a, b] = list.map((f) => {
      if (!f) return null;
      const url = URL.createObjectURL(f);
      urls.push(url);
      return url;
    });
    $("preview").srcdoc = build({ ...c, preview: true, a, b });
    const bytes = list.reduce(
      (sum, f) => sum + (f ? 4 * Math.ceil(f.size / 3) + 28 : 0),
      new Blob([build(c)]).size,
    );
    $("size").textContent = a
      ? "预计导出 " +
        mb(bytes) +
        (bytes > 5 * 1048576 ? " · 建议先压缩视频" : "")
      : "视频仅在本机处理";
    $("status").textContent = "";
  }
  registerUndo({
    controls: settingsControls,
    capture: () => ({ ...files }),
    restore: (state) => {
      files = state;
      preview();
    },
  });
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
      c.a = await encode(a);
      c.b = await encode(b);
      if (!save.isConnected) return;
      const blob = new Blob([build(c)], { type: "text/html" }),
        link = document.createElement("a");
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
  preview();
}
