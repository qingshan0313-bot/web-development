import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAYABLE_BUDGET_BYTES, PLAYABLE_MAX_EXPORT_BYTES, playableSize,
  estimatePlayableExport, playableBudgetMessage, inferPlayableMime,
  inspectPlayableAsset, readPlayableAssets, playableFilename,
  validatePlayableDestinations, lintPlayableDocument, triggerPlayableDownload,
} from "../src/playable-export-checks.js";

const utf = (s) => new Uint8Array(Buffer.from(s));
const asset = (name, bytes, type = "") => new File([bytes], name, {type});
const png = (name = "brand.png", type = "image/png") => asset(name,
  Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,20]), type);
const mp4 = (name = "intro.mp4", brand = "isom", type = "video/mp4") =>
  asset(name, utf("\0\0\0\x18ftyp" + brand + "\0\0\0\0mp42"), type);
const render = (map) => JSON.stringify({ ...map, text:"品牌 🎥 FRAME_PLAYABLE_ASSET_0_END" });
class TestReader {
  static reads = 0;
  readAsDataURL(file) {
    TestReader.reads++;
    file.arrayBuffer().then(buffer => {
      this.result = "data:application/octet-stream;base64," + Buffer.from(buffer).toString("base64");
      this.onload?.();
    }, () => this.onerror?.());
  }
  abort() { this.onabort?.(); }
}
test("export estimate uses exact UTF-8 and Base64 bytes where media metadata is verified", async () => {
  const entries = [
    await inspectPlayableAsset(png(), { key:"logo", label:"Logo", kind:"image" }),
    await inspectPlayableAsset(mp4(), { key:"video", label:"视频", kind:"video" }),
  ];
  const measure = estimatePlayableExport(entries, render);
  const embedded = await readPlayableAssets(entries, { Reader:TestReader });
  assert.equal(measure.exact, true);
  assert.equal(new Blob([render(embedded)]).size, measure.totalBytes);
  assert.equal(measure.assetBytes + measure.shellBytes, measure.totalBytes);
});
test("the estimate follows repeated and unused asset occurrences", async () => {
  const entry = await inspectPlayableAsset(png(), { key:"x", kind:"image" });
  const both = (map) => JSON.stringify(['/unused',map.x,map.x]);
  const measure = estimatePlayableExport([entry,{...entry,key:"notFound"}], both);
  const data = await readPlayableAssets([entry], { Reader:TestReader });
  assert.equal(new Blob([both(data)]).size, measure.totalBytes);
  assert.deepEqual(measure.breakdown.map(a=>a.key), ["x"]);
});
test("distinct generic browser cap and 5 MB campaign advisory with largest asset guidance", () => {
  const large = { key:"intro", label:"主视频", mime:"video/mp4", file:{size:4_000_000} };
  const tiny = { key:"logo", label:"Logo", mime:"image/png", file:{size:500} };
  const result = estimatePlayableExport([tiny,large], render);
  assert.equal(PLAYABLE_BUDGET_BYTES, 5_000_000);
  assert.ok(PLAYABLE_MAX_EXPORT_BYTES > PLAYABLE_BUDGET_BYTES);
  assert.equal(result.overBudget, true);
  assert.match(playableBudgetMessage(result), /超 5 MB 预算.*主视频.*仍可导出独立 HTML/);
  assert.match(playableBudgetMessage(estimatePlayableExport([], render)), /还有/);
  assert.equal(playableSize(13), "13 B");
});
test("format fallback for Finder drag without MIME and common browser aliases", () => {
  assert.equal(inferPlayableMime(png("logo.PNG", "")), "image/png");
  assert.equal(inferPlayableMime(asset("audio.wav", utf("0123456789ab"), "audio/x-wav")), "audio/wav");
});
test("file content signature fallback works with a missing or wrong reported MIME", async () => {
  const real = await inspectPlayableAsset(png("logo.jpg", "image/jpeg"), { key:"logo", kind:"image" });
  assert.equal(real.mime, "image/png");
  assert.equal((await inspectPlayableAsset(mp4("intro.MP4", "isom", ""), { key:"a", kind:"video" })).mime, "video/mp4");
  assert.equal((await inspectPlayableAsset(asset("music.m4a", utf("\0\0\0\x18ftypM4A \0\0\0\0mp42")), { key:"music", kind:"audio" })).mime, "audio/mp4");
});
test("reject empty files, renamed HTML and MOV instead of emitting a broken packaged file", async () => {
  const opts = { key:"a", label:"主视频", kind:"video" };
  await assert.rejects(inspectPlayableAsset(asset("fake.mp4", utf("<html>not video</html>"), "video/mp4"), opts), /主视频.*格式不符/);
  await assert.rejects(inspectPlayableAsset(mp4("renamed.mp4", "qt  "), opts), /不支持改后缀的 MOV/);
  await assert.rejects(inspectPlayableAsset(asset("empty.mp4", "", "video/mp4"), opts), /主视频.*空文件/);
});
test("use canonical MIME, one FileReader per unique blob, and label progress", async () => {
  TestReader.reads = 0;
  const entry = await inspectPlayableAsset(png(), { key:"first", label:"封面", kind:"image" });
  const progress = [];
  const data = await readPlayableAssets([entry,{...entry,key:"second",label:"Logo"}], { Reader:TestReader,onProgress:item=>progress.push(item) });
  assert.equal(TestReader.reads, 1);
  assert.equal(data.first, data.second);
  assert.match(data.first, /^data:image\/png;base64,/);
  assert.deepEqual(progress.map(p=>[p.finished,p.count,p.label]), [[0,2,"封面"],[1,2,"Logo"]]);
});
test("cancel stale export and explicit abort rather than delivering wrong mode", async () => {
  const item = await inspectPlayableAsset(png(), { key:"x", kind:"image" });
  let current = true;
  await assert.rejects(readPlayableAssets([item], { Reader:TestReader,
    isCurrent:()=>current, onProgress:()=>{current=false;} }), {name:"AbortError"});
  const ctrl = new AbortController();
  class WaitReader {
    readAsDataURL() { queueMicrotask(() => ctrl.abort()); }
    abort() { this.onabort?.(); }
  }
  await assert.rejects(readPlayableAssets([item], { Reader:WaitReader, signal:ctrl.signal }), {name:"AbortError"});
});
test("truncated FileReader output names the problem asset", async () => {
  const item = await inspectPlayableAsset(png(), { key:"x", label:"Logo", kind:"image" });
  class ShortReader {
    readAsDataURL() { this.result = "data:image/png;base64,AAAA"; this.onload(); }
  }
  await assert.rejects(readPlayableAssets([item], { Reader:ShortReader }), /Logo.*读取不完整/);
});
test("safe title-based filenames preserve CJK and bound errors from reserved/special names", () => {
  assert.equal(playableFilename("猫的故事/第二回.HTML"), "猫的故事 第二回.html");
  assert.equal(playableFilename("con"), "Frame-con.html");
  assert.equal(playableFilename("..."), "frame-playable.html");
  assert.equal(playableFilename("\u202E../a\\b<>:*?|?.html"), "a b.html");
  assert.equal(Array.from(playableFilename("🌟".repeat(200))).length, 61);
});
test("destination validation rejects unintended schemes, credential URLs and wrong platforms", () => {
  for (const android of ["http://example.com","javascript:alert(1)","https://user:pw@example.com","https://localhost.test.local/foo","https://127.0.0.1","https://apps.apple.com/us/app/x/id123"])
    assert.equal(validatePlayableDestinations({android}).field, "android");
  const android = "https://play.google.com/store/apps/details?id=app.test";
  assert.equal(validatePlayableDestinations({android,ios:android}).field, "ios");
  const result = validatePlayableDestinations({android});
  assert.equal(result.destinations.ios, "");
  assert.match(result.note, /不会跳到 Google Play/);
});
test("allow customer's explicit public HTTPS landing page without probing or mutating it", () => {
  const url = "https://brand.example.com/play?a=1#entry";
  assert.deepEqual(validatePlayableDestinations({android:url}).destinations, {android:url,ios:url});
  const ios = "https://apps.apple.com/jp/app/example/id123";
  assert.equal(validatePlayableDestinations({android:url,ios}).destinations.ios, ios);
});
test("offline audit traverses generated template nodes and rejects sidecars and refresh", () => {
  const node = (name, attrs={}, textContent="") => ({
    localName:name,textContent,getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,
    rel:attrs.rel, httpEquiv:attrs["http-equiv"],
  });
  const template = {...node("template"),content:{querySelectorAll:()=>[node("img",{src:"data:image/png;base64,AAAA"}),node("video",{src:"blob:scratch"}),node("style",{},"p{background:url(./sidecar.png)}")]}};
  class Parser { parseFromString() { return {querySelectorAll:()=>[template,node("script",{src:"https://assets.example.com/code.js"}),node("meta",{"http-equiv":"refresh"})]}; } }
  assert.deepEqual(lintPlayableDocument("", { Parser }), ["video src","外部 CSS 素材","外部脚本","script src","自动跳转"]);
});
test("download is attached to the document before click, cleaned and not revoked too early", () => {
  const calls = [];
  const anchor = {click:()=>calls.push("click"),remove:()=>calls.push("remove")};
  const document = {body:{append:()=>calls.push("append")},createElement:()=>anchor};
  const url = {createObjectURL:()=>"blob:mock",revokeObjectURL:href=>calls.push(href)};
  let release;
  triggerPlayableDownload(new Blob(["x"]), "name.html",{document,url,defer:(fn,ms)=>{release=fn; assert.equal(ms,60_000);}});
  assert.equal(anchor.download,"name.html");
  assert.deepEqual(calls,["append","click","remove"]);
  release();
  assert.deepEqual(calls,["append","click","remove","blob:mock"]);
});

