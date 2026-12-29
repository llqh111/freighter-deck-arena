// Physically grounded CS-style M9 Bayonet motion & C1 critically-damped spring-inertialized state machine.
// Channels (14):
//  0..2 : wristX, wristY, wristZ
//  3..5 : wristPitch, wristYaw, wristRoll (neutral rest = [0.35, 0.94, 1.38])
//  6..8 : spinX, spinY, spinZ (independent M9 rotation around palm spinPivot)
//  9    : knifeLift (parabolic aerial toss offset along spinPivot Y)
// 10    : fingerOpen (0 = gripped, <0 = catch/impact squeeze, 1 = splayed clear of spinning blade)
// 11    : thumbOpen (0 = wrapped on guard/grip, 1 = swung clear of crossguard)
// 12    : support (left tactical guard hand pose/recoil)
// 13    : camKick (viewmodel-only tactile camera micro-impulse)
import {Euler, Quaternion, Vector3} from './three.module.js';
import {bayonetContactTime} from './bayonet-timing.js?v=3';

const CHANNELS = 14;
const PI = Math.PI;
const TAU = PI * 2;
const ROT_MASK = new Uint8Array([0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0]);

const REST_POS = [0, 0, 0];
// CS2 natural dorsal-fist M9 hold (back of glove facing camera, blade pointing up-left, cutting edge up-right, sawback down-left)
const REST_ROT = [0.35, 0.94, 1.38];
const HIDDEN_POS = [0.035, -0.25, 0.08];
const HIDDEN_ROT = [-0.26, 0.32, 0.24];

function kf(t, w, r, s, h = {}, cue = '', volume = 0.78) {
  const row = new Float64Array(CHANNELS + 1);
  row[0] = t;
  row[1] = w[0]; row[2] = w[1]; row[3] = w[2];
  row[4] = r[0]; row[5] = r[1]; row[6] = r[2];
  row[7] = s[0]; row[8] = s[1]; row[9] = s[2];
  row[10] = h.lift ?? 0;
  row[11] = h.open ?? 0;
  row[12] = h.thumb ?? h.open ?? 0;
  row[13] = h.sup ?? 0;
  row[14] = h.kick ?? 0;
  row.cue = cue;
  row.volume = volume;
  return row;
}
export {kf as fixedBladeKeyframe};

const IDLE = kf(0, REST_POS, REST_ROT, [0, 0, 0]);
const drawCatchTimes = {equip: .342};
const quickGripTime = .028;
const m9Loop = {start: .192, period: .328, cue: 'm9Flip', volume: .76};

// Y is normal to the broad face. Keep the grip over the open palm during
// a turn, then close the fingers before the wrist absorbs the catch.
function palm(t, angle, cue = '', volume = .84) {
  return kf(t, [-.098,.228,-.274], [.05,1.28,1.20], [0,angle,0],
    {lift:.056,open:1,thumb:.97,sup:1}, cue, volume);
}

function settle(t, spin, weight = 1) {
  return [
    kf(t, [.006,-.023,.012], [.255,.87,1.28], spin, {open:-.14,kick:.94*weight}, 'm9Catch', .93*weight),
    kf(t+.078, [-.006,.009,-.007], [.403,.99,1.42], spin, {open:.015,kick:-.23*weight}),
    kf(t+.214, REST_POS, REST_ROT, spin)
  ];
}

function palmRoll(direction) {
  const {start,period} = m9Loop;
  const angle = direction * TAU;
  return [
    IDLE,
    kf(.074, [.018,-.021,.012], [.22,1.03,1.46], [0,-direction*.21,0], {open:.17}),
    kf(.135, [-.03,.132,-.162], [.16,1.34,1.52], [0,.12*angle,0], {lift:.028,open:.84,sup:.6}, 'm9Flip'),
    palm(start, .29*angle),
    palm(start+.25*period, .54*angle),
    palm(start+.50*period, .79*angle, 'm9Spin'),
    palm(start+.75*period, 1.04*angle),
    palm(start+period, 1.29*angle),
    kf(.64, [-.064,.239,-.279], [.07,1.29,1.22], [0,1.66*angle,0], {lift:.042,open:.98,sup:.94}, 'm9Flip', .73),
    kf(.724, [-.048,.136,-.091], [.48,1.25,1.49], [0,1.91*angle,0], {lift:.019,open:.59,sup:.48}),
    ...settle(.803, [0,2*angle,0], .91)
  ];
}

