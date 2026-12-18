// Serialized into each ad. The host supplies the MRAID bridge, never fetch it.
export function runPlayable(mount) {
  let ready = false, mounted = false, active = false, disposed = false;
  let pageHidden = false, frozen = false, hostHidden = false;
  let viewable = true, exposure = null, interacted = false, openAfter = 0;
  let readinessCheck;
  const sdk = window.mraid;
  const timers = new Set(), plainMedia = new Map(), loops = new Map(), resume = new Map();
  const listeners = [];

  function bind(target, event, fn, options) {
    if (typeof target?.addEventListener !== "function") return false;
    try {
      target.addEventListener(event, fn, options);
      listeners.push(() => target.removeEventListener?.(event, fn, options));
      return true;
    } catch {
      // Older bridge implementations can reject event names they do not support.
      return false;
    }
  }
  function stateOf(bridge = sdk) {
    try { return bridge?.getState?.(); } catch { return undefined; }
  }
  function pause(el) {
    try { el.pause(); } catch {}
  }
  function play(el, fail = () => {}) {
    try {
      const result = el.play();
      if (result && typeof result.then === "function") result.then(undefined, fail);
    } catch (error) { fail(error); }
  }
  function sourceOf(el) { return el.getAttribute?.("src") || el.currentSrc || el.src || ""; }
  function schedule(job) {
    if (!active || job.id != null) return;
    const version = ++job.version;
    job.since = performance.now();
    job.id = window.setTimeout(() => {
      if (job.version !== version) return;
      job.id = null;
      if (active && timers.delete(job)) job.fn();
    }, job.ms);
  }
  function stopTimer(job, keepRemaining) {
    if (job.id == null) return;
    window.clearTimeout(job.id);
    job.id = null;
    job.version++;
    if (keepRemaining)
      job.ms = Math.max(0, job.ms - Math.max(0, performance.now() - job.since));
  }
  function stop() {
    for (const job of timers) stopTimer(job, true);
    for (const [el] of plainMedia) {
      if (!el.paused && !el.ended) resume.set(el, sourceOf(el));
      pause(el);
    }
    for (const loop of loops.values()) loop.hide();
  }
  function dispose() {
    disposed = true;
    window.clearTimeout(readinessCheck);
    for (const fn of listeners.splice(0)) {
      try { fn(); } catch {}
    }
    for (const job of timers) stopTimer(job, false);
    timers.clear();
    for (const [el, cleanup] of plainMedia) {
      cleanup();
      pause(el);
    }
    for (const loop of loops.values()) loop.dispose();
    plainMedia.clear();
    loops.clear();
    resume.clear();
  }
  function sync() {
    const show = !disposed && ready && !hostHidden && (exposure ?? viewable)
      && !document.hidden && !pageHidden && !frozen;
    if (show === active) return;
    active = show;
    if (!active) {
      stop();
      return;
    }
    if (!mounted) {
      mounted = true;
      const template = document.getElementById("creative");
      if (!template) return;
      template.replaceWith(template.content);
      mount(api);
    } else {
      const pausedMedia = [...resume];
      resume.clear();
      for (const [el, src] of pausedMedia)
        if (src && sourceOf(el) === src && !el.ended && plainMedia.has(el)) play(el);
      for (const loop of loops.values()) loop.show();
    }
    for (const job of timers) schedule(job);
  }
  function track(el) {
    if (!el || plainMedia.has(el) || loops.has(el)) return;
    // A pending play promise can still dispatch playing after the ad was hidden.
    const guard = () => { if (!active || disposed) pause(el); };
    el.addEventListener?.("playing", guard);
    plainMedia.set(el, () => el.removeEventListener?.("playing", guard));
    if (!active) {
      if (!el.paused && !el.ended) resume.set(el, sourceOf(el));
      pause(el);
    }
  }
  function loopVideo(video, source, poster, animation) {
    if (!video?.parentElement || !source || loops.has(video)) return;
    const cleanup = plainMedia.get(video);
    if (cleanup) {
      cleanup();
      plainMedia.delete(video);
      resume.delete(video);
    }
    const art = video.parentElement;
    const cover = document.createElement("img");
    cover.alt = "";
    cover.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:inherit;pointer-events:none";
    if (poster) {
      cover.src = poster;
      art.append(cover);
      video.poster = poster;
    }
    let usingAnimation = false, waitingForTap = false, held = false;
    let watch, paint, version = 0, retries = 0;
    let last = 0, lastMotion = 0, steadySince = 0, pending = false;

    function cancelWork() {
      ++version;
      if (watch != null) window.clearTimeout(watch);
      if (paint != null) video.cancelVideoFrameCallback?.(paint);
      watch = paint = undefined;
      pending = false;
    }
    function setCover(src) {
      if (!src) {
        cover.hidden = true;
        cover.removeAttribute("src");
        return;
      }
      if (cover.getAttribute?.("src") !== src) cover.src = src;
      if (!cover.isConnected) art.append(cover);
      cover.hidden = false;
    }
    function markMovement() {
      if (Math.abs(video.currentTime - last) > .012) {
        last = video.currentTime;
        lastMotion = performance.now();
        if (lastMotion - steadySince >= 1200) retries = 0;
      }
    }
    function check(token) {
      if (token !== version || !active || usingAnimation) return;
      markMovement();
      if (video.error || performance.now() - lastMotion >= 2800) {
        recover(token);
      } else {
        watch = window.setTimeout(() => check(token), 800);
      }
    }
    function start(reload = false) {
      if (!active || usingAnimation || waitingForTap || held || pending) return;
      cancelWork();
      const token = version;
      pending = true;
      last = video.currentTime;
      lastMotion = steadySince = performance.now();
      video.hidden = false;
      if (poster) setCover(poster);
      if (reload) {
        try { video.load(); } catch {}
      }
      watch = window.setTimeout(() => check(token), 1500);
      play(video, (error) => {
        if (token !== version) return;
        pending = false;
        if (error?.name === "AbortError") return;
        recover(token, error?.name === "NotAllowedError");
      });
    }
    function recover(token, needTap = false) {
      if (token !== version || !active || usingAnimation) return;
      cancelWork();
      if (animation) {
        usingAnimation = true;
        setCover(animation);
        pause(video);
        video.hidden = true;
      } else if (needTap) {
        // Reloading does not grant autoplay permission. Retry on the next trusted touch.
        waitingForTap = true;
        setCover(poster);
      } else if (retries++ < 2) {
        start(true);
      } else {
        held = true;
        setCover(poster);
        pause(video);
        video.hidden = true;
      }
    }
    function wake(fromGesture = false) {
      if (usingAnimation || pending || !active || ((waitingForTap || held) && !fromGesture)) return;
      const reload = held;
      if (fromGesture) {
        waitingForTap = false;
        held = false;
      }
      if (reload || video.paused || video.ended) start(reload);
    }
    video.onplaying = () => {
      if (!active || usingAnimation || held) {
        pause(video);
        return;
      }
      pending = false;
      const token = version;
      const reveal = () => {
        if (active && token === version && !usingAnimation && !video.paused) cover.hidden = true;
      };
      if (typeof video.requestVideoFrameCallback === "function") {
        if (paint != null) video.cancelVideoFrameCallback?.(paint);
        paint = video.requestVideoFrameCallback(reveal);
      } else reveal();
    };
    video.ontimeupdate = () => {
      if (active && !usingAnimation) markMovement();
    };
    video.onerror = () => {
      // Ignore delayed errors from superseded loads or from a deliberate still fallback.
      if (!held && (video.error || pending)) recover(version);
    };
    video.onended = () => {
      if (!active || usingAnimation || held) return;
      try { video.currentTime = 0; } catch {}
      start();
    };
    video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.setAttribute("webkit-playsinline", "");
    video.preload = "auto";
    video.src = source;
    const controller = {
      wake,
      show() {
        if (usingAnimation) setCover(animation);
        else wake();
      },
      hide() {
        cancelWork();
        pause(video);
        if (usingAnimation) setCover(poster);
      },
      dispose() {
        this.hide();
        video.onplaying = video.ontimeupdate = video.onerror = video.onended = null;
        cover.remove?.();
      },
    };
    loops.set(video, controller);
    start();
  }
  function httpsTarget(value) {
    if (typeof value !== "string" || !/^https:\/\//i.test(value.trim())) return null;
    if (typeof URL === "function") {
      try {
        const url = new URL(value);
        if (url.protocol !== "https:" || url.username || url.password) return null;
        const device = typeof navigator === "object" ? navigator : {};
        const agent = device.userAgent || "";
        const apple = /iPhone|iPad|iPod/i.test(agent)
          || (device.platform === "MacIntel" && device.maxTouchPoints > 1);
        const android = /Android/i.test(agent);
        if ((apple && url.hostname === "play.google.com")
          || (android && ["apps.apple.com", "itunes.apple.com"].includes(url.hostname))) return null;
        return url.href;
      } catch { return null; }
    }
    return /^https:\/\/[^@\s/]+(?:[/?#]\S*)?$/i.test(value) ? value : null;
  }
  const api = {
    loopVideo,
    wakeVideo() {
      for (const loop of loops.values()) loop.wake(interacted && active);
    },
    track(...elements) { for (const el of elements) track(el); },
    get interacted() { return interacted && active; },
    setTimeout(fn, ms) {
      const job = { fn, ms: Math.max(0, Number(ms) || 0), version: 0, id: null };
      if (!disposed) {
        timers.add(job);
        schedule(job);
      }
      return job;
    },
    clearTimeout(job) {
      if (timers.delete(job)) stopTimer(job, false);
    },
    open(url) {
      if (!active || !interacted || performance.now() < openAfter) return false;
      const target = httpsTarget(url);
      if (!target) return false;
      const bridge = window.mraid;
      try {
        if (bridge) {
          const state = stateOf(bridge);
          if (state === "loading" || state === "hidden" || typeof bridge.open !== "function") return false;
          bridge.open(target);
        } else if (location.protocol === "file:"
          || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
          location.href = target;
        } else return false;
        openAfter = performance.now() + 600;
        return true;
      } catch { return false; }
    },
  };
  function init() {
    if (ready || disposed) return;
    window.clearTimeout(readinessCheck);
    hostHidden = stateOf() === "hidden";
    if (sdk) {
      try { viewable = sdk.isViewable?.() !== false; } catch {}
      bind(sdk, "viewableChange", (value) => {
        if (typeof value !== "boolean") return;
        viewable = value;
        // viewableChange(false) remains a hard stop until the next positive signal.
        if (!value) exposure = false;
        else exposure = null;
        sync();
      });
      bind(sdk, "exposureChange", (value) => {
        if (typeof value !== "number" || !Number.isFinite(value)) return;
        exposure = value > 0;
        sync();
      });
      bind(sdk, "stateChange", (state) => {
        if (typeof state !== "string") return;
        hostHidden = state === "hidden" || state === "loading";
        sync();
      });
    }
    ready = true;
    sync();
  }
  for (const name of ["pointerdown", "touchstart", "keydown", "click", "touchend"]) {
    bind(document, name, (event) => {
      if (!active) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.isTrusted) {
        interacted = true;
        if (name === "click" || name === "touchend" || name === "keydown") {
          for (const loop of loops.values()) loop.wake(true);
        }
      }
    }, { capture: true, passive: false });
  }
  bind(document, "visibilitychange", sync);
  bind(document, "freeze", () => { frozen = true; sync(); });
  bind(document, "resume", () => { frozen = false; sync(); });
  bind(window, "pagehide", (event) => {
    pageHidden = true;
    sync();
    if (event?.persisted === false) dispose();
  });
  bind(window, "pageshow", () => { pageHidden = false; frozen = false; sync(); });
  if (stateOf() === "loading") {
    bind(sdk, "ready", init);
    // Some embedded bridges transition state but miss the ready callback.
    let polls = 0;
    function checkReady() {
      if (ready || disposed) return;
      const state = stateOf();
      if (state && state !== "loading") init();
      else if (++polls < 20) readinessCheck = window.setTimeout(checkReady, 250);
    }
    readinessCheck = window.setTimeout(checkReady, 250);
  } else init();
}
export function playableDocument(html, code) {
  const start = html.indexOf("<style>");
  if (start < 0) throw new Error("Missing playable layout");
  return (
    html.slice(0, start) +
    '<body><template id="creative">' +
    html.slice(start) +
    "</template><script>(" +
    runPlayable.toString() +
    ")(function(api){const {setTimeout,clearTimeout}=api;" +
    code +
    "\n});</script></body></html>"
  );
}
