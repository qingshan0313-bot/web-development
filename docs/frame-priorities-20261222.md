# Frame 需求研讨与优先级 · 2026-12-22

依据为线上 V47 对应的生产提交 f308b8d、主分支 878e8f1 及下列官方资料。此次为 AI 分角色桌面评审，未召集真人开会，未登录竞品实测。没有用户频次、耗时或付费转化数据，排序依据是已提出的使用需求、误操作影响和可验证性。工作量按相对复杂度估计。

## 竞品证据与边界

|来源|可核实的做法|Frame 现状与取舍|
|---|---|---|
|[CapCut 字幕纠错](https://www.capcut.com/help/auto-captions-in-capcut) · [批量编辑](https://www.capcut.com/help/batch-edit-to-recognize-subtitle)|逐行修改、按播放位置拆分，部分版本支持查找替换|识别预览中的文本是只读 span，先让用户在试听时直接改字。拆分另需验证时间边界。|
|[Descript 说话人](https://help.descript.com/script-editing/speakers) · [应用设置](https://help.descript.com/account-and-app-settings/app-settings) · [文稿检索](https://help.descript.com/script-editing/search-in-script-tool)|检测说话人、分配标签、纠正文稿时可不影响媒体|音高阈值无法稳定识别同音域角色。声音分组与业务身份映射要分开。没有证据说明竞品能可靠推断性别。|
|[Premiere 查找替换](https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/find-and-replace-text-in-transcription.html) · [转写首选项](https://helpx.adobe.com/premiere/desktop/get-started/preferences-and-settings/transcription-preferences.html)|文本搜索、替换单项或全部、缓存分析结果|V47 时间轴已有查找替换，预览尚缺；Frame 缓存的是模型，重复素材分析结果另议。|
|[VEED 字幕编辑](https://www.veed.io/tools/subtitle-editor)|修改文字、调整时间、翻译|已有时间调整入口，先解决应用前纠错，再评估切句与译文同步。|
|[Adobe Express 批量创建](https://helpx.adobe.com/express/web/bulk-create-and-automate/bulk-create.html)|表格字段关联、管理与预览变体|生产版 mix-sheet.js 有逐行预览和错误提示，不再单独立项做 CSV 导入。|
|[Creatomate 表格工作流](https://creatomate.com/docs/fundamentals/getting-started/spreadsheets-and-forms)|模板字段映射到表格，按行生成|用缺失素材、重复文件名、部分失败样例验证现有增量重做的边界。|
|[Playable Factory](https://playablefactory.com/playable)|试玩参数变化、上线前测试|Frame 已有预览、草稿和导出检查。渠道差异需另查各渠道官方规范。|

## 研讨纪要

议题为用户在识别法语对话、确认角色、生成气泡这一流程中在哪里返工，如何降低误改成本。

- 产品视角优先解决角色错配与字幕纠错。没有真实法语样本，不能声称更换模型就能提升准确率。
- 交互视角要求边听边改，查找能定位原句，批量操作必须展示影响范围；保留现有「确认」和角色撤销。
- 工程视角建议沿用本机处理。生产版已有时间轴批量替换，但识别草稿尚未写入时间轴。两者数据作用域不同。预览编辑禁止写回原视频，取消时放弃草稿。
- 测试视角反对隐藏行被静默替换。须测试待核对筛选、空文本、法语重音、特殊字符、取消及超限保护。
- 决议为先交付可回退的识别预览纠错，下一阶段独立验证说话人分离。暂缓模型扩容与新增云服务。此次不改公开站点。

## 优先级表

|顺序|级别|需求|依据与预期收益|成本|验收条件|
|---|---|---|---|---|---|
|01|P0 本轮|预览逐句改字|CapCut、VEED。试听后直接修正，减少上轴后再定位|小|改字不改角色与时间；空白不能应用；取消不写入|
|02|P0 本轮|查找与前后定位|Premiere。长列表可快速复核重复名称|小|显示命中句数，前后循环，高亮定位，仅查当前筛选范围|
|03|P0 本轮|批量纠错与撤销|Descript、Premiere。避免连续重复改同一专名|中|按字面匹配，显示影响句数，隐藏行不改，空白拦截，支持回退|
|04|P1 下轮优先验证|说话人 A/B 分组与角色映射|用户原始诉求，Descript。减轻同音域和连续发言错配|大|先用有授权且人工标注的法语、同音域与带音乐样本，对照现有音高方案记录逐句错误、手动修改次数、耗时和模型大小；未证明收益不替换默认算法|
|05|P1|预览按时间拆句与合并|CapCut。避免两人台词落入一个气泡|中|无重叠、不越裁剪边界，跨角色合并需提示，可撤销|
|06|P1|批量出片失败行复测与定位|Adobe Express、Creatomate。减少整批返工|中|先复测现有增量重做，若有缺口仅重试失败行，成功行不重跑|
|07|P2|重复转写结果复用|Premiere。减少同素材重算|中|模型、语言、内容或裁剪变化时失效，可清除，默认不长期留存台词|
|08|P2|试玩渠道检查差异清单|Playable Factory。减少投放返工|中|逐项提供渠道规则和日期，已有检查不重复，未知规则不判通过|

## 执行与复盘

先验证 01–03，再合入 main。后续每轮先补充来源、现状、争议、取舍、优先级和验收，再开发。若同一能力已有等效实现，标记已覆盖并重新排序。上线另按发布指令执行。
