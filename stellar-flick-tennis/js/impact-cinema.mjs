import {grainHash} from './racket-grains.mjs?v=65';

const TAU=2*Math.PI;
const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
export function strikeBeat(age){
 if(!Number.isFinite(age)||age<0||age>=.29)return null;
 return {flash:Math.exp(-age*24)*(1-smooth(age/.13)),push:Math.sin(Math.PI*Math.min(1,(age+.018)/.21))*Math.exp(-age*9)*(1-smooth(age/.22)),
  spread:1-Math.exp(-age*13),fade:(1-age/.29)**1.7};
}
const kinds={
 fire:'flame',fireSmash:'flame',racketBlaze:'flame',
 ice:'ice',iceVolley:'ice',racketFrost:'ice',
 water:'water',waterVolley:'water',
 earth:'earth',earthSmash:'earth',racketClaySun:'earth',
 wind:'wind',windVolley:'wind',racketGale:'wind',racketLawnBlade:'wind',
 lightning:'thunder',thunderSmash:'thunder',racketNeonBreak:'thunder',
 moonLob:'moon',taichi:'taichi',rescue:'rescue',superCounter:'counter'
};
const sizes={flame:1.07,ice:.92,water:.90,earth:1.17,wind:.91,thunder:1.08,moon:.85,taichi:1.07,rescue:.84,counter:.91,star:1.03};
export function strikeStyle(id){
 const key=kinds[id]??'star',seed=[...(id??'')].reduce((s,ch)=>((s*31+ch.charCodeAt(0))>>>0),1007);
 return {key,seed,power:sizes[key]*(id?.includes('Smash')?1.18:1)*(id?.startsWith('racket')?1.06:1)};
}
// A short lens pulse tied to the strike, not the ball trail or the backswing.
export function drawStrikeBeat(c,project,center,id,age,colors,{cinema=false,reduced=false,dir}={}){
 const t=strikeBeat(age);
 if(!t||!center||!Number.isFinite(center.x+center.y+center.z))return false;
 const p=project(center.x,center.y,center.z);
 if(!Number.isFinite(p?.x+p?.y)||p.inDepth===false||p.visible===false)return false;
 const {key,seed,power}=strikeStyle(id),[edge,lit]=colors;
 const scale=(cinema?43:24)*power*(reduced?.71:1);
 const heading=Math.atan2(-(dir?.y??.23),dir?.x||.62)+grainHash(seed,10)*.56-.28;
 c.save();c.translate(p.x,p.y);c.rotate(heading);c.globalCompositeOperation='lighter';
 const glow=(x,y,r,a,col)=>{
  if(a<.006)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(.25,col+'99');g.addColorStop(1,col+'00');
  c.globalAlpha=a;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 };
 // Compact hit-stop look, no gameplay pause: hard white center expands into
 // a colored collar. Keep the falloff local so the racket and court stay readable.
 glow(0,0,scale*(.43+.79*t.spread),t.flash*.64,edge);
 glow(0,0,scale*.26,t.flash*.94,'#ffffef');
 if(!reduced){
  if(key==='flame'||key==='water'){
   // Flame retains clouds and embers, water retains separate clear drops;
   // don't draw connecting graphic lines over either set of particles.
   glow(scale*t.spread*.33,0,scale*(.28+.63*t.spread),t.fade*.23,lit);
  }else{
   const count=key==='earth'?12:key==='wind'?7:key==='thunder'?8:9,rad=scale*(.21+t.spread*1.20);
   const g=c.createRadialGradient(0,0,rad*.33,0,0,rad*1.25);
   g.addColorStop(0,edge+'00');g.addColorStop(.51,edge+'30');g.addColorStop(.78,lit+'d6');g.addColorStop(1,lit+'00');
   c.fillStyle=g;
   for(let i=0;i<count;i++){
    const q=i*TAU/count+grainHash(seed+i,3)*.62+heading,r=rad*(.64+grainHash(seed+i,7)*.47);
    const x=Math.cos(q)*r,y=Math.sin(q)*r*(key==='wind'?.49:.80),w=1.1+scale*.04*grainHash(seed+i,20);
    c.globalAlpha=t.fade*(.28+.55*grainHash(seed+i,5));
    c.save();c.translate(x,y);c.rotate(q);
    if(key==='moon'||key==='wind'||key==='taichi'||key==='rescue'){
     c.beginPath();c.ellipse(0,0,w*(key==='wind'?3.2:1.6),w*.58,0,0,TAU);c.fill();
    }else{
     c.beginPath();c.moveTo(w*(key==='thunder'?3.3:2.4),0);c.lineTo(-w*.65,w);
     c.lineTo(-w*1.12,-w*.30);c.lineTo(w*.13,-w*.48);c.closePath();c.fill();
    }
    c.restore();
   }
  }
 }
 c.restore();
 return true;
}
