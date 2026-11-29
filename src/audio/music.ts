/**
 * Procedural music (SPEC §10.10): seven tracks synthesised live with WebAudio, one for the town and one for each band of
 * five depths, each spookier than the last. A track is a chord progression (one chord per bar) and a `bar` function
 * that schedules that bar's notes on the instruments below. Its motifs come from a random source seeded by the bar's
 * place in a 16-bar cycle, so phrases repeat and come back like a written tune; ambient effects (whispers, swells)
 * use a fresh random source, so they never repeat exactly. Bars are scheduled about a second and a half ahead on the
 * audio clock; changing track crossfades over a few seconds.
 */
import { mulberry32, type Rng } from '../core/rng';
import { Snd, type Graph } from './sound';

export type TrackId = 'town' | 'cathedral' | 'catacombs' | 'dens' | 'lair' | 'abyss' | 'heart';

/** The dungeon tracks in order: depths 1–5, 6–10, 11–15, 16–20 (one per level theme, SPEC §12.4), 21–25, and 26 and deeper. */
const BANDS: readonly TrackId[] = ['cathedral', 'catacombs', 'dens', 'lair', 'abyss', 'heart'];

/** The track for a depth (0: the town). */
export const trackForDepth = (depth: number): TrackId => (depth <= 0 ? 'town' : BANDS[Math.min(BANDS.length - 1, Math.floor((depth - 1) / 5))]);

const hz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/* ---------- instruments ---------- */

interface Out { pan?: number; send?: number }

/** Synthesised instruments, scheduled at audio-clock times into one track's dry and hall buses. */
class Voices {
  constructor(private c: AudioContext, private dry: AudioNode, private wet: AudioNode, private nb: AudioBuffer) {}

