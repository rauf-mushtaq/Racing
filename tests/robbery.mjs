// What makes a hold-up a hold-up (heist.js): the people on the floor getting braver and running for the door (and the police told when one gets out),
// SHOUT putting them back down, staff emptying the till for you while the gun is on them, the safe's dial turned by hand, the vault drill that works
// by itself and jams, the bag that holds 40 kg and slows you, and the police coming in through the front door.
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
  await P.evaluate(() => { const h = window.__game.hud, o = h.toast.bind(h); window.__toasts = []; h.toast = (t, s) => { window.__toasts.push(t); return o(t, s); }; });
  const ev = (f, a) => P.evaluate(f, a);
  const enter = kind => ev(kind => { const g = window.__game, w = g.walker; if (g.interior.active) g.leaveVenue(true); g.game.chaseOn && g.endChase(); g.game.chaseOn = false; g.game.wanted = false; g.police.hideout = false; g.arsenal.holster(); g.enterVenue({ kind, x: w.x, z: w.z, seed: 7 }, true); for (let i = 0; i < 40; i++) g.tick(1 / 60); g.game.insideT = 5; g.game.noWanted = 0; }, kind);
  const stand = (x, z, yaw) => ev(([x, z, yaw]) => { const g = window.__game, w = g.walker; w.x = x; w.z = z; w.vx = w.vz = 0; w.h = yaw; g.footCam.yaw = yaw; }, [x, z, yaw]);
  const shot = async name => { if (!SHOTS) return; await ev(() => { window.__noRender = false; window.__game.tick(1 / 60); }); fs.writeFileSync(SHOTS + '/' + name + '.png', await P.screenshot()); };

  console.log('the people on the floor');
  await enter('shop');
  const hp = await ev(() => {
    const g = window.__game, H = g.heist, w = g.walker, R = H.room; g.arsenal.select(0); for (let i = 0; i < 60; i++) g.tick(1 / 60);
    const C = H.actors.filter(a => a.role === 'customer'); for (const a of C) { a.state = 'cower'; a.nerve = 0; a.t = 0; }
    // Stand at the back, facing the wall: nobody is watched.
    w.x = R.ox + 5; w.z = R.oz + 9; w.h = Math.PI; g.footCam.yaw = 0;
    const out = { n: C.length, crowd0: +H.crowd.toFixed(2), hostages: H.hostages };
    for (let i = 0; i < 60 * 8; i++) g.tick(1 / 60);
    out.crowd8 = +H.crowd.toFixed(2); out.nerve8 = C.map(a => +a.nerve.toFixed(2));
    return out;
  });
  check('customers on the floor get braver when you are far off and not watching them', hp.n >= 1 && hp.hostages >= hp.n && hp.crowd8 > hp.crowd0 + 0.2, JSON.stringify(hp));
  await shot('hostages');
  const sh = await ev(() => {
    const g = window.__game, H = g.heist, w = g.walker, C = H.actors.filter(a => a.role === 'customer'), a = C[0]; window.__toasts = [];
    const before = +H.crowd.toFixed(2); a.state = 'flee'; a.walker.x = w.x - 3; a.walker.z = w.z - 1; const r = Math.random; Math.random = () => 0.1; H.shoutCD = 0; H.shout(); Math.random = r;
    return { state: a.state, nerves: C.map(c => c.nerve), before, crowd: +H.crowd.toFixed(2), toast: window.__toasts.slice(-1)[0], heard: H.heardT > 0 };
  });
  check('SHOUT: a runner goes back down, the others\' nerve is gone, the staff\'s creep to the alarm set back (and the guards would hear it)', sh.state === 'cower' && sh.nerves.every(n => n <= 0.05) && sh.crowd < sh.before - 0.2 && /DOWN/.test(sh.toast) && sh.heard, JSON.stringify(sh));
  const es = await ev(() => {
    const g = window.__game, H = g.heist, R = H.room, a = H.actors.find(x => x.role === 'customer'); H.alarm = false; H.dispatchT = -1; window.__toasts = [];
    a.state = 'flee'; a.walker.x = R.exit.x; a.walker.z = R.exit.z + 2.5; for (let i = 0; i < 60 * 3; i++) g.tick(1 / 60);
    return { escaped: H.escapedN, alarm: H.alarm, dispatchT: +H.dispatchT.toFixed(1), delay: H.type.delay, toast: window.__toasts.filter(t => /GOT OUT/.test(t)).length };
  });
  check('one who gets out of the door: the alarm, and the police sooner than the alarm alone would bring them', es.escaped >= 1 && es.alarm && es.dispatchT <= es.delay * 0.5 && es.toast >= 1, JSON.stringify(es));

  console.log('the safe\'s dial');
  await ev(() => { const H = window.__game.heist; H.alarm = false; H.dispatchT = -1; H.dispatched = false; });
  const S = await ev(() => { const it = window.__game.heist.room.items.find(i => i.type === 'safe'); return { x: it.x, z: it.z, value: it.value }; });
  await stand(S.x, S.z - 0.9, 0); await step(P, 3);
  const d0 = await ev(() => { const g = window.__game, H = g.heist, pr = H.prompt; H.use(); return { pr, dialing: H.dialing, combo: H.task && H.task.combo }; });
  check('at the safe: CRACK THE SAFE puts you at its dial', /SAFE/.test(d0.pr) && d0.dialing && d0.combo.length === 3, JSON.stringify(d0));
  const tn = await ev(() => {
    const g = window.__game, H = g.heist, w = g.walker, T = H.task, x0 = w.x, z0 = w.z, p0 = T.pos; g.input.keys.add('KeyD');
    for (let i = 0; i < 40; i++) g.tick(1 / 60); g.input.keys.delete('KeyD'); for (let i = 0; i < 5; i++) g.tick(1 / 60);
    return { moved: +Math.hypot(w.x - x0, w.z - z0).toFixed(2), turned: +(((T.pos - p0) % 100 + 100) % 100).toFixed(1), dialing: H.dialing };
  });
  check('D (or the stick) turns the dial, and you stay put', tn.dialing && tn.turned > 2 && tn.moved < 0.05, JSON.stringify(tn));
  await shot('dial');
  const cr = await ev(() => {
    const g = window.__game, H = g.heist, T = H.task, l0 = H.loot, it = T.it;
    T.pos = (T.combo[0] + 20) % 100; H.use(); const wrong = { idx: T.idx, wrong: T.wrong };
    for (let k = 0; k < 3; k++) { T.pos = T.combo[T.idx] + 0.4; H.use(); }
    return { wrong, loot: H.loot - l0, state: it.state, dialing: H.dialing, kg: +H.kg.toFixed(2) };
  });
  check('a wrong number slips; the three right ones open the safe, and the money goes in the bag', cr.wrong.idx === 0 && cr.wrong.wrong === 1 && cr.loot === S.value && cr.state === 'taken' && !cr.dialing && cr.kg > 0, JSON.stringify([cr, S.value]));

  console.log('the till, emptied for you');
  await enter('petrol');
  const sv = await ev(() => {
    const g = window.__game, H = g.heist, w = g.walker, it = H.room.items.find(i => i.type === 'till'), a = H.actors.find(x => x.role === 'clerk');
    w.x = it.x - 1; w.z = it.z - 0.3; g.arsenal.select(0); for (let i = 0; i < 50; i++) g.tick(1 / 60);
    H.use(); const T = H.task; const out = { kind: T && T.kind, state: a.state };
    // Walk off and face away: they stop.
    w.x = it.x - 6; w.z = it.z - 4; w.h = Math.PI; g.footCam.yaw = Math.PI; for (let i = 0; i < 20; i++) g.tick(1 / 60); const t1 = T.t; for (let i = 0; i < 60; i++) g.tick(1 / 60);
    out.paused = T.t === t1 && T.hold; out.why = H._blocked;
    // Back beside them: done.
    w.x = it.x - 1; w.z = it.z - 0.3; for (let i = 0; i < 60 * 3; i++) g.tick(1 / 60); out.loot = H.loot; out.value = it.value; out.after = a.state;
    return out;
  });
  check('with their hands up, the clerk empties the till for you', sv.kind === 'serve' && sv.state === 'serve' && sv.loot === sv.value && sv.after === 'hands', JSON.stringify(sv));
  check('but only while you keep the gun on them', sv.paused && /GUN ON THEM/.test(sv.why || ''), JSON.stringify(sv));

  console.log('the vault drill');
  await enter('bank');
  const V = await ev(() => { const v = window.__game.heist.room.items.find(i => i.type === 'vault'); return { x: v.x, z: v.z, vid: v.vid }; });
  await stand(V.x, V.z, 0); await step(P, 3);
  await ev(() => window.__game.heist.use());
  const j = await ev(() => {
    const g = window.__game, H = g.heist, D = H.drill, w = g.walker; w.x += 8;                          // (walk away: it carries on)
    let ticks = 0; while (!D.jammed && ticks < 60 * 20) { g.tick(1 / 60); ticks++; }
    const t1 = D.t; for (let i = 0; i < 120; i++) g.tick(1 / 60);
    return { jammed: D.jammed, at: +(ticks / 60).toFixed(1), stuck: D.t === t1, k: +H.drillK.toFixed(2), onScene: !!D.obj.parent };
  });
  check('the drill on the door works by itself (you can walk off), and jams', j.onScene && j.jammed && j.at > 4 && j.stuck && j.k > 0.1, JSON.stringify(j));
  await ev(vid => { const H = window.__game.heist, p = H.drill.obj.position, out = H.drill.it.door.out; window.__cam = () => [p.x + 1.4, p.y + 0.5, p.z - out * 1.6, p.x, p.y - 0.1, p.z, 50]; }, V.vid); await shot('drill'); await ev(() => { window.__cam = null; });
  await stand(V.x, V.z, 0); await step(P, 2);
  const fx = await ev(() => { const g = window.__game, H = g.heist, pr = H.prompt; H.use(); for (let i = 0; i < 60 * 1.6; i++) g.tick(1 / 60); return { pr, jammed: H.drill.jammed }; });
  check('FREE THE DRILL at the door, and it goes again', /FREE THE DRILL/.test(fx.pr) && !fx.jammed, JSON.stringify(fx));
  const op = await ev(vid => { const g = window.__game, H = g.heist, D = H.drill; D.t = D.dur - 0.05; D.jamAt = 1e9; for (let i = 0; i < 10; i++) g.tick(1 / 60); const S = H.room.items.filter(i => i.type === 'stack' && i.vault === vid); return { state: D.it.state, free: S.filter(s => !s.locked).length, gone: !D.obj.parent }; }, V.vid);
  check('when it is through, the vault is open (and the drill is taken off)', op.state === 'done' && op.free === 3 && op.gone, JSON.stringify(op));

  console.log('the bag');
  const bg = await ev(vid => {
    const g = window.__game, H = g.heist, w = g.walker, S = H.room.items.filter(i => i.type === 'stack' && i.vault === vid), s = S[0]; window.__toasts = [];
    s.label = 'TAKE THE GOLD'; s.value = 20000; H.kg = 36; const v0 = s.value, l0 = H.loot; H.take(s); const part = { got: H.loot - l0, left: s.value, state: s.state, kg: +H.kg.toFixed(2) };
    const l1 = H.loot; H.take(S[1]); const full = { got: H.loot - l1, toast: window.__toasts.slice(-1)[0] };
    for (let i = 0; i < 10; i++) g.tick(1 / 60);
    return { v0, part, full, loadK: +w.loadK.toFixed(2), bag: !!(w._bag && w._bag.visible && w._bag.parent) };
  }, V.vid).catch(e => ({ err: String(e) }));
  check('it holds 40 kg: what does not fit is left behind', bg.part && bg.part.got > 0 && bg.part.got < bg.v0 && bg.part.state === 'ready' && bg.part.left === bg.v0 - bg.part.got && bg.part.kg === 40 && bg.full.got === 0 && /FULL/.test(bg.full.toast), JSON.stringify(bg));
  check('a full bag slows you, and it is on your back', bg.loadK < 0.7 && bg.bag, JSON.stringify(bg));
  await ev(() => { const g = window.__game, w = g.walker, H = g.heist; w.h = 0; g.footCam.yaw = 0; });
  await shot('bag');

  console.log('the police come in');
  const pc = await ev(() => {
    const g = window.__game, H = g.heist; window.__toasts = [];
    for (const a of H.actors) if (a.cop) a.remove = true; g.tick(1 / 60); H.copWave = 0; H.copsIn = 0; H.alarm = true; H.dispatched = true; H.dispatchT = 0; H.copT = 11; for (let i = 0; i < 90; i++) g.tick(1 / 60);
    const C = H.actors.filter(a => a.cop); return { n: C.length, fight: C.filter(a => a.state === 'fight' || a.state === 'search').length, armed: C.every(a => !!a.gun), toast: window.__toasts.filter(t => /POLICE ARE COMING IN/.test(t)).length };
  });
  check('once they are outside, the police come in through the front door, armed (looking for you, or after you)', pc.n >= 2 && pc.fight === pc.n && pc.armed && pc.toast >= 1, JSON.stringify(pc));
  await shot('police');

  console.log('out with the bag');
  const ob = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist; H.dispatched = false; H.alarm = false; for (const a of H.actors) if (a.cop) a.remove = true; g.tick(1 / 60);
    const loot = H.loot; g.game.chaseOn = true; g.leaveVenue(true); for (let i = 0; i < 10; i++) g.tick(1 / 60);
    const out = { carried: g.game.carried, kg: g.game.bagKg, loadK: +w.loadK.toFixed(2), bag: !!(w._bag && w._bag.visible && w._bag.parent), loot };
    g.game.chaseOn = false; g.bankCarried && g.bankCarried(); g.game.carried = 0; for (let i = 0; i < 5; i++) g.tick(1 / 60); out.after = { kg: g.game.bagKg, loadK: w.loadK, bag: !!(w._bag && w._bag.visible && w._bag.parent) };
    return out;
  });
  check('out in the street the bag is still heavy and on your back until the money is banked', ob.carried > 0 && ob.kg > 30 && ob.loadK < 0.75 && ob.bag && ob.after.kg === 0 && ob.after.loadK === 1 && !ob.after.bag, JSON.stringify(ob));
  check('no script errors', logs.length === 0, logs.slice(0, 4).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
