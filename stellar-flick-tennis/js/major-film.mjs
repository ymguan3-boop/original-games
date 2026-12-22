import * as T from '../vendor/three.module.js';
import {majorById} from './tournaments.mjs?v=24';
import {racket} from './scene.mjs?v=98';
import {CHAMPION_RACKETS} from './champion-rackets.mjs?v=98';
import {createPavilion} from './stadium.mjs';
import {MAJOR_VENUES} from './major-venues.mjs?v=52';
import {createCourt,createNet} from './court-materials.mjs?v=62';
import {cpuRenderer} from './raster.mjs?v=64';
import {buildVictoryTrophy,victoryResolution,podiumEnvironment} from './victory-film.mjs?v=52';

export const MAJOR_STYLES={
 australia:{surface:0x1678c4,outer:0x375aaa,building:0x263864,accent:0x54dbff,sky:0x112743,roof:'sails',notes:[55,62,67,74]},
 france:{surface:0xb35436,outer:0x773a39,building:0x653c39,accent:0xffb183,sky:0x4c293d,roof:'terraces',notes:[53,60,65,69]},
 england:{surface:0x4a823d,outer:0x294d3a,building:0x24464b,accent:0xc6eb88,sky:0x203c4c,roof:'gables',notes:[55,59,62,67]},
 usa:{surface:0x2358ae,outer:0x254756,building:0x192643,accent:0xcdb4ff,sky:0x10122d,roof:'towers',notes:[52,59,64,71]}
};
const aliases={fra:'france',ao:'australia',aus:'australia',australian:'australia',australianOpen:'australia',rg:'france',roland:'france',rolandGarros:'france',french:'france',wimbledon:'england',wim:'england',uk:'england',us:'usa',uso:'usa',usOpen:'usa'};
const stageNames={intro:'開幕',qf:'八強賽',sf:'準決賽',final:'決賽',champion:'冠軍',runnerup:'亞軍','runner-up':'亞軍',semifinalist:'四強',quarterfinalist:'八強',placement:'賽事結束'};
const identities={australia:'aus',france:'fra',england:'wim',usa:'usa'};
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function majorFrame(progress,event='intro',reduced=false){
 const u=clamp(progress),champion=event==='champion',result=champion||['runnerup','runner-up','semifinalist','quarterfinalist','placement'].includes(event),curve=smooth(u);
 const turn={intro:-.32,qf:.04,sf:-.51,final:-.13}[event]??.25;
 const radius=result?9-2*curve:34-11*curve;
 const a=reduced?-.25:turn+(result?.45:.50)*(1-curve);
 return {u,result,champion,a,x:Math.sin(a)*radius,y:result?4.25-1.42*curve:21.4-10.2*curve,z:Math.cos(a)*radius,targetY:result?.95:.05,fade:Math.max(1-smooth(u/.12),1-smooth((1-u)/.12))};
}
export function makeMajorStage(id,event,{gpu=false,quality='auto',width=1024,height=768}={}){
 id=aliases[id]||id;if(!Object.hasOwn(MAJOR_STYLES,id))id='australia';
 const s=MAJOR_STYLES[id],scene=new T.Scene(),forms=[],camera=new T.PerspectiveCamera(53,1,.12,160);
 scene.background=new T.Color(s.sky);
 scene.fog=new T.Fog(s.sky,39,96);
 const ambient=new T.HemisphereLight(0xf0ebff,0x727386,id==='usa'?1.15:1.76);scene.add(ambient);
 const key=new T.DirectionalLight(id==='france'?0xffcba7:0xe3eaff,2.8);key.position.set(-12,20,10);scene.add(key);
 const fill=new T.DirectionalLight(s.accent,2);fill.position.set(14,5,-18);scene.add(fill);
 const mats=new Map(),unit=new T.BoxGeometry();
 const mat=(color,lit)=>{const k=color+':'+lit;if(!mats.has(k))mats.set(k,lit?new T.MeshStandardMaterial({color,roughness:.78}):new T.MeshBasicMaterial({color}));return mats.get(k)};
 const mesh=(geo,color,position,scale,lit=true,parent=scene)=>{
  const o=new T.Mesh(geo,mat(color,lit));o.position.set(...position);o.scale.set(...scale);parent.add(o);forms.push({o,color,unit:geo===unit});return o;
 };
 const box=(x,y,z,w,h,d,c,lit=true,parent=scene)=>mesh(unit,c,[x,y,z],[w,h,d],lit,parent);
 const f=majorFrame(.5,event),result=f.result,ystart=result?-.03:0;
 const place=MAJOR_VENUES[identities[id]],showcase=new T.Group();
 showcase.name='champion-showcase';scene.add(showcase);
 let pavilion=null,court=null;
 const accent=s.accent,ink=s.building;
 box(0,-.25,0,68,.46,75,s.building).userData.floor=-4;
 if(gpu){
  // Use match geometry. Open the camera-side wall for the aerial crane.
  scene.background.set(place.sky);scene.fog.color.set(place.fog);
  pavilion=createPavilion(scene,!result,!result);
  pavilion.setQuality(quality,width,height);
  pavilion.setTheme(place.surface,place);
  court=createCourt(scene);court.surface(place.surface,null,place);
  if(!result)createNet(scene);
  if(f.champion)scene.environment=podiumEnvironment();
 }else{
 box(0,-.07,0,27,.16,38,s.outer).userData.floor=-3;
 box(0,.017,0,11,.02,23.78,s.surface).userData.floor=-2;
 if(id==='england')for(let i=0;i<10;i++)box((i-4.5)*1.1,.031,0,1.1,.006,23.78,i%2?0x4a813f:0x528947).userData.floor=-1;
 for(const x of [-5.485,-4.115,4.115,5.485])box(x,.049,0,.052,.007,23.78,0xf8f2de,false).userData.floor=-.5;
 for(const z of [-11.89,-6.4,6.4,11.89])box(0,.050,z,(Math.abs(z)>10?11:8.25),.008,.056,0xf8f2de,false).userData.floor=-.5;
 box(0,.051,0,.05,.01,12.8,0xf8f2de,false).userData.floor=-.5;
 if(!result){
  box(0,.49,0,11.3,.91,.055,0x303850);box(0,.979,0,11.4,.058,.08,0xf7f5ef,false);
  for(const x of [-5.71,5.71])box(x,.5,0,.113,1.02,.113,s.accent,false);
  for(let i=0;i<57;i++)box((i-28)*.198,.49,.036,.013,.88,.008,0x66728c,false);
  for(let i=0;i<7;i++)box(0,.12+i*.125,.038,11.25,.014,.009,0x66728c,false);
 }
 for(const side of [-1,1]){
  for(let r=0;r<5;r++){
   const x=side*(13.9+r*1.13),z=side*(18.4+r*1.15),h=.60+r*.72;
   box(x,h/2,0,1.12,h,35,ink);box(x,h+.034,0,1.11,.078,35,r%2?s.outer:ink);
   box(0,h/2,z,25.8,h,1.12,ink);box(0,h+.034,z,25.8,.078,1.11,r%2?s.outer:ink);
   for(let i=0;i<29;i++){
    const palette=[accent,0x8494b4,0xe5ac81,0x475c77,0xdadcfa],c=palette[(i*37+r*17)%palette.length];
    if((i+r)%11!==0){
     box(x,h+.24,(i-14)*1.16,.5,.35,.54,c).userData.fan=i+r;
     if(i<21)box((i-10)*1.18,h+.24,z,.52,.35,.49,palette[(i*3+r)%palette.length]).userData.fan=i+r*3;
    }
   }
  }
  if(s.roof==='sails'){
   for(let i=-2;i<=2;i++){const o=box(side*17,5.77,i*6.4,5.7,.2,5.9,0xbce1eb);o.rotation.z=side*.22;box(side*18.9,4.18,i*6.4,.14,3.6,.18,ink)}
  }else if(s.roof==='terraces'){
   box(side*19.1,4.40,0,2.1,2.1,36,0x834638);
   for(let j=-5;j<=5;j++){box(side*17.98,4.3,j*3.08,.09,1.11,1.83,0xd98e70);box(side*17.92,4.39,j*3.08,.08,.75,1.53,0x443144)}
   for(const z of [-17,17])box(side*16,6.1,z,3,.09,2.2,accent);
  }else if(s.roof==='gables'){
   for(const k of [-1,1]){const o=box(side*17.5+k*1.2,5.8,0,2.8,.19,37,0x455c51);o.rotation.z=k*-.42}
   for(let j=-3;j<=3;j++)box(side*18.6,4.4,j*5.1,.18,2.4,.23,0xd6d9a4);
   box(side*13.15,.34,0,.56,.7,33,0x315b34);
  }else{
   box(side*17,5.14,0,3.1,.22,37,0x30465e);box(side*16.3,4.98,0,.083,.14,36,accent,false);
   for(const z of [-18,18]){
    box(side*17,5,z,.30,9,.35,ink);box(side*17,9.2,z,4,1.14,.36,ink);
    for(let i=0;i<6;i++)box(side*17+(i-2.5)*.55,9.27,z-side*.21,.43,.53,.07,0xfff8df,false);
   }
  }
 }
  for(const sign of [-1,1]){
   box(0,.54,sign*17.64,26,1.02,.22,ink);
   box(0,1.08,sign*17.64,26,.055,.27,accent,false);
   box(sign*12.72,.54,0,.25,1.02,35,ink);
   box(sign*12.72,1.08,0,.27,.055,35,accent,false);
   for(let j=-3;j<=3;j++){
    box(sign*12.56,.58,j*4.8,.068,.48,3.82,s.outer,false);
    box(sign*12.51,.58,j*4.8,.069,.048,2.74,accent,false);
   }
  }
 }
 let cup=null,prize=null,prizeFinish=null;
 if(result){
  const champion=f.champion;
  box(0,ystart+.23,2,4.4,.5,3.2,0x344358).userData.floor=-.30;
  box(0,.492,2,4.3,.033,3.09,champion?0xe2b26e:accent,false).userData.floor=-.20;
  if(champion){
   cup=buildVictoryTrophy(true,gpu&&quality!=='low'?52:28,s.outer);cup.scale.setScalar(.84);cup.position.set(-.76,.51,2);showcase.add(cup);
   const award=majorById(identities[id])?.racket;
   const info=CHAMPION_RACKETS[award];prizeFinish=info.finish;
   const stand=new T.Group();stand.name='champion-racket-award';stand.position.set(1.17,1.22,2);stand.scale.setScalar(1.75);showcase.add(stand);
   prize=racket(stand,new T.MeshStandardMaterial({color:0xffffff,metalness:.42,roughness:.26}));prize.userData.setFinish(award);
   prize.parent.rotation.z=-.16;prize.parent.rotation.y=.18;
   box(1.17,.69,2,1.05,.34,.74,ink).userData.floor=-.16;
   box(1.17,.87,2,1.09,.035,.77,accent,false).userData.floor=-.12;
  }
  else{
   const marker=event==='runner-up'?0xdde4f5:event==='semifinalist'?0xbd8b6d:accent;
   for(const x of [-1.66,1.66])box(x,1.26,2,.08,1.57,.1,marker,false);
   box(0,2.01,2,3.4,.08,.1,accent,false);box(0,1.25,2,3.24,1.40,.045,ink).userData.floor=-.09;
   const bars={ 'runner-up':2,semifinalist:4,quarterfinalist:8 }[event]??1;
   for(let i=0;i<bars;i++)box((i-(bars-1)/2)*.27,1.23,2.068,.13,.32,.029,marker,false).userData.floor=.12;
  }
 }
 return {scene,camera,forms,cup,prize,prizeFinish,s,id,pavilion,court,place,showcase};
}
// Merge the venue's repeated seats, court markings and structural pieces
// into one draw per material; the championship trophy can still animate.
function instanceMajorForms({scene,forms}){
 const materials=new Map();
 for(const {o,unit} of forms)if(unit){
  o.updateMatrix();
  const siblings=materials.get(o.material)||[];siblings.push(o);materials.set(o.material,siblings);
 }
 for(const [material,meshes] of materials){
  if(meshes.length<2)continue;
  const instances=new T.InstancedMesh(meshes[0].geometry,material,meshes.length);
  meshes.forEach((o,i)=>{instances.setMatrixAt(i,o.matrix);o.removeFromParent()});
  instances.computeBoundingSphere();scene.add(instances);
 }
}
export function positionMajorCamera(camera,f){
 const portrait=camera.aspect<.78;
 const horizontalScale=portrait?Math.min(2.9,Math.max(1,.7/camera.aspect)):1;
 camera.fov=portrait?(f.result?51:83):53;
 camera.position.set(f.x*horizontalScale,f.y*horizontalScale,f.z*horizontalScale+(f.result?2:0));
 camera.updateProjectionMatrix();camera.lookAt(0,f.targetY,f.result?1.8:0);camera.updateMatrixWorld();
}
const vertices=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[3,7,6,2],[0,4,7,3]];
const cssColor=(c,s=1)=>'rgb('+[16,8,0].map(k=>Math.round(((c>>k)&255)*s)).join(',')+')';
function software(canvas,stage){
 const c=canvas.getContext('2d');if(!c)return ()=>{};
 const {camera,forms,cup,prize,prizeFinish,s,place,showcase}=stage;
 // Depth-test the match trophy and prize racket on non-WebGL phones too.
 const inset=cup&&globalThis.document?.createElement?.('canvas');
 const award=inset&&inset.getContext?.('2d')?.createImageData?cpuRenderer(inset):null;
 const objects=forms.filter(f=>f.unit).map(({o,color})=>({color,fan:o.userData.fan,floor:o.userData.floor??0,world:vertices.map(p=>new T.Vector3(...p).applyMatrix4(o.matrixWorld))}));
 if(cup&&!award){
  // An explicitly faceted, fully projected cup silhouette on phones without WebGL.
  const rings=[[.61,.05],[.62,.28],[.24,.32],[.14,.75],[.28,.93],[.46,1.11],[.65,1.49],[.7,1.98],[.62,1.98],[.56,1.66],[.42,1.38],[.28,1.26]];
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<20;j++){
   const pts=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]];
   objects.push({color:0xebac4f,shade:j%5,poly:pts.map(([h,j])=>{const [r,y]=rings[h],a=j/20*Math.PI*2;return new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))})});
  }
  for(const sign of [-1,1])for(let j=0;j<13;j++){
   const p=a=>[sign*(.69+Math.cos(a)*.41),1.67+Math.sin(a)*.32];
   const a=j/13*2*Math.PI,b=(j+1)/13*2*Math.PI,[x,y]=p(a),[u,v]=p(b);
   const center=(x+u)*.5,mid=(y+v)*.5;
   if(sign*center<.56)continue;
   const quad=[[x,y,.045],[u,v,.045],[u+(mid-v)*.20,v+(center-u)*.20,.045],[x+(mid-y)*.20,y+(center-x)*.20,.045]].map(p=>new T.Vector3(...p));
   objects.push({color:0xebac4f,shade:j%5,poly:quad});
   objects.push({color:0xebac4f,shade:j%5,poly:[...quad].reverse()});
  }
 }
 const shade=[.66,.79,.47,.72,1,.60],cupShade=[.70,.86,.99,.94,.77];
 return ()=>{
  const w=canvas.width,h=canvas.height,p=[],bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,place.sky);bg.addColorStop(.56,place.fog);bg.addColorStop(1,cssColor(s.building,.58));c.fillStyle=bg;c.fillRect(0,0,w,h);
  const project=v=>{const q=v.clone().project(camera);return [(q.x+1)*w/2,(1-q.y)*h/2,q.z]};
  for(const o of objects){
   const fs=o.world?faces:[null];
   if(o.poly&&!cup.visible)continue;
   const pts=(o.world??o.poly.map(v=>cup.localToWorld(v.clone()))).map(project);
   if(o.fan!=null){
    const [x,y,d]=pts[0];
    if(d<1&&d>0&&x>0&&x<w&&y>0&&y<h)p.push([pts,d,cssColor(o.color,.9),o.floor,o.fan]);
    continue
   }
   for(let i=0;i<fs.length;i++){
    const a=fs[i]?fs[i].map(j=>pts[j]):pts, [b,d,e]=a;
    if(a.some(j=>j[2]<-1||j[2]>1)||a.every(j=>j[0]<0)||a.every(j=>j[0]>w)||a.every(j=>j[1]<0)||a.every(j=>j[1]>h))continue;
    if((d[0]-b[0])*(e[1]-b[1])-(d[1]-b[1])*(e[0]-b[0])>0)continue;
    p.push([a,a.reduce((n,k)=>n+k[2],0)/a.length,cssColor(o.color,o.poly?cupShade[o.shade]:shade[i]),o.floor??0]);
   }
  }
  p.sort((a,b)=>a[3]-b[3]||b[1]-a[1]);
  for(const [a,,col,,fan] of p){
   if(fan!=null){
    const [x,y]=a[0],size=Math.max(.75,Math.abs(a[3][1]-y));
    c.fillStyle=col;c.beginPath();c.ellipse(x,y-size*.83,.65*size,size*.95,0,0,Math.PI*2);c.fill();
    c.fillStyle=['#e9c7a0','#b07352','#f2b587','#936451'][fan%4];
    c.beginPath();c.arc(x,y-1.86*size,size*.4,0,Math.PI*2);c.fill();
    c.fillStyle='#28273a';c.beginPath();c.arc(x,y-1.99*size,size*.42,Math.PI,Math.PI*2);c.fill();
    continue
   }
   c.beginPath();for(let i=0;i<a.length;i++)c[i?'lineTo':'moveTo'](a[i][0],a[i][1]);c.closePath();c.fillStyle=col;c.fill()
  }
  if(award){
   const mult=Math.min(1,Math.sqrt(440000/(w*h)));
   award.setSize(Math.max(1,Math.round(w*mult)),Math.max(1,Math.round(h*mult)));
   award.render(showcase,camera);c.drawImage(inset,0,0,w,h);
  }else if(prize){
   prize.updateWorldMatrix(true,false);
   const projectPrize=(x,y,z=0)=>project(prize.localToWorld(new T.Vector3(x,y,z)));
   const points=Array.from({length:49},(_,i)=>projectPrize(.175*Math.cos(i*Math.PI/24),.39+.226*Math.sin(i*Math.PI/24)));
   const scale=Math.max(1,Math.hypot(...points[0].slice(0,2).map((v,i)=>v-points[24][i])));
   const path=(a,b,col,width)=>{c.strokeStyle=cssColor(col);c.lineWidth=width;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()};
   path(projectPrize(0,-.25),projectPrize(0,.06),prizeFinish[2],Math.max(2,scale*.12));
   for(const sign of [-1,1])path(projectPrize(0,.035),projectPrize(sign*.11,.22),prizeFinish[0],Math.max(1,scale*.065));
   for(let j=-6;j<=6;j++){
    const x=j*.023,h=Math.sqrt(.175**2-x*x);
    path(projectPrize(x,.39-h*1.29),projectPrize(x,.39+h*1.29),prizeFinish[1],Math.max(.55,scale*.009));
    path(projectPrize(-h,.39+x*1.29),projectPrize(h,.39+x*1.29),prizeFinish[1],Math.max(.55,scale*.009));
   }
   c.beginPath();points.forEach((a,i)=>i?c.lineTo(a[0],a[1]):c.moveTo(a[0],a[1]));
   c.strokeStyle=cssColor(prizeFinish[0]);c.lineWidth=Math.max(2,scale*.055);c.stroke();
  }
 };
}
function audioCue(style,event){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!Audio)return ()=>{};
 let ctx;try{ctx=new Audio()}catch{return ()=>{}}
 const now=ctx.currentTime,notes=event==='champion'?[...style.notes,style.notes.at(-1)+5]:['runner-up','semifinalist','quarterfinalist','placement'].includes(event)?style.notes.slice(0,3).reverse():style.notes;
 for(const [i,n] of notes.entries()){
  const o=ctx.createOscillator(),g=ctx.createGain(),t=now+.04+i*.23;
  o.type=style.roof==='towers'?'triangle':'sine';o.frequency.value=440*2**((n-69)/12);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.065,t+.028);g.gain.exponentialRampToValueAtTime(.001,t+.46);
  o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.48);
 }
 ctx.resume().catch(()=>{});
 return ()=>{if(ctx.state!=='closed')ctx.close().catch(()=>{})};
}
export function playMajorFilm({container,tournament,event='intro',title,subtitle,quality='auto',sound=true,reduced,onFinish=()=>{}}={}){
 if(!container?.ownerDocument)throw new TypeError('Major film needs a mounted container');
 const doc=container.ownerDocument,win=doc.defaultView||globalThis;
 const node=(tag,cls,parent)=>{const d=doc.createElement(tag);d.className=cls;parent.append(d);return d};
 const current=doc.activeElement,wrap=node('section','major-film',container);
 wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label','賽事動畫');wrap.tabIndex=-1;
 let canvas=node('canvas','major-film__canvas',wrap);canvas.setAttribute('aria-hidden','true');
 let gl=null,render,raf,timeout,closed=false,lastDraw=-Infinity;
 let context;try{if(quality!=='cpu')context=canvas.getContext('webgl2',{antialias:quality!=='low',alpha:false,powerPreference:'low-power'})}catch{}
 if(context){
  try{gl=new T.WebGLRenderer({canvas,context});gl.outputColorSpace=T.SRGBColorSpace;render=()=>gl.render(scene,camera)}catch{}
  if(!gl){const alt=doc.createElement('canvas');alt.className=canvas.className;alt.setAttribute('aria-hidden','true');canvas.replaceWith(alt);canvas=alt}
 }
 const box=wrap.getBoundingClientRect();
 const tableau=makeMajorStage(typeof tournament==='string'?tournament:tournament?.id,event,{gpu:!!gl,quality,width:box.width,height:box.height});
 const {scene,camera,cup,prize,s,id}=tableau,identity=majorById(identities[id]);
 const {pavilion,court,place}=tableau;
 if(pavilion&&typeof Image==='function'){
  const im=new Image(),tile=new Image();
  im.onload=()=>{if(!closed)pavilion.crowd(im)};
  tile.onload=()=>{if(!closed)court.surface(place.surface,tile,place)};
  im.src=new URL('../assets/crowd-atlas.webp',import.meta.url).href;
  tile.src=new URL('../assets/court-'+place.surface+'.webp',import.meta.url).href;
 }
 wrap.style.setProperty('--major-accent',cssColor(s.accent));
 if(event==='champion'){
  const spark=node('div','major-film__sparkles',wrap);spark.setAttribute('aria-hidden','true');
  for(let i=0;i<32;i++){const piece=node('i','',spark);
   piece.style.setProperty('--x',((i*37+11)%100)+'%');piece.style.setProperty('--delay',((i%9)*.12)+'s');
   piece.style.setProperty('--drift',((i%2?1:-1)*(22+i%6*12))+'px');
   piece.style.setProperty('--turn',((i*69)%360)+'deg');
  }
 }
 const ui=node('div','major-film__caption',wrap);
 node('span','major-film__label',ui).textContent=tournament?.name||identity?.name||'';
 node('h2','major-film__title',ui).textContent=title||stageNames[event]||'賽事';
 const location=subtitle||tournament?.venue||identity?.venue;
 if(location)node('p','major-film__subtitle',ui).textContent=location;
 const skipButton=node('button','major-film__skip',wrap);skipButton.type='button';skipButton.textContent='跳過動畫';

 const dim=()=>{const box=wrap.getBoundingClientRect(),w=Math.max(1,box.width),h=Math.max(1,box.height);
  const ratio=victoryResolution(w,h,win.devicePixelRatio,{quality,gpu:!!gl});
  camera.aspect=w/h;camera.updateProjectionMatrix();
  pavilion?.setQuality(quality,w,h);
  if(gl){gl.setPixelRatio(ratio);gl.setSize(w,h,false)}else{canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio))}};
 if(gl)instanceMajorForms(tableau);scene.updateMatrixWorld(true);if(!gl)render=software(canvas,tableau);dim();
 const reducedMotion=reduced??win.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false,
  duration=reducedMotion?1400:({intro:3750,final:3400,champion:3900}[event]??3000),start=win.performance.now();
 const stopSound=sound===false?()=>{}:audioCue(s,event);
 function dispose(){
  if(closed)return;closed=true;win.cancelAnimationFrame(raf);win.clearTimeout(timeout);win.removeEventListener('resize',dim);win.removeEventListener('resize',redraw);wrap.removeEventListener('keydown',keys);
  stopSound();pavilion?.dispose();scene.environment?.dispose();
  const geometries=new Set(),materials=new Set();
  scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [o.material].flat())materials.add(m)});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>{m.map?.dispose();m.bumpMap?.dispose();m.dispose()});gl?.dispose();gl?.forceContextLoss();
  const focused=wrap.contains(doc.activeElement);wrap.remove();if(focused&&current?.isConnected)current.focus?.();
 }
 function finish(){if(closed)return;dispose();onFinish()}
 function keys(e){if(e.key==='Escape'){e.stopPropagation();e.preventDefault();finish()}else if(e.key==='Tab'){e.preventDefault();skipButton.focus?.()}}
 function tick(now){
  if(closed)return;
  // Bound the projected renderer to 30fps so it does not monopolize a phone.
  if(!gl&&!reducedMotion&&now-lastDraw<32){raf=win.requestAnimationFrame(tick);return}
  lastDraw=now;
  const f=majorFrame(reducedMotion?.62:(now-start)/duration,event,reducedMotion);
  positionMajorCamera(camera,f);pavilion?.update(f.u*duration*.001,cup?.8:.22);
  if(cup){cup.rotation.y=reducedMotion?-.2:(f.u-.6)*1.9;cup.position.y=.51+.08*Math.sin(Math.PI*smooth(f.u/.5))}
  if(prize){prize.parent.rotation.y=f.a+(reducedMotion?.16:(f.u-.5)*.85);prize.parent.position.y=1.34+.08*Math.sin(Math.PI*smooth(f.u/.50));}

  wrap.style.setProperty('--film-fade',reducedMotion?0:f.fade.toFixed(3));render();
  if(!reducedMotion)raf=win.requestAnimationFrame(tick);
  else win.addEventListener('resize',redraw,{once:true});
 }
 const redraw=()=>{raf=win.requestAnimationFrame(tick)};
 wrap.addEventListener('keydown',keys);skipButton.addEventListener('click',finish);
 win.addEventListener('resize',dim);skipButton.focus?.();
 timeout=win.setTimeout(finish,duration);raf=win.requestAnimationFrame(tick);
 return {skip:finish,dispose};
}
