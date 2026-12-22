const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [360,1440]){
      const page=await browser.newPage({viewport:{width,height:850}});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.setDefaultTimeout(5000);
      await page.goto(new URL('/polybuzz-chat/index.html',process.env.FRAME_URL||'http://127.0.0.1:4173').href);
      const original=await page.evaluate(()=>{
        const clips=['a','b'].map((id,index)=>({id,assetId:id,at:4*index,from:0,to:4,messages:[
          {at:0,speechEnd:1,role:'user',text:'Où es-tu ?'},
          {at:1,speechEnd:2,role:'char',text:'Été'},
          {at:2,speechEnd:4,role:'char',text:'deux phrases'}
        ]}));
        state.sequence=clips;
        ProjectMedia.find=()=>({name:'同名.mp4'});
        BackgroundMedia.recognizeClips=async()=>clips.map(({id})=>({
          id,samples:new Float32Array(64000),
          messages:[[0,.5],[.5,1],[2,3],[3,4]].map(([at,speechEnd])=>({at,speechEnd,text:'new'}))
        }));
        clips[0].messages[0].speechEnd=.5;
        StoryEditor.recognizeDialog();
        return structuredClone(clips[1].messages);
      });
      const dialog=page.locator('.recognition-dialog');
      const start=dialog.locator('[data-start]');
      await start.click();
      await dialog.locator('.voice-scope > summary').click();
      const boxes=dialog.locator('[data-apply-list] input');
      await boxes.nth(1).uncheck();
      assert.match(await dialog.locator('#sequenceAsrStatus').textContent(),/替换 3 条/);
      await boxes.first().uncheck();
      assert.ok(await start.isDisabled());
      await boxes.first().check();
      await dialog.locator('[data-compare] summary').click();
      await dialog.locator("[data-changes] p").first().waitFor();
      const changes=await dialog.locator('[data-changes]').innerText();
      for(const label of ['新增','覆盖 · 原','未覆盖','无法对应','Où es-tu ?'])assert.ok(changes.includes(label),label);
      assert.ok(!changes.includes('片段 2'));
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const download=page.waitForEvent('download');
      await dialog.locator('[data-backup]').click();
      const file=await download;
      const json=JSON.parse(await fs.readFile(await file.path(),'utf8'));
      assert.equal(json.clips.length,1);
      assert.equal(json.clips[0].id,'a');
      assert.deepEqual(json.clips[0].lines[0],{start:0,end:.5,role:'user',speakerId:null,text:'Où es-tu ?'});
      await start.click();
      await dialog.waitFor({state:'hidden'});
      const result=await page.evaluate(()=>state.sequence.map(c=>c.messages));
      assert.deepEqual(result[1],original);
      assert.equal(result[0].length,4);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS comparison, selection, JSON download and scoped application');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
