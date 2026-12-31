import {buildArmory} from './armory-models.js?v=59';
import {buildGlbGuns} from './gun-models.js?v=26';
import {createGunMotion} from './gun-motion.js?v=6';
import {AK_CHAMPIONS_2021_FINISH,AK_EXO_FINISH,AK_PRISM_FINISH,M4_CHAMPIONS_FINISH,M4_GHOST_FINISH,M4_PRIMORDIUM_FINISH} from './rifle-finishes.js?v=5';
import {isMelee} from './arsenal.js?v=39';
import {createKarambitMotion,KARAMBIT_INSPECT_CONFIG} from './karambit-motion.js?v=35';
import {createButterflyMotion} from './butterfly-motion.js?v=29';
import {buildBayonet} from './bayonet-model.js?v=12';
import {createBayonetMotion} from './bayonet-motion.js?v=18';
import {buildKunai} from './kunai-model.js?v=4';
import {buildBlackwave} from './blackwave-model.js?v=3';
import {createWaveMotion} from './blackwave-motion.js?v=2';
import {kunaiMotionProfile} from './kunai-motion.js?v=3';
import {buildClassicBlades} from './classic-blades.js?v=2';
import {classicMotionProfiles} from './classic-blade-motion.js?v=2';
import * as T from './three.module.js';

function brushedSurface(fabric = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  let seed = 2207;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const base = fabric ? 215 + (x % 3 === 0 ? 18 : 0) - (y % 3 === 0 ? 22 : 0) : 232 + Math.sin(y * 2.9) * 5;
      const shade = base + (seed / 4294967296 - .5) * 19;
      const i = 4 * (y * 128 + x);
      pixels.data.set([shade, shade, shade, 255], i);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(fabric ? 2 : 1, fabric ? 2 : 1);
  return texture;
}

