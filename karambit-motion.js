// First-person karambit motion. The ring stays fixed to the index finger.
import * as T from './three.module.js';

const tau = 2 * Math.PI;
const deg2rad = Math.PI / 180;
const rad2deg = 180 / Math.PI;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

const smoothStep = t => t * t * (3 - 2 * t);

// --- Exposed Tunable Config & Debug Controls ---
export const KARAMBIT_INSPECT_CONFIG = {
  introDur: 5 / 30, // First grip at 9/30, the same deadline as each repeating turn.
  outroDur: 10 / 30,         // Outro natural catch -> Idle
  // Inspect-only timing preserves the combat contact frames.
  inspectSpeed: 1,
  loopMode: 'single',       // 'loop' (continuous complex flourish + fast spin) | 'single' (play 1 cycle then Outro)
  loopWrapTime: (29 - 15) / 30,
  slowMo: false,          // 0.2x slow-motion toggle
  slowMoScale: 0.2,
  paused: false,          // Pause playback for frame-by-frame inspection
  showGizmos: false,      // SpinPivot & spinAxis viewport gizmos + Debug Panel
  showTrail: true         // Toggle blade trail VFX (set false to audit pure hand+knife motion!)
};

// 30 fps reference. Add 147 to these local keys for the source frame.
// Frames 15-28 play once, then 29-84 repeat. Positions are
// ring coordinates in the 16:9 viewport, measured from the top left.
// Roll steers the hand in screen space, twist turns it palm-up, yaw tilts the
// rotation plane. Spin is continuous in the hand's frame, including palm flips.
function inspectKey(frame, phase, x, y, roll, twist, yaw, spin, open, thumb, cue, tangent) {
  // Stay on the idle plane (hipZ = -.585, 48 degree vertical FOV).
  // Leave space for the outer arc at the right and bottom edges.
  const height = 2 * .585 * Math.tan(24 * deg2rad);
  return {
    time: (frame - 15) / 30, refTime: (frame + 147) / 30, phase,
    armPos: [(x - .5) * .82 * height * 16 / 9 - .098, (.52 - y) * height + .142, 0],
    armRot: [0, 0, (x - .76) * 1.6],
    wristRot: [twist * deg2rad, yaw * deg2rad, roll * deg2rad],
    fingers: [0, open, open * .96, open * .9, thumb],
    pivotPos: [0, 0, 0], spinAxis: [0, 0, 1], unwrappedSpinAngle: spin,
    inTangent: tangent, outTangent: tangent, cue, volume: .78
  };
}

export const KARAMBIT_KEYFRAMES = [
  // Open the palm, sweep across it and close briefly before the repeating figure.
  inspectKey(15, '向左探腕',    .706, .680,  -73,  146,   20,   74, 0.70, 0.72, 'clawLift', 820),
  inspectKey(16, '掌心外翻',    .687, .655,  -67,  170,   15,  119, 0.84, 0.88, null),
  inspectKey(17, '挑起',        .700, .578,  -72,  178,   18,  205, 0.98, 1.00),
  inspectKey(19, '越掌',        .705, .590,  -76,  179,   13,  331, 1.00, 1.00, 'clawGrip'),
  inspectKey(21, '扣指',        .732, .616, -112,  166,    7,  360, 0.15, 0.30, null, 0),
  inspectKey(23, '短停',        .741, .646, -114,  166,    8,  360, 0.02, 0.12, null, 0),
  inspectKey(25, '沉腕',        .722, .734,  -97,  150,    8,  360, 0.08, 0.23, null, 0),
  inspectKey(27, '送掌',        .654, .636, -106,  154,    4,  369, 0.86, 0.84),
  inspectKey(29, '上翻',        .681, .580, -113,  160,    3,  513, 1.00, 1.00, 'clawFlip', 1710),
  inspectKey(31, '绕向右侧',    .736, .600, -110,  158,    3,  549, 0.82, 0.85),
  inspectKey(33, '右下回落',    .803, .722,  -95,  163,   11,  680, 0.43, 0.62),
  inspectKey(36, '收指蓄势',    .840, .772,  -88,  170,    9,  699, 0.22, 0.45, null, 0),
  inspectKey(38, '向外展开',    .872, .716,  -84,  173,    6,  665, 0.26, 0.58),
  inspectKey(40, '提腕',        .819, .506,  -78,  165,    6,  599, 0.26, 0.74, 'clawReverse'),
  inspectKey(41, '反向起弧',    .759, .558,  -55,  163,   18,  532, 0.30, 0.66),
  inspectKey(43, '横扫左侧',    .729, .674,  -47,  156,   24,  499, 0.31, 0.54),
  inspectKey(45, '绕过下缘',    .756, .680,  -48,  155,   24,  398, 0.32, 0.50),
  inspectKey(46, '向右上挑',    .775, .657,  -60,  157,   11,  363, 0.24, 0.45),
  inspectKey(47, '立起',        .787, .600,  -69,  149,   16,  245, 0.18, 0.42, null),
  inspectKey(49, '悬停',        .812, .585,  -87,  135,    0,  225, 0.27, 0.55, null, 0),
  inspectKey(50, '松开拇指',    .821, .615,  -81,  113,  -10,  245, 0.42, 0.66, 'clawSweep'),
  inspectKey(51, '翻转手腕',    .828, .660,  -72,   84,  -19,  281, 0.62, 0.77),
  inspectKey(53, '下摆',        .821, .726,  -53,   28,    9,  310, 0.89, 0.95),
  inspectKey(55, '掌下带回',    .853, .726,  -44,    3,    7,  309, 1.00, 1.00, null),
  inspectKey(57, '翻至手背',    .843, .611,  -48,  -20,    7,  439, 1.00, 1.00, 'clawRoll'),
  inspectKey(59, '快转一',      .816, .569,  -45,  -27,    1,  484, 1.00, 1.00),
  inspectKey(61, '扫过左缘',    .761, .615,  -46,  -25,    0,  621, 1.00, 1.00),
  inspectKey(63, '掠过掌后',    .753, .627,  -43,  -28,   -1,  747, 1.00, 1.00, null),
  inspectKey(65, '快转二',      .762, .615,  -43,  -23,   -5,  807, 1.00, 1.00),
  inspectKey(68, '向左展开',    .778, .605,  -44,  -25,    1,  917, 1.00, 1.00),
  inspectKey(70, '掠过掌后',    .763, .611,  -45,  -24,   -3, 1084, 1.00, 1.00, null),
  inspectKey(72, '快转三',      .756, .574,  -45,  -24,    1, 1206, 1.00, 1.00),
  inspectKey(74, '压腕',        .724, .595,  -42,  -22,    1, 1270, 1.00, 1.00),
  inspectKey(76, '手背平推',    .720, .662,  -28,  -28,    1, 1433, 1.00, 1.00),
  inspectKey(79, '指间停刀',    .689, .694,  -19,  -18,    2, 1450, 1.00, 1.00, null, 0),
  inspectKey(81, '回摆',        .708, .633,  -15,  -18,    1, 1454, 1.00, 1.00, null, 0),
  inspectKey(83, '收腕翻掌',    .718, .620,  -50,   70,    8, 1436, 0.91, 0.98),
  inspectKey(84, '掌心接转',    .657, .641,  -95,  127,   18, 1478, 0.97, 1.00),
  inspectKey(85, '上翻',        .681, .580, -113,  160,    3, 1593, 1.00, 1.00, null, 1710)
];

// A second F keeps the palm open at frame 19. Bridge back to frame 15
// one revolution ahead, then replay the actual opening flick.
const openingCatch = KARAMBIT_KEYFRAMES[3].time;
const openingPeriod = 9/30;
const openingBridge = [
  ...KARAMBIT_KEYFRAMES.slice(0,4),
  inspectKey(21,'绕掌',.724,.626,-84,170,9,372,.96,.98,null,560),
  inspectKey(23,'回挑',.709,.673,-75,149,18,412,.76,.79,null,660),
  {...KARAMBIT_KEYFRAMES[0], time:openingPeriod, unwrappedSpinAngle:434}
];

