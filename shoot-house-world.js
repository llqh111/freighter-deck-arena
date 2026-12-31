import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

// ============================================================================
// Shoot House（训练场）项目参数卡
// 尺寸按 MW2019 俯视长宽比、ISO 货柜 2.44m 宽、角色身高 1.74m 与引擎步高 0.22m 校准。
// 无官方米制图纸，不宣称 1:1。详见 docs/shoot-house-reference.md。
// 引擎轴向：+Z = 西 / Alpha Gate，-Z = 东 / Bravo Gate，+X = 北，-X = 南。
// ============================================================================
export const SHOOT_HOUSE_PARAMS = {
  bounds: {minX: -12.8, maxX: 12.8, minZ: -25.7, maxZ: 25.7},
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
      ? `rgba(42,34,24,${(darkAlpha * (0.4 + r() * 0.8)).toFixed(3)})`
      : `rgba(246,235,210,${(lightAlpha * (0.4 + r() * 0.8)).toFixed(3)})`;
    c.fillRect(x, y, 0.9 + r() * 2.1, 0.9 + r() * 2.1);
  }
}

// 烘培式战术地面贴图（含三线尘土路径、水泥垫板、车道轮迹、安全警戒线与贴地接触 AO）
function shootHouseGroundSkin(solids, bounds, textures) {
  const w = 1024, h = 1024, c = sheet(w, h), r = randomSource(19);
  const dx = bounds.maxX - bounds.minX, dz = bounds.maxZ - bounds.minZ;
  const sx = w / dx, sz = h / dz;
  const toX = wx => (wx - bounds.minX) * sx;
  const toZ = wz => (wz - bounds.minZ) * sz;

  // 1. 晒干砂土与碎石基底
  c.fillStyle = '#c5b08a';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    const px = r() * w, py = r() * h, rad = 24 + r() * 90;
    const g = c.createRadialGradient(px, py, 3, px, py, rad);
    g.addColorStop(0, r() > 0.48 ? 'rgba(156,130,88,.18)' : 'rgba(228,212,178,.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // 2. 三线交火踩踏尘土路径与轮胎碾压迹
  const lanePaths = [
    [-2.4, 2.4, -17.5, 17.5, 'rgba(148,125,88,0.22)'],      // 中路主轴
    [6.0, 11.4, -16.8, 16.8, 'rgba(140,118,84,0.18)'],      // 北货柜巷
    [-11.2, -5.2, -16.5, 16.5, 'rgba(136,112,78,0.19)'],    // 南废车场
  ];
  for (const [xa, xb, za, zb, col] of lanePaths) {
    c.fillStyle = col;
    c.fillRect(toX(xa), toZ(za), (xb - xa) * sx, (zb - za) * sz);
  }

  // 3. 水泥地坪（Alpha/Bravo 出生区、办公楼下穿通道、棚户区地基、货柜卸货坪）
  const slabs = [
    [-12.2, 12.2, 16.4, 20.8, '#9d988c'],
    [-12.2, 12.2, -20.8, -16.4, '#9d988c'],
    [-2.9, 5.6, 5.4, 12.8, '#8d8b84'],
    [-11.9, -7.3, -14.6, -10.3, '#8f8574'],
    [7.2, 12.2, 3.2, 16.2, '#999284'],
  ];
  for (const [xa, xb, za, zb, col] of slabs) {
    const x0 = toX(xa), y0 = toZ(za), rw = (xb - xa) * sx, rh = (zb - za) * sz;
    c.fillStyle = col;
    c.fillRect(x0, y0, rw, rh);
    c.strokeStyle = 'rgba(54,48,40,0.34)';
    c.lineWidth = 1.6;
    c.strokeRect(x0, y0, rw, rh);
    // 伸缩缝格网
    c.strokeStyle = 'rgba(48,44,38,0.18)';
    c.lineWidth = 1;
    for (let x = xa + 2.4; x < xb - 0.5; x += 2.4) {
      c.beginPath(); c.moveTo(toX(x), y0); c.lineTo(toX(x), y0 + rh); c.stroke();
    }
    for (let z = za + 2.4; z < zb - 0.5; z += 2.4) {
      c.beginPath(); c.moveTo(x0, toZ(z)); c.lineTo(x0 + rw, toZ(z)); c.stroke();
    }
  }

  // 4. 战术靶场标线（Alpha 蓝线 / Bravo 红线 / 下穿入口黄黑警示带）
  c.fillStyle = 'rgba(52,112,148,0.44)';
  c.fillRect(toX(-6.8), toZ(17.75), 13.6 * sx, 0.30 * sz);
  c.fillStyle = 'rgba(164,62,48,0.44)';
  c.fillRect(toX(-6.8), toZ(-18.05), 13.6 * sx, 0.30 * sz);

  // Underpass 入口警示黄线
  for (const zMark of [5.45, 12.75]) {
    c.fillStyle = 'rgba(218,174,64,0.58)';
    c.fillRect(toX(-1.62), toZ(zMark - 0.14), 3.24 * sx, 0.28 * sz);
    c.fillStyle = 'rgba(34,32,28,0.55)';
    for (let u = -1.5; u < 1.5; u += 0.45) {
      c.fillRect(toX(u), toZ(zMark - 0.14), 0.20 * sx, 0.28 * sz);
    }
  }

  // 5. 细碎砾石与风化砂粒
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(68,54,36,0.11)' : 'rgba(246,236,214,0.12)';
    c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
  }

  // 6. 贴地接触阴影 AO（对齐 world.js deckSkin 烘培工艺）
  for (const b of solids.filter(s => s.bottom <= 0.05 && s.top >= 0.4 && !s.walkSurface)) {
    const yaw = b.yaw || 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      const ox = a * b.w * 0.5, oz = e * b.d * 0.5;
      return [toX(b.x + ox * cos + oz * sin), toZ(b.z + oz * cos - ox * sin)];
    });
    c.shadowColor = 'rgba(24,18,12,0.52)';
    c.shadowBlur = 10;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 3;
    c.fillStyle = 'rgba(46,38,28,0.34)';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.shadowOffsetX = c.shadowOffsetY = c.shadowBlur = 0;
  }

  return canvasMap(c, textures);
}

// 运输船同级 ISO 货柜纹理（立体波纹阴影 + 锈蚀垂渍 + 角件 + 军事编组喷字 + 门锁杆）
function isoContainerSkin(seed, baseHex, label, door, textures) {
  const w = door ? 384 : 768, h = 320, c = sheet(w, h), r = randomSource(seed + 33);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);

  // 波纹压型钢板立体明暗
  for (let i = 12; i < w - 10; i += door ? 48 : 27) {
    const g = c.createLinearGradient(i, 0, i + 19, 0);
    g.addColorStop(0, 'rgba(8,14,18,.44)');
    g.addColorStop(0.24, 'rgba(8,14,18,.18)');
    g.addColorStop(0.76, 'rgba(230,224,200,.12)');
    g.addColorStop(1, 'rgba(235,232,216,.32)');
    c.fillStyle = g;
    c.fillRect(i, 9, 19, h - 19);
  }
  // 顶部与底部积灰压暗
  const stain = c.createLinearGradient(0, 0, 0, h);
  stain.addColorStop(0, 'rgba(30,22,16,.40)');
  stain.addColorStop(0.16, 'rgba(34,28,20,.04)');
  stain.addColorStop(0.72, 'rgba(34,28,20,.05)');
  stain.addColorStop(1, 'rgba(38,30,22,.48)');
  c.fillStyle = stain;
  c.fillRect(0, 0, w, h);

  // 锈渍与沙漠风沙流痕
  for (let i = 0; i < 160; i++) {
    const x = r() * w, y = r() > 0.35 ? 0 : r() * h;
    c.fillStyle = `rgba(88,48,26,${(0.05 + r() * 0.16).toFixed(3)})`;
    c.fillRect(x, y, 1 + r() * 4, 10 + r() * 64);
  }

  c.fillStyle = 'rgba(238,228,202,.84)';
  if (!door) {
    c.font = 'bold 46px Arial';
    c.fillText(label, 46, 102);
    c.font = 'bold 14px monospace';
    c.fillText('TACTICAL RANGE  /  ' + (40821 + seed * 313), 48, 128);
    c.font = 'bold 13px monospace';
    c.fillText('MAX. GR.  30 480 KG', w - 172, h - 52);
    c.fillText('SECTOR  /  CQB-03', w - 172, h - 34);
  } else {
    c.font = 'bold 16px monospace';
    c.fillText('RNGU ' + (712040 + seed * 419), 202, 50);
    c.fillText('22G1', 202, 70);
    c.fillStyle = '#d9a93c';
    c.fillRect(232, 168, 36, 33);
    c.fillStyle = '#24262b';
    c.font = 'bold 24px monospace';
    c.fillText('!', 242, 193);
    for (const x of [51, 135, 248, 333]) {
      c.fillStyle = '#262b2c'; c.fillRect(x - 3, 8, 8, h - 17);
      c.fillStyle = '#a4a69f'; c.fillRect(x, 8, 4, h - 17);
      for (const y of [53, 155, 263]) { c.fillStyle = '#707674'; c.fillRect(x - 5, y, 14, 7); }
      c.fillStyle = '#a4a69f'; c.fillRect(x - 14, 229, 28, 4);
    }
    c.fillStyle = '#22282a'; c.fillRect(w / 2 - 2, 1, 5, h);
  }

  for (const y of [3, h - 10]) {
    c.fillStyle = 'rgba(15,20,20,.6)'; c.fillRect(0, y, w, 7);
    c.fillStyle = 'rgba(235,218,180,.30)'; c.fillRect(0, y, w, 2);
  }
  for (const x of [2, w - 12]) {
    c.fillStyle = 'rgba(35,36,32,.56)'; c.fillRect(x, 0, 10, h);
    for (const y of [0, h - 22]) {
      c.fillStyle = '#585750'; c.fillRect(x - 2, y, 13, 22);
      c.fillStyle = '#232622'; c.fillRect(x + 1, y + 5, 7, 9);
    }
  }
  grain(c, w, h, seed + 96, 4600, 0.12, 0.11);
  return canvasMap(c, textures);
}

