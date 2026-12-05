import { SPELL_ELEMENTS } from './elements.js';

export const HEAL_AMOUNT = 20;
export const HEAL_PRICE = 10;
export const STARTING_GOLD = 20;
export const LOOT_SAVE_KEY = 'gesture-magic-tower.inventory.v1';
const LOOT_SAVE_VERSION = 1;
const SALE_PRICES = Object.freeze({common:10,fine:20,rare:35,epic:65});
export const HEAL_THRESHOLDS = Object.freeze([.2,.3,.4,.5]);
export const GEAR_SLOTS = Object.freeze({focus:'法器',armor:'護甲',charm:'護符'});
export const RARITIES = Object.freeze({common:{label:'普通',color:'#d3e2e5'},fine:{label:'精良',color:'#7ee6ab'},rare:{label:'稀有',color:'#83d0ff'},epic:{label:'史詩',color:'#dca1ff'}});
// A slain enemy selects its own stage pool, even if its death callbacks run late.
export const LOOT_STAGES = Object.freeze([
  {id:1,name:'風蝕遺谷',monsters:['grunt','runner','grunt_sentinel','boss']},
  {id:2,name:'月棘幽林',monsters:['wolf','plant','wolf_alpha','boss_forest']},
  {id:3,name:'熔岩裂境',monsters:['brute','brute_cinder','brute_shard','boss_volcano']},
  {id:4,name:'星霜高原',monsters:['frost_wolf','frost_archer','frost_golem','frost_goblin','boss_frost']},
  {id:5,name:'雷鳴天城',monsters:['storm_runner','storm_mage','storm_guard','storm_robot','boss_storm']},
  {id:6,name:'星蝕王庭',monsters:['eclipse_knight','eclipse_eye','eclipse_shard','eclipse_doll','boss_eclipse']},
]);
export const DROP_RATES = Object.freeze({
  grunt:         {stage:1,name:'哥布林斥候',      gear:.09, rarity:[.410,.550,.037,.003]},
  runner:        {stage:1,name:'哥布林法師',    gear:.11, rarity:[.340,.590,.063,.007]},
  grunt_sentinel:{stage:1,name:'哥布林蠻兵',    gear:.19, rarity:[.315,.550,.12,.015]},
  boss:          {stage:1,name:'哥布林王',    gear:.50,boss:true,rarity:[0,0,.90,.10]},
  wolf:          {stage:2,name:'暮牙狼人',    gear:.15, rarity:[.410,.460,.11,.02]},
  plant:         {stage:2,name:'月棘巫狼',    gear:.12, rarity:[.395,.460,.12,.025]},
  wolf_alpha:    {stage:2,name:'月影獵狼',        gear:.25, rarity:[.300,.480,.18,.04]},
  boss_forest:   {stage:2,name:'月棘守衛',    gear:.45,boss:true,rarity:[0,0,.65,.35]},
  brute:         {stage:3,name:'熔岩石兵',    gear:.20, rarity:[.320,.460,.18,.04]},
  brute_cinder:  {stage:3,name:'熔核巨像',    gear:.23, rarity:[.250,.470,.22,.06]},
  brute_shard:   {stage:3,name:'黑曜投焰像',    gear:.27, rarity:[.210,.470,.24,.08]},
  boss_volcano:  {stage:3,name:'熔岩王衛',    gear:.40,boss:true,rarity:[0,0,0,1]},
  frost_wolf:    {stage:4,name:'霜牙雪獸',      gear:.24, rarity:[.250,.460,.22,.07]},
  frost_archer:  {stage:4,name:'冰晶射手',    gear:.27, rarity:[.210,.460,.24,.09]},
  frost_golem:   {stage:4,name:'霜岩巨像',    gear:.30, rarity:[.170,.460,.27,.10]},
  frost_goblin:  {stage:4,name:'雪帽哥布林',  gear:.26, rarity:[.230,.460,.23,.08]},
  boss_frost:    {stage:4,name:'永霜王衛',    gear:.35,boss:true,rarity:[0,0,0,1]},
  storm_runner:  {stage:5,name:'逐雷巡行機',    gear:.28, rarity:[.180,.460,.26,.10]},
  storm_mage:    {stage:5,name:'引雷術機',    gear:.31, rarity:[.130,.460,.29,.12]},
  storm_guard:   {stage:5,name:'天城鐵衛',    gear:.34, rarity:[.090,.460,.31,.14]},
  storm_robot:  {stage:5,name:'導雷機器人',  gear:.33, rarity:[.120,.460,.30,.12]},
  boss_storm:    {stage:5,name:'天穹雷王',    gear:.30,boss:true,rarity:[0,0,0,1]},
  eclipse_knight:{stage:6,name:'星蝕戰偶',    gear:.34, rarity:[.070,.460,.32,.15]},
  eclipse_eye:   {stage:6,name:'虛空瞳偶',      gear:.36, rarity:[.030,.460,.34,.17]},
  eclipse_shard: {stage:6,name:'影曜追偶',    gear:.38, rarity:[.010,.440,.36,.19]},
  eclipse_doll:  {stage:6,name:'星蝕魔偶',    gear:.37, rarity:[.010,.460,.35,.18]},
  boss_eclipse:  {stage:6,name:'星蝕君主',    gear:.25,boss:true,rarity:[0,0,0,1]},
});
const item = (slot,name,art,stats) => ({slot,name,art,stats});
const ITEMS = {
  1:[
    item('focus','砂歌魔典','sand-tome',{areaBonus:[.04,.07,.10,.15]}),
    item('focus','風痕法杖','wind-wand',{damageBonus:[.03,.05,.08,.11]}),
    item('armor','遺谷岩甲','valley-armor',{maxHpBonus:[5,8,12,16]}),
    item('charm','砂岩護符','sandstone-charm',{wardBonus:[.015,.03,.045,.065],critBonus:[.01,.015,.02,.03]}),
  ],
  2:[
    item('focus','月棘法杖','moon-staff',{damageBonus:[.04,.06,.09,.13]}),
    item('armor','銀藤護衣','forest-armor',{wardBonus:[.025,.04,.065,.09]}),
    item('charm','赤牙護符','moon-fang',{damageBonus:[.03,.05,.08,.11],critBonus:[.02,.03,.04,.05]}),
    item('charm','青苔護符','forest-acorn',{maxHpBonus:[6,8,11,14]}),
  ],
  3:[
    item('focus','燼核法杖','cinder-wand',{damageBonus:[.05,.08,.11,.15]}),
    item('focus','裂星魔典','volcano-tome',{areaBonus:[.06,.09,.13,.18],critBonus:[.03,.04,.05,.06]}),
    item('armor','黑曜重甲','volcano-armor',{maxHpBonus:[7,11,15,19]}),
    item('charm','火脈護符','ember-charm',{wardBonus:[.03,.045,.065,.085]}),
  ],
  4:[
    item('focus','冰紋魔典','star-tome',{areaBonus:[.07,.10,.14,.19],critBonus:[.02,.035,.05,.065]}),
    item('focus','霜鬃法杖','wind-wand',{damageBonus:[.055,.085,.12,.16]}),
    item('armor','冰崖守甲','frost-crown-armor',{maxHpBonus:[9,13,17,22]}),
    item('charm','永冬護符','dew-charm',{wardBonus:[.032,.05,.072,.092],critBonus:[.02,.025,.035,.045]}),
  ],
  5:[
    item('focus','天城導雷杖','storm-crown-staff',{damageBonus:[.06,.09,.13,.18],critBonus:[.03,.045,.065,.085]}),
    item('focus','雷穹殘卷','sand-tome',{areaBonus:[.075,.105,.15,.20]}),
    item('armor','高塔導雷甲','wind-lord-armor',{maxHpBonus:[10,14,19,24],wardBonus:[.012,.025,.042,.065]}),
    item('charm','青雷核心','ember-charm',{damageBonus:[.04,.06,.09,.13],critBonus:[.025,.04,.06,.075]}),
  ],
  6:[
    item('focus','星蝕法典','volcano-tome',{areaBonus:[.08,.12,.16,.22],damageBonus:[.035,.05,.08,.12]}),
    item('focus','裂影祕杖','moon-staff',{damageBonus:[.07,.10,.145,.19],critBonus:[.04,.055,.08,.10]}),
    item('armor','王庭星甲','volcano-armor',{maxHpBonus:[11,16,21,27],wardBonus:[.02,.038,.058,.078]}),
    item('charm','虛空瞳印','eclipse-crown-charm',{wardBonus:[.04,.06,.085,.105],critBonus:[.035,.06,.085,.11]}),
  ],
};
const BOSS_ITEMS = {
  1:item('armor','風蝕王印岩甲','wind-lord-armor',{maxHpBonus:[0,0,14,18],wardBonus:[0,0,.03,.05]}),
  2:item('charm','月棘之王護符','moon-lord-charm',{wardBonus:[0,0,.06,.08],areaBonus:[0,0,.07,.10]}),
  3:item('focus','熔核君王法杖','volcano-lord-staff',{damageBonus:[0,0,0,.19],areaBonus:[0,0,0,.10],critBonus:[0,0,0,.08]}),
  4:item('armor','永霜王衛冠甲','frost-crown-armor',{maxHpBonus:[0,0,0,28],wardBonus:[0,0,0,.105],critBonus:[0,0,0,.045]}),
  5:item('focus','天穹雷王權杖','storm-crown-staff',{damageBonus:[0,0,0,.225],areaBonus:[0,0,0,.13],critBonus:[0,0,0,.11]}),
  6:item('charm','星蝕君主王印','eclipse-crown-charm',{critBonus:[0,0,0,.155],wardBonus:[0,0,0,.12],areaBonus:[0,0,0,.095]}),
};
const BOSS_LABELS = {1:'稀有 90%／史詩 10%',2:'稀有 65%／史詩 35%',3:'史詩 100%',4:'史詩 100%',5:'史詩 100%',6:'史詩 100%'};
export const BOSS_LOOT = Object.freeze(Object.fromEntries(
  Object.entries(BOSS_ITEMS).map(([stage,t])=>[stage,{name:t.name,quality:BOSS_LABELS[stage]}])
));
const ZERO = {damageBonus:0,areaBonus:0,wardBonus:0,maxHpBonus:0,critBonus:0};
export const GEAR_ELEMENTS = Object.freeze([...new Set(Object.values(SPELL_ELEMENTS))]);
export const GEAR_ELEMENT_RANGES = Object.freeze([[2,4],[3,5],[4,6],[5,8]].map(Object.freeze));
// Points per unit: percentage bonuses are normalized against flat life bonuses.
const SCORE_WEIGHTS = Object.freeze({damageBonus:100,areaBonus:75,wardBonus:115,maxHpBonus:.8,critBonus:90});
export function gearRating(gear) {
  const safe=n=>Number.isFinite(n)?n:0;
  let score=0;
  for(const [stat,weight] of Object.entries(SCORE_WEIGHTS))score+=safe(gear?.bonuses?.[stat])*weight;
  if(GEAR_ELEMENTS.includes(gear?.affix?.element))score+=safe(gear.affix.bonus)*50;
  return Math.round(score*100)/100;
}

