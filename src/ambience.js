// The sound of the city round you, beyond the traffic's hum (audio.js), made as it plays (Web Audio), each where it comes from in the stereo field:
//   birds by day (short phrases of chirps and trills, more of them away from downtown and on the hills), crickets at night,
//   gulls by the sea and the harbour, the murmur of a crowd where people are about, a dog barking now and then in the suburbs,
//   a siren far off now and then (when the police are not after you), the wind in gusts out of town and up high, a plane passing over.
// Quiet inside buildings and quieter in a car (the cabin keeps most of it out). env: { tod() ('day' | 'dusk' | 'night'), where() { x, z, coast (m to
// the sea), zone ('down' | 'mid' | 'low' | 'sub' | 'out'), people (how many people within 30 m), height (m above the street) }, inside(), inCar(), chase() }.
export class Ambience {
  constructor(audio, env) { this.audio = audio; this.env = env; this.timers = { bird: 2, cricket: 0, gull: 4, dog: 20, siren: 40, plane: 70 }; this.out = null; }
  ensure() {
    const A = this.audio; if (!A.ctx) return false; if (this.out) return true;
    const ctx = A.ctx; this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(A.comp);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.35; this.out.connect(this.wet); this.wet.connect(A.verb);
    // Two beds that run all the time: a crowd's murmur, and wind.
    const bed = (f, q, type) => { const s = ctx.createBufferSource(); s.buffer = A.buf; s.loop = true; s.playbackRate.value = 0.5 + Math.random() * 0.1; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(); return { fl, g }; };
    this.crowd = bed(700, 1.2, 'bandpass'); this.crowd2 = bed(1400, 2.5, 'bandpass'); this.windB = bed(260, 0.6, 'lowpass');
    return true;
  }
  rnd() { return Math.random(); }
  // A sound from a side: pan -1 (left) to 1 (right).
  pan(p) { const ctx = this.audio.ctx; if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(this.out); return s; } return this.out; }
  tone(type, t, f0, f1, dur, vol, dest, a = 0.005) {
    const ctx = this.audio.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02); return o;
  }
  // ---- The sounds --------------------------------------------------------------------------------------------------------------------------------------
  bird(vol) {
    const t = this.audio.ctx.currentTime + 0.02, d = this.pan(this.rnd() * 2 - 1), kind = (this.rnd() * 3) | 0, base = 2600 + this.rnd() * 2400;
    if (kind === 0) { for (let i = 0; i < 3 + ((this.rnd() * 4) | 0); i++) this.tone('sine', t + i * 0.11, base * 1.2, base * 0.8, 0.07, vol, d); }              // chip chip chip
    else if (kind === 1) { const o = this.tone('sine', t, base, base * 1.5, 0.5, vol * 0.8, d, 0.03); const ctx = this.audio.ctx, l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 28; lg.gain.value = base * 0.15; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.52); }   // a trill
    else { this.tone('sine', t, base * 0.9, base * 1.3, 0.12, vol, d); this.tone('sine', t + 0.18, base * 1.3, base * 0.7, 0.22, vol, d); }                // a two-note call
  }
  crickets(vol) { const t = this.audio.ctx.currentTime + 0.02, d = this.pan(this.rnd() * 2 - 1), f = 4200 + this.rnd() * 900; for (let i = 0; i < 4; i++) this.tone('sine', t + i * 0.05, f, f, 0.03, vol, d, 0.004); }
  gull(vol) {
    const t = this.audio.ctx.currentTime + 0.02, d = this.pan(this.rnd() * 2 - 1), ctx = this.audio.ctx;
    for (let i = 0; i < 2 + ((this.rnd() * 3) | 0); i++) {
      const s = t + i * 0.32, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, s); o.frequency.exponentialRampToValueAtTime(820, s + 0.26);
      fl.type = 'bandpass'; fl.frequency.value = 1800; fl.Q.value = 3; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(vol, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.28);
      o.connect(fl); fl.connect(g); g.connect(d); o.start(s); o.stop(s + 0.3);
    }
  }
  dog(vol) {
    const t = this.audio.ctx.currentTime + 0.02, d = this.pan(this.rnd() * 2 - 1), ctx = this.audio.ctx;
    for (let i = 0; i < 1 + ((this.rnd() * 3) | 0); i++) {
      const s = t + i * 0.38, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(420, s); o.frequency.exponentialRampToValueAtTime(260, s + 0.13);
      fl.type = 'bandpass'; fl.frequency.value = 900; fl.Q.value = 1.6; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(vol, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.connect(fl); fl.connect(g); g.connect(d); o.start(s); o.stop(s + 0.18);
    }
  }
  siren(vol) {
    const t = this.audio.ctx.currentTime + 0.02, ctx = this.audio.ctx, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), d = this.pan(this.rnd() * 1.6 - 0.8), dur = 7;
    o.type = 'sawtooth'; for (let k = 0; k < 6; k++) { o.frequency.setValueAtTime(k % 2 ? 900 : 620, t + k * 1.15); o.frequency.linearRampToValueAtTime(k % 2 ? 620 : 900, t + (k + 1) * 1.15); }
    fl.type = 'lowpass'; fl.frequency.value = 1100; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 2.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(d); o.start(t); o.stop(t + dur + 0.1);
  }
  plane(vol) {
    const ctx = this.audio.ctx, t = ctx.currentTime + 0.02, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), d = ctx.createStereoPanner ? ctx.createStereoPanner() : null, dur = 14;
    s.buffer = this.audio.buf; s.loop = true; fl.type = 'lowpass'; fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(700, t + dur * 0.5); fl.frequency.linearRampToValueAtTime(250, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); if (d) { d.pan.setValueAtTime(-0.8, t); d.pan.linearRampToValueAtTime(0.8, t + dur); g.connect(d); d.connect(this.out); } else g.connect(this.out); s.start(t); s.stop(t + dur + 0.1);
  }
  // ---- Every frame -------------------------------------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!this.ensure()) return; const E = this.env, ctx = this.audio.ctx, t = ctx.currentTime;
    const inside = E.inside(), car = E.inCar(), level = inside ? 0 : car ? 0.3 : 1;
    this.out.gain.setTargetAtTime(level * 0.9, t, 0.5);
    if (level <= 0.01) return;
    const W = E.where(), tod = E.tod(), night = tod === 'night', dusk = tod === 'dusk', T = this.timers;
    if (!Number.isFinite(W.height)) W.height = 0; if (!Number.isFinite(W.coast)) W.coast = 1e4; if (!Number.isFinite(W.people)) W.people = 0; if (!Number.isFinite(dt)) return;          // (a bad number is never passed to the sound)
    const green = W.zone === 'sub' || W.zone === 'low' || W.zone === 'out' ? 1 : W.zone === 'mid' ? 0.55 : 0.3;            // (more birds away from downtown)
    // The crowd: louder with more people about (and a few voices higher up in it).
    const crowd = Math.min(1, W.people / 14);
    this.crowd.g.gain.setTargetAtTime(crowd * 0.08, t, 0.8); this.crowd2.g.gain.setTargetAtTime(crowd * 0.025, t, 0.8);
    this.crowd.fl.frequency.setTargetAtTime(600 + Math.sin(t * 0.7) * 120, t, 0.3);
    // The wind: out of town, high up, and on the coast; in gusts.
    const windy = (W.zone === 'out' ? 0.6 : 0.15) + Math.min(1, W.height / 40) * 0.6 + (W.coast < 120 ? 0.3 : 0), gust = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1);
    this.windB.g.gain.setTargetAtTime(Math.min(0.12, windy * gust * 0.1), t, 0.6); this.windB.fl.frequency.setTargetAtTime(180 + gust * 260, t, 0.6);
    for (const k in T) T[k] -= dt;
    if (!night && T.bird <= 0) { T.bird = (0.8 + this.rnd() * 3.2) / (green + 0.1) * (dusk ? 1.6 : 1); this.bird(0.018 * green + 0.004); }
    if (night && T.cricket <= 0) { T.cricket = 0.25 + this.rnd() * 0.9; this.crickets(0.006 * green + 0.002); }
    if (W.coast < 220 && T.gull <= 0) { T.gull = 3 + this.rnd() * 9; if (!night) this.gull(0.03 * (1 - W.coast / 220)); }
    if (T.dog <= 0) { T.dog = 15 + this.rnd() * 40; if (W.zone === 'sub' || W.zone === 'low') this.dog(0.03); }
    if (T.siren <= 0) { T.siren = 45 + this.rnd() * 90; if (!E.chase() && W.zone !== 'out') this.siren(0.02); }
    if (T.plane <= 0) { T.plane = 80 + this.rnd() * 120; this.plane(0.03); }
  }
}
