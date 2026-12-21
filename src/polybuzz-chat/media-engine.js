/* Local-only media processing. No uploaded audio/video is sent to a server. */
const BackgroundMedia=(()=>{
 const video=document.createElement('video');video.playsInline=true;video.preload='auto';video.muted=true;
 let file=null,url='',ff=null,loading=null,asr=null,busy=false,status='',revision=0,rejectASR=null,progressListener=null;
 const note=t=>{status=t;progressListener?.(t);const el=document.querySelector('#mediaStatus');if(el)el.textContent=t;const sequenceStatus=document.querySelector('#sequenceAsrStatus');if(sequenceStatus)sequenceStatus.textContent=t;if(typeof exporting!=='undefined'&&exporting){const out=document.querySelector('#exportStatus');if(out)out.textContent=t}};
 function settings(){return state.videoSettings||{start:0,end:0,short:'freeze',sound:true}}
 function duration(){const s=settings();return Math.max(0,(Number(s.end)||video.duration||0)-(Number(s.start)||0))}
 function position(t){const s=settings(),d=duration(),start=Number(s.start)||0;return start+Math.min(Math.max(0,d-.025),s.short==='loop'&&d>0?t%d:t)}
 function sync(t,play=false,recording=false,mute=false,volume=1){video.volume=volume;if(!file||!video.videoWidth)return;const s=settings(),ended=t>=duration(),want=position(t);video.muted=recording||mute||s.sound===false||ended;video.playbackRate=recording?1:playbackSpeed();if(Math.abs(video.currentTime-want)>(play?.15:.015)&&!video.seeking)video.currentTime=want;if(play&&(!ended||s.short==='loop'))video.play().catch(()=>{});else video.pause()}
 async function seek(t){return seekSource(position(t))}
 async function seekSource(source){if(!file)return;video.pause();const p=Math.min(source,Math.max(0,video.duration-.001));if(!video.seeking&&Math.abs(video.currentTime-p)<.001&&video.readyState>=2)return;await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('视频定位超时，请重试'))},15000);const cleanup=()=>{clearTimeout(timer);video.removeEventListener('seeked',done);video.removeEventListener('error',fail)};const done=()=>{cleanup();resolve()};const fail=()=>{cleanup();reject(Error('视频无法解码'))};video.addEventListener('seeked',done);video.addEventListener('error',fail);video.currentTime=p})}
 function syncSource(source, play, recording, mute = false,volume=1) {
   video.volume=volume;
   if (!file || !video.videoWidth) return;
   const target = Math.min(source, Math.max(0, video.duration - .001));
   const needsSeek = Math.abs(video.currentTime - target) > (play ? .12 : .01);
   if (!play || needsSeek || video.seeking) video.pause();
   video.muted = !play || recording || mute || needsSeek || video.seeking || settings().sound === false;
   if (needsSeek && !video.seeking) video.currentTime = target;
   if (play && !needsSeek && !video.seeking && video.paused) {
     video.playbackRate = recording ? 1 : playbackSpeed();
     video.play().catch(() => {});
   }
 }
 video.addEventListener('seeked',()=>{if(!exporting)draw()});
 function paint(c,accept){if(!file||video.readyState<2||(accept&&!accept(video)))return false;const k=Math.max(1080/video.videoWidth,1920/video.videoHeight);c.drawImage(video,(1080-video.videoWidth*k)/2,(1920-video.videoHeight*k)/2,video.videoWidth*k,video.videoHeight*k);return true}
 async function attach(f,restore=false,range=null){if(!f)return;if(f.size>500*1024*1024)throw Error('本期支持 500 MB 以内视频，请先裁剪大文件');const next=URL.createObjectURL(f);video.pause();video.src=next;try{await new Promise((ok,no)=>{video.onloadeddata=ok;video.onerror=()=>no(Error('浏览器无法播放此视频，请使用 H.264 MP4'));setTimeout(()=>no(Error('读取视频超时')),15000)});if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('视频时长无效');if(url)URL.revokeObjectURL(url);url=next;file=f;revision++;if(restore){state.videoSettings.start=Math.min(Math.max(0,Number(state.videoSettings.start)||0),Math.max(0,video.duration-.1));state.videoSettings.end=Math.min(video.duration,Math.max(state.videoSettings.start+.1,Number(state.videoSettings.end)||video.duration))}if(!restore){if(state.presetLegacy)delete state.presetLegacy['legacy-a'];state.videoKey=crypto.randomUUID();state.videoSettings={start:0,end:video.duration,short:'freeze',sound:true};if(state.story){delete state.story.a;state.story.pauses=[];}state.videoName=f.name;state.transcript=null;state.messages.forEach(m=>{if(m.alignment)m.alignment='stale'});}if(range)applyRange(range);if(!presetPreviewPage)await saveLocal(f);note(`已载入 ${f.name} · ${video.duration.toFixed(1)} 秒`);editor();update();await seek(time)}catch(e){URL.revokeObjectURL(next);if(url)video.src=url;else video.removeAttribute('src');throw e}}
 function applyRange(range){
   const s=settings();
   if(Math.abs(s.start-range.start)<1e-6&&Math.abs(s.end-range.end)<1e-6)return false;
   s.start=range.start;s.end=range.end;
   state.transcript=null;
   state.messages.forEach(m=>{if(m.alignment)m.alignment='stale'});
   return true;
 }
 function clear(keepCache=false,silent=false){const key=state.videoKey||'background';revision++;video.pause();video.removeAttribute('src');video.load();if(url)URL.revokeObjectURL(url);url='';file=null;delete state.videoName;delete state.videoKey;if(state.presetLegacy)delete state.presetLegacy['legacy-a'];delete state.videoSettings;if(state.story)delete state.story.a;delete state.transcript;if(!keepCache)saveLocal(null,key).catch(()=>{});if(!silent){note('已移除背景视频');editor();update()}}
 function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('frame-polybuzz-media-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async function saveLocal(f,key=state.videoKey||'background'){try{const d=await db();await new Promise((ok,no)=>{const tx=d.transaction('files','readwrite');if(f)tx.objectStore('files').put(f,key);else tx.objectStore('files').delete(key);tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});d.close()}catch{note('视频可用，但浏览器空间不足，刷新后需重新选择视频')}}
 async function restore(){if(!state.videoName)return;const owner=state,key=state.videoKey||'background';try{const d=await db(),f=await new Promise((ok,no)=>{const r=d.transaction('files').objectStore('files').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});d.close();if(state!==owner)return;if(f&&f.name===state.videoName)await attach(f,true);else note('项目保留了视频时间设置，请重新选择原视频')}catch{note('请重新选择背景视频')}}
 async function blobURL(url,type){const r=await fetch(url);if(!r.ok)throw Error('处理组件下载失败，请检查网络后重试');return URL.createObjectURL(new Blob([await r.arrayBuffer()],{type}))}
 async function engine(){if(ff)return ff;if(loading)return loading;loading=(async()=>{note('首次加载本机视频处理组件（约 32 MB）…');const {FFmpeg}=await import('./vendor/ffmpeg/index.js');const e=new FFmpeg();const base='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';const urls=await Promise.all([blobURL(base+'/ffmpeg-core.js','text/javascript'),blobURL(base+'/ffmpeg-core.wasm','application/wasm')]);try{await e.load({coreURL:urls[0],wasmURL:urls[1]});ff=e;note('本机视频处理组件已就绪');return e}finally{urls.forEach(URL.revokeObjectURL)}})();try{return await loading}finally{loading=null}}
 function cancel(){revision++;rejectASR?.(Error('已取消'));rejectASR=null;asr?.terminate();asr=null;if(ff){ff.terminate();ff=null}busy=false;progressListener=null;note('已取消；原脚本和时间设置保留');editor()}
 async function extract(run){const e=await engine(),s=settings();if(run!==revision)throw Error('已取消');note('正在本机提取选定片段的音频…');await e.writeFile('source-video',new Uint8Array(await file.arrayBuffer()));try{const code=await e.exec(['-ss',String(s.start||0),'-i','source-video','-t',String(duration()),'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le','-y','speech.wav']);if(code!==0)throw Error('无法提取音频：请确认视频包含声音轨道');const wav=await e.readFile('speech.wav');const ac=new AudioContext({sampleRate:16000});try{const buffer=await ac.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));return buffer.getChannelData(0).slice()}finally{await ac.close()}}finally{await e.deleteFile('source-video').catch(()=>{});await e.deleteFile('speech.wav').catch(()=>{})}}
 async function recognize(){if(busy||exporting)return;if(!file){toast('请先上传背景视频');return}if(duration()>120){toast('请将识别片段裁剪至 120 秒以内');return}busy=true;const run=++revision;editor();try{const samples=await extract(run);if(run!==revision)return;if(Math.max(...samples.subarray(0,16000).map(Math.abs))===0&&samples.every(v=>Math.abs(v)<.0001))throw Error('选定片段没有可识别的声音');note('加载本机 Whisper 模型，首次需下载；请保持页面打开…');asr=new Worker('speech-worker.js',{type:'module'});const chunks=await new Promise((resolve,reject)=>{rejectASR=reject;asr.onerror=e=>reject(Error(e.message||'识别组件加载失败'));asr.onmessage=({data})=>{if(data.type==='progress')note(data.text);else if(data.type==='result')resolve(data.chunks);else if(data.type==='error')reject(Error(data.message))};asr.postMessage({samples,language:state.speechLanguage||'english'},[samples.buffer])});if(run!==revision)return;state.transcript=chunks;useTranscript({recognition:true})}catch(e){if(run===revision)note('识别未完成：'+e.message+'。可重试或导入带时间戳的字幕。')}finally{if(run===revision){rejectASR=null;busy=false;asr?.terminate();asr=null;editor();persist()}}}
 async function hasAudio(encoder, source){
   // The browser's ffprobe writes probe results to stdout.
   let found=false, failed=false;
   const read=({type,message})=>{
     const line=message.trim();
     if(type==='stdout'&&/^\d+$/.test(line))found=true;
     if(type==='stderr'&&line&&line!=='Aborted()')failed=true;
   };
   encoder.on('log',read);
   try{
     const result=await encoder.ffprobe(['-v','error','-select_streams','a:0','-show_entries','stream=index','-of','csv=p=0',source]);
     // This WASM build may retain its initial -1 after a successful probe.
     if(result!==0&&(result!==-1||failed))throw Error('无法读取视频音轨');
     return found;
   }finally{encoder.off('log',read);}
 }
 async function recognizeClips(clips, {raw=false,onProgress=null} = {}) {
   if (busy || exporting) throw Error('请先完成当前处理');
   if (clips.reduce((sum,clip)=>sum+clip.to-clip.from,0)>120) throw Error('单次识别最多 120 秒，请分段识别');
   if (clips.some(clip=>!ProjectMedia.source(clip.assetId))) throw Error('请在素材区重新导入缺失的视频');
   const run=++revision;
   busy=true;
   progressListener=onProgress;
   const results=[];
   const check=()=>{if(run!==revision)throw Error('已取消识别');};
   try {
     const encoder=await engine();
     check();
     asr=new Worker('speech-worker.js',{type:'module'});
     for (const [index,clip] of clips.entries()) {
       check();
       note('提取音频 · 片段 '+(index+1)+' / '+clips.length);
       let samples;
       try {
         await encoder.writeFile('sequence-source',new Uint8Array(await ProjectMedia.source(clip.assetId).arrayBuffer()));
         check();
         if(!await hasAudio(encoder,'sequence-source'))continue;
         const code=await encoder.exec(['-ss',String(clip.from),'-i','sequence-source','-t',String(clip.to-clip.from),'-vn',
           '-ac','1','-ar','16000','-c:a','pcm_s16le','-y','sequence-audio.wav']);
         if(code!==0)throw Error('无法提取视频原声');
         const wav=await encoder.readFile('sequence-audio.wav');
         const audio=new AudioContext({sampleRate:16000});
         try { samples=(await audio.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength))).getChannelData(0).slice(); }
         finally { await audio.close(); }
       } finally {
         await Promise.allSettled(['sequence-source','sequence-audio.wav'].map(name=>encoder.deleteFile(name)));
       }
       check();
       if(samples.every(sample=>Math.abs(sample)<.0001))continue;
       const chunks=await new Promise((resolve,reject)=>{
         rejectASR=reject;
         asr.onerror=error=>reject(Error(error.message||'识别组件加载失败'));
         asr.onmessage=({data})=>{
           if(data.type==='progress')note(data.text);
           if(data.type==='result')resolve(data.chunks);
           if(data.type==='error')reject(Error(data.message));
         };
         asr.postMessage({samples,language:state.speechLanguage||'english'},raw?[samples.buffer]:[]);
       });
       check();
       if(raw){
         results.push({id:clip.id,chunks:chunks.filter(chunk=>typeof chunk.text==='string'&&
           Number.isFinite(chunk.timestamp?.[0])&&Number.isFinite(chunk.timestamp?.[1])&&
           chunk.timestamp[0]>=0&&chunk.timestamp[1]>chunk.timestamp[0]&&chunk.timestamp[0]<clip.to-clip.from)
           .map(chunk=>({...chunk,timestamp:[chunk.timestamp[0],Math.min(chunk.timestamp[1],clip.to-clip.from)]}))});
         continue;
       }
       const messages=ScriptAlignment.generate(chunks).map(message=>({
         ...message,at:StoryModel.round(clip.from+message.at),speechEnd:clip.from+message.speechEnd
       })).filter(message=>message.at<clip.to);
       if(messages.length)results.push({id:clip.id,messages,samples});
     }
     return results;
   } finally {
     if(run===revision){
       rejectASR=null;
       asr?.terminate();
       asr=null;
       busy=false;
       progressListener=null;
     }
   }
 }
 // Copy the recorded picture and add original audio from the same source time range.
 async function addExportAudio(recording,start,end,filter=[]){
   const source=file;
   const audioLength=Math.min(end,duration())-start;
   if(!source||audioLength<=0)return recording;
   const sourceStart=(Number(settings().start)||0)+start;
   const mp4=recording.type==='video/mp4';
   const extension=mp4?'mp4':'webm';
   const picture='recorded-picture.'+extension;
   const input='original-video';
   const output='combined-export.'+extension;
   const encoder=await engine();
   if(cancelled)return recording;
   activeEncoder=encoder;
   try{
     note('正在合入背景视频原声…');
     await encoder.writeFile(picture,new Uint8Array(await recording.arrayBuffer()));
     await encoder.writeFile(input,new Uint8Array(await source.arrayBuffer()));
     const code=await encoder.exec([
       '-i',picture,'-ss',String(sourceStart),'-t',String(audioLength),'-i',input,
       '-map','0:v:0','-map','1:a:0?','-c:v','copy','-c:a',mp4?'aac':'libopus',...filter,
       ...(mp4?['-movflags','+faststart']:[]),'-y',output
     ]);
     if(code!==0)throw Error('原声音轨合成失败，请重试导出');
     const bytes=await encoder.readFile(output);
     if(!bytes.length)throw Error('视频文件为空，请重试导出');
     return new Blob([bytes],{type:recording.type});
   }finally{
     if(activeEncoder===encoder){
       await Promise.allSettled([picture,input,output].map(name=>encoder.deleteFile(name)));
       activeEncoder=null;
     }
   }
 }
 function snapshot(){state.chatUndo={messages:structuredClone(state.messages),history:state.history,appearance:RecognitionAppearance.snapshot(state)};delete state.alignmentUndo}
 function generateBubbles(recognition=false){const messages=ScriptAlignment.generate(state.transcript||[]);if(!messages.length){note('未找到带时间的台词，原有气泡已保留');return}stop();snapshot();state.messages=messages;state.history=0;if(recognition)RecognitionAppearance.apply(state);time=0;selected=-1;note(`已生成 ${messages.length} 条同步气泡。点击「从头播放检查」，可直接修改下方文字和出现时间。`);editor();update()}
 function useTranscript({recognition=false}={}){if(!state.transcript?.length){note('暂无可用识别结果，原有气泡已保留');return}const isDefault=state.messages.length===initial.messages.length&&state.messages.every((m,i)=>m.text===initial.messages[i].text&&m.role===initial.messages[i].role&&m.type===initial.messages[i].type);if(!state.messages.length||isDefault){generateBubbles(recognition);return}const d=document.createElement('dialog');d.innerHTML='<p>已有编辑过的聊天内容，如何使用识别结果？</p><button data-choice="generate">用识别台词替换气泡</button> <button data-choice="align">保留脚本，只匹配时间</button> <button data-choice="cancel">暂不处理</button>';document.body.append(d);d.addEventListener('click',e=>{const choice=e.target.dataset.choice;if(!choice)return;d.close();d.remove();if(choice==='generate')generateBubbles(recognition);else if(choice==='align')applyAlignment()});d.addEventListener('cancel',()=>d.remove());d.showModal();note('识别结果已保留，请选择生成气泡或匹配已有脚本')}
 function undoChat(){if(!state.chatUndo)return;stop();state.messages=state.chatUndo.messages;state.history=state.chatUndo.history;Object.assign(state,state.chatUndo.appearance||{});delete state.chatUndo;time=0;selected=-1;note('已撤销，恢复之前的气泡及时间');editor();update()}
 function applyAlignment(){if(!state.transcript?.length){toast('请先识别音频或导入字幕');return}snapshot();const result=ScriptAlignment.align(state.messages,state.transcript);state.history=0;result.forEach((r,i)=>{const m=state.messages[i];m.alignment=r.status;m.confidence=r.confidence;if(r.status==='matched'){m.at=Math.round(r.at*100)/100;m.mode='pop';m.history=false;m.speechEnd=r.end}});note(`已匹配 ${result.filter(r=>r.status==='matched').length}/${result.length} 条气泡；未匹配的句子请检查内容或时间。`);editor();update()}
 function videoPreferences(){
   if(!state.videoName)return '';
   const s=settings();
   return `<details><summary>已关联背景视频</summary><p class="subtle">${esc(state.videoName)}</p>
   <label>视频短于聊天时<select data-media="short"><option value="freeze">停在最后一帧</option><option value="loop" ${s.short==='loop'?'selected':''}>仅循环画面</option></select></label>
   <label class="check"><input type="checkbox" data-media="sound" ${s.sound!==false?'checked':''}>播放原声</label></details>`;
 }
 function alignmentPanel(open,subtitlesOpen=false){
   const count=state.transcript?.length||0;
   return `<details ${open?'open':''}><summary>调整台词时间</summary>
   <button type="button" id="pasteScriptMatch" class="wide">重新对齐已有台词</button>
   <p class="subtle">粘贴新台词并按视频原声生成气泡，请打开「新建对话 → 粘贴脚本」。</p>
   <details data-subtitle-tools ${subtitlesOpen?'open':''}><summary>导入字幕文件</summary>
   <label>导入 SRT / Whisper JSON<input id="transcriptFile" type="file" accept=".srt,.json"></label>
   <div class="asset-actions"><button id="realign">按当前台词重新匹配</button>
   <button id="generateBubbles">用字幕生成气泡</button>
   ${state.chatUndo?'<button id="undoChat">撤销旧版生成 / 匹配</button>':''}</div>
   <p class="subtle">字幕时间从所选片段起点计。识别视频原声可用素材区的「识别并生成气泡」。</p>
   <p id="mediaStatus" class="subtle" role="status">${esc(status|| (count?'已载入 '+count+' 条字幕':'暂无字幕'))}</p></details></details>`;
 }
 return {videoPreferences,alignmentPanel,applyRange,get sourceFile(){return file},sync,seek,syncSource,seekSource,paint,attach,clear,restore,recognize,recognizeClips,cancel,engine,hasAudio,addExportAudio,applyAlignment,useTranscript,undoChat,note,get busy(){return busy},get loaded(){return !!file},get length(){return video.duration||0},duration,pause(){video.pause()}};
})();

// Estimate voiced fundamental frequency from 16 kHz mono audio.
// Use the first strong autocorrelation peak to avoid octave errors.
function bubblePitch(samples,start,end){
  const values=[];
  const limit=Math.min(samples.length,Math.floor(end*16000));
  for(let i=Math.max(0,Math.floor(start*16000));i+640<=limit;i+=480){
    let energy=0;
    for(let j=0;j<400;j+=2)energy+=samples[i+j]**2;
    if(energy<.003)continue;
    let previous=0;
    for(let lag=44;lag<=232;lag+=2){
      let power=0,cross=0;
      for(let j=0;j<400;j+=2){
        const v=samples[i+j+lag];
        power+=v*v;
        cross+=v*samples[i+j];
      }
      const score=2*cross/(energy+power);
      if(previous>.72&&score<previous){
        if(lag>46)values.push(16000/(lag-2));
        break;
      }
      previous=score;
    }
  }
  return values.length>=4?values.sort((a,b)=>a-b)[values.length>>1]:0;
}
