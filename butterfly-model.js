import * as T from './three.module.js';
import {createButterflyFinish} from './butterfly-finishes.js?v=1';

// Profiles below use millimetres. The safe pivot is the origin, +Z points
// down the grip, -Z along the blade. Keep the pivots in the rig's metre space.
const bow=z=>.00193*z*(76-z);
export const butterflyTip=[0,.024,-.184];

function plate(parent,mat,x,depth,outline,holes=[],radius=.45,bend=false){
  const path=points=>points.map(([z,y])=>new T.Vector2(-z,y));
  const shape=new T.Shape(path(outline));
  for(const hole of holes)shape.holes.push(new T.Path(path(hole)));
  const g=new T.ExtrudeGeometry(shape,{depth,bevelThickness:radius,bevelSize:radius,bevelSegments:2});
  g.translate(0,0,-depth/2);
  g.rotateY(Math.PI/2);
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i);
    if(bend)p.setY(i,y+bow(z));
    uv.setXY(i,bend?z/190:(14-z)/200,bend?.5+y/26:(p.getY(i)+40)/76);
  }
  g.computeVertexNormals();
  g.scale(.001,.001,.001);
  const m=new T.Mesh(g,mat);
  m.position.x=x*.001;
  parent.add(m);
}

// Longitudinal strips share normals along a grind, never across its creases.
// The heel, hollow grind, clipped back and final cutting bevel all use a
// single planar coating, including the tang between the two pivot washers.
function blade(parent,{spine,flat,grind,edge}){
  // Distance from pivot, back, edge, ridge fraction, thickness per side.
  const profile=[
    [14,5.8,-31,.40,2.48],[22,5.8,-31,.39,2.5],[26,4.3,-30,.38,2.5],
    [31,3.4,-27,.36,2.48],[44,3.3,-23,.34,2.43],[62,5,-20,.32,2.38],
    [80,9,-18,.32,2.32],[99,15.4,-17,.37,2.23],[114,22,-15.5,.41,2.11],
    [116,22.7,-15.2,.41,2.09],[119,21.6,-14.5,.40,2.04],[129,19.5,-11.8,.36,1.96],
    [143,18.3,-6.7,.32,1.72],[157,18.6,.6,.30,1.35],[171,20.6,10.6,.28,.86],
    [180,22.8,19.4,.26,.36],[184,24,24,.24,0]
  ];
  const rows=[];
  for(let i=0;i<profile.length-1;i++){
    const a=profile[Math.max(i-1,0)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,profile.length-1)];
    // Interpolate by length so that the short shoulder can't double back.
    for(let j=0;j<5;j++){
      const t=j/5,h=c[0]-b[0];
      rows.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+h*t*(1-t)*(
        (1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-v)/(d[0]-b[0]))));
    }
  }
  rows.push(profile.at(-1));
  function strip(mat,lines,reverse){
    const pos=[],uv=[],indices=[],stride=lines[0].length;
    lines.forEach((line,i)=>line.forEach(([x,y,z],j)=>{
      pos.push(x/1000,y/1000,z/1000);
      uv.push((14-z)/200,(y+40)/76);
      if(!i||!j)return;
      const k=i*stride+j,a=k-stride-1,b=k-1,c=k,d=k-stride;
      if(i<lines.length-1)indices.push(...(reverse?[a,c,b]:[a,b,c]));
      indices.push(...(reverse?[a,d,c]:[a,c,d]));
    }));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    parent.add(new T.Mesh(g,mat));
  }
  for(const side of [-1,1]){
    const rails=rows.map(([s,top,bottom,r,t])=>{
      const h=top-bottom,shoulder=top-h*r;
      const lip=bottom+Math.min(1.55,h*.13);
      const clip=T.MathUtils.smoothstep(s,93,122);
      const back=top-h*(.052+clip*.15);
      const point=(x,y)=>[x*side,y,-s];
      return [point(t*(.68-.46*clip),top),point(t,back),point(t,shoulder),
        point(t*.68,T.MathUtils.lerp(shoulder,lip,.31)),
        point(t*.34,T.MathUtils.lerp(shoulder,lip,.72)),
        point(t*.135,lip),point(0,bottom)];
    });
    for(const [mat,start,end] of [[spine,0,1],[flat,1,2],[grind,2,5],[edge,5,6]]){
      strip(mat,rails.map(row=>row.slice(start,end+1)),side>0);
    }
  }
  strip(spine,rows.map(([s,y,,,t])=>{
    const x=t*(.68-.46*T.MathUtils.smoothstep(s,93,122));
    return [[x,y,-s],[-x,y,-s]];
  }),false);
}

function oval(z,y,rx,ry,count=16){
  return Array.from({length:count},(_,i)=>{
    const angle=2*Math.PI*i/count;
    return [z+rx*Math.cos(angle),y+ry*Math.sin(angle)];
  });
}

// Rounded inlay with enough stations along both sides to follow the channel.
function capsule(start,end,r){
  const pts=[];
  for(const dir of [1,-1]){
    for(let j=0;j<=12;j++){
      const a=Math.PI*j/12;
      pts.push([(dir>0?end:start)+dir*r*Math.sin(a),dir*r*Math.cos(a)]);
    }
    for(let j=1;j<21;j++)pts.push([(start+end)/2+dir*(end-start)*(.5-j/21),-dir*r]);
  }
  return pts;
}

