// Match-only emergency techniques; no permanent unlocks or inventory mutation.
export const EMERGENCY_SKILLS={
 rescue:{name:'飛撲救球',uses:1,cost:0,desc:'每局一次。裝備後，漏接合法來球即自動飛撲挑高球，不限距離或星能。實際觸球才扣 1 次並清空剩餘星能。'},
 taichi:{name:'太極',uses:1,cost:100,desc:'每局一次。本分原地運勁，將合法來球沿弧線引至身前。首次回擊才扣 1 次及全部星能，本分不重扣。'}
};
export const newEmergency=()=>Object.fromEntries(Object.entries(EMERGENCY_SKILLS).map(([key,spec])=>[key,spec.uses]));
export const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function taiChiCatchWindow(f){
 const start=Math.max(f.age??0,f.duration);
 const end=Math.min(f.duration+2*f.after,Math.max(f.contact,start+.27));
 return {start,end};
}
export function taiChiBall(b,age,f,anchor,origin=b){
 // The field begins after the original legal first bounce (or after a
 // late activation). A transverse curl bends even an axial incoming ball.
 const start=f.attractStart??f.duration,end=f.taiContact??f.contact;
 if(!anchor||age<=start||end<=start)return b;
 const u=clamp((age-start)/(end-start),0,1);
 const pull=smooth(u),x=anchor.x+.52,z=anchor.z-.66;
 const dx=x-origin.x,dz=z-origin.z,d=Math.hypot(dx,dz);
 const nx=d>.001?-dz/d:1,nz=d>.001?dx/d:0;
 const arc=Math.min(2.65,.46+d*.28)*Math.min(1,(end-start)/.24);
 // Sin² gives a continuous lateral velocity at both boundaries. Choose
 // the rotation toward the court interior, not through the side walls.
 const side=nx*(x+origin.x)+nz*(z+origin.z-15)>0?-1:1;
 const curl=side*arc*Math.sin(Math.PI*u)**2;
 const px=b.x+(x-b.x)*pull,pz=b.z+(z-b.z)*pull;
 const cx=clamp(px+nx*curl,-10.35,10.35),cz=clamp(pz+nz*curl,.4,18.35);
 return {...b,x:u===1?x:cx,z:u===1?z:cz,y:b.y+(Math.max(.72,b.y)-b.y)*pull};
}
export function findRescue({flight:f,position,dt}){
 if(!f?.bounced||f.side!==1)return null;
 const end=f.duration+2*f.after, floor=position(end).y;
 // Give the ordinary return priority through the final hittable frame.
 // Even a rebound lower than a normal stroke can be scooped before it dies.
 const height=f.height-floor, minY=.16;
 const usable=height>minY-floor&&height>0;
 const u=usable?1+Math.sqrt(1-(minY-floor)/height):2;
 const age=Math.min(end-1e-5,f.duration+u*f.after);
 if(f.age+dt+1e-9<age)return null;
 const contact=position(Math.max(f.duration,age));
 const foot={x:clamp(contact.x-.52,-6,6),z:clamp(contact.z+.58,2.5,14)};
 return {age,contact,foot};
}
// Projectable floor geometry, identical for both renderers.
export function yinYangGeometry(n=64){
 const arc=(cx,cz,r,a,b)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [cx+r*Math.cos(t),cz+r*Math.sin(t)]});
 const disk=(cx,cz,r)=>arc(cx,cz,r,0,Math.PI*2);
 const black=[...arc(0,0,1,-Math.PI/2,Math.PI/2),...arc(0,.5,.5,Math.PI/2,-Math.PI/2),...arc(0,-.5,.5,Math.PI/2,Math.PI*1.5)];
 return [{points:disk(0,0,1),color:'#fff7e6'},{points:black,color:'#132537'},{points:disk(0,-.5,.125),color:'#fff7e6'},{points:disk(0,.5,.125),color:'#132537'}];
}
