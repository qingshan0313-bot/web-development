import assert from "node:assert/strict";
import test from "node:test";
import { buildSmartNames, normalizeSmartSettings, smartCsv } from "../src/smart-model.js";
import { normalizeAccountPreset } from "../src/account-preset-model.js";

const assets = Array.from({ length: 6 }, (_, index) => ({
  id: String(index + 1),
  originalName: `asset-${index + 1}.mp4`,
  fields: { country: "US" },
  manualFields: [],
}));
const settings = {
  date: "261210",
  template: "{country}_{sequence}",
  countryCycle: { enabled: true, codes: ["DE", "FR", "ES"] },
};
test("country cycles follow absolute output sequence", () => {
  assert.deepEqual(buildSmartNames(assets, settings).map(row => row.name),
    ["DE_01.mp4", "FR_02.mp4", "ES_03.mp4", "DE_04.mp4", "FR_05.mp4", "ES_06.mp4"]);
  assert.deepEqual(buildSmartNames(assets.slice(0, 3), { ...settings, start: 5 }).map(row => row.name),
    ["FR_05.mp4", "ES_06.mp4", "DE_07.mp4"]);
  assert.equal(buildSmartNames(assets.slice(0, 1), { ...settings, start: 0 })[0].name, "ES_00.mp4");
});
test("manual edits take precedence without shifting later slots; CSV matches", () => {
  const rows = assets.map((a, i) => i === 1 ? { ...a, fields: { country: "JP" }, manualFields: ["country"] } : a);
  const built = buildSmartNames(rows, settings);
  assert.deepEqual(built.slice(0, 3).map(a => a.country), ["DE", "JP", "ES"]);
  assert.match(smartCsv(rows, settings), /"asset-1.mp4","DE_01.mp4","DE"/);
  assert.match(smartCsv(rows, settings), /"asset-2.mp4","JP_02.mp4","JP"/);
  const turnedOff = { ...settings, countryCycle: { ...settings.countryCycle, enabled: false } };
  assert.equal(buildSmartNames(rows, turnedOff)[0].name, "US_01.mp4");
  assert.equal(buildSmartNames(rows, { template: "{country}_{sequence}" })[0].name, "US_01.mp4");
});
test("settings preserve custom order, repeated codes and the off state", () => {
  const countryCycle = { enabled: false, codes: ["FR", "FR", "Custom"] };
  assert.deepEqual(normalizeSmartSettings({ ...settings, countryCycle }).countryCycle, countryCycle);
  assert.throws(() => normalizeSmartSettings({ ...settings, countryCycle: { enabled: true, codes: [] } }), /选择一种语言/);
});
test("smart account preset preserves the language loop", () => {
  const preset = normalizeAccountPreset("smart", { settings });
  assert.deepEqual(preset.settings.countryCycle, settings.countryCycle);
});
