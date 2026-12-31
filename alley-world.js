import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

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

function grain(c, w, h, seed, count, darkAlpha = 0.11, lightAlpha = 0.12) {
  const r = randomSource(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > 0.46
      ? `rgba(68,48,30,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(255,244,224,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.8 + r() * 2.4, 0.8 + r() * 2.4);
  }
}

// Weathered Mediterranean / desert old-town plaster wall with subtle masonry courses, stucco mottling & optional turquoise ceramic tile cornice.
function plasterWallSkin(seed, opts, textures) {
  const {base = '#d4c2a0', frieze = false, courses = true, whitewash = false} = opts;
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < 65; i++) {
    const px = r() * w, py = r() * h, rad = 36 + r() * 96;
    const g = c.createRadialGradient(px, py, 4, px, py, rad);
    const warm = r() > 0.48;
    g.addColorStop(0, whitewash
      ? (warm ? 'rgba(205,196,180,.13)' : 'rgba(255,252,246,.16)')
      : (warm ? 'rgba(134,104,70,.12)' : 'rgba(250,240,218,.15)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  if (courses) {
    const rows = 8, rowH = h / rows;
    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      const alpha = whitewash ? 0.06 : 0.10;
      c.fillStyle = `rgba(92,70,46,${alpha})`;
      c.fillRect(0, y, w, 2);
      c.fillStyle = `rgba(255,248,232,${alpha * 0.85})`;
      c.fillRect(0, y + 2, w, 1.5);
      if (!whitewash && row >= 6) {
        c.fillStyle = 'rgba(138,94,64,.09)';
        c.fillRect(0, y + 3, w, rowH - 5);
        for (let bx = (row % 2) * 18; bx < w; bx += 36) {
          c.fillStyle = r() > 0.5 ? 'rgba(146,96,66,.12)' : 'rgba(116,84,56,.08)';
          c.fillRect(bx + 2, y + 6, 31, rowH - 12);
        }
      }
    }
  }

  for (let i = 0; i < 24; i++) {
    const sx = r() * w, sy = r() * (h * 0.35), sh = 45 + r() * 140;
    c.fillStyle = `rgba(82,62,38,${(0.03 + r() * 0.05).toFixed(3)})`;
    c.fillRect(sx, sy, 2 + r() * 8, sh);
  }

  c.strokeStyle = 'rgba(72,54,36,.18)';
  c.lineWidth = 1.1;
  for (let k = 0; k < 6; k++) {
    let cx = r() * w, cy = 50 + r() * (h - 100);
    c.beginPath();
    c.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (r() - 0.5) * 20;
      cy += 10 + r() * 22;
      c.lineTo(cx, cy);
    }
    c.stroke();
  }

  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(65,48,30,.12)');
  grad.addColorStop(0.12, 'rgba(255,246,226,.06)');
  grad.addColorStop(0.74, 'rgba(95,72,46,.04)');
  grad.addColorStop(0.88, 'rgba(92,68,42,.18)');
  grad.addColorStop(1, 'rgba(72,54,34,.32)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  if (frieze) {
    c.fillStyle = '#4a3d31';
    c.fillRect(0, 14, w, 4);
    c.fillRect(0, 48, w, 4);
    c.fillStyle = '#2d5c62';
    c.fillRect(0, 18, w, 30);
    for (let x = 0; x < w; x += 32) {
      c.fillStyle = '#d6b45a';
      c.beginPath();
      c.moveTo(x + 16, 21);
      c.lineTo(x + 27, 33);
      c.lineTo(x + 16, 45);
      c.lineTo(x + 5, 33);
      c.closePath();
      c.fill();
      c.fillStyle = '#45898b';
      c.fillRect(x + 12, 29, 8, 8);
      c.fillStyle = '#e7dcc2';
      c.fillRect(x, 18, 2, 30);
    }
  }

  grain(c, w, h, seed + 37, 5200, 0.09, 0.11);
  return canvasMap(c, textures);
}

// Dressed weathered limestone masonry for the iconic horizontal stone arch bridge & steps.
function bridgeStoneSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#cabca0';
  c.fillRect(0, 0, w, h);

  const rows = 10, rowH = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const cols = 5, colW = w / cols, off = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + off;
      const sh = Math.floor((r() - 0.5) * 24);
      c.fillStyle = `rgb(${202 + sh},${188 + sh},${160 + Math.floor(sh * 0.85)})`;
      c.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      c.fillStyle = 'rgba(255,248,230,.22)';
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
  grain(c, w, h, seed + 91, 4200);
  return canvasMap(c, textures);
}

// Heavy weathered wooden double-door leaf with iron strap hinges & plank seams (classic CF Alley doors).
function woodenDoorSkin(textures) {
  const w = 256, h = 512, c = sheet(w, h), r = randomSource(617);
  c.fillStyle = '#624b35';
  c.fillRect(0, 0, w, h);

  // Vertical heavy timber planks
  for (let x = 0; x < w; x += 32) {
    const l = 27 + r() * 8;
    c.fillStyle = `hsl(28, 30%, ${l}%)`;
    c.fillRect(x + 1, 0, 30, h);
    c.fillStyle = 'rgba(26,18,10,.55)';
    c.fillRect(x, 0, 2.5, h);
    for (let j = 0; j < 85; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(28,18,10,.16)' : 'rgba(215,180,136,.09)';
      c.fillRect(x + r() * 30, r() * h, 1.2, 8 + r() * 64);
    }
  }
  // Outer door frame rails & middle cross-brace
  c.strokeStyle = '#423223';
  c.lineWidth = 22;
  c.strokeRect(11, 11, w - 22, h - 22);
  c.fillStyle = '#4a3827';
  c.fillRect(14, h * 0.45, w - 28, 28);
  c.fillRect(14, h * 0.14, w - 28, 20);
  c.fillRect(14, h * 0.80, w - 28, 22);
  // Dark wrought-iron strap hinges & rivet studs
  for (const hy of [h * 0.16, h * 0.82]) {
    c.fillStyle = '#25292c';
    c.fillRect(10, hy, w * 0.62, 16);
    c.fillStyle = '#4e555a';
    for (let rx = 28; rx < w * 0.58; rx += 32) {
      c.beginPath();
      c.arc(rx, hy + 8, 3.5, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Iron ring pull handle
  c.strokeStyle = '#1e2225';
  c.lineWidth = 5;
  c.beginPath();
  c.arc(w - 44, h * 0.52, 12, 0, Math.PI * 2);
  c.stroke();

  grain(c, w, h, 641, 2200, 0.14, 0.08);
  return canvasMap(c, textures);
}

// Classic weathered dusty wooden shipping crate (penetrable wood cover).
function alleyCrateSkin(textures) {
  const c = sheet(256, 256), r = randomSource(503);
  for (let k = 0; k < 8; k++) {
    const l = 42 + r() * 10;
    c.fillStyle = `hsl(31, 24%, ${l}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#4e4030';
    c.fillRect(k * 32, 0, 2, 256);
    for (let j = 0; j < 65; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(48,34,20,.15)' : 'rgba(235,212,175,.11)';
      c.fillRect(k * 32 + r() * 32, r() * 256, 1, 6 + r() * 70);
    }
  }
  c.strokeStyle = '#534535';
  c.lineWidth = 26;
  c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#927c60';
  c.lineWidth = 15;
  c.strokeRect(8, 8, 240, 240);
  c.beginPath();
  c.moveTo(18, 236);
  c.lineTo(236, 18);
  c.stroke();
  for (const x of [9, 246]) for (const y of [9, 82, 174, 246]) {
    c.fillStyle = '#332b22';
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  c.fillStyle = 'rgba(46,36,26,.72)';
  c.font = 'bold 16px monospace';
  c.fillText('▲▲', 30, 52);
  c.font = 'bold 12px monospace';
  c.fillText('OLD-TOWN / 03', 28, 214);
  grain(c, 256, 256, 29, 1400);
  return canvasMap(c, textures);
}

// Weathered timber roof / shutter / beam texture.
function timberSkin(seed, baseHex, textures) {
  const c = sheet(256, 256), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,236,204,.07)' : 'rgba(24,16,10,.12)';
    c.fillRect(0, y, 256, 22);
    c.fillStyle = 'rgba(28,20,12,.38)';
    c.fillRect(0, y, 256, 2);
  }
  grain(c, 256, 256, seed + 13, 1800, 0.14, 0.08);
  return canvasMap(c, textures);
}

