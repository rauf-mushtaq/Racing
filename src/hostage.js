// A hostage brought out of a building (heist.js holds them inside; this is the same person out in the street). Held in front of you as you walk,
// hands up; while you have them the police in the street do not shoot (police.js carFire, officers.js) unless you shoot at them, and keep their
// distance. Let go (the use button, getting into a car, being knocked down), they run off down the street and are gone.
import { Walker } from './walker.js';
import { damp } from './util.js';

const HOLD_AT = 0.36, _p = { x: 0, z: 0 };
export class StreetHostage {
  constructor(scene, key, P) {
    this.scene = scene; this.held = true; this.t = 0; this.gone = false;
    const w = this.walker = new Walker(scene, key, { lite: true });
    w.place(P.x + Math.sin(P.h) * HOLD_AT, P.z + Math.cos(P.h) * HOLD_AT, P.h); w.captive = 1; w.show(true);
  }
  // P: the player's walker. obstacles: the cars to bump into (main.js), for running off.
  update(dt, P, obstacles) {
    const w = this.walker; this.t += dt;
    if (this.held) {
      const hx = P.x + Math.sin(P.h) * HOLD_AT, hz = P.z + Math.cos(P.h) * HOLD_AT; _p.x = hx; _p.z = hz;
      if (w.pushOut(_p, 0.24)) { P.x += _p.x - hx; P.z += _p.z - hz; }                              // (not into a wall: you stop)
      w.captive = damp(w.captive, 1, 6, dt); w.follow(P.x + Math.sin(P.h) * HOLD_AT, P.z + Math.cos(P.h) * HOLD_AT, P.h, dt);
      return;
    }
    // Let go: away from you, running, for a few seconds; then gone.
    w.captive = damp(w.captive, 0, 6, dt); const dx = w.x - P.x, dz = w.z - P.z, d = Math.hypot(dx, dz) || 1;
    w.update(dt, { mx: -dx / d, my: dz / d, sprint: this.t > 0.4, jump: false, crouch: false }, 0, obstacles);
    if (this.t > 8 || (this.t > 3 && d > 40)) this.dispose();
  }
  release() { if (!this.held) return; this.held = false; this.t = 0; }
  dispose() { if (this.gone) return; this.gone = true; const w = this.walker; w.show(false); this.scene.remove(w.mesh); this.scene.remove(w.blob); }
}
