import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
const base = new URL("../src/polybuzz-chat/", import.meta.url);
const read = name => readFile(new URL(name, base), "utf8");
test("chat port is self-contained for the original editor scripts and styles", async () => {
  const html = await read("index.html");
  const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))(?:\?[^"]*)?"/g)].map(match => match[1]);
  assert.ok(refs.length >= 41);
  assert.ok(refs.every(ref => !/^(?:[a-z]+:|\/)/.test(ref)));
  for (const ref of [...refs, "assets/avatar.jpg", "assets/user.jpg", "save-file.html", "save-file.js", "speech-worker.js", "vendor/ffmpeg/index.js"]) {
    assert.ok((await stat(new URL(ref, base))).size > 0, ref);
  }
  assert.doesNotMatch(html, /__CF\$cv\$params|<script>\s*\(/);
  assert.match(await read("app.js"), /frame-polybuzz-chat-v1/);
});
test("simulator presets stay local and AI does not enter live mode automatically", async () => {
  assert.match(await read("chat-presets.js"), /本机预设已保存/);
  assert.doesNotMatch(await read("chat-presets.js"), /fetch\(endpoint/);
  assert.match(await read("dialogue-writer.js"), /current.mode='demo'/);
});
