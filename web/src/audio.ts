// Sonido 100% sintetizado con Web Audio: no hace falta ningún archivo de audio
// (y así no usamos música ni audio de la serie).

type Sfx = 'card' | 'great' | 'good' | 'meh' | 'bad' | 'reveal' | 'legendary' | 'win' | 'lose' | 'turn' | 'click';

class AudioEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private ambience?: AudioNode[];
  private clinkTimer = 0;
  muted = localStorage.getItem('mlp-muted') === '1';

  /** Debe llamarse tras un gesto del usuario (política de autoplay). */
  unlock() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('mlp-muted', this.muted ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime + start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + start + dur);
    g.gain.setValueAtTime(0, ctx.currentTime + start);
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    o.connect(g).connect(this.master!);
    o.start(ctx.currentTime + start);
    o.stop(ctx.currentTime + start + dur + 0.05);
  }

  private noise(dur: number, freq: number, q: number, vol: number, start = 0) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!);
    src.start(ctx.currentTime + start);
  }

  private startAmbience() {
    const ctx = this.ctx!;
    // Murmullo del bar: ruido filtrado con un LFO lento.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = 0.32;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.13;
    lfoG.gain.value = 0.08;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(f).connect(g).connect(this.master!);
    src.start();
    lfo.start();
    this.ambience = [src, lfo];
    const clink = () => {
      if (!this.muted) {
        const base = 2400 + Math.random() * 1600;
        this.tone(base, 0, 0.35, 'sine', 0.025);
        this.tone(base * 1.5, 0.005, 0.25, 'sine', 0.012);
      }
      this.clinkTimer = window.setTimeout(clink, 2500 + Math.random() * 6000);
    };
    clink();
  }

  play(s: Sfx) {
    if (!this.ctx || this.muted) return;
    switch (s) {
      case 'click': this.tone(880, 0, 0.06, 'triangle', 0.08); break;
      case 'card': this.noise(0.18, 2200, 1.2, 0.5); this.tone(520, 0.02, 0.08, 'triangle', 0.08); break;
      case 'turn': this.tone(392, 0, 0.12, 'triangle', 0.1); this.tone(330, 0.1, 0.16, 'triangle', 0.1); break;
      case 'meh': this.tone(300, 0, 0.18, 'sine', 0.08); break;
      case 'good': this.tone(523, 0, 0.2, 'triangle', 0.14); this.tone(784, 0.1, 0.3, 'triangle', 0.14); break;
      case 'great': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.07, 0.35, 'triangle', 0.14)); break;
      case 'bad': this.tone(196, 0, 0.35, 'sawtooth', 0.07, 130); break;
      case 'reveal': [1319, 1568, 2093].forEach((f, i) => this.tone(f, i * 0.06, 0.4, 'sine', 0.08)); break;
      case 'legendary':
        [392, 523, 659].forEach((f, i) => this.tone(f, i * 0.16, 0.3, 'square', 0.06));
        [523, 659, 784, 1047].forEach((f) => this.tone(f, 1.5, 1.2, 'sawtooth', 0.045));
        [1047, 1319, 1568].forEach((f, i) => this.tone(f, 1.5 + i * 0.05, 1.0, 'triangle', 0.06));
        this.noise(0.6, 4000, 0.5, 0.25, 1.5);
        break;
      case 'win': [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.12, 0.4, 'triangle', 0.13)); break;
      case 'lose': [392, 370, 349, 294].forEach((f, i) => this.tone(f, i * 0.38, i === 3 ? 0.9 : 0.36, 'sawtooth', 0.06, i === 3 ? 260 : undefined)); break;
    }
  }
}

export const audio = new AudioEngine();
