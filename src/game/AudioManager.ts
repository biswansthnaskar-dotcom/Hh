import { GameSettings } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;

  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  private settings: GameSettings;

  private lastHeartbeat = 0;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public init(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.ambienceGain = ctx.createGain();
    this.effectsGain = ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.ambienceGain.connect(this.masterGain);
    this.effectsGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Build shared 3-second noise buffer for rain, wind, thunder, static
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    this.noiseBuffer = buffer;

    this.startAmbienceLoops();
    this.startHorrorDrone();
    this.setupVehicleEngine();
    this.applyVolumes();
    this.initialized = true;
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.ambienceGain || !this.effectsGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.05);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume, now, 0.05);
    this.effectsGain.gain.setTargetAtTime(this.settings.effectsVolume, now, 0.05);
  }

  private startAmbienceLoops(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambienceGain) return;

    // Wind loop (low bandpass modulated)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.22;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.ambienceGain);
    windSrc.start();

    // Rain loop (highpass sizzle)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 2600;
    rainFilter.Q.value = 0.7;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.14;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambienceGain);
    rainSrc.start();
  }

  private startHorrorDrone(): void {
    if (!this.ctx || !this.musicGain) return;
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 160;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.12;
    droneFilter.connect(droneGain);
    droneGain.connect(this.musicGain);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 46.25; // F#1 eerie drone

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 69.3; // C#2 fifth

    this.droneOsc1.connect(droneFilter);
    this.droneOsc2.connect(droneFilter);
    this.droneOsc1.start();
    this.droneOsc2.start();
  }

  private setupVehicleEngine(): void {
    if (!this.ctx || !this.effectsGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 42;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 21;

    this.engineOsc.connect(filter);
    this.engineSubOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.effectsGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  public setWeatherIntensity(rain: number, wind: number, indoors: boolean): void {
    if (!this.ctx || !this.windGain || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const damp = indoors ? 0.42 : 1.0;
    this.rainGain.gain.setTargetAtTime((0.02 + rain * 0.24) * damp, now, 0.3);
    this.windGain.gain.setTargetAtTime((0.08 + wind * 0.28) * damp, now, 0.4);
  }

  public updateVehicleEngine(active: boolean, speedRatio: number): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const rpmFreq = 38 + Math.abs(speedRatio) * 68;
    this.engineOsc.frequency.setTargetAtTime(rpmFreq, now, 0.08);
    this.engineSubOsc.frequency.setTargetAtTime(rpmFreq * 0.5, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.11 + Math.abs(speedRatio) * 0.09, now, 0.08);
  }

  public updateHeartbeat(threatLevel: number, timeSec: number): void {
    if (!this.ctx || !this.effectsGain || threatLevel < 0.22) return;
    const interval = Math.max(0.38, 1.15 - threatLevel * 0.72);
    if (timeSec - this.lastHeartbeat >= interval) {
      this.lastHeartbeat = timeSec;
      this.playHeartbeatPulse(0.15 + threatLevel * 0.35);
    }
  }

  private playHeartbeatPulse(vol: number): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const thump = (offset: number, peak: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(58, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.14);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(peak, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.18);
      osc.connect(g);
      g.connect(this.effectsGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    };
    thump(0, vol);
    thump(0.16, vol * 0.65);
  }

  public playFootstep(surface: 'mud' | 'wood', sprinting: boolean): void {
    if (!this.ctx || !this.noiseBuffer || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = surface === 'wood' ? 'bandpass' : 'lowpass';
    filter.frequency.value = surface === 'wood' ? 320 + Math.random() * 90 : 520 + Math.random() * 140;
    filter.Q.value = surface === 'wood' ? 2.4 : 0.9;

    const g = this.ctx.createGain();
    const vol = sprinting ? 0.22 : 0.12;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + (surface === 'wood' ? 0.12 : 0.16));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.effectsGain);
    src.start(t, Math.random() * 1.5, 0.2);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.03);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    g.connect(this.effectsGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playPickup(): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.09);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.effectsGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playDoorCreak(pan = 0): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.linearRampToValueAtTime(215, t + 0.35);
    osc.frequency.linearRampToValueAtTime(125, t + 0.72);

    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 6.0;

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);

    osc.connect(filter);
    filter.connect(g);
    g.connect(panner);
    panner.connect(this.effectsGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }

  public playThunder(pan = 0): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambienceGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, t);
    filter.frequency.exponentialRampToValueAtTime(65, t + 2.4);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.65, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    panner.connect(this.ambienceGain);
    src.start(t, 0, 2.9);
  }

  public playKnock(pan = 0): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.effectsGain);

    for (let i = 0; i < 3; i++) {
      const off = i * 0.22;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, t + off);
      osc.frequency.exponentialRampToValueAtTime(52, t + off + 0.08);
      g.gain.setValueAtTime(0.32, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.11);
      osc.connect(g);
      g.connect(panner);
      osc.start(t + off);
      osc.stop(t + off + 0.12);
    }
  }

  public playPhoneRing(): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      const start = t + burst * 0.9;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 440;
      osc2.frequency.value = 480;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.04);
      g.gain.setValueAtTime(0.14, start + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      osc1.connect(g);
      osc2.connect(g);
      g.connect(this.effectsGain);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.55);
      osc2.stop(start + 0.55);
    }
  }

  public playRadioStatic(duration = 1.1): void {
    if (!this.ctx || !this.noiseBuffer || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.effectsGain);
    src.start(t, Math.random(), duration);
  }

  public playCreatureSound(type: 'breath' | 'scream' | 'sting', pan = 0, proximity = 0.5): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.effectsGain);

    if (type === 'breath' && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, t);
      filter.frequency.linearRampToValueAtTime(160, t + 0.9);
      filter.Q.value = 3.5;
      const g = this.ctx.createGain();
      const vol = 0.08 + proximity * 0.25;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
      src.connect(filter);
      filter.connect(g);
      g.connect(panner);
      src.start(t, 0, 1.05);
    } else if (type === 'scream') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 1.4);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 820;
      filter.Q.value = 4;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14 + proximity * 0.2, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
      osc.connect(filter);
      filter.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 1.55);
    } else {
      // Psychological horror brassy dissonant sting
      const f1 = this.ctx.createOscillator();
      const f2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      f1.type = 'sawtooth';
      f2.type = 'sawtooth';
      f1.frequency.value = 110;
      f2.frequency.value = 116.5; // dissonant minor second
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      f1.connect(g);
      f2.connect(g);
      g.connect(panner);
      f1.start(t);
      f2.start(t);
      f1.stop(t + 1.15);
      f2.stop(t + 1.15);
    }
  }

  public playPowerDown(): void {
    if (!this.ctx || !this.effectsGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.9);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    osc.connect(g);
    g.connect(this.effectsGain);
    osc.start(t);
    osc.stop(t + 1.0);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
