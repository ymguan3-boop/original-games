import * as T from '../vendor/three.module.js';
const {sin,cos,PI}=Math;
const colors={powerSurge:['#ff2039','#ffca71'],speedSurge:['#05cfed','#87ffeb'],starBloom:['#60c5ff','#edfcff'],starEclipse:['#aa7dff','#ffcaf8'],staminaHex:['#75e599','#fff0a5']};
const N=36;
// Keep the green-gold drain spiral without stacking full-detail
// ribbon layers and transient particles over the same target.
export const STAMINA_DRAW_BUDGET=Object.freeze({bodyRibbons:3,bodySegments:18,bodyParticles:11,casterSpokes:5,casterSegments:16,groundSegments:16});

// All coordinates are in metres, relative to the moving thorax. Common paths
// for the WebGL ribbons and the projected software fallback.
export function buffPaths(id,t){
 if(!Object.hasOwn(colors,id))return [];
 const fire=id==='powerSurge',paths=[],b=id==='staminaHex'?STAMINA_DRAW_BUDGET:null;
 const ribbons=b?.bodyRibbons??5,segments=b?.bodySegments??N,particles=b?.bodyParticles??25;
 for(let j=0;j<ribbons;j++){
  const path=[];
  for(let i=0;i<=segments;i++){
   const u=i/segments,a=j*2.513+t*(fire?2:4.4)+u*(fire?3.2:2.35),r=.34+.095*sin(PI*u)+.04*cos(j+t*4);
   path.push(fire?[r*cos(a),-.74+u*1.17+.09*sin(a*2),r*sin(a)]:
    [.40*cos(a),-.32+.09*j+.24*sin(a)+.14*u,.87*(1-u)-.34+.1*sin(a)]);
  }
  paths.push(path);
 }
 for(let j=0;j<particles;j++){
  const f=(j*.618+t*(fire?.73:1.32))%1,a=j*2.4+t*1.3,r=.32+.17*sin(j*3.21+t);
  const x=r*cos(a),y=fire?-.81+f*1.41:.45*sin(a)-.15,z=fire?r*sin(a):f*1.14-.40;
  const s=(.01+.044*sin(PI*f))*(fire?1:2.4);
  paths.push([[x,y,z],[x+.01*sin(a),y+(fire?s:.014),z+(fire?0:s)]]);
 }
 return paths;
}
function texture(){
 const bytes=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){
  const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
  bytes.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**3)],i*4);
 }
 const map=new T.DataTexture(bytes,64,64);map.magFilter=T.LinearFilter;map.needsUpdate=true;return map;
}
export function createBuffAura(scene){
 const group=new T.Group();group.name='tactical-body-aura';group.visible=false;scene.add(group);
 const map=texture(),halos=Array.from({length:3},()=>{
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending}));
  group.add(sprite);return sprite;
 });
 const count=(5*N+25)*6;
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(count*3),3),rgb=new T.BufferAttribute(new Float32Array(count*3),3);
 geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 mesh.frustumCulled=false;group.add(mesh);
 pos.setUsage(T.DynamicDrawUsage);rgb.setUsage(T.DynamicDrawUsage);
 let paths,palette,opacity,active=false,trimmed=false;
 const projected=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3(),shade=new T.Color(),color=new T.Color();
 const center=group.position,up=new T.Vector3(),front=new T.Vector3();
 function update(buff,root,pose,camera,cpu){
  active=!!(buff?.remaining>0&&Object.hasOwn(colors,buff.key)&&pose?.torso&&root.visible);
  group.visible=active&&!cpu;
  if(!active)return;
  const t=buff.duration-buff.remaining,fire=buff.key==='powerSurge',pulse=.5+.5*sin(t*6);
  palette=colors[buff.key];opacity=Math.min(1,buff.remaining/.32);
  center.fromArray(pose.torso);root.localToWorld(center);
  camera.updateMatrixWorld();up.setFromMatrixColumn(camera.matrixWorld,1);front.setFromMatrixColumn(camera.matrixWorld,2);
  trimmed=buff.key==='staminaHex';
  if(trimmed){
   projected.copy(center).project(camera);
   if(Math.abs(projected.z)>1||Math.abs(projected.x)>1.24||Math.abs(projected.y)>1.24){active=false;group.visible=false;return}
  }
  paths=buffPaths(buff.key,t);
  if(cpu)return;
  for(let i=0;i<3;i++){
   const h=halos[i];h.visible=!trimmed||i===0;h.position.copy(up).multiplyScalar(i===0?0:i===1?-.32:.17);
   h.material.color.set(palette[0]);h.material.opacity=opacity*(i===0?.22+.06*pulse:.105);h.scale.set(.99+.06*pulse,.99,1);
  }
  let k=0;
  const vertex=(p,c)=>{pos.setXYZ(k,p.x,p.y,p.z);rgb.setXYZ(k++,c.r,c.g,c.b)};
  for(const [j,path] of paths.entries()){
   const m=path.length-1;shade.set(palette[j%2]);
   for(let i=0;i<m;i++){
    v.fromArray(path[i]);w.fromArray(path[i+1]);
    const f=m===1?.83:Math.sin(PI*(i+.5)/m);
    n.subVectors(w,v).cross(front).normalize().multiplyScalar(m===1?.009:.016*f);
    a.copy(v).add(n);b.copy(v).sub(n);c.copy(w).add(n);d.copy(w).sub(n);
    color.copy(shade).multiplyScalar(.65*f);
    vertex(a,color);vertex(b,color);vertex(c,color);vertex(c,color);vertex(b,color);vertex(d,color);
   }
  }
  geo.setDrawRange(0,k);pos.clearUpdateRanges();rgb.clearUpdateRanges();pos.addUpdateRange(0,k*3);rgb.addUpdateRange(0,k*3);pos.needsUpdate=rgb.needsUpdate=true;mesh.material.opacity=opacity;
 }
 function paint(canvas,camera){
  if(!active)return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const project=p=>{const q=projected.fromArray(p).add(center).project(camera);return [(q.x+1)*w/2,(1-q.y)*h/2,q.z]};
  const [x,y,z]=project([0,0,0]);if(Math.abs(z)>1)return;
  const unit=Math.abs(project(up.toArray())[1]-y);if(!unit||unit>h*2)return;
  ctx.save();ctx.resetTransform();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
  const r=unit*.58,g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,palette[0]+'62');g.addColorStop(1,palette[0]+'00');
  ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  for(const [j,path] of paths.entries()){
   ctx.strokeStyle=palette[j%2];ctx.globalAlpha=(path.length>2?.54:.76)*opacity;
   ctx.lineWidth=Math.max(.8,unit*(path.length>2?.014:.009));
   ctx.beginPath();path.forEach((p,i)=>{const [u,v]=project(p);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)});ctx.stroke();
  }
  ctx.restore();
 }
 return {update,paint,group};
}
