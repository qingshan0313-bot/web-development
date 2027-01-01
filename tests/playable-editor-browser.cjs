// Browser checks for the H5 editor improvements.
// Run a local Frame dev server and provide Playwright on NODE_PATH if needed.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
  try {
    const base = process.env.FRAME_H5_EDITOR_URL || new URL("/#playable", process.env.FRAME_URL || "http://127.0.0.1:4186/").href;
    const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
    const page = await context.newPage();
    const exceptions = [];
    page.on("pageerror", (e) => exceptions.push(e.message));
    page.setDefaultTimeout(6500);
    await page.goto(base);
    const guest = page.getByRole("button", { name: "暂不登录" });
    if (await guest.isVisible()) await guest.click();
    await page.locator(".ad-preview-toolbar").waitFor();
    const frame = page.locator("#ad-preview");
    const play = page.frameLocator("#ad-preview");
    const state = page.locator(".ad-preview-state");
    assert.equal(await page.locator("#ad-mode option").count(), 14);
    assert.equal(await page.locator("#ad-mode optgroup").count(), 5);
    assert.equal(await page.locator("#ad-mode").inputValue(), "rin");
    assert.match(await page.locator("#ad-editor-mode-hint").textContent(), /假名/);

    const browse = page.getByRole("button", { name: "浏览模板" });
    await browse.click();
    const dialog = page.getByRole("dialog", { name: "试玩模板库" });
    const search = dialog.getByRole("searchbox");
    assert.ok(await search.evaluate((el) => el === document.activeElement));
    assert.equal(await dialog.locator(".ad-template-card").count(), 14);
    assert.equal(await dialog.locator('[aria-pressed="true"]').count(), 1);
    await search.fill("123無匹配");
    assert.match(await dialog.getByRole("status").textContent(), /没有匹配/);
    await search.fill("ＣＡＬＬ");
    assert.equal(await dialog.locator(".ad-template-card").count(), 1);
    await search.press("ArrowDown");
    const call = dialog.locator('[data-mode="incoming-call"]');
    assert.ok(await call.evaluate((el) => el === document.activeElement));
    await call.press("Enter");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await browse.evaluate((el) => el === document.activeElement));
    assert.equal(await page.locator("#ad-mode").inputValue(), "incoming-call");
    assert.match(await page.locator("#ad-editor-mode-hint").textContent(), /来电/);
    await play.getByRole("heading", { name: "雨夜的旅人" }).waitFor();
    await browse.click();
    await search.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await browse.evaluate((el) => el === document.activeElement));

    await page.selectOption("#ad-mode", "first-reply");
    const heading = page.locator("#ad-first-reply-character");
    const opening = page.locator("#ad-first-reply-opening");
    await play.getByRole("heading", { name: "深夜来信" }).waitFor();
    await heading.fill("新预览标题");
    await state.filter({ hasText: "尚未更新" }).waitFor();
    assert.equal(await play.getByRole("heading", { name: "深夜来信" }).count(), 1);
    await page.locator("#ad-run").click();
    await play.getByRole("heading", { name: "新预览标题" }).waitFor();
    await state.filter({ hasText: "预览已更新" }).waitFor();

    await page.getByLabel("输入后自动预览").check();
    let loads = 0;
    page.on("framenavigated", (f) => { if (f.parentFrame()) loads++; });
    await heading.fill("先预览这条");
    await heading.fill("最后一条");
    await play.getByRole("heading", { name: "最后一条" }).waitFor();
    assert.equal(loads, 1, "rapid text edits should redraw once");

    await opening.evaluate((el) => {
      el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      el.value = "输入法中间态";
      el.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
    });
    await page.waitForTimeout(620);
    assert.equal(await play.getByText("输入法中间态").count(), 0);
    await opening.evaluate((el) => {
      el.value = "输入法提交态";
      el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    });
    await play.getByText("输入法提交态").waitFor();

    await heading.fill("测试焦点保护");
    await play.getByRole("button").first().focus();
    await state.filter({ hasText: "避免打断试玩" }).waitFor();
    assert.equal(await play.getByRole("heading", { name: "最后一条" }).count(), 1);
    await page.locator("#ad-run").click();
    await play.getByRole("heading", { name: "测试焦点保护" }).waitFor();

    const fit = await frame.boundingBox();
    const large = page.getByRole("button", { name: "放大检查" });
    await large.click();
    assert.equal(await large.getAttribute("aria-pressed"), "true");
    assert.ok((await frame.boundingBox()).width > fit.width);
    await page.getByRole("button", { name: "适应屏幕" }).click();
    assert.equal((await frame.boundingBox()).width, fit.width);

    const budget = page.locator(".ad-preview-budget");
    await budget.waitFor();
    assert.match(await budget.textContent(), /距 5 MB 预算还有 [\d.]+ (?:KB|MB)/);
    await page.locator("#export").click();
    assert.equal(await page.locator("#ad-status").getAttribute("data-tone"), "warning");
    assert.match(await page.locator("#ad-status").textContent(), /链接/);

    await page.locator("#ad-first-reply-android").fill("https://example.test/install");
    const dl = page.waitForEvent("download");
    await page.locator("#export").click();
    assert.equal((await dl).suggestedFilename(), "测试焦点保护.html");
    assert.equal(await page.locator("#ad-status").getAttribute("data-tone"), "success");
    assert.equal(await page.locator("#export").getAttribute("aria-busy"), "false");

    await page.getByRole("button", { name: "跳到预览" }).click();
    assert.ok(await page.locator(".preview-panel .panel-heading").evaluate((el) => el === document.activeElement));
    await page.getByRole("button", { name: "返回设置" }).click();
    assert.ok(await page.locator(".settings-panel .panel-heading").evaluate((el) => el === document.activeElement));

    await browse.click();
    await search.fill("Chimi");
    assert.equal(await dialog.locator(".ad-template-card").count(), 5);
    await dialog.locator('[data-mode="chimi-05"]').click();
    const quiz = page.locator("#ad-chimi-05");
    await quiz.locator("summary").filter({hasText:"7 · 体型"}).click();
    await quiz.locator("#ad-chimi-05-q6").fill('A < B & "C"');
    await quiz.locator("[data-chimi-jump=q6]").click();
    await play.getByText('A < B & "C"', {exact:true}).waitFor();
    await quiz.locator('[data-chimi-reset="7"]').click();
    await play.getByText("choose body type").waitFor();
    await page.click("#ad-run");
    await play.getByText("how jealous is he?").waitFor();

    // The 320 px layout should contain both the interactive preview and gallery.
    await page.setViewportSize({ width: 320, height: 740 });
    await browse.click();
    const modalBox = await dialog.boundingBox();
    assert.ok(modalBox.x >= 0 && modalBox.x + modalBox.width <= 320);
    assert.equal(await dialog.locator(".ad-template-cards").evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
    await search.press("Escape");
    assert.ok((await frame.boundingBox()).width <= 320);
    assert.equal(await page.locator(".ad-preview-toolbar").evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);

    // Navigate away and return: teardown must not leave a duplicate toolbar/dialog.
    await page.goto(base.split("#")[0] + "#");
    await page.locator(".ad-preview-toolbar").waitFor({ state: "detached" });
    await page.goto(base);
    await page.locator(".ad-preview-toolbar").waitFor();
    assert.equal(await page.locator(".ad-preview-toolbar").count(), 1);
    assert.equal(await page.locator(".ad-template-dialog").count(), 1);
    assert.deepEqual(exceptions, []);
    console.log("PASS: real H5 editor / 1360 desktop / 320 mobile / export / teardown");
  } finally {
    await browser.close();
  }
})().catch((err) => { console.error(err); process.exitCode = 1; });
