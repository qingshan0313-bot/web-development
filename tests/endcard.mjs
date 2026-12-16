import test from "node:test";
import assert from "node:assert/strict";
import {
  endTemplates,
  endcardSize,
  endScene,
  filterCast,
  castRows,
} from "../src/endcard-model.js";
test("End card timing is contiguous and resolves scene cuts at exact boundaries", () => {
  assert.deepEqual(
    endTemplates.map((t) => t.duration),
    [8, 7.5, 8.5, 9],
  );
  for (const t of endTemplates) {
    for (const s of t.scenes) assert.equal(endScene(t, s.start), s);
    assert.equal(endScene(t, t.duration).name, "收尾");
  }
});
test("Catalog intersects localized searches and filters; ignores non-image schemes", () => {
  const r = castRows([
    {
      id: 9,
      title: "Luna",
      cn: "露娜",
      gender: "女",
      region: "非日本",
      tags: ["都市"],
      url: "https://example.com/1.jpg",
    },
    { title: "invalid", url: "javascript:alert(1)" },
  ]);
  assert.equal(r.length, 1);
  for (const q of ["lUnA", "9", "露娜"])
    assert.deepEqual(filterCast(r, q, "非日本", "女", "都市"), r);
  assert.equal(filterCast(r, "", "日本").length, 0);
  assert.throws(() => castRows({}));
});

test("Endcard defaults to native full HD; quick mode is 720p", () => {
  assert.deepEqual(endcardSize(), {
    width: 1080,
    height: 1920,
    bitrate: 10000000,
  });
  assert.deepEqual(endcardSize("720"), {
    width: 720,
    height: 1280,
    bitrate: 6000000,
  });
});
