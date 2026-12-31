// A fresh browser context, generated images, no customer media or external services.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("playwright");
const base = process.env.FRAME_URL || "http://127.0.0.1:4173/";
async function run(browser,width) {
  const page = await browser.newPage({viewport:{width,height:width>720?900:812},hasTouch:width<720,reducedMotion:"reduce",acceptDownloads:true});
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(6500);
  const loc = selector => page.locator(selector);
  const click = selector => loc(selector).click();
  const mod = "Control";
  const files = "#file-library";
  const choose = async input => {
    await page.selectOption("#lib-target", input);
    await click("#lib-open");
  };
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent("download"),click(selector)]);
    return fs.readFile(await file.path());
  };
  const fit = async () => assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("dialog[open]")].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id)),[]);
  await page.goto(base);
  await fit();
  assert.equal(await loc("[data-launch]").count(),4);
  await click("[data-action=customize]");
  await loc("#launch-fields select").first().selectOption("endcard");
  assert.equal(await loc("#launch-fields select").nth(1).inputValue(),"chat-simulator");
  await loc("#launch-fields select").last().selectOption("palette");
  await click("#launch-settings [value=save]");
  await click("[data-view=list]:is(button)");
  await page.reload();
  assert.equal(await loc("#tool-grid").getAttribute("data-view"),"list");
  assert.equal(await loc("[data-launch]").first().getAttribute("data-launch"),"endcard");
  await click("[data-action=customize]");
  await click("#launch-default");
  await click("#launch-settings [value=save]");
  if (width>950) {
    await click("#home-navigation");
    assert.ok(await loc("#tool-navigation").isHidden());
    await click("#home-navigation");
  }
  await page.keyboard.press(mod+"+k");
  await loc("#quick-input").fill("字幕");
  await loc("#quick-input").dispatchEvent("keydown",{key:"Enter",isComposing:true});
  assert.ok(await loc("#quick-open").isVisible());
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  if (width>720) {
    await page.keyboard.press("?");
    assert.ok(await loc("#keyboard-help").isVisible());
    await page.keyboard.press("Escape");
  }
  const [picker] = await Promise.all([page.waitForEvent("filechooser"),click("[data-import]")]);
  const png = async color => Buffer.from(await page.evaluate(color=>{
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    canvas.height=56;canvas.width=80;ctx.fillStyle=color;ctx.fillRect(0,0,80,56);
    return canvas.toDataURL().split(",")[1];
  },color),"base64");
  const fileName = "同名 <img src=x>.png";
  const data = [await png("#ae136e"),await png("#12aad6")];
  await picker.setFiles([...data.map(buffer=>({name:fileName,mimeType:"image/png",buffer})),
    {name:"skip.html",mimeType:"text/html",buffer:Buffer.from("<b>not media</b>")}]);
  await loc(files).waitFor();
  await fit();
  assert.equal(await loc(".lib-row").count(),2);
  assert.equal(await loc(".lib-row img").count(),0);
  assert.match(await loc("#lib-status").innerText(),/跳过 1/);
  assert.equal(await loc("#lib-target [value=photo]").count(),0);
  await loc(".lib-row button").last().click();
  assert.deepEqual(await download("#lib-download"),data[1]);
  await click("#lib-remove");
  assert.equal(await loc(".lib-row").count(),1);
  await click("#lib-restore");
  assert.equal(await loc(".lib-row").count(),2);
  assert.deepEqual(await download("#lib-download"),data[1]);
  await choose("photo");
  await loc("label:has(#photo) .frame-window :is(canvas,img)").first().waitFor({state:"attached"});
  const initial = await loc("#caption").inputValue();
  await loc("#caption").fill("Frame 123");
  const bytes = await download("#export");
  assert.ok(bytes.length>500);
  assert.equal(bytes.readUInt32BE(16),1080);
  assert.equal(bytes.readUInt32BE(20),1280);
  await click(".library-trigger");
  await click("[data-shelf=outputs]");
  assert.equal(await loc(".lib-row").count(),1);
  assert.deepEqual(await download("#lib-download"),bytes);
  assert.equal(await loc(".lib-row").count(),1);
  await choose("palette-image");
  await loc("label:has(#palette-image) .frame-window :is(canvas,img)").first().waitFor({state:"attached"});
  await page.keyboard.press(mod+"+k");
  await loc("#quick-input").fill("相纸图");
  await page.keyboard.press("Enter");
  assert.equal(await loc("#caption").inputValue(),"Frame 123");
  await click("#undo");
  assert.equal(new URL(page.url()).hash,"#palette");
  await click("#undo");
  assert.equal(await loc("#caption").inputValue(),initial);
  await page.keyboard.press(mod+"+Shift+z");
  assert.equal(await loc("#caption").inputValue(),"Frame 123");
  await loc("#caption").fill("Next");
  assert.ok(await loc("#redo").isDisabled());
  await click("[data-action=home]");
  await page.evaluate(()=>{
    const d=new DataTransfer();
    d.items.add(new File(["1\n00:00:00,000 --> 00:00:01,100\nFrame 测试\n"], "id.srt",{type:"text/plain"}));
    for(const type of ["dragenter","dragover","drop"]) document.body.dispatchEvent(new DragEvent(type,{dataTransfer:d,bubbles:true,cancelable:true}));
  });
  await loc(files).waitFor();
  assert.equal(await loc(".lib-row").count(),4);
  assert.match(await loc("#lib-preview pre").innerText(),/Frame 测试/);
  await choose("srt-file");
  await page.waitForFunction(()=>document.querySelectorAll(".subtitle-row").length===1);
  assert.match(await loc("#subtitle-list").evaluate(el=>Array.from(el.querySelectorAll("input,textarea"),e=>e.value).join(" ")),/Frame 测试/);
  await click(".library-trigger");
  await loc("#lib-search").fill("同名");
  assert.equal(await loc(".lib-row").count(),2);
  await choose("mediaPicker");
  const frame = page.frameLocator(".reference-chat-frame");
  await frame.locator("#mediaPicker").waitFor({state:"attached"});
  await frame.locator("body").filter({hasText:"同名"}).waitFor();
  await frame.locator("#mediaPicker").dispatchEvent("keydown",{key:"k",ctrlKey:true,bubbles:true,cancelable:true});
  await loc("#quick-open").waitFor();
  await page.keyboard.press("Escape");
  await click("[data-action=home]");
  await page.reload();
  await click(width<720?".library-trigger":"#navigation [data-library=inputs]");
  assert.equal(await loc(".lib-row").count(),0);
  await click("[data-shelf=outputs]");
  assert.equal(await loc(".lib-row").count(),0);
  await fit();
  assert.deepEqual(errors,[]);
  await page.context().close();
  console.log("PASS Frame workbench", width);
}
(async()=>{
  const browser = await chromium.launch({channel:"chrome"});
  try {for (const width of [1440,390,320]) await run(browser,width);}
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
