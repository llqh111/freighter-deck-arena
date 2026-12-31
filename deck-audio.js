import {isMelee} from './arsenal.js?v=39';
import {bayonetSounds,bayonetLayers,bayonetSample} from './bayonet-audio.js?v=4';
import {kunaiSounds,kunaiLayers,kunaiSample} from './kunai-audio.js?v=1';
import {classicCueNames,classicLayers,classicSound} from './classic-blade-audio.js?v=2';
import {AK_CHAMPIONS_2021_FINISH, AK_EXO_FINISH, AK_PRISM_FINISH, M4_CHAMPIONS_FINISH, M4_GHOST_FINISH, M4_PRIMORDIUM_FINISH, M4_RECON_FINISH} from './rifle-finishes.js?v=5';
import {makeRifleFinishCue, rifleFinishFoley} from './rifle-finish-audio.js';

// Short, separately interruptible cues cut from the supplied gameplay capture.
const waveAssets = {
  waveDraw: new URL('./assets/blackwave/draw.wav', import.meta.url).href,
  waveCatch: new URL('./assets/blackwave/catch.wav', import.meta.url).href,
  waveLightAir: new URL('./assets/blackwave/light.wav', import.meta.url).href,
  waveSlash: new URL('./assets/blackwave/reverse.wav', import.meta.url).href,
  waveHeavyAir: new URL('./assets/blackwave/heavy.wav', import.meta.url).href,
  waveStart: new URL('./assets/blackwave/start.wav', import.meta.url).href,
  waveSpin: new URL('./assets/blackwave/spin.wav', import.meta.url).href,
  waveReturn: new URL('./assets/blackwave/return.wav', import.meta.url).href
};
// M9 foley combines the local latch, swish and grip recordings with
// steel resonances and glove noise. Keep synthesis as a loading fallback.
// User-recorded events play at their original pitch. Never mix the generic latch
// or synthetic layers into a recording, including on a slow first decode.
const recordedMeleeAssets = {
  m9Pull: new URL('./assets/bayonet/video-m9-pull.wav', import.meta.url).href,
  m9Clamp: new URL('./assets/bayonet/video-m9-clamp.wav', import.meta.url).href,
  m9SwipeAir: new URL('./assets/bayonet/video-m9-swipe.wav', import.meta.url).href,
  m9ReturnAir: new URL('./assets/bayonet/video-m9-return.wav', import.meta.url).href,
  m9SweepAir: new URL('./assets/bayonet/video-m9-sweep.wav', import.meta.url).href,
  clawPull: new URL('./assets/karambit/video-classic-pull.wav', import.meta.url).href,
  clawCatch: new URL('./assets/karambit/video-classic-catch.wav', import.meta.url).href,
  clawLift: new URL('./assets/karambit/video-classic-lift.wav', import.meta.url).href,
  clawGrip: new URL('./assets/karambit/video-classic-grip.wav', import.meta.url).href,
  clawFlip: new URL('./assets/karambit/video-classic-flip.wav', import.meta.url).href,
  clawReverse: new URL('./assets/karambit/video-classic-reverse.wav', import.meta.url).href,
  clawSweep: new URL('./assets/karambit/video-classic-sweep.wav', import.meta.url).href,
  clawRoll: new URL('./assets/karambit/video-classic-roll.wav', import.meta.url).href,
  clawLightAir: new URL('./assets/karambit/video-classic-lightair.wav', import.meta.url).href,
  clawBackCut: new URL('./assets/karambit/video-classic-backcut.wav', import.meta.url).href,
  clawHeavyAir: new URL('./assets/karambit/video-classic-heavyair.wav', import.meta.url).href,
  clawReturn: new URL('./assets/karambit/video-classic-return.wav', import.meta.url).href,
  ringDraw: new URL('./assets/karambit/video-ring-draw.wav', import.meta.url).href,
  ringGrip: new URL('./assets/karambit/video-ring-grip.wav', import.meta.url).href,
  ringLift: new URL('./assets/karambit/video-ring-lift.wav', import.meta.url).href,
  ringFlick: new URL('./assets/karambit/video-ring-flick.wav', import.meta.url).href,
  ringClose: new URL('./assets/karambit/video-ring-close.wav', import.meta.url).href,
  ringTurn: new URL('./assets/karambit/video-ring-turn.wav', import.meta.url).href,
  ringOut: new URL('./assets/karambit/video-ring-out.wav', import.meta.url).href,
  ringCatch: new URL('./assets/karambit/video-ring-catch.wav', import.meta.url).href,
};
const bayonetAssets = {
  m9Unsheath: new URL('./assets/bayonet/draw.wav', import.meta.url).href,
  m9Flip: new URL('./assets/bayonet/flip.wav', import.meta.url).href,
  m9Spin: new URL('./assets/bayonet/spin.wav', import.meta.url).href,
  m9Catch: new URL('./assets/bayonet/catch.wav', import.meta.url).href,
  m9Cloth: new URL('./assets/bayonet/grip.wav', import.meta.url).href,
  m9Seat: new URL('./assets/bayonet/seat.wav', import.meta.url).href,
  m9Sheen: new URL('./assets/bayonet/sheen.wav', import.meta.url).href,
  m9LightAir: new URL('./assets/bayonet/light.wav', import.meta.url).href,
  m9HeavyAir: new URL('./assets/bayonet/heavy.wav', import.meta.url).href
};
const kunaiAssets = {
  kunaiUnsheath: new URL('./assets/kunai/draw.wav', import.meta.url).href,
  kunaiSpin: new URL('./assets/kunai/spin.wav', import.meta.url).href,
  kunaiWhip: new URL('./assets/kunai/whip.wav', import.meta.url).href,
  kunaiCatch: new URL('./assets/kunai/catch.wav', import.meta.url).href,
  kunaiLightAir: new URL('./assets/kunai/light.wav', import.meta.url).href,
  kunaiHeavyAir: new URL('./assets/kunai/heavy.wav', import.meta.url).href
};
// Separate the folded-handle throw from the lighter inspection roll.
// Heavy strikes also emit Tick and Air, so the originating clip matters.
const butterflyDraw = {
  butterflyAir:'bfDraw', butterflyTick:'bfLatch', butterflySpin:'bfOpen', butterflyCatch:'bfLock'
};
const butterflyInspect = {
  butterflyAir:'bfFlip', butterflySpin:'bfRoll', butterflyTick:'bfTap',
  butterflyRicochet:'bfLatch', butterflySheen:'bfGlide', butterflyCatch:'bfSeat'
};
const butterflyAssets = {
  bfDraw: new URL('./assets/butterfly/recorded-draw.wav', import.meta.url).href,
  bfLatch: new URL('./assets/butterfly/recorded-latch.wav', import.meta.url).href,
  bfOpen: new URL('./assets/butterfly/recorded-open.wav', import.meta.url).href,
  bfLock: new URL('./assets/butterfly/recorded-lock.wav', import.meta.url).href,
  bfFlip: new URL('./assets/butterfly/recorded-flip.wav', import.meta.url).href,
  bfRoll: new URL('./assets/butterfly/recorded-roll.wav', import.meta.url).href,
  bfTap: new URL('./assets/butterfly/recorded-tap.wav', import.meta.url).href,
  bfSeat: new URL('./assets/butterfly/recorded-seat.wav', import.meta.url).href,
  bfGlide: new URL('./assets/butterfly/recorded-glide.wav', import.meta.url).href,
  latch: new URL('./assets/butterfly/mechanical-latch-light.wav', import.meta.url).href,
  swish: new URL('./assets/butterfly/swish-hard.wav', import.meta.url).href
};
const gunAudioAssets = {
  eagleInspect: new URL('./assets/guns/sfx/deagle_inspect.mp3', import.meta.url).href,
  shot_ak47: new URL('./assets/guns/sfx/shot_ak47.mp3', import.meta.url).href,
  shot_m4a1: new URL('./assets/guns/sfx/shot_m4a1.wav', import.meta.url).href,
  shot_awm: new URL('./assets/guns/sfx/shot_awm.wav', import.meta.url).href,
  shot_mp5: new URL('./assets/guns/sfx/shot_mp5.wav', import.meta.url).href,
  shot_deagle: new URL('./assets/guns/sfx/shot_deagle.wav', import.meta.url).href,
  prime_shot: new URL('./assets/guns/sfx/prime/prime_shot.wav', import.meta.url).href,
  prime_equip: new URL('./assets/guns/sfx/prime/prime_equip.wav', import.meta.url).href,
  prime_mag_out: new URL('./assets/guns/sfx/prime/prime_mag_out.wav', import.meta.url).href,
  prime_mag_in: new URL('./assets/guns/sfx/prime/prime_mag_in.wav', import.meta.url).href,
  prime_rack_pull: new URL('./assets/guns/sfx/prime/prime_rack_pull.wav', import.meta.url).href,
  prime_rack_rel: new URL('./assets/guns/sfx/prime/prime_rack_rel.wav', import.meta.url).href,
  prime_kill_1: new URL('./assets/guns/sfx/prime/prime_kill_1.mp3', import.meta.url).href,
  prime_kill_2: new URL('./assets/guns/sfx/prime/prime_kill_2.mp3', import.meta.url).href,
  prime_kill_3: new URL('./assets/guns/sfx/prime/prime_kill_3.mp3', import.meta.url).href,
  prime_kill_4: new URL('./assets/guns/sfx/prime/prime_kill_4.mp3', import.meta.url).href,
  prime_kill_5: new URL('./assets/guns/sfx/prime/prime_kill_5.mp3', import.meta.url).href,
  oni_shot: new URL('./assets/guns/sfx/oni/oni_shot.wav', import.meta.url).href,
  oni_equip: new URL('./assets/guns/sfx/oni/oni_equip.wav', import.meta.url).href,
  oni_mag_out: new URL('./assets/guns/sfx/oni/oni_mag_out.wav', import.meta.url).href,
  oni_mag_in: new URL('./assets/guns/sfx/oni/oni_mag_in.wav', import.meta.url).href,
  oni_rack_pull: new URL('./assets/guns/sfx/oni/oni_rack_pull.wav', import.meta.url).href,
  oni_rack_rel: new URL('./assets/guns/sfx/oni/oni_rack_rel.wav', import.meta.url).href,
  oni_kill_1: new URL('./assets/guns/sfx/oni/oni_kill_1.mp3', import.meta.url).href,
  oni_kill_2: new URL('./assets/guns/sfx/oni/oni_kill_2.mp3', import.meta.url).href,
  oni_kill_3: new URL('./assets/guns/sfx/oni/oni_kill_3.mp3', import.meta.url).href,
  oni_kill_4: new URL('./assets/guns/sfx/oni/oni_kill_4.mp3', import.meta.url).href,
  oni_kill_5: new URL('./assets/guns/sfx/oni/oni_kill_5.mp3', import.meta.url).href,
  click_heavy: new URL('./assets/guns/sfx/click_heavy.wav', import.meta.url).href,
  click_latch: new URL('./assets/guns/sfx/click_latch.wav', import.meta.url).href,
  click_crisp: new URL('./assets/guns/sfx/click_crisp.wav', import.meta.url).href,
  click_light: new URL('./assets/guns/sfx/click_light.wav', import.meta.url).href
};
const gaiaAudioAssets = {
  gaia_shot: new URL('./assets/guns/sfx/gaia/gaia_shot.wav', import.meta.url).href,
  gaia_equip: new URL('./assets/guns/sfx/gaia/gaia_equip.wav', import.meta.url).href,
  gaia_mag_out: new URL('./assets/guns/sfx/gaia/gaia_mag_out.wav', import.meta.url).href,
  gaia_mag_in: new URL('./assets/guns/sfx/gaia/gaia_mag_in.wav', import.meta.url).href,
  gaia_rack_pull: new URL('./assets/guns/sfx/gaia/gaia_rack_pull.wav', import.meta.url).href,
  gaia_rack_rel: new URL('./assets/guns/sfx/gaia/gaia_rack_rel.wav', import.meta.url).href,
  gaia_kill_1: new URL('./assets/guns/sfx/gaia/gaia_kill_1.mp3', import.meta.url).href,
  gaia_kill_2: new URL('./assets/guns/sfx/gaia/gaia_kill_2.mp3', import.meta.url).href,
  gaia_kill_3: new URL('./assets/guns/sfx/gaia/gaia_kill_3.mp3', import.meta.url).href,
  gaia_kill_4: new URL('./assets/guns/sfx/gaia/gaia_kill_4.mp3', import.meta.url).href,
  gaia_kill_5: new URL('./assets/guns/sfx/gaia/gaia_kill_5.mp3', import.meta.url).href
};
const forsakenAudioAssets = {
  forsaken_shot: new URL('./assets/guns/sfx/forsaken/forsaken_shot.wav', import.meta.url).href,
  forsaken_equip: new URL('./assets/guns/sfx/forsaken/forsaken_equip.wav', import.meta.url).href,
  forsaken_mag_out: new URL('./assets/guns/sfx/forsaken/forsaken_mag_out.wav', import.meta.url).href,
  forsaken_mag_in: new URL('./assets/guns/sfx/forsaken/forsaken_mag_in.wav', import.meta.url).href,
  forsaken_rack_pull: new URL('./assets/guns/sfx/forsaken/forsaken_rack_pull.wav', import.meta.url).href,
  forsaken_rack_rel: new URL('./assets/guns/sfx/forsaken/forsaken_rack_rel.wav', import.meta.url).href,
  forsaken_kill_1: new URL('./assets/guns/sfx/forsaken/forsaken_kill_1.mp3', import.meta.url).href,
  forsaken_kill_2: new URL('./assets/guns/sfx/forsaken/forsaken_kill_2.mp3', import.meta.url).href,
  forsaken_kill_3: new URL('./assets/guns/sfx/forsaken/forsaken_kill_3.mp3', import.meta.url).href,
  forsaken_kill_4: new URL('./assets/guns/sfx/forsaken/forsaken_kill_4.mp3', import.meta.url).href,
  forsaken_kill_5: new URL('./assets/guns/sfx/forsaken/forsaken_kill_5.mp3', import.meta.url).href
};
const ionAudioAssets = {
  ion_shot: new URL('./assets/guns/sfx/ion/ion_shot.wav?v=2', import.meta.url).href,
  ion_equip: new URL('./assets/guns/sfx/ion/ion_equip.wav', import.meta.url).href,
  ion_mag_out: new URL('./assets/guns/sfx/ion/ion_mag_out.wav', import.meta.url).href,
  ion_mag_in: new URL('./assets/guns/sfx/ion/ion_mag_in.wav', import.meta.url).href,
  ion_rack_pull: new URL('./assets/guns/sfx/ion/ion_rack_pull.wav', import.meta.url).href,
  ion_rack_rel: new URL('./assets/guns/sfx/ion/ion_rack_rel.wav', import.meta.url).href,
  ion_kill_1: new URL('./assets/guns/sfx/ion/ion_kill_1.mp3', import.meta.url).href,
  ion_kill_2: new URL('./assets/guns/sfx/ion/ion_kill_2.mp3', import.meta.url).href,
  ion_kill_3: new URL('./assets/guns/sfx/ion/ion_kill_3.mp3', import.meta.url).href,
  ion_kill_4: new URL('./assets/guns/sfx/ion/ion_kill_4.mp3', import.meta.url).href,
  ion_kill_5: new URL('./assets/guns/sfx/ion/ion_kill_5.mp3', import.meta.url).href
};
const champions2021AudioAssets = {
  champions2021_kill_1: new URL('./assets/guns/sfx/champions2021/champions2021_kill_1.ogg', import.meta.url).href,
  champions2021_kill_2: new URL('./assets/guns/sfx/champions2021/champions2021_kill_2.ogg', import.meta.url).href,
  champions2021_kill_3: new URL('./assets/guns/sfx/champions2021/champions2021_kill_3.ogg', import.meta.url).href,
  champions2021_kill_4: new URL('./assets/guns/sfx/champions2021/champions2021_kill_4.ogg', import.meta.url).href,
  champions2021_kill_5: new URL('./assets/guns/sfx/champions2021/champions2021_kill_5.ogg', import.meta.url).href
};
const champions2024AudioAssets = {
  champions2024_shot: new URL('./assets/guns/sfx/champions2024/champions2024_shot.wav', import.meta.url).href,
  champions2024_equip: new URL('./assets/guns/sfx/champions2024/champions2024_equip.wav', import.meta.url).href,
  champions2024_mag_out: new URL('./assets/guns/sfx/champions2024/champions2024_mag_out.wav', import.meta.url).href,
  champions2024_mag_in: new URL('./assets/guns/sfx/champions2024/champions2024_mag_in.wav', import.meta.url).href,
  champions2024_rack_pull: new URL('./assets/guns/sfx/champions2024/champions2024_rack_pull.wav', import.meta.url).href,
  champions2024_rack_rel: new URL('./assets/guns/sfx/champions2024/champions2024_rack_rel.wav', import.meta.url).href,
  champions2024_kill_1: new URL('./assets/guns/sfx/champions2024/champions2024_kill_1.mp3', import.meta.url).href,
  champions2024_kill_2: new URL('./assets/guns/sfx/champions2024/champions2024_kill_2.mp3', import.meta.url).href,
  champions2024_kill_3: new URL('./assets/guns/sfx/champions2024/champions2024_kill_3.mp3', import.meta.url).href,
  champions2024_kill_4: new URL('./assets/guns/sfx/champions2024/champions2024_kill_4.mp3', import.meta.url).href,
  champions2024_kill_5: new URL('./assets/guns/sfx/champions2024/champions2024_kill_5.mp3', import.meta.url).href
};
const reaverAudioAssets = {
  reaver_shot: new URL('./assets/guns/sfx/reaver/reaver_shot.wav', import.meta.url).href,
  reaver_equip: new URL('./assets/guns/sfx/reaver/reaver_equip.wav', import.meta.url).href,
  reaver_mag_out: new URL('./assets/guns/sfx/reaver/reaver_mag_out.wav', import.meta.url).href,
  reaver_mag_in: new URL('./assets/guns/sfx/reaver/reaver_mag_in.wav', import.meta.url).href,
  reaver_rack_pull: new URL('./assets/guns/sfx/reaver/reaver_rack_pull.wav', import.meta.url).href,
  reaver_rack_rel: new URL('./assets/guns/sfx/reaver/reaver_rack_rel.wav', import.meta.url).href,
  reaver_kill_1: new URL('./assets/guns/sfx/reaver/reaver_kill_1.mp3', import.meta.url).href,
  reaver_kill_2: new URL('./assets/guns/sfx/reaver/reaver_kill_2.mp3', import.meta.url).href,
  reaver_kill_3: new URL('./assets/guns/sfx/reaver/reaver_kill_3.mp3', import.meta.url).href,
  reaver_kill_4: new URL('./assets/guns/sfx/reaver/reaver_kill_4.mp3', import.meta.url).href,
  reaver_kill_5: new URL('./assets/guns/sfx/reaver/reaver_kill_5.mp3', import.meta.url).href
};
const singularityAudioAssets = {
  singularity_shot: new URL('./assets/guns/sfx/singularity/singularity_shot.wav?v=2', import.meta.url).href,
  singularity_equip: new URL('./assets/guns/sfx/singularity/singularity_equip.wav', import.meta.url).href,
  singularity_mag_out: new URL('./assets/guns/sfx/singularity/singularity_mag_out.wav', import.meta.url).href,
  singularity_mag_in: new URL('./assets/guns/sfx/singularity/singularity_mag_in.wav', import.meta.url).href,
  singularity_rack_pull: new URL('./assets/guns/sfx/singularity/singularity_rack_pull.wav', import.meta.url).href,
  singularity_rack_rel: new URL('./assets/guns/sfx/singularity/singularity_rack_rel.wav', import.meta.url).href,
  singularity_kill_1: new URL('./assets/guns/sfx/singularity/singularity_kill_1.mp3', import.meta.url).href,
  singularity_kill_2: new URL('./assets/guns/sfx/singularity/singularity_kill_2.mp3', import.meta.url).href,
  singularity_kill_3: new URL('./assets/guns/sfx/singularity/singularity_kill_3.mp3', import.meta.url).href,
  singularity_kill_4: new URL('./assets/guns/sfx/singularity/singularity_kill_4.mp3', import.meta.url).href,
  singularity_kill_5: new URL('./assets/guns/sfx/singularity/singularity_kill_5.mp3', import.meta.url).href
};
const overdriveAudioAssets = {
  overdrive_shot: new URL('./assets/guns/sfx/overdrive/overdrive_shot.wav', import.meta.url).href,
  overdrive_equip: new URL('./assets/guns/sfx/overdrive/overdrive_equip.wav', import.meta.url).href,
  overdrive_mag_out: new URL('./assets/guns/sfx/overdrive/overdrive_mag_out.wav', import.meta.url).href,
  overdrive_mag_in: new URL('./assets/guns/sfx/overdrive/overdrive_mag_in.wav', import.meta.url).href,
  overdrive_rack_pull: new URL('./assets/guns/sfx/overdrive/overdrive_rack_pull.wav', import.meta.url).href,
  overdrive_rack_rel: new URL('./assets/guns/sfx/overdrive/overdrive_rack_rel.wav', import.meta.url).href,
  overdrive_kill_1: new URL('./assets/guns/sfx/overdrive/overdrive_kill_1.mp3', import.meta.url).href,
  overdrive_kill_2: new URL('./assets/guns/sfx/overdrive/overdrive_kill_2.mp3', import.meta.url).href,
  overdrive_kill_3: new URL('./assets/guns/sfx/overdrive/overdrive_kill_3.mp3', import.meta.url).href,
  overdrive_kill_4: new URL('./assets/guns/sfx/overdrive/overdrive_kill_4.mp3', import.meta.url).href,
  overdrive_kill_5: new URL('./assets/guns/sfx/overdrive/overdrive_kill_5.mp3', import.meta.url).href
};
const bubblegumAudioAssets = {
  bubblegum_shot: new URL('./assets/guns/sfx/bubblegum/bubblegum_shot.wav', import.meta.url).href,
  bubblegum_equip: new URL('./assets/guns/sfx/bubblegum/bubblegum_equip.wav', import.meta.url).href,
  bubblegum_mag_out: new URL('./assets/guns/sfx/bubblegum/bubblegum_mag_out.wav', import.meta.url).href,
  bubblegum_mag_in: new URL('./assets/guns/sfx/bubblegum/bubblegum_mag_in.wav', import.meta.url).href,
  bubblegum_rack_pull: new URL('./assets/guns/sfx/bubblegum/bubblegum_rack_pull.wav', import.meta.url).href,
  bubblegum_rack_rel: new URL('./assets/guns/sfx/bubblegum/bubblegum_rack_rel.wav', import.meta.url).href,
  bubblegum_kill_1: new URL('./assets/guns/sfx/bubblegum/bubblegum_kill_1.mp3', import.meta.url).href,
  bubblegum_kill_2: new URL('./assets/guns/sfx/bubblegum/bubblegum_kill_2.mp3', import.meta.url).href,
  bubblegum_kill_3: new URL('./assets/guns/sfx/bubblegum/bubblegum_kill_3.mp3', import.meta.url).href,
  bubblegum_kill_4: new URL('./assets/guns/sfx/bubblegum/bubblegum_kill_4.mp3', import.meta.url).href,
  bubblegum_kill_5: new URL('./assets/guns/sfx/bubblegum/bubblegum_kill_5.mp3', import.meta.url).href
};
const solAudioAssets = {
  sol_shot: new URL('./assets/guns/sfx/sol/sol_shot.wav', import.meta.url).href,
  sol_equip: new URL('./assets/guns/sfx/sol/sol_equip.wav', import.meta.url).href,
  sol_mag_out: new URL('./assets/guns/sfx/sol/sol_mag_out.wav', import.meta.url).href,
  sol_mag_in: new URL('./assets/guns/sfx/sol/sol_mag_in.wav', import.meta.url).href,
  sol_rack_pull: new URL('./assets/guns/sfx/sol/sol_rack_pull.wav', import.meta.url).href,
  sol_rack_rel: new URL('./assets/guns/sfx/sol/sol_rack_rel.wav', import.meta.url).href,
  sol_kill_1: new URL('./assets/guns/sfx/sol/sol_kill_1.mp3', import.meta.url).href,
  sol_kill_2: new URL('./assets/guns/sfx/sol/sol_kill_2.mp3', import.meta.url).href,
  sol_kill_3: new URL('./assets/guns/sfx/sol/sol_kill_3.mp3', import.meta.url).href,
  sol_kill_4: new URL('./assets/guns/sfx/sol/sol_kill_4.mp3', import.meta.url).href,
  sol_kill_5: new URL('./assets/guns/sfx/sol/sol_kill_5.mp3', import.meta.url).href
};
const primordiumAudioAssets = {
  primordium_shot: new URL('./assets/guns/sfx/primordium/primordium_shot.wav?v=2', import.meta.url).href,
  primordium_equip: new URL('./assets/guns/sfx/primordium/primordium_equip.wav', import.meta.url).href,
  primordium_mag_out: new URL('./assets/guns/sfx/primordium/primordium_mag_out.wav', import.meta.url).href,
  primordium_mag_in: new URL('./assets/guns/sfx/primordium/primordium_mag_in.wav', import.meta.url).href,
  primordium_rack_pull: new URL('./assets/guns/sfx/primordium/primordium_rack_pull.wav', import.meta.url).href,
  primordium_rack_rel: new URL('./assets/guns/sfx/primordium/primordium_rack_rel.wav', import.meta.url).href,
  primordium_kill_1: new URL('./assets/guns/sfx/primordium/primordium_kill_1.mp3', import.meta.url).href,
  primordium_kill_2: new URL('./assets/guns/sfx/primordium/primordium_kill_2.mp3', import.meta.url).href,
  primordium_kill_3: new URL('./assets/guns/sfx/primordium/primordium_kill_3.mp3', import.meta.url).href,
  primordium_kill_4: new URL('./assets/guns/sfx/primordium/primordium_kill_4.mp3', import.meta.url).href,
  primordium_kill_5: new URL('./assets/guns/sfx/primordium/primordium_kill_5.mp3', import.meta.url).href
};
const rgxAudioAssets = {
  rgx_shot: new URL('./assets/guns/sfx/rgx/rgx_shot.wav', import.meta.url).href,
  rgx_equip: new URL('./assets/guns/sfx/rgx/rgx_equip.wav', import.meta.url).href,
  rgx_mag_out: new URL('./assets/guns/sfx/rgx/rgx_mag_out.wav', import.meta.url).href,
  rgx_mag_in: new URL('./assets/guns/sfx/rgx/rgx_mag_in.wav', import.meta.url).href,
  rgx_rack_pull: new URL('./assets/guns/sfx/rgx/rgx_rack_pull.wav', import.meta.url).href,
  rgx_rack_rel: new URL('./assets/guns/sfx/rgx/rgx_rack_rel.wav', import.meta.url).href,
  rgx_kill_1: new URL('./assets/guns/sfx/rgx/rgx_kill_1.mp3', import.meta.url).href,
  rgx_kill_2: new URL('./assets/guns/sfx/rgx/rgx_kill_2.mp3', import.meta.url).href,
  rgx_kill_3: new URL('./assets/guns/sfx/rgx/rgx_kill_3.mp3', import.meta.url).href,
  rgx_kill_4: new URL('./assets/guns/sfx/rgx/rgx_kill_4.mp3', import.meta.url).href,
  rgx_kill_5: new URL('./assets/guns/sfx/rgx/rgx_kill_5.mp3', import.meta.url).href
};
const imperiumAudioAssets = {
  imperium_shot: new URL('./assets/guns/sfx/imperium/imperium_shot.wav?v=2', import.meta.url).href,
  imperium_equip: new URL('./assets/guns/sfx/imperium/imperium_equip.wav', import.meta.url).href,
  imperium_mag_out: new URL('./assets/guns/sfx/imperium/imperium_mag_out.wav', import.meta.url).href,
  imperium_mag_in: new URL('./assets/guns/sfx/imperium/imperium_mag_in.wav', import.meta.url).href,
  imperium_rack_pull: new URL('./assets/guns/sfx/imperium/imperium_rack_pull.wav', import.meta.url).href,
  imperium_rack_rel: new URL('./assets/guns/sfx/imperium/imperium_rack_rel.wav', import.meta.url).href,
  imperium_kill_1: new URL('./assets/guns/sfx/imperium/imperium_kill_1.mp3', import.meta.url).href,
  imperium_kill_2: new URL('./assets/guns/sfx/imperium/imperium_kill_2.mp3', import.meta.url).href,
  imperium_kill_3: new URL('./assets/guns/sfx/imperium/imperium_kill_3.mp3', import.meta.url).href,
  imperium_kill_4: new URL('./assets/guns/sfx/imperium/imperium_kill_4.mp3', import.meta.url).href,
  imperium_kill_5: new URL('./assets/guns/sfx/imperium/imperium_kill_5.mp3', import.meta.url).href
};
const exoAudioAssets = {
  exo_shot: new URL('./assets/guns/sfx/exo/exo_shot.wav', import.meta.url).href,
  exo_equip: new URL('./assets/guns/sfx/exo/exo_equip.wav', import.meta.url).href,
  exo_mag_out: new URL('./assets/guns/sfx/exo/exo_mag_out.wav', import.meta.url).href,
  exo_mag_in: new URL('./assets/guns/sfx/exo/exo_mag_in.wav', import.meta.url).href,
  exo_rack_pull: new URL('./assets/guns/sfx/exo/exo_rack_pull.wav', import.meta.url).href,
  exo_rack_rel: new URL('./assets/guns/sfx/exo/exo_rack_rel.wav', import.meta.url).href,
  exo_kill_1: new URL('./assets/guns/sfx/exo/exo_kill_1.mp3', import.meta.url).href,
  exo_kill_2: new URL('./assets/guns/sfx/exo/exo_kill_2.mp3', import.meta.url).href,
  exo_kill_3: new URL('./assets/guns/sfx/exo/exo_kill_3.mp3', import.meta.url).href,
  exo_kill_4: new URL('./assets/guns/sfx/exo/exo_kill_4.mp3', import.meta.url).href,
  exo_kill_5: new URL('./assets/guns/sfx/exo/exo_kill_5.mp3', import.meta.url).href
};
const reconAudioAssets = {
  recon_kill_1: new URL('./assets/guns/sfx/recon/recon_kill_1.mp3', import.meta.url).href,
  recon_kill_2: new URL('./assets/guns/sfx/recon/recon_kill_2.mp3', import.meta.url).href,
  recon_kill_3: new URL('./assets/guns/sfx/recon/recon_kill_3.mp3', import.meta.url).href,
  recon_kill_4: new URL('./assets/guns/sfx/recon/recon_kill_4.mp3', import.meta.url).href,
  recon_kill_5: new URL('./assets/guns/sfx/recon/recon_kill_5.mp3', import.meta.url).href
};
const nocturnumAudioAssets = {
  nocturnum_shot: new URL('./assets/guns/sfx/nocturnum/nocturnum_shot.wav', import.meta.url).href,
  nocturnum_equip: new URL('./assets/guns/sfx/nocturnum/nocturnum_equip.wav', import.meta.url).href,
  nocturnum_mag_out: new URL('./assets/guns/sfx/nocturnum/nocturnum_mag_out.wav', import.meta.url).href,
  nocturnum_mag_in: new URL('./assets/guns/sfx/nocturnum/nocturnum_mag_in.wav', import.meta.url).href,
  nocturnum_rack_pull: new URL('./assets/guns/sfx/nocturnum/nocturnum_rack_pull.wav', import.meta.url).href,
  nocturnum_rack_rel: new URL('./assets/guns/sfx/nocturnum/nocturnum_rack_rel.wav', import.meta.url).href,
  nocturnum_kill_1: new URL('./assets/guns/sfx/nocturnum/nocturnum_kill_1.mp3', import.meta.url).href,
  nocturnum_kill_2: new URL('./assets/guns/sfx/nocturnum/nocturnum_kill_2.mp3', import.meta.url).href,
  nocturnum_kill_3: new URL('./assets/guns/sfx/nocturnum/nocturnum_kill_3.mp3', import.meta.url).href,
  nocturnum_kill_4: new URL('./assets/guns/sfx/nocturnum/nocturnum_kill_4.mp3', import.meta.url).href,
  nocturnum_kill_5: new URL('./assets/guns/sfx/nocturnum/nocturnum_kill_5.mp3', import.meta.url).href
};
const ionAwmAudioAssets = {
  ion_awm_shot: new URL('./assets/guns/sfx/ion_awm/ion_awm_shot.wav', import.meta.url).href,
  ion_awm_equip: new URL('./assets/guns/sfx/ion_awm/ion_awm_equip.wav', import.meta.url).href,
  ion_awm_mag_out: new URL('./assets/guns/sfx/ion_awm/ion_awm_mag_out.wav', import.meta.url).href,
  ion_awm_mag_in: new URL('./assets/guns/sfx/ion_awm/ion_awm_mag_in.wav', import.meta.url).href,
  ion_awm_rack_pull: new URL('./assets/guns/sfx/ion_awm/ion_awm_rack_pull.wav', import.meta.url).href,
  ion_awm_rack_rel: new URL('./assets/guns/sfx/ion_awm/ion_awm_rack_rel.wav', import.meta.url).href,
  ion_awm_kill_1: new URL('./assets/guns/sfx/ion_awm/ion_awm_kill_1.mp3', import.meta.url).href,
  ion_awm_kill_2: new URL('./assets/guns/sfx/ion_awm/ion_awm_kill_2.mp3', import.meta.url).href,
  ion_awm_kill_3: new URL('./assets/guns/sfx/ion_awm/ion_awm_kill_3.mp3', import.meta.url).href,
  ion_awm_kill_4: new URL('./assets/guns/sfx/ion_awm/ion_awm_kill_4.mp3', import.meta.url).href,
  ion_awm_kill_5: new URL('./assets/guns/sfx/ion_awm/ion_awm_kill_5.mp3', import.meta.url).href
};
const footstepAssets = {
  deck_1: new URL('./assets/footsteps/deck_1.wav', import.meta.url).href,
  deck_2: new URL('./assets/footsteps/deck_2.wav', import.meta.url).href,
  deck_3: new URL('./assets/footsteps/deck_3.wav', import.meta.url).href,
  deck_4: new URL('./assets/footsteps/deck_4.wav', import.meta.url).href,
  deck_5: new URL('./assets/footsteps/deck_5.wav', import.meta.url).href,
  deck_6: new URL('./assets/footsteps/deck_6.wav', import.meta.url).href,
  stone_1: new URL('./assets/footsteps/stone_1.ogg', import.meta.url).href,
  stone_2: new URL('./assets/footsteps/stone_2.ogg', import.meta.url).href,
  stone_3: new URL('./assets/footsteps/stone_3.ogg', import.meta.url).href,
  stone_4: new URL('./assets/footsteps/stone_4.ogg', import.meta.url).href,
  stone_5: new URL('./assets/footsteps/stone_5.ogg', import.meta.url).href,
  stone_6: new URL('./assets/footsteps/stone_6.ogg', import.meta.url).href,
  land_deck: new URL('./assets/footsteps/land_deck.wav', import.meta.url).href
};
const shotGainByWeapon = {ak47: .86, m4a1: .82, awm: .68, mp5: .74, deagle: 1.18};
const gunFoleyLayers = {
  gunRackPull: {asset: 'click_light', mix: .72, synth: .28, rate: .98},
  gunRackRelease: {asset: 'click_crisp', heavyAsset: 'click_heavy', mix: .92, synth: .26, rate: 1.02},
  gunSlap: {asset: 'click_crisp', mix: .86, synth: .48, rate: 1.18},
  gunSlideClick: {asset: 'click_light', mix: .88, synth: .22, rate: 1.08},
  gunMagOut: {asset: 'click_latch', mix: .82, synth: .22, rate: 1.04},
  gunMagIn: {asset: 'click_heavy', mix: .90, synth: .28, rate: .96},
  bolt: {asset: 'click_latch', mix: .76, synth: .45, rate: .92}
};
// External foley starts just before its catalogued contact or peak, layered with CS2-inspired cold-steel synthesis.
const bladeMotionSounds = {
  butterflyAir: {asset: 'swish', offset: .040, mix: .30, pitch: 2340, ring: .046, duration: .120},
  butterflySpin: {asset: 'swish', offset: .034, mix: .42, pitch: 2940, ring: .092, duration: .118},
  butterflyTick: {asset: 'latch', offset: .048, mix: .46, pitch: 3180, ring: .19, duration: .064},
  butterflyRicochet: {asset: 'latch', offset: .047, mix: .36, pitch: 3560, ring: .20, duration: .082},
  butterflyCatch: {asset: 'latch', offset: .046, mix: .66, pitch: 1580, ring: .26, duration: .128},
  butterflySlash: {asset: 'swish', offset: .038, mix: .64, pitch: 1920, ring: .13, duration: .132},
  butterflyThrust: {asset: 'swish', offset: .035, mix: .72, pitch: 1120, ring: .16, duration: .168},
  // Inspect-only sheen: the near-silent ridge roll between showcase beats.
  butterflySheen: {asset: 'swish', offset: .012, mix: .14, pitch: 3640, ring: .062, duration: .26},
  karambitSpin: {asset: 'swish', offset: .036, mix: .44, pitch: 2740, ring: .088, duration: .142},
  karambitRing: {asset: 'swish', offset: .021, mix: .12, pitch: 3320, ring: .082, duration: .164},
  karambitFlick: {asset: 'swish', offset: .031, mix: .42, pitch: 2380, ring: .072, duration: .108},
  karambitCatch: {asset: 'latch', offset: .043, mix: .38, pitch: 2640, ring: .22, duration: .118},
  karambitCut: {asset: 'swish', offset: .034, mix: .64, pitch: 1680, ring: .13, duration: .152}
};

