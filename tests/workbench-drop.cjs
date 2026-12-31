// Real browser events with generated media only. No AI, account or cloud writes.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const url=process.env.FRAME_URL||"http://127.0.0.1:4173/";
async function check(browser,width) {
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<720,reducedMotion:"reduce"});
  page.setDefaultTimeout(8500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if (!["GET","HEAD"].includes(r.method())) errors.push(r.method());});
  const el=selector=>page.locator(selector);
  const click=selector=>el(selector).click();
  const drop=async(selector,entries,highlight=true)=>{
    const result=await el(selector).evaluate(async (node,entries)=>{
      const transfer=new DataTransfer();
      for (const [name,type,contents] of entries) {
        let data=contents;
        if (type==="image/png") {
          const canvas=document.createElement("canvas");
          canvas.width=120;canvas.height=80;
          const ctx=canvas.getContext("2d");ctx.fillStyle=contents;ctx.fillRect(0,0,120,80);
          data=await new Promise(r=>canvas.toBlob(r));
        }
        transfer.items.add(new File([data],name,{type}));
      }
      function send(type) {
        const event=new Event(type,{bubbles:true,cancelable:true});
        Object.defineProperty(event,"dataTransfer",{value:transfer});
        node.dispatchEvent(event);
        return event.defaultPrevented;
      }
      const accepted=send("dragenter") && send("dragover");
      const active=!!document.querySelector(".file-target");
      const handled=send("drop");
      return {accepted,active,handled};
    },entries);
    assert.deepEqual(result,{accepted:true,active:highlight,handled:true});
    assert.equal(await el(".file-target").count(),0);
    assert.ok(await el(".lib-drop").isHidden());
  };
  try {
    await page.goto(url);
    const image=["蓝色.png","image/png","#1586fc"];
    const settings="[data-action=customize]";
    const save="#launch-settings [value=save]";
    await click("[data-favorite=palette]");
    await click(settings);
    await click("#show-intro");
    await click("#pinned-first");
    await click(save);
    await page.reload();
    await el(".tool-card").first().waitFor();
    assert.ok(await el(".launchpad").isHidden());
    assert.equal(await el(".card-open").first().getAttribute("data-open"),"palette");
    assert.ok(await el(settings).isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await click(settings);
    await click("#launch-default");
    await page.keyboard.press("Escape");
    assert.ok(await el(".launchpad").isHidden());
    await click(settings);
    assert.equal(await el("#pinned-first").isChecked(),true);
    await click("#launch-default");
    await click(save);
    assert.ok(await el(".launchpad").isVisible());
    assert.equal(await el(".card-open").first().getAttribute("data-open"),"compose");
    await click("[data-favorite=palette]");
    await drop("[data-open=subtitles] .card-art",[["新字幕.srt","text/plain","1\n00:00:00,000 --> 00:00:01,300\n蓝色山丘\n"]]);
    await page.waitForFunction(()=>[...document.querySelectorAll("#subtitle-list textarea,#subtitle-list input")].some(t=>t.value==="蓝色山丘"));
    await click("#undo");
    assert.ok(await page.evaluate(()=>![...document.querySelectorAll("#subtitle-list textarea,#subtitle-list input")].some(t=>t.value==="蓝色山丘")));
    await click("[data-action=home]");
    assert.ok(await el("[data-open=subtitles]").evaluate(e=>document.activeElement===e));
    await drop("[data-open=timer]",[image],false);
    await el("#file-library[open]").waitFor();
    assert.equal(await el(".lib-row").count(),2);
    assert.equal(new URL(page.url()).hash,"");
    await click("#lib-close");
    await drop("[data-open=mix] .card-content",[["选择位置.mp4","video/mp4","synthetic"]]);
    await el("#file-library[open]").waitFor();
    assert.match(await el("#lib-status").innerText(),/选择/);
    assert.equal(new URL(page.url()).hash,"");
    assert.equal(await el("#lib-target").inputValue(),"mix-hooks-files");
    assert.ok(await el("#lib-target option[value=mix-bodies-files]").count());
    await click("#lib-close");
    await click("button[data-view=list]");
    await drop("[data-open=covers]",[image,["另一张.png","image/png","#e3004e"]],false);
    await el("#file-library[open]").waitFor();
    assert.match(await el("#lib-count").innerText(),/已选 2 /);
    assert.equal(await el("#lib-target option[value=cover-file]").count(),0);
    await click("#lib-close");
    await click("[data-ratio='1x1']");
    await drop(".cover-demo",[image]);
    await el("#cv-source").filter({hasText:image[0]}).waitFor();
    assert.equal(await el("[data-cover-id='1x1']").getAttribute("aria-pressed"),"true");
    await click("[data-cover-id='16x9']");
    await click("[data-action=home]");
    await click(".make-cover");
    await el("#export:enabled").waitFor();
    assert.equal(await el("[data-cover-id='16x9']").getAttribute("aria-pressed"),"true");
    assert.equal(await el("#cv-source").innerText(),image[0]);
    await drop("#cv-canvas",[["画布换图.png","image/png","#fc3893"]]);
    await el("#cv-source").filter({hasText:"画布换图.png"}).waitFor();
    await click("#undo");
    await el("#cv-source").filter({hasText:image[0]}).waitFor();
    await page.setInputFiles("#cover-file",{name:"broken.mp4",mimeType:"video/mp4",buffer:Buffer.from("invalid")});
    await el("#export:enabled").waitFor();
    assert.equal(await el("#cv-source").innerText(),image[0]);
    const restored=await el("[data-cover-id='9x16'] canvas").evaluate(c=>
      [...c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data]);
    assert.deepEqual(restored,[21,134,252,255]);
    await click("[data-action=home]");
    await drop("[data-open=smart]",[image,["另一张.png","image/png","#e3004e"]]);
    await el("#smart-selection-count").filter({hasText:"2 / 2"}).waitFor();
    assert.deepEqual(errors,[]);
    console.log("PASS drop",width,"transfer, ambiguity, undo, invalid file, draft, batch");
  } finally {await page.context().close();}
}
(async()=>{
 const browser=process.env.FRAME_WEBKIT?await webkit.launch():await chromium.launch({channel:"chrome"});
 try {for (const width of [1440,390,320]) await check(browser,width);}
 finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
