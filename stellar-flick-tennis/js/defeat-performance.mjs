const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
const gate=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
// Time is normalized so both the 2.6 s cinematic and the short fixed-camera
// reaction read as the same sequence. Yaw is independent of torso movement.
export function defeatPerformance(age=0,duration=2.6){
 const t=clamp(Math.max(0,age)/Math.max(.8,duration));
 const bow=smooth((t-.045)/.32),turn=gate(t,.27,.32,.54,.64);
 const inhale=gate(t,.48,.59,.61,.692);
 const breath=gate(t,.605,.665,.735,.89);
 const remorse=smooth((t-.02)/.23);
 return {bow,yaw:turn>0?Math.sin((t-.29)*Math.PI*2*5.3)*turn*.21:0,
  roll:.027*bow+.036*turn*Math.sin(t*26),
  chin:-.55*bow-.065*breath+.075*inhale,
  shoulderDrop:.103*bow+.073*breath-.046*inhale,
  mouth:.11*remorse+.89*breath,remorse,breath};
}
export function defeatCamera(x,z,age,aspect=1){
 const k=smooth((age-.38)/1.78);
 const narrow=Math.max(0,.66-aspect);
 return {target:[x,1.17+.34*k,z-.10],eye:[x+.70-.32*k,1.65+.17*k,z-(3.38-.86*k+narrow*1.45)],fov:43-4*k};
}
