import * as THREE from 'three';
import {PROP_CELL,PROP_FOOT,PROP_COLUMNS,PROP_LAYOUTS,PROP_FAMILIES,propPhase,selectPropAtlas,publishPropEvidence} from './scenery-sprites.js';

export class ScenerySpriteLayer {
  constructor(scene) {
    this.scene=scene;
  }
  clear() {
    if(!this.mesh)return;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.map.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.mesh=null;
  }
  setStage(stage) {
    if(stage===this.stage&&this.entry?.ready)return;
    this.clear();
    this.stage=stage;
    this.entry=selectPropAtlas(stage);
    this.began=performance.now();
  }
  build(image) {
    const layout=PROP_LAYOUTS[this.stage-1];
    const rows=PROP_FAMILIES[this.stage-1].length;
    const geometry=new THREE.PlaneGeometry(1,1).translate(0,PROP_FOOT/PROP_CELL-.5,0);
    const slots=new THREE.InstancedBufferAttribute(new Float32Array(layout.length*3),3);
    slots.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('propSlot',slots);
    const map=new THREE.Texture(image);
    map.colorSpace=THREE.SRGBColorSpace;
    // No atlas-frame bleeding on minified sprites.
    map.generateMipmaps=false;
    map.minFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    const material=new THREE.MeshBasicMaterial({map,alphaTest:.30,toneMapped:false,depthWrite:false});
    material.customProgramCacheKey=()=> 'scenery-sprite-'+rows;
    material.onBeforeCompile=(shader)=>{
      shader.vertexShader='attribute vec3 propSlot;\n'+shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vec2 localUv = vec2(mix(vMapUv.x,1.0-vMapUv.x,propSlot.z),vMapUv.y);
        localUv = (localUv*${(PROP_CELL-1).toFixed(1)} + .5) / ${PROP_CELL.toFixed(1)};
        vMapUv = (localUv + vec2(propSlot.x,${(rows-1).toFixed(1)} - propSlot.y)) / vec2(${PROP_COLUMNS.toFixed(1)}, ${rows.toFixed(1)});`
      );
    };
    const mesh=new THREE.InstancedMesh(geometry,material,layout.length);
    mesh.name='Flat durability props';
    mesh.renderOrder=-100; // After the image floor, before monsters, without writing depth.
    const m=new THREE.Matrix4();
    layout.forEach((p,i)=>{
      if(p.floor) {
        m.makeRotationX(-Math.PI/2).scale(new THREE.Vector3(p.size,p.size,1));
        m.setPosition(p.x,p.y,p.z+(PROP_FOOT/PROP_CELL-.5)*p.size);
      } else {
        m.makeScale(p.size,p.size,1);m.setPosition(p.x,p.y,p.z);
      }
      mesh.setMatrixAt(i,m);
      slots.setXYZ(i,-1,p.row,Number(p.mirror));
    });
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    this.mesh=mesh;
  }
  update(seconds,canvas) {
    const entry=this.entry;
    if(!entry?.ready) {
      if(performance.now()-this.began>8000) {
        this.entry=selectPropAtlas(this.stage);this.began=performance.now();
      }
      publishPropEvidence(canvas,this.stage,0,0);
      return;
    }
    if(!this.mesh)this.build(entry.image);
    const props=PROP_LAYOUTS[this.stage-1];
    const slots=this.mesh.geometry.getAttribute('propSlot');
    let changed=false,mask=0;
    props.forEach((p,i)=>{
      const phase=propPhase(seconds,p.life);
      mask|=1<<phase;
      if(slots.getX(i)!==phase){slots.setX(i,phase);changed=true;}
    });
    if(changed)slots.needsUpdate=true;
    publishPropEvidence(canvas,this.stage,props.length,mask);
  }
}
