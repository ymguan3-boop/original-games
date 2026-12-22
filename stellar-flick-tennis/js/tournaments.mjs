const names=[
 ['晨岬','凱洛','靖岩','奧斯卡','南星','烈川','艾德','萊昂','夏鋒','赤曜'],
 ['艾米爾','朱爾','松岳','亞洛','沙洛','羅蘭','昂托','蓋爾','盧西恩','銅冠'],
 ['羅伊','菲恩','林澈','諾爾','亞瑟','沐光','伊恩','蓋文','韋恩','爵影'],
 ['麥洛','泰勒','海斯','露恩','洛根','狄恩','里昂','席恩','班克','電爵']
];
const fields=[
 ['aus','澳洲公開賽','南十字球場','hard','ausChampion','日照硬地'],
 ['fra','法國公開賽','赤土之門','clay','fraChampion','慢速紅土'],
 ['wim','溫布頓網球錦標賽','白薔薇中央球場','grass','wimChampion','快速草地'],
 ['usa','美國公開賽','都會夜賽球場','hard','usaChampion','夜場硬地']
];
const rounds=['資格賽首輪','資格賽次輪','資格賽決勝輪','128 強','64 強','32 強','16 強','八強','四強','決賽'];
const bases=['fire','ice','wind','lightning','water','earth','moonLob','superCounter'];
const net=['windVolley','iceVolley','waterVolley','thunderSmash','fireSmash','earthSmash'];
const serves=['racketPulse','racketFrost','racketGale','racketBlaze','racketNova','racketCrown'];
export const MAJORS=Object.freeze(fields.map(([id,name,venue,court,racket,surface],n)=>Object.freeze({
 id,name,venue,court,racket,surface,
 stages:Object.freeze(rounds.map((round,index)=>Object.freeze({
  id:id+'-'+index,index,name:names[n][index],round,court,
  games:index===9?4:index>=7?3:2,
  difficulty:index<=1?'easy':index<=5?'normal':'hard',
  baseline:[bases[(n*2+index)%bases.length],...(index>3?[bases[(n*2+index+2)%bases.length]]:[])],
  net:[net[(n+index)%net.length],...(index>6?[net[(n+index+2)%net.length]]:[])],
  serve:serves[(n+index)%serves.length],
  cooldown:Math.max(5.5,10.6-index*.53),
  pace:.91+index*.015+n*.007
 })))
})));
export const majorById=id=>MAJORS.find(m=>m.id===id);
const count=(x,hi=1e6)=>Number.isFinite(x)?Math.min(hi,Math.max(0,Math.floor(x))):0;
const placed=i=>i<3?rounds[i]+'止步':i===9?'亞軍':rounds[i];
const milestone={7:[150,20],8:[280,30],9:[450,45],10:[750,65]};
export function restoreTournaments(raw){
 const result={slamAwarded:!!raw?.slamAwarded};
 for(const {id} of MAJORS){
  const r=raw?.[id],status=['playing','lost','champion'].includes(r?.status)?r.status:'new';
  const next=status==='new'?0:status==='champion'?10:count(r?.next,9);
  result[id]={status,next,serial:status==='new'?0:Math.max(1,count(r?.serial)),best:status==='champion'?10:Math.max(next,count(r?.best,10)),championships:status==='champion'?Math.max(1,count(r?.championships)):count(r?.championships)};
 }
 return result;
}
export function majorProgress(p,id){return p.tournaments?.[id]??restoreTournaments()[id]}
export function beginMajor(p,id){
 if(!majorById(id))return null;
 p.tournaments??=restoreTournaments();
 const run=p.tournaments[id];
 if(run.status!=='playing'){run.status='playing';run.serial++;run.next=0}
 return ticketFor(p,id);
}
export function ticketFor(p,id){
 const run=majorProgress(p,id);
 return run?.status==='playing'?{id,serial:run.serial,index:run.next}:null
}
export const placementLabel=r=>r.status==='champion'?'冠軍':r.status==='lost'?placed(r.next):r.status==='playing'?rounds[r.next]:'未參賽';
export function recordMajor(p,ticket,won){
 const major=majorById(ticket?.id),run=major&&majorProgress(p,major.id);
 if(!run||run.status!=='playing'||ticket.index!==run.next||ticket.serial!==run.serial)return null;
 const stage=major.stages[run.next], reward={gold:0,xp:0,racket:null,slam:false,event:null,major,stage};
 if(!won){
  run.status='lost';reward.label=placementLabel(run);
  reward.event=({7:'quarterfinalist',8:'semifinalist',9:'runner-up'})[run.next]??'placement';return reward
 }
 run.next++;run.best=Math.max(run.best,run.next);
 const bonus=milestone[run.next];
 if(bonus){[reward.gold,reward.xp]=bonus;reward.event={7:'qf',8:'sf',9:'final'}[run.next]}
 if(run.next===10){
  run.status='champion';run.championships++;reward.event='champion';
  if(Array.isArray(p.owned)&&!p.owned.includes(major.racket)){reward.racket=major.racket}
  if(!p.tournaments.slamAwarded&&MAJORS.every(x=>p.tournaments[x.id].championships>0)){
   p.tournaments.slamAwarded=true;reward.slam=true;reward.gold+=1800;reward.xp+=100;
  }
  reward.label='冠軍';
 }else reward.label='晉級'+rounds[run.next];
 return reward
}
