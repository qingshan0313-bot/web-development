import { recoverLegacySmartPresets } from "../src/smart-preset-recovery.js";
import { accountPresetSqlStore, handleAccountPresets } from "../src/account-preset-api.js";
import { ACCOUNT_PRESET_PATH } from "../src/account-preset-model.js";
import { handleSmartPresets, SMART_PRESET_PATH } from "../src/smart-preset-api.js";
import { handleSmartRelay, isSmartRelayPath } from "./smart-relay-core.mjs";

// Sites supplies the trusted identity used by account presets on each request.
function siteAuthConfig(request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
  const id = request.headers.get("oai-authenticated-user-id");
  let name = request.headers.get("oai-authenticated-user-full-name");
  if (name && request.headers.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8") {
    try { name = decodeURIComponent(name); } catch { name = null; }
  }
  const user = id ? { name: name || request.headers.get("oai-authenticated-user-email") || "已登录" } : null;
  return Response.json({ provider: "chatgpt", user }, { headers });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/auth/config") return siteAuthConfig(request);
    if (pathname === ACCOUNT_PRESET_PATH) {
      const owner = request.headers.get("oai-authenticated-user-id");
      if (owner && env.DB && request.method === "GET" && new URL(request.url).searchParams.get("tool") === "smart") {
        try { await recoverLegacySmartPresets(env.DB, owner); }
        catch { return Response.json({ error: "旧版智能命名预设恢复暂不可用，请稍后重试。" }, { status: 503, headers: { "Cache-Control": "private, no-store" } }); }
      }
      return handleAccountPresets(request, owner, env.DB && accountPresetSqlStore(env.DB));
    }
    if (pathname === SMART_PRESET_PATH) return handleSmartPresets(request, env.DB);
    if (isSmartRelayPath(pathname))
      return handleSmartRelay(request, { maxConcurrent: 2 });
    return env.ASSETS.fetch(request);
  },
};
