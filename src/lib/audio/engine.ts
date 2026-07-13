/**
 * Monument-style generative audio. One shared Web Audio graph drives a quiet
 * ambient score (slow chord pad + sparse pentatonic bells through a soft echo)
 * plus the three gameplay sounds: select, move, capture. Everything is
 * synthesized at runtime — no audio assets to load or license.
 *
 * Browsers only allow sound after a user gesture, so nothing is built until
 * `unlock()` is called from inside one (a click/tap). The whole engine is a
 * module singleton; React reads the on/off switch via subscribe/isEnabled
 * (useSyncExternalStore-shaped).
 */

const STORAGE_KEY = "cc:sound";

/** A-major pentatonic — consonant over both chords the pad drifts between. */
const BELL_SCALE = [220, 329.63, 440, 493.88, 554.37, 659.25, 739.99, 880];

/** Pad chord roots the score slowly alternates between: A → F#m → A … */
const PAD_CHORDS: [number, number, number][] = [
  [110, 110.7, 164.81], // A2 (detuned pair) + E3
  [92.5, 93.1, 138.59], // F#2 + C#3
];

class MonumentAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private echoSend: GainNode | null = null;

  private padOscs: OscillatorNode[] = [];
  private padChord = 0;
  private bellTimer: ReturnType<typeof setTimeout> | null = null;
  private padTimer: ReturnType<typeof setInterval> | null = null;
  private musicOn = false;

  private enabled = true;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== "undefined") {
      this.enabled = localStorage.getItem(STORAGE_KEY) !== "off";
    }
  }

  // --- React-facing switch (useSyncExternalStore-compatible) ---------------

  isEnabled = (): boolean => this.enabled;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  /** Flip sound on/off. Call from a click handler so the context can start. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    if (on) {
      this.unlock();
    } else {
      this.stopMusic();
    }
    this.listeners.forEach((fn) => fn());
  }

  /**
   * Build/resume the audio graph and start the ambient score. Safe to call
   * repeatedly; only does real work inside a user gesture the first time.
   */
  unlock(): void {
    if (!this.enabled || typeof window === "undefined") return;
    const ctx = this.ensure();
    if (ctx.state === "suspended") void ctx.resume();
    this.startMusic();
  }

  // --- Gameplay sounds ------------------------------------------------------

  /** Picking a piece up: a single soft high tick. */
  select(): void {
    if (!this.ready()) return;
    this.chime(880, 0.07, 0.3, 0, "triangle");
  }

  /** Setting a piece down: a low wooden tap with a faint ring. */
  move(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus!);
    osc.start(t);
    osc.stop(t + 0.25);
    this.chime(440, 0.035, 0.7, 0.01);
  }

  /** A capture: two bells falling a fifth — gentle, but unmistakable. */
  capture(): void {
    if (!this.ready()) return;
    this.chime(659.25, 0.11, 0.8, 0);
    this.chime(440, 0.09, 1.0, 0.1);
  }

  // --- Internals ------------------------------------------------------------

  /** SFX gate: engine on and graph already built (i.e. a gesture happened). */
  private ready(): boolean {
    if (!this.enabled || typeof window === "undefined") return false;
    // Gameplay sounds fire from clicks, so unlocking here always succeeds.
    this.unlock();
    return this.ctx !== null;
  }

  private ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext();

    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.5;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.7;
    this.sfxBus.connect(this.master);

    // Soft feedback echo shared by bells and sfx — the "big empty monument".
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 1600;
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.5;
    delay.connect(echoOut);
    echoOut.connect(this.master);
    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 1;
    this.echoSend.connect(delay);

    this.ctx = ctx;
    return ctx;
  }

  /**
   * One struck bell: fundamental + quiet 3rd partial, fast attack, long
   * exponential decay, randomly placed in the stereo field, echo send.
   */
  private chime(
    freq: number,
    gain: number,
    dur: number,
    when: number,
    type: OscillatorType = "sine",
    dest: GainNode | null = this.sfxBus
  ): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.1;
    pan.connect(dest ?? this.master!);
    const send = ctx.createGain();
    send.gain.value = 0.35;
    pan.connect(send);
    send.connect(this.echoSend!);

    for (const [mult, mix] of [
      [1, 1],
      [3.01, 0.18],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * mix, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private startMusic(): void {
    if (this.musicOn || !this.ctx) return;
    this.musicOn = true;
    const ctx = this.ctx;

    // Chord pad: two detuned triangles + a sine fifth under a slow-breathing
    // lowpass. Fades in over ~5s so joining a room never startles.
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    padGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 5);
    padGain.connect(this.musicBus!);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 0.5;
    filter.connect(padGain);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.padOscs = PAD_CHORDS[0].map((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? "triangle" : "sine";
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    // Drift to the other chord every ~22s with a long glide.
    this.padTimer = setInterval(() => {
      this.padChord = 1 - this.padChord;
      const target = PAD_CHORDS[this.padChord];
      this.padOscs.forEach((osc, i) => {
        osc.frequency.cancelScheduledValues(ctx.currentTime);
        osc.frequency.setValueAtTime(osc.frequency.value, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(target[i], ctx.currentTime + 6);
      });
    }, 22_000);

    // Sparse bells wandering the pentatonic scale, biased toward low notes.
    const loop = () => {
      if (!this.musicOn) return;
      const idx = Math.floor(
        Math.pow(Math.random(), 1.6) * BELL_SCALE.length
      );
      this.chime(
        BELL_SCALE[idx],
        0.04 + Math.random() * 0.045,
        2.5 + Math.random() * 1.5,
        0,
        "sine",
        this.musicBus
      );
      this.bellTimer = setTimeout(loop, 2200 + Math.random() * 4300);
    };
    this.bellTimer = setTimeout(loop, 1200);
  }

  private stopMusic(): void {
    if (!this.musicOn) return;
    this.musicOn = false;
    if (this.bellTimer) clearTimeout(this.bellTimer);
    if (this.padTimer) clearInterval(this.padTimer);
    this.bellTimer = null;
    this.padTimer = null;
    this.padOscs.forEach((osc) => osc.stop());
    this.padOscs = [];
    // The pad's downstream nodes are garbage-collected once sources stop.
  }
}

/** Process-wide singleton — import and call, no setup. */
export const audio = new MonumentAudio();
