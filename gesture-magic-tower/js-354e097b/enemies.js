// 敵人：從遠方出現、走向玩家的魔法結界；被打倒會碎裂，走到結界會扣玩家生命
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BOSSES, STAGES, STAGE_PACING, isBossType, BossCycle } from './stage-one.js';
import { buildBossVisual } from './boss-art.js';

// Visual only: keep T.scale and radius for hits, aim and combat pacing.
export const ENEMY_VISUAL_SCALE = 1.5;
export const BARRIER_Z = 1.2;   // 結界的位置（敵人走到這裡就攻擊玩家）
const SPAWN_Z = [-17, -13];
// These short windows are artwork timing only. Do not use them to delay
// damage, change projectile travel, or unlock another boss attack.
const APPROACH_CUE = .28;
const BREACH_POSE = .30;
const IMPACT_HOLD = .14;
const HIT_POSE = .24;
const HIT_RETRIGGER = .52;
const CAST_RECOVERY = .34;
const BOSS_RECOVERY = .62;
const POSES = Object.fromEntries(['walk', 'hit', 'attack', 'special'].map(action =>
  [action, Array.from({ length: 4 }, (_, frame) => Object.freeze({ action, frame }))]));
const walkFrame = phase => Math.floor(((phase % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) * 4 / (2 * Math.PI));

// New caster attacks aim at one local point on the fixed barrier. Longer
// wind-ups and limited range leave an opportunity to interrupt their source.
const SHOT_CONFIG = Object.freeze({
  goblin:{range:-5.25, speed:6.4, damage:6, color:0xae87ff, count:1, gap:0, spread:0, arc:.38},
  bramble:{range:-5.70, speed:7.1, damage:8, color:0x94ec61, count:1, gap:0, spread:0, arc:.48},
  ember:{range:-6.0, speed:7.8, damage:10, color:0xff8e4c, count:1, gap:0, spread:0, arc:.36},
  frost:   { range: -6.3, speed: 8.5, damage: 11, color: 0x80e9ff, count: 1, gap: 0, spread: 0, arc: .62 },
  storm:   { range: -7.0, speed: 9.4, damage: 14, color: 0xffe67b, count: 1, gap: 0, spread: 0, arc: .12 },
  automaton:{range:-7.1, speed:9.4, damage:17, color:0x91efff, count:2, gap:.18, spread:.65, arc:.14},
  eclipse: { range: -7.6, speed: 8.8, damage: 18, color: 0xd79aff, count: 3, gap: .14, spread: .8, arc: .28 },
});


export const ENEMY_TYPES = {
  ...BOSSES,
  grunt: { name:'哥布林斥候', scale: 0.55, hp: 70, speed:1.0, dmg: 8, score: 10, rune: [0.3, 1.6, 2.2], color: 0x6b6a78, model:'valley-goblin-feral', gait:'hop', tint:0xffd7a2 },
  runner: { name:'哥布林法師', scale: 0.45, hp: 40, speed:0.66, dmg: 6, score: 15, rune: [0.4, 2.2, 0.8], color: 0x4f5a55, model:'goblin-mage-feral', ranged:'goblin' },
  wolf: { name:'暮牙狼人', scale: .62, hp: 100, speed:1.19, dmg: 11, score: 22, rune: [2.25, .8, .28], color: 0x504a59, model:'wolf' },
  plant: { name:'月棘巫狼', scale: .72, hp: 145, speed:0.79, dmg: 8, score: 28, rune: [.58, 1.88, .35], color: 0x536a34, model:'wolf', ranged:'bramble', tint:0xbce786 },
  brute: { name:'熔岩石兵', scale:.78, hp: 260, speed:1.36, dmg:15, score: 50, rune: [2.4, 0.8, 0.3], color: 0x5c4c46, model:'brute' },
  grunt_sentinel: { model:'goblin-brute-feral', tint:0xe6ba83, name:'哥布林蠻兵', scale:0.87, hp:123, speed:0.83, dmg:12, score:22, rune:[1.6,1.35,.58], color:0x837056, gait:'hop' },
  wolf_alpha: { model:'wolf', tint:0xbcd2ff, name:'月影獵狼', scale:.85, hp:157, speed:0.96, dmg:15, score:38, rune:[1.02,1.33,2.3], color:0x526581 },
  brute_cinder: { model:'brute', tint:0xffbb98, name:'熔核巨像', scale:.98, hp:310, speed:1.1, dmg:25, score:59, rune:[2.8,.45,.17], color:0x8b4931 },
  brute_shard: { model:'runner', tint:0xc48091, name:'黑曜投焰像', scale:.61, hp:124, speed:0.92, dmg:13, score:43, rune:[2.2,.74,.42], color:0x544a59, ranged:'ember' },
  frost_wolf:    { model:'frost-wolf-feral',   tint:0xbbdeff, name:'霜牙雪獸', scale:.79, hp:170, speed:1.56, dmg:18, score:54, rune:[.40,1.60,2.30], color:0x51779b },
  frost_archer:  { model:'frost-archer-feral', tint:0x96daff, name:'冰晶射手', scale:.69, hp:116, speed:1.05, dmg:15, score:50, rune:[.50,1.80,2.45], color:0x467f9e, ranged:'frost' },
  frost_golem:   { model:'frost-golem-feral',  tint:0xd7f1ff, name:'霜岩巨像', scale:1.02, hp:295, speed:1.24, dmg:26, score:70, rune:[.55,1.65,2.40], color:0x637b91 },
  storm_runner:  { model:'storm-robot-feral', tint:0xffed98, name:'逐雷巡行機', scale:.73, hp:177, speed:1.79, dmg:21, score:65, rune:[2.56,1.96,.40], color:0x8a742c, gait:'mechanic' },
  storm_mage:    { model:'storm-robot-feral',  tint:0xdbc2ff, name:'引雷術機', scale:.80, hp:138, speed:1.23, dmg:18, score:62, rune:[2.30,1.80,.42], color:0x615185, ranged:'storm', gait:'mechanic' },
  storm_guard:   { model:'storm-robot-feral',  tint:0xeada9a, name:'天城鐵衛', scale:1.08, hp:337, speed:1.4, dmg:29, score:83, rune:[2.45,1.70,.34], color:0x7b6950, gait:'mechanic' },
  eclipse_knight:{ model:'eclipse-doll-feral',  tint:0xa980e3, name:'星蝕戰偶', scale:.95, hp:215, speed:2.07, dmg:24, score:77, rune:[1.70,.50,2.85], color:0x544266, gait:'float' },
  eclipse_eye:   { model:'eclipse-doll-feral',  tint:0xc18dff, name:'虛空瞳偶', scale:.77, hp:165, speed:1.44, dmg:21, score:75, rune:[1.80,.74,2.65], color:0x6d4487, ranged:'eclipse', gait:'float' },
  frost_goblin: { model:'frost-goblin-feral', name:'雪帽哥布林', scale:.70, hp:151, speed:1.73, dmg:16, score:54, rune:[.5,1.8,2.3], color:0x73a78a, gait:'hop' },
  storm_robot:  { model:'storm-robot-feral', name:'導雷機器人', scale:.88, hp:228, speed:1.32, dmg:23, score:75, rune:[.34,1.65,2.77], color:0x6a859b, ranged:'automaton', gait:'mechanic' },
  eclipse_doll: { model:'eclipse-doll-feral', name:'星蝕魔偶', scale:.79, hp:208, speed:2.22, dmg:24, score:83, rune:[1.87,.83,2.43], color:0x875d98, gait:'float' },
  eclipse_shard: { model:'eclipse-doll-feral', tint:0xec83e3, name:'影曜追偶', scale:.64, hp:139, speed:1.65, dmg:25, score:92, rune:[2.15,.53,2.65], color:0x663d63, gait:'float' },

};

const modelTemplates = new Map();
const modelPreload = new Map();
const MODEL_PART_NAMES = ['body', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
const modelStone = new THREE.MeshLambertMaterial({ vertexColors: true });
const modelGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Bake Blender material colors into vertices, batching each joint into at most
 * one shadow-casting stone mesh and one small glow mesh. Joint pivots survive. */
export function batchGolem(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const fitted = new THREE.Group();
  if (!Number.isFinite(box.max.y - box.min.y) || box.max.y - box.min.y < 1) throw new Error('Invalid golem bounds');
  fitted.scale.setScalar(3.38 / (box.max.y - box.min.y));
  fitted.position.y = -box.min.y * fitted.scale.x;
  const inverse = new THREE.Matrix4();
  const transform = new THREE.Matrix4();
  for (const name of MODEL_PART_NAMES) {
    const source = scene.getObjectByName(name);
    if (!source) throw new Error('Missing golem pivot: ' + name);
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.setFromMatrixPosition(source.matrixWorld);
    inverse.copy(source.matrixWorld).invert();
    const batches = [[], []];
    source.traverse((m) => {
      if (!m.isMesh) return;
      const glow = !!m.material.emissive?.getHex();
      const color = glow
        ? m.material.emissive.clone().multiplyScalar(Math.min(3, m.material.emissiveIntensity * 1.15))
        : m.material.color;
      const raw = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      raw.applyMatrix4(transform.multiplyMatrices(inverse, m.matrixWorld));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', raw.getAttribute('position'));
      const normals = raw.getAttribute('normal');
      if (normals) g.setAttribute('normal', normals); else g.computeVertexNormals();
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) { colors[i] = color.r; colors[i + 1] = color.g; colors[i + 2] = color.b; }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      batches[glow ? 1 : 0].push(g);
    });
    for (let i = 0; i < batches.length; i++) {
      if (!batches[i].length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(batches[i]), i === 0 ? modelStone : modelGlow);
      mesh.castShadow = i === 0 && name !== 'leftLeg' && name !== 'rightLeg';
      pivot.add(mesh);
    }
    fitted.add(pivot);
  }
  return fitted;
}

export function preloadGolems(stage) {
  const list = STAGES[stage]?.enemies ?? Object.keys(ENEMY_TYPES).filter(id=>!isBossType(id));
  const models = new Set(list.map(id=>ENEMY_TYPES[id].model ?? id));
  const loader = new GLTFLoader();
  return Promise.all([...models].map(type=>{
    if (!modelPreload.has(type)) {
      const url = new URL(`../art/models/${type}.glb`,import.meta.url).href;
      modelPreload.set(type, loader.loadAsync(url)
        .then(({scene})=>modelTemplates.set(type,batchGolem(scene)))
        .catch(err=>{ console.warn('Using fallback enemy model:',type,err); }));
    }
    return modelPreload.get(type);
  }));
}

const ROCK = [0.95, 0.7, 0.5, 0.55, 0.45].map((r) => new THREE.DodecahedronGeometry(r, 0));

/**
 * 魔偶的身體：不會動的石塊合併成一個網格、眼睛＋核心合併成一個，
 * 只有手腳是獨立的（要擺動）。一隻魔偶從 14 個 draw call 降到 6 個，陰影也少一半以上。
 */
const BODY_PARTS = [ // [石塊, x, y, z]
  [0, 0, 1.9, 0], [1, 0, 1.0, 0], [2, 0, 3.0, 0.1],
  [3, -1.25, 2.35, 0], [3, 1.25, 2.35, 0], [3, -1.6, 0.75, 0.3], [3, 1.6, 0.75, 0.3],
];
const LIMBS = { armL: [4, -1.55, 1.5, 0.15], armR: [4, 1.55, 1.5, 0.15], legL: [4, -0.55, 0.35, 0], legR: [4, 0.55, 0.35, 0] };
const partRng = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const BODY = mergeGeometries(BODY_PARTS.map(([i, x, y, z]) => ROCK[i].clone()
  .rotateX(partRng() * 0.4).rotateY(partRng() * Math.PI).rotateZ(partRng() * 0.4).translate(x, y, z)));
const RUNES = mergeGeometries([
  new THREE.SphereGeometry(0.08, 8, 8).toNonIndexed().translate(-0.18, 3.05, 0.55),
  new THREE.SphereGeometry(0.08, 8, 8).toNonIndexed().translate(0.18, 3.05, 0.55),
  new THREE.OctahedronGeometry(0.22).translate(0, 2.0, 0.92),
]);
// 碎裂時飛出去的石塊（不投影，只有死亡那 2 秒存在）
const DEBRIS = [...BODY_PARTS, ...Object.values(LIMBS).slice(0, 2)];
const THORN_GEO = new THREE.ConeGeometry(.18, .72, 6).rotateX(Math.PI / 2);
const PLANT_FADE = [0x73a444, 0xda7759, 0xa2c65a].map(c => new THREE.Color(c));
const WOLF_FADE = [0x8790a2, 0xc79967, 0x8c7365].map(c => new THREE.Color(c));
const FROZEN_COLOR = new THREE.Color(0x7fb0d8);
const RANGED_FX = (() => {
  const ice = new THREE.OctahedronGeometry(.17, 0).scale(.78, .72, 3.7).rotateZ(.21);
  const bolt = mergeGeometries([
    new THREE.BoxGeometry(.09,.08,.45).rotateY(.55).translate(-.12,0,-.32),
    new THREE.BoxGeometry(.09,.08,.43).rotateY(-1.01).translate(0,0,-.04),
    new THREE.BoxGeometry(.09,.08,.44).rotateY(.37).translate(.13,0,.26),
  ]);
  const eye = new THREE.IcosahedronGeometry(.23, 0).scale(1, .84, 1.35);
  return Object.fromEntries(Object.entries({ goblin:eye, bramble:THORN_GEO, ember:eye, frost:ice, storm:bolt, automaton:bolt, eclipse:eye }).map(([name, geometry]) => {
    const color = new THREE.Color(SHOT_CONFIG[name].color);
    return [name, { geometry, color, mat: new THREE.MeshBasicMaterial({ color, toneMapped: false }) }];
  }));
})();
const RANGED_WINDUP_GEO = new THREE.TorusGeometry(.40, .040, 6, 18);


/**
 * 每隻魔偶有自己的材質（受擊閃光、冰凍變色要分開），死掉時會 dispose。
 * Three.js 在「最後一個用到某個 shader 的材質」被釋放時會把 shader 刪掉，
 * 下一隻魔偶出現就得重新編譯（手機上卡一下）。留一組設定相同、永遠不釋放的材質把 shader 保住。
 */
export const KEEP_MATS = [
  new THREE.MeshLambertMaterial({ flatShading: true }),
  new THREE.MeshBasicMaterial(),
  modelStone, modelGlow,
];

// 腳下的圓形影子：中低畫質關掉即時陰影時用（比陰影貼圖便宜很多）
let blobShadows = false;
export function setBlobShadows(v) { blobShadows = v; }
const BLOB_GEO = new THREE.CircleGeometry(1.3, 20).rotateX(-Math.PI / 2);
const BLOB_MAT = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.55, 'rgba(255,255,255,.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: 0.4, depthWrite: false });
})();

