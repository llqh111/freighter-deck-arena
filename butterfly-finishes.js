import * as T from './three.module.js';

const width=1024,height=384;
function coating(draw){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

// Ink islands in unwrapped blade space. Draw at full resolution so the
// negative spaces survive the mip levels used in the idle pose.
function freehand(ctx){
  const base=ctx.createLinearGradient(0,0,0,height);
  base.addColorStop(0,'#7c51b3');base.addColorStop(.52,'#532482');base.addColorStop(1,'#251054');
  ctx.fillStyle=base;ctx.fillRect(0,0,width,height);
  const chalk='#fffaff',ink='#281349';
  const motifs=[
    'M-46 0 Q-6 -54 46 -3 Q10 46 -46 0 M-15 0 A15 15 0 1 0 15 0 A15 15 0 1 0 -15 0 M-22 -20 L-32 -32 M0 -23 L-2 -38 M20 -20 L30 -34',
    'M-37 30 L-38 -27 L-10 -6 L2 -34 L15 -5 L39 -30 L32 25 Z M-22 11 L21 10 M-25 32 L29 30',
    'M-37 33 L-39 8 L-19 6 L-20 -16 L8 -17 L7 -37 M-14 34 L-14 20 L10 20 L9 2 L30 1 L29 -32 M34 17 L34 32',
    'M39 30 L-10 33 Q-45 24 -36 -13 Q-29 -42 13 -31 Q43 -26 32 1 Q26 21 1 13 Q-18 12 -10 -6 L6 -7',
    'M-40 -35 L3 -33 L-10 -10 L36 -12 L-13 35 L-6 10 L-37 15 L-22 -16 M24 30 L40 16 M23 -28 L39 -32',
    'M-37 25 L-34 -12 Q-19 -48 19 -27 L36 -11 L36 23 L12 12 L-1 30 L-16 14 Z M-17 -9 L-11 -5 M11 -9 L18 -11'
  ];
  ctx.lineCap='round';ctx.lineJoin='round';
  function trace(p,weight){
    const path=new Path2D(p);
    ctx.lineWidth=weight+5;ctx.strokeStyle=ink;ctx.stroke(path);
    ctx.lineWidth=weight;ctx.strokeStyle=chalk;ctx.stroke(path);
  }
  ctx.translate(-85,-90);ctx.rotate(.145);
  for(let j=-2;j<6;j++)for(let i=0;i<13;i++){
    ctx.save();ctx.translate(105*i+(j%2)*29,99*j);
    ctx.rotate(.12*Math.sin(i*37+j*9));
    trace(motifs[(5*i+3*j+12)%6],12);
    trace('M-36 44 L6 43 M20 43 L37 41 M-48 -28 L-48 -17',5);
    ctx.restore();
  }
}

const mix=T.MathUtils.lerp;
function random(x,y){
  const k=Math.imul(x,374761393)^Math.imul(y,668265263);
  return (Math.imul(k^(k>>>13),1274126177)>>>0)/4294967296;
}
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u);
  return mix(mix(random(i,j),random(i+1,j),a),mix(random(i,j+1),random(i+1,j+1),a),v*v*(3-2*v));
}
const marble=[[0,109,15,76],[.205,213,25,31],[.32,250,71,9],[.415,255,181,2],
  [.54,250,211,12],[.63,49,74,147],[.69,22,48,202],[.84,35,39,169],[.915,85,22,119],[.98,223,26,48],[1,239,29,21]];
const emerald=[[0,1,32,29],[.26,0,95,51],[.52,0,172,73],[.77,5,235,103],[1,80,255,158]];
function mineral(ctx,isMarble){
  const ramp=isMarble?marble:emerald;
  const pixels=ctx.createImageData(width,height);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const u=i/width,v=j/height,x=u*13+v*1.6,y=v*5.4-u*2;
    const a=noise(x*.69,y*.79),b=noise(x*.73+6,y*.75+2);
    const p=x+a*1.68,q=y+b*1.8;
    const cloud=noise(p,q),fine=noise(3*p,3*q),grain=noise(9*p,9*q);
    const veins=Math.pow(.5+.5*Math.sin(17*cloud+8*fine+q*3+grain*.8),6);
    const tone=cloud*.6+fine*.28+grain*.12;
    const t=T.MathUtils.clamp(isMarble?u+(tone-.5)*.093+.064*(v-.5):
      .565+(tone-.5)*1.23+veins*.22+(a-.5)*.20+(grain-.5)*.22,0,1);
    let k=1;
    while(t>ramp[k][0])k++;
    const lo=ramp[k-1],hi=ramp[k],w=(t-lo[0])/(hi[0]-lo[0]);
    const luster=(random(i,j)-.5)*9+(random(7,j)-.5)*3;
    const shade=isMarble ? .46+tone*.94+veins*.27 : 1;
    const index=(j*width+i)*4;
    for(let c=0;c<3;c++)pixels.data[index+c]=mix(lo[c+1],hi[c+1],w)*shade+luster;
    pixels.data[index+3]=255;
  }
  ctx.putImageData(pixels,0,0);
}

export function createButterflyFinish({insert,spine,flat,grind,edge,steelGrain}){
  const paints={
    steel:[0x879daf,steelGrain],
    freehand:[0x603dac,null,freehand],
    emerald:[0x5ccde4,null,ctx=>mineral(ctx,false)],
    marble:[0xc32712,null,ctx=>mineral(ctx,true)]
  };
  let current;
  return id=>{
    if(!Object.hasOwn(paints,id))id='steel';
    if(current===id)return;
    current=id;
    const spec=paints[id],steel=id==='steel',ink=id==='freehand';
    insert.color.setHex(spec[0]);
    const map=spec[1]??=coating(spec[2]);
    for(const [mat,tint,metal,rough] of [
      [spine,0xbed0e0,.77,.19],[flat,0x99aec0,.62,.27],[grind,0xe7f2fb,.56,.18],[edge,0xffffff,.82,.12]
    ]){
      const bare=mat===edge;
      mat.map=bare?steelGrain:map;
      mat.metalness=(steel||bare) ? .84 : ink ? metal*.66 : metal;
      mat.roughness=rough+(ink ? .08 : 0);
      mat.color.setHex(steel?tint:bare?0xd2d9e5:mat===flat?0xc7cce8:0xffffff);
      mat.envMapIntensity=steel||bare?1.48:1.12;
      mat.needsUpdate=true;
    }
  };
}
