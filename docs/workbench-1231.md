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
