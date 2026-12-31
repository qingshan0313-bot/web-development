/* Download once on export. Keep the same bytes for retries until replaced. */
(function(){
let current=null;
function standalone(record){
 const token=crypto.randomUUID(),origin=location.origin;
 const target=new URL('save-file.html',location.href);target.hash=token;
 // Open synchronously in the user's click; send only to this exact same-origin window.
 let child;let timer;
 const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',receive)};
 const receive=e=>{if(e.origin!==origin||e.source!==child||e.data?.token!==token)return;
  if(e.data.type==='polybuzz-save-ready')child.postMessage({type:'polybuzz-save-file',token,blob:record.blob,name:record.name},origin);
  if(e.data.type==='polybuzz-save-received'){cleanup();status('文件已交给独立保存窗口，请在该窗口选择保存位置。',record)}
 };
 window.addEventListener('message',receive);child=window.open(target.href,'_blank');
 if(!child){cleanup();status('保存窗口被拦截，请允许本站弹出窗口后再点击。原文件仍保留。',record);return}
 timer=setTimeout(()=>{cleanup();status('未能向保存窗口传递文件。请保留本页；可在 Chrome 独立标签页打开模拟器后导出。',record)},30000);
 status('正在将已生成文件交给独立保存窗口，无需重新编码…',record);
}

const status=(message,record=current)=>{if(record&&record===current)record.feedback.textContent=message};
function clear(){if(current){URL.revokeObjectURL(current.url);current=null}document.querySelector('#downloadReady')?.remove()}
function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('兼容下载准备失败，请重试下载'));reader.readAsDataURL(blob)})}
async function present(blob,name,container=document.querySelector('.export'),feedback=document.querySelector('#exportStatus')){
 if(!blob||!blob.size)throw Error('导出文件为空，请重新生成');
 const url=URL.createObjectURL(blob),record={blob,name,url,feedback};
 clear();current=record;
 const box=document.createElement('section');box.id='downloadReady';box.className='download-result';
 const info=document.createElement('p');info.textContent=name+' · '+(blob.size/1024/1024).toFixed(2)+' MB';box.append(info);
 const auto=container.matches('.export');
 if(auto && window.parent !== window && location.search.includes('frame')) {
  window.parent.postMessage({type:'frame:chat-export',blob,name},location.origin);
 }
 const link=document.createElement('a');link.className='downloadlink';link.download=name;link.href=url;
 link.textContent=auto?'重新下载':'下载项目';
 link.onclick=()=>status('已发起下载，请查看浏览器下载列表。未收到文件可重新下载。',record);
 box.append(link);
 const alternatives=document.createElement('details'),altTitle=document.createElement('summary');altTitle.textContent='其他保存方式';alternatives.append(altTitle);box.append(alternatives);
 if(typeof window.showSaveFilePicker==='function'){
  const save=document.createElement('button');save.className='wide';save.textContent='另存为…';
  save.onclick=async()=>{let writable;try{
   const handle=await window.showSaveFilePicker({suggestedName:name});
   writable=await handle.createWritable();await writable.write(blob);await writable.close();writable=null;
   status('已保存：'+name,record);
  }catch(err){if(writable)await writable.abort().catch(()=>{});status(err.name==='AbortError'?'已取消保存，文件仍可下载。':'当前窗口不允许另存，请使用下载链接。',record)}};
  alternatives.append(save);
 }
 const external=document.createElement('button');external.className='wide';external.textContent='独立窗口保存';external.onclick=()=>standalone(record);alternatives.append(external);
 const file=new File([blob],name,{type:blob.type});
 if(navigator.canShare?.({files:[file]})){
  const share=document.createElement('button');share.className='wide';share.textContent='系统分享 / 存储到文件';
  share.onclick=async()=>{try{await navigator.share({files:[file],title:name});status('已交给系统处理，请在系统中确认保存。',record)}catch(err){status(err.name==='AbortError'?'已取消分享，文件仍可下载。':'系统分享不可用，请选择其他保存方式。',record)}};alternatives.append(share);
 }
 const compatible=document.createElement('button');compatible.className='wide';compatible.textContent='准备兼容下载';
 // Large data URLs can exhaust WebView memory. Direct saving has no copy overhead.
 compatible.hidden=blob.size>64*1024*1024;
 compatible.onclick=async()=>{compatible.disabled=true;compatible.textContent='正在准备…';try{
  const data=await dataURL(blob);if(current!==record)return;
  const fallback=document.createElement('a');fallback.href=data;fallback.download=name;fallback.className='downloadlink';fallback.textContent='点击兼容下载';
  fallback.onclick=()=>status('已发起兼容下载，请检查浏览器下载列表。');compatible.replaceWith(fallback);
  status('兼容文件已就绪，请点击“点击兼容下载”。');
 }catch(err){status(err.message,record);compatible.disabled=false;compatible.textContent='重试兼容下载'}};alternatives.append(compatible);
 if(blob.type==='video/quicktime'){const hint=document.createElement('p');hint.className='note';hint.textContent='透明 MOV 已生成。浏览器通常不能预览 ProRes，请保存后导入剪映 / PR 检查透明叠加。';box.append(hint)}
 if(/^(image|video)\//.test(blob.type)&&blob.type!=='video/quicktime'){
  const details=document.createElement('div'),summary=document.createElement('p');summary.textContent='文件预览 · 可右键另存';details.append(summary);
  const media=document.createElement(blob.type.startsWith('image/')?'img':'video');media.src=url;
  if(media.tagName==='VIDEO'){media.controls=true;media.preload='metadata';media.playsInline=true}else media.alt='导出的 PNG 原图';
  details.append(media);box.append(details);
 }
 container.append(box);
 if(auto){
  try{link.click()}catch{status('浏览器未能自动下载，请点击“重新下载”。',record)}
 }else status('项目已准备好，请点击“下载项目”。',record);
}
window.exportFiles={present,clear};
})();
