import { showIntroOnce, showEnding } from './cinematics.js?v=opening-hand-v2';
import { BreachChipField } from './breach-chips.js';
// 主程式：手勢、瞄準與戰鬥流程
import * as THREE from 'three';
import { World, MobileQualityMonitor } from './scene.js';
import { LiteWorld } from './lite-world.js';
import { SpellCaster, SPELLS, CHARGED_RADIUS, preloadSpellArt } from './spells.js';
import {
  features, statesFromFeatures, classifyStates, calibrate, applyConfig, CONFIG,
  resolveHands, ChargeStabilizer, PushDetector, PUSH_LEVELS, HANDS, other, G,
} from './gestures.js';
import { initAudio, play, playBossEntrance } from './sfx.js';
import { renderResult } from './result-screen.js';
import { StageMusic, DEFAULT_BGM_VOLUME } from './stage-music.js';
import { ELEMENTS, getEnemyElement, getEnemyWeakness } from './elements.js';
import { ClearedStages, StagePicker, STAGE_SAVE_KEY } from './stage-picker.js';
import { KEEP_MATS } from './enemies.js';
import { Leaderboard, newRunId } from './leaderboard.js';
import { CastingBanner, preloadCastArt } from './casting-banner.js';
import { PlayerProgress } from './progression.js';
import { critChanceFor, formatRate } from './critical-stats.js';
import { TrainingUI } from './training-ui.js';
import { createBrowserLoot, LOOT_SAVE_KEY } from './loot.js';
import { InventoryUI, isCriticalHealth, loadAutoEquipPref, loadHealPrefs } from './inventory-ui.js';
import { hideLoading, showLoading, yieldLoadingFrame, showStageLoader, updateStageLoader, failStageLoader, waitForStageAssets, settleEnhancement } from './loading.js';
import { CAMERA_STAGE_STEPS, HandReadinessError, hasLiveCamera, verifyHandReadiness } from './hand-readiness.js';

import { STAGES, BOSS_AT, FINAL_STAGE, isBossType, shouldSpawnBoss } from './stage-one.js';
import { HitFeedback, appliedLoss } from './hit-feedback.js';
import { preloadMonsterStage, preloadWaveArt } from './monster-sprites.js';
import { selectPropAtlas } from './scenery-sprites.js';

const $ = (s) => document.querySelector(s);
const castingBanner = new CastingBanner($('#casting-banner'));
const ui = {
  start: $('#start'), status: $('#status'), loading: $('#startup-load'), btnCam: $('#btn-cam'), btnKbd: $('#btn-kbd'), btnRank: $('#btn-rank'), btnTraining: $('#btn-training-menu'),
  legend: $('#legend'), hpFill: $('#hp-fill'), hpText: $('#hp-text'), kills: $('#kills'), score: $('#score'), time: $('#time'),
  combo: $('#combo'), cam: $('#cam'), video: $('#video'), overlay: $('#overlay'),
  gLabel: $('#gesture-label'), ring: $('#hold-ring circle.fg'), flash: $('#flash'), dmg: $('#dmg-layer'),
  stageLabel: $('#stage-label'), targetElement: $('#target-element'), bossHud: $('#boss-hud'), bossName: $('#boss-name'), bossAction: $('#boss-action'),
  bossHp: $('#boss-hp'), bossHpText: $('#boss-hp-text'), overTitle: $('#over-title'),
  btnNext: $('#btn-next-stage'), btnReviewLoot: $('#btn-review-loot'), btnStages: $('#btn-back-to-stages'),
  banner: $('#banner'), hint: $('#hint'), over: $('#over'), btnAgain: $('#btn-again'),
};
const SIDE_TEXT = { Left: '左', Right: '右' };
const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches; // 手機、平板
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const MOBILE_GRAPHICS = IS_TOUCH || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const URL_PARAMS = new URLSearchParams(location.search);
document.body.classList.toggle('touch', IS_TOUCH);
const settings = $('#game-settings');
const stageMusic = new StageMusic();
const musicChoice = $('#music-enabled');
const musicRetry = $('#btn-music-retry');
const musicStatus = $('#music-status');
const musicVolume = $('#music-volume');
const musicVolumeValue = $('#music-volume-value');
function syncMusicPrompt(status = stageMusic.status) {
  const blocked = musicChoice.checked && ['locked','suspended'].includes(status);
  musicRetry.classList.toggle('hidden', !blocked);
  const text = !musicChoice.checked ? '音樂已關閉' : stageMusic.volume === 0 ? '音樂音量為 0%' : blocked ? '音樂未啟動，可點「啟用音樂」'
    : status === 'playing' ? '背景音樂播放中' : '';
  if (musicStatus.textContent !== text) musicStatus.textContent = text;
}
function wakeStageMusic() {
  if (!musicChoice.checked) return;
  // iOS/Android can require a fresh gesture after camera permissions or interruptions.
  stageMusic.unlock().then(() => syncMusicPrompt(), () => syncMusicPrompt());
}
stageMusic.onStatusChange = syncMusicPrompt;
musicRetry.addEventListener('click', wakeStageMusic);
function resumeMusicOnGesture(event) {
  if (!event.isTrusted || (event.type === 'keydown' && event.repeat) || musicRetry.contains(event.target)) return;
  if (['locked','suspended'].includes(stageMusic.status)) wakeStageMusic();
}
// A tap/click, keyboard action or the retry control can restore interrupted audio.
document.addEventListener('click', resumeMusicOnGesture, {capture:true});
document.addEventListener('keydown', resumeMusicOnGesture, {capture:true});
const MUSIC_KEY = 'gesture-tower.music.v1';
const MUSIC_VOLUME_KEY = 'gesture-tower.music-volume.v1';
try { musicChoice.checked = localStorage.getItem(MUSIC_KEY) !== 'off'; } catch { /* 允許不儲存設定。 */ }
stageMusic.setEnabled(musicChoice.checked);
let savedVolume = Math.round(DEFAULT_BGM_VOLUME*100);
try {
  const stored = localStorage.getItem(MUSIC_VOLUME_KEY);
  if (stored!==null && /^\d{1,3}$/.test(stored)) savedVolume = Math.min(100, +stored);
} catch { /* 背景音樂音量仍可在本次調整。 */ }
musicVolume.value = String(savedVolume);
function applyMusicVolume() {
  const percent = +musicVolume.value;
  musicVolumeValue.textContent = `${percent}%`;
  musicVolume.setAttribute('aria-valuetext',`${percent}%`);
  stageMusic.setVolume(percent/100);
  syncMusicPrompt();
}
applyMusicVolume();
musicVolume.addEventListener('input', () => {
  applyMusicVolume();
  if (musicChoice.checked && stageMusic.volume > 0 && ['locked','suspended'].includes(stageMusic.status)) wakeStageMusic();
});
musicVolume.addEventListener('change', () => {
  try { localStorage.setItem(MUSIC_VOLUME_KEY, musicVolume.value); } catch { /* 本局仍有效。 */ }
});
musicChoice.addEventListener('change', () => {
  const enabled = musicChoice.checked;
  stageMusic.setEnabled(enabled);
  if (enabled) wakeStageMusic();
  syncMusicPrompt();
  try { localStorage.setItem(MUSIC_KEY, enabled ? 'on' : 'off'); } catch { /* 本局仍有效。 */ }
});
function closeSettings() { settings.open = false; }
document.addEventListener('click', (event) => {
  if (settings.open && !settings.contains(event.target)) closeSettings();
});
document.addEventListener('keydown', (event) => {
  if (settings.open && event.key === 'Escape') {
    event.preventDefault();
    closeSettings();
    $('#btn-settings').focus();
  }
});

const clearedStages = new ClearedStages();
showLoading(ui.loading, 'game', 1);
let preloadDeadline;
let assetsWithinBudget = false;
try {
  assetsWithinBudget = await Promise.race([
    Promise.allSettled([preloadMonsterStage(clearedStages.latestPlayable()), preloadSpellArt()]).then(() => true),
    new Promise((resolve) => { preloadDeadline = setTimeout(() => resolve(false), 2500); }),
  ]);
} finally {
  clearTimeout(preloadDeadline);
}
showLoading(ui.loading, 'game', 2, assetsWithinBudget ? undefined : '建立場景，素材繼續載入…');
await yieldLoadingFrame();
let world;
try {
  world = new World($('#stage'), { mobile: MOBILE_GRAPHICS });
} catch (error) {
  console.warn('3D graphics unavailable; using the compatibility renderer.',error);
  try { world = new LiteWorld($('#stage')); }
  catch (fallbackError) {
    console.error(fallbackError);
    hideLoading(ui.loading);
    ui.status.textContent = '此瀏覽器無法建立遊戲畫面，請用 Chrome 或 Safari 開啟後重試。';
    throw fallbackError;
  }
}
document.body.dataset.graphicsMode = world.lite ? 'lite' : '3d';
const liteButton = $('#btn-lite-graphics');
function syncGraphicsStatus() {
  const line = $('#graphics-status');
  if (!line) return;
  if (world.lite) {
    line.textContent = '相容畫面（2D）：不影響進度';
    return;
  }
  const canvas = world.renderer.domElement;
  line.textContent = `3D 畫面・${canvas.width} × ${canvas.height}`;
}
settings.addEventListener('toggle', () => { if(settings.open) syncGraphicsStatus(); });
window.addEventListener('resize', () => { if(settings.open) requestAnimationFrame(syncGraphicsStatus); });
function indicateGraphics() {
  document.body.dataset.graphicsMode = world.lite ? 'lite' : '3d';
  syncGraphicsStatus();
  liteButton.classList.toggle('hidden',!!world.lite);
  if (!world.lite) return;
  $('#quality-mode').disabled = true;
  $('#quality-mode').value = 'low';
  $('#quality-mode').querySelector('[value=low]').textContent = '相容模式（2D）';
}
indicateGraphics();
const enemies = world.enemies;
const barrierChips=new BreachChipField(document.body);
const hitFeedback = new HitFeedback({ canvas: world.renderer.domElement, settings: $('#settings-panel'), touch: IS_TOUCH });
const dmgNums = [];
const visualErrors = new Set();
function optionalVisual(name, draw) {
  try { return draw(); }
  catch (error) {
    if (!visualErrors.has(name)) console.warn('Skipping optional ' + name + ' effect.', error);
    visualErrors.add(name);
  }
}
let warming = false; // 開場暖機（偷偷把每招畫一次）時，不要跳傷害數字、閃畫面、算分
const caster = new SpellCaster(world, {
  damage: (pos, n, color, result) => optionalVisual('damage number', () => {
    if (warming) return;
    const limit = MOBILE_GRAPHICS ? 36 : 72;
    while (dmgNums.length >= limit) dmgNums.shift().el.remove();
    const el = document.createElement('div');
    const critical = !!result?.critical;
    const firstCritical = !!result?.showCritical;
    el.className = critical ? (firstCritical ? 'dmg is-crit' : 'dmg is-crit is-crit-followup') : n >= 60 ? 'dmg big' : 'dmg';
    el.textContent = String(n);
    const weakness = !!result?.weakness;
    if (critical || weakness) el.setAttribute('aria-label', `${weakness ? '剋屬' : ''}${critical ? '爆擊' : ''}傷害 ${n}`);
    if (result?.showWeakness) {
      el.classList.add('is-weakness');
      el.dataset.weakness = '剋屬';
    }
    el.style.color = critical ? '#fff0a2' : weakness ? '#b8ffda' : color;
    ui.dmg.appendChild(el);
    dmgNums.push({ el, pos: pos.clone(), firstCritical, followup: critical && !firstCritical, t: 0 });
  }),
  flash: (color, a) => { if (!warming) optionalVisual('spell flash', () => flash(color, a)); },
  sfx: (...args) => { if (!warming) optionalVisual('spell sound', () => play(...args)); },
});

