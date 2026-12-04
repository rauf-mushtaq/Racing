// Hostages (heist.js grab / release, hostage.js out in the street; person.js captorPose and captivePose): with a gun out beside someone in a bank, the
// use button takes them; they are held in front of you (an arm round them, the gun at their head) and walk where you walk; the police who see you
// hold their fire and keep back, and no more come in while you have them; shoot at the police and they may shoot back, carefully. Let go, they run.
// Out of the door with them, they come too, and the police in the street hold their fire as well.
import { check, open, step, finish } from './lib.mjs';
import fs from 'fs';

const SHOTS = process.env.SHOTS || '';
try {
  const { page: P, logs } = await open();
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 60000 });
  await step(P, 60);
  await P.evaluate(() => { const g = window.__game; g.car.vx = 0; g.car.vz = 0; if (!g.game.onFoot) g.leaveCar(); window.__freeze = true; window.__toasts = []; const h = g.hud, o = h.toast.bind(h); h.toast = (t, s) => { window.__toasts.push(t); return o(t, s); }; g.brawl.clear(); g.brawl.enabled = false; });
  await step(P, 90);
  const ev = (f, ...a) => P.evaluate(f, ...a);
  const shot = async name => {
    if (!SHOTS) return;
    await ev(() => { window.__noRender = false; for (const e of document.body.children) if (e.tagName !== 'CANVAS') { e.dataset.vis = e.style.visibility; e.style.visibility = 'hidden'; } for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); });
    fs.writeFileSync(`${SHOTS}/${name}.png`, await P.screenshot());
    await ev(() => { window.__noRender = true; for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = e.dataset.vis || ''; });
  };

  // Into a bank, the pistol out, beside a customer.
  const g0 = await ev(async () => {
    const g = window.__game, w = g.walker; g.enterVenue({ kind: 'bank', x: w.x, z: w.z, seed: 5 }, true); g.game.insideT = 5; g.game.noWanted = 0;
    for (let i = 0; i < 40; i++) g.tick(1 / 60);
    const H = g.heist; await Promise.all(H.actors.map(a => new Promise(r => { const t0 = performance.now(); const f = () => a.walker.person || performance.now() - t0 > 20000 ? r() : setTimeout(f, 50); f(); })));
    // (no gun out yet: someone standing about, you just off to one side of where they face, close by)
    let look = null; const id = H.actors.find(a => a.state === 'idle' && a.walker.person);
    if (id) {
      const v = id.walker, ang = v.h + 0.8; w.place(v.x + Math.sin(ang) * 2.5, v.z + Math.cos(ang) * 2.5, v.h);
      for (let i = 0; i < 50; i++) { g.tick(1 / 60); id.state = 'idle'; }
      let want = Math.atan2(w.x - v.x, w.z - v.z) - v.h; want = Math.atan2(Math.sin(want), Math.cos(want));
      look = { want: +want.toFixed(2), k: +v.gazeK.toFixed(2), head: +v.person.headYaw.toFixed(2), on: v.gazeAt === w };
      w.place(v.x - Math.sin(v.h) * 14, v.z - Math.cos(v.h) * 14, v.h); for (let i = 0; i < 60; i++) { g.tick(1 / 60); id.state = 'idle'; } look.back = +v.gazeK.toFixed(2);
    }
    g.arsenal.select(0); for (let i = 0; i < 60; i++) g.tick(1 / 60);
    const c = H.actors.find(a => a.role === 'customer'); c.state = 'cower'; c.walker.crouching = true;
    w.place(c.x - 1.1, c.z, Math.PI / 2); for (let i = 0; i < 20; i++) g.tick(1 / 60);
    return { prompt: H.prompt, drawn: g.arsenal.cur >= 0, n: H.actors.length, look };
  });
  check('someone standing about turns their head to watch you go by (and back when you have gone)', g0.look && g0.look.k > 0.5 && Math.abs(g0.look.k - g0.look.want) < 0.3 && g0.look.head === g0.look.k && Math.abs(g0.look.back) < 0.1, JSON.stringify(g0.look));
  console.log('taking a hostage');
  check('with a gun out right beside someone, the prompt is TAKE A HOSTAGE', g0.prompt === 'TAKE A HOSTAGE', JSON.stringify(g0));
  const g1 = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist; window.__toasts = []; g.input.emit('use');
    const mid = []; for (let i = 0; i < 50; i++) { g.tick(1 / 60); if (i === 15) mid.push(+(H.hold ? H.hold.k : -1).toFixed(2), +w.captor.toFixed(2)); }
    const a = H.hold && H.hold.a, fx = Math.sin(w.h), fz = Math.cos(w.h), ahead = a ? (a.x - w.x) * fx + (a.z - w.z) * fz : -1, side = a ? Math.abs((a.x - w.x) * fz - (a.z - w.z) * fx) : -1;
    return { held: !!a, state: a && a.state, ahead: +ahead.toFixed(2), side: +side.toFixed(2), captor: +w.captor.toFixed(2), captive: a ? +a.walker.captive.toFixed(2) : 0, mid, prompt: H.prompt, toast: window.__toasts.join(' / '), loadK: +H.loadK.toFixed(2), crouch: a ? +a.walker.crouch.toFixed(2) : -1 };
  });
  check('the use button takes them: pulled up in front of you (over half a second), held there', g1.held && g1.state === 'held' && Math.abs(g1.ahead - 0.36) < 0.08 && g1.side < 0.08 && g1.mid[0] > 0.2 && g1.mid[0] < 0.9 && g1.crouch < 0.2, JSON.stringify(g1));
  check('an arm round them and the gun at their head (the holding pose), their hands up (the held pose)', g1.captor > 0.95 && g1.captive > 0.9, JSON.stringify(g1));
  check('you are told the police will not shoot, and you go slowly; the button now lets them go', /WILL NOT SHOOT/.test(g1.toast) && g1.loadK <= 0.5 && g1.prompt === 'LET THE HOSTAGE GO', JSON.stringify(g1));
  // The gun at the head: where the muzzle is, next to the hostage's head.
  const gun = await ev(() => {
    const g = window.__game, w = g.walker, a = g.heist.hold.a, m = g.arsenal.models[g.arsenal.key]; m.updateMatrixWorld(true);
    const p = new m.position.constructor(); m.getWorldPosition(p); const hp = new m.position.constructor(); a.walker.person.worldPos('Bip01_Head', hp);
    return { d: +p.distanceTo(hp).toFixed(2), gy: +(p.y - w.y).toFixed(2), hy: +(hp.y - w.y).toFixed(2) };
  });
  check('the gun is held up beside the hostage\'s head', gun.d < 0.35 && gun.gy > 1.3, JSON.stringify(gun));
  await ev(() => { const g = window.__game, w = g.walker, s = Math.sin(w.h), c = Math.cos(w.h); window.__cam = () => [w.x + s * 2.4 + c * 0.9, w.y + 1.65, w.z + c * 2.4 - s * 0.9, w.x + s * 0.2, w.y + 1.35, w.z + c * 0.2, 40]; });
  await shot('hostage_held');

  console.log('walking with them');
  const wk = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist, a = H.hold.a, x0 = w.x, z0 = w.z, b = g.interior.room.bounds; let worst = 0, inside = true;
    for (let i = 0; i < 60 * 4; i++) { w.update(1 / 60, { mx: 0, my: 1 }, w.h, null); H.update(1 / 60); const fx = Math.sin(w.h), fz = Math.cos(w.h); worst = Math.max(worst, Math.abs((a.x - w.x) * fx + (a.z - w.z) * fz - 0.36)); if (a.x < b.x0 || a.x > b.x1 || a.z < b.z0 || a.z > b.z1) inside = false; }
    return { moved: +Math.hypot(w.x - x0, w.z - z0).toFixed(2), worst: +worst.toFixed(2), inside, speed: +a.walker.speed.toFixed(2) };
  });
  check('they walk in front of you as you go (and you go slowly)', wk.moved > 1 && wk.moved < 4.5 * 1.9 && wk.worst < 0.12 && wk.inside, JSON.stringify(wk));

  console.log('the police');
  const pol = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist; window.__toasts = []; g.game.hp = 100; H.holdToldT = 0; H.waitTold = false;
    for (const a of H.actors) if (a.armed && !a.cop) { a.alive = false; a.remove = true; a.walker.show(false); }
    H.alarm = true; H.dispatched = true; H.dispatchT = 0; H.copT = 0; H.copWave = 0; H.copsIn = 0; H.spawnCops(2);
    const C = H.actors.filter(a => a.cop), fx = Math.sin(w.h), fz = Math.cos(w.h);
    C.forEach((c, i) => { c.walker.place(w.x + fx * 9 + (i ? 1.5 : -1.5) * fz, w.z + fz * 9 - (i ? 1.5 : -1.5) * fx, w.h + Math.PI); c.state = 'fight'; c.lx = w.x; c.lz = w.z; c.t = 5; });
    const mag0 = C.map(c => c.mag), copT0 = H.copT; let minD = 99;
    for (let i = 0; i < 60 * 5; i++) { g.tick(1 / 60); for (const c of C) minD = Math.min(minD, Math.hypot(c.x - w.x, c.z - w.z)); }
    return { hp: g.game.hp, fired: C.map((c, i) => mag0[i] - c.mag), states: C.map(c => c.state), minD: +minD.toFixed(1), copT: +(H.copT - copT0).toFixed(2), more: H.copsIn, toast: window.__toasts.join(' / '), aim: C.map(c => +c.W.aimK.toFixed(2)) };
  });
  check('the police who see you hold their fire (none fired, you are not hurt), guns on you', pol.fired.every(n => n === 0) && pol.hp === 100 && pol.aim.every(k => k > 0.8) && /HOLD THEIR FIRE/.test(pol.toast), JSON.stringify(pol));
  check('they keep back (no closer than about seven metres)', pol.minD > 6.3, JSON.stringify(pol));
  check('and no more come in while you have a hostage: they wait outside', pol.copT === 0 && pol.more === 2 && /WAITING OUTSIDE/.test(pol.toast), JSON.stringify(pol));
  await ev(() => { const g = window.__game, w = g.walker, s = Math.sin(w.h), c = Math.cos(w.h); window.__cam = () => [w.x - s * 3.0 + c * 1.6, w.y + 2.0, w.z - c * 3.0 - s * 1.6, w.x + s * 6, w.y + 1.2, w.z + c * 6, 55]; });
  await shot('hostage_police');
  const prov = await ev(() => {
    const g = window.__game, H = g.heist, C = H.actors.filter(a => a.cop && a.alive); const mag0 = C.map(c => c.mag);
    g.game.hp = 100; H.gunshot('pistol'); let shots = 0; for (let i = 0; i < 60 * 3; i++) { if (i % 60 === 0) H.gunshot('pistol'); g.tick(1 / 60); }
    shots = C.reduce((s, c, i) => s + Math.max(0, mag0[i] - c.mag), 0); return { shots, provoked: H.provokedT > 0, hp: g.game.hp };
  });
  check('shoot at them with a hostage in front of you and they shoot back (carefully)', prov.shots > 0, JSON.stringify(prov));

  console.log('letting go');
  const rel = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist, a = H.hold.a; H.provokedT = 0; g.input.emit('use');
    for (let i = 0; i < 60; i++) g.tick(1 / 60);
    return { held: !!H.hold, state: a.state, captor: +w.captor.toFixed(2), captive: +a.walker.captive.toFixed(2), hold: w.hold };
  });
  check('the use button lets them go: they run (or drop), and your arms come back', !rel.held && (rel.state === 'flee' || rel.state === 'cower' || rel.state === 'down') && rel.captor < 0.1 && rel.captive < 0.1 && !rel.hold, JSON.stringify(rel));

  console.log('out of the door with a hostage');
  const out = await ev(() => {
    const g = window.__game, w = g.walker, H = g.heist, R = H.room; window.__toasts = [];
    for (const a of H.actors) if (a.cop) { a.alive = false; a.remove = true; }
    g.tick(1 / 60);
    const c = H.actors.find(a => a.alive && !a.remove && H.canHold(a)); w.place(c.x - 1.0, c.z, Math.PI / 2); for (let i = 0; i < 5; i++) g.tick(1 / 60);
    if (g.arsenal.cur < 0) { g.arsenal.select(0); for (let i = 0; i < 60; i++) g.tick(1 / 60); }
    H.grab(c); for (let i = 0; i < 50; i++) g.tick(1 / 60);
    g.leaveVenue(true); for (let i = 0; i < 30; i++) g.tick(1 / 60);
    const h = g.hostage; return { have: !!h, held: h && h.held, inside: !!g.game.inside, hf: g.police.holdFire, captor: +w.captor.toFixed(2), d: h ? +Math.hypot(h.walker.x - w.x, h.walker.z - w.z).toFixed(2) : -1, toast: window.__toasts.join(' / ') };
  });
  check('they come out with you, still held, and the police in the street will not shoot', out.have && out.held && !out.inside && out.hf && out.captor > 0.9 && Math.abs(out.d - 0.36) < 0.1 && /WILL NOT SHOOT/.test(out.toast), JSON.stringify(out));
  await ev(() => { const g = window.__game, w = g.walker, s = Math.sin(w.h), c = Math.cos(w.h); window.__cam = () => [w.x + s * 3.4 + c * 1.4, w.y + 1.7, w.z + c * 3.4 - s * 1.4, w.x, w.y + 1.3, w.z, 45]; });
  await shot('hostage_street');
  const go = await ev(() => {
    const g = window.__game, w = g.walker, h = g.hostage; g.car.x = w.x + 200; g.car.z = w.z + 200; g.input.emit('use'); for (let i = 0; i < 60; i++) g.tick(1 / 60);
    const d1 = Math.hypot(h.walker.x - w.x, h.walker.z - w.z); for (let i = 0; i < 60 * 9; i++) g.tick(1 / 60);
    return { held: h.held, d1: +d1.toFixed(1), gone: !g.hostage, hf: g.police.holdFire, captor: +w.captor.toFixed(2) };
  });
  check('let go in the street, they run off and are gone; the police may shoot again', !go.held && go.d1 > 1.5 && go.gone && !go.hf && go.captor < 0.05, JSON.stringify(go));
  await ev(() => { window.__cam = null; });
  check('no script errors', logs.length === 0, logs.slice(0, 4).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();
