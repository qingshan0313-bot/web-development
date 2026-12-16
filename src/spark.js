import { sparkRequest } from "./spark-request.js";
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

  const storageKey = "frame:ad-spark:token";
  const remember = byId("remember"), forget = byId("forget"), storageNote = byId("storage");
  let saved = "";
  function storageState() {
    const unchanged = saved && saved === token.value.trim();
    forget.hidden = !saved;
    byId("test").textContent = remember.checked && !unchanged ? "测试并保存" : "测试连接";
    storageNote.textContent = unchanged ? "已保存在此浏览器，下次打开同一网址自动填入。退出 Frame 时清除。" :
      saved ? "测试成功后替换已保存的 Token。" :
      "勾选后点击「测试并保存」。仅在此浏览器明文保存，请勿在共享设备使用。";
  }
  function removeSaved(clearInput) {
    try {
      localStorage.removeItem(storageKey);
      if (clearInput) token.value = "";
      saved = "";
      remember.checked = false;
      retryKey = null;
      storageState();
      status.textContent = clearInput ? "已清除 Token。" : "已取消保存，当前页面仍可使用。";
    } catch {
      remember.checked = !!saved;
      storageNote.textContent = "无法清除，请在浏览器设置中清除此站点的数据。";
    }
  }
  try {
    saved = localStorage.getItem(storageKey) || "";
    token.value = saved;
    remember.checked = !!saved;
    storageState();
  } catch {
    storageNote.textContent = "浏览器禁用了本地存储，Token 仅在本页使用。";
    remember.disabled = true;
  }
  remember.onchange = () => {
    if (!remember.checked && saved) removeSaved(false);
    else storageState();
  };
  token.addEventListener("input", storageState);
  forget.onclick = () => removeSaved(true);
  document.getElementById("global-logout-btn")?.addEventListener("click", () => removeSaved(true));
  window.addEventListener("storage", event => {
    if ((event.key === storageKey || event.key === null) && saved && event.newValue !== saved) {
      if (token.value.trim() === saved) token.value = "";
      saved = "";
      remember.checked = false;
      retryKey = null;
      storageState();
      status.textContent = "其他页面已更新保存设置，请刷新后查看。";
    }
  });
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

  function addSharedUse(url, mediaType) {
    const button=document.createElement("button");
    button.className="button secondary mini";button.textContent="加入 Frame 共用素材";
    button.onclick=async()=>{
      button.disabled=true;
      try{
        const source=new URL(url);
        if(source.protocol!=="https:")throw Error("结果链接不支持 HTTPS");
        const res=await fetch(source,{credentials:"omit",referrerPolicy:"no-referrer"});
        if(!res.ok)throw Error("无法打开结果");
        const blob=await res.blob();
        if(blob.size>500*1024*1024)throw Error("单个结果不能超过 500 MB");
        const mime=blob.type;
        let ext=mime.split("/")[1]?.split(";")[0];
        if(!/^(image|audio|video)\//.test(mime)||!/^[a-z0-9]+$/.test(ext||""))
          throw Error("结果类型无法识别，请保存到本地再导入");
        const file=new File([blob], "spark-"+mediaType+"."+ext,{type:mime});
        if(document.dispatchEvent(new CustomEvent("frame:save-shared-material",{cancelable:true,detail:{file}})))throw Error("Frame 未接收文件");
        status.textContent="已添加到共用素材；不会修改已有素材。";
      }catch(e){status.textContent="无法直接加入："+e.message+"。可打开生成结果并下载，再从 Frame 导入。";}
      finally{button.disabled=false}
    };
    results.append(button);
  }
  const direct = location.origin === "https://qsstudio-269306316441.us-central1.run.app";
  if (direct) byId("route").textContent = "浏览器直连 Spark · 请连接公司内网或 VPN，并允许本地网络访问。Token 不经 Frame 云服务器。";

  async function callDirect(body) {
    const readOnly = body.action === "test" || body.action === "status";
    for (let attempt = 0; ; attempt++) {
      const signal = AbortSignal.timeout(readOnly ? 15000 : 90000);
      let response;
      try {
        response = await sparkRequest(body, signal, fetch);
      } catch (error) {
        if (readOnly && !attempt) continue;
        const reason = signal.aborted ? "直连 Spark 超时" :
          error instanceof SyntaxError ? "Spark 响应格式异常" : "无法直连 Spark";
        throw new Error(reason + "，请检查内网、VPN 和浏览器的本地网络访问权限。" +
          (readOnly ? "" : "提交状态未知，请先核实 Spark 记录。"));
      }
      if (readOnly && !attempt && [502,503,504].includes(response.status)) continue;
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Spark 请求失败。");
      return data;
    }
  }

  async function call(action, params) {
    if (direct) return callDirect({ action, token: token.value.trim(), ...params });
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
        const tested = token.value.trim();
        await call(action);
        status.textContent = "连接成功";
        if (remember.checked && tested === token.value.trim() && tested !== saved) {
          try {
            localStorage.setItem(storageKey, tested);
            saved = tested;
            storageState();
            status.textContent = "连接成功，Token 已保存。";
          } catch {
            status.textContent = "连接成功，但浏览器不允许保存 Token。";
          }
        }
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
        addSharedUse(url,generate?action:"result");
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
