// Synthetic local SRT/WebVTT fixtures, including a late read after editing.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const sample = "\uFEFFWEBVTT - EN\r\n\r\nSTYLE\r\n::cue { color: orange; }\r\n\r\nNOTE metadata\r\n\r\nclip-a\r\n00:00.015 --> 00:00.420 align:start\r\n<v Test><b>Tom &amp; Ana</b></v>\r\n\r\n00:00:01.111 --> 00:00:03.875\r\n&lt;3\r\n你好 🎥\r\n";
const expected = "WEBVTT\n\n00:00:00.015 --> 00:00:00.420\nTom &amp; Ana\n\n00:00:01.111 --> 00:00:03.875\n&lt;3\n你好 🎥\n";
const url = process.env.FRAME_URL || "http://127.0.0.1:4173/";
async function test(browser,width){
  const page=await browser.newPage({viewport:{width,height:830},hasTouch:width<=768,acceptDownloads:true,reducedMotion:"reduce"});
  page.setDefaultTimeout(7500);
  const el = selector => page.locator(selector);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const click = selector => el(selector).click();
  const read = async (contents, name="sample.vtt") =>
    page.setInputFiles("#srt-file",{name,mimeType:"text/vtt",buffer:Buffer.from(contents)});
  const download = async selector => {
    const [file]=await Promise.all([page.waitForEvent("download"),click(selector)]);
    return {name:file.suggestedFilename(),data:await readFile(await file.path())};
  };
  const track = () => el(".subtitle-row input,.subtitle-text").evaluateAll(nodes=>nodes.map(el=>el.value));
  await page.goto(url+"#subtitles");
  const old = await track();
  await read(sample);
  await el("#sub-import-note").waitFor();
  assert.ok((await el("#sub-import-note").innerText()).includes("纯文本"));
  assert.equal(await el("#sub-format").inputValue(),"vtt");
  const vtt = await track();
  assert.deepEqual(vtt,["00:00:00.015","00:00:00.420","Tom & Ana","00:00:01.111","00:00:03.875","<3\n你好 🎥"]);
  await click("#undo");
  assert.deepEqual(await track(),old);
  assert.equal(await el("#sub-format").inputValue(),"srt");
  await click("#redo");
  assert.deepEqual(await track(),vtt);
  assert.equal(await el("#sub-format").inputValue(),"vtt");
  assert.equal(await el(".subtitle-row.sub-fast").count(),1);
  await click("#sub-reading");
  assert.ok(await el(".subtitle-text").first().evaluate(e=>e===document.activeElement));
  const file = await download("#export");
  assert.equal(file.name,"Frame_字幕.vtt");
  assert.equal(file.data.toString("utf8"),expected);
  await el(".subtitle-tools summary").last().click();
  await el("#sub-translation").fill("DE\tES\nLos & neu\t¡Sí!\nEnde\t<Fin>");
  const zip = await download("#sub-zip");
  assert.equal(zip.name,"Frame_多语言字幕.zip");
  for(const text of ["Frame_字幕_DE.vtt","Frame_字幕_ES.vtt","WEBVTT\n\n00:00:00.015 --> 00:00:00.420\nLos &amp; neu","00:00:01.111 --> 00:00:03.875\n&lt;Fin&gt;"])
    assert.ok(zip.data.includes(Buffer.from(text)),text);
  assert.deepEqual(await track(),vtt);
  for(const [bad,message] of [["00:00.001 --> 00:01.100\nB","标头"],[Buffer.from([255,253,15]),"UTF-8"],[expected.replace("01.111","00.333"),"重叠"]]){
    await read(bad);
    await page.waitForFunction(s=>document.getElementById("toast").innerText.includes(s),message);
    assert.deepEqual(await track(),vtt);
    assert.equal(await el("#sub-format").inputValue(),"vtt");
  }
  await page.evaluate(()=>{
    const file = new File(["WEBVTT\n\n00:00.000 --> 00:01.000\nSlow file"], "later.vtt",{type:"text/vtt"});
    const input = document.querySelector("#srt-file"), transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    const original = input.files[0].arrayBuffer.bind(input.files[0]);
    input.files[0].arrayBuffer = () => new Promise(resolve=>{window.finishImport = () => resolve(original());});
    input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await el(".subtitle-text").first().fill("刚编辑的内容");
  await page.evaluate(()=>window.finishImport());
  await page.waitForTimeout(100);
  assert.equal(await el(".subtitle-text").first().inputValue(),"刚编辑的内容");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  await page.context().close();
  console.log("PASS WebVTT, undo/redo, plain text, export, ZIP, invalid and late imports at",width);
}
(async()=>{
  const browser = process.env.FRAME_WEBKIT ? await webkit.launch() : await chromium.launch({channel:"chrome"});
  try{for(const width of [1440,390,320]) await test(browser,width);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
