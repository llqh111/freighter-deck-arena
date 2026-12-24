import * as T from './three.module.js';

const clamp = T.MathUtils.clamp;
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const pulse = (a, b, x) => Math.sin(Math.PI * clamp((x - a) / (b - a), 0, 1));
const easeOutBack = x => {
  const c1 = 1.65, c3 = c1 + 1;
  return 1 + c3 * ((x - 1) ** 3) + c1 * ((x - 1) ** 2);
};

// Per-weapon CS2-inspired crisp draw timing:
// Stage 1: light cloth/sling sweep as gun rises -> Stage 2: short crisp metallic click/lock when hand seats!
const DRAW_CONFIG = {
  ak47: {
    duration: 0.46,
    cues: [
      {at: 0.01, kind: 'gunCloth', vol: 0.44},
      {at: 0.16, kind: 'gunRackPull', vol: 0.72},
      {at: 0.29, kind: 'gunRackRelease', vol: 0.90, impulse: {z: -0.28, p: 0.62, r: -0.48, camP: 0.0032, camR: -0.0040}}
    ]
  },
  m4a1: {
    duration: 0.42,
    cues: [
      {at: 0.01, kind: 'gunCloth', vol: 0.40},
      {at: 0.14, kind: 'gunRackPull', vol: 0.68},
      {at: 0.26, kind: 'gunRackRelease', vol: 0.86, impulse: {z: -0.20, p: 0.46, r: 0.36, camP: 0.0024, camR: 0.0028}}
    ]
  },
  awm: {
    duration: 0.56,
    cues: [
      {at: 0.01, kind: 'gunCloth', vol: 0.52},
      {at: 0.23, kind: 'gunRackPull', vol: 0.66},
      {at: 0.35, kind: 'gunRackRelease', vol: 0.94, impulse: {z: -0.38, p: 0.76, r: -0.38, camP: 0.0045, camR: -0.0038}}
    ]
  },
  mp5: {
    duration: 0.40,
    cues: [
      {at: 0.01, kind: 'gunCloth', vol: 0.38},
      {at: 0.21, kind: 'gunSlap', vol: 0.92, impulse: {z: -0.24, p: -0.62, r: -0.82, camP: -0.0030, camR: -0.0050}}
    ]
  },
  deagle: {
    duration: 0.42,
    cues: [
      {at: 0.01, kind: 'gunCloth', vol: 0.36},
      {at: 0.18, kind: 'gunSlideClick', vol: 0.88, impulse: {z: -0.18, p: 0.52, r: -0.44, camP: 0.0026, camR: -0.0032}}
    ]
  }
};

