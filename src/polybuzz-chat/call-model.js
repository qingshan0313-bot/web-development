'use strict';

const CallModel = (() => {
  const tail = 0.5;
  const minimum = 0.1;
  const maxClips = 80;
  const types = ['incoming', 'connected'];
  const fields = {
    incoming: ['incomingLayout', 'incomingMode', 'incomingImage', 'incomingVideo'],
    connected: ['voiceLayout', 'videoLayout', 'connectedMode', 'connectedVideo', 'connectedImage', 'voice'],
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const round = value => Math.round(value * 100) / 100;
  const asset = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value) ? value : '';
  const choice = (value, options) => options.includes(value) ? value : options[0];
  const limit = type => type === 'incoming' ? 15 : 120;
  const duration = (value, fallback, type) => Number.isFinite(value) ? round(clamp(value, minimum, limit(type))) : fallback;
  const pick = (values, type) => Object.fromEntries(fields[type].map(key => [key, values[key]]));

  function preferences(input) {
    return {
      incomingLayout: choice(input.incomingLayout ?? input.layout, ['full', 'banner', 'minimal']),
      voiceLayout: choice(input.voiceLayout ?? (input.layout === 'minimal' ? 'minimal' : 'standard'), ['standard', 'minimal']),
      videoLayout: choice(input.videoLayout, ['top', 'bottom', 'two-rows', 'messenger']),
      incomingMode: choice(input.incomingMode, ['image', 'video']),
      connectedMode: choice(input.connectedMode, ['voice', 'video']),
      incomingImage: asset(input.incomingImage),
      incomingVideo: asset(input.incomingVideo),
      connectedVideo: asset(input.connectedVideo),
      connectedImage: asset(input.connectedImage),
      voice: asset(input.voice),
    };
  }

  const defaultDuration = (config, type) => type === 'incoming' ? config.ring : config.talk;
  const makeClip = (config, type, id) => ({ id, type, length: defaultDuration(config, type), from: 0, props: pick(config, type) });

  function normalize(value) {
    const input = value && typeof value === 'object' ? value : {};
    const config = {
      name: typeof input.name === 'string' ? input.name.slice(0, 60) : 'Ethan',
      ...preferences(input),
      ring: duration(input.ring, 1.7, 'incoming'),
      talk: duration(input.talk, 6, 'connected'),
      effects: input.effects !== false,
      ringMotion: input.ringMotion !== false,
      showBrand: input.showBrand !== false,
      hangup: input.hangup !== false,
    };
    const legacy = Array.isArray(input.clips)
      ? types.filter(type => input.clips.includes(type))
      : types.includes(input.sequence) ? [input.sequence] : types;
    if (!Array.isArray(input.clips) || input.clips.every(item => typeof item === 'string')) {
      return { ...config, clips: legacy.map((type, index) => makeClip(config, type, 'clip-' + index)) };
    }
    const seen = new Set();
    const clips = input.clips.slice(0, maxClips).flatMap((item, index) => {
      if (!item || !types.includes(item.type)) return [];
      let id = asset(item.id) || 'clip-' + index;
      let duplicate = 0;
      while (seen.has(id) || id === 'hangup') id = 'clip-' + index + '-' + duplicate++;
      seen.add(id);
      return [{
        id, type: item.type, length: duration(item.length, defaultDuration(config, item.type), item.type),
        from: Number.isFinite(item.from) ? round(clamp(item.from, 0, 3600)) : 0,
        props: pick(preferences({ ...config, ...item.props }), item.type),
      }];
    });
    return { ...config, clips };
  }

  function plan(config) {
    let end = 0;
    let incoming;
    const segments = config.clips.map((clip, index) => {
      const start = end;
      end = round(start + clip.length);
      if (clip.type === 'incoming') incoming = clip.props;
      const following = config.clips[index + 1];
      const answers = clip.type === 'incoming' && following?.type === 'connected';
      return {
        ...clip, start, end, answers,
        props: { ...incoming, ...clip.props, ...(answers ? { connectedMode: following.props.connectedMode } : {}) },
      };
    });
    const last = segments.at(-1);
    if (config.hangup && last?.type === 'connected') {
      end = round(last.end + tail);
      segments.push({ ...last, id: 'hangup', type: 'ended', start: last.end, end });
    }
    return { segments, end };
  }

  function position(config, at, timeline = plan(config)) {
    if (!timeline.end) return { phase: 'empty', start: 0, end: 0, offset: 0, sourceTime: 0, video: '' };
    const t = clamp(at, 0, timeline.end - .000001);
    const segment = timeline.segments.find(clip => t < clip.end);
    const call = { ...config, ...segment.props };
    const offset = t - segment.start;
    return {
      ...segment, phase: segment.type, call,
      remaining: segment.length - offset,
      offset: segment.type === 'ended' ? offset : segment.from + offset,
      sourceTime: segment.from + (segment.type === 'ended' ? Math.max(0, segment.length - .04) : offset),
      video: segment.type === 'incoming'
        ? (call.incomingMode === 'video' ? call.incomingVideo : '')
        : (call.connectedMode === 'video' ? call.connectedVideo : ''),
      pressed: segment.answers && offset >= segment.length - .16,
    };
  }

  // Follow the authored clip clock so scrubbing, preview and exports agree.
  function ringPulse(point, enabled = true) {
    if (!enabled || point.phase !== 'incoming' || point.pressed ||
        !Number.isFinite(point.offset) || !Number.isFinite(point.remaining)) return null;
    const t = Math.max(0, point.offset) % 1.92;
    const second=t>=.72;
    const burst=t-(second ? .72 : .07);
    if(burst<=0||burst>=.46)return null;
    const settle=clamp(point.remaining/.20,0,1);
    // A little initial nudge, one rebound and a softer return; the next
    // impulse is weaker and separated by a noticeably longer quiet gap.
    const attack=1-Math.exp(-burst*40);
    const release=Math.max(0,1-burst/.37)**1.7;
    const x=(second?9:13)*Math.sin(burst*2*Math.PI*4.2)*attack*release*settle;
    const spread=clamp((burst-.06)/.4,0,1);
    return {x,spread,settle};
  }
  function ringShake(point,enabled){
    return ringPulse(point,enabled)?.x??0;
  }

  function split(config, segment, at, id) {
    if (!segment || segment.type === 'ended' || config.clips.length >= maxClips) return null;
    const length = round(at - segment.start);
    if (length < minimum || round(segment.length - length) < minimum) return null;
    const index = config.clips.findIndex(clip => clip.id === segment.id);
    if (index < 0) return null;
    const original = config.clips[index];
    const left = { ...original, length };
    const right = { ...original, id, length: round(original.length - length), from: round(original.from + length) };
    const clips = [...config.clips];
    clips.splice(index, 1, left, right);
    return { clips, index: index + 1 };
  }

  function insert(config, type, at, id, splitId) {
    const { segments } = plan(config);
    const segment = segments.find(clip => at < clip.end);
    const cut = config.clips.length < maxClips - 1 ? split(config, segment, at, splitId) : null;
    const clips = cut?.clips ?? [...config.clips];
    if (clips.length >= maxClips) return null;
    let index = cut?.index ?? clips.findIndex(clip => clip.id === segment?.id);
    if (index < 0) index = clips.length;
    else if (!cut && at - segment.start > segment.end - at) index++;
    clips.splice(index, 0, makeClip(config, type, id));
    return clips;
  }

  function audio(config, start, end) {
    return plan(config).segments.filter(clip => clip.end > start && clip.start < end).flatMap(clip => {
      const call = { ...config, ...clip.props };
      let kind, id;
      if (clip.type === 'incoming') {
        if (!call.effects) return [];
        kind = 'ring';
      } else if (clip.type === 'ended') {
        if (!call.effects) return [];
        kind = 'end';
      } else {
        kind = call.connectedMode;
        id = kind === 'video' ? call.connectedVideo : call.voice;
        if (!id) return [];
      }
      return [{
        kind, id, start: clip.start, end: clip.end, loop: kind === 'ring',
        offset: (kind === 'end' ? 0 : clip.from) + Math.max(0, start - clip.start),
        delay: Math.max(0, clip.start - start),
        length: Math.min(end, clip.end) - Math.max(start, clip.start),
      }];
    });
  }

  return { clamp, round, minimum, maxClips, limit, normalize, plan, position, ringPulse, ringShake, split, insert, audio };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CallModel;
