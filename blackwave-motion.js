import {kunaiContactTime as contactTimes} from './kunai-timing.js?v=1';

const tau=Math.PI*2, period=.312;
const fastPeriod=.216, ramp=10/(1/period+1/fastPeriod);
const inspectEnd=.205+5*period+ramp+5*fastPeriod;
const mix=(a,b,u)=>a+(b-a)*u;
function ease(t,a,b){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
// Grip centre in camera space, hand roll, blade azimuth, depth angle,
// inclination of the spin plane, finger extension, palm lift, chain payout,
// trail strength and wrist twist.
const rest=[
  [-.226,-.149,-.661,.4,.405,.43,-.14,0,0,0,0,0],
  [.211,-.122,-.625,-2.16,-2.085,.78,.07,0,0,0,0,0]
];
const crossed=[
  [.27,-.091,-.725,.1,.12,0,-1.04,1,.033,0,1,0],
  [-.196,-.078,-.608,-3.2,-.16,0,1.17,1,.091,0,1,0]
];
const display=[
  [-.162,-.167,-.491,.08,.035,-.08,.1,0,0,0,0,0],
  [.292,-.14,-.59,-2.65,-1.98,.05,.12,0,.014,.14,1,0]
];
function blend(out,a,b,u){
  for(let j=0;j<out.length;j++)out[j]=mix(a[j],b[j],u);
}
function draw(p,i,t){
  const c=crossed[i], sign=i?1:-1;
  const reach=ease(t,0,.145), catchUp=ease(t,.405,.586);
  blend(p,c,rest[i],catchUp);
  p[0]*=.36+.64*reach;
  p[1]-=.34*(1-reach)+.076*Math.sin(catchUp*Math.PI);
  // Two palm rolls. Keep the rotation unwrapped until the blade is caught.
  const u=Math.min(1,t/.514);
  p[4]+=sign*tau*(2*(u-1)-.11*Math.sin(tau*u));
  p[10]*=ease(t,.052,.137);
  p[1]+=.016*Math.sin(Math.PI*ease(t,.575,.73));
}
// Integrate the recorded change of tempo rather than stepping the angular
// speed on the beat. R uses the steady portion only.
function turns(t,long){
  const u=t-.205;
  if(!long||u<5*period)return u/period;
  const v=u-5*period;
  if(v>=ramp)return 10+(v-ramp)/fastPeriod;
  return 5+v/period+.5*v*v/ramp*(1/fastPeriod-1/period);
}
function wheel(p,i,t,end,long){
  const enter=ease(t,0,.205),exit=ease(t,end,end+.222);
  const show=enter*(1-exit);
  blend(p,rest[i],display[i],show);
  // Decelerate through the final arc, ending on a whole turn.
  const runOut=Math.max(0,t-end);
  const angle=tau*(turns(t,long)-(.111+runOut*runOut/.444)/(long?fastPeriod:period));
  if(i){
    p[0]+=.014*Math.cos(angle-.58)*show;
    p[1]+=.017*Math.sin(angle-.58)*show;
    p[3]+=.16*Math.sin(angle)*show;
    p[4]+=angle+tau*(1-enter);
    p[5]+=(.12*Math.sin(angle+.5)-.24)*show;
    p[7]=.52*Math.sin(Math.PI*show);
    p[9]*=.94+.06*Math.cos(angle);
    p[10]*=ease(t,.095,.24);
  }else{
    p[1]+=.005*Math.sin(angle*.5)*show;
    p[6]+=.19*Math.sin(t*3.4)*show;
  }
}
function heavyStrike(p,i,t,impact){
  // The recording holds the far shoulder for a beat before the chain
  // comes back over the hand. Compress that recovery to the game's cooldown.
  const hit=contactTimes.heavy;
  const wind=ease(t,0,hit-.052),cut=ease(t,hit-.052,hit+.061);
  const pull=ease(t,.32,.595),settle=ease(t,.565,.758);
  if(!i){
    const tuck=wind*(1-ease(t,.405,.67));
    p[0]-=.16*tuck;p[1]-=.27*tuck;
    return;
  }
  const held=wind*(1-pull),whip=Math.sin(Math.PI*ease(t,.386,.73));
  p[0]=mix(p[0],mix(.406,-.395,cut),held)+.083*whip;
  p[1]=mix(p[1],mix(-.308,.012,cut),held)-.141*Math.sin(Math.PI*pull)+.064*whip;
  p[2]+=.041*held+.026*impact;
  p[3]=mix(p[3],-2.45,held);
  p[4]+=2.86*held+tau*ease(t,.397,.716);
  p[5]+=.28*held-.84*whip;
  p[7]=.48*whip;
  p[9]=.111*whip;
  p[10]=ease(t,.083,.145)*(1-ease(t,.225,.323))+.87*whip;
  p[11]=2.84*wind*(1-ease(t,.343,.54));
  p[1]+=.013*Math.sin(Math.PI*settle);
}
function strike(p,i,t,back,impact){
  const hit=contactTimes.light;
  const wind=ease(t,0,hit*.52), through=ease(t,hit*.48,hit*1.55);
  const recover=ease(t,hit*1.64,.344);
  const drive=(1-recover)*wind;
  const dir=i?1:-1;
  const lead=i!==Number(back);
  if(!lead){
    p[0]+=dir*.078*drive;p[1]-=.086*drive;p[2]-=.041*drive;
    return;
  }
  const arc=.35;
  const side=dir*mix(arc,-arc*.73,through);
  const height=mix(-.188,-.065,through);
  p[0]=mix(p[0],side,drive);
  p[1]=mix(p[1],height,drive)-.056*Math.sin(recover*Math.PI);
  p[2]+=(-.02+impact*.036)*drive;
  p[3]=mix(p[3],i?-2.44:-.17,drive);
  p[4]=mix(p[4],i?mix(-4.88,-2.94,through):mix(1.34,-.2,through),drive);
  p[5]=mix(p[5],.12,drive);
  p[6]+=dir*drive*.18;
  p[9]=.082*drive;
  p[10]=ease(t,hit*.35,hit*.85)*(1-ease(t,hit*1.46,hit*2.05));
}

export function createWaveMotion(play=()=>{}){
  const pose=rest.map(a=>a.slice()),from=rest.map(a=>a.slice());
  let action='hidden',time=0,blendTime=0,lastSwing=1,reverse=false,back=false;
  let hitAt=0,hitFrame=false,skip=0,impact=0,kick=0;
  let end=0,nextBeat=0,queued=false,inspect=false;
  function begin(name,duration){
    for(let i=0;i<2;i++)from[i]=pose[i].slice();
    action=name;time=0;blendTime=duration;queued=false;
    skip=hitAt=0;hitFrame=false;
  }
  function reset(){
    begin('hidden',0);
    reverse=false;lastSwing=1;impact=kick=0;
  }
  function startDraw(blendTime){
    begin('draw',blendTime);
    if(!blendTime){draw(pose[0],0,0);draw(pose[1],1,0);}
    play('waveDraw',.67);
  }
  function startWheel(long){
    if(action==='hidden'||hitAt||hitFrame)return false;
    if(action==='wheel'&&time<end){
      // Repeated inputs reserve at most one additional revolution.
      queued=true;return false;
    }
    begin('wheel',.103);
    inspect=long;end=long?inspectEnd:.205+2*period;nextBeat=0;
    return true;
  }
  function update(dt){
    if(action==='hidden')return;
    const before=time;
    const step=hitFrame?0:Math.max(0,dt-skip);
    skip=0;hitFrame=false;
    time=hitAt?Math.min(time+step,hitAt-1e-7):time+step;
    lastSwing+=dt;impact*=Math.exp(-17*step);kick*=Math.exp(-18*step);
    const crossedAt=t=>before<t&&time>=t;
    let done=false;
    if(action==='draw'){
      if(crossedAt(.483))play('waveCatch',.74);
      done=time>=.73;
    }else if(action==='wheel'){
      if(crossedAt(.03))play('waveStart',.29);
      if(queued&&time>=end-.08){end+=inspect?fastPeriod:period;queued=false;}
      if(turns(time,inspect)>=nextBeat&&nextBeat<turns(end,inspect)-.001){
        play('waveSpin',.29);nextBeat++;
      }
      if(inspect&&time>=end+.16){
        begin('draw',.128);
        play('waveDraw',.61);
      }else{
        if(!inspect&&crossedAt(end+.096))play('waveCatch',.6);
        done=time>=end+.222;
      }
    }else if(action==='light'||action==='heavy'){
      if(action==='heavy'&&crossedAt(.053))play('waveHeavyAir',.96);
      if(action==='heavy'&&crossedAt(.375))play('waveReturn',.35);
      done=time>=(action==='heavy'?.758:.344);
    }
    if(done)action='idle';
    for(let i=0;i<2;i++){
      const p=pose[i];
      for(let j=0;j<p.length;j++)p[j]=rest[i][j];
      if(action==='draw')draw(p,i,time);
      if(action==='wheel')wheel(p,i,time,end,inspect);
      if(action==='light')strike(p,i,time,back,impact);
      if(action==='heavy')heavyStrike(p,i,time,impact);
      if(time<blendTime){
        // Take the short arc out of a partially completed spin on interruption.
        if(before===0||time===0)from[i][4]+=tau*Math.round((p[4]-from[i][4])/tau);
        blend(p,from[i],p,ease(time,0,blendTime));
      }
    }
  }
  return {
    pose,update,reset,holster:reset,
    get visible(){return action!=='hidden';},
    get action(){return action;},get time(){return time;},
    get camKick(){return kick;},
    equip(){reset();startDraw(0);},
    redraw(beforeDraw){
      // Coalesce wheel ticks without restarting the catch or cancelling a hit.
      if(action!=='idle'&&action!=='wheel')return false;
      beforeDraw?.();
      startDraw(.105);
      return true;
    },
    inspect:()=>startWheel(true),fidget:()=>startWheel(false),
    attack(kind,frameTime=0){
      const heavy=kind==='heavy';
      back=!heavy&&reverse&&lastSwing<.85;
      reverse=!heavy&&!back;lastSwing=0;
      begin(heavy?'heavy':'light',heavy?.096:.058);
      hitAt=heavy?contactTimes.heavy:contactTimes.light;skip=frameTime;
      if(!heavy)play(back?'waveSlash':'waveLightAir',.81);
    },
    contact(kind){
      if(!hitAt)return;
      time=hitAt;hitAt=0;hitFrame=true;
      impact=kind==='wall'?1:kind==='flesh'?.55:0;
      kick=(back?-1:1)*((action==='heavy'?1.18:.56)+impact*.47);
    }
  };
}
