import { ACCOUNT_PRESET_BYTES, ACCOUNT_PRESET_TOOLS, normalizeAccountPreset } from "./account-preset-model.js";

const MAX_PRESETS = 100;
const idPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const notFound = () => json({ error: "该预设已不存在，请刷新列表。" }, 404);
const changed = () => json({ error: "预设已在其他地方修改，请刷新列表后重试。" }, 409);
const duplicate = () => json({ error: "已有同名预设，请换个名称或选择更新。" }, 409);
const tooLarge = () => json({ error: "预设超过 256 KiB，请减少需要同步的文字内容。" }, 413);
const json = (body, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
});

async function readBody(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      bytes += value.byteLength;
      if (bytes > ACCOUNT_PRESET_BYTES) {
        await reader.cancel();
        return undefined;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function handleAccountPresets(request, owner, store) {
  if (!owner) return json({ error: "请先登录账号。" }, 401);
  const url = new URL(request.url);
  const tool = url.searchParams.get("tool");
  if (!ACCOUNT_PRESET_TOOLS.includes(tool)) return json({ error: "未知的预设工具。" }, 400);
  const id = url.searchParams.get("id");
  if (id !== null && !idPattern.test(id)) return json({ error: "预设 ID 无效。" }, 400);
  if (!["GET", "POST", "PUT", "DELETE"].includes(request.method))
    return json({ error: "不支持此操作。" }, 405);
  if (request.method !== "GET" && request.headers.get("Origin") !== url.origin)
    return json({ error: "请从 Frame 页面操作预设。" }, 403);
  if (!store) return json({ error: "账号预设服务暂不可用。" }, 503);
  const records = store(owner, tool);
  try {
    if (request.method === "GET") {
      if (!id) return json({ presets: await records.list() });
      const preset = await records.get(id);
      if (!preset) return notFound();
      return json({ preset: {
        ...preset, settings: normalizeAccountPreset(tool, JSON.parse(preset.settings)),
      } });
    }

    if (request.method === "DELETE") {
      const revision = Number(url.searchParams.get("revision"));
      if (!id || !Number.isSafeInteger(revision) || revision <= 0)
        return json({ error: "缺少预设 ID 或版本。" }, 400);
      if (await records.remove(id, revision)) return json({ ok: true });
      return await records.get(id) ? changed() : notFound();
    }

    if (request.headers.get("Content-Type")?.split(";")[0]?.trim() !== "application/json")
      return json({ error: "预设格式有误。" }, 415);
    const input = await readBody(request);
    if (input === undefined) return tooLarge();
    if (!input || typeof input !== "object") return json({ error: "预设格式有误。" }, 400);
    let settings;
    try {
      settings = JSON.stringify(normalizeAccountPreset(tool, input.settings));
    } catch (error) {
      return json({ error: error.message || "预设参数无效。" }, 400);
    }
    if (new TextEncoder().encode(settings).byteLength > ACCOUNT_PRESET_BYTES) return tooLarge();

    if (request.method === "PUT") {
      const { revision } = input;
      if (!id || !Number.isSafeInteger(revision) || revision <= 0)
        return json({ error: "缺少预设 ID 或版本。" }, 400);
      const updatedAt = Math.max(Date.now(), revision + 1);
      if (!(await records.update(id, settings, revision, updatedAt)))
        return await records.get(id) ? changed() : notFound();
      return json({ updatedAt });
    }

    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (id || !name || name.length > 60 || /[\x00-\x1f\x7f]/.test(name))
      return json({ error: "请输入 1 到 60 个字符的预设名称。" }, 400);
    const preset = { id: crypto.randomUUID(), name, settings, updatedAt: Date.now() };
    const result = await records.create(preset, MAX_PRESETS);
    if (result === "duplicate") return duplicate();
    if (result === "limit")
      return json({ error: "此工具最多保存 100 个账号预设。" }, 409);
    return json({ preset: { id: preset.id, name, updatedAt: preset.updatedAt } }, 201);
  } catch {
    return json({ error: "账号预设服务暂不可用，请刷新后重试。" }, 503);
  }
}

export function accountPresetSqlStore(db) {
  const scope = "owner_id = ? AND tool = ?";
  return (owner, tool) => ({
    async list() {
      const { results } = await db.prepare(`
        SELECT id, name, updated_at AS updatedAt FROM account_presets
        WHERE ${scope} ORDER BY updated_at DESC, id DESC
      `).bind(owner, tool).all();
      return results;
    },
    get(id) {
      return db.prepare(`
        SELECT id, name, settings, updated_at AS updatedAt FROM account_presets
        WHERE ${scope} AND id = ?
      `).bind(owner, tool, id).first();
    },
    async create(preset, limit) {
      const result = await db.prepare(`
        INSERT INTO account_presets (owner_id, tool, id, name, settings, updated_at)
        SELECT ?, ?, ?, ?, ?, ?
        WHERE (SELECT count(*) FROM account_presets WHERE ${scope}) < ?
        ON CONFLICT (owner_id, tool, name) DO NOTHING
      `).bind(owner, tool, preset.id, preset.name, preset.settings, preset.updatedAt, owner, tool, limit).run();
      if (result.meta.changes) return "created";
      const existing = await db.prepare(`
        SELECT id FROM account_presets WHERE ${scope} AND name = ?
      `).bind(owner, tool, preset.name).first();
      return existing ? "duplicate" : "limit";
    },
    async update(id, settings, revision, updatedAt) {
      const result = await db.prepare(`
        UPDATE account_presets SET settings = ?, updated_at = ?
        WHERE ${scope} AND id = ? AND updated_at = ?
      `).bind(settings, updatedAt, owner, tool, id, revision).run();
      return Boolean(result.meta.changes);
    },
    async remove(id, revision) {
      const result = await db.prepare(`
        DELETE FROM account_presets WHERE ${scope} AND id = ? AND updated_at = ?
      `).bind(owner, tool, id, revision).run();
      return Boolean(result.meta.changes);
    },
  });
}
