import {CHAMPION_SERVES} from './champion-rackets.mjs?v=98';
// These values drive both gameplay and the player-facing upgrade previews.
export const DAMAGE_GROWTH=Object.freeze({
 fire:Object.freeze({kind:'strings',base:12,step:3}),
 fireSmash:Object.freeze({kind:'strings',base:20,step:4}),
 racketBlaze:Object.freeze({kind:'strings',base:12,step:3,racket:true}),
 earth:Object.freeze({kind:'drop',base:14,step:3}),
 earthSmash:Object.freeze({kind:'drop',base:22,step:4}),
 racketClaySun:Object.freeze({kind:'drop',base:12,step:3,racket:true})
});
export const novaLevel=n=>Math.max(1,Math.min(13,Math.floor(+n||1)));
export const novaPassive=level=>({drain:50,lob:30+2*(novaLevel(level)-1)});
export function crownServe(rank=0){
 const r=growthRank(rank);
 return {drop:30+4*r,strings:10+2*r,duration:5,rate:6+2*r};
}
export function racketPassiveLabel(id,level=1){
 if(id!=='nova')return '';
 const {drain,lob}=novaPassive(level);
 return '對手成功回擊後扣 '+drain+' 星能，'+lob+'% 機率回成高吊球。';
}
export const TACTIC_GROWTH=Object.freeze({starBloom:2,starEclipse:2,staminaHex:2});
export const growthRank=n=>Math.max(0,Math.min(3,Math.floor(+n||0)));
const TACTICAL_PRESSURE=Object.freeze({
 powerSurge:{strings:[8,3],drop:[6,2]},
 speedSurge:{lob:[12,4],net:[6,2]}
});
export function tacticalPressure(id,rank=0){
 const spec=Object.hasOwn(TACTICAL_PRESSURE,id)?TACTICAL_PRESSURE[id]:null;
 return spec?Object.fromEntries(Object.entries(spec).map(([key,[base,step]])=>[key,base+step*growthRank(rank)])):null;
}
const PRESSURE_LABELS={strings:'斷拍線',drop:'震掉球拍',lob:'迫出高吊球',net:'迫使掛網'};
export function damageEffect(id,rank=0){
 const spec=Object.hasOwn(DAMAGE_GROWTH,id)?DAMAGE_GROWTH[id]:null;
 if(!spec)return null;
 const percent=spec.base+spec.step*growthRank(rank);
 return {...spec,percent,chance:percent/100};
}
export const tacticalRate=(id,base,rank=0)=>(base??0)+(TACTIC_GROWTH[id]??0)*growthRank(rank);
export const SPECIAL_EFFORT=Object.freeze({
  fire:25,ice:18,wind:21,lightning:30,water:19,earth:25,
  windVolley:21,iceVolley:18,waterVolley:20,thunderSmash:30,fireSmash:29,earthSmash:28,superCounter:26,moonLob:15,
  racketPulse:18,racketGale:20,racketFrost:19,racketBlaze:26,racketNova:24,racketCrown:29,racketSouthernCross:25,racketClaySun:26,racketLawnBlade:22,racketNeonBreak:28
});
// The original heavy-impact and low-stamina modifiers still apply to
// incidental breaks. Upgrading the incoming skill adds 0.3 points per rank.
export function incidentalBreak(id,rank=0,reserve=100,impact=SPECIAL_EFFORT[id]??0){
 if(impact<24||id==='racketCrown'||Object.hasOwn(DAMAGE_GROWTH,id))return null;
 const chance=.012+(impact-24)*.002+growthRank(rank)*.003+(reserve<=12?.012:0);
 return {kind:'strings',chance,percent:Number((chance*100).toFixed(1))};
}
export const visibleDamage=(id,rank=0)=>damageEffect(id,rank)??incidentalBreak(id,rank);
const LOB_PRESSURE=Object.freeze({water:[16,4],waterVolley:[22,5],racketGale:[12,4]});
export function lobPressure(id,rank=0){
 const rule=Object.hasOwn(LOB_PRESSURE,id)?LOB_PRESSURE[id]:null;
 if(!rule)return null;
 const percent=rule[0]+rule[1]*growthRank(rank);
 return {percent,chance:percent/100};
}
export function serveLockLabel(kind){
 return kind==='volley'?'截擊型技能':kind==='baseline'?'底線型技能':'';
}
export const RACKET_STACK_CAP=60;
// Racket and tactical outcomes share one roll when they stack. Preserve
// relative weights when the cap trims them, including a buff's net outcome.
export function capRacketOdds({strings=0,drop=0,lob=0,net=0},limit=RACKET_STACK_CAP){
 const sum=strings+drop+lob+net,total=Math.min(limit,Math.round(sum*1e8)/1e8),scale=sum?total/sum:0;
 return {strings:strings*scale,drop:drop*scale,lob:lob*scale,net:net*scale,total};
}
export function lawnServe(rank=0,pressure=null,{allowLob=true}={}){
 const base=10+8/3*growthRank(rank);
 return capRacketOdds({strings:base+(pressure?.strings??0),drop:base+(pressure?.drop??0),
   lob:allowLob?base+(pressure?.lob??0):0,net:pressure?.net??0},pressure?RACKET_STACK_CAP:54);
}
export function racketOutcome(roll,odds){
 const x=roll*100,s=odds.strings,d=s+odds.drop,l=d+odds.lob;
 return x<s-1e-10?'strings':x<d-1e-10?'drop':x<l-1e-10?'lob':x<odds.total-1e-10?'net':null;
}
export const lawnOutcome=racketOutcome;
const serveLockText=id=>{const kind=serveLockLabel(CHAMPION_SERVES[id]?.serveLock);return kind?'己方發球局封鎖對手'+kind:''};
export function racketEffectLabel(id,rank=0){
 if(id==='racketFrost')return '對手首拍只能普通回球，不能使用回擊技能';
 if(id==='racketLawnBlade')return '免費發球 · 合計 '+lawnServe(rank).total+'% 迫出高吊、斷拍線或擊飛球拍（單獨最高 54%，與強化疊加最高 '+RACKET_STACK_CAP+'%）';
 const lock=serveLockText(id);
 if(id==='racketCrown'){
  const {drop,strings,duration,rate}=crownServe(rank);
  return '擊飛球拍 '+drop+'% · 斷拍線 '+strings+'% · '+duration+' 秒內每秒回 '+rate+' 星能';
 }
 const lob=lobPressure(id,rank);
 if(lob)return '迫出高吊球 '+lob.percent+'%';
 const d=visibleDamage(id,rank);
 return [lock,d?(d.kind==='strings'?'斷拍線 ':'震掉球拍 ')+d.percent+'%':''].filter(Boolean).join(' · ');
}
export const moonDrain=rank=>8+4*growthRank(rank);
export function describeSkill(id,spec,rank=0){
 if(!spec)return '';
 const lead=spec.desc.replace(/[。；]$/,'');
 if(id==='racketFrost'||id==='racketLawnBlade')return lead+'；'+racketEffectLabel(id,rank)+'。';
 const lock=serveLockText(id);
 if(id==='racketCrown')return lead+'；'+racketEffectLabel(id,rank)+'。';
 const tactic=tacticalPressure(id,rank);
 if(tactic)return (spec.duration+growthRank(rank))+' 秒內，'+(id==='powerSurge'?'擊球速度 +25%':'跑速 +30%')+'；對手接這段期間擊出的球：'+Object.entries(tactic).map(([key,p])=>PRESSURE_LABELS[key]+' +'+p+'%').join('、')+'。';
 const lob=lobPressure(id,rank);
 if(lob)return lead+'；對手合法接到時有 '+lob.percent+'% 機率被迫回成高吊球。超級反擊不受影響。';
 if(id==='moonLob')return lead+'；對手合法觸球時額外扣 '+moonDrain(rank)+' 耐力。';
 const effect=damageEffect(id,rank);
 if(effect)return lead+'；'+(lock?lock+'；':'')+'對手合法觸球時 '+effect.percent+'% 機率'+(effect.kind==='strings'?'打斷拍線':'震掉球拍')+'。';
 if(lock)return lead+'；'+lock+'。';
 if(Object.hasOwn(TACTIC_GROWTH,id)){
  const rate=tacticalRate(id,spec.rate,rank),text=({starBloom:'回復己方 '+rate+' 星能',starEclipse:'扣除對手 '+rate+' 星能',staminaHex:'削減對手 '+rate+' 耐力（至少保留 1 點）'})[id];
  return (spec.duration+growthRank(rank))+' 秒內，每秒'+text+'。';
 }
 const heavy=incidentalBreak(id,rank);
 return heavy?lead+'；重擊斷拍線 '+heavy.percent+'%，接球後耐力 ≤12 再加 1.2 個百分點；超級反擊可化解這種重擊。':spec.desc;
}
export function growthPreview(id,spec,rank=0){
 const r=growthRank(rank),d=visibleDamage(id,r),next=visibleDamage(id,r+1);
 if(id==='racketLawnBlade')return '三種效果合計 '+lawnServe(r).total+'%'+(r<3?' → '+lawnServe(r+1).total+'%':'（已滿）');
 if(serveLockText(id)&&!d)return serveLockText(id);
 if(id==='racketCrown'){
  const a=crownServe(r),b=crownServe(r+1),step=k=>a[k]+(r<3?' → '+b[k]:'');
  return '擊飛 '+step('drop')+'% · 斷線 '+step('strings')+'% · 每秒回 '+step('rate')+' 星能'+(r===3?'（已滿）':'');
 }
 const tactic=tacticalPressure(id,r),nextTactic=tacticalPressure(id,r+1);
 if(tactic)return Object.entries(tactic).map(([key,p])=>PRESSURE_LABELS[key]+' +'+p+'%'+(r<3?' → +'+nextTactic[key]+'%':'')).join(' · ')+(r===3?'（已滿）':'');
 const lob=lobPressure(id,r);
 if(lob)return '迫出高吊球 '+lob.percent+'%'+(r<3?' → '+lobPressure(id,r+1).percent+'%':'（已滿）');
 if(id==='moonLob')return '額外扣耐力 '+moonDrain(r)+(r<3?' → '+moonDrain(r+1):'（已滿）');
 if(d)return (d.kind==='strings'?'斷拍線 ':'震掉球拍 ')+d.percent+'%'+(r<3?' → '+next.percent+'%':'（已滿）');
 if(Object.hasOwn(TACTIC_GROWTH,id))return '每秒 '+tacticalRate(id,spec.rate,r)+' 點'+(r<3?' → '+tacticalRate(id,spec.rate,r+1)+' 點':'（已滿）');
 return '';
}
