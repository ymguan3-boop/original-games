import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const templates = new Map();
const requests = new Map();
const models = {
  boss: 'stage1-goblin-king-feral', boss_forest: 'stage2-boss', boss_volcano: 'stage3-boss',
  boss_frost: 'stage4-boss-feral', boss_storm: 'stage5-boss-feral', boss_eclipse: 'stage6-boss-feral',
};
const animatedParts = ['CROWN', 'ARM_L', 'ARM_R', 'CORE'];
// Keep the fallback lazy and scoped to the same stage as its atlas.
export function preloadBoss(stage) {
  const ids = Object.keys(models);
  const relevant = Number.isInteger(stage) && stage >= 1 && stage <= ids.length
    ? [ids[stage - 1]] : ids;
  const loader = new GLTFLoader();
  return Promise.all(relevant.map(type => {
    if (!requests.has(type)) {
      const p = loader.loadAsync(new URL(`../art/models/${models[type]}.glb`, import.meta.url).href)
        .then(({ scene }) => {
          if (animatedParts.some(part => !scene.getObjectByName(part))) throw new Error('Missing boss animation pivot');
          scene.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = true; });
          templates.set(type, scene);
        }).catch(error => console.warn('Boss model could not load; using local geometry.', type, error));
      requests.set(type, p);
    }
    return requests.get(type);
  }));
}

const gold = new THREE.MeshLambertMaterial({ color: 0xb98a37, emissive: 0x3f2305 });
const obsidian = new THREE.MeshLambertMaterial({ color: 0x282232 });
const emerald = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, .16) });
const shell = new THREE.DodecahedronGeometry(1, 0);
const gem = new THREE.OctahedronGeometry(.58);
const halo = new THREE.TorusGeometry(1.46, .085, 5, 20, Math.PI * 1.64);
const mesh = (geo, mat, parent, x, y, z, sx=1, sy=sx, sz=sx) => {
  const o = new THREE.Mesh(geo, mat); o.position.set(x,y,z); o.scale.set(sx,sy,sz); parent.add(o); return o;
};
function fallbackBoss() {
  const group = new THREE.Group();
  const shellGroup = new THREE.Group(); shellGroup.name='STEADY'; group.add(shellGroup);
  mesh(shell, obsidian, shellGroup, 0, 2.25, 0, 1.22, 1.55, .75);
  mesh(shell, gold, shellGroup, 0, 3.73, 0, .8, .65, .42);
  mesh(shell, obsidian, shellGroup, 0, 3.75, .23, .63, .52, .43);
  const core = new THREE.Group(); core.name='CORE'; core.position.set(0,2.43,.76); group.add(core);
  mesh(gem, emerald, core, 0,0,0);
  const crown = new THREE.Group(); crown.name='CROWN'; crown.position.set(0,3.08,-.4); group.add(crown);
  mesh(halo, gold, crown, 0,0,0, 1.1);
  for (const side of [-1,1]) {
    const arm=new THREE.Group(); arm.position.set(side*1.22,2.8,0); arm.name=side<0?'ARM_L':'ARM_R'; group.add(arm);
    mesh(shell,gold,arm,side*.22,.15,0,.67,.72,.68);
    mesh(shell,obsidian,arm,side*.51,-.66,.3,.53,.88,.58);
    mesh(gem,emerald,arm,side*.65,-.96,.65,.48);
  }
  return group;
}
const frostStormEclipse = {
  boss_frost: [0x436f9d, 0xa1e0ff, new THREE.Color(.65, 1.9, 2.3)],
  boss_storm: [0x333568, 0xca923e, new THREE.Color(2.6, 1.75, .43)],
  boss_eclipse: [0x23162f, 0xc58d4a, new THREE.Color(1.95, .62, 1.9)],
};
const palettes = Object.fromEntries(Object.entries(frostStormEclipse).map(([id, [body, trim, light]]) => [id, {
  body: new THREE.MeshLambertMaterial({ color: body }),
  trim: new THREE.MeshLambertMaterial({ color: trim, emissive: new THREE.Color(trim).multiplyScalar(.23) }),
  light: new THREE.MeshBasicMaterial({ color: light }),
}]));
const diamondShard = new THREE.ConeGeometry(.28, .95, 5);
const plate = new THREE.BoxGeometry(1, 1, 1);
const segment = new THREE.CylinderGeometry(.044, .044, 1, 5);
const orbitRing = new THREE.TorusGeometry(1.56, .055, 5, 38);
const _up = new THREE.Vector3(0, 1, 0);

