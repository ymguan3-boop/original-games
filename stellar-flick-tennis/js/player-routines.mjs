import {BALL_RADIUS} from './ball-physics.mjs?v=27';
import {tossBallOffset,routinePalmPoint} from './anatomy.mjs?v=91';
// Hand-authored, cosmetic staging only. Real positions, ball and serve rules
// remain with the match. Serve preparation follows the relaxed-to-fast load
// described by USTA Player Development and Jeff Salzenstein's serve clinic:
// https://www.usta.com/en/home/improve/tips-and-instruction/national/learning-the-basics--serve.html
// https://www.youtube.com/watch?v=2LIZ7Y9AxHc
export const ENTRY_DURATION=2.42, PAT_DELAY=4.1, PAT_PERIOD=.91, PAT_COUNT=3;
const clamp=(v,low=0,high=1)=>Math.max(low,Math.min(high,v));
const smooth=v=>(v=clamp(v),v*v*(3-2*v));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,n)=>a.map(v=>v*n);
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>scale(a,1/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const plane=(a,n)=>sub(a,scale(n,dot(a,n)));
const isFirst=s=>s?.points?.every(v=>v===0)&&s?.games?.every(v=>v===0)&&!s.secondServe;
export function createPlayerRoutine(){
 let identity=null,entered=false,entryAge=0,wait=0,hold=null,lastPhase=null;
 return {
  update(s,dt){
   if(!s?.player)return null;
   if(identity!==s.player){identity=s.player;entered=false;entryAge=wait=0;hold=null;lastPhase=null;}
   const tick=clamp(Number(dt)||0,0,.1);
   const ready=s.phase==='serve'&&!s.serveMotion&&!s.aimFocus&&!s.cinematic;
   const start=ready&&isFirst(s)&&!entered;
   if(start){
    entryAge=Math.min(ENTRY_DURATION,entryAge+tick);
    if(entryAge<ENTRY_DURATION){lastPhase=s.phase;return {age:entryAge,progress:entryAge/ENTRY_DURATION};}
   }
   entered=true;
   const key=ready?[s.server,s.secondServe,s.points?.join('/'),s.games?.join('/')].join(':'):null;
   if(key!==hold||s.phase!==lastPhase)wait=0;
   if(ready)wait+=tick;
   hold=key;lastPhase=s.phase;
   return null;
  },
  forPlayer(s,i,entry){
   if(entry&&(i===0||i===1)){
    const p=entry.progress,path=.14*p+.86*smooth(p),sign=i?-1:1;
    return {kind:'entry',age:entry.age+(i?.11:0),progress:p,x:sign*.94*(1-path),z:sign*1.41*(1-path),receiving:i!==s.server};
   }
   if(s.phase==='serve'&&!s.cinematic&&!s.serveMotion&&i===s.server){
    const pat=(wait-PAT_DELAY)/PAT_PERIOD;
    return {kind:'ready',age:wait,pat:pat>=0&&pat<PAT_COUNT?pat:null};
   }
   return null;
  }
 };
}
// Serve is visually distinct from the split-step: ball forward of the left
// thigh, racket tip down to the right, left foot leading and chin tucked.
const rReady=[.42,1.03,-.21],lReady=[-.30,1.12,-.515];
const restAxis=[.46,-.858,-.23];
// Court baseline centre 11.885 m; its outer edge is 11.933 m.
export const SERVE_MARK_Z=12.55, SERVE_BASELINE_OUTER=11.933, SERVE_STANCE_YAW=-.78;
export const servePlant=(i)=>i?[.215,.097,.193]:[-.225,.097,-.185];
export const SERVE_PREP_TIME={regular:.80,signature:1.15};
// Hold the committed starting pose, make the knee/hand load readable, then
// accelerate through the toss. Keyframe .50 is still exact racket contact.
export function serveProgress(f){
 f=clamp(f);
 if(f<=.14)return 0;
 if(f<=.47)return .125*smooth((f-.14)/.33);
 const u=(f-.47)/.53;
 return .125+.375*(u*u*(2-u));
}
// Use coherent spine & relative shoulder socket translations; each arm/leg
// is then solved at constant limb length. Movement offsets are render-only.
export function routinePose(base,look,jointChain,armUp=.353,armLo=.379){
 if(!look)return base;
 const enter=look.kind==='entry',pat=look.pat??null;
 const p=enter?(look.progress??0):1;
 const wave=enter?smooth(p/.16)*(1-smooth((p-.69)/.28)):0;
 const pace=enter?smooth(p/.12)*(1-smooth((p-.82)/.18)):0;
 const cadence=2*Math.PI*(look.age??0)/1.10;
 const cycle=pat===null?0:(pat%1);
 // At each hop the ball is first held at the descending wrist, leaves at
 // phase 0.13, makes one court contact, then returns to the same hand.
 const release=.11,floor=.47,catchAt=.91;
 const press=u=>smooth(u/release)*(1-smooth((u-catchAt)/(.99-catchAt)));
 const bounce=pat===null?0:press(cycle);
 const breath=.009*Math.sin((look.age??0)*3.2);
 const torsoY=.114+Math.abs(Math.sin(cadence))*.028*pace-.050*bounce+breath;
 const hipsY=.111+Math.abs(Math.sin(cadence))*.026*pace-.029*bounce;
 const pelvis=add(base.pelvis,[.029*pace*Math.cos(cadence),hipsY,-.030]);
 const torso=add(base.torso,[pelvis[0]*.25,torsoY,.050-.021*bounce]);
 const neck=add(base.neck,[pelvis[0]*.24,torsoY+.004,.081-.034*bounce]);
 const head=add(base.head,sub(neck,base.neck));
 const facing=SERVE_STANCE_YAW*(enter?smooth((p-.71)/.29):1);
 const socket=(old)=>{
  const [x,y,z]=sub(old,base.neck),c=Math.cos(facing),s=Math.sin(facing);
  return add(neck,[c*x+s*z,y,c*z-s*x]);
 };
 const rs=socket(base.right.shoulder),ls=socket(base.left.shoulder);
 const reach=enter?[.39,.90+.028*pace*Math.sin(cadence),.071+.048*Math.cos(cadence)*pace]:rReady;
 const leftHold=[lReady[0]-.025*bounce,lReady[1]-.13*bounce,lReady[2]-.052*bounce];
 const waveGoal=[-.57-.070*Math.sin((look.age??0)*10.8),1.99+.049*Math.cos((look.age??0)*10.8),-.19];
 const readyBlend=smooth((p-.71)/.29);
 const rightWrist=enter?lerp(reach,rReady,readyBlend):reach;
 const leftWrist=enter?lerp(lerp([-.34,.94,-.03],waveGoal,wave),lReady,readyBlend):leftHold;
 const right=jointChain(rs,rightWrist,add(rs,[.44,-.39,.10]),armUp,armLo);
 const left=jointChain(ls,leftWrist,add(ls,enter?[-.46,-.12,-.08]:[-.39,-.31,.16]),armUp,armLo);
 const headAxis=enter?unit(lerp([.42,-.90,-.16],restAxis,readyBlend)):unit(restAxis);
 const faceNormal=unit(plane([.02,.18,1],headAxis));
 const legs=base.legs.map((old,i)=>{
  const k=i?1:-1,phase=cadence+i*Math.PI,forward=Math.cos(phase),lift=Math.max(0,Math.sin(phase))**1.6;
  const turn=facing*.76;
  const hip=add(pelvis,[k*.139*Math.cos(turn),0,-k*.139*Math.sin(turn)]);
  const walk=[k*(.175+.012*pace),.097+lift*.12*pace,(i?.175:-.205)+forward*.30*pace];
  const toe=enter?lerp(walk,servePlant(i),readyBlend):servePlant(i);
  const out=jointChain(hip,toe,add(hip,[k*.105-.14*Math.sin(turn),-.45,-.54]),.412,.442);
  out.pitch=-Math.sin(phase)*.13*pace;return out;
 });
 const angle=pat===null?0:Math.PI*press(cycle);
 const palm=wave>.12?unit([-1,.02,-.20]):pat!==null?[-Math.sin(angle),Math.cos(angle),0]:null;
 const pout={...base,readySupport:0,backGrip:0,pelvis,torso,neck,head,right,left,legs,headAxis,faceNormal,shoulderBank:-wave*.065,
  headYaw:wave*(.68+.055*Math.sin((look.age??0)*10.8))-.26*facing,headPitch:enter?.035*wave-.28*readyBlend:-.29-.21*bounce+.04*breath,
  headBank:wave*.075,yaw:facing-.08*(1-readyBlend)+wave*.145,pelvisTurn:facing*.76,form:look.kind,leftRoutinePalm:palm,leftPalmUp:!enter||readyBlend>.90,
 };
 if(enter){
  if(!look.receiving)return pout;
  const f=smooth((p-.74)/.26);
  if(f<=0)return pout;
  // The non-server settles into the original split-step receiving stance.
  const target=blendKinematics(pout,base,f,jointChain,armUp,armLo);
  target.readySupport=(base.readySupport??0)*f;
  target.leftRoutinePalm=null;target.leftPalmUp=false;
  return target;
 }
 const held=add(left.wrist,tossBallOffset(left,BALL_RADIUS));
 if(pat===null){pout.routineBall=held;return pout;}
 // Use constant gravity on each segment. A slightly damped rebound and
 // a descending hand meet without a teleport at the floor or the catch.
 const endpoint=[lReady[0]-.025,lReady[1]-.130,lReady[2]-.052];
 const endSocket=add(ls,[0,-.050*(1-bounce),-.034*(1-bounce)]);
 const endJoint=jointChain(endSocket,endpoint,add(endSocket,[-.39,-.31,.16]),armUp,armLo);
 const touch=add(endJoint.wrist,routinePalmPoint(sub(endJoint.wrist,endJoint.elbow),[0,-1,0],BALL_RADIUS));
 const dropped=add(left.wrist,routinePalmPoint(sub(left.wrist,left.elbow),palm,BALL_RADIUS));
 const ground=[touch[0]-.007,BALL_RADIUS,touch[2]-.021];
 const arc=(a,b,f,d)=>{const x=lerp(a,b,f);x[1]+=4.905*d*d*f*(1-f);return x;};
 if(cycle<release||cycle>=catchAt){
  const blend=smooth(Math.sin(angle*.5));
  pout.routineBall=lerp(held,dropped,blend);
 }else if(cycle<floor){
  const f=(cycle-release)/(floor-release);
  pout.routineBall=arc(touch,ground,f,PAT_PERIOD*(floor-release));
 }else{
  const f=(cycle-floor)/(catchAt-floor);
  pout.routineBall=arc(ground,touch,f,PAT_PERIOD*(catchAt-floor));
 }
 return pout;
}
export function presentedBall(pose,x,z,sign){
 const b=pose?.routineBall;
 return b?[x+sign*b[0],b[1],z+sign*b[2]]:null;
}
// The original strike/serve IK is exactly preserved after the first 16%
// of the windup. This blends from the visible idle rather than jumping at toss.
export function bridgeServe(pose,stand,jointChain,armUp=.353,armLo=.379){
 if(pose.side!=='serve'||pose.t>=.16)return pose;
 const q=smooth(pose.t/.16), result=blendKinematics(stand,pose,q,jointChain,armUp,armLo);
 // Keep the chin tracking the low left hand until the upward toss begins.
 result.headPitch=Math.min(result.headPitch,-.24*(1-smooth((pose.t-.11)/.065)));
 return {...result,readySupport:0,backGrip:0,leftPalmUp:true};
}
function blendKinematics(stand,pose,q,jointChain,armUp,armLo){
 const result={...pose};
 for(const k of ['pelvis','torso','neck','head'])result[k]=lerp(stand[k],pose[k],q);
 result.headAxis=unit(lerp(stand.headAxis,pose.headAxis,q));
 result.faceNormal=unit(plane(lerp(stand.faceNormal,pose.faceNormal,q),result.headAxis));
 for(const k of ['headPitch','headYaw','headBank','yaw','pelvisTurn','shoulderBank'])result[k]=(stand[k]??0)+((pose[k]??0)-(stand[k]??0))*q;
 for(const k of ['right','left']){
  const a=stand[k],b=pose[k];result[k]=jointChain(lerp(a.shoulder,b.shoulder,q),lerp(a.wrist,b.wrist,q),lerp(a.elbow,b.elbow,q),armUp,armLo);
 }
 result.legs=pose.legs.map((b,i)=>{const a=stand.legs[i];return {...jointChain(lerp(a.shoulder,b.shoulder,q),lerp(a.wrist,b.wrist,q),lerp(a.elbow,b.elbow,q),.412,.442),pitch:(a.pitch??0)+((b.pitch??0)-(a.pitch??0))*q};});
 return result;
}
