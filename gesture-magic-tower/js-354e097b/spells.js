import { BASE_CRIT_CHANCE, MAX_CRIT_CHANCE, CRIT_MULTIPLIER } from './critical-stats.js';
import { SPELL_ELEMENTS, getEnemyElement, getElementMultiplier } from './elements.js';
// 六種魔法：從施法手發出、打在準心位置，範圍內的敵人受傷；集氣滿會放出強化版
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCircleTexture } from './scene.js';

// radius：普通版的作用半徑（準心大小也用這個）；強化版大約 ×1.5
export const SPELLS = {
  open:    { element: SPELL_ELEMENTS.open, name: '烈焰流星', charged: '天墜隕星雨', hand: '✋', gesture: '五指張開', key: '1', color: '#ff8a3d', radius: 2.2 },
  point:   { element: SPELL_ELEMENTS.point, name: '雷霆之矛', charged: '萬雷天牢',   hand: '☝️', gesture: '伸出食指', key: '2', color: '#9fc9ff', radius: 2.4 },
  victory: { element: SPELL_ELEMENTS.victory, name: '霜晶飛刃', charged: '絕對零度',   hand: '✌️', gesture: '比 V',     key: '3', color: '#7fefff', radius: 2.0 },
  horns:   { element: SPELL_ELEMENTS.horns, name: '虛空漩渦', charged: '奇點崩壞',   hand: '🤘', gesture: '食指＋小指', key: '4', color: '#c06bff', radius: 3.0 },
  thumbs:  { element: SPELL_ELEMENTS.thumbs, name: '聖光審判', charged: '天穹聖域',   hand: '👍', gesture: '比讚',     key: '5', color: '#ffd45c', radius: 1.9 },
  fist:    { element: SPELL_ELEMENTS.fist, name: '裂地岩槍', charged: '大地崩界',   hand: '✊', gesture: '握拳',     key: '6', color: '#e0a060', radius: 2.0 },
};
export const CHARGED_RADIUS = 1.5;

const C = (r, g, b) => new THREE.Color(r, g, b);
const rand = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 共用幾何
const SEG_GEO = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0);
const SPHERE = new THREE.SphereGeometry(1, 24, 16);
const RING = new THREE.TorusGeometry(1, 0.06, 8, 64);
const SHARD = new THREE.ConeGeometry(0.11, 1, 6).rotateX(Math.PI / 2); // 尖端朝 +z
const SPIKE = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);    // 底部在 y=0
const PLANE = new THREE.PlaneGeometry(1, 1);
const PILLAR = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0);

const TEX = {};
const circleTex = (seed, sides) => Object.hasOwn(TEX, seed) ? TEX[seed] : (TEX[seed] = makeCircleTexture(seed, sides));
// 法術會用到的魔法陣貼圖：開場一次做好（第一次施法才畫 512px 的 canvas 再上傳，手機上會卡）
const CIRCLES = [[3, 6], [5, 8], [11, 12]];

const BOLT_MAX = 1600; // 一組閃電最多幾段
const _dir = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4();

const spellArt = new Map();
const groundedArt = new Set(['victory', 'fist']);
let spellPreload;
export function preloadSpellArt() {
  if (spellPreload) return spellPreload;
  const loader = new GLTFLoader();
  spellPreload = Promise.all(Object.keys(SPELLS).map(async (id) => {
    try {
      const { scene } = await loader.loadAsync(new URL(`../art/spells/${id}.glb`, import.meta.url).href);
      scene.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(scene);
      const extent = bounds.getSize(V());
      const max = Math.max(extent.x, extent.y, extent.z);
      if (!Number.isFinite(max) || max < .001) throw new Error('Invalid spell art bounds');
      const center = bounds.getCenter(V());
      if (groundedArt.has(id)) center.y = bounds.min.y;
      const normalized = new THREE.Group(), asset = new THREE.Group();
      asset.scale.setScalar(1 / max);
      asset.position.copy(center.multiplyScalar(-1 / max));
      scene.traverse((node) => {
        if (!node.isMesh) return;
        for (const material of [].concat(node.material)) material.userData.shared = true;
      });
      asset.add(scene);
      normalized.add(asset);
      spellArt.set(id, normalized);
    } catch (err) {
      console.warn('Using fallback spell effect:', id, err);
    }
  }));
  return spellPreload;
}

const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

export { BASE_CRIT_CHANCE as CRIT_CHANCE, CRIT_MULTIPLIER };

