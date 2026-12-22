// Six original chapters, ordered and unlockable only by winning the preceding stage.
export const LEAGUE_STAGES=Object.freeze([
 {id:'rookie',rank:'新秀',chapter:'第一章｜初登球場',court:'hard',difficulty:'easy',name:'晨野',story:'從地方球場開始，在第一場正式比賽證明你的實力。',victory:'你的名字第一次登上聯盟排行榜。',games:2,bonus:40,xp:8,baseline:['fire'],net:['windVolley'],serve:'racketPulse',cooldown:9,pace:.94},
 {id:'district',rank:'地區',chapter:'第二章｜紅土的考驗',court:'clay',difficulty:'easy',name:'赤羽',story:'地區賽迎來旋轉球高手。學會移位與耐力管理，才能突破封鎖。',victory:'紅土之戰讓你拿到地區晉級資格。',games:2,bonus:60,xp:10,baseline:['earth','wind'],net:['iceVolley'],serve:'racketFrost',cooldown:8,pace:1.02},
 {id:'city',rank:'城市',chapter:'第三章｜草地疾風',court:'grass',difficulty:'normal',name:'凌風',story:'城市聯盟的快攻選手擅長截擊，嘗試更積極的球路與節奏。',victory:'城市聯盟的觀眾開始為你歡呼。',games:2,bonus:80,xp:12,baseline:['wind','ice'],net:['waterVolley'],serve:'racketGale',cooldown:7,pace:1},
 {id:'national',rank:'全國',chapter:'第四章｜全國焦點',court:'hard',difficulty:'normal',name:'潮音',story:'全國大賽的焦點落在你身上。面對變向球及重擊，找出破綻。',victory:'你取得全國聯盟資格，站上更大的舞台。',games:2,bonus:110,xp:15,baseline:['water','fire'],net:['waterVolley','fireSmash'],serve:'racketBlaze',cooldown:6.5,pace:1.04},
 {id:'elite',rank:'菁英',chapter:'第五章｜星冠之門',court:'clay',difficulty:'hard',name:'星瀚',story:'上屆冠軍的勁敵擁有雷鳴與地震重球。戰勝他，才能進入大師決戰。',victory:'星冠之門為你開啟，大師賽只剩最後一戰。',games:2,bonus:150,xp:18,baseline:['lightning','earth'],net:['earthSmash'],serve:'racketNova',cooldown:6,pace:1},
 {id:'master',rank:'大師',chapter:'終章｜星冠大師賽',court:'grass',difficulty:'hard',name:'曜皇',story:'聯盟傳奇在聚光燈下等你。三局勝出，將星冠與自己的名字刻在球場歷史。',victory:'你從無名新秀成為星冠大師，寫下自己的傳奇。',games:3,bonus:250,xp:25,baseline:['lightning','fire','wind'],net:['thunderSmash','iceVolley'],serve:'racketCrown',cooldown:5.6,pace:1.035}
]);
export function blankLeague(){return {cleared:0,clears:0}}
export function restoreLeague(raw){
 const clamp=(v,hi)=>Math.max(0,Math.min(hi,Math.floor(Number(v)||0)));
 const cleared=clamp(raw?.cleared,LEAGUE_STAGES.length);
 return {cleared,clears:Math.max(cleared,clamp(raw?.clears,1e8))};
}
export const nextLeagueStage=p=>Math.min(p.league.cleared,LEAGUE_STAGES.length-1);
export function canEnterLeague(p,index){return Number.isInteger(index)&&index>=0&&index<LEAGUE_STAGES.length&&index<=p.league.cleared}
export function clearLeagueStage(p,index,won){
 if(!won||!canEnterLeague(p,index))return {first:false,bonus:0,xp:0,complete:false};
 const stage=LEAGUE_STAGES[index],first=index===p.league.cleared;
 p.league.clears=Math.min(1e8,p.league.clears+1);
 if(first)p.league.cleared++;
 const bonus=first?stage.bonus:0;
 p.coins=Math.min(1e8,p.coins+bonus);
 return {first,bonus,xp:first?stage.xp:0,complete:first&&p.league.cleared===LEAGUE_STAGES.length};
}
