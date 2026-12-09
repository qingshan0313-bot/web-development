'use strict';

const StoryStrip = (() => {
  const cache = new WeakMap();

  async function thumbnails(file) {
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    const url = URL.createObjectURL(file);
    const canvas = document.createElement('canvas');
    canvas.width = 88;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    function ready(event, setup) {
      return new Promise((resolve, reject) => {
        const end = error => {
          clearTimeout(timer);
          video.removeEventListener(event, success);
          video.removeEventListener('error', fail);
          error ? reject(error) : resolve();
        };
        const success = () => end();
        const fail = () => end(Error('无法生成素材缩略图'));
        const timer = setTimeout(fail, 4000);
        video.addEventListener(event, success);
        video.addEventListener('error', fail);
        setup();
      });
    }
    try {
      await ready('loadeddata', () => { video.src = url; });
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const at = video.duration * i / 9;
        if (i) await ready('seeked', () => { video.currentTime = at; });
        const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
        const width = video.videoWidth * scale;
        const height = video.videoHeight * scale;
        ctx.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        frames.push({ at, url: canvas.toDataURL('image/jpeg', .65) });
      }
      return frames;
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }

  async function waveform(file) {
    if (!window.OfflineAudioContext || file.size > 32 * 1024 * 1024) return [];
    const audio = new OfflineAudioContext(1, 1, 8000);
    const buffer = await audio.decodeAudioData(await file.arrayBuffer());
    const data = buffer.getChannelData(0);
    return Array.from({length:240}, (_, i) => {
      const from = Math.floor(data.length * i / 240);
      const to = Math.floor(data.length * (i + 1) / 240);
      let peak = 0;
      for (let n = from; n < to; n += 2) peak = Math.max(peak, Math.abs(data[n]));
      return { at:buffer.duration * i / 240, peak };
    });
  }

  function prepare(file) {
    let entry = cache.get(file);
    if (!entry) {
      entry = { frames:[], peaks:[] };
      cache.set(file, entry);
      entry.ready = thumbnails(file).then(frames => { entry.frames = frames; }).catch(() => {});
    }
    return entry;
  }

  function cover(file, redraw) {
    if (!file) return '';
    const entry = prepare(file);
    if (!entry.coverObserved && !entry.frames.length) {
      entry.coverObserved = true;
      entry.ready.then(redraw);
    }
    return entry.frames[0]?.url || '';
  }

  function markup(file, source, duration, width, redraw) {
    if (!file || width < 35) return '';
    const entry = prepare(file);
    if (!entry.frames.length && !entry.peaks.length && !entry.stripObserved) {
      entry.stripObserved = true;
      entry.ready.then(redraw);
      waveform(file).then(peaks => { entry.peaks = peaks; redraw(); }).catch(() => {});
    }
    if (!entry.frames.length && !entry.peaks.length) return '';
    const tiles = Math.max(1, Math.min(28, Math.ceil(width / 55)));
    const images = entry.frames.length ? Array.from({length:tiles}, (_, i) => {
      const at = source + duration * i / tiles;
      const frame = entry.frames.findLast(frame => frame.at <= at) || entry.frames[0];
      return `<img src="${frame.url}" alt="">`;
    }).join('') : '';
    const peaks = entry.peaks.filter(point => point.at >= source && point.at < source + duration);
    const path = peaks.map(point => {
      const x = (point.at - source) / duration * 100;
      const h = Math.min(5.5, point.peak * 13);
      return `M${x.toFixed(2)} ${(6-h).toFixed(2)}v${(2*h).toFixed(2)}`;
    }).join('');
    return `<div class="story-thumbs" aria-hidden="true">${images}</div>${path ? `<svg class="story-wave" aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none"><path d="${path}"/></svg>` : ''}`;
  }

  return { markup, cover };
})();
