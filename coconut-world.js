import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// CF PC 椰岛之巅（2010 经典端游）参数卡
// 依据 2016 端游战术俯视图与实景截图校准（未宣称绝对米制 1:1，误差记录见 docs/coconut-reference.md）
// 坐标系：-Z 潜伏者(BL / team=1)，+Z 保卫者(GR / team=0)，-X 西，+X 东；全图 180° 中心对称
// ============================================================================
export const COCONUT_PARAMS = {
  // 含南北出生凹槽总碰撞包络（36.8m × 44.4m；主体近正方形 36.8m × 37.6m）
  bounds: {minX: -18.4, maxX: 18.4, minZ: -22.2, maxZ: 22.2},
  mainHalfX: 18.4,
  mainHalfZ: 18.8,
  alcoveHalfX: 6.8,
  stepInX: 16.4,
  stepInZ: 9.6,
  // 高程分层
  groundY: 0,
  upperBot: 2.70,
  upperTop: 2.88,
  lowWingTop: 3.32,
  roofBot: 5.92,
  roofTop: 6.24,
  pavilionEaveY: 3.26,
  // 16 级平滑木楼梯（16 × 0.18m = 2.88m，踏高 <= STEP=0.22m，踏深 0.36m > RADIUS=0.32m 防跨级碰撞）
  stairSteps: 16,
  stairRise: 0.18,
  stairRun: 0.36,
  // 中央二层洋房（北房原型，南房 180° 旋转对称）
  mansion: {
    x0: -6.8, x1: 8.4,
    z0: -11.8, z1: -2.6,
    swBlockX1: -1.2, swBlockZ0: -7.8,
    neBlockX0: 3.2, neBlockZ1: -6.6,
    wallT: 0.36,
  },
  // 侧边可通行房（西房原型，东房 180° 旋转对称）
  sideRoom: {
    x0: -18.4, x1: -12.4,
    z0: -1.4, z1: 9.6,
    upperEndZ: 2.24,
    wallT: 0.36,
  },
  // 对角八角凉亭（西北原型，东南 180° 旋转对称）
  pavilion: {
    cx: -14.6,
    cz: -12.6,
    radius: 2.75,
    pierW: 1.95,
    pierT: 0.46,
  },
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

function grain(c, w, h, seed, count, darkAlpha = 0.09, lightAlpha = 0.11) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.48
      ? `rgba(74,62,46,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(255,250,238,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.9 + r() * 2.2, 0.9 + r() * 2.2);
  }
}

// 原创海岛阳光灰泥外墙（可选热带菱形花纹腰线与海风微渍）
function islandStuccoSkin(seed, opts, textures) {
  const {base = '#e8dfc9', diamondFrieze = false, stonePlinth = true} = opts;
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);

  // 柔和海岛日晒抹灰斑驳
  for (let i = 0; i < 58; i++) {
    const px = r() * w, py = r() * h, rad = 32 + r() * 92;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(154,132,96,0.10)' : 'rgba(255,252,244,0.15)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // 浅石块砌缝暗纹
  const rows = 8, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    c.fillStyle = 'rgba(104,90,68,0.08)';
    c.fillRect(0, y, w, 1.8);
    c.fillStyle = 'rgba(255,252,242,0.10)';
    c.fillRect(0, y + 1.8, w, 1.4);
  }

  // 细微雨水垂渍
  for (let i = 0; i < 20; i++) {
    const sx = r() * w, sy = r() * (h * 0.25), sh = 40 + r() * 120;
    c.fillStyle = `rgba(98,86,66,${(0.025 + r() * 0.04).toFixed(3)})`;
    c.fillRect(sx, sy, 2 + r() * 7, sh);
  }

  // 上下明暗与墙根潮渍
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(84,72,54,0.10)');
  grad.addColorStop(0.14, 'rgba(255,252,242,0.06)');
  grad.addColorStop(0.80, 'rgba(108,92,68,0.04)');
  grad.addColorStop(1, 'rgba(84,72,54,0.24)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  if (stonePlinth) {
    c.fillStyle = 'rgba(136,124,102,0.28)';
    c.fillRect(0, h - 54, w, 54);
    c.fillStyle = 'rgba(84,74,58,0.34)';
    c.fillRect(0, h - 54, w, 3);
  }

  if (diamondFrieze) {
    const fy = 62, fh = 48;
    c.fillStyle = '#a89a7e';
    c.fillRect(0, fy - 4, w, 4);
    c.fillRect(0, fy + fh, w, 4);
    c.fillStyle = '#d6ccb4';
    c.fillRect(0, fy, w, fh);
    for (let x = 0; x < w; x += 48) {
      c.strokeStyle = '#7c8672';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + 24, fy + 4);
      c.lineTo(x + 44, fy + fh * 0.5);
      c.lineTo(x + 24, fy + fh - 4);
      c.lineTo(x + 4, fy + fh * 0.5);
      c.closePath();
      c.stroke();
      c.fillStyle = 'rgba(116,134,114,0.28)';
      c.fill();
      c.fillStyle = '#b48a5c';
      c.fillRect(x + 20, fy + fh * 0.5 - 4, 8, 8);
    }
  }

  grain(c, w, h, seed + 29, 4400, 0.08, 0.10);
  return canvasMap(c, textures);
}

// 原创室内洋房墙面（暖米壁面 + 深木护墙板 + 顶部绿红藤蔓花纹檐带）
function islandInteriorSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#dfd5be';
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < 42; i++) {
    const px = r() * w, py = r() * (h * 0.7), rad = 28 + r() * 76;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(142,124,96,0.09)' : 'rgba(255,250,238,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // 顶部青绿与赭红热带藤纹装饰带
  const fy = 26, fh = 38;
  c.fillStyle = '#6c5a46';
  c.fillRect(0, fy - 4, w, 4);
  c.fillRect(0, fy + fh, w, 4);
  c.fillStyle = '#cfc3a8';
  c.fillRect(0, fy, w, fh);
  for (let x = 0; x < w; x += 64) {
    c.strokeStyle = '#3f6e59';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x + 18, fy + 19, 11, 0.3, Math.PI * 1.7);
    c.stroke();
    c.beginPath();
    c.arc(x + 46, fy + 19, 11, Math.PI + 0.3, Math.PI * 2.7);
    c.stroke();
    c.fillStyle = '#9e4d3a';
    c.beginPath();
    c.arc(x + 32, fy + 19, 5, 0, Math.PI * 2);
    c.fill();
  }

  // 下部深胡桃木护墙板
  const wy = Math.floor(h * 0.70);
  c.fillStyle = '#65503b';
  c.fillRect(0, wy, w, h - wy);
  c.fillStyle = '#483828';
  c.fillRect(0, wy, w, 10);
  for (let x = 0; x < w; x += 64) {
    c.strokeStyle = '#463626';
    c.lineWidth = 4;
    c.strokeRect(x + 8, wy + 20, 48, h - wy - 34);
    c.strokeStyle = 'rgba(220,196,158,0.14)';
    c.lineWidth = 2;
    c.strokeRect(x + 12, wy + 24, 40, h - wy - 42);
  }

  grain(c, w, h, seed + 53, 3200, 0.08, 0.08);
  return canvasMap(c, textures);
}

// 原创海岛红褐陶瓦屋面贴图
function terracottaRoofSkin(seed, textures, repeatX = 1, repeatY = 1) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#9a4d36';
  c.fillRect(0, 0, w, h);
  const rows = 10, cols = 8;
  const rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    const off = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const sh = Math.floor((r() - 0.5) * 26);
      c.fillStyle = `rgb(${156 + sh},${80 + Math.floor(sh * 0.55)},${56 + Math.floor(sh * 0.45)})`;
      c.fillRect(x + 1, y + 1, cw - 2, rh - 3);
      c.fillStyle = 'rgba(255,214,176,0.16)';
      c.fillRect(x + 3, y + 2, cw - 6, 3);
      c.fillStyle = 'rgba(42,18,12,0.44)';
      c.fillRect(x, y + rh - 3, cw, 3);
      c.fillRect(x, y, 2, rh);
    }
  }
  grain(c, w, h, seed + 17, 1600, 0.12, 0.08);
  return canvasMap(c, textures, repeatX, repeatY);
}

// 原创红白条纹热带遮阳篷贴图
function awningStripeSkin(textures) {
  const w = 256, h = 128, c = sheet(w, h);
  const stripeW = 32;
  for (let x = 0; x < w; x += stripeW) {
    c.fillStyle = ((x / stripeW) % 2 === 0) ? '#b64a3e' : '#efe6d5';
    c.fillRect(x, 0, stripeW, h);
  }
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(30,18,12,0.18)');
  grad.addColorStop(0.5, 'rgba(255,250,240,0.06)');
  grad.addColorStop(1, 'rgba(48,24,18,0.28)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, 409, 900, 0.07, 0.07);
  return canvasMap(c, textures);
}

// 原创柚木地板/木梯/深木梁贴图
function timberPlankSkin(seed, baseHex, textures, planks = 8) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  const pw = h / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * pw;
    c.fillStyle = r() > 0.5 ? 'rgba(250,232,198,0.08)' : 'rgba(28,18,10,0.12)';
    c.fillRect(0, y + 1, w, pw - 2);
    c.fillStyle = 'rgba(26,18,10,0.44)';
    c.fillRect(0, y, w, 2);
    for (let j = 0; j < 24; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(32,20,12,0.14)' : 'rgba(235,212,175,0.08)';
      c.fillRect(r() * w, y + r() * pw, 16 + r() * 52, 1.3);
    }
  }
  grain(c, w, h, seed + 23, 1500, 0.10, 0.07);
  return canvasMap(c, textures);
}

// 原创石材压顶/勒脚贴图
function coralStoneTrimSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#d3c8b2';
  c.fillRect(0, 0, w, h);
  const rows = 6, cols = 4, rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh, off = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const sh = Math.floor((r() - 0.5) * 18);
      c.fillStyle = `rgb(${210 + sh},${198 + sh},${176 + sh})`;
      c.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
      c.fillStyle = 'rgba(84,74,58,0.28)';
      c.fillRect(x, y, cw, 1.6);
      c.fillRect(x, y, 1.6, rh);
    }
  }
  grain(c, w, h, seed + 31, 1600, 0.09, 0.09);
  return canvasMap(c, textures);
}

// 原创海岛补给木箱贴图（可穿射木质掩体）
function coconutCrateSkin(textures) {
  const c = sheet(256, 256), r = randomSource(733);
  for (let k = 0; k < 8; k++) {
    const l = 48 + r() * 9;
    c.fillStyle = `hsl(34, 28%, ${l}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#5c4b37';
    c.fillRect(k * 32, 0, 2, 256);
    for (let j = 0; j < 52; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(54,38,22,0.14)' : 'rgba(245,226,192,0.12)';
      c.fillRect(k * 32 + r() * 32, r() * 256, 1.2, 8 + r() * 64);
    }
  }
  c.strokeStyle = '#5e4d39';
  c.lineWidth = 24;
  c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#a48d6d';
  c.lineWidth = 14;
  c.strokeRect(8, 8, 240, 240);
  c.beginPath();
  c.moveTo(18, 236);
  c.lineTo(236, 18);
  c.stroke();
  for (const x of [9, 246]) for (const y of [9, 86, 170, 246]) {
    c.fillStyle = '#362c22';
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  c.fillStyle = 'rgba(52,40,28,0.68)';
  c.font = 'bold 13px monospace';
  c.fillText('COCONUT / 10', 30, 214);
  grain(c, 256, 256, 743, 1300);
  return canvasMap(c, textures);
}

// 原创海岛院落地面贴图（浅石板斜拼地砖 + 墙根条形排水沟 + 室内暖色地砖 + 凉亭八角石纹 + 静态 AO）
function coconutFloorSkin(solids, bounds, P, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(911);
  c.fillStyle = '#d3cfc4';
  c.fillRect(0, 0, w, h);

  // 斜拼浅灰暖石砖纹理（呼应 pavilion.png 与 upstairs-window.png 斜拼院落地砖）
  c.save();
  c.strokeStyle = 'rgba(118,112,100,0.22)';
  c.lineWidth = 1.4;
  const diagStep = 34;
  for (let d = -h; d < w + h; d += diagStep) {
    c.beginPath();
    c.moveTo(d, 0);
    c.lineTo(d + h, h);
    c.stroke();
    c.beginPath();
    c.moveTo(d, h);
    c.lineTo(d + h, 0);
    c.stroke();
  }
  c.restore();

  // 阳光漫反射色斑与细石颗粒
  for (let i = 0; i < 95; i++) {
    const px = r() * w, py = r() * h, rad = 26 + r() * 96;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.48 ? 'rgba(166,154,132,0.12)' : 'rgba(255,252,244,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 12000; i++) {
    c.fillStyle = r() > 0.46 ? 'rgba(250,246,236,0.14)' : 'rgba(104,96,82,0.10)';
    c.fillRect(r() * w, r() * h, 1 + r() * 5, 1 + r() * 2);
  }

  const dx = bounds.maxX - bounds.minX, dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;

  // 室内一层暖陶木地板底色（两栋中央洋房 + 东西两侧边房）
  const fillWorldRect = (x0, x1, z0, z1, style) => {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    c.fillStyle = style;
    c.fillRect(toX(ax), toZ(az), (bx - ax) * sx, (bz - az) * sz);
  };
  for (const sign of [-1, 1]) {
    const s = sign < 0 ? 1 : -1;
    fillWorldRect(s * P.mansion.x0, s * P.mansion.x1, s * P.mansion.z0, s * P.mansion.z1, '#a9957a');
    fillWorldRect(s * P.sideRoom.x0, s * P.sideRoom.x1, s * P.sideRoom.z0, s * P.sideRoom.z1, '#9d8c74');
  }

  // 中央东西中巷路缘条形排水石边（呼应 upstairs-window.png 路沿排水沟）
  c.fillStyle = 'rgba(86,84,78,0.34)';
  c.fillRect(toX(-12.2), toZ(-2.6), 24.4 * sx, 0.36 * sz);
  c.fillRect(toX(-12.2), toZ(2.24), 24.4 * sx, 0.36 * sz);

  // 对角八角凉亭地面石砌纹圈
  for (const s of [-1, 1]) {
    const px = toX(s * P.pavilion.cx);
    const pz = toZ(s * P.pavilion.cz);
    c.strokeStyle = 'rgba(130,104,76,0.45)';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(px, pz, 2.9 * sx, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(218,202,174,0.35)';
    c.fill();
  }

  // 南北出生凹槽柔和阵营地标色带（不喧宾夺主）
  c.fillStyle = 'rgba(46,118,154,0.36)';
  c.fillRect(toX(-6.0), toZ(18.7), 12.0 * sx, 0.42 * sz);
  c.fillStyle = 'rgba(168,74,56,0.36)';
  c.fillRect(toX(-6.0), toZ(-19.12), 12.0 * sx, 0.42 * sz);

  // 地面碰撞体烘焙环境光遮蔽 (AO)
  for (const b of solids.filter(b => b.bottom <= 0.05 && b.top >= 0.45)) {
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const lx = a * b.w * 0.5, lz = e * b.d * 0.5;
      return [toX(b.x + lx * cos + lz * sin), toZ(b.z + lz * cos - lx * sin)];
    });
    c.shadowColor = 'rgba(56,48,36,0.36)';
    c.shadowBlur = 9;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(78,68,52,0.18)';
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }

  return canvasMap(c, textures);
}

