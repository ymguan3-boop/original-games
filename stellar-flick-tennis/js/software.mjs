import {canvasBowl,pressBox} from './stadium-canvas.mjs';
import {castPlayer} from './match-light.mjs';
import {courtPlayers} from './raster.mjs?v=64';
import {courtAtlas,COURT_PALETTES,POST,cordHeight} from './court-materials.mjs?v=62';
import {quickVenue as localCourt} from './major-venues.mjs?v=52';
import {yinYangGeometry} from './emergency.mjs?v=36';
import {BALL_RADIUS} from './ball-physics.mjs?v=27';
import {handLandmarks} from './anatomy.mjs?v=75';
import {canvasFraming} from './live-camera.mjs?v=52';
// Software presentation for browsers without WebGL. Reuses the same 3D joints,
// view matrix, lens, animation clock and camera cuts as the GPU renderer.
export function software(canvas,P){
 let c=canvas.getContext('2d',{alpha:false}),cached=null,courtCameraKey='',aimCache=null,aimCameraKey="",w,h,r,colors,view,tile=null,audience=null,fanTime=0,fanBoost=0,fanSlot=-1,venue=null;
 function line(a,b,width,color){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
 function oval(p,rx,ry,col,angle=0){if(!Number.isFinite(p.x+p.y+rx+ry)||rx>1e4)return;c.fillStyle=col;c.beginPath();c.ellipse(p.x,p.y,Math.abs(rx),Math.abs(ry),angle,0,6.284);c.fill()}
 function tri(points,col){c.fillStyle=col;c.beginPath();for(const p of points)c.lineTo(p.x,p.y);c.closePath();c.fill()}
 function ground(x,z,X,Z,col){tri([P(x,0,z),P(X,0,z),P(X,0,Z),P(x,0,Z)],col)}
 function textureCourt(nearZ){
  if(!tile||typeof canvas.getContext!=='function')return;
  const image=tile,pixels=image.naturalWidth||image.width,rows=image.naturalHeight||image.height;
  if(!pixels||!rows)return;
  const reach=Math.min(11.885,nearZ),unit=2.745,depth=2.964;
  if(reach<=-11.885)return;
  c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=.68;
  const draw=(p,q,a,dx,dy,last,fraction)=>{
   c.save();c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.lineTo(a.x,a.y);c.closePath();c.clip();
   c.transform(dx.x/pixels,dx.y/pixels,dy.x/(rows*fraction),dy.y/(rows*fraction),last.x,last.y);
   c.drawImage(image,0,0);c.restore()
  };
  for(let z=-11.885;z<reach;z+=depth)for(let x=-5.485;x<5.484;x+=unit){
   const z2=Math.min(z+depth,reach),x2=Math.min(x+unit,5.485),fraction=(z2-z)/depth;
   const a=P(x,0,z),b=P(x2,0,z),d=P(x,0,z2),e=P(x2,0,z2);
   const path=[a,b,d,e];if(path.some(p=>!Number.isFinite(p.x+p.y)||Math.abs(p.x)+Math.abs(p.y)>40000))continue;
   if(path.every(p=>p.y<0)||path.every(p=>p.y>h)||path.every(p=>p.x<0)||path.every(p=>p.x>w))continue;
   const v=(p,q)=>({x:p.x-q.x,y:p.y-q.y});
   draw(a,b,d,v(b,a),v(d,a),a,fraction);
   draw(b,e,d,v(e,d),v(e,b),v(b,v(e,d)),fraction);
  }
  c.restore()
 }
 function fanSprite(p,width,height,k){
  if(!audience||width<1.3||height<2.2||!Number.isFinite(p.x+p.y+width+height))return false;
  const {im,atlas,frame}=audience,W=im.naturalWidth||im.width,H=im.naturalHeight||im.height;
  if(!W||!H||!c.drawImage)return false;
  const n=((k*179+541)%1009+1009)%1009,identity=n%atlas.cols,pose=frame(fanTime,(n%113)/113*6.1,fanBoost);
  const cellW=W/atlas.cols,cellH=H/atlas.rows;
  c.drawImage(im,identity*cellW+1,pose*cellH+1,cellW-2,cellH-2,p.x-width*.5+pose*.038*width*Math.sin(fanTime*4.2+n),p.y-height+.08*height-pose*.035*height*(1+Math.sin(fanTime*6+n)),width,height);
  return true
 }
 // The broadcast lens has a level horizon. Reproject the same material
 // atlas by horizontal spans, then paint exact world-coordinate lines.
 let atlas,atlasPlace,atlasTile;
 function courtSurface(){
  const key=venue?.surface||Object.keys(COURT_PALETTES).find(k=>COURT_PALETTES[k][0]===colors[0])||'hard';
  return venue||localCourt(key)
 }
 function projectMaterial(){
  if(typeof document==='undefined'||!c.drawImage)return false;
  const place=courtSurface();
  if(atlasTile!==tile||atlasPlace!==place){
   atlas=courtAtlas(place.surface,tile,place,true);atlasPlace=place;atlasTile=tile;
  }
  for(let i=0;i<320;i++){
   const z=i*.125-20,z2=z+.125;
   const q=P(-12,0,z),b=P(12,0,z2);
   if(q.y>h||b.y<0||b.x<=q.x||!Number.isFinite(q.x+b.x+q.y+b.y))continue;
   c.drawImage(atlas,0,i*4,atlas.width,4,q.x,q.y,b.x-q.x,b.y-q.y+.7/r)
  }
  const end=P(0,0,20).y;
  if(end<h)c.drawImage(atlas,0,atlas.height-2,atlas.width,2,P(-12,0,20).x,end-.5,P(12,0,20).x-P(-12,0,20).x,h-end+1);
  return true;
 }
 function markings(near){
  const ink='#fffef7';
  function mark(x,z,X,Z,thickness){
   if(z>near&&Z>near)return;
   const a=P(x,0,Math.min(z,near)),b=P(X,0,Math.min(Z,near));
   if(a.y>h+4&&b.y>h+4)return;
   if(!Number.isFinite(a.x+b.x+a.y+b.y))return;
   if(x===X)ground(x-thickness*.5,z,x+thickness*.5,Math.min(near,Z),ink);
   else ground(x,z-thickness*.5,X,z+thickness*.5,ink);
   line(a,b,1.14,ink);
  }
  for(const side of [-1,1]){
   for(const x of [4.115,5.485])mark(side*x,-11.885,side*x,11.885,.059);
   mark(-5.485,side*11.885,5.485,side*11.885,.096);
   mark(-4.115,side*6.4,4.115,side*6.4,.059);
   mark(0,side*11.815-.07,0,side*11.815+.07,.06);
  }
  mark(0,-6.4,0,6.4,.059)
 }
 function drawCourt(){
  const apron=c.createLinearGradient(0,0,0,h);apron.addColorStop(0,venue?.wall||'#11132b');apron.addColorStop(.59,colors[0]);apron.addColorStop(1,colors[0]);
  c.fillStyle=apron;c.fillRect(0,0,w,h);
  const top=P(0,0,-18.6),edge=P(0,0,18.6);
  if(!projectMaterial()){
   const g=c.createLinearGradient(0,top.y,0,edge.y);
   g.addColorStop(0,colors[3]);g.addColorStop(.55,colors[2]);g.addColorStop(1,colors[1]);ground(-5.485,-11.885,5.485,11.885,g);textureCourt(11.885);
  }
  markings(11.885);
  canvasBowl({c,P,w,h,line,tri,oval,fanSprite,venue:courtSurface()});
 }
 function net(){
  const span=POST-.1,base=x=>P(x,.032,0),tip=(x,t=1)=>P(x,.032+(cordHeight(x)-.032)*t,0);
  const unit=Math.abs(P(1,0,0).x-P(0,0,0).x);
  if(!Number.isFinite(unit)||unit>2200)return;
  // Limit the number of threads to avoid flicker at distance.
  const cols=Math.min(254,Math.max(42,Math.floor(2*span*unit/3)));
  const rows=Math.max(5,Math.min(17,Math.floor(unit/3.5)));
  c.beginPath();
  for(let i=0;i<=cols;i++){
   const x=span*(i*2/cols-1),a=base(x),b=tip(x);
   c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
  }
  for(let j=0;j<rows;j++)for(let i=0;i<=24;i++){
   const t=tip(span*(i/12-1),j*.95/rows);
   if(i===0)c.moveTo(t.x,t.y);else c.lineTo(t.x,t.y)
  }
  c.strokeStyle='#111e2ba8';c.lineWidth=Math.max(.49,unit*.0041);c.stroke();
  line(base(-span),base(span),Math.max(.9,unit*.022),'#14242c99');
  for(const sign of [-1,1]){
   const x=sign*POST;
   line(P(x,0,0),tip(x),Math.max(3,unit*.121),'#193442');
   line(P(x-.024,.09,0),tip(x-.024),Math.max(.7,unit*.022),'#718996');
   line(P(x,.995,0),tip(x),Math.max(3,unit*.135),'#d8e2de');
   line(P(x,.775,0),P(x+sign*.158,.86,0),Math.max(1.4,unit*.049),'#d4a361');
   oval(base(x),Math.max(2,unit*.131),Math.max(.9,unit*.048),'#13283a')
  }
  for(const [dy,col,width] of [[-.069,'#172634',.036],[-.031,'#fffcf1',.067]]){
   c.beginPath();
   for(let i=0;i<=32;i++){
    const x=span*(i/16-1),q=P(x,cordHeight(x)+dy,0);
    if(i===0)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y)
   }
   c.strokeStyle=col;c.lineWidth=Math.max(1.4,unit*width);c.stroke();
  }
  line(base(0),tip(0),Math.max(1.15,unit*.054),'#fffcf1');
 }
 const drawModel=courtPlayers();
 let tier='auto';
 function actor(root,away){
  const {x,z}=root.position,sign=away?-1:1,pose=root.userData.pose;
  const p=([a,b,d])=>P(x+a*sign,b,z+d*sign),base=P(x,0,z),unit=1/view.camera.position.distanceTo(root.position)*h/2/Math.tan(view.camera.fov*Math.PI/360);
  if(!Number.isFinite(unit)||unit>2800)return;
  if(view.camera.position.z>=22)castPlayer(c,root,P,unit);
  if(drawModel(c,root,view,unit,r,tier))return;
  const palette=away?root.userData.palette:null;
  const shirt=palette?.shirt??(away?'#ff5843':'#04dacd'),sleeve=palette?.sleeve??(away?'#b21e48':'#0a5376'),skin=palette?.skinLight??(away?'#c88762':'#f7bb86'),ink='#191d36',hair=palette?.hair??ink;
  const dot=(q,r,col,k=1)=>{
   const R=r*unit;oval(q,R,R*k,col);
   if(R>5&&c.createRadialGradient){
    const g=c.createRadialGradient(q.x-R*.41,q.y-R*.33,0,q.x,q.y,R*1.13);
    g.addColorStop(0,'#ffffff48');g.addColorStop(.45,'#fcffff00');g.addColorStop(1,'#14073c61');
    oval(q,R,R*k,g)
   }
  };
  const seg=(a,b,r,col)=>{
    const width=Math.max(.75,r*unit);line(a,b,width,col);
    if(width>5){const norm=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=(b.y-a.y)/norm*.49*width,ny=(a.x-b.x)/norm*.49*width;
     const g=c.createLinearGradient(a.x-nx,a.y-ny,a.x+nx,a.y+ny);g.addColorStop(0,'#ffffff44');g.addColorStop(.35,'#fff9ef00');g.addColorStop(.92,'#0f082840');g.addColorStop(1,'#171e4e08');line(a,b,width,g)}
  };
  const skinLimb=(label,j,kind)=>{
   seg(p(j.shoulder),p(j.elbow),kind==='arm'?.137:.155,skin);seg(p(j.elbow),p(j.wrist),kind==='arm'?.096:.104,skin);
   const mesh=root.getObjectByName(label+'-'+kind+'-continuous-skin');
   if(!mesh||unit<21)return
   const attr=mesh.geometry.attributes.position,sideCount=18,rows=attr.count/sideCount,centres=[],rings=[];
   for(let i=0;i<rows;i++){
    const pts=[];let cx=0,cy=0;
    for(let k=0;k<sideCount;k++){const n=i*sideCount+k,q=p([attr.getX(n),attr.getY(n),attr.getZ(n)]);pts.push(q);cx+=q.x;cy+=q.y}
    centres.push({x:cx/sideCount,y:cy/sideCount});rings.push(pts)
   }
   const L=[],R=[];
   for(let i=0;i<rows;i++){
    const a=centres[Math.max(0,i-1)],b=centres[Math.min(rows-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    const score=q=>q.x*dy/len-q.y*dx/len;
    L.push(rings[i].reduce((aa,bb)=>score(aa)<score(bb)?aa:bb));
    R.push(rings[i].reduce((aa,bb)=>score(aa)>score(bb)?aa:bb))
   }
   const idx=kind==='arm'?3:2,l=L[idx],rr=R[idx],shade=c.createLinearGradient(l.x,l.y,rr.x,rr.y);
   shade.addColorStop(0,palette?.jaw??(away?'#9b503c':'#b97755'));shade.addColorStop(.40,skin);shade.addColorStop(.66,palette?.skinLight??(away?'#dc9b79':'#ffe0b1'));shade.addColorStop(1,palette?.skin??(away?'#a7614b':'#c48465'));
   tri([...L,...R.reverse()],shade)
  };
  const drawHand=(label,group)=>{
   if(!group?.visible)return;
   const mark=group.userData.landmarks,transform=a=>{const q=group.children[0].localToWorld(new view.T.Vector3(...a));return P(q.x,q.y,q.z)};
   seg(transform(mark.wrist),transform(mark.palm),.059,skin);
   seg(transform(mark.digits[0][0]),transform(mark.digits[3][0]),.034,skin);
   dot(transform(mark.palm),.041,skin,1.06);
   if(unit<28)return;
   for(const d of mark.digits)for(let i=1;i<d.length;i++)seg(transform(d[i-1]),transform(d[i]),.024-i*.0019,skin);
   const t=mark.thumb;for(let i=1;i<t.length;i++)seg(transform(t[i-1]),transform(t[i]),.028,skin);
  };
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

  for(const [idx,leg] of pose.legs.entries()){
   const a=p(leg.shoulder),e=p(leg.elbow),b=p(leg.wrist);
   skinLimb(idx?'right':'left',leg,'leg');seg(a,lerp(a,e,.53),.212,ink);seg(lerp(e,b,.7),b,.112,'#cfeaff');dot(b,.102,'#82a9c8',.66);
   dot({...b,y:b.y-unit*.015},.094,'#edf6ff',.56);
   seg({x:b.x-unit*.06,y:b.y-unit*.024},{x:b.x+unit*.027,y:b.y-unit*.024},.016,shirt);
   if(unit>36)for(let j=0;j<3;j++)line({x:b.x+unit*(j*.032-.045),y:b.y-.034*unit},{x:b.x+unit*(j*.032-.015),y:b.y-.042*unit},Math.max(.4,unit*.008),'#97acb5');
  }
  const q=p(pose.pelvis),n=p(pose.neck),head=p(pose.head);
  seg(n,head,.116,skin);
  const shoulder=p(pose.right.shoulder),shoulderB=p(pose.left.shoulder);
  // Torso silhouette follows real shoulder yaw and angular jersey profile.
  const shape=(o,light,dark,base)=>{
   if(!o)return false;
   const at=o.geometry.attributes.position,points=[];
   for(let j=0;j<at.count;j+=Math.max(1,Math.floor(at.count/260))){
    const v=o.localToWorld(new view.T.Vector3().fromBufferAttribute(at,j));points.push(P(v.x,v.y,v.z))
   }
   points.sort((a,b)=>a.x-b.x||a.y-b.y);
   const hull=[],cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
   for(const x of points){while(hull.length>1&&cross(hull.at(-2),hull.at(-1),x)<=0)hull.pop();hull.push(x)}
   const lower=hull.length;
   for(let i=points.length-2;i>=0;i--){const x=points[i];while(hull.length>lower&&cross(hull.at(-2),hull.at(-1),x)<=0)hull.pop();hull.push(x)}
   if(hull.length<4)return false;
   const left=points[0],right=points.at(-1),g=c.createLinearGradient(left.x,left.y,right.x,right.y);
   g.addColorStop(0,dark);g.addColorStop(.32,base);g.addColorStop(.62,light);g.addColorStop(1,dark);tri(hull,g);return true
  };
  if(!shape(root.getObjectByName('shorts'),'#324862','#10182c',ink))dot(q,.225,ink,.55);
  if(!shape(root.getObjectByName('sculpted-performance-jersey'),palette?.muted??(away?'#ff8c76':'#64f1e5'),sleeve,shirt))seg(q,lerp(q,n,.78),.36,shirt);
  seg(lerp(n,head,.12),lerp(n,head,.27),.115,skin);
  seg(lerp(shoulder,shoulderB,.35),lerp(shoulder,shoulderB,.65),.019,'#f9ffe1');
  for(let u of [-1,1]){
   const f=p([pose.torso[0]+u*.119,pose.torso[1]-.22,pose.torso[2]+.072]);
   const t=p([pose.torso[0]+u*.146,pose.torso[1]+.054,pose.torso[2]+.109]);
   seg(f,t,.019,sleeve);
   if(unit>38)seg({x:f.x+u*unit*.012,y:f.y},{x:t.x+u*unit*.011,y:t.y},.005,'#b8e6f0c0');
  }
  if(unit>46)dot({x:q.x+unit*.084,y:q.y-unit*.39},.019,'#ffdd78',1.2);
  for(const a of [pose.left,pose.right]){
   const label=a===pose.right?'right':'left',j=root.getObjectByName(label+'-arm-continuous-skin')?.userData?.joints||a,u=p(j.shoulder),e=p(j.elbow),b=p(j.wrist);
   skinLimb(label,j,'arm');if(!shape(root.getObjectByName(label+'-armSleeve-continuous-skin'),palette?.muted??(away?'#c64a56':'#3a7895'),palette?.deep??(away?'#6c153c':'#10384a'),sleeve))seg(u,lerp(u,e,.40),.17,sleeve);seg(lerp(e,b,.84),lerp(e,b,.96),.075,'white');
  }
  const rolling=pose.side==='rescue'&&Math.abs(pose.rescueRoll??0)>.02;
  const upDx=head.x-n.x,upDy=head.y-n.y,upLen=Math.hypot(upDx,upDy)||1;
  const ux=rolling?upDx/upLen:0,uy=rolling?upDy/upLen:-1;
  const face=(a,b,d=-.12)=>({x:head.x+unit*(-uy*a+ux*b),y:head.y+unit*(ux*a+uy*b)});
  const front=(view.camera.position.z-z)*sign<0;
  dot(head,.116,skin,1.23);dot(face(0,.074),.127,hair,front?.64:.92);
  const shapeId=root.userData.shape,cut=shapeId?.cut??0;
  for(let i=-2;i<=2;i++)dot(face(i*.040,(away?.091:.106)-.009*Math.abs(i)+.008*(cut%4)+.008*i*(shapeId?.part||0),0),away?.038:.046,hair,.50+.13*(cut%3));
  if(front&&pose.defeat?.remorse>.17){
   const model=root.getObjectByName('full-head');
   // Use the actual rotated head with world projection, even in CPU mode.
   const fp=(x,y,z)=>{if(!model)return face(x,y,z);const v=model.localToWorld(new view.T.Vector3(x,y,z));return view.getScreenPoint(v.x,v.y,v.z)};
   for(const k of [-1,1]){
    seg(fp(k*.021,.035,-.119),fp(k*.062,.015,-.112),.007,ink);
    seg(fp(k*.025,-.002,-.12),fp(k*.062,-.009,-.119),.006,ink);
    dot(fp(k*.047,-.009,-.129),.004,ink);
   }
   if(pose.defeat.mouth>.23)dot(fp(0,-.081,-.117),.020,'#78434a',.2+pose.defeat.mouth*.58);
   else {const m=fp(0,-.074,-.117);seg(fp(-.025,-.085,-.106),m,.005,'#804449');seg(m,fp(.025,-.085,-.106),.005,'#804449');}
   dot(fp(0,-.033,-.132),.013,'#efaf84',.72);
  }else if(front){
   for(let sign of [-1,1]){
    dot(face(sign*.043,.005),.017,'white',.55);dot(face(sign*.043,.001),.006,ink,1.14);dot(face(sign*.042,.006),.0025,'white');
    seg(face(sign*.027,.021),face(sign*.064,.034),.007,ink);dot(face(sign*.109,-.014,-.01),.018,skin,1.5)
   }
   seg(face(-.025,-.07),face(.025,-.069),.010,'#804449');
   dot(face(0,-.032),.019,'#efaf84',.75);
   for(let k of [-1,1])dot(face(k*.095,-.032),.015,'#d88c73',.72);

  }
  const d=front?-.11:.111;
  seg(face(-.110,.055,d),face(.110,.055,d),.022,'white');
  if(front&&!away)seg(face(-.121,.045,-.14),face(.121,.045,-.14),.026,sleeve);
  const model=root.getObjectByName('racket');
  if(model&&model.visible)paintRacket(model,seg,unit);
  for(const name of ['left-hand','left-released-palm','right-hand','released-palm'])drawHand(name,root.getObjectByName(name));
 }
 function drawChampionInlays(model,at,paint,unit,accent){
  const root=model?.getObjectByName?.('championship-inlays');
  if(!root?.visible)return;
  const pattern=root.children.find(obj=>obj.visible);
  for(const [j,mesh] of (pattern?.children??[]).entries()){
   if(!j&&unit<55)continue;
   const coords=mesh.geometry.attributes.position.array;
   for(let i=0;i<coords.length;i+=6)
    paint(at(coords[i],coords[i+1],coords[i+2]),at(coords[i+3],coords[i+4],coords[i+5]),.006,accent);
  }
 }
 function paintRacket(model,seg,unit){
  const [rc,ac,hc]=(model.userData.finish||[0xf0ff86,0xffffff,0x27304b]).map(v=>'#'+v.toString(16).padStart(6,'0'));
  const racket=(x,y,z=0)=>{const q=model.localToWorld(new view.T.Vector3(x,y,z));return P(q.x,q.y,q.z)};
  seg(racket(0,-.24),racket(0,.17),.044,hc);
  for(let j=0;j<5;j++)seg(racket(-.02,-.225+j*.033),racket(.02,-.218+j*.033),.003,ac);
  seg(racket(0,.015),racket(.093,.198),.023,rc);
  seg(racket(0,.015),racket(-.093,.198),.023,rc);
  let last=racket(.175,.39);
  for(let j=1;j<=32;j++){
   const t=2*Math.PI*j/32,next=racket(.175*Math.cos(t),.39+.223*Math.sin(t));
   seg(last,next,.031,rc);
   if(unit>46&&j%4<3)line(last,next,Math.max(.45,unit*.0047),ac+'91');last=next
  }
  drawChampionInlays(model,racket,seg,unit,ac);
  if(model.userData.frays){
   for(const [x,y,z,x2,y2,z2] of model.userData.frays)
    seg(racket(x,y,z),racket(x2,y2,z2),.006,'#fff2dbdf');
  }else{
   for(let j=-4;j<=4;j++){const d=j*.034,s=Math.sqrt(.175**2-d*d);seg(racket(d,.39-s*1.29),racket(d,.39+s*1.29),.003,ac+'95');seg(racket(-s,.39+d*1.29),racket(s,.39+d*1.29),.003,ac+'95')}
  }
 }
 function guideRing(m,color,stroke){
  c.beginPath();
  for(let i=0;i<=56;i++){
   const t=i*Math.PI/28,p=P(m.x+m.r*Math.cos(t),.025,m.z+m.r*Math.sin(t));
   if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y)
  }
  c.closePath();c.strokeStyle=color;c.lineWidth=stroke;c.stroke()
 }
 function aimArena(){
  const cam=view.camera,edge=Math.min(cam.position.z-.52,19.9),horizon=P(0,0,-90).y;
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,venue?.sky||'#080b23');sky.addColorStop(.48,venue?.stands||'#24264a');sky.addColorStop(.63,colors[0]);sky.addColorStop(1,'#171633');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const fixedEnd=-18.6, worldAt=(x,y)=>P(x,y,fixedEnd), bound=Math.max(1,P(0,0,edge).y);
  const floor=c.createLinearGradient(0,Math.min(horizon,bound-1),0,Math.min(bound,h*1.4));
  floor.addColorStop(0,colors[3]);floor.addColorStop(.44,colors[2]);floor.addColorStop(1,colors[1]);
  c.fillStyle=colors[0];c.fillRect(0,worldAt(0,0).y,w,h);
  const nearZ=Math.min(edge,11.885);
  ground(-5.485,-11.885,5.485,nearZ,floor);textureCourt(nearZ);
  if(courtSurface().surface==='grass'){
   const stripe=23.77/16;
   for(let z=-11.885;z<nearZ;z+=stripe*2)ground(-5.485,z,5.485,Math.min(z+stripe,nearZ),'#0a281d22');
  }
  markings(nearZ);
  canvasBowl({c,P,w,h,line,tri,oval,fanSprite,venue:courtSurface()},true);
 }
 function aimTarget(){
  const t=view.aiming;
  guideRing({...t,r:.69},'#ffa8427c',2.0);
  guideRing({...t,r:.46},'#ffcc88',2);
  const gnd=P(t.x,.04,t.z),pin=P(t.x,1.17,t.z);
  line(gnd,pin,1.5,'#ffba78bb');
  oval(gnd,3,1.6,'#fff4cc');
  tri([{x:pin.x,y:pin.y-6},{x:pin.x+5,y:pin.y},{x:pin.x,y:pin.y+6},{x:pin.x-5,y:pin.y}],'#fff4cc');
 }
 function aimGrip(){
  const grip=view.aiming.racket,[rc,ac,hc]=grip.userData.finish.map(v=>'#'+v.toString(16).padStart(6,'0'));
  const Q=(x,y,z=0)=>{const q=grip.localToWorld(new view.T.Vector3(x,y,z));return P(q.x,q.y,q.z)};
  const a=Q(0,0),e=Q(0,-.30,.075),u=Math.hypot(a.x-e.x,a.y-e.y)/.30;
  const limb=(a,b,r,color)=>line(a,b,Math.max(1,u*r),color);
  limb(Q(0,-.44,.191),Q(0,-.28,.146),.155,'#076174');
  limb(Q(0,-.28,.146),Q(0,-.025,.064),.100,'#dea17d');
  limb(Q(0,-.097,.088),Q(0,-.032,.068),.106,'#effcff');
  limb(Q(0,-.092),Q(0,.25),.046,hc);limb(Q(0,.20),Q(.095,.363),.027,rc);limb(Q(0,.20),Q(-.095,.363),.027,rc);
  const mark=handLandmarks(1,true),handQ=([x,y,z])=>Q(x*.809+z*.588,y,z*.809-x*.588);oval(handQ(mark.palm),u*.041,u*.060,'#e6ab83');
  for(const coords of [...mark.digits,mark.thumb])for(let j=1;j<coords.length;j++)limb(handQ(coords[j-1]),handQ(coords[j]),.025,'#f2b391');
  let prev=Q(.175,.55);
  for(let i=1;i<=36;i++){
   const t=i*Math.PI/18,n=Q(.175*Math.cos(t),.55+.225*Math.sin(t));
   limb(prev,n,.031,rc);prev=n
  }
  drawChampionInlays(grip.getObjectByName('racket'),(x,y,z)=>Q(x,y+.16,z),limb,u,ac);
  for(let i=-5;i<=5;i++){
   const d=i*.027,s=Math.sqrt(.175**2-d*d);
   limb(Q(d,.55-1.286*s),Q(d,.55+1.286*s),.004,ac+'b2');
   limb(Q(-s,.55+1.286*d),Q(s,.55+1.286*d),.004,ac+'b2')
  }
 }
 const taiShapes=yinYangGeometry();
 function drawTaiChi(field){
  if(!field)return;
  c.save();c.globalAlpha=.91;
  for(const {points,color} of taiShapes){
   c.beginPath();points.forEach(([x,z],i)=>{const p=P(field.x+x*field.r,.04,field.z+z*field.r);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y)});c.closePath();c.fillStyle=color;c.fill();
  }
  c.restore();guideRing({...field,r:field.r*1.04},'#ffd77d',2);
 }
 function paint(v,guides,quality){
  tier=quality;
  view=v;c.setTransform(r,0,0,r,0,0);c.lineCap='round';
  const b=v.ball.position;
  if(v.aiming){
   const cam=v.camera,cacheKey=[cam.position.x,cam.position.z,cam.fov,w,h,colors[0]].join('|');
   if(typeof document!=='undefined'&&c.drawImage){
    if(!aimCache||cacheKey!==aimCameraKey){
     aimCache=aimCache||document.createElement('canvas');aimCameraKey=cacheKey;
     aimCache.width=canvas.width;aimCache.height=canvas.height;
     const dest=c;c=aimCache.getContext('2d');c.setTransform(r,0,0,r,0,0);c.lineCap='round';aimArena();c=dest;
    }
    c.drawImage(aimCache,0,0,w,h);
   }else aimArena();
   actor(v.opponentRig,true);net();aimTarget();
  }else if(v.camera.position.z<22){
   pressBox({c,w,h,line,tri,oval,fanSprite,venue:courtSurface(),colors},v.camera.position.x);
  }else{
   if(typeof document!=='undefined' && c.drawImage){
    const cam=v.camera,lens=v.liveFraming;
    const key=[w,h,cam.position.y,cam.position.z,cam.fov,colors[0],!!lens].join('|');
    if(!cached||courtCameraKey!==key){
     courtCameraKey=key;cached=cached||document.createElement('canvas');cached.width=canvas.width;cached.height=canvas.height;
     const dest=c;c=cached.getContext('2d');c.setTransform(r,0,0,r,0,0);c.lineCap='round';
     // Render the stadium once in its base lens, then use the exact affine
     // projection transform for the moving lens; no per-frame crowd rebuild.
     const projection=lens?v.camera.projectionMatrix.clone():null;
     if(lens)v.camera.projectionMatrix.copy(lens.base);
     try{drawCourt()}finally{if(projection)v.camera.projectionMatrix.copy(projection);c=dest}
    }
    if(lens){const dst=canvasFraming(lens,w,h);c.drawImage(cached,dst.x,dst.y,dst.w,dst.h)}
    else c.drawImage(cached,0,0,w,h)
   }else drawCourt();
   if(guides){
    guideRing(guides.range,'#8aeee98c',1);
    if(guides.volleyLanding)guideRing(guides.volleyLanding,guides.volleyLanding.bounced?'#fff8e7f5':'#fff8e77f',1.5);
    if(guides.target){
     const t=guides.target;guideRing({...t,r:t.r*1.22},'#ffdc7554',3);
     guideRing(t,'#ffdc75f5',1.8);oval(P(t.x,.034,t.z),1.8,1.8,'#fff2c8')
    }
    if(guides.skillTarget){
     const t=guides.skillTarget;
     guideRing({...t,r:t.r*1.23},'#59fff073',2);
     guideRing(t,'#7affec',1.9);
     const j=.09;tri([P(t.x-j,.046,t.z),P(t.x,.046,t.z-j),P(t.x+j,.046,t.z),P(t.x,.046,t.z+j)],'#e3fffd');
    }
   }
   actor(v.opponentRig,true);net()
  }
  if(!v.aiming){
   drawTaiChi(v.taiField);
   if(v.windClones){
    c.save();
    c.globalAlpha=1;
    for(const {rig,side} of v.windClones.rigs)actor(rig,side===1);
    for(const puff of v.windClones.puffs){
     const q=P(puff.x,puff.y,puff.z),edge=P(puff.x,puff.y+puff.size,puff.z);
     const size=Math.max(1,Math.hypot(edge.x-q.x,edge.y-q.y));if(!Number.isFinite(size))continue;
     const g=c.createRadialGradient(q.x,q.y,0,q.x,q.y,size);
     g.addColorStop(0,'rgba(216,253,241,'+puff.alpha+')');g.addColorStop(.55,'rgba(181,243,230,'+puff.alpha*.48+')');g.addColorStop(1,'rgba(170,232,224,0)');
     oval(q,size,size*.85,g);
    }
    c.restore();
   }
   if((v.damage?.side===1||v.counter?.side===1||v.cinematicSide===1)&&v.camera.position.z<22)actor(v.opponentRig,true);
   actor(v.playerRig,false);
  }
  const drop=v.damage?.racket;
  if(drop?.parent?.name==='detached-racket-carrier'){
   const world=drop.getWorldPosition(new view.T.Vector3());
   const d=view.camera.position.distanceTo(world),k=h/2/Math.tan(view.camera.fov*Math.PI/360)/Math.max(.2,d);
   const q=P(world.x,0,world.z);
   oval(q,k*.20,k*.08,'#11082468');
   paintRacket(drop,(a,b,r,col)=>line(a,b,Math.max(.77,r*k),col),k);
  }
  if(v.ball.visible){
   const pos=P(b.x,b.y,b.z),actual=BALL_RADIUS*h/2/v.camera.position.distanceTo(b)/Math.tan(v.camera.fov*Math.PI/360),size=Math.max(2.25,actual);
   if(!v.aiming||pos.visible){
    oval(P(b.x,0,b.z),size*1.45,size*.65,'#0a083266');
    const felt=c.createRadialGradient(pos.x-size*.31,pos.y-size*.39,0,pos.x,pos.y,size*1.13);
    const heat=v.ball.userData.heat;
    if(heat?.intensity>0){felt.addColorStop(0,heat.core);felt.addColorStop(.48,heat.inner);felt.addColorStop(1,heat.outer)}
    else{felt.addColorStop(0,'#fcffb6');felt.addColorStop(.48,'#eaff45');felt.addColorStop(1,'#91aa12')}
    if(size<5)oval(pos,size+.8,size+.8,'#15253690');
    oval(pos,size,size,felt);
    if(size>2.8)for(const edge of [-1,1]){
     let last=null;
     for(let i=0;i<=12;i++){
      const y=(i/6-1)*.88,x=edge*(.24+.35*(1-y*y))*Math.sqrt(1-y*y)+.12*y*Math.cos(v.ball.rotation.x);
      const q={x:pos.x+x*size,y:pos.y+y*size};if(last)line(last,q,Math.max(.5,size*.06),'#ffffdfba');last=q;
     }
    }
   }
  }
  if(v.aiming)aimGrip();
 }
 return {domElement:canvas,setPixelRatio(x){r=x},setSize(x,y){cached=null;aimCache=null;w=x;h=y;canvas.width=Math.round(x*r);canvas.height=Math.round(y*r)},setCourt(s,im,v=null){cached=null;aimCache=null;colors=s;tile=im||null;venue=v},setAudience(im,atlas,frame){audience={im,atlas,frame};cached=null;aimCache=null},
 updateCrowd(t,b){
  fanTime=t;fanBoost=b;
  const slot=Math.floor(t*3.25);
  if(audience&&slot!==fanSlot){fanSlot=slot;cached=null;aimCache=null}
 },paint,dispose(){}}
}
