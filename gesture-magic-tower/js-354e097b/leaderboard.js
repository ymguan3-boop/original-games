// 排行榜：遊戲結束時輸入名字送出成績、看排行（手勢／鍵盤觸控分開排，每個名字只算最好的一筆）
// 後端在 server/app.py，網址是遊戲所在路徑下的 api/（例如 https://osuan.dev/Magic/api/scores）
const API = new URL('api/scores', location.href).href;
const NAME_KEY = 'magic.rankName';
const BOARD_NAMES = { gesture: '手勢', other: '鍵盤／觸控' };
const MODE_ICON = { camera: '✋', keyboard: '⌨️', touch: '👆' };

export const boardOf = (mode) => (mode === 'camera' ? 'gesture' : 'other');

/** 一局一個 ID：網路不穩重送時，伺服器不會記成兩筆 */
export function newRunId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function call(url, opts = {}, ms = 6000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal, headers: { 'Content-Type': 'application/json' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : r.status === 404 ? '排行榜還沒開放' : `伺服器錯誤（${r.status}）`);
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('連線逾時，稍後再試');
    if (e instanceof TypeError) throw new Error('連不到排行榜伺服器');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export class Leaderboard {
  constructor() {
    const $ = (s) => document.querySelector(s);
    this.el = {
      board: $('#board'), list: $('#rank-list'), empty: $('#rank-empty'),
      form: $('#rank-form'), name: $('#rank-name'), submit: $('#btn-submit'), msg: $('#rank-msg'),
      overSlot: $('#over-board'), panel: $('#rank-panel'), panelSlot: $('#rank-panel .card h2'),
    };
    this.available = document.body.dataset.ranking !== 'unavailable';
    this.board = 'gesture';
    this.range = 'all';
    this.me = '';
    this.loadSeq = 0;
    this.entry = null; // 這一局要送出的成績
    try { this.el.name.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }

    this.el.board.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.board) this.board = b.dataset.board;
      if (b.dataset.range) this.range = b.dataset.range;
      this.load();
    });
    this.el.form.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
    $('#btn-rank-close').addEventListener('click', () => this.el.panel.classList.add('hidden'));
  }

  /** 從開始畫面打開排行榜 */
  openPanel() {
    this.el.panelSlot.after(this.el.board);
    this.el.panel.classList.remove('hidden');
    this.load();
  }

  /** 遊戲結束：準備送出表單、顯示該模式的排行 */
  onGameOver(entry) {
    this.entry = entry;
    this.el.overSlot.append(this.el.board);
    this.board = boardOf(entry.mode);
    this.range = 'all';
    const canSubmit = this.available && entry.score > 0;
    this.el.form.classList.toggle('done', !canSubmit);
    this.el.submit.disabled = false;
    this.setMsg(this.available && !canSubmit ? '擊破魔偶拿到分數，就能登上排行榜' : '');
    this.load();
  }

  setMsg(text, cls = '') {
    this.el.msg.textContent = text;
    this.el.msg.className = cls;
  }

  async send() {
    if (!this.available) return;
    const name = this.el.name.value.trim();
    if (!name) { this.setMsg('先輸入名字', 'err'); this.el.name.focus(); return; }
    if (!this.entry) return;
    this.el.submit.disabled = true;
    this.setMsg('送出中…');
    try {
      const r = await call(API, { method: 'POST', body: JSON.stringify({ ...this.entry, name }) });
      try { localStorage.setItem(NAME_KEY, r.name); } catch { /* ignore */ }
      this.me = r.name;
      this.el.form.classList.add('done');
      const a = r.all, t = r.today;
      this.setMsg(`🎉 ${r.name} 的最佳成績 ${a.best} 分：${BOARD_NAMES[r.board]}總排行第 ${a.rank} 名（共 ${a.players} 人）、今日第 ${t.rank} 名`, 'ok');
      this.board = r.board;
      this.load();
    } catch (e) {
      this.el.submit.disabled = false;
      this.setMsg(`沒送出去：${e.message}`, 'err');
    }
  }

  async load() {
    const seq = ++this.loadSeq;
    for (const b of this.el.board.querySelectorAll('button')) {
      b.classList.toggle('on', b.dataset.board === this.board || b.dataset.range === this.range);
    }
    this.el.empty.textContent = '載入中…';
    this.el.list.replaceChildren();
    if (!this.available) {
      this.el.empty.textContent = '此版本未啟用線上排行榜。';
      return;
    }
    try {
      const r = await call(`${API}?board=${this.board}&range=${this.range}&limit=20`);
      if (seq !== this.loadSeq) return; // 已經切到別的分頁
      this.render(r.rows);
    } catch (e) {
      if (seq !== this.loadSeq) return;
      this.el.empty.textContent = `排行榜載入失敗：${e.message}`;
    }
  }

  render(rows) {
    const me = (this.me || this.el.name.value.trim()).toLowerCase();
    this.el.empty.textContent = rows.length ? '' : this.range === 'today' ? '今天還沒有人上榜，搶第一！' : '還沒有人上榜，搶第一！';
    // 名字是別人輸入的：一律用 textContent，不用 innerHTML
    const items = rows.map((row, i) => {
      const li = document.createElement('li');
      if (me && row.name.toLowerCase() === me) li.className = 'me';
      const cell = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
      li.append(
        cell('no', i + 1),
        cell('nm', `${MODE_ICON[row.mode] ?? ''} ${row.name}`),
        cell('sc', row.score.toLocaleString()),
        cell('sub', `擊破 ${row.kills}・存活 ${fmtTime(row.seconds)}・${new Date(row.created_at).toLocaleDateString()}`),
      );
      return li;
    });
    this.el.list.replaceChildren(...items);
  }
}
