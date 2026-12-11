import { accountPresetSqlStore, handleAccountPresets } from "../src/account-preset-api.js";
import { ACCOUNT_PRESET_PATH } from "../src/account-preset-model.js";
import { handleSmartPresets, SMART_PRESET_PATH } from "../src/smart-preset-api.js";
import { handleSmartRelay, isSmartRelayPath } from "./smart-relay-core.mjs";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === ACCOUNT_PRESET_PATH)
      return handleAccountPresets(request, request.headers.get("oai-authenticated-user-id"),
        env.DB && accountPresetSqlStore(env.DB));
    if (pathname === SMART_PRESET_PATH) return handleSmartPresets(request, env.DB);
    if (isSmartRelayPath(pathname))
      return handleSmartRelay(request, { maxConcurrent: 2 });
    return env.ASSETS.fetch(request);
  },
};
