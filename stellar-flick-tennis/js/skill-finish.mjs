import {grainKind,grainHash,hasGroundServeSigil} from './racket-grains.mjs?v=65';
// One compact art direction per equipped technique, shared by the live ball
// trail and the close-up. Geometry and style do not affect the physical flight.
const TAU=Math.PI*2, {sin,cos,min,max}=Math;
const catalog={
  superCounter:['aegis',  5,1.04,.82,1.9,2],
  moonLob:    ['crescent',4,1.02,1.16,.84,1],
  fire:       ['flame',  5,1.00,.71,4.4,0],
  ice:        ['prism',  6,.96,.83,.48,2],
  wind:       ['spline', 3,1.20,.41,3.5,1],
  lightning:  ['plasma', 7,1.10,.78,5.8,2],
  water:      ['wave',   4,1.13,.56,2.3,0],
  earth:      ['fault',  4,.97,.32,.64,2],
  windVolley: ['shear',  3,1.30,.30,5.5,1],
  iceVolley:  ['lattice',4,1.12,.30,-1.5,2],
  waterVolley:['wake',   3,1.33,.37,3.7,0],
  thunderSmash:['pillar',5,.55,1.20,6.8,2],
  fireSmash:  ['meteor', 4,.69,1.13,3.7,0],
  earthSmash: ['seismic',5,1.27,.29,-.72,2],
  racketPulse:['echo',   3,.90,.62,2.2,1],
  racketGale: ['feather',4,1.25,.31,4.2,1],
  racketFrost:['frost',  5,.91,.74,1.15,2],
  racketBlaze:['jet',    4,.82,1.03,6.3,0],
  racketNova: ['astral', 3,1.17,.80,1.65,1],
  racketCrown:['regalia',5,1.05,.92,-1.02,1],
  racketSouthernCross:['crosscurrent',4,1.25,.61,1.38,2],
  racketClaySun:['solflare', 5,1.09,1.22,.72,0],
  racketLawnBlade:['whitegrass',3,1.38,.69,-1.18,1],
  racketNeonBreak:['afterpulse',5,1.10,.88,2.28,2],
};
export const SKILL_FINISH=Object.freeze(Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,Object.freeze(v)])));
const seed=(j,k)=>((j*73+k*29+47)%193)/193;
function curve(c,type,t,r,band,u,xscale,yscale,spin){
 const a=spin*t+band*.84, q=a+u*TAU, f=sin(Math.PI*u), cq=cos(q),sq=sin(q);
 let x,y;
 switch(type){
  case 'aegis': {const k=.82+.12*cos(q*6);x=cq*k;y=sq*k;break}
  case 'crescent': {const j=-.55+u*4.34+.16*a;x=cos(j)*(.68+.08*band);y=sin(j)*(.88-.045*band);break}
  case 'flame': x=cq*(.13+.88*u);y=sq*(.19+.73*u)-u*.28;break;
  case 'prism': {const k=1-.24*Math.abs(sin(q*3));x=cq*k;y=sq*k;break}
  case 'spline':x=2*u-1;y=sin(q*1.4)*(.42+.37*f);break;
  case 'plasma':x=cq*(.39+.67*u);y=sq*(.39+.67*u)+.12*sin(q*9);break;
  case 'wave': x=cq*(.69+.13*sin(q*3+band));y=sq*(.74+.21*sin(q*2));break;
  case 'fault':x=2*u-1;y=.20*sin(q*2)+.37*Math.abs(2*u-1);break;
  case 'shear': {const j=a+u*3.6;x=cos(j)*(.65+u*.42);y=sin(j)*(.60+u*.40);break}
  case 'lattice':x=2*u-1;y=(1-.8*u)*sin(q*2)*.45+(band-.8)*.22;break;
  case 'wake':x=2*u-1;y=(.28+u*.68)*sin(q)+.20*cos(q*3);break;
  case 'pillar':x=sin(q*1.5)*(.19+.22*f)+(band-.8)*.14;y=2*u-1;break;
  case 'meteor':x=sin(q)*f*.74+u*.42;y=2*u-1;break;
  case 'seismic':x=cq*(.34+.66*u);y=sq*(.34+.66*u)+.22;break;
  case 'echo':x=cq*(.68+band*.15);y=sq*(.68+band*.15);break;
  case 'feather':x=2*u-1;y=(.15+.80*f)*sin(q*.65)+band*.13;break;
  case 'frost':x=cq*(.66+.23*cos(q*5));y=sq*(.66+.23*cos(q*5));break;
  case 'jet':x=(.14+.66*u)*sin(q*1.4);y=2*u-1;break;
  case 'crosscurrent':x=2*u-1;y=f*.62*sin(u*TAU*2+band*Math.PI+a*.34);break;
  case 'solflare':{const r=.61+.27*cos(q*7)**2; x=cq*r;y=sq*(r+u*.12);break}
  case 'whitegrass':x=2*u-1;y=f*(.27+.21*band)-.44*sq*f**3;break;
  case 'afterpulse':x=2*u-1;y=((u*12%2>1?1:-1)*.10+.52*Math.tanh((u-.62)*12))*f+(band-1.4)*.18;break;
  case 'astral':x=cq*(.9+.09*cos(q*5));y=sq*(.77+.19*sin(q*5));break;
  default:x=cq*(.66+.32*Math.pow(.5+.5*cos(q*5),2));y=sq*(.66+.32*Math.pow(.5+.5*cos(q*5),2));break;
 }
 if(u===0)c.moveTo(x*r*xscale,y*r*yscale);else c.lineTo(x*r*xscale,y*r*yscale);
}
export function drawSkillFinish(c,id,t,r,opacity,burst,full,[color,core]){
 const p=SKILL_FINISH[id];
 if(!p||hasGroundServeSigil(id)||opacity<.02||r<1)return;
 const [style,count,x,y,spin,form]=p;
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round';
 const scale=r*(.70+.36*burst),ribbons=full?3:1,steps=full?28:16;
 const g=c.createLinearGradient(-scale,0,scale,0);
 g.addColorStop(0,color);g.addColorStop(.38,core);g.addColorStop(.57,'#fffcf4');g.addColorStop(1,color);
 for(let n=0;n<ribbons;n++){
  c.beginPath();
  for(let i=0;i<=steps;i++)curve(c,style,t,scale*(.74+n*.14),n,i/steps,x,y,spin);
  c.globalAlpha=opacity*(full?.095:.105);c.lineWidth=max(2.8,scale*.10);c.strokeStyle=color;c.stroke();
  c.globalAlpha=opacity*(full?.48:.37);c.lineWidth=max(.8,scale*.018);c.strokeStyle=g;c.stroke();
 }
 c.restore();
}
// Instanced depth pieces add actual parallax and specular form to all
// techniques. Only one pool is visible; one draw call per use.
export function createSkillDepth(T,scene){
 const cloud=new T.Group();cloud.name='instanced-skill-depth';scene.add(cloud);
 const geometries=[new T.SphereGeometry(1,14,10),new T.TorusGeometry(.78,.22,8,20),new T.IcosahedronGeometry(1,0)];
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.29,metalness:.22,emissive:0xffffff,emissiveIntensity:.22,transparent:true,opacity:0,depthWrite:false});
 const meshes=geometries.map((geo,i)=>{
  const m=new T.InstancedMesh(geo,material,32);m.name=['round-sparks','vortex-fragments','prism-sparks'][i];
  m.count=0;m.visible=false;m.frustumCulled=false;
  if(T.DynamicDrawUsage)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  cloud.add(m);return m;
 });
 const pose=new T.Object3D();let active=-1;
 return {update(id,t,alpha,burst,origin,colors,film){
  const p=SKILL_FINISH[id],kind=grainKind(id),index=p&&alpha>.04&&!hasGroundServeSigil(id)?(kind==='drop'||kind==='ember'?0:kind==='grit'||kind==='ice'?2:p[5]):-1;
  if(index!==active&&active>=0)meshes[active].visible=false;
  active=index;
  if(active<0)return;
  cloud.position.copy(origin);
  const mesh=meshes[active],[style,n,sx,sy,spin]=p;
  mesh.count=film?min(32,n*4+4):min(9,n+2);
  mesh.visible=true;
  material.color.set(colors[0]);material.emissive.set(colors[1]);material.opacity=min(1,alpha*.81);
  for(let j=0;j<mesh.count;j++){
   const k=seed(j,n),q=j*2.39996+t*spin*.49,d=(film?.67+.6*burst:.33)*(.35+grainHash(j,6)*.88);
   const tall=['pillar','meteor','jet'].includes(style),flat=['shear','seismic','fault','lattice'].includes(style);
   pose.position.set(cos(q)*d*(tall?.55:sx),sin(q*.72)*d*(flat?.43:sy)+(film?burst*.4:0),sin(q)*d);
   const max=kind==='drop'?.016:kind==='ember'?.008:kind==='grit'?.012:.010;
   const a=max*(film?1.4:.68)*(.31+grainHash(j,14)**1.45*.69)*(1+.12*burst);
   const color=(pose.userData.paint??(pose.userData.paint=new T.Color())).set(kind==='ember'?['#ff642b','#ffb04a','#f68733','#ffdd73'][j%4]:kind==='grit'?['#87654b','#c59b6c','#af825d'][j%3]:'#ffffff');mesh.setColorAt(j,color);
   pose.scale.set(a,a*(active===0?(kind==='drop'?1.08+.31*grainHash(j,21):tall?1.77:1.28):active===2?1.6:.78),a);
   pose.rotation.set(.36*sin(q),q*.8,q+t*spin*.33);
   pose.updateMatrix();mesh.setMatrixAt(j,pose.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 },dispose(){
  cloud.removeFromParent();for(const mesh of meshes)mesh.dispose?.();
  for(const geometry of geometries)geometry.dispose();
  material.dispose();
 }};
}
