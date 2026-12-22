import * as T from '../vendor/three.module.js';
import {beveledBox} from './model-detail.mjs?v=11';

const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const mix=(a,b,x)=>a+(b-a)*x;
const rad=Math.PI*2;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const gold=0xfbd685;
const cool=0x9acdea;
export function victoryFrame(age,duration,final=false){
 const u=clamp(age/duration,0,1),cut=u>=.54, part=cut?(u-.54)/.46:u/.54;
 const angle=cut?mix(.27,-.14,ease(part)):mix(-.78,-.32,ease(part));
 const radius=cut?mix(5.4,6,ease(part)):mix(8.8,6.2,ease(part));
 return {u,cut,angle,radius,y:cut?mix(2.65,2.8,ease(part)):mix(1.08,2.15,ease(part)),
   lift:mix(-.17,0,ease(u/.31)),spin:mix(-.6,.13,ease(u)),
   black:Math.max(1-ease(u/.105),1-ease((1-u)/.085)),
   flare:(final?1:.6)*Math.exp(-Math.pow((u-.56)/.08,2)),
   confetti:ease((u-.19)/.34)*(1-ease((u-.93)/.07))};
}
export function victoryResolution(w,h,dpr=1,{quality='auto',gpu=true}={}){
 w=Math.max(1,w);h=Math.max(1,h);dpr=Number.isFinite(dpr)?Math.max(1,dpr):1;
 const ultra=gpu&&quality==='ultra',mobile=Math.min(w,h)<700;
 const budget=ultra?8_294_400:gpu?(mobile?1_900_000:3_400_000):1_900_000;
 const cap=ultra?3:quality==='low'?1:1.8;
 return Math.min(ultra?Math.max(dpr,Math.min(3840/Math.max(w,h),2160/Math.min(w,h))):dpr,cap,Math.sqrt(budget/(w*h)),3840/Math.max(w,h));
}
function material(color,metal=.5,rough=.33,extras={}){
 return new T.MeshPhysicalMaterial({color,metalness:metal,roughness:rough,clearcoat:.42,clearcoatRoughness:.21,...extras});
}
function add(parent,geometry,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geometry,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function ring(parent,r,t,mat,y,detail=64){
 const obj=add(parent,new T.TorusGeometry(r,t,12,detail),mat,0,y,0);obj.rotation.x=-Math.PI/2;return obj;
}
function smoothLathe(coords,n){
 const pts=coords.map(([r,y])=>vec(r,y,0));
 const smooth=new T.CatmullRomCurve3(pts,false,'centripetal');
 const p=smooth.getPoints(pts.length*4).map(p=>new T.Vector2(Math.max(0,p.x),p.y));
 p[0].x=pts[0].x;p[p.length-1].x=pts[pts.length-1].x;
 return new T.LatheGeometry(p,n);
}
function stars(parent,mat){
 const shape=new T.Shape();
 for(let i=0;i<8;i++){const a=rad*i/8,r=i%2?.115:.29;shape[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)}
 shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:.044,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.024,bevelThickness:.021,curveSegments:10});
 return add(parent,g,mat,0,2.34,.65);
}
// Gold chasing on the bowl shares a single mesh across all flutes.
function chaseBowl(parent,finish,final,detail){
 const p=[],indices=[];
 const turns=final?24:18,rows=detail>40?13:9;
 for(let j=0;j<turns;j++){
  const theta=rad*j/turns,offset=p.length/3;
  for(let i=0;i<=rows;i++){
   const u=i/rows,s=Math.sin(Math.PI*u),a=theta+.103*u;
   const r=.317+.344*u-.045*u*u, y=1.12+.40*u;
   for(let h=-1;h<=1;h++){
    const radius=r+.037*Math.sin(Math.PI*u)+(h===0?.013*s:0);
    const t=a+h*.08*s;
    p.push(radius*Math.sin(t),y,radius*Math.cos(t));
   }
   if(i)for(let h=0;h<2;h++){
    const n=offset+(i-1)*3+h;
    indices.push(n,n+1,n+3,n+1,n+4,n+3)
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(indices);geo.computeVertexNormals();
 add(parent,geo,finish).name='gadrooned-gold-petals';
}
export function buildVictoryTrophy(final=false,detail=64,enamelColor){
 const group=new T.Group();
 group.name=final?'星冠大師獎盃':'聯盟獎盃';
 const bronze=material(0x965229,.58,.29),trim=material(final?gold:0xecd18e,.57,.25),cupGold=material(final?0xf7bd55:0xeebd67,.55,.29);
 const black=material(0x16233a,.38,.34), enamel=material(enamelColor??(final?0x0e5a80:0x146564),.19,.24);
 const nozzle=detail;
 // Rounded stepped plinth and a genuinely hollow, swept cup.
 add(group,smoothLathe([[0,.01],[.60,.01],[.69,.025],[.716,.07],[.70,.17],[.61,.2],[.57,.22],[.57,.36],[.52,.39],[0,.39]],nozzle),black);
 ring(group,.665,.018,trim,.139,nozzle);ring(group,.565,.018,trim,.255,nozzle);
 const plaque=add(group,beveledBox(T,.18),trim,0,.299,.574);
 plaque.scale.set(.47,.12,.042);plaque.name='engraved-plinth';
 add(group,new T.BoxGeometry(.365,.046,.005),enamel,0,.299,.596);
 for(const sign of [-1,1])add(group,new T.SphereGeometry(.012,8,5),bronze,.21*sign,.29,.598);
 const controls=[[0,.39],[.34,.39],[.37,.42],[.34,.48],[.25,.54],[.157,.65],[.135,.86],[.236,1.035],[.29,1.065],[0,1.09]];
 add(group,smoothLathe(controls,nozzle),cupGold);
 ring(group,.292,.021,trim,1.066,nozzle);
 const bowl=[[0,1.02],[.23,1.03],[.31,1.10],[.43,1.22],[.535,1.365],[.63,1.58],[.689,1.79],[.72,1.97],[.725,2.030],[.72,2.070],[.681,2.074],[.656,2.035],[.642,1.88],[.60,1.67],[.51,1.46],[.418,1.34],[.27,1.23],[.135,1.186],[0,1.186]];
 add(group,smoothLathe(bowl,nozzle),cupGold);ring(group,.714,.029,trim,2.056,nozzle);
 chaseBowl(group,trim,final,detail);
 ring(group,.613,.012,trim,1.53,nozzle);ring(group,.655,.012,trim,1.67,nozzle);
 for(const side of [-1,1]){
  const path=new T.CatmullRomCurve3([[.675,1.91,0],[.98,2.015,.035],[1.18,1.84,.035],[1.13,1.60,.035],[.87,1.349,.02],[.485,1.295,0]].map(([x,y,z])=>vec(side*x,y,z)));
  add(group,new T.TubeGeometry(path,Math.max(30,detail/2),.058,14,false),trim);
  for(const [x,y,r] of [[.697,1.914,.077],[.511,1.3,.062]])add(group,new T.SphereGeometry(r,18,12),cupGold,side*x,y,0);
 }
 const badge=add(group,new T.CylinderGeometry(.185,.185,.034,48),bronze,0,1.64,.660);badge.rotation.x=Math.PI/2;
 const badgeFace=add(group,new T.CylinderGeometry(.147,.147,.038,48),enamel,0,1.64,.680);badgeFace.rotation.x=Math.PI/2;
 const emblem=stars(group,trim);emblem.scale.setScalar(.42);emblem.position.set(0,1.64,.709);
 if(final){
  const crown=new T.Group();group.add(crown);crown.position.y=2.19;
  for(const side of [-1,1]){
   const arch=new T.CatmullRomCurve3([[.678,2.034],[.512,2.123],[.337,2.185],[.148,2.23],[0,2.256]].map(([x,y])=>vec(x*side,y,0)));
   add(group,new T.TubeGeometry(arch,18,.034,9,false),trim);
  }
  const jewel=stars(crown,trim);jewel.position.set(0,.15,0);
  for(const side of [-1,1]){const a=add(crown,new T.SphereGeometry(.048,16,10),trim,side*.23,.02,.04);a.scale.y=1.65}
 }
 return group;
}
function ribbon(renderer,mat,r,y,sweep,theta){
 const arc=add(renderer,new T.TorusGeometry(r,.014,8,76,sweep),mat,0,y,0);
 arc.rotation.set(Math.PI/2+.15,.11,theta);return arc;
}
export function podiumEnvironment(){
 const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');if(!ctx)return null;
 let bg=ctx.createLinearGradient(0,0,0,128);bg.addColorStop(0,'#1b2951');bg.addColorStop(.47,'#183151');bg.addColorStop(.55,'#8398b4');bg.addColorStop(.7,'#10162a');bg.addColorStop(1,'#132537');
 ctx.fillStyle=bg;ctx.fillRect(0,0,256,128);
 for(const [x,y,w,h,col] of [[9,21,18,64,'#fff3c4'],[104,35,42,14,'#c4ecff'],[185,11,14,63,'#fff9e7'],[231,49,14,30,'#ed908d']]){
   ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=8;ctx.fillRect(x,y,w,h);
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;return t;
}
function glStage(canvas,quality,final,reduced=false){
 let renderer;
 try{
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:quality!=='low',powerPreference:'default'});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.36;
  const scene=new T.Scene(),env=podiumEnvironment();if(env)scene.environment=env;
  const camera=new T.PerspectiveCamera(32,1,.09,110);
  const arena=new T.Group();scene.add(arena);
  const ambient=new T.HemisphereLight(0xd0e5ff,0x27212f,2.2),key=new T.DirectionalLight(0xffdf9a,2.9),rim=new T.DirectionalLight(0x8bd7ff,3);
  scene.add(ambient,key,rim);key.position.set(2.8,4.2,3.5);rim.position.set(-4,2,-6);
  const fill=new T.PointLight(0x6ca1f0,36,13,2);fill.position.set(-2.4,2.6,2);scene.add(fill);
  const logo=new T.Group();arena.add(logo);
  const normalTrophy=buildVictoryTrophy(final,quality==='low'?40:70);logo.add(normalTrophy);
  let disposed=false;
  // The champion-only Blender artefact is lazy-loaded, so ordinary matches
  // don't pay its bandwidth or decoding cost.
  if(final&&!reduced)import('./trophy.mjs?v=52').then(({buildLeagueTrophy})=>{
    if(disposed)return;
    const model=buildLeagueTrophy(T),box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    if(!(size.y>.01))return;
    const scale=2.56/size.y;model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    normalTrophy.visible=false;logo.add(model);
  }).catch(()=>{});
  const pedestal=material(0x26374e,.46,.24),mirror=material(0x171f30,.48,.28);
  add(arena,new T.CylinderGeometry(1.8,1.96,.23,80),pedestal,0,-.18,0);
  add(arena,new T.CylinderGeometry(2.12,2.25,.16,80),mirror,0,-.36,0);
  const bulbs=new T.MeshBasicMaterial({color:final?gold:cool}),glaze=new T.MeshBasicMaterial({color:0x709dca,transparent:true,opacity:.57,depthWrite:false});
  ring(arena,1.785,.016,bulbs,-.070,80);ring(arena,2.11,.010,glaze,-.285,80);
  const arrows=new T.Group();arena.add(arrows);
  for(let i=0;i<6;i++)ribbon(arrows,i%2===0?bulbs:glaze,1.46+i*.132,.26+i*.12,Math.PI*(.21+i*.05),i*1.074);
  const columns=new T.Group();scene.add(columns);
  const pillarMat=material(0x2b4163,.48,.29);
  for(let i=0;i<10;i++){
   const a=i*rad/10;const x=Math.cos(a)*4.0,z=Math.sin(a)*4;
   if(z>1.3)continue;
   const p=add(columns,beveledBox(T,.14),pillarMat,x,1.12,z);p.rotation.y=a;p.scale.set(.12,3.1,.12);
   add(columns,new T.CylinderGeometry(.033,.033,2.65,8),glaze,x*.978,1.25,z*.978);
  }
  const count=quality==='low'?70:final?175:118, particles=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false}),count);
  particles.frustumCulled=false;scene.add(particles);
  const rand=(i,n)=>{const val=Math.sin(i*43.23+n*71.838)*91043.189;return val-Math.floor(val)};
  const obj=new T.Object3D(),pcolors=[0xffcb68,0xfff3c8,0x79dfeb,0x7ea9f9,0xf29d81];
  const seeds=Array.from({length:count},(_,i)=>{
    particles.setColorAt(i,new T.Color(pcolors[i%pcolors.length]));
    return [rand(i,1)*rad,rand(i,2),rand(i,3),rand(i,4),rand(i,5)]
  });
  let w=0,h=0;
  function paint(f,rect){
    if(rect.width!==w||rect.height!==h){w=rect.width;h=rect.height;renderer.setPixelRatio(victoryResolution(w,h,globalThis.devicePixelRatio,{quality}));renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<.75?38:32;camera.updateProjectionMatrix()}
    const viewScale=Math.max(1,2.85/(f.radius*2*Math.tan(camera.fov*Math.PI/360)*camera.aspect));
    camera.position.set(Math.sin(f.angle)*f.radius*viewScale,f.y,Math.cos(f.angle)*f.radius*viewScale);camera.lookAt(0,final?1.22:1.06,0);
    logo.position.y=f.lift;logo.rotation.y=f.spin;arrows.rotation.y=-f.u*1.8;
    particles.material.opacity=f.confetti*.86;
    for(let i=0;i<count;i++){
      const [a,r,t,s,k]=seeds[i],l=f.u*(2.1+k),spread=.5+(r*2.9)*ease(f.u*2);
      obj.position.set(Math.sin(a+l*.42)*spread,3.6+t*2.3-l*l*.58,Math.cos(a+l*.42)*spread);
      obj.rotation.set(l*(2+s*4),l*4+a,l*(2+k*3));obj.scale.set((.055+s*.038)*1.7,.042+k*.073,1);
      obj.updateMatrix();particles.setMatrixAt(i,obj.matrix);
    }
    particles.instanceMatrix.needsUpdate=true;
    renderer.render(scene,camera);
  }
  function dispose(){
    disposed=true;const geometries=new Set(),mats=new Set();
    scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)mats.add(o.material)});
    geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());particles.dispose();env?.dispose();renderer.dispose();renderer.forceContextLoss?.();
  }
  return {paint,dispose};
 }catch(e){renderer?.dispose();renderer?.forceContextLoss?.();return null}
}

