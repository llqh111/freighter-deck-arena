import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// Nuketown（BO1 2010 布局目标）项目参数卡
// 无官方米制尺寸。比例由论文俯视/平面相对轮廓 + 校车估计长度 + 引擎角色
// HEIGHT=1.74 / RADIUS=0.32 / STEP=0.22 校准。不宣称 1:1。
// 坐标：原点=回车岛圆心；-Z=绿屋（team1）；+Z=黄屋（team0）；+X=东。
// ============================================================================
export const NUKE_PARAMS = {
  bounds: {minX: -17.4, maxX: 17.4, minZ: -34.2, maxZ: 34.2},
  culDeSacR: 9.35,
  sidewalkR: 10.55,
  roadHalfW: 3.55,
  parking: {x0: -17.15, x1: -10.55, z0: -4.35, z1: 4.35},
  groundY: 0,
  wallT: 0.28,
  floor1Ceil: 2.68,
  upperBot: 2.68,
  upperTop: 2.88,
  ceil2Bot: 5.52,
  ceil2Top: 5.78,
  eaveY: 5.92,
  ridgeY: 7.35,
  stairSteps: 16,
  stairRise: 0.18,
  stairRun: 0.34,
  stairWidth: 1.56,
  extStairRun: 0.28,
  extStairWidth: 1.26,
  doorW: 1.52,
  doorH: 2.18,
  winSill: 1.04,
  winHead: 2.28,
  fenceH: 1.16,
  privacyH: 1.88,
  bus: {len: 10.8, wid: 2.48, h: 3.08},
  truck: {len: 10.2, wid: 2.42, h: 3.22},
  houses: {
    green: {
      id: 'green',
      x0: -7.55, x1: 6.35, z0: -19.85, z1: -9.55,
      garage: {x0: -12.85, x1: -7.55, z0: -18.15, z1: -11.35},
      frontSign: 1,
      shiftX: 0.35,
    },
    yellow: {
      id: 'yellow',
      x0: -6.35, x1: 7.55, z0: 9.55, z1: 19.85,
      garage: {x0: 7.55, x1: 12.85, z0: 11.35, z1: 18.15},
      frontSign: -1,
      shiftX: -0.35,
    },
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

function grain(c, w, h, seed, count, darkAlpha = 0.10, lightAlpha = 0.10) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.48
      ? `rgba(42,36,28,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(255,248,232,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.8 + r() * 2.2, 0.8 + r() * 2.2);
  }
}

// 1950s 美式搭接木护墙板（带叠片底影、细微日晒褪色与混凝土踢脚底座）
function sidingSkin(seed, base, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const rows = 16, rowH = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * rowH;
    const g = c.createLinearGradient(0, y, 0, y + rowH);
    g.addColorStop(0, 'rgba(255,252,240,0.12)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.02)');
    g.addColorStop(1, 'rgba(24,20,16,0.28)');
    c.fillStyle = g;
    c.fillRect(0, y, w, rowH);
    c.fillStyle = 'rgba(22,18,14,0.34)';
    c.fillRect(0, y + rowH - 2, w, 2);
    for (let k = 0; k < 6; k++) {
      c.fillStyle = `rgba(255,255,255,${(0.02 + r() * 0.045).toFixed(3)})`;
      c.fillRect(r() * w, y + 3, 24 + r() * 52, 2);
    }
  }
  const wash = c.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, 'rgba(34,28,22,0.14)');
  wash.addColorStop(0.18, 'rgba(255,252,240,0.04)');
  wash.addColorStop(0.84, 'rgba(42,34,24,0.05)');
  wash.addColorStop(1, 'rgba(46,38,28,0.26)');
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, seed + 11, 3600, 0.07, 0.08);
  return canvasMap(c, textures, 2, 2);
}

// 沥青叠瓦屋面（带瓦片颗粒明暗与深色叠缝）
function shingleSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#4e4d4b';
  c.fillRect(0, 0, w, h);
  const rows = 14, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH, off = (row % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const sh = Math.floor((r() - 0.5) * 24);
      c.fillStyle = `rgb(${80 + sh},${78 + sh},${76 + sh})`;
      c.fillRect(x + off + 1, y + 1, 26, rowH - 2);
      c.fillStyle = 'rgba(255,250,242,0.08)';
      c.fillRect(x + off + 1, y + 1, 26, 2);
      c.fillStyle = 'rgba(18,16,14,0.44)';
      c.fillRect(x + off, y + rowH - 2, 28, 2);
      c.fillRect(x + off, y, 1.5, rowH);
    }
  }
  grain(c, w, h, seed + 5, 2000, 0.13, 0.08);
  return canvasMap(c, textures, 3, 3);
}

function plankSkin(seed, baseHex, textures, planks = 8) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  const pw = h / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * pw;
    c.fillStyle = r() > 0.5 ? 'rgba(248,228,196,0.10)' : 'rgba(30,20,12,0.12)';
    c.fillRect(0, y + 1, w, pw - 2);
    c.fillStyle = 'rgba(26,18,12,0.44)';
    c.fillRect(0, y, w, 2);
    for (let j = 0; j < 18; j++) {
      c.fillStyle = 'rgba(42,26,12,0.10)';
      c.fillRect(r() * w, y + 2 + r() * (pw - 4), 18 + r() * 44, 1);
    }
  }
  grain(c, w, h, seed + 29, 1800, 0.11, 0.07);
  return canvasMap(c, textures, 2, 2);
}

// 军用/杂物木箱纹理（带对角木框与钉头，对齐运输船工艺）
function crateSkin(seed, textures) {
  const c = sheet(256, 256), r = randomSource(seed);
  for (let k = 0; k < 8; k++) {
    c.fillStyle = `hsl(33,30%,${(44 + r() * 10).toFixed(1)}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#564432';
    c.fillRect(k * 32, 0, 2, 256);
  }
  c.strokeStyle = '#52412e'; c.lineWidth = 24; c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#9e815a'; c.lineWidth = 14; c.strokeRect(8, 8, 240, 240);
  c.beginPath(); c.moveTo(16, 232); c.lineTo(234, 16); c.stroke();
  grain(c, 256, 256, seed + 9, 1600, 0.11, 0.09);
  return canvasMap(c, textures);
}

// 砖砌烟囱纹理
function brickSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#9a8c7a';
  c.fillRect(0, 0, w, h);
  const rows = 12, cols = 6, rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh, off = (row % 2) * cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const d = Math.floor((r() - 0.5) * 26);
      c.fillStyle = `rgb(${152 + d},${88 + Math.floor(d * 0.7)},${66 + Math.floor(d * 0.6)})`;
      c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }
  grain(c, w, h, seed + 19, 1800, 0.10, 0.08);
  return canvasMap(c, textures, 2, 2);
}

// 复古 1950s 室内壁纸 + 护墙板
function interiorSkin(seed, wall, stripe, textures) {
  const w = 512, h = 512, c = sheet(w, h);
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
  // 细竖条复古壁纸纹
  c.fillStyle = stripe;
  for (let x = 0; x < w; x += 24) c.fillRect(x, 0, 6, 356);
  // 顶部白色石膏线
  c.fillStyle = '#f2ece0';
  c.fillRect(0, 0, w, 20);
  c.fillStyle = 'rgba(42,32,20,0.22)';
  c.fillRect(0, 20, w, 4);
  // 下部深木护墙板与压条
  c.fillStyle = '#6e4e34';
  c.fillRect(0, 356, w, 156);
  c.fillStyle = '#483220';
  c.fillRect(0, 356, w, 8);
  for (let x = 0; x < w; x += 64) {
    c.strokeStyle = '#4f3724';
    c.lineWidth = 3;
    c.strokeRect(x + 8, 374, 48, 122);
  }
  grain(c, w, h, seed, 2400, 0.07, 0.08);
  return canvasMap(c, textures, 2, 2);
}

// 外围荒漠砂土贴图（避免在非 paintTownFloor 画布调用 arc/ellipse）
function desertGroundSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#c8aa7a';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const px = r() * w, py = r() * h, rad = 24 + r() * 88;
    const g = c.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(164,126,76,0.18)' : 'rgba(232,210,168,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  grain(c, w, h, seed + 41, 6500, 0.10, 0.11);
  return canvasMap(c, textures, 14, 14);
}

