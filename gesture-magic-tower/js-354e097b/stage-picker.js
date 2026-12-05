import { STAGES } from './stage-one.js';

export const STAGE_SAVE_KEY = 'gesture-tower.cleared-stages.v1';
const ids = Object.keys(STAGES).map(Number);
const validId = id => Number.isInteger(id) && Object.hasOwn(STAGES,id);
function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}
export class ClearedStages {
  constructor(storage = browserStorage()) {
    this.storage = storage;
    this.cleared = new Set();
    this.read();
  }
  read() {
    try {
      const save = JSON.parse(this.storage?.getItem(STAGE_SAVE_KEY) ?? 'null');
      if (save?.v !== 1 || !Array.isArray(save.cleared)) return;
      for (const id of save.cleared) if (validId(id)) this.cleared.add(id);
    } catch { /* Storage is optional for this session. */ }
  }
  has(id) { return this.cleared.has(id); }
  canStart(id) { return validId(id) && (id === 1 || this.has(id) || this.has(id - 1)); }
  startId(id) { return this.canStart(id) ? id : 1; }
  latestPlayable() {
    for (let i = ids.length - 1; i >= 0; i--) if (this.canStart(ids[i])) return ids[i];
    return 1;
  }
  markCleared(id) {
    if (!validId(id)) return false;
    this.read();
    if (this.has(id)) return false;
    this.cleared.add(id);
    try { this.storage?.setItem(STAGE_SAVE_KEY, JSON.stringify({v:1,cleared:ids.filter(x=>this.has(x))})); } catch { /* Keep this session's clears. */ }
    return true;
  }
}

const chapter = id => `第 ${id} 關`;
const alternateArt = {1:'goblin-camp',5:'clockwork-citadel',6:'puppet-theater'};
const picture = id => new URL(`../art/stage-cards/stage-${id}${alternateArt[id] ? '-' + alternateArt[id] : ''}.webp`, import.meta.url).href;
const node = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
};
export class StagePicker {
  constructor(trigger, dialog, history) {
    this.trigger = trigger;
    this.dialog = dialog;
    this.history = history;
    this.selected = null;
    this.manualSelection = false;
    this.cards = new Map();
    this.thumb = this.trigger.querySelector('.stage-entry-image');
    this.label = this.trigger.querySelector('.stage-entry-value');
    const list = this.dialog.querySelector('.stage-map-grid');
    this.closeButton = this.dialog.querySelector('.stage-map-close');
    for (const id of ids) {
      const button = node('button', 'stage-map-card');
      button.type = 'button';
      const image = node('img','stage-card-image');
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.src = picture(id);
      const details = node('span','stage-card-details');
      details.append(node('span','stage-card-chapter',chapter(id)), node('strong','stage-card-title',STAGES[id].name));
      const status = node('span','stage-card-status');
      button.append(image, details, status);
      button.addEventListener('click', () => this.choose(id));
      list.append(button);
      this.cards.set(id, {button,status});
    }
    this.trigger.addEventListener('click',()=>this.open());
    this.closeButton.addEventListener('click',()=>this.dialog.close());
    this.dialog.addEventListener('close',()=>{
      this.trigger.setAttribute('aria-expanded','false');
      if (!this.trigger.disabled) this.focus();
    });
    this.refresh();
  }
  get value() { return this.history.startId(this.selected); }
  set disabled(value) {
    this.trigger.disabled = value;
    if (value && this.dialog.open) this.dialog.close();
  }
  open() {
    if (this.trigger.disabled || this.dialog.open) return;
    this.refresh();
    this.dialog.showModal();
    this.trigger.setAttribute('aria-expanded','true');
    (this.cards.get(this.value)?.button ?? this.closeButton).focus({preventScroll:true});
  }
  choose(id) {
    if (this.trigger.disabled || !this.dialog.open || !this.history.canStart(id)) return false;
    this.selected = id;
    this.manualSelection = true;
    this.refresh();
    this.onSelect?.(id);
    this.dialog.close();
    return true;
  }
  selectLatest() {
    this.manualSelection = false;
    this.refresh();
  }
  refresh() {
    this.history.read();
    if (!this.manualSelection || !this.history.canStart(this.selected))
      this.selected = this.history.latestPlayable();
    for (const [id, {button,status}] of this.cards) {
      const cleared = this.history.has(id), enabled = this.history.canStart(id), selected = id === this.selected;
      const state = cleared ? '已通關' : !enabled ? `先通過第 ${id - 1} 關` : id === 1 ? '可挑戰' : '已解鎖';
      button.disabled = !enabled;
      button.dataset.state = cleared ? 'cleared' : enabled ? 'open' : 'locked';
      button.setAttribute('aria-pressed',String(selected));
      status.textContent = state;
    }
    this.label.textContent = `${chapter(this.selected)}・${STAGES[this.selected].name}`;
    if (this.thumb.dataset.chapter !== String(this.selected)) {
      this.thumb.src = picture(this.selected);
      this.thumb.dataset.chapter = String(this.selected);
    }
  }
  focus() { this.trigger.focus(); }
}
