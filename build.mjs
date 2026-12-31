import { readFile, writeFile, copyFile, mkdir, cp, unlink, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

const root = new URL("./", import.meta.url);
const sitesBuild = process.argv.includes("--sites");
const dist = new URL("dist/", root);
const browserOutput = sitesBuild ? new URL("client/", dist) : dist;
const browserFiles = [
  "index.html",
  "styles.css",
  "editor-workspace.css",
  "workbench.css",
  "chat.css",
  "choice.css",
  "mix.css",
  "smart.css",
  "preflight.css",
  "spark.js",
  "spark-request.js",
  "icon.svg",
  "chatgpt-icon.svg",
];
const modules = [
  "editor-workspace",
  "media-slot",
  "tool-catalog",
  "workbench-art",
  "workbench",
  "subtitle-model",
  "undo-history",
  "media",
  "media-libraries",
  "prores-export",
  "video-export",
  "video",
  "chat-model",
  "chat-renderer",
  "chat-multitrack",
  "chat-ui",
  "choice-model",
  "choice-renderer",
  "choice-audio",
  "choice-ui",
  "playable-runtime",
  "playable-scene",
  "playable-templates",
  "playable-drafts",
  "playable-editor",
  "playable-export-checks",
  "playable",
  "mix-model",
  "video-join",
  "endcard-model",
  "endcard-paint",
  "endcard-scenes",
  "workbench-files",
  "endcard-ui",
  "mix-preview",
  "mix-sheet-model",
  "mix-sheet",
  "mix-ui",
  "smart-model",
  "smart-media",
  "smart-optimize",
  "smart-ai",
  "smart-ui",
  "preflight-model",
  "preflight-media",
  "preflight-ui",
  "account-preset-model",
  "account-preset-ui",
];
const bindings = new Map();
function connectImports(code) {
  return code.replace(
    /^import\s*\{([\s\S]*?)\}\s*from\s+["']\.\/([^"']+)\.js["'];?/gm,
    (_, names, dependency) => {
      if (!bindings.has(dependency))
        throw new Error(
          `Unknown or unordered module dependency: ${dependency}`,
        );
      return `const {${names}} = ${bindings.get(dependency)};`;
    },
  );
}
await mkdir(browserOutput, { recursive: true });
await cp(new URL("src/covers/", root), new URL("covers/", browserOutput), {recursive:true});
await cp(new URL("polybuzz-chat/", new URL("src/", root)), new URL("polybuzz-chat/", browserOutput), { recursive: true });
// The editor still uses ordered classic scripts in development. Both deployment
// targets receive the identical content-fingerprinted app shell.
const chatOutput = new URL("polybuzz-chat/", browserOutput);
const chatIndex = new URL("index.html", chatOutput);
let chatHTML = await readFile(chatIndex, "utf8");
const chatScriptTag = /<script defer src="([a-z0-9-]+\.js)(?:\?[^"]*)?"><\/script>/g;
const chatScripts = [...chatHTML.matchAll(chatScriptTag)].map(match => match[1]);
if (!chatScripts.length) throw new Error("Missing simulator entry scripts");
const chatBundleName = "polybuzz-chat/studio.bundle.js";
const chatBundle = [...await Promise.all(chatScripts.map(async file =>
  "// " + file + "\n" + await readFile(new URL(file, chatOutput), "utf8")
))].join("\n;\n");
await writeFile(new URL(chatBundleName, browserOutput), chatBundle);
const fingerprint = bytes => createHash("sha256").update(bytes).digest("hex").slice(0, 16);
chatHTML = chatHTML.replace(chatScriptTag, () => "");
chatHTML = chatHTML.replace("</body>", `<script defer src="studio.bundle.js?v=${fingerprint(chatBundle)}"></script></body>`);
const chatStyles = ["media-slot.css","style.css", "interaction-design.css", "frame-host.css"];
for (const file of chatStyles) {
  const bytes = await readFile(new URL(file, chatOutput));
  chatHTML = chatHTML.replace(new RegExp('href="' + file.replace(".", "\\.") + '(?:\\?[^"]*)?"'), `href="${file}?v=${fingerprint(bytes)}"`);
}
await writeFile(chatIndex, chatHTML);
await cp(new URL("src/vendor/", root), new URL("vendor/", browserOutput), {
  recursive: true,
});
await copyFile(
  new URL("THIRD_PARTY_NOTICES.txt", root),
  new URL("THIRD_PARTY_NOTICES.txt", browserOutput),
);
for (const file of browserFiles)
  await copyFile(new URL(`src/${file}`, root), new URL(file, browserOutput));
