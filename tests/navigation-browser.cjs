// Exercise the same-tab browser history. Searches and editor data stay in memory.
const {chromium, webkit} = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.FRAME_URL || "http://127.0.0.1:4173/";
async function test(browser,width) {
  const page = await browser.newPage({viewport:{width,height:width>950?820:733},hasTouch:width<=768,reducedMotion:"reduce"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(6500);
  const el = selector => page.locator(selector);
  const click = selector => el(selector).click();
  const home = () => el("#home").waitFor();
  const expectHome = async (query,selector) => {
    await home();
    assert.equal(new URL(page.url()).hash,"");
    assert.equal(await el("#search").inputValue(),query);
    assert.ok(await el(selector).evaluate(e => e===document.activeElement),selector+" should have focus");
  };
  await page.goto(url);
  const fold = width>720;
  if(fold){
    await click("#home-navigation");
    for(const [name,shelf] of [["library","inputs"],["exports","outputs"]]){
      await click("." + name + "-trigger");
      assert.equal(await el("[data-shelf="+shelf+"]").getAttribute("aria-pressed"),"true");
      await page.keyboard.press("Escape");
    }
    await click("#home-navigation");
  }
  await click("[data-action=help]:visible");
  await el("#help-dialog").waitFor();
  await page.keyboard.press("Escape");
  const controlsInView = async () => {
    const top = await el(".topbar").boundingBox();
    for (const selector of ["#search","#filters"]) {
      const box = await el(selector).boundingBox();
      assert.ok(box.y >= top.height && box.y + box.height < 720,selector + " lost at " + width + ": " + box.y);
    }
  };
  await click(".start-button");
  await el("#search").fill("视");
  await controlsInView();
  await el("#search").press("Escape");
  await controlsInView();
  for (const category of ["video","all"]) {
    await click("#filters [data-category=" + category + "]");
    await controlsInView();
  }
  await el("#search").fill("计时");
  await el("#search").press("Enter");
  await el("#timer-title").fill("草稿 · Draft");
  assert.ok(!await page.evaluate(()=>JSON.stringify(history.state).includes("计时")));
  await page.goBack();
  await expectHome("计时","[data-open=timer]");
  await page.goForward();
  await el("#timer-title").waitFor();
  assert.equal(await el("#timer-title").inputValue(),"草稿 · Draft");
  await click("[data-action=home]");
  await expectHome("计时","[data-open=timer]");
  await el("#search").fill("字幕");
  await click("[data-open=subtitles]");
  await el(".subtitle-text").first().fill("第一句");
  await page.goBack();
  await expectHome("字幕","[data-open=subtitles]");
  await page.goBack();
  await el("#timer-title").waitFor();
  assert.equal(await el("#timer-title").inputValue(),"草稿 · Draft");
  await page.goBack();
  await expectHome("计时","[data-open=timer]");
  for(let i=0;i<3;i++)await page.goForward();
  await el(".subtitle-text").first().waitFor();
  assert.equal(await el(".subtitle-text").first().inputValue(),"第一句");
  await click("[data-action=home]");
  await expectHome("字幕","[data-open=subtitles]");
  await el("#search").fill("");
  await click("button[data-view=list]");
  const target = "[data-open=palette]";
  await el(target).evaluate(e=>e.scrollIntoView({block:"center"}));
  const top = await el(target).evaluate(e=>e.getBoundingClientRect().top);
  assert.ok(await page.evaluate(()=>scrollY)>0);
  await click(target);
  await page.goBack();
  await expectHome("",target);
  const after = await el(target).evaluate(e=>e.getBoundingClientRect().top);
  assert.ok(Math.abs(after-top)<3, "tool moved from "+top+" to "+after+" after returning");
  await click("[data-launch=mix-sheet]");
  await el("#ms-empty").waitFor();
  assert.equal(await page.title(), "按表出片 — Frame");
  assert.equal(await el("#breadcrumb-current").innerText(), "按表出片");
  assert.ok(await el("#mix-preview").isHidden());
  if (width<=768) assert.ok(await el(".editor-jumps").getByText("出片清单").isVisible());
  await click("[data-ms=classic]");
  assert.equal(new URL(page.url()).hash,"#mix");
  assert.equal(await page.title(),"批量混剪 — Frame");
  assert.ok(await el("#mix-preview").isVisible());
  await click("[data-ms=sheet]");
  await click("#ms-empty [data-ms=add]");
  await el("#ms-rows [data-field=language]").fill("FR");
  await el("#ms-rows [data-field=language]").blur();
  await page.keyboard.press("Control+k");
  await el("#quick-input").fill("智能命名");
  await page.keyboard.press("Enter");
  await el("#smart-template").waitFor();
  await page.goBack();
  await el("#ms-rows [data-field=language]").waitFor();
  assert.equal(new URL(page.url()).hash,"#mix-sheet");
  assert.equal(await el("#ms-rows [data-field=language]").inputValue(),"FR");
  await page.goBack();
  await expectHome("","[data-launch=mix-sheet]");
  await page.goForward();
  await el("#ms-rows [data-field=language]").waitFor();
  assert.equal(await el("#ms-rows [data-field=language]").inputValue(),"FR");
  assert.deepEqual(errors,[]);
  await page.context().close();
  console.log("PASS navigation, focus, back, forward, drafts, sheet and scroll at",width);
}
(async()=>{
  const browser = process.env.FRAME_WEBKIT ? await webkit.launch() : await chromium.launch({channel:"chrome"});
  try {for(const w of [1440,768,390,320])await test(browser,w);}
  finally{await browser.close();}
})().catch(error=>{ console.error(error);process.exitCode=1; });
