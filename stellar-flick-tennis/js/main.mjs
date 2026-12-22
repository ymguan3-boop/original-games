import {signatureElement,signatureBeat} from './signature-impact.mjs?v=92';
import {landingStrength} from './landing-readability.mjs?v=71';
import {STATUS_NAMES} from './athlete-status.mjs';
import {renderPlayerTreeHTML} from './tree-ui.mjs?v=99';
import {EMERGENCY_SKILLS} from './emergency.mjs?v=85';
import {createRallyFlame} from './rally-heat.mjs?v=27';
import {endLabel} from './point-finish.mjs?v=27';
import {headMeterLayout} from './hud-layout.mjs?v=18';
import {createMatch,skillEnergyCost,MATCH_SKILLS as SHOT_SKILLS,TACTICAL_SKILLS,RACKET_SKILLS,AI_SKILL_PROFILES} from './engine.mjs?v=99';
import {createScene} from './scene.mjs?v=98';
import {createEffects} from './effects.mjs?v=98';
import {ELEMENTS, SKILL_PRICES, STATS, RACKETS, blankProfile, restoreProfile, xpNeeded, awardHit, awardRacketHit, racketMastery, masteryXpNeeded, racketMaxLevel, investRacket, validLoadout, normalizeLoadout, placeSkill, TACTICAL_IDS, racketTechniques, invest, purchase, racketPurchasePrice, purchaseSkill, SPECIAL_BOOKS,normalizeEmergencyLoadout,purchaseSpecialBook,equipRacket, effectiveStats, settleMatch, awardXp, awardChampionRacket} from './progression.mjs?v=98';
import {readCareer,writeCareer,appendResult} from './career-store.mjs?v=98';
import {joystickVector} from './joystick.mjs';
import {chooseAimSkillSwipe} from './aim-gesture.mjs?v=18';
import {createTennisSound} from './tennis-sound.mjs?v=97';
import {MAJORS, majorById, majorProgress, beginMajor, recordMajor, placementLabel} from './tournaments.mjs?v=24';
import {playMajorFilm} from './major-film.mjs?v=98';
import {playSlamFilm,hasGrandSlam} from './slam-film.mjs?v=39';
import {playVictoryFilm} from './victory-film.mjs?v=52';
import {describeSkill,racketEffectLabel,growthPreview,racketPassiveLabel,serveLockLabel,RACKET_STACK_CAP} from './skill-growth.mjs?v=98';
const skillCover=id=>'assets/ui/skill-'+id+'.webp'+(['starBloom','starEclipse','staminaHex'].includes(id)?'?v=54':'');
const SKILLS={...SHOT_SKILLS,...TACTICAL_SKILLS};
const book={...SKILLS,...RACKET_SKILLS};

const $=id=>document.getElementById(id), ui={
  court:$('court'),hud:$('hud'),settings:$('settings'),menu:$('menu'),film:$('filmHud'),dialog:$('dialog'),results:$('results'),loading:$('loading')
};
const courtNames={hard:'霓虹硬地',clay:'赤砂紅土',grass:'晨光草地'};
const difficultyNames={easy:'新秀',normal:'挑戰',hard:'菁英'};
const opponents={easy:'晨野',normal:'凌風',hard:'星瀚'};

const skillSymbols={fire:'炎',ice:'霜',wind:'風',lightning:'雷',water:'水',earth:'岩',racketNova:'拍',racketPulse:'拍'};
const skillSeries={starBloom:'戰術・回能',starEclipse:'戰術・削能',staminaHex:'戰術・削耐力',fire:'火焰系',ice:'冰凍系',wind:'蛇球系',lightning:'雷電系',water:'水流系',earth:'岩震系',windVolley:'疾風系・截擊',thunderSmash:'雷電系・扣殺',iceVolley:'冰凍系・截擊',waterVolley:'水流系・截擊',fireSmash:'火焰系・扣殺',earthSmash:'岩震系・扣殺',superCounter:'防守・反擊',moonLob:'防守・月光',powerSurge:'戰術・力量',speedSurge:'戰術・速度'};
const skillZone=k=>k.tactical?'限時強化':k.allCourt?'全場回擊':k.defense?'底線防禦':k.racket?'發球專用':k.zone==='net'?(k.stroke==='smash'?'高球扣殺':k.shadowVolley?'網前影分身':'中前場截擊'):'底線專用';
const skillGroups=[
 {name:'底線攻防球技',ids:ELEMENTS.filter(id=>!SKILLS[id].zone&&!SKILLS[id].tactical&&!SKILLS[id].allCourt)},
 {name:'截擊球技',ids:ELEMENTS.filter(id=>SKILLS[id].stroke==='volley')},
 {name:'扣殺球技',ids:ELEMENTS.filter(id=>SKILLS[id].stroke==='smash')},
 {name:'全場反擊',ids:ELEMENTS.filter(id=>SKILLS[id].allCourt)},
 {name:'戰術限時強化',ids:TACTICAL_IDS}
];
const racketColors={starter:'#b8d4e3',swift:'#57dbcc',long:'#c3d9f2',power:'#ff8750',nova:'#b08bfd',apex:'#f5db84',ausChampion:'#38ccff',fraChampion:'#ff7848',wimChampion:'#75e0a5',usaChampion:'#bc82ff'};
let browserStore;try{browserStore=window.localStorage}catch{}
let profile=readCareer(browserStore);
function saveProfile(){if(writeCareer(browserStore,profile))return true;const badge=document.querySelector('.saveStatus');if(badge){badge.textContent='無法儲存：請開啟瀏覽器網站資料';badge.style.color='#ffbf99'}return false}
const defaultPrefs={cinematics:true,liveCinema:true,sound:true,haptics:true,court:'hard',difficulty:'normal',quality:'auto'};
let prefs={...defaultPrefs};try{const p=JSON.parse(localStorage.getItem('stellar-tennis-prefs-v1')||'{}');if(p&&typeof p==='object')prefs={...prefs,...p}}catch{}
prefs.liveCinema=prefs.liveCinema!==false;
if(!['auto','low','ultra','cpu'].includes(prefs.quality))prefs.quality='auto';
if(!Object.hasOwn(courtNames,prefs.court))prefs.court='hard';if(!Object.hasOwn(difficultyNames,prefs.difficulty))prefs.difficulty='normal';
function persist(){try{localStorage.setItem('stellar-tennis-prefs-v1',JSON.stringify(prefs))}catch{}}
let view,fx,match=null,mode='quick',majorTicket=null,started=false,showingResult=false,paused=false,hitCount=0,maxRally=0,usedSkills=0,callUntil=0,now=0,lastTime=0,gesture=null;
const game=$('game');
const liveCanvas=$('liveFX'),liveCtx=liveCanvas.getContext('2d');
const rallyFlame=createRallyFlame();
let streak=[],traceClock=0,lastTraceRally=-1,lastTracePhase='',taiTrail=[],taiClock=0,taiBallTrail=[],taiBallRally=-1;
function renderLiveFinish(s,dt){
 const playing=!!(prefs.liveCinema&&started&&!showingResult&&['serve','rally','point'].includes(s.phase)&&!s.pointEnd?.final);
 game.classList.toggle('live-cinema',playing);
 if(!liveCtx)return;
 const w=view.width,h=view.height,ratio=Math.min(1.5,view.fxPixelRatio||1);
 if(liveCanvas.width!==Math.round(w*ratio)||liveCanvas.height!==Math.round(h*ratio)){liveCanvas.width=Math.round(w*ratio);liveCanvas.height=Math.round(h*ratio)}
 liveCtx.setTransform(ratio,0,0,ratio,0,0);liveCtx.clearRect(0,0,w,h);
 if(started&&!showingResult&&s.visualShot?.id!=='racketBlaze'&&s.cinematic?.skill!=='racketBlaze')rallyFlame.draw(liveCtx,view,s,dt,{reduced:reduceMotion?.matches});else rallyFlame.reset();
 if(s.rescueMotion&&!reduceMotion?.matches){
  const m=s.rescueMotion,a=s.player,t=m.age/m.duration;
  const p=view.getScreenPoint(m.from.x,.8,m.from.z),q=view.getScreenPoint(a.x,1.0,a.z);
  if(p.visible&&q.visible&&t>0.04){
   const g=liveCtx.createLinearGradient(p.x,p.y,q.x,q.y);g.addColorStop(0,'#ffda7700');g.addColorStop(.7,'#ffd77d77');g.addColorStop(1,'#fff8d6bb');
   liveCtx.save();liveCtx.strokeStyle=g;liveCtx.lineWidth=4;liveCtx.beginPath();liveCtx.moveTo(p.x,p.y);liveCtx.quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2-18,q.x,q.y);liveCtx.stroke();liveCtx.restore();
  }
 }
 // Draw the moving hand's actual 3D coordinates, not an unrelated
 // screen effect. Hold draws pale circular strokes; return leaves a short gold flash.
 if(s.taiChi&&!reduceMotion?.matches&&view.playerRig){
  taiClock+=dt;
  const rig=view.playerRig,pose=rig.userData.pose;
  if(pose&&dt>0){const at=rig.localToWorld(new view.T.Vector3(...pose.left.wrist));taiTrail.push({x:at.x,y:at.y,z:at.z,time:taiClock});while(taiTrail.length>44||taiTrail[0]?.time<taiClock-.64)taiTrail.shift()}
  liveCtx.save();liveCtx.lineCap='round';
  for(let i=1;i<taiTrail.length;i++){
   const a=taiTrail[i-1],b=taiTrail[i],p=view.getScreenPoint(a.x,a.y,a.z),q=view.getScreenPoint(b.x,b.y,b.z);if(!p.visible||!q.visible)continue;
   const alpha=(i/taiTrail.length)*.62;liveCtx.strokeStyle='rgba(164,255,232,'+alpha+')';liveCtx.lineWidth=1+2*(i/taiTrail.length);liveCtx.beginPath();liveCtx.moveTo(p.x,p.y);liveCtx.lineTo(q.x,q.y);liveCtx.stroke();
  }
  liveCtx.restore();
 }else{taiTrail=[];taiClock=0}
 // Actual world-space incoming ball samples show the gravitational curl, even
 // when normal cinematic cameras are disabled. Never draw a fabricated path.
 if(s.taiChi&&s.incoming&&s.phase==='rally'&&s.ball.visible!==false&&!reduceMotion?.matches){
  if(taiBallRally!==s.rally){taiBallTrail=[];taiBallRally=s.rally}
  if(dt>0){taiBallTrail.push({x:s.ball.x,y:s.ball.y,z:s.ball.z});if(taiBallTrail.length>48)taiBallTrail.shift()}
  liveCtx.save();liveCtx.lineCap='round';
  for(let i=1;i<taiBallTrail.length;i++){
   const a=taiBallTrail[i-1],b=taiBallTrail[i],p=view.getScreenPoint(a.x,a.y,a.z),q=view.getScreenPoint(b.x,b.y,b.z);if(!p.visible||!q.visible)continue;
   const t=i/taiBallTrail.length;liveCtx.beginPath();liveCtx.moveTo(p.x,p.y);liveCtx.lineTo(q.x,q.y);
   liveCtx.lineWidth=3+6*t;liveCtx.strokeStyle='rgba(96,230,217,'+(.15*t)+')';liveCtx.stroke();
   liveCtx.lineWidth=1+2*t;liveCtx.strokeStyle='rgba(217,255,234,'+(.8*t)+')';liveCtx.stroke();
  }liveCtx.restore();
 }else{taiBallTrail=[];taiBallRally=-1}
 if(reduceMotion?.matches||!playing||s.phase!=='rally'||s.rally>1||s.ball.skill||s.ball.visible===false){
  streak=[];lastTraceRally=-1;lastTracePhase=s.phase;return
 }
 if(lastTraceRally!==s.rally||lastTracePhase!==s.phase){streak=[];lastTraceRally=s.rally;traceClock=0}
 lastTracePhase=s.phase;traceClock+=dt;
 if(dt>0){streak.push({x:s.ball.x,y:s.ball.y,z:s.ball.z,t:traceClock});while(streak.length>14||streak[0]?.t<traceClock-.115)streak.shift()}
 if(streak.length<2)return;
 // Trail samples are world coordinates and reprojected in the same active lens
 // as the ball, so it never implies a different shot or contact point.
 for(let i=1;i<streak.length;i++){
  const a=streak[i-1],b=streak[i],p=view.getScreenPoint(a.x,a.y,a.z),q=view.getScreenPoint(b.x,b.y,b.z);
  if(!p.visible||!q.visible)continue;
  const alpha=.30*i/streak.length;
  liveCtx.strokeStyle='rgba(255,238,137,'+alpha+')';liveCtx.lineWidth=.7+2.1*i/streak.length;liveCtx.lineCap='round';
  liveCtx.beginPath();liveCtx.moveTo(p.x,p.y);liveCtx.lineTo(q.x,q.y);liveCtx.stroke();
 }
}

