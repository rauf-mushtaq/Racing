// A hold-up. Walk into a shop, a jeweller, a bank or a museum (interior.js, rooms.js) and take what is worth taking. The people in there are real
// people with minds of their own: customers run or crouch; staff put their hands up when you pull a weapon, and press the alarm if you stop watching
// them (keep the gun on them, or knock them out); guards are armed and shoot; in the museum the guards patrol, the cameras sweep and the lasers
// guard the treasures. Every kind of place gets harder (see VENUES in venues.js): more people, more of them armed, quicker police, bigger takings,
// and a vault or a security system between you and the money.
//
// Things to take are the room's `items` (a till, a drawer, a safe, a glass case, a vault, a stack of cash, a treasure). Press the use button beside one
// to begin: it takes a few seconds, and goes on while you stay close (a jeweller's case is one press: the glass is smashed and the jewels taken at once).
// A bank's vault doors open to the manager's key card, to a long drill, or to a rocket or a grenade, which blows the door off.
// Loot goes in your bag; the bag is only banked when you are away from the police.
//
// What makes it a hold-up and not a shopping trip:
//   The people. Customers on the floor do not stay there by themselves: the longer you leave them (far off, not looking at them), the braver they get,
//     and one makes a run for the door. If anyone gets out, the police are told at once. SHOUT (T, or the SHOUT button) puts everyone near you back on
//     the floor and stops most runners, but the guards hear it. Staff with their hands up empty the till or the drawer for you, as long as you keep the
//     gun on them; look away and they stop, and creep to the alarm.
//   The safe. A dial to turn by hand (left and right, or the stick): a heavier click at each number of the combination; set it with the use button.
//     Three numbers open it; four wrong ones and it sets off its alarm.
//   The vault. The drill is put on the door and works by itself (you can leave it, and fight), but it jams: go back and free it.
//   The bag. It holds 40 kg. Cash is light, gold is heavy, and the heavier it is the slower you go: choose what to take.
//   The police. Once they are outside, they come in: a few at a time through the front door, armed.
import * as THREE from 'three';
import { Walker } from './walker.js';
import { makeGun, placeGun, WEAPONS } from './weapons.js';
import { STAGE_Y } from './interior.js';
import { clamp, damp, lerp, wrapAngle } from './util.js';

const NOINP = { mx: 0, my: 0, sprint: false, jump: false, crouch: false };
const OUTFITS = {
  clerk: ['ped_m2', 'ped_f1', 'ped_m3'], teller: ['ped_f2', 'ped_m1', 'ped_f3'], customer: ['ped_m4', 'ped_f4', 'ped_f1', 'ped_m1'], owner: ['agent'], manager: ['agent'], guard: ['cop_black', 'cop_vest'], cop: ['cop_vest', 'cop_black'],
};
// The bag: what it holds, and what things weigh (kg). Cash is light for its worth; gold and bronze are heavy.
export const BAG_KG = 40;
export function kgOf(it) {
  const gold = /GOLD/.test(it.label || '');
  if (it.type === 'stack') return gold ? it.value / 2500 : it.value / 9000;
  if (it.type === 'art') return gold ? it.value / 2500 : /BRONZE/.test(it.label || '') ? 14 : 5;
  if (it.type === 'case') return it.value / 25000 + 0.2;
  return it.value / 9000;                                                                                       // (a till, a drawer, a safe: notes)
}
const divisible = it => it.type !== 'art' || /GOLD/.test(it.label || '');
const _v = new THREE.Vector3();
const guns = {};
const gunClone = () => (guns.pistol || (guns.pistol = makeGun('pistol'))).clone(true);

