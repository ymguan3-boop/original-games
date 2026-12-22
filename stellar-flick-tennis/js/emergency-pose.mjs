// Authored emergency choreography. Every joint is solved on fixed-length
// limbs; only the rescue turns over. Tai Chi always keeps both shoes planted.
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,k)=>a.map(v=>v*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const norm=a=>scale(a,1/(Math.hypot(...a)||1));
const plane=(a,n)=>sub(a,scale(n,dot(a,n)));
const spin=(a,r)=>[a[0]*Math.cos(r)+a[2]*Math.sin(r),a[1],a[2]*Math.cos(r)-a[0]*Math.sin(r)];
const rotate=(a,r)=>[a[0],a[1]*Math.cos(r)+a[2]*Math.sin(r),a[2]*Math.cos(r)-a[1]*Math.sin(r)];
const A=.353,B=.379,C=.412,D=.442;
const track=(keys,t)=>{
 const idx=keys.findIndex(k=>k[0]>=t);
 if(idx<=0)return keys[idx===0?0:keys.length-1].slice(1);
 const a=keys[idx-1],b=keys[idx],f=smooth((t-a[0])/(b[0]-a[0]));
 return lerp(a.slice(1),b.slice(1),f);
};
// t, hip height, body pitch, up-leg tuck, landing carry.
const rescueKeys=[
 [0,.792,0,0,0],
 [.105,.60,.27,.05,0],       // load into the shoes
 [.175,.72,.38,.07,0],       // drive off floor
 [.275,1.16,1.16,.16,0],     // launch: free hand balances, legs trail
 [.42,.99,1.46,.08,0],       // horizontal racket-plane impact
 [.515,.55,1.62,.32,-.10],   // absorb on the hip/shoulder
 [.605,.45,2.62,.95,-.33],   // tuck through the shoulder
 [.695,.41,4.21,1,-.60],     // hips and shoes pass over the head
 [.81,.48,6.06,.99,-.89],    // come out of the roll onto both feet
 [.88,.60,6.2831853,.48,-1.03],
 [1,.792,6.2831853,0,-1.13] // return to the two-hand ready stance
];
export function rescuePose(m,base,t,solve,hit,ballRadius,faceFromGrip){
 const [height,roll,tuck,rawCarry]=track(rescueKeys,t);
 const carry=rawCarry*clamp((m.swing?.carryDistance??1.13)/1.13);
 const a=m.swing,side=a?.contact?.[0]<-.18?-1:1;
 const approach=smooth(t/.12)*(1-smooth((t-.90)/.10));
 const air=smooth((t-.155)/.11)*(1-smooth((t-.43)/.08));
 const follow=smooth((t-.432)/.13);
 const curled=smooth((t-.475)/.12)*(1-smooth((t-.84)/.1));
 const heading=a?.travel?.length===2&&a.travel.every(Number.isFinite)&&Math.hypot(...a.travel)>.08?Math.atan2(-a.travel[0],-a.travel[1]):0;
 const steer=1-.72*smooth((t-.28)/.14)*(1-smooth((t-.47)/.15));
 let nose=heading*smooth(t/.19)*steer*(1-smooth((t-.87)/.13));
 const ballFront=a?.contact?1-smooth((Math.hypot(a.contact[0],a.contact[2])-.87)/.37):0;
 const slot=ballFront*smooth((t-.265)/.13)*(1-smooth((t-.445)/.145));
 if(slot>0){
  const faceBall=Math.atan2(-a.contact[0],-a.contact[2]);
  const delta=Math.atan2(Math.sin(faceBall-nose),Math.cos(faceBall-nose));nose+=delta*slot;
 }
 const displacement=spin([0,0,carry],heading);
 let pelvis=add([0,height,.02],displacement),yaw=side*-.2*air;
 // A close catch is made well ahead of the diving chest. Stage the torso
 // behind the marked racket contact rather than sending the ribs through
 // it; this is temporary anatomical reach, not a second gameplay move.
 if(slot>0){const n=norm([a.contact[0],0,a.contact[2]]);pelvis=add(pelvis,scale(n,-.80*slot));}
 const f=(x,y,z)=>add(pelvis,spin(rotate([x,y,z],roll),nose));
 const offset=v=>sub(v,base.pelvis);
 let torso=f(0,.37,-.075),neck=f(0,.646,-.098),head=f(0,.801,-.126);
 if(side===-1)head[1]+=.12*smooth((t-.29)/.08)*(1-smooth((t-.43)/.07));
 if(slot>0){
  head[0]-=.13*Math.cos(nose)*slot;head[2]+=.13*Math.sin(nose)*slot;head[1]+=.085*slot;
 }
 let axis=norm(spin(rotate(lerp([-.32,.84,-.44],[.65,.28,-.68],air*(1-follow)),roll),nose));
 const clearFollow=ballFront*smooth((t-.428)/.043)*(1-smooth((t-.56)/.1));
 axis=norm(lerp(axis,spin([.96,.20,-.10],nose),clearFollow));
 let face=norm(plane(spin(rotate([0,.22,1],roll),nose),axis));
 const shoulder=k=>f(k*.234,.562,-.076);
 let rs=shoulder(1),ls=shoulder(-1);
 const restHand=offset(base.right.wrist),restLeft=offset(base.left.wrist);
 const recover=smooth((t-.87)/.128);
 const trailHand=lerp(restHand,[.49,.64,-.35],air);
 const readyHand=lerp(lerp(trailHand,[.56,.29,-.38],curled),[.57,.51,-.43],clearFollow);
 let target=f(...readyHand);
 let normal=null,facePoint=null;
 // Lay out the whole diving chain *backwards* from the ball. Merely
 // fitting a bent arm to a fixed chest made a zig-zag at short contacts.
 // There is no second reach correction in the strike window: the shoulder
 // and both hips travel together, and the elbow retains a soft extension.
 const extend=smooth((t-.275)/.135)*(1-smooth((t-.44)/.115));
 if(extend>0&&a?.contact&&a?.direction?.every(Number.isFinite)){
  normal=norm(a.direction);facePoint=sub(a.contact,scale(normal,ballRadius));
  const lateral=norm([-side*normal[2],0,side*normal[0]]);
  // Turn the strings upward for a scooping return; keep the lowest part
  // of the rim off the ground on a very low save.
  const incline=smooth((a.contact[1]-.32)/.37);
  const aimedAxis=norm(lerp(lateral,norm(plane([side,-.13,-.10],normal)),incline));
  const wrist=sub(facePoint,scale(aimedAxis,faceFromGrip));
  const down=Math.max(.22,Math.min(.73,(.99-wrist[1])/.727));
  // The closed hand's heel is 19 mm down the shaft, 68 mm off its
  // centre. A matching forearm projection keeps the wrist neutral.
  const d=norm(plane([0,-down,-Math.sqrt(1-down*down)],aimedAxis));
  const line=norm(add(scale(d,.962),scale(aimedAxis,.272)));
  const desiredShoulder=sub(wrist,scale(line,(A+B)*.9995));
  const shift=scale(sub(desiredShoulder,rs),extend);
  for(const point of [pelvis,torso,neck,head,rs,ls,target])point.forEach((_,i)=>point[i]+=shift[i]);
  axis=norm(lerp(axis,aimedAxis,extend));
  const oriented=dot(face,normal)>=0?normal:scale(normal,-1);
  face=norm(plane(lerp(face,oriented,extend),axis));
  target=lerp(target,add(rs,scale(line,(A+B)*.9995)),extend);
 }
 const rightPole=lerp(f(.69,.29,.14),f(...offset(base.right.elbow)),recover);
 const leftPole=lerp(f(-.65,.30,.13),f(...offset(base.left.elbow)),recover);
 // Lead with the free forearm, then draw it inward to roll over the
 // shoulder. Preserve a separate stop for the racket-hand impact.
 const brace=smooth((t-.42)/.063)*(1-smooth((t-.50)/.082));
 const counterbalance=lerp(restLeft,[-.51,.48,-.28],approach);
 const cushion=lerp(counterbalance,[-.54,.57,-.395],brace);
 const right=solve(rs,target,rightPole,A,B,.992+.0075*extend);
 const left=solve(ls,f(...lerp(cushion,[-.38,.20,-.24],curled)),leftPole,A,B);
 const legs=[-1,1].map((k,i)=>{
  const hip=f(k*.139,0,0);
  const trailing=smooth((t-.19)/.135)*(1-smooth((t-.46)/.095));
  const toeAir=lerp(f(k*.19,-.79+.42*tuck,.13+.21*air+.22*tuck+(i?.06:0)*air),
   add(hip,spin([k*.057,i?.168:.107,i?.809:.832],nose)),trailing);
  const grounded=add(spin([k*.183,0,.005+(i?.026:-.016)*approach],nose),[pelvis[0],.097,pelvis[2]]);
  const raised=smooth((t-.15)/.12)*(1-smooth((t-.80)/.09));
  const foot=lerp(grounded,toeAir,raised);
  // Pitch the feet only after takeoff; retain sufficient shoe clearance
  // from the turned toe/heel profile through the real rolling contact.
  // Point toes aft while prone: the tops of the shoes face the court.
  // Flatten the sole at contact without folding the ankle back at the shin.
  const pitch=mix((roll-.26*air)*smooth((t-.16)/.065),Math.PI-(i?.054:.033),trailing);
  const co=Math.cos(pitch),sn=Math.sin(pitch);
  const shoeMin=Math.min(...[[-.074,-.068,.023,.164],[-.038,-.07,.060,.158],[-.049,-.17,.035,.061],[-.031,.033,.060,.055]].map(([y,z,ry,rz])=>y*co+z*sn-Math.hypot(ry*co,rz*sn)))-.007;
  foot[1]=Math.max(foot[1],-shoeMin+.003);
  const leg=solve(hip,foot,f(k*.24,-.36,-.61),C,D);
  leg.pitch=pitch;leg.shoeMin=shoeMin;return leg;
 });
 const activeWeight=smooth(t/.095)*(1-smooth((t-.91)/.09));
 const support=1-activeWeight;
 if(support>.85){
  // Re-establish support only when the motion is almost completely upright.
  const rightFace=norm([axis[1]*face[2]-axis[2]*face[1],axis[2]*face[0]-axis[0]*face[2],axis[0]*face[1]-axis[1]*face[0]]);
  const touch=add(add(right.wrist,scale(axis,.299)),scale(rightFace,-.056));
  Object.assign(left,solve(ls,lerp(left.wrist,touch,support),leftPole,A,B));
 }
 const across=norm(cross(axis,face));
 const racketMin=right.wrist[1]+Math.min(-.108*axis[1]-.03,.55*axis[1]-Math.hypot(.226*axis[1],.182*across[1])-.018);
 const minY=Math.min(
  pelvis[1]-.23,torso[1]-.23,neck[1]-.13,head[1]-.187,
  right.elbow[1]-.08,right.wrist[1]-.09,left.elbow[1]-.08,left.wrist[1]-.13,
  ...legs.flatMap(l=>[l.elbow[1]-.094,l.wrist[1]+l.shoeMin]),racketMin);
 const floor=Math.max(0,.004-minY);
 if(floor>0)for(const vec of [pelvis,torso,neck,head,...[right,left,...legs].flatMap(j=>[j.shoulder,j.elbow,j.wrist])])vec[1]+=floor;
 if(t<=.001||t>=.999){
  const vectors=[base.pelvis,base.torso,base.neck,base.head,...[base.right,base.left,...base.legs].flatMap(j=>[j.shoulder,j.elbow,j.wrist])];
  for(const v of new Set(vectors)){v[0]+=displacement[0];v[2]+=displacement[2];}
  return {...base,side:'rescue',t,active:t<1,airLift:0,rescueRoll:0,rescueCarry:carry,rescueOffset:[displacement[0],displacement[2]]};
 }
 return {...base,t,active:t<1,side:'rescue',loose:false,backGrip:0,readySupport:support,
  pelvis,torso,neck,head,right,left,legs,headAxis:axis,faceNormal:face,
  rescueRoll:roll,rescueYaw:nose,rescueCarry:carry,rescueOffset:[displacement[0],displacement[2]],headPitch:.14*air+.13*extend,headYaw:-.19*side*extend,headBank:.08*side*air,yaw,pelvisTurn:yaw*.58,airLift:.38*air};
}
export function taiHoldPose(base,progress,solve){
 const cycle=(progress%1+1)%1,theta=cycle*Math.PI*2;
 const sway=Math.sin(theta),wave=Math.cos(theta);
 const pelvis=[.092*sway,.747+.047*wave,.035],torso=[pelvis[0]*.88,1.129+.042*wave,-.074];
 const neck=[pelvis[0]*.78,1.410+.041*wave,-.137],head=add(neck,[0,.161,-.033]),yaw=.34*sway;
 const hand=[.43+.20*wave,1.30+.29*sway,-.52-.09*wave];
 const leftPalm=[-.48+.18*wave,1.35-.27*sway,-.47+.13*wave];
 const axis=norm([.57+.30*wave,.78-.23*wave,-.38-.44*sway]),face=norm(plane([.11,.31,1],axis));
 const shoulderBank=.08*sway;
 const shoulder=k=>add(neck,[k*.234*Math.cos(yaw),-.084+k*.234*Math.sin(shoulderBank),-k*.234*Math.sin(yaw)+.013]);
 const right=solve(shoulder(1),hand,[.69,1.11,-.08],A,B),left=solve(shoulder(-1),leftPalm,[-.70,1.11,-.09],A,B);
 const legs=[-1,1].map((k,i)=>solve(add(pelvis,[k*.139,0,0]),[k*.259,.097,.025+(i?.12:-.12)],[k*.31,.46,-.49],C,D));
 return {...base,t:cycle,active:true,side:'taichiHold',readySupport:0,backGrip:0,yaw,pelvisTurn:yaw*.52,airLift:0,
   pelvis,torso,neck,head,right,left,legs,headAxis:axis,faceNormal:face,headPitch:.08-.074*wave,shoulderBank,headYaw:-.25*sway,headBank:-.025*sway};
}

// Blend a held exercise into a true strike and back, but never move either
// foot or perturb the physical racket-plane contact on the actual hit frame.
export function blendTaiStrike(attack,hold,strength,solve){
 const pose={...attack};
 for(const key of ['pelvis','torso','neck','head'])pose[key]=lerp(attack[key],hold[key],strength);
 pose.yaw=mix(attack.yaw,hold.yaw,strength);
 pose.pelvisTurn=mix(attack.pelvisTurn,hold.pelvisTurn,strength);
 for(const key of ['headPitch','headBank','headYaw','shoulderBank'])pose[key]=mix(attack[key]||0,hold[key]||0,strength);
 pose.headAxis=norm(lerp(attack.headAxis,hold.headAxis,strength));
 pose.faceNormal=norm(plane(lerp(attack.faceNormal,hold.faceNormal,strength),pose.headAxis));
 const chain=(a,b,u,l,foot=false)=>solve(lerp(a.shoulder,b.shoulder,strength),foot?b.wrist:lerp(a.wrist,b.wrist,strength),
  lerp(a.elbow,b.elbow,strength),u,l);
 pose.readySupport=0;
 pose.right=chain(attack.right,hold.right,A,B);
 pose.left=chain(attack.left,hold.left,A,B);
 pose.legs=attack.legs.map((j,i)=>chain(j,hold.legs[i],C,D,true));
 return pose;
}
