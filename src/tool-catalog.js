export const categories = [
  { id: "all", name: "工作台", icon: "grid" },
  { id: "video", name: "视频与动画", icon: "video" },
  { id: "batch", name: "批量制作", icon: "layers" },
  { id: "image", name: "图片与设计", icon: "image" },
  { id: "files", name: "素材与效率", icon: "folder" },
];
export const tools = [
  {
    id: "compose",
    keywords: "横竖屏转换 横版 背景填充 视频转横屏",
    name: "视频居中",
    category: "video",
    description: "竖屏变横屏，让画面恰到好处",
    meta: "视频合成 · MP4 / MOV / WebM",
    tag: "常用",
    subtitle: "添加背景，将竖屏视频等比居中，保留原声。",
    format: "MP4 / MOV / WebM · 本地合成",
  },
  {
    id: "mix",
    keywords: "剪辑 拼接 片尾 裁剪 批量剪切 按表出片 表格 清单 多语言 CSV 尾版",
    name: "批量混剪",
    category: "batch",
    description: "自由组合或按表出片，只重做有改动的版本",
    meta: "裁切拼接 · MP4 / MOV / WebM",
    tag: "新工具",
    subtitle: "选择片头与成片，调整截取范围，批量拼接并记录制作进度。",
    format: "本地拼接 · 保留原声",
  },
  {
    id: "preflight",
    keywords: "视频验收 检查 投放 码率 分辨率 音轨 漏号 查重 安全区 黑帧 返工 质检 9:16",
    name: "成片质检",
    category: "batch",
    description: "查规格、查重、查漏号，抽看关键画面",
    meta: "批量检查 · CSV",
    tag: "新工具",
    subtitle: "核对成片规格，整理返工清单，将通过项转入智能命名。",
    format: "本地检查 · 视频",
  },
  {
    id: "rename",
    keywords: "改名 文件名 编号 序号",
    name: "批量重命名",
    category: "files",
    description: "一套命名规则，整理所有素材",
    meta: "批量处理 · ZIP",
    tag: "常用",
    subtitle: "选择文件，设定规则，打包下载已重命名的副本。",
    format: "ZIP · 保留原文件",
  },
  {
    id: "smart",
    keywords: "AI命名 智能重命名 国家 语言 原序号 区间 排除",
    name: "智能命名",
    category: "files",
    description: "用画面补齐字段，让素材命名更省心",
    meta: "画面识别 · ZIP / CSV",
    tag: "AI 辅助",
    subtitle: "本地读取素材信息，按规则命名，也可用 AI 分析画面后逐条校正。",
    format: "可选 AI 分析 · 原文件保留",
  },
  {
    id: "subtitles",
    keywords: "时间码 文案 字幕生成 平移 偏移 校时 对齐 多语言 译文",
    name: "字幕编辑",
    category: "files",
    description: "批量校时，同一时间轴导出多语字幕",
    meta: "多语言字幕 · SRT / ZIP",
    subtitle: "粘贴文案，按行生成字幕，逐条调整时间和内容。",
    format: "SRT · UTF-8",
  },
  {
    id: "chat",
    keywords: "打字机 逐字 打字效果",
    name: "对话打字动画",
    category: "video",
    description: "让每一句对话，自然发生",
    meta: "动态素材 · MP4 / MOV / WebM",
    subtitle: "写下对话，让文字逐字出现，导出竖屏动画。",
    format: "MP4 / MOV / WebM · 竖屏动画",
  },
  {
    id: "chat-simulator",
    keywords: "PolyBuzz 聊天模拟器 对话模拟器 模拟聊天 来电 视频通话 通话计时器 透明 MOV 语音识别 识别字幕 ASR SRT",
    name: "应用模拟对话",
    category: "video",
    description: "聊天、主页双列流、会话列表、角色创建与通话模拟",
    meta: "多轨编辑 · 竖屏素材",
    subtitle: "在一个项目内切换五个制作模块，共用素材、手机预览与导出。",
    format: "视频 · PNG · 项目文件",
  },
  {
    id: "timer",
    keywords: "倒数 计时动画",
    name: "数字计时器",
    category: "video",
    description: "为重要时刻，留一点期待",
    meta: "动态素材 · MP4 / MOV / WebM",
    subtitle: "自定义倒计时、颜色和画幅，制作简洁的计时动画。",
    format: "MP4 / MOV / WebM · 动画素材",
  },
  {
    id: "choices",
    keywords: "选择题 选项卡 互动问答 投票",
    name: "选项动画",
    category: "video",
    description: "一个问题，让观众参与进来",
    meta: "互动素材 · 视频 / PNG 序列",
    subtitle: "制作带问题的选项动画，或导出透明素材叠加到视频。",
    format: "MP4 / MOV / WebM / PNG",
  },
  {
    id: "endcard",
    keywords: "尾板 尾帧 片尾 结束卡 角色来电 视频来电 打电话 回拨 end card",
    name: "尾版制作",
    category: "video",
    description: "把故事留在最后几秒",
    meta: "单片 / 批量 A/B · MP4",
    subtitle: "选角色来电或主动拨出，编辑剧情，将尾版接到正片或单独导出。",
    format: "1080 × 1920 · MP4",
  },
  {
    id: "playable",
    keywords: "试玩广告 交互广告 MRAID AppLovin",
    name: "H5 试玩",
    category: "video",
    description: "让观众点击剧情，或与角色聊天",
    meta: "互动素材 · HTML",
    subtitle: "选择模板，导入竖屏视频，预览后导出单文件广告。",
    format: "9:16 · HTML",
  },
  {
    id: "polaroid",
    keywords: "拍立得 照片 相框",
    name: "相纸图",
    category: "image",
    description: "给日常片刻，加一层温度",
    meta: "图片排版 · PNG",
    subtitle: "选择图片，写一句注释，留住一个值得收藏的瞬间。",
    format: "1080 × 1280 · PNG",
  },
  {
    id: "bubbles",
    keywords: "聊天气泡 文字气泡",
    name: "对话气泡",
    category: "image",
    description: "让文字，多一点情绪表达",
    meta: "透明素材 · PNG",
    subtitle: "自定义气泡文字与颜色，导出透明背景素材。",
    format: "1080 × 600 · PNG",
  },
  {
    id: "palette",
    keywords: "配色 色板 吸色器 颜色提取 取色器",
    name: "图片取色",
    category: "image",
    description: "收藏画面里的每一种好颜色",
    meta: "色彩灵感 · HEX",
    subtitle: "上传图片提取代表色，或点击画面精准取色。",
    format: "HEX · PNG 色卡",
  },
];