// Source time (s), wrist travel (m), pitch/yaw/roll (rad), turns, grip release,
// overhand blend. Keep the spin continuous across changes of hand orientation.
const eagleStart = 1.30;
const eagleKeys = [
  [ 1.300,  0.000,  0.000,  0.000,  0.000,  0.000,  0.000,  0.00,  0.00,  0.00],
  [ 1.480,  0.004,  0.012,  0.102,  0.530, -0.240, -0.130,  0.00,  0.00,  0.00],
  [ 1.660,  0.014,  0.007,  0.151,  0.590, -0.240, -0.200,  0.00,  0.00,  0.00],
  [ 1.800, -0.027, -0.025,  0.012, -0.050, -0.040, -0.130,  0.00,  0.32,  0.00],
  [ 1.970, -0.092, -0.215, -0.010, -0.060, -0.327,  0.020,  0.40,  1.00,  0.00],
  [ 2.180, -0.099, -0.108, -0.040,  0.020, -0.312,  0.040,  1.00,  1.00,  0.00],
  [ 2.340, -0.105, -0.067, -0.030,  0.050, -0.299,  0.090,  1.53,  1.00,  0.00],
  [ 2.550, -0.126, -0.109, -0.020,  0.020, -0.253,  0.100,  2.05,  1.00,  0.00],
  [ 2.720, -0.144, -0.155,  0.000, -0.100, -0.214,  0.080,  2.59,  1.00,  0.00],
  [ 2.880, -0.094, -0.088,  0.006,  0.040, -0.323, -0.160,  3.00,  1.00,  0.00],
  [ 3.100, -0.049,  0.021,  0.022,  0.040, -0.420, -0.272,  3.62,  1.00,  0.00],
  [ 3.320, -0.080, -0.022,  0.014,  0.030, -0.353, -0.182,  4.27,  1.00,  0.00],
  [ 3.620, -0.063,  0.006,  0.008,  0.040, -0.390, -0.232,  5.25,  1.00,  0.00],
  [ 3.930, -0.070, -0.007,  0.017,  0.020, -0.375, -0.222,  6.25,  1.00,  0.00],
  [ 4.240, -0.062, -0.001,  0.015,  0.050, -0.392, -0.192,  7.25,  1.00,  0.00],
  [ 4.550, -0.064,  0.013,  0.009,  0.030, -0.388, -0.212,  8.25,  1.00,  0.00],
  [ 4.720, -0.045, -0.018,  0.022,  0.050,  0.060, -0.190,  8.85,  0.75,  0.00],
  [ 4.830, -0.015, -0.003,  0.030,  0.100, -0.050, -0.120,  9.00,  0.00,  0.00],
  [ 4.960,  0.015,  0.013,  0.140,  0.780, -0.400, -0.240,  9.00,  0.00,  0.00],
  [ 5.100, -0.022, -0.047,  0.052, -0.130,  0.560, -0.490,  9.00,  0.14,  0.00],
  [ 5.320, -0.070, -0.110,  0.123, -0.120,  0.060, -0.180,  9.08,  0.55,  0.83],
  [ 5.480, -0.045,  0.044,  0.099, -0.040, -0.100,  0.040,  8.89,  0.86,  0.96],
  [ 5.700, -0.072,  0.196,  0.070,  0.020, -0.170,  0.040,  8.54,  1.00,  1.00],
  [ 5.900, -0.119,  0.197,  0.050,  0.040, -0.220,  0.130,  7.97,  1.00,  1.00],
  [ 6.110, -0.104,  0.180,  0.069,  0.020, -0.150,  0.090,  7.28,  1.00,  1.00],
  [ 6.300, -0.069,  0.161,  0.072,  0.010, -0.180, -0.040,  6.97,  0.93,  1.00],
  [ 6.450, -0.072, -0.028,  0.098, -0.100,  0.080, -0.220,  7.01,  0.54,  0.94],
  [ 6.550, -0.123, -0.129,  0.025, -0.050,  0.200, -0.170,  6.98,  0.18,  0.62],
  [ 6.690, -0.067,  0.015,  0.062,  0.540,  0.120, -0.220,  7.00,  0.00,  0.00],
  [ 6.820, -0.042, -0.003,  0.032,  0.100, -0.140, -0.320,  7.22,  0.92,  0.00],
  [ 6.990, -0.064,  0.015,  0.010,  0.030, -0.388, -0.242,  7.38,  1.00,  0.00],
  [ 7.280, -0.067, -0.005,  0.016,  0.030, -0.381, -0.172,  8.41,  1.00,  0.00],
  [ 7.610, -0.060, -0.015,  0.019,  0.050, -0.397, -0.232,  9.50,  1.00,  0.00],
  [ 7.930, -0.057, -0.001,  0.012,  0.040, -0.403, -0.202, 10.55,  1.00,  0.00],
  [ 8.250, -0.066, -0.004,  0.020,  0.040, -0.383, -0.232, 11.58,  1.00,  0.00],
  [ 8.540, -0.057,  0.014,  0.026,  0.060, -0.403, -0.232, 12.54,  0.98,  0.00],
  [ 8.690, -0.018, -0.027,  0.014,  0.020, -0.030, -0.150, 13.00,  0.00,  0.00],
  [ 8.840,  0.006,  0.003,  0.105,  0.610, -0.240, -0.210, 13.00,  0.00,  0.00],
  [ 9.070,  0.019,  0.021,  0.144,  0.810, -0.460, -0.140, 13.00,  0.00,  0.00],
  [ 9.230,  0.013,  0.009,  0.126,  0.690, -0.460, -0.120, 13.00,  0.00,  0.00],
  [ 9.430, -0.055, -0.032, -0.020, -0.090, -0.150,  0.050, 13.00,  0.00,  0.00],
  [ 9.680,  0.000,  0.000,  0.000,  0.000,  0.000,  0.000, 13.00,  0.00,  0.00]
];

