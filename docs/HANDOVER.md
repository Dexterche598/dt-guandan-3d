# 三维开发交接

先读根目录 AGENTS.md，执行 git status -sb、git diff --cached --stat、git log -3 --oneline、git ls-remote --heads origin。沿 feature/walnut-table-glb 继续。Phase 2 为 8acaa62、e221b14。Phase 3 与场景管理已提交 014a8c7，Phase 4 迁移为 4d00c89。曾发现并行编辑 web/paper.js 和 web/table.js 的牌边、灯光，请按实时 Git 状态保留。不要根据远端 c31482a 重置。

### 下一轮直接执行

纸牌光影已在两个入口共用。先看[固定牌局](paper/four.png)、[抬牌](paper/raised.png)与[本轮实测](TEST_REPORT.md)。web/paper.js 的 sheet 生成手牌或桌牌，contactShadows 按同一拓扑读取变形后的边缘。调整网格时保持三种手牌弧度的顶点顺序一致，执行 test/paper.test.js 验证闭合。web/table.js 负责两组灯光、叠放间距及逐帧同步。用本机内存房间复跑 test/spatial.cjs 和 test/motion.cjs，下一步重点看跨排途中抬牌及移动设备斜视时的边缘。

1. 执行 pnpm build、pnpm test、node test/migration.cjs。最后一个脚本会自行启动临时内存房间、Vite 开发及预览入口。使用 pnpm start:client 试用构建版，pnpm start 保留原生页面。二者默认端口相同，任选其一。
2. Phase 5 从 web/app.js 的 openPanel("settings") 开始。先整理共享偏好类型和取值范围，再做 React 设置控件，保留原生回退和现有 data-pref 选择器。接入三段资源加载与失败反馈，测试慢加载、断线和切换后恢复。不要把房间凭证或隐藏手牌放入 Zustand。
3. 继续检查丢失上下文后手动卸载、前进后退缓存、跨排途中出牌和长时内存。修改 src/scene.ts 后执行 pnpm sync-scene。牌盒只需运行 scripts/case.py 无参数重导出。不要覆盖桌、座椅和牌盒源文件。[实测](TEST_REPORT.md) · [边界](KNOWN_ISSUES.md)。

以 [进度](PROGRESS.md) 为准。当前仓库为 dt-guandan-3d，基于 feature/round-table-3d 继续。根目录 HANDOVER.md 和 HANDOVER-3D.md 只供追溯。仓库的 wrangler.jsonc 仍绑定正式服务，测试只连本机。

Node 24.12+ 和 pnpm 11。依次执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm run check`、`pnpm test`、`pnpm start`，浏览器访问 http://127.0.0.1:8788/ 。切勿将 DT_URL 指向公网。

本机 Blender 位于 `D:\建模\tools\blender-5.2.6-windows-x64\blender.exe`，后台路径已验证。Playwright 可从 `$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules` 设 NODE_PATH。早晨验证使用 127.0.0.1:18831 的内存 SQLite，启动命令见验收记录。首次进入等 #table 的 data-furniture 变为 walnut、data-salon 与 data-case 变为 ready，在「查看牌室」切换四个视角。创建房间、补齐机器人、准备即可打牌。重置镜头后检查墨绿和两排手牌。

[运行结构](ARCHITECTURE.md) · [美术约定](ART_DIRECTION.md) · [资产制作及导出](ASSET_PIPELINE.md) · [测试和截图](TEST_REPORT.md) · [已知问题](KNOWN_ISSUES.md) · [后续路线](ROADMAP.md)

手工修改后的 .blend 只用对应的 scripts/export-walnut.py 或 scripts/export-salon.py 导出。scripts/walnut.py 和 scripts/salon.py 会从参数重新生成源文件。维护时不要混淆两者。
