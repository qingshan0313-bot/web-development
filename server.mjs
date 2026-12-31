import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { handleSmartRequest } from "./smart-relay.mjs";
import { handleAuthRequest } from "./auth.mjs";
import { handlePresetRequest } from "./preset-store.mjs";

const development = process.argv.includes("--dev");
const production = process.argv.includes("--production");
const portArgument = process.argv.indexOf("--port");
const hostArgument = process.argv.indexOf("--host");
const host = hostArgument === -1 ? "127.0.0.1" : process.argv[hostArgument + 1];
if (!host || host.startsWith("--") || (development && production)) {
  console.error(
    "Provide a valid --host value and choose either --dev or --production.",
  );
  process.exit(1);
}
const port = Number(
  (portArgument === -1 ? undefined : process.argv[portArgument + 1]) ||
    process.env.PORT ||
    (production ? 8080 : development ? 4173 : 4174),
);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(
    "Invalid port. Use --port followed by a number from 1 to 65535.",
  );
  process.exit(1);
}

const root = fileURLToPath(
  new URL(development ? "./src/" : "./dist/", import.meta.url),
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".avif": "image/avif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
};

function preferredEncoding(header = "") {
  const weights = new Map(header.toLowerCase().split(",").map((part) => {
    const [name, parameter] = part.trim().split(/\s*;\s*/, 2);
    const quality = parameter === undefined ? 1 : Number(parameter.replace(/^q\s*=\s*/, ""));
    return [name, quality >= 0 && quality <= 1 ? quality : 0];
  }));
  const brotli = weights.get("br") ?? weights.get("*") ?? 0;
  const gzip = weights.get("gzip") ?? weights.get("*") ?? 0;
  if (brotli <= 0 && gzip <= 0) return null;
  return brotli >= gzip ? "br" : "gzip";
}

const server = http.createServer(async (request, response) => {
  if (await handleAuthRequest(request, response)) return;
  if (await handlePresetRequest(request, response)) return;
  if (await handleSmartRequest(request, response)) return;
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end("Method not allowed");
    return;
  }
  let file, url;
  try {
    url = new URL(request.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    if (pathname === "/polybuzz-chat") {
      response.writeHead(308, {Location: "/polybuzz-chat/" + url.search});
      response.end();
      return;
    }
    const directory = pathname === "/" || pathname === "/polybuzz-chat/";
    file = path.resolve(root, "." + pathname + (directory ? "index.html" : ""));
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }
  const relative = path.relative(root, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  if (relative.split(path.sep)[0] === ".compressed") {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  try {
    let content;
    const wasmPart = development && /^ffmpeg-core\.wasm\.part([01])$/.exec(path.basename(file));
    if (wasmPart && path.dirname(file) === path.join(root, "vendor", "ffmpeg")) {
      const bytes = await readFile(path.join(root, "vendor", "ffmpeg", "ffmpeg-core.wasm"));
      const start = Number(wasmPart[1]) * 16 * 1024 * 1024;
      content = bytes.subarray(start, start + 16 * 1024 * 1024);
    } else content = await readFile(file);
    if (development && file === path.join(root, "index.html")) {
      content = Buffer.from(
        content
          .toString("utf8")
          .replace(
            '<script src="app.bundle.js" defer></script>',
            '<script type="module" src="app.js"></script>',
          ),
      );
    }
    const extension = path.extname(file);
    const headers = {
      "Content-Type": types[extension] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (!development && /\.(html|js|css|svg)$/.test(extension)) {
      const version = createHash("sha256").update(content).digest("hex").slice(0, 16);
      headers.ETag = `W/"${version}"`;
      headers["Cache-Control"] = extension !== ".html" && url.searchParams.get("v") === version
        ? "public, max-age=31536000, immutable"
        : "public, no-cache";
      if (extension !== ".svg") {
        headers.Vary = "Accept-Encoding";
        const encoding = preferredEncoding(request.headers["accept-encoding"]);
        if (encoding) {
          const suffix = encoding === "br" ? ".br" : ".gz";
          try {
            content = await readFile(path.join(root, ".compressed", relative + suffix));
            headers["Content-Encoding"] = encoding;
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
          }
        }
      }
      const validators = request.headers["if-none-match"]?.split(",").map((tag) => tag.trim().replace(/^W\//, ""));
      if (validators?.some((tag) => tag === "*" || tag === `"${version}"`)) {
        response.writeHead(304, headers);
        response.end();
        return;
      }
    }
    headers["Content-Length"] = content.length;
    response.writeHead(200, headers);
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    response.writeHead(
      error.code === "ENOENT" || error.code === "EISDIR" ? 404 : 500,
    );
    response.end(
      "Unable to read this file. Run npm run build before previewing.",
    );
  }
});

server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Choose another with --port.`
      : error.message,
  );
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const url = `http://${host === "0.0.0.0" ? "127.0.0.1" : host.includes(":") ? `[${host}]` : host}:${port}`;
  console.log(
    `Frame ${development ? "development" : production ? "production" : "production preview"}: ${url}`,
  );
  console.log(`Listening on ${host}:${port}`);
  console.log(
    development
      ? "Edit src/ and refresh your browser. Ctrl+C to stop."
      : "Serving dist/. Ctrl+C to stop.",
  );
  if (process.argv.includes("--open")) {
    const command = process.platform === "darwin" ? "open" : process.platform === "win32" ? "rundll32.exe" : "xdg-open";
    const args = process.platform === "win32" ? ["url.dll,FileProtocolHandler", url] : [url];
    const browser = spawn(command, args, { stdio: "ignore" });
    const report = () => console.error(`Could not open the browser. Open ${url} manually.`);
    browser.on("error", report);
    browser.on("exit", (code) => { if (code) report(); });
  }
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close());
