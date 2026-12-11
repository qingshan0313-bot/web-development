import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
const dir = new URL("../src/polybuzz-chat/", import.meta.url);
const read = name => readFile(new URL(name, dir), "utf8");
const module = {exports:{}};
vm.runInNewContext(await read("dialogue-translation.js"), {module});
const {local,online}=module.exports;

test("local translation uses on-device API and releases it afterwards", async () => {
  let disposed=false;
  const api={async create(options){
    assert.equal(options.sourceLanguage,"zh-Hans");
    assert.equal(options.targetLanguage,"fr");
    return {translate:async line=>"FR:"+line,destroy(){disposed=true;}};
  }};
  assert.deepEqual(Array.from(await local(["你好","再见"],{source:"zh-CN",target:"fr",api})),["FR:你好","FR:再见"]);
  assert.equal(disposed,true);
  await assert.rejects(local(["你好"],{source:"zh-CN",target:"fr",api:null}),/不支持本地翻译/);
});

test("manual Google fallback only transmits chosen text, target locale and a request key", async () => {
  const request=async (url,options)=>{
    assert.equal(url,"https://translation.googleapis.com/language/translate/v2");
    assert.equal(options.headers["X-Goog-Api-Key"],"test-key");
    assert.equal(options.credentials,"omit");
    assert.deepEqual(JSON.parse(options.body),{q:["selected only"],target:"de",format:"text"});
    return {ok:true,json:async()=>({data:{translations:[{translatedText:"Tom &amp; &#39;Jerry&#39;"}]}})};
  };
  assert.deepEqual(Array.from(await online(["selected only"],{source:"auto",target:"de",key:"test-key",request})),["Tom & 'Jerry'"]);
  await assert.rejects(online(["x"],{source:"auto",target:"de",key:"",request}),/API 密钥/);
});

test("the old AI translation stub and automatic network trigger are no longer wired", async () => {
  const controls=await read("screen-language-controls.js"),app=await read("app.js");
  assert.doesNotMatch(controls,/豆包翻译|not-connected\/translate|\bfetch\(/);
  assert.doesNotMatch(app,/ScreenLanguage\.translate\(/);
  assert.match(controls,/dialog\.querySelector\('\[data-send\]'\)\.onclick/);
  assert.match(controls,/if\(state!==project\|\|project\.module!==/);
  assert.match(controls,/item\.owner\[item\.key\]===item\.source/);
});
