// Geometry helpers: a vertex/index builder (GB) for merged meshes, polygon
// footprints (rectangle, chamfered, rounded, circle) and the operations used to
// build non-boxy buildings: extrude a footprint into walls with smooth normals
// round the corners, cap it, offset or scale it, and loft between two of them.
//
// Footprints are lists of [x, z] points, wound so that walls built from edge i
// to i+1 face outwards (counter-clockwise on a plan with z pointing down: start
// at the south-west corner and go east).
import * as THREE from 'three';

export class GB {
  constructor(colors = false) { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.colors = colors; this.lift = null; this.fine = 0; }
  // `lift(x, y, z)`, if set, is added to the height of every vertex (that is how the city is laid on its hills); `fine` is the longest stretch of flat
  // surface or wall allowed then (longer ones are cut up so they follow the ground).
  get count() { return this.p.length / 3; }
  vtx(x, y, z, nx, ny, nz, u, v, col) {
    const b = this.p.length / 3;
    if (this.lift) y += this.lift(x, y, z);
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v);
    if (this.colors) this.c.push(col.r, col.g, col.b);
    return b;
  }
  // Quad o, o+U, o+U+V, o+V; it faces along U x V.
  quad(o, U, V, u0, v0, u1, v1, col) {
    const nx = U[1] * V[2] - U[2] * V[1], ny = U[2] * V[0] - U[0] * V[2], nz = U[0] * V[1] - U[1] * V[0];
    const l = Math.hypot(nx, ny, nz) || 1;
    const b = this.p.length / 3;
    const P = [o, [o[0] + U[0], o[1] + U[1], o[2] + U[2]], [o[0] + U[0] + V[0], o[1] + U[1] + V[1], o[2] + U[2] + V[2]], [o[0] + V[0], o[1] + V[1], o[2] + V[2]]];
    const UV = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let k = 0; k < 4; k++) this.vtx(P[k][0], P[k][1], P[k][2], nx / l, ny / l, nz / l, UV[k][0], UV[k][1], col);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // A quad from four explicit corners (in order round it), flat-shaded; faces along (b - a) x (c - a).
  q4(a, b, c, d, uv, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i0 = this.vtx(a[0], a[1], a[2], nx, ny, nz, uv[0][0], uv[0][1], col);
    this.vtx(b[0], b[1], b[2], nx, ny, nz, uv[1][0], uv[1][1], col); this.vtx(c[0], c[1], c[2], nx, ny, nz, uv[2][0], uv[2][1], col); this.vtx(d[0], d[1], d[2], nx, ny, nz, uv[3][0], uv[3][1], col);
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  // Flat rectangle facing up at height y, UVs in world units / s.
  flat(x0, z0, x1, z1, y, s, col) {
    const f = this.fine;
    if (f && this.lift && (x1 - x0 > f * 1.25 || z1 - z0 > f * 1.25)) {
      const nx = Math.max(1, Math.ceil((x1 - x0) / f)), nz = Math.max(1, Math.ceil((z1 - z0) / f));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const xa = x0 + (x1 - x0) * a / nx, xb = x0 + (x1 - x0) * (a + 1) / nx, za = z0 + (z1 - z0) * b / nz, zb = z0 + (z1 - z0) * (b + 1) / nz;
        this.quad([xa, y, zb], [xb - xa, 0, 0], [0, 0, za - zb], xa / s, -zb / s, xb / s, -za / s, col);
      }
      return;
    }
    this.quad([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], x0 / s, -z1 / s, x1 / s, -z0 / s, col);
  }
  // Four walls of a box; UVs run along each face (texW, texH metres per repeat).
  walls(x0, z0, x1, z1, y0, y1, texW, texH, col, uOff = 0, stretchV = false) {
    const dx = x1 - x0, dz = z1 - z0, h = y1 - y0, v1 = stretchV ? 1 : h / texH;
    this.quad([x1, y0, z1], [0, 0, -dz], [0, h, 0], uOff, 0, uOff + dz / texW, v1, col);
    this.quad([x0, y0, z0], [0, 0, dz], [0, h, 0], uOff + 0.37, 0, uOff + 0.37 + dz / texW, v1, col);
    this.quad([x0, y0, z1], [dx, 0, 0], [0, h, 0], uOff + 0.61, 0, uOff + 0.61 + dx / texW, v1, col);
    this.quad([x1, y0, z0], [-dx, 0, 0], [0, h, 0], uOff + 0.13, 0, uOff + 0.13 + dx / texW, v1, col);
  }
  // A slab's underside, facing down (box() only makes the walls and the top).
  ceil(x0, z0, x1, z1, y, s, col) { this.quad([x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], x0 / s, z0 / s, x1 / s, z1 / s, col); }
  box(x0, z0, x1, z1, y0, y1, s, col) { this.walls(x0, z0, x1, z1, y0, y1, s, s, col); this.flat(x0, z0, x1, z1, y1, s, col); }
  // A box with its edges bevelled (b metres): real furniture, counters and cabinets are never razor-edged, and the thin slanted faces along every edge
  // catch the light, which is most of what stops a box looking like a box. Six faces, twelve bevels, eight corner facets; UVs in metres / s.
  bevelBox(x0, z0, x1, z1, y0, y1, b, s, col) {
    const X = [x0, x0 + b, x1 - b, x1], Y = [y0, y0 + b, y1 - b, y1], Z = [z0, z0 + b, z1 - b, z1];
    const P = (i, j, k) => [X[i], Y[j], Z[k]];
    const poly = (pts, n) => {
      const a = pts[0], u = [pts[1][0] - a[0], pts[1][1] - a[1], pts[1][2] - a[2]], v = [pts[2][0] - a[0], pts[2][1] - a[1], pts[2][2] - a[2]];
      if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0) pts = pts.slice().reverse();
      const l = Math.hypot(n[0], n[1], n[2]), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), i0 = this.p.length / 3;
      for (const p of pts) { const uu = ax >= ay && ax >= az ? p[2] : p[0], vv = ay > ax && ay >= az ? p[2] : p[1]; this.vtx(p[0], p[1], p[2], nx, ny, nz, uu / s, vv / s, col); }
      for (let k = 1; k < pts.length - 1; k++) this.i.push(i0, i0 + k, i0 + k + 1);
    };
    // The faces.
    poly([P(3, 1, 1), P(3, 2, 1), P(3, 2, 2), P(3, 1, 2)], [1, 0, 0]); poly([P(0, 1, 1), P(0, 2, 1), P(0, 2, 2), P(0, 1, 2)], [-1, 0, 0]);
    poly([P(1, 3, 1), P(2, 3, 1), P(2, 3, 2), P(1, 3, 2)], [0, 1, 0]); poly([P(1, 0, 1), P(2, 0, 1), P(2, 0, 2), P(1, 0, 2)], [0, -1, 0]);
    poly([P(1, 1, 3), P(2, 1, 3), P(2, 2, 3), P(1, 2, 3)], [0, 0, 1]); poly([P(1, 1, 0), P(2, 1, 0), P(2, 2, 0), P(1, 2, 0)], [0, 0, -1]);
    // The bevels along the edges: four along each axis.
    for (const [sy, sz] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {                                                       // (along x)
      const yo = sy ? 3 : 0, yi = sy ? 2 : 1, zo = sz ? 3 : 0, zi = sz ? 2 : 1; poly([P(1, yo, zi), P(2, yo, zi), P(2, yi, zo), P(1, yi, zo)], [0, sy ? 1 : -1, sz ? 1 : -1]);
    }
    for (const [sx, sz] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {                                                       // (along y)
      const xo = sx ? 3 : 0, xi = sx ? 2 : 1, zo = sz ? 3 : 0, zi = sz ? 2 : 1; poly([P(xo, 1, zi), P(xo, 2, zi), P(xi, 2, zo), P(xi, 1, zo)], [sx ? 1 : -1, 0, sz ? 1 : -1]);
    }
    for (const [sx, sy] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {                                                       // (along z)
      const xo = sx ? 3 : 0, xi = sx ? 2 : 1, yo = sy ? 3 : 0, yi = sy ? 2 : 1; poly([P(xo, yi, 1), P(xo, yi, 2), P(xi, yo, 2), P(xi, yo, 1)], [sx ? 1 : -1, sy ? 1 : -1, 0]);
    }
    // The corners.
    for (const sx of [0, 1]) for (const sy of [0, 1]) for (const sz of [0, 1]) {
      const xo = sx ? 3 : 0, xi = sx ? 2 : 1, yo = sy ? 3 : 0, yi = sy ? 2 : 1, zo = sz ? 3 : 0, zi = sz ? 2 : 1;
      poly([P(xo, yi, zi), P(xi, yo, zi), P(xi, yi, zo)], [sx ? 1 : -1, sy ? 1 : -1, sz ? 1 : -1]);
    }
  }

  // Walls round a footprint. Corners that turn less than about 40 degrees get
  // smooth normals (so a rounded tower looks round, not faceted); sharper ones
  // stay crisp.
  extrude(pts, y0, y1, texW, texH, col, uOff = 0, smooth = true, stretchV = false) {
    if (this.fine && this.lift) pts = densify(pts, this.fine);
    const n = pts.length, norms = [], lens = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1;
      lens.push(l); norms.push([-uz / l, ux / l]);
    }
    const vTop = stretchV ? 1 : (y1 - y0) / texH;
    let u = uOff;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], e = norms[i];
      let n0 = e, n1 = e;
      if (smooth) {
        const pv = norms[(i - 1 + n) % n], nx = norms[(i + 1) % n];
        if (pv[0] * e[0] + pv[1] * e[1] > 0.766) { const sx = pv[0] + e[0], sz = pv[1] + e[1], l = Math.hypot(sx, sz); n0 = [sx / l, sz / l]; }
        if (nx[0] * e[0] + nx[1] * e[1] > 0.766) { const sx = nx[0] + e[0], sz = nx[1] + e[1], l = Math.hypot(sx, sz); n1 = [sx / l, sz / l]; }
      }
      const u1 = u + lens[i] / texW, b0 = this.p.length / 3;
      this.vtx(a[0], y0, a[1], n0[0], 0, n0[1], u, 0, col);
      this.vtx(b[0], y0, b[1], n1[0], 0, n1[1], u1, 0, col);
      this.vtx(b[0], y1, b[1], n1[0], 0, n1[1], u1, vTop, col);
      this.vtx(a[0], y1, a[1], n0[0], 0, n0[1], u, vTop, col);
      this.i.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      u = u1;
    }
  }
  // An up-facing cap over a convex footprint, UVs in world units / s.
  // A fan of triangles, each cut up (when the ground is hilly) until none is longer than `fine`, so the surface follows the ground.
  triFine(a, b, c, y, s, col, depth = 0) {
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]), m = Math.max(ab, bc, ca);
    if (m > this.fine && depth < 9) {
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (m === ab) { const e = mid(a, b); this.triFine(a, e, c, y, s, col, depth + 1); this.triFine(e, b, c, y, s, col, depth + 1); }
      else if (m === bc) { const e = mid(b, c); this.triFine(a, b, e, y, s, col, depth + 1); this.triFine(a, e, c, y, s, col, depth + 1); }
      else { const e = mid(c, a); this.triFine(a, b, e, y, s, col, depth + 1); this.triFine(e, b, c, y, s, col, depth + 1); }
      return;
    }
    const i0 = this.vtx(a[0], y, a[1], 0, 1, 0, a[0] / s, -a[1] / s, col); this.vtx(b[0], y, b[1], 0, 1, 0, b[0] / s, -b[1] / s, col); this.vtx(c[0], y, c[1], 0, 1, 0, c[0] / s, -c[1] / s, col);
    this.i.push(i0, i0 + 1, i0 + 2);
  }
  cap(pts, y, s, col) {
    if (this.fine && this.lift) {
      let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
      for (let i = 0; i < pts.length; i++) this.triFine([cx, cz], pts[i], pts[(i + 1) % pts.length], y, s, col);
      return;
    }
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    const c = this.vtx(cx, y, cz, 0, 1, 0, cx / s, -cz / s, col), first = this.p.length / 3;
    for (const p of pts) this.vtx(p[0], y, p[1], 0, 1, 0, p[0] / s, -p[1] / s, col);
    const n = pts.length;
    for (let i = 0; i < n; i++) this.i.push(c, first + i, first + (i + 1) % n);
  }
  // A slanted band from footprint A at height yA up to footprint B (same number
  // of points) at yB; flat-shaded.
  loft(A, yA, B, yB, s, col) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a0 = [A[i][0], yA, A[i][1]], a1 = [A[j][0], yA, A[j][1]], b1 = [B[j][0], yB, B[j][1]], b0 = [B[i][0], yB, B[i][1]];
      const u = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], v = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]];
      let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      let l = Math.hypot(nx, ny, nz);
      if (l < 1e-6) { const w = [b1[0] - a0[0], b1[1] - a0[1], b1[2] - a0[2]]; nx = u[1] * w[2] - u[2] * w[1]; ny = u[2] * w[0] - u[0] * w[2]; nz = u[0] * w[1] - u[1] * w[0]; l = Math.hypot(nx, ny, nz) || 1; }
      nx /= l; ny /= l; nz /= l;
      const b = this.p.length / 3;
      for (const P of [a0, a1, b1, b0]) this.vtx(P[0], P[1], P[2], nx, ny, nz, P[0] / s, -P[2] / s + P[1] / s, col);
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  // Append a copy of another builder, turned by `yaw` about the y axis and moved to (tx, ty, tz) (for things that aren't along the axes).
  addTransformed(src, yaw, tx, ty, tz) {
    const c = Math.cos(yaw), s = Math.sin(yaw), base = this.p.length / 3;
    for (let k = 0; k < src.p.length; k += 3) {
      const x = src.p[k], y = src.p[k + 1], z = src.p[k + 2], nx = src.n[k], ny = src.n[k + 1], nz = src.n[k + 2];
      const wx = x * c + z * s + tx, wz = -x * s + z * c + tz, wy = y + ty;
      this.p.push(wx, wy + (this.lift ? this.lift(wx, wy, wz) : 0), wz); this.n.push(nx * c + nz * s, ny, -nx * s + nz * c);
    }
    for (const u of src.uv) this.uv.push(u);
    if (this.colors) { if (src.colors) for (const v of src.c) this.c.push(v); else for (let k = 0; k < src.p.length; k += 3) this.c.push(1, 1, 1); }
    for (const i of src.i) this.i.push(i + base);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.colors) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

