import {grainHash as hash} from './racket-grains.mjs?v=65';

export const contactMedium=id=>({
 water:'water',waterVolley:'water',ice:'ice',iceVolley:'ice',racketFrost:'ice'
})[id]??null;
export const hasFireContact=id=>id==='fire'||id==='fireSmash'||id==='racketBlaze';
export const racketBurstSkill=id=>hasFireContact(id)||!!contactMedium(id);
const tau=2*Math.PI;

export function contactFragments(id,age,side=0){
 const kind=contactMedium(id);
 if(!kind||!Number.isFinite(age)||age<0||age>=.64)return [];
 const ice=kind==='ice',volley=id.endsWith('Volley'), count=ice?(volley?27:34):(volley?44:51),dir=side?1:-1;
 const result=[];
 for(let i=0;i<count;i++){
  const a=i*2.399963+hash(i,9)*.42,front=.1+hash(i,22)*.93;
  const k=age-(i<18?0:hash(i,31)*.036);
  const life=(ice?.30:.23)+hash(i,3)*.34;
  if(k<0||k>=life)continue;
  const r=.009+hash(i,5)**(ice?1.85:2.7)*(ice?.067:.040);
  const plane=.02+k*(.68+hash(i,13)*2.93)*(volley?.85:1)*(ice?1:1.36)/(1+k*(ice?1.1:2.4));
  const z=.02+k*(.22+front*1.71)/(1+k*1.6);
  const spin=(hash(i,7)-.5)*(ice?13:2);
  const fade=(1-k/life)**.86;
  result.push({x:Math.cos(a)*plane,y:Math.sin(a)*plane*.86+.9*k-(ice?4.905:4.1)*k*k,
   z:z*(i%5===0?-dir*.55:dir),r:r*(ice?1:.73+.27*fade),a:a+spin*k+.48,fade,seed:i});
 }
 return result;
}

export function drawRacketContact(c,project,center,id,age,cinema,side=0){
 if(!Number.isFinite(center?.x+center?.y+center?.z))return;
 if(contactMedium(id)==='water'){
  const a=project(center.x,center.y,center.z);
  if(age>=0&&age<.05&&a&&Number.isFinite(a.x+a.y)&&a.inDepth!==false){
   c.save();const r=cinema?15:7,g=c.createRadialGradient(a.x,a.y,0,a.x,a.y,r);
   g.addColorStop(0,'#d8faffba');g.addColorStop(1,'#aee8ff00');
   c.fillStyle=g;c.globalAlpha=.61*(1-age/.05);c.fillRect(a.x-r,a.y-r,r*2,r*2);c.restore();
  }
  paintWaterSpray(c,project,center,waterSpray(age,{volley:id.endsWith('Volley'),side}),cinema);return;
 }
 const shards=contactFragments(id,age,side);
 if(!shards.length)return;
 const ice=contactMedium(id)==='ice';
 const centerPx=project(center.x,center.y,center.z);
 c.save();
 // A brief wet/crystalline flash, then independently moving drops or facets.
 if(age<.095&&Number.isFinite(centerPx?.x+centerPx?.y)&&centerPx.inDepth!==false){
  const r=(cinema?37:21)*(1+age*3),g=c.createRadialGradient(centerPx.x,centerPx.y,0,centerPx.x,centerPx.y,r);
  g.addColorStop(0,ice?'#e4fbff':'#e4ffff');g.addColorStop(.32,ice?'#9fe0ffba':'#5ae8ff9c');g.addColorStop(1,'#87b7ff00');
  c.globalCompositeOperation='lighter';c.globalAlpha=.72*(1-age/.095);c.fillStyle=g;
  c.fillRect(centerPx.x-r,centerPx.y-r,2*r,2*r);
 }
 c.globalCompositeOperation='source-over';
 for(const p of shards){
  const x=center.x+p.x,y=center.y+p.y,z=center.z+p.z;
  const q=project(x,y,z),edge=project(x+p.r,y,z),top=project(x,y+p.r,z);
  if(!Number.isFinite(q?.x+q?.y)||q.inDepth===false)continue;
  const dist=a=>Math.hypot((a?.x??q.x)-q.x,(a?.y??q.y)-q.y)||0;
  const r=Math.max(1.15,Math.min(cinema?20:11,Math.max(dist(edge),dist(top))*(cinema?1.16:1.38)));
  c.save();c.translate(q.x,q.y);c.rotate(p.a);
  if(ice){
   const wide=.42+hash(p.seed,6)*.50,ridge=(hash(p.seed,8)-.5)*.67;
   const v=[[ridge*r,-r*1.49],[wide*r,-r*.29],[r*.63,r*.66],[r*-.24,r*1.13],[-wide*r,-r*.13]];
   c.globalAlpha=p.fade*.88;
   const poly=(pts,col)=>{
    c.fillStyle=col;c.beginPath();c.moveTo(...pts[0]);for(const xy of pts.slice(1))c.lineTo(...xy);c.closePath();c.fill();
   };
   const g=c.createLinearGradient(-r,-r,r,r);
   g.addColorStop(0,'#f5ffffeb');g.addColorStop(.41,'#aeeaff9c');g.addColorStop(1,'#367bbfad');
   poly(v,g);poly([v[0],v[4],[r*-.14,r*.16],v[3]],'#defaff77');
   poly([v[0],v[1],v[2],[r*-.14,r*.16]],'#4dbdfa7c');poly([v[0],v[1],[ridge*r+r*.10,-r*.73]],'#ffffffdc');
  }
  c.restore();
 }
 c.restore();
}

