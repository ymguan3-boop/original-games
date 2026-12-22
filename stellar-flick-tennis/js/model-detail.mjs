// Rounded structural profile: geometry only, works without renderer features.
export function beveledBox(T, bevel=.12, segments=6){
 const r=Math.max(.001,Math.min(.49,bevel));
 const geometry=new T.BoxGeometry(1,1,1,segments,segments,segments);
 const p=geometry.attributes.position,n=geometry.attributes.normal;
 const core=.5-r,v=new T.Vector3(),inner=new T.Vector3(),normal=new T.Vector3();
 // Concentrate vertices in each bevel instead of wasting them on broad flat faces.
 const warping=x=>{const u=Math.min(1,Math.abs(x)*2);return Math.sign(x)*(u<=1/3?core*3*u:core+r*(u-1/3)*1.5)};
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);v.set(warping(v.x),warping(v.y),warping(v.z));
  inner.set(Math.max(-core,Math.min(core,v.x)),Math.max(-core,Math.min(core,v.y)),Math.max(-core,Math.min(core,v.z)));
  normal.copy(v).sub(inner).normalize();
  v.copy(inner).addScaledVector(normal,r);
  p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
 }
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}
export function pixelRatioForQuality(w,h,dpr=1,quality='auto',cpu=false){
 const area=Math.max(1,w*h),native=Math.max(1,Number.isFinite(dpr)?dpr:1);
 if(quality==='low')return Math.min(1,Math.sqrt(1_400_000/area));
 if(cpu)return Math.min(native,1.5,Math.sqrt(1_650_000/area));
 if(quality==='ultra')return Math.min(3.5,Math.max(1.65,native),Math.sqrt(8_294_400/area),4096/Math.max(w,h));
 return Math.min(native,2,Math.sqrt(2_400_000/area));
}