class Actor {
  constructor(H, spot, i) {
    this.H = H; this.spot = spot; this.role = spot.role; this.armed = !!spot.armed; this.i = i;
    const keys = OUTFITS[this.role] || OUTFITS.customer, key = keys[(H.seed + i) % keys.length];
    const w = this.walker = new Walker(H.env.scene, key, { lite: true }); w.interior = H.env.interior;
    w.place(spot.x, spot.z, spot.face); w.y = STAGE_Y; w.show(true);
    this.alive = true; this.state = spot.patrol ? 'patrol' : 'idle'; this.t = Math.random() * 5; this.hp = this.armed ? 70 : 34; this.pressT = null; this.hands = 0; this.remove = false;
    this.path = spot.patrol ? spot.patrol.map(p => [H.room.ox + p[0], H.room.oz + p[1]]) : null; this.pi = 0; this.seen = 0; this.fireT = 0.8; this.crouching = false; this.mag = 12; this.rel = 0;
    this.fleeT = 0; this.coverT = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 1;
    this.nerve = 0; this.cop = this.role === 'cop'; if (this.cop) { this.hp = 90; this.state = 'fight'; }       // (nerve: how near a hostage on the floor is to making a run for it)
    if (this.armed) {
      this.gun = gunClone(); this.gun.visible = false; H.env.scene.add(this.gun); this.gun.traverse(o => o.layers.set(1));
      const W = this.W = { draw: 0, aimK: 0, twist: 0, pitch: 0, recoil: 0, reload: 0, radio: 0, kind: 'pistol', cfg: WEAPONS.pistol.cfg, out: { palm: new THREE.Vector3(), q: new THREE.Quaternion(), palmL: new THREE.Vector3() } };
      w.arms = W; w.placeWeapon = ww => placeGun(ww, this.gun, W, W.draw);
    }
  }
  get x() { return this.walker.x; } get z() { return this.walker.z; } get y() { return this.walker.y; }
  // Is the player in front of this one, close enough, and not behind a wall or a counter?
  sees(P, d, dx, dz, range = 22, cone = 1.9) {
    if (d > range) return false; const w = this.walker;
    if (d > 1.5 && Math.abs(wrapAngle(Math.atan2(dx, dz) - w.h)) > cone) return false;
    const I = this.H.env.interior, ey = w.y + 1.55, py = P.y + 1.3 - P.crouch * 0.4, r = I.trace(w.x, ey, w.z, dx / d, (py - ey) / d, dz / d, d);
    return r.t >= d - 0.35;
  }
  // A blow or a bullet. Staff and customers go down quickly; guards take more.
  hit(dmg, info = {}) {
    if (!this.alive) return;
    this.hp -= dmg * (info.head ? 2 : 1); this.H.violence(this);
    const w = this.walker, dir = info.dir || { x: 0, z: 1 };
    if (this.hp <= 0) { this.alive = false; this.state = 'down'; this.hands = 0; w.hands = 0; w.crouching = false; w.knockDown(dir.x * 3.5, dir.z * 3.5); w.downT = 1e9; if (this.gun) this.gun.visible = false; this.H.toast(this.role === 'guard' ? 'GUARD DOWN' : 'DOWN', 0.9); return; }
    if (info.knock > 0.8) w.knockDown(dir.x * 3, dir.z * 3);
    this.react(true);
  }
  react(hurt = false) {
    if (this.state === 'down' || this.state === 'fight' || this.state === 'flee') return;
    const r = this.role;
    if (r === 'customer') { this.nerve = 0; if (this.H.shoutT <= 0 && Math.random() < 0.45) this.run(); else this.state = 'cower'; }      // (shouted at first, they go down)
    else if (r === 'guard' || this.armed) { this.state = 'fight'; this.H.alarmNow(r === 'guard' ? 'GUARD' : 'ARMED CLERK', 0); }
    else { if (this.state !== 'hands' && this.state !== 'serve') { this.state = 'hands'; if (this.pressT == null) this.pressT = this.press0 = this.H.pressDelay(); } if (hurt) this.pressT = Math.max(this.pressT ?? 0, 2); }
  }
  run() { this.state = 'flee'; this.nerve = 0; this.H.runners++; }
  // How near to cracking (0 calm on the floor, 1 gone): a customer's nerve, or a member of staff's creep towards the alarm.
  get crack() { return this.state === 'cower' ? this.nerve : (this.state === 'hands' || this.state === 'serve') && this.pressT != null && this.press0 ? clamp(1 - this.pressT / this.press0, 0, 1) : 0; }
  update(dt, ctx) {
    const w = this.walker, P = ctx.P, H = this.H; this.t += dt;
    if (!this.alive) { w.downT = 1e9; w.update(dt, NOINP, 0, null); if (this.W) this.W.draw = Math.max(0, this.W.draw - dt * 4); return; }
    const dx = P.x - w.x, dz = P.z - w.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz);
    const sees = this.sees(P, d, dx, dz), calm = this.state === 'idle' || this.state === 'patrol';
    // What it takes to set one off: seeing you with a weapon out, hearing shots, seeing violence, or (a guard on patrol) catching you in the wrong place for long enough.
    if (calm) {
      if ((ctx.drawn && sees) || ctx.heard > 0 && d < 28 || (ctx.violence > 0 && sees)) this.react();
      else if (this.state === 'patrol' || this.spot.post) {
        if (sees && ctx.suspicious) { this.seen += dt * (d < 6 ? 2.2 : 1) * (P.crouching ? 0.6 : 1); H.suspect = Math.max(H.suspect, this.seen / 1.4); if (this.seen > 1.4) { this.react(); H.alarmNow('SPOTTED', 0); } }
        else this.seen = Math.max(0, this.seen - dt * 0.8);
      }
    }
    let mx = 0, mz = 0, crouch = false, face = null, hands = 0, sprint = false;
    switch (this.state) {
      case 'idle': face = this.spot.face; break;
      case 'patrol': {
        const p = this.path[this.pi], ex = p[0] - w.x, ez = p[1] - w.z, ed = Math.hypot(ex, ez);
        if (ed < 0.8) this.pi = (this.pi + 1) % this.path.length; else { mx = ex / ed * 0.55; mz = ez / ed * 0.55; }
        break;
      }
      case 'serve': case 'hands': {
        const serving = this.state === 'serve', aimed = ctx.aimedAt(this) || (serving && d < 2.2);
        hands = serving ? (aimed ? 0.15 : 1) : 1; face = serving && aimed ? Math.atan2(this.serveAt.x - w.x, this.serveAt.z - w.z) : yaw; this.mark = true;
        if (this.pressT != null) {                                                                              // creeping towards the button, unless you are watching
          if (aimed) this.pressT = Math.max(this.pressT, 1.5); else this.pressT -= dt * (ctx.threatNow ? 0.7 : 1);
          if (this.pressT <= 0 && !H.alarm) { this.pressT = null; H.alarmNow('A SILENT ALARM', H.type.delay); }
        }
        if (!serving && !ctx.drawn && !ctx.violence && this.t > 4 && !H.alarm && Math.random() < dt * 0.1) { this.state = 'idle'; }      // calms down once you put the weapon away
        break;
      }
      case 'cower': {
        crouch = true; hands = 0.5; face = yaw;
        if (ctx.drawn || H.alarm || ctx.violence > 0 || H.loot > 0) {
          // On the floor, getting braver: quicker far from you and unwatched, slower close by, and not at all with the gun on them.
          this.nerve = clamp(this.nerve + dt * H.nerveRate(this, d, ctx), 0, 1);
          if (this.nerve >= 1) { this.run(); H.toast('SOMEONE IS MAKING A RUN FOR IT', 1.4); }
        } else if (this.t > 6) this.state = 'idle';
        break;
      }
      case 'flee': {
        const ex = H.room.exit.x - w.x, ez = H.room.exit.z - w.z, ed = Math.hypot(ex, ez); sprint = true; mx = ex / (ed || 1); mz = ez / (ed || 1);
        if (ed < 1.3) { this.remove = true; w.show(false); H.escaped(this); } break;
      }
      case 'fight': this.fight(dt, ctx, d, dx, dz, yaw, sees); return;
    }
    // Idle staff who have been threatened and not been watched creep towards the button.
    if (this.state === 'idle' && this.pressT != null && !H.alarm) { this.pressT -= dt; if (this.pressT <= 0) { this.pressT = null; H.alarmNow('A SILENT ALARM', H.type.delay); } }
    w.hands = damp(w.hands, hands, 8, dt); w.faceYaw = null;
    if (face != null) { const dd = wrapAngle(face - w.h); w.h += dd * Math.min(1, dt * 6); }
    w.crouching = crouch;
    w.update(dt, { mx: -mx, my: mz, sprint, jump: false, crouch }, 0, null);
    if (this.W) this.W.draw = damp(this.W.draw, 0, 8, dt), this.gun.visible = this.W.draw > 0.35;
  }
  // A guard in a fight: face the player, keep 6 to 10 metres away, sidestep, and fire a few shots at a time.
  fight(dt, ctx, d, dx, dz, yaw, sees) {
    const w = this.walker, P = ctx.P, W = this.W, H = this.H; let mx = 0, mz = 0;
    if (!W) { this.state = 'hands'; return; }
    this.strafeT -= dt; if (this.strafeT <= 0) { this.strafe = -this.strafe; this.strafeT = 0.8 + Math.random() * 1.8; }
    const los = sees || d < 9; this.coverT = los ? 0 : this.coverT + dt;
    if (!los && this.coverT > 0.3) { mx = dx / d * 0.9; mz = dz / d * 0.9; }                                  // lost you: go to where you are
    else if (d > 9.5) { mx = dx / d * 0.8; mz = dz / d * 0.8; } else if (d < 5) { mx = -dx / d * 0.7; mz = -dz / d * 0.7; } else { mx = -dz / d * 0.4 * this.strafe; mz = dx / d * 0.4 * this.strafe; }
    const aim = los && d < 26;
    W.draw = damp(W.draw, 1, 8, dt); W.aimK = damp(W.aimK, aim ? 1 : 0.3, 7, dt); W.recoil = Math.max(0, W.recoil - dt * 7);
    const chestY = w.y + 1.35, tY = P.y + 1.25 - P.crouch * 0.45; W.pitch = clamp(Math.atan2(tY - chestY, Math.max(d, 2)), -0.8, 0.8); W.twist = wrapAngle(yaw - w.h);
    w.faceYaw = W.draw > 0.5 ? yaw : null; w.hands = damp(w.hands, 0, 8, dt); this.gun.visible = W.draw > 0.35;
    w.update(dt, { mx: -mx, my: mz, sprint: false, jump: false, crouch: false }, 0, null);
    this.fireT -= dt;
    if (this.rel > 0) { this.rel -= dt; W.reload = clamp(1 - this.rel / 1.5, 0, 1); if (this.rel <= 0) { this.mag = 12; W.reload = 0; } return; }
    if (aim && W.aimK > 0.85 && W.draw > 0.85 && this.fireT <= 0) {
      this.fireT = 0.5 + Math.random() * 0.45; this.mag--; if (this.mag <= 0) { this.rel = 1.5; ctx.audio.reloadSound && ctx.audio.reloadSound(1.5, 'pistol'); return; }
      this.shoot(ctx, P, d, tY);
    }
  }
  shoot(ctx, P, d, tY) {
    const g = this.gun, W = this.W, H = this.H, fx = ctx.fx;
    g.updateMatrixWorld(true); _v.copy(g.userData.muzzle).applyMatrix4(g.matrixWorld); const mx = _v.x, my = _v.y, mz = _v.z;
    let p = 0.58 - d / 40 - (P.crouching ? 0.12 : 0) - Math.min(0.2, (P.speed || 0) * 0.04); p = clamp(p, 0.08, 0.6) * (this.t < 1.5 ? 0.5 : 1) * H.type.aim;
    const hit = Math.random() < p; let ex = P.x, ey = tY, ez = P.z;
    if (!hit) { const k = 0.6 + Math.random() * 1.0, a = Math.random() * 6.283; ex += Math.cos(a) * k; ez += Math.sin(a) * k; ey += (Math.random() - 0.5) * 1.0; }
    const L = Math.hypot(ex - mx, ey - my, ez - mz) || 1, tr = H.env.interior.trace(mx, my, mz, (ex - mx) / L, (ey - my) / L, (ez - mz) / L, L + 4), bt = hit ? L : Math.min(L + 4, tr.t);
    const bx = mx + (ex - mx) / L * bt, by = my + (ey - my) / L * bt, bz = mz + (ez - mz) / L * bt;
    fx.tracer(mx, my, mz, bx, by, bz, 0.035, 0.07); fx.flash(mx, my, mz, 0.16, 0.05, 3.5); W.recoil = Math.min(1.2, W.recoil + 0.45);
    for (let i = 0; i < 2; i++) fx.spark(bx, by, bz, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.3);
    ctx.audio.copShot && ctx.audio.copShot(1, mx, my, mz); H.env.shake && H.env.shake(0.04);
    if (hit && tr.t >= L - 0.4) H.env.hurt(H.type.dmg);
  }
  dispose() {
    const w = this.walker, sc = this.H.env.scene; w.show(false); sc.remove(w.mesh); sc.remove(w.blob); if (this.gun) { sc.remove(this.gun); }
    if (w.person) for (const k in w.person.mats) { const m = w.person.mats[k]; for (const t of [m.map, m.normalMap, m.roughnessMap]) t && t.dispose(); }
  }
}

