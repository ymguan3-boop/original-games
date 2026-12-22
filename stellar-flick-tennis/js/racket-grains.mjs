const water=new Set(['water','waterVolley']);
const earth=new Set(['earth','earthSmash','racketClaySun']);
const fire=new Set(['fire','fireSmash','racketBlaze']);
const ice=new Set(['ice','iceVolley','racketFrost']);
const bolt=new Set(['lightning','thunderSmash']);
export const GROUND_SERVE_SIGILS=Object.freeze({
 racketCrown:{shape:'crown',rings:[.77,1,1.16],marks:12,edge:'#9d68ff',lit:'#ffe4a0'},
 racketNova:{shape:'astral',rings:[.69,.97,1.12],marks:10,edge:'#a476ff',lit:'#fff2ac'},
 racketFrost:{shape:'lunar',rings:[.71,.98,1.13],marks:8,edge:'#6caef5',lit:'#e6f9ff'},
 racketClaySun:{shape:'solar',rings:[.70,.95,1.14],marks:14,edge:'#ff8547',lit:'#ffdaa0'},
});
export const hasGroundServeSigil=id=>Object.hasOwn(GROUND_SERVE_SIGILS,id);
export const isWindSmoke=id=>['wind','windVolley','racketGale','racketLawnBlade'].includes(id);
export const isLightning=id=>bolt.has(id);
export function grainKind(id){return water.has(id)?'drop':earth.has(id)?'grit':fire.has(id)?'ember':ice.has(id)?'ice':bolt.has(id)?'arc':'spark'}
export const grainHash=(i,k)=>{const n=Math.sin((i+1)*81.73+(k+1)*17.43)*12932.134;return n-Math.floor(n)};
// CSS-pixel radii: keep a visible core at match-camera scale without
// restoring the oversized particles. A few larger grains break the uniformity.
const trailRanges={drop:[.35,1.43],grit:[.27,1.13],ember:[.20,.77],ice:[.28,1.12],arc:[.20,.85],spark:[.20,.91]};
const racketRanges={drop:[1.05,2.85],grit:[.90,2.20],ember:[.85,1.65],ice:[.94,2.45],arc:[.83,1.56],spark:[.88,1.90]};
const embers=['#ff662f','#f39a3c','#ffd361','#fff0aa','#fa7353'];
const grit=['#b88962','#715444','#bb9a7d','#ddbb87'];
export function racketGrain(id,i,t,r,burst,atRacket=true){
 const kind=grainKind(id),[lo,hi]=(atRacket?racketRanges:trailRanges)[kind];
 const life=(grainHash(i,1)+t*(.24+grainHash(i,2)*.52))%1,fade=Math.sin(life*Math.PI);
 const a=grainHash(i,3)*Math.PI*2+t*(grainHash(i,4)-.5)*.24;
 const d=r*(.32+grainHash(i,5)*.72+life*(.26+burst*.55)),size=atRacket?lo+(hi-lo)*(i%5===0?.72+.28*grainHash(i,6):.72*grainHash(i,6)**1.4)*(.65+.35*fade):(lo+(hi-lo)*grainHash(i,6)**1.5)*(.50+.50*fade);
 return {kind,size,x:Math.cos(a)*d,y:Math.sin(a)*d*.68+(kind==='drop'?life*life*r*.25:kind==='ember'?-life*r*.16:0),angle:a,fade,color:kind==='ember'?embers[Math.floor(grainHash(i,8)*embers.length)]:kind==='grit'?grit[Math.floor(grainHash(i,8)*grit.length)]:null};
}
export function crownGroundCenter(state,side){
 const a=side===1?state.opponent:state.player;
 return a&&Number.isFinite(a.x+a.z)?{x:a.x,y:.024,z:a.z}:null;
}
export function drawRacketGrains(c,id,t,r,opacity,burst,full,[col,hi],atRacket=full){
 const count=full?52:13;c.save();
 for(let i=0;i<count;i++){
  const p=racketGrain(id,i,t,r,burst,atRacket);if(p.fade<.04)continue;
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.globalAlpha=opacity*(atRacket?.94*p.fade**.65:.78*p.fade);
  c.fillStyle=p.color||(i%4?hi:col);c.strokeStyle=p.color||hi;c.beginPath();
  if(p.kind==='grit'||p.kind==='ice'){
   c.moveTo(-p.size*.48,-p.size);c.lineTo(p.size*.75,-p.size*.39);c.lineTo(p.size*.36,p.size*.71);c.lineTo(-p.size*.81,p.size*.39);c.closePath();c.fill();
  }else if(p.kind==='arc'){
   c.moveTo(-p.size*1.8,p.size*.37);c.lineTo(-p.size*.24,-p.size*.53);c.lineTo(p.size*.21,p.size*.27);c.lineTo(p.size*1.7,-p.size*.27);c.lineWidth=atRacket?.82+.35*p.size:.49;c.stroke();
  }else{
   c.ellipse(0,0,p.size*(p.kind==='ember'?1.53:.74),p.size*(p.kind==='drop'?1.18:.66),0,0,Math.PI*2);c.fill();
   if(p.kind==='drop'&&p.size>(atRacket?1.15:.75)){c.globalAlpha*=.85;c.fillStyle='#ecfdff';c.beginPath();c.arc(-p.size*.22,-p.size*.35,p.size*.22,0,Math.PI*2);c.fill()}
  }
  c.restore();
 }
 c.restore();
}
