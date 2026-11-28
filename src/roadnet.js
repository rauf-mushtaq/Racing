// The new city's roads (Settings → City → New): not a grid but a network like a real city's. A handful of long curving arterials (four-lane, with a planted
// median) run across the city and out to the four motorways; where two of them meet there is a roundabout, never a set of lights. Streets branch off them
// every few hundred metres and wander, gently curving, until they meet another road (a T-junction where the street gives way and the main road keeps
// going) or run out (a cul-de-sac). The river is crossed on bridges; the landmarks, the lakes and the river are kept clear of.
//
// Everything is plain numbers (no three.js), worked out once when the module loads, so the graphics, the physics, the traffic and the tests agree:
//   EDGES: { id, cls, name, hw (half the road's width), sw (the pavement's width), lanes (each way), median, n, x, z, s, tx, tz, length, a, b (node ids) }
//   NODES: { id, x, z, kind ('round' | 'tee' | 'cross' | 'end' | 'gate'), r (how far the junction reaches), edges: [ids] }
// and queries: nearestRoad(x, z), roadSdf(x, z) (signed distance to the edge of the asphalt, the junctions' corners rounded), onBridge(x, z).
import { hash3 } from './util.js';
import { riverSdf } from './rivercourse.js';
import { EDGE } from './grid.js';

export const NET = { on: false };                  // (main.js switches the new city on, from the setting, before the city is built)
const CLS = {
  ring:     { hw: 11, sw: 4.5, lanes: 2, median: 1.2 },
  arterial: { hw: 11, sw: 5, lanes: 2, median: 1.6 },
  street:   { hw: 6.5, sw: 4, lanes: 1, median: 0 },
  lane:     { hw: 5, sw: 3, lanes: 1, median: 0 },
};
// The places nothing is built through: the landmarks (centre, radius), and (from rivercourse.js) the river and its lakes.
export const KEEP_OUT = [[-90, 270, 120], [630, 810, 230], [-450, 630, 150], [630, -450, 130]];
const rnd0 = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- Curves -------------------------------------------------------------------------------------------------------------------------------------------
function catmull(knots, step = 6, closed = false) {
  const K = closed ? [knots[knots.length - 1], ...knots, knots[0], knots[1]] : [knots[0], ...knots, knots[knots.length - 1]], dense = [];
  for (let i = 1; i < K.length - 2; i++) {
    const p0 = K[i - 1], p1 = K[i], p2 = K[i + 1], p3 = K[i + 2], n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
  }
  dense.push(closed ? dense[0].slice() : K[K.length - 2].slice());
  return resample(dense, step);
}
function resample(pts, step) {
  const out = [pts[0].slice()]; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - carry;
    while (t <= d) { const u = t / d; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); t += step; }
    carry = d - (t - step);
  }
  const last = pts[pts.length - 1], l = out[out.length - 1]; if (Math.hypot(last[0] - l[0], last[1] - l[1]) > step * 0.3) out.push(last.slice()); else out[out.length - 1] = last.slice();
  return out;
}
const segX = (a, b, c, d) => {                                       // where segment ab crosses cd: [t along ab, u along cd] or null
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
};
const blocked = (x, z, m = 0) => Math.abs(x) > EDGE - 40 || Math.abs(z) > EDGE - 40 || riverSdf(x, z) < m || KEEP_OUT.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + m);

