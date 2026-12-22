import * as T from '../vendor/three.module.js';
import {beveledBox} from './model-detail.mjs?v=11';
import {quickVenue} from './major-venues.mjs?v=52';

const {sin,cos,PI}=Math,V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
const rail=0x9caeb9,pearl=0xf0ebe1,ink=0x132039,glass=0x284151;
const nightPark=v=>v.short==='NEW YORK'||v.style==='neon';

function board(v){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas'),w=canvas.width=1536,h=canvas.height=128;
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,w,0);
 [v.wall,v.screen,v.wall,v.screen,v.wall].forEach((col,i)=>g.addColorStop(i/4,col));
 c.fillStyle=g;c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
 for(let x=0;x<w;x+=6){c.fillStyle='#ffffff0d';c.fillRect(x,0,2,h)}
 for(let y=0;y<h;y+=5){c.fillStyle='#00000010';c.fillRect(0,y,w,1)}
 c.fillStyle=v.trim;c.font='600 41px sans-serif';for(const x of [238,1298])c.fillText(v.banner,x,64,372);
 c.fillStyle='white';c.font='800 56px sans-serif';c.fillText(v.short,768,64,420);
 for(const x of [485,1051]){
  c.strokeStyle=v.trim;c.lineWidth=3;c.beginPath();c.arc(x,64,23,0,2*PI);c.stroke();
  c.beginPath();c.ellipse(x,64,39,10,-.64,0,2*PI);c.stroke();
 }
 c.fillStyle=v.trim;c.fillRect(0,0,w,2);c.fillRect(0,h-2,w,2);
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

// Geometry is built in metres, grouped by material instead of by seat or fixture.
function assembly(root){
 const groups=new Map(),dummy=new T.Object3D();
 function add(type,point,w,h,d,color,yaw=0){
  if(!groups.has(type))groups.set(type,[]);
  dummy.position.fromArray(point);dummy.scale.set(w,h,d);
  if(typeof yaw==='number')dummy.rotation.set(0,yaw,0);else dummy.quaternion.copy(yaw);
  dummy.updateMatrix();groups.get(type).push([dummy.matrix.clone(),color]);
 }
 function tube(a,b,r,c){
  const start=V(...a),end=V(...b),delta=end.clone().sub(start);
  add('trim',start.lerp(end,.5).toArray(),r,delta.length(),r,c,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
 }
 function finish(map){
  const tint=new T.Color();
  for(const [type,list] of groups){
   const geo=type==='trim'?new T.CylinderGeometry(1,1,1,6,1,true):
    type==='ad'?new T.PlaneGeometry():type==='leaves'?new T.IcosahedronGeometry(1):type==='cushion'?beveledBox(T,.16,3):new T.BoxGeometry();
   const mat=type==='ad'?new T.MeshBasicMaterial({map}):
    type==='glow'?new T.MeshBasicMaterial():
    type==='trim'||type==='cushion'?new T.MeshStandardMaterial({metalness:type==='trim'?.46:.09,roughness:type==='trim'?.36:.68}):new T.MeshLambertMaterial();
   const group=new T.InstancedMesh(geo,mat,list.length);
   group.name='arena-'+type;
   list.forEach(([matrix,col],i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,tint.set(col))});
   group.computeBoundingSphere();root.add(group);
  }
 }
 return {add,tube,finish}
}