// A quad whose normal points toward `dir`, from four corners given in any order round it (for things whose winding is awkward to get right).
export function quadToward(gb, a, b, c, d, uv, col, dir) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  let P = [a, b, c, d], U = uv;
  if (nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) { P = [a, d, c, b]; U = [uv[0], uv[3], uv[2], uv[1]]; }
  // (a triangle is a quad with two corners the same: start it where its first three corners are all different, or its normal comes out zero)
  for (let k = 0; k < 4; k++) {
    const p = P[k], q = P[(k + 1) % 4], r = P[(k + 2) % 4];
    const ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2], fx = r[0] - p[0], fy = r[1] - p[1], fz = r[2] - p[2];
    if (Math.hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx) > 1e-9) { const R = i => (k + i) % 4; gb.q4(P[R(0)], P[R(1)], P[R(2)], P[R(3)], [U[R(0)], U[R(1)], U[R(2)], U[R(3)]], col); return; }
  }
}

// A square-section beam from p0 to p1 ([x, y, z] each), half-width r, added to a builder.
export function tube(g, p0, p1, r, col) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], sl = Math.hypot(...s) || 1; s[0] /= sl; s[1] /= sl; s[2] /= sl;
  const t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const cn = [[1, 1], [-1, 1], [-1, -1], [1, -1]], at = (p, [a, b]) => [p[0] + (s[0] * a + t[0] * b) * r, p[1] + (s[1] * a + t[1] * b) * r, p[2] + (s[2] * a + t[2] * b) * r];
  for (let k = 0; k < 4; k++) {
    const [a, b] = cn[k], [c, e] = cn[(k + 1) % 4], m = [(a + c) / 2, (b + e) / 2], dir = [s[0] * m[0] + t[0] * m[1], s[1] * m[0] + t[1] * m[1], s[2] * m[0] + t[2] * m[1]];
    quadToward(g, at(p0, cn[k]), at(p1, cn[k]), at(p1, cn[(k + 1) % 4]), at(p0, cn[(k + 1) % 4]), [[0, 0], [l / 3, 0], [l / 3, 0.3], [0, 0.3]], col, dir);
  }
}

