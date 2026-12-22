// World-space impact geometry shared by arena cameras and reduced-motion settings.
const roster={
 fire:'fire',fireSmash:'fire',racketBlaze:'fire',powerSurge:'fire',
 ice:'ice',iceVolley:'ice',racketFrost:'ice',racketSouthernCross:'ice',
 water:'water',waterVolley:'water',starBloom:'water',wind:'wind',windVolley:'wind',racketGale:'wind',racketLawnBlade:'wind',speedSurge:'wind',
 earth:'earth',earthSmash:'earth',racketClaySun:'earth',staminaHex:'earth',
 lightning:'thunder',thunderSmash:'thunder',racketNeonBreak:'thunder',
 racketPulse:'star',racketCrown:'star',racketNova:'star',moonLob:'star',superCounter:'star',rescue:'star',taichi:'star',starEclipse:'star'
};
export function signatureElement(id){return Object.hasOwn(roster,id)?roster[id]:null;}
export const SIGNATURE_PALETTES=Object.freeze({
 fire:[0xff260b,0xff8a1a,0xffef8b],ice:[0x357aff,0x9bedff,0xfaffff],water:[0x0f80ff,0x3ddbe0,0xe9ffff],
 wind:[0x149757,0x62f397,0xedffca],earth:[0x865035,0xd78446,0xffe0a9],
 thunder:[0x6148fa,0xb582ff,0xefedff],star:[0x8e58f4,0xf7c65f,0xfff7d2]
});
const typ=['fire','ice','water','wind','earth','thunder','star'];
// Design budget per element: solid debris can carry the impact instead of
// borrowing fire's long flame tongues. All distances are world metres.
export const SIGNATURE_PROFILES=Object.freeze(Object.fromEntries(Object.entries({
 fire:{rays:24,length:2.75,width:.23,motes:92,speed:1.33,size:.019,spread:1.32,light:1.38},
 ice:{rays:21,length:2.14,width:.112,motes:112,speed:1.62,size:.073,spread:1.29,light:1.23},
 water:{rays:22,length:2.58,width:.196,motes:120,speed:1.72,size:.037,spread:1.16,light:1.28},
 wind:{rays:21,length:2.86,width:.22,motes:99,speed:1.64,size:.024,spread:1.03,light:1.24},
 earth:{rays:18,length:1.93,width:.146,motes:108,speed:1.57,size:.088,spread:1.55,light:1.20},
 thunder:{rays:23,length:2.88,width:.077,motes:104,speed:1.76,size:.027,spread:1.28,light:1.36},
 star:{rays:22,length:2.64,width:.155,motes:108,speed:1.62,size:.037,spread:1.38,light:1.28},
}).map(([k,v])=>[k,Object.freeze(v)])));
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
const rand=(i,s)=>{const x=Math.sin(i*17.837+s*32.461)*18743.239;return x-Math.floor(x);};
export const IMPACT_DELAY=.025;
export function signatureBeat(film){
 if(!film)return null;
 const {age=0,duration=2.6,feature,impactTime=1.56}=film;
 return feature==='tactical'?age-duration*.46:feature==='emergency'?age-impactTime:2.6*age/duration-1.56;
}
export function signatureTiming(age,reduced=false){
 const a=age-IMPACT_DELAY;
 return {visible:a>0&&a<(reduced?.31:.60),age:Math.max(a,0),growth:1-Math.exp(-Math.max(a,0)*14)};
}
export function signatureCameraWeight(beat,reduced=false){
 if(reduced)return 0;
 // Deliberate side insert: reach the keyframe before the ball; leave after the blast.
 return ease((beat+.29)/.19)*(1-ease((beat-.31)/.31));
}
export function sideStrikeCamera(T,camera,actor,point,side,beat,reduced=false){
 const weight=signatureCameraWeight(beat,reduced);
 if(!weight||!point||!actor)return false;
 const sign=side===1?-1:1,p=new T.Vector3(point.x,point.y,point.z);
 const chest=actor.localToWorld(new T.Vector3(0,Math.min(1.42,p.y),0));
 const dx=p.x-chest.x,lateral=Math.abs(dx)>.14?Math.sign(dx):sign;
 const nominal=new T.Vector3(lateral,.15,-sign*.46).normalize();
 const target=p.clone().lerp(chest,.10).add(new T.Vector3(0,.03,0));
 const narrow=clamp((.94-camera.aspect)/.54);
 const eye=target.clone().addScaledVector(nominal,1.44+narrow*.78+Math.max(0,p.y-2.3)*.18);
 const old=camera.quaternion.clone();camera.position.lerp(eye,weight);camera.lookAt(target);
 camera.quaternion.slerp(old,1-weight);camera.fov+=(36+narrow*3-camera.fov)*weight;
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return true;
}
const vert=`
 attribute float seed; varying vec2 vUv; varying vec4 vClip; varying float vSeed;
 void main(){vUv=uv;vSeed=seed;vClip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=vClip;}
`;
const frag=`
 uniform vec3 uShade,uMain,uCore;
 uniform vec2 uCenter;uniform float uAspect,uGap,uAge,uOpacity,uType;
 varying vec2 vUv;varying vec4 vClip;varying float vSeed;
 float hash(float x){return fract(sin(x*91.731)*43758.545);}
 float noise(float x){float a=floor(x),t=fract(x);return mix(hash(a),hash(a+1.),t*t*(3.-2.*t));}
 void main(){
  vec2 p=vClip.xy/vClip.w-uCenter;p.x*=uAspect;
  float clear=smoothstep(uGap,uGap*1.7,length(p));
  float u=vUv.x,y=(vUv.y-.5)*2.,t=uAge;
  float wave=noise(u*15.+vSeed*19.-t*15.)*.54+noise(u*33.+vSeed*111.-t*21.)*.26;
  float electric=step(4.5,uType)*(1.-step(5.5,uType));
  float wind=step(2.5,uType)*(1.-step(3.5,uType));
  float fire=1.-step(.5,uType);
  float crystal=step(.5,uType)*(1.-step(1.5,uType));
  float water=step(1.5,uType)*(1.-step(2.5,uType));
  float stone=step(3.5,uType)*(1.-step(4.5,uType));
  float star=step(5.5,uType);
  float facets=abs(fract(u*12.+vSeed*13.+sign(y)*.14)-.5)*2.;
  float froth=pow(max(0.,sin(u*117.-t*53.+vSeed*17.+y*8.)),8.);
  float dust=noise(u*57.-vSeed*123.+y*4.-t*20.);

  float v=abs(y+(wave-.37)*(.48+fire*.64+wind*.36));
  float softContour=1.-smoothstep(.15+crystal*.28+electric*.19,.98,v);
  float envelope=smoothstep(0.,.12,u)*(1.-smoothstep(.66,1.,u));
  float detail=max(.05,1.-v*1.18-(1.-wave)*(.7+wind*.4));
  float lumen=pow(detail,2.3);
  float veins=pow(max(0.,1.-abs(y*.82+sin(u*45.-t*38.+vSeed*20.)*.35)*3.2),2.);
  vec3 shade=mix(uShade,uMain,clamp(detail*1.32+veins*.29,0.,1.));
  shade=mix(shade,uCore,clamp(lumen*.95+veins*(.19+electric*.47),0.,1.));
  shade=mix(shade,mix(uMain,uCore,step(.66,facets)),crystal*.69);
  shade=mix(shade,uCore,water*froth*.58+star*veins*.23);
  shade=mix(shade,mix(uShade,uMain,dust),stone*.77);
  float alpha=clear*envelope*softContour*(.34+wave*.63+veins*.18)*uOpacity*mix(1.,.44+.56*dust,stone);
  if(alpha<.009)discard;
  gl_FragColor=vec4(shade,alpha);
 }
`;
export function createSignatureImpact(T,scene){
 const N=24,S=24,P=120,grid=N*2*(S+1)*2;
 const pos=new Float32Array(grid*3),uv=new Float32Array(grid*2),seeds=new Float32Array(grid),index=[];
 for(let b=0;b<N*2;b++){
  for(let j=0;j<=S;j++)for(let k=0;k<2;k++){const n=b*(S+1)*2+j*2+k;uv[n*2]=j/S;uv[n*2+1]=k;seeds[n]=rand(b>>1,13);}
  for(let j=0;j<S;j++){const n=b*(S+1)*2+j*2;index.push(n,n+1,n+2,n+1,n+3,n+2);}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('seed',new T.BufferAttribute(seeds,1));g.setIndex(index);
 const U={uShade:{value:new T.Color()},uMain:{value:new T.Color()},uCore:{value:new T.Color()},uCenter:{value:new T.Vector2()},uAspect:{value:1},uGap:{value:.025},uAge:{value:0},uOpacity:{value:0},uType:{value:0}};
 const m=new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:frag,transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const mesh=new T.Mesh(g,m);mesh.name='signature-volumetric-plumes';mesh.frustumCulled=false;mesh.renderOrder=7;mesh.visible=false;scene.add(mesh);
 const debris=new T.Group();debris.name='signature-instanced-debris';scene.add(debris);
 const cluster={};
 const starShape=new T.Shape();
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,r=i%2?.27:1,x=Math.cos(a)*r,y=Math.sin(a)*r;
  if(i)starShape.lineTo(x,y);else starShape.moveTo(x,y);
 }
 starShape.closePath();

 for(const k of typ){
  const hard=k==='ice'||k==='earth',water=k==='water';
  const geometry=k==='ice'?new T.OctahedronGeometry(1):k==='earth'?new T.IcosahedronGeometry(1,0):water?new T.SphereGeometry(1,8,5):k==='star'?new T.ExtrudeGeometry(starShape,{depth:.34,bevelEnabled:false,steps:1}).translate(0,0,-.17):new T.OctahedronGeometry(1);
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:hard?(k==='ice'?.19:.92):.28,metalness:k==='ice'?.13:0,
   flatShading:hard,emissive:SIGNATURE_PALETTES[k][0],emissiveIntensity:hard?.21:water?.30:.76,transparent:k==='ice'||water,opacity:k==='ice'?.80:water?.76:1,depthWrite:!(k==='ice'||water)});
  const obj=new T.InstancedMesh(geometry,material,P);obj.frustumCulled=false;obj.count=0;obj.visible=false;debris.add(obj);cluster[k]=obj;
  for(let i=0;i<P;i++)obj.setColorAt(i,new T.Color(SIGNATURE_PALETTES[k][i%10<2?2:i%10<7?1:0]).multiplyScalar(.76+rand(i,21)*.45));
 }
 const center=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),view=new T.Vector3(),screen=new T.Vector3(),edge=new T.Vector3(),dir=new T.Vector3(),across=new T.Vector3(),twist=new T.Vector3(),base=new T.Vector3(),q=new T.Quaternion(),object=new T.Object3D(),axis=new T.Vector3(0,1,0);
 let last=null,activeRibbons=0,activeMotes=0,paintLayer=null;
 const moteXYZ=new Float32Array(P*3),moteSize=new Float32Array(P);
 const geomMatrix=new T.Matrix4(),geomPoint=new T.Vector3();
 function clear(){mesh.visible=false;if(last)cluster[last].visible=false;last=null;}
 function update(id,point,age,camera,{film=false,reduced=false,low=false,ballPoint=null}={}){
  const k=signatureElement(id),a=signatureTiming(age,reduced);
  if(!k||!a.visible||![point?.x,point?.y,point?.z].every(Number.isFinite)){if(last)clear();return false;}
  if(last&&last!==k)cluster[last].visible=false;
  last=k;let idSeed=0;for(let j=0;j<id.length;j++)idSeed=(idSeed*31+id.charCodeAt(j))%277;
  const spec=SIGNATURE_PROFILES[k],t=a.age,growth=a.growth,fade=(1-ease((t-.16)/.47));
  const f=k==='fire',i=k==='ice',w=k==='water',v=k==='wind',e=k==='earth',l=k==='thunder',star=k==='star';
  const scale=film?1:.62,density=reduced?8:low?17:N,n=Math.min(spec.rays,density);
  center.set(point.x,point.y,point.z);camera.getWorldQuaternion(q);
  right.set(1,0,0).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q);view.set(0,0,1).applyQuaternion(q);
  const anchor=ballPoint??center;screen.copy(anchor).project(camera);
  edge.copy(anchor).addScaledVector(up,.086).project(camera);
  U.uCenter.value.set(screen.x,screen.y);U.uAspect.value=camera.aspect;U.uGap.value=Math.max(.015,Math.abs(edge.y-screen.y));U.uAge.value=t;U.uOpacity.value=spec.light*fade*(reduced?.65:1);
  U.uType.value=typ.indexOf(k);SIGNATURE_PALETTES[k].forEach((c,j)=>[U.uShade,U.uMain,U.uCore][j].value.setHex(c));
  // Double-crossed strips model a jagged ribbon in 3D, not a sprite glued to the lens.
  for(let b=0;b<n;b++){
   const baseAngle=b*2.399963+rand(b,1)*.47+(f?0:rand(idSeed,39)*.93),power=rand(b,2),seed=rand(b,7);
   const long=spec.length*(.25+.75*power)*growth*scale;
   const start=.09+(b%3)*.023+t*.20;
   for(let j=0;j<=S;j++){
    const u=j/S;
    const curl=v?(u*u*(1.25+power*.88)+t*2.2)*(b%3===0?-1:1):w?(u*u*.72*Math.sin(b*2.1)-u*.12):star?u*.25*(b%2?1:-1):0;
    const angle=baseAngle+curl,c=Math.cos(angle),s=Math.sin(angle);
    const depth=(rand(b,3)-.5)*(i?1.05:1.28);
    dir.copy(right).multiplyScalar(c).addScaledVector(up,s).addScaledVector(view,depth).normalize();
    across.copy(right).multiplyScalar(-s).addScaledVector(up,c);twist.crossVectors(dir,across).normalize();
    const flicker=Math.sin(u*(11+seed*7)-t*17+b)*Math.sin(Math.PI*u);
    const forkSign=b%2?1:-1;
    const segment=j/3,h0=rand(b*67+Math.floor(segment),12)-.50,h1=rand(b*67+Math.floor(segment)+1,12)-.50;
    const zig=(h0+(h1-h0)*(segment%1))*((u<.1)?u*10:1);
    const jitter=l?zig*(.66+.22*power)+Math.max(0,u-.30)*.16*forkSign:
     i||e?zig*.19:flicker*(v?.24:f?.17:w?.13:.11);
    const offset=(jitter*(l?.93:v?.38:.25)*growth+u*u*(w?.23:star?.045:0))*scale;
    base.copy(dir).multiplyScalar(start+u*long).addScaledVector(across,offset).addScaledVector(twist,Math.sin(u*9+b)*u*(w?.23:.13)*growth);
    base.y+=t*t*(f?1.6:v?.62:w?-2.5:e?-3.1:i?-1.5:-.40)*(u+.12);
    const lip=Math.pow(Math.max(0,Math.sin(Math.PI*(.017+u*.976))),i?.48:e?.91:f?.90:l?.30:.65);
    const turbulence=f?.61+.23*Math.sin(u*19+b)+.15*Math.sin(u*36-b*3-t*24):
     (i||e)?(.40+.47*Math.abs(1-2*(j%5)/5)):(w?.81:v?.72:.75)+.17*Math.sin(u*19+b);
    const weight=f?(.040+.22*power)*(.28+.72*growth):spec.width*(.31+power*.71);
    const width=weight*lip*turbulence*scale;
    const turn=u*2.2+t*5.0+seed*6.2,co=Math.cos(turn),si=Math.sin(turn);
    for(let cross=0;cross<2;cross++)for(let edge=0;edge<2;edge++){
     const q=(2*edge-1)*width*(cross?.57:1);
     const a=across,basis=twist,cc=cross?-si:co,ss=cross?co:si,ix=((b*2+cross)*(S+1)*2+j*2+edge)*3;
     pos[ix]=base.x+q*(a.x*cc+basis.x*ss);
     pos[ix+1]=base.y+q*(a.y*cc+basis.y*ss);
     pos[ix+2]=base.z+q*(a.z*cc+basis.z*ss);
    }
   }
  }
  g.attributes.position.needsUpdate=true;g.setDrawRange(0,n*2*S*6);activeRibbons=n;mesh.position.copy(center);mesh.visible=true;
  const inst=cluster[k],count=reduced?18:low?Math.round(spec.motes*.62):spec.motes;activeMotes=count;inst.count=count;inst.visible=true;
  for(let j=0;j<count;j++){
   const angle=j*2.399963+(rand(j,2)-.5)*.83;
   dir.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle)).addScaledVector(view,(rand(j,3)-.5)*spec.spread).normalize();
   if(e)dir.addScaledVector(view,-.30).normalize();
   const speed=(.64+rand(j,4)**1.55*4.15)*spec.speed;
   object.position.copy(center).addScaledVector(dir,.125+t*speed*scale);
   object.position.y+=t*t*(f?2.8:v?1.1:w?-5.9:e?-6.2:i?-4.0:.56);
   if(e&&j%3===0)object.position.y+=t*((2.2+rand(j,31)*2.55)-t*2.4);
   if(w&&j%4===0)object.position.y+=t*(2.2+rand(j,29)*1.8);
   object.position.y=Math.max(.045,object.position.y);
   const chunkFactor=e?(j%11===0?.77:j%4===0?.46:.25):i?(j%7===0?.82:j%4===0?.61:.42):1;
   const size=(.008+rand(j,5)**1.95*spec.size*chunkFactor)*scale*(.77+.23*fade)*Math.max(.05,fade);
   object.scale.set(size*(i?.60:w?.74:1),size*(f?1.7+speed*.57:i?2.8:e?1.1:w?1.8:l?3.4:star?1.0:1.5),size*(e?1.24:.75));
   object.quaternion.setFromUnitVectors(axis,dir);object.rotateY(t*(3+rand(j,8)*8)+j);
   object.updateMatrix();inst.setMatrixAt(j,object.matrix);
   object.position.toArray(moteXYZ,j*3);moteSize[j]=size;
  }
  inst.instanceMatrix.needsUpdate=true;return true;
 }
 // The software tier projects the same animated world vertices and particles.
 // It keeps the ball readable with a screen-space clear zone, just like GLSL.
 function paint(c,project,w,h){
  if(!last||!c?.clip)return;
  const original=c;
  if(typeof document!=='undefined'){
   paintLayer??=document.createElement('canvas');
   if(paintLayer.width!==w||paintLayer.height!==h){paintLayer.width=w;paintLayer.height=h;}
   c=paintLayer.getContext('2d')||original;
   if(c!==original)c.clearRect(0,0,w,h);
  }
  const ox=center.x,oy=center.y,oz=center.z;
  const sx=(U.uCenter.value.x+1)*w*.5,sy=(1-U.uCenter.value.y)*h*.5;
  const gap=U.uGap.value*h*.5,colors=SIGNATURE_PALETTES[last].map(n=>'#'+n.toString(16).padStart(6,'0'));
  const projected=(b,j,k)=>{const a=((b*2)*(S+1)*2+j*2+k)*3;return project(ox+pos[a],oy+pos[a+1],oz+pos[a+2]);};
  c.save();
  for(let b=0;b<activeRibbons;b++){
   const left=[],right=[];
   for(let j=0;j<=S;j++){
    const a=projected(b,j,0),p=projected(b,j,1);
    if(!a.inDepth||!p.inDepth||!Number.isFinite(a.x+a.y+p.x+p.y)||Math.abs(a.x)+Math.abs(a.y)+Math.abs(p.x)+Math.abs(p.y)>w*12+h*12)break;
    left.push(a);right.push(p);
   }
   if(left.length<5)continue;
   const a=left[0],tip=left.at(-1);
   if(Math.hypot(tip.x-a.x,tip.y-a.y)<1)continue;
   const f=last==='fire';
   for(const layer of [0,1,2]){
    const width=layer===0?1.68:layer===1?.83:.265,alpha=layer===0?.42:layer===1?.84:.91;
    const grad=c.createLinearGradient(a.x,a.y,tip.x,tip.y);
    const shade=layer===0?colors[0]:layer===1?colors[1]:colors[2];
    grad.addColorStop(0,shade+'00');grad.addColorStop(.15,shade+'ed');
    grad.addColorStop(.52,shade+'cf');grad.addColorStop(.82,colors[layer===2?1:0]+'8d');grad.addColorStop(1,colors[0]+'00');
    c.globalAlpha=clamp(U.uOpacity.value*alpha*(.66+rand(b,33)*.34));
    c.globalCompositeOperation=layer===2?'lighter':'source-over';
    c.fillStyle=grad;
    const contour=[];
    for(const side of [0,1])for(let j=0;j<left.length;j++){
     const z=side?left.length-1-j:j,L=left[z],R=right[z],mx=(L.x+R.x)*.5,my=(L.y+R.y)*.5;
     const sn=Math.sin(z*.98+b*2-U.uAge.value*27),sk=width*(1+(f?.33:.14)*sn);
     const n=(side?1:-1)*sk,shift=layer===2?Math.sin(z*.57+b-U.uAge.value*29)*.39:0;
     contour.push([mx+(R.x-L.x)*(.5*n+shift),my+(R.y-L.y)*(.5*n+shift)]);
    }
    c.beginPath();c.moveTo(...contour[0]);
    for(let j=1;j<contour.length;j++){
     const [x,y]=contour[j],[nx,ny]=contour[(j+1)%contour.length];
     if(last==='thunder'||last==='earth')c.lineTo(x,y);else c.quadraticCurveTo(x,y,(x+nx)*.5,(y+ny)*.5);
    }
    c.closePath();c.fill();
   }
  }
  c.globalCompositeOperation='source-over';
  c.globalAlpha=clamp(U.uOpacity.value*.85);
  for(let j=0;j<activeMotes;j++){
   const h3=j*3,x=moteXYZ[h3],y=moteXYZ[h3+1],z=moteXYZ[h3+2],a=project(x,y,z),b=project(x,y+moteSize[j]*.85,z);
   if(!a.visible||!b.inDepth||!Number.isFinite(a.x+a.y+b.y))continue;
   const radius=clamp(Math.abs(a.y-b.y),.64,last==='ice'?24:last==='earth'?27:last==='water'?14:7.5);
   if((last==='ice'||last==='earth')&&radius>3.1){
    const obj=cluster[last];
    obj.getMatrixAt(j,geomMatrix);
    const vertices=obj.geometry.attributes.position,px=Math.min(vertices.count,72),facets=[];
    for(let k=0;k<px;k+=3){
     const pp=[];
     for(let x=0;x<3;x++){
      geomPoint.fromBufferAttribute(vertices,k+x).applyMatrix4(geomMatrix);
      pp.push(project(geomPoint.x,geomPoint.y,geomPoint.z));
     }
     if(pp.every(p=>p.inDepth&&Number.isFinite(p.x+p.y))){
      const [u,v,w]=pp,cross=(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);
      if(cross<-.09)facets.push({pp,cross});
     }
    }
    for(const {pp,cross} of facets){
     c.fillStyle=colors[(-cross>radius*radius*.92)?1:rand(j+pp[0].x,3)<.42?0:2];
     c.beginPath();c.moveTo(pp[0].x,pp[0].y);c.lineTo(pp[1].x,pp[1].y);c.lineTo(pp[2].x,pp[2].y);c.closePath();c.fill();
    }
    if(facets.length)continue;
   }
   c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.y-sy,a.x-sx));c.fillStyle=colors[j%7<2?2:j%7<5?1:0];
   if(last==='earth')c.globalCompositeOperation='source-over';
   c.beginPath();
   if(last==='water'){c.moveTo(radius*1.44,0);c.bezierCurveTo(.2*radius,-.85*radius,-radius,-.64*radius,-radius,0);c.bezierCurveTo(-radius,.64*radius,0,.81*radius,radius*1.44,0);c.closePath();}
   else if(last==='star'){for(let z=0;z<8;z++){const r=radius*(z%2?.26:1.4),u=z*Math.PI/4;z?c.lineTo(Math.cos(u)*r,Math.sin(u)*r):c.moveTo(r,0);}c.closePath();}

   else{c.moveTo(-radius*.88,-radius*.23);c.lineTo(radius*.27,-radius*.57);c.lineTo(radius*(last==='ice'?1.27:1.60),0);c.lineTo(radius*.12,radius*.45);c.lineTo(-radius*.73,radius*.33);c.closePath();}
   c.fill();if((last==='ice'||last==='water')&&radius>2){c.globalAlpha*=.62;c.fillStyle=colors[2];c.beginPath();c.ellipse(.09*radius,-.20*radius,.32*radius,.13*radius,-.1,0,Math.PI*2);c.fill();}
   c.restore();
  }
  c.restore();
  if(c!==original&&paintLayer){
   c.save();c.globalCompositeOperation='destination-out';
   const feather=c.createRadialGradient(sx,sy,gap*.52,sx,sy,gap*1.48);
   feather.addColorStop(0,'#000');feather.addColorStop(1,'#0000');
   c.fillStyle=feather;c.fillRect(sx-gap*1.5,sy-gap*1.5,gap*3,gap*3);c.restore();
   original.drawImage(paintLayer,0,0,w,h);
  }
 }
 return {update,clear,paint,group:mesh,debris};
}