function bowl(root,v,rnd,small,hideEnd){
 const {add,tube,finish}=assembly(root),fans=[],night=nightPark(v),garden=v.style==='garden',park=!!v.style;
 const rows=park?(garden?5:7):small?8:10;
 const plinth=v.short==='PARIS'?0xaf9274:v.short==='LONDON'?0x304e43:v.stands;
 const seat=new T.Color(v.stands).lerp(new T.Color(v.screen),.32).multiplyScalar(1.45).getHex();
 // Three tangent sections per corner, with diverging depth runs to keep the seating continuous.
 function section(x,z,a,span,splay=0){
  const cs=cos(a),sn=sin(a),at=(u,y,d)=>[x+u*cs-d*sn,y,z-u*sn-d*cs];
  const bar=(u,y,d,w,h,b,c,type='shell')=>add(type,at(u,y,d),w,h,b,c,a);
  const end=span<20&&splay===0,aisle=!splay;
  bar(0,.70,0,span+.04,1.4,.24,v.wall);
  bar(0,1.39,-.01,span+.06,.085,.3,v.trim,'glow');
  bar(0,.11,-.08,span+.04,.22,.2,ink);
  if(!splay){
   const count=end?1:2;
   for(let i=0;i<count;i++)bar((i+.5-count/2)*span/count,.76,-.125,span/count-.3,1.04,1,0xffffff,'ad');
  }else{
   for(let k=-1;k<=1;k++)bar(k*.43,.73,-.138,.10,k===0?.51:.28,.04,v.trim,'glow');
  }
  for(let i=0;i<rows;i++){
   const d=.76+i*.91,y=1.19+i*.54,width=span+(d+.44)*splay*2;
   bar(0,y/2,d,width,y,.913,i%2?plinth:v.stands);
   bar(0,y-.032,d-.461,width,.056,.047,i===4?v.trim:rail,i===4?'glow':'shell');
   const n=Math.max(2,Math.floor((width-.3)/.72)),pitch=(width-.22)/n;
   for(let j=0;j<n;j++){
    const u=(j+.5-n/2)*pitch;
    if(aisle&&Math.abs(u-Math.round(u/8)*8)<.55)continue;
    if(!small||i<2){
     bar(u,y+.27,d+.14,.55,.37,.096,j%6?seat:plinth);
     if(i<3)bar(u,y+.16,d-.056,.54,.086,.4,seat);
    }
    if(rnd()<(park?.22:.087))continue;
    const p=at(u+.028*rnd(),y+.05,d-.042);
    fans.push([...p,a,Math.floor(rnd()*4),rnd()*6.1,(night?.48:.64)+rnd()*.28,rnd()*.15+.89]);
   }
   if(aisle)for(let u=8*Math.ceil(-width/16);u<width/2;u+=8){
    bar(u,y+.13,d+.21,1.08,.26,.46,rail);
    if(i%3===0)bar(u,y+.12,d-.027,.22,.038,.016,pearl,'glow');
   }
  }
  if(aisle)for(let i=8*Math.ceil(-span/16);i<span/2;i+=8){
   const u=i+.48;
   tube(at(u,1.99,.38),at(u,1.99+(rows-1)*.54,.38+(rows-1)*.91),.032,rail);
   for(let k=0;k<rows;k+=3)tube(at(u,1.19+k*.54,.38+k*.91),at(u,1.99+k*.54,.38+k*.91),.027,rail);
  }
  const back=.49+rows*.91,top=1+rows*.54,w=span+(back+.45)*splay*2;
  bar(0,top/2,back,w,top,.28,v.wall);
  bar(0,top+.65,back,w,1.38,.24,glass);
  bar(0,top+1.43,back,w,.17,.74,plinth);
  bar(0,top+.04,back-.13,w,.074,.2,v.trim,'glow');
  for(let j=0,n=Math.ceil(w/2.3);j<=n;j++)bar((j/n-.5)*w,top+.73,back-.13,.09,1.46,.11,rail);
  if(!splay&&!garden){
   const lightCount=end?3:6;
   for(let i=0;i<lightCount;i++){
    const u=(i+.5-lightCount/2)*span/lightCount;
    bar(u,top+1.8,back-.25,2.55,.68,.42,ink);
    for(let j=-3;j<=3;j++)bar(u+j*.33,top+1.8,back-.48,.276,.46,.036,night?0xfff8dc:0xe0eded,'glow');
   }
  }
 }
 for(const sign of [-1,1]){
  if(!hideEnd||sign<0)section(0,sign*18.6,sign===1?PI:0,14.5);
  section(sign*10.6,0,-sign*PI/2,30.5);
  for(const z of hideEnd?[-1]:[-1,1])for(let k=0;k<3;k++){
   const a=(k+.5)*PI/6,dx=sign*sin(a),dz=z*cos(a);
   section(7.25*sign+3.35*dx,15.25*z+3.35*dz,Math.atan2(-dx,-dz),6.7*Math.tan(PI/12),Math.tan(PI/12));
  }
 }
 finish(board(v));return {fans,rows}
}
function fanField(scene,list,image){
 const texture=new T.Texture(image);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;texture.needsUpdate=true;
 const geo=new T.PlaneGeometry(1,1), mat=new T.MeshBasicMaterial({map:texture,alphaTest:.32,side:T.DoubleSide});
 const style=new Float32Array(list.length*2),clock={value:0},boost={value:0};
 const cols=4,rows=2;
 mat.onBeforeCompile=s=>{
  s.uniforms.stadiumClock=clock;s.uniforms.stadiumBoost=boost;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 fanStyle; varying vec2 vFan; uniform float stadiumClock; uniform float stadiumBoost;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvFan=fanStyle; float kick=step(5.45-stadiumBoost*1.45,mod(stadiumClock*.71+fanStyle.y,6.1)); transformed.y+=kick*.043*(sin(stadiumClock*6.0+fanStyle.y*5.0)+1.0); transformed.x+=kick*.018*sin(stadiumClock*4.2+fanStyle.y*2.0);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vFan; uniform float stadiumClock; uniform float stadiumBoost;')
   .replace('#include <map_fragment>',`
   float motionOffset=mod(stadiumClock*.71+vFan.y,6.1);
   float pose=step(5.45-stadiumBoost*1.45,motionOffset);
   vec2 cell=vec2(vFan.x,1.0-pose);
   vec2 atlasUV=(cell+vMapUv*vec2(.972,.972)+vec2(.014))/vec2(${cols}.0,${rows}.0);
   vec4 sampledDiffuseColor=texture2D(map,atlasUV);
   diffuseColor *= sampledDiffuseColor;`);
 };
 const fans=new T.InstancedMesh(geo,mat,list.length),dummy=new T.Object3D(),color=new T.Color();
 fans.name='illustrated-animated-fans';
 list.forEach(([x,y,z,angle,id,shift,light,size],i)=>{
  dummy.position.set(x,y+.55*size,z);dummy.rotation.y=angle;dummy.scale.set(.837*size,1.12*size,1);dummy.updateMatrix();fans.setMatrixAt(i,dummy.matrix);
  style.set([id,shift],i*2);
  fans.setColorAt(i,color.setRGB(light*.83,light*.89,light));
 });
 geo.setAttribute('fanStyle',new T.InstancedBufferAttribute(style,2));
 fans.computeBoundingSphere();scene.add(fans);
 return (t,b)=>{clock.value=t;boost.value=b}
}