// 血條貼圖
function barTexture(color) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const BAR_BG = new THREE.SpriteMaterial({ map: barTexture('#000000'), opacity: 0.6, transparent: true, depthWrite: false });
const BAR_FG = new THREE.SpriteMaterial({ map: barTexture('#ff5a6e'), depthWrite: false });

export class Enemy {
  constructor(scene, particles, type, x, z) {
    const T = ENEMY_TYPES[type];
    this.T = T;
    this.type = type;
    this.modelType = T.model ?? type;
    this.variantTint = new THREE.Color(T.tint ?? 0xffffff);
    this.scene = scene;
    this.particles = particles;
    this.maxHp = T.hp;
    this.hp = T.hp;
    this.speed = T.speed * (0.9 + Math.random() * 0.2);
    this.radius = 1.1 * T.scale;
    this.visualScale = T.scale * ENEMY_VISUAL_SCALE;
    this.pos = new THREE.Vector3(x, 0, z);
    this.goalX = THREE.MathUtils.clamp(x * 0.5 + (Math.random() - 0.5) * 4, -5, 5);
    this.phase = Math.random() * 10;
    this.walkTime = this.phase;
    this.wolfLunge = 0;
    this.lungeCooldown = 1.1 + Math.random() * 1.6;
    this.ranged = T.ranged ? SHOT_CONFIG[T.ranged] : null;
    this.castWindup = null;
    this.castDone = false; // one shot (or one volley) before joining the melee
    this.castRetry = 0;
    this.castMarker = null;
    this.castPoseWindup = 1;
    this.spriteHitAge = Infinity;
    this.spriteReleaseAge = Infinity;
    this.spriteApproach = Infinity;
    this.spriteBreachAge = 0;

    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.body = new THREE.Group();
    this.group.add(this.body);
    this.group.scale.setScalar(0.01 * ENEMY_VISUAL_SCALE);
    scene.add(this.group);

    // Lambert 比 Standard（物理光照）便宜很多，平面著色的石頭看起來差不多
    this.mat = new THREE.MeshLambertMaterial({ color: T.color, flatShading: true });
    this.baseColor = new THREE.Color(T.color);
    this.runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...T.rune) });
    const model = modelTemplates.get(this.modelType);
    this.hasBlenderModel = !!model;
    if (isBossType(type)) {
      // BossEnemy mounts its custom rig; leave normal golem body and limbs out.
    } else if (model) {
      const visual = model.clone(true);
      // Preserve the original material for flying rubble; batch model stone and emitters separately.
      this.blenderMat = modelStone.clone();
      visual.traverse((mesh) => {
        if (mesh.isMesh && mesh.material === modelStone) mesh.material = this.blenderMat;
      });
      this.armL = visual.getObjectByName('leftArm');
      this.armR = visual.getObjectByName('rightArm');
      this.legL = visual.getObjectByName('leftLeg');
      this.legR = visual.getObjectByName('rightLeg');
      this.body.add(visual);
    } else {
      const torso = new THREE.Mesh(BODY, this.mat);
      torso.castShadow = true;
      this.body.add(torso, new THREE.Mesh(RUNES, this.runeMat));
      for (const [name, [i, x, y, z]] of Object.entries(LIMBS)) {
        const m = new THREE.Mesh(ROCK[i], this.mat);
        m.position.set(x, y, z);
        m.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
        m.castShadow = true;
        this.body.add(m);
        this[name] = m;
      }
    }
    this.blob = new THREE.Mesh(BLOB_GEO, BLOB_MAT);
    this.blob.position.set(x, 0.03, z);
    this.blob.scale.setScalar(this.visualScale);
    this.blob.visible = blobShadows;
    scene.add(this.blob);

    // 頭上血條
    this.barBg = new THREE.Sprite(BAR_BG);
    this.barFg = new THREE.Sprite(BAR_FG);
    this.barBg.center.set(0.5, 0.5);
    this.barFg.center.set(0, 0.5);
    this.barBg.position.set(0, 3.9, 0);
    this.barFg.position.set(-0.9, 3.9, 0.01);
    this.barBg.scale.set(1.9, 0.2, 1);
    this.barFg.scale.set(1.8, 0.13, 1);
    this.group.add(this.barBg, this.barFg);
    this.barBg.visible = this.barFg.visible = false;

    this.hitFlash = 0;
    this.flashColor = new THREE.Color(1, 1, 1);
    this.frozen = 0;
    this.knock = 0;
    this.knockVel = 0;
    this.lift = 0;
    this.highlight = 0;
    this.state = 'alive'; // alive → (breaching visual hold) → dying → gone
    this.dieTimer = 0;
    this.debris = [];
  }

  get alive() { return this.state === 'alive'; }
  // Artists can draw a contact/finish pose after removal from combat queries.
  get spriteVisible() {
    return this.alive || this.state === 'breaching'
      || (this.state === 'dying' && this.hp <= 0 && this.dieTimer > 2.2 - HIT_POSE && this.spriteHitAge < HIT_POSE);
  }
  get spritePose() {
    if (this.state === 'breaching') return POSES.attack[this.spriteBreachAge < IMPACT_HOLD ? 2 : 3];
    if (this.alive && this.cycle) {
      // BossCycle remains the single clock for all prewarn and launch decisions.
      if (this.cycle.wind) return POSES.special[0];
      if (this.spriteReleaseAge < BOSS_RECOVERY) return POSES.special[this.spriteReleaseAge < .23 ? 1 : 2];
    }
    if (this.alive && this.castWindup !== null) {
      return POSES.attack[this.castWindup < this.castPoseWindup * .53 ? 0 : 1];
    }
    if (this.alive && this.spriteReleaseAge < CAST_RECOVERY) {
      return POSES.attack[this.spriteReleaseAge < IMPACT_HOLD ? 2 : 3];
    }
    if (this.spriteHitAge < HIT_POSE) {
      return POSES.hit[Math.min(3, Math.floor(this.spriteHitAge * 4 / HIT_POSE))];
    }
    if (this.alive && this.spriteApproach < APPROACH_CUE) {
      return POSES.attack[this.spriteApproach > APPROACH_CUE * .46 ? 0 : 1];
    }
    return POSES.walk[walkFrame(this.spriteBossWalk ?? this.walkTime)];
  }

  beginBreach() {
    this.endCast();
    // No targeting, damage repeats, kill credit or loot during this artwork hold.
    this.state = 'breaching';
    this.spriteBreachAge = 0;
    this.barBg.visible = this.barFg.visible = false;
  }
  get center() { return this.group.position.clone().add(new THREE.Vector3(0, 1.9 * this.T.scale, 0)); }
  get visualCenter() {
    const center = this.center;
    center.y = this.group.position.y + (center.y - this.group.position.y) * ENEMY_VISUAL_SCALE;
    return center;
  }

  endCast() {
    if (this.castMarker) this.scene.remove(this.castMarker);
    this.castMarker = null;
    this.castWindup = null;
  }


  hit(dmg, { color = 0xffffff, knock = 1, freeze = 0, lift = 0 } = {}) {
    if (!this.alive) return 0;
    dmg = Math.min(this.hp, dmg);
    this.hp -= dmg;
    // Ticks in a lightning chain can still damage/interrupt, but don't rewind
    // an in-progress sprite. A killing blow gets a final brief hit pose.
    if (dmg > 0 && (this.hp <= 0 || this.spriteHitAge >= HIT_RETRIGGER)) this.spriteHitAge = 0;
    if (dmg > 0 && this.ranged && this.castWindup !== null) {
      this.endCast();
      this.castRetry = .70;
    }

    this.hitFlash = 1;
    this.flashColor.set(color);
    this.knockVel += knock * 6;
    this.pos.z -= knock * 0.25; // 實際被打退一點
    this.frozen = Math.max(this.frozen, freeze);
    this.lift = Math.max(this.lift, lift);
    this.barBg.visible = this.barFg.visible = true;
    return dmg;
  }

  /** 被吸往某點（虛空漩渦） */
  pull(p, k) {
    if (!this.alive) return;
    this.pos.x += (p.x - this.pos.x) * k;
    this.pos.z += (p.z - this.pos.z) * k;
  }

  shatter(dramatic = true) {
    this.endCast();
    this.state = 'dying';
    this.dieTimer = 2.2;
    this.body.visible = false;
    this.blob.visible = false;
    this.barBg.visible = this.barFg.visible = false;
    if(!dramatic) {
      // A barrier breach uses screen-space polygon chips, not stone or kill loot.
      this.dieTimer=.85;
      return;
    }
    const c = this.center;
    this.body.updateWorldMatrix(true, false);
    const organic = this.modelType === 'plant' || (this.modelType === 'wolf' || this.modelType === 'frost-wolf-feral');
    for (const [i, x, y, z] of organic ? [] : DEBRIS) {
      const m = new THREE.Mesh(ROCK[i], this.mat);
      m.position.set(x, y, z).applyMatrix4(this.body.matrixWorld);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.scale.setScalar(this.visualScale);
      this.scene.add(m);
      const v = m.position.clone().sub(c).normalize().multiplyScalar(3 + Math.random() * 3);
      v.y += 3 + Math.random() * 3;
      this.debris.push({ m, v, spin: new THREE.Vector3().randomDirection().multiplyScalar(6) });
    }
    const rune = new THREE.Color(...this.T.rune);
    this.particles.burst(c, 160, {
      colors: this.modelType === 'plant' ? PLANT_FADE : (this.modelType === 'wolf' || this.modelType === 'frost-wolf-feral') ? WOLF_FADE :
        [rune, new THREE.Color(1.5, 1.5, 1.8), new THREE.Color(0.5, 0.5, 0.6)],
      speed: 6, size: 0.45, life: 1.2, drag: 1.5, gravity: 4,
    });
  }

  dispose() {
    this.endCast();
    this.scene.remove(this.group, this.blob);
    for (const d of this.debris) this.scene.remove(d.m);
    this.mat.dispose();
    this.blenderMat?.dispose();
    this.runeMat.dispose();
    this.state = 'gone';
  }

  update(dt, t, poseDt = dt) {
    this.spriteHitAge += poseDt;
    this.spriteReleaseAge += poseDt;
    if (this.state === 'breaching') {
      this.spriteBreachAge += poseDt;
      if (this.spriteBreachAge >= BREACH_POSE) this.shatter(false);
      return;
    }
    if (this.state === 'dying') {
      for (const d of this.debris) {
        d.v.y -= 14 * dt;
        d.m.position.addScaledVector(d.v, dt);
        if (d.m.position.y < 0.2) { d.m.position.y = 0.2; d.v.multiplyScalar(0.5); d.v.y = Math.abs(d.v.y) * 0.3; d.spin.multiplyScalar(0.6); }
        d.m.rotation.x += d.spin.x * dt;
        d.m.rotation.y += d.spin.y * dt;
      }
      this.dieTimer -= dt;
      if (this.dieTimer < 0.6) for (const d of this.debris) d.m.scale.multiplyScalar(Math.max(0, 1 - dt * 4));
      if (this.dieTimer <= 0) this.dispose();
      return;
    }
    const S = this.visualScale;
    const s = this.group.scale.x;
    if (s < S) this.group.scale.setScalar(Math.min(S, s + dt * S * 2));

    const slow = this.frozen > 0 ? 0.15 : 1;
    this.frozen = Math.max(0, this.frozen - dt);
    this.lift = Math.max(0, this.lift - dt * 1.6);

    // 前進：先朝自己的路線 x 靠攏，再往結界走
    const grounded = this.lift <= 0;
    if ((this.modelType === 'wolf' || this.modelType === 'frost-wolf-feral') && !this.ranged && this.speed > 0 && grounded && slow === 1) {
      this.lungeCooldown -= dt;
      if (this.lungeCooldown <= 0 && this.pos.z > -11) {
        this.wolfLunge = .48;
        this.lungeCooldown = 2.85;
      }
    }
    const lunging = this.wolfLunge > 0 && grounded && slow === 1 && this.speed > 0;
    this.wolfLunge = Math.max(0, this.wolfLunge - dt);
    const winding = this.castWindup !== null;
    const pace = lunging ? 1.9 : winding ? 0 : 1;
    if (grounded) {
      const step = this.speed * slow * dt * pace;
      this.pos.z += step;
      this.pos.x += (this.goalX - this.pos.x) * Math.min(1, dt * 0.4 * slow * pace);
    }

    if (poseDt > 0) {
      const advance = grounded && !winding ? this.speed * slow * pace : 0;
      this.spriteApproach = advance > 0 ? (BARRIER_Z - this.pos.z) / advance : Infinity;
    }

    // 走路動畫
    this.walkTime += dt * 4.2 * this.speed * slow * pace;
    const w = this.walkTime;
    const gait = this.T.gait;
    const stepping = Math.abs(Math.sin(w));
    const bob = gait === 'hop' ? stepping ** 2 * .32
      : gait === 'float' ? .28 + .10 * Math.sin(w * .51) : stepping * .12;
    this.body.position.y = bob + (lunging ? Math.sin(Math.PI * (this.wolfLunge / .48)) * .48 : 0);
    this.body.rotation.z = Math.sin(w) * (gait === 'mechanic' ? .028 : .06);
    const stride = Math.sin(w);
    if (this.hasBlenderModel) {
      const leg = gait === 'float' ? .07 : gait === 'hop' ? .27 : .42;
      const arm = winding && gait === 'mechanic' ? 0 : gait === 'float' ? .12 : .26;
      this.armL.rotation.x = -stride * arm;
      this.armR.rotation.x = stride * arm + (winding && gait === 'mechanic' ? -.48 : 0);
      this.legL.rotation.x = stride * leg;
      this.legR.rotation.x = -stride * leg;
    } else if (!isBossType(this.type)) {
      this.armL.position.z = 0.15 + stride * 0.3;
      this.armR.position.z = 0.15 - stride * 0.3;
      this.legL.position.z = -stride * 0.25;
      this.legR.position.z = stride * 0.25;
    }

    // 擊退彈簧（視覺）
    this.knockVel += (-this.knock * 60 - this.knockVel * 9) * dt;
    this.knock += this.knockVel * dt;
    this.group.position.set(this.pos.x, Math.sin(Math.min(1, this.lift) * Math.PI * 0.5) * 1.4, this.pos.z - this.knock * 0.4);
    this.body.rotation.x = -this.knock * .25 + (lunging ? .23 : winding ? -.18 : 0);
    this.blob.visible = blobShadows;
    if (blobShadows) {
      this.blob.position.set(this.pos.x, 0.03, this.pos.z - this.knock * 0.4);
      this.blob.scale.setScalar(s * (1 - Math.min(1, this.lift) * 0.4));
    }

    // 受擊閃光、冰凍、被準心鎖定的提示
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
    const e = this.mat.emissive;
    if (this.frozen > 0) e.setRGB(0.04, 0.14, 0.3);
    else e.setRGB(0.35 * this.highlight, 0.05 * this.highlight, 0.05 * this.highlight);
    if (this.castWindup !== null) e.lerp(RANGED_FX[this.T.ranged].color, .30 + .45 * this.castWindup / this.ranged.windup);
    e.lerp(this.flashColor, this.hitFlash * 0.6);
    this.mat.color.copy(this.frozen > 0 ? FROZEN_COLOR : this.baseColor);
    if (this.blenderMat) {
      this.blenderMat.emissive.copy(e);
      if (this.frozen > 0) this.blenderMat.color.copy(FROZEN_COLOR);
      else this.blenderMat.color.copy(this.variantTint);
    }

    this.barFg.scale.x = 1.8 * (this.hp / this.maxHp);
    if (this.hp <= 0) this.shatter();
  }
}

