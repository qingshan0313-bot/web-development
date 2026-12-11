'use strict';
(()=>{
 const token=location.hash.slice(1),origin=location.origin,source=window.opener;
 const info=document.querySelector('#file'),status=document.querySelector('#status'),save=document.querySelector('#save'),link=document.querySelector('#download');
 let record=null,url=null;
 function ready(){source?.postMessage({type:'polybuzz-save-ready',token},origin)}
 const retry=setInterval(()=>{if(!record)ready()},1000);
 const timeout=setTimeout(()=>{clearInterval(retry);if(!record)status.textContent='未收到文件。请回到原页面重新点击“独立窗口保存”，并允许弹出窗口。'},25000);
 window.addEventListener('message',e=>{
  if(e.origin!==origin||e.source!==source||e.data?.type!=='polybuzz-save-file'||e.data.token!==token||!(e.data.blob instanceof Blob)||!e.data.blob.size)return;
  if(record)return;record={blob:e.data.blob,name:String(e.data.name||'polybuzz.mov').replace(/[\\/\r\n]/g,'_')};clearInterval(retry);clearTimeout(timeout);
  url=URL.createObjectURL(record.blob);link.href=url;link.download=record.name;link.hidden=false;save.disabled=false;
  info.textContent=record.name+' · '+(record.blob.size/1024/1024).toFixed(2)+' MB';status.textContent='文件已接收，请选择保存位置。';
  source.postMessage({type:'polybuzz-save-received',token},origin);
  if(typeof window.showSaveFilePicker!=='function')save.textContent='下载文件';
 });
 save.onclick=async()=>{
  if(!record)return;if(typeof window.showSaveFilePicker!=='function'){link.click();return}
  let writable;try{
   const handle=await window.showSaveFilePicker({suggestedName:record.name});save.disabled=true;status.textContent='正在写入文件，请勿关闭窗口…';
   writable=await handle.createWritable();await record.blob.stream().pipeTo(writable);writable=null;
   status.textContent='已保存：'+record.name;
  }catch(e){if(writable)await writable.abort().catch(()=>{});status.textContent=e.name==='AbortError'?'已取消，文件仍保留，可以再次保存。':'无法打开保存位置，请点击“直接下载原文件”。'}finally{save.disabled=false}
 };
 link.onclick=()=>{status.textContent='已请求浏览器下载，请检查下载列表；此提示不代表保存已完成。'};
 if(!source){clearInterval(retry);clearTimeout(timeout);status.textContent='请从模拟器导出结果中的“独立窗口保存”打开此页。'}else ready();
})();
