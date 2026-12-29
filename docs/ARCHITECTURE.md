# 运行结构

## 房间

浏览器用 POST /api/create 建房，向 /ws/六位房号 发 join，使用房间独立的本地身份恢复座位。web/app.js 只发操作意图及版本 v。src/room.ts 的 processMessage 校验并处理草稿，project 为各连接生成视图。只有成功操作才写回。观众无手牌，超过十张的余量是 null，牌架最多展示三张示意背面。聊天走独立逻辑，尚无消息去重。

src/cards.ts 定义实体牌、牌型与压制，scripts/sync-rules.js 同步到 web/rules.js。src/game.ts 管理整副和升级。web/hints.js 枚举提示，web/strategy.js 为理牌和机器人提供候选，机器人只接收自己可见的信息。Node 适配器用 ws、SQLite 与每房计时器。Worker 用休眠 WebSocket、Durable Object 的 SQLite 存储和闹钟。两边复用命令处理、投影和 botStep，数据库互不共享。

## WebGL

1. web/app.js 绑定视图、输入与偏好。异步加载 web/table.js，浏览器不支持 WebGL 时继续渲染可操作 DOM。三维可用时 DOM 仍负责 HUD、键盘与可访问名称。
2. web/club.js 创建房间、备用桌、灯光与共享椅子。web/furniture.js 动态加载本地 GLTFLoader，校验 GLB，统一坐标并合并相同材质的静态网格。准备好才切换并用最新状态重排。失败保留程序化场景。可检查 #table 的 data-furniture，值为 loading、walnut 或 fallback。
3. web/table.js 以自己为相对 0 位，遍历公开牌和手牌。通过锚点投影并约束牌架在可见范围。世界镜头处理桌面和出牌，独立透视镜头绘制手牌并射线拾取。web/paper.js 的 surface 属性区分正反和边缘，每张纸共用一次绘制，动作仍按实体 ID 区分。
4. web/optics.js 缓存房间颜色和深度。镜头、尺寸、场景、画质或桌牌变化时重绘，手牌悬停复用房间图像。无动画时停止请求新帧。丢失上下文切回 DOM，恢复后按当前状态刷新。

切换牌局不重新创建渲染器。将来接入 React 前需提供完整卸载接口，清理监听器、动画帧、材质、共享纹理、环境贴图及渲染目标。只将可序列化的状态放入 Zustand。
