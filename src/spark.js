(() => {
  const byId = name => document.getElementById("spark-" + name);
  const dialog = document.getElementById("spark");
  const token = byId("token"), prompt = byId("prompt"), type = byId("type");
  const status = byId("status"), results = byId("results"), task = byId("id");
  const controls = dialog.querySelectorAll("input,select,textarea,button:not(#spark-close)");
  let retryKey;
  byId("open").onclick = () => dialog.showModal();
  byId("close").onclick = () => dialog.close();
  for (const field of [token, prompt, type]) field.oninput = () => { retryKey = null; };

  async function call(action, params) {
    const response = await fetch("/api/spark", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-QS-Smart": "1" },
      body: JSON.stringify({ action, token: token.value.trim(), ...params }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "请求失败。");
    return data;
  }

  async function run(action) {
    const promptText = prompt.value.trim();
    const generate = action === "image" || action === "video";
    if (!token.value.trim()) return status.textContent = "请先填写 Token。";
    if (generate && !promptText) return status.textContent = "请输入提示词。";
    if (generate && !confirm("确认提交" + (action === "image" ? "图片" : "视频") + "生成任务？可能消耗 Spark 额度。")) return;
    controls.forEach(control => control.disabled = true);
    status.textContent = action === "test" ? "正在测试连接…" : "正在请求 Spark…";
    try {
      if (action === "test") {
        await call(action);
        status.textContent = "连接成功";
        return;
      }
      results.replaceChildren();
      let data = generate
        ? await call(action, { promptText, idempotencyKey: retryKey ??= crypto.randomUUID() })
        : await call("status", { reqId: Number(task.value) });
      retryKey = null;
      task.value = data.reqId || "";
      while (!data.done && !data.resultUrls.length) {
        status.textContent = "任务 " + task.value + " · " + data.status + "，将自动更新进度，请保留此页面。";
        await new Promise(resolve => setTimeout(resolve, 6000));
        data = await call("status", { reqId: Number(task.value) });
      }
      status.textContent = "任务 " + task.value + " · " + (data.resultUrls.length ? "生成完成" : "未取得结果 · " + data.status);
      data.resultUrls.forEach((url, i) => {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "打开生成结果 " + (i + 1) + " ↗";
        results.append(link);
      });
    } catch (error) {
      status.textContent = (error instanceof SyntaxError ? "当前服务未启用 Spark 接口。" : error.message)
        + (task.value ? " 可在「查询已有任务」中继续查询。" : "");
    } finally {
      controls.forEach(control => control.disabled = false);
    }
  }
  byId("test").onclick = () => run("test");
  byId("submit").onclick = () => run(type.value);
  byId("query").onclick = () => run("status");
})();
