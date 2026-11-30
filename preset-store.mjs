import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getAuthenticatedUser } from "./auth.mjs";
import { normalizeSmartUniform } from "./src/smart-model.js";

const SMART_PRESET_PATH = "/api/smart/presets";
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
  if (existing.some((item) => item.name.toLowerCase() === lower)) {
    return { conflict: "已有同名预设，请换个名称。" };
  }
  if (existing.length >= MAX_PRESETS) {
    return { conflict: "每个账号最多保存 100 个预设。" };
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
  if (items.some((item) => String(item.name || "").toLowerCase() === lower)) {
    return { conflict: "已有同名预设，请换个名称。" };
  }
  if (items.length >= MAX_PRESETS) {
    return { conflict: "每个账号最多保存 100 个预设。" };
  }
  const id = crypto.randomUUID();
  const createdAt = Date.now();
  items.unshift({ id, name, settings, createdAt });
  store[ownerId] = items;
  await writeLocalStore(store);
  return { preset: { id, name, ...settings } };
}

async function localDelete(ownerId, id) {
  const store = await readLocalStore();
  const items = Array.isArray(store[ownerId]) ? store[ownerId] : [];
  store[ownerId] = items.filter((item) => item.id !== id);
  await writeLocalStore(store);
}

export async function handlePresetRequest(request, response) {
  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    return false;
  }
  if (url.pathname !== SMART_PRESET_PATH) return false;

  const user = getAuthenticatedUser(request);
  if (!user) {
    sendJson(response, 401, { error: "请先用 Google 账号登录。" });
    return true;
  }

  const method = request.method;
  if (!["GET", "POST", "DELETE"].includes(method)) {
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
      else await localDelete(user.id, id);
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
    const result = firestore
      ? await firestoreCreate(user.id, name, settings)
      : await localCreate(user.id, name, settings);
    if (result.conflict) {
      sendJson(response, 409, { error: result.conflict });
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
