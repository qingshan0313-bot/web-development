import test from "node:test";
import assert from "node:assert/strict";
import { runPlayable } from "../src/playable-runtime.js";
import { runInNewContext } from "node:vm";

function events(object = {}, rejects = []) {
  const handlers = new Map();
  return Object.assign(object, {
    addEventListener(type, handler) {
      if (rejects.includes(type)) throw new Error("unsupported event");
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(handler);
    },
    removeEventListener(type, handler) { handlers.get(type)?.delete(handler); },
    fire(type, detail) { for (const handler of handlers.get(type) || []) handler(detail); },
    count(type) { return handlers.get(type)?.size || 0; },
  });
}
function harness({ loading = false, rejects = [], sdk = true, isViewable = true, hostname = "127.0.0.1", navigator = {} } = {}) {
  const jobs = new Map(), opened = [], covers = [];
  let now = 0, seq = 0, mounts = 0, ui, state = loading ? "loading" : "default";
  let bridgeFails = false, href = "";
  const bridge = events({
    getState: () => state,
    isViewable: () => isViewable,
    open: (url) => { if (bridgeFails) throw new Error("host failed"); opened.push(url); },
  }, rejects);
  const window = events({
    mraid: sdk ? bridge : undefined,
    setTimeout(fn, ms) { const id = ++seq; jobs.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { jobs.delete(id); },
  });
  const document = events({
    hidden: false,
    getElementById: () => ({ replaceWith() {} }),
    createElement: () => {
      const cover = {
        hidden: false, style: {}, isConnected: false, src: "",
        getAttribute(k) { return this[k]; },
        removeAttribute(k) { this[k] = ""; },
        remove() { this.isConnected = false; },
      };
      covers.push(cover);
      return cover;
    },
  });
  const location = { hostname, protocol: "https:", get href() { return href; }, set href(v) { href = v; } };
  runInNewContext("(" + runPlayable.toString() + ")(mount)", {
    window, document, location, navigator, URL, performance: { now: () => now },
    mount(value) { ui = value; mounts++; },
  });
  return {
    bridge, window, document, jobs, opened, covers, location,
    state(value) { state = value; },
    bridgeError(value) { bridgeFails = value; },
    get ui() { return ui; }, get mounts() { return mounts; },
    tap(trusted = true, type = "click") {
      const event = { isTrusted: trusted, canceled: false, preventDefault() { this.canceled = true; }, stopImmediatePropagation() {} };
      document.fire(type, event);
      return event;
    },
    tick(ms) {
      const end = now + ms;
      while (true) {
        const next = [...jobs].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at;
        jobs.delete(next[0]);
        next[1].fn();
      }
      now = end;
    },
  };
}
function player({ fail = "", frame = false } = {}) {
  const callbacks = new Map(), canceled = [];
  let frameIndex = 0;
  const p = events({
    src: "clip", paused: true, ended: false, currentTime: 0, playCount: 0, loadCount: 0,
    parentElement: { append(img) { img.isConnected = true; } },
    play() {
      this.playCount++;
      if (fail) return Promise.reject({ name: fail });
      this.paused = false;
      this.onplaying?.();
      this.fire("playing");
      return Promise.resolve();
    },
    pause() { this.paused = true; },
    load() { this.loadCount++; this.currentTime = 0; },
    getAttribute(k) { return this[k]; },
    setAttribute(k, value) { this[k] = value; },
    callbacks, canceled,
    failWith(reason) { fail = reason; },
  });
  if (frame) {
    p.requestVideoFrameCallback = (fn) => { const id = ++frameIndex; callbacks.set(id, fn); return id; };
    p.cancelVideoFrameCallback = (id) => canceled.push(id);
  }
  return p;
}

test("a loading bridge cannot mount early and missed ready events recover once state transitions", () => {
  const h = harness({ loading: true });
  h.tick(1000);
  assert.equal(h.mounts, 0);
  h.state("default");
  h.tick(250);
  h.bridge.fire("ready");
  assert.equal(h.mounts, 1);
  assert.equal(h.jobs.size, 0);
});

test("a bridge rejecting an optional exposure event still handles its supported lifecycle", () => {
  const h = harness({ rejects: ["exposureChange"], isViewable: false });
  assert.equal(h.mounts, 0);
  h.bridge.fire("viewableChange", true);
  assert.equal(h.mounts, 1);
  h.bridge.fire("stateChange", "hidden");
  assert.equal(h.tap().canceled, true);
});

test("zero exposure pauses media; positive exposure cannot override hidden host state", () => {
  const h = harness(), p = player();
  h.ui.track(p);
  p.play();
  h.bridge.fire("exposureChange", 0);
  assert(p.paused);
  h.bridge.fire("stateChange", "hidden");
  h.bridge.fire("exposureChange", 70);
  assert(p.paused);
  h.bridge.fire("stateChange", "default");
  assert(!p.paused);
});

test("browser freeze and BFCache moves pause the ad, then resume without mounting twice", () => {
  const h = harness(), p = player();
  h.ui.track(p);
  p.play();
  h.document.fire("freeze");
  assert(p.paused);
  h.window.fire("pagehide", { persisted: true });
  h.document.fire("resume");
  assert(p.paused);
  h.window.fire("pageshow", { persisted: true });
  assert.equal(p.playCount, 2);
  assert.equal(h.mounts, 1);
});

test("timer preserves remaining visible time and ignores callback from its pre-hide scheduling", () => {
  const h = harness();
  let fired = 0;
  h.ui.setTimeout(() => fired++, 100);
  const stale = [...h.jobs.values()][0].fn;
  h.tick(30);
  h.bridge.fire("viewableChange", false);
  h.tick(500);
  h.bridge.fire("viewableChange", true);
  stale();
  assert.equal(fired, 0);
  h.tick(69);
  assert.equal(fired, 0);
  h.tick(1);
  assert.equal(fired, 1);
});

test("clearTimeout works for paused jobs created while hidden", () => {
  const h = harness();
  let fired = 0;
  h.bridge.fire("viewableChange", false);
  const canceled = h.ui.setTimeout(() => fired++, 50);
  h.ui.clearTimeout(canceled);
  h.ui.setTimeout(() => fired++, -100);
  h.tick(500);
  h.bridge.fire("viewableChange", true);
  h.tick(100);
  assert.equal(fired, 1);
});

test("non-BFCache teardown stops media and clears pending work and handlers", () => {
  const h = harness(), p = player();
  h.ui.track(p);
  p.play();
  h.ui.setTimeout(() => assert.fail("disposed job ran"), 50);
  h.window.fire("pagehide", { persisted: false });
  assert(p.paused);
  assert.equal(h.jobs.size, 0);
  assert.equal(h.document.count("click"), 0);
  assert.equal(h.bridge.count("viewableChange"), 0);
  assert.equal(p.count("playing"), 0);
  h.window.fire("pageshow", {});
  assert.equal(p.playCount, 1);
});

test("late play event is suppressed while hidden and did not create a new resume item", () => {
  const h = harness(), p = player();
  h.ui.track(p);
  h.bridge.fire("viewableChange", false);
  p.play();
  assert(p.paused);
  h.bridge.fire("viewableChange", true);
  assert.equal(p.playCount, 1);
});

test("playing media is not resurrected after its source is replaced while hidden", () => {
  const h = harness(), p = player();
  h.ui.track(p);
  p.play();
  h.bridge.fire("viewableChange", false);
  p.src = "new-source";
  h.bridge.fire("viewableChange", true);
  assert(p.paused);
  assert.equal(p.playCount, 1);
});

test("renderer may track its looping background without a duplicate resume call", () => {
  const h = harness(), p = player();
  h.ui.loopVideo(p, "clip", "poster");
  h.ui.track(p);
  assert.equal(p.playCount, 1);
  h.bridge.fire("viewableChange", false);
  h.bridge.fire("viewableChange", true);
  assert.equal(p.playCount, 2);
  assert.equal(p.getAttribute("webkit-playsinline"), "");
});

test("NotAllowedError holds the poster without reload loops until a trusted touch ends", async () => {
  const h = harness(), p = player({ fail: "NotAllowedError" });
  h.ui.loopVideo(p, "clip", "poster");
  await Promise.resolve();
  await Promise.resolve();
  h.tick(10000);
  h.tap(false, "touchend");
  assert.equal(p.playCount, 1);
  assert.equal(p.loadCount, 0);
  assert.equal(h.covers[0].hidden, false);
  p.failWith("");
  h.tap(true, "touchend");
  assert.equal(p.playCount, 2);
  assert.equal(h.covers[0].hidden, true);
});

test("animated fallback without a poster has its source detached when the ad is hidden", async () => {
  const h = harness(), p = player({ fail: "NotSupportedError" });
  h.ui.loopVideo(p, "clip", "", "fallback");
  await Promise.resolve();
  await Promise.resolve();
  const cover = h.covers[0];
  assert.equal(cover.src, "fallback");
  assert(p.hidden);
  h.bridge.fire("viewableChange", false);
  assert.equal(cover.src, "");
  assert(cover.hidden);
  h.bridge.fire("viewableChange", true);
  assert.equal(cover.src, "fallback");
  assert(!cover.hidden);
});

test("a stalled background retries only twice then stops its watchdog", () => {
  const h = harness(), p = player();
  h.ui.loopVideo(p, "clip", "poster");
  h.tick(40000);
  assert.equal(p.playCount, 3);
  assert.equal(p.loadCount, 2);
  assert.equal(h.jobs.size, 0);
  assert.equal(p.hidden, true);
  assert.equal(h.covers[0].hidden, false);
});

test("hide cancels pending video frame reveal and stale decoded frames cannot replace a poster", () => {
  const h = harness(), p = player({ frame: true });
  h.ui.loopVideo(p, "clip", "poster");
  const [id, oldFrame] = [...p.callbacks][0];
  h.bridge.fire("viewableChange", false);
  assert.deepEqual(p.canceled, [id]);
  h.bridge.fire("viewableChange", true);
  oldFrame();
  assert.equal(h.covers[0].hidden, false);
  [...p.callbacks].at(-1)[1]();
  assert.equal(h.covers[0].hidden, true);
});

test("CTA refuses untrusted clicks, unsafe URL schemes and embedded credentials", () => {
  const h = harness();
  h.tap(false);
  assert.equal(h.ui.open("https://example.com"), false);
  h.tap();
  for (const url of ["mailto:hi@example.com", "http://example.com", "//example.com",
    "https://user:abc@example.com", "https://"]) assert.equal(h.ui.open(url), false);
  assert.equal(h.ui.open("https://example.com"), true);
  assert.deepEqual(h.opened, ["https://example.com/"]);
});

test("a failing bridge does not break CTA and successful double taps are debounced", () => {
  const h = harness();
  h.tap();
  h.bridgeError(true);
  assert.equal(h.ui.open("https://example.com"), false);
  h.bridgeError(false);
  assert.equal(h.ui.open("https://example.com"), true);
  assert.equal(h.ui.open("https://example.com"), false);
  h.tick(601);
  assert.equal(h.ui.open("https://example.com"), true);
  assert.equal(h.opened.length, 2);
});

test("mobile devices never open the known incompatible app store, but HTTPS web routes still work", () => {
  const ios = harness({ navigator: { userAgent: "Macintosh", platform: "MacIntel", maxTouchPoints: 5 } });
  ios.tap();
  assert.equal(ios.ui.open("https://play.google.com/store/apps/details?id=app"), false);
  assert.equal(ios.ui.open("https://apps.apple.com/us/app/example"), true);
  const android = harness({ navigator: { userAgent: "Linux; Android 13" } });
  android.tap();
  assert.equal(android.ui.open("https://apps.apple.com/us/app/example"), false);
  assert.equal(android.ui.open("https://example.com/landing"), true);
});