const BOSS_AMBER = new THREE.Color(2.7, 1.3, .24);
const BOSS_RAGE = new THREE.Color(2.9, .38, .09);
class BossEnemy extends Enemy {
  constructor(scene, particles, type, x, z) {
    super(scene, particles, type, x, z);
    this.cycle = new BossCycle(z, type);
    this.tint = type === 'boss_forest' ? new THREE.Color(.47, 2.2, 1.7) :
      type === 'boss_volcano' ? BOSS_RAGE :
      type === 'boss_frost' || type === 'boss_storm' || type === 'boss_eclipse' ? new THREE.Color(...this.T.rune) : BOSS_AMBER;
    this.radius = 2.1;
    this.bossVisual = buildBossVisual(type);
    this.body.add(this.bossVisual.visual);
    this.barFg.position.y = this.barBg.position.y = ['boss', 'boss_frost', 'boss_storm', 'boss_eclipse'].includes(type) ? 5.95 : 5.2;
    this.nextChargeParticles = 0;
    this.spriteBossWalk = this.phase;
  }
  get center() { return this.group.position.clone().add(new THREE.Vector3(0, 2.62, .45)); }
  hit(n, opts = {}) {
    const z = this.pos.z;
    const dealt = super.hit(n, { ...opts, knock: (opts.knock ?? 1) * .21, freeze: 0, lift: 0 });
    this.pos.z = z;
    this.cycle.takeHit(dealt);
    return dealt;
  }
  pull() {} // 不會被漩渦拖離首領站位；仍承受法術傷害。
  updateBoss(dt, time, active) {
    const live = this.alive && this.hp > 0;
    const attack = active && live ? this.cycle.step(dt, this.hp / this.maxHp) : null;
    if (active) this.spriteBossWalk += Math.abs(this.cycle.z - this.pos.z) * 4.2 + dt * .55;
    this.pos.z = this.cycle.z;
    super.update(dt, time, active ? dt : 0);
    if (!this.alive) return null;
    if (attack) this.spriteReleaseAge = 0;
    const wind = this.cycle.wind;
    const heat = wind ? Math.min(1, wind.time / wind.windup) : 0;
    const floating = this.cycle.rage ? 1.65 : 1.25;
    this.body.position.y = .14 + .14 * Math.sin(time * floating * 2);
    this.body.rotation.x += .065 * Math.sin(time * floating);
    this.body.rotation.z = .035 * Math.cos(time * floating);
    const { parts } = this.bossVisual;
    for (const [name, dir] of [['ARM_L',-1],['ARM_R',1]]) {
      const p = parts[name];
      if (!p) continue;
      p.node.rotation.x = p.rx - heat * .70;
      p.node.rotation.z = p.rz + dir * (.09 * Math.sin(time * 2) + .20 * heat);
    }
    if (parts.CROWN) parts.CROWN.node.rotation.z = parts.CROWN.rz + .22 * Math.sin(time * floating);
    if (parts.CORE) parts.CORE.node.scale.copy(parts.CORE.scale).multiplyScalar(1 + .10 * Math.sin(time * 5) + .31 * heat);
    // Keep the cast warning on the boss itself, not as a permanent floor diagram.
    const tint = this.tint;
    if (active && wind && time >= this.nextChargeParticles) {
      this.nextChargeParticles = time + .29;
      this.particles.burst(this.center, 10, { color: tint, speed: 1.15, up: .46, size: .21 + .17 * heat, life: .5 });
    }
    return attack;
  }
}

