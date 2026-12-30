import test from "node:test";
import assert from "node:assert/strict";
import { buildSmartNames, smartCsv } from "../src/smart-model.js";

test("reserve original numbers before assigning missing and duplicate numbers", () => {
  const assets = ["clip.mp4", "19.mp4", "16.mp4", "16.png", "01.mp4"].map((originalName,id) => ({originalName,id}));
  const opts = { template: "{sequence}", start: 1, useFileSequence: true, fillMissingSequences: true };
  assert.deepEqual(buildSmartNames(assets, opts).map(e => e.name), ["02.mp4", "19.mp4", "16.mp4", "03.png", "01.mp4"]);
  assert.match(smartCsv(assets, opts), /"clip.mp4","02.mp4"/);
  assert.equal(buildSmartNames(assets, {...opts, useFileSequence:false})[1].name, "02.mp4");
});
