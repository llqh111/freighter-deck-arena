import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// Shoot House（训练场）项目参数卡
// 尺寸按 MW2019 俯视长宽比、ISO 货柜 2.44m 宽、角色身高 1.74m 与引擎步高 0.22m 校准。
// 无官方米制图纸，不宣称 1:1。详见 docs/shoot-house-reference.md。
// 引擎轴向：+Z = 西 / Alpha Gate，-Z = 东 / Bravo Gate，+X = 北，-X = 南。
// ============================================================================
export const SHOOT_HOUSE_PARAMS = {
  bounds: {minX: -12.8, maxX: 12.8, minZ: -21.2, maxZ: 21.2},
  wallH: 4.35,
  wallT: 0.42,
  officeFloorBot: 2.70,
  officeFloorTop: 2.88,
  officeCeilBot: 5.72,
  officeCeilTop: 6.04,
  underpassHalf: 1.62,
  containerH: 2.59,
  containerW: 2.44,
  container20: 6.06,
  container40: 12.19,
  stairSteps: 16,
  stairRise: 0.18,
  stairRun: 0.36,
  stairWidth: 2.36,
  office: {x0: -2.85, x1: 5.55, z0: 5.55, z1: 12.75},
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
      ? `rgba(46,38,28,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(244,232,206,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 1 + r() * 2.2, 1 + r() * 2.2);
  }
}

function sandSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#c2ae86';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) {
    const px = r() * w, py = r() * h, rad = 18 + r() * 70;
    const g = c.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(168,142,96,.18)' : 'rgba(226,210,170,.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  grain(c, w, h, seed + 9, 6400, 0.10, 0.12);
  return canvasMap(c, textures, 8, 8);
}

function cinderSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#8d8880';
  c.fillRect(0, 0, w, h);
  const rows = 10, cols = 6, rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh, off = (row % 2) * cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const d = Math.floor((r() - 0.5) * 22);
      c.fillStyle = `rgb(${138 + d},${132 + d},${122 + d})`;
      c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      c.fillStyle = 'rgba(40,36,32,.35)';
      c.fillRect(x, y, cw, 2);
      c.fillRect(x, y, 2, rh);
    }
  }
  grain(c, w, h, seed + 3, 2800, 0.08, 0.08);
  return canvasMap(c, textures);
}

function corrugateSkin(seed, base, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 10) {
    c.fillStyle = 'rgba(255,255,255,.08)';
    c.fillRect(x, 0, 3, h);
    c.fillStyle = 'rgba(0,0,0,.16)';
    c.fillRect(x + 6, 0, 3, h);
  }
  for (let i = 0; i < 18; i++) {
    c.fillStyle = `rgba(92,48,28,${(0.05 + r() * 0.12).toFixed(3)})`;
    c.fillRect(r() * w, r() * h, 8 + r() * 28, 18 + r() * 50);
  }
  grain(c, w, h, seed + 5, 1800, 0.10, 0.08);
  return canvasMap(c, textures);
}

function plywoodSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#b08958';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    c.fillStyle = r() > 0.5 ? 'rgba(90,58,30,.12)' : 'rgba(230,196,140,.10)';
    c.fillRect(0, y, w, 30);
    c.fillStyle = 'rgba(50,32,16,.35)';
    c.fillRect(0, y, w, 2);
  }
  grain(c, w, h, seed + 11, 2200, 0.10, 0.09);
  return canvasMap(c, textures);
}

function rustSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#6a5344';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(140,62,32,.28)' : 'rgba(48,42,38,.22)';
    c.beginPath();
    c.ellipse(r() * w, r() * h, 8 + r() * 30, 6 + r() * 18, r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  grain(c, w, h, seed + 2, 1600, 0.12, 0.06);
  return canvasMap(c, textures);
}

function plankSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#8a6a45';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    c.fillStyle = r() > 0.5 ? 'rgba(240,214,170,.10)' : 'rgba(40,24,12,.12)';
    c.fillRect(0, y + 1, w, 30);
    c.fillStyle = 'rgba(28,18,10,.40)';
    c.fillRect(0, y, w, 2);
  }
  grain(c, w, h, seed + 7, 1800, 0.09, 0.08);
  return canvasMap(c, textures);
}

/**
 * COD MW2019 Shoot House 训练场团队竞技地图。
 * 三线：北货柜 / 中路办公楼下穿与中心 / 南废车场。办公楼二层可走楼梯上下。
 */
export function buildShootHouseWorld(scene) {
  const headless = !scene;
  const solids = [];
  const vents = [];
  const batches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);
  const P = SHOOT_HOUSE_PARAMS;
  const {bounds} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  geometries.push(cube, cyl);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);

  const sandTex = headless ? null : sandSkin(19, textures);
  const cinderTex = headless ? null : cinderSkin(41, textures);
  const blueTex = headless ? null : corrugateSkin(73, '#3d6d86', textures);
  const redTex = headless ? null : corrugateSkin(91, '#8a3a32', textures);
  const grayTex = headless ? null : corrugateSkin(107, '#8b9094', textures);
  const plyTex = headless ? null : plywoodSkin(131, textures);
  const rustTex = headless ? null : rustSkin(151, textures);
  const woodTex = headless ? null : plankSkin(173, textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'cinder';
    const key = `${col}_${skin}_${opts.metal || 0}_${opts.rough ?? 0.88}`;
    if (!materials.has(key)) {
      const mapTable = {
        sand: sandTex, cinder: cinderTex, blue: blueTex, red: redTex, gray: grayTex,
        ply: plyTex, rust: rustTex, wood: woodTex,
      };
      const m = new T.MeshStandardMaterial({
        color: col,
        map: mapTable[skin] || cinderTex,
        roughness: opts.rough ?? 0.88,
        metalness: opts.metal ?? 0.06,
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

  function boxRange(xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    const w = x1 - x0, d = z1 - z0;
    if (w <= 0.001 || d <= 0.001 || top <= bot + 0.001) return;
    block((x0 + x1) * 0.5, (z0 + z1) * 0.5, w, d, bot, top, col, extra, opts);
  }

  function wallX(x0, x1, z, thick, bot, top, openings, col, extra, opts) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = Math.min(x0, x1);
    const end = Math.max(x0, x1);
    const z0 = z - thick / 2, z1 = z + thick / 2;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(cur, op.a, z0, z1, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(op.a, op.b, z0, z1, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(op.a, op.b, z0, z1, op.head, top, col, extra, opts);
      cur = op.b;
    }
    if (cur < end - 0.01) boxRange(cur, end, z0, z1, bot, top, col, extra, opts);
  }

  function wallZ(z0, z1, x, thick, bot, top, openings, col, extra, opts) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = Math.min(z0, z1);
    const end = Math.max(z0, z1);
    const x0 = x - thick / 2, x1 = x + thick / 2;
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(x0, x1, cur, op.a, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(x0, x1, op.a, op.b, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(x0, x1, op.a, op.b, op.head, top, col, extra, opts);
      cur = op.b;
    }
    if (cur < end - 0.01) boxRange(x0, x1, cur, end, bot, top, col, extra, opts);
  }

  function crate(x, z, w, d, h, yaw = 0, base = 0) {
    const rot = yaw ? new T.Quaternion().setFromAxisAngle(axisY, yaw) : null;
    put(x, base + h / 2, z, w, h, d, '#c4a36a', rot, {skin: 'wood', rough: 0.9});
    solid(x, z, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  function container(x, z, length, alongZ, color, skin, y0 = 0) {
    const w = alongZ ? P.containerW : length;
    const d = alongZ ? length : P.containerW;
    block(x, z, w, d, y0, y0 + P.containerH, color, {material: 'metal', style: 'container', penetrable: false}, {skin, metal: 0.42, rough: 0.52});
  }

  function stairsAlongX(xStart, z, dir, baseY = 0) {
    const run = P.stairRun, rise = P.stairRise, n = P.stairSteps;
    for (let i = 0; i < n; i++) {
      const x = xStart + dir * (i + 0.5) * run;
      const top = baseY + (i + 1) * rise;
      const bot = Math.max(0, +(top - 0.34).toFixed(3));
      block(x, z, run + 0.02, P.stairWidth, bot, top, i % 2 ? '#b08958' : '#9a7548', {
        walkSurface: true, material: 'wood', style: 'ramp',
      }, {skin: 'wood'});
    }
    // Bridge the stairwell hole through to the interior floor. A short 1.15 m
    // pad left a >1 m unsupported gap at the south opening.
    const stairInner = xStart + dir * n * run;
    const landOuter = stairInner - dir * 0.04;
    const landInner = dir > 0 ? -0.38 : 3.08;
    const landX0 = Math.min(landOuter, landInner);
    const landX1 = Math.max(landOuter, landInner);
    const landX = (landX0 + landX1) * 0.5;
    block(landX, z, landX1 - landX0, P.stairWidth + 0.1, P.officeFloorBot, P.officeFloorTop, '#b08958', {
      walkSurface: true, material: 'wood', style: 'bridge', penetrable: false,
    }, {skin: 'wood'});
    return landX;
  }

  const cinder = '#b7b1a6';
  const cinderDark = '#8f8a80';
  const ply = '#c4a06a';
  const sandCol = '#cbb892';
  const wallExtra = {material: 'stone', style: 'wall', penetrable: false};
  const wallOpt = {skin: 'cinder'};
  const plyExtra = {material: 'wood', style: 'wall'};
  const plyOpt = {skin: 'ply'};

  // ----- 外围墙与出生袋形区 -----
  const {minX, maxX, minZ, maxZ} = bounds;
  const t = P.wallT, H = P.wallH;
  boxRange(minX, maxX, maxZ - t, maxZ, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(minX, maxX, minZ, minZ + t, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(minX, minX + t, minZ, maxZ, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(maxX - t, maxX, minZ, maxZ, 0, H, cinderDark, wallExtra, wallOpt);

  // Alpha / Bravo 出生遮蔽：三出口，避免开局对穿
  wallZ(16.15, 17.55, -7.4, 0.38, 0, 2.7, [], cinder, wallExtra, wallOpt);
  wallZ(16.15, 17.55, 7.4, 0.38, 0, 2.7, [], cinder, wallExtra, wallOpt);
  wallX(-6.6, -2.3, 16.35, 0.38, 0, 2.55, [], ply, plyExtra, plyOpt);
  wallX(2.3, 6.6, 16.35, 0.38, 0, 2.55, [], ply, plyExtra, plyOpt);
  crate(0, 16.55, 1.8, 0.7, 1.15);
  wallZ(-17.55, -16.15, -7.4, 0.38, 0, 2.7, [], cinder, wallExtra, wallOpt);
  wallZ(-17.55, -16.15, 7.4, 0.38, 0, 2.7, [], cinder, wallExtra, wallOpt);
  wallX(-6.6, -2.3, -16.35, 0.38, 0, 2.55, [], ply, plyExtra, plyOpt);
  wallX(2.3, 6.6, -16.35, 0.38, 0, 2.55, [], ply, plyExtra, plyOpt);
  crate(0, -16.55, 1.8, 0.7, 1.15);

  // 出生侧工作台（原版架枪点轮廓，非商标）
  block(-7.15, 18.85, 1.5, 0.62, 0, 0.92, '#8a6a45', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(7.15, -18.85, 1.5, 0.62, 0, 0.92, '#8a6a45', {material: 'wood', style: 'crate'}, {skin: 'wood'});

  // ----- 办公楼：西侧二层集装箱办公室 + 下层 Underpass -----
  const ox0 = P.office.x0, ox1 = P.office.x1, oz0 = P.office.z0, oz1 = P.office.z1;
  const ow = 0.26;
  const under = P.underpassHalf;
  const floorBot = P.officeFloorBot, floorTop = P.officeFloorTop;

  // 下层侧墙，中路留 Underpass
  wallZ(oz0, oz1, ox0, ow, 0, floorBot, [
    {a: 6.10, b: 8.60, sill: 0, head: 2.48},
    {a: 8.55, b: 10.05, sill: 0, head: 2.35},
  ], '#9aa0a4', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.35, rough: 0.55});
  wallZ(oz0, oz1, ox1, ow, 0, floorBot, [
    {a: 8.55, b: 10.05, sill: 0, head: 2.35},
    {a: 9.60, b: 12.10, sill: 0, head: 2.48},
  ], '#9aa0a4', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.35, rough: 0.55});
  wallX(ox0, ox1, oz0, ow, 0, floorBot, [
    {a: -under, b: under, sill: 0, head: 2.48},
  ], '#9aa0a4', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.35, rough: 0.55});
  wallX(ox0, ox1, oz1, ow, 0, floorBot, [
    {a: -under, b: under, sill: 0, head: 2.48},
  ], '#9aa0a4', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.35, rough: 0.55});

  // 二层楼板，西南 / 东北楼梯井留空
  const holeS = {x0: ox0 + 0.2, x1: ox0 + 2.35, z0: 6.05, z1: 8.65};
  const holeN = {x0: ox1 - 2.35, x1: ox1 - 0.2, z0: 9.55, z1: 12.15};
  function floorChunk(xa, xb, za, zb) {
    boxRange(xa, xb, za, zb, floorBot, floorTop, '#8a6a45', {
      walkSurface: true, material: 'wood', style: 'bridge', penetrable: false,
    }, {skin: 'wood'});
  }
  floorChunk(ox0 + ow, holeS.x1, oz0 + ow, holeS.z0);
  floorChunk(ox0 + ow, holeS.x1, holeS.z1, oz1 - ow);
  floorChunk(holeS.x1, ox1 - ow, oz0 + ow, holeN.z0);
  floorChunk(holeS.x1, holeN.x0, holeN.z0, holeN.z1);
  floorChunk(holeN.x0, ox1 - ow, holeN.z1, oz1 - ow);
  floorChunk(holeN.x1, ox1 - ow, holeN.z0, holeN.z1);

  // 二层外墙与窗洞
  const up0 = floorTop, up1 = P.officeCeilBot;
  wallZ(oz0, oz1, ox0, ow, up0, up1, [
    {a: 6.10, b: 8.60, sill: up0, head: up0 + 2.15},
    {a: 10.2, b: 11.9, sill: up0 + 1.02, head: up0 + 2.22},
  ], '#a8adb0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.32, rough: 0.55});
  wallZ(oz0, oz1, ox1, ow, up0, up1, [
    {a: 6.4, b: 8.1, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 9.60, b: 12.10, sill: up0, head: up0 + 2.15},
  ], '#a8adb0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.32, rough: 0.55});
  wallX(ox0, ox1, oz0, ow, up0, up1, [
    {a: -1.7, b: 0.3, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 2.4, b: 4.3, sill: up0 + 1.02, head: up0 + 2.22},
  ], '#a8adb0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.32, rough: 0.55});
  wallX(ox0, ox1, oz1, ow, up0, up1, [
    {a: -1.6, b: 0.4, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 2.5, b: 4.4, sill: up0 + 1.02, head: up0 + 2.22},
  ], '#a8adb0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.32, rough: 0.55});
  boxRange(ox0, ox1, oz0, oz1, P.officeCeilBot, P.officeCeilTop, '#6f7478', {
    material: 'metal', style: 'roof', penetrable: false,
  }, {skin: 'gray', metal: 0.28, rough: 0.6});

  // 办公室内隔断与家具（不堵楼梯井与主通道）
  wallZ(oz0 + 0.4, 8.9, 1.35, 0.16, floorTop, floorTop + 2.35, [
    {a: 6.7, b: 8.1, sill: floorTop, head: floorTop + 2.15},
  ], '#cfc6b4', {material: 'wood', style: 'wall'}, {skin: 'ply'});
  block(3.6, 7.3, 1.7, 0.72, floorTop, floorTop + 0.72, '#7a4a32', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(-1.3, 11.4, 1.5, 0.55, floorTop, floorTop + 0.78, '#5c4634', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(3.9, 11.5, 1.3, 0.18, floorTop + 0.9, floorTop + 1.85, '#d8d2c4', {material: 'wood', style: 'wall'}, {skin: 'ply'});

  // 南北外楼梯
  stairsAlongX(-8.55, 7.35, 1);
  stairsAlongX(11.25, 10.85, -1);

  // ----- 北线：Forklift / Containers / Back Alley -----
  container(9.70, 6.05, P.container20, true, '#4d7f96', 'blue');
  container(9.70, -4.05, P.container40, true, '#8a3f36', 'red');
  container(7.05, -8.55, P.container20, false, '#8b9094', 'gray');
  container(10.55, 15.15, 3.4, false, '#8a3f36', 'red');
  crate(6.3, 13.6, 1.3, 1.3, 1.15);
  crate(6.3, 12.2, 1.3, 1.3, 1.15);
  block(8.4, 14.55, 1.8, 0.85, 0, 1.35, '#6d6758', {material: 'stone', style: 'cover'}, {skin: 'cinder'});
  // 货柜缺口隔断，保留南北穿越与东西通道
  boxRange(6.15, 6.55, 1.4, 5.6, 0, 2.35, ply, plyExtra, plyOpt);
  boxRange(11.55, 12.15, -1.2, 2.4, 0, 2.55, cinder, wallExtra, wallOpt);
  crate(6.55, -1.6, 1.15, 1.15, 1.05, 0.2);
  crate(11.3, -12.4, 1.2, 1.2, 1.1);
  block(10.4, -14.7, 2.2, 0.55, 0, 1.25, cinder, wallExtra, wallOpt);

  // 叉车轮廓（原创盒体组合）
  block(8.15, 15.35, 1.15, 2.15, 0, 1.15, '#c4a03a', {material: 'metal', style: 'vehicle'}, {skin: 'rust', metal: 0.3});
  block(8.15, 16.35, 1.05, 0.7, 1.15, 2.05, '#3a3f42', {material: 'metal', style: 'vehicle'}, {skin: 'gray', metal: 0.4});
  block(8.15, 14.15, 0.18, 1.4, 0.15, 0.28, '#8a8f92', {material: 'metal', style: 'vehicle'}, {skin: 'gray', metal: 0.5});

  // ----- 南线：Courtyard / Junkyard / Shanty -----
  // 庭院烧毁卡车
  block(-9.15, 12.55, 2.05, 4.1, 0, 1.42, '#6a5344', {material: 'metal', style: 'vehicle'}, {skin: 'rust', metal: 0.28});
  crate(-10.6, 11.2, 1.2, 1.2, 1.05);
  block(-6.3, 11.0, 1.6, 0.7, 0, 1.15, cinder, wallExtra, wallOpt);

  // 废车场车辆
  function wreck(x, z, yaw, len = 4.1) {
    const rot = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    put(x, 0.62, z, 1.85, 1.24, len, '#7a5a48', rot, {skin: 'rust', metal: 0.3, rough: 0.7});
    solid(x, z, 1.85, len, 0, 1.28, {yaw, material: 'metal', style: 'vehicle'});
    put(x, 1.18, z, 1.7, 0.42, len * 0.42, '#3a4044', rot, {skin: 'gray', metal: 0.2, rough: 0.45});
    solid(x, z, 1.7, len * 0.42, 0.97, 1.39, {yaw, material: 'metal', style: 'vehicle'});
  }
  wreck(-8.7, -1.4, 0.55, 4.2);
  wreck(-6.4, -4.6, -0.7, 3.8);
  wreck(-10.3, -5.8, 0.25, 3.6);
  crate(-5.2, -2.2, 1.1, 1.1, 1.0, 0.4);

  // 直升机残骸：机身 + 尾梁 + 支架，原创低模轮廓
  block(-8.15, 1.55, 2.15, 5.4, 1.55, 3.35, '#6d736c', {material: 'metal', style: 'heli', penetrable: false}, {skin: 'gray', metal: 0.32, rough: 0.55});
  block(-8.15, 4.55, 0.72, 2.3, 2.15, 2.85, '#6d736c', {material: 'metal', style: 'heli'}, {skin: 'gray', metal: 0.32, rough: 0.55});
  block(-8.15, 1.55, 0.55, 0.55, 0, 1.55, '#5c615c', {material: 'metal', style: 'heli'}, {skin: 'gray', metal: 0.35});
  // Thin overhead rotor blades are visual-only: non-walkable decor, not gameplay cover.
  put(-8.15, 3.55, 1.55, 6.4, 0.08, 0.28, '#2c3130', null, {skin: 'gray', metal: 0.5, rough: 0.4});
  put(-8.15, 3.55, 1.55, 0.28, 0.08, 6.4, '#2c3130', null, {skin: 'gray', metal: 0.5, rough: 0.4});

  // 棚户区木屋：一间可进入，一间封闭掩体
  const shX0 = -11.9, shX1 = -7.3, shZ0 = -14.6, shZ1 = -10.3;
  wallZ(shZ0, shZ1, shX0, 0.22, 0, 2.55, [], ply, plyExtra, plyOpt);
  wallZ(shZ0, shZ1, shX1, 0.22, 0, 2.55, [{a: -13.3, b: -11.7, sill: 0, head: 2.15}], ply, plyExtra, plyOpt);
  wallX(shX0, shX1, shZ0, 0.22, 0, 2.55, [{a: -10.6, b: -9.1, sill: 1.05, head: 2.15}], ply, plyExtra, plyOpt);
  wallX(shX0, shX1, shZ1, 0.22, 0, 2.55, [], ply, plyExtra, plyOpt);
  boxRange(shX0, shX1, shZ0, shZ1, 2.55, 2.78, '#6d5438', {material: 'wood', style: 'roof'}, {skin: 'wood'});
  // East hut door needs >=0.64 m player diameter; previous west face left 0.49 m.
  boxRange(-6.35, -4.15, -14.4, -11.5, 0, 2.45, ply, plyExtra, plyOpt);
  crate(-9.4, -9.3, 1.15, 1.15, 1.05);
  block(-5.4, -8.6, 1.7, 0.7, 0, 1.2, cinder, wallExtra, wallOpt);

  // ----- 中路 Center / Main Street -----
  block(0.15, 0.2, 2.3, 2.3, 0, 1.18, '#b7a078', {material: 'stone', style: 'cover'}, {skin: 'sand'});
  crate(-2.35, 1.55, 1.05, 1.05, 1.05);
  crate(2.45, -1.45, 1.05, 1.05, 1.05, 0.3);
  // 轮胎堆
  for (const [tx, tz] of [[-1.7, -2.6], [1.9, 2.5], [4.9, -6.4], [-4.6, 4.8]]) {
    block(tx, tz, 1.15, 1.15, 0, 1.05, '#2a2c2e', {material: 'stone', style: 'cover'}, {skin: 'rust', rough: 0.95});
  }
  block(0.2, -8.7, 3.4, 0.7, 0, 1.22, cinder, wallExtra, wallOpt);
  block(-3.3, -10.4, 0.7, 2.6, 0, 1.35, cinder, wallExtra, wallOpt);
  boxRange(3.55, 5.35, -12.6, -8.8, 0, 2.5, ply, plyExtra, plyOpt);
  crate(2.2, -13.3, 1.2, 1.2, 1.1);

  // 东西向隔墙，保留三线与交叉口
  boxRange(-12.3, -10.6, 4.55, 4.95, 0, 2.6, cinder, wallExtra, wallOpt);
  boxRange(-12.3, -9.4, -8.15, -7.75, 0, 2.6, cinder, wallExtra, wallOpt);
  boxRange(10.7, 12.3, 5.15, 5.55, 0, 2.55, ply, plyExtra, plyOpt);
  boxRange(10.9, 12.3, -6.55, -6.15, 0, 2.55, ply, plyExtra, plyOpt);

  // 混凝土块与沙袋补充不规则掩体
  block(-3.8, 14.2, 1.5, 0.7, 0, 1.05, cinder, wallExtra, wallOpt);
  block(3.9, -15.1, 1.6, 0.7, 0, 1.05, cinder, wallExtra, wallOpt);
  crate(4.7, 4.4, 1.15, 1.15, 1.08, -0.25);
  crate(-4.9, -13.8, 1.1, 1.1, 1.02);

  // ----- 出生点：每队 8 个，间距足够 8v8 -----
  const team0Spawns = [];
  const team1Spawns = [];
  // Inner candidates sit behind the existing spawn screens so opposite bags
  // cannot trade standing-eye shots down mid. Outer slots stay put.
  const spawnLayout = [
    [-4.6, 19.15], [-3.15, 19.15], [3.15, 19.15], [4.6, 19.15],
    [-4.6, 20.25], [-3.15, 20.25], [3.15, 20.25], [4.6, 20.25],
  ];
  for (const [x, z] of spawnLayout) {
    team0Spawns.push({x, z, y: 0, yaw: 0});
    team1Spawns.push({x, z: -z, y: 0, yaw: Math.PI});
  }
  const spawns = [team0Spawns, team1Spawns];

  const ffaSpawns = [
    {x: -4.6, z: 19.15, y: 0, yaw: 0, zone: 'A1'},
    {x: 4.6, z: 19.15, y: 0, yaw: 0, zone: 'A2'},
    {x: -4.6, z: -19.15, y: 0, yaw: Math.PI, zone: 'B1'},
    {x: 4.6, z: -19.15, y: 0, yaw: Math.PI, zone: 'B2'},
    {x: 6.7, z: 15.3, y: 0, yaw: -1.2, zone: 'FL'},
    {x: -6.6, z: 15.2, y: 0, yaw: 1.2, zone: 'CY'},
    {x: 6.8, z: -14.8, y: 0, yaw: -1.8, zone: 'BA'},
    {x: -6.4, z: -15.2, y: 0, yaw: 2.2, zone: 'SH'},
    {x: 0.1, z: 3.4, y: 0, yaw: 0, zone: 'UP'},
    {x: 0.0, z: -3.6, y: 0, yaw: Math.PI, zone: 'MS'},
    {x: 6.4, z: 0.4, y: 0, yaw: -Math.PI / 2, zone: 'CT'},
    {x: -4.6, z: 0.8, y: 0, yaw: Math.PI / 2, zone: 'JY'},
    {x: 2.7, z: 9.4, y: P.officeFloorTop, yaw: Math.PI, zone: 'OF'},
    {x: 6.5, z: 8.6, y: 0, yaw: 0.4, zone: 'CN'},
    {x: -6.6, z: 9.6, y: 0, yaw: 0.2, zone: 'CW'},
    {x: 0.2, z: -11.6, y: 0, yaw: Math.PI, zone: 'ME'},
  ];

  // 真实可走侧翼：北货柜线、南废车线。不是管道传送。
  // 约定与旧图一致：vents[0] 给 team1，vents[1] 给 team0。
  vents.push({entry: {x: 6.55, z: -14.6, y: 0}, exit: {x: 6.55, z: 14.6, y: 0}});
  vents.push({entry: {x: -6.35, z: 14.8, y: 0}, exit: {x: -6.55, z: -15.15, y: 0}});

  const ai = {
    lanes: [-8.3, 0.0, 8.4],
    bridgeY: P.officeFloorTop,
    rotateSnipers: true,
    spawnZoneZ: [16.6, -16.6],
    snipers: [
      [
        {x: 0.1, y: 0, z: 14.4, yaw: 0},
        {x: 3.4, y: P.officeFloorTop, z: 6.4, yaw: 0},
        {x: -6.8, y: 0, z: 9.4, yaw: 0.3},
        {x: 5.15, y: 0, z: 14.7, yaw: -0.2},
      ],
      [
        {x: 0.1, y: 0, z: -14.4, yaw: Math.PI},
        {x: 2.4, y: P.officeFloorTop, z: 11.6, yaw: Math.PI},
        {x: 6.6, y: 0, z: -12.2, yaw: Math.PI},
        {x: -6.2, y: 0, z: -9.6, yaw: 2.6},
      ],
    ],
    upperAnchors: [
      {x: 1.3, y: P.officeFloorTop, z: 7.1},
      {x: 1.3, y: P.officeFloorTop, z: 11.2},
      {x: 3.6, y: P.officeFloorTop, z: 9.1},
      {x: -1.2, y: P.officeFloorTop, z: 9.1},
    ],
  };

  if (headless) {
    return {id: 'shoot-house', bounds, spawns, ffaSpawns, solids, vents, ai, params: P};
  }

  // ----- 渲染 -----
  const floorW = maxX - minX, floorD = maxZ - minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorMat = new T.MeshStandardMaterial({map: sandTex, roughness: 0.95});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const outerGeo = new T.PlaneGeometry(220, 220);
  const outerMat = new T.MeshStandardMaterial({color: '#b39a70', roughness: 0.98});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outer = new T.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.18;
  scene.add(outer);

  // 黄色观察栈桥：原版高处视察平台，本引擎无攀爬，只作远景轮廓，不参与碰撞
  const catwalkMat = new T.MeshStandardMaterial({color: '#d2b03a', roughness: 0.55, metalness: 0.28});
  materials.set('__catwalk__', catwalkMat);
  for (const z of [6.2, -6.4]) {
    const beam = new T.Mesh(cube, catwalkMat);
    beam.scale.set(24.4, 0.16, 1.15);
    beam.position.set(0, 6.55, z);
    scene.add(beam);
    for (const x of [-10.5, 10.5]) {
      const post = new T.Mesh(cube, catwalkMat);
      post.scale.set(0.18, 6.55, 0.18);
      post.position.set(x, 3.27, z);
      scene.add(post);
    }
  }

  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const indoor = [];
  for (const [lx, ly, lz, dist] of [
    [1.3, 1.35, 9.1, 12],
    [1.3, 4.35, 9.1, 14],
    [0.0, 1.4, 9.1, 10],
  ]) {
    const pl = new T.PointLight(0xffe2b8, 2.6, dist, 1.3);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoor.push(pl);
  }

  const sky = new T.Color('#c9d3d4');
  scene.fog = new T.FogExp2(sky, 0.0062);
  scene.background = sky;
  const sun = new T.DirectionalLight(0xffefd2, 2.42);
  sun.position.set(-28, 46, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -28, right: 28, top: 28, bottom: -28, near: 8, far: 120});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const hemi = new T.HemisphereLight(0xe7f1ff, 0xb79a72, 1.22);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(380, 28, 18);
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
        vec3 n=normalize(v);
        vec3 s=normalize(vec3(-.5, mix(.62,.2,dusk), .42));
        float h=max(n.y,0.0);
        float d=max(dot(n,s),0.0);
        vec3 dayCol=mix(vec3(.86,.84,.76), vec3(.22,.48,.78), pow(h,.46));
        vec2 uv=n.xz/(h+.16)*1.6;
        float cl=noise(uv)*.55+noise(uv*2.2)*.3+noise(uv*4.4)*.15;
        dayCol=mix(dayCol, vec3(.98,.96,.92), smoothstep(.52,.80,cl)*smoothstep(.04,.26,h)*.55);
        dayCol+=vec3(.34,.24,.10)*pow(d,9.0);
        vec3 duskCol=mix(vec3(.86,.48,.28), vec3(.16,.17,.38), pow(h,.54));
        gl_FragColor=vec4(mix(dayCol,duskCol,dusk),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  const fx = makeEffects(scene, {ambientExhaust: false});

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff9658' : '#ffefd2');
    sun.intensity = late ? 1.78 : 2.42;
    sun.position.set(-28, late ? 18 : 46, 22);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#b69ec8' : '#e7f1ff');
    hemi.groundColor.set(late ? '#7a5840' : '#b79a72');
    hemi.intensity = late ? 1.05 : 1.22;
    for (const pl of indoor) pl.intensity = late ? 3.4 : 2.6;
    sky.set(late ? '#c48462' : '#c9d3d4');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0074 : 0.0062;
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
    fx.setQuality?.(level);
  }

  setTime('day');
  let lastTime = 0;
  function update(timeSeconds, dt) {
    dt = Number.isFinite(dt) ? dt : Math.max(0, Math.min(0.06, timeSeconds - lastTime));
    lastTime = timeSeconds;
    fx.update(dt);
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
            if (obj.geometry && obj.geometry !== cube && obj.geometry !== cyl) obj.geometry.dispose();
            if (obj.material) {
              if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
              else obj.material.dispose();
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
    id: 'shoot-house',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    params: P,
    menuCamera: {pos: [-16.5, 18.5, 24.5], lookAt: [0.2, 1.8, 0.4]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
