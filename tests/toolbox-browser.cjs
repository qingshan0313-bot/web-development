// Run with a local Frame server and Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkToolbox(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 860 },
    hasTouch: width < 800,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const search = page.locator("#search");
  const grid = page.locator("#tool-grid");
  const focused = (selector) => page.locator(selector).evaluate((el) => el === document.activeElement);
  await page.goto(process.env.FRAME_URL || "http://127.0.0.1:4173/");
  assert.ok(await page.locator("#auth-gate-dialog").isHidden());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.locator("[data-action=browse-tools]").click();
  await page.keyboard.press("/");
  assert.ok(await focused("#search"));
  await search.fill("取色 PNG");
  await page.locator("#filters [data-category=video]").click();
  await page.getByRole("button", { name: "查看全部匹配" }).click();
  assert.equal(await search.inputValue(), "取色 PNG");
  assert.deepEqual(await grid.locator("h3").allTextContents(), ["图片取色"]);
  await search.dispatchEvent("keydown", { isComposing: true, key: "Enter" });
  assert.ok(await search.isVisible());
  await search.press("ArrowDown");
  assert.ok(await focused("#tool-grid [data-open=palette]"));
  await page.keyboard.press("Escape");
  assert.ok(await focused("#search"));
  await search.press("Enter");
  assert.equal(new URL(page.url()).hash, "#palette");
  await page.locator("[data-action=home]").click();
  await page.reload();
  await page.locator("[data-recent-tool=palette]").waitFor();
  await page.locator("[data-action=clear-recent]").click();
  assert.ok(await page.locator("#recent-tools").isHidden());
  assert.equal(await page.evaluate(() => localStorage.getItem("frame-recent-tools")), null);

  await grid.locator("[data-favorite=timer]").click();
  await page.locator("#filters [data-category=favorites]").click();
  assert.deepEqual(await grid.locator("h3").allTextContents(), ["数字计时器"]);
  await grid.locator("[data-favorite=timer]").click();
  assert.ok(await focused("#empty-state button"));
  await page.locator("#empty-state button").click();
  assert.ok(await page.locator(".card-content p, #filters button").evaluateAll((items) =>
    items.every(el => el.scrollWidth <= el.clientWidth + 1)));
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1440, 320]) await checkToolbox(browser, width);
    console.log("PASS toolbox search, keyboard, recents, favorites and compact layout");
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
