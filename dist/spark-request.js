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

export async function sparkRequest(body, signal, sparkFetch) {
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
    method: "POST", redirect: "error", credentials: "omit", referrerPolicy: "no-referrer", signal,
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
