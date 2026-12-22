// Continuous sports-film lens movement. No time-scale changes, game commands,
// yaw reversal, or hidden camera cuts during an interactive point.
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const safe=(x,d=0)=>Number.isFinite(x)?x:d;
export function liveCameraTarget(state,w,h){
 const portrait=w<h,ball=state.ball||{},p=state.player||{},a=state.opponent||{};
 const phase=state.phase,serve=phase==='serve',point=phase==='point';
 // Pan toward a receiver only in late flight, preserving the racket in frame.
 const anticipatory=(state.incoming&&state.contact?.x!=null) ? .57*(1-smooth((safe(state.timeToHit,.6)-.07)/.72)):0;
 const lead=safe(ball.x)+(safe(state.contact?.x)-safe(ball.x))*anticipatory;
 const x=clamp((lead*.58+safe(p.x)*.28+safe(a.x)*.14)/6,-1,1);
 const depth=clamp(safe(ball.z)/13,-1,1);
 // Keep zoom deliberately conservative in narrow phone screens; the whole
 // singles area and both athletes stay visible while the camera follows play.
 const climb=smooth((safe(ball.y)-1.85)/2.7);
 const speed=smooth((safe(state.speed)-112)/120);
 const wide=smooth((Math.max(Math.abs(safe(p.x)),Math.abs(safe(a.x)))-3.6)/1.95);
 // Fast drives, high lobs and full-stretch returns need more room.
 const base=.052-.029*smooth((safe(state.rally)-5)/4);
 const push=serve?.068:point?.055:Math.max(.013,base-.019*climb-.009*speed-.013*wide);
 const zoom=1+(portrait?push:push*1.3);
 const margin=(zoom-1)*.5;
 return {zoom,x:clamp(-x*(portrait?.022:.030),-margin,margin),y:clamp(-depth*(portrait?.016:.036)+climb*(portrait?.012:.018),-margin,margin)};
}
export function easeLiveCamera(previous,target,dt){
 const t=clamp(safe(dt),0,.1),approach=(a,b,rate)=>a+(b-a)*(1-Math.exp(-t*rate));
 const zoom=approach(previous.zoom,target.zoom,target.zoom<previous.zoom?6.8:3.85),margin=(zoom-1)*.5;
 return {zoom,x:clamp(approach(previous.x,target.x,5.3),-margin,margin),y:clamp(approach(previous.y,target.y,4.3),-margin,margin)};
}
export const staticLens=()=>({zoom:1,x:0,y:0});
export function applyLiveLens(camera,frame){
 const base=camera.projectionMatrix.clone();
 camera.zoom=frame.zoom;camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[8]-=2*frame.x;
 camera.projectionMatrix.elements[9]+=2*frame.y;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
 return base;
}
export function canvasFraming(frame,w,h){return {x:(1-frame.zoom)*w/2+frame.x*w,y:(1-frame.zoom)*h/2+frame.y*h,w:w*frame.zoom,h:h*frame.zoom}}
// WebGL has a real rail-camera parallax pass in addition to lens framing.
// Keep the direction of screen controls invariant (at most ~2 degrees yaw).
export function applyLiveDolly(camera,frame){
 const x=clamp(-frame.x*20,-.87,.87);
 const yaw=clamp(x/32,-.027,.027);
 camera.position.x+=x;
 camera.rotation.y+=yaw;
 camera.updateMatrixWorld(true);
 return {x,yaw};
}

// The first serve is an establishing shot, not a game phase. The camera clocks
// preparation and actual flight separately so serving instantly (or waiting)
// never misses the opening shot, and the engine owns all ball/clock decisions.
const smooth=(x)=>{x=clamp(x,0,1);return x*x*(3-2*x)};
export function makeOpeningCamera(){return {identity:null,ready:0,flight:0,launched:false,done:false};}
export function openingMatchPoint(state){
 return Array.isArray(state?.points)&&state.points.length>=2&&state.points.every(n=>n===0)
  &&Array.isArray(state.games)&&state.games.length>=2&&state.games.every(n=>n===0)&&!state.secondServe;
}
export function updateOpeningCamera(cue,state,dt){
 if(!state?.player)return null;
 if(cue.identity!==state.player){
  Object.assign(cue,makeOpeningCamera(),{identity:state.player});
 }
 if(!openingMatchPoint(state)||state.phase==='point'||state.rally>1)cue.done=true;
 if(cue.done)return null;
 if(state.phase==='serve'&&!cue.launched){
  cue.ready+=clamp(safe(dt),0,.1);
  return {phase:'prepare',progress:clamp(cue.ready/.95,0,1),age:cue.ready};
 }
 if(state.phase==='rally'&&state.rally===1){
  if(!cue.launched){cue.launched=true;cue.flight=0}
  else cue.flight+=clamp(safe(dt),0,.1);
  const progress=clamp(cue.flight/1.15,0,1);
  if(progress>=1){cue.done=true;return null}
  return {phase:'flight',progress,age:cue.flight};
 }
 return null;
}
export function openingCameraTarget(state,w,h,shot){
 const ordinary=liveCameraTarget(state,w,h);
 if(!shot)return ordinary;
 const portrait=w<h,server=state.server===1?state.opponent:state.player;
 const isFlight=shot.phase==='flight',p=smooth(shot.progress);
 const ball=state.ball||{},sx=clamp(safe(server?.x)/5,-1,1);
 const bx=clamp(safe(ball.x)/5,-1,1),bz=clamp(safe(ball.z)/13,-1,1);
 const nearSign=state.server===1?-1:1;
 const zoomBase=portrait?1.079:1.088;
 const zoom=isFlight?zoomBase+(ordinary.zoom-zoomBase)*p:zoomBase+Math.sin(Math.PI*p)*(portrait?.032:.033);
 const margin=(zoom-1)*.5;
 // Establish with a diagonal rail move onto the server, then follow the actual
 // ball off the racket. Both players and the complete singles court stay framed.
 const lead=(1-p)*nearSign*(portrait?.021:.026);
 const prepareX=clamp(-sx*.031+lead,-margin,margin);
 const prepareY=clamp(-nearSign*(.014+.013*p),-margin,margin);
 const followX=(-bx*(portrait?.030:.040))*(1-p)+ordinary.x*p;
 const followY=(-bz*(portrait?.028:.038))*(1-p)+ordinary.y*p;
 return {zoom,x:clamp(isFlight?followX:prepareX,-margin,margin),y:clamp(isFlight?followY:prepareY,-margin,margin)};
}