// Pitch and colour of the close-up recording. Keep the synthesized accents
// at their own tuning, especially the three classic profiles.
const handlingTone = {
  knife:     {rate: 1.00, cutoff:  9800, cloth: .93},
  nepal:     {rate:  .84, cutoff:  6800, cloth: 1.12},
  malay:     {rate: 1.13, cutoff: 10700, cloth: .80},
  m9:        {rate:  .88, cutoff:  7400, cloth: 1.08},
  kunai:     {rate: 1.19, cutoff: 11600, cloth: .76},
  butterfly: {rate: 1.05, cutoff: 12800, cloth: .88},
  karambit:  {rate: 1.09, cutoff:  8900, cloth: .92}
};
const bladeFeedbackDurations = {bladeGrip: .066, bladeFlesh: .125, bladeWall: .18};
const gunFoleyDurations = {
  gunCloth: .14,
  gunRackPull: .13,
  gunRackRelease: .12,
  gunSlap: .14,
  gunSlideClick: .10,
  gunMagOut: .12,
  gunMagIn: .13,
  gunSpinWhoosh: .18,
  gaiaShotChime: .14,
  gaiaEquipChime: .26
};

export function stepLowpass(dist = 0, behind = 0) {
  const b = Math.max(0, Math.min(1, behind));
  if (dist <= 1.2 && b <= .1) return 0;
  const dNorm = Math.max(0, Math.min(1, dist / 22));
  // Air-absorption curve: 0m ~14kHz, 10m ~3.7kHz, 18m ~1.5kHz, 22m ~1.25kHz
  let hz = 1250 + 12750 * Math.pow(1 - dNorm, 2.7);
  // Pinna behind-head occlusion: distinctly darker when enemy steps are behind the listener
  if (b > .05) {
    const behindCap = 1100 + 3600 * Math.pow(1 - dNorm, 1.3);
    hz = Math.min(hz * (1 - .38 * b), hz * (1 - b) + behindCap * b);
  }
  return Math.max(950, Math.min(18500, hz));
}