function skyline(root,v,rnd,small,rows,hideEnd){
 const {add,tube,finish}=assembly(root),back=.49+rows*.91,top=1+rows*.54,sx=10.6+back,sz=18.6+back;
 const box=(x,y,z,w,h,d,c,kind='shell',angle=0)=>add(kind,[x,y,z],w,h,d,c,angle);
 const aus=v.short==='MELBOURNE',paris=v.short==='PARIS',london=v.short==='LONDON',city=v.short==='NEW YORK';
 const garden=v.style==='garden',neon=v.style==='neon',terrace=v.style==='terrace',night=nightPark(v);
 function tree(x,z,h){
  tube([x,0,z],[x,h,z],.22,0x815643);
  const leaf=paris||terrace?[0x647847,0x74673c,0x9ea055]:[0x294c3e,0x3a684a,0x5c864a];
  for(let j=0;j<(small?3:7);j++){
   const a=j*PI*.77,d=j?1.2:0,r=1.45+rnd();
   add('leaves',[x+d*sin(a),h+(j?rnd()*1.8:2),z+d*cos(a)],r,r*1.33,r,leaf[j%3],a);
  }
 }
 for(const sign of [-1,1]){
  if(city||neon){
   if(!hideEnd||sign<0)for(let j=-6;j<=6;j++){
    const x=j*5.2,z=sign*(34+rnd()*6),y=8+rnd()*(city?19:9),w=3+rnd()*1.8;
    box(x,y/2,z,w,y,4.1,j%2?0x16213d:0x2e3762);
    box(x,y+.5,z,w*.74,1,3.8,ink);
    if(j%4===0){tube([x,y+1,z],[x,y+5,z],.074,rail);box(x,y+5,z,.22,.20,.2,0xff775d,'glow')}
    for(let k=9;k<y;k+=small?2:1.3){
     const count=small?1:3;
     for(let i=0;i<count;i++)if(rnd()>.47)box(x+(i+.5-count/2)*w/count,k,z-sign*2.07,.78*w/count,.19,.041,rnd()<.3?0xfee0a2:0x8cb4d2,'glow');
    }
   }
   if(neon){
    for(let x=-10;x<=10;x+=4){
     const y=top+1.53;
     tube([x-2,y,sign*sz],[x,y+2,sign*sz],.1,rail);tube([x,y+2,sign*sz],[x+2,y,sign*sz],.1,rail);
     box(x,y+.28,sign*(sz-.11),3.93,.1,.085,0xa689fc,'glow');
    }
   }
  }else if(!aus){
   if(!hideEnd||sign<0)for(let j=-4;j<=4;j++)tree(j*5.7,sign*(sz+4+rnd()*5),6+rnd()*4);
   for(let j=-3;j<=3;j++)tree(sign*(sx+4+rnd()*4),j*6.2,5+rnd()*5);
  }
  // A folded tensile roof at the southern hard court, a ribbed roof over the London boxes.
  if(aus||london){
   for(let j=-5;j<=5;j++){
    const z=j*4;
    const A=[sign*sx,top+1.4,z],B=[sign*(sx-3.74),top+(aus?5:3.7),z],C=[sign*(sx-5),top+2.6,z];
    tube(A,B,.101,pearl);tube(B,C,.09,rail);tube(A,C,.085,rail);
    if(j<5){
     const slope=(a,b,col)=>{
      const p=V(...a),q=V(...b),dir=q.clone().sub(p);
      const quat=new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.atan2(dir.y,dir.x));
      add('shell',p.lerp(q,.5).add(V(0,.07,2)).toArray(),dir.length(),.09,3.94,col,quat);
     };
     if(aus){slope(A,B,j%2?0xdae8e7:0xb3d8e1);slope(B,C,0x97bfd5)}
     else{
      slope(A,C,pearl);box(sign*(sx-5),top+2.44,z+2,.18,.41,4,0x194d3e);
      for(let u=0;u<4;u++)add('leaves',[sign*(sx-.29),top+1.24,z+u],.51,.84+.13*(u%2),.84,u%2?0x4c6944:0x50703c);
     }
    }
   }
   if(london&&(!hideEnd||sign<0))for(let j=-3;j<=3;j++){
    const x=j*3.1;box(x,top+1.76,sign*sz,.21,1.22,.22,pearl);
    box(x,top+2.3,sign*sz,3.1,.15,1.41,pearl);
   }
  }else if(paris||terrace){
   const stone=paris?0xdfbc92:0xba704f;
   if(!hideEnd||sign<0)for(let j=-4;j<=4;j++){
    const x=j*3.5;
    box(x,top+1.27,sign*sz,.43,2.57,.63,stone);box(x,top+2.71,sign*sz,3.50,.28,2.18,stone);
    box(x,top+2.93,sign*sz,3.5,.21,2.36,0xad583b);
    if(paris&&j!==4){
     let prev=[x,top+1.56,sign*sz];
     for(let k=1;k<=8;k++){const p=[x+1.75*(1-cos(k*PI/8)),top+1.56+.96*sin(k*PI/8),sign*sz];tube(prev,p,.128,stone);prev=p}
    }
   }
   for(let j=-4;j<=4;j++){
    const z=j*4.08;
    box(sign*sx,top+1.73,z,.23,2.64,.23,stone);
    const quat=new T.Quaternion().setFromAxisAngle(V(0,0,1),sign*.17);
    add('shell',[sign*(sx-1.45),top+2.8,z],3.77,.17,3.98,j%2?0xe7cdb3:0xd9845d,quat)
   }
  }else if(garden){
   for(let j=-3;j<=3;j++){
    box(j*3.4,top+1.45,sign*sz,.18,1.4,.18,pearl);
    box(j*3.4,top+2.28,sign*sz,3.41,.13,1.81,0x26634a)
   }
  }
  if(!garden)for(const end of [-1,1]){
   const x=sign*(sx-.73),z=end*(sz-1.68),h=top+(night?7.5:5.1),c=city?0x314263:rail;
   tube([x,0,z],[x,h,z],.24,c);
   for(const k of [-1,1])tube([x,h-3,z],[x+2*k,h,z],.095,c);
   box(x,h,z,4.0,1.32,.52,ink);
   for(let j=-3;j<=3;j++)for(const k of [-1,1])box(x+.54*j,h+.31*k,z-end*.28,.45,.48,.084,night?0xfff9dc:0xe6ebed,'glow');
  }
 }
 finish()
}

