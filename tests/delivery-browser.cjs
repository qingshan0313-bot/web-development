// Run with a local Frame server, Chrome, Playwright and FFmpeg. Only synthetic clips are used.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync, copyFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");
mkdirSync(join(__dirname, "..", "local-media"), { recursive: true });
const root = mkdtempSync(join(__dirname, "..", "local-media", "frame-check-"));
const url = process.env.FRAME_URL || "http://127.0.0.1:4173/";

function fixtures() {
  for (const [name, fps] of [["01", 24], ["03", 25]]) {
    execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", `testsrc2=size=1080x1920:rate=${fps}`,
      "-f", "lavfi", "-i", "anullsrc", "-t", "4.5", "-c:v", "libx264", "-preset", "veryfast",
      "-b:v", "5000k", "-c:a", "aac", "-movflags", "+faststart", join(root, name + ".mp4")]);
  }
  execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "color=c=black:size=360x640:rate=24",
    "-t", "1", "-c:v", "libx264", join(root, "02.mp4")]);
  copyFileSync(join(root, "01.mp4"), join(root, "04.mp4"));
  writeFileSync(join(root, "06.mp4"), "bad");
  return ["01", "02", "03", "04", "06"].map(n => join(root, n + ".mp4"));
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
  const location = join(root, file.suggestedFilename());
  await file.saveAs(location);
  console.log("Downloaded", file.suggestedFilename());
  return { name: file.suggestedFilename(), data: readFileSync(location) };
}

