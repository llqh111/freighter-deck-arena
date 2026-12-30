import * as T from './three.module.js';
import {emeraldMaterial} from './karambit-finish.js?v=5';

const defaultUrl=new URL('./assets/karambit/karambit_default.glb',import.meta.url).href;
const fadeUrl=new URL('./assets/karambit/low_poly_karambit_bicagi.glb',import.meta.url).href;
const skin3Url=new URL('./assets/karambit/karambit_skin3.glb',import.meta.url).href;
const skin4Url=new URL('./assets/karambit/karambit_skin4.glb',import.meta.url).href;
// Source Fade GLB lies in XY with ring hole along Z.
// RotateX(PI) + RotateZ(+0.92) places ring cleanly on the LEFT (0,0,0), handle horizontally LEFT->RIGHT (+X),
// concave finger grooves facing UP (+Y), and curved Doppler blade sweeping RIGHT & UPWARD — exact CS2 Karambit silhouette!
const ringCenter=new T.Vector3(-.271,-.708,.002);
// Compact Valorant Reaver Karambit scale (0.070 -> ~14.7cm radius) matching reference video hand-to-blade proportions
const mountTransform=new T.Matrix4().makeRotationZ(.92)
  .multiply(new T.Matrix4().makeRotationX(Math.PI))
  .multiply(new T.Matrix4().makeScale(.070,.070,.070))
  .multiply(new T.Matrix4().makeTranslation(-ringCenter.x,-ringCenter.y,-ringCenter.z));

function makeRotZMount(rotZDeg,rCenter,scale){
  const baseRot=new T.Matrix4().makeRotationZ(T.MathUtils.degToRad(rotZDeg));
  return new T.Matrix4().makeScale(scale,scale,scale)
    .multiply(new T.Matrix4().makeTranslation(-rCenter[0],-rCenter[1],-rCenter[2]))
    .multiply(baseRot);
}
const defaultMount=makeRotZMount(160,[-8.5028,-.5243,-2],.00753);
const skin3Mount=makeRotZMount(-84,[-8.2238,3.1341,0],.00851);
const skin4Mount=makeRotZMount(171,[-1.9988,-1.0356,-.0379],.03599);

