# Shoot House（MW2019）几何对照与本图验收

本文件只记录本 worktree 的 Shoot House 团队竞技地图模块。参考图仅用于几何核对，未作为贴图、模型或发布资产。

## 已实际打开的参考

| 文件 | 状态 | 用途 |
|---|---|---|
| `03-Shoot-House-MW2019/images.jpg` | 已打开。739×415 航拍。原图左侧为东、右侧为西；水平翻转后与小地图西左东右一致。 | 房屋、货柜、废车、直升机、棚户相对位置 |
| `03-Shoot-House-MW2019/original-overhead.webp` | 已打开（先转 PNG）。1920×1080，含指南针：北上、西左、东右。红框可玩区约 1221×734 px，长宽比 1.663。 | 统一方向、轮廓、掩体相对比例 |
| `AGB_MW_Shoot_House_Beauty_1.jpg` | 已打开 | 废车、办公楼立面、黄色栈桥氛围 |
| `AGB_MW_Shoot_House_3_Underpass.jpg` | 已打开 | 办公楼下穿净空与砌块墙 |
| `AGB_MW_Shoot_House_5_Office.jpg` | 已打开 | 二层木地板、窗、沙发/白板轮廓 |
| `AGB_MW_Shoot_House_6_Junkyard.jpg` | 已打开 | 直升机残骸、废车、办公楼楼梯 |
| `AGB_MW_Shoot_House_8_Containers.jpg` | 已打开 | 北线货柜、轮胎、沙袋 |
| Activision 2019-11-14 Map Intel 页面 | 已读取文字分区说明 | 十二个分区名与三线关系 |

未核实：官方米制尺寸、原版单位换算、YouTube 导览逐帧测量、MWII 重制差异。GamesAtlas 页面只确认“最小 6v6 地图之一”，没有给出米制。

## 坐标与尺度

引擎约定与旧图一致：

- `+Z` = 西 / Alpha Gate，team 0 出生侧
- `-Z` = 东 / Bravo Gate，team 1 出生侧
- `+X` = 北（Forklift / Containers / Back Alley）
- `-X` = 南（Courtyard / Junkyard / Shanty Town）

转换：小地图 `u` 西→东、`v` 北→南，映射为

- `z = 21.2 - u * 42.4`
- `x = 12.8 - v * 25.6`

项目碰撞盒：`25.6 m × 42.4 m`，长宽比 1.656，相对小地图 1.663 偏差约 0.4%。

尺度校准依据：

- 角色碰撞：半径 0.32 m，身高 1.74 m，步行抬升上限 0.22 m
- ISO 货柜宽 2.44 m、高 2.59 m；20 ft 长 6.06 m，40 ft 长 12.19 m
- 办公楼层高 2.88 m，由 16×0.18 m 楼梯到达
- 玩家默认移速 5.75 m/s；官方“约 10 秒穿越”只作数量级参考，不是刚性米制

**不宣称 1:1。** 无官方图纸时，绝对米制是估计值。主要不确定项：货柜是否为标准 ISO、航拍透视、小地图线宽、原版可攀爬但本引擎无 mantle。

未按 3v3–8v8 放大地图。8v8 只增加出生点数量与间距，不扩大场地。

## 分区对照

| 原版分区 | 本图位置 | 还原情况 |
|---|---|---|
| Alpha Gate | `z ≈ 19` | 袋形出生、三出口、工作台轮廓 |
| Forklift | 西北 | 叉车盒体、货箱、北线入口 |
| Office / Underpass | 西侧二层 | 楼下贯通中路，南北外楼梯上二层 |
| Courtyard | 西南 | 烧毁卡车轮廓、混凝土块 |
| Containers | 北中 | 蓝/红/灰货柜分割视线 |
| Center | 中央 | 沙袋、木箱、轮胎堆 |
| Junkyard | 南中 | 三辆废车 + 直升机残骸轮廓 |
| Main Street | 东中 | 中路掩体与隔墙 |
| Shanty Town | 东南 | 一间可进入木屋、一间封闭掩体 |
| Back Alley | 东北 | 开阔侧翼与混凝土块 |
| Bravo Gate | `z ≈ -19` | 与 Alpha 镜像出生袋 |

