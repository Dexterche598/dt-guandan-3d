# 运行结构

## Phase 5 客户端

Vite 使用 client/index.html 和 client/main.ts。vite.config.ts 将共享控制器 web/app.js 引用的 lobby.js、display.js 和 scene.js 分别指向 client/lobby.tsx、client/display.tsx 与 src/scene.ts。原生入口 web/index.html 直接加载 web/app.js，使用 web/lobby.js、web/display.js 与生成的 web/scene.js。两条路径共享规则、动作、座位信息、偏好定义、CSS、Three.js 镜头和资源卸载逻辑。修改 src/scene.ts 后仍要执行 pnpm sync-scene。

React 在 #home 内挂载，渲染昵称框、入口、绒布和四机位控件。client/store.ts 按页面创建 Zustand store，仅保存主题编号、加入中、预览可用性、当前机位与重置序号。web/tour.js 挂载时订阅机位，卸载时取消订阅，拖动和缩放保留在场景内。WebSocket 和实体牌留在原有控制器。凭证和手牌均不放入 Zustand。

client/display.tsx 从服务端 project 的返回类型推导 HUD 输入。React 同步提交 #room 后，web/app.js 再测量 .hand、绘制手牌、更新按钮可用性与倒计时。兼容模式在动画开始前克隆上一手牌，避免移动 React 节点。web/hud-model.js 统一座位、回合、余牌与牌背上限。原生入口使用 web/display.js，功能回归要同时覆盖两条路径。

设置内容挂入对话框内的 #preferences，关闭或切换弹窗时卸载。共享 web/preferences.js 校验 dtPrefs、枚举和镜头范围。保留 data-pref 和 data-action 事件委托，聊天、记录、机器人和配牌弹窗仍走共享控制器。web/feedback.js 将资源阶段、上下文中断和重连汇入 #loading，连接反馈优先。选牌与出牌使用本机 Web Audio 短噪声，默认关闭。

pnpm build 生成 dist/client，Three.js 核心和渲染器随三维模块延后请求。素材按清单复制到 /art，包含三份 GLB。依赖许可在 licenses.md 和 three-license.txt。src/local.js 的 --client 分支允许加载哈希命名的 JS 和 CSS。Vite 开发和预览代理保留 Host 与 Origin，只转发 /api/ 和 /ws/ 到本机。Wrangler 保留原配置，可用 --local --assets dist/client 运行构建版。

## 房间

浏览器用 POST /api/create 建房，向 /ws/六位房号 发 join，使用房间独立的本地身份恢复座位。web/app.js 只发操作意图及版本 v。src/room.ts 的 processMessage 校验并处理草稿，project 为各连接生成视图。只有成功操作才写回。观众无手牌，超过十张的余量是 null，牌架最多展示三张示意背面。聊天走独立逻辑，尚无消息去重。

src/cards.ts 定义实体牌、牌型与压制，scripts/sync-rules.js 同步到 web/rules.js。src/game.ts 管理整副和升级。web/hints.js 枚举提示，web/strategy.js 为理牌和机器人提供候选，机器人只接收自己可见的信息。Node 适配器用 ws、SQLite 与每房计时器。Worker 用休眠 WebSocket、Durable Object 的 SQLite 存储和闹钟。两边复用命令处理、投影和 botStep，数据库互不共享。

## WebGL

1. web/app.js 绑定视图、输入与偏好。异步加载 web/table.js，浏览器不支持 WebGL 时继续渲染可操作 DOM。三维可用时 DOM 仍负责 HUD、键盘与可访问名称。
2. web/club.js 创建房间、备用桌、灯光与共享椅子。web/furniture.js 动态加载本地 GLTFLoader，校验 GLB，统一坐标并合并相同材质的静态网格。准备好才切换并用最新状态重排。失败保留程序化场景。可检查 #table 的 data-furniture，值为 loading、walnut 或 fallback。
3. web/table.js 以自己为相对 0 位，遍历公开牌和手牌。通过锚点投影并约束牌架在可见范围。世界镜头处理桌面和出牌，独立透视镜头绘制手牌并射线拾取。web/paper.js 的 surface 属性区分正反和边缘，每张纸共用一次绘制，动作仍按实体 ID 区分。
4. web/optics.js 缓存房间颜色和深度。镜头、尺寸、场景、画质或桌牌变化时重绘，手牌悬停复用房间图像。无动画时停止请求新帧。丢失上下文切回 DOM，恢复后按当前状态刷新。

## 家具与预览

主桌成功后才请求 salon.glb。第二个模型复用主桌的木纹和皮革纹理。先校验组件和四个椅脚，再合并静态网格、共享三把椅子并移除备用椅。#table 的 data-salon 从 loading 转为 ready 或 fallback。仅第二个文件失败时保留胡桃木桌与木架。失败路径也尝试合批，合批模块本身缺失时仍保留原始网格。

web/salon.js 生成室内构件、壁画和玻璃纹理。web/tour.js 通过版本号使缓存失效，在同一场景切换四个机位。预览隐藏大厅四张 A 并关闭景深。进入房间时禁止开启预览。正常对局隐藏吊灯几何，保留灯光。上下文丢失时退出预览，恢复后按资源状态启用入口。

房主点击「补齐全部空位」后，按钮暂时禁用。收到服务器更新并确认满员后自动关窗，避免提前用前一个版本号提交准备。遇到服务端错误会重新启用补位。

### 视图与动画生命周期

切换房间复用渲染器。在偏好设置切到兼容视图时，src/scene.ts 的 sceneHost 使旧模块加载失效并调用 dispose。web/table.js 注销上下文事件，停止动画，清理预览、深度与颜色目标、共享资源、WebGL 上下文和画布。web/release.js 按对象去重。异步到达的模型在挂载前检查所属场景是否已卸载。牌盒在 salon 成功后单独加载，失败只标记 data-case=fallback。

WebSocket、房间投影、选中实体、理牌偏好均留在场景外。app.js 将连接首包标为恢复，table.js 直接应用快照。只有从等待转入对局才按双排连续序号发牌。出牌时将手牌角标投影到屏幕，再沿桌面镜头射线还原出发点，并换算旋转和大小。重排沿实体 ID 从当前姿态续接。关闭动画直接落位。前端的 TypeScript 文件通过 pnpm sync-scene 生成 ES 模块，不需要运行时转译。
