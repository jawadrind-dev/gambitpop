import type { SoundPackId } from '../types/chess';

// Studio-mastered Web Audio API synthesizer for GambitPop.
// Features layered wood acoustics, subtle saturation, dynamic compression,
// velocity jitter, and dramatic Chess-Edit 808/shimmer/impact drops!

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = true;
  private pack: SoundPackId = 'edit';
  private combo = 0;
  private lastComboTime = 0;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled() {
    return this.enabled;
  }

  public setPack(pack: SoundPackId) {
    this.pack = pack;
  }

  public getPack(): SoundPackId {
    return this.pack;
  }

  public unlock() {
    this.getGraph();
  }

  private getGraph(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master compressor for thick, non-clipping chess-edit punch
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.88;

      comp.connect(gain);
      gain.connect(this.ctx.destination);
      this.master = comp as unknown as GainNode;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    if (!this.noiseBuf && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    return { ctx: this.ctx, out: this.master || this.ctx.destination };
  }

  private jitter(spread = 0.035): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    attack = 0.005
  ) {
    const g = this.getGraph();
    if (!g) return;
    const { ctx, out } = g;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noise(
    duration: number,
    volume: number,
    filterFreq: number,
    q = 1.6,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
    attack = 0.002
  ) {
    const g = this.getGraph();
    if (!g || !this.noiseBuf) return;
    const { ctx, out } = g;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const env = ctx.createGain();
    const now = ctx.currentTime + delay;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(out);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  // Deep chest-thumping 808 sub bass drop for viral chess-edit moments!
  private subBoom(startHz = 115, endHz = 36, duration = 0.55, volume = 0.42, delay = 0) {
    this.tone(startHz, endHz, duration, 'sine', volume, delay, 0.004);
    this.tone(startHz * 1.5, endHz * 1.4, duration * 0.42, 'triangle', volume * 0.22, delay, 0.003);
    this.noise(0.025, 0.14, 2400, 1.0, 'highpass', delay, 0.001);
  }

  // Crisp metallic shimmer chord (edit glint!)
  private shimmerChord(notes: number[], duration = 0.55, volume = 0.11, delay = 0, stagger = 0.038) {
    notes.forEach((n, i) => {
      this.tone(n, n * 1.004, duration, 'triangle', volume, delay + i * stagger, 0.008);
      this.tone(n * 2, n * 2.008, duration * 0.65, 'sine', volume * 0.42, delay + i * stagger, 0.01);
    });
  }

  // Tactile wooden board thock (player = bright, opponent = slightly deeper!)
  private woodThock(isOpponent = false, power = 1) {
    const j = this.jitter(0.04);
    const base = isOpponent ? 168 : 215;
    // Hollow wood body resonance
    this.tone(base * j, base * 0.42 * j, 0.068, 'triangle', 0.28 * power, 0, 0.002);
    // Secondary wood knock harmonic
    this.tone(base * 2.55 * j, base * 1.15 * j, 0.038, 'sine', 0.13 * power, 0, 0.001);
    // Crisp fingernail / board contact transient
    this.noise(0.028, 0.26 * power, (isOpponent ? 1180 : 1550) * j, 2.2, 'bandpass');
    // Subtle table click
    this.noise(0.012, 0.16 * power, 3200 * j, 1.1, 'highpass');
  }

  public move(isOpponent = false) {
    if (this.pack === 'arcade') {
      const f = isOpponent ? 330 : 420;
      this.tone(f * this.jitter(), f * 1.18, 0.06, 'triangle', 0.18);
      this.tone(f * 2, f * 1.6, 0.045, 'sine', 0.06);
      return;
    }
    this.woodThock(isOpponent, 1.0);
  }

  public capture() {
    const now = performance.now();
    this.combo = now - this.lastComboTime < 8000 ? Math.min(6, this.combo + 1) : 0;
    this.lastComboTime = now;

    if (this.pack === 'arcade') {
      const pitch = Math.pow(1.06, this.combo);
      this.tone(480 * pitch, 190 * pitch, 0.11, 'square', 0.09);
      this.noise(0.09, 0.22, 1600, 1.4, 'bandpass');
      return;
    }

    // Layered wooden piece slam + crisp snap
    this.woodThock(false, 1.25);
    this.noise(0.095, 0.36, 1750 * this.jitter(), 1.2, 'bandpass', 0.004);
    this.noise(0.05, 0.22, 4200, 0.9, 'highpass', 0.002);
    if (this.pack === 'edit') {
      // Punchy micro-sub thump so every capture hits like an edit!
      this.subBoom(108, 42, 0.22, 0.24, 0.002);
    } else {
      this.tone(125, 58, 0.09, 'sine', 0.2, 0.004);
    }
  }

  public castle() {
    if (this.pack === 'arcade') {
      this.tone(392, 392, 0.06, 'triangle', 0.16, 0);
      this.tone(523.25, 523.25, 0.08, 'triangle', 0.18, 0.08);
      return;
    }
    this.woodThock(false, 0.95);
    setTimeout(() => this.woodThock(true, 1.1), 88);
    if (this.pack === 'edit') {
      this.tone(261.6, 523.25, 0.14, 'sine', 0.06, 0.09);
    }
  }

  public check() {
    if (this.pack === 'arcade') {
      this.tone(660, 880, 0.1, 'triangle', 0.18);
      this.tone(990, 920, 0.16, 'sine', 0.14, 0.05);
      return;
    }
    if (this.pack === 'wood') {
      this.woodThock(false, 1.15);
      this.tone(520, 440, 0.13, 'triangle', 0.14, 0.015);
      return;
    }
    // Chess Edit: sharp dramatic brass/sting + sub punch!
    this.woodThock(false, 1.2);
    this.subBoom(130, 48, 0.34, 0.32);
    this.tone(440, 432, 0.2, 'sawtooth', 0.055, 0.01, 0.006);
    this.tone(659.25, 646, 0.24, 'triangle', 0.14, 0.01, 0.006);
    this.tone(880, 860, 0.28, 'sine', 0.1, 0.02, 0.01);
  }

  public promote() {
    if (this.pack === 'edit') {
      this.subBoom(110, 46, 0.36, 0.28);
      this.shimmerChord([523.25, 659.25, 783.99, 1046.5], 0.45, 0.14, 0.02, 0.05);
      return;
    }
    this.tone(440, 440, 0.07, 'triangle', 0.18, 0);
    this.tone(554.37, 554.37, 0.07, 'triangle', 0.18, 0.06);
    this.tone(659.25, 659.25, 0.07, 'triangle', 0.2, 0.12);
    this.tone(880, 880, 0.24, 'triangle', 0.22, 0.18);
  }

  public premove() {
    this.tone(620, 390, 0.036, 'triangle', 0.13);
    this.noise(0.015, 0.08, 2800, 1.5, 'highpass');
  }

  public illegal() {
    this.tone(175, 118, 0.09, 'sawtooth', 0.065);
    this.tone(132, 92, 0.1, 'triangle', 0.11, 0.045);
  }

  public tick(urgent = false) {
    if (urgent) {
      this.tone(1280, 920, 0.032, 'triangle', 0.14);
      this.tone(1040, 760, 0.028, 'triangle', 0.09, 0.12);
      return;
    }
    this.tone(980, 780, 0.025, 'triangle', 0.075);
  }

  // VIRAL CHESS-EDIT "!! BRILLIANT" DROP!!
  public brilliant() {
    if (this.pack === 'wood') {
      this.shimmerChord([523.25, 659.25, 783.99, 1046.5], 0.48, 0.13, 0, 0.055);
      return;
    }
    if (this.pack === 'arcade') {
      this.shimmerChord([587.33, 739.99, 880, 1174.66, 1479.98], 0.42, 0.14, 0, 0.045);
      return;
    }
    // 1. Short crisp air riser swoosh
    this.noise(0.11, 0.14, 900, 0.8, 'highpass', 0, 0.08);
    // 2. Massive clean 808 sub impact!
    this.subBoom(138, 36, 0.68, 0.42, 0.06);
    // 3. Sparkling diamond maj9 shimmer chord!
    this.shimmerChord([523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98], 0.78, 0.12, 0.06, 0.042);
  }

  public great() {
    if (this.pack === 'edit') {
      this.subBoom(110, 48, 0.25, 0.22);
      this.shimmerChord([440, 659.25, 880], 0.34, 0.11, 0.01, 0.04);
      return;
    }
    this.tone(587.33, 587.33, 0.08, 'triangle', 0.16, 0);
    this.tone(880, 880, 0.2, 'triangle', 0.18, 0.07);
  }

  // Dramatic vinyl brake / bass dip for blunders instead of a cheesy boing!
  public blunder() {
    if (this.pack === 'arcade') {
      this.tone(280, 105, 0.24, 'sawtooth', 0.09);
      this.tone(160, 75, 0.28, 'triangle', 0.14, 0.1);
      return;
    }
    this.tone(220, 52, 0.32, 'sawtooth', 0.075, 0, 0.008);
    this.tone(146, 38, 0.38, 'triangle', 0.22, 0.01, 0.006);
    this.noise(0.14, 0.11, 680, 2.2, 'bandpass', 0.02);
  }

  public victory() {
    if (this.pack === 'edit') {
      this.subBoom(120, 34, 0.8, 0.44, 0);
      this.shimmerChord([261.63, 392.0, 523.25, 659.25], 0.65, 0.1, 0.02, 0.03);
      this.shimmerChord([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.85, 0.11, 0.24, 0.06);
      return;
    }
    this.shimmerChord([523.25, 659.25, 783.99, 1046.5], 0.55, 0.15, 0, 0.085);
  }

  public checkmate() {
    if (this.pack === 'edit') {
      // Double-hit cinematic chess-edit finale!
      this.subBoom(150, 32, 0.92, 0.48, 0);
      this.noise(0.28, 0.18, 2200, 1.0, 'bandpass', 0.01);
      this.shimmerChord([329.63, 493.88, 659.25, 987.77], 0.95, 0.11, 0.05, 0.04);
      this.subBoom(110, 36, 0.6, 0.3, 0.32);
      return;
    }
    this.victory();
  }

  public defeat() {
    this.tone(392, 370, 0.22, 'triangle', 0.15, 0);
    this.tone(329.6, 311, 0.24, 'triangle', 0.15, 0.16);
    this.tone(261.6, 196, 0.46, 'triangle', 0.17, 0.34);
    if (this.pack === 'edit') {
      this.subBoom(82, 32, 0.5, 0.24, 0.34);
    }
  }

  public pop() {
    this.tone(540 * this.jitter(0.03), 720, 0.048, 'sine', 0.11);
  }

  public correct() {
    const now = performance.now();
    this.combo = now - this.lastComboTime < 15000 ? Math.min(8, this.combo + 1) : 0;
    this.lastComboTime = now;
    const p = Math.pow(1.045, this.combo);
    this.tone(587.33 * p, 587.33 * p, 0.09, 'triangle', 0.16, 0);
    this.tone(880 * p, 880 * p, 0.22, 'triangle', 0.19, 0.075);
    if (this.pack === 'edit') {
      this.tone(1174.66 * p, 1174.66 * p, 0.16, 'sine', 0.07, 0.09);
    }
  }

  public wrong() {
    this.combo = 0;
    this.tone(215, 155, 0.16, 'sawtooth', 0.075, 0);
    this.tone(165, 120, 0.22, 'triangle', 0.12, 0.08);
  }

  public arrow() {
    this.tone(720, 860, 0.03, 'sine', 0.055);
  }

  public joined() {
    this.shimmerChord([523.25, 659.25, 783.99, 1046.5], 0.38, 0.12, 0, 0.055);
  }

  public emote() {
    this.tone(620, 940, 0.085, 'sine', 0.13);
    this.tone(940, 1180, 0.075, 'triangle', 0.09, 0.045);
  }
}

export const sound = new SoundEngine();
