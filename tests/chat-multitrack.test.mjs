import test from "node:test";
import assert from "node:assert/strict";
import { CHAT_DEFAULTS, buildChatSchedule, getChatFrame, normalizeChatProject } from "../src/chat-model.js";
import { chatTrackClips, planChatTrackEdit } from "../src/chat-multitrack.js";

test("old drafts retain their original sequential timing and persistent bubbles", () => {
  const schedule = buildChatSchedule();
  assert.equal(schedule.messages[0].start, CHAT_DEFAULTS.startHold);
  for (let index = 1; index < schedule.messages.length; index++)
    assert.equal(schedule.messages[index].start, schedule.messages[index - 1].end);
  assert.equal(getChatFrame(schedule, schedule.duration).completed.length, 4);
  assert.equal(schedule.duration, schedule.messages.at(-1).end + CHAT_DEFAULTS.endHold);
  assert.equal("timelineStart" in schedule.config.messages[0], false);
});

test("manual input and visible spans share a single seek model, including background", () => {
  const input = normalizeChatProject({
    ...CHAT_DEFAULTS, startHold: 0, endHold: 2, timelineBackgroundStart: 1, timelineBackgroundEnd: 3,
    messages: [
      { id: "l", side: "left", text: "first", hold: 1.2, timelineStart: 0, timelineHide: 3 },
      { id: "r", side: "right", text: "abcd", hold: 1.2, timelineStart: 0.5, timelineTyping: 2, timelineHide: 4 },
    ],
  });
  const s = buildChatSchedule(JSON.parse(JSON.stringify(input)));
  const c = chatTrackClips(s);
  assert.deepEqual(c.typing.map(x => [x.id, x.start, x.end]), [["r", 0.5, 2.5]]);
  assert.deepEqual(c.messages.map(x => [x.id, x.start, x.end]), [["l", 0, 3], ["r", 2.5, 4]]);
  assert.equal(getChatFrame(s, 0.9).backgroundVisible, false);
  assert.equal(getChatFrame(s, 1.5).inputText, "ab");
  assert.equal(getChatFrame(s, 1.5).backgroundVisible, true);
  assert.deepEqual(getChatFrame(s, 2.5).completed.map(m => m.id), ["l", "r"]);
  assert.deepEqual(getChatFrame(s, 3).completed.map(m => m.id), ["r"]);
  assert.equal(getChatFrame(s, 3).backgroundVisible, false);
  assert.deepEqual(getChatFrame(s, 4).completed, []);
});

test("dragging clips adjusts start, visibility and other tracks only as requested", () => {
  const s = buildChatSchedule();
  const { messages, typing, background } = chatTrackClips(s);
  const move = planChatTrackEdit(s, messages[0], "move", 0.5, { magnet: true, snap: false });
  assert.equal(move.fields.timelineStart, 1.5);
  assert.equal(move.following.length, 3);
  const trim = planChatTrackEdit(s, messages[0], "end", -1, { snap: false });
  assert.equal(trim.fields.timelineHide, Math.round((s.duration - 1) * 100) / 100);
  const input = planChatTrackEdit(s, typing[0], "end", 0.3, { snap: false });
  assert.equal(input.fields.timelineTyping, 1.47);
  const bg = planChatTrackEdit(s, background, "end", -1.5, { snap: false });
  assert.equal(bg.background, true);
  assert.equal(bg.end, Math.round((s.duration - 1.5) * 100) / 100);
});

test("edge snap hits a nearby edit point and outgoing typing does not overlap", () => {
  const s = buildChatSchedule({
    ...CHAT_DEFAULTS, messages: [
      { id: "r1", side: "right", text: "ABC", timelineStart: 1, timelineTyping: 2 },
      { id: "r2", side: "right", text: "DEF", timelineStart: 2, timelineTyping: 1 },
    ],
  });
  const clips = chatTrackClips(s);
  assert.equal(s.messages[1].start, 3);
  const edit = planChatTrackEdit(s, clips.messages[0], "end", -(s.duration - 4.05), { snap: true, threshold: 0.15 });
  assert.equal(edit.fields.timelineHide, 4);
});
