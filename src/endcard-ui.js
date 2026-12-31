import { paintMedia } from "./media-slot.js";
import {
  endcardScenes, sceneSnapshot, restoreScenes,
  openEndcardPlayer,
  useSimulatorShot,
  sharedFrameMaterials,
  addFrameMaterial,
} from "./endcard-scenes.js";
import {
  endScene,
  endSceneTypes,
  endGroups,
  endCallSounds,
  endTemplates,
  endcardSize,
  castRows,
  filterCast,
} from "./endcard-model.js";
import { paintEnd } from "./endcard-paint.js";
import { loadImage, download, zipFiles, canvasBlob } from "./media.js";
import { loadVideo, disposeVideo } from "./video.js";
import { joinVideos } from "./video-join.js";
import { exportCanvasVideo } from "./video-export.js";

function starter(index) {
  return {
    template: index,
    lines: [...endTemplates[index].lines],
    voice: null,
    copy: "",
    previous: null,
  };
}
function newJob(file = null) {
  return {
    file,
    name: "Adrian",
    hero: null,
    photo: null,
    cut: 0,
    point: 0,
    versions: [starter(0), starter(endTemplates.findIndex(t => t.group === "outgoing"))],
  };
}
function roster() {
  return [
    "Adrian",
    "Cole",
    "Dextter",
    "Luna",
    "Mia",
    "Ruby",
    "Chloe",
    "Vivian",
    "Raven",
    "Selene",
    "Zoe",
  ].map((title, i) => ({
    id: String(i + 1),
    title,
    cn: "阿德里安 科尔 德克斯特 露娜 米娅 鲁比 克洛伊 薇薇安 瑞文 塞琳 佐伊".split(
      " ",
    )[i],
    gender: i < 3 ? "男" : "女",
    region: "非日本",
    tags: [["都市", "校园", "奇幻"][i % 3]],
    url:
      "polybuzz-chat/assets/" +
      (i < 3
        ? title.toLowerCase() + "-background"
        : "female-anime-" + title.toLowerCase()) +
      ".webp",
  }));
}
async function frame(video, point) {
  video.pause();
  const t = Math.min(video.duration - 0.001, Math.max(0, point));
  if (
    video.readyState < 2 ||
    Math.abs(video.currentTime - t) > 0.001 ||
    video.seeking
  ) {
    await new Promise((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        video.removeEventListener("seeked", done);
        resolve();
      };
      const timer = setTimeout(() => {
        video.removeEventListener("seeked", done);
        reject(Error("取帧超时，请更换时间点"));
      }, 8000);
      video.addEventListener("seeked", done);
      video.currentTime = t;
    });
  }
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const k = Math.max(c.width / video.videoWidth, c.height / video.videoHeight),
    w = k * video.videoWidth,
    h = k * video.videoHeight;
  c.getContext("2d").drawImage(
    video,
    (c.width - w) / 2,
    (c.height - h) / 2,
    w,
    h,
  );
  return c;
}
// The simulator's existing call effects follow scene time, including seeks and
// repeated rings. Each preview/export gets its own sources, never shared nodes.
const soundBuffers = new Map();
async function callBuffers(ctx, sounds) {
  return Promise.all(sounds.map(async cue => {
    if (!soundBuffers.has(cue.kind)) {
      const loaded = fetch("polybuzz-chat/assets/call-" + cue.kind + ".mp3")
        .then(response => {
          if (!response.ok) throw Error("无法读取通话音效");
          return response.arrayBuffer();
        })
        .then(bytes => ctx.decodeAudioData(bytes))
        .catch(error => { soundBuffers.delete(cue.kind); throw error; });
      soundBuffers.set(cue.kind, loaded);
    }
    return { ...cue, buffer: await soundBuffers.get(cue.kind) };
  }));
}
function scheduleCalls(ctx, sounds, position, hasVoice) {
  const now = ctx.currentTime;
  return sounds.flatMap(({kind, start, length, buffer}) => {
    const loop = kind === "ring";
    const offset = Math.max(0, position - start);
    const span = Math.min(length, loop ? length : buffer.duration) - offset;
    if (span <= 0) return [];
    const when = now + Math.max(0, start - position);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    const gain = ctx.createGain();
    const level = hasVoice ? .24 : .62;
    gain.gain.setValueAtTime(level, when);
    gain.gain.setValueAtTime(level, when + Math.max(0, span - .04));
    gain.gain.linearRampToValueAtTime(0, when + span);
    source.connect(gain).connect(ctx.destination);
    source.start(when, offset % buffer.duration, span);
    return [source];
  });
}
async function soundtrack(file, template, enabled) {
  const { duration } = template;
  const sounds = enabled ? endCallSounds(template) : [];
  if (!file && !sounds.length) return;
  const ctx = new OfflineAudioContext(2, Math.round(48000 * duration), 48000);
  if (file) {
    const source = ctx.createBufferSource();
    source.buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    source.connect(ctx.destination);
    source.start();
  }
  scheduleCalls(ctx, await callBuffers(ctx, sounds), 0, !!file);
  return ctx.startRendering();
}
let lastCatalog, lastTab = 0, lastPosition = 0;
export function setupEndcard({
  mountTool,
  field,
  input,
  select,
  upload,
  toast,
  errorToast,
  runOperation,
  registerUndo, recordEdit, beginUndoEdit,
  addCleanup,
  signal,
}) {
  const $ = (id) => document.getElementById(id);
  const btn = (id, title) =>
    '<button type="button" class="button secondary" id="' +
    id +
    '">' +
    title +
    "</button>";
  const up = (id, title, accept, multi = false) =>
    upload(id, title, "点击或拖入 · 本地处理", accept, multi, true, id === "ec-hero" ? "portrait" : "source");
  const txt = (id, title, rows = 2) =>
    field(
      title,
      '<textarea rows="' +
        rows +
        '" id="' +
        id +
        '" maxlength="120"></textarea>',
    );
  mountTool(
    "endcard",
    `<div class="ec" id="ec-editor">
 <div id="ec-presets">
   <div id="ec-groups" role="group" aria-label="通话方向与模板分组"></div>
   <div id="ec-templates" class="ec-grid" role="group" aria-label="尾版剧情"></div>
   <div id="ec-call-tools">
     <label><input type="checkbox" id="ec-effects" checked> 来电铃声与挂断音</label>
     <button type="button" id="ec-show-call">查看来电</button>
   </div>
 </div>
 <div class="ec-skins">
   <div id="ec-skin-choices" role="group" aria-label="模拟界面套装"></div>
   <div id="ec-skin-settings" class="ec-grid"></div>
   <fieldset class="ec-chat-avatars" id="ec-chat-avatars" aria-describedby="ec-avatar-note">
     <legend>对话气泡头像</legend>
     <div class="ec-row">
       <label><input id="ec-character-avatar" type="checkbox" checked> 显示角色头像</label>
       <label><input id="ec-user-avatar" type="checkbox" checked> 显示用户头像</label>
     </div>
     <p id="ec-avatar-note" hidden>CT 磨砂样式的气泡不显示头像。</p>
   </fieldset>
   <p id="ec-skin-note" role="status">正在加载模拟界面…</p>
 </div>
 <details id="ec-arrangement"><summary>自由编排 · 复用模拟场景</summary><label><input type="checkbox" id="ec-use-shots"> 导出时使用自由编排</label>
 <div class="ec-row"><a class="button secondary" href="#chat-simulator">打开应用模拟对话 ↗</a><div><button type="button" id="ec-cta-add">＋ CTA</button><button type="button" id="ec-preset-add">加入上方模板的镜头</button></div></div>
 <p>在聊天模拟或主页双列流，点「加入尾版」选时间范围。快照在当前标签页保留，可重排和缩短，原项目不变。</p><div id="ec-shots"></div>
 </details>
 <details><summary>共用素材</summary><button type="button" id="ec-open-spark">打开 Ad Spark</button>${up("ec-material-files", "加入共用素材", "image/*,video/*,audio/*", true)}<div id="ec-materials"></div></details>
 <div class="ec-row">${select("ec-job", [["0", "单片 · 无正片"]], "0")}${select(
   "ec-version",
   [
     [0, "版本 A"],
     [1, "版本 B"],
   ],
   0,
 )}</div>
 <button type="button" class="button secondary" hidden id="ec-apply">同步当前版本到全部正片</button>
 <div id="ec-tabs" class="ec-row"></div>
 <section>${up("ec-files", "选择正片 · 支持批量追加", "video/*", true)}
 <div id="ec-source"></div>
 <div class="ec-row">${field("人物取帧 / 秒", input("ec-point", 0, "number", 'min="0" step=".1"'))}${field("合片切入 / 秒", input("ec-cut", 0, "number", 'min="0" step=".1"'))}</div>
 <div class="ec-row">${btn("ec-snap", "使用当前画面")}${btn("ec-remove", "移除正片")}</div>
 ${field("主角名称", input("ec-name", "Adrian"))}
 ${up("ec-hero", "替换主角", "image/*")}${up("ec-photo", "上传合照 · 定制恋人", "image/*")}
 </section>
 <section hidden><a class="button secondary" href="https://marketspark.yukework.com/characters/team" target="_blank" rel="noopener noreferrer">打开 Ad Spark 团队角色 ↗</a><p>在团队页复制获授权的角色图片，回到选角粘贴（⌘V / Ctrl+V），或拖入本地图片。不会自动同步团队库。</p><div class="ec-row">${btn("ec-browse", "角色图鉴")}${btn("ec-reset", "恢复默认")}</div>
 ${up("ec-portraits", "加入自选角色", "image/*", true)}
 <p>所有版本共用。点击头像设为主角，↑ 前移。</p><div id="ec-cast"></div></section>
 <section hidden><p id="ec-script-note" hidden>这段剧情没有聊天镜头。编辑的台词可用于其他聊天模板。</p>${field(
   "剧情主题",
   select(
     "ec-theme",
     ["重逢", "暗恋", "秘密", "约会"].map((v, i) => [i, v]),
     0,
   ),
 )}
 ${txt("ec-cue", "剧情线索 · 用作开场白")}
 <div class="ec-row">${btn("ec-write", "套用两轮对话")}${btn("ec-undo", "撤回改写")}</div>
 ${[0, 1, 2, 3].map((i) => txt("ec-l" + i, (i % 2 ? "用户回复" : "角色消息") + " · " + (1 + (i >> 1)))).join("")}</section>
 <section hidden>${txt("ec-copy", "旁白文案 · 备忘", 4)}
 ${up("ec-audio", "导入当前版本配音", "audio/*")}<audio id="ec-player" controls hidden></audio>
 <p id="ec-sound"></p>${btn("ec-mute", "清空配音")}<p>旁白从尾版起点播放，超出部分自动裁切。</p></section>
 <div class="ec-row">${field("自定义品牌", input("ec-brand", "", "text", 'placeholder="默认随界面样式" maxlength="60"'))}${field("行动按钮", input("ec-cta", "Chat now →"))}</div></div>`,
    `<div class="ec ec-stage"><canvas width="1080" height="1920" id="ec-canvas"></canvas>
 <div class="ec-row" id="ec-segments"></div>
 <div class="ec-row">${btn("ec-play", "播放尾版")}<input type="range" aria-label="尾版进度" step=".01" min="0" id="ec-seek"><output id="ec-clock"></output></div>
 <div class="ec-row">${btn("ec-still", "当前帧 PNG")}<button class="button primary" id="export">导出 MP4</button></div><button type="button" id="ec-retry" hidden>重新下载上次文件</button><details><summary>导出与批量设置</summary>${field(
   "清晰度",
   select(
     "ec-quality",
     [
       [1080, "1080 × 1920 · 高清"],
       [720, "720 × 1280 · 较快"],
     ],
     1080,
   ),
 )}<div class="ec-row">${select(
   "ec-output",
   [
     [0, "仅尾版"],
     [1, "正片 + 尾版"],
   ],
   0,
 )}</div>
 <div class="ec-row">${select(
   "ec-scope",
   [
     [2, "全部 A/B"],
     [0, "所有 A"],
     [1, "所有 B"],
   ],
   2,
 )}${btn("ec-batch", "批量模板 ZIP")}</div></details>
 </div><dialog class="ec" id="ec-modal"><div class="ec-row"><strong>角色图鉴</strong>${btn("ec-close", "关闭")}</div>
 ${input("ec-query", "", "search", 'placeholder="搜索中文名、英文名、ID"')}<div class="ec-row"><select id="ec-region"></select><select id="ec-gender"></select><select id="ec-tag"></select></div>
 <a href="https://marketspark.yukework.com/characters/team" target="_blank" rel="noopener noreferrer">打开 Ad Spark 团队角色 ↗ · 返回选角粘贴图片</a><div id="ec-results"></div><div class="ec-row">${btn("ec-prev", "上一页")}<span id="ec-total"></span>${btn("ec-next", "下一页")}${btn("ec-add", "加入双列")}</div>
 ${up("ec-import", "导入授权图鉴 JSON", "application/json")}<p>可选缩略图（ID → 图片）：</p>${up("ec-thumbs", "导入缩略图 JSON", "application/json")}<p>图鉴数组字段：id、title、cn、region、gender、tags、url。图片需内嵌或支持跨域的 HTTPS 地址；翻页时会向图片源加载图片。</p></dialog>`,
  );
  $("ec-job").setAttribute("aria-label","当前正片");
  $("ec-version").setAttribute("aria-label","编辑版本");
  $("ec-output").setAttribute("aria-label","导出范围");
  $("ec-scope").setAttribute("aria-label","批量导出版本");
  let jobs = [newJob()],
    job = jobs[0],
    side = 0,
    cast = [],
    defaults = [],
    catalog = lastCatalog || roster(),
    page = 0,
    selected = new Set(),
    position = 0,
    raf = 0,
    voiceURL = "",
    video = null,
    epoch = 0;
  const scenes = endcardScenes();
  let previewTask, completed, simulator, soundContext;
  let playback = 0, playingSounds = [];
  const outputActions = ["ec-still", "ec-play", "export", "ec-batch", "ec-preset-add"];
  outputActions.forEach(id => $(id).disabled = true);
  const ui = {home:"polybuzz",chat:"polybuzz",call:"auto",locale:"en",characterAvatar:true,userAvatar:true};
  for (const [id,key] of [["ec-character-avatar","characterAvatar"],["ec-user-avatar","userAvatar"]]) {
    $(id).onchange = e => {
      ui[key] = e.target.checked;
      stop();
      draw();
    };
  }
  let refreshSkins = () => {};
  function setupSkins() {
    const fields = {home:"双列／会话列表",chat:"自由聊天",call:"来电样式",locale:"界面语言"};
    const settings = $("ec-skin-settings");
    settings.innerHTML = Object.entries(fields).map(([key,label]) => {
      const options = key === "call" ? [["auto","跟随剧情"], ...simulator.call] : simulator[key];
      return field(label,select("ec-skin-" + key,options,ui[key]));
    }).join("");
    syncCallTools();
    if (scenes.length) $("ec-arrangement").open = true;
    const choices = $("ec-skin-choices");
    function refresh() {
      for (const key of Object.keys(fields)) $("ec-skin-" + key).value = ui[key];
      for (const b of choices.children) {
        const active = b.value === ui.chat && (b.value === ui.home || !hasHome(b.value));
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      }
      $("ec-chat-avatars").disabled = ui.chat === "ct";
      $("ec-avatar-note").hidden = ui.chat !== "ct";
      $("ec-skin-note").textContent = hasHome(ui.chat)
        ? "模板与应用模拟对话共用界面，已导入的快照不变。"
        : "CT 仅适用于聊天，双列和会话列表沿用所选样式。";
    }
    const hasHome = key => simulator.home.some(([id]) => id === key);
    for (const [key,label] of simulator.chat) {
      const choice = button(label.split("（")[0], () => {
        ui.chat = key;
        if (hasHome(key)) ui.home = key;
        refresh();
        const scene = endScene(template(), position).name;
        if (!hasHome(key) && ["双列选角","滑动双列","会话列表"].includes(scene)) {
          showScene("自由聊天");
        } else {
          stop();
          draw();
        }
      }, choices);
      choice.value = key;
      choice.title = label;
    }
    for (const key of Object.keys(fields)) {
      $("ec-skin-" + key).onchange = e => {
        ui[key] = e.target.value;
        refresh();
        if (key === "locale") { stop(); draw(); }
        else if (key === "home" && !template().scenes.some(s => ["双列选角","滑动双列"].includes(s.name)))
          showScene("会话列表");
        else if (key === "call") showCall();
        else showScene(key === "home" ? "双列选角" : fields[key]);
      };
    }
    refreshSkins = refresh;
    refresh();
  }
  const remember = (blob, name) => {
    completed = { blob, name };
    $("ec-retry").hidden = false;
    download(blob, name);
  };
  const version = () => job.versions[side],
    template = () => endTemplates[version().template];
  const audio = $("ec-player"),
    canvas = $("ec-canvas");
  const size = () => endcardSize($("ec-quality").value);
  $("ec-quality").onchange = () => {
    const d = size();
    canvas.width = d.width;
    canvas.height = d.height;
    draw();
  };
  const click = (id, fn) => {
    $(id).onclick = async () => {
      const edit = ["ec-apply","ec-remove","ec-snap","ec-write","ec-undo","ec-mute","ec-reset",
        "ec-add","ec-preset-add","ec-cta-add"].includes(id);
      const finish = edit ? beginUndoEdit() : null;
      try { await fn(); } catch (error) { if (!signal.aborted) errorToast(error); }
      finally { finish?.(); }
    };
  };
  function files(id, fn) {
    $(id).onchange = async (e) => {
      const list = [...e.target.files];
      e.target.value = "";
      if (!list.length) return;
      const finish = beginUndoEdit();
      try { await fn(list); }
      catch (err) { if (!signal.aborted) errorToast(err); }
      finally { finish(); }
    };
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    playback++;
    playingSounds.forEach(source => source.stop());
    playingSounds = [];
    audio.pause();
    $("ec-play").textContent = "播放尾版";
  }
  function release() {
    if (video) disposeVideo(video);
    video = null;
    epoch++;
  }
  addCleanup(() => {
    lastCatalog = catalog.filter(row => !row.presetKey);
    lastTab = [...$("ec-tabs").children].findIndex(tab => tab.classList.contains("active"));
    lastPosition = position;
    stop();
    soundContext?.close();
    previewTask?.abort();
    release();
    URL.revokeObjectURL(voiceURL);
  });
  function project(item, v) {
    const hero = item.hero || cast[0].img;
    const lead = cast.find(card => card.img === hero);
    return {
      hero, simulator, ui:{...ui},
      name: item.name,
      photo: item.photo,
      cast: [
        { ...lead, img: hero, title: item.name },
        ...cast.filter(card => card !== lead && card.title !== item.name),
      ],
      template: endTemplates[v.template],
      lines: v.lines,
      brand: $("ec-brand").value.trim() || "Frame",
      customBrand: $("ec-brand").value.trim(),
      cta: $("ec-cta").value,
    };
  }
  function draw(t = position) {
    paintMedia($("ec-hero"), job?.hero);
    paintMedia($("ec-photo"), job?.photo);
    previewTask?.abort();
    const tpl = template();
    position = Math.min(t, tpl.duration);
    $("ec-seek").max = tpl.duration;
    $("ec-seek").value = position;
    $("ec-clock").textContent =
      position.toFixed(1) + " / " + tpl.duration + " s";
    const current = endScene(tpl, position);
    [...$("ec-segments").children].forEach((el, i) => {
      const active = tpl.scenes[i] === current;
      if (el.classList.contains("active") !== active) {
        el.classList.toggle("active", active);
        el.setAttribute("aria-pressed", String(active));
      }
    });
    if (cast.length && simulator) paintEnd(canvas, project(job, version()), position);
  }
  function button(title, fn, parent) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = title;
    b.onclick = event => recordEdit(() => fn(event));
    parent.append(b);
    return b;
  }
  function showScene(name) {
    stop();
    const aliases = {"双列选角":"滑动双列","自由聊天":"主动发消息"};
    const s = template().scenes.find((a) => a.name === name || a.name === aliases[name]);
    if (s) {
      const progress = s.name === "拨出电话" ? .18 : endSceneTypes[s.name]?.phase === "incoming" ? .55 : .92;
      draw(s.start + s.length * progress);
    }
    else draw();
  }
  const isIncoming = scene => endSceneTypes[scene.name]?.phase === "incoming";
  function showCall() {
    const current = endScene(template(), position);
    const call = isIncoming(current) ? current : template().scenes.find(isIncoming);
    if (call) showScene(call.name);
    else draw();
  }
  function syncCallTools() {
    const calls = template().scenes.filter(isIncoming);
    const inArrangement = scenes.some(s => s.kind === "preset" && isIncoming(s));
    $("ec-call-tools").hidden = !calls.length && !inArrangement;
    $("ec-show-call").hidden = !calls.length;
    $("ec-show-call").textContent = calls.length > 1 ? "查看下一次来电" : "查看来电";
    $("ec-show-call").title = calls.map(s => s.name + " · " + s.start + " 秒").join(" / ");
    const style = $("ec-skin-call");
    if (style) {
      style.disabled = !calls.length && !inArrangement;
      style.options[0].text = style.disabled ? "当前模板无来电" : "跟随剧情";
      style.value = style.disabled ? "auto" : ui.call;
    }
    $("ec-script-note").hidden = template().scenes.some(s => ["主动发消息", "自由聊天"].includes(s.name));
  }
  $("ec-show-call").onclick = () => {
    const calls = template().scenes.filter(isIncoming);
    const next = calls.find(s => s.start > position) || calls[0];
    if (next) showScene(next.name);
  };
  $("ec-effects").onchange = stop;
  const lastInGroup = new Map();
  function chooseTemplate(i) {
    const v = version();
    const replacesDefault = v.lines.every((line,j) => line === endTemplates[v.template].lines[j]);
    if (replacesDefault) v.lines = [...endTemplates[i].lines];
    v.template = i;
    sync();
  }
  function sync() {
    stop();
    const v = version();
    $("ec-job").replaceChildren(
      ...jobs.map((j, i) => new Option(j.file?.name || "无正片", i)),
    );
    $("ec-apply").hidden = jobs.length < 2;
    $("ec-job").value = jobs.indexOf(job);
    $("ec-version").value = side;
    for (const k of ["name", "cut", "point"]) $("ec-" + k).value = job[k];
    v.lines.forEach((s, i) => ($("ec-l" + i).value = s));
    $("ec-copy").value = v.copy;
    URL.revokeObjectURL(voiceURL);
    audio.removeAttribute("src");
    audio.hidden = !v.voice;
    if (v.voice) audio.src = voiceURL = URL.createObjectURL(v.voice);
    $("ec-sound").textContent = v.voice?.name || "未导入配音";
    $("ec-segments").replaceChildren();
    template().scenes.forEach((s) => {
      const segment = button(s.name, () => showScene(s.name), $("ec-segments"));
      const timing = s.name + " · " + s.start + "–" + (s.start + s.length) + " 秒";
      segment.setAttribute("aria-label", timing);
      segment.setAttribute("aria-pressed", "false");
      segment.title = timing;
    });
    const group = template().group;
    lastInGroup.set(group, v.template);
    for (const b of $("ec-groups").children) {
      b.setAttribute("aria-pressed", String(b.value === group));
    }
    [...$("ec-templates").children].forEach((b, i) => {
      b.hidden = endTemplates[i].group !== group;
      b.setAttribute("aria-pressed", String(i === v.template));
      b.classList.toggle("active", i === v.template);
    });
    syncCallTools();
    draw(0);
  }
  for (const [group, label] of endGroups) {
    const matches = t => t.group === group;
    const b = button(label, () => {
      if (template().group !== group) chooseTemplate(lastInGroup.get(group) ?? endTemplates.findIndex(matches));
    }, $("ec-groups"));
    b.value = group;
    const count = document.createElement("span");
    count.textContent = endTemplates.filter(matches).length;
    b.append(count);
  }
  endTemplates.forEach((tpl, i) => {
    const b = button("", () => chooseTemplate(i), $("ec-templates"));
    const title = document.createElement("strong");
    title.textContent = tpl.title;
    const length = document.createElement("span");
    length.textContent = tpl.duration + "s";
    const summary = document.createElement("small");
    summary.textContent = tpl.summary;
    b.append(title, length, summary);
    b.title = tpl.scenes.map(s => s.name).join(" → ");
  });
  ["正片", "选角", "编剧", "配音"].forEach((s, i) =>
    button(
      s,
      (e) => {
        [...$("ec-tabs").children].forEach((b) =>
          b.classList.toggle("active", b === e.currentTarget),
        );
        document
          .querySelectorAll("#ec-editor section")
          .forEach((el, n) => (el.hidden = i !== n));
        showScene(["", "双列选角", "自由聊天", ""][i]);
      },
      $("ec-tabs"),
    ).classList.toggle("active", i === 0),
  );
  $("ec-seek").oninput = (e) => {
    stop();
    draw(+e.target.value);
  };
  click("ec-play", async () => {
    if (raf) return stop();
    video?.pause();
    if (position >= template().duration - 0.01) draw(0);
    const token = ++playback;
    const sounds = $("ec-effects").checked ? endCallSounds(template()) : [];
    if (sounds.length) {
      soundContext ??= new AudioContext();
      await soundContext.resume();
      const buffers = await callBuffers(soundContext, sounds);
      if (token !== playback) return;
      playingSounds = scheduleCalls(soundContext, buffers, position, !!version().voice);
    }
    $("ec-play").textContent = "暂停尾版";
    const start = performance.now() - position * 1000;
    if (version().voice) {
      audio.currentTime = position;
      audio.play().catch(errorToast);
    }
    function tick() {
      draw((performance.now() - start) / 1000);
      if (position >= template().duration) stop();
      else raf = requestAnimationFrame(tick);
    }
    tick();
  });
  async function open(item) {
    release();
    job = item;
    sync();
    $("ec-source").replaceChildren();
    if (!job.file) return;
    const key = epoch,
      el = await loadVideo(item.file, { signal });
    if (epoch !== key) return disposeVideo(el);
    video = el;
    el.controls = true;
    $("ec-source").append(el);
    item.duration = el.duration;
    if (!item.cut) item.cut = el.duration;
    $("ec-cut").value = item.cut;
    if (!item.hero) {
      item.hero = await frame(el, item.point);
      draw();
    }
  }
  $("ec-job").onchange = (e) => open(jobs[+e.target.value]).catch(errorToast);
  $("ec-version").onchange = (e) => {
    side = +e.target.value;
    sync();
  };
  files("ec-files", async (list) => {
    const first = !jobs[0].file;
    if (first) {
      jobs[0].file = list.shift();
    }
    const next = first ? 0 : jobs.length;
    jobs.push(...list.map((f) => newJob(f)));
    await open(jobs[next]);
  });
  click("ec-apply", () => {
    if (
      !confirm(
        "用当前版本的模板、台词、旁白和配音覆盖其他正片的同一版本？取帧和主角不变。",
      )
    )
      return;
    const v = version();
    for (const item of jobs)
      if (item !== job)
        item.versions[side] = { ...v, lines: [...v.lines], previous: null };
    toast("已同步到 " + jobs.length + " 条正片");
  });
  click("ec-remove", () => {
    jobs.splice(jobs.indexOf(job), 1);
    if (!jobs.length) jobs.push(newJob());
    return open(jobs[0]);
  });
  click("ec-snap", async () => {
    if (!video) throw Error("请先导入正片");
    $("ec-point").value = job.point = video.currentTime;
    job.hero = await frame(video, job.point);
    showScene("自由聊天");
  });
  $("ec-point").onchange = async (e) => {
    if (video)
      try {
        job.point = +e.target.value;
        job.hero = await frame(video, job.point);
        showScene("自由聊天");
      } catch (err) {
        errorToast(err);
      }
  };
  $("ec-cut").oninput = (e) => (job.cut = +e.target.value);
  $("ec-name").oninput = (e) => {
    job.name = e.target.value;
    draw();
  };
  for (const key of ["hero", "photo"])
    files("ec-" + key, async ([file]) => {
      job[key] = await loadImage(file);
      showScene(key === "hero" ? "自由聊天" : "AI 合照");
    });
  $("ec-brand").oninput = () => { stop(); draw(); };
  $("ec-cta").oninput = () => showScene("收尾");
  for (let i = 0; i < 4; i++)
    $("ec-l" + i).oninput = (e) => {
      version().lines[i] = e.target.value;
      showScene("自由聊天");
    };
  click("ec-write", () => {
    const v = version();
    v.previous = v.lines;
    v.lines = [...voices[+$("ec-theme").value]];
    if ($("ec-cue").value.trim()) v.lines[0] = $("ec-cue").value.trim();
    sync();
    showScene("自由聊天");
  });
  click("ec-undo", () => {
    const v = version();
    if (v.previous) {
      [v.lines, v.previous] = [v.previous, v.lines];
      sync();
      showScene("自由聊天");
    }
  });
  $("ec-copy").oninput = (e) => (version().copy = e.target.value);
  files("ec-audio", ([f]) => {
    version().voice = f;
    sync();
  });
  click("ec-mute", () => {
    version().voice = null;
    sync();
  });
  function showCast() {
    const root = $("ec-cast");
    root.replaceChildren();
    cast.forEach((card, i) => {
      const el = document.createElement("div");
      el.className = "ec-row";
      root.append(el);
      const b = button(
        card.title,
        () => {
          job.hero = card.img;
          job.name = card.title;
          sync();
          showScene("自由聊天");
        },
        el,
      );
      b.prepend(card.img);
      button(
        "↑",
        () => {
          if (i) {
            cast.splice(i, 1);
            cast.splice(i - 1, 0, card);
            showCast();
          }
        },
        el,
      );
      button(
        "×",
        () => {
          if (cast.length > 1) {
            cast.splice(i, 1);
            showCast();
          }
        },
        el,
      );
    });
    draw();
  }
  async function add(rows, append = false, preload = false) {
    const loaded = await Promise.allSettled(
      rows.map(async (r) => ({
        ...r,
        img: await loadImage(r.url).catch((err) => {
          if (!r.thumb) throw err;
          return loadImage(r.thumb);
        }),
      })),
    );
    signal.throwIfAborted();
    const good = loaded
      .filter((r) => r.status === "fulfilled")
      .map((r) => r.value);
    if (!good.length) throw Error("角色图片无法加载，请确认图片源允许跨域读取");
    if (good.length < rows.length) toast("部分图片加载失败，已跳过");
    if (!preload) {
      if (append) cast.push(...good);
      else cast.unshift(...good);
      showCast();
    }
    return good;
  }
  document.addEventListener(
    "paste",
    async (event) => {
      if (
        $("ec-cast").closest("section").hidden ||
        $("ec-modal").open ||
        event.target.closest("input,textarea,[contenteditable]")
      )
        return;
      const list = [...(event.clipboardData?.files || [])].filter((f) =>
        /^image\/(png|webp|jpeg)$/.test(f.type),
      );
      if (!list.length) return;
      event.preventDefault();
      try {
        const finish = beginUndoEdit();
        await add(
          list.map((f, i) => ({
            title: "角色 " + (cast.length + i + 1),
            url: f,
          })),
        );
        finish();
        showScene("双列选角");
        toast("已添加 " + list.length + " 张角色图片");
      } catch (err) {
        errorToast(err);
      }
    },
    { signal },
  );
  files("ec-portraits", (list) =>
    add(list.map((f) => ({ title: f.name.split(".")[0], url: f }))),
  );
  click("ec-reset", () => {
    if (!defaults.length) return;
    cast = [...defaults];
    showCast();
  });
  function grid(n = 0) {
    const rows = filterCast(
      catalog,
      ...["query", "region", "gender", "tag"].map((k) => $("ec-" + k).value),
    );
    page = Math.max(0, Math.min(n, Math.ceil(rows.length / 12) - 1));
    $("ec-total").textContent = rows.length + " 条 · 第 " + (page + 1) + " 页";
    $("ec-results").replaceChildren();
    $("ec-prev").disabled = !page;
    $("ec-next").disabled = (page + 1) * 12 >= rows.length;
    $("ec-add").textContent = "加入双列 · " + selected.size;
    for (const card of rows.slice(page * 12, page * 12 + 12)) {
      const b = button(
        card.title + " " + card.cn,
        () => {
          if (selected.has(card)) selected.delete(card);
          else selected.add(card);
          grid(page);
        },
        $("ec-results"),
      );
      b.classList.toggle("active", selected.has(card));
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      img.crossOrigin = "anonymous";
      if (card.thumb)
        img.onerror = () => {
          img.onerror = null;
          img.src = card.url;
        };
      img.src = card.thumb || card.url;
      b.prepend(img);
    }
  }
  function filters() {
    selected.clear();
    $("ec-query").value = "";
    for (const [key, label] of [
      ["region", "地区"],
      ["gender", "性别"],
      ["tag", "题材"],
    ]) {
      const choices = new Set(
        catalog
          .flatMap((c) => (key === "tag" ? c.tags : c[key]))
          .filter(Boolean),
      );
      $("ec-" + key).replaceChildren(
        new Option("全部" + label, ""),
        ...[...choices].map((s) => new Option(s, s)),
      );
    }
    grid();
  }
  files("ec-import", async ([file]) => {
    catalog = castRows(JSON.parse(await file.text()));
    filters();
  });
  files("ec-thumbs", async ([file]) => {
    const data = JSON.parse(await file.text());
    let count = 0;
    for (const r of catalog) {
      const s = data?.[r.id];
      if (
        typeof s === "string" &&
        /^data:image\/(png|jpeg|webp);base64,/i.test(s)
      ) {
        r.thumb = s;
        count++;
      }
    }
    if (!count) throw Error("没有匹配的内嵌缩略图，请先导入图鉴");
    grid(page);
  });
  click("ec-browse", () => {
    filters();
    $("ec-modal").showModal();
  });
  click("ec-close", () => $("ec-modal").close());
  for (const key of ["region", "gender", "tag", "query"])
    $("ec-" + key).oninput = () => grid();
  click("ec-prev", () => grid(page - 1));
  click("ec-next", () => grid(page + 1));
  click("ec-add", async () => {
    if (selected.size) {
      await add([...selected]);
      $("ec-modal").close();
      showScene("双列选角");
    }
  });
  function sceneName(s) {
    if (s.kind === "cta") return "行动号召 · CTA";
    if (s.kind === "preset") return s.name;
    if (s.kind === "media") return s.file.name;
    return (
      (s.project.module === "home" ? "主页双列流" : "聊天模拟") +
      " · " +
      s.project.name
    );
  }
  function showScenes() {
    syncCallTools();
    $("ec-use-shots").disabled = !scenes.length;
    const root = $("ec-shots");
    root.replaceChildren();
    if (!scenes.length) {
      root.textContent = "未加入片段；导出使用上方模板。";
      return;
    }
    for (const [i, s] of scenes.entries()) {
      const row = document.createElement("div");
      row.className = "ec-shot";
      root.append(row);
      const name = document.createElement("strong");
      name.textContent = i + 1 + ". " + sceneName(s);
      row.append(name);
      const bar = document.createElement("div");
      bar.className = "ec-row";
      row.append(bar);
      const command = (t, fn) =>
        button(
          t,
          () =>
            Promise.resolve()
              .then(fn)
              .catch((e) => {
                if (e.name !== "AbortError") errorToast(e);
              }),
          bar,
        );
      command("查看首帧", () => previewScene(s));
      const up = command("↑", () => move(i, i - 1)),
        down = command("↓", () => move(i, i + 1));
      up.disabled = i === 0;
      down.disabled = i === scenes.length - 1;
      command("删除", () => {
        scenes.splice(i, 1);
        showScenes();
        draw();
      });
      const edits = document.createElement("div");
      edits.className = "ec-row";
      row.append(edits);
      const keys = ["cta", "preset"].includes(s.kind)
        ? ["end"]
        : ["start", "end"];
      for (const key of keys) {
        const label = document.createElement("label");
        label.textContent =
          key === "start"
            ? "起点（秒）"
            : ["cta", "preset"].includes(s.kind)
              ? "时长（秒）"
              : "终点（秒）";
        const p = document.createElement("input");
        p.type = "number";
        p.step = ".01";
        p.setAttribute("aria-label", label.textContent);
        p.value = s[key];
        label.append(p);
        edits.append(label);
        p.onchange = () => {
          const n = Number(p.value),
            limit = ["cta", "preset"].includes(s.kind)
              ? 12
              : (s.originalEnd ?? s.end);
          const lower = ["cta", "preset"].includes(s.kind)
            ? 0.1
            : (s.originalStart ?? s.start);
          if (
            !Number.isFinite(n) ||
            n < lower ||
            n > limit ||
            (key === "start" ? s.end - n : n - s.start) < 0.0999
          ) {
            toast("请在原片段内保留至少 0.1 秒。");
            p.value = s[key];
            return;
          }
          s.originalEnd ??= s.end;
          s.originalStart ??= s.start;
          s[key] = n;
        };
      }
    }
  }
  function move(i, n) {
    if (n >= 0 && n < scenes.length) {
      [scenes[i], scenes[n]] = [scenes[n], scenes[i]];
      showScenes();
    }
  }
  async function previewScene(s) {
    stop();
    previewTask?.abort();
    if (["cta", "preset"].includes(s.kind)) {
      if (!simulator || !cast.length) throw Error("请等待模拟界面加载完成");
      const data = project(job, version());
      data.template = {
        scenes: [{ start: 0, length: s.end, name: s.name || "收尾" }],
      };
      return paintEnd(canvas, data, s.end * 0.6);
    }
    if (s.kind === "media") {
      const v = await loadVideo(s.file, { signal });
      try {
        const bmp = await frame(v, s.start);
        canvas
          .getContext("2d")
          .drawImage(bmp, 0, 0, canvas.width, canvas.height);
      } finally {
        disposeVideo(v);
      }
      return;
    }
    const controller = new AbortController();
    previewTask = controller;
    const shot = await useSimulatorShot(s, { signal: controller.signal });
    try {
      const result = await shot.paint(s.start);
      controller.signal.throwIfAborted();
      canvas
        .getContext("2d")
        .drawImage(result, 0, 0, canvas.width, canvas.height);
      $("ec-clock").textContent =
        sceneName(s) + " · " + (s.end - s.start).toFixed(2) + " 秒";
    } finally {
      shot.close();
    }
  }
  click("ec-preset-add", () => {
    if (scenes.length + template().scenes.length > 20)
      throw Error("尾版最多 20 片段");
    $("ec-use-shots").checked = true;
    scenes.push(
      ...template().scenes.map((s) => ({
        kind: "preset",
        id: crypto.randomUUID(),
        name: s.name,
        start: 0,
        end: s.length,
      })),
    );
    showScenes();
  });
  click("ec-cta-add", () => {
    if (scenes.length >= 20) throw Error("尾版最多 20 片段");
    $("ec-use-shots").checked = true;
    scenes.push({ kind: "cta", id: crypto.randomUUID(), start: 0, end: 2 });
    showScenes();
  });
  click("ec-open-spark", () => document.querySelector("#spark-open")?.click());
  async function useMaterial(file) {
    if (file.type.startsWith("image/")) {
      job.hero = await loadImage(file);
      showScene("自由聊天");
    } else if (file.type.startsWith("audio/")) {
      version().voice = file;
      sync();
    } else {
      if (scenes.length >= 20) throw Error("尾版最多 20 片段");
      const v = await loadVideo(file, { signal });
      try {
        $("ec-use-shots").checked = true;
        scenes.push({
          kind: "media",
          id: crypto.randomUUID(),
          file,
          start: 0,
          end: v.duration,
        });
        showScenes();
      } finally {
        disposeVideo(v);
      }
    }
  }
  function showMaterials() {
    $("ec-materials").replaceChildren();
    for (const { file } of sharedFrameMaterials())
      button(
        "使用 " + file.name,
        () => {
          const finish = beginUndoEdit();
          useMaterial(file).catch(errorToast).finally(finish);
        },
        $("ec-materials"),
      );
  }
  document.addEventListener("frame:shared-materials-changed", showMaterials, {signal});
  files("ec-material-files", (list) => {
    for (const file of list) addFrameMaterial(file);
    showMaterials();
  });
  click("ec-retry", () => {
    if (completed) download(completed.blob, completed.name);
  });
  click("ec-still", async () =>
    download(await canvasBlob(canvas), "Frame_尾版.png"),
  );
  function render(batch) {
    stop();
    video?.pause();
    if (!cast.length) throw Error("请先添加角色");
    if (scenes.length && !batch && $("ec-use-shots").checked)
      return renderScenes();

    const joined = +$("ec-output").value,
      scope = +$("ec-scope").value;
    const tasks = batch
      ? jobs.flatMap((j) => (scope === 2 ? [0, 1] : [scope]).map((i) => [j, i]))
      : [[job, side]];
    if (joined && tasks.some(([j]) => !j.file)) throw Error("请先导入正片");
    return runOperation("导出尾版", async (cancel, update) => {
      const results = [],
        out = document.createElement("canvas");
      const { width, height, bitrate } = size();
      out.width = width;
      out.height = height;
      for (const [index, [item, i]] of tasks.entries()) {
        cancel.throwIfAborted();
        const v = item.versions[i],
          name =
            jobs.indexOf(item) +
            1 +
            "_" +
            (item.file?.name.replace(/\.[^.]*$/, "") || "Frame").replace(
              /[\\/:*?"<>|]/g,
              "_",
            ) +
            "_" +
            (i ? "B" : "A") +
            ".mp4";
        const report = (p, label) =>
          update(
            (index + p) / tasks.length,
            index + 1 + "/" + tasks.length + " · " + label,
          );
        if (item.file && (!item.duration || !item.hero)) {
          const src = await loadVideo(item.file, { signal: cancel });
          try {
            item.duration = src.duration;
            if (!item.cut) item.cut = src.duration;
            if (!item.hero) item.hero = await frame(src, item.point);
          } finally {
            disposeVideo(src);
          }
        }
        if (joined && (!(item.cut > 0) || item.cut > item.duration + 0.001))
          throw Error(name + " 的切入点不在正片内");
        const data = project(item, v),
          duration = data.template.duration;
        const audioBuffer = await soundtrack(v.voice, data.template, $("ec-effects").checked);
        let blob = await exportCanvasVideo(out, (t) => paintEnd(out, data, t), {
          duration,
          audioBuffer,
          videoBitsPerSecond: bitrate,
          signal: cancel,
          onProgress: (p, l) => report(joined ? p * 0.4 : p, l),
        });
        if (joined)
          blob = await joinVideos(
            [
              { file: item.file, start: 0, end: item.cut },
              { file: blob, start: 0, end: duration },
            ],
            {
              width,
              height,
              videoBitsPerSecond: bitrate,
              fit: "cover",
              signal: cancel,
              onProgress: (p, l) => report(0.4 + 0.6 * p, l),
            },
          );
        results.push({ name, blob });
      }
      cancel.throwIfAborted();
      if (batch)
        remember(await zipFiles(results, { signal: cancel }), "Frame_尾版.zip");
      else remember(results[0].blob, results[0].name);
    });
  }
  function renderScenes() {
    const addSource = +$("ec-output").value;
    if (addSource && !job.file) throw Error("请先导入正片");
    return runOperation("导出尾版组合", async (cancel, update) => {
      const clips = [],
        prepared = [...scenes];
      const out = document.createElement("canvas");
      const { width, height, bitrate } = size();
      out.width = width;
      out.height = height;
      if (addSource) {
        if (!(job.cut > 0) || job.cut > job.duration)
          throw Error("请等待正片加载完成并设置有效切入点");
        clips.push({ file: job.file, start: 0, end: job.cut });
      }
      for (const [i, s] of prepared.entries()) {
        cancel.throwIfAborted();
        const report = (p, l) =>
          update(
            ((i + p) / prepared.length) * 0.48,
            i + 1 + "/" + prepared.length + " · " + (l || "正在准备画面"),
          );
        report(0, sceneName(s));
        if (s.kind === "media") {
          clips.push({ file: s.file, start: s.start, end: s.end });
          continue;
        }
        let blob;
        if (["cta", "preset"].includes(s.kind)) {
          const data = project(job, version()),
            duration = s.end - s.start;
          data.template = {
            duration, scenes: [{ start: 0, length: duration, name: s.name || "收尾" }],
          };
          const audioBuffer = await soundtrack(null, data.template, $("ec-effects").checked);
          blob = await exportCanvasVideo(out, (t) => paintEnd(out, data, t), {
            duration,
            audioBuffer,
            videoBitsPerSecond: bitrate,
            signal: cancel,
            onProgress: report,
          });
        } else {
          const shot = await useSimulatorShot(s, { signal: cancel });
          try {
            const result = await shot.movie(
              s.start,
              s.end,
              width,
              cancel,
              (p) => report(p, "正在渲染 Frame 模拟场景"),
            );
            blob = new Blob([result], { type: result.type });
          } finally {
            shot.close();
          }
        }
        const v = await loadVideo(blob, { signal: cancel });
        try {
          const end = Math.min(s.end - s.start, v.duration);
          if (end < 0.05) throw Error("场景未生成足够帧，请调长片段");
          clips.push({ file: blob, start: 0, end });
        } finally {
          disposeVideo(v);
        }
      }
      const outBlob = await joinVideos(clips, {
        width,
        height,
        videoBitsPerSecond: bitrate,
        fit: "cover",
        signal: cancel,
        onProgress: (p, l) => update(0.48 + 0.52 * p, l),
      });
      cancel.throwIfAborted();
      remember(outBlob, "Frame_组合尾版.mp4");
    });
  }
  click("export", () => render(false));
  click("ec-batch", () => render(true));
  sync();
  $("ec-use-shots").checked = !!scenes.length;
  showScenes();
  showMaterials();
  // Keep navigation and playback out of the undo queue. File and image objects
  // stay local and are shared by reference between snapshots.
  const controls = ["brand","cta","effects","quality","output","scope","theme","cue","use-shots",
    "character-avatar","user-avatar"].map(id=>"#ec-"+id).join(",");
  const workspace = $("workspace");
  registerUndo({
    controls,
    capture: () => ({ jobs, current:jobs.indexOf(job), side, ui, cast, storyboard:sceneSnapshot() }),
    restore(state) {
      stop();
      jobs = state.jobs;
      side = state.side;
      Object.assign(ui,state.ui);
      cast = state.cast.length ? state.cast : [...defaults];
      if (restoreScenes(state.storyboard)) {
        $("ec-use-shots").checked = true;
        $("ec-arrangement").open = true;
      }
      refreshSkins();
      const keepPosition = position;
      open(jobs[state.current] || jobs[0]).catch(error => { if (!signal.aborted) errorToast(error); });
      $("ec-quality").onchange();
      showCast();
      showScenes();
      draw(keepPosition);
    },
  });
  const edits = new WeakMap();
  for (const type of ["input","change"]) {
    workspace.addEventListener(type, event => {
      const el = event.target;
      if (!el.matches("input,textarea,select") || el.type === "file" || el.id === "ec-seek" || el.closest("dialog")) return;
      const key = type === "input" && !el.matches("select,[type=checkbox]") ? el : null;
      edits.set(event, beginUndoEdit(key,true));
    }, {capture:true,signal});
    workspace.addEventListener(type, event => edits.get(event)?.(), {signal});
  }
  if (lastTab > 0) $("ec-tabs").children[lastTab]?.click();
  if (lastPosition) draw(lastPosition);
  openEndcardPlayer(signal)
    .then(async player => {
      signal.throwIfAborted();
      simulator = player;
      setupSkins();
      const builtin = player.stock.map((row,i)=>({
        ...row,id:"sim-" + i,cn:"",region:"",gender:"",tags:[],
      }));
      catalog = [...builtin, ...catalog];
      const restored = cast.length ? [...cast] : null;
      const newCards = await add(builtin, !restored, !!restored);
      signal.throwIfAborted();
      defaults = newCards.filter(card=>card.presetKey);
      if (restored) showCast();
      outputActions.forEach(id => $(id).disabled = false);
    })
    .catch(err=>{
      if (signal.aborted) return;
      $("ec-skin-note").textContent = "模拟界面加载失败，请重新打开尾版制作。";
      errorToast(err);
    });
}
