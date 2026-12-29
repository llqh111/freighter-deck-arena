import * as T from './three.module.js';
import {AK_CHAMPIONS_2021_FINISH, AK_EXO_FINISH, AK_PRISM_FINISH, createRifleFinish, M4_CHAMPIONS_FINISH, M4_GHOST_FINISH, M4_PRIMORDIUM_FINISH, M4_RECON_FINISH} from './rifle-finishes.js?v=5';

const GUN_URLS = {
  ak47: new URL('./assets/guns/ak47.glb', import.meta.url).href,
  m4a1: new URL('./assets/guns/m4a1.glb', import.meta.url).href,
  awm: new URL('./assets/guns/awm.glb', import.meta.url).href,
  mp5: new URL('./assets/guns/mp5.glb', import.meta.url).href,
  deagle: new URL('./assets/guns/deagle.glb', import.meta.url).href
};

// Professional CS2 GLB geometry + in-browser edge-preserving Valorant stylization pass:
// strips grimy micro-scratches & noisy normal maps while preserving crisp UV part boundaries
// (wood vs steel, olive chassis vs black barrel, chrome slide vs dark grip) so the guns
// sit in the exact same clean stylized visual layer as the freighter world & knives.
const GUN_SPECS = {
  ak47: {
    rot: 'y180', scale: 1.06, offset: [0, -0.018, 0.105],
    hipX: 0.205, hipY: -0.166, hipZ: -0.505,
    sight: 0.104, muzzle: -0.608, muzzleY: 0.048, kick: 1.12,
    style: {sat: 1.32, contrast: 1.14, gain: 0.86, tint: [1.02, 0.99, 0.96], roughness: 0.40, metalness: 0.48, env: 0.98},
    rightHand: {
      shoulder: [0.165, -0.32, 0.44],
      palm: [0.022, -0.052, 0.108], gripRot: [0.20, -0.10, 0.08]
    },
    leftHand: {
      shoulder: [-0.22, -0.28, 0.12],
      palm: [-0.018, 0.008, -0.280], gripRot: [0.08, 0.28, -0.18]
    }
  },
  m4a1: {
    rot: 'y180', scale: 1.00, offset: [0, -0.075, 0.115],
    hipX: 0.208, hipY: -0.170, hipZ: -0.515,
    sight: 0.130, muzzle: -0.730, muzzleY: 0.045, kick: 0.94,
    style: {sat: 1.16, contrast: 1.18, gain: 0.72, tint: [0.94, 0.98, 1.04], roughness: 0.38, metalness: 0.56, env: 1.02},
    rightHand: {
      shoulder: [0.165, -0.32, 0.45],
      palm: [0.022, -0.068, 0.128], gripRot: [0.22, -0.10, 0.08]
    },
    leftHand: {
      shoulder: [-0.23, -0.27, 0.06],
      palm: [-0.020, 0.015, -0.310], gripRot: [0.08, 0.28, -0.18]
    }
  },
  awm: {
    rot: 'y180', scale: 0.86, offset: [0, -0.166, 0.155],
    hipX: 0.208, hipY: -0.172, hipZ: -0.575,
    sight: 0.098, muzzle: -0.785, muzzleY: 0.028, kick: 1.60,
    boltPivot: [0.007, 0.028, 0.049],
    style: {sat: 1.30, contrast: 1.14, gain: 0.94, tint: [0.99, 1.02, 0.96], roughness: 0.44, metalness: 0.38, env: 0.95},
    rightHand: {
      shoulder: [0.168, -0.32, 0.45],
      palm: [0.022, -0.060, 0.110], gripRot: [0.18, -0.08, 0.08]
    },
    leftHand: {
      shoulder: [-0.23, -0.29, 0.14],
      palm: [-0.016, -0.020, -0.168], gripRot: [0.08, 0.28, -0.18]
    }
  },
  mp5: {
    rot: 'x-90', scale: 1.10, offset: [0, -0.015, 0.045],
    hipX: 0.188, hipY: -0.160, hipZ: -0.455,
    sight: 0.101, muzzle: -0.340, muzzleY: 0.033, kick: 0.62,
    style: {sat: 1.12, contrast: 1.15, gain: 0.96, tint: [0.96, 0.99, 1.03], roughness: 0.42, metalness: 0.50, env: 1.00},
    rightHand: {
      shoulder: [0.158, -0.31, 0.42],
      palm: [0.022, -0.068, 0.088], gripRot: [0.20, -0.10, 0.08]
    },
    leftHand: {
      shoulder: [-0.21, -0.27, 0.14],
      palm: [-0.016, 0.004, -0.172], gripRot: [0.08, 0.28, -0.18]
    }
  },
  deagle: {
    rot: 'y180', scale: 1.16, offset: [0, -0.052, 0.062],
    hipX: 0.155, hipY: -0.092, hipZ: -0.475,
    sight: 0.088, muzzle: -0.218, muzzleY: 0.056, kick: 1.48,
    hammerPivot: [0, 0.048, 0.100],
    spinPivot: [0, 0.008, -0.002],
    style: {sat: 1.08, contrast: 1.22, gain: 0.92, tint: [0.97, 1.00, 1.04], roughness: 0.26, metalness: 0.72, env: 1.24},
    rightHand: {
      shoulder: [0.155, -0.25, 0.36],
      palm: [0.018, -0.014, 0.048], gripRot: [0.16, -0.10, 0.08]
    },
    leftHand: {
      shoulder: [-0.165, -0.25, 0.32],
      palm: [-0.018, -0.018, 0.036], gripRot: [0.14, 0.22, -0.10]
    }
  }
};

// Edge-preserving bilateral filter + Valorant clean color grade on a 256x256 canvas.
// Removes high-frequency dirt/scratches while preserving crisp part borders (wood/steel/olive/chrome).
function stylizeAlbedo(sourceTex, cfg) {
  if (!sourceTex?.image) return null;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.drawImage(sourceTex.image, 0, 0, size, size);
  const imgData = ctx.getImageData(0, 0, size, size);
  let src = imgData.data;
  let dst = new Uint8ClampedArray(src.length);

  // 2 passes of 3x3 edge-preserving bilateral smooth (wipes grime/scratches, keeps sharp edges)
  const sigma2 = 2 * 26 * 26;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < size; y++) {
      const y0 = Math.max(0, y - 1), y1 = Math.min(size - 1, y + 1);
      for (let x = 0; x < size; x++) {
        const x0 = Math.max(0, x - 1), x1 = Math.min(size - 1, x + 1);
        const idx = (y * size + x) * 4;
        const cr = src[idx], cg = src[idx + 1], cb = src[idx + 2];
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (let ny = y0; ny <= y1; ny++) {
          const row = ny * size;
          for (let nx = x0; nx <= x1; nx++) {
            const ni = (row + nx) * 4;
            const dr = src[ni] - cr, dg = src[ni + 1] - cg, db = src[ni + 2] - cb;
            const d2 = dr * dr + dg * dg + db * db;
            const w = Math.exp(-d2 / sigma2);
            sr += src[ni] * w; sg += src[ni + 1] * w; sb += src[ni + 2] * w; sw += w;
          }
        }
        dst[idx] = sr / sw;
        dst[idx + 1] = sg / sw;
        dst[idx + 2] = sb / sw;
        dst[idx + 3] = 255;
      }
    }
    const tmp = src; src = dst; dst = tmp;
  }

  // Clean stylized color grade (saturation lift + crisp contrast + subtle tint)
  const {sat, contrast, gain, tint} = cfg;
  for (let i = 0; i < src.length; i += 4) {
    let r = src[i] / 255, g = src[i + 1] / 255, b = src[i + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * sat;
    g = lum + (g - lum) * sat;
    b = lum + (b - lum) * sat;
    r = ((r - 0.5) * contrast + 0.5) * gain * tint[0];
    g = ((g - 0.5) * contrast + 0.5) * gain * tint[1];
    b = ((b - 0.5) * contrast + 0.5) * gain * tint[2];
    imgData.data[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
    imgData.data[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    imgData.data[i + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const out = new T.CanvasTexture(c);
  out.colorSpace = T.SRGBColorSpace;
  out.flipY = false;
  out.anisotropy = 4;
  sourceTex.dispose();
  return out;
}

// Gaia's Vengeance (盖亚的复仇) custom ivory-white ancient bark + crimson crystal vein texture
function makeGaiaAkTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  // Carved ivory-white sacred tree bark base
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#f0ede6');
  bg.addColorStop(0.5, '#e2dfd7');
  bg.addColorStop(1, '#ebe7de');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  // Gnarled organic bark ridges & pale ash grooves
  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(136,128,118,0.28)' : 'rgba(255,255,252,0.42)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 32; x <= size; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.055 + i * 0.7) * 5.5);
    }
    ctx.stroke();
  }
  // Subtle crimson-ruby crystal root veins woven through the bark
  for (let i = 0; i < 12; i++) {
    const y0 = 14 + i * 21;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(224,28,62,0.52)' : 'rgba(255,72,96,0.34)';
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(70, y0 - 14, 150, y0 + 16, size, y0 - 4);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted glowing faceted crimson-ruby crystal clusters for Gaia's Vengeance AK-47
function buildGaiaAkCrystals(bodyGroup, magGroup) {
  const crystalMat = new T.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xd91036,
    emissiveIntensity: 0.78,
    roughness: 0.12,
    metalness: 0.22
  });
  crystalMat.envMapIntensity = 1.65;
  const crystalCoreMat = new T.MeshBasicMaterial({color: 0xff627a, toneMapped: false});

  const bodyCrystals = new T.Group();
  const magCrystals = new T.Group();
  const shardGeo = new T.OctahedronGeometry(1, 0);

  function addShard(parent, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, bright = false) {
    const m = new T.Mesh(shardGeo, bright ? crystalCoreMat : crystalMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
  }

  // Glowing crimson crystal core along receiver sides, top spine & handguard veins
  for (const side of [-1, 1]) {
    addShard(bodyCrystals, side * 0.023, 0.044, -0.02, 0.008, 0.015, 0.048, 0.12, 0, side * 0.22);
    addShard(bodyCrystals, side * 0.024, 0.048, -0.10, 0.007, 0.012, 0.036, -0.18, 0, side * 0.16, true);
    addShard(bodyCrystals, side * 0.025, 0.052, -0.24, 0.007, 0.013, 0.042, 0.16, 0, side * 0.26);
    addShard(bodyCrystals, side * 0.023, 0.046, -0.34, 0.006, 0.010, 0.032, -0.10, 0, side * 0.18);
  }
  // Top receiver crystal ridge (stays cleanly below iron-sight line!)
  addShard(bodyCrystals, 0, 0.088, -0.03, 0.010, 0.011, 0.044, 0.08, 0, 0);
  addShard(bodyCrystals, 0, 0.084, -0.27, 0.008, 0.010, 0.036, -0.06, 0, 0, true);
  // Subtle glowing ruby crystal tip on front sight
  addShard(bodyCrystals, 0, 0.101, -0.57, 0.0032, 0.007, 0.004, 0, 0, 0, true);

  // Glowing ruby crystal core embedded into the banana magazine
  for (const side of [-1, 1]) {
    addShard(magCrystals, side * 0.014, -0.078, -0.115, 0.006, 0.038, 0.016, 0.24, 0, side * 0.14);
    addShard(magCrystals, side * 0.015, -0.125, -0.132, 0.005, 0.024, 0.012, 0.32, 0, side * 0.12, true);
  }

  bodyGroup.add(bodyCrystals);
  magGroup.add(magCrystals);
  return {bodyCrystals, magCrystals};
}

