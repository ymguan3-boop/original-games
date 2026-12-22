// Original award-only equipment. One source for the profile, simulation,
// hand-animated serve clips, and the on-court effects.
export const CHAMPION_RACKETS=Object.freeze({
 ausChampion:{
  name:'南十字・極藍',finish:[0x25bfff,0xddf8ff,0x122e57],bonus:{speed:2,agility:2},growth:{range:2,speed:4,power:2,agility:4},
  serveLock:'volley',skill:'racketSouthernCross',title:'南十字折光',text:'雙弧交叉切旋，落地後向外角急切',cost:77,colors:['#39cfff','#b4f5ff','#fff8d8'],
  flight:{speed:1.16,depth:5.35,width:2.59,netY:1.30,bend:-.38,snake:1.56,skip:5.05,slide:1.32,height:1.07,reaction:.12},
  motion:{name:'southernCross',pinpoint:.68,tossX:-.16,coil:-.22,rhythm:-.14,drop:.045},contact:[.46,3.24,-1.06],advance:.88,tossHeight:2.03,
  passive:{name:'冰芯回息',desc:'耐力不高於 65 時，站定進入回復立刻多回 8 點；每分一次。',pattern:'ice'}
 },
 fraChampion:{
  name:'赤土・日輪',finish:[0xff7745,0xffd49e,0x592b20],bonus:{power:3,range:1},growth:{range:3,speed:2,power:5,agility:2},
  serveLock:'baseline',skill:'racketClaySun',title:'日輪重旋發球',text:'高拋強旋轉，球落地後高跳並深入後場',cost:79,colors:['#ff8351','#ffd479','#fff3d5'],
  flight:{speed:1.05,depth:5.94,width:1.87,netY:1.84,bend:.48,skip:6.16,slide:.72,height:2.24,reaction:.05},
  motion:{name:'claySun',pinpoint:.23,tossX:.115,coil:-.33,rhythm:.38,drop:.051},contact:[.36,3.34,-.94],advance:.82,tossHeight:2.43,
  passive:{name:'赤土蓄勢',desc:'來回已有 5 拍後，首次成功打出非吊球的底線球，球速與彈跳高度提高 12%；每分一次。',pattern:'dust'}
 },
 wimChampion:{
  name:'翠庭・白金',finish:[0xb9f0cf,0xfff7d9,0x153d31],bonus:{range:2,agility:2},growth:{range:4,speed:3,power:3,agility:4},
  skill:'racketLawnBlade',title:'草刃掠影',text:'低空切發穿向外角，觸地幾乎不跳',cost:0,colors:['#69e69f','#dbffb2','#fffced'],
  flight:{speed:1.17,depth:4.41,width:3.60,netY:1.05,bend:-1.1,skip:4.05,slide:1.45,height:.39,reaction:.105},
  motion:{name:'lawnBlade',pinpoint:.98,tossX:-.085,coil:.13,rhythm:-.34,drop:.014},contact:[.49,3.12,-1.24],advance:1.05,tossHeight:1.66,
  passive:{name:'翠影攔截',desc:'成功打出網前截擊時，額外恢復 12 星能；每分一次。',pattern:'leaf'}
 },
 usaChampion:{
  name:'霓城・脈衝',finish:[0x9c62ff,0x66fff5,0x261633],bonus:{speed:2,power:2},growth:{range:2,speed:4,power:4,agility:2},
  skill:'racketNeonBreak',title:'萬拍歸宗',text:'三重拍陣聚為一球，折入內角。己方發球時扣接拍者 80 點耐力；超級反擊複製時也會扣除',cost:80,colors:['#c08cff','#76fff5','#fff9ff'],
  flight:{speed:1.30,depth:6.02,width:.89,netY:1.19,bend:.16,snap:1.35,skip:6.45,slide:-.30,height:.87,reaction:.13},
  motion:{name:'neonBreak',pinpoint:.82,tossX:.153,coil:.15,rhythm:.18,drop:.062},contact:[.41,3.19,-1.19],advance:1.02,tossHeight:2.20,
  passive:{name:'脈衝反射',desc:'成功回擊對手的技能球時，額外恢復 17 星能；每分一次。',pattern:'pulse'}
 }
});
export const CHAMPION_SERVES=Object.freeze(Object.fromEntries(Object.values(CHAMPION_RACKETS).map(r=>[r.skill,r])));