// Lightweight maritime sky + steel-deck studio environment map so high-metalness blades reflect liquid highlights.
function maritimeStudioEnv() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0.00, '#5d8ab2');
  sky.addColorStop(0.32, '#bad9f2');
  sky.addColorStop(0.47, '#fff6e4');
  sky.addColorStop(0.52, '#6d777c');
  sky.addColorStop(0.72, '#3d4548');
  sky.addColorStop(1.00, '#23282b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 128);
  // Crisp key-sun & cool rim studio cards for anisotropic-like blade bevel sweeps
  const sun = ctx.createRadialGradient(72, 38, 2, 72, 38, 42);
  sun.addColorStop(0, 'rgba(255,250,235,0.95)');
  sun.addColorStop(0.45, 'rgba(255,228,185,0.42)');
  sun.addColorStop(1, 'rgba(255,228,185,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 160, 90);
  const rim = ctx.createRadialGradient(204, 44, 3, 204, 44, 48);
  rim.addColorStop(0, 'rgba(180,230,255,0.78)');
  rim.addColorStop(1, 'rgba(180,230,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(140, 0, 116, 96);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.mapping = T.EquirectangularReflectionMapping;
  return tex;
}

// Bake fixed pieces by finish so fine surface details cost few draw calls.
function bake(group) {
  const batches = new Map();
  for (const part of [...group.children]) {
    if (!part.isMesh) continue;
    part.updateMatrix();
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    g.applyMatrix4(part.matrix);
    const material = part.material;
    if (!batches.has(material)) batches.set(material, {position: [], normal: [], uv: []});
    const batch = batches.get(material);
    for (const key of Object.keys(batch)) batch[key].push(...g.attributes[key].array);
    g.dispose();
    part.geometry.dispose();
    group.remove(part);
  }
  for (const [material, data] of batches) {
    const g = new T.BufferGeometry();
    for (const key of Object.keys(data)) g.setAttribute(key, new T.Float32BufferAttribute(data[key], key === 'uv' ? 2 : 3));
    group.add(new T.Mesh(g, material));
  }
}

// Pre-defined physical rotation fulcrums in spinMount local space:
// 0: palm grip center, 1: thumb barrel rollover, 2: V-notch index Chaplin axle, 3: blade-tang CoM aerial
const PIVOT_TABLE = [
  [ 0.000, -0.012,  0.044],
  [-0.003,  0.017,  0.042],
  [-0.003,  0.013,  0.014],
  [ 0.000, -0.013, -0.002]
];

export function createViewModel(playMotionSound = () => {}, initialLoad = [], stopBladeSounds = () => {}) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, .015, 5);
  const rig = new T.Group();
  const fixed = new T.Group(), magazine = new T.Group(), support = new T.Group();
  scene.add(rig);
  rig.add(fixed, magazine, support);
  const hemi = new T.HemisphereLight(0xe2edff, 0x7c8f88, 1.55);
  scene.add(hemi);
  const key = new T.DirectionalLight(0xffdfad, 2.55);
  key.position.set(-2, 3, -2);
  scene.add(key);
  const rim = new T.DirectionalLight(0x9bcff4, 1.15);
  rim.position.set(3, 2, 1);
  scene.add(rim);
  const worldSunDir = new T.Vector3(-40, 41, -48).normalize();
  const baseKeyDir = new T.Vector3(-0.45, 0.72, -0.52).normalize();
  const dynamicSun = new T.Vector3();
  const yAxis = new T.Vector3(0, 1, 0);
  function syncEnv(mapId = 'ship', tod = 'day') {
    const late = tod === 'late' || tod === 'dusk' || tod === 'sunset';
    if (['pyramid','alley','villa','coconut','desert-td','shoot-house','nuketown'].includes(mapId)) {
      hemi.color.setHex(late ? 0xffc88a : 0xe8f3ff);
      hemi.groundColor.setHex(late ? 0x8f6c4a : 0xc9a576);
      hemi.intensity = late ? 1.38 : 1.62;
      key.color.setHex(late ? 0xffae66 : 0xffe7bd);
      key.intensity = late ? 2.35 : 2.68;
      rim.color.setHex(late ? 0xa4b8cc : 0xb9d9ee);
      worldSunDir.set(-40, late ? 18 : 44, -44).normalize();
    } else {
      hemi.color.setHex(late ? 0xffc994 : 0xe2edff);
      hemi.groundColor.setHex(late ? 0x6c5e56 : 0x7c8f88);
      hemi.intensity = late ? 1.35 : 1.55;
      key.color.setHex(late ? 0xffa86a : 0xffdfad);
      key.intensity = late ? 2.30 : 2.55;
      rim.color.setHex(late ? 0x8ab8de : 0x9bcff4);
      worldSunDir.set(-40, late ? 22 : 41, -48).normalize();
    }
  }
  const steelGrain = brushedSurface(), twill = brushedSurface(true);
  const paint = (color, roughness, metalness, map) => {
    const m = new T.MeshStandardMaterial({color, roughness, metalness, map: map || null});
    m.envMapIntensity = 0.44;
    return m;
  };
  const alloy = paint(0x465057, .43, .42, steelGrain), graphite = paint(0x2e3438, .49, .38, steelGrain);
  const parker = paint(0x171e22,.65,.26), edges = paint(0x748087,.42,.50), rubber = paint(0x202526,.90,.02,twill);
  const earth = paint(0x625e4d,.71,.12,steelGrain), inlay = paint(0x171c1c,.96,.01);
  const cloth = paint(0x55605b,.94,.01,twill), clothFold = paint(0x3c4741,.92,.01,twill);
  const glove = paint(0x373b35,.89,.015,twill), knuckle = paint(0x4e5046,.77,.025,twill);
  const amber = paint(0xd8a44c,.6,.13), bone = paint(0xb7c2ba,.62,.13);
  function mesh(parent, g, mat, x,y,z) {
    const obj = new T.Mesh(g, mat);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function box(parent, mat, x,y,z, w,h,d) {
    return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);
  }
  function profile(parent, mat, width, coords, x=0) {
    const shape = new T.Shape();
    coords.forEach(([z,y], i) => i ? shape.lineTo(-z,y) : shape.moveTo(-z,y));
    shape.closePath();
    const bevel = Math.min(.005, width * .09);
    const geo = new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    geo.translate(0,0,-width/2);
    geo.rotateY(Math.PI/2);
    return mesh(parent,geo,mat,x,0,0);
  }
  function tube(parent, mat, a,b, ra,rb, segments=12){
    const v = new T.Vector3(...a), end = new T.Vector3(...b), dir = end.clone().sub(v);
    const obj = mesh(parent,new T.CylinderGeometry(rb,ra,dir.length(),segments),mat,...v.clone().lerp(end,.5).toArray());
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    return obj;
  }
  function pad(parent, mat,x,y,z,a,b,c) {
    const obj = mesh(parent,new T.SphereGeometry(1,12,9),mat,x,y,z);
    obj.scale.set(a,b,c);
    return obj;
  }
  // Faceted receiver, overmoulded stock and a recessed side panel.
  profile(fixed,graphite,.109,[[.22,.057],[-.19,.057],[-.24,.035],[-.215,-.044],[-.145,-.069],[.17,-.069],[.22,-.035]]);
  profile(fixed,earth,.097,[[.19,-.036],[-.16,-.036],[-.153,-.097],[-.099,-.119],[-.024,-.115],[.002,-.077],[.124,-.080],[.164,-.10]]);
  profile(fixed,graphite,.09,[[.39,.012],[.24,.038],[.20,.028],[.20,-.032],[.30,-.056],[.392,-.169]]);
  profile(fixed,rubber,.096,[[.386,.013],[.410,.006],[.415,-.167],[.389,-.172]]);
  profile(fixed,earth,.099,[[.368,.025],[.24,.045],[.23,.013],[.342,-.005],[.38,-.006]]);
  for(const side of [-1,1]){
    box(fixed,alloy,side*.055,.004,.022,.004,.056,.274);
    box(fixed,parker,side*.057,.010,-.002,.004,.018,.184);
    box(fixed,edges,side*.059,.018,.041,.003,.003,.085);
    for (const z of [-.118,.138]) tube(fixed,edges,[side*.054,-.027,z],[side*.06,-.027,z],.007,.007,8);
    for(let i=0;i<3;i++)box(fixed,i===0?amber:bone,side*.054,-.055,.09-i*.012,.003,.006,.006);
  }
  profile(fixed,rubber,.065,[[.111,-.066],[.056,-.078],[.086,-.211],[.147,-.205]]);
  profile(magazine,graphite,.067,[[-.124,-.086],[-.047,-.09],[-.05,-.183],[-.066,-.259],[-.148,-.251],[-.125,-.175]]);
  profile(magazine,rubber,.073,[[-.143,-.236],[-.064,-.243],[-.062,-.261],[-.151,-.256]]);
  for (let i=0;i<5;i++) box(magazine,alloy,-.035,-.119-i*.022,-.089-i*.002,.005,.008,.058);
  // Slotted fore-end and top rail ribs.
  profile(fixed,earth,.092,[[-.16,.049],[-.475,.046],[-.502,.022],[-.493,-.037],[-.465,-.054],[-.17,-.053]]);
  for(const side of [-1,1]) {
    for(let i=0;i<6;i++) {
      const z=-.206-i*.047;
      box(fixed,inlay,side*.048,.009,z,.003,.020,.030);
      box(fixed,alloy,side*.049,-.022,z,.003,.007,.032);
    }
  }
  box(fixed,parker,0,.059,-.132,.043,.014,.646);
  for(let i=0;i<35;i++) box(fixed,alloy,0,.069,.181-i*.018,.053,.009,.010);
  tube(fixed,graphite,[0,.002,-.483],[0,.002,-.62],.023,.019,16);
  tube(fixed,alloy,[0,.002,-.584],[0,.002,-.637],.030,.029,12);
  tube(fixed,parker,[0,.002,-.635],[0,.002,-.642],.017,.017,12);
  // Sight hood is open through the middle to preserve the sight picture.
  box(fixed,parker,0,.081,.086,.061,.019,.091);
  const sightY=.139;
  const arch = [[-.042,.092],[-.045,.147],[-.031,.170],[.031,.170],[.045,.147],[.042,.092]];
  for(let i=1;i<arch.length;i++){
    const [a,b]=[arch[i-1],arch[i]];
    const block = box(fixed,graphite,(a[0]+b[0])/2,(a[1]+b[1])/2,.082,Math.hypot(b[0]-a[0],b[1]-a[1])+.003,.009,.043);
    block.rotation.z = Math.atan2(b[1]-a[1],b[0]-a[0]);
  }
  box(fixed,alloy,-.053,.116,.080,.018,.023,.026);
  const reflex = mesh(fixed,new T.CircleGeometry(.0018,12),new T.MeshBasicMaterial({color:0xff744e,toneMapped:false}),0,sightY,.079);
  const markCanvas=document.createElement('canvas');
  markCanvas.width=512; markCanvas.height=128;
  const pen=markCanvas.getContext('2d');
  pen.fillStyle='#c5c9ba'; pen.font='bold 39px monospace'; pen.fillText('F R T  /  7',14,44);
  pen.font='20px monospace';pen.fillText('MARITIME   04-27',14,82);
  for(let i=0;i<34;i++)pen.fillRect(300+i*5,23, i%4===0?4:2,57);
  const print=new T.CanvasTexture(markCanvas);print.colorSpace=T.SRGBColorSpace;
  const label=mesh(fixed,new T.PlaneGeometry(.111,.028),new T.MeshBasicMaterial({map:print,transparent:true,depthWrite:false}),-.0585,-.017,.02);
  label.rotation.y=-Math.PI/2;
  const sleeveBand=paint(0x47788b,.86,.02,twill);
  function arm(parent, shoulder, wrist, palm, isSupport) {
    const a=new T.Vector3(...shoulder), b=new T.Vector3(...wrist);
    const p=t=>a.clone().lerp(b,t).toArray();
    tube(parent,cloth,shoulder,wrist,.109,.057,11);
    for (const t of [.4,.68,.80]) tube(parent,clothFold,p(t-.025),p(t+.015),.11-.052*t,.108-.052*t,11);
    tube(parent,sleeveBand,p(.82),p(.875),.068,.065,11);
    tube(parent,rubber,p(.9),p(1.01),.064,.058);
    pad(parent,glove,...palm,.050,.051,.072);
    const [x,y,z]=palm;
    for (let i=0;i<4;i++) {
      if(isSupport) {
        const zz=z-.043+i*.023;
        pad(parent,knuckle,x-.014,y+.022,zz,.026,.030,.012);
        pad(parent,glove,x+.011,y+.044,zz-.003,.029,.015,.010);
      } else pad(parent,knuckle,x-.025,y+.042-i*.022,z-.022,.028,.012,.034);
    }
    pad(parent,knuckle,x+.024,y+.025,z+.023,.024,.023,.041);
  }
  arm(fixed,[.153,-.317,.44],[.108,-.152,.167],[.060,-.134,.117],false);
  arm(support,[-.19,-.294,.17],[-.086,-.109,-.209],[-.056,-.065,-.275],true);
  // Keep transparent markings after opaque batches in the render queue.
  fixed.remove(reflex,label);
  bake(fixed);bake(magazine);bake(support);
  fixed.add(reflex,label);
  const flash=new T.Group();
  rig.add(flash);
  flash.position.set(0,.002,-.650);
  const flare = new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const core = new T.MeshBasicMaterial({color:0xfff2c6,toneMapped:false});
  tube(flash,core,[0,0,0],[0,0,-.095],.024,.001,8);
  for(let i=0;i<5;i++) {
    const a=i*2*Math.PI/5;
    tube(flash,flare,[0,0,0],[Math.cos(a)*.067,Math.sin(a)*.067,-.100-(i%2)*.075],.022,.001,5);
  }
  bake(flash);
  flash.visible=false;
  const parts={
    box,tube,pad,profile,arm,bake,paint,
    graphite,alloy,edges,parker,rubber,amber,bone,
    cloth,clothFold,glove,knuckle,sleeveBand,steelGrain,twill
  };
  const arsenal=buildArmory(parts);
  fixed.visible=magazine.visible=support.visible=false;
  const glbGuns=buildGlbGuns(parts,initialLoad);
  Object.assign(arsenal,glbGuns.guns);
  for (const entry of Object.values(arsenal)){rig.add(entry.root);entry.root.visible=false;}
  // One pending notch, consumed at the next catch. Y or a slot change takes precedence.
  let rolling=false, rollBuffer=0;
  let m9Warmed=false;
  function bladeCue(weapon,kind,volume,pan=.12,clip){
    if(kind.endsWith('Catch'))rolling=false;
    const handling=!/(?:Cut|Slash|Thrust|LightAir|HeavyAir)$/.test(kind);
    playMotionSound({kind,weapon,volume,pan,handling,clip});
  }
  function interruptHandling(){
    rolling=false;rollBuffer=0;
    stopBladeSounds();
  }
  const fixedBlades=Object.entries({m9:buildBayonet(parts),kunai:buildKunai(parts),blackwave:buildBlackwave(parts),...buildClassicBlades(parts)}).map(([weapon,model])=>{
    model.root.visible=false;
    scene.add(model.root);
    const classic=classicMotionProfiles[weapon];
    const profile=weapon==='kunai'?kunaiMotionProfile:classic;
    const sound=(cue,volume)=>bladeCue(weapon,cue,volume);
    const motion=weapon==='blackwave'?createWaveMotion(sound):createBayonetMotion(sound,profile);
    const entry={root:model.root,mag:new T.Group(),hand:new T.Group(),hipX:.22,hipY:-.20,hipZ:-.60,sight:.11,
      model,motion,classic,crouch:0,guard:0};
    arsenal[weapon]=entry;
    return entry;
  });
  // Per-weapon underdamped 3-DOF spring recoil profiles (Z kick, pitch climb, roll torque, stiffness k, damping c).
  const GUN_SPRING={
    ak47:  {z:.92,p:1.42,r:.68,kZ:245,cZ:19,kP:210,cP:17.5,kR:195,cR:16,cam:.58},
    m4a1:  {z:.74,p:1.04,r:.46,kZ:285,cZ:22,kP:250,cP:20.5,kR:230,cR:19,cam:.42},
    awm:   {z:1.58,p:2.35,r:.92,kZ:160,cZ:15.5,kP:140,cP:14.5,kR:145,cR:14,cam:1.15},
    mp5:   {z:.50,p:.72,r:.38,kZ:340,cZ:25,kP:300,cP:23,kR:260,cR:21,cam:.28},
    deagle:{z:1.38,p:3.35,r:1.05,kZ:190,cZ:15.5,kP:152,cP:14.0,kR:168,cR:14.5,cam:1.12}
  };
  let id='m4a1', current=arsenal[id];current.root.visible=true;
  let akFinish='gaia',m4Finish=M4_CHAMPIONS_FINISH,awmFinish='reaver',mp5Finish='overdrive',deagleFinish='singularity';
  let phase=0,recoil=0,spark=0,aim=0,walk=0,sprintBlend=0,gunCrouch=0,loading=-1,reloadSignal=false;
  let reloadMagOutFired=false,reloadSeatFired=false,reloadRackPullFired=false,reloadRackRelFired=false;
  let kickZ=0,kickVZ=0,kickP=0,kickVP=0,kickR=0,kickVR=0;
  let swayX=0,swayY=0,tilt=0,karambitFraming=0;
  let wasGrounded=true,airOffset=0,landDip=0,landVel=0,camKickPitch=0,camKickRoll=0;
  let lastAirSpeed=0;
  let curPivX=0,curPivY=-.012,curPivZ=.042;
  let aspect=1.7,draw=0,gesture=1,gestureDuration=.5,inspectT=1,loadDuration=1.45;
  const ease=(x,y,dt,rate)=>T.MathUtils.lerp(x,y,1-Math.exp(-rate*dt));
  const palmRotation=new T.Quaternion(), palmEuler=new T.Euler();
  const butterflyCueGain={butterflySheen:.44,butterflyAir:.66,butterflySpin:.74,butterflyTick:.84,butterflyRicochet:.82,butterflySlash:.88,butterflyThrust:.94};
  const butterflyMotion=createButterflyMotion((cue,spinSpeed=0,clip)=>{
    const base=butterflyCueGain[cue]??.72;
    const boost=cue==='butterflySpin'?Math.min(.18,spinSpeed*.007):0;
    bladeCue('butterfly',cue,Math.min(.95,base+boost),.13,clip);
  });
  const karambitMotion=createKarambitMotion(
    (cue,volume)=>bladeCue('karambit',cue,volume,.13),
    ()=>Math.min(.17,Math.max(0,16/9-aspect)*.21)
  );
  const gunMotion=createGunMotion(playMotionSound,stopBladeSounds);
  const sleeveDirection=new T.Vector3(),wristUp=new T.Vector3(0,1,0);
  const wristSocket=new T.Vector3(.049,-.046,.102);
  // Turn the glove around the grip axis while preserving the blade's world orientation.
  const m9Grip=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),3.57);
  const m9Blade=m9Grip.clone().invert();
  const bayonetAdditive=new T.Quaternion(),bayonetEuler=new T.Euler(0,0,0,'YXZ');
  let bayonetFov=78;
  const karambitFingerQ=new T.Quaternion();
  const karambitBaseRigQ=new T.Quaternion(),karambitRigEul=new T.Euler(0,0,0,'YXZ');
  const karambitMountBaseQ=new T.Quaternion().setFromEuler(new T.Euler(.08,-.56,.18,'YXZ'));
  const karambitLeftQ=new T.Quaternion().setFromEuler(new T.Euler(.10,-.54,.10));
  const karambitWristAnchor=arsenal.karambit.karambit.wristJoint.clone().applyQuaternion(karambitMountBaseQ);
  arsenal.karambit.karambit.forearm.quaternion.copy(karambitMountBaseQ);
  function equip(value) {
    const raw=String(value?.id || value || '').toLowerCase().replace(/[-_ ]/g,'');
    const next=({grenade:'he',deserteagle:'deagle',ak:'ak47',m4:'m4a1',kukri:'nepal',kris:'malay'})[raw]||raw;
    if(!arsenal[next])return;
    interruptHandling();
    if(current.resetTrail)current.resetTrail();
    if(id==='m9'){
      // The next weapon draws immediately. Retire the M9 hand on the same frame.
      current.model.resetTrail();
      current.motion.reset();
      current.root.visible=false;
    }else if(current.motion&&next!==id){current.model.resetTrail();current.motion.holster();}
    else current.root.visible=false;
    id=next;current=arsenal[id];current.root.visible=true;
    current.root.position.set(0,0,0);draw=1;gesture=inspectT=1;loading=-1;reloadSignal=false;
    reloadMagOutFired=reloadSeatFired=reloadRackPullFired=reloadRackRelFired=false;aim=0;recoil=spark=0;
    kickZ=kickVZ=kickP=kickVP=kickR=kickVR=0;
    camKickPitch=camKickRoll=0;camera.rotation.set(0,0,0);
    butterflyMotion.reset();karambitMotion.reset();karambitFraming=0;
    if(current.isGlbGun){draw=0;glbGuns.readyFor?.([id]);gunMotion.equip(id);}
    else{gunMotion.stopInspect();}
    if(isMelee(id)&&!current.motion?.videoStyle&&id!=='karambit')bladeCue(id,'bladeCloth',.56);
    if(id==='karambit'){draw=0;karambitMotion.draw();}
    if(current.motion){draw=0;current.model.resetTrail();current.motion.equip();}
    if(id==='butterfly'){
      // Keep a partial rig-level draw so the whole hand rises from the weapon's low rest pose
      // instead of popping up 10cm on the equip frame (draw decay 5.2/s -> ~119ms lift).
      draw=.62;
      curPivX=PIVOT_TABLE[0][0];curPivY=PIVOT_TABLE[0][1];curPivZ=PIVOT_TABLE[0][2];
      butterflyMotion.draw();
    }
    flash.visible=false;flash.position.set(0,current.muzzleY??(id==='deagle'?.065:.045),current.muzzle??-.5);
  }
  function bladeMotion(){
    return current.motion || (id==='karambit'?karambitMotion:id==='butterfly'?butterflyMotion:null);
  }
  function startRoll(chained=false){
    const motion=bladeMotion();
    if(!motion?.fidget())return;
    if(!chained)interruptHandling();
    rolling=true;rollBuffer=0;
    if(id!=='karambit'||motion.ringStyle)bladeCue(id,'bladeCloth',chained?.24:.39);
  }
  function flourish(){
    if(current.motion?.redraw){
      current.motion.redraw(()=>{
        interruptHandling();
        current.model.resetTrail();
      });
      return;
    }
    if(rolling){rollBuffer=.16;return;}
    startRoll();
  }
  function fidget(){startRoll();}
  function reload(duration) {
    if(id==='he'||isMelee(id)||loading>=0)return;
    loadDuration=Number.isFinite(duration)?Math.max(.30,duration):({awm:3.0,deagle:1.8,mp5:1.75,ak47:2.35,m4a1:2.15})[id];
    loading=0;reloadMagOutFired=reloadSeatFired=reloadRackPullFired=reloadRackRelFired=false;inspectT=1;
    gunMotion.interruptDraw();gunMotion.stopInspect();
  }
  function shoot(action='primary',frameTime=0){
    if(isMelee(id))interruptHandling();
    if(current.motion){current.motion.attack(action,frameTime);return;}
    if(id==='karambit'){karambitMotion.attack(action==='heavy'?'heavy':'light');return;}
    if(id==='butterfly'){
      butterflyMotion.attack(action==='heavy'?'heavy':'light');
      return;
    }
    gunMotion.interruptDraw();gunMotion.stopInspect();
    inspectT=1;gesture=0;
    if(id==='he'){gestureDuration=.65;return;}
    gestureDuration=id==='awm'?.95:.15;
    recoil=Math.min(1.85,recoil+current.kick);
    const sp=GUN_SPRING[id]||GUN_SPRING.m4a1;
    const adsDamp=1-.52*aim;
    kickVZ=Math.min(2.6,kickVZ+sp.z*(.85+.30*adsDamp));
    kickVP=Math.min(4.2,kickVP+sp.p*adsDamp);
    kickVR+=(Math.random()<.5?-1:1)*sp.r*(.65+Math.random()*.55)*adsDamp;
    camKickPitch+=sp.cam*.0055*adsDamp;
    camKickRoll+=(Math.random()-.5)*sp.cam*.0075*adsDamp;
    spark=.045;flash.visible=true;
    const ghost=id==='m4a1'&&m4Finish===M4_GHOST_FINISH;
    const primordium=id==='m4a1'&&m4Finish===M4_PRIMORDIUM_FINISH;
    const prism=id==='ak47'&&akFinish===AK_PRISM_FINISH;
    const exo=id==='ak47'&&akFinish===AK_EXO_FINISH;
    const champ21=id==='ak47'&&akFinish===AK_CHAMPIONS_2021_FINISH;
    const imperium=id==='awm'&&awmFinish==='imperium';
    const solMp5=id==='mp5'&&mp5Finish==='sol';
    flare.color.setHex(imperium?0x34d399:solMp5?0x9eeeff:primordium?0xff521b:exo?0xf056e8:champ21?0xf5c84c:prism?0x65f5e3:ghost?0xff9e50:0xffd27a);
    core.color.setHex(imperium?0xe6fff5:solMp5?0xfff6d6:primordium?0xffe07a:exo?0xffe0fb:champ21?0xfff4c4:prism?0xd5fff6:ghost?0xffe2ad:0xfff2c6);
    flash.rotation.z=Math.random()*Math.PI;flash.scale.setScalar(id==='mp5'?.70:id==='awm'?1.4:1);
  }
  function updateFixedBlade(entry,dt,values){
    const {motion,model,classic}=entry;
    if(!motion.visible){model.root.visible=false;return;}
    if(values.alive===false){motion.reset();model.resetTrail();}
    else motion.update(dt);
    model.root.visible=motion.visible;
    if(!model.root.visible)return;
    const {right,left,sleeve,spinPivot}=model;
    const narrow=Math.max(0,1.48-aspect);
    const portrait=classic?Math.max(0,1.22-aspect):0;
    const depth=narrow*.38+portrait*.32;
    const zoom=Math.max(-.024,Math.min(.043,(78-bayonetFov)*.0011));
    const stride=walk*(.006+sprintBlend*.004);
    if(model.animate){
      entry.crouch=ease(entry.crouch,values.crouching?.018:0,dt,12);
      model.animate(motion.pose,dt,aspect,phase,stride,-swayX*.52,
        swayY*.45+T.MathUtils.clamp(airOffset+landDip,-.024,.024)-entry.crouch,zoom,-tilt*.56);
      if(current===entry){
        camKickPitch=ease(camKickPitch,motion.camKick*.0062,dt,28);
        camKickRoll=ease(camKickRoll,-motion.camKick*.0082,dt,28);
        camera.rotation.set(camKickPitch,0,camKickRoll);
      }
      return;
    }
    const scale=classic?.86:1;
    const handScale=classic||model.isKunai ? 1 : motion.videoStyle ? .86 : .78;
    const offset=motion.position;
    const sec=motion.secondary;
    entry.crouch=ease(entry.crouch,values.crouching?.021:0,dt,12);
    const landing=Math.max(-.027,Math.min(.027,airOffset+landDip));
    right.scale.setScalar(handScale);
    const wristX=model.isKunai?offset.x*Math.min(1,aspect/1.46,aspect*aspect):
      (classic?Math.min(.226,aspect*.146):Math.min(.188,aspect*.132))+Math.max(0,1-aspect)*.115+portrait*.045+offset.x*handScale;
    right.position.set(
      wristX+Math.sin(phase)*stride-swayX*.57,
      (model.isKunai?-depth*.21:classic?-.221:-.172)+offset.y*handScale+Math.cos(phase*2)*(.0018+stride*.55)+swayY*.55+landing-entry.crouch,
      (classic?-.629:-.618)+offset.z*handScale-depth-zoom+(motion.impact*.013+sec.reboundZ)*handScale);
    bayonetEuler.set(swayY*1.25-landing*.7,swayX*-.72,-tilt*.65+motion.impact*.033+sec.reboundRoll,'YXZ');
    right.quaternion.copy(bayonetAdditive.setFromEuler(bayonetEuler)).multiply(motion.rotation);
    spinPivot.quaternion.copy(motion.spin);
    const brace=motion.support;
    if(model.isKunai){
      // Cross the support hand in guard and withdraw it as the palm opens.
      const fan=T.MathUtils.clamp(motion.fingerOpen,0,1);
      // Move both wrists and sleeves together. Release the framing offset
      // as the support hand pulls back for a turn or strike.
      const retract=T.MathUtils.clamp(brace/.53,0,1);
      const guard=1-retract*retract*(3-2*retract);
      model.root.position.set(.073*guard*Math.min(1,aspect/1.45),-.037*guard,-.079*guard);
      sleeve.position.set(.346+fan*.21,-.274-fan*.05,-.291-fan*.293-narrow*.1-zoom);
      model.leftArm.position.set(-.351,-.245,-.342-narrow*.1-zoom);
      left.position.set(-.083-brace*.184+Math.sin(phase+.7)*stride*.8-swayX*.42,
        -.182-depth*.21-brace*.177+Math.cos(phase*2)*(.0018+stride*.46)+landing-entry.crouch+swayY*.43,
        -.514-brace*.06-depth-zoom);
      left.rotation.set(.01+brace*.4,.05-brace*.78,tilt*-.42-brace*.33,'YXZ');
      model.pose(fan);
    }else{
      spinPivot.position.set(
        model.pivotOffset?model.pivotOffset.x:0,
        (model.pivotOffset?model.pivotOffset.y:0)+motion.knifeLift,
        model.pivotOffset?model.pivotOffset.z:.045
      );
      sleeve.position.set(classic?Math.min(.38,aspect*.27):Math.min(.34,aspect*.24),classic?-.397:-.368,(classic?-.245:-.235)-narrow*.09-zoom);
      // Draw the elbow out while the M9 rolls across the open palm.
      if(model.root.name==='m9' && motion.videoStyle){
        right.position.x-=Math.max(0,1.54-aspect)*.10;
        right.quaternion.multiply(m9Grip);
        spinPivot.quaternion.premultiply(m9Blade);
      }else if(model.root.name==='m9'){
        const roll=T.MathUtils.smoothstep(brace,.16,1);
        const framing=roll*Math.max(0,1.04-aspect);
        right.position.x-=framing*.2;
        right.position.z-=framing*.64;
        sleeve.position.x+=roll*(.265+narrow*.16);
        sleeve.position.z-=roll*(.302+narrow*.385)+framing*.64;
      }
      sleeveDirection.copy(wristSocket).multiplyScalar(handScale).applyQuaternion(right.quaternion).add(right.position).sub(sleeve.position);
      sleeve.scale.set(handScale,sleeveDirection.length(),handScale);
      sleeve.quaternion.setFromUnitVectors(wristUp,sleeveDirection.normalize());
      const fOpen=motion.fingerOpen;
      for(let i=0;i<model.fingers.length;i++){
        model.fingers[i].rotation.z=fOpen>=0?-fOpen*((motion.videoStyle?1.53:.86)+i*.07):-fOpen*(.42+i*.09);
      }
      const tOpen=motion.thumbOpen;
      model.thumb.rotation.set(
        tOpen>=0?-tOpen*.28:0,
        tOpen>=0?-tOpen*.62:0,
        tOpen>=0?-tOpen*.34:0
      );
      if(tOpen<0)model.thumb.rotation.x=tOpen*.65;
      left.visible=!!classic||!!motion.videoStyle;
      if(motion.videoStyle){
        left.scale.setScalar(.78);
        left.position.set(-Math.min(.168,aspect*.105)+Math.sin(phase+.7)*stride*.7,
          -.218-brace*.153+landing*.64-entry.crouch-.16*depth,-.551-depth-zoom);
        left.rotation.set(.05+brace*.22,-.73,.07-tilt*.45,'YXZ');
      }else if(classic){
        entry.guard=ease(entry.guard,motion.activeGuard,dt,10);
        left.scale.setScalar(handScale);
        // Tuck left tactical guard hand cleanly below HP HUD in Idle; raise smoothly to balance draw/inspect/fidget/heavy!
        left.position.set(-Math.min(.272,aspect*.178)+entry.guard*.038+Math.sin(phase+.7)*stride*.7-brace*.54,
          -.328+entry.guard*.102-Math.cos(phase*2)*stride*.55+landing*.64-brace*.45-entry.crouch,
          (classic?-.586:-.610)+brace*.30-depth-zoom);
        left.rotation.set(.12+brace*2.8,-.47-brace*2.5,.27+tilt*.47,'YXZ');
      }
    }
    if(current===entry){
      const kickTarget=motion.camKick * scale;
      camKickPitch=ease(camKickPitch,kickTarget*.0062,dt,28);
      camKickRoll=ease(camKickRoll,-kickTarget*.0082,dt,28);
      camera.rotation.set(camKickPitch,0,camKickRoll);
    }
    model.updateTrail(dt,sec.trailIntensity);
  }
  function update(dt, values={}) {
    dt=Math.max(0,Math.min(dt,.1));
    if(Number.isFinite(values.yaw)){
      dynamicSun.copy(worldSunDir).applyAxisAngle(yAxis,-values.yaw).lerp(baseKeyDir,.35).normalize().multiplyScalar(4.0);
      key.position.copy(dynamicSun);
      rim.position.set(-dynamicSun.x*.75,Math.max(1.2,dynamicSun.y*.55),-dynamicSun.z*.65);
    }
    const melee=isMelee(id);
    if(values.reloading&&!reloadSignal)reload();reloadSignal=!!values.reloading;
    if(loading>=0){loading+=dt/loadDuration;if(loading>=1){loading=-1;reloadMagOutFired=reloadSeatFired=reloadRackPullFired=reloadRackRelFired=false;}}
    const gPose=gunMotion.update(dt,!!current.isGlbGun,!!(values.aiming||values.reloading||loading>=0||(id==='deagle'&&values.alive===false)));
    if(values.aiming&&current.isGlbGun)gunMotion.interruptDraw();
    const gImp=gunMotion.consumeImpulse();
    if(gImp){
      kickVZ+=gImp.z;kickVP+=gImp.p;kickVR+=gImp.r;
      camKickPitch+=gImp.camP;camKickRoll+=gImp.camR;
    }
    const smooth=(a,b,x)=>{const u=T.MathUtils.clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
    const pulse=(a,b,x)=>Math.sin(Math.PI*T.MathUtils.clamp((x-a)/(b-a),0,1));
    // 4-stage procedural firearm reload: 1. cant & eject (0..0.24) -> 2. fetch mag (0.24..0.56) ->
    // 3. seat & slap impulse (0.56..0.78) -> 4. rack bolt/slide & settle (0.78..1.0).
    let reloadPose=0,reloadRoll=0,reloadPitch=0,reloadYaw=0,reloadDropY=0,reloadBolt=0;
    if(loading>=0&&!melee&&id!=='he'){
      const t=loading;
      const eject=smooth(.06,.24,t);
      const insert=1-smooth(.54,.73,t);
      const magOut=Math.min(eject,insert);
      const seatSlap=pulse(.69,.79,t);
      reloadBolt=pulse(.79,.93,t);
      if(t>=.12&&!reloadMagOutFired){
        reloadMagOutFired=true;
        playMotionSound({kind:'gunMagOut',weapon:id,volume:.74,pan:.06});
      }
      if(t>=.71&&!reloadSeatFired){
        reloadSeatFired=true;
        kickVP+=.48;kickVZ-=.14;kickVR+=.22;
        camKickPitch+=.0022;camKickRoll-=.0025;
        playMotionSound({kind:'gunMagIn',weapon:id,volume:.84,pan:.06});
      }
      if(t>=.80&&!reloadRackPullFired){
        reloadRackPullFired=true;
        playMotionSound({kind:id==='mp5'?'gunSlap':'gunRackPull',weapon:id,volume:.76,pan:.08});
      }
      if(t>=.89&&!reloadRackRelFired){
        reloadRackRelFired=true;
        if(id!=='mp5')playMotionSound({kind:'gunRackRelease',weapon:id,volume:.82,pan:.08});
        kickVP+=.22;kickVZ-=.12;
      }
      reloadPose=smooth(0,.12,t)*(1-smooth(.86,1,t));
      reloadRoll=reloadPose*(id==='deagle'?.38:.58)+seatSlap*.10-reloadBolt*.14;
      reloadPitch=reloadPose*.12+seatSlap*.08-reloadBolt*.06;
      reloadYaw=-reloadPose*.22+reloadBolt*.09;
      reloadDropY=-reloadPose*.042+seatSlap*.014;
      const magArc=Math.sin(Math.PI*T.MathUtils.clamp((t-.06)/.68,0,1));
      current.mag.position.set(
        -magOut*(id==='deagle'?.016:.055),
        -magOut*(id==='mp5'?.22:.19)-magArc*.02,
        magOut*(id==='ak47'?.06:.04)
      );
      current.mag.rotation.x=id==='ak47'?magOut*.48:magOut*.12;
      if(!current.isArticulatedButterfly){
        const rackReach=reloadBolt*(id==='deagle'?.05:.09);
        current.hand.position.set(
          magOut*.032-rackReach*.35,
          -magOut*.078+rackReach*.55,
          magOut*(id==='deagle'?.045:.12)+rackReach*.45
        );
        current.hand.rotation.x=magOut*.24-rackReach*.5;
      }
    }else{
      current.mag.position.set(0,0,0);current.mag.rotation.set(0,0,0);
      if(!current.isArticulatedButterfly){
        if(current.isGlbGun){
          current.hand.position.set(gPose.handX,gPose.handY,gPose.handZ);
          current.hand.rotation.set(gPose.handRx,gPose.handRy,gPose.handRz);
        }else{
          current.hand.position.set(0,0,0);current.hand.rotation.set(0,0,0);
        }
      }
    }
    draw=Math.max(0,draw-dt*(id==='awm'?2.8:melee?5.2:3.6));
    inspectT=Math.min(1,inspectT+dt*(melee?.78:.68));
    gesture=Math.min(1,gesture+dt/gestureDuration);
    if(values.aiming||values.reloading)inspectT=1;
    const inspection=Math.sin(Math.PI*inspectT)**2, movement=Math.sin(Math.PI*gesture)**2;
    const item=melee||id==='he';
    aim=ease(aim,values.aiming&&!item&&loading<0?1:0,dt,16);
    walk=ease(walk,values.moving?1:0,dt,10);
    sprintBlend=ease(sprintBlend,values.sprinting&&!values.aiming&&loading<0?1:0,dt,9);
    gunCrouch=ease(gunCrouch,values.crouching&&!item?1:0,dt,12);

    // Jump float & landing cushion physics
    const groundedNow=values.grounded!==false;
    const vy=Number(values.vy)||0;
    let landImpulse=0;
    if(!groundedNow)lastAirSpeed=vy;
    if(groundedNow&&!wasGrounded){
      landVel-=Math.min(.26,Math.max(.07,Math.abs(current.motion?lastAirSpeed:vy)*.024));
      landImpulse=1;
    }
    wasGrounded=groundedNow;
    airOffset=ease(airOffset,groundedNow?0:T.MathUtils.clamp(-vy*.0024,-.015,.018),dt,12);
    // Substep springs so slow frames never destabilize landing cushion or firearm recoil.
    const steps=Math.max(1,Math.ceil(dt/.016));
    const sp=GUN_SPRING[id]||GUN_SPRING.m4a1;
    for(let i=0;i<steps;i++){
      const step=dt/steps;
      landVel+=(-landDip*195-landVel*19)*step;
      landDip+=landVel*step;
      if(!item){
        kickVZ+=(-kickZ*sp.kZ-kickVZ*sp.cZ)*step;kickZ+=kickVZ*step;
        kickVP+=(-kickP*sp.kP-kickVP*sp.cP)*step;kickP+=kickVP*step;
        kickVR+=(-kickR*sp.kR-kickVR*sp.cR)*step;kickR+=kickVR*step;
      }
    }
    if(Math.abs(landDip)<1e-5&&Math.abs(landVel)<1e-4)landDip=landVel=0;
    if(Math.abs(kickZ)<1e-5&&Math.abs(kickVZ)<1e-4)kickZ=kickVZ=0;
    if(Math.abs(kickP)<1e-5&&Math.abs(kickVP)<1e-4)kickP=kickVP=0;
    if(Math.abs(kickR)<1e-5&&Math.abs(kickVR)<1e-4)kickR=kickVR=0;

    const swayScale=1-.76*aim;
    swayX=ease(swayX,T.MathUtils.clamp((values.swayX||0)*swayScale,-.032,.032),dt,14);
    swayY=ease(swayY,T.MathUtils.clamp((values.swayY||0)*swayScale,-.026,.026),dt,14);
    tilt=ease(tilt,T.MathUtils.clamp((values.strafe||0)*swayScale,-1,1)*.048,dt,11);
    phase+=dt*(values.moving?(values.sprinting?12.4:10):1.8);recoil*=Math.exp(-dt*24);spark-=dt;
    flash.visible=spark>0&&!item;
    if(current.action){
      const bolt=id==='awm'?Math.sin(Math.PI*T.MathUtils.clamp((gesture-.22)/.62,0,1)):0;
      const slideBack=id==='deagle'?Math.max(recoil*.048,kickZ*.38):(id==='ak47'||id==='m4a1')?Math.max(recoil*.030,kickZ*.24):0;
      const rackZ=reloadBolt*(id==='deagle'?.044:id==='awm'?.075:.062);
      current.action.position.z=Math.max(bolt*.083,slideBack,rackZ,gPose.boltZ);
      current.action.rotation.z=id==='awm'?Math.max(bolt*.18,reloadBolt*.16):0;
      current.action.visible=id!=='he'||!(gesture>.34&&gesture<.97);
    }
    if(current.boltHandle&&id==='awm'){
      const lift=smooth(.18,.32,gesture)*(1-smooth(.72,.86,gesture));
      const pull=pulse(.30,.72,gesture);
      current.boltHandle.position.z=Math.max(pull*.082,reloadBolt*.072,gPose.boltZ);
      current.boltHandle.rotation.z=Math.max(lift*.92,reloadBolt*.78,gPose.boltRotZ);
    }
    if(current.hammer&&id==='deagle'){
      current.hammer.rotation.x=gPose.hammerRotX-Math.min(.65,recoil*.42);
    }
    if(current.spinPivot&&current.isGlbGun){
      current.spinPivot.rotation.x=gPose.gunSpinX;
    }
    if(current.grip){
      current.hand.visible=!gPose.hideSupport;
      current.root.rotation.set(0,-1.48*gPose.overhand,3.18*gPose.overhand,'ZYX');
      // Open the grip around the index finger without moving the trigger pivot.
      const arm=current.rightArm, pivot=current.spinPivot.position;
      const openGrip=gPose.release, over=gPose.overhand;
      arm.rotation.set((.04-.64*over)*openGrip,(1.06-.72*over)*openGrip,(-.23+.36*over)*openGrip,'YXZ');
      arm.scale.setScalar(1+(.17+.24*over)*openGrip);
      arm.position.copy(pivot).multiplyScalar(arm.scale.x).applyQuaternion(arm.quaternion).negate().add(pivot);
      const {fingers,thumb}=current.grip;
      thumb.rotation.set((1.27-.15*over)*openGrip,0,(-.13-.46*over)*openGrip,'ZXY');
      thumb.scale.setScalar(1+.69*openGrip);
      for(let i=0;i<fingers.length;i++){
        const open=smooth(.09*i,.80+.09*i,gPose.release);
        const {base,tip}=fingers[i];
        base.rotation.set(0,-(.93-i*.11+.32*over)*open,(.16+i*.11+.18*over)*open);
        tip.rotation.y=-(.63+1.18*over-i*.10)*open;
        base.scale.setScalar(1+.38*open*over);
      }
    }
    const offset=Math.min(current.hipX,.160*aspect),idle=1-aim;
    const throwing=id==='he'?movement:0;
    let mx=0,my=0,mz=0,karambitTrail=null;
    if(melee&&!current.motion){
      if(id==='butterfly'&&current.rigParts){
        if(values.alive===false){
          butterflyMotion.reset();
          current.resetTrail?.();
        }else{
          butterflyMotion.update(dt,{swayX,swayY,landImpulse,moving:values.moving,sprinting:values.sprinting});
        }
        const p=butterflyMotion.pose;
        const sec=butterflyMotion.secondary;
        const rp=current.rigParts;

        // Decoupled right arm/wrist 6-DOF pose + sprint cadence + impact rebound
        const sprintSwing=sprintBlend*Math.sin(phase)*.012;
        const openPalm=T.MathUtils.clamp(p[18],0,1);
        const narrow=Math.max(0,1.52-aspect);
        // Turn the blade broadside in a closed grip. Let the existing wrist
        // keys take over for the palm roll, swing and stab.
        const grip=T.MathUtils.clamp(p[19],0,1);
        mx-=openPalm*narrow*.099+grip*.035;
        my+=openPalm*.012+grip*.009;
        mz-=openPalm*.046+narrow*(.35-openPalm*.12);
        rp.rightRig.position.set(
          rp.rightBasePos[0]+p[0]+sprintSwing,
          rp.rightBasePos[1]+p[1]+airOffset*.55+landDip*.65,
          rp.rightBasePos[2]+p[2]+sec.reboundZ
        );
        rp.rightRig.rotation.set(
          rp.rightBaseRot[0]+p[3]-.015*grip+openPalm*.34-sprintBlend*.08+landDip*1.6,
          rp.rightBaseRot[1]+p[4]+grip*.58+openPalm*.84+sprintSwing*1.8,
          rp.rightBaseRot[2]+p[5]+grip*.26-openPalm*.42+sec.reboundRoll
        );

        const pinch=Math.min(1,openPalm*2);
        rp.poseFingers(p[13],p[14],p[15],pinch,p[8]);

        // Smooth dynamic rotation fulcrum (grip / thumb barrel / V-choil Chaplin / CoM aerial)
        const modeIdx=Math.max(0,Math.min(3,Math.round(p[11])));
        const targetPiv=PIVOT_TABLE[modeIdx];
        curPivX=ease(curPivX,targetPiv[0],dt,34);
        curPivY=ease(curPivY,targetPiv[1],dt,34);
        curPivZ=ease(curPivZ,targetPiv[2],dt,34);
        rp.spinPivot.position.set(curPivX-pinch*.014,T.MathUtils.lerp(curPivY,.017,pinch)+p[12],curPivZ-p[12]*.24);
        // Center the safe handle between the thumb and forefinger during the roll.
        rp.knifeCarrier.position.set(-curPivX,-curPivY*(1-pinch),-curPivZ);
        rp.spinPivot.rotation.set(p[8],p[9],p[10]);
        // Rotate in the plane of the palm. Blend back through interruptions as the grip closes.
        if(openPalm>0){
          palmEuler.set(p[8],p[9]-openPalm*.79,p[10],'YXZ');
          rp.spinPivot.quaternion.slerp(palmRotation.setFromEuler(palmEuler),Math.min(1,openPalm*3));
        }

        // True serial balisong revolute joints + spring-driven T-latch
        rp.safeJoint.rotation.x=p[6];
        rp.biteJoint.rotation.x=p[7];
        rp.latchPivot.rotation.x=-sec.latchAngle;

        // Independent left tactical guard hand (tucked cleanly off-screen at leftPose = 0!)
        const reach=T.MathUtils.clamp(-p[16],0,1);
        const lp=T.MathUtils.clamp(Math.abs(p[16])+sprintBlend*.18,0,1);
        rp.leftRig.position.set(
          -.195+lp*.048-reach*.195-Math.sin(phase)*.004*walk,
          -.325+lp*.142+reach*.076+airOffset*.4+landDip*.5-narrow*.18*(1-lp),
          -.075-lp*.045
        );
        rp.leftRig.rotation.set(.18+lp*.28,-.22+lp*.18-reach*.70,.24-lp*.22-reach*.22);

        // Viewmodel-only tactile camera micro-kick (world crosshair stays 100% rock-steady!)
        const kickTarget=p[17];
        camKickPitch=ease(camKickPitch,kickTarget*.0065,dt,28);
        camKickRoll=ease(camKickRoll,-kickTarget*.0085,dt,28);
        camera.rotation.set(camKickPitch,0,camKickRoll);

        current.updateTrail?.(sec.trailIntensity);
      }else if(id==='karambit'){
        if(values.alive===false){
          karambitMotion.reset();
          current.resetTrail();
        }else karambitMotion.update(dt);
        [mx,my,mz]=karambitMotion.pose;
        karambitTrail=karambitMotion.inspectTrail;
        karambitFraming=ease(karambitFraming,Number(karambitTrail!==null),dt,18);
        const part=current.karambit;
        // Keep the off hand low and independent of the rotating wrist.
        part.leftRig.visible=true;
        if(karambitMotion.ringStyle){
          const inset=Math.min(.205,Math.max(0,16/9-aspect)*.256);
          mx-=inset*T.MathUtils.clamp((mx+.018)/.145,0,1);
        }
        // Keep the grip fixed to the ring and bring the cuff to the animated wrist.
        part.mount.quaternion.copy(karambitMountBaseQ).multiply(karambitMotion.wristQuat);
        part.forearm.position.copy(part.wristJoint).applyQuaternion(part.mount.quaternion).sub(karambitWristAnchor);
        current.hand.position.copy(part.mount.position);
        current.hand.quaternion.copy(part.mount.quaternion);
        // Local SpinPivot offset + pure unwrapped-angle Quaternion rotation around spinAxis
        part.spinPivot.position.copy(karambitMotion.pivotPos);
        part.spinPivot.quaternion.copy(karambitMotion.spinQuat);
        if(part.debugGizmo)part.debugGizmo.position.copy(karambitMotion.pivotPos);
        part.updateDebugGizmo?.(karambitMotion.spinAxis,KARAMBIT_INSPECT_CONFIG.showGizmos);
        const fArr=karambitMotion.fingers;
        const wrist=part.mount.quaternion;
        const palmUp=T.MathUtils.clamp(2*(wrist.x*wrist.x+wrist.y*wrist.y)-.5,0,1);
        for(let i=0;i<part.fingers.length;i++){
          const opening=T.MathUtils.clamp(fArr[i+1],0,1);
          // Natural anatomical cascade fan (middle -> ring -> pinky progressively relaxed & fanned outward)
          const finger=part.fingers[i];
          finger.rotation.set(opening*(.74-i*.07),0,-opening*(.14+i*.20));
          if(karambitFraming>0){
            const spread=karambitRigEul.set(opening*(1.42-i*.05),0,opening*(.27+palmUp*.54-i*.23),'ZXY');
            finger.quaternion.slerp(karambitFingerQ.setFromEuler(spread),karambitFraming);
          }
          part.fingerTips[i].rotation.x=opening*(1.18-i*.12+karambitFraming*.28);
        }
        const thumbOpening=T.MathUtils.clamp(fArr[4],0,1);
        part.thumb.rotation.set(-thumbOpening*.55,thumbOpening*(.42-karambitFraming),
          thumbOpening*(.48+karambitFraming*(.34*palmUp-.36)));
        // Curl the fingertips into the grip as the palm moves closer for display.
        const grip=karambitMotion.ringStyle ? T.MathUtils.smoothstep(mz,.08,.22)*karambitFraming : 0;
        part.thumb.scale.x=1+grip*.27;
        if(grip>0){
          part.thumb.rotation.y-=grip*.26;
          part.thumb.rotation.z+=grip*.36;
          for(let i=0;i<part.fingers.length;i++){
            part.fingers[i].rotation.x-=grip*.13;
            part.fingerTips[i].rotation.x+=grip*.49;
          }
        }
        const kick=(karambitMotion.pose[9]||0)-Math.min(1,karambitMotion.impact*24);
        camKickPitch=ease(camKickPitch,kick*.0058,dt,30);
        camKickRoll=ease(camKickRoll,-kick*.0082,dt,30);
        camera.rotation.set(camKickPitch,0,camKickRoll);
      }
    }
    const bflyScale=id==='butterfly'?.65:1;
    const gunSprint=item?0:sprintBlend*idle;
    const sprintBob=gunSprint*Math.sin(phase);
    const springZ=item?0:T.MathUtils.clamp(kickZ,-.012,.095)*(1-.48*aim);
    const springP=item?0:T.MathUtils.clamp(kickP,-.04,.22)*(1-.55*aim);
    const springR=item?0:T.MathUtils.clamp(kickR,-.12,.12)*(1-.55*aim);
    if(!item){
      camKickPitch=ease(camKickPitch,0,dt,20);
      camKickRoll=ease(camKickRoll,0,dt,20);
      camera.rotation.set(camKickPitch,0,camKickRoll);
    }
    const gDrawScale=current.isGlbGun?idle:0;
    rig.position.set(
      idle*(offset+Math.sin(phase)*(.0014+walk*(.005+gunSprint*.004)*bflyScale))+reloadPose*.034-gunSprint*.042+mx-(melee||current.isGlbGun?0:inspection*.10)+gPose.x*gDrawScale-swayX,
      T.MathUtils.lerp(current.hipY,-current.sight,aim)+idle*Math.cos(phase*2)*(.0013+walk*(.003+gunSprint*.003)*bflyScale)+reloadDropY-gunSprint*.038-gunCrouch*idle*.012+springZ*.08-draw*(id==='butterfly'?.15:(melee?.17:.24))+my+(current.isGlbGun?0:inspection*.027)+gPose.y*gDrawScale+throwing*.14+swayY+(id==='butterfly'?0:airOffset+landDip),
      T.MathUtils.lerp(current.hipZ,-.48,aim)+springZ+reloadPose*.036+gunSprint*.024+draw*.07+gPose.z*gDrawScale+mz-throwing*.12);
    if(id==='karambit'){
      karambitRigEul.set(
        .045*idle+swayY*1.4,
        .190*idle-swayX*1.5,
        -.056*idle-tilt,
        'YXZ'
      );
      rig.quaternion.copy(karambitBaseRigQ.setFromEuler(karambitRigEul)).multiply(karambitMotion.handQuat);
      const left=current.karambit.leftRig;
      left.quaternion.copy(rig.quaternion).invert();
      left.position.set(-Math.min(.184,.112*aspect),-.182-karambitMotion.leftPose*.17+swayY,-.585)
        .sub(rig.position).applyQuaternion(left.quaternion);
      left.quaternion.multiply(karambitLeftQ);
    }else{
      rig.rotation.set(
        .045*idle+springP+reloadPitch-gunSprint*.20-draw*(melee?.35:.52)+gPose.rx*gDrawScale+throwing*.85+swayY*1.4+landDip*1.1,
        .190*idle+reloadYaw+gunSprint*.38+sprintBob*.04-(melee||current.isGlbGun?0:inspection*.57)+gPose.ry*gDrawScale-swayX*1.5,
        -.056*idle+springR+reloadRoll+gunSprint*.24+gunCrouch*idle*.045+draw*.22-(melee||current.isGlbGun?0:inspection*.84)+gPose.rz*gDrawScale-tilt);
    }
    if(id==='karambit'&&values.alive!==false){
      if(KARAMBIT_INSPECT_CONFIG.showTrail)current.updateTrail(dt,karambitTrail);
      else current.resetTrail();
    }
    // Keep built-in 3D reflex dot hidden so only the crisp HUD ADS dot is shown.
    reflex.visible=false;
    // Once magnified, the HUD supplies the full-field AWM reticle immediately like CS AWP.
    if(!current.motion)current.root.visible=!(id==='awm'&&values.aiming&&loading<0);
    for(const entry of fixedBlades)updateFixedBlade(entry,dt,values);
    if(values.alive===false){
      if(melee)interruptHandling();
    }else if(rollBuffer>0){
      rollBuffer=Math.max(0,rollBuffer-dt);
      if(!rolling&&rollBuffer>0)startRoll(true);
    }
  }
  update(0);
  return {scene,camera,get ready(){return Promise.all([arsenal.karambit.karambit.ready,arsenal.m9.model.ready,glbGuns.ready]);},
    async previewPart(id){
      await this.readyFor([id]);
      const item=arsenal[id];
      if(item.karambit)await item.karambit.finishReady;
      return item.spinPivot||item.karambit?.spinPivot||item.rigParts?.knifeCarrier||
        item.model?.knifeCarrier||item.model?.spinPivot||item.model?.preview;
    },
    readyFor(ids=[]){
      const req=[glbGuns.readyFor(ids.filter(w=>['ak47','m4a1','awm','mp5','deagle'].includes(w)))];
      if(ids.includes('karambit'))req.push(arsenal.karambit.karambit.ready);
      if(ids.includes('m9'))req.push(arsenal.m9.model.ready);
      return Promise.all(req);
    },update,equip,flourish,fidget,reload,shoot,
    setAkFinish(finish){akFinish=finish;glbGuns.setAkFinish(finish);},
    setM4Finish(finish){m4Finish=finish;glbGuns.setM4Finish(finish);},
    setAwmFinish(finish){awmFinish=finish;glbGuns.setAwmFinish(finish);},
    setMp5Finish(finish){mp5Finish=finish;glbGuns.setMp5Finish(finish);},
    setDeagleFinish(finish){deagleFinish=finish;glbGuns.setDeagleFinish(finish);},
    setButterflyStyle(style){butterflyMotion.setStyle(style);},
    setButterflyFinish(finish){arsenal.butterfly.setFinish(finish);},
    warmM9(renderer){
      const {root,right,knifeCarrier}=arsenal.m9.model;
      if(m9Warmed||!knifeCarrier.children.length)return;
      // Use the actual view lighting and output format. The menu clears this
      // draw immediately. Leave child visibility and animation state alone.
      const visible=root.visible,z=right.position.z;
      try{
        root.visible=true;
        right.position.z=-.62;
        renderer.render(scene,camera);
        m9Warmed=true;
      }finally{
        root.visible=visible;
        right.position.z=z;
      }
    },
    setM9Style(style){
      if(arsenal.m9.motion.setM9Style(style)&&id==='m9'){
        interruptHandling();
        current.model.resetTrail();
      }
    },
    setM9Finish(finish){arsenal.m9.model.setFinish(finish);},
    setKunaiFinish(finish){arsenal.kunai.model.setFinish(finish);},
    setKarambitFinish(finish){arsenal.karambit.karambit.setFinish(finish);},
    meleeContact(hitKind){
      if(current.motion)current.motion.contact(hitKind);
      else if(id==='karambit')karambitMotion.contact(hitKind);
      else if(id==='butterfly')butterflyMotion.contact(hitKind);
    },
    inspect(){
      const motion=bladeMotion();
      if(motion){
        if(motion.inspect()){
          interruptHandling();
          if(id!=='karambit'&&!motion.videoStyle&&!motion.ringStyle)bladeCue(id,'bladeCloth',.42);
        }
      }else if(current.isGlbGun&&loading<0&&gesture>=.98)gunMotion.inspect();
      else if(loading<0&&gesture>=.98)inspectT=0;
    },
    holster(){
      interruptHandling();
      if(current.motion)current.motion.holster();
      else if(id==='karambit')karambitMotion.holster();
    },
    karambitConfig:KARAMBIT_INSPECT_CONFIG,
    get karambitKeyframes(){return karambitMotion.keyframes;},
    setKarambitStyle(style){
      if(karambitMotion.setStyle(style)&&id==='karambit'){
        interruptHandling();
        current.resetTrail();
      }
    },
    scrubKarambit(tSec,pause=true){karambitMotion.scrubTo(tSec,pause);},
    stepKarambit(deltaSec=1/60){karambitMotion.stepFrame(deltaSec);},
    getKarambitDebugState(){return karambitMotion.getDebugState();},
    isKarambitActive(){return id==='karambit';},
    setTeam(team){sleeveBand.color.set(team===1?0xae4c3b:0x47788b);},
    syncEnv,
    initEnv(renderer){
      if(scene.environment||!renderer)return;
      const pmrem=new T.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const raw=maritimeStudioEnv();
      scene.environment=pmrem.fromEquirectangular(raw).texture;
      raw.dispose();
      pmrem.dispose();
    },
    setBayonetFov(value){bayonetFov=value;},
    resize(value){aspect=value;camera.aspect=value;camera.updateProjectionMatrix();update(0);}};
}
