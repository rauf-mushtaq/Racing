// The small businesses along the streets have insides that match their signs (rooms-shops.js; city.js records the sign on the building, venues.js
// insideKindFor turns it into the kind of room): a diner (and a pizzeria, a taco bar, a burger joint, a sushi bar), a café (coffee, donuts, a bakery), a
// launderette, a bowling alley, a garage (tyres, auto parts), a motel's reception. Not the department store they all used to share.
import { check, open, step, finish } from './lib.mjs';
import fs from 'fs';

const SHOTS = process.env.SHOTS || '';
try {
  const { page: P, logs } = await open({ city: 'new' });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
  await step(P, 60);
  await P.evaluate(() => { window.__freeze = true; const g = window.__game; g.brawl.clear(); g.brawl.enabled = false; });
  await P.waitForFunction(() => window.__game.walker.person, null, { timeout: 90000 });

  console.log('the signs on the buildings');
  const city = await P.evaluate(async () => {
    const { queryColliders } = await import('./src/city.js'), { insideKindFor } = await import('./src/venues.js'), g = window.__game, w = g.walker, out = [], seen = new Set(), kinds = {}, signs = {};
    for (let dx = -600; dx <= 600; dx += 150) for (let dz = -600; dz <= 600; dz += 150) { out.length = 0; queryColliders(w.x + dx, w.z + dz, 160, out); for (const c of out) { if (!c.bld || seen.has(c)) continue; seen.add(c); if (c.bld.use !== 'shop') continue; signs[c.bld.sign] = (signs[c.bld.sign] || 0) + 1; const k = insideKindFor(c); kinds[k] = (kinds[k] || 0) + 1; } }
    return { kinds, signs };
  });
  const shopKinds = ['diner', 'cafe', 'laundry', 'bowling', 'garage', 'motel'].filter(k => city.kinds[k]);
  check('shop buildings carry their sign, and their insides follow it (several kinds nearby, not one store for all)', shopKinds.length >= 4 && !city.kinds.store, JSON.stringify(city));

  console.log('inside');
  const CASES = [['diner', 0, 'THE DINER'], ['diner', 4, 'THE PIZZERIA'], ['diner', 10, 'THE SUSHI BAR'], ['cafe', 5, 'THE COFFEE SHOP'], ['cafe', 3, 'THE DONUT SHOP'], ['laundry', 9, null], ['bowling', 11, null], ['garage', 6, 'THE TYRE SHOP'], ['motel', 2, null]];
  for (const [kind, sign, title] of CASES) {
    const r = await P.evaluate(([kind, sign]) => {
      const g = window.__game, w = g.walker; if (g.interior.active) g.leaveVenue(true);
      g.enterVenue({ kind, x: w.x, z: w.z, seed: 1234 + sign, id: 'shop' + kind + sign, visit: true, bld: { use: 'shop', sign }, area: 200 }, true);
      for (let i = 0; i < 30; i++) g.tick(1 / 60);
      const R = g.interior.room; window.__cam = () => [R.ox + R.W * 0.3, R.oy + Math.min(R.H - 0.4, 2.6), R.oz + 0.8, R.ox - R.W * 0.1, R.oy + 1.0, R.oz + R.D * 0.75, 62];
      return { active: g.interior.active, kind: R.kind, title: R.title || null, people: g.visit.people.length, things: R.boxes.length + R.circs.length, loose: R.loose.length, W: R.W, D: R.D };
    }, [kind, sign]);
    check(`${kind} (sign ${sign}): its own room${title ? ', called ' + title : ''}, with people and things in it`, r.active && r.kind === kind && (!title || r.title === title) && r.people >= 3 && r.things >= 12, JSON.stringify(r));
    if (SHOTS) { await P.evaluate(() => { window.__noRender = false; for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); }); fs.writeFileSync(`${SHOTS}/in_${kind}_${sign}.png`, await P.screenshot()); }
  }
  await P.evaluate(() => { window.__cam = null; const g = window.__game; if (g.interior.active) g.leaveVenue(true); });
  check('no script errors', logs.length === 0, logs.slice(0, 4).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
