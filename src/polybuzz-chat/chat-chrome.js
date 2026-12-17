// Vector UI stays crisp in preview and at either export resolution.
function uiPath(c,path,color='#eee',width=2.6,fill=false){const p=new Path2D(path);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';fill?c.fill(p):c.stroke(p)}
function uiIcon(c,kind,x,y,size,color='#eee'){c.save();c.translate(x,y);c.scale(size/32,size/32);
const paths={back:'M21 4 L9 16 L21 28',chevron:'M10 13 L16 19 L22 13',book:'M11 5 H4 V26 H12 L16 30 L20 26 H28 V5 H22 M16 3 V16 M16 22 V22.5',menu:'M3 6 H28 M3 16 H15 M3 26 H13',spark:'M16 3 Q18 14 29 16 Q18 18 16 29 Q14 18 3 16 Q14 14 16 3 Z',bubble:'M19 3 C1 -1 -4 25 12 28 Q19 31 25 27 L29 29 L28 21 Q32 15 28 10',speaker:'M5 14 L10 14 L15 9 V24 L10 19 H5 Z',waves:'M20 11 Q26 16 20 22 M25 6 Q34 16 25 27',brain:'M14 4 C9 0 7 5 8 8 C2 6 1 14 6 16 C0 20 5 26 9 24 C7 30 14 33 14 27 Z M18 4 C23 0 25 5 24 8 C30 6 31 14 26 16 C32 20 27 26 23 24 C25 30 18 33 18 27 Z'};
if(kind==='poly'){
// Trace the six open, interlocking strokes in the supplied PolyBuzz reference.
// Keep each break: joining these strokes produces an incorrect six-pointed star.
c.scale(.5,.5);
for(const path of [
'M18 43 L2 16 Q1 13 5 13 H12',
'M8 31 L26 2 Q28 -1 30 2 L35 10',
'M28 15 H59 Q63 15 61 19 L57 26',
'M46 22 L62 49 Q64 52 60 52 H52',
'M56 36 L38 65 Q36 68 34 65 L29 57',
'M36 51 H5 Q1 51 3 47 L7 40'
])uiPath(c,path,color,4.5);
}
else if(kind==='grid'){for(let j=0;j<2;j++)for(let i=0;i<2;i++){c.beginPath();c.roundRect(3+i*17,3+j*17,10,10,2);c.strokeStyle=color;c.lineWidth=2.6;c.stroke()}c.beginPath();c.arc(32,-3,4,0,Math.PI*2);c.fillStyle='#ff3038';c.fill()}
else if(kind==='magic'){uiPath(c,'M20 3 C8 -1 1 7 2 17 C3 27 14 32 23 27 L29 29 L27 22 Q31 16 28 12',color,2.2);uiIcon(c,'spark',9,9,17,color);uiIcon(c,'spark',23,0,10,color)}
else {uiPath(c,paths[kind]||'',color,2.6,['spark','brain','speaker'].includes(kind));if(kind==='menu')uiIcon(c,'spark',22,17,13,color)}c.restore()}
function fitChatLabel(c,value,max,size,weight='400'){
 c.save();
 c.font=`${weight} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,'chat')}`;
 const label=String(value).replace(/\s+/g,' ').trim();
 if(c.measureText(label).width<=max){c.restore();return label;}
 const letters=typeof Intl.Segmenter==='function'
   ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(label),item=>item.segment)
   : Array.from(label);
 let end=0;
 while(end<letters.length&&c.measureText(letters.slice(0,end+1).join('')+'…').width<=max)end++;
 c.restore();
 return letters.slice(0,end).join('').trimEnd()+'…';
}
function chatHeader(c,style=state.chatChromeStyle,avatars=true,shade=true){
if(style==='ch')return CHStyle.chatHeader(c,shade);
if(style==='co')return COStyle.chatHeader(c,shade);
if(style==='ct')return ctChatHeader(c,avatars,shade);
if(style==='translucent')return translucentChatHeader(c,shade);
c.save();
// Keep the scrim in the shared canvas renderer so transparent exports retain it.
// Fade out well above the conversation; no hard navigation background edge.
const scrim=c.createLinearGradient(0,0,0,280);
scrim.addColorStop(0,'rgba(0,0,0,0.40)');
scrim.addColorStop(.40,'rgba(0,0,0,0.24)');
scrim.addColorStop(1,'rgba(0,0,0,0)');
if(shade){c.fillStyle=scrim;c.fillRect(0,0,1080,280);}
// Shadows apply only to lettering and glyphs, not the translucent capsules.
const shadowed=(draw)=>{c.save();c.shadowColor='rgba(0,0,0,0.36)';c.shadowBlur=3;c.shadowOffsetX=0;c.shadowOffsetY=1.5;draw();c.restore()};
const icon=(...args)=>shadowed(()=>uiIcon(...args));
const label=(...args)=>shadowed(()=>text(...args));
c.translate(0,-85);icon(c,'back',48,132,48);label(c,fitChatLabel(c,chatTitle(),272,45,'600'),160,179,45,'#f6f6f7','600');
c.save();c.strokeStyle='#ffffff45';c.lineWidth=2;c.beginPath();c.roundRect(450,119,199,76,38);c.fillStyle='#25233130';c.fill();c.stroke();icon(c,'poly',474,136,41,'#c7a6ff');label(c,'Sov',523,171,40,'#fff');icon(c,'chevron',601,146,28);
c.beginPath();c.roundRect(711,119,84,76,38);c.fillStyle='#25233130';c.fill();c.stroke();(()=>{const g=c.createLinearGradient(731,137,775,181);g.addColorStop(0,'#edb7fa');g.addColorStop(.5,'#c68df0');g.addColorStop(1,'#9877e5');icon(c,'brain',731,137,44,g)})();icon(c,'book',862,133,48);icon(c,'menu',984,133,49);c.restore();c.restore()}
function chatFooter(c,style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible,o={}){
 if(style==='ct'){
  ctChatInput(c,ctComposer.top,'',ctComposer.height,!o.transparent&&o.background!==false,o.ctBackdrop);
  rr(c,343,1897,394,10,5,'#eee');
  return;
 }
 if(style==='ch')return CHStyle.chatFooter(c,o.shade);
 if(style==='co')return COStyle.chatFooter(c,o.shade);
 if(style==='translucent')return translucentChatFooter(c,quickRepliesVisible);
 rr(c,0,1755,1080,165,0,'rgba(58,46,76,0.62)');
 uiIcon(c,'poly',38,1791,65,'#ece9f0');
 rr(c,143,1773,792,113,36,'rgba(164,155,180,0.57)');
 text(c,fitChatLabel(c,ScreenLocale.format(ScreenLocale.ui(state,'chat').message,chatTitle()),622,39),204,1845,39,'#e1dce8');
 uiIcon(c,'magic',846,1803,54);
 uiIcon(c,'grid',982,1805,49);
 rr(c,343,1897,394,10,5,'#eee');
}

