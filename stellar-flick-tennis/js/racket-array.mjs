// The US title racket keeps its persistent equipment/serve IDs. Coordinates
// are in the server's court frame: +Z is behind the baseline, -Z is downcourt.
import * as T from '../vendor/three.module.js';
export const ARRAY_SERVE='racketNeonBreak';
export const COUNT=36;
const mix=(a,b,u)=>a+(b-a)*u;
const fade=x=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v)};
const {sin,cos,PI}=Math;
export function arrayPose(i,phase){
 const row=Math.floor(i/12), fine=(i%12)/11, x=2*fine-1;
 const seed=2.39996*i, release=.36+.045*row+.035*Math.abs(x);
 const open=fade((phase-.017*row-.035*Math.abs(x))/.23);
 const flow=fade((phase-release)/.29);
 const run=fade((phase-.63-.038*row)/.28);
 const radius=1.27+.50*row, a=x*1.45+.08*sin(phase*8+row);
 const spin=sin(flow*PI),twist=seed+flow*3.8+phase*3.1;
 const X=radius*sin(a)*(.46+.54*open),Y=.70+.62*open+radius*cos(a)+.14*row;
 const Z=.56+row*.47+.24*cos(phase*7+i*.4);
 const size=open*(1-fade((phase-.77-.027*row)/.16))*(1-.54*flow);
 return {
  x:mix(X,.41+.62*run,flow)+(.43*spin+.17*flow)*cos(twist),
  y:mix(Y,3.19-2.28*run,flow)+(.40*spin+.14*flow)*sin(twist),
  z:mix(Z,-1.19-5.65*run,flow),
  rz:mix(-a*.66,-.7*x,flow),rx:-.28-.98*flow-.24*run,ry:.36*sin(seed+phase*4)+x*.21,
  size:size*(.88+.08*row)
 };
}
export function arrayState(s){
 const m=s.cinematic, e=s.effect, a=s.serveMotion;
 if(s.phase==='cinematic'&&m?.skill===ARRAY_SERVE)return {p:m.age/m.duration,side:m.side};
 if(s.phase==='serve'&&a?.skill===ARRAY_SERVE)return {p:.6*a.age/a.duration,side:a.side};
 if(s.phase==='rally'&&e?.skill===ARRAY_SERVE&&e.age<.46&&!s.cinematics)
  return {p:.60+.40*e.age/.46,side:e.side,origin:e};
 return null;
}
// Three curved crowns of light, not a billboard. A single shared wireframe
// contains oval rim, cross strings, double throat, handle and butt cap.
// Four dynamic LineSegments batches draw the entire group in four calls.
function racketShape(){
 const rim=[],strings=[],grip=[];
 const edge=(list,x,y,X,Y)=>list.push([x,y,0],[X,Y,0]);
 const rx=.135,ry=.174;
 for(let k=0;k<32;k++){
  const a=k*PI/16,b=(k+1)*PI/16;
  for(const r of [1,.93])edge(rim,rx*r*cos(a),ry*r*sin(a),rx*r*cos(b),ry*r*sin(b));
 }
 for(let j=-3;j<=3;j++){
  const f=j/4,h=Math.sqrt(1-f*f);
  edge(strings,rx*f,-ry*h,rx*f,ry*h);
  edge(strings,-rx*h,ry*f,rx*h,ry*f);
 }
 for(const s of [-1,1]){
  edge(rim,s*.092,-.127,s*.014,-.305);edge(grip,s*.014,-.305,s*.014,-.487);
 }
 for(let i=0;i<8;i++)edge(grip,-.015,-.30-.026*i,.015,-.307-.026*i);
 edge(grip,-.024,-.497,.024,-.497);
 return [rim,strings,grip];
}
export function makeArray(scene){
 const root=new T.Group();root.name='Neon Coronation · 萬拍歸宗';root.visible=false;scene.add(root);
 const shape=racketShape(), layers=shape.concat([Array(16)]);
 const batches=layers.map((points,id)=>{
  const attr=new T.BufferAttribute(new Float32Array(COUNT*points.length*3),3).setUsage(T.DynamicDrawUsage);
  const geo=new T.BufferGeometry().setAttribute('position',attr);
  const mat=new T.LineBasicMaterial({color:[0xffe3a6,0x78faff,0xffab56,0xb399ff][id],transparent:true,depthWrite:false,opacity:[.98,.48,.98,.62][id],blending:T.AdditiveBlending});
  const lines=new T.LineSegments(geo,mat);lines.frustumCulled=false;root.add(lines);
  return {lines,attr};
 });
 // Raised, solid oval frames and grips for the GPU. The compatibility
 // renderer still draws the same outlines, strings and stroke paths.
 const frame=new T.TorusGeometry(.135,.011,6,32);frame.scale(1,.174/.135,1);
 const handle=new T.CylinderGeometry(.016,.021,.195,8);handle.translate(0,-.398,0);
 const cores=[frame,handle].map((geometry,i)=>{
  const material=new T.MeshStandardMaterial({color:i?0x33315f:0xffdb88,emissive:i?0x6639ca:0xcc7f20,emissiveIntensity:.73,roughness:.3,metalness:.52});
  const mesh=new T.InstancedMesh(geometry,material,COUNT);mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);return mesh;
 });
 const v=new T.Vector3(), rot=new T.Euler(), q=new T.Quaternion(), matrix=new T.Matrix4(),scale=new T.Vector3();
 function update(p,x=0,z=0,side=0){
  root.visible=Number.isFinite(p)&&p>0&&p<.985;
  if(!root.visible)return;
  root.position.set(x,0,z);root.rotation.y=side?PI:0;
  const k=[0,0,0,0];let count=0;
  for(let i=0;i<COUNT;i++){
   const m=arrayPose(i,p);
   if(m.size<.025)continue;
   q.setFromEuler(rot.set(m.rx,m.ry,m.rz,'ZXY'));
   matrix.compose(v.set(m.x,m.y,m.z),q,scale.setScalar(m.size));
   for(const mesh of cores)mesh.setMatrixAt(count,matrix);count++;
   for(let id=0;id<3;id++)for(const pt of shape[id]){
    v.fromArray(pt).multiplyScalar(m.size).applyQuaternion(q);
    batches[id].attr.setXYZ(k[id]++,m.x+v.x,m.y+v.y,m.z+v.z);
   }
   if(p>.38){
    let prev=m;
    for(let j=1;j<=8;j++){
     const a=arrayPose(i,p-j*.0055);
     batches[3].attr.setXYZ(k[3]++,prev.x,prev.y,prev.z);batches[3].attr.setXYZ(k[3]++,a.x,a.y,a.z);prev=a;
    }
   }
  }
  for(const mesh of cores){mesh.count=count;mesh.instanceMatrix.needsUpdate=true}
  batches.forEach(({lines,attr},i)=>{attr.needsUpdate=true;lines.geometry.setDrawRange(0,k[i])});
  root.updateMatrixWorld(true);
 }
 // The match's 2D compatibility renderer uses this same transformed geometry.
 function drawCPU(ctx,project){
  if(!root.visible)return;
  ctx.save();
  for(const [id,{lines,attr}] of batches.entries()){
   ctx.beginPath();ctx.strokeStyle='#'+lines.material.color.getHexString();
   ctx.globalAlpha=lines.material.opacity;ctx.lineWidth=[1.3,.52,1.25,.85][id];
   for(let j=0;j<lines.geometry.drawRange.count;j+=2){
    v.fromBufferAttribute(attr,j).applyMatrix4(root.matrixWorld);const a=project(v.x,v.y,v.z);
    v.fromBufferAttribute(attr,j+1).applyMatrix4(root.matrixWorld);const b=project(v.x,v.y,v.z);
    if(a.visible===false||b.visible===false)continue;
    ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
   }
   ctx.stroke();
  }
  ctx.restore();
 }
 return {root,update,drawCPU};
}
