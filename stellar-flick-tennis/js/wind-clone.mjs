const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
const smooth=n=>{const u=clamp(n);return u*u*(3-2*u)};
const mix=(a,b,u)=>a+(b-a)*u;
const HIT=1.56;
const duration=2.6;

// Timeline in world metres. A remote contact belongs to one double, never
// displaces the real player, and is solved by the same arm/racket rig.
export function windCloneFrame(cine,athlete,aspect,contact,flash=null){
 if(cine?.skill!=='windVolley'&&!flash)return null;
 const side=cine?.side??flash?.side??0,dir=side?-1:1;
 const t=cine?clamp(cine.age*duration/(cine.duration||duration),0,duration):HIT+.22+Math.max(0,flash.age||0);
 if(t>=2.45&&!cine)return null;
 const hit=contact??{x:athlete.x+.64*dir,y:1.14,z:athlete.z-.58*dir};
 const from={x:athlete.x,z:athlete.z};
 const clone=cine?.clone??flash?.clone??(flash&&Number.isFinite(flash.x)&&Number.isFinite(flash.z)?flash:null);
 const contactFoot=clone?{x:clone.x,z:clone.z}:null;
 const remote=!!contactFoot&&Math.hypot(contactFoot.x-from.x,contactFoot.z-from.z)>.16;
 const activeLane=contactFoot&&contactFoot.x<from.x?0:1;
 const lanes=[-1,1].map((sign,i)=>{
  const mark=remote&&i===activeLane?contactFoot:{x:clamp(from.x+sign*1.65,-4.4,4.4),z:dir*clamp(from.z*dir-.3+i*.44,.55,6.14)};
  const spawn=.37+i*.17;
  const emerge=smooth((t-spawn)/.26),advance=smooth((t-spawn-.10)/(.70-i*.13)),vanish=smooth((t-1.91-i*.10)/.31);
  return {x:mix(from.x+sign*.24,mark.x,advance),z:mix(from.z,mark.z,advance),
    active:remote&&i===activeLane,alpha:emerge*(1-vanish),run:(1-advance)*emerge,
    puffs:[{time:spawn+.04,x:from.x+sign*.44,z:from.z,scale:.8},{time:spawn+.42,x:mix(from.x,mark.x,.76),z:mix(from.z,mark.z,.76),scale:1.04},{time:1.92+i*.10,x:mark.x,z:mark.z,scale:.72}]};
 });
 const puffs=[];
 lanes.forEach((lane,i)=>lane.puffs.forEach((cloud,j)=>{
  const age=(t-cloud.time)/(.59+j*.055);
  if(age<=0||age>=1)return;
  for(let k=0;k<5;k++){
   const a=k*2.399+i*1.2+j*.47;
   const wide=(.1+age*.71)*(1-.07*k)*cloud.scale;
   puffs.push({x:cloud.x+Math.cos(a)*wide,y:.20+.14*k+age*(.49+.09*k),z:cloud.z+Math.sin(a)*wide*.63,
     size:(.33+age*.65)*cloud.scale*(1-k*.058),alpha:smooth(age/.12)*(1-age)**1.2*(.43-k*.043)});
  }
 }));
 const spread=smooth((t-.24)/.86),end=smooth((t-1.62)/.62),lock=smooth((t-1.08)/.34)*(1-smooth((t-1.62)/.27));
 const width=Math.max(3.5,Math.abs(lanes[1].x-lanes[0].x)+1.15);
 const focusX=remote?(from.x+contactFoot.x)*.5:from.x;
 const focusZ=(from.z+(contactFoot?.z??from.z))*.5;
 const fov=43+7*spread,angle=dir*(-.56+.42*spread+.22*end);
 const fitted=width/(1.70*Math.tan(fov*Math.PI/360)*Math.min(1.35,Math.max(.30,aspect)));
 const rad=mix(4.5,Math.max(5.4,fitted),spread)+end*.65;
 const target=[mix(from.x,focusX,spread)+lock*.10*(hit.x-focusX),1.05+.1*spread,focusZ];
 const eye=[target[0]+Math.sin(angle)*rad,1.45+spread*1.40+end*.30,target[2]-dir*Math.cos(angle)*rad];
 const blend=smooth(t/.14)*(1-smooth((t-2.32)/.28));
 return {t,side,remote,lanes,puffs,camera:{eye,target,fov,blend}};
}
