import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAccountPresetBackup } from "../src/account-preset-model.js";
test("backup preserves legacy uniform-only presets and rejects cross-tool, invalid or duplicate names", () => {
  const backup = {format:"frame-account-presets",version:1,tool:"smart",presets:[
    {name:"旧预设",settings:{legacyUniformOnly:true,uniform:{values:{country:"FR"},enabled:["country"]}}},
  ]};
  const result = normalizeAccountPresetBackup("smart",backup);
  assert.equal(result.presets[0].settings.legacyUniformOnly,true);
  assert.equal(result.presets[0].settings.uniform.values.country,"FR");
  assert.deepEqual(result.presets[0].settings.uniform.enabled,["country"]);
  assert.throws(()=>normalizeAccountPresetBackup("choices",backup));
  assert.throws(()=>normalizeAccountPresetBackup("smart",{...backup,presets:[...backup.presets,...backup.presets]}));
  assert.throws(()=>normalizeAccountPresetBackup("smart",{...backup,presets:[{name:"",settings:{}}]}));
});
