// A walking map of a room (interior.js), for the people in a hold-up who have to get somewhere on their own: the police coming in to look for you
// (heist.js), round the counter, through the gate to the vaults and down the corridor, not into a wall. The floor is cut into squares; a square is
// blocked if anything at the height of a body (a wall, a counter, a column, a shut vault door) is within a body's width of its middle. To get
// somewhere, a person goes straight there when nothing is in the way, and otherwise follows the shortest way round (found once for each place
// to go, kept for the next one who wants it). A vault door that is blown off or opened opens the way through it.
const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export class Nav {
  constructor(R, cell = 0.6) {
    const b = R.bounds; this.R = R; this.c = cell; this.x0 = b.x0; this.z0 = b.z0;
    this.nx = Math.max(1, Math.ceil((b.x1 - b.x0) / cell)); this.nz = Math.max(1, Math.ceil((b.z1 - b.z0) / cell));
    this.block = new Uint8Array(this.nx * this.nz); this.fields = new Map(); this.deadN = -1; this.build();
  }
  // Which squares are blocked (again, when a door has gone since).
  build() {
    const R = this.R, b = R.bounds, c = this.c, r = 0.34, lo = R.oy + 0.2, hi = R.oy + 1.6, B = this.block; B.fill(0);
    let dead = 0; for (const q of R.boxes) if (q.dead) dead++; for (const q of R.circs) if (q.dead) dead++; this.deadN = dead; this.fields.clear();
    const mark = (x0, z0, x1, z1) => {
      const i0 = Math.max(0, Math.floor((x0 - this.x0) / c)), i1 = Math.min(this.nx - 1, Math.floor((x1 - this.x0) / c)), j0 = Math.max(0, Math.floor((z0 - this.z0) / c)), j1 = Math.min(this.nz - 1, Math.floor((z1 - this.z0) / c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cx = this.x0 + (i + 0.5) * c, cz = this.z0 + (j + 0.5) * c; if (cx > x0 && cx < x1 && cz > z0 && cz < z1) B[j * this.nx + i] = 1; }
    };
    for (const q of R.boxes) { if (q.dead || q.y0 > hi || q.y1 < lo) continue; mark(q.x0 - r, q.z0 - r, q.x1 + r, q.z1 + r); }
    for (const q of R.circs) { if (q.dead || (q.y0 !== undefined && (q.y0 > hi || q.y1 < lo))) continue; const e = q.r + r; mark(q.x - e, q.z - e, q.x + e, q.z + e); }
    mark(-1e9, -1e9, b.x0 + r, 1e9); mark(b.x1 - r, -1e9, 1e9, 1e9); mark(-1e9, -1e9, 1e9, b.z0 + r); mark(-1e9, b.z1 - r, 1e9, 1e9);          // (the room's own walls)
  }
  fresh() { let dead = 0; for (const q of this.R.boxes) if (q.dead) dead++; for (const q of this.R.circs) if (q.dead) dead++; if (dead !== this.deadN) this.build(); }
  cell(x, z) { return [Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.x0) / this.c))), Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.z0) / this.c)))]; }
  blocked(x, z) { const [i, j] = this.cell(x, z); return !!this.block[j * this.nx + i]; }
  centre(k, out) { out.x = this.x0 + ((k % this.nx) + 0.5) * this.c; out.z = this.z0 + (Math.floor(k / this.nx) + 0.5) * this.c; return out; }
  // The nearest open square to a point (a point by a wall or on a counter is moved off it).
  open(x, z) {
    const [i0, j0] = this.cell(x, z); if (!this.block[j0 * this.nx + i0]) return j0 * this.nx + i0;
    for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
      if (!this.block[j * this.nx + i]) return j * this.nx + i;
    }
    return -1;
  }
  // A straight walk from one point to another, clear all the way?
  clear(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (this.c * 0.45));
    for (let s = 1; s <= n; s++) { const t = s / n; if (this.blocked(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  // How far each square is from a goal (the shortest way round), worked out once for that goal.
  field(goal) {
    let F = this.fields.get(goal); if (F) return F;
    const n = this.nx * this.nz; F = new Float32Array(n).fill(1e9); F[goal] = 0;
    // (a bucket queue: costs are 1 and 1.414, so rounding to tenths keeps it ordered closely enough)
    const buckets = []; const push = (k, d) => { const b = Math.round(d * 10); (buckets[b] || (buckets[b] = [])).push(k); };
    push(goal, 0);
    for (let b = 0; b < buckets.length; b++) {
      const list = buckets[b]; if (!list) continue;
      for (let q = 0; q < list.length; q++) {
        const k = list[q], d = F[k]; if (Math.round(d * 10) !== b) continue; const i = k % this.nx, j = (k - i) / this.nx;
        for (const [di, dj, w] of N8) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= this.nx || jj >= this.nz) continue; const kk = jj * this.nx + ii; if (this.block[kk]) continue;
          if (di && dj && (this.block[j * this.nx + ii] || this.block[jj * this.nx + i])) continue;          // (no squeezing round a corner)
          const nd = d + w; if (nd < F[kk]) { F[kk] = nd; push(kk, nd); }
        }
      }
    }
    if (this.fields.size > 8) this.fields.delete(this.fields.keys().next().value);
    this.fields.set(goal, F); return F;
  }
  // Which way to walk from (x, z) to get to (gx, gz): out.x, out.z (a unit direction), out.d (the length of the way left, metres); false if there is no way.
  // careful: only to the next square along the way (no straight cut across: for someone who has got stuck on a corner doing that).
  steer(x, z, gx, gz, out, careful = false) {
    this.fresh();
    if (!careful && !this.blocked(x, z) && this.clear(x, z, gx, gz)) { const d = Math.hypot(gx - x, gz - z) || 1; out.x = (gx - x) / d; out.z = (gz - z) / d; out.d = d; return true; }
    const goal = this.open(gx, gz), here = this.open(x, z); if (goal < 0 || here < 0) return false;
    const F = this.field(goal); if (F[here] >= 1e9) return false;
    // Downhill from here, and then as far along that way as can be walked in a straight line.
    let k = here, best = -1, first = -1; const p = _p;
    for (let s = 0; s < 14; s++) {
      const i = k % this.nx, j = (k - i) / this.nx; let nk = k;
      for (const [di, dj] of N8) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= this.nx || jj >= this.nz) continue; const kk = jj * this.nx + ii; if (F[kk] < F[nk]) nk = kk; }
      if (nk === k) break; k = nk; if (first < 0) first = k; if (careful) break; this.centre(k, p);
      if (this.clear(x, z, p.x, p.z)) best = k; else if (s > 1) break;
    }
    this.centre(best >= 0 ? best : first >= 0 ? first : here, p);
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; out.x = dx / d; out.z = dz / d; out.d = F[here] * this.c; return true;
  }
  // Somewhere open, chosen at random (with rnd), at least `far` metres from (x, z) and reachable from it.
  somewhere(x, z, far, rnd, out) {
    const here = this.open(x, z);
    for (let tries = 0; tries < 40; tries++) {
      const k = Math.floor(rnd() * this.nx * this.nz); if (this.block[k]) continue; this.centre(k, out);
      if (Math.hypot(out.x - x, out.z - z) < far) continue;
      if (here >= 0) { const F = this.field(k); if (F[here] >= 1e9) continue; }
      return true;
    }
    return false;
  }
}
const _p = { x: 0, z: 0 };
