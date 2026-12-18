import assert from "node:assert/strict";
import test from "node:test";
import { playableTemplateMatches as match } from "../src/playable-editor.js";

test("template search matches full-width English, Chinese synonyms, groups and multiple words", () => {
  assert.ok(match("  ＣＡＬＬ ", "角色来电", "短对话与来电", "incoming-call"));
  assert.ok(match("卡片 解谜", "三张线索卡", "线索与挑战", "clue-cards"));
  assert.ok(match("日文 输入", "日文聊天", "日文剧情", "rin"));
  assert.ok(match("视频 互动", "剧情互动", "视频互动", "story"));
  assert.ok(match("新模板", "新模板", "其他", "unlisted"));
  assert.equal(match("来电 卡片", "角色来电", "短对话与来电", "incoming-call"), false);
});
