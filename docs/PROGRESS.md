# 进度

## 2026-12-29 · Phase 1 已验收，Phase 2 已开始

本地分支 feature/walnut-table-glb。当前实现提交 dd354e8，随后单独提交截图与文档。使用 git log -2 --oneline 查看最新记录。未推送或部署。

- 完成 assets/walnut.blend、web/art/walnut.glb、scripts/walnut.py、scripts/export-walnut.py，牌桌和木架已接入实际游戏。web/furniture.js 负责节点与静态合并，club.js、upholstery.js 改进室内和座椅，paper.js 将纸牌三面合为一次绘制，table.js、optics.js 接入画质与镜头。src/local.js 流式提供 GLB。移除角色入口，保留原始文件。
- pnpm run check、26/26、Edge、模型回读和 Wrangler 本地试构建通过。最终 GLB 19,403,908 字节。本机 1080p 中档拖镜头峰值 115 次绘制，469,722 三角面，两轮平均帧间隔 5.84/5.65 ms。详见 [验收记录](TEST_REPORT.md)。
- 正在推进 Phase 2。当前椅子、灯和房间仍为程序化资产。MCP 未连接，用后台 Blender 完成。旧桌回退预算、纹理压缩、低端与真机测试见 [已知问题](KNOWN_ISSUES.md)。
- 下次先在 Seat_2 试装一把独立的 Blender 椅子，检查坐面高度、桌沿净距和椅脚接地，再共享到两侧。保留程序化备用椅。复测低位、高位、竖屏和 1080p 预算，然后继续吊灯和墙面。后续见 [路线](ROADMAP.md)。

## 接管基线

Phase 0 基线为 c31482a。当前浅克隆、旧 club 工作区和 GitHub 三维分支相同，原版 main 为 5c25bb9。两处接管前均干净，七个指定文件的 Git 内容散列相同。旧库可追溯 8163c2a、f2a9a51、e1e5173、5c25bb9 和 344018e。原工作区和数据库未动。

基线已实现权威规则、两种存储适配器、重连和观战、三档人机、双镜头、自动理牌、选组、提示及兼容牌桌。程序化场景的桌面尺寸与家具坐标耦合，缺少 GLB 路由、加载器、资产验证和性能记录。旧版留有隐藏立绘入口。前端仍是原生模块，暂无 Tauri 客户端。

基线 pnpm run check 和 23 项测试通过。本机 Edge 已在 390×844、568×320、1440×810 完成所有 27 张拾取。见 [固定牌局](phase1/before/four.png)。本轮从 feature/walnut-table-glb 继续。
