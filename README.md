<div align="center">

# DECKFIRE · 运输船 · 甲板交锋

**浏览器里的硬核第一人称战术射击游戏**\
9 张经典竞技地图 · 9 大对局模式（含爆头模式 / 单点爆破 / 局域网好友房）· 8 把可把玩近战 · 枪械涂装与音效 · 准星工坊 · 单文件离线可玩

[Play Online](https://llqh111.github.io/freighter-deck-arena/) [Three.js](https://threejs.org/)  [Offline ZIP](https://github.com/llqh111/freighter-deck-arena/releases/download/v1.1.0/DECKFIRE-v1.1.0-offline.zip) [LAN 1v1](./duel-server.mjs)

**[立即在线开玩 ↗](https://llqh111.github.io/freighter-deck-arena/)**

</div>

---

**DECKFIRE（运输船 · 甲板交锋）** 是一款基于 **Three.js + 原生 ES Modules** 构建的浏览器第一人称射击游戏。项目无前端框架依赖、开发期零构建，既可通过 [GitHub Pages](https://llqh111.github.io/freighter-deck-arena/) 或本地 Node 服务即开即玩，也支持一键打包为单文件离线版 [transport-ship.html](./transport-ship.html)。

游戏围绕「**手感诚实、快节奏短交火、武器可把玩**」三条原则打造：支持半像素精调的静态准星，融合 CS / CF / VALORANT 风格的枪械反馈、涂装声效与近战检视系统。

---

## 地图一览

支持**白天 / 黄昏**光照切换与三档画质（流畅 / 均衡 / 极致），不同材质地面配备独立脚步声反馈：

| 地图 | 英文代号 | 定位与结构特色 | 适用模式 |
| --- | --- | --- | --- |
| **运输船** | Transport Ship | 经典货轮三线甲板，涵盖中央货柜区、高台架点与舷侧管道 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **新金字塔** | New Pyramid | CF 风格纯石质神殿对称竞技场：封闭三门墓室、中路对狙石缝、双向地面侧道与跳箱身法高台 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **巷战** | Street Combat | 老城街区快节奏团竞：2×2 灰泥民宅围合 1 道木门短巷、2 道桥下中路与 3 道开阔长巷，东西中桥快速换线；门扇、门框与墙角柱全实体碰撞 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **雷霆山庄** | Thunder Villa | 双院双层庄园立体对抗：南北砂土院场与越野车掩体、东西二层主楼木楼梯与对射窗、中央长跨屋顶斜板与下层通道；门墩、窗框与窗台全实体碰撞 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **椰岛之巅** | Coconut Island | 热带海岛经典竞技场：双层中央洋房、八角凉亭、可通行侧房、动态碧海与木栈桥白帆 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **沙漠1-TD** | Desert 1-TD | 经典沙漠三线竞技场：主道边桥高架、八角中央大厅与天井木椽、副道高空遮阳棚与外弧红瓦密道 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **训练场** | Shoot House | 沙漠战术靶场三线竞技：北线集装箱巷、中路办公楼下穿与二层架点、南线废车场与直升机残骸，黄色钢桁架栈桥与四角探照灯塔 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **核弹小镇** | Nuketown | 复古 1950s 内华达测试小镇：绿黄双层住宅、错位车库、中央校车与货车回车岛、复古路标与沙漠平顶山 | TDM / 爆头 / 狙击 / 刀战 / 1v1 / FFA / 武器进阶 / 手枪战 |
| **中转站** | Transfer Yard | 工业港务单点爆破专属图：蓝/红双翼通道直插 A 包点，中路横廊串联回防 | 单点爆破（Breach） |

---

## 对局模式

* **团队竞技（TDM）**：支持 3v3 / 4v4 / 6v6 / 8v8 人机对抗，四档常规 AI 难度（简单 / 普通 / 困难 / 地狱）与隐藏 **魔王（Pro）** 难度（地狱取胜或在配置面板连点「地狱」5 次解锁），目标击杀 30 / 50 / 100 可选。
* **爆头模式（Headshot）**：支持 3v3 / 4v4 / 6v6 / 8v8，仅命中头部造成伤害（保留主武器、沙漠之鹰与近战切刀，禁用手雷），目标击杀 20 / 30 / 50 可选。
* **个人竞技（FFA）** 支持 6、8、10 人自由对抗，可选 10、15、20 分目标。
* **武器进阶（Gun Game）** 支持 6、8、10 人对抗，通过六个阶段争夺第一。
* **手枪战（Pistol）** 支持 3v3、4v4、6v6，目标击杀可选 20、30、50。
* **狙击对决（Sniper）**：沿用团队竞技的人数规模、AI 难度与地图，但全场真人和电脑主武器统一锁定为 **AWM**（副武器沙漠之鹰、近战与手雷照常随身），装备完全对等；目标击杀 20 / 30 / 50 可选。
* **单点爆破（Breach）**：专属「中转站」地图的单命回合制对抗（3v3 / 5v5，先赢 4 局或 6 局获胜，半场攻防互换）；内置战术烟雾弹（3v3 每队 1 颗 / 5v5 每队 2 颗）、2.5s 安放装置、4.2s 拆除装置、28s 引爆倒计时与 65s 单回合时限。
* **3v3 刀战（Knife）**：纯近战快节奏甲板对决，目标击杀 15 / 25 / 30。
* **单挑 1v1（Duel）**：支持人机单挑（跟随玩家 / 每局随机 / 指定主武器，目标 10 击杀），或通过内置 Node WebSocket 服务端开启**局域网好友房**（服务端 60Hz 权威模拟）。

---

## 核心特性

* **诚实的弹道、碰撞与 AI 对抗**：`gunplay.js` 实时计算静止精度、移动惩罚、蹲姿/开镜收益、连发扩散（bloom）与后坐恢复；配备空间衰减与左右声像的枪声/脚步声、曳光弹、抛壳、弹孔血迹、受击方位指示与连杀徽章。巷战与雷霆山庄的门扇、窗框、石柱与墙角严格视觉-碰撞一致，AI 支持胸/头双点掩体视线与高度自适应瞄准，魔王难度具备更敏锐的跟枪与连射压枪能力。
* **8 把独立手感近战 & 涂装检视**：涵盖制式军刀、尼泊尔军刀、马来剑、**蝴蝶刀**（4 款涂装：冷钢 / 自由之手 / 伽玛多普勒·绿宝石 / 渐变大理石，支持「新版 · 掌旋 / 旧版 · 经典」双动作风格、手部动画与视频提取切刀/检视音效，`F`/`R` 无限转刀）、**爪刀 Karambit**（GLB 模型 + 四元数骨骼动作，5 款涂装含伽马多普勒，支持「原版 · 翻面 / 新版 · 指环亮刃」双动作风格与专属音效，`Y`/`F` 翻面循环 & `R` 反向双转）、**M9 · 舰卫**（GLB 模型、4 款精修涂装，支持「新版 · 翻腕亮刃 / 原版 · 掌旋」双动作风格与专属音效，`F` / `Y` 双面检视，`R` 连按续转）、**紫金苦无**（3 款涂装，交叠持刀 + `F` / `Y` 掌前连转检视，`R` 连按续转）与 **黑波之刃**（双刃链锤模型、交叉旋转检视与甩链攻击）。
* **枪械 GLB 模型与涂装音效系统**：全系枪械配备独立涂装与风格化音效包（如 RGX 11z Pro、盖亚的复仇、夜曲、2024 全球冠军赛、离子武器、掠夺印象、弃王遗恨、异星霸主、奇点等）；**沙漠之鹰**支持 `F` / `Y` 检视动画与专属音效。
* **准星工坊（Crosshair Studio）** 支持 0.5 像素步进、细十字和空心十字预设。可以组合内线、外线、圆环、中心点与描边，实时预览并自动保存在本机。支持导入无畏契约主准星的常用静态参数，半像素和圆环配置使用工坊专用 `DF1:` 代码分享。
* **生涯与再战** 在本机记录战绩、军衔、勋章和每日挑战。支持宿敌、复仇和原班再战。
* **全动作自定义按键 & 多端适配**：支持自定义键盘与鼠标侧键（侧键 4/5）绑定并本地持久化；触屏设备访问时自动启用虚拟摇杆与战术按键。

---

## 快速开始

### 1. 在线直玩（零安装）

直接在浏览器打开 GitHub Pages 部署版：

```text
https://llqh111.github.io/freighter-deck-arena/
```

### 2. 本地运行（含局域网 1v1 好友房）

需要 [Node.js](https://nodejs.org/)（用于静态文件服务与 WebSocket 联机服务）：

```bash
git clone https://github.com/llqh111/freighter-deck-arena.git
cd freighter-deck-arena
npm install          # 仅安装 ws（好友房联机）与 esbuild（离线打包）
npm start            # 启动服务 → http://localhost:8787（支持 PORT 环境变量）
```

在浏览器打开 `http://localhost:8787` 即可开打。

### 3. 局域网 1v1 好友房

1. 房主运行 `npm start`（可通过 `PORT=8787` 自定义端口）。
2. 同局域网内的对手访问 `http://<房主内网IP>:8787`（服务端提供 `GET /duel-server.json` 返回可用局域网 IP 列表）。
3. 双方进入「单挑 1v1」或点击「联机好友房」即可创建/加入房间对战。

### 4. 单文件离线版

[下载 v1.1.0 离线 ZIP](https://github.com/llqh111/freighter-deck-arena/releases/download/v1.1.0/DECKFIRE-v1.1.0-offline.zip)，解压后**双击 `transport-ship.html` 即可离线游玩**。文件已内联 JS/CSS、天空盒、音频与 GLB 模型；`file://` 协议下自动隐藏联机入口。修改源码后重新构建：

```bash
npm run build:offline
# 若环境中全局安装了 esbuild，也可用 ESBUILD_PATH 指定路径
```

### 5. 自动化校验工具

仓库内置无头验证脚本，便于在调整武器数值、对局规则或地图碰撞后快速回归测试：

```bash
npm run verify                       # 一键运行模式体检 + 爆破规则校验 + 武器 TTK 体检 + PRD 回归测试
node tools/ttk.mjs                   # 单独输出枪械/近战 TTK、爆头伤害与距离衰减
node tools/verify-maps.mjs           # 地图接口与无头模拟校验
node tools/verify-alley.mjs          # 巷战地图专项校验
node tools/verify-thunder-villa.mjs  # 雷霆山庄地图专项校验
node tools/verify-karambit.mjs       # 爪刀双动作与多帧率时序校验
node tools/verify-m9.mjs             # M9 双动作与多帧率时序校验
node tools/render-three-views.mjs    # 生成新金字塔三视图 SVG
```

---

## 操作指南

所有核心操作均可在「设置 → 自定义按键」中重新绑定（支持鼠标侧键），以下为默认键位：

| 类别 | 动作 | 默认按键 |
| --- | --- | --- |
| **移动** | 前后左右 / 静步 | `W` `A` `S` `D` / `Left Shift` |
| **身法** | 下蹲 / 跳跃 / 空中转向 | `C` / `Space` / `A`/`D` + 同向移动鼠标 |
| **战斗** | 开火（近战轻击） / 瞄准（近战重击） | 鼠标左键 / 鼠标右键 |
| **装备** | 切换武器槽（主/副/近战/手雷） / 快切上把 / 换弹 | `1`–`4` / `Q` / `R` |
| **滚轮** | 快捷切枪（上滑切刀/再上滑检视；下滑主枪→手枪→道具；手枪/道具上滑1次主枪、2次切刀）或顺序循环 | 鼠标滚轮 |
| **把玩** | 武器检视（含沙鹰与近战） / 蝴蝶刀 · 爪刀 · M9 · 苦无 · 黑波之刃连转 | `F`（或 `Y`） / `R` 连按 |
| **爆破** | 安包 / 拆包 / 拾取装置 / 切换观战 | `E` |
| **界面** | 战局中换装 / 查看战绩表 / 暂停菜单 | `B` / `Tab` / `Esc` |

---

## 武器库与数值一览

> 以下数据由 `node tools/ttk.mjs` 直接从 [arsenal.js](./arsenal.js) 按运行时同一套护甲与衰减公式实时计算（满血 `100 HP` + 满甲 `100 Armor`，护甲按 `1 - 穿甲系数` 吸收伤害）。

### 主武器与副武器（满甲躯干命中）

| 武器 | 弹匣 / 备弹 | 5m TTK | 20m TTK | 30m TTK | 满甲爆头 | 射速间隔 | 可选涂装（含原厂） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **AK-47** | 30 / 90 | 4 枪 / 0.32s | 4 枪 / 0.32s | 4 枪 / 0.32s | **1 枪 (128.0)** | 0.11s | RGX 11z Pro · 赛博 / 盖亚的复仇 / 极昼 · 棱镜 / 经典原厂 |
| **M4A1** | 30 / 90 | 4 枪 / 0.30s | 4 枪 / 0.30s | 4 枪 / 0.30s | 2 枪 (91.8) | 0.10s | 夜曲 · 幽冥 / 2024 全球冠军赛 / 夜巡 · 鬼面 / 经典原厂 |
| **AWM** | 5 / 20 | **1 枪 / 0.00s** | 1 枪 / 0.00s | 1 枪 / 0.00s | **1 枪 (245.4)** | 1.43s | 离子武器 · 蓝曜 / 掠夺印象 · 暗影 / 弃王遗恨 · 鎏金 / 经典原厂 |
| **MP5** | 35 / 140 | 5 枪 / 0.29s | 6 枪 / 0.36s | 7 枪 / 0.43s | 2 枪 (81.6) | 0.07s | 异星霸主 · 超限 / 泡泡糖死亡之愿 / 经典原厂 |
| **沙漠之鹰** | 7 / 35 | 3 枪 / 0.46s | 3 枪 / 0.46s | 3 枪 / 0.46s | **1 枪 (164.2)** | 0.23s | 奇点 · 虚空 / 离子武器 · 蓝曜 / 经典原厂 |

* **步枪分工**：AK-47 与 M4A1 躯干 TTK 仅差 20ms，核心差异在「满甲能否一枪爆头」与控枪稳定性（无甲状态下 M4A1 仍可一枪爆头 122.4）。
* **距离衰减**：AK-47、M4A1 与 AWM 全图无衰减；MP5 在 16–30m 线性衰减至 76%（16m 为 5 枪，34m 为 7 枪）。

### 近战武器（正面满甲）

| 武器 | 风格与涂装 | 轻击（满甲） | 重击（满甲） | 轻 / 重 CD | 轻 / 重距离 | 拔刀 |
| --- | --- | --- | --- | --- | --- | --- |
| **军刀** | 经典均衡 · 轻快切刀 | 45.4（3 刀） | **100.8（1 刀死）** | 0.37s / 0.86s | 2.05 / 2.10 | 0.10s |
| **尼泊尔军刀** | 反曲弯刀 · 甩刀高伤 | 61.2（2 刀） | **121.5（1 刀死）** | 0.43s / 0.90s | 2.20 / 2.26 | 0.11s |
| **马来剑** | 波浪短剑 · 极速轻击超远刺 | 45.8（3 刀） | **103.8（1 刀死）** | 0.29s / 0.80s | 2.35 / 2.38 | 0.10s |
| **蝴蝶刀** | 冷钢 / 自由之手 / 伽玛多普勒·绿宝石 / 渐变大理石 · 掌旋/经典双动作 | 50.7（2 刀） | **101.5（1 刀死）** | 0.38s / 0.82s | 2.10 / 2.14 | 0.20s |
| **爪刀 (Karambit)** | 原厂 / 渐变之色 / 深海流蓝 / 霓虹粉紫 / 伽马多普勒 · 翻面/指环亮刃双动作 | 50.5（2 刀） | **101.8（1 刀死）** | 0.39s / 0.86s | 2.08 / 2.12 | 0.16s |
| **M9 · 舰卫** | 原厂 Fade / 蓝·深海 / 绿·翡翠 / 红·绯晶 · 翻腕亮刃/掌旋双动作 | 51.0（2 刀） | **103.7（1 刀死）** | 0.39s / 0.86s | 2.08 / 2.16 | 0.20s |
| **紫金苦无 (Kunai)** | 紫金·尊享 / 青莲·翡翠 / 绯红·赤晶 · 掌前穿指转 | 50.5（2 刀） | **104.4（1 刀死）** | 0.35s / 0.80s | 2.04 / 2.12 | 0.12s |
| **黑波之刃 (Blackwave)** | 银月双刃 · 交叉旋刃、链锤甩击 | 50.5（2 刀） | **104.4（1 刀死）** | 0.35s / 0.80s | 2.04 / 2.12 | 0.12s |

> 所有近战武器均具备 **背刺 ×1.8** 与 **爆头 ×1.3** 倍率。

---

## 项目结构

```text
freighter-deck-arena/
├── index.html / ui.css                     # 单页入口、大厅菜单、HUD、爆破状态条与弹窗样式
├── main.js                                 # 应用装配、输入调度、HUD 同步与准星绘制
├── maps.js                                 # 地图注册表与切换入口
├── world.js                                # 运输船甲板几何、货柜/管道/高台、天空与海面着色器
├── pyramid-world.js                        # 新金字塔石质神殿地图
├── alley-world.js                          # 巷战三道与中桥地图
├── thunder-villa-world.js                  # 雷霆山庄双院双层立体地图
├── coconut-world.js                        # 椰岛之巅热带海岛团竞地图
├── desert-td-world.js                      # 沙漠1-TD 经典沙漠团竞地图
├── shoot-house-world.js                    # 训练场沙漠靶场三线团竞地图
├── nuketown-world.js                       # 核弹小镇 1950s 复古团竞地图
├── breach-world.js                         # 中转站单点爆破地图
├── breach-round.js / breach-smoke.js       # 爆破回合状态机、安拆包逻辑与战术烟雾
├── match.js / match-rules.js               # 对局状态机、命中/护甲结算、AI 战术与模式规则
├── career.js / rivals.js / v12-flow.js     # 生涯/勋章/每日挑战、宿敌复仇系统与加载/帧率流程
├── gunplay.js                              # 弹道扩散锥与连发后坐/恢复模型
├── arsenal.js                              # 武器数值表、距离衰减、装备槽位与 AI 难度参数
├── lobby.js                                # 武器 SVG、选装/涂装面板、设置与战绩表模板
├── keybinds.js                             # 自定义按键绑定与持久化存储
├── crosshair.js                            # 准星渲染、工坊面板和代码导入导出
├── viewmodel.js                            # 第一人称持枪/切枪/后坐/开镜与手部装配
├── gun-models.js / gun-motion.js           # 枪械 GLB 加载与第一人称动作曲线
├── rifle-finishes.js / rifle-finish-audio.js # 枪械程序化涂装纹理与专属音效路由
├── armory-models.js                        # 基础武器程序化 3D 模型
├── classic-blades*.js                      # 经典近战（军刀/尼泊尔/马来剑）动作与音效
├── butterfly-*.js                          # 蝴蝶刀建模、4 款涂装、手部动画与双动作曲线
├── karambit-*.js                           # 爪刀 GLB 加载、涂装着色器与四元数动作曲线
├── bayonet-*.js / m9-finish.js             # M9 刺刀 GLB 加载、Doppler 涂装、动作与音效
├── kunai-*.js                              # 紫金苦无建模、涂装、穿指旋转动作与音效
├── blackwave-*.js                           # 黑波之刃双刃链锤模型与旋转/甩链动作
├── deck-audio.js / deck-effects.js         # 空间音频引擎、弹孔/血迹/枪口焰/曳光弹/抛壳粒子
├── server.mjs                              # 静态文件服务器与 WebSocket 升级入口
├── duel-server.mjs / client.js / room.js   # 1v1 好友房服务端权威模拟与客户端同步
├── assets/                                 # GLB 模型、枪声/涂装音效、蝴蝶刀 Foley、脚步声与许可声明
├── tools/                                  # 离线打包、TTK 体检、模式/爆破/地图无头校验与三视图脚本
└── transport-ship.html                     # 预构建的单文件离线版
```

---

## 致谢与许可

* **3D 引擎**：[Three.js](https://threejs.org/)（MIT License，见 [THREE-LICENSE.txt](./THREE-LICENSE.txt)）
* **全景天空**：Kloofendal 48d Partly Cloudy，来自 [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy)（CC0）
* **蝴蝶刀音效采样**：[Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit)（CC0 1.0，见 [assets/butterfly/NOTICE.txt](./assets/butterfly/NOTICE.txt)）
* **枪械与机械开关音效**：The Free Firearm Sound Library & Equipment Clicks II，来自 OpenGameArt（CC0 1.0，见 [assets/guns/sfx/NOTICE.txt](./assets/guns/sfx/NOTICE.txt)）
* **脚步声音效**：Metal Footsteps on Concrete & Fantozzi's Footsteps，来自 OpenGameArt（CC0 1.0，见 [assets/footsteps/NOTICE.txt](./assets/footsteps/NOTICE.txt)）
* **近战录屏动作音效**：苦无、黑波之刃及爪刀/M9/蝴蝶刀新版动作音效均从用户提供的游戏录屏中截取并调整电平，见 [assets/video-melee-notice.txt](./assets/video-melee-notice.txt)、[assets/kunai](./assets/kunai) 与 [assets/blackwave](./assets/blackwave)
* **爪刀模型**：[LOW POLY KARAMBİT BIÇAĞI](https://sketchfab.com/3d-models/low-poly-karambit-bicagi-9f48d6ee01584347ad54df3526170bd9) by OldTÜRK34（CC-BY 4.0，见 [assets/karambit/NOTICE.txt](./assets/karambit/NOTICE.txt)）
* **玩法与美术参考**：经典团队竞技与爆破地图设计、CS / CF / VALORANT 战斗反馈；参考原作 [transport-ship](https://claude-opus-5-5-cf-transport-ship.pages.dev/)