// 风化混凝土砌块墙（带灰缝凹影、顶部高光、墙根沙尘与水渍）
function cinderSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#9b9589';
  c.fillRect(0, 0, w, h);
  const rows = 10, cols = 6, rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh, off = (row % 2) * cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const d = Math.floor((r() - 0.5) * 24);
      c.fillStyle = `rgb(${156 + d},${149 + d},${136 + d})`;
      c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      c.fillStyle = 'rgba(255,248,232,0.18)';
      c.fillRect(x + 2, y + 2, cw - 4, 2.2);
      c.fillStyle = 'rgba(44,38,32,0.42)';
      c.fillRect(x, y, cw, 2.2);
      c.fillRect(x, y, 2.2, rh);
    }
  }
  // 垂直水渍与墙根风沙压暗
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(62,54,44,${(0.04 + r() * 0.06).toFixed(3)})`;
    c.fillRect(r() * w, r() * h * 0.4, 3 + r() * 9, 40 + r() * 140);
  }
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(44,38,30,0.18)');
  grad.addColorStop(0.12, 'rgba(255,248,232,0.06)');
  grad.addColorStop(0.74, 'rgba(138,118,86,0.05)');
  grad.addColorStop(1, 'rgba(98,82,58,0.34)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, seed + 3, 4200, 0.09, 0.09);
  return canvasMap(c, textures);
}

// CQB 靶场胶合板战术隔墙（木龙骨框 + 螺栓 + 弹痕 + 靶场编号条纹）
function ballisticPlywoodSkin(seed, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#b48d5c';
  c.fillRect(0, 0, w, h);
  // 拼接胶合板分块
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 4; row++) {
      const x = col * 256, y = row * 128;
      const tone = Math.floor((r() - 0.5) * 18);
      c.fillStyle = `rgb(${178 + tone},${140 + Math.floor(tone * 0.85)},${92 + Math.floor(tone * 0.65)})`;
      c.fillRect(x + 3, y + 3, 250, 122);
      // 木纹细线
      for (let k = 0; k < 28; k++) {
        c.fillStyle = r() > 0.5 ? 'rgba(66,42,20,0.10)' : 'rgba(242,212,164,0.10)';
        c.fillRect(x + 4, y + 4 + r() * 118, 248, 1 + r() * 2.5);
      }
      // 暗缝
      c.fillStyle = 'rgba(46,28,14,0.45)';
      c.fillRect(x, y, 256, 3);
      c.fillRect(x, y, 3, 128);
    }
  }
  // 竖向与横向加强木龙骨框
  c.fillStyle = '#7e5d38';
  for (const x of [0, 248, 496]) c.fillRect(x, 0, 16, h);
  for (const y of [0, 248, 496]) c.fillRect(0, y, w, 16);
  // 固定螺栓与防弹背板弹孔痕迹
  c.fillStyle = '#36322c';
  for (const x of [8, 256, 504]) for (let y = 32; y < h; y += 64) c.fillRect(x - 3, y - 3, 6, 6);
  for (let i = 0; i < 24; i++) {
    const bx = 36 + r() * (w - 72), by = 48 + r() * (h - 96);
    c.fillStyle = 'rgba(34,24,16,0.55)';
    c.fillRect(bx, by, 3 + r() * 4, 3 + r() * 4);
    c.fillStyle = 'rgba(222,190,138,0.40)';
    c.fillRect(bx - 1, by - 1, 2, 2);
  }
  // 靶场战术标带
  c.fillStyle = 'rgba(235,222,188,0.28)';
  c.fillRect(24, 108, 464, 10);
  c.fillStyle = 'rgba(42,38,34,0.45)';
  c.font = 'bold 26px monospace';
  c.fillText('CQB // LIVE FIRE', 34, 96);
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(34,24,14,0.18)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(48,34,20,0.34)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  grain(c, w, h, seed + 11, 3600, 0.09, 0.08);
  return canvasMap(c, textures);
}

// 运输船同级军用木箱纹理
function crateSkin(seed, textures) {
  const c = sheet(256, 256), r = randomSource(seed);
  for (let k = 0; k < 8; k++) {
    c.fillStyle = `hsl(33,31%,${(42 + r() * 11).toFixed(1)}%)`;
    c.fillRect(k * 32, 0, 32, 256);
    c.fillStyle = '#564533';
    c.fillRect(k * 32, 0, 2, 256);
    for (let j = 0; j < 70; j++) {
      c.fillStyle = r() > 0.5 ? 'rgba(54,35,19,.14)' : 'rgba(255,212,148,.12)';
      c.fillRect(k * 32 + r() * 32, r() * 256, 1, 4 + r() * 72);
    }
  }
  c.strokeStyle = '#544330'; c.lineWidth = 26; c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#9f825b'; c.lineWidth = 16; c.strokeRect(8, 8, 240, 240);
  c.beginPath(); c.moveTo(16, 232); c.lineTo(234, 16); c.stroke();
  for (const x of [8, 247]) for (const y of [8, 75, 181, 247]) {
    c.fillStyle = '#3b3932'; c.fillRect(x - 2, y - 2, 4, 4);
  }
  c.fillStyle = '#34362e';
  c.font = 'bold 18px monospace'; c.fillText('\u2191\u2191', 35, 56);
  c.font = 'bold 12px monospace'; c.fillText('ORD / 045', 28, 212);
  grain(c, 256, 256, seed + 17, 1600, 0.12, 0.10);
  return canvasMap(c, textures);
}

// 工业镀锌波纹金属墙（办公楼外立面）
function officeMetalSkin(seed, baseHex, textures) {
  const w = 512, h = 512, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    const g = c.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(18,22,26,.34)');
    g.addColorStop(0.35, 'rgba(235,240,242,.12)');
    g.addColorStop(0.75, 'rgba(20,24,28,.08)');
    g.addColorStop(1, 'rgba(14,18,22,.32)');
    c.fillStyle = g;
    c.fillRect(x, 0, 16, h);
  }
  // 水平接缝与铆钉
  for (const y of [6, 254, 502]) {
    c.fillStyle = 'rgba(28,32,36,0.52)'; c.fillRect(0, y, w, 4);
    c.fillStyle = 'rgba(224,228,226,0.34)'; c.fillRect(0, y + 4, w, 2);
    for (let x = 12; x < w; x += 32) {
      c.fillStyle = '#4c5256'; c.fillRect(x, y + 7, 3, 3);
    }
  }
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(24,28,30,0.22)');
  grad.addColorStop(0.18, 'rgba(255,252,240,0.04)');
  grad.addColorStop(0.76, 'rgba(116,96,68,0.06)');
  grad.addColorStop(1, 'rgba(92,74,52,0.36)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 36; i++) {
    c.fillStyle = `rgba(110,60,32,${(0.05 + r() * 0.11).toFixed(3)})`;
    c.fillRect(r() * w, r() * h * 0.7, 3 + r() * 14, 18 + r() * 58);
  }
  grain(c, w, h, seed + 5, 3200, 0.10, 0.08);
  return canvasMap(c, textures);
}

// 编织沙袋掩体纹理
function sandbagSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#b49c74';
  c.fillRect(0, 0, w, h);
  const rows = 6, cols = 3, rh = h / rows, cw = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = row * rh, off = (row % 2) * cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const d = Math.floor((r() - 0.5) * 20);
      const g = c.createLinearGradient(x, y, x, y + rh);
      g.addColorStop(0, `rgb(${198 + d},${176 + d},${134 + d})`);
      g.addColorStop(0.55, `rgb(${176 + d},${154 + d},${114 + d})`);
      g.addColorStop(1, `rgb(${124 + d},${106 + d},${76 + d})`);
      c.fillStyle = g;
      c.fillRect(x + 3, y + 3, cw - 6, rh - 6);
      c.strokeStyle = 'rgba(56,44,28,0.52)';
      c.lineWidth = 3;
      c.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }
  grain(c, w, h, seed + 23, 2800, 0.11, 0.10);
  return canvasMap(c, textures, 2, 1);
}

function rustSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#6a5142';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 48; i++) {
    c.fillStyle = r() > 0.45 ? 'rgba(148,64,30,.28)' : 'rgba(42,38,34,.26)';
    c.fillRect(r() * w, r() * h, 10 + r() * 34, 8 + r() * 26);
  }
  for (let y = 0; y < h; y += 64) {
    c.fillStyle = 'rgba(28,22,18,0.28)';
    c.fillRect(0, y, w, 2);
  }
  grain(c, w, h, seed + 2, 2200, 0.13, 0.07);
  return canvasMap(c, textures);
}

function plankSkin(seed, textures) {
  const w = 256, h = 256, c = sheet(w, h), r = randomSource(seed);
  c.fillStyle = '#8b6a46';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    c.fillStyle = r() > 0.5 ? 'rgba(242,216,172,.12)' : 'rgba(38,24,12,.14)';
    c.fillRect(0, y + 1, w, 30);
    c.fillStyle = 'rgba(28,18,10,.45)';
    c.fillRect(0, y, w, 2);
  }
  grain(c, w, h, seed + 7, 2200, 0.10, 0.08);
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
  const cylBatches = new Map();
  const materials = new Map();
  const textures = [];
  const geometries = [];
  const preSceneChildren = headless ? null : new Set(scene.children);
  const P = SHOOT_HOUSE_PARAMS;
  const {bounds} = P;

  const cube = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 14);
  geometries.push(cube, cyl);
  const unit = new T.Object3D();
  const axisY = new T.Vector3(0, 1, 0);

  const cinderTex = headless ? null : cinderSkin(41, textures);
  const plyTex = headless ? null : ballisticPlywoodSkin(131, textures);
  const crateTex = headless ? null : crateSkin(61, textures);
  const officeTex = headless ? null : officeMetalSkin(107, '#878e92', textures);
  const sandbagTex = headless ? null : sandbagSkin(211, textures);
  const rustTex = headless ? null : rustSkin(151, textures);
  const woodTex = headless ? null : plankSkin(173, textures);

  const containerPalettes = headless ? {} : {
    blue: {
      side: new T.MeshStandardMaterial({map: isoContainerSkin(73, '#3c6b84', 'TACTICAL', false, textures), roughness: 0.72, metalness: 0.22}),
      door: new T.MeshStandardMaterial({map: isoContainerSkin(73, '#3c6b84', 'TACTICAL', true, textures), roughness: 0.70, metalness: 0.22}),
      top: '#3c6b84',
    },
    red: {
      side: new T.MeshStandardMaterial({map: isoContainerSkin(91, '#843830', 'RANGE 03', false, textures), roughness: 0.74, metalness: 0.20}),
      door: new T.MeshStandardMaterial({map: isoContainerSkin(91, '#843830', 'RANGE 03', true, textures), roughness: 0.72, metalness: 0.20}),
      top: '#843830',
    },
    gray: {
      side: new T.MeshStandardMaterial({map: isoContainerSkin(107, '#7d8387', 'CQB UNIT', false, textures), roughness: 0.74, metalness: 0.24}),
      door: new T.MeshStandardMaterial({map: isoContainerSkin(107, '#7d8387', 'CQB UNIT', true, textures), roughness: 0.72, metalness: 0.24}),
      top: '#7d8387',
    },
  };
  if (!headless) {
    for (const [k, p] of Object.entries(containerPalettes)) {
      materials.set(`__cont_${k}_s`, p.side);
      materials.set(`__cont_${k}_d`, p.door);
    }
  }

  function mat(col, opts = {}) {
    if (typeof col !== 'string') return col;
    const skin = opts.skin || 'cinder';
    const r = Math.round((opts.rough ?? 0.88) * 10) / 10;
    const mVal = Math.round((opts.metal ?? 0.06) * 10) / 10;
    const key = `${col}_${skin}_${opts.noMap ? 'n' : 'm'}_${mVal}_${r}_${opts.emissive || ''}`;
    if (!materials.has(key)) {
      const mapTable = {
        cinder: cinderTex, ply: plyTex, crate: crateTex, gray: officeTex,
        sandbag: sandbagTex, rust: rustTex, wood: woodTex, sand: sandbagTex,
      };
      const cfg = {
        color: col,
        map: opts.noMap ? null : (mapTable[skin] || cinderTex),
        roughness: r,
        metalness: mVal,
      };
      if (opts.emissive) {
        cfg.emissive = new T.Color(opts.emissive);
        cfg.emissiveIntensity = opts.emissiveIntensity ?? 1.2;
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

  function beam(a, b, r, color, depth = r, opts = {noMap: true, rough: 0.52, metal: 0.36}) {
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
    put(x, base + h / 2, z, w, h, d, '#d8c298', rot, {skin: 'crate', rough: 0.92});
    solid(x, z, w, d, base, base + h, yaw ? {yaw, material: 'wood', style: 'crate'} : {material: 'wood', style: 'crate'});
  }

  // 运输船同级集装箱（六面门/侧波纹贴图 + 顶部压型肋条 + 钢质角件）
  function container(x, z, length, alongZ, color, skin, y0 = 0, visTrimEast = 0) {
    const w = alongZ ? P.containerW : length;
    const d = alongZ ? length : P.containerW;
    solid(x, z, w, d, y0, y0 + P.containerH, {material: 'metal', style: 'container', penetrable: false});
    if (headless) return;
    const vw = Math.max(0.4, w - visTrimEast);
    const vx = x - visTrimEast * 0.5;
    const pal = containerPalettes[skin] || containerPalettes.gray;
    const topMat = mat(pal.top, {skin: 'gray', metal: 0.28, rough: 0.62});
    const faceMats = vw > d
      ? [pal.door, pal.door, topMat, topMat, pal.side, pal.side]
      : [pal.side, pal.side, topMat, topMat, pal.door, pal.door];
    const m = new T.Mesh(cube, faceMats);
    m.position.set(vx, y0 + P.containerH * 0.5, z);
    m.scale.set(vw, P.containerH, d);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    const ribs = Math.round(Math.max(vw, d) * 2.5);
    for (let i = 1; i < ribs; i++) {
      const f = i / ribs - 0.5;
      put(
        vx + (vw > d ? f * vw : 0),
        y0 + P.containerH + 0.014,
        z + (vw > d ? 0 : f * d),
        vw > d ? 0.075 : vw - 0.12,
        0.026,
        vw > d ? d - 0.12 : 0.075,
        pal.top,
        null,
        {noMap: true, metal: 0.34, rough: 0.56},
      );
    }
  }

  function stairsAlongX(xStart, z, dir, baseY = 0) {
    const run = P.stairRun, rise = P.stairRise, n = P.stairSteps;
    const halfW = P.stairWidth * 0.5;
    for (let i = 0; i < n; i++) {
      const x = xStart + dir * (i + 0.5) * run;
      const top = baseY + (i + 1) * rise;
      const bot = Math.max(0, +(top - 0.34).toFixed(3));
      block(x, z, run + 0.02, P.stairWidth, bot, top, i % 2 ? '#98774e' : '#856540', {
        walkSurface: true, material: 'wood', style: 'ramp',
      }, {skin: 'wood', rough: 0.86});
      // 防滑黄钢踏步鼻条（运输船工艺）
      put(x - dir * (run * 0.44), top + 0.008, z, 0.055, 0.016, P.stairWidth - 0.08, '#dfb354', null, {noMap: true, metal: 0.25, rough: 0.52});
      if (i % 4 === 1) {
        for (const dz of [-halfW + 0.05, halfW - 0.05]) {
          put(x, top + 0.48, z + dz, 0.055, 0.96, 0.055, '#464e52', null, {noMap: true, metal: 0.42, rough: 0.5});
        }
      }
    }
    const stairInner = xStart + dir * n * run;
    // 两侧钢纵梁与黄色扶手
    for (const dz of [-halfW + 0.04, halfW - 0.04]) {
      beam([xStart, baseY + 0.14, z + dz], [stairInner, baseY + n * rise + 0.06, z + dz], 0.075, '#3b4246', 0.16);
      beam([xStart, baseY + 1.04, z + dz], [stairInner, baseY + n * rise + 0.98, z + dz], 0.055, '#dfb354', 0.055);
      beam([xStart, baseY + 0.62, z + dz], [stairInner, baseY + n * rise + 0.56, z + dz], 0.032, '#5a6266', 0.032);
    }
    // 阶梯下方支撑柱
    for (const frac of [0.45, 0.85]) {
      const px = xStart + dir * n * run * frac;
      const py = baseY + n * rise * frac - 0.2;
      for (const dz of [-halfW + 0.12, halfW - 0.12]) {
        put(px, py * 0.5, z + dz, 0.12, py, 0.12, '#4a5054', null, {noMap: true, metal: 0.4, rough: 0.55});
      }
    }
    // Bridge the stairwell hole through to the interior floor.
    const landOuter = stairInner - dir * 0.04;
    const landInner = dir > 0 ? -0.38 : 3.08;
    const landX0 = Math.min(landOuter, landInner);
    const landX1 = Math.max(landOuter, landInner);
    const landX = (landX0 + landX1) * 0.5;
    block(landX, z, landX1 - landX0, P.stairWidth + 0.1, P.officeFloorBot, P.officeFloorTop, '#94744c', {
      walkSurface: true, material: 'wood', style: 'bridge', penetrable: false,
    }, {skin: 'wood'});
    return landX;
  }

  const cinder = '#bfb7a9';
  const cinderDark = '#9a9387';
  const ply = '#c6a26d';
  const wallExtra = {material: 'stone', style: 'wall', penetrable: false};
  const wallOpt = {skin: 'cinder'};
  const plyExtra = {material: 'wood', style: 'wall'};
  const plyOpt = {skin: 'ply'};

  // ----- 外围墙与出生袋形区（东西墙与南北墙四角对缝零重叠）-----
  const {minX, maxX, minZ, maxZ} = bounds;
  const t = P.wallT, H = P.wallH;
  boxRange(minX, maxX, maxZ - t, maxZ, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(minX, maxX, minZ, minZ + t, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(minX, minX + t, minZ + t, maxZ - t, 0, H, cinderDark, wallExtra, wallOpt);
  boxRange(maxX - t, maxX, minZ + t, maxZ - t, 0, H, cinderDark, wallExtra, wallOpt);

  // 围墙混凝土压顶 + 外侧钢丝网立柱与横向铁丝（高空装饰，不参与地面碰撞）
  const copingCol = '#aba498';
  put(0, H + 0.07, maxZ - t * 0.5, maxX - minX + 0.2, 0.14, t + 0.14, copingCol, null, {noMap: true, rough: 0.9});
  put(0, H + 0.07, minZ + t * 0.5, maxX - minX + 0.2, 0.14, t + 0.14, copingCol, null, {noMap: true, rough: 0.9});
  put(minX + t * 0.5, H + 0.07, 0, t + 0.14, 0.14, maxZ - minZ - 2 * t - 0.14, copingCol, null, {noMap: true, rough: 0.9});
  put(maxX - t * 0.5, H + 0.07, 0, t + 0.14, 0.14, maxZ - minZ - 2 * t - 0.14, copingCol, null, {noMap: true, rough: 0.9});
  for (let z = -24; z <= 24; z += 4) {
    for (const wx of [minX + t * 0.5, maxX - t * 0.5]) {
      put(wx, H + 0.62, z, 0.07, 1.05, 0.07, '#4c5256', null, {noMap: true, metal: 0.45, rough: 0.55});
    }
  }
  for (let x = -12; x <= 12; x += 4) {
    for (const wz of [minZ + t * 0.5, maxZ - t * 0.5]) {
      put(x, H + 0.62, wz, 0.07, 1.05, 0.07, '#4c5256', null, {noMap: true, metal: 0.45, rough: 0.55});
    }
  }
  for (const wy of [H + 0.45, H + 0.78, H + 1.06]) {
    put(minX + t * 0.5, wy, 0, 0.03, 0.03, maxZ - minZ, '#585f63', null, {noMap: true, metal: 0.5});
    put(maxX - t * 0.5, wy, 0, 0.03, 0.03, maxZ - minZ, '#585f63', null, {noMap: true, metal: 0.5});
    put(0, wy, minZ + t * 0.5, maxX - minX, 0.03, 0.03, '#585f63', null, {noMap: true, metal: 0.5});
    put(0, wy, maxZ - t * 0.5, maxX - minX, 0.03, 0.03, '#585f63', null, {noMap: true, metal: 0.5});
  }

  // Gate pockets and a deliberate elevated sightline over both block walls.
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      boxRange(side * 7.5, side * (maxX - t), sign * 21.4, sign * (maxZ - t), 0, H - .04, cinderDark, wallExtra, wallOpt);
      // The eastern dog-leg replaces this return at Bravo. Keep the alley mouth clear.
      if (sign > 0 || side < 0) {
        block(side * 6.05, sign * 16.45, 4.5, .42, 0, 2.9, ply, plyExtra, plyOpt);
        put(side * 6.05, 2.94, sign * 16.45, 4.58, .08, .46, '#5a432c', null, {skin:'wood', rough:.9});
      }
      block(side * 8.1, sign * 17.53, .4, 1.74, 0, 2.9, cinder, wallExtra, wallOpt);
      block(side * 9.45, sign * 20.2, .42, 4.6, 0, H - .08, cinder, {...wallExtra, yaw: sign * side * .98}, wallOpt);
    }
    block(0, sign * 17.85, 3.1, .46, 0, 1.91, cinder, wallExtra, wallOpt);
    block(0, sign * 17.85, 3.14, .5, 1.91, 1.99, '#6d685c', wallExtra, wallOpt);
    for (let i = 0; i < 4; i++) {
      block(0, sign * (20.02 - .42 * i - (i === 3 ? .37 : 0)), 2.65, i === 3 ? 1.16 : .42, 0, .18 * (i + 1),
        '#97734a', {walkSurface:true, material:'wood', style:'bridge'}, {skin:'wood'});
    }
  }

  // 出生侧工作台
  block(-7.15, 18.85, 1.5, 0.62, 0, 0.92, '#8a6a45', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(7.15, -18.85, 1.5, 0.62, 0, 0.92, '#8a6a45', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  // 工作台顶部工具箱小装饰（位于出生角落，不挡视野）
  put(-7.15, 1.06, 18.85, 0.52, 0.26, 0.28, '#963b30', null, {noMap: true, metal: 0.3, rough: 0.55});
  put(7.15, 1.06, -18.85, 0.52, 0.26, 0.28, '#3d6680', null, {noMap: true, metal: 0.3, rough: 0.55});

  // ----- 办公楼：西侧二层集装箱办公室 + 下层 Underpass -----
  const ox0 = P.office.x0, ox1 = P.office.x1, oz0 = P.office.z0, oz1 = P.office.z1;
  const ow = 0.26;
  const under = P.underpassHalf;
  const floorBot = P.officeFloorBot, floorTop = P.officeFloorTop;

  // 下层侧墙，中路留 Underpass
  wallZ(oz0, oz1, ox0, ow, 0, floorBot, [
    {a: 6.10, b: 8.60, sill: 0, head: 2.48},
    {a: 8.55, b: 10.05, sill: 0, head: 2.35},
  ], '#959ca0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.34, rough: 0.56});
  wallZ(oz0, oz1, ox1, ow, 0, floorBot, [
    {a: 8.55, b: 10.05, sill: 0, head: 2.35},
    {a: 9.60, b: 12.10, sill: 0, head: 2.48},
  ], '#959ca0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.34, rough: 0.56});
  wallX(ox0, ox1, oz0, ow, 0, floorBot, [
    {a: -under, b: under, sill: 0, head: 2.48},
  ], '#959ca0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.34, rough: 0.56});
  wallX(ox0, ox1, oz1, ow, 0, floorBot, [
    {a: -under, b: under, sill: 0, head: 2.48},
  ], '#959ca0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.34, rough: 0.56});

  // Underpass 钢门楣与顶部荧光灯管
  for (const uz of [oz0, oz1]) {
    put(0, 2.54, uz, under * 2 + 0.36, 0.14, ow + 0.10, '#3a4044', null, {noMap: true, metal: 0.45, rough: 0.5});
    put(0, 2.49, uz + (uz === oz0 ? -0.16 : 0.16), under * 2, 0.08, 0.03, '#d9ab3a', null, {noMap: true, rough: 0.5});
  }
  for (const lz of [7.2, 11.0]) {
    put(0, floorBot - 0.04, lz, 1.35, 0.05, 0.14, '#fff2d2', null, {noMap: true, emissive: '#ffdf9e', emissiveIntensity: 1.4});
  }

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
  ], '#a4aab0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.30, rough: 0.56});
  wallZ(oz0, oz1, ox1, ow, up0, up1, [
    {a: 6.4, b: 8.1, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 9.60, b: 12.10, sill: up0, head: up0 + 2.15},
  ], '#a4aab0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.30, rough: 0.56});
  wallX(ox0, ox1, oz0, ow, up0, up1, [
    {a: -1.7, b: 0.3, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 2.4, b: 4.3, sill: up0 + 1.02, head: up0 + 2.22},
  ], '#a4aab0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.30, rough: 0.56});
  wallX(ox0, ox1, oz1, ow, up0, up1, [
    {a: -1.6, b: 0.4, sill: up0 + 1.02, head: up0 + 2.22},
    {a: 2.5, b: 4.4, sill: up0 + 1.02, head: up0 + 2.22},
  ], '#a4aab0', {material: 'metal', style: 'building', penetrable: false}, {skin: 'gray', metal: 0.30, rough: 0.56});
  boxRange(ox0, ox1, oz0, oz1, P.officeCeilBot, P.officeCeilTop, '#6c7276', {
    material: 'metal', style: 'roof', penetrable: false,
  }, {skin: 'gray', metal: 0.28, rough: 0.6});

  // 办公楼建筑角柱、层间腰带钢梁、窗台/窗楣细部与屋顶设备
  const trimSteel = '#3f464a';
  const officeCx = (ox0 + ox1) * 0.5, officeCz = (oz0 + oz1) * 0.5;
  const officeW = ox1 - ox0, officeD = oz1 - oz0;
  for (const cx of [ox0 - 0.04, ox1 + 0.04]) {
    for (const cz of [oz0 - 0.04, oz1 + 0.04]) {
      put(cx, P.officeCeilTop * 0.5, cz, 0.22, P.officeCeilTop + 0.12, 0.22, trimSteel, null, {noMap: true, metal: 0.45, rough: 0.52});
    }
  }
  // 层间腰带与屋顶女儿墙压边
  put(officeCx, floorTop - 0.06, oz0 - 0.06, officeW + 0.24, 0.18, 0.14, trimSteel, null, {noMap: true, metal: 0.42, rough: 0.52});
  put(officeCx, floorTop - 0.06, oz1 + 0.06, officeW + 0.24, 0.18, 0.14, trimSteel, null, {noMap: true, metal: 0.42, rough: 0.52});
  put(officeCx, P.officeCeilTop + 0.12, oz0, officeW + 0.24, 0.24, 0.16, '#50565a', null, {noMap: true, metal: 0.35, rough: 0.55});
  put(officeCx, P.officeCeilTop + 0.12, oz1, officeW + 0.24, 0.24, 0.16, '#50565a', null, {noMap: true, metal: 0.35, rough: 0.55});
  put(ox0, P.officeCeilTop + 0.12, officeCz, 0.16, 0.24, officeD + 0.24, '#50565a', null, {noMap: true, metal: 0.35, rough: 0.55});
  put(ox1, P.officeCeilTop + 0.12, officeCz, 0.16, 0.24, officeD + 0.24, '#50565a', null, {noMap: true, metal: 0.35, rough: 0.55});
  // 2F 窗台压板与过梁（微错 10mm 避开墙体窗台/窗楣共面 Z-fighting）
  for (const [wx0, wx1, wz] of [[-1.7, 0.3, oz0], [2.4, 4.3, oz0], [-1.6, 0.4, oz1], [2.5, 4.4, oz1]]) {
    const ww = wx1 - wx0, wcx = (wx0 + wx1) * 0.5;
    put(wcx, up0 + 1.00, wz, ww + 0.14, 0.06, ow + 0.12, trimSteel, null, {noMap: true, metal: 0.38, rough: 0.52});
    put(wcx, up0 + 2.24, wz, ww + 0.14, 0.06, ow + 0.12, trimSteel, null, {noMap: true, metal: 0.38, rough: 0.52});
  }
  for (const [wz0, wz1, wx] of [[10.2, 11.9, ox0], [6.4, 8.1, ox1]]) {
    const wd = wz1 - wz0, wcz = (wz0 + wz1) * 0.5;
    put(wx, up0 + 1.00, wcz, ow + 0.12, 0.06, wd + 0.14, trimSteel, null, {noMap: true, metal: 0.38, rough: 0.52});
    put(wx, up0 + 2.24, wcz, ow + 0.12, 0.06, wd + 0.14, trimSteel, null, {noMap: true, metal: 0.38, rough: 0.52});
  }
  // 屋顶空调外机、排风管与通讯天线
  put(3.2, P.officeCeilTop + 0.45, 7.6, 1.55, 0.85, 1.15, '#7a8084', null, {skin: 'gray', metal: 0.35, rough: 0.55});
  put(3.2, P.officeCeilTop + 0.45, 8.20, 1.20, 0.58, 0.06, '#2d3236', null, {noMap: true, metal: 0.4, rough: 0.6});
  put(1.4, P.officeCeilTop + 0.28, 7.6, 2.0, 0.32, 0.34, '#8b9296', null, {noMap: true, metal: 0.45, rough: 0.48});
  put(-1.5, P.officeCeilTop + 1.45, 11.6, 0.08, 2.9, 0.08, '#464d52', null, {noMap: true, metal: 0.55, rough: 0.45});
  put(-1.5, P.officeCeilTop + 2.40, 11.6, 1.1, 0.05, 0.05, '#5a6268', null, {noMap: true, metal: 0.55});
  put(-1.5, P.officeCeilTop + 2.94, 11.6, 0.14, 0.14, 0.14, '#e04838', null, {noMap: true, emissive: '#ff422e', emissiveIntensity: 1.5});
  // 二层天花板灯管
  for (const lx of [-0.4, 3.1]) {
    put(lx, P.officeCeilBot - 0.04, 9.1, 1.4, 0.05, 0.14, '#fff4d8', null, {noMap: true, emissive: '#ffe4a8', emissiveIntensity: 1.3});
  }

  // 办公室内隔断与家具（不堵楼梯井与主通道）
  wallZ(oz0 + 0.4, 8.9, 1.35, 0.16, floorTop, floorTop + 2.35, [
    {a: 6.7, b: 8.1, sill: floorTop, head: floorTop + 2.15},
  ], '#cfc6b4', {material: 'wood', style: 'wall'}, {skin: 'ply'});
  block(3.6, 7.3, 1.7, 0.72, floorTop, floorTop + 0.72, '#7a4a32', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(-1.3, 11.4, 1.5, 0.55, floorTop, floorTop + 0.78, '#5c4634', {material: 'wood', style: 'crate'}, {skin: 'wood'});
  block(3.9, 11.5, 1.3, 0.18, floorTop + 0.9, floorTop + 1.85, '#e2ddd0', {material: 'wood', style: 'wall'}, {noMap: true, rough: 0.4});

  // Timber ceiling joists and the briefing-room sofa sit outside stair landings.
  for (let z = 6; z < 12.7; z += 1.1)
    block(1.35,z,8.1,.12,5.53,5.72,'#755539',plyExtra,{skin:'wood'});
  block(.87,12.02,2.05,.84,2.88,3.32,'#984425',plyExtra,plyOpt);
  block(.87,12.36,2.05,.18,3.32,3.94,'#a5512c',plyExtra,plyOpt);
  for (const x of [-.08,1.82]) block(x,11.98,.16,.77,3.32,3.6,'#74371d',plyExtra,plyOpt);
  for (const x of [-1.92,1.92]) {
    // Short masonry returns outline the tunnel without closing the stair entrances.
    block(x,5.98,.42,.85,0,2.7,cinder,wallExtra,wallOpt);
    block(x,12.14,.42,1.18,0,2.7,cinder,wallExtra,wallOpt);
  }

  // 南北外楼梯
  stairsAlongX(-8.55, 7.35, 1);
  stairsAlongX(11.25, 10.85, -1);

  // ----- 北线：Forklift / Containers / Back Alley -----
  container(9.70, 6.05, P.container20, true, '#4d7f96', 'blue');
  container(9.70, -4.05, P.container40, true, '#8a3f36', 'red');
  container(6.2, -8.55, 4.55, false, '#8b9094', 'gray');
  container(9.70, -5.9, P.container20, true, '#a44936', 'red', P.containerH);
  container(9.70, -.15, 5.43, true, '#834133', 'red', P.containerH);
  // East dog-leg between the back alley and Main Street.
  boxRange(3.55, 5.48, -17.25, -16.85, 0, 2.85, ply, plyExtra, plyOpt);
  boxRange(3.55, 3.96, -16.85, -12.6, 0, 2.85, ply, plyExtra, plyOpt);
  boxRange(-4.15, -3.74, -15.55, -11.5, 0, 2.55, ply, plyExtra, plyOpt);
  boxRange(-5.7, -3.74, -15.95, -15.55, 0, 2.55, ply, plyExtra, plyOpt);
  container(10.55, 15.15, 3.4, false, '#8a3f36', 'red');
  crate(6.3, 13.6, 1.3, 1.3, 1.15);
  crate(6.3, 12.2, 1.3, 1.3, 1.15);
  block(8.4, 14.55, 1.8, 0.85, 0, 1.35, '#8c8678', {material: 'stone', style: 'cover'}, {skin: 'cinder'});
  boxRange(6.15, 6.55, 1.4, 5.6, 0, 2.35, ply, plyExtra, plyOpt);
  boxRange(11.55, 12.15, -1.2, 2.4, 0, 2.55, cinder, wallExtra, wallOpt);
  crate(6.55, -1.6, 1.15, 1.15, 1.05, 0.2);
  crate(11.3, -12.4, 1.2, 1.2, 1.1);
  block(10.4, -14.7, 2.2, 0.55, 0, 1.25, cinder, wallExtra, wallOpt);

  // 叉车细化（保持原三个碰撞盒，增加车轮、安全笼柱、警示条、货叉门架）
  block(8.15, 15.35, 1.15, 2.15, 0, 1.15, '#cfa636', {material: 'metal', style: 'vehicle'}, {skin: 'rust', metal: 0.28, rough: 0.62});
  block(8.15, 16.35, 1.05, 0.7, 1.15, 2.05, '#363c40', {material: 'metal', style: 'vehicle'}, {skin: 'gray', metal: 0.42, rough: 0.5});
  block(8.15, 14.15, 0.18, 1.4, 0.15, 0.28, '#8a8f92', {material: 'metal', style: 'vehicle'}, {skin: 'gray', metal: 0.5});
  if (!headless) {
    const qWheelX = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2);
    for (const wx of [7.58, 8.72]) for (const wz of [14.75, 16.05]) {
      putCyl(wx, 0.30, wz, 0.56, 0.20, '#222426', qWheelX, {noMap: true, rough: 0.92});
      putCyl(wx, 0.30, wz, 0.28, 0.22, '#7b8084', qWheelX, {noMap: true, metal: 0.45, rough: 0.5});
    }
    put(8.15, 2.08, 15.85, 1.08, 0.08, 1.55, '#2b3034', null, {noMap: true, metal: 0.45});
    for (const px of [7.66, 8.64]) {
      put(px, 1.60, 15.14, 0.07, 0.95, 0.07, '#2b3034', null, {noMap: true, metal: 0.45});
      put(px, 1.15, 14.32, 0.09, 2.05, 0.12, '#3c4246', null, {noMap: true, metal: 0.5});
    }
    put(8.15, 0.62, 16.44, 1.16, 0.18, 0.05, '#242628', null, {noMap: true});
  }

  // ----- 南线：Courtyard / Junkyard / Shanty -----
  // 庭院烧毁卡车（保持原碰撞盒 2.05x4.1, 0..1.42）
  solid(-9.15, 12.55, 2.05, 4.1, 0, 1.42, {material: 'metal', style: 'vehicle'});
  if (!headless) {
    const qWheelX = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2);
    put(-9.15, 0.58, 12.55, 1.98, 0.78, 4.02, '#62483a', null, {skin: 'rust', metal: 0.26, rough: 0.76});
    put(-9.15, 1.14, 11.45, 1.88, 0.52, 1.55, '#4b382e', null, {skin: 'rust', metal: 0.24, rough: 0.72});
    put(-9.15, 1.14, 10.66, 1.64, 0.36, 0.06, '#23282c', null, {noMap: true, metal: 0.3, rough: 0.35});
    put(-9.15, 0.96, 13.45, 1.94, 0.40, 2.05, '#544034', null, {skin: 'rust', metal: 0.22, rough: 0.8});
    for (const wx of [-10.12, -8.18]) for (const wz of [11.2, 13.8]) {
      putCyl(wx, 0.38, wz, 0.74, 0.24, '#1e2022', qWheelX, {noMap: true, rough: 0.94});
    }
  }
  crate(-10.6, 11.2, 1.2, 1.2, 1.05);
  block(-6.3, 11.0, 1.6, 0.7, 0, 1.15, cinder, wallExtra, wallOpt);

  // 废车场车辆（保留完全一致的车身与驾驶舱碰撞盒，细化视觉层次）
  function wreck(x, z, yaw, len = 4.1) {
    const rot = new T.Quaternion().setFromAxisAngle(axisY, yaw);
    const c = Math.cos(yaw), n = Math.sin(yaw);
    const along = (lx, lz) => [x + lx * c + lz * n, z + lz * c - lx * n];
    // 保持原始碰撞体完全不变（verify-four-map-occlusion 校验车身 0..1.28 + 舱顶 0.97..1.39）
    solid(x, z, 1.85, len, 0, 1.28, {yaw, material: 'metal', style: 'vehicle'});
    solid(x, z, 1.7, len * 0.42, 0.97, 1.39, {yaw, material: 'metal', style: 'vehicle'});
    if (headless) return;
    // 下底盘与锈蚀车壳
    put(x, 0.62, z, 1.84, 0.86, len, '#7a5946', rot, {skin: 'rust', metal: 0.30, rough: 0.72});
    put(x, 0.34, z, 1.90, 0.16, len + 0.08, '#303438', rot, {noMap: true, metal: 0.42, rough: 0.6});
    // 驾驶舱顶盖与暗色破碎窗带（顶盖分层，杜绝 y=1.39 共面闪烁）
    put(x, 1.16, z, 1.70, 0.38, len * 0.42, '#4a433d', rot, {skin: 'rust', metal: 0.25, rough: 0.62});
    put(x, 1.16, z, 1.72, 0.28, len * 0.38, '#22282d', rot, {noMap: true, metal: 0.35, rough: 0.32});
    put(x, 1.37, z, 1.66, 0.04, len * 0.40, '#6a5244', rot, {skin: 'rust', metal: 0.28, rough: 0.68});
    // 前进气格栅与车轮
    const [gx, gz] = along(0, len * 0.50);
    put(gx, 0.62, gz, 1.36, 0.26, 0.06, '#232628', rot, {noMap: true, metal: 0.4});
    const qWheel = rot.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2));
    for (const [lx, lz] of [[-0.86, -len * 0.30], [0.86, -len * 0.30], [-0.86, len * 0.30], [0.86, len * 0.30]]) {
      const [wx, wz] = along(lx, lz);
      putCyl(wx, 0.34, wz, 0.66, 0.22, '#1f2123', qWheel, {noMap: true, rough: 0.94});
      putCyl(wx, 0.34, wz, 0.32, 0.24, '#5e564e', qWheel, {noMap: true, metal: 0.35, rough: 0.6});
    }
  }
  wreck(-8.7, -1.4, 0.55, 4.2);
  wreck(-6.4, -4.6, -0.7, 3.8);
  wreck(-10.3, -5.8, 0.25, 3.6);
  crate(-5.2, -2.2, 1.1, 1.1, 1.0, 0.4);

  // 直升机残骸：保留原碰撞体，升级军绿曲面机身、座舱风挡、双滑橇、发动机舱、尾桨与主旋翼
  solid(-8.15, 1.55, 2.15, 5.4, 1.55, 3.35, {material: 'metal', style: 'heli', penetrable: false});
  solid(-8.15, 4.55, 0.72, 2.3, 2.15, 2.85, {material: 'metal', style: 'heli'});
  solid(-8.15, 1.55, 0.55, 0.55, 0, 1.55, {material: 'metal', style: 'heli'});
  // Match the existing canopy, engine and tail fin without blocking the rotor plane.
  solid(-8.15, -1.45, 1.65, .6, 1.82, 3.02, {material:'metal', style:'heli'});
  solid(-8.15, 1.85, 1.24, 2.4, 3.35, 3.49, {material:'metal', style:'heli'});
  solid(-8.15, 5.55, .14, .72, 2.85, 3.74, {material:'metal', style:'heli'});
  if (!headless) {
    const heliOlive = '#535d4e', heliDark = '#303630', heliGlass = '#24353c';
    put(-8.15, 2.45, 1.55, 2.12, 1.76, 5.36, heliOlive, null, {skin: 'gray', metal: 0.34, rough: 0.56});
    // 机身两侧警示带与检修舱门框
    put(-8.15, 2.12, 1.55, 2.16, 0.14, 4.4, '#c89e40', null, {noMap: true, rough: 0.6});
    // 弧形驾驶舱罩与侧窗
    const noseGeo = new T.SphereGeometry(1, 14, 10);
    geometries.push(noseGeo);
    const nose = new T.Mesh(noseGeo, mat(heliGlass, {noMap: true, metal: 0.38, rough: 0.24}));
    nose.position.set(-8.15, 2.42, -0.85);
    nose.scale.set(0.96, 0.72, 0.92);
    nose.castShadow = true;
    scene.add(nose);
    // 顶部双发动机舱与尾梁/垂直尾翼
    put(-8.15, 3.28, 1.85, 1.24, 0.42, 2.4, heliDark, null, {noMap: true, metal: 0.42, rough: 0.5});
    put(-8.15, 2.50, 4.55, 0.70, 0.68, 2.30, heliOlive, null, {skin: 'gray', metal: 0.32, rough: 0.56});
    put(-8.15, 3.10, 5.55, 0.14, 1.28, 0.72, heliOlive, null, {skin: 'gray', metal: 0.32});
    put(-7.98, 3.35, 5.65, 0.08, 0.95, 0.12, '#222624', null, {noMap: true, metal: 0.5});
    // 中心支撑架 + 双侧起落滑橇
    put(-8.15, 0.78, 1.55, 0.55, 1.55, 0.55, '#4c524e', null, {skin: 'gray', metal: 0.35});
    for (const sx of [-9.15, -7.15]) {
      put(sx, 0.14, 1.55, 0.12, 0.12, 4.2, heliDark, null, {noMap: true, metal: 0.5});
      for (const sz of [0.3, 2.7]) {
        beam([sx, 0.16, sz], [-8.15 + (sx < -8.15 ? -0.7 : 0.7), 1.62, sz], 0.08, heliDark);
      }
    }
    // 主旋翼桨毂与四片带黄尖涂装的桨叶（高空装饰，非掩体）
    putCyl(-8.15, 3.50, 1.55, 0.42, 0.36, heliDark, null, {noMap: true, metal: 0.55});
    put(-8.15, 3.60, 1.55, 6.4, 0.07, 0.26, '#282d2c', null, {noMap: true, metal: 0.48, rough: 0.42});
    put(-8.15, 3.60, 1.55, 0.26, 0.07, 6.4, '#282d2c', null, {noMap: true, metal: 0.48, rough: 0.42});
    for (const [bx, bz] of [[-11.15, 1.55], [-5.15, 1.55], [-8.15, -1.45], [-8.15, 4.55]]) {
      put(bx, 3.61, bz, 0.36, 0.08, 0.28, '#d9ad3c', null, {noMap: true, rough: 0.5});
    }
  }

  // 棚户区木屋：一间可进入，一间封闭掩体
  const shX0 = -11.9, shX1 = -7.3, shZ0 = -14.6, shZ1 = -10.3;
  wallZ(shZ0, shZ1, shX0, 0.22, 0, 2.55, [], ply, plyExtra, plyOpt);
  wallZ(shZ0, shZ1, shX1, 0.22, 0, 2.55, [{a: -13.3, b: -11.7, sill: 0, head: 2.15}], ply, plyExtra, plyOpt);
  wallX(shX0, shX1, shZ0, 0.22, 0, 2.55, [{a: -10.6, b: -9.1, sill: 1.05, head: 2.15}], ply, plyExtra, plyOpt);
  wallX(shX0, shX1, shZ1, 0.22, 0, 2.55, [], ply, plyExtra, plyOpt);
  boxRange(shX0, shX1, shZ0, shZ1, 2.55, 2.78, '#6e5438', {material: 'wood', style: 'roof'}, {skin: 'wood'});
  // 棚户锈铁皮屋顶挑檐与木角柱
  put((shX0 + shX1) * 0.5, 2.82, (shZ0 + shZ1) * 0.5, (shX1 - shX0) + 0.38, 0.08, (shZ1 - shZ0) + 0.38, '#7a5c46', null, {skin: 'rust', metal: 0.3, rough: 0.72});
  boxRange(-6.35, -4.15, -14.4, -11.5, 0, 2.45, ply, plyExtra, plyOpt);
  put(-5.25, 2.49, -12.95, 2.38, 0.08, 3.08, '#6b5342', null, {skin: 'rust', metal: 0.28, rough: 0.72});
  crate(-9.4, -9.3, 1.15, 1.15, 1.05);
  block(-5.4, -8.6, 1.7, 0.7, 0, 1.2, cinder, wallExtra, wallOpt);

  // ----- 中路 Center / Main Street -----
  // 中央沙袋工事（编织沙袋纹理 + 顶层压袋 + 木托盘底）
  block(0.15, 0.2, 2.3, 2.3, 0, 1.18, '#cbb68e', {material: 'stone', style: 'cover'}, {skin: 'sandbag', rough: 0.94});
  put(0.15, 0.08, 0.2, 2.36, 0.14, 2.36, '#6e5438', null, {skin: 'wood', rough: 0.92});
  crate(-2.35, 1.55, 1.05, 1.05, 1.05);
  crate(2.45, -1.45, 1.05, 1.05, 1.05, 0.3);

  // Staggered returns narrow the mouth of the center court, leaving Main Street open.
  boxRange(-5.4, -2.85, -5.2, -4.82, 0, 2.7, cinder, wallExtra, wallOpt);
  boxRange(-3.23, -2.85, -4.82, -2.35, 0, 2.7, cinder, wallExtra, wallOpt);
  boxRange(2.85, 3.23, -5.8, -3.33, 0, 2.7, ply, plyExtra, plyOpt);
  boxRange(2.85, 5.4, -3.33, -2.95, 0, 2.7, ply, plyExtra, plyOpt);
  // 轮胎堆（保持 1.15x1.15x1.05 碰撞盒，视觉改为三层圆柱橡胶轮胎堆叠！）
  for (const [tx, tz] of [[-1.7, -2.6], [1.9, 2.5], [4.9, -6.4], [-4.6, 4.8]]) {
    solid(tx, tz, 1.15, 1.15, 0, 1.05, {material: 'stone', style: 'cover'});
    if (!headless) {
      for (let layer = 0; layer < 3; layer++) {
        const ox = layer === 1 ? 0.04 : layer === 2 ? -0.03 : 0;
        const oz = layer === 2 ? 0.04 : 0;
        putCyl(tx + ox, 0.175 + layer * 0.345, tz + oz, 1.12, 0.33, '#26292c', null, {noMap: true, rough: 0.94});
        putCyl(tx + ox, 0.175 + layer * 0.345, tz + oz, 0.62, 0.35, '#17191b', null, {noMap: true, rough: 0.96});
      }
    }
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

  // 混凝土块与木箱
  block(-3.8, 14.2, 1.5, 0.7, 0, 1.05, cinder, wallExtra, wallOpt);
  block(3.9, -15.1, 1.6, 0.7, 0, 1.05, cinder, wallExtra, wallOpt);
  crate(4.7, 4.4, 1.15, 1.15, 1.08, -0.25);
  crate(-4.9, -13.8, 1.1, 1.1, 1.02);

  // ----- 出生点：每队 8 个，间距足够 8v8 -----
  const team0Spawns = [];
  const team1Spawns = [];
  const spawnLayout = [
    [-5.35,22.2], [5.35,22.2], [-6.55,22.2], [6.55,22.2],
    [-5.35,23.55], [5.35,23.55], [-6.55,23.55], [6.55,23.55],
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

  vents.push({entry: {x: 6.55, z: -14.6, y: 0}, exit: {x: 6.55, z: 14.6, y: 0}});
  vents.push({entry: {x: -6.35, z: 14.8, y: 0}, exit: {x: -6.55, z: -15.15, y: 0}});

  const ai = {
    lanes: [-8.3, 0.0, 8.4],
    bridgeY: P.officeFloorTop,
    rotateSnipers: true,
    spawnZoneZ: [19, -19],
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

  // ----- 烘培式战术地面 + 外围戈壁荒原 -----
  const floorW = maxX - minX, floorD = maxZ - minZ;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  const floorTex = shootHouseGroundSkin(solids, bounds, textures);
  const floorMat = new T.MeshStandardMaterial({map: floorTex, roughness: 0.94});
  geometries.push(floorGeo);
  materials.set('__floor__', floorMat);
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const outerGeo = new T.PlaneGeometry(360, 360);
  const outerMat = new T.MeshStandardMaterial({color: '#b49a74', roughness: 0.98});
  geometries.push(outerGeo);
  materials.set('__outer__', outerMat);
  const outer = new T.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.18;
  scene.add(outer);

  // ----- 标牌喷字（运输船工艺 stencil）-----
  function stencil(words, x, y, z, w, h, rotY = 0, paint = '#3c4946') {
    const c = sheet(512, 128);
    c.fillStyle = '#2d3436'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#d9cfb8'; c.fillRect(6, 6, 500, 116);
    c.fillStyle = paint; c.fillRect(10, 10, 492, 108);
    c.fillStyle = '#efe0bc';
    c.font = 'bold 64px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, 256, 66, 468);
    const tex = canvasMap(c, textures);
    const m = new T.MeshStandardMaterial({map: tex, roughness: 0.9});
    const g = new T.PlaneGeometry(w, h);
    geometries.push(g);
    materials.set(`__st_${words}_${x}_${z}`, m);
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.y = rotY;
    scene.add(o);
  }
  stencil('ALPHA  /  01', 0, 3.25, maxZ - t - 0.04, 4.2, 0.86, Math.PI, '#294c62');
  stencil('BRAVO  /  02', 0, 3.25, minZ + t + 0.04, 4.2, 0.86, 0, '#823f33');
  stencil('OFFICE  /  02', 1.35, 3.45, oz0 - 0.16, 2.8, 0.56, Math.PI, '#3e474b');
  stencil('OFFICE  /  02', 1.35, 3.45, oz1 + 0.16, 2.8, 0.56, 0, '#3e474b');

  // ----- 黄色钢桁架观察栈桥（锚固于外围墙外缘，不侵占场内）-----
  const catGold = '#d6b23e', catDark = '#4a4e4e';
  for (const z of [6.2, -6.4]) {
    // 桥面与双侧纵梁
    put(0, 6.55, z, 26.2, 0.16, 1.24, catGold, null, {noMap: true, metal: 0.34, rough: 0.52});
    put(0, 6.64, z, 26.0, 0.05, 1.06, '#505558', null, {noMap: true, metal: 0.45, rough: 0.6});
    for (const dz of [-0.58, 0.58]) {
      // 上下弦杆与栏杆
      put(0, 7.55, z + dz, 26.0, 0.06, 0.06, catGold, null, {noMap: true, metal: 0.36});
      put(0, 7.08, z + dz, 26.0, 0.045, 0.045, catGold, null, {noMap: true, metal: 0.36});
      put(0, 5.95, z + dz, 25.4, 0.08, 0.08, catGold, null, {noMap: true, metal: 0.38});
      for (let x = -12; x <= 12; x += 2.0) {
        put(x, 7.05, z + dz, 0.055, 1.02, 0.055, catGold, null, {noMap: true, metal: 0.38});
        if (x < 12) {
          beam([x, 6.52, z + dz], [x + 1.0, 5.95, z + dz], 0.048, catGold);
          beam([x + 1.0, 5.95, z + dz], [x + 2.0, 6.52, z + dz], 0.048, catGold);
        }
      }
    }
    // 支撑钢柱外移到围墙外侧 ±13.15m，消除场内悬空柱
    for (const x of [-13.15, 13.15]) {
      put(x, 3.6, z, 0.30, 7.2, 0.30, catDark, null, {noMap: true, metal: 0.45, rough: 0.55});
      put(x, 3.6, z + 0.55, 0.24, 7.2, 0.24, catDark, null, {noMap: true, metal: 0.45, rough: 0.55});
      put(x, 3.6, z - 0.55, 0.24, 7.2, 0.24, catDark, null, {noMap: true, metal: 0.45, rough: 0.55});
      beam([x, 4.4, z], [x > 0 ? 11.4 : -11.4, 5.95, z], 0.14, catGold);
    }
  }

  // ----- 四角高杆战术探照灯塔 + 远景军事靶场基地群 -----
  for (const [fx, fz] of [[-14.6, 22.8], [14.6, 22.8], [-14.6, -22.8], [14.6, -22.8]]) {
    put(fx, 6.8, fz, 0.36, 13.6, 0.36, '#4c5256', null, {noMap: true, metal: 0.5, rough: 0.5});
    put(fx, 13.6, fz, 2.4, 0.45, 0.55, '#363b3e', null, {noMap: true, metal: 0.45});
    for (const dx of [-0.75, 0, 0.75]) {
      put(fx + dx, 13.6, fz + (fz > 0 ? -0.30 : 0.30), 0.52, 0.30, 0.10, '#fff5dc', null, {
        noMap: true, emissive: '#ffdf9a', emissiveIntensity: 1.5,
      });
    }
  }

  // 外围军事机库、训练观测塔、堆场集装箱与围界混凝土 T-Wall
  const hangars = [
    [-29, 8, 13, 8.2, 18, '#a89f8e'],
    [-31, -18, 14, 7.6, 16, '#9e9584'],
    [30, -6, 14, 8.6, 20, '#a49b8a'],
    [29, 20, 12, 7.2, 14, '#9a9284'],
    [0, -37, 22, 9.0, 12, '#9e9688'],
    [-6, 38, 18, 8.2, 12, '#a69d8d'],
  ];
  for (const [hx, hz, hw, hh, hd, col] of hangars) {
    put(hx, hh * 0.5, hz, hw, hh, hd, col, null, {skin: 'cinder', rough: 0.92});
    put(hx, hh + 0.35, hz, hw + 0.6, 0.7, hd + 0.6, '#62686c', null, {skin: 'gray', metal: 0.3, rough: 0.62});
    put(hx, hh * 0.74, hz, hw + 0.12, 1.1, hd + 0.12, '#3c4348', null, {noMap: true, rough: 0.7});
  }
  // 两座军事哨塔
  for (const [tx, tz] of [[-19.5, -24.5], [19.5, 24.5]]) {
    for (const ox of [-1.2, 1.2]) for (const oz of [-1.2, 1.2]) {
      put(tx + ox, 4.4, tz + oz, 0.24, 8.8, 0.24, '#565a58', null, {noMap: true, metal: 0.4});
    }
    put(tx, 8.9, tz, 3.2, 0.28, 3.2, '#7c7668', null, {skin: 'cinder'});
    put(tx, 10.1, tz, 2.7, 2.1, 2.7, '#9e9482', null, {skin: 'cinder'});
    put(tx, 10.4, tz, 2.82, 0.75, 2.82, '#283238', null, {noMap: true, rough: 0.4});
    put(tx, 11.4, tz, 3.5, 0.28, 3.5, '#54595c', null, {noMap: true, metal: 0.35});
  }
  // 远景通信桁架铁塔
  const rtx = 24, rtz = -28;
  for (const ox of [-1.6, 1.6]) for (const oz of [-1.6, 1.6]) {
    beam([rtx + ox, 0, rtz + oz], [rtx + ox * 0.25, 24, rtz + oz * 0.25], 0.18, '#666b6e');
  }
  for (let ry = 4; ry <= 20; ry += 4) {
    const sc = 1 - ry / 28;
    put(rtx, ry, rtz, 3.2 * sc, 0.14, 3.2 * sc, '#666b6e', null, {noMap: true, metal: 0.45});
  }
  put(rtx, 24.4, rtz, 0.35, 0.35, 0.35, '#e84836', null, {noMap: true, emissive: '#ff422e', emissiveIntensity: 1.6});
  // 场外远景集装箱堆场
  const yardRng = randomSource(503);
  const yardCols = ['#4d7284', '#864238', '#7d8386', '#726a58'];
  for (let i = 0; i < 16; i++) {
    const yx = -20 - (i % 4) * 3.4, yz = -8 + Math.floor(i / 4) * 7.4;
    const lv = 1 + Math.floor(yardRng() * 2);
    for (let j = 0; j < lv; j++) {
      put(yx, 1.3 + j * 2.6, yz, 2.44, 2.55, 6.0, yardCols[(i + j) % yardCols.length], null, {skin: 'gray', metal: 0.28, rough: 0.65});
    }
  }

  // 远景戈壁山脊（宽缓地平线山体，非尖锥）
  const hillMat = new T.MeshStandardMaterial({color: '#a99171', roughness: 0.98});
  materials.set('__hill__', hillMat);
  const ridgeGeo = new T.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  geometries.push(ridgeGeo);
  const ridgeMats = [];
  for (const [mx, mz, rx, ry, rz] of [
    [-110, -125, 92, 24, 58], [105, -135, 108, 28, 64], [140, 100, 96, 22, 60],
    [-130, 115, 104, 26, 62], [0, -150, 116, 21, 56], [0, 150, 112, 22, 58],
    [138, -20, 84, 19, 72], [-138, -15, 86, 20, 74],
  ]) {
    unit.position.set(mx, -3.0, mz);
    unit.rotation.set(0, 0, 0);
    unit.scale.set(rx, ry, rz);
    unit.updateMatrix();
    ridgeMats.push(unit.matrix.clone());
  }
  const ridgeMesh = new T.InstancedMesh(ridgeGeo, hillMat, ridgeMats.length);
  ridgeMats.forEach((m4, i) => ridgeMesh.setMatrixAt(i, m4));
  ridgeMesh.computeBoundingSphere();
  scene.add(ridgeMesh);

  // 提交全部盒子与圆柱 InstancedMesh 批次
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

  // 高空盘旋飞鸟（轻量化动态天际氛围）
  const wingGeo = new T.BufferGeometry();
  wingGeo.setAttribute('position', new T.Float32BufferAttribute(
    [-0.07, 0.01, 0.14, 0.62, 0.13, -0.05, 0.36, 0.07, -0.12, 0.36, 0.07, -0.12, 0.62, 0.13, -0.05, 0.88, 0.04, -0.13], 3,
  ));
  wingGeo.computeVertexNormals();
  const wingMat = new T.MeshBasicMaterial({color: '#d8d2c6', side: T.DoubleSide});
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
    body.scale.setScalar(0.54 + (i % 2) * 0.12);
    scene.add(body);
    birds.push({body, wings});
  }

  const indoor = [];
  for (const [lx, ly, lz, dist] of [
    [1.3, 1.45, 9.1, 13],
    [1.3, 4.45, 9.1, 15],
    [0.0, 1.65, 9.1, 11],
    [-9.5, 1.85, -12.4, 9],
  ]) {
    const pl = new T.PointLight(0xffe4bc, 2.7, dist, 1.3);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    indoor.push(pl);
  }

  const sky = new T.Color('#c8d3d4');
  scene.fog = new T.FogExp2(sky, 0.0046);
  scene.background = sky;
  const sun = new T.DirectionalLight(0xfff0d0, 2.48);
  sun.position.set(-28, 46, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -30, right: 30, top: 30, bottom: -30, near: 8, far: 125});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00024;
  sun.shadow.normalBias = 0.032;
  scene.add(sun);
  const hemi = new T.HemisphereLight(0xe6f2ff, 0xba9d74, 1.28);
  scene.add(hemi);

  const dusk = {value: 0};
  const skyGeo = new T.SphereGeometry(390, 32, 20);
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
        vec3 s=normalize(vec3(-.50, mix(.62,.18,dusk), .40));
        float h=max(n.y,0.0);
        float d=max(dot(n,s),0.0);
        vec3 dayCol=mix(vec3(.88,.84,.74), vec3(.20,.48,.80), pow(h,.46));
        vec2 uv=n.xz/(h+.16)*1.6;
        float cl=noise(uv)*.54+noise(uv*2.2)*.30+noise(uv*4.5)*.16;
        dayCol=mix(dayCol, vec3(.98,.96,.90), smoothstep(.50,.80,cl)*smoothstep(.04,.26,h)*.64);
        dayCol+=vec3(.36,.26,.12)*pow(d,9.0);
        dayCol+=vec3(1.0,.94,.78)*smoothstep(.9982,.9996,d);
        vec3 duskCol=mix(vec3(.90,.46,.26), vec3(.14,.16,.38), pow(h,.54));
        duskCol+=vec3(.86,.38,.14)*pow(d,6.0);
        duskCol+=vec3(1.0,.72,.34)*smoothstep(.9978,.9995,d);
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
    sun.color.set(late ? '#ff9658' : '#fff0d0');
    sun.intensity = late ? 1.82 : 2.48;
    sun.position.set(-28, late ? 18 : 46, 22);
    sun.shadow.needsUpdate = true;
    hemi.color.set(late ? '#b89ec8' : '#e6f2ff');
    hemi.groundColor.set(late ? '#7e5a40' : '#ba9d74');
    hemi.intensity = late ? 1.08 : 1.28;
    for (const pl of indoor) pl.intensity = late ? 3.5 : 2.7;
    sky.set(late ? '#c48462' : '#c8d3d4');
    scene.fog.color.copy(sky);
    scene.fog.density = late ? 0.0068 : 0.0046;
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
      const t = timeSeconds * 0.062 + i * 1.65;
      body.position.set(Math.cos(t) * (18 + i * 2.2), 16.5 + i * 0.9 + Math.sin(t * 2) * 0.5, Math.sin(t) * (22 + i * 1.6));
      body.rotation.y = -t;
      const flap = 0.16 + Math.sin(timeSeconds * 4.4 + i) * 0.30;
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
    id: 'shoot-house',
    bounds,
    spawns,
    ffaSpawns,
    solids,
    vents,
    ai,
    params: P,
    menuCamera: {pos: [-15.8, 12.6, 21.8], lookAt: [1.6, 2.8, 1.2]},
    fx,
    setTime,
    setQuality,
    update,
    dispose,
  };
}
