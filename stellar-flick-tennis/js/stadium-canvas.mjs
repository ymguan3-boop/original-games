const ink='#101d31',silver='#becdd3',white='#ebf2ee';
function signs(c,v,width,point,pixels){
 if(width<36)return;
 const slots=width>192?3:1;
 c.textAlign='center';c.textBaseline='middle';
 for(let i=0;i<slots;i++){
  const middle=i===(slots-1)/2;
  c.font=(middle?'800 ':'600 ')+Math.max(7,Math.min(pixels,width/(slots*8)))+'px sans-serif';
  c.fillStyle=middle?white:v.trim;
  c.fillText(middle?v.short:v.banner,point.x+width*((i+.5)/slots-.5),point.y,width/slots*.89);
 }
 c.textBaseline='alphabetic';
}

// Projection for devices without WebGL. Draw into the camera-dependent court cache.
export function canvasBowl({c,P,w,h,line,tri,oval,fanSprite,venue:v},aim=false){
 const night=v.short==='NEW YORK'||v.style==='neon',london=v.short==='LONDON',paris=v.short==='PARIS',aus=v.short==='MELBOURNE';
 const sky=c.createLinearGradient(0,0,0,Math.max(2,h*.4));
 sky.addColorStop(0,night?'#0e1735':v.sky);sky.addColorStop(1,v.fog);
 const top=P(0,0,-18.6).y;
 if(top>0){c.fillStyle=sky;c.fillRect(0,0,w,top)}
 let seed=101;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 const rows=v.style?(v.style==='garden'?5:7):10;
 function rear(){
  const height=1.2+rows*.55,back=-19.4-rows*.89;
  if(P(0,height-1,back).y<-90)return;
  if(night){
   for(let i=-8;i<=8;i++){
    const x=i*4.2,z=-35-4*rnd(),H=10+12*rnd();
    tri([P(x-2,0,z),P(x+2,0,z),P(x+2,H,z),P(x-2,H,z)],i%2?'#1b2544':'#2b3863');
    for(let k=6;k<H;k+=1.3)if(rnd()>.23)line(P(x-1.55,k,z),P(x+.91,k,z),.9,k%2>1?'#e4bc68':'#719fca');
   }
  }else if(!aus){
   for(let i=-8;i<=8;i++){
    const x=i*3.84,R=Math.abs(P(2,7,-34).x-P(0,7,-34).x);
    const y=8+rnd()*4.7;
    line(P(x,1,-34),P(x,y,-34),Math.max(1,R*.31),'#765742');
    for(let j=0;j<4;j++)oval(P(x+(rnd()-.5)*3,y-rnd()*2,-34),R*(.91+.4*rnd()),R*1.48,[paris?'#6b743f':'#4c795c','#375f51','#6c9155','#537d49'][j]);
   }
  }
  for(let i=-5;i<=5;i++){
   const x=i*4,A=P(x,height+.4,back),B=P(x+4,height+.4,back),C=P(x,height+2.0,back),D=P(x+4,height+2.0,back);
   tri([A,B,D,C],v.stands);line(A,C,1.8,silver);line(C,D,1.6,white);
   if(aus){
    const q=P(x+2,height+3.7,back+1.4);
    tri([C,q,D],i%2?'#acd7e6':'#ecf2eb');line(C,q,1.8,white);
   }else if(paris||v.style==='terrace'){
    line(C,D,4.3,i%2?'#d79d76':'#e7c9a6');line(A,C,3,'#dbbb9b')
   }else if(london||v.style==='garden'){
    const p=P(x+2,height+2.7,back);tri([C,D,p],'#204737');line(C,p,2,white);line(p,D,2,white);
    for(let j=0;j<4;j++)oval(P(x+j,height+1.8,back),3,5,j%2?'#4b7746':'#739149');
   }
   if(i%2===0&&v.style!=='garden'){
    const z=back+.19;
    line(P(x+.42,height+1.0,z),P(x+3.58,height+1,z),5.4,ink);
    for(let j=-3;j<=3;j++){const p=P(x+2+.449*j,height+1,z);oval(p,1.73,1.6,night?'#fffadc':white)}
   }
  }
 }
 rear();
 for(const side of aim?[0]:[0,-1,1]){
  const at=(u,y,d)=>side?P(side*d,y,u):P(u,y,-d),base=side?10.6:18.6,span=side?18.6:12;
  if(side&&Math.abs(at(-18.6,0,10.6).x-w*.5)>w*.54)continue;
  for(let row=rows-1;row>=0;row--){
   const d=base+.70+row*.91,y=1.2+row*.54;
   const a=at(-span,y,d);
   if(!side&&a.y< -40)continue;
   const extent=side?span:span+row*1.2;
   tri([at(-extent,y-.81,d),at(extent,y-.81,d),at(extent,y+.91,d),at(-extent,y+.91,d)],v.stands);
   tri([at(-extent,y-.5,d),at(extent,y-.5,d),at(extent,y+.05,d),at(-extent,y+.05,d)],v.wall);
   line(at(-extent,y,d),at(extent,y,d),row===4?1.8:.8,row===4?v.trim:'#ffffff56');
   for(let i=-Math.floor(extent/.71);i<extent/.71;i++){
    const u=i*.71,q=at(u,y+.01,d),head=at(u,y+.95,d);
    if(q.x< -28||q.x>w+28||q.y< -8||q.y>h+40)continue;
    const size=Math.hypot(q.x-head.x,q.y-head.y);
    const width=side?size*.69:Math.abs(at(u+.69,y,d).x-q.x);
    if(width<.8||size<.8)continue;
    if(i%11===0){
     line(at(u-.48,y+.16,d),at(u+.48,y+.16,d),Math.max(.9,width*.09),silver);continue;
    }
    oval(q,width*.50,size*.22,ink);oval(at(u,y+.12,d),width*.4,size*.16,v.screen);
    if(rnd()<(v.style?.25:.08))continue;
    if(fanSprite(q,width*1.19,size*1.15,Math.round(u*13)+row*41+side*19))continue;
    const pt=at(u,y+.434,d);
    oval(pt,width*.38,size*.33,[silver,'#8e7d9c','#98695d','#7190b4'][Math.floor(rnd()*4)]);
    oval(head,width*.21,size*.18,'#d19771');
    oval({...head,y:head.y-size*.083},width*.217,size*.103,ink);
   }
  }
  for(let u=-15.62;u<span;u+=7.81){
   const x=u+.39;
   line(at(x,1.99,base+.6),at(x,1.99+(rows-1)*.54,base+.6+(rows-1)*.91),.82,'#b4cad6');
  }
  const panel=(y,a,col)=>tri([at(-span,y,base),at(span,y,base),at(span,a,base),at(-span,a,base)],col);
  panel(0,9.35,night?'#05112664':'#0b14243f');
  panel(0,1.47,v.wall);panel(.17,1.29,v.screen);
  line(at(-span,1.47,base),at(span,1.47,base),1.25,v.trim);
  line(at(-span,.15,base),at(span,.15,base),.8,ink);
  if(!side){
   const width=Math.abs(at(9.65,0,base).x-at(-9.65,0,base).x);
   signs(c,v,width,at(0,.73,base),Math.abs(at(0,1.32,base).y-at(0,0,base).y)*.465);
  }
 }
 if(aim)return;
 const cube=(x,y,z,width,height,depth,col,upper=white)=>{
  const x0=x-width/2,x1=x+width/2,y0=y-height/2,y1=y+height/2,z0=z-depth/2,z1=z+depth/2;
  const q=x>0?x0:x1;
  tri([P(q,y0,z0),P(q,y1,z0),P(q,y1,z1),P(q,y0,z1)],col);
  tri([P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)],col);
  tri([P(q,y0,z0),P(q,y1,z0),P(q,y1,z1),P(q,y0,z1)],'#0c172654');
  tri([P(x0,y1,z0),P(x1,y1,z0),P(x1,y1,z1),P(x0,y1,z1)],upper);
 };
 const beam=(a,b,rad,col)=>line(P(...a),P(...b),Math.max(.8,Math.abs(P(a[0]+rad,a[1],a[2]).x-P(...a).x)),col);
 for(const s of [-1,1])for(const e of [-1,1]){
  const x=8.44*s,z=4.17*e,b=z+2.36*e;
  if((Math.abs(P(x,0,z).x-w/2))>w*.61)continue;
  cube(x,.009,z,1.16,.01,3.52,ink,'#07132444');
  for(const k of [-1,1])beam([x-.29*s,0,z+1.29*k],[x-.29*s,.53,z+1.29*k],.075,silver);
  cube(x+s*.42,.82,z,.19,.77,3.19,v.stands,v.trim);cube(x,.49,z,.91,.16,3.19,v.wall,silver);
  for(let i=-1;i<=1;i++)cube(x-s*.07,.58,z+i,.78,.095,.92,v.stands,i===0?white:v.screen);
  cube(x,.33,b,.77,.65,.78,v.screen);cube(x,.70,b,.82,.07,.84,silver);
  for(let i=-1;i<=1;i++)beam([x+.173*i,.74,b],[x+.173*i,1,b],.11,i===0?white:'#83bedc');
 }
 const x=-7.52;
 for(const dz of [-1,1])for(const dx of [-1,1])beam([x+.51*dx,0,dz*.62],[x+.38*dx,2.19,dz*.37],.068,silver);
 for(let i=1;i<8;i++)beam([x-.45,.267*i,.62-.031*i],[x+.45,.267*i,.62-.031*i],.055,white);
 cube(x,2.18,0,1.06,.16,1.05,v.screen,silver);
 cube(x-.15,2.31,0,.67,.15,.78,v.wall,v.stands);cube(x-.45,2.64,0,.155,.83,.781,v.screen,v.trim);
 cube(x+.37,2.61,0,.33,.082,.87,v.stands,white);
 for(const z of [-.40,.4])beam([x-.37,2.66,z],[x+.39,2.66,z],.05,white);
 for(const dz of [-.55,.55])beam([7.55,0,dz],[7.93,1.34,0],.063,silver);
 beam([8.49,0,0],[7.93,1.34,0],.064,silver);
 cube(7.97,1.52,0,.65,.45,.47,ink,v.stands);beam([7.64,1.54,0],[7.31,1.54,0],.254,ink);
 beam([7.38,1.54,0],[7.30,1.54,0],.28,silver);
}

