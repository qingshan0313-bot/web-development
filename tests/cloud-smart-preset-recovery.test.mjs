import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { handlePresetRequest } from "../preset-store.mjs";

test("Cloud Run recovers old Firestore presets for the same signed-in owner, without overwrite or resurrection", async (t) => {
  const originalFetch = globalThis.fetch;
  const secret = "test-only";
  const env = { PRESET_STORE: "firestore", GOOGLE_CLOUD_PROJECT: "fake-project", SESSION_SECRET: secret };
  const oldEnv = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env);
  const owner = "google:synthetic-owner";
  const scope = Buffer.from(owner).toString("base64url");
  const id = "11111111-1111-4111-8111-111111111111";
  const currentId = "22222222-2222-4222-8222-222222222222";
  const legacySettings = JSON.stringify({ values: { country: "FR" }, enabled: ["country"] });
  const root = "projects/fake-project/databases/(default)/documents";
  const parent = `${root}/frame_account_presets/${scope}/tools/smart`;
  const document = (key, id, name, settings) => ({ name: `${parent}/items/${key}`, updateTime: "2026-12-01T00:00:00Z",
    fields: { id: { stringValue: id }, name: { stringValue: name }, settings: { stringValue: settings }, updatedAt: { integerValue: "20" } } });
  const items = new Map([["current", document("current", currentId, "旧预设", '{"uniform":{"values":{"country":"DE"}}}') ]]);
  const markers = new Set();
  let commits = 0;
  globalThis.fetch = async (input, opts = {}) => {
    const url = new URL(input);
    if (url.hostname === "metadata.google.internal") return Response.json({ access_token: "synthetic", expires_in: 3600 });
    if (url.hostname !== "firestore.googleapis.com") return originalFetch(input, opts);
    const p = decodeURIComponent(url.pathname);
    if (p.includes("/smart_presets/")) {
      if (!p.includes(`/${scope}/`)) return Response.json({ documents: [] });
      return Response.json({ documents: [{ name: `${root}/smart_presets/${scope}/items/${id}`, fields: {
        id: { stringValue: id }, name: { stringValue: "旧预设" }, settings: { stringValue: legacySettings }, createdAt: { integerValue: "10" },
      } }] });
    }
    if (p.endsWith(":commit")) {
      const { writes } = JSON.parse(opts.body);
      assert.ok(writes.every(w => w.currentDocument.exists === false));
      assert.ok(writes.every(w => w.update.name.startsWith(parent)));
      for (const w of writes) {
        const key = w.update.name.split("/").at(-1);
        if (w.update.name.includes("/recovery/")) { markers.add(key); }
        else { assert.ok(!items.has(key)); items.set(key, { ...w.update, updateTime: "2026-12-01T00:00:00Z" }); }
      }
      commits++;
      return Response.json({});
    }
    if (!p.includes(`/${scope}/`)) return Response.json({ documents: [] });
    if (p.endsWith("/items")) return Response.json({ documents: [...items.values()] });
    if (p.endsWith("/recovery")) return Response.json({ documents: [...markers].map(id => ({ name: parent + "/recovery/" + id })) });
    if (p.includes("/recovery/")) return markers.has(p.split("/").at(-1)) ? Response.json({}) : new Response(null, { status: 404 });
    if (p.endsWith(":runQuery")) {
      const wanted = JSON.parse(opts.body).structuredQuery.where.fieldFilter.value.stringValue;
      const found = [...items.values()].find(x => x.fields.id.stringValue === wanted);
      return Response.json(found ? [{ document: found }] : [{}]);
    }
    if (opts.method === "DELETE") { items.delete(p.split("/").at(-1)); return Response.json({}); }
    throw new Error("Unexpected Firestore request: " + p);
  };
  const server = createServer(handlePresetRequest);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(oldEnv)) value === undefined ? delete process.env[key] : process.env[key] = value;
    await new Promise(resolve => server.close(resolve));
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const request = (query = "", method = "GET", who = owner) => {
    const payload = Buffer.from(JSON.stringify({ id: who, exp: Math.floor(Date.now()/1000) + 60 })).toString("base64url");
    const signature = createHmac("sha256", secret).update(payload).digest("base64url");
    return originalFetch(origin + "/api/presets?tool=smart" + query, { method, headers: { Origin: origin, cookie: `frame_session=${payload}.${signature}` } });
  };
  const first = await request();
  assert.equal(first.status, 200);
  const list = (await first.json()).presets;
  assert.equal(list.length, 2);
  const recovered = list.find(x => x.id === id);
  assert.match(recovered.name, /旧版/);
  assert.equal(list.find(x => x.id === currentId).name, "旧预设");
  assert.equal((await (await request("&id=" + id)).json()).preset.settings.uniform.values.country, "FR");
  assert.deepEqual((await (await request("", "GET", "google:other")).json()).presets, []);
  assert.equal(commits, 1);
  assert.equal((await request("&id=" + id + "&revision=" + recovered.updatedAt, "DELETE")).status, 200);
  assert.equal((await (await request()).json()).presets.length, 1);
  assert.equal(commits, 1);
});
