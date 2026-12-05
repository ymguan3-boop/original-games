import { loadStagePanorama } from './stage-art.js';
import {PROP_CELL,PROP_FOOT,PROP_LAYOUTS,propPhase,propAtlasCell,selectPropAtlas,publishPropEvidence} from './scenery-sprites.js';
// Same combat simulation and controls, using Canvas 2D when WebGL is unavailable.
import * as THREE from 'three';
import { EnemyManager, BARRIER_Z, ENEMY_VISUAL_SCALE } from './enemies.js';
import { LightPool } from './scene.js';
import { STAGE_SCENERY } from './stage-scenery.js';
import { getEnemyElement, ELEMENTS } from './elements.js';
import { isBossType } from './stage-one.js';
import {
  MONSTER_CELL, MONSTER_FOOT, WAVE_WIDTH, WAVE_HEIGHT, WAVE_FOOT,
  selectMonsterStage, monsterAtlasImage, monsterSpriteCell, enemySpriteDrawable,
  loadWaveForActiveUse, waveAtlasImage, waveSpriteCell, publishMonsterSpriteEvidence,
} from './monster-sprites.js';

const { clamp, lerp } = THREE.MathUtils;
const PALETTE = ['#795036','#1b313e','#472b30','#446071','#333b69','#422c4e'];
const AVATARS = {'valley-goblin-feral': 'valley-goblin-feral', 'goblin-brute-feral': 'goblin-brute-feral', 'frost-goblin-feral': 'frost-goblin-feral', 'goblin-mage-feral': 'goblin-mage-feral', 'storm-robot-feral': 'storm-robot-feral', 'goblin-king-feral': 'goblin-king-feral', 'eclipse-doll-feral': 'eclipse-doll-feral', 'frost-wolf-feral': 'frost-wolf-feral', 'frost-archer-feral': 'frost-archer-feral', 'frost-golem-feral': 'frost-golem-feral', 'stage4-boss-feral': 'stage4-boss-feral', 'stage5-boss-feral': 'stage5-boss-feral', 'stage6-boss-feral': 'stage6-boss-feral', 'boss': 'goblin-king-feral', 'boss_frost': 'stage4-boss-feral', 'boss_storm': 'stage5-boss-feral', 'boss_eclipse': 'stage6-boss-feral'};
function loadImage(file) {
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL(file, import.meta.url).href;
  return image;
}
const usable = image => image?.complete && image.naturalWidth > 0;

export function enemySpriteSize(enemy,width,depth) {
  const baseSize=clamp(width*.115,31,84);
  return baseSize*(.62+depth*.58)*((isBossType(enemy.type)?1.68:1)*enemy.T.scale+.25)*ENEMY_VISUAL_SCALE;
}

class LiteParticles {
  items = [];
  emit({pos,vel,color,size=.1,life=.45}={}) {
    if (!pos || this.items.length >= 220) return;
    const fill = color?.isColor ? '#' + color.getHexString() : '#ffe4af';
    this.items.push({x:pos.x,y:pos.y,z:pos.z,
      vx:vel?.x??0,vy:vel?.y??.7,vz:vel?.z??0,fill,size,
      remain:Math.min(life,1.05)});
  }
  burst(pos,n,opts={}) {
    for(let i=0;i<Math.min(n,10);i++){
      const a=Math.random()*Math.PI*2,s=(opts.speed??1)*(.15+Math.random()*.52);
      this.emit({...opts,pos,vel:{x:Math.cos(a)*s,z:Math.sin(a)*s,y:(opts.up??1.2)*Math.random()}});
    }
  }
  update(dt) {
    this.items=this.items.filter(p=>{
      p.remain-=dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      p.vy-=dt*.7;
      return p.remain>0;
    });
  }
  clear() { this.items.length=0; }
}

