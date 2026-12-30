import * as T from './three.module.js';
import {buildButterflyHands} from './butterfly-hands.js?v=1';
import {buildKarambit} from './karambit-model.js?v=29';

import {buildButterflyKnife,butterflyTip} from './butterfly-model.js?v=5';

export function buildArmory(parts) {
  const {box,tube,pad,profile,arm,bake,paint,graphite,alloy,edges,parker,rubber,amber,bone,cloth,clothFold,sleeveBand,steelGrain,twill}=parts;
  const olive=paint(0x64724e,.8,.13), wood=paint(0x94532f,.54,.13);
  const grain=paint(0xb37349,.67,.07), chrome=paint(0xc2c7c5,.32,.55);
  const opticInk=new T.MeshBasicMaterial({color:0xff6950,toneMapped:false});
  const guns={};
  function model(id, setup) {
    const body=new T.Group(), mag=new T.Group(), action=new T.Group(), hand=new T.Group();
    const root=new T.Group();
    root.name=id;root.add(body,mag,action,hand);
    const model={root,body,mag,action,hand,muzzle:-.5,sight:.11,hipX:.21,hipY:-.18,hipZ:-.53,kick:1};
    setup(model);
    if(!model.hinges)arm(body,[.16,-.31,.43],[.092,-.153,.16],[.045,-.126,.11],false);
    for(const g of [body,mag,action,hand])bake(g);
    return guns[id]=model;
  }
  function forearm(w,z) { arm(w.hand,[-.19,-.305,.17],[-.077,-.107,z+.060],[-.050,-.067,z],true); }
  function grip(w) {profile(w.body,rubber,.059,[[.14,-.05],[.065,-.048],[.07,-.098],[.105,-.195],[.156,-.181]]);}
  function belly(w,mat,z,width,depth,curve) {
    const upper=z+depth/2, front=z-depth/2;
    profile(w.mag,mat,width,[[upper,-.042],[front,-.043],[front-.008,-.165],[front-curve,-.25],[upper-curve,-.258],[upper-.003,-.152]]);
    for(let i=0;i<3;i++) {
      const stripe=box(w.mag,alloy,-width/2-.003,-.152,z-depth*.29+i*depth*.26,.004,.119,.004);
      stripe.rotation.x=curve*.7;
    }
  }
  function halo(w,z,y,r,mat=graphite) {
    const hoop=new T.Mesh(new T.TorusGeometry(r,.0045,5,20),mat);
    hoop.position.set(0,y,z);w.body.add(hoop);
    box(w.body,parker,0,y-r-.010,z,.029,.024,.028);
  }
  function dot(w,z) {
    // Reticle dot is rendered crisply by the HUD ADS overlay to avoid 3D double-dot overlap.
  }
  function muzzle(w,z,r=.021) {
    tube(w.body,graphite,[0,.010,z+.07],[0,.010,z],r,r*1.08);
    tube(w.body,parker,[0,.010,z],[0,.010,z-.003],r*.69,r*.69);
    w.muzzle=z-.009;
  }
  model('ak47',w=>{
    w.kick=1.12;w.sight=.098;w.hipX=.212;
    profile(w.body,wood,.079,[[.38,.022],[.165,.033],[.132,-.047],[.223,-.061],[.375,-.135]]);
    profile(w.body,rubber,.083,[[.38,.024],[.398,.016],[.395,-.138],[.375,-.135]]);
    profile(w.body,graphite,.085,[[.187,.039],[-.179,.036],[-.193,-.047],[-.13,-.067],[.158,-.064]]);
    tube(w.body,alloy,[0,.037,.15],[0,.037,-.162],.036,.035);
    profile(w.body,wood,.096,[[-.155,.017],[-.399,.013],[-.413,-.04],[-.352,-.065],[-.16,-.055]]);
    for(let i=0;i<4;i++)box(w.body,grain,-.05,-.019-i*.006,-.291,.002,.002,.15-i*.019);
    tube(w.body,alloy,[0,.014,-.38],[0,.01,-.64],.021,.015);
    tube(w.body,graphite,[0,.041,-.16],[0,.04,-.418],.021,.015);
    halo(w,.02,w.sight,.035);halo(w,-.558,.07,.022);
    dot(w,.025);grip(w);belly(w,graphite,-.085,.064,.086,.078);
    box(w.action,alloy,-.05,.012,-.055,.029,.014,.054);
    muzzle(w,-.66);forearm(w,-.305);
  });
  model('mp5',w=>{
    w.kick=.62;w.hipZ=-.477;w.hipX=.191;w.sight=.103;
    for(const side of [-1,1])tube(w.body,edges,[side*.034,-.01,.12],[side*.034,-.01,.32],.008,.008);
    profile(w.body,rubber,.069,[[.325,.023],[.354,.011],[.357,-.125],[.321,-.12],[.309,-.083]]);
    tube(w.body,graphite,[0,.017,.155],[0,.017,-.285],.043,.034);
    profile(w.body,parker,.084,[[.14,-.002],[-.19,-.001],[-.18,-.061],[.141,-.065]]);
    profile(w.body,graphite,.084,[[-.142,.006],[-.318,.011],[-.344,-.045],[-.169,-.064]]);
    for(let i=0;i<7;i++)box(w.body,rubber,-.044,-.028,-.172-i*.022,.003,.039,.012);
    halo(w,.09,w.sight,.031);halo(w,-.328,.073,.030);dot(w,.10);
    grip(w);belly(w,alloy,-.11,.046,.050,.029);
    muzzle(w,-.402,.022);forearm(w,-.225);
  });
  model('awm',w=>{
    w.kick=1.6;w.hipX=.196;w.hipZ=-.61;w.sight=.148;
    profile(w.body,olive,.096,[[.414,.009],[.202,.035],[.11,.016],[-.46,.032],[-.531,-.022],[-.502,-.052],[-.148,-.073],[.015,-.071],[.057,-.112],[.141,-.103],[.194,-.055],[.374,-.105]]);
    profile(w.body,rubber,.104,[[.394,.019],[.425,.012],[.426,-.107],[.39,-.113]]);
    box(w.body,graphite,0,.036,.282,.096,.033,.176);grip(w);
    tube(w.body,alloy,[0,.044,.166],[0,.044,-.31],.029,.032);
    tube(w.body,parker,[0,.011,-.39],[0,.011,-.805],.029,.017);muzzle(w,-.855,.028);
    // Hollow optical housing leaves the magnified game view clear.
    for(const [z,r] of [[.175,.046],[.155,.045],[.038,.027],[-.074,.028],[-.19,.059],[-.206,.061]])halo(w,z,w.sight,r);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const path=[[.168,.046],[.038,.027],[-.074,.028],[-.196,.059]];
      for(let k=1;k<path.length;k++) {
        const [z1,r1]=path[k-1],[z2,r2]=path[k];
        tube(w.body,graphite,[Math.cos(a)*r1,w.sight+Math.sin(a)*r1,z1],[Math.cos(a)*r2,w.sight+Math.sin(a)*r2,z2],r1*.25,r2*.25,6);
      }
    }
    for(const z of [.04,-.10])box(w.body,alloy,0,.091,z,.036,.063,.027);
    tube(w.action,edges,[.019,.036,.095],[.081,-.013,.115],.009,.009);
    pad(w.action,graphite,.083,-.014,.117,.019,.019,.019);
    box(w.mag,graphite,0,-.093,-.083,.064,.094,.115);
    forearm(w,-.324);
  });
  model('deagle',w=>{
    w.kick=1.48;w.hipX=.134;w.hipY=-.145;w.hipZ=-.409;w.sight=.087;
    profile(w.body,alloy,.065,[[.162,.007],[-.227,.007],[-.215,-.024],[-.053,-.058],[.021,-.059],[.066,-.177],[.142,-.166],[.106,-.056],[.149,-.046]]);
    profile(w.action,chrome,.069,[[.148,.050],[.096,.069],[-.212,.063],[-.267,.036],[-.26,.005],[.128,.005]]);
    for(let i=0;i<7;i++)box(w.action,graphite,-.036,.029,.123-i*.009,.003,.032,.0035);
    tube(w.action,parker,[0,.028,-.253],[0,.028,-.268],.019,.018);
    profile(w.body,rubber,.075,[[.10,-.054],[.044,-.06],[.076,-.173],[.145,-.162]]);
    box(w.mag,graphite,0,-.18,.103,.08,.024,.08);
    for(const x of [-.016,.016])box(w.action,parker,x,.075,.12,.013,.018,.03);
    box(w.action,amber,0,.079,-.206,.008,.014,.014);dot(w,.122);
    arm(w.hand,[-.145,-.30,.32],[-.057,-.151,.10],[-.029,-.109,.077],true);
    w.muzzle=-.276;
  });
  model('butterfly',w=>{
    w.hipX=.172;w.hipY=-.106;w.hipZ=-.498;
    w.root.scale.setScalar(.82);
    w.hinges=true;
    w.isArticulatedButterfly=true;

    const D=.0130; // Half-span between Safe Pivot and Bite Pivot (26mm center-to-center)
    const tiDark=paint(0x1f262c,.38,.64,steelGrain);
    const tiChamfer=paint(0xcbd6de,.16,.89);
    const cuffMatte=paint(0x1d2224,.88,.04);
    const dialGlass=paint(0x132028,.18,.65);
    for(const m of [tiDark,tiChamfer,dialGlass])m.envMapIntensity=1.38;

    // --- 1. RIGHT ARTICULATED ARM, WRIST, PALM & 5-FINGER RIG ---
    const rightRig=new T.Group();
    const rightBasePos=[.008,-.014,-.010];
    const rightBaseRot=[.22,.37,-.22];
    rightRig.position.set(...rightBasePos);
    rightRig.rotation.set(...rightBaseRot);
    w.body.add(rightRig);

    const wristGroup=new T.Group();
    rightRig.add(wristGroup);

    // Seamless wrist gaiter + tapered tactical forearm + flush dorsal chronometer (zero cuff gap or blocky UV!)
    const forearmGroup=new T.Group();
    wristGroup.add(forearmGroup);
    const wristBridge=[.026,-.019,.109], wristPt=[.030,-.029,.148], elbowPt=[.165,-.230,.465];
    const armLerp=t=>[
      wristPt[0]+(elbowPt[0]-wristPt[0])*t,
      wristPt[1]+(elbowPt[1]-wristPt[1])*t,
      wristPt[2]+(elbowPt[2]-wristPt[2])*t
    ];
    tube(forearmGroup,cuffMatte,wristBridge,wristPt,.030,.037,16);
    pad(forearmGroup,cuffMatte,...wristPt,.037,.037,.037);
    tube(forearmGroup,cuffMatte,wristPt,armLerp(.14),.037,.054,16);
    tube(forearmGroup,sleeveBand,armLerp(.14),armLerp(.22),.0565,.0595,14);
    tube(forearmGroup,cloth,elbowPt,armLerp(.13),.098,.0555,12);
    for(const t of [.28,.52,.74]){
      tube(forearmGroup,clothFold,armLerp(t-.03),armLerp(t+.02),.099-.042*t,.097-.042*t,12);
    }
    // Proud dark-titanium watch band (+3.5mm radial clearance over cuffMatte -> zero z-fighting!)
    const bandA=[.028,-.023,.126], bandB=[.029,-.027,.141];
    tube(forearmGroup,tiDark,bandA,bandB,.035,.037,14);
    const watchCase=tube(forearmGroup,tiChamfer,[.055,-.012,.133],[.062,-.010,.133],.0115,.0108,12);
    watchCase.rotation.y=.18;
    const watchDial=tube(forearmGroup,dialGlass,[.060,-.011,.133],[.064,-.009,.133],.0088,.0088,12);
    watchDial.rotation.y=.18;
    bake(forearmGroup);

    // --- 2. INDEPENDENT TACTICAL LEFT GUARD ARM ---
    const leftRig=new T.Group();
    leftRig.position.set(-.180,-.315,-.068);
    leftRig.rotation.set(.18,-.22,.24);
    w.hand.add(leftRig);
    const leftMesh=new T.Group();
    tube(leftMesh,cloth,[-.115,-.195,.34],[-.020,-.034,.062],.096,.054,11);
    tube(leftMesh,sleeveBand,[-.026,-.044,.078],[-.016,-.027,.048],.056,.053,11);
    tube(leftMesh,cuffMatte,[-.016,-.027,.048],[.002,.002,-.004],.052,.031,14);
    const poseFingers=buildButterflyHands(parts,wristGroup,leftMesh);
    bake(leftMesh);
    leftRig.add(leftMesh);

    // --- 3. TRUE 2-JOINT SERIAL BALISONG HIERARCHY ---
    const spinMount=new T.Group();
    spinMount.position.set(0,0,0);
    wristGroup.add(spinMount);

    const spinPivot=new T.Group();
    spinMount.add(spinPivot);

    const knifeCarrier=new T.Group();
    knifeCarrier.scale.setScalar(.93);
    spinPivot.add(knifeCarrier);

    // Base Link: Safe Handle (origin at P_safe = (0, 0, 0))
    const safeHandle=new T.Group();
    knifeCarrier.add(safeHandle);

    // Joint 1: Safe Pivot -> Blade Group (rotates around X in [0, +pi])
    const safeJoint=new T.Group();
    safeHandle.add(safeJoint);

    // Joint 2: Bite Pivot attached to Blade Tang at (0, -2*D, 0) (rotates around X in [0, +pi])
    const biteJoint=new T.Group();
    biteJoint.position.set(0,-2*D,0);
    safeJoint.add(biteJoint);

    const biteHandle=new T.Group();
    biteJoint.add(biteHandle);

    const {latchPivot,setFinish}=buildButterflyKnife(parts,safeHandle,safeJoint,biteHandle);
    let currentFinish;
    w.setFinish=id=>{
      if(currentFinish===id)return;
      currentFinish=id;
      setFinish(id);
      w.resetTrail?.();
    };
    w.setFinish('steel');

    const TRAIL_STEPS=48,TRAIL_RAILS=5;
    const trailPos=new Float32Array(TRAIL_STEPS*TRAIL_RAILS*3);
    const trailCol=new Float32Array(TRAIL_STEPS*TRAIL_RAILS*4);
    const trailStr=new Float32Array(TRAIL_STEPS);
    const trailIdx=[];
    for(let i=0;i<TRAIL_STEPS-1;i++){
      for(let j=0;j<TRAIL_RAILS-1;j++){
        const a=i*TRAIL_RAILS+j,b=a+TRAIL_RAILS;
        trailIdx.push(a,a+1,b, a+1,b+1,b);
      }
    }
    const trailGeo=new T.BufferGeometry();
    trailGeo.setAttribute('position',new T.BufferAttribute(trailPos,3).setUsage(T.DynamicDrawUsage));
    trailGeo.setAttribute('color',new T.BufferAttribute(trailCol,4).setUsage(T.DynamicDrawUsage));
    trailGeo.setIndex(trailIdx);
    const trailMat=new T.MeshBasicMaterial({
      vertexColors:true,
      transparent:true,
      opacity:.76,
      depthWrite:false,
      side:T.DoubleSide,
      blending:T.AdditiveBlending,
      toneMapped:false
    });
    const trailRibbon=new T.Mesh(trailGeo,trailMat);
    trailRibbon.frustumCulled=false;
    trailRibbon.visible=false;
    w.root.add(trailRibbon);

    const steelRails=[[.62,.78,.94,.03],[.74,.87,.98,.17],[.84,.93,1.0,.30],[.95,.98,1.0,.64],[1.0,1.0,1.0,.14]];
    const tideRails=[[.34,.14,.78,.03],[.54,.24,.94,.20],[.72,.44,1.0,.36],[.90,.74,1.0,.70],[.98,.92,1.0,.18]];
    const greenRails=[[.03,.38,.19,.03],[.04,.62,.30,.16],[.13,.87,.48,.31],[.43,1,.73,.61],[.87,1,.96,.14]];
    const marbleRails=[[.88,.08,.04,.06],[1,.52,.05,.19],[.98,.77,.16,.33],[.25,.38,1,.57],[.94,.14,.38,.19]];
    const pBase=new T.Vector3(),pTip=new T.Vector3(),lastBase=new T.Vector3(),lastTip=new T.Vector3();
    const sBase=new T.Vector3(),sTip=new T.Vector3(),railP=new T.Vector3(),invRoot=new T.Matrix4();
    let trailUsed=0,lastTrailStr=0;
    function pushTrail(bVec,tVec,str){
      trailUsed=Math.min(trailUsed+1,TRAIL_STEPS);
      trailPos.copyWithin(TRAIL_RAILS*3,0,(trailUsed-1)*TRAIL_RAILS*3);
      trailStr.copyWithin(1,0,trailUsed-1);
      for(let j=0;j<TRAIL_RAILS;j++)railP.copy(bVec).lerp(tVec,j/(TRAIL_RAILS-1)).toArray(trailPos,j*3);
      trailStr[0]=str;
    }
    w.resetTrail=()=>{trailUsed=0;lastTrailStr=0;trailRibbon.visible=false;};
    w.updateTrail=(intensity)=>{
      if(intensity<.03&&trailUsed===0){
        trailRibbon.visible=false;
        return;
      }
      w.root.updateMatrixWorld(true);
      invRoot.copy(w.root.matrixWorld).invert();
      pBase.set(0,-.010,-.054).applyMatrix4(safeJoint.matrixWorld).applyMatrix4(invRoot);
      pTip.set(...butterflyTip).applyMatrix4(safeJoint.matrixWorld).applyMatrix4(invRoot);
      if(trailUsed===0){
        pushTrail(pBase,pTip,intensity);
      }else{
        const dist=pTip.distanceTo(lastTip);
        const steps=Math.min(8,Math.max(1,Math.ceil(dist/.012)));
        for(let s=1;s<=steps;s++){
          const f=s/steps;
          sBase.copy(lastBase).lerp(pBase,f);
          sTip.copy(lastTip).lerp(pTip,f);
          pushTrail(sBase,sTip,T.MathUtils.lerp(lastTrailStr,intensity,f));
        }
      }
      lastBase.copy(pBase);lastTip.copy(pTip);lastTrailStr=intensity;
      const palette=currentFinish==='freehand'?tideRails:currentFinish==='emerald'?greenRails:currentFinish==='marble'?marbleRails:steelRails;
      let any=false;
      for(let i=0;i<trailUsed;i++){
        const fade=Math.pow(1-i/Math.max(1,trailUsed-1),1.7)*trailStr[i];
        const c=i*TRAIL_RAILS*4;
        for(let j=0;j<TRAIL_RAILS;j++){
          const k=c+j*4,r=palette[j];
          trailCol[k]=r[0];trailCol[k+1]=r[1];trailCol[k+2]=r[2];trailCol[k+3]=fade*r[3];
        }
        any||=fade>.02;
      }
      if(!any&&intensity<.03){w.resetTrail();return;}
      trailGeo.setDrawRange(0,Math.max(0,trailUsed-1)*(TRAIL_RAILS-1)*6);
      trailGeo.attributes.position.needsUpdate=true;
      trailGeo.attributes.color.needsUpdate=true;
      trailRibbon.visible=trailUsed>1;
    };

    w.rigParts={
      rightRig,rightBasePos,rightBaseRot,
      leftRig,
      poseFingers,
      spinPivot,knifeCarrier,
      safeJoint,biteJoint,latchPivot
    };
  });
  model('karambit',w=>buildKarambit(w,parts));
  model('he',w=>{
    w.hipX=.133;w.hipZ=-.38;w.hipY=-.136;
    pad(w.action,olive,0,-.039,.065,.068,.086,.066);
    for(const y of [-.081,-.046,-.006]) {
      const r=.067*Math.sqrt(1-((y+.039)/.088)**2);
      tube(w.action,parker,[0,y-.001,.065],[0,y+.002,.065],r,r,20);
    }
    tube(w.action,amber,[0,.011,.065],[0,.018,.065],.052,.047,20);
    tube(w.action,graphite,[0,.035,.06],[0,.069,.06],.034,.025);
    box(w.action,alloy,0,.070,.067,.034,.014,.086);
    const lever=box(w.action,edges,.006,.006,.127,.028,.121,.012);lever.rotation.x=-.30;
    const ring=new T.Mesh(new T.TorusGeometry(.029,.0037,6,21),edges);
    ring.position.set(-.044,.043,.061);ring.rotation.y=.68;w.action.add(ring);
  });
  return guns;
}
