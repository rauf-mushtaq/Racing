// Police on their rounds (src/traffic.js patrol cars, main.js report / startWanted / joinPatrols) and the character's new moves (walker.js getOut,
// person.js getOutPose and the holster draw, weapons.js worn guns). In the new city: a few cruisers drive about in the ordinary traffic; do something in
// front of one (hit a car) and that very car turns its lights on and pulls you over (no car sent from far off); a serious crime with one near brings it
// in first; in a chase, one that sees you joins in. Getting out of a car is seen: round to the door, up and out, a step away. Off the motorbike: a leg
// over. Out of the helicopter: a hop down. A pistol comes out of a holster on the hip, and a gun you have put away is worn (holster, or across the back).
import { check, open, step, finish } from './lib.mjs';

try {
  const { page: P, logs } = await open({ city: 'new', init: () => { try { localStorage.setItem('sunsetcity.v1', JSON.stringify({ quality: 'low', renderScale: 0.75, cash: 5000, city: 'new', cityV: 2 })); } catch (e) { /* private mode */ } } });
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
  await step(P, 60);
  await P.evaluate(() => { window.__freeze = true; const g = window.__game; g.brawl.clear(); g.brawl.enabled = false; });
  await P.waitForFunction(() => window.__game.walker.person && window.__game.seated.ready, null, { timeout: 90000 }).catch(() => {});

  console.log('patrol cars in the traffic');
  const pc = await P.evaluate(() => { const g = window.__game; for (let i = 0; i < 60 * 40; i++) g.tick(1 / 60); const T = g.traffic, P0 = g.walker.active ? g.walker : g.car; return { max: T.patrolMax, n: T.cars.filter(c => c.patrol).length, police: T.cars.filter(c => c.patrol).every(c => c.police === 0 && T.modelOf(c) === T.policeModels[0]) }; });
  check('a few police cruisers drive about in the ordinary traffic (drawn as police cars)', pc.max >= 2 && pc.n >= 1 && pc.n <= pc.max && pc.police, JSON.stringify(pc));

  console.log('seen by one');
  const seen = await P.evaluate(() => {
    const g = window.__game, T = g.traffic, t = T.cars.find(c => c.patrol); if (!t) return { none: true };
    // Stand the car (you in it) in the road a little ahead of the patrol car, in plain view, and hit a car.
    const c = g.car, w = g.walker; if (g.game.onFoot) { w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); }
    const fx = Math.sin(t.h), fz = Math.cos(t.h); c.x = t.x + fx * 22; c.z = t.z + fz * 22; c.h = t.h; c.vx = c.vz = 0; c.speed = 0; g.tick(1 / 60);
    const tx = t.x, tz = t.z; g.game.noWanted = 0; g.crime(0.5, 'car');
    const s = g.police.stopCar; return { stopOn: !!g.game.stopOn, chase: !!g.game.chaseOn, gap: s ? Math.hypot(s.x - tx, s.z - tz) : -1, released: !t.patrol, patrols: T.cars.filter(q => q.patrol).length, state: g.stop.state };
  });
  check('do something in front of a patrol car: that car (from where it is) pulls you over, not one sent from far off', seen.none || (seen.stopOn && !seen.chase && seen.gap >= 0 && seen.gap < 1 && seen.released), JSON.stringify(seen));
  await P.evaluate(() => { const g = window.__game; g.stop.end && g.stop.active && g.stop.end(); if (g.game.stopOn) { g.game.stopOn = false; g.police.stop(); } g.tick(1 / 60); });

  console.log('a chase: patrols join in');
  const ch = await P.evaluate(() => {
    const g = window.__game, T = g.traffic; for (let i = 0; i < 60 * 30; i++) g.tick(1 / 60);
    let t = T.cars.find(c => c.patrol); if (!t) { const o = T.cars.find(c => c.mode === 'drive' && c.type < 3); T.setPatrol(o, true); t = o; }
    const c = g.car; c.x = t.x + Math.sin(t.h) * 30; c.z = t.z + Math.cos(t.h) * 30; c.h = t.h; g.tick(1 / 60);
    const tx = t.x, tz = t.z; g.game.noWanted = 0; g.startWanted('gun');
    const near = g.police.cops.map(k => Math.hypot(k.x - tx, k.z - tz)).sort((a, b) => a - b)[0];
    for (let i = 0; i < 30; i++) g.tick(1 / 60);
    return { chase: !!g.game.chaseOn, near: +near.toFixed(2), max: T.patrolMax, patrols: T.cars.filter(q => q.patrol).length };
  });
  check('a serious crime with a patrol car near: it is first on the scene (it joins the chase where it was)', ch.chase && ch.near < 1, JSON.stringify(ch));
  check('while they are after you, no new patrol cars are put in the traffic', ch.max === 0, JSON.stringify(ch));
  await P.evaluate(() => { const g = window.__game; g.endChase(); g.game.noWanted = 0; g.tick(1 / 60); });

  console.log('getting out of the car');
  const out = await P.evaluate(() => {
    const g = window.__game, c = g.car, w = g.walker; if (g.game.onFoot) { w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); }
    c.vx = c.vz = 0; c.speed = 0; for (let i = 0; i < 20; i++) g.tick(1 / 60);
    g.leaveCar(); const O = w.out; if (!O) return { none: true, onFoot: g.game.onFoot };
    const seq = []; let t = 0; const h0 = w.h, y0 = w.person.worldPos('Bip01_Pelvis', new window.__game.camera.position.constructor()).y;
    for (let i = 0; i < 150 && w.out; i++) { g.tick(1 / 60); t += 1 / 60; if (i % 15 === 0) seq.push([+w.out?.P.a.toFixed(2), +w.out?.P.u.toFixed(2)]); }
    const y1 = w.person.worldPos('Bip01_Pelvis', new window.__game.camera.position.constructor()).y;
    for (let i = 0; i < 20; i++) g.tick(1 / 60);
    return { kind: O.kind, t: +t.toFixed(2), turned: +Math.abs(((O.h1 - h0 + 9.42) % 6.283) - 3.14).toFixed(2), rose: +(y1 - y0).toFixed(2), d: +Math.hypot(w.x - c.x, w.z - c.z).toFixed(2), done: !w.out, seq };
  });
  const cut = await P.evaluate(() => {
    const g = window.__game, c = g.car, w = g.walker; w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); for (let i = 0; i < 10; i++) g.tick(1 / 60);
    g.leaveCar(); for (let i = 0; i < 10; i++) g.tick(1 / 60); const mid = !!w.out; g.enterCar(); g.tick(1 / 60); const inCar = !g.game.onFoot; g.leaveCar(); let n = 0; while (w.out && n++ < 200) g.tick(1 / 60);
    return { mid, inCar, noClip: w.noClip, out: !!w.out };
  });
  check('getting back in halfway out works, and leaves the walls solid', cut.mid && cut.inCar && !cut.noClip && !cut.out, JSON.stringify(cut));
  check('out of the car: seen doing it (round to the door, up out of the seat, a step away), about a second and a half', !out.none && out.kind === 'car' && out.t > 1.2 && out.t < 2.2 && out.done && out.rose > 0.25 && out.d > 1.2, JSON.stringify(out));

  console.log('the pistol from its holster');
  const gun = await P.evaluate(() => {
    const g = window.__game, A = g.arsenal, w = g.walker; for (let i = 0; i < 60; i++) g.tick(1 / 60);
    A.select(0); const d = []; let shown = -1;
    const thigh = new A.models.pistol.position.constructor(), hand = thigh.clone();
    for (let i = 0; i < 60; i++) { g.tick(1 / 60); d.push(+A.draw.toFixed(2)); if (A.draw > 0.36 && A.draw < 0.5 && shown < 0) { w.person.worldPos('Bip01_R_Thigh', thigh); shown = +A.models.pistol.position.distanceTo(thigh).toFixed(2); } }
    w.person.worldPos('Bip01_R_Hand', hand); const inHand = +A.models.pistol.position.distanceTo(hand).toFixed(2);
    const drawn = A.draw, h = A.W.holster;
    A.select(0); for (let i = 0; i < 60; i++) g.tick(1 / 60);
    const worn = A.models.pistol.visible, hip = A.models.pistol.position.distanceTo(w.person.worldPos('Bip01_R_Thigh', A.models.pistol.position.clone()));
    return { h, drawn, at: d.findIndex(x => x >= 1), shown, inHand, worn, hip: +hip.toFixed(2), after: A.draw };
  });
  check('a pistol comes out of a holster on the right hip (the gun by the hip as the hand takes hold, in the hand at the end), in about half a second', gun.h === 'hip' && gun.drawn === 1 && gun.at > 20 && gun.at < 40 && gun.shown >= 0 && gun.shown < 0.4 && gun.inHand < 0.15, JSON.stringify(gun));
  check('put away, it is worn in the holster (where you can see it)', gun.after === 0 && gun.worn && gun.hip < 0.35, JSON.stringify(gun));

  console.log('off the motorbike');
  const bk = await P.evaluate(() => {
    const g = window.__game, r = g.rides.list.find(q => q.kind === 'bike'), w = g.walker; if (!r) return { none: true };
    w.place(r.x + 1.2, r.z, -Math.PI / 2); for (let i = 0; i < 4; i++) g.tick(1 / 30); const ok = g.enterCar(); for (let i = 0; i < 30; i++) g.tick(1 / 60);
    g.car.vx = g.car.vz = 0; g.car.speed = 0; for (let i = 0; i < 20; i++) g.tick(1 / 60);
    g.leaveCar(); const O = w.out; let n = 0; while (w.out && n++ < 200) g.tick(1 / 60);
    return { ok, kind: O && O.kind, n, d: +Math.hypot(w.x - g.car.x, w.z - g.car.z).toFixed(2) };
  });
  check('off the motorbike: a leg over, and you stand beside it', bk.none || (bk.ok && bk.kind === 'bike' && bk.n > 60 && bk.d > 0.6 && bk.d < 2), JSON.stringify(bk));

  console.log('jumping out of a moving car');
  const jm = await P.evaluate(() => {
    const g = window.__game, w = g.walker, c = g.car; const r = g.rides.list.find(q => q.kind === 'bike');
    if (g.carMesh.userData.bike) { w.place(c.x + 1.0, c.z, c.h); g.tick(1 / 60); }
    g.homeCar && g.homeCar(); g.tick(1 / 60);
    if (g.game.onFoot) { w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); }
    c.vx = Math.sin(c.h) * 5; c.vz = Math.cos(c.h) * 5; c.speed = 5; const ok = g.leaveCar(); let rag = false;
    for (let i = 0; i < 30; i++) { g.tick(1 / 60); if (w.ragdoll || w.down > 0.3) rag = true; }
    return { ok, rag, onFoot: g.game.onFoot };
  });
  check('out of a car that is still rolling: you hit the road and roll', jm.ok && jm.onFoot && jm.rag, JSON.stringify(jm));

  check('no script errors', logs.length === 0, logs.slice(0, 3).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
