import {tacticalCamera} from './tactical-pose.mjs?v=75';
// Director track for the real 3D model, independent of renderer and DOM.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const curve=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
export const TAI_LEAD=.46;
const PALS={
 rescue:['#8decff','#eefaff','#4184d4'],taichi:['#9af9ef','#fff5d5','#306f8a'],
 fire:['#ff8834','#ffc980','#79283a'],ice:['#70dbff','#d5f7ff','#3c62aa'],
 wind:['#81ffd6','#d6ffee','#247972'],lightning:['#ffed8c','#fff7cf','#603cb4'],
 earth:['#edbf7b','#fff1bc','#966545'],water:['#56dbff','#c8f8ff','#2679bd']
};
export function filmPalette(skill,colors){
 const key=skill?.toLowerCase()??'';
 const element=Object.keys(PALS).find(k=>key.includes(k));
 return PALS[skill]??(element?PALS[element]:[colors?.[0]??'#82c9ff',colors?.[1]??'#eaf7ff','#375f97']);
}
export function motionFrame(action,p){
 p=clamp(p);
 if(action!=='taichi')return {p,hold:false};
 if(p<TAI_LEAD)return {p:p/TAI_LEAD,hold:true};
 return {p:(p-TAI_LEAD)/(1-TAI_LEAD),hold:false};
}
export function fullImpact(action,at){
 return action==='taichi'?TAI_LEAD+(1-TAI_LEAD)*at:at;
}
export function rescueTrack(p,hit=.42){
 const launch=curve((p-.105)/(hit-.105));
 return [mix(0,1.58,launch),mix(0,-.57,launch)];
}
export function filmChapter({action,frame,impact,hold,noBall}){
 if(action==='racketNeonBreak')return frame<.29?'三重拍陣':frame<impact?'萬拍聚勢':frame<.72?'萬拍歸宗':'破空追擊';
 if(action==='rescue')return frame<.15?'蹬地蓄力':frame<impact-.035?'飛身追球':frame<impact+.055?'極限挑球':frame<.74?'著地翻滾':'起身回穩';
 if(hold)return '畫圓運勁';
 if(action==='taichi')return frame<impact-.03?'引球入勢':frame<impact+.07?'太極回擊':'雙腳定步・收勢';
 if(noBall)return frame<.35?'蓄勢':frame<.74?'專屬姿勢・強化展開':'回復姿勢';
 return frame<.20?'開場特寫':frame<impact-.055?'蓄勢追焦':frame<impact+.07?'擊球瞬間':'收拍・球路';
}
export function filmCamera({frame:p,impact:h,aspect,position=[0,0],contact=null,action,serve,noBall,zoom=1}){
 if(noBall){
  const cut=tacticalCamera(action,p,aspect,...position,0,zoom);
  if(cut)return cut;
 }
 if(action==='racketNeonBreak'){
  const push=curve((p-.27)/.28),run=curve((p-.51)/.28),a=-.24+.47*p-1.6*run;
  const d=(Math.max(6.5,7.75/Math.max(.47,aspect))-1.25*push+1.15*run)/Math.sqrt(zoom);
  return {eye:[Math.sin(a)*d,1.12+1.77*push+.74*run,-Math.cos(a)*d-1.9*run],target:[.28*push,1.98+.06*push,-.52*push-1.95*run],fov:45};
 }
 const portrait=clamp((.91-aspect)/.55),tall=serve?1:0,rescue=action==='rescue';
 const before=curve(p/Math.max(.1,h)),after=curve((p-h)/Math.max(.2,1-h));
 const close=curve(p/.13)*(1-curve((p-.15)/.20));
 const lock=curve((p-h+.17)/.17)*(1-curve((p-h-.03)/.12));
 const widen=rescue?.54:0;
 const cut=curve((p-h)/.18),azimuth=mix(rescue?-1.04-.18*before:-.83+.56*before,-1.43,cut);
 const wide=(serve?1.15:rescue?1.75:1.30)*cut;
 const zTrack=(rescue?1.24:1.74)*cut;
 const height=.92+.55*before+.70*cut-.31*close+.84*tall*lock;
 const fov=mix(39,35,close)+7*cut+5*tall*lock;
 const sx=position[0],sz=position[1];
 const center=mix(1.01+(rescue?.07:0)+.50*cut,contact?.[1]??1.25,lock*(serve?.48:.32))+(serve?.12:0);
 const x=sx+lock*(contact?.[0]??0)*.27,z=sz+lock*(contact?.[2]??0)*.17-zTrack;
 const d=(4.35+widen+1.28*portrait+1.10*tall-.74*close-.29*lock+.35*after+wide+.60*portrait*cut)/Math.sqrt(zoom);
 return {eye:[x+Math.sin(azimuth)*d,height,z-Math.cos(azimuth)*d],target:[x,center,z],fov};
}

// The outgoing path starts exactly at the configured racket contact. The
// preview lets it fly through the camera's late wide shot instead of hiding it.
export function filmBall(p,hit,end,{action,side,hold}={}){
 const f=(p-hit)/(p<=hit?Math.max(.001,hit):Math.max(.001,1-hit));
 const [x,y,z]=end;
 if(hold)return [x+2.8,Math.max(.12,y+.19),z-3.8];
 if(f<=0){
  const q=-f,taichi=action==='taichi',rescue=action==='rescue';
  return [x+(taichi?2.8*q+.44*Math.sin(q*Math.PI):rescue?.64*q:-.53*q),
   Math.max(.043,y+.19*q+.43*q*(1-q)),z-(taichi?3.8:2.55)*q];
 }
 const lob=action==='rescue'||action==='moonLob', bend=action==='wind'?Math.sin(f*Math.PI*3)*.54:action==='waterVolley'?f*f*.81:action==='lightning'?Math.sin(f*Math.PI*5)*.07:0;
 const apex=lob?2.35:side==='serve'||side==='smash'?-.34:action==='iceVolley'?.29:.91;
 return [x+(action==='iceVolley'?-1.35:.65)*f+bend,Math.max(.043,mix(y,.043,f)+apex*Math.sin(Math.PI*f)),z-(lob?5.9:side==='smash'?6.8:5.8)*f];
}
