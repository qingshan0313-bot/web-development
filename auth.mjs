import crypto from "node:crypto";

const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const SESSION_COOKIE = "frame_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const EPHEMERAL_SECRET = crypto.randomBytes(32);

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

function getSessionSecret() {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || "").trim() || null;
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return Buffer.from(padded, "base64");
}

function base64UrlEncode(buf) {
  return Buffer.from(buf).toString("base64url");
}

async function getGoogleCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const response = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("无法获取 Google 公钥证书。");
  const data = await response.json();
  const maxAgeMatch = /max-age=(\d+)/i.exec(response.headers.get("cache-control") || "");
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  cachedCerts = Array.isArray(data.keys) ? data.keys : [];
  cachedCertsExpiresAt = now + Math.max(60_000, maxAgeMs);
  return cachedCerts;
}

export async function verifyGoogleIdToken(idToken) {
  const clientId = getGoogleClientId();
  if (!clientId) throw new Error("服务端未配置 GOOGLE_CLIENT_ID。");
  if (typeof idToken !== "string") throw new Error("无效的 Google 登录凭据。");

  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Google 登录凭据格式无效。");
  const [headerB64, payloadB64, signatureB64] = parts;

  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
  } catch {
    throw new Error("无法解析 Google 登录凭据。");
  }

  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("不支持的签名算法。");
  }

  let certs = await getGoogleCerts(false);
  let jwk = certs.find((k) => k.kid === header.kid);
  if (!jwk) {
    certs = await getGoogleCerts(true);
    jwk = certs.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw new Error("未找到匹配的 Google 公钥。");

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  const valid = verifier.verify(publicKey, base64UrlDecode(signatureB64));
  if (!valid) throw new Error("Google 登录签名验证失败。");

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== clientId) throw new Error("Google 登录 Client ID 不匹配。");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) {
    throw new Error("Google 登录签发方无效。");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Google 登录凭据已过期，请重试。");
  }
  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("Google 账号标识无效。");
  }

  return {
    id: `google:${payload.sub}`,
    provider: "google",
    name: typeof payload.name === "string" ? payload.name : "",
    email: typeof payload.email === "string" ? payload.email : "",
    picture: typeof payload.picture === "string" ? payload.picture : "",
  };
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) cookies[key] = val;
  }
  return cookies;
}

function signSession(user) {
  const payload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payloadB64).digest();
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

function verifySession(token) {
  if (typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot === -1) return null;
  const payloadB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(payloadB64).digest();
  let actualSig;
  try {
    actualSig = base64UrlDecode(sigB64);
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (typeof payload.id !== "string" || !payload.id) return null;
    return {
      id: payload.id,
      provider: payload.provider || "google",
      name: payload.name || "",
      email: payload.email || "",
      picture: payload.picture || "",
    };
  } catch {
    return null;
  }
}

export function getAuthenticatedUser(request, { trustSiteIdentity = true } = {}) {
  const oaiUser = request.headers["oai-authenticated-user-id"];
  if (trustSiteIdentity && typeof oaiUser === "string" && oaiUser.trim()) {
    return { id: oaiUser.trim(), provider: "chatgpt", name: "", email: "", picture: "" };
  }
  const cookies = parseCookies(request.headers.cookie);
  return verifySession(cookies[SESSION_COOKIE]);
}

function isHttpsRequest(request) {
  const proto = request.headers["x-forwarded-proto"];
  return proto === "https" || request.socket?.encrypted === true;
}

function isSameOrigin(request) {
  const originHeader = request.headers.origin;
  const hostHeader = request.headers.host;
  if (!originHeader || !hostHeader) return false;
  try {
    const origin = new URL(originHeader);
    return ["https:", "http:"].includes(origin.protocol) && origin.host === hostHeader;
  } catch {
    return false;
  }
}

function sendJson(response, status, body, extraHeaders = {}) {
  const data = Buffer.from(JSON.stringify(body));
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": data.length,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(data);
}

async function readJsonBody(request, maxBytes = 16_384) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("请求体过大。");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export async function handleAuthRequest(request, response) {
  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    return false;
  }

  if (url.pathname === "/api/auth/config") {
    if (request.method !== "GET") {
      sendJson(response, 405, { error: "不支持此请求方式。" });
      return true;
    }
    sendJson(response, 200, {
      googleClientId: getGoogleClientId(),
      user: getAuthenticatedUser(request),
    });
    return true;
  }

  if (url.pathname === "/api/auth/google") {
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "不支持此请求方式。" });
      return true;
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "请从 Frame 页面登录。" });
      return true;
    }
    try {
      const body = await readJsonBody(request);
      const user = await verifyGoogleIdToken(body?.credential);
      const token = signSession(user);
      const secure = isHttpsRequest(request) ? "; Secure" : "";
      sendJson(
        response,
        200,
        { user },
        {
          "Set-Cookie": `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`,
        },
      );
    } catch (error) {
      sendJson(response, 401, { error: error?.message || "Google 登录失败。" });
    }
    return true;
  }

  if (url.pathname === "/api/auth/logout") {
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "不支持此请求方式。" });
      return true;
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "请从 Frame 页面操作。" });
      return true;
    }
    const secure = isHttpsRequest(request) ? "; Secure" : "";
    sendJson(
      response,
      200,
      { ok: true },
      {
        "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`,
      },
    );
    return true;
  }

  return false;
}
