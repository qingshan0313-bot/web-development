import test from "node:test";
import assert from "node:assert/strict";
import { Script } from "node:vm";
import { buildPlayableTemplate, playableTemplates } from "../src/playable-templates.js";

for (const [mode, { fields, label }] of Object.entries(playableTemplates)) {
  test("Playable template exports standalone: " + mode, () => {
    assert.ok(label);
    const keys = fields.map(([key]) => key);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.includes("character") && keys.includes("resultA"));
    const c = Object.fromEntries(fields.map(([key,,value]) => [key,value]));
    const html = buildPlayableTemplate({ ...c, mode, character: "</script> & editor text", cta: "继续故事", replay: "重玩", android: "https://example.test/android" });
    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /name="viewport"/);
    assert.doesNotMatch(html, /<\/script> & editor text|src="https?:|live\.musetale/);
    assert.equal((html.match(/<script>/g) || []).length, 1);
    assert.doesNotThrow(() => new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]));
  });
}

test("Unknown template names cannot access inherited properties", () => {
  assert.throws(() => buildPlayableTemplate({ mode: "toString" }), /Unknown/);
});
