/** Ark analysis relay shared by the local server and the hosted Site. */
const MAX_REQUEST_BYTES = 20 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const UPSTREAM_ERRORS = {
  400: "模型或请求不受支持，请确认模型支持视觉输入。",
  401: "API Key 无效，请检查并重新填写。",
  403: "当前 Key 没有权限使用此模型，请检查服务开通状态。",
  404: "未找到模型或接口，请填写控制台已启用的模型 ID。",
  413: "火山方舟拒绝了过大的抽帧请求。",
  422: "火山方舟不接受当前模型或图片参数。",
  429: "服务额度不足或请求过于频繁，请稍后重试。",
};
let activeRequests = 0;

function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function errorResponse(message, status, headers) {
  return json({ error: { message } }, status, headers);
}

export function isSmartRelayPath(pathname) {
  return pathname === "/api/spark" || pathname === "/api/capabilities" || pathname === "/api/smart/analyze";
}

function failure(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

function relayFailure(code, message, status, details = {}) {
  console.warn("Ark relay failure", { code, ...details });
  return json({ error: { code, message } }, status);
}

function validatePayload(body) {
  let endpoint;
  try {
    endpoint = new URL(body?.endpoint);
  } catch {
    throw failure(400, "API 地址无效。");
  }
  if (
    endpoint.protocol !== "https:" ||
    endpoint.hostname !== "ark.cn-beijing.volces.com" ||
    endpoint.port ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    !["/api/v3/chat/completions", "/api/plan/v3/chat/completions"].includes(
      endpoint.pathname,
    )
  )
    throw failure(
      400,
      "本应用仅转发火山方舟官方接口；其他服务请使用支持浏览器跨域访问的地址。",
    );
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!apiKey || apiKey.length > 4096 || /[\r\n]/.test(apiKey))
    throw failure(400, "请填写有效的 API Key。");
  const payload = body.payload;
  if (
    !payload ||
    typeof payload.model !== "string" ||
    !payload.model.trim() ||
    payload.model.length > 200 ||
    !Array.isArray(payload.messages) ||
    !payload.messages.length ||
    payload.messages.length > 4
  )
    throw failure(400, "AI 请求参数无效。");
  let images = 0;
  const messages = payload.messages.map((message) => {
    if (!message || !["system", "user"].includes(message.role))
      throw failure(400, "AI 消息类型无效。");
    const parts =
      typeof message.content === "string"
        ? [{ type: "text", text: message.content }]
        : message.content;
    if (!Array.isArray(parts) || !parts.length || parts.length > 17)
      throw failure(400, "AI 消息内容无效。");
    const content = parts.map((part) => {
      if (
        part?.type === "text" &&
        typeof part.text === "string" &&
        part.text.length <= 30000
      )
        return { type: "text", text: part.text };
      if (
        part?.type === "image_url" &&
        typeof part.image_url?.url === "string" &&
        /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(
          part.image_url.url,
        )
      ) {
        images++;
        return { type: "image_url", image_url: { url: part.image_url.url } };
      }
      throw failure(400, "仅支持文字与本地抽取的图片，不支持远程媒体地址。");
    });
    return {
      role: message.role,
      content: typeof message.content === "string" ? content[0].text : content,
    };
  });
  if (images < 1 || images > 8) throw failure(400, "每次分析需要 1–8 张画面。");
  return {
    endpoint: endpoint.href,
    apiKey,
    payload: {
      model: payload.model.trim(),
      messages,
      stream: false,
      max_tokens: Math.min(
        4096,
        Math.max(256, Number(payload.max_tokens) || 2000),
      ),
      temperature: Math.min(2, Math.max(0, Number(payload.temperature) || 0)),
    },
  };
}

async function readJson(message, signal, limit, tooLarge, invalid) {
  signal.throwIfAborted();
  if (Number(message.headers.get("content-length")) > limit) throw tooLarge;
  if (!message.body) throw invalid;

  const reader = message.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        cancel();
        throw tooLarge;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }

  try {
    return JSON.parse(text);
  } catch {
    throw invalid;
  }
}