// 30 fps, relative to 13.700 s. The ring is the origin of the hand and blade.
// Keep turns unwrapped. Frames 10 and 21 meet at the same grip for repeated input.
function ringKey(frame, phase, x, y, depth, roll, twist, yaw, spin, open, thumb, cue, tangent) {
  const k=inspectKey(frame+15, phase, x,y,roll,twist,yaw,spin,open,thumb,cue,tangent);
  const height=2*(.585-depth)*Math.tan(24*deg2rad);
  k.armPos=[(x-.5)*height*16/9-.098, (.5-y)*height+.142, depth];
  k.armRot=[0,0,frame===0||frame===136 ? 0 : (x-.68)*.85];
  k.refTime=13.7+k.time;
  k.volume=.68;
  return k;
}
const ringTurnStart=10/30, ringTurnEnd=21/30, ringCatchStart=17/30;
const ringTurnDur=ringTurnEnd-ringTurnStart;
// Closed C-infinity periodic spin orbit for smooth single-turn & continuous F-spam spinning.
function ringOrbit(u) {
  const th = tau * u;
  const s = Math.sin(th), c = 1 - Math.cos(th);
  return {
    x: .720 + .015 * s + .004 * c,
    y: .620 - .022 * c - .008 * s,
    depth: .046 + .007 * c,
    roll: -106 - 2.5 * c - 1.5 * s,
    twist: 164 + 2.5 * c + 1.0 * s,
    yaw: 14 + 2.0 * c + 1.0 * s,
    spin: 60 + 360 * u + 4 * s,
    spinVel: (360 + 4 * tau * Math.cos(th)) / ringTurnDur,
    open: .93 + .035 * c,
    thumb: .97 + .015 * c
  };
}
function ringOrbitKey(frame, phase, cue = null) {
  const o = ringOrbit((frame - 10) / 11);
  return ringKey(frame, phase, o.x, o.y, o.depth, o.roll, o.twist, o.yaw, o.spin, o.open, o.thumb, cue, o.spinVel);
}
// Match the orbit's velocity on the two adjoining keyframed segments. A
// Catmull-Rom chord across the turn would brake the wrist at entry and catch.
function orbitTangent(frame) {
  const before=ringOrbitKey(frame-.01), after=ringOrbitKey(frame+.01);
  const tangent={};
  for(const channel of ['armPos','armRot','wristRot','fingers']){
    tangent[channel]=after[channel].map((v,i)=>(v-before[channel][i])/(after.time-before.time));
  }
  return tangent;
}
const launchSlope=orbitTangent(10), catchSlope=orbitTangent(17);
const ringInspect=[
  ringKey(0,'反握',.606,.773,0,0,0,0,0,0,0,null,0),
  ringKey(4,'沉腕',.624,.778,.014,-36,56,8,2,.28,.36,null,40),
  ringKey(7,'翻掌',.682,.690,.032,-82,130,12,18,.72,.82,'ringLift',360),
  ringOrbitKey(10,'露环'),
  ringOrbitKey(12,'左摆'),
  ringOrbitKey(13,'绕指','ringFlick'),
  ringOrbitKey(15,'挑起'),
  ringOrbitKey(17,'过掌'),
  ringKey(19,'回勾',.710,.614,.052,-106,165,14,338,.80,.86,null,460),
  ringKey(21,'接柄',.715,.622,.056,-105,165,11,356,.38,.52,null,140),
  ringKey(23,'扣指',.714,.612,.066,-104,166,7,360,.03,.26,'ringClose',0),
  ringKey(27,'提腕',.726,.495,.105,-105,169,4,360,.02,.19,null,0),
  ringKey(34,'展刃',.724,.412,.166,-109,179,5,360,0,.18,null,0),
  ringKey(43,'迎光',.704,.381,.204,-118,182,4,360,.03,.20,null,0),
  ringKey(55,'亮刃',.711,.397,.256,-124,171,7,360,.02,.19,null,0),
  ringKey(88,'悬停',.715,.388,.253,-123,173,6,360,.01,.18,null,0),
  ringKey(101,'回腕',.712,.389,.19,-115,188,12,360,.03,.24,null,0),
  ringKey(107,'松指',.741,.56,.064,-96,165,11,360,.60,.86,null,0),
  ringKey(112,'外送',.770,.588,.018,-79,101,9,366,.97,.96),
  ringKey(115,'过指',.766,.546,.018,-50,47,5,412,1,.94,null),
  ringKey(118,'抛向左上',.745,.548,.018,-32,9,4,520,.97,.92),
  ringKey(121,'下旋',.742,.588,.022,-21,-7,-2,636,.95,.88,'ringOut'),
  ringKey(125,'接回',.712,.634,.014,-13,-4,1,706,.64,.54),
  ringKey(130,'落掌',.617,.782,.003,1,2,0,720,.02,.07,'ringCatch',0),
  ringKey(136,'反握',.606,.773,0,0,0,0,720,0,0,null,0)
];

export const karambitContactTime = { light: .105, heavy: .162 };

// Non-inspect clips (CS2 classic draw, F-R-F-R fidget spins, light/backhand/heavy attacks, holster)
// Channels (10): [x, y, z, pitch, yaw, roll, ringZ(rad), fingerOpen, thumbOpen, camKick]
const idle = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// Frames 336–346. The ring leads the palm, followed by a short wrist rebound.
const drawCatchTime = 10 / 30;
const reverseGrip = new T.Quaternion().setFromEuler(new T.Euler(3.70,-.14,-2.51,'ZYX'));
const quickGripTime = .027;
const key = (time, pose = idle, cue = '', volume = .75) => ({ time, pose, cue, volume });

