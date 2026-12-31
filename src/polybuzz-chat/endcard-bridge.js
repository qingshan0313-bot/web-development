'use strict';

// Runs only in the isolated preset player. All artwork stays in memory: no
// draft save, upload, object URL or repeated decoding on the animation path.
window.addEventListener('DOMContentLoaded', () => {
 if (!presetPreviewPage || !new URLSearchParams(location.search).has('endcard')) return;
 const surface = document.createElement('canvas');
 surface.width = 1080;
 surface.height = 1920;
 const c = surface.getContext('2d');
 const screens=Array.from({length:2},()=>Object.assign(document.createElement('canvas'),{width:540,height:960}));
 const unit=t=>Math.max(0,Math.min(1,t));
 const smooth=t=>{const x=unit(t);return x*x*(3-2*x);};
 function drawCollage(destination,project,elapsed,duration) {
  const p=unit(elapsed/duration),enter=1-Math.pow(1-smooth(p/.52),2),drift=smooth((p-.18)/.82);
  paint(screens[0],project,'inbox',elapsed*.46,duration);
  paint(screens[1],project,'chat',elapsed*.6,duration);
  c.save();
  try {
   c.fillStyle='#13131b';
   c.fillRect(0,0,1080,1920);
   const backdrop=c.createRadialGradient(750,870,0,600,920,1140);
   backdrop.addColorStop(0,'#544263');
   backdrop.addColorStop(1,'#101118');
   c.fillStyle=backdrop;
   c.fillRect(0,0,1080,1920);
   const w=480,h=w*16/9;
   function phone(screen,x,y,rotation) {
    c.save();c.translate(x+w/2,y+h/2);c.rotate(rotation*Math.PI/180);
    rr(c,-w/2-7,-h/2-7,w+14,h+14,51,'#a49aab');
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,45);c.clip();
    c.drawImage(screen,-w/2,-h/2,w,h);c.restore();
   }
   phone(screens[0],42-(1-enter)*235+18*drift,290-83*drift,-3+enter*1.5);
   phone(screens[1],558+(1-enter)*249-20*drift,667+73*drift,3-enter*1.5);
   copyTo(destination);
  } finally { c.restore(); }
 }
 function copyTo(destination) {
  if (destination === surface) return;
  const out=destination.getContext('2d');
  out.save();
  out.resetTransform();
  out.drawImage(surface,0,0,destination.width,destination.height);
  out.restore();
 }
 const base = structuredClone(state);
 const defaults = HomeExplore.cards();
 const inbox = InboxList.defaults();
 const choices = ChatAppearancePanel.combinations.map(([label,chrome]) =>
  [chrome, label.replace(/全套$/, '')]);
 const stock = defaults.map(({name,image,presetKey}) =>
  ({title:name, url:new URL(image,location.href).href, presetKey}));
 // Draw a short touch cue at the actual card/row bounds, including after a
 // layout or locale change. Avoid guessing a fixed position on the artwork.
 function tap(box, remaining) {
  if (!box || remaining <= 0 || remaining >= .4) return;
  const p=1-remaining/.4;
  const x=box.x+box.w*.63, y=box.y+box.h*.48;
  c.save();
  c.globalAlpha=Math.sin(Math.PI*p);
  c.shadowBlur=9;c.shadowColor='#0009';
  c.strokeStyle='#fff';c.lineWidth=4;
  c.beginPath();c.arc(x,y,20+50*p,0,Math.PI*2);c.stroke();
  c.globalAlpha*=.6;
  rr(c,x-22,y-22,44,44,22,'#fff');
  c.restore();
 }
 const alerts={
  en:['Missed call','now'],de:['Verpasster Anruf','jetzt'],fr:['Appel manqué','maintenant'],
  es:['Llamada perdida','ahora'],'pt-BR':['Chamada perdida','agora'],tr:['Cevapsız arama','şimdi'],
  it:['Chiamata persa','ora'],'zh-TW':['未接來電','現在'],ja:['不在着信','今'],ko:['부재중 전화','지금'],
 };
 function lockScreen(avatar,project,elapsed,duration,missed) {
  const {ui,name,lines}=project;
  const [missedLabel,now]=alerts[ui.locale]||alerts.en;
  const intro=1-Math.pow(1-unit(elapsed/.38),3);
  const zoom=38*(1-smooth(elapsed/duration));
  pic(c,avatar,-zoom,-zoom*16/9,1080+zoom*2,1920+zoom*32/9,0);
  const shade=c.createLinearGradient(0,0,0,1920);
  shade.addColorStop(0,'#070917aa');shade.addColorStop(.46,'#14132826');shade.addColorStop(1,'#0a0a18d6');
  c.fillStyle=shade;c.fillRect(0,0,1080,1920);
  const font=ScreenLocale.fontFamily(state,'call');
  function label(copy,x,y,size,weight,color,max,align='left') {
   c.textAlign=align;c.font=weight+' '+size+'px '+font;c.fillStyle=color;
   let s=String(copy).trim().replace(/\s+/g,' ');
   if(c.measureText(s).width>max){
    const chars=Array.from(s);
    while(chars.length&&c.measureText(chars.join('')+'…').width>max)chars.pop();
    s=chars.join('')+'…';
   }
   c.fillText(s,x,y);
  }
  c.strokeStyle='#fffffff0';c.lineWidth=8;c.lineCap='round';
  c.beginPath();c.arc(540,117,17,Math.PI,0);c.lineTo(557,132);c.moveTo(523,117);c.lineTo(523,132);c.stroke();
  rr(c,511,126,58,43,11,'#fff');
  label(state.statusTime,540,365,218,560,'#fff',1000,'center');
  c.save();
  c.translate(0,(1-intro)*96);
  c.globalAlpha=.22+.78*intro;
  c.shadowColor='#0006';c.shadowBlur=35;c.shadowOffsetY=13;
  rr(c,44,1240,992,214,57,'#191a23e8');
  c.shadowBlur=0;c.shadowColor='transparent';
  pic(c,avatar,83,1281,132,132,66);
  const color=missed?'#ff4b49':'#31ca60';
  rr(c,166,1362,58,58,29,color);
  c.fillStyle='#fff';
  if(missed){
   c.save();c.translate(195,1390);c.rotate(-.78);c.scale(1.35,1.35);c.translate(-12,-12);
   c.fill(new Path2D('M4 2h3c1 0 1.4.6 1.5 1.5l.8 4c.1.8-.2 1.4-.9 1.9l-1.6 1.1a15 15 0 0 0 6.7 6.7l1.1-1.6c.5-.7 1.1-1 1.9-.9l4 .8c.9.1 1.5.6 1.5 1.5v3c0 1.1-.9 2-2 2C10 22 2 14 2 4c0-1.1.9-2 2-2Z'));
   c.restore();
  }else{
   rr(c,178,1377,34,24,12,'#fff');c.fill(new Path2D('M183 1396v10l11-8Z'));
  }
  label(name||ScreenLocale.ui(state,'call').unknown,251,1330,46,650,'#fff',494);
  label(now,990,1328,32,450,'#c2c2cb',234,'right');
  label(missed?missedLabel:lines[0],251,1391,39,450,missed?'#ff9893':'#f6f6f8',745);
  c.restore();
  homebar(c);
 }
 function drawCall(avatar,project,elapsed,duration,scene,layout,outgoing) {
  const {ui,name,customBrand}=project;
  const config=CallModel.normalize({
   name,incomingLayout:layout,ring:duration,clips:['incoming'],hangup:false,
   connectedMode:scene.video?'video':'voice',videoLayout:'bottom',
   showBrand:Boolean(customBrand)||ui.chat==='polybuzz',
  });
  config.brandLabel=customBrand;
  if(outgoing){
   const connectedAt=2.05;
   CallChrome.render(c,{...config,voiceLayout:'minimal'},{
    phase:'connected',offset:Math.max(0,elapsed-connectedAt),
    calling:elapsed<connectedAt,elapsed,
   },avatar,()=>false);
   return;
  }
  const point={phase:scene.phase||'incoming',offset:elapsed,ringing:true,
   pressed:scene.answers&&elapsed>=duration-.16};
  if(point.phase==='incoming'&&layout==='banner'&&scene.over){
   c.save();
   c.translate(0,-318*Math.pow(1-unit(elapsed/.32),3));
   CallChrome.incoming(c,config,point,avatar);
   c.restore();
   return;
  }
  CallChrome.render(c,config,point,avatar,()=>{
   if(point.phase!=='connected'||!scene.video)return false;
   const pad=36*smooth(elapsed/duration);
   pic(c,avatar,-pad,-pad*16/9,1080+2*pad,1920+32*pad/9,0);
   return true;
  });
  if(point.phase==='connected'&&!scene.video){
   const r=181+9*Math.sin(2*Math.PI*elapsed);
   rr(c,540-r,713-r,2*r,2*r,r,'#ffffff1f');
   pic(c,avatar,375,548,330,330,165);
  }
 }
 function paint(destination, project, module, elapsed, duration, scene={}) {
  if(module==='collage')return drawCollage(destination,project,elapsed,duration);
  const layout=project.ui.call==='auto'?(scene.over?'banner':'full'):project.ui.call;
  // Rebuild the settled frame rather than relying on a previous draw: a seek
  // into the banner or an isolated shot export must match continuous playback.
  if(scene.over&&layout==='banner')paint(surface,project,scene.over,4,4);
  const variant=module;
  module=({'home-follow':'home','chat-send':'chat','call-out':'call'})[module]||module;
  const {hero,cast,lines,name,ui,customBrand} = project;
  const previous = state;
  const wasExporting = exporting;
  const images = [];
  function register(img) {
   const key = 'endcard:' + images.length;
   images.push(key);
   cache.set(key,img);
   return key;
  }
  c.save();
  try {
   exporting = true;
   const avatar = register(hero);
   state = {...base,module:module==='alert'?'call':module,character:name,avatar,duration,
    intro:'',greeting:lines[0],homeStyle:CHStyle.browseKind(ui.home),
    screenLocales:{chat:ui.locale,call:ui.locale,create:ui.locale,inbox:ui.locale}};
   if (module === 'home') {
    state.cards = cast.map(card=>{
     const source = card.presetKey && defaults.find(row=>row.presetKey === card.presetKey);
     return {...source, name:card.title, image:register(card.img),
      description:card.description ?? source?.description ?? '',
      tag:card.tag ?? source?.tag ?? (card.tags || []).join(' · '),
      interactions:card.interactions ?? source?.interactions ?? ''};
    });
    HomeLocale.switchTo(state,ui.locale);
    if(variant==='home-follow'){
     const index=state.cards.findIndex(card=>card.name===name);
     if(index>=0&&state.cards.length>=5){
      const [lead]=state.cards.splice(index,1);
      state.cards.splice(4,0,lead);
     }
     const list=state.homeStyle==='ch'?CHStyle.homeLayout(c,0,fullOpts,0):
      state.homeStyle==='co'?COStyle.homeLayout(c,0,fullOpts):HomeExplore.layout(c,400,1784,0,0);
     const lead=list.cards.find(({card})=>card.name===name);
     const target=lead?Math.max(0,lead.y+lead.h/2-970):list.overflow*.35;
     let hit;
     render(c,elapsed,{...fullOpts,previewScroll:target*smooth((elapsed/duration-.06)/.72)},
      box=>{if(box.card===lead?.index)hit=box;});
     if(project.template.scenes.some(s=>s.name==='会话列表'))tap(hit,duration-elapsed);
    } else render(c,elapsed,fullOpts);
   } else if (module === 'inbox') {
    state.inboxStyle=CHStyle.browseKind(ui.home);
    const seen=new Set([name.trim().toLowerCase()]);
    const supportingRows=[...inbox.slice(1),...defaults.map((card,i)=>({
     id:'endcard-extra-'+i,name:card.name,image:card.image,message:card.description,date:'12/04',storyCount:1,
    }))].filter(row=>{
     const key=row.name.toLowerCase();
     if(seen.has(key))return false;
     seen.add(key);
     return true;
    }).slice(0,11);
    state.inboxRows=[{...inbox[0],name,image:avatar,message:lines[0],crop:null,unread:true},...supportingRows];
    const {overflow,box}=InboxList.layout(0,state,fullOpts);
    const drift=Math.min(overflow,box.row*1.8)*(1-smooth((elapsed/duration-.04)/.54));
    let first;
    render(c,elapsed,{...fullOpts,previewScroll:drift},item=>{if(item.inbox===0)first=item;});
    tap(first,duration-elapsed);
   } else if (module === 'chat') {
    const [,chrome,bubble]=ChatAppearancePanel.combinations.find(([,key])=>key===ui.chat)
      || ChatAppearancePanel.combinations[0];
    CHStyle.setChat(state,{chromeStyle:chrome,bubbleStyle:bubble});
    state.messages=lines.map((text,i)=>({role:i%2?'user':'char',type:'text',text,
     mode:'pop',at:i*duration/4.4,history:i===0}));
    if(variant==='chat-send'){
     Object.assign(state.messages[1],{mode:'type',at:duration*.295,typingDuration:duration*.23});
     state.messages[2].at=duration*.485;
     Object.assign(state.messages[3],{mode:'type',at:duration*.7875,typingDuration:duration*.2});
    }
    state.enterDuration=Math.min(.3,duration/8);
    c.fillStyle='#101011';
    c.fillRect(0,0,1080,1920);
    pic(c,avatar,0,0,1080,1920,0);
    renderChat(c,elapsed,{...fullOpts,intro:false,
     messageAvatars:{char:ui.characterAvatar,user:ui.userAvatar},
    });
   } else if (module === 'alert') {
    lockScreen(avatar,project,elapsed,duration,scene.missed);
   } else if (module === 'call') {
    drawCall(avatar,project,elapsed,duration,scene,layout,variant==='call-out');
   } else if (module === 'create') {
    state.intro='Never gets nervous. Always knows what to say.';
    state.greeting='Hey… can I tell you something?';
    render(c,elapsed,fullOpts);
   } else throw Error('不支持的模拟场景');
   copyTo(destination);
  } finally {
   c.restore();
   for (const key of images) cache.delete(key);
   state=previous;
   exporting=wasExporting;
  }
 }
 window.frameEndcard = {
  paint,stock,
  chat:choices.map(([key,label])=>[key,label]),
  home:choices.filter(([key])=>CHStyle.browseKind(key)===key).map(([key,label])=>[key,label]),
  call:CallStudio.incomingLayouts,
  locale:ScreenLocale.languages,
  ready:async()=>{
   const sources=[base.userAvatar,...inbox.map(row=>row.image),...defaults.map(row=>row.image)].filter(Boolean);
   sources.forEach(imageFor);
   await Promise.all([document.fonts.ready,...sources.map(src=>cache.get(src).decode().catch(()=>{}))]);
  }
 };
});