  /** Connects a voice to the track, panned, with a send to the hall. */
  private out(n: AudioNode, { pan = 0, send = .5 }: Out): void {
    if (pan) { const p = this.c.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(this.dry);
    if (send > 0) { const s = this.c.createGain(); s.gain.value = send; n.connect(s); s.connect(this.wet); }
  }

  /** A gain that rises to `peak` over `a`, holds for `hold` and dies away over about `rel`. */
  private env(t: number, a: number, peak: number, hold: number, rel: number): GainNode {
    const g = this.c.createGain(), p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setValueAtTime(peak, t + a + hold);
    p.setTargetAtTime(0, t + a + hold, rel / 4);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, detune = 0): OscillatorNode {
    const o = this.c.createOscillator();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    o.connect(to); o.start(t); o.stop(end);
    return o;
  }

  private noise(t: number, end: number, to: AudioNode): void {
    const s = this.c.createBufferSource();
    s.buffer = this.nb; s.loop = true;
    s.connect(to); s.start(t, Math.random() * 1.5); s.stop(end);
  }

  private filter(type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode {
    const b = this.c.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to);
    return b;
  }

  /** Sustained chord: two detuned oscillators per note through a low-pass, which can sweep from `cut` to `cut2`. */
  pad(t: number, notes: number[], dur: number, o: Out & { wave?: OscillatorType; cut?: number; cut2?: number; vel?: number; a?: number; rel?: number; det?: number } = {}): void {
    const { wave = 'sawtooth', cut = 900, vel = .03, a = 1.5, rel = 2.5, det = 9 } = o;
    const g = this.env(t, a, vel, Math.max(0, dur - a), rel), end = t + dur + rel * 1.6;
    const f = this.filter('lowpass', cut, .7, g);
    if (o.cut2) { f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(o.cut2, t + dur); }
    for (const m of notes) for (const d of [-det, det]) this.osc(wave, hz(m), t, end, f, d);
    this.out(g, o);
  }

  /** Plucked string (lute, harp): a bright attack that darkens as it decays. */
  pluck(t: number, m: number, o: Out & { vel?: number; decay?: number; wave?: OscillatorType; bright?: number } = {}): void {
    const { vel = .08, decay = 1.2, wave = 'triangle', bright = 3000 } = o;
    const g = this.env(t, .004, vel, 0, decay), end = t + decay * 1.6;
    const f = this.filter('lowpass', bright, 1, g);
    f.frequency.setTargetAtTime(Math.min(bright, hz(m) * 2), t, decay / 5);
    this.osc(wave, hz(m), t, end, f);
    this.out(g, o);
  }

  /** Wooden flute: a soft sine with a breathy attack and vibrato that comes in after the note starts. */
  flute(t: number, m: number, dur: number, o: Out & { vel?: number } = {}): void {
    const { vel = .05 } = o, end = t + dur + .8;
    const g = this.env(t, .07, vel, Math.max(0, dur - .07), .25);
    const v = this.osc('sine', hz(m), t, end, g);
    this.osc('triangle', hz(m) * 2, t, end, this.levelInto(.12, g));
    const lfo = this.c.createOscillator(), depth = this.c.createGain();
    lfo.frequency.value = 5.2; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(hz(m) * .006, t + .4);
    lfo.connect(depth); depth.connect(v.frequency); lfo.start(t); lfo.stop(end);
    const breath = this.env(t, .02, vel * .5, 0, .18);
    this.noise(t, t + .4, this.filter('bandpass', hz(m) * 2, 3, breath));
    breath.connect(g);
    this.out(g, o);
  }

  private levelInto(level: number, to: AudioNode): GainNode {
    const g = this.c.createGain(); g.gain.value = level; g.connect(to);
    return g;
  }

  /** Bell, music box or gong: inharmonic partials, the higher ones dying first; `det` puts it out of tune (cents). */
  bell(t: number, m: number, o: Out & { vel?: number; decay?: number; det?: number } = {}): void {
    const { vel = .05, decay = 4, det = 0 } = o, sum = this.c.createGain();
    [[1, 1], [2.01, .5], [2.76, .32], [4.07, .18], [5.43, .1]].forEach(([r, amp], i) => {
      const d = decay / (1 + i * .7), g = this.env(t, .002, vel * amp, 0, d);
      g.connect(sum);
      this.osc('sine', hz(m) * r, t, t + d * 1.6, g, det);
    });
    this.out(sum, o);
  }

  /** Low string or plucked bass: a triangle over a sine an octave down, kept dark. */
  bass(t: number, m: number, dur: number, o: Out & { vel?: number; wave?: OscillatorType; cut?: number; rel?: number } = {}): void {
    const { vel = .1, wave = 'triangle', cut = 420, rel = .5 } = o;
    const g = this.env(t, .03, vel, Math.max(0, dur - .03), rel), end = t + dur + rel * 1.6;
    const f = this.filter('lowpass', cut, .8, g);
    this.osc(wave, hz(m), t, end, f);
    this.osc('sine', hz(m - 12), t, end, this.levelInto(.6, f));
    this.out(g, { send: .2, ...o });
  }

  /** Wordless choir: sawtooths with a slow shared vibrato through the formants of an "ah" or "oo". */
  choir(t: number, notes: number[], dur: number, o: Out & { vel?: number; a?: number; rel?: number; vowel?: 'ah' | 'oo' } = {}): void {
    const { vel = .03, a = 2, rel = 3, vowel = 'ah' } = o, end = t + dur + rel * 1.6;
    const g = this.env(t, a, vel, Math.max(0, dur - a), rel), src = this.c.createGain();
    for (const [f, q, l] of vowel === 'ah' ? [[700, 6, 1], [1150, 8, .6], [2600, 10, .25]] : [[320, 6, 1], [800, 8, .5], [2300, 10, .15]]) src.connect(this.filter('bandpass', f, q, this.levelInto(l, g)));
    const lfo = this.c.createOscillator(), depth = this.c.createGain();
    lfo.frequency.value = 4.6; depth.gain.value = 9;
    lfo.connect(depth); lfo.start(t); lfo.stop(end);
    for (const m of notes) for (const d of [-7, 6]) depth.connect(this.osc('sawtooth', hz(m), t, end, src, d).detune);
    this.out(g, { send: .9, ...o });
  }

  /** Drum: a falling sine (frame drum, heartbeat, distant boom), with a skin slap when `slap` is set. */
  drum(t: number, o: Out & { vel?: number; f0?: number; f1?: number; decay?: number; slap?: number } = {}): void {
    const { vel = .2, f0 = 110, f1 = 42, decay = .6, slap = 0 } = o;
    const g = this.env(t, .003, vel, 0, decay);
    const s = this.osc('sine', f0, t, t + decay * 1.6, g);
    s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + decay * .5);
    if (slap) { const n = this.env(t, .002, slap, 0, .08); this.noise(t, t + .2, this.filter('bandpass', 1500, 1.2, n)); n.connect(g); }
    this.out(g, { send: .3, ...o });
  }