/**
 * 椰岛之巅团队竞技地图（CF PC 2010 经典端游布局原创重制，仅针对 TDM 3v3/4v4/6v6/8v8）。
 * 支持无 DOM 的 headless 调用 buildCoconutWorld() 与 Three.js 完整渲染 buildCoconutWorld(scene)。
 */
export function buildCoconutWorld(scene) {
  const headless = !scene;
  const P = COCONUT_PARAMS;
  const {bounds, upperBot, upperTop, lowWingTop, roofBot, roofTop} = P;

  const solids = [];
  const vents = [];
  const batches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);

  const cube = new T.BoxGeometry(1, 1, 1);
  geometries.push(cube);
  const unit = new T.Object3D();
  const axisX = new T.Vector3(1, 0, 0);
  const axisY = new T.Vector3(0, 1, 0);
  const axisZ = new T.Vector3(0, 0, 1);

  // 原创程序化材质贴图（仅渲染分支创建，headless 零 DOM 依赖）
  const stuccoFriezeTex = headless ? null : islandStuccoSkin(103, {base: '#eae1cc', diamondFrieze: true, stonePlinth: true}, textures);
  const stuccoPlainTex = headless ? null : islandStuccoSkin(211, {base: '#e6dcc5', diamondFrieze: false, stonePlinth: true}, textures);
  const stuccoWhiteTex = headless ? null : islandStuccoSkin(307, {base: '#f1ece0', diamondFrieze: false, stonePlinth: false}, textures);
  const interiorTex = headless ? null : islandInteriorSkin(401, textures);
  const terraRoofTex = headless ? null : terracottaRoofSkin(509, textures, 2, 2);
  const awningTex = headless ? null : awningStripeSkin(textures);
  const awningEastTex = headless ? null : (() => {
    const c = sheet(128, 256);
    const sw = 32;
    for (let y = 0; y < 256; y += sw) {
      c.fillStyle = ((y / sw) % 2 === 0) ? '#b64a3e' : '#efe6d5';
      c.fillRect(0, y, 128, sw);
    }
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(30,18,12,0.18)');
    g.addColorStop(1, 'rgba(48,24,18,0.28)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 256);
    grain(c, 128, 256, 419, 900, 0.07, 0.07);
    return canvasMap(c, textures);
  })();
  const woodFloorTex = headless ? null : timberPlankSkin(613, '#967855', textures, 8);
  const woodDarkTex = headless ? null : timberPlankSkin(709, '#5a4532', textures, 8);
  const stoneTrimTex = headless ? null : coralStoneTrimSkin(809, textures);
  const crateTex = headless ? null : coconutCrateSkin(textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'stucco';
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${opts.rough ?? 0.88}_${opts.metal ?? 0.04}`;
    if (!materials.has(key)) {
      const skinMap = {
        frieze: stuccoFriezeTex,
        stucco: stuccoPlainTex,
        white: stuccoWhiteTex,
        interior: interiorTex,
        terra: terraRoofTex,
        awning: awningTex,
        awningEast: awningEastTex,
        woodFloor: woodFloorTex,
        woodDark: woodDarkTex,
        trim: stoneTrimTex,
      };
      materials.set(key, new T.MeshStandardMaterial({
        color: col,
        map: opts.noMap ? null : (skinMap[skin] || stuccoPlainTex),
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
    if (w <= 0.001 || d <= 0.001 || top <= bot + 0.001) return;
    put(x, (bot + top) * 0.5, z, w, top - bot, d, col, null, opts);
    solid(x, z, w, d, bot, top, extra);
  }

  function boxRange(xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    block((x0 + x1) * 0.5, (z0 + z1) * 0.5, x1 - x0, z1 - z0, bot, top, col, extra, opts);
  }

  // 180° 中心对称坐标映射：sign = -1 为原位（北/西），sign = +1 为绕原点旋转 180°（南/东）
  function symBox(sign, xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const s = sign < 0 ? 1 : -1;
    boxRange(s * xa, s * xb, s * za, s * zb, bot, top, col, extra, opts);
  }

  function symBlock(sign, cx, cz, w, d, bot, top, col, extra = {}, opts = {}) {
    const s = sign < 0 ? 1 : -1;
    block(s * cx, s * cz, w, d, bot, top, col, extra, opts);
  }

  function symPut(sign, lx, ly, lz, w, h, d, col, quat = null, opts = {}) {
    const s = sign < 0 ? 1 : -1;
    let q = quat;
    if (sign > 0 && quat) {
      q = new T.Quaternion().setFromAxisAngle(axisY, Math.PI).multiply(quat);
    }
    put(s * lx, ly, s * lz, w, h, d, col, q, opts);
  }

  const crateMat = headless ? null : new T.MeshStandardMaterial({map: crateTex, roughness: 0.90, metalness: 0.03});
  if (crateMat) materials.set('__crate__', crateMat);
  const ironMat = headless ? null : new T.MeshStandardMaterial({color: '#2c3438', roughness: 0.52, metalness: 0.64});
  if (ironMat) materials.set('__iron__', ironMat);
  const railGreenMat = headless ? null : new T.MeshStandardMaterial({color: '#467058', roughness: 0.62, metalness: 0.25});
  if (railGreenMat) materials.set('__railGreen__', railGreenMat);
  const bronzeMat = headless ? null : new T.MeshStandardMaterial({color: '#7c6a42', roughness: 0.38, metalness: 0.72});
  if (bronzeMat) materials.set('__bronze__', bronzeMat);
  const shutterMat = headless ? null : new T.MeshStandardMaterial({color: '#4a3d30', map: woodDarkTex, roughness: 0.86, metalness: 0.06});
  if (shutterMat) materials.set('__shutter__', shutterMat);

  const stuccoWarm = '#f2ead8';
  const stuccoPale = '#f5f0e4';
  const interiorCol = '#ebe2ce';
  const trimCol = '#e2d8c3';
  const floorWoodCol = '#d8c2a4';
  const stairWoodCol = '#c4a682';
  const darkWoodCol = '#b89f84';
  const roofCapCol = '#dfd5bd';
  const terraCol = '#d8a690';

  function wallAlongX(sign, x0, x1, zCenter, thick, bot, top, openings, col, opts = {skin: 'stucco'}, extra = {material: 'stone', style: 'building'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    const spandrelOpts = opts.skin === 'interior' ? {skin: 'white'} : (opts.skin === 'frieze' ? {skin: 'stucco'} : opts);
    const sillOpts = opts.skin === 'interior' ? {skin: 'woodDark'} : spandrelOpts;
    let cur = x0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) symBox(sign, cur, op.a, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) symBox(sign, op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, bot, op.sill, opts.skin === 'interior' ? darkWoodCol : col, extra, sillOpts);
      if (op.head < top - 0.01) symBox(sign, op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, op.head, top, col, extra, spandrelOpts);
      if (op.frame !== false) {
        const cx = (op.a + op.b) * 0.5, ow = op.b - op.a;
        symBlock(sign, cx, zCenter, ow + 0.12, thick + 0.06, op.head - 0.10, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        if (op.sill > bot + 0.05) {
          symBlock(sign, cx, zCenter, ow + 0.16, thick + 0.12, op.sill - 0.01, op.sill + 0.08, trimCol, {material: 'stone', style: 'wall'}, {skin: 'trim'});
        }
        symBlock(sign, op.a + 0.05, zCenter, 0.10, thick + 0.06, op.sill, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        symBlock(sign, op.b - 0.05, zCenter, 0.10, thick + 0.06, op.sill, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      }
      cur = op.b;
    }
    if (cur < x1 - 0.01) symBox(sign, cur, x1, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
  }

  function wallAlongZ(sign, z0, z1, xCenter, thick, bot, top, openings, col, opts = {skin: 'stucco'}, extra = {material: 'stone', style: 'building'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    const spandrelOpts = opts.skin === 'interior' ? {skin: 'white'} : (opts.skin === 'frieze' ? {skin: 'stucco'} : opts);
    let cur = z0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) symBox(sign, xCenter - thick / 2, xCenter + thick / 2, cur, op.a, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) symBox(sign, xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, bot, op.sill, col, extra, spandrelOpts);
      if (op.head < top - 0.01) symBox(sign, xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, op.head, top, col, extra, spandrelOpts);
      if (op.frame !== false) {
        const cz = (op.a + op.b) * 0.5, od = op.b - op.a;
        symBlock(sign, xCenter, cz, thick + 0.06, od + 0.12, op.head - 0.10, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        if (op.sill > bot + 0.05) {
          symBlock(sign, xCenter, cz, thick + 0.12, od + 0.16, op.sill - 0.01, op.sill + 0.08, trimCol, {material: 'stone', style: 'wall'}, {skin: 'trim'});
        }
        symBlock(sign, xCenter, op.a + 0.05, thick + 0.06, 0.10, op.sill, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        symBlock(sign, xCenter, op.b - 0.05, thick + 0.06, 0.10, op.sill, op.head, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      }
      cur = op.b;
    }
    if (cur < z1 - 0.01) symBox(sign, xCenter - thick / 2, xCenter + thick / 2, cur, z1, bot, top, col, extra, opts);
  }

  function crate(sign, cx, cz, w, d, base, h, yaw = 0) {
    const s = sign < 0 ? 1 : -1;
    const wx = s * cx, wz = s * cz;
    const rot = yaw ? new T.Quaternion().setFromAxisAngle(axisY, yaw) : null;
    put(wx, base + h * 0.5, wz, w, h, d, crateMat, rot);
    solid(wx, wz, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  // =========================================================================
  // 1. 外围阶梯轮廓墙与角部实体填充（还原俯视图近正方形 + 南北出生凹槽 + 东北/西南内缩）
  // =========================================================================
  for (const sign of [-1, 1]) {
    // 出生凹槽后墙 (z = ±22.2) 与两侧颊墙 (x = ±6.8)
    symBox(sign, -P.alcoveHalfX - 0.4, P.alcoveHalfX + 0.4, -22.6, -22.2, 0, 5.6, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'frieze'});
    symBox(sign, -P.alcoveHalfX - 0.4, -P.alcoveHalfX, -22.2, -P.mainHalfZ, 0, 5.6, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'stucco'});
    symBox(sign, P.alcoveHalfX, P.alcoveHalfX + 0.4, -22.2, -P.mainHalfZ, 0, 5.6, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'stucco'});
    // 墙顶珊瑚石压顶
    symPut(sign, 0, 5.74, -22.4, P.alcoveHalfX * 2 + 1.0, 0.28, 0.62, trimCol, null, {skin: 'trim'});

    // 凹槽两侧不可达角部填充体（上方承托红瓦度假楼群视觉）
    symBox(sign, -P.mainHalfX - 0.4, -P.alcoveHalfX, -22.6, -P.mainHalfZ, 0, 6.2, stuccoPale, {material: 'stone', style: 'building'}, {skin: 'frieze'});
    symBox(sign, P.alcoveHalfX, P.mainHalfX + 0.4, -22.6, -P.mainHalfZ, 0, 6.2, stuccoPale, {material: 'stone', style: 'building'}, {skin: 'frieze'});

    // 东北内缩角 / 西南内缩角实心外墙体 (NE: x ∈ [16.4, 18.8], z ∈ [-18.8, -9.6])
    symBox(sign, P.stepInX, P.mainHalfX + 0.4, -P.mainHalfZ, -P.stepInZ, 0, 6.2, stuccoWarm, {material: 'stone', style: 'building'}, {skin: 'frieze'});
    symPut(sign, (P.stepInX + P.mainHalfX) * 0.5, 6.36, (-P.mainHalfZ - P.stepInZ) * 0.5, 2.6, 0.30, 9.5, trimCol, null, {skin: 'trim'});
    // 东北/西南院墙装饰金属卷帘门（呼应 pavilion.png 远景浅灰卷帘门）
    symPut(sign, P.stepInX - 0.04, 1.35, -14.2, 0.08, 2.65, 3.2, '#8d969c', null, {noMap: true, rough: 0.58, metal: 0.35});
    symPut(sign, P.stepInX - 0.06, 2.74, -14.2, 0.14, 0.22, 3.4, trimCol, null, {skin: 'trim'});

    // 东西主外墙（西墙从 -18.8 到 +9.6；东墙 180° 对称）
    symBox(sign, -P.mainHalfX - 0.4, -P.mainHalfX, -P.mainHalfZ, P.stepInZ, 0, 5.8, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'frieze'});
    symPut(sign, -P.mainHalfX - 0.2, 5.94, (-P.mainHalfZ + P.stepInZ) * 0.5, 0.64, 0.28, P.mainHalfZ + P.stepInZ + 0.2, trimCol, null, {skin: 'trim'});

    // 出生凹槽阵营标识色条
    const accent = sign > 0 ? '#2b6b8f' : '#a84434';
    symPut(sign, 0, 3.95, -22.14, 5.6, 0.28, 0.08, accent, null, {noMap: true});
  }

  // =========================================================================
  // 2. 中央两栋二层洋房（180° 中心对称：sign=-1 北洋房，sign=+1 南洋房）
  // =========================================================================
  function buildCentralMansion(sign) {
    const M = P.mansion;
    const t = M.wallT;

    // 2a. SW 实心核心块（一层暗块，上方承托二层主厅）
    symBox(sign, M.x0, M.swBlockX1, M.swBlockZ0, M.z1, 0, upperBot, stuccoWarm, {material: 'stone', style: 'building'}, {skin: 'frieze'});
    // 室内面向双窗室的胡桃木护墙贴面（呼应 room.png 左侧实体墙）
    symPut(sign, M.swBlockX1 + 0.015, upperBot * 0.5, (M.swBlockZ0 + M.z1) * 0.5, 0.03, upperBot - 0.02, M.z1 - M.swBlockZ0 - 0.1, interiorCol, null, {skin: 'interior'});

    // 2b. NE 实心核心块（一层低翼，roof y = 3.32m，对齐 images.jpg 红条纹遮阳棚低翼）
    symBox(sign, M.neBlockX0, M.x1, M.z0, M.neBlockZ1, 0, lowWingTop, stuccoWarm, {material: 'stone', style: 'building'}, {skin: 'stucco'});
    // 低翼女儿墙压顶与平顶淡沙顶盖
    symPut(sign, (M.neBlockX0 + M.x1) * 0.5, lowWingTop + 0.10, (M.z0 + M.neBlockZ1) * 0.5, M.x1 - M.neBlockX0 + 0.22, 0.20, M.neBlockZ1 - M.z0 + 0.22, trimCol, null, {skin: 'trim'});
    // 标志性红白条纹斜遮阳棚（严格呼应 images.jpg 前景低翼红条纹雨篷！）
    const qAwnNorth = new T.Quaternion().setFromAxisAngle(axisX, -0.34);
    symPut(sign, 5.80, 2.52, M.z0 - 0.42, 4.10, 0.08, 0.96, '#f4ebe0', qAwnNorth, {skin: 'awning'});
    symPut(sign, 5.80, 1.85, M.z0 - 0.03, 3.60, 0.90, 0.08, '#4e5b62', null, {noMap: true, rough: 0.4});
    const qAwnEast = new T.Quaternion().setFromAxisAngle(axisZ, -0.34);
    symPut(sign, M.x1 + 0.42, 2.52, -9.20, 0.96, 0.08, 3.20, '#f4ebe0', qAwnEast, {skin: 'awningEast'});
    symPut(sign, M.x1 + 0.03, 1.85, -9.20, 0.08, 0.90, 2.60, '#4e5b62', null, {noMap: true, rough: 0.4});

    // 2c. NW 走廊北外墙（高 3.92m，兼作二层露天露台护栏墙 + 顶部绿漆栏杆，呼应 images.jpg）
    symBox(sign, M.x0, M.neBlockX0, M.z0, M.z0 + t, 0, upperTop + 1.04, stuccoWarm, {material: 'stone', style: 'building'}, {skin: 'frieze'});
    symPut(sign, (M.x0 + M.neBlockX0) * 0.5, upperTop + 1.12, M.z0 + t * 0.5, M.neBlockX0 - M.x0 + 0.16, 0.14, t + 0.16, trimCol, null, {skin: 'trim'});
    symPut(sign, 1.60, upperTop + 1.38, M.z0 + 0.18, 3.20, 0.07, 0.07, railGreenMat);
    {
      const s = sign < 0 ? 1 : -1;
      solid(s * 1.60, s * (M.z0 + 0.18), 3.20, 0.07, upperTop + 1.345, upperTop + 1.415, {material: 'metal', style: 'rail'});
    }
    for (let rx = 0.2; rx <= 3.05; rx += 0.48) {
      symPut(sign, rx, upperTop + 1.24, M.z0 + 0.18, 0.05, 0.28, 0.05, railGreenMat);
      const s = sign < 0 ? 1 : -1;
      solid(s * rx, s * (M.z0 + 0.18), 0.05, 0.05, upperTop + 1.10, upperTop + 1.38, {material: 'metal', style: 'rail'});
    }

    // 2d. NW 走廊直上二层木楼梯（16 级 × 0.18m × 0.36m = 5.76m，西低东高，贴北墙，宽 1.56m；南侧保留 1.98m 宽平地走廊）
    const stairZ0 = M.z0 + t; // -11.44
    const stairZ1 = -9.88;    // 宽 1.56m
    const stairStartX = -5.66;
    const stairEndX = +(stairStartX + P.stairSteps * P.stairRun).toFixed(3); // 0.10
    for (let i = 1; i <= P.stairSteps; i++) {
      const top = +(i * P.stairRise).toFixed(3);
      const sx0 = stairStartX + (i - 1) * P.stairRun;
      const sx1 = stairStartX + i * P.stairRun;
      symBox(sign, sx0, sx1, stairZ0, stairZ1, 0, top, i % 2 ? stairWoodCol : floorWoodCol, {walkSurface: true, material: 'wood', style: 'ramp'}, {skin: 'woodFloor'});
      // 第 3 级起加装内侧斜木扶手护栏，还原木梯护栏且防中途滑落
      if (i >= 3) {
        symBox(sign, sx0, sx1, stairZ1, stairZ1 + 0.10, top, top + 0.86, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      }
    }
    // 两侧斜木梯梁视觉（呼应 images.jpg 清晰可见的深棕木梯斜梁）
    const stairAngle = Math.atan2(upperTop, P.stairSteps * P.stairRun);
    const stairLen = Math.hypot(P.stairSteps * P.stairRun, upperTop);
    const qStair = new T.Quaternion().setFromAxisAngle(axisZ, stairAngle);
    symPut(sign, (stairStartX + stairEndX) * 0.5, upperTop * 0.5 + 0.62, stairZ0 + 0.08, stairLen + 0.2, 0.12, 0.10, darkWoodCol, qStair, {skin: 'woodDark'});

    // 2e. 1F 东外墙（SE 房间东侧，lz ∈ [-6.6, -2.6]）
    symBox(sign, M.x1 - t, M.x1, M.neBlockZ1, M.z1, 0, upperBot, stuccoWarm, {material: 'stone', style: 'building'}, {skin: 'stucco'});

    // 2f. 1F 南墙（面对中央中巷：双窗 + SE 敞开门洞，严格复刻 room.png 与俯视图）
    wallAlongX(
      sign, M.swBlockX1, M.x1 - t, M.z1 - t * 0.5, t, 0, upperBot,
      [
        {a: -0.30, b: 1.60, sill: 0.96, head: 2.28},
        {a: 2.80, b: 4.70, sill: 0.96, head: 2.28},
        {a: 5.75, b: 7.90, sill: 0, head: 2.52},
      ],
      interiorCol, {skin: 'interior'}
    );

    // 2g. 2F 露台平台（楼梯顶口 lx ∈ [0.10, 3.2], lz ∈ [-11.44, -7.8]）
    symBox(sign, stairEndX, M.neBlockX0, M.z0 + t, M.swBlockZ0, upperBot, upperTop, floorWoodCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
    // 露台西边防坠护栏（楼梯旁）
    symBox(sign, stairEndX, stairEndX + 0.22, stairZ1, M.swBlockZ0, upperTop, upperTop + 0.98, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
    // 露台东边隔墙（阻隔踏上低翼装饰屋顶，矮压顶高度便于斜俯视看见木梯与露台层次）
    symBox(sign, M.neBlockX0 - 0.16, M.neBlockX0 + 0.20, M.z0, M.swBlockZ0, upperTop, upperTop + 1.48, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'stucco'});
    symBox(sign, M.neBlockX0 - 0.16, M.neBlockX0 + 0.20, M.swBlockZ0, M.neBlockZ1, upperTop, roofBot, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'stucco'});
    symPut(sign, M.neBlockX0 + 0.02, upperTop + 1.54, (M.z0 + M.swBlockZ0) * 0.5, 0.46, 0.14, M.swBlockZ0 - M.z0 + 0.12, trimCol, null, {skin: 'trim'});

    // 2h. 2F 主厅木地板（L 形覆盖 SW 块与 1F 双窗室上方，实弹不可穿透）
    symBox(sign, M.x0, M.neBlockX0, M.swBlockZ0, M.z1, upperBot, upperTop, floorWoodCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
    symBox(sign, M.neBlockX0, M.x1, M.neBlockZ1, M.z1, upperBot, upperTop, floorWoodCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});

    // 2i. 2F 四周墙体与射击窗
    // 南墙（俯瞰中巷 + 与对面洋房 2F 对射，呼应 upstairs-window.png 二层立面与木牛腿）
    wallAlongX(
      sign, M.x0 + t, M.x1 - t, M.z1 - t * 0.5, t, upperTop, roofBot,
      [
        {a: -5.50, b: -3.50, sill: upperTop + 0.96, head: upperTop + 2.34},
        {a: -1.50, b: 0.70, sill: upperTop + 0.96, head: upperTop + 2.34},
        {a: 3.30, b: 5.50, sill: upperTop + 0.96, head: upperTop + 2.34},
      ],
      stuccoPale, {skin: 'stucco'}
    );
    // 面向中巷的二层楼板腰线与挑出木牛腿装饰（纯视觉，位于 y=2.66..2.94m，不挡门窗与地面通行）
    symPut(sign, (M.x0 + M.x1) * 0.5, upperTop - 0.08, M.z1 + 0.06, M.x1 - M.x0 + 0.16, 0.22, 0.14, darkWoodCol, null, {skin: 'woodDark'});
    for (let bx = M.x0 + 0.9; bx <= M.x1 - 0.8; bx += 2.2) {
      symPut(sign, bx, upperBot - 0.12, M.z1 + 0.12, 0.16, 0.26, 0.24, darkWoodCol, null, {skin: 'woodDark'});
    }
    // 南墙二层窗侧装饰木百叶扇（贴墙视觉，不侵入窗洞视野）
    for (const [wa, wb] of [[-5.50, -3.50], [-1.50, 0.70], [3.30, 5.50]]) {
      symPut(sign, wa - 0.24, upperTop + 1.65, M.z1 + 0.05, 0.36, 1.32, 0.06, shutterMat);
      symPut(sign, wb + 0.24, upperTop + 1.65, M.z1 + 0.05, 0.36, 1.32, 0.06, shutterMat);
    }

    // 西墙（俯瞰西北凉亭与西侧外道）
    wallAlongZ(
      sign, M.swBlockZ0, M.z1, M.x0 + t * 0.5, t, upperTop, roofBot,
      [{a: -6.50, b: -3.90, sill: upperTop + 0.96, head: upperTop + 2.34}],
      stuccoPale, {skin: 'stucco'}
    );
    // 东墙（俯瞰东侧长道，对应 images.jpg 左侧二层长横敞廊窗）
    wallAlongZ(
      sign, M.neBlockZ1, M.z1, M.x1 - t * 0.5, t, upperTop, roofBot,
      [{a: -5.90, b: -3.30, sill: upperTop + 0.96, head: upperTop + 2.34}],
      stuccoPale, {skin: 'stucco'}
    );
    // 东墙敞廊窗下方木横档视觉
    symPut(sign, M.x1 + 0.05, upperTop + 0.92, -4.60, 0.10, 0.16, 3.20, darkWoodCol, null, {skin: 'woodDark'});
    symPut(sign, M.x1 + 0.05, upperTop + 2.40, -4.60, 0.10, 0.16, 3.20, darkWoodCol, null, {skin: 'woodDark'});

    // 2F 主厅北墙（左侧带窗，右侧为宽 2.5m 露台入口门洞）
    wallAlongX(
      sign, M.x0 + t, M.neBlockX0, M.swBlockZ0 + t * 0.5, t, upperTop, roofBot,
      [
        {a: -5.00, b: -3.20, sill: upperTop + 1.02, head: upperTop + 2.30},
        {a: 0.35, b: 2.85, sill: upperTop, head: upperTop + 2.52},
      ],
      stuccoPale, {skin: 'stucco'}
    );
    // 2F 东翼北墙（高于 NE 低翼）
    symBox(sign, M.neBlockX0, M.x1, M.neBlockZ1, M.neBlockZ1 + t, upperTop, roofBot, stuccoPale, {material: 'stone', style: 'building'}, {skin: 'stucco'});

    // 2j. 2F 室内掩体木箱 + 屋顶实体顶盖 + 暖沙平顶挑檐女儿墙（呼应 images.jpg 平顶轮廓）
    crate(sign, -2.2, -5.2, 1.12, 1.12, upperTop, 1.20);
    symBox(sign, M.x0, M.neBlockX0, M.swBlockZ0, M.z1, roofBot, roofTop, roofCapCol, {material: 'stone', style: 'building'}, {skin: 'trim'});
    symBox(sign, M.neBlockX0, M.x1, M.neBlockZ1, M.z1, roofBot, roofTop, roofCapCol, {material: 'stone', style: 'building'}, {skin: 'trim'});
    // 屋顶微挑檐与浅矮女儿墙
    symPut(sign, (M.x0 + M.neBlockX0) * 0.5, roofTop + 0.14, (M.swBlockZ0 + M.z1) * 0.5, M.neBlockX0 - M.x0 + 0.34, 0.24, M.z1 - M.swBlockZ0 + 0.34, trimCol, null, {skin: 'trim'});
    symPut(sign, (M.neBlockX0 + M.x1) * 0.5, roofTop + 0.14, (M.neBlockZ1 + M.z1) * 0.5, M.x1 - M.neBlockX0 + 0.34, 0.24, M.z1 - M.neBlockZ1 + 0.34, trimCol, null, {skin: 'trim'});

    // 2k. 外墙角标志性木箱（严格对应俯视图与 images.jpg）
    crate(sign, M.x1 + 0.66, M.z0 - 0.66, 1.30, 1.30, 0, 2.05);
    crate(sign, M.x0 - 0.64, M.swBlockZ0 + 0.58, 1.24, 1.24, 0, 1.24);
  }

  buildCentralMansion(-1); // 北中央洋房
  buildCentralMansion(1);  // 南中央洋房

  // =========================================================================
  // 3. 东西两侧可通行边房（180° 中心对称：sign=-1 西侧边房，sign=+1 东侧边房）
  //    一层南北敞门贯通外侧长道；贴外墙木梯通向二层中巷狙击窗（复刻 upstairs-window.png）
  // =========================================================================
  function buildSideRoom(sign) {
    const S = P.sideRoom;
    const t = S.wallT;

    // 1F 北墙（宽 3.0m 北门）
    wallAlongX(
      sign, S.x0, S.x1, S.z0 + t * 0.5, t, 0, upperBot,
      [{a: -16.10, b: -13.10, sill: 0, head: 2.52}],
      stuccoWarm, {skin: 'frieze'}
    );
    // 1F 南墙（宽 2.8m 南门）
    wallAlongX(
      sign, S.x0, S.x1, S.z1 - t * 0.5, t, 0, upperBot,
      [{a: -15.95, b: -13.15, sill: 0, head: 2.52}],
      stuccoWarm, {skin: 'frieze'}
    );
    // 1F 东墙（面向西长道，含一层窗 + 装饰性凹入双木门浮雕，呼应 images.jpg 远左建筑）
    wallAlongZ(
      sign, S.z0 + t, S.z1 - t, S.x1 - t * 0.5, t, 0, upperBot,
      [{a: 2.20, b: 4.40, sill: 0.96, head: 2.28}],
      stuccoWarm, {skin: 'frieze'}
    );
    symPut(sign, S.x1 + 0.02, 1.32, 6.95, 0.05, 2.38, 1.95, darkWoodCol, null, {skin: 'woodDark'});
    symPut(sign, S.x1 + 0.04, 1.32, 6.95, 0.04, 2.12, 1.66, '#4c3a2b', null, {skin: 'woodDark'});

    // 室内贴西外墙木楼梯（16 级 × 0.18m × 0.36m = 5.76m，南低北高，从 z=+8.00 爬升至 z=+2.24，宽 1.80m，对齐 0.9m 寻路网格）
    const stX0 = S.x0;
    const stX1 = S.x0 + 1.80;
    const stStartZ = +(S.upperEndZ + P.stairSteps * P.stairRun).toFixed(3); // 8.00
    for (let i = 1; i <= P.stairSteps; i++) {
      const top = +(i * P.stairRise).toFixed(3);
      const sz1 = stStartZ - (i - 1) * P.stairRun;
      const sz0 = stStartZ - i * P.stairRun;
      symBox(sign, stX0, stX1, sz0, sz1, 0, top, i % 2 ? stairWoodCol : floorWoodCol, {walkSurface: true, material: 'wood', style: 'ramp'}, {skin: 'woodFloor'});
      if (i >= 3) {
        symBox(sign, stX1, stX1 + 0.10, sz0, sz1, top, top + 0.86, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      }
    }

    // 2F 狙击廊地板（北段 z ∈ [-1.04, +2.24]，直面中央东西中巷）
    symBox(sign, S.x0, S.x1 - t, S.z0 + t, S.upperEndZ, upperBot, upperTop, floorWoodCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
    // 2F 狙击廊南边防坠木护栏（俯视一层走廊）
    symBox(sign, stX1, S.x1 - t, S.upperEndZ - 0.22, S.upperEndZ, upperTop, upperTop + 0.98, darkWoodCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});

    // 2F 外墙：东墙正对中央东西中巷的经典狙击窗（upstairs-window.png！）+ 北窗 + 南半段封实外立面
    wallAlongZ(
      sign, S.z0 + t, S.z1 - t, S.x1 - t * 0.5, t, upperTop, roofBot,
      [{a: -0.75, b: 1.75, sill: upperTop + 0.96, head: upperTop + 2.34}],
      stuccoPale, {skin: 'stucco'}
    );
    // 2F 狙击窗两侧木百叶窗扇 + 面向西长道外墙石腰线
    symPut(sign, S.x1 + 0.05, upperTop + 1.65, -1.00, 0.06, 1.34, 0.36, shutterMat);
    symPut(sign, S.x1 + 0.05, upperTop + 1.65, 2.00, 0.06, 1.34, 0.36, shutterMat);
    symPut(sign, S.x1 + 0.05, upperTop - 0.08, (S.z0 + S.z1) * 0.5, 0.12, 0.22, S.z1 - S.z0, trimCol, null, {skin: 'trim'});

    wallAlongX(
      sign, S.x0, S.x1, S.z0 + t * 0.5, t, upperTop, roofBot,
      [{a: -16.10, b: -13.70, sill: upperTop + 0.96, head: upperTop + 2.34}],
      stuccoPale, {skin: 'stucco'}
    );
    symBox(sign, S.x0, S.x1, S.z1 - t, S.z1, upperTop, roofBot, stuccoPale, {material: 'stone', style: 'building'}, {skin: 'stucco'});

    // 边房 2F 整块平屋顶 + 顶部铁艺花栏杆（呼应 images.jpg 远左平顶铁栏）
    symBox(sign, S.x0, S.x1, S.z0, S.z1, roofBot, roofTop, roofCapCol, {material: 'stone', style: 'building'}, {skin: 'trim'});
    symPut(sign, (S.x0 + S.x1) * 0.5, roofTop + 0.12, (S.z0 + S.z1) * 0.5, S.x1 - S.x0 + 0.24, 0.20, S.z1 - S.z0 + 0.24, trimCol, null, {skin: 'trim'});
    symPut(sign, S.x1 - 0.14, roofTop + 0.68, (S.z0 + S.z1) * 0.5, 0.06, 0.07, S.z1 - S.z0 - 0.6, ironMat);
    for (let rz = S.z0 + 0.5; rz <= S.z1 - 0.5; rz += 0.9) {
      symPut(sign, S.x1 - 0.14, roofTop + 0.42, rz, 0.05, 0.52, 0.05, ironMat);
    }

    // 边房东北外角木箱（对齐俯视图小方箱）
    crate(sign, S.x1 + 0.64, S.z0 + 0.64, 1.24, 1.24, 0, 1.24);
  }

  buildSideRoom(-1); // 西侧边房
  buildSideRoom(1);  // 东侧边房

  // =========================================================================
  // 4. 对角双八角凉亭（180° 中心对称：sign=-1 西北凉亭，sign=+1 东南凉亭）
  //    4 根 45° 斜角白色抹灰方墩，四向敞开拱口宽约 2.8m，上方八角重檐红瓦塔顶与高尖顶宝刹（images.jpg！）
  // =========================================================================
  const octGeo1 = headless ? null : new T.CylinderGeometry(2.6, 3.85, 0.85, 8);
  const octGeo2 = headless ? null : new T.CylinderGeometry(1.55, 2.75, 0.95, 8);
  const octGeo3 = headless ? null : new T.CylinderGeometry(0.45, 1.65, 1.05, 8);
  const spireGeo = headless ? null : new T.ConeGeometry(0.16, 3.4, 8);
  const orbGeo = headless ? null : new T.SphereGeometry(0.32, 12, 8);
  if (!headless) geometries.push(octGeo1, octGeo2, octGeo3, spireGeo, orbGeo);

  const pavRoofMat = headless ? null : new T.MeshStandardMaterial({color: '#c88c74', map: terraRoofTex, roughness: 0.86, metalness: 0.04});
  if (pavRoofMat) materials.set('__pavRoof__', pavRoofMat);

  function buildPavilion(sign) {
    const s = sign < 0 ? 1 : -1;
    const cx = s * P.pavilion.cx;
    const cz = s * P.pavilion.cz;
    const r = P.pavilion.radius;
    const eaveY = P.pavilionEaveY;
    const diag = r * Math.SQRT1_2;

    for (const [dx, dz, yaw] of [
      [-diag, -diag, Math.PI / 4],
      [diag, -diag, -Math.PI / 4],
      [-diag, diag, -Math.PI / 4],
      [diag, diag, Math.PI / 4],
    ]) {
      const px = cx + dx, pz = cz + dz;
      const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
      put(px, eaveY * 0.5, pz, P.pavilion.pierW, eaveY, P.pavilion.pierT, stuccoPale, q, {skin: 'white'});
      solid(px, pz, P.pavilion.pierW, P.pavilion.pierT, 0, eaveY, {yaw, material: 'stone', style: 'wall'});
      // 墩身底部石勒脚与上部小方装饰壁龛（呼应 images.jpg 凉亭白墩上的双暗色方纹）
      put(px, 0.24, pz, P.pavilion.pierW + 0.08, 0.48, P.pavilion.pierT + 0.08, trimCol, q, {skin: 'trim'});
      put(px, eaveY - 0.14, pz, P.pavilion.pierW + 0.12, 0.24, P.pavilion.pierT + 0.12, trimCol, q, {skin: 'trim'});
      put(px, 2.25, pz, 0.46, 0.46, P.pavilion.pierT + 0.04, '#5a5042', q, {noMap: true});
    }

    // 亭顶实体檐盖（碰撞体保证防穿顶与空中遮挡）
    solid(cx, cz, 5.8, 5.8, eaveY, eaveY + 0.58, {material: 'stone', style: 'building'});
    put(cx, eaveY + 0.14, cz, 5.8, 0.28, 5.8, trimCol, null, {skin: 'trim'});

    if (!headless) {
      const addTier = (geo, yPos, m) => {
        const mesh = new T.Mesh(geo, m);
        mesh.position.set(cx, yPos, cz);
        mesh.rotation.y = Math.PI / 8;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
      };
      addTier(octGeo1, eaveY + 0.68, pavRoofMat);
      addTier(octGeo2, eaveY + 1.56, pavRoofMat);
      addTier(octGeo3, eaveY + 2.52, pavRoofMat);
      addTier(orbGeo, eaveY + 3.22, bronzeMat);
      addTier(spireGeo, eaveY + 5.05, bronzeMat);
    }
  }

  buildPavilion(-1); // 西北凉亭
  buildPavilion(1);  // 东南凉亭

  // =========================================================================
  // 5. 中央东西中巷标志性高空晾衣绳与微风衣物（呼应 upstairs-window.png，位于 y=5.35..5.65m 不挡视线与碰撞）
  // =========================================================================
  const laundryItems = [];
  if (!headless) {
    const lineMat = new T.MeshBasicMaterial({color: '#2e3336'});
    materials.set('__line__', lineMat);
    const clothColors = ['#c8d3de', '#d8bac2', '#a8b7c9', '#e5dfd2', '#b9c8d4', '#cbb7ce'];
    const clothGeo = new T.PlaneGeometry(0.62, 0.86);
    geometries.push(clothGeo);
    for (const [lx, ly] of [[-5.2, 5.55], [-0.8, 5.65], [3.6, 5.50]]) {
      // 横跨南北中央洋房（z = -2.6..+2.6）
      const wireGeo = new T.CylinderGeometry(0.014, 0.014, 5.2, 5);
      geometries.push(wireGeo);
      const wire = new T.Mesh(wireGeo, lineMat);
      wire.position.set(lx, ly, 0);
      wire.rotation.x = Math.PI / 2;
      scene.add(wire);

      const zs = [-1.65, -0.55, 0.65, 1.65];
      zs.forEach((cz, idx) => {
        const col = clothColors[(Math.abs(Math.round(lx)) + idx) % clothColors.length];
        const cm = new T.MeshStandardMaterial({color: col, roughness: 0.92, side: T.DoubleSide});
        materials.set(`__cloth_${lx}_${idx}__`, cm);
        const pivot = new T.Group();
        pivot.position.set(lx, ly, cz);
        const mesh = new T.Mesh(clothGeo, cm);
        mesh.position.y = -0.44;
        mesh.rotation.y = Math.PI / 2 + (idx % 2 ? 0.12 : -0.10);
        pivot.add(mesh);
        scene.add(pivot);
        laundryItems.push({pivot, phase: lx * 0.7 + idx * 1.1});
      });
    }
  }

  // =========================================================================
  // 6. 出生点配置（每队 8 个互不重叠、可达、且位于原版出生凹槽内）
  // =========================================================================
  const team0Spawns = [];
  const team1Spawns = [];
  const spawnXs = [-4.6, -1.6, 1.6, 4.6];
  const spawnZs = [19.7, 21.1];
  for (const z of spawnZs) {
    for (const x of spawnXs) {
      team0Spawns.push({x, z, y: 0, yaw: 0});
      team1Spawns.push({x: -x, z: -z, y: 0, yaw: Math.PI});
    }
  }
  const spawns = [team0Spawns, team1Spawns];

  // =========================================================================
  // 7. AI 战术路网配置（三纵线 + 双方狙击点含二层窗与中巷 + 高层转层锚点）
  // =========================================================================
  const ai = {
    lanes: [-10.4, 0.0, 10.4],
    rotateSnipers: true,
    spawnZoneZ: [18.4, -18.4],
    snipers: [
      [
        {x: -14.2, y: upperTop, z: 0.5, yaw: -Math.PI / 2},   // 西侧边房 2F 狙击窗直架中巷
        {x: -1.8, y: upperTop, z: 3.8, yaw: 0},               // 南中央洋房 2F 窗压制中巷与北房
        {x: -0.65, y: 0, z: 4.0, yaw: 0},                     // 南中央洋房 1F 窗边对枪
        {x: 10.4, y: 0, z: 8.6, yaw: 0},                      // 东外侧长道架点
      ],
      [
        {x: 14.2, y: upperTop, z: -0.5, yaw: Math.PI / 2},    // 东侧边房 2F 狙击窗直架中巷
        {x: 1.8, y: upperTop, z: -3.8, yaw: Math.PI},         // 北中央洋房 2F 窗压制中巷与南房
        {x: 0.65, y: 0, z: -4.0, yaw: Math.PI},               // 北中央洋房 1F 窗边对枪
        {x: -10.4, y: 0, z: -8.6, yaw: Math.PI},              // 西外侧长道架点
      ],
    ],
    upperAnchors: [
      {x: -14.2, y: upperTop, z: 0.5},
      {x: 14.2, y: upperTop, z: -0.5},
      {x: -0.5, y: upperTop, z: -5.0},
      {x: 0.5, y: upperTop, z: 5.0},
      {x: 5.8, y: upperTop, z: -4.6},
      {x: -5.8, y: upperTop, z: 4.6},
      {x: -4.4, y: upperTop, z: -5.0},
      {x: 4.4, y: upperTop, z: 5.0},
    ],
  };

  const ffaSpawns = [
    {x: -4.6, z: 20.4, y: 0, yaw: 0, zone: 'S1'},
    {x: 4.6, z: 20.4, y: 0, yaw: 0, zone: 'S2'},
    {x: -4.6, z: -20.4, y: 0, yaw: Math.PI, zone: 'N1'},
    {x: 4.6, z: -20.4, y: 0, yaw: Math.PI, zone: 'N2'},
    {x: -14.6, z: -12.6, y: 0, yaw: -0.8, zone: 'PAVNW'},
    {x: 14.6, z: 12.6, y: 0, yaw: 2.35, zone: 'PAVSE'},
    {x: -10.4, z: 9.2, y: 0, yaw: 0, zone: 'WS'},
    {x: 10.4, z: -9.2, y: 0, yaw: Math.PI, zone: 'EN'},
    {x: -10.4, z: -5.4, y: 0, yaw: Math.PI, zone: 'WN'},
    {x: 10.4, z: 5.4, y: 0, yaw: 0, zone: 'ES'},
    {x: -4.8, z: 0.0, y: 0, yaw: -Math.PI / 2, zone: 'MIDW'},
    {x: 4.8, z: 0.0, y: 0, yaw: Math.PI / 2, zone: 'MIDE'},
    {x: -14.2, z: 0.5, y: upperTop, yaw: -Math.PI / 2, zone: 'W2F'},
    {x: 14.2, z: -0.5, y: upperTop, yaw: Math.PI / 2, zone: 'E2F'},
    {x: -1.8, z: 4.4, y: upperTop, yaw: 0, zone: 'S2F'},
    {x: 1.8, z: -4.4, y: upperTop, yaw: Math.PI, zone: 'N2F'},
  ];

  const capabilities = {modes: ['tdm', 'headshot', 'sniper', 'knife', 'pistol', 'duel', 'ffa', 'gunGame'], vents: false, ffa: true};

  if (headless) {
    return {id: 'coconut', bounds, spawns, ffaSpawns, solids, vents, ai, capabilities, params: P};
  }

  // =========================================================================
  // 8. 3D 热带海岛渲染：斜拼院落地面、四周红瓦度假楼群、椰子树、碧海远山与天空
  // =========================================================================
  const floorW = bounds.maxX - bounds.minX;
  const floorD = bounds.maxZ - bounds.minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorMat = new T.MeshStandardMaterial({map: coconutFloorSkin(solids, bounds, P, textures), roughness: 0.92});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 岛屿外围沙滩石台 + 运输船同级动态波浪碧海着色器
  const islandPadGeo = new T.PlaneGeometry(118, 128);
  const islandPadMat = new T.MeshStandardMaterial({color: '#cbb997', roughness: 0.96});
  geometries.push(islandPadGeo);
  materials.set('__islandPad__', islandPadMat);
  const islandPad = new T.Mesh(islandPadGeo, islandPadMat);
  islandPad.rotation.x = -Math.PI / 2;
  islandPad.position.y = -0.18;
  scene.add(islandPad);

  const seaTime = {value: 0};
  const dusk = {value: 0};
  const seaGeo = new T.PlaneGeometry(600, 600);
  const seaMat = new T.ShaderMaterial({
    uniforms: {time: seaTime, dusk},
    vertexShader: 'varying vec3 wp; void main(){ wp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }',
    fragmentShader: `varying vec3 wp; uniform float time, dusk;
      float waves(vec2 p){
        return sin(p.x*1.12+p.y*.68+time*1.25)+.52*sin(p.x*.52-p.y*1.85+time*1.58)+.20*sin(4.6*p.y+p.x*1.45+time*2.2);
      }
      void main(){
        vec2 p = wp.xz * .48;
        float w = waves(p);
        vec3 norm = normalize(vec3(-.05*(waves(p+vec2(.14,0))-w)/.14, 1., -.08*(waves(p+vec2(0,.14))-w)/.14));
        vec3 eye = normalize(cameraPosition - wp);
        vec3 l = normalize(vec3(.54, mix(.64,.18,dusk), -.44));
        float d = length(wp.xz - cameraPosition.xz);
        float spec = pow(max(dot(reflect(-l, norm), eye), 0.), 46.);
        vec3 shallow = vec3(.14, .58, .68);
        vec3 deep = vec3(.06, .34, .52);
        vec3 col = mix(deep, shallow, .45 + .26 * w);
        col += spec * vec3(1.18, .92, .62);
        col = mix(col, vec3(.62, .84, .92), smoothstep(45., 260., d) * .78);
        col = mix(col, col * vec3(.86, .58, .62) + vec3(.10, .04, .03), dusk);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  geometries.push(seaGeo);
  materials.set('__sea__', seaMat);
  const sea = new T.Mesh(seaGeo, seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.45;
  scene.add(sea);

  // 热带洋房平顶木棚架、红陶花盆装饰与院墙暖光铁艺壁灯（纯视觉层次，不改变任何碰撞）
  const lanternGlowMat = new T.MeshStandardMaterial({
    color: '#fff4d6', emissive: new T.Color('#ffd484'), emissiveIntensity: 1.45, roughness: 0.3,
  });
  const potMat = new T.MeshStandardMaterial({color: '#a85a3e', roughness: 0.86});
  const leafMat = new T.MeshStandardMaterial({color: '#3c7a42', roughness: 0.88});
  const sailMat = new T.MeshStandardMaterial({color: '#f4efe4', roughness: 0.72, side: T.DoubleSide});
  materials.set('__lanternGlow__', lanternGlowMat);
  materials.set('__pot__', potMat);
  materials.set('__leaf__', leafMat);
  materials.set('__sail__', sailMat);

  for (const sign of [-1, 1]) {
    const M = P.mansion;
    // 屋顶热带木棚架横梁（y = roofTop + 0.55..0.95）
    for (let px = M.x0 + 1.4; px <= M.neBlockX0 - 1.2; px += 1.65) {
      symPut(sign, px, P.roofTop + 0.62, (M.swBlockZ0 + M.z1) * 0.5, 0.14, 0.12, M.z1 - M.swBlockZ0 - 0.6, darkWoodCol, null, {skin: 'woodDark'});
    }
    for (const pz of [M.swBlockZ0 + 0.45, M.z1 - 0.45]) {
      symPut(sign, (M.x0 + M.neBlockX0) * 0.5, P.roofTop + 0.52, pz, M.neBlockX0 - M.x0 - 0.8, 0.12, 0.14, darkWoodCol, null, {skin: 'woodDark'});
    }
    // 屋顶红陶花盆与热带绿植簇
    for (const [fx, fz] of [[M.x1 - 0.85, M.z1 - 0.85], [M.x0 + 0.85, M.z1 - 0.85]]) {
      symPut(sign, fx, P.roofTop + 0.40, fz, 0.64, 0.52, 0.64, potMat);
      symPut(sign, fx, P.roofTop + 0.82, fz, 0.88, 0.52, 0.88, leafMat);
    }
    // 院墙、门廊与凉亭暖光铁艺壁灯
    for (const [lx, ly, lz] of [
      [-6.55, 2.95, -20.5], [6.55, 2.95, -20.5],
      [M.x1 + 0.08, 2.55, -4.6], [M.x0 - 0.08, 2.55, -4.6],
      [-P.mainHalfX + 0.08, 3.25, -4.0], [-P.mainHalfX + 0.08, 3.25, 4.0],
    ]) {
      symPut(sign, lx, ly + 0.18, lz, 0.24, 0.06, 0.24, ironMat);
      symPut(sign, lx, ly, lz, 0.18, 0.28, 0.18, lanternGlowMat);
      symPut(sign, lx, ly - 0.16, lz, 0.20, 0.05, 0.20, ironMat);
    }
    // 八角凉亭中央吊灯
    symPut(sign, P.pavilion.cx, P.pavilionEaveY - 0.25, P.pavilion.cz, 0.06, 0.48, 0.06, ironMat);
    symPut(sign, P.pavilion.cx, P.pavilionEaveY - 0.55, P.pavilion.cz, 0.34, 0.34, 0.34, lanternGlowMat);
  }

  // 远海木栈桥与白帆游艇剪影（增添海岛纵深层次）
  put(0, 0.15, -72, 4.6, 0.35, 34, darkWoodCol, null, {skin: 'woodDark'});
  for (let pz = -58; pz >= -88; pz -= 6) {
    put(-2.0, -0.35, pz, 0.32, 1.5, 0.32, darkWoodCol, null, {skin: 'woodDark'});
    put(2.0, -0.35, pz, 0.32, 1.5, 0.32, darkWoodCol, null, {skin: 'woodDark'});
  }
  const sailGeo = new T.BufferGeometry();
  sailGeo.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0,   0, 8.2, 0,   0, 0.6, 4.4,
    0, 0.6, -0.4,   0, 6.8, -0.4,   0, 0.8, -3.2,
  ], 3));
  sailGeo.computeVertexNormals();
  geometries.push(sailGeo);
  for (const [bx, bz, yaw] of [[-46, -86, 0.4], [52, -78, -0.7], [-68, 72, 1.2], [64, 84, -1.8]]) {
    const qBoat = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    put(bx, 0.25, bz, 2.4, 1.0, 7.6, '#ece8de', qBoat, {noMap: true, rough: 0.45});
    put(bx, 0.95, bz, 1.6, 0.65, 3.0, '#2d5c76', qBoat, {noMap: true, rough: 0.4});
    put(bx, 4.6, bz, 0.12, 8.4, 0.12, '#d4d0c6', qBoat, {noMap: true, metal: 0.4});
    const sm = new T.Mesh(sailGeo, sailMat);
    sm.position.set(bx, 0.95, bz);
    sm.rotation.y = yaw;
    scene.add(sm);
  }

  // 阵营标识牌（出生凹槽内）
  function stencil(words, x, y, z, w, h, rotY = 0, paint = '#2a5a75') {
    const c = sheet(512, 128);
    c.fillStyle = '#332d25';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#efe6d2';
    c.fillRect(6, 6, 500, 116);
    c.fillStyle = paint;
    c.fillRect(10, 10, 492, 108);
    c.fillStyle = '#f8f2e2';
    c.font = 'bold 58px "Microsoft YaHei", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, 256, 66, 468);
    const geo = new T.PlaneGeometry(w, h);
    const m = new T.MeshStandardMaterial({map: canvasMap(c, textures), roughness: 0.90});
    geometries.push(geo);
    materials.set(`__sign_${words}_${x}_${z}__`, m);
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    scene.add(mesh);
  }
  stencil('保卫者 · 椰岛南院', 0, 2.75, 22.14, 4.0, 0.86, Math.PI, '#285e7c');
  stencil('潜伏者 · 椰岛北院', 0, 2.75, -22.14, 4.0, 0.86, 0, '#923f30');

  // 四周外围红瓦坡顶海岛度假楼群（严格还原 images.jpg 背景暖红瓦屋顶 + 浅白灰泥二层外廊）
  const resortBlocks = [
    [-25.5, -14.5, 11.0, 8.2, 16.0], [-25.5, 4.0, 11.0, 8.8, 17.0], [-24.5, 19.5, 11.5, 7.8, 12.0],
    [25.5, -19.5, 11.5, 7.8, 12.0], [25.5, -4.0, 11.0, 8.8, 17.0], [25.5, 14.5, 11.0, 8.2, 16.0],
    [-13.5, -28.0, 15.0, 8.6, 10.5], [13.5, -28.0, 15.0, 8.4, 10.5], [0.0, -29.0, 12.5, 9.2, 10.0],
    [-13.5, 28.0, 15.0, 8.4, 10.5], [13.5, 28.0, 15.0, 8.6, 10.5], [0.0, 29.0, 12.5, 9.2, 10.0],
  ];
  for (const [bx, bz, bw, bh, bd] of resortBlocks) {
    put(bx, bh * 0.5 - 0.1, bz, bw, bh, bd, stuccoPale, null, {skin: 'stucco'});
    // 二层外廊深色窗带
    put(bx, bh * 0.72, bz, bw + 0.14, 1.35, bd + 0.14, '#3e474c', null, {noMap: true});
    // 阶梯式红陶瓦坡屋顶
    put(bx, bh + 0.55, bz, bw + 0.8, 1.15, bd + 0.8, terraCol, null, {skin: 'terra'});
    put(bx, bh + 1.50, bz, bw - 1.6, 0.95, bd - 1.6, terraCol, null, {skin: 'terra'});
    put(bx, bh + 2.25, bz, Math.max(1.2, bw - 4.2), 0.70, Math.max(1.2, bd - 4.2), terraCol, null, {skin: 'terra'});
  }

  // 热带椰子树林（外围院墙后与海岛角落，全合批 InstancedMesh，3 次 DrawCall 绘制全部树干/椰果/尖弧棕榈叶）
  const trunkMat = new T.MeshStandardMaterial({color: '#7a5f42', roughness: 0.94});
  const frondMat = new T.MeshStandardMaterial({color: '#3f763d', roughness: 0.84, side: T.DoubleSide});
  const coconutMat = new T.MeshStandardMaterial({color: '#5a4224', roughness: 0.90});
  materials.set('__palmTrunk__', trunkMat);
  materials.set('__palmFrond__', frondMat);
  materials.set('__coconut__', coconutMat);
  const trunkSegGeo = new T.CylinderGeometry(0.18, 0.25, 2.2, 7);
  // 尖弧羽状棕榈叶片几何体（避免矩形叶片俯视生硬感）
  const frondGeo = new T.BufferGeometry();
  frondGeo.setAttribute('position', new T.Float32BufferAttribute([
    0.00, 0.00, 0.00,  -0.46, 0.24, 1.30,   0.00, 0.30, 1.35,
    0.00, 0.00, 0.00,   0.00, 0.30, 1.35,   0.46, 0.24, 1.30,
   -0.46, 0.24, 1.30,  -0.34, 0.06, 2.75,   0.00, 0.14, 2.80,
   -0.46, 0.24, 1.30,   0.00, 0.14, 2.80,   0.00, 0.30, 1.35,
    0.00, 0.30, 1.35,   0.00, 0.14, 2.80,   0.34, 0.06, 2.75,
    0.00, 0.30, 1.35,   0.34, 0.06, 2.75,   0.46, 0.24, 1.30,
   -0.34, 0.06, 2.75,   0.00, -0.32, 3.85,  0.00, 0.14, 2.80,
    0.00, 0.14, 2.80,   0.00, -0.32, 3.85,  0.34, 0.06, 2.75,
  ], 3));
  frondGeo.computeVertexNormals();
  const nutGeo = new T.SphereGeometry(0.18, 7, 6);
  geometries.push(trunkSegGeo, frondGeo, nutGeo);

  const palmSpots = [
    [-20.2, -20.5, 1.15, 0.2], [18.8, -14.2, 1.05, -0.3], [20.2, 20.5, 1.15, 2.9], [-18.8, 14.2, 1.05, 2.6],
    [-21.0, -5.8, 1.0, 0.6], [21.0, 5.8, 1.0, 3.7], [-11.8, -23.8, 1.1, -0.5], [11.8, 23.8, 1.1, 2.6],
    [-22.5, 22.8, 1.25, 1.1], [22.5, -22.8, 1.25, -1.8],
  ];
  const trunkMats = [];
  const nutMats = [];
  const frondMats = [];
  const treeHelper = new T.Object3D();
  const partHelper = new T.Object3D();
  for (const [px, pz, sc, leanYaw] of palmSpots) {
    treeHelper.position.set(px, 0, pz);
    treeHelper.rotation.set(0, leanYaw, 0);
    treeHelper.scale.set(1, 1, 1);
    treeHelper.updateMatrix();
    let curY = 0, curX = 0;
    for (let seg = 0; seg < 5; seg++) {
      const tilt = 0.06 + seg * 0.05;
      partHelper.position.set(curX + Math.sin(tilt) * 0.8 * sc, curY + 1.05 * sc, 0);
      partHelper.rotation.set(0, 0, -tilt);
      partHelper.scale.set(sc * (1 - seg * 0.08), sc, sc * (1 - seg * 0.08));
      partHelper.updateMatrix();
      trunkMats.push(treeHelper.matrix.clone().multiply(partHelper.matrix));
      curX += Math.sin(tilt) * 1.9 * sc;
      curY += Math.cos(tilt) * 1.95 * sc;
    }
    for (let k = 0; k < 3; k++) {
      partHelper.position.set(curX + Math.cos(k * 2.1) * 0.25, curY - 0.18, Math.sin(k * 2.1) * 0.25);
      partHelper.rotation.set(0, 0, 0);
      partHelper.scale.setScalar(sc);
      partHelper.updateMatrix();
      nutMats.push(treeHelper.matrix.clone().multiply(partHelper.matrix));
    }
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      partHelper.position.set(curX, curY + 0.05 * sc, 0);
      partHelper.rotation.set((f % 2) * 0.14 - 0.06, ang, 0, 'YXZ');
      partHelper.scale.setScalar(sc);
      partHelper.updateMatrix();
      frondMats.push(treeHelper.matrix.clone().multiply(partHelper.matrix));
    }
  }
  const addInstBatch = (geo, m, mats) => {
    const im = new T.InstancedMesh(geo, m, mats.length);
    mats.forEach((mat4, i) => im.setMatrixAt(i, mat4));
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
  };
  addInstBatch(trunkSegGeo, trunkMat, trunkMats);
  addInstBatch(nutGeo, coconutMat, nutMats);
  addInstBatch(frondGeo, frondMat, frondMats);

  // 远景热带海岛缓坡浅蓝绿山脊（呼应 images.jpg 柔和平缓远山，避免突兀尖锥）
  const mountainMat = new T.MeshStandardMaterial({color: '#8ab0bc', roughness: 0.98});
  materials.set('__mountain__', mountainMat);
  const ridgeGeo = new T.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  geometries.push(ridgeGeo);
  const ridgeMats = [];
  for (const [mx, mz, rx, ry, rz] of [
    [-125, -145, 98, 22, 62], [115, -155, 112, 26, 68], [150, 120, 104, 21, 64], [-140, 130, 106, 24, 66],
    [0, -165, 118, 19, 58], [0, 165, 114, 20, 58],
  ]) {
    partHelper.position.set(mx, -2.5, mz);
    partHelper.rotation.set(0, 0, 0);
    partHelper.scale.set(rx, ry, rz);
    partHelper.updateMatrix();
    ridgeMats.push(partHelper.matrix.clone());
  }
  const ridgeMesh = new T.InstancedMesh(ridgeGeo, mountainMat, ridgeMats.length);
  ridgeMats.forEach((m4, i) => ridgeMesh.setMatrixAt(i, m4));
  ridgeMesh.computeBoundingSphere();
  scene.add(ridgeMesh);

  // 提交全部合批几何体（单材质单 InstancedMesh，极致低 DrawCall）
  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // 室内与八角凉亭下暖白补光（保证一层双窗室、二层主厅与侧房楼梯间通透清晰）
  const indoorLights = [];
  for (const [lx, ly, lz, dist] of [
    [2.0, 2.35, -5.2, 14],    // 北中央洋房 1F 双窗室
    [-0.5, 5.35, -5.2, 16],   // 北中央洋房 2F 主厅
    [-2.0, 2.35, 5.2, 14],    // 南中央洋房 1F 双窗室
    [0.5, 5.35, 5.2, 16],     // 南中央洋房 2F 主厅
    [-14.8, 2.35, 4.0, 13],   // 西侧边房 1F
    [-14.8, 5.25, 0.5, 11],   // 西侧边房 2F 狙击廊
    [14.8, 2.35, -4.0, 13],   // 东侧边房 1F
    [14.8, 5.25, -0.5, 11],   // 东侧边房 2F 狙击廊
  ]) {
    const pl = new T.PointLight(0xffebd0, 2.6, dist, 1.4);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoorLights.push(pl);
  }

  // 热带海岛晴空与光照
  const sky = new T.Color('#9cd1ee');
  scene.fog = new T.FogExp2(sky, 0.0028);
  scene.background = sky;

  const sun = new T.DirectionalLight(0xfff4dc, 2.42);
  sun.position.set(36, 56, -30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 145});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const hemi = new T.HemisphereLight(0xdff5ff, 0xcab693, 1.38);
  scene.add(hemi);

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
        vec3 s = normalize(vec3(.54, mix(.64, .18, dusk), -.44));
        float h = max(n.y, 0.0);
        float d = max(dot(n, s), 0.0);
        vec3 dayCol = mix(vec3(.78, .92, .98), vec3(.14, .54, .88), pow(h, .46));
        vec2 uv = n.xz / (h + .16) * 1.55;
        float cl = noise(uv) * .54 + noise(uv * 2.2) * .31 + noise(uv * 4.6) * .15;
        dayCol = mix(dayCol, vec3(.99, .99, .98), smoothstep(.48, .78, cl) * smoothstep(.04, .26, h) * .72);
        dayCol += vec3(.32, .24, .12) * pow(d, 10.0);
        dayCol += vec3(1.0, .95, .80) * smoothstep(.9982, .9996, d);
        vec3 duskCol = mix(vec3(.92, .48, .28), vec3(.16, .20, .44), pow(h, .52));
        duskCol += vec3(.88, .42, .16) * pow(d, 6.0);
        duskCol += vec3(1.0, .72, .34) * smoothstep(.9978, .9995, d);
        gl_FragColor = vec4(mix(dayCol, duskCol, dusk), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  // 海鸥盘旋（轻量化热带海岛动态氛围）
  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute(
    [-0.07, 0.01, 0.14, 0.62, 0.13, -0.05, 0.36, 0.07, -0.12, 0.36, 0.07, -0.12, 0.62, 0.13, -0.05, 0.88, 0.04, -0.13], 3
  ));
  wingGeo.computeVertexNormals();
  const wingMat = new T.MeshBasicMaterial({color: '#f4f6f8', side: T.DoubleSide});
  geometries.push(wingGeo);
  materials.set('__wing__', wingMat);
  const gulls = [];
  for (let i = 0; i < 5; i++) {
    const body = new T.Group(), wings = [];
    for (const s of [-1, 1]) {
      const wing = new T.Mesh(wingGeo, wingMat);
      wing.scale.x = s;
      body.add(wing);
      wings.push(wing);
    }
    body.scale.setScalar(0.55 + (i % 3) * 0.10);
    scene.add(body);
    gulls.push({body, wings});
  }

  const fx = makeEffects(scene, {ambientExhaust: false});

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff9a5c' : '#fff4dc');
    sun.intensity = late ? 1.85 : 2.42;
    sun.position.set(36, late ? 20 : 56, -30);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#bda0cc' : '#dff5ff');
    hemi.groundColor.set(late ? '#825d46' : '#cab693');
    hemi.intensity = late ? 1.12 : 1.38;
    for (const pl of indoorLights) pl.intensity = late ? 3.5 : 2.6;
    sky.set(late ? '#c88462' : '#9cd1ee');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0052 : 0.0028;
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
    gulls.forEach(({body}, i) => {
      body.visible = i < (level === 'low' ? 2 : level === 'medium' ? 3 : 5);
    });
  }

  setTime('day');
  let lastTime = 0;

  function update(timeSeconds, dt) {
    dt = Number.isFinite(dt) ? dt : Math.max(0, Math.min(0.06, timeSeconds - lastTime));
    lastTime = timeSeconds;
    seaTime.value = timeSeconds;
    fx.update(dt);
    // 海风吹动中巷晾衣
    for (const item of laundryItems) {
      item.pivot.rotation.z = Math.sin(timeSeconds * 1.9 + item.phase) * 0.14;
    }
    gulls.forEach(({body, wings}, i) => {
      if (!body.visible) return;
      const t = timeSeconds * 0.075 + i * 1.3;
      body.position.set(Math.cos(t) * (17 + i * 1.8), 15.5 + i * 0.8 + Math.sin(t * 2) * 0.5, Math.sin(t) * (20 + i * 1.4));
      body.rotation.y = -t;
      const flap = 0.16 + Math.sin(timeSeconds * 4.8 + i) * 0.30;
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
    id: 'coconut',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    capabilities,
    params: P,
    // 复刻 images.jpg 对角高空俯拍视角：前景中央洋房红棚高箱 + 木梯露台 + 背景八角凉亭尖顶与红瓦楼群
    menuCamera: {pos: [14.8, 10.6, -16.8], lookAt: [-1.8, 3.2, -4.5]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
