import { loadDecodedImage } from './stage-art.js';
import { CLASSIC_PROP_POSITIONS } from './scenery-layout.js';
// Shared data and renderer-independent durability for the stage props.
export const PROP_CELL = 224;
export const PROP_FOOT = 208;
export const PROP_COLUMNS = 4;
export const PROP_PHASES = Object.freeze(['完好', '輕度破損', '中度破損', '殘骸']);
export const PROP_FAMILIES = Object.freeze([
  ['哥布林帳篷','營地旗桿與提燈','砂岩碎石','晶石立柱','砂岩拱門','砂岩瞭望塔'],
  ['月棘老樹','發光菇叢','月輪狼族圖騰','紫晶標記'],
  ['熔岩玄武岩柱','熔爐與煙囪','黑曜石碎堆','熔岩裂隙'],
  ['冰晶簇','雪地帳篷','極光火炬','冰雪岩塊'],
  ['導雷柱','齒輪機座','藍色能量核心','金屬碎件'],
  ['星蝕方尖碑','劇院布幕與面具','舞台腳燈','星蝕符印碎堆'],
].map(names=>Object.freeze([...names,'地面裂痕'])));
export function propDurability(seconds, life = 120) {
  return Math.max(0, 1 - Math.max(0, Number.isFinite(seconds) ? seconds : 0) / life);
}
export function propPhase(seconds, life = 120) {
  return Math.min(3, Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0) / (life / 4)));
}
export function propAtlasCell(row, phase) {
  return {x:phase*PROP_CELL,y:row*PROP_CELL,w:PROP_CELL,h:PROP_CELL};
}
function layout(stage) {
  let seed=8623+stage*397;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Exact X/Z anchor from each original prop. Linked geometry is combined in a single
  // image at the parent anchor (tent frame, tree branches, cap and stem, etc.).
  const props=CLASSIC_PROP_POSITIONS[stage-1].map(([row,x,z,size,lift=0])=>
    Object.freeze({row,x,y:.018+lift,z,size,life:112+rnd()*16,mirror:rnd()<.5}));
  // Flat floor stains remain non-interactive. Their same four-stage clock does not
  // touch enemy pathfinding or leave a literal hole in the arena.
  const floorRow=PROP_FAMILIES[stage-1].length-1;
  for (const [x,z,size] of [[-4.4,-7.4,4.8],[4.7,-13.7,6.1],[-5.8,-19,5.2],[2.7,-24,5.5]]){
    props.push(Object.freeze({row:floorRow,x,y:.021,z,size,life:120,mirror:x<0,floor:true}));
  }
  return Object.freeze(props.sort((a,b)=>a.z-b.z));
}
export const PROP_LAYOUTS = Object.freeze(PROP_FAMILIES.map((_,i)=>layout(i+1)));

const images = new Map();
export function selectPropAtlas(stage) {
  if (images.has(stage)) return images.get(stage);
  if (!PROP_FAMILIES[stage-1]) return null;
  const entry={image:null,ready:false,promise:null};
  const url=new URL('../art/scenery/stage-'+stage+'-wear-v24.webp',import.meta.url).href;
  entry.promise=loadDecodedImage(url,{width:PROP_CELL*PROP_COLUMNS,height:PROP_CELL*PROP_FAMILIES[stage-1].length})
    .catch(()=>null).then(image=>{
      entry.ready=!!image;
      entry.image=image;
      if(!image&&images.get(stage)===entry)images.delete(stage);
      return !!image;
    });
  images.set(stage,entry);
  // Keep only the current and one recent sheet for device memory.
  if(images.size>2) for(const k of images.keys()) if(k!==stage){images.delete(k);break;}
  return entry;
}
export function publishPropEvidence(canvas,stage,count,mask) {
  const d=canvas?.dataset;
  if(!d)return;
  const evidence=[String(stage),String(count),String(mask)];
  if(d.sceneryStage===evidence[0]&&d.sceneryProps===evidence[1]&&d.sceneryPhases===evidence[2])return;
  [d.sceneryStage,d.sceneryProps,d.sceneryPhases]=evidence;
}