export async function handleSmartRelay(
  request,
  { expectedOrigin = new URL(request.url).origin, maxConcurrent = 4, sparkFetch = fetch } = {},
) {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/capabilities") {
    return request.method === "GET"
      ? json({ smartAiRelay: true })
      : errorResponse("仅支持 GET。", 405, { Allow: "GET" });
  }
  if (pathname !== "/api/spark" && pathname !== "/api/smart/analyze") return null;
  if (request.method !== "POST")
    return errorResponse("仅支持 POST。", 405, { Allow: "POST" });
  if (
    !expectedOrigin ||
    request.headers.get("origin") !== expectedOrigin ||
    request.headers.get("x-qs-smart") !== "1"
  )
    return errorResponse("请从本工具台发起分析请求。", 403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") || ""))
    return errorResponse("请求需要使用 JSON。", 415);
  if (activeRequests >= maxConcurrent)
    return errorResponse("当前分析较多，请稍后重试。", 429, { "Retry-After": "2" });

  activeRequests++;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 90000);
  const signal = AbortSignal.any([request.signal, timeout.signal]);
  let stage = "request";
  try {
    if (pathname === "/api/spark") {
      try {
        const body = await readJson(request, signal, 3 * 1024 * 1024,
          failure(413, "请求过大"), failure(400, "请求无效"));
        const readOnly = body?.action === "test" || body?.action === "status";
        const operation = body?.action === "test" ? "连接测试" : readOnly ? "进度查询" : "生成请求";
        for (let attempt = 0; ; attempt++) {
          try {
            const attemptSignal = readOnly ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : signal;
            const result = await sparkRequest(body, attemptSignal, sparkFetch);
            if (!readOnly || attempt || ![502, 503, 504].includes(result.status)) return result;
          } catch (error) {
            if (!readOnly || attempt || signal.aborted) {
              const code = error.cause?.code || error.code;
              const connectionTimeout = /CONNECT_TIMEOUT|ETIMEDOUT/.test(code);
              const timeout = connectionTimeout || signal.aborted || error.name === "TimeoutError" ||
                error.name === "AbortError" || /TIMEOUT/.test(code);
              const reason = connectionTimeout ? "连接 Spark 超时，请检查公司内网或 VPN" :
                timeout ? "等待 Spark 响应超时" :
                ["ENOTFOUND", "EAI_AGAIN"].includes(code) ? "无法解析 Spark 域名" :
                error instanceof SyntaxError ? "Spark 返回的数据格式异常" : "无法连接 Spark 服务";
              const advice = readOnly ? "请稍后重试。" : "提交状态未知，请先核实 Spark 记录，避免重复扣费。";
              return errorResponse(operation + "失败，" + reason + "。" + advice, timeout ? 504 : 502);
            }
          }
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        return errorResponse(error.status ? error.message : "Frame 未能读取请求，请重试。", error.status || 502);
      }
    }
    const body = await readJson(
      request,
      signal,
      MAX_REQUEST_BYTES,
      failure(413, "抽取画面过大，请降低画面尺寸后重试。"),
      failure(400, "AI 请求内容不是有效 JSON。"),
    );
    const { endpoint, apiKey, payload } = validatePayload(body);
    stage = "fetch";
    const upstream = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {});
      const status = upstream.status;
      if (Object.hasOwn(UPSTREAM_ERRORS, status)) {
        const retryAfter = status === 429 ? upstream.headers.get("retry-after") : null;
        return errorResponse(
          UPSTREAM_ERRORS[status],
          status,
          retryAfter ? { "Retry-After": retryAfter } : undefined,
        );
      }
      return relayFailure(
        "ARK_HTTP",
        `火山方舟返回 HTTP ${status}，请稍后重试。`,
        502,
        { upstreamStatus: status },
      );
    }
    stage = "response";
    const result = await readJson(
      upstream,
      signal,
      MAX_RESPONSE_BYTES,
      failure(502, "火山方舟返回内容过长，请重试。", "ARK_RESPONSE_SIZE"),
      failure(502, "火山方舟未返回有效 JSON，请检查模型与接口地址。", "ARK_RESPONSE_FORMAT"),
    );
    return json(result);
  } catch (error) {
    if (error.status) {
      return error.code
        ? relayFailure(error.code, error.message, error.status)
        : errorResponse(error.message, error.status);
    }
    if (signal.aborted)
      return relayFailure("ARK_TIMEOUT", "方舟转发已取消或超时，请重试。", 504, { stage });
    if (stage === "request")
      return relayFailure("ARK_REQUEST_READ", "站点未能读取完整的分析请求，请重试。", 400);
    if (stage === "response")
      return relayFailure("ARK_RESPONSE_READ", "站点未能读取完整的方舟响应，请重试。", 502);
    const networkCode = error.cause?.code;
    const errorKind = typeof error.name === "string" && /^[A-Za-z]{3,32}$/.test(error.name)
      ? error.name
      : "Error";
    const transportError = String(error.message || "");
    const reason = [
      [/outbound|egress|denied|policy|blocked|not allowed/i, "access"],
      [/dns|resolve|enotfound/i, "dns"],
      [/tls|ssl|certificate/i, "tls"],
      [/redirect/i, "redirect"],
      [/connection|network/i, "network"],
      [/timeout|timed out/i, "timeout"],
    ].find(([pattern]) => pattern.test(transportError))?.[1] ?? "unknown";
    const details = { errorKind, reason };
    if (typeof networkCode === "string" && /^[A-Z_]{3,32}$/.test(networkCode))
      details.networkCode = networkCode;
    return relayFailure("ARK_CONNECT", "站点转发服务未能连接火山方舟，请稍后重试。", 502, details);
  } finally {
    clearTimeout(timer);
    activeRequests--;
  }
}

