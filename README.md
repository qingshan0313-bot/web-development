# Frame 素材工具台

浏览器素材处理工具，使用原生 HTML、CSS、JavaScript 和 Node.js。支持 Mac 与 Windows；素材默认在浏览器内处理。

## 工作台

- 在首页的蓝色山景上拖动选框或按方向键，切换画幅后打开「制作封面」。直接访问 `/#covers` 可从图片或视频制作四种静态封面。视频取帧依赖浏览器支持的编解码格式。
- 将本地素材拖到对应的工具卡或快捷入口，拖到空白区域可打开素材库。导入和导出记录保留在当前标签页，刷新前请下载成品。快捷入口旁的调节按钮可以设置首页取景区、收藏置顶和四个快捷工具。
- 回归用例与取舍记录在 [工作台开发说明](docs/workbench-1231.md)。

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

线上站点：https://qs-studio.qingshan0313.chatgpt.site/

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
