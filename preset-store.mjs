import crypto from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getAuthenticatedUser } from "./auth.mjs";
import { normalizeSmartUniform } from "./src/smart-model.js";
import { ACCOUNT_PRESET_PATH } from "./src/account-preset-model.js";
import { accountPresetSqlStore, handleAccountPresets } from "./src/account-preset-api.js";

import { SMART_PRESET_PATH, SMART_PRESET_ID } from "./src/smart-preset-api.js";
const MAX_BODY_BYTES = 16_384;
const MAX_PRESETS = 100;
const DATA_FILE = fileURLToPath(new URL("./data/smart-presets.json", import.meta.url));

let cachedGcpToken = null;
let cachedGcpTokenExpiresAt = 0;
let cachedGcpProject = null;

function sendJson(response, status, body) {
  const data = Buffer.from(JSON.stringify(body));
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": data.length,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(data);
}

function isSameOrigin(request) {
  const originHeader = request.headers.origin;
  const hostHeader = request.headers.host;
  if (!originHeader || !hostHeader) return false;
  try {
    const origin = new URL(originHeader);
    return ["https:", "http:"].includes(origin.protocol) && origin.host === hostHeader;
  } catch {
    return false;
  }
}

async function readJsonBody(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

function useFirestore() {
  if (process.env.PRESET_STORE === "file") return false;
  if (process.env.PRESET_STORE === "firestore") return true;
  return Boolean(process.env.K_SERVICE);
}

async function getGcpProjectId() {
  if (cachedGcpProject) return cachedGcpProject;
  const envProject = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT;
  if (envProject) {
    cachedGcpProject = envProject;
    return cachedGcpProject;
  }
  const response = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/project/project-id",
    { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(4000) },
  );
  if (!response.ok) throw new Error("无法获取 Google Cloud 项目 ID。");
  cachedGcpProject = (await response.text()).trim();
  return cachedGcpProject;
}

async function getGcpAccessToken() {
  const now = Date.now();
  if (cachedGcpToken && now < cachedGcpTokenExpiresAt) {
    return cachedGcpToken;
  }
  const response = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(4000) },
  );
  if (!response.ok) throw new Error("无法获取 Cloud Run 服务账号凭据。");
  const data = await response.json();
  cachedGcpToken = data.access_token;
  cachedGcpTokenExpiresAt = now + Math.max(30_000, (Number(data.expires_in) - 60) * 1000);
  return cachedGcpToken;
}

function ownerDocId(ownerId) {
  return Buffer.from(ownerId, "utf8").toString("base64url");
}

function firestoreItemFromDoc(doc) {
  const fields = doc.fields || {};
  const id = fields.id?.stringValue || doc.name.split("/").pop();
  const name = fields.name?.stringValue || "";
  const createdAt = Number(fields.createdAt?.integerValue || 0);
  let settings = {};
  try {
    settings = JSON.parse(fields.settings?.stringValue || "{}");
  } catch {}
  return { id, name, createdAt, ...normalizeSmartUniform(settings) };
}

async function firestoreList(ownerId) {
  const [projectId, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/smart_presets/${ownerDocId(ownerId)}/items?pageSize=${MAX_PRESETS}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) return [];
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw Object.assign(new Error("读取云端预设失败。"), { status: response.status, detail: text });
  }
  const data = await response.json();
  const docs = Array.isArray(data.documents) ? data.documents : [];
  return docs
    .map(firestoreItemFromDoc)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