let bundle =
  "/* Frame Studio · browser-local tools; media library bundled alongside */\n";
for (const name of modules) {
  const code = await readFile(new URL(`src/${name}.js`, root), "utf8");
  const exports = [
    ...code.matchAll(
      /^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/gm,
    ),
  ].map((match) => match[1]);
  const binding = name.replace(/-/g, "_") + "Module";
  bundle += `const ${binding} = (() => {\n${connectImports(code).replace(/^export\s+/gm, "")}\nreturn { ${exports.join(", ")} };\n})();\n`;
  bindings.set(name, binding);
}
const app = connectImports(await readFile(new URL("src/app.js", root), "utf8"));
bundle += `(() => {\n${app}\n})();\n`;
await writeFile(new URL("app.bundle.js", browserOutput), bundle);
console.log(
  `Built ${fileURLToPath(new URL("app.bundle.js", browserOutput))} (${Buffer.byteLength(bundle)} bytes)`,
);

const indexURL = new URL("index.html", browserOutput);
const versioned = ["polybuzz-chat/media-slot.css",...browserFiles.filter((file) => /\.(css|svg|js)$/.test(file)), "app.bundle.js"];
let index = await readFile(indexURL, "utf8");
for (const file of versioned) {
  const bytes = await readFile(new URL(file, browserOutput));
  const version = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  index = index.replace(`"${file}"`, `"${file}?v=${version}"`);
}
await writeFile(indexURL, index);

const compressedOutput = new URL(".compressed/", dist);
if (!sitesBuild) {
  await mkdir(compressedOutput, { recursive: true });
  const compressBrotli = promisify(brotliCompress);
  const compressGzip = promisify(gzip);
  const brotliOptions = { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } };
  await mkdir(new URL("polybuzz-chat/", compressedOutput), { recursive: true });
  await Promise.all(["index.html", ...versioned.filter((file) => !file.endsWith(".svg")), "polybuzz-chat/index.html", chatBundleName, ...chatStyles.filter(file => file !== "media-slot.css").map(file => `polybuzz-chat/${file}`)].map(async (file) => {
    const bytes = await readFile(new URL(file, browserOutput));
    const [br, gz] = await Promise.all([compressBrotli(bytes, brotliOptions), compressGzip(bytes, { level: 9 })]);
    await Promise.all([
      writeFile(new URL(`${file}.br`, compressedOutput), br),
      writeFile(new URL(`${file}.gz`, compressedOutput), gz),
    ]);
  }));
}

const wasmURL = new URL("vendor/ffmpeg/ffmpeg-core.wasm", browserOutput);
const wasmBytes = await readFile(wasmURL);
const chunkSize = 16 * 1024 * 1024;
for (let index = 0; index < 2; index++) {
  await writeFile(new URL(`vendor/ffmpeg/ffmpeg-core.wasm.part${index}`, browserOutput), wasmBytes.subarray(index * chunkSize, (index + 1) * chunkSize));
}
await unlink(wasmURL);

if (sitesBuild) {
  const serverOutput = new URL("server/", dist);
  const hostingOutput = new URL(".openai/", dist);
  await mkdir(serverOutput, { recursive: true });
  await mkdir(hostingOutput, { recursive: true });
  await copyFile(new URL(".openai/hosting.json", root), new URL("hosting.json", hostingOutput));
  await cp(new URL("drizzle/", root), new URL("drizzle/", hostingOutput), { recursive: true });
  const workerEntry = await readFile(new URL("worker/index.js", root), "utf8");
  await writeFile(new URL("index.js", serverOutput), workerEntry.replaceAll("../src/", "./"));
  const relay = await readFile(new URL("worker/smart-relay-core.mjs", root), "utf8");
  await writeFile(new URL("smart-relay-core.mjs", serverOutput), relay.replaceAll("../src/", "./"));
  for (const file of ["spark-request.js", "smart-model.js", "smart-preset-api.js", "smart-preset-recovery.js", "account-preset-api.js", "account-preset-model.js", "chat-model.js", "choice-model.js", "mix-model.js"])
    await copyFile(new URL(`src/${file}`, root), new URL(file, serverOutput));
  await writeFile(new URL("wrangler.json", serverOutput), JSON.stringify({
    main: "index.js",
    compatibility_date: "2026-01-01",
    assets: { directory: "../client", binding: "ASSETS" },
  }, null, 2) + "\n");

  // Older static Site builds emitted the same assets directly under dist/.
  for (const entry of [...browserFiles, "app.bundle.js", "THIRD_PARTY_NOTICES.txt", "vendor/", ".compressed/"])
    await rm(new URL(entry, dist), { recursive: true, force: true });
}
