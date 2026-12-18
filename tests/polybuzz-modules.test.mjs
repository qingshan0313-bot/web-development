import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const base = new URL("../src/polybuzz-chat/", import.meta.url);
const read = (path) => readFile(new URL(path, base), "utf8");

test("PolyBuzz module order and stage remain in a single studio", async () => {
  const html = await read("index.html");
  assert.deepEqual([...html.matchAll(/<button data-module="([^"]+)"/g)].map(m => m[1]),
    ["chat", "home", "inbox", "create", "call"]);
  assert.match(html, /class="studio-modules".+aria-label="制作模块"/);
  assert.equal((html.match(/id="preview"/g) || []).length, 1);
  assert.doesNotMatch(await read("app.js"), /Frame 工具箱仅包含聊天模拟/);
});

test("Every built-in double-column cover is bundled for preview and export", async () => {
  const context = vm.createContext({ structuredClone, HomeLocale: { presetText: () => ({}) } });
  vm.runInContext(await read("explore-feed-v037.js"), context);
  vm.runInContext(await read("female-explore-presets.js"), context);
  const paths = vm.runInContext(
    "[...new Set([...HomeExplore.cards(), ...FemaleExplorePresets.flatMap(p => p.project.cards)].map(c => c.image))]", context);
  assert.equal(paths.length, 24);
  for (const path of paths) {
    const bytes = await readFile(new URL(path, base));
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", path);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", path);
  }
});

test("Call timeline keeps the brand option independently of clips and audio", async () => {
  const model = await import("../src/polybuzz-chat/call-model.js").then(() => {
    const module = { exports: {} };
    return read("call-model.js").then(source => {
      vm.runInNewContext(source, { module, crypto });
      return module.exports;
    });
  });
  const shown = model.normalize();
  const hidden = model.normalize({ ...shown, showBrand: false });
  assert.equal(shown.showBrand, true);
  assert.equal(hidden.showBrand, false);
  assert.deepEqual(model.plan(hidden).segments.map(({ start, end }) => [start, end]),
    model.plan(shown).segments.map(({ start, end }) => [start, end]));
  assert.deepEqual(model.audio(hidden, 0, 30), model.audio(shown, 0, 30));
});

test("export settings restore saved choices without applying invalid or unrelated fields", async () => {
  const source = await read("app.js");
  const fields = {
    format: { tagName:"SELECT", type:"select-one", value:"video", options:[{value:"video"},{value:"sequence"}] },
    range: { tagName:"SELECT", type:"select-one", value:"all", options:[{value:"all"},{value:"custom"}] },
    rangeStart: { type:"number", value:"0" },
    rangeEnd: { type:"number", value:"10" },
    transparent: { type:"checkbox", checked:false },
  };
  const context = vm.createContext({ $: selector => fields[selector.slice(1)] });
  vm.runInContext(source.slice(source.indexOf("const exportIds="),source.indexOf("function saveExportSettings()")),context);
  context.restoreExportSettings({format:"sequence",range:"custom",rangeStart:"1.5",rangeEnd:"bad",transparent:true,other:"ignore"});
  assert.deepEqual([fields.format.value,fields.range.value,fields.rangeStart.value,fields.rangeEnd.value,fields.transparent.checked],
    ["sequence","custom","1.5","10",true]);
  context.restoreExportSettings({format:"invalid",transparent:"false"});
  assert.equal(fields.format.value,"sequence");
  assert.equal(fields.transparent.checked,true);
});

test("typing batches timeline paints and flushes the latest draft once", async () => {
  const source = await read("app.js");
  const jobs = new Map(), frames = new Map(), writes = [];
  let seq=0, paints=0, syncs=0;
  const context = vm.createContext({
    saveTimer:0,inputFrame:0,state:{text:""},presetPreviewPage:false,
    $: () => ({}),setText:()=>{},window:{addEventListener:()=>{}},document:{addEventListener:()=>{}},
    setTimeout:fn=>{jobs.set(++seq,fn);return seq;},clearTimeout:id=>jobs.delete(id),
    requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id),
    timeline:()=>paints++,sync:()=>syncs++,localStorage:{setItem:(_k,data)=>writes.push(JSON.parse(data))},
  });
  vm.runInContext(source.slice(source.indexOf("function persist()"),source.indexOf("let editorReady")),context);
  vm.runInContext(source.slice(source.indexOf("function queueDraftSave()"),source.indexOf("function field(")),context);
  for (const text of ["H","He","Hey"]) { context.state.text=text; context.queueInputUpdate(); }
  assert.equal(frames.size,1);
  assert.equal(jobs.size,1);
  assert.deepEqual(writes,[]);
  frames.values().next().value();
  assert.deepEqual([paints,syncs],[1,1]);
  context.flushDraftSave();
  context.flushDraftSave();
  assert.deepEqual(writes,[{text:"Hey"}]);
  assert.equal(jobs.size,0);
  assert.deepEqual([-5,0,2.5,150].map(context.pageDuration),[1,1,2.5,120]);
});