let victoryFilm=null,matchSetup=null,selectedDraft=[],draftFilter="all",draftSlot=0,draftRacket='starter',draftTechnique='racketPulse',masterySelected='starter',activeDifficulty='normal',dialogKind='',keyboardHeld=new Set();
const idleState={phase:'serve',player:{x:0,z:12.2,swing:null},opponent:{x:0,z:-11.8,swing:null},ball:{x:.25,y:1,z:12,visible:true},points:[0,0],games:[0,0],server:0,rally:0,charge:65,skill:'fire',speed:0,message:'',effect:null,cinematic:null};
const activeState=()=>match?.state||idleState;
const tennisSound=createTennisSound();
const reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
let impactAnims=[];
function impact(ev){
 if(!prefs.haptics)return;
 const landing=ev.type==='bounce',strength=landing?landingStrength(ev):ev.type==='damage'?3:ev.skill||ev.stroke==='smash'?2:ev.side===0?1:.45;
 if(!strength)return;
 if(landing){try{navigator.vibrate?.(strength>=1.2?21:strength<1?11:16)}catch{}}
 else if(ev.side===0||ev.type==='damage'){try{navigator.vibrate?.(strength>=3?[28,30,45]:strength===2?[18,20,30]:13)}catch{}}
 if(reduceMotion?.matches)return;
 const amp=(landing?2.0:2.4)*strength;
 for(const a of impactAnims)a.cancel();
 impactAnims=[ui.court,$('fx'),$('liveFX'),$('groundFX')].filter(Boolean).map(el=>el.animate?.([{transform:'scale(1.015) translate(0,0)'},{transform:'scale(1.015) translate('+amp+'px,'+(-amp*.5)+'px)',offset:.14},{transform:'scale(1.015) translate('+(-amp*.7)+'px,'+(amp*.38)+'px)',offset:.37},{transform:'scale(1.008) translate('+(amp*.3)+'px,0)',offset:.65},{transform:'none'}],{duration:landing?145:strength>=2?230:145,easing:'ease-out'})).filter(Boolean);
}
let staminaRefillUntil=[0,0],hudRegions={obstacles:[]};
function measureHUD(){
 const rect=ui.hud.getBoundingClientRect(),score=document.querySelector('.scoreboard'),dock=document.querySelector('.skillsDock'),buttons=document.querySelector('.topactions');
 const d=dock.getBoundingClientRect();if(d.height>0){
  hudRegions={obstacles:[score,dock,buttons].map(el=>{const r=el.getBoundingClientRect();return{left:r.left-rect.left,top:r.top-rect.top,right:r.right-rect.left,bottom:r.bottom-rect.top}})};
  game.style.setProperty('--dock-height',d.height+'px');
 }
}
function parentUnlock(court=null){fx?.unlock();tennisSound.unlock(court)}
// Warm audio upon the first trusted touch, before the loadout is confirmed.
game.addEventListener('pointerdown',()=>parentUnlock(),{once:true,capture:true});
function flash(text,time=1){
 if(!text)return;$('callout').textContent=text;$('callout').hidden=false;callUntil=now+time;
}
function events(ev){
 const kind=ev.type;
 if(kind==='hit'&&!ev.afterFilm)view?.queueSignature?.(ev.skill??ev.emergency,ev.contact);
 if(kind==='tactical'&&!ev.filmed){const a=ev.side===1?match?.state.opponent:match?.state.player;
  if(a)view?.queueSignature?.(ev.skill,{x:a.x,y:1.14,z:a.z},true);
 }
 const court=match?.state.court||prefs.court;
 if(kind==='emergencyImpact'){
  tennisSound.play({...ev,type:'hit',court});
  impact(ev);
 }else if(!(kind==='hit'&&ev.afterFilm)&&!((kind==='emergency'||kind==='tactical')&&ev.filmed)){
  tennisSound.play({...ev,court});
  if(kind==='hit'||kind==='damage'||kind==='bounce'&&landingStrength(ev)>0)impact(ev);
 }
 if(kind==='hit'){
  $('callout').hidden=true;callUntil=0;if(ev.side===0||ev.side==='player'){hitCount++;if(ev.skill)usedSkills++;const levels=awardHit(profile),rlevels=awardRacketHit(profile);if(rlevels)match?.setRacketLevel(racketMastery(profile).level);saveProfile();updateProfileUI();if(levels&&rlevels)flash('選手＋球拍 升級！各 +1 點',1.6);else if(rlevels)flash('球拍熟練 Lv.'+racketMastery(profile).level+'　+1 配點',1.6);else if(levels)flash('升級 Lv.'+profile.level+'　+1 技能點',1.6);else if(ev.countered)flash('成功破解 '+(book[ev.countered]?.name||'必殺球')+'！',1.05);else if(ev.stroke==='volley'||ev.kind==='volley')flash('截擊！',.75);else if(ev.stroke==='smash'||ev.kind==='smash')flash('殺球！',.75)}}
 if(kind==='hit'&&ev.side===0&&match?.state.championFlash?.age<.06)flash('◆ '+match.state.championFlash.name+'！',1.35);
 if(kind==='counterTeleport'&&ev.side===0)flash('瞬移反擊',.65);
 if(kind==='hit'&&ev.castSkill==='superCounter')flash('超級反擊',1.35);
 if(kind==='fatigue'&&ev.bonusDrain)flash((ev.side===0?'己方':'對手')+'耐力 −'+ev.bonusDrain+'（月亮球）',.9);

 if(kind==='point'){const prefix=ev.side===0||ev.winner===0?'得分！':'對手得分';flash(prefix+(ev.reason&&/耐力|體力|球拍|拍弦|疲勞/.test(ev.reason)?' · '+ev.reason:''),1.1)}
 else if(kind==='arrayDrain'||(kind==='fatigue'&&ev.arrayDrain)){staminaRefillUntil[ev.side]=0;flash('萬拍歸宗・'+(ev.side===0?'己方':'對手')+'耐力 −'+Math.round(ev.arrayDrainAmount),.85)}
 else if((kind==='fatigue'||kind==='runFatigue')&&ev.recovered&&!ev.missed){staminaRefillUntil[ev.side]=now+1.35;flash((ev.side===0?'你的':'對手的')+'耐力耗盡・回滿',1.1)}
 else if(kind==='championPassive'){flash('◆ '+ev.name+'！',1.35)}
 else if(kind==='emergency'){if(ev.automatic)stopMove();flash(ev.automatic?'自動飛撲救球！':EMERGENCY_SKILLS[ev.skill].name+'・預備',1.25)}
 else if(kind==='emergencyHit'){if(ev.firstUse)usedSkills++;flash(ev.skill==='rescue'?'極限救回・高吊球！':'太極・引球回擊',.85)}
 else if(kind==='tactical'){usedSkills++;flash(book[ev.skill].name+'！'+(ev.multiplier>1?Math.round((ev.multiplier-1)*100)+'% · ':'')+ev.duration+' 秒',1.1)}
 else if(kind==='damage'&&match?.state.phase!=='damage')flash((ev.side===0?'你':'對手')+(ev.kind==='drop'?'球拍脫手！':'拍弦破裂！'),1.3);
 else if(kind==='game')flash(ev.side===0||ev.winner===0?'拿下一局！':'對手拿下一局',1.3);
 else if(kind==='racketStarDrain'&&ev.side===0&&ev.amount>0)flash('星弦共振 · 星能 −'+Math.round(ev.amount),1.2);
 else if(kind==='miss'&&!ev.cinematic)flash(ev.reason==='fatigue'?(ev.side===0?'己方':'對手')+'耐力不足・失誤':'再抓準擊球時機',.65);
}
function setButtons(){
 $('surfaceOptions').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.court===prefs.court)));
 $('difficultyOptions').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.difficulty===prefs.difficulty)));
 const ai=AI_SKILL_PROFILES[prefs.difficulty];$('opponentStyle').textContent=ai.name+'｜'+[...ai.baseline,...ai.net,ai.serve].map(k=>book[k].name).join(' · ');
}
function startMatch(isTour=false,majorId=null){
 view?.clearSignature?.();
 const major=isTour?majorById(majorId):null;
 if(isTour&&!major)return;
 majorTicket=major?beginMajor(profile,major.id):null;
 if(majorTicket)saveProfile();
 victoryFilm?.dispose();victoryFilm=null;view?.setLiveCinema?.(prefs.liveCinema&&!reduceMotion?.matches);mode=isTour?'tour':'quick';
 const stage=major?major.stages[majorTicket.index]:{court:prefs.court,difficulty:prefs.difficulty,name:opponents[prefs.difficulty]};
 const audioCourt=['aus','usa'].includes(major?.id)?major.id:stage.court;tennisSound.stopPreview();parentUnlock(audioCourt);
 showingResult=false;paused=false;staminaRefillUntil=[0,0];hitCount=maxRally=usedSkills=0;callUntil=0;stopMove();
 ui.results.hidden=true;ui.menu.hidden=true;ui.hud.hidden=false;ui.film.hidden=true;game.classList.remove('film','ending','final-reaction');$('endHud').hidden=true;
 activeDifficulty=stage.difficulty;view.setCourt(stage.court,major?.id??null);view.setRival?.(major?stage.id:'quick-'+stage.difficulty);view.setRacket?.(profile.equipped);match=createMatch({difficulty:stage.difficulty,court:stage.court,gamesToWin:stage.games||2,rivalProfile:major?stage:null,racketId:profile.equipped,cinematics:prefs.cinematics,strictLoadout:true,unifiedSlots:true,animateServe:true,loadout:[...profile.loadout],racketSkill:profile.racketTechnique,emergencyUnlocked:[...profile.specialBooks],stats:effectiveStats(profile),ranks:profile.ranks,racketPowerRank:racketMastery(profile).stats.power,racketLevel:racketMastery(profile).level,onEvent:events});
 match.state.musicCourt=audioCourt;makeSkillButtons();updateProfileUI();measureHUD();
 started=true;
 $('matchTag').textContent=isTour?stage.round+' · '+(majorTicket.index+1)+'/10':'快速對戰';
 $('rivalName').textContent=stage.name.split('／')[0];document.querySelector('.scoreline.foe strong').textContent=major?stage.name.split('／')[0]:'AI';$('surfaceLabel').textContent=major?.venue??courtNames[stage.court];
 updateHUD(match.state);
 const ready=()=>{victoryFilm=null;paused=false;flash(match.state.server===0?'輕觸球場發球':'接發球準備',1.25)};
 if(major&&majorTicket.index===0&&prefs.cinematics){
  paused=true;
  try{victoryFilm=playMajorFilm({container:game,tournament:major,reduced:!!reduceMotion?.matches,event:'intro',title:stage.round,subtitle:major.venue+' · 對戰 '+stage.name,sound:prefs.sound,quality:prefs.quality,onFinish:ready})}catch{ready()}
 }else ready();
}
function toMenu(){
 victoryFilm?.dispose();victoryFilm=null;view?.setLiveCinema?.(false);started=false;paused=false;showingResult=false;stopMove();match=null;ui.results.hidden=true;ui.menu.hidden=false;ui.hud.hidden=true;ui.film.hidden=true;
 game.classList.remove('film','aiming','ending','final-reaction');$('endHud').hidden=true;$('aimHud').hidden=true;view.setCourt(prefs.court);setButtons();updateProfileUI();
}
function result(s){
 if(showingResult)return;
 showingResult=true;stopMove();ui.hud.hidden=true;$('endHud').hidden=true;game.classList.remove('ending','final-reaction');
 const win=s.winner===0,majorRecord=mode==='tour'?recordMajor(profile,majorTicket,win):null;
 if(mode==='tour'&&!majorRecord){toMenu();openDialog('league');return}
 const reward=settleMatch(profile,{won:win,difficulty:activeDifficulty});
 if(majorRecord){
  profile.coins=Math.min(1e8,profile.coins+majorRecord.gold);
  reward.gold+=majorRecord.gold;reward.xp+=majorRecord.xp;
  reward.levels+=awardXp(profile,majorRecord.xp);
  if(majorRecord.racket&&!awardChampionRacket(profile,majorRecord.racket))majorRecord.racket=null;
 }
 saveProfile();updateProfileUI();
 const title=majorRecord?(win?majorRecord.label+'！':majorRecord.label):win?'精彩勝利！':'惜敗，再一局！';
 $('resultTitle').textContent=title;
 $('resultSub').textContent=majorRecord?majorRecord.major.name+' · '+majorRecord.stage.round+' · '+majorRecord.stage.name:'快速對戰 · '+difficultyNames[prefs.difficulty];
 $('resultScore').textContent=s.games.join(' : ');
 $('resultDetails').textContent='己方擊球 '+hitCount+' 拍　最長來回 '+maxRally+' 拍　必殺技 '+usedSkills+' 次';
 $('resultRewards').textContent=reward.gold?'金幣 +'+reward.gold+'　勝利 EXP +'+reward.xp+(reward.levels?'　升級 +'+reward.levels:'')+(majorRecord?.gold?'（含賽事獎金 '+majorRecord.gold+'）':''):'本場擊球經驗已儲存';
 $('resultStory').textContent=majorRecord?(majorRecord.racket?'已獲得冠軍球拍：'+RACKETS[majorRecord.racket].name+'。':'')+(majorRecord.slam?'四站大滿貫達成！':'')+(!win?'本屆已結束。下次參賽從資格賽開始。':''):'';
 $('nextMatch').textContent=majorRecord?(win&&majorRecord.event!=='champion'?'挑戰下一輪':'返回四大公開賽'):'再打一場';
 appendResult(browserStore,{win,champion:majorRecord?.event==='champion'});
 const reveal=()=>{victoryFilm=null;ui.results.hidden=false};
 const afterMajor=()=>{victoryFilm=null;if(majorRecord?.slam){try{victoryFilm=playSlamFilm({container:game,sound:prefs.sound,reduced:!!reduceMotion?.matches,onFinish:reveal});return}catch{}}reveal()};
 if(majorRecord?.event&&prefs.cinematics){
  try{victoryFilm=playMajorFilm({container:game,tournament:majorRecord.major,reduced:!!reduceMotion?.matches,event:majorRecord.event,title,subtitle:$('resultRewards').textContent+(majorRecord.event==='champion'?' · 冠軍球拍：'+RACKETS[majorRecord.major.racket].name:''),sound:prefs.sound,quality:prefs.quality,onFinish:afterMajor})}catch{afterMajor()}
 }else if(win&&!majorRecord&&prefs.cinematics&&!reduceMotion?.matches){
  try{victoryFilm=playVictoryFilm({container:game,title,subtitle:'勝利金幣 +'+reward.gold+' · EXP +'+reward.xp,final:false,sound:prefs.sound,quality:prefs.quality,onFinish:reveal})}catch{reveal()}
 }else reveal();
}
let aimChoiceSignature='';
function renderAimChoices(s){
 const ids=match?.aimAvailableSkills?.()||[],panel=$('aimSkill'),list=$('aimSkillChoices');
 panel.hidden=!ids.length;
 $('aimTitle').classList.toggle('multiAim',ids.length>1);
 const sig=ids.map(id=>id+':'+s.skillCosts[id]).join('|');
 if(sig!==aimChoiceSignature){aimChoiceSignature=sig;
  list.innerHTML=ids.map(id=>'<button type="button" class="aimSkill" data-aim-skill="'+id+'" style="--aim-skill:'+book[id].colors[0]+'" aria-label="施放'+book[id].name+'"><b>'+book[id].name+'</b><span>'+s.skillCosts[id]+' 星能</span><span class="aimSwipeCue" aria-hidden="true"><i></i><i></i></span></button>').join('');
  list.style.setProperty('--aim-count',ids.length||1);
 }
 $('aimSkillHint').textContent=gesture?.aimSkill?'放開施放 '+book[gesture.aimSkill]?.name:ids.length>1?'朝想用的招式箭頭上滑 · 放開施放':'向上滑施放';
 list.querySelectorAll('[data-aim-skill]').forEach(b=>b.classList.toggle('swipeSelected',b.dataset.aimSkill===gesture?.aimSkill));
}
function aimSwipeChoice(e){
 const ids=match?.aimAvailableSkills?.()||[],r=ui.court.getBoundingClientRect();
 const choices=ids.map((id,i)=>{const b=$('aimSkillChoices').querySelector('[data-aim-skill="'+id+'"]'),rect=b?.getBoundingClientRect();return {id,center:rect&&rect.width?(rect.left+rect.right)/2:r.left+r.width*(i+.5)/ids.length}});
 return chooseAimSkillSwipe(e.clientX-gesture.x,e.clientY-gesture.y,e.clientX,choices);
}
function updateHUD(s){
 const end=s.phase==='point'&&s.pointEnd;
 const final=!!end?.final,reacting=final&&end.age>=end.ballDuration;
 game.classList.toggle('ending',final);game.classList.toggle('final-reaction',!!reacting);
 const endHud=$('endHud'),mark=$('endMarker');
 endHud.hidden=!final;
 if(final){
   stopMove();$('callout').hidden=true;
   const headline=reacting?(end.side===0?'勝利！':'惜敗'):'最後一球';
   $('endHeadline').textContent=headline;
   $('endReason').textContent=reacting?'最終比分 '+s.games.join(' : '):endLabel(end)+(end.reason==='雙誤'?' · 雙誤':'');
   $('endCaption').textContent=reacting?(end.side===0?'精彩拿下比賽':'整理心情，下一場再戰'):(end.side===0?'己方得分':'對手得分');
   const pos=end.kind==='net'?end.impact:(end.age<end.landingAt?s.ball:end.impact);
   const p=view.getScreenPoint(pos.x,pos.y,pos.z);
   mark.hidden=reacting||!p.visible;
   if(!mark.hidden){mark.style.left=p.x+'px';mark.style.top=p.y+'px';}
 }else mark.hidden=true;
 const live=['serve','rally','point'].includes(s.phase)&&!final;
 const activeRegions=hudRegions;
 const point=s.pointLabels||s.points||[0,0]; const games=s.games||[0,0];
 $('pPoints').textContent=point[0];$('aPoints').textContent=point[1];$('pGames').textContent=games[0];$('aGames').textContent=games[1];
 $('servePlayer').classList.toggle('on',s.server===0);$('serveFoe').classList.toggle('on',s.server===1);
 for(const [i,key] of ['p','a'].entries()){
  const value=Math.max(0,Math.min(100,s.stamina?.[i]??100)),risk=s.fatigueRisk?.[i]??0;
  const cell=$(key+'Stamina');$(key+'StaminaFill').style.width=value+'%';$(key+'StaminaNum').textContent=Math.round(value);
  cell.classList.toggle('refilled',now<staminaRefillUntil[i]);cell.classList.toggle('low',value<=30);cell.classList.toggle('warn',value>30&&value<=55);
  cell.setAttribute('aria-label',(i===0?'己方':'對手')+'耐力 '+Math.round(value)+' / 100'+(now<staminaRefillUntil[i]?'，耗盡後自動回滿':'')+(risk>.01?'，疲勞額外失誤率 '+Math.round(risk*100)+'%':''));
  const effect=s.athleteStatus?.[i]?.kind||'';
  const label=STATUS_NAMES[effect]||'';
  if(cell.dataset.affliction!==effect){cell.dataset.affliction=effect;cell.querySelector('.statusTag').textContent=label}
  if(label)cell.setAttribute('aria-label',cell.getAttribute('aria-label')+'，'+label);
  cell.title=cell.getAttribute('aria-label');
  const rig=i?view?.opponentRig:view?.playerRig;
  const marker=live&&rig?headMeterLayout(view,rig,activeRegions):null;
  cell.hidden=!marker;
  if(marker){cell.style.left=marker.x+'px';cell.style.top=marker.y+'px';cell.style.setProperty('--meter-width',marker.width+'px');}

 }
 $('aiChargeNum').textContent='AI 星能 '+Math.floor(s.aiCharge??0);$('speed').textContent=(s.speed>0?Math.round(s.speed):'—')+' km/h';$('rally').textContent=(s.rally||0)+' 拍';maxRally=Math.max(maxRally,s.rally||0);
 const charge=Math.max(0,Math.min(100,s.charge||0));$('chargeFill').style.width=charge+'%';$('chargeNum').textContent=Math.floor(charge);
 $('armedText').textContent=s.armed?book[s.armed]?.name+' 預備':s.phase==='serve'?(s.server===0?'發球階段':'對手發球'):s.phase==='rally'?(s.player.z<8.5?'截擊區':'回球區'):'準備下一分';
 const lob=s.phase==='rally'?s.highLob:null;
 const lobSmashes=lob?.receiver===0&&!s.taiChi? s.loadout.filter(id=>book[id]?.stroke==='smash'&&charge>=s.skillCosts[id]&&match?.canArmSkill(id)):[];
 $('skills').querySelectorAll('[data-skill]').forEach(b=>{
  const k=b.dataset.skill;
  if(k==='rescue'){
   const spec=EMERGENCY_SKILLS.rescue,status=match?.rescueStatus()||'已啟用',meta=b.querySelector('small');
   b.classList.toggle('rescueReady',status==='已啟用'||status==='飛撲中');
   b.classList.toggle('energyLocked',status!=='已啟用'&&status!=='飛撲中');
   const label=(s.emergency?.rescue??spec.uses)+'/'+spec.uses+' · '+status;
   if(meta.textContent!==label)meta.textContent=label;b.title=spec.desc;return
  }
  if(k==='taichi'){
   const spec=EMERGENCY_SKILLS[k],reason=match?.emergencyStatus(k)||'',active=!!s.taiChi,meta=b.querySelector('small');
   b.disabled=!!reason;b.classList.toggle('armed',active);b.setAttribute('aria-pressed',String(active));
   const pending=active&&!s.taiChi.counted;const label=(s.emergency?.[k]??spec.uses)+'/'+spec.uses+' · '+(pending?'未扣次數':reason||'可施放');if(meta.textContent!==label)meta.textContent=label;b.title=reason||spec.desc;return
  }
  const spec=book[k]; if(!spec)return;const cost=s.skillCosts?.[k]??skillEnergyCost(spec),reason=match?.skillStatus(k)||''; b.disabled=!match||!!reason;
  const meta=b.querySelector('small');const pending=match?.skillReadiness(k)||'';const label=reason||(pending?pending+' · '+cost:spec.tactical?'強化 · '+cost:spec.allCourt?'全場 · '+cost:spec.defense?'防禦 · '+cost:skillZone(spec)+' · '+cost);if(meta.textContent!==label)meta.textContent=label;
  const armed=s.armed===k||!!s.tacticalBuffs?.[k];const opportunity=lobSmashes.includes(k);b.classList.toggle('smashReady',opportunity&&!armed);if(opportunity&&!armed&&!reason)meta.textContent='可扣殺 · '+cost;b.classList.toggle('armed',armed);b.classList.toggle('buffActive',!!s.tacticalBuffs?.[k]);b.setAttribute('aria-pressed',String(armed));
  b.title=b.disabled?reason:spec.tactical?'立即施放 · 各自冷卻':'點選預備此招';
 });
 const ready=Boolean(s.canHit)&&s.phase==='rally'&&(s.timeToHit??1)<=.68;
 $('touchGuide').classList.toggle('ready',ready);
 $('touchGuide').classList.toggle('lob-guide',!!lob&&!s.taiChi&&s.player.swing?.kind!=='rescue');
 let message=s.message||'';
 let title,tip;
 if(s.phase==='serve'){title=s.serveMotion?'拋球準備發球':s.server===0?(s.armed&&book[s.armed]?.racket?'特殊發球已預備':view.openingFrame?'開場 · 輕觸發球':'輕觸球場發球'):'接發球準備';tip=match?.serveLock(0)?'己方'+serveLockLabel(match.serveLock(0))+'封鎖中':match?.serveLock(1)?'對手'+serveLockLabel(match.serveLock(1))+'封鎖中':'發球專用技僅在己方發球時開放'}
 else if(s.phase==='point'){title=message||'下一分準備';tip='發球及比分會自動接續'}
 else if(s.phase==='rescue'){title='自動飛撲救球！';tip='原地蓄力起跳・觸球才扣次數與星能'}
 else if(s.player.swing?.kind==='rescue'){title='救球成功！';tip='持拍翻滾・落地回穩'}
 else if(s.taiChi){title='太極・原地運勁';tip=s.taiChi.counted?'本分自動回擊，不再扣星能':'首次回擊才扣次數及星能'}
 else if(lob){
  const source=lob.side===0?'你':'對手';
  title=lob.cause==='forced'?source+'被迫回成高吊球':lob.cause==='fatigue'?source+'耐力不足 · 高吊球':lob.cause==='rescue'?'飛撲救回 · 高吊球':source+'打出高吊球';
  if(lobSmashes.length)title+=book[s.armed]?.stroke==='smash'?' · 扣殺已預備':' · 可扣殺';
  else if(lob.receiver===1&&s.smashCue?.side===1)title+=' · 對手準備扣殺';
  tip=lobSmashes.length?'點選亮起的扣殺技':'';
 }
 else if(s.phase==='rally'&&match?.returnSkillSealed(0)){title='銀月封技 · 僅普通回球';tip='移向落點，或長按瞄準'}
 else if(s.phase==='rally'&&match?.returnSkillSealed(1)){title='銀月封技 · 對手首拍';tip='對手這一拍只能普通回球'}
 else if(s.phase==='rally'&&s.armed==='windVolley'){title='影分身預備';tip='來球進入網前即截擊'}
 else if(match?.canRequestAim?.()){title='觸碰球場・慢動作瞄準';tip='觸碰後選落點，有技能可上滑'}
 else if(s.skillTarget){title=book[s.armed]?.name+' 預備';tip='自動移位；搖桿可接管'}
 else if(ready){title='自動擊球範圍內';tip='輕觸球場進入慢動作瞄準'}
 else if(s.phase==='rally'&&s.incoming){title=s.player.z<8.5?'移到來球路線':'拖曳追向金色接球點';tip=''}
 else{title='準備下一球';tip='觀察對手球路'}
 $('phaseText').textContent=title;$('phaseTip').textContent=tip;
 const timer=$('timingMeter');timer.classList.toggle('active',!!s.incoming&&s.phase==='rally');
 $('timingFill').style.width=(ready?100:Math.max(0,Math.min(100,100*(1-(s.timeToHit||0)/1.2))))+'%';

 const aiming=s.phase==='aim'&&s.aimFocus;
 $('aimHud').hidden=!aiming;game.classList.toggle('aiming',!!aiming);
 if(aiming){renderAimChoices(s); $('joystick').hidden=true;$('aimDot').style.left=(100*(s.aimFocus.x+3.8)/7.6)+'%';$('aimDot').style.top=(100*(s.aimFocus.z+11.35)/9.15)+'%';$('aimTimer').style.width=(100*Math.max(0,1-s.aimFocus.age/s.aimFocus.duration))+'%';$('aimLocation').textContent=(s.aimFocus.x<-.6?'左側':s.aimFocus.x>.6?'右側':'中央')+' · '+(s.aimFocus.z<-8?'深區':s.aimFocus.z<-5?'中場':'網前')}
 const d=s.phase==='damage'&&s.damage,q=s.phase==='counter'&&s.counter,c=s.cinematic;
 const type=d?(d.seismic?'earth':d.fireBreak?'fire':'star'):signatureElement(q?.skill??c?.skill);
 if(type&&ui.film.dataset.element!==type)ui.film.dataset.element=type;
 else if(!type&&ui.film.dataset.element)delete ui.film.dataset.element;
 const beat=signatureBeat(c??q);
 if(beat!==null&&beat>=0&&beat<.70)ui.film.dataset.impact='true';
 else if(ui.film.dataset.impact)delete ui.film.dataset.impact;
 if(d){ui.film.hidden=false;game.classList.add('film');stopMove();$('filmKicker').textContent=d.seismic?'SEISMIC IMPACT · 岩震破招':d.fireBreak?'FLAME IMPACT · 火焰斷線':d.fatigue?'BREAKING POINT · 體力不足':'SHOCK IMPACT · 特殊失誤';$('filmName').textContent=d.kind==='drop'?'球拍脫手！':'拍弦破裂！';$('filmDesc').textContent=(d.side===0?'你':'對手')+(d.seismic?'被岩震震掉球拍':d.fireBreak?'的拍線被燒斷':d.fatigue?'已經握不住球拍':'無法承受來球衝擊')+(d.age>1.75?(d.side===0?' · 對手得分':' · 你得分'):'');ui.film.querySelector('.filmProgress i').style.width=Math.min(100,100*d.age/d.duration)+'%'}
 else if(q){ui.film.hidden=false;game.classList.add('film');stopMove();$('filmKicker').textContent='COUNTER SHOT · 破招成功';$('filmName').textContent='極限回擊！';$('filmDesc').textContent=(q.side===0?'己方':'對手')+'成功回擊 '+(book[q.skill]?.name||'必殺球');ui.film.querySelector('.filmProgress i').style.width=Math.min(100,100*q.age/q.duration)+'%'}
 else if(c&&s.phase==='cinematic'){
  ui.film.hidden=false;game.classList.add('film');stopMove();
  $('filmKicker').textContent=c.feature==='emergency'?'STELLAR DEFENSE · 極限救援':c.feature==='tactical'?'STELLAR TACTIC · 戰術強化':c.countered&&!c.copiedSkill?'COUNTER SIGNATURE · 破招反擊':c.side===1?'RIVAL SIGNATURE · 對手必殺':'STELLAR SIGNATURE';
  const spec=EMERGENCY_SKILLS[c.skill]??book[c.skill];
  $('filmName').textContent=c.copiedSkill?'超級反擊':spec?.name||'星能必殺';
  $('filmDesc').textContent=c.copiedSkill?'':c.skill==='rescue'?'蹬地飛撲・挑出高吊球':c.skill==='taichi'?'原地運勁・引球回擊':describeSkill(c.skill,spec,c.rank);
  ui.film.querySelector('.filmProgress i').style.width=Math.min(100,100*c.age/c.duration)+'%'
 }
 else{ui.film.hidden=true;game.classList.remove('film')}
 if(s.phase==='match')result(s)
}

