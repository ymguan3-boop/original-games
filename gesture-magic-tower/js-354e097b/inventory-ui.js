import { STAGES } from './stage-one.js';
import { ELEMENTS, getEnemyElement, getEnemyWeakness } from './elements.js';
// 本機背包、手動補血、裝備切換和掉落公告。不直接修改戰鬥資料。
import { BOSS_LOOT, DROP_RATES, GEAR_SLOTS, HEAL_AMOUNT, HEAL_PRICE, LOOT_STAGES, RARITIES, gearRating } from './loot.js';

const AUTO_KEY = 'gesture-magic-tower.auto-heal.v1';
const AUTO_EQUIP_KEY = 'gesture-magic-tower.auto-equip.v1';
export function loadAutoEquipPref() {
  try { return localStorage.getItem(AUTO_EQUIP_KEY)==='on'; }
  catch { return false; }
}
function saveAutoEquipPref(enabled) {
  try { localStorage.setItem(AUTO_EQUIP_KEY,enabled?'on':'off'); } catch { /* 本局仍有效 */ }
}
const RATING_TEXT=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});

export function isCriticalHealth(hp, maxHp) {
  return Number.isFinite(hp) && maxHp > 0 && hp * 5 < maxHp;
}
export function loadHealPrefs() {
  try {
    const record = JSON.parse(localStorage.getItem(AUTO_KEY) || '{}');
    return { enabled: record.enabled === true, threshold: [.20, .30, .40, .50].includes(record.threshold) ? record.threshold : .30 };
  } catch { return { enabled: false, threshold: .30 }; }
}
function saveHealPrefs(enabled, threshold) {
  try { localStorage.setItem(AUTO_KEY, JSON.stringify({ enabled, threshold })); } catch { /* 私密瀏覽：僅保留本次設定 */ }
}
const pct = (x) => `${Number((x * 100).toFixed(2))}%`;
const BONUS_TEXT = {
  damageBonus: (n) => '攻擊力 +' + pct(n),
  areaBonus: (n) => '法術半徑 +' + pct(n),
  wardBonus: (n) => '受傷減免 +' + pct(n),
  maxHpBonus: (n) => '結界生命上限 +' + n,
  critBonus: (n) => '爆擊率 +' + Number((n * 100).toFixed(2)) + ' 個百分點',
};
const COMPARE_LABELS={damageBonus:'攻擊',areaBonus:'半徑',wardBonus:'減傷',maxHpBonus:'生命',critBonus:'爆擊率'};
const deltaText=(n,unit)=>`${n>0?'+':'−'}${Number(Math.abs(n).toFixed(2))}${unit}`;
export function gearComparison(gear, equipped) {
  if (!equipped || equipped.id===gear.id) return [];
  const out=[];
  for (const [stat,label] of Object.entries(COMPARE_LABELS)){
    const delta=(gear.bonuses?.[stat]??0)-(equipped.bonuses?.[stat]??0);
    if (Math.abs(delta)>1e-6)
      out.push(label+' '+deltaText(delta*(stat==='maxHpBonus'?1:100),stat==='maxHpBonus'?'':stat==='critBonus'?' 個百分點':'%'));
  }
  const elements=new Set([gear.affix?.element,equipped.affix?.element].filter(e=>e&&ELEMENTS[e]));
  for (const element of elements) {
    const delta=(gear.affix?.element===element?gear.affix.bonus:0)-(equipped.affix?.element===element?equipped.affix.bonus:0);
    if (Math.abs(delta)>1e-6)out.push(ELEMENTS[element].name+'系傷害 '+deltaText(delta*100,'%'));
  }
  return out;
}
const SLOT_ART = { focus:'fire-staff', armor:'stone-armor', charm:'moss-charm' };
const el = (tag, cls, content) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (content) item.textContent = content;
  return item;
};
const art = (name, className = '') => {
  const frame = el('span', 'inventory-item-art' + (className ? ` ${className}` : ''));
  frame.setAttribute('aria-hidden','true');
  const img = el('img');
  img.alt = '';
  img.width = img.height = 64;
  img.decoding = 'async';
  img.draggable = false;
  img.src = new URL(`../art/inventory/${name}.webp`,import.meta.url).href;
  frame.append(img);
  return frame;
};

