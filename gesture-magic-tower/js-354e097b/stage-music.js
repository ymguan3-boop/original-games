import { initAudio, unlockAudio } from './sfx.js';

// Six original, deterministic 4-bar themes. MIDI notes use equal temperament;
// the independent compressed music bus leaves headroom for combat cues.
const THEMES = Object.freeze({
  // 哥布林部落：木鼓、短笛與樹枝撥奏。
  1:{bpm:90,chords:[[48,55,63],[46,53,62],[43,50,58],[48,55,63]],
     lines:[[72,0,75,77,0,75,0,70],[70,72,0,74,0,77,74,0],[67,0,70,72,0,70,0,65],[67,70,72,0,75,0,70,0]],
     feel:'tribal',pulses:[0,3,6]},
  // 月棘狼族：簧色迴聲與狩獵步伐。
  2:{bpm:76,chords:[[45,52,60],[43,50,58],[41,48,57],[40,47,56]],
     lines:[[0,69,0,0,76,0,74,0],[0,67,0,0,74,0,70,0],[65,0,69,0,0,72,0,0],[68,0,71,0,76,0,0,69]],
     feel:'hunt',pulses:[0,4,7]},
  // 熔岩魔像族：岩漿脈動與鐵砧音色。
  3:{bpm:103,chords:[[40,47,55],[41,48,57],[38,45,53],[40,46,55]],
     lines:[[64,0,65,64,0,67,65,0],[65,0,68,65,0,69,0,68],[62,0,65,63,0,67,0,65],[64,0,70,67,0,65,64,0]],
     feel:'anvil',pulses:[0,2,3,6]},
  // 霜雪部族：民歌旋律、綿長持續音與冰鐘。
  4:{bpm:71,chords:[[47,54,62],[43,50,59],[45,52,61],[47,54,62]],
     lines:[[71,0,74,76,0,74,0,71],[70,0,67,0,74,71,0,67],[69,0,73,74,0,76,0,73],[74,0,71,69,0,71,0,0]],
     feel:'folk-ice',pulses:[1,5]},
  // 機械軍團：時鐘分解和弦和機電脈衝。
  5:{bpm:111,chords:[[42,49,57],[45,52,60],[47,54,62],[41,48,56]],
     lines:[[66,69,73,78,73,69,73,81],[69,72,76,81,76,72,76,84],[71,74,78,83,78,74,78,86],[65,68,72,77,72,68,72,80]],
     feel:'clockwork',pulses:[0,2,4,6]},
  // 星蝕魔偶劇團：真正 3/4 拍的發條八音盒。
  6:{bpm:101,meter:6,chords:[[48,55,63],[49,56,64],[44,51,60],[43,50,59]],
     lines:[[84,0,87,91,0,87],[85,0,88,92,0,88],[84,80,87,0,84,0],[83,0,86,79,0,84]],
     feel:'puppet-waltz',pulses:[2,4]},
});
// Original four-bar boss themes. Faster rhythms, new harmony and melodies.
const BOSS_THEMES = Object.freeze({
  1:{bpm:121,chords:[[36,43,51],[34,41,50],[43,50,58],[36,43,51]],lines:[[72,0,75,72,0,79,77,75],[70,74,0,77,74,0,72,70],[67,70,72,0,75,77,0,79],[75,72,70,0,67,70,72,0]],wave:'triangle',color:'sine',pad:'triangle',bass:[0,3,5],drums:[0,2,3,6,7],feel:'boss-tribal',hit:43},
  2:{bpm:132,chords:[[45,52,60],[41,48,57],[43,50,59],[40,47,56]],lines:[[76,72,0,69,0,72,76,79],[77,72,0,69,0,72,77,81],[79,74,0,71,0,74,79,83],[80,76,74,71,0,68,71,0]],wave:'square',color:'triangle',pad:'sine',bass:[0,2,5,7],drums:[0,3,5],feel:'boss-hunt',hit:43},
  3:{bpm:145,chords:[[40,47,55],[41,48,56],[38,45,53],[40,46,54]],lines:[[64,65,64,67,0,68,67,65],[65,68,69,68,0,65,64,0],[62,65,69,0,70,69,65,0],[64,67,70,67,64,0,71,0]],wave:'sawtooth',color:'square',pad:'triangle',bass:[0,2,4,6],drums:[0,2,4,7],feel:'boss-forge',hit:32},
  4:{bpm:110,chords:[[47,54,62],[50,57,66],[43,50,59],[46,53,61]],lines:[[83,90,86,0,95,90,86,0],[86,93,90,0,98,93,90,0],[79,86,83,0,91,86,83,0],[85,92,89,0,97,92,89,83]],wave:'sine',color:'triangle',pad:'sine',bass:[0,5],drums:[0,3,7],feel:'boss-bell',hit:46},
  5:{bpm:155,chords:[[42,49,57],[45,52,60],[44,51,59],[41,48,56]],lines:[[78,0,81,85,0,90,85,0],[81,0,84,88,0,93,88,84],[80,0,83,87,0,92,87,0],[77,80,84,0,89,0,84,78]],wave:'square',color:'sawtooth',pad:'triangle',bass:[0,3,6,7],drums:[0,2,3,6],feel:'boss-surge',hit:47},
  6:{bpm:123,chords:[[36,43,51],[37,44,52],[32,44,51],[31,43,50]],lines:[[72,0,73,75,0,72,79,0],[73,0,76,80,0,77,85,0],[80,77,75,0,72,0,68,0],[71,74,77,0,83,79,77,72]],wave:'triangle',color:'sawtooth',pad:'triangle',bass:[0,1,5],drums:[0,1,4,5,7],feel:'boss-royal',hit:36},
});
const hz = (note) => 440 * Math.pow(2,(note-69)/12);
const LOOK = .19;
const INTERVAL = 72;
export const DEFAULT_BGM_VOLUME = .80;
export const BGM_TOP_GAIN = 1.42;

