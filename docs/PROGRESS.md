# 进度

## 2026-12-30 · Phase 2 首轮可玩版本

当前分支 feature/walnut-table-glb，实现提交 8acaa62，截图和文档独立提交。用 git log -2 --oneline 核对最新记录。本地测试服务使用 127.0.0.1:18790，未推送或发布。

- 在 Phase 1 的桌和牌架上接入 assets/salon.blend、web/art/salon.glb。scripts/salon.py 重建，scripts/export-salon.py 独立导出并回读。三把拉扣皮椅共享几何与材质，新增彩玻璃吊灯、杯具、接触阴影。web/club.js、salon.js 增加墙板、书柜、壁灯、湖景画、窗帘和夜窗。
- web/tour.js 从大厅进入四机位预览。table.js、optics.js 管理两种镜头的切换与缓存。furniture.js 分步加载资源，保留两级回退。app.js 处理补齐机器人后过早点击准备的问题。
- pnpm run check、27/27、Wrangler 本地试构建、模型回读和浏览器回归通过。两份 GLB 合计 21,618,732 字节。1080p 中档短测平均帧间隔 5.65 ms，峰值 124 次绘制及 452,080 三角面。主桌损坏时峰值由上轮 166 次降到 100 次。见[验收记录](TEST_REPORT.md)和[实战](phase2/live.png)。
- 当前在 Phase 2 与 3 交接点。Blender MCP 无监听，本轮用后台 bpy。整屋烘焙、贴图压缩、真实移动设备和低端持续帧率待测，见[已知问题](KNOWN_ISSUES.md)。
- 下次优先处理 Phase 3。先录制 27 张发牌、选中、取消和出牌的时间线，检查 web/table.js 的 render、update 与 paper.js 的边缘弯曲。按实体 ID 保留重排轨迹，验证重连不会再播整副发牌，不泄露对手张数。对照本轮截图复测多种余牌数、低机位与竖屏。

## 2026-12-29 · Phase 1 归档

实现 dd354e8，文档与截图 35b8270。Blender 胡桃木桌、木牌架、双 UV、PBR、合批与三维接入完成。类型检查、26 项测试、Edge 与本地试构建通过。主桌 19,403,908 字节，1080p 拖动峰值 115 次绘制、469,722 三角面。

## 接管基线

Phase 0 基线为 c31482a。当前浅克隆、旧 club 工作区和 GitHub 三维分支相同，原版 main 为 5c25bb9。两处接管前均干净，七个指定文件的 Git 内容散列相同。旧库可追溯 8163c2a、f2a9a51、e1e5173、5c25bb9 和 344018e。原工作区和数据库未动。

基线已实现权威规则、两种存储适配器、重连和观战、三档人机、双镜头、自动理牌、选组、提示及兼容牌桌。程序化场景的桌面尺寸与家具坐标耦合，缺少 GLB 路由、加载器、资产验证和性能记录。旧版留有隐藏立绘入口。前端仍是原生模块，暂无 Tauri 客户端。

基线 pnpm run check 和 23 项测试通过。本机 Edge 已在 390×844、568×320、1440×810 完成所有 27 张拾取。见 [固定牌局](phase1/before/four.png)。本轮从 feature/walnut-table-glb 继续。
