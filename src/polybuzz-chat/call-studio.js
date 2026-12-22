'use strict';

const CallStudio = (() => {
  const scale = 64;
  const effectSources = { ring: 'assets/call-ring.mp3', end: 'assets/call-end.mp3' };
  const assetTypes = { incomingImage: 'image', incomingVideo: 'video', connectedVideo: 'video', connectedImage: 'image', voice: 'audio' };
  const assetNames = { incomingImage: '来电图片', incomingVideo: '来电背景视频', connectedVideo: '通话视频', connectedImage: '通话封面', voice: '语音对白' };
  let effects;
  let sound;
  let soundClip;
  let viewportWidth = 0;
  let axisEnd = 0;
  let drag;
  let previewTransition;
  let previewKey;
  let selectedClip;
  let inspectorType;
  let lastTrack;
  let plannedConfig;
  let plannedTimeline;
  let videoFrames = new WeakMap();

  const active = () => state.module === 'call';
  const settings = () => state.call ??= CallModel.normalize();
  const hasClip = type => settings().clips.some(clip => clip.type === type);
  function plan() {
    const config = settings();
    if (plannedConfig !== config) {
      plannedConfig = config;
      plannedTimeline = CallModel.plan(config);
    }
    return plannedTimeline;
  }
  const position = at => CallModel.position(settings(), at, plan());
  const segment = id => plan().segments.find(clip => clip.id === id);
  const selected = () => segment(selectedClip);
  const inspected = () => selected()?.type===inspectorType ? selected() :
    plan().segments.find(clip=>clip.type===inspectorType&&clip.end>time) ??
    plan().segments.find(clip=>clip.type===inspectorType);
  const selectionSettings = () => ({ ...settings(), ...inspected()?.props });
  const uid = () => crypto.randomUUID();
  const inventory = () => [...ProjectMedia.legacyVisible(), ...ProjectMedia.visible()];
  const clipNames = { incoming: '来电提醒', connected: '通话' };
  const cardOptions = {
    incomingLayout: [['full', '全屏'], ['banner', '横幅'], ['minimal', '极简']],
    connectedMode: [['voice', '语音'], ['video', '视频']],
    voiceLayout: [['standard', '标准'], ['minimal', '极简']],
    videoLayout: [['top', '顶部控制条'], ['bottom', '底部控制条'], ['two-rows', '双排控制'], ['messenger', 'Messenger']],
  };

  function reset() {
    if (state.call || active()) state.call = CallModel.normalize(state.call);
    selectedClip = active() ? settings().clips[0]?.id : undefined;
    inspectorType=selected()?.type==='connected'?'connected':'incoming';
    videoFrames = new WeakMap();
    stopMedia();
    axisEnd = 0;
    lastTrack = undefined;
    drag = undefined;
    $('#callTimeline').hidden = !active();
  }

  function editor() {
    const call = settings();
    return `<h2>角色资料</h2>
      <label for="call-name">来电人姓名</label>
      <input id="call-name" data-call="name" maxlength="60" value="${esc(call.name)}" placeholder="Unknown Caller">
      <label class="check"><input type="checkbox" data-call="effects" ${call.effects ? 'checked' : ''}> 来电铃声和挂断提示音</label>`;
  }

  function select(label, key, options) {
    const value = selectionSettings()[key];
    return `<label for="call-${key}">${label}</label><select id="call-${key}" data-call="${key}">
      ${options.map(([id, title]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(title)}</option>`).join('')}
    </select>`;
  }

  function assetSelect(key, placeholder) {
    const type = assetTypes[key];
    const choices = inventory().filter(item => item.type === type);
    const result = choices.map(item => [
      item.id, item.name + (type !== 'image' && !ProjectMedia.source(item.id) ? '（需重新导入）' : '')
    ]);
    const id = selectionSettings()[key];
    if (id && !choices.some(item => item.id === id)) result.push([id, '素材缺失，需重新导入']);
    const control=select(assetNames[key], key, [['', placeholder], ...result]);
    const asset=choices.find(item=>item.id===id);
    const src=asset?.thumb||asset?.image;
    if(type==='audio'||!src)return control;
    return `<div class="call-media" data-frame-shape="portrait"><span class="frame-window"><img src="${esc(src)}" alt=""></span><div>${control}</div></div>`;
  }

  function options(key, label, withPreview = true) {
    return `<div class="call-options" role="group" aria-label="${label}" style="--call-columns:${cardOptions[key].length}">
      ${cardOptions[key].map(([id, title]) => `<button type="button" data-call-choice="${key}" value="${id}" aria-pressed="${selectionSettings()[key] === id}">
        ${withPreview ? '<canvas width="126" height="224" aria-hidden="true"></canvas>' : ''}<span>${title}</span>
      </button>`).join('')}</div>`;
  }

  function inspector() {
    const clip = inspected();
    const call = selectionSettings();
    const brandControl = `<label class="check"><input type="checkbox" data-call="showBrand" ${call.showBrand !== false ? 'checked' : ''}> 显示 PolyBuzz 品牌文字</label>`;
    if (inspectorType === 'incoming') return `<h2>来电提醒</h2>
        ${brandControl}
        ${options('incomingLayout', '来电版式')}
        ${select('来电背景', 'incomingMode', [['image', '图片'], ['video', '视频']])}
        ${call.incomingMode === 'video' ? assetSelect('incomingVideo', '选择已导入视频') : assetSelect('incomingImage', '默认示例图')}
        <label for="call-ring">来电时长 / 秒</label>
        <input id="call-ring" type="number" data-call="ring" min=".1" max="15" step=".01" value="${clip?.length??call.ring}">`;
    return `<h2>通话界面</h2>
        ${brandControl}
        ${options('connectedMode', '通话方式')}
        ${call.connectedMode === 'voice'
          ? '<p class="call-controls-label">通话控制</p>' + options('voiceLayout', '通话控制', false)
          : '<p class="call-controls-label">视频版式</p>' + options('videoLayout', '视频版式')}
        ${call.connectedMode === 'video' ? assetSelect('connectedVideo', '选择已导入视频') : assetSelect('voice', '选择已导入音频') + assetSelect('connectedImage', '沿用来电图片')}
        <label for="call-talk">通话时长 / 秒</label>
        <input id="call-talk" type="number" data-call="talk" min=".1" max="120" step=".01" value="${clip?.length??call.talk}">`;
  }

  function refreshSources(type=inspectorType) {
    if (!active()) return;
    inspectorType=type;
    const panel = $('#moduleSelection');
    panel.innerHTML = inspector()+(inspected()?'':'<p class="subtle">应用于下一次插入的'+clipNames[inspectorType]+'。</p>');
    panel.querySelectorAll('[data-call-choice]:has(canvas)').forEach(button => {
      const miniature = button.querySelector('canvas');
      const c = miniature.getContext('2d');
      const config = { ...selectionSettings(), name: 'Ethan', [button.dataset.callChoice]: button.value };
      c.scale(miniature.width / 1080, miniature.height / 1920);
      CallChrome.render(c, config, { phase: inspectorType, offset: 4 }, null, () => {
        const backdrop = c.createLinearGradient(0, 0, 1080, 1920);
        backdrop.addColorStop(0, '#45536d');
        backdrop.addColorStop(.48, '#7c6284');
        backdrop.addColorStop(1, '#344c5d');
        c.fillStyle = backdrop;
        c.fillRect(0, 0, 1080, 1920);
        return true;
      });
    });
  }

  function focusClip(id, at) {
    stop();
    Workspace.returnPreview();
    selectedClip = id;
    time = at ?? selected()?.start ?? 0;
    Workspace.show('properties');
  }

  function commitClips(changes, id, at) {
    state.call = { ...settings(), ...changes };
    focusClip(id, at);
    update();
    $('#callTrack').querySelector(`[data-call-clip="${id}"]`)?.focus();
  }

  function insertClip(type) {
    if (!active() || exporting || !Object.hasOwn(clipNames, type)) return;
    const id = uid();
    const clips = CallModel.insert(settings(), type, time, id, uid());
    if (!clips) { toast('通话时间轴最多支持 ' + CallModel.maxClips + ' 个片段'); return; }
    commitClips({ clips }, id);
  }

  function splitClip() {
    if (!active() || exporting) return;
    const id = uid();
    const point = position(time);
    const cut = CallModel.split(settings(), point, time, id);
    if (cut) commitClips({ clips: cut.clips }, id);
  }

  function deleteClip() {
    const clip = selected();
    if (!active() || exporting || !clip) return;
    if (clip.type === 'ended') {
      commitClips({ hangup: false }, settings().clips.at(-1).id, clip.start);
      return;
    }
    const index = settings().clips.findIndex(item => item.id === clip.id);
    const clips = settings().clips.filter(item => item.id !== clip.id);
    const next = clips[index] ?? clips.at(-1);
    commitClips({ clips }, next?.id, Math.min(clip.start, plan().end - (clip.end - clip.start)));
  }

  function restoreHangup() {
    if (active() && !exporting) commitClips({ hangup: true }, 'hangup');
  }

  function setAsset(id) {
    const source = ProjectMedia.find(id);
    if (!source) return;
    if (source.type === 'audio') {
      if (hasClip('connected')) assignAsset('voice', source);
      else toast('请先在素材区插入通话');
      return;
    }
    const isImage = source.type === 'image';
    const picker = document.createElement('dialog');
    const targets = isImage ? [['incomingImage', '用作来电图片'], ['connectedImage', '用作通话封面']] :
      [['incomingVideo', '用作来电背景'], ['connectedVideo', '用作通话视频']];
    const available = targets.filter(([key]) => hasClip(key.startsWith('incoming') ? 'incoming' : 'connected'));
    if (!available.length) { toast('请先在素材区插入来电提醒或通话'); return; }
    picker.innerHTML = '<h2>将素材用于通话</h2><div class="asset-actions">' + available.map(([key, label]) =>
      '<button type="button" data-call-use="' + key + '">' + label + '</button>').join('') +
      '<button type="button" data-call-use="cancel">取消</button></div>';
    picker.addEventListener('click', event => {
      const key = event.target.closest('[data-call-use]')?.dataset.callUse;
      if (!key) return;
      if (key !== 'cancel') assignAsset(key, source);
      picker.close();
    });
    picker.addEventListener('close', () => picker.remove(), { once: true });
    document.body.append(picker);
    picker.showModal();
  }

  function assignAsset(key, source) {
    const type = key.startsWith('incoming') ? 'incoming' : 'connected';
    const clip = selected()?.type === type ? selected() :
      plan().segments.find(clip => clip.type === type && clip.end > time) ??
      plan().segments.find(clip => clip.type === type);
    if (!clip) return;
    const props = { [key]: source.id };
    let length = clip.length;
    if (type === 'incoming') props.incomingMode = source.type;
    else {
      props.connectedMode = key === 'connectedVideo' ? 'video' : 'voice';
      if (key !== 'connectedImage') length = source.length;
    }
    editClip(clip, props, length, source.type === 'image' ? clip.from : 0);
    focusClip(clip.id);
    update();
  }

  function editClip(clip, changes, length = clip.length, from = clip.from) {
    const key = clip.type === 'incoming' ? 'ring' : 'talk';
    const defaults = { ...settings(), ...changes, [key]: length };
    const replacement = { ...clip, props: { ...settings().clips.find(item => item.id === clip.id).props, ...changes }, length, from };
    defaults.clips = defaults.clips.map(item => item.id === clip.id ? replacement : item);
    state.call = CallModel.normalize(defaults);
  }

  function change(event) {
    const input = event.target;
    const key = input.dataset.call ?? input.dataset.callChoice;
    if (!active() || exporting || !key || !Object.hasOwn(settings(), key)) return;
    if (key === 'name' || key === 'effects' || key === 'showBrand') {
      stop();
      Workspace.returnPreview();
      state.call = CallModel.normalize({ ...settings(), [key]: key === 'name' ? input.value : input.checked });
      update();
      return;
    }
    const clip = inspected();
    if (!clip) {
      if(input.type==='number'&&!input.value)return;
      state.call=CallModel.normalize({...settings(),[key]:input.type==='number'?Number(input.value):input.value});
      refreshSources();
      update();
      return;
    }
    if (input.type === 'number' && !input.value) { input.value = clip.length; return; }
    let from = clip.from;
    let length = clip.length;
    if (['incomingVideo', 'connectedVideo', 'voice'].includes(key) && input.value !== clip.props[key]) {
      from = 0;
      const source = ProjectMedia.find(input.value);
      if (source && key !== 'incomingVideo') length = source.length;
    }
    if (input.type === 'number') editClip(clip, {}, Number(input.value));
    else editClip(clip, { [key]: input.value }, length, from);
    stop();
    Workspace.returnPreview();
    selectedClip = clip.id;
    time = clip.start;
    refreshSources();
    if (input.dataset.callChoice) {
      $(`#moduleSelection [data-call-choice="${key}"][aria-pressed="true"]`)?.focus({ preventScroll: true });
    }
    update();
  }

  function attach() {
    $('#moduleSelection').addEventListener('change', change);
    $('#moduleSelection').addEventListener('click', event => {
      const button = event.target.closest('[data-call-choice]');
      if (button && button.getAttribute('aria-pressed') !== 'true') change({ target: button });
    });
    $('#deleteCallClip').addEventListener('click', deleteClip);
    $('#splitCallClip').addEventListener('click', splitClip);
    $('#restoreCallHangup').addEventListener('click', restoreHangup);
    $('#editor').addEventListener('change', change);
    $('#editor').addEventListener('input', event => {
      if (event.target.dataset.call === 'name') change(event);
    });
    const track = $('#callTrack');
    const viewport = $('#callViewport');

    function atPointer(event) {
      return (event.clientX - track.getBoundingClientRect().left) / scale;
    }
    function trim(id, value) {
      const clip = segment(id);
      if (!clip || clip.type === 'ended') return;
      const length = CallModel.clamp(CallModel.round(value - clip.start), CallModel.minimum, CallModel.limit(clip.type));
      editClip(clip, {}, length);
      const edge = segment(id);
      const field = selectedClip === id ? (clip.type === 'incoming' ? $('#call-ring') : $('#call-talk')) : null;
      if (field) field.value = edge.length;
      time = Math.max(edge.start, edge.end - .01);
      update();
    }
    track.addEventListener('pointerdown', event => {
      if (event.button !== 0 || exporting || !active()) return;
      if (event.target.closest('[data-call-clip]')) return;
      Workspace.returnPreview();
      stop();
      const marker = event.target.closest('[data-call-marker]');
      drag = { marker: marker?.dataset.callMarker, offset: marker ? atPointer(event) - Number(marker.dataset.at) : 0, pointer: event.pointerId };
      track.setPointerCapture(event.pointerId);
      if (!drag.marker) { time = CallModel.clamp(atPointer(event), 0, total()); sync(); }
    });
    track.addEventListener('click', event => {
      const clip = event.target.closest('[data-call-clip]');
      if (!clip || exporting || !active()) return;
      const range = segment(clip.dataset.callClip);
      if (!range) return;
      const at = event.detail ? CallModel.clamp(CallModel.round(atPointer(event)), range.start, range.end - .01) : range.start;
      focusClip(range.id, at);
      track.querySelectorAll('[data-call-clip]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === clip));
      });
      $('#deleteCallClip').disabled = false;
      sync();
    });
    track.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const value = atPointer(event) - drag.offset;
      if (drag.marker) trim(drag.marker, value);
      else { time = CallModel.clamp(value, 0, total()); sync(); }
    });
    track.addEventListener('lostpointercapture', () => { drag = undefined; });
    track.addEventListener('keydown', event => {
      const marker = event.target.closest('[data-call-marker]');
      if (!marker || exporting || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      stop();
      const id = marker.dataset.callMarker;
      trim(id, Number(marker.dataset.at) + (event.key === 'ArrowLeft' ? -.1 : .1));
      track.querySelector('[data-call-marker="' + id + '"]')?.focus({ preventScroll: true });
    });
    $('#callTimeline').addEventListener('keydown', event => {
      if (active() && !exporting && selectedClip && ['Delete', 'Backspace'].includes(event.key)) {
        event.preventDefault();
        deleteClip();
      }
    });
    viewport.addEventListener('scroll', () => {
      if (active() && !drag && viewport.scrollLeft > 0 && viewport.scrollLeft + viewport.clientWidth > track.clientWidth - 110) {
        axisEnd += 5;
        timeline();
      }
    });
    new ResizeObserver(() => {
      const width = viewport.clientWidth;
      if (active() && width !== viewportWidth) {
        viewportWidth = width;
        timeline();
      }
    }).observe(viewport);
  }

  function timeline() {
    const panel = $('#callTimeline');
    panel.hidden = !active();
    if (!active()) return;
    $('#tracks').hidden = true;
    const call = settings();
    const track = $('#callTrack');
    const { segments, end } = plan();
    axisEnd = Math.max(axisEnd, Math.ceil(end + 3), Math.ceil(($('#callViewport').clientWidth || 400) / scale));
    const selection = selectedClip;
    if (lastTrack?.call !== call || lastTrack.width !== axisEnd || lastTrack.selection !== selection) {
      lastTrack = { call, width:axisEnd, selection };
      track.style.width = axisEnd * scale + 'px';

      const step = axisEnd <= 80 ? .5 : Math.ceil(axisEnd / 160);
      const ticks = Array.from({ length: Math.ceil(axisEnd / step) }, (_, index) => {
        const at = index * step;
        return `<span class="story-tick ${at % 1 ? 'is-minor' : ''}" style="left:${at * scale}px">${at % 1 ? '' : at + 's'}</span>`;
      }).join('');
      const clip = (start, finish, title, type, editable) => {
        if (finish <= start) return '';
        const attributes = `class="call-clip call-${type}" style="left:${start * scale}px;width:${(finish - start) * scale}px" title="${title}"`;
        return editable ? `<button type="button" ${attributes} data-call-clip="${editable}" aria-pressed="${editable === selectedClip}">${title}</button>`
          : `<div ${attributes}>${title}</div>`;
      };
      const marker = (at, key, label) => `<button type="button" class="call-marker" style="left:${at * scale}px" data-call-marker="${key}" data-at="${at}" aria-label="${label} ${at.toFixed(1)} 秒" title="${label} ${at.toFixed(1)} 秒"></button>`;
      const picture = segments.map(({ start, end, id, type, props }) => {
        if (type === 'incoming') return clip(start, end, '来电提醒', 'ring', id);
        if (type === 'ended') return clip(start, end, '挂断', 'tail', id);
        return clip(start, end, props.connectedMode === 'video' ? '视频通话' : '语音通话', 'talk', id);
      }).join('');
      const sounds = CallModel.audio(call, 0, end).map(item => clip(item.start, item.end,
        { ring: '铃声', end: '结束音', voice: '对白', video: '视频原声' }[item.kind],
        { ring: 'ring', end: 'tail', voice: 'talk', video: 'talk' }[item.kind])).join('');
      track.innerHTML = `<div class="story-ruler" aria-label="通话时间标尺">${ticks}</div>
        <div class="call-lane">${picture}</div><div class="call-lane call-audio-lane">${sounds}</div>
        ${segments.filter(clip => clip.type !== 'ended').map(clip => marker(clip.end, clip.id, clip.type === 'incoming' ? (clip.answers ? '接听' : '来电结束') : '通话结束')).join('')}
        <div class="story-export-end" style="left:${end * scale}px" aria-hidden="true"></div>
        <div id="callPlayhead" aria-hidden="true"></div>`;
    }
    $('#timelineTitle').textContent = '通话时间轴';
    $('#timelineHint').textContent = end ? '点击定位 · 在播放头拆分或插入 · ' + end.toFixed(1) + ' 秒' : '从素材区插入片段';
    $('#deleteCallClip').disabled = !selectedClip;
    $('#restoreCallHangup').hidden = call.hangup || call.clips.at(-1)?.type !== 'connected';
    playhead();
  }

  function playhead() {
    const line = $('#callPlayhead');
    if (!active() || !line) return;
    line.style.transform = 'translateX(' + time * scale + 'px)';
    const point = position(time);
    $('#splitCallClip').disabled = point.phase === 'empty' || point.phase === 'ended' ||
      CallModel.round(time - point.start) < CallModel.minimum ||
      CallModel.round(point.end - time) < CallModel.minimum || settings().clips.length >= CallModel.maxClips;
  }

  function visual(at) {
    const point = position(at);
    const call = point.call ?? settings();
    const incomingImage = ProjectMedia.find(call.incomingImage)?.image;
    const incomingVideo = ProjectMedia.find(call.incomingVideo)?.thumb;
    const incomingPortrait = call.incomingMode === 'video' ? incomingVideo : incomingImage;
    let portrait = '';
    if (point.phase === 'incoming') {
      portrait = incomingPortrait || (call.incomingMode === 'image' && !call.incomingImage ? 'assets/call-demo.jpg' : '');
    } else if (point.phase !== 'empty') {
      if (call.connectedMode === 'video') portrait = ProjectMedia.find(call.connectedVideo)?.thumb || '';
      else portrait = ProjectMedia.find(call.connectedImage)?.image || incomingImage || incomingPortrait ||
        (call.incomingMode === 'image' && !call.incomingImage && !call.connectedImage ? 'assets/call-demo.jpg' : '');
    }
    return { call, point, portrait, sourceTime: point.sourceTime };
  }

  function render(c, at, hideTimer = false) {
    const { call, point, portrait, sourceTime } = visual(at);
    const paintVideo = () => {
      if (!point.video || !ProjectMedia.source(point.video)) return false;
      let frame = videoFrames.get(c);
      if (!frame) {
        const buffer = document.createElement('canvas');
        buffer.width = 1080;
        buffer.height = 1920;
        frame = { buffer, context: buffer.getContext('2d'), ready: false };
        videoFrames.set(c, frame);
      }
      // Capture only usable frames so a pending seek can keep the last visible video image.
      if (ProjectMedia.paint(frame.context, point.video, playing || exporting ? null : sourceTime)) frame.ready = true;
      if (frame.ready) c.drawImage(frame.buffer, 0, 0);
      return frame.ready;
    };
    if (!point.video) videoFrames.delete(c);
    CallChrome.render(c, hideTimer ? {...call,hideTimer} : call, point, portrait, paintVideo);
  }

  function connectedUi(at, {hideTimer=false}={}) {
    const point = position(at);
    // Export the layout being edited, even during the ringtone or with no
    // connected segment inserted. Only use the playhead on that same clip.
    const clip = inspectorType === 'connected' ? inspected()
      : point.phase === 'connected' ? point
      : plan().segments.find(clip=>clip.type==='connected');
    const call = { ...settings(), ...clip?.props,hideTimer };
    const offset = point.phase === 'connected' && point.id === clip?.id ? point.offset : 0;
    const video = call.connectedMode === 'video';
    const label = video
      ? '视频 · ' + cardOptions.videoLayout.find(([id])=>id===call.videoLayout)[1]
      : '语音 · ' + cardOptions.voiceLayout.find(([id])=>id===call.voiceLayout)[1];
    return {
      label,
      paint: context => CallChrome.render(context,call,{phase:'connected',offset},null,null,{uiOnly:true}),
      overlay(range,{timerOnly=false}={}){
        // Movie ranges are project time. When no connected shot has been
        // inserted, the configured connected duration becomes a virtual shot.
        const from=clip?.start??0, to=clip?.end??call.talk;
        const start=range?Math.max(from,range.start):from;
        const end=range?Math.min(to,range.end):to;
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)
          throw Error('导出范围未包含所选通话片段，请调整起止时间');
        const sourceOffset=clip?.from??0;
        return {start,end,paint(c,t){
          const offset=sourceOffset+Math.max(0,t-from);
          if(timerOnly){c.clearRect(0,0,1080,1920);CallChrome.timer(c,call,offset);}
          else CallChrome.render(c,call,{phase:'connected',offset},null,null,{uiOnly:true});
        }};
      },
    };
  }

  function stopSound() {
    sound?.pause();
    sound = undefined;
    soundClip = undefined;
  }

  function stopMedia() {
    stopSound();
    previewTransition = undefined;
    previewKey = undefined;
  }

  function seek(at) {
    const { point, sourceTime } = visual(at);
    if (point.video) return ProjectMedia.seek(point.video, sourceTime);
    return Promise.resolve();
  }

  function guard(current, next) {
    const upcoming = position(next);
    if (!upcoming.video) return next;
    const key = upcoming.id + ':' + upcoming.video;
    if (key === previewKey) return next;
    if (previewTransition) return current;
    const boundary = Math.max(current, upcoming.start);
    ProjectMedia.pause();
    stopSound();
    const job = seek(boundary);
    previewTransition = job;
    job.then(() => {
      if (previewTransition !== job) return;
      previewTransition = undefined;
      previewKey = key;
      time = boundary;
      sync();
    }).catch(error => {
      if (previewTransition !== job) return;
      stop();
      toast(error.message);
    });
    return current;
  }

  function effect(kind) {
    effects ??= Object.fromEntries(Object.entries(effectSources).map(([id, src]) => [id, new Audio(src)]));
    return effects[kind];
  }

  function syncMedia(at, play, recording = false) {
    const { call, point, sourceTime } = visual(at);
    if (previewTransition && play && !recording) return;
    if (point.video) {
      const length = ProjectMedia.find(point.video)?.length ?? 0;
      const moving = play && point.phase !== 'ended' && sourceTime < length;
      ProjectMedia.sync(point.video, sourceTime, moving, recording, point.phase !== 'connected');
    } else {
      BackgroundMedia.pause();
      StoryMedia.pause();
      ProjectMedia.pause();
    }
    if (!play || recording) { stopSound(); return; }
    const audio = point.phase === 'incoming' && call.effects ? effect('ring') :
      point.phase === 'ended' && call.effects ? effect('end') :
      point.phase === 'connected' && call.connectedMode === 'voice' ? ProjectMedia.sound(call.voice) : null;
    if (!audio) { stopSound(); return; }
    const changed = sound !== audio || soundClip !== point.id;
    if (changed) { stopSound(); sound = audio; soundClip = point.id; }
    audio.loop = point.phase === 'incoming';
    audio.muted = false;
    audio.playbackRate = playbackSpeed();
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      const at = audio.loop ? point.offset % audio.duration : point.offset;
      if (!audio.loop && at >= audio.duration) { audio.pause(); return; }
      if (changed || Math.abs(at - audio.currentTime) > .23) audio.currentTime = at;
    }
    if (audio.paused) audio.play().catch(() => {});
  }

  function ready(start, end, forExport = false) {
    if (!plan().end) throw Error('请先在素材区插入来电提醒或通话');
    const still = start === end;
    const clips = still ? [position(start)] : plan().segments.filter(clip => clip.start < end && start < clip.end);
    const required = [];
    for (const clip of clips) {
      const call = { ...settings(), ...clip.props };
      if (clip.type === 'incoming' && call.incomingMode === 'video') required.push(['来电视频', call.incomingVideo, 'video']);
      if (clip.type !== 'incoming' && call.connectedMode === 'video') required.push(['通话视频', call.connectedVideo, 'video']);
      if (!still && clip.type === 'connected' && call.connectedMode === 'voice' && call.voice) required.push(['语音对白', call.voice, 'audio']);
    }
    for (const [name, id, type] of required) {
      if (!id && !forExport) continue;
      if (!id || ProjectMedia.find(id)?.type !== type || !ProjectMedia.source(id)) throw Error('请在素材区导入并选择' + name);
    }
  }

  async function exportMovie(picture, start, end, copyVideo) {
    $('#exportStatus').textContent = '正在本机合成 MP4 画面和声音…';
    const encoder = await BackgroundMedia.engine();
    if (cancelled) return null;
    activeEncoder = encoder;
    const paths = [];
    const write = async (name, bytes) => {
      paths.push(name);
      await encoder.writeFile(name, bytes);
    };
    const output = 'call-export.mp4';
    const input = picture.type === 'video/mp4' ? 'call-picture.mp4' : 'call-picture.webm';
    try {
      await write(input, new Uint8Array(await picture.arrayBuffer()));
      const args = ['-i', input, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'];
      const filters = [];
      const tracks = ['[1:a]'];
      const sources = new Map();
      for (const item of CallModel.audio(settings(), start, end)) {
        if (cancelled) return null;
        const key = item.id ? 'media:' + item.id : 'effect:' + item.kind;
        if (!sources.has(key)) {
          const blob = item.id ? ProjectMedia.source(item.id) : await fetch(effectSources[item.kind]).then(response => {
            if (!response.ok) throw Error('无法读取通话提示音');
            return response.blob();
          });
          if (!blob) throw Error('通话素材缺失，请重新导入');
          const filename = 'call-source-' + sources.size;
          await write(filename, new Uint8Array(await blob.arrayBuffer()));
          sources.set(key, item.kind !== 'video' || await BackgroundMedia.hasAudio(encoder, filename) ? filename : null);
        }
        const filename = sources.get(key);
        if (!filename) continue;
        if (item.loop) args.push('-stream_loop', '-1');
        if (!item.loop && item.offset > 0) args.push('-ss', String(item.offset));
        args.push('-i', filename);
        const index = tracks.length + 1;
        const name = '[calla' + index + ']';
        const delay = Math.round(item.delay * 1000);
        filters.push('[' + index + ':a]atrim=start=' + (item.loop ? item.offset : 0) + ':duration=' + item.length +
          ',asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,adelay=' + delay + ':all=1' + name);
        tracks.push(name);
      }
      if (tracks.length > 1) {
        filters.push(tracks.join('') + 'amix=inputs=' + tracks.length + ':duration=first:normalize=0,alimiter=limit=.95[a]');
        args.push('-filter_complex', filters.join(';'), '-map', '0:v:0', '-map', '[a]');
      } else args.push('-map', '0:v:0', '-map', '1:a:0');
      args.push(...(copyVideo ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '1']));
      args.push('-c:a', 'aac', '-b:a', '160k', '-t', String(end - start), '-movflags', '+faststart', '-y', output);
      paths.push(output);
      const result = await encoder.exec(args);
      if (cancelled) return null;
      if (result !== 0) throw Error('MP4 编码失败，请缩短片段或改用 720p 后重试');
      return new Blob([await encoder.readFile(output)], { type: 'video/mp4' });
    } finally {
      if (activeEncoder === encoder) {
        activeEncoder = null;
        await Promise.allSettled(paths.map(path => encoder.deleteFile(path)));
      }
    }
  }

  return { incomingLayouts:cardOptions.incomingLayout, active, reset, editor, refreshSources, selectedType:()=>selected()?.type, hasClip, insertClip, setAsset, attach, timeline, playhead,
    plan, position, visual, render, connectedUi, stopMedia, syncMedia, seek, guard, ready, exportMovie };
})();
