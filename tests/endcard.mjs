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
    [13, 11, 12, 14, 16],
  );
  for (const t of endTemplates) {
    for (const s of t.scenes) assert.equal(endScene(t, s.start), s);
    const ending = endScene(t,t.duration);
    assert.equal(ending.name, t.duration===16 ? "拨出电话" : "收尾");
    if (ending.name==="收尾") assert.equal(ending.length, 3, "CTA needs three readable seconds");
    assert.ok(t.scenes.find(s => ["自由聊天","主动发消息"].includes(s.name)).length >= 3);
    assert.equal(t.scenes.reduce((sum, s) => sum + s.length, 0), t.duration);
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

import { paintEnd } from "../src/endcard-paint.js";
test("All simulated template scenes delegate to the selected player in scene-local time", () => {
  const names = new Map([["双列选角","home"],["双屏滑动","collage"],["会话列表","inbox"],["自由聊天","chat"],["滑动双列","home-follow"],["主动发消息","chat-send"],["拨出电话","call-out"],["语音通话","call"],["角色创建","create"]]);
  const canvas = {width:1080,height:1920};
  for (const template of endTemplates) {
    for (const {name,start,length} of template.scenes) {
      if (!names.has(name)) continue;
      const project = {template, ui:{home:"ch",chat:"ct"}, simulator:{paint:(...args)=>args}};
      assert.deepEqual(paintEnd(canvas,project,start+length/2),
        [canvas,project,names.get(name),length/2,length]);
    }
  }
});

test("Imported cards retain descriptions, tags and interaction counts for the simulator", () => {
  const [row] = castRows([{title:"A",description:"Intro",interactions:"1.5M",tags:["Drama"],url:"https://example.org/c.png"}]);
  assert.deepEqual([row.description,row.interactions,row.tags],["Intro","1.5M",["Drama"]]);
});


test("The five storyboard sequences cover all five simulator modules", () => {
  assert.deepEqual(endTemplates.map(p=>p.scenes.map(s=>s.name)), [
    ["双屏滑动","会话列表","自由聊天","语音通话","收尾"],
    ["双列选角","自由聊天","收尾"],
    ["角色创建","自由聊天","收尾"],
    ["语音通话","会话列表","自由聊天","收尾"],
    ["滑动双列","会话列表","主动发消息","拨出电话"],
  ]);
  assert.equal(new Set(endTemplates.map(p=>p.lines.join("\n"))).size,5);
  assert.ok(endTemplates.every(p=>p.lines.length===4 && p.duration>=9 && p.duration<=16));
});

test("Preset character dialogue leaves room for short replies", () => {
  for (const {lines} of endTemplates)
    for (const i of [0,2]) {
      assert.ok(lines[i].length >= 60 && lines[i].length <= 115);
      assert.ok(lines[i+1].length < lines[i].length);
    }
});