const ctComposer={top:1624,height:240,inset:46};
const ctVoiceTabSize={width:82,height:50,overlap:18};
function ctChatHeader(c,avatars,shade=true){
 c.save();
 const scrim=c.createLinearGradient(0,0,0,262);
 scrim.addColorStop(0,'rgba(9,12,18,.64)');
 scrim.addColorStop(.5,'rgba(9,12,18,.32)');
 scrim.addColorStop(1,'rgba(9,12,18,0)');
 if(shade){c.fillStyle=scrim;c.fillRect(0,0,1080,262);}
 status(c);
 c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=5;
 uiIcon(c,'back',48,113,54,'#fbfbfc');
 const showPortrait=avatars&&state.characterAvatarVisible!==false&&Boolean(state.avatar);
 if(showPortrait)pic(c,state.avatar,119,97,72,72,36,state.imageCrops?.avatar);
 const titleX=showPortrait?214:120;
 const title=fitChatLabel(c,chatTitle(),920-titleX,46,'600');
 text(c,title,titleX,149,46,'#fafafb','600');
 for(const x of [972,995,1018])rr(c,x,131,8,8,4,'#fbfbfc');
 c.restore();
}

function ctChatInput(c,y,draft='',height=ctComposer.height,allowBackdrop=false,backdrop){
 const expanded=height===ctComposer.height;
 const x=ctComposer.inset,width=1080-2*x,radius=expanded?54:32;
 if(allowBackdrop){
  if(backdrop){
   c.save();c.beginPath();c.roundRect(x,y,width,height,radius);c.clip();
   c.drawImage(backdrop,0,0,1080,1920);c.restore();
  }else if(backdrop===undefined)CHStyle.blurBackdrop(c,x,y,width,height,radius);
 }
 c.save();
 c.beginPath();
 c.roundRect(x,y,width,height,radius);
 const tint=c.createLinearGradient(0,y,0,y+height);
 tint.addColorStop(0,'rgba(39,39,41,.36)');
 tint.addColorStop(1,'rgba(22,22,25,.49)');
 c.fillStyle=tint;
 c.fill();
 c.lineWidth=2;
 c.strokeStyle='rgba(255,255,255,.29)';
 c.stroke();
 const copy=ScreenLocale.ui(state,'chat');
 const placeholder=ScreenLocale.format(copy.ctComposer,chatTitle());
 const characters=[...draft];
 const value=characters.length>48?'…'+characters.slice(-48).join(''):draft||placeholder;
 const labelY=expanded?y+75:y+height/2+13;
 text(c,fitChatLabel(c,value,expanded?900:790,38),x+38,labelY,38,draft?'#fafafa':'#d8d8da','500');
 if(expanded){
  const chipsY=y+145;
  const personaWidth=ctComposerChip(c,x+26,chipsY,copy.ctPersona,
   'M11 9 A5 5 0 1 0 21 9 A5 5 0 1 0 11 9 M5 27 V24 C5 16 27 16 27 24 V27');
  ctComposerChip(c,x+26+personaWidth+14,chipsY,copy.ctIdeas,
   'M8 25 L11 18 L23 6 L27 10 L15 22 L8 25 Z M7 7 V13 M4 10 H10','#e4d6fa');
 }else if(draft){
  const middle=y+height/2;
  rr(c,929,middle-33,66,66,33,'rgba(255,255,255,.14)');
  c.translate(946,middle-16);
  uiPath(c,'M6 17 L16 7 L26 17 M16 7 V26','#eee',2.6);
 }
 c.restore();
}

