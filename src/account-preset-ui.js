import { ACCOUNT_PRESET_BYTES, ACCOUNT_PRESET_PATH, ACCOUNT_PRESET_BACKUP_FORMAT, ACCOUNT_PRESET_BACKUP_BYTES, normalizeAccountPresetBackup } from "./account-preset-model.js";

export function setupAccountPresetUI({ button, tool, title, signal, capture, apply, toast, cleanup }) {
  const dialog = document.createElement("dialog");
  dialog.className = "account-preset-dialog help-dialog";
  dialog.setAttribute("aria-labelledby", "account-preset-heading");
  dialog.innerHTML = `
    <div class="account-preset-header">
      <h2 id="account-preset-heading"></h2>
      <button type="button" data-preset-action="close" class="icon-button" aria-label="关闭账号预设">×</button>
    </div>
    <p class="account-preset-status" role="status" aria-live="polite"></p>
    <a class="button primary" data-preset-signin target="_top" hidden>用 ChatGPT 登录</a>
    <button class="button secondary" type="button" data-preset-action="reload" hidden>刷新预设</button>
    <div data-preset-controls hidden>
      <form class="account-preset-form">
        <label class="field"><span>新预设名称</span><input type="text" maxlength="60" required></label>
        <button class="button primary" type="submit">保存到账号</button>
      </form>
      <label class="field"><span>我的预设</span><select></select></label>
      <div class="account-preset-actions">
        <button class="button primary" type="button" data-preset-action="apply">应用</button>
        <button class="button secondary" type="button" data-preset-action="update">${tool === "smart" ? "覆盖所选" : "更新所选"}</button>
        <button class="button secondary" type="button" data-preset-action="delete">删除</button>
      </div>
      <div class="account-preset-actions">
        <button class="button secondary" type="button" data-preset-action="import">导入备份</button>
        <button class="button secondary" type="button" data-preset-action="export">导出备份</button>
        <input type="file" accept=".json,application/json" data-preset-file hidden>
      </div>
      <p class="account-preset-note">${tool === "choices" ? "问题、选项、最终选项、外观、动画和导出设置都会一起保存，可以在其他设备恢复。" : "账号预设可在其他设备使用。图片、视频和 API Key 保留在本机。"}</p>
    </div>`;
  document.body.append(dialog);
  cleanup(() => dialog.remove());

  const $ = (selector) => dialog.querySelector(selector);
  const status = $(".account-preset-status");
  const form = $("form");
  const name = $("input[type=text]");
  const backupFile = $("[data-preset-file]");
  const list = $("select");
  const controls = $("[data-preset-controls]");
  const signIn = $("[data-preset-signin]");
  const reload = $("[data-preset-action=reload]");
  const map = new Map();
  let busy = false;
  let signedIn = false;
  let opening = 0;

  $("#account-preset-heading").textContent = `${title} · 账号预设`;
  signIn.href = `/signin-with-chatgpt?return_to=${encodeURIComponent(location.pathname + "#" + tool)}`;

  const selected = () => map.get(list.value);
  function sync() {
    controls.hidden = !signedIn;
    name.disabled = busy;
    list.disabled = busy || map.size === 0;
    $("button[type=submit]").disabled = busy;
    reload.disabled = busy;
    $("[data-preset-action=import]").disabled = busy;
    $("[data-preset-action=export]").disabled = busy || !map.size;
    for (const action of ["apply", "update", "delete"])
      $(`[data-preset-action=${action}]`).disabled = busy || !selected();
  }

  function render(active = list.value) {
    list.replaceChildren(...Array.from(map.values(), (preset) => new Option(preset.name, preset.id)));
    if (map.has(active)) list.value = active;
    else if (!list.options.length) list.add(new Option("还没有保存的预设", ""));
    sync();
  }

  async function request(method, preset, data) {
    const url = new URL(ACCOUNT_PRESET_PATH, location.origin);
    url.searchParams.set("tool", tool);
    if (preset) url.searchParams.set("id", preset.id);
    if (method === "DELETE") url.searchParams.set("revision", preset.updatedAt);
    let body;
    if (data) {
      body = JSON.stringify(data);
      if (new TextEncoder().encode(body).byteLength > ACCOUNT_PRESET_BYTES)
        throw new Error("预设超过 256 KiB，请减少需要同步的文字内容。");
    }
    const response = await fetch(url, {
      method, signal, body,
      ...(body ? { headers: { "Content-Type": "application/json" } } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || "账号预设服务暂不可用。"), {
      status: response.status,
    });
    return result;
  }

  async function run(operation) {
    if (busy) return;
    busy = true;
    status.textContent = "正在连接账号预设…";
    signIn.hidden = true;
    reload.hidden = true;
    sync();
    try {
      await operation();
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 401) {
        signedIn = false;
        map.clear();
        list.replaceChildren();
        signIn.hidden = !location.hostname.endsWith(".chatgpt.site");
        status.textContent = signIn.hidden ? "请先登录 Frame 账号，再刷新预设。" : "登录后可保存并同步此工具的预设。";
      } else {
        status.textContent = error.message || "账号预设操作失败，请重试。";
      }
      reload.hidden = false;
    } finally {
      busy = false;
      if (!signal.aborted) sync();
    }
  }

  function load() {
    return run(async () => {
      const { presets } = await request("GET");
      if (!Array.isArray(presets)) throw new Error("账号预设服务返回了无效列表。");
      signedIn = true;
      map.clear();
      presets.forEach((preset) => map.set(preset.id, preset));
      render();
      status.textContent = presets.length ? `${presets.length} 个预设` : "保存当前设置，方便下次使用。";
    });
  }

  button.addEventListener("click", () => {
    opening++;
    dialog.showModal();
    load();
  }, { signal });

  list.addEventListener("change", sync, { signal });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!signedIn || !name.value.trim()) return;
    run(async () => {
      const { preset } = await request("POST", null, { name: name.value.trim(), settings: capture() });
      map.set(preset.id, preset);
      render(preset.id);
      name.value = "";
      status.textContent = tool === "choices" ? "内容、动画和导出设置已保存到账号。" : "已保存到账号。";
    });
  }, { signal });

  backupFile.addEventListener("change", () => {
    const file = backupFile.files?.[0];
    backupFile.value = "";
    if (!file || busy || !signedIn) return;
    run(async () => {
      if (file.size > ACCOUNT_PRESET_BACKUP_BYTES) throw new Error("备份文件过大。");
      let input;
      try { input = JSON.parse(await file.text()); }
      catch { throw new Error("无法读取 JSON 预设备份。"); }
      const backup = normalizeAccountPresetBackup(tool, input);
      const { presets } = await request("GET");
      if (!Array.isArray(presets)) throw new Error("账号预设列表读取失败。");
      map.clear();
      presets.forEach(preset => map.set(preset.id, preset));
      render();
      const names = new Set(presets.map(preset => preset.name.toLowerCase()));
      const pending = backup.presets.filter(preset => !names.has(preset.name.toLowerCase()));
      const skipped = backup.presets.length - pending.length;
      if (!pending.length) { status.textContent = "没有需要导入的新预设（同名预设已保留）。"; return; }
      if (pending.length + presets.length > 100) throw new Error("导入后会超过 100 个预设，请先选择需要保留的预设。");
      if (!window.confirm(`导入 ${pending.length} 个预设？${skipped ? "同名预设将跳过，不会覆盖。" : "现有预设不会被删除或覆盖。"}`)) {
        status.textContent = "已取消导入。"; return;
      }
      let imported = 0;
      try {
        for (const entry of pending) {
          status.textContent = `正在导入 ${imported + 1}/${pending.length}…`;
          const { preset } = await request("POST", null, entry);
          map.set(preset.id, preset);
          imported++;
          render(preset.id);
        }
      } catch (error) {
        throw Object.assign(new Error(`已导入 ${imported}/${pending.length} 个预设；${error.message}。重新导入会跳过已保存的同名预设。`), { status: error.status });
      }
      status.textContent = `已导入 ${imported} 个预设${skipped ? "，跳过 " + skipped + " 个同名预设" : ""}。`;
    });
  }, { signal });

  dialog.addEventListener("click", (event) => {
    const action = event.target.closest("[data-preset-action]")?.dataset.presetAction;
    if (action === "close") { dialog.close(); return; }
    if (action === "reload") { load(); return; }
    if (action === "import") { if (signedIn && !busy) backupFile.click(); return; }
    if (action === "export" && signedIn && !busy) {
      run(async () => {
        const { presets } = await request("GET");
        const entries = [];
        for (const entry of presets) {
          const { preset } = await request("GET", entry);
          entries.push({ name: preset.name, settings: preset.settings });
        }
        const backup = normalizeAccountPresetBackup(tool, {
          format: ACCOUNT_PRESET_BACKUP_FORMAT, version: 1, tool, presets: entries,
        });
        const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `Frame-${tool}-预设备份.json`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        status.textContent = `已准备 ${entries.length} 个预设的备份下载。`;
      });
      return;
    }
    const preset = selected();
    if (!preset || busy) return;
    if (action === "apply") {
      const requestedOpening = opening;
      run(async () => {
        const { preset: saved } = await request("GET", preset);
        if (!dialog.open || opening !== requestedOpening || signal.aborted) return;
        apply(saved.settings);
        status.textContent = "";
        dialog.close();
        toast(`已应用预设「${saved.name}」。`);
      });
    }
    if (action === "update" && window.confirm(`用当前设置${tool === "smart" ? "覆盖" : "更新"}预设「${preset.name}」？`)) {
      run(async () => {
        const { updatedAt } = await request("PUT", preset, { revision: preset.updatedAt, settings: capture() });
        map.set(preset.id, { ...preset, updatedAt });
        render(preset.id);
        status.textContent = "账号预设已更新。";
      });
    }
    if (action === "delete" && window.confirm(`删除账号预设「${preset.name}」？`)) {
      run(async () => {
        await request("DELETE", preset);
        map.delete(preset.id);
        render();
        status.textContent = "账号预设已删除。";
      });
    }
  }, { signal });
}
