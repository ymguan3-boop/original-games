import {MATCH_SKILLS,TACTICAL_SKILLS,RACKET_SKILLS,AI_SKILL_PROFILES} from './engine.mjs?v=99';
import {RACKETS} from './progression.mjs?v=98';
import {MAJORS} from './tournaments.mjs?v=24';
import {describeSkill} from "./skill-growth.mjs?v=98";

const traits={
 fire:{x:.88,y:1.22,dx:.08,dy:.07},ice:{x:.74,y:.95,dx:-.22,dy:.04},wind:{x:.90,y:1.42,dx:.27,dy:.17},
 lightning:{x:.90,y:1.54,dx:.09,dy:.025},water:{x:.77,y:1.11,dx:-.28,dy:.13},earth:{x:.77,y:1.27,dx:.12,dy:.29},
 superCounter:{side:'back',x:-.79,y:1.20,dx:.08,dy:.09},moonLob:{x:.72,y:.91,dx:.04,dy:.68},
 windVolley:{x:.77,y:1.50,dx:.30,dy:.07},iceVolley:{x:-.78,y:1.16,dx:-.18,dy:.04,volleyBack:true},
 waterVolley:{x:.80,y:1.40,dx:.22,dy:.09},thunderSmash:{x:.50,y:2.53,dx:.08,dy:-.24},
 fireSmash:{x:.43,y:2.57,dx:.18,dy:-.15},earthSmash:{x:.33,y:2.39,dx:-.12,dy:-.17}
};
export const SKILL_CLIPS=[
 ...Object.entries(MATCH_SKILLS).filter(([id])=>!['rescue','taichi','superCounter'].includes(id)).map(([id,data])=>({id,...data,group:data.stroke==='smash'?'扣殺':data.stroke==='volley'?'截擊':'底線與防禦',side:data.stroke||'fore',...traits[id]})),
 ...Object.entries(RACKET_SKILLS).map(([id,data])=>({id,...data,desc:describeSkill(id,data),group:'球拍發球',side:'serve',racketId:Object.keys(RACKETS).find(key=>RACKETS[key].skill===id)})),
 ...Object.entries(TACTICAL_SKILLS).filter(([id])=>!['rescue','taichi'].includes(id)).map(([id,data])=>({id,...data,group:'戰術強化',side:id,noBall:true})),
 {id:'rescue',name:'飛撲救球',group:'場次絕技',side:'rescue',x:.95,y:.67,z:-.83,dx:.07,dy:.63,colors:['#77dfff','#eaffff'],desc:'原地蹬地、飛向來球，持拍挑成高吊球，落地翻滾後回穩。'},
 {id:'taichi',name:'太極',group:'場次絕技',side:'taichi',x:.72,y:1.04,z:-.76,dx:.09,dy:.23,colors:['#9af9ef','#f2feff'],desc:'雙腳定點，右手持拍、左掌配合畫圓。來球貼近後才引拍回擊。'}
];
export const NPC_MODELS=[
 ...Object.entries(AI_SKILL_PROFILES).map(([id,p])=>({...p,id:'quick-'+id,group:'快速對戰',label:p.name})),
 ...MAJORS.flatMap(m=>m.stages.map(s=>({...s,group:m.name,label:s.name+'・'+s.round})))
];
