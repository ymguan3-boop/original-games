import {CHAMPION_RACKETS} from './champion-rackets.mjs?v=98';
import {restoreTournaments} from './tournaments.mjs?v=24';
import {blankLeague,restoreLeague,clearLeagueStage,canEnterLeague} from './league.mjs';
// Browser-local original tennis RPG progression. No payments, all coins earned in matches.
// Production keys remain stable across updates. Never read trial keys.
export const PROFILE_KEY='stellar-tennis-public-career-v1';
export const RESULTS_KEY='stellar-tennis-public-results-v1';
export const LEGACY_PROFILE_KEY='stellar-tennis-profile-v2';
export const ELEMENTS=Object.freeze(['fire','ice','wind','lightning','water','earth','windVolley','thunderSmash','iceVolley','waterVolley','fireSmash','earthSmash','superCounter','moonLob','powerSurge','speedSurge','starBloom','starEclipse','staminaHex']);
export const SKILL_CATEGORIES=Object.freeze([[...ELEMENTS.slice(0,6),'superCounter','moonLob'],['windVolley','iceVolley','waterVolley'],['thunderSmash','fireSmash','earthSmash']]);
export const TACTICAL_IDS=Object.freeze(['powerSurge','speedSurge','starBloom','starEclipse','staminaHex']);
export const normalizeTactical=(id,owned=INITIAL_SKILLS)=>TACTICAL_IDS.includes(id)&&owned.includes(id)?id:null;
export const skillCategory=id=>SKILL_CATEGORIES.findIndex(g=>g.includes(id));
export const SKILL_PRICES=Object.freeze({fire:0,ice:75,wind:90,lightning:180,water:110,earth:120,windVolley:90,iceVolley:115,waterVolley:130,thunderSmash:170,fireSmash:155,earthSmash:140,superCounter:165,moonLob:110,powerSurge:150,speedSurge:130,starBloom:220,starEclipse:260,staminaHex:300});
export const SPECIAL_BOOKS=Object.freeze({
 rescue:{name:'飛撲救球・秘傳書',price:1800},
 taichi:{name:'太極・奧義秘傳書',price:3600}
});
// Old saves equipped every purchased book automatically. Explicit empty arrays are intentional.
export function normalizeEmergencyLoadout(selected,owned=[]){
 const books=Array.isArray(owned)?owned:[];
 return [...new Set(Array.isArray(selected)?selected:books)].filter(id=>Object.hasOwn(SPECIAL_BOOKS,id)&&books.includes(id));
}
export function purchaseSpecialBook(p,id){
 const book=SPECIAL_BOOKS[id];if(!Object.hasOwn(SPECIAL_BOOKS,id)||!book||p.specialBooks.includes(id)||p.coins<book.price)return false;
 p.coins-=book.price;p.specialBooks.push(id);
 p.loadout=normalizeLoadout(p.loadout,p.ownedSkills,p.specialBooks);
 if(p.loadout.includes(null))p.loadout[p.loadout.indexOf(null)]=id;
 p.emergencyLoadout=normalizeEmergencyLoadout(p.loadout,p.specialBooks);return true;
}
export const INITIAL_SKILLS=Object.freeze(['fire']);
// V15: three ordered, freely assignable and distinct shot slots; no category lock.
export const isShotSkill=id=>SKILL_CATEGORIES.some(g=>g.includes(id));
export const isFreeSkill=(id,owned=INITIAL_SKILLS,books=[])=>((isShotSkill(id)||TACTICAL_IDS.includes(id))&&owned.includes(id))||Object.hasOwn(SPECIAL_BOOKS,id)&&books.includes(id);
export function normalizeLoadout(a,owned=INITIAL_SKILLS,books=[]){
 const unlocked=[...(Array.isArray(owned)?owned.filter(id=>isShotSkill(id)||TACTICAL_IDS.includes(id)):INITIAL_SKILLS),...normalizeEmergencyLoadout(books,books)];
 const saved=Array.isArray(a)?a:[],used=new Set();
 const out=Array.from({length:3},(_,i)=>{
  const id=saved[i];if(!unlocked.includes(id)||used.has(id))return null;
  used.add(id);return id
 });
 // Old/corrupt saves with no valid selections still begin with a usable shot.
 // An explicit three-empty-slot selection is intentional and remains empty.
 if(!out.some(Boolean)&&(saved.length!==3||saved.some(Boolean)))out[0]=unlocked.includes('fire')?'fire':unlocked[0]||null;
 return out;
}
export function placeSkill(a,slot,id,owned=INITIAL_SKILLS,books=[]){
 const out=normalizeLoadout(a,owned,books);
 if(!Number.isInteger(slot)||slot<0||slot>2)return out;
 if(id===null){out[slot]=null;return out}
 if(!isFreeSkill(id,owned,books))return out;
 const previous=out.indexOf(id),replaced=out[slot];
 if(previous===slot)return out;
 if(previous>=0)out[previous]=replaced;
 out[slot]=id;return out
}
export function purchaseSkill(p,id){
 if(!Object.hasOwn(SKILL_PRICES,id)||p.ownedSkills.includes(id)||p.coins<SKILL_PRICES[id])return false;
 p.coins-=SKILL_PRICES[id];p.ownedSkills.push(id);
 p.loadout=normalizeLoadout(p.loadout,p.ownedSkills,p.specialBooks);
 if(p.loadout.includes(null)&&!p.loadout.includes(id))p.loadout[p.loadout.indexOf(null)]=id;
 p.tacticalSkill=p.loadout.find(id=>TACTICAL_IDS.includes(id))||null;
 return true;
}
export function racketTechniques(id){return RACKETS[id]?[RACKETS[id].skill]:[]}
export const STATS=Object.freeze({range:{name:'擊球範圍',desc:'擴大自動回球判定半徑',cap:5},speed:{name:'揮拍速度',desc:'加快揮拍與判定時機',cap:5},power:{name:'擊球力量',desc:'增加球路飛行速度',cap:5},agility:{name:'跑動敏捷',desc:'提升追球移動速度',cap:5},accuracy:{name:'擊球準度',desc:'減少出界與掛網',cap:5},stability:{name:'穩定度',desc:'減少疲勞吊高球與掛網',cap:5}});
const RACKET_STATS=['range','speed','power','agility'];
const championRewards=Object.fromEntries(Object.entries(CHAMPION_RACKETS).map(([id,r])=>[id,{name:r.name,price:null,bonus:r.bonus,skin:id,skill:r.skill,growth:r.growth,desc:'冠軍限定 · '+r.passive.name+'：'+r.passive.desc,awardOnly:true,passive:r.passive}]));
export const RACKETS=Object.freeze({
 starter:{name:'晨星・初學拍',price:0,bonus:{},skin:'starter',skill:'racketPulse',growth:{range:3,speed:3,power:3,agility:3},desc:'均衡基礎球拍'},
 swift:{name:'疾風流線',price:90,bonus:{speed:2,agility:1},skin:'swift',skill:'racketGale',growth:{range:2,speed:4,power:2,agility:4},desc:'輕量快揮，專精速度與敏捷'},
 long:{name:'銀月長臂',price:130,bonus:{range:2},skin:'long',skill:'racketFrost',growth:{range:5,speed:2,power:2,agility:3},desc:'大拍面與長握把，專精擊球範圍'},
 power:{name:'赤焰動力',price:170,bonus:{power:3},skin:'power',skill:'racketBlaze',growth:{range:2,speed:2,power:5,agility:3},desc:'加強拍框彈性，專精擊球力量'},
 nova:{name:'星弦・耀光',price:280,bonus:{power:2,speed:1},skin:'nova',skill:'racketNova',growth:{range:2,speed:4,power:4,agility:2},desc:'旋轉控制兼顧揮拍速度與力量'},
 apex:{name:'星冠共振',price:460,bonus:{range:2,speed:2,power:2},skin:'apex',skill:'racketCrown',growth:{range:3,speed:3,power:3,agility:3},desc:'全能競技拍，攻守均衡'},
 ...championRewards
});
const blankRanks=(keys)=>Object.fromEntries(keys.map(k=>[k,0]));
export const masteryXpNeeded=level=>6+Math.min(24,Math.max(0,level-1)*2);
export const racketMaxLevel=id=>1+Object.values(RACKETS[id]?.growth||{}).reduce((a,b)=>a+b,0);
const freshMastery=()=>({level:1,xp:0,points:0,stats:blankRanks(RACKET_STATS),hits:0});
export function racketMastery(p,id=p.equipped){
 return p.owned.includes(id)?(p.mastery[id]??=freshMastery()):null;
}
export function awardRacketHit(p,id=p.equipped){
 const m=racketMastery(p,id);if(!m)return 0;
 m.hits=Math.min(1e8,m.hits+1);if(m.level>=racketMaxLevel(id))return 0;
 m.xp++;let levels=0;
 while(m.xp>=masteryXpNeeded(m.level)&&m.level<racketMaxLevel(id)){m.xp-=masteryXpNeeded(m.level);m.level++;m.points++;levels++;}
 if(m.level>=racketMaxLevel(id))m.xp=0;
 return levels;
}
export function investRacket(p,id,stat){
 const m=racketMastery(p,id),cap=RACKETS[id]?.growth?.[stat];
 if(!m||!cap||m.points<1||m.stats[stat]>=cap)return false;
 m.stats[stat]++;m.points--;return true;
}
export const xpNeeded=level=>5+Math.min(25,Math.max(0,level-1)*2);
const bounded=(n,l,h)=>Math.max(l,Math.min(h,Math.floor(Number(n)||0)));
export function blankProfile(){return {level:1,xp:0,points:0,coins:0,stats:blankRanks(Object.keys(STATS)),ranks:blankRanks(ELEMENTS),owned:['starter'],ownedSkills:[...INITIAL_SKILLS],specialBooks:[],emergencyLoadout:[],slotVersion:34,ownerGift29:false,equipped:'starter',loadout:normalizeLoadout([]),tacticalSkill:null,racketTechnique:'racketPulse',mastery:{starter:freshMastery()},wins:0,played:0,league:blankLeague(),tournaments:restoreTournaments(null)};}
export function restoreProfile(raw){
 const v=typeof raw==='string'?(()=>{try{return JSON.parse(raw)}catch{return null}})():raw;
 const p=blankProfile();if(!v||typeof v!=='object')return p;
 p.level=bounded(v.level,1,9999);p.xp=bounded(v.xp,0,xpNeeded(p.level)-1);p.points=bounded(v.points,0,p.level-1);p.coins=bounded(v.coins,0,1e8);p.ownerGift29=false;
 // Retired skill: refund the purchase once while preserving every other save field.
 if(Array.isArray(v.ownedSkills)&&v.ownedSkills.includes('fireRupture')&&!v.ownerTrialGrant)p.coins=Math.min(1e8,p.coins+360);
 p.specialBooks=[...new Set(Array.isArray(v.specialBooks)?v.specialBooks:[])].filter(k=>Object.hasOwn(SPECIAL_BOOKS,k));

 for(const k of Object.keys(STATS))p.stats[k]=bounded(v.stats?.[k],0,STATS[k].cap);
 p.ownedSkills=[...new Set([...INITIAL_SKILLS,...(Array.isArray(v.ownedSkills)?v.ownedSkills:[])])].filter(k=>ELEMENTS.includes(k));
 for(const k of ELEMENTS)p.ranks[k]=p.ownedSkills.includes(k)?bounded(v.ranks?.[k],0,3):0;
 let budget=p.level-1;
 for(const k of Object.keys(STATS)){p.stats[k]=Math.min(p.stats[k],budget);budget-=p.stats[k]}
 for(const k of ELEMENTS){p.ranks[k]=Math.min(p.ranks[k],budget);budget-=p.ranks[k]}
 p.points=budget;
 p.owned=[...new Set(['starter',...(Array.isArray(v.owned)?v.owned:[])])].filter(k=>Object.hasOwn(RACKETS,k));
 p.equipped=p.owned.includes(v.equipped)?v.equipped:'starter';
 // Preserve each saved slot, including empty slots, independent of category.
 p.loadout=normalizeLoadout(v.loadout,p.ownedSkills,p.specialBooks);
 // Migrate legacy independent specials only into available slots; never overwrite ordinary picks.
 if((Number(v.slotVersion)||0)<33&&!p.loadout.some(id=>Object.hasOwn(SPECIAL_BOOKS,id))){
  for(const id of normalizeEmergencyLoadout(v.emergencyLoadout,p.specialBooks)){
   const i=p.loadout.indexOf(null);if(i<0)break;p.loadout[i]=id;
  }
 }
 // V33 had one separate tactical slot. Preserve ownership; migrate into a free
 // numbered slot only. Full builds stay intact until the player edits them.
 const oldTactic=normalizeTactical(v.tacticalSkill,p.ownedSkills);
 if((Number(v.slotVersion)||0)<34&&oldTactic&&!p.loadout.includes(oldTactic)){
  const i=p.loadout.indexOf(null);if(i>=0)p.loadout[i]=oldTactic;
 }
 p.emergencyLoadout=normalizeEmergencyLoadout(p.loadout,p.specialBooks);p.tacticalSkill=p.loadout.find(id=>TACTICAL_IDS.includes(id))||null;
 p.racketTechnique=RACKETS[p.equipped].skill;
 p.mastery={};
 for(const id of p.owned){
  const r=v.mastery?.[id],m=freshMastery();p.mastery[id]=m;
  m.level=bounded(r?.level,1,racketMaxLevel(id));m.xp=m.level===racketMaxLevel(id)?0:bounded(r?.xp,0,masteryXpNeeded(m.level)-1);m.hits=bounded(r?.hits,0,1e8);
  let remaining=m.level-1;
  for(const k of RACKET_STATS){m.stats[k]=Math.min(remaining,bounded(r?.stats?.[k],0,RACKETS[id].growth[k]));remaining-=m.stats[k]}
  m.points=remaining;
 }
 p.league=restoreLeague(v.league);p.tournaments=restoreTournaments(v.tournaments);p.wins=bounded(v.wins,0,1e8);p.played=bounded(v.played,p.wins,1e8);return p;
}
export function awardXp(p,amount=1){let levels=0;if(p.level>=9999)return 0;p.xp+=bounded(amount,0,10000);while(p.xp>=xpNeeded(p.level)&&p.level<9999){p.xp-=xpNeeded(p.level);p.level++;p.points++;levels++}if(p.level>=9999)p.xp=0;return levels}
export function awardHit(p){return awardXp(p,1)}
export const winExperience=difficulty=>({easy:10,normal:15,hard:22}[difficulty]||15);
export function validLoadout(a,owned=INITIAL_SKILLS,books=[]){return Array.isArray(a)&&a.length===3&&a.every(id=>id===null||isFreeSkill(id,owned,books))&&new Set(a.filter(Boolean)).size===a.filter(Boolean).length}
export function invest(p,type,id){
 const bucket=type==='stat'?p.stats:type==='skill'?p.ranks:null;
 const cap=type==='stat'?STATS[id]?.cap:type==='skill'&&p.ownedSkills.includes(id)?3:0;
 if(!bucket||!cap||p.points<1||bucket[id]>=cap)return false;
 bucket[id]++;p.points--;return true;
}
// Public edition: champion rackets are earned through a tournament victory only.
export function racketPurchasePrice(p,id){if(!Object.hasOwn(RACKETS,id))return null;const r=RACKETS[id];return r.awardOnly?null:r.price}
export function purchase(p,id){const price=racketPurchasePrice(p,id);if(price===null||p.owned.includes(id)||p.coins<price)return false;p.coins-=price;p.owned.push(id);p.mastery[id]=freshMastery();return true}
export function awardChampionRacket(p,id){
 if(!Object.hasOwn(CHAMPION_RACKETS,id)||p.owned.includes(id))return false;
 p.owned.push(id);p.mastery[id]=freshMastery();return true;
}
export function equipRacket(p,id){if(!p.owned.includes(id)||!RACKETS[id])return false;p.equipped=id;p.racketTechnique=RACKETS[id].skill||'racketPulse';return true}
export function effectiveStats(p){const b=RACKETS[p.equipped]?.bonus||{},m=racketMastery(p)?.stats||{};return Object.fromEntries(Object.keys(STATS).map(k=>[k,(p.stats[k]||0)+(b[k]||0)+(m[k]||0)]))}
export function matchReward(p,won,difficulty,tournament=false){p.played++;if(!won)return 0;p.wins++;const reward=({easy:100,normal:145,hard:210}[difficulty]||145)+(tournament?25:0);p.coins=Math.min(1e8,p.coins+reward);return reward}

export function settleMatch(p,{won,difficulty,leagueIndex=null}){
 const league=leagueIndex!==null;
 if(league&&!canEnterLeague(p,leagueIndex))return {gold:0,xp:0,levels:0,clear:{first:false,bonus:0,xp:0,complete:false}};
 const gold=matchReward(p,won,difficulty,league);
 const clear=league?clearLeagueStage(p,leagueIndex,won):{first:false,bonus:0,xp:0,complete:false};
 const xp=(won?winExperience(difficulty):0)+clear.xp;
 const levels=awardXp(p,xp);return {gold:gold+clear.bonus,xp,levels,clear};
}
