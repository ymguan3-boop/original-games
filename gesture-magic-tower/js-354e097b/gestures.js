// 手勢辨識：純函式，輸入 21 個手部關鍵點 → 輸出手勢名稱
// 用「距離比例 + 關節彎曲角度」判斷手指伸直與否，不依賴畫面上下左右，手傾斜也能辨識。
// 每根手指有自己的門檻，可以用 calibrate() 依照使用者自己的手自動算出來。

export const G = {
  OPEN: 'open',       // ✋ 五指張開
  POINT: 'point',     // ☝️ 食指
  VICTORY: 'victory', // ✌️ 勝利
  HORNS: 'horns',     // 🤘 搖滾
  THUMBS: 'thumbs',   // 👍 讚
  FIST: 'fist',       // ✊ 握拳
  NONE: 'none',       // 沒偵測到手
  UNKNOWN: 'unknown', // 有手但不是已知手勢
};

// 預設參數（未校準時使用）。陣列順序：[食指, 中指, 無名指, 小指]
export const DEFAULT_CONFIG = {
  fingerExtRatio: [1.12, 1.12, 1.12, 1.12],     // 指尖到手腕 / PIP 到手腕 > 這個值 → 伸直
  fingerStraightCos: [0.35, 0.35, 0.35, 0.35],  // MCP→PIP 與 PIP→TIP 夾角的 cos > 這個值 → 夠直
  thumbStraightCos: 0.5,
  thumbAwayRatio: 0.62,   // 拇指尖到中指根部 / 手掌長 > 這個值 → 拇指張開
  // MediaPipe 的左右手標籤是假設「畫面已左右翻轉（自拍）」算的；我們餵的是原始影像，所以預設要對調。
  // 校準時會用「請用右手」那幾步自動確認。
  handFlip: true,
};

// 目前使用中的參數（校準後會被覆寫）
export const CONFIG = structuredClone(DEFAULT_CONFIG);

export function applyConfig(cfg) {
  Object.assign(CONFIG, structuredClone(DEFAULT_CONFIG), structuredClone(cfg || {}));
  return CONFIG;
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) });
const len = (v) => Math.hypot(v.x, v.y, v.z);
const dist = (a, b) => len(sub(a, b));
const cosAngle = (u, v) => {
  const l = len(u) * len(v);
  return l < 1e-9 ? 1 : (u.x * v.x + u.y * v.y + u.z * v.z) / l;
};
const at = (v, i) => (Array.isArray(v) ? v[i] : v);

const FINGERS = [
  [5, 6, 8],    // 食指 MCP, PIP, TIP
  [9, 10, 12],  // 中指
  [13, 14, 16], // 無名指
  [17, 18, 20], // 小指
];

/** 量測用特徵：每根手指的伸直比例與直度、拇指張開程度 */
export function features(lm) {
  const wrist = lm[0];
  const palm = dist(lm[0], lm[9]) || 1e-6;
  const ratio = [], straight = [];
  for (const [m, p, t] of FINGERS) {
    ratio.push(dist(lm[t], wrist) / (dist(lm[p], wrist) || 1e-6));
    straight.push(cosAngle(sub(lm[p], lm[m]), sub(lm[t], lm[p])));
  }
  return {
    ratio,
    straight,
    thumbAway: dist(lm[4], lm[9]) / palm,
    thumbStraight: cosAngle(sub(lm[3], lm[2]), sub(lm[4], lm[3])),
  };
}

/** 由特徵判斷 [拇指, 食指, 中指, 無名指, 小指] 是否伸直 */
export function statesFromFeatures(f, cfg = CONFIG) {
  const fingers = f.ratio.map((r, i) => r > at(cfg.fingerExtRatio, i) && f.straight[i] > at(cfg.fingerStraightCos, i));
  const thumb = f.thumbStraight > cfg.thumbStraightCos && f.thumbAway > cfg.thumbAwayRatio;
  return [thumb, ...fingers];
}

export function fingerStates(lm, cfg = CONFIG) {
  return statesFromFeatures(features(lm), cfg);
}