export class StageMusic {
  constructor() {
    this.stage = 1;
    this.enabled = true;
    this.volume = DEFAULT_BGM_VOLUME;
    this.playing = false;
    this.boss = false;
    this.step = 0;
    this.next = 0;
    this.timer = null;
    this.ctx = null;
    this.master = null;
    this.presence = null;
    this.compressor = null;
    this.voices = new Set();
    this.onStatusChange = null;
    this.lastStatus = 'idle';
    this.audioStateChanged = () => this.sync();
  }

  get audible() {
    return this.enabled && this.volume > 0 && this.playing && this.ctx?.state === 'running' && this.timer !== null;
  }

  get status() {
    if (!this.enabled || this.volume === 0) return 'muted';
    if (!this.playing) return 'idle';
    if (this.audible) return 'playing';
    if (!this.ctx || this.ctx.state === 'closed') return 'locked';
    return 'suspended';
  }

  publishStatus() {
    const status = this.status;
    if (this.lastStatus === status) return;
    this.lastStatus = status;
    this.onStatusChange?.(status);
  }

  unlock() {
    // Bind SFX and BGM to the same AudioContext inside the actual input handler.
    try {
      const ctx=initAudio();
      if (ctx && ctx!==this.ctx) {
        this.ctx?.removeEventListener?.('statechange',this.audioStateChanged);
        if (this.timer!==null) clearInterval(this.timer);
        this.timer=null;
        this.voices.clear();
        this.master?.disconnect();
        this.presence?.disconnect();
        this.compressor?.disconnect();
        this.ctx=ctx;
        this.master=ctx.createGain();
        this.master.gain.value=0;
        // Add presence where phone speakers can reproduce it, then tame musical
        // peaks without changing combat or warning SFX volume.
        this.presence = ctx.createBiquadFilter?.() ?? null;
        this.compressor = ctx.createDynamicsCompressor?.() ?? null;
        let mix = this.master;
        if (this.presence) {
          this.presence.type = 'peaking';
          this.presence.frequency.value = 950;
          this.presence.Q.value = .72;
          this.presence.gain.value = 2.2;
          mix.connect(this.presence);
          mix = this.presence;
        }
        if (this.compressor) {
          this.compressor.threshold.value = -12;
          this.compressor.knee.value = 10;
          this.compressor.ratio.value = 4;
          this.compressor.attack.value = .005;
          this.compressor.release.value = .22;
          mix.connect(this.compressor);
          mix = this.compressor;
        }
        mix.connect(ctx.destination);
        ctx.addEventListener?.('statechange',this.audioStateChanged);
      }
      this.sync();
      if (ctx?.state==='running') return Promise.resolve(true);
      if (!ctx) return Promise.resolve(false);
      return unlockAudio().then(() => {this.sync();return this.ctx?.state==='running';});
    } catch { this.publishStatus(); return Promise.resolve(false); }
  }

