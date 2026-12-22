import {paintLandingHighlight} from './landing-readability.mjs?v=71';
import {contactMedium,racketBurstSkill,waterSpray,fireLandingSparks,createWaterMesh,paintWaterSpray} from './racket-contact.mjs?v=71';
// All active techniques share a small pool; world coordinates never feed back into rules.
export const SKILL_VFX46=Object.freeze({
 fire:['fire','#ff9c35',1.10],ice:['ice','#c1faff',.95],wind:['wind','#83ffe0',1],lightning:['bolt','#b9a6ff',1.20],water:['water','#47d8f9',1.07],earth:['earth','#a88c70',1],
 windVolley:['wind','#cdff9e',.70],iceVolley:['ice','#e3ffff',.76],waterVolley:['water','#58e6dc',.82],thunderSmash:['bolt','#f7e467',1.34],fireSmash:['fire','#ff522a',1.42],earthSmash:['earth','#cfb18a',1.45],
 superCounter:['pulse','#ffd8a5',1.05],moonLob:['pulse','#ddd5ff',.78],starBloom:['body','#60c5ff',.9],starEclipse:['body','#aa7dff',.86],staminaHex:['body','#75e599',.83],powerSurge:['body','#ff805b',1],speedSurge:['body','#7afae9',.8],rescue:['wind','#e5f2b1',.57],taichi:['wind','#9cfaff',1.05],
 racketPulse:['pulse','#ffe8ac',.61],racketGale:['wind','#c7fd90',1.10],racketFrost:['ice','#a5d3ff',.85],racketBlaze:['fire','#ff7139',1.25],racketNova:['pulse','#cea8ff',1.16],racketCrown:['pulse','#f3bc79',1.27],
 racketSouthernCross:['pulse','#a6f9ff',1.18],racketClaySun:['earth','#d18661',1.11],racketLawnBlade:['wind','#74eaad',.65],racketNeonBreak:['pulse','#d4a5ff',.91]
});
// A pass per element. Inverse scale corrects normals on elongated streaks.
const vertexShader=`attribute vec2 life;
 varying vec3 N; varying vec3 V; varying vec3 tint;
 varying vec2 vTex; varying float fade; varying float flow;
 void main(){
  mat3 axes=mat3(instanceMatrix);
  vec3 sc2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
  vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
  N=normalize(normalMatrix*axes*(normal/max(sc2,vec3(.0000001))));
  V=-p.xyz; tint=instanceColor; vTex=uv; fade=life.x; flow=life.y;
  gl_Position=projectionMatrix*p;
 }`;
const fragmentShader=`uniform float ice; uniform float fire; uniform float smoke; uniform float water;
 varying vec3 N; varying vec3 V; varying vec3 tint;
 varying vec2 vTex; varying float fade; varying float flow;
 void main(){
  vec3 n=normalize(N),v=normalize(V);
  float angle=clamp(abs(dot(v,n)),0.,1.);
  float rim=pow(1.-angle,2.3);
  vec3 key=normalize(vec3(-.5,.8,.4));
  float h=pow(max(0.,dot(reflect(-key,n),v)),25.);
  float light=.47+.53*max(0.,dot(n,key));
  float wave=.48+.46*sin(vTex.y*15.+flow*19.+sin(vTex.x*17.-flow*9.));
  vec3 c=tint*mix(light,.95+.48*wave,fire);
  c=mix(c,vec3(.94,1.,1.),clamp(h+ice*rim*.74+water*rim*.52,0.,1.));
  c+=vec3(.44,.115,.008)*fire*wave*angle;
  float opaque=fade*mix(mix(.94,.42+.55*wave,fire),.31+.49*rim+.20*h,ice);
  float wisps=pow(angle,1.6)*(.38+.62*wave);
  gl_FragColor=vec4(mix(c,tint*.88,smoke),mix(opaque,fade*wisps,smoke));
  #include <colorspace_fragment>
 }`;
