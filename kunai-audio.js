// Layered Kunai foley: real WAV transients + crystalline steel ring-spin & razor air-whip synthesis.
export const kunaiLayers={
  kunaiUnsheath:{asset:'swish',offset:.026,mix:.44},
  kunaiSpin:{asset:'swish',offset:.030,mix:.52},
  kunaiWhip:{asset:'swish',offset:.032,mix:.58},
  kunaiCatch:{asset:'latch',offset:.044,mix:.58},
  kunaiSheen:{asset:'swish',offset:.012,mix:.14},
  kunaiLightAir:{asset:'swish',offset:.034,mix:.54},
  kunaiHeavyAir:{asset:'swish',offset:.032,mix:.64}
};

export const kunaiSounds={
  kunaiUnsheath:[.095,.46,.14,195,72,3420,.16,52,.012],
  kunaiSpin:[.118,.48,.12,188,66,3880,.18,46,.022],
  kunaiWhip:[.108,.44,.14,176,62,3240,.14,54,.020],
  kunaiCatch:[.112,.28,.30,152,48,3120,.26,56,0],
  kunaiSheen:[.230,.10,.05,140,76,3960,.09,18,.044],
  kunaiCloth:[.115,.046,.14,126,76,0,0,0,.030],
  kunaiLightAir:[.106,.44,.18,158,64,0,0,0,.032],
  kunaiHeavyAir:[.148,.36,.34,116,48,0,0,0,.038],
  kunaiFlesh:[.122,.24,.40,118,52,780,.08,108,0],
  kunaiWood:[.112,.16,.36,340,62,940,.14,88,0],
  kunaiStone:[.116,.36,.20,305,68,1540,.08,118,0],
  kunaiMetal:[.185,.30,.14,380,62,2760,.32,28,0]
};

