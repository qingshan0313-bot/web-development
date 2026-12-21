# 效率版 · 台词查找与替换

- [Adobe Premiere 转录文本替换](https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/find-and-replace-text-in-transcription.html) 支持单处和全部替换。Frame 以气泡为最小勾选单位，预览并替换选中气泡内的所有匹配文字。
- [Descript 脚本搜索](https://help.descript.com/script-editing/search-in-script-tool) 提供搜索筛选和结果导航。Frame 支持按说话人和大小写筛选，点击时间定位气泡。多语言项目可从台词栏直接查看缺译项。

在聊天模拟的台词栏点击“查找替换”，或在输入框外按 Ctrl / ⌘ + Shift + F。范围为当前时间轴上的文字和语音台词，不包括角色介绍、裁剪范围外的台词、图片和视频。只修改当前成片语言。缺译时显示的原文不能批量改写。替换框留空会删除匹配文字，保留气泡。一次批量替换可以一步撤销。

使用 npm run dev -- --port 4317 启动，配有 Playwright 和 Chrome 时运行 node tests/chat-search.cjs。
