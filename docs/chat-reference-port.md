# PolyBuzz reference chat workspace

Reference: https://polybuzz-simulator-zyy.eykil.chatgpt.site/ (public browser build identified as V0.4.62 on 2026-12-09). This experiment starts from Frame GitHub main `f73c49d25e6b94e2d4b234ec202b4aea515d7476`. It uses the reference's published browser assets in a separate editor document, not a link to the remote app. Original `#chat` remains intact. Only the chat module is exposed in the port; remaining public JS initializers are retained as internal dependencies.

Integration adaptations: isolated project/media keys; local preset store in place of the original shared service; reference AI writer in example/manual mode, no remote generation or translation; only explicitly permitted public static dependencies may be loaded by the browser. No credentials or original storage records are present. Keep all reference provenance and dependency notices. Do not publish the evaluation copy of third-party assets to the public GitHub repository without confirming redistribution rights.

Browser smoke tests: selected an original dialogue clip at 1.95 s, added timeline interaction and text, created and opened a local preset, generated 1080p still PNG, short 720p MP4, and 720p ProRes Alpha MOV. Normal and Sites builds serve the same snapshot. Live status: not deployed.

## Frame 编辑器适配

- 使用 Frame 页头和工具箱导航。工作区依次为项目资源、预览、属性，时间轴横跨底部；窄屏按预览、时间轴、项目资源、属性排列。编辑按钮与提示使用中文，成片的语言和样式仍可单独选择。
- 两个发布目标使用相同、内容指纹化的编辑器脚本。开发版仍按原有依赖顺序使用独立脚本。Cloud Run 对嵌套脚本与样式也提供预压缩文件。
- 缩小交互预览的 Canvas，不降低输出分辨率；缓存台词文本布局、跳过已滚出画面的稳定气泡；拖动时每个刷新帧只处理最新指针位置，松手提交最后一次移动；空闲时不再循环调度主播放帧。
- 本地 Chromium 基线对照：清空浏览器缓存、80ms 延迟、1.5 Mbps 下载、3× CPU 降速，3 次加载中位数约 7.37 s → 1.32 s（DOMContentLoaded）。编辑器脚本网络请求 39 → 1。另用 80 条台词测试重复绘制，并确认对照的 1080×1920 输出 PNG 字节一致。以上是可比较的本地测试，不是线上或 Mac 实测。
- 运行 npm run dev 后打开 http://127.0.0.1:4173/#chat-simulator（按 Frame 原有要求登录）；只看聊天编辑器可打开 http://127.0.0.1:4173/polybuzz-chat/index.html。两端正式发布仍须从同一 GitHub commit 构建，本次只更新功能分支。