// Monotone Hermite tangents avoid overshooting a hold or reversing the spin.
const eagleSlopes = eagleKeys.map((key, i, keys) => key.map((v, j) => {
  const a = keys[i-1], b = keys[i+1];
  if (!a || !b) return 0;
  const left = (v-a[j])/(key[0]-a[0]), right = (b[j]-v)/(b[0]-key[0]);
  return left*right > 0 ? 2*left*right/(left+right) : 0;
}));
const wristFields = ['x','y','z','rx','ry','rz','gunSpinX','release','overhand'];
function eagleInspect(pose, t) {
  let i = 0;
  while (i < eagleKeys.length-2 && t > eagleKeys[i+1][0]) i++;
  const a = eagleKeys[i], b = eagleKeys[i+1], span = b[0]-a[0];
  const u = clamp((t-a[0])/span, 0, 1), w = u*u*(3-2*u);
  for (let j = 1; j < a.length; j++) {
    pose[wristFields[j-1]] += a[j] + (b[j]-a[j])*w +
      span*u*(1-u)*((1-u)*eagleSlopes[i][j]-u*eagleSlopes[i+1][j]);
  }
  pose.gunSpinX *= 2*Math.PI;
  const drop = smooth(1.63,1.90,t)*(1-smooth(8.69,9.02,t));
  pose.handX -= .13*drop;
  pose.handY -= .36*drop;
  pose.handZ += .04*drop;
  pose.handRx += .42*drop;
  pose.handRz -= .33*drop;
  pose.hideSupport = drop >= 1;
}

