// 環境音景（Tone.js 即時合成，不需音檔）與語音教學（Web Speech API，無中文語音時改為字幕）

export function loadScript(src) {
  return (loadScript[src] ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    Object.assign(s, { src, crossOrigin: 'anonymous', onload: ok, onerror: () => { delete loadScript[src]; no(new Error(src)); } });
    document.head.append(s);
  }));
}

// 各音景：底噪、濾波頻率、起伏、點綴音
const SCAPES = {
  island: { noise: 'pink', f: [260, 900], rate: 0.09, gain: 0.3, call: 'gull' },
  ocean: { noise: 'pink', f: [260, 1100], rate: 0.11, gain: 0.36, call: 'gull' },
  alpine: { noise: 'pink', f: [320, 760], rate: 0.06, gain: 0.24, call: 'bird' },
  canyon: { noise: 'white', f: [700, 1300], rate: 0.2, gain: 0.13, call: 'bird' },
  volcanic: { noise: 'brown', f: [180, 520], rate: 0.17, gain: 0.5, call: 'steam' },
  wetland: { noise: 'pink', f: [240, 620], rate: 0.07, gain: 0.18, call: 'frog' },
  cultural: { noise: 'pink', f: [260, 700], rate: 0.08, gain: 0.18, call: 'pluck' }
};

export class SoundscapeEngine {
  constructor() {
    this.enabled = true;
    this.started = false;
    this.preset = 'island';
    this.nodes = [];
    this.level = 1;
  }
  preload() {
    return loadScript('https://unpkg.com/tone@14.7.77/build/Tone.js').catch(() => {});
  }
  async ensureStarted() {
    const Tone = window.Tone;
    if (this.started || !Tone || !this.enabled) return this.started;
    this.started = true;
    try {
      await Tone.start();
      this.master = new Tone.Gain(0).toDestination();
      this.amb = new Tone.Gain(1).connect(this.master);
      this.analyser = new Tone.Analyser('fft', 128);
      this.master.connect(this.analyser);
      this.ui = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.005, decay: 0.16, sustain: 0, release: 0.3 } }).connect(this.master);
      this.ui.volume.value = -14;
      this._apply();
      this.setSoundscape(this.preset);
    } catch (e) {
      this.started = false;
      console.info('音景等待使用者互動後啟動', e?.message || e);
    }
    return this.started;
  }
  _apply() {
    this.master?.gain.rampTo(this.enabled ? 0.8 * this.level : 0, 0.35);
  }
  toggle() {
    this.enabled = !this.enabled;
    this._apply();
    if (this.enabled) this.ensureStarted();
    return this.enabled;
  }
  /** 旁白說話時把環境音壓低 */
  duck(on) {
    this.amb?.gain.rampTo(on ? 0.28 : 1, on ? 0.4 : 1.2);
  }
  setSoundscape(name) {
    this.preset = SCAPES[name] ? name : 'alpine';
    if (!this.started || !this.master) return;
    const Tone = window.Tone, p = SCAPES[this.preset];
    clearTimeout(this.timer);
    const old = this.nodes;
    this.nodes = [];
    old[0]?.gain?.rampTo(0, 0.8);
    setTimeout(() => old.forEach((n) => { try { n.stop?.(); n.dispose(); } catch { /* 已釋放 */ } }), 1100);
    const out = new Tone.Gain(0).connect(this.amb), noise = new Tone.Noise(p.noise), fl = new Tone.Filter({ type: 'lowpass', frequency: p.f[0], Q: 0.6 }), sw = new Tone.Gain(0.7);
    noise.chain(fl, sw, out);
    const l1 = new Tone.LFO(p.rate, p.f[0], p.f[1]).connect(fl.frequency), l2 = new Tone.LFO(p.rate * 0.73, 0.4, 1).connect(sw.gain);
    noise.start();
    l1.start();
    l2.start();
    out.gain.rampTo(p.gain, 1.5);
    const pan = new Tone.Panner(0).connect(this.amb);
    const syn = new Tone.Synth({ oscillator: { type: p.call === 'pluck' ? 'triangle' : p.call === 'frog' ? 'square' : 'sine' }, envelope: { attack: 0.02, decay: 0.12, sustain: 0.25, release: 0.12 } }).connect(pan);
    syn.volume.value = p.call === 'frog' ? -34 : -25;
    this.nodes = [out, noise, fl, sw, l1, l2, pan, syn];
    const note = (f0, f1, at, d) => { syn.triggerAttack(f0, at); syn.frequency.exponentialRampToValueAtTime(f1, at + d); syn.triggerRelease(at + d); };
    const CALL = {
      bird: (n) => { const f = 2200 + Math.random() * 1600; for (let i = 0; i < 3; i++) note(f * (1 + i * 0.06), f * 1.35, n + i * 0.17, 0.09); },
      gull: (n) => { for (let i = 0; i < 2; i++) note(1250, 820, n + i * 0.42, 0.3); },
      frog: (n) => { for (let i = 0; i < 5; i++) note(170, 210, n + i * 0.12, 0.06); },
      pluck: (n) => { const s = [392, 440, 523, 587, 659]; for (let i = 0; i < 3; i++) { const f = s[Math.floor(Math.random() * 5)]; note(f, f, n + i * 0.4, 0.08); } },
      steam: () => {}
    };
    const loop = () => {
      this.timer = setTimeout(() => {
        if (this.enabled && !document.hidden) try { pan.pan.value = Math.random() * 1.4 - 0.7; CALL[p.call](Tone.now() + 0.05); } catch { /* 切換音景時略過 */ }
        loop();
      }, 4000 + Math.random() * 6000);
    };
    loop();
  }
  _ui(...seq) {
    if (!this.enabled || !this.master) return;
    try { const n = window.Tone.now(); seq.forEach(([k, d, at = 0]) => this.ui.triggerAttackRelease(k, d, n + at)); } catch { /* 略 */ }
  }
  playClick() { this._ui(['A5', 0.04]); }
  playChime() { this._ui(['C5', 0.12], ['E5', 0.12, 0.09], ['G5', 0.25, 0.18]); }
  playDrop() { this._ui(['A5', 0.08], ['D5', 0.16, 0.1]); }
  /** 24 段正規化頻譜；尚未啟動時回傳 null */
  spectrum() {
    if (!this.analyser || !this.enabled) return null;
    const raw = this.analyser.getValue();
    return Array.from({ length: 24 }, (_, i) => {
      const k = Math.min(raw.length - 1, Math.floor(1 + Math.pow(i / 23, 1.9) * 90));
      return Math.min(1, Math.max(0, (raw[k] + 105) / 70));
    });
  }
}

