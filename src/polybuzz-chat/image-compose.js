// Offset is expressed as a fraction of the available pan at the current zoom.
function imagePlacement(iw, ih, w, h, crop) {
  const bounded = (value, min, max, fallback) => Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
  const scale = Math.max(w / iw, h / ih) * bounded(crop?.zoom, 1, 4, 1);
  const width = iw * scale, height = ih * scale;
  const panX = Math.max(0, (width - w) / 2), panY = Math.max(0, (height - h) / 2);
  return {
    x: panX * (bounded(crop?.x, -1, 1, 0) - 1),
    y: panY * (bounded(crop?.y, -1, 1, 0) - 1),
    width, height, panX, panY
  };
}

async function chooseImageComposition(src, key, previous) {
  const image = imageFor(src) || cache.get(src);
  await image.decode();
  const isBackground = key === 'background';
  const w = isBackground ? 270 : 320;
  const h = isBackground ? 480 : key==='card' ? 427 : 320;
  const draft = {zoom:1, x:0, y:0, ...previous};
  const dialog = document.createElement('dialog');
  dialog.className = 'video-trim image-compose';
  dialog.setAttribute('aria-labelledby', 'compose-title');
  dialog.innerHTML = `
    <header><div><h2 id="compose-title">${isBackground ? '聊天背景构图' : key==='card' ? '角色图构图' : '头像构图'}</h2>
      <p>${isBackground ? '9:16' : key==='card' ? '3:4' : '1:1'} · 拖动图片调整位置，滑动下方缩放条</p></div>
      <button type="button" data-close aria-label="关闭">×</button></header>
    <canvas width="${w}" height="${h}" tabindex="0" aria-label="构图预览，可用方向键移动图片"></canvas>
    <label class="compose-zoom">缩放 <output></output><input type="range" min="1" max="4" step="0.01" aria-label="图片缩放"></label>
    <footer><button type="button" data-reset>重置</button><button type="button" data-close>取消</button>
      <button type="button" class="primary" data-apply>应用构图</button></footer>`;
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const zoom = dialog.querySelector('input');
  const output = dialog.querySelector('output');
  let drag, result = null;
  const placement = () => imagePlacement(image.naturalWidth, image.naturalHeight, w, h, draft);
  function paint() {
    const p = placement();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, p.x, p.y, p.width, p.height);
    zoom.value = draft.zoom;
    output.value = Math.round(draft.zoom * 100) + '%';
  }
  function pan(dx, dy, origin = draft) {
    const p = placement();
    const limit = n => Math.min(1, Math.max(-1, n));
    if (p.panX) draft.x = limit(origin.x + dx / p.panX);
    if (p.panY) draft.y = limit(origin.y + dy / p.panY);
    paint();
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, px:event.clientX, py:event.clientY, x:draft.x, y:draft.y};
  };
  canvas.onpointermove = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const bounds = canvas.getBoundingClientRect();
    pan((event.clientX - drag.px) * w / bounds.width, (event.clientY - drag.py) * h / bounds.height, drag);
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = event => {
    const delta = {ArrowLeft:[-4,0], ArrowRight:[4,0], ArrowUp:[0,-4], ArrowDown:[0,4]}[event.key];
    if (!delta) return;
    event.preventDefault();
    pan(...delta);
  };
  zoom.oninput = () => { draft.zoom = zoom.valueAsNumber; paint(); };
  dialog.querySelector('[data-reset]').onclick = () => { Object.assign(draft, {zoom:1,x:0,y:0}); paint(); };
  dialog.querySelectorAll('[data-close]').forEach(button => { button.onclick = () => dialog.close(); });
  dialog.querySelector('[data-apply]').onclick = () => { result = {...draft}; dialog.close(); };
  return new Promise(resolve => {
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
    paint();
  });
}