function canvasStage(canvas,quality,final){
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 let w=0,h=0,ratio=1;
 const tau=Math.PI*2;
 function paint(f,rect){
  if(rect.width!==w||rect.height!==h){w=rect.width;h=rect.height;ratio=victoryResolution(w,h,globalThis.devicePixelRatio,{quality,gpu:false});canvas.width=Math.max(1,Math.floor(w*ratio));canvas.height=Math.max(1,Math.floor(h*ratio))}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const size=Math.min(w*.70,h*.66)*mix(f.cut?.94:.72,f.cut?1:.96,ease(f.u));ctx.translate(w*.5,h*.50);
  ctx.scale(size/280,size/280);
  const aura=ctx.createRadialGradient(0,-18,0,0,-18,183);aura.addColorStop(0,final?'#c18b375f':'#2ba4b063');aura.addColorStop(1,'#18284800');
  ctx.fillStyle=aura;ctx.fillRect(-185,-203,370,370);
  for(let i=0;i<5;i++){
   ctx.beginPath();ctx.ellipse(0,79+i*7,106+i*13,26+i*4,-.05,.12+i*.4+f.u,4.35+i*.41+f.u);ctx.strokeStyle=i%2?'#65c9ef66':'#f9d89978';ctx.lineWidth=i%2?1:1.5;ctx.stroke()
  }
  const podium=ctx.createLinearGradient(-132,64,134,108);podium.addColorStop(0,'#15243b');podium.addColorStop(.58,'#4a6178');podium.addColorStop(1,'#10213a');
  ctx.beginPath();ctx.ellipse(0,97,110,22,0,0,tau);ctx.fillStyle='#13263a';ctx.fill();
  ctx.fillStyle=podium;ctx.fillRect(-110,83,220,14);
  ctx.beginPath();ctx.ellipse(0,83,110,22,0,0,tau);ctx.fillStyle=podium;ctx.fill();ctx.strokeStyle='#d2b875';ctx.lineWidth=1.4;ctx.stroke();
  ctx.save();ctx.translate(0,-11-f.lift*8);ctx.scale(1-.19*Math.abs(f.angle),1);
  const metal=ctx.createLinearGradient(-65,5,64,-19);metal.addColorStop(0,'#74502c');metal.addColorStop(.21,'#ecac51');metal.addColorStop(.36,'#fff2ad');metal.addColorStop(.58,'#b4672e');metal.addColorStop(.72,'#f9ca69');metal.addColorStop(1,'#8f542c');
  ctx.strokeStyle=metal;ctx.lineWidth=8;
  for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(s*38,-81);ctx.bezierCurveTo(s*92,-111,s*86,-37,s*32,-29);ctx.stroke()}
  ctx.fillStyle=metal;ctx.beginPath();ctx.moveTo(-45,-85);ctx.bezierCurveTo(-43,-40,-29,-19,-7,-13);ctx.quadraticCurveTo(-7,10,-21,20);ctx.lineTo(-31,26);ctx.lineTo(31,26);ctx.lineTo(21,20);ctx.quadraticCurveTo(7,10,7,-13);ctx.bezierCurveTo(29,-19,43,-40,45,-85);ctx.closePath();ctx.fill();
  ctx.save();ctx.clip();
  for(let k=-7;k<=7;k++){
    const a=k*.19+f.spin*.18;
    ctx.beginPath();ctx.moveTo(Math.sin(a)*38,-51);
    ctx.quadraticCurveTo(Math.sin(a+.02)*34,-26,Math.sin(a+.10)*20,-17);
    ctx.quadraticCurveTo(Math.sin(a-.04)*24,-34,Math.sin(a)*38,-51);
    ctx.fillStyle=k%2?'#7d3e2847':'#fff5b884';ctx.fill()
  }
  ctx.restore();
  ctx.beginPath();ctx.ellipse(0,-84,45,12,0,0,tau);ctx.fillStyle='#8b5229';ctx.fill();ctx.strokeStyle='#fff0a6';ctx.lineWidth=2.8;ctx.stroke();
  ctx.fillStyle='#173447';ctx.fillRect(-39,27,78,18);ctx.strokeStyle='#be9a62';ctx.lineWidth=1.2;ctx.strokeRect(-39,27,78,18);
  ctx.fillStyle=metal;ctx.fillRect(-17,32,34,8);ctx.fillStyle='#193747';ctx.fillRect(-12,35,24,2);
  ctx.beginPath();ctx.arc(0,-54,13,0,tau);ctx.fillStyle=final?'#166481':'#116560';ctx.fill();ctx.strokeStyle='#ffe096';ctx.stroke();
  function star(x,y,r){ctx.beginPath();for(let i=0;i<8;i++){const a=i*tau/8,rm=i%2?.36:1;ctx[i?'lineTo':'moveTo'](x+Math.sin(a)*r*rm,y+Math.cos(a)*r*rm)}ctx.closePath();ctx.fillStyle='#fff0ad';ctx.fill()}
  star(0,-54,9);if(final)star(0,-128,17);ctx.restore();
  const addColours=['#ffe0a1','#ffe999','#6bdeff','#b7fff0'];
  for(let i=0;i<93;i++){
    const rx=((i*1369)%193)/193,ry=((i*719)%307)/307,a=i*2.4+f.u,x=(rx-.5)*395+Math.sin(a)*31,y=-202+(ry*114)+f.u*(120+ry*108);
    ctx.save();ctx.translate(x,y);ctx.rotate(a+f.u*5);ctx.globalAlpha=f.confetti*(.23+ry*.54);ctx.fillStyle=addColours[i%4];ctx.fillRect(0,0,2.2+ry*3.2,1.3+rx*2.45);ctx.restore()
  }
 }
 return {paint,dispose(){}};
}

