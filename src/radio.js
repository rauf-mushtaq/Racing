// The car radio: music made as it plays (Web Audio: oscillators, filters and noise, scheduled a little ahead of time), so it is never the same twice and
// nothing has to be downloaded. Three stations and off:
//   SUNSET FM    synthwave: a minor progression on a wide saw pad, a pulsing bass, an arpeggio, a gated snare, 100 beats a minute
//   LOW TIDE     lo-fi: soft seventh chords on an electric piano, a lazy swung beat, vinyl crackle, 78 a minute
//   NIGHT SHIFT  deep house: four on the floor, open hats on the off-beat, stabbed chords and a sub bass, 120 a minute
// Each bar the chord comes from the station's progression; the melody walks the scale (it repeats a phrase now and then, then moves on), and parts
// drop in and out every few bars, so it has a shape. It plays in anything you drive or fly, fades out on foot and inside, and gives way to the chase
// music when there is some. N (or the RADIO button) changes station; the choice is kept.
const STATIONS = [
  { id: 'sunset', name: 'SUNSET FM', bpm: 100, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], swing: 0 },
  { id: 'lowtide', name: 'LOW TIDE', bpm: 78, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], prog: [[0, 3, 7, 10], [5, 9, 12, 15], [10, 14, 17, 21], [3, 7, 10, 14]], swing: 0.16 },
  { id: 'nightshift', name: 'NIGHT SHIFT', bpm: 120, root: 41, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 3, 7, 10], [0, 3, 7, 10], [8, 12, 15, 19], [7, 10, 14, 17]], swing: 0 },
];
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