function updateProfileUI(){
 $('xpLevel').textContent='Lv.'+profile.level;$('xpNum').textContent=profile.xp+'/'+xpNeeded(profile.level)+' EXP';
 $('xpFill').style.width=(100*profile.xp/xpNeeded(profile.level))+'%';$('matchGold').textContent='◈ '+profile.coins;
 $('treeBadge').textContent=profile.points?String(profile.points):'';
 $('menuLevel').textContent='Lv.'+profile.level+' · '+profile.points+' 點';
 $('menuCoins').textContent='◈ '+profile.coins;
 $('leagueStatus').textContent=MAJORS.filter(m=>majorProgress(profile,m.id).championships>0).length+' / 4 站奪冠';
 $('menuLoadout').textContent=profile.ownedSkills.length+' / '+ELEMENTS.length+' 球技 · '+profile.wins+' 勝／'+profile.played+' 場';
 const m=racketMastery(profile);const maxed=m.level>=racketMaxLevel(profile.equipped);
 $('racketStatus').textContent=RACKETS[profile.equipped].name+' · 熟練 Lv.'+m.level;
 $('racketXpLevel').textContent='球拍 Lv.'+m.level;$('racketXpNum').textContent=maxed?'已滿級':m.xp+'/'+masteryXpNeeded(m.level)+' EXP';
 $('racketXpFill').style.width=(maxed?100:100*m.xp/masteryXpNeeded(m.level))+'%';$('racketPointBtn').textContent=m.points?'配點 +'+m.points:'熟練度';
 $('racketPointBtn').classList.toggle('hasPoints',m.points>0);$('racketPointBtn').setAttribute('aria-label','球拍熟練度 '+m.points+' 點可用');
}
function makeSkillButtons(){
 const keys=match?[...match.state.slotLoadout,match.state.racketSkill||null]:[...profile.loadout,profile.racketTechnique];
 $('skills').classList.add('four');$('skills').classList.remove('five');
 $('skills').innerHTML=keys.map((id,index)=>{if(!id){const label=index<3?'欄位 '+(index+1):'發球';return '<button type="button" class="skill lockedSkill" aria-label="'+label+'未配置" disabled><span class="skillType">'+label+'</span><b>未配置</b><small>賽前選擇</small></button>' }if(id==='rescue')return '<div class="skill specialSlot rescuePassive rescueReady" data-skill="rescue" style="--skill:#fbb66a"><span class="skillType">'+(index+1)+' · 自動</span><b>飛撲救球</b><small>1/1 · 已啟用</small></div>';if(id==='taichi'){const k=EMERGENCY_SKILLS[id];return '<button type="button" class="skill specialSlot" aria-label="'+k.name+'" data-skill="'+id+'" aria-pressed="false" style="--skill:#91efdb"><span class="skillType">'+(index+1)+' · 特殊</span><b>'+k.name+'</b><small>'+k.uses+' 次／局</small></button>'}const k=book[id],cost=match?.state.skillCosts?.[id]??skillEnergyCost(k);return '<button type="button" class="skill '+(k.racket?'racket':'')+'" aria-label="'+k.name+'" data-skill="'+id+'" aria-pressed="false" style="--skill:'+k.colors[0]+'"><span class="skillType">'+(index<3?(index+1)+' · ':'')+(k.tactical?'戰術':k.defense?'防禦':k.racket?'球拍／發球':k.stroke==='volley'?'截擊':k.stroke==='smash'?'扣殺':'底線')+'</span><b>'+k.name+'</b><small>'+skillZone(k)+' · '+cost+'</small></button>'}).join('');
}
function triggerSkill(key){if(!match||!key||key==='rescue')return false;parentUnlock();if(key==='taichi'){if(!match.emergencyStatus(key)){stopMove();return match.activateEmergency(key)}return false}return match.armSkill(key)}
$('skills').onclick=e=>{const b=e.target.closest('button[data-skill]');if(!b||b.disabled||!match)return;triggerSkill(b.dataset.skill);updateHUD(match.state)};
function applyProfile(){saveProfile();updateProfileUI();if(match){match.setStats(effectiveStats(profile),profile.ranks,racketMastery(profile).stats.power,racketMastery(profile).level);updateHUD(match.state)}}
function statLabel(k){return STATS[k]?.name||k}
function renderTree(){
 $('dialogTitle').textContent='選手技能樹';
 $('dialogContent').innerHTML=renderPlayerTreeHTML(profile,{skills:SKILLS,skillSeries,skillGroups,racketBook:book,emergencySkills:EMERGENCY_SKILLS});
}
const racketDescription=(id,r)=>r.awardOnly?(MAJORS.find(m=>m.racket===id)?.name||'四大公開賽')+'冠軍限定球拍':r.desc;
const passiveHTML=(id,r,level)=>{const label=racketPassiveLabel(id,level);return label?'<small>被動：'+label+'</small>':r.passive?'<small>被動：'+r.passive.name+' · '+r.passive.desc+'</small>':'';};
const masteryText={range:'接球半徑 +0.035m／點（高階 +0.022m）',speed:'每點擊球時機容許 +0.025秒',power:'球速倍率 +4.8%／點（高階 +2.5%）',agility:'跑速 +0.48m/s／點（高階 +0.22）'};
function renderMastery(){
 if(!profile.owned.includes(masterySelected))masterySelected=profile.equipped;
 const id=masterySelected,r=RACKETS[id],m=racketMastery(profile,id),maxed=m.level>=racketMaxLevel(id);
 $('dialogTitle').textContent='球拍熟練度';
 const choose=profile.owned.map(k=>{const v=racketMastery(profile,k);return '<button class="loadChoice" data-mastery="'+k+'" aria-pressed="'+(id===k)+'" style="--branch:'+racketColors[k]+'"><strong>'+RACKETS[k].name+'</strong><small>Lv.'+v.level+' · '+v.points+' 點'+(k===profile.equipped?' · 裝備中':'')+'</small></button>'}).join('');
 const cards=Object.entries(r.growth).map(([k,cap])=>'<div class="masteryStat"><div><strong>'+statLabel(k)+'</strong><small>'+masteryText[k]+(k==='power'&&growthPreview(r.skill,book[r.skill],m.stats.power)?'<br>'+growthPreview(r.skill,book[r.skill],m.stats.power)+'（前 3 點）':'')+'</small><small>配點 '+m.stats[k]+'/'+cap+'　球拍原始加成 +'+(r.bonus[k]||0)+'</small></div><button class="plus" data-racket-invest="'+id+':'+k+'" aria-label="提升'+r.name+statLabel(k)+'" '+(!m.points||m.stats[k]>=cap?'disabled':'')+'>+</button></div>').join('');
 $('dialogContent').innerHTML='<p>每次成功發球或回球，僅目前裝備的球拍獲得 1 EXP，每升一級取得獨立 1 點。選手與球拍點數互不消耗；合計能力超過 8 點部分採高階遞減加成。</p><div class="loadoutChoices">'+choose+'</div><div class="masteryHead" style="--branch:'+racketColors[id]+'"><div><strong>'+r.name+'</strong><small>專屬發球：'+book[r.skill].name+' · '+book[r.skill].cost+' 星能</small><small>'+racketDescription(id,r)+'</small>'+passiveHTML(id,r,m.level)+(racketEffectLabel(r.skill,m.stats.power)?'<small>'+racketEffectLabel(r.skill,m.stats.power)+'</small>':'')+'</div><b>Lv.'+m.level+' / '+racketMaxLevel(id)+'</b><div class="masteryBar"><i style="width:'+(maxed?100:100*m.xp/masteryXpNeeded(m.level))+'%"></i></div><div class="masteryMeta"><span>'+(maxed?'已滿熟練':m.xp+' / '+masteryXpNeeded(m.level)+' EXP')+'</span><span>累計擊球 '+m.hits+' 拍</span><span>可用 '+m.points+' 點</span></div></div><div class="masteryStats">'+cards+'</div><button id="backPlayerTree" class="secondary" style="margin-top:12px">返回選手技能樹</button>';
}
function shopTabs(active){
 return '<div class="shopTabs"><button data-shop-tab="skill" aria-pressed="'+(active==='skill')+'">球技商店</button><button data-shop-tab="racket" aria-pressed="'+(active==='racket')+'">球拍商店</button></div>';
}
function renderSkillShop(){
 ui.dialog.dataset.view='skillShop';
 $('dialogTitle').textContent='星速球技商店';
 const card=id=>{const k=SKILLS[id],owned=profile.ownedSkills.includes(id),price=SKILL_PRICES[id],afford=profile.coins>=price;
  return '<article class="skillShopCard" style="--branch:'+k.colors[0]+'"><div class="shop-art skill-art"><img src="'+skillCover(id)+'" alt="" loading="lazy" decoding="async" width="300" height="300"></div><div class="item-copy"><strong>'+k.name+'</strong><small>'+skillZone(k)+' · '+skillEnergyCost(k,owned?profile.ranks[id]:0)+' 星能'+(owned?' · 階級 '+profile.ranks[id]+'/3':'')+'</small><p>'+describeSkill(id,k,profile.ranks[id])+'</p></div><button data-buy-skill="'+id+'" '+(owned||!afford||started&&!showingResult?'disabled':'')+' aria-label="'+(owned?'已擁有':'購買')+k.name+'">'+(owned?'已擁有':'◈ '+price+' 購買')+'</button></article>'};
 const groups=skillGroups.map(g=>'<h3 class="treeTitle">'+g.name+'</h3><div class="skillShopList">'+g.ids.map(card).join('')+'</div>').join('');
 const books=Object.entries(SPECIAL_BOOKS).map(([id,item])=>{const spec=EMERGENCY_SKILLS[id],owned=profile.specialBooks.includes(id);return '<article class="skillShopCard specialBook" style="--branch:'+(id==='rescue'?'#fbb66a':'#91efdb')+'"><div class="shop-art skill-art"><img src="assets/ui/book-'+id+'.webp" alt="" loading="lazy" decoding="async" width="360" height="360"><span class="art-badge">專屬秘傳</span></div><div class="item-copy"><strong>'+item.name+'</strong><small>每局 '+spec.uses+' 次 · '+(id==='rescue'?'無星能門檻':'需滿星能')+'</small><p>'+spec.desc+'</p></div><button data-buy-book="'+id+'" '+(owned||profile.coins<item.price||started&&!showingResult?'disabled':'')+' aria-label="'+(owned?'已學習':'購買')+item.name+'">'+(owned?'已學習':'◈ '+item.price.toLocaleString('zh-TW')+' 購買')+'</button></article>'}).join('');
 $('dialogContent').innerHTML=shopTabs('skill')+'<div class="treeSummary">金幣 ◈ '+profile.coins+'<small>球技 '+profile.ownedSkills.length+' / '+ELEMENTS.length+' · 秘傳 '+profile.specialBooks.length+' / 2</small></div><p>勝利取得金幣，可永久解鎖球技。</p><h3 class="treeTitle">專屬特殊技能書</h3><p>飛撲救球自動觸發，太極需手動。首次確實回擊才扣星能與次數；太極同一分內不重複扣除。</p><div class="skillShopList">'+books+'</div>'+groups;
}
function renderShop(){
 ui.dialog.dataset.view='shop';
 $('dialogTitle').textContent='星速球拍商店';
 const list=Object.entries(RACKETS).map(([id,r])=>{const owned=profile.owned.includes(id),active=profile.equipped===id;const price=racketPurchasePrice(profile,id);const bonus=Object.entries(r.bonus).map(([k,v])=>statLabel(k)+' +'+v).join(' · ')||'無額外加成';const m=owned?racketMastery(profile,id):null;return '<article class="rackCard '+(r.awardOnly?'champion-racket':'')+'" style="--racket:'+racketColors[id]+'"><div class="shop-art racket-art"><img src="assets/ui/racket-'+id+'.webp" alt="" loading="lazy" decoding="async" width="252" height="420">'+(r.awardOnly?'<span class="art-badge">冠軍限定</span>':'')+'</div><div class="item-copy"><strong>'+r.name+'</strong><small>'+racketDescription(id,r)+'</small><div class="bonus">'+bonus+'</div><div class="special">◆ 專屬發球：'+book[r.skill].name+'</div><small>'+describeSkill(r.skill,book[r.skill],m?.stats.power)+'</small>'+passiveHTML(id,r,m?.level)+(m?'<button data-open-mastery="'+id+'" class="masteryMini">Lv.'+m.level+' 熟練度 · '+m.points+' 點</button>':'')+'</div><button class="'+(active?'equipped':'')+'" data-racket="'+id+'" '+(active||!owned&&(price===null||profile.coins<price)?'disabled':'')+'>'+(active?'已裝備':owned?'裝備':price===null?'冠軍限定':'◈ '+price.toLocaleString('zh-TW')+' 購買')+'</button></article>'}).join('');
 $('dialogContent').innerHTML=shopTabs('racket')+'<div class="treeSummary">金幣 ◈ '+profile.coins+'<small>僅比賽獲勝獎勵</small></div><p>每支球拍都有專屬發球及獨立熟練度。球拍與強化技能疊加時，機率合計最高 '+RACKET_STACK_CAP+'%。冠軍限定球拍必須奪冠取得。</p><div class="rackList">'+list+'</div>';
}
function renderLoadout(){
 const major=majorById(matchSetup?.majorId),r=major?majorProgress(profile,major.id):null;
 $('dialogTitle').textContent=major?major.name+' · '+major.stages[r.status==='playing'?r.next:0].round:'準備出戰';
 const art=(id,type='skill')=>'<img src="'+(type==='skill'?skillCover(id):'assets/ui/'+type+'-'+id+'.webp')+'" alt="" width="64" height="64" decoding="async">';
 const slotCards=selectedDraft.map((id,i)=>{
  const emergency=Object.hasOwn(EMERGENCY_SKILLS,id),k=emergency?EMERGENCY_SKILLS[id]:SKILLS[id],color=emergency?(id==='rescue'?'#fbb66a':'#91efdb'):k?.colors[0]||'#c8d4e2';
  return '<button type="button" class="freeSlot" data-select-slot="'+i+'" aria-pressed="'+(draftSlot===i)+'" style="--branch:'+color+'">'+(id?art(id,emergency?'book':'skill'):'<span class="emptySlot" aria-hidden="true">＋</span>')+'<small>欄位 '+(i+1)+'</small><strong>'+(k?k.name:'未配置')+'</strong></button>'
 }).join('');
 const slots='<section class="loadSection"><div class="loadSectionHead"><h3>自由球技 <small>'+selectedDraft.filter(Boolean).length+'/3</small></h3><button type="button" class="clearLoad" data-clear-slot="'+draftSlot+'" '+(!selectedDraft[draftSlot]?'disabled':'')+'>清空第 '+(draftSlot+1)+' 欄</button></div><div class="freeSlotGrid">'+slotCards+'</div><div class="loadHint">選擇欄位，再點選一般、特殊或戰術球技；同類可搭配。</div></section>';
 const emergency=Object.entries(EMERGENCY_SKILLS).filter(([id])=>profile.specialBooks.includes(id)).map(([id,k])=>{
  const at=selectedDraft.indexOf(id),active=at===draftSlot;
  return '<button type="button" class="specialSelect" data-loadout="'+id+'" aria-pressed="'+active+'" style="--branch:'+(id==='rescue'?'#fbb66a':'#91efdb')+'">'+art(id,'book')+'<span><strong>'+k.name+'</strong><small>'+k.uses+' 次／局 · '+(id==='rescue'?'漏接自動救球':'手動施放')+ ' · 觸球扣全星能</small><b>'+(at>=0?'✓ 欄位 '+(at+1):'＋ 選入欄位 '+(draftSlot+1))+'</b></span></button>';
 }).join('');
 const specials=emergency?'<section class="loadSection"><div class="loadSectionHead"><h3>已學特殊技能</h3></div><div class="specialGrid">'+emergency+'</div></section>':'';
 const filters=[['all','全部'],['0','底線'],['1','截擊'],['2','扣殺'],['3','全場']];
 const filterBar='<div class="loadFilters" aria-label="球技分類">'+filters.map(([id,label])=>'<button type="button" data-load-filter="'+id+'" aria-pressed="'+(draftFilter===id)+'">'+label+'</button>').join('')+'</div>';
 const groupIds=skillGroups.slice(0,4).flatMap((g,i)=>draftFilter==='all'||draftFilter===String(i)?g.ids:[]).filter(id=>profile.ownedSkills.includes(id));
 const loadCards=groupIds.map(id=>{const k=SKILLS[id],at=selectedDraft.indexOf(id),selected=at===draftSlot;return '<button type="button" data-loadout="'+id+'" class="loadSkill" style="--branch:'+k.colors[0]+'" aria-pressed="'+selected+'" title="'+describeSkill(id,k,profile.ranks[id])+'">'+art(id)+'<strong>'+k.name+'</strong><small>'+(at>=0?'欄 '+(at+1):skillZone(k))+' · '+skillEnergyCost(k,profile.ranks[id])+'</small></button>'}).join('');
 const skills='<section class="loadSection"><div class="loadSectionHead"><h3>已學球技</h3><small>星能消耗</small></div>'+filterBar+(loadCards?'<div class="loadSkillGrid">'+loadCards+'</div>':'<p class="loadHint">尚未學習此類球技，可在商店購買。</p>')+'</section>';
 const tacticCards=TACTICAL_IDS.filter(id=>profile.ownedSkills.includes(id)).map(id=>{const k=SKILLS[id],at=selectedDraft.indexOf(id);return '<button type="button" data-loadout="'+id+'" class="tacticSelect" style="--branch:'+k.colors[0]+'" aria-pressed="'+(at===draftSlot)+'" title="'+describeSkill(id,k,profile.ranks[id])+'">'+art(id)+'<span>'+k.name+'<small>'+skillEnergyCost(k,profile.ranks[id])+' 星能 · '+(at>=0?'欄位 '+(at+1):'選入欄位 '+(draftSlot+1))+'</small></span></button>'}).join('');
 const tactics='<section class="loadSection"><div class="loadSectionHead"><h3>戰術強化</h3></div>'+(tacticCards?'<div class="tacticGrid">'+tacticCards+'</div>':'<p class="loadHint">尚未學習戰術，可於球技商店購買。</p>')+'</section>';
 const racketCards=profile.owned.map(id=>{
  const racket=RACKETS[id],tech=book[racket.skill],level=racketMastery(profile,id).level,chosen=id===draftRacket;
  return '<button type="button" class="racketPick" data-draft-racket="'+id+'" aria-pressed="'+chosen+'" style="--racket-accent:'+racketColors[id]+'">'+art(id,'racket')+'<span class="racketPickInfo"><strong>'+racket.name+'</strong><small>熟練 Lv.'+level+'</small><span>'+tech.name+' · '+tech.cost+' 星能</span>'+(racketEffectLabel(racket.skill)?'<small>'+racketEffectLabel(racket.skill,racketMastery(profile,id).stats.power)+'</small>':'')+(racketPassiveLabel(id,level)?'<small>'+racketPassiveLabel(id,level)+'</small>':'')+'</span><span class="racketPickMark" aria-hidden="true">'+(chosen?'✓ 已選':'選用')+'</span></button>';
 }).join('');
 const rackets='<section class="loadSection loadEquipment"><div class="loadSectionHead"><h3>出戰球拍</h3><small>發球技隨球拍切換</small></div><div class="racketPickGrid" role="group" aria-label="選擇出戰球拍">'+racketCards+'</div></section>';
 $('dialogContent').innerHTML='<div class="loadScroll"><div class="loadHero"><span>STELLAR TENNIS</span><strong>出戰裝備</strong><small>球拍與球技配置</small></div>'+rackets+slots+skills+specials+tactics+'</div><div class="loadConfirm"><span>'+selectedDraft.filter(Boolean).length+' / 3 自由球技</span><button type="button" id="confirmLoadout" class="primary" '+(!validLoadout(selectedDraft,profile.ownedSkills,profile.specialBooks)||!racketTechniques(draftRacket).includes(draftTechnique)?'disabled':'')+'>確定出戰</button></div>';
}
function refreshLoadout(){
 const body=$('dialogContent'),scroll=body.querySelector('.loadScroll').scrollTop,active=document.activeElement;
 const attributes=['data-draft-racket','data-select-slot','data-load-filter','data-loadout','data-clear-slot'];
 const key=attributes.find(attr=>active?.hasAttribute(attr)),value=key?active.getAttribute(key):null;
 renderLoadout();
 if(key){const options=Array.from(body.querySelectorAll('['+key+']'));const target=options.find(el=>el.getAttribute(key)===value)??body.querySelector('[data-select-slot="'+draftSlot+'"]');target?.focus({preventScroll:true})}
 body.querySelector('.loadScroll').scrollTop=scroll;
}
function chooseLoadout(isTour=false,majorId=null){
 if(isTour&&!majorById(majorId))return;
 matchSetup={isTour,majorId};selectedDraft=normalizeLoadout(profile.loadout,profile.ownedSkills,profile.specialBooks);draftSlot=0;draftFilter="all";draftRacket=profile.equipped;draftTechnique=profile.racketTechnique;openDialog('loadout');$('dialogContent').parentElement.scrollTop=0;$('dialogContent').scrollTop=0
}
function renderLeague(){
 ui.dialog.dataset.view='league';
 $('dialogTitle').textContent='四大網球公開賽';
 const trophies=MAJORS.filter(m=>majorProgress(profile,m.id).championships>0).length;
 const cards=MAJORS.map((major,i)=>{
  const r=majorProgress(profile,major.id),stage=major.stages[r.status==='playing'?r.next:0];
  const current=r.status==='new'?0:r.next;
  const bracket=major.stages.map(({round,index,name})=>{
   const active=index===current&&r.status!=='champion',done=index<current;
   return '<li class="'+(active?'is-current':done?'is-cleared':'')+'" '+(active?'aria-current="step"':'')+'><span>'+round+'</span><small>'+name+'</small></li>';
  }).join('');
  return '<article class="leagueChapter major-card '+(r.championships?'cleared':'current')+'" data-venue="'+major.id+'"><div class="major-cardHero"><img src="assets/ui/venue-'+major.id+'.webp" width="800" height="450" alt="" loading="lazy" decoding="async"><div class="major-overlay"></div><div class="major-cardHeader"><span class="major-number">'+String(i+1).padStart(2,'0')+' / 04</span><div class="major-heading"><strong>'+major.name+'</strong><small>'+major.venue+' · '+major.surface+'</small></div><b class="major-status">'+placementLabel(r)+'</b></div></div><div class="major-cardContent"><p class="major-next"><strong>'+stage.round+'</strong><span>對手 '+stage.name+' · 先取 '+stage.games+' 局'+(r.championships?' · 累計 '+r.championships+' 冠':'')+'</span></p><details class="major-bracket"><summary>10 輪賽程與獎勵</summary><ol>'+bracket+'</ol><small>晉級八強 +150、四強 +280、決賽 +450、奪冠 +750 金幣，另加選手 EXP。</small></details><div class="leagueChapterFoot"><small>冠軍限定：'+(RACKETS[major.racket]?.name??'專屬球拍')+'</small><button data-major="'+major.id+'">'+(r.status==='playing'?'繼續本屆':r.status==='new'?'參加會外賽':'重新參賽')+'</button></div></div></article>';
 }).join('');
 $('dialogContent').innerHTML='<div class="leagueSummary"><strong>大滿貫旅程</strong><span>'+trophies+' / 4 站奪冠</span><div><i style="width:'+25*trophies+'%"></i></div></div><p class="major-intro">三輪會外賽＋七輪正賽，四站獨立存檔。八強起有獎勵，冠軍解鎖限定球拍。</p><details class="major-rules"><summary>賽制與獎勵規則</summary><p>會外賽至16強先取2局；八強／四強3局；決賽4局。落敗可從會外賽重新挑戰，四站全冠另有一次大滿貫獎勵。本作為原創模擬賽事，非官方賽事。</p></details><div class="leagueList">'+cards+'</div>';
 if(hasGrandSlam(MAJORS,id=>majorProgress(profile,id))){const replay=document.createElement('button');replay.type='button';replay.className='slam-replay';replay.id='replaySlamFilm';replay.textContent='▶ 重溫四大滿貫捧盃電影';$('dialogContent').querySelector('.leagueSummary').after(replay)}
}
function openDialog(kind){
 if(victoryFilm||match?.state.pointEnd?.final&&!showingResult)return;
 paused=true;stopMove();dialogKind=kind;ui.dialog.dataset.view=kind;
 if(kind==='tree'){renderTree();$('dialogContent').parentElement.scrollTop=0;$('dialogContent').scrollTop=0}else if(kind==='shop')renderShop();else if(kind==='skillShop')renderSkillShop();else if(kind==='loadout')renderLoadout();else if(kind==='mastery')renderMastery();else if(kind==='league')renderLeague();
 else{
 const isSettings=kind==='settings';
 $('dialogTitle').textContent=isSettings?'遊戲設定':'指尖網球玩法';
 $('dialogContent').innerHTML=isSettings?
 '<div class="switchRow"><div><strong>電影式動畫</strong><small>包含飛撲救球、太極首次回擊、戰術強化、必殺、破招和勝敗特寫。關閉後仍保留技能特效與最後落球。</small></div><input type="checkbox" id="movieSetting" aria-label="電影式動畫" '+(prefs.cinematics?'checked':'')+'></div><div class="switchRow"><div><strong>全場電影式實戰鏡頭</strong><small>電影調色、球路追焦、動態取景及球尾光跡；不暫停、不改變操作。關閉可回固定球場視角。</small></div><input type="checkbox" id="liveMovieSetting" aria-label="全場電影式實戰鏡頭" '+(prefs.liveCinema?'checked':'')+'></div><div class="switchRow"><div><strong>遊戲音效</strong><small>真實授權錄音混合技能音效與口號；第三拍起播放音樂，得分／失分時停樂並輕播掌聲。</small></div><input type="checkbox" id="soundSetting" aria-label="遊戲音效" '+(prefs.sound?'checked':'')+'></div><button class="secondary" id="audioPreview" style="margin:8px 0">▶ 試聽音樂、口號與掌聲（8 秒）</button><p id="audioPreviewStatus" role="status" style="font-size:12px;margin:0 0 12px">若聽不到，請開啟遊戲音效及手機媒體音量。<br><a href="assets/arena-audio/CREDITS.txt" target="_blank" rel="noopener">音效素材授權與來源</a></p><div class="switchRow"><div><strong>擊球震感</strong><small>擊球與技能球落地的畫面震感，支援手機會短震。</small></div><input type="checkbox" id="hapticSetting" aria-label="擊球震感" '+(prefs.haptics?'checked':'')+'></div><div class="switchRow"><div><strong>3D 畫質</strong><small>自動依裝置效能調整；超高畫質最高 4K 等效，耗電較高。</small></div><select id="qualitySetting" aria-label="3D 畫質"><option value="auto" '+(prefs.quality==='auto'?'selected':'')+'>自動</option><option value="low" '+(prefs.quality==='low'?'selected':'')+'>流暢</option><option value="ultra" '+(prefs.quality==='ultra'?'selected':'')+'>超高畫質</option></select></div><button class="secondary" id="howTo">查看操作說明</button>'+ (started&&!showingResult?'<button class="secondary" id="quitMatch" style="margin-top:8px">離開本場並返回主選單（保留輪次）</button>':''):
 '<p><b>移動</b>：按住球場拖曳追球，放手即停止。</p><p><b>發球／回球</b>：己方發球時輕觸畫面；來球進圈自動回擊。</p><p><b>瞄準</b>：可回球時輕觸或按住球場，選落點後放手或確認擊球。</p><p><a href="guide.html?v=56" target="_blank" rel="noopener">開啟圖解操作</a></p>';
 if(isSettings){
  const details=document.createElement('small');
  details.className='render-note';
  details.textContent=view.cpu?'此瀏覽器使用相容繪圖。可在模型檢視器查看完整網格。':'WebGL 即時 3D · 自動模式依畫面更新速度調整解析度。';
  const inspect=document.createElement('a');inspect.href='model.html';inspect.textContent='檢視選手、球拍與動作';inspect.target='_blank';inspect.rel='noopener';
  details.append(document.createElement('br'),inspect);
  $('qualitySetting').parentElement.after(details);
  $('audioPreview').onclick=()=>{if(!prefs.sound){prefs.sound=true;$('soundSetting').checked=true;tennisSound.setSound(true);fx?.setSound(true);persist()}const label=$('audioPreviewStatus');tennisSound.preview(match?.state.musicCourt||match?.state.court||prefs.court,step=>{if(label)label.textContent=step})};$('liveMovieSetting').onchange=e=>{prefs.liveCinema=e.target.checked;view?.setLiveCinema?.(started&&prefs.liveCinema&&!reduceMotion?.matches);persist()};$('qualitySetting').onchange=e=>{prefs.quality=e.target.value;view?.setQuality?.(prefs.quality);persist()};$('hapticSetting').onchange=e=>{prefs.haptics=e.target.checked;persist()};$('movieSetting').onchange=e=>{prefs.cinematics=e.target.checked;match?.setCinematics(prefs.cinematics);persist()};$('soundSetting').onchange=e=>{prefs.sound=e.target.checked;fx?.setSound(prefs.sound);tennisSound.setSound(prefs.sound);if(prefs.sound)parentUnlock();persist()};$('howTo').onclick=()=>window.open('guide.html?v=56','_blank','noopener');const quit=$('quitMatch');if(quit)quit.onclick=()=>{ui.dialog.close();toMenu()}}
 }
 if(!ui.dialog.open)ui.dialog.showModal();
}
$('dialogContent').onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.id==='replaySlamFilm'&&hasGrandSlam(MAJORS,id=>majorProgress(profile,id))){ui.dialog.close();try{victoryFilm=playSlamFilm({container:game,sound:prefs.sound,reduced:!!reduceMotion?.matches,onFinish:()=>{victoryFilm=null;openDialog('league')}})}catch{victoryFilm=null;openDialog('league')}return}
 if(btn.dataset.major){chooseLoadout(true,btn.dataset.major);return}
 if(btn.dataset.shopTab){openDialog(btn.dataset.shopTab==='skill'?'skillShop':'shop');return}
 if(btn.dataset.buyBook){if(started&&!showingResult)return;const scroll=$('dialogContent').parentElement.scrollTop;if(purchaseSpecialBook(profile,btn.dataset.buyBook)){saveProfile();updateProfileUI();renderSkillShop();$('dialogContent').parentElement.scrollTop=scroll}return}
 if(btn.dataset.buySkill){if(started&&!showingResult)return;const scroll=$('dialogContent').parentElement.scrollTop;if(purchaseSkill(profile,btn.dataset.buySkill)){saveProfile();updateProfileUI();renderSkillShop();$('dialogContent').parentElement.scrollTop=scroll}return}
 if(btn.id==='openMastery'||btn.dataset.openMastery){masterySelected=btn.dataset.openMastery||profile.equipped;openDialog('mastery');return}
 if(btn.id==='backPlayerTree'){openDialog('tree');return}
 if(btn.dataset.mastery){masterySelected=btn.dataset.mastery;renderMastery();return}
 if(btn.dataset.racketInvest){const [id,stat]=btn.dataset.racketInvest.split(':');const scroll=$('dialogContent').parentElement.scrollTop;if(investRacket(profile,id,stat)){applyProfile();renderMastery();$('dialogContent').parentElement.scrollTop=scroll}return}

 if(btn.dataset.invest){const [type,id]=btn.dataset.invest.split(':');const content=$('dialogContent'),parent=content.parentElement,y=content.scrollTop,py=parent.scrollTop;if(invest(profile,type,id)){applyProfile();renderTree();content.scrollTop=y;parent.scrollTop=py;content.querySelector('[data-invest="'+type+':'+id+'"]:not(:disabled)')?.focus({preventScroll:true})}return}
 if(btn.dataset.racket){const id=btn.dataset.racket;if(started&&!showingResult)return;if(profile.owned.includes(id)||purchase(profile,id)){equipRacket(profile,id);saveProfile();updateProfileUI();view.setRacket?.(profile.equipped);renderShop()}return}
 if(btn.dataset.loadFilter){draftFilter=btn.dataset.loadFilter;refreshLoadout();return}
 if(btn.dataset.selectSlot!==undefined){draftSlot=Number(btn.dataset.selectSlot);refreshLoadout();return}
 if(btn.dataset.clearSlot!==undefined){selectedDraft=placeSkill(selectedDraft,Number(btn.dataset.clearSlot),null,profile.ownedSkills,profile.specialBooks);refreshLoadout();return}
 if(btn.dataset.loadout){const id=btn.dataset.loadout;if(!profile.ownedSkills.includes(id)&&!profile.specialBooks.includes(id))return;selectedDraft=placeSkill(selectedDraft,draftSlot,id,profile.ownedSkills,profile.specialBooks);refreshLoadout();return}
 if(btn.dataset.draftRacket&&dialogKind==='loadout'){const id=btn.dataset.draftRacket;if(!profile.owned.includes(id)||id===draftRacket)return;draftRacket=id;draftTechnique=RACKETS[id].skill;refreshLoadout();return}
 if(btn.dataset.draftTech){draftTechnique=btn.dataset.draftTech;refreshLoadout();return}
 if(btn.id==='confirmLoadout'&&validLoadout(selectedDraft,profile.ownedSkills,profile.specialBooks)&&matchSetup){const {isTour,majorId}=matchSetup;profile.loadout=[...selectedDraft];profile.tacticalSkill=selectedDraft.find(id=>TACTICAL_IDS.includes(id))||null;profile.emergencyLoadout=normalizeEmergencyLoadout(selectedDraft,profile.specialBooks);equipRacket(profile,draftRacket);profile.racketTechnique=RACKETS[draftRacket].skill;saveProfile();matchSetup=null;ui.dialog.close();startMatch(isTour,majorId)}
};
ui.dialog.addEventListener('close',()=>{tennisSound.stopPreview();if(!victoryFilm)paused=false;lastTime=performance.now()});
$('closeDialog').onclick=()=>ui.dialog.close();$('settings').onclick=()=>openDialog('settings');$('menuSettings').onclick=()=>openDialog('settings');$('treeBtn').onclick=() => openDialog('tree');$('menuTree').onclick=()=>openDialog('tree');$('shopBtn').onclick=()=>openDialog('skillShop');$('racketPointBtn').onclick=()=>{masterySelected=profile.equipped;openDialog('mastery')};
$('surfaceOptions').onclick=e=>{const k=e.target.closest('[data-court]')?.dataset.court;if(k){prefs.court=k;view?.setCourt(k);setButtons();persist()}};
$('difficultyOptions').onclick=e=>{const k=e.target.closest('[data-difficulty]')?.dataset.difficulty;if(k){prefs.difficulty=k;setButtons();persist()}};
$('quickStart').onclick=()=>chooseLoadout(false);
$('tourStart').onclick=()=>openDialog('league');
$('nextMatch').onclick=()=>{if(mode==='tour'){const id=majorTicket?.id;if(id&&majorProgress(profile,id).status==='playing')chooseLoadout(true,id);else{toMenu();openDialog('league')}}else chooseLoadout(false)};
$('backMenu').onclick=toMenu;
$('skipFilm').onclick=()=>match?.state.phase==='damage'?match.skipDamage():match?.state.phase==='counter'?match.skipCounter():match?.skipCinematic();
function stopMove(){gesture=null;keyboardHeld.clear();match?.setMove(0,0);$('joystick').hidden=true;$('joystickKnob').style.transform='';}
const activeInput=()=>started&&!paused&&!showingResult&&match&&!match.state.pointEnd?.final&&match.state.phase!=='cinematic'&&match.state.phase!=='damage'&&match.state.phase!=='counter'&&match.state.phase!=='match';
ui.court.addEventListener('pointerdown',e=>{
 if(!activeInput()||e.button>0||gesture)return;
 e.preventDefault();parentUnlock();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,aiming:false};
 if(match.state.phase==='aim'){gesture.aiming=true;gesture.selecting=true;aimAt(e);gesture.origin={x:match.state.aimFocus.x,z:match.state.aimFocus.z};try{ui.court.setPointerCapture(e.pointerId)}catch{};return}
 if(match.requestAim?.()){gesture.aiming=true;try{ui.court.setPointerCapture(e.pointerId)}catch{};return}
 const stick=$('joystick');stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.hidden=false;
 try{ui.court.setPointerCapture(e.pointerId)}catch{};match.setMove(0,0);
 if(match.state.phase==='serve'&&match.state.server===0)match.serveWhenReady();
});
ui.court.addEventListener('pointermove',e=>{
 if(!gesture||e.pointerId!==gesture.id)return;
 if(!activeInput()){stopMove();return}
 if(match.state.phase==='aim'){
   gesture.aiming=true;$('joystick').hidden=true;
   if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8){
     gesture.moved=true;const r=ui.court.getBoundingClientRect(),a=match.state.aimFocus;
     if(!gesture.origin)gesture.origin={x:a.x,z:a.z};
     const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
     const skill=aimSwipeChoice(e);
     if(skill){if(match.aimAvailableSkills().length===1){match.commitAim(skill);stopMove();return}
       gesture.aimSkill=skill;renderAimChoices(match.state);return
     }
     gesture.aimSkill=null;
     match.setAimTarget(gesture.origin.x+(e.clientX-gesture.x)*7.6/(r.width*.65),gesture.origin.z+(e.clientY-gesture.y)*9.15/(r.height*.40));
   }
   return;
 }
 if(gesture.aiming)return;
 if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>12)gesture.moved=true;
 const r=($('joystick').offsetWidth||116)*.38;
 const v=joystickVector(gesture,{x:e.clientX,y:e.clientY},r),dx=v.x,dz=v.z;
 $('joystickKnob').style.transform='translate('+dx*r+'px,'+dz*r+'px)';
 match.setMove(dx,dz)
});
function aimAt(e){const r=ui.court.getBoundingClientRect();const p=view.aimPoint?.(e.clientX-r.left,e.clientY-r.top);if(p)match.setAimTarget(p.x,p.z)}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])ui.court.addEventListener(name,e=>{
  if(gesture?.id!==e.pointerId)return;
  if(name==='pointerup'&&match?.state.phase==='aim'){const skill=aimSwipeChoice(e);if(skill)match.commitAim(skill);else if(gesture.moved||gesture.selecting)match.commitAim();}
  stopMove()
 });
 const pad=$('aimPad');
 function padTarget(e){const r=pad.getBoundingClientRect();match?.setAimTarget((e.clientX-r.left)/r.width*7.6-3.8,(e.clientY-r.top)/r.height*9.15-11.35)}
 pad.addEventListener('pointerdown',e=>{if(match?.state.phase!=='aim')return;e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch{};padTarget(e)});
 pad.addEventListener('pointermove',e=>{if(pad.hasPointerCapture(e.pointerId))padTarget(e)});
 $('aimSkillChoices').onclick=e=>{const key=e.target.closest('[data-aim-skill]')?.dataset.aimSkill;if(key&&match?.commitAim(key))stopMove()};
 $('aimCommit').onclick=()=>{match?.commitAim();stopMove()};
 $('aimCancel').onclick=()=>{match?.commitAim();stopMove()};