export function playVictoryFilm({container,title,subtitle='',final=false,sound=true,quality='auto',onFinish=()=>{}}={}){
 if(!container||!globalThis.document)throw new TypeError('Victory film requires a DOM container');
 const reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const duration=reduced?1.15:final?4.15:3.65;
 const overlay=document.createElement('section');overlay.className='victoryFilm';
 overlay.tabIndex=-1;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','聯盟過關動畫');
 if(final)overlay.classList.add('victoryFilmFinal');if(reduced)overlay.classList.add('victoryFilmReduced');
 const portal=document.createElement('div');portal.className='victoryStage';portal.setAttribute('aria-hidden','true');
 let canvas=document.createElement('canvas');portal.append(canvas);
 const sheet=document.createElement('div');sheet.className='victoryBloom';sheet.setAttribute('aria-hidden','true');
 const mask=document.createElement('div');mask.className='victoryCut';mask.setAttribute('aria-hidden','true');
 const card=document.createElement('header');card.className='victoryTitle';
 const tag=document.createElement('span');tag.textContent=final?'GRAND MASTER · 聯盟總決賽':'STELLAR LEAGUE · 勝利時刻';
 const heading=document.createElement('h2');heading.textContent=title||'過關成功';
 const sub=document.createElement('p');sub.textContent=subtitle;card.append(tag,heading,sub);
 const controls=document.createElement('div');controls.className='victoryControls';
 const rail=document.createElement('div');rail.className='victoryRail';rail.setAttribute('aria-hidden','true');
 const cursor=document.createElement('i');rail.append(cursor);
 const skipBtn=document.createElement('button');skipBtn.type='button';skipBtn.textContent='略過動畫';controls.append(rail,skipBtn);
 overlay.append(portal,sheet,card,controls,mask);container.append(overlay);
 let stage=quality==='cpu'?null:glStage(canvas,quality,final,reduced);
 if(!stage){const replacement=document.createElement('canvas');canvas.replaceWith(replacement);canvas=replacement;stage=canvasStage(canvas,quality,final);overlay.classList.add('victoryFilmCanvas')}
 const lastFocus=document.activeElement;
 let live=true,frame=0,timer=0,origin=performance.now(),drawW=0,drawH=0;
 function finish(shouldNotify){
  if(!live)return false;
  live=false;cancelAnimationFrame(frame);clearTimeout(timer);
  overlay.removeEventListener('keydown',onKey);stage?.dispose();const restore=overlay.contains(document.activeElement);overlay.remove();
  if(restore&&lastFocus?.isConnected)lastFocus.focus?.({preventScroll:true});
  if(shouldNotify)onFinish();return true;
 }
 function onKey(e){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(true)}else if(e.key==='Tab'){e.preventDefault();skipBtn.focus({preventScroll:true})}
 }
 skipBtn.addEventListener('click',()=>finish(true));overlay.addEventListener('keydown',onKey);skipBtn.focus({preventScroll:true});
 function update(ts){
  if(!live)return;
  const ago=Math.max(0,(ts-origin)*.001);
  if(ago>=duration){finish(true);return}
  const state=victoryFrame(reduced?duration*.69:ago,duration,final);
  cursor.style.transform='scaleX('+Math.min(1,ago/duration)+')';sheet.style.opacity=reduced?'.13':state.flare.toFixed(3);mask.style.opacity=reduced?'0':state.black.toFixed(3);
  card.style.opacity=reduced?'1':ease((state.u-.23)*4).toFixed(3);
  try{
   const rect=overlay.getBoundingClientRect();if(rect.width>0&&rect.height>0&&(!reduced||rect.width!==drawW||rect.height!==drawH)){stage?.paint(state,rect);drawW=rect.width;drawH=rect.height}
  }catch{stage?.dispose();stage=null;overlay.classList.add('victoryFilmNoStage')}
  frame=requestAnimationFrame(update)
 }
 // A timer also resolves a film played in an inactive tab, where animation frames may stop.
 timer=setTimeout(()=>finish(true),(duration+.25)*1000);frame=requestAnimationFrame(update);
 return {skip:()=>finish(true),dispose:()=>finish(false),duration,sound};
}
