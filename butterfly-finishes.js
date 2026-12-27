import * as T from './three.module.js';

const W = 2048, H = 768;

function makeCanvasTex(canvas, isColor = true) {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const mix = T.MathUtils.lerp;
function hash2(x, y) {
  const k = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  return (Math.imul(k ^ (k >>> 13), 1274126177) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = x - i, v = y - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return mix(
    mix(hash2(i, j), hash2(i + 1, j), su),
    mix(hash2(i, j + 1), hash2(i + 1, j + 1), su),
    sv
  );
}
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================================
// AUTHENTIC CS2 BUTTERFLY KNIFE | FREEHAND (V3 — 2048x768 4-Channel PBR Suite)
// Calibrated 1:1 against CS2 in-game video reference:
//  - True CS2 Smoky Amethyst/Violet Purple (#6e47a3 -> #885cc4, warm-violet NOT blue!)
//    interleaved with deep plum-charcoal black (#21182c -> #302242) anodized steel zones
//  - Authentic CS2 readable motif scale (1.6x bolder, clearer interlocking geometric
//    mazes, block letters, little Freehand men, arrows, concentric rings, waves & stars)
//    with solid color-blocked backing accents so silhouettes stay ultra-legible at idle & inspect!
//  - 4-channel PBR (Albedo + Roughness + Metalness + Bump) for Source 2 anodized gleam!
// ============================================================================
function buildFreehandPBR() {
  const cAlbedo = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cMetal = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cInk = document.createElement('canvas');
  for (const c of [cAlbedo, cRough, cMetal, cBump, cInk]) {
    c.width = W;
    c.height = H;
  }

  const aCtx = cAlbedo.getContext('2d');
  const rCtx = cRough.getContext('2d');
  const mCtx = cMetal.getContext('2d');
  const bCtx = cBump.getContext('2d');

  // --- Layer 1: CS2 Smoky Violet-Purple & Plum-Charcoal Anodized Steel Base ---
  const bw = W >> 1, bh = H >> 1;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = bw; baseCanvas.height = bh;
  const baseCtx = baseCanvas.getContext('2d');
  const imgA = baseCtx.createImageData(bw, bh);

  const roughBase = document.createElement('canvas');
  roughBase.width = bw; roughBase.height = bh;
  const rbCtx = roughBase.getContext('2d');
  const imgR = rbCtx.createImageData(bw, bh);

  const bumpBase = document.createElement('canvas');
  bumpBase.width = bw; bumpBase.height = bh;
  const bbCtx = bumpBase.getContext('2d');
  const imgB = bbCtx.createImageData(bw, bh);

  for (let y = 0; y < bh; y++) {
    const v = y / bh;
    for (let x = 0; x < bw; x++) {
      const u = x / bw;
      // Large organic CS2 purple-dominant + charcoal-black diagonal bands (~68% violet-purple, ~32% dark charcoal)
      const sx = u * 3.8 + v * 1.1;
      const sy = v * 2.1 - u * 1.0;
      const wx = vnoise(sx * 1.2 + 3.1, sy * 1.2 + 2.4);
      const wy = vnoise(sx * 1.35 + 8.6, sy * 1.35 + 5.7);
      const field = vnoise(sx + wx * 1.35, sy + wy * 1.25) * 0.72 +
        vnoise(sx * 2.2 + wy * 0.8, sy * 2.2 - wx * 0.7) * 0.28;

      const diag = 0.09 * Math.sin(u * 9.0 - v * 3.2 + 0.6);
      const zone = T.MathUtils.smoothstep(field + diag, 0.30, 0.48);
      const sub = vnoise(u * 7.0 + 2.1, v * 3.5 + 4.3);

      // Brushed stainless micro-grain
      const brushLong = (vnoise(u * 16.0, v * 170.0) - 0.5) * 12;
      const brushGrind = (vnoise(u * 230.0, v * 20.0) - 0.5) * 7;
      const micro = (hash2(x, y) - 0.5) * 5;
      const grain = brushLong * 0.55 + brushGrind * 0.45 + micro;

      // Calibrated CS2 Freehand palette (smoky amethyst purple — higher R/M balance, ZERO electric-blue shift!)
      const blkR = mix(30, 48, sub),  blkG = mix(24, 37, sub),  blkB = mix(42, 64, sub);
      const purR = mix(106, 144, sub), purG = mix(72, 102, sub), purB = mix(158, 202, sub);

      const idx = (y * bw + x) * 4;
      imgA.data[idx]     = T.MathUtils.clamp(mix(blkR, purR, zone) + grain * 0.8, 0, 255);
      imgA.data[idx + 1] = T.MathUtils.clamp(mix(blkG, purG, zone) + grain * 0.7, 0, 255);
      imgA.data[idx + 2] = T.MathUtils.clamp(mix(blkB, purB, zone) + grain * 0.85, 0, 255);
      imgA.data[idx + 3] = 255;

      // Smooth anodized steel roughness (0.22..0.32 -> 56..82)
      const rVal = T.MathUtils.clamp(mix(78, 58, zone) + grain * 0.85, 42, 110);
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
      imgR.data[idx + 3] = 255;

      const bVal = T.MathUtils.clamp(118 + grain * 1.5, 84, 150);
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bVal;
      imgB.data[idx + 3] = 255;
    }
  }
  baseCtx.putImageData(imgA, 0, 0);
  rbCtx.putImageData(imgR, 0, 0);
  bbCtx.putImageData(imgB, 0, 0);

  aCtx.drawImage(baseCanvas, 0, 0, W, H);
  rCtx.drawImage(roughBase, 0, 0, W, H);
  bCtx.drawImage(bumpBase, 0, 0, W, H);

  mCtx.fillStyle = 'rgb(212,212,212)';
  mCtx.fillRect(0, 0, W, H);

  // --- Layer 2: Authentic CS2 Freehand Medium-Bold Hand-Drawn Marker Art ---
  // Scaled to CS2 real blade density (~155px cell in 2048px space) so EVERY geometric maze,
  // little figure, block tag, concentric ring, arrow, and lightning bolt is crisp & recognizable!
  const inkCtx = cInk.getContext('2d');
  inkCtx.lineCap = 'round';
  inkCtx.lineJoin = 'round';

  // First stamp subtle dark-purple/obsidian backing patches under select motifs (authentic CS2 layered ink feel!)
  const drawMotif = [
    // 0: Classic CS2 Freehand Little Stick/Block Figure (举手小人)
    ctx => {
      ctx.beginPath();
      ctx.arc(0, -34, 13, 0, Math.PI * 2);
      ctx.moveTo(-5, -37); ctx.lineTo(-2, -34); ctx.moveTo(-2, -37); ctx.lineTo(-5, -34);
      ctx.moveTo(2, -37); ctx.lineTo(5, -34); ctx.moveTo(5, -37); ctx.lineTo(2, -34);
      ctx.moveTo(-18, -14); ctx.lineTo(18, -14); ctx.lineTo(13, 18); ctx.lineTo(-13, 18); ctx.closePath();
      ctx.moveTo(-18, -10); ctx.lineTo(-38, -28); ctx.lineTo(-44, -18);
      ctx.moveTo(18, -10); ctx.lineTo(36, -26); ctx.lineTo(42, -38);
      ctx.moveTo(-10, 18); ctx.lineTo(-18, 46); ctx.lineTo(-30, 46);
      ctx.moveTo(10, 18); ctx.lineTo(20, 46); ctx.lineTo(32, 42);
      ctx.stroke();
    },
    // 1: Iconic CS2 Stepped Geometric Maze / Circuit Bars (核心几何迷宫回纹)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-48, -40); ctx.lineTo(46, -40); ctx.lineTo(46, 38); ctx.lineTo(-34, 38);
      ctx.lineTo(-34, -22); ctx.lineTo(24, -22); ctx.lineTo(24, 18); ctx.lineTo(-14, 18);
      ctx.lineTo(-14, -4); ctx.lineTo(6, -4);
      ctx.moveTo(-48, -18); ctx.lineTo(-48, 46); ctx.lineTo(14, 46);
      ctx.moveTo(-22, -48); ctx.lineTo(52, -48); ctx.lineTo(52, 6);
      ctx.stroke();
    },
    // 2: Bold Framed Geometric Boxes & Parallel Stripes (双框条纹块 — 视频中段最常见!)
    ctx => {
      ctx.beginPath();
      ctx.rect(-46, -38, 38, 32);
      ctx.rect(-34, -26, 14, 10);
      ctx.moveTo(6, -38); ctx.lineTo(46, -38); ctx.lineTo(46, 6);
      ctx.moveTo(6, -22); ctx.lineTo(30, -22); ctx.lineTo(30, 6);
      ctx.moveTo(6, -6); ctx.lineTo(14, -6); ctx.lineTo(14, 6);
      ctx.moveTo(-46, 12); ctx.lineTo(46, 12);
      ctx.moveTo(-46, 28); ctx.lineTo(34, 28);
      ctx.moveTo(-28, 44); ctx.lineTo(46, 44);
      ctx.moveTo(-22, 12); ctx.lineTo(-22, 28);
      ctx.moveTo(8, 12); ctx.lineTo(8, 44);
      ctx.stroke();
    },
    // 3: Heavy Graffiti Arrow + Chevron Tail (涂鸦粗箭头)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-48, -14); ctx.lineTo(6, -14); ctx.lineTo(6, -34);
      ctx.lineTo(48, 0); ctx.lineTo(6, 34); ctx.lineTo(6, 14); ctx.lineTo(-48, 14); ctx.closePath();
      ctx.moveTo(-34, 0); ctx.lineTo(18, 0);
      ctx.moveTo(-46, -32); ctx.lineTo(-12, -32);
      ctx.moveTo(-46, 32); ctx.lineTo(-10, 32);
      ctx.stroke();
    },
    // 4: Concentric Gear / Sunburst Target Ring (视频刀尖最醒目的紫色大圆环!)
    ctx => {
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
        ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
      }
      ctx.stroke();
    },
    // 5: Sharp Zig-Zag Lightning Bolt + Sparks (锐利闪电)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-18, -48); ctx.lineTo(30, -48); ctx.lineTo(4, -8); ctx.lineTo(32, -8);
      ctx.lineTo(-24, 48); ctx.lineTo(-4, 8); ctx.lineTo(-34, 8); ctx.closePath();
      ctx.moveTo(-46, -24); ctx.lineTo(-26, -24);
      ctx.moveTo(22, 22); ctx.lineTo(46, 22);
      ctx.stroke();
    },
    // 6: Stylized Graffiti Block Letters "A / N / R / V" Style (视频中段极具辨识度的立体字块!)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-46, 34); ctx.lineTo(-24, -36); ctx.lineTo(-2, 34);
      ctx.moveTo(-38, 10); ctx.lineTo(-10, 10);
      ctx.moveTo(8, -36); ctx.lineTo(44, -36); ctx.lineTo(22, 0); ctx.lineTo(46, 34); ctx.lineTo(10, 34);
      ctx.moveTo(-46, 46); ctx.lineTo(46, 46);
      ctx.moveTo(-46, -46); ctx.lineTo(-8, -46);
      ctx.stroke();
    },
    // 7: Bold Eye + Crowned Frame (涂鸦大眼)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-46, 0); ctx.quadraticCurveTo(0, -36, 46, 0);
      ctx.quadraticCurveTo(0, 36, -46, 0); ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of [[-28, -22, -36, -38], [0, -26, 0, -44], [28, -22, 36, -38], [-22, 24, -30, 38], [22, 24, 30, 38]]) {
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    },
    // 8: Dense Diagonal Chevron & Parallel Ladder (折线阶梯纹)
    ctx => {
      ctx.beginPath();
      for (let off = -30; off <= 30; off += 16) {
        ctx.moveTo(-46, off + 14); ctx.lineTo(-14, off - 16); ctx.lineTo(16, off + 14); ctx.lineTo(46, off - 16);
      }
      ctx.stroke();
    },
    // 9: Bold Spiral Swirl + Brackets (粗线条螺旋涡纹)
    ctx => {
      ctx.beginPath();
      for (let step = 0; step <= 44; step++) {
        const a = step * 0.36;
        const r = 4 + step * 0.94;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (step === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-48, -42); ctx.lineTo(-18, -42);
      ctx.moveTo(20, 42); ctx.lineTo(48, 42);
      ctx.stroke();
    },
    // 10: Graffiti Crown + Bars (街头皇冠)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-42, 24); ctx.lineTo(-46, -24); ctx.lineTo(-16, 0); ctx.lineTo(0, -38);
      ctx.lineTo(16, 0); ctx.lineTo(46, -24); ctx.lineTo(42, 24); ctx.closePath();
      ctx.moveTo(-36, 38); ctx.lineTo(36, 38);
      ctx.moveTo(-24, 14); ctx.lineTo(24, 14);
      ctx.stroke();
    },
    // 11: Diamond Totem + Crosshairs (菱形图腾)
    ctx => {
      ctx.beginPath();
      ctx.moveTo(0, -46); ctx.lineTo(44, 0); ctx.lineTo(0, 46); ctx.lineTo(-44, 0); ctx.closePath();
      ctx.moveTo(0, -24); ctx.lineTo(22, 0); ctx.lineTo(0, 24); ctx.lineTo(-22, 0); ctx.closePath();
      ctx.moveTo(-44, -34); ctx.lineTo(-24, -34);
      ctx.moveTo(24, 34); ctx.lineTo(44, 34);
      ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8);
      ctx.stroke();
    }
  ];

  const drawMicroFiller = [
    ctx => {
      ctx.beginPath();
      for (let k = -14; k <= 14; k += 10) { ctx.moveTo(-18, k); ctx.lineTo(18, k); }
      ctx.stroke();
    },
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14);
      ctx.stroke();
    },
    ctx => {
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.moveTo(-22, 0); ctx.lineTo(-14, 0); ctx.moveTo(14, 0); ctx.lineTo(22, 0);
      ctx.stroke();
    },
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-16, -16); ctx.lineTo(16, -16); ctx.lineTo(16, 16);
      ctx.moveTo(-16, 2); ctx.lineTo(2, 2); ctx.lineTo(2, 18);
      ctx.stroke();
    },
    ctx => {
      ctx.beginPath();
      ctx.moveTo(-20, 8); ctx.lineTo(-8, -10); ctx.lineTo(6, 8); ctx.lineTo(20, -10);
      ctx.stroke();
    }
  ];

  const rng = makeRng(20261227);
  const stepX = 148, stepY = 128;

  inkCtx.save();
  inkCtx.translate(-40, -30);
  inkCtx.rotate(-0.08);

  const placed = [];
  for (let gy = -1; gy < 9; gy++) {
    for (let gx = -1; gx < 17; gx++) {
      const cx = gx * stepX + (gy & 1 ? stepX * 0.48 : 0) + (rng() - 0.5) * 28;
      const cy = gy * stepY + (rng() - 0.5) * 24;
      const scale = 0.88 + rng() * 0.36;
      const r = rng();
      let idx;
      if (r < 0.16) idx = 1;       // maze
      else if (r < 0.32) idx = 2;  // geometric boxes & stripes
      else if (r < 0.46) idx = 6;  // graffiti block letters
      else if (r < 0.58) idx = 4;  // concentric gear ring
      else if (r < 0.68) idx = 0;  // little guy
      else if (r < 0.78) idx = 3;  // bold arrow
      else idx = Math.floor(rng() * drawMotif.length);
      const angle = (Math.floor(rng() * 8) * Math.PI) / 4 + (rng() - 0.5) * 0.26;
      const lw = 6.2 + rng() * 2.4;
      placed.push({cx, cy, scale, idx, angle, lw, isMain: true});
    }
  }

  // Secondary micro-doodles tucked into negative spaces (restrained so rich violet/black anodized steel breathes!)
  for (let k = 0; k < 180; k++) {
    const cx = -40 + rng() * (W + 140);
    const cy = -40 + rng() * (H + 140);
    const scale = 0.75 + rng() * 0.55;
    const idx = Math.floor(rng() * drawMicroFiller.length);
    const angle = rng() * Math.PI * 2;
    const lw = 4.6 + rng() * 1.8;
    placed.push({cx, cy, scale, idx, angle, lw, isMain: false});
  }

  // Crisp hand-drawn outline shadows first onto Albedo for deep contrast
  aCtx.save();
  aCtx.translate(-40, -30);
  aCtx.rotate(-0.08);
  aCtx.lineCap = 'round';
  aCtx.lineJoin = 'round';
  for (const item of placed) {
    aCtx.save();
    aCtx.translate(item.cx, item.cy);
    aCtx.rotate(item.angle);
    aCtx.scale(item.scale, item.scale);
    aCtx.lineWidth = (item.lw + 4.5) / item.scale;
    aCtx.strokeStyle = 'rgba(20, 12, 34, 0.78)';
    (item.isMain ? drawMotif[item.idx] : drawMicroFiller[item.idx])(aCtx);
    aCtx.restore();
  }
  aCtx.restore();

  // Render bright silver-white marker paint onto `inkCtx`
  for (const item of placed) {
    inkCtx.save();
    inkCtx.translate(item.cx, item.cy);
    inkCtx.rotate(item.angle);
    inkCtx.scale(item.scale, item.scale);
    inkCtx.lineWidth = item.lw / item.scale;
    inkCtx.strokeStyle = item.isMain ? 'rgba(250, 246, 255, 0.98)' : 'rgba(235, 228, 250, 0.90)';
    (item.isMain ? drawMotif[item.idx] : drawMicroFiller[item.idx])(inkCtx);
    inkCtx.restore();
  }

  // Hand-stippled crisp dots
  inkCtx.fillStyle = 'rgba(248, 244, 255, 0.92)';
  for (let d = 0; d < 260; d++) {
    const dx = rng() * (W + 100) - 20;
    const dy = rng() * (H + 100) - 20;
    const dr = 2.2 + rng() * 3.0;
    inkCtx.beginPath();
    inkCtx.arc(dx, dy, dr, 0, Math.PI * 2);
    inkCtx.fill();
  }
  inkCtx.restore();

  // --- Layer 3: Composite Ink Mask cleanly into All 4 PBR Maps ---
  aCtx.drawImage(cInk, 0, 0);

  // Subtle realistic brushed edge micro-scratches
  aCtx.save();
  aCtx.strokeStyle = 'rgba(220, 225, 240, 0.16)';
  for (let sc = 0; sc < 32; sc++) {
    const sx = rng() * W, sy = rng() * H;
    const len = 24 + rng() * 72;
    const ang = (rng() - 0.5) * 0.22;
    aCtx.lineWidth = 0.9 + rng() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    aCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    aCtx.stroke();
  }
  aCtx.restore();

  // Roughness: anodized violet/black steel stays sleek (~0.24), paint-pen ink is semi-matte (~0.46)
  rCtx.save();
  rCtx.globalAlpha = 0.46;
  rCtx.drawImage(cInk, 0, 0);
  rCtx.restore();

  // Metalness: steel high (~0.83), paint-pen ink medium-low (~0.30)
  const cDarkInk = document.createElement('canvas');
  cDarkInk.width = W; cDarkInk.height = H;
  const diCtx = cDarkInk.getContext('2d');
  diCtx.drawImage(cInk, 0, 0);
  diCtx.globalCompositeOperation = 'source-in';
  diCtx.fillStyle = 'rgb(78,78,78)';
  diCtx.fillRect(0, 0, W, H);
  mCtx.drawImage(cDarkInk, 0, 0);

  // Bump: subtle raised ink strokes over longitudinal brushed steel
  bCtx.save();
  bCtx.globalAlpha = 0.58;
  bCtx.drawImage(cInk, 0, 0);
  bCtx.restore();

  return {
    map: makeCanvasTex(cAlbedo, true),
    roughnessMap: makeCanvasTex(cRough, false),
    metalnessMap: makeCanvasTex(cMetal, false),
    bumpMap: makeCanvasTex(cBump, false)
  };
}

