import * as THREE from 'three';
import { loadDecodedImage } from './stage-art.js';
import { STAGES, isBossType } from './stage-one.js';

export const MONSTER_CELL = 224;
export const MONSTER_COLUMNS = 9;
export const MONSTER_FOOT = 218;
const MONSTER_SLOTS_PER_TYPE = 16;
export const WAVE_WIDTH = 220;
export const WAVE_HEIGHT = 106;
export const WAVE_FOOT = 87;
export const WAVE_COLUMNS = 8;
const STAGE_COUNT = Object.keys(STAGES).length;
const MAX_MONSTERS_3D = 24; // Current spawn cap is 10 + boss. Recovery sprites are allowed too.
const MAX_WAVES_3D = 8;
const cells = (cols, rows, w, h) => Object.freeze(Array.from({ length:cols*rows }, (_, i) => Object.freeze({
  x:(i%cols)*w, y:Math.floor(i/cols)*h, w,h,
})));
const monsterRows=types=>Math.ceil(types*MONSTER_SLOTS_PER_TYPE/MONSTER_COLUMNS);
const monsterCells=cells(MONSTER_COLUMNS,monsterRows(5),MONSTER_CELL,MONSTER_CELL);
const waveCells=cells(WAVE_COLUMNS,STAGE_COUNT,WAVE_WIDTH,WAVE_HEIGHT);
const poses = Object.freeze({ walk:[0,3], attack:[4,3], hit:[8,3], special:[12,2] });
const byStage=Object.fromEntries(Object.entries(STAGES).map(([k,s]) => [k,new Map([...s.enemies,s.boss].map((type,i)=>[type,i]))]));
const stageOfBoss = Object.fromEntries(Object.entries(STAGES).map(([k,s]) => [s.boss,+k]));
const entries=new Map();
let activeStage=0;
let sequence=0;
let waveEntry = null;
const clampFrame=(value, max)=> Number.isFinite(value) ? Math.max(0,Math.min(max,Math.trunc(value))) : 0;
function requestArt(file,width,height) {
  const entry = { image:null, promise:null, status:'pending', used:++sequence };
  const url=new URL(`../art/monster-anim/${file}`, import.meta.url).href;
  entry.promise=loadDecodedImage(url,{width,height}).catch(()=>null).then(image=>{
    entry.image=image;
    entry.status=image?'ready':'failed';
    return !!image;
  });
  return entry;
}
function trimImages() {
  // One active atlas + one requested/next atlas by design. Cap ready imagery;
  // retain failed status to avoid repeated HTTP requests while drawing.
  const ready = [...entries.entries()].filter(([id,e])=>id!==activeStage&&e.status==='ready').sort((a,b)=>b[1].used-a[1].used);
  for (const [id] of ready.slice(entries.get(activeStage)?.status==='ready'?1:2)) entries.delete(id);
}
export function preloadMonsterStage(stage,{retry=false}={}) {
  if (!Number.isInteger(stage)||!byStage[stage]) return Promise.resolve(false);
  let entry=entries.get(stage);
  if (entry && !(retry && entry.status==='failed')) { entry.used=++sequence; return entry.promise; }
  entry=requestArt(`stage-${stage}-hd.webp`, MONSTER_COLUMNS*MONSTER_CELL,monsterRows(byStage[stage].size)*MONSTER_CELL);
  entries.set(stage,entry);
  void entry.promise.then(trimImages);
  return entry.promise;
}
export function selectMonsterStage(stage) {
  if (!Number.isInteger(stage)||!byStage[stage]) return Promise.resolve(false);
  activeStage=stage;
  const result=preloadMonsterStage(stage);
  trimImages();
  return result;
}
export const monsterAtlasImage=stage=>entries.get(stage)?.status==='ready'?entries.get(stage).image:null;
export function monsterSpriteCell(stage,type,pose) {
  const row=byStage[stage]?.get(type);
  if (row===undefined) return null;
  const action=Object.hasOwn(poses,pose?.action)?pose.action:'walk';
  const [start,max]=action==='special'&&!isBossType(type)?poses.attack:poses[action];
  return monsterCells[row*MONSTER_SLOTS_PER_TYPE+start+clampFrame(pose?.frame,max)];
}
export function preloadWaveArt({retry=false}={}) {
  if(retry&&waveEntry?.status==='failed')waveEntry=null;
  waveEntry ??= requestArt('wave.webp',WAVE_WIDTH*WAVE_COLUMNS,WAVE_HEIGHT*STAGE_COUNT);
  return waveEntry.promise;
}
export const waveAtlasImage=()=>waveEntry?.status==='ready'?waveEntry.image:null;
export function loadWaveForActiveUse() { void preloadWaveArt(); }
export function waveSpriteCell(stage,wave) {
  const id=stageOfBoss[wave?.source?.type]??stage;
  if (!Number.isInteger(id)||id<1||id>STAGE_COUNT) return null;
  const phase=clampFrame(wave?.visualFrame??Math.floor((wave?.visualAge??0)*18),WAVE_COLUMNS-1);
  return waveCells[(id-1)*WAVE_COLUMNS+phase];
}
export function publishMonsterSpriteEvidence(canvas,stage,count) {
  if (!canvas?.dataset) return;
  const d=canvas.dataset;
  if (count>0) {
    if (d.monsterAtlasStage!==String(stage)) d.monsterAtlasStage=String(stage);
    if (d.monsterAtlasCount!==String(count)) d.monsterAtlasCount=String(count);
  } else if (d.monsterAtlasStage!==undefined||d.monsterAtlasCount!==undefined) {
    delete d.monsterAtlasStage;
    delete d.monsterAtlasCount;
  }
}
export function enemySpriteDrawable(enemy) {
  return enemy?.spriteVisible ?? enemy?.alive ?? false;
}
function atlasMaterial(renderer,image) {
  if (!image) return null;
  const tex = new THREE.Texture(image);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=false;
  tex.needsUpdate=true;
  let mat;
  try {
    const gl=renderer?.getContext?.();
    if (gl?.isContextLost?.() || (renderer?.capabilities?.maxTextureSize ?? Infinity)<Math.max(image.naturalWidth,image.naturalHeight)) {
      tex.dispose();
      return null;
    }
    renderer?.initTexture?.(tex); // Do not hide the fallback until upload can succeed.
    // Alpha discard has no dependency on the optional bloom framebuffer path.
    mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.029,depthWrite:false,fog:false,toneMapped:false});
  } catch (err) {
    tex.dispose();
    console.warn('Monster atlas GPU initialization failed; using existing graphics.',err);
  }
  return mat??null;
}
function releaseMaterial(m) { m?.map?.dispose(); m?.dispose(); }
function makeBillboard(mat) {
  const node=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);
  node.frustumCulled=false;
  return { node, cell:null, tick:0, original:true };
}
function setCell(item,rect,im) {
  if (item.cell===rect) return;
  item.cell=rect;
  const uv=item.node.geometry.attributes.uv;
  const x0=(rect.x+.5)/im.naturalWidth, x1=(rect.x+rect.w-.5)/im.naturalWidth;
  const y0=1-(rect.y+rect.h-.5)/im.naturalHeight, y1=1-(rect.y+.5)/im.naturalHeight;
  uv.setXY(0,x0,y1); uv.setXY(1,x1,y1); uv.setXY(2,x0,y0); uv.setXY(3,x1,y0);
  uv.needsUpdate=true;
}
function restoreEnemy(e,item) {
  if (e.body && e.alive) e.body.visible=item.original;
  if (e.blob && e.alive) e.blob.visible=item.originalBlob;
  item.node.removeFromParent();
  item.node.geometry.dispose();
}

