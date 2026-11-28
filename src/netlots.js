// The new city's plots (newcity.js builds on them): a row of them down each side of every road, each a rectangle facing the road across the pavement,
// wider and deeper downtown (towers), smaller further out (flats, shops), and narrow house plots in the suburbs, with gaps between them. A plot that would
// reach onto another road or its pavement, into the river or a landmark's ground, or onto a plot already placed is made shallower, then given up.
// Worked out once, the first time the new city is built, the same every time (it depends only on the roads).
import { EDGES, NODES, roadSdf, KEEP_OUT } from './roadnet.js';
import { riverSdf, inRiverBox } from './rivercourse.js';
import { hash3 } from './util.js';

const PAVE = 4.5;
export const zoneOf = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d < 520 ? 'down' : d < 1000 ? 'mid' : d < 1500 ? 'low' : 'sub'; };
const SIZES = { down: [30, 46, 28, 44], mid: [20, 34, 20, 34], low: [15, 26, 16, 28], sub: [13, 17, 16, 22] };          // width min/max, depth min/max
let LOTS = null;
// Occupancy: 4 m cells already taken by a plot.
const OC = 4, occ = new Set(), ok = (x, z) => Math.floor(x / OC) * 100003 + Math.floor(z / OC);
function free(poly) { return sample(poly, 4).every(([x, z]) => !occ.has(ok(x, z))); }
function take(poly) { for (const [x, z] of sample(poly, 2)) occ.add(ok(x, z)); }
function sample(P, st = 3) {                                          // points over a convex quad (corners, edges, inside)
  const out = [], [a, b, c, d] = P;
  for (let u = 0; u <= 1.0001; u += st / Math.max(4, Math.hypot(b[0] - a[0], b[1] - a[1]))) for (let v = 0; v <= 1.0001; v += st / Math.max(4, Math.hypot(d[0] - a[0], d[1] - a[1]))) {
    const x0 = a[0] + (b[0] - a[0]) * u, z0 = a[1] + (b[1] - a[1]) * u, x1 = d[0] + (c[0] - d[0]) * u, z1 = d[1] + (c[1] - d[1]) * u; out.push([x0 + (x1 - x0) * v, z0 + (z1 - z0) * v]);
  }
  return out;
}
function rim(P, st = 4.5) { const out = []; for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } out.push([(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]); return out; }
// (a convex plot is clear of the roads if its edge and its middle are: a road cannot pass through without crossing the edge)
const clear = poly => rim(poly).every(([x, z]) => roadSdf(x, z) > PAVE - 0.3 && !(inRiverBox(x, z, 20) && riverSdf(x, z) < 5) && !KEEP_OUT.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 10) && Math.abs(x) < 2140 && Math.abs(z) < 2140);
export function netLots() {
  if (LOTS) return LOTS; LOTS = [];
  const order = EDGES.slice().sort((p, q) => (q.hw - p.hw) || (q.length - p.length));                      // (the main roads get their plots first)
  for (const e of order) {
    const A = NODES[e.a], B = NODES[e.b];
    for (const side of [1, -1]) {
      let s = A.r + 10 + hash3(e.id, side, 3) * 6;
      while (s < e.length - B.r - 10) {
        let i = 0; while (i < e.n - 2 && e.s[i + 1] < s) i++;
        const f = (s - e.s[i]) / ((e.s[i + 1] - e.s[i]) || 1), cx = e.x[i] + (e.x[i + 1] - e.x[i]) * f, cz = e.z[i] + (e.z[i + 1] - e.z[i]) * f;
        const zone = zoneOf(cx, cz), [w0, w1, d0, d1] = SIZES[zone], r = hash3(Math.round(cx), Math.round(cz), 11);
        const w = w0 + (w1 - w0) * r, tx = e.tx[i], tz = e.tz[i], nx = -tz * side, nz = tx * side, off = e.hw + PAVE + 0.6;
        let placed = null;
        for (const k of [1, 0.75, 0.55]) {
          const D = (d0 + (d1 - d0) * hash3(Math.round(cx), Math.round(cz), 12)) * k; if (D < 10) break;
          const fx = cx + nx * off, fz = cz + nz * off, P = [[fx - tx * w / 2, fz - tz * w / 2], [fx + tx * w / 2, fz + tz * w / 2], [fx + tx * w / 2 + nx * D, fz + tz * w / 2 + nz * D], [fx - tx * w / 2 + nx * D, fz - tz * w / 2 + nz * D]];
          if (clear(P) && free(P)) { placed = { P, zone, w, D, cx: fx + nx * D / 2, cz: fz + nz * D / 2, h: Math.atan2(-nx, -nz), edge: e.id, seed: (Math.round(cx * 7) * 73856093) ^ (Math.round(cz * 5) * 19349663) }; break; }
        }
        if (placed) { take(placed.P); LOTS.push(placed); s += w + 3 + hash3(Math.round(cx), Math.round(cz), 13) * 5; }
        else s += 6;
      }
    }
  }
  return LOTS;
}
// Plots whose middle is in a rectangle (a region of the city).
export function lotsIn(x0, z0, x1, z1) { return netLots().filter(L => L.cx >= x0 && L.cx < x1 && L.cz >= z0 && L.cz < z1); }
