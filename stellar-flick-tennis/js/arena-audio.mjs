// Continuous pre-rendered, original stadium soundtrack. Playback uses decoded
// PCM on an independent gain bus, with trusted-gesture HTML media fallback.
// No speechSynthesis, no cloud speech requests, no per-frame music notes.
const courts=['hard','clay','grass','aus','usa'];
const words=['rush','freeze','blast','break','strike','surge'];
export const ASSET_KEYS=[...courts.map(c=>'music-'+c),...Array.from({length:3},(_,i)=>'crowd-'+(i+1)),...['player','rival'].flatMap(p=>words.map(w=>p+'-'+w))];
export const ARENA_MIX={music:.298,crowd:.209,voice:.96,duck:.28};
const url=key=>new URL('../assets/arena-audio/'+key+'.mp3?v='+(!key.startsWith('music-')?'35':/^music-(aus|usa)$/.test(key)?'24':'18'),import.meta.url).href;
const safeStop=o=>{try{o?.stop()}catch{}};
const safePause=o=>{try{o?.pause()}catch{}};
export function createArenaAudio({fetcher=globalThis.fetch,mediaFactory=typeof Audio==='function'?(src)=>new Audio(src):null,enabledInBrowser=typeof window!=='undefined'}={}){
 let ac=null,bus=null,enabled=true,closed=false,music=null,musicKey=null,musicGain=null,voice=null,voiceUntil=0,crowdUntil=0,crowdIdx=0,crowdVoice=null;
 const raw=new Map(),clips=new Map(),pending=new Set(),media=new Map(),fx=new Set(),readyErrors=new Set();
 function load(key){
  if(raw.has(key))return raw.get(key);
  if(!fetcher)return Promise.resolve(null);
  const p=fetcher(url(key)).then(r=>{if(!r.ok)throw Error('audio '+r.status);return r.arrayBuffer()}).catch(()=>{readyErrors.add(key);return null});
  raw.set(key,p);return p
 }
 function preload(court='hard'){
  if(!enabledInBrowser||closed)return;
  const key='music-'+(courts.includes(court)?court:'hard');
  // Current court and essential reactions first; other courts fetched after.
  for(const k of [key,...ASSET_KEYS.filter(k=>k!==key)])load(k)
 }
 function decode(key){
  if(!ac||clips.has(key)||pending.has(key)||!ac.decodeAudioData)return;
  pending.add(key);const context=ac;
  load(key).then(data=>data?context.decodeAudioData(data.slice(0)):null).then(clip=>{
   if(clip&&ac===context&&!closed){clips.set(key,clip);readyErrors.delete(key)}
  }).catch(()=>readyErrors.add(key)).finally(()=>pending.delete(key))
 }
 function connect(context,destination){
  if(closed||!enabledInBrowser)return;
  if(ac!==context){ac=context;bus=destination;clips.clear();pending.clear()}
  preload();for(const k of ASSET_KEYS)decode(k)
 }
 function element(key,loop=false){
  if(!mediaFactory)return null;
  if(!media.has(key)){
   try{const o=mediaFactory(url(key));o.preload='auto';o.loop=loop;o.playsInline=true;media.set(key,o)}catch{return null}
  }
  const o=media.get(key);o.loop=loop;return o
 }
 function native(key,volume,loop=false){
  const o=element(key,loop);if(!o)return null;
  try{o.volume=volume;if(!loop)o.currentTime=0;const p=o.play();p?.catch(()=>{});return o}catch{return null}
 }
 function buffer(key,gain,group,when=0,loop=false,offset=0){
  const clip=clips.get(key);if(!clip||!ac||ac.state!=='running'||!bus)return null;
  try{
   const source=ac.createBufferSource(),g=ac.createGain();source.buffer=clip;source.loop=loop;g.gain.value=gain;
   source.connect(g);g.connect(bus);
   const entry={source,g,key,group};fx.add(entry);
   source.onended=()=>{fx.delete(entry);try{source.disconnect();g.disconnect()}catch{}};
   source.start(ac.currentTime+when,offset);return entry
  }catch{return null}
 }
 function stopMusic(){
  if(music?.source)safeStop(music.source);else safePause(music);
  music=null;musicGain=null;musicKey=null
 }
 function clock(){return ac?.state==='running'?ac.currentTime:performance.now()/1000}
 function isCrowdPlaying(){return !!crowdVoice&&clock()<crowdUntil}
 function stopCrowd(){
  if(crowdVoice?.source)safeStop(crowdVoice.source);else safePause(crowdVoice);
  crowdVoice=null;crowdUntil=0
 }
 function setMusic(court,{gesture=false}={}){
  if(!enabled||closed||!enabledInBrowser||isCrowdPlaying())return false;
  const key='music-'+(courts.includes(court)?court:'hard');
  decode(key);
  if(musicKey===key&&music){
   // If fallback autoplay failed, try the decoded buffer as soon as possible.
   if(!music.source){
    const b=buffer(key,ARENA_MIX.music,'music',0,true,(music.currentTime||0)%(clips.get(key)?.duration||999));
    if(b){safePause(music);music=b;musicGain=b.g;return true}
    if(gesture&&music.paused)native(key,ARENA_MIX.music,true);
    return !music.paused
   }
   return true
  }
  if(musicKey!==key){if(music?.source)safeStop(music.source);else safePause(music);music=null;musicGain=null;musicKey=key}
  // On a user gesture, starting a real HTML Audio element is a fallback even
  // while AudioContext.resume() or decoding is outstanding.
  music=buffer(key,ARENA_MIX.music,'music',0,true);
  if(music){
   musicGain=music.g;
   // The first kick of the stadium track used to bury hit 3.
   if(!gesture&&ac){
    const t=ac.currentTime,g=musicGain.gain,after=Math.max(t+.09,voiceUntil);
    g.setValueAtTime(ARENA_MIX.music*.24,t);g.setValueAtTime(ARENA_MIX.music*.24,after);
    g.linearRampToValueAtTime(ARENA_MIX.music,after+.12)
   }
   return true
  }
  if(gesture||readyErrors.has(key)||!ac||ac.state!=='running'){
   music=native(key,ARENA_MIX.music,true);return !!music&&!music.paused
  }
  return false
 }
 function duck(seconds=.96){
  voiceUntil=(ac?.currentTime??0)+seconds;
  for(const e of fx){if(e.group!=='crowd'||!ac)continue;try{const t=ac.currentTime,b=e.g.gain,v=b.value;b.cancelScheduledValues(t);b.setValueAtTime(v,t);b.linearRampToValueAtTime(v*.60,t+.025);b.setValueAtTime(v*.60,t+seconds);b.linearRampToValueAtTime(v,t+seconds+.18)}catch{}}
  if(musicGain&&ac){
   const g=musicGain.gain,t=ac.currentTime;
   try{g.cancelScheduledValues(t);g.setValueAtTime(Math.min(g.value,ARENA_MIX.music),t);g.linearRampToValueAtTime(ARENA_MIX.music*ARENA_MIX.duck,t+.035);g.setValueAtTime(ARENA_MIX.music*ARENA_MIX.duck,t+seconds);g.linearRampToValueAtTime(ARENA_MIX.music,t+seconds+.22)}catch{g.value=ARENA_MIX.music*ARENA_MIX.duck}
  }else if(music&&!music.source){
   const current=music;try{current.volume=ARENA_MIX.music*ARENA_MIX.duck;setTimeout(()=>{if(music===current)current.volume=ARENA_MIX.music},(seconds+.15)*1000)}catch{}
  }
 }
 // Brief space for a clean string transient. Never override a deeper voice duck.
 function impact(){
  if(!musicGain||!ac||ac.currentTime<voiceUntil+.23)return;
  const g=musicGain.gain,t=ac.currentTime;
  try{g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(ARENA_MIX.music*.35,t+.006);g.setValueAtTime(ARENA_MIX.music*.35,t+.06);g.linearRampToValueAtTime(ARENA_MIX.music,t+.22)}catch{}
 }
 function callout(word,side=0,delay=.025){
  if(!enabled||closed||!enabledInBrowser)return false;
  const key=(side?'rival':'player')+'-'+(words.includes(word)?word:'rush');decode(key);
  if(voice?.source)safeStop(voice.source);else safePause(voice);
  voice=buffer(key,ARENA_MIX.voice*(side?.90:1),'voice',delay);
  if(!voice)voice=native(key,side?.96:1);
  if(!voice)return false;
  // Make words stand out from soundtrack precisely when they are spoken.
  duck(Math.max(.65,Math.min(1.5,clips.get(key)?.duration??.95)));return true
 }
 function crowd(amount=1){
  if(!enabled||closed||!enabledInBrowser)return false;
  stopMusic();stopCrowd();
  const key='crowd-'+(1+crowdIdx++%3);decode(key);
  const gain=ARENA_MIX.crowd*Math.max(.50,Math.min(1,amount)),duringVoice=ac?.state==='running'&&ac.currentTime<voiceUntil,liveGain=gain*(duringVoice?.60:1);
  const b=buffer(key,liveGain,'crowd',.015)||native(key,liveGain);
  if(b?.g&&duringVoice){try{b.g.gain.setValueAtTime(liveGain,voiceUntil);b.g.gain.linearRampToValueAtTime(gain,voiceUntil+.18)}catch{}}
  if(b){crowdVoice=b;const d=clips.get(key)?.duration??(Number.isFinite(b.duration)&&b.duration>0?b.duration:1.4);crowdUntil=clock()+d+.02;return true}return false
 }
 function stopAll(){
  stopMusic();stopCrowd();for(const e of [...fx])safeStop(e.source);fx.clear();
  for(const o of media.values())safePause(o);voice=null
 }
 return {preload,connect,impact,setMusic,stopMusic,callout,crowd,isCrowdPlaying,stopCrowd,stopAll,
  setEnabled(flag){enabled=!!flag;if(!enabled)stopAll()},
  state(){return {decoded:clips.size,assets:ASSET_KEYS.length,music:musicKey,playing:!!music&&(music.source?ac?.state==='running':!music.paused),failed:readyErrors.size,context:ac?.state??'unavailable',voiceUntil,crowdPlaying:isCrowdPlaying()}},
  dispose(){closed=true;stopAll();media.clear();clips.clear();raw.clear()}
 }
}
