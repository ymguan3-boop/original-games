// Short, movement-only effects. They never disable a legal swing or replay a hit.
export const STATUS_SKILLS=Object.freeze({
 ice:{kind:'freeze',duration:.24,move:0},iceVolley:{kind:'freeze',duration:.24,move:0},racketFrost:{kind:'freeze',duration:.24,move:0},
 lightning:{kind:'paralyze',duration:.72,move:.48},thunderSmash:{kind:'paralyze',duration:.72,move:.48}
});
export const STATUS_NAMES=Object.freeze({freeze:'冰凍',paralyze:'麻痺'});
export function createAthleteStatus(skill,rank=0){
 const spec=STATUS_SKILLS[skill];if(!spec)return null;
 const bonus=Math.min(3,Math.max(0,Number(rank)||0))*(spec.kind==='freeze'?.03:.06);
 return {...spec,skill,remaining:spec.duration+bonus,duration:spec.duration+bonus};
}
export function speedForStatus(status){return status?.remaining>0?status.move:1}
