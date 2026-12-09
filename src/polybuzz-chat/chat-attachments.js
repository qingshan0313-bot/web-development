'use strict';

const ChatAttachments=(()=>{
 const isMedia=message=>message.type==='image'||message.type==='video';
 const safeImage=value=>typeof value==='string'&&/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
 const images=message=>Array.isArray(message.images)?message.images.filter(safeImage).slice(0,8):safeImage(message.image)?[message.image]:[];
 const index=(message,items=images(message))=>Math.max(0,Math.min(items.length-1,Math.floor(Number(message.imageIndex)||0)));
 const video=message=>message.type==='video'&&typeof message.videoAsset==='string'&&ProjectMedia.find(message.videoAsset);
 function poster(message){
  return message.type==='video'?video(message)?.thumb:images(message)[index(message)];
 }
 function measure(message){
  const source=poster(message);
  const image=source&&imageFor(source);
  const ratio=image?image.naturalHeight/image.naturalWidth:1;
  const width=ratio>1.2?500:630;
  return {width,height:Math.round(Math.max(230,Math.min(680,width*ratio)))};
 }
 function triangle(c,x,y,r){
  rr(c,x-r,y-r,2*r,2*r,r,'#0008');
  c.fillStyle='#fff';c.beginPath();c.moveTo(x-9,y-15);c.lineTo(x+15,y);c.lineTo(x-9,y+15);c.closePath();c.fill();
 }
 function paint(c,message,x,y,w,h,hit){
  const src=poster(message);
  const placeholder=message.type==='video'?'Video':'Photo';
  if(src)pic(c,src,x,y,w,h,26);
  else{
   rr(c,x,y,w,h,26,'#25222c');
   text(c,placeholder,x+30,y+62,34,'#bab4c7');
  }
  if(message.type==='video'){
   const cx=x+w/2,cy=y+h/2;
   triangle(c,cx,cy,49);
   if(hit&&message.videoAsset&&src)hit({x:cx-52,y:cy-52,w:104,h:104,attachment:message});
   const seconds=Math.ceil(video(message)?.length||0);
   if(seconds){
    const duration=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    rr(c,x+w-121,y+h-58,101,40,12,'#0009');
    text(c,duration,x+w-105,y+h-29,27,'#fff','600');
   }
   return;
  }
  const items=images(message);
  if(items.length<2)return;
  const current=index(message,items);
  const base=x+20,top=y+h-71;
  rr(c,base,top,200,52,22,'#0009');
  text(c,'‹',base+13,top+39,48,current?'#fff':'#888');
  text(c,(current+1)+'/'+items.length,base+75,top+36,30,'#fff','600');
  text(c,'›',base+157,top+39,48,current<items.length-1?'#fff':'#888');
  if(current&&hit)hit({x:base,y:top,w:58,h:52,attachment:message,step:-1});
  if(current<items.length-1&&hit)hit({x:base+142,y:top,w:58,h:52,attachment:message,step:1});
 }
 function play(message){
  const file=message.videoAsset&&ProjectMedia.source(message.videoAsset);
  if(!file){toast('请重新导入原视频后播放');return;}
  stop();
  const dialog=document.createElement('dialog');
  dialog.className='chat-attachment-player';
  const button=document.createElement('button');
  button.textContent='关闭';
  button.onclick=()=>dialog.close();
  const player=document.createElement('video');
  const url=URL.createObjectURL(file);
  player.src=url;
  player.controls=true;
  player.playsInline=true;
  dialog.append(button,player);
  dialog.addEventListener('close',()=>{
   player.pause();
   URL.revokeObjectURL(url);
   dialog.remove();
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  player.play().catch(()=>{});
 }
 return {isMedia,images,index,poster,measure,paint,play};
})();
