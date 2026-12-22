import {isTacticalPose,tacticalPose} from './tactical-pose.mjs?v=75';
import {defeatPerformance} from './defeat-performance.mjs';
import {rescuePose,taiHoldPose,blendTaiStrike} from './emergency-pose.mjs?v=52';
import {CHAMPION_SERVES} from './champion-rackets.mjs?v=98';
import {damagePose} from './damage-pose.mjs?v=23';
import {handLandmarks,tossBallOffset} from './anatomy.mjs?v=91';
import {routinePose,bridgeServe,servePlant,SERVE_STANCE_YAW} from './player-routines.mjs?v=94';
// Original skeletal animation, informed by USTA instruction (unit turn, reception
// out in front, compact volley and positioning behind an overhead) and public
// pro-tennis video references. No video assets or motion capture are embedded.
// USTA forehand: https://www.usta.com/en/home/improve/tips-and-instruction/national/improve-your-tennis-game--get-your-forehand-flowing.html
// USTA return: https://www.usta.com/en/home/improve/tips-and-instruction/national/tennis-techniques--the-return-game.html
// USTA volleys: https://www.usta.com/en/home/improve/tips-and-instruction/national/learning-the-basics--volleys.html
// USTA overhead: https://www.usta.com/en/home/improve/tips-and-instruction/national/improve-your-tennis-game--tips-for-mastering-the-overhead.html
// USTA essential shots video series: https://www.usta.com/en/home/stay-current/midatlantic/capsule-collection--essential-tennis-shots-you-need-to-up-your-g.html
// Tennis TV slow-motion forehands: https://www.youtube.com/watch?v=7BC7R-fEWVA
// USTA Net Generation high-school manual, Serve: load, elbow drives up and forward,
// contact ahead of the body, finish across, land on the front foot.
// https://www.usta.com/es/content/dam/usta/sections/southern/pdf/net-generation-high-school-team-tennis-manual.pdf#page=91
// Court coordinates: +X is the player's right, +Y up, -Z toward the net.
// USTA ready position: https://www.usta.com/content/dam/usta/sections/northern-california/norcal/pdfs/coachesorganizersresources/edc/orange_ball_camp_1_-_2017_expert_rallyer.pdf#page=6
export const T_STROKE={fore:.53,back:.58,serve:.74,volley:.39,smash:.68,rescue:2.15,taichi:.80,taichiHold:2.4,powerSurge:1.0,speedSurge:1.0,starBloom:1.0,starEclipse:1.0,staminaHex:1.0};
export const STRIKE_AT={fore:.48,back:.57,serve:.50,volley:.40,smash:.56,rescue:.42,taichi:.66,taichiHold:.5,powerSurge:.5,speedSurge:.5,starBloom:.5,starEclipse:.5,staminaHex:.5};
export const FACE_FROM_GRIP=.55;
import {BALL_RADIUS} from './ball-physics.mjs?v=27';
export {BALL_RADIUS};
export const DAMAGE_IMPACT=.46;
const ARM_UP=.353, ARM_LO=.379;
// Shared with the rendered palm bevel. Solve to the sculpted heel, not the
// centre of the handle, or the wrist folds back even with the ball on target.
export const SERVE_BEVEL=-.20;
const serveHeel=handLandmarks(1,true).wrist;
const ready=[0,.14,1.05,-.48,-.32,.84,-.44,0,0];
const end=[1,...ready.slice(1)];
const serveReady=[0,.34,1.22,-.46,.42,.77,-.29,0,0],serveEnd=[1,...serveReady.slice(1)];
// time, grip xyz, racket-head direction xyz, torso yaw, forward lean
const POSES={
 // Viewer-only pose loops show the power/speed stance without inventing
 // another strike: these buffs apply to the next live shots and movement.
 powerSurge:[ready,[.18,.37,1.23,-.52,.73,.63,-.18,-.15,.20],
 [.5,.52,1.68,-.59,.43,.88,-.20,-.20,.12],[.80,.40,1.55,-.60,.66,.74,-.15,.06,.16],end],
 speedSurge:[ready,[.2,.35,1.15,-.49,.53,.71,-.46,-.12,.10],
 [.5,.37,1.11,-.56,.55,.69,-.47,-.18,.20],[.78,.34,1.24,-.58,.45,.75,-.48,.12,.22],end],
 // Quiet planted circle, then scoop and return from the stance.
 taichi:[ready,[.19,.37,1.26,-.46,.53,.83,-.23,-.25,.12],
 [.38,.43,1.25,-.48,.57,.81,-.16,-.36,.11],[.52,.36,1.19,-.59,.53,.70,-.38,-.24,.16],
 [.66,.57,1.11,-.64,.71,.57,-.41,.13,.20],[.80,.13,1.68,-.72,-.19,.91,-.35,.56,.21],end],
 // Leap with a low reaching racket, brace with the free arm, then rise.
 rescue:[ready,[.19,.31,1.12,-.45,.48,.76,-.31,-.10,.16],
 [.38,.59,1.09,-.67,.67,.66,-.38,.02,.31],[.56,.70,1.00,-.86,.70,.41,-.59,.14,.45],
 [.72,.66,1.08,-.84,.66,.69,-.25,.23,.35],[.87,.44,1.24,-.65,.49,.79,-.33,.12,.15],end],
 // Both volleys keep the racket in front and never take a full backswing.
 volley:[ready,[.16,.40,1.29,-.43,.46,.84,-.13,-.29,.12],
 [.4,.52,1.38,-.65,.52,.82,-.12,-.18,.30],
 [.60,.50,1.37,-.77,.57,.77,-.24,.04,.28],
 [.8,.35,1.30,-.59,.47,.84,-.27,.04,.13],end],
 volleyBack:[ready,[.17,.08,1.27,-.43,-.30,.93,-.18,.24,.10],
 [.4,-.26,1.32,-.64,-.52,.84,-.08,.45,.28],
 [.60,-.37,1.32,-.76,-.59,.78,-.15,.36,.28],
 [.82,-.12,1.27,-.55,-.31,.91,-.21,.19,.1],end],
 // Load side-on, frame drops behind the head, reach high then cross the body.
 smash:[ready,[.18,.52,1.64,.051,.24,.91,.09,-.50,-.12],
 [.34,.53,1.75,.25,.28,-.70,.69,-.80,-.15],
 [.48,.40,1.98,.06,.20,.45,.65,-.53,-.08],
 [.56,.27,2.18,-.37,.13,.98,-.15,.29,.17],
 [.70,-.17,1.49,-.65,-.44,-.47,-.71,.73,.24],
 [.88,-.33,1.16,-.34,-.44,-.77,.10,.35,.12],end],
 // Baseline serve: cradle, coil against front foot, trophy, push through and land.
 serve:[serveReady,[.105,.34,1.04,-.25,.73,-.41,-.64,-.35,-.045],
 [.20,.57,1.05,.13,.94,-.12,.48,-.76,-.076],
 [.305,.46,1.68,.23,.29,.85,.54,-1.04,-.13],
 [.395,.44,1.75,.34,.05,-.64,.85,-.83,-.035],
 [.442,.45,1.89,.04,-.08,-.30,.95,-.39,.02],
 [.467,.40,2.04,-.21,.02,.68,.78,-.12,.055],
 [.50,.30,2.16,-.44,.08,.97,-.23,.18,.08],
 [.55,.19,1.94,-.86,.06,.21,-.97,.47,.22],
 [.65,-.10,1.41,-.92,-.37,-.63,-.69,.79,.36],
 [.80,-.235,1.055,-.65,-.35,-.74,-.02,.62,.20],
 [.90,.08,1.03,-.51,.63,.04,-.56,.22,.11],serveEnd],
 fore:[ready,[.11,.40,1.21,-.39,.43,.76,-.27,-.31,-.02],[.24,.67,1.13,-.19,.86,.44,.09,-.94,.05],
  [.48,.63,1.42,-.79,.90,.31,-.24,.31,.13],
  [.69,-.18,1.64,-.69,.08,.86,-.40,1.06,.16],
  [.85,-.45,1.72,-.49,-.56,.64,.18,.67,.08],end],
 back:[ready,[.12,.06,1.21,-.39,-.23,.88,-.40,.33,-.02],[.23,-.40,1.22,-.38,-.87,.42,.13,.96,.05],
  [.43,-.43,1.19,-.54,-.91,.46,-.21,.68,.10],
  [.57,-.26,1.37,-.69,-.84,.44,-.29,.21,.16],
  [.74,.18,1.63,-.73,.40,.74,-.46,-.80,.12],
  [.88,.46,1.73,-.44,.61,.65,.18,-.49,.06],end]
};
// Preparation signatures only: the strike uses the same physical IK and ball plane.
const serveStyle={
 ...Object.fromEntries(Object.entries(CHAMPION_SERVES).map(([id,r])=>[id,r.motion])),
 standard:{name:'platform',pinpoint:0,tossX:.00,coil:0,rhythm:0,drop:.00},
 racketPulse:{name:'pulse',pinpoint:.92,tossX:.025,coil:.025,rhythm:.04,drop:.022},
 racketGale:{name:'gale',pinpoint:1,tossX:-.075,coil:-.16,rhythm:-.13,drop:.029},
 racketFrost:{name:'frost',pinpoint:.25,tossX:.03,coil:.12,rhythm:.41,drop:.000},
 racketBlaze:{name:'blaze',pinpoint:.82,tossX:.09,coil:-.08,rhythm:-.22,drop:.059},
 racketNova:{name:'nova',pinpoint:.56,tossX:-.052,coil:-.19,rhythm:.18,drop:.050},
 racketCrown:{name:'crown',pinpoint:.18,tossX:.072,coil:-.28,rhythm:.28,drop:.041}
};
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const ease=x=>x*x*(3-2*x);
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), scale=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0), unit=a=>scale(a,1/(Math.hypot(...a)||1));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rotY=(p,a)=>[Math.cos(a)*p[0]+Math.sin(a)*p[2],p[1],-Math.sin(a)*p[0]+Math.cos(a)*p[2]];
function path(side,t){
 const a=POSES[side]??POSES.fore;t=clamp(t);
 const i=a.findIndex(k=>k[0]>=t);if(i<=0)return a[0].slice(1);
 const p=a[i-1],q=a[i],dt=q[0]-p[0],x=(t-p[0])/dt,xx=x*x,xxx=xx*x;
 const tangent=(idx,j)=>{
  if(idx===0||idx===a.length-1)return 0;
  const d0=(a[idx][j]-a[idx-1][j])/(a[idx][0]-a[idx-1][0]),d1=(a[idx+1][j]-a[idx][j])/(a[idx+1][0]-a[idx][0]);
  return d0*d1<=0?0:2*d0*d1/(d0+d1);
 };
 // Ease in and out, maintain velocity through each key and avoid overshooting shoulder limits.
 return p.slice(1).map((v,k)=>{
  const j=k+1;
  return (2*xxx-3*xx+1)*v+(xxx-2*xx+x)*dt*tangent(i-1,j)+(-2*xxx+3*xx)*q[j]+(xxx-xx)*dt*tangent(i,j);
 });

}
export function jointChain(shoulder,target,pole,upper,lower,reachLimit=.992){
 const offset=sub(target,shoulder),len=Math.hypot(...offset),dir=len>.0001?scale(offset,1/len):[0,0,-1];
 const d=clamp(len,Math.abs(upper-lower)+.005,(upper+lower)*reachLimit);
 const along=(d*d+upper*upper-lower*lower)/(2*d), height=Math.sqrt(Math.max(0,upper*upper-along*along));
 const guide=sub(pole,shoulder),planar=sub(guide,scale(dir,dot(guide,dir)));
 const ref=Math.abs(dir[1])<.90?[0,-1,0]:[0,0,-1];
 const bend=Math.hypot(...planar)>.001?unit(planar):unit(sub(ref,scale(dir,dot(ref,dir))));
 return {shoulder,elbow:add(shoulder,add(scale(dir,along),scale(bend,height))),wrist:add(shoulder,scale(dir,d))};
}
function projectPlane(vector,n){return sub(vector,scale(n,dot(vector,n)))}
export function impactWeight(t,hit){
 return t<=hit?ease(clamp((t-hit+.21)/.21)):ease(clamp((hit+.24-t)/.24))
}
// All positions in the same local frame, from the starting mark, for game,
// mirrored AI and inspection. At the end the match inherits the landing point.
export const serveContact=skill=>CHAMPION_SERVES[skill]?.contact.slice()??[.38,skill?3.19:2.65,skill?-1.10:-.50];
export const serveAdvance=skill=>CHAMPION_SERVES[skill]?.advance??(skill?.94:.24);
export function serveBall(pose,contact,skill){
 const release=pose.tossRelease,t=pose.t;
 const hand=t<=release?pose:athletePose({time:0,run:0,swing:{side:'serve',skill,progress:release}});
 const start=add(hand.left.wrist,tossBallOffset(hand.left,BALL_RADIUS));
 if(t<=release)return start;
 const f=clamp((t-release)/(STRIKE_AT.serve-release)),ball=lerp(start,contact,f);
 ball[1]+=4*f*(1-f)*(CHAMPION_SERVES[skill]?.tossHeight??(pose.jumpServe?2.08:.34));
 return ball;
}
const reactionLike=m=>m.damage||m.reaction;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function athletePose(m,measureServe=false){
 if(m.presentation&&!m.swing&&!m.reaction&&!m.damage){
  const base=athletePose({...m,presentation:null,run:0},measureServe);
  return routinePose(base,m.presentation,jointChain,ARM_UP,ARM_LO);
 }
 const special=m.swing?.side;
 if(!m.damage&&!m.reaction&&isTacticalPose(special)){
  const base=athletePose({...m,time:0,run:0,swing:null,prepared:null});
  return tacticalPose(base,special,m.swing.progress??1,jointChain);
 }
 if(!m.damage&&!m.reaction&&(special==='rescue'||special==='taichiHold')){
  const base=athletePose({...m,run:0,swing:null,prepared:null});
  if(special==='rescue'){
   const t=clamp(m.swing.progress??((m.time??0)-(m.swing.t??0))/T_STROKE.rescue);
   return rescuePose(m,base,t,jointChain,STRIKE_AT.rescue,BALL_RADIUS,FACE_FROM_GRIP);
  }
  const phase=m.swing.progress??(((m.time??0)-(m.swing.t??0))/T_STROKE.taichiHold);
  return taiHoldPose(base,phase,jointChain);
 }
 const damage=m.damage,rt=damage?Math.max(0,damage.age-DAMAGE_IMPACT):0;
 const stagger=damage&&rt>0?ease(clamp(rt/.20))*(1-.76*ease(clamp((rt-.24)/1.25))):0;
 const loose=damage?.kind==='drop'&&damage.age>=DAMAGE_IMPACT;
 const shot=m.swing,side=Object.hasOwn(STRIKE_AT,shot?.side)?shot.side:'fore';
 const t=shot?clamp(shot.progress??(m.time-shot.t)/T_STROKE[side]):1, active=t<1;
 const walk=clamp(m.run??0)*(side==='serve'?ease(clamp((t-.75)/.25)):1);
 const volleyBack=side==='volley'&&(shot.volleyBack??(shot.contact?.[0]<-.09));
 const authored=volleyBack?'volleyBack':side;
 let values=path(authored,t);
 if(!active&&m.prepared){values=lerp(ready.slice(1),path(m.prepared,.22),.38);}
 let [x,y,z,hx,hy,hz,yaw,lean]=values;const hit=STRIKE_AT[side];
 const pulse=(a,b,c)=>t<a?0:t<=b?ease(clamp((t-a)/(b-a))):1-ease(clamp((t-b)/(c-b)));
 const serving=side==='serve',smash=side==='smash',volley=side==='volley',rescue=side==='rescue',taichi=side==='taichi',airborne=serving||smash;
 const readyWeight=!reactionLike(m)&&!serving?(1-clamp(m.run??0)*.60)*(active?Math.max(1-ease(clamp(t/.11)),ease(clamp((t-.88)/.12))):1):0;
 const dive=rescue?pulse(.11,.57,.98):0, balanceTai=taichi?pulse(.02,.41,.98):0;
 const taiPlant=taichi?ease(clamp(t/.22))*(1-ease(clamp((t-.85)/.15))):0;
 const rescueBack=rescue&&shot?.contact?.[0]<-.18;
 if(rescueBack){x-=1.38*dive;hx-=1.42*dive;yaw+=.65*dive;}
 const prep=serving?(serveStyle[shot?.skill]??serveStyle.standard):null;
 const jumpServe=serving&&prep!==serveStyle.standard;
 const trophy=serving?pulse(.11,.34+prep.rhythm*.058,.499):0;
 const driveLeg=serving?pulse(.29,.485,.70):0;
 const handPeak=serving?.318+prep.rhythm*.061:0;
 const tossRelease=jumpServe?.179+prep.rhythm*.025:handPeak;
 const tossPhase=serving?(t<tossRelease?clamp(t/tossRelease):1+clamp((t-tossRelease)/(.56-tossRelease))):0;
 if(serving){
  yaw+=(SERVE_STANCE_YAW*(1-ease(clamp(t/.25))))+prep.coil*trophy;const accent=pulse(.14,.32,.487);
  x+=prep.tossX*accent*.55;z+=.14*prep.pinpoint*accent;hx+=prep.coil*trophy;hy+=prep.rhythm*.41*accent
 }
 const plant=active?pulse(.04,hit-.09,.85):0;
 const brake=active?pulse(.19,hit, .93):0;
 const split=active&&!airborne?pulse(.015,.095,.19):0;
 const landing=active&&airborne?pulse(hit+(serving?.016:.04),hit+(serving?.125:.20),.96):0;
 const lift=active&&jumpServe?pulse(.365,.536,.76)*.72:active&&airborne?pulse(hit-(smash?.21:.11),hit+(serving?.016:0),hit+(smash?.23:.115))*(smash?.235:.127):0;
 const windup=active?pulse(.03,hit-.16,hit):0;
 const volleyPlant=active&&volley?pulse(.17,.56,.94):0;
 const quickLoad=side==='speedSurge'?pulse(.10,.49,.82)*.14:0;
 const serveDip=serving&&active?pulse(.015,.118,.195):0;
 const drop=serveDip*.087+quickLoad+windup*(smash?.174:serving?.13+prep.drop:.082)+landing*(smash?.135:.098)+split*.018+volleyPlant*.102;
 const trail=side==='back'||volleyBack||rescueBack?-1:1;
 const transfer=active?(brake*.091-windup*.093)*trail:0;
 // Hips initiate uncoiling before the shoulder line and stay continuous at impact.
 const ground=side==='fore'||side==='back';
 const lead=(ground?.082:serving?.052:.038)*pulse(.01,.32,.94);
 const pelvisTurn=active?path(authored,clamp(t+lead))[6]*(ground?.78:.64)+driveLeg*.085+(serving?SERVE_STANCE_YAW*.76*(1-ease(clamp(t/.25))):0):0;
 const drive=serving?serveAdvance(jumpServe?shot?.skill:null)*ease(clamp((t-(jumpServe?.335:.37))/(jumpServe?.375:.35))):0;
 const baseLoad=ground?.178*ease(clamp((t-.06)/(hit-.075-.06)))*ease(clamp((.96-t)/(.96-hit-.12))):0;
 const pitch=serving?(jumpServe?.34:.115)*pulse(.37,.57,.93):0;
 const step=Math.sin(m.time*16)*walk*(1-.89*plant)*(1-.88*volleyPlant)*(1-.69*Math.min(1,lift/.235));
 const travel=volleyPlant*.145+landing*(smash?.12:.10)+driveLeg*.062;
 const pelvis=[-.039*step+transfer,.91+.038*Math.abs(step)-drop+lift,.02+windup*.08-brake*.11-travel];
 const torso=[.032*step+transfer*.85,1.28+.038*Math.abs(step)-drop*.92+lift,-.045-lean*.22+windup*.045-brake*.08-travel];
 const neck=[.035*step+transfer*.72,1.57+.032*Math.abs(step)-drop*.87+lift,-.055-lean*.53+windup*.034-brake*.06-travel];
 for(const v of [pelvis,torso,neck])v[1]-=baseLoad+(.118+.009*Math.sin(m.time*4))*readyWeight;
 pelvis[2]+=.037*readyWeight;
 torso[2]-=.061*readyWeight;
 neck[2]-=.101*readyWeight;
 if(rescue){
  pelvis[1]-=.16*dive; torso[1]-=.25*dive;neck[1]-=.36*dive;
  pelvis[2]+=.09*dive; torso[2]-=.19*dive;neck[2]-=.36*dive;
 }
 if(taichi){
  pelvis[1]-=.145*balanceTai;torso[1]-=.137*balanceTai;neck[1]-=.13*balanceTai;
  pelvis[2]+=.055*balanceTai;torso[2]-=.045*balanceTai;neck[2]-=.05*balanceTai;
 }
 if(serving){
  // Tilt the body around the hips rather than elongating the jersey.
  for(const v of [neck,torso]){
   const rise=v[1]-pelvis[1],dz=v[2]-pelvis[2];
   v[1]=pelvis[1]+rise*Math.cos(pitch)+dz*Math.sin(pitch);
   v[2]=pelvis[2]+dz*Math.cos(pitch)-rise*Math.sin(pitch);
  }
  for(const v of [neck,torso,pelvis])v[2]-=drive;
 }
 if(stagger){
  const sway=stagger*(loose?-.075:-.042),duck=stagger*(loose?.10:.056),back=stagger*(loose?.172:.084);
  pelvis[0]+=sway*.65;pelvis[1]-=duck;pelvis[2]+=back*.67;
  torso[0]+=sway;torso[1]-=duck*.96;torso[2]+=back*.87;
  neck[0]+=sway;neck[1]-=duck*.82;neck[2]+=back;
 }
 if(side==='back'){
  const recoil=.085*pulse(.36,.605,.8);
  neck[2]+=recoil;torso[2]+=recoil;pelvis[2]+=recoil;
 }
 // The shoulder girdle rotates about the upper trunk as the tossing
 // arm rises, then reverses through contact. The same angle drives the
 // shirt and both clavicles. No adjustment is made to the ball trajectory.
 const attack=active&&!reactionLike(m)?1:0;
 const reachUp=airborne?pulse(hit-.122,hit+.012,hit+.18):0;
 const shoulderBank=attack*(airborne?
   -.14*(serving?trophy:pulse(.095,.35,.51))+.124*reachUp-.055*landing:
   trail*((volley?-.059:-.045)*windup+.044*pulse(hit-.10,hit+.11,.93))+
   (taichi?.042*Math.sin(t*Math.PI*2):0));
 const shoulder=k=>{
  const socket=k*.234,c0=Math.cos(shoulderBank),s0=Math.sin(shoulderBank);
  const v=rotY([socket*c0-.030*s0,-.082+socket*s0+.030*(c0-1),.013],yaw);
  // Match the same leaned upper-body frame as the jersey. Without this
  // correction the rear socket sinks into the shirt on forward rotation.
  {
   const up=unit(sub(neck,add(pelvis,[0,.137,0]))),c=[up[2],0,-up[0]];
   const spin=cross(c,v);
   return add(neck,add(v,add(spin,scale(cross(c,spin),1/(1+up[1])))));
  }
 };
 let headAxis=unit([hx,hy,hz]),faceNormal=unit(projectPlane([active?Math.sin(yaw)*.65:0,.19,1],headAxis));
 let weight=active&&shot?.contact&&shot?.direction?impactWeight(t,STRIKE_AT[side]):0;
 // Let the frame actually drop behind the serving shoulder before pronation.
 if(serving&&weight>0)weight=pulse(.428,.5,.627);
 if(taichi&&weight>0)weight=pulse(.52,.66,.83);
 if(serving)faceNormal=unit(cross([1,0,0],headAxis));
 let shuffle=0,retreat=0,wantedWrist=null,lunge=[0,0,0];
 if(weight>0){
   const normal=unit(shot.direction),ball=shot.contact;
   const face=sub(ball,scale(normal,shot.ballRadius??BALL_RADIUS));
   const baseShoulder=shoulder(1);
   const raw=sub(face,baseShoulder);
   const axis=projectPlane(raw,normal);
   const hasAxis=Math.hypot(...axis)>.015;
   let goalAxis=unit(hasAxis?axis:projectPlane(headAxis,normal));
   if(Math.hypot(...goalAxis)<.01)goalAxis=unit(projectPlane([1,0,0],normal));
   // Keep the racket on the hitting side for jammed balls; no axial flip.
   if(!serving){
    const preferred=unit(projectPlane(smash?[.12,1,0]:volley?[trail*.65,.78,0]:[trail,.31,0],normal));
    const blend=clamp((Math.hypot(...axis)-.42)/.55);
    goalAxis=unit(lerp(preferred,goalAxis,blend));
   }
   wantedWrist=sub(face,scale(goalAxis,FACE_FROM_GRIP));
   // Set feet behind a jammed ball instead of folding the forearm through the ribs.
   if(!serving&&!taichi){
    shuffle=smash?Math.min(0,face[0]-.12):trail*Math.min(0,trail*face[0]-(volley?.54:.56));
    if(side==="back")shuffle+=Math.min(0,face[0]+.8);
    wantedWrist[0]-=shuffle;
    retreat=Math.max(0,wantedWrist[2]-neck[2]+(smash?.31:.40));
    wantedWrist[2]-=retreat;
   }
   const across=sub(wantedWrist,baseShoulder),reach=Math.hypot(...across);
   // A controlled weight shift and leg drive absorb the remaining reach.
   // Bones retain constant lengths and the same elbow and wrist meshes.
   const extra=Math.max(0,reach-.667),v=unit(across);
   const shift=scale(v,extra);
   lunge=scale([clamp(shift[0],-.52,.52),clamp(shift[1],-.62,.31),clamp(shift[2],-.50,.50)],weight);
   neck.forEach((_,i)=>{neck[i]+=lunge[i];torso[i]+=lunge[i]*.84;pelvis[i]+=lunge[i]*(i===1?.75:.72)});
   headAxis=unit(lerp(headAxis,goalAxis,weight));
   // Keep the frame perpendicular to its shaft, smoothly rolling it closed/open.
   const targetNormal=(serving?normal[2]<0:dot(faceNormal,normal)<0)?scale(normal,-1):normal;
   const from=serving?unit(cross([1,0,0],headAxis)):faceNormal;
   const n=projectPlane(lerp(from,targetNormal,weight),headAxis);
   if(Math.hypot(...n)>.01)faceNormal=unit(n);
 }
 if(serving&&!measureServe&&shot.contact&&shot.direction&&!m.damage&&!m.reaction&&t>.355&&t<.735){
  // Solve the strike once in the uncorrected frame, not against the moving
  // racket drop. Blend the resulting single translation over the leg drive;
  // this prevents the hips juddering as the shaft turns over the shoulder.
  const strike=athletePose({...m,swing:{...shot,progress:hit}},true);
  const set=pulse(.355,hit,.735);
  const across=unit(cross(strike.headAxis,strike.faceNormal));
  const [u,v,w]=rotY(serveHeel,SERVE_BEVEL);
  const heelWorld=add(scale(across,u),add(scale(strike.headAxis,v),scale(strike.faceNormal,w)));
  const desired=add(strike.right.wrist,sub(heelWorld,scale(strike.headAxis,.673)));
  const correction=scale(sub(desired,strike.right.shoulder),set);
  for(const pos of [neck,torso,pelvis])for(let k=0;k<3;k++)pos[k]+=correction[k];
 }
 const reaction=m.reaction,react=reaction?ease(clamp(reaction.age/.45)):0;
 const defeat=reaction&&!reaction.won?defeatPerformance(reaction.age,reaction.duration):null;
 if(defeat){pelvis[1]-=.045*defeat.bow;torso[1]-=defeat.shoulderDrop*.75;neck[1]-=defeat.shoulderDrop;neck[2]-=.12*defeat.bow;}
 const head=add(neck,[0,.16,-.027]);
 // Keep the eyes on the contact plane for a beat after the release,
 // independent of whether the camera is orbiting the player.
 const tracking=attack&&shot?.contact?pulse(.035,hit-.03,hit+.305):0;
 const look=tracking?sub(shot.contact,head):[0,0,-1];
 const headYaw=tracking*(clamp(Math.atan2(-look[0],Math.max(.18,-look[2])),-.51,.51)-.26*yaw);
 const eyeLift=tracking*clamp(Math.atan2(look[1],Math.hypot(look[0],look[2])),-.31,.44);
 const headBank=-.31*shoulderBank;
 const headPitch=eyeLift+.07*readyWeight+.23*dive+(defeat?defeat.chin:reaction?-.12*react:0)+(stagger?(loose?-0.31:-0.17)*ease(clamp((rt-.26)/.64)):0)+(airborne?(serving?.26:.35)*(trophy+(smash?pulse(.18,.44,.73):0))-.11*landing:0);
 const guide=active&&shot?.drive ? .035*Math.sin(Math.PI*t) : 0;
 const authoredTarget=[x+(!active&&m.hand?clamp((m.hand.x-.5)*.24,-.09,.09):0),y+torso[1]-1.28,z-guide-drive-pitch*.59];
 let target=wantedWrist?lerp(authoredTarget,wantedWrist,weight):authoredTarget;
 if(stagger){
  const lookDown=ease(clamp((rt-.34)/.76));
  const hands=loose?[.52-.18*lookDown,1.20-.26*lookDown,-.34]:[.40-.10*lookDown,1.50-.27*lookDown,-.30-.14*lookDown];
  target=lerp(target,hands,Math.min(1,stagger*1.1+lookDown*.54));
 }
 if(reaction){
  const pump=.10*Math.sin(reaction.age*8)*react;
  target=lerp(target,reaction.won?[.42,1.90+pump,-.15]:[.39,.83,-.02],react);
  headAxis=unit(lerp(headAxis,reaction.won?[.17,.98,.04]:[.27,-.94,.19],react));
  faceNormal=unit(projectPlane([.10,.04,1],headAxis))
 }
 const rs=shoulder(1),ls=shoulder(-1);
 // Relative poles follow both the airborne shoulder and trunk rotation.
 // During the drop the elbow leads the wrist up, still outside the ribs.
 const up=serving?pulse(.19,.395,.53):0;
 const finish=serving?pulse(.395,.635,.985):0;
 const servicePole=lerp(lerp([.34,-.48,.14],[.46,.01,-.24],up),[.49,-.07,-.89],finish);

 const engaged=active?ease(clamp(t/.10))*ease(clamp((1-t)/.125)):0;
 const rightIdle=add(rotY([.48,1.06,.16],yaw*.43),lunge);
 rightIdle[2]-=drive;
 // Parallel-transport a bent elbow from a forward reference, avoiding
 // the IK pole crossing the arm axis as the racket sweeps past the chest.
 function transport(origin,goal,k,high){
  const dir=unit(sub(goal,origin)),ref=unit([0,high,-1]);
  const axis=cross(ref,dir),b=unit([k*.85,-.56,-.56*high]),spin=cross(axis,b);
  return add(origin,add(b,add(spin,scale(cross(axis,spin),1/Math.max(1e-6,1+dot(ref,dir))))));
 }
 const rp=serving?lerp(rightIdle,add(rs,servicePole),engaged):lerp(rightIdle,transport(rs,target,1,smash?1.4*pulse(.04,.36,.66):0),engaged);
 const right=jointChain(rs,target,rp,ARM_UP,ARM_LO);
 const backGrip=side==='back'&&active?ease(clamp(t/.19))*ease(clamp((.866-t)/.202)):m.prepared==='back'?.40:0;
 const toss=airborne?pulse(serving?.085:.02,serving?handPeak:.38,.68):0;
 const guideSupport=volley?pulse(.015,.16,.38)*(volleyBack?.49:.30):side==='fore'?pulse(.046,.120,.202)*.42:0;
 const balance=volley?pulse(.27,.59,.85):0;
 const cradle=serving?pulse(.003,.14,.282):0;
 const leftReady=serving?[
   -.27+prep.tossX*toss+.15*cradle-.115*landing-.09*driveLeg,
   1.16-.257*cradle-.125*serveDip+.96*toss+.94*lift-.11*landing-.35*driveLeg,
   -.35-.28*toss-.04*cradle+.19*landing-drive-pitch*.35
 ]:[-.34-.09*step+transfer*.6-(smash?.13*toss:0)-balance*.16,
  1.16+.045*step+(smash?.93:.84)*toss+lift*.85,-.35-.22*volleyPlant-.18*toss+.10*landing+balance*.11];
 // The free arm reaches out to track the bounce during the forehand
 // unit turn, then folds to the outside to balance the follow-through.
 if(side==='fore'&&active){
  const tracking=pulse(.025,.263,.545),unwind=pulse(.37,.675,.998);
  leftReady[0]+=.19*tracking-.20*unwind;
  leftReady[1]+=.238*tracking+.13*unwind;
  leftReady[2]-=.47*tracking-.31*unwind;
 }
 // The upper hand anchors to the same shaft. If either arm is at its
 // reach limit, distribute extra reach between both arms before solving.
 if(backGrip>0){
  const secondOrigin=sub(ls,scale(headAxis,.110));
  const otherReach=Math.hypot(...sub(right.wrist,secondOrigin));
  if(otherReach>.725){
   const midpoint=lerp(secondOrigin,rs,.5);
   let lo=0,hi=1;
   for(let i=0;i<14;i++){
    const u=(lo+hi)*.5;
    if(Math.hypot(...sub(lerp(right.wrist,midpoint,u),secondOrigin))>.725)lo=u;else hi=u;
   }
   Object.assign(right,jointChain(rs,lerp(right.wrist,midpoint,hi*ease(clamp(backGrip/.68))),rp,ARM_UP,ARM_LO));
  }
 }
 if(smash){
   const track=add(ls,[-.17,.55*toss-.26*(1-toss),-.33-.18*toss]);
   Object.assign(leftReady,lerp(leftReady,track,pulse(.02,.40,.96)));
 }
 if(volley){
   const spread=pulse(.025,.40,.96);
   const guard=add(ls,[-.19-.13*balance,-.28,-.32+.12*balance]);
   Object.assign(leftReady,lerp(leftReady,guard,spread));
 }
 if(rescue)Object.assign(leftReady,lerp(leftReady,add(ls,[-.40,-.36,-.26]),dive));
 if(side==='powerSurge')Object.assign(leftReady,lerp(leftReady,add(ls,[-.34,.18,-.24]),pulse(.10,.51,.90)));
 if(side==='speedSurge')Object.assign(leftReady,lerp(leftReady,add(ls,[-.22,-.28,-.45]),pulse(.10,.51,.90)));
 if(taichi)Object.assign(leftReady,lerp(leftReady,add(ls,[-.22,-.24,-.45]),balanceTai));
 const support=active&&serving?0:readyWeight;
 const shaftAcross=unit(cross(headAxis,faceNormal));
 // Left palm supports the near branch of the throat, not the grip or strings.
 const supportPoint=add(add(right.wrist,scale(headAxis,.299)),scale(shaftAcross,-.056));
 const leftTarget=lerp(lerp(lerp(leftReady,add(right.wrist,scale(headAxis,.235)),guideSupport),add(right.wrist,scale(headAxis,.110)),ease(clamp(backGrip/.68))),supportPoint,support);
 let other=stagger?lerp(leftTarget,loose?[-.47,1.46,-.27]:[.14,1.43,-.49],stagger*.81):leftTarget;
 if(side==="back"&&!stagger)other[2]-=.31*pulse(.715,.809,.96)*(1-ease(clamp(backGrip/.68)));
 if(reaction)other=lerp(other,reaction.won?[-.43,1.91+.10*Math.sin(reaction.age*8+.8),-.17]:[-.43,.91+.10*(1-(defeat?.breath??0)),-.06],react);
 if(serving){
  const fold=pulse(.358,.503,.997);
  other=lerp(other,add(ls,[-.115,-.50,-.246]),fold);
 }
 const leftIdle=add(rotY([-.46,1.04,-.06],yaw*.62),lunge);
 leftIdle[2]-=drive;
 const lp=serving?lerp(leftIdle,add(ls,[-.42,-.085,.28]),engaged):lerp(leftIdle,transport(ls,other,-1,smash?.7*toss:side==='back'?1.0*pulse(.63,.81,.99):0),engaged);
 const left=jointChain(ls,other,lp,ARM_UP,ARM_LO);
 const legs=[-1,1].map((k,i)=>{
  const swing=step*k,hip=add(pelvis,rotY([k*.139,0,0],pelvisTurn));
  const lead=volleyBack?i===1:i===0;
  const foreStep=volley?(lead?volleyPlant*.67:-volleyPlant*.15):brake*.10;
  const scissor=smash?.19*windup-.30*lift/.235-.22*landing:0;
  const stagger=(airborne?windup*.20-brake*.15+scissor:plant*.095)*(i?1:-1);
  const rearDraw=serving&&i?prep.pinpoint*pulse(.11,.35,.79)*.23:0;
  const serveLead=serving?(i?.20*trophy+.18*landing:-.19*trophy-.39*landing)-rearDraw+(jumpServe?(i?1:-1)*lift*.22:0):0;
  const toe=[k*(.181+.12*walk+plant*.11+split*.035+volleyPlant*.036)-k*rearDraw*.21+.17*swing+lunge[0]*(k*lunge[0]>0?1.40:.26),
   .097+.14*Math.max(0,swing)+split*.043+lift*(smash?(i?1.39:1.07):(i?1.03:.84))+((serving&&i)?landing*.12:0)+Math.max(0,lunge[1])*.77,
   .025-.26*swing+stagger+serveLead-(volley||lead?foreStep:0)+stagger*(i?.35:.06)+lunge[2]*(k>0?1.52:.28)];
  if(serving){
   const land=pulse(.48,.73,.995);
   toe[2]-=drive;
   if(i){toe[2]+=.42*land;toe[1]+=.30*land;}
   else toe[2]-=.12*land;
   // Keep the actual shoe plant from idle through the toss. The drive only
   // takes over when the leg springs up; in-air crossing is not a foot fault.
   const loose=ease(clamp((t-(jumpServe?.353:.372))/.104)),plant=servePlant(i);
   for(let j=0;j<3;j++)toe[j]=plant[j]+(toe[j]-plant[j])*loose;
  }
  if(rescue){toe[1]+=(i?.23:.15)*dive;toe[2]+=(i?.48:.27)*dive;}
  if(taichi){toe[0]=k*(.183+.076*taiPlant);toe[1]=.097;toe[2]=.025+(i?.12:-.12)*taiPlant;}
  // Rotate the knee guide with the hips on takeoff while keeping the
  // patella aimed over the planted shoe as the load reverses.
  const flex=volleyPlant*.048+windup*.027;
  const guideX=k*(.24+flex)+.07*Math.sin(pelvisTurn)+.23*(toe[0]-k*.181);
  const leg=jointChain(hip,toe,[guideX,.46+lift,-.48-drive-.08*windup],.412,.442);
  leg.pitch=smash?lift*(i?-.82:1.32)-landing*.075:(volley&&lead?-.09*volleyPlant:serving?(i?.14*driveLeg+.19*landing:-.12*driveLeg+.05*landing):0);
  return leg;
 });
 if(!serving&&wantedWrist){
  const correction=scale(sub(target,right.wrist),weight);
  correction[0]+=shuffle*weight;correction[2]+=retreat*weight;
  for(const v of [pelvis,torso,neck,head,...[right,left,...legs].flatMap(a=>[a.shoulder,a.elbow,a.wrist])])v.forEach((_,i)=>v[i]+=correction[i]);
  // Reach low balls by bending the knees, never by sinking through the court.
  for(const [i,leg] of legs.entries())if(taichi||leg.wrist[1]<.096){
   const foot=taichi?[(i?1:-1)*(.183+.076*taiPlant),.097,.025+(i?.12:-.12)*taiPlant]:[leg.wrist[0],.096,leg.wrist[2]];
   Object.assign(leg,jointChain(leg.shoulder,foot,add(leg.elbow,[0,0,-.2]),.412,.442));
  }
 }
 // Forehand transfers across onto the left lead foot, two-handed
 // backhand onto the right. Hold the diagonal plant through impact,
 // then lift the foot again to return to the ready stance.
 if(ground&&active&&!damage&&!reaction){
  const lockStart=hit-.095,unlock=hit+.105;
  const settle=ease(clamp((t-.055)/(lockStart-.055)));
  const exit=ease(clamp((t-unlock)/(.965-unlock)));
  const stride=settle*(1-exit);
  const flight=(from,to)=>Math.sin(Math.PI*clamp((t-from)/(to-from)))**2;
  const blend=ease(clamp(t/.10))*ease(clamp((1-t)/.13));
  legs.forEach((leg,i)=>{
   const k=i?1:-1,lead=i===(side==='back'?1:0);
   const foot=[k*(.183+stride*(lead?.124:.046)),
    .097+(lead?.118:.065)*flight(.055,lockStart)+(lead?.090:.048)*flight(unlock,.965),
    .025+stride*(lead?-.50:.18)];
   // Preserve a genuine wide plant even when the upper body has been
   // corrected for reaching the ball. Keep the knee over the toe line.
   const goal=lerp(leg.wrist,foot,blend);
   const knee=add(leg.shoulder,[k*(lead?.18:.11)+.16*(goal[0]-leg.shoulder[0]),-.43,-.47]);
   Object.assign(leg,jointChain(leg.shoulder,goal,knee,.412,.442));
   leg.pitch=0;
  });
 }
 const pose={defeat,shoulderBank,headYaw,headBank,readySupport:support,drive,pitch,loose,stagger,side,volleyBack,t,active,jumpServe,tossPhase,tossRelease,serveStyle:prep?.name??null,headPitch,backGrip,headAxis,faceNormal,yaw,pelvisTurn,pelvis,torso,neck,head,right,left,legs,volleyPlant,airLift:lift,landing};
 if(side==='taichi'&&!damage&&!reaction&&Number.isFinite(shot?.holdPhase)){
  const blend=t<hit?1-ease(clamp(t/.50)):ease(clamp((t-.81)/.19));
  if(blend>0){
   const base=athletePose({...m,run:0,swing:null,prepared:null});
   const hold=taiHoldPose(base,shot.holdPhase+(t-hit)*T_STROKE.taichi/T_STROKE.taichiHold,jointChain);
   return blendTaiStrike(pose,hold,blend,jointChain);
  }
 }
 if(serving&&active&&!damage&&!reaction&&t<.16){
  const base=athletePose({...m,presentation:null,run:0,swing:null,prepared:null},measureServe);
  return bridgeServe(pose,routinePose(base,{kind:'ready',age:m.time??0},jointChain,ARM_UP,ARM_LO),jointChain,ARM_UP,ARM_LO);
 }
 return damage?damagePose(pose,damage,jointChain):pose;
}