const COOLDOWN = 1.25;
const intRoll = (random, min, max) => min + Math.min(max-min, Math.max(0, Math.floor(random()*(max-min+1))));
const rollBaseStat = (random,key,base) => {
  if (!base) return 0;
  if (key==='maxHpBonus') return Math.max(1,base+intRoll(random,-1,1));
  return +(base * (1+intRoll(random,-8,8)/100)).toFixed(4);
};
function pickWeighted(random, weights){
  let x = random();
  for(let i=0;i<weights.length-1;i++){x-=weights[i];if(x<0)return i;}
  return weights.length-1;
}
const natural = (n, fallback=0) => Number.isSafeInteger(n)&&n>=0 ? n : fallback;
const gearId = /^gear-([1-9]\d{0,11})$/;
const label = value => typeof value==='string' ? value.slice(0,100) : '';
function restoreGear(record) {
  if(!record||typeof record.id!=='string'||!gearId.test(record.id)||!Object.hasOwn(GEAR_SLOTS,record.slot)||
    !Object.hasOwn(RARITIES,record.rarity)||!label(record.name))return null;
  const stats={...ZERO};
  for(const key of Object.keys(ZERO)){
    const n=record.bonuses?.[key];
    if(Number.isFinite(n)&&n>=0&&n<=(key==='maxHpBonus'?500:1))stats[key]=n;
  }
  const meta=RARITIES[record.rarity], {element,bonus}=record.affix??{};
  return {
    id:record.id,kind:'gear',name:label(record.name),
    art:typeof record.art==='string'&&/^[a-z0-9-]{1,60}$/.test(record.art)?record.art:null,
    slot:record.slot,rarity:record.rarity,rarityLabel:meta.label,color:meta.color,
    bonuses:stats,
    affix:GEAR_ELEMENTS.includes(element)&&Number.isFinite(bonus)&&bonus>=0&&bonus<=1?{element,bonus}:null,
    source:label(record.source),stage:LOOT_STAGES.some(s=>s.id===record.stage)?record.stage:1,boss:record.boss===true,
  };
}
export function createBrowserLoot(random=Math.random) {
  let storage=null;
  try {storage=globalThis.localStorage;} catch { /* Browser privacy restrictions. */ }
  return new RunLoot(random,{storage,persistent:true});
}
export class RunLoot {
  constructor(random=Math.random,{storage=null,persistent=!!storage}={}){
    this.random=random;this.autoHeal=false;this.autoEquip=false;this.threshold=.30;
    this.storage=storage;this.persistent=persistent;
    this.storageError=persistent&&!storage?'unavailable':null;
    this.reset();
    if(storage)try {
      const raw=storage.getItem(LOOT_SAVE_KEY);
      if(raw!=null&&!this.restoreSaved(raw))this.storageError='read';
    } catch {this.storageError='unavailable';}
  }
  reset(){this.gold=STARTING_GOLD;this.potions=0;this.gear=[];this.equipped={focus:null,armor:null,charm:null};this.nextHealAt=0;this.serial=0;}
  startRun(){ this.nextHealAt=0; } // Cooldown belongs to the run; the bag does not.
  restoreSaved(raw){
    if(typeof raw!=='string') return false;
    let data;
    try {data=JSON.parse(raw);} catch {return false;}
    if(!data||data.version!==LOOT_SAVE_VERSION||!Array.isArray(data.gear)||
      !Number.isSafeInteger(data.gold)||data.gold<0||!Number.isSafeInteger(data.potions)||data.potions<0)return false;
    const byId=new Map();
    let serial=natural(data.serial);
    for(const record of data.gear){
      const gear=restoreGear(record);
      if(!gear||byId.has(gear.id))continue;
      byId.set(gear.id,gear);
      serial=Math.max(serial,Number(gearId.exec(gear.id)[1]));
    }
    const equipped={focus:null,armor:null,charm:null};
    for(const slot of Object.keys(equipped)){
      const gear=byId.get(data.equipped?.[slot]);
      if(gear?.slot===slot)equipped[slot]=gear.id;
    }
    this.serial=serial;
    this.gear=[...byId.values()];
    this.equipped=equipped;
    this.gold=data.gold;
    this.potions=data.potions;
    this.storageError=null;
    return true;
  }
  save(){
    if(!this.storage)return false;
    try {
      // Equipment and wallet are one write, so a refresh cannot split a sale or purchase.
      this.storage.setItem(LOOT_SAVE_KEY,JSON.stringify({
        version:LOOT_SAVE_VERSION,gold:this.gold,potions:this.potions,
        gear:this.gear,equipped:this.equipped,serial:this.serial,
      }));
      this.storageError=null;
      return true;
    } catch {this.storageError='write';return false;}
  }
  setAutoHeal(enabled,threshold=this.threshold){
    const n=Number(threshold), fraction=n>1?n/100:n;
    this.autoHeal=Boolean(enabled);
    if(HEAL_THRESHOLDS.includes(fraction))this.threshold=fraction;
  }
  setAutoEquip(enabled){this.autoEquip=Boolean(enabled);}
  equipBestGear(){
    if(!this.autoEquip)return [];
    const byId=new Map(this.gear.map(g=>[g.id,g]));
    const best={};
    for(const slot of Object.keys(GEAR_SLOTS)){
      const current=byId.get(this.equipped[slot]);
      // Start with current gear: identically rated drops never cause a swap.
      if(current?.slot===slot)best[slot]={gear:current,rating:gearRating(current)};
    }
    for(const gear of this.gear){
      if(!Object.hasOwn(GEAR_SLOTS,gear.slot))continue;
      const rating=gearRating(gear);
      if(!best[gear.slot]||rating>best[gear.slot].rating)best[gear.slot]={gear,rating};
    }
    const equipped=[];
    for(const slot of Object.keys(GEAR_SLOTS)){
      const choice=best[slot]?.gear;
      if(choice&&this.equip(choice.id,false))equipped.push(choice);
    }
    if(equipped.length)this.save();
    return equipped;
  }
  rollKill(type){
    if(!Object.hasOwn(DROP_RATES,type))return [];
    const rates=DROP_RATES[type], {stage,name:source}=rates, boss=!!rates.boss, drops=[];
    if(this.random()<rates.gear){
      const tier=pickWeighted(this.random,rates.rarity);
      const rarity=Object.keys(RARITIES)[tier], meta=RARITIES[rarity];
      const pool=ITEMS[stage];
      const t=boss ? BOSS_ITEMS[stage] : pool[Math.min(pool.length-1,Math.floor(this.random()*pool.length))];
      const bonuses={...ZERO};
      for(const [stat,values] of Object.entries(t.stats))bonuses[stat]=rollBaseStat(this.random,stat,values[tier]);
      const element=GEAR_ELEMENTS[intRoll(this.random,0,GEAR_ELEMENTS.length-1)];
      const affix={element,bonus:intRoll(this.random,...GEAR_ELEMENT_RANGES[tier])/100};
      const gear={id:'gear-'+(++this.serial),kind:'gear',name:t.name,art:t.art,slot:t.slot,rarity,rarityLabel:meta.label,color:meta.color,bonuses,affix,source,stage,boss};
      this.gear.push(gear);drops.push(gear);this.save();
    }
    return drops;
  }
  buyPotion(){
    if(this.gold<HEAL_PRICE)return false;
    this.gold-=HEAL_PRICE;this.potions++;this.save();
    return true;
  }
  salePrice(gear){return gear && Object.hasOwn(SALE_PRICES,gear.rarity) ? SALE_PRICES[gear.rarity] : 0;}
  canSell(gear){return !!this.salePrice(gear) && !Object.values(this.equipped).includes(gear.id);}
  quoteRarity(rarity){
    const items=this.gear.filter(g=>g.rarity===rarity && this.canSell(g));
    return {count:items.length,gold:items.reduce((total,g)=>total+this.salePrice(g),0)};
  }
  sellGear(id){return this.sellMatching(g=>g.id===id);}
  sellRarity(rarity){return this.sellMatching(g=>g.rarity===rarity);}
  sellMatching(match){
    let count=0,gold=0;
    this.gear=this.gear.filter(g=>{
      if(!match(g)||!this.canSell(g))return true;
      count++;gold+=this.salePrice(g);return false;
    });
    this.gold+=gold;
    if(count)this.save();
    return {count,gold};
  }
  equip(id,persist=true){const item=this.gear.find(g=>g.id===id);if(!item||!Object.hasOwn(GEAR_SLOTS,item.slot)||this.equipped[item.slot]===id)return false;this.equipped[item.slot]=id;if(persist)this.save();return true;}
  unequip(slot){if(!Object.hasOwn(this.equipped,slot)||this.equipped[slot]===null)return false;this.equipped[slot]=null;this.save();return true;}
  get bonuses(){
    const bonuses={...ZERO,elementBonus:{}};
    for(const id of Object.values(this.equipped)){
      if(!id)continue;const gear=this.gear.find(g=>g.id===id);if(!gear)continue;
      for(const key in ZERO)bonuses[key]=+(bonuses[key]+(gear.bonuses[key]??0)).toFixed(5);
      const {element,bonus}=gear.affix??{};
      if(GEAR_ELEMENTS.includes(element)&&Number.isFinite(bonus))
        bonuses.elementBonus[element]=+((bonuses.elementBonus[element]??0)+bonus).toFixed(4);
    }
    return bonuses;
  }
  useHeal(time,hp,maxHp){
    if(!this.potions||![time,hp,maxHp].every(Number.isFinite)||hp<=0||hp>=maxHp)return 0;
    this.potions--;this.nextHealAt=time+COOLDOWN;this.save();
    return Math.min(HEAL_AMOUNT,maxHp-hp);
  }
  autoUseHeal(time,hp,maxHp){
    if(!this.autoHeal||time<this.nextHealAt||hp*10>=maxHp*Math.round(this.threshold*10))return 0;
    return this.useHeal(time,hp,maxHp);
  }
}
