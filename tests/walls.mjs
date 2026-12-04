// The police cannot see or shoot through buildings (police.js wallBetween, canSee, carFire; officers.js shoot): an officer just round the corner of
// a block from you, under 6 m away, does not see you, and the guns on a patrol car on the other side of a building never hurt you; in the open
// street, they still see you and still hit you.
import { check, open, step, finish } from './lib.mjs';
try {
  const { page: P, logs } = await open();
  await P.evaluate(() => { window.__noRender = true; });
  await P.click('button[data-m="free"]');
  await P.waitForFunction(() => window.__game.game.state === 'free', null, { timeout: 60000 });
  await step(P, 60);
  const r = await P.evaluate(async () => {
    const g = window.__game, pol = g.police, M = await import('/src/police.js');
    // A block near the middle of the city.
    let b = null; for (let x = 20; x < 400 && !b; x += 7) for (let z = 20; z < 400 && !b; z += 7) { const q = M.blockRectAt(x, z, 0); if (q && q[1] - q[0] > 12 && q[3] - q[2] > 12) b = q; }
    const [x0, x1, z0] = b;
    const me = { x: x0 - 1, z: z0 + 3 }, corner = { x: x0 + 3, z: z0 - 1 }, open = { x: x0 - 1, z: z0 - 9 };
    const seeCorner = pol.canSee(corner.x, corner.z, me.x, me.z, 200), seeOpen = pol.canSee(open.x, open.z, me.x, me.z, 200), d = Math.hypot(corner.x - me.x, corner.z - me.z);
    // A patrol car's gun, across the corner of the block (12 m away), firing over and over; then the same car out in the street.
    const fire = (cx, cz) => {
      pol.health = 100; pol.holdFire = false; pol.careful = false; const p = { x: me.x, z: me.z, y: 0, onFoot: true, speed: 0 };
      const c = { x: cx, z: cz, h: Math.atan2(me.x - cx, me.z - cz), y: 0, len: 4.6, kind: 0, sees: true, gunT: 0 }; let shots = 0;
      for (let i = 0; i < 400; i++) { pol._firers = 0; c.gunT = 0; c.burst = 1; pol.carFire(c, 0.016, p); shots++; }
      return 100 - pol.health;
    };
    const hurtWall = fire(x0 + 10, z0 - 1.5), hurtOpen = fire(x0 - 1, z0 - 12); pol.health = 100;
    return { b, d: +d.toFixed(1), seeCorner, seeOpen, hurtWall: +hurtWall.toFixed(1), hurtOpen: +hurtOpen.toFixed(1), wall: M.wallBetween(x0 + 10, z0 - 1.5, me.x, me.z) };
  });
  console.log(JSON.stringify(r));
  check('an officer just round the corner of a building (under 6 m away) does not see you through it', r.d < 6 && r.seeCorner === false, JSON.stringify(r));
  check('an officer along the open street does see you', r.seeOpen === true, JSON.stringify(r));
  check('a patrol car\'s gun on the other side of a building never hurts you', r.wall && r.hurtWall === 0, JSON.stringify(r));
  check('the same gun in the open street does', r.hurtOpen > 0, JSON.stringify(r));
  check('no script errors', logs.length === 0, logs.join(' | '));
} catch (e) { check('ran without throwing', false, String(e && e.stack || e)); }
await finish();
