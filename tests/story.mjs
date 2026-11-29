// The story (src/story.js) and what came with it: the missions' markers and the people waiting at them, the cutscene (the letterbox, the subtitles, the
// camera on whoever is talking), the steps of a mission (getting a car, driving somewhere to meet someone, a fight, a chase that ends with the car
// wrecked, a robbery, losing the police), passing (the money, MISSION PASSED) and failing (knocked out: MISSION FAILED, the marker back), joining a gang
// (its perk works), the planes at the airfield (flying through rings, landing) and the new places to rob (a pawn shop, a pharmacy, a casino).
import { check, open, step, finish } from './lib.mjs';

try {
  const { page: P, logs } = await open({ init: () => { try { localStorage.setItem('sunsetcity.v1', JSON.stringify({ quality: 'low', renderScale: 0.75, cash: 0, lifeV: 1 })); } catch (e) { /* private mode */ } } });
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 60000 });
  await step(P, 30);
  await P.evaluate(() => { window.__freeze = true; });
  const tick = (n, keys = []) => P.evaluate(([n, keys]) => { const g = window.__game, k = g.input.keys; for (const c of keys) k.add(c); for (let i = 0; i < n; i++) g.tick(1 / 30); for (const c of keys) k.delete(c); }, [n, keys]);
  const S = () => P.evaluate(() => { const s = window.__game.story; return { ...s.summary, cut: !!s.cut, say: !!s.say, obj: document.getElementById('obj').textContent, title: document.querySelector('#mtitle .t').textContent, cash: window.__game.settings.cash || 0 }; });
  // Skip the talk, a line at a time (as Space does), and run the game a moment.
  const talkThrough = () => P.evaluate(() => { const g = window.__game, s = g.story; for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } for (let i = 0; i < 3; i++) g.tick(1 / 30); });

  console.log('the first marker');
  const h0 = await P.evaluate(() => { const g = window.__game, s = g.story, marks = s.mapMarks(); return { hint: document.getElementById('story-hint').textContent, marks: marks.map(m => m.g + ':' + m.name), open: s.available().map(m => m.id) }; });
  check('a new game: one mission open (HOMECOMING, Dez in Old Town), on the map as D, and a hint at the top of the screen', h0.open.length === 1 && h0.open[0] === 'homecoming' && h0.marks.some(m => m.startsWith('D:HOMECOMING')) && /DEZ/.test(h0.hint), JSON.stringify(h0));
  // Go there (on foot): the marker and Dez appear.
  const m0 = await P.evaluate(() => { const g = window.__game, s = g.story, p = s.place('garage'); if (!g.game.onFoot) g.leaveCar(true); g.city.loadNow(p[0], p[1], 1); g.walker.place(p[0] + 30, p[1], 0); for (let i = 0; i < 6; i++) g.tick(1 / 30); const sp = s.spotOf('garage', true), mk = s.markers.get('homecoming'), npc = s.npcs.get('homecoming'); return { sp: sp && [Math.round(sp.x), Math.round(sp.z)], mk: !!mk && mk.visible, npc: !!npc, npcAt: npc && [Math.round(npc.w.x), Math.round(npc.w.z)], clear: g.spotClear(sp.x, sp.z) }; });
  check('near the garage the marker stands on the pavement (a clear spot), and Dez waits by it', m0.mk && m0.npc && m0.clear && Math.hypot(m0.sp[0] + 372, m0.sp[1] - 590) < 140 && Math.hypot(m0.npcAt[0] - m0.sp[0], m0.npcAt[1] - m0.sp[1]) < 3, JSON.stringify(m0));
  const c0 = await P.evaluate(() => { const g = window.__game, s = g.story, sp = s.spotOf('garage', true); g.walker.place(sp.x, sp.z, 0); for (let i = 0; i < 3; i++) g.tick(1 / 30); const cam = g.camera.position, npc = s.cut && s.cut.npc; return { cut: !!s.cut, cls: document.body.classList.contains('cutscene'), who: document.getElementById('sub-who').textContent, txt: document.getElementById('sub-txt').textContent, title: document.querySelector('#mtitle .t').textContent, camNear: npc ? Math.hypot(cam.x - g.walker.x, cam.z - g.walker.z) < 4 : false, cur: s.summary.current }; });
  check('walk into the marker: the mission starts (its title), the letterbox comes down and Dez speaks (subtitles), the camera close on the two of you', c0.cut && c0.cls && c0.who === 'DEZ' && /Five years/.test(c0.txt) && c0.title === 'HOMECOMING' && c0.camNear && c0.cur === 'homecoming', JSON.stringify(c0));
  const c1 = await P.evaluate(() => { const g = window.__game, w = g.walker, x0 = w.x, z0 = w.z, k = g.input.keys; k.add('KeyW'); for (let i = 0; i < 30; i++) g.tick(1 / 30); k.delete('KeyW'); return { moved: Math.hypot(w.x - x0, w.z - z0) }; });
  check('while they talk you stand still (W does nothing)', c1.moved < 0.3, JSON.stringify(c1));
  await talkThrough();
  const c2 = await S();
  check('the talk over: the first step, GET A CAR, on the screen', !c2.cut && c2.step === 'board' && /Get a car/.test(c2.obj), JSON.stringify(c2));

  console.log('driving to Mama Lu');
  const d0 = await P.evaluate(() => { const g = window.__game, w = g.walker, x = w.x, z = w.z; g.car.reset(x, z, 0); g.car.px = g.car.x; g.car.pz = g.car.z; g.tick(1 / 30); w.place(g.car.x + 1.9, g.car.z, -Math.PI / 2); for (let i = 0; i < 3; i++) g.tick(1 / 30); const ok = g.enterCar(); for (let i = 0; i < 4; i++) g.tick(1 / 30); return { ok, step: g.story.summary.step, obj: document.getElementById('obj').textContent, nav: !document.getElementById('nav').classList.contains('hidden') }; });
  check('in a car: the next step, drive to the diner, and the arrow points the way', d0.ok && d0.step === 'goto' && /diner/.test(d0.obj) && d0.nav, JSON.stringify(d0));
  const d1 = await P.evaluate(() => { const g = window.__game, s = g.story, p = s.place('diner'); g.city.loadNow(p[0], p[1], 1); g.car.reset(p[0] + 60, p[1], 0); g.car.px = g.car.x; g.car.pz = g.car.z; for (let i = 0; i < 4; i++) g.tick(1 / 30); const sp = s.st.spot; g.car.reset(sp.x, sp.z, 0); g.car.px = g.car.x; g.car.pz = g.car.z; for (let i = 0; i < 4; i++) g.tick(1 / 30); const obj = document.getElementById('obj').textContent, lu = [...s.npcs.values()].find(n => n.who === 'lu'); g.car.reset(sp.x + 14, sp.z + 14, 0); g.car.px = g.car.x; g.car.pz = g.car.z; g.car.vx = g.car.vy = 0; g.leaveCar(true); for (let i = 0; i < 20; i++) g.tick(1 / 30); g.walker.place(sp.x, sp.z, 0); for (let i = 0; i < 4; i++) g.tick(1 / 30); return { obj, lu: !!lu, cut: !!s.cut, who: document.getElementById('sub-who').textContent }; });
  check('at the diner Mama Lu is waiting; get out, and the two of you talk', d1.lu && /GET OUT/.test(d1.obj) && d1.cut && d1.who === 'MAMA LU', JSON.stringify(d1));
  await talkThrough(); await tick(4);
  const d2 = await S();
  check('HOMECOMING passed: MISSION PASSED, $1,500, and the next mission (TORCH SONG) is open', d2.done === 1 && !d2.current && d2.title === 'MISSION PASSED' && d2.cash === 1500, JSON.stringify(d2));

  console.log('a fight and a chase');
  const f0 = await P.evaluate(() => { const g = window.__game, s = g.story; s.cooldown = 0; s.start(s.find('torch')); return s.summary.current; });
  await talkThrough();
  const f1 = await P.evaluate(() => { const g = window.__game, s = g.story, sp = s.spotOf('docks', true); g.city.loadNow(sp.x, sp.z, 1); g.walker.place(sp.x, sp.z, 0); for (let i = 0; i < 4; i++) g.tick(1 / 30); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } for (let i = 0; i < 4; i++) g.tick(1 / 30); return { step: s.summary.step, enemies: s.enemies.length, arrows: s.arrows.filter(a => a.visible).length, obj: document.getElementById('obj').textContent }; });
  check('at the docks three of them come at you, each with a red arrow over them, counted on the screen', f0 === 'torch' && f1.step === 'fight' && f1.enemies === 3 && f1.arrows === 3 && /0 \/ 3/.test(f1.obj), JSON.stringify(f1));
  const f2 = await P.evaluate(() => { const g = window.__game, s = g.story; for (const b of s.enemies) b.hit(999, { gun: true, dir: { x: 1, z: 0 } }); for (let i = 0; i < 6; i++) g.tick(1 / 30); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } for (let i = 0; i < 6; i++) g.tick(1 / 30); return { step: s.summary.step, target: !!s.target, obj: document.getElementById('obj').textContent }; });
  check('all three down: the driver gets away in the grey van (a real car to chase)', f2.step === 'chase' && f2.target && /grey van/.test(f2.obj), JSON.stringify(f2));
  const f3 = await P.evaluate(() => { const g = window.__game, s = g.story, T = s.target, x0 = T.x, z0 = T.z; for (let i = 0; i < 60; i++) g.tick(1 / 30); return { moved: Math.round(Math.hypot(T.x - x0, T.z - z0)), v: +T.v.toFixed(1) }; });
  check('the van drives off down the street', f3.moved > 15 && f3.v > 3, JSON.stringify(f3));
  // Ram it: the car is put right behind it, going faster than it is.
  const f4 = await P.evaluate(() => { const g = window.__game, s = g.story, T = s.target; let hits = 0; g.walker.place(T.x + 6, T.z, 0); g.enterCar && null;
    // (into your car: it is put behind the van, and driven into it again and again)
    if (g.game.onFoot) { g.car.reset(g.walker.x, g.walker.z, 0); g.tick(1 / 30); g.walker.place(g.car.x + 1.9, g.car.z, -Math.PI / 2); g.tick(1 / 30); g.enterCar(); }
    for (let k = 0; k < 12 && !T.wreck; k++) { const fx = Math.sin(T.h), fz = Math.cos(T.h); g.car.reset(T.x - fx * 3, T.z - fz * 3, T.h); g.car.vx = T.v + 22; g.car.px = g.car.x; g.car.pz = g.car.z; const hp = T.hp; for (let i = 0; i < 3; i++) g.tick(1 / 30); if (T.hp < hp) hits++; }
    for (let i = 0; i < 60; i++) g.tick(1 / 30); return { wreck: T.wreck, hits, step: s.summary.step, cur: s.summary.current }; });
  check('rammed again and again it is wrecked (it blows up) and the mission goes on', f4.wreck && f4.hits >= 2, JSON.stringify(f4));
  await talkThrough(); await tick(4);
  const f5 = await S();
  check('TORCH SONG passed', f5.done === 2 && !f5.current && f5.title === 'MISSION PASSED', JSON.stringify(f5));

  console.log('failing');
  const k0 = await P.evaluate(() => { const g = window.__game, s = g.story; s.cooldown = 0; s.start(s.find('corner')); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } const step = s.summary.step; g.knockedOut(); for (let i = 0; i < 4; i++) g.tick(1 / 30); return { step, cur: s.summary.current, title: document.querySelector('#mtitle .t').textContent, sub: document.querySelector('#mtitle .s').textContent, open: s.available().map(m => m.id) }; });
  check('knocked out in the middle of one: MISSION FAILED, and it is open again to try again', k0.step === 'rob' && !k0.cur && k0.title === 'MISSION FAILED' && /KNOCKED OUT/.test(k0.sub) && k0.open.includes('corner'), JSON.stringify(k0));
  await tick(60);

  console.log('a robbery, and a gang');
  const r0 = await P.evaluate(() => { const g = window.__game, s = g.story; g.game.ko = false; s.cooldown = 0; s.start(s.find('corner')); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } s.event('robbed', { kind: 'shop', loot: 400 }); const small = s.summary.step; s.event('robbed', { kind: 'shop', loot: 2400 }); for (let i = 0; i < 20; i++) g.tick(1 / 30); return { small, after: s.summary.step }; });
  check('rob a store: too little and it does not count; enough, and (not wanted) on to the next step', r0.small === 'rob' && r0.after === 'goto', JSON.stringify(r0));
  await P.evaluate(() => { const g = window.__game, s = g.story; s.pass(); s.d.done.push('sides'); s.cooldown = 0; g.tick(1 / 30); });
  const g0 = await P.evaluate(() => { const s = window.__game.story; return { open: s.available().map(m => m.id), marks: s.mapMarks().map(m => m.name) }; });
  check('after PICK A SIDE the four gangs\' initiations are open (each boss on the map, in the gang\'s colour)', ['g_kings', 'g_syndicate', 'g_vipers', 'g_saints'].every(id => g0.open.includes(id)) && g0.marks.some(n => /^KINGS:/.test(n)) && g0.marks.some(n => /^SAINTS:/.test(n)), JSON.stringify(g0));
  const g1 = await P.evaluate(() => { const g = window.__game, s = g.story; s.start(s.find('g_vipers')); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } const sp = s.spotOf('vturf', true); if (!g.game.onFoot) g.leaveCar(true); g.walker.place(sp.x, sp.z, 0); for (let i = 0; i < 6; i++) g.tick(1 / 30); const n = s.enemies.length; for (const b of s.enemies) b.hit(999, { gun: true, dir: { x: 1, z: 0 } }); for (let i = 0; i < 6; i++) g.tick(1 / 30); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } for (let i = 0; i < 4; i++) g.tick(1 / 30); return { n, gang: s.d.gang, tough: s.perk('tough'), sub: document.querySelector('#mtitle .s').textContent }; });
  check('beat the five Kings off the Vipers\' corner: you are a Viper, and its perk is yours', g1.n === 5 && g1.gang === 'vipers' && g1.tough && /VIPERS/.test(g1.sub), JSON.stringify(g1));
  const g2 = await P.evaluate(() => { const g = window.__game; g.game.hp = 100; g.hurtPlayer(30); return Math.round(100 - g.game.hp); });
  check('a Viper takes a third less damage (30 is about 20)', g2 >= 19 && g2 <= 21, String(g2));

  console.log('the planes');
  const p0 = await P.evaluate(() => { const g = window.__game, r = g.rides.list.filter(r => r.kind === 'jet' || r.kind === 'prop'); return r.map(q => ({ kind: q.kind, built: !!q.craft, x: Math.round(q.x), z: Math.round(q.z) })); });
  check('a business jet and a light aircraft wait on the airfield\'s apron', p0.length === 2 && p0.every(r => r.built && r.x > 5440 && r.x < 5500), JSON.stringify(p0));
  const p1 = await P.evaluate(() => { const g = window.__game, s = g.story; s.d.done.push('ledger', 'ice', 'highroller', 'vault'); s.cooldown = 0; s.start(s.find('wings')); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); }
    const r = g.rides.list.find(q => q.kind === 'prop'), c = r.craft; g.city.loadNow(c.x, c.z, 0); if (!g.game.onFoot) g.leaveCar(true); g.walker.place(c.x + 1, c.z + 2.5, 0); for (let i = 0; i < 4; i++) g.tick(1 / 30); const pr = document.getElementById('prompt-txt').textContent; g.takeRide(r); for (let i = 0; i < 4; i++) g.tick(1 / 30);
    return { pr, step: s.summary.step, chase: !!g.game.chaseOn, craft: g.game.craft && g.game.craft.kind, rings: s.rings.length }; });
  check('LEARNING TO FLY: the plane is lent (no police), and six rings to fly through', p1.craft === 'prop' && !p1.chase && p1.step === 'rings' && p1.rings === 6, JSON.stringify(p1));
  const p2 = await P.evaluate(() => { const g = window.__game, s = g.story, c = g.game.craft; let n = 0; for (const R of [...s.rings]) { c.x = R.position.x; c.y = R.position.y; c.z = R.position.z; c.onGround = false; c.v = c.speed = 40; g.tick(1 / 30); n++; } return { step: s.summary.step, n }; });
  check('through every ring, then: land', p2.step === 'land', JSON.stringify(p2));
  const p3 = await P.evaluate(() => { const g = window.__game, s = g.story, c = g.game.craft; c.place(5400, 3300, 0, c.floor(5400, 3300)); c.v = c.speed = 0; c.onGround = true; c.thr = 0; for (let i = 0; i < 6; i++) g.tick(1 / 30); for (let i = 0; i < 40 && (s.cut || s.say); i++) { s.next(); g.tick(1 / 30); } for (let i = 0; i < 4; i++) g.tick(1 / 30); return { done: s.done('wings'), title: document.querySelector('#mtitle .t').textContent }; });
  check('stopped on the runway: LEARNING TO FLY passed', p3.done && p3.title === 'MISSION PASSED', JSON.stringify(p3));
  const p4 = await P.evaluate(() => { const g = window.__game, c = g.game.craft; c.place(5400, 3300, 0, c.floor(5400, 3300) + 40); c.onGround = false; c.v = 60; c.climbV = -14; c.pitch = -0.3; for (let i = 0; i < 120 && g.game.craft; i++) g.tick(1 / 30); return { out: !g.game.craft, onFoot: g.game.onFoot, hp: Math.round(g.game.hp) }; });
  check('flown into the ground: it crashes, you are thrown clear and hurt', p4.out && p4.onFoot && p4.hp < 100, JSON.stringify(p4));

  console.log('the new places to rob');
  const v0 = await P.evaluate(() => { const g = window.__game, out = {}; for (const kind of ['pawn', 'pharmacy', 'casino']) { const v = { kind, x: g.walker.x, z: g.walker.z, dx: 0, dz: 1, seed: 7 }; g.game.onFoot = true; g.walker.show(true); const ok = g.enterVenue(v, true); for (let i = 0; i < 4; i++) g.tick(1 / 30); const I = g.interior, R = I.room; out[kind] = { ok, items: R ? R.items.length : 0, staff: g.heist.actors.length, value: R ? R.items.reduce((a, it) => a + (it.value || 0), 0) : 0, name: g.heist.type && g.heist.type.name, vault: R ? R.items.some(it => it.type === 'vault') : false }; g.leaveVenue(true); for (let i = 0; i < 3; i++) g.tick(1 / 30); } return out; });
  check('a pawn shop: glass counters, a till and a safe, the broker and others inside', v0.pawn.ok && v0.pawn.items >= 8 && v0.pawn.staff >= 3 && v0.pawn.name === 'PAWN SHOP', JSON.stringify(v0.pawn));
  check('a pharmacy: the till and the drug safe, a guard', v0.pharmacy.ok && v0.pharmacy.items >= 2 && v0.pharmacy.staff >= 4 && v0.pharmacy.name === 'PHARMACY', JSON.stringify(v0.pharmacy));
  check('a casino: chips on nine tables, the cage, a vault with its pallets, guards and gamblers (over $100,000 in it)', v0.casino.ok && v0.casino.items >= 18 && v0.casino.vault && v0.casino.staff >= 15 && v0.casino.value > 100000, JSON.stringify(v0.casino));

  const errs = logs.filter(l => /pageerror|TypeError|ReferenceError/.test(l));
  check('no errors', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) { check('the story test ran', false, e.stack || String(e)); }
await finish();