  setStage(stage) {
    const n = Number(stage);
    if (!Object.hasOwn(THEMES,n) || n === this.stage) return;
    this.stage = n;
    this.step = 0;
    if (this.ctx) {
      this.silenceVoices(.14);
      this.next = this.ctx.currentTime + .14;
    }
  }
  setEnabled(value) { value = !!value; if (this.enabled === value) return; this.enabled = value; this.sync(); }
  setVolume(value) {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    const clamped = Math.max(0, Math.min(1, next));
    if (clamped === this.volume) return;
    this.volume = clamped;
    this.sync();
  }
  setPlaying(value) { value = !!value; if (this.playing === value) return; this.playing = value; this.sync(); }
  setBoss(value) {
    value=!!value;
    if (this.boss===value) return;
    this.boss=value;
    this.step=0;
    if (!this.ctx) return;
    this.silenceVoices(.10);
    this.next=this.ctx.currentTime+.035;
    // Same scheduler; queue the downbeat immediately without waiting a tick.
    if (this.audible) this.tick();
  }

  sync() {
    if (!this.ctx || !this.master) { this.publishStatus(); return; }
    const want = this.enabled && this.volume > 0 && this.playing && this.ctx.state === 'running';
    const time = this.ctx.currentTime, gain = this.master.gain;
    gain.cancelScheduledValues(time);
    gain.setTargetAtTime(want ? this.volume * BGM_TOP_GAIN : 0, time, want ? .22 : .045);
    if (want && this.timer === null) {
      this.next = time + .07;
      this.timer = setInterval(() => this.tick(), INTERVAL);
      this.tick();
    } else if (!want && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      this.silenceVoices(.14);
    }
    this.publishStatus();
  }

  silenceVoices(fade) {
    if (!this.ctx) return;
    const time = this.ctx.currentTime;
    for (const v of this.voices) {
      try {
        v.g.gain.cancelScheduledValues(time);
        v.g.gain.setTargetAtTime(.0001,time,.025);
        v.o.stop(time + fade);
      } catch { /* an already-ended oscillator is harmless */ }
    }
  }