/** 管理所有敵人與出怪節奏 */
export class EnemyManager {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.list = [];
    this.running = false;
    this.elapsed = 0;
    this.spawnTimer = 0;
    this.onKill = null;   // (enemy) => {}
    this.onBreach = null; // (enemy, impact) => {}
    this.rangedShots = [];
    this.castTeamRest = 0;

    this.introduced = new Set();
    this.stage = 1;
    this.boss = null;
    this.bossPhase = false;
    this.bossWaves = [];
  }

  get alive() { return this.list.filter((e) => e.alive); }

  start(stage = 1) {
    this.clear();
    this.stage = STAGES[stage] ? stage : 1;
    this.running = true;
    this.elapsed = 0;
    this.spawnTimer = 0.5;
    this.introduced.clear();
  }

  stop() { this.running = false; }

  clear() {
    for (const e of this.list) e.dispose();
    this.list = [];
    for (const shot of this.rangedShots) this.scene.remove(shot.mesh);
    this.rangedShots = [];
    this.castTeamRest = 0;
    this.boss = null;
    this.bossPhase = false;
    this.bossWaves = [];
  }

  spawn(type, x, z) {
    x ??= (Math.random() - 0.5) * 14;
    if (Math.abs(Math.abs(x) - 3.8) < 1) x += x > 0 ? 1.2 : -1.2; // 避開遠方石柱
    z ??= SPAWN_Z[0] + Math.random() * (SPAWN_Z[1] - SPAWN_Z[0]);
    const e = isBossType(type) ? new BossEnemy(this.scene, this.particles, type, x, z) : new Enemy(this.scene, this.particles, type, x, z);
    this.list.push(e);
    this.particles.burst(new THREE.Vector3(x, 0.3, z), 60, {
      color: new THREE.Color(...ENEMY_TYPES[type].rune), speed: 2.5, up: 2.5, size: 0.35, life: 0.9, drag: 1,
    });
    return e;
  }

  summonBoss() {
    if (this.bossPhase) return this.boss;
    this.bossPhase = true;
    this.boss = this.spawn(STAGES[this.stage].boss, 0, -14.2);
    return this.boss;
  }

  launchBossWave(boss, attack) {
    const count = attack.waves;
    for (let i=0; i<count; i++) this.bossWaves.push({
      source: boss, z: boss.pos.z + .6, wait: i * .26, trail: 0,
      damage: i === 0 ? attack.damage - (count === 2 ? 8 : 0) : 8,
      color: boss.tint, visualAge: 0, visualFrame: 0, visualStarted: false,
    });
  }

  updateBossWaves(dt) {
    this.bossWaves = this.bossWaves.filter(w => {
      if (!w.source.alive || w.source.hp <= 0) return false;
      w.wait -= dt;
      if (w.wait > 0) return true;
      if (w.visualStarted) w.visualAge += dt;
      w.visualStarted = true;
      w.visualFrame = Math.min(7, Math.floor(w.visualAge / .0625));
      w.z = Math.min(BARRIER_Z, w.z + dt * 11.5);
      w.trail -= dt;
      if (w.trail <= 0) {
        w.trail = .062;
        for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) this.particles.burst(
          new THREE.Vector3(x, .24, w.z), 3,
          { color:w.color, speed:1.15, up:1.0, size:.36, life:.4, gravity:.2 },
        );
      }
      if (w.z < BARRIER_Z) return true;
      this.onBreach?.(w.source, { kind:'boss', pos:new THREE.Vector3(0,.4,BARRIER_Z), damage:w.damage });
      return false;
    });
  }

  /** 出怪節奏：時間越久越快、越多、越強 */
  director(dt) {
    this.elapsed += dt;
    this.spawnTimer -= dt;
    const t = this.elapsed;
    const maxAlive = Math.min(3 + Math.floor(t / 20), 10);
    if (this.spawnTimer > 0) return;
    let n = 0;
    for (const e of this.list) if (e.alive) n++;
    if (n >= maxAlive) return;
    const pace = STAGE_PACING[this.stage];
    this.spawnTimer = Math.max(pace.minSpawn, pace.spawn - t * .025);
    const [front, special, elite, visitor] = STAGES[this.stage].enemies;
    const r = Math.random();
    let type = front;
    if (t >= 8 && !this.introduced.has(special)) type = special;
    else if (t >= 19 && visitor && !this.introduced.has(visitor)) type = visitor;
    else if (t >= 26 && !this.introduced.has(elite)) type = elite;
    else if (t >= 26 && r < Math.min(.30, .11 + (t - 26) / 350)) type = elite;
    else if (t >= 10 && r > .66) type = special;
    else if (t >= 19 && visitor && r > .45) type = visitor;
    this.introduced.add(type);
    this.spawn(type);
  }

  /** Nearby ranged units telegraph with a colored anchor above their core.
   * One enemy at a time charges or fires. A hit interrupts charging; freeze,
   * lift or killing the caster dispels any linked projectiles already in flight.
   */
  updateRanged(e, dt, t) {
    const config = e.ranged;
    const pace = STAGE_PACING[this.stage];
    const windup = pace.aim + (e.T.ranged === 'automaton' ? .10 : 0);
    if (e.castDone || e.pos.z < config.range || e.pos.z >= BARRIER_Z - 1.15) {
      if (e.castWindup !== null) e.endCast();
      return;
    }
    e.castRetry = Math.max(0, e.castRetry - dt);
    if (e.frozen > 0 || e.lift > 0 || e.hitFlash > .78) {
      if (e.castWindup !== null) e.endCast();
      e.castRetry = Math.max(e.castRetry, .24);
      return;
    }
    const fx = RANGED_FX[e.T.ranged];
    if (e.castWindup === null) {
      if (e.castRetry > 0 || this.castTeamRest > 0 || this.rangedShots.length ||
        this.list.some(other => other !== e && other.alive && other.castWindup !== null)) return;
      e.castWindup = 0;
      e.castPoseWindup = windup;
      e.castMarker = new THREE.Mesh(RANGED_WINDUP_GEO, fx.mat);
      this.scene.add(e.castMarker);
      this.particles.burst(e.center, 18, { color: fx.color, speed: 2.3, up: .8, size: .15, life: .65 });
    }
    e.castWindup += dt;
    const charge = Math.min(1, e.castWindup / windup);
    e.castMarker.position.copy(e.visualCenter);
    e.castMarker.position.y += .67 * e.visualScale;
    e.castMarker.position.z += .39;
    e.castMarker.rotation.z = t * 5;
    e.castMarker.scale.setScalar(.82 + .4 * charge + .08 * Math.sin(t * 19));
    if (e.castWindup < windup) return;

    const from = e.center.add(new THREE.Vector3(0, .26, .44));
    const impactX = THREE.MathUtils.clamp(e.goalX * .7, -4.0, 4.0);
    for (let i = 0; i < config.count; i++) {
      const lane = i - (config.count - 1) * .5;
      const to = new THREE.Vector3(THREE.MathUtils.clamp(impactX + lane * config.spread, -4.8, 4.8), .42, BARRIER_Z);
      const mesh = new THREE.Mesh(fx.geometry, fx.mat);
      mesh.position.copy(from);
      mesh.lookAt(to);
      mesh.visible = i === 0;
      this.scene.add(mesh);
      this.rangedShots.push({
        mesh, from, to, source: e, config, color: fx.color, damage: config.damage / config.count,
        time: -i * config.gap, duration: Math.max(.68, from.distanceTo(to) / config.speed), trail: 0,
      });
    }
    e.castDone = true;
    e.endCast();
    e.spriteReleaseAge = 0;
    this.castTeamRest = pace.volleyRest;
  }

  updateRangedShots(dt) {
    this.castTeamRest = Math.max(0, this.castTeamRest - dt);
    this.rangedShots = this.rangedShots.filter(shot => {
      const source = shot.source;
      if (!source.alive || source.hp <= 0 || source.frozen > 0 || source.lift > 0) {
        this.scene.remove(shot.mesh);
        this.particles.burst(shot.mesh.position, 7, { color: shot.color, speed: 1.8, size: .13, life: .28 });
        return false;
      }
      shot.time += dt;
      if (shot.time < 0) return true;
      const p = Math.min(1, shot.time / shot.duration);
      shot.mesh.visible = true;
      shot.mesh.position.copy(shot.from).lerp(shot.to, p);
      shot.mesh.position.y += Math.sin(p * Math.PI) * shot.config.arc;
      shot.trail -= dt;
      if (shot.trail <= 0 && p < 1) {
        shot.trail = .08;
        this.particles.burst(shot.mesh.position, 3, { color: shot.color, speed: .58, size: .14, life: .32 });
      }
      if (p < 1) return true;
      this.scene.remove(shot.mesh);
      this.particles.burst(shot.to, 17, { color: shot.color, speed: 2.6, size: .2, life: .42 });
      if (this.running) this.onBreach?.(source, { kind: source.T.ranged === 'bramble' ? 'thorn' : 'ranged', pos: shot.to, damage: shot.damage });
      return false;
    });
  }

  /** 水平距離在 r（加上敵人自身半徑）內的活著的敵人 */
  inRadius(p, r) {
    return this.list.filter((e) => e.alive && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) <= r + e.radius);
  }

  nearest(p, maxDist = Infinity, exclude = []) {
    let best = null, bd = maxDist;
    for (const e of this.list) {
      if (!e.alive || exclude.includes(e)) continue;
      const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.radius;
      if (d <= bd) { bd = d; best = e; }
    }
    return best;
  }

  /** 準心範圍內的敵人亮紅光 */
  setHighlight(p, r) {
    const glow = 0.6 + Math.sin(performance.now() / 90) * 0.4;
    for (const e of this.list) {
      e.highlight = p && e.alive && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) <= r + e.radius ? glow : 0;
    }
  }

  update(dt, t) {
    if (this.running) {
      if (!this.bossPhase) this.director(dt);
      this.updateRangedShots(dt);
      this.updateBossWaves(dt);
    } else if (this.bossWaves.length) {
      this.bossWaves = [];
    } // New ranged shots and their cast timers pause; clear() removes both on stage change.
    let gone = false;
    for (const e of this.list) {
      const wasAlive = e.alive;
      if (isBossType(e.type)) {
        const attack = e.updateBoss(dt, t, this.running);
        if (attack && e.alive) this.launchBossWave(e, attack);
      } else if (!this.running && e.alive) {
        // 暫停時原地待機（不前進）
        const keep = e.speed;
        e.speed = 0;
        e.update(dt, t, 0);
        e.speed = keep;
      } else e.update(dt, t, this.running ? dt : 0);
      if (this.running && e.alive && e.hp > 0 && e.ranged) this.updateRanged(e, dt, t);
      if (e.alive && e.pos.z >= BARRIER_Z) {
        e.beginBreach();
        this.onBreach?.(e, { kind: 'breach', pos: e.pos });
      } else if (wasAlive && e.state === 'dying' && e.hp <= 0) {
        this.onKill?.(e);
      }
      if (e.state === 'gone') gone = true;
    }
    if (gone) this.list = this.list.filter((e) => e.state !== 'gone');
  }
}