// Bring the blade broadside and close, then roll it along the handle.
// The two holds have different pitches so the edge and sawback catch light in turn.
function showcase(turn, delay = 0) {
  const face = twist => [0,turn,twist];
  const frames = [
    kf(.378, [-.055,.073,.157], [.186,1.48,1.49], face(.035), {open:-.04,thumb:.18}, 'm9Sheen', .64),
    kf(.705, [-.067,.083,.172], [.246,1.53,1.61], face(.105), {open:-.06,thumb:.23}),
    kf(.962, [-.056,.068,.151], [.141,1.46,1.43], face(-.115), {thumb:.33}),
    kf(1.046, [-.048,.066,.124], [.204,1.38,1.21], face(.32), {lift:.005,open:.27,thumb:.52}, 'm9Spin', .74),
    kf(1.156, [-.016,.092,.082], [.476,1.25,1.11], face(2.43), {lift:.011,open:.48,thumb:.62}),
    kf(1.248, [.004,.057,.082], [.689,1.31,1.21], face(3.19), {open:-.09,kick:.28}, 'm9Seat', .76),
    kf(1.44, [.062,.066,.105], [.81,1.45,1.32], face(3.3), {thumb:.15}, 'm9Sheen', .48),
    kf(1.872, [.058,.082,.119], [.696,1.52,1.52], face(3.08), {thumb:.21}),
    kf(2.012, [-.035,.108,.075], [.81,1.38,1.48], face(3.37), {open:.18,thumb:.44}, 'm9Flip', .72),
    kf(2.113, [-.048,.074,-.023], [.675,1.16,1.32], face(5.56), {lift:.014,open:.53,thumb:.59}),
    ...settle(2.214, face(TAU), .78)
  ];
  for (const frame of frames) frame[0] += delay;
  return frames;
}

