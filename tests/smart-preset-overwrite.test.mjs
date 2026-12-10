import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFile, mkdtemp, cp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { handleSmartPresets } from "../src/smart-preset-api.js";

const endpoint = "/api/smart/presets";
const oldPreset = { name: "CH直出", enabled: ["country"], values: { country: "US" } };
const newPreset = { ...oldPreset, values: { country: "FR" } };

async function assertOverwrite(send) {
  const created = await send("POST", { body: oldPreset });
  assert.equal(created.status, 201);
  const { preset } = await created.json();
  const duplicate = await send("POST", { body: newPreset });
  assert.equal(duplicate.status, 409);
  assert.deepEqual((await duplicate.json()).conflict, { id: preset.id, name: preset.name });
  const list = async (owner) => (await (await send("GET", { owner })).json()).presets;
  assert.equal((await list())[0].values.country, "US");

  const wrongOrigin = await send("PUT", { id: preset.id, body: newPreset, crossOrigin: true });
  assert.equal(wrongOrigin.status, 403);
  assert.equal((await send("PUT", { id: preset.id, body: newPreset, owner: null })).status, 401);
  assert.equal((await send("PUT", { id: preset.id, body: newPreset, owner: "other" })).status, 404);
  assert.deepEqual(await list("other"), []);
  assert.equal((await send("PUT", { id: "missing", body: newPreset })).status, 404);
  assert.equal((await send("PUT", { id: preset.id, body: { ...newPreset, name: "not the same" } })).status, 404);
  assert.equal((await send("PUT", { id: "..", body: newPreset })).status, 400);
  assert.equal((await list())[0].values.country, "US");

  const updated = await send("PUT", { id: preset.id, body: newPreset });
  assert.equal(updated.status, 200);
  const { preset: saved } = await updated.json();
  assert.equal(saved.id, preset.id);
  assert.equal(saved.name, preset.name);
  assert.equal(saved.values.country, "FR");
  assert.deepEqual(saved.enabled, ["country"]);
  assert.deepEqual(await list(), [saved]);
}

function makeRequest(origin, method, { id, body, crossOrigin } = {}, headers = {}) {
  const url = new URL(endpoint, origin);
  if (id) url.searchParams.set("id", id);
  return new Request(url, {
    method, headers: {
      ...headers, Origin: crossOrigin ? "https://example.net" : origin, "Content-Type": "application/json",
    }, ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

test("Sites SQL API confirms duplicate, then overwrites only the existing owner's record", async (t) => {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec(await readFile(new URL("../drizzle/0000_smart_presets.sql", import.meta.url), "utf8"));
  const db = { prepare(sql) {
    const stmt = sqlite.prepare(sql);
    return { bind: (...args) => ({
      first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }),
      run: () => ({ meta: stmt.run(...args) }),
    }) };
  } };
  await assertOverwrite((method, { owner = "owner", ...opts } = {}) => handleSmartPresets(
    makeRequest("https://example.com", method, opts, owner ? { "oai-authenticated-user-id": owner } : {}), db,
  ));
});

test("Cloud Run Node API preserves the existing local record and checks the signed-in account", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "frame-preset-test-"));
  const secret = randomUUID();
  const restore = Object.fromEntries(["SESSION_SECRET", "PRESET_STORE"].map(key => [key, process.env[key]]));
  process.env.SESSION_SECRET = secret;
  process.env.PRESET_STORE = "file";
  t.after(async () => {
    for (const [key, value] of Object.entries(restore)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(dir, { recursive: true, force: true });
  });
  const root = new URL("../", import.meta.url);
  for (const file of ["preset-store.mjs", "auth.mjs", "src", "package.json"]) {
    await cp(new URL(file, root), join(dir, file), { recursive: true, filter: source => !source.includes("polybuzz-chat") });
  }
  const { handlePresetRequest } = await import(pathToFileURL(join(dir, "preset-store.mjs")).href);
  const server = createServer(handlePresetRequest);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await assertOverwrite((method, { owner = "owner", ...opts } = {}) => {
    const headers = {};
    if (owner) {
      const payload = Buffer.from(JSON.stringify({ id: owner, exp: Math.floor(Date.now() / 1000) + 60 })).toString("base64url");
      const sig = createHmac("sha256", secret).update(payload).digest("base64url");
      headers.cookie = `frame_session=${payload}.${sig}`;
    }
    return fetch(makeRequest(origin, method, opts, headers));
  });
});
