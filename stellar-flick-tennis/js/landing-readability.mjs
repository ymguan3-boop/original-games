// One brief, bounded response to the first legal landing, with no effect on play.
export function landingStrength(event){
 if(event?.type!=='bounce'||!event.inBounds||!(event.visualSkill||event.skill))return 0;
 const id=event.visualSkill||event.skill;
 if(id==='earth'||id==='earthSmash'||id.endsWith('Smash')||id==='racketNeonBreak')return 1.26;
 return id==='water'||id==='waterVolley'||id==='wind'||id==='windVolley'?.82:1.02;
}
const tones={
 fire:['#ffb649','#fff4be'],water:['#ade6f2','#f6ffff'],ice:['#91deff','#edfaff'],
 wind:['#81ecc2','#edfff6'],earth:['#c19467','#ffe0aa'],bolt:['#ca9cfb','#fff4d4'],
 pulse:['#aae3ff','#fff2c5']
};
export function paintLandingHighlight(c,project,impact){
 if(!impact)return 0;
 const {kind,spot,age,grains=[]}=impact,k=tones[kind]??tones.pulse;
 if(!spot||age<0||age>.58)return 0;
 const p=project(spot.x,.04,spot.z);
 if(!p?.visible||!Number.isFinite(p.x+p.y))return 0;
 c.save();c.globalCompositeOperation='source-over';
 const strength=Math.pow(Math.max(0,1-age/.58),.9);
 const px=kind==='water'?1.12:1.48;
 // An airy base and readable pinpoints from the world-space particles themselves.
 // No circular stamp and no switch to a close-up camera.
 if(age<.34){
  const rad=8+age*58,g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,rad);
  g.addColorStop(0,k[1]+'c0');g.addColorStop(.33,k[0]+'61');g.addColorStop(1,k[0]+'00');
  c.fillStyle=g;c.globalAlpha=.83*Math.pow(1-age/.34,1.22);c.fillRect(p.x-rad,p.y-rad,2*rad,2*rad);
 }
 let used=0;
 for(const g of grains){
  const q=project(g.x,g.y,g.z);
  if(!q?.visible||!Number.isFinite(q.x+q.y))continue;
  if(Math.hypot(q.x-p.x,q.y-p.y)<1.05&&used>4)continue;
  const r=px*(.75+(used%4)*.15);
  c.globalAlpha=.56*strength;c.fillStyle='#10202b';c.beginPath();c.arc(q.x,q.y,r+1,0,2*Math.PI);c.fill();
  c.globalAlpha=(.73+(used%3)*.09)*strength;c.fillStyle=k[used%3===1?0:1];c.beginPath();c.arc(q.x,q.y,r,0,2*Math.PI);c.fill();
  if(++used>=22)break;
 }
 c.restore();return used;
}
