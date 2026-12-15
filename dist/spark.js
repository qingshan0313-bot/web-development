(() => {
  const byId = name => document.getElementById("spark-" + name);
  const dialog = document.getElementById("spark");
  const token = byId("token"), prompt = byId("prompt"), type = byId("type");
  const status = byId("status"), results = byId("results"), task = byId("id");
  const controls = dialog.querySelectorAll("input,select,textarea,button:not(#spark-close)");
  let retryKey;
  byId("open").onclick = () => dialog.showModal();
  byId("close").onclick = () => dialog.close();
  for (const field of [token, prompt, type, byId("model"), byId("duration"), byId("style")]) field.oninput = () => { retryKey = null; };

  const get = key => document.getElementById("portrait-" + key);
  const editor = document.getElementById("portrait"), canvas = get("preview");
  const ctx = canvas.getContext("2d"), position = get("position"), fit = get("fit"), time = get("time");
  const duration = byId("duration"), model = byId("model"), style = byId("style");
  let source, sourceUrl, target, reference;
  const actions = editor.querySelectorAll(".portrait-actions button");
  function resetSource() {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    source = null;
    ctx.clearRect(0, 0, 720, 1280);
    time.parentElement.hidden = true;
    actions.forEach(button => button.disabled = true);
  }
  function draw() {
    if (!source) return;
    const w = source.videoWidth || source.naturalWidth, h = source.videoHeight || source.naturalHeight;
    if (!w || !h || source.seeking) return;
    const cover = Math.max(720/w, 1280/h), contain = Math.min(720/w, 1280/h);
    const layer = (scale, anchor) => ctx.drawImage(source, (720-w*scale)*anchor,
      (1280-h*scale)*anchor, w*scale, h*scale);
    ctx.fillRect(0, 0, 720, 1280);
    if (fit.value === "fit") {
      ctx.save();
      ctx.filter = "blur(32px)";
      layer(cover * 1.15, 0.5);
      ctx.restore();
      layer(contain, position.value / 100);
    } else layer(cover, position.value / 100);
    get("info").textContent = w + " × " + h + " → 720 × 1280";
    actions.forEach(button => button.disabled = false);
    get("expand").disabled = Math.abs(w/h - 9/16) < 0.005;
  }
  function load(file) {
    resetSource();
    get("info").textContent = file ? "正在读取…" : "请选择素材";
    if (!file) return;
    const video = file.type.startsWith("video/");
    const media = source = document.createElement(video ? "video" : "img");
    media.onerror = () => { if (source === media) get("info").textContent = "无法读取，请换一份素材。"; };
    media.onload = media.onseeked = draw;
    media.onloadeddata = () => {
      if (media !== source) return;
      time.parentElement.hidden = false;
      time.max = Math.max(0, media.duration - 0.04);
      time.value = 0;
      draw();
    };
    media.muted = true;
    media.src = sourceUrl = URL.createObjectURL(file);
  }
  document.addEventListener("frame:portrait", e => {
    target = e.detail;
    get("file").value = "";
    get("apply").hidden = target.videoOnly;
    position.value = 50;
    fit.value = "crop";
    editor.showModal();
    load(target.file);
  });
  get("close").onclick = () => editor.close();
  editor.onclose = resetSource;
  get("file").onchange = e => load(e.target.files[0]);
  time.oninput = () => {
    actions.forEach(button => button.disabled = true);
    source.currentTime = Number(time.value);
  };
  fit.onchange = position.oninput = draw;
  get("save").onclick = () => {
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/jpeg", .94);
    a.download = "portrait.jpg";
    a.click();
  };
  get("apply").onclick = () => canvas.toBlob(blob => {
    if (blob && target.apply(new File([blob], "portrait.jpg", {type:blob.type}))) editor.close();
  }, "image/jpeg", .94);
  function configure() {
    byId("reference").hidden = !reference;
    type.parentElement.hidden = !!reference;
    model.parentElement.hidden = !!reference || type.value !== "image";
    style.parentElement.hidden = type.value !== "image";
    duration.parentElement.hidden = type.value !== "video";
    retryKey = null;
  }
  type.onchange = configure;
  byId("detach").onclick = () => {
    reference = null;
    byId("reference").querySelector("img").removeAttribute("src");
    configure();
  };
  for (const op of ["expand", "enhance", "video"]) get(op).onclick = () => {
    if (byId("submit").disabled) return alert("请等待当前 Spark 任务完成。");
    const video = op === "video", expand = op === "expand";
    let image = canvas, extension;
    if (expand) {
      const w = source.videoWidth || source.naturalWidth, h = source.videoHeight || source.naturalHeight;
      const scale = Math.min(576/w, 1024/h);
      image = document.createElement("canvas");
      image.width = Math.max(16, Math.round(w*scale/16)*16);
      image.height = Math.max(16, Math.round(h*scale/16)*16);
      image.getContext("2d").drawImage(source, 0, 0, image.width, image.height);
      const x = (576-image.width)/2, y = (1024-image.height)/2;
      extension = { left:x, right:x, top:y, bottom:y };
    }
    reference = { frame:image.toDataURL("image/jpeg", .93), target, extension,
      capability:video ? undefined : expand ? "image_expansion" : "image_refinement" };
    byId("operation").textContent = video ? "画面生视频" : expand ? "原图扩展至 9:16" : "图片增强 · 2K";
    byId("reference").querySelector("img").src = reference.frame;
    type.value = video ? "video" : "image";
    prompt.value = video ? "保持角色和构图一致，轻微呼吸、自然眨眼，镜头固定，首尾动作自然衔接，不添加文字。" :
      expand ? "向外自然延展背景，保持主体、光影和透视一致，不新增人物或文字。" :
      "保留构图、人物五官和原有风格，增强细节与光影，去除模糊和噪点。";
    configure();
    results.replaceChildren();
    status.textContent = "";
    editor.close();
    dialog.showModal();
  };
  function parameters() {
    if (!reference) return type.value === "image" ? { model:model.value } : {};
    const { frame, extension, capability } = reference;
    return { frame, extension, capability, duration:Number(duration.value), style:style.value.trim() };
  }
  function addApply(url, slot, video) {
    const button = document.createElement("button");
    button.className = "button secondary mini";
    button.textContent = video ? "使用此视频" : "继续适配或生视频";
    button.onclick = async () => {
      button.disabled = true;
      try {
        const response = await fetch(url, { credentials:"omit", referrerPolicy:"no-referrer" });
        if (!response.ok) throw Error();
        const blob = await response.blob();
        const file = new File([blob], video ? "spark.mp4" : "spark.jpg",
          {type:video ? "video/mp4" : blob.type});
        if (video) {
          if (slot.apply(file)) dialog.close();
          else status.textContent = "未替换素材，请检查原试玩页面。";
        } else {
          dialog.close();
          document.dispatchEvent(new CustomEvent("frame:portrait", {detail:{...slot,file}}));
        }
      } catch {
        status.textContent = "无法直接读取，请打开结果下载后在试玩中导入。";
      } finally { button.disabled = false; }
    };
    results.append(button);
  }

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
        ? await call(action, { ...parameters(), promptText, idempotencyKey: retryKey ??= crypto.randomUUID() })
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
        if (generate && reference) addApply(url, reference.target, action === "video");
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
