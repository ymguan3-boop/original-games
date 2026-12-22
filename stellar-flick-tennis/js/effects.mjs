import {signatureElement} from './signature-impact.mjs?v=92';
import {STAMINA_DRAW_BUDGET} from './buff-aura.mjs?v=77';
import {drawStrikeBeat,strikeBeat,strikeStyle} from './impact-cinema.mjs?v=69';
import {contactMedium,hasFireContact,racketBurstSkill,drawRacketContact,waterSpray,createWaterMesh,paintWaterSpray} from './racket-contact.mjs?v=71';
import {isWindSmoke,drawRacketGrains,crownGroundCenter,isLightning,grainHash,GROUND_SERVE_SIGILS,hasGroundServeSigil} from './racket-grains.mjs?v=65';
import {CHAMPION_RACKETS,CHAMPION_SERVES} from './champion-rackets.mjs?v=98';
import {SKILL_FINISH,drawSkillFinish,createSkillDepth} from './skill-finish.mjs?v=65';
// All positions are metres in the renderer, CSS pixels on the compositing layer.
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),
 lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2, {sin,cos}=Math;
export const palettes={
 ...Object.fromEntries(Object.entries(CHAMPION_SERVES).map(([id,r],i)=>[id,[r.colors[0],r.colors[1],[511,121,412,286][i]]])),
 superCounter:['#76efff','#f5c96a',310],moonLob:['#b5a1ff','#edf7ff',465],
 fire:['#ff5220','#ffce50',98], ice:['#239aff','#acfaff',523.25],
 wind:['#00ce92','#c0ff99',220], lightning:['#9561ff','#ffed86',146.83],
 water:['#008ee8','#b7ffff',349.23], earth:['#ab5c25','#fbd07a',73.42],
 racketNova:['#a85cff','#fff0ac',329.63],racketPulse:['#fed776','#fff1ac',248],
 racketGale:['#85f552','#d8ff8c',292],racketFrost:['#78d9ff','#f9fdff',658],
 racketBlaze:['#ff4f42','#fff3bd',104],racketCrown:['#8856ef','#f7d95c',164],
 windVolley:['#20e8ae','#ebff9a',392],thunderSmash:['#625eff','#ffe665',110],
 iceVolley:['#70d7ec','#eefcff',674],waterVolley:['#138ccd','#65ffdc',282],
 fireSmash:['#ef532a','#fff17a',91],earthSmash:['#a67b40','#e1ec8d',61]
};
const tacticalLooks={
 powerSurge:['#ff704a','#ffd073',146],
 speedSurge:['#45f5d6','#72beff',392],
 starBloom:['#60c5ff','#edfcff',315],
 starEclipse:['#aa7dff','#ffcaf8',196],
 staminaHex:['#75e599','#fff0a5',132]
};
const volleyFilm=id=>id.endsWith('Volley'),smashFilm=id=>id.endsWith('Smash');
const serveFilm=id=>id?.startsWith('racket')===true;
const serveLooks={
 racketSouthernCross:{start:[1.84,2.33,-2.17],pull:[.62,1.10,.81],push:[.49,.50,-1.17],exit:[1.34,.88,2.49],cut:.97},
 racketClaySun:{start:[-2.91,1.36,2.19],pull:[1.18,2.70,-.39],push:[-.78,1.53,.94],exit:[-.42,1.98,2.88],cut:1.12},
 racketLawnBlade:{start:[1.58,.35,-2.15],pull:[.91,.61,.34],push:[.97,-.61,-.84],exit:[1.92,-.55,2.33],cut:.76},
 racketNeonBreak:{start:[-1.77,2.14,-2.38],pull:[-.61,.62,1.37],push:[-.82,.29,-1.13],exit:[.28,1.46,2.62],cut:.89},
 racketGale:{start:[2.31,1.15,-1.97],pull:[1.26,.88,1.25],push:[.73,.37,-.78],exit:[1.47,.20,2.16],cut:.91},
 racketFrost:{start:[-2.35,3.53,-1.44],pull:[-.65,-1.11,.74],push:[-.82,1.06,-.94],exit:[-1.17,.75,1.79],cut:.82},
 racketBlaze:{start:[1.59,.49,-2.59],pull:[.44,.76,.87],push:[.65,-.21,-1.19],exit:[1.38,.29,2.20],cut:1.02},
 racketCrown:{start:[-2.66,1.41,2.31],pull:[-.30,1.83,-.39],push:[-1.02,.56,1.48],exit:[-.71,1.49,2.46],cut:.88}
};
export function phase(t,id){
 const cut=(id==='superCounter'?.76:id==='moonLob'?1.04:serveLooks[id]?.cut)??(serveFilm(id)?.86:id?.endsWith('Volley')?.69:id?.endsWith('Smash')?1.06:.94);
 return {cut,shot:t<cut?'orbit':t<1.56?'focus':'burst',pulse:smooth(t/.33)*(1-smooth((t-2.17)/.43)),hit:Math.max(0,1-Math.abs(t-1.56)/.19)};
}
function soundtrack(){
 let ac,master,on=true;
 const voices=new Set();
 function mute(){for(let v of voices){try{v.stop()}catch{}}voices.clear()}
 function note(f,end,d,wave,amp,delay=0){
  if(!on||!ac||ac.state!=='running')return;
  const v=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
  v.type=wave; v.frequency.setValueAtTime(f,t);v.frequency.exponentialRampToValueAtTime(end,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+Math.min(.025,d*.1));
  g.gain.exponentialRampToValueAtTime(.0001,t+d);v.connect(g);g.connect(master);
  voices.add(v);v.onended=()=>{voices.delete(v);v.disconnect();g.disconnect()};
  v.start(t);v.stop(t+d);
 }
 return {
  unlock(){
   if(!on)return;
   try{if(!ac){ac=new (globalThis.AudioContext||globalThis.webkitAudioContext)();
    master=ac.createGain();master.gain.value=.55;master.connect(ac.destination)}
    if(ac.state==='suspended')ac.resume().catch(()=>{})
   }catch{}
  },
  setSound(b){on=!!b;if(!on)mute()},
  counter(id,impact){
   const f=(palettes[id]?.[2]??250)*.72;
   if(!impact){
    note(f*1.82,f*.70,.48,'sine',.061);
    note(68,147,1.27,'sine',.11,.07);
    note(f*.78,f*1.55,.58,'triangle',.048,.74);
    return
   }
   // Inbound wash folds into a tight string slap, then a short reversed flare.
   note(211,64,.35,'sine',.26);note(1470,353,.11,'triangle',.127);
   note(f*2.2,f*3.6,.34,'sine',.088,.037);
   note(f*3.2,f*4.3,.31,'triangle',.064,.102);
   note(f*1.45,f*2.2,.29,'sine',.078,.159)
  },
  damage(kind,cue){
   // The strings' tension unloads in two thin plucks; the dropped frame
   // whistles once in flight, then clacks and skips against the court.
   if(kind==='strings'){
    if(cue==='start'){note(138,199,.43,'sine',.086);return}
    note(2018,780,.12,'triangle',.136);
    note(1112,488,.285,'triangle',.093,.022);
    note(2710,921,.14,'sine',.067,.056);
    note(92,47,.38,'sine',.17);
   }else if(cue==='start')note(118,181,.45,'sine',.068);
   else if(cue==='break'){
    note(627,193,.37,'sine',.102);note(1550,440,.11,'triangle',.078);
   }else{
    note(112,33,.37,'sine',.169);note(730,133,.18,'triangle',.113);
    note(597,232,.09,'triangle',.069,.075);note(630,256,.08,'sine',.044,.17)
   }
  },
  tactical(id){
   const pitch=tacticalLooks[id]?.[2];if(!pitch)return;
   const power=id==='powerSurge';
   if(power)note(94,54,.38,'sine',.22);
   const notes=({starBloom:[.75,1,1.5,2,3],starEclipse:[2.5,1.782,1.334,1,.5],staminaHex:[2,1.5,1,.75,.5]})[id]||(power?[1,1.5,2,3]:[1,1.334,1.782,2.669,3.559]);
   if(id==='staminaHex'||id==='starEclipse')note(122,44,.50,'triangle',.11,.19);
   notes.forEach((q,i)=>note(pitch*q,pitch*q*(power?.92:1.07),power?.31:.22,i%2?'sine':'triangle',.097/(1+.22*i),i*(power?.068:.043)));
  },
  cue(id,impact){
   const f=palettes[id][2];
   if(id==='superCounter'||id==='moonLob'){
    const shield=id==='superCounter',seq=shield?(impact?[2,3,4.5,2.6]:[1.7,1.28,.84]):(impact?[1,1.33,2,2.67,4]:[.66,1,1.5,2]);
    seq.forEach((q,i)=>note(f*q,f*q*(shield?(impact?.75:.62):1.023),shield?.24:.47,i%2?'sine':'triangle',(impact?.13:.071)/(1+.27*i),i*(impact?.032:.165)));
    if(impact&&shield){note(173,49,.37,'sine',.23);note(1740,495,.11,'triangle',.091)}
    return
   }
   if(['iceVolley','waterVolley','fireSmash','earthSmash'].includes(id)){
    if(volleyFilm(id)){
     const cold=id==='iceVolley',pitch=cold?[1,1.496,2.21,3.42,4.61]:[.76,1.14,1.65,1.31,1.83,2.24];
     pitch.forEach((p,i)=>note(f*p,f*p*(cold?1.007:.77),impact?.158+i*.026:.38,cold?'sine':i%2?'triangle':'sine',.15/(1+i*.22),i*(impact?.027:.14)));
     if(impact)note(cold?3120:805,cold?3020:320,cold?.085:.26,'triangle',cold?.066:.18)
    }else{
     const fire=id==='fireSmash';
     if(impact){note(f*(fire?1.86:1.53),fire?39:22,fire?.46:.71,'sine',.31);note(f*(fire?8.5:4.84),f*.55,fire?.24:.4,fire?'sawtooth':'triangle',.089)}
     for(let i=0;i<(fire?8:5);i++)note(f*(3.2+i*(fire?.76:.19)),f*(impact?.64:1.9),fire?.38:.58,fire&&i%2?'triangle':'sine',.081/(1+i*.19),i*(impact?(fire?.035:.07):.128))
    }
    return
   }
   if(id==='windVolley'||id==='thunderSmash'){
    const lightning=id==='thunderSmash';
    for(let i=0;i<6;i++)note(f*(1+i*.34),f*(lightning?.32:1.7),impact?.24+i*.025:.65,lightning?'triangle':'sine',.12/(1+i*.22),i*(impact?.036:.17));
    if(impact)note(lightning?145:620,lightning?34:160,.4,'triangle',.22);
    return
   }
   if(Object.hasOwn(CHAMPION_SERVES,id)){
    const j=CHAMPION_SERVES[id].passive.pattern;
    const pitch=({ice:[1,2,1.5,3.75,4.5],dust:[.62,1,1.42,2.6],leaf:[1.5,2.1,1.38,1.8],pulse:[1.2,2.4,1.2,4,2.2]})[j];
    pitch.forEach((q,i)=>note(f*q,f*q*(impact?.72:.97),(impact?.14:.39)+i*.027,j==='pulse'?'triangle':'sine',.091/(1+i*.19),i*(impact?.028:.086)));
    if(impact)note(j==='dust'?142:227,55,.25,'sine',.15);
    return;
   }
   if(Object.hasOwn(serveLooks,id)){
    if(id==='racketGale'){
     for(let i=0;i<5;i++)note(f*(1.75+i*.71),f*(.60+i*.34),impact?.18+i*.013:.38,'sine',.080-i*.007,i*(impact?.031:.163));
     if(impact)note(376,102,.20,'triangle',.174)
    }else if(id==='racketFrost'){
     for(let i=0;i<6;i++){const h=f*[1,1.126,1.504,1.803,2.819,3.82][i];note(h,h*(impact?.977:1.006),impact?.40+i*.04:.55,'sine',.104/(1+i*.3),i*(impact?.043:.139))}
     if(impact)note(2140,1900,.17,'triangle',.054)
    }else if(id==='racketBlaze'){
     note(impact?154:56,impact?35:108,impact?.56:1.24,'sine',impact?.27:.15);
     for(let i=0;i<7;i++)note(f*(2.94+i*.66),f*(impact?.52:1.38),impact?.255:.47,i%2?'triangle':'sawtooth',.062/(1+i*.17),i*(impact?.026:.153))
    }else{
     const seq=impact?[2,2.5,3,3.75,4.69,6]:[1,1.25,1.5,2,2.5,3.75];
     seq.forEach((h,i)=>note(f*h,f*h*(impact?.91:1.001),impact?.59:.51,'triangle',.111/(1+i*.13),i*(impact?.048:.133)));
     if(impact)note(136,39,.59,'sine',.22,.11)
    }
    return
   }
   if(id==='racketPulse'){
    // A soft tension rise, then two separated air-pressure transients.
    if(impact){
     note(166,56,.36,'sine',.23);note(1220,286,.19,'triangle',.085);
     note(247,94,.26,'sine',.16,.135);note(1493,370,.18,'triangle',.058,.145)
    }else{
     note(83,176,1.43,'sine',.094);
     [1,1.25,1.5,2,2.5].forEach((v,i)=>note(f*v,f*v*1.09,.42+i*.04,i%2?'sine':'triangle',.050,i*.229))
    }
    return
   }
   if(id==='racketNova'){
    const shape=impact?[2,2.5,3,4,5,6.4]:[.5,.75,1,1.5,1.875,2,2.75,3,4];
    shape.forEach((x,i)=>note(f*x,f*x*1.004,impact?.62:.71,i%2?'triangle':'sine',.12/(1+i*.24),i*(impact?.056:.139)));
    if(impact)note(90,44,.5,'sine',.20);
    return
   }
   if(id==='water'){
    const seq=impact?[1.5,1.75,2,2.5,3.5,4.125]:[.5,1,1.125,1.25,1.5,1.875,2,2.25];
    seq.forEach((v,i)=>note(f*v,f*v*(impact?.89:1.17),.25+i*.027,'sine',.14/(1+i*.21),i*(impact?.047:.127)));
    if(impact)note(280,95,.39,'triangle',.19);
    return
   }
   if(id==='earth'){
    for(let i=0;i<(impact?7:5);i++){
     note(f*(impact?2.3:.7)*(1+(i%3)*.22),f*(impact?.34:1.04),impact?.48:.48+i*.02,'triangle',impact?.16:.105,i*(impact?.049:.21));
     if(impact)note(530+i*144,90,.1,'square',.026,i*.046);
    }
    return
   }
   if(impact){
    note(190,36,.68,'sine',.46);note(940,61,.18,'triangle',.29);
    for(let i=0;i<5;i++)note(f*(i+1),id==='ice'?f*(i+1):f/2,.68,'triangle',.082,i*.035);
   }else{
    note(46,150,1.55,'sine',.19);
    for(let i=0;i<8;i++)note(f*(1+i/4),f*(2+i/2),.6,id==='lightning'?'sawtooth':'sine',.052,i*.158);
   }
  },mute,dispose(){mute();ac?.close()?.catch(()=>{});ac=null}
 };
}
function line(c,pts,color,w=1,a=1){
 if(pts.length<2)return;
 c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 c.strokeStyle=color;c.lineWidth=w;c.globalAlpha=clamp(a);c.stroke()
}
function halo(c,x,y,r,color,a=1){
 if(r<=0||a<=0)return;
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(.33,color+'8a');g.addColorStop(1,color+'00');
 c.globalAlpha=clamp(a);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export const FIRE_CONTACT_TIME=1.56;
// A one-shot cloud of distinct embers in court space, shared by both renderers.
// No emission during the backswing; delayed outer particles remain part of the same contact.
export function fireContactParticles(id,age,cinema=false){
 if(!hasFireContact(id)||!Number.isFinite(age)||age<0||age>=.62)return [];
 const smash=id==='fireSmash',serve=id==='racketBlaze',points=[];
 const count=smash?76:serve?65:59;
 for(let i=0;i<count;i++){
  const k=age-(i<16?0:grainHash(i,8)*.065);
  const life=.20+grainHash(i,11)*.42;
  if(k<0||k>=life)continue;
  const u=k/life,q=i*2.399963+grainHash(i,5)*.66;
  const eye=grainHash(i,17)*2-1,plane=Math.sqrt(1-eye*eye);
  const vel=(.95+grainHash(i,12)*4.45)*(smash?1.26:serve?1.32:1);
  const d=.027+vel*k/(1+3.6*k);
  const heat=grainHash(i,24)*.44+u*.72;
  const color=heat<.21?'#fff9ba':heat<.43?'#ffcd4a':heat<.61?'#ff8528':heat<.82?'#f34712':'#a62109';
  const wobble=.018*Math.sin(i*3.27+k*17)*u;
  points.push({x:d*cos(q)*plane+wobble,y:d*eye+(smash?.34:.59)*k+.72*k*k,z:d*sin(q)*plane-wobble,
   color,radius:(.7+grainHash(i,13)**2*(serve?2.1:2.6))*(1+(cinema?.23:0))*(.44+.56*(1-u)),opacity:(1-u)**1.45*(.66+.34*grainHash(i,16))});
 }
 return points;
}
export function fireContactBurst(c,project,center,id,age,cinema){
 if(!Number.isFinite(center?.x+center?.y+center?.z))return;
 const particles=fireContactParticles(id,age,cinema);
 if(!particles.length)return;
 const centerPx=project(center.x,center.y,center.z),decay=Math.max(0,1-age/.16);
 c.save();c.globalCompositeOperation='lighter';
 if(decay&&centerPx?.inDepth!==false&&Number.isFinite(centerPx?.x+centerPx?.y)){
  const r=(id==='racketBlaze'?17:id==='fireSmash'?42:33)*(cinema?1.45:1)*(.65+age*4.5);
  halo(c,centerPx.x,centerPx.y,r,'#ff4e18',decay*.78);
  halo(c,centerPx.x,centerPx.y,r*.39,'#fff5a8',decay*.92);
 }
 // A hot central pressure flash expands immediately into irregular jets of gas.
 // Individual tongues mix yellow-white cores, orange flame and deep-red edges.
 const smash=id==='fireSmash',cloudAge=age/.44,
   fade=Math.max(0,1-cloudAge)**1.24,kick=1-Math.exp(-21*age);
 for(let i=0;i<(id==='racketBlaze'?0:smash?24:21)&&fade>0;i++){
  const angle=i*2.399963,up=grainHash(i,29)*2-1,spread=Math.sqrt(1-up*up);
  const reach=.038+(smash?1.16:.96)*kick,
   d=reach*(.18+.83*grainHash(i,6)),x=center.x+cos(angle)*spread*d,
   y=center.y+up*d+.68*age+.38*age*age,z=center.z+sin(angle)*spread*d;
  const p=project(x,y,z),edge=project(x+(.16+.22*grainHash(i,30))*(.72+kick*.5),y,z);
  if(!p||p.inDepth===false||!Number.isFinite(p.x+p.y))continue;
  const px=Math.min(cinema?69:35,Math.max(5,Math.hypot((edge?.x??p.x)-p.x,(edge?.y??p.y)-p.y)));
  const hot=grainHash(i,22),dx=p.x-(centerPx?.x??p.x),dy=p.y-(centerPx?.y??p.y);
  c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));
  c.globalCompositeOperation='source-over';
  c.scale(1.00+.18*kick,.91);
  halo(c,0,0,px*(1+.35*cloudAge),hot<.46?'#f5390a':'#ff6818',fade*(.46+.22*hot));
  c.globalCompositeOperation='lighter';
  halo(c,-px*.09,0,px*.73,hot<.41?'#ff9c28':'#ffcf58',fade*(.51+.22*hot));
  halo(c,px*.11,px*(i%2?.31:-.30),px*.50,'#ff6d16',fade*.38);
  halo(c,-px*.32,px*(i%2?-.14:.20),px*.24,'#ffffa5',fade*.46);
  c.restore();
 }
 for(let i=0;i<particles.length;i++){
  const p=particles[i],v=project(center.x+p.x,center.y+p.y,center.z+p.z);
  if(v?.inDepth===false||!Number.isFinite(v?.x+v?.y))continue;
  if(i%5===0)halo(c,v.x,v.y,p.radius*3.2,p.color,p.opacity*.66);
  c.globalAlpha=p.opacity;c.fillStyle=p.color;
  c.beginPath();c.arc(v.x,v.y,p.radius,0,TAU);c.fill();
 }
 c.restore();
}
function waterRibbons(c,t,r,a,burst,full){
 const [deep,foam]=palettes.water,flow=full?3:2;
 c.rotate(-.28);
 for(let i=0;i<flow;i++){
  const top=[],bottom=[];
  for(let n=0;n<=32;n++){
   const u=n/32,q=u*TAU+t*4.7+i*1.43,g=sin(Math.PI*u)**1.35;
   const x=r*((2.18+.55*burst)*u-(1.1+.19*burst)),y=r*(sin(q)*(.23+.12*i)+i*.13-.16);
   top.push([x,y]);bottom.unshift([x,y+r*g*(.13+.06*i)])
  }
  const g=c.createLinearGradient(0,-r*.35,0,r*.57);
  g.addColorStop(0,foam);g.addColorStop(.33,deep);g.addColorStop(1,'#123ca018');
  c.beginPath();c.moveTo(...top[0]);for(const p of [...top.slice(1),...bottom])c.lineTo(...p);c.closePath();
  c.globalAlpha=.54*a;c.fillStyle=g;c.fill();line(c,top,foam,Math.max(.8,r*.018),.82*a);
 }

}
function faultRocks(c,t,r,a,burst,full){
 const [amber,gold]=palettes.earth, rise=smooth(t/1.25), phase=Math.max(0,t-1.56);
 c.rotate(-.16);
 const crack=r*(phase>0?.56+burst*.85:.20+rise*.25);
 for(let i=0;i<5;i++){
  const q=i*1.78+.19,d=crack*(i%2?1:.7),x=cos(q)*d,y=sin(q)*d*.56+r*.1;
  line(c,[[0,r*.07],[x*.33-2,y*.28],[x*.48+4,y*.56],[x,y]],gold,Math.max(1,r*.016),a*(.44+burst*.2))
 }
}
function constellation(c,t,r,a,burst,full){
 const [violet,gold]=palettes.racketNova,cold='#b8edff';
 const rad=r*(.29+burst*.31);
 // An ellipse of six taut strings folds into a resonant prism at the contact frame.
 c.save();c.rotate(-.54+.41*sin(t*2));c.scale(1,.71);
 for(let i=-3;i<=3;i++){
  const v=i/3.33,z=Math.sqrt(1-v*v)*rad,x=v*rad,d=sin(t*21+i*.61)*rad*.067;
  line(c,[[x-z*.33,-z],[x+d,0],[x+z*.33,z]],i%2?gold:cold,1.2,a*.94);
 }
 for(let i=0;i<(full?4:2);i++){
  const q=t*(i%2?-.83:1.02)+i*.87,d=rad*(1.12+i*.38);
  const pts=Array.from({length:18},(_,j)=>[d*cos(q+j*.255),d*.89*sin(q+j*.255)]);
  line(c,pts,violet,Math.max(1,r*.036),.43*a);
  line(c,pts.slice(2,16),i%2?cold:gold,1.24,.88*a);
 }
 c.restore();
 const pts=Array.from({length:full?13:7},(_,j)=>{
  const f=j/(full?12:6),q=-1.97+f*2.26+t*.76,d=r*(.48+f*.68)*(1+burst*.45);
  return [d*cos(q),d*sin(q)];
 });
 line(c,pts,violet,4.5,a*.4);line(c,pts,gold,1.1,a*.88);
 for(let j=0;j<pts.length;j++){
  const [x,y]=pts[j],d=rad*(.045+j%3*.028)*(1+.3*sin(t*12+j));
  c.fillStyle=j%2?gold:'#faf7ff';c.globalAlpha=a;
  c.beginPath();c.moveTo(x,y-2*d);c.lineTo(x+d*.39,y-d*.37);c.lineTo(x+d*1.27,y);
  c.lineTo(x+d*.36,y+d*.31);c.lineTo(x,y+2*d);c.lineTo(x-d*.35,y+d*.34);
  c.lineTo(x-d*1.27,y);c.lineTo(x-d*.36,y-d*.3);c.closePath();c.fill();
 }
}
function netSpecial(c,id,t,r,a,power,full){
 const [col,hi]=palettes[id],reach=full?1:.64;
 if(id==='iceVolley'){
  // Compact wrist punch; a narrow fan of beveled ice splinters breaks to the side.
  c.rotate(-.20);
  for(let i=0;i<(full?16:7);i++){
   const k=i-((full?16:7)-1)/2,q=k*.084,spread=r*(.34+power*.54),x=cos(q)*spread,y=sin(q)*spread;
   const d=r*reach*(.24+(i%5)*.11)*(.9+.11*sin(t*9+i)),w=r*(.022+i%3*.012),x2=x+d*cos(q),y2=y+d*sin(q);
   c.beginPath();c.moveTo(x-r*.18,y);c.lineTo(x+d*.4,y-w);c.lineTo(x2,y2);c.lineTo(x+d*.49,y+w);c.closePath();
   c.fillStyle=i%2?col:hi;c.strokeStyle=hi;c.lineWidth=.8;c.globalAlpha=a*(.46+(i%3)*.17);c.fill();c.stroke();
   line(c,[[x,y],[x+d*.48,y],[x2,y2]],hi,.75,.93*a)
  }
 }else if(id==='waterVolley'){
  // Curling breaker travels across the net, with foam rising from the bottom lip.
  c.rotate(-.12);
  for(let k=0;k<(full?5:2);k++){
   const d=r*(.31+k*.11+power*.5)*reach,origin=r*(k*.15-.39),pts=[];
   for(let i=0;i<45;i++){const q=i*.112+t*2.7+k*.35;pts.push([origin+d*cos(q),r*.13+d*sin(q)*.52])}
   line(c,pts,col,d*.19,.46*a);line(c,pts.slice(5,36),hi,Math.max(.9,d*.029),.87*a)
  }
 }else{
  // Layered fault blocks rise in staggered columns; a flat impact fracture spreads below.
  c.globalCompositeOperation='source-over';
  c.globalCompositeOperation='lighter';
  for(let k=0;k<5;k++){
   const d=r*(.32+k*.16+power*.43),q=k*1.83+.38;
   line(c,[[0,r*.42],[d*.42*cos(q)+r*.08,r*.44+d*.18*sin(q)],[d*cos(q),r*.46+d*.43*sin(q)]],hi,1.1,.80*a)
  }
 }
}
function pulseWave(c,t,r,a,burst,full){
 const [edge,core]=palettes.racketPulse;
 // Near-field pressure aperture: a rotating rim contracts onto the racket face.
 c.save();c.rotate(-.32-.11*sin(t*2.4));c.scale(1,.76);
 const groups=full?4:3;
 for(let i=0;i<groups;i++){
  const u=(t*1.6+i/groups)%1,d=r*(.29+.47*u+burst*(.35+u*.3));
  const pts=[];
  for(let j=0;j<=52;j++){
   const q=j*TAU/52,filter=1+.088*cos(q*4-t*7+i)*sin(u*Math.PI);
   pts.push([d*filter*cos(q)+r*.12*u,d*filter*sin(q)])
  }
  const f=a*sin(Math.PI*u);
  line(c,pts,edge,Math.max(.8,d*.085),f*.34);
  line(c,pts,core,Math.max(.75,d*.018),f*.94);
 }
 c.restore();
 // Evenly-spaced light ticks form an instrument-like pressure gauge, not stars.
 for(let i=0;i<(full?22:10);i++){
  const n=i*TAU/(full?22:10)+t*.61,orbit=r*(.68+burst*.33),l=r*(i%3?.046:.083);
  line(c,[[cos(n)*orbit,sin(n)*orbit*.76],[cos(n)*(orbit+l),sin(n)*(orbit+l)*.76]],i%3?edge:core,1.2,.71*a)
 }
 if(burst>0&&full){
  for(let i=0;i<11;i++){
   const f=i/11,y=r*(f-.5)*.48,x=r*(1.27+f*.28)*burst;
   line(c,[[x-r*.27,y],[x,y]],core,1.1,a*(1-f)*burst)
  }
 }
}
function championMote(c,pattern,x,y,s,a,edge,hi,fade){
 const pts=pattern==='ice'?[[0,-1],[-.37,-.30],[-1,0],[-.37,.22],[0,1],[.36,.21],[1,0],[.35,-.26],[0,-1]]:
  pattern==='dust'?Array.from({length:9},(_,i)=>[cos(i*TAU/8)*(i%2?.7:1),sin(i*TAU/8)*(i%2?.7:1)]):
  pattern==='leaf'?[[-1,0],[-.15,-.44],[1,-.06],[.13,.34],[-1,0]]:
  [[-1,.24],[-.23,-.35],[-.27,.13],[.91,-.37]];
 const path=pts.map(([u,v])=>[x+s*(u*cos(a)-v*sin(a)),y+s*(u*sin(a)+v*cos(a))]);
 line(c,path,edge,Math.max(1.35,s*.22),fade*.65);
 line(c,path,hi,Math.max(.7,s*.071),fade);
}
function serveInsignia(c,id,t,r,a,burst,full){
 const [edge,core]=palettes[id];
 if(Object.hasOwn(CHAMPION_SERVES,id)){
  const pattern=CHAMPION_SERVES[id].passive.pattern;
  for(let i=0;i<(full?12:5);i++){
   const q=i*2.39996+t*.46,k=r*(.45+.73*grainHash(i,12)+burst*.31),d=.43+grainHash(i,13)*.57;
   championMote(c,pattern,k*cos(q),k*sin(q)*.65,d,q,edge,core,a*.55);
  }
 }else if(id==='racketGale'){
  // Several clipped aerofoils rotate away from a common diagonal spine.
  c.rotate(-.42-.16*sin(t*2));
  for(let k=0;k<(full?7:3);k++){
   const d=r*(.38+k*.098+burst*.48),curve=[],left=t*3.2+k*.58;
   for(let j=0;j<=38;j++){const v=j/38,q=left+v*2.84;curve.push([d*cos(q)+v*r*.15,d*sin(q)*(.18+.19*v)])}
   line(c,curve,edge,Math.max(1,r*.079),.29*a);
   line(c,curve.slice(7),core,Math.max(.95,r*.011),.91*a)
  }
 }else if(id==='racketFrost'){
  // Silvery overlapping orbital crescents, mirrored into a cold lunar halo.
  c.rotate(-.52+t*.46);c.scale(1,.73);
  for(let k=0;k<(full?4:2);k++){
   const d=r*(.41+k*.143+burst*.4),q=k*1.49+t*.83,back=[],lip=[];
   for(let j=0;j<=27;j++){const v=j/27,w=q+v*3.83;back.push([d*cos(w),d*sin(w)]);lip.unshift([(d-r*.14*sin(v*Math.PI))*cos(w),(d-r*.14*sin(v*Math.PI))*sin(w)])}
   c.beginPath();c.moveTo(...back[0]);for(const p of [...back.slice(1),...lip])c.lineTo(...p);c.closePath();
   c.fillStyle=k%2?core:edge;c.globalAlpha=a*.52;c.fill();line(c,back,core,Math.max(1,r*.013),.86*a);
  }
  for(let i=0;i<(full?16:5);i++){const q=i*2.39996-t*.25,d=r*(.32+i%6*.13);line(c,[[d*cos(q),d*sin(q)],[(d+r*.101)*cos(q-.038),(d+r*.101)*sin(q-.038)]],core,1.1,.71*a)}

 }
}
const WIND_SHAPE={wind:[1.75,.25,1],windVolley:[1.34,.13,-1],racketGale:[1.95,.17,.65],racketLawnBlade:[1.45,.075,-.66]};
function windSmoke(c,x,y,r,a){
 if(r<.3||a<.003)return;
 const fog=c.createRadialGradient(x,y,0,x,y,r);
 fog.addColorStop(0,'rgba(144,218,166,'+a+')');fog.addColorStop(.50,'rgba(94,178,136,'+(a*.62)+')');fog.addColorStop(1,'rgba(68,152,112,0)');
 c.globalAlpha=1;c.fillStyle=fog;c.fillRect(x-r,y-r,r*2,r*2);
}
function motif(c,id,t,r,fade,burst,full){
 const [col,hi]=palettes[id];
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
 halo(c,0,0,r,col,fade*.44);halo(c,0,0,r*.33,hi,fade*.45);
 const reach=full?1:.76;
 if(isWindSmoke(id)){
  c.globalCompositeOperation='source-over';
  const reach=full?.43:.34,[length,lift,curve]=WIND_SHAPE[id];
  for(let i=0;i<(full?20:9);i++){const k=grainHash(i,15),f=(grainHash(i,4)+t*(.13+k*.10))%1,x=r*((f-.48)*length),y=r*(Math.sin(f*6+i*.71+t*2)*lift*(.55+.49*k))-.14*r*f;
   windSmoke(c,x,y,r*(.08+reach*k*.33)*(1+.28*burst),fade*(.055+.115*k)*Math.sin(Math.PI*f))
  }
  const thread=Array.from({length:15},(_,j)=>{const x=j/14;return [r*length*(x-.5),r*lift*Math.sin(x*4+t*1.8)*curve]});
  line(c,thread,'#b9ecc6',.60,.20*fade);
 }else if(id==='superCounter'){
  const fold=full?smooth(t/1.56):0,travel=burst*r*.64;
  for(let k=0;k<(full?3:2);k++){
   const d=r*(.51+.21*k)+travel,pts=[];
   for(let j=0;j<=6;j++){
    const a=j*TAU/6-.5+t*.42;
    pts.push([cos(a)*d*(1-.31*fold+.18*burst),sin(a)*d*.74])
   }
   line(c,pts,col,Math.max(2,d*.095),.44*fade);line(c,pts,hi,Math.max(1,d*.018),.92*fade)
  }
  for(let i=0;i<4;i++){
   const x=(i-1.5)*r*.20, y=r*(-.81+i*.07), l=r*(.28+.55*burst);
   line(c,[[x-r*.18,y+l],[x,y],[x+r*.18,y+l]],i%2?col:hi,2,.61*fade);
  }
 }else if(id==='moonLob'){
  for(let i=0;i<(full?4:2);i++){
   const d=r*(.53+i*.175+burst*.27),pts=[];
   for(let j=0;j<=38;j++){
    const a=-.63+j*.093+t*.31;
    pts.push([d*cos(a)-r*i*.056,-d*sin(a)])
   }
   line(c,pts,col,Math.max(2,d*.116),.40*fade);line(c,pts.slice(4,35),hi,Math.max(1,d*.022),.87*fade)
  }
  for(let i=0;i<(full?14:6);i++){
   const a=i*2.399963+t*.42,d=r*(.4+(i%5)*.18),x=d*cos(a),y=-.77*d*sin(a),h=2+i%3;
   line(c,[[x-h,y],[x+h,y]],hi,1.2,.69*fade);line(c,[[x,y-h],[x,y+h]],hi,.95,.68*fade);
  }
 }else if(id==='racketPulse')pulseWave(c,t,r,fade,burst,full);
 else if(Object.hasOwn(serveLooks,id))serveInsignia(c,id,t,r,fade,burst,full);
 else if(id==='racketNova')constellation(c,t,r,fade,burst,full);
 else if(id==='water')waterRibbons(c,t,r,fade,burst,full);
 else if(id==='earth'){c.globalCompositeOperation='source-over';faultRocks(c,t,r,fade,burst,full);c.globalCompositeOperation='lighter'}
 else if(['iceVolley','waterVolley','earthSmash'].includes(id))netSpecial(c,id,t,r,fade,burst,full);
 else if(id==='windVolley'){
  // Layered crescent blades sweeping laterally across the string plane.
  for(let i=0;i<(full?5:3);i++){
   const d=r*(.38+i*.145),a=t*3.8+i*.51,pts=[];
   for(let j=0;j<=46;j++){const q=a+j*.057;pts.push([d*cos(q),d*sin(q)*.43])}
   line(c,pts,col,Math.max(2,r*.06),.32*fade);line(c,pts.slice(7),hi,Math.max(1,r*.017),.94*fade)
  }
  for(let i=0;i<8;i++){const x=r*(i-3.5)*.17;line(c,[[x-r*.18,-r*.48],[x+r*.21,r*.38]],hi,1.2,.55*fade)}
 }else if(id==='thunderSmash'){
  // Vertical lightning pillar and branching shock rings contrast with horizontal lightning serve/drive.
  for(let i=0;i<(full?6:3);i++){
   const pts=[];for(let n=0;n<15;n++)pts.push([r*(.14*sin(n*8+i*2+t*9)+.08*i-.2),r*(-1.2+n*.114)]);
   line(c,pts,col,Math.min(2.5,r*.039),.26*fade);line(c,pts,hi,Math.min(1.1,Math.max(.65,r*.009)),.82*fade)
  }
  for(let i=0;i<5;i++){
   const arc=[],start=i*1.27+t*.49,rad=r*(.40+burst*.26+grainHash(i,2)*.37);
   for(let j=0;j<=12;j++){const q=start+j*.073,b=rad*(1+.05*Math.sin(j*3.8+i));arc.push([cos(q)*b,r*.37+sin(q)*b*.34])}
   line(c,arc,i%2?hi:col,.55+grainHash(i,12)*.48,.55*fade)
  }
 }else if(id==='lightning'){
  for(let i=0;i<(full?7:4);i++){
   c.rotate(TAU/(full?7:4)+.04*sin(t*7+i));
   const pts=[[0,0]];
   for(let n=1;n<=11;n++){
    const x=n*r*.094*reach,y=r*(sin(n*15+i*7+Math.floor(t*13))*.093+sin(n*26+i*t)*.048);
    pts.push([x,y]);
    if(n===6)line(c,[[x,y],[x+r*.1,y-r*.14],[x+r*.13,y-r*.08],[x+r*.24,y-r*.2]],hi,1,fade*.7)
   }
   line(c,pts,col,Math.min(2,r*.027),.26*fade);line(c,pts,'#fffbe6',Math.min(1,Math.max(.58,r*.008)),.80*fade)
  }
 }else if(id==='ice'){
  c.rotate(t*.71);
  for(let i=0;i<12;i++){
   c.rotate(TAU/12);
   const l=r*(i%2?.82:.58)*reach*(1+.15*sin(5*t+i)),d=r*(.22+burst*.24);
   for(let j of [-1,1]){
    c.beginPath();c.moveTo(d,0);c.lineTo(d+l*.36,j*r*.075);c.lineTo(d+l,0);c.closePath();
    c.fillStyle=j===1?col:hi;c.globalAlpha=fade*(j===1?.64:.29);c.fill();
    c.strokeStyle=hi;c.lineWidth=.85;c.globalAlpha=.78*fade;c.stroke()
   }
  }
 }else{
  const wind=id==='wind';
  c.rotate(wind?-.4:.7);
  for(let i=0;i<(full?6:3);i++){
   let pts=[];
   for(let n=0;n<=46;n++){
    const v=n/46,q=t*(wind?5:-4)+i*2.4+v*(wind?4.7:3.5),d=r*reach*(wind?.59+i*.075:.13+v*.9);
    pts.push([d*cos(q),d*sin(q)*(wind?.36+.12*cos(t+i):.75)+(wind?r*(i-2)*.13:0)])
   }
   line(c,pts,col,Math.max(1,r*.052),.29*fade);line(c,pts.slice(12),hi,Math.max(1,r*.014),.86*fade)
  }
 }
 c.restore()
}
function film(c,w,h,id,t,p,worldBall=false,physicalBeat=false){
 const {hit,pulse,cut}=phase(t,id),[col,hi]=palettes[id];
 c.save();
 const vignette=c.createRadialGradient(p.x,p.y,0,p.x,p.y,Math.hypot(w,h)*.57);
 vignette.addColorStop(0,'#02032308');vignette.addColorStop(.66,'#040a225f');vignette.addColorStop(1,'#01011abd');
 c.fillStyle=vignette;c.globalAlpha=pulse;c.fillRect(0,0,w,h);
 c.translate(p.x,p.y);
 const s=Math.min(w,h),burst=smooth((t-1.56)/.78);
 const r=s*(.12+.13*smooth(t/1.56)+.27*burst);
 if(!physicalBeat&&!hasGroundServeSigil(id)&&!racketBurstSkill(id)){
  motif(c,id,t,r,id==='racketNeonBreak'?pulse*.26:pulse,burst,true);
  if(!isWindSmoke(id))drawSkillFinish(c,id,t,r,pulse*(id==='racketNeonBreak'?.34:.69),burst,true,palettes[id]);
 }
 if(!physicalBeat&&!racketBurstSkill(id))drawRacketGrains(c,id,t,r,pulse*.89,burst,true,palettes[id]);
 c.globalCompositeOperation='lighter';
 if(!physicalBeat&&t>1.56&&id!=='earth'&&!hasGroundServeSigil(id)&&!isLightning(id)&&!racketBurstSkill(id))for(let i=0;i<3;i++){
  const a=(t-1.56-i*.077)/.74;
  if(a<=0||a>=1)continue;
  c.beginPath();c.ellipse(0,0,s*a*.91,s*a*(id==='water'?.57:.71),id==='water'?-.34:-.54,0,TAU);
  c.strokeStyle=i===0?hi:col;c.lineWidth=(1-a)*6;c.globalAlpha=1-a;c.stroke()
 }
 // Keep the toss and contact seam visible through the flash.
 const gain=physicalBeat||racketBurstSkill(id)?0:worldBall?.38:.64;
 halo(c,0,0,s*.33,hi,hit*gain);halo(c,0,0,s*.125,'#ffffff',hit*gain*.82);
 if(!physicalBeat&&!racketBurstSkill(id)&&!worldBall&&t>cut&&t<2.15){
  c.save();
  const approach=smooth((t-cut)/(1.56-cut)),volley=volleyFilm(id),smash=smashFilm(id),serve=serveFilm(id);
  const rr=s*(volley?.026:smash?.033:.036)*(1-burst);
  const bx=volley?s*(-(1-approach)*.68+burst*.79):smash?s*(-(1-approach)*.11+burst*.33):-s*(1-approach)*.25;
  const by=volley?s*(-(1-approach)*.11-burst*.055):smash?s*(-(1-approach)*.83+burst*1.09):serve?s*(-(1-approach)*.75-burst*.34):-s*((1-approach)*.47+burst*.34);
  if(volley||smash){
   const l=s*(volley?.33:.18)*(.57+hit*.43);
   line(c,[[bx-l,by-(smash?l*2:l*.11)],[bx,by]],hi,3.6,pulse*.45)
  }
  c.translate(bx,by);
  c.globalCompositeOperation='source-over';c.globalAlpha=1-smooth((t-1.8)/.35);
  const nap=c.createRadialGradient(-rr*.23,-rr*.34,rr*.05,0,0,Math.max(.01,rr));
  nap.addColorStop(0,'#fbffaf');nap.addColorStop(.62,'#d8ec36');nap.addColorStop(1,'#95ad1d');
  c.fillStyle=nap;c.beginPath();c.arc(0,0,rr,0,TAU);c.fill();
  c.clip();c.rotate(t*5);c.strokeStyle='#ffffea';c.lineWidth=rr*.14;
  for(const j of [-1,1]){c.beginPath();c.arc(j*rr*1.36,0,rr,0,TAU);c.stroke()}
  c.restore()
 }
 // Orient the lens streak along the shot rather than stamping the same
 // horizontal flare over a baseline drive, net shear, and overhead slam.
 const signature=SKILL_FINISH[id];
 c.rotate(smashFilm(id)?1.35:volleyFilm(id)?-.19:serveFilm(id)?-.32:id==='wind'?.38:0);
 c.scale(1,.016+signature[3]*.008);
 if(!physicalBeat&&!racketBurstSkill(id))halo(c,0,0,Math.min(Math.max(w,h)*.52,w*(.65+signature[2]*.17)),hi,pulse*(.18+hit*.57));c.restore();
 c.fillStyle='#040713';const bar=h*(w<h?.054:.068)*pulse;c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
}
const traceLife=id=>id==='wind'?.95:id==='moonLob'?.56:id==='superCounter'?.37:.24;
function trail(c,pts,id,t,p){
 if(racketBurstSkill(id))return; // Distinct world particles instead of connected ribbons.
 const [col,hi]=palettes[id];
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],alpha=clamp(1-b.age/traceLife(id)),q=[[a.x,a.y],[b.x,b.y]];
  if(isWindSmoke(id)){
   const [length,lift,curve]=WIND_SHAPE[id],drift=sin(i*.67+t*5)*curve,spread=alpha*(5+6*grainHash(i,15))*length*.55;
   c.globalCompositeOperation='source-over';
   windSmoke(c,a.x+drift*spread,a.y-spread*.49,3.2+alpha*(5+grainHash(i,20)*13),alpha*.18);
   if(i%3===0)windSmoke(c,b.x+spread*.19,b.y+spread*.30,1.8+spread*.85,alpha*.14);
   line(c,[[a.x,a.y],[a.x+drift*spread*.23,a.y-spread*lift*.29],[b.x,b.y]],'#8fe4b3',.56+alpha*.31,.21*alpha);
   c.globalCompositeOperation='lighter';
  }else if(id==='superCounter'||id==='moonLob'){
   const moon=id==='moonLob',dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len,rr=(4+(moon?8:4)*Math.abs(sin(i*.49+t*4)))*alpha;
   line(c,q,col,(moon?13:17)*alpha+.8,.56*alpha);
   line(c,q,'#fff9e9',2.1+2.1*alpha,.88*alpha);
   if(i%3===0){
    c.beginPath();
    c.ellipse(a.x,a.y,rr+1,rr*(moon?.52:.85)+1,Math.atan2(dy,dx),moon?-.24:0,moon?3.56:TAU);
    c.lineWidth=1.2;c.strokeStyle=hi;c.globalAlpha=.87*alpha;c.stroke();
   }
   if(!moon)line(c,[[a.x+nx*rr,a.y+ny*rr],[b.x,b.y],[a.x-nx*rr,a.y-ny*rr]],col,1.33,.55*alpha)
  }else if(Object.hasOwn(serveLooks,id)){
   const dx=b.x-a.x,dy=b.y-a.y,norm=Math.max(1,Math.hypot(dx,dy)),nx=-dy/norm,ny=dx/norm;
   if(id==='racketGale'){
    line(c,q,col,8*alpha+.35,.48*alpha);
    const k=(i%4-1.5)*4.2*alpha;
    line(c,[[a.x+nx*k,a.y+ny*k],[b.x-nx*k,b.y-ny*k]],hi,1.41+alpha,.92*alpha)
   }else if(id==='racketFrost'){
    line(c,q,col,15*alpha+.5,.32*alpha);
    line(c,q,hi,1.55+alpha*2.9,.95*alpha);
    if(i%3===0){c.beginPath();c.ellipse(a.x,a.y,2+alpha*5,1+alpha*2,Math.atan2(ny,nx),-.4,2.4);c.globalAlpha=.67*alpha;c.strokeStyle=hi;c.lineWidth=1.2;c.stroke()}

   }else{
    line(c,q,col,17*alpha+.5,.49*alpha);line(c,q,hi,2.4*alpha+.9,.96*alpha);
    if(i%3===0){
     const m=4+7*alpha,k=[a.x+nx*m,a.y+ny*m],l=[a.x-nx*m,a.y-ny*m];
     line(c,[[a.x-dx*.5,a.y-dy*.5],k,[b.x,b.y],l,[a.x-dx*.5,a.y-dy*.5]],hi,1.25,.82*alpha)
    }
   }
  }else if(volleyFilm(id)){
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),n=[-dy/len,dx/len],u=[dx/len,dy/len];
   const w=(id==='iceVolley'?5.5:14)*alpha*Math.sin(i*.74-t*11);
   line(c,q,col,(id==='waterVolley'?18:11)*alpha+.5,.44*alpha);
   line(c,q,hi,(id==='iceVolley'?3.9:2.4)*alpha+.65,.89*alpha);
   const p1=[a.x+n[0]*w,a.y+n[1]*w],p2=[b.x-n[0]*w,b.y-n[1]*w];
   line(c,[p1,p2],hi,1.2,.73*alpha);
   if(id==='iceVolley')line(c,[p1,[a.x+u[0]*9*alpha,a.y+u[1]*9*alpha],p2],hi,1.05,.64*alpha);
   if(id==='waterVolley'&&i%2===0){c.fillStyle=hi;c.globalAlpha=.77*alpha;c.beginPath();c.arc(...p2,1+2.2*alpha,0,TAU);c.fill()}
  }else if(smashFilm(id)){
   line(c,q,col,(id==='earthSmash'?24:16)*alpha+.5,.51*alpha);
   line(c,q,hi,4.5*alpha+.6,.87*alpha);
   const lift=alpha*(id==='earthSmash'?12:21);
   const x=Math.sin(i*12.1+t*(id==='thunderSmash'?25:8))*lift*.63;
   line(c,[[a.x+x,a.y-lift],[a.x-x*.42,a.y-lift*.31],[b.x,b.y]],hi,1.43,.72*alpha);
   if(id==='earthSmash'&&i%2===0){c.beginPath();c.ellipse(a.x,a.y+8,lift,lift*.28,0,0,TAU);c.globalAlpha=.67*alpha;c.strokeStyle=hi;c.stroke()}
  }else if(id==='racketPulse'){
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),n=[-dy/len,dx/len];
   line(c,q,col,15*alpha+.5,.38*alpha);line(c,q,hi,2.9*alpha+.7,.91*alpha);
   for(const sign of [-1,1]){
    const r=alpha*(7+4*sin(i*.7-t*16))*sign;
    line(c,[[a.x+n[0]*r,a.y+n[1]*r],[b.x+n[0]*r,b.y+n[1]*r]],col,1.5,.69*alpha)
   }
   if(i%4===0){
    c.beginPath();c.ellipse(a.x,a.y,3+11*alpha,1.3+3.2*alpha,Math.atan2(dy,dx)+Math.PI/2,0,TAU);
    c.strokeStyle=hi;c.globalAlpha=.72*alpha;c.lineWidth=1.4;c.stroke()
   }
  }else if(id==='racketNova'){
   line(c,q,col,12*alpha+.7,.46*alpha);line(c,q,'#f7ffff',1.4+2*alpha,alpha);
   const v=sin(i*.52+t*12)*12*alpha;
   line(c,[[a.x+v,a.y-v*.25],[b.x+v,b.y-v*.25]],i%2?'#b8edff':hi,1.5,.95*alpha);
   if(i%4===0)line(c,[[a.x+v-4,a.y],[a.x+v+4,a.y],[a.x+v,a.y-5],[a.x+v,a.y+5]],hi,1,alpha*.89)
  }else if(id==='water'){
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(Math.hypot(dx,dy),1),nx=-dy/len,ny=dx/len;
   const r=sin(i*.58+t*24)*10*alpha;
   line(c,[[a.x+nx*r,a.y+ny*r],[b.x+nx*r,b.y+ny*r]],col,12*alpha+.3,alpha*.45);
   line(c,[[a.x-nx*r,a.y-ny*r],[b.x-nx*r,b.y-ny*r]],hi,2.6*alpha+.2,alpha*.93);
   if(i%3===0){c.fillStyle=hi;c.globalAlpha=.7*alpha;c.beginPath();c.arc(a.x+nx*r*1.6,a.y+ny*r*1.6,1+2.6*alpha,0,TAU);c.fill()}
  }else if(id==='earth'){
   c.fillStyle=i%2?'#ab6e52':'#4c302a';c.globalAlpha=alpha*.6;c.beginPath();
   const d=(.43+.85*grainHash(i,7))*alpha;
   c.moveTo(a.x-d,a.y);c.lineTo(a.x,a.y-d);c.lineTo(a.x+d,a.y+2);c.lineTo(a.x+2,a.y+d);c.closePath();c.fill();
   line(c,q,hi,3.8*alpha+.2,alpha*.79);
  }else{
  line(c,q,col,(isLightning(id)?5:15)*alpha+.2,alpha*.32);
  line(c,q,hi,(isLightning(id)?1.55:4)*alpha+.2,alpha*.89);
  const r=sin(i*3.41+t*17)*12;
  line(c,[[a.x+r,a.y],[b.x+r*.88,b.y+3]],hi,1.8,.63*alpha)
  }
 }
 c.translate(p.x,p.y);const radius=26+12*Math.exp(-5*t);
 if(!hasGroundServeSigil(id)&&!hasFireContact(id)){motif(c,id,t,radius,.58,0,false);if(!isWindSmoke(id))drawSkillFinish(c,id,t,radius,.49,0,false,palettes[id]);}
 if(!hasFireContact(id))drawRacketGrains(c,id,t,radius,.64,0,false,palettes[id]);
 halo(c,0,0,11,'#ffffff',.88);c.restore()
}
// Add actual world-space geometry when WebGL is in use. Canvas projection and the
// 2D projector share camera and motion; software users keep the drawn visual cues.
function createVolume(T,lamp){
 const water=new T.SphereGeometry(1,10,7),earth=new T.DodecahedronGeometry(1,0),racketNova=new T.OctahedronGeometry(1,0);
 for(const shape of [water,earth]){
  const v=shape.attributes.position;
  for(let n=0;n<v.count;n++){
   const x=v.getX(n),y=v.getY(n),z=v.getZ(n);
   const f=shape===water?1-.29*y:.91+.16*sin(8*x+9*z+7*y);
   v.setXYZ(n,x*f,y*(shape===water?1:.71),z*f);
  }
  shape.computeVertexNormals();
 }
 const mats={
  water:new T.MeshPhysicalMaterial({color:0x07b5ff,emissive:0x034369,emissiveIntensity:.48,roughness:.24,metalness:.16,clearcoat:.8,transparent:true,opacity:.83,depthWrite:false}),
  earth:new T.MeshStandardMaterial({color:0x987457,emissive:0x6e390e,emissiveIntensity:.13,roughness:.7,flatShading:true,transparent:true,opacity:1,depthWrite:false}),
  racketNova:new T.MeshStandardMaterial({color:0xffefba,emissive:0xa77eff,emissiveIntensity:.91,roughness:.27,metalness:.35,transparent:true,opacity:1,depthWrite:false})
 };
 const nodes=Object.fromEntries(Object.entries({water,earth,racketNova}).map(([id,g])=>[id,Array.from({length:21},()=>{
  const o=new T.Mesh(g,mats[id]);lamp.add(o);o.visible=false;return o
 })]));
 let active;
 function clear(id){if(id)for(const x of nodes[id])x.visible=false}
 return {update(id,t,power,trail=false){
  if(id!==active)clear(active);
  active=nodes[id]?id:null;
  if(!active)return;
  const isWater=id==='water',after=t-1.56,burst=trail?0:smooth(after/.67),pulse=trail?.77:phase(t).pulse;
  mats[id].opacity=pulse*(isWater?.75:.99);
  let i=0;
  for(const o of nodes[id]){
   const k=i++,q=grainHash(k,9)*TAU+(isWater?1.48:-.52)*t,d=(trail?.43:.89+.67*burst)*(.28+grainHash(k,17)*1.03);
   const y=isWater?sin(q*.72)*d*.66+.2*Math.cos(k+t*5)+burst*.32:sin(k*6.141)*d*.48-.28+burst*(.79+k%4*.2);
   o.visible=pulse>.01&&(!trail||k<7);
   const fall=trail?0:Math.max(0,after);
   const offset=fall*(1.5+grainHash(k,4)*1.72-4.905*fall);
   o.position.set(cos(q)*d,Math.max(.012-lamp.position.y,y+offset),sin(q)*d);
   const s=(trail?.008:.016)*(.41+grainHash(k,15)*1.54)*(1+burst*.13)*power;
   o.scale.set(s,s*(isWater?1.13+grainHash(k,16)*.36:.67+grainHash(k,16)*.67),s);o.rotation.set(q*.48,k+t*(isWater?4:2),q*.84)
  }
 },dispose(){
  for(const pool of Object.values(nodes))for(const o of pool)o.removeFromParent();
  water.dispose();earth.dispose();racketNova.dispose();Object.values(mats).forEach(m=>m.dispose())
 }}
}
const COUNTER_HIT=1.56;
function counterOverlay(c,w,h,id,t,p,path,pulse,accentOnly=false){
 if(!Number.isFinite(p?.x+p?.y))return;
 const [col,hi]=palettes[id]??['#41bffa','#e4fbff'],s=Math.min(w,h);
 const hit=t-COUNTER_HIT,flash=Math.max(0,1-Math.abs(hit)/.13),spread=smooth(hit/.64);
 c.save();
 if(!accentOnly){
  const g=c.createRadialGradient(p.x,p.y,s*.10,p.x,p.y,Math.hypot(w,h)*.61);
  g.addColorStop(0,'#221b3600');g.addColorStop(.65,'#0a193780');g.addColorStop(1,'#090a18ed');
  c.fillStyle=g;c.globalAlpha=pulse*.91;c.fillRect(0,0,w,h);
 }
 c.globalCompositeOperation='lighter';c.lineCap='round';
 if(path.length>1&&!accentOnly){
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],fade=pulse*i/path.length,brush=[[a.x,a.y],[b.x,b.y]];
   line(c,brush,hit<0?col:hi,12*fade+.6,fade*.22);
   line(c,brush,hit<0?hi:'#fff8de',3.1*fade+.4,fade*.85)
  }
 }
 c.translate(p.x,p.y);
 const power=accentOnly?.58:1;
 if(hit>=0&&hit<.80){
  for(let i=0;i<28;i++){
   const q=i*2.39996,d=s*(.07+spread*(.24+i%7*.064))*power;
   const x=cos(q)*d,y=sin(q)*d*.80;
   line(c,[[x*(.60+.14*spread),y*.66],[x,y]],i%3?hi:col,1+i%4*.36,(1-spread)*pulse*.94)
  }
  for(let i=0;i<3;i++){
   const u=clamp((hit-i*.048)/.53);if(!u||u>=1)continue;
   c.beginPath();c.ellipse(0,0,s*u*.68*power,s*u*.24*power,-.45,0,TAU);
   c.strokeStyle=i%2?col:hi;c.globalAlpha=(1-u)*.86*pulse;c.lineWidth=1+3*(1-u);c.stroke()
  }
 }
 if(hit<0&&hit>-.40){
  const u=(hit+.40)/.40;
  for(let i=0;i<6;i++){
   const q=i*1.71,d=s*(.11+(1-u)*.26)*power;
   line(c,[[cos(q)*d,sin(q)*d],[cos(q)*d*.72,sin(q)*d*.72]],col,1.6,pulse*u*.53)
  }
 }
 halo(c,0,0,s*.31*power,col,pulse*flash*.65);halo(c,0,0,s*.16*power,'#ffffff',pulse*flash*.91);
 c.restore();
 if(!accentOnly){
  c.fillStyle='#0b0d1a';const bar=h*.06*pulse;c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
 }
}
const DAMAGE_BREAK=.46,DAMAGE_FLOOR=1.45;
function damageOverlay(c,w,h,kind,t,p,trail,pulse,groundAge){
 const dropped=kind==='drop', warm='#ffd19c',cold='#ddf7ff';
 const center=Number.isFinite(p?.x+p?.y)?p:{x:w/2,y:h/2};
 const s=Math.min(w,h),v=t-DAMAGE_BREAK,land=groundAge>=0?t-groundAge:-1;
 const shake=Math.max(0,1-Math.abs(v)/.11),after=clamp(v/.68);
 c.save();
 const bg=c.createRadialGradient(center.x,center.y,s*.07,center.x,center.y,Math.hypot(w,h)*.63);
 bg.addColorStop(0,dropped?'#34190f00':'#07243a00');
 bg.addColorStop(.64,dropped?'#3021309c':'#13243896');bg.addColorStop(1,'#070811f6');
 c.fillStyle=bg;c.globalAlpha=.96*pulse;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 if(dropped&&trail.length>2){
  const knots=trail.map(q=>[q.x,q.y]);
  line(c,knots,warm,9,.13*pulse);
  line(c,knots,warm,1.45,.56*pulse);
 }
 c.translate(center.x,center.y);
 if(dropped){
  if(v>=0&&v<1.89){
   for(let i=0;i<15;i++){
    const f=(v*.93+i*.371)%1,x=s*sin(i*4.07)*(.04+.34*f),y=s*(.12*f*f-.15*sin(v*4+i)*f);
    line(c,[[x,y],[x*1.17,y+s*.024]],i%2?warm:'#fff5dc',1+i%3*.33,pulse*sin(f*Math.PI)*.71);
   }
  }
  if(land>=0&&land<.77){
   for(let i=0;i<3;i++){
    const k=(land-i*.075)/.61;if(k<=0||k>=1)continue;
    c.beginPath();c.ellipse(0,0,s*(.035+k*.31),s*(.015+k*.067),0,0,TAU);
    c.strokeStyle=i%2?'#f1c9ac':'#fff4d4';c.lineWidth=1+2.1*(1-k);c.globalAlpha=pulse*(1-k)*.78;c.stroke()
   }
   for(let i=0;i<22;i++){
    const k=clamp(land*1.19),q=i*2.39996,x=cos(q)*s*k*(.20+i%6*.026),y=sin(q)*s*k*.06-k*(1-k)*s*.26;
    halo(c,x,y,s*(.007+i%3*.004),i%2?warm:'#ffeab7',pulse*(1-k)*.30)
   }
  }
 }else if(v>=0){
  // Irregular tethered ends pull apart and break in the center. Scatter glints
  // follow arced slack strings rather than drawing a fake intact string bed.
  c.rotate(.31);
  for(let i=0;i<15;i++){
   const y=(i-7)*s*.019,d=(.044+i%5*.019)*s*(1+.59*after),q=i%2?1:-1,x=q*s*after*(.10+i%4*.058);
   const tail=[[x-q*d,y+q*s*.008],[x,y-.027*s*sin(v*10+i)],[x+q*d*.88,y+s*.06*after]];
   line(c,tail,'#b0e9ff',3.4,pulse*(1-after)*.41);line(c,tail,cold,1.03,pulse*(1-after)*.99)
  }
  for(let i=0;i<18;i++){
   const q=i*2.39996,d=s*(.11+i%5*.05)*after,x=d*cos(q),y=d*sin(q)*.82;
   line(c,[[x*.88,y*.88],[x,y]],i%5?'#fff6d6':cold,1.45,(1-after)*.89*pulse);
  }
 }
 halo(c,0,0,s*(dropped?.19:.24),dropped?warm:cold,shake*pulse*.69);
 c.restore();
 const bar=h*.055*pulse;if(bar>0){c.fillStyle='#0d0b16';c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar)}
}
export function createEffects(T,view){
 const {canvas,camera,scene}=view,existing=canvas.ownerDocument.getElementById?.('fx'),layer=existing||canvas.ownerDocument.createElement('canvas');
 layer.setAttribute('aria-hidden','true');
 if(!existing)layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
 if(!existing)canvas.insertAdjacentElement('afterend',layer);
 const c=layer.getContext('2d'),sound=soundtrack(),pts=[];
 const lamp=new T.PointLight(0xffffff,0,4);scene.add(lamp);
 const volume=view.renderer&&!view.cpu?createVolume(T,lamp):null;
 const depth=volume?createSkillDepth(T,scene):null;
 const wetMesh=volume?createWaterMesh(T,scene):null, calm=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 let pendingWet=null;
 function waterImpact(center,id,age,cinema,side,direction){
  if(contactMedium(id)==='water'){
   const dots=waterSpray(age,{volley:id==='waterVolley',side,reduced:calm,direction});
   if(wetMesh)wetMesh.update(dots,center,camera,{refract:cinema&&!calm&&view.quality!=='low'});
   else if(view.renderer&&dots.length)pendingWet={dots,center,cinema};
   else drawRacketContact(c,(...xyz)=>view.getScreenPoint(...xyz),center,id,age,cinema,side);
  }else drawRacketContact(c,(...xyz)=>view.getScreenPoint(...xyz),center,id,age,cinema,side);
 }
 function afterScene(base,w,h){
  const pending=pendingWet;pendingWet=null;
  if(pending)paintWaterSpray(c,(...xyz)=>view.getScreenPoint(...xyz),pending.center,pending.dots,pending.cinema,{canvas:base,w,h});
 }

 let lastTacticalAge=-1,lastTacticalKey=null;
 let lastFilm=-1,lastFX=-1,fireLiveAfterFilm=false,lit=false,dead=false,sounded=false,lastId=null,damageAge=-1,damageKey=null,damageTrace=[],groundAge=-1,counterAge=-1,counterKey=null,counterTrace=[];
 const impactLens=new T.Vector3();
 const target=new T.Vector3(),hero=new T.Vector3(),origin=new T.Vector3(),eye=new T.Vector3(),quat=new T.Quaternion(),baseAim=new T.Vector3();
 function racketCenter(st,side){
  const away=side===1,athlete=away?view.opponentRig:view.playerRig,rig=athlete?.root??athlete;
  const pl=(away?st.opponent:st.player)||{x:0,z:away?-12:12};
  const grip=rig?.getObjectByName?.('racket-grip');
  target.set(pl.x+(away?-.6:.6),1.16,pl.z+(away?.4:-.4));
  if(grip)grip.localToWorld(target.set(0,.55,0));
  return {away,rig,pl};
 }
 let statusTime=0;
 function racketStatus(st,dt){
  statusTime+=(Number.isFinite(dt)?Math.min(.05,Math.max(0,dt)):0);
  for(let side=0;side<2;side++){
   const status=st.athleteStatus?.[side];
   if(!(status?.remaining>0)||!['freeze','paralyze'].includes(status.kind))continue;
   const actor=(side?view.opponentRig:view.playerRig),rig=actor?.root??actor;
   const grip=rig?.getObjectByName?.('racket-grip');
   const frame=side===0&&st.phase==='aim'?view.aimRacket:grip?.getObjectByName('racket')??grip;
   if(!frame||frame.visible===false)continue;
   const {kind,remaining}=status,intensity=clamp(remaining*8),phase=statusTime*(side?-1:1),scratch=new T.Vector3();
   const project=(x,y,z)=>{
    frame.localToWorld(scratch.set(x,y,z));
    const p=view.getScreenPoint(scratch.x,scratch.y,scratch.z);
    return p?.inDepth!==false&&Number.isFinite(p?.x+p?.y)?[p.x,p.y]:null;
   };
   const path=(samples,edge,core,width,alpha)=>{
    const pts=samples.map(p=>project(...p)).filter(Boolean);
    if(pts.length<2)return;
    line(c,pts,edge,width,alpha*.48);line(c,pts,core,Math.max(.72,width*.31),alpha);
   };
   c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
   if(kind==='freeze'){
    // Rim, string bed, throat and handle share the exact animated grip transform.
    for(const face of [-1,1]){
     path(Array.from({length:49},(_,i)=>{const a=i*TAU/48;return [.178*cos(a),.39+.224*sin(a),face*.018]}),'#51d7ff','#e1f6ff',3.1,.76*intensity);
     for(let i=-4;i<=4;i++){
      const x=i*.031,y=i*.045,hy=.20*Math.sqrt(Math.max(0,1-(x/.158)**2)),hx=.157*Math.sqrt(Math.max(0,1-(y/.214)**2));
      path([[x,.39-hy,face*.011],[x,.39+hy,face*.011]],'#71dfff','#d2efff',1.7,.40*intensity);
      path([[-hx,.39+y,face*.013],[hx,.39+y,face*.013]],'#71dfff','#e7faff',1.6,.42*intensity);
     }
    }
    for(let i=0;i<31;i++){
     const a=i*2.399963,face=i%2?1:-1;
     const head=i<22,y=head?.39+.216*sin(a):-.24+(i-22)*.048;
     const x=head?.171*cos(a):(y>.06?.025+(y-.06)*.50:.029)*cos(a);
     const z=face*(.012+grainHash(i,2)*.012),size=.011+grainHash(i,7)**2*.032;
     const pts=[[x-size*.52,y-size*.32,z],[x+size*.42,y-size*.36,z],[x+size*.48,y+size*.30,z+face*.013],[x,y+size,z+face*.024],[x-size*.51,y+size*.27,z]].map(p=>project(...p));
     if(!pts.every(Boolean))continue;
     c.beginPath();c.moveTo(...pts[0]);for(const pt of pts.slice(1))c.lineTo(...pt);c.closePath();
     c.fillStyle=i%3?'#9fe7ff':'#e7fdff';c.globalAlpha=intensity*(.32+grainHash(i,4)*.44);c.fill();
     line(c,[pts[1],pts[3],pts[0]],'#eefaff',.75,intensity*.68);
    }
   }else{
    // Two oppositely turning, jagged coils cross both faces as the racket swings.
    for(let band=0;band<2;band++){
     const strand=Array.from({length:46},(_,i)=>{
      const u=i/45,y=-.24+.85*u,angle=u*TAU*3.35+phase*7.5*(band?-1:1)+band*Math.PI;
      const span=y<.07?.035:y<.21?.035+(y-.07)*.64:.032+.158*Math.sqrt(Math.max(0,1-((y-.39)/.227)**2));
      const flicker=.83+grainHash(i+band*63,Math.floor(phase*14))*.30;
      return [span*cos(angle)*flicker,y,.055*sin(angle)*flicker];
     });
     path(strand,band?'#c072ff':'#e9aa46',band?'#f0ddff':'#fff2aa',3.1,.89*intensity);
    }
   }
   c.restore();
  }
 }
 function strikePunch(center,id,age,v={},cinema=false){
  const style=palettes[id]??(id==='rescue'?['#39cfff','#ebfbff']:['#63f5cb','#fff3ce']);
  if(!center)return;
  const t=strikeBeat(age);
  if(!t)return;
  if(cinema&&!calm){
   impactLens.set(center.x,center.y,center.z).sub(camera.position);
   if(impactLens.lengthSq()>.32){
    camera.position.addScaledVector(impactLens.normalize(),.18*t.push*strikeStyle(id).power);
    camera.updateMatrixWorld(true);
   }
  }
  const show=drawStrikeBeat(c,(...xyz)=>view.getScreenPoint(...xyz),center,id,age,style,{cinema,reduced:calm,dir:v.direction});
  if(show&&t.flash>0){
   lamp.position.set(center.x,center.y+.07,center.z);
   lamp.color.set(style[1]);lamp.intensity+=t.flash*(cinema?2.8:1.2);
  }
 }
 function liveRacketGrains(st,id,side,age,colors,duration=.44){
  if(racketBurstSkill(id)||age<0||age>=duration)return;
  racketCenter(st,side);
  const p=view.getScreenPoint(target.x,target.y,target.z);
  if(!p||p.visible===false||!Number.isFinite(p.x+p.y))return;
  const t=age/duration;
  c.save();c.translate(p.x,p.y);
  drawRacketGrains(c,id,age,13+10*t,.84*(1-t)**.78,.32*t,false,colors,true);
  c.restore();
 }
 function direct(st,t){
  const {away,rig,pl}=racketCenter(st,st.cinematic.side);
  const {shot,pulse,hit,cut}=phase(t,st.cinematic.skill);
  hero.set(pl.x,1.12,pl.z);
  if(st.cinematic.skill==='windVolley'&&view.windClones){
   // Clone footage owns a wider camera so both doubles stay on screen.
   // Anchor the existing impact sparks and light to the real hitting racket
   // instead of recentering on the original athlete across the court.
   const strike=view.windClones?.rigs.find(d=>d.active)?.rig.getObjectByName('racket-grip');
   if(strike)strike.localToWorld(target.set(0,.55,0));
   lamp.position.copy(target);lamp.position.y+=.27;lamp.intensity=(1.1+hit*3.8)*pulse;
   return view.getScreenPoint(target.x,target.y,target.z);
  }
  const id=st.cinematic.skill,stroke=st.cinematic.animationStroke??st.cinematic.stroke??pl.swing?.kind,back=stroke==='back'||stroke==='volleyBack'||stroke==='backVolley'||(stroke==='volley'&&(rig?.userData?.pose?.volleyBack??(pl.swing?.direction===-1||target.x<pl.x)));
  const side=back?-1:1,water=id==='water',earth=id==='earth',nova=id==='racketNova';
  const volley=volleyFilm(id)||stroke==='volley'||stroke?.startsWith('volley'),smash=smashFilm(id)||stroke==='smash';
  const frame=1/(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
  if(Object.hasOwn(serveLooks,id)){
   const f=serveLooks[id],p=t/cut;
   if(shot==='orbit'){
    const v=smooth(p),w=Math.max(0,frame-1.45);
    eye.set(pl.x+f.start[0]+f.pull[0]*v,f.start[1]+f.pull[1]*v,pl.z+f.start[2]+f.pull[2]*v+Math.sign(f.start[2])*w*.33);
    hero.lerp(target,.76+.15*v)
   }else if(shot==='focus'){
    const v=smooth((t-cut)/(1.56-cut));
    eye.set(target.x+f.push[0]*(1-v*.3),target.y+f.push[1]+.23*v,target.z+f.push[2]*(1-v*.12));
    hero.lerp(target,.91+.09*v)
   }else{
    const v=smooth((t-1.56)/1.04);
    eye.set(target.x+f.exit[0]+v*.99,target.y+f.exit[1]+v*2.8,target.z+f.exit[2]+v*4.11);
    hero.lerp(target,.94-.26*v)
   }
  }else if(id==='racketPulse'){
   // Start astern of the serving shoulder, rise with the toss and then pull
   // back above the baseline to let the twin pressure waves open down-court.
   if(shot==='orbit'){
    const v=smooth(t/cut);
    eye.set(pl.x+1.56+Math.max(0,frame-1.4)*.36,1.24+v*1.96,pl.z+2.55-v*1.18);
    hero.lerp(target,.66+.18*v)
   }else if(shot==='focus'){
    const v=smooth((t-cut)/(1.56-cut));
    eye.set(target.x+1.30-.26*v,target.y+.64-v*.48,target.z+.96+v*.37);
    hero.lerp(target,.89+.11*v)
   }else{
    const v=smooth((t-1.56)/1.04);
    eye.set(target.x+.78+v*1.02,target.y+.57+v*2.0,target.z+1.66+v*4.25);
    hero.lerp(target,.93-.26*v)
   }
  }else if(id==='superCounter'||id==='moonLob'){
   const moon=id==='moonLob';
   if(shot==='orbit'){
    const v=smooth(t/cut),d=Math.max(3.25,1.42/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
    const a=(moon?1.04:1.42)-v*(moon?.52:.69);
    eye.set(pl.x+side*sin(a)*d,(moon?.55:1.09)+v*(moon?1.75:.32),pl.z-cos(a)*d);
    hero.lerp(target,.55+.21*v)
   }else if(shot==='focus'){
    const v=smooth((t-cut)/(1.56-cut));
    eye.set(target.x+side*(moon?.84-.36*v:1.24-.48*v),target.y+(moon?.19+v*.34:.34-v*.16),target.z-1.93+v*.52);
    hero.lerp(target,.85+.15*v)
   }else{
    const v=smooth((t-1.56)/1.04);
    eye.set(target.x+side*((moon?.79:1.12)+2.36*v),target.y+(moon?.64+3.04*v:.30+2.24*v),target.z+1.69+3.66*v);
    hero.lerp(target,.9-.56*v)
   }
  }else if(volley){
   const opposite=id==='waterVolley'?-1:1;
   if(shot==='orbit'){
    const v=smooth(t/cut);
    eye.set(pl.x+side*(1.9-.80*v),1.36+.18*v,pl.z-opposite*(1.34+.40*v+Math.max(0,frame-2)*.34));
    hero.lerp(target,.73+.13*v)
   }else if(shot==='focus'){
    const v=smooth((t-cut)/(1.56-cut));
    eye.set(target.x+side*(1.25-v*.75),target.y+.19-v*.14,target.z-opposite*(1.74-v*.30));
    hero.lerp(target,.86+.14*v)
   }else{
    const v=smooth((t-1.56)/1.04);
    eye.set(target.x+side*(.65+v*2.80),target.y+.23+v*1.45,target.z+1.16+v*4.80);
    hero.lerp(target,.95-.37*v)
   }
  }else if(smash){
   const variant=id==='earthSmash'?-.16:id==='fireSmash'?.17:0;
   if(shot==='orbit'){
    const v=smooth(t/cut);
    eye.set(pl.x+side*(.98+2.17*(1-v)),.33+variant+v*.32,pl.z-1.67-Math.max(0,frame-1.8)*.61);
    hero.lerp(target,.69+.12*v)
   }else if(shot==='focus'){
    const v=smooth((t-cut)/(1.56-cut));
    eye.set(target.x+side*(.63+variant),target.y-1.12-v*.20,target.z-1.37-v*.39);
    hero.lerp(target,.95+.05*v)
   }else{
    const v=smooth((t-1.56)/1.04);
    eye.set(pl.x+side*(.91+v*2.39),target.y+.19+v*4.34+variant,target.z+1.88+v*3.61);
    hero.lerp(target,.94-.41*v)
   }
  }else if(shot==='orbit'){
   const a=(nova?.74:water?1.49:earth?.94:1.18)-t*(water?1.22:.97),d=Math.max(3.75,1.54/(Math.tan(camera.fov*Math.PI/360)*camera.aspect))*(1-t*.19);
   eye.set(pl.x+side*sin(a)*d,(water?.78:earth?.35:.46)+t*(water?1.2:.92),pl.z-cos(a)*d);
   hero.lerp(target,.42+.09*t)
  }else if(shot==='focus'){
   const v=smooth((t-cut)/(1.56-cut));
   eye.set(target.x+side*(.93-v*.56),target.y+(nova?.51:water?.68:earth?-.20:.32),target.z-1.77+v*.67);
   hero.lerp(target,.81+v*.19)
  }else{
   const v=smooth((t-1.56)/1.04);
   eye.set(pl.x+side*(1.22+2.24*v),(water?1.88:earth?1.18:1.42)+v*2.1+hit*.064,pl.z+1.93+v*3.6);
   hero.lerp(target,.86-.49*v)
  }
  // Keep the toss and both feet inside the shot: pull back instead of
  // following just the hitting wrist into a close-up.
  if(serveFilm(id)&&t>.23&&t<1.94){
   const air=smooth((t-.23)/.32)*(1-smooth((t-1.72)/.22));
   const ballY=view.ball?.visible?view.ball.position.y:target.y;
   hero.lerp(new T.Vector3(pl.x*.82+target.x*.18,Math.max(2.4,ballY)*.52+.28,(pl.z-(away?-1:1)*(rig?.userData?.pose?.drive??0))*.67+target.z*.33),air);
   const d=eye.distanceTo(hero),need=(3.0+air*1.22)/Math.tan(camera.fov*Math.PI/360)*.70;
   if(d>.01&&d<need)eye.sub(hero).multiplyScalar(1+air*(need/d-1)).add(hero);
  }
  if(id==='racketNeonBreak'){
   const push=smooth((t-.87)/.73),run=smooth((t-1.56)/.77);
   const a=-.32+.09*smooth(t/.87)+.36*push-1.96*run;
   const dist=Math.max(6.2,2.94/Math.tan(camera.fov*Math.PI/360)/Math.max(.33,camera.aspect))*(1-.19*push+.18*run);
   hero.set(pl.x+.24*push,2.05+.17*push,pl.z-.60*push-2.16*run);
   eye.set(hero.x+Math.sin(a)*dist,1.19+1.84*push+1.22*run,hero.z-Math.cos(a)*dist);
  }
  if(hasGroundServeSigil(id)){
   const q=smooth(t/1.56),out=smooth((t-1.56)/1.04),back=Math.max(.0,.92-camera.aspect)*5.4;
   const flair={racketCrown:0,racketNova:.31,racketFrost:-.27,racketClaySun:.58}[id];
   hero.set(pl.x+.10,1.16+q*(id==='racketClaySun'?.59:.43)-.18*out,pl.z);
   eye.set(pl.x+1.49-.90*q+.67*out+flair,2.52+.37*q+.54*out+flair*.34,pl.z+4.82+back+q*.45+.78*out);
  }
  if(away){eye.x=2*hero.x-eye.x;eye.z=2*hero.z-eye.z}
  origin.copy(camera.position);quat.copy(camera.quaternion);
  camera.position.copy(eye);camera.lookAt(hero);
  const blend=smooth((t-2.17)/.43);
  camera.position.lerp(origin,blend);
  if(blend===1)camera.quaternion.copy(quat);
  else if((away||volley||smash||serveFilm(id))&&blend>0){
   // Blend the two focus points, not the two orientations: a quaternion lerp
   // alone swings the close net shot out of frame while the camera retreats.
   baseAim.set(0,0,-1).applyQuaternion(quat).multiplyScalar(origin.distanceTo(target)).add(origin);
   camera.lookAt(hero.lerp(baseAim,blend))
  }else camera.quaternion.slerp(quat,blend);
  camera.updateMatrixWorld(true);
  lamp.position.copy(target);lamp.position.y+=.2;lamp.intensity=(1.75+hit*3.4)*pulse;
  return view.getScreenPoint(target.x,target.y,target.z)
 }
 function directCounter(st,k,t){
  const away=k.side===1,sign=away?-1:1,pl=(away?st.opponent:st.player)||{x:0,z:sign*10};
  const stroke=k.stroke??pl.swing?.kind,c=k.contact,viewK=view.counter;
  const rig=(away?view.opponentRig:view.playerRig),grip=(rig?.root??rig)?.getObjectByName?.('racket-grip');
  const f=(stroke==='back'||stroke==='volleyBack'||viewK?.playerRig?.userData?.pose?.volleyBack)?-1:1;
  const volley=stroke?.startsWith('volley'),smash=stroke==='smash';
  const impact=smooth((t-.66)/.90),release=smooth((t-COUNTER_HIT)/.61),blend=t>=2.6?1:smooth((t-2.13)/.47);
  if(c&&[c.x,c.y,c.z].every(Number.isFinite))target.set(c.x,c.y,c.z);
  else if(grip)grip.localToWorld(target.set(0,.55,0));
  else target.set(pl.x+sign*.49,1.27,pl.z-sign*.36);
  if(viewK?.racket?.localToWorld)viewK.racket.localToWorld(target.set(0,.39,0));
  hero.set(pl.x,1.16,pl.z).lerp(target,.71+.28*impact-.30*release);
  const narrow=Math.max(0,.76-(camera.aspect||1));
  const swingArc=1.37+.98*(1-impact)+1.89*release;
  eye.set(target.x+f*sign*swingArc,
   target.y+(smash?-.60:volley?.28:.45)+.46*(1-impact)+1.19*release,
   target.z+sign*(1.91+narrow*2.2+.42*(1-impact)+2.13*release));
  origin.copy(camera.position);quat.copy(camera.quaternion);camera.position.copy(eye).lerp(origin,blend);
  if(blend>=1){camera.position.copy(origin);camera.quaternion.copy(quat)}
  else{
   baseAim.set(0,0,-1).applyQuaternion(quat).multiplyScalar(origin.distanceTo(target)).add(origin);
   camera.lookAt(hero.lerp(baseAim,blend))
  }
  camera.updateMatrixWorld(true);
  const pulse=smooth(t/.18)*(1-blend),flash=Math.max(0,1-Math.abs(t-COUNTER_HIT)/.19);
  lamp.position.copy(target);lamp.color.set(palettes[k.skill]?.[0]??'#73dfff');
  lamp.intensity=pulse*(1.8+6.0*flash);return pulse
 }
 function directDamage(st,d,t){
  const side=d.side===1?1:0,front=side?-1:1,drop=d.kind==='drop';
  const pl=(side?st.opponent:st.player)||{x:0,z:side?-10:10},c=d.contact;
  const item=view.damage?.racket;
  const rig=(side?view.opponentRig:view.playerRig),actualRig=(view.damage?.playerRig??rig)?.root??(view.damage?.playerRig??rig);
  if(c&&[c.x,c.y,c.z].every(Number.isFinite))target.set(c.x,c.y,c.z);
  else target.set(pl.x+.52*front,1.3,pl.z-.30*front);
  if(item?.localToWorld)item.localToWorld(target.set(0,.39,0));
  else{
   const grip=actualRig?.getObjectByName?.('racket-grip');
   if(grip)grip.localToWorld(target.set(0,.55,0))
  }
  const zoom=smooth(t/.43),retreat=smooth((t-1.54)/.50),blend=t>=2.6?1:smooth((t-2.13)/.47);
  const aspect=Math.max(.25,camera.aspect||1),far=Math.max(0,.80-aspect)*1.9;
  origin.copy(camera.position);quat.copy(camera.quaternion);
  hero.set(pl.x,1.06,pl.z).lerp(target,drop?.89:.88+.12*zoom);
  if(drop){
   const track=smooth((t-DAMAGE_BREAK)/.99),cut=smooth((t-1.36)/.50);
   eye.set(target.x+front*(1.93-.16*zoom-1.2*track+.48*cut),Math.max(.21,target.y+.61-.91*track+1.35*cut),target.z+front*(2.78+far-.30*zoom-1.39*track+1.54*cut));
   hero.lerp(target,.48+.43*track)
   if(d.fatigue||d.seismic){
    // Impact kick, then pull back from the fallen racket to its owner.
    const jolt=Math.max(0,1-Math.abs(t-DAMAGE_BREAK)/.15);
    eye.y+=.036*jolt*Math.sin(95*t);
    hero.lerp(baseAim.set(pl.x,1.03,pl.z),.69*cut);
    eye.lerp(baseAim.set(pl.x+front*2.36,1.01,pl.z+front*(3.25+far)),.6*cut);
   }
  }else{
   const shake=Math.max(0,1-Math.abs(t-DAMAGE_BREAK)/.12)*.025;
   eye.set(target.x+front*(1.64-1.04*zoom+.92*retreat),target.y+1.18-.65*zoom+1.24*retreat+shake*Math.sin(t*111),target.z-front*(2.78+far-1.28*zoom+.90*retreat))
  }
  camera.position.copy(eye).lerp(origin,blend);
  if(blend>=1){camera.position.copy(origin);camera.quaternion.copy(quat)}
  else{
   baseAim.set(0,0,-1).applyQuaternion(quat).multiplyScalar(origin.distanceTo(target)).add(origin);
   camera.lookAt(hero.lerp(baseAim,blend))
  }
  camera.updateMatrixWorld(true);
  const pulse=smooth(t/.15)*(1-blend),flash=Math.max(0,1-Math.abs(t-DAMAGE_BREAK)/.13);
  lamp.position.copy(target);lamp.color.set(d.fireBreak?'#ff6339':d.seismic?'#ffa867':d.fatigue?'#ff7144':drop?'#ffc893':'#b8e9ff');
  lamp.intensity=pulse*(1.5+5.4*flash);return pulse
 }
 function tacticalOverlay(st,buff,flash){
  const id=flash?.key||buff?.key,look=tacticalLooks[id];
  if(!look)return;
  const foe=id==='starEclipse'||id==='staminaHex',drain=id==='staminaHex';
  const athlete=foe?st.opponent:(flash?.side??buff?.side??0)?st.opponent:st.player;
  if(!athlete||!Number.isFinite(athlete.x+athlete.z))return;
  const f=flash?clamp((flash.age||0)/(flash.duration||.66)):1,flare=flash?(1-f):0;
  const elapsed=Math.max(0,(buff?.duration||0)-(buff?.remaining||0)),power=id==='powerSurge';
  const age=elapsed+(flash?.age||0),r=.47+.044*sin(age*7),p0=view.getScreenPoint(athlete.x,.05,athlete.z),p1=view.getScreenPoint(athlete.x,1.11,athlete.z);
  if(!p0||!p1||![p0.x,p0.y,p1.x,p1.y].every(Number.isFinite)||p0.visible===false)return;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  const fade=buff?clamp(buff.remaining/.34):flare;
  const segments=drain?STAMINA_DRAW_BUDGET.groundSegments:32;
  for(let k=0;k<(!drain&&flare>.025?2:1);k++){
   const points=[],rad=r+k*(.15+f*.85);
   for(let i=0;i<=segments;i++){
    const q=i*TAU/segments,p=view.getScreenPoint(athlete.x+sin(q)*rad,.067,athlete.z+cos(q)*rad);
    if(p&&Number.isFinite(p.x+p.y))points.push([p.x,p.y]);
   }
   if(points.length>2){line(c,points,look[0],k?4:2.7,k?.51*flare:.36*fade);line(c,points,look[1],1.1,k?.84*flare:.72*fade)}
  }
  const h=Math.abs(p0.y-p1.y),scale=Math.max(7,Math.min(34,h*.44+5));
  if(flare>.02)halo(c,p1.x,p1.y,scale*(1.2+f*1.32),look[0],flare*.62);
  for(let i=0;i<(drain?(flare>.03?5:3):flare>.03?10:5);i++){
   const q=i*2.399963+age*(power?2.7:6.6),life=((i*.33+age*(power?.92:1.44))%1+1)%1;
   const x=p1.x+cos(q)*scale*(.52+life*.63),y=p0.y-life*h*(1.1+flare*.9),
    n=(power?6:8)*(1-life)*(1+flare*1.4),a=(.16+.68*sin(life*Math.PI))*fade;
   line(c,[[x-(power?1:n*.9),y+n],[x,y]],i%2?look[0]:look[1],power?1.8:1.5,a);
   if(power&&i%2===0)line(c,[[x-1.5,y],[x+1.5,y]],look[1],1,a)
  }
  c.restore();
 }
 function serveGround(st,id,side,t,opacity){
  const cfg=GROUND_SERVE_SIGILS[id],a=crownGroundCenter(st,side);if(!cfg||!a||opacity<.02)return;
  const project=(x,z)=>view.getScreenPoint(a.x+x,a.y,a.z+z);
  function plane(points,color,width,alpha){
   const p=points.map(([x,z])=>project(x,z));
   // Side clipping is handled by the canvas; skip only invalid depth segments.
   let run=[];for(const q of [...p,null]){
    if(q&&q.inDepth!==false&&Number.isFinite(q.x+q.y))run.push([q.x,q.y]);
    else {if(run.length>1)line(c,run,color,width,opacity*alpha);run=[];}
   }
  }
  c.save();c.globalCompositeOperation='lighter';
  const twist=t*.44,{edge,lit,shape,marks,rings}=cfg;
  for(const radius of rings){
   const pts=Array.from({length:45},(_,i)=>[cos(i*TAU/44)*radius,sin(i*TAU/44)*radius]);
   plane(pts,edge,2,.41);plane(pts,lit,.9,.86);
  }
  for(let i=0;i<marks;i++){
   const q=i*TAU/marks+twist;
   plane([[cos(q-.044)*1.08,sin(q-.044)*1.08],[cos(q)*1.24,sin(q)*1.24],[cos(q+.044)*1.08,sin(q+.044)*1.08]],i%3?lit:edge,.86,.91);
  }
  if(shape==='lunar'){
   const arc=[];
   for(let i=0;i<=22;i++){const q=-1.77+i/22*3.54+twist;arc.push([cos(q)*.75-.18,sin(q)*.75]);}
   for(let i=22;i>=0;i--){const q=-1.77+i/22*3.54+twist;arc.push([cos(q)*.47-.07,sin(q)*.75]);}
   plane(arc,lit,1,.89);
  }else{
   const n=shape==='solar'?28:shape==='astral'?20:10;
   const sigil=Array.from({length:n+1},(_,i)=>{const q=i*TAU/n+twist,k=i%2?(shape==='solar'?.57:shape==='astral'?.34:.37):.79;return [cos(q)*k,sin(q)*k]});
   plane(sigil,lit,1,.86);
  }
  c.restore();
 }
 function championOverlay(st,mark){
  const r=CHAMPION_RACKETS[mark.key],hero=st.player;
  if(!r||!hero||!Number.isFinite(hero.x+hero.z))return;
  const [edge,hi]=r.colors,t=clamp(mark.age/mark.duration),fire=1-t,style=r.passive.pattern;
  const p=view.getScreenPoint(hero.x,.87,hero.z);
  if(!p||p.visible===false||!Number.isFinite(p.x+p.y))return;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  halo(c,p.x,p.y,23+25*t,edge,.59*fire);
  for(let i=0;i<15;i++){
   const a=i*2.399963+t*(style==='dust'?1.1:style==='pulse'?6.3:2.35);
   const rad=.40+t*(.32+(i%4)*.21);
   const px=(style==='leaf'?Math.sign(cos(a))*Math.abs(cos(a))**1.7:cos(a))*rad;
   const py=style==='dust'?Math.sin(Math.PI*t)*(.22+i%5*.11):style==='leaf'?.66+t*.32+t*sin(a)*.22:.24+t*(.68+i%3*.91);
   const pp=view.getScreenPoint(hero.x+px,py,hero.z+sin(a)*rad);
   if(pp&&Number.isFinite(pp.x+pp.y))championMote(c,style,pp.x,pp.y,3.1+i%5*.72,a,edge,hi,.91*fire);
  }
  const radius=.58+t*1.31,parts=[];
  for(let i=0;i<=36;i++){
   const a=i*TAU/36,rr=radius*(style==='pulse'?1+.16*sin(7*a+t*4):1);
   const q=view.getScreenPoint(hero.x+cos(a)*rr,.08,hero.z+sin(a)*rr);
   if(q&&Number.isFinite(q.x+q.y))parts.push([q.x,q.y]);
  }
  if(parts.length>2){line(c,parts,edge,4.1,fire*.34);line(c,parts,hi,1.05,fire*.82)}
  c.restore();
 }
 function featureOverlay(st,m,live){
  const key=m?.skill??live?.skill,hero=st.player;
  const tactical=m?.feature==='tactical',rescue=key==='rescue',drain=tactical&&key==='staminaHex';
  const time=m?.age??live.age,duration=m?.duration??live.duration,t=clamp(time/duration);
  const edge=tactical?(tacticalLooks[key]?.[0]||'#49e8ed'):rescue?'#5ce3ff':'#80f3cf';
  const hi=tactical?(tacticalLooks[key]?.[1]||'#d3ffff'):rescue?'#e9fcff':'#fff3cf';
  const hit=m?.impactTime??0,flare=tactical?.30+.38*sin(Math.PI*t):Math.exp(-Math.abs(time-hit)*(m?9:4.5));
  const envelope=m?smooth(t/.14)*(1-smooth((t-.86)/.14)):(1-t);
  const b=view.ball?.position??st.ball;
  const target=(tactical?{x:hero.x,y:1,z:hero.z}:(time>=hit&&(m?.contact??live?.contact))||b);
  const ringAt=tactical||key==='taichi'?{x:hero.x,y:.045,z:hero.z}:{...target,y:.045};
  const at=view.getScreenPoint(target.x,target.y,target.z),f=flare*envelope;
  lamp.position.set(target.x,target.y+.20,target.z);lamp.color.set(edge);lamp.intensity=1.75*f;
  if(tactical)tacticalOverlay(st,st.tacticalBuff,{key,age:time,duration,side:0});
  if(tactical&&['starBloom','starEclipse','staminaHex'].includes(key)){
   c.save();c.globalCompositeOperation='lighter';
   const spokes=drain?STAMINA_DRAW_BUDGET.casterSpokes:9,segments=drain?STAMINA_DRAW_BUDGET.casterSegments:32;
   for(let spoke=0;spoke<spokes;spoke++){
    const points=[],span=key==='starBloom'?1.34:key==='starEclipse'?2.39:1.63;
    for(let j=0;j<=segments;j++){
     const u=j/segments,a=spoke*TAU/spokes+span*u+time*(key==='starEclipse'?-2.15:1.9);
     const rad=key==='starBloom'?.20+.72*u:key==='starEclipse'?1.22-.96*u:.63+.22*cos(2*TAU*u);
     const y=key==='starBloom'?.10+2.10*u:key==='starEclipse'?2.24-1.50*u:2.14-2.06*u;
     const q=view.getScreenPoint(hero.x+cos(a)*rad,y,hero.z+sin(a)*rad);
     if(q?.inDepth!==false&&Number.isFinite(q?.x+q?.y))points.push([q.x,q.y]);
    }
    if(points.length>1){line(c,points,edge,4,envelope*.36);line(c,points,hi,1.1,envelope*.75);}
   }
   c.restore();
  }
  if(!drain)liveRacketGrains(st,key,m?.side??live?.side??0,time,[edge,hi],m?duration:.44);
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  // World-space rings retain their perspective when the camera changes.
  for(let ring=0;ring<(drain?0:2);ring++){
   const radius=(key==='taichi'?1.10:.32)+.70*t+ring*.23;
   for(let arm=0;arm<2;arm++){
    const path=[];
    for(let j=0;j<=24;j++){
     const a=arm*Math.PI+j/24*Math.PI*.89+time*(rescue?3:4.2)-ring*.55;
     const p=view.getScreenPoint(ringAt.x+radius*cos(a),ringAt.y+ring*.08,ringAt.z+radius*sin(a));
     if(p?.visible&&Number.isFinite(p.x+p.y))path.push([p.x,p.y]);
    }
    if(path.length>2){line(c,path,edge,4.4,envelope*.29);line(c,path,hi,1.2,envelope*.76)}
   }
  }
  if(at?.visible&&Number.isFinite(at.x+at.y)){
   const n=drain?10:tactical?26:34,base=tactical?41:23+52*flare,progress=m?t:Math.pow(t,.74);
   for(let i=0;i<n;i++){
    const angle=i*2.39996+progress*(key==='taichi'?4:.8),r=base*(.43+(i%6)*.115)*(.6+progress*.8);
    const dx=cos(angle)*r,dy=sin(angle)*r*.68;
    const tail=(tactical?9:16)*(.45+.55*flare);
    line(c,[[at.x+dx-cos(angle)*tail,at.y+dy-sin(angle)*tail],[at.x+dx,at.y+dy]],i%4===0?hi:edge,i%4===0?1.6:1,envelope*(.30+.38*flare));
   }
   if(f>.05){
    const r=9+36*f,g=c.createRadialGradient(at.x,at.y,1,at.x,at.y,r);
    g.addColorStop(0,hi);g.addColorStop(.32,edge);g.addColorStop(1,'transparent');
    c.globalAlpha=f*.38;c.fillStyle=g;c.fillRect(at.x-r,at.y-r,2*r,2*r);
   }
  }
  c.restore();lit=true;
 }
 function update(st,dt){
  if(dead)return;
  pendingWet=null;
  if(wetMesh?.mesh.visible)wetMesh.update([],null);
  // Aim owns the camera and presentation, even if an old cinematic frame
  // arrives while switching modes. Never reinterpret an aim preview as a hit.
  const aiming=st.phase==='aim';
  const d=!aiming&&st.phase==='damage'&&['strings','drop'].includes(st.damage?.kind)?st.damage:null;
  if(!d&&damageAge>=0){
   damageTrace.length=0;damageAge=-1;damageKey=null;groundAge=-1;sound.mute();
  }
  const k=!aiming&&st.phase==='counter'?st.counter:null;
  if(!k&&counterAge>=0){counterTrace.length=0;counterAge=-1;counterKey=null;sound.mute()}
  const m=aiming||d||k?null:st.cinematic,e=aiming||d||k?null:st.effect;
  const id=m?.skill||e?.skill;
  const hasStatus=st.athleteStatus?.some(v=>v?.remaining>0&&['freeze','paralyze'].includes(v.kind));
  const toss=!m&&st.phase==='serve'&&hasGroundServeSigil(st.serveMotion?.skill)?st.serveMotion:null;
  const feature=m?.feature?m:null,liveEmergency=!aiming&&!d&&!k&&!m?st.emergencyFX:null;
  const tacticalLive=!aiming&&!d&&!k&&!m&&['serve','rally','point'].includes(st.phase);
  const buff=tacticalLive&&st.tacticalBuff?.remaining>0&&Object.hasOwn(tacticalLooks,st.tacticalBuff.key)?st.tacticalBuff:null;
  const champion=tacticalLive&&st.championFlash?.age<st.championFlash?.duration?st.championFlash:null;
  const flash=tacticalLive&&st.tacticalFlash&&st.tacticalFlash.age<st.tacticalFlash.duration&&Object.hasOwn(tacticalLooks,st.tacticalFlash.key)?st.tacticalFlash:null;
  const filmTactic=feature?.feature==='tactical'?feature:null;
  const cue=filmTactic?{key:filmTactic.skill,age:filmTactic.age}:flash;
  if(cue){
   if(lastTacticalKey!==cue.key||cue.age<lastTacticalAge)sound.tactical(cue.key);
   lastTacticalKey=cue.key;lastTacticalAge=cue.age;
  }else if(!st.tacticalFlash){lastTacticalKey=null;lastTacticalAge=-1}
  if(!d&&!k&&!feature&&!liveEmergency&&!toss&&!Object.hasOwn(palettes,id)&&!buff&&!flash&&!champion&&!hasStatus){
   if(lit){c.clearRect(0,0,layer.width,layer.height);lamp.intensity=0;volume?.update(null,0,0);depth?.update(null,0,0);lit=false;pts.length=0}
   if(aiming||lastFilm>=0&&!sounded)sound.mute();
   lastFilm=lastFX=-1;sounded=false;lastId=null;return
  }
  const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height;
  if(!w||!h)return;
  const dpr=globalThis.devicePixelRatio||1;
  const desired=Number.isFinite(view.fxPixelRatio)?view.fxPixelRatio:Math.min(dpr,1.75);
  const r=Math.max(.50,Math.min(desired,4,Math.sqrt(8294400/(w*h)),4096/w,4096/h));
  if(layer.width!==Math.round(w*r)||layer.height!==Math.round(h*r)){
   layer.width=Math.round(w*r);layer.height=Math.round(h*r);pts.length=0
  }
  c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);
  try{
  if(toss)serveGround(st,toss.skill,toss.side,toss.age,.88*smooth(toss.age/.18));
  if(d){
   const t=2.6*clamp(d.age/(d.duration||2.6)),key=d.side+':'+d.kind;
   if(damageKey!==key||damageAge<0||t<damageAge){
    sound.mute();sound.damage(d.kind,'start');damageAge=-1;damageKey=key;damageTrace.length=0;groundAge=-1;
    lastId=null;lastFilm=lastFX=-1;sounded=false;pts.length=0;volume?.update(null,0,0);depth?.update(null,0,0)
   }
   if(t>=DAMAGE_BREAK&&damageAge<DAMAGE_BREAK)sound.damage(d.kind,'break');
   if(d.kind==='drop'&&groundAge<0&&(view.damage?.grounded??(t>=DAMAGE_FLOOR))){
    groundAge=t;sound.damage(d.kind,'floor')
   }
   const pulse=directDamage(st,d,t),p=view.getScreenPoint(target.x,target.y,target.z);
   if(d.kind==='drop'&&t>=DAMAGE_BREAK&&groundAge<0&&t>damageAge&&Number.isFinite(p?.x+p?.y)){
    damageTrace.push({x:target.x,y:target.y,z:target.z});
    if(damageTrace.length>18)damageTrace.shift();
   }
   const tail=(groundAge<0||t<=groundAge+.12)?damageTrace.map(a=>view.getScreenPoint(a.x,a.y,a.z)).filter(q=>Number.isFinite(q?.x+q?.y)):[];
   damageAge=t;lit=true;damageOverlay(c,w,h,d.kind,t,p,tail,pulse,groundAge);return
  }
  if(k){
   const t=2.6*clamp(k.age/(k.duration||2.6)),key=k.side+':'+k.skill;
   if(counterKey!==key||counterAge<0||t<counterAge){
    sound.mute();sound.counter(k.skill,false);counterAge=-1;counterKey=key;counterTrace.length=0;
    lastId=null;lastFilm=lastFX=-1;sounded=false;pts.length=0;volume?.update(null,0,0);depth?.update(null,0,0)
   }
   if(t>=COUNTER_HIT&&counterAge<COUNTER_HIT){
    sound.counter(k.skill,true);counterTrace.length=0
   }
   const pulse=directCounter(st,k,t),p=view.getScreenPoint(target.x,target.y,target.z),ball=view.ball;
   strikePunch(k.contact,'superCounter',t-COUNTER_HIT,k,true);
   if(ball?.visible&&t>counterAge){
    const q=ball.position,tr=counterTrace.at(-1);
    if(!tr||Math.hypot(tr.x-q.x,tr.y-q.y,tr.z-q.z)>.032){
     counterTrace.push({x:q.x,y:q.y,z:q.z});
     if(counterTrace.length>17)counterTrace.shift()
    }
   }
   const tail=counterTrace.map(a=>view.getScreenPoint(a.x,a.y,a.z)).filter(q=>Number.isFinite(q?.x+q?.y));
   counterAge=t;lit=true;counterOverlay(c,w,h,k.skill,t,p,tail,pulse);
   if(p&&p.visible!==false&&Number.isFinite(p.x+p.y)&&t<2.2){
    c.save();c.translate(p.x,p.y);
    drawRacketGrains(c,'superCounter',t,21+8*t,.70*pulse,.12,false,palettes.superCounter,true);
    c.restore();
   }
   return
  }
  if(feature||liveEmergency){
   if(lastId!==null){volume?.update(null,0,0);depth?.update(null,0,0);pts.length=0;}
   lastFilm=lastFX=-1;lastId=null;sounded=false;featureOverlay(st,feature,liveEmergency);
   if(feature?.feature==='emergency')strikePunch(feature.contact,feature.skill,feature.age-(feature.impactTime??FIRE_CONTACT_TIME),feature,true);
   else if(liveEmergency)strikePunch(liveEmergency.contact,liveEmergency.skill,liveEmergency.age,liveEmergency);
   return;
  }
  if(!Object.hasOwn(palettes,id)){
   if(lastId!==null){volume?.update(null,0,0);depth?.update(null,0,0);pts.length=0;}
   lastFilm=lastFX=-1;lastId=null;sounded=false;lamp.intensity=0;lit=true;tacticalOverlay(st,buff,flash);if(champion)championOverlay(st,champion);return
  }
  if(lastId!==null&&lastId!==id){pts.length=0;lastFilm=lastFX=-1;sounded=false}
  lastId=id;lamp.color.set(palettes[id][0]);lit=true;
  if(m){
   const t=m.age*2.6/(m.duration||2.6);
   if(lastFilm<0||t<lastFilm){sound.cue(id,false);sounded=false}
   if(!sounded&&t>=1.56){sound.cue(id,true);sounded=true}
   let p=direct(st,t);
   const strikeAt=view.cinematicContact??m.contact;
   const beat=t-FIRE_CONTACT_TIME,physical=!!(view.signature3D&&signatureElement(id));
   const physicalBeat=physical&&beat>-.30&&beat<.65;
   if(strikeAt&&!physicalBeat&&strikeBeat(beat)){
    strikePunch(strikeAt,id,beat,m,true);p=view.getScreenPoint(strikeAt.x,strikeAt.y,strikeAt.z);
   }
   volume?.update(physicalBeat||contactMedium(id)?null:id,t,1+.07*Math.max(0,(m.rank||1)-1));
   depth?.update(physicalBeat||racketBurstSkill(id)?null:id,t,phase(t,id).pulse,smooth((t-1.56)/.66),lamp.position,palettes[id],true);
   film(c,w,h,id,t,p||{x:w*.5,y:h*.5},view.ball?.visible===true,physicalBeat);
   if(!physical&&hasFireContact(id))fireContactBurst(c,(...xyz)=>view.getScreenPoint(...xyz),view.cinematicContact??m.contact,id,t-FIRE_CONTACT_TIME,true);
   if(!physical&&contactMedium(id))waterImpact(view.cinematicContact??m.contact,id,t-FIRE_CONTACT_TIME,true,m.side,m.direction);
   if(hasGroundServeSigil(id))serveGround(st,id,m.side,t,phase(t,id).pulse);
   if(m.countered&&!m.copiedSkill&&!racketBurstSkill(id)&&Math.abs(t-COUNTER_HIT)<.59)
    counterOverlay(c,w,h,m.countered,t,p,[],phase(t,id).pulse*.75,true);
   lastFilm=t;pts.length=0;lastFX=-1
  }else{
   if(lastFX<0||e.age<lastFX){if(!sounded){if(lastFilm>=0)sound.mute();sound.cue(id,true)}pts.length=0}
   if(lastFX<0||e.age<lastFX)fireLiveAfterFilm=lastFilm>=FIRE_CONTACT_TIME;
   lastFX=e.age;lastFilm=-1;sounded=false;
   const b=st.ball;
   lamp.position.set(b.x,b.y+.12,b.z);lamp.intensity=1.45;
   volume?.update(b.visible===false||contactMedium(id)?null:id,e.age,1+.07*Math.max(0,(e.rank||1)-1),true);
   depth?.update(b.visible===false||racketBurstSkill(id)?null:id,e.age,.55,0,lamp.position,palettes[id],false);
   if(!view.signature3D&&hasFireContact(id)&&!fireLiveAfterFilm)fireContactBurst(c,(...xyz)=>view.getScreenPoint(...xyz),e,id,e.age,false);
   if(!view.signature3D&&contactMedium(id)&&!fireLiveAfterFilm)waterImpact(e,id,e.age,false,e.side,e.direction);
   if(!fireLiveAfterFilm&&(!view.signature3D||!signatureElement(id)))strikePunch(e,id,e.age,e);
   if(hasGroundServeSigil(id)&&e.age<.63)serveGround(st,id,e.side,e.age,(1-e.age/.63)*.83);
   const p=view.getScreenPoint(b.x,b.y,b.z);
   if(!p||!Number.isFinite(p.x+p.y)||b.visible===false)return;
   for(let q of pts)q.age+=dt;
   while(pts.length&&(pts[0].age>traceLife(id)||pts.length>=((id==='wind'||id==='moonLob')?90:36)))pts.shift();
   if(isWindSmoke(id)||['moonLob','superCounter'].includes(id)){
    const q=pts.at(-1);
    if(!q||Math.hypot(q.x-p.x,q.y-p.y)>.55||q.age>.026)
     pts.push({x:p.x,y:p.y,age:0,world:[b.x,b.y,b.z]});
    for(const sample of pts){
     const screen=view.getScreenPoint(...sample.world);
     if(screen&&Number.isFinite(screen.x+screen.y)){sample.x=screen.x;sample.y=screen.y}
    }
   }else pts.push({x:p.x,y:p.y,age:0});
   trail(c,pts,id,e.age,p);
   liveRacketGrains(st,id,e.side,e.age,palettes[id]);
   if(buff||flash)tacticalOverlay(st,buff,flash)
   if(champion)championOverlay(st,champion)
  }
  }finally{if(hasStatus)racketStatus(st,dt)} // Project after the active cinematic camera has been placed.
 }
 return {update,afterScene,unlock:sound.unlock,setSound:sound.setSound,dispose(){
  if(dead)return;dead=true;sound.dispose();volume?.dispose();depth?.dispose();wetMesh?.dispose();if(!existing)layer.remove();else c.clearRect(0,0,layer.width,layer.height);lamp.removeFromParent();lamp.dispose?.();pts.length=0
 }}
}
