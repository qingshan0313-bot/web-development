import test from "node:test";
import assert from "node:assert/strict";
import { fileSequence, smartSelection, smartCsv, buildSmartNames } from "../src/smart-model.js";
import {
  inspectBatch, expectedSequence, nearBlack, preflightDefaults, sameContent, preflightCsv,
} from "../src/preflight-model.js";
import {
  languageFiles, replaceSubtitleText, shiftSubtitles, subtitleIssues, subtitleFile,
} from "../src/subtitle-model.js";

const video = (name, extra = {}) => ({
  file: new File(["123"], name), group: name, frames: [], note: "",
  metadata: { width: 1080, height: 1920, duration: 10, audio: true, bitrate: 5000, fps: 30, ...extra },
});

test("inclusive bitrate tolerance, duration and resolution checks use measured metadata", () => {
  const items = [video("01.mp4", { bitrate: 4000 }), video("02.mp4", { bitrate: 6000 }),
    video("03.mp4", { bitrate: 6001, duration: 11, width: 720, audio: false })];
  const { rows, passed } = inspectBatch(items, { ...preflightDefaults, duration: 10 });
  assert.equal(passed.length, 2);
  assert.equal(rows[2].issues.length, 4);
  assert.match(rows[2].issues.join(), /缺少音轨/);
  assert.equal(inspectBatch(items, { ...preflightDefaults, bitrate: 0, resolution: "", requireAudio: false }).passed.length, 3);
});

test("unknown track metadata cannot pass required checks, broken clips are reported", () => {
  const { rows, passed } = inspectBatch([video("clip.mov", { audio: null, bitrate: null }),
    { file: new File([], "bad"), error: "无法读取" }], preflightDefaults);
  assert.equal(passed.length, 0);
  assert.match(rows[0].issues.join(), /无法确认音轨/);
  assert.deepEqual(rows[1].issues, ["无法读取"]);
});

test("duplicate detection checks even the last byte, accepts cancellation and reassigns after removal", async () => {
  const base = new Uint8Array(1024 * 1024);
  const a = new File([base, "a"], "01.mp4"), b = new File([base, "b"], "02.mp4");
  assert.equal(await sameContent(a, new File([a], "copy.mp4")), true);
  assert.equal(await sameContent(a, b), false);
  await assert.rejects(sameContent(a, b, AbortSignal.abort()), { name: "AbortError" });
  const entries = [video("01.mp4"), { ...video("02.mp4"), group: "01.mp4" }];
  assert.equal(inspectBatch(entries, preflightDefaults).passed.length, 1);
  assert.equal(inspectBatch(entries.slice(1), preflightDefaults).passed.length, 1);
});

test("sequences handle Frame templates and full-width numbers without guessing embedded dimensions", () => {
  assert.equal(fileSequence("DE_261219_QS_013_FAL_9_16_v1.mp4"), 13);
  assert.equal(fileSequence("261219_QS_14_MAL_9_16.mp4"), 14);
  assert.equal(fileSequence("剪辑-００３.webm"), 3);
  assert.equal(fileSequence("1080x1920.mp4"), null);
  assert.equal(fileSequence("14.mov"), 14);
  assert.deepEqual(expectedSequence("１ 至 ３"), [1, 2, 3]);
  assert.throws(() => expectedSequence("99-1"));
  assert.throws(() => expectedSequence("0-999999"));
});

test("missing IDs, collisions, outliers and unnumbered files are distinct", () => {
  const entries = ["1", "2", "02", "7", "无序号"].map(n => video(n + ".mp4"));
  const { rows, missing, passed } = inspectBatch(entries, { ...preflightDefaults, range: "1-4" });
  assert.deepEqual(missing, [3, 4]);
  assert.equal(passed.length, 1);
  assert.match(rows[1].issues[0], /重复/);
  assert.match(rows[2].issues[0], /重复/);
  assert.match(rows[3].issues[0], /超出/);
  assert.match(rows[4].issues[0], /未找到/);
});

test("near-black samples are warnings only when requested", () => {
  assert.equal(nearBlack([0, 0, 0, 255]), true);
  assert.equal(nearBlack([255, 0, 0, 255]), false);
  const sample = { ...video("a"), frames: [{ label: "结尾", dark: true }] };
  assert.match(inspectBatch([sample], preflightDefaults).rows[0].issues[0], /结尾/);
  assert.equal(inspectBatch([sample], { ...preflightDefaults, checkDark: false }).passed.length, 1);
});

