import test from "node:test";
import assert from "node:assert/strict";
import { createPlayableDrafts } from "../src/playable-drafts.js";

const schema = {
  modes: ["rin", "branch", "story"],
  fieldRules: {
    "rin-brand": { maxLength: 32 },
    "branch-opening": { maxLength: 45 },
    keyboard: { values: ["kana", "system"] },
    android: { https: true },
    enabled: { boolean: true },
  },
  assetRules: { logo: "image/png,image/webp", a: "video/mp4", voice: "audio/*" },
};

const storageMap = (map = new Map()) => ({
  getItem: key => map.get(key) ?? null,
  setItem: (key, value) => map.set(key, value),
  removeItem: key => map.delete(key),
});
const fakeMedia = () => ({
  data: [],
  writes: 0,
  async read() { return this.data; },
  async write(version, assets) {
    this.writes++;
    this.data = [{ version, assets }, ...this.data.slice(0, 1)];
  },
  async clear() { this.data = []; },
});
const file = (name = "logo.png", type = "image/png") => new File(["asset"], name, {
  type, lastModified: 42,
});
const documentFile = (json, name = "project.json") => new File([JSON.stringify(json)], name);
const project = fields => ({ format: "frame.playable.project", version: 1, mode: "branch", fields });
function fixture(options = {}) {
  const storage = options.storage ?? storageMap();
  const mediaStore = options.mediaStore ?? fakeMedia();
  const status = [];
  let data = { mode: "rin", fields: {}, files: {} };
  const make = overrides => createPlayableDrafts({ ...schema, storage, mediaStore,
    capture: () => data, onStatus: event => status.push(event), delay: 1,
    ...overrides });
  return { store: make(), make, storage, mediaStore, status,
    last: () => status.at(-1),
    set: value => { data = { ...data, ...value }; },
  };
}

