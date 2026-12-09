'use strict';

const ProjectMedia = (() => {
  const entries = new Map();
  const safeImage = value => typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
  const imagePath = value => typeof value === 'string' && /^assets\/[\w.-]+$/.test(value);
  const key = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value);
  const uid = () => crypto.randomUUID();
  const list = () => state.assets ??= [];
  // The old inbox automatically registered these IDs. Keep records for any existing
  // timeline/call references while treating them as inbox-only in asset pickers.
  const isAutoInbox = item => /^inbox-avatar-[a-f0-9-]{36}$/i.test(item.id);
  const scope = item => isAutoInbox(item)?'inbox':item.presetModule;
  const visible = (module=state.module) => list().filter(item=>!scope(item)||scope(item)===module&&!isAutoInbox(item));
  const legacyVisible=(module=state.module) => ['legacy-a','legacy-b'].map(find).filter(item=>item&&(!item.presetModule||module==='chat'));
  const clips = () => state.sequence || [];
  const active = () => Array.isArray(state.sequence);
  const clip = id => clips().find(item => item.id === id);
  const magnetic = () => state.mainTrackMagnet !== false;
  const lengthOf = item => item.pause
    ? Math.max(item.pause.duration,StoryModel.minimum(item.pause)) : item.to-item.from;
  const find = id => {
    if (id === 'legacy-a' && state.videoName) return { id, name:state.videoName, presetModule:state.presetLegacy?.[id]?'chat':undefined, type:'video', length:BackgroundMedia.length || state.videoSettings?.end || .1 };
    if (id === 'legacy-b' && state.story?.b) return { id, name:state.story.b.name, presetModule:state.presetLegacy?.[id]?'chat':undefined, type:'video', length:state.story.b.length };
    return list().find(item => item.id === id);
  };
  const source = id => id === 'legacy-a' ? BackgroundMedia.sourceFile : id === 'legacy-b' ? StoryMedia.sourceFile() : entries.get(id)?.file;

  // Sequence clips own the dialogue once migrated, including an intentionally
  // empty timeline. Keeping the old copy lets deleted dialogue reappear later.
  function clearLegacyMessages() {
    if (state.module !== 'chat' || !active()) return;
    state.messages = [];
    state.history = 0;
    if (state.story) state.story.bMessages = [];
  }

  function normalize() {
    state.assets = Array.isArray(state.assets) ? state.assets.filter(item => item && key(item.id) &&
      !item.id.startsWith('legacy-') && typeof item.name === 'string' && (item.type === 'image' ? safeImage(item.image)||imagePath(item.image) :
        ['video','audio'].includes(item.type) && Number.isFinite(item.length) && item.length >= .1)).map(item => ({
      ...item, name:item.name.slice(0,500), thumb:safeImage(item.thumb)?item.thumb:undefined
    })) : [];
    if (!active()) { delete state.sequence; return; }
    const seen = new Set();
    state.sequence = clips().slice(0,160).flatMap(item => {
      if (!item || !key(item.id) || seen.has(item.id)) return [];
      seen.add(item.id);
      const at = Number.isFinite(item.at) ? StoryModel.clamp(item.at,0,3600) : undefined;
      if (item.pause) {
        const pause = StoryModel.normalize({pauses:[{...item.pause,at:0,id:item.id}]}).pauses[0];
        return [{id:item.id,pause,at}];
      }
      if (!key(item.assetId) || !Number.isFinite(item.from) || !Number.isFinite(item.to) || item.from < 0 || item.to <= item.from) return [];
      const messages = Array.isArray(item.messages) ? item.messages.slice(0,200).filter(message =>
        message && Number.isFinite(message.at) && typeof message.text === 'string').map(message=>({
          ...message, role:message.role==='user'?'user':'char',
          mode:message.mode==='type'?'type':'pop', type:['image','video','voice'].includes(message.type)?message.type:'text',
          cps:Math.max(1,Number(message.cps)||14), image:safeImage(message.image)||/^assets\/[\w.-]+$/.test(message.image||'')?message.image:undefined
        })) : [];
      return [{id:item.id,assetId:item.assetId,from:item.from,to:item.to,messages,at,continuity:key(item.continuity)?item.continuity:undefined,continuityOffset:Number.isFinite(item.continuityOffset)?item.continuityOffset:undefined}];
    });
    clearLegacyMessages();
    if (!magnetic()) preservePositions();
  }

  function migrateBackground(presetModule) {
    if (state.module !== 'chat' || !(safeImage(state.background)||imagePath(state.background))) return;
    const asset={id:uid(),name:'原聊天背景',type:'image',image:state.background,crop:state.imageCrops?.background,shade:true};
    if(presetModule==='chat')asset.presetModule='chat';
    // Keep the imported image even when the old project is at the asset limit.
    state.assets.unshift(asset);
    const hasMedia=state.videoName||state.story?.b||clips().some(item=>item.assetId);
    if (!hasMedia) {
      if (!active()) adopt(StoryPlayback.plan(),asset);
      if (!clips().some(item=>item.assetId)) {
        const timing=schedule();
        const messages=state.messages.map((message,i)=>({...message,at:timing[i].end,history:timing[i].history}));
        const to=Math.max(legacyTotal(),...timing.map(event=>event.end+.01));
        state.sequence=[{id:uid(),assetId:asset.id,from:0,to,at:0,messages},...clips()];
      }
    }
    clearLegacyMessages();
    delete state.background;
    if(state.imageCrops)delete state.imageCrops.background;
  }

  async function storage(id,file) {
    const db = await new Promise((resolve,reject)=>{
      const request=indexedDB.open('frame-polybuzz-media-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('files');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('files',file?'readwrite':'readonly');
        const store=tx.objectStore('files');
        const request=file?store.put(file,id):store.get(id);
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=tx.onerror=()=>reject(tx.error || Error('素材无法保存至本机'));
      });
    } finally { db.close(); }
  }

  async function load(file, type = 'video') {
    const video=document.createElement(type);
    const url=URL.createObjectURL(file);
    video.preload='auto';
    video.muted=true;
    video.playsInline=true;
    try {
      await new Promise((resolve,reject)=>{
        const done=error=>{
          clearTimeout(timer);
          video.onloadeddata=video.onerror=null;
          error?reject(error):resolve();
        };
        const timer=setTimeout(()=>done(Error('读取视频超时')),10000);
        video.onloadeddata=()=>done();
        video.onerror=()=>done(Error(type==='audio'?'无法播放音频，请使用 MP3 或 WAV':'无法播放，请使用 H.264 MP4'));
        video.src=url;
      });
      if (!Number.isFinite(video.duration)||video.duration<.1) throw Error('素材时长无效');
      if (type==='audio') return {audio:video,url,file};
      const thumbnail=document.createElement('canvas');
      thumbnail.width=120;
      thumbnail.height=Math.max(1,Math.min(215,Math.round(120*video.videoHeight/video.videoWidth)));
      thumbnail.getContext('2d').drawImage(video,0,0,thumbnail.width,thumbnail.height);
      video.addEventListener('seeked',()=>{ if(!exporting)draw(); });
      return {video,url,file,thumb:thumbnail.toDataURL('image/jpeg',.7)};
    } catch(error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  async function importFile(file, owner, {relink = true} = {}) {
    if (list().length>=250) throw Error('每个项目最多导入 250 项素材');
    if (file.type.startsWith('image/')) {
      const image=await readImage(file,true);
      if (owner!==state) return;
      const asset={id:uid(),name:file.name,type:'image',image};
      list().push(asset);
      return asset;
    }
    const audio=file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name);
    const type=audio?'audio':'video';
    if (!audio&&!file.type.startsWith('video/')&&!/\.(mp4|m4v|mov|webm)$/i.test(file.name)) throw Error('请选择图片、视频或音频');
    const limit=audio?100:500;
    if (file.size>limit*1024*1024) throw Error('请选择 '+limit+' MB 以内的素材');
    if (relink&&!audio&&!BackgroundMedia.loaded&&state.videoName===file.name) { await BackgroundMedia.attach(file,true); return find('legacy-a'); }
    if (relink&&!audio&&!StoryMedia.loaded()&&state.story?.b?.name===file.name) { await StoryMedia.attach(file,true); return find('legacy-b'); }
    const missing=relink&&visible().find(asset=>asset.type===type&&asset.name===file.name&&!source(asset.id));
    const entry=await load(file,type);
    if (owner!==state) { URL.revokeObjectURL(entry.url); return; }
    const asset={id:missing?.id||uid(),name:file.name,type,length:(entry.video||entry.audio).duration,thumb:entry.thumb};
    if (missing) Object.assign(missing,asset);
    else list().push(asset);
    entries.set(asset.id,entry);
    try { await storage(asset.id,file); } catch { toast('本机空间不足，重新打开时需重新导入该素材'); }
    return asset;
  }

  async function restore(sources) {
    const owner=state;
    pause();
    for (const entry of entries.values()) URL.revokeObjectURL(entry.url);
    entries.clear();
    await Promise.all(list().filter(asset=>asset.type!=='image').map(async asset=>{
      try {
        const file=sources?sources.get(asset.id):await storage(asset.id);
        if (!file || owner!==state || entries.has(asset.id)) return;
        const entry=await load(file,asset.type);
        if (owner!==state || entries.has(asset.id)) { URL.revokeObjectURL(entry.url); return; }
        entries.set(asset.id,entry);
        Workspace.refreshAssets();
        if(state.module==='call')CallStudio.refreshSources();
        timeline();
        draw();
      } catch { /* Re-import the original file to relink it. */ }
    }));
  }

  function pause(keep) {
    for (const [id,{video}] of entries) if (video&&id!==keep) { video.pause();video.muted=true; }
  }
  function sync(id,sourceTime,play,recording,mute = false,volume=1) {
    pause(id);
    if(id!=='legacy-a')BackgroundMedia.pause();
    if(id!=='legacy-b')StoryMedia.pause();
    if(id==='legacy-a'||id==='legacy-b')play=play&&sourceTime<(find(id)?.length??0);
    if(id==='legacy-a')return BackgroundMedia.syncSource(sourceTime,play,recording,mute,volume);
    if(id==='legacy-b')return StoryMedia.sync(sourceTime,play,recording,mute,volume);
    const video=entries.get(id)?.video;
    if(!video)return;
    play=play&&sourceTime<video.duration;
    const target=Math.max(0,Math.min(sourceTime,video.duration-.001));
    const seek=Math.abs(video.currentTime-target)>(play?.12:.015);
    video.volume=volume;
    video.muted=recording||mute||!play||seek||video.seeking;
    if(!play||seek)video.pause();
    if(seek&&!video.seeking)video.currentTime=target;
    if(play&&!seek&&!video.seeking&&video.paused){
      video.playbackRate=recording?1:playbackSpeed();
      video.play().catch(()=>{});
    }
  }
  async function seek(id,sourceTime) {
    if(id==='legacy-a')return BackgroundMedia.seekSource(sourceTime);
    if(id==='legacy-b')return StoryMedia.seek(sourceTime);
    const video=entries.get(id)?.video;
    if(!video)return;
    video.pause();
    const target=Math.max(0,Math.min(sourceTime,video.duration-.001));
    if(!video.seeking&&Math.abs(video.currentTime-target)<.001&&video.readyState>=2)return;
    await new Promise((resolve,reject)=>{
      const done=error=>{
        clearTimeout(timer);
        video.removeEventListener('seeked',finish);
        error?reject(error):resolve();
      };
      const finish=()=>{if(!video.seeking&&video.readyState>=2&&Math.abs(video.currentTime-target)<.016)done();};
      const timer=setTimeout(()=>done(Error('定位视频帧超时')),7000);
      video.addEventListener('seeked',finish);
      if(!video.seeking||Math.abs(video.currentTime-target)>=.001)video.currentTime=target;
    });
  }
  function paint(ctx,id,at,tolerance=.016) {
    const asset=find(id);
    if(asset?.type==='image'){
      if(!imageFor(asset.image))return false;
      ctx.fillStyle='#101011';
      ctx.fillRect(0,0,1080,1920);
      pic(ctx,asset.image,0,0,1080,1920,0,asset.crop);
      if(asset.shade){ctx.fillStyle='#0005';ctx.fillRect(0,0,1080,1920);}
      return true;
    }
    const stable = video => !video.seeking && (at == null ||
      Math.abs(video.currentTime - Math.min(at, video.duration - .001)) <= tolerance);
    if(id==='legacy-a')return BackgroundMedia.paint(ctx,stable);
    if(id==='legacy-b')return StoryMedia.paint(ctx,stable);
    const video=entries.get(id)?.video;
    if(!video||video.readyState<2||(stable&&!stable(video)))return false;
    const k=Math.max(1080/video.videoWidth,1920/video.videoHeight);
    const w=k*video.videoWidth,h=k*video.videoHeight;
    ctx.drawImage(video,(1080-w)/2,(1920-h)/2,w,h);
    return true;
  }

  function adopt(plan,still) {
    if(active())return;
    const timing=schedule();
    state.sequence=plan.segments.flatMap(segment=>{
      if(segment.kind==='pause')return [{id:segment.pause.id,pause:structuredClone(segment.pause),at:segment.start}];
      const asset=segment.kind==='a'&&still?still:find('legacy-'+segment.kind);
      if(!asset)return [];
      const from=segment.source,to=from+segment.end-segment.start;
      const messages=segment.kind==='b'?state.story.bMessages:state.messages.map((message,i)=>({
        ...message,at:plan.baseStart+timing[i].end,history:timing[i].history,
        bubbleEnd:Number.isFinite(message.bubbleEnd)?plan.baseStart+message.bubbleEnd:undefined
      }));
      return [{id:uid(),assetId:asset.id,from,to,at:segment.start,continuity:asset.id,messages:messages.filter(message=>
        message.history ? segment.start===0 : message.at>=from&&message.at<to || plan.segments.filter(item=>item.kind===segment.kind).length===1
      ).map(message=>({...message}))}];
    });
    if (clips().some(item=>item.assetId)) clearLegacyMessages();
  }

  function placed() {
    let cursor=0;
    return clips().map(item=>{
      const start=magnetic()?cursor:Math.max(cursor,item.at ?? cursor);
      cursor=start+lengthOf(item);
      return { item,start,end:cursor };
    });
  }

  function preservePositions() {
    for(const {item,start} of placed()) item.at=start;
  }

  function nearestSlot(time, length, except) {
    const occupied=placed().filter(({item})=>item.id!==except);
    let cursor=0,best=null;
    for(const {start,end} of [...occupied,{start:Infinity,end:Infinity}]){
      if(start-cursor>=length-1e-7){
        const at=StoryModel.clamp(time,cursor,Math.max(cursor,start-length));
        if(best===null||Math.abs(at-time)<Math.abs(best-time))best=at;
      }
      cursor=end;
    }
    return best ?? 0;
  }

  function plan() {
    const segments=[];
    let previous, time=0, ended=false;
    const items=placed();
    function gap(end) {
      if(end-time>1e-7)segments.push({kind:'gap',source:0,start:time,end});
    }
    for(const [index,{item,start,end}] of items.entries()){
      gap(start);
      time=end;
      if(item.pause){
        const anchor=previous || items.slice(index+1).find(({item})=>item.assetId)?.item;
        segments.push({kind:'pause',id:item.id,pause:item.pause,assetId:anchor?.assetId,source:previous?.to??anchor?.from??0,start,end});
        if(item.pause.after==='end'){ended=true;break;}
      }else{
        segments.push({kind:'clip',id:item.id,assetId:item.assetId,source:item.from,start,end});
        previous=item;
      }
    }
    if(!ended){
      const lastOverlay=Math.max(0,...(state.story?.overlays||[]).map(item=>item.at+item.duration));
      gap(lastOverlay);
      time=Math.max(time,lastOverlay);
    }
    return {segments,duration:Math.max(.01,time),mediaEnd:items.at(-1)?.end??0,a:{start:0,end:0},baseStart:0};
  }

  function messages(point, timeline = plan()) {
    const item=clip(point.id);
    const visible=c=>c.messages.filter(message=>message.history||message.at>=c.from&&message.at<c.to);
    const past=[];
    const segments=timeline.segments;
    const offset=item.continuityOffset??0;
    let from=item.from+offset;
    for(let i=segments.findIndex(segment=>segment.id===item.id)-1;i>=0;i--){
      if(segments[i].kind==='gap')break;
      if(segments[i].kind==='pause')continue;
      const prior=clip(segments[i].id);
      const priorOffset=prior.continuityOffset??0;
      if(!item.continuity||prior.continuity!==item.continuity||Math.abs(prior.to+priorOffset-from)>.01)break;
      const delta=priorOffset-offset;
      past.unshift(...visible(prior).map(message=>delta?{
        ...message,at:message.at+delta,
        bubbleEnd:Number.isFinite(message.bubbleEnd)?message.bubbleEnd+delta:undefined,
        speechEnd:Number.isFinite(message.speechEnd)?message.speechEnd+delta:undefined
      }:message));
      from=prior.from+priorOffset;
    }
    return [...past,...visible(item)];
  }

  return {list,visible,legacyVisible,isAutoInbox,find,source,sound:id=>entries.get(id)?.audio,magnetic,placed,preservePositions,nearestSlot,normalize,clearLegacyMessages,migrateBackground,importFile,restore,pause,sync,seek,paint,active,clips,clip,adopt,plan,messages,uid};
})();
