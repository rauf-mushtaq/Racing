// The police in the new city (roadnet.js): how a cruiser finds its way along the streets to you, where the solid buildings are (from the plots, so a
// cop can see and steer without the streamed colliders), where one comes in from, and where a roadblock goes. The old city's grid version is in police.js.
//
// The way: a shortest-path search over the junctions, run from the goal (you, or where you were last seen) and kept for a second or so, so every
// cruiser after the same goal shares it. A cruiser on a street then drives towards whichever end of it is nearer the goal by road, a little way
// ahead of itself along the street (on its own side of the road, round a roundabout's island), and on into the next street the search picks.
import { EDGES, NODES, nearestRoad, roadSdf } from './roadnet.js';
import { builtAt } from './netlots.js';

// ---- Solid -----------------------------------------------------------------------------------------------------------------------------------------------
export const netSolid = (x, z) => roadSdf(x, z) > 4 && builtAt(x, z);
const _push = { nx: 0, nz: 0, pen: 0 };
// Out of a building (towards the road it fronts), or null if (x, z) is clear.
export function netPushOut(x, z, r) {
  let hit = false; for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]]) if (netSolid(x + ox, z + oz)) { hit = true; break; }
  if (!hit) return null;
  const R = nearestRoad(x, z); if (!R) return null;
  const e = R.e, i = R.i, px = e.x[i] + (e.x[i + 1] - e.x[i]) * R.t, pz = e.z[i] + (e.z[i + 1] - e.z[i]) * R.t, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz) || 1;
  _push.nx = dx / d; _push.nz = dz / d; _push.pen = Math.min(1.2, Math.max(0.3, d - e.hw - 4)); return _push;
}
// Distance along a ray to the first building (3 m steps), or maxD.
export function netRaycast(ax, az, dx, dz, maxD) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (netSolid(ax, az)) return 0;
  for (let t = 3; t < maxD; t += 3) if (netSolid(ax + dx * t, az + dz * t)) return t - 1.5;
  return maxD;
}
// Is the straight line from a to b on the roads all the way (so a cruiser can drive it directly, not across the lawns)?
export function netRoadLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 8); for (let k = 1; k < n; k++) if (roadSdf(ax + (bx - ax) * k / n, az + (bz - az) * k / n) > 2.5) return false; return true; }
// The island in the middle of a roundabout is solid too.
export function netIsland(o, r) {
  for (const n of NODES) {
    if (!(n.island > 0)) continue; const dx = o.x - n.x, dz = o.z - n.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
    const d = Math.hypot(dx, dz), R = n.island + r; if (d >= R) continue;
    const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0; o.x += nx * (R - d); o.z += nz * (R - d); return true;
  }
  return false;
}

