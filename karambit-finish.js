import * as T from './three.module.js';

function lattice(x,y){
  const a=Math.imul(x,1597334677)^Math.imul(y,3812015901);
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

// Pigment, mineral seams and fine grain for the emerald Gamma finish.
function emeraldTexture(){
  const width=256,height=512,data=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/(width-1),v=y/(height-1);
    const w1=noise(u*2.6+3.1,v*5.4+1.7),w2=noise(u*4.1+9.3,v*3.2+6.8);
    const px=u+w2*.36,py=v+w1*.24;
    const smoke=noise(px*3.2+2.4,py*6.5+4.1)*.58+noise(px*6.8+8.1,py*12.4+3.2)*.29+noise(px*14.0,py*22.0)*.13;
    const wave=Math.sin(px*18.0+py*5.2+smoke*5.8);
    const ribbon=Math.sin(px*44.0-py*9.0+noise(px*5.2,py*9.8)*6.8);
    const pigment=T.MathUtils.clamp(.46+.24*wave+.42*(smoke-.5)+.09*ribbon,0,1);
    const vein=Math.max(0,1-Math.abs(ribbon)*2.4)**2*Math.max(0,1-Math.abs(wave-.18)*1.25);
    const grit=noise(x*.65+19.0,y*.06+7.0);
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

// Shared GLB blade + tail-ring steel mask (leaves the textured dark polymer handle intact).
const STEEL_MASK_GLSL=`
  vec2 kp=kLocal.xy;
  float steel=max(smoothstep(.069,.076,kp.x+.30*(kp.y+.022)),
                  1.0-smoothstep(.008,.014,kp.x-.23*kp.y));
  float bevel=smoothstep(.16,.72,1.0-kFace);
`;

export function emeraldMaterial(original){
  const material=new T.MeshPhysicalMaterial({
    map:original.map,roughness:.24,metalness:.56,
    clearcoat:1,clearcoatRoughness:.07,iridescence:.36,iridescenceIOR:1.33,
    side:T.DoubleSide,envMapIntensity:1.38
  });
  material.name='Gamma Doppler';
  material.customProgramCacheKey=()=>'karambit-gamma-v5';
  const flow=emeraldTexture();
  const palette=[0x001c12,0x005d32,0x00d959,0x18fc66].map(hex=>new T.Color(hex));
  material.onBeforeCompile=shader=>{
    shader.uniforms.emeraldFlow={value:flow};
    shader.uniforms.emeraldPalette={value:palette};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 kLocal; varying float kFace;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nkLocal = position; kFace = abs(normal.z);');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`
        #include <common>
        varying vec3 kLocal; varying float kFace;
        uniform sampler2D emeraldFlow;
        uniform vec3 emeraldPalette[4];
      `)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        ${STEEL_MASK_GLSL}
        // Bend the mineral layers around the hook. The source lacquer's
        // luminance retains the fine marbling without carrying its red hue.
        float arc=clamp((kp.x-.071)*13.0,0.0,1.0);
        // Inner cutting arc fitted to the mounted blade, in metres.
        float radius=length(kp-vec2(.0853,.0572));
        float grind=(1.0-smoothstep(.067,.071,radius))*smoothstep(.076,.084,kp.x);
        vec2 coords=vec2(kp.x*8.1+kp.y*3.6-.44,(radius-.067)*16.0+.25);
        vec3 layers=texture2D(emeraldFlow,coords).rgb;
        vec3 fleck=texture2D(emeraldFlow,coords*2.63+vec2(.23,.71)).rgb;
        float source=max(diffuseColor.r,diffuseColor.b);
        float band=sin(arc*10.0+radius*135.0+2.4*layers.r);
        float mineral=.61*layers.r+.18*fleck.r+.16*source+.105*band+.08*arc+.085;
        vec3 pigment=mix(emeraldPalette[0],emeraldPalette[1],smoothstep(.12,.50,mineral));
        pigment=mix(pigment,emeraldPalette[2],smoothstep(.42,.85,mineral));
        pigment=mix(pigment,emeraldPalette[3],.28*layers.g+.16*fleck.g+.14*bevel+.15*grind);
        // Keep the moulded grip and screws, separating satin hardware from rubber.
        float plate=smoothstep(.12,.43,diffuseColor.g)*(1.0-steel);
        vec3 grip=diffuseColor.g*mix(vec3(.39,.44,.45),vec3(.54,.69,.65),plate);
        diffuseColor.rgb=mix(grip,pigment*mix(.92,1.08,layers.b),steel);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float bladeRough=mix(.08,.18,layers.b*.55+(1.0-layers.r)*.45)-bevel*.04;
        roughnessFactor=mix(.78-.47*plate,max(.06,bladeRough),steel);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=mix(.06+.58*plate,.84,steel);
      `)
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoat=steel;
        material.clearcoatRoughness=.06;
        material.iridescence=.035*steel;
        material.iridescenceThickness=mix(220.0,380.0,layers.r);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 halfDir=normalize(normalize(vViewPosition)+vec3(.18,.52,.83));
        float gleam=pow(max(0.0,dot(normal,halfDir)),58.0);
        // A narrow reflection moves across the bevel as the wrist rolls.
        float glint=pow(max(0.0,dot(normal,normalize(vec3(-.08,-.2,1.0)))),12.0);
        // Filter broad reflections through the emerald lacquer. Reserve the
        // near-white glint for a narrow strip on the moving cutting edge.
        vec3 lacquer=outgoingLight*(.025+.975*sqrt(pigment))+pigment*(.54+glint*.29);
        float sweep=1.0-smoothstep(.0006,.006,abs(kp.x+.58*kp.y-.093+normal.x*.039));
        lacquer+=pigment*(.74*sweep*glint+.61*gleam);
        lacquer+=sweep*glint*vec3(.05,.43,.14);
        lacquer+=grind*(.13+.48*glint)*vec3(.035,.89,.25);
        lacquer+=gleam*(.07+.5*grind+.21*bevel)*vec3(.53,1.0,.68);
        outgoingLight=mix(outgoingLight,lacquer,steel);
        #include <opaque_fragment>
      `)
      .replace('#include <colorspace_fragment>',`
        // AgX desaturates the bright face. Restore the emerald hue in
        // display-linear space while leaving the thin edge glint intact.
        float enamel=steel*(1.0-grind*(.18+.50*gleam));
        gl_FragColor.rgb*=mix(vec3(1.0),vec3(.085,1.0,.60),enamel);
        #include <colorspace_fragment>
      `);
  };
  return material;
}

// Vibrant CS2 Case Hardened (blue gem + violet edge + warm gold) on the GLB blade and tail ring.
export function caseHardenedMaterial(original){
  const material=new T.MeshPhysicalMaterial({
    map:original.map,roughness:.24,metalness:.56,
    clearcoat:.82,clearcoatRoughness:.09,iridescence:.28,iridescenceIOR:1.35,
    side:T.DoubleSide,envMapIntensity:1.38
  });
  material.name='Case hardened steel';
  material.customProgramCacheKey=()=>'karambit-case-hardened-v3';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 kLocal; varying float kFace;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nkLocal = position; kFace = abs(normal.z);');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`
        #include <common>
        varying vec3 kLocal; varying float kFace;
        float temperHash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * .1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float temperNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f*f*(3.0-2.0*f);
          return mix(mix(temperHash(i),temperHash(i+vec2(1,0)),f.x),
                     mix(temperHash(i+vec2(0,1)),temperHash(i+vec2(1,1)),f.x),f.y);
        }`)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        ${STEEL_MASK_GLSL}
        vec2 q=kp*vec2(88.0,136.0)+vec2(5.4,9.8);
        q+=vec2(temperNoise(q*1.12+3.4),temperNoise(q*1.28+9.7))*.92;
        float oxide=.66*temperNoise(q)+.24*temperNoise(q*2.45)+.10*temperNoise(q*5.2);
        float grain=temperNoise(kp*vec2(170.0,5200.0)+25.0);
        // Blue gem -> cyan-sky -> royal violet border -> rich amber-gold -> pale gold highlight
        vec3 deepBlue=vec3(.025,.095,.46);
        vec3 skyBlue=vec3(.09,.56,.92);
        vec3 violet=vec3(.34,.08,.48);
        vec3 amber=vec3(.78,.42,.05);
        vec3 paleGold=vec3(.96,.84,.38);
        vec3 tempered=mix(deepBlue,skyBlue,smoothstep(.20,.50,oxide));
        tempered=mix(tempered,violet,smoothstep(.48,.58,oxide)*.85);
        tempered=mix(tempered,amber,smoothstep(.57,.69,oxide));
        tempered=mix(tempered,paleGold,smoothstep(.70,.84,oxide));
        tempered=mix(tempered,vec3(.76,.88,.98),bevel*.34);
        vec3 grip=diffuseColor.rgb*.82;
        diffuseColor.rgb=mix(grip,tempered*(.95+.08*grain),steel);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.78,.17+(grain-.5)*.06-bevel*.06,steel);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=mix(.08,.85,steel);
      `)
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoat=.82*steel;
        material.clearcoatRoughness=.09;
        material.iridescence=.28*steel;
        material.iridescenceThickness=mix(180.0,360.0,oxide);
      `);
  };
  return material;
}