export class LiteWorld {
  constructor(container, previous = null) {
    this.lite=true;
    this.container=container;
    this.canvas=document.createElement('canvas');
    this.canvas.setAttribute('aria-label','手勢魔塔輕量戰鬥畫面');
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    if (!this.ctx) throw new Error('Canvas 2D unavailable');
    this.renderer={domElement:this.canvas,initTexture(){}};
    container.replaceChildren(this.canvas);
    this.scene=previous?.scene??new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(60,1,.1,200);
    this.camera.position.set(0,3.4,6.5);
    this.camera.lookAt(0,.6,-6);
    this.camera.updateMatrixWorld();
    this.aim=previous?.aim?.clone()??new THREE.Vector3(0,0,-8);
    this.reticle={visible:true,color:'#9ce6e8',radius:2,power:0};
    this.particles=new LiteParticles();
    this.lights=previous?.lights??new LightPool(this.scene,3);
    this.enemies=previous?.enemies??new EnemyManager(this.scene,this.particles);
    this.enemies.particles=this.particles;
    for (const enemy of this.enemies.list) enemy.particles=this.particles;
    this.art=new Map();
    this.backdrops=new Map();
    this.stage=1;
    this.quality='low';
    this.shake=0;
    this.flash=0;
    this.setStage(previous?.stage??1);
    this.resize();
    window.addEventListener('resize',()=>this.resize());
  }
  resize() {
    this.w=this.container.clientWidth||innerWidth;
    this.h=this.container.clientHeight||innerHeight;
    const scale=Math.min(globalThis.devicePixelRatio||1,1.5);
    this.canvas.width=Math.max(1,Math.round(this.w*scale));
    this.canvas.height=Math.max(1,Math.round(this.h*scale));
    this.canvas.style.width='100%';this.canvas.style.height='100%';
    this.ctx.setTransform(scale,0,0,scale,0,0);
    this.camera.aspect=this.w/this.h;
    this.camera.updateProjectionMatrix();
    this.buildSceneryProjection();
  }
  setStage(id) {
    if(!STAGE_SCENERY[id-1])return;
    this.stage=id;
    if(this.w&&this.h)this.buildSceneryProjection();
    this.sceneProps=selectPropAtlas(id);
    this.sceneryRetry=performance.now()+8000;
    void selectMonsterStage(id);
    void this.prepareStageBackground(id);
  }
  async prepareStageBackground(id) {
    const image=await loadStagePanorama(id);
    if(image)this.backdrops.set(id,image);
    return !!image;
  }
  prepareStageFrame() {
    this.update(0,0,0);
    return !!this.backdrops.get(this.stage) && !!this.sceneProps?.ready;
  }
  setQuality() { this.quality='low'; }
  setReticle(radius,color,power=0) { Object.assign(this.reticle,{radius,color,power}); }
  aimAt(p,k=.35) { if(p)this.aim.lerp(p,k); }
  addShake(v) { this.shake=Math.min(1,this.shake+v); }
  barrierHit() { this.flash=1; }
  projection(p) {
    const depth=clamp((p.z+18)/(BARRIER_Z+18),0,1.12);
    const stretch=.58+.38*depth;
    return {x:this.w*.5+p.x*this.w*stretch/17,
      y:this.h*(.32+.44*depth)-(p.y||0)*Math.min(this.w,this.h)*(.051+.055*depth),depth};
  }
  toScreen(p) {
    const s=this.projection(p),r=this.canvas.getBoundingClientRect();
    return {x:s.x+r.left,y:s.y+r.top,visible:true};
  }
  mouseToGround(sx,sy) {
    const depth=clamp((sy-.32)/.44,0,.955);
    return new THREE.Vector3(clamp((sx-.5)*17/(.58+.38*depth),-9,9),0,lerp(-18,BARRIER_Z,depth));
  }
  handToGround(sx,far,cx=.5) {
    return new THREE.Vector3(lerp(-8,8,clamp((sx-cx)*2.6+.5,0,1)),0,lerp(-.5,-17,clamp(far,0,1)));
  }
  screenToWorld(sx,sy,dist=2.2) {
    const p=this.mouseToGround(sx,sy);
    return p.setY(.8+dist*.3);
  }
  portrait(enemy) {
    const id=AVATARS[enemy.type]??AVATARS[enemy.modelType];
    if(!id)return null;
    if(!this.art.has(id))this.art.set(id,loadImage('../art/lite/'+id+'.webp'));
    return this.art.get(id);
  }
  drawEnemy(e) {
    const ctx=this.ctx,p=this.projection(e.pos),size=enemySpriteSize(e,this.w,p.depth);
    const color=ELEMENTS[getEnemyElement(e.type)]?.color??'#f0db99';
    const y=p.y-((e.body.position.y||0)+Math.min(1,e.lift||0))*size*.34;
    ctx.fillStyle='#091418bf';
    ctx.beginPath();ctx.ellipse(p.x,p.y+1,size*.40,size*.12,0,0,Math.PI*2);ctx.fill();
    const atlas=monsterAtlasImage(this.stage);
    const tile=atlas&&monsterSpriteCell(this.stage,e.type,e.spritePose);
    let painted=false;
    if(tile){
      const w=size*1.76;
      try {
        ctx.drawImage(atlas,tile.x,tile.y,tile.w,tile.h,p.x-w*.5,y-w*MONSTER_FOOT/MONSTER_CELL,w,w);
        painted=true;
      } catch { /* live game keeps older portrait/shape if the image becomes unavailable */ }
    }
    const img=painted?null:this.portrait(e);
    if(usable(img)){
      const factor=Math.min(size*1.42/img.naturalWidth,size*1.62/img.naturalHeight);
      const w=img.naturalWidth*factor,h=img.naturalHeight*factor;
      ctx.drawImage(img,p.x-w*.5,y-h,w,h);
    }else if(!painted){
      ctx.save();ctx.translate(p.x,y);ctx.scale(size,size);
      ctx.fillStyle='#193238';ctx.strokeStyle=color;ctx.lineWidth=.05;
      const wolf=e.modelType==='wolf';
      ctx.beginPath();
      ctx.moveTo(-.43,-.18);ctx.lineTo(-.48,-.65);ctx.lineTo(-.55,wolf?-1.32:-1.08);
      ctx.lineTo(-.16,-1.10);ctx.lineTo(.16,-1.10);ctx.lineTo(.55,wolf?-1.32:-1.08);
      ctx.lineTo(.48,-.65);ctx.lineTo(.43,-.18);ctx.lineTo(.20,-.03);ctx.lineTo(-.20,-.03);
      ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle=color;
      ctx.fillRect(-.27,-.78,.14,.075);ctx.fillRect(.13,-.78,.14,.075);
      ctx.restore();
    }
    const hpWidth=Math.max(22,size*.98),by=y-size*1.73;
    ctx.fillStyle='#081b22';ctx.fillRect(p.x-hpWidth*.5,by,hpWidth,4);
    ctx.fillStyle=e.frozen>0?'#a6e8ff':color;
    ctx.fillRect(p.x-hpWidth*.5,by,hpWidth*clamp(e.hp/e.maxHp,0,1),4);
    if(e.castWindup!=null||e.cycle?.wind){
      ctx.strokeStyle='#ffe4a5';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,by-10,6,0,Math.PI*2);ctx.stroke();
    }
    return painted;
  }
  buildSceneryProjection() {
    // Same world positions, camera and perspective as the original WebGL scene.
    const {w,h,camera}=this;
    const v=new THREE.Vector3();
    const project=(x,y,z)=>{
      v.set(x,y,z).project(camera);
      return {x:(v.x*.5+.5)*w,y:(.5-v.y*.5)*h};
    };
    this.visibleProps=PROP_LAYOUTS[this.stage-1].flatMap(p=>{
      const mid=project(p.x,p.y,p.z);
      const width=Math.abs(project(p.x+p.size*.5,p.y,p.z).x-project(p.x-p.size*.5,p.y,p.z).x);
      const upper=p.floor?project(p.x,p.y,p.z-p.size*.5).y:project(p.x,p.y+p.size*PROP_FOOT/PROP_CELL,p.z).y;
      const lower=p.floor?project(p.x,p.y,p.z+p.size*.5).y:project(p.x,p.y-p.size*(1-PROP_FOOT/PROP_CELL),p.z).y;
      const height=lower-upper;
      if(!Number.isFinite(width)||height<=0||width<=0||mid.x+width*.5<0||mid.x-width*.5>w||lower<0||upper>h)return [];
      return [{p,x:mid.x,y:upper,width,height}];
    });
  }
  drawSceneProps(seconds) {
    if(!this.sceneProps?.ready && performance.now()>this.sceneryRetry){
      this.sceneProps=selectPropAtlas(this.stage);this.sceneryRetry=performance.now()+8000;
    }
    const img=this.sceneProps?.image;
    const {ctx}=this;
    let count=0,mask=0;
    if(img) for(const {p,x,y,width,height} of this.visibleProps??[]) {
      const phase=propPhase(seconds,p.life), tile=propAtlasCell(p.row,phase);
      ctx.save();
      ctx.translate(x,y);
      if(p.floor)ctx.globalAlpha=.72;
      if(p.mirror)ctx.scale(-1,1);
      ctx.drawImage(img,tile.x,tile.y,tile.w,tile.h,-width*.5,0,width,height);
      ctx.restore();
      count++;mask|=1<<phase;
    }
    publishPropEvidence(this.canvas,this.stage,count,mask);
  }
  update(dt,t,stageSeconds=0) {
    this.enemies.update(dt,t);
    this.particles.update(dt);
    this.flash=Math.max(0,this.flash-dt*2);
    this.shake=Math.max(0,this.shake-dt*2.2);
    const {ctx,w,h}=this;
    const img=this.backdrops.get(this.stage);
    ctx.fillStyle=PALETTE[this.stage-1];ctx.fillRect(0,0,w,h);
    if(usable(img)){
      const factor=Math.max(w/img.naturalWidth,h*.58/img.naturalHeight);
      const dw=img.naturalWidth*factor,dh=img.naturalHeight*factor;
      ctx.drawImage(img,(w-dw)*.5,Math.min(0,(h*.58-dh)*.35),dw,dh);
    }
    const g=ctx.createLinearGradient(0,h*.30,0,h*.74);
    g.addColorStop(0,'#09171900');g.addColorStop(.71,PALETTE[this.stage-1]);g.addColorStop(1,'#081719');
    ctx.fillStyle=g;ctx.fillRect(0,h*.30,w,h*.7);
    this.drawSceneProps(stageSeconds);
    const barrier=this.projection({x:0,y:0,z:BARRIER_Z});
    ctx.strokeStyle=this.flash>0?'#ffae87':'#8ee1d7';
    ctx.lineWidth=this.flash>0?4:2;ctx.globalAlpha=.7;ctx.beginPath();
    ctx.moveTo(w*.08,barrier.y);ctx.lineTo(w*.92,barrier.y);ctx.stroke();ctx.globalAlpha=1;
    if(this.reticle.visible){
      const p=this.projection(this.aim),r=Math.max(9,this.reticle.radius*w*.032);
      ctx.strokeStyle=this.reticle.color;ctx.lineWidth=1.5;ctx.globalAlpha=.8;ctx.beginPath();
      ctx.ellipse(p.x,p.y,r,r*.43,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
    }
    let monsterDraws=0;
    for(const e of this.enemies.list.filter(enemySpriteDrawable).sort((a,b)=>a.pos.z-b.pos.z))if(this.drawEnemy(e))monsterDraws++;
    for(const shot of this.enemies.rangedShots){
      if(!shot.mesh.visible)continue;
      const p=this.projection(shot.mesh.position);
      ctx.fillStyle='#'+shot.color.getHexString();
      ctx.beginPath();ctx.ellipse(p.x,p.y,5+p.depth*3,3.5,0,0,Math.PI*2);ctx.fill();
    }
    if(this.enemies.bossWaves.length)loadWaveForActiveUse();
    const waveAtlas=waveAtlasImage();
    for (const wave of this.enemies.bossWaves){
      if(wave.wait>0)continue;
      const p=this.projection({x:0,y:.12,z:wave.z});
      const cell=waveAtlas&&waveSpriteCell(this.stage,wave);
      if(cell){
        const width=w*.84*(.65+.35*p.depth), height=width*WAVE_HEIGHT/WAVE_WIDTH;
        try {
          ctx.drawImage(waveAtlas,cell.x,cell.y,cell.w,cell.h,p.x-width*.5,p.y-height*WAVE_FOOT/WAVE_HEIGHT,width,height);
          continue;
        } catch { /* draw the existing elemental warning instead */ }
      }
      ctx.strokeStyle=wave.color?.isColor?'#'+wave.color.getHexString():'#ffd594';
      ctx.lineWidth=3;ctx.beginPath();
      ctx.ellipse(p.x,p.y,w*.32,8,0,0,Math.PI*2);ctx.stroke();
    }
    for(const particle of this.particles.items){
      const p=this.projection(particle),r=clamp(particle.size*w*.085,1.1,11);
      ctx.globalAlpha=Math.min(.82,particle.remain*2.8);ctx.fillStyle=particle.fill;
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    publishMonsterSpriteEvidence(this.canvas,this.stage,monsterDraws);
  }
}
