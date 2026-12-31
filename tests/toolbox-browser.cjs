// Run with a local Frame server and Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkToolbox(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 860 },
    hasTouch: width < 800,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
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
  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.evaluate(() => localStorage.setItem("frame-recent-tools", JSON.stringify(["timer","palette"])));
  await page.locator("[data-remove-recent=timer]").click();
  assert.ok(await focused("[data-remove-recent=palette]"));
  assert.equal(await other.evaluate(() => localStorage.getItem("frame-recent-tools")), '["palette"]');
  await other.close();
  await page.locator("[data-action=clear-recent]").click();
  assert.ok(await page.locator("#recent-tools").isHidden());
  assert.equal(await page.evaluate(() => localStorage.getItem("frame-recent-tools")), null);

  const cards = grid.locator(".card-open");
  if (width > 800) {
    const count = await cards.count();
    const columns = [3, 4, 5, 6].find(n => count > n && count % n);
    await grid.evaluate((el,n) => el.style.gridTemplateColumns = "repeat("+n+", minmax(0,1fr))", columns);
    await cards.nth(count - count % columns - 1).press("ArrowDown");
    assert.ok(await cards.last().evaluate(el => document.activeElement === el));
    await grid.evaluate(el => el.style.removeProperty("grid-template-columns"));
  }
  await cards.first().press("End");
  assert.ok(await cards.last().evaluate(el => document.activeElement === el));
  await page.keyboard.press("Home");
  assert.ok(await cards.first().evaluate(el => document.activeElement === el));
  await grid.locator("[data-favorite=timer]").click();
  await page.locator(width > 950 ? "#nav-category-favorites" : "#filters [data-category=favorites]").click();
  assert.deepEqual(await grid.locator("h3").allTextContents(), ["数字计时器"]);
  await grid.locator("[data-favorite=timer]").click();
  assert.ok(await focused("#empty-state button"));
  await page.locator("#empty-state button").click();
  assert.ok(await page.locator(".card-content p, #filters button").evaluateAll((items) =>
    items.every(el => el.scrollWidth <= el.clientWidth + 1)));
  assert.deepEqual(errors, []);
  await context.close();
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