export class Radio {
  // audio: the AudioEngine (audio.js), whose context and output this uses.
  constructor(audio) { this.audio = audio; this.station = -1; this.level = 0; this.want = 0; this.step = 0; this.nextT = 0; this.bar = 0; this.mel = 0; this.seed = (Math.random() * 1e9) | 0; this.parts = {}; }
  get stations() { return STATIONS; }
  get name() { return this.station >= 0 ? STATIONS[this.station].name : 'RADIO OFF'; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  ensure() {
    const A = this.audio; if (!A.ctx || this.out) return !!this.out;
    const ctx = A.ctx; this.out = ctx.createGain(); this.out.gain.value = 0;
    // (a little room: the car's cabin, and a gentle top end so it sits behind the engine rather than on top of it)
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 6500; this.out.connect(tone); tone.connect(A.comp);
    this.bus = ctx.createGain(); this.bus.gain.value = 0.9; this.bus.connect(this.out);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.25; this.wet.connect(A.verb); this.bus.connect(this.wet);
    // Noise for the drums and the crackle.
    this.noise = A.buf;
    return true;
  }
  // Which station (-1: off). Starts it from the beginning of a bar.
  tune(i) {
    this.station = i; this.bar = 0; this.step = 0; this.mel = 0; if (this.audio.ctx) this.nextT = this.audio.ctx.currentTime + 0.08;
    this.parts = { drums: true, bass: true, pad: true, lead: false, arp: true };
  }
  next() { this.tune(this.station + 1 >= STATIONS.length ? -1 : this.station + 1); return this.name; }
  // Every frame: want (0..1) is how loud it should be (0 on foot, inside, or when the chase music plays).
  update(want) {
    const A = this.audio; if (!A.ctx || !this.ensure()) return; const ctx = A.ctx, t = ctx.currentTime;
    this.want = this.station >= 0 ? want : 0;
    this.out.gain.setTargetAtTime(this.want * 0.55, t, this.want > this.level ? 0.6 : 0.35); this.level = this.want;
    if (this.station < 0 || this.want <= 0.001) { this.nextT = t + 0.1; return; }
    const S = STATIONS[this.station], sixteenth = 60 / S.bpm / 4;
    if (this.nextT < t - 0.5) this.nextT = t + 0.05;                               // (back from a pause: do not try to catch up)
    while (this.nextT < t + 0.25) {                                                // schedule a quarter of a second ahead
      const swingT = (this.step % 2 === 1) ? S.swing * sixteenth : 0;
      this.play(S, this.step, this.nextT + swingT, sixteenth);
      this.nextT += sixteenth; this.step++;
      if (this.step % 16 === 0) this.newBar(S);
    }
  }
  newBar(S) {
    this.bar++;
    // Every four bars, the arrangement changes a little: the lead comes in or drops out, the drums take a bar off, the arpeggio rests.
    if (this.bar % 4 === 0) {
      const r = () => this.rnd();
      this.parts.lead = r() < 0.55; this.parts.arp = r() < 0.75; this.parts.drums = this.bar % 32 !== 28 || r() < 0.2; this.parts.pad = r() < 0.9;
      if (r() < 0.3) this.mel = 0;
    }
  }
  play(S, step, t, len) {
    const bar = Math.floor(step / 16) % S.prog.length, s = step % 16, chord = S.prog[bar], root = S.root;
    if (this.parts.drums) this.drums(S, s, t);
    if (S.id === 'lowtide' && s % 4 === 0) this.crackle(t, len * 4);
    // Chords: a long pad (synthwave), a soft electric piano (lo-fi), short stabs (house).
    if (this.parts.pad) {
      if (S.id === 'sunset' && s === 0) for (const n of chord) this.pad(mtof(root + 12 + n), t, len * 16 * 0.98, 0.045);
      if (S.id === 'lowtide' && (s === 0 || s === 10)) for (const n of chord) this.epiano(mtof(root + 12 + n), t, len * (s === 0 ? 10 : 6), 0.05);
      if (S.id === 'nightshift' && (s === 2 || s === 7 || s === 10)) for (const n of chord) this.stab(mtof(root + 24 + n), t, len * 1.4, 0.04);
    }
    // Bass.
    if (this.parts.bass) {
      const b = mtof(root - 12 + chord[0]);
      if (S.id === 'sunset' && s % 2 === 0) this.bass(b * (s % 8 === 6 ? 2 : 1), t, len * 1.6, 0.16);
      if (S.id === 'lowtide' && (s === 0 || s === 7 || s === 10)) this.bass(b, t, len * 3, 0.2, 'sine');
      if (S.id === 'nightshift' && (s % 4 === 2)) this.bass(b, t, len * 1.8, 0.2, 'sine');
    }
    // An arpeggio (synthwave and house): up and down the chord, an octave above.
    if (this.parts.arp && S.id !== 'lowtide' && s % (S.id === 'sunset' ? 1 : 2) === 0) {
      const seq = [0, 1, 2, 1, 2, 3 % chord.length, 2, 1], n = chord[seq[s % seq.length] % chord.length];
      this.pluck(mtof(root + 24 + n + (s >= 8 && S.id === 'sunset' ? 12 : 0)), t, len * 0.9, S.id === 'sunset' ? 0.035 : 0.03);
    }
    // The lead: a walk over the scale, in and out of the chord, on some of the eighths.
    if (this.parts.lead && s % 2 === 0 && this.rnd() < (S.id === 'lowtide' ? 0.35 : 0.5)) {
      this.mel = Math.max(-3, Math.min(9, this.mel + [-2, -1, -1, 0, 1, 1, 2][(this.rnd() * 7) | 0]));
      const deg = ((this.mel % 7) + 7) % 7, oct = Math.floor(this.mel / 7), n = S.scale[deg] + 12 * oct;
      this.lead(mtof(root + 24 + n), t, len * (this.rnd() < 0.3 ? 4 : 2), S.id === 'lowtide' ? 0.045 : 0.05, S.id);
    }
  }
  // ---- The instruments --------------------------------------------------------------------------------------------------------------------------------
  env(g, t, a, peak, dur, rel = 0.08) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + Math.max(a, dur - rel), rel / 3); }
  voice(type, f, t, dur, vol, filt = 3000, q = 0.7, a = 0.01, rel = 0.1, detune = 0) {
    const ctx = this.audio.ctx, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = detune; fl.type = 'lowpass'; fl.frequency.value = filt; fl.Q.value = q;
    o.connect(fl); fl.connect(g); g.connect(this.bus); this.env(g, t, a, vol, dur, rel); o.start(t); o.stop(t + dur + rel * 3 + 0.05);
    return { o, fl, g };
  }
  pad(f, t, dur, vol) { for (const d of [-9, 9]) { const v = this.voice('sawtooth', f, t, dur, vol, 900, 0.8, 0.6, 0.6, d); v.fl.frequency.setValueAtTime(500, t); v.fl.frequency.linearRampToValueAtTime(1500, t + dur * 0.5); v.fl.frequency.linearRampToValueAtTime(700, t + dur); } }
  epiano(f, t, dur, vol) { const v = this.voice('sine', f, t, dur, vol, 2400, 0.5, 0.005, 0.4); const w = this.voice('triangle', f * 2, t, dur * 0.4, vol * 0.25, 3000, 0.5, 0.003, 0.2); return [v, w]; }
  stab(f, t, dur, vol) { const v = this.voice('sawtooth', f, t, dur, vol, 2200, 3, 0.003, 0.06); v.fl.frequency.setValueAtTime(2600, t); v.fl.frequency.exponentialRampToValueAtTime(500, t + dur); }
  bass(f, t, dur, vol, type = 'sawtooth') { const v = this.voice(type, f, t, dur, vol, type === 'sine' ? 800 : 380, 4, 0.005, 0.06); if (type !== 'sine') { v.fl.frequency.setValueAtTime(900, t); v.fl.frequency.exponentialRampToValueAtTime(220, t + dur); } }
  pluck(f, t, dur, vol) { const v = this.voice('square', f, t, dur, vol, 3000, 2, 0.002, 0.05); v.fl.frequency.setValueAtTime(3200, t); v.fl.frequency.exponentialRampToValueAtTime(600, t + dur); }
  lead(f, t, dur, vol, id) {
    const v = this.voice(id === 'lowtide' ? 'triangle' : 'sawtooth', f, t, dur, vol, id === 'lowtide' ? 1800 : 2600, 1, 0.02, 0.15);
    // (a slow vibrato on the longer notes)
    if (dur > 0.4) { const ctx = this.audio.ctx, lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 9; lfo.connect(lg); lg.connect(v.o.detune); lfo.start(t + 0.15); lfo.stop(t + dur + 0.4); }
  }
  hit(t, dur, vol, type, f, q = 1) {
    const ctx = this.audio.ctx, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; src.connect(fl); fl.connect(g); g.connect(this.bus);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
  }
  kick(t, vol = 0.5, f0 = 140) { const ctx = this.audio.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.4); }
  drums(S, s, t) {
    if (S.id === 'sunset') {
      if (s === 0 || s === 8 || (s === 10 && this.bar % 2)) this.kick(t, 0.5);
      if (s === 4 || s === 12) { this.hit(t, 0.25, 0.3, 'bandpass', 1800, 0.8); this.hit(t, 0.08, 0.15, 'highpass', 5000); }     // a big gated snare
      if (s % 2 === 0) this.hit(t, 0.04, 0.05, 'highpass', 8000);
    } else if (S.id === 'lowtide') {
      if (s === 0 || s === 7 || s === 10) this.kick(t, 0.35, 110);
      if (s === 4 || s === 12) this.hit(t, 0.16, 0.16, 'bandpass', 1400, 1.4);
      if (s % 2 === 0) this.hit(t, 0.03, 0.035 + (s % 4 ? 0 : 0.015), 'highpass', 7000);
    } else {
      if (s % 4 === 0) this.kick(t, 0.55, 150);
      if (s === 4 || s === 12) this.hit(t, 0.12, 0.12, 'bandpass', 2200, 1);                                                 // a clap
      if (s % 4 === 2) this.hit(t, 0.12, 0.07, 'highpass', 7500);                                                            // the open hat on the off-beat
      else if (s % 2 === 1) this.hit(t, 0.03, 0.03, 'highpass', 9000);
    }
  }
  crackle(t, dur) { for (let i = 0; i < 3; i++) if (this.rnd() < 0.7) this.hit(t + this.rnd() * dur, 0.01, 0.02 + this.rnd() * 0.03, 'highpass', 3000); }
}
