// Validate live edits, media, switching tools and a real PNG export.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("playwright");
const base = process.env.FRAME_URL || "http://127.0.0.1:4173/";
async function run(browser,width) {
  const page = await browser.newPage({viewport:{width,height:844},hasTouch:width<720, reducedMotion:"reduce",acceptDownloads:true});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on("pageerror",e=>{console.error(e.message);errors.push(e.message)});
  await page.goto(base+"#endcard");
  const loc = selector => page.locator(selector);
  const ready = () => loc("#ec-still:not(:disabled)").waitFor();
  await ready();
  if (width<720) {
    const jump = loc(".editor-jumps button");
    await jump.last().click();
    assert.equal(await jump.last().getAttribute("aria-current"),"location");
  }
  const cards = await loc("#ec-cast img").count();
  assert.ok(cards>0);
  await loc("#ec-version").selectOption("1");
  await loc("#ec-name").fill("Frame 测试");
  await loc("#ec-brand").fill("Q Frame");
  await loc("#ec-tabs button").nth(2).click();
  await loc("#ec-l0").fill("Good to see you");
  await loc("#undo").click();
  assert.notEqual(await loc("#ec-l0").inputValue(),"Good to see you");
  await loc("#redo").click();
  assert.equal(await loc("#ec-l0").inputValue(),"Good to see you");
  await loc("#ec-tabs button").last().click();
  await loc("#ec-copy").fill("My note");
  const audio = Buffer.alloc(8044);
  audio.write("RIFF");audio.writeUInt32LE(audio.length-8,4);audio.write("WAVEfmt ",8);
  audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);audio.writeUInt32LE(8000,24);
  audio.writeUInt32LE(16000,28);audio.writeUInt16LE(2,32);audio.writeUInt16LE(16,34);audio.write("data",36);audio.writeUInt32LE(8000,40);
  await loc("#ec-audio").setInputFiles({name:"voice.wav",mimeType:"audio/wav",buffer:audio});
  await loc("#ec-arrangement summary").click();
  await loc("#ec-cta-add").click();
  assert.equal(await loc("#ec-shots input").count(),1);
  await loc("#undo").click();
  assert.equal(await loc("#ec-shots input").count(),0);
  await loc("#redo").click();
  await loc("[data-action=home]").click();
  await loc("[data-open=palette]").click();
  await loc("[data-action=home]").click();
  await loc("[data-launch=endcard]").click();
  await ready();
  assert.equal(await loc("#ec-cast img").count(),cards);
  assert.equal(await loc("#ec-version").inputValue(),"1");
  assert.equal(await loc("#ec-brand").inputValue(),"Q Frame");
  assert.equal(await loc("#ec-name").inputValue(),"Frame 测试");
  assert.equal(await loc("#ec-l0").inputValue(),"Good to see you");
  assert.equal(await loc("#ec-copy").inputValue(),"My note");
  assert.ok(await loc("#ec-copy").isVisible());
  assert.equal(await loc("#ec-sound").innerText(),"voice.wav");
  assert.equal(await loc("#ec-shots input").count(),1);
  const [image] = await Promise.all([page.waitForEvent("download"),loc("#ec-still").click()]);
  const bytes = await fs.readFile(await image.path());
  assert.equal(bytes.readUInt32BE(16),1080);
  assert.equal(bytes.readUInt32BE(20),1920);
  assert.ok(bytes.length>15000);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("PASS endcard session",width);
}
(async()=>{
  const browser = await chromium.launch({channel:"chrome"});
  try {for(const width of [1440,390]) await run(browser,width);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
