import * as T from '../vendor/three.module.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),V=(...p)=>new T.Vector3(...p);
export function cpuRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('No canvas context');
 const mvp=new T.Matrix4(), point=V(), a=V(),b=V(),n=V(),world=new T.Matrix4();
 const keyLight=V(-.42,.66,-.41).normalize(),normalMatrix=new T.Matrix3();
 const palette=new WeakMap();let pixels,depth;
 const srgb=Float32Array.from({length:2049},(_,i)=>i<7?12.92*i/2048:1.055*(i/2048)**(1/2.4)-.055);
 const tone=(x)=>srgb[Math.max(0,Math.min(2048,Math.round(x*2048)))];
 const pigment=[0,0,0],fiber=[0,0,0],grip=[0,0,0];let p=new Float32Array(24000);
 function color(mat,value){
  const level=clamp(Math.round(value*18),0,24),hex=mat.color.getHex();let shades=palette.get(mat);
  if(!shades||shades.hex!==hex){shades=[];shades.hex=hex;palette.set(mat,shades)}
  if(!shades[level]){
   const {r,g,b}=mat.color.clone().multiplyScalar(level/18).getRGB({},T.SRGBColorSpace);
   shades[level]=[r*255,g*255,b*255];
  }
  return shades[level];
 }
 return {
  setSize(w,h){
   if(pixels&&canvas.width===w&&canvas.height===h)return;canvas.width=w;canvas.height=h;
   pixels=ctx.createImageData(w,h);depth=new Float32Array(w*h);
  },
  render(scene,camera,crop){
   const w=canvas.width,h=canvas.height,rgba=pixels.data;
   rgba.fill(0);depth.fill(2);
   scene.updateMatrixWorld();camera.updateMatrixWorld();
   const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   function sample(x,y,z,col,alpha=255){
    const k=y*w+x;
    if(z>=depth[k]||z<=-1||z>=1)return;
    depth[k]=z;
    const off=k*4;rgba[off]=col[0];rgba[off+1]=col[1];rgba[off+2]=col[2];rgba[off+3]=alpha;
   }
   const q=V(0,-.015,0).project(camera),cx=(q.x+1)*w/2,cy=(1-q.y)*h/2,rx=w*.088,ry=h*.027;
   if(!crop&&Number.isFinite(cx+cy))for(let y=Math.max(0,Math.floor(cy-ry));y<Math.min(h,Math.ceil(cy+ry));y++){
    for(let x=Math.max(0,Math.floor(cx-rx));x<Math.min(w,Math.ceil(cx+rx));x++){
     const d=((x-cx)/rx)**2+((y-cy)/ry)**2;
     if(d<1)sample(x,y,.998,[4,9,21],Math.min(168,(1-d)*360));
    }
   }
   scene.traverseVisible(o=>{
    if(o.isLOD&&crop){o.update(camera);return}
    if((!o.isMesh&&!o.isLineSegments)||o.userData.stageOnly||o.isInstancedMesh||!o.geometry?.attributes?.position||!o.material?.color)return;
    mvp.multiplyMatrices(vp,o.matrixWorld);
    normalMatrix.getNormalMatrix(o.matrixWorld);
    // A sub-pixel cord would disappear between samples. Project each of the
    // same 35 centre lines with coverage until the woven tubes resolve.
    let geo=o.geometry;
    if(o.name==='intact-strings'){
     const e=mvp.elements,depth=Math.abs(e[7]*.39+e[15]);
     if(.00152*camera.projectionMatrix.elements[5]*(crop?.height??h)<1.65*depth)
      geo=o.parent.parent.getObjectByName('match-strings')?.geometry??geo;
    }
    const cord=geo!==o.geometry;
    const handle=o.name==='match-grip'||o.name==='overlapping-octagonal-grip';
    const pos=geo.attributes.position, norm=geo.attributes.normal,raw=geo.index?.array;
    if(pos.count*3>p.length)p=new Float32Array(pos.count*3);
    for(let k=0;k<pos.count;k++){
     point.fromBufferAttribute(pos,k).applyMatrix4(mvp);const base=k*3;
     p[base]=(point.x+1)*(crop?.width??w)*.5-(crop?.x??0);p[base+1]=(1-point.y)*(crop?.height??h)*.5-(crop?.y??0);p[base+2]=point.z;
    }
    const at=k=>(raw?raw[k]:k)*3,total=Math.min(raw?.length??pos.count,geo.drawRange.count);
    if(o.isLineSegments||cord){
     const c=color(o.material,.98);
     for(let k=0;k+1<total;k+=2){
      const i=at(k),j=at(k+1),dx=p[j]-p[i],dy=p[j+1]-p[i+1],dz=p[j+2]-p[i+2],steps=Math.min(w+h,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
      for(let st=0;st<=steps;st++){
       const f=steps?st/steps:0,x=Math.round(p[i]+dx*f),y=Math.round(p[i+1]+dy*f);
       if(x<0||x>=w||y<0||y>=h)continue;
       const z=p[i+2]+dz*f;
       if(cord){
        const index=y*w+x;
        if(z>=depth[index]||z<=-1||z>=1)continue;
        const off=index*4,alpha=rgba[off+3]/255,coat=.32;
        const opacity=coat+alpha*(1-coat);
        for(let d=0;d<3;d++)rgba[off+d]=(coat*c[d]+rgba[off+d]*alpha*(1-coat))/opacity;
        rgba[off+3]=255*opacity;depth[index]=z;
       }else sample(x,y,z,c,Math.round(194*(o.material.opacity??1)));
      }
     }
     return;
    }
    world.copy(o.matrixWorld);
    for(let k=0;k+2<total;k+=3){
     const i=at(k),j=at(k+1),l=at(k+2),x=p[i],y=p[i+1],X=p[j],Y=p[j+1],u=p[l],v=p[l+1];
     if(p[i+2]< -1||p[j+2]< -1||p[l+2]< -1||p[i+2]>1||p[j+2]>1||p[l+2]>1)continue;
     const area=(X-x)*(v-y)-(Y-y)*(u-x);if(Math.abs(area)<.001||area>0&&o.material.side!==T.DoubleSide)continue;
     const loX=Math.max(0,Math.floor(Math.min(x,X,u))),hiX=Math.min(w-1,Math.ceil(Math.max(x,X,u)));
     const loY=Math.max(0,Math.floor(Math.min(y,Y,v))),hiY=Math.min(h-1,Math.ceil(Math.max(y,Y,v)));
     if(loX>hiX||loY>hiY)continue;
     if(norm){
      n.fromBufferAttribute(norm,i/3).add(a.fromBufferAttribute(norm,j/3)).add(b.fromBufferAttribute(norm,l/3)).applyNormalMatrix(normalMatrix);
     }else{
      n.fromBufferAttribute(pos,j/3).sub(a.fromBufferAttribute(pos,i/3));b.fromBufferAttribute(pos,l/3).sub(a);
      n.cross(b).transformDirection(world);
     }
     const bounce=Math.max(0,-n.x*.34+n.y*.26+n.z*.86);
     const light=.61+Math.max(0,n.dot(keyLight))*.56+.18*bounce;
     let c=color(o.material,light);
     const pigmentData=o.material.vertexColors&&o.geometry.attributes.color?.array;
     if(pigmentData){
      for(let d=0;d<3;d++)pigment[d]=c[d]*tone((pigmentData[i+d]+pigmentData[j+d]+pigmentData[l+d])/3);
      c=pigment;
     }
     if(handle){
      // Grazing light keeps black tape visible against the midnight backdrop.
      const edge=1-Math.min(1,Math.abs(n.x*camera.matrixWorld.elements[8]+n.y*camera.matrixWorld.elements[9]+n.z*camera.matrixWorld.elements[10]));
      const reflection=31+edge*44+Math.max(0,n.dot(keyLight))*18;
      for(let d=0;d<3;d++)grip[d]=c[d]+reflection*(1-c[d]/255);
      c=grip;
     }
     // The CPU preview samples the same original felt/seam texture.
     const uv=o.geometry.attributes.uv,map=o.material.map?.image;
     const felt=o.name==='felt-tennis-ball'&&uv&&map?.data;
     const sa=(Y-v)/area,sb=(v-y)/area,ta=(u-X)/area,tb=(x-u)/area;
     for(let sy=loY;sy<=hiY;sy++){
      let A=sa*(loX+.5-u)+ta*(sy+.5-v),B=sb*(loX+.5-u)+tb*(sy+.5-v);
      for(let sx=loX;sx<=hiX;sx++,A+=sa,B+=sb){
       const C=1-A-B;
       if(A< -1e-6||B< -1e-6||C< -1e-6)continue;
       if(felt){
        const U=A*uv.getX(i/3)+B*uv.getX(j/3)+C*uv.getX(l/3);
        const Vv=A*uv.getY(i/3)+B*uv.getY(j/3)+C*uv.getY(l/3);
        const index=(Math.max(0,Math.min(map.height-1,Math.floor(Vv*map.height)))*map.width+Math.floor((1+U)%1*map.width))*4;
        for(let d=0;d<3;d++)fiber[d]=map.data[index+d]*light;
        c=fiber;
       }
       sample(sx,sy,A*p[i+2]+B*p[j+2]+C*p[l+2],c);
      }
     }
    }
   });
   ctx.putImageData(pixels,0,0);
  }
 };
}