// ---- The arterials: each a curve through a few points, from the edge of the city (where the motorways come in) or from another arterial ---------------
const A = EDGE - 11;                     // (the ring road at the edge: its outer kerb on the city's edge, where the motorways meet it)
const ARTERIALS = [
  // (the city's edge: a ring road with rounded corners, so the motorways that end at it still meet the city's roads)
  { name: 'Ring Road', cls: 'ring', closed: true, pts: [[0, -A], [A * 0.7, -A], [A, -A * 0.7], [A, 0], [A, A * 0.7], [A * 0.7, A], [0, A], [-A * 0.7, A], [-A, A * 0.7], [-A, 0], [-A, -A * 0.7], [-A * 0.7, -A]] },
  { name: 'Sunset Boulevard', cls: 'arterial', pts: [[-A, 0], [-1500, 90], [-900, 380], [-300, 460], [250, 420], [800, 330], [1400, 140], [A, 0]] },
  { name: 'Harbour Parkway', cls: 'arterial', pts: [[0, -A], [-120, -1600], [60, -1050], [-60, -620], [40, -40], [130, 600], [-40, 1250], [60, 1750], [0, A]] },
  { name: 'Coral Way', cls: 'arterial', pts: [[-A, -A * 0.55], [-1500, -1000], [-1000, -720], [-420, -640], [300, -760], [1000, -640], [1600, -900], [A, -1200]] },
  { name: 'Bayshore Drive', cls: 'arterial', pts: [[-A, 1300], [-1600, 1150], [-950, 1080], [-200, 1130], [500, 1260], [1150, 1160], [1700, 900], [A, 820]] },
  { name: 'Palmetto Avenue', cls: 'arterial', pts: [[-1150, -A], [-1050, -1500], [-1180, -900], [-1000, -300], [-1060, 400], [-880, 1000], [-960, 1600], [-1000, A]] },
  { name: 'Ocean Drive', cls: 'arterial', pts: [[1150, -A], [1260, -1600], [1080, -1050], [1240, -500], [1120, 250], [1300, 950], [1150, 1600], [1200, A]] },
  { name: 'Brickell Diagonal', cls: 'arterial', pts: [[-1650, -1650], [-1100, -1150], [-650, -900], [-300, -640]] },
  { name: 'Grove Road', cls: 'arterial', pts: [[250, 420], [700, 600], [1000, 980], [1300, 950]] },
  // (two more over the river, so the north and the south of the city are joined in four places)
  { name: 'Riverside Avenue', cls: 'arterial', pts: [[-560, -660], [-520, -380], [-540, -60], [-600, 180], [-620, 440]] },
  { name: 'Basin Bridge Road', cls: 'arterial', pts: [[420, -720], [450, -420], [560, -40], [640, 160], [700, 330]] },
];
// Roads as polylines before they are cut into edges: { cls, name, pts }.
const ROADS0 = ARTERIALS.map(r => ({ cls: r.cls, name: r.name, closed: !!r.closed, pts: catmull(r.pts, 6, r.closed) }));

