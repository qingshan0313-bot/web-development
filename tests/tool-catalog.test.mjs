import test from "node:test";
import assert from "node:assert/strict";
import {
  categories, tools, searchTools, readToolIds, rememberTool,
} from "../src/tool-catalog.js";

const ids = query => searchTools(query).map(({ id }) => id);

test("all tools have unique deep links and searchable names", () => {
  const all = ids(" ");
  assert.equal(new Set(all).size, tools.length);
  for (const tool of tools) {
    assert.ok(categories.some((c) => c.id === tool.category));
    assert.equal(ids(tool.name)[0], tool.id);
    assert.equal(ids(tool.id)[0], tool.id);
  }
  assert.deepEqual(ids(""), all);
});

test("tool discovery combines terms across aliases, details and export formats", () => {
  assert.deepEqual(ids("  倒计时  "), ["timer"]);
  assert.deepEqual(ids("  ｈ５　广告  "), ["playable"]);
  assert.deepEqual(ids("pOLybuzz"), ["chat-simulator"]);
  assert.deepEqual(ids("取色 PNG"), ["palette"]);
  assert.deepEqual(ids("透明  mOv"), ["chat-simulator", "choices"]);
  assert.deepEqual(ids("CSV 识别"), ["smart"]);
  assert.deepEqual(ids("应用模拟对话 取色"), []);
  assert.deepEqual(ids("<script>"), []);
  assert.equal(ids("重命名")[0], "rename");
});

test("stored lists keep only unique tool IDs and recover from invalid JSON", () => {
  for (const value of [null, "bad", "null", "{}", "false", '"palette"'])
    assert.deepEqual(readToolIds(value), []);
  assert.deepEqual(readToolIds(JSON.stringify([
    "timer", "chat", "timer", 4, "__proto__", "missing", "<a>", null,
  ])), ["timer", "chat"]);
});

test("recent tools are unique, most recent first and limited to four", () => {
  const original = ["rename", "palette", "mix", "timer"];
  const moved = rememberTool(original, "mix");
  assert.deepEqual(moved, ["mix", "rename", "palette", "timer"]);
  assert.deepEqual(rememberTool(moved, "choices"), ["choices", "mix", "rename", "palette"]);
  assert.deepEqual(rememberTool(original, "unknown"), original);
  assert.deepEqual(original, ["rename", "palette", "mix", "timer"]);
});