export function kunaiSample(kind,head,sampleRate,sound=kunaiSounds[kind]){
  const [duration,high,body,bass,damping,ring,ringLevel,ringDamping,swellAt]=sound;
  const tau=2*Math.PI;
  const lowAlpha=1-Math.exp(-tau*980/sampleRate);
  const midAlpha=1-Math.exp(-tau*2950/sampleRate);
  const centerAlpha=1-Math.exp(-tau*6400/sampleRate);
  let seed=8317+kind.charCodeAt(5)*19+(kind.charCodeAt(6)||0)*37,low=0,mid=0,center=0;
  return (t)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    low+=lowAlpha*(noise-low);
    mid+=midAlpha*(noise-mid);
    center+=centerAlpha*(noise-center);
    const bandMid=mid-low,bandHigh=center-mid,airBand=center-low;
    if(kind==='kunaiUnsheath'){
      // Snappy shinobi draw: crisp steel shimmer + finger-ring glint
      const u=Math.min(1,t/duration);
      const env=Math.sin(Math.PI*u)**1.35;
      const peak=Math.exp(-(((t-.012)/.013)**2));
      const cut=(bandMid*.34+bandHigh*.40)*(.22*env+1.06*peak);
      const snap=.12*Math.sin(tau*198*t)*Math.exp(-72*t);
      const chime=.14*Math.exp(-48*t)*(Math.sin(tau*3420*t)+.48*Math.sin(tau*5280*t)+.22*Math.sin(tau*7140*t))*(.42+.58*peak);
      return Math.max(-.94,Math.min(.94,cut+snap+chime));
    }
    if(kind==='kunaiSpin'||kind==='kunaiWhip'){
      // High-velocity cyclone ring spin: dual wind pulse + delicate metallic ring whistle
      const u=Math.min(1,t/duration);
      const spin=kind==='kunaiSpin';
      const env=Math.sin(Math.PI*u)**1.4;
      const peak=Math.exp(-(((t-(spin?.024:.020))/(spin?.020:.017))**2));
      const air=(bandMid*(spin?.28:.34)+bandHigh*(spin?.44:.38))*(.30*env+1.04*peak);
      const f0=spin?3860:3240;
      const ringSing=(spin?.13:.105)*Math.exp(-42*t)*(Math.sin(tau*f0*t)+.44*Math.sin(tau*f0*1.49*t)+.20*Math.sin(tau*f0*2.18*t))*(.45+.55*peak);
      return Math.max(-.94,Math.min(.94,air+ringSing));
    }
    if(kind==='kunaiCatch'){
      // Crisp pommel-ring stop click + taut gloved finger catch
      const click=Math.exp(-310*t)*(.28*(noise-low)+.26*Math.sin(tau*3120*t)+.15*Math.sin(tau*4960*t));
      const dtPalm=t-.009;
      const palm=dtPalm>0?.34*Math.sin(tau*(152*dtPalm+.48*(1-Math.exp(-62*dtPalm))))*Math.exp(-44*dtPalm):0;
      const leather=dtPalm>0?.14*low*Math.exp(-105*dtPalm):0;
      return Math.max(-.94,Math.min(.94,click+palm+leather));
    }
    if(kind==='kunaiSheen'){
      const breath=Math.sin(Math.PI*Math.min(1,t/duration))**2;
      const air=.10*airBand*breath+.04*low*breath;
      const gleam=(.078*Math.sin(tau*3960*t)+.042*Math.sin(tau*5920*t)+.020*Math.sin(tau*7840*t))*breath;
      return Math.max(-.85,Math.min(.85,air+gleam));
    }
    if(kind==='kunaiLightAir'||kind==='kunaiHeavyAir'){
      const u=Math.min(1,t/duration);
      const heavy=kind==='kunaiHeavyAir';
      const peakT=heavy?.040:.030;
      const env=Math.sin(Math.PI*u)**1.45;
      const whip=Math.exp(-(((t-peakT)/(heavy?.028:.020))**2));
      const air=(bandMid*(heavy?.38:.30)+bandHigh*(heavy?.34:.44))*(.34*env+.98*whip);
      const subPush=(heavy?.30:.16)*low*(env+whip*.76)+(heavy?.22:.11)*Math.sin(tau*(heavy?112:162)*(t+.004*(1-Math.exp(-48*t))))*Math.exp(-(heavy?32:52)*t);
      const razor=(heavy?.11:.09)*Math.sin(tau*(heavy?2420:3260)*t)*Math.exp(-56*t)*whip;
      return Math.max(-.94,Math.min(.94,air+subPush+razor));
    }
    if(kind==='kunaiFlesh'){
      const sub=.48*Math.sin(tau*(118*t+.64*(1-Math.exp(-56*t))))*Math.exp(-38*t);
      const tear=(bandMid*.46+bandHigh*.28)*Math.exp(-66*t)+.24*low*Math.exp(-48*t);
      const bite=.24*(noise-mid)*Math.exp(-210*t);
      const headCrack=head?(.22*Math.sin(tau*1680*t)+.14*Math.sin(tau*3240*t))*Math.exp(-92*t):0;
      return Math.max(-.95,Math.min(.95,sub+tear+bite+headCrack));
    }
    if(kind==='kunaiMetal'){
      const crack=.34*(noise-low)*Math.exp(-195*t)+.20*Math.sin(tau*360*t)*Math.exp(-62*t);
      const clang=Math.exp(-24*t)*(.25*Math.sin(tau*2760*t)+.18*Math.sin(tau*4190*t)+.12*Math.sin(tau*6140*t));
      const scrape=.14*bandHigh*Math.exp(-46*t);
      return Math.max(-.95,Math.min(.95,crack+clang+scrape));
    }
    const breath=swellAt?Math.sin(Math.PI*Math.min(1,t/duration))**2:Math.exp(-t*155);
    const pulse=swellAt?Math.exp(-(((t-swellAt)/.024)**2)):0;
    const air=airBand*high*(.47*breath+.89*pulse)+low*body*(breath+pulse*.75);
    const thud=(swellAt?.30:.90)*body*Math.sin(tau*bass*(t+.003*(1-Math.exp(-66*t))))*Math.exp(-damping*t);
    const bell=ringLevel*Math.exp(-ringDamping*t)*(Math.sin(tau*ring*t)+.42*Math.sin(tau*ring*1.48*t)+.24*Math.sin(tau*ring*2.15*t));
    const accent=head?.10*Math.sin(tau*1620*t)*Math.exp(-115*t):0;
    return Math.max(-.94,Math.min(.94,air+thud+bell+accent));
  };
}
