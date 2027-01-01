# 本机验收 · 方桌 · 2026-12-31

## 2027-01-01 · 牌序、房间互动与自动过牌

pnpm run check、pnpm run build、pnpm test（43/43）、pnpm exec wrangler deploy --dry-run 通过。test/turns.test.js 覆盖单贡双贡、配牌、A 两端、炸弹、主动过牌和昵称。Edge 运行 test/spatial.cjs，8 个尺寸均逐张点中 27 张，机位及旋转通过。RTX 5070 Ti Laptop 单次 60 帧旋转采样约 132.8 fps，130 calls，433422 triangles。test/turns.cjs 在 DT_URL 指向本地开发服务时，以服务端生成的三连对投影检查最后一张牌。修改前截图只用于比较单牌外观。

node test/room-live.cjs 使用独立临时 SQLite 固定残局和真实 WebSocket，验证保存昵称、重连、弹幕不截获点击和连续三人自动过牌。原入口 973/967/969 ms，DT_CLIENT=1 的构建入口 964/964/973 ms，再设 DT_FLAT=1 的兼容视图 965/971/970 ms。页面和控制台无报错。用 DT_SHOTS 指定截图目录。

Blender 5.2.6 回读 square.glb 共 26 个网格、143448 三角面、19958384 字节。双 UV、贴图、桌高和方形轮廓断言通过。pnpm run check、pnpm test 39/39、pnpm build、migration 三入口同桌和 phase5 通过。

- Edge 原生入口固定牌局，圆桌改前与方桌各八种尺寸 × 27 张拾取通过，均为 14+13。拦截 GLB 模拟损坏后，简化场景另通过 216 次拾取。刷新保留桌型，三档画质与上下文恢复通过。[圆桌](square/before/w844.png)、[方桌横屏](square/w844.png)、[竖屏](square/w390.png)、[高机位](square/high.png)、[低机位](square/low.png)、[近景](square/near.png)。
- RTX 5070 Ti Laptop，1080p 中档拖动 60 帧，圆桌改前平均间隔 5.55 ms、峰值 130 次绘制、433422 三角面，方桌 5.56 ms、129 次、440764 三角面。短测不代表持续性能。
- 构建版内存房间 switch 测试，选中第六张后依次切方桌、圆桌、方桌，再切四次兼容与三维，27 个实体 ID 和已选牌保持。两次恢复各 61 个几何体、59 张纹理，无控制台错误。未部署。

# 本机验收 · Phase 5 · 2026-12-31

起点为 feature/walnut-table-glb 的 1703985，工作区干净。本轮使用 Windows、Node 24.22.3、pnpm 11.25.0、无头 Edge 和 RTX 5070 Ti Laptop GPU。仅连接 127.0.0.1，未部署。

| 检查 | 实测结果 |
| --- | --- |
| 构建与单测 | pnpm run check、pnpm test 39/39、pnpm build 通过。Vite 58 个模块，入口 JS 从 257.10 kB 增至 263.05 kB，gzip 从 84.89 增至 86.70 kB。Wrangler 原生资源 dry-run 通过，Worker 28.43 KiB，gzip 8.44 KiB |
| 本机 Node 内存房间 | migration 测试[构建版、开发版、原生入口与机器人同桌](phase5/mixed.png)，快速理牌 8 次后刷新仍是原手牌。browser 五个上下文覆盖观战、刷新、出牌。bots 使用 DT_FULL=1 完成普通难度三名机器人一整副，[真实结算](phase5/settlement.png)后再次准备，下一副进入出牌阶段 |
| 设置和交互 | 设置[改前](phase5/before/settings.png)、[改后](phase5/settings.png)、[竖屏](phase5/portrait-settings.png)。phase5 检查 1440×810、390×844、568×320 无面板横向溢出或底部按钮遮住说明。开启音效后验证 Web Audio 播放节点启动。layout 十种尺寸、触摸、选牌、提示、设置与聊天通过。encore 混合牌桌、salon 四机位与家具失败回退通过 |
| 固定投影 | phase5 用 Playwright 延迟三段 GLB、损坏牌盒、模拟断线并恢复同版本，已选实体保留。验证合法还贡按钮和发送的实体 ID、下一副级牌、观众无手牌且四家仅显示 10+。见[加载](phase5/loading.png)、[断线](phase5/offline.png)、[还贡](phase5/tribute.png)、[固定结算](phase5/finish.png)。这些截图为 Edge 实际渲染，使用可重复的测试数据 |
| 拾取和镜头 | spatial 正常及 DT_FALLBACK=1 各八尺寸 × 27 张，共 432 次命中。14+13、六种余牌数、三档画质、上下文丢失提示与恢复通过。固定牌局[改前](phase5/before/four.png)、[改后](phase5/four.png)、[低机位](phase5/low.png)、[高机位](phase5/high.png)、[横屏](phase5/w844.png)、[竖屏](phase5/w390.png)。移动尺寸均为模拟 |
| 1080p 中档拖动 | 60 帧平均间隔 5.55 ms，峰值 130 次绘制、433,422 三角面。主桌回退为 5.93 ms、102 次、327,030 三角面。短测有并行任务，不能外推持续性能 |
| 加载与资源释放 | switch 在三个加载阶段分别卸载，提示清除、过期响应不回挂。DT_CYCLES=10 交替 20 次，27 个 ID 与选择保持，旧上下文失效，监听数恢复，无控制台错误。本次十个恢复点均为 61 个几何体、56 张纹理，强制回收后 JS 堆 9.61 至 10.54 MiB，长时趋势待测 |
| 动画 | motion 在打包版第一次运行因源码探针未命中而无数据。原生和 Vite 开发入口复测通过。后者发牌 828 ms、选中 167 ms、取消 160 ms、理牌 283 ms、出牌 350 ms。刷新与断线恢复无重播，三家示意牌背共 9 张 |

