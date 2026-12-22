// Joint-local lofts, in metres. -Z faces the net. A batch is one material,
// even for tiny contrasting embroidery, iris highlights, laces and grooves.
import * as T from '../vendor/three.module.js';
const {sin,cos,abs,PI,exp,max,min}=Math,tau=2*PI;
const C=hex=>new T.Color(hex),white=C(0xf5f6ef),charcoal=C(0x131a26),gold=C(0xfbd574);
const blend=(a,b,k)=>a.clone().lerp(b,k);
const shade=(a,k)=>a.clone().multiplyScalar(k);
const bell=(x,a,w)=>exp(-(((x-a)/w)**2));
const vec=a=>new T.Vector3(...a);
function sample(profile,y){
 let i=1;
 while(i<profile.length-1&&profile[i][0]<y)i++;
 const a=profile[i-1],b=profile[i],t=max(0,min(1,(y-a[0])/(b[0]-a[0])));
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*t);
}
class Batch{
 p=[];rgb=[];idx=[];
 grid(n,m,vertex,loop=true,reverse=false){
  const base=this.p.length/3,stride=loop?n:n+1;
  for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
   const [x,y,z,c]=vertex(i/n,j/m,i,j);
   this.p.push(x,y,z);this.rgb.push(c.r,c.g,c.b);
   if(j===m||i>=n)continue;
   const a=base+j*stride+i,b=base+j*stride+(i+1)%stride;
   if(reverse)this.idx.push(a,b,a+stride,b,b+stride,a+stride);
   else this.idx.push(a,a+stride,b,b,a+stride,b+stride);
  }
 }
 oval(center,size,color,n=10,m=7,tilt=0){
  this.grid(n,m,(u,v)=>{
   const a=u*tau,b=(v-.5)*PI,x=size[0]*sin(a)*cos(b),y=size[1]*sin(b);
   return [center[0]+x*cos(tilt)-y*sin(tilt),center[1]+x*sin(tilt)+y*cos(tilt),
    center[2]-size[2]*cos(a)*cos(b),color];
  });
 }
 cord(points,r,color,n=10,sides=6,taper=0){
  const path=new T.CatmullRomCurve3(points.map(vec));
  const frames=path.computeFrenetFrames(n,false),spine=path.getPoints(n);
  this.grid(sides,n,(u,v,i,j)=>{
   const rad=r*(1-taper*(v*2-1)**2);
   const p=spine[j].clone().addScaledVector(frames.normals[j],rad*cos(u*tau)).addScaledVector(frames.binormals[j],rad*sin(u*tau));
   return [p.x,p.y,p.z,color];
  },true,true);
 }
 build(parent,name,roughness=.78,mat=null){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  g.setIndex(this.idx);g.computeVertexNormals();
  const o=new T.Mesh(g,mat||new T.MeshStandardMaterial({vertexColors:true,roughness}));
  o.name=name;parent.add(o);return o;
 }
}
function detail(parent,name,distance){
 const lod=new T.LOD(),fine=new T.Group(),far=new T.Group();
 lod.name=name;lod.addLevel(fine,0);lod.addLevel(far,distance,.12);far.visible=false;parent.add(lod);
 return [fine,far];
}
function portrait(head,s,c){
 const jaw=.049+s.jaw*.004;
 // The chin projects in front of a recessed jaw, and the lower skull
 // wraps the base of the neck. Small relief is part of the skin surface.
 const rows=[
  [-.116,.002,.004,-.056],[-.111,.023,.026,-.048],[-.098,.039,.046,-.031],
  [-.076,jaw,.068,-.016],[-.050,.067,.082,-.005],[-.024,.074,.090,.009],
  [-.006,.077,.095,.014],[.021,.076,.097,.016],[.05,.075,.094,.016],
  [.077,.070,.081,.016],[.095,.052,.062,.019],[.109,.032,.039,.019],[.116,.001,.001,.019]
 ];
 function relief(x,y){
  x=abs(x);
  return (.014*bell(y,-.011,.03)+.013*bell(y,-.031,.009))*bell(x,0,.010)
   +.007*bell(y,-.034,.006)*bell(x,.011,.006)
   -.007*bell(y,.002,.013)*bell(x,.031,.018)+.004*bell(y,.017,.009)*bell(x,.034,.020)
   +.0056*bell(y,-.022,.017)*bell(x,.044,.015)+.003*bell(y,-.061,.008)*bell(x,.010,.018)
   -.002*bell(y,-.048,.010)*bell(x,.020,.006)+.0025*bell(y,-.021,.016)*bell(x,.018,.011)
   +.005*bell(y,-.092,.012)*bell(x,0,.024);
 }
 const front=(x,y)=>{const [w,d,z]=sample(rows,y);return z-d*Math.sqrt(max(0,1-(x/w)**2))-relief(x,y)};
 const [near,far]=detail(head,'portrait-detail',6.8);
 for(const parent of [near,far]){
  const fine=parent===near,skin=new Batch(),ears=new Batch();
  skin.grid(fine?56:22,fine?48:19,(u,v)=>{
   const y=-.116+.232*v,a=tau*u,[w,d,z]=sample(rows,y),x=w*sin(a),f=cos(a);
   const dark=(s.beard>0&&y<-.046-abs(x)*.33&&y>-.111&&f>.1&&!(abs(x)<.025&&abs(y+.061)<.013))?(s.beard===1?.19:.42):0;
   const blush=bell(y,-.029,.022)*bell(abs(x),.046,.022)*max(0,f);
   const base=blend(c.skinLight,c.faint,.26*blush);
   const tone=blend(base,c.hair,dark);
   return [x,y,z-d*f-relief(x,y)*max(0,f),shade(tone,.78+.22*max(0,f)-.16*bell(y,.0,.011)*bell(abs(x),.032,.019)-.13*bell(y,.039,.007))];
  });
  for(const k of [-1,1]){
   ears.oval([.076*k,-.015,.011],[.015,.028,.012],c.skin,10,8,-k*.13);
   if(fine){
    ears.oval([.082*k,-.014,.003],[.008,.017,.007],c.jaw,10,7,-k*.19);
    ears.cord([[k*.078,-.026,.001],[k*.088,-.012,-.002],[k*.083,.002,.002],[k*.074,.004,.006]],.0026,c.skinLight);
    ears.oval([k*.008,-.037,front(.008,-.037)-.0004],[.0024,.0011,.0014],shade(c.jaw,.43));
   }
  }
  skin.build(parent,'shaped-head-and-jaw',.68);ears.build(parent,'ear-and-concha');
  hairStyle(parent,fine,s,c,rows);
 }
 const neutral=new T.Group(),regret=new T.Group();
 neutral.name='neutral-expression';regret.name='regret-expression';regret.visible=false;head.add(neutral,regret);
 const eyes=new Batch(),expression=new Batch(),sad=new Batch(),mouth=new Batch();
 const path=(coords,d=.0018)=>coords.map(([x,y])=>[x,y,front(x,y)-d]);
 for(const k of [-1,1]){
  const tilt=.001*(s.tilt-1);
  const mirror=pts=>pts.map(([x,y])=>[k*x,y]);
  // Small almond-shaped lids follow the eye socket, including in profile.
  const eye=(u,v,extra=0)=>{
   const x=.030+.014*u,y=.002+u*tilt+v*.005*(1-u*u);
   return [k*x,y,front(x,y)-.002-.0025*(1-u*u)*(1-v*v)-extra];
  };
  eyes.grid(12,6,(u,v)=>[...eye(u*2-1,v*2-1),C(0xeae3db)],false,k===-1);
  const iris=eye(-.04,.07,.0004);
  eyes.oval(iris,[.00485,.0048,.0018],s.hero?C(0x365e72):C(0x593824),12,8);
  eyes.oval([iris[0],iris[1],iris[2]-.0014],[.0027,.0033,.0011],charcoal);
  eyes.oval([iris[0]-.001,iris[1]+.0015,iris[2]-.0025],[.0012,.0012,.001],white);
  expression.cord([-.97,-.6,0,.62,.97].map(u=>eye(u,1,.0005)),.00165,c.hair,11,6,.58);
  expression.cord(path(mirror([[.014,.016],[.026,.019],[.042,.0195+tilt],[.053,.0145+tilt]])),.0031,c.hair,13,6,.66);
  sad.cord(path(mirror([[.016,.027],[.025,.024],[.043,.016],[.052,.011]])),.0034,c.hair,12,6,.65);
  sad.cord(path(mirror([[.017,-.002],[.025,-.006],[.036,-.008],[.046,-.004]])),.0022,c.hair,12,6,.6);
 }
 eyes.build(neutral,'sclera-iris-and-catchlight',.37);
 expression.cord(path([[-.022,-.062],[-.011,-.0618],[0,-.0625],[.011,-.0618],[.022,-.062]],.0009),.0019,shade(c.faint,.56),14,7,.81);
 expression.cord(path([[-.018,-.063],[0,-.0655],[.018,-.063]],.0007),.002,blend(c.skinLight,c.faint,.48),12,6,.84);
 expression.build(neutral,'brows-and-mouth');
 sad.build(regret,'regret-lowered-lid');
 mouth.cord(path([[-.023,-.068],[-.011,-.061],[0,-.06],[.012,-.061],[.023,-.068]]),.0027,c.faint,14,7,.57);
 const sadMouth=mouth.build(regret,'regret-frown');
 const exhale=new T.Mesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({color:shade(c.faint,.52)}));
 exhale.scale.set(.02,.006,.0035);exhale.position.set(0,-.062,front(0,-.062)-.002);exhale.name='regret-exhale';exhale.visible=false;regret.add(exhale);
 return {neutral,regret,sadMouth,exhale}
}

