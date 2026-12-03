// Car doors that open (src/cardoors.js: cut out of the car's body, hung on a hinge at the front edge) and getting in seen as well as getting out
// (walker.getIn: up to the door, down onto the seat, the legs in; main.js climbIn). Your own car, and a car taken from a car park.
import { check, open, step, finish } from './lib.mjs';
import fs from 'fs';

const SHOTS = process.env.SHOTS || '';
const shot = async (P, name) => { if (!SHOTS) return; await P.evaluate(() => { window.__noRender = false; for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); }); fs.writeFileSync(`${SHOTS}/${name}.png`, await P.screenshot()); await P.evaluate(() => { window.__noRender = true; }); };
try {
  const { page: P, logs } = await open({});
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
  await step(P, 60);
  await P.evaluate(() => { window.__freeze = true; window.__noRender = true; const g = window.__game; g.brawl.clear(); g.brawl.enabled = false; });
  await P.waitForFunction(() => window.__game.walker.person, null, { timeout: 90000 });

  for (const which of ['heroMesh', 'gtMesh']) {
    console.log(which);
    const r = await P.evaluate(async which => {
      const g = window.__game, { fitDoors } = await import('./src/cardoors.js');
      if (g.carMesh !== g[which]) { if (!g.game.onFoot) g.leaveCar(true); for (let i = 0; i < 160; i++) g.tick(1 / 60); g.swapCar && g.swapCar(which === 'gtMesh' ? 'gt' : 'hero'); }
      return { mesh: g.carMesh === g[which] };
    }, which);
    if (!r.mesh) { console.log('  (could not switch to', which, ')'); continue; }
    // Out: the door on the seat's side opens while you get out, and shuts after.
    const out = await P.evaluate(() => {
      const g = window.__game; if (g.game.onFoot) { const c = g.car; g.walker.place(c.x + Math.cos(c.h) * 2.2, c.z - Math.sin(c.h) * 2.2, c.h); for (let i = 0; i < 5; i++) g.tick(1 / 60); g.enterCar(); for (let i = 0; i < 30; i++) g.tick(1 / 60); }
      g.car.speed = 0; g.leaveCar(); const m = g.carMesh, D = m.userData.doors, w = g.walker, seen = { max: 0, at: -1 };
      for (let i = 0; i < 70; i++) { g.tick(1 / 60); const k = D ? Math.max(D[1].k, D[-1].k) : 0; if (k > seen.max) { seen.max = k; seen.at = i; } }
      const mid = { k: D ? Math.max(D[1].k, D[-1].k) : 0, out: !!w.out };
      const c = g.car; window.__cam = () => { const s = Math.sin(c.h), co = Math.cos(c.h), lx = co, lz = -s, side = D && D[-1].k > D[1].k ? -1 : 1; return [c.x + lx * side * 4.2 + s * 3.2, (c.baseY || 0) + 1.7, c.z + lz * side * 4.2 + co * 3.2, c.x, (c.baseY || 0) + 0.7, c.z, 55]; };
      return { cut: D ? D.cut : 0, box: D && D.box, mid, seen };
    });
    await shot(P, `door_out_${which}`);
    const shut = await P.evaluate(() => { const g = window.__game, D = g.carMesh.userData.doors; for (let i = 0; i < 180; i++) g.tick(1 / 60); return { k: D ? Math.max(D[1].k, D[-1].k) : -1, onFoot: g.game.onFoot, out: !!g.walker.out }; });
    check(`${which}: doors cut from the body`, out.cut > 50, JSON.stringify(out));
    check(`${which}: the door opens as you get out`, out.seen.max > 0.95 && out.mid.out, JSON.stringify(out));
    check(`${which}: and shuts behind you`, shut.k === 0 && shut.onFoot && !shut.out, JSON.stringify(shut));
    // In: the button (F), from a couple of metres away beside the car: the walk up, the door, sitting down; then driving.
    const inn = await P.evaluate(() => {
      const g = window.__game, c = g.car, w = g.walker, lx = Math.cos(c.h), lz = -Math.sin(c.h);
      w.place(c.x + lx * 2.15 - Math.sin(c.h) * 0.6, c.z + lz * 2.15 - Math.cos(c.h) * 0.6, c.h + 2); for (let i = 0; i < 5; i++) g.tick(1 / 60);
      g.input.emit('use');
      const r = { gettingIn: w.gettingIn, onFoot: g.game.onFoot, ks: [] }; const D = g.carMesh.userData.doors;
      for (let i = 0; i < 40; i++) { g.tick(1 / 60); }
      r.mid = { onFoot: g.game.onFoot, k: D ? Math.max(D[1].k, D[-1].k) : 0, hy: w.out && w.out.P.u };
      return r;
    });
    await shot(P, `door_in_${which}`);
    const seated = await P.evaluate(() => { const g = window.__game, D = g.carMesh.userData.doors; let t = 0; while (g.game.onFoot && t < 4) { g.tick(1 / 60); t += 1 / 60; } const at = +t.toFixed(2); for (let i = 0; i < 150; i++) g.tick(1 / 60); return { onFoot: g.game.onFoot, at, k: D ? Math.max(D[1].k, D[-1].k) : -1, visible: g.walker.mesh.visible }; });
    check(`${which}: F by the car starts getting in (still on foot, walking up to it)`, inn.gettingIn && inn.onFoot && inn.mid.onFoot, JSON.stringify(inn));
    check(`${which}: the door is open as you get there`, inn.mid.k > 0.5, JSON.stringify(inn));
    check(`${which}: then you are in the seat, driving, and the door shuts`, !seated.onFoot && seated.at > 0.4 && seated.at < 3 && seated.k === 0 && !seated.visible, JSON.stringify(seated));
    await P.evaluate(() => { window.__cam = null; });
  }
  // The debug path (tests) and a car you buy still go straight in.
  const direct = await P.evaluate(() => { const g = window.__game, c = g.car; g.leaveCar(true); for (let i = 0; i < 200; i++) g.tick(1 / 60); g.walker.place(c.x + Math.cos(c.h) * 2.2, c.z - Math.sin(c.h) * 2.2, c.h); for (let i = 0; i < 5; i++) g.tick(1 / 60); const ok = g.enterCar(); return { ok, onFoot: g.game.onFoot }; });
  check('getting in from code (not the button) is still immediate', direct.ok && !direct.onFoot, JSON.stringify(direct));
  check('no script errors', logs.length === 0, logs.slice(0, 4).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