本机复测先执行 `pnpm build`。单独终端启动构建版内存房间，运行完关闭该进程。原生版改为 `client:false`。migration 自建服务，motion 要求源码入口。

```powershell
node --input-type=module -e "import {server} from './src/local.js'; server(':memory:',{client:true}).listen(18795,'127.0.0.1')"
```

另一终端按本机 Playwright 位置设置 NODE_PATH。截图可设置 DT_SHOTS 为新的输出目录，避免覆盖历史截图。

```powershell
$env:NODE_PATH="$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
$env:DT_URL="http://127.0.0.1:18795"
node test/phase5.cjs
node test/migration.cjs
node test/spatial.cjs
$env:DT_FALLBACK="1"
node test/spatial.cjs
Remove-Item Env:DT_FALLBACK
$env:DT_CYCLES="10"
node test/switch.cjs
$env:DT_FULL="1"
node test/bots.cjs
```

# 本机验收 · 纸牌建模与光影 · 2026-12-30

在 feature/walnut-table-glb 上使用 Node 24.22.3、pnpm 11.25.0、无头 Edge、RTX 5070 Ti Laptop GPU 和本机内存 SQLite。开始时 014a8c7 工作树含入口迁移，验收时 HEAD 为 f5c3a66。改前重新截取的固定牌局与 [phase4/four.png](phase4/four.png) 逐字节相同。对比[改后](paper/four.png)、[改前选中](paper/before-raised.png)、[改后选中](paper/raised.png)和大厅[改前](paper/before-lobby.png)、[改后](paper/lobby.png)。

| 检查 | 实测结果 |
| --- | --- |
| 基本检查 | pnpm run check、pnpm test 36/36、pnpm build 和 Wrangler 原生入口 dry-run 通过。新增网格闭合、变形轮廓与隐藏牌阴影测试。Vite 共 54 个模块，Worker 28.43 KiB，gzip 8.44 KiB。未部署 |
| test/spatial.cjs | 正常及 DT_FALLBACK=1 各八种尺寸，每种 27 张全部命中。双排 14+13、对子选中、6 种手牌张数、低高近机位、三档画质、WebGL 恢复均通过，无控制台错误。[低位](paper/low.png) · [高位](paper/high.png) · [横屏](paper/w844.png) · [竖屏](paper/w390.png) |
| 1080p 中档拖动 | 每组 60 帧。正常路径改前平均帧间隔 5.84 ms、峰值 128 次绘制和 455,470 三角面，改后 5.63 ms、130 次和 433,422 三角面。回退版改后 5.55 ms、102 次和 327,030 三角面。两组接触阴影各占一次绘制。短时采样受并行任务影响，不能推断持续帧率提升 |
| test/motion.cjs | 发牌 822 ms，选中 167 ms，取消 161 ms，理牌 283 ms，出牌 344 ms。刷新及断线恢复均无重播，三家 9 张示意牌背，10+ 与 10 张边界通过。[采样](paper/motion.json) |
| 交互和同桌 | layout、encore、salon、migration 四个 Playwright 脚本均通过。十种尺寸未检出角标或按钮被挡，触摸、滑选、四机位预览、兼容桌、[构建版与开发版、原生版、机器人同桌](paper/mixed.png)、快速八次理牌及刷新恢复通过 |
| test/switch.cjs | DT_CYCLES=10，交替 20 次保留全部 27 个 ID 和选择。三种 GLB 加载中卸载通过，旧上下文失效，监听数恢复。十次重新挂载均为 61 个几何体和 56 张纹理，强制回收后 JS 堆由 8.94 增至 9.75 MiB。未做长时泄漏判定 |

