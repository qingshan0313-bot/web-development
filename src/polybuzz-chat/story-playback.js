'use strict';

const StoryPlayback = (() => {
  const active = () => state.module === 'chat' && (ProjectMedia.active() || !!(state.story?.a || state.story?.pauses.length));
  function plan() {
    if (ProjectMedia.active()) return ProjectMedia.plan();
    const start = Number(state.videoSettings?.start) || 0;
    const length = BackgroundMedia.loaded ? BackgroundMedia.length : Number(state.videoSettings?.end) || 0;
    return StoryModel.build(state.story || { pauses: [] }, start,
      BackgroundMedia.duration() || (length ? length - start : legacyTotal()), length);
  }

  function position(t) {
    const timeline=plan();
    if(endHold()&&t>=timeline.duration)t=Math.max(0,timeline.duration-.001);
    if (ProjectMedia.active() && (t>timeline.duration || !timeline.segments.length)) {
      return { kind:'gap',start:timeline.duration,end:Infinity,source:0 };
    }
    return StoryModel.at(timeline,t);
  }
  function overlays(duration) {
    return (state.story?.overlays || []).flatMap(pause => {
      const end = Math.min(duration, pause.at + pause.duration);
      if (end <= pause.at) return [];
      return [{ kind:'pause', id:pause.id, pause, start:pause.at, end, overlay:true }];
    });
  }

  function overlayAt(t, duration, plainText = false) {
    const segment = overlays(duration).findLast(item =>
      Boolean(item.pause.plainText) === plainText && t >= item.start && t < item.end);
    if (!segment) return null;
    return { ...segment, offset:t-segment.start };
  }

  function muteRanges(duration) {
    return overlays(duration).filter(item => item.pause.mute || item.pause.design?.audioMode==='mute').map(({start,end}) => ({ start,end }));
  }

  function muteFilter(start, end) {
    const ranges = muteRanges(end).filter(range => range.end > start);
    const ducks=overlays(end).filter(s=>s.pause.design?.audioMode==='duck'&&s.end>start);
    if(ducks.length){const term=ducks.map(s=>'gte(t,'+Math.max(0,s.start-start)+')*lt(t,'+(s.end-start)+')').join('+');const silent=ranges.map(s=>'gte(t,'+Math.max(0,s.start-start)+')*lt(t,'+(s.end-start)+')').join('+')||'0';return ['-af',"volume='if("+silent+",0,if("+term+",0.2,1))':eval=frame"];}
    if (!ranges.length) return [];
    const expression = ranges.map(range =>
      'gte(t,' + Math.max(0, range.start - start) + ')*lt(t,' + (range.end - start) + ')').join('+');
    return ['-af', "volume=0:enable='" + expression + "'"];
  }

  let lastSegment = null;
  let previewSeek = null;
  let pendingSegment = null;
  function guardPlayback(t, next) {
    if (!active()) return next;
    if(endHold()&&next>=contentDuration())return next;
    const current = position(next);
    const key = current.kind + ':' + (current.start ?? 0);
    if (lastSegment === key) return next;
    if (previewSeek && pendingSegment === key) return t;
    pendingSegment = key;
    const boundary = t <= current.start ? current.start : t;
    BackgroundMedia.pause();
    StoryMedia.pause();
    ProjectMedia.pause();
    const job = seek(boundary);
    previewSeek = job;
    job.then(() => {
      if (previewSeek !== job) return;
      lastSegment = key;
      previewSeek = null;
      time = boundary;
      sync(time, playing);
    }).catch(error => {
      if (previewSeek !== job) return;
      stop();
      toast(error.message);
    }).finally(() => { if (previewSeek === job) previewSeek = null; });
    return t;
  }

  function resetPlayback() {
    frozenAudio?.pause();
    lastSegment = pendingSegment = previewSeek = null;
  }
  let frozenAudio=null,frozenFile=null,frozenURL=null;
  function syncFrozen(point,play,recording){
    const p=point.pause,d=p.design;
    if(!d||d.audioMode==='mute'||!play||recording){frozenAudio?.pause();return;}
    const file=ProjectMedia.active()?ProjectMedia.source(point.assetId):BackgroundMedia.sourceFile;
    if(!file){frozenAudio?.pause();return;}
    if(file!==frozenFile){frozenAudio?.pause();if(frozenURL)URL.revokeObjectURL(frozenURL);frozenFile=file;frozenURL=URL.createObjectURL(file);frozenAudio=new Audio(frozenURL);}
    const at=point.source+point.offset;
    if(Number.isFinite(frozenAudio.duration)&&at>=frozenAudio.duration){frozenAudio.pause();return;}
    frozenAudio.volume=d.audioMode==='duck'?.2:1;
    frozenAudio.playbackRate=playbackSpeed();
    if(Math.abs(frozenAudio.currentTime-at)>.16)frozenAudio.currentTime=at;
    frozenAudio.play().catch(()=>{});
  }
  function sync(t, play, recording = false) {
    if (!recording && play && previewSeek) return;
    if(endHold()&&t>=contentDuration()){t=Math.max(0,contentDuration()-.001);play=false;}
    const mute = muteRanges(Infinity).some(range => t >= range.start && t < range.end);
    const volume=overlays(Infinity).some(s=>s.pause.design?.audioMode==='duck'&&t>=s.start&&t<s.end)?.2:1;
    if (!active()) {
      StoryMedia.pause();
      BackgroundMedia.sync(t, play, recording, mute,volume);
      return;
    }
    const point = position(t);
    if(point.kind==='pause')syncFrozen(point,play,recording);else frozenAudio?.pause();
    if (ProjectMedia.active()) return ProjectMedia.sync(point.assetId,point.source,play&&point.kind==='clip',recording,mute,volume);
    if (point.kind === 'b') {
      BackgroundMedia.pause();
      StoryMedia.sync(point.source, play, recording, mute,volume);
    } else {
      StoryMedia.pause();
      BackgroundMedia.syncSource(point.source, play && point.kind === 'a', recording, mute,volume);
    }
  }

  async function seek(t) {
    if (!active()) return BackgroundMedia.seek(endHold()?Math.min(t,Math.max(0,contentDuration()-.001)):t);
    const point = position(t);
    if (ProjectMedia.active()) return ProjectMedia.seek(point.assetId,point.source);
    if (point.kind === 'b') return StoryMedia.seek(point.source);
    return BackgroundMedia.seekSource(point.source);
  }

  function checkAssets(start, end) {
    if (!active()) return;
    const { segments, cut } = plan();
    if (ProjectMedia.active()) {
      const missing=segments.find(segment=>segment.assetId&&segment.start<=end&&segment.end>start&&ProjectMedia.find(segment.assetId)?.type!=='image'&&!ProjectMedia.source(segment.assetId));
      if(missing) throw Error('请在素材区重新导入原视频：'+(ProjectMedia.find(missing.assetId)?.name||'视频'));
      return;
    }
    if (state.videoName && !BackgroundMedia.loaded) throw Error('请重新选择视频 A 原文件');
    const needsB = segments.some(segment => segment.kind === 'b' && segment.start <= end && segment.end >= start);
    if (cut?.after === 'b' && (!state.story.b || needsB && !StoryMedia.loaded())) throw Error('请先载入视频 B');
  }

  let backgroundCanvas;
  let hasBackgroundFrame = false;
  let backgroundOwner = null;
  function backgroundFrame(point,realtime=false) {
    if (backgroundOwner !== state) {
      hasBackgroundFrame = false;
      backgroundOwner = state;
    }
    if(point?.kind==='gap'||(ProjectMedia.active()? !point?.assetId :
      point?.kind==='b'? !state.story?.b : !state.videoName&&!BackgroundMedia.loaded)) {
      hasBackgroundFrame=false;
      return {image:null,ready:true};
    }
    const tolerance=(playing||realtime) ? .16 : .02;
    const at=point?.source;
    const accept=video=>!video.seeking&&(at==null||
      Math.abs(video.currentTime-Math.min(at,video.duration-.001))<=tolerance);
    backgroundCanvas??=Object.assign(document.createElement('canvas'),{width:1080,height:1920});
    const context=backgroundCanvas.getContext('2d',{alpha:false});
    const ready=ProjectMedia.active()?ProjectMedia.paint(context,point.assetId,at,tolerance):
      point?.kind==='b'?StoryMedia.paint(context,accept):BackgroundMedia.paint(context,accept);
    if(ready)hasBackgroundFrame=true;
    return {image:hasBackgroundFrame&&(!exporting||ready)?backgroundCanvas:null,ready};
  }

  function wrapped(c, value, x, y, width, size, color) {
    const rows = wrap(c, value, width, size);
    c.textAlign = 'center';
    rows.forEach((row, i) => text(c, row, x, y + i * size * 1.22, size, color, '500'));
    return rows.length * size * 1.22;
  }

  function geometry(pause) {
    return {
      prompt: { x: 540 + (pause.promptX ?? 0), y: 515 + (pause.promptY ?? 0) },
      options: { x: 540 + (pause.optionsX ?? 0), y: 785 + (pause.optionsY ?? 0) },
      result: { x: 540 + (pause.resultX ?? 0), y: 1050 + (pause.resultY ?? 0) }
    };
  }

  function renderPause(c, point, o, hit) {
    const p = point.pause;
    if(p.design&&!p.plainText)return InteractionDesign.render(c,point,o,hit);
    if (p.plainText) {
      const g = geometry(p).prompt;
      c.save();
      const height = wrapped(c, p.prompt, g.x, g.y, 860, 59, '#fff');
      c.restore();
      hit?.({ group:'prompt', pause:p, x:g.x-430, y:g.y-60, w:860, h:height+20 });
      return;
    }
    const cue = StoryModel.cues(p);
    const phase = point.offset;
    const fade = (start, duration) => easeOut((phase - start) / duration);
    const duration = point.overlay ? point.end - point.start : p.duration;
    const exit = p.after === 'end' ? 1 : 1 - fade(duration - .24, .24);
    const result = p.mode === 'choose' && p.result !== 'none';
    const hideChoices = result ? 1 - fade(cue.result - .24, .24) : 1;
    const selection = p.mode === 'choose' && phase >= cue.click;
    const g = geometry(p);
    c.save();
    if (!o.transparent) {
      c.fillStyle = 'rgba(0,0,0,' + p.shade * fade(0, .24) * exit + ')';
      c.fillRect(0, 0, 1080, 1920);
    }
    c.beginPath();
    c.rect(0, o.nav ? 140 : 25, 1080, (o.input ? chatInputRestingBase() : 1900) - (o.nav ? 140 : 25));
    c.clip();
    if (p.prompt && phase >= cue.prompt && hideChoices > 0) {
      const alpha = fade(cue.prompt, .26);
      c.globalAlpha = alpha * exit * hideChoices;
      const y = g.prompt.y + 18 * (1 - alpha);
      const height = wrapped(c, p.prompt, g.prompt.x, y, 860, 59, '#fff');
      hit?.({ group: 'prompt', pause:p, x: g.prompt.x - 430, y: y - 60, w: 860, h: height + 20 });
    }
    if (p.mode !== 'text' && phase >= cue.options && hideChoices > 0) {
      let y = g.options.y;
      p.options.forEach((option, i) => {
        const alpha = fade(cue.options + i * .095, .24);
        const rows = wrap(c, option, 710, 44);
        const height = Math.max(112, rows.length * 54 + 42);
        const chosen = selection && i === p.selected;
        c.save();
        c.globalAlpha = alpha * exit * hideChoices * (selection && !chosen ? 1 - .65 * fade(cue.click, .22) : 1);
        c.translate(g.options.x, y + height / 2);
        const press = chosen ? Math.max(0, 1 - Math.abs((phase - cue.click - .09) / .14)) : 0;
        c.scale(1 - .055 * press, 1 - .055 * press);
        rr(c, -428, -height / 2, 856, height, 34, chosen ? '#c8f3dc' : '#312940');
        c.textAlign = 'center';
        rows.forEach((row, index) => text(c, row, 0, (index - (rows.length - 1) / 2) * 54 + 15, 44, chosen ? '#20372c' : '#fff', '500'));
        c.restore();
        y += height + 26;
      });
      if (p.options.length) hit?.({ group: 'options', pause:p, x: g.options.x - 428, y: g.options.y, w: 856, h: y - g.options.y - 26 });
    }
    if (result && phase >= cue.result) {
      const alpha = fade(cue.result, .28);
      c.globalAlpha = alpha * exit;
      c.translate(g.result.x, g.result.y);
      c.scale(.94 + .06 * alpha, .94 + .06 * alpha);
      const correct = p.result === 'correct';
      const height = wrapped(c, (correct ? '✓  ' : '×  ') + (p.feedback || (correct ? 'Correct answer' : 'Wrong answer')), 0, 0, 900, 64, correct ? '#d1f8df' : '#ffd5e0');
      hit?.({ group: 'result', pause:p, x: g.result.x - 450, y: g.result.y - 66, w: 900, h: height + 22 });
    }
    c.restore();
    if (o.nav) chatHeader(c,o.chromeStyle,o.avatars);
    if (o.input) chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);
  }

  async function exportAudio(picture, start, end) {
    if (!active()) return BackgroundMedia.addExportAudio(picture, start, end, muteFilter(start,end));
    const parts = plan().segments.flatMap(segment => {
      const from = Math.max(start, segment.start);
      const to = Math.min(end, segment.end);
      if(to<=from)return [];
      const source=segment.source+from-segment.start;
      const frozen=segment.pause?.design&&segment.pause.design.audioMode!=='mute';
      const kind=segment.kind==='clip'||frozen&&ProjectMedia.active()?segment.assetId:frozen?'a':segment.kind;
      return [{kind:(segment.kind==='clip'||frozen)&&ProjectMedia.find(kind)?.length<=source?'gap':kind,source,duration:to-from,volume:segment.pause?.design?.audioMode==='duck'?.2:1}];
    });
    const files = ProjectMedia.active()
      ? Object.fromEntries([...new Set(parts.filter(part=>part.kind!=='pause').map(part=>part.kind))].map(id=>[id,ProjectMedia.source(id)]))
      : { a: BackgroundMedia.sourceFile, b: StoryMedia.sourceFile() };
    if (!parts.some(part => files[part.kind])) return picture;
    const encoder = await BackgroundMedia.engine();
    if (cancelled) return picture;
    activeEncoder = encoder;
    const names = [];
    const write = async (name, data) => {
      names.push(name);
      await encoder.writeFile(name, data);
    };
    const run = async (args, message) => {
      if (await encoder.exec(args) !== 0) throw Error(message);
    };
    const hasAudio = new Set();
    const extension = picture.type === 'video/mp4' ? 'mp4' : 'webm';
    const input = 'story-picture.' + extension;
    const output = 'story-output.' + extension;
    try {
      for (const [kind, file] of Object.entries(files)) {
        if (!file || !parts.some(part => part.kind === kind)) continue;
        await write('story-' + kind, new Uint8Array(await file.arrayBuffer()));
        if (await BackgroundMedia.hasAudio(encoder,'story-' + kind)) hasAudio.add(kind);
      }
      if (!hasAudio.size || cancelled) return picture;
      const clips = [];
      for (const [index, part] of parts.entries()) {
        if (cancelled) return picture;
        $('#exportStatus').textContent = '正在合成原声与暂停静音 · ' + (index + 1) + ' / ' + parts.length;
        const wav = 'story-audio-' + index + '.wav';
        names.push(wav);
        const from = hasAudio.has(part.kind) ? ['-ss', String(part.source), '-i', 'story-' + part.kind, '-map', '0:a:0', '-af', 'apad,volume='+part.volume]
          : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'];
        await run([...from, '-t', String(part.duration), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', '-y', wav], '音轨片段生成失败');
        clips.push(wav);
      }
      await write('story-audio.txt', new TextEncoder().encode(clips.map(name => "file '" + name + "'").join('\n')));
      await write(input, new Uint8Array(await picture.arrayBuffer()));
      names.push(output);
      await run(['-i', input, '-f', 'concat', '-safe', '0', '-i', 'story-audio.txt', '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', extension === 'mp4' ? 'aac' : 'libopus', ...muteFilter(start,end), '-t', String(end - start), '-y', output], '无法合并视频和原声');
      return new Blob([await encoder.readFile(output)], { type: picture.type });
    } finally {
      if (activeEncoder === encoder) {
        await Promise.allSettled(names.map(name => encoder.deleteFile(name)));
        activeEncoder = null;
      }
    }
  }

  return { active, plan, position, overlays, overlayAt, sync, seek, waiting:()=>!!previewSeek, guardPlayback, resetPlayback, checkAssets, backgroundFrame, renderPause, exportAudio };
})();
