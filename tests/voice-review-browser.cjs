const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();
 p.on('pageerror',e=>console.log(e.message));
 const url=new URL('/polybuzz-chat/index.html',process.env.FRAME_URL||'http://127.0.0.1:4173').href;
 await p.goto(url);
 console.log(await p.evaluate(async()=>{
 const clip={id:'a',assetId:'a',from:0,to:3,messages:[]};
 const other={...clip,id:"b",assetId:"b",at:0};clip.at=3;
 state.sequence=[other,clip];
 ProjectMedia.active=()=>true; ProjectMedia.clip=id=>id==='a'?clip:other; ProjectMedia.find=id=>({name:id+'.mp4'});
 const result=[{id:'a',messages:[0,1,2].map(at=>({at,speechEnd:at+1,text:'hello'})),samples:Float32Array.from({length:48000},(_,i)=>Math.sin(2*Math.PI*(i<16000?0:i<32000?120:225)*i/16000))}];
 BackgroundMedia.recognizeClips=async()=>structuredClone(result);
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
 const fields=[...document.querySelectorAll('.recognition-review textarea')];
 const fill=(field,value)=>{field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));};
 const find=get('[data-find-line]'),replacement=get('[data-replacement]');
 get('details').open=true;
 fill(find,'hello');fill(replacement,'Été $&');
 get('[data-replace-lines]').click();
 check(fields[0].value==='Été $&'&&fields[1].value==='hello','replace visible only, literal dollars');
 get('[data-undo-lines]').click();
 check(fields[0].value==='hello','restore batch');
 fill(fields[0],' ');
 check(get('[data-start]').disabled,'reject empty');
 fill(fields[0],'Été hello');
 check(!get('[data-start]').disabled&&badge.dataset.role===initial,'edit without role change');
 get('[data-role]').click();
 check(get('[data-pending]').disabled&&document.querySelectorAll('.recognition-review li:not([hidden])').length===3,'correct');
 get('[data-prev-line]').click();
 check(fields[2].closest('li').classList.contains('voice-current'),'wrap previous');
 get('[data-next-line]').click();
 check(fields[0].closest('li').classList.contains('voice-current'),'wrap next');
 fill(replacement,'bonjour');
 get('[data-replace-lines]').click();
 check(fields[0].value==='Été bonjour'&&fields[2].value==='bonjour','replace all');
 get('[data-undo-lines]').click();
 check(fields[0].value==='Été hello'&&fields[2].value==='hello','undo preserves earlier edits');
 await new Promise(resolve=>{get('[data-close]').closest('dialog').addEventListener('close',()=>resolve(),{once:true});get('[data-close]').click();});
 check(clip.messages.length===0,"cancel preserves timeline");
 clip.messages=Array.from({length:198},()=>({type:'image',at:0}));
 StoryEditor.recognizeDialog();await get('[data-start]').onclick();
 check(get('[data-start]').disabled&&get('#sequenceAsrStatus').textContent.includes('200')&&clip.messages.length===198,'limit');
 await new Promise(resolve=>{get('[data-close]').closest('dialog').addEventListener('close',()=>resolve(),{once:true});get('[data-close]').click();});
 clip.messages=[];
 StoryEditor.recognizeDialog();
 await get('[data-start]').onclick();
 fill(get('textarea'),'Été corrigé');
 const role=get('[data-role]').dataset.role;
 await get('[data-start]').onclick();
 check(clip.messages[0].text==='Été corrigé'&&clip.messages[0].role===role&&clip.messages[0].at===0&&clip.messages[0].speechEnd===1,'apply preserves role and timing');
 return 'pass'
 }));
 const assert=require('node:assert/strict');
 for(const width of [360,1440]){
   await p.setViewportSize({width,height:850});
   await p.goto(url);
   await p.evaluate(()=>{
     const clips=['first','second'].map((id,i)=>({id,assetId:id,at:i*4,from:0,to:4,messages:[]}));
     state.sequence=clips;
     ProjectMedia.find=()=>({name:'素材'.repeat(50)+'.mp4'});
     BackgroundMedia.recognizeClips=async()=>clips.map(({id},i)=>({
       id,messages:[0,1,2,3].map(at=>({at,speechEnd:at+1,text:'原文'})),
       samples:Float32Array.from({length:64000},(_,j)=>i?Math.sin(2*Math.PI*120*j/16000):0)
     }));
     StoryEditor.recognizeDialog();
   });
   const dialog=p.locator('.recognition-dialog');
   await dialog.locator('[data-start]').click();
   const clip=dialog.locator('[data-review-clip]');
   assert.match(await clip.locator('option').nth(1).textContent(),/片段 1/);
   assert.match(await clip.locator('option').nth(2).textContent(),/片段 2/);
   await clip.selectOption('1');
   const visible=dialog.locator('li:visible');
   assert.equal(await visible.count(),4);
   await visible.first().locator('textarea').fill('保留改字');
   const evidence=visible.first().locator('.voice-evidence');
   await evidence.locator('summary').click();
   assert.match(await evidence.innerText(),/采样不足/);
   await clip.selectOption('2');
   await evidence.locator('summary').click();
   assert.match(await evidence.innerText(),/1[12]\d Hz/);
   await clip.selectOption('1');
   assert.equal(await visible.first().locator('textarea').inputValue(),'保留改字');
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await dialog.locator('[data-pending]').click();
   await visible.first().locator('[data-keep]').focus();
   for(let n=0;n<4;n++){
     await p.keyboard.press('Enter');
     assert.ok(await dialog.locator(n===3?'[data-review-count]':'[data-keep]:visible').first().evaluate(el=>el===document.activeElement));
   }
   await dialog.locator('[data-role-undo]').click();
   assert.equal(await visible.count(),1);
   await dialog.locator('[data-close]').click();
   assert.ok(await p.evaluate(()=>state.sequence.every(c=>!c.messages.length)));
 }
 console.log('PASS pitch, duplicate clips, keyboard review, undo and cancel');
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
