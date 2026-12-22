// Match-space metres. Shared with both on-court net renderers.
export const NET_POST_X=6.399;
export const WIND_SPEED_FACTOR=1.06*1.3;
const clamp01=n=>Math.min(1,Math.max(0,n));
const lead=t=>t+t*t-t*t*t; // nonzero launch slope; zero at the outside apex.

export function aroundPostRoute(start,landing,rank=0){
 const net=start.z/(start.z-landing.z);
 const sign=(Math.abs(start.x)>.55?Math.sign(start.x):Math.sign(landing.x))||1;
 // Clear the whole metal assembly (about .18m), plus ball radius.
 const outside=sign*(NET_POST_X+.54+rank*.09);
 return {net,outside,from:start.x,to:landing.x};
}
export function aroundPostX(route,p){
 const {net,outside,from,to}=route;
 if(p<=net){
  const t=clamp01(p/net);
  return from+(outside-from)*lead(t);
 }
 const t=clamp01((p-net)/(1-net));
 return to+(outside-to)*lead(1-t);
}


export function aroundPostY(t,netTime,startY,ballRadius){
 const pass=.74;
 if(t<=netTime){
  const q=clamp01(t/netTime),ease=q*q*(3-2*q);
  // A continuous entry arch never dips below the scheduled .74m pass.
  return startY+(pass-startY)*ease+.36*Math.sin(Math.PI*q)**2;
 }
 const q=clamp01((t-netTime)/(1-netTime));
 return pass-(pass-ballRadius)*q*q;
}
