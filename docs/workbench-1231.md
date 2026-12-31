# Frame 效率版工作台

## 目标与基线

在同一标签页完成导入、制作、交付检查和命名。针对跨工具复用、批量返工和意外切换做验证。先保留主线 213b22d 的语音复核、命名预设和来电尾版，再接入效率版 3e50f8a 的按表出片、成片质检、项目历史和台词检索。登录只在需要账号时打开。保持浏览器本地处理，不引入新账号、云端素材存储或自动 AI 请求。

- Chrome 空白会话实测，主线首次打开会被登录窗挡住。效率版 1440 × 900 首页高 1850 px，390 × 844 首页高 4515 px，首屏只有一个完整工具卡。智能命名在两个尺寸下都先显示 AI 配置，命名规则被推到下一屏。
- 用户常做的操作包括制作聊天广告、替换尾版、批量出片、质检、多语言字幕和按市场命名。没有使用频次数据，以完成具体任务的步骤、可撤销性、生成物一致性和小屏可操作性为验收依据。

## 参考与取舍

| 官方资料 | 在 Frame 中检验的问题 |
| --- | --- |
| [Adobe Express 批量创建](https://helpx.adobe.com/express/web/bulk-create-and-automate/bulk-create.html)、[Creatomate 表格](https://creatomate.com/docs/fundamentals/getting-started/spreadsheets-and-forms) | 按行预览、选择和修正。已成功的文件如何直接接着质检，避免重新分拣。 |
| [Figma 键盘操作](https://help.figma.com/hc/en-us/articles/360040328653-Use-quick-actions)、[Apple 工具栏](https://developer.apple.com/design/human-interface-guidelines/toolbars) | 减少层级。无鼠标能否搜索、打开目标、退出并回到原处。 |
| [Descript 文稿搜索](https://help.descript.com/script-editing/search-in-script-tool)、[Premiere 查找替换](https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/find-and-replace-text-in-transcription.html)、[CapCut 批量字幕](https://www.capcut.com/help/batch-edit-to-recognize-subtitle) | 能否在改动前确认命中范围，批量修正后回退，并保护其他语言和原媒体。 |
| [MDN WebVTT](https://developer.mozilla.org/en-US/docs/Web/API/WebVTT_API/Web_Video_Text_Tracks_Format) | 支持的时间码与文本往返一致，声明样式和布局边界。 |

参考公开帮助资料与 Frame 自身实测。没有竞品内部数据、对照用户试验或排名结论。

## 验收次序

1. 合并效率版流程，以原有测试和合成视频复测两条分支的关键能力。
2. 首页与全局导航。快捷入口可调整，按用途查找工具，键盘与窄屏路径可达，避免刷新或切换时误丢编辑。
3. 让素材与导出可复用。明确本页临时状态，预览、下载、移除和跨工具传递都以同一份文件为准。
4. 验证批量交付、字幕和命名。覆盖错误、撤销、部分成功和最终文件内容。
5. 用构建后的静态资源复跑集成测试，记录覆盖、边界和预览方式。现有站点和登录数据保持不变。

## 12 月 31 日发布验收

持续任务暂停后，在独立检出中复制 e6066d4 及未提交改动，保留原工作区与本机数据。发布构建与 129 项 Node 测试通过。使用实际构建产物在 Chrome 通过工作台（1440/390/320）、导航历史及草稿（1440/768/390/320）、字幕/WebVTT（1440/390/320）、工具搜索与键盘、尾版会话（1440/390）、按表出片（1440/360）、交付质检及真实下载（1370/360）、两套账号隔离预设模拟、语音复核和 H5 编辑器导出。媒体使用合成测试片，未上传私人素材或调用正式 AI 服务。WebKit 当前 Playwright 安装与现有 WebKit 版本不一致，未通过实际启动；不声称完成 Safari 实机验收。未修改服务器身份、账号存储、数据库迁移和运行时凭据。

## 1 月 1 日视觉对照稿（仅本地）

视觉基准为 GitHub 初版 `198472b`。恢复初版标题、蓝色手绘下划线、白底侧栏、山景取景框和工具示意图。保留快捷入口、最近使用、收藏、搜索与键盘操作。图形用本地 SVG 绘制，和用户导出的画布分开。已移除前一版工作台的四张照片封面。

- [IBM Design Language 的几何插画](https://www.ibm.com/design/language/illustration/flat-style/design/) 提供了构图参考。用形状、重叠和少量蓝色区别裁切、拼接、质检、字幕等操作。
- [Linear 的导航改版](https://linear.app/now/how-we-redesigned-the-linear-ui) 提供了侧栏层级参考。桌面把常用工具放在侧栏，小屏和收起侧栏时放在标题下方。
- 参考 [Apple 人机交互指南](https://developer.apple.com/design/human-interface-guidelines/design-principles/) 的层级、可达性与反馈。保留焦点、降低动态效果、加强对比度，给手机常用操作留出触控空间。

按表出片的标题与清单模式保持一致，选择行预览后才显示播放器。模拟器在窄屏合并项目操作，提供画面、时间轴、素材和属性跳转。WebKit 测试发现动画帧中的就绪通知会丢失正确的发送窗口，已改为在编辑器完成首帧绘制后直接发送，父页面继续校验来源和窗口。

### 对照稿本地复测

- 129 项 Node 测试通过。Chrome 与 WebKit 分别检查 124 种宽度和界面状态组合，包含登录后较长的昵称、四个自定义入口、最近使用、折叠侧栏。首页未请求照片。
- 在 1440 × 900、390 × 844 和 320 × 720 分别运行首页、弹窗与各工具共 60 个页面状态的 axe-core 自动检查。未报告所选规则的违规、脚本错误或整页水平溢出。窄屏的多轨时间轴允许在自身容器内横向滚动。自动检查不能代替读屏或真机测试。
- Chrome 与 WebKit 复测了返回与前进、搜索框位置、字幕、模拟器项目保存和 PNG 导出。合成的三个多语言 MP4 检查了画幅、时长、画面颜色、音轨和返工后通过项。账号预设用隔离的本地测试账号验证。未使用私人素材、正式 AI 调用或真实账号写入。

## 1 月 1 日工作台与多尺寸封面

上面的视觉对照稿用于找回最初的留白、线条和比例。正式方案将首屏做成可以操作的取景器。山景用本地几何曲线绘制，选框内的色彩对应当前构图。用鼠标、触摸或方向键调整位置，切换四种比例。自定义工作台可以选择隐藏取景区、收藏置顶和四个快捷入口，初次打开仍展示取景区。

- 参考 [Apple 照片的裁切交互](https://support.apple.com/en-lamr/guide/iphone/iph0f3ebb1dd/ios)、[Final Cut Pro 的静帧导出](https://support.apple.com/en-qa/guide/final-cut-pro/verd9d1ff4cf/mac) 和 [Adobe Express 的裁切](https://helpx.adobe.com/express/web/arrange-layers-and-pages/crop-pages.html)。核心任务是从同一张画面快速做出适合不同版位的封面。工具是浏览器本地实现，未调用外部编辑服务。
- 图片、视频或示例素材都使用同一套构图规则。默认四种尺寸为 1080 × 1920、1080 × 1350、1080 × 1080 和 1920 × 1080。默认同步焦点和缩放，也可独立编辑。小尺寸原图放大时有清晰度提示。JPG 将透明底填白。一个尺寸直接下载，多个尺寸打包为 ZIP，或直接转到智能命名。时间码代表选取的播放时刻，实际画面精度由视频帧率和浏览器解码决定。
- 视频缩略图带由独立的临时解码器生成，不能干扰实际选帧。设备资源不足时仍可拖动时间条和使用前后 0.1 秒的微调按钮。连续操作仅排队最后一次取帧，等待目标帧就绪后才能导出。
- 拖到工具卡、快捷入口或取景区可直接打开。多种位置都可接收同一文件时保留选择步骤。拖到空白处仍进入素材库。首页和封面工具都支持粘贴单张图片。常用偏好仅保存在当前浏览器，刷新或关闭页面会清空本页素材和导出记录，请先保存。
- 单元用例在 `tests/cover-model.test.mjs`。浏览器用例 `tests/cover-browser.cjs`、`tests/workbench-drop.cjs` 支持设置 `FRAME_URL` 和 `FRAME_WEBKIT=1`，使用 Playwright、FFmpeg、ffprobe 和 unzip。验证实际下载的文件、时间码、画幅与颜色，含快速选帧、直接传递、切换工具、撤销换图时读入损坏视频、预览恢复和命名勾选范围。
