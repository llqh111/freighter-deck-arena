import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=9';

function rng(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function makeCanvas(w, h) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  return el.getContext('2d');
}

function toTex(ctx, list, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  list.push(tex);
  return tex;
}

function yardFloorTex(list) {
  const w = 512, h = 512, c = makeCanvas(w, h), r = rng(1041);
  c.fillStyle = '#4c545b';
  c.fillRect(0, 0, w, h);
  // Subtle concrete slab panels
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const shade = Math.floor((r() - .5) * 14);
      c.fillStyle = `rgb(${76 + shade},${84 + shade},${91 + shade})`;
      c.fillRect(gx * 128 + 2, gy * 128 + 2, 124, 124);
    }
  }
  // Expansion joints
  c.fillStyle = 'rgba(22,26,30,.55)';
  for (let i = 0; i < 512; i += 128) {
    c.fillRect(i, 0, 3, 512);
    c.fillRect(0, i, 512, 3);
  }
  c.fillStyle = 'rgba(210,220,228,.10)';
  for (let i = 0; i < 512; i += 128) {
    c.fillRect(i + 3, 0, 1.5, 512);
    c.fillRect(0, i + 3, 512, 1.5);
  }
  // Fine aggregate grit & tire wear
  for (let i = 0; i < 2400; i++) {
    const x = r() * w, y = r() * h;
    c.fillStyle = r() > .5 ? 'rgba(255,255,255,.055)' : 'rgba(15,18,22,.08)';
    c.fillRect(x, y, 1 + r() * 2.5, 1 + r() * 2.5);
  }
  return toTex(c, list, 6, 8);
}

function concreteWallTex(list, stripe = true) {
  const w = 512, h = 256, c = makeCanvas(w, h), r = rng(2281);
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#96a0a6');
  grad.addColorStop(.68, '#7e888f');
  grad.addColorStop(1, '#5d666d');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  // Precast panel seams & tie-rod holes
  for (let x = 0; x < w; x += 128) {
    c.fillStyle = 'rgba(30,36,42,.38)';
    c.fillRect(x, 0, 3, h);
    c.fillStyle = 'rgba(230,238,244,.16)';
    c.fillRect(x + 3, 0, 2, h);
    for (const py of [58, 162]) {
      for (const px of [x + 28, x + 100]) {
        c.fillStyle = 'rgba(28,33,38,.45)';
        c.beginPath(); c.arc(px, py, 3.5, 0, Math.PI * 2); c.fill();
      }
    }
  }
  // Top concrete coping strip
  c.fillStyle = '#aeb7bc';
  c.fillRect(0, 0, w, 16);
  c.fillStyle = 'rgba(20,25,30,.32)';
  c.fillRect(0, 16, w, 4);
  // Bottom industrial hazard kickplate
  if (stripe) {
    c.fillStyle = '#252b30';
    c.fillRect(0, h - 26, w, 26);
    c.fillStyle = '#e0a93e';
    for (let x = -32; x < w + 32; x += 36) {
      c.beginPath();
      c.moveTo(x, h - 24); c.lineTo(x + 16, h - 24);
      c.lineTo(x + 4, h - 4); c.lineTo(x - 12, h - 4);
      c.closePath(); c.fill();
    }
  }
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = r() > .5 ? 'rgba(255,255,255,.04)' : 'rgba(20,25,30,.06)';
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  return toTex(c, list, 1, 1);
}

function containerTex(baseHex, darkHex, code, list) {
  const w = 512, h = 256, c = makeCanvas(w, h), r = rng(code.charCodeAt(0) * 137 + code.charCodeAt(code.length - 1) * 53);
  c.fillStyle = baseHex;
  c.fillRect(0, 0, w, h);
  // Corrugated steel ribs
  for (let x = 18; x < w - 18; x += 22) {
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.fillRect(x, 18, 8, h - 36);
    c.fillStyle = 'rgba(255,255,255,.11)';
    c.fillRect(x + 8, 18, 5, h - 36);
  }
  // Steel perimeter frame & corner castings
  c.fillStyle = darkHex;
  c.fillRect(0, 0, w, 18); c.fillRect(0, h - 18, w, 18);
  c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h);
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.fillRect(18, 18, w - 36, 3);
  // Subtle grime & paint chips
  for (let i = 0; i < 650; i++) {
    c.fillStyle = r() > .5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.07)';
    c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
  }
  // Industrial stencil code & stripe
  c.fillStyle = 'rgba(244,240,224,.82)';
  c.font = '700 28px Consolas, monospace';
  c.fillText(code, 34, 62);
  c.fillStyle = '#e8b349';
  c.fillRect(34, 72, 92, 5);
  return toTex(c, list, 1, 1);
}

