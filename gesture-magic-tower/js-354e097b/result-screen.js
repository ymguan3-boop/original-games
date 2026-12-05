const twNumbers = new Intl.NumberFormat('zh-TW');

export function renderResult(root,{ won, title, stageName, reward, kills, score, seconds, unlockText = '', completedGame = false }) {
  const field=(id)=>root.querySelector(id);
  const text=(id,value)=>{field(id).textContent=value;};
  root.dataset.outcome = won ? 'victory' : 'defeat';
  root.dataset.completed = String(completedGame);
  const replay=field('#btn-again'), stages=field('#btn-back-to-stages'), loot=field('#btn-review-loot');
  replay.classList.toggle('primary',!completedGame);
  stages.classList.toggle('primary',completedGame);
  stages.textContent=completedGame ? '返回主畫面選關' : '重新選關';
  if (completedGame) replay.before(stages);
  else loot.after(stages);
  text('#over-title',title);
  text('#result-stage',stageName);
  text('#result-label-kills',won ? '擊破' : '擊破數');
  text('#result-label-score',won ? '分數' : '總分');
  text('#result-label-time',won ? '總時間' : '本局時間');
  text('#result-kills',twNumbers.format(kills));
  text('#result-score',twNumbers.format(score));
  text('#result-time',`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`);
  const unlock=field('#stage-unlock-note');
  const note=completedGame ? '已擊敗最終首領！建議返回主畫面，選擇想再挑戰的關卡。' : unlockText;
  unlock.hidden=!note;
  unlock.textContent=note;
  const card=field('#stage-reward'), icon=field('#result-loot-art');
  card.hidden=!won;
  const dropped = won && !!reward;
  card.dataset.drop = dropped ? 'yes' : 'no';
  card.dataset.rarity = dropped ? reward.rarity : '';
  icon.hidden=!dropped;
  if (dropped && reward.art) icon.src = new URL(`../art/inventory/${reward.art}.webp`,import.meta.url).href;
  else icon.removeAttribute('src');
  text('#result-loot-kicker','首領戰利品');
  text('#result-loot-name',dropped ? reward.name : '本次未掉落專屬裝備');
  text('#result-loot-meta',dropped ? `${reward.rarityLabel} · 已放入背包` : '');
  field('#result-loot-meta').hidden=!dropped;
}