export function createGunMotion(onSound = () => {}, stopSounds = () => {}) {
  let weapon = 'm4a1';
  let drawTime = 99;
  let drawDuration = 0.48;
  let drawBlend = 0; // smoothly fades to 0 on early interrupt (shoot/ADS/reload)
  let firedCues = new Set();

  let inspectTime = 99;
  let inspectDuration = 2.65;
  let firedInspectCues = new Set();

  // Output pose struct (read by viewmodel.js every frame, zero allocations)
  const pose = {
    x: 0, y: 0, z: 0,
    rx: 0, ry: 0, rz: 0,
    handX: 0, handY: 0, handZ: 0,
    handRx: 0, handRy: 0, handRz: 0,
    boltZ: 0,
    boltRotZ: 0,
    hammerRotX: 0,
    gunSpinX: 0,
    release: 0, overhand: 0, hideSupport: false
  };

  let pendingImpulse = null;

  function equip(id) {
    if (!DRAW_CONFIG[id]) return;
    weapon = id;
    drawDuration = DRAW_CONFIG[id].duration;
    drawTime = 0;
    drawBlend = 1;
    firedCues.clear();
    inspectTime = 99;
    firedInspectCues.clear();
    pendingImpulse = null;
  }

  function interruptDraw() {
    if (drawTime < drawDuration) {
      // Allow fast blend-out without snapping
      drawTime = drawDuration;
    }
  }

  function inspect() {
    if (drawTime < drawDuration * 0.75) return;
    if (weapon === 'deagle' && inspectTime < inspectDuration) return;
    inspectDuration = weapon === 'deagle' ? eagleKeys.at(-1)[0] - eagleStart : 2.65;
    inspectTime = 0;
    firedInspectCues.clear();
  }

  function stopInspect() {
    if (weapon === 'deagle' && inspectTime < inspectDuration) stopSounds();
    inspectTime = 99;
    firedInspectCues.clear();
  }

  function consumeImpulse() {
    const out = pendingImpulse;
    pendingImpulse = null;
    return out;
  }

  function update(dt, isActiveFirearm, blockInspect = false) {
    pose.x = pose.y = pose.z = 0;
    pose.rx = pose.ry = pose.rz = 0;
    pose.handX = pose.handY = pose.handZ = 0;
    pose.handRx = pose.handRy = pose.handRz = 0;
    pose.boltZ = pose.boltRotZ = pose.hammerRotX = 0;
    pose.gunSpinX = pose.release = pose.overhand = 0;
    pose.hideSupport = false;

    if (!isActiveFirearm || !DRAW_CONFIG[weapon]) return pose;

    const cfg = DRAW_CONFIG[weapon];
    if (drawTime < drawDuration) {
      drawTime = Math.min(drawDuration, drawTime + dt);
      for (let i = 0; i < cfg.cues.length; i++) {
        if (!firedCues.has(i) && drawTime >= cfg.cues[i].at) {
          firedCues.add(i);
          const cue = cfg.cues[i];
          onSound({kind: cue.kind, weapon, volume: cue.vol, pan: 0.08});
          if (cue.impulse) pendingImpulse = cue.impulse;
        }
      }
      drawBlend = 1;
    } else {
      drawBlend = Math.max(0, drawBlend - dt * 14);
    }

    if (drawBlend > 0.001) {
      const t = clamp(drawTime / drawDuration, 0, 1);
      const lift = 1 - easeOutBack(clamp(t / 0.44, 0, 1));
      const settle = 1 - smooth(0.42, 1.0, t);
      const w = drawBlend;

      if (weapon === 'ak47') {
        // Diagonal heavy raise + cant left + left hand reaches across to rack charging handle
        const cant = smooth(0.14, 0.30, t) * (1 - smooth(0.72, 1.0, t));
        const rackPull = smooth(0.32, 0.56, t) * (1 - smooth(0.62, 0.72, t));
        const rackSlam = pulse(0.62, 0.76, t);
        pose.x = (lift * 0.055 - cant * 0.022) * w;
        pose.y = (-lift * 0.21 + rackSlam * 0.008) * w;
        pose.z = (lift * 0.075 + rackPull * 0.018) * w;
        pose.rx = (-lift * 0.44 + cant * 0.09 - rackSlam * 0.06) * w;
        pose.ry = (-lift * 0.16 - cant * 0.16) * w;
        pose.rz = (lift * 0.28 - cant * 0.34 + rackSlam * 0.08) * w;
        pose.boltZ = rackPull * 0.068 * w;
        // Support hand sweeps up and back to rack the charging handle
        const reach = smooth(0.20, 0.36, t) * (1 - smooth(0.68, 0.90, t));
        pose.handX = (reach * 0.078) * w;
        pose.handY = (reach * 0.092) * w;
        pose.handZ = (reach * 0.145 + rackPull * 0.068) * w;
        pose.handRx = (-reach * 0.42) * w;
        pose.handRz = (-reach * 0.35) * w;
      } else if (weapon === 'm4a1') {
        // Crisp tactical rise + T-handle pull & release
        const cant = smooth(0.16, 0.34, t) * (1 - smooth(0.72, 1.0, t));
        const rackPull = smooth(0.32, 0.58, t) * (1 - smooth(0.64, 0.74, t));
        const snap = pulse(0.64, 0.78, t);
        pose.x = (lift * 0.042 - cant * 0.016) * w;
        pose.y = (-lift * 0.195 + snap * 0.006) * w;
        pose.z = (lift * 0.065 + rackPull * 0.015) * w;
        pose.rx = (-lift * 0.38 + cant * 0.08 - snap * 0.05) * w;
        pose.ry = (-lift * 0.12 + cant * 0.12) * w;
        pose.rz = (lift * 0.22 + cant * 0.24 - snap * 0.07) * w;
        pose.boltZ = rackPull * 0.056 * w;
        const reach = smooth(0.20, 0.36, t) * (1 - smooth(0.68, 0.90, t));
        pose.handX = (reach * 0.042) * w;
        pose.handY = (reach * 0.095) * w;
        pose.handZ = (reach * 0.21 + rackPull * 0.055) * w;
        pose.handRx = (-reach * 0.38) * w;
      } else if (weapon === 'awm') {
        // Heavy sniper lift + brief bolt handle lock settle
        const heavyLift = 1 - easeOutBack(clamp(t / 0.50, 0, 1));
        const boltCheck = pulse(0.42, 0.68, t);
        const lockThud = pulse(0.58, 0.74, t);
        pose.x = (heavyLift * 0.068 - boltCheck * 0.014) * w;
        pose.y = (-heavyLift * 0.275 + lockThud * 0.008) * w;
        pose.z = (heavyLift * 0.105 + boltCheck * 0.016) * w;
        pose.rx = (-heavyLift * 0.50 + boltCheck * 0.07 - lockThud * 0.065) * w;
        pose.ry = (-heavyLift * 0.18 - boltCheck * 0.10) * w;
        pose.rz = (heavyLift * 0.30 - boltCheck * 0.18 + lockThud * 0.07) * w;
        pose.boltRotZ = boltCheck * 0.42 * w;
        pose.boltZ = boltCheck * 0.025 * w;
        pose.handY = (-heavyLift * 0.045) * w;
      } else if (weapon === 'mp5') {
        // Iconic HK Slap! Cant gun right-side-down, left hand rises and slaps charging handle
        const cant = smooth(0.10, 0.34, t) * (1 - smooth(0.68, 1.0, t));
        const slapStrike = pulse(0.50, 0.66, t);
        const handRaise = smooth(0.14, 0.44, t) * (1 - smooth(0.52, 0.62, t));
        const handReturn = smooth(0.54, 0.62, t) * (1 - smooth(0.70, 0.94, t));
        pose.x = (lift * 0.036 - cant * 0.024) * w;
        pose.y = (-lift * 0.18 - slapStrike * 0.018) * w;
        pose.z = (lift * 0.055) * w;
        pose.rx = (-lift * 0.36 + cant * 0.10 - slapStrike * 0.09) * w;
        pose.ry = (-lift * 0.14 + cant * 0.18) * w;
        pose.rz = (lift * 0.34 - cant * 0.36 - slapStrike * 0.14) * w;
        // Left hand swings up above the left side, then slaps downward cleanly
        pose.handX = (-handRaise * 0.045 - handReturn * 0.015) * w;
        pose.handY = (handRaise * 0.135 - handReturn * 0.022) * w;
        pose.handZ = (-handRaise * 0.035) * w;
        pose.handRz = (handRaise * 0.55 - handReturn * 0.25) * w;
      } else if (weapon === 'deagle') {
        // CS2 Desert Eagle stylish wrist-flick draw + left support hand cup lock
        const flick = smooth(0.0, 0.42, t) * (1 - smooth(0.42, 0.85, t));
        const cupLock = 1 - smooth(0.40, 0.72, t);
        const clickKick = pulse(0.42, 0.58, t);
        pose.x = (lift * 0.032 + flick * 0.018) * w;
        pose.y = (-lift * 0.23 + flick * 0.026 + clickKick * 0.008) * w;
        pose.z = (lift * 0.072 - flick * 0.018) * w;
        pose.rx = (-lift * 0.74 + flick * 0.22 + clickKick * 0.08) * w;
        pose.ry = (-lift * 0.24 + flick * 0.16) * w;
        pose.rz = (lift * 0.56 - flick * 0.36 + clickKick * 0.08) * w;
        pose.hammerRotX = -(1 - smooth(0.38, 0.54, t)) * 0.52 * w;
        // Left hand sweeps up from low holster to lock onto the pistol grip
        pose.handX = (-cupLock * 0.08) * w;
        pose.handY = (-cupLock * 0.16) * w;
        pose.handZ = (cupLock * 0.06) * w;
      }

      // Subtle micro-settle damped tail
      pose.rx += Math.sin(t * Math.PI * 3.5) * 0.008 * settle * w;
    }

    if (blockInspect) stopInspect();
    if (inspectTime < inspectDuration) {
      inspectTime += dt;
      const u = clamp(inspectTime / inspectDuration, 0, 1);

      if (weapon === 'deagle') {
        eagleInspect(pose, eagleStart + inspectTime);
        if (!firedInspectCues.has(0)) {
          firedInspectCues.add(0);
          onSound({kind:'eagleInspect', weapon, volume:.88, pan:.10, handling:true});
        }
      } else {
        if ((weapon === 'ak47' || weapon === 'm4a1') && inspectTime >= .36 && !firedInspectCues.has(0)) {
          firedInspectCues.add(0);
          onSound({kind: 'rifleInspect', weapon, volume: .7, pan: .08});
        }
        const enter = smooth(0.0, 0.22, u);
        const exit = 1 - smooth(0.80, 1.0, u);
        const env = enter * exit;
        const flip = smooth(0.44, 0.66, u);
        const breathe = Math.sin(u * Math.PI * 4) * 0.005 * env;

        pose.x += env * T.MathUtils.lerp(-0.068, -0.028, flip);
        pose.y += env * (0.026 + breathe);
        pose.z += env * (-0.018 + flip * 0.012);
        pose.rx += env * T.MathUtils.lerp(0.06, 0.14, flip);
        pose.ry += env * T.MathUtils.lerp(-0.62, 0.36, flip);
        pose.rz += env * T.MathUtils.lerp(-0.56, 0.62, flip);
      }
    }

    return pose;
  }

  return {equip, interruptDraw, inspect, stopInspect, update, consumeImpulse};
}
