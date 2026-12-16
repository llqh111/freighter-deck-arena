import * as T from './three.module.js';

// Valorant Prime-inspired Kunai finishes: Pearl/Violet/Gold default + Jade + Crimson.
const KUNAI_FINISHES={
  prime:{
    cheek:0xeae7f2,cheekRough:.22,cheekMetal:.32,
    accent:0x4b247a,accentRough:.28,accentMetal:.58,
    gold:0xffbf40,goldRough:.20,goldMetal:.62,
    core:0xc47cff,coreEmissive:0x6656ff,coreIntensity:1.55,
    grip:0xf0edf5,gripUnder:0x2d1847,
    trailRails:[
      [.12,.09,.75,0],
      [.23,.18,.98,.15],
      [.23,.18,1,.46],
      [.68,.64,1,.89],
      [.52,.48,1,.04]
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

// Coordinates are authored in the plane of the blade, with the guard aperture at the origin.
// Each rail runs from tip to heel. Split normals keep the polished facets distinct.
function buildKunaiMesh(parent,m){
  function strip(mat,a,b){
    const pos=[],uv=[];
    for(let i=1;i<a.length;i++){
      for(const [x,y,z] of [a[i-1],b[i-1],a[i],a[i],b[i-1],b[i]]){
        pos.push(x*.001,y*.001,z*.001);
        uv.push(x*.014,y*.025);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    mat.side=T.DoubleSide;
    parent.add(new T.Mesh(g,mat));
  }
  for(const face of [-1,1])for(const side of [-1,1]){
    const line=points=>points.map(([x,y,z])=>[x,y*side,z*face]);
    const edge=line([[-205,0,0],[-117,23,0],[-42,31,0],[-19,20,0],[-8,16,0]]);
    const bevel=line([[-205,0,0],[-116,21,2],[-43,29,2],[-19,19,2],[-8,15,2]]);
    const spine=line([[-205,0,0],[-114,15,4],[-47,24,5],[-24,15,5],[-10,12,5]]);
    const inset=line([[-205,0,0],[-112,13,4.5],[-48,21,6],[-26,13,6],[-10,11,5]]);
    const crest=line([[-205,0,0],[-108,0,11],[-55,11,10],[-35,0,10],[-14,0,8]]);
    strip(m.edge,edge,bevel);
    strip(m.cheek,bevel,spine);
    strip(m.accent,spine,inset);
    strip(m.gold,inset,crest);
    const lip=line([[-108,0,11],[-55,11,10],[-35,0,10]]);
    strip(m.edge,line([[-183,0,2.6],[-108,0,11.2],[-55,11,10.2]]),
      line([[-183,0,2.6],[-108,.8,11.2],[-55,11,10.2]]));
    const inner=line([[-93,0,6],[-55,7,6],[-42,0,6]]);
    strip(m.cheek,lip,inner);
    strip(m.accent,inner,line([[-93,0,0],[-55,7,0],[-42,0,0]]));
    strip(m.core,line([[-93,0,6],[-55,7,6],[-42,0,6]]),line([[-90,0,5],[-55,5,5],[-44,0,5]]));
    strip(m.gold,line([[-35,0,10],[-14,0,8]]),line([[-35,0,0],[-14,0,0]]));
    // Recessed violet enamel at the guard and a split pearl counterweight.
    const outline=line([[6,16,0],[23,23,0],[55,12,0],[90,16,0],[133,0,0]]);
    const rim=line([[6,14,5],[24,19,6],[55,9,6],[90,13,4],[133,0,0]]);
    const ridge=line([[14,0,8],[28,0,12],[64,0,10],[88,0,9],[133,0,0]]);
    strip(m.gripUnder,outline,rim);
    strip(m.accent,rim.slice(0,3),ridge.slice(0,3));
    strip(m.grip,rim.slice(2),ridge.slice(2));
    strip(m.gold,line([[19,17,7],[40,10,9],[59,4,10]]),line([[21,13,9],[40,8,9.5],[59,4,10]]));
    strip(m.gripUnder,line([[83,0,9.4],[98,5,6.9],[126,0,1.8]]),line([[83,0,9.4],[98,0,7.5],[126,0,1.8]]));
    strip(m.gold,line([[93,0,9],[98,2,7.4],[112,0,4.7]]),line([[93,0,9],[98,0,8],[112,0,4.7]]));
    // Polished gold bezel around the finger, with a narrow lit inner lip.
    const arc=(r,z)=>line(Array.from({length:17},(_,i)=>[r*Math.cos(i*Math.PI/16),r*Math.sin(i*Math.PI/16),z]));
    strip(m.accent,arc(22,0),arc(20,7));
    strip(m.gold,arc(20,7),arc(17,9));
    strip(m.gold,arc(17,9),arc(14,8));
    strip(m.core,arc(14,8),arc(13,6));
    strip(m.gripUnder,arc(13,6),arc(13,0));
  }
}

export function glints(carrier,guardX=-.026,tipX=-.2,tipZ=.011){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,alpha] of [[0,1],[.09,.98],[.23,.45],[.5,.12],[1,0]])gradient.addColorStop(r,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(canvas);
  function glow(x,w,h,angle){
    const obj=new T.Sprite(new T.SpriteMaterial({map,rotation:angle,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    obj.scale.set(w,h,1);obj.position.set(x,0,x===tipX?tipZ:.011);
    carrier.add(obj);
    return obj.material;
  }
  const halo=glow(guardX,.153,.137,0),flash=glow(guardX,.19,.012,0);
  const tip=glow(tipX,.069,.061,0),ray=glow(tipX,.099,.006,.13);
  let t=0;
  return (dt,strength,color)=>{
    t+=dt;
    const pulse=Math.pow(.5+.5*Math.cos(t*3.3),10);
    halo.color.copy(color);tip.color.copy(color);
    halo.opacity=.68+strength*.32;
    flash.opacity=.46+pulse*.38;
    tip.opacity=.65+strength*.3;
    ray.opacity=.28+pulse*.66;
  };
}

// Swept elliptical sections give the hand, glove seams and fingertips continuous contours.
// Section format is [x, y, z, half-width, half-depth] in the model's local coordinates.
export function sweep(parent,mat,sections,n=12){
  const p=[],uv=[],index=[];
  const centers=sections.map(([x,y,z])=>new T.Vector3(x,y,z));
  const axis=new T.Vector3(0,0,1);
  let previous;
  for(let i=0;i<sections.length;i++){
    const [x,y,z,w,h=w]=sections[i];
    const tangent=centers[Math.min(i+1,sections.length-1)].clone().sub(centers[Math.max(0,i-1)]).normalize();
    const width=new T.Vector3().crossVectors(axis,tangent);
    if(width.lengthSq()<.01)width.copy(previous||new T.Vector3(1,0,0));
    width.normalize();
    if(previous&&width.dot(previous)<0)width.negate();
    previous=width;
    const depth=new T.Vector3().crossVectors(tangent,width).normalize();
    for(let j=0;j<n;j++){
      const a=j*Math.PI*2/n;
      const v=new T.Vector3(x,y,z).addScaledVector(width,w*Math.cos(a)).addScaledVector(depth,h*Math.sin(a));
      p.push(v.x*.001,v.y*.001,v.z*.001);uv.push(j/n,i*.23);
      if(!i)continue;
      const k=(i-1)*n+j,l=(i-1)*n+(j+1)%n;
      index.push(k,l,k+n,l,l+n,k+n);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  parent.add(new T.Mesh(g,mat));
}

function buildHands(parts,right,left,sleeve){
  const {bake,paint,twill,steelGrain,box,pad}=parts;
  const skin=paint(0xa66847,.61,.025),leather=paint(0x582832,.46,.055,twill);
  const nail=paint(0xc08668,.47,.03);
  const piping=paint(0x995646,.5,.08),lining=paint(0x30212a,.77,.01,twill);
  const suede=paint(0x897872,.9,.02,twill),linen=paint(0x9aa5a6,.88,.01,twill);
  const fold=paint(0x687679,.9,.01,twill),brass=paint(0xc79449,.31,.69,steelGrain);

  function finger(group,[a,b,c,d],r){
    const base=[...a,r*1.15],mid=[...b,r],joint=[...c,r*.86];
    const lerp=(v,w,k,radius)=>[...v.slice(0,3).map((x,i)=>x+(w[i]-x)*k),radius];
    sweep(group,leather,[base,lerp(a,b,.45,r*1.16),mid]);
    sweep(group,lining,[lerp(a,b,.84,r*1.07),lerp(a,b,.96,r*1.08),lerp(b,c,.06,r*1.04)]);
    sweep(group,skin,[lerp(a,b,.82,r*.92),mid,lerp(b,c,.56,r*.86),lerp(b,c,.86,r*.91),joint,
      lerp(c,d,.1,r*.83),lerp(c,d,.31,r*.76),lerp(c,d,.69,r*.74),lerp(c,d,.9,r*.55),[...d,0]]);
    if(group===left){
      const tip=lerp(c,d,.57,0);
      const plate=pad(group,nail,tip[0]*.001,tip[1]*.001,(tip[2]+r*.66)*.001,
        r*.00068,r*.00043,r*.00013);
      plate.rotation.z=Math.atan2(d[1]-c[1],d[0]-c[0]);
    }
  }

  // Closed and open meshes have matching topology, so the fingertips can uncurl
  // continuously while the index stays inside the guard throughout the spin.
  function rightPose(open){
    const g=new T.Group();
    sweep(g,leather,[[115,-57,-27,29,24],[99,-49,-26,33,27],[78,-37,-25,42,28],
      [55,-31,-23,48,29],[32,-27,-22,45,24],[17,-24,-22,29,16],[12,-23,-23,4,3]]);
    sweep(g,lining,[[115,-57,-27,33,26],[108,-54,-26,35,28],[99,-49,-26,35,29]]);
    sweep(g,suede,[[96,-48,-6,18,9],[72,-36,-7,33,13],[49,-30,-7,36,14],[29,-26,-8,27,10],[20,-25,-10,10,5]]);
    sweep(g,piping,[[99,-30,-6,1],[77,-13,1,1.3],[58,-5,2,1.3],[37,1,-1,1]]);
    sweep(g,lining,[[100,-48,-3,1],[81,-40,3,1.4],[68,-30,5,1.5],[48,-16,5,1.35],[31,-13,2,1]]);
    sweep(g,piping,[[97,-46,-2,1],[81,-37,5,1],[66,-27,7,1],[48,-14,7,1],[32,-11,3,1]]);
    sweep(g,leather,[[107,-53,-27,34,29],[101,-51,-27,35,30],[97,-49,-27,35,29]]);
    finger(g,[[38,2,-18],[9,2,-18],[0,0,1],[0,-1,19]],11);
    for(let i=0;i<3;i++){
      const y=-20-i*20;
      const path=open?[[31,y,-22],[6+i*3,y-i*2,-24],[-21+i*6,y-i*5,-20],[-45+i*8,y-i*7,-14]]:
        [[32+i*20,6,-9],[33+i*20,-2,14],[31+i*20,-21,17],[26+i*20,-34,6]];
      finger(g,path,10.8-i*.6);
    }
    finger(g,open?[[80,-30,-18],[94,3,-13],[99,27,-8],[109,50,-1]]:
      [[62,-40,-6],[37,-32,5],[19,-19,12],[4,-17,14]],14);
    bake(g);
    return g;
  }
  const fist=rightPose(false),palm=rightPose(true);
  const moving=[];
  for(const [i,mesh] of [...fist.children].entries()){
    const g=mesh.geometry,other=palm.children[i].geometry;
    for(const key of ['position','normal'])g.morphAttributes[key]=[other.attributes[key]];
    mesh.updateMorphTargets();
    right.add(mesh);moving.push(mesh);
  }
  sweep(left,leather,[[-16,0,0,29,22],[1,0,0,34,24],[38,9,0,43,25],[72,21,-1,44,21],[93,30,-3,31,17],[102,34,-3,4,4]]);
  sweep(left,lining,[[-14,0,0,32,24],[-7,1,0,34,25],[3,2,0,35,26]]);
  sweep(left,piping,[[1,1,0,35,26],[4,2,0,35,26]]);
  sweep(left,skin,[[13,4,24,1,1],[28,8,24,12,3],[37,11,24,11,3],[49,15,23,0,0]]);
  sweep(left,lining,[[5,-19,16,2],[44,-11,22,3],[74,2,18,3],[93,18,13,1]]);
  sweep(left,piping,[[7,-17,17,1],[43,-9,23,1],[71,4,19,1],[92,19,14,1]]);
  sweep(left,piping,[[9,20,18,1.6],[19,28,20,1.6],[42,33,21,1.6],[63,37,18,1],[79,41,12,1]]);
  sweep(left,lining,[[51,27,19,1],[64,27,21,3],[81,29,18,3],[97,37,10,2]]);
  for(let i=0;i<9;i++){
    const x=14+i*6;
    sweep(left,brass,[[x,x*.31-17,22,.65],[x+3,x*.31-16,22,.65]],6);
  }
  finger(left,[[66,44,-6],[106,65,-12],[141,82,-17],[171,92,-21]],10.5);
  finger(left,[[78,32,1],[124,52,0],[161,69,-3],[196,78,-8]],11.5);
  finger(left,[[81,15,-6],[118,27,-12],[140,23,-18],[145,8,-25]],10);
  finger(left,[[69,-1,-8],[100,7,-14],[116,1,-18],[115,-12,-23]],9);
  finger(left,[[38,-10,0],[72,-22,3],[100,-20,4],[127,-8,3]],14);
  bake(left);

  // The forearms stretch between the animated wrist and a fixed offscreen elbow.
  function arm(watch){
    const arm=new T.Group();
    const band=(mat,y0,y1,r0,r1)=>parts.tube(arm,mat,[0,y0,0],[0,y1,0],r0,r1,20);
    band(skin,.38,.97,.044,.029);
    band(lining,.949,1.016,.032,.03);
    band(leather,.962,1.004,.033,.032);
    band(piping,.959,.966,.033,.033);
    band(fold,.34,.38,.062,.058);
    band(linen,0,.55,.074,.054);
    band(fold,.46,.5,.06,.057);
    band(linen,.49,.582,.063,.057);
    band(fold,.577,.589,.057,.053);
    if(watch){
      band(lining,.79,.91,.037,.036);
      for(let i=0;i<5;i++)band(brass,.8+i*.021,.817+i*.021,.038,.038);
      box(arm,brass,0,.85,.039,.047,.12,.011);
      box(arm,lining,0,.85,.046,.04,.11,.006);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        pad(arm,brass,.0155*Math.sin(a),.85+.044*Math.cos(a),.05,.001,.003,.0007);
      }
      parts.tube(arm,brass,[0,.85,.051],[.009,.822,.051],.0013,.0007,6);
      parts.tube(arm,brass,[0,.85,.051],[-.008,.836,.051],.0016,.001,6);
      pad(arm,brass,0,.85,.052,.0018,.004,.001);
      for(const x of [-.016,.016])for(const y of [.807,.893])pad(arm,brass,x,y,.05,.0015,.005,.0015);
    }
    bake(arm);
    return arm;
  }
  sleeve.add(arm(false));
  const leftArm=arm(true);
  const wrist=new T.Vector3(.105,-.052,-.035),up=new T.Vector3(0,1,0),dir=new T.Vector3();
  function reach(group,target){
    dir.subVectors(target,group.position);
    group.scale.y=dir.length();
    group.quaternion.setFromUnitVectors(up,dir.normalize());
  }
  const end=new T.Vector3();
  const palmColor=suede.color.clone();
  function pose(curl){
    suede.color.copy(leather.color).lerp(palmColor,curl);
    for(const mesh of moving)mesh.morphTargetInfluences[0]=curl;
    reach(sleeve,end.copy(wrist).applyQuaternion(right.quaternion).add(right.position));
    reach(leftArm,left.position);
  }
  return {leftArm,pose};
}

// High-craft 5-rail dual-tone luminous energy ribbon (violet aura -> blazing gold-white razor tip!)
export function addKunaiTrail(root,ringPivot,baseLocal,tipLocal,initialRails,lifetime=.113){
  const railOffsets=[0,.42,.77,.93,1];
  const count=88,rails=railOffsets.length;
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
    for(let j=0;j<rails;j++)railPos.copy(pBase).lerp(pTip,railOffsets[j]).toArray(positions,j*3);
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
      // Subdivide the arc between frames even at low refresh rates.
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
      const fade=Math.pow(Math.max(0,1-ages[i]/lifetime),1.15)*strengths[i];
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
  const root=new T.Group(),right=new T.Group(),left=new T.Group(),sleeve=new T.Group();
  const spinPivot=new T.Group();
  root.name='kunai';right.name='kunai-grip';left.name='kunai-support';
  spinPivot.name='kunai-ringPivot';
  const {leftArm,pose}=buildHands(parts,right,left,sleeve);
  root.add(right,left,sleeve,leftArm);
  right.add(spinPivot);
  const grain=makeKunaiGrain();
  const mats={
    edge:new T.MeshBasicMaterial({color:0xeaeaff,toneMapped:false}),
    cheek:new T.MeshPhysicalMaterial({color:0xeae7f2,map:grain,roughness:.22,metalness:.32,clearcoat:.92,clearcoatRoughness:.09,iridescence:.22,iridescenceIOR:1.34}),
    accent:new T.MeshPhysicalMaterial({color:0x4b247a,map:grain,roughness:.28,metalness:.58,clearcoat:.70,clearcoatRoughness:.14}),
    gold:new T.MeshPhysicalMaterial({color:0xe5b954,map:parts.steelGrain,roughness:.20,metalness:.94,clearcoat:.85,clearcoatRoughness:.10}),
    core:new T.MeshStandardMaterial({color:0xc47cff,emissive:0x9e3bff,emissiveIntensity:1.55,roughness:.18,metalness:.30}),
    grip:new T.MeshStandardMaterial({color:0xf0edf5,map:parts.twill,roughness:.76,metalness:.08}),
    gripUnder:new T.MeshStandardMaterial({color:0x2d1847,map:parts.twill,roughness:.84,metalness:.14})
  };
  mats.cheek.envMapIntensity=1.42;
  mats.accent.envMapIntensity=1.28;
  mats.gold.envMapIntensity=1.28;
  mats.core.envMapIntensity=1.30;

  buildKunaiMesh(spinPivot,mats);
  parts.bake(spinPivot);
  for(const obj of spinPivot.children)obj.scale.y=.87;
  const shine=glints(spinPivot);
  const trail=addKunaiTrail(root,spinPivot,new T.Vector3(-.135,0,0),new T.Vector3(-.208,0,0),KUNAI_FINISHES.prime.trailRails);
  const white=new T.Color(0xffffff);
  function setFinish(id){
    const p=KUNAI_FINISHES[id]||KUNAI_FINISHES.prime;
    mats.cheek.color.setHex(p.cheek);
    mats.cheek.roughness=p.cheekRough;
    mats.cheek.metalness=p.cheekMetal;
    mats.accent.color.setHex(p.accent);
    mats.accent.roughness=p.accentRough;
    mats.accent.metalness=p.accentMetal;
    mats.gold.color.setHex(p.gold);
    mats.gold.emissive.setHex(p.gold).multiplyScalar(.24);
    mats.gold.roughness=p.goldRough;
    mats.gold.metalness=p.goldMetal;
    mats.edge.color.setHex(p.core).lerp(white,.76);
    mats.core.color.setHex(p.core);
    mats.core.emissive.setHex(p.coreEmissive);
    mats.core.emissiveIntensity=p.coreIntensity;
    mats.grip.color.setHex(p.grip);
    mats.gripUnder.color.setHex(p.gripUnder);
    trail.setTrailRails(p.trailRails);
  }
  setFinish('prime');

  return {
    root,right,left,sleeve,leftArm,pose,spinPivot,isKunai:true,setFinish,
    resetTrail:trail.resetTrail,
    updateTrail(dt,strength){
      trail.updateTrail(dt,strength);
      shine(dt,strength,mats.core.emissive);
    }
  };
}