// Rasterize cropped player meshes for close shots on non-WebGL devices.
export function courtPlayers(){
 const tiles=new WeakMap();
 return (ctx,root,view,unit,r,quality)=>{
  if(typeof document==='undefined'||!ctx.drawImage||!root.visible)return false;
  if(root.userData.windDouble?unit<15:((quality==='low'&&unit<86)||unit<25))return false;
  let tile=tiles.get(root);
  if(!tile){
   const target=document.createElement('canvas');
   if(!target.getContext?.('2d')?.createImageData)return false;
   tile={target,renderer:cpuRenderer(target)};tiles.set(root,tile)
  }
  const p=root.userData.pose,sign=root.rotation.y>1?-1:1,origin=root.position;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  const include=(pt,margin)=>{
   const center=view.getScreenPoint(origin.x+sign*pt[0],pt[1],origin.z+sign*pt[2]);
   if(!Number.isFinite(center.x+center.y))return;
   const pad=unit*margin+3;
   left=Math.min(left,center.x-pad);right=Math.max(right,center.x+pad);
   top=Math.min(top,center.y-pad);bottom=Math.max(bottom,center.y+pad);
  };
  include(p.head,.32);include(p.pelvis,.43);
  for(const j of [p.left,p.right,...p.legs]){
   include(j.shoulder,.25);include(j.elbow,.26);include(j.wrist,.4)
  }
  if(p.headAxis)include(p.right.wrist.map((v,i)=>v+p.headAxis[i]*.55),.46);
  if(right<0||bottom<0||left>view.width||top>view.height)return true;
  if(!Number.isFinite(left+top+right+bottom))return false;
  left=Math.max(0,left);top=Math.max(0,top);
  right=Math.min(view.width,right);bottom=Math.min(view.height,bottom);
  const scale=Math.min(Math.max(1.4,r),Math.sqrt((quality==='ultra'?460000:220000)/Math.max(1,(right-left)*(bottom-top))));
  const width=Math.ceil((right-left)*scale/48)*48,height=Math.ceil((bottom-top)*scale/48)*48;
  if(width<1||height<1)return false;
  tile.renderer.setSize(width,height);
  tile.renderer.render(root,view.camera,{width:view.width*scale,height:view.height*scale,x:left*scale,y:top*scale});
  ctx.drawImage(tile.target,left,top,width/scale,height/scale);
  return true
 };
}