// A shallow convex enamel lens seated in the pocket on each scale.
function inlay(group,mat,side){
  const pos=[],uv=[],indices=[];
  const across=12,along=48,r=5.85;
  for(let i=0;i<=along;i++){
    const z=75-r+(80+2*r)*i/along;
    const d=Math.max(75-z,0,z-155)/r;
    const width=Math.sqrt(Math.max(0,1-d*d));
    for(let j=0;j<=across;j++){
      const v=width*(2*j/across-1);
      const h=Math.sqrt(Math.max(0,1-d*d-v*v));
      pos.push(side*(9.42+1.32*h)/1000,(bow(z)+r*v)/1000,z/1000);
      uv.push(z/190,.5+v*.5);
      if(!i||!j)continue;
      const a=i*(across+1)+j,b=a-across-1;
      if(i>1)indices.push(...(side>0?[a-1,b-1,b]:[a-1,b,b-1]));
      if(i<along)indices.push(...(side>0?[a-1,b,a]:[a-1,a,b]));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  group.add(new T.Mesh(g,mat));
}

export function buildButterflyKnife(parts,safeHandle,safeJoint,biteHandle){
  const {paint,steelGrain,bake,tube}=parts;
  const dark=paint(0x141922,.42,.43),frame=paint(0x303640,.37,.56,steelGrain);
  const rim=paint(0x687581,.27,.76),pin=paint(0xb5bcca,.23,.84);
  const insert=paint(0xffffff,.23,.52,steelGrain);
  const spine=paint(0xffffff,.21,.8),flat=paint(0xffffff,.26,.72);
  const grind=paint(0xffffff,.19,.71),edge=paint(0xffffff,.14,.87);
  for(const m of [frame,rim,pin,insert,spine,flat,grind,edge])m.envMapIntensity=1.35;
  const setFinish=createButterflyFinish({insert,spine,flat,grind,edge,steelGrain});
  function axle(group,mat,a,b,y,z,r,outer=r,n=24){
    tube(group,mat,[a*.001,y*.001,z*.001],[b*.001,y*.001,z*.001],r*.001,outer*.001,n);
  }
  function screw(group,side,z,y,scale){
    const disc=(mat,x,end,r,outer=r,n)=>axle(group,mat,side*x,side*end,y,z,r*scale,outer*scale,n);
    disc(dark,8.5,9.36,6.85);
    disc(rim,9.28,9.73,5.82,5.4);
    disc(dark,9.66,9.84,4.92);
    disc(pin,9.75,10.33,4.23,3.7);
    disc(dark,10.32,10.41,2.14,2.14,6);
  }
  const outline=[[-9,-3.5],[-8,-6],[-5,-8.3],[-1,-9.2],[9,-8.5],[20,-7.6],
    [40,-7.8],[56,-8.3],[64,-9.6],[72,-10.2],[89,-10.35],[108,-10.4],[127,-10.4],
    [146,-10.25],[164,-10],[173,-10.6],[181,-11.25],[187,-11.25],[190,-9],[191,-5],
    [191,5],[189,9.5],[185,11.1],[177,11.7],[169,10.6],[152,10.1],[134,10.1],
    [116,10.1],[98,10.1],[80,10],[68,9.7],[57,8.5],[52,7.5],[33,7.3],[18,7.6],
    [8,8.7],[0,9.5],[-4,8.5],[-7,6.5],[-9,3.5]];
  const holes=[oval(27,0,5.2,2.45),oval(43,0,4,2.25),oval(57,0,2.6,2.25)];
  function handle(group,bite){
    for(const side of [-1,1]){
      plate(group,rim,side*5.45,1.1,outline,holes,.22,true);
      plate(group,frame,side*7.4,2.25,outline,holes,.62,true);
      plate(group,dark,side*9.15,.35,capsule(75,155,6.85),[],.21,true);
      inlay(group,insert,side);
      screw(group,side,0,0,1);
      for(const z of [67,166,182])screw(group,side,z,bow(z),z===182?.55:.39);
      for(let i=0;i<6;i++){
        const z=12+2.7*i,offset=bite?1:-1;
        plate(group,rim,side*8.65,.9,[[z,offset*5],[z+1.2,offset*5],[z+2,offset*7.7],[z+.8,offset*7.7]],[],.12,true);
      }
    }
    for(const z of [166,182])axle(group,dark,-5.7,5.7,bow(z),z,2.8);
    bake(group);
  }
  handle(safeHandle,false);
  handle(biteHandle,true);
  const latchPivot=new T.Group();
  latchPivot.position.set(0,bow(182)/1000,.182);
  biteHandle.add(latchPivot);
  plate(latchPivot,pin,0,4.2,[[-2,2],[-2,-2],[6,-2],[20,3],[20,6],[6,2]],[],.5);
  axle(latchPivot,rim,-6.6,6.6,4.5,20,2.1);
  bake(latchPivot);

  const tang=new T.Group();
  safeJoint.add(tang);
  plate(tang,flat,0,4.15,[[10,-2],[7,2],[1,5],[-16,5.5],[-16,-30.5],
    [-3,-31],[6,-30],[10,-26],[10,-21],[7,-17],[6,-13],[7,-9]],[],.35);
  plate(tang,spine,0,3.5,[[-13,-29],[-13,-33],[-6,-39],[-2,-39],[-5,-35],[-4,-30]],[],.4);
  for(const y of [0,-26])axle(tang,rim,-5.25,5.25,y,0,6);
  for(const [y,z] of [[-13,2],[-13,-9],[4,-18]]){
    axle(tang,dark,-7,7,y,z,2.75);
    axle(tang,pin,-7.25,7.25,y,z,1.75);
  }
  blade(tang,{spine,flat,grind,edge});
  bake(tang);
  return {latchPivot,setFinish};
}