// ---- Streets: grown off the roads already there ---------------------------------------------------------------------------------------------------------
// A spatial hash of road points, to find the nearest road quickly while growing.
const GH = new Map(), GC = 40, gk = (x, z) => Math.floor(x / GC) * 65536 + Math.floor(z / GC);
const addPts = (ri) => { const R = ROADS0[ri]; R.pts.forEach((p, i) => { const k = gk(p[0], p[1]); let a = GH.get(k); if (!a) GH.set(k, a = []); a.push([ri, i]); }); };
function nearestPt(x, z, rad, skip = -1, skipFrom = 0) {
  let best = null, bd = rad * rad; const c0 = Math.floor((x - rad) / GC), c1 = Math.floor((x + rad) / GC), d0 = Math.floor((z - rad) / GC), d1 = Math.floor((z + rad) / GC);
  for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) for (const [ri, i] of GH.get(cx * 65536 + cz) || []) {
    if (ri === skip && i >= skipFrom) continue; const p = ROADS0[ri].pts[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; best = { ri, i, d: Math.sqrt(d) }; }
  }
  return best;
}
ROADS0.forEach((_, i) => addPts(i));
function grow(seedRoad, cls, spacing, maxLen, rnd, startSide = 1) {
  const R = ROADS0[seedRoad], H = CLS[R.cls].hw, out = [];
  let side = startSide;
  for (let s = 60 + rnd() * spacing; s < R.pts.length * 6 - 60; s += spacing * (0.75 + rnd() * 0.5)) {
    const i = Math.round(s / 6); if (i <= 1 || i >= R.pts.length - 2) continue;
    const p = R.pts[i], q = R.pts[i + 1], tx = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(tx, tz) || 1;
    side = rnd() < 0.7 ? -side : side;
    let hx = -tz / l * side, hz = tx / l * side, x = p[0] + hx * (H + 1), z = p[1] + hz * (H + 1);
    if (blocked(x, z, 20)) continue;
    // Not too near a junction already on this road.
    const pts = [[p[0], p[1]]]; let turn = (rnd() - 0.5) * 0.04, ok = false, end = null;
    for (let k = 0; k < maxLen / 6; k++) {
      turn = turn * 0.92 + (rnd() - 0.5) * 0.018; const a = Math.atan2(hx, hz) + turn; hx = Math.sin(a); hz = Math.cos(a);
      x += hx * 6; z += hz * 6;
      if (blocked(x, z, 14)) break;
      pts.push([x, z]);
      if (k > 6) {                                                     // meets another road: a T-junction on it
        const n = nearestPt(x, z, CLS[cls].hw + 30); if (n && !(n.ri === seedRoad && Math.abs(n.i - i) < 30)) { const tp = ROADS0[n.ri].pts[n.i]; pts.push([tp[0], tp[1]]); end = n; ok = true; break; }
      }
    }
    if (!ok && pts.length >= 2) {                                    // ran out without meeting a road: carry on straight to the nearest one ahead, if there is one close
      const L = pts[pts.length - 1], P = pts[pts.length - 2], dx = L[0] - P[0], dz = L[1] - P[1], dl = Math.hypot(dx, dz) || 1;
      let best = null; for (let k = 2; k <= 20 && !best; k++) { const qx = L[0] + dx / dl * 6 * k, qz = L[1] + dz / dl * 6 * k; if (blocked(qx, qz, 10)) break; const n = nearestPt(qx, qz, 22); if (n && !(n.ri === seedRoad && Math.abs(n.i - i) < 30)) best = n; }
      if (best) { const tp = ROADS0[best.ri].pts[best.i]; pts.push([tp[0], tp[1]]); ok = true; }
    }
    if (pts.length < 12) continue;
    // Too close to a street already grown from near here (parallel streets need a block between them)? Then not this one.
    const mid = pts[(pts.length / 2) | 0], other = nearestPt(mid[0], mid[1], 70);
    if (other && other.ri !== seedRoad && !(end && other.ri === end.ri) && other.d < 65) continue;
    const ri = ROADS0.push({ cls, name: '', pts: resample(pts, 6), closed: false, ok }) - 1; addPts(ri); out.push(ri);
  }
  return out;
}
{
  const rnd = rnd0(20241128), arts = ROADS0.map((_, i) => i);
  const streets = []; for (const ri of arts) streets.push(...grow(ri, 'street', ROADS0[ri].cls === 'ring' ? 360 : 230, 640, rnd));
  for (const ri of streets.slice()) grow(ri, 'lane', 210, 300, rnd);
}
const NAMES = ['Flamingo', 'Mango', 'Hibiscus', 'Cypress', 'Seagrape', 'Marlin', 'Pelican', 'Banyan', 'Orchid', 'Lagoon', 'Coconut', 'Citrus', 'Tarpon', 'Heron', 'Jasmine', 'Mangrove', 'Sandpiper', 'Magnolia', 'Osprey', 'Dolphin', 'Royal Palm', 'Key Lime', 'Gulfstream', 'Seabreeze'];
const SUFFIX = { street: ['Street', 'Avenue', 'Drive', 'Way', 'Terrace'], lane: ['Lane', 'Court', 'Place', 'Close', 'Row'] };
ROADS0.forEach((R, i) => { if (!R.name) R.name = NAMES[(i * 7) % NAMES.length] + ' ' + SUFFIX[R.cls][(i * 3) % 5]; });

