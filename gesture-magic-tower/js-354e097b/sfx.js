// 用 WebAudio 即時合成音效（不需要音檔）
let ctx = null, master = null, noiseBuf = null;
let resumeAttempt = null, resumeAt = -Infinity;

// Retry on fresh input even if a blocked resume promise never settled.
function resumeContext(current) {
  if (!current) return Promise.resolve(null);
  if (current.state === 'running') return Promise.resolve(current);
  const now = Date.now();
  if (resumeAttempt && now-resumeAt<32) return resumeAttempt;
  resumeAt=now;
  try {
    resumeAttempt=Promise.resolve(current.resume()).then(() => current.state==='running' ? current : null, () => null);
  } catch { resumeAttempt=Promise.resolve(null); }
  return resumeAttempt;
}

export function initAudio() {
  if (!ctx || ctx.state === 'closed') {
    const BrowserAudio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!BrowserAudio) return null;
    try {
      const current = new BrowserAudio();
      const gain = current.createGain();
      gain.gain.value = .5;
      gain.connect(current.destination);
      const buffer = current.createBuffer(1,current.sampleRate*2,current.sampleRate);
      const data=buffer.getChannelData(0);
      for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      ctx=current;master=gain;noiseBuf=buffer;
      resumeAttempt=null;resumeAt=-Infinity;
    } catch { return null; }
  }
  void resumeContext(ctx);
  return ctx;
}

export function unlockAudio() {
  const current=initAudio();
  if (!current || current.state==='running') return Promise.resolve(current);
  const attempt=resumeAttempt;
  if (!attempt) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timeout=setTimeout(() => resolve(current.state==='running' ? current : null), 700);
    attempt.then((ready) => {clearTimeout(timeout);resolve(ready);});
  });
}

function env(node, t, a, peak, dur) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + a);
  node.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function noise({ dur = 0.5, peak = 0.6, attack = 0.005, type = 'lowpass', f0 = 2000, f1 = 200, q = 1, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

function tone({ dur = 0.4, peak = 0.3, attack = 0.01, wave = 'sine', f0 = 440, f1 = 440, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = wave;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

const SOUNDS = {
  cast: () => { tone({ f0: 600, f1: 1400, dur: 0.25, peak: 0.12, wave: 'triangle' }); tone({ f0: 900, f1: 2000, dur: 0.3, peak: 0.08, delay: 0.04 }); },
  combo: () => {
    [392, 523, 659, 784].forEach((f, i) => tone({ f0: f, f1: f * 2, dur: 0.35, peak: 0.1, wave: 'triangle', delay: i * 0.05 }));
    noise({ type: 'bandpass', f0: 300, f1: 3000, q: 1.5, dur: 0.7, peak: 0.35, attack: 0.2 });
  },
  whoosh: () => noise({ type: 'bandpass', f0: 400, f1: 2400, q: 2, dur: 0.6, peak: 0.4, attack: 0.15 }),
  boom: () => { noise({ f0: 1800, f1: 60, dur: 1.1, peak: 0.9 }); tone({ f0: 120, f1: 35, dur: 0.8, peak: 0.6 }); },
  zap: () => {
    for (let i = 0; i < 6; i++) noise({ type: 'highpass', f0: 3000, f1: 1500, dur: 0.08, peak: 0.45, delay: i * 0.07 });
    tone({ wave: 'sawtooth', f0: 1800, f1: 80, dur: 0.5, peak: 0.15 });
    noise({ f0: 1200, f1: 60, dur: 1.0, peak: 0.6, delay: 0.05 });
  },
  ice: () => { for (let i = 0; i < 7; i++) tone({ f0: 2200 + Math.random() * 1500, f1: 1800, dur: 0.18, peak: 0.08, delay: i * 0.06 }); noise({ type: 'highpass', f0: 5000, f1: 3000, dur: 0.6, peak: 0.15 }); },
  shatter: () => { noise({ type: 'highpass', f0: 6000, f1: 2500, dur: 0.4, peak: 0.3 }); for (let i = 0; i < 5; i++) tone({ f0: 3000 + Math.random() * 2000, f1: 2000, dur: 0.12, peak: 0.06, delay: Math.random() * 0.15 }); },
  void: () => { tone({ wave: 'sawtooth', f0: 60, f1: 30, dur: 1.8, peak: 0.25, attack: 0.3 }); tone({ wave: 'sine', f0: 200, f1: 800, dur: 1.7, peak: 0.1, attack: 0.5 }); noise({ type: 'bandpass', f0: 200, f1: 1200, q: 4, dur: 1.7, peak: 0.3, attack: 0.6 }); },
  holy: () => { [523, 659, 784, 1046].forEach((f, i) => tone({ f0: f, f1: f, dur: 1.4, peak: 0.08, attack: 0.2, delay: i * 0.05 })); },
  rumble: () => { noise({ f0: 300, f1: 60, dur: 1.2, peak: 0.7, attack: 0.05 }); tone({ f0: 70, f1: 40, dur: 1.0, peak: 0.4 }); },
};

export function play(name) {
  if (!ctx || ctx.state !== 'running') return;
  SOUNDS[name]?.();
}

// Original announcement cues; used only on actual boss summons, not looped.
const BOSS_ENTRANCES = {
  1: () => {
    [83,104,156].forEach((f,i)=>tone({f0:f,f1:f*.72,dur:.39,peak:.23,wave:'triangle',delay:i*.17}));
    noise({f0:680,f1:95,dur:.69,attack:.04,peak:.25,delay:.1});
  },
  2: () => {
    tone({f0:165,f1:570,dur:.58,peak:.16,wave:'triangle',attack:.10});
    tone({f0:496,f1:122,dur:.56,peak:.14,wave:'sine',delay:.28,attack:.06});
    noise({type:'bandpass',f0:580,f1:180,dur:.68,attack:.18,q:2,peak:.19});
  },
  3: () => {
    tone({f0:93,f1:31,dur:.76,peak:.34,wave:'sawtooth',attack:.05});
    noise({f0:2000,f1:105,dur:.87,attack:.02,peak:.37});
    [141,120,86].forEach((f,i)=>tone({f0:f,f1:31,dur:.24,peak:.17,delay:.21+i*.13}));
  },
  4: () => {
    [1865,1397,1175,784].forEach((f,i)=>tone({f0:f,f1:f*.995,dur:.69,peak:.12,wave:'sine',delay:i*.10,attack:.016}));
    noise({type:'highpass',f0:5600,f1:4100,dur:.49,attack:.04,peak:.18});
  },
  5: () => {
    [0,.095,.227].forEach((delay,i)=>noise({type:'bandpass',f0:2510+i*540,f1:490,dur:.16,attack:.011,q:1.3,peak:.25,delay}));
    tone({f0:890,f1:72,dur:.53,peak:.23,wave:'square',delay:.10});
    noise({f0:940,f1:68,dur:.72,attack:.035,peak:.26,delay:.25});
  },
  6: () => {
    [98,146.8,155.6].forEach((f,i)=>tone({f0:f,f1:f,dur:1.16,peak:.14,wave:'triangle',attack:.33,delay:i*.021}));
    tone({f0:329.6,f1:185,dur:.76,peak:.20,wave:'sine',attack:.015,delay:.43});
    noise({f0:440,f1:72,dur:1.0,attack:.40,peak:.18});
  },
};
export function playBossEntrance(stage) {
  if (!ctx || ctx.state !== 'running') return;
  if (Object.hasOwn(BOSS_ENTRANCES,Number(stage))) BOSS_ENTRANCES[Number(stage)]();
}
