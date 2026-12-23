const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [360,1440]){
   const page=await browser.newPage({viewport:{width,height:850}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(12000);
   await page.goto(new URL('/polybuzz-chat/index.html',process.env.FRAME_URL||'http://127.0.0.1:4173').href);
   await page.evaluate(()=>{
     const clips=['a','b'].map((id,i)=>({id,assetId:id,from:2,to:5,at:i*3,messages:[]}));
     state.sequence=clips;
     ProjectMedia.find=()=>({name:'Test.mp4'});
     BackgroundMedia.recognizeClips=async()=>clips.map(({id})=>({
       id,samples:Float32Array.from({length:48000},(_,i)=>i>=16000&&i<32000?Math.sin(i*.04):0),
       messages:[2,3,4].map(at=>({at,speechEnd:at+1,text:'Bonjour toi',type:'text'}))
     }));
     StoryEditor.recognizeDialog();
   });
   const dialog=page.locator('.recognition-dialog'),apply=dialog.locator('[data-start]');
   await apply.click();
   const get=s=>dialog.locator(s);
   await get('[data-voice]').selectOption('all');
   await get('.voice-batch summary').click();
   const first=get('[data-first-line]'),last=get('[data-last-line]');
   const roles=()=>get('[data-role]').evaluateAll(nodes=>nodes.map(n=>n.dataset.role));
   const user=get('[data-set-role=user]'),undo=get('[data-role-undo]');
   const clip=get('[data-review-clip]'),swap=get('[data-swap-clip]');
   assert.ok(await swap.isDisabled());
   await first.focus();
   await first.press('1');
   await last.focus();
   await last.press('6');
   assert.equal(await first.inputValue(),'1');
   assert.equal(await get('.voice-selected').count(),6);
   assert.match(await get('[data-range-count]').textContent(),/已选 6 句/);
   await get('[data-clear-range]').click();
   assert.ok(await user.isDisabled());
   await first.selectOption('4');
   await last.selectOption('2');
   assert.equal(await get('.voice-selected').count(),3);
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await user.click();
   assert.deepEqual(await roles(),['char','user','user','user','char','char']);
   await undo.click();
   assert.deepEqual(await roles(),Array(6).fill('char'));
   await get('[data-voice]').selectOption('male');
   await get('[data-pending]').click();
   await first.selectOption('1');
   await last.selectOption('3');
   assert.equal(await get('.voice-selected').count(),2);
   await user.click();
   assert.deepEqual(await roles(),['user','char','user','char','char','char']);
   await undo.click();
   await get('[data-voice]').selectOption('all');
   await first.selectOption('1');
   await last.selectOption('5');
   await clip.selectOption('2');
   assert.ok(await user.isDisabled());
   assert.match(await swap.textContent(),/片段 2 全部 3 句/);
   await swap.click();
   assert.deepEqual(await roles(),['char','char','char','user','user','user']);
   await undo.click();
   assert.deepEqual(await roles(),Array(6).fill('char'));
   await swap.click();
   await apply.click();
   await dialog.waitFor({state:'hidden'});
   const result=await page.evaluate(()=>state.sequence.map(c=>c.messages.map(m=>[m.role,m.at,m.speechEnd,m.text])));
   assert.deepEqual(result,['char','user'].map(role=>[2,3,4].map(t=>[role,t,t+1,'Bonjour toi'])));
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS keyboard range, batch roles, clip swap, scope reset and undo');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
