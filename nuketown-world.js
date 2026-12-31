import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// Nuketown（BO1 2010 布局目标）项目参数卡
// 无官方米制尺寸。比例由论文俯视/平面相对轮廓 + 校车估计长度 + 引擎角色
// HEIGHT=1.74 / RADIUS=0.32 / STEP=0.22 校准。不宣称 1:1。
// 坐标：原点=回车岛圆心；-Z=绿屋（team1）；+Z=黄屋（team0）；+X=东。
// 论文图顺时针约 12° 倾斜，此处扶正；images.jpg 俯视为路在下方，顺时针 90°
// 后与论文绿上黄下、西侧停车湾一致。
// ============================================================================
export const NUKE_PARAMS = {
  bounds: {minX: -17.4, maxX: 17.4, minZ: -25.2, maxZ: 25.2},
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
  truck: {len: 8.4, wid: 2.42, h: 3.22},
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

function grain(c, w, h, seed, count, darkAlpha = 0.11, lightAlpha = 0.10) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.48
      ? `rgba(42,36,28,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(255,248,232,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.8 + r() * 2.2, 0.8 + r() * 2.2);
  }
}

function sidingSkin(seed, base, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const rows = 18, rowH = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * rowH;
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
    c.fillRect(0, y, w, rowH - 1);
    c.fillStyle = 'rgba(30,24,18,0.22)';
    c.fillRect(0, y + rowH - 2, w, 2);
    for (let k = 0; k < 8; k++) {
      c.fillStyle = `rgba(255,255,255,${(0.02 + r() * 0.04).toFixed(3)})`;
      c.fillRect(r() * w, y + 2, 18 + r() * 40, 2);
    }
  }
  grain(c, w, h, seed + 11, 2800, 0.07, 0.08);
  return canvasMap(c, textures, 2, 2);
}

function shingleSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#5a5854';
  c.fillRect(0, 0, w, h);
  const rows = 14, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH, off = (row % 2) * 14;
    for (let x = -14; x < w; x += 28) {
      const sh = Math.floor((r() - 0.5) * 22);
      c.fillStyle = `rgb(${88 + sh},${86 + sh},${82 + sh})`;
      c.fillRect(x + off + 1, y + 1, 26, rowH - 2);
      c.fillStyle = 'rgba(20,18,16,0.35)';
      c.fillRect(x + off, y, 28, 1.6);
    }
  }
  grain(c, w, h, seed + 5, 1600, 0.12, 0.07);
  return canvasMap(c, textures, 3, 3);
}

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
  }
  grain(c, w, h, seed + 29, 1400, 0.11, 0.07);
  return canvasMap(c, textures, 2, 2);
}

function asphaltSkin(textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(404);
  c.fillStyle = '#4a4c4e';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const v = 58 + Math.floor(r() * 36);
    c.fillStyle = `rgba(${v},${v + 1},${v + 2},0.35)`;
    c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  return canvasMap(c, textures, 8, 8);
}

function grassSkin(textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(515);
  c.fillStyle = '#4f7a38';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 7000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(86,128,52,0.35)' : 'rgba(42,78,28,0.28)';
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 5);
  }
  return canvasMap(c, textures, 10, 10);
}

function interiorSkin(seed, wall, textures) {
  const w = 512, h = 512, c = sheet(w, h);
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#6a4a32';
  c.fillRect(0, 360, w, 152);
  c.fillStyle = '#4a3222';
  c.fillRect(0, 360, w, 8);
  grain(c, w, h, seed, 2200, 0.07, 0.08);
  return canvasMap(c, textures, 2, 2);
}

function paintTownFloor(solids, bounds, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(808);
  const dx = bounds.maxX - bounds.minX, dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;
  c.fillStyle = '#4e7836';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 12000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(92,132,54,0.28)' : 'rgba(40,72,26,0.22)';
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 4);
  }
  const P = NUKE_PARAMS;
  const fillWorldCircle = (radius, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    // Canvas is square while the playable bounds are not; map X/Z independently
    // so the painted cul-de-sac stays a world-space circle.
    c.ellipse(toX(0), toZ(0), radius * sx, radius * sz, 0, 0, Math.PI * 2);
    c.fill();
  };
  fillWorldCircle(P.sidewalkR, '#8d8a82');
  fillWorldCircle(P.culDeSacR, '#4c4e50');
  c.fillStyle = '#4c4e50';
  c.fillRect(toX(P.parking.x0), toZ(P.parking.z0), (P.parking.x1 - P.parking.x0) * sx, (P.parking.z1 - P.parking.z0) * sz);
  c.fillRect(toX(-P.roadHalfW), toZ(P.parking.z0), P.roadHalfW * sx, (P.parking.z1 - P.parking.z0) * sz);
  c.fillStyle = '#cfc6b0';
  c.fillRect(toX(-1.1), toZ(-P.sidewalkR - 0.15), 2.2 * sx, 1.3 * sz);
  c.fillRect(toX(-1.1), toZ(P.sidewalkR - 1.15), 2.2 * sx, 1.3 * sz);
  for (const house of [P.houses.green, P.houses.yellow]) {
    c.fillStyle = '#8a7358';
    c.fillRect(toX(house.x0), toZ(house.z0), (house.x1 - house.x0) * sx, (house.z1 - house.z0) * sz);
    c.fillStyle = '#6e6a64';
    c.fillRect(toX(house.garage.x0), toZ(house.garage.z0), (house.garage.x1 - house.garage.x0) * sx, (house.garage.z1 - house.garage.z0) * sz);
  }
  c.fillStyle = 'rgba(48,108,142,0.28)';
  c.fillRect(toX(-8), toZ(22.6), 16 * sx, 0.38 * sz);
  c.fillStyle = 'rgba(156,72,54,0.28)';
  c.fillRect(toX(-8), toZ(-22.98), 16 * sx, 0.38 * sz);
  for (const b of solids.filter(s => s.bottom <= 0.05 && s.top >= 0.45 && !s.walkSurface)) {
    c.fillStyle = 'rgba(30,28,18,0.16)';
    c.fillRect(toX(b.x - b.w * 0.5), toZ(b.z - b.d * 0.5), b.w * sx, b.d * sz);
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
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);
  const P = NUKE_PARAMS;
  const {bounds, wallT, floor1Ceil, upperBot, upperTop, ceil2Bot, ceil2Top} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  geometries.push(cube, cyl);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);

  const greenTex = headless ? null : sidingSkin(101, '#3f8f78', textures);
  const yellowTex = headless ? null : sidingSkin(202, '#d2b24a', textures);
  const creamTex = headless ? null : sidingSkin(303, '#d8d0be', textures);
  const roofTex = headless ? null : shingleSkin(404, textures);
  const woodTex = headless ? null : plankSkin(505, '#8a6a45', textures, 8);
  const woodDarkTex = headless ? null : plankSkin(606, '#5a4330', textures, 8);
  const asphaltTex = headless ? null : asphaltSkin(textures);
  const grassTex = headless ? null : grassSkin(textures);
  const interiorGreenTex = headless ? null : interiorSkin(707, '#d9cbb0', textures);
  const interiorYellowTex = headless ? null : interiorSkin(808, '#e2d3a8', textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'cream';
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${opts.metal || 0}_${opts.rough ?? 0.88}`;
    if (!materials.has(key)) {
      const mapTable = {
        green: greenTex, yellow: yellowTex, cream: creamTex, roof: roofTex,
        wood: woodTex, woodDark: woodDarkTex, asphalt: asphaltTex, grass: grassTex,
        interiorG: interiorGreenTex, interiorY: interiorYellowTex,
      };
      const m = new T.MeshStandardMaterial({
        color: col,
        map: opts.noMap ? null : (mapTable[skin] || creamTex),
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

  function putEuler(x, y, z, w, h, d, color, rx, ry, rz, opts = {}) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    put(x, y, z, w, h, d, color, q, opts);
  }

  function windowFrame(x, y, z, w, h, alongX, opts) {
    const t = 0.07, d = 0.08;
    const frameExtra = {material: 'wood', style: 'trim'};
    const addFrame = (px, py, pz, pw, ph, pd) => {
      put(px, py, pz, pw, ph, pd, '#efe6d2', null, opts);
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
    }
  }

  function stairsAlongX(cz, xStart, dir, width, steps, rise, run, baseY, col, opts) {
    for (let i = 1; i <= steps; i++) {
      const top = +(baseY + i * rise).toFixed(3);
      const bot = Math.max(0, +(top - 0.32).toFixed(3));
      const cx = xStart + dir * ((i - 0.5) * run);
      block(cx, cz, run + 0.02, width, bot, top, col, {walkSurface: true, material: 'wood', style: 'ramp'}, opts);
    }
  }

  const wallExtra = {material: 'stone', style: 'wall'};
  const woodExtra = {material: 'wood', style: 'wall'};
  const floorExtra = {walkSurface: true, material: 'wood', penetrable: false, style: 'bridge'};

  function buildHouse(H) {
    const green = H.id === 'green';
    const siding = green ? '#d7efe6' : '#f0e0a0';
    const skin = green ? 'green' : 'yellow';
    const inSkin = green ? 'interiorG' : 'interiorY';
    const inCol = green ? '#efe6d4' : '#f3e6c0';
    const opts = {skin};
    const inOpts = {skin: inSkin};
    const woodOpts = {skin: 'wood'};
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
    // Reference garages are open: paint a rolled-up door under the header.
    // The 2.90 x 2.42 opening stays visually and physically clear at player height.
    const doorX = garageOuterX + (green ? -0.05 : 0.05);
    put(doorX, 2.30, gcz, 0.10, 0.20, 2.62, '#efe8d8', null, woodOpts);
    put(doorX, 2.18, gcz, 0.08, 0.06, 2.58, '#d8c8a0', null, woodOpts);
    put(doorX, 1.21, garageDoorZ0 - 0.05, 0.06, 2.42, 0.08, '#cfc6b0', null, {noMap: true});
    put(doorX, 1.21, garageDoorZ1 + 0.05, 0.06, 2.42, 0.08, '#cfc6b0', null, {noMap: true});
    solid(doorX, gcz, 0.10, 2.62, 2.20, 2.40, {material: 'wood', style: 'trim'});
    solid(doorX, gcz, 0.08, 2.58, 2.15, 2.21, {material: 'wood', style: 'trim'});
    for (const trackZ of [garageDoorZ0 - 0.05, garageDoorZ1 + 0.05]) solid(doorX, trackZ, 0.06, 0.08, 0, 2.42, {material: 'metal', style: 'trim'});

    // 室内隔墙：前厅 / 厨餐 / 后厅，留门洞
    const midZ = (z0 + z1) * 0.5;
    const splitZ = green ? midZ + 0.35 : midZ - 0.35;
    // 对齐引擎导航格心（step=0.9），避免踏步落在格缝上导致 AI 无法上楼。
    const stairX = green ? 4.65 : -5.25;
    wallAlongXWithOpenings(x0 + wallT, x1 - wallT, splitZ, 0.18, 0, floor1Ceil, [
      {a: cx - 0.9, b: cx + 0.9, sill: 0, head: P.doorH},
      {a: stairX - P.stairWidth * 0.5 - 0.08, b: stairX + P.stairWidth * 0.5 + 0.08, sill: 0, head: floor1Ceil},
    ], inCol, inOpts, wallExtra);
    const partX = green ? x1 - 2.62 : x0 + 2.62;
    wallAlongZWithOpenings(
      green ? z0 + wallT : splitZ, green ? splitZ : z1 - wallT,
      partX, 0.18, 0, floor1Ceil,
      [{a: (green ? z0 : splitZ) + 1.1, b: (green ? z0 : splitZ) + 1.1 + P.doorW, sill: 0, head: P.doorH}],
      inCol, inOpts, wallExtra
    );

    // 室内楼梯：从后厅沿隔墙升到 2F
    const stairDir = green ? 1 : -1;
    const stairStart = green ? z0 + 1.15 : z1 - 1.15;
    stairsAlongZ(stairX, stairStart, stairDir, P.stairWidth, P.stairSteps, P.stairRise, P.stairRun, 0, '#c4a57a', woodOpts);
    const stairEnd = stairStart + stairDir * (P.stairSteps * P.stairRun);

    // 2F 楼板，楼梯井开洞
    const well0 = Math.min(stairStart, stairEnd) - 0.10;
    const well1 = Math.max(stairStart, stairEnd) + 0.10;
    // 井口外扩超过导航半径 0.32，避免格心在梯井里却踩到二楼楼板高度。
    const wellX0 = stairX - P.stairWidth * 0.5 - 0.36;
    const wellX1 = stairX + P.stairWidth * 0.5 + 0.36;
    boxRange(x0 + wallT, wellX0, z0 + wallT, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
    boxRange(wellX1, x1 - wallT, z0 + wallT, z1 - wallT, upperBot, upperTop, '#cbb892', floorExtra, woodOpts);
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
    // 2F 侧墙开口在外楼梯平台处统一开洞，见下方侧阳台
    wallAlongZWithOpenings(z0, z1, houseGarageX, wallT, upperTop, ceil2Bot, [
      {a: gcz - 0.7, b: gcz + 0.7, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    boxRange(x0, x1, z0, z1, ceil2Bot, ceil2Top, '#cfc6b4', {material: 'stone', penetrable: false, style: 'wall'}, {skin: 'cream'});

    // 2F 隔墙
    wallAlongXWithOpenings(x0 + wallT, x1 - wallT, splitZ, 0.18, upperTop, ceil2Bot, [
      {a: cx - 0.85, b: cx + 0.85, sill: upperTop, head: upperTop + P.doorH},
      {a: stairX - P.stairWidth * 0.5 - 0.08, b: stairX + P.stairWidth * 0.5 + 0.08, sill: upperTop, head: ceil2Bot},
    ], inCol, inOpts, wallExtra);

    // 侧院外楼梯靠街面，避开室内梯井；2F 侧门开向实楼板而不是楼梯洞。
    const sideX = green ? x1 : x0;
    const sideOut = green ? 1 : -1;
    const extZ = green ? frontZ - 1.92 : frontZ + 1.92;
    const landDepth = 1.28;
    const extStartX = sideX + sideOut * (landDepth + P.stairSteps * P.extStairRun);
    stairsAlongX(extZ, extStartX, -sideOut, P.extStairWidth, P.stairSteps, P.stairRise, P.extStairRun, 0, '#b08958', woodOpts);
    const landX0 = green ? sideX : sideX - landDepth;
    const landX1 = green ? sideX + landDepth : sideX;
    boxRange(landX0, landX1, extZ - 0.92, extZ + 0.92, upperBot, upperTop, '#b08958', floorExtra, woodOpts);
    wallAlongZWithOpenings(z0, z1, sideX, wallT, upperTop, ceil2Bot, [
      {a: extZ - 0.86, b: extZ + 0.86, sill: upperTop, head: upperTop + P.doorH},
      {a: (z0 + z1) * 0.5 - 0.75, b: (z0 + z1) * 0.5 + 0.75, sill: upperTop + P.winSill, head: upperTop + P.winHead},
    ], siding, opts, wallExtra);
    boxRange(landX0, landX1, extZ - 0.92, extZ - 0.84, upperTop, upperTop + 0.92, '#d8c8a0', woodExtra, woodOpts);
    boxRange(landX0, landX1, extZ + 0.84, extZ + 0.92, upperTop, upperTop + 0.92, '#d8c8a0', woodExtra, woodOpts);

    // 后院阳台，服务原版二楼后门视线
    const balcZ0 = green ? backZ - 1.55 : backZ;
    const balcZ1 = green ? backZ : backZ + 1.55;
    const balcX0 = backDoorA - 0.35, balcX1 = backDoorB + 1.15;
    boxRange(balcX0, balcX1, balcZ0, balcZ1, upperBot, upperTop, '#b08958', floorExtra, woodOpts);
    boxRange(balcX0, balcX1, green ? balcZ0 : balcZ1 - 0.08, green ? balcZ0 + 0.08 : balcZ1, upperTop, upperTop + 0.92, '#d8c8a0', woodExtra, woodOpts);

    // 双坡屋顶（视觉）；檐口实体防止走上屋面
    const roofCol = '#5c5a56';
    const roofOpts = {skin: 'roof'};
    const houseW = (x1 - x0) + 0.55, houseD = (z1 - z0) + 0.55;
    const midZHouse = (z0 + z1) * 0.5;
    const pitch = 0.38;
    const slope = houseD * 0.52;
    putEuler(cx, P.eaveY + 0.62, midZHouse - houseD * 0.22, houseW, 0.11, slope, roofCol, -pitch, 0, 0, roofOpts);
    putEuler(cx, P.eaveY + 0.62, midZHouse + houseD * 0.22, houseW, 0.11, slope, roofCol, pitch, 0, 0, roofOpts);
    put(cx, P.eaveY + 1.18, midZHouse, houseW * 0.96, 0.10, 0.20, '#4a4844', null, roofOpts);
    boxRange(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, ceil2Top, P.eaveY + 0.12, roofCol, {material: 'stone', style: 'wall'}, roofOpts);

    const fy1 = (0 + P.winSill + P.winHead) * 0.5;
    const fy2 = upperTop + (P.winSill + P.winHead) * 0.5;
    const wh = P.winHead - P.winSill;
    for (const wz of [frontZ, backZ]) {
      windowFrame((win1A + win1B) * 0.5, fy1, wz, win1B - win1A, wh, true, opts);
      windowFrame((win2A + win2B) * 0.5, fy1, wz, win2B - win2A, wh, true, opts);
      windowFrame((win1A + win1B) * 0.5, fy2, wz, win1B - win1A, wh, true, opts);
    }
    windowFrame((win2A + win2B) * 0.5, fy2, frontZ, win2B - win2A, wh, true, opts);

    // 烟囱 / 门廊柱
    block(green ? x1 - 1.3 : x0 + 1.3, backZ + (green ? 0.8 : -0.8), 0.55, 0.55, ceil2Top, P.ridgeY + 0.4, '#8a5a42', wallExtra, {skin: 'cream'});
    const porchZ = frontZ + (green ? 0.85 : -0.85);
    block(doorA - 0.15, porchZ, 0.16, 0.16, 0, 2.35, '#efe6d2', woodExtra, woodOpts);
    block(doorB + 0.15, porchZ, 0.16, 0.16, 0, 2.35, '#efe6d2', woodExtra, woodOpts);
    put(cx, 2.42, porchZ, P.doorW + 1.1, 0.12, 1.5, '#d8c8a4', null, woodOpts);
    solid(cx, porchZ, P.doorW + 1.1, 1.5, 2.36, 2.48, {material: 'wood', style: 'trim'});

    return {cx, frontZ, backZ, stairX, stairStart, stairDir, stairEnd, extZ, balcX0, balcX1, balcZ0, balcZ1, gcx, gcz, garageOuterX};
  }

  const greenInfo = buildHouse(P.houses.green);
  const yellowInfo = buildHouse(P.houses.yellow);

  // 白色尖桩栅栏（折线轮廓，对照论文 enclosure）
  function picketRun(x0, z0, x1, z1, h = P.fenceH) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const yaw = Math.atan2(dx, dz);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    block(cx, cz, 0.10, len, 0, h, '#f3efe4', {yaw, material: 'wood', style: 'wall'}, {skin: 'cream', noMap: true});
    if (!headless) {
      const n = Math.max(2, Math.round(len / 0.22));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        put(x0 + dx * t, h * 0.52, z0 + dz * t, 0.06, h * 0.98, 0.06, '#f7f3ea', null, {noMap: true});
        put(x0 + dx * t, h + 0.05, z0 + dz * t, 0.05, 0.12, 0.05, '#f7f3ea', null, {noMap: true});
      }
      put(cx, h * 0.78, cz, 0.08, 0.06, len, '#f3efe4', new T.Quaternion().setFromAxisAngle(axisY, yaw), {noMap: true});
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
  const fence = [
    [-8.6, -24.85], [8.9, -24.85], [12.4, -23.4], [16.9, -20.6],
    [16.9, -8.4], [15.2, -6.2], [16.7, -3.4], [16.7, 3.6],
    [15.4, 6.4], [16.9, 8.8], [16.9, 20.4], [12.2, 23.5],
    [8.6, 24.85], [-7.8, 24.85], [-12.6, 23.2], [-16.95, 20.2],
    [-16.95, 5.0], [-17.15, 4.35], [-17.15, -4.35], [-16.95, -5.0],
    [-16.95, -20.4], [-12.8, -23.3],
  ];
  for (let i = 0; i < fence.length; i++) {
    const a = fence[i], b = fence[(i + 1) % fence.length];
    // 停车湾西口保持封闭；南北后院各留步行缺口给出生后绕屋
    const midZ = (a[1] + b[1]) * 0.5, midX = (a[0] + b[0]) * 0.5;
    if (Math.abs(midZ) > 24.4 && Math.abs(midX) < 1.4) continue;
    picketRun(a[0], a[1], b[0], b[1]);
  }
  // 出生缺口两侧补短栏，避免直接对穿
  picketRun(-8.6, -24.85, -1.5, -24.85);
  picketRun(1.5, -24.85, 8.9, -24.85);
  picketRun(-7.8, 24.85, -1.5, 24.85);
  picketRun(1.5, 24.85, 8.6, 24.85);

  // 院内隔栏：车库侧木栅、前院短栏
  privacyRun(-12.9, -18.3, -12.9, -20.8);
  privacyRun(12.9, 18.3, 12.9, 20.8);
  picketRun(-7.4, -9.35, -2.1, -9.35);
  picketRun(2.1, -9.35, 6.2, -9.35);
  picketRun(-6.2, 9.35, -2.1, 9.35);
  picketRun(2.1, 9.35, 7.4, 9.35);
  // 绿屋格子围栏地标：放在外楼梯北侧，避免挡住侧梯
  privacyRun(6.5, -19.6, 9.6, -19.6);
  picketRun(13.6, -19.6, 13.6, -16.8);

  // 车辆：错位校车 / 搬家货车 / 轿车（原创几何，无原版商标）
  function vehicle(x, z, yaw, len, wid, h, body, cabin, extra = {}) {
    const q = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    const c = Math.cos(yaw), n = Math.sin(yaw);
    const along = (lx, lz) => [x + lx * c + lz * n, z + lz * c - lx * n];
    put(x, h * 0.40, z, wid, h * 0.62, len, body, q, {noMap: true, rough: 0.52, metal: 0.16});
    if (extra.kind === 'bus') {
      put(x, h * 0.78, z, wid * 0.96, h * 0.34, len * 0.92, '#1d2428', q, {noMap: true, rough: 0.28, metal: 0.35});
      put(x, h * 0.96, z, wid * 0.90, 0.10, len * 0.94, body, q, {noMap: true, rough: 0.5});
      const [fx, fz] = along(0, len * 0.46);
      put(fx, h * 0.62, fz, wid * 0.86, h * 0.28, 0.08, '#9ec4d4', q, {noMap: true, rough: 0.2, metal: 0.3});
      put(x, h * 0.28, z, wid * 1.02, 0.10, len * 0.98, '#2a2a28', q, {noMap: true});
    } else if (extra.kind === 'truck') {
      const [cxCab, czCab] = along(0, len * 0.32);
      put(cxCab, h * 0.62, czCab, wid * 0.94, h * 0.48, len * 0.28, cabin, q, {noMap: true, rough: 0.4, metal: 0.2});
      const [bx, bz] = along(0, -len * 0.14);
      put(bx, h * 0.70, bz, wid * 0.98, h * 0.58, len * 0.62, body, q, {noMap: true, rough: 0.55});
      put(bx, h * 0.70, bz, wid * 1.00, h * 0.18, len * 0.62, '#8a3030', q, {noMap: true});
    } else {
      put(x, h * 0.74, z, wid * 0.90, h * 0.32, len * 0.46, cabin, q, {noMap: true, rough: 0.3, metal: 0.25});
    }
    solid(x, z, wid, len, 0, h, {yaw, material: extra.material || 'metal', style: 'vehicle'});
    for (const [lx, lz] of [[-wid * 0.42, -len * 0.32], [wid * 0.42, -len * 0.32], [-wid * 0.42, len * 0.32], [wid * 0.42, len * 0.32]]) {
      const [wx, wz] = along(lx, lz);
      put(wx, 0.38, wz, 0.28, 0.72, 0.72, '#1c1c1c', q, {noMap: true, rough: 0.9});
    }
  }
  vehicle(-2.15, -1.85, 0.18, P.bus.len, P.bus.wid, P.bus.h, '#e2c14a', '#efe3a8', {kind: 'bus'});
  vehicle(2.55, 2.15, -0.22, P.truck.len, P.truck.wid, P.truck.h, '#e6e0d6', '#8a3030', {kind: 'truck'});
  vehicle(-13.55, 0.35, 1.57, 4.35, 1.78, 1.46, '#6d7c86', '#2c3338');
  vehicle(8.85, 8.15, 0.08, 4.15, 1.72, 1.42, '#cfc3a4', '#3a4044');
  vehicle(-3.4, -8.15, 1.48, 3.9, 1.68, 1.40, '#8aa0a8', '#2a3034');

  // 掩体：邮箱、垃圾桶、木箱、空调外机
  function crate(x, z, s = 0.92, yaw = 0) {
    block(x, z, s, s, 0, s, '#b08958', yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'}, {skin: 'wood'});
  }
  crate(-5.4, -8.55, 0.88);
  crate(6.8, 8.55, 0.88, 0.2);
  crate(-11.4, -10.6, 0.8);
  crate(11.5, 10.5, 0.8);
  block(-9.8, -21.6, 0.55, 0.55, 0, 1.05, '#4a5550', {material: 'metal', style: 'crate'}, {noMap: true, metal: 0.3});
  block(9.9, 21.6, 0.55, 0.55, 0, 1.05, '#4a5550', {material: 'metal', style: 'crate'}, {noMap: true, metal: 0.3});
  block(-7.4, -23.4, 0.42, 0.42, 0, 0.92, '#cfc6b0', {material: 'stone', style: 'crate'}, {skin: 'cream'});
  block(7.5, 23.4, 0.42, 0.42, 0, 0.92, '#cfc6b0', {material: 'stone', style: 'crate'}, {skin: 'cream'});

  // 模特地标（实体碰撞）
  function mannequin(x, z, y = 0) {
    put(x, y + 0.81, z, 0.38, 1.62, 0.28, '#d8c8b0', null, {noMap: true});
    solid(x, z, 0.38, 0.28, y, y + 1.62, {material: 'stone', style: 'prop'});
    put(x, y + 1.78, z, 0.22, 0.28, 0.22, '#e8d8c4', null, {noMap: true});
    // Head is supported by the body, not a separately floor-supported prop.
    solid(x, z, 0.22, 0.22, y + 1.64, y + 1.92, {material: 'stone', style: 'prop-detail'});
  }
  mannequin(-10.6, -16.4);
  mannequin(10.7, 16.5);
  mannequin(greenInfo.balcX1 - 0.42, (greenInfo.balcZ0 + greenInfo.balcZ1) * 0.5, upperTop);

  // 地图外碰撞裙边，防止走出围栏缝
  boxRange(bounds.minX - 0.4, bounds.minX + 0.15, bounds.minZ, bounds.maxZ, 0, 3.4, '#6a5a40', wallExtra, {skin: 'cream'});
  boxRange(bounds.maxX - 0.15, bounds.maxX + 0.4, bounds.minZ, bounds.maxZ, 0, 3.4, '#6a5a40', wallExtra, {skin: 'cream'});
  boxRange(bounds.minX, bounds.maxX, bounds.minZ - 0.4, bounds.minZ + 0.15, 0, 3.4, '#6a5a40', wallExtra, {skin: 'cream'});
  boxRange(bounds.minX, bounds.maxX, bounds.maxZ - 0.15, bounds.maxZ + 0.4, 0, 3.4, '#6a5a40', wallExtra, {skin: 'cream'});

  // 出生点：每队后院 8 点，间距 > 1.1m，朝向房屋出口
  function spawnRow(z, yaw, xs) {
    return xs.map(x => ({x, z, y: 0, yaw}));
  }
  // 引擎约定：yaw=0 朝 -Z 前进。team0 在黄屋 +Z，team1 在绿屋 -Z。
  function faceToward(x, z, tx, tz) {
    return Math.atan2(x - tx, z - tz);
  }
  const team0Spawns = [
    ...[-5.4, -3.2, -1.05, 1.05, 3.2, 5.4].map(x => ({x, z: 22.55, y: 0, yaw: faceToward(x, 22.55, 0.6, 19.85)})),
    {x: -6.6, z: 21.15, y: 0, yaw: faceToward(-6.6, 21.15, 0.6, 19.85)},
    {x: 6.6, z: 21.15, y: 0, yaw: faceToward(6.6, 21.15, 0.6, 19.85)},
  ];
  const team1Spawns = [
    ...[-5.4, -3.2, -1.05, 1.05, 3.2, 5.4].map(x => ({x, z: -22.55, y: 0, yaw: faceToward(x, -22.55, -0.6, -19.85)})),
    {x: -6.6, z: -21.15, y: 0, yaw: faceToward(-6.6, -21.15, -0.6, -19.85)},
    {x: 6.6, z: -21.15, y: 0, yaw: faceToward(6.6, -21.15, -0.6, -19.85)},
  ];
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
    {x: 4.8, z: -21.2, y: 0, yaw: 0, zone: 'GB'},
  ];

  // 真实可走侧翼：车库—回车岛—对侧车库。vents 只作 AI 路点，不穿墙。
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
    spawnZoneZ: [20.6, -20.6],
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

  const outerGeo = new T.PlaneGeometry(280, 280);
  const outerMat = new T.MeshStandardMaterial({color: '#b08958', roughness: 0.98, map: grassTex});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outer = new T.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.18;
  scene.add(outer);

  const desertGeo = new T.PlaneGeometry(420, 420);
  const desertMat = new T.MeshStandardMaterial({color: '#c2a06a', roughness: 0.99});
  geometries.push(desertGeo);
  materials.set('__desert__', desertMat);
  const desert = new T.Mesh(desertGeo, desertMat);
  desert.rotation.x = -Math.PI / 2;
  desert.position.y = -0.28;
  scene.add(desert);

  // 不可进入背景住宅、水塔、电线杆、远山
  const bgHouses = [
    [-28, -8, 12, 6.4, 10, '#cfc6b4'],
    [27, 6, 11, 6.2, 10, '#d8d0be'],
    [-6, -36, 14, 6.8, 11, '#c8bba4'],
    [8, 36, 13, 6.5, 10, '#d2c4aa'],
    [26, -22, 10, 5.8, 9, '#cfc3ae'],
  ];
  for (const [bx, bz, bw, bh, bd, col] of bgHouses) {
    put(bx, bh * 0.5, bz, bw, bh, bd, col, null, {skin: 'cream'});
    put(bx, bh + 0.7, bz, bw + 0.6, 1.4, bd + 0.6, '#5a5854', null, {skin: 'roof'});
  }
  put(14.5, 7.4, -32, 0.28, 14.8, 0.28, '#6a6a68', null, {noMap: true, metal: 0.4});
  put(14.5, 15.2, -32, 3.4, 1.6, 3.4, '#8a9094', null, {noMap: true, metal: 0.35});
  put(14.5, 16.3, -32, 2.2, 0.7, 2.2, '#6e767c', null, {noMap: true, metal: 0.35});
  for (const [px, pz] of [[-20, -18], [20, 18], [-19, 16], [18, -20]]) {
    put(px, 5.6, pz, 0.22, 11.2, 0.22, '#5a4634', null, {skin: 'woodDark'});
    put(px, 10.4, pz, 2.4, 0.12, 0.12, '#5a4634', null, {skin: 'woodDark'});
  }
  const hillMat = new T.MeshStandardMaterial({color: '#8d7350', roughness: 0.98});
  materials.set('__hill__', hillMat);
  const hillGeo = new T.ConeGeometry(18, 10, 7);
  geometries.push(hillGeo);
  for (const [hx, hz, sc] of [[-48, -40, 1.2], [52, -36, 1.4], [-40, 50, 1.1], [46, 44, 1.3], [0, -62, 1.6]]) {
    const hill = new T.Mesh(hillGeo, hillMat);
    hill.position.set(hx, 4.2 * sc, hz);
    hill.scale.setScalar(sc);
    scene.add(hill);
  }

  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const indoorLights = [];
  for (const [lx, ly, lz, dist] of [
    [greenInfo.cx, 2.2, -14.6, 14],
    [greenInfo.cx, 4.6, -14.6, 14],
    [greenInfo.gcx, 2.0, greenInfo.gcz, 10],
    [yellowInfo.cx, 2.2, 14.6, 14],
    [yellowInfo.cx, 4.6, 14.6, 14],
    [yellowInfo.gcx, 2.0, yellowInfo.gcz, 10],
  ]) {
    const pl = new T.PointLight(0xffe4bc, 2.6, dist, 1.35);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoorLights.push(pl);
  }

  const sky = new T.Color('#c5d4de');
  scene.fog = new T.FogExp2(sky, 0.0042);
  scene.background = sky;
  const sun = new T.DirectionalLight(0xfff1d2, 2.45);
  sun.position.set(-28, 48, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -36, right: 36, top: 36, bottom: -36, near: 8, far: 140});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const hemi = new T.HemisphereLight(0xe4f0ff, 0xb08958, 1.22);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(380, 28, 18);
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {dusk},
    vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform float dusk;
      void main(){
        vec3 n=normalize(v); float h=max(n.y,0.0);
        vec3 dayCol=mix(vec3(.86,.80,.68), vec3(.28,.52,.78), pow(h,.48));
        vec3 duskCol=mix(vec3(.78,.46,.28), vec3(.14,.16,.34), pow(h,.55));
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
    sun.color.set(late ? '#ff985c' : '#fff1d2');
    sun.intensity = late ? 1.78 : 2.45;
    sun.position.set(late ? -22 : -28, late ? 18 : 48, late ? 16 : 22);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#c4a888' : '#e4f0ff');
    hemi.groundColor.set(late ? '#7a5a3c' : '#b08958');
    hemi.intensity = late ? 1.02 : 1.22;
    for (const pl of indoorLights) pl.intensity = late ? 3.4 : 2.6;
    sky.set(late ? '#c08262' : '#c5d4de');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0064 : 0.0042;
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
    id: 'nuketown',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    params: P,
    houses: {green: greenInfo, yellow: yellowInfo},
    menuCamera: {pos: [18.5, 16.8, 22.5], lookAt: [0.2, 2.2, 0.0]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
