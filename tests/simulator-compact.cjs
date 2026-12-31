// Exercise the embedded editor in compact layouts, including dialogs launched
// from the far end of the scrolling parent and the standalone tablet toolbar.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const url = process.env.FRAME_URL || "http://127.0.0.1:4173/";
async function run(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height}, hasTouch:true, reducedMotion:"reduce",acceptDownloads:true});
  const errors=[];
  page.on("pageerror", e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const frame = page.frameLocator(".reference-chat-frame:not([inert])");
  const el = selector => frame.locator(selector);
  const jumps = page.locator(".simulator-jumps");
  const box = selector => el(selector).boundingBox();
  const expectVisible = async selector => {
    const rect = await box(selector);
    assert.ok(rect && rect.x>=-1 && rect.x+rect.width<=width+1 && rect.y>=53 && rect.y+rect.height<=height+1,selector+" "+width+" "+JSON.stringify(rect));
    return rect;
  };
  const settle = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  const jump = async name => {
    const item = jumps.getByRole("button",{name,exact:true});
    await item.click();
    await settle();
    assert.equal(await item.getAttribute("aria-current"),"location",name+" should be current at "+width);
  };
  try{
    await page.goto(url+"#chat-simulator");
    await el("#preview").waitFor();
    await settle();
    const undo = await expectVisible("#historyBack"), redo = await expectVisible("#historyForward");
    assert.ok(Math.abs(undo.y-redo.y)<2);
    const preview = await expectVisible("#preview");
    if(width<681)assert.ok(preview.height>250);
    for (const id of ["home","inbox","create","call","chat"]) {
      const trigger = 'button[data-module="'+id+'"]';
      await el(trigger).click();
      await settle();
      assert.equal(await el(trigger).getAttribute("aria-pressed"),"true");
      await expectVisible(trigger);
      const stage = await expectVisible("#preview");
      assert.ok(stage.height>180,id+" preview "+stage.height);
      assert.ok(await el("html").evaluate(root=>root.scrollWidth <= root.clientWidth+1));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await el("#projectMenu").click();
    await expectVisible("#saveProject");
    await page.keyboard.press("Escape");
    assert.ok(await el("#projectFiles").isHidden());
    await el("#projectMenu").click();
    await el("#historyList").click();
    await el("#projectHistory").waitFor();
    await settle();
    await expectVisible("#projectHistory");
    await page.keyboard.press("Escape");
    await el("#projectMenu").click();
    await el("#saveProject").click();
    await el("#downloadReady a").waitFor();
    await settle();
    await expectVisible("#downloadReady a");
    const [download] = await Promise.all([page.waitForEvent("download"), el("#downloadReady a").click()]);
    const project = JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.equal(project.module,"chat");
    await el('dialog[aria-labelledby="saveProjectTitle"] button').first().click();
    assert.ok(await el("#projectFiles").isHidden());
    await el("#topExport").click();
    await el("#exportDialog").waitFor();
    await settle();
    await expectVisible("#exportDialog");
    if (width === 390) {
      await el("#format").selectOption("png");
      const [image] = await Promise.all([page.waitForEvent("download"), el("#exportBtn").click()]);
      const bytes = await fs.readFile(await image.path());
      assert.equal(bytes.toString("ascii",1,4), "PNG");
      assert.equal(bytes.readUInt32BE(16),1080);
      assert.equal(bytes.readUInt32BE(20),1920);
      await el("#exportClose").click();
      await page.locator(".library-trigger").click();
      await page.locator("[data-shelf=outputs]").click();
      assert.match(await page.locator(".lib-row").innerText(),/\.png/i);
      await page.keyboard.press("Escape");
    } else await el("#exportClose").click();
    if (width<681) {
      await jump("时间轴");
      await jump("素材");
      await jump("属性");
    } else assert.ok(await jumps.isHidden());
    const heading = await box(".dialogue-list-heading");
    const firstRow = await el(".dialogue-row").first().boundingBox();
    assert.ok(firstRow.y>=heading.y+heading.height-1,"overlapping first row "+width);
    await el("[data-search-dialogue]").click();
    await el("#dialogueSearch[open]").waitFor();
    await settle();
    await expectVisible("#dialogueSearch");
    await page.keyboard.press("Escape");
    if (width<681) await jump("预览");
    await expectVisible("#projectName");
    await page.setViewportSize({width:1440,height:900});
    await settle();
    assert.ok(await el("#historyList").isVisible());
    assert.ok(await el("#projectMenu").isHidden());
    assert.ok(await jumps.isHidden());
    await page.setViewportSize({width,height});
    await settle();
    await expectVisible("#projectMenu");
    assert.deepEqual(errors,[]);
    console.log("PASS compact simulator",width,height,"preview",Math.round(preview.height));
  } catch(error) {
    console.error(width,errors);
    if(process.env.FRAME_ARTIFACTS)await page.screenshot({path:process.env.FRAME_ARTIFACTS+"/fail-"+width+".png"});
    throw error;
  } finally { await page.context().close(); }
}
(async()=>{
  const browser=process.env.FRAME_WEBKIT ? await webkit.launch() : await chromium.launch({channel:"chrome"});
  try { for(const [width,height] of [[390,844],[320,720],[768,1024],[834,1112]])await run(browser,width,height); }
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
