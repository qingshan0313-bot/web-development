import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const base = new URL("../src/polybuzz-chat/", import.meta.url);
const read = (path) => readFile(new URL(path, base), "utf8");

test("PolyBuzz module order and stage remain in a single studio", async () => {
  const html = await read("index.html");
  assert.deepEqual([...html.matchAll(/<button data-module="([^"]+)"/g)].map(m => m[1]),
    ["chat", "home", "inbox", "create", "call"]);
  assert.match(html, /class="studio-modules".+aria-label="制作模块"/);
  assert.equal((html.match(/id="preview"/g) || []).length, 1);
  assert.doesNotMatch(await read("app.js"), /Frame 工具箱仅包含聊天模拟/);
});

test("Every built-in double-column cover is bundled for preview and export", async () => {
  const context = vm.createContext({ structuredClone, HomeLocale: { presetText: () => ({}) } });
  vm.runInContext(await read("explore-feed-v037.js"), context);
  vm.runInContext(await read("female-explore-presets.js"), context);
  const paths = vm.runInContext(
    "[...new Set([...HomeExplore.cards(), ...FemaleExplorePresets.flatMap(p => p.project.cards)].map(c => c.image))]", context);
  assert.equal(paths.length, 24);
  for (const path of paths) {
    const bytes = await readFile(new URL(path, base));
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", path);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", path);
  }
});

test("Call timeline keeps the brand option independently of clips and audio", async () => {
  const model = await import("../src/polybuzz-chat/call-model.js").then(() => {
    const module = { exports: {} };
    return read("call-model.js").then(source => {
      vm.runInNewContext(source, { module, crypto });
      return module.exports;
    });
  });
  const shown = model.normalize();
  const hidden = model.normalize({ ...shown, showBrand: false });
  assert.equal(shown.showBrand, true);
  assert.equal(hidden.showBrand, false);
  assert.deepEqual(model.plan(hidden).segments.map(({ start, end }) => [start, end]),
    model.plan(shown).segments.map(({ start, end }) => [start, end]));
  assert.deepEqual(model.audio(hidden, 0, 30), model.audio(shown, 0, 30));
});
