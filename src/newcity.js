// The new city's streets drawn (roadnet.js has where they are). The city keeps its one big plane of asphalt under everything; what is not road is land,
// raised a kerb's height above it: here that land is traced from the roads themselves (the distance to the nearest road's edge, sampled every few metres
// and cut along where it is zero), so its kerb follows every curve and sweeps round every corner, and a roundabout's island is land too. Over the land:
// the pavement along each road, lawn beyond it (until buildings come). On the roads: their markings, the planted median of an arterial, the lamps and
// the trees along them, and a bridge wherever one crosses the river.
import * as THREE from 'three';
import { NET, EDGES, NODES, roadSdf, nearestRoad, nodeNear, onBridge } from './roadnet.js';
import { riverSdf, inRiverBox, WATER_Y, BRIDGE_HOOK } from './rivercourse.js';
import { quadToward, ccw, offsetPoly } from './geom.js';
import { lotsIn } from './netlots.js';

export const CURB = 0.15, MEDIAN_H = 0.18, PAVE = 4.5;
const WHITE = new THREE.Color(1, 1, 1), LINE_W = new THREE.Color(0.9, 0.9, 0.86), LINE_Y = new THREE.Color(0.92, 0.7, 0.2), DECK = new THREE.Color(0.62, 0.6, 0.57), RAIL = new THREE.Color(0.35, 0.37, 0.4);
const GRASS = new THREE.Color(0.95, 1, 0.9);
const UV4 = [[0, 0], [1, 0], [1, 1], [0, 1]];

// ---- The bridges answer for the river (rivercourse.js asks) ------------------------------------------------------------------------------------------------
const _b = { net: true, y: 0 };
export function hookBridges() {
  BRIDGE_HOOK.fn = (x, z) => { if (!inRiverBox(x, z, 40)) return null; const e = onBridge(x, z, 0); if (!e) return null; const r = nearestRoad(x, z); _b.y = r && r.d > e.hw ? CURB : 0; return _b; };
}
// ---- The ground: road, median, pavement, lawn, water --------------------------------------------------------------------------------------------------
const _g = { y: 0, grass: false, water: false };
const set = (y, grass, water = false) => { _g.y = y; _g.grass = grass; _g.water = water; return _g; };
export function netSurface(x, z) {
  if (inRiverBox(x, z, 30)) {
    const rs = riverSdf(x, z);
    if (rs < 1.5) { const e = onBridge(x, z, 0.5); if (e) { const r = nearestRoad(x, z); return set(r && r.d > e.hw ? CURB : 0, false); } if (rs < 0) return set(WATER_Y, false, true); }
  }
  const f = roadSdf(x, z);
  if (f < 0) { const r = nearestRoad(x, z); if (r && r.e.median && r.d < r.e.median && medianHere(r)) return set(MEDIAN_H, true); return set(0, false); }
  return set(CURB, f > PAVE + 0.5);
}
// Is the median of this road there at this point (it stops short of the junctions at either end)?
function medianHere(r) { const e = r.e, s = e.s[r.i] + (e.s[r.i + 1] - e.s[r.i]) * r.t, A = NODES[e.a], B = NODES[e.b]; return s > A.r + 8 && s < e.length - B.r - 8; }

