const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.FRAME_URL || 'http://127.0.0.1:4173/';
const viewport = {width:2560,height:1440};
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base);
    if(await page.isVisible('#auth-guest-btn'))await page.click('#auth-guest-btn');
    const open = async id => {
      await page.evaluate(id=>location.hash=id,id);
      await page.locator('#workspace[data-tool="'+id+'"]').waitFor();
    };
    const sizes = async () => page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    const settle = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
    const ids=await page.locator('#tool-grid [data-open]').evaluateAll(items=>items.map(item=>item.dataset.open));
    assert.ok(ids.length>=14);
    for(const id of ids.filter(id=>id!=='chat-simulator')){
      await open(id);
      await settle();
      assert.deepEqual(await sizes(),[2560,2560],id);
      assert.ok(await page.locator('section.settings-panel').isVisible(),id);
      await page.click('#editor-focus');
      assert.equal(await page.locator('section.settings-panel').isVisible(),false,id);
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('section.settings-panel').isVisible(),id);
      if(id==='polaroid'){
        const grip=page.locator('.editor-grip');
        const width=async()=>Math.round((await page.locator('section.settings-panel').boundingBox()).width);
        const start=await width();
        await grip.press('ArrowLeft');
        assert.equal(await width(),start-16);
        await page.reload();
        await grip.waitFor();
        assert.equal(await width(),start-16);
        await grip.dblclick();
        assert.equal(await width(),start);
      }
    }
    await open('chat-simulator');
    const frame=page.frameLocator('.reference-chat-frame');
    const box=selector=>frame.locator(selector).first().boundingBox();
    await frame.getByText('聊天设置',{exact:true}).click();
    const stage=await box('#preview');
    const properties=await box('#propertiesPanel');
    const timeline=await box('#timelinePane');
    assert.ok(properties.x>stage.x+stage.width && stage.y+stage.height<timeline.y);
    assert.ok(stage.height>700 && properties.height>1200);
    const edge=await box('.story-bubble .story-edge');
    assert.ok(edge.width>=24&&edge.height>=24);
    const y=await frame.locator('.chat-tile .file-drop').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
    assert.ok(Math.max(...y)-Math.min(...y)<4,'image alignment '+y);
    await frame.locator('#toggleResources').click();
    assert.equal(await box('#resourcesPane'),null);
    await frame.locator('#toggleTimeline').click();
    assert.ok((await box('#preview')).height>stage.height+300);
    await frame.locator('#focusStage').click();
    assert.equal(await box('#propertiesPanel'),null);
    await page.keyboard.press('Escape');
    assert.ok(await box('#propertiesPanel'));
    await frame.locator('#toggleResources').click();
    await frame.locator('#toggleTimeline').click();
    const split=frame.locator('#workspaceSplit');
    const initial=await box('#timelinePane');
    await split.press('ArrowUp');
    assert.ok((await box('#timelinePane')).height>initial.height);
    await split.dblclick();
    assert.ok(Math.abs((await box('#timelinePane')).height-initial.height)<2);
    await page.click('#editor-navigation');
    assert.ok(await page.isVisible('#tool-navigation'));
    await page.click('#editor-navigation');
    for(const [width,height] of [[2048,1152],[1920,1080],[1440,900],[1280,800],[2560,1440]]){
      await page.setViewportSize({width,height});
      await settle();
      assert.deepEqual(await sizes(),[width,width]);
      for(const s of ['#preview','#propertiesPanel','#timelinePane','#resourcesPane','#topExport']){
        const rect=await box(s);
        assert.ok(rect && rect.width>0 && rect.x>=0 && rect.x+rect.width<=width+1 && rect.y+rect.height<=height+1,s+' '+width+JSON.stringify(rect));
      }
    }
    for(const id of ['home','inbox','create','call','chat']){
      await frame.locator('[data-module="'+id+'"]').click();
      await settle();
      assert.ok((await box('#preview')).height>650,id);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',ids.length,'tools, five desktop sizes, five simulator modules');
  }finally{await browser.close()}
})();