let flashTween;
function flash(color, a) {
  if (!Number.isFinite(a) || !globalThis.CSS?.supports('color',color) || hitFeedback.reducedMotion) return;
  const alpha = Math.min(.18,Math.max(0,a));
  ui.flash.style.background = `radial-gradient(ellipse at center, transparent 46%, ${color} 100%)`;
  flashTween?.cancel();
  flashTween = ui.flash.animate?.([{opacity:alpha},{opacity:0}],{duration:210,easing:'ease-out'});
}

// ── 遊戲狀態 ──
const game = { state: 'menu', hp: 100, maxHp: 100, score: 0, kills: 0, time: 0, streak: 0, lastKill: 0, run: '', mode: 'keyboard', stage: 1, startAt: 1, stageTime: 0, lastBossReward: null };
const ranking = new Leaderboard();
const stagePicker = new StagePicker($('#stage-start-select'), $('#stage-map'), clearedStages);
function syncStageMenuPreview() {
  if (game.state === 'menu' && world.stage !== stagePicker.value) world.setStage(stagePicker.value);
}
stagePicker.onSelect = id => {
  syncStageMenuPreview();
  void preloadMonsterStage(id);
};
window.addEventListener('storage',(e)=>{
  if (e.key !== STAGE_SAVE_KEY) return;
  stagePicker.refresh();
  syncStageMenuPreview();
});
$('#btn-rank').addEventListener('click', () => ranking.openPanel());

function switchToLite(error) {
  if (world.lite) return;
  const previous = world;
  // Reuse this run's simulation and scene. Only the drawing surface changes.
  let compatible;
  try { compatible = new LiteWorld($('#stage'),previous); }
  catch (fallbackError) { console.error('Compatibility renderer unavailable.',fallbackError);return; }
  world = compatible;
  caster.w = world;
  caster.p = world.particles;
  hitFeedback.canvas = world.renderer.domElement;
  flashTween?.cancel();
  previous.onGraphicsLost = null;
  try { previous.disposeVisual(); } catch (disposeError) { console.warn(disposeError); }
  if (tracker) tracker.lite = true;
  indicateGraphics();
  if (game.state==='play') showBanner('已切換相容畫面，戰鬥繼續', '#a4ecd7');
  else ui.status.textContent = '目前使用相容畫面；遊戲進度不變。';
  if (error) console.warn('Graphics switched to compatibility mode.',error);
}
if (!world.lite) {
  world.onGraphicsLost = switchToLite;
  world.renderer.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    switchToLite();
  },{once:true});
}
liteButton.addEventListener('click',()=>{closeSettings();switchToLite();});

