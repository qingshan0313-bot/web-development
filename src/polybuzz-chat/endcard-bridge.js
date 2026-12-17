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
 function paint(destination, project, module, elapsed, duration) {
  if(module==='collage')return drawCollage(destination,project,elapsed,duration);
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
   state = {...base,module,character:name,avatar,duration,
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
     render(c,elapsed,{...fullOpts,previewScroll:1630*smooth(elapsed/duration)});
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
    const drift=Math.min(overflow,box.row*2.65)*smooth((elapsed/duration-.12)/.8);
    render(c,elapsed,{...fullOpts,previewScroll:drift});
   } else if (module === 'chat') {
    const [,chrome,bubble]=ChatAppearancePanel.combinations.find(([,key])=>key===ui.chat)
      || ChatAppearancePanel.combinations[0];
    CHStyle.setChat(state,{chromeStyle:chrome,bubbleStyle:bubble});
    state.messages=lines.map((text,i)=>({role:i%2?'user':'char',type:'text',text,
     mode:'pop',at:i*duration/4.4,history:i===0}));
    if(variant==='chat-send'){
     Object.assign(state.messages[1],{mode:'type',at:1.18,typingDuration:.95});
     state.messages[2].at=1.94;
     Object.assign(state.messages[3],{mode:'type',at:3.15,typingDuration:.81});
    }
    state.enterDuration=Math.min(.3,duration/8);
    c.fillStyle='#101011';
    c.fillRect(0,0,1080,1920);
    pic(c,avatar,0,0,1080,1920,0);
    renderChat(c,elapsed,{...fullOpts,intro:false,
     messageAvatars:{char:ui.characterAvatar,user:ui.userAvatar},
    });
   } else if (module === 'call') {
    const config=CallModel.normalize({
     name,incomingLayout:ui.call,ring:duration,clips:['incoming'],hangup:false,
     showBrand:Boolean(customBrand)||ui.chat==='polybuzz',
    });
    config.brandLabel=customBrand;
    if(variant==='call-out'){
     const connectedAt=2.05;
     CallChrome.render(c,{...config,voiceLayout:'minimal'},{
      phase:'connected',offset:Math.max(0,elapsed-connectedAt),
      calling:elapsed<connectedAt,elapsed,
     },avatar,()=>false);
    } else CallChrome.render(c,config,CallModel.position(config,elapsed),avatar,()=>false);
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
