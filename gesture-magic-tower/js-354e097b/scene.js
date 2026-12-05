// 3D 場景：原野（白天→黃昏→夜晚）、石像魔偶（目標）、後製泛光、鏡頭震動
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Particles } from './particles.js';
import { EnemyManager, BARRIER_Z, setBlobShadows } from './enemies.js';
import { STAGE_SCENERY } from './stage-scenery.js';
import { ScenerySpriteLayer } from './scenery-webgl.js';
import { MonsterSpriteLayer, publishMonsterSpriteEvidence } from './monster-sprites.js';

import { loadStageImage, loadStagePanorama } from './stage-art.js';

function makeArtTexture(image=null) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  if(image) texture.needsUpdate=true;
  return texture;
}

const PLANT_COLORS = [0xfaFFF5, 0xffdec4, 0x8da4ca].map((color) => new THREE.Color(color));

/** 用 canvas 畫一張魔法陣貼圖（白色，靠材質上色） */
export function makeCircleTexture(seed = 1, sides = 6) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.translate(S / 2, S / 2);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.shadowColor = '#fff';
  g.shadowBlur = 10;
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  ring(240, 6); ring(222, 2); ring(150, 4); ring(70, 3);
  // 多邊形星
  g.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2 + k * Math.PI / sides;
      const x = Math.cos(a) * 222, y = Math.sin(a) * 222;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  // 外圈符文（隨機筆畫，非任何現存文字）
  const n = 28;
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate((i / n) * Math.PI * 2);
    g.translate(0, -186);
    g.lineWidth = 2.5;
    g.beginPath();
    const strokes = 2 + ((rnd() * 3) | 0);
    for (let k = 0; k < strokes; k++) {
      g.moveTo((rnd() - 0.5) * 18, (rnd() - 0.5) * 24);
      g.lineTo((rnd() - 0.5) * 18, (rnd() - 0.5) * 24);
    }
    g.stroke();
    if (rnd() > 0.6) { g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  // 內圈小圓
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    g.lineWidth = 2;
    g.beginPath(); g.arc(Math.cos(a) * 110, Math.sin(a) * 110, 18, 0, Math.PI * 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 固定數量的動態點光源。法術借用、用完歸還。
 * Three.js 在「場景裡的光源數量」改變時，所有有打光的材質都要重新編譯 shader，
 * 每次施法新增／移除光源就會卡一下；改成一開始就放好、只調亮度，就不會重新編譯。
 */
export class LightPool {
  constructor(scene, n = 3) {
    this.lights = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.5);
      l.userData.free = true;
      scene.add(l);
      this.lights.push(l);
    }
  }

  /** 借一盞燈；都在用就回傳 null（效果照常，只是沒有打光） */
  get(color, intensity, distance = 10, decay = 1.5) {
    const l = this.lights.find((x) => x.userData.free);
    if (!l) return null;
    l.userData.free = false;
    l.userData.follow = null;
    l.color.set(color);
    l.intensity = intensity;
    l.distance = distance;
    l.decay = decay;
    return l;
  }

  release(l) {
    if (!l) return;
    l.intensity = 0;
    l.userData.free = true;
    l.userData.follow = null;
  }

  update() {
    for (const l of this.lights) l.userData.follow?.getWorldPosition(l.position);
  }
}

/**
 * 畫質等級：解析度、陰影、泛光後製、粒子密度、草叢／花的數量。
 * 「低」不走後製（泛光要畫十幾次全螢幕，是手機上最吃 GPU 的部分），直接畫到螢幕。
 */
export const QUALITY = {
  high: { pixelRatio: 1.5, shadows: true, bloom: true, particles: 1, decor: 1 },
  // 中：不畫即時陰影（每幀要把樹、石頭、魔偶再畫一次），魔偶腳下改用圓形影子
  medium: { pixelRatio: 1, shadows: false, bloom: true, particles: 0.75, decor: 0.6 },
  low: { pixelRatio: 0.75, shadows: false, bloom: false, particles: 0.5, decor: 0.3 },
};

const MOBILE_LIMIT = {
  low: { ratio: .75, pixels: 650000 },
  medium: { ratio: 1.35, pixels: 1000000 },
  high: { ratio: 1.65, pixels: 1350000 },
};

/** Limit actual backing pixels as well as DPR (especially on large phones/tablets). */
export function renderPixelRatio(width, height, {
  mobile = false, quality = 'low', dpr = 1, maxTextureSize = Infinity, warmingRatio = Infinity,
} = {}) {
  const w = Math.max(1,width), h = Math.max(1,height);
  const limits = mobile ? MOBILE_LIMIT[quality] ?? MOBILE_LIMIT.low
    : { ratio: (QUALITY[quality] ?? QUALITY.low).pixelRatio, pixels: 2300000 };
  return Math.min(dpr || 1, limits.ratio, warmingRatio,
    Math.sqrt(limits.pixels / (w * h)), maxTextureSize / Math.max(w,h));
}

/** Auto mode never jumps to High. It falls back only after sustained slow
 * windows and may try returning to Balanced once after a long healthy run.
 * A fast flash / first spell hitch won't reallocate the main draw buffer. */
