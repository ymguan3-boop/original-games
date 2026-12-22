// Metre-based singles court. Only the first bounce decides in/out; line
// contact counts as in. The second bounce may naturally travel off court.
export const SINGLES_HALF_WIDTH=4.115, SINGLES_HALF_LENGTH=11.885;
export const VOLLEY_BOUNDS=Object.freeze({x:SINGLES_HALF_WIDTH-.12,z:SINGLES_HALF_LENGTH-.12});
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const isFirstLandingIn=(x,z,serve=false)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=SINGLES_HALF_WIDTH&&Math.abs(z)<=(serve?6.4:SINGLES_HALF_LENGTH);
export const isPlacedVolley=skill=>['iceVolley','windVolley','waterVolley'].includes(skill);
export function placeVolley({skill,x,z,dir}){
 if(!isPlacedVolley(skill))return null;
 // Constrain planned first contact only. Subsequent spin and rebound remain
 // the original signature trajectories, even across the doubles alley.
 return {x:clamp(x,-VOLLEY_BOUNDS.x,VOLLEY_BOUNDS.x),z:dir*clamp(Math.abs(z),.7,VOLLEY_BOUNDS.z)};
}
