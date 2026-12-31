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

## 1 月 1 日工作台修订

视觉基准为 GitHub 初版 `198472b`。恢复初版标题、蓝色手绘下划线、白底侧栏、山景取景框和工具示意图。保留快捷入口、最近使用、收藏、搜索与键盘操作。图形用本地 SVG 绘制，和用户导出的画布分开。已移除前一版工作台的四张照片封面。

- [IBM Design Language 的几何插画](https://www.ibm.com/design/language/illustration/flat-style/design/) 提供了构图参考。用形状、重叠和少量蓝色区别裁切、拼接、质检、字幕等操作。
- [Linear 的导航改版](https://linear.app/now/how-we-redesigned-the-linear-ui) 提供了侧栏层级参考。桌面把常用工具放在侧栏，小屏和收起侧栏时放在标题下方。
- 参考 [Apple 人机交互指南](https://developer.apple.com/design/human-interface-guidelines/design-principles/) 的层级、可达性与反馈。保留焦点、降低动态效果、加强对比度，给手机常用操作留出触控空间。

按表出片的标题与清单模式保持一致，选择行预览后才显示播放器。模拟器在窄屏合并项目操作，提供画面、时间轴、素材和属性跳转。WebKit 测试发现动画帧中的就绪通知会丢失正确的发送窗口，已改为在编辑器完成首帧绘制后直接发送，父页面继续校验来源和窗口。

### 本地复测

- 129 项 Node 测试通过。Chrome 与 WebKit 分别检查 124 种宽度和界面状态组合，包含登录后较长的昵称、四个自定义入口、最近使用、折叠侧栏。首页未请求照片。
- 在 1440 × 900、390 × 844 和 320 × 720 分别运行首页、弹窗与各工具共 60 个页面状态的 axe-core 自动检查。未报告所选规则的违规、脚本错误或整页水平溢出。窄屏的多轨时间轴允许在自身容器内横向滚动。自动检查不能代替读屏或真机测试。
- Chrome 与 WebKit 复测了返回与前进、搜索框位置、字幕、模拟器项目保存和 PNG 导出。合成的三个多语言 MP4 检查了画幅、时长、画面颜色、音轨和返工后通过项。账号预设用隔离的本地测试账号验证。未使用私人素材、正式 AI 调用或真实账号写入。