// Packed-sand & worn limestone alley floor with subtle lane paving + baked ground ambient occlusion.
function alleyFloorSkin(blocks, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(719);
  c.fillStyle = '#cbb894';
  c.fillRect(0, 0, w, h);

  const tw = 32, th = 32;
  for (let y = 0; y < h; y += th) {
    for (let x = 0; x < w; x += tw) {
      const sh = Math.floor((r() - 0.5) * 18);
      c.fillStyle = `rgb(${202 + sh},${184 + sh},${148 + Math.floor(sh * 0.8)})`;
      c.fillRect(x + 1, y + 1, tw - 2, th - 2);
      c.fillStyle = 'rgba(104,84,56,.20)';
      c.fillRect(x, y, tw, 1.2);
      c.fillRect(x, y, 1.2, th);
    }
  }

  for (let i = 0; i < 11000; i++) {
    c.fillStyle = r() > 0.44 ? 'rgba(235,218,184,.18)' : 'rgba(108,86,58,.11)';
    c.fillRect(r() * w, r() * h, 1 + r() * 14, 1 + r() * 3);
  }

  const sx = w / 35, sz = h / 41;
  const toX = wx => (wx + 17.5) * sx;
  const toZ = wz => (wz + 20.5) * sz;

  // Center North-South 2道 runner passing UNDER the horizontal bridge
  c.fillStyle = 'rgba(128,108,82,.20)';
  c.fillRect(toX(-2.8), toZ(-14.0), 5.6 * sx, 28.0 * sz);

  // Shaded vault tone directly underneath the horizontal stone arch bridge
  c.fillStyle = 'rgba(54,44,32,.36)';
  c.fillRect(toX(-3.2), toZ(-2.55), 6.4 * sx, 5.1 * sz);

  // Subtle lane identity curb bands (West 1道 slate curb, East 3道 sunlit sandstone)
  c.fillStyle = 'rgba(92,102,96,.18)';
  c.fillRect(toX(-16.8), toZ(-13.5), 2.1 * sx, 27 * sz);
  c.fillStyle = 'rgba(228,208,166,.22)';
  c.fillRect(toX(11.1), toZ(-13.5), 3.4 * sx, 27 * sz);

  // Spawn courtyard subtle team trim lines (Blue South +Z, Red North -Z)
  c.fillStyle = 'rgba(48,108,142,.38)';
  c.fillRect(toX(-11.8), toZ(14.8), 23.6 * sx, 0.45 * sz);
  c.fillStyle = 'rgba(156,72,54,.38)';
  c.fillRect(toX(-11.8), toZ(-15.25), 23.6 * sx, 0.45 * sz);

  // Baked ambient occlusion under ground-level solids
  for (const b of blocks.filter(b => b.bottom === 0)) {
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const dx = a * b.w * 0.5, dz = e * b.d * 0.5;
      return [toX(b.x + dx * cos + dz * sin), toZ(b.z + dz * cos - dx * sin)];
    });
    c.shadowColor = 'rgba(52,38,22,.44)';
    c.shadowBlur = 9;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(78,60,38,.22)';
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }
  return canvasMap(c, textures);
}

/**
 * 巷战团队竞技地图。碰撞边界采用项目尺寸 34.0m × 39.2m。
 * 四栋中央建筑形成三条纵向路线。两侧台阶通往横桥，二道从桥下通过，一道有一组半开的可穿射木门。
 * 双方庭院使用 U 形遮蔽墙、两个拱门出口和每队八个出生点，供团队竞技开局与重生使用。
 */
