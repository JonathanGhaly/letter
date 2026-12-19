// Procedural Web Audio API romantic ambient soundtrack.
// Generates lush warm string-pad swells and delicate felt-piano arpeggios
// through a stereo hall reverb and gentle delay, with zero external assets.

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ChordVoicing {
  bass: number;
  pad: readonly number[];
  melody: readonly number[];
}

// Warm, tender progression inspired by cinematic felt-piano film scores (key of F major)
const PROGRESSION: readonly ChordVoicing[] = [
  // Fmaj9
  { bass: 41, pad: [53, 57, 60, 64, 67], melody: [69, 72, 76, 79, 81] },
  // Cmaj7/E
  { bass: 40, pad: [52, 55, 59, 64, 67], melody: [71, 72, 76, 79, 83] },
  // Dm9
  { bass: 38, pad: [50, 57, 60, 64, 69], melody: [69, 72, 74, 76, 81] },
  // Bbmaj7
  { bass: 46, pad: [50, 53, 57, 62, 65], melody: [69, 72, 74, 77, 81] },
  // Gm9
  { bass: 43, pad: [50, 55, 58, 62, 69], melody: [69, 70, 74, 77, 81] },
  // Am7
  { bass: 45, pad: [52, 55, 60, 64, 67], melody: [72, 74, 76, 79, 84] },
  // Bbmaj9
  { bass: 46, pad: [53, 57, 60, 62, 69], melody: [69, 72, 74, 77, 81] },
  // C9sus4
  { bass: 48, pad: [53, 55, 60, 62, 67], melody: [70, 72, 74, 77, 79] },
];

const CHORD_DURATION_SEC = 7.2;

