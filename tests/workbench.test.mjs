import { test } from "node:test";
import assert from "node:assert/strict";
import { createUndoHistory } from "../src/undo-history.js";
import { readLaunchers, matchCommands } from "../src/workbench.js";
import { libraryKind, libraryTargets } from "../src/workbench-files.js";
import { inspectBatch, reviewSummary, reviewScope, preflightDefaults } from "../src/preflight-model.js";
import { readSubtitleDocument, readingHint, subtitleFile, languageFiles } from "../src/subtitle-model.js";
import { sceneSnapshot, appendSimulatorShot, restoreScenes, endcardScenes } from "../src/endcard-scenes.js";

test("launch order is bounded and normalized commands prefer the specific workflow", () => {
  const expected = ["chat-simulator","endcard","mix-sheet","preflight"];
  for (const invalid of ["",null,"false","{}",JSON.stringify(["mix","mix","smart","chat"]),JSON.stringify(["none","chat","endcard","mix"])])
    assert.deepEqual(readLaunchers(invalid),expected);
  assert.deepEqual(readLaunchers(JSON.stringify(expected.toReversed())),expected.toReversed());
  assert.equal(matchCommands("按表出片",[],[])[0].id,"mix-sheet");
  assert.equal(matchCommands("档案 ＣＳＶ",[{name:"CSV",terms:"档案"}],[])[0].name,"CSV");
  assert.equal(matchCommands("取色 png",[],[])[0].id,"palette");
});

test("local files restrict active content, mixed formats and single image replacement", () => {
  const file = (name,type="",data="123")=>new File([data],name,{type});
  const jpeg = file("input.JPG","image/jpeg"), mp4 = file("in.mp4","video/mp4");
  const targets = input => libraryTargets(input).map(row=>row.input);
  for (const invalid of [file("empty.png","image/png",""),file("test.svg","image/svg+xml"),file("a.html"),file("wrong.png","text/html"),file("x.constructor")])
    assert.equal(libraryKind(invalid),"file");
  assert.equal(libraryKind(file("track.VTT")),"subtitles");
  assert.ok(targets([jpeg]).includes("ec-hero"));
  assert.ok(!targets([jpeg,jpeg]).includes("ec-hero"));
  assert.ok(targets([mp4,jpeg]).includes("smart-files"));
  assert.ok(!targets([mp4,jpeg]).includes("pf-files"));
  assert.deepEqual(targets([file("out.zip")]),[]);
  assert.equal(libraryTargets([mp4],"mix-sheet")[0].input,"mix-pool-files");
});

test("undo groups, redo restores live media and an edit discards the abandoned branch", () => {
  const history = createUndoHistory(2);
  history.record("editor",0,1,"input");
  history.record("editor",1,2,"input");
  history.step("undo",3);
  assert.equal(history.next.state,3);
  assert.equal(history.latest,undefined);
  history.step("redo",0);
  history.record("other",1,2);
  assert.equal(history.latest.tool,"other");
  history.step("undo",2);
  history.record("editor",3,4);
  assert.equal(history.next,undefined);
  history.record("editor",4,5);
  history.step("undo",5);
  history.step("undo",4);
  assert.equal(history.latest,undefined);
});

test("simulator shots that arrive while another editor is active survive a previous snapshot", () => {
  const old = structuredClone(sceneSnapshot());
  appendSimulatorShot({project:{module:"chat"}});
  restoreScenes(old);
  restoreScenes(old);
  assert.equal(endcardScenes().length,1);
  endcardScenes().length=0;
});

test("review filters use stable categories and include only relevant missing numbers", () => {
  const row = (n, audio) => ({ file:new File(["v"],n+".mp4"),frames:[],note:"",
    metadata:{width:1080,height:1920,duration:6,bitrate:5000,audio} });
  const report = inspectBatch([row("01",false),row("03",true)],{...preflightDefaults,range:"1-3"});
  assert.equal(report.counts.audio,1);
  assert.deepEqual(reviewScope(report,"issues","audio").missing,[]);
  assert.deepEqual(reviewScope(report,"issues","sequence").missing,[2]);
  assert.match(reviewSummary(reviewScope(report)),/01.mp4.*缺少音轨/);
  assert.equal(reviewSummary(reviewScope(report,"passed")),"");
});

const vtt = "\uFEFFWEBVTT\r\n\r\nNOTE private\r\n\r\ncue-a\r\n00:00.125 --> 00:01.001 line:80%\r\n<v Lin><b>Hi</b> &amp; 2 &lt; 3\r\n⚽\r\n\r\n00:01:12.100 --> 00:01:13.002\r\n好";
test("WebVTT and SRT preserve text and milliseconds, with explicit plain-text handling",async()=>{
  const {rows,extras} = readSubtitleDocument(vtt,"example.vtt");
  assert.equal(extras,true);
  assert.equal(rows.length,2);
  assert.equal(rows[0].text,"Hi & 2 < 3\n⚽");
  assert.equal(rows[0].start,"00:00:00.125");
  assert.equal(rows[1].end,"00:01:13.002");
  for (const format of ["srt","vtt"]) {
    const text = await subtitleFile(rows,format).text();
    assert.deepEqual(readSubtitleDocument(text).rows,rows);
    if(format==="vtt") assert.match(text,/^WEBVTT\n\n00:00:00.125 --> 00:00:01.001\nHi &amp; 2 &lt; 3/);
  }
  const zip=languageFiles(rows,"DE\tES\nEins\tUno\nZwei\tDos","vtt");
  assert.deepEqual(zip.map(x=>x.name),["Frame_字幕_DE.vtt","Frame_字幕_ES.vtt"]);
  assert.match(await zip[1].blob.text(),/00:01:13.002\nDos/);
});
test("bad timing, malformed or missing blocks are rejected and reading hints are advisory",()=>{
  for (const bad of ["","BAD","WEBVTT\n\n00:00.000 --> 01:02.113\n", "1\n00:00:01,000 --> 00:00:00,100\nx",
    "WEBVTT\n00:00.000 --> 00:01.000\ntext", "WEBVTT\n\n00:00.000 --> 00:01.000\nOne\n00:01.001 --> 00:02.002\nTwo",
    "WEBVTT\n\n00:00.000 --> 00:02.000\nOne\n\n00:01.000 --> 00:03.000\nTwo"])
    assert.throws(()=>readSubtitleDocument(bad));
  assert.match(readingHint({start:"0",end:"0.40",text:"Go"}),/0.5/);
  assert.match(readingHint({start:"1",end:"2",text:"A".repeat(21)}),/21/);
  assert.equal(readingHint({start:"1",end:"2",text:"👩‍💻".repeat(20)}),"");
});