async function firestoreCreate(ownerId, name, settings) {
  const existing = await firestoreList(ownerId);
  const lower = name.toLowerCase();
  const duplicate = existing.find((item) => item.name.toLowerCase() === lower);
  if (duplicate) return { error: "已有同名预设。", conflict: { id: duplicate.id, name: duplicate.name } };
  if (existing.length >= MAX_PRESETS) {
    return { error: "每个账号最多保存 100 个预设。" };
  }

  const [projectId, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
  const id = crypto.randomUUID();
  const createdAt = Date.now();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/smart_presets/${ownerDocId(ownerId)}/items?documentId=${encodeURIComponent(id)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: {
        id: { stringValue: id },
        name: { stringValue: name },
        settings: { stringValue: JSON.stringify(settings) },
        createdAt: { integerValue: String(createdAt) },
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw Object.assign(new Error("保存云端预设失败。"), { status: response.status, detail: text });
  }
  return { preset: { id, name, ...settings } };
}

async function firestoreOverwrite(ownerId, id, name, settings) {
  const [projectId, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/smart_presets/${ownerDocId(ownerId)}/items/${encodeURIComponent(id)}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const current = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (current.status === 404) return null;
  if (!current.ok) throw new Error("无法读取待覆盖的预设。");
  const doc = await current.json();
  if (doc.fields?.name?.stringValue !== name || !doc.updateTime) return null;
  const query = new URLSearchParams({
    "currentDocument.updateTime": doc.updateTime,
    "updateMask.fieldPaths": "settings",
  });
  const response = await fetch(`${url}?${query}`, {
    method: "PATCH", headers, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ fields: { settings: { stringValue: JSON.stringify(settings) } } }),
  });
  if ([404, 409, 412].includes(response.status)) return null;
  if (!response.ok) throw new Error("覆盖云端预设失败。");
  return { id, name, ...settings };
}

async function firestoreDelete(ownerId, id) {
  const [projectId, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/smart_presets/${ownerDocId(ownerId)}/items/${encodeURIComponent(id)}`;
  const response = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error("删除云端预设失败。");
  }
}

async function readLocalStore() {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeLocalStore(store) {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

async function localList(ownerId) {
  const store = await readLocalStore();
  const items = Array.isArray(store[ownerId]) ? store[ownerId] : [];
  return items
    .map(({ id, name, createdAt = 0, settings = {} }) => ({
      id,
      name,
      createdAt,
      ...normalizeSmartUniform(settings),
    }))
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

async function localCreate(ownerId, name, settings) {
  const store = await readLocalStore();
  const items = Array.isArray(store[ownerId]) ? store[ownerId] : [];
  const lower = name.toLowerCase();
  const duplicate = items.find((item) => String(item.name || "").toLowerCase() === lower);
  if (duplicate) return { error: "已有同名预设。", conflict: { id: duplicate.id, name: duplicate.name } };
  if (items.length >= MAX_PRESETS) {
    return { error: "每个账号最多保存 100 个预设。" };
  }
  const id = crypto.randomUUID();
  const createdAt = Date.now();
  items.unshift({ id, name, settings, createdAt });
  store[ownerId] = items;
  await writeLocalStore(store);
  return { preset: { id, name, ...settings } };
}

async function localOverwrite(ownerId, id, name, settings) {
  const store = await readLocalStore();
  const items = Array.isArray(store[ownerId]) ? store[ownerId] : [];
  const existing = items.find((item) => item.id === id && item.name === name);
  if (!existing) return null;
  existing.settings = settings;
  await writeLocalStore(store);
  return { id, name, ...settings };
}

let localWrite = Promise.resolve();
function withLocalWrite(operation) {
  const result = localWrite.then(operation);
  localWrite = result.catch(() => {});
  return result;
}

async function localDelete(ownerId, id) {
  const store = await readLocalStore();
  const items = Array.isArray(store[ownerId]) ? store[ownerId] : [];
  store[ownerId] = items.filter((item) => item.id !== id);
  await writeLocalStore(store);
}

let accountStorePromise;
function localAccountStore() {
  if (!accountStorePromise) {
    accountStorePromise = (async () => {
      const { DatabaseSync } = await import("node:sqlite");
      const file = process.env.FRAME_ACCOUNT_PRESET_DB ||
        fileURLToPath(new URL("./data/account-presets.sqlite", import.meta.url));
      const migration = await readFile(new URL("./drizzle/0001_account_presets.sql", import.meta.url), "utf8");
      await mkdir(path.dirname(file), { recursive: true });
      const db = new DatabaseSync(file);
      db.exec("PRAGMA busy_timeout = 5000");
      db.exec(migration);
      return accountPresetSqlStore({
        prepare(sql) {
          const query = db.prepare(sql);
          return { bind: (...params) => ({
            all: () => ({ results: query.all(...params) }),
            first: () => query.get(...params),
            run: () => ({ meta: query.run(...params) }),
          }) };
        },
      });
    })().catch((error) => {
      accountStorePromise = undefined;
      throw error;
    });
  }
  return accountStorePromise;
}

function accountFirestoreItem(doc) {
  const fields = doc.fields;
  return {
    id: fields.id.stringValue,
    name: fields.name.stringValue,
    settings: fields.settings?.stringValue,
    updatedAt: Number(fields.updatedAt.integerValue),
  };
}

function accountFirestoreStore(owner, tool) {
  async function call(route, method = "GET", body) {
    const [project, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
    const parent = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/frame_account_presets/${ownerDocId(owner)}/tools/${tool}`;
    return fetch(parent + route, {
      method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
  }
  async function find(id) {
    const response = await call(":runQuery", "POST", {
      structuredQuery: {
        from: [{ collectionId: "items" }],
        where: { fieldFilter: { field: { fieldPath: "id" }, op: "EQUAL", value: { stringValue: id } } },
        limit: 1,
      },
    });
    if (!response.ok) throw new Error("无法读取账号预设。");
    return (await response.json()).find((entry) => entry.document)?.document;
  }
  async function listCurrent() {
    const query = new URLSearchParams({ pageSize: "100" });
    for (const key of ["id", "name", "updatedAt"]) query.append("mask.fieldPaths", key);
    const response = await call(`/items?${query}`);
    if (response.status === 404) return [];
    if (!response.ok) throw new Error("无法读取账号预设列表。");
    const { documents = [] } = await response.json();
    return documents.map((doc) => {
      const { settings, ...metadata } = accountFirestoreItem(doc);
      return metadata;
    }).sort((a, b) => b.updatedAt - a.updatedAt || b.id.localeCompare(a.id));
  }
  // Restore old Cloud Run presets under the same verified Google owner.
  // Atomically create the new record and its recovery marker; never delete or
  // overwrite a legacy document, and never restore a deliberately deleted import.
  async function recoverLegacy() {
    if (tool !== "smart") return;
    const legacy = await firestoreList(owner);
    if (!legacy.length) return;
    const [project, token] = await Promise.all([getGcpProjectId(), getGcpAccessToken()]);
    const root = `projects/${project}/databases/(default)/documents`;
    const parent = `${root}/frame_account_presets/${ownerDocId(owner)}/tools/smart`;
    const endpoint = `https://firestore.googleapis.com/v1/${root}`;
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const recovered = new Set();
    let pageToken;
    do {
      const query = new URLSearchParams({ pageSize: "100" });
      if (pageToken) query.set("pageToken", pageToken);
      const markers = await call(`/recovery?${query}`);
      if (markers.status === 404) break;
      if (!markers.ok) throw new Error("旧预设恢复记录读取失败。");
      const page = await markers.json();
      for (const doc of page.documents || []) recovered.add(doc.name.split("/").at(-1));
      pageToken = page.nextPageToken;
    } while (pageToken);
    const pending = legacy.filter(old => !recovered.has(old.id));
    if (!pending.length) return;
    let items = await listCurrent();
    for (const old of pending) {
      if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(old.id)) continue;
      for (let attempt = 0; attempt < 3; attempt++) {
        const existing = items.find(item => item.id === old.id);
        const taken = items.some(item => item.name.toLowerCase() === old.name.toLowerCase());
        const name = taken ? `${old.name.slice(0, 17)}（旧版 ${old.id}）` : old.name;
        const key = crypto.createHash("sha256").update(name.toLowerCase()).digest("hex");
        const markerWrite = { update: { name: `${parent}/recovery/${old.id}`, fields: { legacyId: { stringValue: old.id } } }, currentDocument: { exists: false } };
        const writes = existing ? [markerWrite] : [
          { update: { name: `${parent}/items/${key}`, fields: {
            id: { stringValue: old.id }, name: { stringValue: name },
            settings: { stringValue: JSON.stringify({ legacyUniformOnly: true, uniform: { values: old.values, enabled: old.enabled } }) },
            updatedAt: { integerValue: String(Math.max(1, old.createdAt || 0)) },
          } }, currentDocument: { exists: false } },
          markerWrite,
        ];
        const response = await fetch(`${endpoint}:commit`, { method: "POST", headers,
          body: JSON.stringify({ writes }), signal: AbortSignal.timeout(8000) });
        if (response.ok) { items = await listCurrent(); break; }
        if ([409, 412].includes(response.status)) {
          const currentMarker = await call(`/recovery/${old.id}`);
          if (currentMarker.ok) break;
          if (currentMarker.status !== 404) throw new Error("旧预设恢复记录读取失败。");
          items = await listCurrent();
          if (attempt < 2) continue;
        }
        throw new Error("旧版智能命名预设恢复失败，请刷新重试。");
      }
    }
  }
  async function list() {
    await recoverLegacy();
    return listCurrent();
  }
  async function modify(id, revision, method, update) {
    const doc = await find(id);
    if (!doc || Number(doc.fields.updatedAt.integerValue) !== revision) return false;
    const key = doc.name.split("/").at(-1);
    const query = new URLSearchParams({ "currentDocument.updateTime": doc.updateTime });
    if (update) {
      query.append("updateMask.fieldPaths", "settings");
      query.append("updateMask.fieldPaths", "updatedAt");
    }
    const response = await call(`/items/${encodeURIComponent(key)}?${query}`, method, update);
    if (response.ok) return true;
    if ([404, 409, 412].includes(response.status)) return false;
    throw new Error("无法修改账号预设。");
  }
  return {
    list,
    async get(id) {
      await recoverLegacy();
      const doc = await find(id);
      return doc && accountFirestoreItem(doc);
    },
    async create(preset, limit) {
      const items = await list();
      const normalizedName = preset.name.toLowerCase();
      if (items.some(({ name }) => name.toLowerCase() === normalizedName)) return "duplicate";
      if (items.length >= limit) return "limit";
      const key = crypto.createHash("sha256").update(normalizedName).digest("hex");
      const response = await call(`/items?documentId=${key}`, "POST", { fields: {
        id: { stringValue: preset.id }, name: { stringValue: preset.name },
        settings: { stringValue: preset.settings }, updatedAt: { integerValue: String(preset.updatedAt) },
      } });
      if (response.status === 409) return "duplicate";
      if (!response.ok) throw new Error("无法创建账号预设。");
      return "created";
    },
    update: (id, settings, revision, updatedAt) => modify(id, revision, "PATCH", { fields: {
      settings: { stringValue: settings }, updatedAt: { integerValue: String(updatedAt) },
    } }),
    remove: (id, revision) => modify(id, revision, "DELETE"),
  };
}

async function handleToolPresetRequest(request, response, url) {
  const user = getAuthenticatedUser(request, { trustSiteIdentity: false });
  if (!user) {
    sendJson(response, 401, { error: "请先登录 Frame 账号。" });
    return true;
  }
  try {
    const protocol = request.headers["x-forwarded-proto"] === "https" ? "https" : "http";
    const origin = `${protocol}://${request.headers.host}`;
    const init = { method: request.method, headers: request.headers };
    if (["POST", "PUT"].includes(request.method)) {
      init.body = Readable.toWeb(request);
      init.duplex = "half";
    }
    const webRequest = new Request(new URL(url.pathname + url.search, origin), init);
    const store = useFirestore() ? accountFirestoreStore : await localAccountStore();
    const result = await handleAccountPresets(webRequest, user.id, store);
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    sendJson(response, 503, { error: "账号预设服务暂不可用，请稍后重试。" });
  }
  return true;
}

export async function handlePresetRequest(request, response) {
  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    return false;
  }
  if (url.pathname === ACCOUNT_PRESET_PATH) return handleToolPresetRequest(request, response, url);
  if (url.pathname !== SMART_PRESET_PATH) return false;

  // This Node server receives public Cloud Run requests, not the Sites identity header.
  const user = getAuthenticatedUser(request, { trustSiteIdentity: false });
  if (!user) {
    sendJson(response, 401, { error: "请先用 Google 账号登录。" });
    return true;
  }

  const method = request.method;
  if (!["GET", "POST", "PUT", "DELETE"].includes(method)) {
    sendJson(response, 405, { error: "不支持此操作。" });
    return true;
  }

  const firestore = useFirestore();
  try {
    if (method === "GET") {
      const items = firestore ? await firestoreList(user.id) : await localList(user.id);
      sendJson(response, 200, {
        presets: items.map(({ createdAt: _createdAt, ...rest }) => rest),
      });
      return true;
    }

    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "请从 Frame 页面操作预设。" });
      return true;
    }

    if (method === "DELETE") {
      const id = (url.searchParams.get("id") || "").trim();
      if (!id) {
        sendJson(response, 400, { error: "缺少预设 ID。" });
        return true;
      }
      if (firestore) await firestoreDelete(user.id, id);
      else await withLocalWrite(() => localDelete(user.id, id));
      sendJson(response, 200, { ok: true });
      return true;
    }

    const contentType = request.headers["content-type"]?.split(";")[0]?.trim();
    if (contentType !== "application/json") {
      sendJson(response, 415, { error: "预设格式有误。" });
      return true;
    }

    const payload = await readJsonBody(request);
    const name = typeof payload?.name === "string" ? payload.name.trim() : "";
    if (!name || name.length > 60) {
      sendJson(response, 400, { error: "请输入 1 到 60 个字符的预设名称。" });
      return true;
    }

    const settings = normalizeSmartUniform(payload);
    if (method === "PUT") {
      const id = url.searchParams.get("id") || "";
      if (!SMART_PRESET_ID.test(id)) {
        sendJson(response, 400, { error: "预设 ID 无效。" });
        return true;
      }
      const preset = firestore
        ? await firestoreOverwrite(user.id, id, name, settings)
        : await withLocalWrite(() => localOverwrite(user.id, id, name, settings));
      sendJson(response, preset ? 200 : 404, preset ? { preset } : {
        error: "预设不存在或已被修改，请重新载入预设列表。",
      });
      return true;
    }
    const result = firestore
      ? await firestoreCreate(user.id, name, settings)
      : await withLocalWrite(() => localCreate(user.id, name, settings));
    if (result.error) {
      sendJson(response, 409, result);
      return true;
    }
    sendJson(response, 201, { preset: result.preset });
  } catch (error) {
    console.warn("Preset service error:", error?.message || error, error?.detail || "");
    const message =
      firestore && (error?.status === 404 || error?.status === 403)
        ? "请先在 Google Cloud 控制台启用 Firestore（原生模式）并授予服务账号访问权限。"
        : "预设服务暂不可用，请稍后重试。";
    sendJson(response, 503, { error: message });
  }
  return true;
}
