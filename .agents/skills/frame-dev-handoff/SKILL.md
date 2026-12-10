---
name: frame-dev-handoff
description: "接手 Frame 素材工具台（qingshan0313-bot/web-development）的开发、排查、验收与发布。用于智能命名、PolyBuzz 聊天模拟、时间轴、访客登录和其他 Frame 工具；以 GitHub 为唯一源码，核对 Cloud Run 与 ChatGPT Sites 同版本。"
---

# Frame 开发交接

## 先确定改哪里

1. 在工作区确认 `git remote -v`、`git status --short` 和当前分支。以 **qingshan0313-bot/web-development 的 main** 为基线，执行 `git fetch origin main`。工作区有未提交的内容时不要覆盖；从远端最新主分支另开分支或 worktree。不要用旧副本、网站快照或 `dist/` 当源码。
2. 查仓库的 `README.md`、`.nvmrc`、`package.json` 和对应模块。Frame 是原生 HTML/CSS/JS，使用 Node 构建；按仓库要求选择 Node 版本，不为小功能引入新框架。只改与本次需求有关的源码和回归测试。
3. 按用户实际点击路径复现。优先区分「没发布」「在另一工具里」「控件在首屏以下」「功能确实坏了」。截图只能说明界面表现，不能证明根因。不要先清空用户数据；Frame 部分工具刷新后需重新导入素材。

## 实现与验收

- 保持 Frame 的浅色界面、中文操作、紧凑面板和响应式布局。把编辑器界面与预览/成片分开：调整控件样式不是调整导出画面。
- 能放在纯模型里的规则就放到模型里；预览、导出和预设共用同一套规则，优先复用现有撤销、存储和鉴权逻辑。不要让访客功能放开账号数据。测试用合成素材，不上传私人素材或使用用户的 API Key 做测试。
- 跑 `git diff --check`、`node --test tests/*.mjs`、`npm run build`、`npm run build:sites`。再用本地浏览器复现用户给的具体例子；检查有内容时的实际输出、刷新或撤销，以及需要时的窄屏。源码通过测试，不等于线上已验证。
- 排查模块、回归案例和兼容细节时读 [项目地图和验收用例](references/project-map.md)。

## 发布原则

- 变更先在 GitHub 验证、合并，经明确的发布权限上线。Cloud Run 与 Sites **使用同一个经过验收的 GitHub 提交**；不要直接在 Sites 单独改代码，不要强推，不把本地预览、GitHub 提交或单端部署叫作「两端一致」。
- 需要上线或查线上不一致时，读 [双端发布流程](references/release.md)。其中有只读核对脚本 `scripts/verify-release.mjs`：它不会部署、登录或修改网站。
- 交接结果用「改了什么｜实测什么｜GitHub SHA｜两端状态」。无发布权限时交付可复测的源码和证据，清楚说明哪端仍待发布，不要求交出令牌。