  /** A swell of air rising in pitch and loudness, then cut off (a reversed cymbal, a breath drawn in the dark). */
  swell(t: number, dur: number, o: Out & { vel?: number; f0?: number; f1?: number } = {}): void {
    const { vel = .04, f0 = 200, f1 = 1800 } = o, g = this.c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + dur); g.gain.setTargetAtTime(0, t + dur, .08);
    const f = this.filter('bandpass', f0, 4, g);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.noise(t, t + dur + .5, f);
    this.out(g, { send: .9, ...o });
  }

  /** Whispering: a few short breathy syllables through random vowel formants. */
  whisper(t: number, o: Out & { vel?: number } = {}): void {
    const { vel = .025 } = o, g = this.c.createGain();
    g.gain.value = 0;
    let at = t;
    for (let i = 0, n = 3 + Math.floor(Math.random() * 4); i < n; i++) {
      const len = .07 + Math.random() * .16;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel * (.5 + Math.random() * .5), at + len * .3); g.gain.linearRampToValueAtTime(0, at + len);
      at += len + Math.random() * .12;
    }
    const mix = this.c.createGain();
    mix.connect(this.filter('bandpass', 300 + Math.random() * 500, 9, g));
    mix.connect(this.filter('bandpass', 1000 + Math.random() * 1500, 11, this.levelInto(.7, g)));
    mix.connect(this.filter('highpass', 4000, .7, this.levelInto(.25, g)));
    this.noise(t, at + .3, mix);
    this.out(g, { send: 1, ...o });
  }
}

/* ---------- tracks ---------- */

/** One bar being scheduled. */
interface Bar {
  /** Start (audio clock) and beat length, in seconds. */
  t: number; beat: number;
  /** Bar number since the track started, and the root degree of this bar's chord. */
  i: number; chord: number;
  /** Repeats with the 16-bar cycle (motifs). */
  r: Rng;
  /** Never repeats (ambience). */
  rv: Rng;
  /** MIDI note of scale degree `d` (any integer), `oct` octaves up. */
  note(d: number, oct?: number): number;
  /** The chord's triad, `oct` octaves up. */
  triad(oct?: number): number[];
}

interface Track {
  bpm: number; meter: number;
  /** MIDI note of the tonic and the scale (semitones above it). */
  root: number; scale: readonly number[];
  /** Root degree of each bar's chord, cycled. */
  chords: readonly number[];
  /** Hall reverb send of the whole track. */
  hall: number;
  /** Overall level. */
  level: number;
  bar(v: Voices, b: Bar): void;
}

const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const pan = (r: Rng, w = .6): number => (r() * 2 - 1) * w;

/**
 * A melody line over the bar: each rhythm value (in beats) gets a note that steps through the scale from the last,
 * staying within an octave of the chord root, and the bar ends on a chord tone.
 */
function melody(b: Bar, rhythm: readonly number[], oct: number, play: (t: number, m: number, dur: number) => void): void {
  let d = b.chord + pick(b.r, [0, 2, 4]), at = 0;
  rhythm.forEach((len, n) => {
    if (n === rhythm.length - 1) d = b.chord + (d - b.chord > 3 ? 4 : 2);
    play(b.t + at * b.beat, b.note(d, oct), len * b.beat * .92);
    at += len;
    d += pick(b.r, [-2, -1, -1, 1, 1, 2]);
    d = Math.max(b.chord - 1, Math.min(b.chord + 7, d));
  });
}

