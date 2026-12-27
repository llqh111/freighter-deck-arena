import * as T from './three.module.js';
import {createButterflyFinish} from './butterfly-finishes.js?v=5';

// All profile coordinates use millimetres. Safe pivot is at (0,0,0), bite pivot at (0,-26,0).
// +Z runs down the closed handles, -Z extends along the blade toward the needle tip.
const bow = z => 0.00202 * z * (78 - z);
export const butterflyTip = [0, 0.0205, -0.186];

function bladeUV(s, y) {
  // Continuous distortion-free planar side UV across tang, ricasso, flat, hollow grind, and swedge.
  return [(s + 14) / 206, (y + 36) / 62];
}

function plate(parent, mat, x, depth, outline, holes = [], radius = 0.40, bend = false, planarBladeUV = false) {
  const path = points => points.map(([z, y]) => new T.Vector2(-z, y));
  const shape = new T.Shape(path(outline));
  for (const hole of holes) shape.holes.push(new T.Path(path(hole)));
  const g = new T.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: radius,
    bevelSize: radius,
    bevelSegments: 2
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), y = p.getY(i);
    if (bend) p.setY(i, y + bow(z));
    if (planarBladeUV) {
      const [u, v] = bladeUV(-z, p.getY(i));
      uv.setXY(i, u, v);
    } else if (bend) {
      uv.setXY(i, z / 192, 0.5 + y / 26);
    } else {
      const [u, v] = bladeUV(-z, p.getY(i));
      uv.setXY(i, u, v);
    }
  }
  g.computeVertexNormals();
  g.scale(0.001, 0.001, 0.001);
  const m = new T.Mesh(g, mat);
  m.position.x = x * 0.001;
  parent.add(m);
  return m;
}

// Smooth cubic interpolation along arclength `s`, preserving hard C0 corners at segment joins.
function sampleSegment(ctrl, stepsPerSpan = 5) {
  const rows = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const a = ctrl[Math.max(i - 1, 0)];
    const b = ctrl[i];
    const c = ctrl[i + 1];
    const d = ctrl[Math.min(i + 2, ctrl.length - 1)];
    const h = c[0] - b[0];
    for (let j = 0; j < stepsPerSpan; j++) {
      const t = j / stepsPerSpan;
      const t2 = t * t, t3 = t2 * t;
      rows.push(b.map((v, k) => {
        const m0 = i === 0 ? (c[k] - b[k]) / h : (c[k] - a[k]) / (c[0] - a[0]);
        const m1 = i === ctrl.length - 2 ? (c[k] - b[k]) / h : (d[k] - b[k]) / (d[0] - b[0]);
        return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * m0 +
          (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * h * m1;
      }));
    }
  }
  rows.push(ctrl.at(-1));
  return rows;
}

