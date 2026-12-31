import { coverSizes, coverLandscape, coverFilename, coverTime, cropRect, limit } from "./cover-model.js";
import { canvasBlob, download, loadImage, zipFiles } from "./media.js";
import { loadVideo, disposeVideo, seekCompositionFrame } from "./video.js";
import { libraryKind } from "./workbench-files.js";

const point = (x = .5, y = .5) => ({ x, y, zoom:1 });
const initialPoints = p => Object.fromEntries(coverSizes.map(size=>[size.id,{...p}]));
const dimensions = media => ({
  width:media.videoWidth || media.naturalWidth, height:media.videoHeight || media.naturalHeight,
});
function paintCrop(canvas, media, rect, jpeg) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if (jpeg) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(media,rect.x,rect.y,rect.w,rect.h,0,0,canvas.width,canvas.height);
}

// The strip uses a separate, short-lived decoder. A slow seek here must
// never move the working player or change a frame being exported.
async function drawFilmstrip(canvas, file, signal) {
  const ctx=canvas.getContext("2d");
  const width=Math.max(240,canvas.clientWidth), height=Math.max(44,canvas.clientHeight);
  canvas.width=width*2;
  canvas.height=height*2;
  canvas.removeAttribute("data-ready");
  let sampler;
  try {
    sampler=await loadVideo(file,{signal});
    const {width:w,height:h}=dimensions(sampler);
    const density=limit(w/h,.75,1.65);
    const count=limit(Math.round(width/(height*density)),4,18);
    const rect=cropRect(w,h,{width:width/count,height});
    for (let i=0;i<count;i++) {
      await seekCompositionFrame(sampler,(i+.5)*sampler.duration/count,signal);
      signal.throwIfAborted();
      const left=Math.round(i*canvas.width/count), right=Math.round((i+1)*canvas.width/count);
      ctx.drawImage(sampler,rect.x,rect.y,rect.w,rect.h,left,0,right-left,canvas.height);
    }
    canvas.dataset.ready="true";
  } catch {
    // Some phones support only one decoder. Keep the standard seek control.
    if (!signal.aborted) canvas.dataset.ready="unavailable";
  } finally {
    disposeVideo(sampler);
  }
}

