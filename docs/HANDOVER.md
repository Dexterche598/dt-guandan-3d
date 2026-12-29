# 三维开发交接

先读根目录 AGENTS.md，执行 git status -sb、git diff --cached --stat、git log -3 --oneline、git ls-remote --heads origin。沿 feature/walnut-table-glb 继续。Phase 2 的实现和截图为 8acaa62、e221b14。Phase 3 首轮和 Phase 4 场景切换保存在本地暂存区，未生成新提交。不要根据远端 c31482a 或本地 HEAD 回退。Git 缺少作者配置，保留现有配置，待用户确认提交身份。

### 下一轮直接执行

1. 用本机临时房间跑 test/motion.cjs、test/switch.cjs。扩展后者到 20 次切换，分别记录 WebGL 资源、堆和上下文，检查断线中切换、丢失上下文后手动卸载及返回缓存页。增加连点理牌与跨排途中出牌的逐帧检查。
2. 新依赖安装本轮被自动审批拦截。取得明确的项目依赖和锁文件修改授权后，沿路线增加独立 Vite 入口，用本机 Node 代理 /api 和 /ws，验证现有 GLB 和静态路径。保留 pnpm start、Workers 及原生页面。先把四机位预览控件迁到 React，让 Zustand 只管理可序列化的预览状态，复测退出和恢复。
3. 新增的 src/scene.ts 用 pnpm sync-scene 同步，pnpm run check 核对生成物。牌盒只需用 scripts/case.py 无参数重导出。不要覆盖桌、座椅和牌盒源文件。[实测](TEST_REPORT.md) · [边界](KNOWN_ISSUES.md)。

以 [进度](PROGRESS.md) 为准。当前仓库为 dt-guandan-3d，基于 feature/round-table-3d 继续。根目录 HANDOVER.md 和 HANDOVER-3D.md 只供追溯。仓库的 wrangler.jsonc 仍绑定正式服务，测试只连本机。

Node 24.12+ 和 pnpm 11。依次执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm run check`、`pnpm test`、`pnpm start`，浏览器访问 http://127.0.0.1:8788/ 。切勿将 DT_URL 指向公网。

本机 Blender 位于 `D:\建模\tools\blender-5.2.6-windows-x64\blender.exe`，后台路径已验证。Playwright 可从 `$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules` 设 NODE_PATH。早晨验证使用 127.0.0.1:18831 的内存 SQLite，启动命令见验收记录。首次进入等 #table 的 data-furniture 变为 walnut、data-salon 与 data-case 变为 ready，在「查看牌室」切换四个视角。创建房间、补齐机器人、准备即可打牌。重置镜头后检查墨绿和两排手牌。

[运行结构](ARCHITECTURE.md) · [美术约定](ART_DIRECTION.md) · [资产制作及导出](ASSET_PIPELINE.md) · [测试和截图](TEST_REPORT.md) · [已知问题](KNOWN_ISSUES.md) · [后续路线](ROADMAP.md)

手工修改后的 .blend 只用对应的 scripts/export-walnut.py 或 scripts/export-salon.py 导出。scripts/walnut.py 和 scripts/salon.py 会从参数重新生成源文件。维护时不要混淆两者。
