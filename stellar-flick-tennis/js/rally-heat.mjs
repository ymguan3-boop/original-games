// Same per-point shot count drives both foley and visual heat. Serve = shot 1.
// No gameplay modifier: the ball's collision geometry and trajectory remain independent.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const MAX_HEAT_SHOT=11;
const COLORS=[
 ['#d8ef3b','#eafc69','#fffed4'],
 ['#ffc731','#ffeb73','#fffed6'],
 ['#f88d31','#ffbd58','#fff4b6'],
 ['#f76a20','#ffa43e','#fff0a0'],
 ['#f4421d','#ff8b30','#fff0a4'],
 ['#ed3025','#ffb735','#fffbd9'],
 ['#ff3145','#ffd645','#fffbea'],
 ['#ed3478','#ffb52e','#fffac9'],
 ['#cc4eff','#ff8553','#fffdf2'],
 ['#5e8cff','#fb54d9','#fffff4'],
 ['#2fddff','#ff3db0','#ffffff']
];
export function rallyHeat(rally){
 const n=clamp(Math.floor(Number(rally)||0),0,MAX_HEAT_SHOT);
 const intensity=Math.max(0,(n-1)/(MAX_HEAT_SHOT-1));
 const [outer,inner,core]=COLORS[Math.max(0,n-1)];
 return {shot:n,intensity,outer,inner,core,flame:n>=4,prism:n>=9,glow:n>1,particles:n>=4?Math.min(26,4+2*n):0};
}
export function rallyImpactGain(rally){
 const n=clamp(Math.floor(Number(rally)||1),1,MAX_HEAT_SHOT);
 // 0.68 dB each strike, capped at +6.8 dB. Existing master compressor
 // smooths the transients; no change to crowd, bounce, or music volume.
 return Math.pow(10,(n-1)*.68/20);
}
export function rallyHeatAmount(state){
 if(!state||state.ball?.visible===false)return 0;
 if(['rally','aim','cinematic','counter','damage'].includes(state.phase))return 1;
 if(state.phase==='point'&&state.pointEnd)return clamp(1-(state.pointEnd.age||0)/.55,0,1);
 return 0;
}
export function heatState(state){
 const h=rallyHeat(state?.rally);
 const amount=rallyHeatAmount(state);return {...h,amount,intensity:h.intensity*amount};
}
const rgba=(hex,a)=>{
 const rgb=parseInt(hex.slice(1),16);return 'rgba('+[rgb>>16,(rgb>>8)&255,rgb&255].join(',')+','+clamp(a,0,1)+')'
};
function radial(ctx,x,y,r,inner,outer,alpha){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,rgba(inner,alpha));g.addColorStop(.3,rgba(inner,alpha*.62));
 g.addColorStop(.63,rgba(outer,alpha*.33));g.addColorStop(1,rgba(outer,0));
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
const rainbow=['#ff4949','#ffba3f','#fff379','#7eff8f','#4feaff','#6b96ff','#d36bff','#ff6dd3'];
// A restrained world-anchored trail shared by both GPU and software view.
// Only camera projection moves the effects when the camera cuts; no screen-space ghosts.
export function createRallyFlame(){
 let age=0,history=[],lastRally=-1,lastPhase='',last=null;
 const reset=()=>{history=[];last=null;lastRally=-1;lastPhase='';age=0};
 function draw(ctx,view,state,dt,{reduced=false}={}){
  const heat=heatState(state),amount=rallyHeatAmount(state),ball=view.ball;
  if(!heat.glow||amount<=0||!ball?.visible){reset();return false}
  const current=ball.position;
  if(lastRally!==state.rally||lastPhase!==state.phase){history=[];last=null}
  lastRally=state.rally;lastPhase=state.phase;
  const t=clamp(Number(dt)||0,0,.08);age+=t;
  const p=view.getScreenPoint(current.x,current.y,current.z);
  if(t>0){
   const moved=last?Math.hypot(last.x-current.x,last.y-current.y,last.z-current.z):0;
   if(moved>3.5)history=[];
   if(state.phase==='rally'&&(!last||moved>.012)){history.push({x:current.x,y:current.y,z:current.z,age});last={x:current.x,y:current.y,z:current.z}}
   while(history.length>22||history[0]?.age<age-.24)history.shift();
  }
  if(!p.visible)return false;
  let dirX=0,dirY=-1,tail=0;
  const pp=view.getScreenPoint(current.x,current.y+.078,current.z);
  const diameter=Math.hypot(pp.x-p.x,pp.y-p.y)||1;
  const radius=clamp(3.5+heat.intensity*12+diameter*.45,4,22);
  let q=null;
  for(let i=history.length-2;i>=0;i--){
   const v=history[i],point=view.getScreenPoint(v.x,v.y,v.z);
   if(!point.visible)continue;
   const d=Math.hypot(point.x-p.x,point.y-p.y);
   if(d>3&&d<260){q=point;tail=d;break}
  }
  if(q){dirX=(q.x-p.x)/tail;dirY=(q.y-p.y)/tail}
  const amountSoft=amount*(reduced?.60:1);
  ctx.save();
  // Gold/amber light is visible even on the second and third shots.
  ctx.globalCompositeOperation='lighter';
  radial(ctx,p.x,p.y,radius,heat.inner,heat.outer,(.35+.32*heat.intensity)*amountSoft);
  if(heat.prism&&!reduced){
   const prism=(heat.shot-8)/3;
   for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5+age*.7,x=p.x+Math.cos(a)*radius*.49,y=p.y+Math.sin(a)*radius*.49;
    radial(ctx,x,y,radius*.75,rainbow[(i*2)%rainbow.length],rainbow[(i*2+1)%rainbow.length],.22*prism*amount);
   }
  }
  if(!reduced&&state.phase==='rally'){
   const pts=history.map(v=>({...view.getScreenPoint(v.x,v.y,v.z),age:v.age})).filter(v=>v.visible);
   let traveled=0;
   for(let i=pts.length-1;i>0;i--){
    const a=pts[i],b=pts[i-1],d=Math.hypot(a.x-b.x,a.y-b.y);traveled+=d;if(d>80||traveled>120)break;
    const k=clamp(1-(age-b.age)/.24,0,1),w=1+heat.intensity*5*k;
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=rgba(heat.prism?rainbow[(i+heat.shot)%rainbow.length]:heat.outer,.32*k*amount);ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    ctx.strokeStyle=rgba(heat.inner,.6*k*amount);ctx.lineWidth=Math.max(.8,w*.36);ctx.stroke();
   }
  }
  // A moving flame shell: layered irregular tongues swept away from the ball.
  // The size is capped independently of the 3D sphere, so it doesn't obstruct play.
  if(heat.flame&&!reduced){
   const moving=state.phase==='rally',length=clamp(radius*(1.3+heat.intensity*1.8)+(moving?Math.min(28,tail*.4):0),radius,72);
   ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(dirY,dirX));
   for(let j=0;j<3;j++){
    const k=(j+1)/3,fluct=1+.10*Math.sin(age*15+j*2.2+heat.shot*.6),L=length*(1-j*.18)*fluct,
     width=radius*(.50-j*.10),swirl=Math.sin(age*10+j*1.7)*width*.34;
    const g=ctx.createLinearGradient(-radius*.5,0,L,0);
    g.addColorStop(0,rgba(heat.core,.87*amount));
    g.addColorStop(.23,rgba(heat.inner,(.73-j*.12)*amount));
    g.addColorStop(.59,rgba(heat.prism?rainbow[(j*2+heat.shot)%rainbow.length]:heat.outer,.42*amount));
    g.addColorStop(1,rgba(heat.outer,0));
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-radius*.35,0);
    ctx.bezierCurveTo(-radius*.20,width,L*.22,width*1.12,L*.40,width*.40+swirl);
    ctx.bezierCurveTo(L*.58,width*.12,L*.79,width*.28,L,swirl*.35);
    ctx.bezierCurveTo(L*.65,-width*.22,L*.47,-width*.82,L*.20,-width*.48);
    ctx.bezierCurveTo(0,-width*.76,-radius*.55,-width*.10,-radius*.35,0);ctx.fill();
   }
   // Bounded sparks, warm early, prismatic in a long rally. Continuous phases,
   // no full-screen flashes or random frame-to-frame strobing.
   for(let i=0;i<heat.particles;i++){
    const phase=(age*(.9+(i%5)*.13)+i*.6180339)%1,life=1-phase;
    const spread=(Math.sin(i*7.81)*.72+Math.sin(age*4+i)*.18)*radius*(.2+phase*1.1);
    const x=phase*length*1.2,y=spread,rr=(.6+heat.intensity*1.15)*life+.23;
    ctx.fillStyle=rgba(heat.prism?rainbow[i%rainbow.length]:i%3===0?heat.core:heat.inner,amount*life*.84);
    ctx.beginPath();ctx.ellipse(x,y,rr*(1+heat.intensity*.95),rr,0,0,Math.PI*2);ctx.fill();
   }
   ctx.rotate(-Math.atan2(dirY,dirX));ctx.translate(-p.x,-p.y);
  }
  // Keep the little actual ball readable at the centre of the expanding plume.
  radial(ctx,p.x,p.y,Math.max(2,radius*.32),heat.core,heat.inner,(.50+heat.intensity*.28)*amountSoft);
  ctx.restore();return true
 }
 return {draw,reset};
}