// 1024x1024 烘培式小镇地面贴图（严格保持 1024x1024 与世界坐标圆，满足 verify-nuketown 断言）
function paintTownFloor(solids, bounds, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(808);
  const dx = bounds.maxX - bounds.minX, dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;

  // 1. 1950s 美式修剪条纹草坪
  c.fillStyle = '#537d3b';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 32; i++) {
    c.fillStyle = i % 2 ? 'rgba(104,148,62,0.18)' : 'rgba(42,74,28,0.14)';
    c.fillRect(i * (w / 32), 0, w / 32, h);
  }
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(96,138,56,0.30)' : 'rgba(38,68,24,0.24)';
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 4);
  }

  // 2. 回车岛人行道与沥青道路（严格世界圆：radius*sx, radius*sz）
  const P = NUKE_PARAMS;
  const fillWorldCircle = (radius, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(toX(0), toZ(0), radius * sx, radius * sz, 0, 0, Math.PI * 2);
    c.fill();
  };
  fillWorldCircle(P.sidewalkR, '#b4aea2');
  fillWorldCircle(P.culDeSacR, '#484b4f');

  // 西侧停车湾与进场车道沥青
  c.fillStyle = '#484b4f';
  c.fillRect(toX(P.parking.x0), toZ(P.parking.z0), (P.parking.x1 - P.parking.x0) * sx, (P.parking.z1 - P.parking.z0) * sz);
  c.fillRect(toX(P.parking.x1), toZ(P.parking.z0), -P.parking.x1 * sx, (P.parking.z1 - P.parking.z0) * sz);

  // 沥青碎石噪点与浅色车道标线
  for (let i = 0; i < 5500; i++) {
    const px = toX(-P.sidewalkR + r() * (P.sidewalkR * 2));
    const py = toZ(-P.sidewalkR + r() * (P.sidewalkR * 2));
    const wx = px / sx + bounds.minX, wz = py / sz + bounds.minZ;
    if (wx * wx + wz * wz <= P.culDeSacR * P.culDeSacR || (wx >= P.parking.x0 && wx <= P.parking.x1 && wz >= P.parking.z0 && wz <= P.parking.z1)) {
      const v = 54 + Math.floor(r() * 44);
      c.fillStyle = `rgba(${v},${v + 2},${v + 4},0.34)`;
      c.fillRect(px, py, 1.5 + r() * 2, 1.5 + r() * 2);
    }
  }
  // 停车湾白色车位线与道路双黄线
  c.fillStyle = 'rgba(232,226,204,0.62)';
  c.fillRect(toX(-16.6), toZ(-3.95), 5.6 * sx, 0.16 * sz);
  c.fillRect(toX(-16.6), toZ(3.79), 5.6 * sx, 0.16 * sz);
  c.fillStyle = 'rgba(222,184,74,0.62)';
  c.fillRect(toX(-16.4), toZ(-0.18), 7.2 * sx, 0.12 * sz);
  c.fillRect(toX(-16.4), toZ(0.06), 7.2 * sx, 0.12 * sz);

  // 3. 通往车库的混凝土车道 + 前门步石步道 + 后院露台地坪
  c.fillStyle = '#aba69a';
  // 绿屋车库车道（西侧）与黄屋车库车道（东侧）
  c.fillRect(toX(-13.4), toZ(-11.4), 6.0 * sx, 5.2 * sz);
  c.fillRect(toX(7.4), toZ(6.2), 6.0 * sx, 5.2 * sz);
  // 前门步石
  c.fillStyle = '#cbc3b0';
  c.fillRect(toX(-1.35), toZ(-P.sidewalkR - 0.15), 2.7 * sx, 1.5 * sz);
  c.fillRect(toX(-1.35), toZ(P.sidewalkR - 1.35), 2.7 * sx, 1.5 * sz);
  // 后院混凝土露台
  c.fillStyle = '#a49e90';
  c.fillRect(toX(-3.2), toZ(-22.2), 6.4 * sx, 2.4 * sz);
  c.fillRect(toX(-3.2), toZ(19.8), 6.4 * sx, 2.4 * sz);
  // 住宅室内木地板与车库水泥地
  for (const house of [P.houses.green, P.houses.yellow]) {
    c.fillStyle = '#8b7254';
    c.fillRect(toX(house.x0), toZ(house.z0), (house.x1 - house.x0) * sx, (house.z1 - house.z0) * sz);
    c.fillStyle = '#73706a';
    c.fillRect(toX(house.garage.x0), toZ(house.garage.z0), (house.garage.x1 - house.garage.x0) * sx, (house.garage.z1 - house.garage.z0) * sz);
  }

  // 4. 双方出生辅助识别线（淡蓝 / 淡红）
  c.fillStyle = 'rgba(56,122,158,0.34)';
  c.fillRect(toX(-7.5), toZ(22.9), 15 * sx, 0.34 * sz);
  c.fillStyle = 'rgba(168,72,54,0.34)';
  c.fillRect(toX(-7.5), toZ(-23.24), 15 * sx, 0.34 * sz);

  // 5. 贴地接触软阴影 AO（对齐 world.js deckSkin，支持旋转车辆与斜围栏）
  for (const b of solids.filter(s => s.bottom <= 0.05 && s.top >= 0.45 && !s.walkSurface)) {
    if (b.w > 30 || b.d > 40) continue; // 跳过外围隐形空气墙
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const ox = a * b.w * 0.5, oz = e * b.d * 0.5;
      return [toX(b.x + ox * cos + oz * sin), toZ(b.z + oz * cos - ox * sin)];
    });
    c.shadowColor = 'rgba(20,18,12,0.50)';
    c.shadowBlur = 9;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 3;
    c.fillStyle = 'rgba(26,24,18,0.30)';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }
  return canvasMap(c, textures);
}

/**
 * COD BO1 Nuketown 团队竞技地图模块。
 * headless（无 scene）与渲染分支共用同一套 solids。
 */