// 1:1 CS2 Butterfly Knife sculpted blade (straighter, fuller Bowie/clip-point silhouette matching reference video):
//  - Thick flat ricasso -> crisp diagonal plunge transition (s=22..28mm)
//  - Full, authoritative blade width (~29.8mm at peak), subtle recurve cutting belly
//  - Razor-sharp C0 harpoon/clip-point shoulder peak at s=120mm (y=+17.6mm)
//  - Crisp, restrained concave Bowie clip swedge tapering to a straight-poised needle tip at s=188mm (y=+19.5mm)
//  - Pronounced 3D hard grind ridge & deep concave hollow grind catching dramatic two-tone sky/shadow reflections!
function buildSculptedBlade(parent, {spine, ricasso, flat, grind, swedge, edge}) {
  // Segment 1: Ricasso -> Main Body up to the sharp C0 clip-point peak at s=124mm (~66% blade length).
  // Tuple: [s, topY, botY, ridgeFrac, halfThick, grindDepth]
  const mainCtrl = [
    [13.5,  5.6, -29.8, 0.36, 2.52, 0.00],
    [19.0,  4.8, -28.0, 0.36, 2.52, 0.00],
    [23.5,  3.5, -24.0, 0.35, 2.52, 0.04], // Choil notch & plunge start
    [28.5,  3.1, -22.2, 0.34, 2.50, 0.94], // Crisp plunge line into hollow grind
    [40.0,  3.6, -21.2, 0.34, 2.46, 1.00], // Solid sleek waist
    [60.0,  5.6, -19.2, 0.34, 2.40, 1.00], // Subtle recurve belly
    [84.0,  9.0, -16.8, 0.35, 2.32, 1.00],
    [104.0, 12.8, -14.4, 0.37, 2.22, 1.00],
    [116.0, 15.6, -12.8, 0.39, 2.15, 1.00],
    [124.0, 18.0, -11.6, 0.41, 2.10, 1.00] // Crisp CS2 harpoon clip-point peak (width = 29.6mm)
  ];

  // Segment 2: Sharp peak (s=124mm) -> Full-bodied Bowie clip swedge -> Solid tactical tip (s=186mm).
  // Keeps authoritative CS2 width through 85-92% length instead of tapering into a skinny needle!
  const tipCtrl = [
    [124.0, 18.0, -11.6, 0.41, 2.10, 1.00],
    [130.0, 15.8,  -9.8, 0.38, 2.04, 1.00], // Abrupt crisp shoulder drop (width = 25.6mm)
    [142.0, 15.2,  -5.6, 0.35, 1.90, 1.00], // Clean restrained concave clip (width = 20.8mm)
    [155.0, 16.0,  -0.4, 0.33, 1.68, 1.00], // Full upper belly (width = 16.4mm)
    [168.0, 17.6,   5.4, 0.31, 1.32, 1.00], // Sturdy upper blade (width = 12.2mm)
    [178.0, 19.2,  11.6, 0.29, 0.84, 1.00], // Confident taper (width = 7.6mm)
    [183.0, 20.0,  15.8, 0.28, 0.42, 1.00], // Crisp bevel convergence (width = 4.2mm)
    [186.0, 20.5,  20.5, 0.27, 0.00, 1.00]  // Authentic CS2 solid clip-point tip!
  ];

  const segMain = sampleSegment(mainCtrl, 5);
  const segTip = sampleSegment(tipCtrl, 5);

  function addStrip(mat, lines, reverse, closeTip = false) {
    const pos = [], uv = [], indices = [], stride = lines[0].length;
    lines.forEach((line, i) => line.forEach(([x, y, z], j) => {
      pos.push(x * 0.001, y * 0.001, z * 0.001);
      const [u, v] = bladeUV(-z, y);
      uv.push(u, v);
      if (!i || !j) return;
      const k = i * stride + j;
      const a = k - stride - 1, b = k - 1, c = k, d = k - stride;
      if (!closeTip || i < lines.length - 1) indices.push(...(reverse ? [a, c, b] : [a, b, c]));
      indices.push(...(reverse ? [a, d, c] : [a, c, d]));
    }));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    parent.add(new T.Mesh(g, mat));
  }

  function buildBodySegment(rows, isTipSegment) {
    for (const side of [-1, 1]) {
      const rails = rows.map(([s, top, bot, r, t, gd]) => {
        const h = Math.max(0.001, top - bot);
        // Prominent clipped swedge bevel after peak, crisp narrow spine chamfer before peak
        const swedgeFrac = isTipSegment
          ? 0.25 + 0.14 * T.MathUtils.smoothstep(s, 124, 152) * (1 - 0.30 * T.MathUtils.smoothstep(s, 172, 186))
          : 0.06 + 0.03 * T.MathUtils.smoothstep(s, 102, 124);
        const topEdgeX = isTipSegment
          ? t * (0.12 + 0.08 * (1 - T.MathUtils.smoothstep(s, 124, 138)))
          : t * 0.66;
        const backY = top - h * swedgeFrac;
        const ridgeY = top - h * Math.max(r, swedgeFrac + 0.06);
        const lipY = bot + Math.min(1.20, h * 0.105);

        // Deep concave wheel-hollow grind for unmistakable 3D mid-blade ridge specular break
        const hollow = f => {
          const linear = 1 - f * 0.85;
          const concave = Math.pow(1 - f, 1.82) * 0.88 + 0.12 * (1 - f);
          return t * T.MathUtils.lerp(linear, concave, gd);
        };
        const lipX = t * T.MathUtils.lerp(0.32, 0.12, gd);
        const pt = (x, y) => [x * side, y, -s];

        return [
          pt(topEdgeX, top),                                      // 0: spine outer corner
          pt(t, backY),                                           // 1: spine chamfer / swedge crease
          pt(t * (0.985 + 0.015 * (1 - gd)), ridgeY),             // 2: main primary grind ridge (HARD crease!)
          pt(hollow(0.22), T.MathUtils.lerp(ridgeY, lipY, 0.22)), // 3: hollow upper
          pt(hollow(0.48), T.MathUtils.lerp(ridgeY, lipY, 0.48)), // 4: hollow center
          pt(hollow(0.76), T.MathUtils.lerp(ridgeY, lipY, 0.76)), // 5: hollow lower
          pt(lipX, lipY),                                         // 6: cutting bevel shoulder
          pt(0, bot)                                              // 7: razor edge apex
        ];
      });

      const rev = side > 0;
      addStrip(isTipSegment ? swedge : spine, rails.map(row => row.slice(0, 2)), rev, isTipSegment);
      addStrip(flat, rails.map(row => row.slice(1, 3)), rev, isTipSegment);
      addStrip(grind, rails.map(row => row.slice(2, 7)), rev, isTipSegment);
      addStrip(edge, rails.map(row => row.slice(6, 8)), rev, isTipSegment);
    }

    // Spine crown / clipped false edge top strip
    addStrip(isTipSegment ? swedge : spine, rows.map(([s, top, , , t]) => {
      const x = isTipSegment
        ? t * (0.12 + 0.08 * (1 - T.MathUtils.smoothstep(s, 124, 138)))
        : t * 0.66;
      return [[x, top, -s], [-x, top, -s]];
    }), false, isTipSegment);
  }

  buildBodySegment(segMain, false);
  buildBodySegment(segTip, true);

  // Machined spine jimping notches right above the ricasso
  for (let i = 0; i < 4; i++) {
    const s = 19.5 + i * 3.4;
    const y = 4.6 - i * 0.45;
    plate(parent, spine, 0, 2.95, [
      [-s + 0.85, y + 0.82], [-s - 0.85, y + 0.82], [-s - 1.1, y - 0.45], [-s + 1.1, y - 0.45]
    ], [], 0.14, false, true);
  }
}