# 本机验收 · Phase 4 迁移 · 2026-12-30

实现 4d00c89，基线 014a8c7。Windows，Node 24.22.3，pnpm 11.25.0，Vite 7.3.8，React 19.3.1，Zustand 5.1.1，无头 Edge。运行期间出现并行的牌面和灯光编辑。按提交内容另取隔离副本验证，离线冻结锁文件安装、pnpm build（含 pnpm run check）、pnpm test 34/34、test/migration.cjs 和 Wrangler 本地试构建通过。含并行编辑的工作树另跑构建与 34 项测试通过。

| 检查 | 结果 |
| --- | --- |
| 构建与后端 | Vite 编译 54 个模块。入口 JS 257.10 kB，gzip 84.89 kB。Three.js 核心与渲染器分别 229.21 和 322.05 kB。Wrangler dry-run 读取构建版 21 个文件，原生版 53 个，Worker 28.43 KiB，gzip 8.44 KiB。未部署 |
| 混合入口 | test/migration.cjs 使用内存 SQLite。预览构建版、Vite 开发版和原生页面与一台机器人同桌。验证昵称、绒布、四机位、Esc 焦点、27 张牌、10+、连续八次理牌保留选牌、刷新恢复及三个 GLB 字节一致。未记录控制台错误 |
| 回环服务 | Node 构建版与本机 Workers 模拟器分别通过 test/browser.cjs 的四玩家和观战、刷新及出牌。模拟器另通过 test/online.test.js 的两房十连接、隔离和重连。原生入口通过 test/motion.cjs 和 test/salon.cjs |
| 画面与输入 | 构建版通过 test/salon.cjs、test/encore.cjs、test/layout.cjs。四机位、单独损坏家具或牌盒、三维模块失败回退、兼容与三维同桌、十种布局、触摸和滑选通过 |
| 拾取与性能 | test/spatial.cjs 正常和主桌损坏路径各八种尺寸逐张命中，合计 432 次。1080p 中档 60 帧拖动，正常 5.84 ms、128 次绘制、455,470 三角面，回退 5.63 ms、100 次绘制、349,078 三角面。存在并行测试，属短时采样 |
| 生命周期 | test/switch.cjs 分别在三种 GLB 加载中卸载，旧响应未重新挂载。同一局交替切换 20 次，旧上下文失效、监听数恢复、27 个 ID 与选择不变。十次重进均为 59 个几何体、58 张纹理。强制 GC 后 JS 堆依次为 9.49、9.80、9.90、10.00、10.06、10.22、10.28、10.30、10.35、10.37 MiB。未测显存或长期稳定性 |

[迁移前固定手牌](phase4/four.png) · [迁移后固定手牌](phase4/migration/four.png) · [新版大厅](phase4/migration/lobby.png) · [三入口混合开局](phase4/migration/mixed.png) · [切换后保留选牌](phase4/migration/live.png) · [390 竖屏](phase4/migration/w390.png)

在仓库根目录使用下方 NODE_PATH。运行 pnpm build 后，node test/migration.cjs 会自行启停内存服务。其他脚本使用 DT_URL 指向本机测试端口。设置 DT_CYCLES=10 后运行 node test/switch.cjs 可重做 20 次切换。test/motion.cjs 依赖未压缩的源码探针，使用原生入口。Workers 使用 `pnpm exec wrangler dev --local --ip 127.0.0.1 --port 18836 --assets dist/client --persist-to dist/worker-migration-state`。

# 本机验收 · Phase 3 与 Phase 4 首轮 · 2026-12-30 早晨

