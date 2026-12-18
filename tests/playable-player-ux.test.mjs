import assert from "node:assert/strict";
import test from "node:test";
import { Script } from "node:vm";
import { buildPlayableTemplate, playableLocale, playableTemplates } from "../src/playable-templates.js";

test("player chrome follows locale explicitly or infers from the opening only", () => {
  for (const [opening, expected] of [
    ["晚安，睡了吗？", "zh-CN"], ["こんばんは、眠れない？", "ja-JP"], ["아직 깨어 있어?", "ko-KR"],
    ["Are you still awake?", "en"], ["", "zh-CN"],
  ]) assert.equal(playableLocale({ opening }), expected);
  assert.equal(playableLocale({ opening: "中", locale: "EN-GB" }), "en");
  assert.equal(playableLocale({ opening: "The clue.", locale: "JA" }), "ja-JP");
  assert.equal(playableLocale({ opening: "The clue.", locale: "__proto__" }), "en");
});

test("export says what language the shell uses and keeps the authored text literal", () => {
  const opening = '今夜はどう？ </script> <img src="bad">';
  const html = buildPlayableTemplate({ mode: "first-reply", opening, locale: "ko", cta: "My CTA" });
  assert.match(html, /<html lang="ko-KR">/);
  assert.match(html, /미리보기에서는 이동하지 않아요/);
  assert.match(html, /My CTA/);
  assert.doesNotMatch(html, /<img src="bad">/);
  assert.equal((html.match(/<script>/g) || []).length, 1);
  assert.doesNotThrow(() => new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]));
});

test("every template retains standalone output with responsive and reduced-motion chrome", () => {
  for (const mode of Object.keys(playableTemplates)) {
    const html = buildPlayableTemplate({ mode });
    assert.match(html, /prefers-reduced-motion:no-preference/);
    assert.match(html, /safe-area-inset-top/);
    assert.match(html, /safe-area-inset-left/);
    assert.match(html, /min-height:100vh;min-height:100dvh/);
    assert.match(html, /role="status"/);
    assert.match(html, /aria-labelledby="scene-title"/);
    assert.match(html, /button:focus-visible/);
    assert.match(html, /@media \(orientation:landscape\)/);
  }
});