// Close crop, side part, waves, curls, topknot, high fade, swept
// undercut, shag, pompadour and the protagonist's visor.
const cuts=[
 [.005,.001,0,0,.001,21],[.018,.007,.014,.015,.004,12],[.020,.006,.006,-.022,.005,8],
 [.024,.012,0,.005,.008,15],[.010,.002,0,.003,.002,18],[.023,.001,-.005,.001,.003,20],
 [.024,.008,.018,.014,.004,13],[.012,.011,.003,-.024,.007,9],[.034,.005,.009,.023,.005,10],
 [.023,.005,-.012,.011,.004,12]
];
function hairStyle(parent,fine,s,c,rows){
 const [height,width,lean,sweep,depth,count]=cuts[s.cut];
 const hair=new Batch(),band=new Batch();
 // The hairline follows the temples, passes above the ears and tapers at the nape.
 function cap(a,t,desiredY=null){
  const f=cos(a),back=max(0,-f),base=.030-.080*back-.018*sin(a)**4;
  const crown=.122+height;
  if(desiredY!==null)t=Math.asin(min(1,max(0,(desiredY-base)/(crown-base))))*2/PI;
  const u=t*PI*.5,top=sin(u),y=base+(crown-base)*top;
  const ridges=cos(count*(a+s.part*t*.76)+.75*sin(a*6+t*4))*.5+.5;
  const [w,d,mid]=sample(rows,y);
  const b=cos(u)*(1+top*.12);
  const curl=s.cut===3?.003*cos(a*7+16*t):0;
  const bulge=width+depth*ridges+height*.24*max(0,f)+curl;
  const offset=.0035+depth*ridges*.47;
  const lift=top**3*max(0,min(1,(y-.068)/.045)),cover=min(1,(1-t)*9);
  const x=sin(a)*max((w+offset)*cover,(.079+bulge)*b)+lean*s.part*lift;
  const profile=f>0?(.099+bulge)*b:max(0,(.099+bulge)*b-.012*back);
  const z=mid-f*max((d+offset)*cover,profile)+sweep*lift;
  return [x,y,z,shade(c.hair,.50+top*.24+ridges*.62)];
 }
 hair.grid(fine?68:26,fine?19:9,(u,v)=>cap(tau*u,v));
 if(fine){
  for(let i=0;i<13;i++){
   const a=(i-6)*.18,tint=shade(c.hair,1.5+.55*sin(i*19.7)),ridge=[];
   for(let j=0;j<=11;j++){
    const t=.154+j*.061;
    const angle=a-s.part*t*.73+.029*cos(8*t+i*.44);
    const [x,y,z]=cap(angle,t);
    ridge.push([x+.0009*sin(angle),y+.001*t,z-.0009*cos(angle)]);
   }
   hair.cord(ridge,.00165,tint,16,5,.79);
  }
 }
 for(const k of [-1,1])hair.oval([.072*k,.009,-.015],[.006,.023,.012],c.hair,10,7,k*.10);
 if(s.cut===4||s.cut===7){
  hair.oval([0,.082,.108],[.044,.047,.042],c.hair,18,12);
  if(s.cut===7)hair.oval([0,.022,.129],[.032,.083,.027],shade(c.hair,.92),16,10,-.05);
 }
 if(s.cut===3||s.cut===5){
  for(let i=0;i<10;i++){
   const [x,y,z]=cap(tau*i/10,.48+.11*sin(i*34));
   hair.oval([x*.92,y-.009,z*.92],[.024,.023,.022],shade(c.hair,.86+.16*cos(i*23)),fine?11:6,fine?8:5);
  }
 }
 const bandHue=s.hero?white:c.deep;
 band.grid(fine?48:24,6,(u,t,i,j)=>{
  const a=u*tau,f=cos(a),r=[.001,.0031,.0043,.0044,.0043,.0031,.001][j];
  const [x,y,z]=cap(a,0,.025+.024*t-.029*max(0,-f));
  return [x+r*sin(a),y,z-r*f,j===2||j===3?c.muted:bandHue];
 });
 if(s.hero){
  const visor=new Batch();
  visor.grid(fine?34:14,6,(u,v)=>{
   const a=(u-.5)*2.65,f=cos(a),edge=.071*v*f;
   const [x,y,z]=cap(a,0,.039);
   return [x+.022*v*f*sin(a),y-.011*v-.009*v*(1-f),z-edge,v>.90?c.muted:c.sleeve];
  },false);
  const brim=visor.build(parent,'stitched-visor',.59);brim.material.side=T.DoubleSide;
 }
 hair.build(parent,'swept-hair-locks',.55);
 band.build(parent,'fabric-headband');
}
const builds=[[.92,.934],[.95,1.03],[1,1],[1.063,.987],[1.05,1.10],[.935,.965],[1.06,1.068],[.958,1.09]];
function jersey(chest,s,c,shirt){
 const [waist,shoulder]=builds[s.frame];
 const layers=[
  [-.357,.181*waist,.125],[-.349,.193*waist,.132],[-.326,.194*waist,.137],
  [-.319,.188*waist,.134],[-.312,.195*waist,.137],[-.284,.192*waist,.133],
  [-.232,.188*waist,.134],[-.19,.177*waist,.124],[-.123,.166*waist,.113],
  [-.04,.184,.123],[.023,.202*shoulder,.130],[.086,.219*shoulder,.143],
  [.136,.235*shoulder,.143],[.17,.233*shoulder,.132],[.201,.217*shoulder,.114],
  [.22,.191*shoulder,.108],[.238,.145,.098],[.254,.102,.091],[.266,.076,.076],[.267,.004,.004]
 ];
 function point(a,y,offset=0){
  const [w,d]=sample(layers,y),f=cos(a),side=sin(a);
  const wrinkles=bell(y,-.236,.082)*(.0035*sin(y*112+a*2)+.0024*sin(y*92-4*a))
   +bell(y,-.068,.205)*.0029*sin(a*10+y*3)-.005*bell(y,.12,.1)*bell(side,0,.14);
  const r=offset+wrinkles;
  return [side*(w+r),y,-f*(d+r)];
 }
 const base=new Batch(),panel=new Batch();
 // Shoulder fabric is supplied by the articulated sleeve, not a second rigid cap.
 // The inner flange bridges the trousers when the torso rotates against planted legs.
 panel.grid(32,5,(u,v)=>{
  const r=[.56,.86,.96,.975,.92,.88][Math.round(v*5)],a=tau*u;
  return [.179*r*waist*sin(a),-.432+v*.105,-.122*r*cos(a),c.deep];
 });
 base.grid(34,44,(u,v)=>{
  const a=u*tau,y=-.357+.624*v;
  const tone=.94+.06*cos(a*6)+.035*sin(11*a)+.066*bell(y,.056,.1)-.16*bell(y,-.22,.05);
  return [...point(a,y),shade(white,tone)];
 });
 shirt.vertexColors=true;base.build(chest,'sculpted-performance-jersey',.86,shirt);
 const stripe=(lo,hi,color,offset=.003)=>{
  panel.grid(48,4,(u,v)=>{
   const a=tau*u,y=lo(a)+(hi(a)-lo(a))*v;
   return [...point(a,y,offset),color];
  });
 };
 const cuts=[
  a=>.142-.11*abs(cos(a))**3,
  a=>.017+.092*sin(a),
  a=>.135+.012*cos(a*4),
  a=>.060-.085*sin(a)*s.part,
  a=>-.098+.12*abs(sin(a)),
  a=>.15-.066*abs(cos(a))**1.3,
 ];
 const baseLine=cuts[s.kit];
 stripe(baseLine,a=>baseLine(a)+.034,c.sleeve);
 stripe(a=>baseLine(a)-.012,a=>baseLine(a)-.006,s.hero?white:c.muted);
 if(s.kit===2||s.kit===4)stripe(a=>baseLine(a)-.044,a=>baseLine(a)-.031,c.deep);
 stripe(()=>-.333,()=>-.316,c.deep);
 stripe(()=>-.312,()=>-.308,c.muted);
 stripe(()=>.246,()=>.258,s.kit%2?c.deep:white,.007);
 panel.grid(36,6,(u,v)=>{
  const a=tau*u,r=.078+.009*cos(tau*v);
  return [r*sin(a),.271+.009*sin(tau*v),-.92*r*cos(a),s.kit%2?c.deep:white];
 });
 for(const k of [-1,1]){
  const path=Array.from({length:15},(_,i)=>point(k*(1.23+.07*cos(i*.47)),.178-i*.035,.002));
  panel.cord(path,.0042,c.sleeve,26,6,.4);
 }
 for(let i=0;i<3;i++){
  const a=-.325+i*.041;
  panel.cord([point(a,.098,.004),point(a+.019,.112-.003*i,.004)],.0028,gold,4,5,.1);
 }
 if(s.kit%2){
  for(const k of [-1,1])panel.grid(10,6,(u,v)=>{
   const a=k*(.02+u*.66),y=.248-.028*u-v*(.044-.015*u+.015*sin(u*PI));
   return [...point(a,y,.006),v>.9?c.muted:c.deep];
  },false);
 }
 const trim=panel.build(chest,'technical-yoke-and-collar',.74);trim.material.side=T.DoubleSide;
 return {waist,shoulder};
}
function trainer(shoe,sign,c){
 const rows=[
  [-.215,.003,-.058,-.058],[-.206,.041,-.041,-.067],[-.188,.062,-.032,-.073],[-.156,.069,-.026,-.075],
  [-.126,.070,-.017,-.075],[-.102,.068,-.005,-.075],[-.080,.061,.011,-.072],
  [-.057,.056,.022,-.07],[-.038,.056,.026,-.07],[-.01,.059,.017,-.073],[.022,.057,.018,-.076],
  [.049,.053,.023,-.075],[.072,.039,.01,-.069],[.081,.002,-.02,-.059]
 ];
 for(const [ix,parent] of detail(shoe,'trainer-detail',5.6).entries()){
  const fine=ix===0,boot=new Batch();
  function profile(z){
   const [w,top,b]=sample(rows,z),d=.009*bell(z,-.155,.049)*sign;
   return {w,top,b,d};
  }
  const sections=[[-1,0],[-.93,.41],[-.58,.87],[0,1],[.58,.87],[.93,.41],[1,0],[1.03,-.051],[1.06,-.16],[1.02,-.225],[.86,-.26],[0,-.27],[-.86,-.26],[-1.02,-.225],[-1.06,-.16],[-1.03,-.051]];
  boot.grid(sections.length,rows.length-1,(u,v,i,j)=>{
   const z=rows[j][0],{w,top,b,d}=profile(z),[a,r]=sections[i];
   const colour=r<=-.22?charcoal:r<=-.13?white:r<0?c.muted:r<.5?(z>.017?c.deep:C(0xbad1e2)):white;
   return [a*w+d,r<0?b+r*.076*min(1,w/.038):b+r*(top-b),z,colour];
  });
  if(fine){
   for(let k=0;k<5;k++){
    const z=-.126+k*.018,{top,d}=profile(z);
    boot.cord([[-.034+d,top-.006,z],[d,top+.004,z+.006],[.034+d,top-.006,z+.009]],.0028,C(0xd8e4ef),8,5);
   }
   for(let k=0;k<9;k++){
    const z=-.173+k*.026,{w,b,d}=profile(z);
    boot.cord([[d-w*.73,b-.02,z],[d,b-.02,z+.006],[d+w*.73,b-.02,z]],.0018,charcoal,4,4);
   }
  }
  for(const k of [-1,1]){
   const points=[-.147,-.124,-.092,-.058,-.028,0,.043].map((z,i)=>{
    const {w,b,d}=profile(z);return [d+w*.97*k,b+.012+i*.004,z];
   });
   boot.cord(points,.0056,c.sleeve,12,5,.42);
  }
  boot.build(parent,'mesh-upper-and-herringbone-sole',.72);
 }
}
export function dress({head,chest,legs,colors,shirt},s){
 const c=Object.fromEntries(Object.entries(colors).map(([k,m])=>[k,m.color]));
 head.scale.set(.979+s.jaw*.024,.991+.006*s.frame,.985+.012*s.tilt);
 const expressions=portrait(head,s,c);
 const fit=jersey(chest,s,c,shirt);
 legs.forEach((leg,i)=>trainer(leg.shoe,i?1:-1,c));
 return {expressions,...fit};
}
export function removeKit(groups,keep){
 for(const group of groups){
  group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material!==keep)o.material.dispose()});
  group.clear();
 }
}
