import * as T from './three.module.js';

// Valorant Prime-inspired Kunai finishes: Pearl/Violet/Gold default + Jade + Crimson.
const KUNAI_FINISHES={
  prime:{
    // Pearl-white & royal purple cheeks, 24k gold filigree bevel/guard/ring, luminous violet-gold core & trail
    cheek:0xeae7f2,cheekRough:.22,cheekMetal:.32,
    accent:0x4b247a,accentRough:.28,accentMetal:.58,
    gold:0xe5b954,goldRough:.20,goldMetal:.94,
    core:0xc47cff,coreEmissive:0x9e3bff,coreIntensity:1.55,
    grip:0xf0edf5,gripUnder:0x2d1847,
    trailRails:[
      [.44,.16,.92,.04],
      [.66,.26,1.00,.18],
      [.82,.42,1.00,.34],
      [1.00,.80,.42,.62],
      [1.00,.96,.80,.22]
    ]
  },
  jade:{
    cheek:0x176459,cheekRough:.18,cheekMetal:.44,
    accent:0x0d3632,accentRough:.24,accentMetal:.62,
    gold:0xe3bd62,goldRough:.20,goldMetal:.92,
    core:0x66ffe0,coreEmissive:0x18e8b8,coreIntensity:1.45,
    grip:0xe6e1d3,gripUnder:0x123b35,
    trailRails:[
      [.06,.48,.40,.04],
      [.14,.76,.62,.18],
      [.32,.96,.78,.34],
      [.94,.92,.52,.60],
      [.95,1.00,.90,.22]
    ]
  },
  crimson:{
    cheek:0x1f1a22,cheekRough:.22,cheekMetal:.74,
    accent:0x5e1220,accentRough:.26,accentMetal:.64,
    gold:0xd9a14a,goldRough:.22,goldMetal:.92,
    core:0xff4458,coreEmissive:0xf01834,coreIntensity:1.60,
    grip:0x20191e,gripUnder:0x7a1624,
    trailRails:[
      [.62,.08,.18,.04],
      [.92,.18,.28,.18],
      [1.00,.34,.36,.34],
      [1.00,.78,.42,.62],
      [1.00,.95,.82,.22]
    ]
  }
};

