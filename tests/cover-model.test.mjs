import test from "node:test";
import assert from "node:assert/strict";
import { coverSizes, cropRect, coverFilename, coverTime } from "../src/cover-model.js";
import { searchTools } from "../src/tool-catalog.js";
import { libraryTargets } from "../src/workbench-files.js";

test("cover crops cannot stretch or sample beyond the source",()=>{
  for(const [width,height] of [[300,120],[2160,3840],[1,60],[3285,2256],[1,1],[198,197]])
    for(const target of coverSizes) for(const zoom of [.1,1,1.73,4,8,NaN])
      for(const [x,y] of [[0,1],[.3,.87],[.9,.14],[1,1],[3,-1],[NaN,NaN]]) {
        const rect=cropRect(width,height,target,{x,y,zoom});
        assert.ok(rect.x>=0 && rect.y>=0 && rect.w>0 && rect.h>0);
        assert.ok(rect.x+rect.w<=width+1e-7 && rect.y+rect.h<=height+1e-7);
        assert.ok(Math.abs(rect.w/rect.h-target.width/target.height)<1e-8);
      }
  assert.throws(()=>cropRect(0,300,coverSizes[0],{}));
  assert.throws(()=>cropRect(300,NaN,coverSizes[0],{}));
});

test("portrait and wide crops use the same source focal point at the boundary",()=>{
  const square=coverSizes.find(t=>t.id==="1x1"), tall=coverSizes[0];
  assert.deepEqual(cropRect(1000,500,square,{x:.75}),{x:500,y:0,w:500,h:500});
  assert.deepEqual(cropRect(1080,1920,tall,{x:.2,y:.3}),{x:0,y:0,w:1080,h:1920});
  assert.deepEqual(cropRect(1080,1920,tall,{x:.75,y:.5,zoom:2}),{x:540,y:480,w:540,h:960});
});

test("outputs identify dimensions, source name and selected moment",()=>{
  assert.equal(coverFilename("15.创意.MP4",3.012,coverSizes[0],"image/png"),"15.创意_3012ms_1080x1920.png");
  assert.equal(coverFilename("日/光.jpg",null,coverSizes[1],"image/jpeg"),"日_光_1080x1350.jpg");
  assert.equal(coverTime(59.9999),"01:00.000");
  assert.equal(coverTime(.156),"00:00.156");
  assert.equal(coverTime(110*60+8.2),"110:08.200");
  assert.equal(new Set(coverSizes.map(t=>coverFilename("广告",0,t,"image/png"))).size,4);
});

test("long multibyte archive names preserve crop dimensions, time and whole code points",()=>{
  for (const text of ["素材","🌊","e\u0301","a"]) {
    const name=coverFilename(text.repeat(250)+".mov",124.233,coverSizes[2],"image/jpeg");
    assert.match(name,/_124233ms_1080x1080.jpg$/);
    assert.ok(Buffer.byteLength(name)<=240 && name.isWellFormed());
  }
});

test("the library offers covers only for one picture or one video",()=>{
  const file=name=>new File(["data"],name);
  for (const ext of ["JPG","mp4","webp","mov"])
    assert.equal(libraryTargets([file("x."+ext)],"covers")[0].input,"cover-file");
  for(const files of [[file("a.jpg"),file("b.jpg")],[file("x.svg")],[file("x.wav")],[]])
    assert.ok(!libraryTargets(files).some(t=>t.id==="covers"));
  assert.equal(searchTools("取帧 png")[0].id,"covers");
});
