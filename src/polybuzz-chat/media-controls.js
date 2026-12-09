async function loadVideoA(file) {
  if (!file || exporting) return;
  if (BackgroundMedia.busy) { toast('请先取消当前识别'); return; }
  const relink = !BackgroundMedia.loaded && state.videoName === file.name && !!state.videoSettings;
  stop();
  time = 0;
  await BackgroundMedia.attach(file, relink);
  if (!relink) StoryEditor.reset();
}

for (const type of ['dragover','dragleave','drop']) {
  $('#editor').addEventListener(type, event => {
    const area = event.target.closest('[data-file-drop]');
    if (!area) return;
    if (type !== 'dragleave') event.preventDefault();
    const input = area.querySelector('input');
    if (type === 'dragover') event.dataTransfer.dropEffect = input.disabled || exporting ? 'none' : 'copy';
    area.classList.toggle('drag-active', type === 'dragover' && !input.disabled && !exporting);
    if (type !== 'drop' || input.disabled || exporting || !event.dataTransfer.files.length) return;
    if (event.dataTransfer.files.length !== 1) { toast('请一次拖入一个文件'); return; }
    input.files = event.dataTransfer.files;
    input.dispatchEvent(new Event('change', {bubbles:true}));
  });
}
$('#editor').addEventListener('change',({target:input})=>{
 if(!input.dataset.media||exporting||BackgroundMedia.busy||!state.videoSettings)return;
 state.videoSettings[input.dataset.media]=input.type==='checkbox'?input.checked:input.value;
 update();
});

function subtitleSeconds(value){
 const time=value.trim().split(/\s+/)[0].replace(',','.').split(':').map(Number);
 return time.length===3?time[0]*3600+time[1]*60+time[2]:NaN;
}

$('#alignmentPanel').addEventListener('change',async({target:input})=>{
 const file=input.files?.[0];
 if(input.id!=='transcriptFile'||!file||exporting||BackgroundMedia.busy)return;
 const owner=state;
 try{
   if(file.size>2*1024*1024)throw Error('字幕文件请控制在 2 MB 以内');
   const raw=await file.text();
   let chunks;
   if(/\.json$/i.test(file.name)){
     const data=JSON.parse(raw);
     chunks=Array.isArray(data)?data:data.chunks;
   }else{
     chunks=raw.trim().split(/\r?\n\s*\r?\n/).flatMap(block=>{
       const lines=block.split(/\r?\n/);
       const i=lines.findIndex(line=>line.includes('-->'));
       return i<0?[]:[{text:lines.slice(i+1).join(' '),timestamp:lines[i].split('-->').map(subtitleSeconds)}];
     });
   }
   if(!Array.isArray(chunks)||!chunks.length||chunks.length>3500||chunks.some(chunk=>
     typeof chunk?.text!=='string'||!Array.isArray(chunk.timestamp)||!Number.isFinite(chunk.timestamp[0])||
     chunk.timestamp[0]<0||!Number.isFinite(chunk.timestamp[1])||chunk.timestamp[1]<chunk.timestamp[0]))
     throw Error('字幕格式无效，需要台词和有效的起止时间');
   if(state!==owner)return;
   state.transcript=chunks;
   BackgroundMedia.note('已载入 '+chunks.length+' 条字幕，请选择匹配或生成。');
   persist();
 }catch(error){BackgroundMedia.note(error.message);toast(error.message);}
 finally{input.value='';}
});
$('#alignmentPanel').addEventListener('click',({target})=>{
 if(exporting||BackgroundMedia.busy)return;
 const id=target.closest('button')?.id;
 if(id==='undoChat')BackgroundMedia.undoChat();
 if(!['generateBubbles','realign'].includes(id))return;
 if(!state.transcript?.length){toast('请先导入字幕');return;}
 try{
   StoryEditor.applyTranscript(id==='realign');
 }catch(error){toast(error.message);}
});