function makeKunaiGrain(){
  const c=document.createElement('canvas');
  c.width=128;c.height=256;
  const ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height);
  let seed=51923;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let y=0;y<c.height;y++){
    for(let x=0;x<c.width;x++){
      const v=Math.max(205,Math.min(255,232+Math.sin(x*.32+y*.035)*10+(rand()-.5)*14));
      const i=(y*c.width+x)*4;
      img.data[i]=v;img.data[i+1]=v;img.data[i+2]=v;img.data[i+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

// Build the iconic Prime Kunai geometry with pommel finger-ring centered at EXACT (0,0,0),
// ring hole axis along X (so camera-plane pinwheel spins rotate around ringPivot.rotation.x),
// and the hollow-cutout twin-wing diamond blade extending along -Z to z = -0.268!
function buildPrimeKunaiMesh(parent,mats){
  // 1. Ornate Golden Pommel Finger Ring at (0, 0, 0) — ring hole strictly along X axis!
  const ringOuter=new T.Mesh(new T.TorusGeometry(.0215,.0042,10,28),mats.gold);
  ringOuter.rotation.y=Math.PI/2;
  parent.add(ringOuter);

  // Inner glowing energy halo lining the finger ring
  const ringCore=new T.Mesh(new T.TorusGeometry(.0176,.0016,8,24),mats.core);
  ringCore.rotation.y=Math.PI/2;
  parent.add(ringCore);

  // Small regal golden finial crown on the back edge of the ring (+Z)
  const finial=new T.Mesh(new T.ConeGeometry(.0052,.014,4),mats.gold);
  finial.rotation.x=Math.PI/2;
  finial.position.set(0,0,.028);
  parent.add(finial);

  // 2. Sculpted Slender Handle (z = -0.022 to -0.094)
  const neck=new T.Mesh(new T.CylinderGeometry(.0095,.0080,.016,12),mats.gold);
  neck.rotation.x=Math.PI/2;
  neck.position.set(0,0,-.028);
  neck.scale.set(.82,1,1.16);
  parent.add(neck);

  // Pearl-white outer grip + violet recessed core panels
  const gripBase=new T.Mesh(new T.CylinderGeometry(.0105,.0096,.064,12),mats.gripUnder);
  gripBase.rotation.x=Math.PI/2;
  gripBase.position.set(0,0,-.062);
  gripBase.scale.set(.78,1,1.22);
  parent.add(gripBase);

  // Sculpted white grip scales on top & bottom edges (+Y/-Y) + crisscross gold bands
  const scaleGeo=new T.BoxGeometry(.0125,.0245,.058);
  const gripScales=new T.Mesh(scaleGeo,mats.grip);
  gripScales.position.set(0,0,-.062);
  parent.add(gripScales);

  for(let i=0;i<5;i++){
    const z=-.038-i*.0118;
    const band=new T.Mesh(new T.TorusGeometry(.0115,.0018,6,14),i%2?mats.gold:mats.accent);
    band.position.set(0,0,z);
    band.scale.set(.76,1.16,1);
    band.rotation.y=i%2?.16:-.16;
    parent.add(band);
  }

  // 3. Swept-Back Golden Crossguard Winglets (Prime V-chevron collar at z = -0.094..-0.122)
  const guardShape=new T.Shape();
  guardShape.moveTo(0,.012);
  guardShape.lineTo(.036,.002);
  guardShape.lineTo(.024,-.014);
  guardShape.lineTo(.010,-.006);
  guardShape.lineTo(0,-.016);
  guardShape.lineTo(-.010,-.006);
  guardShape.lineTo(-.024,-.014);
  guardShape.lineTo(-.036,.002);
  guardShape.closePath();
  // Rotate so winglets flare along Y (blade plane is YZ, thickness along X!)
  const guardGeo=new T.ExtrudeGeometry(guardShape,{depth:.011,bevelEnabled:true,bevelThickness:.0022,bevelSize:.0020,bevelSegments:2});
  guardGeo.translate(0,0,-.0055);
  guardGeo.rotateY(Math.PI/2);
  guardGeo.rotateX(Math.PI/2);
  const guard=new T.Mesh(guardGeo,mats.gold);
  guard.position.set(0,0,-.102);
  parent.add(guard);

  // Glowing violet energy gem set in center of crossguard
  const gem=new T.Mesh(new T.OctahedronGeometry(.0072,0),mats.core);
  gem.scale.set(1.15,1.0,1.45);
  gem.position.set(0,0,-.106);
  parent.add(gem);

  // 4. ICONIC HOLLOW-CUTOUT PRIME KUNAI BLADE (blade plane in YZ, thin edge along X, tip at z = -0.268!)
  // Outer golden-rimmed razor blade with REAL see-through diamond cutout hole!
  const outerBlade=new T.Shape();
  outerBlade.moveTo(0,0);          // blade root (maps to z = -0.104)
  outerBlade.lineTo(.034,.034);    // wide upper wing shoulder
  outerBlade.lineTo(.027,.074);    // sculpted Prime notch taper
  outerBlade.lineTo(0,.164);       // razor needle tip (maps to z = -0.268)
  outerBlade.lineTo(-.027,.074);
  outerBlade.lineTo(-.034,.034);
  outerBlade.closePath();

  const cutout=new T.Path();
  cutout.moveTo(0,.028);
  cutout.lineTo(.0115,.048);
  cutout.lineTo(0,.106);
  cutout.lineTo(-.0115,.048);
  cutout.closePath();
  outerBlade.holes.push(cutout);

  // Gold razor bevel frame (thin, gleaming edge)
  const goldFrameGeo=new T.ExtrudeGeometry(outerBlade,{
    depth:.0022,bevelEnabled:true,bevelThickness:.0018,bevelSize:.0022,bevelSegments:2
  });
  goldFrameGeo.translate(0,0,-.0011);
  // Map Shape (X -> blade width along Y, Y -> blade length along -Z, Z -> blade thickness along X)
  goldFrameGeo.rotateY(Math.PI/2);
  goldFrameGeo.rotateX(-Math.PI/2);
  const goldFrame=new T.Mesh(goldFrameGeo,mats.gold);
  goldFrame.position.set(0,0,-.104);
  parent.add(goldFrame);

  // Sculpted Pearl-White inner beveled armor cheeks framing the cutout (slightly thicker than gold edge!)
  const cheekShape=new T.Shape();
  cheekShape.moveTo(0,.008);
  cheekShape.lineTo(.025,.036);
  cheekShape.lineTo(.019,.072);
  cheekShape.lineTo(0,.138);
  cheekShape.lineTo(-.019,.072);
  cheekShape.lineTo(-.025,.036);
  cheekShape.closePath();
  const cheekHole=new T.Path();
  cheekHole.moveTo(0,.026);
  cheekHole.lineTo(.0125,.048);
  cheekHole.lineTo(0,.109);
  cheekHole.lineTo(-.0125,.048);
  cheekHole.closePath();
  cheekShape.holes.push(cheekHole);

  const cheekGeo=new T.ExtrudeGeometry(cheekShape,{
    depth:.0048,bevelEnabled:true,bevelThickness:.0020,bevelSize:.0016,bevelSegments:2
  });
  cheekGeo.translate(0,0,-.0024);
  cheekGeo.rotateY(Math.PI/2);
  cheekGeo.rotateX(-Math.PI/2);
  const cheeks=new T.Mesh(cheekGeo,mats.cheek);
  cheeks.position.set(0,0,-.104);
  parent.add(cheeks);

  // Royal-Violet accent inlays along the shoulder wings
  for(const side of [-1,1]){
    const inlay=new T.Mesh(new T.BoxGeometry(.0096,.0095,.038),mats.accent);
    inlay.position.set(0,side*.0185,-.145);
    inlay.rotation.x=side*-.22;
    parent.add(inlay);
  }

  // Floating luminous violet-gold energy crystal spear suspended inside the hollow cutout!
  const crystal=new T.Mesh(new T.OctahedronGeometry(.0052,0),mats.core);
  crystal.scale.set(.68,1.0,4.8);
  crystal.position.set(0,0,-.162);
  parent.add(crystal);

  // Subtle glowing tip vein running from cutout apex to razor needle point
  const tipEnergy=new T.Mesh(new T.BoxGeometry(.0052,.0026,.042),mats.core);
  tipEnergy.position.set(0,0,-.232);
  parent.add(tipEnergy);
}

// High-craft 5-rail dual-tone luminous energy ribbon (violet aura -> blazing gold-white razor tip!)
function addKunaiTrail(root,ringPivot,baseLocal,tipLocal,initialRails){
  const count=112,lifetime=.145,rails=5;
  const positions=new Float32Array(count*rails*3),colors=new Float32Array(count*rails*4);
  const ages=new Float32Array(count),strengths=new Float32Array(count),indices=[];
  for(let i=0;i<count-1;i++){
    for(let j=0;j<rails-1;j++){
      const a=i*rails+j,b=a+rails;
      indices.push(a,a+1,b,a+1,b+1,b);
    }
  }
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  const color=new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',color);
  geometry.setIndex(indices);
  const ribbon=new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,toneMapped:false
  }));
  ribbon.frustumCulled=false;
  ribbon.matrixAutoUpdate=false;
  ribbon.visible=false;
  root.add(ribbon);

  let activeRails=initialRails;
  const pBase=new T.Vector3(),pTip=new T.Vector3(),railPos=new T.Vector3();
  const lastParentPos=new T.Vector3(),parentPos=new T.Vector3();
  const lastParentQuat=new T.Quaternion(),parentQuat=new T.Quaternion();
  const parentScale=new T.Vector3(1,1,1),unitScale=new T.Vector3(1,1,1);
  const lastOffset=new T.Vector3(),lastSpin=new T.Quaternion();
  const stepPos=new T.Vector3(),stepQuat=new T.Quaternion();
  const stepParent=new T.Matrix4(),stepLocal=new T.Matrix4(),stepWorld=new T.Matrix4();
  let used=0,lastStrength=0;

  function pushSample(mat,age,strength){
    used=Math.min(used+1,count);
    positions.copyWithin(rails*3,0,(used-1)*rails*3);
    ages.copyWithin(1,0,used-1);
    strengths.copyWithin(1,0,used-1);
    pBase.copy(baseLocal).applyMatrix4(mat);
    pTip.copy(tipLocal).applyMatrix4(mat);
    for(let j=0;j<rails;j++)railPos.copy(pBase).lerp(pTip,j/(rails-1)).toArray(positions,j*3);
    ages[0]=age;
    strengths[0]=strength;
  }

  function resetTrail(){
    used=0;lastStrength=0;ribbon.visible=false;
  }

  function updateTrail(dt,intensity){
    if(dt<=0)return;
    const strength=T.MathUtils.clamp(intensity,0,1);
    if(strength<.03&&used===0){ribbon.visible=false;return;}
    ringPivot.updateWorldMatrix(true,false);
    ringPivot.parent.matrixWorld.decompose(parentPos,parentQuat,parentScale);
    for(let i=0;i<used;i++)ages[i]+=dt;
    while(used>1&&ages[used-1]>lifetime)used--;

    if(used>0){
      const twist=lastSpin.angleTo(ringPivot.quaternion)+lastParentQuat.angleTo(parentQuat);
      // Sub-step every ~3.4 deg so 720° pinwheel spins draw a glassy smooth circular halo!
      const steps=Math.min(18,Math.max(1,Math.ceil(twist/.06)));
      for(let s=1;s<=steps;s++){
        const f=s/steps;
        stepParent.compose(stepPos.copy(lastParentPos).lerp(parentPos,f),
          stepQuat.copy(lastParentQuat).slerp(parentQuat,f),parentScale);
        stepLocal.compose(stepPos.copy(lastOffset).lerp(ringPivot.position,f),
          stepQuat.copy(lastSpin).slerp(ringPivot.quaternion,f),unitScale);
        stepWorld.multiplyMatrices(stepParent,stepLocal);
        pushSample(stepWorld,dt*(1-f),T.MathUtils.lerp(lastStrength,strength,f));
      }
    }else if(strength>=.03){
      pushSample(ringPivot.matrixWorld,0,strength);
    }

    lastParentPos.copy(parentPos);
    lastParentQuat.copy(parentQuat);
    lastOffset.copy(ringPivot.position);
    lastSpin.copy(ringPivot.quaternion);
    lastStrength=strength;

    let visible=false;
    for(let i=0;i<used;i++){
      const fade=Math.pow(Math.max(0,1-ages[i]/lifetime),1.45)*strengths[i];
      const c=i*rails*4;
      for(let j=0;j<rails;j++){
        const k=c+j*4,s=activeRails[j];
        colors[k]=s[0];colors[k+1]=s[1];colors[k+2]=s[2];colors[k+3]=fade*s[3];
      }
      visible||=fade>.015;
    }
    ribbon.visible=visible&&used>1;
    if(!ribbon.visible){if(strength<.03)resetTrail();return;}
    ribbon.matrix.copy(root.matrixWorld).invert();
    ribbon.matrixWorldNeedsUpdate=true;
    geometry.setDrawRange(0,(used-1)*(rails-1)*6);
    position.needsUpdate=true;color.needsUpdate=true;
  }

  function setTrailRails(r){activeRails=r;resetTrail();}
  return {resetTrail,updateTrail,setTrailRails};
}