  // Fixed lookahead and late-frame skip prevent note floods after a hidden tab resumes.
  tick() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.enabled || !this.playing || this.volume === 0) return;
    const now = this.ctx.currentTime;
    const theme = (this.boss ? BOSS_THEMES : THEMES)[this.stage];
    if (this.next < now - LOOK) this.next = now + .035;
    for (let n=0; n<8 && this.next<now+LOOK; n++) {
      this.beat(theme,this.step,this.next);
      this.step=(this.step+1)%((theme.meter ?? 8)*theme.lines.length);
      this.next += 30/theme.bpm;
    }
  }

  tone(note,t,length,peak,wave='sine',attack=.012,end=note) {
    if (this.voices.size>=30 || !this.ctx || !this.master) return;
    const node=this.ctx.createOscillator(), g=this.ctx.createGain();
    node.type=wave;
    node.frequency.setValueAtTime(hz(note),t);
    if (end!==note) node.frequency.exponentialRampToValueAtTime(hz(end),t+length*.65);
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(peak,t+Math.min(attack,length*.65));
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    node.connect(g).connect(this.master);
    const voice={o:node,g};
    this.voices.add(voice);
    node.onended=()=>{this.voices.delete(voice);node.disconnect();g.disconnect();};
    node.start(t);
    node.stop(t+length+.018);
  }

  beat(theme,index,t) {
    const meter=theme.meter ?? 8;
    const pos=index%meter, bar=Math.floor(index/meter), d=30/theme.bpm;
    const [root,fifth,third]=theme.chords[bar];
    const note=theme.lines[bar][pos];
    const {feel}=theme;
    if (this.boss) {
      if (pos===0) {
        this.tone(root,t,d*6.2,.12,theme.pad,.09);
        this.tone(third,t+.019,d*5.8,.063,theme.pad,.14);
      }
      if (theme.bass.includes(pos)) this.tone(pos%3===0?root-12:fifth-12,t,d*.76,.13,'triangle',.014);
      if (theme.drums.includes(pos)) {
        if (feel==='boss-tribal') this.wood(t,pos===0?.19:.11,pos);
        else this.tone(theme.hit,t,.19,.18,'sine',.006,theme.hit-15);
      }
      if (note) {
        const length=d*(feel==='boss-bell'?1.38:feel==='boss-royal'?1.08:.67);
        this.tone(note,t,length,feel==='boss-surge'?.072:.13,theme.wave,.012);
        if (pos%3===0||feel==='boss-bell') this.tone(note+(feel==='boss-bell'?12:-12),t+.016,length*.68,.037,theme.color,.011);
      }
      return;
    }
    const strike=theme.pulses.includes(pos);
    if (feel==='tribal') {
      if (pos===0||pos===4) this.tone(root+(pos===4?7:0),t,d*.76,.109,'triangle');
      if (strike) this.wood(t,pos===0?.14:.077,pos);
      if (note) {this.tone(note,t,d*.88,.124,'sine',.025);this.tone(note+12,t+.018,d*.43,.02,'triangle');}
    } else if (feel==='hunt') {
      if (pos===0) {this.tone(root,t,d*6.8,.105,'sine',.17);this.tone(fifth,t+.05,d*5.4,.059,'triangle',.22);}
      if (strike) this.tone(pos===4?45:40,t,.22,.075,'sine',.009,30);
      if (note) {this.tone(note,t,d*1.48,.098,'triangle',.072);this.tone(note,t+d*1.26,d*1.45,.032,'sine',.10);}
    } else if (feel==='anvil') {
      if (pos===0||pos===4) this.tone(root,t,d*2,.12,'triangle',.026,root-2);
      if (strike) {this.tone(pos===0?70:77,t,.23,.095,'triangle',.004,68);this.tone(pos===0?91:94,t+.009,.12,.047,'sine',.004);}
      if (note) this.tone(note,t,d*.73,.117,'triangle',.012);
    } else if (feel==='folk-ice') {
      if (pos===0) {this.tone(root,t,d*7.5,.10,'triangle',.17);this.tone(fifth,t+.055,d*7.1,.052,'sine',.22);}
      if (strike) this.tone(third+24,t,d*1.6,.052,'sine',.018);
      if (note) {this.tone(note,t,d*1.32,.103,'sine',.04);this.tone(note+19,t+.012,d*.72,.029,'sine',.008);}
    } else if (feel==='clockwork') {
      if (pos===0||pos===4) this.tone(root,t,d*1.42,.107,'triangle',.010);
      if (strike) this.tone(80,t,.064,.039,'square',.004,68);
      if (note) {this.tone(note,t,d*.55,.066,'square',.008);this.tone(note-12,t+.014,d*.44,.046,'triangle',.009);}
    } else if (feel==='puppet-waltz') {
      if (pos===0) this.tone(root-12,t,d*1.45,.114,'triangle',.024);
      if (strike) {this.tone(fifth,t,d*.62,.062,'triangle',.013);this.tone(third,t+.01,d*.75,.046,'sine',.014);}
      if (note) {this.tone(note,t,d*1.22,.108,'sine',.005);this.tone(note+12,t+.014,d*.67,.029,'triangle',.006);}
      if (pos===5) this.tone(root+12,t,.068,.026,'triangle',.005,root+10);
    }
  }

  // Hand-struck drum body plus a short wood-rim click.
  wood(t,peak,accent) {
    this.tone(accent===0?47:55,t,.16,peak,'sine',.005,accent===0?31:43);
    this.tone(accent%2?77:83,t+.008,.054,peak*.24,'triangle',.004,67);
  }
}
