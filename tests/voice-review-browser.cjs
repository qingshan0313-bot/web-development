const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();
 p.on('pageerror',e=>console.log(e.message));
 await p.goto((process.env.FRAME_URL||'http://127.0.0.1:4173')+'/polybuzz-chat/index.html');
 console.log(await p.evaluate(async()=>{
 const clip={id:'a',assetId:'a',from:0,to:3,messages:[]};
 const other={...clip,id:'b',assetId:'b'};
 ProjectMedia.active=()=>true; ProjectMedia.clip=id=>id==='a'?clip:other; ProjectMedia.find=id=>({name:id+'.mp4'});
 StoryPlayback.plan=()=>({segments:[{kind:'clip',id:'b'},{kind:'clip',id:'a'}]});
 BackgroundMedia.recognizeClips=async()=>[{id:'a',messages:[0,1,2].map(at=>({at,speechEnd:at+1,text:'hello'})),samples:Float32Array.from({length:48000},(_,i)=>Math.sin(2*Math.PI*(i<16000?0:i<32000?120:225)*i/16000))}];
 StoryEditor.recognizeDialog();
 const get=s=>document.querySelector('.recognition-dialog '+s);
 await get('[data-start]').onclick();

 const check=(ok,label)=>{if(!ok)throw Error(label)};
 check(get('.voice-origin').textContent==='片段 2 · a.mp4','source clip');
 const undo=get('[data-role-undo]'),badge=get('[data-role]'),mode=get('[data-voice]');
 const initial=badge.dataset.role;
 get('[data-keep]').click();
 check(badge.dataset.role===initial&&badge.dataset.uncertain==='false'&&get('[data-keep]').hidden,'accept without flipping');
 get('[data-swap]').click();
 check(badge.dataset.role!==initial,'swap');
 mode.value='all';mode.onchange();
 undo.click();
 check(mode.value==='male'&&badge.dataset.role!==initial,'restore mode');
 undo.click();
 check(badge.dataset.role===initial&&badge.dataset.uncertain==='false','undo swap');
 undo.click();
 check(undo.disabled&&badge.dataset.uncertain==='true'&&!get('[data-keep]').hidden,'restore pending');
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