function woodCrateTex(list) {
  const w = 256, h = 256, c = makeCanvas(w, h), r = rng(8841);
  c.fillStyle = '#9c784c';
  c.fillRect(0, 0, w, h);
  // Horizontal planks
  for (let y = 0; y < h; y += 32) {
    const sh = Math.floor((r() - .5) * 16);
    c.fillStyle = `rgb(${154 + sh},${118 + sh},${74 + Math.floor(sh * .7)})`;
    c.fillRect(0, y + 1, w, 30);
    c.fillStyle = 'rgba(42,26,12,.45)';
    c.fillRect(0, y, w, 2);
  }
  // Diagonal brace & wooden frame
  c.strokeStyle = '#7e5d38';
  c.lineWidth = 22;
  c.beginPath(); c.moveTo(16, 16); c.lineTo(w - 16, h - 16); c.stroke();
  c.lineWidth = 18;
  c.strokeRect(9, 9, w - 18, h - 18);
  c.strokeStyle = 'rgba(38,24,10,.45)';
  c.lineWidth = 2;
  c.strokeRect(18, 18, w - 36, h - 36);
  // Stencil mark
  c.fillStyle = 'rgba(35,24,14,.62)';
  c.font = '700 22px Consolas, monospace';
  c.fillText('CARGO', 88, 136);
  return toTex(c, list, 1, 1);
}