// ---- The way to a goal -----------------------------------------------------------------------------------------------------------------------------------
const ROUTES = new Map();
let clock = 0;
export const navTick = dt => { clock += dt; };
function along(R) { const e = R.e; return e.s[R.i] + (e.s[R.i + 1] - e.s[R.i]) * R.t; }
// dist[node]: the distance by road from each junction to the goal.
export function routeTo(gx, gz) {
  const key = Math.round(gx / 30) * 4096 + Math.round(gz / 30), old = ROUTES.get(key);
  if (old && clock - old.t < 1.5) return old;
  const R = nearestRoad(gx, gz); if (!R) return null;
  const e = R.e, s = along(R), dist = old ? old.dist : new Float64Array(NODES.length); dist.fill(Infinity);
  const heap = [];
  const push = (n, d) => { if (d >= dist[n]) return; dist[n] = d; heap.push([d, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  push(e.a, s); push(e.b, e.length - s);
  while (heap.length) {
    const [d, u] = pop(); if (d > dist[u]) continue;
    for (const id of NODES[u].edges) { const E = EDGES[id], v = E.a === u ? E.b : E.a; push(v, d + E.length); }
  }
  const out = { t: clock, dist, eid: e.id, s, gx, gz };
  ROUTES.set(key, out); if (ROUTES.size > 24) { for (const [k, v] of ROUTES) if (clock - v.t > 3) ROUTES.delete(k); }
  return out;
}
// A point at distance s along edge e, moved `off` to the right of travel direction dir.
function pointOn(e, s, dir, off, out) {
  s = Math.max(0, Math.min(e.length, s)); let i = 0, lo = 0, hi = e.n - 2; while (lo <= hi) { const m = (lo + hi) >> 1; if (e.s[m] <= s) { i = m; lo = m + 1; } else hi = m - 1; }
  const f = (s - e.s[i]) / ((e.s[i + 1] - e.s[i]) || 1), x = e.x[i] + (e.x[i + 1] - e.x[i]) * f, z = e.z[i] + (e.z[i + 1] - e.z[i]) * f, tx = e.tx[i] * dir, tz = e.tz[i] * dir;
  out[0] = x - tz * off; out[1] = z + tx * off; return out;
}
const sideOff = e => e.median > 0 ? e.median + (e.hw - e.median) * 0.45 : Math.min(2.4, e.hw * 0.32);
// Of the streets out of junction n (not `from`, unless it is a dead end), the one that leads nearest the goal.
function nextEdge(n, from, route) {
  let best = null, bd = Infinity;
  for (const id of NODES[n].edges) { if (id === from && NODES[n].edges.length > 1) continue; const E = EDGES[id], v = E.a === n ? E.b : E.a, d = id === route.eid ? (E.a === n ? route.s : E.length - route.s) : E.length + route.dist[v]; if (d < bd) { bd = d; best = E; } }
  return best;
}
// Where a cruiser at c (x, z, h, speed) should steer for now, to reach (gx, gz) by road. out = [x, z]. Returns false if it cannot tell (then head
// straight for the goal).
export function netNavTarget(c, gx, gz, out) {
  const route = routeTo(gx, gz), R = nearestRoad(c.x, c.z); c.navCap = Infinity;
  if (!route || !R) { out[0] = gx; out[1] = gz; return false; }
  const e = R.e, s = along(R), fx = Math.sin(c.h), fz = Math.cos(c.h);
  if (R.d > e.hw + 5) { c.navCap = 10; const i = R.i; out[0] = e.x[i] + (e.x[i + 1] - e.x[i]) * R.t + e.tx[i] * (e.tx[i] * fx + e.tz[i] * fz >= 0 ? 6 : -6); out[1] = e.z[i] + (e.z[i + 1] - e.z[i]) * R.t + e.tz[i] * (e.tx[i] * fx + e.tz[i] * fz >= 0 ? 6 : -6); return true; }   // off the road: straight back onto it
  const look = 14 + (c.speed || 0) * 0.65, facing = e.tx[R.i] * fx + e.tz[R.i] * fz >= 0 ? 1 : -1;
  if (e.id === route.eid) {                                                                         // on the goal's street: along it to the goal
    const dir = route.s >= s ? 1 : -1; if (Math.abs(route.s - s) < look) { out[0] = gx; out[1] = gz; return true; }
    pointOn(e, s + dir * look, dir, sideOff(e), out); return true;
  }
  // Which way along this street: towards the end nearer the goal by road (turning round costs a little, so it does not dither).
  const toA = s + route.dist[e.a] + (facing > 0 ? 30 : 0), toB = e.length - s + route.dist[e.b] + (facing < 0 ? 30 : 0), dir = toB <= toA ? 1 : -1;
  const endN = NODES[dir > 0 ? e.b : e.a], rem = dir > 0 ? e.length - s : s, off = sideOff(e);
  for (const n of [NODES[e.a], NODES[e.b]]) {
    if (n.kind === 'round' && Math.hypot(c.x - n.x, c.z - n.z) < n.r + 5) c.navCap = 14;                                                      // in (or entering) a roundabout: round the island, keeping it on the left as the traffic does
    if (n.kind !== 'round' || Math.hypot(c.x - n.x, c.z - n.z) > n.r + 5) continue;
    const leaving = n !== endN && rem > 0;                                                         // (just come out of it along this street: carry on)
    if (leaving && Math.hypot(c.x - n.x, c.z - n.z) > n.island + 7) break;
    const nx = n === endN ? (nextEdge(n.id, e.id, route) || e) : e, ndir = nx.a === n.id ? 1 : -1, ex = pointOn(nx, ndir > 0 ? n.r + 10 : nx.length - n.r - 10, ndir, sideOff(nx), [0, 0]);
    const a0 = Math.atan2(c.z - n.z, c.x - n.x), a1 = Math.atan2(ex[1] - n.z, ex[0] - n.x); let sweep = a0 - a1; while (sweep < 0) sweep += Math.PI * 2; while (sweep > Math.PI * 2) sweep -= Math.PI * 2;
    if (sweep < 0.5) { out[0] = ex[0]; out[1] = ex[1]; return true; }
    const a = a0 - Math.min(0.6, sweep), Rr = n.island + 4.5; out[0] = n.x + Math.cos(a) * Rr; out[1] = n.z + Math.sin(a) * Rr; return true;
  }
  // How sharp the turn at the end of this street is, and so how fast to come up to it (braking in good time, as a driver would).
  const nx = nextEdge(endN.id, e.id, route), ndir = nx && nx.a === endN.id ? 1 : -1;
  let turn = Math.PI; if (nx) { const k = dir > 0 ? e.n - 2 : 1, j = ndir > 0 ? Math.min(2, nx.n - 1) : Math.max(0, nx.n - 3); turn = Math.acos(Math.max(-1, Math.min(1, e.tx[k] * dir * nx.tx[j] * ndir + e.tz[k] * dir * nx.tz[j] * ndir))); }
  const vTurn = endN.kind === 'round' ? 13 : turn < 0.3 ? 60 : Math.max(8, 30 - 15 * turn), toCorner = Math.max(0, rem - endN.r * 0.6);
  c.navCap = Math.sqrt(vTurn * vTurn + 2 * 16 * toCorner);
  if (rem > look) { pointOn(e, s + dir * look, dir, off, out); return true; }
  // Past the end of this street: on into the next one (for a real turn, up to the corner first rather than across it).
  if (!nx) { pointOn(e, dir > 0 ? e.length : 0, dir, 0, out); return true; }
  if (turn > 0.35 && rem > endN.r * 0.5 + 4) { pointOn(e, dir > 0 ? e.length - endN.r * 0.4 : endN.r * 0.4, dir, off, out); return true; }
  const over = Math.max(endN.r + 6, Math.min(look, 18) - rem);
  if (nx.id === route.eid && Math.abs((ndir > 0 ? route.s : nx.length - route.s)) < over) { out[0] = gx; out[1] = gz; return true; }
  pointOn(nx, ndir > 0 ? over : nx.length - over, ndir, sideOff(nx), out); return true;
}

// ---- Where a cruiser comes in from, and where a roadblock goes ----------------------------------------------------------------------------------------
// A spot on a street (in its lane, facing the way to p by road) minD..maxD from p, out of sight if it can be: { x, z, h } or null.
export function netSpawnSpot(p, minD, maxD, rnd, score) {
  let best = null, bs = -Infinity;
  for (let k = 0; k < 30; k++) {
    const a = rnd() * Math.PI * 2, r = minD + rnd() * (maxD - minD), R = nearestRoad(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r); if (!R) continue;
    const e = R.e, ri = R.i, s = along(R), rt = routeTo(p.x, p.z),          // (ri kept now: nearestRoad hands back one shared record, and routeTo can look up another road with it) dir = rt && e.id !== rt.eid ? (s + rt.dist[e.a] < e.length - s + rt.dist[e.b] ? -1 : 1) : rt ? (rt.s > s ? 1 : -1) : rnd() < 0.5 ? 1 : -1, pt = pointOn(e, s, dir, sideOff(e), [0, 0]), d = Math.hypot(pt[0] - p.x, pt[1] - p.z);
    if (d < minD * 0.85 || d > maxD * 1.2) continue;
    const sc = score ? score(pt[0], pt[1], d) : -Math.abs(d - (minD + maxD) / 2);
    const ti = Math.min(ri, e.tx.length - 1);
    if (sc > bs) { bs = sc; best = { x: pt[0], z: pt[1], h: Math.atan2(e.tx[ti] * dir, e.tz[ti] * dir) }; }
  }
  return best;
}
// A roadblock 110 to 220 m ahead along the road the player is driving: cars parked across it, side by side. Returns the spots ({ x, z, h }), or null.
export function netRoadblock(p) {
  const R = nearestRoad(p.x, p.z); if (!R || R.d > R.e.hw + 1) return null;
  let e = R.e, dir = e.tx[R.i] * Math.sin(p.h) + e.tz[R.i] * Math.cos(p.h) >= 0 ? 1 : -1, s = along(R), go = 150;
  // Follow the road on through junctions (straightest way on) until 150 m ahead.
  for (let hop = 0; hop < 6; hop++) {
    const rem = dir > 0 ? e.length - s : s, endN = NODES[dir > 0 ? e.b : e.a];
    if (rem - endN.r - 12 > go) { s += dir * go; break; }
    if (endN.kind === 'round' || endN.kind === 'end' || endN.kind === 'gate') return null;
    go -= rem; const k = dir > 0 ? e.n - 2 : 1, tx = e.tx[k] * dir, tz = e.tz[k] * dir; let nx = null, bd = -2;
    for (const id of endN.edges) { if (id === e.id) continue; const E = EDGES[id], nd = E.a === endN.id ? 1 : -1, j = nd > 0 ? 1 : E.n - 2, d = E.tx[j] * nd * tx + E.tz[j] * nd * tz; if (d > bd) { bd = d; nx = E; } }
    if (!nx || bd < 0.7) return null;
    dir = nx.a === endN.id ? 1 : -1; e = nx; s = dir > 0 ? 0 : e.length; if (go < endN.r + 12) go = endN.r + 12;
    if (hop === 5) return null;
  }
  const mid = pointOn(e, s, dir, 0, [0, 0]), i = Math.max(0, Math.min(e.n - 1, Math.round(s / 6))), tx = e.tx[Math.min(i, e.n - 1)] * dir, tz = e.tz[Math.min(i, e.n - 1)] * dir;
  const n = Math.min(5, Math.ceil(2 * e.hw / 4.8)), step = 2 * e.hw / n, out = [];
  for (let k = 0; k < n; k++) { const a = -e.hw + (k + 0.5) * step; out.push({ x: mid[0] - tz * a, z: mid[1] + tx * a, h: Math.atan2(tx, tz) + (k % 2 ? Math.PI / 2 : -Math.PI / 2) }); }
  return out;
}

// ---- A route along the streets, for a race -----------------------------------------------------------------------------------------------------------
// The way by road from a to b, as points along the middle of the streets ([x, z, hw]): the same shortest-path search the police use.
export function netWay(ax, az, bx, bz) {
  const route = routeTo(bx, bz), R = nearestRoad(ax, az); if (!route || !R) return [];
  const out = [], put = (e, i) => out.push([e.x[i], e.z[i], e.hw]);
  let e = R.e, s = along(R);
  for (let hop = 0; hop < 400; hop++) {
    if (e.id === route.eid) {                                                                       // on the goal's street: along it to the goal
      const dir = route.s >= s ? 1 : -1; for (let k = 0; k < e.n; k++) { const i = dir > 0 ? k : e.n - 1 - k; if (dir > 0 ? e.s[i] > s && e.s[i] < route.s : e.s[i] < s && e.s[i] > route.s) put(e, i); }
      const g = pointOn(e, route.s, 1, 0, [0, 0]); out.push([g[0], g[1], e.hw]); return out;
    }
    const toA = s + route.dist[e.a], toB = e.length - s + route.dist[e.b], dir = hop ? (s === 0 ? 1 : -1) : toB <= toA ? 1 : -1, endN = NODES[dir > 0 ? e.b : e.a];   // (after a junction: on, away from it)
    for (let k = 0; k < e.n; k++) { const i = dir > 0 ? k : e.n - 1 - k; if (dir > 0 ? e.s[i] > s : e.s[i] < s) put(e, i); }
    const nx = nextEdge(endN.id, e.id, route); if (!nx) return out;
    e = nx; s = nx.a === endN.id ? 0 : nx.length;
  }
  return out;
}