const STEP_NAMES = ['', '第一關', '第二關', '第三關', '第四關', '第五關', '第六關'];
let resultTimer = 0;
function startGame(selected = stagePicker.value) {
  const id = clearedStages.startId(selected);
  return queueStage(id,()=>initializeRun(id));
}
function initializeRun(id) {
  game.startAt = id;
  closeSettings();
  loot.startRun();
  equippedBonuses = loot.bonuses;
  overlayPausedAt = null;
  game.maxHp = progress.maxHp + equippedBonuses.maxHpBonus;
  game.hp = game.maxHp;
  inventory.reset();
  syncCombatBonuses();
  updateHealthHUD();
  renderProgress();
  game.score = game.kills = game.time = 0;
  game.run = newRunId();
  game.mode = tracker ? 'camera' : IS_TOUCH ? 'touch' : 'keyboard';
}
const stageLoader = $('#stage-loading');
const stageCameraPreview = stageLoader.querySelector('[data-stage-camera-preview]');
const stageCameraLabel = stageLoader.querySelector('[data-stage-load-status]');
const stageKeyboardFallback = stageLoader.querySelector('[data-stage-load-keyboard]');
stageKeyboardFallback.textContent=IS_TOUCH?'改用觸控':'改用鍵盤滑鼠';
let stagedEntry=null;
function queueStage(id, resetRun=null) {
  if (stagedEntry || !['menu','over','cleared','stage-clear'].includes(game.state)) return false;
  stagedEntry={id, resetRun, previousState:game.state, busy:false};
  void prepareEntry(stagedEntry);
  return true;
}
async function prepareEntry(entry) {
  if (entry.busy || stagedEntry!==entry) return;
  entry.busy=true;
  const {id}=entry;
  const camera=tracker;
  game.state='loading';
  stagePicker.disabled=true;
  enemies.stop();
  syncMusic();
  closeSettings();
  ui.over.classList.add('hidden');
  ui.start.classList.add('hidden');
  const jobs=[
    ['背景與地面',()=>prepareCurrentBackground(id)],
    ['場景物件',()=>selectPropAtlas(id)?.promise],
    ['魔物與首領動畫',()=>preloadMonsterStage(id,{retry:true})],
    ['首領攻擊特效',()=>preloadWaveArt({retry:true})],
    ['施法圖示與特效',async ()=>{
      const [icons] = await Promise.all([preloadCastArt(), world.lite ? null : settleEnhancement(preloadSpellArt())]);
      return icons;
    }],
  ];
  const assetCount=jobs.length+1;
  hideStageCameraPreview();
  stageKeyboardFallback.hidden=true;
  showStageLoader(stageLoader,`${STEP_NAMES[id]}・${STAGES[id].name}`,assetCount+(camera?CAMERA_STAGE_STEPS:0));
  try {
    world.setStage(id);
    await yieldLoadingFrame();
    if(stagedEntry!==entry)return;
    await waitForStageAssets(jobs,(completed,label)=>{
      if(stagedEntry===entry)updateStageLoader(stageLoader,completed,label);
    });
    if(stagedEntry!==entry)return;
    if(!await prepareCurrentFrame(id,entry))throw new Error('關卡畫面');
    if(stagedEntry!==entry)return;
    updateStageLoader(stageLoader,assetCount,'關卡畫面');
    await yieldLoadingFrame();
    if(stagedEntry!==entry)return;
    if(camera){
      if(entry.cameraFailure&&(!hasLiveCamera(camera.video)||entry.cameraFailure==='frame')){
        camera.releaseCamera();
        await reopenStageCamera(camera,entry);
      }
      if(stagedEntry!==entry||tracker!==camera)return;
      if(entry.cameraFailure==='detector')camera.retryDetector();
      entry.cameraFailure=null;
      stageCameraPreview.hidden=false;
      stageCameraPreview.classList.toggle('mirrored',camera.mirrored);
      const ready=await verifyHandReadiness(camera,{
        alive:()=>stagedEntry===entry&&tracker===camera,
        report:(step,label)=>{
          if(stagedEntry!==entry)return;
          updateStageLoader(stageLoader,assetCount+step,label,{waiting:true});
        },
        draw:drawStageCameraPreview,
      });
      if(!ready||stagedEntry!==entry)return;
      await yieldLoadingFrame();
      if(stagedEntry!==entry)return;
      if(!hasLiveCamera(camera.video)||camera.video.paused)
        throw new HandReadinessError('camera','鏡頭在開打前中斷，請重試。');
    }
  } catch(error) {
    if(stagedEntry!==entry)return;
    entry.busy=false;
    hideStageCameraPreview();
    failStageLoader(stageLoader,error.message || '關卡素材');
    if(error instanceof HandReadinessError){
      entry.cameraFailure=error.code;
      stageCameraLabel.textContent=`${error.message} 戰鬥尚未開始。`;
      stageKeyboardFallback.hidden=false;
    }
    return;
  }
  if(stagedEntry!==entry)return;
  stagedEntry=null;
  entry.resetRun?.();
  hideStageCameraPreview();
  beginStage(id);
  stageLoader.classList.add('hidden');
}
function drawStageCameraPreview(video){
  const ctx=stageCameraPreview.getContext('2d');
  if(!ctx||!video.videoWidth||!video.videoHeight)return;
  const w=stageCameraPreview.width,h=stageCameraPreview.height;
  const scale=Math.max(w/video.videoWidth,h/video.videoHeight);
  const sw=w/scale,sh=h/scale;
  try {ctx.drawImage(video,(video.videoWidth-sw)/2,(video.videoHeight-sh)/2,sw,sh,0,0,w,h);}
  catch { /* Thumbnail painting is not part of detector readiness. */ }
}
function hideStageCameraPreview(){
  stageCameraPreview.hidden=true;
  stageCameraPreview.getContext('2d')?.clearRect(0,0,stageCameraPreview.width,stageCameraPreview.height);
}
async function reopenStageCamera(camera,entry){
  let timer,expired=false;
  stageCameraLabel.textContent='重新開啟攝影機，請允許網站使用鏡頭。';
  try {
    await Promise.race([
      camera.openCamera({isCurrent:()=>!expired&&stagedEntry===entry&&tracker===camera}),
      new Promise((_,reject)=>{timer=setTimeout(()=>{
        expired=true;reject(new HandReadinessError('camera','攝影機重新連線逾時。請檢查權限後重試。'));
      },12000);}),
    ]);
  } catch(error) {
    if(error instanceof HandReadinessError)throw error;
    throw new HandReadinessError('camera','無法重新開啟攝影機。請檢查瀏覽器相機權限。');
  } finally {clearTimeout(timer);}
}
async function prepareCurrentBackground(id) {
  const renderer=world;
  const ready=await renderer.prepareStageBackground(id);
  return world===renderer ? ready : world.prepareStageBackground(id);
}
async function prepareCurrentFrame(id,entry) {
  for(let attempt=0;attempt<2;attempt++){
    const renderer=world;
    const ready=await renderer.prepareStageBackground(id);
    if(stagedEntry!==entry)return false;
    if(world!==renderer)continue;
    if(!ready)return false;
    let painted=false;
    try {painted=renderer.prepareStageFrame();} catch(error) {
      if(!renderer.lite)switchToLite(error);
    }
    if(world===renderer&&!painted&&!renderer.lite)switchToLite();
    if(world===renderer) return painted;
    world.setStage(id);
  }
  return false;
}
stageLoader.querySelector('[data-stage-load-retry]').addEventListener('click',()=>{
  if (stagedEntry) void prepareEntry(stagedEntry);
});
stageLoader.querySelector('[data-stage-load-back]').addEventListener('click',cancelStageEntry);
stageKeyboardFallback.addEventListener('click',()=>{
  if(!stagedEntry||stagedEntry.busy)return;
  stopActiveCamera();
  setKeyboardHint();
  game.mode=IS_TOUCH?'touch':'keyboard';
  void prepareEntry(stagedEntry);
});
function cancelStageEntry(){
  if(!stagedEntry)return;
  game.state=stagedEntry.previousState;
  stagedEntry=null;
  hideStageCameraPreview();
  stageLoader.classList.add('hidden');
  if(game.state==='menu') returnToStageMenu({preserveSelection:true});
  else {
    world.setStage(game.stage);
    ui.over.classList.remove('hidden');
    ui.overTitle.focus({preventScroll:true});
  }
}
stageLoader.addEventListener('keydown',event=>{
  if(event.key==='Escape'){ event.preventDefault();cancelStageEntry();return; }
  if(event.key!=='Tab')return;
  const buttons=[...stageLoader.querySelectorAll('button')].filter(el=>!el.closest('[hidden]'));
  if(!buttons.length || (event.shiftKey && document.activeElement===buttons[0]) ||
      (!event.shiftKey && document.activeElement===buttons.at(-1))){
    event.preventDefault();
    (event.shiftKey?buttons.at(-1):buttons[0])?.focus();
  }
});
function beginStage(id) {
  clearTimeout(resultTimer);
  closeSettings();
  hitFeedback.reset();
  barrierChips.clear();
  enemies.stop();
  enemies.clear();
  // Let the old round's spells release their models/lights before spawning on the next map.
  warming = true;
  for (let i=0; i<80 && caster.fx.length; i++) caster.update(.1);
  warming = false;
  world.particles.clear();
  for (const item of dmgNums.splice(0)) item.el.remove();
  game.stage = id;
  game.stageTime = game.streak = game.lastKill = 0;
  game.lastBossReward = null;
  game.state = 'play';
  ui.over.classList.add('hidden');
  ui.bossHud.classList.add('hidden');
  updateStage();
  lockTarget = soloSide = null;
  soloMissingSince = null;
  hold = idle;
  charger.reset();
  pusher.reset();
  kbGesture = null;
  aimSeen=false;
  handScreen.Left=handScreen.Right=null;
  lastDetect=0;
  resumeNeutral = !!tracker;
  if(tracker)ui.gLabel.textContent='辨識已就緒，放鬆手指再施法';
  world.setStage(id);
  enemies.start(id);
  stageMusic.setStage(id);
  stageMusic.setBoss(false);
  syncMusic();
  showBanner(`${STEP_NAMES[id]}・${STAGES[id].family}${STAGES[id].tip ? `｜${STAGES[id].tip}` : ''}`, '#ffe2a8', true);
}
function updateStage() {
  const stage = STAGES[game.stage];
  const boss = enemies.boss;
  const label = `${STEP_NAMES[game.stage]}・${stage.name}`;
  if (game.state !== 'play') return;
  if (!boss) {
    const remaining = Math.max(0, Math.ceil(BOSS_AT - game.stageTime));
    const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    setText(ui.stageLabel, `${label}｜首領 ${clock}`);
    if (shouldSpawnBoss(game.stageTime + 1e-7, enemies.bossPhase) && enemies.running) {
      enemies.summonBoss();
      stageMusic.setBoss(true);
      playBossEntrance(game.stage);
      ui.bossHud.classList.remove('hidden');
      showBanner(`首領現身・${enemies.boss.T.name}`, '#ffb366', true);
    }
    return;
  }
  setText(ui.stageLabel, label);
  setText(ui.bossName, boss.T.name);
  const hp = Math.max(0, Math.ceil(boss.hp));
  if (ui.bossHp.max !== boss.maxHp) ui.bossHp.max = boss.maxHp;
  if (ui.bossHp.value !== hp) ui.bossHp.value = hp;
  setText(ui.bossHpText, `${hp} / ${boss.maxHp}`);
  const cycle = boss.cycle;
  const status = cycle.wind ? `蓄力：${cycle.wind.title}・集中攻擊可打斷`
    : cycle.stagger > 0 ? '已打斷蓄力'
    : cycle.rage ? '狂暴階段' : '首領戰';
  setText(ui.bossAction, status);
  ui.bossHud.dataset.warning = cycle.wind ? 'true' : 'false';
}
function finishStage(won) {
  if (game.state !== 'play') return;
  const unlockedNext = won && game.stage < FINAL_STAGE && !clearedStages.canStart(game.stage + 1);
  if (won) clearedStages.markCleared(game.stage);
  stagePicker.refresh();
  const hasNext = won && game.stage < FINAL_STAGE;
  const completedGame = won && game.stage === FINAL_STAGE;
  game.state = hasNext ? 'stage-clear' : won ? 'cleared' : 'over';
  syncMusic();
  closeSettings();
  inventory.close();
  enemies.stop();
  queueMicrotask(() => { if (game.state !== 'play') enemies.clear(); });
  ui.bossHud.classList.add('hidden');
  play(won ? 'holy' : 'shatter');
  ui.btnNext.classList.toggle('hidden', !hasNext);
  ui.btnReviewLoot.classList.toggle('hidden', !won);
  ui.btnAgain.classList.toggle('hidden', hasNext);
  ui.btnStages.classList.toggle('hidden', hasNext);
  ui.btnAgain.textContent = `重打${STEP_NAMES[game.stage]}`;
  renderResult(ui.over,{
    won,
    title: completedGame ? '遊戲破關' : won ? `${STEP_NAMES[game.stage]}通關` : '結界破碎',
    completedGame,
    stageName: STAGES[game.stage].name,
    reward: game.lastBossReward,
    kills: game.kills, score: game.score, seconds: Math.floor(game.time),
    unlockText: unlockedNext ? `已解鎖${STEP_NAMES[game.stage + 1]}，可在開場直接選擇` : '',
  });
  if (!hasNext && game.startAt === 1) ranking.onGameOver({ run: game.run, score: game.score, kills: game.kills, seconds: Math.floor(game.time), mode: game.mode });
  else {
    ranking.entry = null;
    ranking.el.form.classList.add('done');
    ranking.setMsg(!hasNext ? '選關重玩不計入從第一關開始的排行榜。' : '');
    ranking.el.board.remove();
  }
  resultTimer = setTimeout(() => {
    const reveal = () => {
      ui.over.classList.remove('hidden');
      ui.over.querySelector('.result-card').scrollTop = 0;
      ui.overTitle.focus({preventScroll:true});
    };
    if (completedGame) showEnding(reveal);
    else reveal();
  }, 700);
}
function gameOver() { finishStage(false); }
ui.btnAgain.addEventListener('click', () => {
  if (['over','cleared'].includes(game.state)) startGame(game.stage);
});
ui.btnStages.addEventListener('click', () => {
  if (!['over','cleared'].includes(game.state)) return;
  returnToStageMenu();
});
function returnToStageMenu({preserveSelection = false} = {}) {
  game.state = 'menu';
  syncMusic();
  closeSettings();
  inventory.reset();
  kbGesture = null;
  charger.reset();
  pusher.reset();
  stopActiveCamera();
  ui.hint.textContent = '';
  ui.status.textContent = '';
  wakeLock?.release().catch(()=>{});
  if (preserveSelection) stagePicker.refresh();
  else stagePicker.selectLatest();
  syncStageMenuPreview();
  ui.over.classList.add('hidden');
  ui.start.classList.remove('hidden');
  ui.btnCam.disabled = ui.btnKbd.disabled = ui.btnRank.disabled = ui.btnTraining.disabled = false;
  stagePicker.disabled = false;
  stagePicker.focus();
}
ui.btnNext.addEventListener('click', () => {
  if (game.state === 'stage-clear' && !inventory.isOpen) queueStage(game.stage + 1);
});
ui.btnReviewLoot.addEventListener('click', () => inventory.open());

enemies.onKill = (e) => {
  if (warming || game.state !== 'play') return;
  const now = performance.now();
  game.streak = now - game.lastKill < 2500 ? game.streak + 1 : 1;
  game.lastKill = now;
  game.kills++;
  game.score += e.T.score * Math.min(5, game.streak);
  const levelsGained = progress.gainKill(e.type);
  if (levelsGained) {
    inventory.announce(`升到 Lv. ${progress.level}，獲得 ${levelsGained} 點。點等級可配點`, '#ffe098', '升級');
  }
  renderProgress();
  const drops = loot.rollKill(e.type);
  const autoEquipped = drops.length ? inventory.applyAutoEquip() : [];
  for (const drop of drops) {
    const color = drop.color;
    inventory.announce(`${drop.source} 掉落【${drop.rarityLabel}】${drop.name}，${autoEquipped.includes(drop)?'已自動裝備':'已放入背包'}`, color);
    world.particles.burst(e.center, 14, { color:new THREE.Color(color).multiplyScalar(2), speed:2, up:2, size:.18, life:.6 });
  }
  if (drops.length) inventory.refreshBadge();
  if (isBossType(e.type)) {
    game.lastBossReward = drops.find(drop => drop.kind === 'gear') ?? null;
    // Complete after EnemyManager finishes updating its list for this frame.
    queueMicrotask(() => finishStage(true));
  }
};
enemies.onBreach = (e, impact) => {
  if (game.state !== 'play') return;
  const hpBefore = game.hp;
  const ward = Math.min(.60, progress.ward + equippedBonuses.wardBonus);
  game.hp = Math.max(0, +(game.hp - (impact?.damage ?? e.T.dmg) * (1 - ward)).toFixed(2));
  const amount = appliedLoss(hpBefore, game.hp);
  if(impact?.kind==='breach') optionalVisual('barrier chips',()=>{
    barrierChips.burst(world.toScreen(e.visualCenter ?? e.center),e.type,e.visualScale,hitFeedback.reducedMotion);
  });
  if (amount > 0) {
    optionalVisual('barrier feedback', () => {
      if (!hitFeedback.reducedMotion) world.barrierHit();
      play('boom');
      const position = impact?.pos ?? e.pos;
      const screenX = position ? world.toScreen(position).x / window.innerWidth : .5;
      hitFeedback.hit({ amount, screenX, kind: impact?.kind });
    });
  }
  if (game.hp <= 0) gameOver();
  else usePotion(true);
  updateHealthHUD();
};

