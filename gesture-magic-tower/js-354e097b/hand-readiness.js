// Stage entry uses real detector results; footage stays in the player's browser.
export class HandReadinessError extends Error {
  constructor(code,message) { super(message); this.name='HandReadinessError'; this.code=code; }
}
const HAS_HAND = '偵測到手了，請再保持一下。';
const NO_HAND = '請把一隻手伸進鏡頭，讓手掌和手指都看得見。';
export const CAMERA_STAGE_STEPS = 3;

export function hasLiveCamera(video) {
  return !!video?.srcObject?.getVideoTracks?.().some(track=>track.readyState==='live');
}
export function hasUsableHand(hands) {
  return Array.isArray(hands) && hands.some(({landmarks}={})=>
    landmarks?.length>=21 && [0,4,5,8,9,12,16,17,20].every(i=>
      Number.isFinite(landmarks[i]?.x)&&Number.isFinite(landmarks[i]?.y)) &&
    Math.hypot(landmarks[0].x-landmarks[9].x,landmarks[0].y-landmarks[9].y)>.018);
}

const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
export async function verifyHandReadiness(tracker,{
  alive=()=>true, report=()=>{}, draw=()=>{}, visible=()=>document.visibilityState!=='hidden',
  now=()=>performance.now(), wait=delay, timeout=14000,
}={}) {
  const video=tracker?.video;
  if(!alive())return false;
  if(!hasLiveCamera(video))throw new HandReadinessError('camera','攝影機已中斷。請重試開啟攝影機。');
  // Invalidate replies sent before this entry. A pre-load frame cannot unlock combat.
  tracker.beginVerification();
  let baseline=video.currentTime, showStep=-1, showText='', haveFrame=false, liveResult=false;
  let count=0, first=0, last=0, activeTime=0, prev=now(), wasVisible=false, nextPlay=0;
  const publish=(step,text)=>{
    if(step===showStep&&text===showText)return;
    showStep=step;showText=text;report(step,text);
  };
  publish(0,'正在確認攝影機畫面…');
  while(alive()) {
    const t=now();
    if(!visible()) {
      prev=t;
      if(wasVisible){wasVisible=false;count=0;}
      await wait(100);
      continue;
    }
    if(!wasVisible){
      wasVisible=true;prev=t;
      baseline=video.currentTime;
      haveFrame=false;liveResult=false;
      tracker.beginVerification();
      publish(0,'正在確認攝影機畫面…');
    }
    activeTime+=Math.min(500,Math.max(0,t-prev));prev=t;
    if(!hasLiveCamera(video))throw new HandReadinessError('camera','攝影機已中斷。請重試開啟攝影機。');
    if(video.paused&&t>=nextPlay){
      nextPlay=t+1800;
      try {Promise.resolve(video.play()).catch(()=>{});} catch { /* A retry can reopen the device. */ }
    }
    if(video.readyState>=2&&video.videoWidth&&video.currentTime!==baseline){
      if(!haveFrame){haveFrame=true;publish(1,NO_HAND);}
    }
    if(haveFrame){
      draw(video);
      let hands;
      try {hands=tracker.detect();} catch {
        // A model may be recovering from a worker/GPU problem; do not bypass the gate.
      }
      if(Array.isArray(hands)){
        liveResult=true;
        if(hasUsableHand(hands)){
          if(!count||t-last>1300){first=t;count=0;}
          last=t;
          count++;
          publish(2,HAS_HAND);
          if(count>=3&&t-first>=100){publish(3,'手勢辨識已就緒。');return true;}
        }else{
          count=0;
          publish(1,NO_HAND);
        }
      }else if(count&&t-last>1300){
        count=0;publish(1,NO_HAND);
      }
    }
    if(activeTime>=timeout){
      if(!haveFrame)throw new HandReadinessError('frame','攝影機尚未送出新畫面。請檢查權限或切回遊戲後重試。');
      if(!liveResult)throw new HandReadinessError('detector','手勢辨識暫時沒有回應，請重試。');
      throw new HandReadinessError('hand','還沒穩定辨識到手。請讓手指完整入鏡，再按重試。');
    }
    await wait(70);
  }
  return false;
}
