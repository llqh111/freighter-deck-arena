import * as T from './three.module.js';

const finishes={
  blue:{colors:[0x080443,0x1716b8,0x264eff,0x977aff],shift:.00,trail:0x72bfff},
  green:{twoTone:true,colors:[0x00383e,0x00ab79,0x16ffca,0x74faff],shift:.20,trail:0x68f2a6},
  red:{colors:[0x310213,0xb00020,0xff2225,0xff8959],shift:.39,trail:0xff7970}
};

function lattice(x,y){
  const a=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  return ((Math.imul(a^(a>>>16),2246822519)>>>0)/4294967295);
}
function noise(x,y){
  const ix=Math.floor(x),iy=Math.floor(y);
  let u=x-ix,v=y-iy;
  u=u*u*(3-2*u);v=v*v*(3-2*v);
  const low=T.MathUtils.lerp(lattice(ix,iy),lattice(ix+1,iy),u);
  const high=T.MathUtils.lerp(lattice(ix,iy+1),lattice(ix+1,iy+1),u);
  return T.MathUtils.lerp(low,high,v);
}

function flowTexture(){
  const width=192,height=384,data=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/(width-1),v=y/(height-1);
    const a=noise(u*3.1+2.8,v*4.5+.37),b=noise(u*4.2+7.0,v*3.7+9.2);
    const px=u+b*.38,py=v+a*.24;
    const cloud=noise(px*3.7+5,py*5.7+4);
    const twist=Math.sin(py*18+px*8.5+cloud*4.9);
    const ripple=Math.sin(py*49+px*15+noise(px*5.7,py*9)*9.0);
    const pigment=T.MathUtils.clamp(.48+.27*twist+.36*(cloud-.5)+.08*ripple,0,1);
    const vein=Math.max(0,1-Math.abs(ripple)*2.9)**2*Math.max(0,1-Math.abs(twist+.09)*1.25);
    const grit=noise(x*.67+27,y*.062+2);
    const i=(y*width+x)*4;
    data[i]=pigment*255;
    data[i+1]=vein*255;
    data[i+2]=grit*255;
    data[i+3]=255;
  }
  const map=new T.DataTexture(data,width,height);
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function installM9Finish(material){
  const uniforms={
    m9Flow:{value:flowTexture()},
    m9Active:{value:0},
    m9Factory:{value:1},
    m9Shift:{value:0},
    m9TwoTone:{value:0},
    m9Palette:{value:finishes.blue.colors.map(hex=>new T.Color(hex))}
  };
  material.customProgramCacheKey=()=> 'deckfire-m9-flow-v5';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 m9Local; varying float m9Face;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nm9Local = position; m9Face = abs(normal.y);');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`
        #include <common>
        varying vec3 m9Local; varying float m9Face;
        uniform sampler2D m9Flow;
        uniform float m9Active;
        uniform float m9Factory;
        uniform float m9Shift;
        uniform float m9TwoTone;
        uniform vec3 m9Palette[4];
      `)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        // Local coordinates keep the pattern on the metal as the knife rolls.
        float lengthwise = -m9Local.z;
        float bladeMask = smoothstep(.035,.041,lengthwise);
        float m9Blade = m9Active * bladeMask;
        vec3 m9Layers = vec3(0.0);
        float factorySteel = m9Factory * bladeMask;
        float fittings = 0.0;
        float polish = 0.0;
        float brush = .5;
        vec3 marble = vec3(0.0);
        if (m9Factory > 0.0) {
          float along = clamp((lengthwise-.037)/.312,0.0,1.0);
          vec2 factoryUv = vec2(m9Local.x*15.5+.38,along*.86+.07);
          vec3 grain = texture2D(m9Flow,factoryUv).rgb;
          vec3 speck = texture2D(m9Flow,factoryUv*vec2(3.6,5.4)).rgb;
          brush = texture2D(m9Flow,factoryUv*vec2(2.4,.38)).b;
          // Marble Fade in the factory slot, from guard to tip. Warp only
          // the boundaries, keeping both ends gold on either blade face.
          float tint = along+(grain.r-.5)*.11+(speck.r-.5)*.055+m9Local.x*.60;
          vec3 gold = vec3(.86,.45,.006);
          vec3 blue = vec3(.008,.026,.39);
          vec3 violet = vec3(.104,.007,.36);
          vec3 scarlet = vec3(.78,.007,.003);
          marble = mix(gold,blue,smoothstep(.065,.17,tint));
          marble = mix(marble,violet,smoothstep(.31,.55,tint));
          marble = mix(marble,scarlet,smoothstep(.535,.635,tint));
          marble = mix(marble,vec3(1.0,.136,.003),smoothstep(.69,.83,tint));
          marble = mix(marble,gold,smoothstep(.79,.89,tint));
          // The geometric bevel and the milled cut-outs expose polished steel.
          float edge = smoothstep(.022,.029,m9Local.x);
          polish = max(edge,smoothstep(.055,.46,1.0-m9Face));
          marble *= .65+.36*grain.r+.24*speck.r+.17*brush+.20*grain.g;
          marble = mix(marble,sqrt(marble),polish*.32);
          float guard = 1.0-smoothstep(.008,.016,abs(lengthwise-.028));
          float pommel = 1.0-smoothstep(-.169,-.156,lengthwise);
          fittings = max(guard,pommel)*(1.0-bladeMask);
          vec3 grip = diffuseColor.rgb*vec3(.48,.52,.53);
          vec3 hardware = mix(vec3(.034,.054,.095),vec3(.025,.032,.015),guard)*(.77+.45*brush);
          diffuseColor.rgb = mix(grip,hardware,fittings);
          diffuseColor.rgb = mix(diffuseColor.rgb,marble,factorySteel);
        }
        vec3 jewel=vec3(0.0);
        if (m9Active > 0.0) {
          float along=clamp((lengthwise-.037)/.312,0.0,1.0);
          vec2 uv=vec2(m9Local.x*11.0+.46,along*1.6)+vec2(m9Shift,m9Shift*.47);
          m9Layers=texture2D(m9Flow,uv).rgb;
          vec3 fleck=texture2D(m9Flow,uv*2.85+vec2(.31,.69)).rgb;
          float depth=.64*m9Layers.r+.36*fleck.r;
          float grind=smoothstep(.002,.028,m9Local.x);
          float light=depth*.84+grind*.19+fleck.g*.16;
          jewel=mix(m9Palette[0],m9Palette[1],smoothstep(.10,.54,light));
          jewel=mix(jewel,m9Palette[2],smoothstep(.46,.94,light));
          // The green recording has a blue pool between the jade guard and mint point.
          if (m9TwoTone>0.0) {
            float band=along+.15*(depth-.5)+m9Local.x*1.8;
            float pool=smoothstep(.03,.36,band)*(1.0-smoothstep(.49,.91,band));
            jewel=mix(jewel,mix(vec3(.006,.036,.26),vec3(.012,.55,1.0),light),pool);
          }
          jewel=mix(jewel,m9Palette[3],.28*fleck.g+.22*m9Layers.g+.16*grind);
          float crossguard=smoothstep(.023,.026,lengthwise)*(1.0-smoothstep(.035,.043,lengthwise));
          vec3 handle=mix(diffuseColor.rgb*.46,m9Palette[1]*.48,crossguard);
          diffuseColor.rgb=mix(handle,jewel*mix(.91,1.07,m9Layers.b),bladeMask);
        }
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(0.14, 0.28, m9Layers.r * 0.55 + m9Layers.b * 0.45), m9Blade);
        metalnessFactor = mix(metalnessFactor, .83, m9Blade);
        roughnessFactor = mix(roughnessFactor, .68, m9Active-m9Blade);
        metalnessFactor = mix(metalnessFactor, .16, m9Active-m9Blade);
        roughnessFactor = mix(roughnessFactor,mix(.74-.44*fittings,.25-.12*polish+.11*(brush-.5),factorySteel),m9Factory);
        metalnessFactor = mix(metalnessFactor,mix(.12+.67*fittings,.87,factorySteel),m9Factory);
      `)
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoat *= m9Blade+factorySteel*.23;
        material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.20, m9Layers.g * 0.65);
        material.iridescence *= m9Blade*.35+factorySteel*.10;
        material.iridescenceThickness = mix(154.0, 340.0, m9Layers.r);
      `)
      .replace('#include <opaque_fragment>',`
        // The dark guard picks up a yellow-green reflection along its rim.
        float guardMetal=fittings*smoothstep(.0,.016,lengthwise);
        if(guardMetal>0.0){
          float rim=1.0-clamp(abs(dot(normalize(vViewPosition),normal)),0.0,1.0);
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(.44,.48,.26)+rim*rim*vec3(.12,.15,.031),guardMetal);
        }
        if(factorySteel>0.0){
          // A soft reflection travels across the face as the wrist turns.
          vec3 reflection=reflect(-normalize(vViewPosition),normal);
          float streak=1.0-smoothstep(.02,.28,abs(reflection.x+.46*reflection.y+.04));
          vec3 steel=outgoingLight*(.055+.945*sqrt(marble))+marble*.29;
          steel+=streak*(.16+.29*polish)*mix(marble,vec3(1.0),.13);
          steel+=polish*(.045+.13*streak)*mix(marble,vec3(1.0),.36);
          outgoingLight=mix(outgoingLight,steel,factorySteel);
        }
        if(m9Active>0.0){
          vec3 coat=outgoingLight*(.09+.91*sqrt(jewel))+jewel*.12;
          vec3 halfDir=normalize(normalize(vViewPosition)+vec3(-.26,.56,.79));
          float stripe=pow(max(0.0,dot(halfDir,normal)),80.0);
          outgoingLight=mix(outgoingLight,coat+stripe*mix(jewel,vec3(1.0),.39)*1.36,m9Blade);
        }
        #include <opaque_fragment>
      `);
  };
  return (id)=>{
    const preset=Object.hasOwn(finishes,id)?finishes[id]:null;
    uniforms.m9Active.value=Number(!!preset);
    uniforms.m9Factory.value=Number(id==='fade');
    if(!preset)return null;
    uniforms.m9TwoTone.value=Number(!!preset.twoTone);
    uniforms.m9Shift.value=preset.shift;
    uniforms.m9Palette.value.forEach((color,i)=>color.setHex(preset.colors[i]));
    return preset.trail;
  };
}