const TRACKS: Record<TrackId, Track> = {
  /** The town, "Hearth": a lute waltz in D dorian with a wooden flute; warm and unhurried. */
  town: {
    bpm: 84, meter: 3, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, -1, 3, 0, 2, -1, 4, 0], hall: .35, level: 1,
    bar(v, b) {
      v.bass(b.t, b.note(b.chord, -1), b.beat * 1.8, { vel: .09 });
      v.bass(b.t + 2 * b.beat, b.note(b.chord + 4, -1), b.beat * .8, { vel: .05 });
      [0, 2, 4, 7, 4, 2].forEach((d, n) => v.pluck(b.t + n * b.beat / 2, b.note(b.chord + d), { vel: n ? .045 : .06, decay: 1.1, wave: 'sawtooth', bright: 2400, pan: -.25 }));
      v.pad(b.t, b.triad(), b.beat * 3, { wave: 'triangle', cut: 1400, vel: .012, a: .8, rel: 1.5 });
      const phrase = b.i % 16;
      if ((phrase >= 4 && phrase < 8) || phrase >= 12) melody(b, pick(b.r, [[1, 1, 1], [2, 1], [1, .5, .5, 1], [1.5, .5, 1]]), 1, (t, m, dur) => v.flute(t, m, dur, { vel: .045, pan: .2 }));
      v.drum(b.t, { vel: .07, f0: 190, f1: 95, decay: .3, slap: .02 });
      if (b.i % 2) v.drum(b.t + 2 * b.beat, { vel: .035, f0: 210, f1: 120, decay: .2, slap: .015 });
    },
  },
  /** Depths 1–5, "The Cathedral": A minor, harp arpeggios under a low flute; melancholy, still hopeful. */
  cathedral: {
    bpm: 64, meter: 4, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6, 0, 5, 3, 4], hall: .5, level: 1,
    bar(v, b) {
      v.bass(b.t, b.note(b.chord, -1), b.beat * 3.6, { vel: .08, wave: 'sine', rel: 1 });
      v.pad(b.t, b.triad(), b.beat * 4, { cut: 700, vel: .014, a: 1.2 });
      [0, 2, 4, 7, 9, 7, 4, 2].forEach((d, n) => v.pluck(b.t + n * b.beat / 2, b.note(b.chord + d), { vel: .04, decay: 2, bright: 2000, pan: n % 2 ? .3 : -.3, send: .5 }));
      if (b.i % 16 >= 8) melody(b, pick(b.r, [[2, 2], [3, 1], [1, 1, 2], [2, 1, 1]]), 1, (t, m, dur) => v.flute(t, m, dur, { vel: .04, pan: .15 }));
      if (b.i % 4 === 3) v.bell(b.t + 3 * b.beat, b.note(b.chord + 4, 2), { vel: .015, decay: 4, pan: .5 });
    },
  },
  /** Depths 6–10, "The Catacombs": E phrygian; a pulsing bass, cold bells and a distant choir. */
  catacombs: {
    bpm: 56, meter: 4, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, -1, 0, 1, 3, 1], hall: .65, level: 1.35,
    bar(v, b) {
      for (let n = 0; n < 4; n++) v.bass(b.t + n * b.beat, b.note(n === 3 && b.i % 2 ? b.chord + 1 : b.chord, -1), b.beat * .55, { vel: n ? .05 : .07, cut: 320 });
      v.pad(b.t, b.triad(), b.beat * 4, { cut: 500, vel: .016, det: 12, a: 2 });
      for (let n = 0; n < 2; n++) v.bell(b.t + Math.floor(b.r() * 8) * b.beat / 2, b.note(b.chord + pick(b.r, [0, 2, 4, 7]), pick(b.r, [1, 2])), { vel: .022, decay: 5, pan: pan(b.r) });
      if (b.i % 2 === 0) v.drum(b.t, { vel: .16, f0: 80, f1: 38, decay: 1.2 });
      if (b.i % 8 >= 4) v.choir(b.t, b.triad(), b.beat * 4, { vel: .01, vowel: 'oo' });
    },
  },
  /**
   * Depths 11–15, "The Spider Dens": C# harmonic minor; a choir, a heartbeat, and the dry skitter of many legs running
   * across the dark.
   */
  dens: {
    bpm: 50, meter: 4, root: 37, scale: [0, 2, 3, 5, 7, 8, 11], chords: [0, 5, 6, 4, 0, 3, 6, 4], hall: .75, level: 1,
    bar(v, b) {
      v.choir(b.t, b.triad(), b.beat * 4, { vel: .016 });
      v.bass(b.t, b.note(b.chord, -1), b.beat * 3.8, { vel: .07, wave: 'sine', rel: 1.2 });
      if (b.rv() < .45) {
        // a run of tiny muted ticks, like legs on stone, flitting from one side to the other
        const at = b.rv() * 3, side = pan(b.rv, .9), n = 5 + Math.floor(b.rv() * 8);
        for (let k = 0; k < n; k++) v.pluck(b.t + (at + k * .07) * b.beat, b.note(b.chord + pick(b.rv, [0, 1, 2]), 2), { vel: .012, decay: .06, wave: 'square', bright: 1600, pan: side * (1 - k / n * 2), send: .5 });
      }
      v.drum(b.t, { vel: .18, f0: 70, f1: 34, decay: .45 });
      v.drum(b.t + b.beat * .32, { vel: .1, f0: 66, f1: 32, decay: .4 });
      if (b.rv() < .15) v.swell(b.t + b.beat * 2, b.beat * 2, { vel: .03, pan: pan(b.rv) });
    },
  },
  /**
   * Depths 16–20, "The Lich's Lair": B locrian; clusters around the tritone, a far choir, a slow organ, bells bent out
   * of tune, glassy arcane chimes, whispers.
   */
  lair: {
    bpm: 44, meter: 4, root: 35, scale: [0, 1, 3, 5, 6, 8, 10], chords: [0, 0, 4, 1, 0, 0, 1, 4], hall: .85, level: 1.1,
    bar(v, b) {
      const root = b.note(b.chord);
      v.pad(b.t, [root, root + 13, root + 18], b.beat * 4, { cut: 450, vel: .012, det: 15, a: 2.5, rel: 3 });
      if (b.i % 2) v.choir(b.t, [root, b.note(b.chord + 2)], b.beat * 4, { vel: .018, vowel: 'oo', a: 3 });
      v.bass(b.t, b.note(b.chord, -1), b.beat * 2, { vel: .07, wave: 'sine', rel: 1.5 });
      v.bass(b.t + 2 * b.beat, b.note(b.chord, -1) + 6, b.beat * 1.6, { vel: .04, wave: 'sine', rel: 1.5 });
      v.bell(b.t + Math.floor(b.r() * 4) * b.beat, b.note(b.chord + pick(b.r, [0, 1, 4, 6]), 2), { vel: .018, decay: 7, det: (b.rv() - .5) * 60, pan: pan(b.rv, .8) });
      if (b.i % 4 === 2) v.pad(b.t, [root - 12, root, root + 6, root + 13], b.beat * 3.5, { wave: 'square', cut: 800, vel: .007, det: 3, a: .5, rel: 2.5 });
      if (b.rv() < .3) for (let n = 0; n < 3; n++) v.bell(b.t + (b.rv() * 3 + n * .18) * b.beat, b.note(b.chord + pick(b.rv, [0, 2, 4, 6]), 3), { vel: .006, decay: 1.6, pan: pan(b.rv, .9) });
      if (b.i % 4 === 0) v.drum(b.t, { vel: .22, f0: 55, f1: 28, decay: 2.5 });
      if (b.rv() < .25) v.swell(b.t + b.beat * 2, b.beat * 2, { vel: .035, f0: 150, f1: 1200, pan: pan(b.rv) });
      if (b.rv() < .12) v.whisper(b.t + b.rv() * b.beat * 4, { vel: .02, pan: pan(b.rv, .9) });
    },
  },
  /** Depths 21–25, "The Abyss": A octatonic; a moving drone, a low choir, gongs, a slow heartbeat, a broken lullaby. */
  abyss: {
    bpm: 40, meter: 4, root: 33, scale: [0, 1, 3, 4, 6, 7, 9, 10], chords: [0, 4, 0, 1, 0, 4, 2, 1], hall: 1, level: 1.15,
    bar(v, b) {
      const root = b.note(b.chord);
      v.pad(b.t, [root, root + 12, root + 18], b.beat * 4, { cut: 260 + b.r() * 200, cut2: 400 + b.r() * 500, vel: .035, det: 18, a: 3, rel: 4 });
      v.choir(b.t, [root + 12, b.note(b.chord + 2, 1)], b.beat * 4, { vel: .026, vowel: 'oo', a: 3, rel: 4 });
      if (b.i % 2 === 0) v.bell(b.t, b.note(b.chord, 0), { vel: .045, decay: 9, det: -12 });
      v.drum(b.t + b.beat, { vel: .16, f0: 62, f1: 30, decay: .5 });
      v.drum(b.t + b.beat * 1.35, { vel: .09, f0: 60, f1: 30, decay: .45 });
      if (b.i % 8 === 6) [0, 2, 1, 4].forEach((d, n) => v.bell(b.t + (n + 1) * b.beat * .75, b.note(d, 3), { vel: .012, decay: 2, det: -45, pan: .6 }));
      if (b.rv() < .3) v.whisper(b.t + b.rv() * b.beat * 4, { vel: .022, pan: pan(b.rv, .9) });
      if (b.rv() < .25) v.swell(b.t + b.beat * 2, b.beat * 2, { vel: .04, f0: 120, f1: 900, pan: pan(b.rv) });
    },
  },
  /** Depth 26 and deeper, "The Heart of the Dark": a tolling bell, a choir in clusters, a racing heart, many voices. */
  heart: {
    bpm: 36, meter: 4, root: 31, scale: [0, 1, 4, 5, 6, 8, 11], chords: [0, 0, 1, 0, 4, 4, 1, 0], hall: 1.1, level: 1.2,
    bar(v, b) {
      const root = b.note(b.chord);
      v.pad(b.t, [root - 12, root, root + 6], b.beat * 4, { cut: 220, cut2: 480 + b.r() * 300, vel: .03, det: 22, a: 3, rel: 4 });
      v.choir(b.t, [root + 12, root + 13, root + 18], b.beat * 4, { vel: .02, a: 3.5, rel: 4 });
      v.bell(b.t, root, { vel: .05, decay: 8 });
      if (b.i % 4 === 3) v.bell(b.t + 2 * b.beat, root + 6, { vel: .035, decay: 8, pan: -.3 });
      for (const at of [0, 2]) { v.drum(b.t + at * b.beat, { vel: .17, f0: 64, f1: 30, decay: .45 }); v.drum(b.t + (at + .3) * b.beat, { vel: .1, f0: 60, f1: 30, decay: .4 }); }
      if (b.rv() < .45) v.whisper(b.t + b.rv() * b.beat * 4, { vel: .024, pan: pan(b.rv, .9) });
      if (b.rv() < .3) v.swell(b.t + b.beat * 2, b.beat * 2, { vel: .04, f0: 100, f1: 1400, pan: pan(b.rv) });
      if (b.rv() < .08) v.pad(b.t + Math.floor(b.rv() * 4) * b.beat, [root + 24, root + 25, root + 26, root + 27], b.beat * .4, { cut: 2400, vel: .02, a: .02, rel: .8, det: 25 });
    },
  },
};

