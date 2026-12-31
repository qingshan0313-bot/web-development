import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const pages = [
  { path: "/", file: "index.html", assets: ["styles.css", "editor-workspace.css", "workbench.css", "covers.css", "mix.css", "smart.css", "app.bundle.js"] },
  { path: "/polybuzz-chat/", file: "polybuzz-chat/index.html", assets: ["frame-host.css", "studio.bundle.js"] },
];
const cloud = ["https://framestudiobyqs.cloud.run", "https://qsstudio-269306316441.us-central1.run.app"];
const sites = "https://qs-studio.qingshan0313.chatgpt.site";

function fingerprints(html, assets) {
  const found = new Map();
  for (const [, url] of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    const parsed = new URL(url, "https://frame.local/");
    const name = parsed.pathname.split("/").at(-1);
    const value = parsed.searchParams.get("v");
    if (assets.includes(name) && /^[a-f0-9]{8,64}$/i.test(value || "")) found.set(name, value);
  }
  return Object.fromEntries(assets.map(name => [name, found.get(name) || null]));
}

let build = "dist/client", cloudOnly = false, customOrigins = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const next = () => {
    const v = args[++i];
    if (!v || v.startsWith("--")) throw new Error("缺少选项值");
    return v;
  };
  if (args[i] === "--build") build = next();
  else if (args[i] === "--cloud-only") cloudOnly = true;
  else if (args[i] === "--origin") {
    const url = new URL(next());
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
      throw new Error("--origin 需要不含凭据的 HTTP(S) 地址");
    customOrigins.push(url.origin);
  } else if (args[i] === "--help") {
    console.log("node verify-release.mjs [--build dist/client] [--cloud-only | --origin URL ...]");
    process.exit();
  } else throw new Error("未知选项：" + args[i]);
}
const origins = customOrigins.length ? customOrigins : cloudOnly ? cloud : [...cloud, sites];
const expected = await Promise.all(pages.map(async page => {
  const versions = fingerprints(await readFile(resolve(build, page.file), "utf8"), page.assets);
  if (Object.values(versions).some(value => !value))
    throw new Error("本地构建缺少指纹：" + page.file);
  return versions;
}));

const results = await Promise.all(origins.flatMap(origin => pages.map(async (page, i) => {
  const url = new URL(page.path, origin);
  url.searchParams.set("frame-verify", String(Date.now()));
  try {
    const response = await fetch(url, {
      headers: { "Cache-Control": "no-cache, no-store" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const actual = fingerprints(await response.text(), page.assets);
    const mismatches = Object.keys(expected[i]).filter(key => expected[i][key] !== actual[key]);
    if (mismatches.length) throw new Error(mismatches.map(key =>
      key + " 预期 " + expected[i][key] + "，实际 " + (actual[key] || "缺失")).join("；"));
    return { ok: true, message: "通过 " + origin + page.path };
  } catch (error) {
    return { ok: false, message: "未通过 " + origin + page.path + "：" + error.message };
  }
})));

for (const { message } of results) console.log(message);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