基线 e221b14。Windows、Node 24.22.3、pnpm 11.25.0、Blender 5.2.6、无头 Edge，使用本机内存数据库。阶段前和 Phase 3 的 pnpm run check、27 项测试均通过。Phase 4 最后一次检查和 32/32 测试通过。新增主客视图隐私边界、牌盒读取、异步挂载冲突、异常重试与共享资源释放。11–27 张时对手和观众投影不变，10 张恢复准确计数。两次 Wrangler dry-run 分别读取 49 和 52 个文件，Worker 均为 28.43 KiB，gzip 8.44 KiB。未发布。

### 固定手牌及动画

Playwright 在测试页插入逐帧探针，记录实体位置、翻转、运动状态和示意牌背，正常客户端没有该探针。下表时间为有手牌的首个渲染帧至采样末帧间隔，受截图和负载影响。手牌与桌面使用不同坐标系。前后截图采自运行中的动画，截帧时刻不完全一致。

| 动作 | 基线 | 新版 |
| --- | --- | --- |
| 发牌 | [872 ms](phase3/before/deal.png)，第 14、15 张均在 211 ms 起飞 | [822 ms](phase3/after/deal.png)，计划起点 0–416 ms，每张相隔 16 ms |
| 选中、取消 | 195、189 ms | 167、155 ms |
| 理牌 | [194 ms](phase3/before/sort.png) | [283 ms](phase3/after/sort.png)，25 张移动，0 张重新翻面 |
| 出牌 | [344 ms](phase3/before/play.png) | [350 ms](phase3/after/play.png)，飞行前段不叠牌型文字 |
| 刷新恢复 | 26 张重翻，上手同步重播 | 26 张直接到位，0 个移动对象 |
| 断线后收到不同版本 | 未单测 | 0 个移动对象，三家共 9 张示意牌背 |
| 关闭动画后选牌 | 0 个移动对象 | 0 个移动对象 |

[前测 JSON](phase3/before/motion.json) · [后测 JSON](phase3/after/motion.json)。固定手牌由测试模拟 WebSocket 投影。下方实战、结算与布局使用 Node 房间。

### 真实操作和故障

- test/switch.cjs 依次挂起主桌、家具、牌盒响应，卸载再放行，旧画布没有更新。重进后每次只有一个画布和一个预览键盘监听。真实机器人房连续切换四次，27 个实体和已选牌一致，未记录控制台错误。[兼容](phase4/flat.png) · [三维](phase4/live.png)。
- test/salon.cjs 覆盖四机位、拖动、缩放、返回、320 和 390 宽度。牌盒损坏仍能查看边桌，家具损坏仍能在胡桃木桌上开局。[旧边桌](phase2/side.png) · [新边桌](phase4/side.png) · [全景](phase4/room.png)。
- test/spatial.cjs 在正常和损坏主桌两条路径各验证下方八种尺寸，14+13 双排逐张命中，共 432 次。余牌 20、16、10、5、1、27 时验证首张，还检查画质切换、镜头边界和 WebGL 恢复。[固定牌局](phase4/four.png) · [低位](phase4/low.png) · [高位](phase4/high.png) · [主桌回退](phase4/fallback.png)。
- test/layout.cjs 十种尺寸无控件遮挡、牌角隐藏或导航溢出，含触摸滑选、过牌、聊天、设置。[390 竖屏](phase4/w390.png)。test/browser.cjs 四人加观战、刷新及出牌通过。test/encore.cjs 混合视图开局通过。test/bots.cjs 普通难度打到[结算](phase4/settlement.png)再进入下一副。结算与视图切换截图是不同房间。

### 1080p 性能

按下方 Phase 1 采样方法，RTX 5070 Ti Laptop GPU，中档拖动 60 帧。基线 5.56 ms、124 次绘制、452,080 三角面。加入牌盒及接触阴影后平均间隔 5.92 ms，峰值 128 次绘制、455,470 三角面。主桌损坏时 5.84 ms、100 次绘制、349,078 三角面。三份 GLB 请求分别为 42.4、91.7、4.0 ms。测试期间有其他回归进程，不能将时间差归因于单一改动，也未测长时 GPU 占用。

### 本地复测

```powershell
node -e "import('./src/local.js').then(({server})=>server(':memory:').listen(18831,'127.0.0.1'))"
# 另开终端
$env:NODE_PATH="$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
$env:DT_URL="http://127.0.0.1:18831"
$env:DT_SHOTS="dist/retest-motion"
node test/motion.cjs
$env:DT_SHOTS="dist/retest-switch"
node test/switch.cjs
```

