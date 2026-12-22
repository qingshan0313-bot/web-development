const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ permissions: ["clipboard-read", "clipboard-write"] });
    page.setDefaultTimeout(6000);
    await page.goto(process.env.FRAME_URL || "http://127.0.0.1:4173/");
    if (await page.isVisible("#auth-guest-btn")) await page.click("#auth-guest-btn");
    await page.click("[data-open=palette]");
    const upload = async (width, height, stripes) => {
      const url = await page.evaluate(([w,h,paint]) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (paint) {
          for (let x = 0; x < w; x++) {
            ctx.fillStyle = x % 2 ? "#ff0000" : "#0000ff";
            ctx.fillRect(x, 0, 1, h);
          }
        }
        return canvas.toDataURL();
      }, [width,height,stripes]);
      await page.setInputFiles("#palette-image", {
        name: "test.png", mimeType: "image/png", buffer: Buffer.from(url.split(",")[1], "base64"),
      });
      await page.waitForFunction(size => document.querySelector("#preview-info").textContent.startsWith(size), width+" × "+height);
    };
    await upload(100, 100, true);
    assert.deepEqual(await page.locator(".color-chip span").allTextContents(), ["#0000FF","#FF0000"]);
    await page.click("#copy-palette");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "#0000FF, #FF0000");
    const picked = await page.textContent("#picked-hex");
    await upload(50, 50, false);
    assert.ok(await page.isDisabled("#export"));
    assert.ok(await page.isDisabled("#copy-palette"));
    await page.click("#canvas");
    assert.equal(await page.textContent("#picked-hex"), picked);
    await upload(3000, 1, true);
    assert.equal(await page.locator("#canvas").evaluate(c => c.height), 1);
    assert.ok(await page.isEnabled("#export"));
    console.log("PASS stripes, clipboard, transparency, extreme aspect ratio and recovery");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