const clips = {
  // 7.47–8.20 s, first lift edge-on, wrist pitches out then rolls into a reverse catch.
  ringDraw: [
    key(0,    [.144,-.056,-.015,-.40,-.28,-.93,-.96,.8,.87,0]),
    key(.091, [.159,.067,-.018,-.30,.14,-.63,-.57,.96,.94,0]),
    key(.157, [.13,.128,-.011,-.37,.19,-.56,1.77,1,.97,0]),
    key(.221, [.097,.131,.013,-.39,.20,-.48,2.46,1,.9,0],'ringDraw',.93),
    key(.303, [.133,.105,.01,-.24,.22,-.26,4.44,.96,.88,0]),
    key(.391, [.141,.092,-.02,-.25,.14,-.18,5.80,.85,.83,0]),
    key(.484, [.098,.048,-.01,-.13,.08,-.10,6.18,.50,.53,0]),
    key(.60,  [-.006,-.011,.009,.05,.02,.04,tau+.07,0,0,.68],'ringGrip',.96),
    key(.75,  [0,0,0,0,0,0,tau,0,0,0])
  ],
  draw: [
    key(0,    [-.139,-.215,.02,-.4,-.23,.68,-tau,1,.86,0]),
    key(2/30, [-.092,-.112,.012,-.17,-.12,.51,-5.93,1,.98,0],'clawPull',.83),
    key(4/30, [-.042,-.016,0,.04,.03,.37,-4.75,1,1,0]),
    key(6/30, [-.016,.018,-.012,.12,.13,.22,-3.03,1,.95,0]),
    key(7/30, [-.006,.012,-.01,.10,.10,.13,-2.04,.93,.89,0],'clawCatch',.86),
    key(9/30, [ .004,-.004,.002,.02,.03,-.03,-.26,.31,.24,0]),
    key(drawCatchTime, [0,-.009,.005,-.04,-.02,-.05,.045,0,0,.54]),
    key(.414, [0,.002,0,.01,0,.012,0,0,0,-.09]),
    key(.52, idle)
  ],
  holster: [
    key(0,    idle),
    key(.080, [ .018, -.035,  .024, -.16, -.12,  .14,  .35, .25, .20, 0]),
    key(.240, [-.075, -.220,  .095, -.52, -.34,  .46,  1.45, .60, .55, 0])
  ],
  // At .20 the open palm can carry an extra 240 ms turn before closing.
  clawSpin: [
    key(0,idle),
    key(.04,[-.012,.018,0,0,.04,-.06,tau/12,.68,.7,0],'clawFlip',.72),
    key(.08,[-.024,.038,0,0,.08,-.12,tau/4,1,1,0]),
    key(.12,[-.036,.058,0,0,.12,-.18,tau*5/12,1,1,0]),
    key(.20,[-.024,.072,0,0,.08,-.12,tau*.75,1,1,0]),
    key(.24,[-.006,.016,0,0,.02,-.03,tau*.96,.46,.44,0],'clawCatch',.74),
    key(.30,[.002,-.009,0,0,-.01,.01,tau+.05,0,0,.55]),
    key(.42,[0,0,0,0,0,0,tau,0,0,0])
  ],
  spinA: [
    key(0,    idle),
    key(.062, [-.014,  .044, -.022, -.12,  .14, -.16, -.96,      .94, .88,  0], 'karambitFlick', .74),
    key(.178, [-.028,  .078, -.038, -.18,  .22, -.24, -3.78,     .98, .90,  0], 'karambitSpin', .72),
    key(.290, [-.012,  .036, -.018, -.04,  .08, -.04, -6.04,     .38, .22,  0]),
    key(.342, [ .008, -.015,  .010,  .08, -.04,  .09, -tau+.13,  .00, .00, .82], 'karambitCatch', .62),
    key(.405, [-.002,  .004, -.002, -.02,  .01, -.03, -tau-.02,  .00, .02, -.16]),
    key(.460, [0, 0, 0, 0, 0, 0, -tau, 0, 0, 0])
  ],
  spinB: [
    key(0,    idle),
    key(.066, [ .016,  .042, -.020, -.10, -.12,  .18,  .98,      .92, .86,  0], 'karambitFlick', .72),
    key(.188, [-.020,  .080, -.038, -.16,  .20, -.18,  3.86,     .98, .90,  0], 'karambitSpin', .74),
    key(.305, [-.010,  .034, -.016, -.04,  .06,  .04,  6.06,     .36, .20,  0]),
    key(.358, [ .006, -.015,  .010,  .08, -.03, -.08,  tau-.13,  .00, .00, .82], 'karambitCatch', .65),
    key(.422, [-.002,  .004, -.002, -.02,  .01,  .02,  tau+.02,  .00, .02, -.16]),
    key(.480, [0, 0, 0, 0, 0, 0, tau, 0, 0, 0])
  ],
  // Recorded attacks use the same contact clock as the other style. Start
  // the swish on the wind-up so its peak lands on contact, not after it.
  clawLight: [
    key(0, idle),
    key(.021,[.019,.008,.01,-.08,-.14,-.11,0,0,0,-.1],'clawLightAir',.84),
    key(karambitContactTime.light,[-.277,-.01,-.088,.13,.42,.35,0,0,0,.82]),
    key(.184,[-.38,-.049,-.057,.22,.58,.57,0,0,0,-.19]),
    key(.294,[-.108,-.035,.01,.06,.17,.15,0,0,0,0]),
    key(.38,idle)
  ],
  clawBack: [
    key(0,idle),
    key(.032,[-.146,-.055,.01,.07,.26,.24,0,0,0,-.12],'clawBackCut',.84),
    key(karambitContactTime.light,[-.108,.038,-.103,-.16,-.43,-.39,0,0,0,.78]),
    key(.195,[.006,.124,-.072,-.28,-.48,-.59,0,0,0,-.22]),
    key(.284,[.013,.032,-.017,-.11,-.22,-.24,0,0,0,0]),
    key(.38,idle)
  ],
  clawHeavy: [
    key(0,idle),
    key(.071,[.016,.074,.026,-.34,-.14,-.33,0,.1,.12,-.31],'clawHeavyAir',.92),
    key(karambitContactTime.heavy,[-.284,.032,-.166,.22,.37,.46,0,0,0,1.14]),
    key(.30,[-.422,-.051,-.083,.28,.59,.55,0,0,0,-.24]),
    key(.397,[-.394,-.062,-.034,.24,.45,.48,0,0,0,0],'clawReturn',.75),
    key(.49,[-.228,.005,-.012,.08,.22,.35,-2.68,1,.95,0]),
    key(.573,[-.044,.027,0,-.08,.07,.17,-5.34,.83,.86,0],'clawCatch',.69),
    key(.65,[0,-.01,.004,.04,.01,-.03,-tau-.04,0,0,.47]),
    key(.764,[0,0,0,0,0,0,-tau,0,0,0])
  ],
  light: [
    key(0,    idle),
    key(.042, [ .056,  .024,  .024, -.14, -.26, -.22, -.12, .04, .04, -.20]),
    key(karambitContactTime.light, [-.178, .022, -.108, .16, .56, .42, .18, 0, 0, .86], 'karambitCut', .86),
    key(.178, [-.212, -.024, -.072,  .24,  .68,  .52,  .22, 0, 0, -.24]),
    key(.275, [-.062, -.014,  .006,  .08,  .22,  .16,  .05, 0, 0,  .00]),
    key(.360, idle)
  ],
  backhand: [
    key(0,    idle),
    key(.044, [-.098, -.018,  .022,  .14,  .34,  .26,  .12, .04, .04, -.18]),
    key(karambitContactTime.light, [ .072, .052, -.096, -.16, -.48, -.34, -.16, 0, 0, .84], 'karambitCut', .86),
    key(.180, [ .104,  .032, -.060, -.20, -.58, -.42, -.18, 0, 0, -.22]),
    key(.278, [ .032, -.008,  .006, -.06, -.18, -.12, -.04, 0, 0,  .00]),
    key(.360, idle)
  ],
  heavy: [
    key(0,    idle),
    key(.088, [ .016,  .086,  .048, -.38, -.18, -.34, -.32, .20, .16, -.35], 'karambitSpin', .76),
    key(karambitContactTime.heavy, [-.095, .022, -.165, .34, .32, .38, .18, 0, 0, 1.38], 'karambitCut', .94),
    key(.240, [-.122, -.018, -.132,  .38,  .42,  .44,  .24, 0, 0, -.32]),
    key(.415, [-.038, -.012, -.024,  .12,  .16,  .14,  .04, 0, 0,  .00]),
    key(.670, idle)
  ]
};