相对原版的主要偏差：

- 掩体数量少于原版，轮廓用原创盒体，不是原模。
- 直升机、废车、叉车是低模组合，不是原版网格。
- 黄色栈桥只做远景，不参与碰撞。原版栈桥是否可站立未逐帧核实；本引擎无攀爬，故不做成可走层。
- 原版可跳上部分货柜/窗沿。本引擎跳跃高度约 1.40 m，货柜高 2.59 m，未做假攀爬。
- 办公楼楼梯为满足 0.22 m 步高和 AI 0.9 m 导航格，宽度放到 2.36 m，长于部分原版观感。
- 地图不完全对称，但出生袋为 8v8 做了规则排列。
- 出生内侧点从 `x=±1.55` 收到既有出生隔墙后方 `x=±3.15`，避免对侧站立眼高对穿；中路 `x=0` 站立视线仍开放。
- 办公楼南北楼梯平台加长接到室内楼板。北侧楼梯井原先被一块楼板误填，已改回开洞，由平台连通。
- 棚户封闭邻屋西沿从 `x=-6.70` 收到 `-6.35`，给可进入木屋门口留出大于角色直径 0.64 m 的通道。

本图俯视见 `docs/shoot-house-top.svg`（由本图 solids 生成，不是原版截图）。带 `yaw` 的废车/木箱按引擎朝向旋转投影。

## 接口

`export function buildShootHouseWorld(scene)`，`id: 'shoot-house'`。

- headless：`buildShootHouseWorld()` 返回 `bounds/spawns/ffaSpawns/solids/vents/ai/params`
- 渲染：另含 `menuCamera/fx/setTime/setQuality/update/dispose`
- 每队 8 个出生点，间距 ≥ 0.70 m
- `ffaSpawns` 16 个，仅为满足现有共享校验，不表示本图已接入个人竞技
- `vents` 两条**可走侧翼**：北货柜线、南废车线。不是穿墙管道。索引约定与旧图相同：`vents[0]` 给 team 1，`vents[1]` 给 team 0
- `ai.lanes = [-8.3, 0, 8.4]`，`ai.bridgeY = 2.88`，含办公楼二层 `upperAnchors`

## 需要整合者处理

1. 在 `maps.js` 注册 `shoot-house`，并决定大厅/今日挑战是否加入。
2. 本图只要求 TDM。若共享下拉会把新图带进其他模式，需 capability 过滤。
3. `tools/verify-maps.mjs` 目前不包含本图；接入后应加入注册表，且不要降低旧图门槛。
4. `server.mjs` 的 `validMaps`、大厅雷达、离线打包白名单需一并接入。
5. 动态复活沿用现有全局规则，本图未改 `match.js`。
6. 自然对局里 bot 会因交火频繁改目标，28 秒样本中办公楼二层访问次数为 0；锁定目标后，bot 可从 Alpha 出生走到二层。整合后应再做长时间 AI 占楼观察。

未改：`maps.js`、`main.js`、`lobby.js`、`match.js`、`tools/verify-maps.mjs`。未改 AI metadata。

## 独立评审三条几何主张（本 worktree 复核）

对照真实 solids 与 `createMatch` 扫掠移动，站立眼高 1.60 m，角色半径 0.32 m。