function normalize(text) {
  return text.normalize("NFKC").trim().toLowerCase();
}

const byId = new Map(tools.map((tool) => [tool.id, tool]));
const searchable = tools.map((tool) => {
  const name = normalize(tool.name);
  const fields = [name, tool.id, tool.keywords, tool.description, tool.meta,
    tool.subtitle, tool.format, tool.tag].filter(Boolean);
  return { tool, name, text: normalize(fields.join(" ")) };
});

// Each word can match a different field, e.g. “透明 MOV” or “取色 PNG”.
export function searchTools(query) {
  const text = normalize(query);
  if (!text) return tools;
  const terms = text.split(/\s+/u);
  const matches = searchable.filter((item) =>
    terms.every((term) => item.text.includes(term)),
  );
  const rank = ({ name, tool }) => {
    if (name === text || tool.id === text) return 0;
    if (terms.every((term) => name.includes(term))) return 1;
    return 2;
  };
  return matches.sort((a, b) => rank(a) - rank(b)).map(({ tool }) => tool);
}

// Never render arbitrary data from browser storage as tool names or attributes.
export function readToolIds(saved) {
  try {
    const ids = JSON.parse(saved);
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => byId.has(id)))] : [];
  } catch {
    return [];
  }
}

export function rememberTool(ids, id) {
  if (!byId.has(id)) return ids;
  return [id, ...ids.filter((value) => value !== id)].slice(0, 4);
}