export function buildAlleyWorld(scene) {
  const headless = !scene;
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
  const axis = new T.Vector3(0, 1, 0);

  const warmWallTex = headless ? null : plasterWallSkin(111, {base: '#d7c5a2', frieze: true, courses: true}, textures);
  const plainWallTex = headless ? null : plasterWallSkin(223, {base: '#d1be9b', frieze: false, courses: true}, textures);
  const coolWallTex = headless ? null : plasterWallSkin(337, {base: '#cfc7b5', frieze: false, courses: true}, textures);
  const whiteWallTex = headless ? null : plasterWallSkin(449, {base: '#eae4d7', frieze: false, courses: true, whitewash: true}, textures);
  const bridgeTex = headless ? null : bridgeStoneSkin(563, textures);
  const crateTex = headless ? null : alleyCrateSkin(textures);
  const doorTex = headless ? null : woodenDoorSkin(textures);
  const woodDarkTex = headless ? null : timberSkin(677, '#5c4936', textures);
  const roofSlateTex = headless ? null : timberSkin(787, '#675e57', textures);

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const texKey = opts.skin || 'plain';
    const key = `${col}_${texKey}_${opts.noMap ? 'n' : 'm'}_${opts.metal || 0}_${opts.rough || 0.88}`;
    if (!materials.has(key)) {
      const skinMap = {
        warm: warmWallTex,
        plain: plainWallTex,
        cool: coolWallTex,
        white: whiteWallTex,
        bridge: bridgeTex,
        woodDark: woodDarkTex,
        slate: roofSlateTex,
      };
      const m = new T.MeshStandardMaterial({
        color: col,
        map: opts.noMap ? null : (skinMap[texKey] || plainWallTex),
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

  const woodMat = headless ? null : new T.MeshStandardMaterial({map: crateTex, roughness: 0.92, metalness: 0.03});
  if (woodMat) materials.set('__crate__', woodMat);
  const doorMat = headless ? null : new T.MeshStandardMaterial({map: doorTex, roughness: 0.86, metalness: 0.08});
  if (doorMat) materials.set('__door__', doorMat);
  const awningMat = headless ? null : new T.MeshStandardMaterial({color: '#9e976a', roughness: 0.96, metalness: 0.02});
  if (awningMat) materials.set('__awning__', awningMat);
  const ironMat = headless ? null : new T.MeshStandardMaterial({color: '#2e3438', roughness: 0.56, metalness: 0.62});
  if (ironMat) materials.set('__iron__', ironMat);

  const stuccoWarm = '#dfd0b0';
  const stuccoSand = '#d5c29d';
  const stuccoPale = '#ddd5c2';
  const whiteWash = '#f2ede2';
  const stoneTrim = '#a99b83';
  const bridgeCol = '#dbd0b8';
  const darkTimber = '#584634';
  const shutterBlue = '#486673';
  const slateRoof = '#6e645c';
  const terraRoof = '#c6ad86';

  function crate(x, z, w, d = w, base = 0, h = w, yaw = 0) {
    const rot = yaw ? new T.Quaternion().setFromAxisAngle(axis, yaw) : null;
    put(x, base + h / 2, z, w, h, d, woodMat, rot);
    solid(x, z, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  // Classic CF Alley heavy ajar wooden double door texture & helper removed (built directly at 1道 z = -6.6)

  // =========================================================================
  // 1. 经典 2×2 四栋中央灰泥民宅 (x ∈ [±3.1, ±10.8], z ∈ [±2.95, ±10.7])
  //    屋顶造型与位置严格对齐参考俯视图（西南暗灰斜顶、东北浅砂瓦脊、西北/东南浅灰平顶）
  // =========================================================================
  const houses = [
    // NW 浅灰平顶民宅（潜伏者左屋）
    {x: -6.95, z: -6.825, w: 7.7, d: 7.75, h: 4.9, col: stuccoPale, skin: 'cool', roof: 'flat'},
    // NE 暖砂瓦脊民宅（潜伏者右屋，东侧带木椽屋檐）
    {x: 6.95, z: -6.825, w: 7.7, d: 7.75, h: 5.1, col: stuccoWarm, skin: 'plain', roof: 'ridged'},
    // SW 暗灰斜顶民宅（保卫者左屋，复刻参考图左下深灰顶 + 西侧老城铁艺阳台）
    {x: -6.95, z: 6.825, w: 7.7, d: 7.75, h: 5.1, col: stuccoSand, skin: 'warm', roof: 'gable'},
    // SE 青瓷檐浅灰平顶民宅（保卫者右屋）
    {x: 6.95, z: 6.825, w: 7.7, d: 7.75, h: 4.9, col: stuccoWarm, skin: 'warm', roof: 'flat'},
  ];

  for (const hs of houses) {
    block(hs.x, hs.z, hs.w, hs.d, 0, hs.h, hs.col, {material: 'stone', style: 'building'}, {skin: hs.skin});
    put(hs.x, 0.24, hs.z, hs.w + 0.02, 0.48, hs.d + 0.02, stoneTrim, null, {skin: 'bridge'});
    put(hs.x, hs.h + 0.14, hs.z, hs.w + 0.24, 0.28, hs.d + 0.24, stoneTrim, null, {skin: 'bridge'});

    if (hs.roof === 'gable') {
      put(hs.x, hs.h + 0.44, hs.z, hs.w - 0.1, 0.40, hs.d - 0.2, slateRoof, null, {skin: 'slate'});
      put(hs.x, hs.h + 0.80, hs.z, hs.w - 1.8, 0.34, hs.d - 0.2, '#5a524c', null, {skin: 'slate'});
      put(hs.x, hs.h + 1.06, hs.z, hs.w - 3.6, 0.22, hs.d - 0.2, '#4d4641', null, {skin: 'slate'});
      // 西侧面向 1道 的老城铁艺阳台
      block(hs.x - hs.w / 2 - 0.34, hs.z, 0.68, 4.8, 2.96, 3.14, stoneTrim, {material: 'stone', style: 'building'}, {skin: 'bridge'});
      put(hs.x - hs.w / 2 - 0.64, 3.82, hs.z, 0.08, 0.08, 4.7, ironMat);
      for (let dz = -2.2; dz <= 2.25; dz += 0.44) {
        put(hs.x - hs.w / 2 - 0.64, 3.46, hs.z + dz, 0.05, 0.70, 0.05, ironMat);
      }
    } else if (hs.roof === 'flat') {
      for (const sx of [-1, 1]) put(hs.x + sx * (hs.w / 2 - 0.18), hs.h + 0.48, hs.z, 0.30, 0.44, hs.d - 0.1, stuccoPale, null, {skin: 'cool'});
      for (const sz of [-1, 1]) put(hs.x, hs.h + 0.48, hs.z + sz * (hs.d / 2 - 0.18), hs.w - 0.1, 0.44, 0.30, stuccoPale, null, {skin: 'cool'});
      if (hs.x < 0) put(hs.x - 1.6, hs.h + 0.76, hs.z - 1.7, 1.4, 0.96, 1.4, stoneTrim, null, {skin: 'bridge'});
    } else if (hs.roof === 'ridged') {
      put(hs.x, hs.h + 0.30, hs.z, hs.w - 0.16, 0.14, hs.d - 0.16, stuccoWarm, null, {skin: 'plain'});
      for (let rx = -2.6; rx <= 2.65; rx += 1.3) {
        put(hs.x + rx, hs.h + 0.42, hs.z, 0.58, 0.14, hs.d - 0.28, terraRoof, null, {skin: 'plain'});
      }
      for (let dz = -2.8; dz <= 2.9; dz += 1.4) {
        put(hs.x + hs.w / 2 + 0.24, hs.h - 0.26, hs.z + dz, 0.52, 0.15, 0.15, darkTimber, null, {skin: 'woodDark'});
      }
      put(hs.x + hs.w / 2 + 0.28, hs.h - 0.08, hs.z, 0.62, 0.12, hs.d - 0.4, darkTimber, null, {skin: 'woodDark'});
    }

    // 标志性「四斜撑木雨檐」（复刻视频 00:16 / 00:29 / 01:20 画面中二层窗下的四根斜木撑雨篷）
    for (const faceX of [-1, 1]) {
      const wx = hs.x + faceX * (hs.w / 2 + 0.04);
      for (const wz of [-2.1, 0.2, 2.3]) {
        put(wx, 3.55, hs.z + wz, 0.10, 1.04, 0.80, darkTimber, null, {skin: 'woodDark'});
        put(wx + faceX * 0.04, 3.55, hs.z + wz, 0.04, 0.86, 0.62, hs.x < 0 ? shutterBlue : '#6f5940', null, {noMap: true});
      }
      put(hs.x + faceX * (hs.w / 2 + 0.012), 1.46, hs.z - 0.7, 0.024, 2.20, 1.20, darkTimber, null, {skin: 'woodDark'});
      put(hs.x + faceX * (hs.w / 2 + 0.026), 1.42, hs.z - 0.7, 0.012, 1.98, 0.98, '#4a3a2b', null, {skin: 'woodDark'});
      // 面向 1道 / 3道 或中路外侧安装四斜撑木雨檐
      if ((hs.x < 0 && faceX === 1) || (hs.x > 0 && faceX === -1)) {
        const ex = hs.x + faceX * (hs.w / 2 + 0.42);
        put(ex, 2.86, hs.z + 0.1, 0.86, 0.08, 3.8, darkTimber, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -faceX * 0.24), {skin: 'woodDark'});
        for (const bz of [-1.45, -0.48, 0.48, 1.45]) {
          put(hs.x + faceX * (hs.w / 2 + 0.30), 2.58, hs.z + bz, 0.68, 0.10, 0.11, darkTimber, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), faceX * 0.62), {skin: 'woodDark'});
        }
      }
      // 墙根暗色金属排水铁栅（复刻视频 00:16 / 00:29 墙角地漏）
      put(hs.x + faceX * (hs.w / 2 + 0.34), 0.015, hs.z, 0.52, 0.03, hs.d - 0.4, ironMat);
    }
    for (const faceZ of [-1, 1]) {
      const wz = hs.z + faceZ * (hs.d / 2 + 0.04);
      for (const wx of [-1.8, 1.8]) {
        put(hs.x + wx, 3.55, wz, 0.80, 1.04, 0.10, darkTimber, null, {skin: 'woodDark'});
        put(hs.x + wx, 3.55, wz + faceZ * 0.04, 0.62, 0.86, 0.04, '#5b4a38', null, {noMap: true});
      }
    }
  }

  // =========================================================================
  // 2. 横桥桥面 y = 2.52m，主梁下沿 y = 2.26m，桥口石拱局部更低。
  //    东西两侧各 14 级台阶（0.18m × 0.42m），由一道和三道步行登桥。
  // =========================================================================
  const BRIDGE_BOT = 2.26;
  const BRIDGE_TOP = 2.52;
  const BRIDGE_W = 6.40; // X 跨度：[-3.2, +3.2]，完整跨越 6.2m 宽的中路 2道
  const BRIDGE_D = 4.90; // Z 宽度：[-2.45, +2.45]，宽敞不堵人

  // 桥下四角承重石墩（紧贴四栋房屋内角，保持 x ∈ [-2.55, +2.55] 5.1m 宽敞南北桥洞通行）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(sx * 2.84, sz * 2.70, 0.52, 0.50, 0, BRIDGE_TOP, stoneTrim, {material: 'stone'}, {skin: 'bridge'});
    }
  }

  // 桥口石拱低于主梁。让跳跃、射线和寻路使用同一块石拱的碰撞体。
  for (const sz of [-1, 1]) {
    const az = sz * 2.34;
    const arch = {material: 'stone'};
    for (const sx of [-1, 1]) {
      block(sx * 2.66, az, 0.28, 0.34, 1.58, 2.22, stoneTrim, arch, {skin: 'bridge'});
      block(sx * 2.42, az, 0.44, 0.32, 1.92, 2.28, bridgeCol, arch, {skin: 'bridge'});
      block(sx * 2.02, az, 0.46, 0.32, 2.10, 2.30, bridgeCol, arch, {skin: 'bridge'});
    }
    put(0, 2.39, az, 0.48, 0.32, 0.40, stoneTrim, null, {skin: 'bridge'});
    solid(0, az, 0.48, 0.40, 2.23, BRIDGE_TOP, arch);
  }

  // 横向桥面主梁板 (x ∈ [-3.2, 3.2], z ∈ [-2.45, 2.45])
  block(0, 0, BRIDGE_W, BRIDGE_D, BRIDGE_BOT, BRIDGE_TOP, bridgeCol, {walkSurface: true, material: 'stone', style: 'bridge'}, {skin: 'bridge'});

  // 桥面南北两侧 0.84m 高石质护栏（俯视清晰可见横向双白护栏；中段 x ∈ [-0.75, 0.75] 留 1.5m 跳落口便于快速下桥落入 2道）
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      block(sx * 1.92, sz * 2.33, 2.34, 0.24, BRIDGE_TOP, BRIDGE_TOP + 0.84, bridgeCol, {material: 'stone'}, {skin: 'bridge'});
      block(sx * 1.92, sz * 2.33, 2.42, 0.32, BRIDGE_TOP + 0.84, BRIDGE_TOP + 0.92, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    }
  }

  // 横桥正中央标志性木箱掩体（呼应端游/手游俯拍桥上中央木箱）
  crate(0, 0, 1.15, 1.15, BRIDGE_TOP, 1.22);

  // 东西上桥平滑石阶：14 级 × 0.18m 高 × 0.42m 深（x = ±9.08 -> ±3.20）
  const stairSteps = 14, stairRise = 0.18, stairRun = 0.42, stairStart = 9.08;
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= stairSteps; i++) {
      const xCenter = sign * (stairStart - (i - 0.5) * stairRun);
      const top = +(i * stairRise).toFixed(3);
      put(xCenter, top * 0.5, 0, stairRun, top, BRIDGE_D, i % 2 ? bridgeCol : stuccoPale, null, {skin: 'bridge'});
      solid(xCenter, 0, stairRun + 0.02, BRIDGE_D, 0, top, {walkSurface: true, material: 'stone', style: 'ramp'});
      put(xCenter + sign * (stairRun * 0.5 + 0.008), top - 0.021, 0, 0.04, 0.03, BRIDGE_D - 0.08, stoneTrim, null, {skin: 'bridge'});
    }
    // 紧贴房屋墙根的坡道侧边石台肩（z = ±2.70），防卡墙缝
    for (const sz of [-1, 1]) {
      block(sign * 6.14, sz * 2.70, stairSteps * stairRun, 0.50, 0, BRIDGE_TOP, stoneTrim, {material: 'stone'}, {skin: 'bridge'});
    }
  }

  // =========================================================================
  // 3. 中路 2道 拱门过梁 + 经典「1道对开木门」（复刻战术地图红圈处的 1道斜开双扇木门）
  // =========================================================================
  // 3a. 2道 南北入口顶部石质过梁（纯上方门楣 y = 3.25..4.85m，还原端游俯拍中路两端横梁阴影，地面保持畅通）
  for (const sz of [-1, 1]) {
    const lz = sz * 10.55;
    block(0, lz, 6.20, 0.56, 3.25, 4.85, stuccoPale, {material: 'stone', style: 'wall'}, {skin: 'cool'});
    put(0, 4.96, lz, 6.32, 0.22, 0.72, stoneTrim, null, {skin: 'bridge'});
    // 两侧墙角贴壁门柱（实体碰撞，杜绝透过视觉墙角单向穿射）
    for (const sx of [-1, 1]) {
      block(sx * 2.98, lz, 0.24, 0.62, 0, 3.25, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    }
  }
  // 东西上桥入口顶部拱梁（y = 3.25..4.85m，不挡上桥通行与视野）
  for (const sx of [-1, 1]) {
    const lx = sx * 10.65;
    block(lx, 0, 0.56, 5.90, 3.25, 4.85, stuccoPale, {material: 'stone', style: 'wall'}, {skin: 'cool'});
    put(lx, 4.96, 0, 0.72, 0.22, 6.02, stoneTrim, null, {skin: 'bridge'});
  }

  // 3b. 中路 2道 桥洞南北两侧经典木箱阵（复刻 01 / 04 / 08 截图：桥下对狙与穿箱交火核心掩体，中央保留 2.8m 顺畅通道）
  for (const sz of [-1, 1]) {
    crate(-2.06, sz * 3.85, 1.20, 1.20, 0, 1.22);
    crate(2.06, sz * 3.85, 1.20, 1.20, 0, 1.22);
  }
  // 2道 错位掩体低箱
  crate(-1.82, 7.15, 1.12, 1.12, 0, 1.18);
  crate(1.82, -7.15, 1.12, 1.12, 0, 1.18);

  // =========================================================================
  // 4. 1道（西侧短巷 x ∈ [-17.0, -10.8]）：
  //    经典「1道半开对开木门」(z = -6.6，紧贴潜伏者侧左屋)、遮阳廊檐、密集错位木箱群
  // =========================================================================
  // 标志性「1道对开木门」（严格对应视频 00:06 / 00:46 & 战术图红圈：x ∈ [-17.0, -10.8], z = -6.6）
  {
    const doorZ = -6.60;
    const doorH = 2.82;
    // 左右条石拱门门垛（复刻视频 00:06 灰砖石砌门框）
    block(-16.55, doorZ, 0.90, 0.68, 0, 4.85, bridgeCol, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    block(-11.25, doorZ, 0.90, 0.68, 0, 4.85, bridgeCol, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    // 门洞上方条石过梁 (y = 2.82..4.85m) + 阶梯弧角拱肩 + 深色木门框（全部具备实体碰撞）
    block(-13.90, doorZ, 4.40, 0.62, doorH, 4.85, bridgeCol, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    block(-13.90, doorZ, 4.48, 0.72, doorH - 0.11, doorH + 0.03, darkTimber, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
    put(-13.90, 4.96, doorZ, 6.24, 0.22, 0.78, stoneTrim, null, {skin: 'bridge'});
    // 石拱双角倒角拱肩（实体碰撞）
    block(-15.92, doorZ, 0.34, 0.70, doorH - 0.36, doorH, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    block(-11.88, doorZ, 0.34, 0.70, doorH - 0.36, doorH, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
    for (const jx of [-16.06, -11.74]) {
      block(jx, doorZ, 0.18, 0.70, 0, doorH, darkTimber, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
    }
    // 门槛地面暗色金属排水铁栅（视频 00:06 / 00:46 门下标志性铁栅！）
    put(-13.90, 0.016, doorZ, 4.35, 0.03, 0.68, ironMat);
    // 两扇经典斜开重木门扇（material: 'wood' 可穿射！左扇向南斜开、右扇向北斜开，中央留 2.05m 畅通门缝）
    const leafW = 1.24, leafThick = 0.18;
    const yawL = -0.48;
    const lx = -15.46, lz = doorZ + 0.30;
    put(lx, doorH * 0.5, lz, leafW, doorH, leafThick, doorMat, new T.Quaternion().setFromAxisAngle(axis, yawL));
    solid(lx, lz, leafW, leafThick, 0, doorH, {yaw: yawL, material: 'wood', style: 'door'});
    const yawR = -0.42;
    const rx = -12.34, rz = doorZ - 0.26;
    put(rx, doorH * 0.5, rz, leafW, doorH, leafThick, doorMat, new T.Quaternion().setFromAxisAngle(axis, yawR));
    solid(rx, rz, leafW, leafThick, 0, doorH, {yaw: yawR, material: 'wood', style: 'door'});
  }

  block(-15.9, -0.1, 2.20, 9.0, 3.66, 3.90, stuccoPale, {material: 'stone', style: 'wall'}, {skin: 'cool'});
  for (const pz of [-4.3, -1.4, 1.4, 4.1]) {
    block(-14.92, pz, 0.20, 0.20, 0, 3.76, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
  }
  block(-16.0, -0.1, 1.9, 4.2, 0, 0.54, bridgeCol, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
  for (const sz of [-1, 1]) {
    block(-16.0, -0.1 + sz * 2.32, 1.9, 0.44, 0, 0.36, stuccoPale, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
    block(-16.0, -0.1 + sz * 2.74, 1.9, 0.44, 0, 0.18, bridgeCol, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
  }
  // 1道保卫者侧错位双木箱 + 潜伏者侧门后补位木箱
  crate(-13.8, 6.9, 1.32, 1.32, 0, 2.36);
  crate(-12.45, 7.6, 1.10, 1.10, 0, 1.18);
  crate(-12.15, -9.8, 1.24, 1.24, 0, 1.22);
  // 桥口外侧错位掩体低箱（留足西桥口直入通道）
  crate(-13.65, 2.25, 1.18, 1.18, 0, 1.22, 0.22);
  block(-16.25, 10.2, 1.3, 1.05, 0, 1.24, stuccoSand, {material: 'stone'}, {skin: 'plain'});
  block(-16.25, -10.2, 1.3, 1.05, 0, 1.24, stuccoSand, {material: 'stone'}, {skin: 'plain'});

  // =========================================================================
  // 5. 3道（东侧长巷 x ∈ [+10.8, +17.0]）：开阔分段视野、中远距步枪/狙击对枪
  // =========================================================================
  put(15.75, 3.58, -5.8, 2.50, 0.12, 5.0, awningMat, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 0.14));
  for (const pz of [-8.1, -3.5]) {
    block(14.58, pz, 0.14, 0.14, 0, 3.56, darkTimber, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
  }
  crate(15.85, -6.0, 1.24, 1.24, 0, 1.24);
  crate(16.05, -9.6, 1.22, 1.22, 0, 1.24);

  block(15.85, 6.6, 2.1, 4.0, 0, 0.54, bridgeCol, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
  for (const sz of [-1, 1]) {
    block(15.85, 6.6 + sz * 2.22, 2.1, 0.44, 0, 0.36, stuccoPale, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
    block(15.85, 6.6 + sz * 2.64, 2.1, 0.44, 0, 0.18, bridgeCol, {walkSurface: true, material: 'stone', style: 'ramp'}, {skin: 'bridge'});
  }
  crate(15.65, 7.2, 1.28, 1.28, 0.54, 1.22);
  crate(16.20, 5.7, 1.22, 1.22, 0.54, 1.84);
  // 3道中段经典毛石矮护墙（复刻视频 01:20 侧巷石砌矮墙掩体）
  block(15.85, 0.0, 1.32, 2.40, 0, 1.18, bridgeCol, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
  block(15.85, 0.0, 1.44, 2.52, 1.17, 1.25, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});

  // =========================================================================
  // 6. 南北防堵家出生区 + 经典「白房」方窗架点位 (z ∈ [±14.2, ±19.6])
  // =========================================================================
  for (const sign of [-1, 1]) {
    const wz = sign * 14.2;
    const accentCol = sign > 0 ? '#2b5e7c' : '#8e3f2f';

    // 中央 U 型主遮蔽墙 x ∈ [-8.2, +8.2]（阻断 2道 中门与横桥直视出生点；侧翼与主墙对缝零重叠）
    block(0, wz, 16.4, 0.78, 0, 4.80, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'warm'});
    put(0, 4.92, wz, 16.65, 0.24, 0.96, stoneTrim, null, {skin: 'bridge'});
    for (const side of [-1, 1]) {
      block(side * 7.85, sign * 15.495, 0.70, 1.81, 0, 4.55, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'plain'});
      put(side * 7.85, 4.68, sign * 15.535, 0.84, 0.22, 1.89, stoneTrim, null, {skin: 'bridge'});
    }
    put(0, 3.55, wz - sign * 0.43, 5.4, 0.34, 0.08, accentCol, null, {noMap: true});
    put(0, 3.55, wz + sign * 0.43, 5.4, 0.34, 0.08, accentCol, null, {noMap: true});

    // 左右外翼「白房」墙体与标志性方窗 (x ∈ [-17.0,-12.0] 与 [+12.0,+17.0])
    for (const side of [-1, 1]) {
      block(side * 12.90, wz, 1.80, 0.78, 0, 4.55, whiteWash, {material: 'stone', style: 'wall'}, {skin: 'white'});
      block(side * 16.15, wz, 1.70, 0.78, 0, 4.55, whiteWash, {material: 'stone', style: 'wall'}, {skin: 'white'});
      block(side * 14.55, wz, 1.50, 0.78, 0, 1.24, whiteWash, {material: 'stone', style: 'wall'}, {skin: 'white'});
      block(side * 14.55, wz, 1.50, 0.78, 2.34, 4.55, whiteWash, {material: 'stone', style: 'wall'}, {skin: 'white'});
      block(side * 14.55, wz, 1.56, 0.90, 1.22, 1.30, stoneTrim, {material: 'stone', style: 'wall'}, {skin: 'bridge'});
      block(side * 14.55, wz, 1.60, 0.90, 2.27, 2.41, darkTimber, {material: 'wood', style: 'wall'}, {skin: 'woodDark'});
      put(side * 14.50, 4.64, sign * 15.9, 5.0, 0.24, 3.4, whiteWash, null, {skin: 'white'});

      // 双 3.8m 宽主出口拱门（门洞两侧敞开木门扇贴壁内开实体化、零铰链缝隙，门外转向空间与 8v8 通行全畅通）
      block(side * 10.10, wz, 3.9, 0.86, 3.46, 4.70, stuccoPale, {material: 'stone', style: 'wall'}, {skin: 'cool'});
      put(side * 10.10, 4.80, wz, 4.0, 0.20, 0.98, stoneTrim, null, {skin: 'bridge'});
      block(side * 8.29, wz + sign * 0.32, 0.18, 0.88, 0, 3.10, doorMat, {material: 'wood', style: 'wall'});
      block(side * 11.91, wz + sign * 0.32, 0.18, 0.88, 0, 3.10, doorMat, {material: 'wood', style: 'wall'});
      crate(side * 10.4, sign * 12.2, 1.12, 1.12, 0, 1.16);
    }

    // 外围城墙 + 屋顶标志性暗铁护栏（复刻视频 00:16 / 00:29 / 01:37 远景墙顶长栏杆）
    block(0, sign * 20.0, 35.6, 0.80, 0, 5.4, stuccoSand, {material: 'stone', style: 'wall'}, {skin: 'plain'});
    put(0, 5.56, sign * 20.0, 35.9, 0.32, 1.02, stoneTrim, null, {skin: 'bridge'});
    put(0, 6.46, sign * 19.65, 34.0, 0.07, 0.07, ironMat);
    for (let rx = -16.5; rx <= 16.5; rx += 1.1) {
      put(rx, 6.08, sign * 19.65, 0.05, 0.76, 0.05, ironMat);
    }
  }
  for (const sx of [-1, 1]) {
    block(sx * 17.4, 0, 0.80, 39.2, 0, 5.4, stuccoWarm, {material: 'stone', style: 'wall'}, {skin: 'warm'});
    put(sx * 17.4, 5.56, 0, 1.02, 0.32, 38.98, stoneTrim, null, {skin: 'bridge'});
    for (let z = -16; z <= 16; z += 5.5) {
      put(sx * 17.18, 2.65, z, 0.32, 5.3, 0.62, stoneTrim, null, {skin: 'bridge'});
    }
  }

  // =========================================================================
  // 7. 出生点。先走到 U 形墙外侧，再沿拱门通道向场内走。
  // =========================================================================
  const team0Spawns = [];
  const team1Spawns = [];
  const spawnLayout = [
    [-4.8, 17.3], [4.8, 17.3],
    [-1.6, 17.3], [1.6, 17.3],
    [-4.8, 18.6], [4.8, 18.6],
    [-1.6, 18.6], [1.6, 18.6],
  ];
  for (const [x, z] of spawnLayout) {
    const cornerX = Math.sign(x) * 9.25;
    const cornerZ = 17;
    team0Spawns.push({x, z, y: 0, yaw: Math.atan2(x - cornerX, z - cornerZ)});
    team1Spawns.push({x, z: -z, y: 0, yaw: Math.atan2(x - cornerX, cornerZ - z)});
  }
  const spawns = [team0Spawns, team1Spawns];
  const ffaSpawns = [
    {x: -4.8, z: 17.3, y: 0, yaw: 1.5, zone: 'S1'}, {x: 4.8, z: 17.3, y: 0, yaw: -1.5, zone: 'S2'},
    {x: -4.8, z: -17.3, y: 0, yaw: 1.64, zone: 'N1'}, {x: 4.8, z: -17.3, y: 0, yaw: -1.64, zone: 'N2'},
    {x: -13.6, z: 11.5, y: 0, yaw: 0, zone: 'SW'}, {x: 13.4, z: 11.5, y: 0, yaw: 0, zone: 'SE'},
    {x: -13.6, z: -11.5, y: 0, yaw: Math.PI, zone: 'NW'}, {x: 13.4, z: -11.5, y: 0, yaw: Math.PI, zone: 'NE'},
    {x: -13.6, z: 0.5, y: 0, yaw: -Math.PI / 2, zone: 'W'}, {x: 13.4, z: -0.5, y: 0, yaw: Math.PI / 2, zone: 'E'},
    {x: -6.2, z: 11.2, y: 0, yaw: 0, zone: 'MSW'}, {x: 6.2, z: 11.2, y: 0, yaw: 0, zone: 'MSE'},
    {x: -6.2, z: -11.2, y: 0, yaw: Math.PI, zone: 'MNW'}, {x: 6.2, z: -11.2, y: 0, yaw: Math.PI, zone: 'MNE'},
    {x: 0.0, z: 6.2, y: 0, yaw: 0, zone: 'CM1'}, {x: 0.0, z: -6.2, y: 0, yaw: Math.PI, zone: 'CM2'}
  ];

  // 东西横向中桥穿插路线（供冲锋枪绕后 Bot 登桥换线与战术平面图指示）
  vents.push({entry: {x: -13.4, z: -0.55, y: 0}, exit: {x: 13.4, z: -0.55, y: 0}});
  vents.push({entry: {x: 13.4, z: 0.55, y: 0}, exit: {x: -13.4, z: 0.55, y: 0}});

  const bounds = {minX: -17.0, maxX: 17.0, minZ: -19.6, maxZ: 19.6};
  const ai = {
    lanes: [-13.6, 0, 13.4],
    bridgeY: BRIDGE_TOP,
    spawnZoneZ: [14.4, -14.4],
    snipers: [
      [
        {x: 0.0, y: 0, z: 6.2, yaw: 0},                   // 2道 桥下中门经典对狙位
        {x: 1.5, y: BRIDGE_TOP, z: -1.4, yaw: 0},         // 横向中桥桥上压制北中门
        {x: 13.2, y: 0, z: 10.6, yaw: 0},                 // 3道 东侧长巷架狙
        {x: -13.4, y: 0, z: 10.2, yaw: 0},                // 1道 西侧短巷架点
      ],
      [
        {x: 0.0, y: 0, z: -6.2, yaw: Math.PI},            // 2道 桥下中门反架
        {x: -1.5, y: BRIDGE_TOP, z: 1.4, yaw: Math.PI},   // 横向中桥桥上压制南中门
        {x: 13.2, y: 0, z: -10.6, yaw: Math.PI},          // 3道 东侧长巷反架
        {x: -13.4, y: 0, z: -10.2, yaw: Math.PI},         // 1道 西侧短巷反架
      ],
    ],
  };

  if (headless) {
    return {id: 'alley', bounds, spawns, ffaSpawns, solids, vents, ai};
  }

  // =========================================================================
  // 8. 3D 场景渲染：街巷铺地、阵营路标、老城天际线、桥下补光与天空
  // =========================================================================
  const floorGeo = new T.PlaneGeometry(35, 41);
  const floorMat = new T.MeshStandardMaterial({map: alleyFloorSkin(solids, textures), roughness: 0.94});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const outerGeo = new T.PlaneGeometry(420, 420);
  const outerMat = new T.MeshStandardMaterial({color: '#bca882', roughness: 0.98});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outerGround = new T.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.18;
  scene.add(outerGround);

  function stencil(words, x, y, z, w, h, invert = false, paint = '#3a4a52') {
    const c = sheet(512, 128);
    c.fillStyle = '#332c24';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#e6dcc5';
    c.fillRect(6, 6, 500, 116);
    c.fillStyle = paint;
    c.fillRect(10, 10, 492, 108);
    c.fillStyle = '#f2e6ca';
    c.font = 'bold 62px "Microsoft YaHei", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, 256, 66, 468);
    const geo = new T.PlaneGeometry(w, h);
    const m = new T.MeshStandardMaterial({map: canvasMap(c, textures), roughness: 0.92});
    geometries.push(geo);
    materials.set(`__sign_${words}_${x}_${z}__`, m);
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    if (invert) mesh.rotation.y = Math.PI;
    scene.add(mesh);
  }
  stencil('01 / 保卫者', 0, 2.48, 14.62, 3.5, 0.82, false, '#28526b');
  stencil('02 / 潜伏者', 0, 2.48, -14.62, 3.5, 0.82, true, '#853c2f');
  stencil('中门 / MID', 0, 3.65, 10.83, 2.8, 0.62, false, '#5b5246');
  stencil('中门 / MID', 0, 3.65, -10.83, 2.8, 0.62, true, '#5b5246');

  const skylineBlocks = [
    [-28, -20, 14, 11.5, 16, '#cbb997'], [-29, 0, 13, 9.2, 20, '#d2c2a2'], [-28, 20, 15, 12.2, 16, '#c5b28f'],
    [28, -19, 14, 10.6, 17, '#d4c5a6'], [29, 2, 13, 12.8, 19, '#c6b493'], [28, 21, 14, 9.8, 16, '#d0bfa0'],
    [-12, -30, 18, 11.0, 11, '#cbb998'], [12, -31, 20, 13.5, 12, '#d5c6a7'],
    [-11, 31, 19, 12.0, 11, '#cfc0a0'], [13, 30, 18, 10.4, 12, '#c7b594'],
    [-38, -34, 6.5, 22.0, 6.5, '#c9b796'], [40, 32, 7.0, 20.5, 7.0, '#d0bf9f'],
  ];
  for (const [bx, bz, bw, bh, bd, col] of skylineBlocks) {
    put(bx, bh / 2 - 0.1, bz, bw, bh, bd, col, null, {skin: 'cool'});
    put(bx, bh + 0.12, bz, bw + 0.4, 0.36, bd + 0.4, stoneTrim, null, {skin: 'bridge'});
  }
  for (const [hx, hz, rx, ry, rz] of [[-78, -84, 52, 18, 36], [76, -88, 58, 22, 40], [86, 80, 54, 17, 38], [-82, 82, 50, 19, 36]]) {
    const hGeo = new T.ConeGeometry(rx, ry, 7);
    geometries.push(hGeo);
    const hMesh = new T.Mesh(hGeo, outerMat);
    hMesh.position.set(hx, ry * 0.45 - 1, hz);
    hMesh.scale.z = rz / rx;
    scene.add(hMesh);
  }

  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const vaultLight = new T.PointLight(0xffdfb2, 2.8, 12, 1.5);
  vaultLight.position.set(0, 2.02, 0);
  scene.add(vaultLight);

  const dustCount = 160;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustRng = randomSource(919);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (dustRng() - 0.5) * 34;
    dustPositions[i * 3 + 1] = 0.5 + dustRng() * 5.6;
    dustPositions[i * 3 + 2] = (dustRng() - 0.5) * 40;
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPositions, 3));
  const dustMat = new T.PointsMaterial({color: '#f5e4c2', size: 0.08, transparent: true, opacity: 0.36, depthWrite: false});
  geometries.push(dustGeo);
  materials.set('__dust__', dustMat);
  const dustPoints = new T.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const sky = new T.Color('#c8d4dc');
  scene.fog = new T.FogExp2(sky, 0.0042);
  scene.background = sky;

  const sun = new T.DirectionalLight(0xffedd0, 2.38);
  sun.position.set(-36, 48, -32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -36, right: 36, top: 36, bottom: -36, near: 10, far: 135});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const hemi = new T.HemisphereLight(0xdff0ff, 0xc4ab84, 1.28);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(380, 32, 20);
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
        vec3 s = normalize(vec3(-.56, mix(.58, .18, dusk), -.48));
        float h = max(n.y, 0.0);
        float d = max(dot(n, s), 0.0);
        vec3 dayCol = mix(vec3(.86, .84, .78), vec3(.19, .49, .80), pow(h, .48));
        vec2 uv = n.xz / (h + .16) * 1.7;
        float cl = noise(uv) * .55 + noise(uv * 2.2) * .30 + noise(uv * 4.5) * .15;
        dayCol = mix(dayCol, vec3(.98, .96, .92), smoothstep(.52, .80, cl) * smoothstep(.04, .26, h) * .58);
        dayCol += vec3(.36, .24, .10) * pow(d, 9.0);
        dayCol += vec3(.98, .92, .74) * smoothstep(.9982, .9996, d);
        vec3 duskCol = mix(vec3(.88, .46, .26), vec3(.16, .16, .38), pow(h, .54));
        duskCol += vec3(.84, .36, .12) * pow(d, 6.0);
        duskCol += vec3(1.0, .66, .30) * smoothstep(.9978, .9995, d);
        gl_FragColor = vec4(mix(dayCol, duskCol, dusk), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  geometries.push(skyGeo);
  materials.set('__sky__', skyMat);
  scene.add(new T.Mesh(skyGeo, skyMat));

  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute(
    [-0.07, 0.01, 0.14, 0.62, 0.13, -0.05, 0.36, 0.07, -0.12, 0.36, 0.07, -0.12, 0.62, 0.13, -0.05, 0.88, 0.04, -0.13], 3
  ));
  wingGeo.computeVertexNormals();
  const wingMat = new T.MeshBasicMaterial({color: '#46413b', side: T.DoubleSide});
  geometries.push(wingGeo);
  materials.set('__wing__', wingMat);
  const birds = [];
  for (let i = 0; i < 5; i++) {
    const body = new T.Group(), wings = [];
    for (const s of [-1, 1]) {
      const wing = new T.Mesh(wingGeo, wingMat);
      wing.scale.x = s;
      body.add(wing);
      wings.push(wing);
    }
    body.scale.setScalar(0.58 + (i % 3) * 0.12);
    scene.add(body);
    birds.push({body, wings});
  }

  const fx = makeEffects(scene);

  function setTime(mode) {
    const late = mode === 'dusk';
    dusk.value = late ? 1 : 0;
    sun.color.set(late ? '#ff9658' : '#ffedd0');
    sun.intensity = late ? 1.85 : 2.38;
    sun.position.set(-36, late ? 19 : 48, -32);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#b69ec8' : '#dff0ff');
    hemi.groundColor.set(late ? '#7d5b44' : '#c4ab84');
    hemi.intensity = late ? 1.08 : 1.28;
    vaultLight.intensity = late ? 3.8 : 2.8;
    sky.set(late ? '#c28060' : '#c8d4dc');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0066 : 0.0042;
    dustMat.color.set(late ? '#f0a672' : '#f5e4c2');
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
      body.visible = i < (level === 'low' ? 2 : level === 'medium' ? 3 : 5);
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
        let x = pos[i * 3] + dt * 0.85;
        let z = pos[i * 3 + 2] + dt * 0.35;
        if (x > 17) x = -17;
        if (z > 20) z = -20;
        pos[i * 3] = x;
        pos[i * 3 + 2] = z;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    birds.forEach(({body, wings}, i) => {
      if (!body.visible) return;
      const t = timeSeconds * 0.085 + i * 1.4;
      body.position.set(Math.cos(t) * (15 + i * 1.6), 13.5 + i * 0.7 + Math.sin(t * 2) * 0.5, Math.sin(t) * (18 + i * 1.1));
      body.rotation.y = -t;
      const flap = 0.15 + Math.sin(timeSeconds * 5.2 + i) * 0.34;
      wings[0].rotation.z = -flap;
      wings[1].rotation.z = flap;
    });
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
    id: 'alley',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    menuCamera: {pos: [1.8, 7.6, 10.0], lookAt: [0.2, 2.2, -1.2]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
