// Local H5 drafts are separate from downloadable HTML ads. No draft data is sent
// to a server; a project JSON only transfers known editable fields, not media.
const DRAFT_FORMAT = "frame.playable.draft";
const PROJECT_FORMAT = "frame.playable.project";
const VERSION = 1;
const MAX_PROJECT_BYTES = 256 * 1024;
const MAX_MEDIA_BYTES = 48 * 1024 * 1024;
const MAX_SINGLE_MEDIA_BYTES = 24 * 1024 * 1024;
const DEFAULT_KEY = "frame:playable:draft:v1";

const isRecord = value => value !== null && typeof value === "object" &&
  !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const byteSize = text => new TextEncoder().encode(text).byteLength;
const isHttps = value => {
  try { return new URL(value).protocol === "https:"; }
  catch { return false; }
};

function pickFields(fields, rules, strict = false) {
  if (!isRecord(fields)) throw new Error("项目设置格式不正确");
  const result = Object.create(null);
  for (const [key, value] of Object.entries(fields)) {
    if (!Object.hasOwn(rules, key)) {
      if (strict) throw new Error("项目含有未知设置");
      continue;
    }
    const rule = rules[key] ?? {};
    const valid = (typeof value === "string" && value.length <= (rule.maxLength ?? 2048)) ||
      (rule.boolean && typeof value === "boolean");
    if (!valid || (rule.values && !rule.values.includes(value)) ||
        (strict && rule.https && value !== "" && !isHttps(value))) {
      if (strict) throw new Error("项目有无效设置，请检查文字、选项或下载链接");
      if (rule.https || rule.values) continue;
      if (typeof value === "string" && value.length <= 4096)
        result[key] = value.slice(0, rule.maxLength ?? 2048);
      continue;
    }
    result[key] = value;
  }
  return result;
}

function normalizeProject(value, modes, rules, strict, format) {
  if (!isRecord(value) || value.format !== format || value.version !== VERSION)
    throw new Error("仅支持 Frame H5 试玩项目 JSON（版本 1）");
  if (!modes.has(value.mode)) throw new Error("这个试玩模板当前不可用");
  if (strict && Object.keys(value).some(k => !["format", "version", "mode", "fields"].includes(k)))
    throw new Error("项目 JSON 只能包含编辑设置，不支持附带文件或代码");
  return { mode: value.mode, fields: pickFields(value.fields, rules, strict) };
}

function getGlobal(key) {
  try { return globalThis[key]; }
  catch { return undefined; }
}

function createMediaStore(idb, name) {
  let opening;
  function open() {
    if (!idb) return Promise.reject(new Error("IndexedDB unavailable"));
    if (!opening) opening = new Promise((resolve, reject) => {
      let request;
      try { request = idb.open(name, 1); }
      catch (error) { reject(error); return; }
      request.onupgradeneeded = () => request.result.createObjectStore("media");
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("IndexedDB blocked"));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = null; };
        resolve(db);
      };
    }).catch(error => { opening = null; throw error; });
    return opening;
  }
  async function transaction(type, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("media", type);
      const store = tx.objectStore("media");
      const value = action(store);
      tx.oncomplete = () => resolve(value?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  }
  return {
    read: () => transaction("readonly", store => store.get("recent")),
    write: (version, assets) => transaction("readwrite", store => {
      const old = store.get("recent");
      old.onsuccess = () => {
        const previous = (old.result ?? []).filter(item => item.version !== version);
        store.put([{ version, assets }, ...previous.slice(0, 1)], "recent");
      };
    }),
    clear: () => transaction("readwrite", store => store.delete("recent")),
  };
}

function mimeAllowed(type, accept) {
  return typeof type === "string" && !!type && accept.split(",").some(token => {
    const value = token.trim();
    return value.endsWith("/*") ? type.startsWith(value.slice(0, -1)) : type === value;
  });
}

