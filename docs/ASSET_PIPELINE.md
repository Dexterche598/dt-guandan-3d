# 从 Blender 到牌局

运行游戏无需 Blender。本轮实测 Blender 5.2.6 LTS，自带 bpy、NumPy 和 glTF 导入导出。检查到机器上的 MCP 插件和客户端环境，当前会话未注册对应工具，本机 9876 拒绝连接。未改用户插件设置，使用独立后台进程。

## 两个入口

在仓库根目录的 PowerShell 中，把 BLENDER_EXE 设为本机可执行文件的完整路径。可先运行以下命令验证环境。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-expr "import bpy,numpy; print(bpy.app.version_string,bpy.ops.export_scene.gltf.poll(),bpy.ops.import_scene.gltf.poll())" | Out-Host
```

已手工编辑并保存 assets/walnut.blend 时只运行以下导出命令。它重新打开源文件并替换 web/art/walnut.glb，随后清空后台进程的场景，重新导入交付物，校验高度、尺寸、法线、UV 和图片。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P scripts/export-walnut.py | Out-Host
if ($LASTEXITCODE) { throw "GLB export failed" }
node --test test/furniture.test.js
```

需要从参数重建时，先确认已备份或提交手工编辑。以下入口会**重写源文件和 GLB**。它用固定种子生成几何与贴图并调用上面的导出流程。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P scripts/walnut.py | Out-Host
if ($LASTEXITCODE) { throw "Asset build failed" }
node --test test/furniture.test.js
```

最后跑 [浏览器验收](TEST_REPORT.md)。分发时只用 web 下的文件。升级 Three.js 需同步重跑 node scripts/vendor.js，核对 shader 插入点和 GLTFLoader 的相对引用。

## 坐标与约定

单位米，Blender 为 Z 向上、近座位于 −Y。导出 Y-up 后坐标为 (x, z, −y)。glTF 的近、右、远、左依次为 +Z、+X、−Z、−X。web/furniture.js 将 TableCenter 归零并消除其朝向偏移，按每旧场景单位 0.70 米统一缩放，再取节点世界位置和旋转。切换房间资产可在 loadFurniture 的配置传入新 url 与 metresPerUnit。保持节点命名及材质契约，现阶段切换需重新初始化页面。

| 节点 | 用途 |
| --- | --- |
| TableCenter | 0.760 m 绒面，extras.radius 为 0.646 m，外沿直径约 1.624 m |
| Seat_0…3 | 相对座位，另三位玩家共享椅子结构，近座不摆挡镜头的靠背 |
| HandAnchor_0…3 | 近座参与发牌起点，其余控制牌架和示意牌背，横竖屏使用投影约束 |
| PlayArea_0…3 | 靠近中心的四个落牌点，按出牌者选择 |
| Camera_Default、Light_Main | 基准镜头位置、方向、extras.fov 及主光位置 |
| CardRack | 带斜槽的独立牌架，运行时共享几何和材质 |

## 材质及来源

新桌和牌架由项目脚本原创，无外部模型、HDRI 或下载贴图。Baize、Hide、Walnut 各有 sRGB 基色、切线法线及粗糙度和金属度数据。绒布基色 2048²，木、皮基色和法线 1024²，数据图 512²。全部嵌入源文件和 GLB。木纹沿圆周展开，第二 UV 层为后续烘焙预留，尚未制作光照贴图。黄铜采用独立金属材质。既有程序化房间贴图沿用仓库资源，历史插画和照片许可见 web/art/credits.html，已停用角色主题。Three.js r180、GLTFLoader 和 BufferGeometryUtils 使用随模块附带的 MIT 许可。
