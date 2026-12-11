'use strict';

const StoryModel = (() => {
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const number = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const round = n => Math.round(n * 100) / 100;

  function range(value, start, end) {
    const from = clamp(number(value?.start, start), 0, Math.max(0, end - .1));
    return { start: from, end: clamp(number(value?.end, end), from + .1, end) };
  }

  function minimum(pause) {
    if (pause.mode === 'choose') return pause.result === 'none' ? 1.7 : 2.4;
    return pause.mode === 'wait' ? 1.25 : .75;
  }

  function normalize(raw, includeOverlays = true) {
    if (!raw || typeof raw !== 'object') return undefined;
    const clean = { pauses: [] };
    if (Number.isFinite(raw.canvasDuration)) clean.canvasDuration = clamp(raw.canvasDuration, .1, 3600);
    for (const key of ['a', 'b']) {
      const media = raw[key];
      if (media && Number.isFinite(media.start) && Number.isFinite(media.end) && media.end > media.start) {
        clean[key] = { start: Math.max(0, media.start), end: Math.max(.1, media.end) };
        if (key === 'b') {
          clean.b.name = String(media.name || '').slice(0, 500);
          clean.b.length = Math.max(clean.b.end, number(media.length, clean.b.end));
          if (typeof media.key === 'string' && /^[\w-]{1,100}$/.test(media.key)) clean.b.key = media.key;
        }
      }
    }
    if (Array.isArray(raw.pauses)) clean.pauses = raw.pauses.slice(0, 30)
      .filter(p => p && Number.isFinite(p.at)).map((p, i) => {
        const item = {
          id: typeof p.id === 'string' && /^[\w-]{1,100}$/.test(p.id) ? p.id : 'pause-' + i,
          at: clamp(p.at, 0, 3600),
          duration: clamp(number(p.duration, 3), .75, 60),
          mode: ['text', 'wait', 'choose'].includes(p.mode) ? p.mode : 'choose',
          after: ['a', 'b', 'end'].includes(p.after) ? p.after : 'a',
          result: ['none', 'correct', 'wrong'].includes(p.result) ? p.result : 'none',
          prompt: String(p.prompt ?? '').slice(0, 240),
          options: Array.isArray(p.options) ? p.options.slice(0, 4).map(v => String(v).slice(0, 100)) : [],
          selected: clamp(Math.floor(number(p.selected, 0)), 0, 3),
          feedback: String(p.feedback ?? '').slice(0, 120),
          shade: clamp(number(p.shade, .45), 0, .85),
          cue: {}
        };
        if(p.design && typeof InteractionDesign!=='undefined') item.design=InteractionDesign.settings(p);
        for (const key of ['groupX','groupY','promptX', 'promptY', 'optionsX', 'optionsY', 'resultX', 'resultY'])
          if (Number.isFinite(p[key])) item[key] = clamp(p[key], -1080, 1080);
        for (const key of ['prompt', 'options', 'click', 'result'])
          if (Number.isFinite(p.cue?.[key])) item.cue[key] = clamp(p.cue[key], 0, 60);
        item.duration = Math.max(item.duration, minimum(item));
        return item;
      });
    clean.bMessages = Array.isArray(raw.bMessages) ? raw.bMessages.slice(0, 200)
      .filter(m => m && Number.isFinite(m.at) && m.at >= 0)
      .map(m => ({ text: String(m.text ?? ''), textLocales:m.textLocales, image:m.image, images:m.images, imageIndex:m.imageIndex, videoAsset:m.videoAsset, at: m.at, bubbleEnd: Number.isFinite(m.bubbleEnd)&&m.bubbleEnd>m.at?m.bubbleEnd:undefined, role: m.role === 'user' ? 'user' : 'char', speakerId: typeof m.speakerId==='string'?m.speakerId:undefined, mode: m.mode === 'type' ? 'type' : 'pop', typingDuration: Number.isFinite(m.typingDuration)&&m.typingDuration>0?m.typingDuration:undefined, cps: Math.max(1, Number(m.cps) || 14), type: ['image','video','voice'].includes(m.type)?m.type:'text' })) : [];
    const ids = new Set();
    clean.pauses.forEach((pause, index) => {
      while (ids.has(pause.id)) pause.id += '-' + index;
      ids.add(pause.id);
      if (pause.mode !== 'text' && !pause.options.length) pause.options = ['Continue'];
      pause.selected = Math.min(pause.selected, Math.max(0, pause.options.length - 1));
    });
    if (includeOverlays && Array.isArray(raw.overlays)) {
      const overlays = raw.overlays.slice(0, 30).filter(value => value && Number.isFinite(value.at));
      clean.overlays = normalize({ pauses: overlays }, false).pauses.map((item, index) => {
        const { plainText, mute } = overlays[index];
        return { ...item, after: item.design&&item.after==='end'?'end':'a', plainText: !!plainText, mute: !plainText && !!mute };
      });
    }
    return clean;
  }

  function build(story, baseStart, baseDuration, aLength) {
    const a = story.a && aLength >= .1 ? range(story.a, baseStart, aLength)
      : { start: baseStart, end: baseStart + baseDuration };
    const b = story.b;
    const segments = [];
    let time = 0;
    let source = a.start;
    let cut = null;
    function add(kind, sourceStart, length, pause) {
      if (length <= 1e-7) return;
      segments.push({ kind, source: sourceStart, start: time, end: time + length, pause });
      time += length;
    }
    const ordered = [...story.pauses].sort((left, right) => left.at - right.at);
    for (const pause of ordered) {
      if (pause.at < a.start || pause.at > a.end) continue;
      add('a', source, pause.at - source);
      add('pause', pause.at, Math.max(pause.duration, minimum(pause)), pause);
      source = pause.at;
      if (pause.after !== 'a') {
        cut = pause;
        break;
      }
    }
    if (!cut) add('a', source, a.end - source);
    if (cut?.after === 'b' && b) add('b', b.start, b.end - b.start);
    return { a, b, segments, duration: Math.max(.01, time), cut, baseStart };
  }

  function at(plan, time) {
    const t = clamp(time, 0, plan.duration);
    const segment = plan.segments.find(s => t < s.end) || plan.segments.at(-1);
    if (!segment) return { kind: 'a', source: plan.a.start, offset: 0 };
    const offset = clamp(t - segment.start, 0, segment.end - segment.start);
    return { ...segment, offset, source: segment.source + (segment.kind === 'pause' ? 0 : offset) };
  }

  function toTimeline(plan, kind, source) {
    if (kind === 'a' && plan.cut && source >= plan.cut.at) return null;
    const segment = plan.segments.find(s => s.kind === kind && source >= s.source && source < s.source + s.end - s.start);
    if (segment) return segment.start + source - segment.source;
    const last = plan.segments.at(-1);
    if (last?.kind === kind && Math.abs(source - (last.source + last.end - last.start)) < .00001) return last.end;
    return null;
  }

  function cues(pause) {
    if(pause.design && typeof InteractionDesign!=='undefined')return InteractionDesign.cues(pause);
    const duration = pause.duration;
    const result = clamp(pause.cue?.result ?? duration * .73, 1.54, Math.max(1.54, duration - .55));
    const clickLimit = pause.result === 'none' ? duration - .4 : result - .48;
    const click = pause.mode === 'choose' ? clamp(pause.cue?.click ?? duration * .52, .85, clickLimit) : duration;
    const options = pause.mode === 'text' ? duration : clamp(pause.cue?.options ?? .42, .23, click - .53);
    const prompt = clamp(pause.cue?.prompt ?? .12, 0, options - .15);
    return { prompt, options, click, result };
  }

  return { normalize, build, at, toTimeline, minimum, cues, clamp, round };
})();