// Contact jets and ground splash have their own origins. Ground droplets
// depart from the real bounce point and disappear when they hit the court.
export function waterSpray(age,{ground=false,volley=false,side=0,reduced=false,direction}={}){
 if(!Number.isFinite(age)||age<0||age>.68)return [];
 const out=[],count=reduced?28:ground?62:volley?40:50,dir=side?1:-1;
 const az=Math.atan2(direction?.z??dir,direction?.x??0),dx=Math.cos(az),dz=Math.sin(az);
 for(let i=0;i<count;i++){
  const j=i+71,primary=i<7,mist=i>count*.67,
   q=i*2.399963+(hash(j,17)-.5)*.35,phase=i%3;
  // The fastest pinpoints detach first; lower lobes split into fine satellites.
  const delay=primary?0:hash(j,19)*(mist?.072:.034),s=age-delay;
  if(s<0)continue;
  const fast=hash(j,4),rot=ground?q:phase*2.05+(hash(j,24)-.5)*1.30;
  const yaw=ground?q:az+Math.sin(rot)*(.38+fast*.42);
  const thrust=(ground?1.32+fast*6.25:1.27+fast*3.45)*(mist?.88:1);
  const lift=ground?(phase===0?2.35:1.27)+hash(j,7)*2.37:.42+Math.cos(rot)*(1.18+fast*2.18);
  const drag=mist?3.1:ground?1.3:1.7,damp=1+drag*s,reach=thrust*s/damp;
  const sideJet=ground?0:Math.sin(rot)*(1.76+fast),
   vx=Math.cos(yaw)*thrust/damp**2-dz*sideJet,vz=Math.sin(yaw)*thrust/damp**2+dx*sideJet,
   vy=lift-9.81*s,y=(ground?.024:0)+lift*s-4.905*s*s,
   x=Math.cos(yaw)*reach+(ground?Math.cos(q)*.021:-dz*Math.sin(rot)*(.034+(1.76+fast)*s)),
   z=Math.sin(yaw)*reach+(ground?Math.sin(q)*.021:dx*Math.sin(rot)*(.034+(1.76+fast)*s));
  const life=(ground?.34:.23)+hash(j,8)*.29;
  if(s>life||(ground&&y<=.010))continue;
  const r=(primary?.015:mist?.0036:.0062)+hash(j,13)**2.25*(primary?.010:mist?.0074:.0095);
  const a=Math.min(1,(life-s)*6.3);
  const tension=Math.exp(-s*(mist?14:8.6));
  const stretch=1+tension*(.26+fast*.78)*(mist?.43:1)+Math.sin(s*54+j*.9)*tension*.10;
  out.push({x,y,z,vx,vy,vz,r,alpha:a,stretch,seed:j,bent:(hash(j,11)-.5)*.32*tension});
 }
 return out;
}
export function fireLandingSparks(age,{smash=false,reduced=false}={}){
 if(!Number.isFinite(age)||age<0||age>.76)return [];
 const out=[],n=reduced?22:48;
 for(let i=0;i<n;i++){
  const delay=i<17?0:hash(i,4)*.072,s=age-delay;
  const life=.22+hash(i,61)*.51;
  if(s<0||s>=life)continue;
  const a=i*2.399963,d=(.25+s/(1+s*3.0)*(.8+hash(i,17)*5.2))*(smash?1.17:1);
  const y=.028+s*((i%7===0?3.7:1.15)+hash(i,7)*2.7)-4.905*s*s;
  if(y<.024)continue;
  const heat=hash(i,8)*.64+s/life*.42;
  const color=heat<.22?'#fff4bb':heat<.42?'#ffd048':heat<.62?'#ff8b27':'#ef5318';
  out.push({x:Math.cos(a)*d,y,z:Math.sin(a)*d,r:.009+hash(i,32)**1.8*(i<6?.048:.027),
   alpha:(1-s/life)**.9,color,stretch:1+hash(i,31)*1.7});
 }
 return out;
}

