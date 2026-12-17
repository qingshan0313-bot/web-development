'use strict';

// Dootchi styling uses the same project content and canvas as the other skins.
const COStyle=(()=>{
 const W=1080,H=1920;
 const light='#f6f4ef',muted='#c5c1b9',yellow='#f4dd6a',ink='#121212';
 const copyKeys={
  chat:['composer','model','intro','disclaimer','restart','history','report','cancel','free'],
  home:['all','forYou','oc','anime','gentle','slice','female','male','others'],
  inbox:['title']
 };
 const copyLabels={
  chat:['输入框提示（{name} 代表角色名）','底栏模型标记','介绍标题','介绍提示','重新开始','历史记录','举报','取消','免费标签'],
  home:['筛选入口','推荐','原创角色','动漫','温柔','日常','女性','男性','其他'],
  inbox:['会话列表标题']
 };
 const common={
  en:['All','OC','Anime','Gentle','Slice of Life','Female','Male','Others','All responses are AI-generated, fictional, and not based on real information.','Restart','History','Report','Cancel'],
  de:['Alle','OC','Anime','Sanft','Alltag','Weiblich','Männlich','Andere','Alle Antworten sind KI-generiert und fiktiv','Neu starten','Verlauf','Melden','Abbrechen'],
  fr:['Tout','OC','Anime','Doux','Tranche de vie','Féminin','Masculin','Autres','Toutes les réponses sont générées par IA et fictives','Recommencer','Historique','Signaler','Annuler'],
  es:['Todos','OC','Anime','Tierno','Vida cotidiana','Femenino','Masculino','Otros','Todas las respuestas son ficticias y generadas por IA','Reiniciar','Historial','Reportar','Cancelar'],
  'pt-BR':['Todos','OC','Anime','Gentil','Dia a dia','Feminino','Masculino','Outros','Todas as respostas são fictícias e geradas por IA','Reiniciar','Histórico','Denunciar','Cancelar'],
  tr:['Tümü','OC','Anime','Nazik','Gündelik Yaşam','Kadın','Erkek','Diğer','Tüm yanıtlar yapay zekâ üretimi ve kurgusaldır','Yeniden başlat','Geçmiş','Bildir','İptal'],
  it:['Tutti','OC','Anime','Gentile','Vita quotidiana','Femminile','Maschile','Altri','Tutte le risposte sono fittizie e generate dall’IA','Ricomincia','Cronologia','Segnala','Annulla'],
  'zh-TW':['全部','原創角色','動漫','溫柔','日常','女性','男性','其他','所有回覆皆由 AI 生成，內容為虛構','重新開始','歷史紀錄','檢舉','取消'],
  ja:['すべて','OC','アニメ','優しい','日常','女性','男性','その他','すべての返信はAIによるフィクションです','再開','履歴','報告','キャンセル'],
  ko:['전체','OC','애니','다정함','일상','여성','남성','기타','모든 답변은 AI가 생성한 허구입니다','다시 시작','기록','신고','취소']
 };
 const translatedKeys=['all','oc','anime','gentle','slice','female','male','others','disclaimer','restart','history','report','cancel'];
 const language=(project,module)=>module==='home'?HomeLocale.valid(project.homeLocale):ScreenLocale.locale(project,module);
 function copy(project,module){
  const lang=language(project,module),ui=module==='home'?HomeLocale.ui(project):ScreenLocale.ui(project,module);
  const defaults={...Object.fromEntries(translatedKeys.map((key,i)=>[key,common[lang][i]])),
   title:ui.title,forYou:ui.forYou,composer:ui.message,model:'MT',intro:ui.intro,free:ui.free};
  const custom=project.coUiOverrides?.[module]?.[lang];
  return Object.fromEntries(copyKeys[module].map(key=>[key,typeof custom?.[key]==='string'?custom[key].slice(0,240):defaults[key]]));
 }
 function setCopy(project,module,key,value){
  if(!copyKeys[module]?.includes(key))return;
  const locales=((project.coUiOverrides??={})[module]??={});
  (locales[language(project,module)]??={})[key]=value.slice(0,240);
 }
 function resetCopy(project,module){
  if(project.coUiOverrides?.[module])delete project.coUiOverrides[module][language(project,module)];
 }
 function fontFor(module){return module==='home'?HomeLocale.fontFamily(state.homeLocale):ScreenLocale.fontFamily(state,'chat');}
 function label(c,module,value,x,y,size,color=light,weight=400,align='left'){
  c.save();c.font=`${weight} ${size}px ${fontFor(module)}`;
  c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y);c.restore();
 }
 function fit(c,module,value,width,size,weight=400){
  return module==='home'?HomeLocale.fit(c,value,width,size,weight):fitChatLabel(c,value,width,size,weight);
 }
 function shade(c,x,y,w,h,stops){
  c.save();
  const g=c.createLinearGradient(x,y,x,y+h);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(x,y,w,h);c.restore();
 }
 function outline(c,x,y,w,h,r,color){
  c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=color;c.lineWidth=2;c.stroke();c.restore();
 }
 function gestureBar(c){rr(c,437,1896,206,7,4,'#f0efec');}
 function chatHeader(c,scrim=true){
  if(scrim){shade(c,0,0,W,274,[[0,'#12182098'],[.46,'#12182055'],[1,'#12182000']]);}
  status(c);
  rr(c,49,112,112,112,56,'#282a2ac7');
  rr(c,919,112,112,112,56,'#20313eea');
  uiIcon(c,'back',77,140,56,light);
  uiIcon(c,'menu',945,139,55,light);
 }
 function chatInput(c,y,draft='',h=143){
  const ui=copy(state,'chat'),characters=[...draft];
  const value=characters.length>56?'…'+characters.slice(-56).join(''):draft||ScreenLocale.format(ui.composer,chatTitle());
  rr(c,49,y,850,h,h/2,'#484848f7');
  outline(c,49,y,850,h,h/2,'#ffffff35');
  const middle=y+h/2;
  c.save();c.translate(100,middle-27);c.scale(1.65,1.65);
  uiPath(c,'M5 26 L22 9 M13 18 L18 22','#dedcda',5);
  uiPath(c,'M7 4 V11 M3.5 7.5 H10.5 M25 20 V27 M21.5 23.5 H28.5','#dedcda',2.6);
  c.restore();
  if(h===143&&!draft){
   rr(c,142,y-9,106,44,[13,13,13,3],yellow);
   label(c,'chat','NEW',195,y+21,25,'#292308',700,'center');
  }
  label(c,'chat',fit(c,'chat',value,646,40),191,middle+14,40,draft?light:'#b7b5b1');
  if(draft){label(c,'chat','↑',983,middle+18,58,yellow,650,'center');return;}
  c.save();c.translate(951,middle-32);c.scale(2,2);
  uiPath(c,'M7 3 H23 Q29 3 29 10 V21 Q29 27 23 27 H14 L7 31 V27 Q3 27 3 21 V10 Q3 3 7 3 Z',light,1,true);
  uiPath(c,'M10 13 H11 M21 13 H22 M11 19 Q16 23 21 19','#272727',2.1);
  c.restore();
  rr(c,1002,middle-34,13,13,7,'#ed5d62');
 }
 const restingBase=1603;
 function chatFooter(c,scrim=true){
  const model=fit(c,'chat',copy(state,'chat').model,240,40);
  if(scrim){shade(c,0,1518,W,402,[[0,'#12121200'],[.49,'#121212b8'],[.79,'#101010f3'],[1,ink]]);}
  const title=fit(c,'chat',chatTitle(),595,48,650);
  label(c,'chat',title,49,1665,48,light,650);
  c.save();c.font=`650 48px ${fontFor('chat')}`;
  const titleWidth=c.measureText(title).width;c.restore();
  c.save();c.translate(70+titleWidth,1639);
  uiPath(c,'M3 2 L12 11 L3 20','#e8e6df',4);c.restore();
  if(model){
   c.save();c.font=`400 40px ${fontFor('chat')}`;
   const width=Math.max(195,c.measureText(model).width+112);c.restore();
   const x=1031-width;
   rr(c,x,1599,width,86,43,'#25252599');
   outline(c,x,1599,width,86,43,'#ffffff38');
   rr(c,x+31,1629,21,23,10,'#9dc659');
   rr(c,x+43,1619,21,24,10,'#a9d76c');
   rr(c,x+56,1629,21,23,10,'#7cad45');
   rr(c,x+45,1641,17,18,8,'#83b84f');
   label(c,'chat',model,x+89,1656,40,muted);
  }
  chatInput(c,1739);
  gestureBar(c);
 }
 const introGeometry={x:83,width:914,textX:120,textWidth:840,font:39};
 function shortLines(c,value,width,font){
  const rows=wrap(c,value,width,font);
  return rows.length>2?[rows[0],fit(c,'chat',rows[1]+'…',width,font)]:rows;
 }
 function introLayout(c,value){
  const {textWidth,font}=introGeometry;
  const note=copy(state,'chat').disclaimer;
  const noteRows=note?shortLines(c,note,826,36):[];
  const rows=shortLines(c,value,textWidth,font);
  const noteHeight=noteRows.length?36+48*noteRows.length:0;
  return {rows,noteRows,noteHeight,height:noteHeight+(noteHeight?25:0)+165+48*(rows.length-1)+30};
 }
 function chatIntro(c,y,layout){
  const {x,width,textX,font}=introGeometry;
  const {rows,noteRows,noteHeight,height}=layout;
  if(noteHeight){
   rr(c,x,y,width,noteHeight,37,'#575757aa');
   noteRows.forEach((row,i)=>label(c,'chat',row,W/2,y+50+i*48,36,'#e4e0db',400,'center'));
  }
  const cardY=y+noteHeight+(noteHeight?25:0);
  rr(c,x,cardY,width,height-(cardY-y)-30,42,'#56524cf8');
  label(c,'chat',fit(c,'chat',copy(state,'chat').intro,840,40,650),textX,cardY+64,40,light,650);
  rows.forEach((row,i)=>label(c,'chat',row,textX,cardY+119+i*48,font,muted));
 }
 function voice(c,x,y,showVoice,showFree){
  const caption=showFree?fit(c,'chat',copy(state,'chat').free,141,28):'';
  if(!showVoice&&!caption)return;
  c.save();c.font=`600 28px ${fontFor('chat')}`;
  const width=(showVoice?93:18)+(caption?c.measureText(caption).width+28:24);
  rr(c,x,y,width,55,[25,25,25,3],yellow);
  if(showVoice){
   const color='#2b220c';
   rr(c,x+23,y+24,7,7,3.5,color);
   c.translate(x+24,y+27);
   uiPath(c,'M10 -8 Q17 0 10 8 M18 -14 Q31 0 18 14',color,4);
   c.translate(-x-24,-y-27);
  }
  if(caption)label(c,'chat',caption,x+(showVoice?61:17),y+37,28,'#302611',600);
  c.restore();
 }
 function messageRows(c,value,width,font){
  const runs=richRuns(value);
  if(!runs.some(run=>run.italic)||!runs.some(run=>!run.italic&&run.text.trim()))return richLines(c,value,width,font);
  const rows=[];
  for(const run of runs){
   const content=run.text.trim();
   if(!content)continue;
   const block=richLines(c,run.italic?'*'+content+'*':content,width,font);
   if(rows.length)block[0].before=font*.44;
   rows.push(...block);
  }
  return rows;
 }
 const lineHeight=font=>font*1.38;
 function textSpan(rows,font){
  return Math.max(0,rows.length-1)*lineHeight(font)+rows.reduce((height,row)=>height+(row.before||0),0);
 }
 function paintMessage(c,rows,x,baseline,font){
  for(const row of rows){
   baseline+=row.before||0;
   let left=x;
   for(const run of row.runs){
    richFont(c,font,run.italic);
    c.fillStyle=run.italic?'#c9c4bb':'#f8f7f3';
    c.fillText(run.text,left,baseline);left+=run.width;
   }
   baseline+=lineHeight(font);
  }
 }
 const actionSpace=103;
 function messageActions(c,x,y){
  rr(c,x,y,110,78,39,'#211f1eea');
  rr(c,x+130,y,110,78,39,'#161616f5');
  c.save();c.translate(x+30,y+21);c.scale(1.18,1.18);
  uiPath(c,'M0 4 Q0 1 4 3 L18 12 Q21 14 18 17 L4 26 Q0 28 0 25 Z','#a49e98',1,true);
  uiPath(c,'M14 4 Q14 1 18 3 L32 12 Q35 14 32 17 L18 26 Q14 28 14 25 Z',light,1,true);
  c.restore();
  c.save();c.translate(x+167,y+20);c.scale(1.28,1.28);
  uiPath(c,'M26 16 A11 11 0 1 0 15 27 M19 15 L26 20 L30 13',light,3.3);
  c.restore();
 }
 function more(c){
  const ui=copy(state,'chat');
  rr(c,0,0,W,H,0,'#0009');
  rr(c,22,1274,1036,626,65,'#101011f8');
  outline(c,22,1274,1036,626,65,'#ffffff31');
  for(const [i,key] of ['restart','history','report','cancel'].entries()){
   const y=1324+i*134;
   if(key!=='cancel')rr(c,86,y,908,100,50,'#2b2b2d');
   label(c,'chat',fit(c,'chat',ui[key],840,40,500),W/2,y+64,40,light,500,'center');
  }
  gestureBar(c);
 }

 function browseBackground(project){
  const custom=project.browseBackground;
  return /^#[a-f0-9]{6}$/i.test(custom||'')&&custom.toLowerCase()!=='#101011'?custom:ink;
 }
 function homeLayout(c,t,o){
  const expanded=state.homeSearchMode!=='compact';
  const top=o.nav?(expanded?398:289):20,bottom=o.input?1742:1891;
  const w=492,h=548,gap=24;
  const cards=state.cards.map((card,index)=>({card,index,x:33+(w+30)*(index%2),y:top+(h+gap)*Math.floor(index/2),w,h}));
  const overflow=Math.max(0,(cards.at(-1)?.y??top)+(cards.length?h:0)-bottom);
  const mode=HomeExplore.scrollMode(state.homeScrollMode);
  const shift=Number.isFinite(o.previewScroll)?Math.max(0,Math.min(overflow,o.previewScroll)):
   overflow*HomeExplore.progress(t,state.duration,mode,overflow/Math.max(1,bottom-top));
  const collapse=o.nav&&expanded&&mode==='native'&&state.coHomeFilterOpen!==true?Math.min(109,shift):0;
  return {cards,top:top-collapse,bottom,expanded,collapse,shift,overflow};
 }
 function homeCard(c,{card,x,w,h},y){
  c.save();c.beginPath();c.roundRect(x,y,w,h,56);c.clip();
  rr(c,x,y,w,h,0,'#222223');
  pic(c,card.image,x,y,w,h,0,card.crop);
  shade(c,x,y+h-232,w,232,[[0,'#22222300'],[.49,'#222223e6'],[1,'#222223']]);
  const count=fit(c,'home',card.interactions||'',119,28);
  if(count){
   c.font=`28px ${fontFor('home')}`;
   const chipWidth=c.measureText(count).width+61;
   rr(c,x+25,y+21,chipWidth,42,21,'#252524b8');
   uiIcon(c,'bubble',x+37,y+30,25,'#e4e0d9');
   label(c,'home',count,x+69,y+51,28,light);
  }
  label(c,'home',fit(c,'home',card.name,w-58,41,500),x+29,y+h-127,41,light,500);
  const rows=HomeLocale.wrap(c,card.description||'',w-58,35);
  rows.slice(0,2).forEach((row,i)=>{
   const value=i===1&&rows.length>2?fit(c,'home',row+'…',w-58,35):row;
   label(c,'home',value,x+29,y+h-76+i*42,35,muted);
  });
  c.restore();
 }
 function browseDock(c,selected=0){
  rr(c,190,1744,700,123,59,'#121212ec');
  outline(c,190,1744,700,123,59,'#ffffff25');
  const icons=[
   'M4 15 L16 4 L28 15 M7 15 V25 Q7 28 10 28 H22 Q25 28 25 25 V15',
   'M4 28 V8 Q4 5 8 5 H24 Q28 5 28 9 V18 Q28 22 24 22 H12 Q8 22 6 25',
   'M4 8 Q4 5 8 5 H24 Q28 5 28 9 V21 Q28 24 24 24 H21 L23 29 M11 24 L9 29 M4 20 V8 M12 14 Q16 18 20 14'
  ];
  for(const [i,path] of icons.entries()){
   c.save();c.translate(290+i*221,1767);c.scale(1.7,1.7);
   uiPath(c,path,i===selected?light:'#929190',2.7);c.restore();
  }
  rr(c,305+selected*221,1846,23,8,4,yellow);
  gestureBar(c);
 }
 function homeNavigation(c,{top,expanded,collapse},o){
  const ui=copy(state,'home');
  if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,browseBackground(state));
  status(c);
  const searchY=134-collapse;
  if(expanded&&collapse<109){
   c.save();c.beginPath();c.rect(0,97,W,155);c.clip();
   rr(c,31,searchY,874,108,54,'#242424');
   outline(c,31,searchY,874,108,54,'#ffffff18');
   c.save();c.translate(85,searchY+34);c.scale(1.22,1.22);
   uiPath(c,'M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13 M21 21 L29 29','#aeaba7');c.restore();
   const value=state.homeSearchText??HomeLocale.ui(state).search;
   label(c,'home',fit(c,'home',value,724,36),141,searchY+67,36,'#aeaba7');
   c.restore();
  }
  const tabsY=top-75;
  if(!expanded||collapse>=109){
   c.save();c.translate(38,127);c.scale(1.35,1.35);
   uiPath(c,'M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13 M21 21 L29 29',light);c.restore();
  }
  const allY=expanded&&collapse<109?Math.max(125,searchY+69):157;
  label(c,'home',fit(c,'home',ui.all,108,38),969,allY,38,light,500,'center');
  uiIcon(c,'chevron',1010,allY-26,36,light);
  c.save();c.beginPath();c.rect(0,tabsY-49,W,72);c.clip();
  let x=34;
  for(const [i,key] of ['forYou','oc','anime','gentle','slice'].entries()){
   const value=ui[key],weight=i?400:650;
   label(c,'home',value,x,tabsY,39,i?muted:light,weight);
   c.font=`${weight} 39px ${fontFor('home')}`;
   const width=c.measureText(value).width;
   if(!i)rr(c,x+(width-35)/2,tabsY+20,35,10,5,yellow);
   x+=width+44;
  }
  c.restore();
  if(state.coHomeFilterOpen===true){
   const menuY=expanded?253:181;
   rr(c,708,menuY,339,441,56,'#262627f9');
   for(const [index,key] of ['all','female','male','others'].entries()){
    label(c,'home',fit(c,'home',ui[key],278,37,500),877,menuY+77+105*index,37,light,500,'center');
   }
  }
 }
 function drawHome(c,t,o,hit){
  const layout=homeLayout(c,t,o),{cards,top,bottom,shift}=layout;
  const drawBottom=o.input?H:bottom;
  c.save();c.beginPath();c.rect(0,top,W,drawBottom-top);c.clip();
  if(o.bubbles)for(const box of cards){
   const {index,x,w,h}=box,y=box.y-shift;
   if(y+h<=top||y>=drawBottom)continue;
   const hitTop=Math.max(y,top),hitBottom=Math.min(y+h,bottom);
   if(hitBottom>hitTop)hit?.({card:index,x,y:hitTop,w,h:hitBottom-hitTop});
   homeCard(c,box,y);
  }
  c.restore();
  if(o.input)browseDock(c);
  if(o.nav)homeNavigation(c,layout,o);
 }
 const inboxGeometry=Object.freeze({top:218,bottom:1723,row:202,avatar:132});
 function drawInbox(c,o,rows,shift,{top,bottom,row,avatar},hit){
  const label=(value,x,y,size,color,weight,width,align)=>ScreenLocale.text(c,state,'inbox',value,x,y,size,color,weight,width,align);
  const lang=language(state,'inbox');
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const [i,item] of rows.entries()){
   const y=top+i*row-shift;
   const hitTop=Math.max(y,top),hitBottom=Math.min(y+row,bottom);
   if(hitBottom<=hitTop)continue;
   hit?.({inbox:i,x:42,y:hitTop,w:996,h:hitBottom-hitTop});
   if(o.avatars)pic(c,item.image,42,y+17,avatar,avatar,32,item.crop);
   const x=o.avatars?202:42,unread=o.unread&&item.unread;
   label(item.name,x,y+68,46,light,unread?650:500,866-x);
   label(item.date,1036,y+66,30,'#a09d98',400,159,'right');
   const snippetWidth=1036-x-(unread?28:0);
   label(ScreenLocale.copy(item,'message',lang),x,y+119,34,'#a7a39f',400,snippetWidth);
   if(unread)rr(c,1021,y+99,13,13,7,yellow);
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,browseBackground(state));
   status(c);
   label(copy(state,'inbox').title,42,163,64,light,650,990);
  }
  if(o.input)browseDock(c,1);
 }
 return {copyKeys,copyLabels,copy,setCopy,resetCopy,chatHeader,chatFooter,chatInput,chatIntro,voice,
  messageRows,textSpan,paintMessage,messageActions,actionSpace,introLayout,restingBase,more,browseBackground,homeLayout,drawHome,inboxGeometry,drawInbox};
})();