test("reopening draft restores active template, blanks, checkbox, and fields from other template", async () => {
  const f = fixture();
  f.set({ mode: "branch", fields: { "rin-brand": "", "branch-opening": "話そう？", enabled: false, keyboard: "system" } });
  await f.store.flush();
  const saved = f.make().restore();
  assert.equal(saved.mode, "branch");
  assert.deepEqual({ ...saved.fields }, { "rin-brand": "", "branch-opening": "話そう？", keyboard: "system", enabled: false });
  assert.deepEqual((await saved.media).missing, []);
});
test("debounce coalesces incremental edits; explicit flush commits the newest text", async () => {
  const f = fixture();
  f.set({ fields: { "rin-brand": "a" } });
  f.store.schedule();
  f.set({ fields: { "rin-brand": "ab" } });
  f.store.schedule();
  await f.store.flush();
  assert.equal(f.make().restore().fields["rin-brand"], "ab");
  assert.equal(f.status.filter(event => event.kind === "saved").length, 1);
});
test("unchanged media reference is not rewritten when text changes", async () => {
  const f = fixture();
  f.set({ files: { logo: file() } });
  await f.store.flush();
  f.set({ fields: { "rin-brand": "New brand" } });
  await f.store.flush();
  assert.equal(f.mediaStore.writes, 1);
});
test("restored media preserves bytes, filename, MIME and timestamp", async () => {
  const f = fixture();
  f.set({ files: { logo: file("new logo.png"), "rinLoaded": true } });
  await f.store.flush();
  const loaded = await f.make().restore().media;
  assert.deepEqual(Object.keys(loaded.files), ["logo"]);
  const logo = loaded.files.logo;
  assert.equal(logo.name, "new logo.png");
  assert.equal(logo.lastModified, 42);
  assert.equal(logo.type, "image/png");
  assert.equal(await logo.text(), "asset");
});
test("intentionally removed media is not resurrected from older snapshot", async () => {
  const f = fixture();
  f.set({ files: { logo: file() } });
  await f.store.flush();
  f.set({ files: { logo: null } });
  await f.store.flush();
  assert.deepEqual(Object.keys((await f.make().restore().media).files), []);
});
test("oversize or disallowed MIME is omitted with an actionable warning", async () => {
  const f = fixture();
  const big = new File([new Uint8Array(24 * 1024 * 1024 + 1)], "long.mp4", { type: "video/mp4" });
  f.set({ files: { a: big, logo: file("unsupported.svg", "image/svg+xml"), voice: file("voice.wav", "audio/wav") } });
  await f.store.flush();
  assert.equal(f.last().kind, "saved");
  assert.deepEqual(f.last().omitted, ["logo", "a"]);
  const restored = await f.make().restore().media;
  assert.deepEqual(Object.keys(restored.files), ["voice"]);
});
test("media quota/transaction failure leaves text safely saved and lists missing media", async () => {
  const f = fixture({ mediaStore: { read: async () => undefined, write: async () => { throw Error("quota"); } } });
  f.set({ fields: { "rin-brand": "Saved" }, files: { logo: file() } });
  await f.store.flush();
  assert.equal(f.last().kind, "media-unavailable");
  const restored = f.make().restore();
  assert.equal(restored.fields["rin-brand"], "Saved");
  assert.deepEqual((await restored.media).missing, ["logo"]);
});
test("invalid latest local record falls back to previous valid text and media", async () => {
  const f = fixture();
  f.set({ fields: { "rin-brand": "First" }, files: { logo: file("first.png") } });
  await f.store.flush();
  f.set({ fields: { "rin-brand": "Second" }, files: { logo: file("second.png") } });
  await f.store.flush();
  f.storage.setItem("frame:playable:draft:v1", "{");
  const restored = f.make().restore();
  assert.equal(restored.recovered, true);
  assert.equal(restored.fields["rin-brand"], "First");
  assert.equal((await restored.media).files.logo.name, "first.png");
});
test("older open tab cannot overwrite or clear newer text or media", async () => {
  const f = fixture();
  const stale = f.make();
  f.set({ fields: { "rin-brand": "First" } });
  await f.store.flush();
  f.set({ fields: { "rin-brand": "Stale" } });
  await stale.flush();
  assert.equal(f.last().kind, "conflict");
  assert.equal(stale.clear(), false);
  assert.equal(f.make().restore().fields["rin-brand"], "First");
});
test("storage unavailability is reported without crashing the editor", async () => {
  const f = fixture({ storage: { getItem() { throw Error("blocked"); } } });
  await f.store.flush();
  assert.equal(f.last().kind, "unavailable");
  assert.equal(f.store.restore(), null);
});
test("explicit clear removes only this local draft and its backup and queued media", async () => {
  const f = fixture();
  f.storage.setItem("frame:unrelated", "keep");
  f.set({ fields: { "rin-brand": "Keep no more" }, files: { logo: file() } });
  await f.store.flush();
  assert.equal(f.store.clear(), true);
  assert.equal(f.storage.getItem("frame:unrelated"), "keep");
  assert.equal(f.make().restore(), null);
  await Promise.resolve();
  assert.deepEqual(await f.mediaStore.read(), []);
});
test("portable JSON omits media and round-trips known editable settings including empty brand", async () => {
  const f = fixture();
  f.set({ mode: "branch", fields: { "rin-brand": "", "branch-opening": "bonjour", android: "https://example.test" }, files: { logo: file() } });
  const portable = JSON.parse(f.store.toProject());
  assert.equal(portable.mode, "branch");
  assert.deepEqual(Object.keys(portable), ["format", "version", "mode", "fields"]);
  const loaded = await f.store.readProject(documentFile(portable));
  assert.equal(loaded.fields["rin-brand"], "");
  assert.equal(loaded.fields.android, "https://example.test");
});
test("import rejects arbitrary HTML, embedded assets, foreign version, and giant JSON", async () => {
  const f = fixture();
  await assert.rejects(f.store.readProject(documentFile(project({}), "legacy.html")), /HTML/);
  await assert.rejects(f.store.readProject(documentFile({ ...project({}), media: [] })), /文件或代码/);
  await assert.rejects(f.store.readProject(documentFile({ ...project({}), version: 5 })), /版本/);
  await assert.rejects(f.store.readProject(new File(["x".repeat(256 * 1024 + 1)], "huge.json")), /256 KB/);
});
test("import rejects unknown template or field, overlong text, unsupported select, unsafe links", async () => {
  const f = fixture();
  await assert.rejects(f.store.readProject(documentFile({ ...project({}), mode: "third-party" })), /模板/);
  await assert.rejects(f.store.readProject(documentFile(project(JSON.parse('{"__proto__":{}}')))), /未知/);
  await assert.rejects(f.store.readProject(documentFile(project({ "rin-brand": "x".repeat(33) }))), /无效/);
  await assert.rejects(f.store.readProject(documentFile(project({ keyboard: "not-a-layout" }))), /无效/);
  await assert.rejects(f.store.readProject(documentFile(project({ android: "javascript:alert(1)" }))), /无效/);
});
test("typing an unfinished link preserves it in drafts but project omits it", async () => {
  const f = fixture();
  f.set({ fields: { android: "https://" } });
  await f.store.flush();
  assert.equal(f.make().restore().fields.android, "https://");
  assert.ok(!Object.hasOwn(JSON.parse(f.store.toProject()).fields, "android"));
});
