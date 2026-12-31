import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// CF PC 沙漠1-TD（2017 重制前）项目参数卡
// 方向约定（对齐 overview-2011-alternate.jpg）：
//   -Z = 潜伏者 (BL, team 1)   |  +Z = 保卫者 (GR, team 0)
//   -X = A长廊 / 主道 + 边桥    |   0 = 中房 / 中央大厅（八角建筑+天井）
//   +X = B长廊 / 副道 + 密道（外弧红瓦侧道）
// 所有尺度按 DECKFIRE 角色胶囊体（r=0.32m, h=1.74m, STEP=0.22m, run=5.75m/s）
// 与参考俯视图相对比例校准，不宣称原版 1:1 米制测量。
// ============================================================================
export const DESERT_TD_PARAMS = {
  bounds: {minX: -17.5, maxX: 17.5, minZ: -26.0, maxZ: 26.0},
  groundY: 0.0,
  upperBot: 2.30,
  upperTop: 2.52,
  roofBot: 5.56,
  roofTop: 5.86,
  stairSteps: 14,
  stairRise: 0.18,
  stairRun: 0.36, // 14 * 0.36 = 5.04m, 14 * 0.18 = 2.52m
  // 主道 / 边桥
  bridgeOuterX: -17.5,
  bridgeInnerX: -15.1, // 边桥宽 2.4m
  bridgeHalfZ: 8.2,    // 边桥平台 z ∈ [-8.2, +8.2]
  mainInnerX: -9.4,    // 主道地面 x ∈ [-15.1, -9.4] (5.7m)
  // 八角中房（中央大厅 + 外环廊）
  midMinX: -7.2,
  midMaxX: 4.4,        // 宽 11.6m，中心 x = -1.4
  midHalfZ: 10.6,      // 长 21.2m，z ∈ [-10.6, +10.6]
  hallMinX: -4.6,
  hallMaxX: 1.8,       // 内堂宽 6.4m
  hallHalfZ: 4.6,      // 内堂长 9.2m
  // 副道 / B长廊 & 密道 / 侧道
  subMinX: 4.4,
  subMaxX: 11.2,       // 副道 x ∈ [+4.4, +11.2]
  secretInnerX: 11.2,
  secretOuterX: 17.0,  // 密道 x ∈ [+11.2, +17.0]
  secretHalfZ: 10.2,
  // 出生遮蔽建筑（家里前楼）
  spawnShieldNearZ: 18.4,
  spawnShieldFarZ: 21.6,
};

function randomSource(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

function sheet(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d');
}

function canvasMap(ctx, textures, repeatX = 1, repeatY = 1) {
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  if (textures) textures.push(tex);
  return tex;
}

function grain(c, w, h, seed, count, darkAlpha = 0.10, lightAlpha = 0.11) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.47
      ? `rgba(72,50,28,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(255,244,222,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.9 + r() * 2.4, 0.9 + r() * 2.4);
  }
}

// 原创程序化沙漠暖砂 / 石灰灰泥墙体贴图（带石砌接缝、风化色斑与可选沙漠几何饰带）
function desertPlasterSkin(seed, opts, textures) {
  const {base = '#d9c49d', frieze = false, lime = false} = opts;
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);

  // 柔和风化砂灰斑块
  for (let i = 0; i < 64; i++) {
    const px = r() * w, py = r() * h, rad = 32 + r() * 96;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    const warm = r() > 0.48;
    g.addColorStop(0, lime
      ? (warm ? 'rgba(182,166,140,.13)' : 'rgba(255,250,240,.15)')
      : (warm ? 'rgba(148,108,64,.14)' : 'rgba(252,238,210,.15)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // 水平灰泥抹层与底部风沙砌砖暴露
  const rows = 8, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const alpha = lime ? 0.065 : 0.105;
    c.fillStyle = `rgba(94,70,42,${alpha})`;
    c.fillRect(0, y, w, 2);
    c.fillStyle = `rgba(255,248,232,${alpha * 0.85})`;
    c.fillRect(0, y + 2, w, 1.5);
    if (row >= 6) {
      for (let bx = (row % 2) * 20; bx < w; bx += 40) {
        c.fillStyle = r() > 0.5 ? 'rgba(146,102,62,.13)' : 'rgba(118,86,54,.09)';
        c.fillRect(bx + 2, y + 5, 35, rowH - 10);
      }
    }
  }

  // 细微纵向水渍与裂纹
  for (let i = 0; i < 20; i++) {
    c.fillStyle = `rgba(88,66,40,${(0.03 + r() * 0.045).toFixed(3)})`;
    c.fillRect(r() * w, r() * (h * 0.35), 2 + r() * 7, 45 + r() * 130);
  }
  c.strokeStyle = 'rgba(78,58,36,.17)';
  c.lineWidth = 1.1;
  for (let k = 0; k < 5; k++) {
    let cx = r() * w, cy = 48 + r() * (h - 96);
    c.beginPath();
    c.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (r() - 0.5) * 22;
      cy += 10 + r() * 20;
      c.lineTo(cx, cy);
    }
    c.stroke();
  }

  // 上下明暗渐变（底部墙根风沙压暗）
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(68,50,30,.12)');
  grad.addColorStop(0.14, 'rgba(255,246,226,.06)');
  grad.addColorStop(0.76, 'rgba(98,74,46,.04)');
  grad.addColorStop(0.90, 'rgba(94,68,40,.19)');
  grad.addColorStop(1, 'rgba(72,52,32,.34)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  if (frieze) {
    c.fillStyle = '#5c4632';
    c.fillRect(0, 14, w, 4);
    c.fillRect(0, 44, w, 4);
    c.fillStyle = '#9a5438';
    c.fillRect(0, 18, w, 26);
    for (let x = 0; x < w; x += 32) {
      c.fillStyle = '#e4cf9f';
      c.beginPath();
      c.moveTo(x + 16, 20);
      c.lineTo(x + 26, 31);
      c.lineTo(x + 16, 42);
      c.lineTo(x + 6, 31);
      c.closePath();
      c.fill();
      c.fillStyle = '#6c3824';
      c.fillRect(x + 13, 28, 6, 6);
    }
  }

  grain(c, w, h, seed + 37, 4800, 0.09, 0.11);
  return canvasMap(c, textures);
}

// 原创沙漠条石砌面（用于中房底座、边桥、中桥、台阶与石护栏）
function ashlarStoneSkin(seed, baseHex, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);

  const rows = 10, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const cols = 5, colW = w / cols, off = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + off;
      const sh = Math.floor((r() - 0.5) * 24);
      c.fillStyle = `rgb(${194 + sh},${181 + sh},${156 + Math.floor(sh * 0.85)})`;
      c.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      c.fillStyle = 'rgba(255,248,232,.22)';
      c.fillRect(x + 2, y + 2, colW - 4, 2.5);
      c.fillStyle = 'rgba(72,58,40,.42)';
      c.fillRect(x, y, colW, 2.2);
      c.fillRect(x, y, 2.2, rowH);
    }
  }
  const wear = c.createLinearGradient(0, 0, 0, h);
  wear.addColorStop(0, 'rgba(255,248,232,.08)');
  wear.addColorStop(0.75, 'rgba(90,72,48,.04)');
  wear.addColorStop(1, 'rgba(72,56,36,.24)');
  c.fillStyle = wear;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, seed + 73, 4000);
  return canvasMap(c, textures);
}

// 标志性红褐色沙漠陶瓦屋顶贴图（风化晒白暖陶砖色，复刻 overview-2011.jpg / images.jpg 外弧密道红瓦屋面）
function terracottaRoofSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#9f6a52';
  c.fillRect(0, 0, w, h);

  // 纵向波浪筒瓦棱槽 + 橫向叠瓦缝（低饱和风沙晒白质感）
  const cols = 8, colW = w / cols;
  for (let col = 0; col < cols; col++) {
    const x = col * colW;
    const g = c.createLinearGradient(x, 0, x + colW, 0);
    g.addColorStop(0, '#6e4736');
    g.addColorStop(0.28, '#aa7157');
    g.addColorStop(0.55, '#bd8669');
    g.addColorStop(0.84, '#925d47');
    g.addColorStop(1, '#5e3b2c');
    c.fillStyle = g;
    c.fillRect(x, 0, colW, h);
  }
  const rows = 10, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    c.fillStyle = 'rgba(46,28,18,.38)';
    c.fillRect(0, y, w, 2.4);
    c.fillStyle = 'rgba(238,210,180,.18)';
    c.fillRect(0, y + 2.4, w, 1.5);
    for (let col = 0; col < cols; col++) {
      if (r() > 0.55) {
        c.fillStyle = r() > 0.45 ? 'rgba(222,202,170,.22)' : 'rgba(72,46,32,.14)';
        c.fillRect(col * colW + 2, y + 3, colW - 4, rowH - 5);
      }
    }
  }
  grain(c, w, h, seed + 19, 2000, 0.11, 0.10);
  return canvasMap(c, textures);
}

// 暖灰石板平屋顶贴图（风沙灰石质感，复刻家里屋棚与中房八角檐环）
function slateRoofSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#7c776e';
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) {
    for (let x = 0; x < w; x += 32) {
      const sh = Math.floor((r() - 0.5) * 16);
      c.fillStyle = `rgb(${126 + sh},${121 + sh},${112 + sh})`;
      c.fillRect(x + 1, y + 1, 30, 30);
      c.fillStyle = 'rgba(42,38,34,.32)';
      c.fillRect(x, y, 32, 1.6);
      c.fillRect(x, y, 1.6, 32);
    }
  }
  grain(c, w, h, seed + 29, 1500, 0.10, 0.09);
  return canvasMap(c, textures);
}

// 深色风化胡杨木梁 / 窗框贴图
function timberSkin(seed, baseHex, textures) {
  const c = sheet(256, 256), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,236,204,.07)' : 'rgba(24,16,10,.13)';
    c.fillRect(0, y, 256, 22);
    c.fillStyle = 'rgba(26,18,10,.40)';
    c.fillRect(0, y, 256, 2);
  }
  grain(c, 256, 256, seed + 11, 1600, 0.13, 0.08);
  return canvasMap(c, textures);
}

// 经典沙漠木箱贴图（可穿射木质掩体）
function desertCrateSkin(textures) {
  const c = sheet(256, 256), r = randomSource(521);
  for (let k = 0; k < 8; k++) {
    const l = 42 + r() * 9;
    c.fillStyle = `hsl(32, 26%, ${l}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#4e3f2e';
    c.fillRect(k * 32, 0, 2, 256);
    for (let j = 0; j < 60; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(46,32,18,.15)' : 'rgba(238,214,174,.11)';
      c.fillRect(k * 32 + r() * 32, r() * 256, 1.1, 6 + r() * 68);
    }
  }
  c.strokeStyle = '#534332';
  c.lineWidth = 24;
  c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#977f5e';
  c.lineWidth = 14;
  c.strokeRect(8, 8, 240, 240);
  c.beginPath();
  c.moveTo(18, 236);
  c.lineTo(236, 18);
  c.stroke();
  for (const x of [9, 246]) for (const y of [9, 86, 170, 246]) {
    c.fillStyle = '#2d251d';
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  c.fillStyle = 'rgba(44,34,24,.72)';
  c.font = 'bold 14px monospace';
  c.fillText('DESERT-01', 28, 214);
  grain(c, 256, 256, 541, 1400);
  return canvasMap(c, textures);
}

// 1024×1024 沙漠地面贴图：暖砂玄关/出生区 + 标志性灰砖主道铺石 + 副道桥下阴影 + 静态地坪 AO
function desertGroundSkin(solids, bounds, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(883);
  c.fillStyle = '#ceb890';
  c.fillRect(0, 0, w, h);

  // 基础暖砂土斑块与石砖压纹
  for (let i = 0; i < 120; i++) {
    const px = r() * w, py = r() * h, rad = 24 + r() * 105;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.48 ? 'rgba(148,118,78,.14)' : 'rgba(238,220,184,.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const tw = 32, th = 32;
  for (let y = 0; y < h; y += th) {
    for (let x = 0; x < w; x += tw) {
      const sh = Math.floor((r() - 0.5) * 14);
      c.fillStyle = `rgba(${206 + sh},${184 + sh},${146 + Math.floor(sh * 0.8)},0.34)`;
      c.fillRect(x + 1, y + 1, tw - 2, th - 2);
      c.fillStyle = 'rgba(108,86,56,.16)';
      c.fillRect(x, y, tw, 1);
      c.fillRect(x, y, 1, th);
    }
  }

  const dx = bounds.maxX - bounds.minX;
  const dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;

  // 标志性「主道 / A长廊」灰石方砖铺面（复刻 overview-2011.jpg 顶部深灰石街）
  const mainX0 = toX(-15.1), mainZ0 = toZ(-15.6);
  const mainW = 5.7 * sx, mainH = 31.2 * sz;
  c.fillStyle = '#8b877d';
  c.fillRect(mainX0, mainZ0, mainW, mainH);
  const cw = 12, ch = 12;
  for (let y = mainZ0; y < mainZ0 + mainH; y += ch) {
    for (let x = mainX0; x < mainX0 + mainW; x += cw) {
      const sh = Math.floor((r() - 0.5) * 26);
      c.fillStyle = `rgb(${136 + sh},${132 + sh},${122 + sh})`;
      c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      c.fillStyle = 'rgba(54,50,44,.38)';
      c.fillRect(x, y, cw, 1);
      c.fillRect(x, y, 1, ch);
    }
  }
  // 主道边缘石路牙
  c.fillStyle = '#b9ae98';
  c.fillRect(mainX0, mainZ0, 0.35 * sx, mainH);
  c.fillRect(mainX0 + mainW - 0.35 * sx, mainZ0, 0.35 * sx, mainH);

  // 「副道 / B长廊」灰黄石板路 + 三座桥下阴凉压暗带
  c.fillStyle = 'rgba(138,124,102,.32)';
  c.fillRect(toX(4.4), toZ(-15.8), 6.8 * sx, 31.6 * sz);
  // 中桥、1桥、2桥投影暗带
  c.fillStyle = 'rgba(52,44,34,.38)';
  c.fillRect(toX(4.4), toZ(-1.6), 6.8 * sx, 3.2 * sz);
  c.fillRect(toX(6.2), toZ(-5.8), 5.0 * sx, 2.4 * sz);
  c.fillRect(toX(6.2), toZ(3.4), 5.0 * sx, 2.4 * sz);

  // 双方出生区轻微阵营石饰带（保卫者蓝 +Z，潜伏者红 -Z）
  c.fillStyle = 'rgba(46,104,138,.42)';
  c.fillRect(toX(-13.8), toZ(22.1), 13.8 * sx, 0.44 * sz);
  c.fillStyle = 'rgba(154,68,50,.42)';
  c.fillRect(toX(-13.8), toZ(-22.54), 13.8 * sx, 0.44 * sz);

  // 细砂颗粒
  for (let i = 0; i < 12000; i++) {
    c.fillStyle = r() > 0.45 ? 'rgba(240,222,188,.15)' : 'rgba(98,78,52,.11)';
    c.fillRect(r() * w, r() * h, 1 + r() * 9, 1 + r() * 2.2);
  }

  // 地面碰撞体静态环境光遮蔽 (AO)
  for (const b of solids.filter(b => b.bottom <= 0.05 && b.top >= 0.45)) {
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const lx = a * b.w * 0.5, lz = e * b.d * 0.5;
      return [toX(b.x + lx * cos + lz * sin), toZ(b.z + lz * cos - lx * sin)];
    });
    c.shadowColor = 'rgba(48,36,20,.44)';
    c.shadowBlur = 9;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(74,56,34,.22)';
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }
  return canvasMap(c, textures);
}