// One-time offline mastering for CC0 footstep clips: transient alignment, Valorant/CS2 spectral balancing, heel-to-toe roll, and RMS loudness matching.
export async function processFootstepBuffer(rawBuffer, assetKey) {
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!Offline || !rawBuffer) return rawBuffer;
  try {
    const isDeck = assetKey.startsWith('deck_') || assetKey === 'land_deck';
    const isLand = assetKey === 'land_deck';
    const variantIdx = isLand ? 0 : (Number(assetKey.slice(-1)) || 1);
    const sr = rawBuffer.sampleRate;
    const dur = isLand ? .24 : .175;
    const tau = 2 * Math.PI;

    // 1. Align raw recording to its mid-high impact transient (hp > 300Hz) so attack is instantaneous
    const rawLen = rawBuffer.length;
    const rawMono = new Float32Array(rawLen);
    for (let c = 0; c < rawBuffer.numberOfChannels; c++) {
      const ch = rawBuffer.getChannelData(c);
      for (let i = 0; i < rawLen; i++) rawMono[i] += ch[i] / rawBuffer.numberOfChannels;
    }
    const envWin = Math.max(16, Math.round(.002 * sr));
    const hpC = 1 - Math.exp(-tau * 320 / sr);
    let hpState = 0, bestE = 0, peakIdx = 0, runSum = 0;
    const hpArr = new Float32Array(rawLen);
    for (let i = 0; i < rawLen; i++) {
      hpState += hpC * (rawMono[i] - hpState);
      const h = rawMono[i] - hpState;
      hpArr[i] = h;
      runSum += h * h;
      if (i >= envWin) runSum -= hpArr[i - envWin] * hpArr[i - envWin];
      if (runSum > bestE) { bestE = runSum; peakIdx = Math.max(0, i - (envWin >> 1)); }
    }
    const preRoll = Math.round(.0016 * sr);
    const startIdx = Math.max(0, peakIdx - preRoll);
    const keepLen = Math.min(rawLen - startIdx, Math.ceil((isLand ? .12 : .075) * sr));
    const trimmedBuf = new Offline(1, Math.max(64, keepLen), sr).createBuffer(1, Math.max(64, keepLen), sr);
    const trimOut = trimmedBuf.getChannelData(0);
    let trimPeak = 0;
    for (let i = 0; i < keepLen; i++) {
      const t = i / sr;
      const fadeIn = Math.min(1, t / .0008);
      // Rapid tight decay on raw clip so it reinforces the heel transient without 13ms ripples
      const decayRate = isLand ? 30 : (isDeck ? 85 : 98);
      const env = fadeIn * Math.exp(-decayRate * Math.max(0, t - .0035));
      const fadeOut = Math.min(1, (keepLen - 1 - i) / Math.max(1, .008 * sr));
      const v = rawMono[startIdx + i] * env * fadeOut;
      trimOut[i] = v;
      if (Math.abs(v) > trimPeak) trimPeak = Math.abs(v);
    }
    if (trimPeak > 1e-4) {
      const s = .85 / trimPeak;
      for (let i = 0; i < keepLen; i++) trimOut[i] *= s;
    }

    const offline = new Offline(2, Math.ceil(dur * sr), sr);

    // Master tonal bus: tight low cleanup + Valorant presence lift + gentle top roll-off
    const bus = offline.createGain();
    bus.gain.value = 1;
    const mHp = offline.createBiquadFilter();
    mHp.type = 'highpass'; mHp.frequency.value = isLand ? 70 : 82; mHp.Q.value = .72;
    const mPres = offline.createBiquadFilter();
    mPres.type = 'peaking'; mPres.frequency.value = isDeck ? 3100 : 3400; mPres.Q.value = 1.1; mPres.gain.value = 3.2;
    const mLp = offline.createBiquadFilter();
    mLp.type = 'lowpass'; mLp.frequency.value = isDeck ? 5400 : 6200; mLp.Q.value = .68;
    bus.connect(mHp);
    mHp.connect(mPres);
    mPres.connect(mLp);
    mLp.connect(offline.destination);

    // Layer 1: Cleaned organic surface texture from aligned CC0 recording
    const rawSrc = offline.createBufferSource();
    rawSrc.buffer = trimmedBuf;
    const hp1 = offline.createBiquadFilter();
    hp1.type = 'highpass'; hp1.frequency.value = isDeck ? 210 : 240; hp1.Q.value = .75;
    const hp2 = offline.createBiquadFilter();
    hp2.type = 'highpass'; hp2.frequency.value = isDeck ? 210 : 150; hp2.Q.value = .75;
    const midEq = offline.createBiquadFilter();
    midEq.type = 'peaking';
    midEq.frequency.value = isDeck ? 420 : 2700;
    midEq.Q.value = 1.25;
    midEq.gain.value = isDeck ? -4.5 : 1.5;
    const rawGain = offline.createGain();
    rawGain.gain.value = isLand ? .24 : (isDeck ? .26 : .26);
    rawSrc.connect(hp1);
    hp1.connect(hp2);
    hp2.connect(midEq);
    midEq.connect(rawGain);
    rawGain.connect(bus);
    rawSrc.start(0);

    // Layer 2: Tactical boot heel strike + surface signature + controlled heel-to-toe roll
    const synLen = Math.ceil(dur * sr);
    const synBuf = offline.createBuffer(2, synLen, sr);
    const synL = synBuf.getChannelData(0);
    const synR = synBuf.getChannelData(1);

    let seed = 4129 + variantIdx * 7919 + (isDeck ? 131 : 617);
    const vSpread = ((variantIdx - 3.5) / 3.5); // -0.71 .. +0.71 per variant
    const toeDelay = isLand ? .034 : (.035 + ((variantIdx * 5) % 6) * .0026); // 35..48ms natural heel-to-toe timing
    let lpSub = 0, lpMid = 0, lpPresLo = 0, lpPresHi = 0, lpAir = 0;
    const cSub = 1 - Math.exp(-tau * 260 / sr);
    const cMid = 1 - Math.exp(-tau * (isDeck ? 1350 : 1550) / sr);
    const cPresLo = 1 - Math.exp(-tau * (isDeck ? 2000 : 2200) / sr);
    const cPresHi = 1 - Math.exp(-tau * (isDeck ? 4100 : 4500) / sr);
    const cAir = 1 - Math.exp(-tau * 7600 / sr);
    let weightPhase = 0;
    const plateF1 = 820 + vSpread * 52;
    const plateF2 = 1660 + vSpread * 95;
    const plateF3 = 2860 + vSpread * 140;
    const stoneF1 = 1680 + vSpread * 115;
    const stoneF2 = 3240 + vSpread * 180;

    for (let i = 0; i < synLen; i++) {
      const t = i / sr;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const w = seed / 2147483648 - 1;
      lpSub += cSub * (w - lpSub);
      lpMid += cMid * (w - lpMid);
      lpPresLo += cPresLo * (w - lpPresLo);
      lpPresHi += cPresHi * (w - lpPresHi);
      lpAir += cAir * (w - lpAir);

      const midBand = lpMid - lpSub;
      const presBand = lpPresHi - lpPresLo;
      const airBand = lpAir - lpPresHi;

      // Ultra-snappy boot heel contact (~1.4ms ramp) so attack stays 1.5-4.5ms
      const atk = Math.min(1, t / .0014);

      // (a) Tight boot weight thump (fast 220->82Hz sweep + 195Hz sole-body punch: solid boot weight, <150Hz ~8-18%)
      const wFreq = (isLand ? 74 : 80) + (isLand ? 140 : 140) * Math.exp(-155 * t);
      weightPhase += tau * wFreq / sr;
      const weightAmp = isLand ? .165 : (isDeck ? .145 : .108);
      const weight = weightAmp * atk * Math.sin(weightPhase) * Math.exp(-(isLand ? 74 : 98) * t)
        + (isLand ? .115 : (isDeck ? .092 : .076)) * atk * Math.sin(tau * (195 + vSpread * 14) * t) * Math.exp(-130 * t);

      // (b) Crisp boot sole slap (tight decay leaves clean gap before toe-off roll)
      const soleMid = (isLand ? .56 : .48) * atk * midBand * Math.exp(-(isLand ? 98 : 155) * t);
      const solePres = (isLand ? .88 : (isDeck ? .78 : .76)) * atk * presBand * Math.exp(-(isLand ? 118 : 172) * t);
      const soleAir = (isLand ? .16 : (isDeck ? .14 : .17)) * atk * airBand * Math.exp(-195 * t);

      // (c) Material micro-signature (damped steel deck ring vs hard stone crisp tap)
      let mat = 0;
      if (isDeck) {
        mat = (.068 * Math.sin(tau * plateF1 * t)
          + .054 * Math.sin(tau * plateF2 * t)
          + .038 * Math.sin(tau * plateF3 * t)) * atk * Math.exp(-125 * t);
      } else {
        mat = (.055 * Math.sin(tau * stoneF1 * t)
          + .042 * Math.sin(tau * stoneF2 * t)) * atk * Math.exp(-160 * t);
      }

      // (d) Consistent, controlled heel-to-toe forefoot roll (-8.5..-13dB at 35-48ms, never double-hit)
      let toe = 0;
      const dt = t - toeDelay;
      if (dt > 0) {
        const toeEnv = Math.min(1, dt / .0035) * Math.exp(-(isLand ? 62 : 78) * dt);
        const toeScale = isLand ? .32 : (isDeck ? .44 : .37);
        const toeBody = (isLand ? .11 : (isDeck ? .15 : .145)) * Math.min(1, dt / .0032)
          * (.60 * Math.sin(tau * (245 + vSpread * 18) * dt)
            + .26 * Math.sin(tau * (680 + vSpread * 42) * dt)
            + .14 * Math.sin(tau * (1850 + vSpread * 95) * dt))
          * Math.exp(-95 * dt);
        toe = toeScale * toeEnv * (.72 * presBand + .48 * midBand + .10 * airBand) + toeBody;
      }

      // (e) Subtle tactical gear/cloth breath anchored softly behind the forefoot roll
      const dtCloth = Math.max(0, t - toeDelay);
      const clothEnv = t >= toeDelay ? Math.sin(Math.PI * Math.min(1, dtCloth / .060)) * Math.exp(-36 * dtCloth) : 0;
      const cloth = (isLand ? .038 : .018) * (presBand * .65 + midBand * .35) * clothEnv;

      const fadeOut = Math.min(1, (dur - t) / .020);
      const val = (weight + soleMid + solePres + soleAir + mat + toe + cloth) * fadeOut;
      synL[i] = val + airBand * .018 * Math.exp(-110 * t) * fadeOut;
      synR[i] = val - airBand * .018 * Math.exp(-110 * t) * fadeOut;
    }
    const synSrc = offline.createBufferSource();
    synSrc.buffer = synBuf;
    synSrc.connect(bus);
    synSrc.start(0);

    const rendered = await offline.startRendering();

    // 3. Match active-region RMS across all variants & surfaces, with gentle transparent peak safety
    const len = rendered.length;
    const ch0 = rendered.getChannelData(0);
    const ch1 = rendered.getChannelData(1);
    const mWin = Math.max(16, Math.round(.002 * sr));
    const mHop = Math.max(4, Math.round(.0005 * sr));
    const env = [];
    let maxE = 0;
    for (let i = 0; i + mWin <= len; i += mHop) {
      let s = 0;
      for (let k = 0; k < mWin; k++) { const m = .5 * (ch0[i + k] + ch1[i + k]); s += m * m; }
      const r = Math.sqrt(s / mWin);
      env.push(r);
      if (r > maxE) maxE = r;
    }
    if (maxE > 1e-5) {
      let on = 0, last = env.length - 1;
      for (let i = 0; i < env.length; i++) { if (env[i] > maxE * .0316) { on = i; break; } }
      for (let i = env.length - 1; i >= on; i--) { if (env[i] > maxE * .01) { last = i; break; } }
      const a0 = on * mHop, a1 = Math.min(len, last * mHop + mWin);
      let sumSq = 0;
      for (let i = a0; i < a1; i++) { const m = .5 * (ch0[i] + ch1[i]); sumSq += m * m; }
      const activeRms = Math.sqrt(sumSq / Math.max(1, a1 - a0));
      const targetRms = isLand ? .205 : .172;
      const gain = activeRms > 1e-5 ? targetRms / activeRms : 1;
      for (let i = 0; i < len; i++) {
        let l = ch0[i] * gain, r = ch1[i] * gain;
        if (Math.abs(l) > .78) l = Math.sign(l) * (.78 + .14 * Math.tanh((Math.abs(l) - .78) / .14));
        if (Math.abs(r) > .78) r = Math.sign(r) * (.78 + .14 * Math.tanh((Math.abs(r) - .78) / .14));
        ch0[i] = l;
        ch1[i] = r;
      }
    }
    return rendered;
  } catch {
    return rawBuffer;
  }
}

