import {rallyImpactGain} from './rally-heat.mjs?v=27';
import {createArenaAudio} from './arena-audio.mjs?v=35';
// A single lossless, gap-padded local sound bank. Its 14 regions are in seconds,
// independent of the browser's resampling frequency. See assets/arena-audio/CREDITS.txt.
// The original procedural voices remain an instant fallback during decoding.
const bankRegions={"pop0": [0.0, 0.435488], "pop1": [0.500476, 0.432109], "pop2": [0.997574, 0.43932], "swing0": [1.501882, 0.197007], "swing1": [1.763878, 0.197007], "swing2": [2.025873, 0.197007], "bounce0": [2.287868, 0.413492], "bounce1": [2.766349, 0.411995], "bounce2": [3.243333, 0.412517], "fly": [3.720839, 0.277483], "net": [4.063311, 0.655624], "burst0": [4.783923, 0.811973], "burst1": [5.660884, 0.811973], "burst2": [6.537846, 0.811973]};
const contactMix={ // pitch, level, contact length
 serve:[1.04,1.02,.30],fore:[1,.98,.28],back:[.945,.97,.26],
 slice:[1.11,.85,.19],volley:[1.18,.90,.15],smash:[.89,1.08,.36]
};
function burstOf(skill){
 return /ice|moon|freeze|water|frost|taichi|wind/i.test(skill)?'burst1':
        /smash|earth|break|thunder|superCounter|strike/i.test(skill)?'burst2':'burst0';
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const strokes={
 serve: [182,682,2270,.069,.111,.243,.177,.196],
 fore:  [156,566,1788,.100,.104,.206,.172,.166],
 back:  [169,744,1992,.098,.088,.199,.165,.143],
 slice: [137,861,2661,.078,.123,.166,.133,.204],
 volley:[226,979,3025,.046,.056,.153,.211,.218],
 smash: [106,507,1580,.133,.111,.321,.192,.225],
};
const aliases={forehand:'fore',backhand:'back',return:'fore',groundstroke:'fore',drive:'fore',lob:'fore',topspin:'fore',overhead:'smash',overheadSmash:'smash','overhead-smash':'smash',service:'serve',backhandSlice:'slice'};
export function strokeFoley(event){
 const hand=event.stroke??event.hand??event.racketMotion??event.swing?.kind;
 const kind=event.kind??event.shot;
 const classOf=x=>Object.hasOwn(strokes,x)?x:aliases[x];
 // A tactical drive or topspin still has a forehand or backhand physical contact.
 const direct=kind==='serve'||kind==='smash'||kind==='volley'||kind==='slice'?kind:null;
 if(direct)return direct;
 return classOf(hand)||classOf(kind)||'fore';
}
export function skillCallout(skill,kind){
 if(skill==='taichi')return 'surge';
 if(skill==='rescue')return 'rush';
 if(kind==='counter'||skill==='superCounter')return 'break';
 if(skill==='racketClaySun')return 'strike';
 if(skill==='racketNeonBreak')return 'surge';
 if(/ice|frost/i.test(skill))return 'freeze';
 if(/smash|fire|blaze/i.test(skill)&&skill!=='fire')return 'blast';
 if(/powerSurge|nova|lightning|thunder/i.test(skill))return 'surge';
 if(/crown|earth/i.test(skill))return 'strike';
 return 'rush';
}
const calloutWords=['rush','freeze','blast','break','strike','surge'];
export function createTennisSound({arenaFactory=createArenaAudio,monitor=false}={}){
 let bank=null,bankFailed=false,sampleCount=0,hitNo=0,swingNo=0,bounceNo=0,flightSeen=false;
 const bankBytes=typeof window!=='undefined'&&typeof fetch==='function'?
  fetch(new URL('../assets/arena-audio/court-35.wav',import.meta.url))
  .then(r=>{if(!r.ok)throw Error('foley');return r.arrayBuffer()}).catch(()=>{bankFailed=true;return null}):null;
 const arena=arenaFactory();arena.preload();let recorder=null,previewTimers=[],previewActive=false,previewGeneration=0;
 let ac=null,bus=null,noise=null,enabled=true,dead=false;
 const active=new Set(),clips=new Map(),voiced=[null,null];let cheerNoise,fallbackCrowdUntil=0;let swingMemo=[null,null],airClock=0,lastBall=null;
 let musicClock=0,musicStep=0,musicCourt='',musicOn=false;
 let entryPlayer=null,entryPlayed=false,entryCheer=false;
 const themes={
  hard:{beat:.25,root:65.41,notes:[0,7,12,7,3,10,15,10,0,7,12,7,5,10,14,10],wave:'triangle'},
  clay:{beat:.32,root:73.42,notes:[0,4,7,9,7,4,2,7,0,4,7,12,9,7,4,2],wave:'sine'},
  grass:{beat:.36,root:55,notes:[0,7,12,16,7,12,19,16,5,12,17,21,12,17,24,21],wave:'sine'}
 };
 const stopMusic=()=>{for(const e of [...active])if(e.group==='music')try{e.node.stop()}catch{}};
 function silenceMusic(){arena.stopMusic();if(musicOn)stopMusic();musicOn=false;musicClock=0}
 function crowdBurst(amount=.55){
  if(!enabled)return false;
  silenceMusic();
  if(arena.crowd(amount))return true;
  if(!ac||ac.state!=='running')return false;
  const t=ac.currentTime+.004,a=clamp(amount,.15,1)*.32;
  for(const e of [...active])if(e.group==='crowd')try{e.node.stop()}catch{}
  fallbackCrowdUntil=t+1.25;
  // A wide swell plus overlapping vowel-shaped cheers and distinct claps.
  grit(t,920,.68,1.24,.17*a,-.23,1,'bandpass','crowd',.18);
  grit(t+.11,1510,.83,1.09,.125*a,.28,1,'bandpass','crowd',.15);
  for(let i=0;i<8;i++){
   const delay=.073*i,pan=(i%4-1.5)*.34,d=.39+(i%3)*.095;
   grit(t+delay,700+(i%3)*153,2.1,d,.087*a,pan,.93,'bandpass','crowd',.052);
   grit(t+delay+.05,1180+(i%4)*210,2.4,d*.87,.056*a,pan,.96,'bandpass','crowd',.038);
   grit(t+delay+.14,2350+(i%3)*340,.82,.062,.095*a,-pan,.90,'bandpass','crowd');
  }
  return true;
 }
 function stopCrowd(){
  arena.stopCrowd?.();for(const entry of [...active])if(entry.group==='crowd')try{entry.node.stop()}catch{}fallbackCrowdUntil=0;entryCheer=false;
 }
 function callout(word,side,pan,t){
  if(arena.callout(word,side,clamp(t-ac.currentTime,.025,.125)))return true;
  const clip=clips.get(word);if(!clip)return false;
  // Keep spoken cues separated and perceptually ahead of the impact.
  for(const e of active)if(e.group==='voice')try{e.node.stop()}catch{}
  const o=ac.createBufferSource(),g=ac.createGain();o.buffer=clip;
  o.playbackRate.value=side?.93:1.05;
  g.gain.value=side?.86:.98;o.connect(g);
  const stereo=ac.createStereoPanner?.();
  if(stereo){stereo.pan.value=pan*.6;g.connect(stereo);stereo.connect(bus)}else g.connect(bus);
  const entry={node:o,group:'voice'};active.add(entry);
  o.onended=()=>{active.delete(entry);o.disconnect();g.disconnect();stereo?.disconnect()};
  o.start(t);return true;
 }
 function beatTheme(court,rally){
  const th=themes[court]||themes[court==='usa'?'clay':court==='aus'?'grass':'hard'],step=musicStep++,n=th.notes[step%th.notes.length],t=ac.currentTime+.003;
  const f=th.root*4*Math.pow(2,n/12);
  const mix=rally?1.5:1.6;
  tone(t,f,f*.998,th.beat*.82,.063*mix,0,.86,th.wave,'music');
  if(step%2===0){const bass=th.root*Math.pow(2,(step%16>=8?5:0)/12);tone(t,bass,bass,.20,.075*mix,-.06,.83,'triangle','music')}
  if(court==='hard'||court==='usa'){if(step%4===0)tone(t,94,45,.12,.059*mix,0,.85,'sine','music');else grit(t,step%2?2400:4200,.8,.043,.022,.12,.7,'bandpass','music')}
  else if(court==='clay'){grit(t,step%4===0?760:1800,.9,.06,.026,step%2?-.22:.18,.6,'bandpass','music');if(step%4===2)tone(t,th.root*3,th.root*2.96,.12,.020,.1,.7,'triangle','music')}
  else if(step%4===0){tone(t,th.root*6,th.root*6,.27,.020,-.18,.7,'sine','music');tone(t,th.root*8,th.root*8,.2,.016,.2,.7,'sine','music')}
 }
 function stopAll(){
  for(const entry of active)try{entry.node.stop()}catch{}
 }
 function unlock(court=null){
  if(!enabled||dead)return;
  try{
   if(!ac){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return;
    ac=new Context();
    bus=ac.createGain();bus.gain.value=.96;let output=bus;
    if(ac.createDynamicsCompressor){
     const limiter=ac.createDynamicsCompressor();
     limiter.threshold.value=-8;limiter.knee.value=10;limiter.ratio.value=4;
     limiter.attack.value=.002;limiter.release.value=.12;bus.connect(limiter);limiter.connect(ac.destination);output=limiter
    }else bus.connect(ac.destination)
    if(monitor&&ac.createMediaStreamDestination){recorder=ac.createMediaStreamDestination();output.connect(recorder)}
    const ctx=ac;
    if(ctx.decodeAudioData&&bankBytes)bankBytes.then(raw=>raw&&ctx.decodeAudioData(raw.slice(0))).then(decoded=>{
     if(!dead&&ctx===ac&&decoded&&decoded.duration>7.35)bank=decoded;
     else if(!dead)bankFailed=true;
    }).catch(()=>{bankFailed=true});
    arena.connect(ac,bus);
    const rate=ac.sampleRate,length=Math.round(rate*.19);
    noise=ac.createBuffer(1,length,rate);
    cheerNoise=ac.createBuffer(1,Math.round(rate*1.6),rate);
    const crowd=cheerNoise.getChannelData(0);let crowdSeed=548139,slow=0;
    for(let i=0;i<crowd.length;i++){crowdSeed=(Math.imul(crowdSeed,1664525)+1013904223)>>>0;const q=crowdSeed/2147483648-1;slow=.88*slow+.12*q;crowd[i]=q*.48+slow*.52}
    if(typeof ac.decodeAudioData==='function')for(const word of calloutWords){
     const context=ac;
     fetch(new URL('../assets/callouts/'+word+'.wav'+(word==='rush'?'?v=19':''),import.meta.url))
      .then(r=>{if(!r.ok)throw new Error('callout unavailable');return r.arrayBuffer()})
      .then(data=>context.decodeAudioData(data))
      .then(clip=>{if(!dead&&ac===context)clips.set(word,clip)}).catch(()=>{});
    }
    const data=noise.getChannelData(0);let seed=136908,low=0;
    for(let i=0;i<length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const q=seed/2147483648-1;low=low*.78+q*.22;data[i]=q*.72+low*.28}
   }
   if(ac.state!=='running'){const pending=ac.resume();pending?.catch(()=>{})}
  }catch{}
  if(court)arena.preload(court);
 }
 // Source playback is bounded even on older Android devices using a 48 kHz context.
 function sample(name,t,gain,pan=0,rate=1,cut=Infinity){
  if(!bank||!bankRegions[name]||!enabled||dead||ac?.state!=='running')return false;
  const [offset,span]=bankRegions[name];
  const seconds=Math.min(span,cut),end=t+seconds/rate;
  const o=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner?.();
  o.buffer=bank;o.playbackRate.value=rate;g.gain.value=gain;
  g.gain.setValueAtTime(gain,end-.035);g.gain.linearRampToValueAtTime(0,end);
  o.connect(g);
  if(p){p.pan.value=pan;g.connect(p);p.connect(bus)}else g.connect(bus);
  const entry={node:o,group:'court'};active.add(entry);
  o.onended=()=>{active.delete(entry);o.disconnect();g.disconnect();p?.disconnect()};
  o.start(t,offset,seconds);sampleCount++;return true
 }
 function trigger(node,t,d,g,input,pan,volume,attack=.0027,group='foley'){
  const env=ac.createGain();env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(g,t+attack);env.gain.exponentialRampToValueAtTime(.0001,t+d);
  const level=ac.createGain();level.gain.value=volume;
  let stereo=null;
  if(pan!==0&&ac.createStereoPanner){stereo=ac.createStereoPanner();stereo.pan.value=pan}
  node.connect(input||env);input?.connect(env);env.connect(level);
  if(stereo){level.connect(stereo);stereo.connect(bus)}else level.connect(bus);
  const entry={node,group};active.add(entry);node.onended=()=>{
   active.delete(entry);for(const o of [node,input,env,level,stereo])o?.disconnect()
  };
  node.start(t);node.stop(t+d+.008)
 }
 function tone(t,f,end,d,g,pan,v,wave='sine',group='foley'){
  const o=ac.createOscillator();o.type=wave;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
  trigger(o,t,d,g,null,pan,v,.0027,group)
 }
 function grit(t,f,q,d,g,pan,v,type='bandpass',group='foley',attack=.0017){
  const o=ac.createBufferSource();o.buffer=group==='crowd'?cheerNoise:noise;
  const filter=ac.createBiquadFilter();filter.type=type;filter.frequency.setValueAtTime(f,t);filter.Q.value=q;
  trigger(o,t,d,g,filter,pan,v,attack,group)
 }
 function play(e){
  if(!enabled||dead)return false;
  if(['point','fault','ready','match'].includes(e.type))silenceMusic();
  if(e.type==='ready'||e.type==='fault'){flightSeen=false;stopCrowd()}
  if(e.type==='point')entryCheer=false;
  if(!ac||ac.state!=='running'){if(['cinematic','counter','tactical','emergency'].includes(e.type)||e.type==='hit'&&(e.skill||e.countered))return arena.callout(skillCallout(e.skill,e.type),e.side===1?1:0);if(e.type==='point')return arena.crowd(e.side===1?.66:.82);return false}
  const side=e.side===1?1:0,x=Number.isFinite(e.x)?e.x:0,z=Number.isFinite(e.z)?e.z:null;
  const t=ac.currentTime+.002,pan=clamp(x*.095+(side?.11:-.1),-.62,.62),far=z===null?side:z<0?1:0;
  const level=(far?.57:.95)*(e.soft?Math.max(.07,Math.min(.6,e.intensity??.35)):1);
  if(e.type==='cinematic'||e.type==='counter'||e.type==='tactical'||e.type==='emergency'){
   const skill=e.skill??e.countered;
   const spoken=callout(skillCallout(skill,e.type),side,pan,t+.09);
   // Buff, defensive and cinematic build-up; the strike itself has a separate transient.
   sample(burstOf(skill),t+(e.type==='cinematic'?.34:.20),level*(e.type==='tactical'?.30:.18),pan,.81);
   if(e.type!=='tactical')voiced[side]={skill,type:e.type,at:t,spoken};
   return spoken;
  }
  if(e.type==='hit'){
   const before=voiced[side];voiced[side]=null;
   if((e.skill||e.countered)&&!(before?.spoken&&t-before.at<4&&(before.skill===e.skill||before.type==='counter'))){
    callout(skillCallout(e.skill,e.countered&&!e.skill?'counter':'hit'),side,pan,t+.105);
   }
   const key=strokeFoley(e),[body,strings,snap,d,nd,bg,sg,ng]=strokes[key];
   const power=clamp(Number.isFinite(e.speed)&&e.speed>0?Math.sqrt(e.speed/120):.93,.58,1.17);
   const f=(far?.81:1)*(.88+power*.12);
   const gain=Number.isFinite(e.rally)?(far?.91:.95)*rallyImpactGain(e.rally):level;
   flightSeen=false;
   if(bank){
    arena.impact?.();
    const [pitch,weight,tail]=contactMix[key],variant=hitNo++%3;
    const rate=pitch*(.92+.08*power)*(far?.972:1);
    if(e.skill||e.countered)sample(burstOf(e.skill||e.countered),t+.031,.32*(far?.81:1),pan,rate);
    sample('pop'+variant,t,.55*gain*weight*(far?.86:1)*clamp(power,.8,1.10),pan,rate,tail);
    if(key==='slice')sample('swing0',t,.095*level,pan,1.29,.145);
    if(key==='smash'||key==='serve')sample('pop'+(variant+1)%3,t+.012,.105*gain,pan,.72,.14);
    return true
   }
   tone(t,body*f,body*.71*f,d,bg*power,pan,gain);
   tone(t+.001,strings*f,strings*.83*f,d*.81,sg*power,pan,gain,'triangle');
   tone(t+.0025,strings*2.11*f,strings*1.99*f,d*.49,sg*.26,pan,gain);
   grit(t,snap*f,key==='slice'?1.5:.72,nd,ng*power,pan,gain);
   if(key==='serve'||key==='smash')grit(t-.001,key==='serve'?3470*f:1580*f,.52,.028,ng*.56,pan,gain);
   return true
  }
  if(e.type==='swing'){
   const key=strokeFoley(e),freq=({serve:1450,fore:1820,back:1560,slice:2400,volley:2700,smash:1120})[key]||1600;
   if(sample('swing'+swingNo++%3,t,level*(key==='smash'?.161:key==='volley'?.070:.105),pan,freq/5300+.74))return true;
   grit(t,freq*(far?.81:1),.9,key==='volley'?.045:.095,key==='smash'?.14:.083,pan,level);
   tone(t,freq*.42,freq*.22,.07,.026,pan,level,'sine');return true
  }
  if(e.type==='flight'){
   const v=clamp(Number(e.speed)||90,25,240),fq=620+v*5;
   if(sample('fly',t,level*(e.skill?.075:.037),pan,.76+v*.0023))return true;
   grit(t,fq,.56,.13,e.skill?.055:.029,pan,level);
   if(e.skill)tone(t,fq*.35,fq*.27,.11,.013,pan,level,'sine');
   return true
  }
  if(e.type==='netHit'){if(sample('net',t,.32*level,pan,.94))return true;grit(t,530,1.15,.17,.20,pan,level);tone(t,87,42,.19,.10,pan,level);return true}
  if(e.type==='bounce'||e.type==='endBounce'){
   const hard=e.court!=='clay'&&e.court!=='grass',grass=e.court==='grass';
   if(sample('bounce'+(grass?2:(bounceNo++%2)),t,level*(grass?.19:hard?.31:.25),pan,(far?.969:1)*(grass?.80:hard?1.05:.91)))return true;
   tone(t,(grass?115:hard?180:138)*(far?.88:1),grass?59:76,hard?.078:.093,.128,pan,level);
   grit(t,(grass?588:hard?1588:932)*(far?.81:1),.88,hard?.037:.058,.135,pan,level);
   return true
  }
  if(e.type==='finalReaction'){
   if(side){const release=t+Math.min(2.6,Math.max(1.15,e.duration??2.6))*.62;
    const seconds=Math.min(.48,Math.max(.22,(e.duration??2.6)*.22));
    grit(release,650,.66,seconds,.075,0,.61,'bandpass','foley',.052);
    grit(release+.028,1110,1.05,seconds*.78,.033,0,.59,'bandpass','foley',.041);
   }else [392,523.25,659.25,783.99].forEach((hz,i)=>tone(t+.15*i,hz,hz,.32,.08,0,.85));
   return true
  }
  if(e.type==='point'||e.type==='game'||e.type==='match'){
   voiced.fill(null);if(e.type==='point')crowdBurst(side?.66:.82);
   if(e.type==='point'){if(bank)return true;tone(t,side?338:587,side?278:551,.085,.062,0,.8);return true}
   (e.type==='game'?[392,493.88]:[392,493.88,587.33,783.99]).forEach((f,i)=>tone(t+.054*i,side?f*.78:f,side?f*.76:f,.18,.056,0,.8));
   return true
  }
  return false
 }
 function track(s,dt,entryWave=null){
  if(previewActive)return;
  if(s?.player!==entryPlayer){
   if(entryCheer)stopCrowd();
   entryPlayer=s?.player;entryPlayed=false;
  }
  if(!enabled||!s||!(dt>0)){
   if(entryCheer)stopCrowd();
   lastBall=null;swingMemo=[null,null];airClock=0;silenceMusic();return;
  }
  // Trigger during the raised-hand animation, not the arena camera sweep.
  // Leaving the animation early (for example tapping serve) mutes its swell.
  const waving=s.phase==='serve'&&entryWave!==null&&entryWave>=.12&&entryWave<.89;
  if(waving&&!entryPlayed){entryPlayed=entryCheer=crowdBurst(.75)}
  else if(!waving&&entryCheer)stopCrowd();
  // The serve counts as shot 1. Two completed returns bring the count to 3.
  // Start the arena track only after that, never during serve, point, or applause.
  const playing=s.rally>=3&&['rally','aim','cinematic','counter','damage'].includes(s.phase);
  const cheering=arena.isCrowdPlaying?.()||(ac?.state==='running'&&ac.currentTime<fallbackCrowdUntil);
  if(playing&&!cheering){
   const court=s.musicCourt||s.court||'hard',th=themes[court]||themes[court==='usa'?'clay':court==='aus'?'grass':'hard'];
   const ready=arena.setMusic(court);
   if(ready){if(musicOn)stopMusic();musicOn=false;musicClock=0}
   else if(ac?.state==='running'){
    if(!musicOn||court!==musicCourt){stopMusic();musicOn=true;musicCourt=court;musicClock=th.beat;musicStep=0}
    musicClock+=Math.min(dt,.5);if(musicClock>=th.beat){musicClock%=th.beat;beatTheme(court,true)}
   }
  }else silenceMusic();

  if(!ac||ac.state!=='running'||s.phase!=='rally'&&s.phase!=='serve'){lastBall=null;airClock=0;swingMemo=[null,null];return}
  for(const [side,a] of [s.player,s.opponent].entries()){
   const swing=a?.swing;if(!swing){swingMemo[side]=null;continue}
   const old=swingMemo[side];if(!old||old.kind!==swing.kind||swing.progress<old.progress-.08){
    play({type:'swing',side,x:a.x,z:a.z,stroke:swing.kind})
   }
   swingMemo[side]={kind:swing.kind,progress:swing.progress}
  }
  const b=s.ball;
  if(s.phase==='rally'&&b?.visible!==false&&Number.isFinite(b?.x)&&Number.isFinite(b?.z)){
   if(lastBall&&Math.hypot(b.x-lastBall.x,b.y-lastBall.y,b.z-lastBall.z)>.008){
    airClock+=dt;
    // One passing sound per shot, rather than a recurring hiss every 160 ms.
    if(bank?(!flightSeen&&(Math.abs(b.z)<2.25||lastBall.z*b.z<=0||airClock>=.32)):airClock>=.16){flightSeen=true;airClock=0;play({type:'flight',x:b.x,z:b.z,speed:s.speed,skill:b.skill})}
   }
   lastBall={x:b.x,y:b.y,z:b.z};
  }else{lastBall=null;airClock=0}
 }
 function stopPreview(){
  previewGeneration++;previewActive=false;entryCheer=false;for(const t of previewTimers)clearTimeout(t);previewTimers=[];silenceMusic();arena.stopAll();stopAll();fallbackCrowdUntil=0;
 }
 function preview(court='hard',onStep=()=>{}){
  if(!enabled)return false;
  stopPreview();previewActive=true;const generation=previewGeneration;unlock(court);arena.setMusic(court,{gesture:true});
  const at=(ms,fn)=>previewTimers.push(setTimeout(()=>{if(previewGeneration===generation&&previewActive)fn()},ms));
  onStep('正在播放：背景音樂');at(1500,()=>{onStep('正在播放：爆發式英文口號 RUSH!');play({type:'cinematic',side:0,skill:'fire'});});
  at(3400,()=>{onStep('正在播放：觀眾鼓掌與歡呼');crowdBurst(1);});
  at(6100,()=>{onStep('正在播放：揮拍、擊球、落地與扣殺');play({type:'swing',kind:'fore',side:0});});
  at(6180,()=>play({type:'hit',kind:'fore',side:0,speed:110,rally:1}));
  at(6450,()=>play({type:'flight',side:0,speed:110}));
  at(6680,()=>play({type:'bounce',side:1,court}));
  at(7050,()=>play({type:'swing',kind:'smash',side:1}));
  at(7140,()=>play({type:'hit',kind:'smash',side:1,speed:152,rally:6}));
  at(8100,()=>{stopPreview();onStep('試聽結束 · 如未聽見，請檢查媒體音量');});
  return true;
 }
 return {unlock,play,track,preview,stopPreview,state:()=>({...arena.state(),preview:previewActive,courtReady:!!bank,courtError:bankFailed,courtSamples:sampleCount}),recordingStream:()=>recorder?.stream??null,
 setSound(flag){enabled=!!flag;arena.setEnabled(enabled);if(!enabled){stopPreview();stopAll();fallbackCrowdUntil=0}},
 dispose(){if(dead)return;dead=true;stopPreview();arena.dispose();stopAll();bus?.disconnect();ac?.close()?.catch(()=>{});ac=null;noise=null;cheerNoise=null;clips.clear();bank=null;bus=null}
 };
}
