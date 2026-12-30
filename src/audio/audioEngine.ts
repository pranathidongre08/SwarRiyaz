import {
  KeyboardInstrumentId,
  parseRaagNotation,
  RaagDef,
  SCALE_FREQS,
  ScaleKey,
  SWARAS,
  TablaSoundId,
  TanpuraStyle,
} from '../data/musicData';

interface ActiveKeyboardVoice {
  stopNodes: AudioScheduledSourceNode[];
  gain: GainNode;
  instrument: KeyboardInstrumentId;
  releaseTimer?: number;
}

interface TanpuraParams {
  scale: ScaleKey;
  swaraOffset: number;
  style: TanpuraStyle;
  volume: number; // 0..100
  speed: number; // 50..160
  tone: number; // 400..3200
}

class SwarAudioEngine {
  private ctx: AudioContext | null = null;

  // Tanpura state
  private tanpuraPlaying = false;
  private tanpuraTimer: number | null = null;
  private tanpuraStep = 0;
  private tanpuraParams: TanpuraParams = {
    scale: 'C#3',
    swaraOffset: 0,
    style: 'Pa',
    volume: 75,
    speed: 100,
    tone: 1500,
  };

  // Raag playback cancellation
  private raagPlaybackTimers: number[] = [];
  private raagActiveGains: GainNode[] = [];
  private raagActiveSources: AudioScheduledSourceNode[] = [];
  private lastAudioAt = 0;

  private markAudioActive() {
    this.lastAudioAt = Date.now();
  }

  public isAudioActive(): boolean {
    return (
      this.tanpuraPlaying ||
      this.raagPlaybackTimers.length > 0 ||
      this.activeKeyboardVoices.size > 0 ||
      Date.now() - this.lastAudioAt < 5000
    );
  }