// ── 法術表：圖示與手勢並排 ──
const legendItems = {};
for (const [id, s] of Object.entries(SPELLS)) {
  const li = document.createElement('li');
  li.style.setProperty('--c', s.color);
  li.innerHTML = `<span class="spell-visuals"><span class="spell-icon" data-spell="${id}" aria-hidden="true"></span><span class="spell-hand"><img src="art/hand-${id}.webp" width="32" height="32" alt="${s.gesture}"><span class="hand-fallback" aria-hidden="true">${s.hand}</span></span></span><span class="txt"><b>${s.name}</b><small>${s.gesture}</small><em>集滿：${s.charged}</em></span><kbd>${s.key}</kbd><i class="bar"></i>`;
  const handImg = li.querySelector('.spell-hand img');
  const useHandFallback = () => handImg.parentElement.classList.add('fallback');
  handImg.addEventListener('error', useHandFallback, { once: true });
  if (handImg.complete && !handImg.naturalWidth) useHandFallback();
  const elementName = ELEMENTS[s.element]?.name;
  li.setAttribute('aria-label', `${s.name}${elementName ? `（${elementName}系）` : ''}：${s.gesture}，快捷鍵 ${s.key}`);
  li.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    li.setPointerCapture?.(e.pointerId);
    initAudio();
    wakeStageMusic();
    pressGesture(id);
  });
  const up = () => releaseGesture(id);
  li.addEventListener('pointerup', up);
  li.addEventListener('pointercancel', () => {
    if (kbGesture !== id) return;
    kbGesture = null;
    charger.reset();
    hold = idle;
  });
  li.addEventListener('contextmenu', (e) => e.preventDefault()); // 長按不要跳出選單
  ui.legend.appendChild(li);
  legendItems[id] = li;
}

// ── 角色：哪隻手瞄準、哪隻手施法 ──
const ROLE_KEY = 'fingertip-arcana.aimSide';
let aimSide = 'Left';
try { if (localStorage.getItem(ROLE_KEY) === 'Right') aimSide = 'Right'; } catch { /* ignore */ }
const castSide = () => other(aimSide);
const LOCK_KEY = 'fingertip-arcana.autoLock';
const lockOptions = [$('#auto-lock'), $('#cam-auto-lock')];
const lockMark = $('#lock-mark');
let autoLock = true;
try { autoLock = localStorage.getItem(LOCK_KEY) !== 'off'; } catch { /* ignore */ }
let soloSide = null, soloMissingSince = null, lockTarget = null;
const usingAutoLock = () => !!tracker && autoLock;

function updateTargetingUI() {
  for (const input of lockOptions) input.checked = autoLock;
  $('#mode-help').textContent = autoLock
    ? '左右手皆可。比出手勢集氣後放鬆手勢，或往鏡頭快推施放。維持 1.5 秒會自動施放強化版。'
    : '一隻手移動準心，另一隻手比手勢施法。可在攝影機面板交換左右手。';
  $('#camera-settings').classList.toggle('auto-lock', autoLock);
  $('#btn-swap').classList.toggle('hidden', autoLock);
  $('#manual-aim').classList.toggle('hidden', autoLock);
  updateRoleLabels();
  if (tracker) ui.hint.textContent = autoLock
    ? '單手自動鎖敵｜放開或快速往前推施法・維持 1.5 秒施放強化版'
    : '雙手瞄準｜用瞄準手移動準心，另一隻手比手勢施法';
}
for (const input of lockOptions) input.addEventListener('change', () => {
  autoLock = input.checked;
  try { localStorage.setItem(LOCK_KEY, autoLock ? 'on' : 'off'); } catch { /* ignore */ }
  soloSide = lockTarget = null;
  soloMissingSince = null;
  aimSeen = false;
  hold = idle;
  charger.reset();
  pusher.reset();
  depth.reset();
  updateTargetingUI();
});

// 持續追蹤同一隻活著的魔偶，目標消失時優先選最靠近結界的一隻。
function acquireTarget() {
  if (!usingAutoLock() || !enemies.running) return (lockTarget = null);
  if (!lockTarget?.alive) {
    lockTarget = null;
    for (const enemy of enemies.list) {
      if (enemy.alive && (!lockTarget || enemy.pos.z > lockTarget.pos.z)) lockTarget = enemy;
    }
  }
  return lockTarget;
}
function updateRoleLabels() {
  for (const side of HANDS) {
    rows[side].lr.textContent = `${SIDE_TEXT[side]}手${autoLock ? '' : side === aimSide ? '・瞄準' : '・施法'}`;
  }
  $('#btn-swap').textContent = `⇄ ${SIDE_TEXT[castSide()]}手施法`;
}
$('#btn-swap').addEventListener('click', () => {
  aimSide = other(aimSide);
  try { localStorage.setItem(ROLE_KEY, aimSide); } catch { /* ignore */ }
  charger.reset();
  pusher.reset();
  depth.reset();
  updateRoleLabels();
  showBanner(`${SIDE_TEXT[aimSide]}手瞄準・${SIDE_TEXT[castSide()]}手施法`, '#9aa3c7');
});

// ── 施法 ──
const handScreen = { Left: null, Right: null };
function castOrigin() {
  const side = (usingAutoLock() && soloSide) || castSide();
  const [x, y] = handScreen[side] ?? (side === 'Right' ? [0.7, 0.85] : [0.3, 0.85]);
  return world.screenToWorld(Math.min(0.92, Math.max(0.08, x)), Math.min(0.95, Math.max(0.3, y)), 2.4);
}

function castNow(id, charged = false) {
  if (calib.active || game.state !== 'play' || gameOverlayOpen()) return;
  const locked = acquireTarget();
  const target = usingAutoLock() ? locked?.pos : world.aim;
  if (!target) return;
  optionalVisual('audio unlock', initAudio);
  caster.cast(id, castOrigin(), target.clone(), charged, locked);
  optionalVisual('cast banner', () => castingBanner.show(id, SPELLS[id], charged));
  const li = legendItems[id];
  li?.classList.remove('fired');
  if (li) requestAnimationFrame(() => li.classList.add('fired'));
}

let bannerTimer = 0;
function showBanner(text, color, big = false) {
  ui.banner.textContent = text;
  ui.banner.style.color = color;
  ui.banner.classList.toggle('big', big);
  ui.banner.classList.remove('show'); void ui.banner.offsetWidth; ui.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => ui.banner.classList.remove('show'), big ? 1600 : 1100);
}

