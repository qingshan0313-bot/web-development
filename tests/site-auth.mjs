import assert from "node:assert/strict";
import worker from "../worker/index.js";

async function config(headers, method = "GET") {
  const req = new Request("https://example.test/api/auth/config", { headers, method });
  const response = await worker.fetch(req, {});
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  return response;
}
const id = { "oai-authenticated-user-id": "example" };
const email = { "oai-authenticated-user-email": "user@example.test" };
assert.deepEqual(await (await config(email)).json(), { provider: "chatgpt", user: null });
assert.deepEqual(await (await config(id)).json(), { provider: "chatgpt", user: { name: "已登录" } });
for (const [encoded, expected] of [[encodeURIComponent("小明"), "小明"], ["%xy", email["oai-authenticated-user-email"]]]) {
  const response = await config({ ...id, ...email,
    "oai-authenticated-user-full-name": encoded,
    "oai-authenticated-user-full-name-encoding": "percent-encoded-utf-8",
  });
  assert.deepEqual(await response.json(), { provider: "chatgpt", user: { name: expected } });
}
assert.equal((await config(id, "POST")).status, 405);
