import * as T from '../vendor/three.module.js';
import {fitGrip,handLandmarks} from './anatomy.mjs?v=75';
// Original racket-ready choreography, referencing the silhouette and stage timing
// of the five Ginyu Force poses, not importing any franchise artwork or rigs.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const turn=([x,y,z],a)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
// Right wrist, free palm, racket axis, pelvis offset, torso/neck offset,
// two planted feet, yaw, bank, head angle, and front-facing camera arc.
const P={
 // Recoome: asymmetric muscle-flex adapted to a raised racket.
 powerSurge:{r:[.59,1.55,-.27],elbow:[.40,-.23,-.13],l:[-.57,1.59,-.30],axis:[.28,.96,-.09],hip:[0,.02,0],body:[.025,.045,.035],feet:[[-.32,.097,-.14],[.31,.097,.13]],yaw:-.29,bank:.16,nod:-.13,camera:[-.53,-.21,1.13]},
 // Redline: free arm reaches high along the diagonal; racket crosses low in front.
 speedSurge:{r:[.13,1.02,-.58],elbow:[.53,-.25,-.12],l:[-.89,1.79,-.42],axis:[-.86,-.40,-.28],hip:[-.08,-.05,.045],body:[-.13,-.085,-.13],feet:[[-.37,.097,-.27],[.36,.097,.24]],yaw:.43,bank:-.34,nod:.08,camera:[.83,.39,1.02]},
 // Jeice: side-bending overhead crescent, with the racket kept outboard.
 starBloom:{r:[.48,1.68,-.40],elbow:[.32,-.21,.10],l:[-.65,1.17,-.19],axis:[.32,.86,.26],hip:[.06,.005,-.015],body:[-.06,.04,.035],feet:[[-.30,.097,.11],[.26,.097,-.17]],yaw:.22,bank:-.20,nod:-.20,camera:[-.40,.06,1.22]},
 // Ginyu: broad low stance, arms protect/mark the space ahead.
 starEclipse:{r:[.46,1.05,-.54],elbow:[.30,-.36,-.09],l:[-.55,1.24,-.57],axis:[.48,.32,-.82],hip:[0,-.14,.09],body:[.02,-.16,-.09],feet:[[-.36,.097,-.16],[.35,.097,.09]],yaw:-.12,bank:.04,nod:.18,camera:[.36,-.19,.94]},
 // Redline: crouch under the raised racket, with both arms framing an overhead diagonal.
 staminaHex:{r:[.10,1.75,-.50],elbow:[.35,.05,-.21],l:[-.62,1.72,-.42],axis:[-.56,.72,.44],hip:[-.035,-.23,.075],body:[-.065,-.20,-.14],feet:[[-.31,.097,-.28],[.29,.097,.18]],yaw:.33,bank:-.13,nod:.12,camera:[-.63,-.28,1.02]}
};
export const isTacticalPose=key=>typeof key==='string'&&Object.hasOwn(P,key);
export const QUICK_POSE_SECONDS=.74;
const vec=a=>new T.Vector3(...a),Y=vec([0,1,0]);
const land=handLandmarks(1,true),handForward=norm(sub(land.palm,land.wrist));
const gripFrame=(y,z)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(vec(cross(y,z)),vec(y),vec(z)));
function rightHand(base,anchor,c,w,chain){
 const baseFrame=gripFrame(base.headAxis,base.faceNormal);
 const readyHand={position:vec(base.right.wrist),userData:{landmarks:land},children:[]};
 const neutral=fitGrip(T,readyHand,baseFrame,base.right),baseRoll=readyHand.userData.roll;
 const goal=lerp(neutral.wrist,c.r,w),pole=lerp(neutral.elbow,add(anchor,c.elbow),w);
 const arm=chain(lerp(neutral.shoulder,anchor,w),goal,pole,.353,.322,.999);
 const d=norm(sub(arm.wrist,arm.elbow)),ref=norm(lerp(base.headAxis,c.axis,w));
 // Rotate the racket, not the wrist, to keep the real palm heel connected
 // to the carpal joint. The racket still favours each move's own silhouette.
 let radial=sub(ref,mul(d,dot(ref,d)));
 if(Math.hypot(...radial)<.002)radial=cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0]);
 const shaft=norm(add(mul(d,handForward[1]),mul(norm(radial),Math.sqrt(1-handForward[1]**2))));
 const u=norm(sub(d,mul(shaft,handForward[1]))),local=norm([handForward[0],0,handForward[2]]);
 const normal=norm(add(mul(u,local[2]),mul(cross(shaft,u),-local[0])));
 const align=smooth(w/.51),frame=baseFrame.slerp(gripFrame(shaft,normal),align),roll=baseRoll*(1-align);
 const heel=vec(land.wrist).applyAxisAngle(Y,roll).applyQuaternion(frame);
 return {arm:{...arm,heel:arm.wrist},grip:vec(arm.wrist).sub(heel).toArray(),roll,
  headAxis:Y.clone().applyQuaternion(frame).toArray(),faceNormal:vec([0,0,1]).applyQuaternion(frame).toArray()};
}
export function tacticalPose(base,key,p,chain){
 const c=P[key];if(!c)return base;
 p=clamp(p);if(!p||p===1)return base;
 // Dip, snap, hold a legible shape, then ease back without a second stomp.
 const w=smooth((p-.06)/.32)*(1-smooth((p-.73)/.27));
 const anticipate=.047*Math.sin(Math.PI*clamp(p/.26))**2;
 const hip=add(base.pelvis,add(mul(c.hip,w),[0,-anticipate,0]));
 const trunk=v=>add(v,add(mul(c.body,w),[0,-anticipate,0]));
 const torso=trunk(base.torso),neck=trunk(base.neck),head=trunk(base.head);
 const yaw=c.yaw*w,bank=c.bank*w,pelvisTurn=yaw*.68;
 const up=norm(sub(neck,add(hip,[0,.137,0]))),axis=[up[2],0,-up[0]];
 const shoulder=k=>{
  const s=k*.234,cb=Math.cos(bank),sb=Math.sin(bank);
  const v=turn([s*cb-.030*sb,-.082+s*sb+.030*(cb-1),.013],yaw),spin=cross(axis,v);
  return add(neck,add(v,add(spin,mul(cross(axis,spin),1/(1+up[1])))));
 };
 const arm=(k,b,target)=>{
  const anchor=shoulder(k),goal=lerp(b.wrist,target,w);
  const pole=lerp(b.elbow,add(anchor,[k*.45,-.20,.04]),w);
  return chain(anchor,goal,pole,.353,.379);
 };
 const hand=rightHand(base,shoulder(1),c,w,chain),right=hand.arm,left=arm(-1,base.left,c.l);
 const legs=base.legs.map((b,i)=>{
  const k=i?1:-1,foot=lerp(b.wrist,c.feet[i],w);
  const offset=i?.055:0;
  const hop=(a,z)=>Math.sin(Math.PI*clamp((p-a)/(z-a)))**2;
  foot[1]+=.047*hop(.06+offset,.34+offset)+.037*hop(.76+offset,.945+offset);
  const socket=add(hip,turn([k*.139,0,0],pelvisTurn));
  return {...chain(socket,foot,[k*.29,.40,foot[2]-.45],.412,.442),pitch:0};
 });
 const {headAxis,faceNormal}=hand;
 return {...base,side:key,t:p,active:true,pelvis:hip,torso,neck,head,right,left,legs,yaw,pelvisTurn,headAxis,faceNormal,
  shoulderBank:bank,headBank:bank*.31,headYaw:-yaw*.38,headPitch:c.nod*w,readySupport:1-w,tacticalAccent:w,tacticalGrip:hand.grip,tacticalHandRoll:hand.roll};
}
export function tacticalCamera(key,p,aspect,x,z,side=0,zoom=1){
 const c=P[key]?.camera;
 if(!c)return null;
 const roll=smooth(p/.77),a=mix(c[0],c[1],roll),dir=side?-1:1;
 const distance=(4.32+(key==='starBloom'?.46:0)+4.75*smooth((.96-aspect)/.63))/Math.sqrt(zoom);
 return {eye:[x+dir*Math.sin(a)*distance,c[2]+.51*roll,z-dir*Math.cos(a)*distance],
  target:[x+dir*(key==='starEclipse'?.22:key==='staminaHex'||key==='speedSurge'?.16:0),1.11+(key==='starBloom'?.25:key==='staminaHex'?-.11:0),z],fov:40,blend:smooth(p/.16)*(1-smooth((p-.86)/.14))};
}
