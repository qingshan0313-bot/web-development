import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

test("legacy account presets recover once, preserve originals, isolate owners and never overwrite newer settings", async () => {
  const sql = new DatabaseSync(":memory:");
  try {
    for (const file of ["0000_smart_presets", "0001_account_presets", "0002_smart_preset_recovery"])
      sql.exec(readFileSync(new URL("../drizzle/" + file + ".sql", import.meta.url), "utf8"));
    const db = {
      prepare(query) {
        const stmt = sql.prepare(query);
        return { bind: (...args) => ({
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        }) };
      },
      async batch(statements) {
        sql.exec("BEGIN");
        try {
          for (const statement of statements) statement.run();
          sql.exec("COMMIT");
        } catch (error) { sql.exec("ROLLBACK"); throw error; }
      },
    };
    const legacy = { values: { country: "FR", role: "OTH" }, enabled: ["country", "role"] };
    const insertLegacy = sql.prepare("INSERT INTO smart_presets VALUES (?, ?, ?, ?, ?)");
    const id = "11111111-1111-4111-8111-111111111111";
    const other = "22222222-2222-4222-8222-222222222222";
    insertLegacy.run("owner", id, "旧预设", JSON.stringify(legacy), 10);
    insertLegacy.run("other", other, "他人预设", JSON.stringify(legacy), 20);
    const send = async (owner, query = "", method = "GET", body) =>
      worker.fetch(new Request("https://example.com/api/presets?tool=smart" + query, {
        method, headers: { ...(owner ? { "oai-authenticated-user-id": owner } : {}), Origin: "https://example.com", "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }), { DB: db });
    assert.equal((await send(null)).status, 401);
    const newer = await send("owner", "", "POST", { name: "旧预设", settings: { uniform: { values: { country: "DE" }, enabled: ["country"] } } });
    assert.equal(newer.status, 201);
    const { preset: current } = await newer.json();
    const list = async () => (await (await send("owner")).json()).presets;
    const records = await list();
    assert.equal(records.length, 2);
    const restored = records.find(x => x.id === id);
    assert.match(restored.name, /旧版/);
    assert.equal(records.find(x => x.id === current.id).name, "旧预设");
    const { preset: old } = await (await send("owner", "&id=" + id)).json();
    assert.equal(old.settings.legacyUniformOnly, true);
    assert.equal(old.settings.uniform.values.country, "FR");
    assert.deepEqual(old.settings.uniform.enabled, ["country", "role"]);
    assert.equal((await send("other", "&id=" + id)).status, 404);
    assert.deepEqual((await (await send("other")).json()).presets.map(x => x.id), [other]);
    assert.deepEqual(await list(), records);
    const updated = await send("owner", "&id=" + id, "PUT", { revision: restored.updatedAt, settings: { uniform: { values: { country: "US" }, enabled: ["country"] } } });
    assert.equal(updated.status, 200);
    const { updatedAt } = await updated.json();
    assert.equal((await send("owner", "&id=" + id + "&revision=" + updatedAt, "DELETE")).status, 200);
    assert.deepEqual((await list()).map(x => x.id), [current.id]);
    assert.equal(sql.prepare("SELECT settings FROM smart_presets WHERE id=?").get(id).settings, JSON.stringify(legacy));
  } finally { sql.close(); }
});
