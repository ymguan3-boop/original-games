// A deliberate mostly-vertical swipe triggers the currently legal technique.
export function isAimSkillSwipe(dx,dy){
 return Number.isFinite(dx)&&Number.isFinite(dy)&&dy<=-48&&-dy>=Math.abs(dx)*1.6
}

// When multiple legal shots are shown, the endpoint chooses the nearest
// visible arrow/card. Wait for pointer-up so users can change their selection.
export function chooseAimSkillSwipe(dx,dy,endX,choices){
 if(!Array.isArray(choices)||!choices.length||!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(endX))return null;
 if(choices.length===1)return isAimSkillSwipe(dx,dy)?choices[0].id:null;
 if(dy>-48||-dy<Math.abs(dx)*.75)return null;
 let best=null,distance=Infinity;
 for(const c of choices){
  if(typeof c?.id!=='string'||!Number.isFinite(c.center))continue;
  const d=Math.abs(endX-c.center);if(d<distance){distance=d;best=c.id}
 }
 return best;
}