async function loadGlbGroup(url,transform,name,matStyle='pbr'){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Karambit asset could not be loaded: '+name);
  const buffer=await response.arrayBuffer(),header=new DataView(buffer);
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw new Error('Invalid Karambit GLB: '+name);
  const jsonLength=header.getUint32(12,true),bin=28+jsonLength;
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));

  function accessor(index,components){
    const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView];
    const Typed=a.componentType===5123?Uint16Array:a.componentType===5125?Uint32Array:Float32Array;
    return new T.BufferAttribute(new Typed(buffer,bin+(view.byteOffset??0)+(a.byteOffset??0),a.count*components),components);
  }
  const textures=[];
  const loader=new T.TextureLoader();
  for(const img of gltf.images||[]){
    const view=gltf.bufferViews[img.bufferView];
    const bytes=new Uint8Array(buffer,bin+(view.byteOffset??0),view.byteLength);
    const blobUrl=URL.createObjectURL(new Blob([bytes],{type:img.mimeType}));
    try{
      const tex=await loader.loadAsync(blobUrl);
      tex.flipY=false;tex.anisotropy=4;
      textures.push(tex);
    }finally{URL.revokeObjectURL(blobUrl);}
  }
  const texAt=(ref,srgb=false)=>{
    if(ref===undefined)return null;
    const tDef=gltf.textures?.[ref.index];
    const tex=textures[tDef?.source];
    if(tex&&srgb)tex.colorSpace=T.SRGBColorSpace;
    return tex||null;
  };
  const materials=(gltf.materials||[{}]).map(m=>{
    const pbr=m.pbrMetallicRoughness||{};
    const specGloss=m.extensions?.KHR_materials_pbrSpecularGlossiness;
    const map=texAt(pbr.baseColorTexture??specGloss?.diffuseTexture,true)||(matStyle==='fade'?textures[0]&&((textures[0].colorSpace=T.SRGBColorSpace),textures[0]):null);
    const mrMap=texAt(pbr.metallicRoughnessTexture,false);
    const normalMap=texAt(m.normalTexture,false);
    const emissiveMap=texAt(m.emissiveTexture,true);
    const mat=new T.MeshStandardMaterial({
      map,
      roughnessMap:mrMap,
      metalnessMap:mrMap,
      normalMap,
      emissiveMap,
      emissive:emissiveMap||m.emissiveFactor?new T.Color().fromArray(m.emissiveFactor||[1,1,1]):new T.Color(0x000000),
      emissiveIntensity:emissiveMap?Math.min(1.35,m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1.15):0,
      roughness:matStyle==='fade'?.24:(mrMap ? 1.0 : (pbr.roughnessFactor??.32)),
      metalness:matStyle==='fade'?.56:(mrMap ? 1.0 : (pbr.metallicFactor??.45)),
      side:T.DoubleSide
    });
    mat.envMapIntensity=1.38;
    return mat;
  });

  const nodes=gltf.nodes||[],parents=new Array(nodes.length).fill(-1);
  nodes.forEach((n,i)=>(n.children||[]).forEach(c=>{parents[c]=i;}));
  const localMat=i=>{
    const n=nodes[i],m=new T.Matrix4();
    if(n.matrix)return m.fromArray(n.matrix);
    return m.compose(new T.Vector3(...(n.translation||[0,0,0])),new T.Quaternion(...(n.rotation||[0,0,0,1])),new T.Vector3(...(n.scale||[1,1,1])));
  };
  const worldMat=i=>parents[i]>=0?worldMat(parents[i]).multiply(localMat(i)):localMat(i);

  const group=new T.Group();
  group.name=name;
  nodes.forEach((n,i)=>{
    if(n.mesh===undefined)return;
    const mat4=matStyle==='fade'?transform.clone():transform.clone().multiply(worldMat(i));
    for(const prim of gltf.meshes[n.mesh].primitives){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',accessor(prim.attributes.POSITION,3));
      if(prim.attributes.NORMAL!==undefined)geometry.setAttribute('normal',accessor(prim.attributes.NORMAL,3));
      if(prim.attributes.TEXCOORD_0!==undefined)geometry.setAttribute('uv',accessor(prim.attributes.TEXCOORD_0,2));
      if(prim.indices!==undefined)geometry.setIndex(accessor(prim.indices,1));
      geometry.applyMatrix4(mat4);
      if(prim.attributes.NORMAL===undefined)geometry.computeVertexNormals();
      group.add(new T.Mesh(geometry,materials[prim.material??0]||materials[0]));
    }
  });
  return group;
}

const variantDefs={
  default:{url:defaultUrl,mt:defaultMount,label:'Karambit Default',style:'pbr'},
  fade:{url:fadeUrl,mt:mountTransform,label:'Karambit Fade',style:'fade'},
  emerald:{url:fadeUrl,mt:mountTransform,label:'Karambit Gamma',style:'fade'},
  skin3:{url:skin3Url,mt:skin3Mount,label:'Karambit Skin 3',style:'pbr'},
  skin4:{url:skin4Url,mt:skin4Mount,label:'Karambit Skin 4',style:'pbr'}
};

async function loadKnife(){
  const container=new T.Group();
  container.name='KarambitFinishes';
  const defaultModel=await loadGlbGroup(defaultUrl,defaultMount,'Karambit Default','pbr');
  container.add(defaultModel);
  const models={default:defaultModel};
  const loading={};
  let activeKey='default';
  function showOnly(key){
    for(const [k,m] of Object.entries(models))m.visible=k===key;
  }
  function loadVariant(key){
    if(models[key]){showOnly(key);return;}
    const def=variantDefs[key];
    if(!def)return;
    if(!loading[key]){
      loading[key]=loadGlbGroup(def.url,def.mt,def.label,def.style).then(grp=>{
        if(key==='emerald'){
          for(const blade of grp.children){
            const original=blade.material;
            blade.material=emeraldMaterial(original);
            original.dispose();
          }
        }
        models[key]=grp;
        container.add(grp);
        showOnly(activeKey);
      }).catch(err=>{console.warn(err);delete loading[key];});
    }
  }
  return {mesh:container,setFinish(id){
    const key=Object.hasOwn(variantDefs,id)?id:'default';
    activeKey=key;
    loadVariant(key);
    return loading[key];
  }};
}