export function classifyStates([thumb, index, middle, ring, pinky]) {
  const key = `${+index}${+middle}${+ring}${+pinky}`;
  if (key === '1111') return G.OPEN;
  if (key === '1000') return G.POINT;
  if (key === '1100') return G.VICTORY;
  if (key === '1001') return G.HORNS;
  if (key === '0000') return thumb ? G.THUMBS : G.FIST;
  return G.UNKNOWN;
}

/** landmarks（21 點，x/y/z）→ 手勢 */
export function classify(lm, cfg = CONFIG) {
  if (!lm || lm.length < 21) return G.NONE;
  return classifyStates(fingerStates(lm, cfg));
}

// ───────────── 校準 ─────────────

// 每個手勢應有的手指狀態：[食, 中, 無名, 小]；拇指 1=伸 0=收 null=不管
export const EXPECTED = {
  [G.OPEN]:    { fingers: [1, 1, 1, 1], thumb: null },
  [G.POINT]:   { fingers: [1, 0, 0, 0], thumb: null },
  [G.VICTORY]: { fingers: [1, 1, 0, 0], thumb: null },
  [G.HORNS]:   { fingers: [1, 0, 0, 1], thumb: null },
  [G.THUMBS]:  { fingers: [0, 0, 0, 0], thumb: 1 },
  [G.FIST]:    { fingers: [0, 0, 0, 0], thumb: 0 },
};

const quantile = (arr, q) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 找出把「伸直」與「彎曲」兩群分開的門檻 */
function splitThreshold(ext, curl, min, max, fallback) {
  if (!ext.length || !curl.length) return { thr: fallback, quality: 'nodata', gap: 0 };
  const lo = quantile(ext, 0.1), hi = quantile(curl, 0.9);
  if (lo > hi) return { thr: clamp((lo + hi) / 2, min, max), quality: 'good', gap: lo - hi };
  const mid = (quantile(ext, 0.5) + quantile(curl, 0.5)) / 2;
  return { thr: clamp(mid, min, max), quality: 'overlap', gap: lo - hi };
}

/**
 * samples: { [gesture]: features[] }
 * 回傳 { cfg, report, accuracy }
 */
export function calibrate(samples) {
  const cfg = structuredClone(DEFAULT_CONFIG);
  const report = { fingers: [], thumb: null };

  for (let i = 0; i < 4; i++) {
    const ext = [], curl = [], extCos = [];
    for (const [g, list] of Object.entries(samples)) {
      const want = EXPECTED[g]?.fingers[i];
      if (want == null) continue;
      for (const f of list) {
        if (want) { ext.push(f.ratio[i]); extCos.push(f.straight[i]); } else curl.push(f.ratio[i]);
      }
    }
    const r = splitThreshold(ext, curl, 0.85, 1.6, DEFAULT_CONFIG.fingerExtRatio[i]);
    cfg.fingerExtRatio[i] = r.thr;
    // 直度只拿來排除明顯彎曲的情況，門檻放寬到「伸直樣本」的下緣再往下留餘裕
    if (extCos.length) cfg.fingerStraightCos[i] = clamp(Math.min(DEFAULT_CONFIG.fingerStraightCos[i], quantile(extCos, 0.05) - 0.15), -0.2, 0.6);
    report.fingers.push(r);
  }

  const up = samples[G.THUMBS] ?? [], fist = samples[G.FIST] ?? [];
  const t = splitThreshold(up.map((f) => f.thumbAway), fist.map((f) => f.thumbAway), 0.3, 1.3, DEFAULT_CONFIG.thumbAwayRatio);
  cfg.thumbAwayRatio = t.thr;
  if (up.length) cfg.thumbStraightCos = clamp(Math.min(DEFAULT_CONFIG.thumbStraightCos, quantile(up.map((f) => f.thumbStraight), 0.05) - 0.15), -0.2, 0.8);
  report.thumb = t;

  // 用新參數重新分類收集到的樣本，算每個手勢的命中率
  const accuracy = {};
  for (const [g, list] of Object.entries(samples)) {
    if (!list.length) continue;
    const hit = list.filter((f) => classifyStates(statesFromFeatures(f, cfg)) === g).length;
    accuracy[g] = hit / list.length;
  }
  return { cfg, report, accuracy };
}

