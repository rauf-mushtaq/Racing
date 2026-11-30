// Gun shops (venues.js 'guns', rooms.js, heist.js BUY, life.js GUN_STOCK): about one shop in five in the city is a gun shop. At its counter (while you are
// not robbing it) you buy three more guns (a heavy revolver, an assault rifle, a sniper rifle with a scope: keys 6 to 8), boxes of ammunition and grenades
// on top of a full load, body armour (it takes most of a hit for you), and add-ons for your own cars (armour plating, missile racks, a bomb bay, an
// engine tune, sport tyres). What you buy is kept between games.
import { check, open, step, finish } from './lib.mjs';

try {
  const { page: P, logs } = await open({ city: 'new' });
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 120000 });
  await step(P, 60);
  await P.evaluate(() => { window.__freeze = true; const g = window.__game; g.brawl.clear(); g.brawl.enabled = false; g.settings.cash = 200000; });
  await P.waitForFunction(() => window.__game.walker.person, null, { timeout: 90000 });

  console.log('where they are');
  const n = await P.evaluate(async () => { const { netPlaces } = await import('./src/newcity.js'); const L = netPlaces(); const c = {}; for (const p of L) c[p.kind] = (c[p.kind] || 0) + 1; return c; });
  check('lots of gun shops in the city (more than any other kind of shop but the convenience stores)', (n.guns || 0) >= 10 && (n.guns || 0) >= Math.max(n.pawn || 0, n.liquor || 0, n.clothes || 0), JSON.stringify(n));

  console.log('at the counter');
  const at = await P.evaluate(() => {
    const g = window.__game, w = g.walker; g.enterVenue({ kind: 'guns', x: w.x, z: w.z, seed: 11 }, true); for (let i = 0; i < 40; i++) g.tick(1 / 60); g.game.insideT = 5;
    const H = g.heist, a = H.actors.find(x => x.role === 'owner'); w.place(a.x, a.z - 2.3, 0); for (let i = 0; i < 5; i++) g.tick(1 / 60);
    const pr = H.prompt; H.use(); return { pr, open: g.life.open, cur: g.life.cur, rows: document.querySelectorAll('#shopmenu:not(.hidden) .sm-row').length, heads: [...document.querySelectorAll('#shopmenu h4')].map(h => h.textContent) };
  });
  check('a gun shop: at the counter BUY GUNS AND MORE opens its card (guns, ammunition, body armour, car add-ons)', at.pr === 'BUY GUNS AND MORE' && at.cur === 'guns' && at.rows >= 15 && at.heads.length === 4, JSON.stringify(at));

  console.log('guns');
  const gn = await P.evaluate(() => {
    const g = window.__game, L = g.life, A = g.arsenal, S = g.settings;
    const before = A.hud.slots.length; A.select(5); g.tick(1 / 60); const refused = A.pending !== 5;
    const c0 = S.cash; L.buyGun('gun_revolver'); L.buyGun('gun_sniper'); const spent = c0 - S.cash;
    const slots = A.hud.slots.map(s => s.i); return { before, refused, spent, owns: !!(S.guns.revolver && S.guns.sniper), slots };
  });
  check('a gun you have not bought cannot be drawn; bought, it is in your weapons (keys 6 and 8)', gn.refused && gn.before === 5 && gn.owns && gn.spent === 2800 + 16000 && gn.slots.includes(6) && gn.slots.includes(8) && !gn.slots.includes(7), JSON.stringify(gn));
  await P.evaluate(() => { const g = window.__game; g.life.close(); g.leaveVenue(true); for (let i = 0; i < 10; i++) g.tick(1 / 60); });
  const fire = await P.evaluate(() => {
    const g = window.__game, A = g.arsenal; A.select(5); for (let i = 0; i < 60; i++) g.tick(1 / 60);
    const k = A.key, m0 = A.ammo.revolver.mag; g.input.keys.add('KeyX'); A.update(1 / 60, { fire: true, aim: true }, g.walker, g.camera, true); g.input.keys.delete('KeyX'); const m1 = A.ammo.revolver.mag;
    A.select(7); for (let i = 0; i < 40; i++) g.tick(1 / 60); A.aimToggle = true; for (let i = 0; i < 80; i++) g.tick(1 / 60); const sniperKey = A.key, fov = g.camera.fov; A.aimToggle = false;
    return { k, shot: m0 - m1, sniperKey, fov: +fov.toFixed(1) };
  });
  check('the revolver draws and fires', fire.k === 'revolver' && fire.shot === 1, JSON.stringify(fire));
  check('the sniper rifle: aiming looks through the scope (the view closes right in)', fire.sniperKey === 'sniper' && fire.fov < 30, JSON.stringify(fire));

  console.log('ammunition, grenades and armour');
  const am = await P.evaluate(() => {
    const g = window.__game, L = g.life, A = g.arsenal, S = g.settings; A.restock(true);
    const r0 = A.ammo.pistol.reserve, g0 = A.gren; L.buyGun('ammo_pistol'); L.buyGun('ammo_pistol'); L.buyGun('grenades'); const r1 = A.ammo.pistol.reserve, g1 = A.gren;
    A.restock(true); const kept = A.ammo.pistol.reserve;
    const rifle = L.buyGun('ammo_rifle');
    L.buyGun('armour_heavy'); const a0 = S.armour; if (g.game.chaseOn) g.endChase(); g.game.hp = 100; g.hurtPlayer(20); const hp = g.game.hp, a1 = S.armour;
    // (and in a chase, on foot: the armour of the chase loses less)
    g.game.noWanted = 0; g.startWanted('gun'); const h0 = g.police.health; g.hurtPlayer(20); const chaseLoss = +(h0 - g.police.health).toFixed(1); g.endChase();
    return { r0, r1, kept, g0, g1, rifle, a0, hp: +hp.toFixed(1), a1: +a1.toFixed(1), chaseLoss, saved: !!S.arsenal };
  });
  check('ammunition on top of a full load, and more grenades; refilling from the boot keeps what you bought', am.r1 === am.r0 + 96 && am.kept === am.r1 && am.g1 === am.g0 + 4, JSON.stringify(am));
  check('no rifle rounds without the rifle', !am.rifle, JSON.stringify(am));
  check('body armour takes most of a hit for you, and wears down', am.a0 === 100 && am.hp > 90 && am.a1 < 100 && am.chaseLoss < 10, JSON.stringify(am));

  console.log('car add-ons');
  const md = await P.evaluate(() => {
    const g = window.__game, L = g.life, S = g.settings, c = g.car, w = g.walker;
    if (g.game.onFoot) { w.place(c.x - Math.cos(c.h) * 1.6, c.z + Math.sin(c.h) * 1.6, c.h); g.tick(1 / 60); g.enterCar(); g.tick(1 / 60); }
    const p0 = c.powerK || 1; L.buyGun('mod_engine'); L.buyGun('mod_engine'); L.buyGun('mod_tyres'); L.buyGun('mod_plating'); L.buyGun('mod_missiles'); g.tick(1 / 60);
    const out = { p0, power: +c.powerK.toFixed(2), grip: +c.gripK.toFixed(2), hit: +g.police.hurtK(10).toFixed(2), mods: S.mods };
    g.game.noWanted = 0; g.startWanted('gun'); out.missiles = g.police.ammoMissile; g.endChase();
    return out;
  });
  check('fitted to your own car: an engine tune (more power), sport tyres (more grip), armour plating (less damage), missile racks (more missiles in a chase)', md.p0 === 1 && md.power === 1.2 && md.grip === 1.08 && md.hit === 7.5 && md.missiles === 10, JSON.stringify(md));

  check('no script errors', logs.length === 0, logs.slice(0, 3).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
