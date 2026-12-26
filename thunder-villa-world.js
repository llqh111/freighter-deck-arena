import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// 雷霆山庄（Thunder Villa）项目参数卡（所有尺寸均为本项目可调设计参数，不宣称原版 1:1）
// ============================================================================
export const VILLA_PARAMS = {
  // 场地碰撞边界（38.4m × 44.0m）
  bounds: {minX: -19.2, maxX: 19.2, minZ: -22.0, maxZ: 22.0},
  // 高程层：地面 0m / 二层与长跨主面 2.88m / 长跨屋檐 2.70m / 长跨屋脊 3.04m
  groundY: 0,
  upperBot: 2.68,
  upperTop: 2.88,
  eaveBot: 2.52,
  eaveTop: 2.70,
  ridgeBot: 2.80,
  ridgeTop: 3.04,
  secondCeilingBot: 5.90,
  secondCeilingTop: 6.20,
  // 室内楼梯（16 级 × 0.18m 高 × 0.36m 深 = 2.88m 高 / 5.76m 长）
  stairSteps: 16,
  stairRise: 0.18,
  stairRun: 0.36,
  stairWidth: 2.46,
  // 院场登高斜板（15 级 × 0.18m 高 × 0.36m 深 = 2.70m 高 / 5.40m 长）
  rampSteps: 15,
  rampRise: 0.18,
  rampRun: 0.36,
  rampWidth: 1.95,
  // 东西两侧二层主楼外包络（180° 中心对称）
  houseSpanX: 7.0,   // 内侧墙面对中央长跨
  houseOuterX: 18.8, // 外侧墙面贴边
  houseNearZ: 6.2,   // 延伸进己方院场侧
  houseFarZ: 5.2,    // 延伸进对方院场侧
  // 中央长跨结构
  spanHalfZ: 2.20,
  // 出生遮蔽院墙位置（防首帧直视）
  spawnWallZ: 14.8,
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

function grain(c, w, h, seed, count, darkAlpha = 0.11, lightAlpha = 0.10) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.48
      ? `rgba(46,42,36,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(244,238,226,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 1 + r() * 2.4, 1 + r() * 2.4);
  }
}

// 原创庄园灰石砖墙贴图（程序化绘制，非截图素材）
function manorStoneSkin(seed, baseHex, textures, blockCols = 6, blockRows = 12) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);

  const rowH = h / blockRows, colW = w / blockCols;
  for (let row = 0; row < blockRows; row++) {
    const y = row * rowH;
    const off = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= blockCols; col++) {
      const x = col * colW + off;
      const delta = Math.floor((r() - 0.5) * 24);
      const tone = 166 + delta;
      c.fillStyle = `rgba(${tone},${tone - 5},${tone - 14},0.42)`;
      c.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      c.fillStyle = 'rgba(242,238,228,0.14)';
      c.fillRect(x + 2, y + 2, colW - 4, 2);
      c.fillStyle = 'rgba(54,50,44,0.44)';
      c.fillRect(x, y, colW, 2);
      c.fillRect(x, y, 2, rowH);
    }
  }
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(42,38,34,0.12)');
  grad.addColorStop(0.2, 'rgba(240,236,228,0.05)');
  grad.addColorStop(0.82, 'rgba(54,48,40,0.08)');
  grad.addColorStop(1, 'rgba(46,42,34,0.28)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, seed + 41, 4600, 0.09, 0.09);
  return canvasMap(c, textures);
}

// 原创室内米灰壁纸 + 护墙板贴图
function interiorWallSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#c8beaa';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 48; i++) {
    const px = r() * w, py = r() * (h * 0.68), rad = 28 + r() * 72;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(130,114,92,0.10)' : 'rgba(250,244,232,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  // 下部深木护墙板
  const wainscotY = Math.floor(h * 0.68);
  c.fillStyle = '#624d39';
  c.fillRect(0, wainscotY, w, h - wainscotY);
  c.fillStyle = '#473626';
  c.fillRect(0, wainscotY, w, 10);
  for (let x = 0; x < w; x += 24) {
    c.fillStyle = 'rgba(32,22,14,0.34)';
    c.fillRect(x, wainscotY + 10, 2, h - wainscotY - 10);
    c.fillStyle = 'rgba(218,192,156,0.08)';
    c.fillRect(x + 2, wainscotY + 10, 2, h - wainscotY - 10);
  }
  grain(c, w, h, seed + 17, 3200, 0.08, 0.08);
  return canvasMap(c, textures);
}

// 原创木板/地板/斜板/护栏贴图
function plankSkin(seed, baseHex, textures, planks = 8) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  const pw = h / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * pw;
    c.fillStyle = r() > 0.5 ? 'rgba(248,228,196,0.08)' : 'rgba(30,20,12,0.11)';
    c.fillRect(0, y + 1, w, pw - 2);
    c.fillStyle = 'rgba(26,18,12,0.42)';
    c.fillRect(0, y, w, 2);
    for (let j = 0; j < 26; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(32,22,14,0.14)' : 'rgba(235,212,175,0.08)';
      c.fillRect(r() * w, y + r() * pw, 14 + r() * 54, 1.3);
    }
  }
  grain(c, w, h, seed + 29, 1800, 0.11, 0.07);
  return canvasMap(c, textures);
}

// 原创灰瓦屋面贴图
function slateRoofSkin(seed, baseHex, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  const rows = 12, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const off = (row % 2) * 16;
    for (let x = -16; x < w; x += 32) {
      const sh = Math.floor((r() - 0.5) * 18);
      c.fillStyle = `rgba(${104 + sh},${102 + sh},${100 + sh},0.55)`;
      c.fillRect(x + off + 1, y + 1, 30, rowH - 2);
      c.fillStyle = 'rgba(24,24,26,0.42)';
      c.fillRect(x + off, y, 32, 2);
      c.fillRect(x + off, y, 1.5, rowH);
    }
  }
  grain(c, w, h, seed + 61, 1800, 0.12, 0.08);
  return canvasMap(c, textures);
}

// 原创木箱贴图（可穿射木质掩体）
function villaCrateSkin(textures) {
  const c = sheet(256, 256), r = randomSource(811);
  for (let k = 0; k < 8; k++) {
    const l = 42 + r() * 9;
    c.fillStyle = `hsl(32, 22%, ${l}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#4a3d2f';
    c.fillRect(k * 32, 0, 2, 256);
    for (let j = 0; j < 55; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(44,32,20,0.14)' : 'rgba(232,212,178,0.10)';
      c.fillRect(k * 32 + r() * 32, r() * 256, 1.2, 8 + r() * 64);
    }
  }
  c.strokeStyle = '#534536';
  c.lineWidth = 24;
  c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#8b7960';
  c.lineWidth = 14;
  c.strokeRect(8, 8, 240, 240);
  c.beginPath();
  c.moveTo(18, 236);
  c.lineTo(236, 18);
  c.stroke();
  for (const x of [9, 246]) for (const y of [9, 86, 170, 246]) {
    c.fillStyle = '#2d261f';
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  c.fillStyle = 'rgba(42,34,26,0.72)';
  c.font = 'bold 14px monospace';
  c.fillText('VILLA-SUPPLY', 30, 214);
  grain(c, 256, 256, 823, 1400);
  return canvasMap(c, textures);
}

// 原创砂土院场地面（带车辙、步道压实与静态环境光遮蔽）
function courtyardFloorSkin(solids, bounds, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(947);
  c.fillStyle = '#bda57c';
  c.fillRect(0, 0, w, h);

  // 砂土色斑与颗粒
  for (let i = 0; i < 110; i++) {
    const px = r() * w, py = r() * h, rad = 28 + r() * 110;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, r() > 0.48 ? 'rgba(136,112,78,0.15)' : 'rgba(226,206,168,0.15)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = r() > 0.46 ? 'rgba(232,214,178,0.16)' : 'rgba(96,78,52,0.12)';
    c.fillRect(r() * w, r() * h, 1 + r() * 8, 1 + r() * 2.5);
  }

  const dx = bounds.maxX - bounds.minX, dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;

  // 两侧主楼一层木地板区域底色
  c.fillStyle = '#7b6248';
  c.fillRect(toX(-18.8), toZ(-5.2), 11.8 * sx, 11.4 * sz);
  c.fillRect(toX(7.0), toZ(-6.2), 11.8 * sx, 11.4 * sz);
  // 中央长跨下层通道微暗石板/木地
  c.fillStyle = 'rgba(72,62,48,0.42)';
  c.fillRect(toX(-7.0), toZ(-2.2), 14.0 * sx, 4.4 * sz);

  // 双方出生院场轻度阵营地标条（不违和）
  c.fillStyle = 'rgba(48,108,142,0.34)';
  c.fillRect(toX(-10.5), toZ(15.6), 21.0 * sx, 0.42 * sz);
  c.fillStyle = 'rgba(156,72,54,0.34)';
  c.fillRect(toX(-10.5), toZ(-16.02), 21.0 * sx, 0.42 * sz);

  // 地面一层碰撞体软阴影 AO
  for (const b of solids.filter(b => b.bottom <= 0.05 && b.top >= 0.45)) {
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const lx = a * b.w * 0.5, lz = e * b.d * 0.5;
      return [toX(b.x + lx * cos + lz * sin), toZ(b.z + lz * cos - lx * sin)];
    });
    c.shadowColor = 'rgba(42,32,20,0.40)';
    c.shadowBlur = 10;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(66,52,36,0.20)';
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }
  return canvasMap(c, textures);
}

