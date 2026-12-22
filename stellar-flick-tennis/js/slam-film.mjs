// The original Three.js film's championship lift, encoded once for mobile.
export const MOBILE_SLAM_CLIP='assets/slam-film/grand-slam-mobile.mp4?v=39';
export const SLAM_CLIP='assets/slam-film/grand-slam-trophy.mp4?v=39';
export const hasGrandSlam=(majors,progress)=>majors.length===4&&majors.every(m=>progress(m.id).championships>0);
export function playSlamFilm({container,sound=true,reduced=false,onFinish=()=>{}}={}){
 const doc=container.ownerDocument,win=doc.defaultView||globalThis,prior=doc.activeElement;
 const create=(tag,cls,parent)=>{const el=doc.createElement(tag);el.className=cls;parent.append(el);return el};
 const wrap=create('section','major-film slam-film',container);wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label','四大滿貫捧盃電影');
 const video=create('video','slam-film__video',wrap);video.playsInline=true;video.muted=!sound;video.preload=reduced?'none':'auto';video.setAttribute('playsinline','');video.poster='assets/slam-film/grand-slam-poster.webp?v=39';if(!reduced)video.src=win.matchMedia?.('(max-width: 700px)')?.matches?MOBILE_SLAM_CLIP:SLAM_CLIP;
 const caption=create('div','slam-film__caption',wrap),label=create('span','major-film__label',caption);label.textContent='STELLAR TENNIS · GRAND SLAM';
 const title=create('h2','major-film__title',caption);title.textContent='四大滿貫・榮耀加冕';
 const subtitle=create('p','major-film__subtitle',caption);subtitle.textContent='澳洲 · 法國 · 溫布頓 · 美國';
 const skip=create('button','major-film__skip',wrap);skip.type='button';skip.textContent='跳過動畫';
 let closed=false,watchdog,playbackTimer;
 function dispose(){if(closed)return;closed=true;win.clearTimeout(watchdog);win.clearTimeout(playbackTimer);video.pause();video.removeAttribute('src');video.load();wrap.remove();if(prior?.isConnected)prior.focus?.()}
 function finish(){if(closed)return;dispose();onFinish()}
 function play(){if(closed)return;let p;try{p=video.play()}catch{finish();return}p?.catch(()=>{if(closed)return;video.muted=true;try{video.play()?.catch(finish)}catch{finish()}})}
 function start(){if(closed)return;win.clearTimeout(watchdog);win.clearTimeout(playbackTimer);playbackTimer=win.setTimeout(finish,10000)}
 video.addEventListener('playing',start);video.addEventListener('ended',finish);video.addEventListener('error',finish);skip.addEventListener('click',finish);
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish()}else if(e.key==='Tab'){e.preventDefault();skip.focus()}});
 skip.focus();watchdog=win.setTimeout(finish,reduced?1800:6500);
 if(!reduced)play(); // reduced motion gets the actual trophy still instead of motion
 return {dispose,skip:finish};
}
