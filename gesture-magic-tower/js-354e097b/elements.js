// Element rules are shared by combat and UI. Unlisted matchups are neutral.
export const WEAKNESS_MULTIPLIER = 1.7;

export const ELEMENTS = Object.freeze(Object.fromEntries(
  Object.entries({
    fire:      { name:'火',   color:'#ff9d52' },
    lightning: { name:'雷',   color:'#ffd778' },
    ice:       { name:'冰',   color:'#9eefff' },
    void:      { name:'虛空', color:'#ce9dff' },
    holy:      { name:'聖光', color:'#fff0a2' },
    rock:      { name:'岩',   color:'#edb178' },
    metal:     { name:'金屬', color:'#cee0ef' },
    plant:     { name:'草木', color:'#adf29a' },
    shadow:    { name:'暗影', color:'#e1aded' },
    neutral:   { name:'無',   color:'#d1d8dc' },
  }).map(([id, meta]) => [id, Object.freeze(meta)])
));

export const SPELL_ELEMENTS = Object.freeze({
  open: 'fire', point: 'lightning', victory: 'ice',
  horns: 'void', thumbs: 'holy', fist: 'rock',
});

export const ENEMY_ELEMENTS = Object.freeze({
  // Older regular monsters are retained even when not used by a current stage.
  grunt: 'plant', runner: 'shadow', grunt_sentinel: 'plant',
  wolf: 'shadow', plant: 'plant', wolf_alpha: 'shadow',
  brute: 'rock', brute_cinder: 'fire', brute_shard: 'fire',
  frost_wolf: 'ice', frost_archer: 'ice', frost_golem: 'ice', frost_goblin: 'ice',
  storm_runner: 'lightning', storm_mage: 'lightning', storm_guard: 'metal', storm_robot: 'metal',
  eclipse_knight: 'shadow', eclipse_eye: 'void', eclipse_shard: 'shadow', eclipse_doll: 'void',

  boss: 'plant', boss_forest: 'plant', boss_volcano: 'fire',
  boss_frost: 'ice', boss_storm: 'lightning', boss_eclipse: 'shadow',
});

const WEAK_TO = Object.freeze({
  fire: 'ice', ice: 'fire', plant: 'fire',
  metal: 'lightning', lightning: 'rock',
  shadow: 'holy', void: 'holy', holy: 'void', rock: 'void',
});

export const getEnemyElement = enemyType =>
  Object.hasOwn(ENEMY_ELEMENTS, enemyType) ? ENEMY_ELEMENTS[enemyType] : 'neutral';
export const getEnemyWeakness = enemyType => WEAK_TO[getEnemyElement(enemyType)] ?? null;
export const getElementMultiplier = (attackElement, enemyType) =>
  attackElement && attackElement === getEnemyWeakness(enemyType) ? WEAKNESS_MULTIPLIER : 1;