test("chat style presets accept CO and CT independently without changing project content", async () => {
  const module = { exports: {} };
  vm.runInNewContext(await read("ch-style.js"), { module });
  const styles = module.exports;
  const messages = [{ text: "existing dialogue" }], story = { canvasDuration: 12 };
  const project = { messages, story, background: "assets/example.jpg" };
  styles.setChat(project, { chromeStyle:"co", bubbleStyle:"ct", quickRepliesVisible:true });
  assert.equal(project.chatChromeStyle, "co");
  assert.equal(project.chatBubbleStyle, "ct");
  assert.equal(project.messages, messages);
  assert.equal(project.story, story);
  assert.equal(project.background, "assets/example.jpg");
  assert.equal(styles.kind("translucent"),"translucent");
  assert.equal(styles.kind("unknown"),"polybuzz");
  assert.equal(styles.browseKind("ct"),"polybuzz");
});

test("CT localized controls survive project normalization and reset separately", async () => {
  const module = { exports: {} };
  vm.runInNewContext(await read("screen-locales.js"), { module });
  const locale = module.exports, project = {screenLocales:{chat:"fr"}};
  for (const [language] of locale.languages) {
    const copy = locale.ui({screenLocales:{chat:language}}, "chat");
    for (const key of locale.ctChatKeys) assert.ok(copy[key]?.length, language+":"+key);
  }
  locale.setUi(project,"chat","ctComposer","Custom composer");
  locale.setUi(project,"chat","message","Existing other style");
  Object.assign(project,locale.normalize(project));
  assert.equal(locale.ui(project,"chat").ctComposer,"Custom composer");
  locale.resetUi(project,"chat",locale.ctChatKeys);
  assert.notEqual(locale.ui(project,"chat").ctComposer,"Custom composer");
  assert.equal(locale.ui(project,"chat").message,"Existing other style");
});

test("Frame puts module navigation between the project name and export actions", async () => {
  const html=await read("index.html");
  const header=html.match(/<header>([\s\S]*?)<\/header>/)?.[1];
  assert.match(header,/id="projectName"[\s\S]*class="studio-modules"[\s\S]*id="topExport"/);
  assert.match(html,/<title>应用模拟对话 · Frame<\/title>/);
  assert.match(await read("dialogue-writer.js"),/next\.name=defaultProjectName/);
  const app=await read("app.js");
  const script=app.slice(app.indexOf("function localDraftName("),app.indexOf("if(HomeExplore.isLegacy"));
  const context=vm.createContext({defaultProjectName:"模拟对话01"});
  vm.runInContext(script,context);
  assert.equal(context.localDraftName("PolyBuzz · 对话尾板 01"),"模拟对话01");
  assert.equal(context.localDraftName("现有项目"),"现有项目");
});

test("chat UI PNG paints only static chrome, independent of timeline, avatars and export preferences", async () => {
  const source = await read("app.js");
  const canvas = { getContext: kind => { assert.equal(kind, "2d"); return context; } };
  const context = {}, layers = [];
  const draw = vm.runInNewContext(source.slice(source.indexOf("function chatUiCanvas()"), source.indexOf("$('#exportUiPng').onclick")) + "\nchatUiCanvas", {
    document: {createElement: type => { assert.equal(type, "canvas"); return canvas; }},
    state: Object.freeze({chatChromeStyle: "ch"}),
    chatHeader: (c, style, avatars, shade) => {assert.equal(c, context); layers.push(["header", style, avatars, shade]);},
    chatFooter: (c, style, replies, options) => {assert.equal(c, context); layers.push(["footer", style, replies, options.transparent, options.shade]);},
  });
  assert.equal(draw(), canvas);
  assert.deepEqual([canvas.width, canvas.height], [1080, 1920]);
  assert.deepEqual(layers, [["header", "ch", false, false], ["footer", "ch", false, true, false]]);
});

test("Incoming call vibration is bounded, optional and settles before pickup",async()=>{
  const js=await read("call-model.js");
  const m={exports:{}};
  new Function("module",js)(m);
  const model=m.exports;
  const settings=model.normalize();
  assert.equal(settings.ringMotion,true);
  assert.equal(model.normalize({ringMotion:false}).ringMotion,false);
  const offset=t=>model.ringShake(model.position(settings,t));
  assert.equal(offset(0),0);
  assert.ok(Math.abs(offset(.13))>1);
  assert.equal(offset(.58),0);
  assert.equal(model.ringPulse(model.position(settings,.58)),null);
  assert.ok(model.ringPulse(model.position(settings,.15)).spread <
    model.ringPulse(model.position(settings,.32)).spread);
  assert.ok(Math.abs(offset(.81))>1);
  assert.equal(offset(1.69),0);
  assert.equal(offset(1.75),0);
  assert.equal(model.ringShake(model.position(settings,.19),false),0);
  for(let t=0;t<1.7;t+=.025)assert.ok(Math.abs(offset(t))<=14);
});