/* ---------- player ---------- */

/** A playing track: its buses (for the crossfade) and where its next bar goes. */
interface Playing { id: TrackId; gains: GainNode[]; voices: Voices; next: number; bar: number; seed: number }

/** Seconds of audio scheduled ahead, and the crossfade time. */
const AHEAD = 1.5, FADE = 3.5;

/** Hall reverb for the music: a longer, darker tail than the effects reverb, so deep tracks feel cavernous. */
function hall(c: AudioContext, to: AudioNode): GainNode {
  const len = (c.sampleRate * 5.5) | 0, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; d[i] = lp * Math.pow(1 - i / len, 2.6); }
  }
  const conv = c.createConvolver(); conv.buffer = ir;
  const send = c.createGain(), wet = c.createGain();
  wet.gain.value = .55; send.connect(conv); conv.connect(wet); wet.connect(to);
  return send;
}

class MusicPlayer {
  private g: Graph | null = null;
  private master: GainNode | null = null;
  private hallIn: GainNode | null = null;
  private cur: Playing | null = null;
  private want: TrackId | null = null;
  private volume = 1;

  /** Starts the scheduler; `choose` names the track that should be playing and is asked a few times a second. */
  start(choose: () => TrackId | null): void {
    setInterval(() => { this.want = choose(); this.tick(); }, 120);
  }

