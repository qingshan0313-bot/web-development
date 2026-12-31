import { CHAT_MAX_EDIT_SECONDS } from "./chat-model.js";

const minClip = 0.1;
const round = value => Math.round(value * 100) / 100;
const safeText = value => String(value).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const clock = time => {
  const n = Math.round(Math.max(0, time) * 10);
  return `${String(Math.floor(n / 600)).padStart(2, "0")}:${String(Math.floor(n / 10) % 60).padStart(2, "0")}.${n % 10}`;
};

export function chatTrackClips(schedule) {
  return {
    typing: schedule.messages.filter(m => m.typingEnd > m.start).map(m => ({
      id: m.id, track: "typing", start: m.start, end: m.typingEnd, label: `输入 · ${m.text}`,
    })),
    messages: schedule.messages
      .filter((m, index, list) => !(schedule.config.afterTyping === "hold" && m.side === "right" && index === list.length - 1))
      .map(m => ({
        id: m.id, track: "message", start: m.typingEnd,
        end: Math.min(m.visibleEnd, schedule.duration), label: m.text, side: m.side,
      })),
    background: {
      id: "background", track: "background", start: schedule.backgroundStart,
      end: Math.min(schedule.backgroundStop, schedule.duration), label: "背景图",
    },
  };
}

export function planChatTrackEdit(schedule, clip, edge, delta, { snap = true, magnet = false, threshold = 0.12 } = {}) {
  const current = schedule.messages.find(m => m.id === clip.id);
  const points = [0, schedule.config.startHold, schedule.duration];
  if (clip.track !== "background") points.push(schedule.backgroundStart, schedule.backgroundStop);
  for (const m of schedule.messages) if (m.id !== clip.id) points.push(m.start, m.typingEnd, m.visibleEnd);
  const snapTo = value => {
    if (!snap) return value;
    let chosen = value, distance = threshold;
    for (const point of points) {
      const difference = Math.abs(value - point);
      if (difference < distance) { chosen = point; distance = difference; }
    }
    return chosen;
  };
  const target = snapTo((edge === "end" ? clip.end : clip.start) + delta);
  const clamp = (n, low, high) => round(Math.min(Math.max(low, high), Math.max(low, n)));
  const moved = clamp(target, 0, CHAT_MAX_EDIT_SECONDS - minClip);
  const applied = result => ({ ...result, delta: round(result.delta) });

  if (clip.track === "background") {
    const length = Math.max(minClip, clip.end - clip.start);
    const start = edge === "start" ? clamp(target, 0, clip.end - minClip)
      : edge === "move" ? clamp(moved, 0, CHAT_MAX_EDIT_SECONDS - length) : clip.start;
    const end = edge === "end" ? clamp(target, start + minClip, CHAT_MAX_EDIT_SECONDS)
      : edge === "move" ? round(start + length) : clip.end;
    return applied({ start, end, delta: edge === "end" ? end - clip.end : start - clip.start, background: true });
  }
  if (!current) return null;
  if (clip.track === "message" && edge === "end") {
    const end = clamp(target, clip.start + minClip, CHAT_MAX_EDIT_SECONDS);
    return applied({ start: clip.start, end, delta: end - clip.end, fields: { timelineHide: end } });
  }

  const ordered = [...schedule.messages].sort((a, b) => a.start - b.start);
  const othersTyping = ordered.filter(m => m.id !== clip.id && m.typingEnd > m.start);
  const typed = current.typingEnd - current.start;
  const prev = othersTyping.findLast(m => m.start <= current.start);
  const next = othersTyping.find(m => m.start > current.start);
  const floor = typed ? prev?.typingEnd ?? 0 : 0;
  const ceiling = typed && !(magnet && edge === "move") ? next?.start ?? CHAT_MAX_EDIT_SECONDS : CHAT_MAX_EDIT_SECONDS;
  let start = current.start, typingEnd = current.typingEnd, hide = current.visibleEnd;
  if (clip.track === "typing" && edge === "end") {
    typingEnd = clamp(target, start + minClip, ceiling);
  } else if (clip.track === "typing" && edge === "start") {
    start = clamp(target, floor, typingEnd - minClip);
  } else {
    const after = magnet && edge === "move" ? ordered.slice(ordered.indexOf(current) + 1) : [];
    const earliest = after[0]?.start ?? Infinity;
    const latest = Math.max(0, ...after.map(m => m.typingEnd));
    const lower = Math.max(floor, current.start - earliest);
    const upper = Math.min(ceiling - typed, CHAT_MAX_EDIT_SECONDS - latest + current.start);
    start = clamp(target - (clip.start - current.start), lower, upper);
    typingEnd = round(start + typed);
    if (Number.isFinite(hide)) hide = round(hide + start - current.start);
  }
  const moving = !(clip.track === "typing" && edge !== "move");
  const shiftsFollowing = moving && magnet && edge === "move";
  const slide = round(start - current.start);
  const fields = { timelineStart: start };
  if (typed) fields.timelineTyping = Math.max(minClip, round(typingEnd - start));
  if (Number.isFinite(hide)) fields.timelineHide = clamp(hide, typingEnd + minClip, CHAT_MAX_EDIT_SECONDS);
  return applied({
    fields,
    start: clip.track === "typing" ? start : typingEnd,
    end: clip.track === "typing" ? typingEnd : Math.max(typingEnd + minClip, Number.isFinite(hide) ? hide : clip.end),
    delta: clip.track === "typing" && edge === "end" ? typingEnd - current.typingEnd : slide,
    following: shiftsFollowing ? ordered.slice(ordered.indexOf(current) + 1).map(m => m.id) : [],
  });
}