function siteDecalTex(list) {
  const s = 512, c = makeCanvas(s, s);
  c.clearRect(0, 0, s, s);
  // Outer industrial ring + hazard ticks
  c.strokeStyle = 'rgba(244,186,74,.92)';
  c.lineWidth = 14;
  c.beginPath(); c.arc(256, 256, 232, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = 'rgba(244,186,74,.38)';
  c.lineWidth = 4;
  c.setLineDash([18, 14]);
  c.beginPath(); c.arc(256, 256, 206, 0, Math.PI * 2); c.stroke();
  c.setLineDash([]);
  // Subtle inner tint
  c.fillStyle = 'rgba(244,186,74,.11)';
  c.beginPath(); c.arc(256, 256, 224, 0, Math.PI * 2); c.fill();
  // Corner tactical brackets
  c.strokeStyle = '#ffd57a';
  c.lineWidth = 8;
  for (let a = 0; a < 4; a++) {
    c.save(); c.translate(256, 256); c.rotate(a * Math.PI / 2 + Math.PI / 4);
    c.beginPath(); c.moveTo(-22, -184); c.lineTo(0, -206); c.lineTo(22, -184); c.stroke();
    c.restore();
  }
  // Bold stencil "A"
  c.fillStyle = '#ffd985';
  c.font = '900 198px Impact, "Arial Black", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('A', 256, 244);
  c.font = '700 28px Consolas, monospace';
  c.fillStyle = 'rgba(255,224,148,.9)';
  c.fillText('SITE-A // PLANT ZONE', 256, 368);
  const tex = new T.CanvasTexture(c.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  list.push(tex);
  return tex;
}

function signTex(text, accent, list) {
  const w = 256, h = 96, c = makeCanvas(w, h);
  c.fillStyle = '#1b242c';
  c.fillRect(0, 0, w, h);
  c.fillStyle = accent;
  c.fillRect(0, 0, w, 10);
  c.fillRect(0, h - 6, w, 6);
  c.fillStyle = '#f3ebd3';
  c.font = '700 38px Consolas, "Microsoft YaHei", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, w / 2, h / 2 + 2);
  const tex = new T.CanvasTexture(c.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  list.push(tex);
  return tex;
}

export function buildBreachWorld(scene) {
  const bounds = {minX: -15, maxX: 15, minZ: -20, maxZ: 20};
  const makeSpawns = z => [0, -2.6, 2.6, -5.2, 5.2].map(x => ({x, z, yaw: z > 0 ? 0 : Math.PI}));
  const spawns = [makeSpawns(17), makeSpawns(-17)];
  const site = {x: 0, z: 9, radius: 2.85};
  // Four tactical attack lanes for 5v5 splits: Left (Blue), Right (Red), Mid-to-Left, Mid-to-Right
  const routes = [
    [{x: -9.5, z: -5.5}, {x: -8.6, z: 5.5}],
    [{x: 9.5, z: -5.5}, {x: 8.6, z: 5.5}],
    [{x: -4.8, z: -4.5}, {x: 0, z: -3.2}, {x: -7.8, z: 5.5}],
    [{x: 4.8, z: -4.5}, {x: 0, z: -3.2}, {x: 7.8, z: 5.5}]
  ];
  // Five distinct defense hold positions around Site A so 5v5 defenders never overlap
  const holds = [{x: -7.4, z: 9.2}, {x: 7.4, z: 9.2}, {x: 0, z: 12.2}, {x: -11.2, z: 8.4}, {x: 11.2, z: 8.4}];
  const postPlant = [{x: -7.8, z: 6.2}, {x: 7.8, z: 6.2}, {x: 0, z: 4.8}, {x: -3.5, z: 12.6}, {x: 3.5, z: 12.6}];
  const smokeTargets = {
    attack: [{x: -5.4, z: 9.4}, {x: 5.4, z: 9.4}, {x: 0, z: 11.4}],
    defend: [{x: -8.6, z: 4.6}, {x: 8.6, z: 4.6}, {x: 0, z: 9.0}]
  };

  const boundsWalls = [
    [-15, 0, .6, 40, 3.8, 'concrete', 'wall'],
    [15, 0, .6, 40, 3.8, 'concrete', 'wall'],
    [0, -20, 30, .6, 3.8, 'concrete', 'wall'],
    [0, 20, 30, .6, 3.8, 'concrete', 'wall']
  ];
  // Preserved clean 3-lane geometry with distinct industrial materials (concrete walls, metal containers, penetrable wood crates)
  const interior = [
    [-10, -9, 1.1, 4.8, 3.0, 'concrete', 'wall'],
    [10, -9, 1.1, 4.8, 3.0, 'concrete', 'wall'],
    [0, -9, 8.8, 3.1, 2.9, 'metal', 'mid'],
    [-12, 0, 5, 2.5, 2.9, 'metal', 'blue'],
    [12, 0, 5, 2.5, 2.9, 'metal', 'red'],
    [0, 1.5, 10.5, 2.4, 2.9, 'metal', 'mid'],
    [-5.2, 8, 2.5, 2.8, 2.8, 'metal', 'blue'],
    [5.2, 8, 2.5, 2.8, 2.8, 'metal', 'red'],
    [-11, 11, 2.6, 2.7, 1.15, 'wood', 'crate'],
    [11, 11, 2.6, 2.7, 1.15, 'wood', 'crate'],
    [0, 14.3, 4.6, 1.1, 2.9, 'concrete', 'wall']
  ];
  const solids = [...boundsWalls, ...interior].map(([x, z, w, d, top = 3, material = 'concrete', style = 'wall']) => ({
    x, z, w, d, top, bottom: 0, material, style
  }));
  const world = {
    id: 'breach', bounds, solids, spawns, vents: [], site, routes, holds, postPlant, smokeTargets,
    ai: {lanes: [-8.8, 0, 8.8], spawnZoneZ: [15.2, -15.2]},
    menuCamera: {pos: [15.2, 16.2, 17.5], lookAt: [0, .8, 2.2]}
  };
  if (!scene) return world;

  const group = new T.Group();
  scene.add(group);
  const textures = [];

  const floorMat = new T.MeshStandardMaterial({map: yardFloorTex(textures), roughness: .90, metalness: .06});
  const wallTex = concreteWallTex(textures, true);
  const wallMat = new T.MeshStandardMaterial({map: wallTex, roughness: .86, metalness: .05});
  const longWallTex = wallTex.clone(); longWallTex.repeat.set(5, 1); longWallTex.needsUpdate = true; textures.push(longWallTex);
  const longWallMat = new T.MeshStandardMaterial({map: longWallTex, roughness: .86, metalness: .05});
  const wideWallTex = wallTex.clone(); wideWallTex.repeat.set(4, 1); wideWallTex.needsUpdate = true; textures.push(wideWallTex);
  const wideWallMat = new T.MeshStandardMaterial({map: wideWallTex, roughness: .86, metalness: .05});
  const blueContainerMat = new T.MeshStandardMaterial({map: containerTex('#2c516b', '#1b3446', 'YARD-L1', textures), roughness: .52, metalness: .42});
  const redContainerMat = new T.MeshStandardMaterial({map: containerTex('#7b3c32', '#4c221b', 'YARD-R2', textures), roughness: .54, metalness: .40});
  const midContainerMat = new T.MeshStandardMaterial({map: containerTex('#4b545b', '#2d3338', 'HUB-00', textures), roughness: .56, metalness: .44});
  const crateMat = new T.MeshStandardMaterial({map: woodCrateTex(textures), roughness: .84, metalness: .04});
  const steelMat = new T.MeshStandardMaterial({color: 0x2c353d, roughness: .55, metalness: .68});
  const capMat = new T.MeshStandardMaterial({color: 0x9aa4aa, roughness: .82, metalness: .08});

  // Ground yard slab + extended outer apron
  const ground = new T.Mesh(new T.PlaneGeometry(30, 40), floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const apron = new T.Mesh(new T.PlaneGeometry(140, 140), new T.MeshStandardMaterial({color: 0x2a3138, roughness: .96}));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -.04;
  group.add(apron);

  // Subtle painted lane guide lines (Blue Left / Red Right / Spawn zones)
  const laneLineMat = col => new T.MeshBasicMaterial({color: col, transparent: true, opacity: .34, depthWrite: false});
  const addStrip = (x, z, w, d, col) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), laneLineMat(col));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, .012, z);
    group.add(m);
  };
  addStrip(-8.8, -1.5, .28, 17, 0x5ca6d6);
  addStrip(8.8, -1.5, .28, 17, 0xd86b58);
  addStrip(0, 17, 9.5, .22, 0x62b4d9);
  addStrip(0, -17, 9.5, .22, 0xe07458);

  // Build solids with rich industrial materials + trim caps
  const styleMat = {wall: wallMat, blue: blueContainerMat, red: redContainerMat, mid: midContainerMat, crate: crateMat};
  for (const s of solids) {
    const mat = s.style === 'wall' ? (s.d > 20 ? longWallMat : s.w > 20 ? wideWallMat : wallMat) : (styleMat[s.style] || wallMat);
    const block = new T.Mesh(new T.BoxGeometry(s.w, s.top, s.d), mat);
    block.position.set(s.x, s.top / 2, s.z);
    block.castShadow = block.receiveShadow = true;
    group.add(block);
    if (s.style === 'wall' && s.top >= 2.8) {
      const cap = new T.Mesh(new T.BoxGeometry(s.w + .12, .14, s.d + .12), capMat);
      cap.position.set(s.x, s.top + .07, s.z);
      cap.castShadow = true;
      group.add(cap);
    }
  }

  // Site A painted decal + animated tactical perimeter pulse ring
  const siteDecal = new T.Mesh(
    new T.PlaneGeometry(site.radius * 2.08, site.radius * 2.08),
    new T.MeshBasicMaterial({map: siteDecalTex(textures), transparent: true, depthWrite: false})
  );
  siteDecal.rotation.x = -Math.PI / 2;
  siteDecal.position.set(site.x, .016, site.z);
  group.add(siteDecal);

  const pulseRingMat = new T.MeshBasicMaterial({color: 0xf4bc53, transparent: true, opacity: .45, side: T.DoubleSide, depthWrite: false});
  const pulseRing = new T.Mesh(new T.RingGeometry(site.radius - .09, site.radius + .05, 48), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.set(site.x, .022, site.z);
  group.add(pulseRing);

  // Overhead industrial gantry spanning behind Site A (strong landmark silhouette without bisecting overview)
  const addBeam = (x, y, z, w, h, d, mat = steelMat) => {
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z);
    b.castShadow = true;
    group.add(b);
  };
  addBeam(-14.3, 4.1, 13.8, .45, 8.2, .45);
  addBeam(14.3, 4.1, 13.8, .45, 8.2, .45);
  addBeam(0, 8.0, 13.8, 29.2, .42, .52);
  addBeam(0, 8.42, 13.8, 29.2, .14, .22);
  // Central overhead A-site gantry badge
  const overheadSign = new T.Mesh(new T.BoxGeometry(4.4, 1.1, .18), [
    steelMat, steelMat, steelMat, steelMat,
    new T.MeshBasicMaterial({map: signTex('SITE A', '#e8b349', textures)}),
    new T.MeshBasicMaterial({map: signTex('SITE A', '#e8b349', textures)})
  ]);
  overheadSign.position.set(0, 7.22, 13.8);
  group.add(overheadSign);

  // Directional signage guiding attackers & defenders toward Site A
  const addSign = (x, y, z, rotY, text, accent) => {
    const plane = new T.Mesh(
      new T.PlaneGeometry(2.1, .76),
      new T.MeshBasicMaterial({map: signTex(text, accent, textures), side: T.DoubleSide})
    );
    plane.position.set(x, y, z);
    plane.rotation.y = rotY;
    group.add(plane);
  };
  addSign(0, 2.25, -7.42, 0, '← A  |  A →', '#e8b349');
  addSign(-14.66, 2.35, -3.5, Math.PI / 2, 'A SITE →', '#5ca6d6');
  addSign(14.66, 2.35, -3.5, -Math.PI / 2, '← A SITE', '#d86b58');
  addSign(0, 2.25, 13.72, Math.PI, 'DEFEND A', '#62b4d9');

  // Four corner floodlight towers + distant port warehouse silhouettes
  const lampHeads = [];
  const lampMat = new T.MeshBasicMaterial({color: 0xfff0cc});
  for (const [lx, lz] of [[-14.2, -19.2], [14.2, -19.2], [-14.2, 19.2], [14.2, 19.2]]) {
    addBeam(lx, 5.2, lz, .32, 10.4, .32);
    const head = new T.Mesh(new T.BoxGeometry(1.4, .38, .65), lampMat);
    head.position.set(lx, 10.35, lz);
    head.lookAt(0, 1, lz > 0 ? 6 : -6);
    group.add(head);
    lampHeads.push(head);
  }
  const skylineMat = new T.MeshStandardMaterial({color: 0x26313a, roughness: .95});
  for (const [bx, bz, bw, bh, bd] of [
    [-34, -18, 12, 14, 24], [35, -12, 14, 16, 26],
    [-36, 16, 14, 11, 20], [34, 18, 12, 13, 22],
    [0, -40, 44, 12, 10], [0, 40, 42, 10, 10]
  ]) {
    const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), skylineMat);
    b.position.set(bx, bh / 2, bz);
    group.add(b);
  }

  // Tactical translucent spawn barrier strips shown only during 2.5s round prep phase
  const barrierMat = new T.MeshBasicMaterial({color: 0x62d4ff, transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false});
  const barrierA = new T.Mesh(new T.PlaneGeometry(29, 2.8), barrierMat);
  barrierA.position.set(0, 1.4, 15.1);
  const barrierB = new T.Mesh(new T.PlaneGeometry(29, 2.8), barrierMat);
  barrierB.position.set(0, 1.4, -15.1);
  barrierA.visible = barrierB.visible = false;
  group.add(barrierA, barrierB);

  // Sky gradient dome
  const skyCanvas = makeCanvas(64, 256);
  const skyTex = new T.CanvasTexture(skyCanvas.canvas);
  skyTex.colorSpace = T.SRGBColorSpace;
  textures.push(skyTex);
  const skyDome = new T.Mesh(
    new T.SphereGeometry(120, 24, 14),
    new T.MeshBasicMaterial({map: skyTex, side: T.BackSide, depthWrite: false, fog: false})
  );
  group.add(skyDome);

  const fill = new T.HemisphereLight(0xdbe9ff, 0x5c6466, 1.85);
  const sun = new T.DirectionalLight(0xffeed4, 2.3);
  sun.position.set(-14, 26, 11);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -25;
  sun.shadow.camera.right = sun.shadow.camera.top = 25;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .04;
  group.add(fill, sun);

  const fx = makeEffects(group, {ambientExhaust: false});
  const setTime = time => {
    const dusk = time === 'dusk';
    const g = skyCanvas.createLinearGradient(0, 0, 0, 256);
    if (dusk) {
      g.addColorStop(0, '#1e273d');
      g.addColorStop(.45, '#54455d');
      g.addColorStop(.72, '#bf7456');
      g.addColorStop(1, '#362e3a');
    } else {
      g.addColorStop(0, '#5a82a6');
      g.addColorStop(.52, '#99b8cc');
      g.addColorStop(.78, '#cfdbe0');
      g.addColorStop(1, '#7a8a93');
    }
    skyCanvas.fillStyle = g;
    skyCanvas.fillRect(0, 0, 64, 256);
    skyTex.needsUpdate = true;
    scene.background = new T.Color(dusk ? 0x3b354a : 0x8ea9ba);
    scene.fog = new T.FogExp2(dusk ? 0x453b4f : 0x99b1bf, dusk ? .012 : .0085);
    fill.intensity = dusk ? 1.25 : 1.85;
    fill.color.set(dusk ? 0xc2b0dc : 0xdbe9ff);
    sun.intensity = dusk ? 1.9 : 2.3;
    sun.color.set(dusk ? 0xffa66e : 0xffeed4);
    lampMat.color.set(dusk ? 0xffd284 : 0xdbe6ec);
  };
  const setQuality = quality => {
    sun.castShadow = quality !== 'low';
    fx.setQuality(quality);
  };
  let plantedMode = false, prepMode = false, animClock = 0;
  function setBreachVisuals({planted = false, prep = false, fuseRatio = 1}) {
    plantedMode = planted;
    prepMode = prep;
    barrierA.visible = barrierB.visible = prep;
    if (planted) {
      const speed = fuseRatio < .22 ? 16 : fuseRatio < .45 ? 9 : 4.5;
      pulseRingMat.color.setHex(0xff5245);
      pulseRingMat.opacity = .35 + .45 * (.5 + .5 * Math.sin(animClock * speed));
      const s = 1 + .035 * Math.sin(animClock * speed);
      pulseRing.scale.set(s, s, 1);
    } else {
      pulseRingMat.color.setHex(0xf4bc53);
      pulseRingMat.opacity = .32 + .14 * Math.sin(animClock * 2.4);
      pulseRing.scale.set(1, 1, 1);
    }
  }
  setTime('day');
  setQuality('high');
  return Object.assign(world, {
    fx, setTime, setQuality, setBreachVisuals,
    update: (_, dt) => {
      animClock += dt;
      if (prepMode) barrierMat.opacity = .18 + .09 * Math.sin(animClock * 6);
      if (!plantedMode) pulseRingMat.opacity = .30 + .12 * Math.sin(animClock * 2.2);
      fx.update(dt);
    },
    dispose() {
      scene.fog = null;
      const materials = new Set();
      group.traverse(node => {
        node.dispose?.();
        node.geometry?.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach(m => materials.add(m));
          else materials.add(node.material);
        }
      });
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      for (const tex of textures) tex.dispose();
      sun.shadow.dispose();
      group.removeFromParent();
    }
  });
}
