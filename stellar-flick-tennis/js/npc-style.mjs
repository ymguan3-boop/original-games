// Stable fictional player appearance for the live match and model inspector.
// A shared contact rig carries the individual cuts, builds and apparel.
const skins=[['#a76146','#b87454','#905043','#854942'],['#c08a67','#d7a07b','#a87558','#a56c62'],['#86533e','#a36951','#744532','#94574d'],['#e0a181','#ecc1a3','#ba896d','#ad685a'],['#b18265','#c99a7f','#94614e','#aa715f']];
const hairs=['#442b21','#191d27','#63412e','#211a1d','#795431','#343641'];
export function rivalAppearance(id){
 const text=String(id??'quick-normal');
 let hash=0;for(const c of text)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 const [venue,index]=text.split('-');const rank=Number.isInteger(Number(index))?Number(index):({easy:0,normal:1,hard:2}[index]??1);
 const hue=({aus:196,fra:10,wim:142,usa:267,quick:8}[venue]??hash%360)+rank*23;
 const [skin,light,jaw,faint]=skins[(hash+rank)%skins.length],hair=hairs[((hash>>>3)+rank)%hairs.length];
 const h=n=>((n%360)+360)%360;
 return {shirt:'hsl('+h(hue)+', 74%, 56%)',sleeve:'hsl('+h(hue+13)+', 64%, 27%)',muted:'hsl('+h(hue)+', 58%, 69%)',deep:'hsl('+h(hue+15)+', 44%, 14%)',skin,skinLight:light,jaw,faint,hair};
}

// Authored in bracket order. A cut, build, jersey pattern, jaw, brow and
// beard define each opponent independently of the play simulation.
const lineups={
 quick:['101130','530221','724312'],
 aus:['243010','310121','432210','052301','704030','115211','541120','223231','830302','661012'],
 fra:['815020','542231','113100','404021','332312','760120','201211','653032','025111','474302'],
 wim:['503010','172220','640130','811221','751300','325021','461102','034311','210012','523232'],
 usa:['312330','044002','171111','835220','652311','423121','704102','560010','221302','155231']
};
export function playerShape(id){
 if(!id)return {cut:9,frame:2,kit:0,jaw:1,tilt:1,beard:0,part:1,hero:true};
 const [team,entry]=String(id).split('-'),rank={easy:0,normal:1,hard:2}[entry]??Number(entry);
 const code=lineups[team]?.[rank]??lineups.quick[1];
 const [cut,frame,kit,jaw,tilt,beard]=Array.from(code,Number);
 return {cut,frame,kit,jaw,tilt,beard,part:(rank+Object.keys(lineups).indexOf(team))%2?-1:1,hero:false};
}