export function setupChatMultitrack({ root, on, getSchedule, seek, pause, currentTime, commit, reset, setHold, hasImage, chooseImage }) {
  root.className = "chat-multitrack";
  root.setAttribute("aria-label", "对话多轨时间轴");
  root.innerHTML = `<div class="chat-track-toolbar"><strong>多轨时间轴</strong>
    <label><input type="checkbox" data-ct-opt="magnet"> 主轨联动</label><label><input type="checkbox" data-ct-opt="snap" checked> 边缘对齐</label>
    <label>结尾停留 <input type="number" data-ct-hold min="0" max="10" step="0.1" aria-label="时间轴结尾停留秒数"> 秒</label>
    <label>缩放 <input type="range" min="1" max="160" value="52" step="1" data-ct-zoom aria-label="多轨时间轴缩放"></label>
    <button type="button" class="button secondary mini" data-ct-fit>适应全部</button>
    <button type="button" class="button secondary mini" data-ct-reset>恢复自动节奏</button></div>
    <div class="chat-track-viewport" tabindex="0" aria-label="滚动浏览时间轴"><div class="chat-track-grid"><div class="chat-track-labels"></div><div class="chat-track-stage"><div class="chat-track-lanes"></div><div class="chat-track-playhead" aria-hidden="true"></div></div></div></div>
    <div class="chat-track-adjust" hidden>
      <select data-ct-part aria-label="调整片段"><option value="move">移动片段</option><option value="start">调整起点</option><option value="end">调整终点</option></select>
      <button type="button" data-ct-step="-0.1" aria-label="提前 0.1 秒">− 0.1 秒</button>
      <button type="button" data-ct-step="0.1" aria-label="延后 0.1 秒">＋ 0.1 秒</button>
    </div>
    <div class="chat-track-help" aria-live="polite">点按片段定位或微调。拖动片段可移动，方向键每次调整 0.1 秒。</div>`;
  const find = sel => root.querySelector(sel);
  const viewport = find(".chat-track-viewport");
  const stage = find(".chat-track-stage");
  const labels = find(".chat-track-labels");
  const lanes = find(".chat-track-lanes");
  const help = find(".chat-track-help");
  const head = find(".chat-track-playhead");
  const adjust = find(".chat-track-adjust");
  const part = find("[data-ct-part]");
  const zoom = find("[data-ct-zoom]");
  const grip = (edge, hint) => `<button type="button" class="chat-track-grip ${edge}" data-ct-edge="${edge}" aria-label="${hint}" title="${hint}"></button>`;
  let px = 52, selected = "", drag, scrubPointer = null, skipClick = false;
  const clipValues = () => chatTrackClips(getSchedule());
  const position = time => { head.style.transform = `translateX(${time * px}px)`; };
  const title = c => `${c.label} · ${clock(c.start)}–${clock(c.end)}`;
  const key = c => `${c.track}:${c.id}`;
  const wide = c => (c.end - c.start) * px >= (c.track === "message" ? 52 : 76);
  const piece = c => `<div class="chat-track-clip ${c.track} ${c.side || ""}${key(c) === selected ? " selected" : ""}" data-ct-clip="${key(c)}"
      style="left:${c.start * px}px;width:${Math.max(4, (c.end - c.start) * px)}px" title="${safeText(title(c))}">
      ${wide(c) && c.track !== "message" ? grip("start", `调整${c.track === "typing" ? "打字" : "背景"}起点`) : ""}
      <button type="button" class="chat-track-clip-body" data-ct-edge="move" aria-pressed="${key(c) === selected}">${safeText(c.label)}</button>
      ${wide(c) ? grip("end", c.track === "typing" ? "调整打字终点" : c.track === "message" ? "调整气泡消失时间" : "调整背景终点") : ""}</div>`;
  const byKey = id => {
    const clips = clipValues();
    return [...clips.typing, ...clips.messages, ...(hasImage() ? [clips.background] : [])].find(c => key(c) === id);
  };
  function refresh() {
    const s = getSchedule();
    const c = clipValues();
    const rows = Math.max(1, c.messages.length);
    const step = [0.2, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300].find(step => step * px >= 44) ?? 600;
    const end = s.duration + 1.5;
    stage.style.width = `${Math.max(220, end * px)}px`;
    stage.style.setProperty("--chat-tick-width", `${px * step}px`);
    labels.innerHTML = `<span>时间</span><span>逐字输入</span><span style="height:${rows * 36}px">消息</span><span>背景</span>`;
    lanes.innerHTML = `<div class="chat-track-ruler">${Array.from({ length: Math.floor(end / step) + 1 }, (_, i) =>
      `<span style="left:${i * step * px}px">${clock(i * step)}</span>`).join("")}</div>
      <div class="chat-track-lane">${c.typing.map(piece).join("")}</div>
      ${c.messages.length ? c.messages.map(m => `<div class="chat-track-lane">${piece(m)}</div>`).join("") : '<div class="chat-track-lane"></div>'}
      <div class="chat-track-lane">${hasImage() ? piece(c.background) : '<button type="button" class="chat-track-add" data-ct-image>＋ 添加背景图</button>'}
      </div><div class="chat-track-end" style="left:${s.duration * px}px" aria-hidden="true"></div>`;
    find("[data-ct-hold]").value = s.config.endHold;
    position(currentTime());
    const clip = selected && byKey(selected);
    adjust.hidden = !clip;
    if (clip) help.textContent = title(clip);
    else if (selected) { selected = ""; help.textContent = "请选择需要调整的片段。"; }
  }
  function selectClip(clip) {
    if (selected !== key(clip)) part.value = "move";
    selected = key(clip);
    adjust.hidden = false;
    part.querySelector('[value="start"]').disabled = clip.track === "message";
    if (part.selectedOptions[0]?.disabled) part.value = "move";
    for (const el of lanes.querySelectorAll("[data-ct-clip]")) {
      const active = el.dataset.ctClip === selected;
      el.classList.toggle("selected", active);
      el.querySelector("[data-ct-edge=move]")?.setAttribute("aria-pressed", String(active));
    }
    help.textContent = title(clip);
  }
  const plan = (clip, edge, delta) => planChatTrackEdit(getSchedule(), clip, edge, delta, {
    snap: find("[data-ct-opt=snap]").checked, magnet: find("[data-ct-opt=magnet]").checked, threshold: 7 / px,
  });
  on(adjust, "click", event => {
    const button = event.target.closest("button");
    const clip = byKey(selected);
    if (!button || !clip) return;
    pause();
    const draft = planChatTrackEdit(getSchedule(), clip, part.value, Number(button.dataset.ctStep),
      {snap:false,magnet:find("[data-ct-opt=magnet]").checked});
    if (draft && Math.abs(draft.delta) >= .01) commit(clip,draft);
    else help.textContent = "已到当前片段的可调整边界。";
  });
  on(zoom, "input", () => { px = Number(zoom.value); refresh(); });
  on(find("[data-ct-fit]"), "click", () => {
    px = Math.max(1, Math.min(160, (viewport.clientWidth - labels.offsetWidth - 14) / (getSchedule().duration + 1.5)));
    zoom.value = String(px);
    viewport.scrollLeft = 0;
    refresh();
  });
  on(find("[data-ct-reset]"), "click", reset);
  on(find("[data-ct-hold]"), "change", e => setHold(Number(e.target.value)));
  const seekAt = e => seek(Math.max(0, (e.clientX - stage.getBoundingClientRect().left) / px));
  on(stage, "pointerdown", e => {
    if (e.button !== 0) return;
    const control = e.target.closest("[data-ct-edge]");
    const el = control?.closest("[data-ct-clip]");
    const clip = el && byKey(el.dataset.ctClip);
    if (!clip) {
      if (e.target.closest(".chat-track-ruler")) {
        scrubPointer = e.pointerId;
        stage.setPointerCapture(e.pointerId);
        seekAt(e);
      }
      return;
    }
    selectClip(clip); pause();
    part.value = control.dataset.ctEdge;
    stage.setPointerCapture(e.pointerId);
    drag = { clip, edge: control.dataset.ctEdge, el, pointerId: e.pointerId, x: e.clientX, scroll: viewport.scrollLeft, draft: null };
  });
  on(stage, "pointermove", e => {
    if (scrubPointer === e.pointerId) return seekAt(e);
    if (drag?.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x + viewport.scrollLeft - drag.scroll;
    if (Math.abs(dx) < 3 && !drag.draft) return;
    const draft = plan(drag.clip, drag.edge, dx / px);
    if (!draft) return;
    drag.draft = draft;
    drag.el.style.left = `${draft.start * px}px`;
    drag.el.style.width = `${Math.max(4, (draft.end - draft.start) * px)}px`;
    help.textContent = `${clock(draft.start)}–${clock(draft.end)}`;
  });
  on(stage, "pointerup", e => {
    if (scrubPointer === e.pointerId) {
      scrubPointer = null;
      if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
      return seekAt(e);
    }
    if (drag?.pointerId !== e.pointerId) return;
    const { clip, draft } = drag;
    drag = null;
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 0);
    if (draft && Math.abs(draft.delta) >= 0.01) commit(clip, draft);
    else { if (draft) refresh(); seek(clip.start); }
  });
  on(stage, "pointercancel", () => { drag = null; scrubPointer = null; refresh(); });
  on(stage, "click", e => {
    if (skipClick) return;
    if (e.target.closest("[data-ct-image]")) return chooseImage();
    const el = e.target.closest("[data-ct-clip]");
    const clip = el && byKey(el.dataset.ctClip);
    if (clip) { selectClip(clip); seek(clip.start); }
    else seekAt(e);
  });
  on(stage, "keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const control = e.target.closest("[data-ct-edge]");
    const el = control?.closest("[data-ct-clip]");
    const clip = el && byKey(el.dataset.ctClip);
    if (!clip) return;
    e.preventDefault();
    selectClip(clip);
    const edge = control.dataset.ctEdge;
    const draft = planChatTrackEdit(getSchedule(), clip, edge,
      (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 1 : 0.1), {
        snap: false, magnet: find("[data-ct-opt=magnet]").checked,
      });
    if (draft) {
      commit(clip, draft);
      [...lanes.querySelectorAll("[data-ct-clip]")].find(node => node.dataset.ctClip === key(clip))
        ?.querySelector(`[data-ct-edge="${edge}"]`)?.focus();
    }
  });
  refresh();
  return { refresh, position };
}
