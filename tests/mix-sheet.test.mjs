import assert from "node:assert/strict";
import test from "node:test";
import { readMixSheet, writeMixSheet, sheetExample, buildSheetPlan } from "../src/mix-sheet-model.js";
import { mixClipOffset, mixSeamAmount } from "../src/mix-model.js";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pool = ["intro.mp4", "story.mp4", "end-DE.mp4", "end-FR.mp4", "end-ES.mp4"].map((name, id) =>
  ({ name, id, selected: true, start: 0, end: 1.5, volume: 1 }));
const success = items => new Map(items.map(({ id, key }) => [id, { key, blob: "video" }]));

test("N01: quoted filenames, BOM, reordered TSV headers, optional tail and CSV roundtrip", () => {
  const rows = readMixSheet('\uFEFFbody\tlanguage\tid\thook\r\nstory.mp4\tde\t01\tintro.mp4\r\n');
  assert.deepEqual(rows[0], { ...sheetExample(1)[0], language: "de", tail: "" });
  assert.equal(buildSheetPlan(rows, pool, {})[0].clips.length, 2);
  rows[0].hook = 'one,"two".mp4';
  rows[0].tail = "+test.mp4";
  assert.deepEqual(readMixSheet(writeMixSheet(rows)), rows);
  assert.throws(() => readMixSheet("序号,语言\n1,DE"), /片头/);
  assert.throws(() => readMixSheet("序号,语言,片头,正片\n1,DE,a,\"b"), /引号/);
  assert.throws(() => readMixSheet(writeMixSheet(sheetExample(51))), /50/);
});

test("N01: a missing file on row 8 does not stop 14 other jobs and does not renumber them", () => {
  const rows = sheetExample(15);
  rows[7].body = "missing.mp4";
  const plan = buildSheetPlan(rows, pool, {});
  assert.equal(plan.filter(j => j.status === "ready").length, 14);
  assert.match(plan[7].message, /missing.mp4/);
  assert.equal(plan[8].name, "QS_混剪_ES_09.mp4");
  assert.equal(plan[9].duration, 4.5);
  assert.equal(plan[0].clips[2].name, "end-DE.mp4");
});

test("N01: duplicate output identities, ambiguous files and bad language cannot silently match", () => {
  const rows = sheetExample();
  rows[1].language = "de";
  rows[1].number = "1";
  rows[2].language = "tmp/foo";
  const plan = buildSheetPlan(rows, [...pool, pool[0]], {});
  assert.match(plan[0].message, /重复/);
  assert.match(plan[1].message, /同名/);
  assert.match(plan[2].message, /语言/);
  assert.ok(plan.every(j => j.status === "invalid"));
});

test("N02: replacing the French tail updates only 5 of 15 jobs even with the same filename", () => {
  const rows = sheetExample(15);
  const done = success(buildSheetPlan(rows, pool, {}));
  const after = pool.map(c => c.name === "end-FR.mp4" ? { ...c, id: 342 } : c);
  const current = buildSheetPlan(rows.reverse(), after, {}, done);
  assert.equal(current.filter(j => j.status === "changed").length, 5);
  assert.ok(current.every(j => j.name.includes("FR") ? j.status === "changed" && !j.result : j.result));
  assert.ok(buildSheetPlan(rows, pool, { fps: 24 }, done).every(j => j.status === "changed"));
  assert.ok(buildSheetPlan(rows, pool, {}, done).every(j => j.status === "done"));
  assert.equal(buildSheetPlan(rows, pool.slice(1), {}, done)[0].result, null);
});

test("preview and export use both hook-body and body-tail cuts", () => {
  const clips = [pool[0], { ...pool[1], start: 0.5 }, pool[2]];
  assert.equal(mixClipOffset(clips, 2), 2.5);
  assert.equal(mixSeamAmount(2.5, clips, 0.1), 1);
  assert.equal(mixSeamAmount(1.5, clips, 0.1), 1);
  assert.equal(mixSeamAmount(2.0, clips, 0.1), 0);
});

const cli = fileURLToPath(new URL("../cli/frame.mjs", import.meta.url));
const call = (args, input) => {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8" });
  return { code: result.status, ...JSON.parse(result.stdout) };
};
test("CLI: discoverable contract, JSON stdin, predictable exit codes and no path traversal", () => {
  assert.ok(call(["describe"]).commands.render);
  const template = call(["template", "--rows", "3"]);
  assert.equal(template.rows.length, 3);
  const media = mkdtempSync(join(tmpdir(), "frame-cli-"));
  try {
    template.rows[0].hook = "../private.mp4";
    const result = call(["plan", "--media", media, "--sheet", "-"], JSON.stringify(template));
    assert.equal(result.code, 2);
    assert.equal(result.summary.invalid, 3);
    assert.equal(call(["render", "--media", media, "--sheet", "-"], "[]").code, 1);
  } finally { rmSync(media, { recursive: true, force: true }); }
});

const available = ["ffmpeg", "ffprobe"].every(tool => spawnSync(tool, ["-version"]).status === 0);
test("CLI: encode, resume, change input, protect user-edited files and inspect", { skip: !available }, () => {
  const root = fileURLToPath(new URL("../local-media/", import.meta.url));
  mkdirSync(root, { recursive: true });
  const media = mkdtempSync(join(root, "frame-media-"));
  const out = join(media, "outputs");
  try {
    for (const [name, color] of [["intro", "red"], ["story", "blue"], ["end-DE", "green"], ["next", "white"]]) {
      const r = spawnSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i",
        `color=c=${color}:size=180x320:rate=24:duration=0.5`, "-c:v", "libx264", join(media, name + ".mp4")]);
      assert.equal(r.status, 0);
    }
    const args = ["--sheet", "-", "--media", media, "--out", out, "--size", "180x320", "--fps", "24"];
    const rows = sheetExample(1);
    const render = (...extra) => call(["render", ...args, ...extra], JSON.stringify(rows));
    const first = render();
    assert.equal(first.summary?.rendered, 1, JSON.stringify(first));
    assert.equal(render().summary.unchanged, 1);
    rows[0].tail = "next.mp4";
    assert.equal(render().code, 2);
    assert.equal(render("--update").summary.updated, 1);
    const checked = call(["check", "--media", out, "--size", "180x320", "--kbps", "0", "--allow-silent"]);
    assert.equal(checked.passed, 1);
    assert.ok(Math.abs(checked.files[0].metadata.duration - 1.5) < 0.05);
    const resultPath = join(out, "Frame_DE_01.mp4");
    writeFileSync(resultPath, "manual edit");
    assert.equal(render("--update").summary.conflict, 1);
    assert.equal(readFileSync(resultPath, "utf8"), "manual edit");
  } finally { rmSync(media, { recursive: true, force: true }); }
});
