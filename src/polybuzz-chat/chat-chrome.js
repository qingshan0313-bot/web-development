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
function chatHeader(c,style=state.chatChromeStyle){
if(style==='ch')return CHStyle.chatHeader(c);
if(style==='translucent')return translucentChatHeader(c);
c.save();
// Keep the scrim in the shared canvas renderer so transparent exports retain it.
// Fade out well above the conversation; no hard navigation background edge.
const scrim=c.createLinearGradient(0,0,0,280);
scrim.addColorStop(0,'rgba(0,0,0,0.40)');
scrim.addColorStop(.40,'rgba(0,0,0,0.24)');
scrim.addColorStop(1,'rgba(0,0,0,0)');
c.fillStyle=scrim;c.fillRect(0,0,1080,280);
// Shadows apply only to lettering and glyphs, not the translucent capsules.
const shadowed=(draw)=>{c.save();c.shadowColor='rgba(0,0,0,0.36)';c.shadowBlur=3;c.shadowOffsetX=0;c.shadowOffsetY=1.5;draw();c.restore()};
const icon=(...args)=>shadowed(()=>uiIcon(...args));
const label=(...args)=>shadowed(()=>text(...args));
c.translate(0,-85);icon(c,'back',48,132,48);label(c,fitChatLabel(c,chatTitle(),272,45,'600'),160,179,45,'#f6f6f7','600');
c.save();c.strokeStyle='#ffffff45';c.lineWidth=2;c.beginPath();c.roundRect(450,119,199,76,38);c.fillStyle='#25233130';c.fill();c.stroke();icon(c,'poly',474,136,41,'#c7a6ff');label(c,'Sov',523,171,40,'#fff');icon(c,'chevron',601,146,28);
c.beginPath();c.roundRect(711,119,84,76,38);c.fillStyle='#25233130';c.fill();c.stroke();(()=>{const g=c.createLinearGradient(731,137,775,181);g.addColorStop(0,'#edb7fa');g.addColorStop(.5,'#c68df0');g.addColorStop(1,'#9877e5');icon(c,'brain',731,137,44,g)})();icon(c,'book',862,133,48);icon(c,'menu',984,133,49);c.restore();c.restore()}
function chatFooter(c,style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible){if(style==='ch')return CHStyle.chatFooter(c);if(style==='translucent')return translucentChatFooter(c,quickRepliesVisible);rr(c,0,1755,1080,165,0,'rgba(58,46,76,0.62)');uiIcon(c,'poly',38,1791,65,'#ece9f0');rr(c,143,1773,792,113,36,'rgba(164,155,180,0.57)');text(c,fitChatLabel(c,ScreenLocale.format(ScreenLocale.ui(state,'chat').message,chatTitle()),622,39),204,1845,39,'#e1dce8');uiIcon(c,'magic',846,1803,54);uiIcon(c,'grid',982,1805,49);rr(c,343,1897,394,10,5,'#eee')}

function chatQuickReplies(style=state.chatChromeStyle,visible=state.chatQuickRepliesVisible){
 if(style!=='translucent'||visible===false)return [];
 const copy=ScreenLocale.ui(state,'chat');
 return [copy.quickReply1,copy.quickReply2,copy.quickReply3].map(value=>value.trim()).filter(Boolean);
}

function chatInputRestingBase(style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible){
 if(style==='ch')return 1690;
 if(style!=='translucent')return 1735;
 return chatQuickReplies(style,quickRepliesVisible).length?1575:1748;
}

function translucentChatHeader(c){
 c.save();
 const scrim=c.createLinearGradient(0,0,0,198);
 scrim.addColorStop(0,'rgba(0,0,0,.68)');
 scrim.addColorStop(.52,'rgba(0,0,0,.59)');
 scrim.addColorStop(1,'rgba(0,0,0,0)');
 c.fillStyle=scrim;
 c.fillRect(0,0,1080,198);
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
