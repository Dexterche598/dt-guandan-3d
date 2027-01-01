# 三维开发交接

## 2027-01-01 · 牌序、房间互动与自动过牌

本机分支 codex/room-turns 从 c36d918 带入未提交的方桌修改。下文旧分支指引仅供历史参考。进还贡逻辑在 src/game.ts。自动回合复用 botSeat 与 botStep，依赖 web/hints.js 枚举及规则校验。Node 和 DO 按回合标识计时，聊天与改名不重置。新消息由 chatSeq 区分，重连快照不回放。房间内从设置修改自己的昵称。下次优先做本地 Durable Objects 休眠唤醒和真机多人弹幕压测。

先读根目录 AGENTS.md，执行 git status -sb、git diff --cached --stat、git log -3 --oneline、git ls-remote --heads origin。沿 feature/walnut-table-glb 继续。Phase 2 为 8acaa62、e221b14。Phase 3 与场景管理已提交 014a8c7，Phase 4 迁移为 4d00c89。曾发现并行编辑 web/paper.js 和 web/table.js 的牌边、灯光，请按实时 Git 状态保留。本轮开始时远端开发分支为 1703985。以实时 Git 记录为准，不要重置本地提交。

### 方桌补充

在 c36d918 后新增 assets/square.blend 和 web/art/square.glb。沿用场景卸载机制和 dtPrefs.shape。双入口改动需同时检查 web/preferences.js 与 client/display.tsx。按下方步骤启动本机内存房间后，设置 `$env:DT_SQUARE="1"` 运行 `node test/spatial.cjs`，完成后清除该变量。test/switch.cjs 已包含实战换桌。下次先测真机首载和弱网连续换桌，再接续 Phase 6。

### 下一轮直接执行

Phase 5 已在本地完成首轮。先看[构建版实战](phase5/mixed.png)、[实测](TEST_REPORT.md)和[运行结构](ARCHITECTURE.md)。设置与 HUD 的 React 实现在 client/display.tsx，原生后备在 web/display.js。web/preferences.js、hud-model.js、feedback.js 双入口共用。web/app.js 的选牌、倒计时、WebSocket 和 Three.js 布局仍依赖现有选择器。不得把凭证、隐藏手牌或渲染器放入 Zustand。

1. 执行 pnpm run check、pnpm test、pnpm build、node test/migration.cjs。后者自行创建内存房间及三入口。其他脚本先按[验收记录](TEST_REPORT.md)启动内存服务，DT_URL 只指向本机。test/phase5.cjs 使用构建版，test/motion.cjs 用原生或 Vite 开发入口。
2. Phase 6 先读 src/room.ts 中 owner、project、act 及两个服务端适配器。先为房主离线、重连、观众尝试房主操作和多人同时恢复补测试。保持现有身份投影与两种存储兼容，房主移交策略应先明确时限和原房主返回后的权限。
3. 继续做长时多人、真实移动设备、页面前进后退缓存、丢失上下文后主动卸载及跨排途中出牌检查。修改 src/scene.ts 后执行 pnpm sync-scene。牌面网格变化要复测 test/paper.test.js。不要覆盖原画、模型或旧工程。

以 [进度](PROGRESS.md) 为准。当前仓库为 dt-guandan-3d，基于 feature/round-table-3d 继续。根目录 HANDOVER.md 和 HANDOVER-3D.md 只供追溯。仓库的 wrangler.jsonc 仍绑定正式服务，测试只连本机。

Node 24.12+ 和 pnpm 11。依次执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm run check`、`pnpm test`、`pnpm start`，浏览器访问 http://127.0.0.1:8788/ 。切勿将 DT_URL 指向公网。

本机 Blender 位于 `D:\建模\tools\blender-5.2.6-windows-x64\blender.exe`，后台路径已验证。Playwright 可从 `$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules` 设 NODE_PATH。早晨验证使用 127.0.0.1:18831 的内存 SQLite，启动命令见验收记录。首次进入等 #table 的 data-furniture 变为 walnut、data-salon 与 data-case 变为 ready，在「查看牌室」切换四个视角。创建房间、补齐机器人、准备即可打牌。重置镜头后检查墨绿和两排手牌。

[运行结构](ARCHITECTURE.md) · [美术约定](ART_DIRECTION.md) · [资产制作及导出](ASSET_PIPELINE.md) · [测试和截图](TEST_REPORT.md) · [已知问题](KNOWN_ISSUES.md) · [后续路线](ROADMAP.md)

手工修改后的 .blend 只用对应的 scripts/export-walnut.py 或 scripts/export-salon.py 导出。scripts/walnut.py 和 scripts/salon.py 会从参数重新生成源文件。维护时不要混淆两者。
