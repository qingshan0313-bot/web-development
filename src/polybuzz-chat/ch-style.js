'use strict';
// CH chrome is a rendering skin. It never owns or replaces project content.
const CHStyle=(()=>{
 const kind=value=>['ch','co','ct','translucent'].includes(value)?value:'polybuzz';
 const browseKind=value=>['ch','co'].includes(value)?value:'polybuzz';
 const browseKey=module=>({home:'homeStyle',inbox:'inboxStyle'})[module];
 function setBrowse(project,module,value){
  const key=browseKey(module);
  if(key)project[key]=browseKind(value);
 }
 function setChat(project,appearance){
  project.chatChromeStyle=kind(appearance.chromeStyle);
  project.chatBubbleStyle=kind(appearance.bubbleStyle);
  project.chatQuickRepliesVisible=appearance.quickRepliesVisible!==false;
 }
 const copyKeys={
  chat:['composer','model','intro','free'],
  home:['search','all','romance','enemies','cold','protect','discover','forYou','connect','me'],
  inbox:['favorites','stories','discover','forYou','connect','me']
 };
 const copyLabels={
  chat:['输入框提示','模型名称','介绍标题','免费标签'],
  home:['搜索提示','筛选入口','浪漫分类','宿敌变恋人分类','高冷分类','守护分类','底栏探索','底栏推荐','底栏会话','底栏个人'],
  inbox:['收藏分类','故事分类','底栏探索','底栏推荐','底栏会话','底栏个人']
 };
 const translations={
  en:['Enter your message…','All','Romance','Enemies to Lovers','Cold','Protect','Discover','For You','Connect','Me','Favorites','Stories'],
  de:['Nachricht eingeben…','Alle','Romantik','Von Feinden zu Liebenden','Kühl','Beschützen','Entdecken','Für dich','Chats','Ich','Favoriten','Storys'],
  fr:['Écrivez votre message…','Tout','Romance','Ennemis à amants','Distant','Protecteur','Découvrir','Pour vous','Discussions','Moi','Favoris','Histoires'],
  es:['Escribe tu mensaje…','Todo','Romance','De enemigos a amantes','Frío','Protector','Descubrir','Para ti','Chats','Yo','Favoritos','Historias'],
  'pt-BR':['Digite sua mensagem…','Tudo','Romance','De inimigos a amantes','Frio','Protetor','Descobrir','Para você','Conversas','Eu','Favoritos','Histórias'],
  tr:['Mesajını yaz…','Tümü','Romantizm','Düşmandan sevgiliye','Soğuk','Koruyucu','Keşfet','Sana özel','Sohbet','Ben','Favoriler','Hikâyeler'],
  it:['Scrivi il tuo messaggio…','Tutti','Romantico','Da nemici ad amanti','Freddo','Protettivo','Scopri','Per te','Chat','Io','Preferiti','Storie'],
  'zh-TW':['輸入你的訊息…','全部','浪漫','從宿敵到戀人','高冷','守護','探索','為你推薦','會話','我的','收藏','故事'],
  ja:['メッセージを入力…','すべて','ロマンス','宿敵から恋人へ','クール','守護','発見','おすすめ','チャット','自分','お気に入り','ストーリー'],
  ko:['메시지를 입력하세요…','전체','로맨스','적에서 연인으로','차가운','보호','탐색','추천','대화','나','즐겨찾기','스토리']
 };
 const searchCopy={en:'Search',de:'Suchen',fr:'Rechercher',es:'Buscar','pt-BR':'Pesquisar',tr:'Ara',it:'Cerca','zh-TW':'搜尋',ja:'検索',ko:'검색'};
 const allKeys=['composer','all','romance','enemies','cold','protect','discover','forYou','connect','me','favorites','stories'];
 function language(project,module){return module==='home'?project.homeLocale||'en':project.screenLocales?.[module]||'en';}
 function copy(project,module){
  const lang=language(project,module),raw=translations[lang]||translations.en;
  const defaults={...Object.fromEntries(allKeys.map((key,i)=>[key,raw[i]])),search:searchCopy[lang]||searchCopy.en,model:'Velvet',...(module==='chat'?ScreenLocale.ui(project,'chat'):{})};
  const edits=project.chUiOverrides?.[module]?.[lang];
  return Object.fromEntries((copyKeys[module]||[]).map(key=>[key,typeof edits?.[key]==='string'?edits[key].slice(0,240):defaults[key]]));
 }
 function setCopy(project,module,key,value){
  if(!copyKeys[module]?.includes(key)||typeof value!=='string')return;
  const moduleUi=((project.chUiOverrides??={})[module]??={});
  (moduleUi[language(project,module)]??={})[key]=value.slice(0,240);
 }
 function resetCopy(project,module){
  if(project.chUiOverrides?.[module])delete project.chUiOverrides[module][language(project,module)];
 }

 const W=1080,H=1920;
 const bright='#f8f7fa';
 const background=project=>/^#[a-f0-9]{6}$/i.test(project.browseBackground||'')&&project.browseBackground.toLowerCase()!=='#101011'?project.browseBackground:'#000';
 const fonts=module=>module==='home'?HomeLocale.fontFamily(state.homeLocale):ScreenLocale.fontFamily(state,module);
 function label(c,module,value,x,y,size=36,color=bright,weight=400,align='left',max){
  c.save();c.font=`${weight} ${size}px ${fonts(module)}`;
  c.fillStyle=color;c.textAlign=align;
  if(max===undefined)c.fillText(String(value??''),x,y);else c.fillText(String(value??''),x,y,max);
  c.restore();
 }
 function fit(c,module,value,width,size,weight=400){
  c.save();c.font=`${weight} ${size}px ${fonts(module)}`;
  const line=String(value??'').replace(/\s+/gu,' ').trim();
  if(c.measureText(line).width<=width){c.restore();return line;}
  let short='';for(const part of line){if(c.measureText(short+part+'…').width>width)break;short+=part;}
  c.restore();return short.trimEnd()+'…';
 }
 function gradient(c,x,y,h,stops){const g=c.createLinearGradient(x,y,x,y+h);for(const [at,fill] of stops)g.addColorStop(at,fill);return g;}
 const shine=(c,x,y,h)=>gradient(c,x,y,h,[[0,'#edb5ff'],[.48,'#aa62f8'],[1,'#713ce2']]);
 const glint=(c,x,y,w=28)=>rr(c,x,y,w,8,4,shine(c,x,y,8));
 function stroked(c,x,y,w,h,r,color){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=color;c.lineWidth=2.5;c.stroke();c.restore();}

 function glyph(c,key,x,y,size,color=bright,active=false){
  c.save();c.translate(x,y);c.scale(size/32,size/32);
  const paths={
   ring:'M5 22 C0 24 -4 22 1 17 C8 10 27 8 31 12 C36 16 23 23 10 25',
   star:'M16 2 L20 11 L30 12 L22 19 L24 30 L16 25 L7 30 L9 19 L2 12 L12 11 Z',
   search:'M21 22 L29 30 M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13',
   drop:'M8 12 L16 20 L24 12',
   story:'M5 4 H26 V28 L16 22 L5 28 Z',
   bulb:'M11 25 C11 21 5 18 5 12 C5 7 9 3 15 3 M23 5 C26 7 28 10 27 14 C26 19 21 21 21 25 M11 26 H21 M14 30 H18',
   send:'M16 27 V6 M8 14 L16 6 L24 14',
   power:'M25 7 A12 12 0 1 1 8 7 M16 2 V12'
  };
  if(key==='ring'){
   rr(c,5,6,23,20,10,active?'#b173ff':'#55545a');
   uiPath(c,paths.ring,color,2.7);
  }else if(key==='tiles'){
   for(let i=0;i<4;i++)rr(c,2+(i%2)*15,2+Math.floor(i/2)*15,13,13,2,active?['#cfb0ff','#f1e8fd','#985df3','#d989fd'][i]:['#747479','#55555a','#444449','#66666b'][i]);
  }else if(key==='connect'){
   rr(c,2,2,28,28,[14,14,5,14],active?shine(c,2,2,28):'#525255');
   rr(c,9,11,14,3,1.5,active?'#fff':'#aaa');rr(c,9,17,8,3,1.5,active?'#fff':'#aaa');
  }else if(key==='me'){
   rr(c,2,2,28,28,14,'#55555a');
   rr(c,9,11,4,5,2,'#b8b8bd');rr(c,19,11,4,5,2,'#b8b8bd');rr(c,13,20,6,2,1,'#b8b8bd');
  }else if(key==='mask'){
   // Outline, eyelid cutouts and the three sparks, traced separately.
   const path=new Path2D('M7 12 Q8 9 13 8 L24 6 Q29 5 30 9 L29 15 Q29 19 25 22 C23 27 18 30 14 29 C8 28 5 20 5 16 Q5 13 7 12 Z M9 16 Q12 13 16 15 Q15 19 12 19 Q10 18 9 16 Z M18 15 Q20 12 25 13 Q25 16 22 17 Q20 18 18 15 Z M26 9 L26 14 Q28 12 28 9 Z');
   c.fillStyle='#eef0f0';c.fill(path,'evenodd');
   uiPath(c,'M2 6 L5 8 M7 2 L8 5 M1 11 L4 11','#eef0f0',1.75);
  }else if(key==='tool'){
   const path=new Path2D('M14 3 C11 1 8 4 8 7 C4 5 1 9 3 13 C-1 15 0 20 4 21 C2 25 6 28 9 26 C8 30 13 32 15 28 L15 24 H17 V28 C19 32 24 30 23 26 C26 28 30 25 28 21 C32 20 33 15 29 13 C31 9 28 5 24 7 C24 4 21 1 18 3 L17 8 H15 Z M16 15 C8 6 4 16 7 20 C10 24 14 20 16 18 C20 23 25 23 26 18 C27 11 21 9 16 15 Z M14 16 Q10 12 9 16 Q8 21 14 16 Z M18 16 Q23 12 24 16 Q24 21 18 16 Z');
   c.fillStyle='#eef0f0';c.fill(path,'evenodd');
  }else if(key==='model'){
   // Two interleaved diagonal ribbons. The highlights follow the curves.
   c.scale(1,.94);
   const front='M1 20 C0 14 7 7 11 5 C16 2 20 4 20 8 C20 11 17 14 14 17 L9 22 C5 26 1 25 1 20 Z M6 19 C7 19 9 17 11 15 L15 10 C16 8 15 7 13 8 C10 10 7 15 6 19 Z';
   const back='M12 22 C15 17 20 11 23 8 C27 4 31 5 32 9 C33 13 29 17 26 20 C24 22 22 24 24 25 Q26 26 29 23 L30 26 C27 30 22 30 19 27 C17 25 18 22 21 19 L26 13 C29 10 27 9 25 11 L16 22 C14 24 12 27 8 27 Z';
   const ribbons=new Path2D(front+' '+back);
   c.fillStyle=gradient(c,0,3,27,[[0,'#f8daff'],[.24,'#ae8dff'],[.50,'#43368c'],[.66,'#7f48df'],[.83,'#bf9aff'],[1,'#6445ad']]);c.fill(ribbons,'evenodd');
   c.save();c.clip(ribbons,'evenodd');
   uiPath(c,'M-1 22 L10 7 L22 2 M3 25 L16 10 L28 5 M14 27 L28 10 M21 28 L32 20','#ecd5ff',1.8);
   uiPath(c,'M1 22 L15 17 M21 16 L32 14 M9 9 L19 10','#37266c',2.4);
   c.restore();
  }else if(key==='menu'){
   uiPath(c,'M2 7 H29 M2 16 H20 M2 25 H29',color,2.4);
   uiPath(c,'M26 11 L31 16 L26 21 L21 16 Z',color,1,true);
  }else if(key==='story'){
   uiPath(c,paths.story,color,1,true);uiIcon(c,'spark',7,5,15,'#542195');
  }else if(key==='bulb'){uiPath(c,paths.bulb,color,2.1);uiIcon(c,'spark',10,6,13,color);uiIcon(c,'spark',23,0,9,color);}
  else uiPath(c,paths[key]||'',color,key==='search'?2.5:2.3);
  c.restore();
 }
 function status(c,module){
  const value=/^\d{1,2}:\d{2}$/.test(state.statusTime||'')?state.statusTime:'9:41';
  label(c,module,value,56,57,34,'#f1f1f2',600);
  for(const x of [820,912])for(let i=0;i<4;i++)rr(c,x+11*i,57-6.5*(i+1),7,6.5*(i+1),1.5,'#e4e4e7');
  label(c,module,'5G',786,42,19,'#e4e4e7',600);
  label(c,module,'5G',877,42,19,'#e4e4e7',600);
  rr(c,980,32,56,28,6,'#e1e1e4');rr(c,1036,39,5,14,2,'#ddd');
  label(c,module,'83',1007,54,21,'#1c1c1f',700,'center');
 }
 function dock(c,module){
  const ui=copy(state,module),inbox=module==='inbox',top=1743;
  c.fillStyle=gradient(c,0,1685,235,[[0,'#0000'],[.45,'#0007'],[1,inbox?'#000e':'#000b']]);
  c.fillRect(0,1685,W,235);
  rr(c,47,top,986,127,64,inbox?'#111112':'rgba(25,25,28,.87)');stroked(c,47,top,986,127,64,'#5d5b63');
  const xs=[155,343,540,737,925];
  const entries=[['ring','discover'],['tiles','forYou'],null,['connect','connect'],['me','me']];
  for(const [index,entry] of entries.entries()){
   const x=xs[index];
   if(!entry){rr(c,x-43,top+21,86,86,43,shine(c,x-43,top+21,86));uiIcon(c,'spark',x-24,top+40,48,'#fff');continue;}
   const active=entry[0]===(inbox?'connect':'tiles');
   if(active)rr(c,x-89,top+8,178,111,54,'#282829');
   glyph(c,entry[0],x-25,top+20,50,active?'#e9c8ff':'#9b9ba1',active);
   label(c,module,fit(c,module,ui[entry[1]],153,26,active?550:400),x,top+100,26,active?bright:'#858389',active?550:400,'center');
  }
 }
 function badge(c,module,x,y,value,type='story'){
  const width=type==='xp'?104:String(value).length>1?88:74;
  rr(c,x,y,width,43,13,'#341c52');
  if(type==='xp')uiIcon(c,'spark',x+10,y+9,25,'#c07bff');
  else glyph(c,'story',x+11,y+9,26,'#b77bff');
  c.save();c.font=`italic 600 27px ${fonts(module)}`;c.fillStyle='#e0b7ff';
  c.fillText(value,x+(type==='xp'?42:43),y+30);c.restore();
  return width;
 }
 function chatHeader(c,scrim=true){
  if(scrim){c.fillStyle=gradient(c,0,0,234,[[0,'#08080aea'],[.55,'#08080ad6'],[1,'#08080a00']]);c.fillRect(0,0,W,234);}
  status(c,'chat');uiIcon(c,'back',48,111,49,bright);
  const title=fit(c,'chat',chatTitle(),487,44,550);
  label(c,'chat',title,116,151,44,bright,550);
  c.save();c.font=`550 44px ${fonts('chat')}`;
  const x=116+c.measureText(title).width+14;c.restore();
  badge(c,'chat',x,116,'XP1','xp');badge(c,'chat',x+114,116,'1');
  glyph(c,'star',870,109,46,'#f1eff2');glyph(c,'menu',977,109,44,'#ecebef');
 }
 function chatInput(c,y,draft='',h=104){
  rr(c,34,y,1012,h,h/2,'#26282c');stroked(c,34,y,1012,h,h/2,'#36383c');
  const current=[...draft];
  const message=current.length>56?'…'+current.slice(-56).join(''):draft||copy(state,'chat').composer;
  label(c,'chat',fit(c,'chat',message,818,38),79,y+h/2+13,38,draft?bright:'#a09fa4');
  glyph(c,draft?'send':'bulb',949,y+h/2-25,48,'#d7d6da');
 }
 function chatFooter(c,scrim=true){
  if(scrim){c.fillStyle=gradient(c,0,1610,310,[[0,'#090c1100'],[.45,'#090c11d0'],[1,'#090c11fa']]);c.fillRect(0,1610,W,310);}
  for(const [i,key] of ['mask','tool'].entries()){
   const x=38+i*127;rr(c,x,1681,91,91,46,'rgba(60,65,68,.75)');stroked(c,x,1681,91,91,46,'#53575a');
   glyph(c,key,x+20,1701,51);
  }
  const model=fit(c,'chat',copy(state,'chat').model,138,35,400);
  rr(c,292,1681,260,91,46,'rgba(60,65,68,.75)');stroked(c,292,1681,260,91,46,'#53575a');
  glyph(c,'model',319,1702,48,'#be8aff');label(c,'chat',model,385,1740,35,bright,400);
  glyph(c,'drop',511,1714,23,'#ddd');
  chatInput(c,1800);
 }
 const introGeometry=Object.freeze({x:79,width:922,textX:114,textWidth:850,font:32,radius:29});
 let frostScratch;
 function blurBackdrop(c,x,y,width,h,radius){
  if(c.canvas&&c.getTransform&&typeof document!=='undefined'){
   const {a,d,e,f,b, c:skew}=c.getTransform();
   if(a>0&&d>0&&!b&&!skew){
    const px=60*a,py=60*d;
    const left=Math.max(0,Math.floor(x*a+e-px)),right=Math.min(c.canvas.width,Math.ceil((x+width)*a+e+px));
    const top=Math.max(0,Math.floor(y*d+f-py)),bottom=Math.min(c.canvas.height,Math.ceil((y+h)*d+f+py));
    if(right>left&&bottom>top){
     frostScratch??=document.createElement('canvas');
     const scale=2.5;
     const rw=Math.max(1,Math.ceil((right-left)/a/scale)),rh=Math.max(1,Math.ceil((bottom-top)/d/scale));
     if(frostScratch.width!==rw)frostScratch.width=rw;
     if(frostScratch.height!==rh)frostScratch.height=rh;
     const temp=frostScratch.getContext('2d');
     if(temp&&'filter' in temp){
      temp.clearRect(0,0,rw,rh);
      temp.filter='blur(6.5px)';
      temp.drawImage(c.canvas,left,top,right-left,bottom-top,0,0,rw,rh);
      temp.filter='none';
      c.save();c.beginPath();c.roundRect(x,y,width,h,radius);c.clip();
      c.drawImage(frostScratch,(left-e)/a,(top-f)/d,(right-left)/a,(bottom-top)/d);
      c.restore();
     }
    }
   }
  }
 }
 function frostIntro(c,y,h,allowBackdrop){
  const {x,width,radius}=introGeometry;
  if(allowBackdrop)blurBackdrop(c,x,y,width,h,radius);
  const tint=gradient(c,x,y,h,[[0,'rgba(13,15,18,.64)'],[1,'rgba(19,21,25,.51)']]);
  rr(c,x,y,width,h,radius,tint);
 }
 function voice(c,x,y,showVoice,showFree,message){
  const seconds=showVoice?estimateChatVoiceSeconds(message):0;
  const value=[seconds?seconds+'″':'',showFree?copy(state,'chat').free:''].filter(Boolean).join(' · ');
  const display=fit(c,'chat',value,160,23,550);
  c.save();c.font=`550 23px ${fonts('chat')}`;const width=showVoice?85:22,total=display?width+Math.ceil(c.measureText(display).width)+18:width;c.restore();
  rr(c,x,y,total,48,24,'#494b50');
  if(showVoice)for(const [i,h] of [10,19,27,17,10].entries())rr(c,x+23+i*9,y+(48-h)/2,4,h,2,'#f2f2f3');
  if(display)label(c,'chat',display,x+width,y+32,23,'#eee',550);
 }

 const inboxGeometry=Object.freeze({top:217,bottom:1737,row:192,avatar:132});
 function drawInbox(c,o,rows,shift,box,hit){
  const {top,bottom,row,avatar}=box,ui=copy(state,'inbox');
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const [i,item] of rows.entries()){
   const y=top+i*row-shift;if(y+row<=top||y>=bottom)continue;
   const ty=Math.max(y,top);hit?.({inbox:i,x:33,y:ty,w:1012,h:Math.min(y+row,bottom)-ty});
   if(o.avatars)pic(c,item.image,35,y+24,avatar,avatar,25,item.crop);
   const x=o.avatars?192:36,yName=y+82,count=Number(item.storyCount)||0;
   const name=fit(c,'inbox',item.name,905-x-(count?101:0),40,400);
   label(c,'inbox',name,x,yName,40,'#d9d8da',400);
   if(count){
    c.save();c.font=`400 40px ${fonts('inbox')}`;const bx=x+c.measureText(name).width+16;c.restore();
    badge(c,'inbox',bx,y+44,String(count));
   }
   label(c,'inbox',fit(c,'inbox',item.date,135,29),1040,yName,29,o.unread&&item.unread?'#a09aa8':'#77777a',400,'right');
   label(c,'inbox',fit(c,'inbox',ScreenLocale.copy(item,'message',ScreenLocale.locale(state,'inbox')),1040-x,30),x,y+134,30,'#8b8a8e');
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,background(state));
   status(c,'inbox');label(c,'inbox',fit(c,'inbox',ui.favorites,335,47,650),407,157,47,'#8c8b8e',650,'center');
   label(c,'inbox',fit(c,'inbox',ui.stories,335,47,650),663,157,47,bright,650,'center');glint(c,649,176);
  }
  if(o.input)dock(c,'inbox');
 }

 function homeLayout(c,t,o,previewScroll){
  const top=o.nav?288:20,bottom=o.input?1815:1902;
  const heights=[top,top],w=518;
  const cards=state.cards.map((card,index)=>{
   const col=heights[0]<=heights[1]?0:1,y=heights[col],x=16+530*col;
   const imageHeight=[640,685,663,705][index%4],copyLines=HomeLocale.wrap(c,card.description,475,31);
   const desc=copyLines.slice(0,3);if(copyLines.length>3)desc[2]=fit(c,'home',desc[2]+'…',475,31);
   const h=imageHeight+64+desc.length*37+22;
   heights[col]+=h+13;
   return {card,index,x,y,w,h,imageHeight,desc};
  });
  const overflow=Math.max(0,Math.max(...heights)-13-bottom);
  const shift=Number.isFinite(previewScroll)?Math.max(0,Math.min(overflow,previewScroll)):overflow*HomeExplore.progress(t,state.duration,HomeExplore.scrollMode(state.homeScrollMode),overflow/(bottom-top));
  return {cards,top,bottom,overflow,shift};
 }
 function drawHome(c,t,o,hit){
  const {cards,top,bottom,shift}=homeLayout(c,t,o,o.previewScroll);
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const {card,index,x,y:origin,w,h,imageHeight,desc} of cards){
   const y=origin-shift;if(y+h<=top||y>=bottom)continue;
   const vis=Math.max(y,top);hit?.({card:index,x,y:vis,w,h:Math.min(y+h,bottom)-vis});
   pic(c,card.image,x,y,w,imageHeight,[12,12,1,1],card.crop);
   c.fillStyle=gradient(c,x,y+imageHeight-125,125,[[0,'#0000'],[1,'#000']]);c.fillRect(x,y+imageHeight-125,w,125);
   const by=y+imageHeight+35;
   const count=fit(c,'home',card.interactions||'',132,28);
   label(c,'home',fit(c,'home',card.name,count?332:475,38,500),x+18,by,38,bright,500);
   if(count){
    rr(c,x+w-165,by-23,21,18,4,'#646168');rr(c,x+w-160,by-17,12,2,1,'#1a1a1a');
    label(c,'home',count,x+w-128,by-1,28,'#aaa7ae');
   }
   desc.forEach((line,i)=>label(c,'home',line,x+18,by+44+i*37,31,'#9a989d'));
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,background(state));
   status(c,'home');
   const ui=copy(state,'home');
   rr(c,43,95,868,90,45,'#171719');glyph(c,'search',73,117,42,'#919095');
   label(c,'home',fit(c,'home',ui.search,710,36),133,152,36,'#8b8a8e');
   label(c,'home',fit(c,'home',ui.all,108,34),962,152,34,'#d6d4d8',400,'center');glyph(c,'drop',1019,126,25,'#d6d4d8');
   c.save();c.beginPath();c.rect(0,198,W,90);c.clip();
   let x=43;for(const [i,value] of [ui.forYou,ui.romance,ui.enemies,ui.cold,ui.protect].entries()){
    label(c,'home',value,x,250,36,i?'#929097':bright,i?400:550);
    c.font=`${i?400:550} 36px ${fonts('home')}`;const w=c.measureText(value).width;
    if(!i)glint(c,x+(w-27)/2,264,27);
    x+=w+48;
   }c.restore();
  }
  if(o.input)dock(c,'home');
 }
 return {kind,browseKind,browseKey,background,setBrowse,setChat,copy,copyKeys,copyLabels,setCopy,resetCopy,
  chatHeader,chatFooter,chatInput,introGeometry,blurBackdrop,frostIntro,voice,homeLayout,drawHome,inboxGeometry,drawInbox};
})();
if(typeof module!=='undefined')module.exports=CHStyle;