// ── 鍵盤＋滑鼠：滑鼠瞄準；按住數字鍵集氣，放開施放，按滿 1.5 秒放強化版 ──
const keyMap = Object.fromEntries(Object.entries(SPELLS).map(([id, s]) => [`Digit${s.key}`, id]));
let kbGesture = null;
/** 按下（鍵盤數字鍵或法術按鈕）＝開始集氣 */
function pressGesture(id) { if (game.state === 'play' && !calib.active && !gameOverlayOpen()) kbGesture = id; }
/** 放開：已經集到可施放 → 交給集氣器放普通版；還太短 → 當作「輕點」直接放普通版 */
function releaseGesture(id) {
  if (kbGesture !== id) return;
  kbGesture = null;
  if (hold.gesture === id && (hold.ready || hold.spent)) return;
  charger.reset();
  hold = idle;
  castNow(id, false);
}
const typing = (e) => e.target instanceof HTMLElement && e.target.matches('input, textarea, select');
window.addEventListener('keydown', (e) => {
  if (typing(e) || gameOverlayOpen()) return; // 輸入欄與暫停面板不會觸發施法
  const id = keyMap[e.code];
  if (id && !e.repeat) pressGesture(id);
});
window.addEventListener('keyup', (e) => { if (!typing(e) && keyMap[e.code]) releaseGesture(keyMap[e.code]); });
window.addEventListener('blur', () => { kbGesture = null; });
// 滑鼠移動／手指在畫面上拖曳＝瞄準
let mouseAim = null, mouseMoved = 0;
const pointAim = (e) => {
  if (gameOverlayOpen()) return;
  mouseAim = world.mouseToGround(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
  mouseMoved = performance.now();
};
$('#stage').addEventListener('pointermove', pointAim);
$('#stage').addEventListener('pointerdown', pointAim);

// ── 手部追蹤 ──
let tracker = null;
const charger = new ChargeStabilizer({ readyMs: 450, fullMs: 1500 });
const pusher = new PushDetector();
const idle = { gesture: G.NONE, progress: 0, ready: false, spent: false, cast: null };
let hold = idle;
let aimSeen = false;
const RING_LEN = 2 * Math.PI * 26;

const progress = new PlayerProgress();
const loot = createBrowserLoot();
const healPrefs = loadHealPrefs();
loot.setAutoHeal(healPrefs.enabled, healPrefs.threshold);
loot.setAutoEquip(loadAutoEquipPref());
loot.equipBestGear();
let equippedBonuses = loot.bonuses;
let overlayPausedAt = null;
const inventory = new InventoryUI($('#btn-items'), loot, {
  onOpen() { return ['play', 'stage-clear', 'cleared'].includes(game.state) && pauseOverlay(); },
  onClose: resumeOverlay,
  health: () => ({ hp: game.hp, maxHp: game.maxHp }),
  heal: () => usePotion(false),
  criticalRate: () => critChanceFor(progress.critPoints, loot.bonuses.critBonus),
  equipChanged: applyEquippedBonuses,
});
function applyEquippedBonuses() {
  equippedBonuses = loot.bonuses;
  game.maxHp = progress.maxHp + equippedBonuses.maxHpBonus;
  game.hp = Math.min(game.hp, game.maxHp);
  syncCombatBonuses();
  updateHealthHUD();
}
window.addEventListener('storage',event=>{
  if(event.key!==LOOT_SAVE_KEY)return;
  // Do not apply a superseded event if this tab has already written a newer snapshot.
  try {if(loot.storage?.getItem(LOOT_SAVE_KEY)!==event.newValue)return;} catch {return;}
  if(!loot.restoreSaved(event.newValue))return;
  applyEquippedBonuses();
  if(inventory.isOpen) inventory.refresh();
  else inventory.refreshBadge();
});

const training = new TrainingUI(progress, [$('#progress-level'), ui.btnTraining], {
  onOpen() {
    if (game.state === 'menu') return !ui.btnCam.disabled && !calib.active && $('#rank-panel').classList.contains('hidden');
    if (game.state !== 'play' || !pauseOverlay()) return false;
    inventory.setPaused(true);
    return true;
  },
  onClose() {
    resumeOverlay();
    inventory.setPaused(false);
  },
  spend(key) {
    const oldHp = progress.maxHp;
    if (!progress.spend(key)) return false;
    if (game.state === 'play') {
      const gain = progress.maxHp - oldHp;
      game.maxHp = progress.maxHp + equippedBonuses.maxHpBonus;
      game.hp = Math.min(game.maxHp, +(game.hp + gain).toFixed(2));
      syncCombatBonuses();
      updateHealthHUD();
    }
    renderProgress();
    return true;
  },
});
function gameOverlayOpen() { return inventory.isOpen || training.isOpen; }
function syncMusic() {
  const active = game.state === 'play' && overlayPausedAt === null && !calib.active && document.visibilityState !== 'hidden';
  stageMusic.setPlaying(active);
  if (active && ['locked','suspended'].includes(stageMusic.status)) wakeStageMusic();
  syncMusicPrompt();
}
function pauseOverlay() {
  if (gameOverlayOpen() || calib.active || overlayPausedAt !== null) return false;
  closeSettings();
  overlayPausedAt = performance.now();
  syncMusic();
  kbGesture = null;
  hold = idle;
  charger.reset();
  pusher.reset();
  tracker?.clear();
  updateChargeUI();
  return true;
}
function resumeOverlay() {
  if (overlayPausedAt === null) return;
  const now = performance.now();
  if (game.lastKill) game.lastKill += now - overlayPausedAt;
  overlayPausedAt = null;
  syncMusic();
  soloSide = lockTarget = null;
  soloMissingSince = null;
  kbGesture = null;
  hold = idle;
  charger.reset();
  pusher.reset();
  resumeNeutral = !!tracker;
  last = now;
}

function syncCombatBonuses() {
  caster.setModifiers({
    damage: progress.damage + equippedBonuses.damageBonus,
    area: progress.area + equippedBonuses.areaBonus,
    elementBonus: equippedBonuses.elementBonus,
    critChance: critChanceFor(progress.critPoints, equippedBonuses.critBonus),
  });
}
function usePotion(automatic) {
  if (game.state !== 'play' && (automatic || !['stage-clear','cleared'].includes(game.state))) return false;
  const amount = automatic ? loot.autoUseHeal(game.time, game.hp, game.maxHp) : loot.useHeal(game.time, game.hp, game.maxHp);
  if (!amount) return false;
  game.hp = Math.min(game.maxHp, +(game.hp + amount).toFixed(2));
  inventory.refreshBadge();
  inventory.announce(`${automatic ? '自動使用' : '使用'}回復藥水，結界回復 ${Number(amount.toFixed(2))} 點`, '#aaf0c1', '補血');
  updateHealthHUD();
  return true;
}
function updateHealthHUD() {
  setText(ui.hpText, `${Number(game.hp.toFixed(2))} / ${game.maxHp}`);
  const width = `${game.hp / game.maxHp * 100}%`;
  if (ui.hpFill.style.width !== width) ui.hpFill.style.width = width;
  ui.hpFill.classList.toggle('is-critical', isCriticalHealth(game.hp, game.maxHp));
}
const progressHud = { level: $('#progress-level'), xp: $('#progress-xp'), text: $('#progress-xp-text'), profile: $('#player-profile') };
let resumeNeutral = false;

function renderProgress() {
  progressHud.level.textContent = `Lv. ${progress.level}`;
  progressHud.level.classList.toggle('has-points', progress.points > 0);
  progressHud.level.setAttribute('aria-label', `第 ${progress.level} 級，剩餘 ${progress.points} 點，開啟角色配點`);
  ui.btnTraining.textContent = progress.points > 0 ? `角色配點（${progress.points}）` : '角色配點';
  progressHud.xp.max = progress.nextXp;
  progressHud.xp.value = progress.xp;
  progressHud.text.textContent = `${progress.xp} / ${progress.nextXp} XP`;
  progressHud.profile.textContent = `Lv. ${progress.level}｜生命 ${progress.maxHp}・攻擊 +${progress.damagePercent}%・範圍 +${progress.areaPercent}%・減傷 ${progress.wardPercent}%・爆擊 ${formatRate(critChanceFor(progress.critPoints))}`;
}
renderProgress();

const rows = Object.fromEntries(HANDS.map((side) => {
  const el = $(`.hand-row[data-side="${side}"]`);
  return [side, { el, lr: el.querySelector('.lr'), g: el.querySelector('.g'), bar: el.querySelector('.pbar'), chips: [...el.querySelectorAll('.chips i')] }];
}));
updateTargetingUI();

// ── 瞄準設定：左右反轉、遠近怎麼控制 ──
const AIM_KEY = 'fingertip-arcana.aimSettings';
const DEPTH_MODES = {
  near: '手靠近鏡頭＝瞄遠',
  away: '手遠離鏡頭＝瞄遠',
  up: '手往上＝瞄遠',
  down: '手往下＝瞄遠',
};
const aimCfg = { flipX: false, depth: 'near', push: 'mid' };
try { Object.assign(aimCfg, JSON.parse(localStorage.getItem(AIM_KEY) || '{}')); } catch { /* ignore */ }
if (!DEPTH_MODES[aimCfg.depth]) aimCfg.depth = 'near';
if (!PUSH_LEVELS[aimCfg.push]) aimCfg.push = 'mid';
const saveAimCfg = () => { try { localStorage.setItem(AIM_KEY, JSON.stringify(aimCfg)); } catch { /* ignore */ } };

const btnFlip = $('#btn-flip'), selDepth = $('#sel-depth'), selPush = $('#sel-push');
selDepth.innerHTML = Object.entries(DEPTH_MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
selPush.innerHTML = Object.entries(PUSH_LEVELS).map(([k, v]) => `<option value="${k}">往前推靈敏度：${v.label}</option>`).join('');
function applyAimCfg() {
  btnFlip.textContent = aimCfg.flipX ? '↔ 左右：已反轉' : '↔ 左右：正常';
  btnFlip.classList.toggle('on', aimCfg.flipX);
  selDepth.value = aimCfg.depth;
  selPush.value = aimCfg.push;
  pusher.ratio = PUSH_LEVELS[aimCfg.push].ratio;
  ui.cam.classList.toggle('noflip', aimCfg.flipX); // 預覽畫面也跟著翻，讓畫面和準心方向一致
  if (tracker) tracker.mirrored = !aimCfg.flipX;
  depth.reset();
}
btnFlip.addEventListener('click', () => {
  aimCfg.flipX = !aimCfg.flipX;
  saveAimCfg();
  applyAimCfg();
  showBanner(aimCfg.flipX ? '左右已反轉' : '左右恢復正常', '#9aa3c7');
});
selDepth.addEventListener('change', () => {
  aimCfg.depth = selDepth.value;
  saveAimCfg();
  applyAimCfg();
  selDepth.blur(); // 避免之後按數字鍵時改到選單
});
selPush.addEventListener('change', () => {
  aimCfg.push = selPush.value;
  saveAimCfg();
  applyAimCfg();
  selPush.blur();
});

/** 手在畫面上看起來的大小（手腕、食指根、小指根三角形的平均邊長，已修正畫面長寬比） */
function handSize(lm) {
  return handTriangle(lm).size;
}
/** 大小＋形狀（手掌寬 ÷ 手掌長；只是轉手腕時這個比例會變，往前推時不會） */
function handTriangle(lm) {
  const ar = (ui.video.videoWidth / ui.video.videoHeight) || 4 / 3;
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * ar, lm[a].y - lm[b].y);
  const a = d(0, 5), b = d(5, 17), c = d(17, 0);
  return { size: (a + b + c) / 3, shape: b / ((a + c) / 2 || 1e-6) };
}

/**
 * 手的大小 → 遠近（0~1）。每個人的手、離鏡頭的距離都不同，
 * 所以用第一次看到的大小當起點，之後依實際動到的最大／最小範圍自動擴張。
 */
const depth = {
  lo: 0, hi: 0, s: 0,
  reset() { this.lo = this.hi = this.s = 0; },
  fromSize(raw) {
    this.s = this.s ? this.s + (raw - this.s) * 0.4 : raw; // 大小的雜訊比位置大，多平滑一點
    const s = this.s;
    if (!this.lo) { this.lo = s * 0.8; this.hi = s * 1.45; }
    this.lo = Math.min(this.lo, s);
    this.hi = Math.max(this.hi, s);
    return (s - this.lo) / (this.hi - this.lo);
  },
};

/** 瞄準手 → 遠近（0 = 結界前、1 = 最遠） */
function aimFar(h, sy) {
  switch (aimCfg.depth) {
    case 'near': return depth.fromSize(handSize(h.landmarks));
    case 'away': return 1 - depth.fromSize(handSize(h.landmarks));
    case 'up': return (0.5 - sy) * 1.6 + 0.5;
    default: return (sy - 0.5) * 1.6 + 0.5;
  }
}

/** 手掌中心在「使用者看到的畫面」上的位置：預設當作鏡像（照鏡子），左右反轉時不鏡像 */
function palmCenter(lm) {
  const ids = [0, 5, 9, 13, 17];
  const x = ids.reduce((s, i) => s + lm[i].x, 0) / 5;
  return [aimCfg.flipX ? x : 1 - x, ids.reduce((s, i) => s + lm[i].y, 0) / 5];
}
applyAimCfg();

/** 套用施法手的結果（手勢辨識或鍵盤） */
function applyCharge(raw, now) {
  const res = charger.update(raw, now);
  hold = res;
  if (res.cast) castNow(res.cast.gesture, res.cast.charged);
  return res;
}

/** hands：tracker.detect() 的結果（陣列） */
function onHand(hands, now) {
  hands = hands ?? [];
  const bySide = resolveHands(hands);
  const info = {};
  for (const side of HANDS) {
    const h = bySide[side];
    const lm = h ? (h.world ?? h.landmarks) : null;
    const f = lm ? features(lm) : null;
    const states = f ? statesFromFeatures(f) : null;
    info[side] = { h, f, states, raw: states ? classifyStates(states) : G.NONE };
    handScreen[side] = h ? palmCenter(h.landmarks) : null;
  }

  tracker?.clear();
  if (calib.active) {
    for (const side of HANDS) {
      const { h, states } = info[side];
      if (h) tracker?.drawHand(h.landmarks, '#7df9ff', states, SIDE_TEXT[side]);
      updateRow(side, info[side], null);
    }
    const pick = hands.length === 1 ? info.Right.h ? info.Right : info.Left : null;
    feedCalib(pick?.f ?? null, now, pick?.h?.label);
    return;
  }

  // 瞄準手 → 準心
  const solo = usingAutoLock();
  const aimH = info[aimSide];
  aimSeen = !solo && !!aimH.h;
  if (aimSeen) {
    const [sx, sy] = handScreen[aimSide];
    world.aimAt(world.handToGround(sx, aimFar(aimH.h, sy), aimSide === 'Left' ? 0.3 : 0.7), 0.35);
  }

  // 施法手 → 集氣（鍵盤按著的時候以鍵盤為準）
  let cs = castSide();
  if (solo) {
    if (soloSide && info[soloSide].h) cs = soloSide;
    else if (!info[cs].h && info[other(cs)].h) cs = other(cs);

    // 攝影機短暫掉格時保留集氣，連續看不到手時取消。
    if (!info[cs].h && soloSide) soloMissingSince ??= now;
    if (soloMissingSince !== null && now - soloMissingSince > 220 && !kbGesture) {
      soloSide = null;
      soloMissingSince = null;
      charger.reset();
      pusher.reset();
      hold = idle;
    }
    if (info[cs].h) {
      soloSide = cs;
      soloMissingSince = null;
    }
  }
  const castH = info[cs].h;
  const raw = info[cs].raw;
  // 升級時已經比著的姿勢不會自動繼續集氣。先放鬆手勢或移開手。
  if (resumeNeutral && (raw === G.NONE || raw === G.UNKNOWN)) {
    resumeNeutral = false;
    pusher.reset();
  }
  const rawBlocked = resumeNeutral && !kbGesture;
  const res = rawBlocked ? idle : solo && !castH && !kbGesture ? hold : applyCharge(kbGesture ?? raw, now);

  // 施法手快速往鏡頭推＝單擊，立刻放普通版
  const tri = castH ? handTriangle(castH.landmarks) : null;
  if (!rawBlocked && pusher.update(tri?.size ?? 0, tri?.shape ?? 0, now) && !kbGesture) {
    const g = charger.fire(now);
    if (g) {
      castNow(g, false);
      hold = { ...res, ready: false, progress: 0 };
    }
  }

  for (const side of HANDS) {
    const { h, states } = info[side];
    if (!h) continue;
    const isCast = side === cs;
    const color = isCast ? SPELLS[res.gesture]?.color ?? '#ffffff' : '#7df9ff';
    tracker?.drawHand(h.landmarks, color, isCast ? states : null, isCast ? '✨' : solo ? '' : '🎯');
  }
  updateRow(other(cs), info[other(cs)], solo ? null : 'aim');
  updateRow(cs, info[cs], hold);
  // 往前推的即時數值：方便調靈敏度（推了沒反應時看看數字有沒有到門檻、是不是被當成轉手）
  if (castH) {
    const note = now - pusher.firedAt < 500 ? '💥 推！'
      : now - pusher.rejectedAt < 700 ? '⚠ 像轉手，沒算'
      : `推 ×${pusher.level.toFixed(2)}／${pusher.ratio}`;
    rows[cs].g.textContent += `　${note}`;
  }
}

function updateRow(side, { h, f, states }, r) {
  const row = rows[side];
  row.el.classList.toggle('present', !!h);
  row.el.classList.toggle('aim', r === 'aim');
  const spell = r && r !== 'aim' ? SPELLS[r.gesture] : null;
  if (!h) row.g.textContent = '未入鏡';
  else if (r === 'aim') row.g.textContent = '🎯 瞄準中';
  else if (spell) row.g.textContent = `${spell.hand} ${spell.name}${r.ready ? ' ✓' : ''}`;
  else row.g.textContent = r?.gesture === G.UNKNOWN ? '？' : '—';
  row.g.style.color = spell?.color ?? '';
  row.bar.style.width = `${(r && r !== 'aim' ? r.progress : 0) * 100}%`;
  row.bar.style.background = spell?.color ?? 'transparent';
  row.chips.forEach((el, i) => {
    const v = !f ? null : i === 0 ? f.thumbAway : f.ratio[i - 1];
    const thr = i === 0 ? CONFIG.thumbAwayRatio : CONFIG.fingerExtRatio[i - 1];
    el.classList.toggle('on', !!states?.[i]);
    el.querySelector('small').textContent = v == null ? '' : v.toFixed(2);
    el.title = `門檻 ${thr.toFixed(2)}`;
  });
}

/** 依目前集氣狀態更新準心、法術表、提示文字 */
function updateChargeUI() {
  const res = hold;
  const spell = SPELLS[res.gesture];
  const active = spell && res.progress > 0;
  // 準心：可施放後隨集氣變大，直到強化版的範圍
  const readyP = charger.readyMs / charger.fullMs;
  const grow = active && res.ready ? Math.min(1, (res.progress - readyP) / (1 - readyP)) : 0;
  const radius = active ? spell.radius * (progress.area + equippedBonuses.areaBonus) * (1 + (CHARGED_RADIUS - 1) * grow) : 1.2;
  world.setReticle(radius, active ? spell.color : '#7df9ff', active ? res.progress : 0);
  enemies.setHighlight(active && (res.ready || (tracker && !kbGesture)) ? world.aim : null, radius); // 用推的隨時能放，比出手勢就標出範圍

  ui.ring.style.stroke = spell?.color ?? '#7df9ff';
  ui.ring.style.opacity = res.ready ? 1 : 0.45;
  ui.ring.style.strokeDashoffset = RING_LEN * (1 - res.progress);
  for (const [id, li] of Object.entries(legendItems)) {
    li.classList.toggle('active', res.gesture === id && !res.spent);
    li.classList.toggle('dual', res.gesture === id && res.ready);
    li.style.setProperty('--p', res.gesture === id ? res.progress : 0);
  }
  let text, color = '#9aa3c7';
  if (resumeNeutral && !kbGesture) text = '先放鬆手勢，再開始施法';
  else if (usingAutoLock() && !spell) text = lockTarget ? '已鎖定魔物・用任一手比出施法手勢' : '自動鎖敵・等待魔物出現';
  else if (spell && res.spent && tracker && !kbGesture) { text = `往前推 → ${spell.name}（放開才能再集強化版）`; color = spell.color; }
  else if (spell && res.spent) text = '放開手勢後才能再施法';
  else if (spell && tracker && !kbGesture) { text = `${res.ready ? '放開或快推' : '快推'} → ${spell.name}｜撐到滿 → ${spell.charged}`; color = spell.color; }
  else if (spell && res.ready) { text = `放開 → ${spell.name}｜撐到滿 → ${spell.charged}`; color = spell.color; }
  else if (spell) { text = `集氣中… ${spell.hand} ${spell.name}`; color = spell.color; }
  else if (tracker && !aimSeen) text = `舉起${SIDE_TEXT[aimSide]}手瞄準、${SIDE_TEXT[castSide()]}手比手勢`;
  else text = `${SIDE_TEXT[castSide()]}手比手勢開始集氣`;
  ui.gLabel.textContent = text;
  ui.gLabel.style.color = color;
}

// ── 手勢校準 ──
const CAL_KEY = 'fingertip-arcana.calibration.v1';
const CAL_ORDER = ['open', 'point', 'victory', 'horns', 'thumbs', 'fist'];
const CAL_PREP_MS = 1600, CAL_NEED = 36;
const cal = {
  box: $('#calib'), step: $('#cal-step'), hand: $('#cal-hand'), text: $('#cal-text'), bar: $('#cal-bar i'),
  sub: $('#cal-sub'), result: $('#cal-result'), cancel: $('#cal-cancel'), done: $('#cal-done'),
  redo: $('#cal-redo'), exportBtn: $('#cal-export'), btn: $('#btn-calib'), reset: $('#btn-reset'), state: $('#calib-state'),
};
const calib = { active: false, i: 0, phase: 'prep', t0: 0, samples: {}, labels: [], last: null };

function loadCalibration() {
  try {
    const saved = JSON.parse(localStorage.getItem(CAL_KEY) || 'null');
    if (saved?.cfg) { applyConfig(saved.cfg); return saved; }
  } catch { /* 沒有儲存空間也能玩，用預設值 */ }
  return null;
}
function updateCalibState(saved) {
  cal.state.textContent = saved ? `已校準（${new Date(saved.at).toLocaleDateString()}）` : '使用預設值，建議先校準';
  cal.state.classList.toggle('warn', !saved);
}
updateCalibState(loadCalibration());

function startCalib() {
  closeSettings();
  calib.active = true;
  syncMusic();
  lockOptions[1].disabled = true;
  calib.i = 0;
  calib.samples = {};
  calib.labels = [];
  calib.last = null;
  charger.reset();
  hold = idle;
  enemies.running = false; // 校準時敵人暫停
  cal.box.classList.remove('hidden');
  cal.result.innerHTML = '';
  for (const b of [cal.done, cal.redo, cal.exportBtn]) b.classList.add('hidden');
  cal.cancel.classList.remove('hidden');
  enterCalibStep(performance.now());
}

function closeCalib() {
  calib.active = false;
  lockOptions[1].disabled = false;
  charger.reset();
  hold = idle;
  cal.box.classList.add('hidden');
  if (game.state === 'menu') startGame();
  else if (game.state === 'play') enemies.running = true;
  syncMusic();
}

function enterCalibStep(now) {
  const id = CAL_ORDER[calib.i], s = SPELLS[id];
  calib.phase = 'prep';
  calib.t0 = now;
  calib.samples[id] = [];
  const hand = autoLock ? '單手' : '右手';
  cal.step.textContent = `${calib.i + 1} / ${CAL_ORDER.length}・只舉起${hand}`;
  cal.hand.textContent = s.hand;
  cal.text.textContent = `請用${hand}比出 ${s.gesture}`;
  cal.text.style.color = s.color;
  cal.bar.style.width = '0%';
  cal.bar.style.background = s.color;
  cal.sub.textContent = '準備…';
  play('cast');
}

function feedCalib(f, now, rawLabel) {
  const id = CAL_ORDER[calib.i];
  if (calib.phase === 'prep') {
    const left = Math.ceil((CAL_PREP_MS - (now - calib.t0)) / 1000);
    cal.sub.textContent = `準備… ${left}`;
    if (now - calib.t0 >= CAL_PREP_MS) calib.phase = 'rec';
    return;
  }
  if (!f) { cal.sub.textContent = autoLock ? '請把一隻手放進鏡頭範圍' : '請只把右手放進鏡頭範圍'; return; }
  calib.samples[id].push(f);
  if (rawLabel) calib.labels.push(rawLabel);
  const n = calib.samples[id].length;
  cal.bar.style.width = `${(n / CAL_NEED) * 100}%`;
  cal.sub.textContent = '記錄中… 保持手勢，可以稍微轉一下手腕、前後移動';
  if (n >= CAL_NEED) {
    calib.i++;
    if (calib.i >= CAL_ORDER.length) finishCalib();
    else enterCalibStep(now);
  }
}

/** 校準時使用者舉的是右手：MediaPipe 多數標成 Left 就代表要對調 */
function detectHandFlip(labels) {
  if (labels.length < 20) return { flip: CONFIG.handFlip, sure: false };
  const ratio = labels.filter((l) => l === 'Left').length / labels.length;
  return { flip: ratio >= 0.5, sure: ratio >= 0.75 || ratio <= 0.25 };
}

function finishCalib() {
  calib.active = false;
  const res = calibrate(calib.samples);
  const hand = autoLock ? { flip: CONFIG.handFlip, sure: false } : detectHandFlip(calib.labels);
  res.cfg.handFlip = hand.flip;
  applyConfig(res.cfg);
  const saved = { cfg: res.cfg, at: Date.now() };
  try { localStorage.setItem(CAL_KEY, JSON.stringify(saved)); } catch { /* 存不了就只在這次有效 */ }
  updateCalibState(saved);
  calib.last = { ...res, handedness: { labels: calib.labels.length, ...hand }, samples: calib.samples, at: new Date().toISOString() };
  charger.reset();

  cal.step.textContent = '完成';
  cal.hand.textContent = '✨';
  cal.text.textContent = '校準完成';
  cal.text.style.color = '#7df9ff';
  cal.bar.style.width = '100%';
  cal.bar.style.background = '#7df9ff';
  const names = ['食指', '中指', '無名指', '小指'];
  const weak = res.report.fingers.map((r, i) => (r.quality === 'overlap' ? names[i] : null)).filter(Boolean);
  if (res.report.thumb.quality === 'overlap') weak.push('拇指（讚／握拳）');
  const lines = [weak.length
    ? `⚠ ${weak.join('、')} 伸直和彎曲時差異不大，比的時候請把這幾根手指伸直／彎曲得更明顯`
    : '每根手指伸直／彎曲都分得很清楚 👍'];
  if (!autoLock) lines.push(hand.sure ? '左右手判定：已確認 ✓' : '⚠ 左右手判定不夠確定（校準時可能兩手都入鏡，或用了左手），如果左右顛倒請重新校準並只舉右手');
  cal.sub.innerHTML = lines.join('<br>');
  cal.result.innerHTML = CAL_ORDER.map((id) => {
    const a = res.accuracy[id] ?? 0, s = SPELLS[id];
    const cls = a >= 0.9 ? 'ok' : a >= 0.7 ? 'mid' : 'bad';
    return `<div class="${cls}"><span>${s.hand}</span><b>${Math.round(a * 100)}%</b></div>`;
  }).join('');
  cal.cancel.classList.add('hidden');
  for (const b of [cal.done, cal.redo, cal.exportBtn]) b.classList.remove('hidden');
  play('holy');
}

function exportCalib() {
  if (!calib.last) return;
  const blob = new Blob([JSON.stringify(calib.last, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gesture-calibration-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

cal.btn.addEventListener('click', startCalib);
cal.redo.addEventListener('click', startCalib);
cal.done.addEventListener('click', closeCalib);
cal.exportBtn.addEventListener('click', exportCalib);
cal.cancel.addEventListener('click', closeCalib);
cal.reset.addEventListener('click', () => {
  applyConfig(null);
  try { localStorage.removeItem(CAL_KEY); } catch { /* ignore */ }
  updateCalibState(null);
  showBanner('已恢復預設值', '#9aa3c7');
});

function stopActiveCamera() {
  const active=tracker;
  tracker=null;
  if(active?.close)active.close();
  else {
    ui.video.srcObject?.getTracks().forEach(t=>t.stop());
    ui.video.srcObject=null;
  }
  ui.cam.classList.add('hidden');
  $('#camera-settings').classList.add('hidden');
}
function setKeyboardHint(){
  ui.hint.textContent = IS_TOUCH
    ? '手指在畫面上拖曳＝瞄準；按住下方法術集氣，放開施放（輕點＝直接施放）'
    : '鍵盤滑鼠：滑鼠移動準心；按住數字鍵 1～6 集氣，放開施放，按滿 1.5 秒放強化版（輕按＝直接施放）';
}

async function startCamera() {
  stagePicker.disabled = true;
  ui.btnCam.disabled = ui.btnKbd.disabled = ui.btnRank.disabled = ui.btnTraining.disabled = true;
  ui.status.textContent = '';
  showLoading(ui.loading, 'camera', 0);
  initAudio();
  wakeStageMusic();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error(window.isSecureContext
      ? '這個瀏覽器不支援攝影機'
      : '攝影機只能在 https:// 網址（或電腦上的 http://localhost）使用，不能直接開 html 檔');
    const { HandTracker } = await import('./hands.js');
    tracker = new HandTracker(ui.video, ui.overlay);
    tracker.mirrored = !aimCfg.flipX;
    tracker.lite = IS_TOUCH || world.quality === 'low';
    // 模型內部會縮到 224px 左右，手機用小一點的影像就好，省下每次上傳到 GPU 的時間
    if (IS_TOUCH) tracker.captureSize = [480, 360];
    // Android 預設把辨識放到背景執行緒（辨識那幾十毫秒畫面不會停住）；網址加 ?worker=0／?worker=1 可以強制關／開，?cpu 改用 CPU 辨識
    tracker.useWorker = URL_PARAMS.has('worker') ? URL_PARAMS.get('worker') !== '0' : IS_ANDROID;
    if (URL_PARAMS.has('cpu')) tracker.delegate = 'CPU';
    await tracker.init((step, label) => showLoading(ui.loading, 'camera', step, label));
    showLoading(ui.loading, 'camera', 4);
    hideLoading(ui.loading);
    ui.start.classList.add('hidden');
    ui.cam.classList.remove('hidden');
    $('#camera-settings').classList.remove('hidden');
    updateTargetingUI();
    keepAwake();
    if (!autoLock && !loadCalibration()) startCalib();
    else startGame();
  } catch (e) {
    console.error(e);
    stopActiveCamera();
    const why = e.name === 'NotAllowedError' ? '攝影機權限被拒絕，請到瀏覽器設定允許這個網站使用攝影機' : (e.message || e.name);
    hideLoading(ui.loading);
    ui.status.textContent = `無法啟動攝影機：${why}。可以先按「${ui.btnKbd.textContent.trim()}」。`;
    ui.btnCam.disabled = ui.btnKbd.disabled = ui.btnRank.disabled = ui.btnTraining.disabled = false;
    stagePicker.disabled = false;
  }
}

ui.btnCam.addEventListener('click', startCamera);
if (IS_TOUCH) ui.btnKbd.textContent = '👆 觸控玩';
ui.btnKbd.addEventListener('click', () => {
  initAudio();
  wakeStageMusic();
  ui.start.classList.add('hidden');
  setKeyboardHint();
  if (IS_TOUCH) showBanner('拖曳瞄準・按住法術集氣', '#9aa3c7');
  keepAwake();
  startGame();
});

// ── 手機：玩的時候螢幕不要自動變暗 ──
let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* 不支援就算了 */ }
}
document.addEventListener('visibilitychange', () => {
  syncMusic();
  if (document.visibilityState === 'visible' && wakeLock?.released !== false && game.state !== 'menu') keepAwake();
});

// ── 畫質：自動依幀率調降；也可以手動切換 ──
const Q_KEY = 'fingertip-arcana.quality';
const Q_NAMES = { auto: '自動', high: '清晰', medium: '平衡', low: '省效能' };
const Q_ORDER = ['high', 'medium', 'low'];
let qMode = 'auto';
try { qMode = localStorage.getItem(Q_KEY) || 'auto'; } catch { /* ignore */ }
if (!Object.hasOwn(Q_NAMES, qMode)) qMode = 'auto';
const qualitySelect = $('#quality-mode');
const automaticQuality = qualitySelect.querySelector('[value=auto]');
const perf = { frames: 0, time: 0, skip: 2 };
// Mobile starts balanced without expensive glow; sustained stalls can step down.
const mobileMonitor = new MobileQualityMonitor();
const START_LEVEL = MOBILE_GRAPHICS ? 'medium' : 'high';
function applyQuality() {
  world.setQuality(qMode === 'auto' ? perf.autoLevel ?? START_LEVEL : qMode);
  if (qMode === 'auto') perf.autoLevel = world.quality;
  qualitySelect.value = world.lite ? 'low' : qMode;
  automaticQuality.textContent = qMode === 'auto' ? `自動（目前：${Q_NAMES[world.quality]}）` : '自動';
  perf.frames = perf.time = 0;
  perf.skip = IS_TOUCH ? 1 : 2; // 手機先觀察少一點，卡的話早點降
  if (tracker) tracker.lite = IS_TOUCH || world.quality === 'low';
  syncGraphicsStatus();
}
qualitySelect.addEventListener('change', () => {
  const next = qualitySelect.value;
  if (!Object.hasOwn(Q_NAMES, next)) return;
  qMode = next;
  if (qMode === 'auto') { perf.autoLevel = undefined; mobileMonitor.reset(); }
  try { localStorage.setItem(Q_KEY, qMode); } catch { /* ignore */ }
  applyQuality();
});
applyQuality();
/** 每 2 秒看一次平均幀率，太低就降一級（只降不升，避免畫質一直跳來跳去） */
function watchPerf(rawDt) {
  if (world.lite || qMode !== 'auto' || document.visibilityState !== 'visible' || game.state !== 'play' || rawDt > 0.5) return;
  if (MOBILE_GRAPHICS) {
    const next = mobileMonitor.sample(rawDt, world.quality);
    if (next && next !== world.quality) {
      const restored = world.quality === 'low' && next === 'medium';
      perf.autoLevel = next;
      applyQuality();
      showBanner(restored ? '畫面已穩定，恢復平衡畫質' : '為了維持流暢，已調低畫質', '#acd7d6');
    }
    return;
  }
  perf.frames++;
  perf.time += rawDt;
  if (perf.time < 2) return;
  const fps = perf.frames / perf.time;
  perf.frames = perf.time = 0;
  if (perf.skip > 0) { perf.skip--; return; } // 剛開始或剛換畫質，先不判斷
  const i = Q_ORDER.indexOf(world.quality);
  if (fps < 40 && i < Q_ORDER.length - 1) {
    perf.autoLevel = fps < 24 ? 'low' : Q_ORDER[i + 1]; // 很卡就直接降到低
    applyQuality();
    showBanner(`畫面不夠順，畫質自動調為「${Q_NAMES[world.quality]}」`, '#9aa3c7');
  }
}

// ── 預先編譯 shader，避免第一次施法、第一隻魔偶出現時卡頓 ──
// 自動畫質可能中途降到「低」（不用後製、不畫陰影），那組 shader 也先編好，降級時才不會卡一下
const warmLevels = qMode === 'auto' ? Q_ORDER.slice(Q_ORDER.indexOf(world.quality)) : [world.quality];
showLoading(ui.loading, 'game', 3);
await yieldLoadingFrame();
if (!world.lite && !MOBILE_GRAPHICS) {
  const keepers = new THREE.Group();
  let unwarm;
  try {
    unwarm = caster.prewarm();
    for (const type of ['grunt','runner','brute','wolf','plant']) enemies.spawn(type,0,-60);
    for (const mat of KEEP_MATS) keepers.add(new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1),mat));
    keepers.position.y = -50;
    world.scene.add(keepers);
    for (const lv of warmLevels) world.precompile(lv);
  } catch (error) {
    console.warn('Skipping optional 3D shader warmup.',error);
  } finally {
    world.scene.remove(keepers);
    unwarm?.();
    enemies.clear();
  }
}

