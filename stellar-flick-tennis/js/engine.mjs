import {aroundPostRoute,aroundPostX,aroundPostY,NET_POST_X,WIND_SPEED_FACTOR} from './around-post.mjs?v=62';
import {createAthleteStatus,speedForStatus} from './athlete-status.mjs';
import {BALL_RADIUS,GRAVITY,reboundProgress,flightProgress,flightTimeForProgress,damageBallMotion,sampleMotion} from './ball-physics.mjs?v=27';
import {CHAMPION_RACKETS,CHAMPION_SERVES} from './champion-rackets.mjs?v=98';
import {SERVE_MARK_Z,SERVE_PREP_TIME} from './player-routines.mjs?v=94';
import {serveContact,serveAdvance,DAMAGE_IMPACT,T_STROKE,STRIKE_AT} from './stroke.mjs?v=98';
import {EMERGENCY_SKILLS,newEmergency,smooth,findRescue,taiChiBall,taiChiCatchWindow} from './emergency.mjs?v=85';
import {makePointEnd,terminalBall} from './point-finish.mjs?v=27';
import {placeVolley,isPlacedVolley,isFirstLandingIn} from './volley-placement.mjs?v=42';
import {LEAGUE_STAGES} from './league.mjs';
import {damageEffect,growthRank,tacticalRate,incidentalBreak,SPECIAL_EFFORT,moonDrain,lobPressure,tacticalPressure,novaLevel,novaPassive,crownServe,serveLockLabel,lawnServe,capRacketOdds,racketOutcome} from './skill-growth.mjs?v=98';
/** Arc tennis. Positions are metres, update() and skill timings use seconds.
 * No DOM, rendering or clock dependency. 0 = near, 1 = far. */
export const SEISMIC_DISARM=Object.freeze(Object.fromEntries(['earth','earthSmash','racketClaySun'].map(id=>[id,damageEffect(id).chance])));
export const SKILLS = {
  fire:{name:'炎軌爆擊',desc:'加速重擊，彈地後再度前衝',colors:['#ff5426','#ffcf41','#fff7dc'],cost:65},
  ice:{name:'凝霜切球',desc:'低彈切球，合法落地可短暫冰凍接球方',colors:['#50eaff','#9dbaff','#edffff'],cost:65},
  wind:{name:'幻影蛇球',desc:'低弧繞過網柱，落在單打界內後加速前衝',colors:['#1bf5ad','#8bffe8','#f4ffaf'],cost:65},
  lightning:{name:'極光雷鳴',desc:'高速穿越，合法落地使接球方短暫麻痺',colors:['#ac6dff','#f7e53b','#ffffff'],cost:100},
  water:{name:'潮汐穿浪',desc:'彈地後向外偏移，迫使對手在最後一刻橫移',colors:['#1ba6ff','#5dffe3','#eaffff'],cost:65},
  earth:{name:'震地重球',desc:'深區高彈重球，彈跳更高更遠',colors:['#8bc847','#e8aa5d','#fff3bf'],cost:65}
}
export const RACKET_SKILLS={
  ...Object.fromEntries(Object.entries(CHAMPION_SERVES).map(([id,r])=>[id,{name:r.title,desc:r.text,colors:r.colors,cost:r.cost,racket:true,champion:true}])),
  racketNova:{name:'星弦共振',desc:'發球絕招・雙段星弧，落地後急向外側延伸',colors:['#b88cff','#75faff','#fff9d4'],cost:80,racket:true},
  racketPulse:{name:'晨光發球',desc:'入門球拍專屬發球・清脆的上旋落點，彈地後快速向前衝',colors:['#fed776','#fff1ac','#ffffff'],cost:45,racket:true},
  racketGale:{name:'疾風破空',desc:'球拍發球技・低空偏轉，倒向發球區外角',colors:['#85f552','#d8ff8c','#f3ffe8'],cost:53,racket:true},
  racketFrost:{name:'銀月冰旋',desc:'銀月弧旋，落地低彈，接球方短暫冰凍',colors:['#78d9ff','#d5f6ff','#f9fdff'],cost:59,racket:true},
  racketBlaze:{name:'赤焰爆發',desc:'球拍發球技・平快重發，觸地後繼續往前衝',colors:['#ff4f42','#ff9c49','#fff3bd'],cost:68,racket:true},
  racketCrown:{name:'星冠墜擊',desc:'球拍發球技・高弧急墜，彈地後重跳至深區',colors:['#8856ef','#f7d95c','#fff8d8'],cost:80,racket:true}
}

const racketTrajectories={
  ...Object.fromEntries(Object.entries(CHAMPION_SERVES).map(([id,r])=>[id,r.flight])),
  racketPulse:{speed:1.13,depth:6.05,netY:1.19,skip:6.6,height:1.28},
  racketGale:{speed:1.18,depth:4.92,width:3.48,netY:1.09,bend:-.93,skip:4.45,slide:1.20,height:.72,reaction:.06},
  racketFrost:{speed:.98,depth:5.34,width:2.62,netY:1.40,bend:1.22,skip:3.65,slide:.58,height:.54,reaction:.12},
  racketBlaze:{speed:1.33,depth:6.18,width:2.16,netY:1.12,skip:7.00,slide:.18,height:.86,reaction:.035},
  racketNova:{speed:1.21,depth:5.69,netY:1.27,bend:1.7,skip:5.65,slide:1.75,height:1.02,reaction:.20},
  racketCrown:{speed:1.12,depth:6.28,width:1.45,netY:1.93,bend:.56,skip:6.40,slide:.30,height:1.88,reaction:.075}
}
export const VOLLEY_SKILLS={
  windVolley:{name:'疾風截擊',desc:'網前影分身全範圍截擊',shadowVolley:true,colors:['#36e8ba','#e2ff9a','#efffff'],cost:70,zone:'net',stroke:'volley'},
  thunderSmash:{name:'雷霆扣殺',desc:'高球雷擊直落，使接球方短暫麻痺',colors:['#6759ff','#ffe565','#ffffff'],cost:75,zone:'net',stroke:'smash'},
  iceVolley:{name:'冰晶截擊',desc:'中前場短斜角，使接球方短暫冰凍',colors:['#39b5ef','#bff9ff','#f5ffff'],cost:55,zone:'net',stroke:'volley'},
  waterVolley:{name:'潮刃截擊',desc:'中前場旋轉水刃，落地後急向外側滑',colors:['#168de8','#5de9ed','#eaffff'],cost:60,zone:'net',stroke:'volley'},
  fireSmash:{name:'烈焰天墜',desc:'高球火焰重扣・落地加速',colors:['#ff5727','#ffd157','#fff7e0'],cost:80,zone:'net',stroke:'smash'},
  earthSmash:{name:'震岳扣殺',desc:'高球震地重扣・猛烈高彈',colors:['#bf8a3a','#e6cd75','#fff8d4'],cost:75,zone:'net',stroke:'smash'}
}
export const DEFENSE_SKILLS={
 superCounter:{name:'超級反擊',desc:'只對對手打出的可複製技能球發動。預備後瞬移到合法擊球點，複製招式、來球附加效果、被動與演出，不改變發球局的封鎖。普通回球不發動、不扣星能；秘傳、戰術強化及超級反擊本身不可複製。',colors:['#76efff','#f5c96a','#fffaf0'],cost:70,defense:true,allCourt:true},
 moonLob:{name:'超級月亮球',desc:'底線防禦・高弧月光球深落底線，爭取跑位與靜止恢復耐力的時間。',colors:['#b5a1ff','#edf7ff','#fff5c9'],cost:60,defense:true}
}
export const TACTICAL_SKILLS={
 starBloom:{name:'星泉回湧',desc:'短時間持續回復己方星能',colors:['#60c5ff','#edfcff','#ffffff'],cost:30,tactical:true,duration:6,multiplier:1,tick:'starSelf',rate:8},
 starEclipse:{name:'蝕星領域',desc:'短時間持續扣除對手星能',colors:['#aa7dff','#ffcaf8','#ffffff'],cost:35,tactical:true,duration:6,multiplier:1,tick:'starFoe',rate:8},
 staminaHex:{name:'消力印記',desc:'短時間持續削減對手耐力',colors:['#75e599','#fff0a5','#ffffff'],cost:40,tactical:true,duration:6,multiplier:1,tick:'staminaFoe',rate:6},
 powerSurge:{name:'力量爆發',desc:'戰術強化・8 秒內擊球速度 +25%，每階持續時間 +1 秒，僅實際對戰時間扣除。',colors:['#ff704a','#ffd073','#fff9d9'],cost:45,tactical:true,duration:8,multiplier:1.25},
 speedSurge:{name:'疾速覺醒',desc:'戰術強化・8 秒內跑速 +30%，每階持續時間 +1 秒，跑動仍消耗耐力。',colors:['#45f5d6','#72beff','#f0fffd'],cost:40,tactical:true,duration:8,multiplier:1.30}
}
export const MATCH_SKILLS={...SKILLS,...VOLLEY_SKILLS,...DEFENSE_SKILLS}
const isBaseline=k=>Object.hasOwn(SKILLS,k)||Object.hasOwn(DEFENSE_SKILLS,k)
const skillBook={...MATCH_SKILLS,...TACTICAL_SKILLS,...RACKET_SKILLS};
// Only skills that are physical attacking returns or serves. Never use the
// general book: tactical and emergency entries do not belong to this set.
export const MIRROR_SHOTS=Object.freeze([...Object.keys(SKILLS),...Object.keys(VOLLEY_SKILLS),'moonLob',...Object.keys(RACKET_SKILLS)]);
export const canMirrorShot=id=>MIRROR_SHOTS.includes(id);
export const NET_ZONE=8.5
export const SMASH_ZONE=6.15
// Use the full singles width between the net and the existing forecourt limit.
// A clone only makes a regulation airborne volley on its own side.
export function windVolleyCloneFoot(ball,side){
  const sign=side?-1:1,z=sign*ball.z;
  if(![ball.x,ball.y,z].every(Number.isFinite)||Math.abs(ball.x)>4.115||z<.38||z>NET_ZONE||ball.y<.55||ball.y>=1.88)return null;
  return {x:ball.x+(ball.x<0?.52:-.52),z:(z+.58)*sign};
}
// Apply the half-price rule after the existing rank discount. Round up to whole Star Energy.
export function skillEnergyCost(spec,rank=0){
  const discounted=Math.max(0,spec.cost-4*(rank||0));
  return spec.stroke==='smash'?Math.ceil(discounted/2):discounted;
}
export function strokeZone(stroke,z){return stroke==='smash'?Number.isFinite(z)&&z>0:stroke==='volley'?z<NET_ZONE:z>=NET_ZONE}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const defaultLoadout=['fire','ice']
export const BASE_STATS={range:0,speed:0,power:0,agility:0,accuracy:0,stability:0}
const skillKeys=Object.keys({...MATCH_SKILLS,...TACTICAL_SKILLS})
const limit=(x,max)=>clamp(Math.floor(Number(x)||0),0,max)
const strokeTime={fore:.53,back:.58,serve:.74,volley:.39,smash:.68,rescue:2.15,taichi:.80}
const contactAt={fore:.48,back:.57,serve:.50,volley:.40,smash:.56,rescue:.42,taichi:.66}
function swing(a,kind,remaining=0,contact=null,direction=null){
  a.swing={kind,side:kind,progress:clamp(contactAt[kind]-remaining/strokeTime[kind],0,1),contact,direction}
}
function unit(x,y,z){
  const m=Math.hypot(x,y,z)||1
  return {x:x/m,y:y/m,z:z/m}
}
const profiles={
  easy:{speed:5.4,delay:.32,error:.17,pace:.87,aim:2.4},
  normal:{speed:6.6,delay:.22,error:.085,pace:1,aim:3.25},
  hard:{speed:8.2,delay:.12,error:.045,pace:1.13,aim:3.72}
}
// Per-exchange effort. Long rallies reward holding position; normal high-stamina
// returns do not consume any random draws.
const RETURN_COST=9,RECOVERY_DELAY=.58,RECOVERY_RATE=5,ARRAY_STAMINA_HOLD=.85,ARRAY_STAMINA_DRAIN=80
// Charge only metres physically travelled, scaled gently by actual running speed.
export function runningStaminaCost(distance,dt){
  if(!Number.isFinite(distance)||distance<=0||!Number.isFinite(dt)||dt<=0)return 0;
  return distance*(.42+.24*clamp(distance/dt/6,0,1));
}