// One pooled mesh per group; real taper, surface normals, two highlights,
// and a dark internal reflection keep the results looking like water, not glow.
export function createWaterMesh(T,scene){
 const n=64,g=new T.SphereGeometry(1,20,14),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),t=(1+y)*.5,c=1-.21*t*t+.064*Math.sin(y*4);
  p.setXYZ(i,p.getX(i)*c+.061*t*t,y,p.getZ(i)*c*(.92+.08*t));
 }
 g.computeVertexNormals();
 const opacity=new T.InstancedBufferAttribute(new Float32Array(n),1);g.setAttribute('waterAlpha',opacity);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
 attribute float waterAlpha; varying vec3 vN; varying vec3 vEye; varying float vAlpha;
 void main(){
  mat3 basis=mat3(instanceMatrix);
  vec3 d=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  vec4 pt=modelViewMatrix*instanceMatrix*vec4(position,1.);
  vN=normalize(normalMatrix*basis*(normal/max(d,vec3(.00000001))));
  vEye=-pt.xyz; vAlpha=waterAlpha; gl_Position=projectionMatrix*pt;
 }`,fragmentShader:`
 varying vec3 vN; varying vec3 vEye; varying float vAlpha;
 void main(){
  vec3 n=normalize(vN),v=normalize(vEye);
  float f=pow(1.-clamp(dot(n,v),0.,1.),3.1);
  vec3 r=reflect(-v,n);
  float horizon=smoothstep(-.35,.38,r.y);
  float spec=pow(max(0.,dot(r,normalize(vec3(-.46,.71,.55)))),36.);
  float bounce=pow(max(0.,dot(r,normalize(vec3(.55,-.49,.47)))),16.);
  vec3 deep=mix(vec3(.055,.088,.111),vec3(.23,.32,.38),horizon);
  vec3 col=mix(deep,vec3(.49,.82,.90),f*.72)+spec*.92+vec3(.49,.64,.70)*bounce*.34;
  gl_FragColor=vec4(col,vAlpha*(.12+f*.59+spec*.55+bounce*.13));
  #include <colorspace_fragment>
 }`});
 // High quality uses the renderer's view of the actual arena behind the drop.
 // Low quality keeps a cheap Fresnel material to avoid an extra scene pass.
 const glass=new T.MeshPhysicalMaterial({color:0xf6fcfe,metalness:0,roughness:.035,
  transmission:.97,ior:1.333,thickness:.070,attenuationDistance:6,attenuationColor:0xcbeaf1,
  specularIntensity:.9,transparent:true,depthWrite:false});
 const mesh=new T.InstancedMesh(g,mat,n);mesh.name='water-spray-droplets';mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);
 const axis=new T.Vector3(0,1,0),dir=new T.Vector3(),o=new T.Object3D(),eye=new T.Vector3();
 function update(points,origin,camera,{refract=false}={}){
  mesh.count=0;mesh.visible=!!origin&&!!points?.length;
  if(!mesh.visible)return;
  mesh.material=refract?glass:mat;
  if(camera)camera.getWorldPosition(eye);
  const cy=origin.y??0;
  const dst=p=>(origin.x+p.x-eye.x)**2+(cy+p.y-eye.y)**2+(origin.z+p.z-eye.z)**2;
  if(camera)points=points.slice().sort((a,b)=>dst(b)-dst(a));
  for(const p of points.slice(0,n)){
   o.position.set(origin.x+p.x,cy+p.y,origin.z+p.z);
   dir.set(p.vx,p.vy,p.vz).normalize();o.quaternion.setFromUnitVectors(axis,dir);
   const shrink=refract?.58+.42*Math.sqrt(p.alpha):1;
   o.scale.set(p.r*shrink,p.r*p.stretch*shrink,p.r*.96*shrink);o.rotateY((p.bent??0)*1.9);o.updateMatrix();
   mesh.setMatrixAt(mesh.count,o.matrix);opacity.setX(mesh.count++,p.alpha);
  }
  mesh.instanceMatrix.needsUpdate=true;opacity.needsUpdate=true;
 }
 return {update,dispose(){mesh.removeFromParent();mesh.dispose();g.dispose();mat.dispose();glass.dispose()},mesh};
}

// In compatibility mode, droplets refract a crop of the already rendered
// court inside their own curved silhouette rather than tinting it solid cyan.
export function paintWaterSpray(c,project,origin,points,cinema=false,source=null){
 if(!origin)return;
 c.save();c.globalCompositeOperation='source-over';
 const refract=source?.canvas?.width>0&&source?.canvas?.height>0&&source.w>0&&source.h>0&&typeof c.drawImage==='function';
 const rx=refract?source.canvas.width/source.w:0,ry=refract?source.canvas.height/source.h:0;
 for(const p of points){
  const x=origin.x+p.x,y=(origin.y??0)+p.y,z=origin.z+p.z;
  const a=project(x,y,z),b=project(x+p.r,y+p.r*.2,z),top=project(x,y+p.r,z),t=project(x+p.vx*.008,y+p.vy*.008,z+p.vz*.008);
  if(!Number.isFinite(a?.x+a?.y)||a.inDepth===false||a.visible===false)continue;
  const span=q=>Math.hypot((q?.x??a.x)-a.x,(q?.y??a.y)-a.y)||0;
  const r=Math.max(.59,Math.min(cinema?6.2:4.55,Math.max(span(b),span(top))*(cinema?1.22:1)));
  const spin=Math.atan2((t?.y??a.y)-a.y,(t?.x??a.x)-a.x)-Math.PI*.5;
  const l=r*p.stretch,bend=r*(p.bent??0);
  c.save();c.translate(a.x,a.y);c.rotate(spin);
  const outline=()=>{
   c.beginPath();
   if(r<1.15||typeof c.bezierCurveTo!=='function'){c.ellipse(0,0,r,l*.91,0,0,tau);return}
   c.moveTo(bend,-l);
   c.bezierCurveTo(r*.65+bend,-l*.91,r*1.09,-l*.23,r*.92,l*.32);
   c.bezierCurveTo(r*.82,l*1.28,-r*.82,l*1.20,-r*.91,l*.42);
   c.bezierCurveTo(-r*1.10,-l*.18,-r*.61+bend,-l*.82,bend,-l);c.closePath();
  };
  if(refract&&r>1.15){
   const rad=Math.max(r,l),u=rad*.66,cx=a.x+r*.41,cy=a.y-r*.52;
   if(cx>u&&cy>u&&cx+u<source.w&&cy+u<source.h){
    outline();c.save();c.clip();c.rotate(-spin);c.globalAlpha=p.alpha*.55;
    c.drawImage(source.canvas,(cx-u)*rx,(cy-u)*ry,2*u*rx,2*u*ry,-rad,-rad,2*rad,2*rad);c.restore();
   }
  }
  const g=c.createLinearGradient(-r,-l,r,l);
  g.addColorStop(0,'#fcffffd5');g.addColorStop(.16,'#d1e2ee80');g.addColorStop(.37,'#2d435437');g.addColorStop(.60,'#142c4033');g.addColorStop(.82,'#99b4c0a8');g.addColorStop(1,'#f4fcfff2');
  c.globalAlpha=p.alpha;c.fillStyle=g;outline();c.fill();
  if(r>1.08){
   const norm=((spin%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
   c.fillStyle='#feffffd9';c.beginPath();c.ellipse(-r*.35*Math.cos(norm),-l*.54,r*.18,l*.25,-.19,0,tau);c.fill();
   c.globalAlpha=p.alpha*.43;c.fillStyle='#eefaff';c.beginPath();c.ellipse(r*.43,l*.49,r*.12,l*.15,.46,0,tau);c.fill();
  }else{
   c.globalAlpha=p.alpha*.65;c.fillStyle='#f2fbff';c.beginPath();c.ellipse(-r*.12,-l*.24,r*.35,r*.33,0,0,tau);c.fill();
  }
  c.restore();
 }
 c.restore();
}