// ---- Junctions: where roads cross or end on one another, and the edges between them -------------------------------------------------------------------
export const NODES = [], EDGES = [];
const cuts = ROADS0.map(() => []);                                   // for each road: [{ s (index position), node }]
const nodeAt = (x, z, kind) => { for (const n of NODES) if (Math.hypot(n.x - x, n.z - z) < 14) { if (kind === 'round') n.kind = 'round'; return n; } const n = { id: NODES.length, x, z, kind, r: 0, edges: [] }; NODES.push(n); return n; };
// Crossings between roads (segment against segment; a spatial pass keeps it quick).
for (let a = 0; a < ROADS0.length; a++) for (let b = a + 1; b < ROADS0.length; b++) {
  const P = ROADS0[a].pts, Qp = ROADS0[b].pts;
  let ax0 = 1e9, ax1 = -1e9, az0 = 1e9, az1 = -1e9, bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
  for (const p of P) { ax0 = Math.min(ax0, p[0]); ax1 = Math.max(ax1, p[0]); az0 = Math.min(az0, p[1]); az1 = Math.max(az1, p[1]); }
  for (const p of Qp) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); bz0 = Math.min(bz0, p[1]); bz1 = Math.max(bz1, p[1]); }
  if (ax1 < bx0 - 20 || bx1 < ax0 - 20 || az1 < bz0 - 20 || bz1 < az0 - 20) continue;
  for (let i = 0; i < P.length - 1; i++) {
    const p = P[i], q = P[i + 1];
    if (Math.max(p[0], q[0]) < bx0 - 6 || Math.min(p[0], q[0]) > bx1 + 6 || Math.max(p[1], q[1]) < bz0 - 6 || Math.min(p[1], q[1]) > bz1 + 6) continue;
    for (let j = 0; j < Qp.length - 1; j++) {
      const X = segX(p, q, Qp[j], Qp[j + 1]); if (!X) continue;
      const x = p[0] + (q[0] - p[0]) * X[0], z = p[1] + (q[1] - p[1]) * X[0], big = ROADS0[a].cls !== 'street' && ROADS0[a].cls !== 'lane' && ROADS0[b].cls !== 'street' && ROADS0[b].cls !== 'lane';
      const n = nodeAt(x, z, big ? 'round' : 'cross'); cuts[a].push({ s: i + X[0], node: n }); cuts[b].push({ s: j + X[1], node: n });
    }
  }
}
// Ends of roads: on another road (a T: the end point was put on the other road's centre line) or loose (a cul-de-sac). The arterials' ends at the
// city's edge are gates (the motorways come in there).
ROADS0.forEach((R, ri) => {
  if (R.closed) return;
  for (const [idx, s] of [[0, 0], [R.pts.length - 1, R.pts.length - 1]]) {
    const p = R.pts[idx]; if (cuts[ri].some(c => Math.abs(c.s - s) < 3)) continue;
    const n0 = nearestPt(p[0], p[1], 26, ri, 0) || null;
    let n = null;
    for (const m of NODES) if (Math.hypot(m.x - p[0], m.z - p[1]) < 16) { n = m; break; }
    if (!n) {
      const o = nearestPt(p[0], p[1], 14); const other = o && o.ri !== ri ? o : n0 && n0.ri !== ri ? n0 : null;
      n = nodeAt(p[0], p[1], other ? (R.cls === 'arterial' && ROADS0[other.ri].cls !== 'street' && ROADS0[other.ri].cls !== 'lane' ? 'round' : 'tee') : Math.max(Math.abs(p[0]), Math.abs(p[1])) > EDGE - 30 ? 'gate' : 'end');
      if (other) cuts[other.ri].push({ s: other.i, node: n });
    }
    cuts[ri].push({ s, node: n });
  }
});
// Cut every road at its junctions into edges.
ROADS0.forEach((R, ri) => {
  const C = cuts[ri].sort((p, q) => p.s - q.s), list = [];
  for (const c of C) if (!list.length || c.s - list[list.length - 1].s > 2 || c.node !== list[list.length - 1].node) list.push(c);
  if (R.closed && list.length) list.push({ s: R.pts.length - 1 + list[0].s, node: list[0].node });
  const at = s => { const n = R.pts.length, k = ((Math.floor(s) % n) + n) % n, f = s - Math.floor(s), p = R.pts[k], q = R.pts[(k + 1) % n]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  for (let k = 0; k < list.length - 1; k++) {
    const a = list[k], b = list[k + 1]; if (a.node === b.node && b.s - a.s < 4) continue;
    const pts = [[a.node.x, a.node.z]]; for (let s = Math.floor(a.s) + 1; s < b.s; s++) pts.push(at(s)); pts.push([b.node.x, b.node.z]);
    const c = CLS[R.cls], e = { id: EDGES.length, cls: R.cls, name: R.name, hw: c.hw, sw: c.sw, lanes: c.lanes, median: c.median, a: a.node.id, b: b.node.id };
    setPts(e, resample(pts, 6)); EDGES.push(e); a.node.edges.push(e.id); b.node.edges.push(e.id);
  }
});
function setPts(e, pts) {
  const n = pts.length; e.n = n; e.x = new Float32Array(n); e.z = new Float32Array(n); e.s = new Float32Array(n); e.tx = new Float32Array(n); e.tz = new Float32Array(n);
  pts.forEach((p, i) => { e.x[i] = p[0]; e.z[i] = p[1]; if (i) e.s[i] = e.s[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); });
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = e.x[b] - e.x[a], dz = e.z[b] - e.z[a], l = Math.hypot(dx, dz) || 1; e.tx[i] = dx / l; e.tz[i] = dz / l; }
  e.length = e.s[n - 1];
}
// Stubs: an arterial that crosses the ring road and runs on to the city's edge where no motorway comes in. That bit goes.
{
  const spoke = n => [[0, -A], [A, 0], [0, A], [-A, 0]].some(([x, z]) => Math.hypot(n.x - x, n.z - z) < 60);
  const keep = EDGES.filter(e => { for (const id of [e.a, e.b]) { const n = NODES[id]; if (n.kind === 'gate' && !spoke(n) && n.edges.length === 1) return false; } return true; });
  for (const n of NODES) n.edges.length = 0;
  EDGES.length = 0; keep.forEach((e, i) => { e.id = i; EDGES.push(e); NODES[e.a].edges.push(i); NODES[e.b].edges.push(i); });
}
// How far each junction reaches (its asphalt), and what kind it is now that all its roads are known. Two roads meeting end to end is no junction at all.
for (const n of NODES) {
  const es = n.edges.map(i => EDGES[i]), hwMax = Math.max(0, ...es.map(e => e.hw));
  if (!es.length) { n.kind = 'none'; n.r = 0; n.island = 0; continue; }
  if (n.kind === 'round' && es.length < 3) n.kind = es.length === 2 ? 'bend' : n.kind;
  if (n.kind === 'cross' && es.length === 3) n.kind = 'tee';
  n.r = n.kind === 'round' ? hwMax + 16 : n.kind === 'end' ? 13 : n.kind === 'bend' || n.kind === 'gate' ? 0 : hwMax + 4;
  n.island = n.kind === 'round' ? n.r - hwMax - 3 : 0;
}

