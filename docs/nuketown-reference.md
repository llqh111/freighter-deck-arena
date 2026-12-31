# Nuketown（BO1 2010）对照与验收记录

本文件只记录本 worktree 内的 Nuketown 团队竞技模块。参考图仅用于几何核对，未作为贴图、模型或发布资产。无官方米制尺寸，**不宣称 1:1**。

## 1. 已打开的参考

| 资料 | 用途 | 核实状态 |
|---|---|---|
| `04-Nuketown-BO1/images.jpg` | 用户新增俯视：道路在图下方，回车岛居中，两栋主屋左右相对，西侧停车湾，外围背景宅 | 已打开核对 |
| 论文 `BO1-reference-PDFpage-138.png` 俯视 | 绿屋/黄屋对置、回车岛、错位校车与货车、后院 | 已打开；图面约倾斜 12°，已扶正 |
| 论文 `PDFpage-142.png` 平面 N.T.S. | 地面与两栋二楼、车库、楼梯关系 | 已打开；图面标明不按比例 |
| 论文 `PDFpage-137/139/144–148/150/156/157` | 街景、车库、室内、围合轮廓、车辆掩体、跑图时间 | 已打开 |
| YouTube 导览/空拍、BO6 文章 | 设计文档列出的外链 | **未在线复核**（本次未做网络检索） |

`images.jpg` 道路在下方、主屋左右相对。论文围合图为狭长轮廓、旗帜在两端后院。本模块采用论文扶正后的方向：绿屋在 −Z，黄屋在 +Z，西侧停车湾。这相当于把 `images.jpg` 顺时针旋转约 90° 后再对论文。若要以 `images.jpg` 的“路在下、屋在左右”直接入引擎，需要整合阶段再确认朝向。

## 2. 坐标、比例与不确定项

- 原点：回车岛圆心。`−Z` 绿屋 / team1，`+Z` 黄屋 / team0，`+X` 东。
- 引擎校准：角色高 `1.74`、半径 `0.32`、台阶 `0.22`。室内踏步 `0.18` 升高，可不上跳上楼。
- 采用估计紧凑尺寸，**没有为 8v8 放大**：
  - 可行走边界约 `34.8 m × 50.4 m`（`x ±17.4`，`z ±25.2`）
  - 回车岛半径 `9.35`，人行道半径 `10.55`，道路半宽 `3.55`
  - 层高：1F 净高 `2.68`，2F 楼面 `2.88`
  - 校车估计长 `10.8`、货车估计长 `8.4`（常见车长估计，不是原版测量）
- 论文平面为 N.T.S.，CTF 旗点 `9.38–12.12 s` 不能反算米数。
- 未测量：原版精确房屋开间、道路实际宽度、围栏折点毫米级位置、室内家具碰撞、原版跳跃高度。
- 误差来源：论文页扫描倾斜、`images.jpg` 透视/裁切、角色比例反推。估计整体尺度误差可能达到约 ±10–15%。

## 3. 俯视对照（本图原创几何）

浏览器俯视（本地预览，绿上黄下）可见：对置双层住宅、错位车库、中央回车岛、黄校车与红白货车、西侧停车轿车、后院出生带、白色尖桩围栏、外围背景宅与沙漠。

与参考的主要几何关系：

- 两栋可进入住宅隔街相对，车库左右错位：绿库在西、黄库在东。
- 校车与货车在回车岛内错位，形成中路掩体。
- 出生在各自后院，经后门/侧院进入房屋或绕到街道。
- 室内楼梯在非车库一侧；外楼梯改到靠街一侧，避免二楼侧门开进梯井。

有意简化 / 偏差：

- 围栏外轮廓比论文折线更接近圆角矩形，只保留停车湾与东侧折角。
- `images.jpg` 底部进场道路未做成可走出边界的长路；可走区域在后院围栏内结束。
- 室内隔墙是可玩简化，不是论文房间的逐墙复制。
- 外楼梯为侧向直跑，不是原版每一处转角平台的精确复制。
- 车辆、模特、水塔、背景宅均为原创盒子组合，无原版商标。
- 车库门外口对照论文室内图与街景：原版车库门开启。本模块用卷起门扇表示开口，碰撞保持可通行侧路。
- 未做可进入的第三栋背景宅。

## 4. 关键区域检查

| 区域 | 结果 |
|---|---|
| 16 个团队出生点 | 互不重叠，向前可行走离开 |
| 前后门、车库连通、中路 | 步行通过 |
| 两栋车库朝街外口 | 代码已改为卷起门扇并保持 2.90×2.42 开口可走；本环境未能重跑引擎 QA |
| 回车岛地面圆 | 代码已按世界半径分别乘 `sx/sz`；本环境未能重跑引擎 QA |
| 绿屋二楼模特 | 已从 `(4.9,-20.55)` 移到绿屋后院阳台；本环境未能重跑引擎 QA |
| 室内/室外楼梯 | 不上跳到达 `y=2.88` |
| 双方出生 → 后院、车库、中路、停车湾 | 地面连通 |
| AI 从出生点/外楼梯上两栋 2F | 强制目标点探测通过 |
| 3/4/6/8v8 70s TDM | 有击杀、无 NaN；中路占用高 |
| 实战 2F 占用 | 随机种子下不稳定：本次 8v8 绿屋 2F 有占用，其余三场为 0。引擎 AI 在看见敌人后优先追击，小图交火快 |

## 5. 接口与整合事项

本模块导出 `buildNuketownWorld(scene)`，`id: 'nuketown'`。headless 与渲染共用 `solids`。

