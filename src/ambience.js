// 環境音效 — v1.3.0 音效分檔：public/assets/audio/ 風/雨/雀鳴 loop（唔壓縮 WAV），
// 載入失敗自動退回 WebAudio 程序生成。蟲鳴仍程序生成。
// 風聲（濾波噪音 + 慢 LFO 起伏）、日頭雀鳴、夜晚蟲鳴、落雨雨聲。
// 只喺用戶撳掣之後先 start()（瀏覽器 autoplay 政策 + 唔好一開頁就出聲）。
// 音量刻意壓低，做背景層，唔搶背景音樂同小音效。

export class Ambience {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.mode = { night: false, raining: false };
    this.timer = null;
    this.rainGain = null;
    this.windGain = null;
  }

  get running() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    let ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return; // 唔支援就算，遊戲照玩
    }
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // 共用噪音 buffer（2 秒白噪音，loop）
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // 輕微低通化嘅噪音（粉紅噪音感），唔會刺耳
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 2.2;
    }
    const noise = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      return gain;
    };

    // v1.3.0 資產音檔 loop（風/雨/雀），失敗唔影響程序音
    this._loadLoop('assets/audio/wind-loop.wav', 0.5, 'windFileGain');
    this._loadLoop('assets/audio/rain-loop.wav', this.mode.raining ? 0.55 : 0, 'rainFileGain');
    this._loadLoop('assets/audio/birds-loop.wav', this.mode.night || this.mode.raining ? 0 : 0.8, 'birdsFileGain');

    // 風：低頻帶通，LFO 慢慢起伏（資產檔上面，呢層做底）
    this.windGain = noise('bandpass', 420, 0.45);
    this.windGain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.016;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windGain.gain);
    lfo.start();

    // 雨：高頻噪音，落雨先開（setMode 控制）
    this.rainGain = noise('highpass', 1400, 0.4);
    this.rainGain.gain.value = this.mode.raining ? 0.028 : 0;

    // 雀鳴 / 蟲鳴：定時隨機一聲，唔好密
    this.timer = setInterval(() => this._chirp(), 2600);
  }

  _loadLoop(url, volume, key) {
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((buf) => this.ctx && this.ctx.decodeAudioData(buf))
      .then((audio) => {
        if (!audio || !this.ctx) return;
        const src = this.ctx.createBufferSource();
        src.buffer = audio;
        src.loop = true;
        const gain = this.ctx.createGain();
        gain.gain.value = volume;
        src.connect(gain);
        gain.connect(this.master);
        src.start();
        this[key] = gain;
      })
      .catch(() => { /* 資產載入唔到就用程序音，唔好彈錯 */ });
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.master = null;
      ctx.close().catch(() => {});
    }
  }

  setMode({ night, raining }) {
    this.mode = { night: !!night, raining: !!raining };
    if (this.ctx && this.rainGain) {
      const t = this.ctx.currentTime;
      this.rainGain.gain.cancelScheduledValues(t);
      this.rainGain.gain.linearRampToValueAtTime(this.mode.raining ? 0.028 : 0, t + 1.2);
      if (this.windGain) {
        this.windGain.gain.cancelScheduledValues(t);
        this.windGain.gain.linearRampToValueAtTime(this.mode.night ? 0.022 : 0.035, t + 1.2);
      }
      if (this.rainFileGain) this.rainFileGain.gain.linearRampToValueAtTime(this.mode.raining ? 0.55 : 0, t + 1.2);
      if (this.birdsFileGain) this.birdsFileGain.gain.linearRampToValueAtTime(this.mode.night || this.mode.raining ? 0 : 0.8, t + 1.2);
      if (this.windFileGain) this.windFileGain.gain.linearRampToValueAtTime(this.mode.night ? 0.32 : 0.5, t + 1.2);
    }
  }

  _chirp() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (Math.random() < 0.45) return; // 唔係每次都叫，自然啲
    const ctx = this.ctx;
    const t0 = ctx.currentTime + Math.random() * 0.6;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (this.mode.night) {
      // 蟲鳴：高頻短脈衝 x3
      osc.type = 'sine';
      osc.frequency.value = 4300 + Math.random() * 500;
      gain.gain.setValueAtTime(0, t0);
      for (let i = 0; i < 3; i++) {
        gain.gain.linearRampToValueAtTime(0.012, t0 + i * 0.14 + 0.03);
        gain.gain.linearRampToValueAtTime(0, t0 + i * 0.14 + 0.09);
      }
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    } else if (!this.mode.raining) {
      // 雀鳴：兩下上滑音
      osc.type = 'sine';
      const base = 2300 + Math.random() * 900;
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, t0 + 0.09);
      osc.frequency.setValueAtTime(base * 1.1, t0 + 0.16);
      osc.frequency.exponentialRampToValueAtTime(base * 1.5, t0 + 0.26);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.02, t0 + 0.03);
      gain.gain.linearRampToValueAtTime(0, t0 + 0.32);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    }
  }
}
