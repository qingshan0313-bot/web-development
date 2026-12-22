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
       id,samples:Float32Array.from({length:48000},(_,i)=>Math.sin(i*.04)),
       messages:[2,3,4].map(at=>({at,speechEnd:at+1,text:'Bonjour toi',type:'text'}))
     }));
     StoryEditor.recognizeDialog();
   });
   const dialog=page.locator('.recognition-dialog'),apply=dialog.locator('[data-start]');
   await apply.click();
   const rows=dialog.locator('li:visible'),first=rows.first(),text=first.locator('textarea');
   const cut=first.locator('[data-cut]'),join=first.locator('[data-join]');
   const click=async selector=>first.locator(selector).click();
   await click('.voice-timing summary');
   await text.focus();
   await text.press('Home');
   await cut.click();
   assert.match(await first.locator('[role=alert]').innerText(),/字符/);
   await text.evaluate(el=>el.setSelectionRange(7,7));
   await first.locator('[data-offset]').fill('0.4');
   await click('[data-audition]');
   await cut.click();
   assert.equal(await rows.count(),4);
   assert.equal(await text.inputValue(),'Bonjour');
   assert.equal(await rows.nth(1).locator('textarea').inputValue(),' toi');
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await text.fill('Salut');
   page.once('dialog',d=>d.dismiss());
   await dialog.locator('[data-undo-cut]').click();
   assert.equal(await text.inputValue(),'Salut');
   await text.fill('Bonjour');
   await rows.nth(1).locator('[data-role]').click();
   await join.click();
   assert.match(await first.locator('[role=alert]').innerText(),/身份不同/);
   await rows.nth(1).locator('[data-role]').click();
   await join.click();
   assert.equal(await rows.count(),3);
   assert.equal(await text.inputValue(),'Bonjour toi');
   await dialog.locator('[data-undo-cut]').click();
   assert.equal(await rows.count(),4);
   for(let i=0;i<4;i++)await click('[data-move="-100"]');
   assert.match(await first.locator('[role=alert]').innerText(),/时长不足/);
   await click('[data-move="100"]');
   await rows.last().locator('.voice-timing summary').click();
   await rows.last().locator('[data-join]').click();
   assert.match(await rows.last().locator('[role=alert]').innerText(),/跨片/);
   await apply.click();
   await dialog.waitFor({state:'hidden'});
   const times=await page.evaluate(()=>state.sequence.map(c=>c.messages.map(m=>[m.at,m.speechEnd])));
   assert.deepEqual(times,[[[2,2.2],[2.2,3],[3,4],[4,5]],[[2,3],[3,4],[4,5]]]);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS split audition, merge, role guard, undo, clipping and boundary edits');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
