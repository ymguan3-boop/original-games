// MediaPipe Hand Landmarker 包裝：開攝影機、逐幀偵測、畫骨架
const BUNDLE = new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM = new URL('../vendor/mediapipe/wasm', import.meta.url).href;
const MODEL = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export class HandTracker {
  constructor(video, canvas) {
    this.video = video;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.landmarker = null;
    this.lastVideoTime = -1;
    this.result = null;
    this.mirrored = true; // 預覽畫面是否用 CSS 鏡像顯示
    this.lite = false;    // 省效能模式：骨架不畫發光（canvas 的 shadowBlur 在手機上很慢）
    this.captureSize = [640, 480];
    this.useWorker = false; // true：辨識放到背景執行緒（畫面不會因為辨識而停頓），失敗會自動退回主執行緒
    this.delegate = 'GPU';
    this.worker = null;
    this.activeFrameId = null;
    this.frameId = 0;
    this.disposed = false;
    this.initializing = false;
    this.stream = null;
    this.pending = undefined; // 背景傳回來、還沒交給遊戲的結果
    this.errors = 0;        // 背景辨識連續出錯次數
    this.waitingSince = 0;  // 第一張還沒收到結果的畫面是什麼時候送出的
    this.stats = { mode: '', delegate: '', error: '', detSum: 0, detN: 0, detMax: 0 }; // 給效能顯示（?debug）用
  }

  async init(onStatus = () => {}) {
    onStatus(1, '等待攝影機權限…');
    await this.openCamera({onStream:()=>onStatus(2, '讀取攝影機畫面…')});

    onStatus(3, '啟動手部辨識模型…');
    if (this.useWorker) {
      try {
        await this.initWorker();
        return;
      } catch (e) {
        console.warn('背景辨識啟動失敗，改在主執行緒辨識', e);
        this.worker?.terminate();
        this.worker = null;
        this.stats.error = String(e?.message ?? e);
        onStatus(3, '切換備用手部辨識模式…');
      }
    }
    await this.initMain();
  }

  async openCamera({isCurrent=()=>true,onStream=()=>{}}={}) {
    const [w,h]=this.captureSize;
    const stream=await navigator.mediaDevices.getUserMedia({
      video:{width:{ideal:w},height:{ideal:h},facingMode:'user'},audio:false,
    });
    if(this.disposed||!isCurrent()){stream.getTracks().forEach(t=>t.stop());return false;}
    this.stream?.getTracks().forEach(t=>t.stop());
    this.stream=stream;
    this.video.srcObject=stream;
    onStream();
    await this.video.play();
    this.canvas.width=this.video.videoWidth;this.canvas.height=this.video.videoHeight;
    return true;
  }

  beginVerification() {
    this.pending=undefined;
    this.result=null;
    this.activeFrameId=null;
    this.waitingSince=0;
    this.errors=0;
    this.lastVideoTime=this.video.currentTime;
    this.clear();
  }

  close() {
    this.disposed=true;
    this.beginVerification();
    this.worker?.terminate();
    this.worker=null;
    try {this.landmarker?.close();} catch {}
    this.landmarker=null;
    this.releaseCamera();
  }

  releaseCamera() {
    const stream=this.stream??this.video.srcObject;
    stream?.getTracks().forEach(t=>t.stop());
    if(this.video.srcObject===stream)this.video.srcObject=null;
    this.stream=null;
  }

  retryDetector(){
    if(this.initializing||this.disposed)return;
    if(this.worker)this.fallbackToMain('手勢辨識重試');
    else this.recoverMain('手勢辨識重試');
  }

  /** 在主執行緒建立辨識器 */
  async initMain(delegate=this.delegate) {
    const { FilesetResolver, HandLandmarker } = await import(BUNDLE);
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
    if(this.disposed)return;
    let model;
    try {
      model=await HandLandmarker.createFromOptions(fileset, opts(delegate));
    } catch (e) {
      if(delegate==='CPU'||this.disposed)throw e;
      console.warn(`${delegate} 模式失敗，改用 CPU`, e);
      delegate='CPU';
      model=await HandLandmarker.createFromOptions(fileset, opts(delegate));
    }
    if(this.disposed){model?.close();return;}
    this.landmarker=model;
    this.stats.delegate=delegate;
    this.stats.mode = this.stats.error ? '主執行緒（背景失敗）' : '主執行緒';
  }

  /** 背景執行緒在遊戲中出問題：關掉它，改在主執行緒辨識（載入期間 detect() 先回傳 undefined） */
  fallbackToMain(why) {
    if (!this.worker) return;
    console.warn('背景辨識失敗，改在主執行緒辨識：', why);
    this.worker.terminate();
    this.worker = null;
    this.beginVerification();
    this.recoverMain(why);
  }

  recoverMain(why) {
    if(this.disposed||this.initializing)return;
    try {this.landmarker?.close();} catch {}
    this.landmarker=null;
    this.stats.error=String(why);
    this.stats.mode='切換到主執行緒中…';
    this.initializing=true;
    this.initMain('CPU').catch(e=>{
      console.warn(e);this.stats.mode='辨識無法啟動';this.stats.error=String(e?.message??e);
    }).finally(()=>{this.initializing=false;});
  }

  initWorker() {
    return new Promise((resolve, reject) => {
      const w = new Worker(new URL('./hand-worker.js', import.meta.url), { type: 'module' });
      this.worker = w;
      const timer = setTimeout(() => reject(new Error('背景辨識啟動逾時')), 30000);
      w.onerror = (e) => { clearTimeout(timer); reject(e.error ?? new Error(e.message || 'worker error')); };
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') {
          clearTimeout(timer);
          this.stats.mode = '背景執行緒';
          this.stats.delegate = data.delegate;
          w.onmessage = ({ data: d }) => { if(this.worker===w)this.onWorkerResult(d); };
          w.onerror = (e) => this.fallbackToMain(e.message || 'worker 當掉');
          resolve();
        } else if (data.type === 'error') {
          clearTimeout(timer);
          reject(new Error(data.message));
        }
      };
      w.postMessage({ type: 'init', bundle: BUNDLE, wasm: WASM, model: MODEL, delegate: this.delegate });
    });
  }

  onWorkerResult(d) {
    if (d.type !== 'result'||d.id!==this.activeFrameId||this.activeFrameId===null) return;
    this.activeFrameId = null;
    this.waitingSince = 0;
    if (!d.hands) { // 辨識出錯
      this.stats.error = d.error;
      if (++this.errors >= 3) this.fallbackToMain(d.error);
      return;
    }
    this.errors = 0;
    this.record(d.ms);
    this.pending = d.hands;
  }

  /** 把目前的攝影機畫面送去背景辨識（一次只送一張，辨識完才送下一張） */
  sendFrame() {
    const now = performance.now();
    if (this.activeFrameId!==null) {
      if(now - this.waitingSince > 4000)this.fallbackToMain('背景辨識 4 秒沒有回應');
      return;
    }
    if (this.video.readyState < 2 || this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime=this.video.currentTime;
    const w=this.worker,id=++this.frameId;
    this.activeFrameId=id;
    this.waitingSince=now;
    if(typeof createImageBitmap!=='function'){this.fallbackToMain('裝置不支援背景影格');return;}
    const failed=()=>{
      if(this.worker!==w||this.activeFrameId!==id)return;
      this.activeFrameId=null;this.waitingSince=0;
      if(++this.errors>=3)this.fallbackToMain('無法傳送攝影機影格');
    };
    createImageBitmap(this.video).then(bitmap=>{
      if(this.worker!==w||this.activeFrameId!==id){bitmap.close();return;}
      try {w.postMessage({type:'frame',id,bitmap},[bitmap]);}
      catch {bitmap.close();failed();}
    },failed);
  }

  /**
   * 只有影片有新畫面時才偵測；沒有新畫面回傳 undefined。
   * 回傳陣列 [{ landmarks, world, label: 'Left'|'Right'（MediaPipe 原始標籤）, score }]，沒有手時是空陣列
   */
  detect() {
    if (this.disposed)return undefined;
    if (this.worker) {
      this.sendFrame();
      const r = this.pending;
      this.pending = undefined;
      if (r) this.result = r;
      return r;
    }
    if (!this.landmarker || this.video.readyState < 2) return undefined;
    if (this.video.currentTime === this.lastVideoTime) return undefined;
    this.lastVideoTime = this.video.currentTime;
    const t0 = performance.now();
    let r;
    try {r=this.landmarker.detectForVideo(this.video,t0);}
    catch(e) {
      if(this.stats.delegate!=='CPU')this.recoverMain(e?.message??e);
      else this.stats.error=String(e?.message??e);
      return undefined;
    }
    this.record(performance.now() - t0);
    const hands = (r.landmarks ?? []).map((landmarks, i) => {
      const h = (r.handedness ?? r.handednesses)?.[i]?.[0];
      return { landmarks, world: r.worldLandmarks?.[i], label: h?.categoryName, score: h?.score ?? 0 };
    });
    this.result = hands;
    return hands;
  }

  /** 記下一次辨識花的時間 */
  record(ms) {
    const s = this.stats;
    s.detSum += ms; s.detN++; s.detMax = Math.max(s.detMax, ms);
  }

  clear() { this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height); }

  /** 畫一隻手；tag 是顯示在手腕旁的文字（例如「左」） */
  drawHand(lm, color = '#7df9ff', states = null, tag = '') {
    const { ctx, canvas } = this;
    if (!lm) return;
    const W = canvas.width, H = canvas.height;
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = this.lite ? 0 : 8;
    ctx.beginPath();
    for (const [a, b] of CONNECTIONS) {
      ctx.moveTo(lm[a].x * W, lm[a].y * H);
      ctx.lineTo(lm[b].x * W, lm[b].y * H);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    const tips = [4, 8, 12, 16, 20];
    for (let i = 0; i < 21; i++) {
      const t = tips.indexOf(i);
      ctx.fillStyle = t >= 0 && states ? (states[t] ? '#7dff9b' : '#ff5c7a') : '#ffffff';
      ctx.beginPath();
      ctx.arc(lm[i].x * W, lm[i].y * H, t >= 0 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tag) {
      // 畫布被 CSS 左右翻轉時，文字要再翻一次才不會反過來
      ctx.save();
      ctx.translate(lm[0].x * W, lm[0].y * H + 26);
      if (this.mirrored) ctx.scale(-1, 1);
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText(tag, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(tag, 0, 0);
      ctx.restore();
    }
  }
}