| 主张 | 复核 | 处理 |
|---|---|---|
| 对侧出生 `x=±1.55`、`z=±19.15/20.25` 站立眼高可对穿；中路掩体低于 1.6 m | **核实。** 原 8×8 中 16 对有直视。`x=±4.6` 已被既有隔墙挡住。中路木箱高 1.15 m、中心掩体 1.18 m，确实低于眼高。 | 内侧出生点移到既有隔墙后 `x=±3.15`。未加高中路、未封中线。修后 64 对 LOS 全挡，中路 `z=15.4→4.2` 站立视线仍通。 |
| 南办公楼楼梯顶平台 `x[-2.815,-1.665]`，连续楼板从 `-0.5` 起，`z=7.35` 约 1.165 m 无支撑 | **核实。** 无跳跃走到平台后跌落至 `y=0`。旧验收只要求 `x>-2.0`，停在缺口前。北梯当时能走进室内，是因为楼梯井被楼板填实，不是平台接到室内。 | 两侧平台加长接到室内楼板；北侧楼板开洞与南侧一致。修后南北均可无跳跃上下，并走到室内。 |
| 棚户木屋东墙 `x=-7.3` 门外净空 0.49 m &lt; 直径 0.64 m | **核实。** 从门外无法走进木屋。 | 封闭邻屋西沿收到 `-6.35`，面间距约 0.84 m。实测可进可出。 |

不宣称与 MW2019 1:1。上述只做局部最小几何修正。

## 实测命令与结果

```
node tools/verify-shoot-house.mjs
```

结果：通过。

- headless 接口：`solids=160`，`spawns=[8,8]`
- 8×8 对侧出生站立眼高 LOS 为 0；中路站立视线保持开放
- 南/北办公楼楼梯无跳跃进入室内 `y=2.88`，并可以从室内走回地面
- 棚户木屋可进入并退出
- Alpha/Bravo 出生点可离开出生袋走向中路
- Underpass 西→东，中路穿过办公楼到达 Center
- 锁定目标后 AI 从 Alpha 出生登上办公楼
- 3v3 / 4v4 / 6v6 / 8v8 开局出生不卡固体、对侧站立眼高无直视，各 40 秒模拟坐标保持有限

```
node tools/verify-maps.mjs
```

结果：旧图 ship / pyramid / alley / villa 全部通过。本图尚未接入该公共工具。

浏览器预览：本地 `python -m http.server 8765`，Chrome headless 打开 `shoot-house-preview.html`。已看到俯视全图、办公楼、Underpass、货柜、废车场、Alpha 出口。截图留在本地 `docs/shoot-house-preview/`，不入库。

性能限制：预览跑在 Chrome headless + SwiftShader，不是 RTX3060 实机帧时间。未采集可对比的 P95，不填写虚构 FPS。

未测：整合后的大厅切图、file:// 单文件、8 个地图入口 1440×900 排版、与运输船同机对照的完整 16 组 TDM 统计。这些属于整合阶段。

## 本地预览

```
python -m http.server 8765
```

浏览器打开 `http://127.0.0.1:8765/shoot-house-preview.html?view=overhead`。可选 `office` / `junkyard` / `containers` / `underpass` / `alpha`。


## Integration independent AI and repair audit (2026-12-31)
Root reran dedicated physical verification after repair: all 64 spawn LOS pairs blocked, mid lane retained; north/south stairs fully reached internal 2F and returned; hut entry/exit passed. Separate Grok experiments confirmed x thirds center concentration (3v3 90.3%, 4v4 89.0%, 6v6 94.8%, 8v8 90.5%) in the **pre-repair** map is driven by the shared combat chase loop, although both side routes and the office are physically/pathfinding reachable. Map metadata variants moved center share by only ~1 point. No change to shared AI or fake routes was made.

## Visual-vs-collision occlusion repair (2026-12-31)

Baseline `5d29d7b`. Each junkyard `wreck` kept the original yawed body solid to `y=1.28`, while the visible cabin reached `y=1.39`. Horizontal rays at `y=1.35` were clear. Each car now also has a matching oriented cabin solid `1.7 × 0.42 × len*0.42`, top `1.39`, same yaw. Nearby navigation and the original body remain.

Exception: helicopter rotor blades at `y=3.55` stay thin overhead visual decor and are not cover. Regression: `node tools/verify-four-map-occlusion.mjs`.