const forward = palmRoll(-1);
const clips = {
  // One repeatable cadence: pull, accelerate over the palm, snap shut.
  // The air sample peaks 50 ms after its cue, at the fastest part of the arc.
  equip: [
    kf(0, [.124,-.274,.012], [-.18,1.13,1.08], [0,1.46,0], {open:.28}, 'm9Unsheath', .88),
    kf(.057, [.061,.038,-.085], [.12,1.31,1.41], [0,.28,0], {lift:.018,open:.68,sup:.48}),
    kf(.118, [-.036,.178,-.226], [.18,1.33,1.27], [0,-1.08,0], {lift:.048,open:.96,sup:.93}, 'm9Flip', .98),
    palm(.182,-2.98),
    palm(.245,-4.91),
    kf(.292, [-.067,.125,-.086], [.53,1.23,1.41], [0,-5.97,0], {lift:.015,open:.46,sup:.41,kick:-.16}),
    ...settle(drawCatchTimes.equip, [0,-TAU,0], 1.08)
  ],
  holster: [
    IDLE,
    kf(.14, HIDDEN_POS, HIDDEN_ROT, [.22,0,0], {open:.15,thumb:.15,sup:.05})
  ],
  inspect: [
    IDLE,
    kf(.081, [.017,-.028,.005], [.236,.855,1.17], [0,0,-.09], {open:.045}, 'm9Cloth', .68),
    kf(.226, [-.018,.058,.064], [.505,1.337,1.29], [0,0,-.14], {thumb:.11}),
    ...showcase(0)
  ],
  rareInspect: [
    ...forward.slice(0,5),
    kf(.389, [-.067,.156,-.096], [.28,1.24,1.33], [0,-5.68,0], {lift:.021,open:.74,sup:.6}),
    kf(.476, [-.024,.046,.014], [.35,1.2,1.32], [0,-TAU,0], {open:-.12,kick:.66}, 'm9Catch', .84),
    ...showcase(-TAU, .36)
  ],
  fidget1: forward,
  fidget2: palmRoll(1),
  fidget3: forward,

  // Light Slash 1 (0.368s): crisp forehand diagonal cut (broad blade face angled 35° to camera, exact contactTime)
  light: [
    IDLE,
    kf(0.054, [0.056, 0.009, 0.017], [0.46, 0.20, -0.69], [0.02, 0.06, -0.14], {open: -0.10, thumb: -0.08, sup: 0.012, kick: -0.22}, 'm9LightAir', 0.72),
    kf(bayonetContactTime.light, [-0.083, 0.045, -0.112], [0.51, 0.93, 0.28], [-0.08, 0.14, 0.34], {open: -0.14, thumb: -0.12, sup: 0.032, kick: 0.82}),
    kf(0.185, [-0.169, -0.037, -0.078], [0.28, 1.15, 0.69], [-0.12, 0.18, 0.40], {open: -0.08, thumb: -0.06, sup: 0.052, kick: -0.22}),
    kf(0.274, [-0.064, -0.048, -0.028], [0.48, 0.81, -0.33], [-0.04, 0.06, 0.08], {open: -0.02, thumb: -0.02, sup: 0.020}),
    kf(0.368, REST_POS, REST_ROT, [0, 0, 0])
  ],

  // Light Slash 2 (0.368s): crisp backhand cross-slash return
  backhand: [
    IDLE,
    kf(0.062, [-0.088, -0.033, 0.018], [0.43, 1.30, 0.66], [-0.04, -0.10, 0.26], {open: -0.10, thumb: -0.08, sup: 0.022, kick: -0.20}, 'm9LightAir', 0.70),
    kf(bayonetContactTime.light, [-0.039, 0.038, -0.104], [0.74, 0.78, -0.20], [0.06, -0.16, -0.32], {open: -0.14, thumb: -0.12, sup: 0.030, kick: 0.78}),
    kf(0.193, [0.106, 0.039, -0.022], [0.45, 0.24, -0.75], [0.08, -0.18, -0.36], {open: -0.08, thumb: -0.06, sup: 0.048, kick: -0.20}),
    kf(0.275, [0.053, -0.040, 0.015], [0.47, 0.39, -0.50], [0.02, -0.06, -0.08], {open: -0.02, thumb: -0.02, sup: 0.024}),
    kf(0.368, REST_POS, REST_ROT, [0, 0, 0])
  ],

  // Heavy Attack (0.762s): coiled tactical draw-back + deep forward lunge thrust (exact contactTime 0.211s)
  heavy: [
    IDLE,
    kf(0.092, [0.062, -0.014, 0.094], [0.60, 0.34, -0.42], [0.14, -0.06, -0.22], {open: -0.10, thumb: -0.08, sup: 0.021, kick: -0.32}),
    kf(0.153, [0.050, -0.020, 0.043], [0.43, 0.28, -0.30], [0.06, -0.04, -0.28], {open: -0.12, thumb: -0.10, sup: 0.032}, 'm9HeavyAir', 0.78),
    kf(bayonetContactTime.heavy, [-0.105, 0.062, -0.229], [0.38, 0.21, -0.10], [-0.04, 0.02, -0.36], {open: -0.16, thumb: -0.14, sup: 0.064, kick: 1.32}),
    kf(0.258, [-0.124, 0.053, -0.242], [0.34, 0.19, -0.07], [-0.06, 0.02, -0.40], {open: -0.14, thumb: -0.12, sup: 0.075, kick: -0.28}),
    kf(0.357, [-0.084, 0.004, -0.121], [0.16, 0.33, -0.22], [-0.02, 0.00, -0.20], {open: -0.06, thumb: -0.05, sup: 0.049}),
    kf(0.551, [0.015, -0.031, 0.011], [0.49, 0.59, -0.40], [0.02, 0.00, -0.05], {open: 0.02, thumb: 0.02, sup: 0.018}),
    kf(0.762, REST_POS, REST_ROT, [0, 0, 0])
  ]
};