export function setupCoverEditor(api) {
  const { mountTool, upload, icon, signal, on, registerUndo, recordEdit, toast,
    errorToast, runOperation, addCleanup, sendFiles, recordFile } = api;
  const sizeRows = coverSizes.map(size=>`<label class="cv-size">
    <input type="checkbox" value="${size.id}" checked>
    <span class="cv-symbol" aria-hidden="true" style="aspect-ratio:${size.width}/${size.height};${size.width>size.height?"width":"height"}:17px"></span>
    <strong>${size.ratio}</strong><span>${size.width} × ${size.height}</span></label>`).join("");
  const thumbs = coverSizes.map(size=>`<button type="button" data-cover-id="${size.id}" aria-pressed="false">
    <span><canvas width="${size.width/5}" height="${size.height/5}" aria-hidden="true"></canvas></span>
    <strong>${size.ratio}</strong></button>`).join("");
  mountTool("covers",`<div class="cv-settings">
    ${upload("cover-file","选择图片或视频","也可拖入文件，或粘贴图片","image/*,video/*,.mov,.m4v",false,true)}
    <div class="cv-file"><span id="cv-source" dir="auto"></span><button id="cv-example" hidden>用示例图</button></div>
    <fieldset class="cv-sizes"><legend>导出画幅</legend>${sizeRows}</fieldset>
    <div class="cv-format"><span>图片格式</span><div class="view-picker" role="group" aria-label="图片格式">
      <button data-cover-type="image/png" aria-pressed="true">PNG</button>
      <button data-cover-type="image/jpeg" aria-pressed="false">JPG</button></div></div>
    <button id="export" class="button primary" disabled>${icon("download")}<span>打包下载</span></button>
    <button id="cv-send" class="button secondary" disabled>转到智能命名${icon("arrow")}</button>
    <p id="cv-note" role="status" class="setting-hint"></p>
  </div>`, `<div class="cv-work">
    <div class="cv-stage">
      <canvas id="cv-canvas" width="1200" height="500" tabindex="0" role="group" aria-label="调整取景框，使用方向键微调，按住 Shift 加快" aria-describedby="cv-instructions"></canvas>
      <span id="cv-progress" role="status">正在准备预览…</span>
    </div>
    <div id="cv-video" hidden>
      <div class="cv-scrub"><label for="cv-seek">视频取帧</label>
        <button data-cover-step="-0.1" aria-label="向前 0.1 秒">−0.1s</button>
        <output id="cv-time" for="cv-seek"></output>
        <button data-cover-step="0.1" aria-label="向后 0.1 秒">+0.1s</button></div>
      <div class="cv-filmstrip">
        <canvas id="cv-strip" aria-hidden="true"></canvas>
        <input type="range" id="cv-seek" min="0" step=".001" value="0" aria-label="选择视频时刻">
      </div>
    </div>
    <div class="cv-controls">
      <label class="cv-link"><input type="checkbox" id="cv-link" checked>同步构图</label>
      <label for="cv-zoom">缩放</label><input type="range" id="cv-zoom" min="100" max="400" step="1" value="100">
      <output for="cv-zoom" id="cv-scale">100%</output>
      <button id="cv-reset">复位</button>
    </div>
    <div class="cv-variants" role="group" aria-label="选择要调整的画幅">${thumbs}</div>
    <p id="cv-instructions" class="setting-hint">拖动上方取景框调整构图。关闭同步后，可分别调整每个画幅。</p>
  </div>`);
  const root = document.getElementById("workspace");
  const $ = selector => root.querySelector(selector);
  const canvas = $("#cv-canvas"), seek = $("#cv-seek"), picker = $("#cover-file");
  const sizes = [...root.querySelectorAll(".cv-size input")];
  const previews = [...root.querySelectorAll("[data-cover-id]")];
  const types = [...root.querySelectorAll("[data-cover-type]")];
  let state = { file:null, time:0, active:"9x16", points:initialPoints(point(.535)),
    format:"image/png", selected:coverSizes.map(item=>item.id), linked:true };
  let source, loadedFile, controller, playback, loading = false, pending = false, drag;
  let seeking = false;
  const selected = () => coverSizes.filter(size=>state.selected.includes(size.id));
  const active = () => coverSizes.find(size=>size.id===state.active);
  const video = () => source?.tagName === "VIDEO" ? source : null;
  function getRect(size) {
    const {width,height} = dimensions(source);
    return cropRect(width,height,size,state.points[size.id]);
  }
  function updateControls() {
    for (const box of sizes) box.checked = state.selected.includes(box.value);
    for (const button of types) button.setAttribute("aria-pressed",String(button.dataset.coverType===state.format));
    for (const button of previews) {
      const id = button.dataset.coverId;
      button.setAttribute("aria-pressed",String(id===state.active));
      button.classList.toggle("cv-excluded",!state.selected.includes(id));
    }
    $("#cv-link").checked = state.linked;
    const percent = Math.round(state.points[state.active].zoom*100);
    $("#cv-zoom").value = percent;
    $("#cv-scale").value = percent+"%";
    const count = state.selected.length;
    $("#export span").textContent = count > 1 ? "打包下载 "+count+" 张" : count===1 ? "下载封面" : "请先选择画幅";
    $(".cv-controls").inert = $(".cv-variants").inert = $("#cv-video").inert = loading;
    const blocked = loading || pending || !source || loadedFile!==state.file;
    $("#export").disabled = $("#cv-send").disabled = blocked || !count;
    $("#cv-progress").hidden = !loading && !!source;
    $("#cv-source").textContent = state.file ? state.file.name : "示例图 · 蓝色山丘";
    $("#cv-source").title = $("#cv-source").textContent;
    $("#cv-example").hidden = !state.file;
    $("#cv-video").hidden = !video();
    if (video()) {
      seek.max = Math.max(0,video().duration-.001);
      seek.value = state.time;
      $("#cv-time").value = coverTime(state.time);
      seek.setAttribute("aria-valuetext",coverTime(state.time)+" / "+coverTime(video().duration));
    }
    const upscaled = source && selected().some(size=>getRect(size).w+.1<size.width);
    $("#cv-note").textContent = [
      !count ? "选择需要导出的尺寸。" : video() ? "仅导出所选时刻的静态图片。" : "",
      upscaled ? "部分尺寸将放大，清晰度受原素材限制。" : "",
      state.format==="image/jpeg" ? "透明区域将填充为白色。" : "",
    ].filter(Boolean).join("");
  }
  function paint() {
    if (!source || loading || pending || (video() && (source.seeking || source.readyState<2))) return;
    const {width,height} = dimensions(source);
    const scale = Math.min(1840/width,1180/height);
    const w = Math.max(1,Math.round(width*scale)), h = Math.max(1,Math.round(height*scale));
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
    const ctx = canvas.getContext("2d");
    const r = getRect(active());
    const position = (origin,span,total) => Math.round((origin+span/2)*100/total)+"%";
    canvas.setAttribute("aria-label",`${active().ratio} 取景框，中心水平 ${position(r.x,r.w,width)}，垂直 ${position(r.y,r.h,height)}。方向键微调，按住 Shift 加快`);
    const x=r.x*w/width, y=r.y*h/height, cw=r.w*w/width, ch=r.h*h/height;
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(source,0,0,w,h);
    ctx.save();
    ctx.fillStyle="rgba(14,19,31,.42)";
    ctx.beginPath(); ctx.rect(0,0,w,h); ctx.rect(x,y,cw,ch); ctx.fill("evenodd");
    const stroke = w / Math.max(1,canvas.clientWidth || w/2);
    ctx.strokeStyle="#fff";
    ctx.lineWidth=stroke*1.6;
    ctx.strokeRect(x+stroke,y+stroke,Math.max(0,cw-2*stroke),Math.max(0,ch-2*stroke));
    ctx.strokeStyle="#fff8";
    ctx.lineWidth=stroke*.8;
    ctx.beginPath();
    for (let i=1;i<=2;i++) {
      ctx.moveTo(x+i*cw/3,y); ctx.lineTo(x+i*cw/3,y+ch);
      ctx.moveTo(x,y+i*ch/3); ctx.lineTo(x+cw,y+i*ch/3);
    }
    ctx.stroke();
    ctx.lineWidth=stroke*3.25;
    ctx.strokeStyle="#fff";
    const arm=Math.min(stroke*15,cw*.2,ch*.2);
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const a=x+(dx<0 ? cw-2*stroke : 2*stroke), b=y+(dy<0 ? ch-2*stroke : 2*stroke);
      ctx.beginPath();ctx.moveTo(a+dx*arm,b);ctx.lineTo(a,b);ctx.lineTo(a,b+dy*arm);ctx.stroke();
    }
    ctx.restore();
    for (const [index,button] of previews.entries())
      paintCrop(button.querySelector("canvas"),source,getRect(coverSizes[index]),state.format==="image/jpeg");
  }
  function refresh() { updateControls(); paint(); }
  function setFocus(p) {
    if (state.linked) state.points=initialPoints(p);
    else state.points[state.active] = {...p};
    refresh();
  }
  // A burst of native media seeks can leave Chromium waiting on a superseded
  // frame. Keep one seek in flight, always following it with the latest intent.
  async function resolveFrame(player,op) {
    seeking=true;
    try {
      await Promise.resolve();
      while (!op.aborted) {
        const wanted=state.time;
        await seekCompositionFrame(player,wanted,op);
        if (op.aborted) return;
        if (wanted!==state.time) continue;
        if (player.readyState<2 || player.error) throw Error("视频帧不可用，请尝试其他时间。");
        pending=false;
        refresh();
        return;
      }
    } catch (error) {
      if (!op.aborted) errorToast(error);
    } finally {
      if (!op.aborted) seeking=false;
    }
  }
  function setTime(time) {
    if (!video()) return;
    state.time=limit(time,0,Math.max(0,source.duration-.001));
    pending=true;
    updateControls();
    if (!seeking) void resolveFrame(source,playback.signal);
  }
  function release() {
    if (video()) {
      playback.abort();
      seeking=false;
      disposeVideo(source);
    }
    source = null;
  }
  async function read(file, restoring = false) {
    controller?.abort();
    controller = new AbortController();
    const op = controller.signal;
    const kind = file ? libraryKind(file) : "demo";
    loading = true;
    drag = null;
    $("#cv-progress").textContent = "正在读取…";
    updateControls();
    try {
      if (kind==="image" && file.size>60*1024*1024) throw new Error("图片请控制在 60 MB 以内。");
      if (!["image","video","demo"].includes(kind)) throw new Error("请选择支持的图片或视频。");
      const next = kind==="video" ? await loadVideo(file,{signal:op}) :
        await loadImage(file || "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(coverLandscape()));
      if (op.aborted || signal.aborted) {
        if (kind==="video") disposeVideo(next);
        return;
      }
      release();
      loadedFile=file;
      source=next;
      loading=pending=false;
      if (video()) playback=new AbortController();
      if (!restoring) recordEdit(()=>{
        state.file=file;
        state.time=0;
        state.points=initialPoints(point(file ? .5 : .535));
      });
      if (video()) {
        setTime(state.time);
        void drawFilmstrip($("#cv-strip"),file,playback.signal);
      } else refresh();
      if (file && !restoring && $(".editor-jumps:not([hidden])") && $(".preview-panel").getBoundingClientRect().top<0)
        $(".preview-panel").scrollIntoView({block:"start",behavior:"instant"});
    } catch (error) {
      if (op.aborted || signal.aborted) return;
      loading=false;
      errorToast(error);
      // The picker may interrupt a restore triggered by Undo or navigation.
      // On failure, resume the last committed file, never the stale decoder.
      if (!restoring && (!source || loadedFile!==state.file)) {
        void read(state.file,true);
        return;
      }
      if (restoring && loadedFile!==state.file) {
        release();
        for (const c of [canvas,...previews.map(button=>button.querySelector("canvas"))])
          c.getContext("2d").clearRect(0,0,c.width,c.height);
      }
      $("#cv-progress").textContent="请选择图片或视频";
      refresh();
    }
  }

  registerUndo({
    capture:() => state,
    restore(saved) {
      drag = null;
      state=saved;
      if (loading || !source || loadedFile!==state.file) void read(state.file,true);
      else if (video()) setTime(state.time);
      else refresh();
    },
  });
  on(picker,"change",()=>{
    const file = picker.files[0];
    picker.value = "";
    if (file) void read(file);
  });
  on($("#cv-example"),"click",()=>void read(null));
  on($("#cv-link"),"change",event=>{
    state.linked=event.target.checked;
    setFocus(state.points[state.active]);
  });
  on($("#cv-reset"),"click",()=>setFocus(point()));
  on($("#cv-zoom"),"input",event=>setFocus({...state.points[state.active],zoom:event.target.valueAsNumber/100}));
  on(seek,"input",()=>setTime(seek.valueAsNumber));
  for (const button of root.querySelectorAll("[data-cover-step]"))
    on(button,"click",()=>setTime(state.time+Number(button.dataset.coverStep)));
  for (const box of sizes) on(box,"change",()=>{
    state.selected = sizes.filter(item=>item.checked).map(item=>item.value);
    if (box.checked || !state.selected.includes(state.active)) state.active = box.checked ? box.value : state.selected[0] || state.active;
    refresh();
  });
  for (const button of previews) on(button,"click",()=>{state.active = button.dataset.coverId;refresh();});
  for (const button of types) on(button,"click",()=>{state.format = button.dataset.coverType;refresh();});
  function reposition(x,y,key) {
    const p=state.points[state.active];
    const {width,height}=dimensions(source);
    const rect=cropRect(width,height,active(),{...p,x,y});
    const next={
      x:rect.w>=width-.001 ? p.x : (rect.x+rect.w/2)/width,
      y:rect.h>=height-.001 ? p.y : (rect.y+rect.h/2)/height,
      zoom:p.zoom,
    };
    recordEdit(()=>setFocus(next),key);
  }
  function move(event) {
    if (!drag || drag.id!==event.pointerId) return;
    const {bounds,dx,dy}=drag;
    reposition((event.clientX-bounds.left)/bounds.width+dx,(event.clientY-bounds.top)/bounds.height+dy,drag);
  }
  on(canvas,"pointerdown",event=>{
    if (!event.isPrimary || event.button!==0 || loading || !source) return;
    const r=getRect(active());
    const {width,height}=dimensions(source);
    const bounds=canvas.getBoundingClientRect();
    const x=(event.clientX-bounds.left)/bounds.width, y=(event.clientY-bounds.top)/bounds.height;
    const inside=x*width>=r.x && x*width<=r.x+r.w && y*height>=r.y && y*height<=r.y+r.h;
    drag={id:event.pointerId,bounds,dx:inside ? (r.x+r.w/2)/width-x : 0,dy:inside ? (r.y+r.h/2)/height-y : 0};
    canvas.setPointerCapture(event.pointerId);
    if (!inside) move(event);
  });
  on(canvas,"pointermove",move);
  on(canvas,"lostpointercapture",()=>{drag=null;});
  on(canvas,"keydown",event=>{
    if (!source || loading || event.metaKey || event.altKey || event.ctrlKey) return;
    const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const delta=steps[event.key];
    if (!Array.isArray(delta)) return;
    event.preventDefault();
    const step=event.shiftKey ? .08 : .01;
    const {width,height}=dimensions(source), r=getRect(active());
    reposition((r.x+r.w/2)/width+step*delta[0],(r.y+r.h/2)/height+step*delta[1],canvas);
  });
  async function output(send) {
    const targets = selected();
    if (!targets.length || loading || pending || !source || loadedFile!==state.file) return;
    let group;
    await runOperation("生成封面", async (stop,update)=>{
      const files=[];
      const frame = document.createElement("canvas");
      try {
        const time = video() ? state.time : null;
        const name = state.file?.name || "Frame";
        for (const [index,size] of targets.entries()) {
          stop.throwIfAborted();
          update(.85*index/targets.length,"正在生成 "+size.ratio+" 封面");
          frame.width=size.width;frame.height=size.height;
          paintCrop(frame,source,getRect(size),state.format==="image/jpeg");
          const blob=await canvasBlob(frame,state.format);
          if (blob.type!==state.format) throw Error("当前浏览器无法编码此图片格式，请更换后重试。");
          files.push({name:coverFilename(name,time,size,state.format),blob});
        }
        stop.throwIfAborted();
        if (send) {
          group=files.map(({blob,name})=>new File([blob],name,{type:blob.type}));
        } else if (files.length===1) {
          download(files[0].blob,files[0].name);
        } else {
          const archive=await zipFiles(files,{signal:stop,onProgress:n=>update(.85+.15*n,"正在打包")});
          stop.throwIfAborted();
          download(archive,files[0].name.replace(/_\d+x\d+\.(png|jpg)$/,"_封面.zip"));
        }
        if (send || files.length>1) for (const file of files) recordFile(file.blob,file.name,"多尺寸封面");
      } finally {
        frame.width=frame.height=1;
      }
    },send ? {note:"将生成的图片传入本页智能命名。",success:"已生成封面。"} : undefined);
    if (send && group && !signal.aborted) sendFiles(group);
  }
  on($("#export"),"click",()=>void output(false));
  on($("#cv-send"),"click",()=>void output(true));
  const resize=new ResizeObserver(paint);
  resize.observe(canvas);
  addCleanup(()=>{controller?.abort();resize.disconnect();release();});
  void read(null,true);
  return {
    fromDemo(demo) {
      // A returning visitor may have an imported file or four hand-tuned
      // crops. A new choice on the home page may switch the active ratio,
      // but the example's focal point belongs only to the example.
      recordEdit(()=>{
        state.active=demo.id;
        if (!state.file) {
          const focal=point(demo.x,demo.y);
          if (state.linked) state.points=initialPoints(focal);
          else state.points[state.active]=focal;
        }
        if (!state.selected.includes(demo.id)) state.selected.push(demo.id);
        refresh();
      });
    },
  };
}
