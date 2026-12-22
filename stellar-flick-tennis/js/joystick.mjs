export function joystickVector(origin,point,radius){
 const x=point.x-origin.x,z=point.y-origin.y,mag=Math.hypot(x,z);
 if(!Number.isFinite(mag)||mag<5)return {x:0,z:0};
 const span=Math.max(10,radius,mag);return {x:x/span,z:z/span};
}