// M9 video profile, 30 fps. Wrist rotation carries the hand and blade together.
// Only the draw turns the handle independently, across the open palm.
const videoRest = [.003,.028,.124], videoGrip = [.38,1.56,.79];
const videoCatchTime = .49;
const videoIdle = kf(0,videoRest,videoGrip,[0,0,0]);
function display(t, pos, rot, thumb=.08, support=1) {
  return kf(t,pos,rot,[0,0,0],{open:-.035,thumb,sup:support});
}
const videoClips = {
  // c4fd… frames 485–501. Start at the pommel reveal, then roll and close.
  equip:[
    kf(0, [.053,-.183,.01], [1.32,-.20,2.87], [0,-PI,0], {sup:1}),
    kf(.046,[.041,-.116,.02], [1.30,-.19,2.93], [0,-PI,0], {sup:1},'m9Pull',.93),
    kf(.148,[.023,-.002,.01], [1.29,-.17,2.98], [0,-3.06,0], {sup:1,thumb:.27}),
    kf(.225,[.032,.068,-.024], [1.34,-.12,3.02], [0,-2.58,0], {sup:1,open:.83,lift:.034}),
    kf(.269,[.041,.095,-.03], [1.4,-.1,3.0], [0,-1.78,0], {sup:1,open:1,lift:.058}),
    kf(.306,[.06,.11,-.032], [1.38,-.1,3.05], [0,-.74,0], {sup:1,open:1,lift:.059}),
    kf(.355,[.065,.114,-.03], [1.40,-.14,2.93], [0,.01,0], {sup:1,open:1,lift:.056},'m9Clamp',.93),
    kf(.406,[.068,.126,-.022], [1.24,-.47,2.70], [0,.36,0], {sup:.82,open:.82,lift:.029}),
    kf(.463,[.053,.093,-.008], [1.11,-.79,2.56], [0,.07,0], {sup:.63,open:.22,lift:.005}),
    kf(videoCatchTime,[.048,.073,.01], [1.16,-.72,2.33], [0,0,0], {sup:.45,open:-.08,kick:.45}),
    display(.536,[.036,.043,.017],[1.04,.62,1.96],.08,.28),
    display(.594,[.028,.042,.065],[.48,1.21,1.25],.01,.06),
    display(.654,[-.003,.019,.119],[.35,1.57,.74],0,0),
    kf(.766,videoRest,videoGrip,[0,0,0])
  ],
  // 1.90–7.60 s. Front, edge, back, edge, front. No free spin between faces.
  inspect:[
    videoIdle,
    display(.16,[.07,.002,.025],[.52,1.21,1.39],.10,.36),
    display(.33,[.052,.029,.017],[1.05,.45,1.80],.21,.85),
    display(.48,[.092,.063,.015],[1.32,-.24,2.47],.2),
    display(.66,[.111,.089,.033],[1.265,-.64,2.66],.10),
    display(.86,[.107,.095,.049],[1.22,-.90,2.23]),
    display(1.42,[.104,.095,.053],[1.26,-.91,2.23]),
    display(1.87,[.106,.097,.049],[1.25,-.89,2.27]),
    display(2.11,[.105,.079,.024],[1.31,-.19,2.20],.20),
    display(2.27,[.082,.065,.018],[1.30,.53,1.92],.24),
    display(2.50,[.038,.057,.049],[1.04,1.13,1.18],.12),
    display(2.74,[.033,.086,.073],[1.04,1.31,1.19],.07),
    display(3.35,[.033,.087,.076],[1.045,1.3,1.22],.06),
    display(3.57,[.044,.064,.048],[1.09,1.05,1.34],.12),
    display(3.82,[.091,.077,.012],[1.32,.1,1.78],.24),
    display(4.01,[.106,.089,.026],[1.25,-.63,2.55],.18),
    display(4.19,[.101,.10,.05],[1.16,-.84,2.47],.08),
    display(4.46,[.105,.097,.054],[1.27,-.63,2.62]),
    display(4.99,[.104,.096,.048],[1.29,-.62,2.63]),
    display(5.18,[.109,.085,.014],[1.33,-.27,2.22],.20,.91),
    display(5.36,[.061,.055,.005],[1.21,.25,1.84],.15,.6),
    display(5.5,[.042,.018,.018],[.58,1.23,1.51],.06,.21),
    display(5.59,[.068,.013,.075],[.23,1.41,1.43],0,0),
    kf(5.74,videoRest,videoGrip,[0,0,0])
  ],
  // The three recorded air swishes lead the same contact frames as the original clips.
  light:[
    videoIdle,
    display(.052,[-.086,.062,-.053],[.40,1.24,1.38],.04,.40),
    kf(.071,[-.103,.066,-.094],[.36,1.20,1.31],[0,0,0],{sup:.62},'m9SwipeAir',.91),
    kf(bayonetContactTime.light,[.002,.077,-.214],[.34,.77,.98],[0,0,0],{sup:.88,kick:.8}),
    display(.21,[.244,.035,-.102],[.15,.21,.61],.04,.85),
    display(.29,[.16,-.056,.016],[.16,.79,1.05],.03,.46),
    kf(.368,videoRest,videoGrip,[0,0,0])
  ],
  backhand:[
    videoIdle,
    kf(.062,[.174,.043,-.065],[.36,.28,-.31],[0,0,0],{sup:.52},'m9ReturnAir',.93),
    kf(bayonetContactTime.light,[-.143,.059,-.19],[.33,-.13,-.77],[0,0,0],{sup:.91,kick:.81}),
    display(.193,[-.30,.046,-.089],[.20,-.96,-1.14],.08,.89),
    display(.267,[-.206,-.011,-.028],[.38,-.32,-.56],.08,.51),
    kf(.382,videoRest,videoGrip,[0,0,0])
  ],
  heavy:clips.heavy.map(frame=>{
    if(frame===IDLE)return videoIdle;
    if(frame===clips.heavy.at(-1))return kf(frame[0],videoRest,videoGrip,[0,0,0]);
    if(frame.cue!=='m9HeavyAir')return frame;
    return Object.assign(frame.slice(),{cue:'m9SweepAir',volume:.97});
  })
};