function advancedFallback(type) {
  const p = palettes[type], frosty = type === 'boss_frost', stormy = type === 'boss_storm';
  const group = new THREE.Group();
  const pivot = (name, x, y, z) => {
    const node = new THREE.Group(); node.name = name; node.position.set(x, y, z); group.add(node); return node;
  };
  const steady = pivot('STEADY', 0, 0, 0);
  mesh(shell, p.body, steady, 0, 2.40, 0, .96, 1.18, .65);
  mesh(frosty ? plate : shell, p.body, steady, 0, 3.49, .16, .89, .7, .76);
  for (const s of [-1, 1]) {
    mesh(plate,p.light,steady,s*.22,3.50,.56,.25,.052,.055).rotation.z = s * .17;
    const arm = pivot(s < 0 ? 'ARM_L' : 'ARM_R', s * 1.2, 2.94, 0);
    mesh(stormy ? plate : shell,p.trim,arm,s*.15,-.04,0,.72,.61,.7);
    mesh(stormy ? plate : shell,p.body,arm,s*.51,-.86,.12,.67,.92,.64);
    mesh(gem,p.light,arm,s*.60,-.84,.50,.42,.51,.32);
    if (frosty) {
      for (let i=0;i<3;i++) mesh(diamondShard,p.trim,arm,s*(.1+i*.20),.37+i*.085,.05,.8,1.08,.75).rotation.z = s * (-.14-i*.16);
    } else if (!stormy) {
      mesh(diamondShard,p.trim,arm,s*.40,.46,.03,.65,1.33,.8).rotation.z = s * -.48;
      mesh(diamondShard,p.trim,steady,s*.50,1.28,.05,1.28,1.74,1.06).rotation.z = Math.PI + s * .2;
    }
  }
  const crown = pivot('CROWN',0,3.52,-.32);
  const core = pivot('CORE',0,2.48,.72);
  if (frosty) {
    mesh(gem,p.light,core,0,0,0,.62,.85,.50);
    for (let i=-3;i<=3;i++) mesh(diamondShard,p.trim,crown,i*.225,.77-.10*Math.abs(i),.185,.61,1.41-.15*Math.abs(i),.72).rotation.z = -.15*i;
  } else if (stormy) {
    mesh(orbitRing,p.trim,crown,0,0,0);
    const bolt = (parent, pts, intensity) => {
      for (let i=1;i<pts.length;i++) {
        const a=pts[i-1],b=pts[i],d=b.clone().sub(a),c=a.clone().lerp(b,.5);
        const o = mesh(segment,p.light,parent,c.x,c.y,c.z,intensity,d.length(),intensity);
        o.quaternion.setFromUnitVectors(_up,d.normalize());
      }
    };
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      bolt(crown,[[1.28,a],[1.67,a+.06],[1.55,a+.18],[1.94,a+.26]].map(([r,t])=>new THREE.Vector3(r*Math.cos(t),r*Math.sin(t),0)),.9);
    }
    bolt(core,[[.22,.37],[-.19,-.03],[.08,-.03],[-.22,-.38]].map(([x,y])=>new THREE.Vector3(x,y,0.06)),1.8);
  } else {
    const goldLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, .42) });
    mesh(orbitRing,goldLight,crown,0,0,0);
    mesh(orbitRing,p.light,crown,0,0,0,1.105);
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      mesh(diamondShard,goldLight,crown,1.62*Math.cos(a),1.62*Math.sin(a),0,.40,.45,.42).rotation.z = a-Math.PI/2;
    }
    mesh(orbitRing,p.light,core,0,0,0,.19);
    mesh(gem,p.body,core,0,0,.03,.35,.35,.27);
  }
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return group;
}

export function buildBossVisual(type) {
  const visual = templates.get(type)?.clone(true) ?? (palettes[type] ? advancedFallback(type) : fallbackBoss());
  const parts = Object.fromEntries(animatedParts.map(n => {
    const node = visual.getObjectByName(n);
    return [n, node ? { node, rx: node.rotation.x, ry: node.rotation.y, rz: node.rotation.z, scale: node.scale.clone() } : null];
  }));
  return { visual, parts };
}