// Mineral finishes (Gamma Doppler Emerald & Marble Fade)
const MW = 1024, MH = 384;
const marbleRamp = [
  [0, 109, 15, 76], [0.205, 213, 25, 31], [0.32, 250, 71, 9], [0.415, 255, 181, 2],
  [0.54, 250, 211, 12], [0.63, 49, 74, 147], [0.69, 22, 48, 202], [0.84, 35, 39, 169],
  [0.915, 85, 22, 119], [0.98, 223, 26, 48], [1, 239, 29, 21]
];
const emeraldRamp = [
  [0, 1, 32, 29], [0.26, 0, 95, 51], [0.52, 0, 172, 73], [0.77, 5, 235, 103], [1, 80, 255, 158]
];

function buildMineralTex(isMarble) {
  const canvas = document.createElement('canvas');
  canvas.width = MW; canvas.height = MH;
  const ctx = canvas.getContext('2d');
  const ramp = isMarble ? marbleRamp : emeraldRamp;
  const pixels = ctx.createImageData(MW, MH);
  for (let j = 0; j < MH; j++) {
    for (let i = 0; i < MW; i++) {
      const u = i / MW, v = j / MH, x = u * 13 + v * 1.6, y = v * 5.4 - u * 2;
      const a = vnoise(x * 0.69, y * 0.79), b = vnoise(x * 0.73 + 6, y * 0.75 + 2);
      const p = x + a * 1.68, q = y + b * 1.8;
      const cloud = vnoise(p, q), fine = vnoise(3 * p, 3 * q), grain = vnoise(9 * p, 9 * q);
      const veins = Math.pow(0.5 + 0.5 * Math.sin(17 * cloud + 8 * fine + q * 3 + grain * 0.8), 6);
      const tone = cloud * 0.6 + fine * 0.28 + grain * 0.12;
      const t = T.MathUtils.clamp(
        isMarble ? u + (tone - 0.5) * 0.093 + 0.064 * (v - 0.5)
          : 0.565 + (tone - 0.5) * 1.23 + veins * 0.22 + (a - 0.5) * 0.20 + (grain - 0.5) * 0.22,
        0, 1
      );
      let k = 1;
      while (t > ramp[k][0]) k++;
      const lo = ramp[k - 1], hi = ramp[k], w = (t - lo[0]) / (hi[0] - lo[0]);
      const luster = (hash2(i, j) - 0.5) * 9 + (hash2(7, j) - 0.5) * 3;
      const shade = isMarble ? 0.46 + tone * 0.94 + veins * 0.27 : 1;
      const index = (j * MW + i) * 4;
      for (let c = 0; c < 3; c++) pixels.data[index + c] = mix(lo[c + 1], hi[c + 1], w) * shade + luster;
      pixels.data[index + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return {map: makeCanvasTex(canvas, true), roughnessMap: null, metalnessMap: null, bumpMap: null};
}

function buildSteelBump() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(256, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const val = 128 + (vnoise(x * 0.25, y * 2.2) - 0.5) * 42 + (hash2(x, y) - 0.5) * 18;
      const idx = (y * 256 + x) * 4;
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = T.MathUtils.clamp(val, 60, 200);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = makeCanvasTex(c, false);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createButterflyFinish({insert, spine, ricasso, flat, grind, swedge, edge, frame, rim, steelGrain}) {
  const cache = {};
  let steelBump = null;
  let current;

  const specs = {
    steel:    {insertHex: 0x7e94a8, frameHex: 0x262d36, rimHex: 0x5c6876},
    // Deep CS2 smoky royal-violet inlay (warm amethyst tint, NOT blue!) + matte obsidian-black frames
    freehand: {insertHex: 0x5d3796, frameHex: 0x161820, rimHex: 0x485060},
    emerald:  {insertHex: 0x38b8a8, frameHex: 0x1a2126, rimHex: 0x4b5c64},
    marble:   {insertHex: 0xa82518, frameHex: 0x1c1e26, rimHex: 0x545d6b}
  };

  function getPack(id) {
    if (cache[id]) return cache[id];
    if (id === 'steel') return (cache[id] = {map: steelGrain, roughnessMap: null, metalnessMap: null, bumpMap: null});
    if (id === 'freehand') return (cache[id] = buildFreehandPBR());
    if (id === 'emerald') return (cache[id] = buildMineralTex(false));
    if (id === 'marble') return (cache[id] = buildMineralTex(true));
    return getPack('steel');
  }

  return id => {
    if (!Object.hasOwn(specs, id)) id = 'steel';
    if (current === id) return;
    current = id;

    const spec = specs[id];
    const isSteel = id === 'steel';
    const isFreehand = id === 'freehand';
    const pack = getPack(id);
    steelBump ??= buildSteelBump();

    insert.color.setHex(spec.insertHex);
    insert.roughness = isFreehand ? 0.30 : 0.24;
    insert.metalness = isFreehand ? 0.54 : 0.54;
    insert.clearcoat = isFreehand ? 0.68 : 0.55;
    insert.clearcoatRoughness = 0.16;
    insert.needsUpdate = true;

    if (frame) { frame.color.setHex(spec.frameHex); frame.needsUpdate = true; }
    if (rim) { rim.color.setHex(spec.rimHex); rim.needsUpdate = true; }

    // Facet-tuned shading creates unmistakable 3D bevel ridge & hollow-grind depth under sky lighting!
    const surfaces = [
      // [mat, steelTint, coatedTint, baseMetal, baseRough, clearcoat, bareSteel]
      [spine,   0xc4d4e2, 0xddd8ec, 0.84, 0.21, 0.50, false],
      [ricasso, 0x9eb2c4, 0xcac4da, 0.78, 0.26, 0.45, false],
      [flat,    0xa8bccd, 0xd8d2e8, 0.80, 0.24, 0.56, false],
      [grind,   0xe6f1fa, 0xffffff, 0.84, 0.18, 0.74, false],
      [swedge,  0xdceaf6, 0xf6f2ff, 0.88, 0.15, 0.78, false],
      [edge,    0xffffff, 0xdce4ee, 0.92, 0.12, 0.26, true]
    ];

    for (const [mat, steelTint, coatedTint, baseMetal, baseRough, cc, bare] of surfaces) {
      if (!mat) continue;
      if (bare) {
        mat.map = steelGrain;
        mat.roughnessMap = null;
        mat.metalnessMap = null;
        mat.bumpMap = steelBump;
        mat.bumpScale = 0.00022;
        mat.metalness = 0.92;
        mat.roughness = 0.12;
        mat.clearcoat = 0.28;
        mat.clearcoatRoughness = 0.12;
        mat.iridescence = 0;
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.color.setHex(coatedTint);
        mat.envMapIntensity = 1.56;
      } else if (isFreehand) {
        mat.map = pack.map;
        mat.roughnessMap = pack.roughnessMap;
        mat.metalnessMap = pack.metalnessMap;
        mat.bumpMap = pack.bumpMap;
        mat.bumpScale = 0.00050;
        mat.roughness = 1.0;
        mat.metalness = 1.0;
        mat.clearcoat = cc;
        mat.clearcoatRoughness = 0.12;
        mat.iridescence = 0;
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.color.setHex(coatedTint);
        mat.envMapIntensity = 1.48;
      } else {
        mat.map = pack.map;
        mat.roughnessMap = null;
        mat.metalnessMap = null;
        mat.bumpMap = steelBump;
        mat.bumpScale = 0.00018;
        mat.metalness = isSteel ? 0.86 : baseMetal * 0.82;
        mat.roughness = isSteel ? baseRough : baseRough * 0.95;
        mat.clearcoat = isSteel ? 0.35 : cc;
        mat.clearcoatRoughness = 0.10;
        mat.iridescence = 0;
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.color.setHex(isSteel ? steelTint : coatedTint);
        mat.envMapIntensity = isSteel ? 1.52 : 1.32;
      }
      mat.needsUpdate = true;
    }
  };
}
