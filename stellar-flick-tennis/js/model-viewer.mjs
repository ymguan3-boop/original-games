import {drawRacketContact,contactMedium,racketBurstSkill,createWaterMesh,waterSpray,paintWaterSpray} from './racket-contact.mjs?v=71';
import {drawStrikeBeat} from './impact-cinema.mjs?v=69';
import {palettes,fireContactBurst} from './effects.mjs?v=98';
import {makeArray,ARRAY_SERVE} from './racket-array.mjs?v=30';
import {createBuffAura} from './buff-aura.mjs?v=77';
import {SKILL_CLIPS,NPC_MODELS} from './model-catalog.mjs?v=99';
import {makeTennisBall} from './ball-model.mjs?v=52';
import * as T from '../vendor/three.module.js';
import {buildAthlete} from './athlete.mjs?v=98';
import {racket,createDetach} from './scene.mjs?v=98';
import {damageProgress} from './damage-pose.mjs?v=23';
import {athletePose, serveContact, serveBall, STRIKE_AT, BALL_RADIUS, DAMAGE_IMPACT} from './stroke.mjs?v=98';

import {curve,filmPalette,motionFrame,fullImpact,rescueTrack,filmChapter,filmCamera,filmBall} from './model-film.mjs?v=75';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const V=(...p)=>new T.Vector3(...p);
function fit({azimuth,pitch,distance,center}){
 return V(distance*Math.cos(pitch)*Math.sin(azimuth),center+distance*Math.sin(pitch),
  -distance*Math.cos(pitch)*Math.cos(azimuth));
}
// Canvas fallback projects the actual mesh (rather than a separate illustration).
import {cpuRenderer} from './raster.mjs?v=64';
function setup(){
 let canvas=document.querySelector('#model');
 const status=document.querySelector('#status');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.08,25);
 const aura=createBuffAura(scene);
 const players=[false,true].map(away=>{
  const a=buildAthlete(scene,racket,new T.MeshStandardMaterial({color:0xffffff,roughness:.27,metalness:.40}),away);
  a.racket.userData.setFinish('starter',away);a.root.visible=!away;return a;
 });
 let actor=players[0];
 let npc=false,selectedNPC=null;
 const detachedGrip=new T.Group();scene.add(detachedGrip);detachedGrip.name='detached-racket-carrier';
 const detachedRacket=racket(detachedGrip,new T.MeshStandardMaterial({color:0xffffff,roughness:.27,metalness:.40}));
 detachedRacket.userData.setFinish('starter');detachedGrip.visible=false;
 const detach=createDetach(detachedGrip,detachedRacket);
 const stage=new T.Mesh(new T.CircleGeometry(1.8,64),new T.MeshStandardMaterial({color:0x23374e,transparent:true,opacity:.45,roughness:.88}));
 stage.rotation.x=-Math.PI/2;stage.position.y=-.018;stage.userData.stageOnly=true;scene.add(stage);
 for(const [inner,outer,col] of [[.68,.69,0x56aea8],[1.19,1.20,0x526f93],[1.67,1.68,0x324e72]]){
  const ring=new T.Mesh(new T.RingGeometry(inner,outer,64),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.55,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=-.014;ring.userData.stageOnly=true;scene.add(ring);
 }
 scene.add(new T.HemisphereLight(0xf4f8ff,0x8399ae,2.05));
 for(const [p,col,energy] of [[[-3,5,-4],0xffeddb,2.05],[[4,3,-2],0xbfe8ff,1.05],[[1,3,4],0x65dbc9,1.6]]){
  const l=new T.DirectionalLight(col,energy);l.position.fromArray(p);scene.add(l);
 }
 const taiMark=new T.Group();taiMark.rotation.x=-Math.PI/2;taiMark.position.y=.012;scene.add(taiMark);
 const disk=(geometry,color,x=0,y=0,z=0)=>{
  const d=new T.Mesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  d.position.set(x,y,z);taiMark.add(d);return d;
 };
 disk(new T.RingGeometry(.70,.735,64),0x76dfd2);
 disk(new T.CircleGeometry(.676,64,0,Math.PI),0x112437);
 disk(new T.CircleGeometry(.676,64,Math.PI,Math.PI),0xe3fdf8);
 disk(new T.CircleGeometry(.338,40),0xe3fdf8,-.338,0,.001);
 disk(new T.CircleGeometry(.338,40),0x112437,.338,0,.001);
 disk(new T.CircleGeometry(.093,28),0x112437,-.338,0,.002);
 disk(new T.CircleGeometry(.093,28),0xe3fdf8,.338,0,.002);
 const signal=new T.Mesh(new T.TorusGeometry(.53,.013,8,56),new T.MeshBasicMaterial({color:0x67e6e1}));signal.rotation.x=-Math.PI/2;scene.add(signal);
 // Small 3D presentation court, only shown in film mode. Keep it as
 // geometry so the same mesh and camera are available in CPU compatibility mode.
 const filmScene=new T.Group();filmScene.visible=false;scene.add(filmScene);
 const deck=new T.Mesh(new T.PlaneGeometry(18,18,36,36),new T.MeshBasicMaterial({color:0x192c4a,side:T.DoubleSide}));
 deck.userData.filmGround=true;deck.rotation.x=-Math.PI/2;deck.position.set(1,-.024,-4);filmScene.add(deck);
 const courtInset=new T.Mesh(new T.PlaneGeometry(9,12,18,24),new T.MeshBasicMaterial({color:0x28476b,side:T.DoubleSide}));
 courtInset.userData.filmGround=true;courtInset.rotation.x=-Math.PI/2;courtInset.position.set(.6,-.021,-4);filmScene.add(courtInset);
 const stripes=[];
 const ln=(x,z,a,b)=>stripes.push(x,-.014,z,a,-.014,b);
 ln(-3.9,2,5.1,2);ln(5.1,2,5.1,-10);ln(5.1,-10,-3.9,-10);ln(-3.9,-10,-3.9,2);
 ln(-2.95,2,-2.95,-10);ln(4.15,2,4.15,-10);ln(-2.95,-4.5,4.15,-4.5);ln(.6,-4.5,.6,-10);
 const floorLines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stripes,3)),new T.LineBasicMaterial({color:0x91b1ca}));
 filmScene.add(floorLines);
 const accent=new T.DirectionalLight(0x87c8ff,1.7);accent.position.set(1.5,3,3);accent.visible=false;scene.add(accent);
 const effect=(n)=>{
  const attr=new T.Float32BufferAttribute(new Float32Array(n*6),3);
  const o=new T.LineSegments(new T.BufferGeometry().setAttribute('position',attr),new T.LineBasicMaterial({transparent:true,color:0xffffff,depthWrite:false,opacity:.78}));
  o.frustumCulled=false;filmScene.add(o);return o;
 };
 const trace=effect(12),sparks=effect(22),qi=effect(44);
 const writeLine=(o,lines)=>{
  const a=o.geometry.attributes.position.array;a.fill(0);
  lines.forEach(([p,q],i)=>{a.set(p,i*6);a.set(q,i*6+3)});
  o.geometry.attributes.position.needsUpdate=true;o.geometry.setDrawRange(0,lines.length*2);
 };
 const swarm=makeArray(scene);
 const ball=makeTennisBall();
 scene.add(ball);
 let renderer,cpu=false;
 function fallback(){
  const alt=canvas.cloneNode();canvas.replaceWith(alt);canvas=alt;renderer=cpuRenderer(canvas);cpu=true;
  status.textContent='顯示遊戲實際使用的模型。此裝置使用相容繪圖模式，不會更動存檔。';
 }
 try{
  const opts={alpha:true,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);
  if(!gl)throw Error('WebGL unavailable');
  renderer=new T.WebGLRenderer({...opts,canvas,context:gl});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
 }catch{fallback()}
 const model={azimuth:0,pitch:.10,distance:3.77,center:1.02,zoom:1,pose:'idle',start:0,paused:false,frame:0,film:false};
 const presets={front:0,left:-Math.PI/2,right:Math.PI/2,back:Math.PI};
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const pointers=new Map();let pending=0,lastFrame=0;
 const timeline=document.querySelector('#timeline'),slider=document.querySelector('#frame'),phaseLabel=document.querySelector('#phaseLabel'),playPause=document.querySelector('#playPause');
 const stageUI=document.querySelector('#modelStage'),filmToggle=document.querySelector('#filmToggle');
 const burstLayer=document.createElement('canvas');
 burstLayer.id='model-fire-burst';burstLayer.setAttribute('aria-hidden','true');
 Object.assign(burstLayer.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',display:'none'});
 stageUI.insertBefore(burstLayer,stageUI.children[1]??null);
 const burstCtx=burstLayer.getContext('2d'),burstPoint=V(),wetMesh=cpu?null:createWaterMesh(T,scene);
 let pendingWet=null;
 function showContactBurst(center,age,id){
  pendingWet=null;
  const wet=contactMedium(id)==='water'&&wetMesh;
  if(wet&&center)wetMesh.update(waterSpray(age,{volley:id==='waterVolley',reduced:reduce.matches}),{x:center[0],y:center[1],z:center[2]},camera,{refract:model.film&&!reduce.matches});
  else if(wetMesh?.mesh.visible)wetMesh.update([],null);
  const show=burstCtx&&center&&age>=0&&age<.62;
  burstLayer.style.display=show?'block':'none';
  if(!show)return;
  const w=canvas.clientWidth||400,h=canvas.clientHeight||400,ratio=Math.min(2,globalThis.devicePixelRatio||1);
  const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
  if(burstLayer.width!==pw||burstLayer.height!==ph){burstLayer.width=pw;burstLayer.height=ph;}
  burstCtx.setTransform(ratio,0,0,ratio,0,0);burstCtx.clearRect(0,0,w,h);
  camera.updateMatrixWorld(true);
  const project=(x,y,z)=>{
   burstPoint.set(x,y,z).project(camera);
   return {x:(1+burstPoint.x)*w*.5,y:(1-burstPoint.y)*h*.5,inDepth:Math.abs(burstPoint.z)<=1};
  };
  const origin={x:center[0],y:center[1],z:center[2]};
  if(cpu&&contactMedium(id)==='water')pendingWet={project,origin,w,h,dots:waterSpray(age,{volley:id==='waterVolley',reduced:reduce.matches})};
  else if(!wet&&racketBurstSkill(id)){
   const draw=contactMedium(id)?drawRacketContact:fireContactBurst;draw(burstCtx,project,origin,id,age,model.film);
  }
  if(model.film)drawStrikeBeat(burstCtx,project,origin,id,age,palettes[id]??clip()?.colors??['#66efca','#fff4ce'],{cinema:true,reduced:reduce.matches});
 }
 const filmHead=document.querySelector('#filmHead'),filmFoot=document.querySelector('#filmFoot'),filmTitle=document.querySelector('#filmTitle'),chapter=document.querySelector('#filmChapter'),hint=document.querySelector('#hint');
 const roster=document.querySelector('#roster'), skillClips=document.querySelector('#skillClips'),rosterInfo=document.querySelector('#rosterInfo'),skillInfo=document.querySelector('#skillInfo');
 const clipById=new Map(SKILL_CLIPS.map(clip=>[clip.id,clip]));
 const grouped=(select,data,label)=>{
  const groups=new Map();
  for(const row of data){
   if(!groups.has(row.group)){const g=document.createElement('optgroup');g.label=row.group;select.append(g);groups.set(row.group,g);}
   const o=new Option(label(row),row.id);groups.get(row.group).append(o);
  }
 };
 grouped(roster,NPC_MODELS,row=>row.label);
 const populateClips=()=>{
  skillClips.replaceChildren(new Option('選擇技能看動作',''));
  const own=selectedNPC?[...selectedNPC.baseline,...selectedNPC.net,selectedNPC.serve]:[];
  if(own.length)grouped(skillClips,own.map(id=>({...clipById.get(id),group:'此 NPC 的招式'})),c=>c.name);
  grouped(skillClips,SKILL_CLIPS.filter(c=>!own.includes(c.id)),c=>c.name);
 };
 populateClips();
 const clip=()=>clipById.get(model.pose);
 const isDamage=()=>['drop','strings'].includes(model.pose);
 const clipDuration=()=>model.pose==='rescue'?(model.film?3.18:2.15):model.pose==='taichi'?(model.film?4.8:4):model.film?2.95:clip()||model.pose==='special'||model.pose==='counter'||isDamage()?2.6:model.pose==='serve'?1.58:1.26;
 const strokeKind=()=>clip()?.side??(({fore:'fore',back:'back',volley:'volley',volleyBack:'volley',smash:'smash',counter:'back',strings:'fore',drop:'fore'})[model.pose]??'serve');
 const impactFrame=()=>isDamage()?DAMAGE_IMPACT/2.6:model.pose==='counter'?1.56/2.6:fullImpact(model.pose,STRIKE_AT[strokeKind()]);
 const buildShot=p=>{
  const c=clip(),side=strokeKind(),skill=c?.id??(model.pose==='special'?'racketPulse':model.pose==='counter'?'superCounter':null);
  const m=motionFrame(model.pose,p);if(m.hold)return {side:'taichiHold',progress:m.p,contact:null,direction:[.09,.23,-1]};
  const hit=STRIKE_AT[side],progress=isDamage()?damageProgress(hit,p*2.6):model.pose==='counter'?(p<.6?hit*p/.6:Math.min(1,hit+(1-hit)*(p*2.6-1.56)/.79)):m.p;
  const contact=side==='serve'?serveContact(skill):c?.x!==undefined?[c.x,c.y,c.z??(side==='volley'?-.72:side==='smash'?-.55:-.66)]:side==='smash'?[.42,2.48,-.55]:side==='volley'?[model.pose==='volleyBack'?-.76:.76,1.48,-.72]:[side==='fore'?.78:-.78,1.20,-.66];
  return {side,skill,counter:model.pose==='counter'||skill==='superCounter',progress,contact:c?.noBall?null:contact,direction:[c?.dx??.08,c?.dy??(side==='serve'||side==='smash'?-.12:.11),-1],volleyBack:c?.volleyBack??(model.pose==='volleyBack')};
 };
 function playerFrame(p){
  model.frame=clamp(p,0,1);slider.value=Math.round(model.frame*1000);
  const hit=impactFrame(),m=motionFrame(model.pose,model.frame);
  const name=clip()?.noBall?(model.frame<.35?'蓄勢':model.frame<.74?'專屬姿勢':'返回待機'):
   ['taichi','rescue'].includes(model.pose)?filmChapter({action:model.pose,frame:m.p,impact:STRIKE_AT[strokeKind()],hold:m.hold}):isDamage()?(model.frame<hit-.02?'準備接球':model.frame<hit+.025?'撞擊瞬間':model.pose==='drop'?'張手／球拍脫手飛行':'握拍退縮／網線斷裂'):
   model.frame<.18?'準備':model.frame<hit-.06?(strokeKind()==='serve'?'拋球／蓄力':strokeKind()==='volley'?'分腿墊步／準備截擊':'轉腰引拍'):model.frame<hit+.055?'擊球瞬間':model.frame<.9?'收拍／重心轉移':'回復姿勢';
  phaseLabel.textContent=Math.round(model.frame*100)+'% · '+name;
  const cut=filmChapter({action:model.pose,frame:m.p,impact:STRIKE_AT[strokeKind()],hold:m.hold,noBall:clip()?.noBall});
  if(chapter.textContent!==cut)chapter.textContent=cut;
 }
 function pauseAt(p){
  model.paused=true;playerFrame(p);playPause.textContent='播放';request();
 }
 const buttons=(selector,active)=>document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(active(b))));
 function selectCharacter(name){
  selectedNPC=NPC_MODELS.find(n=>n.id===name)??null;
  npc=!!selectedNPC;actor=players[Number(npc)];if(npc)actor.setIdentity(selectedNPC.id);players.forEach(a=>a.root.visible=a===actor);
  detach.reset();populateClips();
  rosterInfo.textContent=npc?selectedNPC.group+'｜'+selectedNPC.label+' · '+[...selectedNPC.baseline,...selectedNPC.net,selectedNPC.serve].map(id=>clipById.get(id)?.name??id).join('、'):'主角模型';
  selectPose('idle');
 }
 function fitCamera(pos=[0,0],shot=null){
  const h=canvas.clientHeight||400,w=canvas.clientWidth||400,base=model.pose==='special'||clip()?.side==='serve'?7.6:model.pose==='rescue'?6.5:model.pose==='serve'?5.45:model.pose==='idle'?4.25:model.pose==='drop'?4.5+1.65*clamp((model.frame-.18)/.20,0,1):model.pose==='smash'?5.4:4.5;
  if(model.film){
   const cut=filmCamera({frame:model.frame,impact:impactFrame(),aspect:w/h,position:pos,contact:shot?.contact,action:model.pose,noBall:clip()?.noBall,serve:strokeKind()==='serve'&&model.pose!=='idle',zoom:model.zoom});
   camera.position.set(...cut.eye);camera.lookAt(...cut.target);camera.fov=cut.fov;camera.updateProjectionMatrix();return;
  }
  camera.fov=39;camera.updateProjectionMatrix();
  model.distance=base*Math.max(1,.83/(w/h))/model.zoom;
  model.center=model.pose==='special'||clip()?.side==='serve'?1.94:model.pose==='serve'?1.40:model.pose==='smash'?1.4:1.02;
  camera.position.copy(fit(model));camera.position.x+=pos[0];camera.position.z+=pos[1];camera.lookAt(pos[0],model.center,pos[1]);
 }
 function render(now){
  pending=0;
  if(model.pose!=='idle'&&!model.paused&&cpu&&now-lastFrame<28){request();return}
  lastFrame=now;
  if(model.pose!=='idle'&&!model.paused)playerFrame(clamp(((now-model.start)/1000)%(clipDuration()+.8)/clipDuration(),0,1));
  const shot=model.pose==='idle'?null:buildShot(model.frame);
  const at=STRIKE_AT[strokeKind()],pos=model.pose==='rescue'?rescueTrack(model.frame,at):[0,0];
  if(model.pose==='rescue'&&shot)shot.travel=[1.58,-.57];
  const age=isDamage()?model.frame*2.6:0;
  const damage=isDamage()?{kind:model.pose,age}:null;
  const loose=model.pose==='drop'&&age>=DAMAGE_IMPACT;
  if(loose){
   detach.reset();
   actor.root.userData.pose=actor.apply({time:0,run:0,swing:{...shot,progress:STRIKE_AT[shot.side]}});
   actor.root.updateMatrixWorld(true);
   detach(actor,0,'viewer-drop',age);
   detachedRacket.userData.setFinish('starter',npc);
  }else detach.reset();
  actor.racket.visible=!loose;
  const c=clip(),rescue=model.pose==='rescue',tai=model.pose==='taichi',move=pos[0],hold=shot?.side==='taichiHold';
  actor.root.position.set(move,0,pos[1]);
  taiMark.visible=tai;signal.visible=!model.film&&!!c&&!tai&&model.frame>.25&&model.frame<.77;
  if(signal.visible){signal.material.color.set(c.colors[0]);signal.position.set(move,.012,0);signal.scale.setScalar(1+.38*Math.sin(Math.PI*model.frame));}
  actor.racket.userData.setBreak(model.pose==='strings'&&age>=DAMAGE_IMPACT?age-DAMAGE_IMPACT:null);
  const config={time:model.paused?0:now/1000,run:0,swing:shot,damage};
  const pose=actor.apply(config),hit=shot?STRIKE_AT[shot.side]:STRIKE_AT.serve;
  const carry=pose.rescueOffset??[0,0];fitCamera([pos[0]+carry[0],pos[1]+carry[1]],shot);
  ball.visible=(model.film&&hold)||!!shot?.contact&&(damage?age<DAMAGE_IMPACT+.45:model.film||shot.progress<=hit+.13);
  const worldEnd=local=>{const spot=rescue?rescueTrack(at,at):pos;return [local[0]+spot[0],local[1],local[2]+spot[1]]};
  const resolveBall=(progress,end)=>filmBall(progress,hit??STRIKE_AT.taichi,end,{action:model.pose,side:shot?.side,hold});
  if(hold&&ball.visible)ball.position.set(...resolveBall(0,[.72,1.04,-.76]));
  else if(ball.visible){
   const progress=shot.progress,end=V(...worldEnd(shot.contact));
   if(damage){const u=age-DAMAGE_IMPACT;ball.position.copy(end).add(V(u<0?.3*u:1.1*u,Math.max(-end.y+BALL_RADIUS,u<0?-.4*u:.9*u-4.9*u*u),u<0?3.3*u:2.1*u))}
   else if(model.film&&!(progress<=hit&&shot.side==='serve'))ball.position.set(...resolveBall(progress,end.toArray()));
   else if(progress<=hit){
    if(shot.side==='serve')ball.position.set(...serveBall(pose,shot.contact,shot.skill));
    else{const f=(hit-progress)/hit;ball.position.copy(end).add(V((tai?2.4:.35)*f,.13*f,-1.25*f))}
   }else{const f=(progress-hit)/.13;ball.position.copy(end).add(V(.18*f,shot.side==='serve'?-1.02*f:rescue?1.12*f:.24*f,-1.74*f))}
  }
  const physicalBurst=racketBurstSkill(c?.id);
  showContactBurst((physicalBurst||model.film&&shot?.skill)&&shot?.contact?worldEnd(shot.contact):null,(model.frame-impactFrame())*clipDuration(),c?.id);
  swarm.update(model.pose===ARRAY_SERVE?(model.frame<=.50?model.frame*1.2:.6+(model.frame-.5)*.8):null);
  filmScene.visible=model.film;accent.visible=model.film;
  if(model.film){
   const [primary,light,shade]=filmPalette(model.pose,c?.colors);accent.color.set(primary);
   floorLines.material.color.set(shade).multiplyScalar(1.6);courtInset.material.color.set(shade).lerp(new T.Color(0x122844),.56);
   trace.visible=!physicalBurst&&ball.visible&&!damage&&!hold&&!!shot?.contact&&!(shot.side==='serve'&&shot.progress<hit);
   if(trace.visible){
    const end=worldEnd(shot.contact),trail=[];
    for(let i=0;i<12;i++){
      const u=shot.progress-i*.009,v=shot.progress-(i+1)*.009;
      if(v<0||(shot.progress>hit&&v<hit))break;
      trail.push([resolveBall(u,end),resolveBall(v,end)]);
    }
    trace.material.color.set(primary);writeLine(trace,trail);
   }
   const d=(model.frame-impactFrame())/.14;
   sparks.visible=!physicalBurst&&!hold&&model.pose!=='idle'&&d>=0&&d<1;
   if(sparks.visible){
    const center=shot?.contact?worldEnd(shot.contact):[pos[0],1,pos[1]],r=.10+d*1.10,frag=.08+.15*(1-d);
    sparks.material.color.set(light);sparks.material.opacity=1-d*.88;
    writeLine(sparks,Array.from({length:22},(_,i)=>{
      const a=i*2.399963,y=.31*Math.sin(i*1.755),x=Math.cos(a),z=Math.sin(a);
      return [[center[0]+x*r,Math.max(.028,center[1]+y*r),center[2]+z*r],[center[0]+x*(r+frag),Math.max(.028,center[1]+y*(r+frag)),center[2]+z*(r+frag)]];
    }));
   }
   qi.visible=tai&&(hold||model.frame<impactFrame());
   if(qi.visible){
    const t=hold?shot.progress:model.frame,r=.27+curve(t)*.57,segments=[];
    for(let i=0;i<44;i++){
     const arc=i<22?1:-1,j=i%22,point=k=>{const a=Math.PI*2*(k/22+t*.8)+(arc<0?Math.PI:0);return [.81*r*Math.cos(a),1.20+.28*arc*Math.sin(a),-.43+.48*r*Math.sin(a)]};
     segments.push([point(j),point(j+1)]);
    }
    qi.material.color.set(primary);writeLine(qi,segments);
   }
  }
  aura.update({key:c?.id,remaining:8-model.frame*3,duration:8},actor.root,pose,camera,cpu);
  renderer.render(scene,camera);
  if(cpu)aura.paint(canvas,camera);
  if(pendingWet?.dots.length){const m=pendingWet;paintWaterSpray(burstCtx,m.project,m.origin,m.dots,model.film,{canvas,w:m.w,h:m.h});}
  if(model.pose!=='idle'&&!model.paused)request()
 }
 function request(){if(!pending)pending=requestAnimationFrame(render)}
 function dimensions(){
  const w=canvas.clientWidth||400,h=canvas.clientHeight||400;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  if(cpu){
   const scale=Math.min(2,Math.max(1,Math.sqrt(860000/(w*h))));
   renderer.setSize(Math.round(w*scale),Math.round(h*scale));
  }
  else{renderer.setPixelRatio(Math.min(2,globalThis.devicePixelRatio||1));renderer.setSize(w,h,false)}
  request();
 }
 new ResizeObserver(dimensions).observe(canvas);dimensions();
 reduce.addEventListener?.('change',request);
 function angle(name){if(model.film)setFilm(false,false);model.azimuth=presets[name];model.pitch=.10;buttons('[data-angle]',b=>b.dataset.angle===name);request()}
 function rotate(dx,dy){if(model.film)setFilm(false,false);model.azimuth+=dx*.008;model.pitch=clamp(model.pitch+dy*.007,-.21,.83);buttons('[data-angle]',()=>false);request()}
 function zoom(f){model.zoom=clamp(model.zoom*f,.68,2.6);request()}
 function selectPose(name){
  model.pose=name;model.start=performance.now();model.zoom=1;model.paused=reduce.matches;timeline.hidden=name==='idle';
  const c=clip();skillClips.value=c?name:'';skillInfo.textContent=c?.desc??'可播放、暫停及逐格檢查。';
  filmTitle.textContent=c?.name??document.querySelector('[data-pose="'+name+'"]')?.textContent??'球員 3D';
  stageUI.style.setProperty('--stage-glow',filmPalette(name,c?.colors)[2]);
  actor.racket.userData.setFinish(c?.racketId??'starter',npc&&!c?.racketId);
  document.querySelector('#contactFrame').textContent=c?.noBall?'定格招式':'擊球瞬間';
  playerFrame(model.paused?impactFrame():0);playPause.textContent=model.paused?'播放':'暫停';buttons('[data-pose]',b=>b.dataset.pose===name);request();
 }
 function setFilm(on,replay=true){
  model.film=on;stageUI.dataset.film=String(on);filmToggle.setAttribute('aria-pressed',String(on));
  filmHead.hidden=!on;filmFoot.hidden=!on;hint.hidden=on;
  if(replay)selectPose(on&&model.pose==='idle'?'rescue':model.pose);else{model.start=performance.now()-model.frame*clipDuration()*1000;request()}
 }
 filmToggle.onclick=()=>setFilm(!model.film);
 document.querySelectorAll('[data-film-clip]').forEach(b=>b.onclick=()=>{setFilm(true,false);selectPose(b.dataset.filmClip)});
 roster.addEventListener('change',()=>selectCharacter(roster.value));
 skillClips.addEventListener('change',()=>selectPose(skillClips.value||'idle'));
 document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>angle(b.dataset.angle));
 document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{if(b.dataset.zoom==='fit'){model.zoom=1;request()}else zoom(b.dataset.zoom==='in'?1.18:1/1.18)});
 document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>selectPose(b.dataset.pose));
 slider.addEventListener('input',()=>pauseAt(Number(slider.value)/1000));
 document.querySelector('#contactFrame').onclick=()=>pauseAt(impactFrame());
 playPause.onclick=()=>{if(model.paused){model.paused=false;model.start=performance.now()-model.frame*clipDuration()*1000;playPause.textContent='暫停';request()}else pauseAt(model.frame)};
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})});
 canvas.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const next={x:e.clientX,y:e.clientY},other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
  if(other){
   const before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(next.x-other.x,next.y-other.y);
   if(before>8&&after>8)zoom(after/before);
  }else rotate(next.x-old.x,next.y-old.y);
  pointers.set(e.pointerId,next);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0017))},{passive:false});
 canvas.addEventListener('keydown',e=>{
  const shift={ArrowLeft:[-19,0],ArrowRight:[19,0],ArrowUp:[0,14],ArrowDown:[0,-14]}[e.key];
  if(shift)rotate(...shift);else if(e.key==='+'||e.key==='=')zoom(1.18);else if(e.key==='-')zoom(1/1.18);else return;
  e.preventDefault()
 });
}
try{setup()}catch(e){
 console.error(e);document.querySelector('#status').textContent='此瀏覽器無法開啟 3D 檢視，請改用支援 Canvas 的瀏覽器。';
}