export class RomanticAmbientPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padBus: GainNode | null = null;
  private keysBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private chordTimer: number | null = null;
  private melodyTimers: number[] = [];
  private activeOscillators = new Set<OscillatorNode>();

  private chordIndex = 0;
  private isPlaying = false;
  private volume = 0.65;

  public get playing(): boolean {
    return this.isPlaying;
  }

  public get currentVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Gentle mastering compressor to keep swells silky and prevent clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.04;
    compressor.release.value = 0.25;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // Warm hall convolution reverb
    const reverb = ctx.createConvolver();
    reverb.buffer = this.createHallImpulse(ctx, 3.4, 2.6);
    const reverbTone = ctx.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.value = 2800;
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.55;
    reverb.connect(reverbTone);
    reverbTone.connect(reverbGain);
    reverbGain.connect(compressor);

    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.72;
    reverbSend.connect(reverb);
    this.reverbSend = reverbSend;

    // Soft stereo-style dotted delay for delicate echoed piano reflections
    const delayLeft = ctx.createDelay(2.0);
    delayLeft.delayTime.value = 0.42;
    const delayRight = ctx.createDelay(2.0);
    delayRight.delayTime.value = 0.63;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1650;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const delayOut = ctx.createGain();
    delayOut.gain.value = 0.24;

    const panLeft = this.createPanner(ctx, -0.45);
    const panRight = this.createPanner(ctx, 0.45);

    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.55;
    delaySend.connect(delayFilter);
    delayFilter.connect(delayLeft);
    delayLeft.connect(delayRight);
    delayRight.connect(feedback);
    feedback.connect(delayFilter);

    delayLeft.connect(panLeft);
    delayRight.connect(panRight);
    panLeft.connect(delayOut);
    panRight.connect(delayOut);
    delayOut.connect(compressor);
    delayOut.connect(reverb);
    this.delaySend = delaySend;

    // Pad bus with breathing low-pass filter
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 540;
    padFilter.Q.value = 0.65;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.085;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 175;
    lfo.connect(lfoDepth);
    lfoDepth.connect(padFilter.frequency);
    lfo.start();
    this.lfo = lfo;

    const padBus = ctx.createGain();
    padBus.gain.value = 0.34;
    padBus.connect(padFilter);
    padFilter.connect(compressor);
    padFilter.connect(reverbSend);
    this.padBus = padBus;

    // Soft felt-piano / chime bus
    const keysBus = ctx.createGain();
    keysBus.gain.value = 0.5;
    keysBus.connect(compressor);
    keysBus.connect(reverbSend);
    keysBus.connect(delaySend);
    this.keysBus = keysBus;

    return ctx;
  }

  private createPanner(ctx: AudioContext, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      return p;
    }
    const g = ctx.createGain();
    return g;
  }

  private createHallImpulse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Soft initial pre-delay swell + exponential tail
        const attack = Math.min(1, i / (ctx.sampleRate * 0.035));
        const env = attack * Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Mild one-pole smoothing for silky dark-hall warmth
        prev = prev * 0.58 + white * 0.42;
        data[i] = prev * env;
      }
    }
    return buffer;
  }

  private trackOsc(osc: OscillatorNode): void {
    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
    };
  }

  private triggerChord(chord: ChordVoicing): void {
    const ctx = this.ctx;
    const padBus = this.padBus;
    if (!ctx || !padBus || !this.isPlaying) return;

    const now = ctx.currentTime;
    const attack = 2.1;
    const hold = CHORD_DURATION_SEC - 0.8;
    const release = 3.1;
    const total = attack + hold + release;

    // Subtle warm bass root anchor
    const bassOsc = ctx.createOscillator();
    bassOsc.type = 'sine';
    bassOsc.frequency.value = midiToFreq(chord.bass);
    const bassGain = ctx.createGain();
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.24, now + 1.8);
    bassGain.gain.setValueAtTime(0.24, now + attack + hold * 0.65);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + total);
    bassOsc.connect(bassGain);
    bassGain.connect(padBus);
    bassOsc.start(now);
    bassOsc.stop(now + total + 0.05);
    this.trackOsc(bassOsc);

    // Lush detuned pad tones
    chord.pad.forEach((midi, idx) => {
      const freq = midiToFreq(midi);
      const detunes = idx % 2 === 0 ? [-5.5, 5.5] : [-3.5, 3.8];
      const panVal = (idx / Math.max(1, chord.pad.length - 1) - 0.5) * 0.9;
      const panner = this.createPanner(ctx, panVal);
      panner.connect(padBus);

      const noteGain = ctx.createGain();
      const peak = 0.095 / Math.sqrt(chord.pad.length);
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(peak, now + attack + idx * 0.08);
      noteGain.gain.setValueAtTime(peak * 0.92, now + attack + hold * 0.65);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + total);
      noteGain.connect(panner);

      detunes.forEach((cents, dIdx) => {
        const osc = ctx.createOscillator();
        osc.type = dIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(noteGain);
        osc.start(now);
        osc.stop(now + total + 0.05);
        this.trackOsc(osc);
      });
    });

    // Tender felt-piano / harp-like arpeggio accents over the chord
    const patternCount = 4 + (this.chordIndex % 2);
    for (let i = 0; i < patternCount; i++) {
      const offsetMs = (0.45 + i * 1.42 + (Math.random() - 0.5) * 0.22) * 1000;
      const midi = chord.melody[(i + this.chordIndex) % chord.melody.length];
      const timerId = window.setTimeout(() => {
        if (!this.isPlaying) return;
        this.triggerFeltNote(midi, 0.72 + Math.random() * 0.28);
      }, offsetMs);
      this.melodyTimers.push(timerId);
    }

    // Occasional delicate high octave shimmer
    if (this.chordIndex % 2 === 1) {
      const shimmerMidi = chord.melody[chord.melody.length - 1] + 12;
      const shimmerTimer = window.setTimeout(() => {
        if (!this.isPlaying) return;
        this.triggerFeltNote(shimmerMidi, 0.34);
      }, 3600);
      this.melodyTimers.push(shimmerTimer);
    }
  }

  private triggerFeltNote(midi: number, velocity: number): void {
    const ctx = this.ctx;
    const keysBus = this.keysBus;
    if (!ctx || !keysBus) return;

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const duration = 3.2;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450 * velocity + 450, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + duration);

    const env = ctx.createGain();
    const peak = 0.085 * velocity;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.028);
    env.gain.exponentialRampToValueAtTime(peak * 0.35, now + 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const panner = this.createPanner(ctx, (Math.random() - 0.5) * 0.72);
    filter.connect(env);
    env.connect(panner);
    panner.connect(keysBus);

    // Fundamental (warm triangle) + gentle second harmonic (soft sine)
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = freq;
    osc1.connect(filter);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.18;
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
    this.trackOsc(osc1);
    this.trackOsc(osc2);
  }

  private clearScheduled(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    this.melodyTimers.forEach((id) => window.clearTimeout(id));
    this.melodyTimers = [];
  }

  public async play(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.isPlaying) return;
    this.isPlaying = true;

    const now = ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 1.35);
    }

    this.triggerChord(PROGRESSION[this.chordIndex]);
    this.chordIndex = (this.chordIndex + 1) % PROGRESSION.length;

    this.chordTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerChord(PROGRESSION[this.chordIndex]);
      this.chordIndex = (this.chordIndex + 1) % PROGRESSION.length;
    }, CHORD_DURATION_SEC * 1000);
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.clearScheduled();

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.55);
    }
  }

  public setVolume(next: number): void {
    this.volume = Math.min(1, Math.max(0, next));
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume), now, 0.08);
    }
  }

  public dispose(): void {
    this.isPlaying = false;
    this.clearScheduled();

    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Already stopped
      }
    });
    this.activeOscillators.clear();

    if (this.lfo) {
      try {
        this.lfo.stop();
      } catch {
        // Already stopped
      }
      this.lfo = null;
    }

    if (this.ctx) {
      this.ctx.close().catch(() => {
        // Ignore close errors during teardown
      });
      this.ctx = null;
    }
    this.masterGain = null;
    this.padBus = null;
    this.keysBus = null;
    this.reverbSend = null;
    this.delaySend = null;
  }
}
