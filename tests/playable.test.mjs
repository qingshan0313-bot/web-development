import test from "node:test";
import assert from "node:assert/strict";
import { buildScene, sceneLabels } from "../src/playable-scene.js";
import { Script } from "node:vm";

for (const mode of ["branch", "rin"]) {
  test("Standalone Japanese playable: " + mode, () => {
    const config = {
      mode,
      voices: [],
      brand: "Test</script><script>alert(1)</script>",
      art: "data:image/jpeg;base64,AA==",
    };
    const html = buildScene(config);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    assert.doesNotThrow(() => new Script(scripts[0][1]));
    assert.ok(!html.includes("Test</script>"));
    assert.ok(!html.includes("local-media/"));
    assert.equal(html.includes("あいうえお"), mode === "rin");
    assert.ok(sceneLabels[mode].cta);
    assert.ok(
      !buildScene({ ...config, preview: true }).includes('src="mraid.js"'),
    );
  });
}

import { runPlayable } from "../src/playable-runtime.js";
import { runInNewContext } from "node:vm";

test("MRAID waits for ready and visibility, pauses audio and timers, gates CTA", () => {
  const listeners = {},
    calls = [],
    jobs = new Map();
  let now = 0,
    state = "loading",
    ui,
    mounts = 0;
  const media = {
    src: "track",
    paused: false,
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
  };
  const host = {
    addEventListener: (k, fn) => {
      listeners[k] = fn;
    },
    mraid: {
      getState: () => state,
      isViewable: () => false,
      addEventListener: (k, fn) => {
        listeners[k] = fn;
      },
      open: (url) => calls.push(url),
    },
    setTimeout(fn, ms) {
      jobs.set(fn, ms);
      return fn;
    },
    clearTimeout: (fn) => jobs.delete(fn),
  };
  const doc = {
    hidden: false,
    addEventListener: host.addEventListener,
    getElementById: () => ({ replaceWith() {} }),
  };
  runInNewContext("(" + runPlayable.toString() + ")(mount)", {
    window: host,
    document: doc,
    performance: { now: () => now },
    mount(api) {
      mounts++;
      ui = api;
      api.track(media);
    },
  });
  assert.equal(mounts, 0);
  state = "default";
  listeners.ready();
  listeners.ready();
  assert.equal(mounts, 0);
  listeners.viewableChange(true);
  assert.equal(mounts, 1);
  ui.open("unwanted");
  assert.deepEqual(calls, []);
  listeners.click({ isTrusted: true });
  ui.setTimeout(() => {}, 900);
  now = 200;
  listeners.viewableChange(false);
  assert(media.paused);
  assert.equal(jobs.size, 0);
  ui.open("hidden");
  listeners.stateChange("hidden");
  listeners.viewableChange(true);
  assert(media.paused);
  now = 3000;
  listeners.stateChange("default");
  assert(!media.paused);
  assert.deepEqual([...jobs.values()], [700]);
  listeners.pagehide();
  assert(media.paused);
  doc.hidden = true;
  listeners.pageshow();
  assert(media.paused);
  doc.hidden = false;
  listeners.visibilitychange();
  assert(!media.paused);
  ui.open("https://example.org/");
  assert.deepEqual(calls, ["https://example.org/"]);
});

test("Opt-in portrait runtime is shared by preview and standalone export", () => {
  const motion = { strength: .65, mouth: .75, x: 50, y: 43, width: 16 };
  const config = { mode: "branch", voices: [], art: "data:image/png;base64,AA==" };
  for (const preview of [true, false]) {
    const html = buildScene({ ...config, motion, preview });
    assert.ok(html.includes("function portraitMotion"));
    assert.ok(html.includes(JSON.stringify(motion)));
    assert.doesNotThrow(() => new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]));
  }
  assert.ok(!buildScene(config).includes("function portraitMotion"));
  assert.ok(!buildScene({ ...config, motion: { strength: 0, mouth: 0 } }).includes("function portraitMotion"));
});