已提供：`bounds`、`solids`、每队 8 个出生点、`ffaSpawns` 16、`vents` 2、`ai.lanes/snipers/upperAnchors/spawnZoneZ/rotateSnipers`、渲染分支 `menuCamera/fx/setTime/setQuality/update/dispose`。

`vents` 是车库—回车岛—对侧车库的**真实可走路点**，不是穿墙管道。`vents[0]` 给 team1，`vents[1]` 给 team0，与现有 `match.js` 一致。

未改 `maps.js`、`main.js`、`lobby.js`、`match.js`、`tools/verify-maps.mjs`。整合者需要：

1. 注册地图与 `mapOrder`，并限制本图仅 TDM（3v3/4v4/6v6/8v8）。
2. 把本图加入公共地图验证名单；现工具要求 team spawn ≥6，本图已提供 8。
3. 大厅、雷达、今日挑战、切图与旧图回归。
4. 决定 `ffaSpawns` 是否仅作接口填充（本图任务范围是 TDM）。
5. 如需与 `images.jpg` 完全同朝向，再旋转整图；当前按论文绿上黄下。
6. 不要把本图 `bridgeY` 补成中路高架：中路是地面街道。

## 6. 实际命令与结果

工作目录：`D:\Documents\dl\PC端整合包\freighter-arena\four-map-work-20261231\nuketown-repair`

本轮修复（独立审查项，不宣称 1:1）：

- P1：车库外口碰撞本已按 2.90×2.42 开口，但渲染用整扇门板盖住开口。已改为门楣下卷起门扇，侧路保持可走。
- P2：`paintTownFloor` 在 34.8×50.4 世界上用正方形画布、半径只乘 `sx`，回车岛/人行道圆被沿 Z 拉长。已改为按 `sx/sz` 分别映射的世界圆，半径仍用原来的 `culDeSacR` / `sidewalkR`。
- 绿屋模特原坐标 `(4.9, -20.55, 2.88)` 落在后院上空，阳台实际范围约为 x `[-1.71, 1.31]`、z `[-21.40, -19.85]`。已移到该阳台楼板上。
- 资源释放：`dispose` 只移除本模块加入 scene 的对象；`InstancedMesh` 与共享 cube/material 在整图卸载时释放。未发现需要单独改所有权的功能问题，未做全局重构。

```
node tools/verify-nuketown.mjs
```

本修复分支已把双方车库外口步行、世界圆、阳台模特和卷起门扇检查写入该脚本。当前会话里 shell 调用被拒绝，因此下面仍是修复前 `nuketown` worktree 的历史通过输出，不能当作本轮 QA 结果：

```
[PASS] headless interface solids=288 spawns=[8,8] ffa=16 vents=2
[PASS] all 16 team spawns can walk forward into the map
[PASS] interior and exterior stairs reach 2F without jumping
[PASS] front doors, garage connector, and mid lane are walkable
[PASS] both teams can path to backyards, garages, mid, parking; 2F floors stay walkable after stairs
[PASS] AI can path from both spawns and exterior stairs onto both 2F floors
[PASS] 3v3 score=10-10 phase=playing t=70.0s midTicks=5821 g2F=0 y2F=0
[PASS] 4v4 score=19-15 phase=playing t=70.0s midTicks=7387 g2F=0 y2F=0
[PASS] 6v6 score=25-23 phase=playing t=70.0s midTicks=9368 g2F=0 y2F=0
[PASS] 8v8 score=28-28 phase=playing t=70.0s midTicks=13368 g2F=1201 y2F=0
[PASS] visual builder meshes=60 menuCamera=[18.5,16.8,22.5]
ALL NUKETOWN AUDITS PASSED
```

本地预览：`python -m http.server 8765`，Chrome headless 打开 `nuketown-preview.html`。预览 HTML 与截图不入库。

Chrome 1440×900、先同步渲染 90 帧再读 HUD（CPU 侧 `render()` 耗时，不是显示器 present，也不是 RTX3060 对照）：

| 视角 | median | p95 | triangles |
|---|---|---|---|
| top | 0.70 ms | 2.00 ms | 25843 |
| street | 0.50 ms | 1.70 ms | 25744 |
| green | 0.70 ms | 1.70 ms | 25843 |
| yellow | 0.60 ms | 1.20 ms | 25843 |

限制：headless + `--use-angle=d3d11`；未测旧图基线；未测 `file://` 单文件；未跑整合后的大厅切图。

未执行：`npm run verify` 全量（公共文件未改）、四人数×三种子完整 48 场、出生 2 秒内死亡统计、与运输船同机帧时间对比。

## 7. 交付文件

入库：

- `nuketown-world.js`
- `tools/verify-nuketown.mjs`
- `docs/nuketown-reference.md`

不入库：参考图片、`nuketown-preview.html`、预览截图、临时诊断脚本。无 deploy，无 push。


## Integration independent verification (2026-12-31)
Root reran the repaired branch locally after worker shell was denied: `node tools/verify-nuketown.mjs` exited 0, including both exterior garage movement and jambs, world-space circle, balcony support, visual door panels and all sizes. This supersedes the worker-only inability to run the tests.

## Visual-vs-collision occlusion repair (2026-12-31)

Baseline `5d29d7b`. Front/back window frames were render-only `put` geometry, so standing-eye rays through the eight first-floor center mullions were clear while adjacent masonry blocked. Headless and render paths now register matching wood solids for jambs, sills, heads, and center mullions. Window panes and intentional door/garage openings stay open.

Also matched:
- rolled-up garage header/slats above the 2.42 m opening
- porch canopy slabs above door height
- mannequin collision raised through the visible head, without changing the body mesh

Left as non-cover: unframed side/garage window holes that have no visual frame mesh. Regression: `node tools/verify-four-map-occlusion.mjs`.
