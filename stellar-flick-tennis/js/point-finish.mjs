import {BALL_RADIUS,GRAVITY,continuation,sampleMotion} from './ball-physics.mjs?v=27';
// Scoring stops play, NOT the ball. The last flight's velocity is inherited.
const ground=BALL_RADIUS, mix=(a,b,t)=>a+(b-a)*t;
const pos=b=>({x:b.x,y:Math.max(ground,b.y),z:b.z});
function velocity(sample,at){
 const from=Math.max(0,at-.001),d=Math.max(.000001,at-from),a=sample(from),b=sample(at);
 return {x:(b.x-a.x)/d,y:(b.y-a.y)/d,z:(b.z-a.z)/d};
}
export function makePointEnd({reason,physical=reason,ball,side,flight,sample,court='hard',initialVelocity}){
 const start=pos(ball),net=physical==='掛網',out=physical==='出界',second=physical==='二次落地';
 const kind=net?'net':out?'out':second?'second':'miss';
 let path=[],impact={...start},dropSide=flight?.side===1?-1:1,landingAt=0,motionStart=start,vel=initialVelocity;
 if(net){
  start.z=dropSide*(ground+.007);impact={...start};
  const v=sample&&flight?velocity(sample,flight.net*flight.duration):{x:.5,y:-.25,z:-dropSide*5};
  vel={x:v.x*.16,y:Math.min(1.1,v.y*.16),z:dropSide*Math.min(1.55,Math.max(.35,Math.abs(v.z)*.075))};
 }else if(out||second){
  start.y=ground;impact={...start};
  if(flight&&sample)vel=velocity(sample,out?flight.duration:flight.duration+2*flight.after);
  vel??={x:0,y:out?-2.4:-1.6,z:(Math.sign(start.z)||1)*2.1};
 }else if(flight&&sample){
  // Keep the exact incoming skill path through its next landing before switching to free physics.
  const until=flight.age<flight.duration?flight.duration:flight.duration+2*flight.after;
  landingAt=Math.max(0,until-flight.age);
  for(let i=0;i<=Math.max(2,Math.ceil(landingAt*240));i++){
   const n=Math.max(2,Math.ceil(landingAt*240));path.push(pos(sample(mix(flight.age,until,i/n))));
  }
  impact={...path.at(-1),y:ground};path[path.length-1]=impact;motionStart=impact;vel=velocity(sample,until);
 }
 vel??={x:0,y:0,z:0};
 const motion=continuation(motionStart,vel,court,motionStart.y<=ground+1e-7);
 if(net)landingAt=motion.bounces[0]?.time??Math.sqrt(2*Math.max(0,start.y-ground)/GRAVITY);
 const motionDelay=path.length?landingAt:0;
 const bounceTimes=motion.bounces.map(b=>({...b,time:b.time+motionDelay})).filter(b=>b.time>1e-6);
 if(path.length&&landingAt>1e-6)bounceTimes.unshift({time:landingAt,x:impact.x,z:impact.z,speed:Math.abs(vel.y)});
 return {reason,physical,kind,side,start,impact,path,dropSide,landingAt,motion,motionDelay,bounceTimes,age:0,final:false,
   ballDuration:Math.max(1.35,Math.min(2.35,Math.max(landingAt+.55,motionDelay+motion.seconds))),duration:1.48};
}
export function terminalBall(p,age=p.age){
 const t=Math.max(0,age);
 if(p.path.length&&t<p.motionDelay&&p.motionDelay>0){
  const n=t/p.motionDelay*(p.path.length-1),i=Math.min(p.path.length-2,Math.floor(n)),a=p.path[i],b=p.path[i+1],u=n-i;
  return {x:mix(a.x,b.x,u),y:Math.max(ground,mix(a.y,b.y,u)),z:mix(a.z,b.z,u)};
 }
 return pos(sampleMotion(p.motion,Math.max(0,t-p.motionDelay)));
}
export function endLabel(p){return p.kind==='net'?'掛網':p.kind==='out'?'出界・落地':p.kind==='second'?'二次落地':p.physical==='球拍脫手'||p.physical==='球拍斷線'?p.physical+'・落地':'未能回球・落地'}
