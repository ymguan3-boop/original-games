// 共用粒子系統：一個 Points 物件、加法混色。
// 活著的粒子一律緊密排在陣列最前面（死掉就拿最後一顆補位），每幀只更新、上傳、繪製這 count 顆；
// 以前是每幀掃過全部 8000 格、整包上傳到 GPU，就算畫面上只有幾十顆花粉也一樣。
import * as THREE from 'three';

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  uniform float uScale;
  uniform float uPointLimit;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uScale / max(0.20, -mv.z), 1.0, uPointLimit);
    gl_Position = mv.z < -0.12 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = aAlpha;
    vColor = aColor;
  }
`;
const FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    a = a * a * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

export class Particles {
  constructor(scene, capacity = 8000) {
    this.cap = capacity;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size0 = new Float32Array(capacity);
    this.size1 = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.count = 0;     // 活著的粒子數（都在 0..count-1）
    this.next = 0;      // 滿了的時候，從這裡開始輪流覆蓋
    this.density = 1;   // 畫質較低時 < 1：按比例少發射一些粒子
    this.emitted = 0;
    this.drawn = 0;     // 上一幀畫了幾顆

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uScale: { value: 400 }, uPointLimit: { value: 75 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    geo.setDrawRange(0, 0);
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  setScale(h) {
    this.material.uniforms.uScale.value = h * 0.5;
    this.material.uniforms.uPointLimit.value = this.density >= 1 ? 112 : this.density >= .7 ? 88 : 60;
  }
  get emissionLimit() { return this.density >= 1 ? 330 : this.density >= .7 ? 210 : 130; }

  /**
   * 發射一顆粒子
   * o: { pos:Vector3, vel:Vector3, color:Color, size, size1, life, drag, gravity }
   */
  emit(o) {
    if (!o.pos || !o.color || this.emitted >= this.emissionLimit) return;
    if (this.density < 1 && Math.random() > this.density) return;
    this.emitted++;
    let i;
    if (this.count < this.cap) i = this.count++;
    else { i = this.next; this.next = (this.next + 1) % this.cap; } // 滿了：覆蓋舊的
    const i3 = i * 3;
    this.pos[i3] = o.pos.x; this.pos[i3 + 1] = o.pos.y; this.pos[i3 + 2] = o.pos.z;
    const v = o.vel;
    this.vel[i3] = v ? v.x : 0; this.vel[i3 + 1] = v ? v.y : 0; this.vel[i3 + 2] = v ? v.z : 0;
    const c = o.color;
    this.col[i3] = c.r; this.col[i3 + 1] = c.g; this.col[i3 + 2] = c.b;
    this.size0[i] = o.size ?? 0.3;
    this.size1[i] = o.size1 ?? 0;
    this.maxLife[i] = this.life[i] = o.life ?? 1;
    this.drag[i] = o.drag ?? 0;
    this.grav[i] = o.gravity ?? 0;
  }

  /** 從某點往隨機方向爆發 */
  burst(center, n, { color, colors, speed = 4, speedVar = 0.6, size = 0.35, size1 = 0, life = 0.9, lifeVar = 0.4, drag = 2, gravity = 0, up = 0 } = {}) {
    const v = new THREE.Vector3();
    const attempts = Math.min(n, this.emissionLimit - this.emitted);
    for (let k = 0; k < attempts && this.emitted < this.emissionLimit; k++) {
      v.randomDirection().multiplyScalar(speed * (1 - speedVar + Math.random() * speedVar * 2));
      v.y += up;
      this.emit({
        pos: center, vel: v,
        color: colors ? colors[(Math.random() * colors.length) | 0] : color,
        size: size * (0.6 + Math.random() * 0.8), size1,
        life: life * (1 - lifeVar + Math.random() * lifeVar * 2), drag, gravity,
      });
    }
  }

  /** 全部粒子立刻消失 */
  clear() {
    this.count = 0;
    this.emitted = 0;
  }

  /** 把最後一顆搬到 i（i 那顆已經死了） */
  moveLast(i) {
    const j = --this.count;
    if (i === j) return;
    const i3 = i * 3, j3 = j * 3;
    for (const a of [this.pos, this.vel, this.col]) { a[i3] = a[j3]; a[i3 + 1] = a[j3 + 1]; a[i3 + 2] = a[j3 + 2]; }
    for (const a of [this.size, this.alpha, this.life, this.maxLife, this.size0, this.size1, this.drag, this.grav]) a[i] = a[j];
  }

  update(dt) {
    this.emitted = 0;
    if (this.count === 0 && this.drawn === 0) return;
    const { pos, vel, life, maxLife, size, size0, size1, alpha, drag, grav } = this;
    for (let i = 0; i < this.count; i++) {
      life[i] -= dt;
      if (life[i] <= 0) {
        this.moveLast(i);
        i--; // 補上來的那顆還沒更新
        continue;
      }
      const i3 = i * 3;
      const k = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= k; vel[i3 + 1] = vel[i3 + 1] * k - grav[i] * dt; vel[i3 + 2] *= k;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      const t = Math.max(0, life[i] / maxLife[i]); // 1 → 0
      size[i] = size1[i] + (size0[i] - size1[i]) * t;
      alpha[i] = Math.min(1, t * 2.5);
    }
    if (this.next >= this.count) this.next = 0;
    const n = this.count, a = this.geo.attributes;
    this.geo.setDrawRange(0, n);
    this.drawn = n;
    if (n === 0) return;
    for (const attr of [a.position, a.aColor, a.aSize, a.aAlpha]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize); // 只上傳活著的那一段
      attr.needsUpdate = true;
    }
  }
}
