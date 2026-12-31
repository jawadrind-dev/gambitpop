// Zero-dependency Web Audio API synthesizer for crisp, playful Chess.com-like sounds.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled() {
    return this.enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, filterFreq: number, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  public move() {
    this.playTone(230, 115, 0.065, 'triangle', 0.22);
    this.playNoise(0.04, 0.14, 900);
  }

  public capture() {
    this.playTone(320, 90, 0.085, 'triangle', 0.28);
    this.playNoise(0.09, 0.28, 1300);
    this.playTone(170, 68, 0.09, 'sawtooth', 0.08, 0.01);
  }

  public castle() {
    this.move();
    this.playTone(260, 130, 0.065, 'triangle', 0.2, 0.085);
    this.playNoise(0.038, 0.12, 1050, 0.085);
  }

  public check() {
    this.playTone(540, 680, 0.09, 'triangle', 0.2);
    this.playTone(810, 740, 0.14, 'sine', 0.16, 0.05);
  }

  public promote() {
    this.playTone(440, 440, 0.07, 'triangle', 0.2, 0);
    this.playTone(554, 554, 0.07, 'triangle', 0.2, 0.065);
    this.playTone(659, 659, 0.07, 'triangle', 0.22, 0.13);
    this.playTone(880, 920, 0.2, 'triangle', 0.22, 0.195);
  }

  public premove() {
    this.playTone(480, 320, 0.04, 'sine', 0.12);
  }

  public illegal() {
    this.playTone(190, 135, 0.11, 'square', 0.08);
  }

  public tick() {
    this.playTone(980, 820, 0.03, 'square', 0.055);
  }

  public brilliant() {
    // Sparkling ascending cyan chime!
    this.playTone(523.25, 523.25, 0.15, 'triangle', 0.18, 0);
    this.playTone(659.25, 659.25, 0.15, 'triangle', 0.18, 0.07);
    this.playTone(783.99, 783.99, 0.18, 'triangle', 0.18, 0.14);
    this.playTone(1046.5, 1100, 0.36, 'sine', 0.22, 0.21);
    this.playTone(1318.5, 1318.5, 0.28, 'sine', 0.11, 0.27);
  }

  public blunder() {
    // Playful comic downward boing
    this.playTone(270, 110, 0.22, 'sawtooth', 0.1, 0);
    this.playTone(155, 82, 0.24, 'triangle', 0.16, 0.09);
  }

  public victory() {
    this.playTone(523.25, 523.25, 0.11, 'triangle', 0.22, 0);
    this.playTone(659.25, 659.25, 0.11, 'triangle', 0.22, 0.1);
    this.playTone(783.99, 783.99, 0.11, 'triangle', 0.22, 0.2);
    this.playTone(1046.5, 1046.5, 0.38, 'triangle', 0.24, 0.3);
    this.playTone(783.99, 783.99, 0.32, 'sine', 0.12, 0.3);
  }

  public defeat() {
    this.playTone(392, 370, 0.16, 'triangle', 0.18, 0);
    this.playTone(329.6, 300, 0.18, 'triangle', 0.18, 0.14);
    this.playTone(261.6, 220, 0.34, 'triangle', 0.18, 0.28);
  }

  public pop() {
    this.playTone(520, 690, 0.055, 'sine', 0.12);
  }

  public correct() {
    this.playTone(587.3, 587.3, 0.09, 'triangle', 0.18, 0);
    this.playTone(880, 880, 0.19, 'triangle', 0.2, 0.08);
  }

  public wrong() {
    this.playTone(215, 165, 0.16, 'sawtooth', 0.09, 0);
    this.playTone(170, 125, 0.2, 'triangle', 0.12, 0.09);
  }

  public arrow() {
    this.playTone(640, 740, 0.035, 'sine', 0.06);
  }
}

export const sound = new SoundEngine();