export function returnStaminaCost(rally,incomingSkill=null,ownSkill=null,previousSpecials=0,rank=0,arrayDrain=false){
  if(incomingSkill==='racketNeonBreak'&&arrayDrain)return ARRAY_STAMINA_DRAIN; // Service-side drain, not a guaranteed point.
  const exchange=Number.isFinite(rally)?Math.max(0,Math.floor(rally)-2):0
  const incoming=Object.hasOwn(SPECIAL_EFFORT,incomingSkill)?SPECIAL_EFFORT[incomingSkill]:0
  const growth=incoming?Math.min(16,Math.floor(exchange*1.15)):Math.min(8,Math.floor(exchange*.58))
  const own=Object.hasOwn(skillBook,ownSkill)?(skillBook[ownSkill].cost>=75?5:3):0
  const chain=incoming?Math.min(24,Math.max(0,Math.floor(Number.isFinite(previousSpecials)?previousSpecials:0))*8):0
  const base=((incoming||RETURN_COST)+growth+chain)*(skillBook[incomingSkill]?.stroke==='smash'?3:1);
  return (incoming&&ownSkill==='superCounter'?Math.ceil(base*.5):base)+own+(incomingSkill==='moonLob'?moonDrain(rank):0)
}
export function fatigueRisk(stamina,cost=RETURN_COST,stability=0){
  const reserve=Math.max(0,stamina-cost)
  const severity=clamp((36-reserve)/36,0,1)
  return .48*severity*severity*(1-.085*clamp(stability,0,5))
}
// A weak but still successful ordinary ground return may become a short lob.
export function fatigueLobChance(reserve,stability=0){return .48*Math.pow(clamp((100-reserve)/100,0,1),2.1)*(1-.10*clamp(stability,0,5))}
// Mutually exclusive net and long/wide error probabilities. Fatigue uses the
// reserve at actual contact, before the automatic exhaustion refill. Accuracy
// reduces all placement errors; stability specifically softens fatigue.
export function shotErrorChances({reserve=100,accuracy=0,stability=0,serve=false,secondServe=false,special=false,pressure=0,aiError=0}={}){
 const f=Math.pow(clamp((100-reserve)/100,0,1),1.55),a=1-.10*clamp(accuracy,0,5),st=1-.10*clamp(stability,0,5);
 const baseAI=clamp(aiError,0,.25),p=clamp(pressure,0,.5);
 const net=clamp(((special?.009:serve?.018:.015)+(special?0:baseAI*(serve?.24:.46))+(serve?.18:.25)*f*st+p*.032)*a*(secondServe&&serve?.48:1),0,.40);
 // Signature skills preserve their promised in-bounds aim if they cross the net.
 const out=special?0:clamp(((serve?.010:.007)+baseAI*(serve?.20:.54)+.075*f*st+p*.047)*a*(secondServe&&serve?.40:1),0,.24);
 return {net,out};
}
export const AI_SKILL_PROFILES={
  easy:{name:'晨野',baseline:['fire'],net:['windVolley'],serve:'racketPulse',cooldown:8.5},
  normal:{name:'凌風',baseline:['ice','wind'],net:['waterVolley'],serve:'racketGale',cooldown:7},
  hard:{name:'星瀚',baseline:['lightning'],net:['earthSmash'],serve:'racketCrown',cooldown:6}
}
export function scoreLabels([a,b],tb=false){
  if(tb) return [String(a),String(b)]
  if(Math.min(a,b)>=3) return a===b?['40','40']:a>b?['AD','40']:['40','AD']
  return [a,b].map(p=>['0','15','30','40'][p]||'40')
}
export function createMatch(options={}){
  const cfg={difficulty:'normal',court:'hard',gamesToWin:2,random:Math.random,shotRandom:null,cinematics:true,aiSkills:true,strictLoadout:false,unifiedSlots:false,loadout:defaultLoadout,racketSkill:null,racketId:null,tacticalSkill:null,emergencyUnlocked:null,stats:{},ranks:{},onEvent:()=>{},...options}
  const state={},s=state,pair=()=>[s.player,s.opponent]
  let cpu,f,wait,missed,tbServer,filmHit,globalTime,moveX,moveZ,shotKind,aimUntil,aimHit,idle,staminaServer,aiProfile,aiSkillAt,aiPlan,aiBaselineIndex,counterHit,serveHit
  function emit(type,data={}){cfg.onEvent({type,...data})}
  function restart(next={}){
    Object.assign(cfg,next)
    const rival=cfg.rivalProfile||LEAGUE_STAGES.find(x=>x.id===cfg.leagueRival&&x.difficulty===cfg.difficulty)
    cpu=profiles[cfg.difficulty] || profiles.normal
    if(rival){const pace=Number.isFinite(rival.pace)?clamp(rival.pace,.72,1.38):1;cpu={...cpu,speed:cpu.speed*pace,pace:cpu.pace*pace}}
    const base=AI_SKILL_PROFILES[cfg.difficulty]||AI_SKILL_PROFILES.normal;
    aiProfile=rival?{...base,...rival,
     baseline:(Array.isArray(rival.baseline)?rival.baseline:base.baseline).filter(id=>Object.hasOwn(MATCH_SKILLS,id)&&!MATCH_SKILLS[id].zone),
     net:(Array.isArray(rival.net)?rival.net:base.net).filter(id=>Object.hasOwn(VOLLEY_SKILLS,id)),
     serve:Object.hasOwn(RACKET_SKILLS,rival.serve)?rival.serve:base.serve,
     cooldown:Number.isFinite(rival.cooldown)?clamp(rival.cooldown,2,15):base.cooldown}:base;
    const champion=Object.hasOwn(CHAMPION_RACKETS,cfg.racketId)?CHAMPION_RACKETS[cfg.racketId]:null;
    const racketSkill=champion?.skill??(Object.hasOwn(RACKET_SKILLS,cfg.racketSkill)&&!RACKET_SKILLS[cfg.racketSkill].champion?cfg.racketSkill:null);
    aiSkillAt=0;aiPlan=null;aiBaselineIndex=0;counterHit=null
    globalTime=0; tbServer=0; filmHit=null; aimUntil=null;aimHit=null
    moveX=moveZ=0;shotKind='drive'
    const supplied=Array.isArray(cfg.loadout)?cfg.loadout:[],used=new Set();
    const requested=[...new Set(supplied)].filter(k=>Object.hasOwn(MATCH_SKILLS,k));
    const specialOwned=Array.isArray(cfg.emergencyUnlocked)?cfg.emergencyUnlocked.filter(k=>Object.hasOwn(EMERGENCY_SKILLS,k)):Object.keys(EMERGENCY_SKILLS);
    const freeUsed=new Set(),slotLoadout=cfg.unifiedSlots?Array.from({length:3},(_,i)=>{
      const id=supplied[i];if((!Object.hasOwn(MATCH_SKILLS,id)&&!Object.hasOwn(TACTICAL_SKILLS,id)&&!specialOwned.includes(id))||freeUsed.has(id))return null;freeUsed.add(id);return id;
    }):null;
    const loadout=cfg.unifiedSlots?slotLoadout.map(id=>Object.hasOwn(MATCH_SKILLS,id)?id:null):cfg.strictLoadout?Array.from({length:3},(_,i)=>{
      const id=supplied[i];if(!Object.hasOwn(MATCH_SKILLS,id)||used.has(id))return null;used.add(id);return id
    }):requested.length>=3?requested.slice(0,3):[...new Set([...requested,...defaultLoadout])].slice(0,2)
    const tacticalSkills=cfg.unifiedSlots?slotLoadout.filter(id=>Object.hasOwn(TACTICAL_SKILLS,id)):Object.hasOwn(TACTICAL_SKILLS,cfg.tacticalSkill)?[cfg.tacticalSkill]:[];
    Object.assign(s,{loadout,slotLoadout:slotLoadout||loadout,tacticalSkills,racketId:cfg.racketId,championPassive:champion?.passive??null,championUsed:false,championFlash:null,serveRegen:[null,null],tacticalSkill:tacticalSkills[0]||null,tacticalBuff:null,tacticalBuffs:{},tacticalFlash:null,tacticalCooldowns:{},aiCharge:cfg.aiSkills?12:0,aiLoadout:cfg.aiSkills?[...aiProfile.baseline,...aiProfile.net,aiProfile.serve]:[],racketSkill,contact:null,volleyLanding:null,skillTarget:null,points:[0,0],games:[0,0],server:0,charge:racketSkill?80:65,skill:loadout.find(Boolean)||null,armed:null,
      gamesToWin:clamp(Math.round(+cfg.gamesToWin)||2,1,6),court:cfg.court,difficulty:cfg.difficulty,
      player:{},opponent:{},ball:{},winner:null,tiebreak:false,cinematics:!!cfg.cinematics,
      cinematic:null,counter:null,damage:null,pointEnd:null,aimFocus:null,emergency:newEmergency(),emergencyUnlocked:cfg.unifiedSlots?slotLoadout.filter(k=>specialOwned.includes(k)):[...new Set(specialOwned)],rescueEquipped:specialOwned.includes('rescue')&&(slotLoadout||supplied).includes('rescue'),rescueMotion:null,taiChi:null,emergencyFX:null,elapsed:0,secondServe:false,effect:null,speed:0})
    s.arrayRecover=[0,0];s.arrayFatigue=[false,false];s.stamina=[100,100];staminaServer=null;
    setStats(cfg.stats,cfg.ranks,cfg.racketPowerRank,cfg.racketLevel);ready()
    return s
  }
  function clearIncomingEffects(){s.athleteStatus=[null,null];s.visualShot=null}
  function applyIncomingStatus(flight,receiver){
    if(!flight||flight.statusApplied||flight.side===receiver)return;
    const status=createAthleteStatus(flight.skill,flight.growthRank);
    if(!status)return;
    flight.statusApplied=true;s.athleteStatus[receiver]=status;
    emit('athleteStatus',{side:receiver,...status});
  }
  function ready(){
    clearIncomingEffects();s.landingFX=null;
    s.championUsed=false;s.championFlash=null;s.mirroredPassives={};s.opponentMirroredPassives={};const field=s.secondServe?s.taiChi:null;resetEmergencyPoint();s.taiChi=field;
    serveHit=null;s.serveMotion=null;s.pointEnd=null;f=null; missed=false; aimUntil=null;aimHit=null;s.aimFocus=null;s.damage=null;s.counter=null;aiPlan=null
    // A point or first-serve fault in the same service turn keeps the drain.
    // Once the other player takes over service, clear it at the new ready pose.
    if(staminaServer!==null&&staminaServer!==s.server){
      s.arrayFatigue.fill(false);s.arrayRecover.fill(0);
    }
    staminaServer=s.server;
    s.stamina=s.stamina.map((value,side)=>s.arrayFatigue[side]?value:100);
    s.runSpent=[0,0];s.specialReceiveStreak=[0,0];idle=[0,0];
    s.fatigueRisk=s.stamina.map((value,side)=>s.arrayFatigue[side]?fatigueRisk(value,RETURN_COST,controlStats(side).stability):0);
    s.smashCue=null;s.highLob=null;s.windCloneFlash=null;s.phase='serve'; if(skillBook[s.armed]?.racket)s.armed=null;s.skillTarget=null; s.rally=0; s.aim=null;s.incoming=false; s.canHit=false;s.contact=null;s.volleyLanding=null; s.timeToHit=null
    s.pointLabels=scoreLabels(s.points,s.tiebreak)
    const sign=(s.points[0]+s.points[1])%2?-1:1
    pair().forEach((p,i)=>{
      const d=i?-1:1
      Object.assign(p,{x:d*sign*(i===s.server?1.25:2),z:d*(i===s.server?SERVE_MARK_Z:11.5),swing:null,moving:false})
    })
    if(s.taiChi){s.taiChi.x=s.player.x;s.taiChi.z=s.player.z;}
    const a=pair()[s.server]
    Object.assign(s.ball,{x:a.x+.45*(s.server?-1:1),y:1.12,z:a.z*.974,visible:true,skill:null})
    wait=s.server?1.55:0
    s.message=(s.tiebreak?'搶七 · ':s.secondServe?'第二發 · ':'')+(s.server?'對手發球':'輕觸或移動搖桿發球')
    emit('ready',{side:s.server})
  }
  function resetEmergencyPoint(){s.rescueMotion=null;s.taiChi=null;s.emergencyFX=null;}
  function award(side,reason,physical=reason,flightComplete=false,initialVelocity){
    resetEmergencyPoint();clearIncomingEffects();
    const other=1-side
    s.pointEnd=makePointEnd({reason,physical,ball:s.ball,side,flight:flightComplete?null:f,sample:!flightComplete&&f?flightPosition:null,court:s.court,initialVelocity});
    Object.assign(s.ball,terminalBall(s.pointEnd,0));
    s.canHit=false;s.incoming=false;s.timeToHit=null;s.contact=null;s.volleyLanding=null;s.smashCue=null;s.highLob=null;s.phase='point';s.armed=null;s.skillTarget=null;s.ball.visible=true;s.ball.skill=null;s.effect=null; f=null;moveX=moveZ=0;for(const a of pair()){a.moving=false;if(a.swing?.kind!=='rescue')a.swing=null}
    s.points[side]++;s.secondServe=false
    s.charge=Math.min(100,s.charge+(side===0?18:25))
    if(cfg.aiSkills)s.aiCharge=Math.min(100,s.aiCharge+(side===1?9:6))
    const game=s.points[side]>=(s.tiebreak?7:4)&&s.points[side]-s.points[other]>=2
    s.message=(side?'對手得分':'你得分')+'・'+reason
    if(game){
      s.games[side]++;s.points=[0,0];s.server=1-s.server
      s.message=side?'對手拿下一局':'你拿下一局'
      if(s.games[side]>=s.gamesToWin){s.winner=side;s.pointEnd.final=true;s.tacticalBuff=null;s.tacticalBuffs={};s.tacticalCooldowns={};s.tacticalFlash=null;s.message=side?'惜敗':'比賽勝利'}
      else{
        s.emergency=newEmergency();
        if(s.games[0]===s.gamesToWin-1&&s.games[1]===s.games[0]){s.tiebreak=true;tbServer=s.server}
      }
    }else if(s.tiebreak) s.server=(tbServer+Math.ceil((s.points[0]+s.points[1])/2))%2
    else if(s.points[0]===s.points[1]&&s.points[0]>=3)s.message='平分 DEUCE'
    s.pointLabels=scoreLabels(s.points,s.tiebreak)
    wait=game?2.05:1.48;
    const end=s.pointEnd;end.duration=end.final?end.ballDuration+(s.cinematics?2.6:1.15):Math.max(wait,end.ballDuration);
    emit('point',{side,reason})
    if(game)emit('game',{side})
    // Match event is emitted only after the final physical outcome and reaction.
  }
  function fault(reason){
    if(f.serve&&!s.secondServe){
      clearIncomingEffects();s.rescueMotion=null;s.phase='point';s.volleyLanding=null;s.smashCue=null;s.highLob=null;s.armed=null;s.skillTarget=null;s.message='發球失誤・準備第二發';s.secondServe=true
      s.pointEnd=makePointEnd({reason,physical:reason,ball:s.ball,side:1-f.side,flight:f,sample:flightPosition,court:s.court});s.pointEnd.duration=Math.max(1.1,s.pointEnd.ballDuration);Object.assign(s.ball,terminalBall(s.pointEnd,0));
      s.canHit=false;s.incoming=false;s.timeToHit=null;s.contact=null;s.ball.visible=true;s.ball.skill=null;s.effect=null;f=null;wait=1.1
      emit('fault',{side:s.server,reason})
    }else award(1-f.side,f.serve?'雙誤':reason,reason)
  }
  // Predict the first legally hittable point of the actual incoming flight
  // from the player's current position, using the same contact test as physics.
  function flightPosition(age,free=false,flight=f){
    const f=flight;
    const t=Math.min(1,age/f.duration),p=flightProgress(t),u=Math.min(2,Math.max(0,(age-f.duration)/f.after)),r=reboundProgress(u)
    // Use a zero displacement and zero lateral velocity envelope at both ends.
    const snake=f.snake*Math.sin(4*Math.PI*p)*Math.sin(Math.PI*p)+(f.snap||0)*Math.sin(Math.PI*p)**3*Math.tanh((p-.68)*10)
    const lateral=f.aroundPost?aroundPostX(f.aroundPost,p):f.start.x*(1-p)+f.x*p+4*f.bend*p*(1-p)+snake;
    const arcY=f.aroundPost?aroundPostY(t,f.net,f.start.y,BALL_RADIUS):f.start.y*(1-t)+BALL_RADIUS*t+4*f.lift*t*(1-t);
    const kick=f.windKick,extra=kick?-Math.expm1(-u*f.after/kick.decay)*kick.decay:0;
    const b={x:lateral+(kick?.baseX??(f.endX-f.x))*r+(kick?.vx??0)*extra,
      z:f.start.z*(1-p)+f.z*p+(kick?.baseZ??(f.endZ-f.z))*r+(kick?.vz??0)*extra,
      y:t===1&&(u===0||u>=2-1e-9)?BALL_RADIUS:Math.max(BALL_RADIUS,arcY+(f.height-BALL_RADIUS)*u*(2-u))}
    // A low, missed ball may reach the arena's padded barrier after
    // its first bounce; it reflects rather than penetrating the wall.
    if(u>0&&b.y<1.5+BALL_RADIUS){
      const x=10.41-BALL_RADIUS,z=18.41-BALL_RADIUS;
      if(Math.abs(b.x)>x)b.x=Math.sign(b.x)*(x-(Math.abs(b.x)-x)*.28);
      if(Math.abs(b.z)>z)b.z=Math.sign(b.z)*(z-(Math.abs(b.z)-z)*.28);
    }
    if(free||f.side!==1||!s.taiChi||age<=f.attractStart)return b;
    return taiChiBall(b,age,f,s.taiChi,f.taiOrigin);
  }
  function blockedAtNet(flight){
    const b=flightPosition(flight.net*flight.duration,true,flight);
    const clearPost=flight.aroundPost&&Math.abs(b.x)>NET_POST_X+.22+BALL_RADIUS;
    // Preserve existing fault behavior for other shots and failed snake attempts.
    return !clearPost&&b.y<.95;
  }
  function prepareTaiChiFlight(){
    if(!s.taiChi||f?.side!==1)return;
    const {start,end}=taiChiCatchWindow(f);
    f.attractStart=start;f.taiContact=end;
    f.taiOrigin=flightPosition(start,true);
    s.contact=flightPosition(end);
  }
  function contactKind(b,age,bounced,a=s.player){
    const near=Math.hypot(a.x-b.x,(a.z-b.z)*1.10),window=.13+.025*s.stats.speed
    const inFront=b.z>.3&&b.z<=a.z+.25&&b.y<=2.68;
    const high=b.y>=1.88&&inFront;
    const air=high&&(!f.serve&&!bounced||bounced&&(!f.serve||skillBook[s.armed]?.stroke==='smash'||skillBook[s.armed]?.allCourt))?'smash':
      !f.serve&&!bounced&&inFront&&b.y>=.55&&b.y<1.88?'volley':null
    const dist=Math.hypot(a.x-b.x,a.z-b.z,(b.y-(air==='smash'?2.25:1.28))*.92)
    if(air&&dist<=Math.min(s.hitRadius,air==='smash'?1.96:1.85))return air
    if(bounced&&near<=s.hitRadius&&b.y>=.16&&b.y<=2.22&&age>=f.contact-window)return 'ground'
    return null
  }
  // Teleport only to the actual ball, and only when it can legally be struck.
  // No movement prediction or running budget is used for this skill.
  function superCounterFoot(side,b){
    if(!f.netChecked||!isFirstLandingIn(f.x,f.z,f.serve)||f.serve&&!f.bounced)return null;
    const sign=side?-1:1,q={...b,z:b.z*sign};
    if(q.z<.55)return null;
    const foot={x:clamp(q.x-.48,-6,6),z:clamp(q.z+.66,2.5,14)};
    const kind=contactKind(q,f.age,f.bounced,foot);
    return kind?{x:foot.x,z:foot.z*sign,kind}:null;
  }
  function teleportCounter(side,foot,b){
    const a=pair()[side],from={x:a.x,z:a.z};
    a.x=foot.x;a.z=foot.z;a.moving=false;a.swing=null;
    if(!side)moveX=moveZ=0;
    emit('counterTeleport',{side,skill:'superCounter',from,to:{x:a.x,z:a.z},contact:{x:b.x,y:b.y,z:b.z}});
  }
  function rescueCandidate(dt){
    if(s.phase!=='rally'||!f?.bounced||f.side!==1||returnSkillSealed(0)||!s.rescueEquipped||s.rescueMotion||s.taiChi||
       !s.emergency.rescue||s.player.swing?.kind==='rescue')return null;
    return findRescue({flight:f,position:flightPosition,dt});
  }
  function emergencyStatus(key){
    if(!Object.hasOwn(EMERGENCY_SKILLS,key))return '未知技能';
    if(!s.emergencyUnlocked.includes(key))return '尚未學習秘傳書';
    if(!s.emergency[key])return '本局已用完';
    if(returnSkillSealed(0))return '銀月封技・僅普通回球';
    if(key==='rescue')return '裝備後自動觸發';
    if(!(s.phase==='rally'||s.phase==='serve'&&!serveHit))return '比賽中使用';
    if(s.taiChi)return '太極運勁中';
    if(s.player.swing?.kind==='rescue')return '救球落地中';
    if(s.charge<100)return '需滿星能';

    return '';
  }
  function activateEmergency(key){
    if(emergencyStatus(key))return false;
    return startEmergency(key);
  }
  function rescueStatus(){
    if(!s.rescueEquipped)return '未裝備';
    if(s.rescueMotion)return '飛撲中';
    if(!s.emergency.rescue)return '已用完';
    if(returnSkillSealed(0))return '銀月封技';
    if(s.taiChi)return '太極中';
    return '已啟用';
  }
  function startEmergency(key,plan){
    // Reserve the action, not the resources. Wrong-side faults, point
    // awards and cancelled plays can now drop it without any refunds.
    s.armed=null;s.skillTarget=null;aimUntil=null;s.aimFocus=null;aimHit=null;
    moveX=moveZ=0;s.player.moving=false;
    if(key==='taichi'){
      s.taiChi={x:s.player.x,z:s.player.z,age:0,counted:false};prepareTaiChiFlight();
      s.player.swing={kind:'taichiHold',side:'taichiHold',progress:0,skill:null,hold:true};
      s.message='太極・本分原地運勁';
    }else{
      s.rescueMotion={counted:false,age:0,duration:T_STROKE.rescue*STRIKE_AT.rescue,from:{x:s.player.x,z:s.player.z},startAge:f.age,...plan};
      // plan.age is the future flight contact, not the film age.
      s.rescueMotion.contactAge=plan.age;s.rescueMotion.age=0;
      const dx=plan.foot.x-s.player.x,dz=plan.foot.z-s.player.z,d=Math.hypot(dx,dz)||1;s.rescueMotion.travel=[dx/d,dz/d];
      const [vx,vz]=s.rescueMotion.travel,foot=plan.foot;
      const roomX=vx>1e-8?(6-foot.x)/vx:vx< -1e-8?(-6-foot.x)/vx:Infinity;
      const roomZ=vz>1e-8?(14-foot.z)/vz:vz< -1e-8?(2.5-foot.z)/vz:Infinity;
      s.rescueMotion.carryDistance=Math.max(0,Math.min(1.13,roomX,roomZ));
      s.phase='rescue';s.message='自動飛撲救球';
      s.player.swing={kind:'rescue',side:'rescue',progress:0,skill:null,travel:s.rescueMotion.travel,carryDistance:s.rescueMotion.carryDistance};
      s.opponent.moving=false;
    }
    const filmed=key==='rescue'&&s.cinematics;
    emit('emergency',{side:0,skill:key,uses:s.emergency[key],automatic:key==='rescue',filmed});
    if(filmed)beginEmergencyFilm('rescue',s.rescueMotion.contact,s.rescueMotion.startAge,s.rescueMotion.contactAge);
    return true;
  }
  const SPECIAL_FILM_DURATION=2.6,EMERGENCY_IMPACT=1.56;
  function featureFilm(cine,data){
    filmHit=data;s.phase='cinematic';s.canHit=false;
    s.cinematic={age:0,duration:SPECIAL_FILM_DURATION,side:0,...cine};
    s.player.moving=s.opponent.moving=false;moveX=moveZ=0;
    emit('cinematic',s.cinematic);
  }
  function emergencyStrike(key,contact){
    const a=s.player,action=key==='rescue'?s.rescueMotion:s.taiChi;
    const holdPhase=key==='taichi'?(a.swing?.holdPhase??(s.taiChi.age%2.4)/2.4):null;
    const shot=key==='rescue'?{aim:0,power:.66,kind:'lob',emergency:key}:{...playerShot(false,0),kind:'drive',emergency:key};
    const direction=unit(shot.aim*3.82-contact.x,key==='rescue'?2:.6,-8);
    const strike={side:0,shot,serve:false,skill:null,stroke:key,contact,countered:null};
    const plan=planFlight(strike);
    return {strike:{...strike,plan},action,key,contact,direction,holdPhase,travel:action.travel,carryDistance:action.carryDistance,firstUse:!action.counted,committed:false};
  }
  function beginEmergencyFilm(key,contact,startAge,contactAge){
    const data=emergencyStrike(key,contact),{action,direction,holdPhase,travel,carryDistance,strike}=data;
    const sample=(n,get)=>Array.from({length:n+1},(_,i)=>get(i/n));
    const ballIn=sample(48,t=>t===1?contact:flightPosition(startAge+(contactAge-startAge)*t));
    const ballOut=sample(24,t=>t===0?contact:flightPosition(t*.26,true,strike.plan.flight));
    featureFilm({feature:'emergency',skill:key,stroke:key,impactTime:EMERGENCY_IMPACT,from:action.from??{x:s.player.x,z:s.player.z},
      foot:action.foot,travel,carryDistance,holdPhase,contact,direction,ballIn,ballOut},{...data,feature:'emergency'});
  }
  function commitEmergency(data,filmed=false){
    if(data.committed)return;
    const {action,key,contact,strike}=data;
    data.committed=true;
    if(data.firstUse){
      action.counted=true;
      s.emergency[key]--;
      s.charge=0;
    }
    // Only a completed simulated racket contact consumes resources.
    const incoming=f?.skill??null,cost=returnStaminaCost(s.rally,incoming,null,s.specialReceiveStreak[0],f?.growthRank,!!f?.arrayDrain);
    if(f?.arrayDrain){
      const arrayDrainAmount=applyArrayStaminaDrain(0);emit('arrayDrain',{side:0,arrayDrainAmount});
    }else s.stamina[0]=spendStamina(0,cost);
    s.specialReceiveStreak[0]=incoming?s.specialReceiveStreak[0]+1:0;idle[0]=0;
    if(filmed){
      const {flight}=strike.plan,speed=Math.round(Math.hypot(flight.x-contact.x,flight.z-contact.z)*3.6/flight.duration*1.49);
      emit('emergencyImpact',{side:0,skill:key,stroke:key,contact,x:contact.x,z:contact.z,rally:s.rally+1,speed});
    }
  }
  function finishEmergency(data,filmed=false){
    const {key,action,contact,direction,holdPhase,travel,carryDistance,strike,firstUse}=data,a=s.player;
    commitEmergency(data,filmed);
    if(filmed&&key==='rescue'){
      // The film already shows the landing roll; resume at its exact ending mark.
      a.x=clamp(action.foot.x+travel[0]*carryDistance,-6,6);a.z=clamp(action.foot.z+travel[1]*carryDistance,2.5,14);a.swing=null;
    }else if(!filmed){
      swing(a,key,0,contact,direction);
      if(travel){a.swing.travel=travel;a.swing.carryDistance=carryDistance;}
      if(holdPhase!==null)a.swing.holdPhase=holdPhase;
    }else{
      const pose=holdPhase??0;
      s.taiChi.age=(pose+(1-STRIKE_AT.taichi)*T_STROKE.taichi/T_STROKE.taichiHold)*T_STROKE.taichiHold;
      a.swing={kind:'taichiHold',side:'taichiHold',progress:(s.taiChi.age%2.4)/2.4,hold:true};
    }
    Object.assign(s.ball,contact);
    launch({...strike,afterFilm:filmed});
    s.emergencyFX={skill:key,age:filmed?.40:0,duration:.85,contact};
    emit('emergencyHit',{side:0,skill:key,contact,firstUse,uses:s.emergency[key]});
  }
  function forceEmergencyReturn(key){
    const contact={x:s.ball.x,y:s.ball.y,z:s.ball.z};
    if(key==='taichi'&&s.cinematics&&!s.taiChi.counted){
      beginEmergencyFilm(key,contact,Math.min(f.age,Math.max(f.attractStart,f.age-.65)),f.age);
    }else finishEmergency(emergencyStrike(key,contact));
  }
  const playerLob=()=>s.phase==='rally'&&f?.side===1&&f.highLob&&s.highLob?.receiver===0;
  const queuedLobSmash=()=>playerLob()&&skillBook[s.armed]?.stroke==='smash'&&s.charge>=s.skillCosts[s.armed];
  function serveLock(side){
    if(s.phase==='match'||s.pointEnd?.final||side===s.server)return null;
    return (s.server===0?CHAMPION_RACKETS[s.racketId]:cfg.aiSkills?CHAMPION_SERVES[aiProfile.serve]:null)?.serveLock??null;
  }
  function returnSkillSealed(side){return Boolean(f?.returnSeal&&f.side!==side)}
  function skillBanned(key,side){
    const kind=serveLock(side),spec=MATCH_SKILLS[key];
    if(spec&&returnSkillSealed(side))return true;
    return Boolean(spec&&(kind==='volley'?spec.stroke==='volley':kind==='baseline'&&!spec.zone&&!spec.allCourt));
  }
  function counterSource(side){
    if(!f||f.side===side||!canMirrorShot(f.skill)||skillBanned('superCounter',side)||skillBanned(f.skill,side)||
       blockedAtNet(f)||!isFirstLandingIn(f.x,f.z,f.serve))return null;
    return f.skill;
  }
  function skillStatus(key){
    const spec=skillBook[key]
    if(!spec)return '未裝備'
    if(s.taiChi||s.phase==='rescue'||s.player.swing?.kind==='rescue')return '特殊救援中'
    if(spec.tactical){
      if(!s.tacticalSkills.includes(key))return '未裝備';
      if(!['rally','serve','point'].includes(s.phase)||s.pointEnd?.final||serveHit)return '暫不可施放';
      if(s.tacticalBuffs[key])return '強化中 '+Math.ceil(s.tacticalBuffs[key].remaining)+'s';
      const cooldown=s.tacticalCooldowns[key]??0;
      if(cooldown>0)return '冷卻 '+Math.ceil(cooldown)+'s';
      if(s.charge<s.skillCosts[key])return '星能不足';
      return '';
    }
    if(spec.racket){
      if(s.racketSkill!==key)return '未裝備'
      if(s.phase!=='serve'||s.server!==0)return '僅己方發球'
      if(serveHit)return '正在拋球'
      if(s.charge<s.skillCosts[key])return '星能不足'
    }else{
      if(!s.loadout.includes(key))return '未裝備'
      if(returnSkillSealed(0))return '銀月封技・僅普通回球';
      if(skillBanned(key,0))return serveLockLabel(serveLock(0))+'封鎖中';
      if(s.pointEnd?.final||s.phase==='cinematic'||s.phase==='counter'||s.phase==='damage'||s.phase==='aim'||s.phase==='match')return '演出／比賽結束'
      if(s.charge<s.skillCosts[key])return '星能不足'
      if(spec.stroke==='smash'&&playerLob()&&!targetForSkill(key))return '無扣殺機會'
    }
    return ''
  }
  function canArmSkill(key){return !skillStatus(key)}
  // A skill must be affordable to queue and is checked again at contact.
  // Zone and shot type still apply only at execution.
  function canRelease(key,stroke,aim=false){
    const spec=skillBook[key]
    if(!spec||spec.tactical||skillBanned(key,0)||s.charge<s.skillCosts[key])return false
    if(spec.racket)return s.racketSkill===key&&s.phase==='serve'&&s.server===0&&stroke==='serve'
    if(!s.loadout.includes(key)||(s.phase!=='rally'&&!(aim&&s.phase==='aim'))||!f||f.side!==1)return false
    if(key==='superCounter'&&!counterSource(0))return false;
    if(spec.allCourt)return stroke==='ground'||stroke==='volley'||stroke==='smash';
    if(spec.zone==='net'){
      if(stroke!==spec.stroke||!strokeZone(stroke,s.player.z))return false;
      return stroke==='smash'?(!f.serve||f.bounced):!f.serve&&!f.bounced;
    }
    return s.player.z>=NET_ZONE&&stroke==='ground'
  }
  // Compute a reachable foot position on the predicted flight. Only a queued
  // skill supplies movement assistance; manual joystick input always overrides.
  function liveWindClone(side){
    if(!f||f.side===side||f.serve||f.bounced||!f.netChecked||f.windCloneDenied||missed||!isFirstLandingIn(f.x,f.z))return null;
    return windVolleyCloneFoot(s.ball,side);
  }
  function targetForSkill(key){
    if(key==='windVolley'||key==='superCounter')return null;
    const spec=skillBook[key]
    if(!spec||spec.racket||spec.tactical||skillBanned(key,0)||!f||s.phase!=='rally'||f.side!==1||missed||s.charge<s.skillCosts[key])return null
    const all=spec.allCourt,net=spec.zone==='net',want=net?spec.stroke:'ground',volley=want==='volley',smash=want==='smash'
    if(volley&&(f.serve||f.bounced))return null
    const a=s.player
    const end=volley?f.duration:f.duration+2*f.after
    const first=Math.max(f.age,(net||all)?(f.serve?f.duration:f.net*f.duration):f.contact-(.13+.025*s.stats.speed))
    if(!f.netChecked&&blockedAtNet(f))return null
    const validBounce=isFirstLandingIn(f.x,f.z,f.serve);if(!net&&!all&&!validBounce)return null
    let best=null
    for(let age=first;age<end;age+=1/120){
      if(age>=f.duration&&!validBounce)break;
      const b=flightPosition(age)
      const p={x:clamp(b.x+(b.x<a.x?.38:-.38),-6,6),z:clamp(b.z+.48,all||volley||smash?2.5:NET_ZONE,volley?NET_ZONE-.10:14)}
      const lobSmash=smash&&playerLob();
      // Do not require reaching the ideal swing spot when the ball already
      // passes inside the athlete's actual overhead reach.
      const near=lobSmash?{x:clamp(a.x,p.x-.72,p.x+.72),z:clamp(Math.max(a.z,b.z-.15),2.5,14)}:null;
      for(const foot of near?[a,near,p]:[p]){
        const actual=contactKind(b,age,age>=f.duration,foot);
        if(all?!actual:actual!==want)continue;
        const distance=Math.hypot(foot.x-a.x,foot.z-a.z)
        const speed=runningSpeed()*(a.swing?.progress<.76?.78:1);
        const budget=Math.max(0,age-f.age)*speed*(lobSmash?.98:.85)+(lobSmash?.055:.35);
        if(distance>budget)continue;
        const cost=distance+(age-f.age)*.55
        if(!best||cost<best.cost)best={x:foot.x,z:foot.z,kind:actual,y:b.y,age,cost}
      }
      if(lobSmash&&best&&best.cost<=(age-f.age)*.55+1e-8)break;
    }
    return best?{x:best.x,z:best.z,y:best.y,kind:best.kind,age:best.age}:null
  }
  function skillReadiness(key){
    if(s.charge<s.skillCosts[key])return '集氣中'
    if(s.armed===key){
      if(key==='superCounter')return counterSource(0)?'瞬移反擊預備':'等待對手技能球';
      if(key==='windVolley')return '影分身預備';
      if(s.skillTarget)return '追球施放'
      if(s.phase==='serve')return skillBook[key]?.racket?'發球預備':'預備下一球'
      return '等待合適球路'
    }
    return ''
  }
  function armSkill(key){
    if(!canArmSkill(key))return false
    if(skillBook[key].tactical){
      const spec=skillBook[key],rank=s.ranks[key]||0,duration=spec.duration+rank;
      s.charge-=s.skillCosts[key];
      s.tacticalBuff=s.tacticalBuffs[key]={key,duration,remaining:duration,side:0,rank,multiplier:spec.multiplier,rate:tacticalRate(key,spec.rate,rank)};
      s.tacticalFlash={key,age:0,duration:2.6,side:0};
      s.tacticalCooldowns[key]=duration+5;
      emit('tactical',{side:0,key,skill:key,duration,multiplier:spec.multiplier,filmed:s.cinematics});
      if(s.cinematics)featureFilm({feature:'tactical',skill:key,rank,from:{x:s.player.x,z:s.player.z},impactTime:EMERGENCY_IMPACT},
        {feature:'tactical',key,resumePhase:s.phase,resumeCanHit:s.canHit});
      return true
    }
    s.skill=key
    s.armed=key===s.armed?null:key
    s.skillTarget=s.armed?targetForSkill(s.armed):null
    if(queuedLobSmash())aimUntil=null;
    emit('armed',{side:0,skill:s.armed});return true
  }
  function setRacketLevel(level){s.racketLevel=cfg.racketLevel=novaLevel(level)}
  function setStats(stats={},ranks={},racketPowerRank=cfg.racketPowerRank,racketLevel=cfg.racketLevel){
    setRacketLevel(racketLevel);
    s.racketPowerRank=cfg.racketPowerRank=growthRank(racketPowerRank);
    cfg.stats={...cfg.stats,...stats};cfg.ranks={...cfg.ranks,...ranks}
    s.stats=Object.fromEntries(Object.keys(BASE_STATS).map(k=>[k,limit(cfg.stats[k],k==='power'?13:k==='accuracy'||k==='stability'?5:12)]))
    s.ranks=Object.fromEntries(skillKeys.map(k=>[k,limit(cfg.ranks[k],3)]))
    s.skillCosts=Object.fromEntries(Object.entries(skillBook).map(([k,v])=>[k,skillEnergyCost(v,s.ranks[k])]))
    s.hitRadius=(cfg.difficulty==='easy'?1.88:cfg.difficulty==='hard'?1.49:1.70)+(.035*Math.min(s.stats.range,8)+.022*Math.max(0,s.stats.range-8))
    s.moveSpeed=(cfg.difficulty==='easy'?8.45:7.9)+(.48*Math.min(s.stats.agility,8)+.22*Math.max(0,s.stats.agility-8))
    if(s.armed&&skillBook[s.armed]?.racket&&s.charge<s.skillCosts[s.armed])s.armed=null
  }
  function setShot(kind){
    if(!['drive','slice','lob','topspin'].includes(kind))return false
    shotKind=kind;return true
  }
  function playerShot(serving=false, reach=0){
    const weak=s.opponent.x>.38?-1:s.opponent.x<-.38?1:(s.rally%4<2?-1:1)
    const aim=Math.abs(moveX)>.24?moveX*.84+weak*.14:weak*.75
    s.aim=aim
    const power=serving?.78:clamp(.98-.21*reach/s.hitRadius,.66,1)
    return {aim,power,kind:shotKind}
  }
  function serve(){
    if(s.phase!=='serve'||s.server!==0||serveHit)return false
    hit(0,playerShot(true),true);return true
  }
  // Legacy entry point can start serve, but never performs a rally strike.
  function swipe(){return serve()}
  function setMove(x=0,z=0){
    if(!Number.isFinite(x)||!Number.isFinite(z)){x=0;z=0}
    const r=Math.hypot(x,z)
    const scale=r<.055?0:1/Math.max(1,r)
    moveX=x*scale;moveZ=z*scale
    if(scale)serve()
  }
  const runningSpeed=()=>s.moveSpeed*(s.tacticalBuffs.speedSurge?.multiplier??1)*speedForStatus(s.athleteStatus[0]);
  function movePlayer(dt){
    const a=s.player;if(s.taiChi||a.swing?.kind==='rescue'){a.moving=false;return}
    const speed=runningSpeed()*(a.swing?.progress<.76?.78:1)
    let vx=moveX,vz=moveZ
    const netPrep=s.armed&&s.armed!=='windVolley'&&skillBook[s.armed]?.zone==='net'&&f?.side===0&&s.charge>=s.skillCosts[s.armed]?{x:0,z:skillBook[s.armed].stroke==='smash'?9.10:7.3}:null
    const goal=s.skillTarget||netPrep
    if(Math.hypot(vx,vz)<.055&&goal){
      const dx=goal.x-a.x,dz=goal.z-a.z,d=Math.hypot(dx,dz),factor=Math.min(1,d/(speed*dt||1))
      if(d>.06){vx=dx/d*factor;vz=dz/d*factor}
    }
    const targetX=clamp(a.x+vx*speed*dt,-6,6)
    const targetZ=clamp(a.z+vz*speed*dt,2.5,14)
    a.moving=Math.hypot(targetX-a.x,targetZ-a.z)>1e-5
    a.x=targetX;a.z=targetZ
  }
  function projectedAim(){
    if(!f||s.phase!=='rally'||f.side!==1||s.taiChi||s.player.swing?.kind==='rescue')return null
    if(!f.netChecked&&blockedAtNet(f))return null
    const validBounce=isFirstLandingIn(f.x,f.z,f.serve)
    const shadow=s.armed==='windVolley'&&s.charge>=s.skillCosts.windVolley&&!f.serve&&!f.windCloneDenied&&validBounce;
    for(let sec=0;sec<=.42;sec+=1/120){
      const age=f.age+sec
      if(age>=f.duration+2*f.after)break
      const bounced=f.bounced||age>=f.duration
      if(bounced&&!validBounce)break
      const a={
        x:clamp(s.player.x+moveX*runningSpeed()*sec,-6,6),
        z:clamp(s.player.z+moveZ*runningSpeed()*sec,2.5,14)
      }
      const b=flightPosition(age),kind=contactKind(b,age,bounced,a)
      if(shadow&&!bounced&&windVolleyCloneFoot(b,0))return {kind:'volley',contact:b};
      if(kind)return {kind,contact:b}
    }
    return null
  }
  function canRequestAim(){return !(queuedLobSmash()&&s.skillTarget)&&!!projectedAim()}
  function requestAim(){
    if(aimUntil!==null&&f&&aimUntil>=f.age&&s.phase==='rally'&&f.side===1)return true
    if(!canRequestAim())return false
    aimUntil=f.age+.46
    return true
  }
  function beginAim(shot,kind,clone=null){
    const {x,y,z}=s.ball,contact={x,y,z}
    const stroke=kind==='ground'?(x>=s.player.x?'fore':'back'):kind
    const targetZ=stroke==='smash'?-10.35:stroke==='volley'?-8.6:-10.5
    s.aimFocus={x:shot.aim*3.6,z:targetZ,age:0,duration:3,stroke,contact}
    aimHit={shot,stroke:kind==='ground'?null:kind,clone}
    aimUntil=null;s.skillTarget=null
    s.phase='aim';s.message='瞄準球路';if(aimAvailableSkills().length>1)s.aimFocus.duration=4.2
    s.player.moving=false;s.opponent.moving=false
    if(clone)s.player.swing=null;else swing(s.player,stroke,.045,contact,unit(shot.aim*3.6-x,.5,targetZ-z))
    emit('aimStart',{...s.aimFocus})
  }
  function setAimTarget(x,z){
    const a=s.aimFocus
    if(s.phase!=='aim'||!a||!Number.isFinite(x)||!Number.isFinite(z))return false
    a.x=clamp(x,-3.8,3.8);a.z=clamp(z,-11.35,-2.2)
    if(s.player.swing)s.player.swing.direction=unit(a.x-a.contact.x,.55,a.z-a.contact.z)
    return true
  }
  function aimAvailableSkills(){
    if(s.phase!=='aim'||!aimHit)return [];
    if(aimHit.clone)return !skillBanned('windVolley',0)&&s.loadout.includes('windVolley')&&s.charge>=s.skillCosts.windVolley?['windVolley']:[];
    return s.loadout.filter(k=>k&&canRelease(k,aimHit.stroke||'ground',true));
  }
  function aimAvailableSkill(){return aimAvailableSkills()[0]||null}
  function commitAim(skill=null){
    if(skill!==null&&!aimAvailableSkills().includes(skill))return false
    if(s.phase!=='aim'||!aimHit)return false
    const {x,z}=s.aimFocus,{shot,stroke,clone}=aimHit
    s.aimFocus=null;aimHit=null;s.phase='rally'
    if(skill)s.armed=skill
    hit(0,{...shot,aim:x/3.82,target:{x,z}},false,stroke,clone)
    emit('aimEnd',{x,z})
    return true
  }
  function controlStats(side){return side?{accuracy:cfg.difficulty==='hard'?4:cfg.difficulty==='normal'?2:0,stability:cfg.difficulty==='hard'?3:cfg.difficulty==='normal'?2:0}:s.stats}
  function applyArrayStaminaDrain(side){
    const amount=Math.min(s.stamina[side],ARRAY_STAMINA_DRAIN);
    s.stamina[side]=Math.max(0,s.stamina[side]-amount);
    s.arrayFatigue[side]=true;
    s.arrayRecover[side]=s.stamina[side]===0?ARRAY_STAMINA_HOLD:0;
    idle[side]=0;
    return amount;
  }
  // Ordinary exhaustion still refills under the original rule. The signature
  // drain cannot be bypassed by running, by hitting, or by starting a new point.
  function spendStamina(side,cost){
    const remaining=s.stamina[side]-cost;
    return remaining>0?remaining:s.arrayFatigue[side]?0:100;
  }
  function staminaReturn(side,ownSkill,contact,stroke,stackedOutcome=undefined){
    const incoming=f?.skill||null,impact=(SPECIAL_EFFORT[incoming]||0)*(ownSkill==='superCounter'?.5:1)
    const previousSpecials=s.specialReceiveStreak[side]
    const cost=returnStaminaCost(s.rally,incoming,ownSkill,previousSpecials,f?.growthRank,!!f?.arrayDrain)
    s.specialReceiveStreak[side]=incoming?previousSpecials+1:0
    const before=s.stamina[side],reserve=Math.max(0,before-cost),depleted=reserve===0
    const stability=controlStats(side).stability;const risk=fatigueRisk(before,cost,stability)
    // String breaks are only possible on harder balls. A very tired player
    // can drop the racket without a special ball. Failures are transient.
    const signature=f?.signatureDamage,quake=signature?.kind==='drop'?signature.chance:0;
    // Earth effects replace the incidental damage bands for this contact:
    // one deterministic probability for disarm, independent of stamina.
    const power=f?.tacticalPressure;
    const crown=f?.crownDamage;
    const strings=stackedOutcome!==undefined?0:(crown?crown.strings/100:quake?0:signature?.kind==='strings'?signature.chance:incidentalBreak(incoming,f?.growthRank,reserve,impact)?.chance??0)+(power?.strings??0)/100;
    const drop=stackedOutcome!==undefined?0:(crown?crown.drop/100:quake||(reserve<=12?.008+.022*(1-reserve/12):0))+(power?.drop??0)/100;
    const threshold=strings+drop,rolled=risk>0||threshold>0,roll=rolled?cfg.random():1;
    const damageKind=stackedOutcome==='strings'||stackedOutcome==='drop'?stackedOutcome:roll<strings?'strings':roll<threshold?'drop':null;
    const seismic=quake>0&&damageKind==='drop';
    const fireBreak=signature?.kind==='strings'&&damageKind==='strings';
    const failed=!!damageKind||roll<risk+threshold;
    const arrayHit=!!f?.arrayDrain;
    const arrayDrainAmount=arrayHit?applyArrayStaminaDrain(side):0;
    if(!arrayHit)s.stamina[side]=spendStamina(side,cost);
    s.fatigueRisk[side]=fatigueRisk(s.stamina[side],RETURN_COST,stability);idle[side]=0
    emit('fatigue',{side,cost,before,after:s.stamina[side],reserve,depleted,arrayDrain:arrayHit,arrayDrainAmount,recovered:depleted&&!s.arrayFatigue[side],bonusDrain:incoming==='moonLob'?Math.min(before,moonDrain(f?.growthRank)):0,missed:failed,risk,skill:incoming,rally:s.rally,specialStreak:s.specialReceiveStreak[side]})
    // On a legal contact the fatigue band used to award immediately. Reuse
    // the rig's grip release + ballistic deflection without another RNG draw.
    if(failed){
      const fatigue=!seismic&&(!damageKind||(damageKind==='drop'&&!power?.drop&&!crown&&stackedOutcome!=='drop'));
      if(!damageKind)emit('miss',{side,reason:'fatigue',skill:incoming,contact,cinematic:s.cinematics})
      const kind=damageKind||'drop'

      s.damage={kind,fatigue,seismic,fireBreak,side,age:0,duration:2.6,contact:{...contact},skill:incoming,stroke,motion:damageBallMotion(contact,side,s.court)}
      s.phase='damage';s.message=seismic?'岩震衝擊・球拍脫手':fatigue?'體力不足・球拍脫手':kind==='drop'?'球拍脫手':'球拍斷線'
      s.player.moving=false;s.opponent.moving=false;s.canHit=false;s.incoming=false;s.timeToHit=null
      emit('damage',{kind,fatigue,seismic,fireBreak,side,age:0,duration:2.6,contact:{...contact},skill:incoming,stroke,cinematic:s.cinematics})
      if(!s.cinematics)skipDamage()
    }
    return {ok:!failed,reserve,roll,rolled,threshold:risk+threshold}
  }
  function skipDamage(){
    if(s.phase!=='damage'||!s.damage)return false
    const ended=s.damage;s.damage=null
    const moved=sampleMotion(ended.motion,Math.max(0,ended.age-DAMAGE_IMPACT));
    Object.assign(s.ball,{x:moved.x,y:moved.y,z:moved.z});
    award(1-ended.side,ended.seismic?'岩震衝擊・球拍脫手':ended.fatigue?'體力不足・球拍脫手':ended.kind==='drop'?'球拍脫手':'球拍斷線',ended.kind==='drop'?'球拍脫手':'球拍斷線',true,{x:moved.vx,y:moved.vy,z:moved.vz});
    const {motion,...event}=ended;emit('damageEnd',event)
    return true
  }
  function updateFatigueRisk(){
    for(let side=0;side<2;side++){
      const incoming=f&&side!==f.side?f.skill:null
      const queued=!side&&canRelease(s.armed,'ground')?s.armed:null
      s.fatigueRisk[side]=fatigueRisk(s.stamina[side],returnStaminaCost(s.rally,incoming,queued,s.specialReceiveStreak[side],f?.growthRank,!!incoming&&!!f?.arrayDrain),controlStats(side).stability)
    }
  }
  // Point-scoped passive; no animation or RNG controls its actual benefit.
  const copiedPassives=side=>side?s.opponentMirroredPassives:s.mirroredPassives;
  function championAvailable(kind,side=0){
    if(!side&&s.championPassive?.pattern===kind)return !s.championUsed;
    const reflected=copiedPassives(side)[kind];
    return !!(reflected&&!reflected.used);
  }
  function championPulse(kind,amount,side=0){
    if(!championAvailable(kind,side)||!(amount>0))return false;
    const {x,z}=pair()[side],equipped=!side&&s.championPassive?.pattern===kind;
    const reflected=copiedPassives(side)[kind];
    if(equipped)s.championUsed=true;
    else reflected.used=true;
    s.championFlash={key:equipped?s.racketId:reflected.key,pattern:kind,name:equipped?s.championPassive.name:reflected.passive.name,amount,x,z,age:0,duration:1.10};
    emit('championPassive',{...s.championFlash,side,reflected:!equipped});return true;
  }
  function recoverStationary(side,dt){
    if(s.arrayRecover[side]>0)return;
    idle[side]+=dt;
    if((side===1&&s.tacticalBuffs.staminaHex)||idle[side]<=RECOVERY_DELAY||s.stamina[side]>=100)return;
    const recovery=!s.arrayFatigue[side]&&s.stamina[side]<=65&&championPulse('ice',8,side)?8:0;
    s.stamina[side]=Math.min(100,s.stamina[side]+RECOVERY_RATE*dt+recovery);
    if(s.arrayFatigue[side]&&s.stamina[side]>=100)s.arrayFatigue[side]=false;
  }
  function recoverArrayDuringBreak(dt){
    for(const [side,a] of pair().entries()){
      if(!s.arrayFatigue[side])continue;
      if(a.moving||a.swing){idle[side]=0;continue}
      recoverStationary(side,dt);
    }
    if(s.arrayFatigue.some(Boolean))updateFatigueRisk();
  }
  function recoverStamina(dt,previous){
    for(const [side,a] of pair().entries()){
      if(s.arrayRecover[side]>0)continue;
      const distance=Math.hypot(a.x-previous[side].x,a.z-previous[side].z);
      const cost=runningStaminaCost(distance,dt);
      if(cost>0){
        const before=s.stamina[side];s.runSpent[side]+=cost;
        s.stamina[side]=spendStamina(side,cost);
        if(cost>=before&&!s.arrayFatigue[side])emit('runFatigue',{side,before,cost,after:100,depleted:true,recovered:true});
        idle[side]=0;continue;
      }
      if(a.moving||a.swing){idle[side]=0;continue}
      recoverStationary(side,dt);
    }
    updateFatigueRisk()
  }
  function aiReady(key){
    return cfg.aiSkills&&!skillBanned(key,1)&&globalTime>=aiSkillAt&&s.aiCharge>=skillEnergyCost(skillBook[key])
  }
  function chooseAiSkill(serve,airStroke){
    if(!cfg.aiSkills)return null
    if(serve)return !s.secondServe&&aiReady(aiProfile.serve)?aiProfile.serve:null
    if(counterSource(1)&&aiProfile.baseline.includes('superCounter')&&aiReady('superCounter'))return 'superCounter';
    if(airStroke){
      return (strokeZone(airStroke,-s.opponent.z)&&aiProfile.net.find(k=>skillBook[k].stroke===airStroke&&aiReady(k)))||null
    }
    if(s.opponent.z>-NET_ZONE)return null
    return aiProfile.baseline.map((_,i)=>aiProfile.baseline[(i+aiBaselineIndex)%aiProfile.baseline.length]).find(key=>key!=='superCounter'&&aiReady(key))||null
  }
  function aiAirContact(b,a){
    if(b.z>=-.35||b.z<a.z-.25||b.y<.55||b.y>2.68)return null
    const stroke=b.y>=1.88?'smash':'volley',height=stroke==='smash'?2.25:1.28
    if(!strokeZone(stroke,-a.z))return null;
    return Math.hypot(a.x-b.x,a.z-b.z,(b.y-height)*.92)<1.5?stroke:null
  }
  function planAirReply(){
    if(!cfg.aiSkills||f.serve)return null
    const a=s.opponent
    for(const key of (f.highLob?[...aiProfile.net.filter(k=>skillBook[k].stroke==='smash'),null,...aiProfile.net.filter(k=>skillBook[k].stroke!=='smash')]:aiProfile.net)){
      if(key&&!aiReady(key))continue
      const desired=key?skillBook[key].stroke:'smash'
      const start=Math.max(f.net*f.duration,cpu.delay+.10)
      for(let age=start;age<(desired==='smash'?f.duration+2*f.after:f.duration);age+=.033){
        if(age>=f.duration&&!isFirstLandingIn(f.x,f.z))break;
        const b=flightPosition(age),p={x:clamp(b.x+(b.x<a.x?.56:-.56),-6,6),z:clamp(b.z-.57,desired==='smash'?-14:-NET_ZONE+.08,-1.4)}
        if(aiAirContact(b,p)!==desired)continue
        if(Math.hypot(a.x-p.x,a.z-p.z)>(age-cpu.delay)*cpu.speed*.82)continue
        return {...p,stroke:desired,age}
      }
    }
    return null
  }
  function hit(side,shot,serve,airStroke,clone=null){
    if(!serve&&airStroke&&f?.netChecked&&!f.bounced)applyIncomingStatus(f,side);
    const a=pair()[side],incomingShot=!serve?f?.skill||null:null
    const intendedSkill=clone?'windVolley':side?chooseAiSkill(serve,airStroke):s.armed&&canRelease(s.armed,serve?'serve':airStroke||'ground')?s.armed:null
    // Use the rank recorded on the incoming flight, not the receiver's rank.
    // The roll is only reachable from an actual legal return attempt.
    const selectedSmash=!side&&airStroke==='smash'&&skillBook[intendedSkill]?.stroke==='smash';
    const cleanLobSmash=selectedSmash&&f?.highLob;
    const pressure=!serve&&!cleanLobSmash&&intendedSkill!=='superCounter'&&f?.side===1-side?lobPressure(f.skill,f.growthRank):null;
    const speedLob=!serve&&!cleanLobSmash&&f?.side===1-side?(f.tacticalPressure?.lob??0)/100:0;
    const novaLob=!serve&&!cleanLobSmash&&f?.side===1-side?(f.novaPressure?.lob??0)/100:0;
    const skillLob=pressure?.chance??0;
    const receive=!serve&&f?.side===1-side?f:null;
    const modifier=receive?.tacticalPressure;
    const unified=receive?.lawnRank!=null||!!(modifier&&(skillBook[receive?.skill]?.racket||receive?.novaPressure));
    let stackedOutcome;
    if(unified){
      if(Object.hasOwn(receive,'stackedOutcome'))stackedOutcome=receive.stackedOutcome;
      else{
        const signature=receive.signatureDamage,crown=receive.crownDamage,quake=signature?.kind==='drop';
        const reserve=Math.max(0,s.stamina[side]-returnStaminaCost(s.rally,incomingShot,intendedSkill,s.specialReceiveStreak[side],receive.growthRank,!!receive.arrayDrain));
        const impact=(SPECIAL_EFFORT[incomingShot]||0)*(intendedSkill==='superCounter'?.5:1);
        const strings=crown?crown.strings:quake?0:100*(signature?.kind==='strings'?signature.chance:incidentalBreak(incomingShot,receive.growthRank,reserve,impact)?.chance??0);
        const drop=crown?crown.drop:quake?100*signature.chance:0;
        const odds=receive.lawnRank!=null?lawnServe(receive.lawnRank,modifier,{allowLob:!cleanLobSmash}):capRacketOdds({
          strings:strings+(modifier?.strings??0),drop:drop+(modifier?.drop??0),
          lob:100*(novaLob+skillLob+speedLob),net:modifier?.net??0
        });
        stackedOutcome=receive.stackedOutcome=racketOutcome((cfg.effectRandom??cfg.random)(side,receive.skill||'novaPassive',odds.total/100),odds);
      }
    }
    const combinedLob=unified?0:novaLob+skillLob+speedLob;
    const lobRoll=combinedLob>0?(cfg.effectRandom??cfg.random)(side,novaLob?'novaPassive':pressure?f.skill:'speedSurge',combinedLob):1;
    const forcedBy=stackedOutcome==='lob'?(receive.lawnRank!=null?'racketLawnBlade':novaLob?'novaPassive':skillLob?f.skill:'speedSurge'):lobRoll<novaLob?'novaPassive':lobRoll<novaLob+skillLob?f.skill:lobRoll<combinedLob?'speedSurge':null;
    if(clone&&forcedBy){f.windCloneDenied=true;return;}
    const castSkill=forcedBy?null:intendedSkill;
    const brokenSignature=!returnSkillSealed(side)&&(!side||castSkill==='superCounter')&&canMirrorShot(incomingShot)?incomingShot:null;
    // A selected overhead uses its own pose and film, not the generic
    // signature-break animation. Do not play that film on a fallback either.
    const incoming=selectedSmash||queuedLobSmash()?null:brokenSignature;
    const copiedSkill=castSkill==='superCounter'?counterSource(side):null;
    const mirroredStroke=copiedSkill?f.animationStroke:null;
    const mirroredPassive=copiedSkill?CHAMPION_SERVES[copiedSkill]?.passive:null;
    const skill=copiedSkill||castSkill,copiedRank=copiedSkill?f.growthRank:null;
    s.canHit=false;s.incoming=false;s.timeToHit=null;s.contact=null
    s.skillTarget=null
    if(serve){
      const [dx,y,dz]=serveContact(skill),sign=side?-1:1
      Object.assign(s.ball,{x:a.x+dx*sign,z:a.z+dz*sign,y})
    }
    const stroke=serve?'serve':airStroke||((s.ball.x-a.x)*(side?-1:1)>=0?'fore':'back')
    const contact={x:s.ball.x,y:s.ball.y,z:s.ball.z}
    // Capture pre-refill effort, then decide execution once. During the film
    // the selected trajectory, accuracy roll and physical contact stay fixed.
    shot={...shot,executionReserve:s.stamina[side],racketStacked:unified,stackNet:stackedOutcome==='net'};
    if(!serve){
      const effort=staminaReturn(side,castSkill,contact,stroke,stackedOutcome);
      if(!effort.ok)return;
      shot.executionReserve=effort.reserve;
      const lobRisk=fatigueLobChance(effort.reserve,controlStats(side).stability);
      if(forcedBy)shot={...shot,kind:'lob',target:null,aim:clamp(shot.aim*.32,-.28,.28),power:.58,forcedLob:forcedBy};
      else if(!skill&&(stroke==='fore'||stroke==='back')&&lobRisk>0){
        const roll=effort.rolled?(effort.roll-effort.threshold)/Math.max(.001,1-effort.threshold):cfg.random();
        if(roll<lobRisk){shot={...shot,kind:'lob',target:null,aim:clamp(shot.aim*.35,-.32,.32),power:.66,fatigueLob:true};emit('fatigueLob',{side,reserve:effort.reserve,contact});}
      }
    }
    if(copiedSkill)shot={...shot,kind:f.kind};
    const plan=planFlight({side,shot,serve,skill,stroke,countered:incoming,contact,copiedRank,mirroredStroke,mirroredPassive});
    const animationStroke=mirroredStroke||stroke;
    const visualSkill=skill;
    const direction=plan.direction;
    if(!side&&skill)s.armed=null
    // Orientation hint remains usable during the pre-launch film.
    if(clone)a.swing=null;else swing(a,stroke,0,contact,direction)
    if(a.swing){a.swing.counter=!!incoming&&!copiedSkill&&!side;a.swing.skill=visualSkill;}
    const strike={side,shot,serve,skill,castSkill,copiedSkill,animationStroke,mirroredPassive,visualSkill,stroke,contact,clone,countered:incoming,counterCredit:brokenSignature,plan,starCost:castSkill?(side?skillEnergyCost(skillBook[castSkill]):s.skillCosts[castSkill]):0}
    if(skill){
      if(side){
        aiSkillAt=globalTime+aiProfile.cooldown
        if(aiProfile.baseline.includes(skill))aiBaselineIndex=(aiProfile.baseline.indexOf(skill)+1)%aiProfile.baseline.length
      }
      if(s.cinematics){
        filmHit=strike
        s.phase='cinematic';s.cinematic={age:0,duration:2.6,skill,castSkill,copiedSkill,animationStroke,side,stroke,contact,direction,clone,countered:incoming,rank:plan.flight.growthRank}
        s.message=skillBook[castSkill].name;emit('cinematic',{skill,castSkill,copiedSkill,side,duration:2.6,stroke,animationStroke,contact,direction,countered:incoming});return
      }
    }
    if(!side&&incoming&&!skill&&!forcedBy&&s.cinematics){
      counterHit=strike
      s.phase='counter';s.counter={age:0,duration:2.6,skill:incoming,side,stroke,contact,direction}
      s.message='破解對手絕招'
      s.player.moving=false;s.opponent.moving=false
      emit('counter',{...s.counter});return
    }
    if(serve&&cfg.animateServe){
      serveHit=strike
      s.serveMotion={side,stroke,contact,direction,skill,age:0,duration:skill?SERVE_PREP_TIME.signature:SERVE_PREP_TIME.regular}
      s.message='拋球準備發球'
      return
    }
    launch(strike)
  }
  function skipCounter(){
    if(s.phase!=='counter'||!counterHit)return false
    const strike=counterHit;counterHit=null;s.counter=null
    emit('counterEnd',{side:strike.side,skill:strike.countered});launch(strike);return true
  }
  function skipCinematic(){
    if(s.phase!=='cinematic'||!filmHit)return false
    const h=filmHit;filmHit=null;s.cinematic=null
    if(h.feature){
      emit('cinematicEnd',{side:0,skill:h.key,feature:h.feature});
      if(h.feature==='emergency')finishEmergency(h,true);
      else {s.phase=h.resumePhase;s.canHit=h.resumeCanHit;s.tacticalFlash=null;}
      return true
    }
    const completedServe=h.serve&&cfg.animateServe&&s.serveMotion==null
    emit('cinematicEnd',{side:h.side,skill:h.skill});launch(h.copiedSkill?{...h,afterFilm:true}:h);if(completedServe)pair()[h.side].swing=null;return true
  }
  function setCinematics(v){cfg.cinematics=s.cinematics=!!v;if(!v){skipCinematic();skipCounter();skipDamage()}}
  function planFlight({side,shot,serve,skill,stroke,countered,contact,copiedRank=null,mirroredStroke=null,mirroredPassive=null}){
    const {aim,power,kind,target}=shot,b=contact?{...s.ball,...contact}:s.ball,dir=side?1:-1
    const copied=copiedRank!==null,rank=copied?copiedRank:skill&&!side?s.ranks[skill]||0:0,racket=(serve||copied)?racketTrajectories[skill]:null;
    // The player uses their actual return pose; the mirror preserves the incoming signature's ball shape.
    const shape=shot.forcedLob?'lob':mirroredStroke||stroke;
    const smash=shape==='smash',volley=shape==='volley'
    const slice=(!smash&&!volley&&kind==='slice')||skill==='ice',lob=(kind==='lob'&&!skill||skill==='moonLob')&&!smash&&!volley
    const freshDust=mirroredPassive?.pattern==='dust'&&(side||s.championPassive?.pattern!=='dust')&&!copiedPassives(side).dust;
    const clayKick=!serve&&(stroke==='fore'||stroke==='back')&&!lob&&!shot.fatigueLob&&s.rally>=5&&(championAvailable('dust',side)||freshDust);
    const speedFactor=(clayKick?1.12:1)*(racket?.speed||{fire:1.26,wind:WIND_SPEED_FACTOR,ice:.96,lightning:1.5,water:1.10,earth:1.01,windVolley:1.30,thunderSmash:1.52,iceVolley:.91,waterVolley:1.18,fireSmash:1.46,earthSmash:1.32,moonLob:.85}[skill]||1)*(kind==='topspin'?1.09:1)*(smash?1.33:volley?1.17:1)*(side?1:1+.048*Math.min(s.stats.power,8)+.025*Math.max(0,s.stats.power-8))*(1+rank*.033)*(!side?(s.tacticalBuffs.powerSurge?.multiplier??1):1)
    let z=dir*(serve?4.55+power*1.42:smash?10.35:volley?7.15+power*2.2:slice?6.75+power*1.4:skill==='earth'?11+rank*.22:8+power*2.9)
    if(shot.fatigueLob||shot.forcedLob)z=dir*7.25
    if(skill==='moonLob')z=dir*(10.9+rank*.17)
    if(racket)z=dir*racket.depth
    if(skill==='windVolley')z=dir*(4.45+.2*rank)
    if(skill==='thunderSmash')z=dir*(8.7+.25*rank)
    if(skill==='iceVolley')z=dir*(3.2+.12*rank)
    if(skill==='waterVolley')z=dir*(5.6+.15*rank)
    if(skill==='fireSmash')z=dir*(10+.22*rank)
    if(skill==='earthSmash')z=dir*(9.4+.2*rank)
    let x=serve?dir*((s.points[0]+s.points[1])%2?-1:1)*clamp(2+aim*dir*1.84,.32,3.99):aim*3.82
    if(racket?.width)x=(Math.sign(x)||1)*(racket.width+aim*(Math.sign(x)||1)*.32)
    if(skill==='windVolley'||skill==='iceVolley'||skill==='waterVolley')x=(aim<0?-1:1)*(3.52+.10*rank)
    if(skill)x=clamp(x,-3.94,3.94)
    if(target&&!side&&!serve){x=target.x;z=target.z}
    if(copied){x=clamp(x,-3.94,3.94);z=dir*clamp(Math.abs(z),.7,11.76);}
    // Pressure creates more errors when returning a powerful wide shot or special.
    const pressure=serve?0:Math.max(0,Math.abs(b.x)-2)*.072+({fire:.21,wind:.18,ice:.12,lightning:.36,water:.22,earth:.25,windVolley:.31,thunderSmash:.40,iceVolley:.24,waterVolley:.29,fireSmash:.35,earthSmash:.32,racketNova:.27,racketPulse:.15}[b.skill]||0)
    const control=controlStats(side),chances=shotErrorChances({reserve:shot.executionReserve??s.stamina[side],accuracy:control.accuracy,stability:control.stability,serve,secondServe:s.secondServe,special:!!skill,pressure,aiError:side?cpu.error:0});
    const tacticalNet=!serve&&!shot.racketStacked&&f?.side===1-side?(f.tacticalPressure?.net??0)/100:0;
    chances.net=Math.min(1-chances.out,chances.net+tacticalNet);
    const roll=shot.emergency?1:(cfg.shotRandom??cfg.random)(side,serve,chances);
    const netError=!!shot.stackNet||roll<chances.net,outError=!netError&&roll<chances.net+chances.out;
    if(outError)z=dir*(serve?6.9:12.55);
    const execution={net:netError,out:outError,chances};
    // Named volley first contacts are constrained inside singles, with all
    // signature spin after the bounce retained. Manual and AI use the same rule.
    const volleyAim=volley&&isPlacedVolley(skill)?placeVolley({skill,x,z,dir}):null;
    if(volleyAim){x=volleyAim.x;z=volleyAim.z}
    const duration=(serve?.87:smash?.83:volley?.96:1.28)/( (.75+.29*power)*speedFactor*(side?cpu.pace:1) )*((shot.fatigueLob||shot.forcedLob)?1.78:skill==='moonLob'?1.54:lob?1.38:1)
    const aroundPost=skill==='wind'&&!serve&&!netError?aroundPostRoute(b,{x,z},rank):null;
    const net=flightTimeForProgress(aroundPost?.net??clamp(b.z/(b.z-z),.025,.975)),sign=x<0?-1:1
    const snake=racket?.snake?racket.snake*-sign:0,snap=(racket?.snap??0)*sign
    const bend=racket?.bend?racket.bend*-sign:skill==='windVolley'?(1.05+.1*rank)*(x>0?-1:1):skill==='waterVolley'?(1.4+.14*rank)*(x>0?-1:1):slice?.48:0
    const lift=((netError?.6:aroundPost?.74:skill==='moonLob'?5.55+rank*.12:lob?4.6:(serve||racket)?(racket?.netY??1.19):smash?(skill==='earthSmash'?1.52:skill==='thunderSmash'?1.14:1.28):volley?1.14:slice?1.34:1.77)-b.y*(1-net)-BALL_RADIUS*net)/(4*net*(1-net))
    const court=cfg.court==='grass'?1.11:cfg.court==='clay'?.89:1
    const skip=((serve||racket)?(racket?.skip??5.65):Math.min(3.9,12.25-Math.abs(z)))*(skill==='iceVolley'?.39:skill==='waterVolley'?1.18:skill==='windVolley'?.74:1)*((skill==='fire'||skill==='fireSmash')?1.13+rank*.07:(skill==='earth'||skill==='earthSmash')?1.64+rank*.18:1)
    const endX=x+clamp((x-b.x)*.14-bend*.32,-1.25,1.25)+sign*(racket?.slide??(skill==='water'||skill==='waterVolley'?1.4+.27*rank:skill==='windVolley'?1.16+.12*rank:0))
    const endZ=z+dir*skip;
    const flight={side,serve,age:0,duration,net,lift,bend,snake,snap,aroundPost,clayKick,x,z,start:{...b},endX,endZ,
      contact:0,after:0,skill,animationStroke:mirroredStroke||stroke,growthRank:serve?(side?0:s.racketPowerRank):rank,signatureDamage:damageEffect(skill,serve?(side?0:s.racketPowerRank):rank),kind,highLob:!!lob,fatigueLob:!!shot.fatigueLob,execution,bounced:false,netChecked:false,
      height:(racket?.height??(skill==='windVolley'?.44:skill==='iceVolley'?.19:skill==='waterVolley'?.36:skill==='thunderSmash'?1.74:skill==='fireSmash'?1.1:skill==='earthSmash'?2.5:volley?.66:smash?1.37:slice?.57:skill==='moonLob'?2.12:lob?1.5:skill==='earth'?2.32+rank*.21:skill==='water'?.75:1.02))/court*(clayKick?1.12:1),attempted:false}
    // Standard gravity defines the time to the designed rebound apex.
    // Signature skills retain their distinct rebound heights and lateral spin.
    const naturalAfter=Math.sqrt(2*Math.max(0,flight.height-BALL_RADIUS)/GRAVITY);
    flight.after=naturalAfter;
    flight.contact=duration+flight.after;
    if(aroundPost){
      // Topspin kick adds forward velocity only from the first bounce onward.
      // Preserve the gravity-driven vertical timing and decay the kick quickly.
      const eps=.0001,q=flightProgress(1-eps),beforeX=aroundPostX(aroundPost,q);
      const incoming=Math.hypot(x-beforeX,(z-b.z)*(1-q))/(eps*duration);
      const baseX=endX-x,baseZ=endZ-z,length=Math.hypot(baseX,baseZ);
      if(length>1e-6){
        const baseSpeed=length*reboundProgress(eps)/(eps*naturalAfter);
        const boost=Math.max(incoming*1.18-baseSpeed,baseSpeed*.12),decay=.105;
        const vx=boost*baseX/length,vz=boost*baseZ/length;
        flight.windKick={baseX,baseZ,vx,vz,decay};
        // AI, aim and return hints must point to the new actual rebound apex.
        const travel=-Math.expm1(-naturalAfter/decay)*decay;
        flight.endX=endX+vx*travel;flight.endZ=endZ+vz*travel;
      }
    }
    const dx=aroundPost?(aroundPost.outside-b.x)/aroundPost.net:x-b.x+4*bend;
    return {flight,direction:unit(dx,aroundPost?0:4*lift-b.y+BALL_RADIUS,z-b.z)}
  }
  function launch({side,shot,serve,skill,castSkill=skill,copiedSkill=null,animationStroke,mirroredPassive=null,visualSkill=skill,stroke,contact,clone=null,countered,counterCredit=countered,plan,starCost=0,afterFilm=false}){
    // The live hit (also reached by skipping a film) commits the price
    // fixed at wind-up. Apply passive refunds only after this debit.
    if(starCost){
      const meter=side?'aiCharge':'charge';
      s[meter]=Math.max(0,s[meter]-starCost);
    }
    const b=s.ball
    if(serve){
      Object.assign(b,contact)
      const athlete=pair()[side],advance=cfg.animateServe?serveAdvance(skill):0
      swing(athlete,stroke,0,contact)
      athlete.swing.skill=skill
      athlete.swing.serveAdvance=advance
      athlete.z+=side?advance:-advance
      if(!side&&s.taiChi){s.taiChi.x=athlete.x;s.taiChi.z=athlete.z}
    }
    const {flight,direction}=plan??planFlight({side,shot,serve,skill,stroke,countered})
    const incoming=!serve&&f?.side===1-side?f:null;
    f=flight;
    // The original signature is restricted to the server's side. A genuine
    // Super Counter explicitly mirrors the signature's 80-point drain as well.
    f.arrayDrain=skill==='racketNeonBreak'&&(side===s.server||
      (castSkill==='superCounter'&&copiedSkill==='racketNeonBreak'));
    // The seal belongs to this legal serve, not the point or a copied rally stroke.
    f.returnSeal=serve&&skill==='racketFrost'&&!blockedAtNet(f)&&isFirstLandingIn(f.x,f.z,true);
    if(f.returnSeal&&side===1){
      // Pending return skills never committed contact or spent resources.
      s.armed=null;s.skillTarget=null;s.taiChi=null;s.player.swing=null;
    }
    // Player equipment owns its passive. An NPC's serve profile is a
    // technique, not an equipped racket: only its actual signature serve
    // can tag an incoming shot, never every ordinary ball in that match.
    const novaShot=side?serve&&skill==='racketNova':s.racketId==='nova';
    // The pressure on the incoming shot includes the original racket
    // level. Mirror that payload rather than reading the counterer's gear.
    f.novaPressure=copiedSkill&&incoming?.novaPressure?{...incoming.novaPressure}
      :novaShot?novaPassive(side?1:s.racketLevel):null;
    if(skill==='racketLawnBlade')f.lawnRank=f.growthRank;
    if(skill==='racketCrown'){
      f.crownDamage=crownServe(f.growthRank);
      if(serve||copiedSkill==='racketCrown')s.serveRegen[side]={remaining:f.crownDamage.duration,rate:f.crownDamage.rate};
    }
    // A buff tags only balls struck by its owner while active. Do not copy it
    // into Super Counter's skill/rank payload or apply it to an opponent's serve.
    f.tacticalPressure=null;
    for(const b of Object.values(s.tacticalBuffs)){
      if(b.side!==side)continue;
      for(const [effect,value] of Object.entries(tacticalPressure(b.key,b.rank)??{})){
        const pressure=f.tacticalPressure??={};
        pressure[effect]=(pressure[effect]??0)+value;
      }
    }
    s.visualShot={id:visualSkill??shot.emergency??null,side,impact:null};
    if(skill==='windVolley'){
      const actor=pair()[side],foot=clone??{x:actor.x,z:actor.z};
      s.windCloneFlash={...foot,side,age:0,contact,direction,remote:!!clone};
    }else s.windCloneFlash=null;
    if(mirroredPassive&&!copiedPassives(side)[mirroredPassive.pattern]){
      const key=Object.keys(CHAMPION_RACKETS).find(id=>CHAMPION_RACKETS[id].skill===copiedSkill);
      copiedPassives(side)[mirroredPassive.pattern]={passive:mirroredPassive,key,used:false};
    }
    s.smashCue=null;s.highLob=null;
    s.volleyLanding=isPlacedVolley(skill)&&stroke==='volley'?{x:f.x,z:f.z,side,bounced:false}:null;
    if(f.clayKick)championPulse('dust',12,side);
    const meter=side?'aiCharge':'charge';
    if(!serve&&stroke==='volley'&&s[meter]<100&&championPulse('leaf',Math.min(12,100-s[meter]),side))s[meter]=Math.min(100,s[meter]+12);
    if(!serve&&counterCredit&&s[meter]<100&&championPulse('pulse',Math.min(17,100-s[meter]),side))s[meter]=Math.min(100,s[meter]+17);
    const {x,z,duration,kind}=f,{target}=shot
    aiPlan=!side?planAirReply():null
    aimUntil=null;s.skillTarget=null;s.phase='rally';s.ball.skill=skill;s.rally++;s.speed=Math.round(Math.hypot(x-b.x,z-b.z)*3.6/duration*1.49)
    s.message=side?'用搖桿跑向落點':castSkill?skillBook[castSkill].name:''
    s.incoming=!!side;s.canHit=false;s.timeToHit=side?f.contact:null
    s.contact=side?{x:f.endX,z:f.endZ,y:f.height}:null;prepareTaiChiFlight();
    s.effect=visualSkill?{skill:visualSkill,side,rank:f.growthRank,age:0,duration:f.contact+.4,direction,x:contact.x,y:contact.y,z:contact.z}:null
    missed=false;s.rescueMotion=null;
    if(!skill){
      if(!side&&!shot.emergency)s.charge=Math.min(100,s.charge+(serve?10:19))
      else if(side&&cfg.aiSkills)s.aiCharge=Math.min(100,s.aiCharge+(serve?12:20))
    }
    let starDrain=0;
    if(incoming?.novaPressure){
      const before=s[meter];
      s[meter]=Math.max(0,before-incoming.novaPressure.drain);
      starDrain=before-s[meter];
    }
    updateFatigueRisk()
    if(pair()[side].swing){pair()[side].swing.direction=direction;pair()[side].swing.counter=!!countered&&!copiedSkill&&castSkill!=='superCounter'&&!side;pair()[side].swing.skill=visualSkill;}
    if(serve)emit('serve',{side,skill,stroke,contact,direction})
    emit('hit',{side,skill,castSkill,copiedSkill,animationStroke:animationStroke||stroke,rally:s.rally,execution:f.execution,kind:serve?'serve':(skill==='moonLob'||shot.forcedLob)?'lob':stroke==='smash'||stroke==='volley'?stroke:kind,stroke,contact,clone,direction,countered,afterFilm,emergency:shot.emergency||null,fatigueLob:!!shot.fatigueLob,forcedLob:shot.forcedLob||null,target:target?{...target}:null,x:contact.x,z:contact.z,speed:s.speed})
    if(incoming?.novaPressure)emit('racketStarDrain',{side,amount:starDrain});
    if(shot.forcedLob)emit('forcedLob',{side,skill:shot.forcedLob});
    if(f.highLob&&!f.execution?.net&&!f.execution?.out){
      const receiver=1-side;
      // Detect the lob independently of whether a legal overhead is reachable.
      s.highLob={side,receiver,cause:shot.forcedLob?'forced':shot.fatigueLob?'fatigue':shot.emergency==='rescue'?'rescue':'lob'};
      const skills=receiver?aiProfile.net.filter(k=>skillBook[k].stroke==='smash'&&aiReady(k)&&aiPlan?.stroke==='smash'):s.loadout.filter(k=>skillBook[k]?.stroke==='smash'&&canArmSkill(k));
      if(skills.length)s.smashCue={side:receiver,skills};
      emit('highBall',{side:receiver,skills,auto:receiver===1&&skills.length>0,cause:s.highLob.cause});
    }
  }
  function ai(serve,airStroke,clone=null){
    const rand=cfg.random,avoid=s.player.x>.7?-1:s.player.x<-.7?1:rand()<.5?-1:1
    hit(1,{aim:serve?rand()*1.6-.8:avoid*(rand()*.56+.44)*cpu.aim/3.82,
      power:s.secondServe&&serve?.54:.6+.4*rand(),kind:!serve&&s.player.z<6.8&&rand()<.36?'lob':!serve&&rand()<.17?'slice':'drive'},serve,airStroke,clone)
  }
  function tryReturn(){
    if(missed)return
    const receiver=1-f.side,a=pair()[receiver]
    if(Math.abs(a.x-s.ball.x)>1.52||Math.abs(a.z-s.ball.z)>2.2){
      if(f.age<f.contact+.085)return
      missed=true;emit('miss',{side:receiver});return
    }
    if(receiver)ai(false)

  }
  function move(a,x,z,dist){
    const dx=x-a.x,dz=z-a.z,r=Math.hypot(dx,dz)
    a.moving=r>.035&&dist>0
    if(a.moving){const t=Math.min(dist/r,1);a.x+=dx*t;a.z+=dz*t}
  }
  function step(dt){
    if(s.phase==='match')return
    if(s.phase==='cinematic'){
      s.cinematic.age+=dt
      if(s.cinematic.feature==='emergency'&&s.cinematic.age+1e-8>=s.cinematic.impactTime)commitEmergency(filmHit,true);
      if(s.cinematic.age>=s.cinematic.duration-1e-8)skipCinematic()
      return
    }
    if(s.emergencyFX&&(s.emergencyFX.age+=dt)>=s.emergencyFX.duration)s.emergencyFX=null;
    // Brief depletion hold only; stamina then recovers at the normal rest rate.
    for(let i=0;i<2;i++)if(s.arrayRecover[i]>0)s.arrayRecover[i]=Math.max(0,s.arrayRecover[i]-dt);
    if(s.phase==='rescue'){
      const m=s.rescueMotion;
      m.age=Math.min(m.duration,m.age+dt);const t=m.age/m.duration;
      // Load both legs first, then leap from the stationary launch mark.
      // The whole roll is the same uninterrupted swing after contact.
      const progress=smooth((t-.38)/.62),a=s.player;
      a.x=m.from.x+(m.foot.x-m.from.x)*progress;a.z=m.from.z+(m.foot.z-m.from.z)*progress;
      a.swing={kind:'rescue',side:'rescue',progress:STRIKE_AT.rescue*t,contact:m.contact,direction:unit(0,2,-8),travel:m.travel,carryDistance:m.carryDistance};
      Object.assign(s.ball,flightPosition(m.startAge+(m.contactAge-m.startAge)*t));
      if(t>=1-1e-8){f.age=m.contactAge;Object.assign(s.ball,m.contact);s.phase='rally';forceEmergencyReturn('rescue')}
      return
    }
    if(s.phase==='counter'){
      s.counter.age+=dt
      if(s.counter.age>=s.counter.duration-1e-8)skipCounter()
      return
    }
    if(s.phase==='damage'){
      s.damage.age+=dt
      if(s.damage.age>=s.damage.duration-1e-8)skipDamage()
      return
    }
    if(s.phase==='aim'){
      s.aimFocus.age+=dt
      if(s.aimFocus.age>=s.aimFocus.duration-1e-8)commitAim()
      return
    }
    for(const [side,buff] of s.serveRegen.entries())if(buff){
      const meter=side?'aiCharge':'charge',elapsed=Math.min(dt,buff.remaining);
      s[meter]=Math.min(100,s[meter]+elapsed*buff.rate);
      buff.remaining-=elapsed;
      if(buff.remaining<=1e-8)s.serveRegen[side]=null;
    }
    globalTime+=dt;s.elapsed=globalTime
    for(const a of pair())if(a.swing&&!a.swing.hold&&(a.swing.progress+=dt/strokeTime[a.swing.kind])>=1){
      if(a.swing.kind==='rescue'&&a.swing.travel){
        const [dx,dz]=a.swing.travel,carry=a.swing.carryDistance??0;
        a.x=clamp(a.x+dx*carry,-6,6);a.z=clamp(a.z+dz*carry,2.5,14);
      }
      if(a.swing.kind==='taichi'&&s.taiChi&&Number.isFinite(a.swing.holdPhase))s.taiChi.age=(a.swing.holdPhase+(1-STRIKE_AT.taichi)*T_STROKE.taichi/T_STROKE.taichiHold)*T_STROKE.taichiHold;
      a.swing=null;
    }
    if(s.effect&&(s.effect.age+=dt)>s.effect.duration)s.effect=null
    if(s.windCloneFlash&&(s.windCloneFlash.age+=dt)>=.55)s.windCloneFlash=null;
    if(s.championFlash&&(s.championFlash.age+=dt)>=s.championFlash.duration)s.championFlash=null
    if(s.tacticalFlash&&(s.tacticalFlash.age+=dt)>=s.tacticalFlash.duration)s.tacticalFlash=null;
    if(s.phase==='point'){
      recoverArrayDuringBreak(dt);
      const end=s.pointEnd;
      if(!end){if((wait-=dt)<=0)ready();return}
      const old=end.age;end.age=Math.min(end.duration,end.age+dt);
      Object.assign(s.ball,terminalBall(end,end.age));
      for(const bounce of end.bounceTimes)if(old<bounce.time&&end.age>=bounce.time)emit('endBounce',{x:bounce.x,z:bounce.z,side:1-end.side,court:s.court,soft:true,intensity:Math.min(.6,bounce.speed/8)});
      if(end.final&&old<end.ballDuration&&end.age>=end.ballDuration)emit('finalReaction',{side:end.side,duration:end.duration-end.ballDuration});
      if(end.age>=end.duration-1e-8){if(end.final){s.phase='match';emit('match',{side:s.winner})}else ready()}
      return
    }
    if(s.phase==='serve'){
      recoverArrayDuringBreak(dt);
      if(s.taiChi){s.taiChi.age+=dt;if(!serveHit)s.player.swing={kind:'taichiHold',side:'taichiHold',progress:(s.taiChi.age%2.4)/2.4,hold:true}}
      if(serveHit){
        s.serveMotion.age+=dt
        if(s.serveMotion.age>=s.serveMotion.duration-1e-8){
          const strike=serveHit;serveHit=null;s.serveMotion=null;launch(strike)
        }
        return
      }
      if(s.server){
        wait-=dt
        if(wait<=0)ai(true)
        else if(wait<.37&&!cfg.animateServe){swing(s.opponent,'serve',wait);s.ball.y=1.12+1.53*Math.sin((1-wait/.37)*1.57)}
      }
      return
    }
    if(s.taiChi){
      s.taiChi.age+=dt;
      if(!s.player.swing||s.player.swing.kind==='taichiHold')s.player.swing={kind:'taichiHold',side:'taichiHold',progress:(s.taiChi.age%2.4)/2.4,hold:true};
    }
    for(const b of Object.values(s.tacticalBuffs)){
      const spec=TACTICAL_SKILLS[b.key];
      const elapsed=Math.min(b.remaining,dt),amount=elapsed*b.rate;
      if(spec?.tick==='starSelf')s.charge=Math.min(100,s.charge+amount);
      if(spec?.tick==='starFoe')s.aiCharge=Math.max(0,s.aiCharge-amount);
      if(spec?.tick==='staminaFoe'&&!s.arrayRecover[1]&&s.stamina[1]>1)s.stamina[1]=Math.max(1,s.stamina[1]-amount);
      b.remaining=Math.max(0,b.remaining-dt);
      // Resolve expiration after this frame’s stamina recovery check.
    }
    for(const [key,remaining] of Object.entries(s.tacticalCooldowns)){
      const next=remaining-dt;
      if(next>1e-8)s.tacticalCooldowns[key]=next;
      else delete s.tacticalCooldowns[key];
    }
    for(const [i,status] of s.athleteStatus.entries())if(status){
      status.remaining=Math.max(0,status.remaining-dt);
      if(!status.remaining){s.athleteStatus[i]=null;emit('athleteStatusEnd',{side:i,kind:status.kind})}
    }

    s.skillTarget=!s.taiChi&&s.armed?targetForSkill(s.armed):null
    const previous=pair().map(a=>({x:a.x,z:a.z}));
    movePlayer(dt)
    const b=s.ball,receiver=1-f.side
    f.age+=dt
    const t=Math.min(1,f.age/f.duration),u=Math.max(0,(f.age-f.duration)/f.after)
    if(!missed&&receiver){
      const r=f.skill?s.ranks[f.skill]||0:0
      const lag=receiver?cpu.delay+(f.skill==='wind'?.10+r*.029:f.skill==='water'?.15+r*.035:racketTrajectories[f.skill]?.reaction??0):.06
      const v=cpu.speed*speedForStatus(s.athleteStatus[1])
      let aimX=f.endX
      if(f.age<f.duration){
        if(f.aroundPost)aimX+=(f.x-f.endX)*.23
        else if(f.skill==='water'||f.skill==='waterVolley'||racketTrajectories[f.skill]?.slide>1.2)aimX=f.x*.28+f.endX*.72
      }
      move(pair()[receiver],aiPlan&&(!f.bounced||aiPlan.stroke==='smash')?aiPlan.x:aimX-(aimX>=0?.96:-.96),aiPlan&&(!f.bounced||aiPlan.stroke==='smash')?aiPlan.z:f.endZ-.52,f.age>=lag?v*dt:0)
    }
    if(f.side)move(s.opponent,0,-11.65,f.age>.27?dt*2.55*speedForStatus(s.athleteStatus[1]):0)
    recoverStamina(dt,previous)
    for(const b of Object.values(s.tacticalBuffs))if(b.remaining<=1e-8){
      delete s.tacticalBuffs[b.key];emit('tacticalEnd',{side:b.side,skill:b.key});
    }
    // The cinematic/aura follows one effect at a time; all active effects stay in the HUD.
    if(s.tacticalBuff&&!s.tacticalBuffs[s.tacticalBuff.key])s.tacticalBuff=Object.values(s.tacticalBuffs).at(-1)??null;
    const left=f.contact-f.age
    const kind=f.endX*(receiver?-1:1)>=0?'fore':'back'
    if(receiver&&left>0&&left<strokeTime[kind]*contactAt[kind])swing(pair()[receiver],kind,left)
    if(s.incoming)s.timeToHit=Math.max(0,(f.taiContact??f.contact)-f.age)
    if(!f.netChecked&&t>=f.net){
      f.netChecked=true
      if(blockedAtNet(f)){Object.assign(b,flightPosition(f.net*f.duration));emit('netHit',{side:f.side,x:b.x,z:b.z});fault('掛網');return}
    }
    Object.assign(b,flightPosition(f.age))
    if(!f.bounced&&t>=1){
      f.bounced=true
      // Render the exact physical contact at the recorded landing point, not
      // the few millimetres of post-bounce travel in the current time step.
      Object.assign(b,flightPosition(f.duration));
      if(s.volleyLanding)s.volleyLanding.bounced=true;
      const inBounds=isFirstLandingIn(f.x,f.z,f.serve);
      if(inBounds){
       if(s.visualShot)s.visualShot.impact={x:f.x,z:f.z};
       // The next return may replace visualShot in this same simulation step.
       // Preserve the first physical contact independently for the renderer.
       const id=s.visualShot?.id??f.skill;
       if(id)s.landingFX={id,x:f.x,z:f.z,side:f.side};
      }
      emit('bounce',{side:receiver,x:f.x,z:f.z,skill:f.skill,visualSkill:s.visualShot?.id??f.skill,court:s.court,inBounds})
      if(!inBounds){Object.assign(b,flightPosition(f.duration));fault('出界');return}
      applyIncomingStatus(f,receiver);s.secondServe=false
    }
    if(!receiver&&s.taiChi&&f.bounced&&f.age>=(f.taiContact??f.contact)){
      const age=f.taiContact??f.contact;Object.assign(b,flightPosition(age));f.age=age;forceEmergencyReturn('taichi');return
    }
    if(u>=2){
      const plan=!receiver&&rescueCandidate(dt);
      if(plan){f.age=plan.age;Object.assign(b,plan.contact);startEmergency('rescue',plan);return;}
      Object.assign(b,flightPosition(f.duration+2*f.after));emit('endBounce',{side:receiver,x:b.x,z:b.z,court:s.court});if(!receiver)emit('miss',{side:0});award(f.side,'二次落地');return}
    if(receiver){
      if(counterSource(1)&&aiProfile.baseline.includes('superCounter')&&aiReady('superCounter')){
        const foot=superCounterFoot(1,b);
        if(foot){teleportCounter(1,foot,b);ai(false,foot.kind==='ground'?null:foot.kind);return;}
      }
      const clone=!aiPlan&&aiProfile.net.includes('windVolley')&&aiReady('windVolley')?liveWindClone(1):null;
      if(clone){ai(false,'volley',clone);return;}
      if(!f.serve&&aiPlan&&(!f.bounced||aiPlan.stroke==='smash')&&aiAirContact(b,s.opponent)===aiPlan.stroke)ai(false,aiPlan.stroke)
      else if(u>=1&&(!aiPlan||f.age>=aiPlan.age+.10))tryReturn()
      return
    }
    const a=s.player;
    if(a.swing?.kind==='rescue'){s.canHit=false;return}
    // The curved attraction reaches its exact racket-side contact before a second bounce;
    // no legal rally can be lost to distance while this point-only field is on.
    if(s.taiChi){
      const aimAge=f.taiContact??f.contact,remaining=aimAge-f.age;
      if(f.bounced&&remaining<=.32&&remaining>0){
        const holdPhase=a.swing?.holdPhase??(s.taiChi.age%2.4)/2.4+STRIKE_AT.taichi*T_STROKE.taichi/T_STROKE.taichiHold;
        const contact=flightPosition(aimAge),shot=playerShot(false,0);
        a.swing={kind:'taichi',side:'taichi',progress:STRIKE_AT.taichi*(1-remaining/.32),contact,direction:unit(shot.aim*3.82-contact.x,.6,-8),hold:true,holdPhase,anticipating:true};
      }
      s.canHit=false;return
    }
    // Ordinary shots still use the same ground/air stroke when already in range.
    // If out of reach, the queued counter takes the first legal remote contact.
    if(s.armed==='superCounter'&&counterSource(0)&&s.charge>=s.skillCosts.superCounter&&
       !contactKind(b,f.age,f.bounced,a)){
      const foot=superCounterFoot(0,b);
      if(foot){
        teleportCounter(0,foot,b);aimUntil=null;
        hit(0,playerShot(false,Math.hypot(a.x-b.x,(a.z-b.z)*1.10)),false,foot.kind==='ground'?null:foot.kind);return;
      }
    }
    const near=Math.hypot(a.x-b.x,(a.z-b.z)*1.10)
    const clone=s.armed==='windVolley'&&!skillBanned('windVolley',0)&&s.charge>=s.skillCosts.windVolley?liveWindClone(0):null;
    if(clone){
      const shot=playerShot(false,0);
      if(aimUntil!==null&&f.age<=aimUntil)beginAim(shot,'volley',clone);
      else hit(0,shot,false,'volley',clone);
      return;
    }
    const kindNow=s.armed==='superCounter'&&canMirrorShot(f.skill)&&!isFirstLandingIn(f.x,f.z,f.serve)?null:contactKind(b,f.age,f.bounced,a)
    s.canHit=!!kindNow
    // Prefer the queued stroke if a later reachable point exists; otherwise
    // ordinary return still happens and the skill remains queued.
    const waitForQueued=kindNow&&s.skillTarget&&s.armed&&!canRelease(s.armed,kindNow)&&s.skillTarget.age>f.age+(queuedLobSmash()?1e-7:.025)
    if(kindNow&&!waitForQueued){
      const shot=playerShot(false,near)
      if(aimUntil!==null&&f.age<=aimUntil)beginAim(shot,kindNow)
      else hit(0,shot,false,kindNow==='ground'?null:kindNow)
    }else{
      // Never preempt a valid contact, including a queued legal stroke.
      // Net/first-bounce calls above have already ruled out dead balls.
      const plan=!(waitForQueued&&s.skillTarget.age<f.duration+2*f.after)&&rescueCandidate(dt);
      if(plan){if(f.age>plan.age){f.age=plan.age;Object.assign(b,plan.contact);}startEmergency('rescue',plan);return}
      if(left>0&&left<.27&&Math.hypot(a.x-f.endX,a.z-f.endZ)<s.hitRadius+.55){
        const k=f.endX>=a.x?'fore':'back';swing(a,k,left)
      }
    }
  }
  function update(dt){
    if(!Number.isFinite(dt))return
    // Keep net and contact checks deterministic even at a low refresh rate.
    for(let left=Math.min(dt,30);left>1e-9;left-=1/120)step(Math.min(left,1/120))
  }
  const match={state:s,update,activateEmergency,emergencyStatus,rescueStatus,canRequestAim,requestAim,setAimTarget,aimAvailableSkills,aimAvailableSkill,commitAim,setMove,serve,serveWhenReady:serve,setStats,setRacketLevel,setShot,serveLock,returnSkillSealed,swipe,canArmSkill,skillStatus,skillReadiness,armSkill,setCinematics,skipCinematic,skipCounter,skipDamage,restart,getState:()=>s}
  restart()
  return match
}