// --- Footprints --------------------------------------------------------------
// Reverse a footprint if it winds the wrong way for extrude().
export function ccw(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? pts.slice().reverse() : pts; }
// Put extra points along any edge longer than `max` (so a long wall or kerb can follow uneven ground).
export function densify(pts, max) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max));
    for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}
export const rectPoly = b => [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]];
export function chamferRect(b, c) {
  return [[b.x0 + c, b.z1], [b.x1 - c, b.z1], [b.x1, b.z1 - c], [b.x1, b.z0 + c], [b.x1 - c, b.z0], [b.x0 + c, b.z0], [b.x0, b.z0 + c], [b.x0, b.z1 - c]];
}
export function roundedRect(x0, z0, x1, z1, r, seg) {
  const pts = [];
  const corner = (cx, cz, a0, a1) => { for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  corner(x1 - r, z1 - r, Math.PI / 2, 0);              // south-east
  corner(x1 - r, z0 + r, 0, -Math.PI / 2);             // north-east
  corner(x0 + r, z0 + r, -Math.PI / 2, -Math.PI);      // north-west
  corner(x0 + r, z1 - r, -Math.PI, -Math.PI * 1.5);    // south-west
  return pts;
}
export function circlePoly(cx, cz, r, n) {
  const pts = [];
  for (let k = 0; k < n; k++) { const a = Math.PI / 2 - Math.PI * 2 * k / n; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return pts;
}
export function centroid(pts) { let x = 0, z = 0; for (const p of pts) { x += p[0]; z += p[1]; } return [x / pts.length, z / pts.length]; }
export function scalePoly(pts, s) { const [cx, cz] = centroid(pts); return pts.map(p => [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]); }
// Move every edge outwards by d (negative to shrink), keeping corners sharp.
export function offsetPoly(pts, d) {
  const n = pts.length, out = [];
  const nrm = i => { const a = pts[i], b = pts[(i + 1) % n], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1; return [-uz / l, ux / l]; };
  for (let i = 0; i < n; i++) {
    const e0 = nrm((i - 1 + n) % n), e1 = nrm(i);
    let bx = e0[0] + e1[0], bz = e0[1] + e1[1]; const l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
    const k = d / Math.max(0.5, bx * e1[0] + bz * e1[1]);
    out.push([pts[i][0] + bx * k, pts[i][1] + bz * k]);
  }
  return out;
}

// Minimal merge of geometries with position/normal (and optional colour).
export function mergeGeoms(list) {
  const pos = [], nor = [], colr = [], idx = [];
  let base = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (c) colr.push(c.getX(i), c.getY(i), c.getZ(i)); else colr.push(1, 1, 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(i + base);
    base += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  return g;
}
export function mergeGeomsUV(list) {
  const g = mergeGeoms(list), uv = [];
  for (const x of list) { const a = x.attributes.uv; if (a) for (let i = 0; i < a.count; i++) uv.push(a.getX(i), a.getY(i)); else for (let i = 0; i < x.attributes.position.count; i++) uv.push(0.02, 0.02); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