function addBladeTrail(weapon,ring){
  // Luminous multi-rail Valorant Reaver energy arc (zero-GC preallocated, AdditiveBlending + angular sub-stepping).
  // Soft deep-indigo outer aura -> vivid electric-violet mid core -> crisp bright lavender-blue razor edge.
  const trailPalettes={
    default:[
      [.10,.05,.72],[.14,.10,.92],[.24,.20,1.0],[.38,.28,1.0],[.52,.46,1.0],[.74,.78,1.0],[.90,.92,1.0]
    ],
    emerald:[
      [.01,.16,.10],[.01,.33,.15],[.03,.53,.19],[.09,.68,.28],[.18,.86,.40],[.49,.98,.70],[.80,1.0,.89]
    ]
  };
  let activeTrail=trailPalettes.default;
  const rails=[
    {width:0.00, lifetime:.195, alpha:0.00},
    {width:0.20, lifetime:.182, alpha:0.26},
    {width:0.44, lifetime:.168, alpha:0.52},
    {width:0.66, lifetime:.156, alpha:0.32},
    {width:0.84, lifetime:.148, alpha:0.86},
    {width:0.95, lifetime:.142, alpha:0.98},
    {width:1.00, lifetime:.138, alpha:0.16}
  ];
  weapon.setTrailFinish=id=>{activeTrail=id==='emerald'||id==='sapphire'?trailPalettes.emerald:trailPalettes.default;};
  const count=136,railCount=rails.length;
  const positions=new Float32Array(count*railCount*3),colors=new Float32Array(count*railCount*4);
  const edges=new Float32Array(count*6),ages=new Float32Array(count),strengths=new Float32Array(count);
  const inspectSamples=new Uint8Array(count),indices=[];
  for(let i=0;i<count-1;i++)for(let j=0;j<railCount-1;j++){
    const a=i*railCount+j,b=a+railCount;
    indices.push(a,a+1,b,a+1,b+1,b);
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
  weapon.root.add(ribbon);

  const edge=new T.Vector3(.92,.74,-.0054).applyMatrix4(mountTransform);
  const tip=new T.Vector3(1.29665,.69502,-.0054).applyMatrix4(mountTransform);
  const lastTip=new T.Vector3(),nextTip=new T.Vector3(),nextEdge=new T.Vector3();
  const lastSpin=new T.Quaternion(),spin=new T.Quaternion();
  const lastParentQuat=new T.Quaternion(),parentQuat=new T.Quaternion();
  const lastParentPos=new T.Vector3(),parentPos=new T.Vector3(),lastOffset=new T.Vector3();
  const stepQuat=new T.Quaternion(),stepPos=new T.Vector3(),unitScale=new T.Vector3(1,1,1);
  const parentScale=new T.Vector3();
  const stepParent=new T.Matrix4(),stepWorld=new T.Matrix4(),stepLocal=new T.Matrix4();
  let countUsed=0,lastStrength=0;

  function pushSample(matrix,age,strength,inspecting){
    countUsed=Math.min(countUsed+1,count);
    edges.copyWithin(6,0,(countUsed-1)*6);
    ages.copyWithin(1,0,countUsed-1);
    strengths.copyWithin(1,0,countUsed-1);
    inspectSamples.copyWithin(1,0,countUsed-1);
    nextEdge.copy(edge).applyMatrix4(matrix).toArray(edges,0);
    nextTip.copy(tip).applyMatrix4(matrix).toArray(edges,3);
    ages[0]=age;
    strengths[0]=strength;
    inspectSamples[0]=inspecting?1:0;
  }
  weapon.resetTrail=()=>{countUsed=0;lastStrength=0;ribbon.visible=false;};
  weapon.updateTrail=(dt,inspectWeight)=>{
    if(dt<=0)return;
    ring.updateWorldMatrix(true,false);
    ring.parent.matrixWorld.decompose(parentPos,parentQuat,parentScale);
    spin.copy(ring.quaternion);
    nextTip.copy(tip).applyMatrix4(ring.matrixWorld);
    const speed=countUsed?nextTip.distanceTo(lastTip)/dt:0;
    const inspecting=inspectWeight!==null&&inspectWeight!==undefined;
    let strength=T.MathUtils.clamp((speed-.55)/2.1,0,1);
    if(inspecting)strength=Math.max(strength*inspectWeight,inspectWeight*.88);
    for(let i=0;i<countUsed;i++)ages[i]+=dt;
    while(countUsed>1&&ages[countUsed-1]>.198)countUsed--;

    if(countUsed){
      const twist=lastSpin.angleTo(spin)+lastParentQuat.angleTo(parentQuat);
      const steps=Math.min(20,Math.max(1,Math.ceil(twist/.075)));
      for(let s=1;s<=steps;s++){
        const f=s/steps;
        stepParent.compose(stepPos.copy(lastParentPos).lerp(parentPos,f),
          stepQuat.copy(lastParentQuat).slerp(parentQuat,f),parentScale);
        stepLocal.compose(stepPos.copy(lastOffset).lerp(ring.position,f),
          stepQuat.copy(lastSpin).slerp(spin,f),unitScale);
        stepWorld.multiplyMatrices(stepParent,stepLocal);
        pushSample(stepWorld,dt*(1-f),T.MathUtils.lerp(lastStrength,strength,f),inspecting);
      }
    }else{
      pushSample(ring.matrixWorld,0,strength,inspecting);
    }

    lastTip.copy(tip).applyMatrix4(ring.matrixWorld);
    lastParentPos.copy(parentPos);
    lastParentQuat.copy(parentQuat);
    lastOffset.copy(ring.position);
    lastSpin.copy(spin);
    lastStrength=strength;

    let visible=false;
    for(let i=0;i<countUsed;i++){
      const old=i*6,inspect=inspectSamples[i];
      for(let j=0;j<railCount;j++){
        const rail=rails[j],vertex=i*railCount+j,p=vertex*3,c=vertex*4;
        const time=Math.max(0,1-ages[i]/(inspect?rail.lifetime:.115));
        const fade=time*time*strengths[i];
        const width=inspect?1-(1-rail.width)*(.58+.42*time):rail.width;
        for(let k=0;k<3;k++)positions[p+k]=T.MathUtils.lerp(edges[old+k],edges[old+3+k],width);
        const col=activeTrail[j];
        colors[c]=inspect?col[0]:activeTrail[4][0];
        colors[c+1]=inspect?col[1]:activeTrail[4][1];
        colors[c+2]=inspect?col[2]:activeTrail[4][2];
        colors[c+3]=fade*(inspect?rail.alpha:.48*rail.width);
        visible||=colors[c+3]>.010;
      }
    }
    ribbon.visible=visible&&countUsed>1;
    if(!ribbon.visible)return;
    ribbon.matrix.copy(weapon.root.matrixWorld).invert();
    ribbon.matrixWorldNeedsUpdate=true;
    geometry.setDrawRange(0,(countUsed-1)*(railCount-1)*6);
    position.needsUpdate=true;color.needsUpdate=true;
  };
}

export function buildKarambit(weapon,parts){
  const {tube,pad,bake,paint,glove,knuckle,cloth,clothFold,sleeveBand}=parts;
  // Lower-right Valorant Reaver Karambit framing (compact, never obstructing center/top HUD)
  weapon.hipX=.098;weapon.hipY=-.142;weapon.hipZ=-.585;
  weapon.hinges=true;

  const cuffMatte=paint(0x1d2224,.88,.04);
  const armorPlate=paint(0x2d3230,.58,.18);
  const mount=new T.Group(),spinPivot=new T.Group(),thumb=new T.Group(),forearm=new T.Group();
  mount.name='KarambitMount';
  spinPivot.name='SpinPivot';
  const hand=weapon.hand,fingers=[],fingerTips=[];
  weapon.body.add(mount,forearm);
  mount.add(spinPivot);
  hand.add(thumb);

  // --- Proportioned Gloved Right Hand (matched to 0.070 karambit ring & grip) ---
  pad(hand,glove,.046,-.012,.028,.037,.027,.019);
  pad(hand,knuckle,.040,.010,.026,.033,.012,.014);
  pad(hand,armorPlate,.043,.007,.035,.027,.009,.006);
  for(let i=0;i<4;i++){
    pad(hand,knuckle,.017+i*.0165,.015-i*.003,.027,.0105,.0095,.011);
  }
  // Index finger curling from top-left knuckle cleanly THROUGH the 0.070 tail ring at (0,0,0)!
  tube(hand,glove,[.016,.014,.025],[.003,.003,.011],.0086,.0074,10);
  pad(hand,knuckle,.003,.003,.011,.0076,.0074,.0076);
  tube(hand,glove,[.003,.003,.011],[-.001,-.001,-.012],.0070,.0062,12);
  pad(hand,knuckle,-.001,-.001,-.012,.0064,.0064,.0064);

  const palmGrip=paint(0x414943,.87,.06);
  pad(hand,palmGrip,.049,-.012,.010,.022,.012,.004);
  pad(hand,glove,.029,-.020,.010,.011,.009,.005);
  // The forearm keeps its line when the palm rolls. Both parts meet at the cuff.
  const wPt=[.090,-.044,.040], ePt=[.281,-.211,.252];
  const wristJoint=new T.Vector3(...wPt);
  const aLerp=t=>[wPt[0]+(ePt[0]-wPt[0])*t,wPt[1]+(ePt[1]-wPt[1])*t,wPt[2]+(ePt[2]-wPt[2])*t];
  tube(hand,glove,[.060,-.019,.029],wPt,.024,.025,14);
  pad(forearm,cuffMatte,wPt[0],wPt[1],wPt[2],.026,.027,.026);
  tube(forearm,cuffMatte,wPt,aLerp(.14),.026,.032,14);
  tube(forearm,sleeveBand,aLerp(.14),aLerp(.23),.033,.035,14);
  tube(forearm,cloth,ePt,aLerp(.13),.053,.032,14);
  tube(forearm,clothFold,aLerp(.45),aLerp(.58),.042,.045,14);
  bake(forearm);

  // 3 articulated fingers (Middle, Ring, Pinky) proportioned to the 0.070 handle
  for(let i=0;i<3;i++){
    const finger=new T.Group(),tipJoint=new T.Group();
    const s=1-i*.09;
    finger.position.set(.031+i*.0165,.015-i*.003,.023);
    tipJoint.position.set(0,.006,-.020*s);
    tube(finger,glove,[0,0,0],tipJoint.position.toArray(),.0082*s,.0073*s,10);
    pad(finger,knuckle,0,.006,-.020*s,.0073*s,.0072*s,.0073*s);
    tube(tipJoint,glove,[0,0,0],[0,-.019*s,-.003*s],.0071*s,.0055*s,10);
    pad(tipJoint,knuckle,0,-.019*s,-.003*s,.0057*s,.0057*s,.0062*s);
    bake(finger);bake(tipJoint);
    finger.add(tipJoint);hand.add(finger);
    fingers.push(finger);fingerTips.push(tipJoint);
  }
  // Articulated thumb on lower-left palm
  thumb.position.set(.036,-.028,.024);
  tube(thumb,glove,[0,0,0],[-.021,.008,-.013],.010,.0086,10);
  pad(thumb,knuckle,-.011,.004,-.006,.0096,.0090,.0096);
  pad(thumb,knuckle,-.021,.008,-.013,.0086,.0084,.0088);
  bake(thumb);

  // --- INDEPENDENT TACTICAL LEFT GUARD ARM (matches Butterfly Knife craft; tucked in idle, rises during inspect/combat!) ---
  const leftRig=new T.Group();
  leftRig.name='KarambitLeftGuard';
  leftRig.visible=false;
  leftRig.position.set(-.34,-.30,-.04);
  leftRig.rotation.set(.16,-.24,.22);
  weapon.root.add(leftRig);
  const leftMesh=new T.Group();
  tube(leftMesh,cloth,[-.115,-.195,.34],[-.020,-.034,.062],.092,.052,11);
  tube(leftMesh,sleeveBand,[-.026,-.044,.078],[-.016,-.027,.048],.0545,.0515,11);
  tube(leftMesh,cuffMatte,[-.016,-.027,.048],[.002,.002,-.004],.050,.044,11);
  pad(leftMesh,glove,.012,.012,-.038,.019,.027,.042);
  pad(leftMesh,knuckle,.002,.020,-.036,.012,.023,.038);
  tube(leftMesh,glove,[.016,.028,-.024],[.032,.044,-.054],.0108,.0088,9);
  for(let i=0;i<4;i++){
    const zz=-.066+i*.018, s=1-i*.07;
    tube(leftMesh,glove,[.012,.018-i*.004,zz],[.034*s,.024-i*.005,zz-.022*s],.0096*s,.0078*s,8);
  }
  bake(leftMesh);
  leftRig.add(leftMesh);

  // --- Debug Gizmos anchored at SpinPivot (tail-ring center 0,0,0) ---
  const debugGizmo=new T.Group();
  debugGizmo.name='KarambitDebugGizmo';
  debugGizmo.visible=false;
  const gizmoMat=(color,opacity=1)=>new T.MeshBasicMaterial({
    color,transparent:opacity<1,opacity,depthTest:false,depthWrite:false,toneMapped:false
  });
  // Cyan glowing marker sphere at exact SpinPivot center
  const pivotDot=new T.Mesh(new T.SphereGeometry(.0105,14,10),gizmoMat(0x00f5ff,.95));
  pivotDot.renderOrder=999;
  debugGizmo.add(pivotDot);
  // Local XYZ triad ticks at SpinPivot
  const makeLine=(a,b,color,opacity=.9)=>{
    const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(...a),new T.Vector3(...b)]);
    const line=new T.Line(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity,depthTest:false,depthWrite:false,toneMapped:false}));
    line.renderOrder=999;
    return line;
  };
  debugGizmo.add(
    makeLine([0,0,0],[.045,0,0],0xff4d6d,.85),
    makeLine([0,0,0],[0,.045,0],0x52ff8a,.85),
    makeLine([0,0,0],[0,0,.045],0x4da6ff,.85)
  );
  // Dynamic spin-axis vector + orbital spin-plane ring (rotates with current spinAxis!)
  const spinAxisGroup=new T.Group();
  spinAxisGroup.add(makeLine([0,0,-.085],[0,0,.110],0xffd24c,1));
  const axisTip=new T.Mesh(new T.ConeGeometry(.007,.020,10),gizmoMat(0xffd24c,1));
  axisTip.position.set(0,0,.115);
  axisTip.rotation.x=Math.PI/2;
  axisTip.renderOrder=999;
  spinAxisGroup.add(axisTip);
  const ringPts=[];
  for(let i=0;i<=48;i++){
    const a=i/48*Math.PI*2;
    ringPts.push(new T.Vector3(Math.cos(a)*.070,Math.sin(a)*.070,0));
  }
  const planeRing=new T.Line(
    new T.BufferGeometry().setFromPoints(ringPts),
    new T.LineBasicMaterial({color:0x00f5ff,transparent:true,opacity:.52,depthTest:false,depthWrite:false,toneMapped:false})
  );
  planeRing.renderOrder=998;
  spinAxisGroup.add(planeRing);
  debugGizmo.add(spinAxisGroup);
  mount.add(debugGizmo);

  const zAxis=new T.Vector3(0,0,1),tmpAxis=new T.Vector3();
  const updateDebugGizmo=(axisVec,visible)=>{
    debugGizmo.visible=!!visible;
    if(!visible||!axisVec)return;
    tmpAxis.copy(axisVec).normalize();
    spinAxisGroup.quaternion.setFromUnitVectors(zAxis,tmpAxis);
  };

  addBladeTrail(weapon,spinPivot);
  let finish='default',applyFinish,finishReady;
  function setFinish(id){
    if(id!==finish)weapon.resetTrail();
    finish=Object.hasOwn(variantDefs,id)?id:'default';
    weapon.setTrailFinish?.(finish);
    finishReady=applyFinish?.(finish);
  }
  const ready=loadKnife().then(({mesh,setFinish:apply})=>{
    applyFinish=apply;
    finishReady=applyFinish(finish);
    spinPivot.add(mesh);
  });
  weapon.karambit={mount,spinPivot,ringPivot:spinPivot,fingers,fingerTips,thumb,forearm,leftRig,wristJoint,debugGizmo,updateDebugGizmo,ready,setFinish,get finishReady(){return finishReady;}};
}
