# 进度

## 2027-01-01 · 牌序、房间互动与自动过牌

修正还贡后双方手牌顺序，三连对、钢板和顺子按选定牌型排列，保留配牌实体 ID。单张手牌改用轻弯网格，留出底边。房间设置可保存昵称，局内新消息以弹幕显示。服务端判定无合法跟牌时显示要不起，等待 950 ms 后过牌。保留方桌工作区，未部署。

[单张修改前](turns/before/single.png) · [修改后](turns/single.png) · [横屏修改前](turns/before/phone.png) · [修改后](turns/phone.png) · [联机弹幕](turns/live.png) · [兼容视图](turns/flat.png)

## 2026-12-31 · 可切换方桌

从 c36d918 继续。设置 → 牌桌形状可切换[原圆桌](square/before/four.png)与[新方桌](square/four.png)，按浏览器保存，默认圆桌。[设置](square/settings.png)、[机器人牌局](square/live.png)、[兼容视图](square/flat.png)。三维方桌独立使用 square.glb，保留原模型、手牌机位和规则。未部署。

详见[资源流程](ASSET_PIPELINE.md)与[本机测试](TEST_REPORT.md)。后续继续 Phase 6。

## 2026-12-31 · Phase 5 客户端迁移

从 feature/walnut-table-glb 的 1703985 继续。Vite 入口的设置、三段加载提示、候场、对局 HUD、进还贡和结算已迁到 React。保留原生入口与兼容牌桌。新增断线保选反馈、可选的本机选牌与出牌音效。未改服务端、依赖、规则、模型或正式环境。

- 设置[改前](phase5/before/settings.png)与[改后](phase5/settings.png)，另有[窄屏设置](phase5/portrait-settings.png)、[加载中](phase5/loading.png)、[同桌实战](phase5/mixed.png)、[还贡](phase5/tribute.png)和[结算](phase5/finish.png)。
- 类型与同步检查、39 项测试、构建、本地 Worker 试构建通过。正常和回退合计 432 次拾取，20 次切换保留 27 张牌及选择。详见[实测](TEST_REPORT.md)和[边界](KNOWN_ISSUES.md)。
- 下一轮按[交接](HANDOVER.md)进入 Phase 6，先覆盖房主离线、恢复和权限。

## 2026-12-30 · 纸牌建模与光影

在 feature/walnut-table-glb 上继续，保留已并入 4d00c89、f5c3a66 的入口迁移和验收记录。纸牌改动位于 web/paper.js 和 web/table.js。未改动 Blender 源文件、GLB、依赖、服务端或正式环境。

- 手牌与桌牌分别建模弧度和纸厚，圆角增加双面倒角与纸芯。手牌抬起时弯曲和高光连动，叠牌接缝与落桌处增加软阴影。去掉周期纸纹，收紧被盖住的中央图案，保留四色角标。
- [同一手牌改前](phase4/four.png) · [改后](paper/four.png) · [双 A 抬起前版](paper/before-raised.png) · [新版](paper/raised.png) · [大厅前版](paper/before-lobby.png) · [新版](paper/lobby.png) · [三入口实战](paper/mixed.png)。
- 类型检查、36 项测试、Vite 构建与 Wrangler 本地试构建通过。正常及模型回退合计 432 次点牌均命中，20 次场景切换保持原手牌和选择。见[验收与性能](TEST_REPORT.md)和[交接](HANDOVER.md)。

## 2026-12-30 · Phase 4 渐进迁移完成

feature/walnut-table-glb 先以 014a8c7 保存上轮 49 个文件，再以 4d00c89 提交新入口与回归测试。仅本地提交，沿用历史 Codex 作者，未更改 Git 配置。并行的纸张材质与手牌照明修改未纳入上述提交。

- React + TypeScript 接管大厅、绒布选择、四机位控件，Zustand 存放界面状态。Vite 编译新入口，原生入口与对局渲染继续共用。Node 与 Workers 本地验证通过，未部署。
- 34 项测试及构建通过。新旧客户端同桌、20 次视图切换、两条路径共 432 次逐张拾取、十种布局通过。[新大厅](phase4/migration/lobby.png) · [同桌](phase4/migration/mixed.png) · [测试与性能](TEST_REPORT.md)。
- 下一步按 Phase 5 拆分设置与加载反馈，保留原生兼容和服务器投影边界。先核对工作区的并行改动，详见[交接](HANDOVER.md)。

## 2026-12-30 早晨 · Phase 3 首轮与 Phase 4 场景管理

从干净的 feature/walnut-table-glb、e221b14 开始。远端 feature/round-table-3d 仍为 c31482a。成果保存在本地工作树和暂存区。Git 缺少作者配置，自动审批拒绝使用临时占位身份，未生成新提交。未推送、未部署。

- 复核 Phase 0–2，原有 27 项测试、四机位、混合牌桌与联机通过。新版本扩大到 32 项，类型检查、规则及场景同步、Wrangler 本地试构建通过。[测试与性能](TEST_REPORT.md)。
- Phase 3 修复了第 14、15 张同时起飞及刷新后重播。实体 ID 驱动按距离调整的重排和双镜头出牌，改进牌边弯曲、纸纹、触控板缩放与拖动精度。[旧时间线](phase3/before/motion.json) · [新时间线](phase3/after/motion.json) · [发牌](phase3/after/deal.png) · [出牌](phase3/after/play.png)。
- Phase 4 可在偏好设置随时切换[兼容牌桌](phase4/flat.png)和[三维牌室](phase4/live.png)。TypeScript 管理挂载、过期请求和卸载。主桌、家具、牌盒加载中途卸载及对局连续切换四次均通过。未安装新依赖。
- 新增独立 Blender 牌盒，148 mm 宽，3,388 三角面。改进暖顶光和冷窗反射。[边桌](phase4/side.png) · [全景](phase4/room.png)。三份 GLB 共 21,831,356 字节。1080p 中档峰值 128 次绘制、455,470 三角面。
- 下一轮先做 20 次交替切换的内存采样及快速反复理牌测试。在获准修改依赖与锁文件后推进 Vite 并行入口和 React、Zustand 预览控制。详见[交接](HANDOVER.md)。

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