/** 依標點切句，過長的句子再於逗號處分段，避免瀏覽器長句中斷 */
export function splitSpeech(text) {
  const out = [];
  for (const s of text.split(/(?<=[。！？；])/)) {
    let buf = '';
    for (const part of s.split(/(?<=[，、：])/)) {
      if (buf && (buf + part).length > 46) { out.push(buf); buf = ''; }
      buf += part;
    }
    if (buf.trim()) out.push(buf);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

export class VoiceTourEngine {
  constructor() {
    this.synth = window.speechSynthesis || null;
    this.voices = [];
    this.voice = null;
    this.voiceEnabled = true;
    this.rate = 1;
    this.speaking = this.paused = false;
    this._id = 0;
    this._q = [];
    this._i = 0;
    this.onSubtitle = this.onState = this.onNotice = this.onVoices = null;
    try { this.prefer = localStorage.getItem('np3d-voice') || ''; } catch { this.prefer = ''; }
    if (this.synth) {
      const load = () => {
        const rank = (v) => (/zh[-_]TW|zh[-_]Hant[-_]TW/i.test(v.lang) ? 0 : /^zh|^cmn/i.test(v.lang) && !/HK|yue/i.test(v.lang) ? 4 : 20) - (/natural|neural|online|google|siri|premium|enhanced/i.test(v.name) ? 2 : 0);
        this.voices = this.synth.getVoices().filter((v) => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang)).sort((a, b) => rank(a) - rank(b));
        this.voice = this.voices.find((v) => v.voiceURI === this.prefer) || this.voices[0] || null;
        this.onVoices?.(this.voices, this.voice);
      };
      load();
      this.synth.addEventListener?.('voiceschanged', load);
      window.addEventListener('pagehide', () => this.synth.cancel());
    }
  }
  setVoice(uri) {
    this.voice = this.voices.find((v) => v.voiceURI === uri) || this.voice;
    try { localStorage.setItem('np3d-voice', uri); } catch { /* 略 */ }
    this._restart();
  }
  setRate(r) { this.rate = Math.min(2, Math.max(0.6, +r || 1)); this._restart(); }
  setVoiceEnabled(on) { this.voiceEnabled = on; this._restart(); }
  _restart() { if (this.speaking && !this.paused) this._say(); }
  _emit() { this.onState?.(this); }
  _halt() {
    this._id++;
    clearTimeout(this._t);
    this.synth?.cancel();
  }
  speak(text, done = null) {
    this._halt();
    this._q = splitSpeech(text || '');
    this._i = 0;
    this._done = done;
    this.paused = false;
    this.speaking = this._q.length > 0;
    this._emit();
    if (!this.speaking) return done?.();
    if (this.voiceEnabled && !this.voice && !this._told) {
      this._told = true;
      this.onNotice?.('這台裝置沒有中文語音，先以字幕逐句播放');
    }
    this._say();
  }
  stop() {
    this._halt();
    this.speaking = this.paused = false;
    this._done = null;
    this.onSubtitle?.('', 0, 0);
    this._emit();
  }
  /** 暫停後會從目前這一句重新開始（各瀏覽器的原生暫停行為不一致） */
  pause() {
    if (!this.speaking || this.paused) return;
    this._halt();
    this.paused = true;
    this._emit();
  }
  resume() {
    if (!this.speaking || !this.paused) return;
    this.paused = false;
    this._emit();
    this._say();
  }
  _say() {
    this._halt();
    const id = this._id, s = this._q[this._i];
    if (s === undefined) {
      this.speaking = false;
      const d = this._done;
      this._done = null;
      this.onSubtitle?.('', 1, 1);
      this._emit();
      return d?.();
    }
    this.onSubtitle?.(s, this._i, this._q.length);
    const read = Math.max(1900, (s.length * 215) / this.rate), next = (wait) => {
      if (id !== this._id) return;
      clearTimeout(this._t);
      this._t = setTimeout(() => { if (id === this._id) { this._i++; this._say(); } }, wait);
    };
    if (!this.voiceEnabled || !this.voice || !this.synth) return next(read);
    const u = (this._u = new SpeechSynthesisUtterance(s.replace(/[【】「」『』]/g, ' '))), t0 = performance.now();
    Object.assign(u, { lang: this.voice.lang, voice: this.voice, rate: this.rate });
    u.onend = () => { const dt = performance.now() - t0; next(dt < Math.min(600, s.length * 45) ? read - dt : 90); };
    u.onerror = () => next(Math.max(0, read - (performance.now() - t0)));
    this._t = setTimeout(() => { if (id === this._id) { this.synth.cancel(); next(0); } }, (s.length * 420) / this.rate + 4500);
    this.synth.speak(u);
  }
}
