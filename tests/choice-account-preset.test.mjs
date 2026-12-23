import test from "node:test";
import assert from "node:assert/strict";
import { CHOICE_DEFAULTS, CHOICE_SIZES, CHOICE_PRESETS, choiceTypography, choiceHasAlpha, choicePreset } from "../src/choice-model.js";
import { normalizeAccountPreset } from "../src/account-preset-model.js";

test("Only a fresh choices project defaults to vertical HD and alpha MOV", () => {
  assert.deepEqual(CHOICE_SIZES[CHOICE_DEFAULTS.resolution], [1080, 1920]);
  assert.equal(CHOICE_DEFAULTS.format, "mov");
  assert.equal(choiceHasAlpha(CHOICE_DEFAULTS), true);
  const legacy = normalizeAccountPreset("choices", { project: {
    question:"旧预设", options:[{text:"第一项"},{text:"第二项"}], final:1,
    resolution:"portrait", format:"mp4", fps:25, alpha:false,
  }}).project;
  assert.deepEqual(CHOICE_SIZES[legacy.resolution], [720, 1280]);
  assert.deepEqual([legacy.format,legacy.fps,legacy.alpha,legacy.final], ["mp4",25,false,1]);
});

test("Account presets round-trip choice content, per-option colors, motion and export", () => {
  const project = {
    ...structuredClone(CHOICE_DEFAULTS),
    question: "你会选哪一句？", showQuestion: false, final: 2, first: 1,
    options: [{text:"在这里等你"},{text:"和我一起走",colors:{fill:"#ffffff",border:"#aabbcc",text:"#112233",active:"#123456",activeText:"#fedcba"}},{text:"打给我"}],
    mode:"cursor", movement:.28, ripple:false, hold:3,
    resolution:"square", fps:60, format:"webm", codec:"vp8", alpha:false, background:"#123456",
  };
  const once = normalizeAccountPreset("choices", {project});
  assert.deepEqual(once.project, project);
  assert.deepEqual(normalizeAccountPreset("choices", JSON.parse(JSON.stringify(once))), once);
  assert.deepEqual(Object.assign({},project,choicePreset("mint")).options, project.options);
  assert.equal(Object.assign({},project,choicePreset("mint")).format, project.format);
});

test("Themed bubbles retain typography and decoration settings across saves", () => {
  for (const [preset, style] of Object.entries(CHOICE_PRESETS)) {
    if (!style.family) continue;
    const project = { ...structuredClone(CHOICE_DEFAULTS), preset, ...choicePreset(preset),
      ...choiceTypography(preset), ornaments: false };
    const saved = normalizeAccountPreset("choices", { project }).project;
    for (const field of ["preset", "active", "ornaments", "font", "alignment", "letters", "options", "mode", "format"]) {
      assert.deepEqual(saved[field], project[field], preset + " " + field);
    }
  }
});
