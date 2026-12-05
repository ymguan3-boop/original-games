export const BASE_CRIT_CHANCE = .10;
export const MAX_CRIT_CHANCE = .50;
export const CRIT_PER_POINT = .015;
export const MAX_CRIT_POINTS = 20;
export const CRIT_MULTIPLIER = 1.75;

export function critChanceFor(points = 0, gearBonus = 0) {
  const spent = Number.isSafeInteger(points) ? Math.min(MAX_CRIT_POINTS, Math.max(0, points)) : 0;
  const gear = Number.isFinite(gearBonus) ? Math.max(0, gearBonus) : 0;
  return Math.min(MAX_CRIT_CHANCE, +(BASE_CRIT_CHANCE + CRIT_PER_POINT * spent + gear).toFixed(6));
}
export function formatRate(fraction) {
  return `${Number((fraction * 100).toFixed(2))}%`;
}