function ctComposerChip(c,x,y,label,icon,color='#efeff0'){
 const title=fitChatLabel(c,label,238,31,'500');
 c.font=`500 31px ${ScreenLocale.fontFamily(state,'chat')}`;
 const width=Math.ceil(c.measureText(title).width)+83;
 rr(c,x,y,width,64,27,'rgba(244,244,248,.105)');
 text(c,title,x+58,y+43,31,'#ededee','500');
 c.save();c.translate(x+16,y+16);uiPath(c,icon,color,2.4);c.restore();
 return width;
}

let ctBlurredBackground;
function captureCtBackdrop(c){
 if(!c.canvas||!c.getTransform||typeof document==='undefined')return null;
 const {a,b,c:skew,d,e,f}=c.getTransform();
 if(a<=0||d<=0||b||skew)return null;
 if(!ctBlurredBackground){
  ctBlurredBackground=document.createElement('canvas');
  ctBlurredBackground.width=360;
  ctBlurredBackground.height=640;
 }
 const backdrop=ctBlurredBackground.getContext('2d');
 if(!backdrop||!('filter' in backdrop))return null;
 backdrop.clearRect(0,0,360,640);
 backdrop.filter='blur(6px) saturate(1.22) brightness(.87)';
 // Capture once before drawing any chat elements, so their ink cannot bleed into the glass.
 backdrop.drawImage(c.canvas,e,f,1080*a,1920*d,0,0,360,640);
 backdrop.filter='none';
 return ctBlurredBackground;
}