export function buildNuketownWorld(scene) {
  const headless = !scene;
  const solids = [];
  const vents = [];
  const batches = new Map();
  const cylBatches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);
  const P = NUKE_PARAMS;
  const {bounds, wallT, floor1Ceil, upperBot, upperTop, ceil2Bot, ceil2Top} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 14);
  geometries.push(cube, cyl);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);

  const greenTex = headless ? null : sidingSkin(101, '#41967e', textures);
  const yellowTex = headless ? null : sidingSkin(202, '#d8b74e', textures);
  const creamTex = headless ? null : sidingSkin(303, '#ded5c2', textures);
  const roofTex = headless ? null : shingleSkin(404, textures);
  const woodTex = headless ? null : plankSkin(505, '#8e6d47', textures, 8);
  const woodDarkTex = headless ? null : plankSkin(606, '#5c4430', textures, 8);
  const crateTex = headless ? null : crateSkin(616, textures);
  const brickTex = headless ? null : brickSkin(677, textures);
  const desertTex = headless ? null : desertGroundSkin(717, textures);
  const interiorGreenTex = headless ? null : interiorSkin(707, '#e2d7be', 'rgba(130,174,158,0.22)', textures);
  const interiorYellowTex = headless ? null : interiorSkin(808, '#eadbb4', 'rgba(204,174,98,0.24)', textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'cream';
    const r = Math.round((opts.rough ?? 0.88) * 10) / 10;
    const mVal = Math.round((opts.metal ?? 0.04) * 10) / 10;
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${mVal}_${r}_${opts.emissive || ''}`;
    if (!materials.has(key)) {
      const mapTable = {
        green: greenTex, yellow: yellowTex, cream: creamTex, roof: roofTex,
        wood: woodTex, woodDark: woodDarkTex, crate: crateTex, brick: brickTex,
        interiorG: interiorGreenTex, interiorY: interiorYellowTex,
      };
      const cfg = {
        color: col,
        map: opts.noMap ? null : (mapTable[skin] || creamTex),
        roughness: r,
        metalness: mVal,
      };
      if (opts.emissive) {
        cfg.emissive = new T.Color(opts.emissive);
        cfg.emissiveIntensity = opts.emissiveIntensity ?? 1.25;
      }
      materials.set(key, new T.MeshStandardMaterial(cfg));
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

  function putCyl(x, y, z, diam, height, color, quat = null, opts = {}) {
    if (headless) return;
    const m = mat(color, opts);
    if (!cylBatches.has(m)) cylBatches.set(m, []);
    unit.position.set(x, y, z);
    unit.scale.set(diam, height, diam);
    unit.quaternion.identity();
    if (quat) unit.quaternion.copy(quat);
    unit.updateMatrix();
    cylBatches.get(m).push(unit.matrix.clone());
  }

  function putEuler(x, y, z, w, h, d, color, rx, ry, rz, opts = {}) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    put(x, y, z, w, h, d, color, q, opts);
  }

  function beam(a, b, r, color, depth = r, opts = {noMap: true, rough: 0.55, metal: 0.35}) {
    if (headless) return;
    const v = new T.Vector3(...b).sub(new T.Vector3(...a));
    const len = v.length();
    if (len < 1e-4) return;
    put(
      (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5,
      r, len, depth, color,
      new T.Quaternion().setFromUnitVectors(axisY, v.normalize()),
      opts,
    );
  }

  function windowFrame(x, y, z, w, h, alongX, opts) {
    const t = 0.07, d = 0.08;
    const frameExtra = {material: 'wood', style: 'trim'};
    const addFrame = (px, py, pz, pw, ph, pd) => {
      put(px, py, pz, pw, ph, pd, '#f2ead8', null, opts);
      solid(px, pz, pw, pd, py - ph * 0.5, py + ph * 0.5, frameExtra);
    };
    if (alongX) {
      addFrame(x, y + h * 0.5, z, w + t, t, d);
      addFrame(x, y - h * 0.5, z, w + t, t, d);
      addFrame(x - w * 0.5, y, z, t, h, d);
      addFrame(x + w * 0.5, y, z, t, h, d);
      addFrame(x, y, z, t * 0.7, h, d * 0.7);
    } else {
      addFrame(x, y + h * 0.5, z, d, t, w + t);
      addFrame(x, y - h * 0.5, z, d, t, w + t);
      addFrame(x, y, z - w * 0.5, d, h, t);
      addFrame(x, y, z + w * 0.5, d, h, t);
      addFrame(x, y, z, d * 0.7, h, t * 0.7);
    }
  }

  function solid(x, z, w, d, bottom, top, extra = {}) {
    solids.push({x, z, w, d, bottom, top, ...extra});
  }

  function block(x, z, w, d, bot, top, col, extra = {}, opts = {}) {
    put(x, (bot + top) / 2, z, w, top - bot, d, col, extra.yaw ? new T.Quaternion().setFromAxisAngle(axisY, extra.yaw) : null, opts);
    solid(x, z, w, d, bot, top, extra);
  }

  function boxRange(xa, xb, za, zb, bot, top, col, extra = {}, opts = {}) {
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    const w = x1 - x0, d = z1 - z0;
    if (w <= 0.001 || d <= 0.001 || top <= bot + 0.001) return;
    block((x0 + x1) * 0.5, (z0 + z1) * 0.5, w, d, bot, top, col, extra, opts);
  }

  function wallAlongXWithOpenings(x0, x1, zCenter, thick, bot, top, openings, col, opts, extra) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = Math.min(x0, x1);
    const end = Math.max(x0, x1);
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(cur, op.a, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(op.a, op.b, zCenter - thick / 2, zCenter + thick / 2, op.head, top, col, extra, opts);
      cur = op.b;
    }
    if (cur < end - 0.01) boxRange(cur, end, zCenter - thick / 2, zCenter + thick / 2, bot, top, col, extra, opts);
  }

  function wallAlongZWithOpenings(z0, z1, xCenter, thick, bot, top, openings, col, opts, extra) {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    let cur = Math.min(z0, z1);
    const end = Math.max(z0, z1);
    for (const op of sorted) {
      if (op.a > cur + 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, cur, op.a, bot, top, col, extra, opts);
      if (op.sill > bot + 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, bot, op.sill, col, extra, opts);
      if (op.head < top - 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, op.a, op.b, op.head, top, col, extra, opts);
      cur = op.b;
    }
    if (cur < end - 0.01) boxRange(xCenter - thick / 2, xCenter + thick / 2, cur, end, bot, top, col, extra, opts);
  }

  function stairsAlongZ(cx, zStart, dir, width, steps, rise, run, baseY, col, opts) {
    for (let i = 1; i <= steps; i++) {
      const top = +(baseY + i * rise).toFixed(3);
      const bot = Math.max(0, +(top - 0.32).toFixed(3));
      const cz = zStart + dir * ((i - 0.5) * run);
      block(cx, cz, width, run + 0.02, bot, top, col, {walkSurface: true, material: 'wood', style: 'ramp'}, opts);
      put(cx, top + 0.008, cz - dir * (run * 0.44), width - 0.06, 0.016, 0.045, '#ead8b4', null, {noMap: true, rough: 0.7});
    }
  }

  function stairsAlongX(cz, xStart, dir, width, steps, rise, run, baseY, col, opts) {
    const halfW = width * 0.5;
    for (let i = 1; i <= steps; i++) {
      const top = +(baseY + i * rise).toFixed(3);
      const bot = Math.max(0, +(top - 0.32).toFixed(3));
      const cx = xStart + dir * ((i - 0.5) * run);
      block(cx, cz, run + 0.02, width, bot, top, col, {walkSurface: true, material: 'wood', style: 'ramp'}, opts);
      put(cx - dir * (run * 0.44), top + 0.008, cz, 0.045, 0.016, width - 0.06, '#efe2c4', null, {noMap: true, rough: 0.7});
      if (i % 4 === 2) {
        for (const dz of [-halfW + 0.04, halfW - 0.04]) {
          put(cx, top + 0.46, cz + dz, 0.055, 0.92, 0.055, '#f2ead8', null, {noMap: true, rough: 0.8});
        }
      }
    }
    const endX = xStart + dir * (steps * run);
    // 外楼梯斜向木纵梁、白色护栏扶手与底部支撑木柱
    for (const dz of [-halfW + 0.04, halfW - 0.04]) {
      beam([xStart, baseY + 0.14, cz + dz], [endX, baseY + steps * rise + 0.06, cz + dz], 0.07, '#6d4e34', 0.15);
      beam([xStart, baseY + 0.98, cz + dz], [endX, baseY + steps * rise + 0.92, cz + dz], 0.055, '#f2ead8', 0.055);
      beam([xStart, baseY + 0.56, cz + dz], [endX, baseY + steps * rise + 0.50, cz + dz], 0.032, '#e2d8c4', 0.032);
    }
    for (const frac of [0.48, 0.88]) {
      const px = xStart + dir * steps * run * frac;
      const py = baseY + steps * rise * frac - 0.18;
      for (const dz of [-halfW + 0.10, halfW - 0.10]) {
        put(px, py * 0.5, cz + dz, 0.11, py, 0.11, '#7a5a3c', null, {skin: 'woodDark'});
      }
    }
  }

  const wallExtra = {material: 'stone', style: 'wall'};
  const woodExtra = {material: 'wood', style: 'wall'};
  const floorExtra = {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'};

  function buildHouse(H) {
    const green = H.id === 'green';
    const siding = green ? '#d7efe6' : '#f2e2a4';
    const shutterCol = green ? '#27594b' : '#7b4c28';
    const skin = green ? 'green' : 'yellow';
    const inSkin = green ? 'interiorG' : 'interiorY';
    const inCol = green ? '#efe6d4' : '#f4e7c2';
    const opts = {skin};
    const inOpts = {skin: inSkin};
    const woodOpts = {skin: 'wood'};
    const trimOpt = {noMap: true, rough: 0.78};
    const x0 = H.x0, x1 = H.x1, z0 = H.z0, z1 = H.z1;
    const frontZ = H.frontSign > 0 ? z1 : z0;
    const backZ = H.frontSign > 0 ? z0 : z1;
    const cx = (x0 + x1) * 0.5;
    const doorA = cx - P.doorW * 0.5, doorB = cx + P.doorW * 0.5;
    const win1A = x0 + 1.15, win1B = win1A + 1.55;
    const win2A = x1 - 2.70, win2B = win2A + 1.55;
    const backDoorA = cx - P.doorW * 0.5, backDoorB = cx + P.doorW * 0.5;
    const garage = H.garage;
    const gcx = (garage.x0 + garage.x1) * 0.5;
    const gcz = (garage.z0 + garage.z1) * 0.5;
    const garageDoorZ0 = gcz - 1.45, garageDoorZ1 = gcz + 1.45;
    const houseGarageX = green ? x0 : x1;
    const garageOuterX = green ? garage.x0 : garage.x1;
    const garageFrontZ = green ? garage.z1 : garage.z0;
    const garageBackZ = green ? garage.z0 : garage.z1;

    // 1F 外墙
    wallAlongXWithOpenings(x0, x1, frontZ, wallT, 0, floor1Ceil, [
      {a: doorA, b: doorB, sill: 0, head: P.doorH},
      {a: win1A, b: win1B, sill: P.winSill, head: P.winHead},
      {a: win2A, b: win2B, sill: P.winSill, head: P.winHead},
    ], siding, opts, wallExtra);
    wallAlongXWithOpenings(x0, x1, backZ, wallT, 0, floor1Ceil, [
      {a: backDoorA, b: backDoorB, sill: 0, head: P.doorH},
      {a: win1A, b: win1B, sill: P.winSill, head: P.winHead},
      {a: win2A, b: win2B, sill: P.winSill, head: P.winHead},
    ], siding, opts, wallExtra);
    const sideDoorA = green ? z0 + 1.35 : z1 - 1.35 - P.doorW;
    wallAlongZWithOpenings(z0, z1, green ? x1 : x0, wallT, 0, floor1Ceil, [
      {a: sideDoorA, b: sideDoorA + P.doorW, sill: 0, head: P.doorH},
      {a: (z0 + z1) * 0.5 - 0.7, b: (z0 + z1) * 0.5 + 0.7, sill: P.winSill, head: P.winHead},
    ], siding, opts, wallExtra);
    wallAlongZWithOpenings(z0, z1, houseGarageX, wallT, 0, floor1Ceil, [
      {a: gcz - 0.85, b: gcz + 0.85, sill: 0, head: P.doorH},
    ], inCol, inOpts, wallExtra);

    // 车库三面墙，朝街开门
    wallAlongZWithOpenings(garage.z0, garage.z1, garageOuterX, wallT, 0, 2.72, [
      {a: garageDoorZ0, b: garageDoorZ1, sill: 0, head: 2.42},
    ], siding, opts, wallExtra);
    wallAlongXWithOpenings(garage.x0, garage.x1, garageFrontZ, wallT, 0, 2.72, [], siding, opts, wallExtra);
    wallAlongXWithOpenings(garage.x0, garage.x1, garageBackZ, wallT, 0, 2.72, [
      {a: gcx - 0.7, b: gcx + 0.7, sill: P.winSill, head: P.winHead},
    ], siding, opts, wallExtra);
    boxRange(garage.x0, garage.x1, garage.z0, garage.z1, 2.72, 2.92, '#cfc6b4', {material: 'stone', style: 'wall'}, {skin: 'cream'});
    // 车库白色檐口压边与顶盖
    put(gcx, 2.94, gcz, (garage.x1 - garage.x0) + 0.34, 0.14, (garage.z1 - garage.z0) + 0.34, '#f2ead8', null, trimOpt);
    // 卷起车库门扇（保留 2.90x2.42 可走净空，满足 verify-nuketown 断言）
    const doorX = garageOuterX + (green ? -0.05 : 0.05);
    put(doorX, 2.30, gcz, 0.10, 0.20, 2.62, '#f2ead8', null, woodOpts);
    put(doorX, 2.18, gcz, 0.08, 0.06, 2.58, '#d8c8a0', null, woodOpts);
    put(doorX, 1.21, garageDoorZ0 - 0.05, 0.06, 2.42, 0.08, '#cfc6b0', null, trimOpt);
    put(doorX, 1.21, garageDoorZ1 + 0.05, 0.06, 2.42, 0.08, '#cfc6b0', null, trimOpt);
    solid(doorX, gcz, 0.10, 2.62, 2.20, 2.40, {material: 'wood', style: 'trim'});
    solid(doorX, gcz, 0.08, 2.58, 2.15, 2.21, {material: 'wood', style: 'trim'});
    for (const trackZ of [garageDoorZ0 - 0.05, garageDoorZ1 + 0.05]) solid(doorX, trackZ, 0.06, 0.08, 0, 2.42, {material: 'metal', style: 'trim'});

    // 室内隔墙：前厅 / 厨餐 / 后厅，留门洞
    const midZ = (z0 + z1) * 0.5;
    const splitZ = green ? midZ + 0.35 : midZ - 0.35;
    const stairX = green ? 4.65 : -5.25;
    const kitchenDoor = cx + (green ? -2.35 : 2.35);
    wallAlongXWithOpenings(x0 + wallT, x1 - wallT, splitZ, 0.18, 0, floor1Ceil, [
      {a: kitchenDoor - 0.9, b: kitchenDoor + 0.9, sill: 0, head: P.doorH},
      {a: stairX - P.stairWidth * 0.5 - 0.08, b: stairX + P.stairWidth * 0.5 + 0.08, sill: 0, head: floor1Ceil},
    ], inCol, inOpts, wallExtra);
    const partX = green ? x1 - 2.62 : x0 + 2.62;
    wallAlongZWithOpenings(
      green ? z0 + wallT : splitZ, green ? splitZ : z1 - wallT,
      partX, 0.18, 0, floor1Ceil,
      [{a: (green ? z0 : splitZ) + 1.1, b: (green ? z0 : splitZ) + 1.1 + P.doorW, sill: 0, head: P.doorH}],
      inCol, inOpts, wallExtra,
    );

    // Kitchen worktop and cabinets. Keep the garage crossing clear.
    const counterX = green ? x0 + .64 : x1 - .64;
    const counterZ = backZ + H.frontSign * 2.05;
    block(counterX,counterZ,.84,3.35,0,.88,green ? '#a44439' : '#628980',woodExtra,woodOpts);
    block(counterX,counterZ,.92,3.42,.88,.96,'#f4e5ce',wallExtra,{skin:'cream'});
    block(counterX,counterZ,.65,3.35,1.78,2.56,'#a58159',woodExtra,woodOpts);
    for (const offset of [-1.25,-.43,.43,1.25])
      put(counterX + H.frontSign*.43,.48,counterZ + offset,.035,.71,.74,'#e0bd85',null,woodOpts);

    // 室内楼梯
    const stairDir = green ? 1 : -1;
    const stairStart = green ? z0 + 1.15 : z1 - 1.15;
    stairsAlongZ(stairX, stairStart, stairDir, P.stairWidth, P.stairSteps, P.stairRise, P.stairRun, 0, '#c4a57a', woodOpts);
    const stairEnd = stairStart + stairDir * (P.stairSteps * P.stairRun);

    // 2F 楼板，楼梯井开洞（限幅至室内墙净宽，杜绝黄屋西侧反序重叠伸出外墙）
    const well0 = Math.min(stairStart, stairEnd) - 0.10;
    const well1 = Math.max(stairStart, stairEnd) + 0.10;
    const wellX0 = Math.max(x0 + wallT, stairX - P.stairWidth * 0.5 - 0.36);
    const wellX1 = Math.min(x1 - wallT, stairX + P.stairWidth * 0.5 + 0.36);
    if (wellX0 > x0 + wallT + 0.01) boxRange(x0 + wallT, wellX0, z0 + wallT, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
    if (wellX1 < x1 - wallT - 0.01) boxRange(wellX1, x1 - wallT, z0 + wallT, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
    if (green) {
      boxRange(wellX0, wellX1, well1, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
      boxRange(wellX0, wellX1, z0 + wallT, well0, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
    } else {
      boxRange(wellX0, wellX1, z0 + wallT, well0, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
      boxRange(wellX0, wellX1, well1, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
    }

    // 2F 外墙与窗
    wallAlongXWithOpenings(x0, x1, frontZ, wallT, upperTop, ceil2Bot, [
      {a: win1A, b: win1B, sill: upperTop + P.winSill, head: upperTop + P.winHead},
      {a: win2A, b: win2B, sill: upperTop + P.winSill, head: upperTop + P.winHead},
      {a: doorA, b: doorB, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    wallAlongXWithOpenings(x0, x1, backZ, wallT, upperTop, ceil2Bot, [
      {a: backDoorA, b: backDoorB, sill: upperTop, head: upperTop + P.doorH},
      {a: win1A, b: win1B, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    wallAlongZWithOpenings(z0, z1, houseGarageX, wallT, upperTop, ceil2Bot, [
      {a: gcz - 0.7, b: gcz + 0.7, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    boxRange(x0, x1, z0, z1, ceil2Bot, ceil2Top, '#cfc6b4', {material: 'stone', penetrable: false, style: 'wall'}, {skin: 'cream'});

    // 2F 隔墙
    wallAlongXWithOpenings(x0 + wallT, x1 - wallT, splitZ, 0.18, upperTop, ceil2Bot, [
      {a: cx - 0.85, b: cx + 0.85, sill: upperTop, head: upperTop + P.doorH},
      {a: stairX - P.stairWidth * 0.5 - 0.08, b: stairX + P.stairWidth * 0.5 + 0.08, sill: upperTop, head: ceil2Bot},
    ], inCol, inOpts, wallExtra);

    // Fig. 13-36/37: rear stairs lead to a deck and the second room.
    const sideX = green ? x1 : x0;
    const sideOut = H.frontSign;
    const extZ = backZ - sideOut * 1.05;
    const deckEnd = sideX + sideOut * 1.28;
    const extStartX = deckEnd + sideOut * P.stairSteps * P.extStairRun;
    stairsAlongX(extZ, extStartX, -sideOut, P.extStairWidth, P.stairSteps, P.stairRise, P.extStairRun, 0, '#b08958', woodOpts);
    wallAlongZWithOpenings(z0, z1, sideX, wallT, upperTop, ceil2Bot, [
      {a: midZ - .75, b: midZ + .75, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    const edge = backZ - sideOut * 2.1;
    const balcZ0 = Math.min(edge,backZ), balcZ1 = Math.max(edge,backZ);
    const balcX0 = green ? backDoorA - 1.25 : deckEnd;
    const balcX1 = green ? deckEnd : backDoorB + 1.25;
    boxRange(balcX0, balcX1, balcZ0, balcZ1, upperBot, upperTop, '#b08958', floorExtra, woodOpts);
    for (const x of [balcX0+.12,balcX1-.12]) {
      block(x,edge,.17,.17,0,upperTop,'#f0e6d2',woodExtra,trimOpt);
    }
    boxRange(balcX0,balcX1,edge-.05,edge+.05,upperTop,upperTop+.93,'#f0e6d2',woodExtra,trimOpt);

    // 双坡屋顶 + 白色檐口封板 + 封闭山墙三角端头（消除空洞感）
    const roofCol = '#52504c';
    const roofOpts = {skin: 'roof'};
    const houseW = (x1 - x0) + 0.85, houseD = (z1 - z0) + 0.85;
    const midZHouse = (z0 + z1) * 0.5;
    const pitch = 0.36;
    const slope = houseD * 0.54;
    putEuler(cx, P.eaveY + 0.64, midZHouse - houseD * 0.23, houseW, 0.14, slope, roofCol, -pitch, 0, 0, roofOpts);
    putEuler(cx, P.eaveY + 0.64, midZHouse + houseD * 0.23, houseW, 0.14, slope, roofCol, pitch, 0, 0, roofOpts);
    put(cx, P.eaveY + 1.24, midZHouse, houseW * 0.98, 0.14, 0.24, '#3e3c39', null, roofOpts);
    boxRange(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, ceil2Top, P.eaveY + 0.12, roofCol, {material: 'stone', style: 'wall'}, roofOpts);
    // 白色檐口封板、层间腰线与四角竖向白色包角木饰条
    put(cx, P.eaveY + 0.04, z0 - 0.24, houseW, 0.18, 0.10, '#f4ede0', null, trimOpt);
    put(cx, P.eaveY + 0.04, z1 + 0.24, houseW, 0.18, 0.10, '#f4ede0', null, trimOpt);
    put(cx, upperTop - 0.06, frontZ + H.frontSign * 0.15, (x1 - x0) + 0.16, 0.14, 0.06, '#f4ede0', null, trimOpt);
    put(cx, upperTop - 0.06, backZ - H.frontSign * 0.15, (x1 - x0) + 0.16, 0.14, 0.06, '#f4ede0', null, trimOpt);
    for (const cornerX of [x0, x1]) {
      for (const cornerZ of [z0, z1]) {
        put(cornerX, ceil2Top * 0.5, cornerZ, 0.34, ceil2Top + 0.08, 0.34, '#f4ede0', null, trimOpt);
      }
    }
    // 真实三角山墙封闭面（严丝合缝贴于双坡屋顶下缘，绝不穿模）
    if (!headless) {
      const halfSpan = (z1 - z0) * 0.5 - 0.05;
      const apexY = P.eaveY + 1.18;
      const baseY = P.eaveY + 0.02;
      const gableGeo = new T.BufferGeometry();
      const verts = [];
      for (const gx of [x0 + 0.04, x1 - 0.04]) {
        const s = gx === x0 + 0.04 ? -1 : 1;
        verts.push(
          gx, baseY, midZHouse - halfSpan,
          gx, baseY, midZHouse + halfSpan,
          gx, apexY, midZHouse,
          gx, baseY, midZHouse + halfSpan,
          gx, baseY, midZHouse - halfSpan,
          gx, apexY, midZHouse,
        );
        void s;
      }
      gableGeo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      gableGeo.computeVertexNormals();
      geometries.push(gableGeo);
      const gableMesh = new T.Mesh(gableGeo, mat(siding, {noMap: true, rough: 0.86}));
      gableMesh.castShadow = true;
      gableMesh.receiveShadow = true;
      scene.add(gableMesh);
    }

    // 窗户木框（含碰撞中挺，严格保持 verify-four-map-occlusion 断言）+ 紧贴实墙的装饰百叶窗
    const fy1 = (0 + P.winSill + P.winHead) * 0.5;
    const fy2 = upperTop + (P.winSill + P.winHead) * 0.5;
    const wh = P.winHead - P.winSill;
    for (const wz of [frontZ, backZ]) {
      windowFrame((win1A + win1B) * 0.5, fy1, wz, win1B - win1A, wh, true, opts);
      windowFrame((win2A + win2B) * 0.5, fy1, wz, win2B - win2A, wh, true, opts);
      windowFrame((win1A + win1B) * 0.5, fy2, wz, win1B - win1A, wh, true, opts);
    }
    windowFrame((win2A + win2B) * 0.5, fy2, frontZ, win2B - win2A, wh, true, opts);
    // 紧贴外墙实墙体的 1950s 百叶窗饰板（外移仅 0.03m，位于实墙面外侧，不挡窗洞）
    const shZ = frontZ + H.frontSign * (wallT * 0.5 + 0.025);
    for (const [wa, wb] of [[win1A, win1B], [win2A, win2B]]) {
      for (const wy of [fy1, fy2]) {
        put(wa - 0.24, wy, shZ, 0.34, wh + 0.06, 0.04, shutterCol, null, trimOpt);
        put(wb + 0.24, wy, shZ, 0.34, wh + 0.06, 0.04, shutterCol, null, trimOpt);
      }
    }

    // 红砖烟囱与烟囱帽
    const chimX = green ? x1 - 1.3 : x0 + 1.3;
    const chimZ = backZ + (green ? 0.8 : -0.8);
    block(chimX, chimZ, 0.55, 0.55, ceil2Top, P.ridgeY + 0.4, '#b8765a', wallExtra, {skin: 'brick'});
    put(chimX, P.ridgeY + 0.46, chimZ, 0.68, 0.10, 0.68, '#d4cabe', null, trimOpt);
    put(chimX, P.ridgeY + 0.62, chimZ, 0.26, 0.24, 0.26, '#8e5540', null, trimOpt);

    // 前门廊（带白色门廊柱、挑檐饰板、暖光门廊灯与门前踏步）
    const porchZ = frontZ + (green ? 0.85 : -0.85);
    block(doorA - 0.15, porchZ, 0.16, 0.16, 0, 2.35, '#f4ede0', woodExtra, trimOpt);
    block(doorB + 0.15, porchZ, 0.16, 0.16, 0, 2.35, '#f4ede0', woodExtra, trimOpt);
    put(cx, 2.42, porchZ, P.doorW + 1.1, 0.12, 1.5, '#f4ede0', null, trimOpt);
    put(cx, 2.52, porchZ, P.doorW + 1.24, 0.08, 1.62, roofCol, null, roofOpts);
    solid(cx, porchZ, P.doorW + 1.1, 1.5, 2.36, 2.48, {material: 'wood', style: 'trim'});
    // 门廊暖灯与室内吸顶灯（视觉发光灯罩）
    put(cx, 2.32, porchZ, 0.24, 0.10, 0.24, '#fff6dc', null, {noMap: true, emissive: '#ffdf9a', emissiveIntensity: 1.5});
    put(cx, floor1Ceil - 0.06, midZ, 0.62, 0.06, 0.62, '#fff4d6', null, {noMap: true, emissive: '#ffe4a8', emissiveIntensity: 1.3});
    put(cx, ceil2Bot - 0.06, midZ, 0.62, 0.06, 0.62, '#fff4d6', null, {noMap: true, emissive: '#ffe4a8', emissiveIntensity: 1.3});

    return {cx, frontZ, backZ, stairX, stairStart, stairDir, stairEnd, extZ, balcX0, balcX1, balcZ0, balcZ1, gcx, gcz, garageOuterX};
  }

  const greenInfo = buildHouse(P.houses.green);
  const yellowInfo = buildHouse(P.houses.yellow);

  // 白色尖桩栅栏（折线轮廓，保持碰撞不变，增加立柱与上下横档层次）
  function picketRun(x0, z0, x1, z1, h = P.fenceH) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const yaw = Math.atan2(dx, dz);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    block(cx, cz, 0.10, len, 0, h, '#f2eee4', {yaw, material: 'wood', style: 'wall'}, {noMap: true, rough: 0.84});
    if (!headless) {
      const n = Math.max(2, Math.round(len / 0.26));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = x0 + dx * t, pz = z0 + dz * t;
        put(px, h + 0.05, pz, 0.06, 0.11, 0.06, '#faf6ee', null, {noMap: true, rough: 0.82});
      }
      put(cx, h * 0.80, cz, 0.12, 0.06, len, '#e6e0d2', q, {noMap: true, rough: 0.84});
      put(cx, h * 0.25, cz, 0.12, 0.06, len, '#e6e0d2', q, {noMap: true, rough: 0.84});
    }
  }
  function privacyRun(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const yaw = Math.atan2(dx, dz);
    block((x0 + x1) * 0.5, (z0 + z1) * 0.5, 0.14, len, 0, P.privacyH, '#c4a06a', {yaw, material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  }

  // 外轮廓：北绿后院 → 西侧 → 停车湾 → 南黄后院 → 东侧
  // Offset rear lots, stepped street mouth and angled shoulders (Fig. 13-34, NTS).
  const fence = [
    [-9,-33.7],[1,-33.7],[1,-31.9],[12.7,-30],[15.6,-22],[14,-18],
    [12,-9],[10,-7],[15.5,-4],[16.6,.4],[13,6.6],[14.9,10],[15.8,18.4],
    [16.6,28],[3,31],[3,33.7],[-9,33.7],[-13.8,23],[-14,15],[-11,7],
    [-9.5,4.5],[-17.1,4.5],[-17.1,-4.5],[-10.2,-4.5],[-11,-7.6],
    [-15.9,-10],[-16.5,-18.4],[-13.6,-20],[-14.1,-24],[-11.2,-25],
  ];
  for (let i=0;i<fence.length;i++) privacyRun(...fence[i],...fence[(i+1)%fence.length]);
  // Rear utility sheds and staggered garden screens.
  for (const sign of [-1,1]) {
    const shedX = sign * 8.6;
    block(shedX,sign*27.2,3.15,3.2,0,2.48,'#a1ae94',woodExtra,{skin:sign>0?'yellow':'green'});
    block(shedX,sign*27.2,3.48,3.54,2.48,2.68,'#564e48',woodExtra,{skin:'roof'});
    block(shedX,sign*25.56,1.65,.08,0,2.26,'#b8ac94',woodExtra,{skin:'wood'});
    privacyRun(-sign*11.7,sign*25.7,-sign*7.9,sign*25.7);
    picketRun(-sign*7.9,sign*25.7,-sign*7.9,sign*29.4);
  }

  // 院内隔栏
  privacyRun(-12.9, -18.3, -12.9, -20.8);
  privacyRun(12.9, 18.3, 12.9, 20.8);
  picketRun(-7.4, -9.35, -2.1, -9.35);
  picketRun(2.1, -9.35, 6.2, -9.35);
  picketRun(-6.2, 9.35, -2.1, 9.35);
  picketRun(2.1, 9.35, 7.4, 9.35);
  privacyRun(6.5, -19.6, 9.6, -19.6);
  picketRun(13.6, -19.6, 13.6, -16.8);

  // 车辆：高精复古校车 / 红白搬家货车 / 1950s 美式轿车（货厢分段碰撞）
  const qWheelRot = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2);
  function vehicle(x, z, yaw, len, wid, h, body, cabin, extra = {}) {
    const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    const c = Math.cos(yaw), n = Math.sin(yaw);
    const along = (lx, lz) => [x + lx * c + lz * n, z + lz * c - lx * n];
    // Build the cargo shell before the headless exit. Each opening is shared by
    // the renderer, navigation and weapon rays, including the lowered rear ramp.
    if (extra.kind === 'truck') {
      const half = len / 2;
      const panel = (u, v, w, d, lo, hi, color, walkSurface = false) => {
        const [px, pz] = along(u, v);
        block(px, pz, w, d, lo, hi, color, {yaw, walkSurface, material: 'metal', style: 'vehicle'},
          {noMap: true, metal: .18, rough: .48});
      };
      panel(0, 0, wid, len, 0, .54, '#363a3e', true);
      const [cabX, cabZ] = along(0, len * .33);
      solid(cabX, cabZ, wid * .94, len * .28, .54, h * .80 + .05, {yaw, material: 'metal', style: 'vehicle'});
      panel(0, half - 2.94, wid, .12, .54, h - .13, body);
      panel(0, -1.5, wid * 1.01, len - 3, h - .13, h, '#b4b8bc');
      for (const side of [-1, 1]) {
        const u = side * (wid / 2 - .06);
        for (const [v, d] of [[-3.7, 2.8], [.91, 2.38]]) {
          panel(u, v, .12, d, .54, h - .13, body);
          const [bx, bz] = along(u + side * .065, v);
          put(bx, h * .60, bz, .016, h * .16, d - .015, '#96322e', q, {noMap: true, metal: .18});
        }
        panel(u, -1.29, .12, 2.02, 2.69, h - .13, body);
        for (let i = 1; i <= 2; i++)
          panel(side * (wid / 2 + .95 - i * .38), -1.29, .38, 1.95, 0, .18 * i, '#64594e', true);
      }
      for (let i = 1; i <= 3; i++)
        panel(0, -half - 1.4 + i * .4, 2, .4, 0, i * .18, '#776753', true);
    } else solid(x, z, wid, len, 0, h, {yaw, material: extra.material || 'metal', style: 'vehicle'});
    if (headless) return;
    const chrome = {noMap: true, rough: 0.25, metal: 0.75};
    const glass = {noMap: true, rough: 0.22, metal: 0.35};
    const paint = {noMap: true, rough: 0.45, metal: 0.18};

    if (extra.kind === 'bus') {
      // 下车身与黑色防擦条
      put(x, h * 0.40, z, wid, h * 0.56, len * 0.94, body, q, paint);
      put(x, h * 0.28, z, wid * 1.03, 0.11, len * 0.92, '#222426', q, {noMap: true, rough: 0.7});
      put(x, h * 0.54, z, wid * 1.03, 0.08, len * 0.92, '#222426', q, {noMap: true, rough: 0.7});
      // 上部连续窗带 + 竖向窗柱
      put(x, h * 0.77, z, wid * 0.95, h * 0.34, len * 0.88, '#1b262c', q, glass);
      for (let i = -4; i <= 4; i++) {
        const [px, pz] = along(0, i * (len * 0.095));
        put(px, h * 0.77, pz, wid * 0.98, h * 0.36, 0.14, body, q, paint);
      }
      // 车顶弧盖、安全逃生窗与警示黄灯
      put(x, h * 0.96, z, wid * 0.92, 0.14, len * 0.90, body, q, paint);
      put(x, h * 1.01, z, wid * 0.42, 0.08, 0.85, '#cfd4d8', q, {noMap: true, rough: 0.4, metal: 0.4});
      // 前脸格栅、镀铬保险杠与车灯
      const [fx, fz] = along(0, len * 0.48);
      put(fx, h * 0.36, fz, wid * 0.72, h * 0.26, 0.10, '#2a2e30', q, {noMap: true, metal: 0.5});
      put(fx, h * 0.18, fz, wid * 1.04, 0.18, 0.18, '#b8bec2', q, chrome);
      for (const lx of [-wid * 0.34, wid * 0.34]) {
        const [hx, hz] = along(lx, len * 0.49);
        put(hx, h * 0.36, hz, 0.26, 0.22, 0.08, '#fff2c8', q, {noMap: true, emissive: '#ffdf92', emissiveIntensity: 0.7});
        put(hx, h * 0.92, hz, 0.22, 0.14, 0.08, '#e85834', q, {noMap: true, emissive: '#ff4a24', emissiveIntensity: 0.8});
      }
      const [rx, rz] = along(0, -len * 0.48);
      put(rx, h * 0.18, rz, wid * 1.04, 0.18, 0.18, '#b8bec2', q, chrome);
    } else if (extra.kind === 'truck') {
      // 红色复古驾驶室
      const [cxCab, czCab] = along(0, len * 0.33);
      put(cxCab, h * 0.46, czCab, wid * 0.92, h * 0.62, len * 0.28, cabin, q, paint);
      put(cxCab, h * 0.66, czCab, wid * 0.94, h * 0.24, len * 0.22, '#1f2b32', q, glass);
      put(cxCab, h * 0.80, czCab, wid * 0.90, 0.10, len * 0.26, cabin, q, paint);
      const [fx, fz] = along(0, len * 0.48);
      put(fx, h * 0.34, fz, wid * 0.72, h * 0.22, 0.08, '#cfd4d8', q, chrome);
      put(fx, h * 0.17, fz, wid * 0.98, 0.16, 0.16, '#b8bec2', q, chrome);
    } else {
      // 1950s 美式复古轿车（低矮车身 + 镀铬侧饰条 + 玻璃座舱 + 尾鳍）
      put(x, h * 0.36, z, wid, h * 0.42, len * 0.96, body, q, paint);
      put(x, h * 0.42, z, wid * 1.02, 0.06, len * 0.92, '#cfd4d8', q, chrome);
      put(x, h * 0.72, z, wid * 0.86, h * 0.36, len * 0.44, '#1e282e', q, glass);
      put(x, h * 0.90, z, wid * 0.84, 0.08, len * 0.40, body, q, paint);
      for (const endSign of [-1, 1]) {
        const [ex, ez] = along(0, endSign * len * 0.48);
        put(ex, h * 0.24, ez, wid * 1.02, 0.14, 0.14, '#c4c9cc', q, chrome);
      }
    }
    // 圆柱橡胶轮胎 + 银白复古轮毂
    const qWheel = q.clone().multiply(qWheelRot);
    const wheelD = extra.kind ? 0.84 : 0.68;
    for (const [lx, lz] of [[-wid * 0.46, -len * 0.32], [wid * 0.46, -len * 0.32], [-wid * 0.46, len * 0.32], [wid * 0.46, len * 0.32]]) {
      const [wx, wz] = along(lx, lz);
      putCyl(wx, wheelD * 0.5, wz, wheelD, 0.26, '#1c1e20', qWheel, {noMap: true, rough: 0.92});
      putCyl(wx, wheelD * 0.5, wz, wheelD * 0.54, 0.28, '#dcd6c8', qWheel, {noMap: true, rough: 0.45, metal: 0.35});
    }
  }
  vehicle(-2.65, -2.38, 1.84, P.bus.len, P.bus.wid, P.bus.h, '#e4be3e', '#efe3a8', {kind: 'bus'});
  vehicle(2.5, 2.25, -1.30, P.truck.len, P.truck.wid, P.truck.h, '#eae4da', '#9c322e', {kind: 'truck'});
  vehicle(-15.45, 0.1, 0, 4.35, 1.78, 1.46, '#5f7e8e', '#2c3338');
  vehicle(12.45, -1.05, 1.17, 4.15, 1.72, 1.42, '#d8c89c', '#3a4044');
  vehicle(-10.25, -8.15, 0.08, 3.9, 1.68, 1.40, '#729c92', '#2a3034');

  // 掩体：木箱、金属垃圾桶、庭院烧烤台/邮箱
  function crate(x, z, s = 0.92, yaw = 0) {
    block(x, z, s, s, 0, s, '#d8c298', yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'}, {skin: 'crate'});
  }
  crate(-5.4, -8.55, 0.88);
  crate(6.8, 8.55, 0.88, 0.2);
  crate(-11.4, -10.6, 0.8);
  crate(11.5, 10.5, 0.8);
  block(-9.8, -21.6, 0.55, 0.55, 0, 1.05, '#525c58', {material: 'metal', style: 'crate'}, {noMap: true, metal: 0.35, rough: 0.55});
  block(9.9, 21.6, 0.55, 0.55, 0, 1.05, '#525c58', {material: 'metal', style: 'crate'}, {noMap: true, metal: 0.35, rough: 0.55});
  block(-7.4, -23.4, 0.42, 0.42, 0, 0.92, '#d8cfc0', {material: 'stone', style: 'crate'}, {skin: 'cream'});
  block(7.5, 23.4, 0.42, 0.42, 0, 0.92, '#d8cfc0', {material: 'stone', style: 'crate'}, {skin: 'cream'});

  // 1950s 核试验测试模特地标（保留完全一致的身体+头部碰撞，视觉雕塑化）
  function mannequin(x, z, y = 0, shirtCol = '#7ea8b6', pantsCol = '#4c5862') {
    solid(x, z, 0.38, 0.28, y, y + 1.62, {material: 'stone', style: 'prop'});
    solid(x, z, 0.22, 0.22, y + 1.64, y + 1.92, {material: 'stone', style: 'prop-detail'});
    if (headless) return;
    putCyl(x, y + 0.03, z, 0.42, 0.06, '#565858', null, {noMap: true, metal: 0.3});
    putCyl(x - 0.09, y + 0.44, z, 0.13, 0.80, pantsCol, null, {noMap: true, rough: 0.8});
    putCyl(x + 0.09, y + 0.44, z, 0.13, 0.80, pantsCol, null, {noMap: true, rough: 0.8});
    put(x, y + 1.18, z, 0.38, 0.68, 0.24, shirtCol, null, {noMap: true, rough: 0.78});
    putCyl(x - 0.24, y + 1.14, z, 0.10, 0.56, '#e0ceb6', null, {noMap: true, rough: 0.7});
    putCyl(x + 0.24, y + 1.14, z, 0.10, 0.56, '#e0ceb6', null, {noMap: true, rough: 0.7});
    putCyl(x, y + 1.57, z, 0.11, 0.12, '#e0ceb6', null, {noMap: true, rough: 0.7});
    putCyl(x, y + 1.78, z, 0.23, 0.28, '#eadbc6', null, {noMap: true, rough: 0.65});
  }
  mannequin(-10.6, -16.4, 0, '#5a9484', '#464e54');
  mannequin(10.7, 16.5, 0, '#d2a246', '#4c545c');
  mannequin(greenInfo.balcX0 + 0.42, (greenInfo.balcZ0 + greenInfo.balcZ1) * 0.5, upperTop, '#c86c58', '#525860');

  // 地图外边界碰撞裙边（保留原固体防越界，视觉改为内华达试验场铁丝网立柱与低矮灌木，彻底移除丑陋棕色大墙！）
  solid((bounds.minX - 0.4 + bounds.minX + 0.15) * 0.5, (bounds.minZ + bounds.maxZ) * 0.5, 0.55, bounds.maxZ - bounds.minZ, 0, 3.4, wallExtra);
  solid((bounds.maxX - 0.15 + bounds.maxX + 0.4) * 0.5, (bounds.minZ + bounds.maxZ) * 0.5, 0.55, bounds.maxZ - bounds.minZ, 0, 3.4, wallExtra);
  solid((bounds.minX + bounds.maxX) * 0.5, (bounds.minZ - 0.4 + bounds.minZ + 0.15) * 0.5, bounds.maxX - bounds.minX, 0.55, 0, 3.4, wallExtra);
  solid((bounds.minX + bounds.maxX) * 0.5, (bounds.maxZ - 0.15 + bounds.maxZ + 0.4) * 0.5, bounds.maxX - bounds.minX, 0.55, 0, 3.4, wallExtra);
  if (!headless) {
    // 外围镀锌试验场铁丝网立柱与横杆（通透开阔，能直接看到外围 1950s 街区与沙漠平顶山！）
    const postCol = '#666c70';
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 4.2) {
      for (const x of [bounds.minX - 0.18, bounds.maxX + 0.18]) {
        putCyl(x, 1.35, z, 0.08, 2.7, postCol, null, {noMap: true, metal: 0.5, rough: 0.5});
      }
    }
    for (let x = bounds.minX; x <= bounds.maxX; x += 4.2) {
      for (const z of [bounds.minZ - 0.18, bounds.maxZ + 0.18]) {
        putCyl(x, 1.35, z, 0.08, 2.7, postCol, null, {noMap: true, metal: 0.5, rough: 0.5});
      }
    }
    for (const ry of [0.9, 1.75, 2.58]) {
      put(bounds.minX - 0.18, ry, 0, 0.04, 0.04, bounds.maxZ - bounds.minZ, postCol, null, {noMap: true, metal: 0.5});
      put(bounds.maxX + 0.18, ry, 0, 0.04, 0.04, bounds.maxZ - bounds.minZ, postCol, null, {noMap: true, metal: 0.5});
      put(0, ry, bounds.minZ - 0.18, bounds.maxX - bounds.minX, 0.04, 0.04, postCol, null, {noMap: true, metal: 0.5});
      put(0, ry, bounds.maxZ + 0.18, bounds.maxX - bounds.minX, 0.04, 0.04, postCol, null, {noMap: true, metal: 0.5});
    }
  }

  // 出生点：每队后院 8 点，间距 > 1.1m，朝向房屋出口
  function faceToward(x, z, tx, tz) {
    return Math.atan2(x - tx, z - tz);
  }
  const yardSlots = [[-4.9,27],[3.7,27],[-1.35,27.5],[1.1,28.1],[-6.1,29.2],[5.35,28.7],[-3.4,30.7],[.1,31.15]];
  function yardTeam(sign) {
    return yardSlots.map(([u,v]) => {
      const x=u*sign, z=v*sign;
      return {x,z,y:0,yaw:faceToward(x,z,sign*.6,sign*19.85)};
    });
  }
  const team0Spawns = yardTeam(1);
  const team1Spawns = yardTeam(-1);
  const spawns = [team0Spawns, team1Spawns];
  const ffaSpawns = [
    {x: -5.4, z: 22.55, y: 0, yaw: 0, zone: 'Y1'},
    {x: 5.4, z: 22.55, y: 0, yaw: 0, zone: 'Y2'},
    {x: -5.4, z: -22.55, y: 0, yaw: Math.PI, zone: 'G1'},
    {x: 5.4, z: -22.55, y: 0, yaw: Math.PI, zone: 'G2'},
    {x: greenInfo.gcx, z: greenInfo.gcz, y: 0, yaw: 1.57, zone: 'GG'},
    {x: yellowInfo.gcx, z: yellowInfo.gcz, y: 0, yaw: -1.57, zone: 'YG'},
    {x: -13.5, z: 2.4, y: 0, yaw: 1.57, zone: 'PK'},
    {x: 0.2, z: -6.4, y: 0, yaw: 0, zone: 'MIDN'},
    {x: 0.2, z: 6.4, y: 0, yaw: Math.PI, zone: 'MIDS'},
    {x: -8.8, z: -14.6, y: 0, yaw: 0, zone: 'GW'},
    {x: 8.8, z: 14.6, y: 0, yaw: Math.PI, zone: 'YE'},
    {x: 2.0, z: -12.0, y: upperTop, yaw: 0, zone: 'G2F'},
    {x: -2.0, z: 12.0, y: upperTop, yaw: Math.PI, zone: 'Y2F'},
    {x: 9.4, z: -4.2, y: 0, yaw: -1.2, zone: 'ER'},
    {x: -8.6, z: 4.4, y: 0, yaw: 1.2, zone: 'WL'},
    {x: 4.8, z: -23.2, y: 0, yaw: 0, zone: 'GB'},
  ];

  vents.push({
    entry: {x: greenInfo.gcx, z: greenInfo.gcz, y: 0},
    exit: {x: yellowInfo.gcx, z: yellowInfo.gcz, y: 0},
  });
  vents.push({
    entry: {x: yellowInfo.gcx, z: yellowInfo.gcz, y: 0},
    exit: {x: greenInfo.gcx, z: greenInfo.gcz, y: 0},
  });

  const ai = {
    lanes: [-11.2, 0.0, 11.2],
    rotateSnipers: true,
    spawnZoneZ: [24, -24],
    snipers: [
      [
        {x: -2.0, y: upperTop, z: 12.0, yaw: 0},
        {x: 3.4, y: upperTop, z: 17.4, yaw: 0},
        {x: 4.4, y: 0, z: 7.4, yaw: 0},
        {x: -5.4, y: 0, z: 8.0, yaw: 0},
      ],
      [
        {x: 2.0, y: upperTop, z: -12.0, yaw: Math.PI},
        {x: -3.4, y: upperTop, z: -17.4, yaw: Math.PI},
        {x: -5.8, y: 0, z: -7.4, yaw: Math.PI},
        {x: 5.4, y: 0, z: -8.0, yaw: Math.PI},
      ],
    ],
    upperAnchors: [
      {x: 2.0, y: upperTop, z: -12.0},
      {x: 3.8, y: upperTop, z: -12.2},
      {x: -2.6, y: upperTop, z: -17.2},
      {x: -2.0, y: upperTop, z: 12.0},
      {x: -3.8, y: upperTop, z: 12.2},
      {x: 2.6, y: upperTop, z: 17.2},
      {x: greenInfo.stairX, y: upperTop, z: greenInfo.stairEnd},
      {x: yellowInfo.stairX, y: upperTop, z: yellowInfo.stairEnd},
    ],
  };

  if (headless) {
    return {id: 'nuketown', bounds, spawns, ffaSpawns, solids, vents, ai, params: P, houses: {green: greenInfo, yellow: yellowInfo}};
  }

  // ----- 地面与内华达外围戈壁 -----
  const floorW = bounds.maxX - bounds.minX;
  const floorD = bounds.maxZ - bounds.minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorMat = new T.MeshStandardMaterial({map: paintTownFloor(solids, bounds, textures), roughness: 0.94});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const desertGeo = new T.PlaneGeometry(460, 460);
  const desertMat = new T.MeshStandardMaterial({map: desertTex, roughness: 0.98});
  geometries.push(desertGeo);
  materials.set('__desert__', desertMat);
  const desert = new T.Mesh(desertGeo, desertMat);
  desert.rotation.x = -Math.PI / 2;
  desert.position.y = -0.18;
  desert.receiveShadow = true;
  scene.add(desert);

  // 进场长路延伸到西侧沙漠地平线
  put(-65, -0.12, 0, 96, 0.08, 7.6, '#4c4f53', null, {noMap: true, rough: 0.92});
  put(-65, -0.07, 0, 96, 0.02, 0.22, '#dab44c', null, {noMap: true, rough: 0.85});

  // ----- 标志性复古原子时代路标牌（纯矩形/文字，绝不调用 arc/ellipse）-----
  function retroSign(line1, line2, x, y, z, w, h, rotY, bg = '#2d6c6e', accent = '#d86648') {
    const c = sheet(512, 256);
    c.fillStyle = '#efe6d0'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = bg; c.fillRect(10, 10, 492, 236);
    c.fillStyle = accent; c.fillRect(10, 174, 492, 72);
    c.fillStyle = '#f6eed8';
    c.font = 'bold 58px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(line1, 256, 92, 460);
    c.fillStyle = '#fff8e8';
    c.font = 'bold 34px monospace';
    c.fillText(line2, 256, 210, 460);
    const tex = canvasMap(c, textures);
    const m = new T.MeshStandardMaterial({map: tex, roughness: 0.72});
    const g = new T.PlaneGeometry(w, h);
    geometries.push(g);
    materials.set(`__sign_${line1}_${x}`, m);
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.y = rotY;
    scene.add(o);
  }
  // 西侧进场路边原子时代招牌（两根斜钢柱 + 复古双面灯箱）
  put(-19.2, 3.6, -6.8, 0.18, 4.2, 4.6, '#d9d0be', null, {noMap: true, rough: 0.6});
  put(-19.2, 1.8, -8.5, 0.22, 3.6, 0.22, '#545a5e', null, {noMap: true, metal: 0.5});
  put(-19.2, 1.8, -5.1, 0.22, 3.6, 0.22, '#545a5e', null, {noMap: true, metal: 0.5});
  put(-19.2, 5.9, -6.8, 0.16, 0.5, 3.2, '#e2b846', null, {noMap: true, rough: 0.5});
  retroSign('NUKETOWN', 'TEST SITE 54  ·  POP 00', -19.08, 3.6, -6.8, 4.3, 2.2, Math.PI / 2);

  // 绿屋 / 黄屋门牌标识
  retroSign('1954', 'GREEN HOUSE', greenInfo.cx, 2.66, greenInfo.frontZ + 0.18, 1.45, 0.52, 0, '#2c6c5a', '#488c76');
  retroSign('1955', 'YELLOW HOUSE', yellowInfo.cx, 2.66, yellowInfo.frontZ - 0.18, 1.45, 0.52, Math.PI, '#9e7c2c', '#c8a23c');

  // ----- 不可进入背景 1950s 复古住宅街区（双坡屋顶 + 窗洞 + 门廊 + 烟囱 + 粉彩涂装）-----
  const bgHouses = [
    [-29, -11, 11.5, 5.8, 9.5, '#e2a696'],   // 复古珊瑚粉
    [28, 7, 11.0, 5.8, 9.5, '#9ec4d4'],      // 复古天蓝
    [-5, -43, 13.5, 6.2, 10.5, '#ded2b4'],   // 暖奶油
    [7, 43, 12.8, 6.0, 10.0, '#b8d4be'],     // 薄荷绿
    [27, -21, 10.5, 5.6, 9.0, '#e6d496'],    // 奶油黄
    [-28, 16, 11.0, 5.6, 9.5, '#d6c6b2'],    // 浅沙米
  ];
  for (const [bx, bz, bw, bh, bd, col] of bgHouses) {
    put(bx, bh * 0.5, bz, bw, bh, bd, col, null, {skin: 'cream'});
    // 双坡屋顶与白色檐口
    put(bx, bh + 0.10, bz, bw + 0.7, 0.22, bd + 0.7, '#f2ead8', null, {noMap: true, rough: 0.8});
    put(bx, bh + 0.72, bz, bw + 0.4, 1.05, bd + 0.4, '#54524e', null, {skin: 'roof'});
    put(bx, bh + 1.45, bz, bw * 0.72, 0.65, bd * 0.72, '#4a4844', null, {skin: 'roof'});
    // 窗户与烟囱剪影（交叉窗带微差 0.03m 杜绝共面 Z-fighting）
    put(bx, bh * 0.68, bz, bw + 0.12, 1.15, bd * 0.65, '#2b363c', null, {noMap: true, rough: 0.4});
    put(bx, bh * 0.68, bz, bw * 0.65, 1.12, bd + 0.12, '#2b363c', null, {noMap: true, rough: 0.4});
    put(bx + bw * 0.28, bh + 1.5, bz - bd * 0.25, 0.7, 2.2, 0.7, '#9c6248', null, {skin: 'brick'});
  }

  // ----- 内华达经典四腿钢桁架水塔 -----
  const wtx = 15.5, wtz = -39;
  for (const ox of [-1.7, 1.7]) for (const oz of [-1.7, 1.7]) {
    beam([wtx + ox, 0, wtz + oz], [wtx + ox * 0.62, 12.6, wtz + oz * 0.62], 0.22, '#62686c');
  }
  for (const ty of [4.2, 8.4]) {
    const s = 1 - (ty / 12.6) * 0.38;
    put(wtx, ty, wtz, 3.4 * s, 0.14, 3.4 * s, '#62686c', null, {noMap: true, metal: 0.45});
  }
  putCyl(wtx, 14.5, wtz, 4.4, 3.6, '#b8c4c8', null, {noMap: true, metal: 0.35, rough: 0.45});
  putCyl(wtx, 14.5, wtz, 4.5, 0.45, '#3b7488', null, {noMap: true, metal: 0.3, rough: 0.5});
  putCyl(wtx, 16.7, wtz, 3.2, 1.0, '#7c888e', null, {noMap: true, metal: 0.4, rough: 0.45});

  // ----- 木质电线杆、横担与架空电线 -----
  const poles = [[-20, -19], [-20, 17], [20, -19], [20, 17]];
  for (const [px, pz] of poles) {
    putCyl(px, 5.8, pz, 0.26, 11.6, '#5c4634', null, {skin: 'woodDark'});
    put(px, 10.6, pz, 2.5, 0.14, 0.14, '#5c4634', null, {skin: 'woodDark'});
    put(px, 9.8, pz, 1.9, 0.12, 0.12, '#5c4634', null, {skin: 'woodDark'});
  }
  // 纵向架空电线
  for (const sideX of [-20, 20]) {
    for (const ox of [-0.95, 0.95]) {
      beam([sideX + ox, 10.65, -19], [sideX + ox, 10.65, 17], 0.035, '#2b2d30');
    }
  }

  // ----- 社区外围有机簇状树冠（多球合批 InstancedMesh，自然无圆柱积木感）-----
  const treeSpots = [
    [-19.5, -14.5, 1.2], [-19.5, 11.0, 1.1], [19.8, -12.5, 1.25], [19.8, 12.0, 1.15],
    [-15.5, -31.5, 1.3], [12.5, 34.5, 1.2], [-21.5, -25.0, 1.4], [22.0, 24.5, 1.3],
  ];
  const crownGeo = new T.IcosahedronGeometry(1.0, 1);
  geometries.push(crownGeo);
  const foliageA = new T.MeshStandardMaterial({color: '#466f38', roughness: 0.92});
  const foliageB = new T.MeshStandardMaterial({color: '#5a8444', roughness: 0.90});
  materials.set('__foliageA__', foliageA);
  materials.set('__foliageB__', foliageB);
  const crownMatsA = [], crownMatsB = [];
  for (const [tx, tz, sc] of treeSpots) {
    putCyl(tx, 1.7 * sc, tz, 0.32 * sc, 3.4 * sc, '#644a34', null, {skin: 'woodDark'});
    const puffs = [
      [0, 3.8, 0, 1.65, 1.35, 1.65, crownMatsA],
      [-0.72, 3.35, 0.52, 1.22, 1.05, 1.22, crownMatsA],
      [0.74, 3.45, -0.46, 1.18, 1.02, 1.18, crownMatsB],
      [0.12, 4.75, 0.14, 1.16, 0.98, 1.16, crownMatsB],
    ];
    for (const [ox, oy, oz, sx, sy, sz, list] of puffs) {
      unit.position.set(tx + ox * sc, oy * sc, tz + oz * sc);
      unit.rotation.set(ox, oz, oy * 0.4);
      unit.scale.set(sx * sc, sy * sc, sz * sc);
      unit.updateMatrix();
      list.push(unit.matrix.clone());
    }
  }
  for (const [fMat, fMats] of [[foliageA, crownMatsA], [foliageB, crownMatsB]]) {
    const im = new T.InstancedMesh(crownGeo, fMat, fMats.length);
    fMats.forEach((m4, i) => im.setMatrixAt(i, m4));
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
  }

  // ----- 内华达远景平顶山台地（拉远放宽融入沙漠薄雾地平线）-----
  const mesaMat = new T.MeshStandardMaterial({color: '#b09172', roughness: 0.98});
  materials.set('__mesa__', mesaMat);
  const mesaGeo = new T.CylinderGeometry(0.68, 1.0, 1.0, 9);
  geometries.push(mesaGeo);
  const mesaDefs = [
    [-112, -125, 68, 17, 42], [116, -120, 74, 19, 44], [-118, 118, 66, 16, 40],
    [114, 126, 72, 18, 44], [0, -155, 96, 21, 48], [-152, 10, 68, 16, 62], [156, -14, 72, 17, 64],
  ];
  const mesaMats = [];
  for (const [mx, mz, rx, ry, rz] of mesaDefs) {
    unit.position.set(mx, ry * 0.42 - 0.8, mz);
    unit.rotation.set(0, mx * 0.13, 0);
    unit.scale.set(rx, ry, rz);
    unit.updateMatrix();
    mesaMats.push(unit.matrix.clone());
  }
  const mesaMesh = new T.InstancedMesh(mesaGeo, mesaMat, mesaMats.length);
  mesaMats.forEach((m4, i) => mesaMesh.setMatrixAt(i, m4));
  mesaMesh.computeBoundingSphere();
  scene.add(mesaMesh);

  // 提交盒子与圆柱合批 InstancedMesh
  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  for (const [material, matrices] of cylBatches) {
    const mesh = new T.InstancedMesh(cyl, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // 高空飞鸟（动态天空氛围）
  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute(
    [-0.07, 0.01, 0.14, 0.62, 0.13, -0.05, 0.36, 0.07, -0.12, 0.36, 0.07, -0.12, 0.62, 0.13, -0.05, 0.88, 0.04, -0.13], 3,
  ));
  wingGeo.computeVertexNormals();
  const wingMat = new T.MeshBasicMaterial({color: '#ece6da', side: T.DoubleSide});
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
    body.scale.setScalar(0.56 + (i % 2) * 0.12);
    scene.add(body);
    birds.push({body, wings});
  }

  const indoorLights = [];
  for (const [lx, ly, lz, dist] of [
    [greenInfo.cx, 2.2, -14.6, 15],
    [greenInfo.cx, 4.6, -14.6, 15],
    [greenInfo.gcx, 2.0, greenInfo.gcz, 11],
    [yellowInfo.cx, 2.2, 14.6, 15],
    [yellowInfo.cx, 4.6, 14.6, 15],
    [yellowInfo.gcx, 2.0, yellowInfo.gcz, 11],
  ]) {
    const pl = new T.PointLight(0xffe6be, 2.7, dist, 1.35);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoorLights.push(pl);
  }

  const sky = new T.Color('#bed6e8');
  scene.fog = new T.FogExp2(sky, 0.0034);
  scene.background = sky;
  const sun = new T.DirectionalLight(0xfff2d4, 2.52);
  sun.position.set(-28, 48, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -36, right: 36, top: 36, bottom: -36, near: 8, far: 145});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00024;
  sun.shadow.normalBias = 0.032;
  scene.add(sun);
  const hemi = new T.HemisphereLight(0xe4f2ff, 0xba9668, 1.30);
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
        vec3 n=normalize(v);
        vec3 s=normalize(vec3(-.50, mix(.64,.17,dusk), .38));
        float h=max(n.y,0.0);
        float d=max(dot(n,s),0.0);
        vec3 dayCol=mix(vec3(.88,.84,.74), vec3(.18,.50,.84), pow(h,.46));
        vec2 uv=n.xz/(h+.16)*1.5;
        float cl=noise(uv)*.54+noise(uv*2.2)*.30+noise(uv*4.5)*.16;
        dayCol=mix(dayCol, vec3(.99,.98,.95), smoothstep(.48,.78,cl)*smoothstep(.04,.26,h)*.70);
        dayCol+=vec3(.34,.24,.12)*pow(d,10.0);
        dayCol+=vec3(1.0,.95,.80)*smoothstep(.9982,.9996,d);
        vec3 duskCol=mix(vec3(.92,.46,.24), vec3(.14,.16,.38), pow(h,.54));
        duskCol+=vec3(.90,.40,.15)*pow(d,6.0);
        duskCol+=vec3(1.0,.74,.36)*smoothstep(.9978,.9995,d);
        gl_FragColor=vec4(mix(dayCol,duskCol,dusk),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  const fx = makeEffects(scene);

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff9658' : '#fff2d4');
    sun.intensity = late ? 1.84 : 2.52;
    sun.position.set(late ? -22 : -28, late ? 18 : 48, late ? 16 : 22);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#c4a4c4' : '#e4f2ff');
    hemi.groundColor.set(late ? '#825c3e' : '#ba9668');
    hemi.intensity = late ? 1.08 : 1.30;
    for (const pl of indoorLights) pl.intensity = late ? 3.5 : 2.7;
    sky.set(late ? '#c4805c' : '#bed6e8');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0058 : 0.0034;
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
    birds.forEach(({body, wings}, i) => {
      if (!body.visible) return;
      const t = timeSeconds * 0.060 + i * 1.7;
      body.position.set(Math.cos(t) * (20 + i * 2.4), 17.0 + i * 0.9 + Math.sin(t * 2) * 0.5, Math.sin(t) * (24 + i * 1.8));
      body.rotation.y = -t;
      const flap = 0.16 + Math.sin(timeSeconds * 4.5 + i) * 0.30;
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
    cylBatches.clear();
    textures.length = 0;
    geometries.length = 0;
  }

  return {
    id: 'nuketown',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    params: P,
    houses: {green: greenInfo, yellow: yellowInfo},
    menuCamera: {pos: [17.8, 12.2, 16.5], lookAt: [-2.4, 2.4, -4.5]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