  private getCtx(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getBaseFrequency(scale: ScaleKey, swaraOffset = 0): number {
    const base = SCALE_FREQS[scale] ?? 138.59;
    return base * Math.pow(2, swaraOffset / 12);
  }

  // --- TANPURA ---
  private pluckTanpura(freq: number) {
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const masterVol = (this.tanpuraParams.volume / 100) * 0.22;
    const cutoff = this.tanpuraParams.tone;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.4, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.35), now + 3.4);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.002, masterVol), now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.8);

    [1, 2.001, 3.002, 4.003].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * mult, now);
      const partGain = ctx.createGain();
      partGain.gain.value = 1 / (idx + 1.2);
      osc.connect(partGain);
      partGain.connect(filter);
      osc.start(now);
      osc.stop(now + 3.9);
    });

    filter.connect(gain);
    gain.connect(ctx.destination);
  }

  public updateTanpuraParams(params: Partial<TanpuraParams>) {
    const speedChanged = params.speed !== undefined && params.speed !== this.tanpuraParams.speed;
    this.tanpuraParams = { ...this.tanpuraParams, ...params };
    if (this.tanpuraPlaying && speedChanged) {
      this.scheduleTanpura();
    }
  }

  private scheduleTanpura() {
    if (this.tanpuraTimer !== null) {
      window.clearInterval(this.tanpuraTimer);
      this.tanpuraTimer = null;
    }
    if (!this.tanpuraPlaying) return;

    const intervalMs = Math.max(450, Math.round(950 / (this.tanpuraParams.speed / 100)));
    const runStep = () => {
      if (!this.tanpuraPlaying) return;
      const sa = this.getBaseFrequency(this.tanpuraParams.scale, this.tanpuraParams.swaraOffset);
      const first = this.tanpuraParams.style === 'Pa' ? sa * 1.5 : sa * (4 / 3);
      const seq = [first, sa * 2, sa * 2, sa];
      this.pluckTanpura(seq[this.tanpuraStep % 4]);
      this.tanpuraStep++;
    };

    runStep();
    this.tanpuraTimer = window.setInterval(runStep, intervalMs);
  }

  public startTanpura(params?: Partial<TanpuraParams>) {
    if (params) this.tanpuraParams = { ...this.tanpuraParams, ...params };
    this.tanpuraPlaying = true;
    this.scheduleTanpura();
  }

  public stopTanpura() {
    this.tanpuraPlaying = false;
    if (this.tanpuraTimer !== null) {
      window.clearInterval(this.tanpuraTimer);
      this.tanpuraTimer = null;
    }
  }

  public isTanpuraPlaying(): boolean {
    return this.tanpuraPlaying;
  }

  // Cached noise buffer for realistic percussion skin transients
  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getDayanBaseFreq(sound: TablaSoundId, scale?: ScaleKey): number {
    // Tune Dayan gently to the active Sa octave so it blends harmoniously with Tanpura
    if (scale && SCALE_FREQS[scale]) {
      let f = SCALE_FREQS[scale];
      while (f < 245) f *= 2;
      while (f > 365) f /= 2;
      if (sound === 'studio') return f * 0.94;
      if (sound === 'baithak') return f * 0.97;
      return f;
    }
    return sound === 'studio' ? 261.63 : sound === 'baithak' ? 277.18 : 293.66;
  }

  private triggerSkinNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    gainPeak: number,
    filterFreq: number,
    q: number,
    type: BiquadFilterType = 'bandpass'
  ) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gainPeak), startTime + 0.0025);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private playDayanStroke(
    ctx: AudioContext,
    startTime: number,
    baseFreq: number,
    vol: number,
    style: 'na' | 'tin' | 'mute' | 'kat' | 'soft',
    sound: TablaSoundId
  ) {
    const bright = sound === 'concert' ? 1.12 : sound === 'baithak' ? 0.96 : 0.86;
    const isMuted = style === 'mute' || style === 'kat' || style === 'soft';

    if (isMuted) {
      // Muted syahi tap (Ti, Te, Ra, Ki, Kat)
      const f = style === 'kat' ? baseFreq * 0.72 : baseFreq * (style === 'soft' ? 1.05 : 1.15);
      const decay = style === 'kat' ? 0.055 : 0.075;

      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(f * 1.18, startTime);
      body.frequency.exponentialRampToValueAtTime(f * 0.78, startTime + decay);

      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, startTime);
      bGain.gain.linearRampToValueAtTime(Math.max(0.0005, vol * (style === 'soft' ? 0.42 : 0.58)), startTime + 0.003);
      bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(style === 'kat' ? 900 * bright : 1650 * bright, startTime);

      body.connect(lp);
      lp.connect(bGain);
      bGain.connect(ctx.destination);
      body.start(startTime);
      body.stop(startTime + decay + 0.02);

      // Dry fingertip skin slap
      this.triggerSkinNoise(
        ctx,
        startTime,
        style === 'kat' ? 0.045 : 0.028,
        vol * (style === 'kat' ? 0.52 : style === 'soft' ? 0.24 : 0.36),
        style === 'kat' ? 1150 * bright : 1950 * bright,
        style === 'kat' ? 1.8 : 2.6
      );
      return;
    }

    // Open resonant Dayan ring (Na / Ta kinar vs Tin / Tu open sur)
    const isKinar = style === 'na';
    const decayMain = isKinar ? 0.34 : 0.52;
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime((isKinar ? 3400 : 2500) * bright, startTime);
    bodyFilter.frequency.exponentialRampToValueAtTime(900 * bright, startTime + decayMain);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startTime);
    masterGain.gain.linearRampToValueAtTime(Math.max(0.0005, vol * (isKinar ? 0.85 : 0.92)), startTime + 0.004);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayMain);

    bodyFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Authentic syahi overtone series: fundamental + subtly beating 2nd + crisp 3rd
    const partials: Array<{ mult: number; amp: number; dur: number; type: OscillatorType; bend: number }> = isKinar
      ? [
          { mult: 1.0, amp: 0.72, dur: 0.34, type: 'sine', bend: 1.045 },
          { mult: 1.988, amp: 0.42, dur: 0.24, type: 'sine', bend: 1.03 },
          { mult: 2.008, amp: 0.28, dur: 0.22, type: 'sine', bend: 1.025 },
          { mult: 2.97, amp: 0.22, dur: 0.14, type: 'triangle', bend: 1.02 },
        ]
      : [
          { mult: 1.0, amp: 0.95, dur: 0.54, type: 'sine', bend: 1.035 },
          { mult: 1.996, amp: 0.32, dur: 0.36, type: 'sine', bend: 1.02 },
          { mult: 2.009, amp: 0.16, dur: 0.32, type: 'sine', bend: 1.015 },
          { mult: 2.99, amp: 0.1, dur: 0.18, type: 'sine', bend: 1.015 },
        ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(baseFreq * p.mult * p.bend, startTime);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * p.mult, startTime + 0.032);
      pg.gain.setValueAtTime(p.amp, startTime);
      pg.gain.exponentialRampToValueAtTime(0.0001, startTime + p.dur);
      osc.connect(pg);
      pg.connect(bodyFilter);
      osc.start(startTime);
      osc.stop(startTime + p.dur + 0.03);
    });

    // Crisp rim/syahi finger strike transient
    this.triggerSkinNoise(
      ctx,
      startTime,
      0.022,
      vol * (isKinar ? 0.38 : 0.24),
      (isKinar ? 2800 : 2100) * bright,
      2.4
    );
  }

  private playBayanStroke(
    ctx: AudioContext,
    startTime: number,
    vol: number,
    sound: TablaSoundId,
    style: 'open' | 'slide' | 'grace' = 'open'
  ) {
    const baseLow = sound === 'studio' ? 68 : sound === 'baithak' ? 74 : 78;
    const dur = style === 'grace' ? 0.22 : style === 'slide' ? 0.48 : 0.42;
    const amp = style === 'grace' ? vol * 0.48 : vol * 1.02;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(sound === 'studio' ? 320 : 390, startTime);
    lp.frequency.exponentialRampToValueAtTime(160, startTime + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, amp), startTime + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    lp.connect(g);
    g.connect(ctx.destination);

    // Primary Bayan membrane with classic palm-pressure pitch bend (meend/gamak)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseLow * 1.24, startTime);
    osc1.frequency.exponentialRampToValueAtTime(baseLow * 0.94, startTime + 0.045);
    if (style === 'slide') {
      osc1.frequency.exponentialRampToValueAtTime(baseLow * 1.38, startTime + 0.17);
      osc1.frequency.exponentialRampToValueAtTime(baseLow * 1.08, startTime + 0.36);
    } else if (style === 'open') {
      osc1.frequency.exponentialRampToValueAtTime(baseLow * 1.18, startTime + 0.14);
      osc1.frequency.exponentialRampToValueAtTime(baseLow * 1.02, startTime + 0.32);
    }

    // Secondary warm drumhead mode
    const osc2 = ctx.createOscillator();
    const o2g = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseLow * 1.59, startTime);
    osc2.frequency.exponentialRampToValueAtTime(baseLow * 1.48, startTime + dur * 0.7);
    o2g.gain.setValueAtTime(0.24, startTime);
    o2g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.6);

    osc1.connect(lp);
    osc2.connect(o2g);
    o2g.connect(lp);
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.04);
    osc2.stop(startTime + dur + 0.04);

    // Soft fleshy palm thump transient
    this.triggerSkinNoise(ctx, startTime, 0.036, amp * 0.28, 320, 1.4, 'lowpass');
  }

  // --- TABLA ---
  public playTablaBol(
    bol: string,
    volume: number,
    sound: TablaSoundId,
    options?: { scale?: ScaleKey; accent?: 'sam' | 'tali' | 'khali' | 'normal' }
  ) {
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const accentMult =
      options?.accent === 'sam'
        ? 1.16
        : options?.accent === 'tali'
        ? 1.04
        : options?.accent === 'khali'
        ? 0.86
        : 0.96;
    const vol = (volume / 100) * 0.44 * accentMult;
    if (vol <= 0.001) return;
    this.markAudioActive();

    const dayanFreq = this.getDayanBaseFreq(sound, options?.scale);

    switch (bol) {
      case 'Dha':
        this.playDayanStroke(ctx, now, dayanFreq, vol, 'na', sound);
        this.playBayanStroke(ctx, now, vol, sound, 'open');
        break;
      case 'Dhin':
      case 'Dhi':
        this.playDayanStroke(ctx, now, dayanFreq, vol, 'tin', sound);
        this.playBayanStroke(ctx, now, vol, sound, bol === 'Dhin' ? 'slide' : 'open');
        break;
      case 'Dhage':
        this.playDayanStroke(ctx, now, dayanFreq, vol * 0.95, 'na', sound);
        this.playBayanStroke(ctx, now, vol, sound, 'open');
        this.playBayanStroke(ctx, now + 0.115, vol * 0.8, sound, 'grace');
        break;
      case 'Tirakit': {
        // 4 crisp articulated roll strokes: Ti - Ra - Ki - Ta
        const steps: Array<{ dt: number; style: 'mute' | 'kat' | 'soft'; gain: number }> = [
          { dt: 0, style: 'mute', gain: 0.92 },
          { dt: 0.048, style: 'soft', gain: 0.72 },
          { dt: 0.096, style: 'kat', gain: 0.84 },
          { dt: 0.144, style: 'soft', gain: 0.78 },
        ];
        steps.forEach((s) => {
          this.playDayanStroke(ctx, now + s.dt, dayanFreq, vol * s.gain, s.style, sound);
        });
        break;
      }
      case 'Na':
      case 'Ta':
        this.playDayanStroke(ctx, now, dayanFreq, vol, 'na', sound);
        break;
      case 'Tin':
      case 'Tu':
        this.playDayanStroke(ctx, now, dayanFreq, vol * 0.96, 'tin', sound);
        break;
      case 'Ge':
        this.playBayanStroke(ctx, now, vol, sound, 'slide');
        break;
      case 'Kat':
      case 'Ka':
        this.playDayanStroke(ctx, now, dayanFreq, vol * 0.92, 'kat', sound);
        break;
      case 'Ti':
      default:
        this.playDayanStroke(ctx, now, dayanFreq, vol * 0.88, 'mute', sound);
        break;
    }
  }

  // --- KEYBOARD (Polyphonic Press-and-Hold Multi-Instrument Engine) ---
  private activeKeyboardVoices = new Map<number, ActiveKeyboardVoice>();

  public startKeyboardNote(midiOffset: number, instrument: KeyboardInstrumentId = 'piano') {
    this.markAudioActive();
    const ctx = this.getCtx();
    const now = ctx.currentTime;

    // Cleanly cut any previous voice on the same note so notes never stack uncontrollably
    if (this.activeKeyboardVoices.has(midiOffset)) {
      this.stopKeyboardNote(midiOffset, false, 0.025);
    }

    const freq = 130.81 * Math.pow(2, midiOffset / 12);
    const stopNodes: AudioScheduledSourceNode[] = [];

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.connect(ctx.destination);

    switch (instrument) {
      case 'harmonium': {
        // Warm Indian reed organ: slightly detuned dual reeds + nasal formant lowpass + steady sustain
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(3200, freq * 5.2), now);
        filter.Q.setValueAtTime(1.8, now);
        filter.connect(masterGain);

        const reeds: Array<{ detune: number; mult: number; type: OscillatorType; amp: number }> = [
          { detune: -5, mult: 1, type: 'sawtooth', amp: 0.34 },
          { detune: 5, mult: 1, type: 'sawtooth', amp: 0.34 },
          { detune: 0, mult: 2, type: 'triangle', amp: 0.16 },
          { detune: -3, mult: 0.5, type: 'triangle', amp: 0.12 },
        ];
        reeds.forEach((r) => {
          const osc = ctx.createOscillator();
          const pg = ctx.createGain();
          osc.type = r.type;
          osc.frequency.setValueAtTime(freq * r.mult, now);
          osc.detune.setValueAtTime(r.detune, now);
          pg.gain.setValueAtTime(r.amp, now);
          osc.connect(pg);
          pg.connect(filter);
          osc.start(now);
          stopNodes.push(osc);
        });

        masterGain.gain.linearRampToValueAtTime(0.24, now + 0.045);
        break;
      }

      case 'violin': {
        // Bowed string with smooth attack swell, warm body resonance, and gentle natural vibrato
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(3400, freq * 4.5), now);
        filter.Q.setValueAtTime(1.2, now);
        filter.connect(masterGain);

        const bodyPeak = ctx.createBiquadFilter();
        bodyPeak.type = 'peaking';
        bodyPeak.frequency.setValueAtTime(520, now);
        bodyPeak.gain.setValueAtTime(3.5, now);
        bodyPeak.Q.setValueAtTime(1.1, now);
        bodyPeak.connect(filter);

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(5.4, now);
        lfoGain.gain.setValueAtTime(0.0, now);
        lfoGain.gain.linearRampToValueAtTime(freq * 0.0085, now + 0.45);
        lfo.connect(lfoGain);
        lfo.start(now);
        stopNodes.push(lfo);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq, now);
        lfoGain.connect(osc1.frequency);
        lfoGain.connect(osc2.frequency);
        g1.gain.setValueAtTime(0.45, now);
        g2.gain.setValueAtTime(0.32, now);
        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(bodyPeak);
        g2.connect(bodyPeak);
        osc1.start(now);
        osc2.start(now);
        stopNodes.push(osc1, osc2);

        masterGain.gain.linearRampToValueAtTime(0.24, now + 0.14);
        break;
      }

      case 'flute': {
        // Bansuri / wooden flute: breathy sine/triangle, soft air onset burst, gentle vibrato
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(4200, freq * 3.8), now);
        filter.connect(masterGain);

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(4.9, now);
        lfoGain.gain.setValueAtTime(0.0, now);
        lfoGain.gain.linearRampToValueAtTime(freq * 0.007, now + 0.35);
        lfo.connect(lfoGain);
        lfo.start(now);
        stopNodes.push(lfo);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2, now);
        lfoGain.connect(osc1.frequency);
        g1.gain.setValueAtTime(0.82, now);
        g2.gain.setValueAtTime(0.14, now);
        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(filter);
        g2.connect(filter);
        osc1.start(now);
        osc2.start(now);
        stopNodes.push(osc1, osc2);

        // Soft breath onset noise
        const breath = ctx.createBufferSource();
        breath.buffer = this.getNoiseBuffer(ctx);
        breath.loop = true;
        const bFilter = ctx.createBiquadFilter();
        bFilter.type = 'bandpass';
        bFilter.frequency.setValueAtTime(Math.min(3600, freq * 2.5), now);
        bFilter.Q.setValueAtTime(2.2, now);
        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(0.045, now + 0.05);
        bGain.gain.exponentialRampToValueAtTime(0.015, now + 0.25);
        breath.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(masterGain);
        breath.start(now);
        stopNodes.push(breath);

        masterGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
        break;
      }

      case 'guitar': {
        // Acoustic plucked guitar: crisp pick attack, resonant warm lowpass sweep, holds softly while pressed
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(4800, freq * 6.5), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(550, freq * 1.9), now + 1.4);
        filter.connect(masterGain);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2, now);
        g1.gain.setValueAtTime(0.55, now);
        g2.gain.setValueAtTime(0.28, now);
        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(filter);
        g2.connect(filter);
        osc1.start(now);
        osc2.start(now);
        stopNodes.push(osc1, osc2);

        // Quick pick transient
        this.triggerSkinNoise(ctx, now, 0.025, 0.14, 2400, 1.5, 'highpass');

        masterGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
        masterGain.gain.exponentialRampToValueAtTime(0.11, now + 0.75);
        break;
      }

      case 'sitar': {
        // Classic sympathetic sitar buzz (jawari): rich overtones + subtle upward meend onset + resonant shimmer
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(Math.min(3400, freq * 3.4), now);
        bp.Q.setValueAtTime(1.15, now);
        bp.connect(masterGain);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(4200, now);
        lp.connect(masterGain);

        const partials = [
          { mult: 1.0, amp: 0.42, type: 'sawtooth' as OscillatorType, bend: 0.97 },
          { mult: 2.004, amp: 0.24, type: 'sawtooth' as OscillatorType, bend: 0.985 },
          { mult: 3.01, amp: 0.14, type: 'triangle' as OscillatorType, bend: 1.0 },
        ];
        partials.forEach((p) => {
          const osc = ctx.createOscillator();
          const pg = ctx.createGain();
          osc.type = p.type;
          osc.frequency.setValueAtTime(freq * p.mult * p.bend, now);
          osc.frequency.exponentialRampToValueAtTime(freq * p.mult, now + 0.055);
          pg.gain.setValueAtTime(p.amp, now);
          osc.connect(pg);
          pg.connect(bp);
          pg.connect(lp);
          osc.start(now);
          stopNodes.push(osc);
        });

        this.triggerSkinNoise(ctx, now, 0.02, 0.12, 3200, 2.5, 'bandpass');

        masterGain.gain.linearRampToValueAtTime(0.28, now + 0.012);
        masterGain.gain.exponentialRampToValueAtTime(0.13, now + 0.9);
        break;
      }

      case 'piano':
      default: {
        // Warm acoustic piano that holds smoothly while key is pressed
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(4200, Math.max(2200, freq * 6)), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.2), now + 1.8);
        filter.connect(masterGain);

        const partials = [
          { mult: 1, type: 'triangle' as OscillatorType, amp: 0.72 },
          { mult: 2, type: 'sine' as OscillatorType, amp: 0.34 },
          { mult: 3, type: 'sine' as OscillatorType, amp: 0.18 },
          { mult: 4, type: 'sine' as OscillatorType, amp: 0.08 },
        ];
        partials.forEach((p) => {
          const osc = ctx.createOscillator();
          const pg = ctx.createGain();
          osc.type = p.type;
          osc.frequency.setValueAtTime(freq * p.mult, now);
          pg.gain.setValueAtTime(p.amp, now);
          osc.connect(pg);
          pg.connect(filter);
          osc.start(now);
          stopNodes.push(osc);
        });

        masterGain.gain.linearRampToValueAtTime(0.28, now + 0.012);
        masterGain.gain.exponentialRampToValueAtTime(0.16, now + 0.6);
        break;
      }
    }

    this.activeKeyboardVoices.set(midiOffset, {
      stopNodes,
      gain: masterGain,
      instrument,
    });
  }

  public stopKeyboardNote(midiOffset: number, sustainPedal: boolean, customRelease?: number) {
    const voice = this.activeKeyboardVoices.get(midiOffset);
    if (!voice) return;
    this.activeKeyboardVoices.delete(midiOffset);

    if (voice.releaseTimer !== undefined) {
      window.clearTimeout(voice.releaseTimer);
    }

    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const isWindOrBowed =
      voice.instrument === 'harmonium' ||
      voice.instrument === 'violin' ||
      voice.instrument === 'flute';

    const releaseSec =
      customRelease ??
      (sustainPedal ? (isWindOrBowed ? 0.65 : 1.45) : isWindOrBowed ? 0.14 : 0.12);

    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);
    } catch {
      // ignore if context closed
    }

    const stopAt = now + releaseSec + 0.05;
    voice.stopNodes.forEach((node) => {
      try {
        node.stop(stopAt);
      } catch {
        // already stopped
      }
    });
  }

  public stopAllKeyboardNotes() {
    const keys = Array.from(this.activeKeyboardVoices.keys());
    keys.forEach((midiOffset) => this.stopKeyboardNote(midiOffset, false, 0.06));
  }

  // --- SWARA TONE ---
  public playSwaraTone(freq: number, dur = 1.4) {
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  // --- RAAG SEQUENCE PLAYBACK ---
  public stopRaagPlayback() {
    this.raagPlaybackTimers.forEach((id) => window.clearTimeout(id));
    this.raagPlaybackTimers = [];

    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.raagActiveGains.forEach((g) => {
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        } catch {
          // ignore already finished nodes
        }
      });
      this.raagActiveSources.forEach((src) => {
        try {
          src.stop(now + 0.08);
        } catch {
          // ignore already stopped nodes
        }
      });
    }
    this.raagActiveGains = [];
    this.raagActiveSources = [];
  }

  private scheduleRaagNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    dur: number,
    voice: 'bansuri' | 'harmonium' | 'sitar' | 'violin'
  ) {
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startTime);
    masterGain.connect(ctx.destination);
    this.raagActiveGains.push(masterGain);

    const stopAt = startTime + dur + 0.06;

    if (voice === 'harmonium') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2800, freq * 4.8), startTime);
      filter.Q.setValueAtTime(1.6, startTime);
      filter.connect(masterGain);

      const reeds: Array<{ detune: number; mult: number; type: OscillatorType; amp: number }> = [
        { detune: -4.5, mult: 1, type: 'sawtooth', amp: 0.3 },
        { detune: 4.5, mult: 1, type: 'sawtooth', amp: 0.3 },
        { detune: 0, mult: 2, type: 'triangle', amp: 0.14 },
        { detune: -2, mult: 0.5, type: 'triangle', amp: 0.1 },
      ];
      reeds.forEach((r) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = r.type;
        osc.frequency.setValueAtTime(freq * r.mult, startTime);
        osc.detune.setValueAtTime(r.detune, startTime);
        pg.gain.setValueAtTime(r.amp, startTime);
        osc.connect(pg);
        pg.connect(filter);
        osc.start(startTime);
        osc.stop(stopAt);
        this.raagActiveSources.push(osc);
      });

      masterGain.gain.linearRampToValueAtTime(0.22, startTime + 0.07);
      masterGain.gain.setValueAtTime(0.2, startTime + Math.max(0.08, dur - 0.18));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
      return;
    }

    if (voice === 'sitar') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(3200, freq * 3.1), startTime);
      bp.Q.setValueAtTime(1.2, startTime);
      bp.connect(masterGain);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, startTime);
      lp.frequency.exponentialRampToValueAtTime(Math.max(800, freq * 1.8), startTime + dur);
      lp.connect(masterGain);

      const partials: Array<{ mult: number; amp: number; type: OscillatorType; bend: number }> = [
        { mult: 1.0, amp: 0.42, type: 'sawtooth', bend: 0.975 },
        { mult: 2.003, amp: 0.22, type: 'sawtooth', bend: 0.99 },
        { mult: 3.008, amp: 0.12, type: 'triangle', bend: 1.0 },
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult * p.bend, startTime);
        osc.frequency.exponentialRampToValueAtTime(freq * p.mult, startTime + 0.075);
        pg.gain.setValueAtTime(p.amp, startTime);
        osc.connect(pg);
        pg.connect(bp);
        pg.connect(lp);
        osc.start(startTime);
        osc.stop(stopAt);
        this.raagActiveSources.push(osc);
      });

      this.triggerSkinNoise(ctx, startTime, 0.02, 0.09, 3000, 2.4, 'bandpass');

      masterGain.gain.linearRampToValueAtTime(0.24, startTime + 0.015);
      masterGain.gain.exponentialRampToValueAtTime(0.08, startTime + dur * 0.65);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
      return;
    }

    if (voice === 'violin') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(3200, freq * 4.2), startTime);
      lp.Q.setValueAtTime(1.1, startTime);
      lp.connect(masterGain);

      const body = ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.setValueAtTime(520, startTime);
      body.gain.setValueAtTime(3.2, startTime);
      body.Q.setValueAtTime(1.1, startTime);
      body.connect(lp);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.3, startTime);
      lfoGain.gain.setValueAtTime(0, startTime);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.008, startTime + Math.min(0.4, dur * 0.5));
      lfo.connect(lfoGain);
      lfo.start(startTime);
      lfo.stop(stopAt);
      this.raagActiveSources.push(lfo);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq, startTime);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);
      g1.gain.setValueAtTime(0.42, startTime);
      g2.gain.setValueAtTime(0.3, startTime);
      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(body);
      g2.connect(body);
      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      this.raagActiveSources.push(osc1, osc2);

      masterGain.gain.linearRampToValueAtTime(0.22, startTime + 0.14);
      masterGain.gain.setValueAtTime(0.2, startTime + Math.max(0.15, dur - 0.2));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
      return;
    }

    // Default: expressive warm Bansuri (bamboo flute)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(3600, freq * 3.4), startTime);
    lp.connect(masterGain);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.8, startTime);
    lfoGain.gain.setValueAtTime(0, startTime);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0065, startTime + Math.min(0.36, dur * 0.5));
    lfo.connect(lfoGain);
    lfo.start(startTime);
    lfo.stop(stopAt);
    this.raagActiveSources.push(lfo);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    // Gentle subtle breath slide into pitch
    osc1.frequency.setValueAtTime(freq * 0.992, startTime);
    osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.06);
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    lfoGain.connect(osc1.frequency);
    g1.gain.setValueAtTime(0.84, startTime);
    g2.gain.setValueAtTime(0.12, startTime);
    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(lp);
    g2.connect(lp);
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    this.raagActiveSources.push(osc1, osc2);

    // Soft bamboo breath transient
    const breath = ctx.createBufferSource();
    breath.buffer = this.getNoiseBuffer(ctx);
    breath.loop = true;
    const bFilter = ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(Math.min(3200, freq * 2.4), startTime);
    bFilter.Q.setValueAtTime(2.6, startTime);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.0001, startTime);
    bGain.gain.linearRampToValueAtTime(0.04, startTime + 0.06);
    bGain.gain.exponentialRampToValueAtTime(0.01, startTime + Math.min(0.28, dur * 0.45));
    bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    breath.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(masterGain);
    breath.start(startTime);
    breath.stop(stopAt);
    this.raagActiveSources.push(breath);

    masterGain.gain.linearRampToValueAtTime(0.28, startTime + 0.09);
    masterGain.gain.setValueAtTime(0.24, startTime + Math.max(0.1, dur - 0.22));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
  }

  public playRaagSequence(
    scale: ScaleKey,
    raag: Pick<RaagDef, 'arohan' | 'avrohan' | 'chalan' | 'semis'>,
    onProgress?: (phase: 'Arohan' | 'Avrohan' | 'Chalan', swaraLabel: string, index: number, total: number) => void,
    onDone?: () => void,
    voice: 'bansuri' | 'harmonium' | 'sitar' | 'violin' = 'bansuri'
  ) {
    this.stopRaagPlayback();
    const ctx = this.getCtx();
    const base = SCALE_FREQS[scale] ?? 138.59;

    const aro = parseRaagNotation(raag.arohan, 'Arohan');
    const avr = parseRaagNotation(raag.avrohan, 'Avrohan');
    const chalan = parseRaagNotation(raag.chalan, 'Chalan');

    const steps: Array<{
      semi: number;
      label: string;
      phase: 'Arohan' | 'Avrohan' | 'Chalan';
      gapAfterMs: number;
      durSec: number;
    }> = [];
    const noteStepMs = 760;

    const pushSection = (
      notes: ReturnType<typeof parseRaagNotation>,
      phase: 'Arohan' | 'Avrohan' | 'Chalan',
      isFinalSection: boolean
    ) => {
      notes.forEach((note, i) => {
        const isLastInSection = i === notes.length - 1;
        const extraPause = isLastInSection && !isFinalSection
          ? 380
          : note.phraseBreakAfter
          ? 240
          : 0;
        steps.push({
          semi: note.semi,
          label: note.label,
          phase,
          gapAfterMs: isLastInSection && isFinalSection ? 1350 : noteStepMs + extraPause,
          durSec: isLastInSection && isFinalSection
            ? 1.35
            : isLastInSection || note.phraseBreakAfter
            ? 1.0
            : 0.84,
        });
      });
    };

    pushSection(aro, 'Arohan', false);
    pushSection(avr, 'Avrohan', false);
    pushSection(chalan, 'Chalan', true);

    if (steps.length === 0) {
      onDone?.();
      return;
    }

    const now = ctx.currentTime + 0.03;
    let offsetMs = 0;

    steps.forEach((step, idx) => {
      const startTime = now + offsetMs / 1000;
      const freq = base * Math.pow(2, step.semi / 12) * (scale.endsWith('4') ? 1 : 2);
      this.scheduleRaagNote(ctx, freq, startTime, step.durSec, voice);

      const triggerMs = offsetMs;
      const tId = window.setTimeout(() => {
        onProgress?.(step.phase, step.label, idx + 1, steps.length);
      }, triggerMs);
      this.raagPlaybackTimers.push(tId);

      offsetMs += step.gapAfterMs;
    });

    const endId = window.setTimeout(() => {
      this.raagPlaybackTimers = [];
      this.raagActiveGains = [];
      this.raagActiveSources = [];
      onDone?.();
    }, offsetMs + 100);
    this.raagPlaybackTimers.push(endId);
  }

  // --- PITCH DETECTION ---
  public getSampleRate(): number {
    return this.getCtx().sampleRate;
  }

  public createMicAnalyser(stream: MediaStream): AnalyserNode {
    const ctx = this.getCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(analyser);
    return analyser;
  }

  public autoCorrelate(buf: Float32Array, sampleRate: number): number {
    let size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return -1;

    let r1 = 0;
    let r2 = size - 1;
    const thres = 0.2;
    for (let i = 0; i < size / 2; i++) {
      if (Math.abs(buf[i]) < thres) {
        r1 = i;
        break;
      }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs(buf[size - i]) < thres) {
        r2 = size - i;
        break;
      }
    }
    const sliced = buf.slice(r1, r2);
    size = sliced.length;
    if (size < 8) return -1;

    const c = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      let sum = 0;
      for (let j = 0; j < size - i; j++) {
        sum += sliced[j] * sliced[j + i];
      }
      c[i] = sum;
    }

    let d = 0;
    while (d < size - 1 && c[d] > c[d + 1]) d++;
    let maxval = -1;
    let maxpos = -1;
    for (let i = d; i < size; i++) {
      if (c[i] > maxval) {
        maxval = c[i];
        maxpos = i;
      }
    }
    if (maxpos <= 0) return -1;
    return sampleRate / maxpos;
  }

  public detectSwaraFromFreq(detectedFreq: number, scale: ScaleKey) {
    const base = SCALE_FREQS[scale] ?? 138.59;
    let ratio = detectedFreq / base;
    while (ratio < 1) ratio *= 2;
    while (ratio >= 2) ratio /= 2;
    const semisFloat = 12 * Math.log2(ratio);
    const roundedSemi = Math.round(semisFloat) % 12;
    const cents = Math.round((semisFloat - Math.round(semisFloat)) * 100);
    return {
      swara: SWARAS[roundedSemi],
      semi: roundedSemi,
      cents,
      freq: detectedFreq,
    };
  }
}

export const audioEngine = new SwarAudioEngine();
