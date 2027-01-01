# 从 Blender 到牌局

运行游戏无需 Blender。本轮使用 Blender 5.2.6 LTS 的独立后台进程，未修改用户打开的场景或插件设置。

## 胡桃木方桌

[可编辑源](../assets/square.blend)及[游戏模型](../web/art/square.glb)。Blender 5.2.6，米制，绒面 1.292 × 1.292 m，高 0.76 m，外宽 1.624 m。四角圆心距各轴 0.535 m。沿等距轮廓扫出木裙板、软包和黄铜嵌条，双排共 1344 针。沿用原柱座、牌架与所有定位节点，TableCenter.radius 表示可用内切圆半径。木纹、皮革与绒布均由 scripts/walnut.py 的固定种子噪声生成，贴图内嵌，方桌绒布边缘按圆角矩形距离压暗。

手工编辑后只运行重导出命令。重建初始模型时才将脚本换成 scripts/walnut.py，会覆盖方桌源文件。两种操作都须带 `-- --square`，省略参数会写入圆桌路径。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P scripts/export-walnut.py -- --square
```

## 双副牌盒

源文件 assets/case.blend，导出 web/art/case.glb。[边桌近景](phase4/side.png)展示成品。原创 Pine lacquer、Satin gilt、Ebony 三种 Principled 材质和贝塞尔黑桃。模型按米保存，CaseFoot 是底面中心。含扣件宽深高约 148 × 108.17 × 31.79 mm，3,388 三角面，212,624 字节。运行时按 0.7 米每场景单位装配，桌面接触阴影由 Three.js 提供。

修改保存后使用下列命令，脚本只合并内存中的导出副本，生成双 UV，导出后在空场景中导入检查。只有创建不存在的源文件时才加 `-- --new`。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P scripts/case.py | Out-Host
node --test test/furniture.test.js
```

环境贴图为 256 × 128 的程序化近似，按天花、壁灯与右窗分布给金属和皮革添加反射。整屋尚有运行时生成的墙体、动态牌架与重复实例，当前各组件的第二套 UV 会跨对象重叠。整屋静态光照图需要先区分固定与可移动对象，再统一打包固定物件，避免把牌架或活动纸牌的阴影烘入桌布。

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

单位米，Blender 为 Z 向上、近座位于 −Y。导出 Y-up 后坐标为 (x, z, −y)。glTF 的近、右、远、左依次为 +Z、+X、−Z、−X。web/furniture.js 将 TableCenter 归零并消除其朝向偏移，按每旧场景单位 0.70 米统一缩放，再取节点世界位置和旋转。切换房间资产可在 loadFurniture 的配置传入 url、salon 与 metresPerUnit。保持节点命名及材质契约，现阶段切换需重新初始化页面。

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

## 座椅、吊灯与杯具

assets/salon.blend 与 web/art/salon.glb 是第二组原创资产。仅重新导出已保存的手工编辑时使用以下命令。

```powershell
& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P scripts/export-salon.py | Out-Host
if ($LASTEXITCODE) { throw "Salon export failed" }
node --test test/furniture.test.js
```

若确认要按参数**重建并覆盖源文件**，改用 scripts/salon.py，它会自动执行导出和回读。保持根节点缩放为 1、旋转归零，零件直接挂在对应根节点。导出后用 GLTFLoader 和 Blender 分别检查。

| 根节点 | 制作与装配约定 |
| --- | --- |
| ClubChair | 原点在靠背下方地面，局部 −Y 向桌心。保留 Seat pad 和四个 Shoe 网格名。座垫顶 0.465 m，椅背顶 1.142 m。按座位半径 1.15 m、桌沿半径 0.812 m 和裙板底高 0.655 m 做保守顶点检查，最小余量 36 mm。修改主桌后同步复核导出脚本的边界 |
| LibraryPendant | 原点在玻璃下沿中央，按 Light_Main 高度置于桌心正上方。24 格彩玻璃、黄铜收口、铅条和漫射底板。主光水平位置保留原偏移 |
| CoffeeSet | 原点在杯垫底面，随边桌台面定位。包含釉面杯身、杯柄、内衬、金线、咖啡液面和皮革杯垫，总高 84 mm |

Oxblood 和 Cordovan 复用 Hide 的法线、粗糙度，Carved walnut 复用 Walnut 的基色。模型单独打开时只有 PBR 参数、顶点色和双 UV。拉扣凹陷使用几何和顶点色衰减，玻璃发光纹理在运行时生成。书架、窗景、壁画和地毯按固定种子构建，墙板、书脊和边桌书册共用一次实例化绘制。每个零件独立保留 UV1，暂未制作整屋光照图。
