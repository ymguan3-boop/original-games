export const BOSS_AT = 120;
const bossProfile = (name, hp, score, scale, rune, color, dmg) => Object.freeze({ name, hp, score, scale, rune, color, dmg, speed: 0 });
export const BOSSES = Object.freeze({
  boss: bossProfile('哥布林王', 970, 300, 1.10, [1.45, 2.0, .32], 0x577b36, 16),
  boss_forest: bossProfile('月棘守衛', 1260, 440, 1.13, [.62, 2.4, 1.8], 0x40574d, 20),
  boss_volcano: bossProfile('熔岩王衛', 1450, 600, 1.17, [2.9, .68, .16], 0x52372c, 22),
  boss_frost: bossProfile('永霜王衛', 1690, 780, 1.17, [.38, 1.75, 3.1], 0x446584, 24),
  boss_storm: bossProfile('天穹雷王', 1940, 960, 1.20, [2.75, 1.55, .29], 0x443b66, 27),
  boss_eclipse: bossProfile('星蝕君主', 2250, 1200, 1.24, [2.52, .52, 2.4], 0x3d294c, 30),
});
export const STAGES = Object.freeze({
  1: Object.freeze({ name:'風蝕遺谷', family:'哥布林部落', enemies:['grunt','runner','grunt_sentinel'], boss:'boss', tip:'優先打斷哥布林法師' }),
  2: Object.freeze({ name:'月棘幽林', family:'月棘狼族', enemies:['wolf','plant','wolf_alpha'], boss:'boss_forest', tip:'月棘巫狼會放荊刺' }),
  3: Object.freeze({ name:'熔岩裂境', family:'熔岩魔像族', enemies:['brute','brute_shard','brute_cinder'], boss:'boss_volcano', tip:'小心黑曜投焰像' }),
  4: Object.freeze({ name:'星霜高原', family:'霜雪部族', enemies:['frost_wolf','frost_archer','frost_golem','frost_goblin'], boss:'boss_frost', tip:'注意冰晶射手蓄力' }),
  5: Object.freeze({ name:'雷鳴天城', family:'天城機械軍團', enemies:['storm_runner','storm_mage','storm_guard','storm_robot'], boss:'boss_storm', tip:'引雷術機會鎖定結界' }),
  6: Object.freeze({ name:'星蝕王庭', family:'星蝕魔偶劇團', enemies:['eclipse_knight','eclipse_eye','eclipse_shard','eclipse_doll'], boss:'boss_eclipse', tip:'優先打斷虛空瞳偶' }),
});
// Smaller timer values increase spawn and attack cadence, not onscreen crowd caps.
export const STAGE_PACING = Object.freeze([
  null,
  {spawn:3.85,minSpawn:1.37,aim:1.88,volleyRest:2.05},
  {spawn:3.60,minSpawn:1.27,aim:1.77,volleyRest:1.78},
  {spawn:3.34,minSpawn:1.17,aim:1.65,volleyRest:1.53},
  {spawn:3.10,minSpawn:1.07,aim:1.53,volleyRest:1.31},
  {spawn:2.87,minSpawn:.99,aim:1.41,volleyRest:1.12},
  {spawn:2.63,minSpawn:.91,aim:1.29,volleyRest:.94},
]);
export const FINAL_STAGE = Object.keys(STAGES).length;
export const isBossType = key => Object.hasOwn(BOSSES, key);
export const shouldSpawnBoss = (elapsed, spawned) => !spawned && elapsed >= BOSS_AT;
const BOSS_STOP_Z = -5.7;
const attackTitles = {
  boss: ['王杖震擊','部落雙震'], boss_forest: ['月棘脈衝','幽林雙棘'], boss_volcano: ['熔核地鳴','火環雙震'],
  boss_frost: ['冰川脈衝','極光雙潮'], boss_storm: ['天穹雷擊','雙雷審判'], boss_eclipse: ['黯日裂波','終夜雙裂'],
};
const advanced = {
  boss: { step: 1.64, cooldown: .55, windup: .35, interrupt: 0 },
  boss_forest: { step: 1.76, cooldown: .30, windup: .20, interrupt: 0 },
  boss_volcano: { step: 1.91, cooldown: .06, windup: .05, interrupt: 1 },
  boss_frost: { step: 2.06, cooldown: -.2, windup: -.1, interrupt: 3 },
  boss_storm: { step: 2.21, cooldown: -.38, windup: -.2, interrupt: 7 },
  boss_eclipse: { step: 2.36, cooldown: -.6, windup: -.25, interrupt: 11 },
};
function phase(rage, type) {
  const base = BOSSES[type].dmg;
  const tuning = advanced[type];
  return {
    cooldown: (rage ? 4.2 : 5.4) + (tuning?.cooldown ?? 0),
    windup: (rage ? 1.85 : 2.25) + (tuning?.windup ?? 0),
    interrupt: (rage ? 135 : 110) + base - 18 + (tuning?.interrupt ?? 0),
    damage: base + (rage ? 6 : 0), waves: rage ? 2 : 1, title: attackTitles[type][+rage],
  };
}

export class BossCycle {
  constructor(z, type = 'boss') {
    this.z = z;
    this.type = type;
    this.arrived = false;
    this.rest = 1.8;
    this.wind = null;
    this.stagger = 0;
    this.rage = false;
  }
  takeHit(n) {
    if (!this.wind || !(n > 0)) return;
    this.wind.taken += n;
    if (this.wind.taken < this.wind.interrupt) return;
    this.wind = null;
    this.rest = this.rage ? 2.8 : 3.4;
    this.stagger = 1.35;
  }
  step(dt, hpRatio) {
    this.rage ||= hpRatio <= .5;
    if (!this.arrived) {
      this.z = Math.min(BOSS_STOP_Z, this.z + dt * (advanced[this.type]?.step ?? 1.8));
      this.arrived = this.z >= BOSS_STOP_Z - 1e-5;
      return null;
    }
    if (this.wind) {
      this.wind.time += dt;
      if (this.wind.time + 1e-8 < this.wind.windup) return null;
      const attack = this.wind;
      this.wind = null;
      this.rest = phase(this.rage, this.type).cooldown;
      return attack;
    }
    this.rest -= dt;
    this.stagger = Math.max(0, this.stagger - dt);
    if (this.rest <= 0) this.wind = { ...phase(this.rage, this.type), time: 0, taken: 0 };
    return null;
  }
}
