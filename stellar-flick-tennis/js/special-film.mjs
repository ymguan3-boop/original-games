import {tacticalCamera} from './tactical-pose.mjs?v=75';
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
function sample(samples,p){
 if(!samples?.length)return null;
 const n=clamp(p)*(samples.length-1),i=Math.floor(n),a=samples[i],b=samples[Math.min(i+1,samples.length-1)];
 return {x:mix(a.x,b.x,n-i),y:mix(a.y,b.y,n-i),z:mix(a.z,b.z,n-i)};
}
export function specialFilmFrame(f,actor,aspect,hit=.42){
 const d=f.duration||2.6,t=clamp(f.age/d),p=(f.impactTime??1.56)/d;
 const rescue=f.skill==='rescue',buff=f.feature==='tactical',fast=f.skill==='speedSurge',from=rescue?(f.from||actor):actor,foot=rescue?(f.foot||actor):actor;
 if(buff){
  const camera=tacticalCamera(f.skill,t,aspect,actor.x,actor.z,f.side??0);
  if(camera)return {x:actor.x,z:actor.z,ball:null,progress:t,hold:false,holdProgress:0,reaction:null,run:0,runTime:null,...camera};
 }
 const run=ease((t-p*.38)/(p*.62)),x=mix(from.x,foot.x,run),z=mix(from.z,foot.z,run);
 const progress=t<=p?hit*t/p:mix(hit,1,clamp((t-p)/(1-p)));
 const ball=buff?null:Math.abs(t-p)<1e-6?f.contact:
   t<p?sample(f.ballIn,t/p)||f.contact:sample(f.ballOut,(t-p)/(1-p))||f.contact;
 const debut=['starBloom','starEclipse','staminaHex'].indexOf(f.skill);
 const a=(debut===0?-.46:debut===1?-1.22:debut===2?.81:rescue?-1.36:fast?-1.08:-.87)+(debut===0?.93:debut===1?1.28:debut===2?-1.11:fast?1.02:.55)*ease(t/.76);
 const distance=(rescue?5.8+.36*Math.hypot(from.x-foot.x,from.z-foot.z):4.7)+2.1*ease((1-aspect)/.6)+.9*ease((t-p)/.25);
 // Long saves can start far from the ball; frame the athlete first on a narrow screen.
 const weight=rescue?.045+.155*run:.20;
 const tx=ball?mix(x,ball.x,weight):x,tz=ball?mix(z,ball.z,weight):z;
 return {x,z,ball,progress,hold:!rescue&&!buff&&t<.24,holdProgress:(f.holdPhase??0)+(t-.24)*2.1,
   reaction:buff&&!fast?{won:true,age:Math.max(0,(t-.20)*2.8)}:null,
   run:fast?.42*ease((t-.16)/.29)*(1-ease((t-.66)/.27)):0,runTime:fast?t*1.43:null,eye:[tx+Math.sin(a)*distance,(fast?1.40:1.95)+.56*ease(t/.18),tz-Math.cos(a)*distance],
   target:[tx,1.07,tz],fov:debut===0?38:debut===1?44:debut===2?40:42,blend:ease(t/.12)*(1-ease((t-.86)/.14))};
}