function keyboardMove(){
 const x=Number(keyboardHeld.has('ArrowRight')||keyboardHeld.has('KeyD'))-Number(keyboardHeld.has('ArrowLeft')||keyboardHeld.has('KeyA'));
 const z=Number(keyboardHeld.has('ArrowDown')||keyboardHeld.has('KeyS'))-Number(keyboardHeld.has('ArrowUp')||keyboardHeld.has('KeyW'));
 const m=Math.max(1,Math.hypot(x,z));match?.setMove(x/m,z/m)
}
const moveKeys=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyW','KeyA','KeyS','KeyD'];
document.addEventListener('keydown',e=>{
 if(ui.dialog.open||!started)return;
 if(e.code==='Escape'){e.preventDefault();if(victoryFilm){victoryFilm.skip();return}if(match?.state.phase==='cinematic')match.skipCinematic();else if(match?.state.phase==='damage')match.skipDamage();else if(match?.state.phase==='counter')match.skipCounter();else if(match?.state.phase==='aim')match.commitAim();else openDialog('settings');return}
 if(!activeInput())return;
 if(moveKeys.includes(e.code)){e.preventDefault();if(match.state.phase==='aim'){const a=match.state.aimFocus;match.setAimTarget(a.x+(e.code==='ArrowRight'||e.code==='KeyD'?.5:e.code==='ArrowLeft'||e.code==='KeyA'?-.5:0),a.z+(e.code==='ArrowDown'||e.code==='KeyS'?.6:e.code==='ArrowUp'||e.code==='KeyW'?-.6:0));return}keyboardHeld.add(e.code);keyboardMove();return}
 if(e.repeat)return;
 if(e.code==='Space'||e.code==='Enter'){if(e.code==='Enter'&&e.target?.tagName==='BUTTON')return;e.preventDefault();if(match.state.phase==='aim')match.commitAim();else if(!match.requestAim?.())match.serveWhenReady();return}
 if(match.state.phase==='aim'&&['Digit1','Digit2','Digit3'].includes(e.code)){const key=match.state.loadout[Number(e.code.slice(-1))-1];if(match.aimAvailableSkills().includes(key)){e.preventDefault();match.commitAim(key)}return}
 if(match.state.phase==='aim'&&e.code==='KeyF'){const key=match.aimAvailableSkill();if(key){e.preventDefault();match.commitAim(key)}return}
 if(e.code==='KeyT'){match.activateEmergency('taichi');updateHUD(match.state);return}
 const slot=['Digit1','Digit2','Digit3','Digit4'].indexOf(e.code);if(slot>=0){const list=[...match.state.slotLoadout,match.state.racketSkill||null];if(list[slot])triggerSkill(list[slot]);updateHUD(match.state)}
});
document.addEventListener('keyup',e=>{if(keyboardHeld.delete(e.code))keyboardMove()});
window.addEventListener('blur',()=>{stopMove();lastTime=performance.now()});
document.addEventListener('visibilitychange',()=>{stopMove();lastTime=performance.now()});
let lastHudTs=-Infinity,lastHudPhase=null;
function loop(ts){
 const dt=Math.min(.08,Math.max(0,(ts-(lastTime||ts))/1000));lastTime=ts;now+=dt;
 if(started&&match&&!paused&&!document.hidden&&!showingResult){
   if(gesture&&!gesture.moved&&!gesture.aiming&&match.state.phase==='rally'&&match.requestAim?.()){gesture.aiming=true;$('joystick').hidden=true}
   match.update(dt);
 }
 const s=activeState(),viewDt=paused||document.hidden?0:dt;
 // Keep the simulation/3D/input cadence intact, but avoid expensive DOM HUD
 // reconciliation during static result/cinema overlays or in hidden tabs.
 const live=started&&!paused&&!victoryFilm&&!showingResult&&!document.hidden;
 if(live){view.render(s,viewDt);renderLiveFinish(s,viewDt)}
 tennisSound.track(s,live?dt:0,live?view.entryWave:null);
 if(started&&match&&!showingResult&&!victoryFilm&&!document.hidden){
   const phaseChanged=s.phase!==lastHudPhase;
   if(phaseChanged||ts-lastHudTs>=31){lastHudPhase=s.phase;lastHudTs=ts;updateHUD(s)}
   if(callUntil&&now>=callUntil){$('callout').hidden=true;callUntil=0}
 }else{lastHudPhase=null;lastHudTs=-Infinity}
 requestAnimationFrame(loop);
}
function boot(){
 try{
  view=createScene(ui.court,{quality:prefs.quality,liveCinema:false}); fx=createEffects(view.T,view);view.setEffects(fx);fx.setSound(prefs.sound);tennisSound.setSound(prefs.sound);
  const dock=document.querySelector('.skillsDock');
  if(globalThis.ResizeObserver){const obs=new ResizeObserver(measureHUD);obs.observe(dock);obs.observe(document.querySelector('.scoreboard'));obs.observe(game)}
  window.addEventListener('resize',()=>{view.resize();measureHUD()});view.resize();view.setCourt(prefs.court);view.setRacket?.(profile.equipped);setButtons();makeSkillButtons();updateProfileUI();saveProfile();
  ui.loading.hidden=true;ui.hud.hidden=true;requestAnimationFrame(loop);
 }catch(e){console.error(e);ui.loading.innerHTML='<p>球場無法啟動，請重新整理。<br>'+String(e.message||e).replace(/[<>]/g,'')+'</p>'}
}
function initialize(){
 // Ignore all retired test-grant URLs; this never reads or mutates legacy saves.
 const raw=new URLSearchParams(location.hash.slice(1));
 if(raw.has('gift')){raw.delete('gift');try{history.replaceState(null,'',location.pathname+location.search+(raw.size?'#'+raw.toString():''))}catch{}}
 boot();
}
initialize();