/**
 * CF PC 沙漠1-TD（2017 重制前）团队竞技地图模块。
 * 包含：两端遮蔽出生基地（家里）、玄关、A长廊（主道）与高架边桥、八角二层中房与中央露天天井、
 * 6 条直登楼梯（主梯×2/横梯×2/副梯×2）、B长廊（副道）与三座过街桥（中桥/1桥/2桥）、
 * 外弧红瓦密道（侧道）及两端密道梯。
 * 共用同一几何数据生成物理碰撞（solids）与 3D 渲染网格；兼容无 DOM 的 headless 校验。
 */
export function buildDesertTdWorld(scene) {
  const headless = !scene;
  const solids = [];
  const vents = [];
  const batches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);

  const P = DESERT_TD_PARAMS;
  const {bounds, upperBot, upperTop, roofBot, roofTop} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  geometries.push(cube);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);
  const axisZ = new T.Vector3(0, 0, 1);

  const sandWallTex = headless ? null : desertPlasterSkin(107, {base: '#d9c49d', frieze: false, lime: false}, textures);
  const friezeWallTex = headless ? null : desertPlasterSkin(211, {base: '#dec9a4', frieze: true, lime: false}, textures);
  const limeWallTex = headless ? null : desertPlasterSkin(317, {base: '#e6dcc8', frieze: false, lime: true}, textures);
  const stoneTex = headless ? null : ashlarStoneSkin(431, '#c4b89f', textures);
  const terraTex = headless ? null : terracottaRoofSkin(547, textures);
  const slateTex = headless ? null : slateRoofSkin(653, textures);
  const timberTex = headless ? null : timberSkin(761, '#5c4632', textures);
  const crateTex = headless ? null : desertCrateSkin(textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'sand';
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${opts.metal || 0}_${opts.rough ?? 0.88}`;
    if (!materials.has(key)) {
      const skinMap = {
        sand: sandWallTex,
        frieze: friezeWallTex,
        lime: limeWallTex,
        stone: stoneTex,
        terra: terraTex,
        slate: slateTex,
        timber: timberTex,
      };
      materials.set(key, new T.MeshStandardMaterial({
        color: col,
        map: opts.noMap ? null : (skinMap[skin] || sandWallTex),
        roughness: opts.rough ?? 0.88,
        metalness: opts.metal ?? 0.04,
      }));
    }
    return materials.get(key);
  }

  function put(x, y, z, w, h, d, color, quat = null, opts = {}) {
    if (headless) return;
    const m = mat(color, opts);
    if (!batches.has(m)) batches.set(m, []);
    unit.position.set(x, y, z);
    unit.scale.set(w, h, d);
    unit.quaternion.identity();
    if (quat) unit.quaternion.copy(quat);
    unit.updateMatrix();
    batches.get(m).push(unit.matrix.clone());
  }

  function solid(x, z, w, d, bottom, top, extra = {}) {
    solids.push({x, z, w, d, bottom, top, ...extra});
  }

  function block(x, z, w, d, bot, top, col, extra = {}, opts = {}) {
    put(x, (bot + top) * 0.5, z, w, top - bot, d, col, null, opts);
    solid(x, z, w, d, bot, top, extra);
  }

  function boxRange(xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    const w = x1 - x0, d = z1 - z0;
    if (w <= 0.001 || d <= 0.001 || top <= bot + 0.001) return;
    block((x0 + x1) * 0.5, (z0 + z1) * 0.5, w, d, bot, top, col, extra, opts);
  }

  function rotBlock(x, z, w, d, bot, top, yaw, col, extra = {}, opts = {}) {
    const q = yaw ? new T.Quaternion().setFromAxisAngle(axisY, yaw) : null;
    put(x, (bot + top) * 0.5, z, w, top - bot, d, col, q, opts);
    solid(x, z, w, d, bot, top, yaw ? {yaw, ...extra} : extra);
  }

  const crateMat = headless ? null : new T.MeshStandardMaterial({map: crateTex, roughness: 0.90, metalness: 0.03});
  if (crateMat) materials.set('__crate__', crateMat);
  const awningMat = headless ? null : new T.MeshStandardMaterial({color: '#b89f72', roughness: 0.96, metalness: 0.02});
  if (awningMat) materials.set('__awning__', awningMat);
  const ironMat = headless ? null : new T.MeshStandardMaterial({color: '#2e3336', roughness: 0.56, metalness: 0.62});
  if (ironMat) materials.set('__iron__', ironMat);

  function crate(x, z, w, d = w, base = 0, h = w, yaw = 0) {
    const q = yaw ? new T.Quaternion().setFromAxisAngle(axisY, yaw) : null;
    put(x, base + h * 0.5, z, w, h, d, crateMat, q);
    solid(x, z, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  // 沿 Z 方向攀升的平滑石阶（14 级 × 0.18m × 0.36m = 2.52m 高 / 5.04m 长）
  function buildStairZ(xMin, xMax, startZ, dirZ) {
    const cx = (xMin + xMax) * 0.5;
    const w = xMax - xMin;
    for (let i = 1; i <= P.stairSteps; i++) {
      const top = +(i * P.stairRise).toFixed(3);
      const cz = startZ + dirZ * ((i - 0.5) * P.stairRun);
      put(cx, top * 0.5, cz, w, top, P.stairRun, i % 2 ? '#d6cbb6' : '#c7baa2', null, {skin: 'stone'});
      solid(cx, cz, w, P.stairRun + 0.02, 0, top, {
        walkSurface: true,
        material: 'stone',
        style: 'ramp',
      });
      // 台阶前沿微石条（略微前探并低于踏面 6mm，避免与踏面共面 Z-fighting）
      put(cx, top - 0.020, cz - dirZ * (P.stairRun * 0.5 + 0.008), w - 0.08, 0.028, 0.036, '#a89980', null, {skin: 'stone'});
    }
  }

  // 带门窗洞与实体门窗框的墙（沿 X，固定 Z）
  function wallAlongX(x0, x1, zCenter, thick, bot, top, openings, col, opts = {skin: 'sand'}, extra = {material: 'stone', style: 'wall'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = x0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(cur, op.a, zCenter - thick * 0.5, zCenter + thick * 0.5, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(op.a, op.b, zCenter - thick * 0.5, zCenter + thick * 0.5, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(op.a, op.b, zCenter - thick * 0.5, zCenter + thick * 0.5, op.head, top, col, extra, opts);
      if (op.frame !== false) {
        const cx = (op.a + op.b) * 0.5, ow = op.b - op.a;
        block(cx, zCenter, ow + 0.14, thick + 0.08, op.head - 0.11, op.head + 0.01, '#8c7258', {material: 'wood', style: 'wall'}, {skin: 'timber'});
        if (op.sill > bot + 0.08) {
          block(cx, zCenter, ow + 0.16, thick + 0.12, op.sill - 0.02, op.sill + 0.06, '#bdb099', {material: 'stone', style: 'wall'}, {skin: 'stone'});
        }
      }
      cur = op.b;
    }
    if (cur < x1 - 0.01) boxRange(cur, x1, zCenter - thick * 0.5, zCenter + thick * 0.5, bot, top, col, extra, opts);
  }

  // 带门窗洞与实体门窗框的墙（沿 Z，固定 X）
  function wallAlongZ(z0, z1, xCenter, thick, bot, top, openings, col, opts = {skin: 'sand'}, extra = {material: 'stone', style: 'wall'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = z0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(xCenter - thick * 0.5, xCenter + thick * 0.5, cur, op.a, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(xCenter - thick * 0.5, xCenter + thick * 0.5, op.a, op.b, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(xCenter - thick * 0.5, xCenter + thick * 0.5, op.a, op.b, op.head, top, col, extra, opts);
      if (op.frame !== false) {
        const cz = (op.a + op.b) * 0.5, ow = op.b - op.a;
        block(xCenter, cz, thick + 0.08, ow + 0.14, op.head - 0.11, op.head + 0.01, '#8c7258', {material: 'wood', style: 'wall'}, {skin: 'timber'});
        if (op.sill > bot + 0.08) {
          block(xCenter, cz, thick + 0.12, ow + 0.16, op.sill - 0.02, op.sill + 0.06, '#bdb099', {material: 'stone', style: 'wall'}, {skin: 'stone'});
        }
      }
      cur = op.b;
    }
    if (cur < z1 - 0.01) boxRange(xCenter - thick * 0.5, xCenter + thick * 0.5, cur, z1, bot, top, col, extra, opts);
  }

  const wallSand = '#e0cca6';
  const wallFrieze = '#e4d2ae';
  const wallLime = '#ece4d4';
  const stoneTrim = '#c2b49b';
  const deckStone = '#cfc3ad';
  const roofTerracotta = '#d6b8a6';
  const roofSlate = '#a6a096';
  const darkTimber = '#8c7258';

  // =========================================================================
  // 1. 外围城墙与斜切外轮廓（严格对齐 overview-2011-alternate.jpg）
  // =========================================================================
  // 西侧全长外墙（x = -17.5 外侧）+ 石檐与垛柱
  boxRange(-18.3, -17.5, -26.8, 26.8, 0, 6.2, wallFrieze, {material: 'stone', style: 'wall'}, {skin: 'frieze'});
  put(-17.9, 6.38, 0, 1.05, 0.34, 53.8, stoneTrim, null, {skin: 'stone'});
  for (let z = -22; z <= 22; z += 5.5) {
    put(-17.44, 3.1, z, 0.16, 6.2, 0.58, stoneTrim, null, {skin: 'stone'});
    solid(-17.44, z, 0.16, 0.58, 0, 6.2, {material: 'stone', style: 'wall'});
  }
  // 南北端头出生后墙（z = ±26.0 外侧）+ 屋顶铁护栏（与西外墙 [-18.3,-17.5] 精准对缝零重叠）
  for (const s of [-1, 1]) {
    boxRange(-17.5, 18.3, s * 26.0, s * 26.8, 0, 6.2, wallSand, {material: 'stone', style: 'wall'}, {skin: 'sand'});
    put(0.5625, 6.38, s * 26.4, 35.875, 0.34, 1.05, stoneTrim, null, {skin: 'stone'});
  }
  // 东侧中段外墙（密道外墙：z ∈ [-10.2, +10.2], x = +17.0..+17.9，与南北角楼块对缝零重叠）
  boxRange(17.0, 17.9, -10.2, 10.2, 0, 6.2, wallFrieze, {material: 'stone', style: 'wall'}, {skin: 'frieze'});
  put(17.45, 6.38, 0, 1.08, 0.34, 20.4, stoneTrim, null, {skin: 'stone'});

  // 东北 / 东南外围弧形收缩封边块 + 标志性斜置红瓦角楼（呼应 overview-2011.jpg & images.jpg）
  for (const s of [-1, 1]) {
    boxRange(13.8, 17.9, s * 10.2, s * 16.0, 0, 5.8, wallSand, {material: 'stone', style: 'building'}, {skin: 'sand'});
    // 阶梯坡面红陶瓦角楼顶（位于 5.8m 以上，纯轮廓屋顶）
    put(15.85, 6.08, s * 13.1, 4.4, 0.52, 5.8, roofTerracotta, null, {skin: 'terra'});
    put(15.85, 6.52, s * 13.1, 2.8, 0.44, 5.2, roofTerracotta, null, {skin: 'terra'});
    put(15.85, 6.86, s * 13.1, 1.2, 0.30, 4.4, '#b86246', null, {skin: 'terra'});

    // 东北/东南收窄外墙体 + 灰泥女儿墙
    boxRange(10.8, 17.9, s * 16.0, s * 19.6, 0, 5.8, wallLime, {material: 'stone', style: 'building'}, {skin: 'lime'});
    put(14.35, 6.00, s * 17.8, 7.2, 0.36, 3.6, stoneTrim, null, {skin: 'stone'});
    boxRange(4.2, 17.9, s * 19.6, s * 26.0, 0, 5.8, wallSand, {material: 'stone', style: 'building'}, {skin: 'sand'});
    put(11.05, 6.00, s * 22.8, 13.8, 0.36, 6.4, stoneTrim, null, {skin: 'stone'});

    // 外斜装饰墙面（视觉斜切，与封边块合一，顶面微降 18mm 杜绝共面闪烁）
    put(12.2, 2.89, s * 16.8, 4.6, 5.78, 0.8, wallLime, new T.Quaternion().setFromAxisAngle(axisY, s * 0.62), {skin: 'lime'});
    solid(12.2, s * 16.8, 4.6, 0.8, 0, 5.8, {yaw: s * 0.62, material: 'stone', style: 'wall'});
    // 高空沙漠帆布遮阳棚（玄关东侧装饰，高 y=4.65m 不影响通行与射界）
    put(9.6, 4.65, s * 15.6, 2.4, 0.08, 3.8, awningMat, new T.Quaternion().setFromAxisAngle(axisZ, -0.14));
  }

  // =========================================================================
  // 2. 双方出生基地（家里）+ L 形前遮蔽楼（阁楼）+ 玄关掩体
  // =========================================================================
  for (const s of [-1, 1]) {
    const teamAccent = s > 0 ? '#2b5e7c' : '#8e3f2f';
    // 家里前遮蔽主楼：x ∈ [-14.0, +0.2], |z| ∈ [18.4, 21.6]
    boxRange(-14.0, 0.2, s * P.spawnShieldNearZ, s * P.spawnShieldFarZ, 0, 5.4, wallFrieze, {material: 'stone', style: 'building'}, {skin: 'frieze'});
    put(-6.9, 5.56, s * 20.0, 14.44, 0.30, 3.44, stoneTrim, null, {skin: 'stone'});
    // 屋顶深灰阁楼顶带（呼应 overview-2011.jpg 家里 L 形深灰顶）
    put(-6.9, 5.80, s * 20.0, 13.4, 0.24, 2.6, roofSlate, null, {skin: 'slate'});
    // 阵营识别色带（位于百叶高窗上方、屋顶棚下方 y = 4.44m，零重叠）
    put(-6.9, 4.44, s * (P.spawnShieldNearZ - 0.04), 5.6, 0.24, 0.08, teamAccent, null, {noMap: true});
    put(-6.9, 4.44, s * (P.spawnShieldFarZ + 0.04), 5.6, 0.24, 0.08, teamAccent, null, {noMap: true});
    // 家里前楼外立面装饰木百叶高窗（位于 3.7m 高处，不穿透实墙）
    for (const wx of [-11.8, -9.2, -4.6, -2.0]) {
      put(wx, 3.75, s * (P.spawnShieldNearZ - 0.04), 0.92, 1.08, 0.08, darkTimber, null, {skin: 'timber'});
      put(wx, 3.75, s * (P.spawnShieldNearZ - 0.07), 0.72, 0.86, 0.04, '#4c3c2e', null, {noMap: true});
    }

    // 家里上空标志性深灰屋顶棚（仅顶部 y=4.6..5.0，遮挡天空俯视并保留净空）
    boxRange(-17.5, 4.2, s * 21.6, s * 26.0, 4.6, 5.0, roofSlate, {material: 'stone', style: 'building'}, {skin: 'slate'});
    // 顶部露木椽横梁（y = 4.52m 紧贴棚底）
    for (let rx = -16.0; rx <= 2.5; rx += 2.6) {
      put(rx, 4.52, s * 23.8, 0.22, 0.16, 4.3, darkTimber, null, {skin: 'timber'});
    }

    // 主道口西侧短挡墙（|z| ∈ [15.2, 16.0], x ∈ [-17.5, -13.6]）+ 入口上空拱门过梁 + 一体石帽
    boxRange(-17.5, -13.6, s * 15.2, s * 16.0, 0, 4.8, wallSand, {material: 'stone', style: 'wall'}, {skin: 'sand'});
    // 主道入口上空拱门过梁（y = 3.55..4.80，纯上方过梁，地面 3.9m 宽完全畅通）
    boxRange(-13.6, -9.4, s * 15.2, s * 16.0, 3.55, 4.80, wallLime, {material: 'stone', style: 'wall'}, {skin: 'lime'});
    put(-13.45, 4.94, s * 15.6, 8.20, 0.26, 0.96, stoneTrim, null, {skin: 'stone'});

    // 玄关中央标志性矮掩体木箱（对应 overview-2011.jpg「玄关」标签位置）
    crate(2.6, s * 15.4, 1.35, 1.35, 0, 1.24);
    crate(7.8, s * 16.8, 1.25, 1.25, 0, 1.22);
  }

  // =========================================================================
  // 3. A长廊 / 主道（西侧地面）+ 边桥 / 桥小道（最西侧高架桥）
  // =========================================================================
  // 边桥承重实体基座（x ∈ [-17.5, -15.1], z ∈ [-8.2, +8.2], y ∈ [0, 2.30]）
  boxRange(P.bridgeOuterX, P.bridgeInnerX, -P.bridgeHalfZ, P.bridgeHalfZ, 0, upperBot, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
  // 边桥基座面向主道的浅浮雕石壁柱（薄贴装饰，与主道留足距离）
  for (let pz = -7.6; pz <= 7.65; pz += 2.55) {
    put(-15.06, 1.15, pz, 0.12, 2.28, 0.42, '#b0a189', null, {skin: 'stone'});
    solid(-15.06, pz, 0.12, 0.42, 0.01, 2.29, {material: 'stone', style: 'wall'});
  }
  // 边桥桥面（walkSurface: true, y = 2.30..2.52）
  boxRange(P.bridgeOuterX, P.bridgeInnerX, -P.bridgeHalfZ, P.bridgeHalfZ, upperBot, upperTop, deckStone, {
    walkSurface: true,
    material: 'stone',
    style: 'bridge',
  }, {skin: 'stone'});
  // 边桥东侧石护栏 + 压顶石帽（留 z ∈ [±2.4, ±4.4] 两处 2.0m 宽速降口）
  for (const [za, zb] of [[-8.0, -4.4], [-2.4, 2.4], [4.4, 8.0]]) {
    boxRange(-15.36, -15.10, za, zb, upperTop, upperTop + 0.80, deckStone, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    boxRange(-15.40, -15.06, za, zb, upperTop + 0.80, upperTop + 0.88, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
  }
  // 边桥中段贴西墙矮木箱（留东侧 1.26m 畅通宽度供直行通过）
  crate(-17.05, 0.0, 0.86, 0.92, upperTop, 1.08);
  // 边桥南北上桥阶梯（z = ±13.24 -> ±8.20）
  buildStairZ(P.bridgeOuterX, P.bridgeInnerX, -P.bridgeHalfZ - P.stairSteps * P.stairRun, 1);
  buildStairZ(P.bridgeOuterX, P.bridgeInnerX, P.bridgeHalfZ + P.stairSteps * P.stairRun, -1);

  // 主道地面标志性木箱掩体（可穿射 wood，左右两侧均保留 ≥2.2m 畅通通道）
  crate(-12.25, 0.0, 1.26, 1.26, 0, 1.24);
  for (const s of [-1, 1]) {
    crate(-14.48, s * 5.8, 1.12, 1.16, 0, 1.22);
    crate(-10.10, s * 12.6, 1.14, 1.14, 0, 1.20);
  }

  // =========================================================================
  // 4. 中房 / 中央大厅（八角二层建筑 + 中央露天「天井」+ 6 条爬升楼梯）
  //    y = 2.52m，底盘 y = 0..2.30m 实体筑基，屋顶 y = 5.56..5.86m 中央开天井
  //    采用非重叠三片十字拆分 + 斜角微沉 10mm，彻底消除中路底板/顶板共面闪烁
  // =========================================================================
  boxRange(-5.0, 2.2, -P.midHalfZ, P.midHalfZ, 0, upperBot, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(P.midMinX, -5.0, -7.2, 7.2, 0, upperBot, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(2.2, P.midMaxX, -7.2, 7.2, 0, upperBot, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'stone'});

  // 中房可行走石质楼板（y = 2.30..2.52, material: 'stone', non-penetrable）
  boxRange(-5.0, 2.2, -P.midHalfZ, P.midHalfZ, upperBot, upperTop, deckStone, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'stone'});
  boxRange(P.midMinX, -5.0, -7.2, 7.2, upperBot, upperTop, deckStone, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'stone'});
  boxRange(2.2, P.midMaxX, -7.2, 7.2, upperBot, upperTop, deckStone, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'stone'});
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx < 0 ? -5.0 : 2.2;
      const cz = sz < 0 ? -7.2 : 7.2;
      const yaw = sx * sz * (Math.PI / 4);
      const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
      put(cx + sx * 0.42, (upperBot - 0.012) * 0.5, cz + sz * 0.42, 3.6, upperBot - 0.012, 2.4, stoneTrim, q, {skin: 'stone'});
      solid(cx + sx * 0.42, cz + sz * 0.42, 3.6, 2.4, 0, upperBot, {yaw, material: 'stone', style: 'building'});
      const flBot = upperBot + 0.006, flTop = upperTop - 0.010;
      put(cx + sx * 0.42, (flBot + flTop) * 0.5, cz + sz * 0.42, 3.6, flTop - flBot, 2.4, deckStone, q, {skin: 'stone'});
      solid(cx + sx * 0.42, cz + sz * 0.42, 3.6, 2.4, upperBot, upperTop, {
        yaw,
        walkSurface: true,
        material: 'stone',
        style: 'bridge',
      });
    }
  }

  // 4b. 中房六条标志性楼梯（主梯×2、横梯×2、副梯×2，均 14 级 0.18m×0.36m，免跳直登）
  for (const s of [-1, 1]) {
    // 主梯×2
    buildStairZ(-9.4, -7.2, s * (5.20 + P.stairSteps * P.stairRun), -s);
    boxRange(-9.4, -7.2, s * 5.20, s * 3.00, 0, upperBot, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'stone'});
    boxRange(-9.4, -7.2, s * 5.20, s * 3.00, upperBot, upperTop, deckStone, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'stone'});
    // 横梯×2
    buildStairZ(-2.6, -0.2, s * (P.midHalfZ + P.stairSteps * P.stairRun), -s);
    // 副梯×2
    buildStairZ(4.4, 6.4, s * (5.20 + P.stairSteps * P.stairRun), -s);
    boxRange(4.4, 6.4, s * 5.20, s * 3.00, 0, upperBot, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'stone'});
    boxRange(4.4, 6.4, s * 5.20, s * 3.00, upperBot, upperTop, deckStone, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'stone'});
  }

  // 4c. 中房外围墙体（y = 2.52..5.56m）与门窗开口
  const midWallT = 0.38;
  // 西外墙（面向主道）：主梯顶口×2 + 居中俯瞰主道大窗口
  wallAlongZ(-7.2, 7.2, P.midMinX + midWallT * 0.5, midWallT, upperTop, roofBot, [
    {a: -5.2, b: -3.0, sill: upperTop, head: upperTop + 2.65},
    {a: -1.1, b: 1.1, sill: upperTop + 0.90, head: upperTop + 2.45},
    {a: 3.0, b: 5.2, sill: upperTop, head: upperTop + 2.65},
  ], wallFrieze, {skin: 'frieze'}, {material: 'stone', style: 'building'});

  // 东外墙（面向副道/中桥/1桥/2桥）
  wallAlongZ(-7.2, 7.2, P.midMaxX - midWallT * 0.5, midWallT, upperTop, roofBot, [
    {a: -5.2, b: -3.0, sill: upperTop, head: upperTop + 2.65},
    {a: -1.6, b: 1.6, sill: upperTop, head: upperTop + 2.65},
    {a: 3.0, b: 5.2, sill: upperTop, head: upperTop + 2.65},
  ], wallFrieze, {skin: 'frieze'}, {material: 'stone', style: 'building'});

  // 南北端外墙（面向玄关与横梯）
  for (const s of [-1, 1]) {
    wallAlongX(-5.0, 2.2, s * (P.midHalfZ - midWallT * 0.5), midWallT, upperTop, roofBot, [
      {a: -2.6, b: -0.2, sill: upperTop, head: upperTop + 2.65},
      {a: 0.4, b: 2.0, sill: upperTop, head: upperTop + 2.65},
    ], wallFrieze, {skin: 'frieze'}, {material: 'stone', style: 'building'});
  }

  // 四角八角斜外墙（视觉高度微收 8mm，杜绝与直墙/屋顶共面闪烁；碰撞体保持原高度）
  for (const sz of [-1, 1]) {
    const qW = new T.Quaternion().setFromAxisAngle(axisY, -sz * (Math.PI / 4));
    put(-6.1, (upperTop + roofBot) * 0.5, sz * 8.9, 3.6, roofBot - upperTop - 0.016, midWallT, wallSand, qW, {skin: 'sand'});
    solid(-6.1, sz * 8.9, 3.6, midWallT, upperTop, roofBot, {yaw: -sz * (Math.PI / 4), material: 'stone', style: 'building'});
    const qE = new T.Quaternion().setFromAxisAngle(axisY, sz * (Math.PI / 4));
    put(3.3, (upperTop + 2.65 + roofBot) * 0.5, sz * 8.9, 3.6, roofBot - (upperTop + 2.65) - 0.016, midWallT, wallSand, qE, {skin: 'sand'});
    solid(3.3, sz * 8.9, 3.6, midWallT, upperTop + 2.65, roofBot, {yaw: sz * (Math.PI / 4), material: 'stone', style: 'building'});
  }

  // 4d. 中央大厅 / 天井内墙（x ∈ [-4.6, +1.8], z ∈ [-4.6, +4.6]）：四向宽拱门（2.6m 宽），转角精准对缝
  wallAlongZ(-P.hallHalfZ - 0.18, P.hallHalfZ + 0.18, P.hallMinX, 0.36, upperTop, roofBot, [
    {a: -1.3, b: 1.3, sill: upperTop, head: upperTop + 2.60},
  ], wallLime, {skin: 'lime'}, {material: 'stone', style: 'building'});
  wallAlongZ(-P.hallHalfZ - 0.18, P.hallHalfZ + 0.18, P.hallMaxX, 0.36, upperTop, roofBot, [
    {a: -1.3, b: 1.3, sill: upperTop, head: upperTop + 2.60},
  ], wallLime, {skin: 'lime'}, {material: 'stone', style: 'building'});
  for (const s of [-1, 1]) {
    wallAlongX(P.hallMinX + 0.18, P.hallMaxX - 0.18, s * P.hallHalfZ, 0.36, upperTop, roofBot, [
      {a: -2.7, b: -0.1, sill: upperTop, head: upperTop + 2.60},
    ], wallLime, {skin: 'lime'}, {material: 'stone', style: 'building'});
  }

  // 中央大厅内战术木箱 + 外环走廊角箱
  crate(-3.1, -2.2, 1.15, 1.15, upperTop, 1.18);
  crate(0.3, 2.2, 1.15, 1.15, upperTop, 1.18);
  crate(-4.0, -7.8, 1.10, 1.10, upperTop, 1.15);
  crate(-4.0, 7.8, 1.10, 1.10, upperTop, 1.15);

  // 4e. 中房屋顶（y = 5.56..5.86m）—— 非重叠分片围合，正中留 4.4m×5.6m 露天八角「天井」！
  boxRange(-5.2, 2.4, -P.midHalfZ, -2.8, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(-5.2, 2.4, 2.8, P.midHalfZ, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(P.midMinX, -3.6, -2.8, 2.8, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(P.midMinX, -5.2, -7.2, -2.8, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(P.midMinX, -5.2, 2.8, 7.2, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(0.8, P.midMaxX, -2.8, 2.8, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(2.4, P.midMaxX, -7.2, -2.8, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  boxRange(2.4, P.midMaxX, 2.8, 7.2, roofBot, roofTop, deckStone, {material: 'stone', style: 'building'}, {skin: 'stone'});
  // 八角屋顶四角斜檐装饰盖板 + 深灰屋顶八角环带（微错 12mm 高度，彻底杜绝与平顶共面闪烁）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx < 0 ? -5.0 : 2.2;
      const cz = sz < 0 ? -7.2 : 7.2;
      put(cx + sx * 0.42, (roofBot + roofTop) * 0.5 - 0.012, cz + sz * 0.42, 3.6, roofTop - roofBot - 0.008, 2.4, deckStone, new T.Quaternion().setFromAxisAngle(axisY, sx * sz * (Math.PI / 4)), {skin: 'stone'});
      // 深灰屋顶八角环斜段（上下均避开直段顶底，消除交叉共面）
      put(cx + sx * 0.15, roofTop + 0.068, cz + sz * 0.15, 3.2, 0.11, 1.35, roofSlate, new T.Quaternion().setFromAxisAngle(axisY, sx * sz * (Math.PI / 4)), {skin: 'slate'});
    }
  }
  // 深灰屋顶环带直段 + 中央「天井」八角石质穹顶圈口（仅在屋顶上方，不影响中央大厅采光口）
  put(-1.4, roofTop + 0.07, -9.6, 6.2, 0.14, 1.4, roofSlate, null, {skin: 'slate'});
  put(-1.4, roofTop + 0.07, 9.6, 6.2, 0.14, 1.4, roofSlate, null, {skin: 'slate'});
  put(-6.2, roofTop + 0.07, 0, 1.4, 0.14, 12.8, roofSlate, null, {skin: 'slate'});
  put(3.4, roofTop + 0.07, 0, 1.4, 0.14, 12.8, roofSlate, null, {skin: 'slate'});
  // 天井四周石压檐（东西段精准截齐至 ±2.79，避免与南北段四角共面重叠）
  put(-1.4, roofTop + 0.20, -2.96, 4.7, 0.36, 0.34, stoneTrim, null, {skin: 'stone'});
  put(-1.4, roofTop + 0.20, 2.96, 4.7, 0.36, 0.34, stoneTrim, null, {skin: 'stone'});
  put(-3.76, roofTop + 0.20, 0, 0.34, 0.36, 5.58, stoneTrim, null, {skin: 'stone'});
  put(0.96, roofTop + 0.20, 0, 0.34, 0.36, 5.58, stoneTrim, null, {skin: 'stone'});
  // 天井四角倒角压檐（上下各微收 14mm，杜绝与直边压檐顶底共面 Z-fighting）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx < 0 ? -3.35 : 0.55;
      const kz = sz < 0 ? -2.45 : 2.45;
      put(kx, roofTop + 0.20, kz, 1.25, 0.33, 0.34, stoneTrim, new T.Quaternion().setFromAxisAngle(axisY, sx * sz * (Math.PI / 4)), {skin: 'stone'});
    }
  }

  // =========================================================================
  // 5. 副道（B长廊）上空三座过街桥：中桥（z=0）+ 1桥（北）+ 2桥（南）
  // =========================================================================
  boxRange(P.subMinX, P.secretInnerX, -1.6, 1.6, upperBot, upperTop, deckStone, {
    walkSurface: true,
    material: 'stone',
    style: 'bridge',
  }, {skin: 'stone'});
  for (const sz of [-1, 1]) {
    boxRange(4.5, 7.1, sz * 1.48 - 0.12, sz * 1.48 + 0.12, upperTop, upperTop + 0.76, deckStone, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    boxRange(4.46, 7.14, sz * 1.48 - 0.15, sz * 1.48 + 0.15, upperTop + 0.76, upperTop + 0.84, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    boxRange(8.5, 11.1, sz * 1.48 - 0.12, sz * 1.48 + 0.12, upperTop, upperTop + 0.76, deckStone, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    boxRange(8.46, 11.14, sz * 1.48 - 0.15, sz * 1.48 + 0.15, upperTop + 0.76, upperTop + 0.84, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
  }

  // 1桥 & 2桥（北/南过街桥）
  for (const s of [-1, 1]) {
    const zNear = s * 3.4;
    const zFar = s * 5.8;
    boxRange(6.4, P.secretInnerX, zNear, zFar, upperBot, upperTop, deckStone, {
      walkSurface: true,
      material: 'stone',
      style: 'bridge',
    }, {skin: 'stone'});
    boxRange(6.5, 11.1, s * 5.68 - 0.12, s * 5.68 + 0.12, upperTop, upperTop + 0.76, deckStone, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    boxRange(6.46, 11.14, s * 5.68 - 0.15, s * 5.68 + 0.15, upperTop + 0.76, upperTop + 0.84, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
  }

  // 副道地面承重石墩与掩体木箱
  for (const s of [-1, 1]) {
    boxRange(10.65, 11.20, s * 1.35, s * 1.85, 0, upperBot, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    crate(8.8, s * 2.5, 1.15, 1.15, 0, 1.18);
    crate(9.4, s * 9.6, 1.20, 1.20, 0, 1.22);
  }

  // =========================================================================
  // 6. 密道 / 侧道（东侧二层弧廊 x ∈ [+11.2, +17.0], z ∈ [-10.2, +10.2], y = 2.52m）
  //    + 南北两端密道下梯 + 标志性红褐陶瓦与浅灰泥交替坡屋顶
  // =========================================================================
  boxRange(P.secretInnerX, P.secretOuterX, -P.secretHalfZ, P.secretHalfZ, 0, upperBot, wallSand, {material: 'stone', style: 'building'}, {skin: 'sand'});
  boxRange(P.secretInnerX, P.secretOuterX, -P.secretHalfZ, P.secretHalfZ, upperBot, upperTop, deckStone, {
    walkSurface: true,
    material: 'stone',
    style: 'bridge',
  }, {skin: 'stone'});

  wallAlongZ(-P.secretHalfZ + 0.38, P.secretHalfZ - 0.38, P.secretInnerX + 0.19, 0.38, upperTop, roofBot, [
    {a: -8.8, b: -6.8, sill: upperTop + 0.96, head: upperTop + 2.36},
    {a: -5.8, b: -3.4, sill: upperTop, head: upperTop + 2.65},
    {a: -1.6, b: 1.6, sill: upperTop, head: upperTop + 2.65},
    {a: 3.4, b: 5.8, sill: upperTop, head: upperTop + 2.65},
    {a: 6.8, b: 8.8, sill: upperTop + 0.96, head: upperTop + 2.36},
  ], wallLime, {skin: 'lime'}, {material: 'stone', style: 'building'});

  for (const s of [-1, 1]) {
    wallAlongX(P.secretInnerX, P.secretOuterX, s * (P.secretHalfZ - 0.19), 0.38, upperTop, roofBot, [
      {a: 11.4, b: 13.8, sill: upperTop, head: upperTop + 2.65},
    ], wallLime, {skin: 'lime'}, {material: 'stone', style: 'building'});
    buildStairZ(11.2, 13.8, s * (P.secretHalfZ + P.stairSteps * P.stairRun), -s);
  }

  crate(15.6, 0.0, 1.20, 1.20, upperTop, 1.22);
  crate(15.5, -7.4, 1.15, 1.15, upperTop, 1.18);
  crate(15.5, 7.4, 1.15, 1.15, upperTop, 1.18);

  // 密道实体屋顶（按原版俯视图分段呈现：北/南段为经典红褐陶瓦坡顶，中段浅石灰平顶配木椽）
  boxRange(P.secretInnerX, P.secretOuterX, -P.secretHalfZ, -2.6, roofBot, roofTop, roofTerracotta, {material: 'stone', style: 'building'}, {skin: 'terra'});
  boxRange(P.secretInnerX, P.secretOuterX, -2.6, 2.6, roofBot, roofTop, wallLime, {material: 'stone', style: 'building'}, {skin: 'lime'});
  boxRange(P.secretInnerX, P.secretOuterX, 2.6, P.secretHalfZ, roofBot, roofTop, roofTerracotta, {material: 'stone', style: 'building'}, {skin: 'terra'});
  // 密道北/南段阶梯红瓦屋脊（y > 5.86m，视觉高度轮廓对齐 images.jpg 红瓦屋面）
  for (const s of [-1, 1]) {
    put(14.1, roofTop + 0.28, s * 6.4, 4.8, 0.44, 7.4, roofTerracotta, null, {skin: 'terra'});
    put(14.1, roofTop + 0.68, s * 6.4, 2.8, 0.40, 7.2, '#c86f52', null, {skin: 'terra'});
    put(14.1, roofTop + 1.00, s * 6.4, 1.0, 0.26, 7.0, '#aa5238', null, {skin: 'terra'});
  }
  // 密道中段石灰屋顶石女儿墙
  put(11.36, roofTop + 0.22, 0, 0.30, 0.40, 5.2, stoneTrim, null, {skin: 'stone'});
  put(16.84, roofTop + 0.22, 0, 0.30, 0.40, 5.2, stoneTrim, null, {skin: 'stone'});

  // =========================================================================
  // 7. 出生点（每队 8 个，支持 3v3/4v4/6v6/8v8，互不重叠，0 直视泄露）
  // =========================================================================
  const team0Spawns = [];
  const team1Spawns = [];
  const spawnGrid = [
    [-12.8, 23.1], [-10.2, 23.1], [-7.6, 23.1], [-5.0, 23.1],
    [-12.8, 24.7], [-10.2, 24.7], [-7.6, 24.7], [-5.0, 24.7],
  ];
  for (const [x, z] of spawnGrid) {
    const targetX = x <= -9.0 ? -15.6 : 2.0;
    const targetZ = 22.8;
    team0Spawns.push({x, z, y: 0, yaw: Math.atan2(x - targetX, z - targetZ)});
    team1Spawns.push({x, z: -z, y: 0, yaw: Math.atan2(x - targetX, targetZ - z)});
  }
  const spawns = [team0Spawns, team1Spawns];

  // 有效可达的分散点位（本图定位于 TDM，保留非重叠合法坐标以兼容共享校验器）
  const ffaSpawns = [
    {x: -12.8, z: 23.1, y: 0, yaw: 1.5, zone: 'S1'},
    {x: -5.0, z: 23.1, y: 0, yaw: -1.5, zone: 'S2'},
    {x: -12.8, z: -23.1, y: 0, yaw: 1.6, zone: 'N1'},
    {x: -5.0, z: -23.1, y: 0, yaw: -1.6, zone: 'N2'},
    {x: -12.2, z: 12.6, y: 0, yaw: 0, zone: 'MSW'},
    {x: -12.2, z: -12.6, y: 0, yaw: Math.PI, zone: 'MNW'},
    {x: 8.2, z: 12.6, y: 0, yaw: 0, zone: 'BSE'},
    {x: 8.2, z: -12.6, y: 0, yaw: Math.PI, zone: 'BNE'},
    {x: -16.0, z: 5.5, y: upperTop, yaw: 0, zone: 'BRS'},
    {x: -16.0, z: -5.5, y: upperTop, yaw: Math.PI, zone: 'BRN'},
    {x: -1.4, z: 0.0, y: upperTop, yaw: 0, zone: 'MID'},
    {x: -1.4, z: 8.2, y: upperTop, yaw: 0, zone: 'MIDS'},
    {x: -1.4, z: -8.2, y: upperTop, yaw: Math.PI, zone: 'MIDN'},
    {x: 13.8, z: 0.0, y: upperTop, yaw: Math.PI / 2, zone: 'SECM'},
    {x: 13.8, z: 7.4, y: upperTop, yaw: 0, zone: 'SECS'},
    {x: 13.8, z: -7.4, y: upperTop, yaw: Math.PI, zone: 'SECN'},
  ];

  // 真实物理密道侧翼穿插通道（vents[0]=潜伏者 team1 北入南出，vents[1]=保卫者 team0 南入北出）
  vents.push({entry: {x: 12.4, z: -15.6, y: 0}, exit: {x: 12.4, z: 15.6, y: 0}});
  vents.push({entry: {x: 12.4, z: 15.6, y: 0}, exit: {x: 12.4, z: -15.6, y: 0}});

  // AI 路网：三主线（主道 -12.6 / 中房 -1.4 / 副道 +8.2）+ 奇数交错高层锚点（确保边桥/中房/中桥/密道均有 AI 活跃）
  const ai = {
    lanes: [-12.6, -1.4, 8.2],
    bridgeY: upperTop,
    rotateSnipers: true,
    spawnZoneZ: [19.4, -19.4],
    snipers: [
      [
        {x: -12.2, y: 0, z: 11.8, yaw: 0},                 // 主道南口对狙位
        {x: -16.0, y: upperTop, z: 5.8, yaw: 0},           // 边桥南段高架狙位
        {x: -6.0, y: upperTop, z: 0.0, yaw: Math.PI / 2},  // 中房西窗俯控主道
        {x: 8.2, y: 0, z: 11.2, yaw: 0},                   // 副道南口架点
        {x: 12.8, y: upperTop, z: 7.6, yaw: Math.PI / 2},  // 密道南窗压制副道
      ],
      [
        {x: -12.2, y: 0, z: -11.8, yaw: Math.PI},          // 主道北口对狙位
        {x: -16.0, y: upperTop, z: -5.8, yaw: Math.PI},    // 边桥北段高架狙位
        {x: -6.0, y: upperTop, z: 0.0, yaw: Math.PI / 2},  // 中房西窗俯控主道
        {x: 8.2, y: 0, z: -11.2, yaw: Math.PI},            // 副道北口架点
        {x: 12.8, y: upperTop, z: -7.6, yaw: Math.PI / 2}, // 密道北窗压制副道
      ],
    ],
    // 11 个奇数交错高层点，避免偶数步长跳过边桥/密道
    upperAnchors: [
      {x: -16.0, y: upperTop, z: 4.8},
      {x: -1.4, y: upperTop, z: 0.0},
      {x: 13.8, y: upperTop, z: 6.4},
      {x: -16.0, y: upperTop, z: -4.8},
      {x: -5.8, y: upperTop, z: 0.0},
      {x: 7.8, y: upperTop, z: 0.0},
      {x: 13.8, y: upperTop, z: 0.0},
      {x: -16.0, y: upperTop, z: 1.8},
      {x: -1.4, y: upperTop, z: -7.4},
      {x: 13.8, y: upperTop, z: -6.4},
      {x: -1.4, y: upperTop, z: 7.4},
    ],
  };

  const capabilities = {
    modes: ['tdm', 'headshot', 'sniper', 'knife', 'pistol', 'duel', 'ffa', 'gunGame'],
    teamSizes: [3, 4, 6, 8],
    defaultTeamSize: 6,
    hasPhysicalFlankVents: true,
    ventKind: 'secret-corridor',
  };

  if (headless) {
    return {id: 'desert-td', bounds, spawns, ffaSpawns, solids, vents, ai, capabilities, params: P};
  }

  // =========================================================================
  // 8. 3D 场景渲染：铺地、阵营路标、沙漠远景建筑与沙丘、暖光补光、天空与风沙尘埃
  // =========================================================================
  const floorW = bounds.maxX - bounds.minX;
  const floorD = bounds.maxZ - bounds.minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorMat = new T.MeshStandardMaterial({map: desertGroundSkin(solids, bounds, textures), roughness: 0.94});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const outerGeo = new T.PlaneGeometry(460, 460);
  const outerMat = new T.MeshStandardMaterial({color: '#c7ae82', roughness: 0.98});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outerGround = new T.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.22;
  scene.add(outerGround);

  // 阵营与关键通道标识牌
  function stencil(words, x, y, z, w, h, rotY = 0, paint = '#464139') {
    const c = sheet(512, 128);
    c.fillStyle = '#312920';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#e7dcc4';
    c.fillRect(6, 6, 500, 116);
    c.fillStyle = paint;
    c.fillRect(10, 10, 492, 108);
    c.fillStyle = '#f5ead2';
    c.font = 'bold 58px "Microsoft YaHei", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, 256, 66, 468);
    const geo = new T.PlaneGeometry(w, h);
    const m = new T.MeshStandardMaterial({map: canvasMap(c, textures), roughness: 0.92});
    geometries.push(geo);
    materials.set(`__sign_${words}_${x}_${z}__`, m);
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    scene.add(mesh);
  }
  stencil('01 / 保卫者', -6.9, 2.55, 21.65, 3.6, 0.80, 0, '#27526b');
  stencil('02 / 潜伏者', -6.9, 2.55, -21.65, 3.6, 0.80, Math.PI, '#823b2f');
  stencil('A 主道 / MAIN', -11.5, 4.18, 15.16, 2.8, 0.56, Math.PI, '#5a4e40');
  stencil('A 主道 / MAIN', -11.5, 4.18, -15.16, 2.8, 0.56, 0, '#5a4e40');
  stencil('中房 / MID', -1.4, 5.20, 10.66, 2.4, 0.52, 0, '#6a4b38');
  stencil('中房 / MID', -1.4, 5.20, -10.66, 2.4, 0.52, Math.PI, '#6a4b38');

  // 远景沙漠土坯城镇天际线、窗带、出挑木椽（vigas）、穹顶塔楼与屋顶设施
  const skyline = [
    [-30, -24, 15, 11.5, 16, wallSand, false],
    [-31, 0, 14, 10.2, 22, wallLime, true],
    [-30, 24, 16, 12.0, 16, wallSand, false],
    [30, -20, 15, 11.0, 18, wallSand, true],
    [31, 2, 14, 12.6, 20, wallLime, false],
    [30, 22, 15, 10.4, 17, wallSand, true],
    [-12, -38, 19, 11.8, 12, wallSand, false],
    [12, -38, 18, 13.4, 13, wallLime, true],
    [-12, 38, 18, 12.2, 12, wallLime, false],
    [12, 38, 19, 11.0, 13, wallSand, true],
    [-42, -38, 6.2, 23.0, 6.2, wallFrieze, true],
    [42, 36, 6.8, 21.5, 6.8, wallFrieze, false],
  ];
  const darkWinMat = new T.MeshStandardMaterial({color: '#2e2b27', roughness: 0.65});
  const timberBeamMat = new T.MeshStandardMaterial({color: '#634832', roughness: 0.90});
  const lanternGlowMat = new T.MeshStandardMaterial({
    color: '#fff4d4', emissive: new T.Color('#ffd078'), emissiveIntensity: 1.5, roughness: 0.3,
  });
  const ironLanternMat = new T.MeshStandardMaterial({color: '#343230', roughness: 0.55, metalness: 0.55});
  const canopyWarmMat = new T.MeshStandardMaterial({color: '#b85c3e', roughness: 0.92});
  const canopySandMat = new T.MeshStandardMaterial({color: '#d8b778', roughness: 0.92});
  materials.set('__darkWin__', darkWinMat);
  materials.set('__timberBeam__', timberBeamMat);
  materials.set('__lanternGlow__', lanternGlowMat);
  materials.set('__ironLantern__', ironLanternMat);
  materials.set('__canopyWarm__', canopyWarmMat);
  materials.set('__canopySand__', canopySandMat);

  const domeGeo = new T.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  geometries.push(domeGeo);
  for (const [bx, bz, bw, bh, bd, col, hasRedRoof] of skyline) {
    put(bx, bh * 0.5 - 0.1, bz, bw, bh, bd, col, null, {skin: 'sand'});
    put(bx, bh + 0.16, bz, bw + 0.45, 0.34, bd + 0.45, stoneTrim, null, {skin: 'stone'});
    // 双层建筑深色窗洞剪影与横向石腰线，消除单调大白块（交叉窗带微差 0.03m 杜绝共面）
    put(bx, bh * 0.76, bz, bw + 0.12, 1.35, bd * 0.58, darkWinMat);
    put(bx, bh * 0.76, bz, bw * 0.58, 1.32, bd + 0.12, darkWinMat);
    put(bx, bh * 0.56, bz, bw + 0.24, 0.22, bd + 0.24, stoneTrim, null, {skin: 'stone'});
    // 传统沙漠出挑木椽（vigas）
    for (let o = -bw * 0.36; o <= bw * 0.36; o += 2.6) {
      put(bx + o, bh - 0.55, bz, 0.20, 0.22, bd + 0.75, timberBeamMat);
    }
    if (hasRedRoof) {
      put(bx, bh + 0.62, bz, bw - 0.6, 0.62, bd - 0.6, roofTerracotta, null, {skin: 'terra'});
    } else if (bh > 18) {
      // 远景宣礼塔/哨楼穹顶与尖刹
      const dome = new T.Mesh(domeGeo, mat(stoneTrim, {skin: 'stone'}));
      dome.position.set(bx, bh + 0.32, bz);
      dome.scale.set(bw * 0.44, bw * 0.44, bd * 0.44);
      scene.add(dome);
      put(bx, bh + bw * 0.44 + 1.2, bz, 0.18, 2.2, 0.18, '#c29c52', null, {noMap: true, metal: 0.6});
    } else {
      // 屋顶水箱与女儿墙角柱
      put(bx + bw * 0.22, bh + 1.1, bz - bd * 0.18, 1.8, 1.5, 1.8, '#8a857c', null, {noMap: true, metal: 0.25});
    }
  }

  // 场内高空装饰：中房天井木椽 + 副道高空沙漠遮阳布棚（y=5.4m 远高于人眼视线）+ 室内外暖光吊灯
  for (let rx = -3.2; rx <= 0.4; rx += 0.90) {
    put(rx, roofBot + 0.08, -2.55, 0.16, 0.18, 0.95, timberBeamMat);
    put(rx, roofBot + 0.08, 2.55, 0.16, 0.18, 0.95, timberBeamMat);
  }
  for (const [cz, cm] of [[-8.6, canopyWarmMat], [-2.5, canopySandMat], [2.5, canopySandMat], [8.6, canopyWarmMat]]) {
    put(7.8, 5.42, cz, 6.4, 0.07, 1.55, cm);
    put(7.8, 5.46, cz - 0.72, 6.6, 0.08, 0.08, timberBeamMat);
    put(7.8, 5.46, cz + 0.72, 6.6, 0.08, 0.08, timberBeamMat);
  }
  // 室内走廊、家里屋棚与桥下暖光铁艺吊灯（视觉发光灯体）
  for (const [lx, ly, lz] of [
    [-1.4, 5.26, -7.8], [-1.4, 5.26, 7.8], [-5.8, 5.26, 0.0], [3.1, 5.26, 0.0],
    [14.0, 5.26, -6.5], [14.0, 5.26, 0.0], [14.0, 5.26, 6.5],
    [7.8, 2.18, 0.0], [-8.5, 4.30, 23.8], [-8.5, 4.30, -23.8],
  ]) {
    put(lx, ly + 0.22, lz, 0.05, 0.36, 0.05, ironLanternMat);
    put(lx, ly, lz, 0.22, 0.30, 0.22, lanternGlowMat);
    put(lx, ly - 0.18, lz, 0.28, 0.05, 0.28, ironLanternMat);
  }
  // 中房屋顶装饰陶罐（位于不可达屋顶边缘）
  for (const [ux, uz] of [[-3.5, -3.2], [0.7, -3.2], [-3.5, 3.2], [0.7, 3.2]]) {
    put(ux, roofTop + 0.42, uz, 0.44, 0.62, 0.44, '#a66244', null, {noMap: true, rough: 0.85});
    put(ux, roofTop + 0.76, uz, 0.28, 0.16, 0.28, '#8d4f36', null, {noMap: true, rough: 0.85});
  }

  // 远景宽缓沙丘与砂岩平顶山（替换尖锥，与天空薄雾柔和衔接）
  const duneMat = new T.MeshStandardMaterial({color: '#bfa378', roughness: 0.98});
  materials.set('__dune__', duneMat);
  const duneGeo = new T.CylinderGeometry(0.64, 1.0, 1.0, 10);
  geometries.push(duneGeo);
  const duneMats = [];
  const duneHelper = new T.Object3D();
  for (const [hx, hz, rx, ry, rz] of [
    [-108, -118, 72, 20, 46], [112, -122, 78, 22, 48], [116, 114, 74, 19, 46],
    [-112, 116, 68, 21, 44], [0, -148, 96, 22, 50], [0, 148, 92, 20, 48],
  ]) {
    duneHelper.position.set(hx, ry * 0.42 - 1.2, hz);
    duneHelper.rotation.set(0, hx * 0.11, 0);
    duneHelper.scale.set(rx, ry, rz);
    duneHelper.updateMatrix();
    duneMats.push(duneHelper.matrix.clone());
  }
  const duneMesh = new T.InstancedMesh(duneGeo, duneMat, duneMats.length);
  duneMats.forEach((m4, i) => duneMesh.setMatrixAt(i, m4));
  duneMesh.computeBoundingSphere();
  scene.add(duneMesh);

  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // 室内走廊与桥下暖光补光（保证中房外环、密道、家里屋棚与副道桥下明暗自然不发黑）
  const indoorLights = [];
  for (const [lx, ly, lz, dist] of [
    [-1.4, 5.10, -7.8, 14],  // 中房北环廊
    [-1.4, 5.10, 7.8, 14],   // 中房南环廊
    [-5.8, 5.10, 0.0, 12],   // 中房西环廊
    [3.1, 5.10, 0.0, 12],    // 中房东环廊
    [14.0, 5.10, -6.5, 13],  // 密道北段
    [14.0, 5.10, 0.0, 13],   // 密道中段
    [14.0, 5.10, 6.5, 13],   // 密道南段
    [7.8, 2.02, 0.0, 13],    // 副道中桥下
    [-8.5, 4.15, 23.8, 15],  // 保卫者家里棚下
    [-8.5, 4.15, -23.8, 15], // 潜伏者家里棚下
  ]) {
    const pl = new T.PointLight(0xffe1b0, 2.9, dist, 1.35);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoorLights.push(pl);
  }

  // 飘浮沙漠微尘粒子
  const dustCount = 160;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustRng = randomSource(977);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (dustRng() - 0.5) * 35;
    dustPositions[i * 3 + 1] = 0.6 + dustRng() * 6.2;
    dustPositions[i * 3 + 2] = (dustRng() - 0.5) * 52;
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPositions, 3));
  const dustMat = new T.PointsMaterial({color: '#f7e5c0', size: 0.085, transparent: true, opacity: 0.34, depthWrite: false});
  geometries.push(dustGeo);
  materials.set('__dust__', dustMat);
  const dustPoints = new T.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // 沙漠天空、光照与黄昏双时段
  const sky = new T.Color('#d2d8da');
  scene.fog = new T.FogExp2(sky, 0.0036);
  scene.background = sky;

  const sun = new T.DirectionalLight(0xffecd0, 2.42);
  sun.position.set(-40, 56, -34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -38, right: 38, top: 38, bottom: -38, near: 10, far: 155});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.045;
  scene.add(sun);

  const hemi = new T.HemisphereLight(0xe2f0ff, 0xc9ac80, 1.28);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(420, 32, 20);
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {dusk},
    vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform float dusk;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        vec3 n = normalize(v);
        vec3 s = normalize(vec3(-.54, mix(.62, .18, dusk), -.46));
        float h = max(n.y, 0.0);
        float d = max(dot(n, s), 0.0);
        vec3 dayCol = mix(vec3(.90, .85, .74), vec3(.18, .48, .80), pow(h, .46));
        vec2 uv = n.xz / (h + .16) * 1.65;
        float cl = noise(uv) * .55 + noise(uv * 2.2) * .30 + noise(uv * 4.5) * .15;
        dayCol = mix(dayCol, vec3(.98, .96, .91), smoothstep(.54, .82, cl) * smoothstep(.05, .28, h) * .54);
        dayCol += vec3(.38, .25, .10) * pow(d, 8.5);
        dayCol += vec3(.99, .93, .76) * smoothstep(.9982, .9996, d);
        vec3 duskCol = mix(vec3(.90, .46, .24), vec3(.16, .16, .38), pow(h, .54));
        duskCol += vec3(.86, .36, .12) * pow(d, 6.0);
        duskCol += vec3(1.0, .68, .30) * smoothstep(.9978, .9995, d);
        gl_FragColor = vec4(mix(dayCol, duskCol, dusk), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  // 高空盘旋沙鹰剪影
  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute(
    [-0.07, 0.01, 0.14, 0.62, 0.13, -0.05, 0.36, 0.07, -0.12, 0.36, 0.07, -0.12, 0.62, 0.13, -0.05, 0.88, 0.04, -0.13], 3
  ));
  wingGeo.computeVertexNormals();
  const wingMat = new T.MeshBasicMaterial({color: '#474038', side: T.DoubleSide});
  geometries.push(wingGeo);
  materials.set('__wing__', wingMat);
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const body = new T.Group(), wings = [];
    for (const s of [-1, 1]) {
      const wing = new T.Mesh(wingGeo, wingMat);
      wing.scale.x = s;
      body.add(wing);
      wings.push(wing);
    }
    body.scale.setScalar(0.62 + (i % 2) * 0.14);
    scene.add(body);
    birds.push({body, wings});
  }

  const fx = makeEffects(scene, {ambientExhaust: false});

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff9658' : '#ffecd0');
    sun.intensity = late ? 1.85 : 2.42;
    sun.position.set(-40, late ? 20 : 56, -34);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#b69ec8' : '#e2f0ff');
    hemi.groundColor.set(late ? '#7d5b44' : '#c9ac80');
    hemi.intensity = late ? 1.08 : 1.28;
    for (const pl of indoorLights) pl.intensity = late ? 3.8 : 2.9;
    sky.set(late ? '#c4805c' : '#d2d8da');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0062 : 0.0036;
    dustMat.color.set(late ? '#f0a672' : '#f7e5c0');
  }

  function setQuality(level) {
    const px = {low: 512, medium: 1024, high: 2048}[level] || 1024;
    sun.castShadow = level !== 'low';
    sun.shadow.mapSize.set(px, px);
    if (sun.shadow.map && sun.shadow.map.width !== px) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    sun.shadow.needsUpdate = true;
    fx.setQuality(level);
    dustPoints.visible = level !== 'low';
    birds.forEach(({body}, i) => {
      body.visible = i < (level === 'low' ? 1 : level === 'medium' ? 2 : 4);
    });
  }

  setTime('day');
  let lastTime = 0;

  function update(timeSeconds, dt) {
    dt = Number.isFinite(dt) ? dt : Math.max(0, Math.min(0.06, timeSeconds - lastTime));
    lastTime = timeSeconds;
    fx.update(dt);
    if (dustPoints.visible) {
      const pos = dustGeo.attributes.position.array;
      for (let i = 0; i < dustCount; i++) {
        let x = pos[i * 3] + dt * 0.90;
        let z = pos[i * 3 + 2] + dt * 0.35;
        if (x > 17.5) x = -17.5;
        if (z > 26.0) z = -26.0;
        pos[i * 3] = x;
        pos[i * 3 + 2] = z;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    birds.forEach(({body, wings}, i) => {
      if (!body.visible) return;
      const t = timeSeconds * 0.08 + i * 1.6;
      body.position.set(Math.cos(t) * (16 + i * 1.8), 15.0 + i * 0.8 + Math.sin(t * 2) * 0.5, Math.sin(t) * (20 + i * 1.4));
      body.rotation.y = -t;
      const flap = 0.14 + Math.sin(timeSeconds * 4.8 + i) * 0.32;
      wings[0].rotation.z = -flap;
      wings[1].rotation.z = flap;
    });
  }

  // Capture only the objects this world created, not later scene additions.
  const ownedChildren = scene.children.filter(child => !preSceneChildren.has(child));
  function dispose() {
    if (sun.shadow && sun.shadow.map) sun.shadow.map.dispose();
    for (const child of ownedChildren) {
      if (!preSceneChildren.has(child)) {
        scene.remove(child);
        if (child.traverse) {
          child.traverse(obj => {
            if (obj.isInstancedMesh) obj.dispose();
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m.map) m.map.dispose();
                m.dispose();
              }
            }
          });
        }
      }
    }
    ownedChildren.length = 0;
    for (const g of geometries) g.dispose();
    for (const m of materials.values()) m.dispose();
    for (const tex of textures) tex.dispose();
    materials.clear();
    batches.clear();
    textures.length = 0;
    geometries.length = 0;
  }

  return {
    id: 'desert-td',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    capabilities,
    params: P,
    // 斜俯视首页镜头：一眼看清西侧主道/边桥、中央八角中房+天井、东侧副道/中桥与红瓦密道
    menuCamera: {pos: [-21.5, 19.5, 22.5], lookAt: [0.5, 2.4, -1.0]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