export class InventoryUI {
  constructor(button, loot, hooks) {
    this.button = button;
    this.loot = loot;
    this.hooks = hooks;
    this.queue = [];
    this.timer = 0;
    this.paused = false;
    this.remaining = 0;
    this.deadline = 0;
    this.dialog = el('dialog', 'inventory-dialog');
    this.dialog.id = 'inventory-dialog';
    this.dialog.setAttribute('aria-labelledby', 'inventory-title');
    this.dialog.innerHTML = `
      <header class="inventory-head">
        <div><span class="inventory-kicker" aria-hidden="true">✦ 法師行囊</span><h2 id="inventory-title">物品與裝備</h2><p>戰鬥已暫停。金幣、藥水與背包裝備會存於此瀏覽器，重開或重新整理都會保留。</p></div>
        <button class="inventory-close" type="button" aria-label="關閉物品視窗">關閉</button>
      </header>
      <section class="inventory-recovery" aria-labelledby="inventory-heal-title">
        <div class="inventory-heal-row">
          <div class="inventory-potion-description"><h3 id="inventory-heal-title">回復藥水</h3><span class="inventory-potions"></span></div>
          <button type="button" class="inventory-use">使用藥水</button>
        </div>
        <div class="inventory-shop">
          <div><strong>藥水商店</strong><span class="inventory-wallet"></span></div>
          <button type="button" class="inventory-buy"></button>
        </div>
        <div class="inventory-heal-settings">
          <label class="inventory-check"><input type="checkbox" class="inventory-auto">自動補血</label>
          <label class="inventory-threshold-label">生命低於 <select aria-label="自動補血門檻" class="inventory-threshold">
            <option value="0.20">20%</option><option value="0.30">30%</option><option value="0.40">40%</option><option value="0.50">50%</option>
          </select>時使用一瓶</label>
          <p class="inventory-note">會消耗背包藥水，生命歸零後不能復活。自動補血設定會保留到下一局。</p>
        </div>
      </section>
      <section class="inventory-equipment" aria-labelledby="inventory-equip-title">
        <h3 id="inventory-equip-title">目前裝備</h3>
        <div class="inventory-auto-equip-box">
          <label class="inventory-check"><input type="checkbox" class="inventory-auto-equip" aria-describedby="inventory-auto-equip-help">自動裝備</label>
          <span class="inventory-rating-total">已裝備總評價：0</span>
          <p id="inventory-auto-equip-help">各欄選總評價最高的裝備；撿到更好的會自動換上。手動換裝或卸下會關閉。</p>
          <p class="inventory-auto-equip-status" role="status"></p>
        </div>
        <p class="inventory-crit"></p>
        <div class="inventory-slots"></div>
        <h3>已取得裝備</h3>
        <div class="inventory-bulk">
          <label>按品質販售 <select class="inventory-sell-quality" aria-label="批次出售的裝備品質">
            <option value="common">普通</option><option value="fine">精良</option>
            <option value="rare">稀有</option><option value="epic">史詩</option>
          </select></label>
          <button type="button" class="inventory-bulk-sell"></button>
        </div>
        <p class="inventory-trade-hint">批次只賣所選品質；裝備中的物品不出售。</p>
        <p class="inventory-save-status" role="status" hidden></p>
        <div class="inventory-trade-status" role="status"></div>
        <dialog class="inventory-confirm-sale" aria-label="確認出售高品質裝備" aria-describedby="inventory-confirm-copy">
          <p class="inventory-confirm-copy" id="inventory-confirm-copy"></p>
          <button type="button" class="inventory-sale-cancel">取消</button>
          <button type="button" class="inventory-sale-confirm">確認出售</button>
        </dialog>
        <div class="inventory-gear"></div>
      </section>
      <details class="inventory-rates"><summary>查看魔物弱點與掉落率</summary><div class="inventory-rate-rows"></div>
        <small>首領專屬裝備依各關機率掉落，未掉落時沒有替代物品。藥水可在商店購買。</small>
      </details>`;
    this.feed = el('div', 'loot-ticker');
    this.feed.hidden = true;
    this.feed.setAttribute('role', 'status');
    this.feed.setAttribute('aria-live', 'polite');
    this.feed.setAttribute('aria-atomic', 'true');
    this.feed.append(el('span','loot-ticker-tag','掉落'), el('div','loot-ticker-window'));
    document.body.append(this.dialog, this.feed);
    this.slots = this.dialog.querySelector('.inventory-slots');
    this.autoEquip = this.dialog.querySelector('.inventory-auto-equip');
    this.autoEquipStatus = this.dialog.querySelector('.inventory-auto-equip-status');
    this.ratingTotal = this.dialog.querySelector('.inventory-rating-total');
    this.autoEquip.addEventListener('change', () => {
      const enabled=this.autoEquip.checked;
      this.loot.setAutoEquip(enabled);
      saveAutoEquipPref(enabled);
      const changes=this.applyAutoEquip();
      this.refresh();
      this.autoEquipStatus.textContent=!enabled ? '自動裝備已關閉。' : changes.length
        ? `已自動裝備 ${changes.length} 件：${changes.map(g=>g.name).join('、')}。`
        : this.loot.gear.length ? '目前已穿上各欄位最高評價的裝備。' : '已開啟，取得裝備後會自動比較。';
    });
    this.gearList = this.dialog.querySelector('.inventory-gear');
    this.use = this.dialog.querySelector('.inventory-use');
    this.buy = this.dialog.querySelector('.inventory-buy');
    this.wallet = this.dialog.querySelector('.inventory-wallet');
    this.crit = this.dialog.querySelector('.inventory-crit');
    this.bulkQuality = this.dialog.querySelector('.inventory-sell-quality');
    this.bulkSell = this.dialog.querySelector('.inventory-bulk-sell');
    this.tradeStatus = this.dialog.querySelector('.inventory-trade-status');
    this.saveStatus = this.dialog.querySelector('.inventory-save-status');
    this.confirmSale = this.dialog.querySelector('.inventory-confirm-sale');
    this.confirmCopy = this.dialog.querySelector('.inventory-confirm-copy');
    this.saleCancel = this.dialog.querySelector('.inventory-sale-cancel');
    this.saleConfirm = this.dialog.querySelector('.inventory-sale-confirm');
    this.pendingSale = null;
    this.buy.textContent = `購買 · ${HEAL_PRICE} 金幣`;
    this.buy.addEventListener('click', () => {
      if (!this.loot.buyPotion()) return;
      this.refresh();
      this.tradeStatus.textContent = `已購買回復藥水；剩餘 ${this.loot.gold} 金幣。`;
      if (this.buy.disabled) (this.use.disabled ? this.auto : this.use).focus();
    });
    this.bulkQuality.addEventListener('change', () => this.updateTrade());
    this.bulkSell.addEventListener('click', () => this.sellQuality());
    this.saleCancel.addEventListener('click', () => this.clearSale(true));
    this.saleConfirm.addEventListener('click', () => {
      const sale = this.pendingSale;
      if (!sale) return;
      this.clearSale();
      this.finishSale(sale.run());
    });
    this.confirmSale.addEventListener('cancel', (e) => {
      if (!this.pendingSale) return;
      e.preventDefault();
      this.clearSale(true);
    });
    this.dialog.querySelector('.inventory-potion-description').prepend(art('potion'));
    this.potions = this.dialog.querySelector('.inventory-potions');
    this.auto = this.dialog.querySelector('.inventory-auto');
    this.threshold = this.dialog.querySelector('.inventory-threshold');
    this.stream = this.feed.querySelector('.loot-ticker-window');
    this.tag = this.feed.querySelector('.loot-ticker-tag');
    this.button.setAttribute('aria-haspopup', 'dialog');
    this.button.setAttribute('aria-controls', this.dialog.id);
    this.badge = el('span','inventory-count');
    this.badge.setAttribute('aria-hidden','true');
    this.button.append(this.badge);
    this.button.addEventListener('click', () => this.open());
    this.dialog.querySelector('.inventory-close').addEventListener('click', () => this.close());
    this.dialog.addEventListener('close', () => {
      this.button.setAttribute('aria-expanded','false');
      this.setPaused(false);
      this.clearSale();
      this.hooks.onClose();
    });
    this.use.addEventListener('click', () => {
      this.hooks.heal();
      this.refresh();
      if (this.use.disabled) this.auto.focus();
    });
    const apply = () => {
      this.loot.setAutoHeal(this.auto.checked, Number(this.threshold.value));
      saveHealPrefs(this.auto.checked, Number(this.threshold.value));
      this.refreshSettings();
    };
    this.auto.addEventListener('change', apply);
    this.threshold.addEventListener('change', apply);
    this.fillRates();
    this.refresh();
  }