// ───────────── 集氣施法 ─────────────

const castable = (g) => g !== G.NONE && g !== G.UNKNOWN;

/**
 * 集氣式施法（給「施法手」用）：
 *   比出手勢開始集氣 → 過了 readyMs 進入「可施放」
 *   → 放開（換手勢或手離開畫面）就放出普通魔法
 *   → 一直維持到 fullMs 會自動放出強化版
 * 放出後要先放開才能再集氣，避免一直連發。
 * update() 回傳 { gesture, progress(0~1，以 fullMs 計), ready, cast: { gesture, charged } | null }
 */
export class ChargeStabilizer {
  constructor({ window = 5, readyMs = 450, fullMs = 1500 } = {}) {
    this.windowSize = window;
    this.readyMs = readyMs;
    this.fullMs = fullMs;
    this.reset();
  }

  reset() {
    this.history = [];
    this.current = G.NONE;
    this.since = 0;
    this.spent = false;
    this.fired = false;     // 這次手勢已經用「單擊」放過 → 放開時不再補放普通版
    this.lastCast = -Infinity;
    this.recent = null;     // 剛剛放開的手勢（往前推時手勢可能糊掉，還能補放）
  }

  /**
   * 「單擊」（往前推）立刻施放目前的手勢（普通版）。
   * 手勢不用放開，繼續比著再推一次就能連發；集氣從推的時候重新算。
   * 如果手勢剛好在 graceMs 內被糊掉（例如往前推的瞬間），就放剛剛那個手勢。
   * 回傳施放的手勢，或 null。
   */
  fire(now, graceMs = 350, gapMs = 300) {
    if (now - this.lastCast < gapMs) return null; // 剛放過（例如推的瞬間放開觸發了普通版）
    if (castable(this.current)) {
      this.since = now;
      this.spent = false;
      this.fired = true;
      this.lastCast = now;
      return this.current;
    }
    const r = this.recent;
    if (r && !r.cast && now - r.endedAt <= graceMs) {
      r.cast = true;
      this.lastCast = now;
      return r.gesture;
    }
    return null;
  }

  /** 多數決去抖動 */
  vote(raw) {
    this.history.push(raw);
    if (this.history.length > this.windowSize) this.history.shift();
    const counts = {};
    for (const g of this.history) counts[g] = (counts[g] || 0) + 1;
    let best = raw, bestN = 0;
    for (const [g, n] of Object.entries(counts)) if (n > bestN) { best = g; bestN = n; }
    return bestN >= Math.ceil(this.history.length * 0.6) ? best : this.current;
  }

  update(raw, now) {
    const voted = this.vote(raw);
    let cast = null;

    if (voted !== this.current) {
      // 放開：如果原本的手勢已經集氣到可施放 → 放出普通魔法
      if (castable(this.current) && !this.spent && !this.fired && now - this.since >= this.readyMs) {
        cast = { gesture: this.current, charged: false };
      }
      if (castable(this.current)) this.recent = { gesture: this.current, endedAt: now, cast: this.spent || !!cast || now - this.lastCast < 300 };
      this.current = voted;
      this.since = now;
      this.spent = false;
      this.fired = false;
    } else if (castable(voted) && !this.spent && now - this.since >= this.fullMs) {
      cast = { gesture: voted, charged: true };
      this.spent = true;
    }
    if (cast) this.lastCast = now;

    const held = now - this.since;
    const active = castable(this.current) && !this.spent;
    return {
      gesture: this.current,
      progress: active ? Math.min(1, held / this.fullMs) : 0,
      ready: active && held >= this.readyMs,
      spent: this.spent,
      cast,
    };
  }
}

// ───────────── 往前推＝單擊施放 ─────────────

/** 往前推的靈敏度：手在 windowMs 內要變大幾倍才算推 */
export const PUSH_LEVELS = {
  low: { label: '低', ratio: 1.3 },
  mid: { label: '中', ratio: 1.2 },
  high: { label: '高', ratio: 1.12 },
};

