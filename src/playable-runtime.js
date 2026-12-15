// Serialized into each ad. The host supplies the MRAID bridge, never fetch it.
export function runPlayable(mount) {
  let ready = false,
    mounted = false,
    active = false,
    hidden = false,
    visible = true,
    away = false;
  const sdk = window.mraid,
    timers = new Set(),
    media = new Set(),
    resume = new Set();
  let interacted = false;
  function schedule(job) {
    job.since = performance.now();
    job.id = window.setTimeout(() => {
      if (active && timers.delete(job)) job.fn();
    }, job.ms);
  }
  function sync() {
    const show = ready && !hidden && visible && !document.hidden && !away;
    if (show === active) return;
    active = show;
    if (!active) {
      for (const job of timers) {
        window.clearTimeout(job.id);
        job.ms = Math.max(0, job.ms - (performance.now() - job.since));
      }
      for (const el of media) {
        if (!el.paused && !el.ended) resume.add(el);
        el.pause();
      }
      return;
    }
    if (!mounted) {
      mounted = true;
      const template = document.getElementById("creative");
      template.replaceWith(template.content);
      mount(api);
      return;
    }
    for (const el of resume) if (el.src && !el.ended) el.play().catch(() => {});
    resume.clear();
    for (const job of timers) schedule(job);
  }
  const api = {
    track(...elements) {
      for (const el of elements) if (el) media.add(el);
    },
    get interacted() {
      return interacted && active;
    },
    setTimeout(fn, ms) {
      const job = { fn, ms };
      timers.add(job);
      if (active) schedule(job);
      return job;
    },
    clearTimeout(job) {
      if (timers.delete(job)) window.clearTimeout(job.id);
    },
    open(url) {
      if (!active || !interacted) return;
      const bridge = window.mraid;
      if (bridge) {
        if (
          bridge.getState?.() === "loading" ||
          typeof bridge.open !== "function"
        )
          return;
        bridge.open(url);
      } else if (
        location.protocol === "file:" ||
        ["localhost", "127.0.0.1"].includes(location.hostname)
      )
        location.href = url;
    },
  };
  function init() {
    if (ready) return;
    if (sdk?.addEventListener) {
      hidden = sdk.getState?.() === "hidden";
      visible = sdk.isViewable?.() !== false;
      sdk.addEventListener("viewableChange", (v) => {
        visible = v;
        sync();
      });
      sdk.addEventListener("stateChange", (state) => {
        hidden = state === "hidden";
        sync();
      });
    }
    ready = true;
    sync();
  }
  for (const name of ["pointerdown", "touchstart", "keydown", "click"])
    document.addEventListener(
      name,
      (e) => {
        if (!active) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (e.isTrusted) interacted = true;
      },
      { capture: true, passive: false },
    );
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    away = true;
    sync();
  });
  window.addEventListener("pageshow", () => {
    away = false;
    sync();
  });
  if (sdk?.getState?.() === "loading") sdk.addEventListener("ready", init);
  else init();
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