// RGX 11z Pro matte charcoal-carbon + neon lime-green & cyan LED circuit texture
function makeRgxAkTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#2a2e38');
  bg.addColorStop(0.5, '#191c24');
  bg.addColorStop(1, '#0e1015');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Translucent dark-carbon panel seams
  ctx.strokeStyle = 'rgba(130, 145, 170, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const y = 22 + i * 40;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.45, y);
    ctx.lineTo(size * 0.58, y + 12);
    ctx.lineTo(size, y + 12);
    ctx.stroke();
  }
  // Neon lime-green RGX circuit traces
  ctx.strokeStyle = 'rgba(124, 255, 48, 0.90)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const y = 38 + i * 54;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(size * 0.38, y);
    ctx.lineTo(size * 0.52, y - 10);
    ctx.lineTo(size - 8, y - 10);
    ctx.stroke();
  }
  // Secondary electric cyan accent line
  ctx.strokeStyle = 'rgba(32, 232, 255, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(size, 128);
  ctx.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Glowing RGB neon-lime & cyan LED light rails for RGX 11z Pro AK-47
function buildRgxAkCore(bodyGroup, magGroup) {
  const greenMat = new T.MeshStandardMaterial({
    color: 0x5cff2e,
    emissive: 0x3ae612,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.25
  });
  const greenCoreMat = new T.MeshBasicMaterial({color: 0xb8ff8c, toneMapped: false});
  const cyanCoreMat = new T.MeshBasicMaterial({color: 0x62f4ff, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(boxGeo, greenMat);
    rail.position.set(side * 0.022, 0.048, -0.14);
    rail.scale.set(0.0028, 0.0048, 0.28);
    bodyCore.add(rail);

    const glow = new T.Mesh(boxGeo, greenCoreMat);
    glow.position.set(side * 0.0228, 0.048, -0.14);
    glow.scale.set(0.0014, 0.0022, 0.25);
    bodyCore.add(glow);

    const magLed = new T.Mesh(boxGeo, cyanCoreMat);
    magLed.position.set(side * 0.014, -0.095, -0.12);
    magLed.scale.set(0.0018, 0.044, 0.014);
    magLed.rotation.x = 0.24;
    magCore.add(magLed);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Nocturnum (夜曲) midnight-plum & obsidian-teal gothic ritual texture
function makeNocturnumM4Texture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#1d1630');
  bg.addColorStop(0.48, '#131d2b');
  bg.addColorStop(1, '#0b0e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle gothic arcane filigree lines
  ctx.strokeStyle = 'rgba(138, 114, 198, 0.40)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const y = 24 + i * 38;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.36, y + 10);
    ctx.lineTo(size * 0.64, y - 10);
    ctx.lineTo(size, y + 4);
    ctx.stroke();
  }
  // Bioluminescent teal-cyan ritual veins
  ctx.strokeStyle = 'rgba(72, 238, 212, 0.88)';
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 4; i++) {
    const y = 40 + i * 54;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(size * 0.45, y - 8);
    ctx.lineTo(size - 8, y + 8);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Glowing neon magenta-pink plasma bar & translucent holographic fins for EX.O Vandal (AK-47)
function buildExoAkCore(bodyGroup, magGroup) {
  const violetShellMat = new T.MeshStandardMaterial({
    color: 0xb93df5,
    emissive: 0x7b2cbf,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.22
  });
  const holoFinMat = new T.MeshBasicMaterial({
    color: 0xf25ce8,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false
  });
  const coreMat = new T.MeshBasicMaterial({color: 0xffd6fa, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    // Elongated horizontal neon magenta-pink plasma chamber bar along upper-mid receiver
    const housing = new T.Mesh(boxGeo, violetShellMat);
    housing.position.set(side * 0.0222, 0.048, -0.105);
    housing.scale.set(0.0032, 0.0072, 0.22);
    bodyCore.add(housing);

    const plasma = new T.Mesh(boxGeo, coreMat);
    plasma.position.set(side * 0.0235, 0.048, -0.105);
    plasma.scale.set(0.0014, 0.0034, 0.195);
    bodyCore.add(plasma);

    // Secondary glowing accent slit behind main chamber
    const rearSlit = new T.Mesh(boxGeo, coreMat);
    rearSlit.position.set(side * 0.0228, 0.048, 0.045);
    rearSlit.scale.set(0.0014, 0.0028, 0.046);
    bodyCore.add(rearSlit);

    // Translucent holographic magenta blade fin along front barrel/handguard lower edge
    const barrelFin = new T.Mesh(boxGeo, holoFinMat);
    barrelFin.position.set(side * 0.0185, 0.020, -0.355);
    barrelFin.scale.set(0.0016, 0.0095, 0.18);
    bodyCore.add(barrelFin);

    const barrelEdge = new T.Mesh(boxGeo, coreMat);
    barrelEdge.position.set(side * 0.0192, 0.016, -0.355);
    barrelEdge.scale.set(0.0010, 0.0018, 0.165);
    bodyCore.add(barrelEdge);

    // Stepped holographic neon fins wrapping curved banana magazine front & toe
    for (let i = 0; i < 3; i++) {
      const fin = new T.Mesh(boxGeo, holoFinMat);
      fin.position.set(side * 0.0145, -0.056 - i * 0.036, -0.095 - i * 0.016);
      fin.scale.set(0.0018, 0.018, 0.042);
      fin.rotation.x = 0.24;
      magCore.add(fin);
    }

    const toeGlow = new T.Mesh(boxGeo, coreMat);
    toeGlow.position.set(side * 0.0148, -0.148, -0.144);
    toeGlow.scale.set(0.0016, 0.0038, 0.046);
    toeGlow.rotation.x = 0.26;
    magCore.add(toeGlow);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Compact tactical side-rail laser sight module & handguard panel for Recon Phantom
function buildReconM4Core(bodyGroup) {
  const oliveMat = new T.MeshStandardMaterial({
    color: 0x867e56,
    roughness: 0.48,
    metalness: 0.24
  });
  const matteDarkMat = new T.MeshStandardMaterial({
    color: 0x1e2123,
    roughness: 0.56,
    metalness: 0.30
  });
  const lensMat = new T.MeshBasicMaterial({color: 0x5cff8a, toneMapped: false});
  const lensHaloMat = new T.MeshStandardMaterial({
    color: 0x2ad95e,
    emissive: 0x1ca845,
    emissiveIntensity: 0.85,
    roughness: 0.16,
    metalness: 0.18
  });

  const bodyCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const cylGeo = new T.CylinderGeometry(1, 1, 1, 12);

  // Side-mounted Level 2 green laser sight module on the camera-facing left rail
  const mount = new T.Mesh(boxGeo, matteDarkMat);
  mount.position.set(-0.0225, 0.036, -0.255);
  mount.scale.set(0.009, 0.014, 0.064);
  bodyCore.add(mount);

  const housing = new T.Mesh(cylGeo, oliveMat);
  housing.rotation.x = Math.PI / 2;
  housing.position.set(-0.0275, 0.038, -0.262);
  housing.scale.set(0.0072, 0.056, 0.0072);
  bodyCore.add(housing);

  const frontRing = new T.Mesh(cylGeo, matteDarkMat);
  frontRing.rotation.x = Math.PI / 2;
  frontRing.position.set(-0.0275, 0.038, -0.290);
  frontRing.scale.set(0.0080, 0.009, 0.0080);
  bodyCore.add(frontRing);

  const halo = new T.Mesh(cylGeo, lensHaloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(-0.0275, 0.038, -0.295);
  halo.scale.set(0.0046, 0.002, 0.0046);
  bodyCore.add(halo);

  const emitter = new T.Mesh(cylGeo, lensMat);
  emitter.rotation.x = Math.PI / 2;
  emitter.position.set(-0.0275, 0.038, -0.296);
  emitter.scale.set(0.0026, 0.0016, 0.0026);
  bodyCore.add(emitter);

  // Opposite-side low-profile olive-trimmed rail cover for balanced silhouette
  const railCover = new T.Mesh(boxGeo, matteDarkMat);
  railCover.position.set(0.0215, 0.036, -0.245);
  railCover.scale.set(0.0048, 0.013, 0.115);
  bodyCore.add(railCover);

  const railTab = new T.Mesh(boxGeo, oliveMat);
  railTab.position.set(0.0226, 0.036, -0.245);
  railTab.scale.set(0.0032, 0.0052, 0.088);
  bodyCore.add(railTab);

  // Compact top-front laser switch / pressure pad indicator dot
  const switchPad = new T.Mesh(boxGeo, matteDarkMat);
  switchPad.position.set(-0.006, 0.064, -0.215);
  switchPad.scale.set(0.016, 0.0055, 0.032);
  bodyCore.add(switchPad);

  const statusLed = new T.Mesh(boxGeo, lensMat);
  statusLed.position.set(-0.0145, 0.0445, -0.252);
  statusLed.scale.set(0.0018, 0.0022, 0.0045);
  bodyCore.add(statusLed);

  bodyGroup.add(bodyCore);
  return {bodyCore};
}

// Bioluminescent teal-cyan & pale-amethyst ritual crystal accents for Nocturnum M4A1
function buildNocturnumM4Core(bodyGroup, magGroup) {
  const tealMat = new T.MeshStandardMaterial({
    color: 0x36f0d2,
    emissive: 0x16b89e,
    emissiveIntensity: 0.90,
    roughness: 0.14,
    metalness: 0.28
  });
  const tealCoreMat = new T.MeshBasicMaterial({color: 0x9effec, toneMapped: false});
  const plumCoreMat = new T.MeshBasicMaterial({color: 0xc99eff, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const shardGeo = new T.OctahedronGeometry(1, 0);
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(boxGeo, tealMat);
    rail.position.set(side * 0.021, 0.044, -0.14);
    rail.scale.set(0.0024, 0.0040, 0.24);
    bodyCore.add(rail);

    const glow = new T.Mesh(boxGeo, tealCoreMat);
    glow.position.set(side * 0.0218, 0.044, -0.14);
    glow.scale.set(0.0012, 0.0018, 0.21);
    bodyCore.add(glow);

    const shard = new T.Mesh(shardGeo, plumCoreMat);
    shard.position.set(side * 0.022, 0.048, -0.04);
    shard.scale.set(0.005, 0.011, 0.024);
    shard.rotation.set(0.16, 0, side * 0.20);
    bodyCore.add(shard);

    const magGem = new T.Mesh(shardGeo, tealCoreMat);
    magGem.position.set(side * 0.013, -0.082, -0.102);
    magGem.scale.set(0.004, 0.024, 0.012);
    magGem.rotation.set(0.20, 0, side * 0.12);
    magCore.add(magGem);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Glowing volcanic magma vents & molten fissures for Primordium M4A1
function buildPrimordiumM4Core(bodyGroup, magGroup) {
  const lavaMat = new T.MeshStandardMaterial({
    color: 0xff4c18,
    emissive: 0xe62e08,
    emissiveIntensity: 1.05,
    roughness: 0.16,
    metalness: 0.18
  });
  const emberCoreMat = new T.MeshBasicMaterial({color: 0xffd257, toneMapped: false});
  const bronzeMat = new T.MeshStandardMaterial({
    color: 0x7d5e44,
    roughness: 0.36,
    metalness: 0.68
  });

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    // Glowing molten magma channel along handguard/receiver flank
    const vent = new T.Mesh(boxGeo, lavaMat);
    vent.position.set(side * 0.0212, 0.044, -0.155);
    vent.scale.set(0.0026, 0.0046, 0.255);
    bodyCore.add(vent);

    const ember = new T.Mesh(boxGeo, emberCoreMat);
    ember.position.set(side * 0.0222, 0.044, -0.155);
    ember.scale.set(0.0012, 0.0020, 0.220);
    bodyCore.add(ember);

    // Suppressor rear fiery magma slit framed by tarnished bronze crest
    const supBronze = new T.Mesh(boxGeo, bronzeMat);
    supBronze.position.set(side * 0.0175, 0.045, -0.495);
    supBronze.scale.set(0.0032, 0.0075, 0.095);
    bodyCore.add(supBronze);

    const supLava = new T.Mesh(boxGeo, emberCoreMat);
    supLava.position.set(side * 0.0188, 0.045, -0.495);
    supLava.scale.set(0.0014, 0.0028, 0.078);
    bodyCore.add(supLava);

    // Molten orange-amber fissure down the magazine spine
    const magLava = new T.Mesh(boxGeo, lavaMat);
    magLava.position.set(side * 0.0128, -0.082, -0.102);
    magLava.scale.set(0.0022, 0.044, 0.011);
    magLava.rotation.x = 0.20;
    magCore.add(magLava);

    const magEmber = new T.Mesh(boxGeo, emberCoreMat);
    magEmber.position.set(side * 0.0138, -0.082, -0.102);
    magEmber.scale.set(0.0011, 0.036, 0.005);
    magEmber.rotation.x = 0.20;
    magCore.add(magEmber);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Glowing cyan plasma rails & exposed core orb for Ion AWM
function buildIonAwmCore(bodyGroup, magGroup) {
  const shellMat = new T.MeshStandardMaterial({
    color: 0x00d8ff,
    emissive: 0x00a8e8,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.25
  });
  const coreMat = new T.MeshBasicMaterial({color: 0x8cf6ff, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const orbGeo = new T.OctahedronGeometry(1, 1);

  const orb = new T.Mesh(orbGeo, coreMat);
  orb.position.set(0, 0.016, -0.14);
  orb.scale.set(0.015, 0.015, 0.015);
  bodyCore.add(orb);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(boxGeo, shellMat);
    rail.position.set(side * 0.023, 0.016, -0.20);
    rail.scale.set(0.0026, 0.0045, 0.34);
    bodyCore.add(rail);

    const glow = new T.Mesh(boxGeo, coreMat);
    glow.position.set(side * 0.0238, 0.016, -0.20);
    glow.scale.set(0.0014, 0.0022, 0.30);
    bodyCore.add(glow);

    const magBand = new T.Mesh(boxGeo, coreMat);
    magBand.position.set(side * 0.014, -0.078, -0.055);
    magBand.scale.set(0.0018, 0.032, 0.014);
    magBand.rotation.x = 0.18;
    magCore.add(magBand);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Forsaken Gold (弃王遗恨 · 鎏金) ivory-pearl & obsidian-slate armor with royal gold filigree texture
function makeForsakenAwmTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  // Clean ivory-pearl & warm obsidian gradient base
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#f4efe6');
  bg.addColorStop(0.45, '#e8e0d2');
  bg.addColorStop(0.55, '#2b2a2e');
  bg.addColorStop(1, '#1e1d22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Crisp royal gold filigree & geometric trim bands
  ctx.strokeStyle = 'rgba(218, 174, 72, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = 22 + i * 40;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.38, y);
    ctx.lineTo(size * 0.5, y + 10);
    ctx.lineTo(size, y + 10);
    ctx.stroke();
  }
  // Radiant amber-gold energy veins
  ctx.strokeStyle = 'rgba(255, 206, 86, 0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 10; i++) {
    const y0 = 10 + i * 24;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(64, y0 + 10, 160, y0 - 12, size, y0 + 4);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted glowing golden-amber faceted crystal accents for Forsaken Gold AWM
function buildForsakenAwmCrystals(bodyGroup, magGroup) {
  const goldMat = new T.MeshStandardMaterial({
    color: 0xffc43d,
    emissive: 0xd98a12,
    emissiveIntensity: 0.72,
    roughness: 0.14,
    metalness: 0.45
  });
  goldMat.envMapIntensity = 1.65;
  const goldCoreMat = new T.MeshBasicMaterial({color: 0xffe48a, toneMapped: false});

  const bodyCrystals = new T.Group();
  const magCrystals = new T.Group();
  const shardGeo = new T.OctahedronGeometry(1, 0);

  function addShard(parent, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, bright = false) {
    const m = new T.Mesh(shardGeo, bright ? goldCoreMat : goldMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
  }

  // Receiver side golden-amber crystal cores & barrel shroud ridges (kept cleanly below scope sightline)
  for (const side of [-1, 1]) {
    addShard(bodyCrystals, side * 0.025, 0.012, -0.02, 0.007, 0.014, 0.052, 0.10, 0, side * 0.20);
    addShard(bodyCrystals, side * 0.026, 0.016, -0.11, 0.006, 0.011, 0.038, -0.14, 0, side * 0.16, true);
    addShard(bodyCrystals, side * 0.022, 0.018, -0.26, 0.006, 0.011, 0.044, 0.12, 0, side * 0.22);
    addShard(bodyCrystals, side * 0.018, 0.020, -0.42, 0.005, 0.009, 0.036, -0.08, 0, side * 0.15);
  }
  // Golden crystal core embedded in the sniper magazine
  for (const side of [-1, 1]) {
    addShard(magCrystals, side * 0.014, -0.068, -0.055, 0.005, 0.028, 0.016, 0.18, 0, side * 0.12);
    addShard(magCrystals, side * 0.015, -0.098, -0.060, 0.004, 0.018, 0.012, 0.24, 0, side * 0.10, true);
  }

  bodyGroup.add(bodyCrystals);
  magGroup.add(magCrystals);
  return {bodyCrystals, magCrystals};
}

function makeReaverAwmTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#2a2438');
  bg.addColorStop(0.5, '#191624');
  bg.addColorStop(1, '#100e18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Gothic silver-gunmetal edge bevels
  ctx.strokeStyle = 'rgba(168, 158, 194, 0.45)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const y = 24 + i * 40;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.4, y - 6);
    ctx.lineTo(size * 0.55, y + 8);
    ctx.lineTo(size, y + 4);
    ctx.stroke();
  }
  // Soul-violet runic energy veins
  ctx.strokeStyle = 'rgba(176, 82, 255, 0.78)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 10; i++) {
    const y0 = 12 + i * 24;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(72, y0 - 12, 168, y0 + 14, size, y0 - 2);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Imperium (帝国) carved emerald-jade stone, sinuous antique gold dragon trim & crimson cord texture
function makeImperiumAwmTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Rich carved emerald-jade gradient base
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#10543f');
  bg.addColorStop(0.32, '#1f8f6b');
  bg.addColorStop(0.56, '#28b885');
  bg.addColorStop(0.82, '#14664c');
  bg.addColorStop(1, '#0b3a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Translucent marbled jade cloud veining
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.34)';
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 6; i++) {
    const y0 = 18 + i * 42;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(64, y0 - 18, 152, y0 + 20, size, y0 - 6);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.24)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 5; i++) {
    const y0 = 32 + i * 46;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(88, y0 + 16, 176, y0 - 16, size, y0 + 8);
    ctx.stroke();
  }

  // Deep vermilion-crimson braided cord bands
  ctx.fillStyle = 'rgba(185, 28, 28, 0.88)';
  ctx.fillRect(0, 96, size, 12);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
  ctx.lineWidth = 1.4;
  for (let x = -8; x < size + 8; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 8, 108);
    ctx.stroke();
  }

  // Sinuous antique burnished gold dragon-ribbon borders & cloud scrolls
  ctx.strokeStyle = 'rgba(226, 184, 87, 0.92)';
  ctx.lineWidth = 3.6;
  for (const y of [34, 94, 110, 178, 224]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.28, y - 6, size * 0.62, y + 8, size, y - 2);
    ctx.stroke();
  }
  // Subtle bronze-gold shadow bevel under main ribbons
  ctx.strokeStyle = 'rgba(122, 86, 24, 0.72)';
  ctx.lineWidth = 1.8;
  for (const y of [38, 182, 228]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.28, y - 6, size * 0.62, y + 8, size, y - 2);
    ctx.stroke();
  }

  // Stylized dragon-scale diamond lattice accent strip
  ctx.strokeStyle = 'rgba(218, 174, 72, 0.45)';
  ctx.lineWidth = 1.3;
  for (let x = 0; x < size; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 146);
    ctx.lineTo(x + 12, 134);
    ctx.lineTo(x + 24, 146);
    ctx.lineTo(x + 12, 158);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted antique gold dragon rails, vermilion cord rings & luminous emerald-jade crystals for Imperium AWM
function buildImperiumAwmCrystals(bodyGroup, magGroup) {
  const goldMat = new T.MeshStandardMaterial({
    color: 0xdcb24d,
    emissive: 0x5c3f0c,
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.82
  });
  goldMat.envMapIntensity = 1.45;
  const jadeMat = new T.MeshStandardMaterial({
    color: 0x26ba86,
    emissive: 0x0f7554,
    emissiveIntensity: 0.78,
    roughness: 0.14,
    metalness: 0.24
  });
  jadeMat.envMapIntensity = 1.35;
  const jadeCoreMat = new T.MeshBasicMaterial({color: 0x7ef7d4, toneMapped: false});
  const cordMat = new T.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.62,
    metalness: 0.08
  });

  const bodyCrystals = new T.Group();
  const magCrystals = new T.Group();
  const shardGeo = new T.OctahedronGeometry(1, 0);
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const cylGeo = new T.CylinderGeometry(1, 1, 1, 12);

  function addShard(parent, x, y, z, sx, sy, sz, rx, ry, rz, mat) {
    const m = new T.Mesh(shardGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
  }

  for (const side of [-1, 1]) {
    // Sweeping burnished gold dragon-spine rails hugging receiver & forend
    const rail = new T.Mesh(boxGeo, goldMat);
    rail.position.set(side * 0.0235, 0.015, -0.17);
    rail.scale.set(0.0032, 0.0056, 0.36);
    bodyCrystals.add(rail);

    const railGlow = new T.Mesh(boxGeo, jadeCoreMat);
    railGlow.position.set(side * 0.0246, 0.015, -0.17);
    railGlow.scale.set(0.0012, 0.0020, 0.31);
    bodyCrystals.add(railGlow);

    // Carved emerald-jade & glowing dragon spirit crystal crests
    addShard(bodyCrystals, side * 0.025, 0.014, -0.02, 0.007, 0.014, 0.050, 0.12, 0, side * 0.20, goldMat);
    addShard(bodyCrystals, side * 0.0265, 0.016, -0.10, 0.0055, 0.011, 0.036, -0.12, 0, side * 0.16, jadeCoreMat);
    addShard(bodyCrystals, side * 0.022, 0.018, -0.26, 0.006, 0.011, 0.044, 0.12, 0, side * 0.22, jadeMat);
    addShard(bodyCrystals, side * 0.018, 0.020, -0.43, 0.005, 0.009, 0.036, -0.08, 0, side * 0.15, goldMat);

    // Emerald-jade & gold trimmed sniper magazine inlay
    addShard(magCrystals, side * 0.014, -0.068, -0.055, 0.005, 0.028, 0.016, 0.18, 0, side * 0.12, jadeMat);
    addShard(magCrystals, side * 0.015, -0.098, -0.060, 0.004, 0.018, 0.012, 0.24, 0, side * 0.10, jadeCoreMat);
  }

  // Vermilion crimson braided cord collar rings at barrel/forend & mid-receiver
  for (const [z, radius] of [[-0.085, 0.024], [-0.46, 0.015]]) {
    const ring = new T.Mesh(cylGeo, cordMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.017, z);
    ring.scale.set(radius, 0.012, radius);
    bodyCrystals.add(ring);
  }

  bodyGroup.add(bodyCrystals);
  magGroup.add(magCrystals);
  return {bodyCrystals, magCrystals};
}

// Sculpted glowing soul-violet crystal shards for Reaver AWM
function buildReaverAwmCrystals(bodyGroup, magGroup) {
  const violetMat = new T.MeshStandardMaterial({
    color: 0xa64dff,
    emissive: 0x7b1fa2,
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.30
  });
  violetMat.envMapIntensity = 1.55;
  const violetCoreMat = new T.MeshBasicMaterial({color: 0xe2b3ff, toneMapped: false});

  const bodyCrystals = new T.Group();
  const magCrystals = new T.Group();
  const shardGeo = new T.OctahedronGeometry(1, 0);

  function addShard(parent, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, bright = false) {
    const m = new T.Mesh(shardGeo, bright ? violetCoreMat : violetMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
  }

  for (const side of [-1, 1]) {
    addShard(bodyCrystals, side * 0.025, 0.012, -0.02, 0.007, 0.014, 0.052, 0.10, 0, side * 0.20);
    addShard(bodyCrystals, side * 0.026, 0.016, -0.11, 0.006, 0.011, 0.038, -0.14, 0, side * 0.16, true);
    addShard(bodyCrystals, side * 0.022, 0.018, -0.26, 0.006, 0.011, 0.044, 0.12, 0, side * 0.22);
    addShard(bodyCrystals, side * 0.018, 0.020, -0.42, 0.005, 0.009, 0.036, -0.08, 0, side * 0.15);
  }
  for (const side of [-1, 1]) {
    addShard(magCrystals, side * 0.014, -0.068, -0.055, 0.005, 0.028, 0.016, 0.18, 0, side * 0.12);
    addShard(magCrystals, side * 0.015, -0.098, -0.060, 0.004, 0.018, 0.012, 0.24, 0, side * 0.10, true);
  }

  bodyGroup.add(bodyCrystals);
  magGroup.add(magCrystals);
  return {bodyCrystals, magCrystals};
}

function makeIonDeagleTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  // Sleek ceramic pearl-white & dark titanium split
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#f7f9fc');
  bg.addColorStop(0.55, '#e8eef5');
  bg.addColorStop(0.58, '#282d36');
  bg.addColorStop(1, '#1b1f26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Clean futuristic panel seams
  ctx.strokeStyle = 'rgba(130, 148, 172, 0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const y = 26 + i * 38;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.42, y);
    ctx.lineTo(size * 0.52, y + 8);
    ctx.lineTo(size, y + 8);
    ctx.stroke();
  }
  // Crisp cyan-blue plasma conduit lines
  ctx.strokeStyle = 'rgba(0, 224, 255, 0.85)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const y = 44 + i * 52;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(size - 12, y);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Glowing cyan plasma core & slide energy vents for Ion Deagle
function buildIonDeagleCore(bodyGroup, actionGroup) {
  const shellMat = new T.MeshStandardMaterial({
    color: 0x00d8ff,
    emissive: 0x00a8e8,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.25
  });
  const coreMat = new T.MeshBasicMaterial({color: 0x8cf6ff, toneMapped: false});

  const bodyCore = new T.Group();
  const slideCore = new T.Group();
  const stripGeo = new T.BoxGeometry(1, 1, 1);
  const orbGeo = new T.OctahedronGeometry(1, 1);

  // Exposed glowing Ion energy core orb inside the frame cutout
  const orb = new T.Mesh(orbGeo, coreMat);
  orb.position.set(0, 0.030, -0.055);
  orb.scale.set(0.013, 0.013, 0.013);
  bodyCore.add(orb);

  // Sleek cyan plasma side rails on the slide
  for (const side of [-1, 1]) {
    const rail = new T.Mesh(stripGeo, shellMat);
    rail.position.set(side * 0.017, 0.050, -0.075);
    rail.scale.set(0.0028, 0.0045, 0.145);
    slideCore.add(rail);

    const glow = new T.Mesh(stripGeo, coreMat);
    glow.position.set(side * 0.0175, 0.050, -0.075);
    glow.scale.set(0.0014, 0.0022, 0.125);
    slideCore.add(glow);
  }

  bodyGroup.add(bodyCore);
  actionGroup.add(slideCore);
  return {bodyCore, slideCore};
}

// Singularity (奇点) void-obsidian geometric armor + magenta-violet plasma seams texture
function makeSingularityDeagleTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#221b30');
  bg.addColorStop(0.5, '#13101c');
  bg.addColorStop(1, '#09070f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Angular void-plate facet seams
  ctx.strokeStyle = 'rgba(138, 114, 178, 0.42)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const y = 24 + i * 38;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.38, y + 10);
    ctx.lineTo(size * 0.56, y - 6);
    ctx.lineTo(size, y + 6);
    ctx.stroke();
  }
  // Sharp magenta-violet singularity plasma fissures
  ctx.strokeStyle = 'rgba(242, 72, 255, 0.85)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 4; i++) {
    const y = 42 + i * 52;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(size * 0.5, y - 8);
    ctx.lineTo(size - 10, y + 4);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Suspended dark-matter singularity orb & magenta-violet slide vents for Singularity Deagle
function buildSingularityDeagleCore(bodyGroup, actionGroup) {
  const voidMat = new T.MeshStandardMaterial({
    color: 0xc83dff,
    emissive: 0x9414e8,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.35
  });
  const coreMat = new T.MeshBasicMaterial({color: 0xffa6ff, toneMapped: false});

  const bodyCore = new T.Group();
  const slideCore = new T.Group();
  const stripGeo = new T.BoxGeometry(1, 1, 1);
  const orbGeo = new T.OctahedronGeometry(1, 0);

  const orb = new T.Mesh(orbGeo, coreMat);
  orb.position.set(0, 0.030, -0.055);
  orb.scale.set(0.012, 0.012, 0.012);
  bodyCore.add(orb);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(stripGeo, voidMat);
    rail.position.set(side * 0.017, 0.050, -0.075);
    rail.scale.set(0.0028, 0.0042, 0.145);
    slideCore.add(rail);

    const glow = new T.Mesh(stripGeo, coreMat);
    glow.position.set(side * 0.0175, 0.050, -0.075);
    glow.scale.set(0.0014, 0.0020, 0.120);
    slideCore.add(glow);
  }

  bodyGroup.add(bodyCore);
  actionGroup.add(slideCore);
  return {bodyCore, slideCore};
}

// Overdrive (异星霸主) crimson-carbon racing armor + electric cyan synth seams texture
function makeOverdriveMp5Texture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#c81c2e');
  bg.addColorStop(0.42, '#75101e');
  bg.addColorStop(0.76, '#1c1d24');
  bg.addColorStop(1, '#101218');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Diagonal cyber-bike carbon fairing stripes
  ctx.strokeStyle = 'rgba(255, 196, 64, 0.45)';
  ctx.lineWidth = 2.0;
  for (let i = -2; i < 6; i++) {
    const x = i * 54;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 96, size);
    ctx.stroke();
  }
  // Electric cyan overdrive energy lines
  ctx.strokeStyle = 'rgba(42, 232, 255, 0.90)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const y = 36 + i * 56;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.42, y - 12);
    ctx.lineTo(size * 0.62, y + 8);
    ctx.lineTo(size, y - 4);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Sleek electric cyan side rails & amber core accent for Overdrive MP5
function buildOverdriveMp5Core(bodyGroup, magGroup) {
  const railMat = new T.MeshStandardMaterial({
    color: 0x1ae8ff,
    emissive: 0x00b8e6,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.30
  });
  const coreMat = new T.MeshBasicMaterial({color: 0xa6f8ff, toneMapped: false});
  const amberMat = new T.MeshBasicMaterial({color: 0xffb830, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(boxGeo, railMat);
    rail.position.set(side * 0.021, 0.038, -0.09);
    rail.scale.set(0.0026, 0.0044, 0.175);
    bodyCore.add(rail);

    const glow = new T.Mesh(boxGeo, coreMat);
    glow.position.set(side * 0.0218, 0.038, -0.09);
    glow.scale.set(0.0014, 0.0020, 0.150);
    bodyCore.add(glow);

    const magBand = new T.Mesh(boxGeo, amberMat);
    magBand.position.set(side * 0.012, -0.075, -0.055);
    magBand.scale.set(0.0018, 0.024, 0.014);
    magBand.rotation.x = 0.18;
    magCore.add(magBand);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

function makeBubblegumMp5Texture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#ff3da5');
  bg.addColorStop(0.40, '#c81d77');
  bg.addColorStop(0.75, '#251a38');
  bg.addColorStop(1, '#141122');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Electric cyan & neon yellow hazard chevrons
  ctx.strokeStyle = 'rgba(46, 245, 255, 0.85)';
  ctx.lineWidth = 2.6;
  for (let i = -2; i < 6; i++) {
    const x = i * 52;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 88, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 232, 64, 0.78)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const y = 32 + i * 58;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.45, y + 10);
    ctx.lineTo(size * 0.70, y - 10);
    ctx.lineTo(size, y + 4);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Neon bubblegum-pink & cyan accent rails for Bubblegum Deathwish MP5
function buildBubblegumMp5Core(bodyGroup, magGroup) {
  const pinkMat = new T.MeshStandardMaterial({
    color: 0xff47b8,
    emissive: 0xe61c92,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.22
  });
  const cyanMat = new T.MeshBasicMaterial({color: 0x64f8ff, toneMapped: false});
  const pinkCoreMat = new T.MeshBasicMaterial({color: 0xffa8e2, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    const rail = new T.Mesh(boxGeo, pinkMat);
    rail.position.set(side * 0.021, 0.038, -0.09);
    rail.scale.set(0.0026, 0.0044, 0.175);
    bodyCore.add(rail);

    const glow = new T.Mesh(boxGeo, cyanMat);
    glow.position.set(side * 0.0218, 0.038, -0.09);
    glow.scale.set(0.0014, 0.0020, 0.150);
    bodyCore.add(glow);

    const magBand = new T.Mesh(boxGeo, pinkCoreMat);
    magBand.position.set(side * 0.012, -0.075, -0.055);
    magBand.scale.set(0.0018, 0.024, 0.014);
    magBand.rotation.x = 0.18;
    magCore.add(magBand);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

// Sentinels of Light (光之哨兵) ivory Sentinel stone, obsidian frame, antique gold filigree & icy relic veins
function makeSolMp5Texture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Split pearl-ivory Sentinel marble plating & matte obsidian inner frame
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#f4f0e8');
  bg.addColorStop(0.40, '#e6e0d4');
  bg.addColorStop(0.46, '#23252f');
  bg.addColorStop(0.84, '#171922');
  bg.addColorStop(1, '#101218');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Crisp silver-white beveled armor seams
  ctx.strokeStyle = 'rgba(240, 244, 250, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const y = 26 + i * 60;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.44, y);
    ctx.lineTo(size * 0.56, y + 12);
    ctx.lineTo(size, y + 12);
    ctx.stroke();
  }

  // Brushed antique gold geometric Sentinel filigree framing
  ctx.strokeStyle = 'rgba(226, 182, 82, 0.92)';
  ctx.lineWidth = 3.0;
  for (let i = 0; i < 5; i++) {
    const y = 18 + i * 50;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.36, y);
    ctx.lineTo(size * 0.48, y + 10);
    ctx.lineTo(size, y + 10);
    ctx.stroke();
  }

  // Radiant pale icy-cyan relic-stone energy cracks & warm amber-gold inner accents
  ctx.strokeStyle = 'rgba(156, 240, 255, 0.85)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 3; i++) {
    const y = 44 + i * 76;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.30, y - 8);
    ctx.lineTo(size * 0.58, y + 8);
    ctx.lineTo(size, y - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 204, 84, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(size, 128);
  ctx.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Floating fractured icy-white Sentinel relic shards, brushed gold side cage & amber core for Sentinels of Light MP5
function buildSolMp5Core(bodyGroup, magGroup) {
  const goldMat = new T.MeshStandardMaterial({
    color: 0xe6b84c,
    emissive: 0x7a5610,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.78
  });
  goldMat.envMapIntensity = 1.55;

  const relicStoneMat = new T.MeshStandardMaterial({
    color: 0xecf8ff,
    emissive: 0x7ee6ff,
    emissiveIntensity: 0.78,
    roughness: 0.14,
    metalness: 0.18
  });
  relicStoneMat.envMapIntensity = 1.6;

  const iceCoreMat = new T.MeshBasicMaterial({color: 0xd8f8ff, toneMapped: false});
  const amberCoreMat = new T.MeshBasicMaterial({color: 0xffd266, toneMapped: false});

  const bodyCore = new T.Group();
  const magCore = new T.Group();
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const shardGeo = new T.OctahedronGeometry(1, 0);

  for (const side of [-1, 1]) {
    // Brushed antique-gold filigree framing rail & warm amber-gold inner energy slit along receiver/handguard
    const goldRail = new T.Mesh(boxGeo, goldMat);
    goldRail.position.set(side * 0.0205, 0.038, -0.095);
    goldRail.scale.set(0.0026, 0.0056, 0.185);
    bodyCore.add(goldRail);

    const amberVein = new T.Mesh(boxGeo, amberCoreMat);
    amberVein.position.set(side * 0.0216, 0.038, -0.095);
    amberVein.scale.set(0.0013, 0.0022, 0.145);
    bodyCore.add(amberVein);

    // Fractured floating pale-icy-cyan Sentinel relic stone shards flanking the front barrel/suppressor
    const frontShard1 = new T.Mesh(shardGeo, relicStoneMat);
    frontShard1.position.set(side * 0.0175, 0.036, -0.225);
    frontShard1.scale.set(0.0055, 0.0095, 0.034);
    frontShard1.rotation.set(0.14, 0, side * 0.24);
    bodyCore.add(frontShard1);

    const frontShard2 = new T.Mesh(shardGeo, iceCoreMat);
    frontShard2.position.set(side * 0.0162, 0.033, -0.278);
    frontShard2.scale.set(0.0044, 0.0072, 0.026);
    frontShard2.rotation.set(-0.18, 0, side * 0.18);
    bodyCore.add(frontShard2);

    const underIce = new T.Mesh(boxGeo, iceCoreMat);
    underIce.position.set(side * 0.011, 0.022, -0.252);
    underIce.scale.set(0.0018, 0.0024, 0.095);
    bodyCore.add(underIce);

    // Stepped antique-gold filigree strip + pale relic shard along the curved magazine
    const magGold = new T.Mesh(boxGeo, goldMat);
    magGold.position.set(side * 0.012, -0.072, -0.055);
    magGold.scale.set(0.0022, 0.032, 0.016);
    magGold.rotation.x = 0.18;
    magCore.add(magGold);

    const magCrystal = new T.Mesh(shardGeo, iceCoreMat);
    magCrystal.position.set(side * 0.013, -0.092, -0.059);
    magCrystal.scale.set(0.0032, 0.011, 0.006);
    magCrystal.rotation.set(0.22, 0, side * 0.12);
    magCore.add(magCrystal);
  }

  bodyGroup.add(bodyCore);
  magGroup.add(magCore);
  return {bodyCore, magCore};
}

function makeMountMatrix(spec) {
  const m = new T.Matrix4().makeTranslation(...spec.offset);
  m.multiply(new T.Matrix4().makeScale(spec.scale, spec.scale, spec.scale));
  if (spec.rot === 'y180') m.multiply(new T.Matrix4().makeRotationY(Math.PI));
  else if (spec.rot === 'x-90') m.multiply(new T.Matrix4().makeRotationX(-Math.PI / 2));
  return m;
}

function classifyJoint(jointName) {
  const n = (jointName || '').toLowerCase();
  if (n.includes('clip') || n.includes('mag')) return 'mag';
  if (n.includes('bolt_action')) return 'boltHandle';
  if (n.includes('bolt') || n.includes('slide')) return 'action';
  if (n.includes('hammer')) return 'hammer';
  if (n.includes('trigger')) return 'trigger';
  return 'body';
}

async function loadGunGlb(id, spec) {
  const url = GUN_URLS[id];
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gun GLB fetch failed: ${id}`);
  const buffer = await response.arrayBuffer();
  const header = new DataView(buffer);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2) {
    throw new Error(`Invalid GLB header: ${id}`);
  }
  const jsonLength = header.getUint32(12, true);
  const bin = 28 + jsonLength;
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));

  function readTyped(index) {
    const a = gltf.accessors[index];
    const view = gltf.bufferViews[a.bufferView];
    const byteOff = bin + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const numComp = ({SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4})[a.type] || 1;
    const count = a.count * numComp;
    let Ctor = Float32Array;
    if (a.componentType === 5121) Ctor = Uint8Array;
    else if (a.componentType === 5123) Ctor = Uint16Array;
    else if (a.componentType === 5125) Ctor = Uint32Array;
    return {array: new Ctor(buffer, byteOff, count), numComp, count: a.count};
  }

  // Only decode baseColor images (we intentionally skip noisy photorealistic normal/roughness maps!)
  const usedBaseSources = new Set();
  for (const m of gltf.materials || []) {
    const bIdx = m.pbrMetallicRoughness?.baseColorTexture?.index;
    if (bIdx !== undefined) {
      const srcIdx = gltf.textures?.[bIdx]?.source;
      if (srcIdx !== undefined) usedBaseSources.add(srcIdx);
    }
  }

  const textures = new Map();
  const loader = new T.TextureLoader();
  for (const srcIdx of usedBaseSources) {
    const img = gltf.images?.[srcIdx];
    if (!img) continue;
    const view = gltf.bufferViews[img.bufferView];
    const bytes = new Uint8Array(buffer, bin + (view.byteOffset ?? 0), view.byteLength);
    const blobUrl = URL.createObjectURL(new Blob([bytes], {type: img.mimeType || 'image/png'}));
    try {
      const rawTex = await loader.loadAsync(blobUrl);
      textures.set(srcIdx, stylizeAlbedo(rawTex, spec.style));
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  const materials = (gltf.materials || [{}]).map(m => {
    const bIdx = m.pbrMetallicRoughness?.baseColorTexture?.index;
    const srcIdx = bIdx !== undefined ? gltf.textures?.[bIdx]?.source : undefined;
    const map = srcIdx !== undefined ? textures.get(srcIdx) || null : null;
    const mat = new T.MeshStandardMaterial({
      map,
      roughness: spec.style.roughness,
      metalness: spec.style.metalness,
      side: T.FrontSide
    });
    mat.envMapIntensity = spec.style.env;
    return mat;
  });

  const mountMat = makeMountMatrix(spec);
  const buckets = {
    body: [], mag: [], action: [], boltHandle: [], hammer: [], trigger: []
  };

  const skin = gltf.skins?.[0];
  const nodes = gltf.nodes || [];

  for (let mi = 0; mi < (gltf.meshes || []).length; mi++) {
    const meshDef = gltf.meshes[mi];
    for (const prim of meshDef.primitives) {
      const pos = readTyped(prim.attributes.POSITION);
      const nrm = prim.attributes.NORMAL !== undefined ? readTyped(prim.attributes.NORMAL) : null;
      const uv = prim.attributes.TEXCOORD_0 !== undefined ? readTyped(prim.attributes.TEXCOORD_0) : null;
      const idx = prim.indices !== undefined ? readTyped(prim.indices) : null;
      const jnt = prim.attributes.JOINTS_0 !== undefined ? readTyped(prim.attributes.JOINTS_0) : null;
      const mat = materials[prim.material ?? 0] || materials[0];

      const useSkinSplit = !!(skin && jnt && idx);
      const useMp5MagSplit = id === 'mp5' && meshDef.name.toLowerCase().includes('mag') && !!idx;

      if (useSkinSplit || useMp5MagSplit) {
        const partIndices = {};
        const triCount = idx.array.length / 3;
        for (let t = 0; t < triCount; t++) {
          const i0 = idx.array[t * 3];
          const i1 = idx.array[t * 3 + 1];
          const i2 = idx.array[t * 3 + 2];
          let bucketName = 'body';
          if (useSkinSplit) {
            const j0 = jnt.array[i0 * 4];
            const j1 = jnt.array[i1 * 4];
            const j2 = jnt.array[i2 * 4];
            const domJoint = (j0 === j1 || j0 === j2) ? j0 : j1;
            const nodeIdx = skin.joints[domJoint];
            bucketName = classifyJoint(nodes[nodeIdx]?.name);
          } else {
            const cy = (pos.array[i0 * 3 + 1] + pos.array[i1 * 3 + 1] + pos.array[i2 * 3 + 1]) / 3;
            const cz = (pos.array[i0 * 3 + 2] + pos.array[i1 * 3 + 2] + pos.array[i2 * 3 + 2]) / 3;
            if (cz < -0.008 && cy < 0.195) bucketName = 'mag';
          }
          if (!partIndices[bucketName]) partIndices[bucketName] = [];
          partIndices[bucketName].push(i0, i1, i2);
        }

        for (const [bucketName, subIdx] of Object.entries(partIndices)) {
          const remap = new Map();
          const outPos = [], outNrm = [], outUv = [], outIdx = [];
          for (let k = 0; k < subIdx.length; k++) {
            const orig = subIdx[k];
            let nv = remap.get(orig);
            if (nv === undefined) {
              nv = outPos.length / 3;
              remap.set(orig, nv);
              outPos.push(pos.array[orig * 3], pos.array[orig * 3 + 1], pos.array[orig * 3 + 2]);
              if (nrm) outNrm.push(nrm.array[orig * 3], nrm.array[orig * 3 + 1], nrm.array[orig * 3 + 2]);
              if (uv) outUv.push(uv.array[orig * 2], uv.array[orig * 2 + 1]);
            }
            outIdx.push(nv);
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.Float32BufferAttribute(outPos, 3));
          if (nrm) geo.setAttribute('normal', new T.Float32BufferAttribute(outNrm, 3));
          if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(outUv, 2));
          geo.setIndex(outIdx);
          geo.applyMatrix4(mountMat);
          if (!nrm) geo.computeVertexNormals();
          buckets[bucketName].push(new T.Mesh(geo, mat));
        }
      } else {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos.array), 3));
        if (nrm) geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(nrm.array), 3));
        if (uv) geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv.array), 2));
        if (idx) {
          const IdxCtor = idx.array instanceof Uint32Array ? Uint32Array : Uint16Array;
          geo.setIndex(new T.BufferAttribute(new IdxCtor(idx.array), 1));
        }
        geo.applyMatrix4(mountMat);
        if (!nrm) geo.computeVertexNormals();
        buckets.body.push(new T.Mesh(geo, mat));
      }
    }
  }

  return buckets;
}

// Seamless 5-finger tactical gloves & forearms matching the knife viewmodels.
function buildTacticalArm(parent, parts, cfg, isLeft, grip = null) {
  const {tube, pad, box, cloth, clothFold, glove, knuckle, sleeveBand, rubber, alloy} = parts;
  const side = isLeft ? -1 : 1;
  const s = new T.Vector3(...cfg.shoulder);
  const p = new T.Vector3(...cfg.palm);
  const toShoulder = s.clone().sub(p).normalize();
  const wrist = p.clone().addScaledVector(toShoulder, 0.044);
  const cuffEnd = p.clone().addScaledVector(toShoulder, 0.014);
  const at = t => s.clone().lerp(wrist, t).toArray();

  tube(parent, cloth, cfg.shoulder, wrist.toArray(), 0.082, 0.040, 14);
  for (const t of [0.36, 0.62, 0.78]) {
    tube(parent, clothFold, at(t - 0.024), at(t + 0.016), 0.084 - 0.042 * t, 0.082 - 0.042 * t, 14);
  }
  tube(parent, sleeveBand, at(0.82), at(0.89), 0.048, 0.045, 14);
  tube(parent, rubber, at(0.90), cuffEnd.toArray(), 0.044, 0.036, 12);
  const bridge = p.clone().lerp(wrist, 0.45);
  pad(parent, glove, bridge.x, bridge.y, bridge.z, 0.035, 0.031, 0.036);
  if (isLeft) {
    const strapPos = at(0.94);
    box(parent, alloy, strapPos[0] - 0.010, strapPos[1] + 0.033, strapPos[2], 0.020, 0.008, 0.024);
  }

  const handGroup = new T.Group();
  handGroup.position.copy(p);
  handGroup.rotation.set(...cfg.gripRot);
  parent.add(handGroup);

  pad(handGroup, glove, 0, 0, 0, 0.034, 0.028, 0.044);
  pad(handGroup, knuckle, side * -0.005, 0.018, -0.013, 0.029, 0.012, 0.019);
  for (let i = 0; i < 4; i++) {
    const xOff = side * (-0.016 + i * 0.010);
    pad(handGroup, alloy, xOff, 0.024, -0.022, 0.005, 0.004, 0.0055);
  }

  for (let i = 0; i < 4; i++) {
    const f = new T.Group();
    if (isLeft) {
      const zOff = -0.026 + i * 0.015;
      f.position.set(0.012, -0.002 + (i === 0 ? 0.004 : 0), zOff);
      tube(f, glove, [0, 0, 0], [0.020, 0.020, -0.002], 0.0082, 0.0072, 8);
      pad(f, knuckle, 0.019, 0.019, -0.002, 0.0076, 0.0072, 0.0076);
      tube(f, glove, [0.020, 0.020, -0.002], [0.012, 0.040, -0.003], 0.0068, 0.0058, 8);
      pad(f, glove, 0.012, 0.040, -0.003, 0.0058, 0.0056, 0.0060);
    } else {
      const yOff = 0.016 - i * 0.014;
      const zOff = -0.020 + i * 0.006;
      f.position.set(-0.012, yOff, zOff);
      if (i === 0) {
        tube(f, glove, [0, 0, 0], [-0.009, 0.004, -0.030], 0.0078, 0.0068, 8);
        pad(f, knuckle, -0.009, 0.004, -0.030, 0.0072, 0.0068, 0.0072);
        tube(f, glove, [-0.009, 0.004, -0.030], [-0.018, -0.001, -0.046], 0.0066, 0.0055, 8);
      } else {
        tube(f, glove, [0, 0, 0], [-0.022, -0.004, -0.012], 0.0078, 0.0068, 8);
        pad(f, knuckle, -0.022, -0.004, -0.012, 0.0072, 0.0068, 0.0072);
        if (grip) {
          const tip = new T.Group();
          tip.position.set(-.022, -.004, -.012);
          tube(tip, glove, [0,0,0], [-.004,-.005,.020], .0066, .0055, 8);
          pad(tip, glove, -.004,-.005,.020, .0056,.0056,.0056);
          f.add(tip);
          grip.fingers.push({base:f, tip});
        } else {
          tube(f, glove, [-0.022, -0.004, -0.012], [-0.026, -0.009, 0.008], 0.0066, 0.0055, 8);
        }
      }
    }
    handGroup.add(f);
  }

  const thumb = new T.Group();
  if (isLeft) {
    thumb.position.set(-0.018, 0.010, -0.010);
    tube(thumb, glove, [0, 0, 0], [-0.004, 0.022, -0.022], 0.0090, 0.0078, 8);
    tube(thumb, knuckle, [-0.004, 0.022, -0.022], [0.009, 0.030, -0.038], 0.0078, 0.0065, 8);
  } else {
    thumb.position.set(-0.016, 0.014, 0.012);
    tube(thumb, glove, [0, 0, 0], [-0.020, 0.010, -0.016], 0.0090, 0.0078, 8);
    const tip = grip ? [-.032,.012,-.031] : [-.026,.005,-.032];
    tube(thumb, knuckle, [-.020,.010,-.016], tip, .0078, .0065, 8);
    if (grip) pad(thumb, glove, ...tip, .0067, .0066, .0072);
  }
  if (grip) {
    grip.thumb = thumb;
    pad(thumb, glove, -.020, .010, -.016, .0079, .0079, .008);
    // Back-of-hand reinforcement exposed by the overhand roll.
    pad(handGroup, glove, .021, 0, -.003, .016, .031, .040);
    pad(handGroup, knuckle, .033, 0, -.012, .005, .024, .019);
    for (let i=-1; i<=1; i++) {
      tube(handGroup, rubber, [.036, i*.011, -.023], [.037, i*.012, -.003], .0023, .0016, 7);
    }
  }
  handGroup.add(thumb);
  return handGroup;
}

export function buildGlbGuns(parts, priority = []) {
  const guns = {};
  const readyByWeapon = {};
  const starters = {};
  const deferredIds = [];
  let akFinish = 'gaia';
  let m4Finish = M4_CHAMPIONS_FINISH;
  let awmFinish = 'reaver';
  let mp5Finish = 'overdrive';
  let deagleFinish = 'singularity';
  let akDefaultMat = null, akGaiaMat = null, akRgxMat = null, akMeshes = [], akCrystals = null, akRgxCore = null, akExoCore = null;
  let m4NocturnumMat = null, m4Meshes = [], m4NocturnumCore = null, m4ReconCore = null, m4PrimordiumCore = null;
  let awmDefaultMat = null, awmForsakenMat = null, awmReaverMat = null, awmIonMat = null, awmImperiumMat = null, awmMeshes = [], awmCrystals = null, awmReaverCrystals = null, awmIonCore = null, awmImperiumCrystals = null;
  let mp5DefaultMat = null, mp5OverdriveMat = null, mp5BubblegumMat = null, mp5SolMat = null, mp5Meshes = [], mp5OverdriveCore = null, mp5BubblegumCore = null, mp5SolCore = null;
  let deagleDefaultMat = null, deagleIonMat = null, deagleSingularityMat = null, deagleMeshes = [], deagleCore = null, deagleSingularityCore = null;
  let applyPrism, applyExo, applyChampions2021, applyGhost, applyChampions, applyRecon, applyPrimordium;

  function applyM4Finish() {
    const isNocturnum = m4Finish === 'nocturnum';
    const isRecon = m4Finish === M4_RECON_FINISH;
    const isPrimordium = m4Finish === M4_PRIMORDIUM_FINISH;
    if (m4NocturnumCore) {
      m4NocturnumCore.bodyCore.visible = isNocturnum;
      m4NocturnumCore.magCore.visible = isNocturnum;
    }
    if (m4ReconCore) {
      m4ReconCore.bodyCore.visible = isRecon;
    }
    if (m4PrimordiumCore) {
      m4PrimordiumCore.bodyCore.visible = isPrimordium;
      m4PrimordiumCore.magCore.visible = isPrimordium;
    }
    if (isNocturnum && m4NocturnumMat) {
      for (const m of m4Meshes) m.material = m4NocturnumMat;
      return;
    }
    if (isPrimordium) {
      applyPrimordium?.(m4Finish);
      return;
    }
    if (isRecon) {
      applyRecon?.(m4Finish);
      return;
    }
    if (m4Finish === M4_CHAMPIONS_FINISH) {
      applyChampions?.(m4Finish);
      return;
    }
    applyGhost?.(m4Finish);
  }

  function applyAkFinish() {
    const isGaia = akFinish === 'gaia';
    const isRgx = akFinish === 'rgx';
    const isExo = akFinish === AK_EXO_FINISH;
    if (akCrystals) {
      akCrystals.bodyCrystals.visible = isGaia;
      akCrystals.magCrystals.visible = isGaia;
    }
    if (akRgxCore) {
      akRgxCore.bodyCore.visible = isRgx;
      akRgxCore.magCore.visible = isRgx;
    }
    if (akExoCore) {
      akExoCore.bodyCore.visible = isExo;
      akExoCore.magCore.visible = isExo;
    }
    if (akFinish === AK_PRISM_FINISH) {
      applyPrism?.(akFinish);
      return;
    }
    if (isExo) {
      applyExo?.(akFinish);
      return;
    }
    if (akFinish === AK_CHAMPIONS_2021_FINISH) {
      applyChampions2021?.(akFinish);
      return;
    }
    const mat = isRgx ? akRgxMat : isGaia ? akGaiaMat : akDefaultMat;
    if (mat) {
      for (const m of akMeshes) m.material = mat;
    }
  }

  function applyAwmFinish() {
    const isForsaken = awmFinish === 'forsaken';
    const isReaver = awmFinish === 'reaver';
    const isIon = awmFinish === 'ion';
    const isImperium = awmFinish === 'imperium';
    if (awmCrystals) {
      awmCrystals.bodyCrystals.visible = isForsaken;
      awmCrystals.magCrystals.visible = isForsaken;
    }
    if (awmReaverCrystals) {
      awmReaverCrystals.bodyCrystals.visible = isReaver;
      awmReaverCrystals.magCrystals.visible = isReaver;
    }
    if (awmIonCore) {
      awmIonCore.bodyCore.visible = isIon;
      awmIonCore.magCore.visible = isIon;
    }
    if (awmImperiumCrystals) {
      awmImperiumCrystals.bodyCrystals.visible = isImperium;
      awmImperiumCrystals.magCrystals.visible = isImperium;
    }
    const mat = isImperium ? awmImperiumMat : isIon ? awmIonMat : isReaver ? awmReaverMat : isForsaken ? awmForsakenMat : awmDefaultMat;
    if (mat) {
      for (const m of awmMeshes) m.material = mat;
    }
  }

  function applyDeagleFinish() {
    const isIon = deagleFinish === 'ion';
    const isSingularity = deagleFinish === 'singularity';
    if (deagleCore) {
      deagleCore.bodyCore.visible = isIon;
      deagleCore.slideCore.visible = isIon;
    }
    if (deagleSingularityCore) {
      deagleSingularityCore.bodyCore.visible = isSingularity;
      deagleSingularityCore.slideCore.visible = isSingularity;
    }
    const mat = isSingularity ? deagleSingularityMat : isIon ? deagleIonMat : deagleDefaultMat;
    if (mat) {
      for (const m of deagleMeshes) m.material = mat;
    }
  }

  function applyMp5Finish() {
    const isOverdrive = mp5Finish === 'overdrive';
    const isBubblegum = mp5Finish === 'bubblegum';
    const isSol = mp5Finish === 'sol';
    if (mp5OverdriveCore) {
      mp5OverdriveCore.bodyCore.visible = isOverdrive;
      mp5OverdriveCore.magCore.visible = isOverdrive;
    }
    if (mp5BubblegumCore) {
      mp5BubblegumCore.bodyCore.visible = isBubblegum;
      mp5BubblegumCore.magCore.visible = isBubblegum;
    }
    if (mp5SolCore) {
      mp5SolCore.bodyCore.visible = isSol;
      mp5SolCore.magCore.visible = isSol;
    }
    const mat = isSol ? mp5SolMat : isOverdrive ? mp5OverdriveMat : isBubblegum ? mp5BubblegumMat : mp5DefaultMat;
    if (mat) {
      for (const m of mp5Meshes) m.material = mat;
    }
  }

  for (const [id, spec] of Object.entries(GUN_SPECS)) {
    const root = new T.Group();
    root.name = id;
    const gunSpinPivot = new T.Group();
    const gunCarrier = new T.Group();
    gunSpinPivot.add(gunCarrier);
    const body = new T.Group();
    const mag = new T.Group();
    const action = new T.Group();
    const boltHandlePivot = new T.Group();
    const boltHandle = new T.Group();
    boltHandlePivot.add(boltHandle);
    const hammerPivot = new T.Group();
    const hammer = new T.Group();
    hammerPivot.add(hammer);
    const trigger = new T.Group();
    const rightArm = new T.Group();
    const hand = new T.Group();

    if (spec.spinPivot) {
      gunSpinPivot.position.set(...spec.spinPivot);
      gunCarrier.position.set(-spec.spinPivot[0], -spec.spinPivot[1], -spec.spinPivot[2]);
    }
    if (spec.boltPivot) {
      boltHandlePivot.position.set(...spec.boltPivot);
      boltHandle.position.set(-spec.boltPivot[0], -spec.boltPivot[1], -spec.boltPivot[2]);
    }
    if (spec.hammerPivot) {
      hammerPivot.position.set(...spec.hammerPivot);
      hammer.position.set(-spec.hammerPivot[0], -spec.hammerPivot[1], -spec.hammerPivot[2]);
    }

    gunCarrier.add(body, mag, action, boltHandlePivot, hammerPivot, trigger);
    root.add(gunSpinPivot, rightArm, hand);

    const grip = id === 'deagle' ? {fingers: [], thumb: null} : null;
    buildTacticalArm(rightArm, parts, spec.rightHand, false, grip);
    buildTacticalArm(hand, parts, spec.leftHand, true);
    parts.bake(rightArm);
    parts.bake(hand);

    if (id === 'ak47') {
      akCrystals = buildGaiaAkCrystals(body, mag);
      akRgxCore = buildRgxAkCore(body, mag);
      akExoCore = buildExoAkCore(body, mag);
    }
    if (id === 'm4a1') {
      m4NocturnumCore = buildNocturnumM4Core(body, mag);
      m4ReconCore = buildReconM4Core(body);
      m4PrimordiumCore = buildPrimordiumM4Core(body, mag);
    }
    if (id === 'awm') {
      awmCrystals = buildForsakenAwmCrystals(body, mag);
      awmReaverCrystals = buildReaverAwmCrystals(body, mag);
      awmIonCore = buildIonAwmCore(body, mag);
      awmImperiumCrystals = buildImperiumAwmCrystals(body, mag);
    }
    if (id === 'deagle') {
      deagleCore = buildIonDeagleCore(body, action);
      deagleSingularityCore = buildSingularityDeagleCore(body, action);
    }
    if (id === 'mp5') {
      mp5OverdriveCore = buildOverdriveMp5Core(body, mag);
      mp5BubblegumCore = buildBubblegumMp5Core(body, mag);
      mp5SolCore = buildSolMp5Core(body, mag);
    }

    const placeholderGeo = new T.BoxGeometry(0.045, 0.068, id === 'deagle' ? 0.22 : 0.56);
    const placeholderMat = new T.MeshStandardMaterial({color: 0x353d42, roughness: 0.55, metalness: 0.45});
    const placeholder = new T.Mesh(placeholderGeo, placeholderMat);
    placeholder.position.set(0, 0.02, id === 'deagle' ? -0.05 : -0.18);
    body.add(placeholder);

    const entry = {
      id, root, body, mag, action,
      spinPivot: gunSpinPivot, grip,
      boltHandle: boltHandlePivot,
      hammer: hammerPivot,
      trigger,
      rightArm,
      hand,
      hipX: spec.hipX,
      hipY: spec.hipY,
      hipZ: spec.hipZ,
      sight: spec.sight,
      muzzle: spec.muzzle,
      muzzleY: spec.muzzleY,
      kick: spec.kick,
      isGlbGun: true
    };
    guns[id] = entry;

    const startLoad = () => {
      if (readyByWeapon[id]) return readyByWeapon[id];
      readyByWeapon[id] = loadGunGlb(id, spec).then(buckets => {
        body.remove(placeholder);
        placeholderGeo.dispose();
        placeholderMat.dispose();
        for (const m of buckets.body) body.add(m);
        for (const m of buckets.mag) mag.add(m);
        for (const m of buckets.action) action.add(m);
        for (const m of buckets.boltHandle) boltHandle.add(m);
        for (const m of buckets.hammer) hammer.add(m);
        for (const m of buckets.trigger) trigger.add(m);
        if (id === 'ak47') {
          akMeshes = [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.trigger];
          akDefaultMat = akMeshes[0]?.material || null;
          akGaiaMat = new T.MeshStandardMaterial({
            map: makeGaiaAkTexture(),
            roughness: 0.46,
            metalness: 0.14,
            side: T.FrontSide
          });
          akGaiaMat.envMapIntensity = 0.92;
          akRgxMat = new T.MeshStandardMaterial({
            map: makeRgxAkTexture(),
            roughness: 0.28,
            metalness: 0.48,
            side: T.FrontSide
          });
          akRgxMat.envMapIntensity = 1.20;
          applyPrism = createRifleFinish(buckets, AK_PRISM_FINISH);
          applyExo = createRifleFinish(buckets, AK_EXO_FINISH);
          applyChampions2021 = createRifleFinish(buckets, AK_CHAMPIONS_2021_FINISH);
          applyAkFinish();
        }
        if (id === 'm4a1') {
          m4Meshes = [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.trigger];
          m4NocturnumMat = new T.MeshStandardMaterial({
            map: makeNocturnumM4Texture(),
            roughness: 0.30,
            metalness: 0.44,
            side: T.FrontSide
          });
          m4NocturnumMat.envMapIntensity = 1.18;
          applyGhost = createRifleFinish(buckets, M4_GHOST_FINISH);
          applyChampions = createRifleFinish(buckets, M4_CHAMPIONS_FINISH);
          applyRecon = createRifleFinish(buckets, M4_RECON_FINISH);
          applyPrimordium = createRifleFinish(buckets, M4_PRIMORDIUM_FINISH);
          applyM4Finish();
        }
        if (id === 'awm') {
          awmMeshes = [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.boltHandle, ...buckets.trigger];
          awmDefaultMat = awmMeshes[0]?.material || null;
          awmForsakenMat = new T.MeshStandardMaterial({
            map: makeForsakenAwmTexture(),
            roughness: 0.34,
            metalness: 0.38,
            side: T.FrontSide
          });
          awmForsakenMat.envMapIntensity = 1.18;
          awmReaverMat = new T.MeshStandardMaterial({
            map: makeReaverAwmTexture(),
            roughness: 0.36,
            metalness: 0.44,
            side: T.FrontSide
          });
          awmReaverMat.envMapIntensity = 1.15;
          awmIonMat = new T.MeshStandardMaterial({
            map: makeIonDeagleTexture(),
            roughness: 0.24,
            metalness: 0.42,
            side: T.FrontSide
          });
          awmIonMat.envMapIntensity = 1.25;
          awmImperiumMat = new T.MeshStandardMaterial({
            map: makeImperiumAwmTexture(),
            roughness: 0.26,
            metalness: 0.46,
            side: T.FrontSide
          });
          awmImperiumMat.envMapIntensity = 1.32;
          applyAwmFinish();
        }
        if (id === 'deagle') {
          deagleMeshes = [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.hammer, ...buckets.trigger];
          deagleDefaultMat = deagleMeshes[0]?.material || null;
          deagleIonMat = new T.MeshStandardMaterial({
            map: makeIonDeagleTexture(),
            roughness: 0.24,
            metalness: 0.42,
            side: T.FrontSide
          });
          deagleIonMat.envMapIntensity = 1.25;
          deagleSingularityMat = new T.MeshStandardMaterial({
            map: makeSingularityDeagleTexture(),
            roughness: 0.28,
            metalness: 0.48,
            side: T.FrontSide
          });
          deagleSingularityMat.envMapIntensity = 1.22;
          applyDeagleFinish();
        }
        if (id === 'mp5') {
          mp5Meshes = [...buckets.body, ...buckets.mag, ...buckets.action, ...buckets.boltHandle, ...buckets.trigger];
          mp5DefaultMat = mp5Meshes[0]?.material || null;
          mp5OverdriveMat = new T.MeshStandardMaterial({
            map: makeOverdriveMp5Texture(),
            roughness: 0.26,
            metalness: 0.46,
            side: T.FrontSide
          });
          mp5OverdriveMat.envMapIntensity = 1.22;
          mp5BubblegumMat = new T.MeshStandardMaterial({
            map: makeBubblegumMp5Texture(),
            roughness: 0.30,
            metalness: 0.34,
            side: T.FrontSide
          });
          mp5BubblegumMat.envMapIntensity = 1.15;
          mp5SolMat = new T.MeshStandardMaterial({
            map: makeSolMp5Texture(),
            roughness: 0.28,
            metalness: 0.44,
            side: T.FrontSide
          });
          mp5SolMat.envMapIntensity = 1.26;
          applyMp5Finish();
        }
      }).catch(err => {
        console.error(`[gun-models] Failed to load ${id}:`, err);
      });
      return readyByWeapon[id];
    };
    starters[id] = startLoad;
    if (!priority.length || priority.includes(id)) startLoad();
    else deferredIds.push(id);
  }

  const readyFor = (ids = []) => {
    const list = [];
    for (const id of ids) {
      if (starters[id]) list.push(starters[id]());
    }
    return Promise.all(list);
  };

  if (deferredIds.length) {
    const priorityList = Object.keys(starters).filter(id => !deferredIds.includes(id));
    Promise.all(priorityList.map(id => readyByWeapon[id])).finally(() => {
      setTimeout(() => {
        for (const id of deferredIds) starters[id]?.();
      }, 40);
    });
  }

  return {
    guns,
    readyFor,
    get ready() {
      return Promise.all(Object.keys(starters).map(id => starters[id]()));
    },
    setAkFinish(value) {
      akFinish = value;
      applyAkFinish();
    },
    setM4Finish(value) {
      m4Finish = value;
      applyM4Finish();
    },
    setAwmFinish(value) {
      awmFinish = value;
      applyAwmFinish();
    },
    setMp5Finish(value) {
      mp5Finish = value;
      applyMp5Finish();
    },
    setDeagleFinish(value) {
      deagleFinish = value;
      applyDeagleFinish();
    }
  };
}
