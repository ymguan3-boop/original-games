import * as T from '../vendor/three.module.js';
import {quickVenue} from './major-venues.mjs?v=52';
// Sky, court bounce, daylight balance, edge colour and relative strengths.
const rigs={
 MELBOURNE:[0xeaf5ff,0x90b7d6,1.69,0xfff3dd,2.64,0xb1e1ff,1.02],
 PARIS:[0xfff8f0,0xdd9774,1.51,0xffe2c1,2.85,0xc6e5ff,1.21],
 LONDON:[0xedf6ff,0x9daf87,1.87,0xfff7e3,2.26,0xd9e6ff,1.05],
 'NEW YORK':[0xe0e9ff,0xa9bedb,1.36,0xf4fbff,2.73,0xffd1a5,1.58],
 STELLAR:[0xd8e7ff,0xa399dc,1.49,0xfffaff,2.5,0x98d6ff,1.57],
 TERRA:[0xffeee0,0xdb9d82,1.55,0xffddba,2.69,0xb8e0ff,1.24],
 MEADOW:[0xf7fcff,0x92c7a1,1.72,0xfff0d4,2.51,0xbad6ff,1.13]
};
export function broadcastLights(scene){
 const sky=new T.HemisphereLight(),sun=new T.DirectionalLight(),edge=new T.DirectionalLight();
 sun.position.set(-8,13,7);edge.position.set(6,7,-10);
 sky.name='skylight';sun.name='court-key';edge.name='back-rim';
 scene.add(sky,sun,edge);
 return (key,venue)=>{
  const place=venue||quickVenue(key);
  const [top,bottom,ambient,white,energy,rim,power]=rigs[place.short]||rigs.STELLAR;
  sky.color.setHex(top);sky.groundColor.setHex(bottom);sky.intensity=ambient;
  sun.color.setHex(white);sun.intensity=energy;
  edge.color.setHex(rim);edge.intensity=power;
  scene.background.set(place.sky);scene.fog.color.set(place.fog);
 };
}
// One articulated shadow so overlapping joints do not double its opacity.
export function castPlayer(ctx,root,project,unit){
 const {x,z}=root.position,sign=root.rotation.y>1?-1:1,p=root.userData.pose;
 const vec=a=>project(x+sign*a[0]+a[1]*8/13,.006,z+sign*a[2]-a[1]*7/13);
 const strip=(a,b,r)=>{
  const q=vec(a),s=vec(b),d=unit*r;
  if(!Number.isFinite(q.x+q.y+s.x+s.y)||Math.abs(q.x)+Math.abs(q.y)>1e5)return;
  const t=Math.atan2(s.y-q.y,s.x-q.x);
  ctx.moveTo(q.x+Math.sin(t)*d,q.y-Math.cos(t)*d);
  ctx.arc(s.x,s.y,d,t-Math.PI*.5,t+Math.PI*.5);ctx.arc(q.x,q.y,d,t+Math.PI*.5,t+Math.PI*1.5);ctx.closePath();
 };
 ctx.beginPath();
 for(const limb of [p.left,p.right,...p.legs]){
  const leg=limb===p.legs[0]||limb===p.legs[1];
  strip(limb.shoulder,limb.elbow,leg?.094:.066);strip(limb.elbow,limb.wrist,leg?.066:.046);
 }
 strip(p.pelvis,p.neck,.169);strip(p.neck,p.head,.105);
 ctx.fillStyle='rgba(7,15,39,'+(.24/(1+p.airLift*1.7))+')';ctx.fill();
 for(const leg of p.legs){
  const [a,b,c]=leg.wrist,pt=project(x+sign*a,.01,z+sign*(c-.04));
  if(!Number.isFinite(pt.x+pt.y)||Math.abs(pt.x)+Math.abs(pt.y)>1e5)continue;
  const R=unit*.22;
  const m=ctx.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,R);
  m.addColorStop(0,'rgba(4,10,20,'+(.64/(1+Math.max(0,b-.09)*16))+')');m.addColorStop(1,'#07102500');
  ctx.fillStyle=m;ctx.beginPath();ctx.ellipse(pt.x,pt.y,R*.76,R,0,0,Math.PI*2);ctx.fill();
 }
}
export function makeFootprint(scene){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
 const card=new T.Mesh(new T.PlaneGeometry(4.8,4.8),material);
 card.name='projected-player-shadow';card.rotation.x=-Math.PI/2;scene.add(card);
 const scale=canvas.width/4.8;
 let stamp=-100;
 return (root,t,hide,cheap)=>{
  card.visible=!hide;
  const {x,z}=root.position;card.position.set(x+.48,.013,z-.37);
  if(hide||t>=stamp&&t-stamp<(cheap?.038:.014))return;
  stamp=t;ctx.clearRect(0,0,160,160);
  castPlayer(ctx,root,(x,y,z)=>({x:80+(x-card.position.x)*scale,y:80+(z-card.position.z)*scale}),scale);
  map.needsUpdate=true;
 };
}
// Two sustained slow sample windows before a downgrade. Recovery takes longer.
export function frameBudget(){
 let frames=0,elapsed=0,slow=0,fast=0,step=0;
 function reset(){frames=elapsed=slow=fast=step=0}
 function sample(dt){
  if(!Number.isFinite(dt)||dt<=0||dt>.085)return false;
  elapsed+=dt;if(++frames<48)return false;
  const ms=elapsed*1000/frames;frames=0;elapsed=0;
  slow=ms>24?slow+1:0;fast=ms<18.4?fast+1:0;
  if(slow>=2&&step<3){step++;slow=0;return true}
  if(fast>=5&&step>0){step--;fast=0;return true}
  return false;
 }
 return {reset,sample,get scale(){return [1,.87,.76,.67][step]},get narrow(){return step>=2}};
}
