// Valorant Prime 3.0 Kunai choreography (reference-matched):
// - Low-right horizontal-diagonal shinobi ready hold with visible left ninja guard hand
// - Draw: sweeping camera-plane pommel-ring pinwheel spin with luminous violet-gold halo
// - Inspect (F): 720° pommel-ring pinwheel spin -> upright vertical cutout showcase twirl -> whip spin back!
// - Fidget (R / spam F): infinite forward/reverse pommel-ring pinwheel spins!
// - Light/Heavy: fluid wide horizontal-diagonal slashes + two-handed forward needle lunge!
import {fixedBladeKeyframe as kf} from './bayonet-motion.js?v=6';
import {kunaiContactTime} from './kunai-timing.js?v=1';

const TAU=Math.PI*2;
// Low-right agile horizontal-diagonal shinobi hold (matches reference 00:05-00:06!)
const REST_POS=[.018,-.028,-.010];
const REST_ROT=[.12,.52,-.26];
const HIDDEN_POS=[.040,-.245,.075];
const HIDDEN_ROT=[-.34,.22,-.48];
const IDLE=kf(0,REST_POS,REST_ROT,[0,0,0],{sup:.02});

export const kunaiMotionProfile={
  idle:IDLE,
  contactTime:kunaiContactTime,
  catchCue:'kunaiCatch',
  catchTimes:{equip:.310,rareEquip:.440},
  trailStrength:1.15,
  spinTrailMax:.92,
  clips:{
    // Draw (0.60s, matches reference 00:01-00:03): rises center-right -> crisp 360° pommel-ring pinwheel halo -> snaps low-right!
    equip:[
      kf(0.000,[-.030,-.215,.040],[-.24,.18,-.42],[.35,0,0],{open:.58,thumb:.52,sup:.06},'kunaiUnsheath',.86),
      kf(0.085,[-.048,-.035,-.038],[.08,.24,-.12],[-1.75,-.08,.06],{open:.94,thumb:.88,sup:.14},'kunaiSpin',.94),
      kf(0.195,[-.042,.018,-.058],[.16,.34,-.18],[-4.55,-.12,.04],{open:.96,thumb:.90,sup:.12},'kunaiWhip',.88),
      kf(0.310,[.024,-.038,-.002],[.06,.56,-.32],[-TAU,0,0],{open:-.14,thumb:-.10,sup:.04,kick:.82},'kunaiCatch',.86),
      kf(0.430,[.016,-.024,-.012],[.14,.50,-.24],[-TAU,0,0],{open:.02,thumb:.02,sup:.02,kick:-.18}),
      kf(0.600,REST_POS,REST_ROT,[-TAU,0,0],{sup:.02})
    ],

    // Rare Draw (0.78s): blazing 720° double pinwheel halo draw!
    rareEquip:[
      kf(0.000,[-.032,-.210,.038],[-.22,.16,-.38],[.25,0,0],{open:.62,thumb:.56,sup:.08},'kunaiUnsheath',.88),
      kf(0.105,[-.052,-.018,-.044],[.12,.22,-.10],[-3.20,-.10,.08],{open:.98,thumb:.92,sup:.16},'kunaiSpin',.94),
      kf(0.245,[-.048,.026,-.062],[.18,.28,-.14],[-8.40,-.12,.06],{open:.98,thumb:.92,sup:.16},'kunaiWhip',.96),
      kf(0.365,[-.028,.010,-.042],[.14,.42,-.22],[-11.60,-.06,.02],{open:.76,thumb:.70,sup:.10}),
      kf(0.440,[.024,-.040,-.002],[.04,.58,-.34],[-TAU*2,0,0],{open:-.16,thumb:-.12,sup:.04,kick:.98},'kunaiCatch',.92),
      kf(0.575,[.016,-.024,-.012],[.15,.50,-.24],[-TAU*2,0,0],{open:.02,thumb:.02,sup:.02,kick:-.22}),
      kf(0.780,REST_POS,REST_ROT,[-TAU*2,0,0],{sup:.02})
    ],

    holster:[
      IDLE,
      kf(0.125,HIDDEN_POS,HIDDEN_ROT,[.32,0,0],{open:.18,thumb:.18,sup:-.08})
    ],

    // ICONIC VALORANT INSPECT (2.82s, matches reference 00:12-00:17!):
    // 0.00-0.96s: Lift center-right + luminous 720° pommel-ring pinwheel spin (00:12-00:13)!
    // 0.96-2.08s: Snap upright (+Y) close to lens (+28mm) & slowly twirl around vertical axis to showcase hollow cutout & gold bevels (00:14-00:16)!
    // 2.08-2.82s: Final 360° whip pinwheel spin with huge violet-gold arc (00:17) back into shinobi hold!
    inspect:[
      IDLE,
      kf(0.160,[-.036,.026,-.036],[.18,.28,-.06],[-.65,0,0],{open:.88,thumb:.82,sup:.08},'kunaiCloth',.34),
      kf(0.460,[-.042,.056,-.048],[.16,.18,-.04],[-5.80,-.08,.04],{open:.98,thumb:.94,sup:.12},'kunaiSpin',.92),
      kf(0.800,[-.044,.062,-.050],[.14,.16,-.02],[-11.15,-.06,.02],{open:.98,thumb:.94,sup:.12},'kunaiWhip',.92),
      // Stand upright vertically (+Y) close to lens so cutout + gold trim gleam!
      kf(1.040,[-.034,.024,-.034],[.82,.38,-.16],[-TAU*2+.68,0,-.18],{open:.18,thumb:.14,sup:.10,kick:.34},'kunaiCatch',.68),
      kf(1.420,[-.030,.028,-.028],[.88,.42,-.12],[-TAU*2+.76,.12,.92],{open:.14,thumb:.10,sup:.10},'kunaiSheen',.62),
      kf(1.860,[-.032,.028,-.030],[.86,.36,-.14],[-TAU*2+.74,-.10,2.58],{open:.16,thumb:.12,sup:.09},'kunaiSheen',.56),
      kf(2.080,[-.038,.038,-.040],[.54,.24,-.08],[-TAU*2+.20,0,Math.PI],{open:.82,thumb:.76,sup:.10}),
      // Final bright 360° whip pinwheel (00:17) back to ready hold!
      kf(2.360,[-.048,.044,-.054],[.16,.24,-.12],[-TAU*2-4.65,-.08,TAU],{open:.96,thumb:.92,sup:.10},'kunaiSpin',.90),
      kf(2.560,[.024,-.036,-.004],[.06,.56,-.32],[-TAU*3,0,TAU],{open:-.14,thumb:-.10,sup:.03,kick:.72},'kunaiCatch',.84),
      kf(2.820,REST_POS,REST_ROT,[-TAU*3,0,TAU],{sup:.02})
    ],

    // Rare Inspect (2.86s): Triple-spin infinite cyclone -> reverse upright showcase -> crisp whip lock!
    rareInspect:[
      IDLE,
      kf(0.140,[-.040,.032,-.040],[.18,.22,-.04],[-1.10,0,0],{open:.92,thumb:.88,sup:.10},'kunaiUnsheath',.72),
      kf(0.460,[-.046,.064,-.054],[.14,.16,-.02],[-6.80,-.08,.04],{open:.98,thumb:.94,sup:.14},'kunaiSpin',.94),
      kf(0.840,[-.048,.068,-.056],[.14,.14,-.02],[-13.40,-.08,.04],{open:.98,thumb:.94,sup:.14},'kunaiWhip',.96),
      kf(1.180,[-.044,.062,-.052],[.16,.18,-.04],[-18.20,-.04,.02],{open:.92,thumb:.86,sup:.12},'kunaiSpin',.88),
      kf(1.420,[-.032,.026,-.030],[.86,.40,-.14],[-TAU*3+.72,0,Math.PI],{open:.16,thumb:.12,sup:.10,kick:.44},'kunaiCatch',.76),
      kf(1.940,[-.030,.030,-.028],[.88,.34,-.12],[-TAU*3+.74,.08,TAU-.22],{open:.14,thumb:.10,sup:.09},'kunaiSheen',.60),
      kf(2.360,[-.046,.046,-.052],[.18,.24,-.12],[-TAU*3-4.50,-.08,TAU],{open:.96,thumb:.92,sup:.10},'kunaiWhip',.90),
      kf(2.580,[.024,-.038,-.004],[.06,.56,-.32],[-TAU*4,0,TAU],{open:-.15,thumb:-.12,sup:.03,kick:.82},'kunaiCatch',.86),
      kf(2.860,REST_POS,REST_ROT,[-TAU*4,0,TAU],{sup:.02})
    ],

    // Fidget 1 (0.48s): Infinite Forward 720° Pommel-Ring Pinwheel Spin! (Spam R or F!)
    fidget1:[
      IDLE,
      kf(0.085,[-.042,.050,-.046],[.16,.20,-.04],[-3.65,-.08,.04],{open:.98,thumb:.94,sup:.10},'kunaiSpin',.90),
      kf(0.220,[-.048,.062,-.054],[.14,.16,-.02],[-9.65,-.08,.02],{open:.98,thumb:.94,sup:.12},'kunaiWhip',.92),
      kf(0.340,[.022,-.036,-.004],[.06,.56,-.32],[-TAU*2,0,0],{open:-.14,thumb:-.10,sup:.03,kick:.68},'kunaiCatch',.82),
      kf(0.480,REST_POS,REST_ROT,[-TAU*2,0,0],{sup:.02})
    ],

    // Fidget 2 (0.50s): Reverse 720° Backhand Pommel-Ring Pinwheel Spin!
    fidget2:[
      IDLE,
      kf(0.090,[-.044,.052,-.048],[.16,.22,-.06],[3.60,-.08,.06],{open:.98,thumb:.94,sup:.10},'kunaiSpin',.88),
      kf(0.230,[-.048,.064,-.054],[.14,.18,-.04],[9.55,-.06,.04],{open:.98,thumb:.94,sup:.12},'kunaiWhip',.90),
      kf(0.355,[.022,-.036,-.004],[.06,.56,-.32],[TAU*2,0,0],{open:-.14,thumb:-.10,sup:.03,kick:.66},'kunaiCatch',.80),
      kf(0.500,REST_POS,REST_ROT,[TAU*2,0,0],{sup:.02})
    ],

    // Fidget 3 (0.56s): Quick Upright Flash + 720° Cyclone Snap!
    fidget3:[
      IDLE,
      kf(0.095,[-.034,.044,-.040],[.76,.34,-.12],[-2.80,0,.45],{open:.92,thumb:.88,sup:.10},'kunaiUnsheath',.76),
      kf(0.245,[-.048,.066,-.054],[.18,.18,-.04],[-9.40,-.08,.12],{open:.98,thumb:.94,sup:.14},'kunaiWhip',.94),
      kf(0.390,[.024,-.038,-.002],[.04,.58,-.34],[-TAU*2,0,0],{open:-.16,thumb:-.12,sup:.04,kick:.84},'kunaiCatch',.88),
      kf(0.560,REST_POS,REST_ROT,[-TAU*2,0,0],{sup:.02})
    ],

    // Light Slash 1 (0.33s, matches reference 00:07-00:08): sweeping horizontal-diagonal right->left violet-gold arc!
    light:[
      IDLE,
      kf(0.042,[.072,-.008,.034],[.22,.16,-.88],[0,0,-.34],{open:-.10,sup:.06},'kunaiLightAir',.82),
      kf(kunaiContactTime.light,[-.118,.012,-.108],[.08,1.18,.12],[0,0,.22],{open:-.18,sup:.16,kick:.74}),
      kf(0.152,[-.188,-.038,-.056],[-.06,1.46,.42],[0,0,.30],{open:-.12,sup:.14,kick:-.18}),
      kf(0.248,[-.028,-.034,-.014],[.08,.76,-.06],[0,0,.06],{open:-.04,sup:.04}),
      kf(0.330,REST_POS,REST_ROT,[0,0,0],{sup:.02})
    ],

    // Light Slash 2 (0.33s, matches reference 00:09): snappy reverse left->right backhand slash!
    backhand:[
      IDLE,
      kf(0.042,[-.122,-.018,.024],[.14,1.24,.46],[0,0,.28],{open:-.10,sup:.12},'kunaiLightAir',.82),
      kf(kunaiContactTime.light,[.018,.024,-.116],[.18,.26,-.72],[0,0,-.36],{open:-.18,sup:.08,kick:.74}),
      kf(0.152,[.092,-.024,-.054],[.10,-.14,-.94],[0,0,-.42],{open:-.12,sup:.06,kick:-.18}),
      kf(0.248,[.034,-.030,-.016],[.12,.38,-.42],[0,0,-.10],{open:-.04,sup:.03}),
      kf(0.330,REST_POS,REST_ROT,[0,0,0],{sup:.02})
    ],

    // Heavy Thrust (0.64s, matches reference 00:10-00:11): coordinated two-handed coil -> explosive straight needle lunge!
    heavy:[
      IDLE,
      kf(0.074,[.048,-.034,.058],[.16,.38,-.48],[0,0,-.18],{open:-.12,sup:.18,kick:-.22}),
      kf(0.122,[.010,-.012,.022],[.14,.46,-.42],[0,0,-.24],{open:-.18,sup:.22},'kunaiHeavyAir',.92),
      kf(kunaiContactTime.heavy,[-.126,.042,-.228],[.08,.36,-.18],[0,0,.62],{open:-.22,sup:.26,kick:1.08}),
      kf(0.242,[-.134,.026,-.202],[.06,.40,-.12],[0,0,.78],{open:-.16,sup:.20,kick:-.24}),
      kf(0.420,[-.034,-.028,-.032],[.12,.58,-.24],[0,0,.18],{open:-.04,sup:.06}),
      kf(0.640,REST_POS,REST_ROT,[0,0,0],{sup:.02})
    ]
  }
};