/**
 * 只編譯 shader 還不夠：iPhone（Metal）和不少 Android 的 GPU 要到「第一次真的畫」某種材質時才建立繪圖管線，
 * 第一次放某招強化版就會卡上半秒。所以開場把畫布藏起來、解析度降到最低，真的把每招（普通＋強化）
 * 和三種魔偶都畫過幾秒，再清乾淨。
 */
function warmRender() {
  warming = true;
  const ids = Object.keys(SPELLS);
  world.warmup(warmLevels, () => {
    let t = 0;
    const DT = 0.08; // 粗一點的步長：每個效果的各個階段還是都會畫到，幀數少一半
    const run = (sec) => {
      for (let i = 0; i < sec / DT; i++) {
        t += DT;
        caster.update(DT);
        world.update(DT, t);
      }
    };
    enemies.spawn('grunt', -4, -9);
    enemies.spawn('runner', 0, -10);
    enemies.spawn('brute', 4, -9);
    enemies.spawn('wolf', -2, -10);
    enemies.spawn('plant', 2, -10);
    run(0.3);
    for (const charged of [false, true]) {
      ids.forEach((id, i) => caster.cast(id, castOrigin(), new THREE.Vector3(-6 + i * 2.4, 0, -9), charged));
      run(1.2);
    }
    run(1.5);
    for (let i = 0; i < 60 && caster.fx.length; i++) run(0.24);
    enemies.clear();
    world.particles.clear();
    world.shake = 0;
  });
  warming = false;
}
showLoading(ui.loading, 'game', 4);
await yieldLoadingFrame();
if (!world.lite && !MOBILE_GRAPHICS) {
  try { warmRender(); }
  catch(error) {
    warming=false;
    enemies.clear();
    world.particles.clear();
    console.warn('Skipping optional 3D render warmup.',error);
  }
}
showLoading(ui.loading, 'game', 5);
hideLoading(ui.loading);
if (world.lite) ui.status.textContent = '目前使用相容畫面，出怪、配樂及遊戲進度不變。';
preloadCastArt();
syncStageMenuPreview();
stagePicker.disabled = false;
ui.btnCam.disabled = ui.btnKbd.disabled = ui.btnRank.disabled = ui.btnTraining.disabled = false;

