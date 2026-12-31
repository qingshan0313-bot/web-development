// Synthetic images and a two-colour local clip exercise actual downloaded bytes.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {readFileSync,mkdtempSync,mkdirSync,rmSync}=require("node:fs");
const {join}=require("node:path");
const {chromium,webkit}=require("playwright");
const url=process.env.FRAME_URL||"http://127.0.0.1:4173/";
const cmd=(name,args,input)=>execFileSync(name,args,{input,maxBuffer:32*1024*1024});

function inspect(data,w,h,rgb) {
  const shape=cmd("ffprobe",["-v","error","-show_entries","stream=width,height","-of","csv=p=0","pipe:0"],data).toString().trim();
  assert.equal(shape,w+","+h);
  const pixel=cmd("ffmpeg",["-v","error","-i","pipe:0","-vf","format=rgb24,crop=1:1:iw/2:ih/2","-f","rawvideo","-pix_fmt","rgb24","pipe:1"],data);
  assert.ok(rgb.every((channel,i)=>Math.abs(channel-pixel[i])<=10),String([...pixel])+" vs "+rgb);
}

async function run(browser,width,path,video) {
  const page=await browser.newPage({viewport:{width,height:width<800?804:900},hasTouch:width<800,acceptDownloads:true,reducedMotion:"reduce"});
  const errors=[], requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.method()!=="GET" && r.method()!=="HEAD")requests.push(r.method());});
  const el=s=>page.locator(s),click=s=>el(s).click();
  const ready=()=>el("#export:enabled").waitFor();
  const download=async()=>{
    const [item]=await Promise.all([page.waitForEvent("download"),click("#export")]);
    const file=join(path,item.suggestedFilename());
    await item.saveAs(file);
    return file;
  };
  const center=id=>el("[data-cover-id='"+id+"'] canvas").evaluate(c=>[...c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data]);
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  page.setDefaultTimeout(15000);
  try {
    await page.goto(url);
    assert.equal(await el(".tool-card").count(),16);
    assert.equal(await el(".card-art>svg").count(),16);
    await click("[data-ratio='4x5']");
    await el(".cover-demo").press("Home");
    assert.equal(await el(".cover-demo").getAttribute("aria-valuenow"),"0");
    await click(".make-cover");
    await ready();
    assert.equal(new URL(page.url()).hash,"#covers");
    assert.equal(await el("[data-cover-id='4x5']").getAttribute("aria-pressed"),"true");
    const start=await center("4x5");
    const framing=()=>el("#cv-canvas").getAttribute("aria-label");
    const initial=await framing();
    assert.match(initial,/4:5 .*17%/);
    await click("#cv-reset");
    assert.notDeepEqual(await center("4x5"),start);
    await click("#undo");
    assert.equal(await framing(),initial);
    // SVG gradients can be rasterized on CPU or GPU. Check the restored
    // crop exactly and allow for antialiasing of the thin contour lines.
    const restored=await center("4x5");
    assert.ok(restored.every((c,i)=>Math.abs(c-start[i])<=10));
    await click("#redo");
    await click("[data-action=home]");
    assert.ok(await el(".make-cover").evaluate(e=>e===document.activeElement));
    const asImage=async mode=>page.evaluate(async mode=>{
      const canvas=document.createElement("canvas");
      canvas.width=960;canvas.height=360;
      const ctx=canvas.getContext("2d");
      ["#ff0000","#00ff00","#0000ff"].forEach((color,i)=>{
        ctx.fillStyle=color;ctx.fillRect(i*320,0,320,360);
      });
      const transfer=new DataTransfer();
      transfer.items.add(new File([await new Promise(r=>canvas.toBlob(r))],mode+".png",{type:"image/png"}));
      const hero=document.querySelector(".cover-demo");
      const event=new Event(mode,{bubbles:true,cancelable:true});
      Object.defineProperty(event,mode==="paste"?"clipboardData":"dataTransfer",{value:transfer});
      hero.dispatchEvent(event);
      return event.defaultPrevented;
    },mode);
    assert.equal(await asImage("drop"),true);
    await el("#cv-source").filter({hasText:"drop.png"}).waitFor();
    await ready();
    await click("[data-cover-id='9x16']");
    assert.deepEqual(await center("1x1"),[0,255,0,255]);
    await click("#cv-link");
    const canvas=el("#cv-canvas");
    await canvas.scrollIntoViewIfNeeded();
    await settle();
    const box=await canvas.boundingBox();
    const y=box.y+box.height/2;
    await page.mouse.move(box.x+box.width*.5,y);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.96,y,{steps:6});
    await page.mouse.up();
    assert.deepEqual(await center("9x16"),[0,0,255,255]);
    assert.deepEqual(await center("1x1"),[0,255,0,255]);
    await click("#undo");
    assert.deepEqual(await center("9x16"),[0,255,0,255]);
    await click("#redo");
    assert.deepEqual(await center("9x16"),[0,0,255,255]);
    const archive=await download();
    assert.ok(archive.endsWith("drop_封面.zip"));
    for(const [w,h] of [[1080,1920],[1080,1350],[1080,1080],[1920,1080]]) {
      const file=cmd("unzip",["-p",archive,"drop_"+w+"x"+h+".png"]);
      inspect(file,w,h,h===1920?[0,0,255]:[0,255,0]);
    }
    await page.goBack();
    assert.equal(await asImage("paste"),true);
    await el("#cv-source").filter({hasText:"paste.png"}).waitFor();
    await ready();
    await page.setInputFiles("#cover-file",video);
    await el("#cv-video").waitFor();
    await ready();
    const change=async(selector,value)=>el(selector).evaluate((input,value)=>{
      input.value=value;
      input.dispatchEvent(new Event("input",{bubbles:true}));
      input.dispatchEvent(new Event("change",{bubbles:true}));
    },value);
    await el('#cv-strip[data-ready="true"]').waitFor();
    const [first,last]=await el("#cv-strip").evaluate(c=>{
      const pixel=part=>[...c.getContext("2d").getImageData(c.width*part,c.height/2,1,1).data];
      return [pixel(.12),pixel(.88)];
    });
    assert.ok(first[0]>239 && last[2]>239,[first,last]);
    assert.equal(await el("#cv-time").innerText(),"00:00.000");
    await el("#cv-seek").scrollIntoViewIfNeeded();
    await settle();
    const strip=await el("#cv-seek").boundingBox();
    const x=strip.x+strip.width*.8,posY=strip.y+strip.height/2;
    if (width<800) await page.touchscreen.tap(x,posY);
    else await page.mouse.click(x,posY);
    await ready();
    assert.ok((await center("9x16"))[2]>239);
    if (process.env.FRAME_ARTIFACTS) await page.screenshot({path:join(process.env.FRAME_ARTIFACTS,"cover-video-"+width+".png"),fullPage:true});
    await click("[data-cover-step='-0.1']");await ready();
    await el("#cv-seek").evaluate(input=>{
      for (const value of [0,1.222,1.333,.3,.1,1.95,0]) {
        input.value=value;
        input.dispatchEvent(new Event("input",{bubbles:true}));
      }
    });
    await ready();
    assert.ok((await center("9x16"))[0]>239);
    await change("#cv-seek","1.25");await ready();
    assert.equal(await el("#cv-time").innerText(),"00:01.250");
    // Decode matrix for untagged SD MP4 varies by browser. The JPG must
    // reproduce the colour that the user actually selected.
    const blue=(await center("9x16")).slice(0,3);
    assert.ok(blue[0]<20 && blue[1]<20 && blue[2]>239,blue);
    for(const id of ["4x5","1x1","16x9"])await click(".cv-size input[value='"+id+"']");
    await click("[data-cover-type='image/jpeg']");
    const jpg=await download();
    assert.ok(jpg.endsWith("test_1250ms_1080x1920.jpg"),jpg);
    inspect(readFileSync(jpg),1080,1920,blue);
    await change("#cv-seek","0.25");await ready();
    assert.ok((await center("9x16"))[0]>239);
    await click(".cv-size input[value='4x5']");
    await change("#cv-zoom","181");
    await click("#cv-send");
    await el("#smart-selection-count").filter({hasText:"2 / 2"}).waitFor();
    await page.goBack();
    await ready();
    assert.equal(await el("#cv-zoom").inputValue(),"181");
    assert.equal(await el("#cv-time").innerText(),"00:00.250");
    assert.ok((await center("4x5"))[0]>239);
    await click(".cv-size input[value='4x5']");
    await click("#cv-send");
    await el("#smart-selection-count").filter({hasText:"1 / 3"}).waitFor();
    await page.goBack();await ready();
    await click("#cv-example");await ready();
    await el("#cv-source").filter({hasText:"示例图"}).waitFor();
    await click("#undo");await ready();
    assert.equal(await el("#cv-source").innerText(),"test.mp4");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log("PASS covers",width,"demo, drop, paste, point/undo, 4 PNGs, video JPG, drafts, smart selection");
  } catch(error){
    console.error("covers",width,errors,requests,await page.title(),(await page.locator("#toast").textContent().catch(()=>"")).slice(0,120));
    if(process.env.FRAME_ARTIFACTS)await page.screenshot({path:join(process.env.FRAME_ARTIFACTS,"cover-fail-"+width+".png"),fullPage:true});
    throw error;
  } finally {await page.context().close();}
}
(async()=>{
 const base=join(__dirname,"..","local-media"); mkdirSync(base,{recursive:true});
 const path=mkdtempSync(join(base,"frame-cover-")); let browser;
 try{
  const video=join(path,"test.mp4");
  cmd("ffmpeg",["-v","error","-f","lavfi","-i","color=red:s=360x640:d=1:r=24","-f","lavfi","-i","color=blue:s=360x640:d=1:r=24",
    "-filter_complex","[0:v][1:v]concat=n=2:v=1:a=0","-an","-c:v","libx264","-movflags","+faststart",video]);
  browser=process.env.FRAME_WEBKIT?await webkit.launch():await chromium.launch({channel:"chrome"});
  for(const width of [1440,390,320])await run(browser,width,path,video);
 }finally{await browser?.close();rmSync(path,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