export function buildKunai(parts){
  const {box,tube,pad,bake,paint,cloth,clothFold,glove,knuckle,sleeveBand,twill}=parts;
  const root=new T.Group(),right=new T.Group(),left=new T.Group(),sleeve=new T.Group();
  // TRUE POMMEL-RING PINWHEEL PIVOT:
  // ringPivot sits right on the index-finger axle at (0, 0.008, 0.042).
  // The Kunai pommel ring is at (0,0,0) inside ringPivot, so spinning ringPivot.rotation.x
  // whips the entire 26.8cm blade in a huge luminous circle right around the index finger!
  const spinPivot=new T.Group(),knifeCarrier=new T.Group();
  spinPivot.position.set(0,.008,.042);
  spinPivot.add(knifeCarrier);
  root.name='kunai';right.name='kunai-grip';left.name='kunai-support';
  spinPivot.name='kunai-ringPivot';knifeCarrier.name='kunai-carrier';
  root.add(right,left,sleeve);

  const groove=paint(0x23282e,.86,.06,twill);
  const wrapDark=paint(0x2a2433,.84,.08,twill);

  // --- Right Gloved Hand sculpted around the Pommel Finger-Ring Axle (0, 0.008, 0.042) ---
  pad(right,glove,.034,-.026,.048,.032,.030,.060);
  // Spherical wrist bridge at wristSocket (.049,-.046,.102) seals seam during inspect turns
  pad(right,groove,.049,-.046,.102,.042,.042,.042);
  pad(right,knuckle,.054,-.028,.050,.011,.026,.046);
  // Index Finger: acts as the stationary axle passing straight THROUGH the pommel ring at (0, .008, .042)!
  tube(right,glove,[.034,-.006,.038],[.010,.007,.042],.0105,.0088,10);
  pad(right,knuckle,.010,.007,.042,.0090,.0088,.0090);
  tube(right,glove,[.010,.007,.042],[-.014,.008,.042],.0084,.0072,10);
  pad(right,knuckle,-.014,.008,.042,.0074,.0074,.0074);

  // 3 articulated lower fingers (middle, ring, pinky) wrapping forward handle; swing cleanly clear during pinwheel spins!
  const fingers=[];
  for(let i=0;i<3;i++){
    const z=.016-i*.022,y=-.018-i*.004;
    const finger=new T.Group();
    finger.position.set(.036,y,z);
    pad(finger,knuckle,-.002,.014,0,.013,.020,.012);
    tube(finger,glove,[0,.016,0],[-.020,.042,0],.011,.0095,8);
    tube(finger,glove,[-.020,.041,0],[-.042,.034,0],.0095,.0082,8);
    pad(finger,glove,-.044,.026,0,.011,.011,.010);
    bake(finger);right.add(finger);fingers.push(finger);
  }
  const thumb=new T.Group();
  thumb.position.set(.032,-.024,.008);
  tube(thumb,knuckle,[0,0,.016],[-.016,-.004,-.024],.015,.011,9);
  pad(thumb,glove,-.022,-.005,-.030,.013,.011,.018);
  bake(thumb);right.add(thumb);
  bake(right);
  right.add(spinPivot);

  // --- Prime Kunai PBR Materials & Sculpted Hollow-Cutout Geometry ---
  const grain=makeKunaiGrain();
  const mats={
    cheek:new T.MeshPhysicalMaterial({color:0xeae7f2,map:grain,roughness:.22,metalness:.32,clearcoat:.92,clearcoatRoughness:.09,iridescence:.22,iridescenceIOR:1.34}),
    accent:new T.MeshPhysicalMaterial({color:0x4b247a,map:grain,roughness:.28,metalness:.58,clearcoat:.70,clearcoatRoughness:.14}),
    gold:new T.MeshPhysicalMaterial({color:0xe5b954,map:parts.steelGrain,roughness:.20,metalness:.94,clearcoat:.85,clearcoatRoughness:.10}),
    core:new T.MeshStandardMaterial({color:0xc47cff,emissive:0x9e3bff,emissiveIntensity:1.55,roughness:.18,metalness:.30}),
    grip:new T.MeshStandardMaterial({color:0xf0edf5,map:twill,roughness:.76,metalness:.08}),
    gripUnder:new T.MeshStandardMaterial({color:0x2d1847,map:twill,roughness:.84,metalness:.14})
  };
  mats.cheek.envMapIntensity=1.42;
  mats.accent.envMapIntensity=1.28;
  mats.gold.envMapIntensity=1.72;
  mats.core.envMapIntensity=1.30;

  buildPrimeKunaiMesh(knifeCarrier,mats);
  bake(knifeCarrier);

  const trail=addKunaiTrail(root,spinPivot,new T.Vector3(0,0,-.108),new T.Vector3(0,0,-.268),KUNAI_FINISHES.prime.trailRails);

  // --- Right Sleeve + Visible Agile Left Shinobi Guard Hand (Signature Valorant Two-Handed Silhouette!) ---
  const arm=subdivide=>{
    const group=new T.Group();
    tube(group,cloth,[0,0,0],[0,1,0],.092,.047,12);
    for(const t of subdivide)tube(group,clothFold,[0,t-.021,0],[0,t+.022,0],.095-.045*t,.094-.045*t,12);
    tube(group,sleeveBand,[0,.78,0],[0,.855,0],.060,.056,12);
    tube(group,wrapDark,[0,.90,0],[0,1.015,0],.053,.049,12);
    bake(group);
    return group;
  };
  sleeve.add(arm([.28,.64]));

  // Left ninja guard hand: agile open fingers (index & middle extended forward, ring & pinky lightly curled)
  const supportSleeve=arm([.58]);
  supportSleeve.position.set(-.052,-.155,.235);
  supportSleeve.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.052,.155,-.235).normalize());
  supportSleeve.scale.y=supportSleeve.position.length();
  left.add(supportSleeve);
  pad(left,glove,0,0,-.016,.038,.032,.048);
  pad(left,knuckle,.004,.012,-.030,.032,.014,.026);
  // 4 staggered agile shinobi fingers
  const fingerSpec=[
    [-.028,.012,-.034,-.034,.022,-.086], // index: extended forward-up
    [-.009,.014,-.036,-.010,.025,-.094], // middle: extended forward-up
    [ .010,.011,-.033, .014,.005,-.074], // ring: lightly curled
    [ .027,.007,-.028, .031,-.004,-.062] // pinky: curled
  ];
  for(let i=0;i<4;i++){
    const [x0,y0,z0,x1,y1,z1]=fingerSpec[i];
    const r=.0105-i*.0008;
    tube(left,knuckle,[x0,y0,z0],[(x0+x1)*.5,(y0+y1)*.5+.004,(z0+z1)*.5],r,r*.88,8);
    tube(left,glove,[(x0+x1)*.5,(y0+y1)*.5+.004,(z0+z1)*.5],[x1,y1,z1],r*.86,r*.72,8);
    pad(left,glove,x1,y1,z1,r*.75,r*.75,r*.82);
  }
  // Thumb angled inward
  tube(left,knuckle,[.028,-.004,-.022],[.046,.004,-.054],.012,.010,8);
  pad(left,glove,.048,.004,-.058,.010,.010,.012);
  bake(left);

  function setFinish(id){
    const p=KUNAI_FINISHES[id]||KUNAI_FINISHES.prime;
    mats.cheek.color.setHex(p.cheek);
    mats.cheek.roughness=p.cheekRough;
    mats.cheek.metalness=p.cheekMetal;
    mats.accent.color.setHex(p.accent);
    mats.accent.roughness=p.accentRough;
    mats.accent.metalness=p.accentMetal;
    mats.gold.color.setHex(p.gold);
    mats.gold.roughness=p.goldRough;
    mats.gold.metalness=p.goldMetal;
    mats.core.color.setHex(p.core);
    mats.core.emissive.setHex(p.coreEmissive);
    mats.core.emissiveIntensity=p.coreIntensity;
    mats.grip.color.setHex(p.grip);
    mats.gripUnder.color.setHex(p.gripUnder);
    trail.setTrailRails(p.trailRails);
  }
  setFinish('prime');

  return {
    root,right,left,sleeve,thumb,fingers,spinPivot,knifeCarrier,
    isKunai:true,
    pivotOffset:new T.Vector3(0,.008,.042),
    setFinish,
    ready:Promise.resolve(),
    ...trail
  };
}
