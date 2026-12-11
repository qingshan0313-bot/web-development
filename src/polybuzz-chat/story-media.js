'use strict';

const StoryMedia = (() => {
  let clip = null;
  let loadId = 0;

  function database() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('frame-polybuzz-media-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function cacheFile(key, file) {
    const db = await database();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('files', file ? 'readwrite' : 'readonly');
        const store = tx.objectStore('files');
        const request = file ? store.put(file, key) : store.get(key);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = tx.onerror = () => reject(tx.error || Error('无法访问本机素材'));
      });
    } finally {
      db.close();
    }
  }

  async function attach(file, relink = false) {
    const project = state;
    const id = ++loadId;
    if (!file || file.size > 500 * 1024 * 1024) throw Error('请选择 500 MB 以内的视频');
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    try {
      await new Promise((resolve, reject) => {
        const done = error => {
          clearTimeout(timer);
          video.onloadeddata = video.onerror = null;
          error ? reject(error) : resolve();
        };
        const timer = setTimeout(() => done(Error('读取视频 B 超时')), 15000);
        video.onloadeddata = () => done();
        video.onerror = () => done(Error('无法播放视频 B，请试用 H.264 MP4'));
        video.src = url;
      });
      if (!Number.isFinite(video.duration) || video.duration < .1) throw Error('视频 B 时长无效');
      if (id !== loadId || state !== project) return false;
      const old = state.story?.b;
      const key = relink && old?.key ? old.key : 'story-b-' + crypto.randomUUID();
      const range = relink && old ? { start: old.start, end: old.end } : { start: 0, end: video.duration };
      range.start = StoryModel.clamp(range.start, 0, video.duration - .1);
      range.end = StoryModel.clamp(range.end, range.start + .1, video.duration);
      if (clip) {
        clip.video.pause();
        URL.revokeObjectURL(clip.url);
      }
      clip = { file, url, video, key };
      state.story ??= { pauses: [], bMessages: [] };
      state.story.b = { ...range, name: file.name, length: video.duration, key };
      if (!relink) { state.story.bMessages = []; if(state.presetLegacy)delete state.presetLegacy['legacy-b']; }
      video.addEventListener('seeked', () => { if (!exporting) draw(); });
      if (!relink) persist();
      try { if(!presetPreviewPage)await cacheFile(key, file); } catch { toast('视频 B 已载入，重新打开时可能需要重新选择原文件'); }
      return true;
    } finally {
      if (clip?.url !== url) URL.revokeObjectURL(url);
    }
  }

  async function restore() {
    const b = state.story?.b;
    if (!b?.key || clip?.key === b.key) return;
    try {
      const file = await cacheFile(b.key);
      if (state.story?.b === b && file?.name === b.name && await attach(file, true)) {
        StoryEditor.refresh();
        update();
      }
    } catch { /* The timeline offers a relink control. */ }
  }

  function loaded() {
    return !!clip && clip.key === state.story?.b?.key;
  }

  function pause() {
    if (!clip) return;
    clip.video.muted = true;
    clip.video.pause();
  }

  function sync(source, play, recording, mute = false,volume=1) {
    if(clip?.video)clip.video.volume=volume;
    if (!loaded()) { pause(); return; }
    const video = clip.video;
    const position = Math.min(source, Math.max(0, video.duration - .001));
    const seeking = Math.abs(video.currentTime - position) > (play ? .12 : .01);
    if (!play || seeking || video.seeking) video.pause();
    video.muted = recording || mute || !play || seeking || video.seeking || state.story.b.sound === false;
    if (seeking && !video.seeking) video.currentTime = position;
    if (play && !seeking && !video.seeking && video.paused) {
      video.playbackRate = recording ? 1 : playbackSpeed();
      video.play().catch(() => {});
    }
  }

  async function seek(source) {
    if (!loaded()) throw Error('请重新选择视频 B');
    const video = clip.video;
    pause();
    const position = Math.min(source, Math.max(0, video.duration - .001));
    if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - position) < .001) return;
    await new Promise((resolve, reject) => {
      function finish(error) {
        clearTimeout(timer);
        video.removeEventListener('seeked', done);
        video.removeEventListener('error', fail);
        error ? reject(error) : resolve();
      }
      const done = () => finish();
      const fail = () => finish(Error('无法定位视频 B'));
      const timer = setTimeout(fail, 15000);
      video.addEventListener('seeked', done);
      video.addEventListener('error', fail);
      video.currentTime = position;
    });
  }

  function paint(context, accept) {
    const video = loaded() ? clip.video : null;
    if (!video || video.readyState < 2 || video.seeking || (accept && !accept(video))) return false;
    const scale = Math.max(1080 / video.videoWidth, 1920 / video.videoHeight);
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;
    context.drawImage(video, (1080 - width) / 2, (1920 - height) / 2, width, height);
    return true;
  }

  return { attach, restore, loaded, pause, sync, seek, paint, sourceFile: () => loaded() ? clip.file : null };
})();
