// Metres, centre net at zero. These are exclusively visual meshes and textures.
import * as T from '../vendor/three.module.js';
import {NET_POST_X} from './around-post.mjs?v=62';
export const COURT_PALETTES={
 hard:['#24274f','#564ba2','#7965ca','#42358b'],
 clay:['#a34935','#c36742','#df8052','#ab5038'],
 grass:['#21523d','#287653','#4b9c5a','#1d6449']
};
export const POST=NET_POST_X;
export const cordHeight=x=>.914+.156*(x/POST)**2;
const randomFrom=seed=>()=>((seed=seed*16807%2147483647)/2147483647);
function canvas(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el;
}
function patch(c,x,z,w,h,ink){
 c.save();c.translate(x,z);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function wear(c,key,r){
 const clay=key==='clay',grass=key==='grass';
 if(grass){
  // Adjacent swaths face opposite directions. Continue through the back apron.
  const pitch=23.77/16;
  for(let i=-14;i<14;i++){
   const z=i*pitch;
   c.fillStyle=i%2?'#c9ec7d1e':'#0628131c';c.fillRect(-12,z,24,pitch);
   c.fillStyle=i%2?'#bdca8720':'#0c47231c';c.fillRect(-12,z,24,.052);
  }
  // Wearing patches along both baselines, without obscuring the painted lines.
  for(const s of [-1,1]){
   patch(c,0,s*11.88,5.8,1.56,'#bc90553a');
   for(let i=0;i<56;i++)patch(c,(r()-.5)*8.2,s*(11.87+r()*1.6-.8),.12+r()*.61,.065+r()*.19,i%4?'#dbc2804f':'#86603b66');
  }
  for(let i=0;i<11500;i++){
   c.fillStyle=i%2?'#2359342b':'#deff8627';c.fillRect(r()*20-10,r()*36-18,.016,.022+r()*.069)
  }
 }else if(clay){
  // A brushed bed with overlapping arcs left by the drag mat.
  c.lineWidth=.021;
  for(let j=-12;j<12;j++){
   const z=j*1.68;
   for(let i=0;i<19;i++){
    const h=z+i*.068,d=.08+.07*Math.sin(j*3);
    c.strokeStyle=i%2?'#fce5b016':'#863b2e19';
    c.beginPath();c.moveTo(-10,h);c.bezierCurveTo(-4,h-d,2,h+d*1.6,10,h);c.stroke();
   }
  }
  for(let i=0;i<118;i++)patch(c,r()*18-9,r()*32-16,.4+r()*.9,.25+r()*.6,i%2?'#ffb96719':'#86341e11');
 }else{
  // Acrylic repair seams are confined to the apron.
  for(let s of [-1,1]){
   c.fillStyle='#11163429';c.fillRect(s*7.5,-18.6,.021,37.2);
   c.fillStyle='#eff5ff10';c.fillRect(s*7.5+.021,-18.6,.018,37.2);
   for(let i=-18;i<19;i+=3)c.fillRect(s*7.5,i,3.2*s,.026);
  }
  patch(c,0,0,9,14,'#afd9ff16');
 }
 for(const s of [-1,1]){
  for(let i=0;i<(clay?155:56);i++){
   const x=(r()-.5)*9.2,z=s*(i%5?10.9+r()*2.5:2.9+r()*7.8);
   const distance=.075+r()*(clay?.93:.35);
   c.save();c.translate(x,z);c.rotate((r()-.5)*1.42);
   c.lineWidth=.013+r()*.021;
   for(let j=0;j<(clay?4:2);j++){
    c.strokeStyle=clay?(j===0?'#ffcb874d':'#6b2d1a28'):grass?'#d1b76533':'#e7edff28';
    c.beginPath();c.moveTo(0,j*.024);c.quadraticCurveTo(distance*.54,.056+j*.022,distance,.025+j*.024);c.stroke();
   }
   c.restore();
  }
  for(let z of [-4,4])patch(c,s*8.67,z,1.45,2.84,'#10153177');
  patch(c,s*POST,0,.33,.21,'#10112a92');
  patch(c,0,s*18.88,19,2.9,'#10152c73');
  patch(c,s*10.8,0,2.42,26,'#10152c61');
 }
 // Net casts opposite the key light at (-8,13,7), including a darker top band.
 c.beginPath();c.moveTo(-POST,0);c.lineTo(POST,0);
 for(let i=0;i<=48;i++){
  const x=POST*(1-i/24),d=cordHeight(x)/13;
  c.lineTo(x+8*d,-7*d)
 }
 c.closePath();c.fillStyle='#09112619';c.fill();
 c.beginPath();
 for(let i=0;i<=48;i++){
  const x=POST*(1-i/24),d=cordHeight(x)/13;
  c.lineTo(x+8*d,-7*d)
 }
 c.lineWidth=.041;c.strokeStyle='#131d3b49';c.stroke();
}
export function courtAtlas(key,tile,place,mobile=false){
 const el=canvas(mobile?768:1024,mobile?1280:2048),c=el.getContext('2d');
 const [base,mid,light,dark]=place?.palette||COURT_PALETTES[key];
 const rng=randomFrom(key==='grass'?541:key==='clay'?97:376);
 c.scale(el.width/24,el.height/40);c.translate(12,20);
 c.fillStyle=base;c.fillRect(-12,-20,24,40);
 const tint=c.createRadialGradient(-1,2,1,0,1,16);
 tint.addColorStop(0,light);tint.addColorStop(.6,mid);tint.addColorStop(1,dark);
 c.fillStyle=tint;c.fillRect(-5.485,-11.885,10.97,23.77);
 c.fillStyle='#b3ccff0e';c.fillRect(-4.115,-6.4,8.23,12.8);
 if(tile){
  c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=key==='hard'?.51:.68;
  // Mirror alternate tiles across their common edge.
  for(let col=0;col<8;col++)for(let row=0;row<13;row++){
   c.save();c.translate(-12+(col+(col%2))*3,-20+(row+(row%2))*40/13);
   c.scale(col%2?-1:1,row%2?-1:1);c.drawImage(tile,0,0,3.025,40/13+.022);c.restore();
  }
  c.restore();
 }
 wear(c,key,rng);
 for(let i=0;i<(mobile?7000:16384);i++){
  c.fillStyle=i%2?'#ffffff24':'#160e1f1c';c.fillRect(24*rng()-12,40*rng()-20,.028,.028)
 }
 if(place?.short){
  c.textAlign='center';c.fillStyle='#f1f8f842';c.font='bold 0.6px sans-serif';c.fillText(place.short,0,-15.17,6);
 }
 return el;
}
// Analytic antialiased line paint avoids lost service marks as the court texture
// switches mip levels. The alpha width is bounded at grazing viewing angles.
export function markCourt(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec2 m=abs((vMapUv-0.5)*vec2(24.,40.));
  vec2 aa=vec2(.045);
  #if defined(GL_OES_standard_derivatives) || __VERSION__ >= 300
    aa=clamp(.59*fwidth(m),vec2(.002),vec2(.14));
  #endif
  vec2 edge=max(vec2(.028,.03),aa*.96);
  float side=min(abs(m.x-4.115),abs(m.x-5.485));
  float sx=max(side-edge.x,m.y-11.885-edge.y);
  float cz=max(m.x-edge.x,min(m.y-6.4,abs(m.y-11.815)-.070));
  float bz=max(abs(m.y-11.885)-max(edge.y,.048),m.x-5.485-edge.x);
  float service=max(abs(m.y-6.4)-edge.y,m.x-4.115-edge.x);
  float lineX=1.-smoothstep(-aa.x,aa.x,min(sx,cz));
  float lineZ=1.-smoothstep(-aa.y,aa.y,min(bz,service));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.963,.934),max(lineX,lineZ));
 `);
}
export function createCourt(scene){
 const mat=new T.MeshStandardMaterial({roughness:.89,metalness:0});
 mat.onBeforeCompile=markCourt;
 const ground=new T.Mesh(new T.PlaneGeometry(24,40),mat);
 ground.rotation.x=-Math.PI/2;ground.name='tournament-court';scene.add(ground);
 return {surface(key,tile,place){
  const small=(globalThis.innerWidth||1024)<560;
  const map=new T.CanvasTexture(courtAtlas(key,tile,place,small));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  mat.map?.dispose();mat.map=map;
  mat.bumpMap?.dispose();mat.bumpMap=null;
  if(tile&&!small){
   const relief=new T.Texture(tile);
   relief.wrapS=relief.wrapT=T.MirroredRepeatWrapping;relief.repeat.set(9,15);
   relief.needsUpdate=true;mat.bumpMap=relief;
   mat.bumpScale=key==='clay'?.005:key==='grass'?.007:.002;
  }
  mat.roughness=key==='clay'?.97:key==='grass'?.91:.78;
  mat.needsUpdate=true;
 }};
}

// Flexible upper band, a knotted net panel and post mechanisms. Two opaque
// geometry batches allow independent gloss for powder-coated metal and tape.
function assembly(group,name,roughness,metalness){
 const p=[],n=[],colors=[],ids=[],point=new T.Vector3(),rot=new T.Quaternion();
 function add(geo,ink,x,y,z,direction){
  const a=geo.attributes.position,b=geo.attributes.normal,base=p.length/3,col=new T.Color(ink);
  if(direction)rot.setFromUnitVectors(new T.Vector3(0,1,0),direction);else rot.identity();
  for(let i=0;i<a.count;i++){
   point.fromBufferAttribute(a,i).applyQuaternion(rot);p.push(x+point.x,y+point.y,z+point.z);
   point.fromBufferAttribute(b,i).applyQuaternion(rot);n.push(point.x,point.y,point.z);
   colors.push(col.r,col.g,col.b)
  }
  for(const i of geo.index.array)ids.push(base+i);
  geo.dispose()
 }
 function rod(A,B,r,color,segments=10){
  const a=new T.Vector3(...A),b=new T.Vector3(...B),v=b.clone().sub(a);
  a.lerp(b,.5);
  add(new T.CylinderGeometry(r,r,v.length(),segments),color,a.x,a.y,a.z,v.normalize());
 }
 function finish(){
  const geo=new T.BufferGeometry();
  for(const [key,arr] of [['position',p],['normal',n],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3));
  geo.setIndex(ids);
  const model=new T.Mesh(geo,new T.MeshStandardMaterial({roughness,metalness,vertexColors:true}));
  model.name=name;group.add(model);
 }
 return {add,rod,finish}
}
export function createNet(scene){
 const group=new T.Group();group.name='tensioned-net';scene.add(group);
 const hardware=assembly(group,'anodized-net-post',.37,.4);
 const fabric=assembly(group,'bound-cotton-headband',.86,0);
 const steel=0x203945,silver=0xbac5c6,white=0xfffcf2,gold=0xcb8a41;
 for(const sign of [-1,1]){
  const x=POST*sign;
  const spindle=(height,radius,len,col)=>hardware.add(new T.CylinderGeometry(radius,radius*1.035,len,16),col,x,height,0);
  spindle(.535,.058,1.07,steel);
  for(const [h,r,l,col] of [[.023,.13,.046,steel],[.072,.081,.065,silver],[.12,.073,.026,steel],[.95,.065,.02,gold],[1.022,.065,.06,silver],[1.064,.076,.027,steel]])spindle(h,r,l,col);
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3;
   hardware.add(new T.CylinderGeometry(.009,.009,.012,6),silver,x+.105*Math.cos(a),.05,.105*Math.sin(a))
  }
  const winch=x+sign*.077;
  hardware.rod([winch,.78,-.044],[winch,.78,.044],.054,silver,16);
  hardware.rod([winch,.78,.059],[winch+sign*.084,.852,.059],.011,gold);
  hardware.rod([winch+sign*.084,.852,.042],[winch+sign*.084,.852,.12],.016,steel);
  hardware.rod([winch,.79,-.011],[x,1.058,-.011],.006,gold);
  for(let i=0;i<6;i++)fabric.rod([x,.12+i*.157,0],[x-.126*sign,.062+i*.157,0],.007,0x233543,6);
  fabric.add(new T.BoxGeometry(.038,1.005,.03),0x1c3037,x-sign*.11,.532,0);
 }
 fabric.add(new T.BoxGeometry(.055,.912,.043),white,0,.456,0);
 hardware.add(new T.BoxGeometry(.066,.046,.048),silver,0,.102,0);
 const span=POST-.1,segments=48;
 for(let i=0;i<segments;i++){
  const x=span*(i*2/segments-1),next=x+span*2/segments;
  const box=new T.BoxGeometry(next-x+.002,.067,.029);
  const a=box.attributes.position;
  for(let j=0;j<a.count;j++)a.setY(j,a.getY(j)+cordHeight((x+next)/2+a.getX(j))-.0335);
  box.computeVertexNormals();fabric.add(box,white,(x+next)/2,0,0);
  fabric.rod([x,cordHeight(x)-.065,0],[next,cordHeight(next)-.065,0],.0158,0xbec6c4,6);
  fabric.rod([x,cordHeight(x)-.009,0],[next,cordHeight(next)-.009,0],.017,white,8);
 }
 fabric.rod([-span,.031,0],[span,.031,0],.012,0x1f303c);
 fabric.finish();hardware.finish();
 const el=canvas(128,128),ctx=el.getContext('2d');
 ctx.fillStyle='#0b162112';ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=32){
  ctx.fillStyle='#0b1622e7';ctx.fillRect(i+14,0,3,128);ctx.fillRect(0,i+14,128,3);
  ctx.fillStyle='#495261bc';ctx.fillRect(i+14,0,.85,128);ctx.fillRect(0,i+14,128,.85);
  for(let j=0;j<128;j+=32){ctx.fillStyle='#0c1b2e';ctx.fillRect(i+13,j+13,5,5)}
 }
 const map=new T.CanvasTexture(el);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.repeat.set(64,4.25);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
 const geo=new T.PlaneGeometry(2*span,1,segments,6),v=geo.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),t=v.getY(i)+.5;
  v.setXYZ(i,x,.031+t*(cordHeight(x)-.091),.024*Math.sin(Math.PI*t)*Math.sin(x*Math.PI/span));
 }
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));
 mesh.material.forceSinglePass=true;mesh.name='braided-net';group.add(mesh);
 return group;
}