function tangent(a, b, c, channel) {
  if (!a || !c) return 0;
  const incoming = (b[channel] - a[channel]) / (b[0] - a[0]);
  const outgoing = (c[channel] - b[channel]) / (c[0] - b[0]);
  return incoming * outgoing > 0 ? 2 * incoming * outgoing / (incoming + outgoing) : 0;
}

const wrapPi = a => ((a + PI) % TAU + TAU) % TAU - PI;

function evalClipAt(clip, time, section, outPose, outVel) {
  const left = clip[section], right = clip[section + 1];
  if (!right) {
    for (let i = 0; i < CHANNELS; i++) {
      outPose[i] = left[i + 1];
      outVel[i] = 0;
    }
    return;
  }
  const interval = Math.max(1e-5, right[0] - left[0]);
  const inv = 1 / interval;
  const t = Math.max(0, Math.min(1, (time - left[0]) * inv));
  const t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const dh00 = 6 * (t2 - t);
  const dh10 = 3 * t2 - 4 * t + 1;
  const dh01 = -6 * (t2 - t);
  const dh11 = 3 * t2 - 2 * t;
  const prev = clip[section - 1], next = clip[section + 2];
  for (let i = 0; i < CHANNELS; i++) {
    const ch = i + 1;
    const p0 = left[ch], p1 = right[ch];
    const m0 = tangent(prev, left, right, ch) * interval;
    const m1 = tangent(left, right, next, ch) * interval;
    outPose[i] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
    outVel[i] = (dh00 * p0 + dh10 * m0 + dh01 * p1 + dh11 * m1) * inv;
  }
}

const m9Profile = {
  clips, idle: IDLE, contactTime: bayonetContactTime, catchTimes: drawCatchTimes,
  catchCue: 'm9Catch', fidgetLoop: m9Loop, spinTrailMax: .66
};