export class SpellCaster {
  /** hooks: { damage(pos, n, color, { critical, showCritical, weakness, showWeakness, weaknessMultiplier, attackElement, enemyElement }), flash(color, strength), sfx(name) } */
  constructor(world, hooks) {
    this.w = world;
    this.scene = world.scene;
    this.p = world.particles;
    this.enemies = world.enemies;
    this.hooks = hooks;
    this.critRandom = hooks.critRandom ?? Math.random;
    this.fx = [];
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 1, flatShading: true });
    this.rockMat.userData.shared = true;
    this.boltPool = [];
    this.activeBoltSets = 0;
    this.reportedEffectErrors = new Set();
    this.chargeElapsed = 0;
    this.mods = { damage: 1, area: 1, critChance: BASE_CRIT_CHANCE, elementBonus: {} };
  }

  get effectQuality() { return this.w.effectQuality ?? this.w.quality; }

  setModifiers({ damage = 1, area = 1, critChance = BASE_CRIT_CHANCE, elementBonus = {} } = {}) {
    this.mods.damage = Number.isFinite(damage) ? Math.max(1, damage) : 1;
    this.mods.area = Number.isFinite(area) ? Math.max(1, area) : 1;
    this.mods.critChance = Number.isFinite(critChance) ? Math.min(MAX_CRIT_CHANCE, Math.max(0, critChance)) : BASE_CRIT_CHANCE;
    this.mods.elementBonus=Object.fromEntries(Object.values(SPELL_ELEMENTS).flatMap(element=>{
      const bonus=elementBonus?.[element];
      return Number.isFinite(bonus)&&bonus>0?[[element,Math.min(.24,bonus)]]:[];
    }));
  }

  art(id) {
    return spellArt.get(id)?.clone(true) ?? null;
  }

  /**
   * 預先編譯 shader：把每種法術會用到的材質組合各放一個在場景外，讓 renderer 先編譯好。
   * 不做的話，每招第一次施放時會卡 20~30ms。
   */
  prewarm() {
    const g = new THREE.Group();
    const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
    const withMap = glowMat(C(1, 1, 1));
    withMap.map = circleTex(3, 6);
    const mats = [
      glowMat(C(1, 1, 1)), withMap, this.rockMat,
      new THREE.MeshBasicMaterial({ color: 0x000000 }),
      new THREE.MeshStandardMaterial({ color: 0xdff6ff, emissive: C(0.3, 0.8, 1.4), roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xcff0ff, emissive: C(0.1, 0.35, 0.7), transparent: true, opacity: 0.85, roughness: 0.1, flatShading: true }),
    ];
    for (const m of mats) mk(SPHERE, m);
    for (const asset of spellArt.values()) g.add(asset.clone(true));
    mk(SPIKE, this.rockMat).castShadow = true;
    // 魔法陣貼圖先畫好、先上傳到 GPU
    for (const [seed, sides] of CIRCLES) {
      const tex = circleTex(seed, sides);
      if (tex) this.w.renderer.initTexture(tex);
    }
    // 閃電的實例化網格：先做一組放回池子，順便讓它的 shader 一起編譯
    const bolts = this.makeBoltSet();
    bolts.core.count = bolts.glow.count = 1;
    g.add(bolts.core, bolts.glow);
    g.position.set(0, -50, 0); // 在地板下，看不到
    this.scene.add(g);
    this.boltPool.push(bolts);
    // 不要 dispose：材質一被釋放，Three.js 也會把對應的 shader 刪掉，就白編譯了
    this.warmMats = mats;
    // main.js 會在 world.precompile() 之後呼叫這個把它們移出場景
    return () => {
      this.scene.remove(g);
      g.remove(bolts.core, bolts.glow);
      bolts.core.count = bolts.glow.count = 0;
    };
  }

  /** 註冊一個每幀更新的效果；fn(dt, elapsed) 回傳 false 代表結束 */
  add(fn) { this.fx.push({ fn, t: 0 }); }
  later(sec, fn) { this.add((dt, t) => (t >= sec ? (fn(), false) : true)); }

  update(dt) {
    // 更新過程中新加入的效果（例如爆炸時產生的衝擊波）先放到新陣列，避免被丟掉
    const list = this.fx;
    this.fx = [];
    const keep = [];
    for (const f of list) {
      f.t += dt;
      try {
        if (f.fn(dt, f.t) !== false) keep.push(f);
      } catch (error) {
        // A broken effect must not drop the other effects' cleanup or prevent
        // the frame from rendering. Report it instead of throwing every frame.
        this.reportEffectError('scheduled spell effect', error);
      }
    }
    this.fx = keep.concat(this.fx);
  }

  reportEffectError(name, error) {
    const key = name + ':' + (error?.message ?? error);
    if (this.reportedEffectErrors.has(key)) return;
    if (this.reportedEffectErrors.size < 24) {
      this.reportedEffectErrors.add(key);
      console.warn('Skipping ' + name + '.', error);
    }
  }

  // ── 傷害 ──
  hitEnemy(e, n, opts = {}, critByTarget = null) {
    if (!e?.alive) return 0;
    // Reuse the roll for a continuous spell's ticks and finisher. Each enemy is independent.
    let outcome = critByTarget?.get(e);
    if (!outcome) {
      outcome = { critical: this.critRandom() < this.mods.critChance, shown: false, weaknessShown: false };
      critByTarget?.set(e, outcome);
    }
    const { critical } = outcome;
    const attackElement = opts.element ?? 'neutral';
    const enemyElement = getEnemyElement(e.type);
    const weaknessMultiplier = getElementMultiplier(attackElement, e.type);
    const weakness = weaknessMultiplier > 1;
    // Health loss and the boss’s interrupt meter both receive full multiplied
    // damage. Only the floating number is rounded for display.
    const damage = Math.round(n * rand(0.9, 1.1)) * this.mods.damage
      * (critical ? CRIT_MULTIPLIER : 1) * weaknessMultiplier * (1 + (this.mods.elementBonus[attackElement] ?? 0));
    const dealt = e.hit(damage, opts);
    if (dealt > 0) {
      const showCritical = critical && !outcome.shown;
      const showWeakness = weakness && !outcome.weaknessShown;
      outcome.shown = true;
      outcome.weaknessShown ||= weakness;
      try {
        this.hooks.damage((e.visualCenter ?? e.center).add(V(rand(-0.5, 0.5), rand(0, 0.8), 0.5)),
          Math.max(1, Math.round(dealt)), opts.text ?? '#fff',
          { critical, showCritical, weakness, showWeakness, weaknessMultiplier,
            multiplier: weaknessMultiplier, attackElement, enemyElement });
      } catch (error) {
        this.reportEffectError('damage feedback', error);
      }
    }
    return dealt;
  }

  /** 範圍傷害；skip：已經被這招打過的敵人（避免同一招重複打） */
  hitArea(center, radius, n, opts = {}, skip = null, critByTarget = null) {
    const hit = this.enemies.inRadius(center, radius).filter((e) => !skip?.has(e));
    for (const e of hit) { this.hitEnemy(e, n, opts, critByTarget); skip?.add(e); }
    return hit;
  }

  remove(...objs) {
    for (const o of objs) {
      this.scene.remove(o);
      o.traverse?.((c) => {
        if (!c.material || c.userData.shared) return;
        for (const mat of [].concat(c.material)) if (!mat.userData.shared) mat.dispose();
      });
    }
  }

  /**
   * origin：施法手的位置（鏡頭前）
   * target：準心在地上的位置
   * charged：集氣滿的強化版
   * focusedEnemy：自動鎖定的魔偶（連鎖閃電第一個目標）
   */
  cast(id, origin, target, charged = false, focusedEnemy = null) {
    const s = SPELLS[id];
    if (!s) return;
    const col = new THREE.Color(s.color);
    try { this.castCircle(origin, col, charged ? 1.3 : 1); }
    catch (error) { this.reportEffectError('cast mark', error); }
    try { this.targetMark(target, col, s.radius * (charged ? CHARGED_RADIUS : 1) * this.mods.area); }
    catch (error) { this.reportEffectError('target mark', error); }
    this.hooks.sfx(charged ? 'combo' : 'cast');
    if (charged) {
      this.hooks.flash(s.color, 0.2);
      this.w.addShake(0.25);
    }
    this[id]({ origin: origin.clone(), target: V(target.x, 0, target.z), charged, focusedEnemy });
  }

  /** 集氣中：魔力往手的位置聚集；可施放後更旺 */
  charge(origin, colorHex, progress, ready, dt=1/30) {
    this.chargeElapsed += dt;
    if (this.chargeElapsed < .032) return;
    this.chargeElapsed = 0;
    const col = new THREE.Color(colorHex).multiplyScalar(ready ? 2.6 : 1.6);
    const n = ready ? (this.effectQuality === 'high' ? 4 : 2) : 1;
    for (let i = 0; i < n; i++) {
      const off = new THREE.Vector3().randomDirection().multiplyScalar(0.45 + Math.random() * 0.35 + progress * 0.3);
      this.p.emit({ pos: origin.clone().add(off), vel: off.multiplyScalar(-2.4), color: col, size: ready ? 0.16 : 0.1, size1: 0.02, life: 0.4 });
    }
  }

  castCircle(origin, color, scale = 1) {
    const tex = circleTex(3, 6);
    if (!tex) return;
    const m = new THREE.Mesh(PLANE, glowMat(color.clone().multiplyScalar(1.3)));
    m.material.map = tex;
    m.position.copy(origin);
    m.lookAt(this.w.camera.position);
    this.scene.add(m);
    this.add((dt, t) => {
      const k = Math.min(1, t / 0.18);
      m.scale.setScalar((0.1 + k * 0.45) * scale);
      m.rotateZ(dt * 3);
      m.material.opacity = 0.8 * (t < 0.3 ? 1 : Math.max(0, 1 - (t - 0.3) / 0.5));
      if (t > 0.8) { this.remove(m); return false; }
    });
  }

  /** 落點地面上的魔法陣（提示打擊範圍） */
  targetMark(p, color, radius) {
    const tex = circleTex(5, 8);
    if (!tex) return;
    const m = new THREE.Mesh(PLANE, glowMat(color.clone().multiplyScalar(1.4), 0.9));
    m.material.map = tex;
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.06, p.z);
    this.scene.add(m);
    this.add((dt, t) => {
      m.scale.setScalar(radius * 2 * Math.min(1, t / 0.15));
      m.rotateZ(dt * 1.5);
      m.material.opacity = 0.9 * Math.max(0, 1 - Math.max(0, t - 0.5) / 0.4);
      if (t > 0.9) { this.remove(m); return false; }
    });
  }

  shockwave(pos, color, maxScale = 6, dur = 0.5, flat = true) {
    const r = new THREE.Mesh(RING, glowMat(color));
    r.position.copy(pos);
    if (flat) r.rotation.x = Math.PI / 2;
    else r.lookAt(this.w.camera.position);
    this.scene.add(r);
    this.add((dt, t) => {
      const k = t / dur;
      r.scale.setScalar(0.3 + k * maxScale);
      r.material.opacity = Math.max(0, 1 - k);
      if (k >= 1) { this.remove(r); return false; }
    });
  }

  flashLight(pos, color, intensity, dur = 0.4, distance = 14) {
    const l = this.w.lights.get(color, intensity, distance);
    if (!l) return;
    l.position.copy(pos);
    this.add((dt, t) => {
      l.intensity = intensity * Math.max(0, 1 - t / dur);
      if (t >= dur) { this.w.lights.release(l); return false; }
    });
  }

  // ───────────── ✋ 烈焰流星 ─────────────
  open({ origin, target, charged }) {
    const R = SPELLS.open.radius * this.mods.area;
    this.meteor(origin, target.clone().setY(0.6), charged ? 1.3 : 1, charged ? 60 : 45, true, R * (charged ? 1.2 : 1));
    if (!charged) return;
    // 強化：準心周圍降下隕石雨
    for (let i = 0; i < 10; i++) {
      this.later(0.3 + i * 0.12, () => {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R * CHARGED_RADIUS;
        const tgt = V(target.x + Math.cos(a) * r, 0.4, target.z + Math.sin(a) * r);
        const from = tgt.clone().add(V(rand(-5, 5), 15, rand(-8, -3)));
        this.meteor(from, tgt, 1.2, 22, false, 1.6 * this.mods.area, true);
      });
    }
  }

  /** 一顆火球從 origin 飛到 target 爆炸 */
  meteor(origin, target, scale = 1, dmg = 45, arc = true, radius = 2.2, small = false) {
    const art = this.art('open');
    const core = new THREE.Group();
    if (art) { art.scale.setScalar(2.9); core.add(art); }
    else core.add(new THREE.Mesh(SPHERE, glowMat(C(4, 1.6, 0.4))));
    core.scale.setScalar(0.28 * scale);
    const halo = new THREE.Mesh(SPHERE, glowMat(C(2, 0.5, 0.1), art ? 0.13 : 0.35));
    halo.scale.setScalar(art ? 1.8 : 2.1);
    core.add(halo);
    const light = this.w.lights.get(0xff7a2a, 10, 9);
    if (light) light.userData.follow = core;
    core.position.copy(origin);
    this.scene.add(core);
    if (!small) this.hooks.sfx('whoosh');

    const dist = origin.distanceTo(target);
    const ctrl = origin.clone().lerp(target, 0.5).add(V(0, arc ? 1.2 + dist * 0.08 : 0, 0));
    const dur = arc ? 0.4 + dist * 0.025 : 0.5;
    const fireCols = [C(3, 1.2, 0.2), C(3, 2, 0.5), C(2.5, 0.5, 0.1), C(1.5, 0.3, 0.05)];
    const pos = new THREE.Vector3();
    this.add((dt, t) => {
      const k = Math.min(1, t / dur);
      const a = origin.clone().lerp(ctrl, k), b = ctrl.clone().lerp(target, k);
      pos.copy(a.lerp(b, k));
      core.position.copy(pos);
      if (art) { art.rotation.x += dt * 3.1; art.rotation.z += dt * 3.7; }
      core.scale.setScalar((0.28 + Math.sin(t * 40) * 0.03) * scale);
      for (let i = 0; i < 10; i++) {
        this.p.emit({
          pos: pos.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.15)),
          vel: new THREE.Vector3().randomDirection().multiplyScalar(0.8).add(V(0, 0.6, 0)),
          color: fireCols[(Math.random() * 4) | 0], size: rand(0.35, 0.65) * scale, size1: 0.03, life: rand(0.25, 0.5), drag: 1,
        });
      }
      if (k >= 1) {
        this.remove(core);
        this.w.lights.release(light);
        this.explodeFire(target, scale, dmg, radius, small);
        return false;
      }
    });
  }

  explodeFire(at, scale, dmg, radius, small) {
    const cols = [C(3, 1.3, 0.2), C(3, 2.2, 0.6), C(2.4, 0.5, 0.08), C(1.8, 0.25, 0.05)];
    this.p.burst(at, small ? 140 : 320, { colors: cols, speed: 7 * Math.sqrt(scale), size: 0.7, size1: 0.05, life: 0.8, drag: 3, up: 1 });
    this.p.burst(at, small ? 25 : 60, { colors: [C(3, 2, 0.6)], speed: 10, size: 0.18, life: 1.4, drag: 0.6, gravity: 9 });
    this.shockwave(at, C(3, 1.2, 0.3), radius * 2.5, 0.5, false);
    this.shockwave(V(at.x, 0.1, at.z), C(2, 0.6, 0.1), radius * 1.1, 0.6);
    this.flashLight(at.clone().add(V(0, 1, 1)), 0xff8a3d, small ? 30 : 60, 0.5);
    this.w.addShake(small ? 0.25 : 0.6);
    if (!small) this.hooks.flash('#ff7a2a', 0.15);
    this.hooks.sfx('boom');
    this.hitArea(at, radius, dmg, { element: SPELL_ELEMENTS.open, color: 0xff6a1a, knock: small ? 0.5 : 1.2, text: '#ffb070' });
  }

  // ───────────── ☝️ 雷霆之矛：鎖定準心附近的敵人，並連鎖到旁邊的敵人 ─────────────
  boltPoints(a, b, rough, detail=5) {
    let pts = [a.clone(), b.clone()];
    let off = a.distanceTo(b) * rough;
    for (let d = 0; d < detail; d++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const mid = pts[i].clone().lerp(pts[i + 1], 0.5).add(new THREE.Vector3().randomDirection().multiplyScalar(off * Math.random()));
        out.push(mid, pts[i + 1]);
      }
      pts = out;
      off *= 0.55;
    }
    return pts;
  }

  /**
   * 閃電用的實例化網格（核心＋外光各一個）。
   * 一道閃電有上百段，以前每段一個 Mesh、每 0.06 秒整批重建；萬雷天牢連鎖 6 隻時一次上千個物件，
   * 手機會直接卡住。改成每次施法借一組 InstancedMesh，只改每段的矩陣，固定 2 個 draw call。
   */
  takeBolts(color, glowColor) {
    // Extra concurrent casts still apply all damage/chain targets. They only
    // skip this expensive second layer of beam meshes until a set frees up.
    if (this.activeBoltSets >= (this.effectQuality === 'high' ? 5 : 3)) return null;
    const b = this.boltPool.pop() ?? this.makeBoltSet();
    this.activeBoltSets++;
    b.core.material.color.copy(color);
    b.glow.material.color.copy(glowColor);
    b.core.count = b.glow.count = 0;
    this.scene.add(b.core, b.glow);
    return b;
  }

  makeBoltSet() {
    const mk = (opacity) => {
      const m = new THREE.InstancedMesh(SEG_GEO, glowMat(C(1, 1, 1), opacity), BOLT_MAX);
      m.material.userData.shared = true; // 會重複使用，remove() 時不要釋放
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      return m;
    };
    return { core: mk(1), glow: mk(0.25) };
  }

  releaseBolts(b) {
    if (!b) return;
    this.activeBoltSets = Math.max(0, this.activeBoltSets - 1);
    this.scene.remove(b.core, b.glow);
    if (this.boltPool.length < 3) this.boltPool.push(b);
    else for (const m of [b.core, b.glow]) { m.dispose(); m.material.dispose(); }
  }

  /** 把一道 a→b 的閃電（含兩條分岔）寫進實例化網格 */
  addBolt(B, a, b, rough, radius) {
    const detail = this.effectQuality === 'high' ? 5 : this.effectQuality === 'medium' ? 4 : 3;
    const pts = this.boltPoints(a, b, Math.min(rough, 2.5 / Math.max(1, a.distanceTo(b)) + rough * 0.5), detail);
    const seg = (m, p0, p1, r) => {
      if (m.count >= BOLT_MAX) return;
      _dir.subVectors(p1, p0);
      const len = _dir.length();
      _q.setFromUnitVectors(UP, _dir.normalize());
      _s.set(r, len, r);
      _m4.compose(p0, _q, _s);
      m.setMatrixAt(m.count++, _m4);
    };
    for (let i = 0; i < pts.length - 1; i++) {
      seg(B.core, pts[i], pts[i + 1], radius);
      seg(B.glow, pts[i], pts[i + 1], radius * 3.5);
    }
    for (let k = 0; k < detail - 3; k++) {
      const i = 2 + ((Math.random() * (pts.length - 4)) | 0);
      const end = pts[i].clone().add(new THREE.Vector3().randomDirection().multiplyScalar(rand(0.6, 1.4)));
      const bp = this.boltPoints(pts[i], end, 0.3, detail - 1);
      for (let j = 0; j < bp.length - 1; j += 2) seg(B.core, bp[j], bp[Math.min(j + 2, bp.length - 1)], radius * 0.5);
    }
    B.core.instanceMatrix.needsUpdate = B.glow.instanceMatrix.needsUpdate = true;
  }

  point({ origin, target, charged, focusedEnemy }) {
    const R = SPELLS.point.radius * (charged ? CHARGED_RADIUS : 1) * this.mods.area;
    const maxChain = charged ? 6 : 3;
    // 鎖定：準心範圍內最近的敵人，再依序連鎖到 5 公尺內最近的敵人
    const chain = [];
    let cur = focusedEnemy?.alive ? focusedEnemy : this.enemies.nearest(target, R);
    while (cur && chain.length < maxChain) {
      chain.push(cur);
      cur = this.enemies.nearest(cur.pos, 5 * this.mods.area, chain);
    }
    const last = chain.map((e) => e.center);
    const ground = target.clone().setY(0.2);
    const DUR = charged ? 1.0 : 0.5, TICKS = charged ? 6 : 3;
    const core = C(2, 2.4, 3.6), glow = C(0.4, 0.6, 2.2);
    const B = this.takeBolts(core, glow);
    const spear = this.art('point');
    if (spear) {
      spear.position.copy(origin);
      spear.scale.setScalar(charged ? 2.1 : 1.55);
      this.scene.add(spear);
    }
    const critByTarget = new WeakMap();
    let next = 0, ticks = 0;
    const light = this.w.lights.get(0x9fc9ff, 0, 16, 1.4);
    this.hooks.sfx('zap');
    this.hooks.flash('#cfe0ff', charged ? 0.35 : 0.2);
    this.w.addShake(charged ? 0.7 : 0.4);

    this.add((dt, t) => {
      if (spear?.parent) {
        const tip = chain[0]?.alive ? chain[0].center : last[0] ?? ground;
        const k = Math.min(1, t / 0.28);
        spear.position.copy(origin).lerp(tip, k);
        const aim = tip.clone().sub(origin);
        if (aim.lengthSq() > 1e-6) spear.quaternion.setFromUnitVectors(UP, aim.normalize());
        if (k >= 1) this.remove(spear);
      }
      if (t >= next && t < DUR) {
        // 敵人還活著就跟著他的位置
        const pts = chain.map((e, i) => (e.alive ? (last[i] = e.center) : last[i]));
        const first = pts[0] ?? ground;
        if (B) {
          B.core.count = B.glow.count = 0;
          this.addBolt(B, origin, first, 0.16, charged ? 0.035 : 0.028);
          for (let i = 1; i < pts.length; i++) this.addBolt(B, pts[i - 1], pts[i], 0.2, 0.022);
          if (charged) for (const p of pts.length ? pts : [ground]) this.addBolt(B, p.clone().add(V(rand(-1, 1), 12, -2)), p, 0.12, 0.04);
        }
        next = t + 0.06;
        for (const p of pts.length ? pts : [ground]) this.p.burst(p, 25, { colors: [C(2, 2.5, 4), C(1, 1.5, 4), C(3, 3, 3)], speed: 7, size: 0.2, life: 0.35, drag: 3 });
        if (light) {
          light.position.copy(first).add(V(0, 0.5, 1));
          light.intensity = rand(15, 35) * (charged ? 1.5 : 1);
        }
        if (ticks < TICKS && t >= ticks * (DUR / (TICKS + 0.2))) {
          ticks++;
          chain.forEach((e, i) => this.hitEnemy(e, (charged ? 16 : 14) * (i === 0 ? 1 : 0.75), { element: SPELL_ELEMENTS.point, color: 0x88bbff, knock: 0.3, text: '#bfe0ff' }, critByTarget));
        }
      }
      if (t >= DUR) {
        this.releaseBolts(B);
        this.w.lights.release(light);
        const p0 = last[0] ?? ground;
        this.shockwave(V(p0.x, 0.1, p0.z), C(1, 1.5, 4), charged ? 7 : 3.5, 0.4);
        if (charged) {
          for (const p of last) this.p.burst(p, 120, { colors: [C(2, 2.5, 4), C(3, 3, 3)], speed: 9, size: 0.3, life: 0.6, drag: 2.5 });
          chain.forEach((e) => this.hitEnemy(e, 25, { element: SPELL_ELEMENTS.point, color: 0x88bbff, knock: 1, text: '#bfe0ff' }, critByTarget));
          this.hooks.sfx('boom');
          this.w.addShake(0.5);
        }
        return false;
      }
    });
  }

  // ───────────── ✌️ 霜晶飛刃：冰刃散射在準心周圍，冰凍敵人 ─────────────
  victory({ origin, target, charged }) {
    const N = charged ? 16 : 8;
    const spread = SPELLS.victory.radius * (charged ? CHARGED_RADIUS : 1) * 0.8 * this.mods.area;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xdff6ff, emissive: C(0.3, 0.8, 1.4), emissiveIntensity: 1.2,
      roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, flatShading: true,
    });
    let landed = 0;
    this.hooks.sfx('ice');
    for (let i = 0; i < N; i++) {
      const detail = (i === 0 || (charged && i === 8)) ? this.art('victory') : null;
      const s = detail ? new THREE.Group() : new THREE.Mesh(SHARD, mat);
      if (detail) {
        detail.rotation.x = Math.PI / 2;
        detail.position.z = -.30;
        detail.scale.setScalar(.9);
        s.add(detail);
      }
      s.userData.shared = true;
      s.scale.set(1.3, 1.3, 1.1);
      s.position.copy(origin);
      s.visible = false;
      this.scene.add(s);
      const a = (i / N) * Math.PI * 2 + rand(-0.3, 0.3), r = Math.sqrt(Math.random()) * spread;
      const hitP = V(target.x + Math.cos(a) * r, rand(0.5, 1.5), target.z + Math.sin(a) * r);
      const lateral = ((i % 7) / 6 - 0.5) * 5;
      const ctrl = origin.clone().lerp(hitP, 0.45).add(V(lateral, rand(0.5, 2), 0));
      const delay = i * (charged ? 0.035 : 0.05), dur = 0.35 + origin.distanceTo(hitP) * 0.012;
      const prev = origin.clone();
      this.add((dt, t) => {
        const k = (t - delay) / dur;
        if (k < 0) return;
        s.visible = true;
        const kk = Math.min(1, k);
        const p = origin.clone().lerp(ctrl, kk).lerp(ctrl.clone().lerp(hitP, kk), kk);
        prev.copy(s.position);
        s.position.copy(p);
        if (p.distanceToSquared(prev) > 1e-6) s.lookAt(p.clone().add(p.clone().sub(prev)));
        s.rotateZ(dt * 12);
        this.p.emit({ pos: p.clone(), vel: new THREE.Vector3().randomDirection().multiplyScalar(0.3), color: C(0.8, 2, 3), size: 0.25, size1: 0, life: 0.3 });
        if (kk >= 1) {
          this.remove(s);
          this.p.burst(hitP, 30, { colors: [C(2, 3, 3.5), C(0.6, 1.8, 3)], speed: 4, size: 0.25, life: 0.6, drag: 2.5, gravity: 5 });
          this.hitArea(hitP, this.mods.area, charged ? 12 : 11, { element: SPELL_ELEMENTS.victory, color: 0x88e6ff, knock: 0.25, freeze: charged ? 5 : 3, text: '#aef4ff' });
          if (++landed === N) { this.iceCluster(target, charged); mat.dispose(); }
          return false;
        }
      });
    }
  }

  iceCluster(center, big = false) {
    const S = big ? 1.6 : 1, HOLD = big ? 2.6 : 1.6;
    const R = SPELLS.victory.radius * (big ? CHARGED_RADIUS : 1) * this.mods.area;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xcff0ff, emissive: C(0.1, 0.35, 0.7), emissiveIntensity: 1,
      transparent: true, opacity: 0.85, roughness: 0.1, flatShading: true,
    });
    const crystals = [];
    const centerCluster = this.art('victory');
    if (centerCluster) {
      centerCluster.position.copy(center);
      centerCluster.scale.setScalar(.01);
      this.scene.add(centerCluster);
    }
    const n = big ? 16 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
      const r = rand(0.3, 1) * R;
      const m = new THREE.Mesh(SPIKE, mat);
      m.position.set(center.x + Math.cos(a) * r, 0, center.z + Math.sin(a) * r);
      m.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      m.userData.h = rand(0.8, 2) * S;
      m.userData.w = rand(0.15, 0.3) * S;
      m.scale.setScalar(0.01);
      this.scene.add(m);
      crystals.push(m);
    }
    this.w.addShake(big ? 0.6 : 0.25);
    this.flashLight(center.clone().add(V(0, 1, 1)), 0x88e6ff, big ? 40 : 20, 1.2);
    this.hitArea(center, R, big ? 30 : 10, { element: SPELL_ELEMENTS.victory, color: 0x88e6ff, freeze: big ? 5 : 3, text: '#aef4ff' });
    if (big) {
      this.hooks.flash('#bff4ff', 0.25);
      this.shockwave(V(center.x, 0.1, center.z), C(1, 2.4, 3), R * 1.2, 0.8);
    }
    let broke = false;
    this.add((dt, t) => {
      const grow = Math.min(1, t / 0.18);
      const shrink = t > HOLD ? Math.max(0, 1 - (t - HOLD) / 0.25) : 1;
      if (centerCluster) centerCluster.scale.setScalar((big ? 3.1 : 2.25) * grow * Math.max(.005, shrink));
      for (const m of crystals) m.scale.set(m.userData.w * grow * shrink, m.userData.h * grow * shrink, m.userData.w * grow * shrink);
      if (t > HOLD && !broke) {
        broke = true;
        for (const m of crystals) this.p.burst(m.position.clone().add(V(0, 0.6, 0)), 10, { colors: [C(2, 3, 3.5)], speed: 3, size: 0.2, life: 0.7, gravity: 6 });
        this.hooks.sfx('shatter');
        this.hitArea(center, R, big ? 30 : 12, { element: SPELL_ELEMENTS.victory, color: 0x88e6ff, knock: 0.6, text: '#aef4ff' });
      }
      if (t > HOLD + 0.25) { this.remove(...crystals, ...(centerCluster ? [centerCluster] : [])); mat.dispose(); return false; }
    });
  }

  // ───────────── 🤘 虛空漩渦：把範圍內的敵人吸到中心，最後爆裂 ─────────────
  horns({ target, charged }) {
    const S = charged ? 1.5 : 1;
    const R = SPELLS.horns.radius * S * this.mods.area;
    const c = target.clone().setY(1.2);
    const hole = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0x000000 }));
    const rim = new THREE.Mesh(SPHERE, glowMat(C(1.2, 0.2, 2.2), 0.5));
    rim.scale.setScalar(1.15);
    const spiral = this.art('horns');
    if (spiral) {
      spiral.scale.setScalar(4.5);
      hole.add(spiral);
      rim.material.opacity = 0.26;
    }
    hole.add(rim);
    hole.position.copy(c);
    hole.scale.setScalar(0.01);
    const rings = (spiral ? [0] : [0, 1, 2]).map((i) => {
      const r = new THREE.Mesh(RING, glowMat(C(1.5, 0.3, 2.8), 0.9));
      r.position.copy(c);
      r.rotation.set(Math.PI / 2 + rand(-0.6, 0.6), rand(-0.6, 0.6), 0);
      r.userData.spin = (i % 2 ? 1 : -1) * rand(3, 6);
      this.scene.add(r);
      return r;
    });
    this.scene.add(hole);
    const light = this.w.lights.get(0xa040ff, 25, 12);
    light?.position.copy(c).add(V(0, 0, 1));
    this.hooks.sfx('void');
    const cols = [C(1.6, 0.3, 2.8), C(0.8, 0.1, 2), C(2.4, 0.8, 2.8)];
    const DUR = charged ? 2.2 : 1.5;
    const critByTarget = new WeakMap();
    let nextTick = 0.2, done = false;
    this.add((dt, t) => {
      if (t < DUR) {
        const k = Math.min(1, t / 0.4);
        if (spiral) { spiral.rotation.y -= dt * 3.9; spiral.rotation.x = .22 + .15 * Math.sin(t * 2); }
        hole.scale.setScalar((0.7 * k + Math.sin(t * 20) * 0.03) * S);
        rings.forEach((r, i) => { r.rotateZ(dt * r.userData.spin); r.scale.setScalar((1.2 + i * 0.45) * k * S); });
        for (let i = 0; i < (charged ? 22 : 14); i++) {
          const a = Math.random() * Math.PI * 2, rr = rand(0.7, 1.2) * R;
          const p = c.clone().add(V(Math.cos(a) * rr, rand(-1.2, 1.2), Math.sin(a) * rr));
          const life = rand(0.35, 0.6);
          const vel = c.clone().sub(p).divideScalar(life).add(V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.5));
          this.p.emit({ pos: p, vel, color: cols[(Math.random() * 3) | 0], size: rand(0.15, 0.35), size1: 0.02, life });
        }
        // 吸引
        for (const e of this.enemies.inRadius(target, R * 1.3)) e.pull(target, Math.min(1, dt * (charged ? 2.2 : 1.6)));
        if (t >= nextTick) {
          nextTick += 0.28;
          this.hitArea(target, R, charged ? 8 : 6, { element: SPELL_ELEMENTS.horns, color: 0x9030ff, knock: 0, text: '#d9a6ff' }, null, critByTarget);
          this.w.addShake(charged ? 0.15 : 0.08);
        }
        return;
      }
      const k = (t - DUR) / 0.15;
      hole.scale.setScalar(Math.max(0.01, 0.7 * S * (1 - k)));
      rings.forEach((r) => r.scale.multiplyScalar(0.8));
      if (k >= 1 && !done) {
        done = true;
        this.remove(hole, ...rings);
        this.w.lights.release(light);
        this.p.burst(c, charged ? 600 : 360, { colors: cols, speed: 8 * S, size: 0.5, size1: 0.02, life: 0.9, drag: 2.5 });
        this.shockwave(c, C(1.6, 0.3, 2.8), R * 2.2, 0.6, false);
        this.shockwave(V(c.x, 0.1, c.z), C(1, 0.2, 2), R * 1.2, 0.8);
        this.flashLight(c, 0xb060ff, charged ? 110 : 70, 0.6);
        this.w.addShake(charged ? 1 : 0.7);
        this.hooks.flash('#a040ff', charged ? 0.3 : 0.18);
        this.hooks.sfx('boom');
        this.hitArea(target, R, charged ? 75 : 35, { element: SPELL_ELEMENTS.horns, color: 0xb050ff, knock: charged ? 2 : 1.3, text: '#e2b8ff' }, null, critByTarget);
        return false;
      }
    });
  }

  // ───────────── 👍 聖光審判：預兆後光柱落下，範圍小但傷害高 ─────────────
  thumbs({ target, charged }) {
    if (!charged) { this.holyPillar(target, { width: 1.6, strike: 0.6, dmg: 60, size: 4.2 }); return; }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 4;
      const p = target.clone().add(V(Math.cos(a) * 3 * this.mods.area, 0, Math.sin(a) * 2.4 * this.mods.area));
      this.holyPillar(p, { width: 1.0, strike: 0.35 + i * 0.1, dmg: 30, size: 2.4, sky: false, quiet: true });
    }
    this.holyPillar(target, { width: 2.6, strike: 1.1, dmg: 110, size: 7, hold: 1.2 });
  }

  holyPillar(g, { width = 1.6, strike = 0.6, dmg = 60, size = 4.2, sky: hasSky = true, quiet = false, hold = 0.9 } = {}) {
    const gold = C(2.6, 1.9, 0.6);
    const makeCircle = (y, sz) => {
      const m = new THREE.Mesh(PLANE, glowMat(gold));
      m.material.map = circleTex(11, 12);
      m.visible = !!m.material.map;
      m.rotation.x = -Math.PI / 2;
      m.position.set(g.x, y, g.z);
      m.userData.size = sz;
      m.scale.setScalar(0.01);
      this.scene.add(m);
      return m;
    };
    const ground = makeCircle(0.05, size), sky = makeCircle(9, size * 0.85);
    sky.visible = hasSky && !!sky.material.map;
    const big = width > 2; // 強化版的巨大光柱：降低亮度，避免整個畫面變白、看不到敵人
    const pillar = new THREE.Mesh(PILLAR, glowMat(C(2.4, 1.8, 0.7), big ? 0.2 : 0.55));
    const inner = new THREE.Mesh(PILLAR, glowMat(big ? C(2, 1.6, 0.9) : C(4, 3.6, 2.6), big ? 0.35 : 0.9));
    pillar.add(inner);
    inner.scale.set(0.4, 1, 0.4);
    pillar.position.set(g.x, 0, g.z);
    pillar.scale.set(0.01, 9, 0.01);
    pillar.visible = false;
    this.scene.add(pillar);
    if (!quiet) this.hooks.sfx('holy');
    let struck = false;
    const END = strike + hold + 0.45;
    const R = width * 1.15 * this.mods.area;
    const crest = quiet ? null : this.art('thumbs');
    if (crest) {
      crest.position.set(g.x, 0.8, g.z);
      crest.scale.setScalar(.01);
      this.scene.add(crest);
    }
    this.add((dt, t) => {
      const k = Math.min(1, t / 0.35);
      for (const c of [ground, sky]) {
        c.scale.setScalar(c.userData.size * k);
        c.rotateZ(dt * (c === sky ? -1.5 : 1.5));
        c.material.opacity = t > END - 0.4 ? Math.max(0, 1 - (t - (END - 0.4)) / 0.4) : 1;
      }
      if (crest) {
        const grow = Math.max(.01, Math.min(1, t / strike));
        const fall = Math.max(.01, Math.min(1, (END - t) / .65));
        crest.position.y = 2.7 + (t >= strike ? Math.min(1, (t - strike) * 4) : 0);
        crest.scale.setScalar((big ? 4.2 : 2.3) * grow * fall);
        crest.rotation.y = Math.sin(t * 5) * .32;
      }
      if (t < strike) {
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * size * 0.43;
          this.p.emit({ pos: V(g.x + Math.cos(a) * r, 0.1, g.z + Math.sin(a) * r), vel: V(0, rand(1, 3), 0), color: gold, size: 0.18, life: 0.8 });
        }
        return;
      }
      if (!struck) {
        struck = true;
        pillar.visible = true;
        this.w.addShake(quiet ? 0.2 : width > 2 ? 1.1 : 0.6);
        if (!quiet) this.hooks.flash('#fff0b0', big ? 0.12 : 0.22);
        this.hooks.sfx('boom');
        this.flashLight(g.clone().add(V(0, 2, 1.5)), 0xffd060, quiet ? 25 : big ? 45 : 80, 1.0, 18);
        this.shockwave(V(g.x, 0.1, g.z), gold, R * 1.6, 0.6);
        this.p.burst(g.clone().add(V(0, 1.5, 0)), quiet ? 60 : big ? 160 : 180, { colors: [gold, C(3, 3, 2.5)], speed: 6, size: 0.35, life: 1, drag: 2, up: 3 });
        this.hitArea(g, R, dmg, { element: SPELL_ELEMENTS.thumbs, color: 0xffe080, knock: quiet ? 0.2 : 0.6, text: '#ffe590' });
      }
      const pt = t - strike;
      const w = pt < 0.1 ? (pt / 0.1) * width : Math.max(0, width * (1 - (pt - 0.1) / hold));
      pillar.scale.set(w, 9, w);
      for (let i = 0; i < (quiet ? 2 : 6); i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * w;
        this.p.emit({ pos: V(g.x + Math.cos(a) * r, rand(0, 2), g.z + Math.sin(a) * r), vel: V(0, rand(3, 7), 0), color: C(3, 2.6, 1.2), size: 0.22, life: 0.7 });
      }
      if (t > END) { this.remove(ground, sky, pillar, ...(crest ? [crest] : [])); return false; }
    });
  }

  // ───────────── ✊ 裂地岩槍：岩槍沿地面一路竄到準心，沿途的敵人也會被刺 ─────────────
  fist({ origin, target, charged }) {
    const dust = [C(0.9, 0.65, 0.4), C(0.6, 0.45, 0.3), C(1.6, 0.9, 0.4)];
    const R = SPELLS.fist.radius * (charged ? CHARGED_RADIUS : 1) * this.mods.area;
    const hitOnce = new Set();
    this.hooks.sfx('rumble');
    const start = V(THREE.MathUtils.clamp(origin.x * 2, -4, 4), 0, 0.3);
    const lines = charged ? [-2.2, 0, 2.2] : [0];
    let longest = 0;
    for (const dx of lines) {
      const end = target.clone().add(V(dx * 0.6, 0, 0));
      const s0 = start.clone().add(V(dx, 0, 0));
      const dist = s0.distanceTo(end);
      const N = THREE.MathUtils.clamp(Math.round(dist / 1.1), 4, 16);
      longest = Math.max(longest, N);
      for (let i = 0; i < N; i++) {
        const k = i / N;
        const pos = s0.clone().lerp(end, k);
        pos.x += rand(-0.35, 0.35);
        this.later(i * 0.05, () => {
          if (this.effectQuality === 'high' || i % 2 === 0) this.spike(pos, rand(0.28, 0.42) + k * 0.15, rand(1.1, 1.8) + k * 0.8, rand(-0.35, 0.35));
          this.p.burst(pos.clone().add(V(0, 0.2, 0)), 16, { colors: dust, speed: 3, up: 2, size: 0.35, life: 0.7, drag: 2, gravity: 6 });
          this.hitArea(pos, 0.8 * this.mods.area, 12, { element: SPELL_ELEMENTS.fist, color: 0xc07030, knock: 0.3, lift: 0.4, text: '#ffc080' }, hitOnce);
          this.w.addShake(0.06);
        });
      }
    }
    this.later(longest * 0.05 + 0.05, () => {
      const S = charged ? 1.4 : 1;
      this.spike(target.clone(), 0.9 * S, 3.6 * S, 0, charged ? 1.4 : 1, 0, true);
      const ring = charged ? this.effectQuality === 'high' ? [[9, R * .5],[13, R * .9]] : [[5, R * .5],[7, R * .9]] : [[6, R * .75]];
      for (const [n, rr] of ring) {
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2;
          this.spike(target.clone().add(V(Math.cos(a) * rr, 0, Math.sin(a) * rr)), 0.4 * S, rand(1.6, 2.6) * S, Math.cos(a) * 0.4, charged ? 1.4 : 1, Math.sin(a) * 0.4);
        }
      }
      this.p.burst(target.clone().add(V(0, 0.4, 0)), charged ? 280 : 150, { colors: dust, speed: 6 * S, up: 3, size: 0.5, life: 1.1, drag: 1.8, gravity: 7 });
      this.shockwave(V(target.x, 0.1, target.z), C(1.6, 0.8, 0.3), R * 1.3, 0.6);
      this.w.addShake(charged ? 1 : 0.7);
      this.hooks.flash('#e0a060', charged ? 0.25 : 0.12);
      this.hooks.sfx('boom');
      this.hitArea(target, R, charged ? 85 : 42, { element: SPELL_ELEMENTS.fist, color: 0xc07030, knock: 0.5, lift: charged ? 1.8 : 1, text: '#ffc080' });
    });
  }

  spike(pos, radius, height, tiltZ = 0, hold = 0.8, tiltX = 0, hero = false) {
    const detail = hero ? this.art('fist') : null;
    const m = detail ?? new THREE.Mesh(SPIKE, this.rockMat);
    m.userData.shared = true;
    m.castShadow = hero && this.effectQuality === 'high';
    m.position.copy(pos);
    m.rotation.set(tiltX, Math.random() * Math.PI, tiltZ);
    m.scale.set(radius * (detail ? 1.9 : 1), height, radius * (detail ? 1.9 : 1));
    m.position.y = -height;
    this.scene.add(m);
    this.add((dt, t) => {
      if (t < 0.12) m.position.y = -height + (t / 0.12) * height * 1.05;
      else if (t < 0.12 + hold) m.position.y = height * 0.05 - height * 0.05 * Math.min(1, (t - 0.12) / 0.1);
      else m.position.y = -((t - 0.12 - hold) / 0.45) * height;
      if (t > 0.12 + hold + 0.45) { this.remove(m); return false; }
    });
  }
}