test("manual rework notes block handoff and CSV escapes formulas, quotes and missing files", () => {
  const entry = { ...video("=危险.mp4"), note: ' +1,"结尾"' };
  const { rows, passed } = inspectBatch([entry], preflightDefaults);
  assert.equal(passed.length, 0);
  const csv = preflightCsv(rows, [11]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"'=危险.mp4"/);
  assert.match(csv, /"' \+1,""结尾"""/);
  assert.match(csv, /"11","漏号"/);
});

test("sequence gaps survive handoff, partial naming, language cycles and CSV", () => {
  const files = ["01.mp4", "03.mp4", "11.mp4"].map((originalName, id) => ({ originalName, id }));
  const opts = { template: "{country}_{sequence}", useFileSequence: true, start: 7,
    countryCycle: { enabled: true, codes: ["DE", "FR", "ES"] } };
  assert.deepEqual(buildSmartNames(files, opts).map(e => e.name), ["DE_01.mp4", "ES_03.mp4", "FR_11.mp4"]);
  assert.match(smartCsv(files, opts), /"03.mp4","ES_03.mp4","ES"/);
  assert.throws(() => buildSmartNames([files[0], files[0]], opts), /重复/);
  assert.throws(() => buildSmartNames([{ originalName: "clip.mp4" }], opts), /缺失/);
  assert.equal(buildSmartNames(files, { ...opts, useFileSequence: false })[1].sequence, 8);
});

test("range selection supports the 11,12 exception, rejects invalid IDs without partial changes", () => {
  const ids = [10, 11, 12, 13, 14];
  assert.deepEqual(smartSelection("11，12", ids, true), [true, false, false, true, true]);
  assert.deepEqual(smartSelection("10-11、14", ids), [true, true, false, false, true]);
  assert.throws(() => smartSelection("11-9", ids));
  assert.throws(() => smartSelection("11,20", ids, true), /找不到/);
  assert.throws(() => smartSelection("", ids));
});

const cues = [{ start: "00:00:00,100", end: "1", text: "一" }, { start: "1.5", end: "2", text: "二" }];
test("subtitle offsets support signed milliseconds and subranges without moving earlier cues", () => {
  const shifted = shiftSubtitles(cues, -500, 2, 2);
  assert.deepEqual(shifted[0], cues[0]);
  assert.equal(shifted[1].start, "00:00:01.000");
  assert.equal(shiftSubtitles(cues, 201)[0].start, "00:00:00.301");
  assert.throws(() => shiftSubtitles(cues, -501, 2), /重叠/);
  assert.throws(() => shiftSubtitles(cues, -101), /以前/);
  assert.throws(() => shiftSubtitles(cues, 300, 3));
  assert.equal(cues[1].start, "1.5");
});

test("invalid cues are identified before SRT export", () => {
  assert.deepEqual(subtitleIssues(cues), ["", ""]);
  for (const patch of [{ start: "abc" }, { end: "0" }, { text: " " }, { text: "a\n\nb" }])
    assert.ok(subtitleIssues([{ ...cues[0], ...patch }])[0]);
});

test("single and multilingual subtitles preserve each timing and reject missing or uneven rows", async () => {
  const translated = replaceSubtitleText(cues, "Hallo\\nWelt\r\nTschüss\r\n");
  assert.equal(translated[0].text, "Hallo\nWelt");
  assert.equal(translated[1].start, cues[1].start);
  assert.match(await subtitleFile(translated).text(), /00:00:00,100 --> 00:00:01,000/);
  assert.throws(() => replaceSubtitleText(cues, "one"));
  assert.throws(() => replaceSubtitleText(cues, "\nsecond"));
  const versions = languageFiles(cues, "de\tFR\tES\nHallo\tSalut\tHola\nJa\tOui\tSí");
  assert.deepEqual(versions.map(v => v.name), ["Frame_字幕_DE.srt", "Frame_字幕_FR.srt", "Frame_字幕_ES.srt"]);
  assert.match(await versions[2].blob.text(), /00:00:01,500 --> 00:00:02,000\nSí/);
  assert.throws(() => languageFiles(cues, "de\tDE\nA\tB\nC\tD"));
  assert.throws(() => languageFiles(cues, "DE\tFR\nA\tB\nC\t"));
  assert.equal(cues[0].text, "一");
});