async function sparkRequest(body, signal, sparkFetch) {
  const { token, action, promptText, reqId, idempotencyKey } = body || {};
  if (typeof token !== "string" || !/^spark_mcp_[\w-]{8,256}$/.test(token))
    return errorResponse("请填写有效的 Spark Token。", 400);
  const image = action === "image";
  let name, args;
  if (action === "test") {
    name = "get_heygen_guide";
    args = {};
  } else if (action === "status") {
    if (!Number.isSafeInteger(reqId) || reqId <= 0) return errorResponse("任务编号无效。", 400);
    name = "get_spark_task_status";
    args = { reqId };
  } else if (image || action === "video") {
    if (typeof promptText !== "string" || !promptText.trim() || promptText.length > 4000 ||
        typeof idempotencyKey !== "string" || !/^[a-f0-9-]{36}$/i.test(idempotencyKey))
      return errorResponse("请检查提示词和请求编号。", 400);
    name = image ? "submit_seedream_image" : "submit_seedance_multimodal";
    args = { promptText, idempotencyKey, ...(image ? { count: 1 } : { batchCount: 1 }) };
    if (image && body.model) {
      if (!["doubao@doubao-seedream-5-0-pro-260628", "doubao@doubao-seedream-5-0-flash-260915",
        "doubao@doubao-seedream-5-5-261028", "openai@gpt-image-2", "openai@gpt-image-2.5-flare",
        "openai@gpt-image-2.5-sunburst", "google@gemini-3-pro-image"].includes(body.model))
        return errorResponse("图片模型无效。", 400);
      Object.assign(args, { models: [body.model], size: "9:16" });
    }
    if (body.frame !== undefined) {
      if (typeof body.frame !== "string" || !body.frame.startsWith("data:image/jpeg;base64,/9j/"))
        return errorResponse("请检查参考画面。", 400);
      if (image) {
        const { capability, style, extension } = body;
        if (!["image_refinement", "image_expansion"].includes(capability) ||
            typeof style !== "string" || !style.trim() || style.length > 80)
          return errorResponse("请检查图片处理模式和风格。", 400);
        name = "submit_spark_material_task";
        args = { capability, style, promptText, idempotencyKey,
          imageFiles: [{ name: "portrait.jpg", mimeType: "image/jpeg", data: body.frame }] };
        if (capability === "image_refinement") args.size = "2k";
        else {
          args.extension = {};
          for (const key of ["top", "bottom", "left", "right"]) {
            const n = extension?.[key];
            if (!Number.isInteger(n) || n < 0 || n > 512 || n % 8)
              return errorResponse("扩图尺寸无效。", 400);
            args.extension[key] = n;
          }
        }
      } else {
      if (![4, 5, 6, 8].includes(body.duration)) return errorResponse("视频时长无效。", 400);
      Object.assign(args, {
        promptText: "[img_1] " + promptText, aspectRatio: "9:16", resolution: "720p",
        duration: body.duration, models: ["doubao@doubao-seedance-2-0-260128"],
        imageFiles: [{ name: "portrait.jpg", mimeType: "image/jpeg", data: body.frame }],
      });
      }
    }
  } else return errorResponse("未知操作。", 400);

  const response = await sparkFetch("https://marketspark.yukework.com/spark/mcp", {
    method: "POST", redirect: "error", signal,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json",
      Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  if (!response.ok)
    return errorResponse([401, 403].includes(response.status) ? "Token 无效或没有权限。" :
      "Spark 暂不可用（" + response.status + "）。", response.status);
  const raw = await response.text();
  const packets = raw.trimStart().startsWith("{") ? [raw] :
    raw.split(/\r?\n\r?\n/).map(event => event.split(/\r?\n/)
      .filter(line => line.startsWith("data:")).map(line => line.slice(5)).join("\n").trim());
  let rpc;
  for (const packet of packets) {
    if (!packet || packet === "[DONE]") continue;
    const message = JSON.parse(packet);
    if (message?.id === 1) {
      rpc = message;
      break;
    }
  }
  if (!rpc) throw new SyntaxError("Missing Spark response");
  const result = rpc.result;
  const text = result?.content?.[0]?.text;
  const safe = value => String(value || "Spark 未返回有效结果。").replaceAll(token, "***").slice(0, 400);
  if (rpc.error || !result || result.isError)
    return errorResponse(safe(rpc.error?.message || text), 422);
  const data = result.structuredContent ?? JSON.parse(text);
  if (data.error || data.ok === false || data.needConfirm)
    return errorResponse(safe(data.error?.message || data.error || data.message || data.errors || "请调整提示词后重试。"), 422);
  if (action === "test") return data.capabilities ? json({ ok: true }) : errorResponse("连接验证失败。", 502);
  const id = Number(data.reqId ?? data.tasks?.[0]?.reqId ?? reqId);
  const urls = [data.resultUrls, data.resultUrl, data.videoUrl, data.imageUrl].flat()
    .filter(url => typeof url === "string" && /^https?:\/\//i.test(url));
  if (!Number.isSafeInteger(id) && !urls.length)
    return errorResponse(safe(data.message || "未取得任务编号，请先在 Spark 核实提交记录。"), 502);
  return json({ reqId: id, done: data.done === true, resultUrls: urls,
    status: safe(data.statusText || data.status || data.message || "处理中") });
}