const r=(i,j)=>{const x=Math.sin(i*83.12+j*46.25)*29361.71;return x-Math.floor(x)};
const mix=(a,b,t)=>a+(b-a)*t;
function shard(T,j,ice){
 const n=ice?5:4,pts=[],p=[];
 for(let ring=0;ring<2;ring++)for(let i=0;i<n;i++){const a=i/n*2*Math.PI+ring*.27,rad=(.39+r(i,j+6)*.39)*(ring?.72:1);pts.push([Math.sin(a)*rad+ring*.13,(ring?.46:-.41)+.20*r(i,j+13),Math.cos(a)*rad]);}
 pts.push([.13,ice?1.13:.74,-.11],[-.12,ice?-.71:-.49,.03]);const push=(...f)=>f.forEach(i=>p.push(...pts[i]));
 for(let a=0;a<n;a++){const b=(a+1)%n;push(a+n,a,b+n);push(a,b,b+n);push(a+n,b+n,2*n);push(a,b,2*n+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
 const uv=Array.from({length:p.length/3},(_,k)=>[.5+p[k*3]*.5,.45+p[k*3+1]*.42]).flat();
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g;
}
export function createSkillVFX46(T,scene,cpu,{reduced=false}={}){
 let clock=0,landingClock=0,shot=null,trailImpact=null,seenImpact=null,impacts=[],history=[],data=[];
 const Y=new T.Vector3(0,1,0),D=new T.Vector3();
 const group=new T.Group();scene.add(group);
 const pool=new Map(),transform=new T.Object3D(),tinter=new T.Color();
 const MAX=68;
 group.name='match-techniques';
 // Lazy allocation for individual techniques.
 function acquire(kind){
  if(pool.has(kind))return pool.get(kind);
  const ice=kind==='ice',fire=kind==='fire'||kind==='flame',smoke=kind==='wind',water=kind==='water';
  let g;
  if(kind==='arc'||kind==='flame')g=new T.CylinderGeometry(fire?.46:.72,1,1,6,1,true);
  else if(ice||kind==='earth')g=shard(T,ice?3:10,ice);
  else if(kind==='pulse')g=new T.OctahedronGeometry(1);
  else {
   g=new T.SphereGeometry(1,9,6);
   if(water||fire){
    const p=g.attributes.position;
    for(let k=0;k<p.count;k++){
     const y=p.getY(k),t=.5+.5*y,waist=1.1-(water?.41:.60)*t*t;
     p.setXYZ(k,p.getX(k)*waist+(fire?.42:.08)*t*t,y,p.getZ(k)*waist);
    }
    g.computeVertexNormals();
   }
  }
  const life=new T.InstancedBufferAttribute(new Float32Array(MAX*2),2);
  life.setUsage(T.DynamicDrawUsage);g.setAttribute('life',life);
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
   ice:{value:+ice},fire:{value:+fire},smoke:{value:+smoke},water:{value:+water}
  },transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const o=new T.InstancedMesh(g,mat,MAX);
  o.name='technique-'+kind;o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  o.setColorAt(0,tinter);o.instanceColor.setUsage(T.DynamicDrawUsage);
  o.frustumCulled=false;o.count=0;o.visible=false;group.add(o);pool.set(kind,o);
  return o;
 }
 const wetGround=cpu?null:createWaterMesh(T,group),wetTrail=cpu?null:createWaterMesh(T,group),courtOrigin={x:0,y:0,z:0};
 if(wetTrail)wetTrail.mesh.name='water-trail-droplets';
 const rings=cpu?[]:Array.from({length:4},()=>{
   const o=new T.Mesh(new T.RingGeometry(.72,.77,24),new T.MeshBasicMaterial({color:'#a0eaff',transparent:true,depthWrite:false,side:T.DoubleSide}));o.rotation.x=-Math.PI/2;o.visible=false;group.add(o);return o;
 });
 let count=0,limit=MAX,waterRings=[],splash=null,groundSignal=null,flightWater=[];
 const particle=(x,y,z,radius,style,col,alpha,i,spin)=>{
  if(!Number.isFinite(x+y+z)||alpha<=0||count>=limit)return;
  data[count++]={x,y:Math.max(.027,y),z,r:radius,style,col,alpha,i,spin};
 };
 const arc=(a,b,col,alpha,i,radius=.022,style='arc')=>{
  if(alpha>0&&count<limit&&Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>.004)data[count++]={a,b,col,alpha,i,r:radius,style};
 };
 function update(s,dt,ball,quality,camera){
  const play=s.phase==='rally'||s.phase==='point',frozenFrame=['aim','cinematic','counter','damage'].includes(s.phase);
  const frame=Math.max(0,Math.min(.12,dt||0));landingClock+=frame;
  dt=frozenFrame?0:Math.min(.05,frame);clock+=dt;count=0;limit=reduced?23:cpu||quality==='low'?39:MAX;waterRings=[];splash=null;groundSignal=null;flightWater=[];
  if(s.visualShot!==shot){shot=s.visualShot;history=[];trailImpact=null}
  if(s.phase==='serve'||s.phase==='match'){impacts=[];history=[];seenImpact=null}
  const cfg=SKILL_VFX46[shot?.id]??(shot&&s.rally>=4?['fire',s.rally>=9?'#bca2ff':'#ff8b37',.42+Math.min(s.rally-4,7)*.055]:null);
  const landing=Object.hasOwn(s,'landingFX')?s.landingFX:
   (play&&shot?.id?shot.impact:null);
  if(landing&&seenImpact!==landing){
   seenImpact=landing;
   const id=landing.id??shot?.id,look=SKILL_VFX46[id];
   if(look&&look[0]!=='body'&&Number.isFinite(landing.x+landing.z))
    impacts=[{spot:landing,id,cfg:look,at:landingClock},...impacts.slice(0,1)];
  }
  if(s.tacticalBuff?.remaining>0&&s.player&&s.phase!=='aim'){
   const p=s.player,c=SKILL_VFX46[s.tacticalBuff.key],quick=s.tacticalBuff.key==='speedSurge';
   if(c)for(let i=0;i<7;i++){const a=i*Math.PI*2/7+clock*(quick?5:2);particle(p.x+Math.cos(a)*.53,(quick?.16:.87)+(i%2)*.18,p.z+Math.sin(a)*.43,.047,'pulse',c[1],.55,i)}
  }
  if(s.emergencyFX?.contact){const e=s.emergencyFX,p=e.contact,t=e.age||0,c=SKILL_VFX46[e.skill];
   if(c)for(let i=0;i<7;i++){const a=i*2.4,rad=.12+t*(.6+r(i,12)*1.2);particle(p.x+Math.cos(a)*rad,p.y+Math.sin(i)*t*.44,p.z+Math.sin(a)*rad,.039,c[0],c[1],Math.max(0,1-t/.85),i+51)}
  }
  // The first-bounce burst is rendered before any flying trail can consume
  // the frame budget, even if the receiver already hit a different shot.
  if(play)for(const item of impacts){
    const [kind,col,k]=item.cfg,t=landingClock-item.at;
    if(t>.96)continue;
    if(!groundSignal&&!reduced)groundSignal={kind,spot:item.spot,age:t,grains:[]};
    const signal=groundSignal?.spot===item.spot?groundSignal:null;
    if(kind==='water'){
      if(splash||t>.68)continue;
      const points=waterSpray(t,{ground:true,volley:item.id==='waterVolley',reduced:reduced||quality==='low'});
      const used=Math.min(Math.max(0,limit-count-3),points.length);
      splash={spot:item.spot,points:points.slice(0,used)};
      if(signal)signal.grains=splash.points.slice(0,24).map(p=>({x:item.spot.x+p.x,y:p.y,z:item.spot.z+p.z}));
      limit=Math.max(count,limit-used);
      for(let i=0;i<2;i++){
       const a=t-i*.058;
       if(a>=0&&a<.46)waterRings.push({x:item.spot.x,z:item.spot.z,r:.09+a*3.08,a:Math.sin(Math.PI*Math.min(1,a/.46))*.30});
      }
      continue;
    }
    if(kind==='fire'){
      const points=fireLandingSparks(t,{smash:item.id==='fireSmash',reduced:reduced||quality==='low'});
      for(let i=0;i<points.length;i++){
       const p=points[i],x=item.spot.x+p.x*1.55,y=p.y*1.26,z=item.spot.z+p.z*1.55;particle(x,y,z,p.r,'fire',p.color,p.alpha,i+70,t*5);
       if(signal&&signal.grains.length<24)signal.grains.push({x,y,z});
      }
      continue;
    }
    const solid=kind==='ice'||kind==='earth', wind=kind==='wind',bolt=kind==='bolt';
    const n=reduced?15:cpu||quality==='low'?22:32;
    for(let i=0;i<n;i++){
     const j=i+93,age=t-(i<14?0:r(j,3)*.062),life=.31+r(j,9)*.42;
     if(age<0||age>=life)continue;
     const a=i*2.399963+r(j,8)*.34,push=(.70+r(j,5)*2.82)*(wind?1.38:1),
       d=(.043+age*push/(1+age*1.22))*k*1.60,vy=1.45+r(j,4)*(solid?2.88:2.22);
     const y=.040+Math.max(0,vy*age-(wind?2.8:4.905)*age*age);
     if(!solid&&age>.1&&y<=.042)continue;
     const x=item.spot.x+Math.cos(a)*d,z=item.spot.z+Math.sin(a)*d,
       rad=(.014+r(j,2)**1.65*(kind==='ice'?.058:kind==='earth'?.080:wind?.083:.035))*Math.max(.85,k),
       f=(1-age/life)**.83,tint=bolt?(i%3===0?'#fff6cc':i%3===1?col:'#e6cbff'):wind?(i%4===0?'#d5ffe5':col):col;
     if(signal&&signal.grains.length<24)signal.grains.push({x,y,z});
     if(bolt){
      particle(x,y,z,rad,'pulse',tint,f,j,age*12);
      if(i<4&&t<.19){
       const split=[(item.spot.x+x)*.5+.044,y*.79+.02,(item.spot.z+z)*.5-.047];
       arc([item.spot.x,.044,item.spot.z],split,col,f*.82,j,.014);
       arc(split,[x,y,z],tint,f*.92,j,.012);
      }
     }else particle(x,y,z,rad,kind,tint,f,j,age*(solid?12:3));
    }
  }
  impacts=impacts.filter(item=>landingClock-item.at<=.96);
  if(cfg&&ball?.visible&&play&&!reduced){
   const [kind,col,k]=cfg,p=ball.position;
   if(!history.length||clock-history[0].t>.017){
     const point={x:p.x,y:p.y,z:p.z,t:clock};
     if(shot?.impact&&shot.impact!==trailImpact){
      trailImpact=shot.impact;
      if(history.length>0)history.unshift({x:shot.impact.x,y:.041,z:shot.impact.z,t:clock-.001});
     }
     history.unshift(point);history=history.filter(h=>clock-h.t<.32).slice(0,15);
   }
   for(let i=0;i<history.length-1;i++){
    const h=history[i],b=history[i+1],a=clock-h.t,fade=Math.max(0,1-a/.33)*.72*(i===0?.27:1),d=a*(.32+r(i,3)*.83)*k;
    const tint=!shot.id&&s.rally>=10?['#ef9879','#dec4ff','#89e8f8'][i%3]:col;
    if(kind==='bolt'&&i%2===0){
     const j=.22*k,bend=[mix(h.x,b.x,.5)+(r(i,1)-.5)*j,Math.max(.05,mix(h.y,b.y,.5)+(r(i,2)-.5)*j),mix(h.z,b.z,.5)+(r(i,3)-.5)*j];
     arc([h.x,h.y,h.z],bend,tint,fade,i);arc(bend,[b.x,b.y,b.z],'#f0f9ff',fade,i,.014);
     arc(bend,[bend[0]+(r(i,4)-.5)*.56,Math.max(.05,bend[1]+(r(i,6)-.38)*.52),bend[2]+(r(i,5)-.5)*.47],tint,fade*.64,i,.015);
    }else if(kind==='water'){
      if(count+flightWater.length<limit){
       const drift=(r(i,1)-.5)*d*.9;
       flightWater.push({x:h.x+drift,y:Math.max(.018,h.y-.6*d-a*a*4.905),z:h.z+(r(i,5)-.5)*d*.5,
        vx:(h.x-b.x)*8,vy:-.42-a*3,vz:(h.z-b.z)*8,r:.006+r(i,7)**2*.012,alpha:fade,stretch:1.09+r(i,8)*.52});
      }
    }else if(kind!=='earth'||i%4===0){
     const spread=(kind==='wind'?1.8:1)*d,vert=kind==='fire'?.61:kind==='water'?-.81:kind==='ice'?-.33:.20;
     if(kind==='wind')particle(h.x+(r(i,1)-.5)*spread,h.y+.21*d,h.z+(r(i,5)-.5)*spread,(.073+a*.56+r(i,7)*.073)*k,kind,tint,fade*.34,i);
     else particle(h.x+(r(i,1)-.5)*spread,h.y+vert*d-a*a*.7,h.z+(r(i,5)-.5)*spread,(.025+r(i,7)*.052)*k,kind,tint,fade,i);
    }
    if((kind==='fire'&&!racketBurstSkill(shot?.id))||kind==='pulse')arc([h.x,Math.max(.044,h.y),h.z],[b.x,Math.max(.044,b.y),b.z],tint,fade*.60,i,(kind==='fire'?.050:.024)*k,kind==='fire'?'flame':'arc');
   }
  }
  wetGround?.update(splash?.points,splash?.spot,camera,{refract:quality==='ultra'&&!reduced});
  wetTrail?.update(flightWater,courtOrigin,camera);
  data.length=count;
  if(!cpu){
   for(const batch of pool.values())batch.count=0;
   for(const p of data){
    const batch=acquire(p.style),i=batch.count++,o=transform;
    if(p.a){
     D.set(p.b[0]-p.a[0],p.b[1]-p.a[1],p.b[2]-p.a[2]);
     const len=D.length();
     o.position.set(mix(p.a[0],p.b[0],.5),mix(p.a[1],p.b[1],.5),mix(p.a[2],p.b[2],.5));
     o.quaternion.setFromUnitVectors(Y,D.normalize());o.scale.set(p.r,len,p.r);
    }else{
     const spin=p.spin??(reduced?0:clock*4),minor=.63+r(p.i,9)*.34;
     o.position.set(p.x,p.y,p.z);o.rotation.set(p.i+spin,p.i*.72+spin*.7,p.i*.41+spin*1.3);
     o.scale.set(p.r,p.r*(p.style==='water'?1.45:p.style==='fire'?1.72:p.style==='wind'?.58:p.style==='pulse'?1.78:.84+.52*r(p.i,2)),p.r*minor);
    }
    o.updateMatrix();batch.setMatrixAt(i,o.matrix);batch.setColorAt(i,tinter.set(p.col));
    batch.geometry.attributes.life.setXY(i,p.alpha,(reduced?0:clock)-p.i*.043);
   }
   for(const batch of pool.values()){
    batch.visible=batch.count>0;
    if(!batch.visible)continue;
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=batch.geometry.attributes.life.needsUpdate=true;
   }
   rings.forEach((o,i)=>{const w=waterRings[i];o.visible=!!w;if(!w)return;o.position.set(w.x,.025+i*.002,w.z);o.scale.setScalar(w.r);o.material.opacity=w.a});
  }
 }
 function paint(canvas,project,w,h){
  if(!cpu||(!count&&!waterRings.length&&!splash&&!flightWater.length)||!canvas||!w||!h)return;
  const c=canvas.getContext('2d');if(!c)return;c.save();c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);c.lineCap='round';
  for(const ring of waterRings){const pts=Array.from({length:17},(_,i)=>project(ring.x+Math.cos(i*Math.PI/8)*ring.r,.025,ring.z+Math.sin(i*Math.PI/8)*ring.r));if(!pts.every(p=>p.visible))continue;
   c.strokeStyle='#c0f0ff';c.lineWidth=1.1;c.globalAlpha=ring.a;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();}
  if(splash)paintWaterSpray(c,project,splash.spot,splash.points,false,{canvas,w,h});
  if(flightWater.length)paintWaterSpray(c,project,courtOrigin,flightWater,false,{canvas,w,h});
  for(const p of data){
   c.globalAlpha=p.alpha;c.fillStyle=p.col;c.strokeStyle=p.col;
   if(p.a){const a=project(...p.a),b=project(...p.b);if(!a.visible||!b.visible)continue;c.lineWidth=Math.max(.65,p.r*46);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();continue}
   const a=project(p.x,p.y,p.z);if(!a.visible)continue;const b=project(p.x,p.y+p.r,p.z),rad=Math.min(14,Math.max(.75,Math.hypot(a.x-b.x,a.y-b.y)));
   c.save();c.translate(a.x,a.y);c.rotate(p.i+(p.spin??(reduced?0:clock*4)));c.beginPath();
   if(p.style==='ice'||p.style==='earth'){const ice=p.style==='ice';if(ice)c.globalAlpha*=.67;
    c.moveTo(-rad*.59,-rad);c.lineTo(rad*.69,-rad*.24);c.lineTo(rad*.37,rad);c.lineTo(-rad*.76,rad*.29);c.closePath();c.fill();
    c.fillStyle=ice?'#eeffff':'#cdb495';c.globalAlpha*=.74;c.beginPath();c.moveTo(0,-rad*.19);c.lineTo(rad*.69,-rad*.24);c.lineTo(rad*.37,rad);c.closePath();c.fill();
    if(ice){c.lineWidth=.65;c.strokeStyle='#c9f5ff';c.stroke()}
   }else if(p.style==='wind'){
    const g=c.createRadialGradient(0,0,0,0,0,rad);g.addColorStop(0,p.col+'ad');g.addColorStop(.52,p.col+'70');g.addColorStop(1,p.col+'00');
    c.fillStyle=g;c.ellipse(0,0,rad,rad*.70,0,0,Math.PI*2);c.fill();
   }else if(p.style==='fire'){
    const halo=rad*2.55,g=c.createRadialGradient(0,0,0,0,0,halo);
    g.addColorStop(0,p.col+'c9');g.addColorStop(.46,'#ff6d2580');g.addColorStop(1,'#ff531300');
    c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(-halo,-halo,2*halo,2*halo);
    c.fillStyle=p.col;c.beginPath();c.ellipse(0,0,rad*.60,rad*(.64+r(p.i,14)*.44),0,0,Math.PI*2);c.fill();
    if(p.i%3===0){c.fillStyle='#ffe8a7';c.globalAlpha*=.50;c.beginPath();c.arc(-rad*.17,-rad*.16,rad*.29,0,Math.PI*2);c.fill();}
   }else if(p.style==='pulse'){
    c.moveTo(0,-rad*1.68);c.lineTo(rad*.65,0);c.lineTo(0,rad);c.lineTo(-rad*.65,0);c.closePath();c.fill();
    c.beginPath();c.moveTo(0,-rad*1.68);c.lineTo(rad*.65,0);c.lineTo(0,rad);c.fillStyle='#feffe8';c.globalAlpha*=.70;c.fill();
   }else{c.ellipse(0,0,rad*.69,rad*(p.style==='water'?1.44:1),0,0,Math.PI*2);c.fill();
    if(p.style==='water'){c.globalAlpha*=.64;c.fillStyle='#d8faff';c.beginPath();c.arc(-rad*.21,-rad*.41,rad*.24,0,Math.PI*2);c.fill()}}
   c.restore();
  }c.restore();
 }
 let groundVisible=false;
 function groundHighlight(layer,project,w,h){
  if(!layer||!w||!h||(!groundVisible&&!groundSignal))return 0;
  const c=layer.getContext?.('2d');if(!c)return 0;
  const ratio=Math.max(1,Math.min(1.65,globalThis.devicePixelRatio||1));
  const bw=Math.round(w*ratio),bh=Math.round(h*ratio);
  if(layer.width!==bw||layer.height!==bh){layer.width=bw;layer.height=bh;}
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
  groundVisible=!!groundSignal;
  return groundSignal?paintLandingHighlight(c,project,groundSignal):0;
 }
 function dispose(){
  for(const batch of pool.values()){batch.dispose();batch.geometry.dispose();batch.material.dispose()}
  pool.clear();wetGround?.dispose();wetTrail?.dispose();
  for(const o of rings){o.material.dispose();o.geometry.dispose()}
  group.clear();scene.remove(group);
 }
 return {update,paint,groundHighlight,dispose,get sampleCount(){return count+flightWater.length+(splash?.points.length??0)}};
}
