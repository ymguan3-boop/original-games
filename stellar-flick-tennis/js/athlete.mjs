import {dress,removeKit} from './athlete-surfaces.mjs?v=77';
import {rivalAppearance,playerShape} from './npc-style.mjs?v=52';
import * as T from '../vendor/three.module.js';
import {athletePose,SERVE_BEVEL} from './stroke.mjs?v=98';
import {makeLimbSkin,buildHand,freeHandRotation,fitGrip,visibleArm} from './anatomy.mjs?v=91';

const UP=new T.Vector3(0,1,0), V=a=>new T.Vector3(...a);
const alpha=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
function rightGripBevel(p,m){
 // Same bevel throughout a special counter: even cutscene scrubbing or
 // repeated render passes cannot roll or switch the hand on the shaft.
 const ready=.96;
 if(m.swing?.counter||m.swing?.skill==='superCounter')return .64;
 if(p.side!=='serve'&&p.side!=='back'&&!p.volleyBack)return null;
 const t=p.t;
 const action=alpha(t/.16)*alpha((1-t)/.17);
 // Dorsum of the sculpted fist lies on +Z at its neutral bevel. At strike
 // the service drives the palm at the net, backhand drives the knuckles.
 const bevel=p.side==='serve'?SERVE_BEVEL:2.59;
 return ready+(bevel-ready)*action;
}
const point=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
// Batch rigid micro-details by material before animating each joint.
// Shared unit geometries stay intact; baked positions and normals are local to the group.
function bake(group){
 const groups=new Map();
 for(const child of group.children){
  if(!child.isMesh)continue;
  const list=groups.get(child.material)||[];list.push(child);groups.set(child.material,list)
 }
 const pos=V([0,0,0]),normal=V([0,0,0]),nmat=new T.Matrix3();
 for(const [mat,list] of groups){
  if(list.length<2)continue;
  const pp=[],nn=[],i=[];
  for(const o of list){
   const g=o.geometry, p=g.attributes.position,n=g.attributes.normal,offset=pp.length/3;
   o.updateMatrix();nmat.getNormalMatrix(o.matrix);
   for(let k=0;k<p.count;k++){
    pos.fromBufferAttribute(p,k).applyMatrix4(o.matrix);normal.fromBufferAttribute(n,k).applyNormalMatrix(nmat);
    pp.push(pos.x,pos.y,pos.z);nn.push(normal.x,normal.y,normal.z)
   }
   const index=g.index;
   if(index)for(let k=0;k<index.count;k++)i.push(offset+index.array[k]);
   else for(let k=0;k<p.count;k++)i.push(offset+k);
   group.remove(o)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pp,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));g.setIndex(i);
  const m=new T.Mesh(g,mat);m.name=list.map(o=>o.name).join(' / ');group.add(m)
 }
}
export function buildAthlete(parent,makeRacket,racketColor,away=false){
 const root=new T.Group();root.name=away?'opponent-athlete':'player-athlete';parent.add(root);
 const material=(c,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness,metalness});
 const skin=material(away?0xa76146:0xe3a27f,.81),skinLight=material(away?0xb87454:0xedb091,.75),sleeve=material(away?0x851844:0x0c3958),shirt=material(away?0xff4339:0x00c4c5),trim=material(0xfdffff),short=material(0x172b43),hair=material(away?0x551910:0x161b2c);
 const muted=material(away?0xcb5e55:0x4cd9da),deep=material(away?0x350f28:0x0c2442),jaw=material(away?0x905043:0xca896b,.91),faint=material(away?0x854942:0xbe6c60);
 const sphere=new T.SphereGeometry(1,20,14),microSphere=new T.SphereGeometry(1,12,10);
 function mesh(parent,g,m,name){const o=new T.Mesh(g,m);o.name=name;parent.add(o);return o;}
 function ell(parent,m,xyz,name){const o=mesh(parent,Math.max(...xyz)<.045?microSphere:sphere,m,name);o.scale.fromArray(xyz);return o;}
 function limb(name,r0,r1,m){
  return mesh(root,new T.CylinderGeometry(r1,r0,1,18),m,name);
 }
 function place(o,a,b){
  const x=V(a),y=V(b),d=y.sub(x),len=d.length();o.position.copy(x).addScaledVector(d,.5);o.scale.y=len;
  if(len>.00001)o.quaternion.setFromUnitVectors(UP,d.divideScalar(len));
 }
 const chest=new T.Group();chest.name='shoulder-and-torso';root.add(chest);
 const hips=ell(root,short,[.229,.124,.136],'shorts');
 const neckCurve=[[.077,-.50],[.075,-.413],[.065,-.276],[.061,-.048],[.060,.12],[.062,.37],[.053,.50]];
 const neck=mesh(root,new T.LatheGeometry(neckCurve.map(([x,y])=>new T.Vector2(x,y)),22),skin,'neck');neck.scale.z=1.045;
 const head=new T.Group();head.name='full-head';root.add(head);
 const arms=[['right',1],['left',-1]].map(([label,side])=>{
  const arm={label,side,
   skin:makeLimbSkin(T,root,skinLight,'arm',label),
   sleeve:makeLimbSkin(T,root,sleeve,'armSleeve',label),
   carpal:ell(root,skinLight,[.031,.031,.031],label+'-wrist-joint'),
   band:limb(label+'-wristband',.037,.035,trim),
   fist:buildHand(T,root,skinLight,side,true),open:buildHand(T,root,skinLight,side,false)};
  arm.open.visible=false;return arm;
 });
 const legs=[-1,1].map((_,i)=>{
  const label=i?'right':'left';
  const shoe=new T.Group();shoe.name=label+'-shoe';root.add(shoe);
  return {skin:makeLimbSkin(T,root,skin,'leg',label),short:makeLimbSkin(T,root,short,'legShort',label),
   sock:limb(label+'-sock',.048,.043,trim),shoe};
 });
 for(const part of arms.flatMap(a=>[a.fist,a.open]))bake(part);
 const colors={skin,skinLight,jaw,faint,hair,shirt,sleeve,muted,deep,trim};
 const kit={head,chest,legs,colors,shirt};
 let expression,identity;
 function hem(o,base,edge){
  if(!o.material.vertexColors)o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  const g=o.geometry,count=g.attributes.position.count,arr=new Float32Array(count*3);
  for(let i=0;i<count;i++){
   const band=Math.floor((count-1-i)/18);
   const col=band===1?edge:base;
   const tone=band===0?.80:.955+.043*Math.cos(6*Math.PI*i/18);
   arr[3*i]=col.r*tone;arr[3*i+1]=col.g*tone;arr[3*i+2]=col.b*tone;
  }
  g.setAttribute('color',new T.BufferAttribute(arr,3));
 }
 function setIdentity(id){
  if(!away)return;
  id=id||'quick-normal';
  if(id===identity)return;
  const style=rivalAppearance(id);
  for(const [key,mat] of Object.entries(colors))if(style[key])mat.color.setStyle(style[key]);
  root.userData.palette=style;
  outfit(id);
 }
 function outfit(id){
  const shape=playerShape(id);
  if(expression)removeKit([head,chest,...legs.map(leg=>leg.shoe)],shirt);
  const details=dress(kit,shape);
  hips.scale.x=.228*details.waist;
  hips.scale.z=.131*details.waist;
  for(const arm of arms){
   hem(arm.sleeve,sleeve.color,shape.kit%2?muted.color:trim.color);
   chest.userData.shoulderWidth=details.shoulder;
  }
  for(const leg of legs)hem(leg.short,short.color,sleeve.color);
  identity=id;expression=details.expressions;
  root.userData.shape=shape;
 }
 if(away)setIdentity('quick-normal');else outfit(null);
 const grip=new T.Group();grip.name='racket-grip';root.add(grip);
 const racket=makeRacket(grip,racketColor);racket.position.y=.16;
 const matrix=new T.Matrix4();
 const collarWorld=new T.Vector3(),cervicalUp=new T.Vector3(),jawSocket=new T.Vector3();
 const collarSocket=new T.Vector3(),spineFrame=new T.Quaternion(),headOffset=new T.Vector3(),neckGoal=new T.Vector3();

 function apply(m){
  const p=athletePose(m);
  const rolling=p.side==='rescue'&&!!p.rescueRoll;
  const rollYaw=p.rescueYaw??0;
  const offset=y=>rolling?new T.Vector3(-Math.sin(rollYaw)*y*Math.sin(p.rescueRoll),y*Math.cos(p.rescueRoll),-Math.cos(rollYaw)*y*Math.sin(p.rescueRoll)):new T.Vector3(0,y,0);
  const bodyBase=V(p.pelvis).add(offset(.092)),bodyTop=V(p.neck).add(offset(-.045)),bodyAxis=bodyTop.clone().sub(bodyBase);
  chest.scale.y=bodyAxis.length()/.572;bodyAxis.normalize();chest.position.copy(bodyBase).addScaledVector(bodyAxis,.327*chest.scale.y);
  chest.quaternion.setFromUnitVectors(UP,bodyAxis).multiply(new T.Quaternion().setFromAxisAngle(UP,p.yaw));
  if(rolling){
   // Transport the fabric frame through the authored roll. The shortest
   // rotation from world-up alone can flip the jersey around the spine.
   const q=new T.Quaternion().setFromAxisAngle(UP,rollYaw).multiply(
    new T.Quaternion().setFromAxisAngle(V([1,0,0]),p.rescueRoll));
   const actualUp=UP.clone().applyQuaternion(q);
   chest.quaternion.setFromUnitVectors(actualUp,bodyAxis).multiply(q).multiply(new T.Quaternion().setFromAxisAngle(UP,p.yaw));
  }
  if(p.shoulderBank)chest.rotateZ(p.shoulderBank);
  hips.position.fromArray(p.pelvis);hips.rotation.set(rolling?-p.rescueRoll:0,p.pelvisTurn+rollYaw,0,'YXZ');
  head.position.fromArray(p.head);head.position.add(offset(-.029));head.rotation.order='YXZ';
  head.rotation.y=p.yaw*.26+rollYaw+(p.headYaw??0)+(p.defeat?.yaw??0);
  head.rotation.x=(p.headPitch??0)-(rolling?p.rescueRoll:0);head.rotation.z=(p.defeat?.roll??0)+(p.headBank??0);
  collarSocket.copy(bodyTop).addScaledVector(bodyAxis,-.018);
  jawSocket.set(0,-.048,.016).applyQuaternion(head.quaternion).add(head.position);
  if(p.tacticalGrip){
   // Anchor the cervical rig to the rendered collar after tilt and bank.
   // Blend in/out of the existing two-hand idle pose without a neck snap.
   const neckBlend=alpha((p.tacticalAccent??0)/.72);
   collarWorld.set(0,.271*chest.scale.y,0).applyQuaternion(chest.quaternion).add(chest.position);
   cervicalUp.set(0,1,0).applyQuaternion(chest.quaternion).lerp(bodyAxis,.64).normalize();
   spineFrame.identity().slerp(new T.Quaternion().setFromUnitVectors(UP,cervicalUp),neckBlend);
   head.quaternion.premultiply(spineFrame);
   collarSocket.lerp(neckGoal.copy(collarWorld).addScaledVector(cervicalUp,-.022),neckBlend);
   jawSocket.lerp(neckGoal.copy(collarWorld).addScaledVector(cervicalUp,.094),neckBlend);
   head.position.copy(jawSocket).sub(headOffset.set(0,-.048,.016).applyQuaternion(head.quaternion));
  }
  place(neck,collarSocket.toArray(),jawSocket.toArray());
  const {neutral,regret,exhale,sadMouth}=expression;
  const sad=(p.defeat?.remorse??0)>.17;
  neutral.visible=!sad;regret.visible=sad;
  exhale.visible=sad&&(p.defeat?.mouth??0)>.23;sadMouth.visible=!exhale.visible;
  if(exhale.visible){exhale.scale.x=.017+p.defeat.mouth*.010;exhale.scale.y=.0025+p.defeat.mouth*.010;}

  const y=V(p.headAxis),normal=V(p.faceNormal);
  let x=new T.Vector3().crossVectors(y,normal).normalize();
  if(x.lengthSq()<.01)x.set(1,0,0);
  const z=new T.Vector3().crossVectors(x,y).normalize();
  matrix.makeBasis(x,y,z);grip.position.fromArray(p.tacticalGrip??p.right.wrist);grip.quaternion.setFromRotationMatrix(matrix);
  for(const arm of arms){
   const b=arm.side===1?p.right:p.left;
   const supporting=arm.side===-1&&p.readySupport>.85&&p.backGrip<=.68;
   const gripping=arm.side===1?!p.loose:p.backGrip>.68||supporting;
   arm.fist.visible=gripping;arm.open.visible=!gripping;
   arm.fist.position.copy(grip.position).addScaledVector(y,arm.side===1?0:.110);
   if(supporting)arm.fist.position.copy(grip.position).addScaledVector(y,.299).addScaledVector(x,-.056);
   arm.fist.quaternion.copy(grip.quaternion);
   const posedHand=arm.side===1&&p.tacticalGrip;
   if(posedHand)for(const skin of arm.fist.children)skin.rotation.y=p.tacticalHandRoll;
   const rendered=posedHand?b:gripping?fitGrip(T,arm.fist,grip.quaternion,b,arm.side===1?rightGripBevel(p,m):null):visibleArm(b);
   arm.skin.userData.update(rendered);arm.skin.userData.joints=rendered;
   // Cover the small carpal bend between rigid hand and wrist, including
   // the closed racket-drop pose, without stretching the forearm or sleeve.
   const wrist=V(rendered.wrist),joint=arm.carpal;
   const toHeel=rendered.heel?V(rendered.heel).sub(wrist):new T.Vector3();
   joint.position.copy(wrist).addScaledVector(toHeel,.50);
   joint.scale.y=.031+toHeel.length()*.50;
   joint.quaternion.setFromUnitVectors(UP,toHeel.lengthSq()>1e-9?toHeel.normalize():UP);
   arm.sleeve.userData.update(rendered,chest);
   place(arm.band,point(rendered.elbow,rendered.wrist,.84),point(rendered.elbow,rendered.wrist,.985));
   arm.open.position.fromArray(rendered.wrist);arm.open.quaternion.copy(freeHandRotation(T,b,arm.side,arm.side===-1&&(p.leftPalmUp||p.side==='serve'&&p.active&&p.t<=p.tossRelease+.08),arm.side===-1?p.leftRoutinePalm:null));
  }
  p.legs.forEach((b,i)=>{
   const o=legs[i],a=b.shoulder,e=b.elbow,w=b.wrist;
   o.short.userData.update(b);o.skin.userData.update(b);place(o.sock,point(e,w,.74),w);o.shoe.position.fromArray(w);o.shoe.rotation.x=rolling?-(b.pitch??0):b.pitch??0;if(!rolling)o.shoe.position.y=Math.max(.096+Math.max(0,-o.shoe.rotation.x)*.10,o.shoe.position.y);o.shoe.rotation.order=rolling?'YXZ':'XYZ';
   o.shoe.rotation.y=(i?-.17:.14)+p.pelvisTurn*.48+(rolling?rollYaw:0);
  });
  return p;
 }
 return {root,apply,racket,setIdentity};
}
