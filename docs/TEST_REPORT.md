# 本机验收 · 2026-12-29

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
