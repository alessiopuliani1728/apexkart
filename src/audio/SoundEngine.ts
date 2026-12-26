import type { KartState } from '../game/KartPhysics';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;

  public muted = false;
  private threatBeepTimer = 0;
  private rouletteTickTimer = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.36;
    this.master.connect(this.ctx.destination);

    // Continuous Engine Synth (Sawtooth + Sub-Triangle through dynamic Lowpass)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 65;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 130;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc1.start();
    this.engineOsc2.start();

    // Continuous Drift Tire Screech (Filtered Noise Buffer)
    const bufLen = this.ctx.sampleRate * 1.5;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1400;
    this.driftFilter.Q.value = 2.4;

    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;

    noiseSrc.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.master);
    noiseSrc.start();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public updateContinuous(
    dt: number,
    state: KartState | null,
    active: boolean,
    isFinalLap: boolean,
    rouletteActive: boolean,
    hasThreat: boolean,
  ): void {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter || !this.driftGain || !this.driftFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active || !state) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    // Engine RPM pitch & filter
    const speedRatio = Math.min(1.45, Math.abs(state.speed) / 44);
    const finalLapMult = isFinalLap ? 1.12 : 1.0;
    const boostMult = state.boostTimer > 0 || state.starTimer > 0 ? 1.18 : 1.0;
    const empMult = state.empTimer > 0 ? 0.72 : 1.0;
    const baseFreq = (56 + speedRatio * 128) * finalLapMult * boostMult * empMult;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(260 + speedRatio * 1150, now, 0.05);
    const engVol = state.respawnTimer > 0 ? 0.04 : 0.14 + Math.min(0.14, speedRatio * 0.11);
    this.engineGain.gain.setTargetAtTime(engVol, now, 0.05);

    // Drift tire screech
    const drifting = state.driftDir !== 0 && state.speed > 12 && state.respawnTimer <= 0;
    const targetDriftVol = drifting ? 0.09 + state.driftLevel * 0.025 : 0;
    this.driftGain.gain.setTargetAtTime(targetDriftVol, now, 0.04);
    if (drifting) {
      this.driftFilter.frequency.setTargetAtTime(1150 + state.driftLevel * 380, now, 0.05);
    }

    // Item roulette rhythmic ticks
    if (rouletteActive) {
      this.rouletteTickTimer -= dt;
      if (this.rouletteTickTimer <= 0) {
        this.rouletteTickTimer = 0.085;
        this.playTone(620 + Math.random() * 280, 0.045, 'square', 0.12);
      }
    } else {
      this.rouletteTickTimer = 0;
    }

    // Incoming Homing Seeker / Apex Drone warning beep
    if (hasThreat) {
      this.threatBeepTimer -= dt;
      if (this.threatBeepTimer <= 0) {
        this.threatBeepTimer = 0.26;
        this.playTone(1180, 0.09, 'square', 0.16, 980);
      }
    } else {
      this.threatBeepTimer = 0;
    }
  }

  public playCountdown(isGo: boolean): void {
    if (isGo) {
      this.playTone(880, 0.34, 'triangle', 0.28);
      this.playTone(1108, 0.34, 'sine', 0.22);
    } else {
      this.playTone(440, 0.16, 'triangle', 0.24);
    }
  }

  public playHop(): void {
    this.playTone(220, 0.09, 'sine', 0.2, 420);
  }

  public playTrickCheer(): void {
    [587, 784, 1175].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.12, 'triangle', 0.24, f * 1.15), i * 55);
    });
  }

  public playGliderOpen(): void {
    this.playTone(340, 0.24, 'sine', 0.22, 680);
    setTimeout(() => this.playTone(520, 0.2, 'triangle', 0.16, 780), 60);
  }

  public playDriftTier(level: 1 | 2 | 3): void {
    const freqs = [0, 660, 880, 1175];
    this.playTone(freqs[level], 0.14, 'triangle', 0.22, freqs[level] * 1.12);
  }

  public playBoost(strong = false): void {
    this.playTone(strong ? 320 : 260, strong ? 0.36 : 0.22, 'sawtooth', 0.22, strong ? 760 : 540);
  }

  public playCoin(): void {
    this.playTone(988, 0.07, 'sine', 0.2);
    setTimeout(() => this.playTone(1318, 0.14, 'sine', 0.2), 65);
  }

  public playItemReady(): void {
    this.playTone(784, 0.08, 'triangle', 0.22);
    setTimeout(() => this.playTone(1046, 0.16, 'triangle', 0.22), 80);
  }

  public playItemThrow(): void {
    this.playTone(520, 0.12, 'sawtooth', 0.18, 220);
  }

  public playHit(): void {
    this.playTone(180, 0.28, 'sawtooth', 0.28, 65);
  }

  public playEmp(): void {
    this.playTone(920, 0.42, 'sawtooth', 0.26, 110);
  }

  public playSonicHorn(): void {
    this.playTone(220, 0.38, 'sawtooth', 0.3, 440);
    this.playTone(330, 0.38, 'square', 0.22, 660);
  }

  public playInkSplash(): void {
    this.playTone(280, 0.22, 'triangle', 0.24, 90);
  }

  public playExplosion(): void {
    this.playTone(130, 0.42, 'sawtooth', 0.32, 34);
  }

  public playFinalLap(): void {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.14, 'triangle', 0.24), i * 90);
    });
  }

  public playFinish(rank: number): void {
    const notes = rank <= 3 ? [523, 659, 784, 1046, 1318] : [440, 392, 349, 330];
    notes.forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.24), i * 110);
    });
  }

  public playMenuClick(confirm = false): void {
    this.playTone(confirm ? 720 : 480, 0.06, 'triangle', 0.14, confirm ? 960 : 520);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}
