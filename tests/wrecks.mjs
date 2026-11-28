// A car blown up goes up into the air for a second (traffic.js damage, police.js damageCop), and while it is above the height of a car's roof you drive
// under it: no knock, no damage to you (the chase's armour), nothing reported. Once it has come down it is solid again.
import { check, open, step, finish } from './lib.mjs';

try {
  const { page: P, logs } = await open({ init: () => { try { localStorage.setItem('sunsetcity.v1', JSON.stringify({ quality: 'low', renderScale: 0.75, traffic: 'normal' })); } catch (e) { /* private mode */ } } });
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 60000 });
  await step(P, 30);
  await P.evaluate(() => { window.__freeze = true; const g = window.__game; if (g.game.onFoot) { const w = g.walker; g.car.reset(w.x, w.z, g.car.h); g.tick(1 / 30); w.place(g.car.x + Math.cos(g.car.h) * 1.9, g.car.z - Math.sin(g.car.h) * 1.9, g.car.h); g.tick(1 / 30); g.enterCar(); } for (let i = 0; i < 10; i++) g.tick(1 / 30); });

  console.log('a car in the traffic');
  const t0 = await P.evaluate(() => {
    const g = window.__game, T = g.traffic, c = T.cars.find(c => c.active && c.pts && c.mode !== 'wreck'); if (!c) return null;
    const wrecked = T.damage(c, 1e6); let peak = 0, airT = 0;
    for (let i = 0; i < 90; i++) { g.tick(1 / 30); peak = Math.max(peak, c.lift || 0); if (c.lift > 1.05) airT += 1 / 30; }
    return { wrecked, peak: +peak.toFixed(2), airT: +airT.toFixed(2), down: +(c.lift || 0).toFixed(2) };
  });
  check('a wrecked car is thrown up into the air (over 2 m, for most of a second) and comes back down', t0 && t0.wrecked && t0.peak > 2 && t0.airT > 0.5 && t0.down === 0, JSON.stringify(t0));
  const t1 = await P.evaluate(() => {
    const g = window.__game, T = g.traffic, c = T.cars.find(c => c.active && c.pts && c.mode !== 'wreck'); if (!c) return null;
    // (first, how much your car slows coasting for the same moment on an empty bit of road: the yardstick)
    g.car.reset(c.x + 60, c.z + 60, c.h); g.car.vx = 14; g.car.px = g.car.x; g.car.pz = g.car.z; for (let i = 0; i < 12; i++) g.tick(1 / 60); const coast = g.car.speed;
    T.damage(c, 1e6); for (let i = 0; i < 6; i++) g.tick(1 / 30); window.__wreck = c;
    // Your car right under it, driving on: it passes under without a touch.
    const lift = c.lift, cx = c.x, cz = c.z; c.vx = c.vz = 0; c.spin = 0;
    let crimes = 0; const oc = g.crime; g.car.reset(cx - Math.sin(c.h) * 3, cz - Math.cos(c.h) * 3, c.h); g.car.vx = 14; g.car.px = g.car.x; g.car.pz = g.car.z;
    const x0 = c.x, z0 = c.z, wantedBefore = g.game.chaseOn || g.game.stopOn; let minD = 99, sp0 = g.car.speed;
    for (let i = 0; i < 12; i++) { g.tick(1 / 60); minD = Math.min(minD, Math.hypot(g.car.x - c.x, g.car.z - c.z)); }
    return { coast: +coast.toFixed(1), lift: +lift.toFixed(2), minD: +minD.toFixed(2), moved: +Math.hypot(c.x - x0, c.z - z0).toFixed(2), sp0: +sp0.toFixed(1), sp: +g.car.speed.toFixed(1), wanted: !wantedBefore && (g.game.chaseOn || g.game.stopOn) };
  });
  check('in the air over you: you drive right under it (it is not pushed, you do not slow down, nobody reports it)', t1 && t1.lift > 1.05 && t1.minD < 1.5 && t1.moved < 0.3 && t1.sp > t1.coast - 0.8 && !t1.wanted, JSON.stringify(t1));
  const t2 = await P.evaluate(() => {
    const g = window.__game, c = window.__wreck; for (let i = 0; i < 90 && c.lift > 0; i++) g.tick(1 / 30); if (c.lift > 0 || c.mode !== 'wreck') return null; c.vx = c.vz = 0; c.spin = 0;
    g.car.reset(c.x - Math.sin(c.h) * 5, c.z - Math.cos(c.h) * 5, c.h); g.car.vx = 12; g.car.px = g.car.x; g.car.pz = g.car.z;
    let minD = 99; for (let i = 0; i < 40; i++) { g.tick(1 / 60); minD = Math.min(minD, Math.hypot(g.car.x - c.x, g.car.z - c.z)); }
    return { minD: +minD.toFixed(2) };
  });
  check('once it is back on the ground it is solid again', t2 && t2.minD > 1.5, JSON.stringify(t2));

  console.log('a police car');
  const p0 = await P.evaluate(() => {
    const g = window.__game, Po = g.police; g.startWanted('gun'); for (let i = 0; i < 60 && !Po.cops.length; i++) g.tick(1 / 30);
    const c = Po.cops[0]; if (!c) return null;
    Po.damageCop(c, 1e6); for (let i = 0; i < 18; i++) g.tick(1 / 60);
    for (const o of Po.cops) if (o !== c) { o.x += 400; o.z += 400; }                                   // (the others out of the way, so only this one is near)
    Po.shieldT = 0; const h0 = Po.health;
    const gy = (cc) => cc.y; const up = c.y;
    // Under it: your car put where it is, going.
    c.vx = c.vz = 0; c.spin = 0; g.car.reset(c.x - Math.sin(c.h) * 2.5, c.z - Math.cos(c.h) * 2.5, c.h); g.car.vx = 14; g.car.px = g.car.x; g.car.pz = g.car.z;
    const x0 = c.x, z0 = c.z; let minD = 99; for (let i = 0; i < 10; i++) { g.tick(1 / 60); minD = Math.min(minD, Math.hypot(g.car.x - c.x, g.car.z - c.z)); }
    return { air: c.air, wreck: c.wreck, minD: +minD.toFixed(2), moved: +Math.hypot(c.x - x0, c.z - z0).toFixed(2), lost: +(h0 - Po.health).toFixed(1) };
  });
  check('a police car blown up goes up too, and you drive under it without losing any armour', p0 && p0.wreck && p0.air && p0.minD < 1.5 && p0.moved < 0.3 && p0.lost < 0.5, JSON.stringify(p0));

  const errs = logs.filter(l => /pageerror|TypeError|ReferenceError/.test(l));
  check('no errors', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) { check('the wrecks test ran', false, e.stack || String(e)); }
await finish();
