const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const base = process.env.FRAME_URL || "http://127.0.0.1:4173/";
const photo = require("node:path").resolve(__dirname,"../src/polybuzz-chat/assets/noah-avatar.webp");
(async()=>{
 const browser = await chromium.launch({channel:"chrome"});
 try {
  const page = await browser.newPage({viewport:{width:1500,height:950}});
  page.setDefaultTimeout(3000);
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  await page.goto(base);
  if(await page.isVisible("#auth-guest-btn"))await page.click("#auth-guest-btn");
  for(const tool of ["compose","polaroid","palette","chat","playable","endcard","mix","smart","preflight","subtitles","rename"]){
   await page.evaluate(id=>location.hash=id,tool);
   await page.waitForTimeout(180);
   const slots=page.locator("#settings .frame-window");
   console.log(tool,await slots.count());
   assert.ok(await slots.count(),tool);
   const id={polaroid:"photo",palette:"palette-image",compose:"background",playable:"ad-story-logo"}[tool];
   if(id){
    if(tool==="playable") await page.selectOption("#ad-mode","story");
    await page.locator("#"+id).setInputFiles(photo);
    await page.locator("label:has(#"+id+") .frame-window :is(canvas,img)").first().waitFor({state:"attached"});
   }
  }
  await page.goto(new URL("polybuzz-chat/index.html",base).href);
  await page.getByText("聊天设置",{exact:true}).first().click();
  for(const [selector,ratio] of [["[data-upload=avatar]",1],["[data-upload=userAvatar]",1],["[data-upload=background]",9/16]]){
   const rect=await page.locator(selector).locator("..").boundingBox();
   assert.ok(Math.abs(rect.width/rect.height-ratio)<.02);
  }
  for(const width of [265,380,560]){
   const gallery=page.locator(".chat-gallery");
   await page.locator("#editor").evaluate((el,w)=>el.style.width=w+"px",width);
   assert.ok(await gallery.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"overflow at "+width);
  }
  await page.locator("#editor").evaluate(el=>el.style.removeProperty("width"));
  await page.locator("[data-clear=userAvatar]").click();
  assert.equal(await page.locator("[data-clear=userAvatar]").count(),0);
  await page.locator("[data-upload=userAvatar]").setInputFiles(photo);
  await page.locator("[data-compose=userAvatar]").click();
  await page.locator(".image-compose").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("[data-upload=background]").setInputFiles(photo);
  await page.locator(".portrait img").waitFor({state:"attached"});
  for(const mod of ["home","inbox","create","call"]){
   await page.locator("[data-module="+mod+"]").click();
   await page.waitForTimeout(200);
   const target={home:"[data-card-image]",inbox:"[data-inbox-image]",create:"[data-upload=avatar]",call:".call-options"}[mod];
   await page.locator(target).first().waitFor({state:"attached"});
   if(mod!=="call"){
    await page.locator(target).first().setInputFiles(photo);
    await page.waitForTimeout(250);
    const rect=await page.locator(target).first().locator("..").boundingBox();
    assert.ok(rect&&Math.abs(rect.width/rect.height-(mod==="home"?.75:1))<.02,mod);
   }
   console.log(mod,"ok");
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