function courtsideFixtures(root,v,small){
 const {add,tube,finish}=assembly(root);
 const box=(x,y,z,w,h,d,col,kind='shell')=>add(kind,[x,y,z],w,h,d,col);
 const padded=(...a)=>box(...a,'cushion');
 for(const sign of [-1,1])for(const end of [-1,1]){
  const x=sign*8.43,z=end*4.20;
  box(x,.011,z,1.25,.02,3.57,ink);
  for(const k of [-1,1]){
   tube([x-sign*.36,.025,z+1.33*k],[x-sign*.30,.52,z+1.33*k],.046,rail);
   tube([x+sign*.32,.025,z+1.33*k],[x+sign*.43,1.02,z+1.33*k],.048,rail);
   tube([x-sign*.43,.53,z+1.33*k],[x+sign*.36,.53,z+1.33*k],.043,pearl);
  }
  padded(x,.512,z,.91,.14,3.12,v.stands);padded(x+sign*.42,.86,z,.12,.73,3.15,v.screen);
  box(x+sign*.42,1.221,z,.13,.044,3.14,v.trim);
  for(let i=-1;i<=1;i++)padded(x-.036*sign,.62,z+i,.83,.10,.96,i===0?pearl:v.stands);
  const b=z+end*2.37;
  padded(x,.32,b,.74,.64,.78,v.screen);padded(x,.684,b,.79,.093,.81,pearl);
  box(x,.46,b+.395,.38,.052,.025,v.trim);
  box(x-sign*.38,.46,b,.025,.052,.38,v.trim);
  if(!small){
   for(let i=-1;i<=1;i++){
    const q=x+i*.17;
    tube([q,.737,b],[q,.95,b],.052,i?0x95c7df:pearl);
    tube([q,.95,b],[q,1.00,b],.032,v.trim);
   }
   const tx=x-.27*sign;
   padded(tx,.690,z,.45,.052,.69,pearl);box(tx,.72,z,.43,.009,.064,v.stands);
  }
 }
 // A-frame umpire chair with double-sided ladder, handrails and raised desk.
 const x=-7.52;
 for(const s of [-1,1]){
  for(const e of [-1,1])tube([x+.51*s,0,.62*e],[x+.385*s,2.19,.371*e],.046,rail);
  tube([x+.385*s,2.19,-.38],[x+.385*s,2.19,.38],.06,pearl);
  tube([x-.39,.18,.57*s],[x+.39,1.89,.40*s],.027,rail);
  tube([x-.35,2.24,.40*s],[x-.35,2.67,.40*s],.031,rail);
  tube([x-.35,2.67,.40*s],[x+.40,2.67,.40*s],.032,rail);
 }
 for(let i=1;i<8;i++)box(x,.267*i,.62-.031*i,1.04-.027*i,.057,.104,pearl);
 box(x,2.16,0,1.04,.13,1.05,v.screen);
 padded(x-.18,2.335,0,.62,.21,.72,v.stands);padded(x-.46,2.68,0,.13,.82,.80,v.screen);
 padded(x+.42,2.63,0,.29,.096,.92,pearl);box(x+.41,2.694,0,.185,.031,.33,ink);
 tube([x+.50,2.68,.27],[x+.43,2.96,.19],.016,ink);
 tube([x+.43,2.96,.19],[x+.32,2.96,.17],.035,ink);
 // Sheltered broadcast camera at the opposite end of the net.
 for(const dz of [-.55,.55])tube([7.55,.02,dz],[7.93,1.32,0],.052,rail);
 tube([8.48,.02,0],[7.93,1.32,0],.056,rail);
 padded(7.98,1.52,0,.68,.45,.46,ink);tube([7.64,1.54,0],[7.31,1.54,0],.17,glass);
 tube([7.38,1.54,0],[7.30,1.54,0],.184,rail);
 box(7.96,1.82,0,.24,.17,.18,v.screen);box(7.94,1.92,0,.064,.035,.062,0xde4636,'glow');
 finish()
}

export function createPavilion(scene,courtside=false,hideEnd=false){
 const group=new T.Group();group.name='major-venue-architecture';scene.add(group);
 let current=null,image=null,crowd=[],motion=null,small=false;
 function clear(){
  group.traverse(o=>{if(o.isMesh){o.material.map?.dispose();o.material.dispose();o.geometry.dispose();if(o.isInstancedMesh)o.dispose()}});
  group.clear();motion=null
 }
 function build(){
  if(!current)return;
  clear();
  let seed=401;const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const {fans,rows}=bowl(group,current,random,small,hideEnd);crowd=fans;
  if(image)motion=fanField(group,crowd,image);
  skyline(group,current,random,small,rows,hideEnd);
  if(courtside)courtsideFixtures(group,current,small)
 }
 return {
  setTheme(key,v){const next=v||quickVenue(key);if(current!==next){current=next;build()}},
  setQuality(q,w,h){const low=q==='low'||q!=='ultra'&&Math.min(w,h)<560;if(small!==low){small=low;build()}},
  crowd(im){if(!image&&im){image=im;if(crowd.length)motion=fanField(group,crowd,image)}},
  update(t,pulse){motion?.(t,pulse)},
  dispose(){clear();group.removeFromParent()}
 }
}