其他脚本见文末。每个脚本使用独立截图目录，避免覆盖同名图片。

# 本机验收 · Phase 2 · 2026-12-30

本轮实现 8acaa62。环境沿用下方 Phase 1 的 Windows、Blender 5.2.6 与无头 Edge，游戏服务在 127.0.0.1:18790。使用本机 WebSocket 和临时测试房间。没有部署。

| 检查 | 实测 |
| --- | --- |
| 模型 | Blender 后台生成、保存、重开、导出与回读成功。椅子 42,288、吊灯 12,480、杯具 3,264 个三角面。椅脚落地、坐面 465 mm、保守净距 36 mm。salon.glb 2,214,824 字节 |
| 代码与构建 | pnpm run check 及 pnpm test 27/27 通过。新增 GLTFLoader 实际解析、UV、顶点色、尺寸、合批后四组椅子材质及克隆共享检查。Wrangler dry-run 读取 49 个静态文件，Worker 打包 28.43 KiB，gzip 8.44 KiB |
| salon.cjs | 大厅四个机位、拖动及滚轮、Esc 和按钮返回、保留对局设置、390 竖屏、320 窄屏控件边界通过。仅损坏 salon.glb 后保留胡桃木桌与开局 27 张牌。初测连续补位和准备发生一次开局超时，改为满员确认后关窗，复测通过 |
| spatial.cjs | 正常及损坏主桌两条路径在下列 Phase 1 的八种尺寸各逐张命中 27 张。高低近机位、不同余牌数、画质切换和 WebGL 恢复通过。检查高位截图确认吊灯不再入镜 |
| 联机与交互 | bots.cjs 普通难度，一名脚本玩家加三个机器人，完成结算并进入下一副。browser.cjs 四个玩家上下文与一个观众建房、准备、刷新、出牌通过。layout.cjs 十种尺寸无按钮遮挡或溢出，滑选、触控、聊天等通过。encore.cjs 兼容与三维客户端混合开局通过 |

## 游戏截图

| 机位 | Phase 1 | Phase 2 |
| --- | --- | --- |
| 大厅 | [上一版](phase1/after/lobby.png) | [新版](phase2/lobby.png) |
| 固定手牌 | [上一版](phase1/after/four.png) | [新版](phase2/four.png) |
| 低位 | [上一版](phase1/after/low.png) | [新版](phase2/low.png) |
| 高位 | [上一版](phase1/after/high.png) | [新版](phase2/high.png) |
| 竖屏 | [上一版](phase1/after/w390.png) | [新版](phase2/w390.png) |

[全景](phase2/room.png) · [竖屏预览](phase2/room-mobile.png) · [座椅](phase2/seat.png) · [吊灯](phase2/lamp.png) · [边桌](phase2/side.png) · [实战](phase2/live.png) · [结算](phase2/settlement.png) · [仅家具回退](phase2/seat-fallback.png) · [主桌回退](phase2/fallback.png)

实战和结算取自两次本机随机发牌。结算所在的完整对局开始于边桌书籍最后一次细化前。细化后另跑了机器人开局、重连、理牌和出牌，以及正常与损坏主桌两次完整的空间测试。

## 1080p 性能

沿用下方采样方式，RTX 5070 Ti Laptop GPU，中档，拖动镜头 60 帧。正常平均间隔 5.65 ms，约 177 帧/秒，单帧峰值 **124 次绘制、452,080 三角面**。主桌损坏回退平均 5.56 ms，峰值 100 次绘制、349,078 三角面。两条路径均低于 150 次及 50 万面的初步预算。正常加载时主桌和家具的本地请求分别为 37.7 和 99.4 ms。采样时另有浏览器回归在运行，这些数值只反映本机短时情况。请求时长不含模型解析、GPU 上传和首次着色器编译。

# 本机验收 · Phase 1 · 2026-12-29

代码 dd354e8，基线 c31482a。Windows，Node 24.22.3，pnpm 11.25.0，Git 2.56.0.windows.4，Blender 5.2.6 LTS。未发布。初次沙箱回环访问 EACCES，Wrangler 访问父目录失败，放行本地操作后重新执行成功。