export class MobileQualityMonitor {
  constructor() { this.reset(); }
  reset() {
    this.recovered = false;
    this.resetWindow(2);
  }
  resetWindow(quiet) {
    this.quiet = quiet;
    this.frames = this.seconds = this.slow = this.good = 0;
    this.average = null;
  }
  sample(dt, quality) {
    if (!(dt > 0 && dt < .5)) return null;
    if (this.quiet > 0) { this.quiet = Math.max(0,this.quiet-dt); return null; }
    this.frames++;
    this.seconds += dt;
    if (this.seconds < 1.5) return null;
    const fps = this.frames / this.seconds;
    this.frames = this.seconds = 0;
    this.average = this.average === null ? fps : this.average * .57 + fps * .43;

    if (quality === 'low') {
      if (this.recovered) return null;
      this.good = fps >= 54 && this.average >= 51 ? this.good + 1 : 0;
      if (this.good < 10) return null;
      this.recovered = true;
      this.resetWindow(4);
      return 'medium';
    }

    this.slow = fps < 22 || (fps < 29.5 && this.average < 31) ? this.slow + 1 : 0;
    if (this.slow < 2) return null;
    this.resetWindow(4);
    return quality === 'high' && fps >= 22 ? 'medium' : 'low';
  }
}


/** 固定種子的亂數：每次開場景長得都一樣 */
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 雲：幾團柔邊白圓疊起來 */
function makeCloudTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const r = rng(seed);
  for (let i = 0; i < 14; i++) {
    const x = 40 + r() * 176, y = 58 + (r() - 0.3) * 34, rad = 18 + r() * 30;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,.85)');
    grd.addColorStop(0.6, 'rgba(255,255,255,.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 時段：0＝白天原野、1＝黃昏、2＝夜晚，中間的值是兩個時段之間的過渡。
 * 只改顏色、亮度、光的方向這些數值，不增減光源也不換材質，換時段時不會重新編譯 shader。
 */
const TOD_KEYS = [
  { horizon: 0xd6e9f5, top: 0x4a8ad8, glow: 0x000000, fogNear: 30, fogFar: 115, hemiSky: 0xd8ecff, hemiGround: 0x8a9c63, hemi: 1.55,
    sun: 0xfff0d6, sunI: 2.65, sunX: -7, sunY: 15, sunZ: 17, cloud: 0xf7f7f7, cloudA: 0.85, mtn: 0xffffff, bloom: 0.92, sunDisk: 0, moon: 0, stars: 0 },
  { horizon: 0xf6b585, top: 0x3d4f92, glow: 0xff7038, fogNear: 26, fogFar: 108, hemiSky: 0xffd6b8, hemiGround: 0x93866a, hemi: 1.48,
    sun: 0xffa868, sunI: 2.25, sunX: -16, sunY: 8, sunZ: 2, cloud: 0xffb48e, cloudA: 0.85, mtn: 0xdba8a2, bloom: 0.88, sunDisk: 1, moon: 0, stars: 0 },
  { horizon: 0x2a3a66, top: 0x060b22, glow: 0x000000, fogNear: 22, fogFar: 100, hemiSky: 0x8aa0e0, hemiGround: 0x545f78, hemi: 1.40,
    sun: 0xb8ccff, sunI: 1.22, sunX: 8, sunY: 16, sunZ: 12, cloud: 0x3c4874, cloudA: 0.5, mtn: 0x4c5c86, bloom: 0.78, sunDisk: 0, moon: 1, stars: 1 },
];
const TOD_COLORS = ['horizon', 'top', 'glow', 'hemiSky', 'hemiGround', 'sun', 'cloud', 'mtn'];
const TOD = {}; // 每個屬性 → [白天, 黃昏, 夜晚]
for (const k of Object.keys(TOD_KEYS[0])) {
  TOD[k] = TOD_KEYS.map((o) => (TOD_COLORS.includes(k) ? new THREE.Color(o[k]) : o[k]));
}
const todNum = (a, p) => (p <= 1 ? a[0] + (a[1] - a[0]) * p : a[1] + (a[2] - a[1]) * (p - 1));
const todCol = (a, p, out) => (p <= 1 ? out.lerpColors(a[0], a[1], p) : out.lerpColors(a[1], a[2], p - 1));
const SUNSET_DIR = new THREE.Vector2(-0.57, -0.82); // 黃昏時夕陽在玩家左前方（看得到的方向）
const TOD_SPEED = 0.1; // 時段過渡速度：每 10 秒換一個時段
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color(), _v = new THREE.Vector3();
const _pPos = new THREE.Vector3(), _pVel = new THREE.Vector3();
const POLLEN = new THREE.Color(1.3, 1.2, 0.6), FIREFLY = new THREE.Color(0.52, 1.5, 1.28);
const STAGE_EMBER = new THREE.Color(2.3, .63, .17);
const UPPER_MOTES = [
  {rate:12, color:new THREE.Color(.72,1.2,1.75), rise:-.78, drift:.58, size:.09},
  {rate:8, color:new THREE.Color(1.5,1.13,2.25), rise:.32, drift:1.5, size:.11},
  {rate:7, color:new THREE.Color(1.92,1.08,.45), rise:.28, drift:.45, size:.13},
];

/** 太陽／月亮：亮的圓心＋柔邊光暈（白色，靠材質上色） */
function makeOrbTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.16, 'rgba(255,255,255,1)');
  grd.addColorStop(0.22, 'rgba(255,255,255,.45)');
  grd.addColorStop(0.5, 'rgba(255,255,255,.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(container, { mobile = false } = {}) {
    this.container = container;
    this.mobile = mobile;
    this.quality = null;
    // Avoid choosing a high-power device on phones just to draw the menu.
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: mobile ? 'low-power' : 'high-performance' });
    this.bloomUnavailable = mobile || !renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float');
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.horizon = new THREE.Color(0xd6e9f5);
    scene.background = this.horizon.clone();
    scene.fog = new THREE.Fog(this.horizon, 30, 115);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    this.camBase = new THREE.Vector3(0, 3.4, 6.5);
    this.camLook = new THREE.Vector3(0, 0.6, -6);
    camera.position.copy(this.camBase);
    camera.lookAt(this.camLook);
    this.camera = camera;
    this.monsterSprites = new MonsterSpriteLayer(renderer,scene);
    this.shake = 0;

    this.composer = null;
    this.bloom = null;
    this.useComposer = false;
    this.bloomVerified = false;

    this.particles = new Particles(scene);
    this.stage = 1;
    this.stageBackdrops = new Map();
    this.buildMeadow();
    this.tod = 0;        // 目前時段（0 白天、1 黃昏、2 夜晚）
    this.todTarget = 0;  // 要過渡到的時段；每秒前進 TOD_SPEED
    this.todApplied = -1;
    this.setStage(1);
    this.lights = new LightPool(scene, 3);
    this.enemies = new EnemyManager(scene, this.particles);
    this.buildBarrier();
    this.buildReticle();
    this.aim = new THREE.Vector3(0, 0, -8);

    this.setQuality(mobile ? 'medium' : 'high');
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
  }

  /** 共用戰場及分關環境：維持鏡頭、敵人路徑與可視戰鬥區。 */
  buildMeadow() {
    const { scene } = this;
    const r = rng(2024);
    const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);

    // 星星（夜晚才淡入）
    const starN = 420, starPos = new Float32Array(starN * 3), starCol = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const v = new THREE.Vector3(r() * 2 - 1, r(), r() * 2 - 1);
      v.y = 0.06 + v.y * 0.94;
      v.normalize().multiplyScalar(170);
      starPos.set([v.x, v.y, v.z - 8], i * 3);
      const b = 0.45 + r() * 0.75;
      starCol.set([b, b, b * (1 + r() * 0.15)], i * 3);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // 夕陽和月亮：同一張光球貼圖，各自調顏色
    const orb = makeOrbTexture();
    const orbSprite = (color, pos, size) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: orb, color, fog: false, transparent: true, depthWrite: false, opacity: 0 }));
      s.position.copy(pos);
      s.scale.set(size, size, 1);
      scene.add(s);
      return s;
    };
    this.sunDisk = orbSprite(new THREE.Color(2.2, 1.15, 0.55), new THREE.Vector3(SUNSET_DIR.x * 165, 14, SUNSET_DIR.y * 165 - 8), 60);
    this.moon = orbSprite(new THREE.Color(1.15, 1.2, 1.35), new THREE.Vector3(48, 62, -150), 34);

    // 陽光（從玩家左後上方照過來，魔偶正面是亮的）＋天空散射光
    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x5b7a3c, 1.2);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.4);
    this.sun = sun;
    sun.position.set(-7, 15, 9);
    sun.target.position.set(0, 0, -8);
    scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 16, bottom: -12, near: 1, far: 50 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    // 草地：頂點色與苔蘚貼圖提供細節，遠端淡入山谷插畫。
    const geo = new THREE.PlaneGeometry(240, 240, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const gp = geo.attributes.position, gc = [];
    const terrainFade = { value: 0 };
    const terrainStage = { value: 1 };
    const terrainTint = { value: new THREE.Color(0xfff0cc) };
    const terrainDirt = { value: 0 };
    this.stageTerrain = { fade: terrainFade, stage: terrainStage, tint: terrainTint, dirt: terrainDirt };
    const lush = new THREE.Color(), sunny = hsl(0.22, 0.18, 0.70);
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), z = gp.getZ(i);
      const n = Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * 0.5 + Math.sin(z * 0.23 - x * 0.13) * 0.5;
      lush.setHSL(0.26 + n * 0.025, 0.19, 0.69 + n * 0.05);
      const field = (1 - THREE.MathUtils.smoothstep(Math.abs(x), 8, 13)) * (1 - THREE.MathUtils.smoothstep(z, 1, 5)) * THREE.MathUtils.smoothstep(z, -32, -24);
      lush.lerp(sunny, field * 0.45);
      gc.push(lush.r, lush.g, lush.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
    geo.computeVertexNormals();
    const moss = makeArtTexture();
    moss.wrapS = moss.wrapT = THREE.RepeatWrapping;
    moss.repeat.set(32, 32);
    // Preserve ground texture at grazing incidence without increasing phone texture fetches.
    moss.minFilter = THREE.LinearMipmapLinearFilter;
    moss.magFilter = THREE.LinearFilter;
    moss.anisotropy = Math.min(this.mobile ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    const groundMat = new THREE.MeshLambertMaterial({ map: moss, vertexColors: true, alphaTest: 0.015 });
    // Flat image-backed floor; its plane preserves the original combat projection.
    this.terrainMaps = { moss, dirt:null, material:groundMat };
    this.groundImages = new Map([['terrain.webp',moss],['stages/goblin-sand-v22.webp',makeArtTexture()]]);
    const sand = this.groundImages.get('stages/goblin-sand-v22.webp');
    sand.wrapS=sand.wrapT=THREE.RepeatWrapping;
    sand.repeat.set(30,30);
    sand.anisotropy=Math.min(6,this.renderer.capabilities.getMaxAnisotropy());
    groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.terrainFade = terrainFade;
      shader.uniforms.terrainStage = terrainStage;
      shader.uniforms.terrainTint = terrainTint;
      shader.uniforms.terrainDirt = terrainDirt;
      shader.vertexShader = 'varying vec2 terrainXZ;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nterrainXZ = position.xz;',
      );
      shader.fragmentShader = 'varying vec2 terrainXZ;\nuniform float terrainFade;\nuniform float terrainStage;\nuniform vec3 terrainTint;\nuniform float terrainDirt;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grit = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        if (terrainStage < 1.5) {
          float wind = 0.5 + 0.5 * sin(terrainXZ.y * 0.65 + terrainXZ.x * 0.17 + 0.58 * sin(terrainXZ.x * 0.63));
          // Remove the green vertex pigment; use subtle undulation with the warm sand map.
          if(terrainDirt > .5) diffuseColor.rgb = vec3(.61,.72,.86) * (.91+.155*wind);
          else diffuseColor.rgb = vec3(grit) * vec3(1.28,1.04,.75);
        } else if (terrainStage < 2.5) {
          float loam = 0.75 + 0.25 * sin(terrainXZ.y * 0.81 + sin(terrainXZ.x * 1.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grit), 0.79) * (0.34 + terrainTint * 0.84) * loam;
        } else if (terrainStage < 3.5) {
          float cooled = 0.69 + 0.23 * sin(terrainXZ.x * 1.1 + terrainXZ.y * 0.86)
                              * sin(terrainXZ.y * 1.48 + terrainXZ.x * 0.31);
          diffuseColor.rgb = vec3(grit) * (0.28 + terrainTint * 0.94) * cooled;
        } else if (terrainStage < 4.5) {
          float drifts = 0.5 + 0.5 * sin(terrainXZ.y * 0.77 + 0.6 * sin(terrainXZ.x * 1.25));
          diffuseColor.rgb = (0.28 + grit * 0.95) * terrainTint * (0.86 + drifts * 0.26);
        } else {
          vec2 tile = abs(fract((terrainXZ + vec2(0.0, floor(terrainXZ.x*0.46)*0.5)) * 0.46) - vec2(.5));
          float grout = 1.0 - smoothstep(.435,.497,max(tile.x,tile.y));
          diffuseColor.rgb = vec3(grit) * (0.4 + terrainTint * 1.05) * (0.65 + grout * 0.39);
        }`,
      ).replace(
        '#include <alphatest_fragment>',
        `float cover = mix(1.0, smoothstep(-66.0, -34.0, terrainXZ.y), terrainFade);
        // Opaque draw order with a gradual edge, including WebGL1 without derivatives.
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (grain > cover) discard;
        #include <alphatest_fragment>`,
      );
    };
    const ground = new THREE.Mesh(geo, groundMat);
    ground.renderOrder = -200;
    ground.receiveShadow = true;
    scene.add(ground);

    // 一次畫完同一種東西（樹、石頭、草叢…）：一種只算一次 draw call
    const dummy = new THREE.Object3D();
    const inst = (g, mat, list, { shadow = false } = {}) => {
      const m = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y ?? 0, p.z);
        dummy.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
        dummy.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        if (p.c) m.setColorAt(i, p.c);
      });
      m.castShadow = m.receiveShadow = shadow;
      m.frustumCulled = false; // 實體散在整片地上，用原始幾何的包圍球判斷會被誤切掉
      m.userData.full = list.length;
      scene.add(m);
      return m;
    };
    this.valley = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      fog: false, depthWrite: false, toneMapped: false,
    }));
    this.valley.name = 'Stage panorama';
    this.valley.visible = false;
    this.valley.position.z = -108;
    this.valley.renderOrder = -300;
    scene.add(this.valley);
    this.scenerySprites=new ScenerySpriteLayer(scene);
    this.valleyObjects=[];
    this.plantMats = [];
    const foliage = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const placePlants = (file, plants) => {
      const texture=makeArtTexture();
      this.groundImages.set(file,texture);
      const material = new THREE.MeshBasicMaterial({
        map: texture, side: THREE.DoubleSide, alphaTest: 0.42, toneMapped: false, depthWrite: false,
      });
      this.plantMats.push(material);
      const mesh=inst(foliage, material, plants);
      mesh.renderOrder=-99; // Decorative foliage never writes over a monster.
      return mesh;
    };

    // 林線從遺跡兩側延伸到山腳，保留中間完整的戰鬥視野。
    const forest = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const z = -53 + r() * 39;
        const x = side * (15 + r() * 25);
        const sy = 2.15 + r() * 3.6;
        forest.push({ x, z, sy, ry: Math.atan2(-x, 7 - z) * 0.75, spruce: r() < 0.58, c: hsl(0.25, 0.08, 0.76 + r() * 0.19) });
      }
    }
    this.valleyObjects.push(
      placePlants('spruce.webp', forest.filter((p) => p.spruce).map((p) => ({ ...p, sx: p.sy * 0.69 }))),
      placePlants('ash.webp', forest.filter((p) => !p.spruce).map((p) => ({ ...p, sx: p.sy * 0.96 }))),
    );

    // 蕨類和野花集中在遺跡腳邊及戰場兩側。
    const bracken = [], flowers = [];
    for (let i = 0; i < 154; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -36 + r() * 37;
      const x = side * (6.7 + r() * 14);
      const sy = 0.28 + r() * 0.66;
      const fern = r() < 0.64;
      (fern ? bracken : flowers).push({
        x, z, sy, sx: sy * (fern ? 1.5 : 1.65), ry: (r() - 0.5) * 0.7,
        c: hsl(0.27, 0.06, 0.65 + r() * 0.26),
      });
    }
    this.decor = [placePlants('ferns.webp', bracken), placePlants('wildflowers.webp', flowers)];
    this.valleyObjects.push(...this.decor);

    // 雲（慢慢飄）
    this.clouds = [];
    for (let i = 0; i < 9; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeCloudTexture(10 + i), color: new THREE.Color(0.97, 0.97, 0.97), fog: false, transparent: true, depthWrite: false, opacity: 0.85 }));
      const a = -Math.PI + 0.3 + (i / 8) * (Math.PI - 0.6) + (r() - 0.5) * 0.2, d = 120 + r() * 30;
      sprite.position.set(Math.cos(a) * d, 32 + r() * 34, Math.sin(a) * d - 8);
      const w = 50 + r() * 40;
      sprite.scale.set(w, w * 0.42, 1);
      scene.add(sprite);
      this.clouds.push(sprite);
    }


  }

  /** 用共用的石塊組出戰場兩側的古代塔樓與門廊。 */
  /** 立即換關卡佈景。場景照片非同步載入，遊戲不等圖；低配也載入同一份精靈圖。 */
  setStage(index) {
    if (!Number.isInteger(index) || index < 1 || index > STAGE_SCENERY.length) return;
    this.stage = index;
    this.monsterSprites.setStage(index);
    this.scenerySprites.setStage(index);
    const cfg = STAGE_SCENERY[index - 1];
    this.stageTerrain.stage.value = index;
    this.stageTerrain.tint.value.setHex(cfg.ground);
    this.syncTerrainMap(index);
    this.syncStageProps();
    this.syncStageBackdrop();
    void this.prepareStageBackground(index);
    if (this.stageBackdrops.get(index)?.ready) this.prefetchNextBackdrop(index);
    this.todApplied = -1;
    this.setTimeOfDay([0,2,1,2,1,2][index - 1]);
  }

  syncTerrainMap(index) {
    const maps=this.terrainMaps;
    if(!maps) return;
    const sand=index===1 && maps.dirt;
    maps.material.map = sand || maps.moss;
    this.stageTerrain.dirt.value = sand ? 1 : 0;
  }

  syncStageProps() {
    const day=this.stage===1;
    for (const mesh of this.valleyObjects) mesh.visible = !!mesh.material.map.image && (day || (this.stage === 2 && mesh === this.decor[0]));
  }

  loadStageBackdrop(index) {
    if (!STAGE_SCENERY[index - 1]) return Promise.resolve(false);
    const existing=this.stageBackdrops.get(index);
    if (existing) return existing.promise;
    const entry = { texture: null, ready: false, promise: null };
    this.stageBackdrops.set(index,entry);
    entry.promise=loadStagePanorama(index).then(image=>{
      if (!image) {
        if(this.stageBackdrops.get(index)===entry)this.stageBackdrops.delete(index);
        return false;
      }
      entry.texture=makeArtTexture(image);
      entry.ready=true;
      if (this.stage===index&&!this.disposedGraphics) {
        this.syncStageBackdrop();
        this.prefetchNextBackdrop(index);
      }
      return true;
    });
    return entry.promise;
  }

  async prepareStageBackground(index) {
    const files=index===1 ? ['stages/goblin-sand-v22.webp','spruce.webp','ash.webp','ferns.webp','wildflowers.webp']
      : index===2 ? ['terrain.webp','ferns.webp'] : ['terrain.webp'];
    const [background,...layers]=await Promise.all([this.loadStageBackdrop(index), ...files.map(async file=>{
      const image=await loadStageImage(file);
      const texture=this.groundImages.get(file);
      if(!image||!texture||this.disposedGraphics)return false;
      if(texture.image!==image){texture.image=image;texture.needsUpdate=true;}
      if(file==='stages/goblin-sand-v22.webp')this.terrainMaps.dirt=texture;
      return true;
    })]);
    if(index===this.stage&&!this.disposedGraphics){this.syncTerrainMap(index);this.syncStageProps();}
    return background&&layers.every(Boolean);
  }

  prepareStageFrame() {
    // Assets are decoded now; build the atlas materials and draw a render-only frame.
    this.update(0,0,0);
    return !this.renderer.getContext().isContextLost() &&
      !!this.scenerySprites.mesh && !!this.monsterSprites.stageMaterial && !!this.monsterSprites.waveMaterial;
  }

  prefetchNextBackdrop(index) {
    // Limit speculative transfer to the following stage. A cached panorama can
    // initiate this on stage entry just like a freshly loaded one.
    if (index >= STAGE_SCENERY.length || this.stageBackdrops.has(index + 1)) return;
    const prefetch = () => { if (this.stage === index) this.loadStageBackdrop(index + 1); };
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(prefetch, { timeout: 3500 });
    else window.setTimeout(prefetch, 850);
  }

  syncStageBackdrop() {
    const entry = this.stageBackdrops.get(this.stage);
    const ready = !!entry?.ready;
    this.valley.visible = ready;
    this.stageTerrain.fade.value = ready ? 1 : 0;
    if (ready) {
      const material = this.valley.material;
      if (!material.map) material.needsUpdate = true;
      material.map = entry.texture;
      this.resizeStageBackdrop();
    }
    this.todApplied = -1;
    if (Number.isFinite(this.tod)) this.applyTod(this.tod);
  }

  resizeStageBackdrop() {
    const image = this.valley.material.map?.image;
    if (!image?.width || !image?.height) return;
    const aspect = image.width / image.height;
    const camera = this.camera;
    const distance = this.camBase.z - this.valley.position.z;
    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const pitch = Math.atan2(this.camBase.y - this.camLook.y, this.camBase.z - this.camLook.z);
    const top = this.camBase.y + Math.tan(halfFov - pitch) * distance + 8;
    const width = 2.15 * distance * Math.tan(halfFov) * camera.aspect;
    const h = Math.max(top + 22, width / aspect);
    this.valley.position.y = top - h * 0.5;
    this.valley.scale.set(h * aspect, h, 1);
  }

  /** 保留舊呼叫的相容性，關卡期間配色由關卡自己決定。 */
  setTimeOfDay(p) {
    this.tod = this.todTarget = p;
    this.applyTod(p);
  }

  /** 依時段 p（0~2）調整天空、霧、光、雲、遠山、星星月亮、泛光門檻 */
  applyTod(p) {
    if (Math.abs(p - this.todApplied) < 0.002) return;
    this.todApplied = p;
    const c = _c1;
    const stage = STAGE_SCENERY[this.stage - 1];
    const color = (key, target) => stage ? target.setHex(stage[key]) : todCol(TOD[key], p, target);
    const number = (key) => stage ? stage[key] : todNum(TOD[key], p);
    color('horizon', c);
    this.horizon.copy(c);
    this.scene.background.copy(c);
    const fog = this.scene.fog;
    fog.color.copy(c);
    fog.near = number('fogNear');
    fog.far = number('fogFar');

    color('hemiSky', this.hemi.color);
    color('hemiGround', this.hemi.groundColor);
    this.hemi.intensity = number('hemi');
    color('sun', this.sun.color);
    this.sun.intensity = number('sunI');
    // 光的方向（相對戰場中心）：白天在玩家左後上方、黃昏壓低到左邊、夜晚月光從右後上方
    _v.set(number('sunX'), number('sunY'), number('sunZ')).setLength(22);
    this.sun.position.copy(this.sun.target.position).add(_v);

    color('cloud', c);
    const ca = number('cloudA') * (this.valley.visible ? 0 : 0.55);
    for (const s of this.clouds) {
      s.material.color.copy(c); s.material.opacity = ca; s.visible = ca > 0.005;
    }
    this.valley.material.color.set(0xffffff);
    for (const material of this.plantMats) {
      if (stage) material.color.setHex(stage.plant);
      else todCol(PLANT_COLORS, p, material.color);
    }
    const fallback = this.valley.visible ? 0 : 1;
    this.stars.material.opacity = fallback * number('stars');
    this.sunDisk.material.opacity = fallback * number('sunDisk');
    this.moon.material.opacity = fallback * number('moon');
    this.setNightVisible(false);
    // 夜晚整體暗，門檻降一點，法術和月亮的光暈才明顯
    this.bloomThreshold = number('bloom');
    if (this.bloom) this.bloom.threshold = this.bloomThreshold;
  }

  /** 星星、夕陽、月亮：透明時不畫；預先編譯／暖機時要強制顯示，shader 才會先編好 */
  setNightVisible(force) {
    for (const o of [this.stars, this.sunDisk, this.moon]) o.visible = force || o.material.opacity > 0.005;
  }

  buildBarrier() {
    // 玩家面前的魔法結界（敵人走到這裡就會攻擊玩家）
    // 平常只在地上留一條淡淡的線；被攻擊時牆面才亮起來，而且由下往上漸淡，不會變成橫跨畫面的亮帶
    const grad = document.createElement('canvas');
    grad.width = 2; grad.height = 64;
    const gctx = grad.getContext('2d');
    const gg = gctx.createLinearGradient(0, 0, 0, 64);
    gg.addColorStop(0, '#000'); // alphaMap 看的是亮度（綠色通道），不是透明度：黑＝透明、白＝不透明
    gg.addColorStop(1, '#fff');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 2, 64);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 0.7, 1.6), transparent: true, opacity: 0, alphaMap: new THREE.CanvasTexture(grad),
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.2), mat);
    wall.position.set(0, 0.6, BARRIER_Z);
    this.scene.add(wall);
    const lineMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.15, 0.45, 0.8), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.05), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.03, BARRIER_Z);
    this.scene.add(line);
    this.barrier = { wall, mat, line, lineMat, hit: 0 };
  }

  barrierHit() { this.barrier.hit = 1; }

  buildReticle() {
    const g = new THREE.Group();
    const mk = (geo, opacity) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.retRing = mk(new THREE.RingGeometry(0.94, 1, 64), 0.9);
    this.retFill = mk(new THREE.CircleGeometry(1, 48), 0.08);
    this.retDot = mk(new THREE.CircleGeometry(0.12, 16), 1);
    for (const m of [this.retRing, this.retFill, this.retDot]) { m.rotation.x = -Math.PI / 2; g.add(m); }
    this.retFill.position.y = 0.005;
    g.position.y = 0.04;
    this.scene.add(g);
    this.reticle = g;
    this.reticleState = { radius: 1.5, color: new THREE.Color(0x7df9ff), power: 0 };
  }

  /** 設定準心：半徑、顏色、集氣程度（0~1） */
  setReticle(radius, colorHex, power = 0) {
    const st = this.reticleState;
    st.radius += (radius - st.radius) * 0.3;
    st.color.set(colorHex);
    st.power = power;
  }

  /**
   * 瞄準手 → 場地上的瞄準點。
   * sx：手在畫面的水平位置（0~1，已鏡像成「使用者看到的左右」）
   * far：遠近（0 = 結界前、1 = 最遠處），由 main.js 依設定從手的大小或高度算出
   * 用線性對應而不是透視投影：手稍微移動就能涵蓋整個場地，遠近的靈敏度也一致。
   */
  handToGround(sx, far, cx = 0.5) {
    // 瞄準手只在自己那半邊活動（另一半是施法手），所以水平以那半邊的中心 cx 為準、放大較多
    const ax = THREE.MathUtils.clamp((sx - cx) * 2.6 + 0.5, 0, 1);
    const f = THREE.MathUtils.clamp(far, 0, 1);
    return new THREE.Vector3(THREE.MathUtils.lerp(-8, 8, ax), 0, THREE.MathUtils.lerp(-0.5, -17, f));
  }

  /** 滑鼠：螢幕點 → 實際打到地面的點 */
  mouseToGround(sx, sy) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(sx * 2 - 1, -(sy * 2 - 1)), this.camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    hit.x = THREE.MathUtils.clamp(hit.x, -9, 9);
    hit.z = THREE.MathUtils.clamp(hit.z, -18, 0);
    return hit;
  }

  /** 平滑移動瞄準點 */
  aimAt(p, k = 0.35) {
    if (p) this.aim.lerp(p, k);
  }

  /** Direct rendering needs neither a half-float target nor bloom mipmaps. */
  dropComposer() {
    this.useComposer = false;
    const composer = this.composer;
    this.composer = null;
    this.bloom = null;
    this.bloomVerified = false;
    if (!composer) return;
    this.renderer.setRenderTarget(null);
    for (const pass of composer.passes) pass.dispose?.();
    composer.dispose();
  }

  disableBloom(error) {
    this.bloomUnavailable = true;
    this.dropComposer();
    if (error) console.warn('Bloom unavailable; keeping direct 3D rendering.', error);
  }

  ensureComposer() {
    if (this.composer || this.bloomUnavailable) return;
    // Start tiny. resize() applies the capped render size once after allocation.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const composer = new EffectComposer(this.renderer, target);
    this.composer = composer;
    composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.4, this.bloomThreshold ?? .92);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.useComposer = true;
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const q = QUALITY[this.quality] ?? QUALITY.low;
    const ratio = renderPixelRatio(w,h,{
      mobile: this.mobile, quality: this.quality, dpr: window.devicePixelRatio,
      warmingRatio: this.warmingRatio, maxTextureSize: this.renderer.capabilities.maxTextureSize,
    });
    const prev = this.renderSize;
    const changed = !prev || prev.w !== w || prev.h !== h || prev.ratio !== ratio;
    if (changed) {
      if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w,h);
      this.renderSize = { w, h, ratio };
    }
    if (q.bloom && !this.mobile && !this.bloomUnavailable) {
      const creating = !this.composer;
      try {
        this.ensureComposer();
        // Don't discard known-good targets or re-probe a matching resize.
        if (creating || changed) {
          this.composer.setPixelRatio(ratio);
          this.composer.setSize(w,h);
          this.bloomVerified = false;
        }
      } catch (error) { this.disableBloom(error); }
    } else if (this.composer) {
      this.dropComposer();
    }
    this.camera.aspect = w / h;
    const hTan = Math.tan(THREE.MathUtils.degToRad(30)) * 1.6;
    const vFov = THREE.MathUtils.radToDeg(2 * Math.atan(hTan / Math.min(1.6, w / h)));
    this.camera.fov = Math.min(100, Math.max(60, vFov));
    this.camera.updateProjectionMatrix();
    this.resizeStageBackdrop();
    this.stars.material.size = Math.max(1.2, 1.8 * ratio);
    this.particles.setScale(h * ratio * Math.tan(Math.PI / 6) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }

  /** Prepare shader variants without leaving the canvas pointed at an offscreen buffer. */
  precompile(level = this.quality) {
    const q = QUALITY[level] ?? QUALITY[this.quality];
    const r = this.renderer, prev = r.getRenderTarget(), prevShadows = r.shadowMap.enabled;
    try {
      r.shadowMap.enabled = q.shadows && !this.mobile;
      r.setRenderTarget(q.bloom && this.composer ? this.composer.readBuffer : null);
      this.setNightVisible(true);
      r.compile(this.scene, this.camera);
    } finally {
      this.setNightVisible(false);
      r.setRenderTarget(prev);
      r.shadowMap.enabled = prevShadows;
    }
  }

  setQuality(level) {
    const q = QUALITY[level];
    if (!q || level === this.quality) return;
    this.quality = level;
    const shadows = q.shadows && !this.mobile;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    }
    setBlobShadows(!shadows);
    for (const m of this.decor) m.count = Math.round(m.userData.full * Math.min(q.decor, this.mobile ? .6 : 1));
    this.particles.density = Math.min(q.particles, this.mobile ? .65 : 1);
    this.resize();
  }

  get effectQuality() { return this.mobile && this.quality === 'high' ? 'medium' : this.quality; }

  /** Warm desktop effects at a tiny pixel ratio without first allocating full-size targets. */
  warmup(levels, run) {
    const prev = this.quality, canvas = this.renderer.domElement;
    canvas.style.visibility = 'hidden';
    this.setNightVisible(true);
    this.warmingRatio = .25;
    try {
      for (const lv of levels) {
        this.quality = null;
        this.setQuality(lv);
        run();
      }
    } finally {
      this.warmingRatio = undefined;
      this.quality = null;
      this.setQuality(prev);
      this.setNightVisible(false);
      canvas.style.visibility = '';
    }
  }

  /** Drivers may report framebuffer failures without throwing. Probe the
   * half-float buffers only after allocation/resize, not on every frame. */
  verifyBloomBuffers(gl) {
    if (this.bloomVerified) return;
    try {
      for (const buffer of [this.composer.readBuffer, this.composer.writeBuffer]) {
        this.renderer.setRenderTarget(buffer);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error('Incomplete bloom framebuffer');
        }
      }
      this.bloomVerified = true;
    } finally {
      this.renderer.setRenderTarget(null);
    }
  }

  addShake(v) { this.shake = Math.min(1.2, this.shake + v); }

  /** 螢幕座標 (0~1，已鏡像) → 鏡頭前方 dist 處的 3D 點 */
  screenToWorld(sx, sy, dist = 2.2) {
    const v = new THREE.Vector3(sx * 2 - 1, -(sy * 2 - 1), 0.5).unproject(this.camera);
    return v.sub(this.camera.position).normalize().multiplyScalar(dist).add(this.camera.position);
  }

  /** 3D → 螢幕 px */
  toScreen(p) {
    const v = p.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width + r.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top, visible: v.z < 1 };
  }

  update(dt, t, stageSeconds=0) {
    // 時段慢慢過渡
    if (this.tod !== this.todTarget) {
      const d = this.todTarget - this.tod, step = TOD_SPEED * dt;
      this.tod = Math.abs(d) <= step ? this.todTarget : this.tod + Math.sign(d) * step;
      this.applyTod(this.tod);
    }
    // 日照遺跡有風揚微塵；幽林有螢火；熔岩場只有邊緣餘燼。
    if (this.stage === 1 && Math.random() < dt * 9) {
      this.particles.emit({
        pos: _pPos.set((Math.random() - 0.5) * 18, 0.2 + Math.random() * 1.2, -4 - Math.random() * 18),
        vel: _pVel.set((Math.random() - 0.5) * 0.4, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3),
        color: POLLEN, size: 0.09, size1: 0.03, life: 5,
      });
    }
    if (this.stage === 2 && Math.random() < dt * 7) {
      this.particles.emit({
        pos: _pPos.set((Math.random() - 0.5) * 24, 0.3 + Math.random() * 1.8, -2 - Math.random() * 22),
        vel: _pVel.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.4) * 0.3, (Math.random() - 0.5) * 0.6),
        color: FIREFLY, size: 0.16, size1: 0.04, life: 3.5 + Math.random() * 2.5, drag: 0.1,
      });
    }
    if (this.stage === 3 && Math.random() < dt * 8) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.emit({
        pos: _pPos.set(side * (8 + Math.random() * 10), .15 + Math.random() * .6, -3 - Math.random() * 29),
        vel: _pVel.set((Math.random() - .5) * .5, .7 + Math.random() * .55, (Math.random() - .5) * .4),
        color: STAGE_EMBER, size: .12, size1: .035, life: 2.7 + Math.random() * 1.8,
      });
    }
    const mote = UPPER_MOTES[this.stage - 4];
    if (mote && Math.random() < dt * mote.rate) {
      const snow = this.stage === 4;
      this.particles.emit({
        pos: _pPos.set((Math.random()-.5)*23, snow ? 2.1+Math.random()*2 : .25+Math.random()*1.5, -4-Math.random()*27),
        vel: _pVel.set(mote.drift*(.32+Math.random()*.45), mote.rise*(.65+Math.random()*.45), (Math.random()-.5)*.3),
        color: mote.color, size: mote.size, size1: .025, life: 1.95+Math.random()*1.75,
      });
    }
    // 雲慢慢往右飄，飄出去就從左邊回來
    for (const c of this.clouds) {
      c.position.x += dt * 1.2;
      if (c.position.x > 150) c.position.x = -150;
    }

    // 準心
    const st = this.reticleState;
    this.reticle.position.x = this.aim.x;
    this.reticle.position.z = this.aim.z;
    this.reticle.scale.set(st.radius, 1, st.radius);
    this.retDot.scale.set(1 / st.radius, 1, 1 / st.radius);
    const pulse = 0.75 + Math.sin(t * 6) * 0.25;
    const col = st.color.clone().multiplyScalar(1.2 + st.power * 1.5);
    for (const m of [this.retRing, this.retFill, this.retDot]) m.material.color.copy(col);
    this.retRing.material.opacity = 0.6 + 0.4 * pulse;
    this.retFill.material.opacity = 0.06 + st.power * 0.18;
    this.retRing.rotation.z += 0;
    this.reticle.rotation.y += dt * (0.5 + st.power * 4);

    // 結界被攻擊時閃爍
    const b = this.barrier;
    b.hit = Math.max(0, b.hit - dt * 2);
    b.mat.opacity = b.hit * 0.45;
    b.wall.visible = b.hit > 0;
    b.mat.color.setRGB(0.25 + b.hit * 2, 0.7 - b.hit * 0.4, 1.6 - b.hit * 1.2);
    b.lineMat.opacity = 0.45 + Math.sin(t * 2) * 0.1 + b.hit * 0.5;
    b.lineMat.color.setRGB(0.15 + b.hit * 1.5, 0.45 - b.hit * 0.2, 0.8 - b.hit * 0.5);

    this.enemies.update(dt, t);
    this.lights.update();
    this.particles.update(dt);

    // 鏡頭震動
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const s = this.shake * this.shake * 0.35;
    this.camera.position.set(
      this.camBase.x + (Math.random() - 0.5) * s,
      this.camBase.y + (Math.random() - 0.5) * s,
      this.camBase.z + (Math.random() - 0.5) * s * 0.5,
    );
    this.camera.lookAt(this.camLook);
    this.scenerySprites.update(stageSeconds,this.renderer.domElement);
    this.monsterSprites.update(this.enemies.list,this.enemies.bossWaves,this.camera);
    this.draw(dt);
    publishMonsterSpriteEvidence(this.renderer.domElement,this.stage,this.monsterSprites.drawCount);
  }

  draw(dt) {
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) {
      this.onGraphicsLost?.();
      return;
    }
    if (this.composer) {
      try {
        this.verifyBloomBuffers(gl);
        this.composer.render(dt);
        return;
      } catch (error) {
        // A bloom failure shouldn't interrupt combat or require 2D if the
        // basic 3D drawing path remains healthy.
        this.disableBloom(error);
      }
    }
    try {
      if (gl.isContextLost()) { this.onGraphicsLost?.(); return; }
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    } catch (error) {
      if (!this.onGraphicsLost) throw error;
      this.onGraphicsLost(error);
    }
  }

  disposeVisual() {
    this.disposedGraphics=true;
    window.removeEventListener('resize',this.onResize);
    this.dropComposer();
    this.monsterSprites.dispose();
    this.scenerySprites.clear();
    publishMonsterSpriteEvidence(this.renderer.domElement,this.stage,0);
    this.renderer.dispose();
  }
}
