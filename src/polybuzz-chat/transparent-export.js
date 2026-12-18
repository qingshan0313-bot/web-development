async function exportAlphaMOV(start,end,o,fps,{paint,filename}={}){
 const count=Math.ceil((end-start)*fps);if(count>1800)throw Error('透明 MOV 单次最多 1800 帧，请缩短范围或降低帧率');
 const e=await BackgroundMedia.engine();if(cancelled)return;let files=[],bytes=0;
 const progress=({progress})=>{if(progress>=0&&progress<=1){$('#progress').value=.6+.4*progress;$('#exportStatus').textContent=`正在编码透明 MOV · ${Math.round(progress*100)}%`}};
 e.on('progress',progress);activeEncoder=e;
 try{
 for(let i=0;i<count&&!cancelled;i++){
  const data=new Uint8Array(await (await blobCanvas(paint?paint(start+i/fps):outputCanvas(start+i/fps,{...o,transparent:true},false))).arrayBuffer());bytes+=data.byteLength;
  if(bytes>220*1024*1024)throw Error('当前片段超过本机编码内存预算，请改用 720p 或分段导出');
  const name=`alpha_${String(i).padStart(5,'0')}.png`;await e.writeFile(name,data);files.push(name);
  $('#progress').value=.6*(i+1)/count;$('#exportStatus').textContent=`准备透明帧 ${i+1} / ${count}`;if(i%3===0)await new Promise(r=>setTimeout(r,0));
 }
 if(cancelled)return;
 $('#exportStatus').textContent='正在本机编码 ProRes 4444（保留透明通道）…';
 const code=await e.exec(['-framerate',String(fps),'-i','alpha_%05d.png','-c:v','prores_ks','-profile:v','4','-qscale:v','4','-pix_fmt','yuva444p10le','-alpha_bits','16','-threads','1','-an','-y','alpha.mov']);
 if(cancelled)return;if(code!==0)throw Error('MOV 编码失败，请降低分辨率或缩短时间范围后重试');
 const data=await e.readFile('alpha.mov');await download(new Blob([data],{type:'video/quicktime'}),filename||safeName()+'-alpha.mov');
 }finally{activeEncoder=null;e.off('progress',progress);for(const name of [...files,'alpha.mov'])await e.deleteFile(name).catch(()=>{});}
}
let activeEncoder=null;