// Close shots use a far-field silhouette, panning with the live camera.
export function pressBox({c,w,h,venue:v,colors,fanSprite,oval,line,tri},cameraX){
 const sky=c.createLinearGradient(0,0,0,h),night=v.short==='NEW YORK'||v.style==='neon';
 sky.addColorStop(0,v.sky);sky.addColorStop(.41,v.fog);sky.addColorStop(.42,v.stands);sky.addColorStop(.55,v.wall);sky.addColorStop(.56,colors[0]);sky.addColorStop(1,colors[2]);c.fillStyle=sky;c.fillRect(0,0,w,h);
 const sx=(u,shift=1)=>w*((((u-cameraX*.033*shift+2)%1)+1)%1);
 for(let i=0;i<16;i++){
  const x=sx(i/16,.43),H=h*(.086+.114*(1+Math.sin(i*717.41))*.5);
  if(night){
   c.fillStyle=i%2?'#142443':'#233157';c.fillRect(x-w*.033,h*.38-H,w*.068,H);
   for(let j=0;j<7;j++)if((i+j)%3!==0){c.fillStyle=j%2?'#facd928c':'#93e2ff89';c.fillRect(x-w*.018,h*.38-H+.011*h+j*.009*h,w*.031,1.1)}
  }else{
   const top=h*.36-H*.61;
   if(v.short==='MELBOURNE'){
    const a={x:x-w*.034,y:h*.34},b={x:x+w*.034,y:h*.34},mid={x,y:h*.244};
    tri([a,mid,b],i%2?'#b4cbdc':'#d7e9eb');line(a,mid,2,white);
   }else{
    oval({x,y:top},w*.062,H*.42,i%2?'#4e745b':'#68815a');
    c.fillStyle=v.short==='PARIS'||v.style==='terrace'?'#d6b799':white;
    c.fillRect(x,h*.28,3,h*.06);c.fillRect(x-w*.034,h*.28,w*.069,4)
   }
  }
 }
 c.fillStyle=v.stands;c.fillRect(0,h*.336,w,h*.2);
 c.fillStyle=v.wall;c.fillRect(0,h*.49,w,h*.07);
 const n=Math.max(19,Math.min(43,Math.round(w/25)));
 for(let i=0;i<6;i++){
  const y=h*(.362+.024*i);
  c.fillStyle='#0a163539';c.fillRect(0,y,w,h*.011);
  for(let j=0;j<n;j++){
   if(j%11===0)continue;
   const x=sx((j+i*.36)/n);
   if(fanSprite({x,y},w/n*1.21,h*.032,j*9+i*47))continue;
   oval({x,y},w/n*.42,h*.014,i%2?'#bf9d79':'#7e94bc')
  }
 }
 c.fillStyle='#0a132d46';c.fillRect(0,h*.336,w,h*.17);
 for(let j=0;j<10;j++){
  const x=sx(j/10);
  line({x:x-w*.041,y:h*.324},{x:x+w*.041,y:h*.324},h*.026,ink);
  for(let i=-2;i<=2;i++)oval({x:x+i*w*.016,y:h*.324},w*.0052,h*.0078,night?'#fffbe0':silver)
 }
 c.fillStyle=v.trim;c.fillRect(0,h*.503,w,1.5);c.fillRect(0,h*.554,w,1.2);
 signs(c,v,w*.89,{x:w*.5,y:h*.528},h*.03);
}
