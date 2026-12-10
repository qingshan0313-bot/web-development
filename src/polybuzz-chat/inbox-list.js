'use strict';
const InboxList=(()=>{
 const previousSeed=[{"name": "Asher", "image": "assets/ryan-avatar.webp", "message": "I found a song you might like. Want to hear it?", "date": "12/07", "unread": true, "id": "inbox-1"}, {"name": "Max", "image": "assets/cole-avatar.webp", "message": "How did your presentation go today?", "date": "12/07", "unread": false, "id": "inbox-2"}, {"name": "Luca Torres Cavalli", "image": "assets/card6.jpg", "message": "The new gallery opens this weekend. Join me?", "date": "12/06", "unread": false, "id": "inbox-3"}, {"name": "Nikolai Smirnov", "image": "assets/victor-avatar.webp", "message": "Take your time. I'll save you a seat.", "date": "12/06", "unread": false, "id": "inbox-4"}, {"name": "Jace", "image": "assets/card2.jpg", "message": "You were right. That book was worth reading.", "date": "12/05", "unread": true, "id": "inbox-5"}, {"name": "Shane Myers", "image": "assets/adrian-avatar.webp", "message": "Up for a walk? The weather looks perfect.", "date": "12/05", "unread": true, "id": "inbox-6"}, {"name": "Aiden Blackthorne", "image": "assets/dextter-avatar.webp", "message": "Good luck today. You've got this.", "date": "12/04", "unread": true, "id": "inbox-7"}, {"name": "Adrian", "image": "assets/explore-6.webp", "message": "Made it home? Hope you had a lovely day.", "date": "12/04", "unread": false, "id": "inbox-8", "crop": {"zoom": 1, "x": 0, "y": 0.9}}];
 const seed=[
 {
  "name": "Asher",
  "image": "assets/inbox-portrait-01.jpg",
  "message": "I found a song you might like. Want to hear it?",
  "date": "12/07",
  "unread": true,
  "id": "inbox-1",
  "crop": {
   "zoom": 3.0303,
   "x": -0.3731,
   "y": 0.69
  }
 },
 {
  "name": "Max",
  "image": "assets/inbox-portrait-02.jpg",
  "message": "How did your presentation go today?",
  "date": "12/07",
  "unread": false,
  "id": "inbox-2",
  "crop": {
   "zoom": 1.6129,
   "x": 0.0526,
   "y": 0.7679
  }
 },
 {
  "name": "Luca Torres Cavalli",
  "image": "assets/inbox-portrait-03.webp",
  "message": "The new gallery opens this weekend. Join me?",
  "date": "12/06",
  "unread": false,
  "id": "inbox-3",
  "crop": {
   "zoom": 2.2222,
   "x": -0.1636,
   "y": 0.9859
  }
 },
 {
  "name": "Nikolai Smirnov",
  "image": "assets/inbox-portrait-04.webp",
  "message": "Take your time. I'll save you a seat.",
  "date": "12/06",
  "unread": false,
  "id": "inbox-4",
  "crop": {
   "zoom": 2.2727,
   "x": 0.1071,
   "y": 0.9877
  }
 },
 {
  "name": "Jace",
  "image": "assets/inbox-portrait-05.webp",
  "message": "You were right. That book was worth reading.",
  "date": "12/05",
  "unread": true,
  "id": "inbox-5",
  "crop": {
   "zoom": 1.5385,
   "x": -0.2857,
   "y": 0.9532
  }
 },
 {
  "name": "Shane Myers",
  "image": "assets/inbox-portrait-06.webp",
  "message": "Up for a walk? The weather looks perfect.",
  "date": "12/05",
  "unread": true,
  "id": "inbox-6",
  "crop": {
   "zoom": 2.1739,
   "x": 0.4185,
   "y": 0.9406
  }
 },
 {
  "name": "Aiden Blackthorne",
  "image": "assets/inbox-portrait-07.webp",
  "message": "Good luck today. You've got this.",
  "date": "12/04",
  "unread": true,
  "id": "inbox-7",
  "crop": {
   "zoom": 1.5385,
   "x": -0.6,
   "y": 0.3153
  }
 },
 {
  "name": "Adrian",
  "image": "assets/inbox-portrait-08.jpg",
  "message": "Made it home? Hope you had a lovely day.",
  "date": "12/04",
  "unread": false,
  "id": "inbox-8",
  "crop": {
   "zoom": 3.4483,
   "x": 0.1746,
   "y": 0.3911
  }
 },
 {
  "id": "inbox-9",
  "name": "Elliot",
  "message": "I saved that recipe you asked about.",
  "date": "12/03",
  "unread": true,
  "image": "assets/inbox-portrait-09.jpg",
  "crop": {
   "zoom": 1.25,
   "x": 0.0,
   "y": 0.7636
  }
 },
 {
  "id": "inbox-10",
  "name": "Cassian",
  "message": "The gallery stays open late on Friday.",
  "date": "12/03",
  "unread": false,
  "image": "assets/inbox-portrait-10.jpg",
  "crop": {
   "zoom": 1.3158,
   "x": 0.5833,
   "y": 0.8566
  }
 },
 {
  "id": "inbox-11",
  "name": "Rowan",
  "message": "I sent you the route for our walk.",
  "date": "12/03",
  "unread": false,
  "image": "assets/inbox-portrait-11.jpg",
  "crop": {
   "zoom": 2.2727,
   "x": 0.0714,
   "y": 0.7981
  }
 },
 {
  "id": "inbox-12",
  "name": "Theo",
  "message": "Your plant has a new leaf!",
  "date": "12/02",
  "unread": true,
  "image": "assets/inbox-portrait-12.webp",
  "crop": {
   "zoom": 2.0833,
   "x": -0.0385,
   "y": 0.759
  }
 },
 {
  "id": "inbox-13",
  "name": "Milo",
  "message": "Thanks for the book recommendation.",
  "date": "12/02",
  "unread": false,
  "image": "assets/inbox-portrait-13.webp",
  "crop": {
   "zoom": 1.3158,
   "x": -0.5417,
   "y": 0.8251
  }
 },
 {
  "id": "inbox-14",
  "name": "Felix",
  "message": "I found the photo from our trip.",
  "date": "12/02",
  "unread": false,
  "image": "assets/inbox-portrait-14.jpg",
  "crop": {
   "zoom": 2.7778,
   "x": 0.9687,
   "y": 0.2352
  }
 },
 {
  "id": "inbox-15",
  "name": "Soren",
  "message": "The bookstore has a new display this week.",
  "date": "12/01",
  "unread": true,
  "image": "assets/inbox-portrait-15.jpg",
  "crop": {
   "zoom": 1.5152,
   "x": -0.5412,
   "y": 0.8
  }
 },
 {
  "id": "inbox-16",
  "name": "Damon",
  "message": "Let me know when you have a minute.",
  "date": "12/01",
  "unread": false,
  "image": "assets/inbox-portrait-16.webp",
  "crop": {
   "zoom": 3.0303,
   "x": 0.2418,
   "y": 0.2304
  }
 }
];
 const imageOK=src=>typeof src==='string'&&(/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(src)||src==='');
 // Illustrative counts apply only to the stock portraits. Custom rows start hidden.
 const storyCounts=[3,1,0,6,2,0,4,0,1,0,7,0,2,4,0,9];
 const stockStoryCounts=new Map(seed.map((row,i)=>[row.id+'|'+row.image,storyCounts[i]]));
 function storyCount(value){return Math.max(0,Math.min(99,Math.floor(Number(value)||0)));}
 const defaults=()=>structuredClone(seed).map((row,i)=>({...row,storyCount:storyCounts[i]}));
 function normalize(rows){
  if(!Array.isArray(rows))return defaults();
  // Only refresh the untouched eight-row default; edited and empty lists are kept.
  if(rows.length===previousSeed.length&&rows.every((row,i)=>{
   const old=previousSeed[i];
   return row&&row.storyCount===undefined&&!Object.keys(row.messageLocales||{}).length&&['id','name','message','date','image','unread'].every(key=>row[key]===old[key])
    &&['zoom','x','y'].every(key=>row.crop?.[key]===old.crop?.[key]);
  }))return defaults();
  const used=new Set();return rows.slice(0,100).filter(row=>row&&typeof row==='object').map((row,i)=>{
   let id=String(row.id||'inbox-'+(i+1)).slice(0,80);while(used.has(id))id+='-copy';used.add(id);
   const item={id,name:String(row.name??'新角色').slice(0,120),message:String(row.message??'').slice(0,2000),date:String(row.date??'').slice(0,24),image:imageOK(row.image)?row.image:'',unread:row.unread===true};
   const count=row.storyCount??stockStoryCounts.get(id+'|'+item.image);
   if(count!==undefined)item.storyCount=storyCount(count);
   if(row.messageLocales)item.messageLocales=ScreenLocale.copyVersions(row,'message',2000);
   if(row.crop)item.crop={zoom:Math.max(1,Math.min(4,Number(row.crop.zoom)||1)),x:Math.max(-1,Math.min(1,Number(row.crop.x)||0)),y:Math.max(-1,Math.min(1,Number(row.crop.y)||0))};
   return item;
  });
 }
 const ensure=()=>state.inboxRows??=(defaults());
 const geometry=Object.freeze({top:274,bottom:1784,row:188,avatar:136});
 function layout(t,project=state,o={nav:true,input:true}){
  const rows=project.inboxRows||[];
  const base=project.inboxStyle==='co'?COStyle.inboxGeometry:project.inboxStyle==='ch'?CHStyle.inboxGeometry:geometry;
  const box=base!==geometry?{...base,top:o.nav?base.top:20,bottom:o.input?base.bottom:1902}:base;
  const overflow=Math.max(0,rows.length*box.row-(box.bottom-box.top));
  const mode=project.inboxScrollMode||'native',duration=Math.max(1,Number(project.duration)||6),u=Math.max(0,Math.min(1,t/duration));
  const flick=v=>v<=0?0:v>=1?1:v<.3?.5*(v/.3)**2:1-.5*((1-v)/.7)**(14/3);
  const progress=mode==='still'?0:mode==='linear'?u:.48*flick((u-.07)/.24)+.52*flick((u-.42)/.28);
  return {overflow,shift:overflow*progress,box};
 }
/* Shared by browser preview and deterministic video rendering. */
function renderer(c,rows){
 const W=1080,H=1920;
 const palette={background:'#101011',panel:'#1b1b1c',nav:'#0b0b0c',title:'#f5f5f7',muted:'#929297',accent:'#a5f2dc',unread:'#ff4e68'};
 function rr(x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
 function label(s,x,y,size=36,color=palette.title,weight=400){c.font=`${weight} ${size}px ${ScreenLocale.fontFamily(state,'inbox')}`;c.fillStyle=color;c.fillText(s,x,y);}
 function fit(s,max,size,weight=400){c.font=`${weight} ${size}px ${ScreenLocale.fontFamily(state,'inbox')}`;if(c.measureText(s).width<=max)return s;let t='';for(const ch of s){if(c.measureText(t+ch+'…').width>max)break;t+=ch;}return t+'…';}
 function picture(src,x,y,size,r=size/2,crop){pic(c,src,x,y,size,size,r,crop);}
 function magnifier(x,y){c.strokeStyle=palette.title;c.lineWidth=5;c.beginPath();c.arc(x,y,18,0,2*Math.PI);c.moveTo(x+14,y+14);c.lineTo(x+29,y+29);c.stroke();}
 function icon(kind,x,y,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4.3;c.lineJoin='round';c.lineCap='round';c.beginPath();if(kind==='home'){c.moveTo(-28,-3);c.lineTo(0,-29);c.lineTo(28,-3);c.lineTo(22,29);c.lineTo(8,29);c.lineTo(8,9);c.lineTo(-8,9);c.lineTo(-8,29);c.lineTo(-22,29);c.closePath();c.stroke();}else if(kind==='compass'){c.arc(0,0,29,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(-10,14);c.lineTo(-4,-7);c.lineTo(12,-15);c.lineTo(5,7);c.closePath();c.stroke();}else if(kind==='add'){c.arc(0,0,34,0,Math.PI*2);c.fill();c.strokeStyle=palette.nav;c.beginPath();c.moveTo(-13,0);c.lineTo(13,0);c.moveTo(0,-13);c.lineTo(0,13);c.stroke();}else if(kind==='chat'){c.arc(0,0,29,0,Math.PI*2);c.fill();c.strokeStyle=palette.nav;c.beginPath();c.arc(0,-2,12,.3,Math.PI-.3);c.stroke();}else{c.arc(0,-15,13,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(-24,27);c.bezierCurveTo(-24,-3,24,-3,24,27);c.stroke();}c.restore();}
 function bottom(){rr(0,1784,W,136,0,palette.nav);['home','compass','add','chat','profile'].forEach((type,i)=>icon(type,108+i*216,1836,i===3||i===2?palette.title:'#747479'));rr(390,1889,300,10,5,'#eee');}
 function draw(t,{background=palette.background,unread=true,nav=true,avatars=true,input=true,bubbles=true,manualOffset=0,hit}={}){

  const shift=manualOffset;
  c.save();c.beginPath();c.rect(0,geometry.top,W,geometry.bottom-geometry.top);c.clip();
  if(bubbles)rows.forEach((r,i)=>{const y=geometry.top+i*geometry.row-shift;if(y+geometry.row<geometry.top||y>geometry.bottom)return;
   hit?.({inbox:i,x:32,y:Math.max(y,geometry.top),w:1000,h:Math.min(y+geometry.row,geometry.bottom)-Math.max(y,geometry.top)});
   if(avatars)picture(r.image,42,y+26,geometry.avatar,geometry.avatar/2,r.crop);
   const name=fit(r.name,650,43,500);label(name,218,y+80,43,palette.title,500);
   label(fit(ScreenLocale.copy(r,'message',ScreenLocale.locale(state,'inbox')),708,36),218,y+134,36,palette.muted);
   label(r.date,949,y+80,31,palette.muted);
   if(unread&&r.unread){c.fillStyle=palette.unread;c.beginPath();c.arc(995,y+127,10,0,Math.PI*2);c.fill();}
  });c.restore();
  if(nav){rr(0,0,W,geometry.top,0,background);status(c);const ui=ScreenLocale.ui(state,'inbox');label(ui.title,42,155,59,palette.title,600);magnifier(985,134);
  label(ui.all,44,237,35,palette.title,600);label(ui.unread,250,237,35,palette.muted);rr(45,254,75,6,3,palette.title);}
  const max=Math.max(0,rows.length*geometry.row-(geometry.bottom-geometry.top));if(max){const h=(geometry.bottom-geometry.top)**2/(rows.length*geometry.row);rr(1061,geometry.top+shift/max*(geometry.bottom-geometry.top-h),6,h,3,'#66666b');}
  if(input)bottom();
 }
 return {draw};
}

 function draw(c,t,o,hit){const rows=state.inboxRows||[],metrics=layout(t,state,o);const shift=Number.isFinite(o.previewScroll)?Math.max(0,Math.min(metrics.overflow,o.previewScroll)):metrics.shift;
  if(state.inboxStyle==='co')return COStyle.drawInbox(c,{...o,unread:state.inboxUnread!==false},rows,shift,metrics.box,hit);
  if(state.inboxStyle==='ch')return CHStyle.drawInbox(c,{...o,unread:state.inboxUnread!==false},rows,shift,metrics.box,hit);
  renderer(c,rows).draw(t,{...o,background:/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011',duration:Number(state.duration)||6,manualOffset:shift,unread:state.inboxUnread!==false,hit});
 }
 return {defaults,normalize,imageOK,ensure,geometry,layout,draw,storyCount};
})();
if(typeof module!=='undefined')module.exports=InboxList;
