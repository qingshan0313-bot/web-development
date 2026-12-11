// The draft range lives in this dialog until the user confirms.
function chooseVideoRange(file, savedRange) {
  if (file.size > 500 * 1024 * 1024) throw Error('请选择 500 MB 以内的视频');
  const dialog = document.createElement('dialog');
  dialog.className = 'video-trim';
  dialog.setAttribute('aria-labelledby', 'trim-title');
  dialog.innerHTML = `
    <header><div><h2 id="trim-title">选择截取片段</h2><p data-duration>正在读取视频…</p></div>
      <button type="button" data-cancel aria-label="关闭">×</button></header>
    <div class="trim-preview"><video playsinline preload="auto"></video>
      <button type="button" data-play disabled>▶ 播放选中片段</button><output data-position>0.00 秒</output></div>
    <div class="trim-track">
      <div class="trim-selection"></div>
      <div class="trim-playhead" aria-hidden="true"></div>
      <input type="range" data-handle="start" min="0" step="0.01" aria-label="裁剪开始时间" disabled>
      <input type="range" data-handle="end" min="0" step="0.01" aria-label="裁剪结束时间" disabled>
    </div>
    <div class="trim-position-controls">
      <label>预览位置<input type="range" data-scrub min="0" step="any" disabled></label>
      <button type="button" data-set-edge="start" disabled>设为起点</button>
      <button type="button" data-set-edge="end" disabled>设为终点</button>
    </div>
    <div class="trim-values">
      <label>开始（秒）<input type="number" data-time="start" min="0" step="0.01" disabled></label>
      <label>片段时长<output data-length>—</output></label>
      <label>结束（秒）<input type="number" data-time="end" min="0" step="0.01" disabled></label>
    </div>
    <footer><button type="button" data-cancel>取消</button>
      <button type="button" class="primary" data-confirm disabled>确认截取</button></footer>`;
  const find = selector => dialog.querySelector(selector);
  const player = find('video');
  const play = find('[data-play]');
  const track = find('.trim-track');
  const confirm = find('[data-confirm]');
  const scrub = find('[data-scrub]');
  const edgeButtons = [...dialog.querySelectorAll('[data-set-edge]')];
  const inputs = [...dialog.querySelectorAll('[data-handle], [data-time]')];
  const url = URL.createObjectURL(file);
  let duration, range, previewTime = 0, playingClip = false;
  let draft = null;
  function sync() {
    for (const input of inputs) {
      input.value = input.dataset.handle ? range[input.dataset.handle] : range[input.dataset.time].toFixed(2);
      input.setAttribute('aria-valuetext', range[input.dataset.handle || input.dataset.time].toFixed(2) + ' 秒');
    }
    track.style.setProperty('--trim-start', (100 * range.start / duration) + '%');
    track.style.setProperty('--trim-end', (100 * range.end / duration) + '%');
    find('[data-length]').textContent = (range.end - range.start).toFixed(2) + ' 秒';
  }
  function pause() {
    playingClip = false;
    player.pause();
    play.textContent = '▶ 播放选中片段';
  }
  function updatePlayhead(t) {
    previewTime = Math.min(duration, Math.max(0, t));
    scrub.value = previewTime;
    track.style.setProperty('--trim-position', (100 * previewTime / duration) + '%');
    find('[data-position]').textContent = previewTime.toFixed(2) + ' 秒';
  }
  function showFrame(t) {
    updatePlayhead(t);
    player.currentTime = Math.min(previewTime, Math.max(0, duration - 0.01));
  }
  function scrubTo(t) {
    pause();
    showFrame(t);
  }
  track.addEventListener('pointerdown', event => {
    if (!range || event.button !== 0 || event.target.closest('input')) return;
    const bounds = track.getBoundingClientRect();
    scrubTo(Math.round((event.clientX - bounds.left) / bounds.width * duration * 100) / 100);
  });
  scrub.oninput = () => scrubTo(scrub.valueAsNumber);
  edgeButtons.forEach(button => {
    button.onclick = () => setEdge(button.dataset.setEdge, previewTime);
  });
  function setEdge(edge, value) {
    if (!Number.isFinite(value)) { sync(); return; }
    const gap = Math.min(0.1, duration);
    range[edge] = edge === 'start'
      ? Math.max(0, Math.min(value, range.end - gap))
      : Math.min(duration, Math.max(value, range.start + gap));
    pause();
    showFrame(range[edge]);
    sync();
  }
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      pause();
      player.removeAttribute('src');
      player.load();
      URL.revokeObjectURL(url);
      dialog.remove();
      resolve(draft);
    }, {once:true});
    dialog.querySelectorAll('[data-cancel]').forEach(button => {
      button.onclick = () => dialog.close();
    });
    player.onloadedmetadata = () => {
      duration = player.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        find('[data-duration]').textContent = '无法读取此视频的时长';
        return;
      }
      const gap = Math.min(0.1, duration);
      const start = Math.min(duration - gap, Math.max(0, Number(savedRange?.start) || 0));
      const end = Math.min(duration, Math.max(start + gap, Number(savedRange?.end) || duration));
      range = {start, end};
      find('[data-duration]').textContent = '原视频总时长 ' + duration.toFixed(2) + ' 秒';
      for (const input of inputs) {
        // Native range controls otherwise round the exact end of the source.
        if (input.dataset.handle) input.step = 'any';
        input.max = duration;
        input.disabled = false;
        const change = () => {
          const value = input.valueAsNumber;
          const rounded = value >= duration ? duration : Math.round(value * 100) / 100;
          setEdge(input.dataset.handle || input.dataset.time, rounded);
        };
        input.addEventListener(input.dataset.handle ? 'input' : 'change', change);
        if (input.dataset.handle) input.addEventListener('keydown', event => {
          if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const edge = input.dataset.handle;
          const direction = ['ArrowLeft','ArrowDown'].includes(event.key) ? -1 : 1;
          setEdge(edge, Math.round((range[edge] + direction * (event.shiftKey ? .1 : .01)) * 100) / 100);
        });
      }
      scrub.max = duration;
      scrub.disabled = false;
      edgeButtons.forEach(button => { button.disabled = false; });
      sync();
      showFrame(start);
      play.disabled = confirm.disabled = false;
    };
    player.onerror = () => {
      pause();
      play.disabled = confirm.disabled = true;
      find('[data-duration]').textContent = '浏览器无法播放此视频，请尝试 H.264 MP4';
    };
    play.onclick = async () => {
      if (playingClip) { pause(); return; }
      showFrame(previewTime >= range.start && previewTime < range.end ? previewTime : range.start);
      playingClip = true;
      play.textContent = 'Ⅱ 暂停';
      try { await player.play(); } catch { pause(); }
    };
    const updatePosition = () => {
      if (!range || !playingClip) return;
      if (playingClip && player.currentTime >= range.end) {
        pause();
        showFrame(range.end);
      } else {
        updatePlayhead(player.currentTime);
        if (playingClip) player.requestVideoFrameCallback?.(updatePosition);
      }
    };
    player.ontimeupdate = () => {
      if (!player.requestVideoFrameCallback) updatePosition();
    };
    player.onplaying = () => player.requestVideoFrameCallback?.(updatePosition);
    player.onended = pause;
    confirm.onclick = () => { draft = {...range}; dialog.close(); };
    document.body.append(dialog);
    dialog.showModal();
    player.src = url;
  });
}
