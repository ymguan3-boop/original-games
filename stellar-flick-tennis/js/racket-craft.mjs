// Local origin, string centre and grip taper are shared by all four racket rigs.
// Only the beam outside the common drill pattern changes with the equipment.
import * as T from '../vendor/three.module.js';
const {sin,cos,PI,sqrt,abs}=Math, TAU=2*PI;
const C=.39,rx=.161,ry=.210;
// Beam breadth, profile depth, crown camber, throat flare, rail cuts,
// bumper sweep, satin roughness. Values describe moulds, not skill stats.
const moulds={
 starter:[.98,1,.01,0,2,.84,.38],
 swift:[.83,.83,-.105,-.52,4,.68,.28],
 long:[1.14,.91,.143,.25,2,.90,.32],
 power:[1.21,1.22,.042,.8,3,1.13,.40],
 nova:[.92,1.04,.116,-.61,5,.95,.24],
 apex:[1.10,1.13,-.04,.42,3,1.02,.19],
 ausChampion:[.93,1.07,.055,-.32,4,.77,.23],
 fraChampion:[1.19,1.12,.12,.7,6,1.12,.33],
 wimChampion:[.89,.95,.078,-.52,3,.81,.20],
 usaChampion:[1.13,1.15,-.074,.22,5,1.04,.22]
};
// Join successive cross sections directly into a single indexed draw per finish.
class Batch {
 xyz=[]; rgb=[]; indices=[];
 sweep(count,section,reverse=false,closed=false,wrap=true){
  const start=this.xyz.length/3;
  for(let i=0;i<=(closed?count-1:count);i++){
   const row=section(i/count,i),n=row.length;
   for(const [x,y,z,tone=1] of row){
    this.xyz.push(x,y,z);
    const color=typeof tone==='number'?[tone,tone,tone]:tone;
    this.rgb.push(...color);
   }
   if(i===count)continue;
   const k=start+i*n,next=closed&&i===count-1?start:k+n;
   for(let j=0;j<(wrap?n:n-1);j++){
    const a=k+j,b=next+j,c=next+(j+1)%n,d=k+(j+1)%n;
    if(reverse)this.indices.push(a,c,b,a,d,c);else this.indices.push(a,b,c,a,c,d);
   }
  }
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
 }
}
function ring(n,f){return Array.from({length:n},(_,j)=>f(cos(TAU*j/n),sin(TAU*j/n),j))}
const profile=[[1,0],[.96,.63],[.81,.9],[.50,1],[-.52,1],[-.85,.89],[-1,.54],[-1,-.54],[-.85,-.89],[-.52,-1],[.50,-1],[.81,-.90],[.96,-.63]];
const section=(angle,spec)=>{
 const [width,depth,camber]=spec,a=cos(angle),b=sin(angle);
 const w=.014*width*(1+camber*b+.035*cos(4*angle)),h=.0156*depth*(1+camber*b);
 // Keep the inner ellipse tangent to each common grommet.
 return (r,z,tone=1)=>[(rx+(r+1)*w)*a,C+(ry+(r+1)*w)*b,z*h,tone];
};
export function inlayAnchor(id,q,side){
 const spec=moulds[id],at=section(q,spec);
 const [x,y,z]=at(-.074,side);
 return [x,y,z+side*.00065];
}
function buildFrame(spec,near){
 const paint=new Batch(),trim=new Batch(),carbon=new Batch();
 const [width,depth,,flare,stripes,sweep]=spec;
 const key=Object.keys(moulds).find(k=>moulds[k]===spec);
 // Carbon lay-up stops at different tooling lines on each beam. Lacquer
 // leaves a window in the weave on the backs of both shoulders.
 const cut={
  starter:[-.65,-.41],swift:[-.67,.15],long:[-.30,.18],power:[-.14,.10],
  nova:[.33,.74],apex:[-.61,-.29],ausChampion:[.23,.45],fraChampion:[-.61,-.10],
  wimChampion:[-.35,.12],usaChampion:[.11,.67]
 }[key];
 const points=near?112:44;
 paint.sweep(points,(u,i)=>{
  const q=TAU*u,p=section(q,spec);
  // Paint masks baked into the beam instead of floating decals.
  const tip=sin(q),mask=tip>cut[0]&&tip<cut[1]?(i%2?.125:.205):tip<-.58?.62:tip<-.5?.97:tip<-.35?.76:tip<.08?.85:1;
  return (near?profile:[[1,0],[.6,1],[-.68,1],[-1,0],[-.68,-1],[.6,-1]])
   .map(([r,z])=>p(r,z,mask*(r<-.81?.65:r>.72?.75:1)));
 },false,true);
 for(const sign of [-1,1]){
  const path=new T.CatmullRomCurve3([[.005,.046],[.023+.004*flare,.085],[.056,.139],[.084+.004*flare,.18],[.111,.218]].map(([x,y])=>new T.Vector3(x*sign,y,0)));
  const fork=(u)=>{
   const center=path.getPoint(u),n=path.getTangent(u),weight=1-.21*sin(PI*u);
   const w=.014*weight*width+.003*(1-u),h=.016*weight*depth+.003*(1-u);
   return (r,z,tint=1)=>[center.x+w*r*n.y,center.y-w*r*n.x,h*z,tint];
  };
  paint.sweep(near?22:9,u=>{
   const p=fork(u);
   return (near?profile:[[1,0],[.5,1],[-.5,1],[-1,0],[-.5,-1],[.5,-1]])
    .map(([r,z])=>p(r,z,1-.28*(abs(r)>.75)));
  });
  if(!near)continue;
  for(const face of [-1,1]){
   trim.sweep(17,u=>{
    const p=fork(.09+.84*u),d=sign*(.21-.52*u);
    return ring(5,(a,b)=>p(d+a*.13,face*1.012+b*.052));
   });
   // Inlaid metallic chevrons taper into either shoulder of the throat.
   for(let j=0;j<stripes;j++){
    trim.sweep(4,t=>{
     const q=sign*(.06+.071*j+.029*t)+(sign<0?PI:0);
     const p=section(q,spec);
     return ring(5,(a,b)=>p(-.12+.34*t+.16*a,face*1.01+b*.055));
    },sign<0);
   }
  }
 }
 // Cured throat inserts have a structural silhouette at match distance.
 // Their openings stay below the lowest string and above the second hand.
 const braces={
  swift:[[-.043,.12],[0,.081],[.043,.12]],
  long:[[-.024,.086],[0,.102],[.024,.086]],
  power:[[-.044,.119],[0,.112],[.044,.119]],
  nova:[[-.034,.104],[0,.128],[.034,.104]],
  apex:[[-.043,.118],[0,.094],[.043,.118]],
  ausChampion:[[-.040,.109],[0,.125],[.040,.109]],
  fraChampion:[[-.047,.132],[-.018,.109],[0,.101],[.018,.109],[.047,.132]],
  wimChampion:[[-.042,.112],[-.021,.122],[.025,.093]],
  usaChampion:[[-.04,.115],[-.016,.112],[0,.13],[.014,.101],[.04,.113]]
 };
 const brace=braces[key];
 if(brace){
  const curve=new T.CatmullRomCurve3(brace.map(([x,y])=>new T.Vector3(x,y,0)));
  const shape=(t,h,offset=0)=>{
   const center=curve.getPoint(t),d=curve.getTangent(t);
   return ring(near?8:4,(a,b)=>[center.x-h*a*d.y,center.y+h*a*d.x,offset+b*h*1.45]);
  };
  const thickness=key==='power'?.0075:key==='swift'?.0045:.0055;
  paint.sweep(near?18:8,t=>shape(t,thickness),true);
  if(near)for(const sign of [-1,1])trim.sweep(14,t=>shape(.04+.92*t,.0011,sign*thickness*1.41),true);
 }
 if(near){
  for(const sign of [-1,1]){
   trim.sweep(104,u=>{
    const q=TAU*u,p=section(q,spec);
    return ring(5,(a,b)=>p(.43+.058*cos(q*stripes)+.056*a,sign*1.014+.05*b));
   },false,true);
  }
  // Recessed channel in a raised bumper strip, ending above the lower bridge.
  carbon.sweep(54,u=>{
   const p=section(PI/2+(2*u-1)*sweep,spec);
   return [[1.09,0],[1.17,.28],[1.15,.58],[1.01,.7],[.85,.68],[.85,-.68],[1.01,-.7],[1.15,-.58],[1.17,-.28]]
    .map(([r,z])=>p(r,z,abs(z)<.24?.52:1));
  });
  // Flush cap, butt flare and ferrule. Badge sits on the front and back flats.
  const band=(shape,batch)=>batch.sweep(shape.length-1,(_,i)=>{
   const [y,r,z=r]=shape[i];
   return ring(12,(x,d)=>[x*r,y,d*z]);
  });
  band([[-.264,.0001],[-.264,.027],[-.261,.031],[-.252,.031],[-.243,.028],[-.239,.024]],carbon);
  band([[-.256,.0311],[-.254,.0316],[-.251,.0316],[-.250,.031]],trim);
  band([[.033,.021],[.035,.027],[.044,.027],[.047,.026,.024],[.072,.026,.024],[.077,.023,.021],[.079,.001]],paint);
  band([[.037,.0269],[.038,.0278],[.043,.0278],[.044,.0269]],trim);
  band([[.027,.023],[.030,.0255],[.035,.0268],[.037,.0268]],carbon);
 }
 return {paint:paint.geometry(),trim:near?trim.geometry():null,dark:near?carbon.geometry():null};
}
// Octagon with a helical half-lap seam. No overlapping tape or raised thread
// outside the grip pads' contact radius.
function grip(near){
 const batch=new Batch(),n=near?16:8;
 const row=(j,y,shave)=>{const a=j*TAU/n+PI/8,r=.02545-.0068*(y+.16)-shave;
  return [cos(a)*r,y,sin(a)*r]};
 if(near){
  const turns=13,profile=[0,.05,.14,.88,.975],shave=[.0015,.0006,0,.00012,.00037],shade=[.52,.77,1,.92,.71];
  batch.sweep((turns+1)*5,(_,i)=>{
   const k=i%5,turn=Math.floor(i/5);
   return Array.from({length:n+1},(_,j)=>{
    const y=Math.max(-.244,Math.min(.032,-.244+.276*(turn+profile[k]+j/n-1)/turns));
    return [...row(j,y,shave[k]+(j%2?.0006:0)),shade[k]];
   });
  },false,false,false);
 }else{
  const knots=[[-.263,.025],[-.257,.031],[-.238,.0259],[.045,.024],[.076,.025]];
  batch.sweep(4,(_,i)=>ring(n,(a,b)=>[a*knots[i][1],knots[i][0],b*knots[i][1],i===1?1.6:1]));
 }
 return batch.geometry();
}
// Both detailed cords and distant lines, brass eyelets and snapped yarn use
// the same 16 mains by 19 crosses. Adjacent crossings alternate over and under.
const pitchX=.0187,pitchY=.0204;
const strings=Array.from({length:35},(_,i)=>{
 const cross=i>=16,n=cross?i-16:i;
 const a=cross?(n-9)*pitchY:(n-7.5)*pitchX;
 const extent=(cross?rx:ry)*sqrt(1-(a/(cross?ry:rx))**2);
 const point=(s,z=0,b=0)=>cross?[s,C+a+b,z]:[a+b,C+s,z];
 return {cross,n,extent,point};
});
function bed(){
 const weave=new Batch(),eyes=new Batch(),lines=[];
 for(const {cross,n,extent,point} of strings){
  lines.push(...point(-extent),...point(extent));
  const pitch=cross?pitchX:pitchY,knots=[[-extent,0]];
  for(let j=0;j<(cross?16:19);j++){
   const v=pitch*(j-(cross?7.5:9));
   if(abs(v)<extent-.001)knots.push([v,((n+j)%2?1:-1)*(cross?-.00082:.00082)]);
  }
  knots.push([extent,0]);
  weave.sweep(knots.length-1,(_,i)=>{
   const [s,z]=knots[i];
   return ring(4,(a,b)=>[...point(s,z+.00076*b,.00076*a),i%2?.98:.90]);
  },cross);
  for(const side of [-1,1]){
   const taper=[[-.0034,.0011,.40],[-.0034,.0022,.72],[-.002,.003,1],[.005,.0029,.64]];
   eyes.sweep(taper.length-1,(_,i)=>{
    const [s,r,tone]=taper[i];
    return ring(7,(a,b)=>[...point(side*(extent+s),b*r,a*r),tone]);
   },cross!==(side<0));
  }
 }
 const line=new T.BufferGeometry();line.setAttribute('position',new T.Float32BufferAttribute(lines,3));
 return {woven:weave.geometry(),eyes:eyes.geometry(),line,handle:grip(true),simple:grip(false)};
}
export function snappedBed(t){
 const out=[],age=Math.max(0,t),bend=Math.min(1,age*9);
 for(const {cross,n,extent,point} of strings){
  if(n<2||n>=(cross?17:14)){out.push([...point(-extent),...point(extent)]);continue}
  const gap=Math.min(extent*.8,.031+(.054+.012*cos(n*2.1))*bend);
  for(const sign of [-1,1]){
   const lift=(.031*bend+.075*Math.exp(-age*3.3)*sin(age*24+n*.61+(cross?.84:0)))*sign;
   const shift=.031*(n%2?1:-1)*bend,mid=point(sign*(extent+gap)*.54,lift*.35,shift*.52);
   out.push([...point(sign*extent),...mid],[...mid,...point(sign*gap,lift,shift)]);
  }
 }
 return out;
}
let shared;
const cache=new Map();
function frames(id){
 if(!cache.has(id))cache.set(id,{full:buildFrame(moulds[id],true),simple:buildFrame(moulds[id],false)});
 return cache.get(id);
}
export function craftRacket(root,paint){
 const parts=shared??=bed(),near=new T.Group(),far=new T.Group(),lod=new T.LOD();
 lod.name='racket-detail';root.add(lod);lod.addLevel(near,0);lod.addLevel(far,6,.08);far.visible=false;
 const tapeMat=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:true});
 paint.vertexColors=true;
 const tape=tapeMat(0x24324c,.81),trim=tapeMat(0xe6f1ff,.29,.47),carbon=tapeMat(0x1c2635,.5,.22),yarn=tapeMat(0xfff9df,.52,.05);
 function add(group,name,g,m){const o=new T.Mesh(g,m);o.name=name;group.add(o);return o}
 const first=frames('starter');
 const shell=add(near,'rolled-composite-beam',first.full.paint,paint);
 const rails=add(near,'machined-face-rails',first.full.trim,trim);
 const bumper=add(near,'crown-bumper',first.full.dark,carbon);
 add(near,'recessed-string-grommets',parts.eyes,carbon);
 add(near,'overlapping-octagonal-grip',parts.handle,tape);
 const woven=add(near,'intact-strings',parts.woven,yarn);
 const simple=add(far,'match-frame',first.simple.paint,paint);
 add(far,'match-grip',parts.simple,tape);
 const threads=new T.LineSegments(parts.line,new T.LineBasicMaterial({color:0xfff8dc,transparent:true,opacity:.46,depthWrite:false}));
 threads.name='match-strings';far.add(threads);
 return {
  setCut(cut){woven.visible=threads.visible=!cut},
  setFinish(id,[base,accent,handle]){
   const key=Object.hasOwn(moulds,id)?id:'starter',model=frames(key);
   shell.geometry=model.full.paint;rails.geometry=model.full.trim;bumper.geometry=model.full.dark;simple.geometry=model.simple.paint;
   paint.color.setHex(base);paint.roughness=moulds[key][6];paint.metalness=.29;
   if(paint.emissive){paint.emissive.setHex(base);paint.emissiveIntensity=.048}
   tape.color.setHex(handle);trim.color.setHex(accent);
   yarn.color.setHex(accent).lerp(new T.Color(0xfffce6),.47);threads.material.color.copy(yarn.color);
  }
 };
}