// ---- Bridges: where an edge is over the river ------------------------------------------------------------------------------------------------------------
for (const e of EDGES) {
  e.bridges = []; let s0 = null;
  for (let i = 0; i < e.n; i++) {
    const wet = riverSdf(e.x[i], e.z[i]) < e.hw + 4;
    if (wet && s0 === null) s0 = Math.max(0, e.s[i] - 10); else if (!wet && s0 !== null) { e.bridges.push([s0, e.s[i] + 10]); s0 = null; }
  }
  if (s0 !== null) e.bridges.push([s0, e.length]);
}

// ---- Queries ------------------------------------------------------------------------------------------------------------------------------------------
const QB = new Map(), QC = 48, qk = (cx, cz) => cx * 65536 + cz;
EDGES.forEach(e => { for (let i = 0; i < e.n - 1; i++) { const mx = (e.x[i] + e.x[i + 1]) / 2, mz = (e.z[i] + e.z[i + 1]) / 2, k = qk(Math.floor(mx / QC), Math.floor(mz / QC)); let a = QB.get(k); if (!a) QB.set(k, a = []); a.push(e.id * 4096 + i); } });
const NB = new Map(); NODES.forEach(n => { const k = qk(Math.floor(n.x / QC), Math.floor(n.z / QC)); let a = NB.get(k); if (!a) NB.set(k, a = []); a.push(n); });
const _r = { d: 0, e: null, i: 0, t: 0, side: 0 };
// The nearest road centre line (within about 70 m): { d, e (the edge), i, t, side (+1 left of its direction, -1 right) }, or null.
export function nearestRoad(x, z) {
  const cx = Math.floor(x / QC), cz = Math.floor(z / QC); let bd = 1e18, be = null, bi = 0, bt = 0, bs = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const ref of QB.get(qk(cx + dx, cz + dz)) || []) {
    const e = EDGES[(ref / 4096) | 0], i = ref % 4096, ax = e.x[i], az = e.z[i], ex = e.x[i + 1] - ax, ez = e.z[i + 1] - az, l2 = ex * ex + ez * ez || 1;
    let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = x - (ax + ex * t), pz = z - (az + ez * t), d2 = px * px + pz * pz;
    if (d2 < bd) { bd = d2; be = e; bi = i; bt = t; bs = ex * pz - ez * px > 0 ? 1 : -1; }
  }
  if (!be) return null; _r.d = Math.sqrt(bd); _r.e = be; _r.i = bi; _r.t = bt; _r.side = bs; return _r;
}
// The junction nearest (x, z) within r, or null.
export function nodeNear(x, z, r = 60) {
  let best = null, bd = r * r; const cx = Math.floor(x / QC), cz = Math.floor(z / QC);
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (const n of NB.get(qk(cx + dx, cz + dz)) || []) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
// Signed distance from the edge of the asphalt (negative on the road): the roads' edges, the junctions' discs (a roundabout's island is not road), and the
// corners between them rounded off with a smooth minimum (so the kerb sweeps round a corner, as a real one does).
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export function roadSdf(x, z) {
  const cx = Math.floor(x / QC), cz = Math.floor(z / QC); let d = 99;
  const seen = _seen; seen.clear();
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const ref of QB.get(qk(cx + dx, cz + dz)) || []) {
    const eid = (ref / 4096) | 0, e = EDGES[eid], i = ref % 4096, ax = e.x[i], az = e.z[i], ex = e.x[i + 1] - ax, ez = e.z[i + 1] - az, l2 = ex * ex + ez * ez || 1;
    let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const dd = Math.hypot(x - (ax + ex * t), z - (az + ez * t)) - e.hw;
    const prev = seen.get(eid); if (prev === undefined || dd < prev) seen.set(eid, dd);
  }
  for (const v of seen.values()) d = d === 99 ? v : smin(d, v, 9);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const n of NB.get(qk(cx + dx, cz + dz)) || []) {
    if (!n.r) continue; const dn = Math.hypot(x - n.x, z - n.z), disc = dn - n.r;
    d = smin(d, disc, 10);
    if (n.island > 0) d = Math.max(d, n.island - dn);                                    // (the island in the middle of a roundabout)
  }
  return d;
}
const _seen = new Map();
// Over the river on a bridge deck? (On the road part of an edge whose stretch there is a bridge.)
export function onBridge(x, z, pad = 0) {
  const r = nearestRoad(x, z); if (!r || r.d > r.e.hw + r.e.sw + pad || !r.e.bridges.length) return null;
  const s = r.e.s[r.i] + (r.e.s[r.i + 1] - r.e.s[r.i]) * r.t; for (const b of r.e.bridges) if (s >= b[0] && s <= b[1]) return r.e; return null;
}
// A spot in a lane: the nearest road's centre line moved over to the right-hand lane, facing along the road ({ x, z, h }).
export function laneSpot(x, z, wantH = null) {
  const r = nearestRoad(x, z); if (!r) return null; const e = r.e, i = r.i, px = e.x[i] + (e.x[i + 1] - e.x[i]) * r.t, pz = e.z[i] + (e.z[i + 1] - e.z[i]) * r.t;
  let tx = e.tx[i], tz = e.tz[i]; if (wantH != null && tx * Math.sin(wantH) + tz * Math.cos(wantH) < 0) { tx = -tx; tz = -tz; }
  const off = e.median + (e.hw - e.median) * (e.lanes > 1 ? 0.62 : 0.5);
  return { x: px - tz * off, z: pz + tx * off, h: Math.atan2(tx, tz), e };
}
export const STATS = { edges: EDGES.length, nodes: NODES.length, km: EDGES.reduce((a, e) => a + e.length, 0) / 1000 };
