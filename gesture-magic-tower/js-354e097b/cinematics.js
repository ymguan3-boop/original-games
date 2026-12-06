const dialog=document.querySelector('#game-cinematic');
const video=dialog.querySelector('video');
const skip=dialog.querySelector('[data-cine-skip]');
const sound=dialog.querySelector('[data-cine-sound]');
const replay=document.querySelector('#btn-intro-replay');
const names={intro:'開場動畫',ending:'破關動畫'};
const key='gesture-magic-tower.intro-seen.v1';
let active=null;
let timer=0, stalled=0;
function clearTimers(){clearTimeout(timer);clearTimeout(stalled);}
function stop(){
  if(dialog.open) dialog.close();
}
dialog.addEventListener('close',()=>{
  const after=active?.done;
  clearTimers();
  active=null;
  video.pause();video.removeAttribute('src');video.load();
  after?.();
});
skip.addEventListener('click',stop);
sound.addEventListener('click',()=>{
  video.muted=!video.muted;
  updateSound();
  if(video.paused) video.play().catch(stop);
});
function updateSound(){
  sound.textContent=video.muted?'開啟影片聲音':'關閉影片聲音';
  sound.setAttribute('aria-pressed',String(!video.muted));
}
video.addEventListener('playing',()=>clearTimeout(stalled));
video.addEventListener('waiting',()=>{
  clearTimeout(stalled);
  if(active) stalled=setTimeout(stop,3800);
});
video.addEventListener('error',()=>{if(active)stop();});
video.addEventListener('ended',stop);
function play(clip,done,auto){
  if(active||!dialog.showModal){done?.();return;}
  if(auto&&matchMedia('(prefers-reduced-motion: reduce)').matches){done?.();return;}
  active={done};
  dialog.setAttribute('aria-label',names[clip]);
  dialog.querySelector('[data-cine-heading]').textContent=names[clip];
  video.muted=auto;
  updateSound();
  skip.textContent=clip==='ending'?'跳過・查看結算':'跳過・進入選關';
  dialog.showModal();skip.focus({preventScroll:true});
  const extension=video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"')?'mp4':'webm';
  const asset=clip==='intro'?'intro-hand-v2':clip;
  video.src=new URL('../cinematics/'+asset+'.'+extension,import.meta.url).href;
  timer=setTimeout(stop,23500);
  stalled=setTimeout(stop,4000);
  video.play().catch(()=>{
    if(active&&!video.muted){video.muted=true;updateSound();video.play().catch(stop);}
    else if(active)stop();
  });
}
replay.addEventListener('click',()=>play('intro',null,false));
export function showIntroOnce(){
  try{
    if(sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,'yes');
  }catch{}
  play('intro',null,true);
}
export function showEnding(done){play('ending',done,true);}