export function createBayonetMotion(play = () => {}, profile = m9Profile) {
  const loop = profile.fidgetLoop;
  const {clips: timeline, contactTime: contactTimes, catchTimes} = profile;
  let video=false, idle=profile.idle;
  const position = new Vector3();
  const rotation = new Quaternion();
  const spin = new Quaternion();
  const _euler = new Euler(0, 0, 0, 'YXZ');

  const pose = new Float64Array(CHANNELS);
  const vel = new Float64Array(CHANNELS);
  const rawPose = new Float64Array(CHANNELS);
  const rawVel = new Float64Array(CHANNELS);
  const offX = new Float64Array(CHANNELS);
  const offV = new Float64Array(CHANNELS);

  const secondary = {
    reboundZ: 0,
    reboundVel: 0,
    reboundRoll: 0,
    trailIntensity: 0,
    spinSpeed: 0
  };

  let clip = null, clipName = '', time = 0, section = 0, springOmega = 48;
  let visible = false, inspectAlt = false, comboStep = 0, comboWindow = 0;
  let extraTurn = false;
  let reverse = false, lastSwing = Infinity;
  let contactAt = 0, contactFrame = false, quickGrip = false, impact = 0, firstFrame = 0;

  function begin(name, blendHalfLife = 0.068) {
    extraTurn = false;
    contactAt = 0;
    firstFrame = 0;
    quickGrip = false;
    const nextClip = (video && videoClips[name]) || timeline[name];
    if (!nextClip) return;
    evalClipAt(nextClip, 0, 0, rawPose, rawVel);

    if (blendHalfLife > 0.001) {
      springOmega = 4.0 / blendHalfLife;
      for (let i = 0; i < CHANNELS; i++) {
        const cur = ROT_MASK[i] ? rawPose[i] + wrapPi(pose[i] - rawPose[i]) : pose[i];
        offX[i] = cur - rawPose[i];
        offV[i] = vel[i] - rawVel[i];
        pose[i] = cur;
      }
    } else {
      offX.fill(0);
      offV.fill(0);
      for (let i = 0; i < CHANNELS; i++) {
        pose[i] = rawPose[i];
        vel[i] = rawVel[i];
      }
    }
    clip = nextClip;
    clipName = name;
    time = 0;
    section = 0;
    if (nextClip[0]?.cue) play(nextClip[0].cue, nextClip[0].volume);
  }

  function syncOutputs() {
    position.set(pose[0], pose[1], pose[2]);
    _euler.set(pose[3], pose[4], pose[5], 'YXZ');
    rotation.setFromEuler(_euler);
    _euler.set(pose[6], pose[7], pose[8], 'YXZ');
    spin.setFromEuler(_euler);
  }

  function reset() {
    clip = null;
    clipName = '';
    time = section = contactAt = impact = 0;
    visible = reverse = contactFrame = quickGrip = false;
    comboStep = comboWindow = 0;
    lastSwing = Infinity;
    pose.set(idle.subarray(1, CHANNELS + 1));
    rawPose.set(idle.subarray(1, CHANNELS + 1));
    vel.fill(0);
    rawVel.fill(0);
    offX.fill(0);
    offV.fill(0);
    secondary.reboundZ = 0;
    secondary.reboundVel = 0;
    secondary.reboundRoll = 0;
    secondary.trailIntensity = 0;
    secondary.spinSpeed = 0;
    syncOutputs();
  }

  function equip() {
    const wasVisible = visible;
    contactAt = 0;
    contactFrame = quickGrip = reverse = false;
    impact = 0;
    lastSwing = Infinity;
    visible = true;
    begin('equip', wasVisible ? 0.085 : 0);
    syncOutputs();
  }

  function holster() {
    if (!visible || clipName === 'holster') return;
    impact = 0;
    begin('holster', 0.065);
  }

  function fidget() {
    if (!visible || clipName === 'holster') return;
    if (contactAt) return;
    // Queue just one more revolution, preserving the current direction and grip.
    if (loop && clipName.startsWith('fidget') && time < loop.start + loop.period) {
      extraTurn = true;
      return;
    }
    if ((clipName === 'light' || clipName === 'backhand' || clipName === 'heavy') && time < 0.16) return;
    if (clipName.startsWith('fidget') && time < 0.10) return;
    if (comboWindow <= 0) comboStep = 0;
    const names = ['fidget1', 'fidget2', 'fidget3'];
    const pick = names[comboStep % names.length];
    comboStep = (comboStep + 1) % names.length;
    comboWindow = 1.15;
    begin(pick, clip ? 0.094 : 0.066);
    return true;
  }

  function inspect() {
    if (!visible || clipName === 'holster') return;
    if (contactAt) return;
    if ((clipName === 'light' || clipName === 'backhand' || clipName === 'heavy') && time < 0.16) return;
    if (video) {
      if (clipName==='inspect' && time<.38) return;
      begin('inspect',clip ? .19 : .075);
      return true;
    }
    if (profile === m9Profile && clipName.startsWith('fidget')) return fidget();
    if (clipName === 'inspect' || clipName === 'rareInspect') return fidget();
    const rare = inspectAlt;
    inspectAlt = !inspectAlt;
    // Blend immediately from the live pose, including unfinished draws and fidgets.
    begin(rare ? 'rareInspect' : 'inspect', clip ? 0.11 : 0.075);
    return true;
  }

  function attack(kind, frameTime = 0) {
    if (!visible) visible = true;
    if (lastSwing > 0.85) reverse = false;
    const catchT = video && clipName==='equip' ? videoCatchTime : catchTimes[clipName];
    const grip = Boolean(catchT && time < catchT);
    const nextName = kind === 'heavy' ? 'heavy' : reverse ? 'backhand' : 'light';
    begin(nextName, grip ? quickGripTime : kind === 'heavy' ? 0.052 : 0.045);
    quickGrip = grip;
    reverse = kind === 'light' && !reverse;
    lastSwing = 0;
    contactAt = contactTimes[kind === 'heavy' ? 'heavy' : 'light'];
    // match schedules contact from the current simulation tick. Don't advance
    // the blade or play its air cue for time already spent on the previous pose.
    firstFrame = frameTime;
  }

  function contact(kind) {
    if (!contactAt && clipName !== 'light' && clipName !== 'backhand' && clipName !== 'heavy') return;
    if (contactAt) {
      time = contactAt;
      contactAt = 0;
      contactFrame = true;
    }
    if (kind === 'wall') {
      impact = 1;
      secondary.reboundVel += 0.36;
      secondary.reboundRoll += (reverse ? -1 : 1) * 0.15;
    } else if (kind === 'flesh') {
      impact = 0.48;
      secondary.reboundVel += 0.20;
      secondary.reboundRoll += (reverse ? -1 : 1) * 0.08;
    }
  }

  function update(dt) {
    if (!visible) return;
    dt = Math.max(0, Math.min(dt, 0.1));
    lastSwing += dt;
    impact *= Math.exp(-dt * 17);
    if (comboWindow > 0) comboWindow = Math.max(0, comboWindow - dt);

    if (clip) {
      const clipStep=Math.max(0,dt-firstFrame);
      firstFrame=0;
      if (!contactFrame) time = contactAt ? Math.min(time + clipStep, contactAt - 1e-6) : time + clipStep;
      if (extraTurn && time >= loop.start + loop.period) {
        time -= loop.period;
        extraTurn = false;
        section = clip.findIndex(frame => frame[0] === loop.start);
        play(loop.cue, loop.volume ?? clip[section + 2].volume);
      }
      contactFrame = false;
      if (quickGrip && time >= quickGripTime) {
        quickGrip = false;
        secondary.reboundVel += 0.14;
        if (!video && profile.catchCue) play(profile.catchCue, .72);
      }
      while (section + 1 < clip.length && time >= clip[section + 1][0]) {
        section++;
        const frame = clip[section];
        if (frame.cue) play(frame.cue, frame.volume);
      }
      if (!clip[section + 1]) {
        if (clipName === 'holster') {
          reset();
          return;
        }
        clip = null;
        clipName = '';
        for (let i = 0; i < CHANNELS; i++) {
          if (ROT_MASK[i]) pose[i] = wrapPi(pose[i]);
        }
        rawPose.set(idle.subarray(1, CHANNELS + 1));
        rawVel.fill(0);
        for (let i = 0; i < CHANNELS; i++) {
          offX[i] = ROT_MASK[i] ? wrapPi(pose[i] - rawPose[i]) : pose[i] - rawPose[i];
          offV[i] = vel[i];
        }
        springOmega = 42;
      } else {
        evalClipAt(clip, time, section, rawPose, rawVel);
      }
    } else {
      rawPose.set(idle.subarray(1, CHANNELS + 1));
      rawVel.fill(0);
    }

    // C1 critically-damped spring inertialization
    const w = springOmega;
    const exp = Math.exp(-w * dt);
    for (let i = 0; i < CHANNELS; i++) {
      const x0 = offX[i], v0 = offV[i];
      const b = v0 + w * x0;
      const nx = (x0 + b * dt) * exp;
      const nv = (v0 - b * w * dt) * exp;
      offX[i] = Math.abs(nx) < 1e-6 && Math.abs(nv) < 1e-5 ? 0 : nx;
      offV[i] = offX[i] === 0 ? 0 : nv;
      pose[i] = rawPose[i] + offX[i];
      vel[i] = rawVel[i] + offV[i];
    }

    // Secondary impact rebound & cold-steel motion-ribbon envelope
    const rebDecay = Math.exp(-dt * 26);
    secondary.reboundZ = (secondary.reboundZ + secondary.reboundVel * dt) * rebDecay;
    secondary.reboundVel = (secondary.reboundVel - secondary.reboundZ * 420 * dt) * rebDecay;
    secondary.reboundRoll *= rebDecay;

    const spinMag = Math.hypot(vel[6], vel[7], vel[8] * 0.65);
    secondary.spinSpeed = secondary.spinSpeed * Math.exp(-dt * 14) + spinMag * (1 - Math.exp(-dt * 14));
    const slashActive = clipName === 'light' || clipName === 'backhand' || clipName === 'heavy';
    const spinCap = profile.spinTrailMax ?? .28;
    const spinFloor = profile.spinTrailMax ? 4.2 : 9.0;
    const wantTrail = slashActive
      ? Math.min(0.88, Math.hypot(vel[0], vel[1], vel[2]) * 0.42 + spinMag * 0.05)
      : Math.max(0, Math.min(spinCap, (spinMag - spinFloor) * (profile.spinTrailMax ? 0.075 : 0.025)));
    secondary.trailIntensity += (wantTrail * (profile.trailStrength??1) - secondary.trailIntensity) * (1 - Math.exp(-dt * 28));

    syncOutputs();
  }

  reset();
  return {
    position,
    rotation,
    spin,
    secondary,
    get videoStyle() { return video; },
    setM9Style(style) {
      if(profile!==m9Profile || video===(style==='video'))return false;
      video=style==='video';
      idle=video ? videoIdle : profile.idle;
      if(!visible)reset();
      else if(!contactAt && clipName!=='holster'){
        // Return to the new grip from the live pose without a second draw.
        clip=null;clipName='';extraTurn=false;
        springOmega=32;
        for(let i=0;i<CHANNELS;i++){
          const delta=pose[i]-idle[i+1];
          offX[i]=ROT_MASK[i]?wrapPi(delta):delta;
          offV[i]=vel[i];
        }
      }
      return true;
    },
    get visible() { return visible; },
    get knifeLift() { return pose[9]; },
    get fingerOpen() { return pose[10]; },
    get thumbOpen() { return pose[11]; },
    get grip() { return Math.max(0, -pose[10]); },
    get support() { return pose[12]; },
    get camKick() { return pose[13]; },
    get impact() { return impact; },
    get activeGuard() {
      return clipName === 'equip' || clipName === 'inspect' ||
        clipName === 'rareInspect' || clipName.startsWith('fidget') || clipName === 'heavy' ? 1 : 0;
    },
    reset,
    equip,
    holster,
    inspect,
    fidget,
    flourish() { return fidget(); },
    attack,
    contact,
    update
  };
}