function circleHole(z, y, r, count = 16) {
  return Array.from({length: count}, (_, i) => {
    const a = (2 * Math.PI * i) / count;
    return [z + r * Math.cos(a), y + r * Math.sin(a)];
  });
}

function capsule(start, end, r) {
  const pts = [];
  for (const dir of [1, -1]) {
    for (let j = 0; j <= 10; j++) {
      const a = (Math.PI * j) / 10;
      pts.push([(dir > 0 ? end : start) + dir * r * Math.sin(a), dir * r * Math.cos(a)]);
    }
    for (let j = 1; j < 18; j++) {
      pts.push([(start + end) / 2 + dir * (end - start) * (0.5 - j / 18), -dir * r]);
    }
  }
  return pts;
}

// Sculpted contoured purple/anodized inlay lens recessed cleanly into each handle scale.
function buildHandleInlay(group, mat, side) {
  const pos = [], uv = [], indices = [];
  const across = 12, along = 40, z0 = 72, z1 = 158, r = 5.45;
  for (let i = 0; i <= along; i++) {
    const z = z0 - r + (z1 - z0 + 2 * r) * (i / along);
    const d = Math.max(z0 - z, 0, z - z1) / r;
    const width = Math.sqrt(Math.max(0, 1 - d * d));
    for (let j = 0; j <= across; j++) {
      const v = width * ((2 * j) / across - 1);
      const radial = Math.min(1, d * d + v * v);
      const crown = Math.pow(Math.max(0, 1 - radial), 0.42);
      pos.push((side * (9.28 + 1.15 * crown)) * 0.001, (bow(z) + r * v) * 0.001, z * 0.001);
      uv.push((z - (z0 - r)) / (z1 - z0 + 2 * r), 0.5 + v * 0.5);
      if (!i || !j) continue;
      const a = i * (across + 1) + j, b = a - across - 1;
      if (i > 1) indices.push(...(side > 0 ? [a - 1, b - 1, b] : [a - 1, b, b - 1]));
      if (i < along) indices.push(...(side > 0 ? [a - 1, b, a] : [a - 1, a, b]));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  group.add(new T.Mesh(g, mat));
}

// Crisp gunmetal countersunk bevel ring around each circular weight-reduction hole.
function holeBevelRing(group, mat, side, z, r) {
  const outer = circleHole(z, 0, r + 0.68, 16);
  const inner = circleHole(z, 0, r + 0.04, 16);
  const shape = new T.Shape(outer.map(([pz, py]) => new T.Vector2(-pz, py)));
  shape.holes.push(new T.Path(inner.map(([pz, py]) => new T.Vector2(-pz, py))));
  const g = new T.ExtrudeGeometry(shape, {depth: 0.42, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 1});
  g.translate(0, 0, -0.21);
  g.rotateY(Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const pz = p.getZ(i), py = p.getY(i);
    p.setY(i, py + bow(pz));
    uv.setXY(i, pz / 192, 0.5 + py / 26);
  }
  g.computeVertexNormals();
  g.scale(0.001, 0.001, 0.001);
  const m = new T.Mesh(g, mat);
  m.position.x = side * 0.0086;
  group.add(m);
}

// 6-lobe Torx star socket geometry for pivot & tail screws.
function torxSocket(group, mat, side, x, z, y, r) {
  const pts = [];
  const lobes = 6, segs = 24;
  for (let i = 0; i < segs; i++) {
    const a = (2 * Math.PI * i) / segs;
    const rad = r * (0.76 + 0.24 * Math.cos(a * lobes));
    pts.push(new T.Vector2(Math.cos(a) * rad, Math.sin(a) * rad));
  }
  const shape = new T.Shape(pts);
  const g = new T.ExtrudeGeometry(shape, {depth: 0.30, bevelEnabled: false});
  g.translate(0, 0, -0.15);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  g.scale(0.001, 0.001, 0.001);
  const m = new T.Mesh(g, mat);
  m.position.set(side * x * 0.001, y * 0.001, z * 0.001);
  group.add(m);
}

export function buildButterflyKnife(parts, safeHandle, safeJoint, biteHandle) {
  const {steelGrain, bake, tube} = parts;

  const dark = new T.MeshStandardMaterial({color: 0x0e1016, roughness: 0.52, metalness: 0.42, envMapIntensity: 1.15});
  const frame = new T.MeshStandardMaterial({color: 0x1e222b, roughness: 0.44, metalness: 0.56, map: steelGrain, envMapIntensity: 1.28});
  const rim = new T.MeshStandardMaterial({color: 0x4f5968, roughness: 0.28, metalness: 0.80, envMapIntensity: 1.42});
  const pin = new T.MeshStandardMaterial({color: 0x9aa3b2, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.45});
  const screwHead = new T.MeshStandardMaterial({color: 0x262a34, roughness: 0.30, metalness: 0.78, envMapIntensity: 1.38});
  const insert = new T.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.28, metalness: 0.56, clearcoat: 0.62, clearcoatRoughness: 0.16,
    map: steelGrain, envMapIntensity: 1.40
  });

  const makeBladeMat = (roughness, metalness, clearcoat = 0.55) => new T.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.50
  });
  const spine = makeBladeMat(0.20, 0.84, 0.55);
  const ricasso = makeBladeMat(0.25, 0.78, 0.48);
  const flat = makeBladeMat(0.23, 0.78, 0.58);
  const grind = makeBladeMat(0.18, 0.80, 0.70);
  const swedge = makeBladeMat(0.15, 0.86, 0.76);
  const edge = makeBladeMat(0.12, 0.92, 0.28);

  const setFinish = createButterflyFinish({insert, spine, ricasso, flat, grind, swedge, edge, frame, rim, steelGrain});

  function axle(group, mat, a, b, y, z, r, outer = r, n = 18) {
    tube(group, mat, [a * 0.001, y * 0.001, z * 0.001], [b * 0.001, y * 0.001, z * 0.001], r * 0.001, outer * 0.001, n);
  }

  function pivotScrew(group, side, z, y, scale) {
    const disc = (mat, x, end, r, outer = r, n = 18) => axle(group, mat, side * x, side * end, y, z, r * scale, outer * scale, n);
    disc(dark, 8.4, 9.25, 6.75);
    disc(rim, 9.18, 9.68, 5.75, 5.25);
    disc(screwHead, 9.60, 10.22, 4.95, 4.35);
    torxSocket(group, dark, side, 10.22, z, y, 2.35 * scale);
  }

  const outline = [
    [-9.2, -3.4], [-8.0, -6.2], [-4.8, -8.5], [0.0, -9.2], [10.0, -8.4],
    [22.0, -7.7], [40.0, -7.8], [56.0, -8.2], [65.0, -9.5], [74.0, -10.1],
    [94.0, -10.2], [116.0, -10.2], [138.0, -10.1], [160.0, -9.8], [172.0, -10.3],
    [181.0, -11.0], [188.0, -10.8], [191.5, -8.6], [192.5, -4.6], [192.5, 4.6],
    [190.5, 8.8], [186.0, 10.8], [178.0, 11.3], [169.0, 10.3], [150.0, 9.9],
    [130.0, 9.9], [110.0, 9.9], [90.0, 9.8], [72.0, 9.6], [62.0, 8.6],
    [54.0, 7.5], [34.0, 7.3], [18.0, 7.6], [8.0, 8.6], [0.0, 9.3],
    [-4.5, 8.4], [-7.5, 6.2], [-9.2, 3.4]
  ];

  // Authentic CS2 Butterfly Knife: 3 crisp graduated circular cutouts near pivot with gunmetal chamfer rings!
  const holes = [
    circleHole(24.0, 0, 4.00),
    circleHole(37.5, 0, 3.25),
    circleHole(49.5, 0, 2.55)
  ];

  function buildHandle(group, isBite) {
    for (const side of [-1, 1]) {
      plate(group, rim, side * 5.35, 1.05, outline, holes, 0.22, true);
      plate(group, frame, side * 7.35, 2.25, outline, holes, 0.58, true);
      // Subtle gunmetal countersunk chamfer rings so the 3 circular cutouts pop clearly on dark matte frames
      for (const [hz, hr] of [[24.0, 4.00], [37.5, 3.25], [49.5, 2.55]]) {
        holeBevelRing(group, rim, side, hz, hr);
      }
      plate(group, dark, side * 9.02, 0.36, capsule(72, 158, 6.45), [], 0.22, true);
      buildHandleInlay(group, insert, side);
      pivotScrew(group, side, 0, 0, 1.0);
      pivotScrew(group, side, 62.5, bow(62.5), 0.34);
      pivotScrew(group, side, 169.5, bow(169.5), 0.37);
      pivotScrew(group, side, 183.5, bow(183.5), 0.50);
      for (let i = 0; i < 5; i++) {
        const z = 11.5 + 2.3 * i, dir = isBite ? 1 : -1;
        plate(group, rim, side * 8.62, 0.68, [
          [z, dir * 5.1], [z + 1.05, dir * 5.1], [z + 1.75, dir * 7.5], [z + 0.7, dir * 7.5]
        ], [], 0.10, true);
      }
    }
    for (const [z, r] of [[169.5, 2.65], [183.5, 2.95]]) {
      axle(group, dark, -5.5, 5.5, bow(z), z, r);
      axle(group, rim, -3.6, 3.6, bow(z), z, r * 1.12);
    }
    bake(group);
  }

  buildHandle(safeHandle, false);
  buildHandle(biteHandle, true);

  // Slim authentic CS2 T-Latch with extended thin stem & iconic flat T-bar
  const latchPivot = new T.Group();
  latchPivot.position.set(0, bow(183.5) * 0.001, 0.1835);
  biteHandle.add(latchPivot);
  plate(latchPivot, screwHead, 0, 2.8, [
    [-2.0, 1.8], [-2.0, -1.8], [5.5, -1.5], [21.5, 3.2], [21.5, 5.2], [5.5, 1.6]
  ], [], 0.32);
  axle(latchPivot, pin, -7.8, 7.8, 4.2, 21.6, 1.45, 1.30, 16);
  axle(latchPivot, dark, -8.0, 8.0, 4.2, 21.6, 0.95, 0.95, 10);
  bake(latchPivot);

  // Blade + Machined Tang + Signature Tang Horn (Quillon)
  const tang = new T.Group();
  safeJoint.add(tang);
  plate(tang, ricasso, 0, 4.15, [
    [10.2, -1.8], [7.2, 2.2], [1.2, 5.4], [-15.2, 5.6], [-15.2, -29.8],
    [-3.0, -30.5], [6.2, -29.4], [10.2, -25.6], [10.2, -20.5], [7.2, -16.8],
    [6.2, -13.0], [7.2, -9.2]
  ], [], 0.34, false, true);
  // Iconic CS2 tang kicker / quillon horn
  plate(tang, ricasso, 0, 3.45, [
    [-11.5, -28.5], [-14.2, -33.4], [-7.2, -39.6], [-1.8, -39.2], [-4.8, -34.6], [-3.8, -29.2]
  ], [], 0.36, false, true);
  // Mini upper tang stop shoulder
  plate(tang, spine, 0, 3.25, [
    [-11.0, 4.8], [-16.2, 7.6], [-20.0, 6.6], [-17.2, 4.2]
  ], [], 0.28, false, true);

  for (const y of [0, -26]) {
    axle(tang, rim, -5.25, 5.25, y, 0, 5.85);
    axle(tang, dark, -5.32, 5.32, y, 0, 3.40);
  }
  for (const [y, z] of [[-13.0, 2.0], [-13.0, -8.8], [3.5, -16.8]]) {
    axle(tang, dark, -6.9, 6.9, y, z, 2.55);
    axle(tang, pin, -7.15, 7.15, y, z, 1.55);
  }

  buildSculptedBlade(tang, {spine, ricasso, flat, grind, swedge, edge});
  bake(tang);

  return {latchPivot, setFinish};
}
