import {BALL_RADIUS} from './ball-physics.mjs?v=27';
const TOSS_CENTER_Y=.062,TOSS_PALM_Z=.020;
const gripRadius=y=>.0255-.0068*y;
// Continuous deformable skin around the two-bone chain, with ring cross-sections
// shaped for muscle bellies, elbow/knee taper and the narrow wrist/ankle.
export const LIMB_PROFILES={
 // The two narrow raised bands of each hem catch the rim light.
 armSleeve:[[-.11,.073,.069],[-.055,.087,.082],[0,.092,.089],[.11,.093,.086],[.22,.090,.083],[.31,.086,.078],[.355,.088,.080],[.395,.083,.075],[.41,.086,.078],[.45,.085,.077],[.46,.081,.073]],
 legShort:[[-.055,.122,.115],[0,.131,.119],[.13,.135,.120],[.29,.124,.109],[.42,.117,.102],[.48,.119,.103],[.54,.111,.097],[.56,.114,.100],[.59,.113,.098],[.60,.108,.094]],
 // Normalized position, width, depth, centre bias and flexion-dependent bulge.
 // Offsetting neighbouring rings gives the flexors, kneecap and calf distinct profiles.
 arm:[[0,.026,.024],[.38,.078,.066],
  [.58,.072,.067,.001,.006],[.73,.061,.057,.002,.004],[.90,.052,.049,.001],
  [.967,.050,.048,-.002],[1,.051,.049,-.004,-.004],[1.055,.053,.049,-.002,-.001],
  [1.14,.058,.049,.001,.002],[1.29,.060,.050,.003,.003],[1.44,.054,.046,.002],
  [1.58,.046,.041],[1.72,.038,.036],[1.88,.031,.030],[1.944,.033,.031],[2,.031,.030]],
 leg:[[0,.108,.098],[.20,.111,.10],[.47,.097,.083],[.62,.088,.075,-.004,.005],
  [.77,.075,.067,-.005,.004],[.88,.070,.062,-.004],[.96,.066,.062,-.008],
  [1,.066,.064,-.009,-.005],[1.07,.065,.064,-.003,-.003],[1.18,.068,.065,.003],
  [1.32,.077,.068,.009,.003],[1.44,.073,.060,.011,.002],[1.57,.060,.053,.008],
  [1.70,.051,.045,.005],[1.84,.039,.038],[1.93,.037,.034],[1.97,.038,.035],[2,.036,.034]]
};
const sections=Array.from({length:18},(_,i)=>{
 const q=i*Math.PI/9;
 return [Math.cos(q),Math.sin(q),Math.cos(5*q+.7)+.45*Math.sin(8*q)];
});
export function makeLimbSkin(T,parent,material,kind,label){
 const rings=LIMB_PROFILES[kind],sides=sections.length,geometry=new T.BufferGeometry(),n=rings.length;
 const cloth=kind==='legShort'||kind==='armSleeve';
 const mirror=label==='right'?1:-1;
 const warps=cloth?rings.map((_,k)=>.0015*Math.sin(Math.PI*k/(n-1))):null;
 const attr=new T.Float32BufferAttribute(new Float32Array(n*sides*3),3);
 attr.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',attr);
 const ids=[];
 for(let k=0;k<n-1;k++)for(let i=0;i<sides;i++){
  const a=k*sides+i,b=k*sides+(i+1)%sides,c=a+sides,d=b+sides;ids.push(a,c,b,b,c,d)
 }
 // Close each end, concealed under adjoining jersey/sock or hand.
 for(let i=1;i<sides-1;i++)ids.push(0,i,i+1,(n-1)*sides,(n-1)*sides+i+1,(n-1)*sides+i);
 geometry.setIndex(ids);
 const mesh=new T.Mesh(geometry,material);mesh.name=label+'-'+kind+'-continuous-skin';mesh.frustumCulled=false;parent.add(mesh);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3(),depth=new T.Vector3(),centre=new T.Vector3(),pole=new T.Vector3(),bendOffset=new T.Vector3();
 // Stitch the sleeve through one buried torso ring, over the deltoid and
 // along the biceps to the cuff. No sphere, fake cap, or negative extension
 // rotating behind the shoulder when the racket arm points upward.
 const seam=new T.Vector3(),prev=new T.Vector3(),control=new T.Vector3(),upperControl=new T.Vector3(),tangent=new T.Vector3();
 const transport=new T.Quaternion();
 const garmentTimes=[0,.23,.50,.77,1,.17,.22,.31,.355,.432,.46];
 function sleeveUpdate(chest){
  const width=chest.userData.shoulderWidth??1;
  seam.set(mirror*.139*width,.136,.003).multiply(chest.scale).applyQuaternion(chest.quaternion).add(chest.position);
  prev.set(mirror,0,0).applyQuaternion(chest.quaternion);
  across.set(0,1,0).applyQuaternion(chest.quaternion);
  control.copy(seam).addScaledVector(prev,.108);
  const reach=a.distanceTo(b);
  c.copy(a).addScaledVector(u,.12*reach);
  upperControl.copy(c).addScaledVector(u,-.045);
  for(let k=0;k<n;k++){
   const t=garmentTimes[k],it=1-t;
   if(k>4){
    centre.copy(a).addScaledVector(u,t*reach);tangent.copy(u);
   }else{
    centre.copy(seam).multiplyScalar(it**3).addScaledVector(control,3*t*it**2)
     .addScaledVector(upperControl,3*t*t*it).addScaledVector(c,t**3);
    tangent.copy(control).sub(seam).multiplyScalar(it**2).addScaledVector(bendOffset.copy(upperControl).sub(control),2*it*t)
     .addScaledVector(bendOffset.copy(c).sub(upperControl),t*t).normalize();
   }
   if(tangent.lengthSq()<.5)tangent.copy(prev);
   across.applyQuaternion(transport.setFromUnitVectors(prev,tangent));
   depth.crossVectors(across,tangent).normalize();
   prev.copy(tangent);
   const [_,rx,rz]=rings[k],taper=k===0?.82:k===1?.94:1;
   for(let i=0;i<sides;i++){
    const [cs,sn,noise]=sections[i],warp=warps[k]*noise,x=cs*(rx*taper+warp),z=sn*(rz*taper+warp);
    attr.setXYZ(k*sides+i,centre.x+across.x*x+depth.x*z,centre.y+across.y*x+depth.y*z,centre.z+across.z*x+depth.z*z);
   }
  }
  attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 function update(j,chest){
  a.fromArray(j.shoulder);b.fromArray(j.elbow);c.fromArray(j.wrist);
  u.copy(b).sub(a).normalize();v.copy(c).sub(b).normalize();
  if(kind==='armSleeve'&&chest)return sleeveUpdate(chest);
  // Hinge axis derived from the actual bend plane; never rotate wildly about
  // the limb when nearly straight. Round it into the adjacent cross sections.
  pole.crossVectors(u,v);
  if(pole.lengthSq()<.0001){pole.crossVectors(u,Math.abs(u.x)<.86?new T.Vector3(1,0,0):new T.Vector3(0,0,1))}
  pole.normalize();
  const flex=Math.sqrt(Math.max(0,(1-u.dot(v))*.5));
  for(let k=0;k<n;k++){
   const ring=rings[k],t=ring[0],rx=ring[1],bias=ring[3]||0,bulge=ring[4]||0,rz=ring[2]+bulge*flex;
   const blend=Math.max(0,Math.min(1,(t-.76)/.48));
   axis.copy(u).lerp(v,blend).normalize();
   if(axis.lengthSq()<.01)axis.copy(t<1?u:v);
   centre.copy(t<=1?a:b).lerp(t<=1?b:c,t<=1?t:t-1);
   // Small bevel across the hinge, rather than two disjoint rounded capsules.
   // Pull centre slightly toward inside the bend at the central ring.
   if(Math.abs(t-1)<.15)centre.addScaledVector(bendOffset.copy(v).sub(u),.014*(1-Math.abs(t-1)/.15));
   across.copy(pole);
   depth.crossVectors(across,axis).normalize();
   centre.addScaledVector(depth,bias);
   const warp=cloth?warps[k]:0;
   const twist=mirror*bulge*flex*.36;
   for(let i=0;i<sides;i++){
    const section=sections[i],cs=section[0],sn=section[1],tuck=warp*section[2];
    const x=cs*(rx+tuck)+sn*twist,z=sn*(rz+tuck);
    attr.setXYZ(k*sides+i,centre.x+across.x*x+depth.x*z,centre.y+across.y*x+depth.y*z,centre.z+across.z*x+depth.z*z)
   }
  }
  attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 mesh.userData.update=update;return mesh;
}
// The free hand's origin is the real wrist. Fingers point along +Y, palm
// faces +Z, the right thumb is +X. On the grip the origin is the shaft, NOT
// the wrist. Bend the right fingers over the +X edge from +Z to -Z, with
// the thumb crossing from the opposite side, then mirror for the left hand.
// Values below are authored in millimetres; local racket radius is 24–26 mm.
export function handLandmarks(side,grip=true){
 const c=Math.cos(.4),s=Math.sin(.4);
 const point=([x,y,z])=>[side*(grip?x*c+z*s:x)*.001,y*.001,(grip?z*c-x*s:z)*.001];
 const chain=xs=>xs.map(point);
 if(grip){
  // Raised index knuckle and a separated trigger finger; the progressively
  // shorter ring and little fingers curl farther down the bevel.
  const digits=[
   [[10,31,39],[32,37,19],[35,40,-13],[16,36,-33],[-3,31,-36]],
   [[10,10,40],[32,13,19],[35,14,-13],[13,12,-35],[-9,8,-36]],
   [[10,-12,39],[32,-10,18],[34,-9,-14],[14,-10,-34],[-6,-13,-36]],
   [[9,-32,37],[30,-32,18],[34,-31,-11],[20,-31,-30],[5,-32,-34]]
  ].map(chain);
  return {grip,side,palm:point([-12,-3,42]),wrist:point([-58,-19,35]),
   thumb:chain([[-15,16,43],[-38,25,23],[-38,23,-7],[-27,13,-30],[-18,5,-47]]),digits};
 }
 const digits=[
  [[30,80,3],[32,119,4],[33,144,13],[32,161,24]],
  [[10,83,3],[10,126,6],[10,153,20],[9,169,35]],
  [[-10,81,4],[-12,118,10],[-12,142,27],[-12,154,43]],
  [[-28,74,7],[-32,103,15],[-32,120,30],[-30,128,45]]
 ].map(chain);
 return {grip,side,palm:point([0,49,2]),wrist:[0,0,0],
  thumb:chain([[21,25,5],[39,42,18],[50,65,25],[52,83,35]]),digits};
}
// A vertex on a curved object can still allow a chord to intersect it.
// Move each affected triangle outside a common tangent plane. In the shaft
// case divide by local radius to turn its taper into a unit cylinder.
// This pass runs once when the hand is built, never in the swing loop.
function seatPads(T,xyz,ids,shaft){
 const O=new T.Vector3(),triangle=new T.Triangle(),q=new T.Vector3();
 const points=[triangle.a,triangle.b,triangle.c];
 for(let i=0;i<ids.length;i+=3){
  for(let k=0;k<3;k++){
   const v=points[k].fromArray(xyz,ids[i+k]*3);
   if(shaft){v.divideScalar(gripRadius(v.y));v.y=0}
   else {v.y-=TOSS_CENTER_Y;v.z-=TOSS_PALM_Z+BALL_RADIUS;v.divideScalar(BALL_RADIUS)}
  }
  triangle.closestPointToPoint(O,q);
  if(q.lengthSq()>=1-1e-8)continue;
  q.normalize();
  for(let k=0;k<3;k++){
   const v=points[k],projection=q.dot(v);
   if(projection>=1||projection<.3)continue;
   const index=ids[i+k]*3;
   // A radial push preserves all previously solved separating planes.
   v.divideScalar(projection);
   if(shaft){
    const r=gripRadius(xyz[index+1]);xyz[index]=r*v.x;xyz[index+2]=r*v.z;
   }else{
    v.multiplyScalar(BALL_RADIUS);v.y+=TOSS_CENTER_Y;v.z+=TOSS_PALM_Z+BALL_RADIUS;
    v.toArray(xyz,index);
   }
  }
 }
}
// Loft oval rings into a single closed surface. Palm sections are wide and
// flat across the metacarpals, narrow at the wrist. Phalanges taper through
// the joints into the soft fingertip instead of capped constant-radius tubes.
function handShell(T,group,skin,name,centres,widths,depths,across,shaft=false){
 const rows=centres.length,sides=12,xyz=[],ids=[],v=new T.Vector3(),u=new T.Vector3();
 let last=across.clone();
 const put=p=>{
  if(!shaft){
   if(name.endsWith('-palm'))p.z=Math.min(p.z,TOSS_PALM_Z);
   // Finger pads cup the visible toss sphere, rather than entering it.
   const r2=BALL_RADIUS**2-p.x*p.x-(p.y-TOSS_CENTER_Y)**2;
   if(r2>0)p.z=Math.min(p.z,TOSS_PALM_Z+BALL_RADIUS-Math.sqrt(r2));
  }else{
   const r=Math.hypot(p.x,p.z),limit=gripRadius(p.y);
   if(r<limit){p.x*=limit/r;p.z*=limit/r}
  }
  xyz.push(p.x,p.y,p.z);
 };
 for(let k=0;k<rows;k++){
  const axis=centres[Math.min(rows-1,k+1)].clone().sub(centres[Math.max(0,k-1)]).normalize();
  u.copy(last).addScaledVector(axis,-axis.dot(last)).normalize();last.copy(u);
  v.crossVectors(u,axis).normalize();
  for(let i=0;i<sides;i++){
   const q=i*Math.PI*2/sides;
   put(centres[k].clone().addScaledVector(u,widths[k]*Math.cos(q)).addScaledVector(v,depths[k]*Math.sin(q)));
   if(k){const a=(k-1)*sides+i,b=(k-1)*sides+(i+1)%sides;ids.push(a,a+sides,b,b,a+sides,b+sides)}
  }
 }
 const end=(rows-1)*sides;
 for(let i=1;i<sides-1;i++)ids.push(0,i,i+1,end,end+i+1,end+i);
 seatPads(T,xyz,ids,shaft);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ids);g.computeVertexNormals();
 const mesh=new T.Mesh(g,skin);mesh.name=name;group.add(mesh);
}
export function buildHand(T,parent,skin,side=1,grip=true){
 const group=new T.Group(),label=side===1?'right':'left';
 group.name=grip?label+'-hand':side===1?'released-palm':'left-released-palm';parent.add(group);
 const land=handLandmarks(side,grip);
 const V=p=>new T.Vector3(...p);
 const sections=grip?[
  [-68,-19,35,17,16],[-59,-19,35,30,24],[-47,-13,36,38,25],[-31,-5,39,44,23],
  [-14,-2,43,48,21],[2,-1,43,47,18],[12,-1,40,44,16],[21,0,34,39,11],[25,1,31,29,6]
 ]:[
  [0,-12,0,24,21],[0,0,0,31,26],[0,18,1,35,23],[0,37,4,40,21],[0,62,3,42,17],
  [0,78,4,41,16],[2,89,4,37,12],[6,94,4,27,7]
 ];
 const centres=sections.map(([x,y,z])=>{
  const p=V([x,y,z]).multiplyScalar(.001);
  if(grip)p.applyAxisAngle(V([0,1,0]),.4);
  p.x*=side;return p
 });
 const widths=sections.map(r=>r[3]*.001),depths=sections.map(r=>r[4]*.001);
 handShell(T,group,skin,label+'-palm',centres,widths,depths,V(grip?[0,1,0]:[1,0,0]),grip);
 const build=(coords,r,name,thumb=false)=>{
  const points=coords.map(V);
  const curve=new T.CatmullRomCurve3(points,false,'centripetal');
  const spine=[],w=[],d=[];
  for(let i=0;i<=4*(points.length-1);i++){
   const t=i/(4*(points.length-1));
   // Broader proximal joints and separate fingertip pulp, with a narrower
   // dorsal nail bed. The thumb carries a fuller thenar mass at its base.
   const joint=i%4===0?.069:i%4===3?-.027:0;
   const radius=r*(1.075-(grip?.24:.31)*t+joint+(thumb?.42*(1-t)**3:0));
   spine.push(curve.getPoint(t));
   w.push(radius*(t>.84?.96:1));d.push(radius*(t>.84?1.07:.97));
  }
  const dir=curve.getTangent(1);
  for(const [len,scale] of [[.32,.74],[.62,.48],[.81,.14]]){
   spine.push(points.at(-1).clone().addScaledVector(dir,r*len));w.push(r*scale);d.push(r*scale*.95);
  }
  handShell(T,group,skin,name,spine,w,d,V(grip?[0,1,0]:thumb?[0,0,1]:[1,0,0]),grip);
 };
 land.digits.forEach((coords,i)=>build(coords,(grip?[.0116,.0119,.0112,.0102]:[.0104,.0107,.0101,.0091])[i],label+'-digit-'+i));
 build(land.thumb,.0126,label+'-thumb',true);
 group.userData.landmarks=land;return group;
}
// Keep the grip frame rigid for hit tests and orient the hand about its
// shaft independently. The forearm ends at the heel, not inside the shaft.
export function fitGrip(T,hand,frame,j,bevel=null){
 const land=hand.userData.landmarks,heel=new T.Vector3(...land.wrist);
 const local=new T.Vector3(...j.elbow).sub(hand.position).applyQuaternion(frame.clone().invert());
 const a=bevel??Math.atan2(local.x,local.z)-Math.atan2(heel.x,heel.z);
 for(const shell of hand.children)shell.rotation.y=a; // one baked mesh in athlete
 hand.userData.roll=a;
 heel.applyAxisAngle(new T.Vector3(0,1,0),a).applyQuaternion(frame).add(hand.position);

 // Re-solve the arm to the physical palm heel, holding the shaft and ball
 // contact stationary. The scapula may glide slightly to preserve lengths
 // at full extension; the original elbow is the bend guide, not a hinge flip.
 const shoulder=new T.Vector3(...j.shoulder),oldElbow=new T.Vector3(...j.elbow);
 const d=heel.clone().sub(shoulder),distance=d.length(),axis=d.divideScalar(Math.max(distance,1e-8));
 const upper=.353,fore=.322;
 // A dive straightens the wrist in line with the forearm. Allow the socket
 // to glide back a few millimetres as the last flexion leaves the elbow.
 const reach=new T.Vector3(...j.wrist).distanceTo(shoulder);
 const ratio=Math.min(1,Math.max(0,(reach-.726)/.0053)),straight=ratio*ratio*(3-2*ratio);
 const reachLimit=upper+fore-(bevel==null?.00026:.002);
 const glide=bevel==null?straight*Math.min(.017,Math.max(0,reachLimit-distance)):0;
 const length=Math.max(.043,Math.min(distance+glide,reachLimit));
 shoulder.addScaledVector(axis,Math.min(.048,distance-length));
 const bend=oldElbow.sub(shoulder);
 bend.addScaledVector(axis,-bend.dot(axis));
 if(bend.lengthSq()<1e-7)bend.set(1,0,-.35).addScaledVector(axis,-axis.x+.35*axis.z);
 bend.normalize();
 const l=(upper**2-fore**2+length**2)/(2*length),h=Math.sqrt(Math.max(0,upper**2-l*l));
 const elbow=shoulder.clone().addScaledVector(axis,l).addScaledVector(bend,h);
 return {...visibleArm({shoulder:shoulder.toArray(),elbow:elbow.toArray(),wrist:j.wrist},heel.toArray()),heel:heel.toArray()};
}
// The authored lower-arm chain is 379 mm to the shaft pivot. The visible
// lower arm ends 57 mm earlier, at the carpal joint, in every pose.
export function visibleArm(j,toward=j.wrist){
 const direction=normal(toward.map((v,i)=>v-j.elbow[i]));
 return {...j,wrist:direction.map((v,i)=>j.elbow[i]+v*.322)};
}
const normal=p=>{const l=Math.hypot(...p)||1;return p.map(v=>v/l)};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function tossBasis(j){
 const d=normal(j.wrist.map((v,i)=>v-j.elbow[i]));
 // As the lifting arm becomes vertical the fingers still point forward,
 // avoiding a 180-degree flip when the wrist is directly over the elbow.
 const y=normal([d[0]*.65,d[1]*.55,d[2]-.40]);
 const x=normal(cross(y,[0,1,0]));
 return [x,y,cross(x,y)];
}
export function tossBallOffset(j,radius=BALL_RADIUS){
 const [,y,z]=tossBasis(j);
 const wrist=visibleArm(j).wrist;
 return y.map((v,i)=>wrist[i]-j.wrist[i]+TOSS_CENTER_Y*v+(radius+TOSS_PALM_Z)*z[i]);
}
// Routine-specific palm orientation uses the same visible carpal as the rendered hand.
function routineBasis(forearm,palm){
 const z=normal(palm),d=normal(forearm);
 const project=(v)=>v.map((x,i)=>x-z[i]*v.reduce((a,n,j)=>a+n*z[j],0));
 let yy=project(d);if(Math.hypot(...yy)<.05)yy=project([0,0,-1]);
 if(Math.hypot(...yy)<.05)yy=project([0,1,0]);
 const y=normal(yy);return [cross(y,z),y,z];
}
export function routinePalmPoint(forearm,palm,radius=BALL_RADIUS){
 const [,y,z]=routineBasis(forearm,palm),d=normal(forearm);
 return y.map((v,i)=>-.057*d[i]+TOSS_CENTER_Y*v+(radius+TOSS_PALM_Z)*z[i]);
}
export function freeHandRotation(T,j,side,palmUp=false,routinePalm=null){
 if(routinePalm){
  const [x,y,z]=routineBasis(j.wrist.map((v,i)=>v-j.elbow[i]),routinePalm);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(...[x,y,z].map(v=>new T.Vector3(...v))));
 }
 const y=new T.Vector3().fromArray(j.wrist).sub(new T.Vector3().fromArray(j.elbow)).normalize();
 const basis=palmUp?tossBasis(j):null;
 if(basis)y.fromArray(basis[1]);
 const z=basis?new T.Vector3(...basis[2]):new T.Vector3(-side,.22,.08);
 z.addScaledVector(y,-z.dot(y));
 if(z.lengthSq()<.0001){z.set(0,0,1).addScaledVector(y,-y.z);if(z.lengthSq()<.0001)z.set(1,0,0)}
 z.normalize();
 const x=new T.Vector3().crossVectors(y,z).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
