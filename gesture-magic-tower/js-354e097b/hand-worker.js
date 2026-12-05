// 背景執行緒跑手部辨識：辨識本身要花幾十毫秒，放在主執行緒的話，那幾十毫秒畫面就停住不動。
// 主執行緒把攝影機畫面轉成 ImageBitmap 丟過來，這裡辨識完把手的座標傳回去。

// MediaPipe 在 worker 裡用 importScripts 載入 wasm 載入器，但 module worker 不支援 importScripts，
// 改用同步下載＋全域 eval 頂替（載入器是一般 script，會定義全域的 ModuleFactory）
self.importScripts = (...urls) => {
  for (const url of urls) {
    const x = new XMLHttpRequest();
    x.open('GET', String(url), false);
    x.send();
    if (x.status !== 200) throw new Error(`載入失敗 ${x.status} ${url}`);
    (0, eval)(`${x.responseText}\n//# sourceURL=${url}`);
  }
};

let landmarker = null;
let usedDelegate = '';

async function init({ bundle, wasm, model, delegate }) {
  const { FilesetResolver, HandLandmarker } = await import(bundle);
  const fileset = await FilesetResolver.forVisionTasks(wasm);
  const opts = (d) => ({
    baseOptions: { modelAssetPath: model, delegate: d },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });
  try {
    landmarker = await HandLandmarker.createFromOptions(fileset, opts(delegate));
    usedDelegate = delegate;
  } catch (e) {
    if (delegate === 'CPU') throw e;
    landmarker = await HandLandmarker.createFromOptions(fileset, opts('CPU'));
    usedDelegate = 'CPU';
  }
}

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      await init(data);
      self.postMessage({ type: 'ready', delegate: usedDelegate });
    } catch (e) {
      self.postMessage({ type: 'error', message: String(e?.message ?? e) });
    }
    return;
  }
  if (data.type === 'frame') {
    const { bitmap,id } = data;
    try {
      const t0 = performance.now();
      const r = landmarker.detectForVideo(bitmap, t0);
      const ms = performance.now() - t0;
      const hands = (r.landmarks ?? []).map((landmarks, i) => {
        const h = (r.handedness ?? r.handednesses)?.[i]?.[0];
        return { landmarks, world: r.worldLandmarks?.[i], label: h?.categoryName, score: h?.score ?? 0 };
      });
      self.postMessage({ type: 'result', id, hands, ms });
    } catch (e) {
      self.postMessage({ type: 'result', id, hands: null, ms: 0, error: String(e?.message ?? e) });
    } finally {
      bitmap?.close?.(); // 一定要釋放，不然每張畫面都留在記憶體裡
    }
  }
};
