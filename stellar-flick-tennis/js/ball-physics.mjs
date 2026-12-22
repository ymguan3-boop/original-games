// The physical radius is shared by collision, grip, and both renderers.
// V27 uses the requested 1.2× V26 diameter (6.6 -> 7.92 cm).
export const BALL_RADIUS=.033*1.2, GRAVITY=9.81;
export const BALL_SURFACES={
 hard:{restitution:.73,friction:.74,roll:2.05},
 clay:{restitution:.69,friction:.62,roll:2.9},
 grass:{restitution:.61,friction:.80,roll:1.75}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const drag=.30, lower=.038;
// Post-contact motion: actual direction, gravity, restitution, tangential
// energy loss and rolling friction; the stadium barriers retain escaped balls.
export function continuation(start,velocity,court='hard',onGround=false){
 const surface=BALL_SURFACES[court]||BALL_SURFACES.hard;
 let x=start.x,y=Math.max(BALL_RADIUS,start.y),z=start.z,vx=velocity.x||0,vy=velocity.y||0,vz=velocity.z||0;
 const limit=22,speed=Math.hypot(vx,vz);
 if(speed>limit){vx*=limit/speed;vz*=limit/speed}
 vy=clamp(vy,-18,18);
 let rolling=false,t=0;const samples=[],bounces=[];
 function bounce(){
  y=BALL_RADIUS;vy=Math.max(0,-vy*surface.restitution);vx*=surface.friction;vz*=surface.friction;
  if(vy<.48){vy=0;rolling=true}
  else bounces.push({time:t,x,z,speed:vy});
 }
 if(onGround&&vy<0)bounce();
 else if(onGround&&vy===0)rolling=true;
 const capture=()=>({x,y,z,vx,vy,vz,rolling});
 samples.push(capture());
 const h=1/240;
 for(let i=1;i<=240*12;i++){
  let left=h;
  while(left>1e-10){
   if(rolling){
    const speed=Math.hypot(vx,vz),next=Math.max(0,speed-surface.roll*left),avg=(speed+next)/2;
    const duration=Math.min(left,speed/surface.roll);
    if(speed>lower){x+=vx/speed*avg*duration;z+=vz/speed*avg*duration;}
    const scale=speed>lower?next/speed:0;vx*=scale;vz*=scale;vy=0;y=BALL_RADIUS;
    t+=left;left=0;
   }else{
    const impact=(vy+Math.sqrt(vy*vy+2*GRAVITY*Math.max(0,y-BALL_RADIUS)))/GRAVITY;
    const hit=impact<=left+1e-10,d=hit?Math.max(0,impact):left;
    const decay=Math.exp(-drag*d),travel=(1-decay)/drag;
    x+=vx*travel;z+=vz*travel;vx*=decay;vz*=decay;
    y=Math.max(BALL_RADIUS,y+vy*d-GRAVITY*d*d/2);vy-=GRAVITY*d;t+=d;left-=d;
    if(hit)bounce();
   }
   // Ball contacts the actual low padded arena wall, rather than leaving the floor.
   // If airborne above it, leave the trajectory alone until it descends.
   if(y<1.5+BALL_RADIUS){
    if(Math.abs(x)>10.41-BALL_RADIUS){x=Math.sign(x)*(10.41-BALL_RADIUS);vx=-vx*.28;vz*=.78;}
    if(Math.abs(z)>18.41-BALL_RADIUS){z=Math.sign(z)*(18.41-BALL_RADIUS);vz=-vz*.28;vx*=.78;}
   }
  }
  samples.push(capture());
  if(rolling&&Math.hypot(vx,vz)<lower){vx=vz=0;samples[samples.length-1]=capture();break}
 }
 return {samples,bounces,seconds:(samples.length-1)*h,h};
}
export function sampleMotion(m,age){
 const q=clamp(age/m.h,0,m.samples.length-1),i=Math.floor(q),a=m.samples[i],b=m.samples[Math.min(i+1,m.samples.length-1)],f=q-i;
 const mix=k=>a[k]+(b[k]-a[k])*f;
 return {x:mix('x'),y:Math.max(BALL_RADIUS,mix('y')),z:mix('z'),vx:mix('vx'),vy:mix('vy'),vz:mix('vz'),rolling:a.rolling&&b.rolling};
}
// Exact bounce apex position is retained for existing timing/aiming.
export function reboundProgress(u){
 // 20% drag through the two halves; no jump at either contact.
 // Normalized so u=1 is the planned return position and u=2 is second landing.
 const k=.18;
 return (1-Math.exp(-k*Math.max(0,u)))/(1-Math.exp(-k));
}

// Mild aerodynamic drag in flight, normalized to the selected landing point.
// The inverse locates the actual crossing of the net rather than testing early.
const flightDrag=.17,flightFactor=-Math.expm1(-flightDrag);
export function flightProgress(t){return -Math.expm1(-flightDrag*clamp(t,0,1))/flightFactor}
export function flightTimeForProgress(p){return -Math.log1p(-clamp(p,0,1)*flightFactor)/flightDrag}

// Deflected ball in the string-break / dropped-racket shot, shared by
// presentation and match state so the cut back to court cannot reset the ball.
export function damageBallMotion(contact,side,court){
 const dir=side===1?-1:1;
 return continuation(contact,{x:-dir*.72,y:.95,z:dir*2.65},court);
}