function paintCtGlass(c,backdrop,x,y,w,h,radius,opacity,light){
 if(opacity<=0||h<=0)return;
 if(backdrop){
  c.save();
  c.beginPath();
  c.roundRect(x,y,w,h,radius);
  c.clip();
  c.globalAlpha*=Math.min(1,opacity*1.5);
  c.drawImage(backdrop,0,0,1080,1920);
  c.restore();
 }
 const tone=light?122:16;
 const alpha=opacity*(light?.48:.56);
 rr(c,x,y,w,h,radius,`rgba(${tone},${tone},${tone},${alpha})`);
}

function ctVoiceTab(c,x,y,voice,free,backdrop){
 const label=free?fitChatLabel(c,ScreenLocale.ui(state,'chat').free,140,24):'';
 if(!voice&&!label)return;
 c.save();
 c.font=`400 24px ${ScreenLocale.fontFamily(state,'chat')}`;
 const {width:iconWidth,height}=ctVoiceTabSize;
 const width=(voice?iconWidth:18)+(label?c.measureText(label).width+18:0);
 paintCtGlass(c,backdrop,x,y,width,height,20,.84,true);
 if(voice){
  rr(c,x+26,y+22,7,7,3.5,'#f9f9fa');
  c.translate(x+29,y+25);
  uiPath(c,'M10 -7 Q16 0 10 7 M17 -13 Q28 0 17 13','#f9f9fa',4);
  c.translate(-x-29,-y-25);
 }
 if(label)text(c,label,x+(voice?iconWidth-6:18),y+33,24,'#eee');
 c.restore();
}

function chatQuickReplies(style=state.chatChromeStyle,visible=state.chatQuickRepliesVisible){
 if(style!=='translucent'||visible===false)return [];
 const copy=ScreenLocale.ui(state,'chat');
 return [copy.quickReply1,copy.quickReply2,copy.quickReply3].map(value=>value.trim()).filter(Boolean);
}

function chatInputRestingBase(style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible){
 if(style==='ch')return 1690;
 if(style==='co')return COStyle.restingBase;
 if(style==='ct')return ctComposer.top-18;
 if(style!=='translucent')return 1735;
 return chatQuickReplies(style,quickRepliesVisible).length?1575:1748;
}

function translucentChatHeader(c,shade=true){
 c.save();
 const scrim=c.createLinearGradient(0,0,0,198);
 scrim.addColorStop(0,'rgba(0,0,0,.68)');
 scrim.addColorStop(.52,'rgba(0,0,0,.59)');
 scrim.addColorStop(1,'rgba(0,0,0,0)');
 c.fillStyle=scrim;
 if(shade)c.fillRect(0,0,1080,198);
 c.fillStyle='rgba(255,255,255,.06)';
 c.fillRect(28,140,1024,2);
 uiIcon(c,'back',49,43,51,'#faf9fb');
 text(c,fitChatLabel(c,chatTitle(),665,50,'600'),111,90,50,'#f8f7fa','600');
 c.save();
 c.translate(889,41);
 c.scale(1.65,1.65);
 uiPath(c,'M16 3 Q17 2 18 5 L21 11 L28 12 Q32 12 30 15 L24 21 L25 28 Q25 31 22 29 L16 26 L10 29 Q7 30 7 27 L8 21 L2 15 Q0 13 4 12 L11 11 L14 5 Q15 3 16 3 Z','#f8d370',1.8,true);
 c.restore();
 c.save();
 c.translate(986,43);
 c.scale(1.65,1.65);
 uiPath(c,'M5 29 V4 Q9 2 15 5 Q20 7 27 4 V21 Q22 23 16 21 Q10 19 5 22','rgba(245,243,250,.88)',2.4);
 c.restore();
 c.restore();
}

