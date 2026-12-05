import { SKILLS } from './progression.js';
import { critChanceFor, formatRate } from './critical-stats.js';

export class TrainingUI {
  constructor(model, buttons, hooks) {
    this.model = model;
    this.hooks = hooks;
    this.dialog = document.createElement('dialog');
    this.dialog.id = 'training-dialog';
    this.dialog.setAttribute('aria-labelledby', 'training-title');
    this.dialog.innerHTML = `
      <header class="training-head">
        <div><h2 id="training-title">角色配點</h2><p class="training-points" aria-live="polite"></p></div>
        <button type="button" class="training-close">關閉</button>
      </header>
      <p>每升一級獲得 1 點。你可以先留著，或分配給下列能力。這裡顯示角色本身的能力，不含裝備加成。</p>
      <div class="training-skills"></div>
    `;
    this.close = this.dialog.querySelector('.training-close');
    this.points = this.dialog.querySelector('.training-points');
    this.rows = {};
    const list = this.dialog.querySelector('.training-skills');
    for (const [key, skill] of Object.entries(SKILLS)) {
      const row = document.createElement('div');
      row.className = 'training-row';
      row.innerHTML = `<img src="./art/inventory/${skill.image}.webp" width="42" height="42" alt="">
        <div><strong>${skill.title}</strong><small class="training-value"></small></div><button type="button" aria-label="加點：${skill.title}">加 1 點</button>`;
      const button = row.querySelector('button');
      this.rows[key] = {
        button, label: row.querySelector('.training-value'),
      };
      button.addEventListener('click', () => {
        if (!this.hooks.spend(key)) return;
        this.refresh();
        if (button.disabled) (Object.values(this.rows).find(r => !r.button.disabled)?.button ?? this.close).focus();
      });
      list.append(row);
    }
    document.body.append(this.dialog);
    this.close.addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => {
      if (!this.dialog.open) this.hooks.onClose();
    });
    for (const button of buttons) {
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', this.dialog.id);
      button.addEventListener('click', () => {
        if (this.dialog.open || !this.hooks.onOpen()) return;
        this.refresh();
        this.dialog.showModal();
        this.close.focus();
      });
    }
  }
  get isOpen() { return this.dialog.open; }
  refresh() {
    const p = this.model;
    this.points.textContent = `Lv. ${p.level}・剩餘 ${p.points} 點`;
    const values = { damage: `+${p.damagePercent}%`, area: `+${p.areaPercent}%`, vitality: p.maxHp, ward: `${p.wardPercent}%`, crit: formatRate(critChanceFor(p.critPoints)) };
    for (const [key, { button, label }] of Object.entries(this.rows)) {
      const skill = SKILLS[key];
      label.textContent = `目前 ${values[key]}｜每點 ${skill.gain}${skill.capLabel ? `｜${skill.capLabel}` : ''}`;
      button.textContent = skill.cap && p.spent[key] >= skill.cap ? '已達上限' : '加 1 點';
      button.disabled = !p.canSpend(key);
    }
  }
}
