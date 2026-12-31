import test from "node:test";
import assert from "node:assert/strict";
import {
  endTemplates,
  endCallSounds,
  endSceneTypes,
  endcardSize,
  endScene,
  filterCast,
  castRows,
} from "../src/endcard-model.js";
test("End card timing is contiguous and resolves scene cuts at exact boundaries", () => {
  assert.deepEqual(
    endTemplates.map((t) => t.duration),
    [16, 13, 12, 9, 12, 9, 12, 7, 16, 12, 13, 11, 12, 14],
  );
  for (const t of endTemplates) {
    for (const s of t.scenes) assert.equal(endScene(t, s.start), s);
    const ending = endScene(t,t.duration);
    assert.equal(ending, t.scenes.at(-1));
    if (t.group === "outgoing") assert.equal(ending.name, "拨出电话");
    if (t.group === "classic") assert.equal(ending.name, "收尾");
    if (ending.name==="收尾") assert.equal(ending.length, 3, "CTA needs three readable seconds");
    const chat = t.scenes.find(s => ["自由聊天","主动发消息"].includes(s.name));
    if (chat) assert.ok(chat.length >= 3);
    else assert.ok(["开场就接视频", "刷首页时来电"].includes(t.title));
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
  const canvas = {width:1080,height:1920};
  for (const template of endTemplates) {
    for (const [index,{name,start,length}] of template.scenes.entries()) {
      if (name === "收尾") continue;
      const project = {template, ui:{home:"ch",chat:"ct"}, simulator:{paint:(...args)=>args}};
      const args=paintEnd(canvas,project,start+length/2);
      assert.deepEqual(args.slice(0,5), [canvas,project,endSceneTypes[name].module,length/2,length]);
      assert.equal(args[5].answers, ["语音接通","视频接通"].includes(template.scenes[index+1]?.name));
    }
  }
});

test("Imported cards retain descriptions, tags and interaction counts for the simulator", () => {
  const [row] = castRows([{title:"A",description:"Intro",interactions:"1.5M",tags:["Drama"],url:"https://example.org/c.png"}]);
  assert.deepEqual([row.description,row.interactions,row.tags],["Intro","1.5M",["Drama"]]);
});


test("Classic templates stay separate from eight different incoming stories and two outgoing ones", () => {
  const incoming=endTemplates.filter(t => t.group==="incoming");
  assert.equal(incoming.length,8);
  assert.equal(new Set(incoming.map(t=>t.scenes.map(s=>s.name).join("/"))).size,8);
  for (const t of incoming) {
    assert.ok(t.scenes.some(s=>endSceneTypes[s.name]?.phase==="incoming"));
    assert.ok(!t.scenes.some(s=>s.name==="拨出电话" || s.name==="收尾"));
  }
  assert.deepEqual(endTemplates.filter(t=>t.group==="classic").map(p=>p.scenes.map(s=>s.name)), [
    ["双屏滑动","会话列表","自由聊天","角色来电","收尾"],
    ["双列选角","自由聊天","收尾"],
    ["角色创建","自由聊天","收尾"],
    ["角色来电","会话列表","自由聊天","收尾"],
  ]);
  assert.deepEqual(endTemplates.filter(t=>t.group==="outgoing").map(p=>p.scenes.map(s=>s.name)), [
    ["滑动双列","会话列表","主动发消息","拨出电话"],
    ["未接来电","主动发消息","拨出电话"],
  ]);
  assert.equal(new Set(endTemplates.map(p=>p.lines.join("\n"))).size,endTemplates.length);
  assert.ok(endTemplates.every(p=>p.lines.length===4 && p.duration>=7 && p.duration<=16));
});

test("Only actual incoming intervals play a ring, with distinct retry and hangup cues", () => {
  const sounds = title => endCallSounds(endTemplates.find(t => t.title === title));
  assert.deepEqual(sounds("没接，他又打来"), [
    {kind:"ring",start:0,length:2.5}, {kind:"ring",start:9,length:4},
  ]);
  assert.deepEqual(sounds("挂断后才表白"), [
    {kind:"ring",start:0,length:2.5}, {kind:"end",start:5,length:1},
  ]);
  assert.deepEqual(sounds("滑到他，他打来"), [{kind:"ring",start:10.5,length:5.5}]);
  assert.deepEqual(sounds("滑到他就打给他"), []);
  assert.deepEqual(sounds("看到未接就回拨"), []);
  assert.equal(endSceneTypes.聊天来电.over, "chat-send");
  assert.equal(endSceneTypes.首页来电.over, "home-follow");
  assert.equal(endSceneTypes.视频来电.video, true);
  assert.equal(endSceneTypes.视频接通.video, true);
});

test("Preset character dialogue leaves room for short replies", () => {
  for (const {lines, group} of endTemplates)
    for (const i of [0,2]) {
      assert.ok(lines.every(line => line.trim() && line.length <= 115));
      if (group==="classic") {
        assert.ok(lines[i].length >= 60);
        assert.ok(lines[i+1].length < lines[i].length);
      }
      if (group==="incoming") assert.ok(lines[i].length < 45 && lines[i+1].length < 45);
    }
});