function translucentChatControl(c,x,y,width,height,radius){
 c.beginPath();
 c.roundRect(x,y,width,height,radius);
 c.fillStyle='rgba(255,255,255,.102)';
 c.fill();
 c.lineWidth=1.5;
 c.strokeStyle='rgba(255,255,255,.16)';
 c.stroke();
}

function translucentChatInput(c,y,draft='',height=127){
 c.save();
 translucentChatControl(c,36,y,1008,height,35);
 const placeholder=ScreenLocale.format(ScreenLocale.ui(state,'chat').message,chatTitle());
 const characters=Array.from(draft);
 const value=characters.length>44?'…'+characters.slice(-44).join(''):draft||placeholder;
 text(c,fitChatLabel(c,value,770,41),78,y+height/2+15,41,'rgba(255,255,255,.88)');
 const buttonHeight=height===127?93:77;
 rr(c,902,y+(height-buttonHeight)/2,142,buttonHeight,42,'#a052f6');
 c.translate(950,y+height/2-21);
 c.scale(1.45,1.45);
 uiPath(c,'M5 15 L16 4 L27 15 M16 4 V28','#fff',3.3);
 c.restore();
}

function translucentChatFooter(c,quickRepliesVisible){
 const replies=chatQuickReplies('translucent',quickRepliesVisible);
 if(replies.length){
  c.save();
  const copy=ScreenLocale.ui(state,'chat');
  text(c,fitChatLabel(c,copy.tryAsking,1008,36),36,1618,36,'rgba(255,255,255,.65)');
  c.beginPath();
  c.rect(0,1638,1080,101);
  c.clip();
  let x=36;
  for(const reply of replies){
   const visible=fitChatLabel(c,reply,530,36);
   c.font=`400 36px ${ScreenLocale.fontFamily(state,'chat')}`;
   const width=Math.ceil(c.measureText(visible).width)+76;
   translucentChatControl(c,x,1645,width,82,34);
   text(c,visible,x+38,1698,36,'rgba(255,255,255,.65)');
   x+=width+22;
  }
  c.restore();
 }
 translucentChatInput(c,1768);
}

function estimateChatVoiceSeconds(message){
 const dialogue=richRuns(message).filter(run=>!run.italic).map(run=>run.text).join(' ');
 const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
 const syllables=(dialogue.match(cjk)||[]).length;
 const words=(dialogue.replace(cjk,' ').match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[]).length;
 return syllables||words?Math.ceil(syllables/4.5+words/2.5):0;
}

function translucentBubbleBadge(c,x,y,available,voice,free,message=''){
 const seconds=voice?estimateChatVoiceSeconds(message):0;
 const duration=seconds?`${seconds}″`:'';
 const freeLabel=free?ScreenLocale.ui(state,'chat').free:'';
 const label=[duration,freeLabel].filter(Boolean).join(' · ');
 c.save();
 const padding=voice?43:14;
 c.font=`500 25px ${ScreenLocale.fontFamily(state,'chat')}`;
 const required=label?Math.ceil(c.measureText(label).width)+padding+14:66;
 const width=Math.min(available,required);
 c.beginPath();
 c.roundRect(x,y,width,55,23);
 c.fillStyle='rgba(111,67,173,.16)';
 c.strokeStyle='rgba(179,127,255,.75)';
 c.lineWidth=2;
 c.fill();
 c.stroke();
 if(voice){
  c.save();
  c.translate(x+(label?17:(width-19)/2),y+16);
  uiPath(c,'M0 0 Q0 -3 3 -1 L18 9 Q21 11 18 13 L3 23 Q0 24 0 21 Z','#b674ff',1,true);
  c.restore();
 }
 if(label)ScreenLocale.text(c,state,'chat',label,x+padding,y+36,25,'#c595ff',500,width-padding-14);
 c.restore();
}
