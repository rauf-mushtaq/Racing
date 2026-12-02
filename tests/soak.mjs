// A long session played by a robot (not a scripted check of one thing): about fifteen minutes of game time in the new city doing a bit of everything at
// random: driving about (and crashing), getting out, walking and running, fighting, drawing and firing guns, robbing a shop, going into buildings, buying
// things, getting on the motorbike, being pulled over and chased, getting arrested. It watches for what a player would hit: script errors, anything
// becoming not-a-number, the character or the car ending up under the ground or far out of the world, the game stuck in a state it cannot leave, and
// slow frames. Run on its own (node tests/run-all.mjs soak): it takes a while.
import { check, open, step, finish } from './lib.mjs';

const MINUTES = +(process.env.SOAK_MIN || 15);
try {
  const { page: P, logs } = await open({ city: 'new', init: () => { try { localStorage.setItem('sunsetcity.v1', JSON.stringify({ quality: 'low', renderScale: 0.75, cash: 60000, city: 'new', cityV: 2, lifeV: 1, clothesV: 1 })); } catch (e) { /* private mode */ } } });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
  await step(P, 60);
  await P.waitForFunction(() => window.__game.walker.person, null, { timeout: 90000 }).catch(() => {});
  const report = await P.evaluate(async MINUTES => {
    const g = window.__game, K = g.input.keys, out = { actions: {}, problems: [], states: {}, slow: 0, frames: 0, worst: 0, cash0: g.settings.cash };
    window.__noRender = true;                                                     // (drawn one frame in thirty: the drawing code is exercised, and it runs in reasonable time in software)
    let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space'];
    const bad = v => !Number.isFinite(v);
    const note = (what, info) => { if (out.problems.length < 40) out.problems.push(what + (info ? ': ' + info : '')); };
    const doAct = name => { out.actions[name] = (out.actions[name] || 0) + 1; };
    const actions = {
      drive() { const c = g.car, w = g.walker; if (g.game.onFoot && !g.game.craft) { w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); } },
      getOut() { if (!g.game.onFoot) g.leaveCar(); else if (g.game.craft) g.leaveCraft(); },
      steer() { for (const k of keys) K.delete(k); K.add('KeyW'); if (rnd() < 0.5) K.add(rnd() < 0.5 ? 'KeyA' : 'KeyD'); if (rnd() < 0.2) K.add('ShiftLeft'); },
      stopKeys() { for (const k of keys) K.delete(k); },
      punch() { if (g.game.onFoot) g.melee.attack('fist'); },
      kick() { if (g.game.onFoot) g.melee.kick(); },
      gun() { if (g.game.onFoot) { const A = g.arsenal; A.select((rnd() * 5) | 0); } },
      fire() { if (g.game.onFoot && g.arsenal.key) { g.arsenal.aimToggle = true; for (let i = 0; i < 20; i++) { g.arsenal.update(1 / 60, { fire: true, aim: true }, g.walker, g.camera, true); g.tick(1 / 60); } g.arsenal.aimToggle = false; } },
      holster() { g.arsenal.holster(); },
      crime() { g.game.noWanted = 0; g.crime(0.5, rnd() < 0.5 ? 'car' : 'break'); },
      wanted() { g.game.noWanted = 0; g.startWanted('gun'); },
      endChase() { if (g.game.chaseOn) g.endChase(); },
      shop() { if (g.game.onFoot && !g.interior.active) { const kinds = ['guns', 'clothes', 'jeweller', 'shop', 'gym', 'home']; const k = kinds[(rnd() * kinds.length) | 0], w = g.walker; g.enterVenue({ kind: k, x: w.x, z: w.z, seed: (rnd() * 1e6) | 0, id: 'soak' + k, area: 140, visit: k === 'home' }, true); } },
      buy() { const L = g.life; if (rnd() < 0.5) L.buyGun(['ammo_pistol', 'grenades', 'armour_light', 'gun_revolver', 'mod_engine'][(rnd() * 5) | 0]); else L.buyWear(['cap_red', 'tee_black', 'jeans_black', 'shades', 'watch_steel'][(rnd() * 5) | 0]); if (rnd() < 0.3) L.drink(['water', 'beer', 'protein'][(rnd() * 3) | 0]); L.close(); },
      leave() { if (g.interior.active) g.leaveVenue(true); },
      bike() { const r = g.rides.list.find(q => q.kind === 'bike'); if (r && g.game.onFoot && !g.interior.active) { g.walker.place(r.x + 1.2, r.z, -Math.PI / 2); g.tick(1 / 60); g.enterCar(); } },
      radio() { g.input.emit && g.input.emit('radio'); },
      changeClothes() { const L = g.life; L.wear(rnd() < 0.5 ? 'own_top' : 'own_legs'); },
    };
    const names = Object.keys(actions), weights = { steer: 6, drive: 3, getOut: 2, stopKeys: 2, punch: 2, kick: 1, gun: 2, fire: 2, holster: 1, crime: 1, wanted: 0.6, endChase: 0.8, shop: 1.2, buy: 1, leave: 1.5, bike: 0.5, radio: 0.4, changeClothes: 0.4 };
    const total = names.reduce((s, n) => s + weights[n], 0);
    const pick = () => { let r = rnd() * total; for (const n of names) { r -= weights[n]; if (r <= 0) return n; } return names[0]; };
    const steps = MINUTES * 60 * 60, chunk = 90; let stuckT = 0, lastState = '';
    for (let s = 0; s < steps; s += chunk) {
      const n = pick();
      try { actions[n](); doAct(n); } catch (e) { note('action ' + n + ' threw', String(e && e.message).slice(0, 120)); }
      for (let i = 0; i < chunk; i++) {
        const t0 = performance.now();
        window.__noRender = (out.frames % 30) !== 0;
        const pre = { car: [g.car.x, g.car.z, g.car.speed, g.car.rpm], foot: g.game.onFoot, chase: g.game.chaseOn, cops: g.police.cops.filter(c => !Number.isFinite(c.x + c.z + c.speed)).length, near: g.police.nearest };
        try { g.tick(1 / 60); } catch (e) { note('tick threw (after ' + n + ')', String(e && e.message).slice(0, 160)); if (!out.stack) out.stack = { stack: String(e && e.stack).slice(0, 1200), pre }; break; }
        if (!out.nan && !Number.isFinite(g.car.x + g.car.z + g.walker.x + g.walker.y + g.walker.z)) out.nan = { pre, after: { car: [g.car.x, g.car.z, g.car.vx, g.car.vz, g.car.w], walker: [g.walker.x, g.walker.y, g.walker.z] }, last: n };
        const dtm = performance.now() - t0; out.frames++; out.worst = Math.max(out.worst, dtm); if (dtm > 250) out.slow++;
        // A modal card left open (the arrest's booking sheet, a shop): carry on, as a player would.
        if (g.jail && g.jail.booking) g.jail.use();
      }
      // Checks after each action.
      const c = g.car, w = g.walker, st = g.game.state; out.states[st] = (out.states[st] || 0) + 1;
      if ([c.x, c.z, c.speed].some(bad)) note('the car went not-a-number', n);
      if (w.active && [w.x, w.y, w.z].some(bad)) note('the character went not-a-number', n);
      if (Math.abs(c.x) > 6000 || Math.abs(c.z) > 6000) { note('the car left the world', n + ' at ' + Math.round(c.x) + ',' + Math.round(c.z)); g.car.reset && g.resumeFreeRoam && g.resumeFreeRoam(); }
      if (w.active && !g.interior.active && !w.roof && w.y < g.walker.gnd(w.x, w.z).y - 3) note('the character fell under the ground', n);
      if (st !== 'free' && st !== 'chaseEnd') { stuckT += chunk; if (stuckT > 60 * 30) { note('stuck in state ' + st, 'after ' + n); g.setState('free'); stuckT = 0; } } else stuckT = 0;
      if (st === 'chaseEnd') { g.setState('free'); }
      if (s % (chunk * 40) === 0) await new Promise(r => setTimeout(r, 0));          // (let the page breathe)
    }
    for (const k of keys) K.delete(k);
    out.cash1 = g.settings.cash; out.worst = Math.round(out.worst);
    return out;
  }, MINUTES);
  console.log('  actions: ' + JSON.stringify(report.actions));
  console.log('  states: ' + JSON.stringify(report.states) + '  frames ' + report.frames + ', over 250 ms: ' + report.slow + ', worst ' + report.worst + ' ms');
  for (const p of report.problems) console.log('  problem: ' + p);
  if (report.stack) console.log('  first error: ' + JSON.stringify(report.stack));
  if (report.nan) console.log('  first not-a-number: ' + JSON.stringify(report.nan));
  check(`${MINUTES} minutes of random play: nothing went not-a-number, fell through the world, threw, or got stuck`, report.problems.length === 0, report.problems.slice(0, 6).join(' | '));
  check('no script errors', logs.length === 0, logs.slice(0, 5).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