async function check(browser, width, files) {
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width, height: 880 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth + 1), `overflow: ${page.url()} at ${width}`);
  const rows = page.locator(".pf-card");
  const names = page.locator("[data-smart-custom-name]");
  const track = () => page.locator(".subtitle-row input").evaluateAll(nodes => nodes.map(el => el.value));
  await page.goto(url);
  assert.ok(await page.locator("#auth-gate-dialog").isHidden());
  await page.click("[data-open=preflight]");
  await page.fill("#pf-range", "1-6");
  await page.setInputFiles("#pf-files", files);
  await rows.first().waitFor();
  await fits();
  assert.equal(await rows.count(), 5);
  assert.match(await page.innerText("#pf-warning"), /漏号 1 个 · 5/);
  assert.match(await rows.nth(1).innerText(), /缺少音轨.*疑似黑帧/);
  assert.match(await rows.nth(3).innerText(), /内容相同/);
  assert.match(await rows.nth(4).innerText(), /解码|读取/);
  // VBR of this short synthetic clip varies by encoder version.
  await page.fill("#pf-tolerance", "50");
  assert.equal(await page.locator(".pf-tag:not(.review)").count(), 2);
  await rows.first().locator("[data-frame='1']").click();
  await page.waitForFunction(() => {
    const player = document.querySelector("#pf-picture video");
    return !player.seeking && player.readyState >= 2 && Math.abs(player.currentTime - 3) < 0.1;
  });
  await page.locator("#pf-right").press("ArrowRight");
  assert.equal(await page.locator("#pf-mask").evaluate(el => el.style.right), "16%");
  await page.uncheck("#pf-guides");
  assert.ok(await page.isHidden("#pf-mask"));
  await page.click("#pf-close");
  await page.waitForFunction(() => !document.querySelector("#pf-picture video").hasAttribute("src"));
  await rows.first().locator("[data-note]").fill("字幕被挡");
  await rows.first().locator("[data-note]").blur();
  assert.equal(await page.locator(".pf-tag:not(.review)").count(), 1);
  await page.click("[data-filter=issues]");
  await page.selectOption("#pf-issue","black");
  assert.equal(await rows.count(),1);
  await page.click("#pf-copy");
  const review = await page.inputValue("#pf-review-text");
  assert.match(review,/02.mp4.*疑似黑帧/);
  assert.doesNotMatch(review,/漏号|04.mp4|字幕被挡/);
  await page.keyboard.press("Escape");
  const blackCsv = (await download(page,"#pf-csv")).data.toString("utf8");
  assert.match(blackCsv,/02.mp4/);
  assert.doesNotMatch(blackCsv,/漏号|04.mp4|字幕被挡/);
  await page.selectOption("#pf-issue","");
  await page.click("#pf-copy");
  assert.match(await page.inputValue("#pf-review-text"),/字幕被挡/);
  await page.keyboard.press("Escape");
  const csv = (await download(page, "#pf-csv")).data.toString("utf8");
  assert.match(csv, /字幕被挡/);
  assert.match(csv, /"5","漏号"/);
  assert.ok(!csv.includes("03.mp4"));
  await page.click("#undo");
  assert.equal(await page.locator(".pf-tag:not(.review)").count(), 2);
  const [replacePicker] = await Promise.all([page.waitForEvent("filechooser"),rows.nth(1).locator("[data-recheck]").click()]);
  await replacePicker.setFiles(files[0]);
  await page.waitForSelector("#pf-progress",{state:"hidden"});
  assert.match(await rows.nth(1).innerText(),/内容相同/);
  assert.equal(await rows.count(),5);
  await page.click("#undo");
  assert.match(await rows.nth(1).innerText(),/疑似黑帧/);
  await page.click("#pf-clear");
  assert.equal(await rows.count(), 0);
  await page.click("#undo");
  assert.equal(await rows.count(), 5);
  await page.click("#pf-send");
  await names.first().waitFor();
  assert.equal(await names.count(), 2);
  assert.ok(await page.isChecked("#smart-original-sequence"));
  await page.fill("#smart-template", "{country}_{sequence}");
  await page.check("#smart-country-cycle-enable");
  assert.equal(await names.first().inputValue(), "DE_01.mp4");
  assert.equal(await names.last().inputValue(), "ES_03.mp4");
  await page.fill("#smart-range", "1");
  await page.click("[data-smart-action=range-except]");
  assert.equal(await page.locator("[data-smart-selected]:checked").count(), 1);
  assert.equal(await names.last().inputValue(), "ES_03.mp4");
  await fits();
  const renamed = (await download(page, "#smart-export-zip")).data;
  assert.ok(renamed.includes(Buffer.from("ES_03.mp4")));
  assert.ok(!renamed.includes(Buffer.from("DE_01.mp4")));
  assert.ok(renamed.includes(readFileSync(files[2])));
  await page.waitForSelector(".processing-overlay", { state: "detached" });
  await page.check("#smart-select-all");
  await page.evaluate(() => { location.hash = "preflight"; });
  await rows.first().waitFor();
  assert.equal(await rows.count(), 5);
  await rows.first().locator("[data-note]").fill("修改开头");
  await rows.first().locator("[data-note]").blur();
  await page.click("#pf-send");
  await names.first().waitFor();
  assert.equal(await names.count(), 2);
  assert.deepEqual(await page.locator("[data-smart-selected]").evaluateAll(nodes => nodes.map(n => n.checked)), [false, true]);
  await page.evaluate(() => { location.hash = "preflight"; });
  await rows.first().waitFor();
  await page.evaluate(() => {
    const input = document.querySelector("#pf-files");
    const transfer = new DataTransfer();
    transfer.items.add(new File(["bad"], "cancel.mp4"));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change"));
    document.querySelector("#pf-progress button").click();
  });
  assert.equal(await rows.count(), 5);
  await page.reload();
  await page.waitForSelector("#pf-range");
  assert.equal(await page.inputValue("#pf-tolerance"), "50");
  assert.equal(await page.inputValue("#pf-range"), "");
  assert.equal(await rows.count(), 0);
  await page.evaluate(() => { location.hash = "subtitles"; });
  await page.waitForSelector("#sub-shift");
  await page.setInputFiles("#srt-file", { name: "in.srt", mimeType: "application/x-subrip",
    buffer: Buffer.from("1\r\n00:00:00,000 --> 00:00:01,000\r\nA\r\n\r\n2\r\n00:00:01,500 --> 00:00:02,000\r\nB\r\n") });
  await page.waitForFunction(() => document.querySelectorAll(".subtitle-row").length === 2);
  await page.fill("#sub-first", "2");
  await page.fill("#sub-offset", "-500");
  await page.click("#sub-shift");
  const adjusted = await track();
  assert.equal(adjusted[2], "00:00:01.000");
  await page.click("#sub-shift");
  assert.deepEqual(await track(), adjusted);
  await page.locator(".subtitle-tools summary").last().click();
  await page.fill("#sub-translation", "Hallo\nTschüss");
  await page.fill("#sub-language", "DE");
  await page.click("#sub-replace");
  assert.deepEqual(await track(), adjusted);
  const srt = await download(page, "#export");
  assert.equal(srt.name, "Frame_字幕_DE.srt");
  assert.match(srt.data.toString(), /00:00:01,000 --> 00:00:01,500\nTschüss/);
  await page.fill("#sub-translation", "DE\tFR\tES\nHallo\tSalut\tHola\nJa\tOui\tSí");
  const zip = (await download(page, "#sub-zip")).data;
  for (const tag of ["DE", "FR", "ES"]) assert.ok(zip.includes(Buffer.from(`Frame_字幕_${tag}.srt`)));
  assert.ok(zip.includes(Buffer.from("00:00:01,000 --> 00:00:01,500\nSí")));
  assert.equal(await page.locator(".subtitle-text").last().inputValue(), "Tschüss");
  await page.locator(".subtitle-row input").nth(2).fill("0.2");
  assert.ok(await page.isVisible("#sub-issues"));
  await page.click("#undo");
  assert.deepEqual(await track(), adjusted);
  await fits();
  assert.deepEqual(errors, []);
  await page.close();
  console.log(`PASS delivery workflow at ${width}px`);
}

(async () => {
  let browser;
  try {
    const files = fixtures();
    browser = await chromium.launch({ channel: "chrome", downloadsPath: root });
    for (const width of [1370, 360]) await check(browser, width, files);
  } finally {
    await browser?.close();
    rmSync(root, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
