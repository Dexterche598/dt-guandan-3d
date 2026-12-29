# 三维开发交接

先读根目录 AGENTS.md，执行 git status -sb、git log -3 --oneline、git ls-remote --heads origin。检查上次的模型、截图和未提交改动。沿 feature/walnut-table-glb 继续，勿因远端仍在 c31482a 而重置。Phase 2 的实现提交为 8acaa62。座椅、吊灯、杯具和预览已接入，下一步处理发牌和选牌动画，详见 [进度](PROGRESS.md)。

以 [进度](PROGRESS.md) 为准。当前仓库为 dt-guandan-3d，基于 feature/round-table-3d 继续。根目录 HANDOVER.md 和 HANDOVER-3D.md 只供追溯。仓库的 wrangler.jsonc 仍绑定正式服务，测试只连本机。

Node 24.12+ 和 pnpm 11。依次执行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm run check`、`pnpm test`、`pnpm start`，浏览器访问 http://127.0.0.1:8788/ 。切勿将 DT_URL 指向公网。

本机 Blender 位于 `D:\建模\tools\blender-5.2.6-windows-x64\blender.exe`。当前会话 MCP 无监听，后台路径已验证。Playwright 可从 `$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules` 设 NODE_PATH。本轮另用 18790 端口，若仍在运行可以直接复用，并将 DT_URL 调整为对应本机地址。首次进入等 #table 的 data-furniture 变为 walnut、data-salon 变为 ready，在「查看牌室」切换四个视角。创建房间、补齐机器人、准备即可打牌。重置镜头后检查墨绿和两排手牌。

[运行结构](ARCHITECTURE.md) · [美术约定](ART_DIRECTION.md) · [资产制作及导出](ASSET_PIPELINE.md) · [测试和截图](TEST_REPORT.md) · [已知问题](KNOWN_ISSUES.md) · [后续路线](ROADMAP.md)

手工修改后的 .blend 只用对应的 scripts/export-walnut.py 或 scripts/export-salon.py 导出。scripts/walnut.py 和 scripts/salon.py 会从参数重新生成源文件。维护时不要混淆两者。
