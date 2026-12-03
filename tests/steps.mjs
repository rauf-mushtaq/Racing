// The steps up to a bank (city.js portico: each step a `pad`, padAt; walker.gnd): walking at the front of a bank from the pavement you go up the steps
// one at a time onto the podium and to the doors, not through them; and off the far side you come back down. A car still cannot drive up them.
import { check, open, step, finish } from './lib.mjs';
import fs from 'fs';

const SHOTS = process.env.SHOTS || '';
for (const city of ['classic', 'new']) {
  console.log(city === 'new' ? 'the new city' : 'the grid city');
  try {
    const { page: P, logs } = await open({ city });
    await P.click('button[data-m="free"]');
    await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
    await step(P, 60);
    await P.evaluate(() => { window.__freeze = true; window.__noRender = true; const g = window.__game; g.brawl.clear(); g.brawl.enabled = false; });
    await P.waitForFunction(() => window.__game.walker.person, null, { timeout: 90000 });
    const r = await P.evaluate(async () => {
      const g = window.__game, w = g.walker, { VENUES } = await import('./src/venues.js'), { padAt } = await import('./src/city.js');
      // The nearest bank whose steps are built (its region loaded).
      let best = null;
      for (let tries = 0; tries < 6 && !best; tries++) {
        let bd = 1e9; for (const v of VENUES.values()) { if (v.kind !== 'bank') continue; const d = Math.hypot(v.x - w.x, v.z - w.z); if (d < bd) { bd = d; best = v; } }
        if (!best) return { none: true };
        g.city.loadNow && g.city.loadNow(best.x, best.z, 0); for (let i = 0; i < 10; i++) g.tick(1 / 60);
        // (the door point is 4.4 m out from the wall: the podium is between it and the wall)
        let found = false; for (let o = 0; o <= 4.4 && !found; o += 0.2) if (padAt(best.x - best.dx * o, best.z - best.dz * o, 99) != null) found = true;
        if (!found) { best = null; break; }
      }
      if (!best) return { none: true, banks: [...VENUES.values()].filter(v => v.kind === 'bank').length };
      const v = best, start = { x: v.x + v.dx * 4, z: v.z + v.dz * 4 }, yaw = Math.atan2(-v.dx, -v.dz);
      w.place(start.x, start.z, yaw); for (let i = 0; i < 5; i++) g.tick(1 / 60);
      const { padAt: pa } = await import('./src/city.js'); let podium = -1e9; for (let o = 0; o <= 4.4; o += 0.2) { const q = pa(v.x - v.dx * o, v.z - v.dz * o, 1e9); if (q != null) podium = Math.max(podium, q); }
      let onTopAtDoor = false; const y0 = w.y, ys = [], seen = new Set();
      for (let i = 0; i < 60 * 7; i++) {
        w.update(1 / 60, { mx: 0, my: 1 }, yaw, null);
        ys.push(+(w.y - y0).toFixed(2)); if (w.y > podium - 0.05 && Math.hypot(w.x - v.x, w.z - v.z) < 3.6) onTopAtDoor = true; seen.add(Math.round((w.y - y0) * 3));
      }
      const top = w.y - podium, wall = Math.hypot(w.x - (v.x - v.dx * 4.4), w.z - (v.z - v.dz * 4.4)), door = onTopAtDoor;
      window.__cam = () => [v.x + v.dx * 9 + v.dz * 6, w.y + 3, v.z + v.dz * 9 - v.dx * 6, w.x, w.y + 0.8, w.z, 55];
      // Back down, the way you came.
      const yaw2 = yaw + Math.PI; for (let i = 0; i < 60 * 4; i++) w.update(1 / 60, { mx: 0, my: 1 }, yaw2, null);
      const { groundAt } = await import('./src/world.js'), back = w.y - groundAt(w.x, w.z).y;
      return { podium: +podium.toFixed(2), top: +top.toFixed(2), wall: +wall.toFixed(2), levels: [...seen].sort((a, b) => a - b), back: +back.toFixed(2), sample: ys.filter((_, k) => k % 30 === 0), door };
    });
    if (r.none) { check(`${city}: a bank to try`, false, JSON.stringify(r)); continue; }
    check(`${city}: walking at the front of the bank you go up its steps onto the podium, not through them`, Math.abs(r.top) < 0.05, JSON.stringify(r));
    check(`${city}: a step at a time (three of them)`, [1, 2, 3].every(k => r.levels.includes(k)), JSON.stringify(r));
    check(`${city}: and up on the podium within reach of the door (its prompt), as far as the wall`, r.door && r.wall < 2.5, JSON.stringify(r));
    check(`${city}: walking off the way you came takes you back down to the ground`, Math.abs(r.back) < 0.05, JSON.stringify(r));
    if (SHOTS) { await P.evaluate(() => { window.__noRender = false; for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); }); fs.writeFileSync(`${SHOTS}/steps_${city}.png`, await P.screenshot()); }
    check(`${city}: no script errors`, logs.length === 0, logs.slice(0, 4).join(' | '));
  } catch (e) { console.error(e); check(`${city}: test ran to the end`, false, String(e && e.message)); }
}
await finish();
