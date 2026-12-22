import * as T from '../vendor/three.module.js';
import {BALL_RADIUS} from './ball-physics.mjs?v=27';
const {PI,abs,sin,cos,sqrt}=Math;
const W=512,H=256;
let fabric;
export function ballSeam(u){return .5+.215*cos(4*PI*u)}
// Correct for both latitude compression and the local seam angle.
function widthFactor(u){
 const slope=.43*PI*sin(4*PI*u)/cos(PI*(ballSeam(u)-.5));
 return sqrt(1+slope*slope);
}
function smooth(x){
 const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);
}
function felt(){
 const color=new Uint8ClampedArray(W*H*4),surface=new Uint8ClampedArray(W*H*4);
 let seed=361;
 const rng=()=>((seed=seed*16807%2147483647)/2147483647);
 // Fine fibres, each following the grain for two or three texels. Wrap
 // horizontally so that mipmapped backspin never reveals the cut in the UVs.
 const nap=new Float32Array(W*H);
 for(let i=0;i<nap.length;i++){
  const a=rng()*Math.PI,dir=(rng()>.5?1:-1),k=(rng()-.5)*39;
  const x=i%W,y=(i/W)|0;
  for(let j=0;j<3;j++){
   const r=(x+Math.round(j*cos(a))+W)%W,t=Math.min(H-1,Math.max(0,y+dir*Math.round(j*sin(a))));
   nap[r+t*W]+=k*(1-.31*j);
  }
 }
 for(let i=0;i<W;i++){
  const u=(i+.5)/W,w=widthFactor(u),s=ballSeam(u);
  for(let j=0;j<H;j++){
   const k=(j*W+i)*4,v=(j+.5)/H;
   const d=abs(v-s)/w,edge=1-smooth((abs(d-.010)-.0008)/.0031),join=1-smooth((d-.0066)/.0036);
   const panel=v>s?1:-1,fiber=nap[k/4]*.81;
   const fleck=panel*1.9+6*sin(u*PI*18+sin(v*37))*sin(v*73)+fiber;
   const base=[210+fleck,231+fleck*.8,29+fleck*.51],rubber=[248,247,227];
   for(let c=0;c<3;c++)color[k+c]=(base[c]-edge*43)*(1-join)+(rubber[c]+fiber*.17)*join;
   // Red encodes pile height and the recessed bonding channel. Green
   // controls roughness. Both use the same linear-space texture.
   surface[k]=150+fiber*2.4*(1-.83*join)-join*58-edge*41;
   surface[k+1]=241+fiber*.44-join*78;
   surface[k+2]=255;surface[k+3]=color[k+3]=255;
  }
 }
 function texture(a){
  const tex=new T.DataTexture(new Uint8Array(a.buffer),W,H,T.RGBAFormat);
  tex.wrapS=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
 }
 const map=texture(color);map.colorSpace=T.SRGBColorSpace;
 return {map,detail:texture(surface)};
}
// Guide three latitude rings down the curved channel. This also resolves
// the seam in the model viewer's per-triangle fallback. Every vertex stays
// on the simulation sphere, including those at the edge of the join.
function shell(){
 const width=64,height=32,half=height/2;
 const g=new T.SphereGeometry(BALL_RADIUS,width,height);
 const {position,normal,uv}=g.attributes;
 for(let i=0;i<=width;i++){
  const u=i/width,cut=ballSeam(u),gap=.009*widthFactor(u),phi=u*2*PI;
  for(let j=1;j<height;j++){
   const offset=half-j,p=j*(width+1)+i;
   const extent=offset>0?1-cut:cut;
   const v=offset===0?cut:cut+Math.sign(offset)*(gap+(extent-gap)*(abs(offset)-1)/(half-1));
   const lat=(v-.5)*PI,x=-cos(phi)*cos(lat),y=sin(lat),z=sin(phi)*cos(lat);
   normal.setXYZ(p,x,y,z);position.setXYZ(p,x*BALL_RADIUS,y*BALL_RADIUS,z*BALL_RADIUS);
   uv.setXY(p,u,v);
  }
 }
 g.computeBoundingSphere();return g;
}
export function makeTennisBall(){
 const {map,detail}=fabric??=felt();
 const material=new T.MeshPhysicalMaterial({
  color:0xffffff,map,bumpMap:detail,bumpScale:.00062,roughness:1,roughnessMap:detail,
  metalness:0,sheen:.28,sheenColor:0xf1ff95,sheenRoughness:.91,
  emissive:0x91ac16,emissiveIntensity:.10
 });
 const ball=new T.Mesh(shell(),material);ball.name='felt-tennis-ball';return ball;
}
