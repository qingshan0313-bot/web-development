# Frame 素材工具台 · 效率版

打开工作台即可处理本地素材。常用入口为按表出片（`/#mix-sheet`）、成片质检（`/#preflight`）和智能命名（`/#smart`）。点击右上角登录后可使用账号预设。生成物由构建脚本从源码生成，不纳入本分支版本管理。

## 用 AI 批量出片

运行 `node cli/frame.mjs describe` 获取命令说明。输入 CSV 或 JSON，每行指定序号、语言、片头、正片和可选尾版。先运行 `plan`，核对后用 `render` 生成成片。详见 [CLI 使用与 JSON 约定](docs/frame-cli.md)。

## 网页版

浏览器素材处理工具，使用原生 HTML、CSS、JavaScript 和 Node.js。支持 Mac 与 Windows；素材默认在浏览器内处理。

## 本地开发

安装 Node.js 24（版本见 .nvmrc）与 Git，在项目根目录运行：

```sh
npm run dev:open
```

打开 http://127.0.0.1:4173/ 。修改 src/ 后刷新页面。视频导出建议使用 Chrome 或 Edge。
项目没有 npm 运行依赖，无需 npm install。

- Mac：也可以双击“打开工具台.command”。
- Windows：也可以双击“打开工具台.cmd”。
- 停止服务：在终端按 Ctrl+C。
- 端口占用：npm run dev:open -- --port 4175。

## 构建与预览

```sh
npm run build
npm run preview
```

预览地址为 http://127.0.0.1:4174/ 。编辑 src/，由 build.mjs 生成 dist/；不要手动修改 dist/。
构建时会将视频编码 WASM 拆分为两个静态文件，以符合 Sites 单文件大小限制。
请保留 src/vendor/ 中的媒体库、WASM 及许可证。

## 交付前检查与多语言制作

- **批量制作 → 成片质检**（`/#preflight`）一次最多添加 100 条视频。默认检查 1080 × 1920、视频轨平均码率 5000 kbps ±20%、大小不超过 32 MB（按 1024² 字节）和音轨。限值可改，时长、码率或大小填 0 即不限。音轨存在不能证明有声。抽查开头、第 3 秒（不足 4 秒时取中段）和结尾，疑似黑帧需人工复核，点击缩略图可播放并调节参考安全区。边距为自定义参考值。
- 输入应交序号如 `1-15` 核对漏号、重复和越界。查重逐块比对同大小文件的内容，对完全相同的可读视频保留首条。填写返工备注可排除该条，清空后重新计算。切换到「需复核」导出含漏号的返工 CSV。清空、移除、修改可撤销。检查规格保存在本机，视频与备注只留在当前页面会话。
- **素材与效率 → 智能命名**（`/#smart`）可接收通过项，再次转入只勾选本次通过的文件。空列表且原序号可用时自动沿用，缺号不会改动后续语言循环。优先匹配 Frame 默认格式，其余取文件名最后一个独立的 1–4 位数字。也可取消勾选改用连续编号。在序号框输入 `11,12` 点「排除」，即选中除此以外的素材。输入 `1-5,8` 点「仅选」可局部下载。命名 CSV 仍含全部素材，ZIP 只含所选。
- **素材与效率 → 字幕编辑**（`/#subtitles`）可对全部或指定条目偏移毫秒，负值提前。越界或重叠时保留原时间轴。单语言译文每行一条，条内换行写 `\n`。多语言可直接复制表格粘贴到译文框，首行每列写一个语言代码（如 DE、FR、ES），下面每行对应一条字幕。点「打包多语言 SRT」导出 ZIP，源字幕保持不变。

回归测试使用 `node --test tests/*.mjs`。本机有 Chrome、Playwright 和 FFmpeg 时，可在开发服务启动后运行 `node tests/delivery-browser.cjs`，用合成素材验证桌面和窄屏的实际文件导出。

## Mac / Windows 协作

两台电脑克隆同一个 GitHub 私有仓库。若使用不同 GitHub 账号，由仓库所有者邀请另一账号为协作者。
每台电脑独立配置 Git 的 user.name 和 user.email，并使用各自账号登录。

开始工作前：

```sh
git pull --ff-only origin main
```

完成修改并验证后：

```sh
npm run build
git add .
git commit -m "说明本次修改"
git push origin main
```

切换电脑前先提交并推送，换电脑后先拉取。遇到冲突时先处理冲突，不要强制推送覆盖另一台电脑的工作。
如果需要同时开发不同功能，分别建立功能分支，再合并到 main。
.gitattributes 统一代码换行符，同时为 Windows 启动器保留 CRLF。

## Sites 发布

线上站点：https://qs-studio.spicyadage32.chatgpt.site/

.openai/hosting.json 保存现有 Site 的项目标识，请保留；更新时复用该项目，不要创建重复站点。
GitHub 的 main 分支是 Frame 的默认源码。先在 GitHub 对应的检出中修改并验证，提交并推送后，再把该 GitHub 提交同步到现有 Sites 项目，保存版本并部署。不要先在 Sites 上修改功能。推送 GitHub 不会自动更新 Sites。Cloud Run 和 Sites 必须以同一个已验证的 GitHub 提交 SHA 为发布源，使用各自的运行时配置。两边均上线且核对到同一提交后，才算发布完成；任一环境失败时，不要把单边更新标记为同步成功。
不同开发账号能同步 GitHub 源码，但不等于都拥有 Sites 发布权限；发布需使用有权管理原站点的账号。

## 文件与凭据

.env、密钥、访问令牌、本地素材和导出视频不应提交。个人素材放在被忽略的 local-media/，导出文件放在 exports/。
浏览器里的制作记录、收藏和 API 配置不通过 Git 同步。
使用 npm run build:sites 构建 Sites 版本。线上 Worker 与本地 Node 服务使用同一套火山方舟转发校验。浏览器将抽帧和用户填写的 Key 发送到同源接口，转发服务不保存它们。其他服务仍通过浏览器调用，需要支持跨域。

### 账号预设与更新保护

账号预设是独立的持久数据，不随源码构建、分支或发布替换。保留站点 project_id、DB 绑定、账号 ID、已应用的迁移和既有数据。智能命名旧表 `smart_presets` 的统一字段预设通过 `smart_preset_recovery` 一次性按账号恢复到统一预设，原表记录保留。旧预设应用只修改原来保存过的统一字段，不重置命名模板或字段选项。

发布涉及登录、预设、数据库或参数模型时，必须先核对既有记录数量、跑旧版到新版的迁移/读取测试，确认非破坏性迁移及账号隔离，然后验证同一账号更新前后的预设数量与应用效果。线上数据无法读取、迁移状态不明确或恢复未验收时，暂停发布。严禁将生产预设内容提交至源码仓库。

Cloud Run 与 Sites 的登录和数据库相互独立：Cloud Run 从同一 Google 账号的 Firestore 旧路径 `smart_presets/<owner>/items` 恢复到 `frame_account_presets/<owner>/tools/smart/items`，恢复标记与新记录通过原子提交创建。不得用 Sites 的账号 ID 或记录替换 Cloud Run 数据。发布验收必须分别在两端登录后核对实际预设列表；仅验证其中一端不算完成。