  /** Music level relative to the effects (settings: music off sets 0). */
  setVolume(v: number): void {
    this.volume = v;
    if (this.master && this.g) this.master.gain.setTargetAtTime(v * .55, this.g.ctx.currentTime, .3);
  }

  private tick(): void {
    const g = Snd.live;
    if (!g) return;
    if (!this.master) {
      this.g = g;
      this.master = g.ctx.createGain(); this.master.gain.value = this.volume * .55; this.master.connect(g.out);
      this.hallIn = hall(g.ctx, this.master);
    }
    if (this.want !== (this.cur?.id ?? null)) this.change(this.want);
    const p = this.cur;
    if (!p || this.volume === 0) return;
    const now = g.ctx.currentTime, tr = TRACKS[p.id], beat = 60 / tr.bpm;
    // a throttled background tab falls behind: skip the missed bars rather than cram them in
    if (p.next < now) p.next = now + .05;
    while (p.next < now + AHEAD) {
      const i = p.bar, chord = tr.chords[i % tr.chords.length], n = tr.scale.length;
      const note = (d: number, oct = 0): number => tr.root + 12 * oct + tr.scale[((d % n) + n) % n] + 12 * Math.floor(d / n);
      tr.bar(p.voices, {
        t: p.next, beat, i, chord, r: mulberry32(p.seed + (i % 16) * 7919), rv: Math.random,
        note, triad: (oct = 0) => [note(chord, oct), note(chord + 2, oct), note(chord + 4, oct)],
      });
      p.next += beat * tr.meter; p.bar++;
    }
  }

  /** Fades the current track out and the new one (null: silence) in. */
  private change(id: TrackId | null): void {
    const g = this.g!, c = g.ctx, now = c.currentTime, old = this.cur;
    if (old) {
      for (const n of old.gains) { n.gain.cancelScheduledValues(now); n.gain.setValueAtTime(n.gain.value, now); n.gain.linearRampToValueAtTime(0, now + FADE); }
      setTimeout(() => { for (const n of old.gains) n.disconnect(); }, (FADE + AHEAD + 12) * 1000);
    }
    this.cur = null;
    if (!id) return;
    // dry and hall buses, faded in together
    const tr = TRACKS[id], dry = c.createGain(), send = c.createGain();
    for (const [n, v] of [[dry, tr.level], [send, tr.level * tr.hall]] as const) { n.gain.setValueAtTime(0, now); n.gain.linearRampToValueAtTime(v, now + FADE); }
    dry.connect(this.master!); send.connect(this.hallIn!);
    this.cur = { id, gains: [dry, send], voices: new Voices(c, dry, send, g.nb), next: now + (old ? FADE * .4 : .1), bar: 0, seed: Math.floor(Math.random() * 1e9) };
  }
}

export const Music = new MusicPlayer();
