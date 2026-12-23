const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://**',route=>route.abort());
    await page.goto(process.env.FRAME_URL||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#auth-guest-btn'))await page.click('#auth-guest-btn');
    await page.click('[data-open=choices]');
    const visible=page.locator('[data-choice-preset]:visible');
    await page.locator('[data-family=violet]').waitFor();
    const canvas=page.locator('#canvas');
    const snapshot=()=>canvas.evaluate(c=>c.toDataURL());
    const initial=await snapshot();
    await page.click('[data-choice-result]');
    assert.notEqual(await snapshot(),initial);
    await page.click('[data-choice-result]');
    assert.equal(await snapshot(),initial);
    for(const [family,count] of [['classic',9],['violet',6],['pink',6]]){
      await page.click('[data-family='+family+']');
      assert.equal(await visible.count(),count);
      for(const button of await visible.all()){
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true');
      }
    }
    const chip=page.locator('[data-choice-preset=blush]');
    const thumb=()=>chip.locator('canvas').evaluate(c=>c.toDataURL());
    const old=await thumb();
    await page.fill('#choice-option-0','Will you stay?');
    assert.notEqual(await thumb(),old);
    await chip.click();
    assert.equal(await page.inputValue('#choice-option-0'),'Will you stay?');
    await page.uncheck('#choice-type-follow');
    await page.click('[data-choice-preset=cupid]');
    assert.equal(await page.inputValue('#choice-alignment'),'center');
    await page.click('[data-action=undo]');
    assert.equal(await chip.getAttribute('aria-pressed'),'true');
    await page.check('#choice-type-follow');
    await page.click('[data-family=violet]');
    await page.click('[data-choice-preset=twilight]');
    await page.uncheck('#choice-ornaments');
    const bare=await snapshot();
    await page.check('#choice-ornaments');
    assert.notEqual(await snapshot(),bare);
    for(const width of [360,1280,2560]){
      await page.setViewportSize({width,height:1000});
      assert.ok(await page.locator('.choice-presets').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS 21 styles, state toggle, live text, typography, undo and responsive layout');
    if(process.env.CHOICE_MOV){
      await page.fill('#choice-question','What happens next?');
      await page.fill('#choice-option-1','Only if you stay, too.');
      await page.fill('#choice-option-2','I need a little time.');
      await page.click('#choice-tab-animation');
      for(const [key,value] of [['delay','0.65'],['hold','0.85']]){
        await page.locator('#choice-'+key).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},value);
      }
      const downloading=page.waitForEvent('download',{timeout:180000});
      await page.click('#export');
      await (await downloading).saveAs(process.env.CHOICE_MOV);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
