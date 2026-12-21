const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();
 p.on('pageerror',e=>console.log(e.message));
 await p.goto((process.env.FRAME_URL||'http://127.0.0.1:4173')+'/polybuzz-chat/index.html');
 console.log(await p.evaluate(async()=>{
 const clip={id:'a',assetId:'a',from:0,to:3,messages:[]};
 ProjectMedia.active=()=>true; ProjectMedia.clip=()=>clip; ProjectMedia.find=()=>({name:'test'});
 StoryPlayback.plan=()=>({segments:[{kind:'clip',id:'a'}]});
 BackgroundMedia.recognizeClips=async()=>[{id:'a',messages:[0,1,2].map(at=>({at,speechEnd:at+1,text:'hello'})),samples:Float32Array.from({length:48000},(_,i)=>Math.sin(2*Math.PI*(i<16000?0:i<32000?120:225)*i/16000))}];
 StoryEditor.recognizeDialog();
 const get=s=>document.querySelector('.recognition-dialog '+s);
 await get('[data-start]').onclick();

 const check=(ok,label)=>{if(!ok)throw Error(label)};
 const play=get('li button');
 await play.onclick();check(play.textContent==='停止','start');
 await play.onclick();check(play.textContent.includes('▶'),'stop');
 get('[data-pending]').click();
 check(document.querySelectorAll('.recognition-review li:not([hidden])').length===1,'filter');
 get('[data-role]').click();
 check(get('[data-pending]').disabled&&document.querySelectorAll('.recognition-review li:not([hidden])').length===3,'correct');
 await new Promise(resolve=>{get('[data-close]').closest('dialog').addEventListener('close',()=>resolve(),{once:true});get('[data-close]').click();});
 clip.messages=Array.from({length:198},()=>({type:'image',at:0}));
 StoryEditor.recognizeDialog();await get('[data-start]').onclick();
 check(get('[data-start]').disabled&&get('#sequenceAsrStatus').textContent.includes('200')&&clip.messages.length===198,'limit');
 return 'pass'
 }));await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