| 检查 | 实测 |
| --- | --- |
| 基线 | 类型、规则同步、23/23 项通过。原版 spatial 脚本三个尺寸逐张点选通过 |
| 模型 | 重建、保存、重开、独立导出、清空后回读均通过。26 网格、135,978 三角面、9 张嵌入图。两次导出的 JSON 一致，二进制有两组 UV 浮点差异，最大约 6×10⁻⁸ |
| Node | pnpm run check 及 pnpm test 通过，共 26 项。含 100 副规则模拟、三档各 30 副、贡还、接风、升级、双房间 8 玩家与 2 观众、重连、重放、隔离、GLB、纸张表面、重复连接接管及 SQLite 关闭重启恢复 |
| 浏览器联网 | browser.cjs 四个独立玩家上下文与一个观众建房、准备、刷新及出牌通过。bots.cjs 在普通难度用一个脚本操控的玩家和三个机器人完成一副并进入下一副 |
| 兼容及布局 | encore.cjs 模拟三维模块不可用，兼容客户端与三维客户端混合开局通过。layout.cjs 十种尺寸的按钮、边界、悬停、滑选、触控模拟、过牌、设置、聊天通过 |
| 三维拾取 | spatial.cjs 固定消息夹具，1440×810、1920×1080、2560×1440、1366×768、1280×720、844×390、390×844、568×320 全部 14+13，每个尺寸点选 27 张。测试低、高、近机位、选中对子、20/16/10/5/1/27 张首牌点击、画质切换、上下文丢失恢复及损坏 GLB 回退。两条渲染路径均通过，未捕获页面异常或控制台错误 |
| 构建 | node scripts/vendor.js 复现本地模块。pnpm exec wrangler deploy --dry-run --outdir dist/worker 扫描 46 个静态文件并完成 Worker 打包，无远端操作 |

## 性能采样

Edge 无头、ANGLE D3D11、RTX 5070 Ti Laptop GPU，1920×1080，中画质，固定 27 张手牌及上手对子。开启 sessionStorage.dtMetrics，重置镜头后以 60 步鼠标拖动记录 tableframe。帧间隔取首末 requestAnimationFrame 时间差除以间隔数，绘制和三角面数取 renderer.info 跨阴影、世界、合成与手牌的单帧峰值。静止按需绘制。该值只反映短时浏览器提交节奏，不代表 GPU 完成时间或其他配置持续帧率。

初次接入时峰值 329 次绘制，合并静态网格及纸牌三个表面后为 109。增加椅腿、地面和阴影后两次均为 **115 次、469,722 三角面**。采得 60 帧平均间隔 5.84 和 5.65 ms，约 171 和 177 帧/秒。回环 GLB 请求 86.5 和 52.3 ms，不含解析、上传及着色器编译。损坏资源回退另测 166 次、359,214 三角面。

## 实机证据

下表使用同一副固定牌，默认机位也随新版调整。真人席位与机器人使用实际本机服务随机发牌，另见 [实战](phase1/after/live.png)、[结算](phase1/after/settlement.png)。测试房号只在本地临时有效。

| 机位 | 接管前 | 接入后 |
| --- | --- | --- |
| 开局 | [原桌](phase1/before/four.png) | [胡桃木桌](phase1/after/four.png) |
| 选中 | [原桌](phase1/before/raised.png) | [胡桃木桌](phase1/after/raised.png) |
| 低位 | [原桌](phase1/before/low.png) | [胡桃木桌](phase1/after/low.png) |
| 高位 | [原桌](phase1/before/high.png) | [胡桃木桌](phase1/after/high.png) |
| 近位 | [原桌](phase1/before/near.png) | [胡桃木桌](phase1/after/near.png) |

[大厅](phase1/after/lobby.png) · [1080p](phase1/after/w1920.png) · [横屏](phase1/after/w844.png) · [竖屏](phase1/after/w390.png) · [低画质](phase1/after/economy.png) · [模型失败](phase1/after/fallback.png)

## 复验

按 [交接](HANDOVER.md) 启动本地服务，另开 PowerShell。需要可解析的 Playwright 和 Edge。

```powershell
$env:DT_URL='http://127.0.0.1:8788'
$env:DT_SHOTS='dist/shots'
node test/salon.cjs
node test/spatial.cjs
$env:DT_FALLBACK='1'
$env:DT_SHOTS='dist/fallback'
node test/spatial.cjs
Remove-Item Env:DT_FALLBACK
$env:DT_SHOTS='dist/live'
$env:DT_FULL='1'
node test/bots.cjs
Remove-Item Env:DT_FULL
node test/browser.cjs
node test/encore.cjs
node test/layout.cjs
Remove-Item Env:DT_SHOTS,Env:DT_URL
```