function sampleClip(clip, i, time, outPose, outVel) {
  const a = clip[i], b = clip[i + 1];
  const before = clip[i - 1] ?? a;
  const after = clip[i + 2] ?? b;
  const duration = Math.max(1e-5, b.time - a.time);
  const t = clamp01((time - a.time) / duration), t2 = t * t, t3 = t2 * t;
  for (let j = 0; j < outPose.length; j++) {
    const from = a.pose[j] ?? 0, to = b.pose[j] ?? 0;
    const prev = before.pose[j] ?? 0, next = after.pose[j] ?? 0;
    const m0 = before === a ? (clip === clips.draw ? (to - from) * 1.15 : 0) : (to - prev) / (b.time - before.time) * duration;
    const m1 = after === b ? 0 : (next - from) / (after.time - a.time) * duration;
    outPose[j] = (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * to + (t3 - t2) * m1;
    outVel[j] = ((6 * t2 - 6 * t) * (from - to) + (3 * t2 - 4 * t + 1) * m0 + (3 * t2 - 2 * t) * m1) / duration;
  }
}

// Zero-GC scratch quaternion / vector helpers
const _eul = new T.Euler(0, 0, 0, 'YXZ');
const _qA = new T.Quaternion();
const _qB = new T.Quaternion();
const _qTmp = new T.Quaternion();
const _qErr = new T.Quaternion();
const _axisTmp = new T.Vector3();
const _vA = new T.Vector3();
const _vB = new T.Vector3();

function eulerArrToQuat(arr, target) {
  _eul.set(arr[0], arr[1], arr[2], 'YXZ');
  return target.setFromEuler(_eul);
}

function quatToRotVec(q, out) {
  const w = T.MathUtils.clamp(q.w, -1, 1);
  const sign = w < 0 ? -1 : 1;
  const qw = w * sign, qx = q.x * sign, qy = q.y * sign, qz = q.z * sign;
  const sinHalf = Math.hypot(qx, qy, qz);
  if (sinHalf < 1e-6) {
    out[0] = 2 * qx; out[1] = 2 * qy; out[2] = 2 * qz;
  } else {
    const scale = (2 * Math.atan2(sinHalf, qw)) / sinHalf;
    out[0] = qx * scale; out[1] = qy * scale; out[2] = qz * scale;
  }
}

function rotVecToQuat(rx, ry, rz, target) {
  const angle = Math.hypot(rx, ry, rz);
  if (angle < 1e-6) return target.identity();
  _axisTmp.set(rx / angle, ry / angle, rz / angle);
  return target.setFromAxisAngle(_axisTmp, angle);
}

// Compute automatic Catmull-Rom tangent (deg/s) for unwrappedSpinAngle at keyframe index idx
function autoSpinTangent(kfs, idx) {
  const cur = kfs[idx];
  const prev = kfs[Math.max(0, idx - 1)];
  const next = kfs[Math.min(kfs.length - 1, idx + 1)];
  if (prev === cur) return (next.unwrappedSpinAngle - cur.unwrappedSpinAngle) / Math.max(1e-4, next.time - cur.time);
  if (next === cur) return (cur.unwrappedSpinAngle - prev.unwrappedSpinAngle) / Math.max(1e-4, cur.time - prev.time);
  // Limit slopes at reversals and short pauses so the blade never backs up between keys.
  if (kfs === KARAMBIT_KEYFRAMES || kfs === openingBridge) {
    const incoming = (cur.unwrappedSpinAngle-prev.unwrappedSpinAngle)/(cur.time-prev.time);
    const outgoing = (next.unwrappedSpinAngle-cur.unwrappedSpinAngle)/(next.time-cur.time);
    return incoming*outgoing <= 0 ? 0 : 2*incoming*outgoing/(incoming+outgoing);
  }
  return (next.unwrappedSpinAngle - prev.unwrappedSpinAngle) / Math.max(1e-4, next.time - prev.time);
}

export function createKarambitMotion(emit = () => {}, inspectInset = () => 0) {
  // Exported live evaluated pose channels
  const pose = new Float64Array(idle.length); // [x, y, z, rx, ry, rz, unwrappedSpinRad, avgFinger, thumb, camKick]
  const fingers = new Float64Array(5);        // [index, middle, ring, pinky, thumb]
  const pivotPos = new T.Vector3();
  const handQuat = new T.Quaternion();        // forearm / rig rotation (Quaternion Slerp + inertialized)
  const wristQuat = new T.Quaternion();       // independent wrist rotation (Quaternion Slerp + inertialized)
  const spinQuat = new T.Quaternion();        // SpinPivot rotation from unwrappedSpinAngle around spinAxis
  const spinAxis = new T.Vector3(0, 0, 1);

  // Raw (pre-inertialization) targets
  const raw = new Float64Array(idle.length);
  const rawFingers = new Float64Array(5);
  const rawPivot = new T.Vector3();
  const rawHandQuat = new T.Quaternion();
  const rawWristQuat = new T.Quaternion();
  const rawSpinAxis = new T.Vector3(0, 0, 1);

  // C1 critically-damped inertialization buffers (position, fingers, pivot, unwrappedSpin, handQuat, wristQuat)
  const velocity = new Float64Array(idle.length);
  const offX = new Float64Array(idle.length);
  const offV = new Float64Array(idle.length);
  const fOffX = new Float64Array(5);
  const fOffV = new Float64Array(5);
  const pOffX = new Float64Array(3);
  const pOffV = new Float64Array(3);
  const handRotOffX = new Float64Array(3), handRotOffV = new Float64Array(3);
  const wristRotOffX = new Float64Array(3), wristRotOffV = new Float64Array(3);
  const prevRawHandQ = new T.Quaternion(), prevRawWristQ = new T.Quaternion();
  const handAngVel = new Float64Array(3), wristAngVel = new Float64Array(3);

  let state = 'idle'; // 'idle' | 'equip' | 'inspectIntro' | 'inspectLoop' | 'inspectOutro' | 'attack' | 'holster' | 'spin'
  let phaseLabel = 'IDLE';
  let clip = null, time = 0, section = 0, springOmega = 48;
  let contactAt = 0, contactFrame = false, backhand = false, spinAlt = false, rebound = 0;
  let quickGrip = false;

  // Deterministic inspect timeline trackers
  let introClock = 0, introFrom = null, introDuration = 0;
  let loopTime = 0;         // seconds in KARAMBIT_KEYFRAMES
  let loopCycles = 0;
  let cycleAngleOffsetDeg = 0; // exact integer-turn offset accumulated across loops
  let curSpinVelDegS = 0;
  let lastKfIdx = -1;
  let leftPose = 0, rawLeftPose = 0, outroStartLeftPose = 0;

  // Outro live-pose capture (guarantees smooth exit from ANY live evaluated pose!)
  const outroStartPos = [0, 0, 0];
  const outroStartHandQ = new T.Quaternion();
  const outroStartWristQ = new T.Quaternion();
  const outroStartFingers = new Float64Array(5);
  const outroStartPivot = new T.Vector3();
  let outroStartSpinRad = 0, outroSpinSlope = 0;
  let outroTargetSpinRad = 0;
  let outroTime = 0;

  let ringStyle=false, queuedTurn=false, bridgingOpening=false;
  let extendSpin=false, orbiting=false, spinTurns=0;
  const classicWrap = KARAMBIT_KEYFRAMES.findIndex(k => k.time === KARAMBIT_INSPECT_CONFIG.loopWrapTime);
  // Target the upper knuckle at 85% width, 69% height in the original 16:9 crop.
  const restX = () => ringStyle ? 0 : .237 - inspectInset();
  const restY = () => ringStyle ? 0 : .035;
  function restWrist(q) { return ringStyle ? q.identity() : q.copy(reverseGrip); }
  const frames = () => ringStyle ? ringInspect : KARAMBIT_KEYFRAMES;
  const loopDuration = () => frames().at(-1).time;

  const _rotScratch = [0, 0, 0];

  // Evaluate deterministic keyframe table at t (0 .. loopDuration)
  function evalKeyframesAt(t) {
    const bridging = !ringStyle && bridgingOpening;
    const kfs = bridging ? openingBridge : frames();
    const wrapIndex = ringStyle || bridging ? -1 : classicWrap;
    const lastIdx = kfs.length - 1;
    const maxT = kfs[lastIdx].time;
    const clampedT = T.MathUtils.clamp(t, 0, maxT);
    let i = 0;
    while (i < lastIdx - 1 && clampedT >= kfs[i + 1].time) i++;
    const a = kfs[i], b = kfs[i + 1];

    // Use the exact C-infinity periodic spin orbit across the spinning arc whenever
    // inside the spin segment (10..17) or continuing a queued repeat turn (10..21).
    if (ringStyle && clampedT >= ringTurnStart && (clampedT <= ringCatchStart || (queuedTurn && clampedT <= ringTurnEnd))) {
      const u = clamp01((clampedT - ringTurnStart) / ringTurnDur);
      const o = ringOrbit(u);
      const height = 2 * (.585 - o.depth) * Math.tan(24 * deg2rad);
      raw[0] = (o.x - .5) * height * 16 / 9 - .098;
      raw[1] = (.5 - o.y) * height + .142;
      raw[2] = o.depth;
      _rotScratch[0] = 0; _rotScratch[1] = 0; _rotScratch[2] = (o.x - .68) * .85;
      eulerArrToQuat(_rotScratch, rawHandQuat);
      rawWristQuat.setFromEuler(_eul.set(o.twist * deg2rad, o.yaw * deg2rad, o.roll * deg2rad, 'ZYX'));
      rawFingers[0] = 0;
      rawFingers[1] = clamp01(o.open);
      rawFingers[2] = clamp01(o.open * .96);
      rawFingers[3] = clamp01(o.open * .90);
      rawFingers[4] = clamp01(o.thumb);
      raw[7] = (rawFingers[1] + rawFingers[2] + rawFingers[3]) / 3;
      raw[8] = rawFingers[4];
      raw[9] = 0;
      rawLeftPose = smoothStep(clamp01(clampedT / .26)) * smoothStep(clamp01((maxT - clampedT) / .47));
      rawPivot.set(0, 0, 0);
      rawSpinAxis.set(0, 0, 1);
      curSpinVelDegS = o.spinVel;
      raw[6] = (o.spin + cycleAngleOffsetDeg) * deg2rad;
      phaseLabel = a.phase;
      return i;
    }

    const dur = Math.max(1e-5, b.time - a.time);
    const u = clamp01((clampedT - a.time) / dur);
    const u2 = u * u, u3 = u2 * u;
    const wA = 2 * u3 - 3 * u2 + 1, wB = -2 * u3 + 3 * u2;
    const dA = u3 - 2 * u2 + u, dB = u3 - u2;

    // Use the same time-based tangent at the loop entry and closing pose.
    const cycle = wrapIndex < 0 ? 0 : maxT - kfs[wrapIndex].time;
    const prevA = kfs[i === wrapIndex ? lastIdx - 1 : Math.max(0, i - 1)];
    const wrapsB = wrapIndex >= 0 && (i + 1 === wrapIndex || i + 1 === lastIdx);
    const prevB = wrapsB ? kfs[lastIdx - 1] : a;
    const nextB = kfs[wrapsB ? wrapIndex + 1 : i + 2] ?? b;
    const slopeA = i === 0 ? 0 : dA * dur / (b.time - prevA.time + (i === wrapIndex ? cycle : 0));
    const slopeB = bridging && i+1 === lastIdx ? 0 : dB * dur / (nextB.time - prevB.time + (wrapsB ? cycle : 0));
    const enterOrbit = ringStyle && b.time === ringTurnStart;
    const leaveOrbit = ringStyle && a.time === ringCatchStart;
    const sample = (channel, k) => wA * a[channel][k] + wB * b[channel][k] +
      (leaveOrbit && catchSlope[channel] ? dA * dur * catchSlope[channel][k] : slopeA * (b[channel][k] - prevA[channel][k])) +
      (enterOrbit && launchSlope[channel] ? dB * dur * launchSlope[channel][k] : slopeB * (nextB[channel][k] - prevB[channel][k]));

    for (let k = 0; k < 3; k++) raw[k] = sample('armPos', k);
    // Narrow viewports shift the track sideways, never away from the camera.
    if (!ringStyle) raw[0] -= inspectInset();

    // 2. Forearm rotation via C1 Catmull-Rom -> Quaternion
    for (let k = 0; k < 3; k++) _rotScratch[k] = sample('armRot', k);
    eulerArrToQuat(_rotScratch, rawHandQuat);

    // 3. Independent wrist rotation via C1 Catmull-Rom -> Quaternion
    for (let k = 0; k < 3; k++) _rotScratch[k] = sample('wristRot', k);
    rawWristQuat.setFromEuler(_eul.set(_rotScratch[0], _rotScratch[1], _rotScratch[2], 'ZYX'));

    // 4. Independent fingers[5] via C1 Catmull-Rom
    for (let f = 0; f < 5; f++) rawFingers[f] = clamp01(sample('fingers', f));
    raw[7] = (rawFingers[1] + rawFingers[2] + rawFingers[3]) / 3;
    raw[8] = rawFingers[4];
    // Subtle tactile viewmodel-only micro-kick & left tactical guard hand balance (matches Butterfly Knife!)
    raw[9] = lerp(a.kick ?? 0, b.kick ?? 0, u);
    rawLeftPose = ringStyle ? smoothStep(clamp01(t/.26))*smoothStep(clamp01((maxT-t)/.47))
      : clamp01(lerp(a.leftPose ?? 1, b.leftPose ?? 1, smoothStep(u)));

    // 5. SpinPivot local offset
    rawPivot.set(
      sample('pivotPos', 0),
      sample('pivotPos', 1),
      sample('pivotPos', 2)
    );

    // 6. Local spin axis (smooth C1 blend)
    rawSpinAxis.set(
      sample('spinAxis', 0),
      sample('spinAxis', 1),
      sample('spinAxis', 2)
    ).normalize();

    // 7. Continuous unwrappedSpinAngle via cubic Hermite (NEVER slerped!)
    const m0Deg = (a.outTangent !== null && a.outTangent !== undefined ? a.outTangent : autoSpinTangent(kfs, i)) * dur;
    const m1Deg = (b.inTangent !== null && b.inTangent !== undefined ? b.inTangent : autoSpinTangent(kfs, i + 1)) * dur;
    const p0 = a.unwrappedSpinAngle, p1 = b.unwrappedSpinAngle;
    const angleDeg = wA * p0 + dA * m0Deg + wB * p1 + dB * m1Deg;
    curSpinVelDegS = ((6 * u2 - 6 * u) * (p0 - p1) + (3 * u2 - 4 * u + 1) * m0Deg + (3 * u2 - 2 * u) * m1Deg) / dur;
    raw[6] = (angleDeg + cycleAngleOffsetDeg) * deg2rad;

    phaseLabel = a.phase;
    return i;
  }

  function evalIntro(t) {
    const dur = introDuration;
    const u = clamp01(t / dur);
    const eu = smoothStep(u);
    const k0 = KARAMBIT_KEYFRAMES[0];

    raw[0] = lerp(introFrom?.pose[0] ?? restX(), k0.armPos[0] - inspectInset(), eu);
    raw[1] = lerp(introFrom?.pose[1] ?? restY(), k0.armPos[1], eu);
    raw[2] = lerp(introFrom?.pose[2] ?? 0, k0.armPos[2], eu);

    _qA.identity();
    eulerArrToQuat(k0.armRot, _qB);
    rawHandQuat.copy(introFrom?.handQ ?? _qA).slerp(_qB, eu);

    _qB.setFromEuler(_eul.set(...k0.wristRot, 'ZYX'));
    rawWristQuat.copy(introFrom?.wristQ ?? reverseGrip).slerp(_qB, eu);

    for (let f = 0; f < 5; f++) rawFingers[f] = lerp(introFrom?.fingers[f] ?? 0, k0.fingers[f], eu);
    raw[7] = (rawFingers[1] + rawFingers[2] + rawFingers[3]) / 3;
    raw[8] = rawFingers[4];
    raw[9] = 0;
    rawLeftPose = lerp(introFrom?.left ?? 0, k0.leftPose ?? .85, eu);

    rawPivot.set(
      lerp(0, k0.pivotPos[0], eu),
      lerp(0, k0.pivotPos[1], eu),
      lerp(0, k0.pivotPos[2], eu)
    );
    rawSpinAxis.set(k0.spinAxis[0], k0.spinAxis[1], k0.spinAxis[2]).normalize();

    // Re-enter from the live blade angle, carrying forward speed into the flick.
    const from = (introFrom?.pose[6] ?? 0) * rad2deg;
    const delta = cycleAngleOffsetDeg + k0.unwrappedSpinAngle - from;
    const m0 = T.MathUtils.clamp((introFrom?.velocity[6] ?? 0)*rad2deg*dur, 0, Math.min(2*delta, 2600*dur));
    const m1 = k0.inTangent * dur;
    const u2 = u*u, u3 = u2*u;
    raw[6] = (from + eu*delta + (u3-2*u2+u)*m0 + (u3-u2)*m1)*deg2rad;
    curSpinVelDegS = (6*u*(1-u)*delta + (3*u2-4*u+1)*m0 + (3*u2-2*u)*m1)/dur;
    phaseLabel = '起手抬腕';
    return u >= 1;
  }

  function evalOutro(t) {
    const dur = Math.max(0.18, KARAMBIT_INSPECT_CONFIG.outroDur);
    const u = clamp01(t / dur);
    const eu = smoothStep(u);
    const u2 = u * u, u3 = u2 * u;
    const eSpin = 3 * u2 - 2 * u3 + outroSpinSlope * (u3 - 2 * u2 + u);
    const clampDip = Math.exp(-Math.pow((u - 0.71) / 0.14, 2));

    raw[0] = lerp(outroStartPos[0], restX(), eu);
    raw[1] = lerp(outroStartPos[1], restY(), eu) - clampDip * 0.012;
    raw[2] = lerp(outroStartPos[2], 0, eu);

    _qB.identity();
    rawHandQuat.copy(outroStartHandQ).slerp(_qB, eu);
    rawWristQuat.copy(outroStartWristQ).slerp(restWrist(_qB), eu);

    const fClose = smoothStep(clamp01((u - .36) / .34));
    for (let f = 0; f < 5; f++) rawFingers[f] = lerp(outroStartFingers[f], 0, fClose);
    raw[7] = (rawFingers[1] + rawFingers[2] + rawFingers[3]) / 3;
    raw[8] = rawFingers[4];
    raw[9] = clampDip * 0.45;
    rawLeftPose = lerp(outroStartLeftPose, 0, eu);

    rawPivot.copy(outroStartPivot).lerp(_vA.set(0, 0, 0), eu);
    rawSpinAxis.set(0, 0, 1);

    raw[6] = lerp(outroStartSpinRad, outroTargetSpinRad, eSpin);
    const spinSlope = 6 * u * (1 - u) + outroSpinSlope * (3 * u2 - 4 * u + 1);
    curSpinVelDegS = (outroTargetSpinRad - outroStartSpinRad) * rad2deg * spinSlope / dur;
    phaseLabel = 'OUTRO 收刀回Idle';
    return u >= 1;
  }

  function compose(dt) {
    const w = springOmega;
    const decay = Math.exp(-w * dt);

    for (let j = 0; j < pose.length; j++) {
      const x = offX[j], b = offV[j] + w * x;
      offX[j] = (x + b * dt) * decay;
      offV[j] = (offV[j] - b * w * dt) * decay;
      pose[j] = raw[j] + offX[j];
    }
    for (let f = 0; f < 5; f++) {
      const x = fOffX[f], b = fOffV[f] + w * x;
      fOffX[f] = (x + b * dt) * decay;
      fOffV[f] = (fOffV[f] - b * w * dt) * decay;
      fingers[f] = clamp01(rawFingers[f] + fOffX[f]);
    }
    for (let k = 0; k < 3; k++) {
      const px = pOffX[k], pb = pOffV[k] + w * px;
      pOffX[k] = (px + pb * dt) * decay;
      pOffV[k] = (pOffV[k] - pb * w * dt) * decay;

      const hx = handRotOffX[k], hb = handRotOffV[k] + w * hx;
      handRotOffX[k] = (hx + hb * dt) * decay;
      handRotOffV[k] = (handRotOffV[k] - hb * w * dt) * decay;

      const wx = wristRotOffX[k], wb = wristRotOffV[k] + w * wx;
      wristRotOffX[k] = (wx + wb * dt) * decay;
      wristRotOffV[k] = (wristRotOffV[k] - wb * w * dt) * decay;
    }

    rebound *= Math.exp(-15 * dt);
    pose[2] += rebound;
    pivotPos.set(rawPivot.x + pOffX[0], rawPivot.y + pOffX[1], rawPivot.z + pOffX[2]);

    // Compose final hand & wrist Quaternions with exponential-map inertialization (shortest-arc, zero jump!)
    rotVecToQuat(handRotOffX[0], handRotOffX[1], handRotOffX[2], _qErr);
    handQuat.copy(_qErr).multiply(rawHandQuat).normalize();

    rotVecToQuat(wristRotOffX[0], wristRotOffX[1], wristRotOffX[2], _qErr);
    wristQuat.copy(_qErr).multiply(rawWristQuat).normalize();

    // SpinPivot orientation strictly from unwrappedSpinAngle (pose[6]) around spinAxis!
    const axisAlpha = dt > 0 ? 1 - Math.exp(-24 * dt) : 1;
    spinAxis.lerp(rawSpinAxis, axisAlpha).normalize();
    spinQuat.setFromAxisAngle(spinAxis, pose[6]);
    if (dt > 0) leftPose += (rawLeftPose - leftPose) * (1 - Math.exp(-(ringStyle ? 14 : 18) * dt));
    else if (ringStyle) leftPose=rawLeftPose;
  }

  function snapshotLive() {
    return {
      pose: Float64Array.from(pose),
      velocity: Float64Array.from(velocity, (v, i) => v + offV[i]),
      fingers: Float64Array.from(fingers),
      pivot: pivotPos.clone(),
      handQ: handQuat.clone(),
      wristQ: wristQuat.clone()
    };
  }

  function applyInertialization(snap, transition) {
    const continuing = (ringStyle && state === 'inspectLoop') || state === 'spin' || state === 'inspectIntro' || state === 'inspectOutro';
    if (transition > 0) {
      springOmega = 4 / transition;
      for (let j = 0; j < pose.length; j++) {
        const diff = snap.pose[j] - raw[j];
        offX[j] = j === 6 ? Math.atan2(Math.sin(diff), Math.cos(diff)) : diff;
        // Carry the outgoing movement through a cut. The outro already has a spin tangent.
        offV[j] = continuing && !(j === 6 && state === 'inspectOutro')
          ? snap.velocity[j] - velocity[j] : velocity[j] * .5;
      }
      for (let f = 0; f < 5; f++) { fOffX[f] = snap.fingers[f] - rawFingers[f]; fOffV[f] = 0; }
      pOffX[0] = snap.pivot.x - rawPivot.x; pOffX[1] = snap.pivot.y - rawPivot.y; pOffX[2] = snap.pivot.z - rawPivot.z;
      pOffV.fill(0);

      _qErr.copy(snap.handQ).multiply(_qTmp.copy(rawHandQuat).invert());
      quatToRotVec(_qErr, handRotOffX);
      for (let k = 0; k < 3; k++) handRotOffV[k] = handAngVel[k];

      _qErr.copy(snap.wristQ).multiply(_qTmp.copy(rawWristQuat).invert());
      quatToRotVec(_qErr, wristRotOffX);
      for (let k = 0; k < 3; k++) wristRotOffV[k] = wristAngVel[k];
    } else {
      offX.fill(0); offV.fill(0);
      fOffX.fill(0); fOffV.fill(0);
      pOffX.fill(0); pOffV.fill(0);
      handRotOffX.fill(0); handRotOffV.fill(0);
      wristRotOffX.fill(0); wristRotOffV.fill(0);
    }
    rebound = 0;
    prevRawHandQ.copy(rawHandQuat);
    prevRawWristQ.copy(rawWristQuat);
    compose(0);
  }

  function applyClipRaw() {
    eulerArrToQuat([raw[3], raw[4], raw[5]], rawHandQuat);
    raw[0]+=restX(); raw[1]+=restY();
    restWrist(rawWristQuat);
    rawFingers[0] = 0;
    rawFingers[1] = rawFingers[2] = rawFingers[3] = raw[7];
    rawFingers[4] = raw[8];
    rawPivot.set(0, 0, 0);
    rawSpinAxis.set(0, 0, 1);
    if (state === 'equip') rawLeftPose=1-smoothStep(clamp01((time-.24)/.30));
    else if (state === 'attack') rawLeftPose=ringStyle
      ? (clip === clips.heavy ? .65 : .30) : smoothStep(clamp01((clip.at(-1).time-time)/.18));
    else rawLeftPose=state === 'spin' ? .24 : 0;
  }

  function startClip(name, nextState, transition = .072) {
    const snap = snapshotLive();
    state = nextState;
    phaseLabel = nextState.toUpperCase();
    clip = clips[name];
    time = section = contactAt = 0;
    contactFrame = quickGrip = false;
    KARAMBIT_INSPECT_CONFIG.paused = false;
    sampleClip(clip, 0, 0, raw, velocity);
    applyClipRaw();
    applyInertialization(snap, transition);
  }

  function startInspectIntro(transition = .072) {
    const snap = snapshotLive();
    introFrom = isInspecting() ? snap : null;
    introDuration = Math.max(.04, KARAMBIT_INSPECT_CONFIG.introDur);
    state = 'inspectIntro';
    clip = null;
    contactAt = 0; contactFrame = false;
    queuedTurn = bridgingOpening = false;
    introClock = 0; loopTime = 0; loopCycles = 0; cycleAngleOffsetDeg = 0; lastKfIdx = -1;
    KARAMBIT_INSPECT_CONFIG.paused = false;
    if (introFrom) {
      introFrom.left = leftPose;
      const gap = snap.pose[6]*rad2deg - KARAMBIT_KEYFRAMES[0].unwrappedSpinAngle;
      cycleAngleOffsetDeg = Math.ceil((gap + 45)/360)*360;
      introDuration = Math.max(introDuration, (cycleAngleOffsetDeg-gap)/1850);
    }
    evalIntro(0);
    velocity.fill(0);
    velocity[6] = curSpinVelDegS*deg2rad;
    applyInertialization(snap, transition);
    // The intro curve already carries the blade speed. A second spring here
    // would drag the blade backwards when F interrupts the reverse sweep.
    if (introFrom) offV[6] = 0;
  }

  function startInspectOutro(transition = .075) {
    const snap = snapshotLive();
    state = 'inspectOutro';
    clip = null;
    contactAt = 0; contactFrame = false;
    KARAMBIT_INSPECT_CONFIG.paused = false;
    outroTime = 0;
    outroStartPos[0] = pose[0]; outroStartPos[1] = pose[1]; outroStartPos[2] = pose[2];
    outroStartHandQ.copy(handQuat);
    outroStartWristQ.copy(wristQuat);
    outroStartFingers.set(fingers);
    outroStartPivot.copy(pivotPos);
    outroStartLeftPose = leftPose;
    outroStartSpinRad = pose[6];
    const dir = curSpinVelDegS <= 0 ? -1 : 1;
    outroTargetSpinRad = dir < 0
      ? Math.floor(outroStartSpinRad / tau) * tau
      : Math.ceil(outroStartSpinRad / tau) * tau;
    const nearestGrip = Math.round(outroStartSpinRad / tau) * tau;
    if (Math.abs(nearestGrip - outroStartSpinRad) < .95 ||
        Math.abs(outroTargetSpinRad - outroStartSpinRad) > tau * .64 || Math.abs(curSpinVelDegS) < 520) {
      outroTargetSpinRad = nearestGrip;
    }
    const delta = outroTargetSpinRad - outroStartSpinRad;
    const duration = Math.max(.18, KARAMBIT_INSPECT_CONFIG.outroDur);
    // Carry the active spin into the catch without adding another full turn.
    outroSpinSlope = Math.abs(delta) > 1e-5
      ? T.MathUtils.clamp(curSpinVelDegS * deg2rad * duration / delta, 0, 2.4) : 0;
    evalOutro(0);
    velocity.fill(0);
    applyInertialization(snap, transition);
  }

  // Direct deterministic timeline scrubbing for Debug Panel (pauses & evaluates exact frame!)
  function scrubTo(tSec, pause = true) {
    const maxT = loopDuration();
    state = 'inspectLoop';
    clip = null;
    contactAt = 0; contactFrame = false;
    queuedTurn = bridgingOpening = false;
    loopTime = T.MathUtils.clamp(tSec, 0, maxT);
    cycleAngleOffsetDeg = 0;
    KARAMBIT_INSPECT_CONFIG.paused = pause;
    offX.fill(0); offV.fill(0);
    fOffX.fill(0); fOffV.fill(0);
    pOffX.fill(0); pOffV.fill(0);
    handRotOffX.fill(0); handRotOffV.fill(0);
    wristRotOffX.fill(0); wristRotOffV.fill(0);
    velocity.fill(0); handAngVel.fill(0); wristAngVel.fill(0);
    lastKfIdx = evalKeyframesAt(loopTime);
    spinAxis.copy(rawSpinAxis);
    compose(0);
  }

  function stepFrame(deltaSec = 1 / 60) {
    const maxT = loopDuration();
    let next = (state === 'inspectLoop' ? loopTime : 0) + deltaSec;
    if (next > maxT) next = (ringStyle ? 0 : KARAMBIT_INSPECT_CONFIG.loopWrapTime) + (next - maxT);
    if (next < 0) next = maxT + next;
    scrubTo(next, true);
  }

  function turnRing() {
    if (state === 'inspectLoop' && loopTime < ringTurnEnd) {
      if (!queuedTurn && loopTime > ringCatchStart) {
        // Late tap after deceleration began: blend smoothly back onto the periodic spin orbit.
        const snap = snapshotLive();
        queuedTurn = true;
        const eps = 1 / 240;
        // Sample backwards on the orbit. A forward difference in the last
        // 4 ms can land in the catch pose, injecting a spurious reverse turn.
        evalKeyframesAt(loopTime - eps);
        const prior = Float64Array.from(raw);
        evalKeyframesAt(loopTime);
        for (let j = 0; j < pose.length; j++) velocity[j] = (raw[j] - prior[j]) / eps;
        applyInertialization(snap, .16);
        return;
      }
      queuedTurn = true;
      return; // The current turn and its audio are still playing.
    }
    // One pending turn only. Rapid taps keep the current rotation instead of restarting the dip.
    const snap = snapshotLive();
    const fromGrip = state === 'inspectLoop' && loopTime < 3.6;
    state = 'inspectLoop';
    clip = null;
    queuedTurn = false;
    // When re-triggering from the showcase grip, start just before the spin launch so fingers
    // open cleanly before the blade swings, while preserving true target velocity for C1 blend.
    loopTime = fromGrip ? 8.2 / 30 : 0;
    loopCycles = 0;
    cycleAngleOffsetDeg = fromGrip ? Math.round(snap.pose[6] / tau) * 360 : 0;
    const eps = 1 / 240;
    evalKeyframesAt(loopTime + eps);
    const nextRaw = Float64Array.from(raw);
    const nextHandQ = rawHandQuat.clone(), nextWristQ = rawWristQuat.clone();
    lastKfIdx = evalKeyframesAt(loopTime) - 1;
    for (let j = 0; j < pose.length; j++) velocity[j] = (nextRaw[j] - raw[j]) / eps;
    _qErr.copy(nextHandQ).multiply(_qTmp.copy(rawHandQuat).invert());
    quatToRotVec(_qErr, _rotScratch);
    for (let k = 0; k < 3; k++) handAngVel[k] -= _rotScratch[k] / eps;
    _qErr.copy(nextWristQ).multiply(_qTmp.copy(rawWristQuat).invert());
    quatToRotVec(_qErr, _rotScratch);
    for (let k = 0; k < 3; k++) wristAngVel[k] -= _rotScratch[k] / eps;
    KARAMBIT_INSPECT_CONFIG.paused = false;
    // Give the extended arm time to travel back from the close-up. Keep
    // the same launch time and audio even when the arm is already near the ring.
    applyInertialization(snap, fromGrip ? .135 + .115 * smoothStep(clamp01((snap.pose[2]-.06)/.18)) : .085);
    return true;
  }

  function spin() {
    if (contactAt) return;
    if (clip === clips.clawSpin && (orbiting || time < .20)) {
      extendSpin = true;
      return; // Keep the current audio and carry the open hand through one more turn.
    }
    if (state === 'spin' && time < .16) return;
    extendSpin=orbiting=false;
    spinTurns=0;
    const next = !ringStyle ? 'clawSpin' : spinAlt ? 'spinB' : 'spinA';
    spinAlt = !spinAlt;
    startClip(next, 'spin', state === 'idle' ? .066 : .096);
    return true;
  }

  function inspect() {
    if (ringStyle) return !contactAt && turnRing();
    if (state === 'inspectIntro' || (state === 'inspectLoop' && (bridgingOpening || loopTime < openingCatch))) {
      queuedTurn = true;
      return; // Keep the current flick audible. Repeated taps buffer at most one turn.
    }
    if (contactAt) return;
    startInspectIntro(state === 'idle' ? .072 : .096);
    return true;
  }

  function attack(kind) {
    const clipName = ringStyle
      ? (kind === 'heavy' ? 'heavy' : backhand ? 'backhand' : 'light')
      : (kind === 'heavy' ? 'clawHeavy' : backhand ? 'clawBack' : 'clawLight');
    const grip = state === 'equip' && time < (clip===clips.ringDraw ? .60 : drawCatchTime);
    startClip(clipName, 'attack', grip ? quickGripTime : .048);
    quickGrip = grip;
    if (kind === 'light') backhand = !backhand;
    contactAt = karambitContactTime[kind];
  }

  function holster() {
    if (state === 'holster') return;
    startClip('holster', 'holster', .065);
  }

  function contact(kind) {
    if (!contactAt) return;
    time = contactAt; contactAt = 0; contactFrame = true;
    rebound = kind === 'wall' ? .034 : kind === 'flesh' ? .018 : 0;
  }

  function reset() {
    state = 'idle'; phaseLabel = 'IDLE';
    clip = null; time = section = contactAt = rebound = 0;
    introFrom = null;
    introClock = loopTime = loopCycles = cycleAngleOffsetDeg = outroTime = curSpinVelDegS = 0;
    lastKfIdx = -1;
    queuedTurn = bridgingOpening = false;
    backhand = spinAlt = contactFrame = quickGrip = false;
    KARAMBIT_INSPECT_CONFIG.paused = false;
    pose.fill(0); raw.fill(0); velocity.fill(0); offX.fill(0); offV.fill(0);
    fingers.fill(0); rawFingers.fill(0); fOffX.fill(0); fOffV.fill(0);
    pOffX.fill(0); pOffV.fill(0);
    handRotOffX.fill(0); handRotOffV.fill(0); wristRotOffX.fill(0); wristRotOffV.fill(0);
    handAngVel.fill(0); wristAngVel.fill(0);
    pivotPos.set(0, 0, 0); rawPivot.set(0, 0, 0);
    handQuat.identity(); rawHandQuat.identity(); prevRawHandQ.identity();
    wristQuat.identity(); rawWristQuat.identity(); prevRawWristQ.identity();
    spinQuat.identity(); spinAxis.set(0, 0, 1); rawSpinAxis.set(0, 0, 1);
    leftPose = rawLeftPose = outroStartLeftPose = 0;
  }

  const prevRawPose = new Float64Array(idle.length);

  function isInspecting() {
    return state === 'inspectIntro' || state === 'inspectLoop' || state === 'inspectOutro';
  }

  // Some accents are a single reference frame wide. A long render step
  // can cross a cue without landing in its keyframe interval.
  function playInspectCues(index) {
    if (bridgingOpening) index = Math.min(index, 2); // no grip on the bridge
    while (lastKfIdx < index) {
      const frame = frames()[++lastKfIdx];
      if(ringStyle && loopCycles && frame.time>=ringTurnStart && frame.time<ringTurnEnd){
        if(frame.time===ringTurnStart)emit('ringTurn',.86);
      }else if (frame.cue) emit(frame.cue, frame.volume);
    }
  }

  function update(rawDt) {
    const cfg = KARAMBIT_INSPECT_CONFIG;
    if (cfg.paused && (state === 'inspectIntro' || state === 'inspectLoop')) {
      // Re-evaluate live in case user edited keyframe values in Debug Panel while paused!
      if (state === 'inspectLoop') evalKeyframesAt(loopTime);
      else evalIntro(introClock);
      spinAxis.copy(rawSpinAxis);
      compose(0);
      return;
    }

    const inspecting = isInspecting();
    const scale = inspecting && cfg.slowMo ? cfg.slowMoScale : 1;
    let dt = Math.max(0, Math.min(rawDt, 0.1)) * scale;
    if (dt === 0 && state === 'idle') { compose(0); return; }

    // Inspect-only tempo multiplier (see KARAMBIT_INSPECT_CONFIG.inspectSpeed). idt is the script
    // clock; compose() below still runs on real dt so the inertialization spring settles in real time.
    const idt = inspecting ? dt * T.MathUtils.clamp(cfg.inspectSpeed || 1, 0.25, 3) : dt;

    prevRawPose.set(raw);
    if (state === 'idle') {
      raw[0]=restX(); raw[1]=restY();
      restWrist(rawWristQuat);
    }

    if (state === 'inspectIntro') {
      introClock += idt;
      const done = evalIntro(introClock);
      if (done) {
        const carry = Math.max(0, introClock - introDuration);
        state = 'inspectLoop';
        loopTime = carry;
        playInspectCues(evalKeyframesAt(loopTime));
      }
      if (idt > 1e-6) for (let j = 0; j < pose.length; j++) velocity[j] = (raw[j] - prevRawPose[j]) / idt;
    } else if (state === 'inspectLoop') {
      const maxT = loopDuration();
      loopTime += idt;
      if (ringStyle) {
        if (queuedTurn && loopTime >= ringTurnEnd) {
          playInspectCues(evalKeyframesAt(ringTurnEnd));
          loopTime -= ringTurnEnd - ringTurnStart;
          cycleAngleOffsetDeg += 360;
          loopCycles++;
          lastKfIdx = evalKeyframesAt(ringTurnStart) - 1;
          queuedTurn = false;
        }
        if (loopTime >= maxT) {
          playInspectCues(evalKeyframesAt(maxT));
          state = 'idle'; phaseLabel = 'IDLE';
          raw.fill(0); velocity.fill(0); rawFingers.fill(0);
          rawHandQuat.identity(); rawWristQuat.identity(); curSpinVelDegS = rawLeftPose = 0;
          compose(dt);
          return;
        }
      } else if (bridgingOpening || (queuedTurn && loopTime >= openingCatch)) {
        // Consume the tap at the crossing, so another F during the return
        // arc can reserve the following turn even at a slower tapping cadence.
        if (!bridgingOpening) {
          queuedTurn = false;
          bridgingOpening = true;
        }
        if (loopTime >= openingPeriod) {
          loopTime -= openingPeriod;
          cycleAngleOffsetDeg += 360;
          bridgingOpening = false;
          lastKfIdx = -1;
        }
      } else if (loopTime >= maxT) {
        if (cfg.loopMode === 'single') {
          loopTime = maxT;
          evalKeyframesAt(loopTime);
          compose(0);
          startInspectOutro(.075);
          return;
        }
        // Keep the accumulated full turns when returning to the entry pose.
        const wrapT = T.MathUtils.clamp(cfg.loopWrapTime, 0, maxT - 0.1);
        const endAngle = KARAMBIT_KEYFRAMES[KARAMBIT_KEYFRAMES.length - 1].unwrappedSpinAngle;
        const wrapKf = KARAMBIT_KEYFRAMES[classicWrap];
        // Accumulate exact integer-turn offset so unwrappedSpinAngle never snaps!
        cycleAngleOffsetDeg += (endAngle - wrapKf.unwrappedSpinAngle);
        loopTime = wrapT + (loopTime - maxT);
        loopCycles++;
        lastKfIdx = classicWrap - 1;
      }
      const kfIdx = evalKeyframesAt(loopTime);
      playInspectCues(kfIdx);
      if (idt > 1e-6) for (let j = 0; j < pose.length; j++) velocity[j] = (raw[j] - prevRawPose[j]) / idt;
    } else if (state === 'inspectOutro') {
      const catchAt = Math.max(.18, cfg.outroDur) * .50;
      if (outroTime < catchAt && outroTime + idt >= catchAt) emit(ringStyle?'karambitCatch':'clawCatch', .76);
      outroTime += idt;
      const done = evalOutro(outroTime);
      if (idt > 1e-6) for (let j = 0; j < pose.length; j++) velocity[j] = (raw[j] - prevRawPose[j]) / idt;
      if (done) {
        state = 'idle'; phaseLabel = 'IDLE';
        raw.fill(0); velocity.fill(0); rawFingers.fill(0);
        raw[0]=restX(); raw[1]=restY();
        rawPivot.set(0, 0, 0); rawHandQuat.identity(); restWrist(rawWristQuat);
        rawSpinAxis.set(0, 0, 1); curSpinVelDegS = 0; rawLeftPose = 0;
      }
    } else if (clip) {
      if (!contactFrame) time = contactAt ? Math.min(time + dt, contactAt - 1e-6) : time + dt;
      contactFrame = false;
      if (quickGrip && time >= quickGripTime) {
        quickGrip = false;
        rebound = Math.max(rebound, .009);
      }
      if (clip === clips.clawSpin && orbiting && time >= .44) {
        time -= .24;
        spinTurns++;
        orbiting=false;
      }
      if (clip === clips.clawSpin && !orbiting && extendSpin && time >= .20) {
        extendSpin=false;
        orbiting=true;
        emit('clawFlip',.72);
      }
      const sampleTime = clip === clips.clawSpin && orbiting ? .20 : time;
      while (clip[section + 1] && sampleTime >= clip[section + 1].time) {
        const frame = clip[++section];
        if (frame.cue) emit(frame.cue, frame.volume);
        if (clip[section + 1]) continue;
        const carry = time - frame.time;
        sampleClip(clip, section - 1, frame.time, raw, velocity);
        applyClipRaw();
        compose(Math.max(0, dt - carry));
        dt = carry;
        if (state === 'holster') { time = frame.time; break; }
        clip = null; state = 'idle'; phaseLabel = 'IDLE';
        raw.fill(0); velocity.fill(0); rawFingers.fill(0);
        raw[0]=restX(); raw[1]=restY();
        rawPivot.set(0, 0, 0); rawHandQuat.identity(); restWrist(rawWristQuat);
        rawSpinAxis.set(0, 0, 1); curSpinVelDegS = 0; rawLeftPose = 0;
        break;
      }
      if (clip && clip[section + 1]) {
        sampleClip(clip, section, sampleTime, raw, velocity);
        if (clip === clips.clawSpin) {
          raw[6]+=spinTurns*tau;
          if (orbiting) {
            const angle=(time-.20)*tau/.24;
            raw[6]+=angle;
            const arc=Math.sin(angle)*.24/tau;
            raw[0]+=velocity[0]*arc;
            raw[1]+=velocity[1]*arc;
            velocity[6]=tau/.24;
          }
        }
        applyClipRaw();
      }
    }

    // Track angular velocities in quaternion tangent space for C1 interrupts
    if (dt > 1e-6) {
      _qErr.copy(rawHandQuat).multiply(_qTmp.copy(prevRawHandQ).invert());
      quatToRotVec(_qErr, handAngVel);
      handAngVel[0] /= dt; handAngVel[1] /= dt; handAngVel[2] /= dt;

      _qErr.copy(rawWristQuat).multiply(_qTmp.copy(prevRawWristQ).invert());
      quatToRotVec(_qErr, wristAngVel);
      wristAngVel[0] /= dt; wristAngVel[1] /= dt; wristAngVel[2] /= dt;
    } else {
      handAngVel.fill(0); wristAngVel.fill(0);
    }
    prevRawHandQ.copy(rawHandQuat);
    prevRawWristQ.copy(rawWristQuat);

    compose(dt);
  }

  return {
    pose,
    fingers,
    pivotPos,
    handQuat,
    wristQuat,
    spinQuat,
    spinAxis,
    reset,
    update,
    draw() { startClip(ringStyle ? 'ringDraw' : 'draw', 'equip', 0); },
    get ringStyle() { return ringStyle; },
    get keyframes() { return frames(); },
    setStyle(value) {
      const next = value === 'ring';
      if (next === ringStyle) return false;
      queuedTurn = bridgingOpening = false;
      ringStyle = next;
      if (isInspecting() || state === 'spin' || state === 'equip') startInspectOutro();
      return true;
    },
    holster,
    inspect,
    spin,
    fidget: spin,
    attack,
    contact,
    scrubTo,
    stepFrame,
    get impact() { return rebound; },
    get leftPose() { return leftPose; },
    get inspectTrail() {
      return isInspecting() ? .38 * smoothStep(clamp01((Math.abs(curSpinVelDegS) - 220) / 560)) : null;
    },
    getDebugState() {
      const refT = state === 'inspectIntro'
        ? KARAMBIT_KEYFRAMES[0].refTime - introDuration + introClock
        : state === 'inspectLoop' ? frames()[0].refTime + loopTime : 0;
      return {
        state, style:ringStyle?'ring':'classic',
        phase: phaseLabel,
        loopTime: Number(loopTime.toFixed(3)),
        loopDuration: loopDuration(),
        refTime: Number(refT.toFixed(2)),
        cycles: loopCycles,
        unwrappedSpinDeg: Number((pose[6] * rad2deg).toFixed(1)),
        spinVelDegS: Math.round(curSpinVelDegS),
        paused: KARAMBIT_INSPECT_CONFIG.paused,
        timeScale: isInspecting() && KARAMBIT_INSPECT_CONFIG.slowMo ? KARAMBIT_INSPECT_CONFIG.slowMoScale : 1,
        inspectSpeed: KARAMBIT_INSPECT_CONFIG.inspectSpeed,
        loopMode: KARAMBIT_INSPECT_CONFIG.loopMode,
        showGizmos: KARAMBIT_INSPECT_CONFIG.showGizmos,
        showTrail: KARAMBIT_INSPECT_CONFIG.showTrail
      };
    }
  };
}
