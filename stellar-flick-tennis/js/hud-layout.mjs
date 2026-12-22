// CSS-pixel stamina marker, using the rendered (not assumed) skeleton head.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function headMeterLayout(view,rig,{top=0,dockTop=view.height,obstacles=[]}={}){
 const head=rig?.userData?.pose?.head;
 if(!head||!view?.T||!view.width||!view.height||!rig.visible)return null;
 const p=rig.localToWorld(new view.T.Vector3(head[0],head[1]+.24,head[2]));
 const foot=rig.localToWorld(new view.T.Vector3(0,0,0));
 const h=view.getScreenPoint(p.x,p.y,p.z),f=view.getScreenPoint(foot.x,foot.y,foot.z);
 if(!h.visible||![h.x,h.y,f.y].every(Number.isFinite))return null;
 const width=clamp(Math.round(Math.abs(f.y-h.y)*.72),27,45);
 // 7 px of vertical clearance above the top of the hair. Never move the
 // marker over the face or the skill controls to force it onscreen.
 const y=h.y-7;
 if(y-6<top+2||y+5>=dockTop-2||h.x-width/2<2||h.x+width/2>view.width-2)return null;
 const box={left:h.x-width/2-2,right:h.x+width/2+2,top:y-13,bottom:y+5};
 if(obstacles.some(o=>box.left<o.right&&box.right>o.left&&box.top<o.bottom&&box.bottom>o.top))return null;
 return {x:h.x,y,width};
}