// ── 主迴圈 ──
let last = performance.now(), simulationTime = 0;
let lastDetect = 0;
const dbg = URL_PARAMS.has('debug') ? { el: document.createElement('div'), shown: 0, n: 0, time: 0, worst: 0, main: 0, mainMax: 0, js: 0 } : null;
if (dbg) {
  Object.assign(dbg.el.style, {
    position: 'fixed', left: '50%', top: '64px', transform: 'translateX(-50%)', zIndex: 999, pointerEvents: 'none',
    font: '11px/1.35 ui-monospace, monospace', color: '#cfe', background: 'rgba(0,0,0,.65)', padding: '4px 8px',
    borderRadius: '6px', whiteSpace: 'pre-wrap', width: 'max-content', maxWidth: '96vw',
  });
  document.body.appendChild(dbg.el);
}
// 兩次手部偵測之間至少隔幾 ms：0＝攝影機每來一張新影格就偵測（約 30 次／秒）；
// 低畫質隔 48ms，等於大約每兩張影格偵測一次（約 15～20 次／秒）
const DETECT_MS = { high: 0, medium: 0, low: 48 };
function frame(now) {
  requestAnimationFrame(frame); // 先排下一幀：就算這一幀出錯，遊戲也不會整個停住
  const t0 = dbg ? performance.now() : 0;
  let detT = 0;
  const rawDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.1, rawDt);
  last = now;
  if (game.state==='loading') return; // 獨立的進關檢查負責辨識，這裡不執行戰鬥或時鐘。
  if (gameOverlayOpen()) return; // 背包或技能配點開啟時，暫停戰鬥、時間及手勢辨識
  watchPerf(rawDt);
  simulationTime += dt;

  // 手部偵測很吃效能（手機上和畫面搶同一顆 GPU）：依畫質限制每秒偵測次數
  if (tracker) {
    // 背景執行緒辨識不會卡住畫面，就不用限制次數
    if (now - lastDetect >= (tracker.worker ? 0 : DETECT_MS[world.quality])) {
      const d0 = dbg ? performance.now() : 0;
      const r = tracker.detect();
      if (dbg) detT = performance.now() - d0;
      if (r !== undefined) { lastDetect = now; onHand(r, now); }
    }
  } else if (!calib.active) {
    applyCharge(kbGesture ?? G.NONE, now); // 鍵盤模式
  }
  // 鍵盤模式一直跟滑鼠；攝影機模式只在滑鼠剛動過、且沒看到瞄準手時才用滑鼠（避免手短暫掉格時準心被拉走）
  const target = acquireTarget();
  world.reticle.visible = !usingAutoLock() || !!target;
  if (target) world.aimAt(target.pos, 1);
  else if (!usingAutoLock() && mouseAim && (!tracker || (!aimSeen && now - mouseMoved < 1500))) {
    world.aimAt(mouseAim, 0.5);
  }

  if (!calib.active) optionalVisual('charge display', () => {
    updateChargeUI();
    const s = SPELLS[hold.gesture];
    if (s && hold.progress > 0) caster.charge(castOrigin(), s.color, hold.progress, hold.ready, dt);
  });

  if (game.state === 'play' && enemies.running) { game.time += dt; game.stageTime += dt; }
  updateStage();
  caster.update(dt);
  world.update(dt, simulationTime, game.state==='menu' ? 0 : game.stageTime);
  if (game.state === 'play') usePotion(true);
  if (target?.alive) {
    const pos = world.toScreen(target.visualCenter);
    lockMark.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -50%)`;
    lockMark.classList.toggle('hidden', !pos.visible);
  } else lockMark.classList.add('hidden');
  updateElementHUD(target);

  // 傷害數字
  for (let i = dmgNums.length - 1; i >= 0; i--) {
    const d = dmgNums[i];
    d.t += dt;
    if (!hitFeedback.reducedMotion) d.pos.y += dt * (d.firstCritical ? .94 : 1.2);
    const s = world.toScreen(d.pos);
    const zoom = hitFeedback.reducedMotion ? 1 : 1 + Math.max(0, (d.firstCritical ? .29 : .16) - d.t * 1.8);
    const lifetime = d.firstCritical ? 1.16 : d.followup ? .72 : 1.1;
    d.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%,-50%) scale(${zoom})`;
    d.el.style.opacity = Math.max(0, 1 - Math.max(0, d.t - (lifetime - .42)) / .42);
    if (d.t > lifetime) { d.el.remove(); dmgNums.splice(i, 1); }
  }

  // HUD（只在數值改變時寫入，避免每幀觸發版面重算）
  updateHealthHUD();
  setText(ui.kills, game.kills);
  setText(ui.score, game.score);
  setText(ui.time, `${Math.floor(game.stageTime / 60)}:${String(Math.floor(game.stageTime % 60)).padStart(2, '0')}`);
  const streakOn = game.streak > 1 && now - game.lastKill < 2500;
  setText(ui.combo, streakOn ? `${game.streak} 連殺！ ×${Math.min(5, game.streak)}` : '');
  if (dbg) debugTick(now, rawDt, detT, performance.now() - t0);
}

