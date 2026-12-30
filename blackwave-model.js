import * as T from './three.module.js';
import {sweep,glints,addKunaiTrail} from './kunai-model.js?v=4';

const rails=[
  [.25,.29,.64,0],[.52,.63,.98,.14],[.71,.73,1,.36],
  [.99,.96,1,.85],[.69,.73,1,0]
];
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0);
const V=T.Vector3;

// Flat-polished facets around an open triangle. The narrow inner wall is
// visible when either side is turned to the camera.
function makeBlade(parts,m){
  const g=new T.Group();
  function panel(mat,...points){
    const coords=[],uv=[];
    for(let i=2;i<points.length;i++){
      for(const [x,y,z] of [points[0],points[i-1],points[i]]){
        coords.push(x*.001,y*.001,z*.001);uv.push(x*.019,y*.023);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();g.add(new T.Mesh(geo,mat));
  }
  for(const side of [-1,1]){
    for(const face of [-1,1]){
      const v=(x,y,z)=>[x,side*y,face*z];
      const tip=v(203,0,0),wing=v(62,38,0),heel=v(48,14,0);
      const corner=v(69,32,5),crest=v(80,22,10),point=v(181,0,3);
      const inner=v(95,12,4),peak=v(153,0,1.9),base=v(81,0,5);
      panel(m.edge,wing,tip,v(190,0,1.4),v(66,35,2.6));
      panel(m.silver,v(66,35,2.6),v(190,0,1.4),point,corner);
      panel(m.pearl,corner,point,crest);
      panel(m.ink,crest,point,peak,inner);
      panel(m.rim,inner,peak,v(153,0,0),v(95,12,0));
      panel(m.silver,base,inner,v(95,12,0),v(81,0,0));
      panel(m.rim,crest,inner,base,v(68,0,11));
      panel(m.pearl,heel,wing,corner,v(55,12,8));
      panel(m.ink,v(55,12,8),corner,crest,v(68,0,11),v(49,0,13));
      panel(m.rim,heel,v(55,12,8),v(49,0,13),v(44,0,0));
      panel(m.silver,v(51,0,13.6),v(61,8,12),v(75,0,10.6));
      panel(m.ink,v(53,0,13.8),v(61,6.6,12.45),v(73,0,11.3));
      panel(m.glint,v(56,0,13.9),v(61,4.1,13.5),v(69,0,12.6));
      panel(m.glint,v(74,28,7.8),v(78,23,10.1),v(99,19,8.9));
      panel(m.silver,v(81,21,10.3),v(95,14,6),v(140,7,5.9));
      panel(m.glint,v(88,19.3,9.8),v(116,13.7,7.7),v(93,19.6,9.7));
    }
  }
  const band=(mat,a,b,r,s=r)=>parts.tube(g,mat,[a,0,0],[b,0,0],r,s,16);
  band(m.grip,-.057,.05,.0128,.0134);
  for(const x of [-.061,-.053,.035,.043]){
    band(m.ink,x,x+.007,.0147,.015);
    band(m.silver,x+.001,x+.004,.0153);
  }
  for(let i=0;i<8;i++){
    for(const flip of [-1,1]){
      const loop=new T.Mesh(new T.TorusGeometry(.0135,.00145,5,16),flip===1?m.wrap:m.grip);
      loop.position.x=-.041+.0098*i;loop.rotation.y=Math.PI/2+flip*.36;
      g.add(loop);
    }
  }
  band(m.silver,-.07,-.061,.007,.0148);
  const eye=new T.Mesh(new T.TorusGeometry(.007,.0021,7,18),m.rim);
  eye.position.x=-.074;g.add(eye);
  parts.bake(g);
  return g;
}

function makeHand(parts,m,right){
  // Each glove has its own knuckle line and a matching open-palm mesh.
  function glove(open){
    const g=new T.Group();
    const skin=m.skin,navy=m.navy;
    function finger(a,b,c,d,r){
      const at=(a,b,k,r)=>[...a.map((v,j)=>v+(b[j]-v)*k),r];
      sweep(g,navy,[[...a,r*1.17],at(a,b,.6,r*1.15),[...b,r]]);
      sweep(g,m.blue,[at(a,b,.64,r*1.18),at(a,b,.79,r*1.16),at(a,b,.93,r*1.09)]);
      sweep(g,skin,[at(a,b,.84,r),[...b,r],at(b,c,.25,r*.97),at(b,c,.54,r*.86),
        at(b,c,.81,r*.92),[...c,r*.94],at(c,d,.15,r*.87),at(c,d,.25,r*.8),
        at(c,d,.38,r*.84),at(c,d,.74,r*.76),at(c,d,.94,r*.46),[...d,0]]);
      sweep(g,m.crease,[at(c,d,.2,r*.845),at(c,d,.238,r*.832)]);
      if(!right){
        const n=at(c,d,.58,0);
        const nail=parts.pad(g,m.nail,n[0]/1000,n[1]/1000,(n[2]+r*.68)/1000,r*.00059,r*.00043,.0013);
        nail.rotation.z=Math.atan2(d[1]-c[1],d[0]-c[0]);
      }
    }
    if(right){
      sweep(g,navy,[[0,84,-19,30,23],[0,65,-19,34,25],[0,38,-22,44,25],
        [0,9,-23,46,19],[0,-12,-20,41,14],[2,-22,-19,26,9],[2,-26,-19,0,0]]);
      sweep(g,m.blue,[[0,78,-19,32,24],[0,70,-19,34,26],[0,55,-20,39,27]]);
      sweep(g,m.pad,[[-32,36,-7,11,4],[-12,31,-5,22,9],[14,24,-5,25,9],[34,24,-5,6,3]]);
      sweep(g,m.sky,[[-32,51,0,1.6],[-8,43,4,1.8],[14,39,4,2],[32,40,1,1]]);
      sweep(g,m.pad,[[-38,18,-31,4,4],[-24,19,-39,24,6],[0,20,-41,29,6],[22,19,-39,25,6],[38,18,-31,4,4]]);
      for(const y of [8,21,34]){
        sweep(g,y===21?m.sky:m.wrap,[[-23,y,-44,1],[0,y+11,-47,4],[23,y,-44,1]]);
      }
      for(let i=0;i<4;i++){
        const x=i*20-30,y=(i-1.4)**2*2;
        const spread=(i-1.5)*7;
        const path=open?[[x,-6,-21],[x+spread,-39+y,-17],[x+spread*1.6,-62+y,-6],[x+spread*2,-84+y*1.8,1]]:
          [[x,-6,-20],[x,-24+y,1],[x-1,-8,22],[x-3,14-y,15]];
        finger(...path,10.8-i*.43);
      }
      finger(...(open?[[-21,51,-8],[-46,38,2],[-61,18,10],[-76,1,12]]:
        [[-27,50,-8],[-40,25,10],[-24,12,28],[9,6,29]]),13.7);
      const n=parts.pad(g,m.nail,open?-.069:-.004,.009,open?.021:.039,.008,.006,.0018);
      n.rotation.z=open?.83:-.19;
    }else{
      sweep(g,navy,[[-87,-9,12,28,20],[-69,-7,12,33,24],[-41,-4,15,42,26],[-15,-1,18,45,23],[10,2,18,36,19],[24,3,18,12,12],[28,4,17,0,0]]);
      sweep(g,m.blue,[[-79,-8,12,31,23],[-60,-6,13,36,26],[-49,-5,14,41,26]]);
      sweep(g,m.pad,[[-64,-4,31,12,6],[-42,0,34,32,11],[-16,3,33,32,10],[4,6,32,20,7],[12,8,29,1,1]]);
      for(let k=0;k<3;k++){
        const x=-59+14*k;
        sweep(g,k===1?m.sky:m.wrap,[[x,-19,38,1],[x+14,-1,45,4],[x,20,38,1]]);
      }
      sweep(g,m.sky,[[-68,-25,26,1.7],[-47,-35,28,2],[-17,-33,31,2],[-1,-28,29,1.2]]);
      sweep(g,m.blue,[[-62,-8,36,1],[-42,-24,40,2.5],[-20,-22,42,2.5],[3,-6,36,1]]);
      sweep(g,m.blue,[[-62,6,36,1],[-39,26,40,2.5],[-18,26,40,2.5],[5,14,36,1]]);
      for(let j=0;j<7;j++){
        const x=-51+j*6;
        sweep(g,m.wrap,[[x,-27,37,.58],[x+3,-27,37,.58]],6);
      }
      for(let i=0;i<4;i++){
        const y=28-18*i;
        const path=open?[[0,y,19],[30,y*1.22,17],[54-i*3,y*1.47,12],[76-i*4,y*1.68,8]]:
          [[-2-i*6,y,17],[21-i*9,21-i*12,8],[24-i*12,16-i*9,-12],[18-i*13,2-i*6,-21]];
        finger(...path,10.2-i*.49);
        parts.pad(g,m.rim,(-3-i*6)/1000,y/1000,.035,.007,.004,.004);
      }
      finger(...(open?[[-41,-24,6],[-19,-46,2],[5,-57,2],[19,-64,3]]:
        [[-38,-22,6],[-6,-31,2],[20,-24,1],[44,-13,5]]),13.2);
    }
    parts.bake(g);
    return g;
  }
  const hand=glove(false),open=glove(true);
  for(const [i,mesh] of hand.children.entries()){
    for(const attr of ['position','normal'])mesh.geometry.morphAttributes[attr]=[open.children[i].geometry.attributes[attr]];
    mesh.updateMorphTargets();
  }
  return hand;
}

function makeSleeve(parts,m){
  const arm=new T.Group();
  const band=(mat,a,b,r,s=r)=>parts.tube(arm,mat,[0,a,0],[0,b,0],r,s,22);
  band(m.sleeve,0,.51,.067,.049);
  band(m.pad,.39,.414,.055,.057);
  band(m.sleeve,.41,.49,.057,.052);
  band(m.navy,.49,.60,.051,.044);
  for(let j=0;j<6;j++)band(m.pad,.506+j*.015,.513+j*.015,.051-j*.001);
  band(m.skin,.59,.98,.041,.03);
  band(m.navy,.68,.79,.041,.039);
  band(m.pad,.71,.76,.042);
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5;
    const stud=parts.box(arm,m.rim,.041*Math.cos(a),.733,.041*Math.sin(a),.008,.024,.008);
    stud.rotation.set(0,-a,.65);
  }
  band(m.navy,.86,1.035,.036,.033);
  band(m.blue,.89,.993,.037,.035);
  band(m.sky,.912,.923,.0374);
  band(m.pad,.95,.965,.0365);
  parts.bake(arm);
  return arm;
}

// One draw call for the alternating links. Sample the curve at nearly equal
// arc distances, including the short segment from the closed fist to the eye.
function makeChain(root,mat){
  const geo=new T.TorusGeometry(.0042,.00135,6,12);
  geo.scale(1.72,1,1);
  const links=new T.InstancedMesh(geo,mat,180);
  links.frustumCulled=false;
  root.add(links);
  const point=new V(),last=new V(),dir=new V(),link=new T.Object3D();
  let index=0;
  function span(a,b,sag,drift,bow){
    const steps=60;
    let gap=.0105;
    last.copy(a);
    for(let j=1;j<=steps;j++){
      const u=j/steps;
      point.copy(a).lerp(b,u);
      point.y-=4*sag*u*(1-u);
      point.x+=drift*Math.sin(Math.PI*2*u);
      point.z+=bow*Math.sin(Math.PI*u);
      dir.subVectors(point,last);
      let d=dir.length();
      dir.normalize();
      while(d>=gap&&index<links.instanceMatrix.count){
        last.addScaledVector(dir,gap);
        link.position.copy(last);
        link.quaternion.setFromUnitVectors(X,dir);
        link.rotateX(index%2===0?.34:1.67);
        link.updateMatrix();links.setMatrixAt(index++,link.matrix);
        d-=gap;gap=.0105;
      }
      gap-=d;last.copy(point);
    }
  }
  return (a,b,fist,payout,swing)=>{
    index=0;
    span(a,fist,.355+swing*.022,-.041+swing*.011,.042);
    if(payout>.001)span(fist,b,.006,0,.003);
    links.count=index;links.instanceMatrix.needsUpdate=true;
  };
}

export function buildBlackwave(parts){
  const {paint,twill,steelGrain}=parts;
  const metal=(color,r,m)=>{
    const mat=paint(color,r,m,steelGrain);
    mat.side=T.DoubleSide;mat.envMapIntensity=1.34;return mat;
  };
  const m={
    edge:new T.MeshBasicMaterial({color:0xf3f3ff,toneMapped:false,side:T.DoubleSide}),
    glint:new T.MeshBasicMaterial({color:0xc8caff,toneMapped:false,side:T.DoubleSide}),
    pearl:metal(0xd4cff4,.19,.49),silver:metal(0xc6c3dd,.23,.78),
    rim:metal(0x86879e,.26,.79),ink:metal(0x272039,.29,.55),
    grip:paint(0x978e85,.58,.16,twill),wrap:paint(0xe9e3d5,.58,.12,twill),
    navy:paint(0x131329,.6,.06,twill),blue:paint(0x254e8a,.47,.15,twill),
    pad:paint(0x282947,.42,.12,twill),sky:paint(0x54b4dc,.39,.18),
    sleeve:paint(0x342965,.62,.06,twill),skin:paint(0xb97555,.64,.02),
    nail:paint(0xcb937e,.6,.04),crease:paint(0x995a45,.7,.02)
  };
  m.pearl.emissive.setHex(0x272341);m.rim.emissive.setHex(0x161322);
  const root=new T.Group();root.name='blackwave';
  const chain=makeChain(root,m.silver);
  const base=makeBlade(parts,m),twin=base.clone(),shineColor=new T.Color(0x8995ff);
  const rigs=[false,true].map(right=>{
    const arm=makeSleeve(parts,m),hand=makeHand(parts,m,right);
    const pivot=new T.Group(),blade=right?twin:base;
    pivot.add(blade);root.add(arm,hand,pivot);
    const trail=addKunaiTrail(root,blade,new V(.115,0,0),new V(.203,0,0),rails,.142);
    const shine=glints(blade,.061,.203,0);
    return {arm,hand,pivot,blade,trail,shine,eye:new V(),wrist:right?new V(0,.075,-.019):new V(-.077,-.008,.012)};
  });
  const dir=new V(),fist=new V();
  let swing=0;
  function animate(pose,dt,aspect,phase,stride,x,y,zoom,tilt){
    // Keep camera depth stable as the rig shrinks in portrait. Scaling
    // about the lens alone would leave the projected size unchanged.
    // The left palm opens only for the wider, crossed double spin.
    const scale=Math.min(1,aspect/(1.59+.29*pose[0][7]));
    const fit=Math.min(1,Math.max(.93,aspect/1.76));
    root.scale.setScalar(scale);
    root.position.set(x*scale,y*scale-(1-scale)*.125,-zoom-(1-scale)*.565);
    root.rotation.z=tilt;
    for(let i=0;i<2;i++){
      const [px,py,pz,roll,angle,yaw,incline,open,lift,payout,strength,twist]=pose[i];
      const {arm,hand,pivot,blade,trail,shine,eye,wrist}=rigs[i];
      hand.position.set(px*fit+stride*Math.sin(phase+i*.4),py+(.0017+stride*.64)*Math.cos(phase*2+i*.42),pz);
      hand.rotation.set(i?.12:-.18,i?.12+twist:.31,roll,'ZXY');
      for(const mesh of hand.children)mesh.morphTargetInfluences[0]=open;
      arm.position.set((i?1:-1)*(.418*fit+.18*(1-scale)),-.283-.115*(1-scale),-.379);
      dir.copy(wrist).applyQuaternion(hand.quaternion).add(hand.position).sub(arm.position);
      arm.scale.y=dir.length();arm.quaternion.setFromUnitVectors(Y,dir.normalize());
      pivot.position.copy(hand.position);pivot.position.y+=lift;
      pivot.position.z+=payout*.39;
      pivot.rotation.set(incline,yaw,angle,'XZY');
      blade.rotation.x=i?-.25:-.23-2.15*yaw;
      blade.position.x=payout;
      eye.set(payout-.074,0,0).applyQuaternion(pivot.quaternion).add(pivot.position);
      trail.updateTrail(dt,strength);
      shine(dt,strength,shineColor);
    }
    const r=rigs[1],payout=pose[1][9];
    fist.copy(r.eye).lerp(r.hand.position,Math.min(1,payout/.074));
    swing+=(Math.sin(phase*1.4)*.32+pose[1][10]*.82+x*14-swing)*(1-Math.exp(-dt*11));
    chain(rigs[0].eye,r.eye,fist,payout,swing);
  }
  return {root,preview:rigs[0].blade,animate,resetTrail(){swing=0;for(const rig of rigs)rig.trail.resetTrail();}};
}
