import { CRIT_PER_POINT, MAX_CRIT_CHANCE, MAX_CRIT_POINTS, formatRate } from './critical-stats.js';

// 角色等級、未用經驗與技能配點均保存在此瀏覽器；不包含單局裝備。
export const PLAYER_SAVE_KEY = 'fingertip-arcana.player.v1';
export const KILL_XP = Object.freeze({ grunt: 12, runner: 15, brute: 28, wolf: 18, plant: 20, grunt_sentinel: 18, wolf_alpha: 24, brute_cinder: 33, brute_shard: 25, boss: 125, boss_forest: 165, boss_volcano: 215,
  frost_wolf: 34, frost_archer: 38, frost_golem: 43, frost_goblin: 37, boss_frost: 260,
  storm_runner: 40, storm_mage: 45, storm_guard: 49, storm_robot: 48, boss_storm: 315,
  eclipse_knight: 51, eclipse_eye: 57, eclipse_shard: 47, eclipse_doll: 55, boss_eclipse: 380,
});
export const xpForLevel = (level) => 28 + 14 * (level - 1) + Math.floor(1.5 * (level - 1) ** 1.55);
const LEGACY_KEYS = ['damage', 'area', 'vitality', 'ward'];
const EMPTY = Object.freeze({ damage: 0, area: 0, vitality: 0, ward: 0, crit: 0 });
export const SKILLS = Object.freeze({
  damage: Object.freeze({ title: '法術攻擊', gain: '+2%', image: 'fire-staff' }),
  area: Object.freeze({ title: '法術半徑', gain: '+2%', image: 'star-tome' }),
  vitality: Object.freeze({ title: '結界生命上限', gain: '+5 點', image: 'stone-armor' }),
  ward: Object.freeze({ title: '受傷減免', gain: '+1 個百分點', image: 'silver-vine', cap: 30, capLabel: '減免上限 30%' }),
  crit: Object.freeze({ title: '爆擊率', gain: `+${formatRate(CRIT_PER_POINT).replace('%', '')} 個百分點`, image: 'volcano-lord-staff', cap: MAX_CRIT_POINTS, capLabel: `爆擊率上限 ${formatRate(MAX_CRIT_CHANCE)}` }),
});
function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export class PlayerProgress {
  constructor(storage = browserStorage()) {
    this.storage = storage;
    this.level = 1;
    this.xp = 0;
    this.spent = { ...EMPTY };
    try {
      const saved = JSON.parse(storage?.getItem(PLAYER_SAVE_KEY) ?? 'null');
      if (![1, 2, 3].includes(saved?.v) || !Number.isSafeInteger(saved.level) || saved.level < 1 || saved.level > 1e6) return;
      if (!Number.isSafeInteger(saved.xp) || saved.xp < 0 || saved.xp >= xpForLevel(saved.level)) return;
      this.level = saved.level;
      this.xp = saved.xp;
      if (saved.v >= 2 && saved.spent && typeof saved.spent === 'object') {
        const keys = saved.v === 2 ? LEGACY_KEYS : Object.keys(EMPTY);
        const entries = keys.map(k => [k, saved.spent[k]]);
        const valid = entries.every(([k, n]) => Number.isSafeInteger(n) && n >= 0 && n <= (SKILLS[k].cap ?? saved.level - 1));
        if (valid && entries.reduce((sum, [, n]) => sum + n, 0) <= saved.level - 1) {
          this.spent = { ...EMPTY, ...Object.fromEntries(entries) };
        }
      }
      // 舊版 1 的自動加成照舊換成自由配點。舊版 2 的四種配點原樣保留，爆擊配置從零開始。
    } catch { /* 不可儲存時仍可遊玩 */ }
  }
  get nextXp() { return xpForLevel(this.level); }
  get points() { return this.level - 1 - Object.values(this.spent).reduce((sum, n) => sum + n, 0); }
  get damagePercent() { return this.spent.damage * 2; }
  get areaPercent() { return this.spent.area * 2; }
  get critPoints() { return this.spent.crit; }
  get critBonus() { return this.critPoints * CRIT_PER_POINT; }
  get wardPercent() { return this.spent.ward; }
  get damage() { return 1 + this.damagePercent / 100; }
  get area() { return 1 + this.areaPercent / 100; }
  get ward() { return this.wardPercent / 100; }
  get maxHp() { return 100 + this.spent.vitality * 5; }
  canSpend(key) {
    return Object.hasOwn(SKILLS, key) && this.points > 0 && this.spent[key] < (SKILLS[key].cap ?? Infinity);
  }
  spend(key) {
    if (!this.canSpend(key)) return false;
    this.spent[key]++;
    this.save();
    return true;
  }
  gainKill(type) {
    if (!Object.hasOwn(KILL_XP, type)) return 0;
    const before = this.level;
    this.xp += KILL_XP[type];
    while (this.xp >= this.nextXp) {
      this.xp -= this.nextXp;
      this.level++;
    }
    this.save();
    return this.level - before;
  }
  save() {
    try { this.storage?.setItem(PLAYER_SAVE_KEY, JSON.stringify({ v: 3, level: this.level, xp: this.xp, spent: this.spent })); }
    catch { /* 不清除這次遊玩的進度 */ }
  }
}
