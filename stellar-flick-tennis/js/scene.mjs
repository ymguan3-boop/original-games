import {createPlayerRoutine,presentedBall,serveProgress} from './player-routines.mjs?v=94';
import {signatureElement,signatureBeat,sideStrikeCamera,createSignatureImpact} from './signature-impact.mjs?v=92';
import {isTacticalPose,QUICK_POSE_SECONDS} from './tactical-pose.mjs?v=75';
import {contactMedium} from './racket-contact.mjs?v=71';
import {broadcastLights,makeFootprint,frameBudget} from './match-light.mjs';
import {windCloneFrame} from './wind-clone.mjs?v=62';
import {defeatCamera} from './defeat-performance.mjs';
import {createSkillVFX46} from './skill-vfx46.mjs?v=71';
import {specialFilmFrame} from './special-film.mjs?v=84';
import {createBuffAura} from './buff-aura.mjs?v=77';
import {yinYangGeometry} from './emergency.mjs?v=37';
import {heatState} from './rally-heat.mjs?v=27';
import {damageBallMotion,sampleMotion} from './ball-physics.mjs?v=27';
import {makeTennisBall} from './ball-model.mjs?v=52';
import {makeArray,arrayState} from './racket-array.mjs?v=30';
import {CHAMPION_RACKETS,CHAMPION_SERVES} from './champion-rackets.mjs?v=98';
import {majorVenue} from './major-venues.mjs?v=52';
import {damageProgress} from './damage-pose.mjs?v=23';
import {buildHand} from './anatomy.mjs?v=91';
import {liveCameraTarget,easeLiveCamera,staticLens,applyLiveLens,applyLiveDolly,makeOpeningCamera,updateOpeningCamera,openingCameraTarget} from './live-camera.mjs?v=52';
import * as T from '../vendor/three.module.js';
import {buildAthlete} from './athlete.mjs?v=98';
import {software} from './software.mjs?v=64';
import {beveledBox,pixelRatioForQuality} from './model-detail.mjs?v=11';
import {athletePose,serveContact,STRIKE_AT,T_STROKE,FACE_FROM_GRIP,BALL_RADIUS,DAMAGE_IMPACT,impactWeight,serveBall} from './stroke.mjs?v=98';
const V=(...n)=>new T.Vector3(...n), clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
import {COURT_PALETTES as courts,createCourt,createNet} from './court-materials.mjs?v=62';
const basic=(color,opts)=>new T.MeshBasicMaterial({color,...opts});
const mesh=(parent,g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o};
function strokes(parent,a,c,opacity=1){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));
 const o=new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:opacity<1,opacity,depthWrite:opacity===1}));parent.add(o);return o;
}
export function createDetach(dropGrip,dropRacket){
 const origin=V(),rotation=new T.Quaternion(),landingQuat=new T.Quaternion(),eul=new T.Euler(),spin=new T.Quaternion(),bounds=V();
 let releaseKey=null,outward=1;
 function detach(actor,side,key,t,chosenRacket='starter'){
  if(key!==releaseKey){
   actor.racket.getWorldPosition(origin);actor.racket.getWorldQuaternion(rotation);releaseKey=key;
   outward=actor.root.userData?.pose?.volleyBack||actor.root.userData?.pose?.side==='back'||(origin.x-actor.root.position.x)*(side?-1:1)<-.035?-1:1;
   dropRacket.userData.setFinish(chosenRacket,side===1);
  }
  const facing=side?-1:1,tau=Math.max(0,t-DAMAGE_IMPACT);
  const travel=1-Math.exp(-tau*1.82),spinTime=Math.min(tau,1.19)*clamp(tau/.20,0,1),settle=clamp((tau-.34)/.84,0,1);
  dropGrip.position.copy(origin);
  dropGrip.position.x+=outward*facing*(1.85*travel);
  dropGrip.position.z+=facing*(.78*travel-1.27*(1-Math.exp(-tau*5)));
  // Pivot is at the grip; flatten the racket after the first bounce.
  // Oriented-extents floor clamp keeps both handle and rim clear of court.
  landingQuat.setFromEuler(eul.set(-Math.PI/2,0,facing*.66));
  spin.setFromEuler(eul.set(-spinTime*6.7,spinTime*.76,spinTime*6.5*facing));
  dropGrip.quaternion.copy(rotation).multiply(spin).slerp(landingQuat,settle*settle*(3-2*settle));
  let minY=0;
  for(const x of [-.2,.2])for(const y of [-.28,.65])for(const z of [-.043,.043]){
   bounds.set(x,y,z).applyQuaternion(dropGrip.quaternion);
   minY=Math.min(minY,bounds.y)
  }
  const dropBase=.022+.14*Math.exp(-Math.max(0,tau-.64)*5)*Math.abs(Math.sin(Math.max(0,tau-.64)*12));
  const airborne=origin.y+1.5*tau-5.65*tau*tau;
  dropGrip.position.y=Math.max(-minY+dropBase,airborne);
  dropGrip.userData.grounded=airborne<=-minY+dropBase;
  if(tau<1e-5)dropGrip.position.y=origin.y;
  dropGrip.visible=true;
  // (origin is the actual racket group centre, not the athlete grip pivot).
  dropRacket.position.y=0;dropGrip.updateMatrixWorld(true);
 }
 detach.reset=()=>{releaseKey=null;dropGrip.visible=false};
 detach.matches=key=>key===releaseKey;
 return detach;
}
import {craftRacket,inlayAnchor,snappedBed} from './racket-craft.mjs';
export const racketFinishes={
 ...Object.fromEntries(Object.entries(CHAMPION_RACKETS).map(([id,r])=>[id,r.finish])),
 starter:[0xecf15c,0xe6f1ff,0x24324c],swift:[0x4bfff0,0xcafffc,0x123b47],long:[0x74a8ff,0xe5eeff,0x292669],power:[0xff806a,0xffdac0,0x6b243f],nova:[0xdf94ff,0xf8e9ff,0x51277d],apex:[0xffc44f,0xfff1bb,0x44301c]
};
export function racket(parent,m){
 const g=new T.Group();g.name='racket';parent.add(g);
 const craft=craftRacket(g,m);
 const frays=strokes(g,snappedBed(0).flat(),0xffdebd,.97);
 frays.name='broken-strings';frays.visible=false;frays.frustumCulled=false;
 g.userData.setBreak=age=>{
  const cut=age!==null&&age>=0;
  craft.setCut(cut);frays.visible=cut;
  if(cut){
   const list=snappedBed(age),attr=frays.geometry.attributes.position;
   attr.array.set(list.flat());attr.needsUpdate=true;
   g.userData.frays=list;
  }else g.userData.frays=null
 };
 const crownInlays=new T.Group();crownInlays.name='championship-inlays';g.add(crownInlays);crownInlays.visible=false;
 for(const [id,r] of Object.entries(CHAMPION_RACKETS)){
  const pattern=r.passive.pattern,marks=[],throat=[];
  const poly=(path,out)=>{for(let i=1;i<path.length;i++)out.push(...path[i-1],...path[i])};
  for(const sign of [-1,1]){
   // Court-inspired patterns around the frame, visible from both faces.
   for(let k=0;k<32;k++){
    const q=k*Math.PI/16;
    if(pattern==='ice'&&k%8!==0||pattern==='dust'&&k%4>1||pattern==='leaf'&&k%4!==1||pattern==='pulse'&&k%2!==0)continue;
    const [xx,yy,z]=inlayAnchor(id,q,sign),d=pattern==='pulse'?.011:.009;
    poly([[xx-d,yy,z],[xx,yy+d,z],[xx+d,yy,z],[xx,yy-d,z],[xx-d,yy,z]],marks);
    if(pattern==='pulse')poly([[xx-d,yy-d,z],[xx+d,yy+d,z]],marks)
   }
   const z=sign*.0245,y0=.057;
   const badge=pattern==='ice'?[[-.025,0],[.025,0],[0,0],[0,.026],[0,-.026]]:
    pattern==='dust'?Array.from({length:17},(_,i)=>[Math.cos(i*Math.PI/8)*.027,Math.sin(i*Math.PI/8)*.027]):
    pattern==='leaf'?[[-.029,-.023],[0,.026],[.027,-.022],[0,-.012],[-.029,-.023]]:
    [[-.032,-.020],[-.005,.016],[-.003,-.004],[.030,.023]];
   poly(badge.map(([x,y])=>[x*.59,y0+y*.50,z]),throat);
  }
  const group=new T.Group();group.name=id+'-champion-mark';crownInlays.add(group);
  strokes(group,marks,r.finish[1],.96);strokes(group,throat,r.finish[1],.94)
 }
 g.userData.setFinish=(key,away=false)=>{
  const finish=away?[0xffc497,0xffeee7,0x532732]:racketFinishes[key]||racketFinishes.starter;
  craft.setFinish(away?'starter':key,finish);
  crownInlays.visible=!away&&Object.hasOwn(CHAMPION_RACKETS,key);
  for(const x of crownInlays.children)x.visible=x.name===key+'-champion-mark';
  g.parent.userData.finish=finish;g.userData.finish=finish;
 };
 return g;
}
export function layoutCamera(camera,w,h,film=false){
 const aspect=w/h, k=clamp((1.08-aspect)*1.8,0,1), y=(10.6+19.4*k)*(film?.85:1),z=24.2+2.8*k+(film?1:0);
 const near=14.5, far=-11.885;
 const angle=(Math.atan2(y,z-near)+Math.atan2(y,z-far))/2;
 camera.position.set(0,y,z);camera.rotation.set(-angle,0,0);
 const d=(z-near)*Math.cos(angle)+y*Math.sin(angle);
 camera.aspect=aspect;
 const tan=Math.max((7.60-.45*k)/d/aspect, Math.tan(Math.atan2(y,z-near)-angle)/(aspect<.85?.58:.62));
 camera.fov=2*Math.atan(tan)*180/Math.PI;camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
}
export const AIM_BOUNDS={x:3.8,near:-2.2,far:-11.35};
/** Player eye view; fit the opposite baseline plus a practical aim grid on phones. */
export function layoutAimCamera(camera,w,h,player,contact){
 const aspect=Math.max(.23,w/h),eyeY=1.68;
 // Pull the eye-height camera back only as far as needed to include the
 // actual contact. Near-body and overhead contacts otherwise clip behind the lens.
 const realContact=contact&&[contact.x,contact.y,contact.z].every(Number.isFinite);
 const eyeX=player.x+.042+(realContact?(contact.x-player.x)*.45:0);
 const eyeZ=realContact?Math.max(player.z-.14,contact.z+1.7+Math.abs(contact.x-eyeX)*.85):player.z-.14;
 const depth=Math.max(3.2,eyeZ+5.65);
 camera.position.set(eyeX,eyeY,eyeZ);
 camera.lookAt(0,.12,Math.min(3.6,eyeZ-5));
 camera.aspect=w/h;camera.zoom=1;
 const tanX=clamp((5.20+Math.abs(eyeX)*.22)/depth,.42,1.24);
 camera.fov=2*Math.atan(clamp(tanX/aspect,realContact?.68:.27,1.55))*180/Math.PI;
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
}
function aimingMarker(scene){
 const g=new T.Group();g.name='opponent-landing-target';scene.add(g);g.visible=false;
 for(const [inner,outer,color,opacity,y] of [[.78,1,0xffb963,1,.039],[1.12,1.25,0xffb963,.56,.045],[0,.18,0xfff4c2,.94,.047]]){
  const r=makeRing(g,color,inner,outer,opacity,y);r.material.depthTest=false;r.renderOrder=15;
 }
 const pin=strokes(g,[0,.06,0,0,1.18,0],0xffb65d,.78);pin.material.depthTest=false;pin.renderOrder=15;
 const gem=mesh(g,new T.OctahedronGeometry(.11),basic(0xfff1ce,{depthTest:false,depthWrite:false}),0,1.19);gem.renderOrder=16;
 return g
}
function canvasTexture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export const STADIUM_ART = {
 court:{hard:'court-hard.webp',clay:'court-clay.webp',grass:'court-grass.webp'},
 crowd:'crowd-atlas.webp',
 atlas:{cols:4,rows:2}
};
export function spectatorFrame(time,shift,boost=0){
 const f=((time*.71+shift)%6.1+6.1)%6.1;
 return f>(5.45-boost*1.45)?1:0;
}
function imageAsset(file,onLoad){
 if(typeof Image!=='function')return null;
 const im=new Image();im.decoding='async';im.onload=()=>{if(im.naturalWidth&&im.naturalHeight)onLoad(im)};
 im.src=new URL('../assets/'+file,import.meta.url).href;return im
}
import {createPavilion} from './stadium.mjs';
import {quickVenue as localPark} from './major-venues.mjs?v=52';
function arena(s){
 const court=createCourt(s),stands=createPavilion(s,true);
 createNet(s);
 return {...stands,surface(key,im,venue){
  const place=venue||localPark(key);
  court.surface(key,im,place);
  stands.setTheme(key,place);
 }};
}
// Shared metre-based marker model. CPU and GPU project the same centres and radii.
export function courtGuides(state){
 const p=state.player,r=state.hitRadius,c=state.contact,k=state.skillTarget,l=state.volleyLanding;
 if(state.cinematic||state.phase!=='rally'||!p||!(r>0)||![p.x,p.z,r].every(Number.isFinite))return null;
 return {
  range:{x:p.x,z:p.z,r},
  ...(state.taiChi?{taiChi:{x:state.taiChi.x,z:state.taiChi.z,r:1.26}}:{}),
  target:state.incoming&&c&&[c.x,c.z].every(Number.isFinite)?{x:c.x,z:c.z,r:.31}:null,
  ...(k&&[k.x,k.z].every(Number.isFinite)?{skillTarget:{x:k.x,z:k.z,r:.45,kind:k.kind}}:{}),
  ...(l&&[l.x,l.z].every(Number.isFinite)?{volleyLanding:{x:l.x,z:l.z,r:.15,bounced:l.bounced}}:{})
 }
}
function makeRing(scene,color,inner,outer,opacity,y){
 const ring=mesh(scene,new T.RingGeometry(inner,outer,64),basic(color,{transparent:true,opacity,depthWrite:false}),0,y);
 ring.rotation.x=-Math.PI/2;return ring
}
const skillStroke={...Object.fromEntries(Object.keys(CHAMPION_SERVES).map(id=>[id,'serve'])),windVolley:'volley',iceVolley:'volley',waterVolley:'volley',thunderSmash:'smash',fireSmash:'smash',earthSmash:'smash',racketPulse:'serve',racketGale:'serve',racketFrost:'serve',racketBlaze:'serve',racketNova:'serve',racketCrown:'serve'};
export function cinematicStroke(cine,kind,fallback){
 const requested=cine?.animationStroke??cine?.stroke??skillStroke[cine?.skill]??kind;
 return Object.hasOwn(STRIKE_AT,requested)?requested:fallback
}
export function createScene(canvas,{quality='auto',liveCinema=false}={}){
 let liveLens=staticLens(),liveFraming=null,openingFrame=null,entryWave=null;
 const opening=makeOpeningCamera(),playerRoutine=createPlayerRoutine();
 let renderer=null,fx=null,w=0,h=0,clock=0,key,venue=null,venueId=null,ratio,aiming=null,lastAimPlayer=null,damageView=null,counterView=null,cinematicSide=null,cinematicContact=null;
 if(quality!=='cpu')try{
  const opts={alpha:false,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);
  if(gl&&typeof gl.getParameter==='function')renderer=new T.WebGLRenderer({...opts,canvas,context:gl});
 }catch{}
 const cpu=!renderer,scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.05,160);
 const aura=createBuffAura(scene);
 const strike3D=createSignatureImpact(T,scene);
 const motionPreference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let liveSignature=null;
 function queueSignature(id,point,body=false){
  if(strike3D&&signatureElement(id)&&[point?.x,point?.y,point?.z].every(Number.isFinite))liveSignature={id,point:{...point},age:0,body};
 }
 function clearSignature(){liveSignature=null;strike3D?.clear();}

 scene.background=new T.Color(0x10122e);scene.fog=new T.Fog(0x313262,42,91);
 const stadium=cpu?null:arena(scene);
 const textures={},requests=new Map();let expired=false,crowdPulse=0,lastScore='';
 const illuminate=broadcastLights(scene),budget=frameBudget();
 const feet=cpu?[]:[makeFootprint(scene),makeFootprint(scene)];
 const currentTier=()=>quality==='auto'&&budget.narrow?'low':quality;
 const frame=()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.27,metalness:.40});
 const taiField=new T.Group();taiField.name='taichi-ground';taiField.visible=false;scene.add(taiField);
 if(!cpu){
   for(const [i,{points,color}] of yinYangGeometry().entries()){
    const shape=new T.Shape();points.forEach(([x,z],j)=>j?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
    const panel=mesh(taiField,new T.ShapeGeometry(shape,64),basic(color,{transparent:true,opacity:.91,depthWrite:false}),0,.035+i*.003,0);
    panel.rotation.x=-Math.PI/2;panel.renderOrder=5+i;
   }
   const edge=makeRing(taiField,0xffd77d,1.015,1.04,.95,.050);edge.renderOrder=10;
 }
 const players=[buildAthlete(scene,racket,frame(),false),buildAthlete(scene,racket,frame(),true)];
 const fpvGrip=new T.Group();fpvGrip.name='first-person-racket-grip';camera.add(fpvGrip);scene.add(camera);fpvGrip.visible=false;
 const aimRacket=racket(fpvGrip,frame());aimRacket.position.y=.16;
 const skin=new T.MeshStandardMaterial({color:0xe3a27f,roughness:.81});
 const sleeve=new T.MeshStandardMaterial({color:0x086473,roughness:.88});
 const band=new T.MeshStandardMaterial({color:0xebfbff,roughness:.92});
 const hand=buildHand(T,fpvGrip,skin,1,true);hand.rotation.y=.628;
 const forearm=mesh(fpvGrip,new T.CylinderGeometry(.042,.070,.33,24),skin,0,-.182,.114);forearm.rotation.x=-.31;
 const cuff=mesh(fpvGrip,new T.CylinderGeometry(.049,.060,.071,24),band,0,-.064,.077);cuff.rotation.x=-.31;
 const cuff2=mesh(fpvGrip,new T.CylinderGeometry(.07,.081,.16,24),sleeve,0,-.361,.171);cuff2.rotation.x=-.31;
 const target3d=cpu?null:aimingMarker(scene);
 const dropGrip=new T.Group();dropGrip.name='detached-racket-carrier';scene.add(dropGrip);
 const dropRacket=racket(dropGrip,frame());dropRacket.position.y=.16;dropGrip.visible=false;
 let chosenRacket='starter',chosenRival='quick-normal',cloneView=null;
 const doubles=[null,null],smoke=new T.Group();smoke.name='wind-shadow-smoke';scene.add(smoke);
 let smokeTexture;
 function syncSmoke(puffs){
  if(cpu)return;
  if(!smokeTexture&&puffs.length){
   const n=64,pixels=new Uint8Array(n*n*4);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(x+.5)/n*2-1,dy=(y+.5)/n*2-1,r=Math.hypot(dx,dy);
    const noise=.80+.13*Math.sin(8*dx+11*dy)+.07*Math.sin(19*dx-14*dy);
    const a=Math.max(0,1-r)*noise;
    pixels.set([216,251,243,Math.round(255*a*a)],4*(y*n+x));
   }
   smokeTexture=new T.DataTexture(pixels,n,n);smokeTexture.needsUpdate=true;
  }
  while(smoke.children.length<puffs.length){
   const o=new T.Sprite(new T.SpriteMaterial({map:smokeTexture,color:0xafffea,transparent:true,depthWrite:false}));
   o.renderOrder=6;smoke.add(o);
  }
  smoke.children.forEach((o,i)=>{
   const p=puffs[i];o.visible=!!p;
   if(p){o.scale.set(p.size*2,p.size*2,1);o.position.set(p.x,p.y,p.z);o.material.opacity=p.alpha;}
  });
 }
 function doublesFor(side){
  if(!doubles[side])doubles[side]=[0,1].map(i=>{
   const d=buildAthlete(scene,racket,frame(),side===1);
   d.root.name='wind-shadow-double-'+side+'-'+i;d.root.rotation.y=side?Math.PI:0;
   d.root.userData.windDouble=true;
   return d;
  });
  return doubles[side];
 }
 function renderDoubles(sequence,contact,direction){
  for(const group of doubles)for(const d of group??[])d.root.visible=false;
  cloneView=null;
  if(!sequence){syncSmoke([]);return;}
  const {side,t,puffs,lanes}=sequence,sign=side?-1:1;
  const rigs=[];
  if(lanes.some(l=>l.alpha>.07))doublesFor(side).forEach((d,i)=>{
   const lane=lanes[i];if(lane.alpha<=.07)return;
   d.root.visible=true;d.root.position.set(lane.x,0,lane.z);
   if(side)d.setIdentity(chosenRival);
   const finish=side?'starter':chosenRacket;
   if(d.finish!==finish){d.racket.userData.setFinish(finish,side===1);d.finish=finish;}
   // A clone attacking from across the court is solved at the *actual*
   // racket/ball contact, while nonattacking doubles keep their own stances.
   const dt=t-1.56,hit=STRIKE_AT.volley;
   const swing=contact&&(lane.active||!sequence.remote)&&t>.84?
    {side:'volley',skill:'windVolley',progress:dt<0?hit*clamp((t-.84)/.72,0,1):clamp(hit+(1-hit)*dt/.55,0,1),
     volleyBack:(contact.x-lane.x)*sign<-.09,
     contact:lane.active?[(contact.x-lane.x)*sign,contact.y,(contact.z-lane.z)*sign]:[i?-.64:.64,1.16,-.80],
     direction:direction?[direction.x*sign,direction.y,direction.z*sign]:[.22,.08,-1]}:null;
   d.root.userData.pose=d.apply({time:clock-i*.24,run:lane.run*.56,swing});
   d.root.updateMatrixWorld(true);
   // Leave the original kit depth-tested and opaque. Fading mesh parts
   // independently lets the scalp render on top of the hair in WebGL.
   // Smoke alone reveals and hides the solid double on both renderers.
   rigs.push({rig:d.root,side,opacity:1,active:lane.active});
  });
  syncSmoke(puffs);cloneView={rigs,puffs};
 }
 const detach=createDetach(dropGrip,dropRacket);
 function setRival(id){chosenRival=id||'quick-normal';players[1].setIdentity(id)}
 function setRacket(key='starter'){chosenRacket=key;players[0].racket.userData.setFinish(key);aimRacket.userData.setFinish(key);}
 players[1].racket.userData.setFinish('starter',true);setRacket();
 const swarm=makeArray(scene);
 const playerRig=players[0].root,opponentRig=players[1].root;opponentRig.rotation.y=Math.PI;
 const ball=makeTennisBall();scene.add(ball);
 const lastBall=V(),rollDir=V(),rollAxis=V();let lastVisible=false,lastRally=-1,lastBallPhase='',lastDamage=null,deflection=null;
 const shadows=[];
 const cueRange=cpu?null:makeRing(scene,0x8aeee9,.966,1,.52,.025);
 const cueTarget=cpu?null:new T.Group();
 if(cueTarget){
  scene.add(cueTarget);
  makeRing(cueTarget,0xffdc75,.80,1,.98,.032);
  makeRing(cueTarget,0xffdc75,1.1,1.33,.29,.028);
  makeRing(cueTarget,0xfff2c8,0,.19,.86,.034);
 }
 const cueLanding=cpu?null:makeRing(scene,0xf9f6e6,.72,1,.82,.025);
 const cueSkill=cpu?null:new T.Group();
 if(cueSkill){
  scene.add(cueSkill);makeRing(cueSkill,0x59fff0,.88,1,.95,.041);
  makeRing(cueSkill,0x62efef,1.14,1.23,.40,.042);
  const centre=makeRing(cueSkill,0xd7fffa,.22,.33,.91,.043);centre.geometry.dispose();
  centre.geometry=new T.RingGeometry(.22,.33,4);centre.rotation.z=Math.PI/4;
 }
 if(!cpu){
 const blur=canvasTexture(96,96,c=>{const g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,'#121532d8');g.addColorStop(1,'#10102600');c.fillStyle=g;c.fillRect(0,0,96,96)});
 for(let i=2;i<4;i++){const o=mesh(scene,new T.PlaneGeometry(1,1),basic(0xffffff,{map:blur,transparent:true,depthWrite:false}));o.rotation.x=-Math.PI/2;shadows[i]=o}
 }
 const pt=V();function getScreenPoint(x,y,z){pt.set(x,y,z).project(camera);return{x:(1+pt.x)*w/2,y:(1-pt.y)*h/2,inDepth:Math.abs(pt.z)<=1,visible:Math.abs(pt.z)<=1&&Math.abs(pt.x)<=1&&Math.abs(pt.y)<=1}}
 const ray=new T.Raycaster(),ndc=new T.Vector2(),ground=new T.Plane(V(0,1,0),0),pGround=V();
 function aimPoint(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return{x:aiming?.x??0,z:aiming?.z??-7.2};
  const u=clamp(x/w,0,1),v=clamp(y/h,0,1),a=AIM_BOUNDS;
  ndc.set(u*2-1,1-v*2);ray.setFromCamera(ndc,camera);
  if(ray.ray.direction.y<-.002&&ray.ray.intersectPlane(ground,pGround)){
   return{x:clamp(pGround.x,-a.x,a.x),z:clamp(pGround.z,a.far,a.near)}
  }
  return{x:clamp((u*2-1)*a.x,-a.x,a.x),z:a.far}
 }
 const soft=cpu?software(canvas,getScreenPoint):null;
 const overlay=canvas.ownerDocument?.getElementById?.('groundFX');
 const detailedFX=createSkillVFX46(T,scene,cpu,{reduced:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
 if(cpu)renderer=soft;
 function resolution(){
  const native=pixelRatioForQuality(w,h,globalThis.devicePixelRatio||1,quality,cpu);
  ratio=quality==='auto'?Math.min(native,Math.max(.77,native*budget.scale)):native;
  stadium?.setQuality(currentTier(),w,h);
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
 }
 function resize(){
  const r=canvas.getBoundingClientRect();w=Math.max(1,Math.round(r.width||canvas.clientWidth||globalThis.innerWidth||375));h=Math.max(1,Math.round(r.height||canvas.clientHeight||globalThis.innerHeight||720));
  budget.reset();resolution();if(lastAimPlayer)layoutAimCamera(camera,w,h,lastAimPlayer.player,lastAimPlayer.contact);else layoutCamera(camera,w,h);
 }
 function setLiveCinema(v){liveCinema=!!v;liveLens=staticLens();liveFraming=null;openingFrame=null;}
 function setQuality(value){const next=['auto','low','ultra'].includes(value)?value:'auto';if(next!==quality){quality=next;resize()}return quality}
 function displayCourt(){
  stadium?.surface(key,textures[key],venue);soft?.setCourt(venue?.palette||courts[key],textures[key],venue);
  illuminate(key,venue);
 }
 function setCourt(k,majorId=null){
  const next=Object.hasOwn(courts,k)?k:'hard',theme=majorVenue(majorId,next)||null;
  if(key===next&&venue===theme)return;key=next;venue=theme;venueId=theme?majorId:null;displayCourt();
  if(!requests.has(next)){
   requests.set(next,imageAsset(STADIUM_ART.court[next],im=>{
    if(expired)return;textures[next]=im;if(key===next)displayCourt()
   }));
  }
 }
 function render(state,dt=.016){
  const entry=playerRoutine.update(state,dt);entryWave=null;
  if(quality==='auto'&&['serve','rally'].includes(state.phase)&&budget.sample(dt))resolution();
  clock+=dt;liveFraming=null;const priorOpening=openingFrame;openingFrame=null;
  const score=state.points?.join(':')+'/'+state.games?.join(':');
  if(lastScore&&lastScore!==score)crowdPulse=1;
  lastScore=score;crowdPulse=Math.max(0,crowdPulse-dt*.42);
  const crowdEnergy=Math.max(crowdPulse,state.cinematic||state.counter||state.damage?.kind? .63:0);
  stadium?.update(clock,crowdEnergy,camera);soft?.updateCrowd(clock,crowdEnergy);
  const focus=state.phase==='aim'&&state.aimFocus;
  if(focus&&state.player){
   lastAimPlayer={player:state.player,contact:focus.contact||state.ball};
   layoutAimCamera(camera,w,h,state.player,lastAimPlayer.contact);
   aiming={x:clamp(Number.isFinite(focus.x)?focus.x:0,-AIM_BOUNDS.x,AIM_BOUNDS.x),
    z:clamp(Number.isFinite(focus.z)?focus.z:-7.2,AIM_BOUNDS.far,AIM_BOUNDS.near),
    eyeY:camera.position.y,racket:fpvGrip};
   // Camera-mounted racket is held low on the non-obstructing right edge.
   // Constant angular offset and restrained settling preserve the selection area.
   const tan=Math.tan(camera.fov*Math.PI/360),depth=1.3;
   const easeIn=(1-Math.exp(-Math.max(0,focus.age||0)*15));
   const fit=clamp(tan*Math.min(camera.aspect,1)*1.36,.30,.83);
   fpvGrip.scale.setScalar(fit);
   fpvGrip.position.set(depth*tan*camera.aspect*.63,-depth*tan*(.58-.068*easeIn),-depth);
   fpvGrip.rotation.set(.065,-.40,-.36+.15*easeIn);
   camera.updateMatrixWorld(true)
  }else{
   aiming=null;lastAimPlayer=null;
   const active=liveCinema&&['serve','rally','point'].includes(state.phase)&&!state.pointEnd?.final&&!state.cinematic&&!state.counter&&!state.damage;
   layoutCamera(camera,w,h,active);
   if(active){
    openingFrame=updateOpeningCamera(opening,state,dt);
    const target=openingFrame?openingCameraTarget(state,w,h,openingFrame):liveCameraTarget(state,w,h);
    liveLens=openingFrame&&!priorOpening&&liveLens.zoom===1?target:easeLiveCamera(liveLens,target,dt);
    if(!cpu)applyLiveDolly(camera,liveLens);
    const base=applyLiveLens(camera,liveLens);
    liveFraming={...liveLens,base};
   }else liveLens=staticLens();
  }
  fpvGrip.visible=!!aiming;
  const b=state.ball||{x:.38,y:1,z:11.885},returnFilm=state.phase==='counter'&&state.counter,cine=returnFilm||state.cinematic;
  const windShot=cine?.skill==='windVolley'?cine:null,windFlash=state.phase==='rally'?state.windCloneFlash:null;
  const windSide=windShot?.side??windFlash?.side??0,windPlayer=windSide?state.opponent:state.player;
  const windContact=windShot?.contact??windFlash?.contact??windPlayer?.swing?.contact??b;
  const windDirection=windShot?.direction??windFlash?.direction??windPlayer?.swing?.direction;
  const wind=windPlayer?windCloneFrame(windShot,windPlayer,camera.aspect,windContact,windShot?null:windFlash):null;
  const special=cine?.feature==='emergency'||cine?.feature==='tactical'?specialFilmFrame(cine,cine.side===1?state.opponent:state.player,w/Math.max(1,h),STRIKE_AT[cine.stroke]??.42):null;
  counterView=null;cinematicContact=null;cinematicSide=cine?cine.side??0:null;
  const incomingDamage=state.phase==='damage'&&state.damage&&['drop','strings'].includes(state.damage.kind)?state.damage:null;
  const damageAge=incomingDamage?2.6*Math.max(0,incomingDamage.age||0)/(incomingDamage.duration||2.6):0;
  const damageKey=incomingDamage?[incomingDamage.kind,incomingDamage.side,incomingDamage.contact?.x,incomingDamage.contact?.z,incomingDamage.contact?.y].join(':'):null;
  if(!incomingDamage||damageAge<DAMAGE_IMPACT)detach.reset();
  damageView=null;
  let impactBall=null,tossBall=null,duelBall=null;
  const ending=state.pointEnd?.final&&state.pointEnd.age>=state.pointEnd.ballDuration?state.pointEnd:null;
  players.forEach((actor,i)=>{
   const a=(i?state.opponent:state.player)||{x:0,z:i?-12:12};
   const root=actor.root,sign=i?-1:1,raw=a.swing;
   const kind=raw?.kind??raw?.side;
   let swing=raw&&{side:kind,progress:raw.progress,skill:raw.skill,counter:!!raw.counter,travel:raw.travel?.map(v=>v*sign),holdPhase:raw.holdPhase,carryDistance:raw.carryDistance,anticipating:raw.anticipating};
   let contact=raw?.contact,direction=raw?.direction;
   const serving=state.serveMotion?.side===i?state.serveMotion:null;
   if(serving){
    swing={side:'serve',skill:serving.skill,progress:serveProgress(serving.age/serving.duration)};
    contact=serving.contact;direction=serving.direction;
   }
   const staged=special&&i===(cine.side??0);
   if(staged){
    const side=cine.stroke||cine.skill;
    swing=cine.feature==='tactical'?{side:cine.skill,progress:special.progress}:special.hold?
     {side:'taichiHold',progress:(special.holdProgress%1+1)%1}:
     {side,progress:special.progress,travel:cine.travel,carryDistance:cine.carryDistance,holdPhase:cine.holdPhase};
    contact=special.hold||cine.feature==='tactical'?null:cine.contact;direction=cine.direction;
   }else if(cine&&i===(cine.side??0)){
    const guess=(b.x-a.x)*sign<0?'back':'fore';
    const side=returnFilm?(Object.hasOwn(STRIKE_AT,cine.stroke)?cine.stroke:kind??guess):cinematicStroke(cine,kind,guess);
    const hit=STRIKE_AT[side]??.48;
    const t=2.60*cine.age/(cine.duration||2.60);
    const hold=!returnFilm&&signatureElement(cine.skill)?(side==='serve'?.070:windShot?.018:.106):0;
    const follow=Math.max(0,t-1.56-hold);
    swing={side,skill:cine.skill,counter:!!returnFilm||!!cine.countered&&!cine.copiedSkill,progress:t<1.56?(side==='serve'&&!cine.copiedSkill?serveProgress(t/1.56):hit*t/1.56):Math.min(1,hit+(1-hit)*follow/(.79-hold))};
    contact=cine.contact||contact||b;direction=cine.direction||direction||{x:0,y:.12,z:-sign};
    if(cine.copiedSkill&&side==='serve'){
     // Stage the original jump-serve clip without changing the real match's
     // contact, receiver position, score or rally trajectory.
     const [x,y,z]=serveContact(cine.skill);contact={x:a.x+x*sign,y,z:a.z+z*sign};
    }else if(cine.copiedSkill&&side!==cine.stroke&&side==='smash')contact={...contact,y:Math.max(contact.y,2.25)};
    else if(cine.copiedSkill&&side!==cine.stroke&&side==='volley')contact={...contact,y:Math.min(1.59,Math.max(.86,contact.y))};

   }
   const injured=incomingDamage&&i===(incomingDamage.side??0);
   if(injured){
    const side=Object.hasOwn(STRIKE_AT,incomingDamage.stroke)?incomingDamage.stroke:((b.x-a.x)*sign<0?'back':'fore');
    const hit=STRIKE_AT[side];
    swing={side,progress:damageProgress(hit,damageAge)};
    contact=incomingDamage.contact??b;direction={x:0,y:.12,z:-sign};
   }
   const quick=state.tacticalFlash;
   const readyToServe=state.phase==='serve'&&i===state.server&&!serving;
   // A lingering buff (or open-field hold) must not keep the server in a
   // celebration / rally stance after the HUD returns to the serve prompt.
   if(readyToServe&&!cine)swing=null;
   if(!readyToServe&&!cine&&!swing&&!a.moving&&!aiming&&!injured&&!ending&&quick?.side===i&&quick.age<QUICK_POSE_SECONDS&&isTacticalPose(quick.key)){
    swing={side:quick.key,progress:quick.age/QUICK_POSE_SECONDS};
   }
   if(wind?.remote&&i===windSide&&!injured)swing=null;
   const presentation=!swing&&!cine&&!injured&&!ending?playerRoutine.forPlayer(state,i,entry):null;
   if(i===0&&presentation?.kind==='entry')entryWave=presentation.progress;
   if(swing?.side==='volley')swing.volleyBack=((contact?.x??b.x)-a.x)*sign<-.09;
   const run=actor.run=injured?0:(actor.run||0)+((a.moving?1:0)-(actor.run||0))*Math.min(1,dt*18);
   // In a live follow-through the match already owns the landing mark.
   // The pose is measured from takeoff until the recovery step completes.
   const baseZ=a.z+sign*(raw?.serveAdvance??0);
   let vx=staged?special.x:a.x,vz=staged?special.z:baseZ;
   if(swing&&contact&&direction&&[contact.x,contact.y,contact.z,direction.x,direction.y,direction.z].every(Number.isFinite)&&Math.hypot(direction.x,direction.y,direction.z)>.001){
    const hit=STRIKE_AT[swing.side]??.48;
    const toLocal=(ox,oz)=>[(contact.x-ox)*sign,contact.y,(contact.z-oz)*sign];
    swing.direction=[direction.x*sign,direction.y,direction.z*sign];
    const frame=swing.progress,amount=impactWeight(frame,hit);
    if(swing.side==='rescue'){const end=staged?cine.foot:state.rescueMotion?.foot;swing.contact=toLocal(end?.x??vx,end?.z??vz);}
    if(amount>0&&swing.side==='taichi'){swing.contact=toLocal(vx,vz)}
    if(amount>0&&swing.side!=='taichi'&&!staged){
     // A one-step reach correction only when the articulated torso/arm falls short.
     // In contact the arm and racket remain rigid; the feet follow the translated body.
     let dx=0,dz=0;
     const length=Math.hypot(...swing.direction),nx=swing.direction[0]/length,nz=swing.direction[2]/length;
     for(let k=0;k<4;k++){
      const local=toLocal(a.x+dx,baseZ+dz),p=athletePose({time:clock,run,swing:{...swing,progress:hit,contact:local}});
      const ex=local[0]-nx*BALL_RADIUS-p.right.wrist[0]-p.headAxis[0]*FACE_FROM_GRIP;
      const ez=local[2]-nz*BALL_RADIUS-p.right.wrist[2]-p.headAxis[2]*FACE_FROM_GRIP;
      if(Math.hypot(ex,ez)<.001)break;
      dx+=ex*1.1*sign;dz+=ez*1.1*sign;
      const d=Math.hypot(dx,dz);if(d>.60){dx*=.60/d;dz*=.60/d;break}
     }
     vx+=dx*amount;vz+=dz*amount;
     swing.contact=toLocal(vx,vz);
     // The exact key pose gets a brief visible beat on both 30 and 60 fps displays.
     const age=(frame-hit)*(raw?.duration??T_STROKE[swing.side]??.53);
     if(!cine&&age>=-1e-6&&age<.022&&state.phase==='rally'){
      swing.progress=hit;impactBall=contact;
     }
    }
   }
   vx+=presentation?.x??0;vz+=presentation?.z??0;
   root.position.set(vx,0,vz);
   const loosen=injured&&incomingDamage.kind==='drop'&&damageAge>=DAMAGE_IMPACT;
   if(loosen&&!detach.matches(damageKey)){
    const strike=STRIKE_AT[swing.side]??.48;
    root.userData.pose=actor.apply({time:clock,run:0,swing:{...swing,progress:strike,
     contact:contact?[(contact.x-vx)*sign,contact.y,(contact.z-vz)*sign]:null}});
    root.updateMatrixWorld(true);detach(actor,i,damageKey,damageAge,chosenRacket);
   }else if(loosen)detach(actor,i,damageKey,damageAge,chosenRacket);
   actor.racket.visible=!loosen;
   actor.racket.userData.setBreak(injured&&incomingDamage.kind==='strings'&&damageAge>=DAMAGE_IMPACT?damageAge-DAMAGE_IMPACT:null);
   const reaction=staged?special.reaction:ending?{won:i===ending.side,age:ending.age-ending.ballDuration,duration:ending.duration-ending.ballDuration}:null;
   const pose=root.userData.pose=actor.apply({time:staged?(special.runTime??clock):clock,run:staged?special.run:reaction?0:run,swing:reaction?null:swing,reaction,presentation,damage:injured?{kind:incomingDamage.kind,age:damageAge}:null});root.updateMatrixWorld(true);
   const routineBall=presentedBall(pose,vx,vz,sign);if(routineBall)tossBall=V(...routineBall);
   if(cine&&i===(cine.side??0)&&contact)cinematicContact=contact;
   if(cine&&i===(cine.side??0)&&!special&&(returnFilm||signatureElement(cine.skill))&&(swing?.side!=='serve'||cine.copiedSkill)){
    const t=2.6*cine.age/(cine.duration||2.6),j=contact??b,n=direction??{x:0,y:.12,z:-sign};
    cinematicContact=j;
    if(returnFilm)counterView={age:t,side:i,stroke:swing.side,contact:j,direction:n,playerRig:root,racket:actor.racket};
    // Replay the incoming path into the fixed true strike, then carry the ball
    // away along outgoing velocity without mutating the engine's frozen ball.
    if(t<=1.56){
     const remain=1-t/1.56,q=remain*remain*.55+remain*.45;
     duelBall=V(j.x-sign*.43*q,j.y+.72*Math.sin(q*Math.PI*.84),j.z-sign*(returnFilm?5.35:2.48)*q);
    }else{
     const age=t-1.56,progress=Math.max(0,age-(returnFilm?0:windShot?.018:.106))*.62,len=Math.hypot(n.x,n.y,n.z)||1;
     duelBall=V(j.x+n.x/len*11.8*progress,Math.max(BALL_RADIUS,j.y+n.y/len*11.8*progress-4.9*progress*progress),
                j.z+n.z/len*11.8*progress);
    }
   }
   // Pure-spark serve keeps the real ball visible past the toss; no synthetic
   // screen ball or stripe fills the follow-through.
   if(!duelBall&&signatureElement(cine?.skill)&&cine?.contact&&i===(cine.side??0)&&swing?.side==='serve'){
    const age=2.6*cine.age/(cine.duration||2.6)-1.56,j=contact??b;
    if(age>=0){
     const n=direction??{x:0,y:-.18,z:-sign},travel=Math.max(0,age-.070),d=travel*7.3/(Math.hypot(n.x,n.y,n.z)||1);
     cinematicContact=j;
     duelBall=V(j.x+n.x*d,Math.max(BALL_RADIUS,j.y+n.y*d-1.88*travel*travel),j.z+n.z*d);
    }
   }
   if(injured)damageView={kind:incomingDamage.kind,side:i,age:damageAge,playerRig:root,racket:loosen?dropRacket:actor.racket,grounded:!!(loosen&&dropGrip.userData.grounded),contact:incomingDamage.contact};

   // Racket serve film uses a real world ball, starting in the palm and
   // reaching the engine's immutable contact coordinate at the same impact.
   if(!duelBall&&(serving||(cine&&i===(cine.side??0)&&!cine.copiedSkill&&Object.hasOwn(skillStroke,cine.skill)))&&swing?.side==='serve'&&swing.progress<=STRIKE_AT.serve){
    const end=contact??b;
    const [x,y,z]=serveBall(pose,[(end.x-vx)*sign,end.y,(end.z-vz)*sign],swing.skill);
    tossBall=V(vx+sign*x,y,vz+sign*z);
   }
   if(!cpu)feet[i](root,clock,i===0&&!!aiming,currentTier()==='low');
  });
  let faultBall=null;
  if(incomingDamage){
   const c=incomingDamage.contact??b,dir=incomingDamage.side===1?-1:1,u=damageAge-DAMAGE_IMPACT;
   if(u<=0)faultBall=V(c.x-.39*dir*-u,c.y+.46*-u,c.z+dir*3.3*u);
   else{
    if(lastDamage!==incomingDamage){lastDamage=incomingDamage;deflection=incomingDamage.motion||damageBallMotion(c,incomingDamage.side,state.court)}
    const p=sampleMotion(deflection,u);faultBall=V(p.x,p.y,p.z);
   }
  }
  if(special?.ball)duelBall=V(special.ball.x,special.ball.y,special.ball.z);
  ball.visible=(!entry||!!tossBall)&&(!!tossBall||!!duelBall||b.visible!==false&&!cine||!!faultBall||!!special&&!special.ball&&b.visible!==false);
  ball.position.copy(tossBall||duelBall||impactBall||faultBall||b);ball.userData.impact=!!impactBall||!!tossBall||!!duelBall||!!faultBall;// Roll around the direction of actual travel; the same mesh and radius are
  // used at contact, in films, on the court and in the model viewer.
  const continuous=lastVisible&&ball.visible&&lastRally===state.rally&&['rally','point'].includes(state.phase)&&['rally','point'].includes(lastBallPhase);
  rollDir.subVectors(ball.position,lastBall);rollDir.y=0;
  const travel=rollDir.length();
  if(continuous&&travel>1e-6&&travel<2.0){
   rollAxis.set(rollDir.z,0,-rollDir.x).normalize();
   const rolling=ball.position.y<=BALL_RADIUS+.002;
   ball.rotateOnWorldAxis(rollAxis,travel/BALL_RADIUS*(rolling?1:.12));
  }
  lastBall.copy(ball.position);lastVisible=ball.visible;lastRally=state.rally;lastBallPhase=state.phase;
  ball.scale.setScalar(1);
  const heat=heatState(state);ball.userData.heat=heat;
  ball.material.emissive.set(heat.intensity>0?heat.inner:0x91ac16);ball.material.emissiveIntensity=.10+heat.intensity*.85;
  if(!cpu){
   shadows[3].visible=dropGrip.visible;
   if(dropGrip.visible){shadows[3].position.set(dropGrip.position.x,.016,dropGrip.position.z);shadows[3].scale.set(.96,.57,1);shadows[3].material.opacity=.82/(1+2.2*dropGrip.position.y);}
   shadows[2].position.set(ball.position.x,.01,ball.position.z);shadows[2].scale.setScalar(.16+Math.min(.22,ball.position.y*.045));shadows[2].material.opacity=.70/(1+ball.position.y*.6);shadows[2].visible=ball.visible;


   target3d.visible=!!aiming;
   if(aiming){target3d.position.set(aiming.x,0,aiming.z);target3d.scale.set(.56,1,.56);}

  }
  const guides=courtGuides(state);
  taiField.visible=!!state.taiChi&&!aiming;
  if(taiField.visible){taiField.position.set(state.taiChi.x,0,state.taiChi.z);taiField.scale.set(1.26,1,1.26)}
  if(!cpu){
   cueRange.visible=!!guides;cueTarget.visible=!!guides?.target;cueSkill.visible=!!guides?.skillTarget;cueLanding.visible=!!guides?.volleyLanding;
   if(guides){
    const {range,target,skillTarget,volleyLanding}=guides;
    if(volleyLanding){cueLanding.position.set(volleyLanding.x,.027,volleyLanding.z);cueLanding.scale.setScalar(volleyLanding.r);cueLanding.material.opacity=volleyLanding.bounced?.96:.53;}
    cueRange.position.set(range.x,.025,range.z);cueRange.scale.setScalar(range.r);
    if(skillTarget){cueSkill.position.set(skillTarget.x,0,skillTarget.z);cueSkill.scale.set(skillTarget.r,1,skillTarget.r)}
    if(target){cueTarget.position.set(target.x,0,target.z);cueTarget.scale.set(target.r,1,target.r)}
   }
  }
  renderDoubles(wind,windContact,windDirection);
  if(windShot&&wind){
   const {eye,target,fov,blend}=wind.camera,baseQ=camera.quaternion.clone();
   camera.position.lerp(V(...eye),blend);camera.lookAt(V(...target));camera.quaternion.slerp(baseQ,1-blend);
   camera.fov+=(fov-camera.fov)*blend;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  if(special){
   const eye=V(...special.eye),aim=V(...special.target),baseQ=camera.quaternion.clone(),baseFov=camera.fov;
   camera.position.lerp(eye,special.blend);camera.lookAt(aim);camera.quaternion.slerp(baseQ,1-special.blend);
   camera.fov=baseFov+(special.fov-baseFov)*special.blend;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  if(ending&&state.cinematics){
   const age=ending.age-ending.ballDuration,hero=state.player;
   // Player-facing medium shot, no teleport of either athlete.
   const blend=clamp(age/.35,0,1),ease=blend*blend*(3-2*blend);
   const loss=ending.side===1?defeatCamera(hero.x,hero.z,age,camera.aspect):null;
   const aim=loss?V(...loss.target):V(hero.x,1.18,hero.z),eye=loss?V(...loss.eye):V(hero.x+2.5-0.30*Math.min(age,2.6),2.15,hero.z-4.8);
   camera.position.lerp(eye,ease);const baseQ=camera.quaternion.clone();camera.lookAt(aim);camera.quaternion.slerp(baseQ,1-ease);
   camera.fov=loss?camera.fov+(loss.fov-camera.fov)*ease:clamp(camera.fov,36,56);camera.updateProjectionMatrix();cinematicSide=0;
  }
  const filmPoint=cinematicContact??cine?.contact;
  const beat=signatureBeat(cine);
  const physicalFilm=!!(cine&&!returnFilm&&cine.feature!=='tactical'&&signatureElement(cine.skill)&&filmPoint);
  const reduced=!!motionPreference?.matches;
  // FX drives the legacy orbit first. The world-space close-up is applied
  // afterwards, leaving pre-contact framing, sound and animation unchanged.
  if(entry&&liveCinema&&!motionPreference?.matches){
   const actor=players[0].root.position,fit=Math.max(0,.8-camera.aspect);
   const k=1-clamp((entry.progress-.73)/.27,0,1),r=k*k*(3-2*k);
   const origin=camera.quaternion.clone();
   camera.position.lerp(V(actor.x-2.35-fit,1.81+fit,actor.z-3.65-fit*1.6),r);
   camera.lookAt(actor.x,1.03,actor.z);camera.quaternion.slerp(origin,1-r);
   camera.fov+=(40-camera.fov)*r;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  fx?.update?.(state,dt,view);camera.updateMatrixWorld(true);
  if(physicalFilm&&!special&&!windShot)sideStrikeCamera(T,camera,players[cine.side??0].root,filmPoint,cine.side,beat,reduced);
  if(liveSignature){liveSignature.age+=dt;if(liveSignature.age>.65||ending||cine)liveSignature=null;}
  if(strike3D){
   const spirit=cine?.feature==='tactical'?players[cine.side??0].root.position:null;
   const hit=physicalFilm?{id:cine.skill,point:filmPoint,age:beat}:spirit?
    {id:cine.skill,point:{x:spirit.x,y:1.14,z:spirit.z},age:beat,body:true}:!aiming&&!cine?liveSignature:null;
   if(hit)strike3D.update(hit.id,hit.point,hit.age,camera,{film:physicalFilm,reduced,low:currentTier()==='low',ballPoint:!hit.body&&ball.visible?ball.position:null});
   else strike3D.clear();
  }
  playerRig.visible=!aiming;
  const auraState=aiming?null:state.tacticalBuff;
  const auraRig=auraState?.key==='starEclipse'||auraState?.key==='staminaHex'?opponentRig:playerRig;
  aura.update(auraState,auraRig,auraRig.userData.pose,camera,cpu);
  const array=arrayState(state);
  if(array){
   const side=array.side??0,origin=side?state.opponent:state.player,sign=side?-1:1;
   swarm.update(array.p,array.origin?array.origin.x-.41*sign:origin.x,array.origin?array.origin.z+1.19*sign:origin.z,side);
  }else swarm.update(null);
  detailedFX.update(state,dt,ball,currentTier(),camera);
  if(cpu){soft.paint(view,guides,currentTier());strike3D.paint(canvas.getContext('2d'),getScreenPoint,w,h);aura.paint(canvas,camera);detailedFX.paint(canvas,getScreenPoint,w,h);if(array)swarm.drawCPU(canvas.getContext('2d'),getScreenPoint)}
  else renderer.render(scene,camera);
  fx?.afterScene?.(canvas,w,h);
  detailedFX.groundHighlight(overlay,getScreenPoint,w,h);
 }
 function dispose(){detailedFX.dispose();stadium?.dispose();expired=true;const all=new Set();scene.traverse(o=>{for(const r of [o.geometry,o.material,o.material?.map,o.material?.bumpMap,o.material?.roughnessMap,o.isInstancedMesh?o:null])if(r)all.add(r)});all.forEach(o=>o.dispose?.());renderer.dispose()}
 const view={T,renderer,scene,camera,playerRig,opponentRig,aimRacket,ball,canvas,cpu,render,resize,setQuality,setLiveCinema,setCourt,setRacket,setRival,queueSignature,clearSignature,signature3D:!!strike3D,aimPoint,getScreenPoint,get liveFraming(){return liveFraming},get openingFrame(){return openingFrame},get entryWave(){return entryWave},get aiming(){return aiming},get damage(){return damageView},get counter(){return counterView},get cinematicSide(){return cinematicSide},get cinematicContact(){return cinematicContact},get windClones(){return cloneView},get taiField(){return taiField.visible?{x:taiField.position.x,z:taiField.position.z,r:1.26}:null},get artStatus(){return {course:key,...(venueId?{venue:venueId}:{}),surface:!!textures[key],audience:!!requests.get('crowd')?.naturalWidth}},setEffects(x){fx=x},dispose,get width(){return w},get height(){return h},get quality(){return quality},get pixelRatio(){return ratio},get fxPixelRatio(){return Math.min(ratio,cpu?1.5:3)}};
 resize();setCourt('hard');
 requests.set('crowd',imageAsset(STADIUM_ART.crowd,im=>{
  if(expired)return;stadium?.crowd(im);soft?.setAudience(im,STADIUM_ART.atlas,spectatorFrame)
 }));
 return view;
}
