'use strict';
const HomeExplore=(()=>{
 const rows=[['Adrian',6,'11.0M'],['Theo',1,'5.2M'],['Damon',2,'8.7M'],['Lucien',8,'3.6M'],['Cassian',4,'6.1M'],['Noah',3,'4.8M'],['Rowan',7,'2.9M'],['Ethan',5,'7.3M']];
 const playbackDefaults=Object.freeze({duration:6,homeScrollMode:'native'});
 const searchTravel=94;
 const swipeDistances=[0,.84,1.92,2.86,4];
 const cards=()=>rows.map(([name,image,interactions])=>({name,...HomeLocale.presetText(name.toLowerCase(),'en'),image:`assets/explore-${image}.webp`,interactions,presetKey:name.toLowerCase()}));
 function isLegacy(cards){return Array.isArray(cards)&&cards.length===7&&cards.every((card,i)=>card.name===['Rhys','Sebastian','Isaac','Nolan','Alex','James','Cash'][i]&&card.image===`assets/card${i}.jpg`&&card.description===['Your next chapter starts here.','A familiar face. An unexpected story.'][i%2]&&card.tag===(i%2?'Romance':'For you'));}
 function tags(card){return String(card.tag||'').split(/[·,，\n]/u).map(t=>t.trim()).filter(Boolean).slice(0,12);}
 function measure(c,card){
  const wrap=HomeLocale.wrap,fitChatLabel=HomeLocale.fit;
  const full=wrap(c,card.description||'',438,36);
  const description=full.slice(0,4);
  if(full.length>4)description[3]=fitChatLabel(c,description[3]+'…',438,36);
  const pills=[];let x=0,y=0;
  for(const label of tags(card)){const value=fitChatLabel(c,label,410,30);c.font=`30px ${HomeLocale.fontFamily(state.homeLocale)}`;const w=Math.min(438,c.measureText(value).width+30);if(x&&x+w>438){x=0;y+=58;}pills.push({label:value,x,y,w});x+=w+12;}
  // Fixed 3:4 display window; source aspect and saved legacy heights never change layout.
  const imageHeight=515*4/3;
  return {description,pills,imageHeight,h:imageHeight+90+description.length*47+(pills.length?y+70:0)+20};
 }
 // Text widths are stable until the card copy or output language changes.
 const metricsCache=new WeakMap();
 function cardMetrics(c,card){
  const previous=metricsCache.get(card),locale=state.homeLocale;
  if(previous&&previous.locale===locale&&previous.description===card.description&&previous.tag===card.tag)
   return previous.metrics;
  const metrics=measure(c,card);
  metricsCache.set(card,{locale,description:card.description,tag:card.tag,metrics});
  return metrics;
 }
 // Previous projects used "ease-in" as the default. They now use the native rhythm.
 const scrollMode=mode=>mode==='linear'||mode==='accelerating'?mode:'native';
 const clampUnit=value=>Math.max(0,Math.min(1,value));
 function swipeProgress(u){
  if(u<=.3)return .5*(u/.3)**2;
  // Match the speed at release and let the remaining distance ease to a stop.
  return 1-.5*((1-u)/.7)**(14/3);
 }
 function accumulatedSwipes(count){
  return Math.floor(count/4)*4+swipeDistances[count%4];
 }
 function progress(t,duration,mode,screenLengths=1){
  const length=Math.max(1,Number(duration)||playbackDefaults.duration),head=Math.min(.35,length*.08),tail=Math.min(.35,length*.08);
  const available=length-head-tail;
  const u=clampUnit((t-head)/available);
  if(u===0||u===1)return u;
  if(mode==='linear')return u;
  if(mode==='accelerating')return .15*u+.85*u*u;

  const count=Math.min(Math.max(1,Math.round(screenLengths/.32)),Math.max(1,Math.round(available/1.65)));
  const current=Math.min(count-1,Math.floor(u*count));
  const slot=available/count;
  const elapsed=(u*count-current)*slot;
  const swipe=swipeProgress(clampUnit(elapsed/Math.min(1.65,slot*.94)));
  const start=accumulatedSwipes(current);
  const distance=accumulatedSwipes(current+1)-start;
  return (start+distance*swipe)/accumulatedSwipes(count);
 }
 function layout(c,top,bottom,t,previewScroll){
  const heights=[top,top];
  const cards=state.cards.map((card,i)=>{const col=i%2,m=cardMetrics(c,card),a={...m,card,index:i,x:16+col*533,y:heights[col]};heights[col]+=m.h+18;return a;});
  const overflow=Math.max(0,Math.max(...heights)-18-bottom);
  const screenLengths=overflow/Math.max(1,bottom-top);
  const shift=Number.isFinite(previewScroll)?Math.max(0,Math.min(overflow,previewScroll)):overflow*progress(Math.max(0,t),state.duration,scrollMode(state.homeScrollMode),screenLengths);
  return {cards,shift,overflow};
 }

 function search(c,x,y){c.save();c.strokeStyle='#eee';c.lineWidth=4.5;c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.moveTo(x+13,y+13);c.lineTo(x+28,y+28);c.stroke();c.restore();}
 function bottomIcon(c,kind,x,y,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4;c.lineCap='round';c.lineJoin='round';c.beginPath();if(kind==='chat'){c.roundRect(-23,-21,46,42,16);c.moveTo(-14,19);c.lineTo(-23,28);c.lineTo(-21,9);c.stroke();c.beginPath();c.moveTo(-7,-7);c.lineTo(-7,6);c.moveTo(7,-7);c.lineTo(7,6);c.stroke();rr(c,21,-29,14,14,7,'#ee303d');}else if(kind==='add'){c.arc(0,0,34,0,Math.PI*2);c.fill();c.strokeStyle='#121212';c.beginPath();c.moveTo(-13,0);c.lineTo(13,0);c.moveTo(0,-13);c.lineTo(0,13);c.stroke();}else if(kind==='compass'){c.arc(0,0,25,0,Math.PI*2);c.moveTo(-10,12);c.lineTo(-1,-8);c.lineTo(13,-13);c.lineTo(5,7);c.closePath();c.stroke();}else if(kind==='profile'){c.arc(0,-13,12,0,Math.PI*2);c.moveTo(-22,25);c.bezierCurveTo(-22,0,22,0,22,25);c.stroke();}else{uiIcon(c,'poly',-27,-27,54,color);}c.restore();}
 function draw(c,t,o,hit){
  const text=HomeLocale.text,fitChatLabel=HomeLocale.fit,labels=HomeLocale.ui(state);
  const expanded=state.homeSearchMode==='expanded',startTop=o.nav?(expanded?400:306):24,bottom=o.input?1784:1898;
  const {cards,shift}=layout(c,startTop,bottom,t,o.previewScroll);
  const collapse=o.nav&&expanded&&scrollMode(state.homeScrollMode)==='native'?Math.min(searchTravel,shift):0;
  const top=startTop-collapse;
  c.save();c.beginPath();c.rect(0,top,1080,bottom-top);c.clip();
  if(o.bubbles)for(const a of cards){const y=a.y-shift,w=515;if(y+a.h<top||y>bottom)continue;const vTop=Math.max(y,top),vBottom=Math.min(y+a.h,bottom);hit?.({card:a.index,x:a.x,y:vTop,w,h:vBottom-vTop});
   c.save();c.beginPath();c.roundRect(a.x,y,w,a.h,18);c.clip();rr(c,a.x,y,w,a.h,0,'#1b1b1c');pic(c,a.card.image,a.x,y,w,a.imageHeight,0,a.card.crop);
   const shade=c.createLinearGradient(0,y+a.imageHeight-150,0,y+a.imageHeight);shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(0,0,0,.68)');c.fillStyle=shade;c.fillRect(a.x,y+a.imageHeight-150,w,150);
   uiIcon(c,'bubble',a.x+30,y+a.imageHeight-58,25,'#fff');text(c,fitChatLabel(c,a.card.interactions||'0',170,30),a.x+69,y+a.imageHeight-34,30,'#fff');
   const body=y+a.imageHeight;text(c,fitChatLabel(c,a.card.name,390,42,'500'),a.x+25,body+53,42,'#fff','500');uiIcon(c,'book',a.x+w-59,body+24,29,'#bbb');
   a.description.forEach((line,i)=>text(c,line,a.x+25,body+108+i*47,36,'#b5b5b8'));
   const tagsTop=body+130+a.description.length*47;
   for(const p of a.pills){rr(c,a.x+25+p.x,tagsTop+p.y-30,p.w,46,7,'#303032');text(c,p.label,a.x+40+p.x,tagsTop+p.y,30,'#bdbdc1');}
   c.restore();
  }c.restore();
  if(o.nav){rr(c,0,0,1080,top-16,0,/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011');status(c);text(c,fitChatLabel(c,labels.subscriptions,380,39),250,146,39,'#8c8c90');text(c,fitChatLabel(c,labels.explore,290,41,'600'),650,146,41,'#fff','600');rr(c,701,169,26,9,5,'#fff');
   if(expanded&&collapse<searchTravel){
    c.save();c.beginPath();c.rect(0,199,1080,94);c.clip();
    rr(c,22,205-collapse,1036,88,29,'#303032');search(c,68,245-collapse);
    text(c,fitChatLabel(c,state.homeSearchText||labels.search,895,35),110,262-collapse,35,'#99999e');c.restore();
   }
   if(!expanded||collapse>0){
    c.save();c.globalAlpha=expanded?clampUnit(collapse/36):1;search(c,1010,131);c.restore();
   }
   const tabY=expanded?365-collapse:271;let x=32;for(const [i,label]of [labels.forYou,labels.reunited,labels.marriage,labels.workplace].entries()){text(c,label,x,tabY,34,i===0?'#fff':'#96969b',i===0?'600':'400');c.font=`34px ${HomeLocale.fontFamily(state.homeLocale)}`;x+=c.measureText(label).width+72;}
  }
  if(o.input){rr(c,0,1784,1080,136,0,'#0b0b0c');['poly','chat','add','compass','profile'].forEach((kind,i)=>bottomIcon(c,kind,108+i*216,1836,i===0||i===2?'#eee':'#77777c'));homebar(c);}
 }
 return {cards,isLegacy,draw,layout,progress,scrollMode,playbackDefaults};
})();