// ---- A region of the new city (city.js genRegion calls this instead of laying out blocks) ------------------------------------------------------------------
// city: the City (for its tree() and its colliders); x0..x1, z0..z1: the region; addCollider(c, list); brk(x, z): a breakable prop's key.
export function* netRegion(city, ctx, x0, z0, x1, z1, addCollider, brkKey) {
  const G = ctx.gb, L = ctx.L, over = () => performance.now() > city.deadline;
  // -- The land: the field sampled on a grid of 3 m, each cell cut into two triangles, each triangle clipped to the pavement band and to the lawn.
  const C = 3, nx = Math.round((x1 - x0) / C), nz = Math.round((z1 - z0) / C), F = new Float32Array((nx + 1) * (nz + 1));
  const field = (x, z) => { let f = roadSdf(x, z); if (inRiverBox(x, z, 20)) { const rs = riverSdf(x, z) - 1.2; if (rs < f && !onBridge(x, z, 2)) f = rs; } return f; };
  for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) F[j * (nx + 1) + i] = field(x0 + i * C, z0 + j * C); if (j % 10 === 9 && over()) yield; }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const v = [F[j * (nx + 1) + i], F[j * (nx + 1) + i + 1], F[(j + 1) * (nx + 1) + i + 1], F[(j + 1) * (nx + 1) + i]];
      if (v[0] < 0 && v[1] < 0 && v[2] < 0 && v[3] < 0) continue;                                  // (all road)
      for (let t = 0; t < 2; t++) {
        const idx = t ? [0, 2, 3] : [0, 1, 2], P = idx.map(k => [x0 + (i + (k === 1 || k === 2 ? 1 : 0)) * C, z0 + (j + (k >= 2 ? 1 : 0)) * C, v[k], 0]);
        const walk = clipBand(P, 0, PAVE), lawn = clipBand(P, PAVE, 1e9);
        if (walk.length >= 3) { G.walk.cap(ccw(walk.map(p => [p[0], p[1]])), CURB, 6, WHITE); kerbs(G, walk); }
        if (lawn.length >= 3) { G.park.cap(ccw(lawn.map(p => [p[0], p[1]])), CURB + 0.01, 18, GRASS); kerbs(G, lawn); }
      }
    }
    if (over()) yield;
  }
  // -- Along the roads: markings, the median, lamps and trees, bridges. Each edge's pieces go to the region its points are in.
  const inside = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
  for (const e of EDGES) {
    if (!e.n) continue;
    let any = false; for (let i = 0; i < e.n; i += 4) if (inside(e.x[i], e.z[i])) { any = true; break; } if (!any && !inside(e.x[e.n - 1], e.z[e.n - 1])) continue;
    const A = NODES[e.a], B = NODES[e.b], sA = A.r + 4, sB = e.length - B.r - 4;
    for (let i = 0; i < e.n - 1; i++) {
      const ax = e.x[i], az = e.z[i], bx = e.x[i + 1], bz = e.z[i + 1], mx = (ax + bx) / 2, mz = (az + bz) / 2; if (!inside(mx, mz)) continue;
      const s0 = e.s[i], s1 = e.s[i + 1], len = s1 - s0, tx0 = e.tx[i], tz0 = e.tz[i], tx1 = e.tx[i + 1], tz1 = e.tz[i + 1];
      const P = (o, f, y) => { const tx = tx0 + (tx1 - tx0) * f, tz = tz0 + (tz1 - tz0) * f, l = Math.hypot(tx, tz) || 1; return [ax + (bx - ax) * f - tz / l * o, y, az + (bz - az) * f + tx / l * o]; };
      // (the bit of this piece clear of the junctions, as fractions of it)
      const f0 = Math.max(0, (sA - s0) / len), f1 = Math.min(1, (sB - s0) / len); const clear = f1 > f0;
      const strip = (o0, o1, col, g0 = f0, g1 = f1) => { if (g1 > g0) quadToward(G.amark, P(o0, g0, 0.012), P(o0, g1, 0.012), P(o1, g1, 0.012), P(o1, g0, 0.012), UV4, col, [0, 1, 0]); };
      const dashes = (o, w, col, on = 3, period = 9) => { for (let d = Math.floor(s0 / period) * period; d < s1; d += period) { const g0 = Math.max(f0, (d - s0) / len), g1 = Math.min(f1, (d + on - s0) / len); if (g1 > g0) strip(o - w, o + w, col, g0, g1); } };
      const bridge = e.bridges.find(b => s1 > b[0] && s0 < b[1]);
      if (clear) {
        if (e.median) {
          for (const sd of [-1, 1]) { strip(sd * (e.median + 0.15), sd * (e.median + 0.3), LINE_Y); strip(sd * (e.hw - 0.75), sd * (e.hw - 0.6), LINE_W); dashes(sd * (e.median + (e.hw - e.median) / 2), 0.07, LINE_W); }
          // The median: a raised planted strip with a kerb, and palms down it (not on a bridge).
          if (!bridge) {
            const m = e.median, top = [P(-m, f0, MEDIAN_H), P(-m, f1, MEDIAN_H), P(m, f1, MEDIAN_H), P(m, f0, MEDIAN_H)];
            quadToward(G.park, ...top, UV4, WHITE, [0, 1, 0]);
            for (const sd of [-1, 1]) { const a = P(sd * m, f0, 0), b = P(sd * m, f1, 0); quadToward(G.curb, a, b, [b[0], MEDIAN_H, b[2]], [a[0], MEDIAN_H, a[2]], UV4, WHITE, [-tz0 * sd, 0, tx0 * sd]); }
            if (Math.floor(Math.max(s0, sA) / 22) !== Math.floor(Math.min(s1, sB) / 22) || (s0 < sA + 1 && s1 > sA)) { const p = P(0, (f0 + f1) / 2, 0); L.palms.push([p[0], p[2], 0.95 + ((i * 7) % 5) * 0.08, MEDIAN_H]); }
          }
        } else if (e.cls === 'street') { strip(-0.22, -0.08, LINE_Y); strip(0.08, 0.22, LINE_Y); }
        else dashes(0, 0.07, LINE_W, 3, 8);
      }
      // A give-way line across a street where it meets a bigger road (at its end of the edge).
      for (const [N, at] of [[A, 0], [B, 1]]) {
        if (N.kind !== 'tee' && N.kind !== 'cross') continue; const big = N.edges.some(id => EDGES[id].hw > e.hw + 1); if (!big) continue;
        const sLine = at ? sB : sA; if (sLine < s0 || sLine > s1) continue; const g = (sLine - s0) / len;
        for (let o = 0.3; o < e.hw - 0.3; o += 1.2) { const sd = at ? 1 : -1; strip(sd * o, sd * (o + 0.6), LINE_W, Math.max(0, g - 0.02), Math.min(1, g + 0.02)); }
      }
      // Lamps every 40 m, on alternate sides (not by the junctions, not in the river); a tree half way between (palms by the arterials).
      if (clear && !bridge && Math.floor(s1 / 40) > Math.floor(s0 / 40)) {
        const sd = Math.floor(s0 / 40) % 2 ? 1 : -1, p = P(sd * (e.hw + 0.9), 0.5, 0), x = p[0], z = p[2], yaw = Math.atan2(tz0 * sd, -tx0 * sd);
        if (roadSdf(x, z) > 0.4 && !(inRiverBox(x, z, 10) && riverSdf(x, z) < 3)) { L.lamps.push([x, z, yaw, CURB]); addCollider({ type: 'circ', x, z, r: 0.25, brk: { kind: 'lamp', i: L.lamps.length - 1, yaw, key: brkKey(x, z) } }, ctx.colliders); }
      }
      if (clear && !bridge && Math.floor((s1 + 20) / 40) > Math.floor((s0 + 20) / 40)) for (const sd of [-1, 1]) {
        const p = P(sd * (e.hw + PAVE * 0.62), 0.5, 0); if (roadSdf(p[0], p[2]) < 2 || (inRiverBox(p[0], p[2], 10) && riverSdf(p[0], p[2]) < 4)) continue;
        if (e.median) L.palms.push([p[0], p[2], 0.9 + ((i * 3) % 5) * 0.07, CURB]); else city.tree(ctx, p[0], p[2], 0.85 + ((i * 5) % 7) * 0.06, CURB, false);
      }
      // A bridge: the deck (road and pavements), its edge and parapet, and piers down into the water.
      if (bridge) {
        const W = e.hw + PAVE, d0 = Math.max(0, (bridge[0] - s0) / len), d1 = Math.min(1, (bridge[1] - s0) / len); if (d1 <= d0) continue;
        quadToward(G.nroad, P(-e.hw, d0, 0), P(-e.hw, d1, 0), P(e.hw, d1, 0), P(e.hw, d0, 0), UV4.map(([u, v]) => [u * len / 10, v * e.hw / 5]), WHITE, [0, 1, 0]);
        for (const sd of [-1, 1]) {
          const a = P(sd * e.hw, d0, 0), b = P(sd * e.hw, d1, 0), c = P(sd * W, d1, 0), d = P(sd * W, d0, 0);
          quadToward(G.walk, [a[0], CURB, a[2]], [b[0], CURB, b[2]], [c[0], CURB, c[2]], [d[0], CURB, d[2]], UV4, WHITE, [0, 1, 0]);
          quadToward(G.curb, a, b, [b[0], CURB, b[2]], [a[0], CURB, a[2]], UV4, WHITE, [tz0 * sd, 0, -tx0 * sd]);
          quadToward(G.props, [d[0], -1.3, d[2]], [c[0], -1.3, c[2]], [c[0], CURB, c[2]], [d[0], CURB, d[2]], UV4, DECK, [-tz0 * sd, 0, tx0 * sd]);          // (the deck's edge)
          quadToward(G.props, [d[0], CURB, d[2]], [c[0], CURB, c[2]], [c[0], 1.15, c[2]], [d[0], 1.15, d[2]], UV4, RAIL, [tz0 * sd, 0, -tx0 * sd]);           // (the parapet, both faces)
          quadToward(G.props, [d[0], CURB, d[2]], [c[0], CURB, c[2]], [c[0], 1.15, c[2]], [d[0], 1.15, d[2]], UV4, RAIL, [-tz0 * sd, 0, tx0 * sd]);
          quadToward(G.props, [d[0], 1.15, d[2]], [c[0], 1.15, c[2]], P(sd * (W - 0.3), d1, 1.15), P(sd * (W - 0.3), d0, 1.15), UV4, RAIL, [0, 1, 0]);
        }
        quadToward(G.props, P(-W, d0, -1.3), P(-W, d1, -1.3), P(W, d1, -1.3), P(W, d0, -1.3), UV4, DECK, [0, -1, 0]);                                         // (the underside)
        if (Math.floor(s1 / 30) > Math.floor(s0 / 30) && riverSdf(mx, mz) < 0) for (const sd of [-0.6, 0.6]) { const p = P(sd * e.hw, 0.5, 0); G.props.box(p[0] - 0.8, p[2] - 0.8, p[0] + 0.8, p[2] + 0.8, WATER_Y - 3, -1.3, 4, DECK); }
      }
    }
    if (over()) yield;
  }
  // -- The buildings: one on each plot whose middle is in this region (netlots.js), set back a metre from its edges.
  for (const P of lotsIn(x0, z0, x1, z1)) {
    let a = P.seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const [x, z] of P.P) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
    ctx.setLot({ x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
    const inner = offsetPoly(ccw(P.P), -1.0); if (inner.length < 3) continue;
    city.polyBuilding(ctx, ccw(inner), P.zone, Math.max(Math.abs(P.cx), Math.abs(P.cz)), rnd);
    if (over()) yield;
  }
  // -- The roundabouts: a ring of dashes round the island, and the island planted (a palm in the middle, bushes round it); a cul-de-sac's turning circle.
  for (const N of NODES) {
    if (!inside(N.x, N.z)) continue;
    if (N.kind === 'round') {
      const ri = N.island + 0.6, n = Math.max(24, Math.round(ri * 2.2));
      for (let k = 0; k < n; k += 2) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, p = (a, r) => [N.x + Math.cos(a) * r, 0.012, N.z + Math.sin(a) * r]; quadToward(G.amark, p(a0, ri), p(a1, ri), p(a1, ri + 0.15), p(a0, ri + 0.15), UV4, LINE_W, [0, 1, 0]); }
      L.palms.push([N.x, N.z, 1.25, CURB + 0.01]);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = N.island * 0.6; L.bushes.push([N.x + Math.cos(a) * r, N.z + Math.sin(a) * r, 0.9 + (k % 3) * 0.2, CURB + 0.01]); }
      addCollider({ type: 'circ', x: N.x, z: N.z, r: Math.max(1, N.island - 1.5) }, ctx.colliders);
    }
  }
}
// Clip a triangle (points [x, z, f]) to the band lo <= f <= hi of the field (linear across it), keeping which new points lie on the lower edge (the kerb).
function clipBand(P, lo, hi) { return clipAt(clipAt(P, lo, 1), hi, -1); }
function clipAt(P, c, sgn) {
  if (!P.length) return P; const out = [];
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], da = (a[2] - c) * sgn, db = (b[2] - c) * sgn;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, c, sgn > 0 && c === 0 ? 1 : 0]); }
  }
  return out;
}
// The kerb: wherever two points in a row of a clipped piece lie on the road's edge (f = 0), a face from the road up to the pavement, facing the road.
function kerbs(G, poly) {
  let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length]; if (!(a[3] && b[3])) continue;
    const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz, len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.01) continue;
    quadToward(G.acurb, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], CURB, b[1]], [a[0], CURB, a[1]], [[0, 0], [len / 4, 0], [len / 4, 0.04], [0, 0.04]], WHITE, [mx, 0, mz]);
  }
}
export { NET, nodeNear };