// ── 效能顯示：網址加 ?debug 才會出現（例如 https://osuan.dev/Magic/?debug） ──
// 主執行緒：這一幀花在手部辨識的時間；JS：整幀扣掉辨識的時間；最慢：這段時間裡最久的一幀
function debugTick(now, rawDt, detT, frameT) {
  const d = dbg;
  d.n++; d.time += rawDt; d.worst = Math.max(d.worst, rawDt);
  d.main += detT; d.mainMax = Math.max(d.mainMax, detT); d.js += frameT - detT;
  if (now - d.shown < 500 || d.time < 0.25) return;
  d.shown = now;
  const st = tracker?.stats, n = Math.max(1, d.n);
  const det = st && st.detN ? `${(st.detSum / st.detN).toFixed(1)}／${st.detMax.toFixed(0)}ms ×${st.detN}` : '—';
  if (st) st.detSum = st.detN = st.detMax = 0;
  const v = ui.video;
  d.el.textContent = [
    `fps ${(d.n / Math.max(0.001, d.time)).toFixed(0)}　最慢一幀 ${(d.worst * 1000).toFixed(0)}ms　JS ${(d.js / n).toFixed(1)}ms`,
    `辨識 ${st ? `${st.mode} ${st.delegate}` : '（沒開攝影機）'}　每次 ${det}`,
    `主執行緒卡在辨識 平均 ${(d.main / n).toFixed(1)}／最多 ${d.mainMax.toFixed(0)}ms${st?.error ? `　錯誤：${st.error}` : ''}`,
    `畫質 ${Q_NAMES[world.quality]}（${Q_NAMES[qMode]}）　鏡頭 ${v.videoWidth}×${v.videoHeight}　畫布 ${world.renderer.domElement.width}×${world.renderer.domElement.height}`,
  ].join('\n');
  Object.assign(d, { n: 0, time: 0, worst: 0, main: 0, mainMax: 0, js: 0 });
}
function updateElementHUD(locked) {
  const el = ui.targetElement;
  const enemy = game.state === 'play' && enemies.running
    ? (locked?.alive ? locked : enemies.nearest(world.aim, 1.65) ?? (enemies.boss?.alive ? enemies.boss : null))
    : null;
  const element = enemy && ELEMENTS[getEnemyElement(enemy.type)];
  const weakness = enemy && ELEMENTS[getEnemyWeakness(enemy.type)];
  const show = !!(element && weakness);
  el.classList.toggle('hidden', !show);
  if (show) {
    const label = `${element.name}系｜弱點：${weakness.name}系`;
    if (el.textContent !== label) el.textContent = label;
    if (el.title !== enemy.T.name) el.title = enemy.T.name;
  }
}
function setText(el, v, onChange) {
  v = String(v);
  if (el.textContent === v) return;
  el.textContent = v;
  onChange?.();
}
requestAnimationFrame(frame);

// 給除錯／自動測試用
window.__magic = { castNow, get world(){return world;}, caster, enemies, game, THREE, onHand, startCalib, calib, CONFIG, charger, startGame, gameOver, ranking, step: frame, aimCfg, depth, applyQuality, get qMode() { return qMode; }, get aimSide() { return aimSide; },
  /** 測試用：掛上一個不開攝影機的追蹤器（只用來畫骨架），手部資料由 onHand 手動餵 */
  async attachTestTracker() {
    const { HandTracker } = await import('./hands.js');
    tracker = new HandTracker(ui.video, ui.overlay);
    tracker.detect = () => undefined;
    tracker.mirrored = !aimCfg.flipX;
    ui.cam.classList.remove('hidden');
    $('#camera-settings').classList.remove('hidden');
    return true;
  },
};

showIntroOnce();
