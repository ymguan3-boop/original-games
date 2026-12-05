// 只報告已完成步驟，不把未知的等待時間換成假百分比。
export const LOADING_STAGES = Object.freeze({
  game: ['載入遊戲程式…', '準備魔物與法術素材…', '建立 3D 場景…', '編譯場景與法術材質…', '預備戰鬥特效…'],
  camera: ['載入手勢偵測程式…', '等待攝影機權限…', '讀取攝影機畫面…', '啟動手部辨識模型…'],
});

export function showLoading(root, mode, completed, label) {
  const list = LOADING_STAGES[mode];
  if (!list || !Number.isInteger(completed) || completed < 0 || completed > list.length) {
    throw new RangeError('Unknown loading milestone');
  }
  const phase = root.querySelector('[data-load-phase]');
  const count = root.querySelector('[data-load-count]');
  const meter = root.querySelector('[data-load-progress]');
  meter.max = list.length;
  meter.value = completed;
  const ready = completed === list.length;
  root.dataset.loadMode = mode;
  root.dataset.loadReady = String(ready);
  root.classList.remove('hidden');
  const visible = label ?? list[completed] ?? '已就緒';
  if (phase.textContent !== visible) phase.textContent = visible;
  count.textContent = `已完成 ${completed}／${list.length} 步驟`;
}

export function hideLoading(root) {
  root.classList.add('hidden');
  delete root.dataset.loadMode;
  delete root.dataset.loadReady;
}

// 先讓瀏覽器畫出下一個真實階段，再執行較重的 WebGL 暖機。
export function yieldLoadingFrame() {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 100);
    requestAnimationFrame(() => setTimeout(() => { clearTimeout(timer); resolve(); }, 0));
  });
}

// Each completion moves the meter once. A required failure never reaches commit.
export async function waitForStageAssets(jobs, report) {
  let completed=0, failed=false;
  try {
    await Promise.all(jobs.map(async ([label, task]) => {
      let ready=false;
      try { ready=await task(); } catch { /* report a human-readable category below */ }
      if (!ready) throw new Error(label);
      if (!failed) report(++completed,label);
    }));
  } catch (error) {
    failed=true;
    throw error;
  }
}

export function showStageLoader(root, stageName, total) {
  root.querySelector('[data-stage-load-title]').textContent=stageName;
  root.querySelector('[data-stage-load-status]').textContent='載入場景與戰鬥素材…';
  root.querySelector('[data-stage-load-count]').textContent=`0／${total} 項`;
  const progress=root.querySelector('progress');
  progress.max=total;
  progress.value=0;
  root.querySelector('[data-stage-load-retry]').hidden=true;
  root.querySelector('[data-stage-load-actions]').hidden=false;
  root.dataset.phase='loading';
  root.classList.remove('hidden');
  root.querySelector('[data-stage-load-title]').focus({preventScroll:true});
}

export function updateStageLoader(root,count,label,{waiting=false}={}) {
  const progress=root.querySelector('progress');
  progress.value=count;
  root.querySelector('[data-stage-load-count]').textContent=`${count}／${progress.max} 項`;
  root.querySelector('[data-stage-load-status]').textContent=waiting?label:`已就緒：${label}`;
}

export function failStageLoader(root,label) {
  root.dataset.phase='error';
  root.querySelector('[data-stage-load-status]').textContent=`「${label}」未能載入，戰鬥尚未開始。請重試，或返回上一頁。`;
  root.querySelector('[data-stage-load-retry]').hidden=false;
  root.querySelector('[data-stage-load-actions]').hidden=false;
  root.querySelector('[data-stage-load-retry]').focus({preventScroll:true});
}


// Optional model assets have a complete procedural substitute. Never block
// a ready scene because an enhancement's download is still stalled.
export function settleEnhancement(promise, deadline=8000) {
  return new Promise(resolve=>{
    const timer=setTimeout(resolve,deadline);
    const done=()=>{clearTimeout(timer);resolve();};
    Promise.resolve(promise).then(done,done);
  });
}
