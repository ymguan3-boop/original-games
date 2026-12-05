import { loadStageImage } from './stage-art.js';
const IDS = ['open', 'point', 'victory', 'horns', 'thumbs', 'fist'];
const CAST_ART = './art/cast-v7/';
const ART_URL = (id, type) => CAST_ART + id + '-' + type + '.webp';

export class CastingBanner {
  constructor(root) {
    this.root = root;
    this.icon = root.querySelector('.cast-emblem');
    this.name = root.querySelector('.cast-title');
    this.kind = root.querySelector('.cast-kind');
    this.visibleUntil = 0;
    this.serial = 0;
    this.timer = 0;
  }

  show(id, spell, charged) {
    if (!IDS.includes(id) || !spell) return false;
    const now = performance.now();
    // A rapid basic follow-up must not hide a charged cast before players can see it.
    if (!charged && now < this.visibleUntil) return false;
    const mode = charged ? 'charged' : 'basic';
    const duration = charged ? 1580 : 900;
    this.visibleUntil = charged ? now + 440 : 0;
    this.root.dataset.tier = mode;
    this.root.style.setProperty('--cast-accent', spell.color);
    this.root.style.setProperty('--cast-letter-art', `url("${ART_URL(id, 'type')}")`);
    this.icon.src = ART_URL(id, mode);
    this.name.textContent = charged ? spell.charged : spell.name;
    this.kind.textContent = charged ? '強化施法' : '普通施法';
    this.root.hidden = false;
    this.root.classList.remove('is-visible');
    void this.root.offsetWidth;
    this.root.classList.add('is-visible');
    clearTimeout(this.timer);
    const frame = ++this.serial;
    this.timer = setTimeout(() => {
      if (frame !== this.serial) return;
      this.root.classList.remove('is-visible');
      this.root.hidden = true;
    }, duration);
    return true;
  }
}

export async function preloadCastArt() {
  const images=await Promise.all(IDS.flatMap(id=>['basic','charged','type'].map(
    type=>loadStageImage(`cast-v7/${id}-${type}.webp`)
  )));
  return images.every(Boolean);
}
