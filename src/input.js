// Controls: keyboard, gamepads, steering wheels with pedals (with a set-up step
// that learns which axis is which), on-screen touch controls and tilt steering.
import { clamp } from './util.js';
import { settings, save } from './store.js';

const WHEEL_RE = /wheel|racing|g29|g920|g923|g27|g25|t300|t150|t248|t128|tmx|t500|t-gt|thrustmaster|fanatec|moza|simagic|driving force|dfgt/i;

export class Input {
  constructor() {
    this.keys = new Set();
    this.touch = { left: false, right: false, gas: false, brake: false, hand: false, nitro: false, fire: false, missile: false, bomb: false, oil: false, smoke: false, shield: false, jump: false, sprint: false, crouch: false, afire: false };
    this.mouse = { left: false, right: false };       // the mouse buttons (on foot: left fires, right aims)
    this.stick = { x: 0, y: 0 };            // the on-screen walking stick (-1..1)
    this.orbit = { dyaw: 0, dpitch: 0 };    // camera turning since the last read, for the camera on foot
    this.footMode = false; this.footZoom = 1;
    this.handlers = {};
    this.padPrev = {};
    this.tilt = { on: false, angle: 0, flip: 1, zero: 0 };
    this.learn = null;
    this.lastDevice = 'keyboard';
    this.wheelSeen = false;
    // Mouse: drag (either button) on the game to look around the car, wheel to zoom.
    this.look = { yaw: 0, pitch: 0, zoom: 1, idle: 0 }; this.dragging = false; this.dragButton = 0;
    // The mouse or trackpad without pointer lock (iPadOS has none, and on a PC it is the state before the first click): on foot with a gun in
    // hand the cursor IS the crosshair, the left button fires, the right button aims, the cursor at the edge of the screen turns the camera, and
    // a two-finger swipe (or the keys J / L) turns it too. With the pointer captured (a click on the game, on a PC) it is the usual mouse look.
    this.cursor = { x: 0, y: 0, inside: false, t: -9 }; this.weaponDrawn = false; this.mouseSeen = false;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { this.cursor.x = e.clientX / innerWidth * 2 - 1; this.cursor.y = -(e.clientY / innerHeight * 2 - 1); this.cursor.inside = true; this.cursor.t = performance.now(); this.mouseSeen = true; } }, { passive: true });
    document.addEventListener('mouseleave', () => { this.cursor.inside = false; });
    document.addEventListener('mouseenter', () => { this.cursor.inside = true; });
    const onGame = t => !!t && (t.id === 'c' || t.id === 'touch');          // (the touch layer lies over the game; a mouse over it still means the game)
    addEventListener('mousedown', e => { if (onGame(e.target)) { this.dragging = true; this.dragButton = e.button; this.lastDevice = 'keyboard'; this.mouseSeen = true; if (e.button === 0) this.mouse.left = true; if (e.button === 2) this.mouse.right = true; } });
    addEventListener('mouseup', e => { this.dragging = false; if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('mousemove', e => {
      const locked = !!document.pointerLockElement;
      // (left button turns the camera too, unless it is firing a gun)
      const turns = locked || (this.dragging && (this.dragButton !== 0 || !this.weaponDrawn) && !(this.dragButton === 2 && this.weaponDrawn));
      if (this.footMode && turns) { this.orbit.dyaw += e.movementX * 0.0045; this.orbit.dpitch += e.movementY * 0.0035; }
      if (!this.dragging) return;
      this.look.yaw = Math.max(-3.2, Math.min(3.2, this.look.yaw - e.movementX * 0.006));
      this.look.pitch = Math.max(-0.4, Math.min(1.1, this.look.pitch + e.movementY * 0.004)); this.look.idle = 0;
    });
    addEventListener('wheel', e => { if (this.footMode && onGame(e.target) && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.orbit.dyaw += e.deltaX * 0.004; return; }   // (a two-finger swipe sideways turns the camera)
      if (onGame(e.target)) this.footZoom = Math.max(0.55, Math.min(2.2, this.footZoom * Math.exp(e.deltaY * 0.001))); if (onGame(e.target)) this.look.zoom = Math.max(0.6, Math.min(1.9, this.look.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: true });
    addEventListener('contextmenu', e => { if (onGame(e.target)) e.preventDefault(); });
    addEventListener('keydown', e => {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (!this.keys.has(e.code)) this.edgeKey(e.code, e);
      this.keys.add(e.code); this.lastDevice = 'keyboard';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      this.emit('any');
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
  }
  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, ...a) { for (const f of this.handlers[name] || []) f(...a); }
  edgeKey(code, e) {
    // F gets in and out of the car (Shift+F is the fullscreen toggle now).
    const map = { KeyT: 'shout', KeyN: 'radio', KeyC: 'camera', KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyE: 'shiftUp', KeyQ: 'shiftDown', Enter: 'confirm', KeyU: 'mute', KeyY: 'buy', KeyM: 'map', Tab: 'map', KeyF: e && e.shiftKey ? 'fullscreen' : 'use' };
    if (map[code]) this.emit(map[code]);
    // The weapons on foot (the game ignores these in the car): R reloads, G throws a grenade, 1 to 4 choose a gun, 0 puts it away.
    if (code === 'KeyR') this.emit('reload'); else if (code === 'KeyG') this.emit('grenade'); else if (code === 'KeyZ' || code === 'KeyB') this.emit('kick'); else if (/^Digit[0-8]$/.test(code)) this.emit('weapon', +code.slice(5));          // (6 to 8: the guns bought at a gun shop)
  }

  // --- Touch ----------------------------------------------------------------
  bindTouch(el) {
    const pointers = new Map();
    const refresh = () => {
      const held = new Set();
      for (const [, p] of pointers) {
        const t = document.elementFromPoint(p.x, p.y), b = t && t.closest && t.closest('[data-k]');
        if (b && el.contains(b)) held.add(b.dataset.k);
      }
      for (const b of el.querySelectorAll('[data-k]')) { const k = b.dataset.k; this.touch[k] = held.has(k); b.classList.toggle('on', held.has(k)); }
    };
    // On foot: a touch on the left half makes a floating walking stick (shown by #t-stick), a touch on the right half turns the camera.
    const stickEl = el.querySelector('#t-stick'), knob = el.querySelector('#t-knob'); let stickId = null, stickC = null, lookId = null, lookLast = null;
    const moveStick = (x, y) => {
      const dx = x - stickC.x, dy = y - stickC.y, r = 56, d = Math.hypot(dx, dy), k = d > r ? r / d : 1;
      this.stick.x = clamp(dx * k / r, -1, 1); this.stick.y = clamp(-dy * k / r, -1, 1);
      if (knob) knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    const endStick = () => { stickId = null; this.stick.x = this.stick.y = 0; if (stickEl) stickEl.classList.remove('on'); if (knob) knob.style.transform = ''; };
    el.addEventListener('pointerdown', e => {
      const tap = e.target.closest('[data-tap]');
      if (tap) { this.emit(tap.dataset.tap); this.emit('any'); return; }
      if (e.pointerType === 'mouse' && !e.target.closest('[data-k]')) return;        // a mouse or trackpad over the touch layer is the mouse (see above), not a finger
      e.preventDefault(); this.lastDevice = 'touch'; this.emit('any');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
      const onButton = e.target.closest('[data-k]');
      if (this.footMode && !onButton) {
        if (e.clientX < innerWidth * 0.5 && stickId === null) { stickId = e.pointerId; stickC = { x: e.clientX, y: e.clientY }; if (stickEl) { stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.classList.add('on'); } moveStick(e.clientX, e.clientY); }
        else if (lookId === null) { lookId = e.pointerId; lookLast = { x: e.clientX, y: e.clientY }; }
        return;
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); refresh();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId === stickId) { e.preventDefault(); moveStick(e.clientX, e.clientY); return; }
      if (e.pointerId === lookId) { e.preventDefault(); this.orbit.dyaw += (e.clientX - lookLast.x) * 0.0055; this.orbit.dpitch += (e.clientY - lookLast.y) * 0.004; lookLast = { x: e.clientX, y: e.clientY }; return; }
      if (!pointers.has(e.pointerId)) return; e.preventDefault(); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); refresh();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => {
      if (e.pointerId === stickId) endStick(); if (e.pointerId === lookId) lookId = null;
      if (pointers.delete(e.pointerId)) refresh();
    });
    this.endStick = endStick;
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('touchstart', e => { if (!e.target.closest('[data-tap]')) e.preventDefault(); }, { passive: false });
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  }

  // --- Tilt -------------------------------------------------------------------
  async enableTilt() {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) {
        const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') return false;
      }
    } catch (e) { return false; }
    if (!this.tiltBound) {
      this.tiltBound = true;
      addEventListener('devicemotion', e => {
        const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
        const a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
        const sx = g.x * Math.cos(a) - g.y * Math.sin(a), sy = g.x * Math.sin(a) + g.y * Math.cos(a);
        // Browsers disagree on the sign; whichever way is "up" while held level wins.
        if (!this.tilt.calibrated) { this.tilt.flip = sy < 0 ? -1 : 1; this.tilt.calibrated = true; }
        this.tilt.angle = Math.atan2(-sx * this.tilt.flip, sy * this.tilt.flip);
      });
    }
    this.tilt.on = true; this.tilt.calibrated = false;
    return true;
  }

  // --- Gamepads and wheels ----------------------------------------------------
  pads() { return navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; }
  padEdge(p, b, name) {
    const k = p.index + ':' + b, now = !!(p.buttons[b] && p.buttons[b].pressed);
    if (now && !this.padPrev[k]) this.emit(name);
    this.padPrev[k] = now;
  }
  startLearn(kind, done) {
    const snap = this.pads().map(p => ({ id: p.id, axes: [...p.axes], buttons: p.buttons.map(b => b.pressed) }));
    this.learn = { kind, snap, done, t0: performance.now() };
  }
  pollLearn() {
    const L = this.learn; if (!L) return;
    for (const p of this.pads()) {
      const s = L.snap.find(q => q.id === p.id); if (!s) continue;
      for (let i = 0; i < p.axes.length; i++) {
        const d = p.axes[i] - s.axes[i];
        if (Math.abs(d) > 0.5) {
          const rest = s.axes[i];
          const full = L.kind === 'steer' ? Math.sign(d) : (rest > 0.5 ? -1 : rest < -0.5 ? 1 : Math.sign(d));
          return this.finishLearn({ type: 'axis', index: i, rest, full, id: p.id });
        }
      }
      for (let i = 0; i < p.buttons.length; i++) if (p.buttons[i].pressed && !s.buttons[i]) return this.finishLearn({ type: 'button', index: i, id: p.id });
    }
  }
  finishLearn(m) {
    const L = this.learn; this.learn = null;
    settings.wheel = { ...(settings.wheel || {}), [L.kind]: m }; save();
    L.done(m);
  }
  axisVal(p, m) {
    if (!m) return 0;
    if (m.type === 'button') return p.buttons[m.index] ? p.buttons[m.index].value || (p.buttons[m.index].pressed ? 1 : 0) : 0;
    const v = p.axes[m.index]; if (v == null) return 0;
    return clamp((v - m.rest) / (m.full - m.rest || 1), 0, 1);
  }

  read(dt) {
    const k = c => this.keys.has(c);
    if (!this.dragging) { this.look.idle += dt; if (this.look.idle > 1.2) { const f = Math.exp(-dt * 3); this.look.yaw *= f; this.look.pitch *= f; } }
    let steer = (k('KeyD') || k('ArrowRight') || this.touch.right ? 1 : 0) - (k('KeyA') || k('ArrowLeft') || this.touch.left ? 1 : 0);
    let gas = k('KeyW') || k('ArrowUp') || this.touch.gas ? 1 : 0;
    let brake = k('KeyS') || k('ArrowDown') || this.touch.brake ? 1 : 0;
    let handbrake = k('Space') || this.touch.hand;
    let nitro = k('ShiftLeft') || k('ShiftRight') || k('KeyN') || this.touch.nitro;
    // The gadgets of the police chase: held states (the chase itself takes the edges).
    const gadgets = {
      fire: k('KeyJ') || k('Digit1') || this.touch.fire, missile: k('KeyK') || k('Digit2') || this.touch.missile, bomb: k('KeyL') || k('Digit3') || this.touch.bomb,
      oil: k('KeyO') || k('Digit4') || this.touch.oil, smoke: k('KeyI') || k('Digit5') || this.touch.smoke, shield: k('KeyH') || k('Digit6') || this.touch.shield,
    };
    let analog = false; const digital = { steer: true, gas: true, brake: true };
    if (this.tilt.on && settings.touchSteer === 'tilt' && this.lastDevice === 'touch') {
      steer = clamp((this.tilt.angle - this.tilt.zero) / 0.45, -1, 1); analog = true; digital.steer = false;
    }
    // On foot: walk with WASD, the arrows, the left stick or the on-screen stick; Shift sprints, Space jumps, Z or Ctrl crouches.
    const foot = {
      mx: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0), my: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
      sprint: k('ShiftLeft') || k('ShiftRight') || this.touch.sprint, jump: k('Space') || this.touch.jump, crouch: k('KeyZ') || k('ControlLeft') || k('ControlRight') || this.touch.crouch,
    };
    if (Math.hypot(this.stick.x, this.stick.y) > 0.05) { foot.mx = this.stick.x; foot.my = this.stick.y; }
    const dyaw = this.orbit.dyaw, dpitch = this.orbit.dpitch; this.orbit.dyaw = this.orbit.dpitch = 0; let kyaw = 0, kpitch = 0;
    if (k('KeyJ') && this.footMode) kyaw -= 1.7 * dt; if (k('KeyL') && this.footMode) kyaw += 1.7 * dt; if (k('KeyI') && this.footMode) kpitch -= 1.2 * dt; if (k('KeyK') && this.footMode) kpitch += 1.2 * dt;
    foot.dyaw = dyaw - kyaw; foot.dpitch = dpitch + kpitch; foot.zoom = this.footZoom;
    // On foot with a gun: X or the left mouse button fires (the mouse needs the pointer captured, which the first click does); V or the right mouse button aims.
    const locked = !!document.pointerLockElement;
    // Cursor aiming: a mouse in use (moved in the last 6 s, nothing touched since) and the pointer not captured.
    const cursorAim = this.footMode && !locked && this.weaponDrawn && this.mouseSeen && this.lastDevice !== 'touch' && this.lastDevice !== 'pad' && this.cursor.inside && performance.now() - this.cursor.t < 6000;
    if (cursorAim) {                                                        // the cursor near a side of the screen turns the camera that way
      const ex = Math.abs(this.cursor.x), ey = Math.abs(this.cursor.y);
      if (ex > 0.78) foot.dyaw += Math.sign(this.cursor.x) * (ex - 0.78) / 0.22 * 1.9 * dt;
      if (ey > 0.82) foot.dpitch -= Math.sign(this.cursor.y) * (ey - 0.82) / 0.18 * 1.1 * dt;
    }
    const arms = { fire: k('KeyX') || (this.mouse.left && (locked || cursorAim)) || this.touch.afire, aim: k('KeyV') || (this.mouse.right && (locked || cursorAim)), sprint: foot.sprint, cursor: cursorAim ? this.cursor : null };
    this.pollLearn();
    const W = settings.wheel || {};
    for (const p of this.pads()) {
      const isWheel = WHEEL_RE.test(p.id) || (W.gas && W.gas.id === p.id);
      if (isWheel && !this.wheelSeen) { this.wheelSeen = true; this.emit('wheel', p.id); }
      if (this.learn) continue;
      let used = false;
      if (isWheel) {
        const sm = W.steer && W.steer.id === p.id ? W.steer : { index: 0, full: 1 };
        const sv = p.axes[sm.index] || 0;
        if (Math.abs(sv) > 0.01) { steer = clamp(sv * (sm.full || 1), -1, 1); analog = true; used = true; digital.steer = false; }
        if (W.gas && W.gas.id === p.id) { const g = this.axisVal(p, W.gas); if (g > 0.03) { gas = Math.max(gas, g); used = true; digital.gas = false; } }
        if (W.brake && W.brake.id === p.id) { const b = this.axisVal(p, W.brake); if (b > 0.03) { brake = Math.max(brake, b); used = true; digital.brake = false; } }
        if (W.shiftUp && W.shiftUp.id === p.id) this.padEdge(p, W.shiftUp.index, 'shiftUp'); else this.padEdge(p, 5, 'shiftUp');
        if (W.shiftDown && W.shiftDown.id === p.id) this.padEdge(p, W.shiftDown.index, 'shiftDown'); else this.padEdge(p, 4, 'shiftDown');
        if (W.hand && W.hand.id === p.id && p.buttons[W.hand.index] && p.buttons[W.hand.index].pressed) handbrake = true;
        if (W.nitro && W.nitro.id === p.id && p.buttons[W.nitro.index] && p.buttons[W.nitro.index].pressed) nitro = true;
        this.padEdge(p, 9, 'pause'); this.padEdge(p, 8, 'camera');
      } else {
        const ax = p.axes[0] || 0;
        if (Math.abs(ax) > 0.12) { steer = clamp((ax - Math.sign(ax) * 0.12) / 0.88, -1, 1); analog = true; used = true; digital.steer = false; }
        const rt = p.buttons[7] ? p.buttons[7].value : 0, lt = p.buttons[6] ? p.buttons[6].value : 0;
        if (rt > 0.04) { gas = Math.max(gas, rt); used = true; digital.gas = false; }
        if (lt > 0.04) { brake = Math.max(brake, lt); used = true; digital.brake = false; }
        if (p.buttons[0] && p.buttons[0].pressed) { handbrake = true; used = true; }
        if (p.buttons[2] && p.buttons[2].pressed) { nitro = true; used = true; }
        const pb = i => !!(p.buttons[i] && p.buttons[i].pressed);
        const dz = v => (Math.abs(v) > 0.16 ? (v - Math.sign(v) * 0.16) / 0.84 : 0), lx = dz(p.axes[0] || 0), ly = dz(p.axes[1] || 0), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
        if (lx || ly) { foot.mx = lx; foot.my = -ly; }
        foot.dyaw += rx * 2.6 * dt; foot.dpitch += ry * 1.8 * dt;
        if (pb(0)) foot.jump = true; if (pb(1)) foot.crouch = true; if (pb(6) || pb(10)) foot.sprint = true;
        if (this.footMode) { if (pb(7)) { arms.fire = true; used = true; } if (pb(4)) arms.aim = true; this.padEdge(p, 2, 'reload'); this.padEdge(p, 11, 'grenade'); }
        this.padEdge(p, 10, 'use');
        if (pb(1)) { gadgets.fire = true; used = true; } if (pb(5)) gadgets.missile = true; if (pb(4)) gadgets.bomb = true;
        if (pb(12)) gadgets.oil = true; if (pb(13)) gadgets.smoke = true; if (pb(11)) gadgets.shield = true;
        if (p.buttons[14] && p.buttons[14].pressed) steer = -1;
        if (p.buttons[15] && p.buttons[15].pressed) steer = 1;
        this.padEdge(p, 3, this.footMode ? 'weaponNext' : 'camera'); this.padEdge(p, 5, 'shiftUp'); if (!this.footMode) this.padEdge(p, 4, 'shiftDown');
        this.padEdge(p, 9, 'pause'); this.padEdge(p, 8, 'reset'); this.padEdge(p, 1, 'back');
        this.padEdge(p, 12, 'navUp'); this.padEdge(p, 13, 'navDown');
      }
      if (used) { this.lastDevice = isWheel ? 'wheel' : 'pad'; this.emit('any'); }
    }
    return { steer, gas, brake, handbrake, nitro, analog, sens: settings.sens, digital, gadgets, foot, arms, device: this.lastDevice === 'touch' && !(digital.steer === false) ? 'touch' : this.lastDevice };
  }
}
