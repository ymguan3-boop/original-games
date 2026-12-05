const HAPTIC_KEY = 'gesture-tower.haptics.v1';
const SHOWN_MS = 820;
const HIT_SUM_MS = 115;
const PULSE_COOLDOWN_MS = 180;
const HAPTIC_COOLDOWN_MS = 270;

export function classifyHitSide(screenX) {
  return screenX < .43 ? 'left' : screenX > .57 ? 'right' : 'center';
}

export function appliedLoss(before, after) {
  return Math.max(0, +(before - after).toFixed(2));
}

export class HitFeedback {
  constructor({ canvas, settings, touch }) {
    this.canvas = canvas;
    this.touch = touch;
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.hapticSupported = touch && typeof navigator.vibrate === 'function';
    this.haptics = true;
    try { this.haptics = localStorage.getItem(HAPTIC_KEY) !== 'off'; } catch { /* Private storage may be disabled. */ }

    this.edge = document.createElement('div');
    this.edge.id = 'ward-hit-edge';
    this.edge.className = 'ward-hit-edge';
    this.edge.setAttribute('aria-hidden', 'true');
    this.edge.innerHTML = `<svg class="ward-hit-crack" viewBox="0 0 118 190" aria-hidden="true" focusable="false"><path d="M0 19 21 55 12 75 34 79 38 104 69 110 80 133 113 147M21 55 48 55 62 26 98 8M34 79 57 66 77 78 107 70M38 104 23 121 37 154 30 183M69 110 85 95 117 89M80 133 72 162 83 183"/></svg>`;
    this.badge = document.createElement('div');
    this.badge.className = 'ward-hit-badge';
    this.badge.setAttribute('role', 'status');
    this.badge.setAttribute('aria-live', 'polite');
    const caption = document.createElement('span');
    caption.className = 'ward-hit-caption';
    this.badge.append(caption);
    this.caption = caption;
    this.amount = document.createElement('strong');
    this.amount.className = 'ward-hit-amount';
    this.badge.append(this.amount);
    document.body.append(this.edge, this.badge);

    const label = document.createElement('label');
    label.className = 'settings-hit-haptics';
    const choice = document.createElement('input');
    choice.type = 'checkbox';
    choice.checked = this.hapticSupported && this.haptics;
    choice.disabled = !this.hapticSupported;
    const heading = document.createElement('span');
    heading.textContent = this.hapticSupported ? '受擊震動' : '受擊震動（此瀏覽器不支援）';
    label.append(heading, choice);
    settings?.querySelector('.settings-quality')?.after(label);
    choice.addEventListener('change', () => {
      this.haptics = choice.checked;
      try { localStorage.setItem(HAPTIC_KEY, this.haptics ? 'on' : 'off'); } catch { /* Keep this session's choice. */ }
      if (!this.haptics && this.hapticSupported) {
        try { navigator.vibrate(0); } catch { /* Ignore denied hardware access. */ }
      }
    });
    this.reset();
  }

  get reducedMotion() { return this.motion.matches; }

  hit({ amount, screenX = .5, kind = 'breach' }) {
    if (!(amount > 0)) return;
    const now = performance.now();
    const side = classifyHitSide(screenX);
    const stacked = now - this.lastHit < HIT_SUM_MS;
    this.total = stacked ? +(this.total + amount).toFixed(2) : amount;
    this.lastHit = now;
    this.badge.classList.add('is-active');
    this.edge.classList.add('is-active');
    this.edge.dataset.hitSide = side;
    this.caption.textContent = stacked ? '結界連續受創' : kind === 'thorn' ? '結界被荊刺擊中' : kind === 'boss' ? '首領震波擊中結界' : kind === 'ranged' ? '遠距攻擊擊中結界' : '結界受創';
    this.amount.textContent = `−${this.total}`;
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), SHOWN_MS);

    // Only the WebGL canvas moves briefly. UI elements, pointer/touch
    // coordinates and the camera's world projection remain unchanged.
    if (!this.reducedMotion && now - this.lastPulse >= PULSE_COOLDOWN_MS) {
      this.lastPulse = now;
      const x = side === 'left' ? 6 : side === 'right' ? -6 : 0;
      const y = side === 'center' ? 5 : 2;
      this.jolt?.cancel();
      // Avoid re-compositing the entire WebGL canvas on phone hit frames.
      // The border, badge and haptic pulse still report the same hit.
      if (!this.touch) this.jolt = this.canvas?.animate?.([
        { transform: 'translate(0, 0)' },
        { transform: `translate(${x}px, ${y}px)`, offset: .22 },
        { transform: `translate(${-x * .38}px, ${-y * .38}px)`, offset: .56 },
        { transform: 'translate(0, 0)' },
      ], { duration: 185, easing: 'ease-out' });
      this.pulse?.cancel();
      this.pulse = this.edge.animate?.([{ opacity: .95 }, { opacity: .78, offset: .25 }, { opacity: .62 }],
        { duration: 320, easing: 'ease-out' });
    }
    if (this.hapticSupported && this.haptics && now - this.lastBuzz >= HAPTIC_COOLDOWN_MS) {
      this.lastBuzz = now;
      try { navigator.vibrate(amount >= 14 ? 45 : 24); } catch { /* Unsupported or declined in this browser. */ }
    }
  }

  hide() {
    this.badge.classList.remove('is-active');
    this.edge.classList.remove('is-active');
  }

  reset() {
    clearTimeout(this.hideTimer);
    this.hide();
    this.jolt?.cancel();
    this.pulse?.cancel();
    this.lastHit = this.lastPulse = this.lastBuzz = -Infinity;
    this.total = 0;
    this.caption.textContent = '';
    this.amount.textContent = '';
  }
}