function limitAssets(files, rules) {
  const accepted = Object.create(null);
  const omitted = [];
  let bytes = 0;
  for (const [key, accept] of Object.entries(rules)) {
    const file = files?.[key];
    if (!file) continue;
    if (!(file instanceof Blob) || !mimeAllowed(file.type, accept) ||
        file.size > MAX_SINGLE_MEDIA_BYTES || bytes + file.size > MAX_MEDIA_BYTES) {
      omitted.push(key);
      continue;
    }
    accepted[key] = file;
    bytes += file.size;
  }
  return { accepted, omitted };
}

/** Browser-local persistence. Storage/media adapters are injectable for tests. */
export function createPlayableDrafts({
  modes, fieldRules, assetRules = {}, capture, onStatus = () => {},
  key = DEFAULT_KEY, storage = getGlobal("localStorage"),
  mediaStore = createMediaStore(getGlobal("indexedDB"), key),
  delay = 350,
}) {
  const supported = new Set(modes);
  const backupKey = key + ":previous";
  const instance = globalThis.crypto?.randomUUID?.() ??
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  let serial = 0;
  let timer;
  let currentSignature;
  let currentVersion;
  let previousAssets;
  let pending = Promise.resolve();
  let stored;
  let writable = !!storage;
  const notify = (kind, details = {}) => onStatus({ kind, ...details });

  try { stored = storage?.getItem(key) ?? null; }
  catch { writable = false; stored = null; }

  function parseSaved(raw) {
    if (!raw || byteSize(raw) > MAX_PROJECT_BYTES) return null;
    try {
      const value = JSON.parse(raw);
      const normalized = normalizeProject(value, supported, fieldRules, false, DRAFT_FORMAT);
      return {
        ...normalized,
        savedAt: Number.isFinite(value.savedAt) ? value.savedAt : null,
        mediaVersion: typeof value.mediaVersion === "string" ? value.mediaVersion : null,
        assets: Array.isArray(value.assets) ? [...new Set(value.assets.filter(k => Object.hasOwn(assetRules, k)))] : [],
        omitted: Array.isArray(value.omitted) ? [...new Set(value.omitted.filter(k => Object.hasOwn(assetRules, k)))] : [],
      };
    } catch {
      return null;
    }
  }

  function restore() {
    let value = parseSaved(stored);
    let recovered = false;
    if (!value && stored !== null) {
      try {
        value = parseSaved(storage?.getItem(backupKey));
        recovered = !!value;
      } catch {}
    }
    if (!value) {
      if (stored !== null) notify("unreadable");
      return null;
    }
    const { mode, fields, mediaVersion, assets, omitted, savedAt } = value;
    const media = (async () => {
      const files = Object.create(null);
      if (assets.length && mediaVersion) {
        try {
          const recent = await mediaStore.read();
          const record = recent?.find(item => item.version === mediaVersion);
          for (const key of assets) {
            const saved = record?.assets?.[key];
            if (saved?.blob instanceof Blob && mimeAllowed(saved.blob.type, assetRules[key])) {
              files[key] = new File([saved.blob], String(saved.name || "素材").slice(0, 180), {
                type: saved.blob.type,
                lastModified: Number.isFinite(saved.lastModified) ? saved.lastModified : 0,
              });
            }
          }
        } catch {}
      }
      const missing = assets.filter(key => !Object.hasOwn(files, key));
      notify(recovered ? "recovered" : "restored", { missing, omitted, savedAt });
      return { files, missing, omitted };
    })();
    return { mode, fields, media, recovered, savedAt };
  }

  function snapshot(raw) {
    if (!raw || !supported.has(raw.mode)) throw new Error("未找到可保存的试玩模板");
    return { mode: raw.mode, fields: pickFields(raw.fields, fieldRules) };
  }

  function flush() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (!writable) {
      notify("unavailable");
      return pending;
    }
    let normalized;
    let selected;
    try {
      const raw = capture();
      normalized = snapshot(raw);
      selected = limitAssets(raw.files, assetRules);
    } catch {
      notify("invalid");
      return pending;
    }
    const { accepted, omitted } = selected;
    const assets = Object.keys(accepted);
    const sameMedia = previousAssets && assets.length === Object.keys(previousAssets).length &&
      assets.every(key => previousAssets[key] === accepted[key]);
    const mediaVersion = sameMedia ? currentVersion : (assets.length ? instance + ":" + ++serial : null);
    const signature = JSON.stringify({ ...normalized, mediaVersion, assets, omitted });
    if (signature === currentSignature) return pending;
    const savedAt = Date.now();
    const json = JSON.stringify({ format: DRAFT_FORMAT, version: VERSION,
      ...normalized, mediaVersion, assets, omitted, savedAt });
    if (byteSize(json) > MAX_PROJECT_BYTES) {
      notify("too-large");
      return pending;
    }
    try {
      if (storage.getItem(key) !== stored) {
        notify("conflict");
        return pending;
      }
      const last = stored;
      storage.setItem(key, json);
      stored = json;
      if (parseSaved(last)) {
        // A quota error here never drops the newly saved draft.
        try { storage.setItem(backupKey, last); } catch {}
      }
    } catch {
      notify("unavailable");
      return pending;
    }
    currentSignature = signature;
    currentVersion = mediaVersion;
    previousAssets = accepted;
    if (!sameMedia && assets.length) {
      const entries = Object.fromEntries(assets.map(key => {
        const file = accepted[key];
        return [key, { blob: file, name: file.name, lastModified: file.lastModified }];
      }));
      notify("saving", { omitted, savedAt });
      pending = pending.then(() => mediaStore.write(mediaVersion, entries)).then(() => {
        if (stored === json || mediaVersion === currentVersion)
          notify("saved", { omitted, savedAt });
      }, () => {
        if (mediaVersion === currentVersion) {
          // Unchanged files can be retried by the next edit or flush.
          previousAssets = undefined;
          currentSignature = undefined;
          notify("media-unavailable", { missing: assets, omitted, savedAt });
        }
      });
    } else {
      pending = pending.then(() => {
        if (stored === json && currentSignature === signature)
          notify("saved", { omitted, savedAt });
      });
    }
    return pending;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  function clear() {
    clearTimeout(timer);
    timer = undefined;
    try {
      if (!writable) throw new Error("Storage unavailable");
      if (storage.getItem(key) !== stored) {
        notify("conflict");
        return false;
      }
      // Remove fallback before primary so interrupted clears won't revive it.
      storage.removeItem(backupKey);
      storage.removeItem(key);
      stored = null;
      currentSignature = undefined;
      previousAssets = undefined;
      currentVersion = null;
      pending = pending.then(() => mediaStore.clear()).catch(() => {});
      notify("cleared");
      return true;
    } catch {
      notify("unavailable");
      return false;
    }
  }

  function toProject(raw = capture()) {
    const state = snapshot(raw);
    // Text projects are portable across brands; invalid or in-progress links
    // stay in the local draft, not a project that another editor cannot open.
    for (const [key, rule] of Object.entries(fieldRules)) {
      if (rule?.https && state.fields[key] && !isHttps(state.fields[key]))
        delete state.fields[key];
    }
    const json = JSON.stringify({ format: PROJECT_FORMAT, version: VERSION, ...state }, null, 2);
    if (byteSize(json) > MAX_PROJECT_BYTES) throw new Error("项目设置太大，无法导出");
    return json;
  }

  async function readProject(file) {
    if (!file || !/\.json$/i.test(file.name || "") || typeof file.text !== "function")
      throw new Error("请选择 Frame 试玩项目 .json 文件，不是导出的 HTML");
    if (file.size > MAX_PROJECT_BYTES) throw new Error("项目 JSON 超过 256 KB");
    const text = await file.text();
    if (byteSize(text) > MAX_PROJECT_BYTES) throw new Error("项目 JSON 超过 256 KB");
    let value;
    try { value = JSON.parse(text.trimStart()); }
    catch { throw new Error("这个文件不是有效的项目 JSON"); }
    return normalizeProject(value, supported, fieldRules, true, PROJECT_FORMAT);
  }
  return { schedule, flush, restore, clear, toProject, readProject };
}