// Short, cached Web Audio samples with idle prewarming and classic CF kill cues.
export function createDeckAudio() {
  let context, samples, master;
  let volume = .8, beat = 0, waterIn = 0, gullIn = 8;
  let enabled = false, prewarmed = false, prewarmIdx = 0;
  let countdown = .10, foot = 0, lastStepIdx = 0, surface = 'deck';
  let akFinish = 'gaia';
  let m4Finish = M4_CHAMPIONS_FINISH;
  let awmFinish = 'reaver';
  let mp5Finish = 'overdrive';
  let deagleFinish = 'singularity';
  const playing = new Set();
  const handlingVoices = new Map();

  function stopBladeSounds() {
    if (!handlingVoices.size) return;
    const now = context.currentTime;
    for (const [source, gain] of handlingVoices) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, .004);
      source.stop(now + .022);
    }
    handlingVoices.clear();
  }

  function pickRealStep() {
    if (!samples) return null;
    // Non-repeating random selection across 6 real-recorded surface steps (prevents robotic loops)
    let idx = 1 + Math.floor(Math.random() * 6);
    if (idx === lastStepIdx) idx = (idx % 6) + 1;
    lastStepIdx = idx;
    return samples[surface + '_' + idx] || samples['deck_' + idx] || null;
  }

  function makeSample(duration, synth, pan = 0) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(2, Math.ceil(duration * rate), rate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    const angle = (pan + 1) * Math.PI / 4;
    const l = Math.cos(angle), r = Math.sin(angle);
    for (let i = 0; i < left.length; i++) {
      const t = i / rate;
      const fade = Math.min(1, t / .0025, Math.max(0, (duration - t) / .016));
      const value = synth(t) * fade;
      left[i] = l * value;
      right[i] = r * value;
    }
    return buffer;
  }

  function activeRifleFinish(weapon) {
    if (weapon === 'm4a1' && (m4Finish === M4_GHOST_FINISH || m4Finish === M4_CHAMPIONS_FINISH || m4Finish === M4_RECON_FINISH || m4Finish === M4_PRIMORDIUM_FINISH)) return m4Finish;
    if (weapon === 'ak47' && (akFinish === AK_PRISM_FINISH || akFinish === AK_EXO_FINISH)) return akFinish;
    return '';
  }

  function rifleCue(finish, kind, multi = 1, head = false) {
    const key = finish + ':' + kind + ':' + multi + ':' + head;
    return samples[key] ??= makeRifleFinishCue(makeSample, finish === AK_PRISM_FINISH, kind, multi, head);
  }

  function shoe(side, fast) {
    let seed = 8374 + side * 321, lp = 0, mp = 0, hp = 0, prev = 0;
    const base = (fast ? 96 : 82) + side * 5;
    const tau = 2 * Math.PI;
    const lpCoeff = 1 - Math.exp(-tau * 680 / context.sampleRate);
    const mpCoeff = 1 - Math.exp(-tau * 3600 / context.sampleRate);
    const hpCoeff = 1 - Math.exp(-tau * 1800 / context.sampleRate);
    return makeSample(.21, t => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      lp += lpCoeff * (white - lp);
      mp += mpCoeff * (white - mp);
      hp += hpCoeff * (white - hp);
      const crisp = mp - hp;
      const grit = hp - lp;
      // Crisp Valorant/CS2 tactical boot heel strike (t=0) + distinct toe-off roll (t=0.040s)
      const heel = .40 * Math.sin(tau * (base * t + .52 * (1 - Math.exp(-46 * t)))) * Math.exp(-42 * t);
      const heelSnap = (.34 * crisp + .18 * grit + .12 * (white - prev)) * Math.exp(-105 * t);
      prev = white;
      const dtToe = t - .040;
      const toe = dtToe > 0 ? (.24 * crisp + .16 * grit + .12 * lp) * Math.exp(-78 * dtToe) : 0;
      const plate = surface === 'deck'
        ? (.065 * Math.sin(tau * (440 + side * 24) * t) + .042 * Math.sin(tau * (1080 + side * 47) * t)) * Math.exp(-52 * t)
        : 0;
      return Math.max(-.92, Math.min(.92, (heel + heelSnap + toe + plate) * (fast ? 1.06 : .84)));
    }, side ? .10 : -.10);
  }

  // CS2 AWP 5-layer stereo synthesis: supersonic N-wave crack + 1-3kHz chest punch + sub sweep + bolt ring + rolling stereo thunder tail.
  function awpBlast() {
    const rate = context.sampleRate;
    const duration = 2.15;
    const len = Math.ceil(duration * rate);
    const buffer = context.createBuffer(2, len, rate);
    const outL = buffer.getChannelData(0);
    const outR = buffer.getChannelData(1);
    const tau = 2 * Math.PI;

    let seedL = 19471, seedR = 52837;
    let bpLo = 0, bpHi = 0;
    let tailL = 0, tailR = 0;
    let bodyPhase = 0;
    const bpLoCoeff = 1 - Math.exp(-tau * 920 / rate);
    const bpHiCoeff = 1 - Math.exp(-tau * 3200 / rate);
    const reflections = [
      [.085, .30, -.34],
      [.185, .24, .38],
      [.320, .18, -.28],
      [.510, .13, .26],
      [.780, .085, -.20]
    ];

    for (let i = 0; i < len; i++) {
      const t = i / rate;
      seedL = (Math.imul(seedL, 1664525) + 1013904223) >>> 0;
      seedR = (Math.imul(seedR, 1664525) + 1013904223) >>> 0;
      const nL = seedL / 2147483648 - 1;
      const nR = seedR / 2147483648 - 1;
      const nMono = .5 * (nL + nR);

      // 1. Supersonic N-wave spike + ultra-fast broadband crack (0-12ms)
      let nWave = 0;
      if (t < .0065) {
        const u = t / .0065;
        nWave = (1 - 2 * u) * Math.exp(-u * 1.4) * .56;
      }
      const crack = nWave + nMono * (.62 * Math.exp(-420 * t) + .34 * Math.exp(-125 * t));

      // 2. Aggressive 1-3kHz mid punch (~38ms decay)
      bpLo += bpLoCoeff * (nMono - bpLo);
      bpHi += bpHiCoeff * (nMono - bpHi);
      const midPunch = (bpHi - bpLo) * .92 * Math.exp(-28 * t);

      // 3. Heavy .338 sub body sweep (138Hz -> 58Hz) + 44Hz chest rumble
      const instFreq = 58 + 80 * Math.exp(-32 * t);
      bodyPhase += tau * instFreq / rate;
      const body = .66 * Math.sin(bodyPhase) * Math.exp(-9.8 * t)
        + .36 * Math.sin(tau * 44 * t) * Math.exp(-7.2 * t)
        + .20 * Math.sin(tau * 185 * t * Math.exp(-2.8 * t)) * Math.exp(-24 * t);

      // 4. Subtle steel receiver/bolt metallic ring
      const ring = (.075 * Math.sin(tau * 2140 * t) + .052 * Math.sin(tau * 3420 * t) + .030 * Math.sin(tau * 5180 * t)) * Math.exp(-58 * t);

      // 5. Rolling CS2 thunder tail: time-darkening decorrelated stereo lowpass noise + 5 discrete reflections
      const tailCut = 380 + 1150 * Math.exp(-2.4 * t);
      const tailCoeff = 1 - Math.exp(-tau * tailCut / rate);
      tailL += tailCoeff * (nL - tailL);
      tailR += tailCoeff * (nR - tailR);
      const tailEnv = Math.min(1, t / .028) * Math.exp(-1.85 * Math.max(0, t - .02));
      let reflL = 0, reflR = 0;
      for (let r = 0; r < reflections.length; r++) {
        const [dt0, amp, panR] = reflections[r];
        const dt = t - dt0;
        if (dt > 0 && dt < .42) {
          const env = amp * Math.min(1, dt / .008) * Math.exp(-9.5 * dt);
          reflL += tailL * env * (1 - panR * .55);
          reflR += tailR * env * (1 + panR * .55);
        }
      }

      const fade = Math.min(1, t / .0012, Math.max(0, (duration - t) / .14));
      const core = crack + midPunch + body + ring;
      const rawL = (core + tailL * .62 * tailEnv + reflL) * fade;
      const rawR = (core + tailR * .62 * tailEnv + reflR) * fade;
      outL[i] = Math.tanh(rawL * 1.12) * .94;
      outR[i] = Math.tanh(rawR * 1.12) * .94;
    }
    return buffer;
  }

  // Classic CrossFire transport-ship style kill / headshot / multi-kill / knife / grenade stingers.
  function cfKillSound(headshot, multi = 1, weapon = '', first = false) {
    const tau = 2 * Math.PI;
    const knife = isMelee(weapon);
    const grenade = weapon === 'he';
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    const semi = steps[Math.min(Math.max(1, multi) - 1, steps.length - 1)];
    const mult = Math.pow(2, semi / 12);
    const root = (knife ? 392 : grenade ? 349.23 : 493.88) * mult;
    let seed = 9187 + multi * 97 + (headshot ? 31 : 0) + (first ? 13 : 0);
    let lp = 0;

    function metal(t, pitch, level, decay = 22) {
      if (t < 0) return 0;
      const env = level * Math.min(1, t / .002) * Math.exp(-decay * t);
      return env * (
        Math.sin(tau * pitch * t) +
        .42 * Math.sin(tau * pitch * 1.998 * t) +
        .24 * Math.sin(tau * pitch * 2.98 * t) +
        .12 * Math.sin(tau * pitch * 4.18 * t)
      );
    }

    const dur = (multi >= 4 || first || headshot) ? .56 : multi >= 2 ? .46 : .34;
    return makeSample(dur, t => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      lp += .18 * (noise - lp);

      // Punchy sub impact.
      const sub = .36 * Math.sin(tau * (96 * t + 2.1 * (1 - Math.exp(-46 * t)))) * Math.exp(-26 * t);
      // Crisp metallic transient.
      const snap = .22 * (noise - lp) * Math.exp(-165 * t);

      let out = sub + snap;

      if (headshot) {
        // Signature CF golden headshot: bright steel helmet crack + high ringing ping.
        const crack = .34 * noise * Math.exp(-110 * t) + .24 * Math.sin(tau * 620 * t) * Math.exp(-48 * t);
        const ping =
          metal(t, 2460, .28, 28) +
          metal(t, 3780, .18, 36) +
          metal(t - .022, root * 2.0, .26, 15) +
          metal(t - .065, root * 2.498, .22, 13);
        out += crack + ping;
      } else {
        // Classic crisp metallic kill chime.
        out += metal(t, root, .24, 19) + metal(t - .034, root * 1.498, .25, 16);
      }

      if (first) {
        // First Kill heroic brass-like double accent.
        out += metal(t - .05, 587.33, .22, 12) + metal(t - .12, 880, .24, 10);
      }

      if (multi >= 2) {
        // Escalating multi-kill pulses.
        const count = Math.min(4, multi);
        for (let k = 1; k < count; k++) {
          out += metal(t - k * .058, root * (1.25 + k * .25), .20, 14);
        }
        if (multi >= 4) {
          // Ultra / Unbreakable / Unbelievable dramatic power chord & shimmer.
          out += .24 * Math.sin(tau * (root * .5) * t) * Math.exp(-8 * t) +
                 metal(t - .14, root * 3.0, .18, 11);
        }
      }

      if (knife) {
        // Blade unsheath slash sweep + cold steel ring.
        const slash = .30 * (noise - lp) * Math.sin(Math.PI * Math.min(1, t / .14)) * Math.exp(-16 * t);
        const blade = metal(t - .018, 1840 + 420 * Math.exp(-18 * t), .24, 20);
        out += slash + blade;
      } else if (grenade) {
        // Heavy low boom resonance + shrapnel sizzle.
        out += .32 * Math.sin(tau * 58 * t * Math.exp(-2.2 * t)) * Math.exp(-7 * t) +
               .16 * lp * Math.exp(-9 * t);
      }

      return Math.max(-.95, Math.min(.95, out));
    });
  }

  function getFoot(sprint, side) {
    const key = (sprint ? 'run_' : 'walk_') + side;
    if (!samples[key]) samples[key] = shoe(side, sprint);
    return samples[key];
  }

  function sampleFor(kind, weapon = '', head = false) {
    if (kind === 'bladeCloth') {
      if (samples.bladeCloth) return samples.bladeCloth;
      // A short glove rub followed by a quieter sleeve rustle.
      const alpha = hz => 1 - Math.exp(-2 * Math.PI * hz / context.sampleRate);
      const a = alpha(260), b = alpha(1480), c = alpha(5100);
      let seed = 3721, lo = 0, mid = 0, hi = 0;
      return samples.bladeCloth = makeSample(.125, t => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        lo += a * (noise - lo);
        mid += b * (noise - mid);
        hi += c * (noise - hi);
        const rub = Math.exp(-(((t - .019) / .016) ** 2));
        const fold = Math.exp(-(((t - .061) / .028) ** 2));
        return (mid - lo) * (.55 * rub + .33 * fold) + (hi - mid) * (.21 * rub + .06 * fold);
      });
    }
    const key = kind + weapon + (head ? 'Head' : '');
    if (samples[key]) return samples[key];
    if(Object.hasOwn(bayonetSounds,kind)){
      return samples[key]=makeSample(bayonetSounds[kind][0],bayonetSample(kind,head,context.sampleRate));
    }
    if(Object.hasOwn(kunaiSounds,kind)){
      return samples[key]=makeSample(kunaiSounds[kind][0],kunaiSample(kind,head,context.sampleRate));
    }
    const classic=classicSound(kind,weapon);
    if(classic)return samples[key]=makeSample(classic[0],bayonetSample(kind,head,context.sampleRate,classic));
    const freq = {ak47: 94, m4a1: 118, mp5: 155, awm: 61, deagle: 83}[weapon] || 110;
    const isBlade = isMelee(weapon);
    const motion = bladeMotionSounds[kind];
    const duration = motion?.duration ?? bladeFeedbackDurations[kind] ?? gunFoleyDurations[kind] ?? ({
      sea: 3.2, gull: .62, step: .18, land: .23, jump: .14, death: .22, hurt: .12, scope: .075, timber: .15, clang: .19, dry: .06,
      shot: weapon === 'awm' ? .52 : .24, explode: .75, bolt: .34, reload: .42, bounce: .11, pulse: .21, hit: .09,
      equip: isBlade ? .26 : .14, light: isBlade ? .18 : .14, heavy: isBlade ? .28 : .18,
      c4Key: .075, c4Planted: .44, c4Beep: .11, c4DefuseStart: .25, c4Defused: .46, c4Explode: 1.65,
      smokePop: .95, prepTick: .065, roundStart: .32, roundWin: .56, roundLoss: .54
    }[kind] || .14);
    let seed = 3492, lp = 0, mp = 0;
    samples[key] = makeSample(duration, t => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      lp += .13 * (white - lp);
      mp += .42 * (white - mp);
      const midBand = mp - lp, highBand = white - mp;
      if (motion) {
        const tau = 2 * Math.PI;
        const u = Math.min(1, t / duration);
        if (kind === 'butterflyTick') {
          // CS2 signature balisong titanium-on-tang clack: ultra-dry dual micro-impulse + tight inharmonic titanium modes
          const hit1 = Math.exp(-420 * t) * (.34 * (white - lp) + .26 * Math.sin(tau * 3140 * t) + .16 * Math.sin(tau * 5080 * t) + .09 * Math.sin(tau * 7620 * t));
          const dt2 = t - .009;
          const hit2 = dt2 > 0 ? Math.exp(-360 * dt2) * (.20 * (white - lp) + .19 * Math.sin(tau * 2420 * dt2) + .11 * Math.sin(tau * 4310 * dt2)) : 0;
          const body = .09 * Math.sin(tau * 480 * t) * Math.exp(-130 * t);
          return Math.max(-.93, Math.min(.93, hit1 + hit2 + body));
        }
        if (kind === 'butterflyAir') {
          // Agile balisong opening whip: crisp rising air-cut + micro pivot click at onset
          const env = Math.sin(Math.PI * u) ** 1.5;
          const peak = Math.exp(-(((t - .030) / .024) ** 2));
          const air = (midBand * .24 + highBand * .20) * (.45 * env + .82 * peak);
          const pivot = Math.exp(-380 * t) * (.15 * highBand + .11 * Math.sin(tau * 3620 * t));
          return Math.max(-.9, Math.min(.9, air + pivot));
        }
        if (kind === 'butterflySpin') {
          // Centrifugal dual-handle flutter: brisk Doppler whoosh with subtle handle-whir modulation + steel whisper
          const env = Math.sin(Math.PI * u) ** 1.4;
          const flutter = .78 + .22 * Math.sin(tau * 32 * t);
          const air = (midBand * .28 + highBand * .22) * env * flutter;
          const bearing = .085 * Math.exp(-48 * t) * (Math.sin(tau * 3120 * t) + .42 * Math.sin(tau * 4890 * t));
          const tick = Math.exp(-340 * t) * .12 * Math.sin(tau * 4120 * t);
          return Math.max(-.91, Math.min(.91, air + bearing + tick));
        }
        if (kind === 'butterflySheen') {
          // Near-silent hollow-grind bevel whisper during inspect admiration
          const breath = Math.sin(Math.PI * u) ** 2;
          const air = (.08 * midBand + .06 * highBand) * breath;
          const glint = (.048 * Math.sin(tau * 3680 * t) + .026 * Math.sin(tau * 5620 * t)) * breath;
          return Math.max(-.82, Math.min(.82, air + glint));
        }
        if (kind === 'butterflySlash') {
          // CS2 fast razor whip-slash: early aggressive air-tear + tight wrist snap + cold edge zip
          const peak = Math.exp(-(((t - .026) / .022) ** 2));
          const env = Math.sin(Math.PI * u) ** 1.45;
          const cut = (midBand * .36 + highBand * .34) * (.35 * env + .98 * peak);
          const snap = .20 * Math.sin(tau * (175 * t + .38 * (1 - Math.exp(-62 * t)))) * Math.exp(-52 * t);
          const edge = .105 * Math.exp(-58 * t) * (Math.sin(tau * 2260 * t) + .45 * Math.sin(tau * 3780 * t)) * (.5 + .5 * peak);
          return Math.max(-.93, Math.min(.93, cut + snap + edge));
        }
        if (kind === 'butterflyThrust') {
          // CS2 heavy viper lunge: deep air rush + mechanical tension click + needle-tip hiss
          const peak = Math.exp(-(((t - .038) / .030) ** 2));
          const env = Math.sin(Math.PI * u) ** 1.5;
          const click = Math.exp(-360 * t) * (.18 * highBand + .15 * Math.sin(tau * 2980 * t));
          const rush = (midBand * .40 + highBand * .26) * (.40 * env + .96 * peak) + .26 * lp * (env + .75 * peak);
          const punch = .26 * Math.sin(tau * (108 * t + .58 * (1 - Math.exp(-46 * t)))) * Math.exp(-30 * t);
          const hiss = .095 * Math.exp(-45 * t) * Math.sin(tau * (2640 - 420 * u) * t) * peak;
          return Math.max(-.94, Math.min(.94, click + rush + punch + hiss));
        }
        if (kind === 'butterflyCatch') {
          // Authentic balisong double-clack (tang lock + handle mate 18ms apart) + gloved palm thud + subtle T-latch clink!
          const c1 = Math.exp(-320 * t) * (.28 * (white - lp) + .22 * Math.sin(tau * 2680 * t) + .12 * Math.sin(tau * 4890 * t));
          const dt2 = t - .018;
          const c2 = dt2 > 0 ? Math.exp(-290 * dt2) * (.32 * (white - lp) + .26 * Math.sin(tau * 1840 * dt2) + .14 * Math.sin(tau * 3420 * dt2)) : 0;
          const palm = .34 * Math.sin(tau * (138 * t + .45 * (1 - Math.exp(-55 * t)))) * Math.exp(-42 * t);
          const dt3 = t - .044;
          const latch = dt3 > 0 ? .11 * Math.sin(tau * 3960 * dt3) * Math.exp(-140 * dt3) : 0;
          return Math.max(-.92, Math.min(.92, c1 + c2 + palm + latch));
        }
        if (kind === 'butterflyRicochet') {
          // Gloved knuckle bounce + crisp titanium spine ping
          const tap = .24 * Math.sin(tau * 320 * t) * Math.exp(-76 * t) + .22 * (white - lp) * Math.exp(-280 * t);
          const ring = (.18 * Math.sin(tau * 3560 * t) + .11 * Math.sin(tau * 5740 * t) + .06 * Math.sin(tau * 8120 * t)) * Math.exp(-52 * t);
          return Math.max(-.91, Math.min(.91, tap + ring));
        }
        if (kind === 'karambitSpin') {
          // CS2 Karambit curved-blade arc whoosh: silky Doppler sweep + glassy high-steel whisper
          const env = Math.sin(Math.PI * u) ** 1.55;
          const peak = Math.exp(-(((t - .044) / .030) ** 2));
          const air = (midBand * .27 + highBand * .25) * (.44 * env + .86 * peak) + .11 * lp * env;
          const glint = (.072 * Math.sin(tau * (3080 + 480 * u) * t) + .038 * Math.sin(tau * 4920 * t) + .018 * Math.sin(tau * 7140 * t)) * env * Math.exp(-24 * t);
          return Math.max(-.9, Math.min(.9, air + glint));
        }
        if (kind === 'karambitFlick') {
          // Agile wrist-flick whip + crisp finger-ring bearing micro-tick
          const env = Math.sin(Math.PI * u) ** 1.45;
          const peak = Math.exp(-(((t - .026) / .020) ** 2));
          const whip = (midBand * .26 + highBand * .28) * (.38 * env + .92 * peak);
          const ringTick = Math.exp(-360 * t) * (.14 * highBand + .12 * Math.sin(tau * 4180 * t));
          const shimmer = .058 * Math.sin(tau * 2760 * t) * Math.exp(-54 * t);
          return Math.max(-.9, Math.min(.9, whip + ringTick + shimmer));
        }
        if (kind === 'karambitRing') {
          // A brief shimmer that leaves room between consecutive rotations.
          const swell = Math.sin(Math.PI * u);
          const air = (midBand * .21 + highBand * .082) * swell * swell;
          const hum = (.039 * Math.sin(tau * (2930 - 165 * u) * t) + .017 * Math.sin(tau * 4720 * t)) * Math.exp(-25 * t);
          return Math.max(-.84, Math.min(.84, air + hum));
        }
        if (kind === 'karambitCut') {
          // CS2 razor-talon slash: crisp early air-tear + tight wrist snap + curved-edge zip
          const peak = Math.exp(-(((t - .028) / .024) ** 2));
          const env = Math.sin(Math.PI * u) ** 1.4;
          const tear = (midBand * .38 + highBand * .36) * (.34 * env + .98 * peak);
          const snap = .22 * Math.sin(tau * (152 * t + .44 * (1 - Math.exp(-56 * t)))) * Math.exp(-44 * t);
          const edge = .10 * Math.exp(-52 * t) * (Math.sin(tau * 2480 * t) + .42 * Math.sin(tau * 4120 * t)) * (.5 + .5 * peak);
          return Math.max(-.94, Math.min(.94, tear + snap + edge));
        }
        if (kind === 'karambitCatch') {
          // Weighty CS2 Karambit palm-clamp catch: crisp metallic ring-stop + warm gloved palm thud
          const click = Math.exp(-310 * t) * (.30 * (white - lp) + .24 * Math.sin(tau * 2640 * t) + .12 * Math.sin(tau * 4420 * t));
          const palm = .36 * Math.sin(tau * (145 * t + .42 * (1 - Math.exp(-52 * t)))) * Math.exp(-44 * t);
          return Math.max(-.92, Math.min(.92, click + palm));
        }
        const contact = motion.asset === 'latch';
        const noise = (white - lp) * (contact ? .26 * Math.exp(-340 * t) : .25 * Math.sin(Math.PI * u));
        const phase = tau * motion.pitch * t;
        const metal = (Math.sin(phase) + .38 * Math.sin(phase * 1.87) + .16 * Math.sin(phase * 2.73)) * motion.ring * Math.exp(-54 * t);
        return Math.max(-.92, Math.min(.92, noise + metal));
      }
      if (kind === 'bladeGrip') {
        const butterfly = weapon === 'butterfly';
        const pitch = butterfly ? 3240 : 2510;
        const click = (.26 * (white - lp) + .16 * Math.sin(2 * Math.PI * pitch * t)) * Math.exp(-250 * t);
        const latchTime = t - .012;
        const latch = butterfly && latchTime > 0
          ? .20 * Math.sin(2 * Math.PI * 2050 * latchTime) * Math.exp(-200 * latchTime) : 0;
        const grip = .18 * Math.sin(2 * Math.PI * 155 * t) * Math.exp(-68 * t);
        return click + latch + grip;
      }
      if (kind === 'bladeFlesh') {
        // CS2 crisp knife flesh hit: punchy pitch-drop chest thump + snappy wet tear + subtle steel bite
        const tau = 2 * Math.PI;
        const base = weapon === 'butterfly' ? 132 : 116;
        const thud = .52 * Math.sin(tau * (base * t + .62 * (1 - Math.exp(-56 * t)))) * Math.exp(-38 * t);
        const tear = (midBand * .44 + highBand * .22) * Math.exp(-68 * t) + .34 * lp * Math.exp(-52 * t);
        const bite = .20 * highBand * Math.exp(-195 * t);
        const headTick = head ? (.20 * Math.sin(tau * 1560 * t) + .12 * Math.sin(tau * 3080 * t)) * Math.exp(-92 * t) : 0;
        return Math.max(-.95, Math.min(.95, thud + tear + bite + headTick));
      }
      if (kind === 'bladeWall') {
        // CS2 cold-steel wall/metal strike: sharp impact crack + staggered inharmonic steel spark ring
        const tau = 2 * Math.PI;
        const pitch = weapon === 'butterfly' ? 2480 : 2060;
        const strike = .34 * (white - lp) * Math.exp(-175 * t) + .14 * highBand * Math.exp(-48 * t);
        const ring = (.28 * Math.sin(tau * pitch * t) + .16 * Math.sin(tau * pitch * 1.57 * t) + .09 * Math.sin(tau * pitch * 2.38 * t)) * Math.exp(-30 * t);
        const knock = .22 * Math.sin(tau * 290 * t) * Math.exp(-62 * t);
        return Math.max(-.95, Math.min(.95, strike + ring + knock));
      }
      if (kind === 'shot') {
        if (weapon === 'awm') {
          // Signature CS AWP heavy cannon crack + deep sub punch + deck reverb tail.
          const crack = (white - lp) * .52 * Math.exp(-t * 95);
          const boom = .62 * Math.sin(2 * Math.PI * (52 * t + 1.45 * (1 - Math.exp(-42 * t)))) * Math.exp(-t * 10.5);
          const bark = .32 * Math.sin(2 * Math.PI * (145 * t * Math.exp(-4 * t))) * Math.exp(-t * 24);
          const tail = lp * .82 * Math.exp(-t * 5.8);
          return Math.max(-.96, Math.min(.96, crack + boom + bark + tail));
        }
        const soft = weapon === 'm4a1' || weapon === 'mp5';
        const attack = (white - lp) * (soft ? .17 : .36) * Math.exp(-t * 160);
        const body = .42 * Math.sin(2 * Math.PI * (freq * t + .85 * (1 - Math.exp(-37 * t)))) * Math.exp(-t * (soft ? 36 : 24));
        const tail = lp * (soft ? .38 : .64) * Math.exp(-t * 23);
        return attack + body + tail;
      }
      if (kind === 'gunCloth') {
        // Tactical sling & fabric lift rustle on firearm draw
        const env = Math.sin(Math.PI * Math.min(1, t / duration)) ** 1.4;
        const cloth = (.24 * lp + .18 * midBand + .07 * highBand) * env;
        const sling = .06 * Math.sin(6.28 * (380 + 90 * t) * t) * Math.exp(-36 * t);
        return Math.max(-.85, Math.min(.85, cloth + sling));
      }
      if (kind === 'gunRackPull') {
        // Metallic charging-handle / bolt draw-back rail scrape + latch click
        const pitch = weapon === 'awm' ? 760 : weapon === 'ak47' ? 1120 : 1340;
        const click = Math.exp(-260 * t) * (.32 * highBand + .24 * Math.sin(6.28 * pitch * 1.45 * t));
        const slide = (.20 * midBand + .18 * highBand) * Math.sin(Math.PI * Math.min(1, t / duration)) * (.72 + .28 * Math.sin(6.28 * 95 * t));
        const spring = .10 * Math.sin(6.28 * (pitch + 240 * t) * t) * Math.exp(-22 * t);
        return Math.max(-.9, Math.min(.9, click + slide + spring));
      }
      if (kind === 'gunRackRelease') {
        // Punchy steel-on-steel bolt carrier slam & lock
        const base = weapon === 'awm' ? 520 : weapon === 'ak47' ? 860 : 1080;
        const impact = Math.exp(-190 * t) * (.44 * (white - lp) + .30 * Math.sin(6.28 * base * t) + .18 * Math.sin(6.28 * base * 2.15 * t));
        const thud = .22 * Math.sin(6.28 * (weapon === 'awm' ? 118 : 168) * t) * Math.exp(-44 * t);
        const dt2 = t - .016;
        const lock = dt2 > 0 ? Math.exp(-240 * dt2) * (.18 * highBand + .14 * Math.sin(6.28 * base * 1.65 * dt2)) : 0;
        return Math.max(-.94, Math.min(.94, impact + thud + lock));
      }
      if (kind === 'gunSlap') {
        // Iconic HK MP5 palm-slap + charging handle spring release snap
        const palm = (.38 * lp + .26 * midBand) * Math.exp(-62 * t) + .24 * Math.sin(6.28 * 145 * t) * Math.exp(-48 * t);
        const dt2 = t - .012;
        const snap = dt2 > 0 ? Math.exp(-210 * dt2) * (.36 * highBand + .24 * Math.sin(6.28 * 1480 * dt2) + .14 * Math.sin(6.28 * 2760 * dt2)) : 0;
        return Math.max(-.94, Math.min(.94, palm + snap));
      }
      if (kind === 'gunSlideClick') {
        // Tight Desert Eagle chrome hammer/slide detent click
        const c1 = Math.exp(-320 * t) * (.34 * highBand + .28 * Math.sin(6.28 * 2180 * t) + .16 * Math.sin(6.28 * 3840 * t));
        const dt2 = t - .022;
        const c2 = dt2 > 0 ? Math.exp(-240 * dt2) * (.26 * (white - lp) + .22 * Math.sin(6.28 * 1360 * dt2)) : 0;
        const body = .12 * Math.sin(6.28 * 240 * t) * Math.exp(-58 * t);
        return Math.max(-.92, Math.min(.92, c1 + c2 + body));
      }
      if (kind === 'gunMagOut') {
        // Magazine release button click + mag-well friction slide
        const latch = Math.exp(-280 * t) * (.28 * highBand + .22 * Math.sin(6.28 * 1640 * t));
        const rub = (.18 * midBand + .12 * lp) * Math.sin(Math.PI * Math.min(1, t / duration));
        return Math.max(-.88, Math.min(.88, latch + rub));
      }
      if (kind === 'gunMagIn') {
        // Solid magazine seat thud + steel catch lock click
        const thud = (.34 * lp + .24 * Math.sin(6.28 * 155 * t)) * Math.exp(-46 * t);
        const dt2 = t - .014;
        const click = dt2 > 0 ? Math.exp(-260 * dt2) * (.30 * highBand + .22 * Math.sin(6.28 * 1820 * dt2)) : 0;
        return Math.max(-.92, Math.min(.92, thud + click));
      }
      if (kind === 'gunSpinWhoosh') {
        // Weighted Desert Eagle index-finger spin air whoosh + faint trigger-guard pivot tick
        const u = Math.min(1, t / duration);
        const env = Math.sin(Math.PI * u) ** 1.5;
        const air = (.26 * lp + .24 * midBand + .10 * highBand) * env;
        const tick = Math.exp(-320 * Math.abs(t - .035)) * (.12 * highBand + .10 * Math.sin(6.28 * 2840 * t));
        return Math.max(-.88, Math.min(.88, air + tick));
      }
      if (kind === 'gaiaShotChime') {
        // Closer to Gaia's Vengeance Vandal: dry hollow-wood resonant punch + ultra-tight glassy crystal click (no long bell ring)
        const tau = 2 * Math.PI;
        const punch = .42 * Math.sin(tau * (115 + 240 * Math.exp(-38 * t)) * t) * Math.exp(-26 * t);
        const hollowWood = (.34 * Math.sin(tau * 390 * t) + .22 * Math.sin(tau * 610 * t)) * Math.exp(-44 * t);
        const snap = (.30 * highBand + .18 * midBand) * Math.exp(-190 * t);
        const glassTick = (.26 * Math.sin(tau * 2340 * t) + .18 * Math.sin(tau * 3520 * t) + .12 * Math.sin(tau * 5280 * t)) * Math.exp(-78 * t);
        return Math.max(-.96, Math.min(.96, punch + hollowWood + snap + glassTick));
      }
      if (kind === 'gaiaEquipChime') {
        // Delicate ancient-crystal harmonic shimmer on Gaia's Vengeance draw
        const tau = 2 * Math.PI;
        const shimmer = (.22 * Math.sin(tau * 1175 * t) * Math.exp(-12 * t)
          + .18 * Math.sin(tau * 1760 * t) * Math.exp(-15 * t)
          + .12 * Math.sin(tau * 2349 * t) * Math.exp(-19 * t));
        return Math.max(-.85, Math.min(.85, shimmer));
      }
      if (kind === 'bolt') {
        // Two-stage CS AWP bolt cycle: crisp pull-back clack + push-forward lock.
        const pull = Math.exp(-75 * Math.abs(t - .04)) * (.36 * (white - lp) + .22 * Math.sin(6.28 * 1180 * t));
        const push = Math.exp(-65 * Math.abs(t - .20)) * (.32 * (white - lp) + .26 * Math.sin(6.28 * 860 * t));
        return Math.max(-.9, Math.min(.9, pull + push));
      }
      if (kind === 'c4Key') {
        // Crisp CS2/CF C4 keypad beep + tactile switch click
        const tau = 2 * Math.PI;
        const beep = (.38 * Math.sin(tau * 2380 * t) + .18 * Math.sin(tau * 3570 * t)) * Math.exp(-52 * t);
        const click = .24 * highBand * Math.exp(-260 * t);
        return Math.max(-.9, Math.min(.9, beep + click));
      }
      if (kind === 'c4Planted') {
        // Ascending confirmation triple-chirp + solid mechanical lock thud
        const tau = 2 * Math.PI;
        const lock = .38 * Math.sin(tau * 118 * t) * Math.exp(-36 * t) + .22 * midBand * Math.exp(-95 * t);
        const c1 = t < .09 ? .32 * Math.sin(tau * 1760 * t) * Math.exp(-24 * t) : 0;
        const c2 = t >= .095 && t < .19 ? .34 * Math.sin(tau * 2217 * (t - .095)) * Math.exp(-24 * (t - .095)) : 0;
        const c3 = t >= .19 ? .38 * Math.sin(tau * 2637 * (t - .19)) * Math.exp(-12 * (t - .19)) : 0;
        return Math.max(-.94, Math.min(.94, lock + c1 + c2 + c3));
      }
      if (kind === 'c4Beep') {
        // Iconic piercing C4 countdown pulse (clean 3180Hz square-tinted tone)
        const tau = 2 * Math.PI;
        const env = Math.min(1, t / .002) * Math.exp(-28 * t);
        const tone = .56 * Math.sin(tau * 3180 * t) + .16 * Math.sin(tau * 6360 * t);
        return Math.max(-.92, Math.min(.92, tone * env));
      }
      if (kind === 'c4DefuseStart') {
        // Recognizable wire-clamp snap + brief electronic buzz (lets attackers hear fake/real defuses!)
        const tau = 2 * Math.PI;
        const clamp = .34 * highBand * Math.exp(-210 * t) + .24 * Math.sin(tau * 1480 * t) * Math.exp(-95 * t);
        const dt2 = t - .038;
        const wire = dt2 > 0 ? (.28 * Math.sin(tau * 1920 * dt2) + .16 * Math.sin(tau * 960 * dt2)) * Math.exp(-16 * dt2) : 0;
        return Math.max(-.92, Math.min(.92, clamp + wire));
      }
      if (kind === 'c4Defused') {
        // Bright disarm confirmation arpeggio
        const tau = 2 * Math.PI;
        const n1 = .30 * Math.sin(tau * 659.25 * t) * Math.exp(-14 * t);
        const n2 = t >= .08 ? .32 * Math.sin(tau * 880 * (t - .08)) * Math.exp(-12 * (t - .08)) : 0;
        const n3 = t >= .17 ? .36 * (Math.sin(tau * 1318.5 * (t - .17)) + .35 * Math.sin(tau * 2637 * (t - .17))) * Math.exp(-8 * (t - .17)) : 0;
        return Math.max(-.94, Math.min(.94, n1 + n2 + n3));
      }
      if (kind === 'c4Explode') {
        // Massive multi-stage C4 detonation: supersonic flash crack + tectonic sub drop + debris thunder
        const tau = 2 * Math.PI;
        const crack = .68 * white * Math.exp(-75 * t);
        const sub = .78 * Math.sin(tau * (38 * t + 1.8 * (1 - Math.exp(-18 * t)))) * Math.exp(-2.8 * t);
        const blast = (.72 * lp + .38 * midBand * Math.exp(-4.5 * t)) * Math.exp(-2.2 * t);
        const debris = .24 * highBand * Math.exp(-3.4 * t) * (.55 + .45 * Math.sin(tau * 24 * t));
        return Math.tanh((crack + sub + blast + debris) * 1.18) * .96;
      }
      if (kind === 'smokePop') {
        // Tactical smoke canister pop + pressurized gas hiss
        const tau = 2 * Math.PI;
        const pop = (.42 * Math.sin(tau * (180 * t * Math.exp(-8 * t))) + .36 * midBand) * Math.exp(-46 * t);
        const hissEnv = Math.min(1, t / .035) * Math.exp(-2.6 * Math.max(0, t - .03));
        const hiss = (.42 * highBand + .32 * midBand + .12 * lp) * hissEnv;
        return Math.max(-.92, Math.min(.92, pop + hiss));
      }
      if (kind === 'prepTick') {
        const tau = 2 * Math.PI;
        return Math.max(-.85, Math.min(.85, (.36 * Math.sin(tau * 1240 * t) + .16 * highBand * Math.exp(-240 * t)) * Math.exp(-48 * t)));
      }
      if (kind === 'roundStart') {
        const tau = 2 * Math.PI;
        const a = .34 * Math.sin(tau * 523.25 * t) * Math.exp(-15 * t);
        const b = t >= .07 ? .38 * (Math.sin(tau * 783.99 * (t - .07)) + .3 * Math.sin(tau * 1568 * (t - .07))) * Math.exp(-10 * (t - .07)) : 0;
        const sub = .24 * Math.sin(tau * 130 * t) * Math.exp(-16 * t);
        return Math.max(-.92, Math.min(.92, a + b + sub));
      }
      if (kind === 'roundWin') {
        const tau = 2 * Math.PI;
        const n1 = .30 * Math.sin(tau * 523.25 * t) * Math.exp(-9 * t);
        const n2 = t >= .09 ? .32 * Math.sin(tau * 659.25 * (t - .09)) * Math.exp(-8 * (t - .09)) : 0;
        const n3 = t >= .18 ? .38 * (Math.sin(tau * 783.99 * (t - .18)) + .4 * Math.sin(tau * 1046.5 * (t - .18))) * Math.exp(-5.5 * (t - .18)) : 0;
        return Math.max(-.94, Math.min(.94, n1 + n2 + n3));
      }
      if (kind === 'roundLoss') {
        const tau = 2 * Math.PI;
        const n1 = .32 * Math.sin(tau * 392 * t) * Math.exp(-8 * t);
        const n2 = t >= .13 ? .34 * (Math.sin(tau * 311.13 * (t - .13)) + .35 * Math.sin(tau * 155.56 * (t - .13))) * Math.exp(-5.2 * (t - .13)) : 0;
        return Math.max(-.92, Math.min(.92, n1 + n2));
      }
      if (kind === 'explode') return (.64 * lp + .28 * Math.sin(6.28 * 49 * t * Math.exp(-1.9 * t)) + .12 * white * Math.exp(-40 * t)) * Math.exp(-6 * t);
      if (kind === 'sea') return .22 * lp * (Math.sin(Math.PI * t / duration) ** 2);
      if (kind === 'gull') return .08 * Math.sin(6.28 * (960 * t + 65 * Math.sin(t * 5))) * Math.sin(Math.PI * t / duration) ** 2;
      if (['step', 'land', 'jump', 'death', 'hurt', 'timber'].includes(kind)) return (.32 * lp + .15 * Math.sin(6.28 * 84 * t)) * Math.exp(-20 * t);
      if (kind === 'scope') return (.16 * Math.sin(6.28 * 1420 * t) + .14 * (white - lp)) * Math.exp(-62 * t);
      if (kind === 'pulse') return .18 * Math.sin(6.28 * 56 * t) * Math.exp(-18 * t);
      if (kind === 'hit') {
        if (head) {
          const dink = (.32 * Math.sin(6.28 * 2460 * t) + .22 * Math.sin(6.28 * 3780 * t)) * Math.exp(-30 * t);
          const crunch = .28 * white * Math.exp(-125 * t) + .16 * Math.sin(6.28 * 340 * t) * Math.exp(-52 * t);
          return Math.max(-.9, Math.min(.9, dink + crunch));
        }
        const tick = .22 * Math.sin(6.28 * 960 * t) * Math.exp(-62 * t) + .18 * (white - lp) * Math.exp(-150 * t) + .12 * Math.sin(6.28 * 220 * t) * Math.exp(-48 * t);
        return Math.max(-.85, Math.min(.85, tick));
      }
      if (kind === 'equip' && isBlade) {
        // Signature crisp cold-steel unsheath & spin flourish per melee weapon.
        const whoosh = .26 * (white - lp) * Math.sin(Math.PI * Math.min(1, t / .16)) * Math.exp(-10 * t);
        if (weapon === 'nepal') {
          const ring = (.24 * Math.sin(6.28 * (1180 + 520 * t) * t) + .14 * Math.sin(6.28 * 2460 * t)) * Math.exp(-16 * t);
          return Math.max(-.9, Math.min(.9, whoosh * 1.15 + ring + .12 * lp * Math.exp(-14 * t)));
        }
        if (weapon === 'malay') {
          const shimmer = (.26 * Math.sin(6.28 * (2180 - 320 * t) * t) + .16 * Math.sin(6.28 * 3480 * t)) * Math.exp(-18 * t);
          return Math.max(-.9, Math.min(.9, whoosh * .9 + shimmer));
        }
        const snap = (.20 * Math.sin(6.28 * 1620 * t) + .18 * white * Math.exp(-120 * t)) * Math.exp(-22 * t);
        return Math.max(-.9, Math.min(.9, whoosh + snap));
      }
      if (kind === 'light' || kind === 'heavy' || kind === 'throw') {
        if (isBlade && kind !== 'throw') {
          const heavy = kind === 'heavy';
          const air = (heavy ? .58 : .42) * (weapon === 'malay' ? (white - lp) * .7 + lp * .5 : lp) * Math.sin(Math.PI * t / duration);
          const edgePitch = weapon === 'malay' ? 2350 : weapon === 'nepal' ? 1120 : 1580;
          const steel = (heavy ? .18 : .11) * Math.sin(6.28 * edgePitch * t) * Math.exp(-24 * t);
          return Math.max(-.9, Math.min(.9, air + steel));
        }
        return lp * Math.sin(Math.PI * t / duration) * .47;
      }
      const click = Math.exp(-68 * t) + (kind === 'reload' ? Math.exp(-76 * Math.abs(t - .26)) : 0);
      return click * (.3 * white + .15 * Math.sin(6.28 * (kind === 'bounce' ? 560 : 970) * t));
    });
    return samples[key];
  }

  function getAwpBlast() {
    if (!samples.awp_blast) samples.awp_blast = awpBlast();
    return samples.awp_blast;
  }

  const prewarmQueue = [
    ...[M4_GHOST_FINISH, AK_PRISM_FINISH].flatMap(finish =>
      ['shot', 'kill', ...rifleFinishFoley].map(kind => () => rifleCue(finish, kind))),
    ...Object.keys(bayonetSounds).map(kind=>()=>sampleFor(kind,'m9')),
    () => sampleFor('m9Flesh','m9',true),
    ...Object.keys(kunaiSounds).map(kind=>()=>sampleFor(kind,'kunai')),
    () => sampleFor('kunaiFlesh','kunai',true),
    ...['knife','nepal','malay'].flatMap(id=>[
      ...classicCueNames.map(kind=>()=>sampleFor(kind,id)),
      ()=>sampleFor('classicFlesh',id,true)
    ]),
    () => getFoot(false, 0), () => getFoot(false, 1),
    () => getFoot(true, 0), () => getFoot(true, 1),
    () => getAwpBlast(),
    () => { if (!samples.kill_b_1__) samples.kill_b_1__ = cfKillSound(false, 1, '', false); },
    () => { if (!samples.kill_h_1__) samples.kill_h_1__ = cfKillSound(true, 1, '', false); },
    () => { if (!samples.kill_b_2__) samples.kill_b_2__ = cfKillSound(false, 2, '', false); },
    () => sampleFor('shot', 'ak47'), () => sampleFor('shot', 'm4a1'),
    () => sampleFor('shot', 'mp5'), () => sampleFor('shot', 'awm'), () => sampleFor('shot', 'deagle'),
    ...Object.keys(gunFoleyDurations).map(kind => () => sampleFor(kind, kind === 'gunSlap' ? 'mp5' : kind === 'gunSlideClick' ? 'deagle' : 'ak47')),
    () => sampleFor('hit', '', false), () => sampleFor('hit', '', true),
    () => sampleFor('step'), () => sampleFor('reload', 'ak47'),
    () => sampleFor('clang'), () => sampleFor('timber'),
    () => sampleFor('equip', 'nepal'), () => sampleFor('equip', 'malay'), () => sampleFor('equip', 'knife'),
    () => sampleFor('light', 'nepal'), () => sampleFor('heavy', 'nepal'),
    () => sampleFor('bladeCloth'),
    ...Object.keys(bladeMotionSounds).map(kind => () => sampleFor(kind, kind.startsWith('karambit') ? 'karambit' : 'butterfly')),
    ...['karambit', 'butterfly'].flatMap(weapon => [
      ...Object.keys(bladeFeedbackDurations).map(kind => () => sampleFor(kind, weapon)),
      () => sampleFor('bladeFlesh', weapon, true)
    ]),
    () => sampleFor('hurt'), () => sampleFor('death')
  ];

  function schedulePrewarm() {
    if (prewarmed || !context || !samples) return;
    if (prewarmIdx >= prewarmQueue.length) { prewarmed = true; return; }
    const idle = globalThis.requestIdleCallback || (fn => setTimeout(fn, 0));
    idle(() => {
      if (!context || !samples || context.state === 'closed') return;
      if (prewarmIdx < prewarmQueue.length) {
        try { prewarmQueue[prewarmIdx++](); } catch {}
        schedulePrewarm();
      } else {
        prewarmed = true;
      }
    });
  }

  function ensureContext() {
    if (context) return true;
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return false;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      context = new Audio();
      master = context.createGain();
      master.gain.value = volume;
      const limiter = context.createDynamicsCompressor?.();
      if (limiter) {
        limiter.threshold.value = -1.5;
        limiter.knee.value = 4;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.08;
        master.connect(limiter);
        limiter.connect(context.destination);
      } else {
        master.connect(context.destination);
      }
      samples = {};
      for (const [asset, url] of Object.entries({...recordedMeleeAssets, ...butterflyAssets, ...bayonetAssets, ...kunaiAssets, ...waveAssets, ...gunAudioAssets, ...gaiaAudioAssets, ...forsakenAudioAssets, ...ionAudioAssets, ...champions2021AudioAssets, ...champions2024AudioAssets, ...reaverAudioAssets, ...singularityAudioAssets, ...overdriveAudioAssets, ...bubblegumAudioAssets, ...solAudioAssets, ...primordiumAudioAssets, ...rgxAudioAssets, ...nocturnumAudioAssets, ...reconAudioAssets, ...exoAudioAssets, ...imperiumAudioAssets, ...ionAwmAudioAssets, ...footstepAssets})) {
        fetch(url)
          .then(response => response.ok ? response.arrayBuffer() : null)
          .then(data => data && context.decodeAudioData(data))
          .then(buffer => {
            if (!buffer) return;
            samples[asset] = buffer;
            if (Object.hasOwn(footstepAssets, asset)) {
              processFootstepBuffer(buffer, asset).then(mastered => {
                if (samples && mastered) samples[asset] = mastered;
              });
            }
          })
          .catch(() => {}); // The synthesized layer remains available if the asset cannot be loaded.
      }
      return true;
    } catch {
      return false;
    }
  }

  function prime() {
    if (!ensureContext()) return;
    if (!enabled && context.state === 'running') context.suspend().catch(() => {});
    schedulePrewarm();
  }

  function awpLowpass(dist = 0, behind = 0) {
    if (dist <= 4 && behind <= .15) return 0;
    let hz = 1400 + 16600 * Math.pow(Math.max(0, 1 - dist / 65), 1.5);
    if (behind > 0) hz *= (1 - .18 * Math.min(1, behind));
    return Math.max(1100, Math.min(18500, hz));
  }

  function play(buffer, level = 1, pan = 0, offset = 0, rate = 1, lowpassHz = 0, handling = false) {
    if (!enabled || context?.state !== 'running' || !buffer) return;
    if (level < .025) return;
    if (playing.size >= 40 && level < .35) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.value = rate;
    let filter = null;
    if (lowpassHz > 0 && lowpassHz < 18500 && context.createBiquadFilter) {
      filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      filter.Q.value = .65;
    }
    const gain = context.createGain();
    gain.gain.value = Math.max(0, Math.min(1.85, level));
    const stereo = context.createStereoPanner?.();
    if (filter) { source.connect(filter); filter.connect(gain); }
    else source.connect(gain);
    if (stereo) { stereo.pan.value = pan; gain.connect(stereo); stereo.connect(master); }
    else gain.connect(master);
    playing.add(source);
    if (handling) {
      handlingVoices.set(source, gain.gain);
      // Enter trimmed recordings smoothly even if the cut is off a zero crossing.
      if (offset > 0) {
        const now = context.currentTime;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(level, now + .002);
      }
    }
    source.onended = () => {
      source.disconnect(); filter?.disconnect(); gain.disconnect(); stereo?.disconnect();
      playing.delete(source);
      handlingVoices.delete(source);
    };
    source.start(0, offset);
  }

  function reset() {
    countdown = .10;
    foot = 0;
    for (const source of playing) {
      source.onended = null;
      try { source.stop(); } catch {}
      source.disconnect();
    }
    playing.clear();
    handlingVoices.clear();
  }

  function enable(value) {
    enabled = !!value;
    if (!enabled) {
      reset();
      if (context && context.state !== 'closed') context.suspend().catch(() => {});
      return;
    }
    if (!ensureContext()) { enabled = false; return; }
    schedulePrewarm();
    if (context.state !== 'closed') context.resume().catch(() => {});
  }

  function step(dt, {walking, sprint, grounded, alive, hp = 100, quiet = false}) {
    const safeDt = Math.min(.1, Math.max(0, dt));
    if (alive && hp <= 30 && samples && enabled) {
      beat -= safeDt;
      if (beat <= 0) { sfx({kind: 'pulse'}); beat = .85; }
    }
    // Keep ticking cooldown while idle/quiet so counter-strafing (A/D) never double-triggers rapid footsteps,
    // while resuming movement after a real pause still steps crisply within 0.08s.
    if (quiet || !samples || !enabled || !walking || !grounded || !alive) {
      countdown = Math.max(.08, countdown - safeDt);
      return;
    }
    countdown -= safeDt;
    if (countdown > 0) return;
    const realStep = pickRealStep();
    const rate = (sprint ? 1.03 : .96) + (Math.random() - .5) * .08;
    const jitter = .94 + Math.random() * .12;
    if (realStep) {
      play(realStep, (sprint ? .44 : .32) * jitter, foot ? .06 : -.06, 0, rate);
    } else {
      play(getFoot(sprint, foot), (sprint ? .48 : .36) * jitter, 0, 0, rate);
    }
    foot ^= 1;
    countdown = sprint ? .305 : .415;
  }

  function gaiaKillSound(head, multi = 1) {
    // Valorant Gaia's Vengeance ascending crystalline chime + glass-shatter headshot resonance
    const roots = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // D5 E5 F#5 A5 B5 D6
    const root = roots[Math.min(roots.length - 1, Math.max(0, multi - 1))];
    const dur = multi >= 3 ? .95 : .78;
    const tau = 2 * Math.PI;
    let seed = 7919 + multi * 131 + (head ? 97 : 0);
    return makeSample(dur, t => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      let out = 0;
      // Primary luminous crystal bell + harmonic fifth + octave sparkle
      const vib = 1 + .003 * Math.sin(tau * 6.5 * t);
      out += .32 * Math.sin(tau * root * vib * t) * Math.exp(-5.4 * t);
      out += .24 * Math.sin(tau * root * 1.5 * vib * t) * Math.exp(-6.8 * t);
      out += .20 * Math.sin(tau * root * 2.0 * t) * Math.exp(-8.5 * t);
      out += .12 * Math.sin(tau * root * 3.0 * t) * Math.exp(-12.5 * t);
      // Warm woody sub-body thump
      out += .18 * Math.sin(tau * (root * 0.25) * t) * Math.exp(-18 * t);
      // Crisp crystalline shatter + high angelic ping on headshot
      if (head) {
        out += .28 * white * Math.exp(-145 * t);
        out += .26 * Math.sin(tau * (root * 4.0) * t) * Math.exp(-16 * t);
        out += .16 * Math.sin(tau * (root * 5.0) * t) * Math.exp(-22 * t);
      }
      // Ascending second crystal harp note for multi-kills (2K+)
      if (multi >= 2 && t >= .075) {
        const dt2 = t - .075;
        const note2 = roots[Math.min(roots.length - 1, multi)];
        out += (.26 * Math.sin(tau * note2 * dt2) * Math.exp(-5.2 * dt2)
          + .18 * Math.sin(tau * note2 * 2.0 * dt2) * Math.exp(-8.2 * dt2));
      }
      return Math.max(-.95, Math.min(.95, out));
    });
  }

  function cue(kind, opts = {}) {
    if (!enabled || !samples) return;
    if (kind === 'kill' || kind === 'headshot') {
      const head = kind === 'headshot' || !!opts.head;
      const multi = Math.max(1, Math.min(8, Number(opts.multi) || 1));
      const finish = activeRifleFinish(opts.weapon);
      if (finish) {
        const idx = Math.min(5, Math.max(1, Math.trunc(multi)));
        const prefix = finish === AK_PRISM_FINISH ? 'prime_'
          : finish === AK_EXO_FINISH ? 'exo_'
          : finish === M4_GHOST_FINISH ? 'oni_'
          : finish === M4_CHAMPIONS_FINISH ? 'champions2024_'
          : finish === M4_PRIMORDIUM_FINISH ? 'primordium_'
          : finish === M4_RECON_FINISH ? 'recon_' : '';
        const customKill = prefix && samples[prefix + 'kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
        play(rifleCue(finish, 'kill', idx, head), .94, 0);
        return;
      }
      if (m4Finish === 'nocturnum' && opts.weapon === 'm4a1') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['nocturnum_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (awmFinish === 'imperium' && opts.weapon === 'awm') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['imperium_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (awmFinish === 'ion' && opts.weapon === 'awm') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['ion_awm_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if ((mp5Finish === 'overdrive' || mp5Finish === 'bubblegum' || mp5Finish === 'sol') && opts.weapon === 'mp5') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples[`${mp5Finish}_kill_${idx}`];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (deagleFinish === 'singularity' && opts.weapon === 'deagle') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['singularity_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (deagleFinish === 'ion' && opts.weapon === 'deagle') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['ion_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (awmFinish === 'reaver' && opts.weapon === 'awm') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['reaver_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (awmFinish === 'forsaken' && opts.weapon === 'awm') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['forsaken_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (akFinish === AK_CHAMPIONS_2021_FINISH && opts.weapon === 'ak47') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['champions2021_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (akFinish === 'rgx' && opts.weapon === 'ak47') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['rgx_kill_' + idx];
        if (customKill) {
          play(customKill, .98, 0);
          return;
        }
      }
      if (akFinish === 'gaia' && opts.weapon === 'ak47') {
        const idx = Math.min(5, Math.max(1, multi));
        const customKill = samples['gaia_kill_' + idx] || samples.gaia_kill;
        if (customKill) {
          play(customKill, .98, 0, 0, samples['gaia_kill_' + idx] ? 1 : 1 + (idx - 1) * .06);
          if (head && samples.gaia_headshot) play(samples.gaia_headshot, .90, 0);
          return;
        }
        const gKey = 'gaia_kill_' + (head ? 'h_' : 'b_') + multi;
        if (!samples[gKey]) samples[gKey] = gaiaKillSound(head, multi);
        play(samples[gKey], .96, 0);
        return;
      }
      const weapon = isMelee(opts.weapon) || opts.weapon === 'he' ? opts.weapon : '';
      const first = !!opts.first;
      const key = 'kill_' + (head ? 'h' : 'b') + '_' + multi + '_' + weapon + '_' + (first ? 'f' : '');
      if (!samples[key]) samples[key] = cfKillSound(head, multi, weapon, first);
      play(samples[key], head || multi > 1 || first ? .95 : .82, 0);
    }
  }

  function sfx({kind, clip, weapon = '', volume: level = 1, pan = 0, head = false, dist = 0, behind = 0, local = false, handling = false}) {
    if (!enabled || !samples) return;
    if (level < .025) return;
    const spread = Math.max(-1, Math.min(1, pan));
    if (kind === 'eagleInspect') {
      play(samples.eagleInspect, level, spread, 0, 1, 0, true);
      return;
    }
    const finish = activeRifleFinish(weapon);
    if (finish && ((kind === 'shot' && local) || rifleFinishFoley.includes(kind))) {
      const rate = .98 + Math.random() * .04;
      const prefix = finish === AK_PRISM_FINISH ? 'prime_'
        : finish === AK_EXO_FINISH ? 'exo_'
        : (finish === M4_GHOST_FINISH || finish === M4_RECON_FINISH) ? 'oni_'
        : finish === M4_PRIMORDIUM_FINISH ? 'primordium_'
        : finish === M4_CHAMPIONS_FINISH ? 'champions2024_' : '';
      const mapped = {
        shot: 'shot',
        gunCloth: 'equip',
        gunMagOut: 'mag_out',
        gunMagIn: 'mag_in',
        gunRackPull: 'rack_pull',
        gunRackRelease: 'rack_rel'
      }[kind];
      if (prefix && mapped && samples[prefix + mapped]) {
        const gain = kind === 'shot'
          ? (prefix === 'prime_' || prefix === 'exo_' || prefix === 'primordium_' ? 1.06 : .94)
          : (kind === 'gunCloth' ? (prefix === 'oni_' ? .58 : .72) : .90);
        play(samples[prefix + mapped], level * gain, spread, 0, rate);
        return;
      }
      const gain = kind === 'shot' ? 1.12 : kind === 'gunCloth' ? 1 : .83;
      play(rifleCue(finish, kind), level * gain, spread, 0, rate);
      return;
    }
    if (kind === 'rifleInspect') return;
    if (kind === 'step') {
      const realStep = pickRealStep();
      const rate = .92 + Math.random() * .16;
      const jitter = .92 + Math.random() * .16;
      const lpHz = stepLowpass(dist, behind);
      if (realStep) {
        play(realStep, level * .96 * jitter, spread, 0, rate, lpHz);
        return;
      }
      const side = Math.random() < .5 ? 0 : 1;
      play(getFoot(false, side), level * .88 * jitter, spread, 0, rate, lpHz);
      return;
    }
    if (kind === 'land' && samples.land_deck) {
      const lpHz = stepLowpass(dist, behind);
      play(samples.land_deck, level * .76, spread, 0, .95 + Math.random() * .10, lpHz);
      return;
    }
    if (kind === 'shot') {
      if (weapon === 'awm') {
        const lpHz = awpLowpass(dist, behind);
        if (local && awmFinish === 'imperium' && samples.imperium_shot) {
        play(samples.imperium_shot, level * 1.05, spread, 0, .985 + Math.random() * .03, lpHz);
        return;
      }
      if (local && awmFinish === 'ion' && samples.ion_awm_shot) {
          play(samples.ion_awm_shot, level * 1.05, spread, 0, .985 + Math.random() * .03, lpHz);
          return;
        }
        if (local && awmFinish === 'reaver' && samples.reaver_shot) {
          play(samples.reaver_shot, level * 1.05, spread, 0, .985 + Math.random() * .03, lpHz);
          return;
        }
        if (local && awmFinish === 'forsaken' && samples.forsaken_shot) {
          play(samples.forsaken_shot, level * 1.05, spread, 0, .985 + Math.random() * .03, lpHz);
          return;
        }
        const blast = getAwpBlast();
        play(blast, level * 1.08, spread, 0, .985 + Math.random() * .03, lpHz);
        if (samples.shot_awm) {
          play(samples.shot_awm, level * shotGainByWeapon.awm, spread, 0, .94 + Math.random() * .04, lpHz);
        }
        return;
      }
      if (local && (mp5Finish === 'overdrive' || mp5Finish === 'bubblegum' || mp5Finish === 'sol') && weapon === 'mp5' && samples[`${mp5Finish}_shot`]) {
        play(samples[`${mp5Finish}_shot`], level * 1.04, spread, 0, .98 + Math.random() * .04);
        return;
      }
      const isSingularityDeagle = local && deagleFinish === 'singularity' && weapon === 'deagle';
      if (isSingularityDeagle && samples.singularity_shot) {
        play(samples.singularity_shot, level * 1.06, spread, 0, .98 + Math.random() * .04);
        return;
      }
      const isIonDeagle = local && deagleFinish === 'ion' && weapon === 'deagle';
      if (isIonDeagle && samples.ion_shot) {
        play(samples.ion_shot, level * 1.06, spread, 0, .98 + Math.random() * .04);
        return;
      }
      if (local && m4Finish === 'nocturnum' && weapon === 'm4a1' && samples.nocturnum_shot) {
        play(samples.nocturnum_shot, level * 1.04, spread, 0, .985 + Math.random() * .03);
        return;
      }
      if (local && akFinish === 'rgx' && weapon === 'ak47' && samples.rgx_shot) {
        play(samples.rgx_shot, level * 1.05, spread, 0, .985 + Math.random() * .03);
        return;
      }
      const isGaiaAk = local && akFinish === 'gaia' && weapon === 'ak47';
      if (isGaiaAk && samples.gaia_shot) {
        const rate = .985 + Math.random() * .03;
        play(samples.gaia_shot, level * 1.05, spread, 0, rate);
        play(sampleFor('gaiaShotChime', 'ak47'), level * .52, spread, 0, rate);
        return;
      }
      const realShot = samples['shot_' + weapon];
      if (realShot) {
        const rate = .975 + Math.random() * .05;
        if (isGaiaAk) {
          // Dry woody-crystal Gaia lead + restrained 7.62 body punch
          play(realShot, level * .42, spread, 0, rate * 1.04);
          play(sampleFor('gaiaShotChime', 'ak47'), level * .88, spread, 0, .985 + Math.random() * .03);
        } else {
          const gain = level * (shotGainByWeapon[weapon] ?? .88);
          play(realShot, gain, spread, 0, rate);
          if (level > .55 && samples.click_light) {
            play(samples.click_light, level * (weapon === 'm4a1' ? .20 : .14), spread, 0, 1.16);
          }
        }
        return;
      }
    }
    if (kind === 'gunCloth' && awmFinish === 'imperium' && weapon === 'awm' && samples.imperium_equip) {
      play(samples.imperium_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && awmFinish === 'reaver' && weapon === 'awm' && samples.reaver_equip) {
      play(samples.reaver_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && awmFinish === 'forsaken' && weapon === 'awm' && samples.forsaken_equip) {
      play(samples.forsaken_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && m4Finish === 'nocturnum' && weapon === 'm4a1' && samples.nocturnum_equip) {
      play(samples.nocturnum_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && awmFinish === 'ion' && weapon === 'awm' && samples.ion_awm_equip) {
      play(samples.ion_awm_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && akFinish === 'rgx' && weapon === 'ak47' && samples.rgx_equip) {
      play(samples.rgx_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && (mp5Finish === 'overdrive' || mp5Finish === 'bubblegum' || mp5Finish === 'sol') && weapon === 'mp5' && samples[`${mp5Finish}_equip`]) {
      play(samples[`${mp5Finish}_equip`], level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && deagleFinish === 'singularity' && weapon === 'deagle' && samples.singularity_equip) {
      play(samples.singularity_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    if (kind === 'gunCloth' && deagleFinish === 'ion' && weapon === 'deagle' && samples.ion_equip) {
      play(samples.ion_equip, level * .82, spread, 0, .98 + Math.random() * .04);
      return;
    }
    const foley = gunFoleyLayers[kind];
    if (foley) {
      if ((mp5Finish === 'overdrive' || mp5Finish === 'bubblegum' || mp5Finish === 'sol') && weapon === 'mp5') {
        const mp5FoleyMap = {
          gunMagOut: `${mp5Finish}_mag_out`,
          gunMagIn: `${mp5Finish}_mag_in`,
          gunRackPull: `${mp5Finish}_rack_pull`,
          gunRackRelease: `${mp5Finish}_rack_rel`,
          gunSlap: `${mp5Finish}_rack_rel`
        };
        const mKey = mp5FoleyMap[kind];
        if (mKey && samples[mKey]) {
          play(samples[mKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (deagleFinish === 'singularity' && weapon === 'deagle') {
        const sFoleyMap = {
          gunMagOut: 'singularity_mag_out',
          gunMagIn: 'singularity_mag_in',
          gunRackPull: 'singularity_rack_pull',
          gunRackRelease: 'singularity_rack_rel',
          gunSlideClick: 'singularity_rack_rel'
        };
        const sKey = sFoleyMap[kind];
        if (sKey && samples[sKey]) {
          play(samples[sKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (deagleFinish === 'ion' && weapon === 'deagle') {
        const ionFoleyMap = {
          gunMagOut: 'ion_mag_out',
          gunMagIn: 'ion_mag_in',
          gunRackPull: 'ion_rack_pull',
          gunRackRelease: 'ion_rack_rel',
          gunSlideClick: 'ion_rack_rel'
        };
        const iKey = ionFoleyMap[kind];
        if (iKey && samples[iKey]) {
          play(samples[iKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (awmFinish === 'imperium' && weapon === 'awm') {
        const impFoleyMap = {
          gunMagOut: 'imperium_mag_out',
          gunMagIn: 'imperium_mag_in',
          gunRackPull: 'imperium_rack_pull',
          gunRackRelease: 'imperium_rack_rel'
        };
        const impKey = impFoleyMap[kind];
        if (impKey && samples[impKey]) {
          play(samples[impKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (awmFinish === 'reaver' && weapon === 'awm') {
        const rFoleyMap = {
          gunMagOut: 'reaver_mag_out',
          gunMagIn: 'reaver_mag_in',
          gunRackPull: 'reaver_rack_pull',
          gunRackRelease: 'reaver_rack_rel'
        };
        const rKey = rFoleyMap[kind];
        if (rKey && samples[rKey]) {
          play(samples[rKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (awmFinish === 'forsaken' && weapon === 'awm') {
        const forsakenFoleyMap = {
          gunMagOut: 'forsaken_mag_out',
          gunMagIn: 'forsaken_mag_in',
          gunRackPull: 'forsaken_rack_pull',
          gunRackRelease: 'forsaken_rack_rel'
        };
        const fKey = forsakenFoleyMap[kind];
        if (fKey && samples[fKey]) {
          play(samples[fKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (m4Finish === 'nocturnum' && weapon === 'm4a1') {
        const nFoleyMap = {
          gunMagOut: 'nocturnum_mag_out',
          gunMagIn: 'nocturnum_mag_in',
          gunRackPull: 'nocturnum_rack_pull',
          gunRackRelease: 'nocturnum_rack_rel'
        };
        const nKey = nFoleyMap[kind];
        if (nKey && samples[nKey]) {
          play(samples[nKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (awmFinish === 'ion' && weapon === 'awm') {
        const iaFoleyMap = {
          gunMagOut: 'ion_awm_mag_out',
          gunMagIn: 'ion_awm_mag_in',
          gunRackPull: 'ion_awm_rack_pull',
          gunRackRelease: 'ion_awm_rack_rel'
        };
        const iaKey = iaFoleyMap[kind];
        if (iaKey && samples[iaKey]) {
          play(samples[iaKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (akFinish === 'rgx' && weapon === 'ak47') {
        const rgxFoleyMap = {
          gunMagOut: 'rgx_mag_out',
          gunMagIn: 'rgx_mag_in',
          gunRackPull: 'rgx_rack_pull',
          gunRackRelease: 'rgx_rack_rel'
        };
        const rKey = rgxFoleyMap[kind];
        if (rKey && samples[rKey]) {
          play(samples[rKey], level * .92, spread, 0, .98 + Math.random() * .04);
          return;
        }
      }
      if (akFinish === 'gaia' && weapon === 'ak47') {
        const gaiaFoleyMap = {
          gunMagOut: 'gaia_mag_out',
          gunMagIn: 'gaia_mag_in',
          gunRackPull: 'gaia_rack_pull',
          gunRackRelease: 'gaia_rack_rel'
        };
        const gKey = gaiaFoleyMap[kind];
        if (gKey && samples[gKey]) {
          play(samples[gKey], level * .92, spread, 0, .98 + Math.random() * .04);
          if (kind === 'gunRackRelease' && samples.gaia_equip) {
            play(samples.gaia_equip, level * .62, spread, 0, 1);
          }
          return;
        }
      }
      const assetKey = (weapon === 'awm' && foley.heavyAsset) ? foley.heavyAsset : foley.asset;
      const realClick = samples[assetKey];
      const rate = foley.rate * (.965 + Math.random() * .07);
      if (realClick) {
        play(realClick, level * foley.mix, spread, 0, rate);
        if (foley.synth > 0) play(sampleFor(kind, weapon, head), level * foley.synth, spread, 0, rate);
        if (kind === 'gunRackRelease' && akFinish === 'gaia' && weapon === 'ak47') {
          if (samples.gaia_equip) play(samples.gaia_equip, level * .85, spread, 0, 1);
          else play(sampleFor('gaiaEquipChime', 'ak47'), level * .42, spread, 0, 1);
        }
        return;
      }
    }
    if (Object.hasOwn(waveAssets, kind)) {
      const offset = kind === 'waveHeavyAir' ? .008 : kind === 'waveCatch' ? .105 : .012;
      const clip = samples[kind];
      if (clip) play(clip, level, spread, offset, .99 + Math.random() * .02, 0, handling);
      else play(samples[kind === 'waveCatch' ? 'latch' : 'swish'], level * .66, spread, .028, 1, 0, handling);
      return;
    }
    if (Object.hasOwn(recordedMeleeAssets, kind)) {
      play(samples[kind], level, spread, 0, 1, 0, handling);
      return;
    }
    if (Object.hasOwn(bayonetAssets, kind) && samples[kind]) {
      play(samples[kind], level * (handling ? .81 : .74), spread, 0, .98 + Math.random() * .04, 0, handling);
      return;
    }
    if (Object.hasOwn(kunaiAssets, kind) && samples[kind]) {
      const offset = kind === 'kunaiCatch' ? .074 : handling ? .018 : .045;
      play(samples[kind], level, spread, offset, .985 + Math.random() * .03, 0, handling);
      return;
    }
    if (weapon === 'butterfly' && handling && clip) {
      const bank = /draw$/i.test(clip) ? butterflyDraw : /inspect|fidget/i.test(clip) ? butterflyInspect : null;
      const recorded = samples[bank?.[kind]];
      if (recorded) {
        play(recorded, level, spread, 0, 1, 0, true);
        return;
      }
    }
    const motion = bladeMotionSounds[kind] || bayonetLayers[kind] || kunaiLayers[kind] || classicLayers[kind];
    const tone = handling && handlingTone[weapon];
    if (tone) {
      const jitter = .976 + Math.random() * .048;
      const cloth = kind === 'bladeCloth';
      if (kind.startsWith('classic')) level *= weapon === 'malay' ? 1.22 : weapon === 'knife' ? 1.12 : 1;
      if (kind.startsWith('kunai')) level *= .88;
      if (motion) {
        // The recorded click peaks at 48 ms. Leave a few ms for the fade-in.
        const offset = motion.asset === 'latch' ? .043 : Math.min(.028, motion.offset);
        play(samples[motion.asset], level * motion.mix, spread, offset, tone.rate * jitter, tone.cutoff, true);
      }
      play(sampleFor(kind, weapon, head), level * (cloth ? tone.cloth : 1), spread, 0,
        jitter * (cloth ? tone.rate : 1), tone.cutoff, true);
      return;
    }
    const varied = motion || bladeFeedbackDurations[kind] || Object.hasOwn(bayonetSounds,kind) || Object.hasOwn(kunaiSounds,kind) || classicCueNames.includes(kind) || kind === 'gunCloth' || kind === 'gunSpinWhoosh';
    const rate = varied ? .965 + Math.random() * .075 : 1;
    if (motion) play(samples[motion.asset], level * motion.mix, spread, motion.offset, rate);
    play(sampleFor(kind, weapon, head), level * (kind === 'gunCloth' ? .55 : 1), spread, 0, rate);
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master) master.gain.value = volume;
  }

  function setAkFinish(value) {
    akFinish = value;
  }

  function setM4Finish(value) {
    m4Finish = value;
  }

  function setAwmFinish(value) {
    awmFinish = value;
  }

  function setMp5Finish(value) {
    mp5Finish = value;
  }

  function setDeagleFinish(value) {
    deagleFinish = value;
  }

  function setSurface(mapId) {
    surface = ['pyramid','breach','alley','villa','coconut','desert-td','shoot-house','nuketown'].includes(mapId) ? 'stone' : 'deck';
  }

  return {enable, prime, step, cue, reset, sfx, stopBladeSounds, setVolume, setAkFinish, setM4Finish, setAwmFinish, setMp5Finish, setDeagleFinish, setSurface};
}
