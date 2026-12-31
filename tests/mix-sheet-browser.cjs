// FRAME_URL=http://127.0.0.1:4173/ node tests/mix-sheet-browser.cjs
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

async function verify(browser, dir, media, width) {
  const page = await browser.newPage({ viewport: { width, height: 860 }, acceptDownloads: true });
  page.setDefaultTimeout(14000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const base = process.env.FRAME_URL || "http://127.0.0.1:4173/";
  await page.goto(base + "#mix-sheet");
  await page.locator("#mix-pool-files").setInputFiles(media);
  await page.waitForSelector("#mix-pool-list article");
  await page.click("[data-ms=paste]");
  const lines = ["序号\t语言\t片头\t正片\t尾版", "01\tDE\tintro.mp4\tbody.mp4\tde.mp4",
    "02\tFR\tintro.mp4\tbody.mp4\tfr.mp4", "03\tES\tintro.mp4\tbody.mp4\tes.mp4"];
  await page.fill("#ms-text", lines.join("\n").replace("fr.mp4", "missing.mp4"));
  await page.click("[data-ms=apply]");
  assert.match(await page.innerText(".ms-error"), /第 2 条.*missing.mp4/);
  assert.equal(await page.locator(".ms-ready").count(), 2);
  await page.locator('[data-line="1"] [data-field=tail]').fill("fr.mp4");
  await page.locator('[data-line="1"] [data-field=tail]').blur();
  assert.equal(await page.locator(".ms-ready").count(), 3);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.locator("[data-ms=preview]").first().click();
  await page.waitForSelector("#mix-play:enabled");
  await page.click('[data-mix-segment="2"]');
  await page.waitForFunction(() => document.querySelector("#mix-preview-stage").textContent === "尾版");
  if (width >= 1000) {
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 90000 }), page.click("[data-ms=render]")]);
    const name = join(dir, "batch.zip");
    await download.saveAs(name);
    const zip = readFileSync(name);
    for (const file of ["DE_01.mp4", "FR_02.mp4", "ES_03.mp4"])
      assert.ok(zip.includes(Buffer.from(file)));
    assert.equal(await page.locator(".ms-done").count(), 3);
    // Inspect the actual media payload in the ZIP, including audio and each tail color.
    const chapters = new Map([["DE_01.mp4", [255,255,0]],["FR_02.mp4",[0,128,0]],["ES_03.mp4",[128,0,128]]]);
    for (const [filename,tail] of chapters) {
      const bytes = execFileSync("unzip",["-p",name,"*"+filename],{maxBuffer:20*1024*1024});
      const probe = JSON.parse(execFileSync("ffprobe",["-v","error","-show_streams","-print_format","json","pipe:0"],{input:bytes}));
      const video = probe.streams.find(row => row.codec_type==="video");
      assert.ok(video && video.width/video.height===9/16);
      assert.ok(probe.streams.some(row=>row.codec_type==="audio"));
      assert.ok(Math.abs(Number(video.duration)-1.5)<0.18);
      const waveform = execFileSync("ffmpeg",["-v","error","-i","pipe:0","-map","0:a:0","-ar","8000","-ac","1","-f","s16le","pipe:1"],{input:bytes});
      const expected = [300,420,540+[...chapters.keys()].indexOf(filename)*120];
      for (let i=0;i<expected.length;i++) {
        let crossings=0;
        for (let sample=i*4000+1200;sample<i*4000+2800;sample++) {
          if (waveform.readInt16LE(sample*2)<=0 && waveform.readInt16LE(sample*2+2)>0) crossings++;
        }
        assert.ok(Math.abs(crossings*5-expected[i])<12,filename+" audio "+i+" at "+crossings*5);
      }
      const native = await page.evaluate(async data => {
        const video = document.createElement("video");
        video.muted = true;
        video.src = "data:video/mp4;base64,"+data;
        await new Promise((ok,fail)=>{video.onloadeddata=ok;video.onerror=fail;});
        const ctx=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
        const pixels=[];
        for (const time of [.25,.75,1.25]) {
          video.currentTime=time;
          await new Promise(ok=>{video.onseeked=ok;});
          ctx.drawImage(video,0,0,4,4);
          pixels.push([...ctx.getImageData(1,1,1,1).data].slice(0,3));
        }
        return pixels;
      },bytes.toString("base64"));
      console.log(filename,"preview RGB",JSON.stringify(native),"audio Hz",expected.join(","));
      // Chromium's CanvasSource emits BT.709 in the MP4 nclx box. Older
      // FFmpeg decoders fall back to 601 if the H.264 VUI omits its matrix.
      for (const [time,color] of [[0.25,[255,0,0]],[0.75,[0,0,255]],[1.25,tail]]) {
        assert.ok(color.every((value,i)=>Math.abs(native[(time-.25)*2][i]-value)<15),filename+" Chrome at "+time);
        const pixel = execFileSync("ffmpeg",["-v","error","-i","pipe:0","-ss",String(time),"-frames:v","1","-vf","crop=4:4,scale=in_color_matrix=bt709","-f","rawvideo","-pix_fmt","rgb24","pipe:1"],{input:bytes});
        assert.ok(color.every((value,i)=>Math.abs(pixel[i]-value)<15),filename+" at "+time+" RGB "+[...pixel.subarray(0,3)]);
      }
    }
    await page.locator(".ms-replace").nth(3).click();
    await page.setInputFiles("#ms-replace", join(dir, "fr2.mp4"));
    await page.waitForSelector(".ms-changed");
    assert.equal(await page.locator(".ms-changed").count(), 1);
    assert.equal(await page.locator(".ms-done").count(), 2);
    assert.equal(await page.locator(".ms-changed [data-field=language]").inputValue(), "FR");
    assert.match(await page.locator("[data-ms=check]").innerText(), /2/);
    await page.click("[data-ms=check]");
    await page.waitForSelector(".pf-card");
    assert.equal(await page.locator(".pf-card").count(), 2);
    assert.doesNotMatch(await page.locator("#pf-list").innerText(),/FR_02/);
    await page.click("#undo");
    await page.waitForSelector("#pf-add");
    await page.click("#undo");
    await page.waitForSelector(".ms-done");
    assert.equal(await page.locator(".ms-done").count(), 3);
    for (const n of [1,2]) {
      await page.click("[data-ms=check]");
      await page.waitForSelector(".pf-card");
      await page.waitForSelector("#pf-progress",{state:"hidden"});
      assert.equal(await page.locator(".pf-card").count(),3);
      assert.match(await page.locator("#pf-list").innerText(),/FR_02/);
      await page.evaluate(()=>location.hash="mix-sheet");
      await page.waitForSelector(".ms-done");
    }
  }
  await page.click("[data-ms=classic]");
  assert.ok(await page.isVisible("#mix-mode"));
  await page.click("[data-ms=sheet]");
  assert.equal(await page.locator("[data-line]").count(), 3);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS sheet", width);
}

(async () => {
  const base = join(__dirname, "..", "local-media");
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, "frame-sheet-test-"));
  let browser;
  try {
    const files = ["intro", "body", "de", "fr", "es", "fr2"].map((key, index) => {
      const file = join(dir, key + ".mp4");
      const color = ["red", "blue", "yellow", "green", "purple", "white"][index];
      execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `color=c=${color}:size=180x320:rate=24:duration=0.5`,
        "-f", "lavfi", "-i", `sine=frequency=${300+index*120}:duration=0.5`, "-t", "0.5", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", file]);
      return file;
    });
    browser = await chromium.launch({ channel: "chrome", downloadsPath: dir });
    for (const width of [1440, 360]) await verify(browser, dir, files.slice(0, 5), width);
  } finally {
    await browser?.close();
    rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
