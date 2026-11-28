// The new city (Settings → City → New, src/roadnet.js and src/newcity.js), while it is being built: its streets are a network, not a grid (long curving
// arterials meeting at roundabouts, streets branching off them at T-junctions, no traffic lights), the ground follows them (road, kerb, pavement, lawn,
// the planted median, a roundabout's island), you can drive along one and across the river on a bridge, and it streams in quickly enough.
import { check, open, step, finish } from './lib.mjs';

try {
  const R = await import('../src/roadnet.js');
  console.log('the network');
  const kinds = {}; for (const n of R.NODES) kinds[n.kind] = (kinds[n.kind] || 0) + 1;
  check('a network of streets, not a grid: over 100 km of road in several hundred stretches, roundabouts where main roads meet, T-junctions off them, and no crossroads with lights', R.STATS.km > 100 && R.EDGES.length > 300 && kinds.round >= 10 && kinds.tee > 200 && !kinds.signal, JSON.stringify({ ...R.STATS, kinds }));
  const curvy = R.EDGES.filter(e => e.length > 150).filter(e => { let turn = 0; for (let i = 1; i < e.n; i++) turn += Math.abs(Math.atan2(e.tx[i] * e.tz[i - 1] - e.tz[i] * e.tx[i - 1], e.tx[i] * e.tx[i - 1] + e.tz[i] * e.tz[i - 1])); return turn > 0.15; }).length, long = R.EDGES.filter(e => e.length > 150).length;
  check('most streets curve (not ruled straight)', curvy / long > 0.6, curvy + ' of ' + long);
  const art = R.EDGES.filter(e => e.cls === 'arterial'), mean = art.reduce((a, e) => a + e.length, 0) / art.length;
  check('on the main roads the junctions are far apart (on average over 150 m)', mean > 150, mean.toFixed(0) + ' m');
  const bridges = R.EDGES.filter(e => e.bridges.length).length;
  check('the roads that cross the river do it on bridges', bridges >= 3, String(bridges));

  const { page: P, logs } = await open({ init: () => { try { localStorage.setItem('sunsetcity.v1', JSON.stringify({ quality: 'low', renderScale: 0.75, city: 'new' })); } catch (e) { /* private mode */ } } });
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 60000 });
  await step(P, 30);
  await P.evaluate(() => { window.__freeze = true; });

  console.log('the ground');
  const g0 = await P.evaluate(async () => {
    const g = window.__game, net = await import('./src/roadnet.js'), W = await import('./src/world.js');
    const e = net.EDGES.find(e => e.cls === 'arterial' && e.length > 300 && !e.bridges.length), i = (e.n / 2) | 0, x = e.x[i], z = e.z[i], nx = -e.tz[i], nz = e.tx[i];
    g.city.loadNow(x, z, 1);
    const HB = (await import('./src/hills.js')).heightBL, y = (o) => +(W.groundAt(x + nx * o, z + nz * o).y - HB(x + nx * o, z + nz * o)).toFixed(2);
    return { on: net.NET.on, road: y(e.median + 2), median: y(0), kerb: y(e.hw + 1.5), lawn: W.groundAt(x + nx * (e.hw + 12), z + nz * (e.hw + 12)).grass };
  });
  check('across a main road: the road surface, the raised median, up a kerb onto the pavement, and lawn beyond', g0.on && Math.abs(g0.road) < 0.05 && g0.median > 0.15 && Math.abs(g0.kerb - 0.15) < 0.05, JSON.stringify(g0));

  console.log('driving');
  const d0 = await P.evaluate(async () => {
    const g = window.__game, net = await import('./src/roadnet.js'), e = net.EDGES.filter(e => e.cls === 'arterial' && !e.bridges.length).sort((a, b) => b.length - a.length)[0], i = 4, s = net.laneSpot(e.x[i], e.z[i], Math.atan2(e.tx[i], e.tz[i]));
    if (g.game.onFoot) { g.car.reset(g.walker.x, g.walker.z, g.car.h); g.tick(1 / 30); g.walker.place(g.car.x + Math.cos(g.car.h) * 1.9, g.car.z - Math.sin(g.car.h) * 1.9, g.car.h); g.tick(1 / 30); g.enterCar(); }
    g.city.loadNow(s.x, s.z, 1); g.car.reset(s.x, s.z, s.h); let off = 0, maxD = 0; const k = g.input.keys;
    // Hold the throttle and keep in lane by steering towards the road ahead (a simple driver), for 8 seconds.
    for (let t = 0; t < 240; t++) {
      const r = net.nearestRoad(g.car.x, g.car.z), A = net.laneSpot(g.car.x + Math.sin(g.car.h) * 18, g.car.z + Math.cos(g.car.h) * 18, g.car.h);
      const want = Math.atan2(A.x - g.car.x, A.z - g.car.z), err = ((want - g.car.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      g.simulate(1 / 30, { gas: g.car.speed < 22 ? 1 : 0.3, steer: Math.max(-1, Math.min(1, -err * 2.5)) }, true);
      if (r) { maxD = Math.max(maxD, r.d); if (r.d > r.e.hw) off++; }
    }
    return { kmh: Math.round(g.car.speed * 3.6), maxD: +maxD.toFixed(1), off };
  });
  check('a car on a main road gets going and keeps to the road (the ground under it is road all the way)', d0.kmh > 50 && d0.off < 10, JSON.stringify(d0));

  const b0 = await P.evaluate(async () => {
    const g = window.__game, net = await import('./src/roadnet.js'), W = await import('./src/world.js'), RC = await import('./src/rivercourse.js');
    const e = net.EDGES.find(e => e.bridges.length && e.cls === 'arterial'), b = e.bridges[0], i = e.s.findIndex(s => s > (b[0] + b[1]) / 2), x = e.x[i], z = e.z[i];
    g.city.loadNow(x, z, 1); const gr = W.groundAt(x, z);
    return { river: RC.riverSdf(x, z) < 0, y: +gr.y.toFixed(2), water: !!gr.water, inWater: RC.inWater(x, z) };
  });
  check('over the river a road is on its bridge (the ground there is the deck, not the water)', b0.river && Math.abs(b0.y) < 0.2 && !b0.water && !b0.inWater, JSON.stringify(b0));

  console.log('traffic');
  const t0 = await P.evaluate(async () => {
    const g = window.__game, net = await import('./src/roadnet.js'); g.car.reset(g.car.x, g.car.z, g.car.h);
    if (!g.game.onFoot) { g.car.vx = 0; }
    const T = g.traffic; T.setDensity('normal', g.car); for (const c of T.cars) T.spawn(c, g.car, 30, 450, true);
    let on = 0, all = 0, moved = 0; const p0 = T.cars.map(c => [c.x, c.z]);
    for (let k = 0; k < 600; k++) { g.tick(1 / 30); if (k % 30 === 29) for (const c of T.cars) { if (c.mode !== 'drive' || c.x > 1e4) continue; all++; if (net.roadSdf(c.x, c.z) < 0.5) on++; } }
    T.cars.forEach((c, i) => { if (Math.hypot(c.x - p0[i][0], c.z - p0[i][1]) > 30) moved++; });
    return { n: T.cars.length, onRoad: +(on / Math.max(1, all)).toFixed(3), moved };
  });
  check('traffic in the new city: cars on its streets, keeping to the roads (round the roundabouts, from street to street) and going somewhere', t0.n > 30 && t0.onRoad > 0.97 && t0.moved > t0.n * 0.6, JSON.stringify(t0));

  const w0 = await P.evaluate(async () => {
    const g = window.__game, net = await import('./src/roadnet.js'), Pd = g.peds; Pd.setCount(40);
    for (let k = 0; k < 300; k++) g.tick(1 / 30);
    let on = 0, all = 0, walking = 0; const p0 = Pd.list.map(p => [p.x, p.z]);
    for (let k = 0; k < 150; k++) g.tick(1 / 30);
    Pd.list.forEach((p, i) => { if (p.state === 'away' || p.x > 1e4) return; all++; const f = net.roadSdf(p.x, p.z); if (f > 0.3 && f < 6) on++; if (Math.hypot(p.x - p0[i][0], p.z - p0[i][1]) > 2) walking++; });
    return { all, onPavement: +(on / Math.max(1, all)).toFixed(2), walking };
  });
  check('people on the new pavements: out of the road, walking along them', w0.all > 20 && w0.onPavement > 0.9 && w0.walking > w0.all * 0.5, JSON.stringify(w0));

  console.log('streaming');
  const s0 = await P.evaluate(async () => {
    const g = window.__game, t0 = performance.now(); g.city.loadNow(-900, -1500, 1); const ms = performance.now() - t0; return { ms: Math.round(ms), per: Math.round(ms / 9) };
  });
  check('a region of the new city is built in a reasonable time (under 400 ms each on this machine\'s software rendering)', s0.per < 400, JSON.stringify(s0));

  const errs = logs.filter(l => /pageerror|TypeError|ReferenceError/.test(l));
  check('no errors', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) { check('the new city test ran', false, e.stack || String(e)); }
await finish();
