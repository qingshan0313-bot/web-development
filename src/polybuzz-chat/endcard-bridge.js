'use strict';

// Runs only in the isolated preset player. All artwork stays in memory: no
// draft save, upload, object URL or repeated decoding on the animation path.
window.addEventListener('DOMContentLoaded', () => {
 if (!presetPreviewPage || !new URLSearchParams(location.search).has('endcard')) return;
 const surface = document.createElement('canvas');
 surface.width = 1080;
 surface.height = 1920;
 const c = surface.getContext('2d');
 const base = structuredClone(state);
 const defaults = HomeExplore.cards();
 const inbox = InboxList.defaults();
 const choices = ChatAppearancePanel.combinations.map(([label,chrome]) =>
  [chrome, label.replace(/全套$/, '')]);
 const stock = defaults.map(({name,image,presetKey}) =>
  ({title:name, url:new URL(image,location.href).href, presetKey}));
 function paint(destination, project, module, elapsed, duration) {
  const {hero,cast,lines,name,ui} = project;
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
    render(c,elapsed,fullOpts);
   } else if (module === 'inbox') {
    state.inboxStyle=CHStyle.browseKind(ui.home);
    const supportingRows=inbox.slice(1).filter(row=>row.name.toLowerCase()!==name.trim().toLowerCase());
    state.inboxRows=[{...inbox[0],name,image:avatar,message:lines[0],crop:null,unread:true},...supportingRows];
    render(c,elapsed,{...fullOpts,previewScroll:0});
   } else if (module === 'chat') {
    const [,chrome,bubble]=ChatAppearancePanel.combinations.find(([,key])=>key===ui.chat)
      || ChatAppearancePanel.combinations[0];
    CHStyle.setChat(state,{chromeStyle:chrome,bubbleStyle:bubble});
    state.messages=lines.map((text,i)=>({role:i%2?'user':'char',type:'text',text,
     mode:'pop',at:i*duration/4.4,history:i===0}));
    state.enterDuration=Math.min(.3,duration/8);
    c.fillStyle='#101011';
    c.fillRect(0,0,1080,1920);
    pic(c,avatar,0,0,1080,1920,0);
    renderChat(c,elapsed,{...fullOpts,intro:false});
   } else if (module === 'call') {
    const config=CallModel.normalize({name,incomingLayout:ui.call,ring:duration,clips:['incoming'],hangup:false});
    CallChrome.render(c,config,CallModel.position(config,elapsed),avatar,()=>false);
   } else if (module === 'create') {
    state.intro='Never gets nervous. Always knows what to say.';
    state.greeting='Hey… can I tell you something?';
    render(c,elapsed,fullOpts);
   } else throw Error('不支持的模拟场景');
   const out = destination.getContext('2d');
   out.save();
   out.resetTransform();
   out.drawImage(surface,0,0,destination.width,destination.height);
   out.restore();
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
   const sources=[base.userAvatar,...inbox.map(row=>row.image)].filter(Boolean);
   sources.forEach(imageFor);
   await Promise.all([document.fonts.ready,...sources.map(src=>cache.get(src).decode().catch(()=>{}))]);
  }
 };
});