/**
 * 雷霆山庄团队竞技地图（按经典端游双院、中央长跨上下层、两侧二层建筑、室内木楼梯、二楼窗与院场斜板布局设计）。
 * 支持 headless 无头校验与 3v3 / 4v4 / 6v6 / 8v8 及全部既有模式。
 */
export function buildThunderVillaWorld(scene) {
  const headless = !scene;
  const solids = [];
  const vents = [];
  const batches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);

  const P = VILLA_PARAMS;
  const {bounds, upperBot, upperTop, eaveBot, eaveTop, ridgeBot, ridgeTop, secondCeilingBot, secondCeilingTop} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  geometries.push(cube, cyl);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);
  const axisX = new T.Vector3(1, 0, 0);
  const axisZ = new T.Vector3(0, 0, 1);

  const stoneTex = headless ? null : manorStoneSkin(101, '#a9a293', textures, 6, 12);
  const stoneTrimTex = headless ? null : manorStoneSkin(211, '#9b9587', textures, 4, 8);
  const wallPaperTex = headless ? null : interiorWallSkin(307, textures);
  const woodFloorTex = headless ? null : plankSkin(401, '#84694d', textures, 8);
  const woodDarkTex = headless ? null : plankSkin(509, '#574432', textures, 8);
  const rampPlankTex = headless ? null : plankSkin(607, '#998b76', textures, 10);
  const slateTex = headless ? null : slateRoofSkin(701, '#686764', textures);
  const spanRoofTex = headless ? null : plankSkin(757, '#8e8679', textures, 14);
  const crateTex = headless ? null : villaCrateSkin(textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'stone';
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${opts.metal || 0}_${opts.rough ?? 0.88}`;
    if (!materials.has(key)) {
      const mapTable = {
        stone: stoneTex,
        trim: stoneTrimTex,
        interior: wallPaperTex,
        woodFloor: woodFloorTex,
        woodDark: woodDarkTex,
        ramp: rampPlankTex,
        slate: slateTex,
        spanRoof: spanRoofTex,
      };
      const m = new T.MeshStandardMaterial({
        color: col,
        map: opts.noMap ? null : (mapTable[skin] || stoneTex),
        roughness: opts.rough ?? 0.88,
        metalness: opts.metal ?? 0.04,
      });
      materials.set(key, m);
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
    put(x, (bot + top) / 2, z, w, top - bot, d, col, null, opts);
    solid(x, z, w, d, bot, top, extra);
  }

  // 便捷盒体：按任意顺序的端点区间生成（自动规整 min/max，防符号反转漏墙）
  function boxRange(xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const w = x1 - x0, d = z1 - z0;
    if (w <= 0.001 || d <= 0.001 || top <= bot + 0.001) return;
    block(cx, cz, w, d, bot, top, col, extra, opts);
  }

  const crateMat = headless ? null : new T.MeshStandardMaterial({map: crateTex, roughness: 0.90, metalness: 0.03});
  if (crateMat) materials.set('__crate__', crateMat);
  const dumpsterMat = headless ? null : new T.MeshStandardMaterial({color: '#4b555c', roughness: 0.68, metalness: 0.36});
  if (dumpsterMat) materials.set('__dumpster__', dumpsterMat);
  const ironMat = headless ? null : new T.MeshStandardMaterial({color: '#2c3135', roughness: 0.56, metalness: 0.62});
  if (ironMat) materials.set('__iron__', ironMat);
  const vehBodyMat = headless ? null : new T.MeshStandardMaterial({color: '#9e977b', roughness: 0.72, metalness: 0.16});
  if (vehBodyMat) materials.set('__vehBody__', vehBodyMat);
  const vehCabMat = headless ? null : new T.MeshStandardMaterial({color: '#2b3033', roughness: 0.80, metalness: 0.12});
  if (vehCabMat) materials.set('__vehCab__', vehCabMat);
  const vehGlassMat = headless ? null : new T.MeshStandardMaterial({color: '#3c505a', roughness: 0.28, metalness: 0.45});
  if (vehGlassMat) materials.set('__vehGlass__', vehGlassMat);
  const wheelMat = headless ? null : new T.MeshStandardMaterial({color: '#1e2022', roughness: 0.92, metalness: 0.05});
  if (wheelMat) materials.set('__wheel__', wheelMat);

  const stoneCol = '#dcd6ca';
  const stoneTrim = '#c6bfb2';
  const wallInCol = '#e2d9c8';
  const woodFloorCol = '#d6c2a6';
  const woodDarkCol = '#c8b398';
  const slateCol = '#b8b6b2';
  const spanRoofCol = '#d8d0c4';
  const ridgeCol = '#e0dbd2';

  function crate(x, z, w, d = w, base = 0, h = w, yaw = 0) {
    const rot = yaw ? new T.Quaternion().setFromAxisAngle(axisY, yaw) : null;
    put(x, base + h / 2, z, w, h, d, crateMat, rot);
    solid(x, z, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  // 带窗洞的墙段（沿 X 方向，固定 Z）
  function wallAlongXWithOpenings(x0, x1, zCenter, thick, bot, top, openings, col, opts, extra = {material: 'stone', style: 'wall'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = x0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(cur, op.a, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, op.head, top, col, extra, opts);
      // 实体窗框/门框（视觉与视线/弹道碰撞严格一致，杜绝透过门窗框边缘单向穿射）
      if (op.frame !== false) {
        const cx = (op.a + op.b) * 0.5, ow = op.b - op.a;
        block(cx, zCenter, ow + 0.14, thick + 0.08, op.head - 0.12, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        if (op.sill > bot + 0.05) {
          block(cx, zCenter, ow + 0.18, thick + 0.12, op.sill - 0.005, op.sill + 0.085, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
        }
        block(op.a + 0.05, zCenter, 0.10, thick + 0.06, op.sill, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        block(op.b - 0.05, zCenter, 0.10, thick + 0.06, op.sill, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      }
      cur = op.b;
    }
    if (cur < x1 - 0.01) boxRange(cur, x1, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
  }

  // 带门窗洞的墙段（沿 Z 方向，固定 X）
  function wallAlongZWithOpenings(z0, z1, xCenter, thick, bot, top, openings, col, opts, extra = {material: 'stone', style: 'wall'}) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = z0;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, cur, op.a, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, op.head, top, col, extra, opts);
      if (op.frame !== false) {
        const cz = (op.a + op.b) * 0.5, ow = op.b - op.a;
        block(xCenter, cz, thick + 0.08, ow + 0.14, op.head - 0.12, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        if (op.sill > bot + 0.05) {
          block(xCenter, cz, thick + 0.12, ow + 0.18, op.sill - 0.005, op.sill + 0.085, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
        }
        block(xCenter, op.a + 0.05, thick + 0.06, 0.10, op.sill, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        block(xCenter, op.b - 0.05, thick + 0.06, 0.10, op.sill, op.head, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
        // 敞开木百叶窗扇（实体木质碰撞，二层通向中央长跨屋顶的标志性双开窗）
        if (op.shutters) {
          const outSign = op.shutterDir || 1;
          for (const sz of [-1, 1]) {
            const pivotZ = sz < 0 ? op.a - 0.34 : op.b + 0.34;
            block(xCenter + outSign * (thick * 0.5 + 0.12), pivotZ, 0.08, 0.62, op.sill + 0.04, op.head - 0.04, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
          }
        }
      }
      cur = op.b;
    }
    if (cur < z1 - 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, cur, z1, bot, top, col, extra, opts);
  }

  // =========================================================================
  // 1. 东西两侧二层庄园主楼（180° 中心对称：sign = -1 为西楼，sign = +1 为东楼）
  //    每栋含：1F 进出院场双门 + 通中央长跨下层内门 + 室内宽木楼梯 + 2F 木平台/栏杆 +
  //    2F 朝中央长跨可跨出双开窗 + 2F 俯瞰双院射击窗 + 灰瓦斜坡屋顶与烟囱
  // =========================================================================
  function buildManorHouse(sign) {
    // 局部坐标 -> 世界坐标（180° 旋转：sign=-1 原样为西楼，sign=+1 旋转 180° 为东楼）
    // 西楼：x ∈ [-18.8, -7.0], z ∈ [-5.2, +6.2]
    // 东楼：x ∈ [+7.0, +18.8], z ∈ [-6.2, +5.2]
    const xMin = sign < 0 ? -P.houseOuterX : P.houseSpanX;
    const xMax = sign < 0 ? -P.houseSpanX : P.houseOuterX;
    const zMin = sign < 0 ? -P.houseFarZ : -P.houseNearZ;
    const zMax = sign < 0 ? P.houseNearZ : P.houseFarZ;
    const wallT = 0.40;

    // 外侧墙（紧贴地图西/东边界，全高封实）
    const outerWallX = sign < 0 ? xMin + wallT * 0.5 : xMax - wallT * 0.5;
    boxRange(outerWallX - wallT * 0.5, outerWallX + wallT * 0.5, zMin, zMax, 0, secondCeilingTop, stoneCol, {material: 'stone', style: 'building'}, {skin: 'stone'});

    // 面向中央长跨的内侧墙（x = ±7.0）
    const innerWallX = sign < 0 ? xMax - wallT * 0.5 : xMin + wallT * 0.5;
    // 1F：中央留 2.4m 宽内门连接长跨下层通道
    wallAlongZWithOpenings(
      zMin, zMax, innerWallX, wallT, 0, upperBot,
      [{a: -1.20, b: 1.20, sill: 0, head: 2.52}],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    // 2F：中央留 2.2m 宽可跨出双开木百叶窗直上中央长跨屋顶（与对楼二层窗正对！）
    wallAlongZWithOpenings(
      zMin, zMax, innerWallX, wallT, upperTop, secondCeilingBot,
      [
        {a: -1.10, b: 1.10, sill: upperTop, head: upperTop + 2.30, shutters: true, shutterDir: -sign},
      ],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    // 墙体与楼板交接条带
    boxRange(innerWallX - wallT * 0.5, innerWallX + wallT * 0.5, zMin, zMax, upperBot, upperTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});
    boxRange(innerWallX - wallT * 0.5, innerWallX + wallT * 0.5, zMin, zMax, secondCeilingBot, secondCeilingTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});

    // 面向己方院场的宽立面（西楼在 +6.2，东楼在 -6.2）
    const nearWallZ = sign < 0 ? zMax - wallT * 0.5 : zMin + wallT * 0.5;
    // 1F 门口（靠近长跨侧，还原实景门口石阶）
    const nearDoorA = sign < 0 ? -11.6 : 8.8;
    const nearDoorB = sign < 0 ? -8.8 : 11.6;
    wallAlongXWithOpenings(
      xMin + wallT, xMax - wallT, nearWallZ, wallT, 0, upperBot,
      [{a: nearDoorA, b: nearDoorB, sill: 0, head: 2.52}],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    // 门口装饰石阶（高度 0.14m <= STEP，顺畅迈入）
    const stepZ = sign < 0 ? zMax + 0.36 : zMin - 0.36;
    block((nearDoorA + nearDoorB) * 0.5, stepZ, 2.9, 0.72, 0, 0.14, stoneTrim, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'trim'});

    // 2F 朝向己方院场的双射击窗（窗台 1.02m，蹲姿全遮、站姿俯射院场与吉普车）
    const nearWin1A = sign < 0 ? -14.8 : 8.6;
    const nearWin1B = sign < 0 ? -12.8 : 10.6;
    const nearWin2A = sign < 0 ? -10.6 : 12.8;
    const nearWin2B = sign < 0 ? -8.6 : 14.8;
    wallAlongXWithOpenings(
      xMin + wallT, xMax - wallT, nearWallZ, wallT, upperTop, secondCeilingBot,
      [
        {a: nearWin1A, b: nearWin1B, sill: upperTop + 1.02, head: upperTop + 2.38},
        {a: nearWin2A, b: nearWin2B, sill: upperTop + 1.02, head: upperTop + 2.38},
      ],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    boxRange(xMin + wallT, xMax - wallT, nearWallZ - wallT * 0.5, nearWallZ + wallT * 0.5, upperBot, upperTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});
    boxRange(xMin + wallT, xMax - wallT, nearWallZ - wallT * 0.5, nearWallZ + wallT * 0.5, secondCeilingBot, secondCeilingTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});

    // 面向对方院场的立面（西楼在 -5.2，东楼在 +5.2）
    const farWallZ = sign < 0 ? zMin + wallT * 0.5 : zMax - wallT * 0.5;
    const farDoorA = sign < 0 ? -14.2 : 11.4;
    const farDoorB = sign < 0 ? -11.4 : 14.2;
    wallAlongXWithOpenings(
      xMin + wallT, xMax - wallT, farWallZ, wallT, 0, upperBot,
      [{a: farDoorA, b: farDoorB, sill: 0, head: 2.52}],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    const farWin1A = sign < 0 ? -14.6 : 8.6;
    const farWin1B = sign < 0 ? -12.6 : 10.6;
    const farWin2A = sign < 0 ? -10.6 : 12.6;
    const farWin2B = sign < 0 ? -8.6 : 14.6;
    wallAlongXWithOpenings(
      xMin + wallT, xMax - wallT, farWallZ, wallT, upperTop, secondCeilingBot,
      [
        {a: farWin1A, b: farWin1B, sill: upperTop + 1.02, head: upperTop + 2.38},
        {a: farWin2A, b: farWin2B, sill: upperTop + 1.02, head: upperTop + 2.38},
      ],
      stoneCol, {skin: 'stone'}, {material: 'stone', style: 'building'}
    );
    boxRange(xMin + wallT, xMax - wallT, farWallZ - wallT * 0.5, farWallZ + wallT * 0.5, upperBot, upperTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});
    boxRange(xMin + wallT, xMax - wallT, farWallZ - wallT * 0.5, farWallZ + wallT * 0.5, secondCeilingBot, secondCeilingTop, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'trim'});

    // 二层木地板（按楼梯井精确开洞，确保上楼净空充足、绝不顶头穿模）
    // 西楼楼梯井：x ∈ [-18.4, -15.9], z ∈ [-2.16, +3.72]
    // 东楼楼梯井：x ∈ [+15.9, +18.4], z ∈ [-3.72, +2.16]
    const wellInnerX = sign < 0 ? -15.88 : 15.88;
    const wellOuterX = sign < 0 ? -18.40 : 18.40;
    const stairStartZ = sign < 0 ? 3.60 : -3.60;
    const stairDirZ = sign < 0 ? -1 : 1; // 西楼向 -Z 上楼，东楼向 +Z 上楼
    const stairEndZ = stairStartZ + stairDirZ * (P.stairSteps * P.stairRun); // ±2.16

    // 主厅二层木地板（楼梯井内侧整片区域，实弹不可穿透）
    const mainX0 = sign < 0 ? wellInnerX : xMin + wallT;
    const mainX1 = sign < 0 ? xMax - wallT : wellInnerX;
    boxRange(mainX0, mainX1, zMin + wallT, zMax - wallT, upperBot, upperTop, woodFloorCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});

    // 楼梯顶平台（楼梯井尽头至远侧墙之间，2.64m 宽敞转弯平台，实弹不可穿透）
    const topPadX0 = Math.min(wellOuterX, wellInnerX);
    const topPadX1 = Math.max(wellOuterX, wellInnerX);
    if (sign < 0) {
      boxRange(topPadX0, topPadX1, zMin + wallT, stairEndZ, upperBot, upperTop, woodFloorCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
      // 楼梯底端后方二层窄过道
      boxRange(topPadX0, topPadX1, stairStartZ + 0.16, zMax - wallT, upperBot, upperTop, woodFloorCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
    } else {
      boxRange(topPadX0, topPadX1, stairEndZ, zMax - wallT, upperBot, upperTop, woodFloorCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
      boxRange(topPadX0, topPadX1, zMin + wallT, stairStartZ - 0.16, upperBot, upperTop, woodFloorCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'woodFloor'});
    }

    // 室内宽木楼梯（16 级 × 0.18m × 0.36m，每级 walkSurface=true，玩家与 AI 均无需跳跃平滑登楼）
    const stairCx = (wellOuterX + wellInnerX) * 0.5;
    for (let i = 1; i <= P.stairSteps; i++) {
      const top = +(i * P.stairRise).toFixed(3);
      const bot = Math.max(0, +(top - 0.34).toFixed(3));
      const cz = stairStartZ + stairDirZ * ((i - 0.5) * P.stairRun);
      block(stairCx, cz, P.stairWidth, P.stairRun + 0.02, bot, top, i % 2 ? woodFloorCol : '#c6b092', {walkSurface: true, material: 'wood', style: 'ramp'}, {skin: 'woodFloor'});
    }
    // 省略纯视觉斜向楼梯扶手，保持楼梯净宽完整且让二层开放栏杆处的视觉、视线与实弹碰撞完全一致

    // 二层楼梯井开放式木栏杆（程序化立柱 + 顶部扶手，对齐 PC-2026-04-upper-reference.png，保持防误坠并与视野/弹道一致）
    const railX = wellInnerX - sign * 0.10;
    const endRailZ = sign < 0 ? stairStartZ + 0.16 : stairStartZ - 0.16;
    const railExtra = {material: 'wood', style: 'wall'};
    const railOpts = {skin: 'woodDark'};
    const railBot = upperTop + 0.84;
    const railTop = upperTop + 0.94;
    const postTop = upperTop + 0.98;
    const newelHalf = 0.07;
    const railHalf = 0.06;
    const balHalf = 0.045;

    // 三个端/转角木立柱（楼梯顶口、内侧转角、外墙端头）
    const stairPostZ = stairEndZ - stairDirZ * newelHalf;
    const wallPostX = wellOuterX - sign * newelHalf;
    boxRange(railX - newelHalf, railX + newelHalf, stairPostZ - newelHalf, stairPostZ + newelHalf, upperTop, postTop, woodDarkCol, railExtra, railOpts);
    boxRange(railX - newelHalf, railX + newelHalf, endRailZ - newelHalf, endRailZ + newelHalf, upperTop, postTop, woodDarkCol, railExtra, railOpts);
    boxRange(wallPostX - newelHalf, wallPostX + newelHalf, endRailZ - newelHalf, endRailZ + newelHalf, upperTop, postTop, woodDarkCol, railExtra, railOpts);

    // 侧边开放木栏：顶部连续木扶手（防站/蹲误坠）+ 等距竖向木立柱（立柱间完全镂空）
    const sideSpanA = stairPostZ - stairDirZ * newelHalf;
    const sideSpanB = endRailZ + stairDirZ * newelHalf;
    boxRange(railX - railHalf, railX + railHalf, sideSpanA, sideSpanB, railBot, railTop, woodDarkCol, railExtra, railOpts);
    const sideBays = 6;
    for (let k = 1; k < sideBays; k++) {
      const rz = sideSpanA + (sideSpanB - sideSpanA) * (k / sideBays);
      boxRange(railX - balHalf, railX + balHalf, rz - balHalf, rz + balHalf, upperTop, railBot, woodDarkCol, railExtra, railOpts);
    }

    // 端头开放木栏：顶部连续木扶手（防站/蹲误坠）+ 等距竖向木立柱（立柱间完全镂空）
    const endSpanA = wallPostX - sign * newelHalf;
    const endSpanB = railX + sign * newelHalf;
    boxRange(endSpanA, endSpanB, endRailZ - railHalf, endRailZ + railHalf, railBot, railTop, woodDarkCol, railExtra, railOpts);
    const endBays = 3;
    for (let k = 1; k < endBays; k++) {
      const rx = endSpanA + (endSpanB - endSpanA) * (k / endBays);
      boxRange(rx - balHalf, rx + balHalf, endRailZ - balHalf, endRailZ + balHalf, upperTop, railBot, woodDarkCol, railExtra, railOpts);
    }

    // 二层室内半隔断墙（还原 PC-2026-07-right 室内双门厅交火感，保留宽阔 2.4m 门洞 + 窗侧 3.0m 主道）
    const partZ = sign < 0 ? 1.80 : -1.80;
    const partX0 = sign < 0 ? -15.80 : 10.60;
    const partX1 = sign < 0 ? -10.60 : 15.80;
    const doorA = sign < 0 ? -14.20 : 11.80;
    const doorB = sign < 0 ? -11.80 : 14.20;
    wallAlongXWithOpenings(
      partX0, partX1, partZ, 0.28, upperTop, secondCeilingBot,
      [{a: doorA, b: doorB, sill: upperTop, head: upperTop + 2.40}],
      wallInCol, {skin: 'interior'}, {material: 'wood', style: 'wall'}
    );

    // 一层室内护墙木柱与掩体木箱（增加室内 CQB 层次）
    const midColX = sign < 0 ? -11.6 : 11.6;
    const midColZ = sign < 0 ? 0.6 : -0.6;
    block(midColX, midColZ, 0.55, 0.55, 0, upperBot, woodDarkCol, {material: 'stone', style: 'wall'}, {skin: 'woodDark'});
    crate(sign < 0 ? -13.6 : 13.6, sign < 0 ? 2.4 : -2.4, 1.10, 1.10, 0, 1.12);

    // 二层屋顶实体顶盖（阻断天空穿透与穿顶）
    boxRange(xMin, xMax, zMin, zMax, secondCeilingBot, secondCeilingTop, wallInCol, {material: 'stone', style: 'building'}, {skin: 'trim'});

    // 轻量化原创双坡灰瓦屋顶 + 阁楼老虎窗 + 石砌烟囱（位于 6.2m 以上，不可攀爬）
    const hCx = (xMin + xMax) * 0.5, hCz = (zMin + zMax) * 0.5;
    const hW = xMax - xMin, hD = zMax - zMin;
    const layers = [
      [0.42, 0.44, 0.2],
      [0.88, 0.44, 2.2],
      [1.34, 0.44, 4.2],
      [1.76, 0.38, 6.2],
      [2.10, 0.28, 8.2],
    ];
    for (const [dy, th, shrink] of layers) {
      put(hCx, secondCeilingTop + dy, hCz, hW - shrink + 0.4, th, hD + 0.4, slateCol, null, {skin: 'slate'});
    }
    // 屋脊石盖
    put(hCx, secondCeilingTop + 2.34, hCz, 0.65, 0.28, hD + 0.5, stoneTrim, null, {skin: 'trim'});
    // 三个阁楼老虎窗（视觉轮廓锚点）
    for (const dz of [-3.4, 0, 3.4]) {
      const dxDormer = -sign * 2.1;
      put(hCx + dxDormer, secondCeilingTop + 1.35, hCz + dz, 1.5, 1.2, 1.3, stoneCol, null, {skin: 'stone'});
      put(hCx + dxDormer, secondCeilingTop + 2.04, hCz + dz, 1.7, 0.28, 1.5, slateCol, null, {skin: 'slate'});
    }
    // 烟囱
    put(hCx + sign * 2.4, secondCeilingTop + 2.65, hCz - sign * 3.8, 1.15, 2.2, 1.15, stoneTrim, null, {skin: 'trim'});
    put(hCx + sign * 2.4, secondCeilingTop + 3.82, hCz - sign * 3.8, 1.35, 0.22, 1.35, '#595550', null, {skin: 'trim'});

    // 外墙底座石勒脚与二层外立面石腰线（仅贴合实体外墙外侧，避开一楼门洞、室内地坪与楼梯井）
    const plinthT = 0.09, plinthH = 0.48, plinthY = plinthH * 0.5;
    const beltT = 0.10, beltH = 0.18, beltY = upperTop - beltH * 0.5 - 0.01;
    const putStripX = (xa, xb, zFace, outZ, y, h, thick) => {
      const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
      if (x1 - x0 <= 0.01) return;
      block((x0 + x1) * 0.5, zFace + outZ * (thick * 0.5), x1 - x0, thick, y - h * 0.5, y + h * 0.5, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
    };
    const putStripZ = (za, zb, xFace, outX, y, h, thick) => {
      const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
      if (z1 - z0 <= 0.01) return;
      block(xFace + outX * (thick * 0.5), (z0 + z1) * 0.5, thick, z1 - z0, y - h * 0.5, y + h * 0.5, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
    };

    const nearExtZ = sign < 0 ? zMax : zMin;
    const nearOutZ = sign < 0 ? 1 : -1;
    const farExtZ = sign < 0 ? zMin : zMax;
    const farOutZ = sign < 0 ? -1 : 1;
    const outerExtX = sign < 0 ? xMin : xMax;
    const outerOutX = sign < 0 ? -1 : 1;
    const innerExtX = sign < 0 ? xMax : xMin;
    const innerOutX = sign < 0 ? 1 : -1;

    putStripX(xMin - plinthT, nearDoorA - 0.06, nearExtZ, nearOutZ, plinthY, plinthH, plinthT);
    putStripX(nearDoorB + 0.06, xMax + plinthT, nearExtZ, nearOutZ, plinthY, plinthH, plinthT);
    putStripX(xMin - plinthT, farDoorA, farExtZ, farOutZ, plinthY, plinthH, plinthT);
    putStripX(farDoorB, xMax + plinthT, farExtZ, farOutZ, plinthY, plinthH, plinthT);
    putStripZ(zMin, zMax, outerExtX, outerOutX, plinthY, plinthH, plinthT);
    putStripZ(zMin, -1.20, innerExtX, innerOutX, plinthY, plinthH, plinthT);
    putStripZ(1.20, zMax, innerExtX, innerOutX, plinthY, plinthH, plinthT);

    putStripX(xMin - beltT, xMax + beltT, nearExtZ, nearOutZ, beltY, beltH, beltT);
    putStripX(xMin - beltT, xMax + beltT, farExtZ, farOutZ, beltY, beltH, beltT);
    putStripZ(zMin, zMax, outerExtX, outerOutX, beltY, beltH, beltT);
    putStripZ(zMin, -P.spanHalfZ, innerExtX, innerOutX, beltY, beltH, beltT);
    putStripZ(P.spanHalfZ, zMax, innerExtX, innerOutX, beltY, beltH, beltT);
  }

  buildManorHouse(-1); // 西侧主楼
  buildManorHouse(1);  // 东侧主楼

  // =========================================================================
  // 2. 中央长跨结构（x ∈ [-7.0, +7.0], z ∈ [-2.2, +2.2]）
  //    - 上层：屋面分檐口 (2.70m) -> 主坡面 (2.88m) -> 低屋脊 (3.04m)，全长步行贯通，
  //            直连东西两楼二层百叶窗，与南北院场双斜板顺畅衔接。
  //    - 下层：地面通道 (y=0, 净高 2.52m~2.68m)，南北错位敞开入口 + 中段木板遮挡墙（可穿射）
  //            + 两侧直通东西主楼一层，彻底实现“上下分离、互不穿模”。
  // =========================================================================
  const spanLen = P.houseSpanX * 2; // 14.0m
  // 上层屋面三段平滑可行走踏面（最大级差 0.18m <= STEP=0.22m，全段对实弹不可穿透）
  boxRange(-P.houseSpanX, P.houseSpanX, -2.20, -1.15, eaveBot, eaveTop, spanRoofCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'spanRoof'});
  boxRange(-P.houseSpanX, P.houseSpanX, 1.15, 2.20, eaveBot, eaveTop, spanRoofCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'spanRoof'});
  boxRange(-P.houseSpanX, P.houseSpanX, -1.15, -0.45, upperBot, upperTop, spanRoofCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'spanRoof'});
  boxRange(-P.houseSpanX, P.houseSpanX, 0.45, 1.15, upperBot, upperTop, spanRoofCol, {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'}, {skin: 'spanRoof'});
  boxRange(-P.houseSpanX, P.houseSpanX, -0.45, 0.45, ridgeBot, ridgeTop, ridgeCol, {walkSurface: true, material: 'stone', penetrable: false, style: 'bridge'}, {skin: 'trim'});

  // 屋檐木椽压条（实体碰撞，且在院场斜板搭接口让开缺口避免顶脚与穿模）
  for (const sz of [-1, 1]) {
    const rampCx = sz * 4.40;
    const gapHalf = P.rampWidth * 0.5 + 0.04;
    boxRange(-P.houseSpanX - 0.1, rampCx - gapHalf, sz * 2.26 - 0.07, sz * 2.26 + 0.07, eaveBot, eaveBot + 0.16, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
    boxRange(rampCx + gapHalf, P.houseSpanX + 0.1, sz * 2.26 - 0.07, sz * 2.26 + 0.07, eaveBot, eaveBot + 0.16, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  }

  // 下层承重石柱（对齐实景 4 跨木壁石柱阵列：x = -3.5, 0, +3.5）
  for (const px of [-3.5, 0, 3.5]) {
    for (const sz of [-1, 1]) {
      block(px, sz * 1.98, 0.44, 0.42, 0, eaveBot, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
    }
  }
  // 下层错位半封木护墙（还原 PC-2026-09-return_f58/f88：
  //   南面 z=+1.98：西跨 x ∈ [-6.8, -3.72] 敞开通道！其余跨度为深木壁板（可穿射木质掩体，东端贴齐主楼墙面无墙角缝隙）
  //   北面 z=-1.98：东跨 x ∈ [+3.72, +6.8] 敞开通道！其余跨度为深木壁板（180° 对称，西端贴齐主楼墙面无墙角缝隙）
  //   中跨留有一道 1.6m 宽中央穿插门，使下层既防直穿出生线、又可在桥下双向穿梭交火）
  boxRange(-3.28, -0.82, 1.88, 2.08, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  boxRange(0.82, 3.28, 1.88, 2.08, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  boxRange(3.72, 7.00, 1.88, 2.08, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});

  boxRange(-7.00, -3.72, -2.08, -1.88, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  boxRange(-3.28, -0.82, -2.08, -1.88, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  boxRange(0.82, 3.28, -2.08, -1.88, 0, eaveBot, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});

  // 长跨下层中央木箱掩体（阻断下层直穿视野、提供近战拉扯掩体）
  crate(0, 0, 1.12, 1.12, 0, 1.18);

  // =========================================================================
  // 3. 南北院场双登高木斜板（180° 对称，还原 PC-2026-05-central-reference.png）
  //    南院斜板：x = +4.40, z = +7.60 (y=0) -> z = +2.20 (y=2.70)
  //    北院斜板：x = -4.40, z = -7.60 (y=0) -> z = -2.20 (y=2.70)
  // =========================================================================
  function buildCourtyardRamp(sign) {
    // sign = +1 南院 (+Z, x=+4.40)；sign = -1 北院 (-Z, x=-4.40)
    const rx = sign * 4.40;
    const baseZ = sign * (P.spanHalfZ + P.rampSteps * P.rampRun); // ±7.60
    const dirZ = -sign; // 朝中央长跨方向爬升
    const rampLen = Math.hypot(P.rampSteps * P.rampRun, eaveTop);
    const slopeAng = Math.atan2(eaveTop, P.rampSteps * P.rampRun) * (sign > 0 ? 1 : -1);

    // 碰撞采用平滑微阶梯 walkSurface（0.18m × 0.36m），下沿贴合斜板厚度消除下方空气墙
    for (let i = 1; i <= P.rampSteps; i++) {
      const top = +(i * P.rampRise).toFixed(3);
      const bot = Math.max(0, +(top - 0.32).toFixed(3));
      const cz = baseZ + dirZ * ((i - 0.5) * P.rampRun);
      solid(rx, cz, P.rampWidth, P.rampRun + 0.04, bot, top, {walkSurface: true, material: 'wood', style: 'ramp'});
    }
    const midZ = sign * (P.spanHalfZ + P.rampSteps * P.rampRun * 0.5);
    const qSlope = new T.Quaternion().setFromAxisAngle(axisX, slopeAng);
    put(rx, eaveTop * 0.5 - 0.06, midZ, P.rampWidth, 0.14, rampLen + 0.10, '#ded6c8', qSlope, {skin: 'ramp'});
    // 两侧木梁
    for (const sx of [-1, 1]) {
      put(rx + sx * (P.rampWidth * 0.48), eaveTop * 0.5 - 0.10, midZ, 0.12, 0.22, rampLen + 0.10, woodDarkCol, qSlope, {skin: 'woodDark'});
    }
    // 防滑横木条
    for (let i = 1; i < P.rampSteps; i++) {
      const cz = baseZ + dirZ * (i * P.rampRun);
      const cy = i * P.rampRise + 0.02;
      put(rx, cy, cz, P.rampWidth - 0.16, 0.04, 0.07, woodDarkCol, null, {skin: 'woodDark'});
    }
    // 斜板高段双木支撑柱（实体碰撞）
    for (const sx of [-1, 1]) {
      block(rx + sx * (P.rampWidth * 0.42), sign * 2.85, 0.14, 0.14, 0, eaveTop * 0.88, woodDarkCol, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
    }
  }
  buildCourtyardRamp(1);
  buildCourtyardRamp(-1);

  // 长跨外墙边标志性双灰钢垃圾箱/装备箱（还原 PC-2026-05-central & f58）
  for (const sign of [-1, 1]) {
    const dz = sign * 2.84;
    for (const dx of [0.45, 2.00]) {
      const bx = sign * dx;
      block(bx, dz, 1.32, 1.18, 0, 1.24, dumpsterMat, {material: 'metal', style: 'mid'});
      block(bx, dz, 1.38, 1.24, 1.24, 1.32, '#394147', {material: 'metal', style: 'mid'}, {noMap: true});
    }
  }

  // =========================================================================
  // 4. 双院战术掩体：原创轻量越野车轮廓 + 木箱群 + 出生石砌护墙
  // =========================================================================
  function buildUtilityVehicle(x, z, yaw) {
    const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    const localToWorld = (lx, lz) => [
      x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
      z + lz * Math.cos(yaw) - lx * Math.sin(yaw),
    ];
    // 车身下盘碰撞（车头/车尾高度 1.14m，可蹲伏或探头对枪）
    put(x, 0.72, z, 2.02, 0.84, 4.18, vehBodyMat, q);
    solid(x, z, 2.02, 4.18, 0, 1.14, {yaw, material: 'metal', style: 'mid'});
    // 驾驶舱中段碰撞（高度 1.90m，站姿完整掩体）
    const [cabX, cabZ] = localToWorld(0, -0.18);
    put(cabX, 1.50, cabZ, 1.88, 0.76, 2.05, vehCabMat, q);
    put(cabX, 1.48, cabZ, 1.92, 0.42, 1.86, vehGlassMat, q);
    solid(cabX, cabZ, 1.88, 2.05, 1.14, 1.90, {yaw, material: 'metal', style: 'mid'});
    // 前后保险杠与引擎盖格栅（实体金属碰撞）
    const [frontX, frontZ] = localToWorld(0, 2.14);
    const [rearX, rearZ] = localToWorld(0, -2.14);
    put(frontX, 0.50, frontZ, 2.06, 0.24, 0.18, ironMat, q);
    solid(frontX, frontZ, 2.06, 0.18, 0.38, 0.62, {yaw, material: 'metal', style: 'mid'});
    put(rearX, 0.50, rearZ, 2.06, 0.24, 0.18, ironMat, q);
    solid(rearX, rearZ, 2.06, 0.18, 0.38, 0.62, {yaw, material: 'metal', style: 'mid'});
    // 四只车轮（视觉）
    if (!headless) {
      const wheelRot = q.clone().multiply(new T.Quaternion().setFromAxisAngle(axisZ, Math.PI / 2));
      for (const lx of [-0.98, 0.98]) {
        for (const lz of [-1.32, 1.32]) {
          const [wx, wz] = localToWorld(lx, lz);
          const m = new T.Mesh(cyl, wheelMat);
          m.position.set(wx, 0.42, wz);
          m.scale.set(0.84, 0.34, 0.84);
          m.quaternion.copy(wheelRot);
          m.castShadow = true;
          m.receiveShadow = true;
          scene.add(m);
        }
      }
    }
  }

  // 南院越野车 + 伴生木箱堆（偏西中场，呼应 PC-2014-TD-cover & PC-2026-09-return）
  buildUtilityVehicle(-5.8, 10.1, 0.44);
  crate(-3.1, 11.1, 1.18, 1.18, 0, 1.18, 0.18);
  crate(-1.9, 10.6, 1.12, 1.12, 0, 1.12, 0.18);
  crate(-2.5, 10.9, 1.02, 1.02, 1.18, 1.02, 0.18);

  // 北院越野车 + 伴生木箱堆（180° 中心对称）
  buildUtilityVehicle(5.8, -10.1, 0.44 + Math.PI);
  crate(3.1, -11.1, 1.18, 1.18, 0, 1.18, 0.18);
  crate(1.9, -10.6, 1.12, 1.12, 0, 1.12, 0.18);
  crate(2.5, -10.9, 1.02, 1.02, 1.18, 1.02, 0.18);

  // 双院角落与斜板外侧经典木箱掩体
  for (const sign of [-1, 1]) {
    // 斜板脚外侧双层木箱（掩护登斜板与东/西楼门口交火）
    crate(sign * 8.4, sign * 8.4, 1.24, 1.24, 0, 1.22);
    crate(sign * 9.6, sign * 8.8, 1.12, 1.12, 0, 1.12);
    // 另一侧院角木箱组
    crate(-sign * 14.8, sign * 9.8, 1.22, 1.22, 0, 1.22);
    crate(-sign * 13.6, sign * 10.5, 1.12, 1.12, 0, 1.12);
    // 出口掩护单箱
    crate(sign * 13.8, sign * 13.6, 1.18, 1.18, 0, 1.18);
  }

  // =========================================================================
  // 5. 南北防堵家石砌院墙 + 广场护柱 + 外围边界墙（保证首帧零出生直视且 8v8 出门不拥堵）
  // =========================================================================
  for (const sign of [-1, 1]) {
    const wz = sign * P.spawnWallZ; // ±14.8
    const accent = sign > 0 ? '#2b5e7c' : '#8e3f2f';

    // 主遮蔽石墙 x ∈ [-10.8, +10.8]，高 4.10m（彻底遮蔽对侧二层窗与中央长跨屋顶向下俯视出生点）
    boxRange(-10.8, 10.8, wz - 0.38, wz + 0.38, 0, 4.10, stoneCol, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    block(0, wz, 22.0, 0.96, 4.10, 4.38, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
    // 石砌方垛柱（实体碰撞，杜绝出生院场墙角单向穿射！）
    for (const px of [-10.8, -4.5, 4.5, 10.8]) {
      block(px, wz, 1.12, 1.12, 0, 4.48, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
      block(px, wz, 1.32, 1.32, 4.48, 4.72, '#868074', {material: 'stone', style: 'wall'}, {skin: 'trim'});
    }
    // 阵营识别色带
    put(0, 3.15, wz - sign * 0.42, 5.2, 0.30, 0.08, accent, null, {noMap: true});
    put(0, 3.15, wz + sign * 0.42, 5.2, 0.30, 0.08, accent, null, {noMap: true});

    // 左右回折护翼墙（遮蔽斜向侧翼穿射出生点，保留左右各 7.0m 极宽广场双出口！）
    for (const sx of [-1, 1]) {
      const wingZ0 = sign > 0 ? wz : wz - 2.6;
      const wingZ1 = sign > 0 ? wz + 2.6 : wz;
      boxRange(sx * 10.8 - 0.38, sx * 10.8 + 0.38, wingZ0, wingZ1, 0, 3.90, stoneCol, {material: 'stone', style: 'wall'}, {skin: 'stone'});
      block(sx * 10.8, (wingZ0 + wingZ1) * 0.5, 0.96, 2.76, 3.90, 4.14, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'trim'});
    }

    // 南北外围高围墙（z = ±22.4）
    boxRange(-19.8, 19.8, sign * 22.0, sign * 22.8, 0, 5.4, stoneCol, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    put(0, 5.56, sign * 22.4, 40.0, 0.32, 1.04, stoneTrim, null, {skin: 'trim'});
  }
  // 东西外围院墙（在主楼之外的院场段围合：|z| ∈ [6.2, 22.4]）
  for (const sx of [-1, 1]) {
    boxRange(sx * 19.2, sx * 19.8, -22.4, 22.4, 0, 5.2, stoneCol, {material: 'stone', style: 'wall'}, {skin: 'stone'});
    put(sx * 19.5, 5.36, 0, 0.92, 0.32, 45.0, stoneTrim, null, {skin: 'trim'});
  }

  // =========================================================================
  // 6. 出生点配置（每侧 8 独立点位，支持 3v3 / 4v4 / 6v6 / 8v8）
  //    说明：旧版团竞出生点无实机证据，此为本项目安全防堵家设计方案。
  // =========================================================================
  const team0Spawns = [];
  const team1Spawns = [];
  const spawnLayout = [
    [-7.4, 18.2], [7.4, 18.2],
    [-3.6, 18.2], [3.6, 18.2],
    [-7.4, 20.4], [7.4, 20.4],
    [-3.6, 20.4], [3.6, 20.4],
  ];
  for (const [x, z] of spawnLayout) {
    // 初始朝向指向左右院门出口方向，出门即顺畅拐入双院
    const exitX = Math.sign(x) * 14.5;
    const exitZ = 18.0;
    team0Spawns.push({x, z, y: 0, yaw: Math.atan2(x - exitX, z - exitZ)});
    team1Spawns.push({x, z: -z, y: 0, yaw: Math.atan2(x - exitX, exitZ - z)});
  }
  const spawns = [team0Spawns, team1Spawns];
  const ffaSpawns = [
    {x: -7.4, z: 18.2, y: 0, yaw: 1.54, zone: 'S1'}, {x: 7.4, z: 18.2, y: 0, yaw: -1.54, zone: 'S2'},
    {x: -3.6, z: 20.4, y: 0, yaw: 1.54, zone: 'S3'}, {x: 3.6, z: 20.4, y: 0, yaw: -1.54, zone: 'S4'},
    {x: -7.4, z: -18.2, y: 0, yaw: 1.6, zone: 'N1'}, {x: 7.4, z: -18.2, y: 0, yaw: -1.6, zone: 'N2'},
    {x: -3.6, z: -20.4, y: 0, yaw: 1.6, zone: 'N3'}, {x: 3.6, z: -20.4, y: 0, yaw: -1.6, zone: 'N4'},
    {x: -15.2, z: 11.0, y: 0, yaw: 0, zone: 'SW'}, {x: 15.2, z: 11.0, y: 0, yaw: 0, zone: 'SE'},
    {x: -15.2, z: -11.0, y: 0, yaw: Math.PI, zone: 'NW'}, {x: 15.2, z: -11.0, y: 0, yaw: Math.PI, zone: 'NE'},
    {x: -5.2, z: 7.5, y: 0, yaw: 0, zone: 'MSW'}, {x: 5.2, z: -7.5, y: 0, yaw: Math.PI, zone: 'MNE'},
    {x: -10.4, z: 0.0, y: upperTop, yaw: -Math.PI / 2, zone: 'W2F'}, {x: 10.4, z: 0.0, y: upperTop, yaw: Math.PI / 2, zone: 'E2F'}
  ];

  // 高层穿插路径（与既有地图保持同一索引约定：vents[0] 为潜伏者 team=1 入口，vents[1] 为保卫者 team=0 入口）
  vents.push({
    entry: {x: -4.4, z: -8.6, y: 0},
    exit: {x: 4.4, z: 8.6, y: 0},
  });
  vents.push({
    entry: {x: 4.4, z: 8.6, y: 0},
    exit: {x: -4.4, z: -8.6, y: 0},
  });

  // AI 战术路网配置：三纵线（西楼/中跨/东楼）+ 双方架狙位（含二层窗与长跨屋顶）+ 高层转层锚点
  const ai = {
    lanes: [-12.2, 0.0, 12.2],
    bridgeY: upperTop,
    rotateSnipers: true,
    spawnZoneZ: [15.4, -15.4],
    snipers: [
      [
        {x: -8.6, y: upperTop, z: 0.0, yaw: -Math.PI / 2},   // 西楼二层窗对枪东楼二层窗
        {x: -9.6, y: upperTop, z: -3.9, yaw: 0},             // 西楼二层北窗俯射北院
        {x: 9.6, y: upperTop, z: -3.9, yaw: 0},              // 东楼二层北窗架点
        {x: 0.0, y: ridgeTop, z: 0.0, yaw: 0},               // 中央长跨屋脊压制北院
        {x: -5.2, y: 0, z: 6.4, yaw: 0},                     // 南院西侧长跨下口架点
      ],
      [
        {x: 8.6, y: upperTop, z: 0.0, yaw: Math.PI / 2},     // 东楼二层窗对枪西楼二层窗
        {x: 9.6, y: upperTop, z: 3.9, yaw: Math.PI},         // 东楼二层南窗俯射南院
        {x: -9.6, y: upperTop, z: 3.9, yaw: Math.PI},        // 西楼二层南窗架点
        {x: 0.0, y: ridgeTop, z: 0.0, yaw: Math.PI},         // 中央长跨屋脊压制南院
        {x: 5.2, y: 0, z: -6.4, yaw: Math.PI},               // 北院东侧长跨下口架点
      ],
    ],
    // 供 AI 主动转层的高层目标点（交替分布于西楼二层、东楼二层与中央长跨屋顶）
    upperAnchors: [
      {x: -10.4, y: upperTop, z: 0.0},
      {x: 10.4, y: upperTop, z: 0.0},
      {x: 0.0, y: ridgeTop, z: 0.0},
      {x: -11.2, y: upperTop, z: -3.2},
      {x: 11.2, y: upperTop, z: 3.2},
      {x: 3.0, y: upperTop, z: 0.8},
      {x: -10.4, y: upperTop, z: 3.8},
      {x: 10.4, y: upperTop, z: -3.8},
      {x: -3.0, y: upperTop, z: -0.8},
    ],
  };

  if (headless) {
    return {id: 'villa', bounds, spawns, ffaSpawns, solids, vents, ai, params: P};
  }

  // =========================================================================
  // 7. 3D 场景渲染：砂土院场、庄园远景（西侧海岸水面 + 周围石屋与松林）、室内暖光、天空
  // =========================================================================
  const floorW = bounds.maxX - bounds.minX;
  const floorD = bounds.maxZ - bounds.minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorMat = new T.MeshStandardMaterial({map: courtyardFloorSkin(solids, bounds, textures), roughness: 0.94});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 周边山坡地形 + 西侧远景水面（呼应斜俯视图一侧临水的山庄地形氛围）
  const outerGeo = new T.PlaneGeometry(460, 460);
  const outerMat = new T.MeshStandardMaterial({color: '#9c9278', roughness: 0.98});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outerGround = new T.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.24;
  scene.add(outerGround);

  const waterGeo = new T.PlaneGeometry(180, 320);
  const waterMat = new T.MeshStandardMaterial({color: '#346684', roughness: 0.28, metalness: 0.18});
  geometries.push(waterGeo);
  materials.set('__water__', waterMat);
  const water = new T.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(-112, -0.10, 0);
  scene.add(water);

  // 阵营与关键通道标识牌（原创简洁文字牌）
  function stencil(words, x, y, z, w, h, rotY = 0, paint = '#39464e') {
    const c = sheet(512, 128);
    c.fillStyle = '#2d2a24';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#ddd5c2';
    c.fillRect(6, 6, 500, 116);
    c.fillStyle = paint;
    c.fillRect(10, 10, 492, 108);
    c.fillStyle = '#f2ead8';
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
  stencil('01 / 保卫者院场', 0, 2.30, 15.22, 3.8, 0.84, 0, '#27526b');
  stencil('02 / 潜伏者院场', 0, 2.30, -15.22, 3.8, 0.84, Math.PI, '#823b2f');

  // 远景村落石屋与树冠轮廓（低多边形轻量批次）
  const backdropHouses = [
    [32, -16, 12, 9.0, 14], [33, 4, 13, 10.5, 16], [31, 22, 12, 8.6, 13],
    [-10, -34, 16, 9.6, 11], [12, -35, 18, 11.2, 12],
    [-11, 34, 17, 10.2, 11], [11, 35, 16, 9.4, 12],
  ];
  for (const [bx, bz, bw, bh, bd] of backdropHouses) {
    put(bx, bh * 0.5 - 0.1, bz, bw, bh, bd, '#aba596', null, {skin: 'stone'});
    put(bx, bh + 0.65, bz, bw + 0.6, 1.3, bd + 0.6, slateCol, null, {skin: 'slate'});
  }
  // 院外电线杆（呼应 PC-2026-03-side & f58 远景轮廓）
  for (const [px, pz] of [[-12, -25.5], [12, 25.5]]) {
    put(px, 6.4, pz, 0.24, 12.8, 0.24, woodDarkCol, null, {skin: 'woodDark'});
    put(px, 11.4, pz, 2.6, 0.16, 0.16, woodDarkCol, null, {skin: 'woodDark'});
    put(px, 10.5, pz, 2.2, 0.14, 0.14, woodDarkCol, null, {skin: 'woodDark'});
  }
  // 远景山丘与松林树冠
  const treeMat = new T.MeshStandardMaterial({color: '#465d43', roughness: 0.95});
  materials.set('__tree__', treeMat);
  const pineGeo = new T.ConeGeometry(3.2, 8.8, 6);
  geometries.push(pineGeo);
  for (const [tx, tz, sc] of [
    [25, -28, 1.1], [29, -22, 0.9], [28, 28, 1.2], [24, 33, 0.95],
    [-22, -32, 1.15], [4, -44, 1.3], [22, -40, 1.2], [-22, 32, 1.05], [4, 44, 1.25],
  ]) {
    const tMesh = new T.Mesh(pineGeo, treeMat);
    tMesh.position.set(tx, 4.1 * sc, tz);
    tMesh.scale.setScalar(sc);
    scene.add(tMesh);
  }

  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // 室内与中央长跨下层局部补光（确保一楼、楼梯间、二楼房间与桥下视野清晰不发黑）
  const indoorLights = [];
  for (const [lx, ly, lz, dist] of [
    [-12.2, 2.35, 0.4, 15],   // 西楼 1F
    [-12.2, 5.45, 0.4, 16],   // 西楼 2F
    [-17.1, 4.80, 0.6, 13],   // 西楼楼梯井
    [12.2, 2.35, -0.4, 15],   // 东楼 1F
    [12.2, 5.45, -0.4, 16],   // 东楼 2F
    [17.1, 4.80, -0.6, 13],   // 东楼楼梯井
    [0.0, 2.35, 0.0, 16],     // 中央长跨下层通道
  ]) {
    const pl = new T.PointLight(0xffe4bc, 3.0, dist, 1.35);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoorLights.push(pl);
  }

  // 天空与光照
  const sky = new T.Color('#bdd0df');
  scene.fog = new T.FogExp2(sky, 0.0038);
  scene.background = sky;

  const sun = new T.DirectionalLight(0xffefd6, 2.35);
  sun.position.set(-38, 52, -30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 140});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const hemi = new T.HemisphereLight(0xdff0ff, 0xb29e7d, 1.30);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(400, 32, 20);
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
        vec3 s = normalize(vec3(-.56, mix(.62, .18, dusk), -.44));
        float h = max(n.y, 0.0);
        float d = max(dot(n, s), 0.0);
        vec3 dayCol = mix(vec3(.82, .86, .88), vec3(.17, .48, .82), pow(h, .46));
        vec2 uv = n.xz / (h + .16) * 1.65;
        float cl = noise(uv) * .55 + noise(uv * 2.2) * .30 + noise(uv * 4.5) * .15;
        dayCol = mix(dayCol, vec3(.98, .97, .95), smoothstep(.50, .80, cl) * smoothstep(.04, .26, h) * .62);
        dayCol += vec3(.32, .22, .10) * pow(d, 9.0);
        dayCol += vec3(.98, .92, .76) * smoothstep(.9982, .9996, d);
        vec3 duskCol = mix(vec3(.86, .48, .28), vec3(.16, .18, .40), pow(h, .54));
        duskCol += vec3(.84, .38, .14) * pow(d, 6.0);
        duskCol += vec3(1.0, .68, .32) * smoothstep(.9978, .9995, d);
        gl_FragColor = vec4(mix(dayCol, duskCol, dusk), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  const fx = makeEffects(scene);

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff985c' : '#ffefd6');
    sun.intensity = late ? 1.82 : 2.35;
    sun.position.set(-38, late ? 20 : 52, -30);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#b69ec8' : '#dff0ff');
    hemi.groundColor.set(late ? '#7b5b44' : '#b29e7d');
    hemi.intensity = late ? 1.08 : 1.30;
    for (const pl of indoorLights) pl.intensity = late ? 3.8 : 3.0;
    sky.set(late ? '#c08262' : '#bdd0df');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0062 : 0.0038;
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
  }

  setTime('day');
  let lastTime = 0;
  function update(timeSeconds, dt) {
    dt = Number.isFinite(dt) ? dt : Math.max(0, Math.min(0.06, timeSeconds - lastTime));
    lastTime = timeSeconds;
    fx.update(dt);
  }

  function dispose() {
    if (sun.shadow && sun.shadow.map) sun.shadow.map.dispose();
    for (const child of [...scene.children]) {
      if (!preSceneChildren.has(child)) {
        scene.remove(child);
        if (child.traverse) {
          child.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
              if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
              else obj.material.dispose();
            }
          });
        }
      }
    }
    for (const g of geometries) g.dispose();
    for (const m of materials.values()) m.dispose();
    for (const tex of textures) tex.dispose();
    materials.clear();
    batches.clear();
    textures.length = 0;
    geometries.length = 0;
  }

  return {
    id: 'villa',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    params: P,
    // 斜俯视首页镜头，清晰呈现两片院场、东西双层主楼、中央长跨与斜板
    menuCamera: {pos: [-18.5, 16.5, 19.5], lookAt: [0.5, 2.4, -1.5]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