  get isOpen() { return this.dialog.open; }
  open() {
    if (this.dialog.open || !this.hooks.onOpen()) return;
    this.refresh();
    this.dialog.showModal();
    this.setPaused(true);
    this.button.setAttribute('aria-expanded','true');
    this.dialog.querySelector('.inventory-close').focus();
  }
  close() { if (this.dialog.open) { this.clearSale(); this.dialog.close(); } }

  fillRates() {
    const rows = this.dialog.querySelector('.inventory-rate-rows');
    rows.replaceChildren();
    for (const stage of LOOT_STAGES) {
      const group = el('div','inventory-rate-rows');
      const title = el('strong','inventory-gear-name',`第 ${stage.id} 關 · ${stage.name}（${STAGES[stage.id].family}）`);
      group.append(title);
      for (const type of stage.monsters) {
        const rate = DROP_RATES[type];
        if (!rate) continue;
        const row = el('div','inventory-rate-row');
        const name = el('span','',rate.name);
        const element = ELEMENTS[getEnemyElement(type)];
        const weakness = ELEMENTS[getEnemyWeakness(type)];
        if (element && weakness) name.append(el('small','inventory-matchup',`${element.name}系 · 弱點 ${weakness.name}系`));
        if (rate.boss) {
          row.append(name, el('span','',`${pct(rate.gear)} · ${BOSS_LOOT[stage.id]?.name ?? '首領專屬裝備'}`));
          group.append(row, el('small','inventory-bonus',`掉落後的品質：${BOSS_LOOT[stage.id]?.quality ?? '依該關設定'}`));
        } else {
          const odds=el('span','',`裝備 ${pct(rate.gear)}`);
          odds.append(el('small','inventory-fine-rate',`精良 ${pct(rate.gear*rate.rarity[1])}／每次擊破`));
          row.append(name, odds);
          group.append(row);
        }
      }
      rows.append(group);
    }
  }
  refreshBadge() {
    const n = this.loot.potions + this.loot.gear.length;
    this.badge.hidden = !n;
    this.badge.textContent = n > 99 ? '99+' : String(n);
    this.button.setAttribute('aria-label', n ? `物品，目前有 ${n} 件` : '物品');
    const failed = this.loot.storageError;
    this.saveStatus.hidden=!failed;
    const message = failed==='read' ? '無法讀取既有背包存檔。請勿清除瀏覽器資料。' :
      failed ? '此瀏覽器目前無法儲存背包，重新整理前請確認瀏覽器儲存功能可用。' : '';
    if(this.saveStatus.textContent!==message)this.saveStatus.textContent=message;
  }
  applyAutoEquip() {
    const changes=this.loot.equipBestGear();
    if(changes.length)this.hooks.equipChanged();
    return changes;
  }
  respectManualEquip() {
    if(!this.loot.autoEquip)return;
    this.loot.setAutoEquip(false);
    saveAutoEquipPref(false);
    this.autoEquipStatus.textContent='已手動換裝，自動裝備已關閉。';
  }
  refreshSettings() {
    this.autoEquip.checked = this.loot.autoEquip;
    this.auto.checked = this.loot.autoHeal;
    this.threshold.value = this.loot.threshold.toFixed(2);
    this.threshold.disabled = !this.loot.autoHeal;
  }
  refresh() {
    this.refreshBadge();
    this.refreshSettings();
    this.updateTrade();
    const { hp, maxHp } = this.hooks.health();
    this.potions.textContent = `持有 ${this.loot.potions} 瓶 · 每瓶回復 ${HEAL_AMOUNT} 點`;
    this.use.disabled = !this.loot.potions || hp <= 0 || hp >= maxHp;
    this.slots.replaceChildren();
    this.gearList.replaceChildren();
    const equipped = this.loot.equipped;
    const bag = this.loot.gear;
    const total=bag.filter(g=>equipped[g.slot]===g.id).reduce((n,g)=>n+gearRating(g),0);
    this.ratingTotal.textContent=`已裝備總評價：${RATING_TEXT.format(total)}`;
    for (const [slot,title] of Object.entries(GEAR_SLOTS)) {
      const slotNode = el('div','inventory-slot');
      slotNode.append(el('strong','inventory-slot-title',title));
      const gear = bag.find(x => x.id === equipped[slot]);
      if (!gear) {
        const empty = el('div','inventory-gear-info inventory-gear-empty');
        empty.append(art(SLOT_ART[slot], 'is-muted'), el('span','inventory-empty','尚未裝備'));
        slotNode.append(empty);
      }
      else {
        slotNode.setAttribute('data-rarity',gear.rarity);
        slotNode.append(this.describe(gear));
        const off = el('button','inventory-unequip','卸下');
        off.type = 'button';
        off.addEventListener('click', () => {
          if (this.loot.unequip(slot)) {this.respectManualEquip();this.hooks.equipChanged();}
          this.refresh();
          (this.slots.querySelector('button') ?? this.dialog.querySelector('.inventory-close')).focus();
        });
        slotNode.append(off);
      }
      this.slots.append(slotNode);
    }
    if (!bag.length) this.gearList.append(el('p','inventory-empty','尚未取得裝備。擊破魔物有機會掉落。'));
    else for (const gear of bag.slice().reverse()) {
      const item = el('div','inventory-gear-row');
      item.setAttribute('data-rarity', gear.rarity);
      const current=bag.find(x=>x.id===equipped[gear.slot]);
      item.append(this.describe(gear,current));
      const wearing = equipped[gear.slot] === gear.id;
      const wear = el('button','inventory-equip',wearing ? '裝備中' : '裝備');
      wear.type = 'button';
      wear.disabled = wearing;
      wear.addEventListener('click', () => {
        if (this.loot.equip(gear.id)) {this.respectManualEquip();this.hooks.equipChanged();}
        this.refresh();
        (this.slots.querySelector('button') ?? this.dialog.querySelector('.inventory-close')).focus();
      });
      const actions = el('div','inventory-gear-actions');
      actions.append(wear);
      if (this.loot.canSell(gear)) {
        const sell = el('button','inventory-sell',`出售 · ${this.loot.salePrice(gear)} 金`);
        sell.type = 'button';
        sell.setAttribute('aria-label', `出售${gear.name}，獲得 ${this.loot.salePrice(gear)} 金幣`);
        sell.addEventListener('click', () => this.requestSale(gear.rarity, `出售「${gear.name}」可得 ${this.loot.salePrice(gear)} 金幣。確定出售？`, () => this.loot.sellGear(gear.id), sell));
        actions.append(sell);
      } else if (wearing) actions.append(el('small','inventory-trade-hint','裝備中，不可出售'));
      item.append(actions);
      this.gearList.append(item);
    }
  }
  updateTrade() {
    this.wallet.textContent = `持有 ${this.loot.gold} 金幣`;
    this.buy.disabled = this.loot.gold < HEAL_PRICE;
    const chance = this.hooks.criticalRate?.();
    this.crit.textContent = Number.isFinite(chance) ? `目前實戰爆擊率：${pct(chance)}` : '';
    const quote = this.loot.quoteRarity(this.bulkQuality.value);
    this.bulkSell.disabled = !quote.count;
    this.bulkSell.textContent = quote.count ? `出售 ${quote.count} 件 · +${quote.gold} 金` : '沒有可出售裝備';
  }
  sellQuality() {
    const rarity = this.bulkQuality.value;
    const {count,gold} = this.loot.quoteRarity(rarity);
    if (!count || !RARITIES[rarity]) return;
    this.requestSale(rarity, `出售全部 ${count} 件未穿戴的${RARITIES[rarity].label}裝備，可得 ${gold} 金幣。確定出售？`, () => this.loot.sellRarity(rarity), this.bulkSell);
  }
  requestSale(rarity, message, run, trigger) {
    if (rarity !== 'rare' && rarity !== 'epic') { this.finishSale(run()); return; }
    this.pendingSale = {run, trigger};
    this.confirmCopy.textContent = message;
    if (!this.confirmSale.open) this.confirmSale.showModal();
    this.saleCancel.focus();
  }
  clearSale(restoreFocus = false) {
    const trigger = this.pendingSale?.trigger;
    this.pendingSale = null;
    if (this.confirmSale.open) this.confirmSale.close();
    if (restoreFocus) (trigger?.isConnected ? trigger : this.bulkQuality).focus();
  }
  finishSale(result) {
    this.refresh();
    this.tradeStatus.textContent = result?.count
      ? `已出售 ${result.count} 件裝備，獲得 ${result.gold} 金幣。`
      : '沒有可出售裝備。';
    this.bulkQuality.focus();
  }
  describe(gear,current=null) {
    const card = el('div','inventory-gear-info');
    const words = el('span','inventory-item-words');
    const name = el('strong','inventory-gear-name',gear.name);
    const rarity = el('span','inventory-rarity',gear.rarityLabel);
    rarity.style.color = gear.color || 'inherit';
    const quality = el('small','inventory-quality');
    quality.append(rarity, document.createTextNode(` · ${GEAR_SLOTS[gear.slot]}`));
    const detail = Object.entries(gear.bonuses).filter(([,n])=>n>0).map(([k,n]) => BONUS_TEXT[k]?.(n)).filter(Boolean);
    words.append(name, quality, el('small','inventory-rating',`總評價 ${RATING_TEXT.format(gearRating(gear))}`), el('small','inventory-bonus',detail.join('、')));
    const element = ELEMENTS[gear.affix?.element];
    if (element && Number.isFinite(gear.affix?.bonus)){
      const affix=el('small','inventory-element-affix',`${element.name}系傷害 +${pct(gear.affix.bonus)}`);
      affix.style.setProperty('--affix-tint',element.color);
      words.append(affix);
    }
    const changes=gearComparison(gear,current);
    if (current && current.id!==gear.id) {
      const compare=el('details','inventory-gear-compare');
      compare.append(el('summary','', '與目前裝備比較'),
        el('small','inventory-compare-deltas',changes.length?changes.join('、'):'數值相同'));
      words.append(compare);
    }
    const stage = LOOT_STAGES.find(x => x.id === gear.stage);
    if (stage) words.append(el('small','inventory-source',`${stage.name} · ${gear.boss ? '首領專屬' : gear.source}`));
    card.append(art(gear.art || SLOT_ART[gear.slot]), words);
    return card;
  }
  announce(text, color, tag = '掉落') {
    this.queue.push({ text, color, tag });
    if (this.queue.length > 12) this.queue.splice(0, this.queue.length - 12);
    if (!this.paused && !this.timer) this.next();
  }
  setPaused(value) {
    if (this.paused === value) return;
    this.paused = value;
    this.feed.classList.toggle('paused', value);
    if (value) {
      if (this.timer) {
        this.remaining = Math.max(0, this.deadline - performance.now());
        clearTimeout(this.timer);
        this.timer = 0;
      }
    } else if (!this.feed.hidden) this.schedule(this.remaining);
    else if (this.queue.length) this.next();
  }
  schedule(duration) {
    this.deadline = performance.now() + duration;
    this.timer = setTimeout(() => this.next(), duration);
  }
  next() {
    const data = this.queue.shift();
    if (!data) { this.timer = 0; this.feed.hidden = true; return; }
    this.tag.textContent = data.tag;
    const item = el('span','loot-ticker-text',data.text);
    if (data.color) item.style.color = data.color;
    const duration = 3650 + Math.min(data.text.length, 25) * 55;
    item.style.setProperty('--ticker-duration', `${duration}ms`);
    this.stream.replaceChildren(item);
    this.feed.hidden = false;
    this.schedule(duration + 150);
  }
  reset() {
    this.close();
    this.clearSale();
    this.tradeStatus.textContent = '';
    this.autoEquipStatus.textContent = '';
    this.queue = [];
    clearTimeout(this.timer);
    this.timer = 0;
    this.paused = false;
    this.feed.classList.remove('paused');
    this.stream.replaceChildren();
    this.feed.hidden = true;
    this.refresh();
  }
}