/**
 * 偵測施法手「快速往鏡頭推」：
 *   手在畫面上的大小（手腕、食指根、小指根的三角形，手指彎不彎都不影響）
 *   在 windowMs 內變大到 ratio 倍 → 算一次推。
 *   只是把手掌轉向鏡頭也會變大，所以另外檢查三角形的形狀（shape）沒有明顯改變。
 *   連續兩幀都超過才算，避免單幀雜訊；推完有冷卻時間。
 */
export class PushDetector {
  constructor({ ratio = 1.2, windowMs = 320, cooldownMs = 450, warmupMs = 150, shapeTol = 0.2 } = {}) {
    Object.assign(this, { ratio, windowMs, cooldownMs, warmupMs, shapeTol });
    this.reset();
  }

  reset() {
    this.samples = [];
    this.seenSince = 0;
    this.coolUntil = 0;
    this.level = 0; // 目前變大的倍數（給畫面顯示用）
    this.rejectedAt = -Infinity;
    this.firedAt = -Infinity;
  }

  /** size：手的大小（沒看到手給 0）；shape：形狀比例。回傳 true＝這一幀偵測到往前推 */
  update(size, shape, now) {
    if (!(size > 0)) {
      this.samples = [];
      this.seenSince = 0;
      this.level = 0;
      return false;
    }
    const last = this.samples[this.samples.length - 1];
    if (last && now - last.t > this.windowMs) { this.samples = []; this.seenSince = now; } // 中斷太久（暫停、校準），舊資料不能當基準
    if (!this.seenSince) this.seenSince = now;
    this.samples.push({ t: now, s: size, k: shape });
    while (this.samples.length > 2 && now - this.samples[0].t > this.windowMs) this.samples.shift();

    const n = this.samples.length;
    if (n < 3) { this.level = 1; return false; }
    // 視窗裡（不含最新兩幀）最小的那一幀當基準
    let base = this.samples[0];
    for (let i = 1; i < n - 2; i++) if (this.samples[i].s < base.s) base = this.samples[i];
    const a = this.samples[n - 2], b = this.samples[n - 1];
    this.level = Math.min(a.s, b.s) / base.s;

    if (now - this.seenSince < this.warmupMs || now < this.coolUntil) return false;
    const sameShape = (p) => Math.abs(p.k / base.k - 1) <= this.shapeTol;
    if (this.level >= this.ratio) {
      if (sameShape(a) && sameShape(b)) {
        this.coolUntil = now + this.cooldownMs;
        this.firedAt = now;
        this.samples = [b];
        return true;
      }
      this.rejectedAt = now; // 變大夠多但形狀變了（像在轉手），沒算
    }
    return false;
  }
}

// ───────────── 左右手 ─────────────

export const HANDS = ['Left', 'Right'];
export const other = (side) => (side === 'Left' ? 'Right' : 'Left');

/**
 * 把 MediaPipe 偵測到的手分配成左手／右手。
 * hands: [{ landmarks, world, label('Left'|'Right'|undefined), score }]
 * 回傳 { Left: hand|null, Right: hand|null }
 * 規則：先用 MediaPipe 的標籤（依 flip 對調）；兩隻手被標成同一邊時，改用畫面位置判斷
 * （鏡像後畫面右邊那隻 = 右手）。
 */
export function resolveHands(hands, flip = CONFIG.handFlip) {
  const out = { Left: null, Right: null };
  if (!hands?.length) return out;
  const mx = (h) => 1 - h.landmarks[0].x; // 鏡像後的 x，越大越靠畫面右側
  const sideOf = (h) => {
    if (h.label !== 'Left' && h.label !== 'Right') return mx(h) >= 0.5 ? 'Right' : 'Left';
    return flip ? other(h.label) : h.label;
  };
  if (hands.length === 1) {
    out[sideOf(hands[0])] = hands[0];
    return out;
  }
  const [a, b] = hands;
  let sa = sideOf(a), sb = sideOf(b);
  if (sa === sb) {
    sa = mx(a) >= mx(b) ? 'Right' : 'Left';
    sb = other(sa);
  }
  out[sa] = a;
  out[sb] = b;
  return out;
}
