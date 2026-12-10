# 双端发布流程

## 发布顺序

1. 在干净的已提交检出中运行：
   ~~~sh
   git fetch origin main
   git rev-parse HEAD
   git rev-parse origin/main
   git rev-parse 'HEAD^{tree}'
   node --test tests/*.mjs
   npm run build
   npm run build:sites
   ~~~
   记录目标 SHA、源码树及生成物指纹。若远端主线前进，停止使用旧候选；先确认是否应合并新变更。
2. **Cloud Run：**先检查现有部署方式和权限。此前推送 main 后两处 Cloud Run 地址出现过自动更新，但触发器没有在配置中证实；不要假设每次都会发布，更不要另造一条部署流水线。发布后检查两个域名及具体工具页。
3. **ChatGPT Sites：**用有管理权限的现有站点，在同一 GitHub SHA 的干净检出运行 `npm run build:sites`，将可部署产物保存为版本并发布。保持 `.openai/hosting.json`、数据库绑定、授权和可见范围，不新建同名站点。如果平台必须经过站点自己的 Git 镜像，允许镜像提交 SHA 不同，但其 Git 树必须与目标 GitHub SHA 一样（比较 `git rev-parse '<ref>^{tree}'`），不把镜像当另一个开发分支，不强推或覆盖他人的修改。
4. **上线验收：**GitHub 仍是目标 SHA、Cloud Run 两域名和 Sites 读到对应指纹，并打开用户的工具页点一次关键操作，才对外称为「已同步」。必要时在各平台核对实际部署修订号或构建来源；静态指纹不能单独证明服务端代码和环境变量也一致。临时缓存可用一次无缓存重试；配置 403 或缺少 Sites 发布能力时，记录已完成的部分、保留候选并交给有权限的人，不生成替代站点。

## 只读核对命令

在 Frame 仓库根目录先构建 Sites 产物，再用 Antigravity 技能目录内的脚本（Node 内置 fetch，无依赖）：

~~~sh
npm run build:sites
node .agents/skills/frame-dev-handoff/scripts/verify-release.mjs --build dist/client --cloud-only
node .agents/skills/frame-dev-handoff/scripts/verify-release.mjs --build dist/client
~~~

第一条核对脚本只查 Cloud Run；第二条连同 Sites。脚本会按生成物比较首页 CSS/JS 与 PolyBuzz 内页 CSS/JS 指纹；一个地址不同或连不上都非零退出，不代表网站一定有问题。若是刚发布，先在浏览器用真实入口确认，不反复请求。此脚本不需要凭据，也不会部署。正式交付附已验证的链接（例如智能命名用 `/#smart`），别让人回仓库猜入口。

## 参考上线地址

- Cloud Run：<https://framestudiobyqs.cloud.run/> 和 <https://qsstudio-269306316441.us-central1.run.app/>
- ChatGPT Sites：<https://qs-studio.spicyadage32.chatgpt.site/>
