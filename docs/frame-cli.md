# Frame CLI

面向本地自动化和 AI 代理。Node.js 22+，读取视频需安装 ffprobe，渲染需安装带 libx264 的 FFmpeg。程序直接读本机素材，无需登录、浏览器、API Key 或联网。仓库中的 FFmpeg WASM 仅供网页使用。

在仓库根目录执行 `node cli/frame.mjs describe` 查看机器可读的命令、字段样例和退出码。也可以先运行 `npm link`，再用 `frame` 代替 `node cli/frame.mjs`。无需全局安装即可执行以下命令。

## 最短路径

```sh
node cli/frame.mjs template --rows 15 --csv > jobs.csv
node cli/frame.mjs plan --media ./videos --sheet jobs.csv --out ./finished
node cli/frame.mjs render --media ./videos --sheet jobs.csv --out ./finished
node cli/frame.mjs check --media ./finished --range 1-15
```

把模板里的示例文件名替换为实际文件名。`--media` 读取指定目录中的视频文件，不扫描子目录。清单用 UTF-8 CSV、TSV 或 JSON，最多 50 条。CSV 表头为序号、语言、片头、正片、尾版，顺序可调，尾版可省略。网页「批量混剪 → 按表出片」与 CLI 共享字段。裁切和音量属于网页会话，不写入这张清单。

## AI 调用

用参数数组启动进程，将 JSON 数组或包含 `rows` 的对象写入标准输入并关闭输入流。`--sheet -` 也接受 CSV 和制表符文本。不拼接 shell 字符串。下例仅检查，不会生成文件。

```js
import { spawnSync } from "node:child_process";

const rows = [
  {number:"01", language:"DE", hook:"intro.mp4", body:"story.mp4", tail:"end-DE.mp4"},
  {number:"02", language:"FR", hook:"intro.mp4", body:"story.mp4", tail:"end-FR.mp4"}
];
const command = ["cli/frame.mjs", "plan", "--sheet", "-", "--media", "videos", "--out", "finished"];
const run = spawnSync(process.execPath, command, {input: JSON.stringify(rows), encoding:"utf8"});
const result = JSON.parse(run.stdout);
console.log(run.status, result.summary, result.rows);
```

默认标准输出为单个 JSON 对象，包括 `ok`、`version` 和相应结果。只有 `template --csv` 输出表格。退出码 0 表示成功，1 表示请求或环境错误，2 表示需复核某行、某文件或漏号。部分成功时，请读取逐行状态。

| 命令 | 用法和结果 |
| --- | --- |
| `describe` | 获取调用约定和样例。 |
| `template` | 默认生成 15 条模板，`--rows` 可指定 1–50 条。 |
| `plan` | 只读核对素材、重复序号和语言配对。指定 `--out` 时也检查现有结果。 |
| `render` | 输出 MP4，按片头、正片、可选尾版直接拼接，语言字段用于命名。存在音轨则保留音轨，全部无声时不额外生成声音。无效行单独报告，其余行继续。 |
| `check` | 核对尺寸、码率、音轨、体积、重复内容和可选的序号范围。黑帧与安全区请在浏览器里复核。 |

## 重复运行和输出保护

- 默认 1080×1920、30 fps、目标 5000 kbps、完整画面留边。参数为 `--size 1080x1920 --fps 30 --kbps 5000 --fit contain --prefix Frame`。`--fit cover` 可裁切铺满。实际平均码率受画面复杂程度影响。
- `ready` 表示待生成，`invalid` 表示清单有误。`rendered` 和 `updated` 对应首次生成和已更新，`failed` 带单行失败原因。片头、正片、尾版按输入文件内容计算摘要，组合参数变化也会更新。
- 输出目录与素材目录分开。保留输出目录中的 `.frame-cache`。相同输入再次运行会返回 `unchanged`。若 `plan` 返回 `changed`，授权重做后对 `render` 追加 `--update`。没有匹配的生成记录或文件被外部修改时，返回 `conflict`，即使传入 `--update` 也不覆盖。请避免多个任务同时写同一目录。
- 质检可传 `--range 1-15 --max-mb 32 --tolerance 20`。允许无音轨用 `--allow-silent`。`check --kbps 0` 关闭码率检查。发现音轨不能证明音频一定有声。浏览器按表出片缓存留在当前标签页，CLI 缓存仅用于本地输出目录，两者不相互读取。
