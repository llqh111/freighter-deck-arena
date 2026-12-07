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

export function createGunMotion(onSound = () => {}) {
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
    gunSpinZ: 0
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
    inspectDuration = weapon === 'deagle' ? 2.45 : 2.65;
    inspectTime = 0;
    firedInspectCues.clear();
  }

  function stopInspect() {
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
    pose.gunSpinX = pose.gunSpinZ = 0;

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

    // CS2-style firearm inspect:
    // Desert Eagle gets the iconic rare continuous index-finger spinning flourish + catch snap!
    if (blockInspect) { inspectTime = 99; firedInspectCues.clear(); }
    if (inspectTime < inspectDuration) {
      inspectTime += dt;
      const u = clamp(inspectTime / inspectDuration, 0, 1);

      if (weapon === 'deagle') {
        const enter = smooth(0.0, 0.14, u);
        const exit = 1 - smooth(0.84, 1.0, u);
        const env = enter * exit;
        // 3 continuous forward revolutions around trigger guard (smooth ramp-up -> spin -> crisp catch)
        const spinU = clamp((u - 0.12) / 0.68, 0, 1);
        const spinEase = spinU < 0.5
          ? 2 * spinU * spinU
          : 1 - ((-2 * spinU + 2) ** 2) * 0.5;
        const revolutions = 3;
        const spinAngle = -spinEase * revolutions * Math.PI * 2;
        const spinActive = smooth(0.10, 0.18, u) * (1 - smooth(0.76, 0.84, u));
        const catchPulse = pulse(0.78, 0.88, u);

        // Timed CS2 spin whooshes & crisp catch snap
        const spinCues = [
          {at: 0.24, kind: 'gunSpinWhoosh', vol: 0.62},
          {at: 0.68, kind: 'gunSpinWhoosh', vol: 0.72},
          {at: 1.14, kind: 'gunSpinWhoosh', vol: 0.68},
          {at: 1.56, kind: 'gunSpinWhoosh', vol: 0.56},
          {at: 1.96, kind: 'gunSlideClick', vol: 0.90, impulse: {z: -0.22, p: 0.58, r: -0.38, camP: 0.0032, camR: -0.0034}}
        ];
        for (let i = 0; i < spinCues.length; i++) {
          if (!firedInspectCues.has(i) && inspectTime >= spinCues[i].at) {
            firedInspectCues.add(i);
            const c = spinCues[i];
            onSound({kind: c.kind, weapon: 'deagle', volume: c.vol, pan: 0.10});
            if (c.impulse) pendingImpulse = c.impulse;
          }
        }

        // Lift pistol into hero view, pump wrist gently with each spin, snap on catch
        const wristBob = Math.sin(spinEase * revolutions * Math.PI * 2) * 0.011 * spinActive;
        pose.x += env * -0.036;
        pose.y += env * 0.036 + wristBob + catchPulse * 0.010;
        pose.z += env * -0.020 - catchPulse * 0.012;
        pose.rx += env * 0.08 + Math.cos(spinEase * revolutions * Math.PI * 2) * 0.05 * spinActive + catchPulse * 0.12;
        pose.ry += env * -0.26;
        pose.rz += env * -0.22 - spinActive * 0.10;
        pose.gunSpinX = spinAngle;
        pose.gunSpinZ = Math.sin(spinU * Math.PI) * 0.14;

        // Left support hand drops cleanly away during the one-handed spin, then sweeps back to cup grip!
        const leftDrop = smooth(0.0, 0.12, u) * (1 - smooth(0.80, 0.96, u));
        pose.handX += -leftDrop * 0.095;
        pose.handY += -leftDrop * 0.21;
        pose.handZ += leftDrop * 0.07;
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
