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
    await page.locator(".ms-replace").nth(3).click();
    await page.setInputFiles("#ms-replace", join(dir, "fr2.mp4"));
    await page.waitForSelector(".ms-changed");
    assert.equal(await page.locator(".ms-changed").count(), 1);
    assert.equal(await page.locator(".ms-done").count(), 2);
    assert.equal(await page.locator(".ms-changed [data-field=language]").inputValue(), "FR");
    await page.click("#undo");
    await page.waitForSelector(".ms-done");
    assert.equal(await page.locator(".ms-done").count(), 3);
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
        "-f", "lavfi", "-i", "anullsrc", "-t", "0.5", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", file]);
      return file;
    });
    browser = await chromium.launch({ channel: "chrome", downloadsPath: dir });
    for (const width of [1440, 360]) await verify(browser, dir, files.slice(0, 5), width);
  } finally {
    await browser?.close();
    rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