/**
 * Render-side owner only. Uses one mesh per live displayed enemy at most,
 * sharing one stage atlas/BasicMaterial across all of them. Existing simulation
 * and HP bars stay in each enemy's original group, independently of swaps.
 */
export class MonsterSpriteLayer {
  constructor(renderer,scene) {
    this.renderer=renderer;
    this.scene=scene;
    this.enemies=new Map();
    this.waves=new Map();
    this.stage=0;
    this.stageMaterial=null;
    this.waveMaterial=null;
    this.stageImage=null;
    this.waveImage=null;
    this.tick=0;
    this.drawCount=0;
  }
  setStage(stage) {
    if (this.stage===stage) return;
    this.clearEnemies();
    this.clearWaves();
    releaseMaterial(this.stageMaterial);
    this.stageMaterial=this.stageImage=null;
    this.stage=stage;
    void selectMonsterStage(stage);
  }
  clearEnemies() {
    for (const [e,item] of this.enemies) restoreEnemy(e,item);
    this.enemies.clear();
  }
  clearWaves() {
    for (const item of this.waves.values()) {
      item.node.removeFromParent();
      item.node.geometry.dispose();
    }
    this.waves.clear();
  }
  update(list,bossWaves,camera) {
    const tick=++this.tick;
    this.drawCount=0;
    const image=monsterAtlasImage(this.stage);
    if (image!==this.stageImage) {
      this.clearEnemies();
      releaseMaterial(this.stageMaterial);
      this.stageImage=image;
      this.stageMaterial=atlasMaterial(this.renderer,image);
    }
    if (this.stageMaterial) {
      let shown=0;
      for (const e of list) {
        if (shown>=MAX_MONSTERS_3D||!enemySpriteDrawable(e)||!e.group||!e.body) continue;
        const tile=monsterSpriteCell(this.stage,e.type,e.spritePose);
        if (!tile) continue;
        let item=this.enemies.get(e);
        if (!item) {
          item=makeBillboard(this.stageMaterial);
          item.original=e.body.visible;
          item.node.onAfterRender=()=>{
            if (item.drawnAt!==this.tick) {
              item.drawnAt=this.tick;
              this.drawCount++;
            }
          };
          e.group.add(item.node);
          this.enemies.set(e,item);
        }
        const size=isBossType(e.type)?5.68:3.73;
        item.node.scale.set(size,size,1);
        item.node.quaternion.copy(camera.quaternion);
        // Apply the +Y screen-plane offset in the same orientation used for the
        // billboard so the tile's painted feet stay on the original position.
        const foot=(MONSTER_FOOT/MONSTER_CELL-.5)*size;
        item.node.position.set(0,foot,0).applyQuaternion(camera.quaternion);
        item.node.position.y+=(e.body.position.y||0)*.5;
        item.node.position.z+=.025;
        setCell(item,tile,image);
        e.body.visible=false;
        if (e.blob && e.alive) {
          item.originalBlob=e.blob.visible;
          e.blob.visible=true;
          e.blob.position.set(e.group.position.x,.031,e.group.position.z);
          e.blob.scale.setScalar(e.group.scale.x*(1-Math.min(1,e.lift||0)*.4));
        }
        item.tick=tick;
        shown++;
      }
    }
    for (const [e,item] of this.enemies) if (item.tick!==tick) {
      restoreEnemy(e,item);
      this.enemies.delete(e);
    }

    if (bossWaves?.length) loadWaveForActiveUse();
    const wave=waveAtlasImage();
    if (wave!==this.waveImage) {
      this.clearWaves();
      releaseMaterial(this.waveMaterial);
      this.waveImage=wave;
      this.waveMaterial=atlasMaterial(this.renderer,wave);
    }
    if (this.waveMaterial) {
      let shown=0;
      for (const w of bossWaves??[]) {
        if (shown>=MAX_WAVES_3D||w.wait>0) continue;
        const tile=waveSpriteCell(this.stage,w);
        if (!tile) continue;
        let item=this.waves.get(w);
        if (!item) {
          item=makeBillboard(this.waveMaterial);
          this.scene.add(item.node);
          this.waves.set(w,item);
        }
        const width=9.6, height=width*(WAVE_HEIGHT/WAVE_WIDTH);
        item.node.scale.set(width,height,1);
        item.node.quaternion.copy(camera.quaternion);
        item.node.position.set(0,height*(WAVE_FOOT/WAVE_HEIGHT-.5),0).applyQuaternion(camera.quaternion);
        item.node.position.y+=.08;
        item.node.position.z+=w.z+.025;
        setCell(item,tile,wave);
        item.tick=tick;
        shown++;
      }
    }
    for (const [w,item] of this.waves) if (item.tick!==tick) {
      item.node.removeFromParent(); item.node.geometry.dispose(); this.waves.delete(w);
    }
  }
  dispose() {
    this.clearEnemies();
    this.clearWaves();
    releaseMaterial(this.stageMaterial);
    releaseMaterial(this.waveMaterial);
    this.stageMaterial=this.waveMaterial=this.stageImage=this.waveImage=null;
  }
}
