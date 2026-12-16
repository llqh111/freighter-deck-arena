import {fixedBladeKeyframe as kf} from './bayonet-motion.js?v=14';
import {kunaiContactTime} from './kunai-timing.js?v=1';

const TAU=Math.PI*2;
const guard=[.01,-.095,0];
const tilt=[-.73,-.23,-.325];
// The index is the wrist-space origin. Spin around the visible face normal,
// keeping the thumb and the rest of the hand clear of the counterweight.
function frame(t,pos,rot,angle,open,support,cue='',volume=.8,kick=0){
  return kf(t,pos,rot,[0,0,angle],{open,sup:support,kick},cue,volume);
}
const rest=(t,angle=0)=>frame(t,guard,tilt,angle,0,0);
const idle=rest(0);

function catchFrames(t,angle){
  return [
    frame(t,[.002,-.107,.006],[-.81,-.28,-.39],angle,0,0,'kunaiCatch',.97,.68),
    frame(t+.073,[.013,-.09,-.005],[-.67,-.23,-.29],angle,0,0,'',0,-.16),
    rest(t+.19,angle)
  ];
}

const equip=[
  frame(0,[.414,-.276,.012],[.14,-.4,.25],-1.58,.38,1,'kunaiUnsheath',.92),
  frame(.092,[.304,-.091,-.03],[.04,-.24,.08],-1.05,.88,1),
  frame(.21,[.248,-.052,-.032],[-.04,-.12,0],1.44,1,.94),
  frame(.338,[.143,-.038,-.05],[.14,-.26,.13],4.27,1,.55),
  frame(.407,[.048,-.066,-.031],[-.08,-.31,-.11],5.85,.57,.16),
  ...catchFrames(.473,TAU)
];

function flourish(turns,period,direction=1){
  const clip=[
    idle,
    frame(.088,[.119,-.139,.014],[-.55,-.46,-.12],-.28*direction,.18,.58,'kunaiCloth',.42),
    frame(.192,[.247,-.045,-.024],[.02,-.16,.02],.5*direction,1,1,'kunaiWhip',.83)
  ];
  // Keep tangents continuous across whole turns. Each pass has one audio cue.
  const end=TAU*direction*turns;
  for(let i=0;i<turns;i++){
    const a=i*TAU*direction,t=.192+i*period;
    const drift=turns>3?Math.sin(i*1.4):0;
    if(i)clip.push(frame(t,[.247+.009*drift,-.045,-.024],[.02,-.16,.02],a+.5*direction,1,1,'kunaiSpin',.82));
    clip.push(frame(t+period*.48,[.253,-.04+.007*drift,-.022],[-.09,.055,-.04],a+3.52*direction,1,1));
  }
  const t=.192+turns*period;
  clip.push(frame(t-.018,[.222,-.063,-.035],[-.12,-.27,-.03],end,.92,.88,'kunaiSpin',.74),
    frame(t+.096,[.127,-.105,-.062],[-.5,-.89,.04],end+.43*direction,.57,.47),
    ...catchFrames(t+.215,end));
  return clip;
}

// Bring the point across the reticle on the existing simulation contact frame.
function cut(reverse){
  const start=reverse?[-.18,-.123,.01]:[.258,-.118,.012];
  const cross=reverse?[-.131,-.096,-.082]:[.137,-.084,-.084];
  const follow=reverse?[.234,-.093,-.035]:[-.215,-.118,-.028];
  return [
    idle,
    frame(.037,start,[-.32,-.42,reverse?.13:-.14],reverse?-2.88:.08,.16,.54,'kunaiLightAir',.91),
    frame(kunaiContactTime.light,cross,[-.12,-.31,reverse?.49:-.53],reverse?-3.04:0,0,.84,'',0,.72),
    frame(.152,follow,[-.32,-.7,reverse?.08:-.14],reverse?-4.54:.12,.42,.94),
    frame(.23,reverse?[.142,-.123,-.026]:[-.066,-.14,-.02],[-.24,-.33,.06],reverse?-5.92:-.35,.48,.51),
    rest(.342,reverse?-TAU:0)
  ];
}

const inspect=flourish(26,.319);
export const kunaiMotionProfile={
  idle,contactTime:kunaiContactTime,catchCue:'kunaiCatch',catchTimes:{equip:.473},
  fidgetLoop:{start:.192,period:.26,cue:'kunaiSpin'},
  trailStrength:1.2,spinTrailMax:1,
  clips:{
    equip,
    holster:[idle,frame(.12,[.164,-.389,.024],[-.25,-.63,-.33],.35,.25,1)],
    inspect,rareInspect:inspect,
    fidget1:flourish(2,.26),fidget2:flourish(2,.26,-1),fidget3:flourish(3,.26),
    light:cut(false),backhand:cut(true),
    heavy:[
      idle,
      frame(.08,[.246,-.153,.067],[-.17,-.54,-.33],-.11,.14,.71),
      frame(.116,[.193,-.111,.029],[-.13,-.73,-.46],-.08,0,.8,'kunaiHeavyAir',.97),
      frame(kunaiContactTime.heavy,[.082,-.052,-.222],[-.11,-1.07,-.29],0,0,.94,'',0,1.1),
      frame(.237,[.059,-.056,-.239],[-.15,-1.18,-.26],.02,0,.99,'',0,-.2),
      frame(.346,[.189,-.114,-.083],[-.22,-.67,-.16],.28,.51,1,'kunaiWhip',.71),
      frame(.49,[.194,-.083,-.029],[.05,-.14,.04],3.88,1,.87),
      frame(.56,[.085,-.067,-.022],[-.08,-.25,-.08],5.74,.68,.33),
      ...catchFrames(.607,TAU)
    ]
  }
};
