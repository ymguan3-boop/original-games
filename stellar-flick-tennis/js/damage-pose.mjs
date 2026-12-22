// Film time is normalized to 2.60 seconds. A failed stroke brakes at
// impact, rather than following through as though it were a winner.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
export function damageProgress(hit,age){
 if(age<.46)return hit*Math.max(0,age)/.46;
 const u=age-.46;
 return hit+.045*(1-Math.exp(-u*14))+(1-hit-.045)*ease((u-.14)/.86);
}
export function damagePose(p,damage,jointChain){
 const u=damage.age-.46;if(u<0)return p;
 const drop=damage.kind==='drop',brace=ease(u/.23),recover=ease((u-.27)/.61);
 const back=p.side==='back'||p.volleyBack;
 // Open both hands on a lost two-handed grip. The support palm pulls
 // left, away from the shaft. On a snapped bed the right hand retains it.
 p.backGrip=0;
 const recoil=drop?[back?.09:.43,1.41,-.56]:[back?.07:.34,1.39,-.58];
 const inspect=drop?[.41,.94,-.19]:[.30,1.09,-.46];
 const wrist=mix(p.right.wrist,mix(recoil,inspect,recover),brace);
 const free=mix(p.left.wrist,mix([-.53,1.38,-.54],drop?[-.36,1.02,-.26]:[-.31,1.16,-.48],recover),ease(u/.17));
 const steer=(arm,target,s)=>{
  const a=arm.shoulder;
  const pole=mix(arm.elbow,[a[0]+s*.45,a[1]-.45,a[2]-.12],brace);
  return jointChain(a,target,pole,.353,.379);
 };
 p.right=steer(p.right,wrist,1);
 p.left=steer(p.left,free,-1);
 if(!drop){
  // Lift the damaged face toward the eyes without turning the handle
  // upside down or twisting the wrist through a full revolution.
  const look=ease((u-.04)/.53);
  const q=mix(p.headAxis,[-.28,.94,-.18],look);
  q[2]-=.4*Math.sin(Math.PI*look);
  p.headAxis=unit(q);
  const n=mix(p.faceNormal,[.22,.18,1],look);
  const d=n.reduce((sum,v,i)=>sum+v*p.headAxis[i],0);
  p.faceNormal=unit(n.map((v,i)=>v-d*p.headAxis[i]));
 }
 return p;
}