export class Heist {
  // env: { scene, interior, walker, arsenal, melee, audio, hud, fx, police, toast(text, secs), startWanted(), hurt(dmg), shake(v), cash }
  constructor(env) { this.env = env; this.active = false; this.actors = []; this.loot = 0; this.task = null; this.room = null; this.type = null; this.alarm = false; }
  get prompt() { return this._prompt || ''; }
  toast(t, s = 1.4) { this.env.toast && this.env.toast(t, s); }
  pressDelay() { const t = this.type; return t.press[0] + Math.random() * (t.press[1] - t.press[0]); }
  begin(venue, type) {
    this.end(); const I = this.env.interior, R = this.room = I.room; this.venue = venue; this.type = type; this.seed = (venue.seed ?? 1) >>> 0;
    this.active = true; this.loot = 0; this.task = null; this.alarm = false; this.alarmT = 0; this.dispatched = false; this.dispatchT = -1; this.suspect = 0; this.disabledT = 0; this.keycard = false; this.violenceT = 0; this.heardT = 0; this.doneItems = 0; this.value = 0;
    this.camSeen = 0; this.pulse = 0; this.lastBeep = 0; this.stats = { taken: 0, kills: 0 };
    this.shoutT = 0; this.shoutCD = 0; this.runners = 0; this.escapedN = 0; this.kg = 0; this.drill = null; this.copT = 0; this.copsIn = 0; this.copWave = 0; this.left = 0;
    this.actors = R.spots.map((s, i) => new Actor(this, s, i));
    for (const it of R.items) { it.hit = (dmg, info) => { if (it.type === 'case' && it.state === 'ready') this.smash(it); }; it.alive = false; it.kind = 'case'; if (it.type === 'case') it.alive = true; }
  }
  end() {
    if (this.drill) { this.env.scene.remove(this.drill.obj); this.drill = null; }
    for (const a of this.actors) a.dispose(); this.actors.length = 0; this.active = false; this.task = null; this._prompt = ''; this.room = null;
    if (this.env.interior.room) for (const L of this.env.interior.lights) L.color.set(0xfff1d8);
  }
  // Melee targets: the people (and the glass cases): see melee.js.
  targets() { if (!this.active) return null; const out = []; for (const a of this.actors) if (a.alive && !a.remove) out.push(a); for (const it of this.room.items) if (it.type === 'case' && it.state === 'ready') out.push(it); return out; }
  // A ray against the people and the cases: the nearest one in front of it.
  rayActors(ox, oy, oz, dx, dy, dz, maxT) {
    if (!this.active) return null; let best = maxT, ref = null; const hl = Math.hypot(dx, dz);
    for (const a of this.actors) {
      if (!a.alive || a.remove) continue; const ex = a.x - ox, ez = a.z - oz, s = (ex * dx + ez * dz) / (hl || 1); if (hl < 1e-6 || s < 0) continue; const d2 = ex * ex + ez * ez - s * s, r = 0.42; if (d2 > r * r) continue;
      const t = (s - Math.sqrt(r * r - d2)) / hl, y = oy + dy * t, top = a.walker.crouch > 0.5 ? 1.25 : 1.85; if (t >= 0 && t < best && y > a.y - 0.1 && y < a.y + top) { best = t; ref = a; }
    }
    for (const it of this.room.items) {
      if (it.type !== 'case' || it.state !== 'ready') continue; const x0 = it.x - it.sx, x1 = it.x + it.sx, z0 = it.z - it.sz, z1 = it.z + it.sz, y0 = this.room.oy + 0.9, y1 = this.room.oy + it.h;
      let tmin = 0, tmax = best; const o = [ox, oy, oz], d = [dx, dy, dz], lo = [x0, y0, z0], hi = [x1, y1, z1]; let ok = true;
      for (let i = 0; i < 3 && ok; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) ok = false; continue; } let a1 = (lo[i] - o[i]) / d[i], a2 = (hi[i] - o[i]) / d[i]; if (a1 > a2) [a1, a2] = [a2, a1]; tmin = Math.max(tmin, a1); tmax = Math.min(tmax, a2); if (tmin > tmax) ok = false; }
      if (ok && tmin < best) { best = tmin; ref = it; }
    }
    return ref ? { t: best, ref } : null;
  }
  // ---- The people on the floor ---------------------------------------------------------------------------------------------------------------------
  // How fast a hostage's nerve comes back (per second; 1 is a run for the door): about 20 s left alone, slower close to you, none with the gun on them,
  // quicker in the bigger places and once the alarm is going.
  nerveRate(a, d, ctx) {
    if (ctx.aimedAt(a)) return -0.25;
    const near = d < 4 ? 0.25 : d < 9 ? 0.7 : d < 16 ? 1.1 : 1.5;
    return near * (1 + 0.08 * (this.type.tier || 1)) * (this.alarm ? 1.25 : 1) / 20;
  }
  // Somebody got out of the door: the police are told now, not when the alarm would have told them.
  escaped(a) {
    this.escapedN++; this.toast(a.role === 'customer' ? 'SOMEONE GOT OUT: THE POLICE ARE ON THEIR WAY' : 'THEY GOT OUT: THE POLICE ARE ON THEIR WAY', 2);
    const soon = Math.max(2, (this.type.delay || 6) * 0.5);
    if (!this.alarm) this.alarmNow('A HOSTAGE GOT OUT', soon); else if (!this.dispatched && this.dispatchT > soon) this.dispatchT = soon;
  }
  // "Everybody down!" Everyone near enough to hear goes to the floor (most of those running for it too), and staff keep their hands up longer. The
  // guards hear it as well. (A hook for a voice line: env.say('shout').)
  shout() {
    if (!this.active) return false; if (this.shoutCD > 0) return true;
    const P = this.env.walker, R = this.room; let n = 0; this.shoutCD = 2.2; this.shoutT = 3;
    for (const a of this.actors) {
      if (!a.alive || a.remove || a.armed || a.cop) continue; const d = Math.hypot(a.x - P.x, a.z - P.z); if (d > 18) continue;
      if (a.role === 'customer') {
        if (a.state === 'flee') { if (Math.hypot(R.exit.x - a.x, R.exit.z - a.z) > 2.4 && Math.random() < 0.85) { a.state = 'cower'; a.nerve = 0; n++; } }
        else { a.state = 'cower'; a.nerve = Math.min(a.nerve, 0.05); a.t = 0; n++; }
      } else {
        if (a.state === 'idle') a.react(); if (a.pressT != null && a.press0) a.pressT = Math.min(a.press0, a.pressT + a.press0 * 0.5); n++;
      }
    }
    this.heardT = Math.max(this.heardT, 1.5);
    this.toast(n ? 'EVERYBODY DOWN!' : 'NOBODY HEARD YOU', 1.1); this.env.say && this.env.say('shout'); this.env.shake && this.env.shake(0.05);
    return true;
  }
  get hostages() { let n = 0; for (const a of this.actors) if (a.alive && !a.remove && !a.armed && !a.cop && (a.state === 'cower' || a.state === 'hands' || a.state === 'serve')) n++; return n; }
  get crowd() { let m = 0; for (const a of this.actors) if (a.alive && !a.remove) m = Math.max(m, a.crack); return m; }
  // ---- The police come in ---------------------------------------------------------------------------------------------------------------------------
  // Twelve seconds after they arrive outside, then every fifteen: two at a time through the front door (more in the bigger places), armed.
  spawnCops(n) {
    const R = this.room, P = this.env.walker;
    for (let k = 0; k < n; k++) {
      const spot = { role: 'cop', armed: true, x: R.exit.x + (k % 2 ? 0.9 : -0.9), z: R.exit.z + 1.4 + k * 0.6, face: Math.atan2(P.x - R.exit.x, P.z - R.exit.z) };
      const a = new Actor(this, spot, 100 + this.copsIn); a.state = 'fight'; a.t = 0; this.actors.push(a); this.copsIn++;
    }
    this.toast(this.copWave++ ? 'MORE POLICE COMING IN' : 'THE POLICE ARE COMING IN', 1.8); this.env.audio.clang && this.env.audio.clang(4);
  }
  // ---- Events ------------------------------------------------------------------------------------------------------------------------------------
  violence(who) { this.violenceT = 8; this.heardT = Math.max(this.heardT, 3); }
  gunshot() { this.heardT = 5; this.violenceT = 8; }
  alarmNow(reason, delay = 0) {
    if (this.alarm && this.dispatched) return;
    if (!this.alarm) { this.alarm = true; this.alarmT = 0; this.toast('ALARM: ' + reason, 2.4); }
    if (this.dispatchT < 0) this.dispatchT = Math.max(0, delay);
  }
  smash(it) {
    if (it.state !== 'ready') return; it.state = 'open'; it.label = it.grab || 'GRAB THE JEWELS'; it.dur = 0; it.alive = false;
    if (it.glass) it.glass.visible = false; this.env.audio.clang && this.env.audio.clang(6); this.env.audio.beep && this.env.audio.beep(2400, 0.05, 0.2);
    for (let k = 0; k < 8; k++) this.env.fx.spark(it.x + (Math.random() - 0.5) * it.sx, this.room.oy + 1.2, it.z + (Math.random() - 0.5) * it.sz, (Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.7);
    this.violence(); if (this.disabledT <= 0) this.alarmNow('GLASS BROKEN', this.type.delay);
  }
  // ---- The things to do --------------------------------------------------------------------------------------------------------------------------------
  // Which thing is the player at (within its reach and not behind a wall)? And what stops it being done?
  nearest() {
    const P = this.env.walker, R = this.room; let best = null, bd = 1e9;
    for (const it of R.items) {
      if (it.state === 'done' || it.state === 'taken') continue; const d = Math.hypot(it.x - P.x, it.z - P.z); if (!(d < it.r && d < bd && Math.abs(P.y - (R.oy)) < 3)) continue;
      if (it.state === 'drilling') { const D = this.drill; if (D && D.it === it && D.jammed) { bd = d; best = { id: 'fixdrill', type: 'fixdrill', label: 'FREE THE DRILL', dur: 1.3, r: it.r, x: it.x, z: it.z, y: it.y, state: 'ready', vault: it }; } continue; }
      bd = d; best = it;
    }
    // A shop that sells things (the jeweller, the clothing store): at the counter, while nobody is being robbed (no alarm, no violence, no gun out) and
    // someone is there to serve you, the use button opens what is for sale (life.js): that comes first (robbing the till starts with a gun out).
    const SELLS = { jeweller: 'jewellery', clothes: 'clothes', guns: 'guns' }[this.type && this.type.kind];
    if (SELLS && !this.alarm && !(this.violenceT > 0) && !(this.env.arsenal && this.env.arsenal.drawn)) for (const a of this.actors) {
      if (!a.alive || a.remove || a.state !== 'idle' || !/clerk|owner/.test(a.role)) continue; const d = Math.hypot(a.x - P.x, a.z - P.z);
      if (d < 3.2) { bd = 0; best = { id: 'buy', type: 'buy', x: a.x, z: a.z, r: 3, label: SELLS === 'jewellery' ? 'BUY JEWELLERY' : SELLS === 'guns' ? 'BUY GUNS AND MORE' : 'BUY CLOTHES', shop: SELLS }; }
    }
    // The manager (when he has his hands up): his key card.
    if (!this.keycard) for (const a of this.actors) if (a.role === 'manager' && a.alive && a.state === 'hands') { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < 1.9) { bd = d; best = { id: 'keycard', type: 'keycard', label: 'TAKE THE KEY CARD', dur: 1.2, r: 1.9, x: a.x, z: a.z, y: R.oy + 1, state: 'ready', actor: a }; } }
    return best;
  }
  blocker(it) {                                                                                                // why not yet?
    const P = this.env.walker;
    if (it.type === 'buy') return null;
    if (it.staff || it.type === 'keycard') { for (const a of this.actors) if (a.alive && !a.remove && (a.role === 'clerk' || a.role === 'teller' || a.role === 'owner') && (a.state === 'idle') && Math.hypot(a.x - it.x, a.z - it.z) < 6) return 'THE ' + a.role.toUpperCase() + ' IS WATCHING: THREATEN OR KNOCK THEM OUT'; }
    if (it.type === 'case' && it.state === 'ready') return null;
    if (it.type === 'stack' && it.locked) return 'THE VAULT IS SHUT';
    if (it.type === 'art' && it.laser && this.disabledT <= 0) { if (this.insideLasers(it)) return null; }
    return null;
  }
  insideLasers(it) { return true; }
  use() {
    if (!this.active) return false; const P = this.env.walker, R = this.room;
    if (this.dialing) { this.setNumber(); return true; }
    if (Math.hypot(R.exit.x - P.x, R.exit.z - P.z) < 1.7) return 'exit';
    if (this.task) { if (this.task.kind === 'serve' && this.task.actor.state === 'serve') this.task.actor.state = 'hands'; this.task = null; return true; }
    const it = this.nearest(); if (!it) return false;
    if (it.type === 'buy') { this.env.shop && this.env.shop(it.shop); return true; }
    const why = this.blocker(it); if (why) { this.toast(why, 1.6); return true; }
    if (it.type === 'case') { if (it.state === 'ready') this.smash(it); this.finish(it); return true; }          // (one press: smash and grab)
    if (this.kg >= BAG_KG - 0.05 && it.value > 0) { this.toast('THE BAG IS FULL (' + BAG_KG + ' KG)', 1.6); return true; }
    if (it.type === 'safe') { this.startDial(it); return true; }
    if (it.type === 'vault' && !this.keycard) { this.placeDrill(it); return true; }
    // A till or a drawer with somebody behind it, hands up: they empty it for you, while the gun stays on them.
    if (it.staff) { const a = this.server(it); if (a) { a.state = 'serve'; a.serveAt = { x: it.x, z: it.z }; this.task = { it, kind: 'serve', actor: a, t: 0, dur: it.dur * 0.8, hold: false }; this.toast('EMPTY IT. NOW.', 1); return true; } }
    const dur = it.type === 'vault' ? 3 : it.dur;
    this.task = { it, t: 0, dur }; if (it.type === 'vault') this.env.audio.clang && this.env.audio.clang(3);
    return true;
  }
  server(it) { let best = null, bd = 6; for (const a of this.actors) { if (!a.alive || a.remove || a.armed || a.cop || a.role === 'customer' || a.state !== 'hands') continue; const d = Math.hypot(a.x - it.x, a.z - it.z); if (d < bd) { bd = d; best = a; } } return best; }
  // ---- The safe's dial ---------------------------------------------------------------------------------------------------------------------------
  get dialing() { return !!(this.task && this.task.kind === 'dial'); }
  startDial(it) {
    const r = () => (Math.random() * 100) | 0, a = r(); let b = r(), c = r(); if (Math.abs(b - a) < 12) b = (b + 40) % 100; if (Math.abs(c - b) < 12) c = (c + 40) % 100;
    this.task = { it, kind: 'dial', combo: [a, b, c], idx: 0, pos: (a + 50) % 100, set: [], held: 0, dir: 0, lastN: -1, wrong: 0, feel: 0, t: 0, dur: 1 };
    this.env.audio.clang && this.env.audio.clang(2);
    if (!this.dialTip) { this.dialTip = 1; this.toast('TURN THE DIAL: LISTEN FOR THE HEAVY CLICK, THEN SET IT', 2.6); }
  }
  dialOn(T) { const c = T.combo[T.idx], d = Math.abs(((T.pos - c) % 100 + 150) % 100 - 50); return d <= 1.25; }
  // Turned by the left and right keys or the stick (a tap moves it a number or two; held, it speeds up); forward or back walks away from it.
  turn(mx, my, dt) {
    const T = this.task; if (!T || T.kind !== 'dial') return;
    T.feel = Math.max(0, T.feel - dt * 3);
    if (Math.abs(my) > 0.6) { this.task = null; return; }
    if (Math.abs(mx) < 0.08) { T.held = 0; return; }
    const s = Math.sign(mx); T.held = s === T.dir ? T.held + dt : 0; T.dir = s;
    const speed = Math.abs(mx) < 0.95 ? Math.abs(mx) * 20 : 2.5 + Math.min(1, T.held / 1.1) ** 2 * 24;
    T.pos = ((T.pos + s * speed * dt) % 100 + 100) % 100;
    const n = Math.round(T.pos) % 100, A = this.env.audio;
    if (n !== T.lastN) { T.lastN = n; const on = this.dialOn(T); if (on) T.feel = 1; A.beep && A.beep(on ? 420 : 3000 + Math.random() * 300, on ? 0.06 : 0.012, on ? 0.4 : 0.05); }
  }
  setNumber() {
    const T = this.task, A = this.env.audio;
    if (this.dialOn(T)) {
      T.set.push(T.combo[T.idx]); T.idx++; A.clang && A.clang(2.5);
      if (T.idx >= 3) { this.toast('THE SAFE IS OPEN', 1.2); this.finish(T.it); } else this.toast('NUMBER ' + T.idx + ' OF 3', 0.8);
    } else {
      T.wrong++; T.pos = (T.pos + 25 + Math.random() * 50) % 100; A.beep && A.beep(140, 0.25, 0.3);
      if (T.wrong >= 4 && this.disabledT <= 0) { this.alarmNow('THE SAFE\'S ALARM', this.type.delay); this.toast('TOO MANY WRONG NUMBERS: THE SAFE\'S ALARM', 1.8); T.wrong = 0; }
      else this.toast('WRONG NUMBER: THE DIAL SLIPS', 1);
    }
  }
  // ---- The vault drill -------------------------------------------------------------------------------------------------------------------------
  placeDrill(it) {
    const D0 = this.drill; if (D0 && D0.it.state === 'drilling') { this.toast('THE DRILL IS ON ANOTHER VAULT', 1.6); return; }
    if (D0) this.env.scene.remove(D0.obj);
    it.state = 'drilling'; const obj = drillMesh(), dr = it.door;
    if (dr) obj.position.set(dr.x, dr.y, dr.z - dr.out * 0.14), obj.rotation.y = dr.out > 0 ? 0 : Math.PI; else obj.position.set(it.x, this.room.oy + 1.1, it.z);
    this.env.scene.add(obj);
    this.drill = { it, t: 0, dur: it.dur + 4, jamAt: 6 + Math.random() * 5, jammed: false, obj, beepT: 0 };
    if (this.disabledT <= 0) this.alarmNow('DRILLING', this.type.delay);
    this.toast(this.drillTip ? 'THE DRILL IS ON' : 'THE DRILL IS ON: 30 S. IT WILL JAM: COME BACK AND FREE IT', 2.4); this.drillTip = 1;
    this.env.audio.clang && this.env.audio.clang(3);
  }
  updateDrill(dt, P) {
    const D = this.drill; if (!D) return;
    if (D.it.state !== 'drilling') { if (!D.removed) { D.removed = true; this.env.scene.remove(D.obj); } return; }
    const A = this.env.audio, near = Math.hypot(D.it.x - P.x, D.it.z - P.z) < 14, bit = D.obj.userData.bit;
    D.beepT -= dt;
    if (D.jammed) { if (D.beepT <= 0) { D.beepT = 0.4; D.hi = !D.hi; if (near) A.beep && A.beep(D.hi ? 1650 : 1240, 0.12, 0.18); } return; }
    D.t += dt; if (bit) bit.rotation.z += dt * 40;
    if (D.beepT <= 0) { D.beepT = 0.25; if (near) A.beep && A.beep(170 + Math.random() * 60, 0.05, 0.12); if (Math.random() < 0.5) { const p = D.obj.position; this.env.fx.spark(p.x, p.y, p.z + (D.it.door ? D.it.door.out * 0.3 : 0), (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.4); } }
    if (D.t >= D.jamAt && D.t < D.dur - 2) { D.jammed = true; D.jamAt = D.t + 7 + Math.random() * 6; this.toast('THE DRILL HAS JAMMED', 1.6); A.clang && A.clang(2); }
    if (D.t >= D.dur) { this.finish(D.it); this.env.scene.remove(D.obj); D.removed = true; }
  }
  get drillK() { const D = this.drill; return D && D.it.state === 'drilling' ? clamp(D.t / D.dur, 0, 1) : -1; }
  finish(it) {
    if (this.task && this.task.kind === 'serve' && this.task.actor.state === 'serve') this.task.actor.state = 'hands';
    this.task = null;
    switch (it.type) {
      case 'fixdrill': { const D = this.drill; if (D) { D.jammed = false; this.toast('THE DRILL IS GOING AGAIN', 1); this.env.audio.clang && this.env.audio.clang(3); } break; }
      case 'till': case 'drawer': case 'safe': case 'stack': this.take(it); break;
      case 'case': if (this.take(it) && it.state === 'taken' && it.gems) it.gems.visible = false; break;
      case 'art': if (this.take(it) && it.loud && this.disabledT <= 0) this.alarmNow('PRESSURE PLATE', this.type.delay); break;
      case 'vault': { this.openVault(it); if (it.obj) it.obj.visible = false; this.toast('THE VAULT IS OPEN', 1.6); this.env.audio.clang && this.env.audio.clang(8); break; }
      case 'panel': { it.state = 'done'; this.disabledT = 55; for (const l of this.room.lasers) l.on = false; this.toast('SECURITY OFF FOR 55 SECONDS', 2.2); break; }
      case 'keycard': { this.keycard = true; this.toast('KEY CARD: THE VAULT WILL OPEN FASTER', 2); break; }
    }
  }
  // Into the bag, if it fits: cash and gold can be taken in part (the rest left behind), a painting or a bronze only whole.
  take(it) {
    const kg = kgOf(it), room = BAG_KG - this.kg; let k = 1;
    if (kg > room + 1e-6) {
      if (!divisible(it) || room < 0.3) { this.toast(room < 0.3 ? 'THE BAG IS FULL (' + BAG_KG + ' KG)' : 'TOO HEAVY: ' + Math.round(kg) + ' KG, ' + Math.round(room) + ' KG LEFT IN THE BAG', 1.8); return false; }
      k = room / kg;
    }
    const v = Math.round(it.value * k); this.loot += v; this.value += v; this.kg = Math.min(BAG_KG, this.kg + kg * k); this.stats.taken++;
    if (k < 1) { it.value -= v; this.left += it.value; this.toast('+ $' + v.toLocaleString('en-US') + ': THE BAG IS FULL, $' + it.value.toLocaleString('en-US') + ' LEFT', 2); }
    else { it.state = 'taken'; if (it.obj) it.obj.visible = false; if (it.gems) it.gems.visible = false; this.toast('+ $' + v.toLocaleString('en-US'), 1.2); }
    this.env.audio.beep && (this.env.audio.beep(1400, 0.05, 0.2), setTimeout(() => this.env.audio.beep(2100, 0.07, 0.2), 70));
    return true;
  }
  // The bag slows you: nothing at all empty, about a third off your pace when full.
  get loadK() { return 1 - 0.38 * Math.pow(clamp(this.kg / BAG_KG, 0, 1), 1.3); }
  // A vault door is open (drilled, key card, or blown off): the way in is clear and the money in that vault (only that one) can be taken.
  openVault(it) { it.state = 'done'; if (it.box) it.box.dead = true; for (const s of this.room.items) if (s.type === 'stack' && (it.vid === undefined || s.vault === it.vid)) s.locked = false; if (this.task && this.task.it === it) this.task = null; }
  // A rocket or a grenade went off in here (weapons.js): a vault door near it is blown off its hinges and falls, glass cases near it shatter, and the people
  // near it are thrown down. The alarm goes, of course. (Inside, an explosion stops at the room: nothing in the street below is touched.)
  blast(x, y, z, radius, dmg) {
    if (!this.active) return; const R = this.room; let doors = 0;
    for (const it of R.items) {
      if (it.type === 'vault' && it.state !== 'done' && it.door) {
        const d = Math.hypot(it.door.x - x, it.door.y - y, it.door.z - z); if (d > 3.6) continue;
        this.openVault(it); doors++;
        if (it.obj) it.fly = { t: 0, x0: it.obj.position.x, y0: it.obj.position.y, z0: it.obj.position.z, out: it.door.out, spin: (Math.random() - 0.5) * 0.8 };
        const fx = this.env.fx; for (let k = 0; k < 14; k++) fx.spark(it.door.x, it.door.y, it.door.z, (Math.random() - 0.5) * 9, Math.random() * 6, -it.door.out * (3 + Math.random() * 6), 0.9);
        for (let k = 0; k < 6; k++) fx.puff(it.door.x + (Math.random() - 0.5) * 2, it.door.y + Math.random(), it.door.z - it.door.out * Math.random() * 2, 0, 0.6, -it.door.out * 0.8, 0.9, 2.2, 0.32, 0.3, 3);
      } else if (it.type === 'case' && it.state === 'ready' && Math.hypot(it.x - x, it.z - z) < 4) this.smash(it);
    }
    for (const a of this.actors) { if (!a.alive || a.remove) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < radius * 0.6) { const f = 1 - d / (radius * 0.6), n = d > 0.1 ? d : 1; a.hit(dmg * f, { dir: { x: (a.x - x) / n, z: (a.z - z) / n }, knock: 1 }); } }
    const P = this.env.walker, dp = Math.hypot(P.x - x, P.z - z); if (dp < radius * 0.5 && this.env.hurt) this.env.hurt(dmg * 0.1 * (1 - dp / (radius * 0.5)));
    this.violence(); this.heardT = 6;
    if (doors) { this.toast(doors > 1 ? doors + ' VAULTS BLOWN OPEN' : 'VAULT BLOWN OPEN', 1.8); this.env.audio.clang && this.env.audio.clang(10); }
    if (this.disabledT <= 0 || doors) this.alarmNow(doors ? 'VAULT DOOR BLOWN' : 'EXPLOSION', this.type.delay);
  }
  // ---- Every frame -------------------------------------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!this.active) return; const { walker: P, arsenal, interior: I } = this.env, R = this.room;
    this.violenceT = Math.max(0, this.violenceT - dt); this.heardT = Math.max(0, this.heardT - dt); this.disabledT = Math.max(0, this.disabledT - dt); this.suspect = Math.max(0, this.suspect - dt * 0.5);
    this.shoutT = Math.max(0, this.shoutT - dt); this.shoutCD = Math.max(0, this.shoutCD - dt);
    if (this.disabledT <= 0 && R.lasers.length && !R.lasers[0].on) for (const l of R.lasers) l.on = true;
    const carrying = this.loot > 0, near = it => Math.hypot(it.x - P.x, it.z - P.z) < 2.6;
    const drawn = arsenal.cur >= 0 && arsenal.draw > 0.6, aimK = arsenal.aimK;
    const suspicious = drawn || carrying || (R.items.some(it => it.laser && it.state !== 'taken' && near(it))) || (this.task && this.task.it.loud);
    const ctx = {
      P, drawn, suspicious, heard: this.heardT, violence: this.violenceT, threatNow: drawn, audio: this.env.audio, fx: this.env.fx,
      aimedAt: a => {                                                                                         // is the gun (or knife) on this one?
        if (!drawn) return false; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d < 0.01) return true; const ap = arsenal.aimPoint, adx = ap.x - P.x, adz = ap.z - P.z;
        if (arsenal.hud.melee) return d < 2.4 && Math.abs(wrapAngle(Math.atan2(dx, dz) - P.h)) < 0.7;
        return d < 16 && Math.abs(wrapAngle(Math.atan2(dx, dz) - Math.atan2(adx, adz))) < 0.3 && aimK > 0.3;
      },
    };
    for (const a of this.actors) a.update(dt, ctx);
    this.actors = this.actors.filter(a => { if (a.remove) { a.dispose(); return false; } return true; });
    // Cameras: they see only what they would call a crime, and only while the security is on.
    if (this.disabledT <= 0 && R.cams.length) {
      let seen = false;
      for (const c of R.cams) {
        const yaw = c.yaw + Math.sin(I.t * 0.45 + c.x) * c.sweep, dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz);
        c.cur = yaw; if (d > c.range) continue; if (Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) > c.fov) continue;
        const dy = P.y + 1.3 - c.y, r = I.trace(c.x, c.y, c.z, dx / d, dy / d, dz / d, d + 0.2); if (r.t < d - 0.4) continue;
        seen = true;
      }
      if (seen && suspicious) { this.camSeen += dt; this.suspect = Math.max(this.suspect, this.camSeen / 2.2); if (this.camSeen > 2.2) this.alarmNow('CAMERAS', this.type.delay); } else this.camSeen = Math.max(0, this.camSeen - dt);
    }
    // Lasers.
    if (this.disabledT <= 0) for (const l of R.lasers) {
      if (!l.on) continue; const ax = l.a[0], az = l.a[1], bx = l.b[0], bz = l.b[1], vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1, t = clamp(((P.x - ax) * vx + (P.z - az) * vz) / L2, 0, 1), d = Math.hypot(P.x - (ax + vx * t), P.z - (az + vz * t));
      const top = P.y + (P.crouching ? 1.15 : 1.78); if (d < 0.32 && l.y > P.y + 0.05 && l.y < top) { this.alarmNow('LASER TRIPPED', this.type.delay); break; }
    }
    // The task in hand.
    const T = this.task;
    if (T && T.kind === 'dial') { if (P.down > 0.3 || Math.hypot(T.it.x - P.x, T.it.z - P.z) > T.it.r * 1.6) this.task = null; }               // (knocked off it, or walked away)
    else if (T && T.kind === 'serve') {
      // Somebody emptying it for you: only while the gun is on them (or you are right beside them), and only while they are still there.
      const a = T.actor, d = Math.hypot(T.it.x - P.x, T.it.z - P.z);
      if (!a.alive || a.remove || a.state !== 'serve' || d > 12) { if (a.state === 'serve') a.state = 'hands'; this.task = null; }
      else { T.hold = !(ctx.aimedAt(a) || Math.hypot(a.x - P.x, a.z - P.z) < 2.2); if (!T.hold) { T.t += dt; if (T.t >= T.dur) this.finish(T.it); } }
    } else if (T) {
      const it = T.it, d = Math.hypot(it.x - P.x, it.z - P.z);
      if (d <= it.r * 1.25 && P.down < 0.3) { T.t += dt; if (T.t >= T.dur) this.finish(it); } else if (d > it.r * 2) this.task = null;
    }
    this.updateDrill(dt, P);
    // The police, once they are outside, come in.
    if (this.dispatched) {
      this.copT += dt; const max = 2 + (this.type.tier || 1) * 2, at = 12 + this.copWave * 15;
      if (this.copT >= at && this.copsIn < max) this.spawnCops(Math.min(2 + ((this.type.tier || 1) >= 4 ? 1 : 0), max - this.copsIn));
    }
    // Vault doors blown off: thrown out into the corridor, tipping over, and down flat on the floor.
    for (const it of R.items) {
      const F = it.fly; if (!F || F.t >= 1) continue; F.t = Math.min(1, F.t + dt / 0.7); const s = F.t, o = it.obj;
      o.position.set(F.x0 + F.spin * s * 1.5, R.oy + 0.2 + (F.y0 - R.oy - 0.2) * (1 - s * s) + Math.sin(s * Math.PI) * 0.8, F.z0 - F.out * s * 2.6);
      o.rotation.set(-F.out * s * Math.PI / 2, 0, F.spin * s * 2);
      if (F.t >= 1) this.env.audio.clang && this.env.audio.clang(6);
    }
    // The alarm: a bell, red lights, and the police on the way.
    if (this.alarm) {
      this.alarmT += dt; this.pulse = (Math.sin(this.alarmT * 7) + 1) / 2;
      for (const L of I.lights) L.color.setRGB(1, 0.3 + 0.7 * (1 - this.pulse), 0.25 + 0.7 * (1 - this.pulse));
      if (this.alarmT - this.lastBeep > 0.42) { this.lastBeep = this.alarmT; this.env.audio.beep && this.env.audio.beep(this.alarmT % 0.84 < 0.42 ? 1180 : 880, 0.2, 0.12); }
      if (this.dispatchT >= 0 && !this.dispatched) { this.dispatchT -= dt; if (this.dispatchT <= 0) { this.dispatched = true; this.env.startWanted(this.type.stars); } }
    }
    // The prompt: what the use button will do here.
    const exitD = Math.hypot(R.exit.x - P.x, R.exit.z - P.z), it = this.task ? this.task.it : this.nearest();
    this._prompt = this.dialing ? 'SET THE NUMBER' : this.task ? 'STOP' : exitD < 1.7 ? 'LEAVE' : it ? it.label : '';
    this._blocked = it && !this.task ? this.blocker(it) : this.task && this.task.kind === 'serve' && this.task.hold ? 'KEEP THE GUN ON THEM' : null;
  }
  get progress() { const T = this.task; return !T ? -1 : T.kind === 'dial' ? T.idx / 3 : clamp(T.t / Math.max(0.01, T.dur), 0, 1); }
}
// The drill on a vault door: a yellow case with a handle, and the bit (which turns while it works).
let drillParts = null;
function drillMesh() {
  if (!drillParts) drillParts = { body: new THREE.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.5, metalness: 0.1 }), dark: new THREE.MeshStandardMaterial({ color: 0x23252a, roughness: 0.6, metalness: 0.4 }), steel: new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 0.9 }) };
  const M = drillParts, g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.34, 0.3, 0.46), M.body, 0, 0, -0.32); add(new THREE.BoxGeometry(0.08, 0.2, 0.22), M.dark, 0, 0.24, -0.34);
  add(new THREE.BoxGeometry(0.5, 0.06, 0.06), M.dark, 0, -0.18, -0.2); add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), M.dark, 0, -0.62, -0.2);       // (the bracket and the stand)
  const bit = new THREE.Group(); bit.position.set(0, 0, -0.08); g.add(bit);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 8), M.steel); b.rotation.x = Math.PI / 2; bit.add(b);
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.2), M.steel); bit.add(f);
  g.userData.bit = bit; g.traverse(o => o.layers && o.layers.enable(1));
  return g;
}
// The bag on your back while it has anything in it (in the building and out in the street until it is banked): a black holdall across the
// shoulder blades, fuller the heavier it is. Placed every frame from the character's upper spine (so it leans and turns with them, whatever the pose).
const _b0 = new THREE.Vector3(), _b1 = new THREE.Vector3(), _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _bm = new THREE.Matrix4();
export function wearBag(walker, kg) {
  const P = walker.person, bones = P && P.bones, spine = bones && (bones.Bip01_Spine2 || bones.Bip01_Spine1), neck = bones && (bones.Bip01_Neck || bones.Bip01_Head);
  const show = kg > 0.05 && !!spine && !!neck && walker.active && walker.mesh.visible;
  let B = walker._bag;
  if (!B && !show) return null;
  if (!B) {
    B = new THREE.Group();
    const fab = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.85 }), trim = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.46, 12), fab); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.78); body.castShadow = true;
    const ends = [-0.235, 0.235].map(x => { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.127, 0.127, 0.02, 12), trim); e.rotation.z = Math.PI / 2; e.position.x = x; e.scale.set(1, 1, 0.78); return e; });
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.012, 0.03), trim); zip.position.y = 0.123;
    const inner = new THREE.Group(); inner.add(body, ...ends, zip); B.add(inner); B.userData.inner = inner;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.6, 0.012), trim); strap.position.set(0.02, 0.05, 0.27); strap.rotation.z = 0.72; B.add(strap);          // (across the chest)
    B.traverse(o => o.layers && o.layers.enable(1));
    walker._bag = B;
  }
  if (!show) { B.visible = false; return B; }
  if (B.parent !== walker.mesh.parent && walker.mesh.parent) walker.mesh.parent.add(B);
  B.visible = true;
  spine.updateWorldMatrix(true, false); spine.getWorldPosition(_b0); neck.getWorldPosition(_b1);
  _by.subVectors(_b1, _b0); const len = _by.length() || 1; _by.multiplyScalar(1 / len);
  _bz.set(Math.sin(walker.h), 0, Math.cos(walker.h)); _bx.crossVectors(_by, _bz).normalize(); _bz.crossVectors(_bx, _by).normalize();
  _bm.makeBasis(_bx, _by, _bz); B.quaternion.setFromRotationMatrix(_bm);
  B.position.copy(_b0).addScaledVector(_by, len * 0.45).addScaledVector(_bz, -0.17);
  const f = 0.6 + 0.4 * clamp(kg / 25, 0, 1), inner = B.userData.inner; inner.scale.set(1, f, f); inner.position.z = -0.12 * (f - 1);
  return B;
}
