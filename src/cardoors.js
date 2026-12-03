// Doors that open. Hardly any of the car models has its doors as separate parts (most are one body, merged), so each car's doors are cut out of its
// body: every triangle of the body (not the wheels, the cockpit or the driver) whose middle is in the door's place (beside the seat, from the front
// of the seat to behind it, from the sill to the top of the window, in the outer part of the car's width) goes to that door. A door shares its body's
// vertices (only the index is new) and its material, and hangs on a hinge at its front edge, so it swings out the way a real one does.
// Cut once per car model instance, the first time it is needed (fitDoors), on both sides.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _box = new THREE.Box3();
// The angle a door opens to (radians).
export const DOOR_OPEN = 1.05;

export function fitDoors(mesh) {
  const ud = mesh && mesh.userData; if (!ud) return null;
  if (ud.doors !== undefined) return ud.doors;
  ud.doors = null;
  const cp = ud.cockpit, hip = cp && cp.seat && cp.seat.hip; if (!hip || ud.bike) return null;
  const body = ud.body || mesh, skip = new Set();
  for (const w of ud.wheels || []) { const o = w && (w.isObject3D ? w : w.obj || w.mesh || w.group); if (o && o.traverse) o.traverse(k => skip.add(k)); }
  let holds = false; for (let p = body; p; p = p.parent) if (p === cp.group) holds = true;
  if (cp.group && !holds) cp.group.traverse(k => skip.add(k));                       // (the dashboard, wheel and seats: not when the 'cockpit' is the whole car, as in a scanned one)
  for (const w of ud.wheels || []) for (const k of ['steer', 'spin']) if (w && w[k] && w[k].traverse) w[k].traverse(q => skip.add(q));
  body.updateMatrixWorld(true); _inv.copy(body.matrixWorld).invert();
  // The body's parts, and its size in its own frame (x across, y up, z along, the nose at +z).
  const parts = [], size = new THREE.Box3();
  body.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || skip.has(o) || !o.geometry || !o.geometry.attributes.position || o.material && o.material.transparent && o.material.opacity < 0.05) return;
    let hidden = false; for (let p = o; p && p !== body; p = p.parent) if (!p.visible) hidden = true; if (hidden) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _m.multiplyMatrices(_inv, o.matrixWorld); _box.copy(o.geometry.boundingBox).applyMatrix4(_m); size.union(_box); parts.push([o, _m.clone()]);
  });
  if (!parts.length || size.isEmpty()) return null;
  const half = Math.max(Math.abs(size.min.x), Math.abs(size.max.x)), H = size.max.y - size.min.y;
  if (half < 0.5 || H < 0.8) return null;
  const xIn = Math.max(half * 0.55, Math.abs(hip.x) + 0.34), zf = hip.z + 0.64, zr = hip.z - 0.6, y0 = size.min.y + H * 0.1, y1 = Math.min(size.max.y - H * 0.07, hip.y + 1.05);
  const doors = { [1]: null, [-1]: null };
  for (const side of [1, -1]) {
    const pivot = new THREE.Group(); pivot.name = 'door' + (side > 0 ? 'L' : 'R'); pivot.position.set(side * half * 0.96, 0, zf); body.add(pivot); pivot.updateMatrix();
    doors[side] = { pivot, side, k: 0, parts: [] };
  }
  const pivInv = { [1]: doors[1].pivot.matrix.clone().invert(), [-1]: doors[-1].pivot.matrix.clone().invert() };
  // Each triangle is clipped along the door's outline (its front and back edges, the sill, the top, and how far in from the side), so the door has
  // straight edges, like a panel gap, whatever the model is made of: a dense scanned body or a few big triangles. The pieces outside go back to the body.
  const planes = sd => [[2, 1, zf], [2, -1, zr], [1, -1, y0], [1, 1, y1], [0, -sd, sd * xIn]];          // (axis, sign, value): inside when sign * (p[axis] - value) < 0
  const PL = { [1]: planes(1), [-1]: planes(-1) };
  let cut = 0;
  for (const [o, M] of parts) {
    const multi = Array.isArray(o.material);
    const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
    const names = Object.keys(g.attributes).filter(k => !g.attributes[k].isInterleavedBufferAttribute || true), sizes = names.map(k => g.attributes[k].itemSize), stride = sizes.reduce((a, b) => a + b, 0);
    const vert = i => { const v = new Float32Array(stride + 3); let q = 0; for (let a = 0; a < names.length; a++) { const at = g.attributes[names[a]], sz = sizes[a]; for (let c = 0; c < sz; c++) v[q++] = at.getComponent ? at.getComponent(i, c) : [at.getX(i), at.getY(i), at.getZ(i), at.getW(i)][c]; } _a.fromBufferAttribute(pos, i).applyMatrix4(M); v[q] = _a.x; v[q + 1] = _a.y; v[q + 2] = _a.z; return v; };
    const mix = (u, v, t) => { const w = new Float32Array(u.length); for (let q = 0; q < u.length; q++) w[q] = u[q] + (v[q] - u[q]) * t; return w; };
    const out = { body: [], [1]: [], [-1]: [] }, P0 = stride, mi = { body: [], [1]: [], [-1]: [] };
    const groupOf = t => { if (!multi) return 0; for (const gr of g.groups) if (t >= gr.start && t < gr.start + gr.count) return gr.materialIndex; return -1; };
    let curM = 0; const emit = (key, poly) => { for (let k = 1; k + 1 < poly.length; k++) { out[key].push(poly[0], poly[k], poly[k + 1]); mi[key].push(curM); } };
    // Split a polygon by a plane: [inside part, outside part].
    const split = (poly, [ax, sg, val]) => {
      const ins = [], outs = [];
      for (let k = 0; k < poly.length; k++) {
        const u = poly[k], v = poly[(k + 1) % poly.length], du = sg * (u[P0 + ax] - val), dv = sg * (v[P0 + ax] - val);
        if (du <= 0) ins.push(u); if (du >= 0) outs.push(u);
        if ((du < 0 && dv > 0) || (du > 0 && dv < 0)) { const w = mix(u, v, du / (du - dv)); ins.push(w); outs.push(w); }
      }
      return [ins.length >= 3 ? ins : null, outs.length >= 3 ? outs : null];
    };
    let any = false;
    for (let t = 0; t < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      curM = groupOf(t); if (curM < 0) continue;
      const tri = [vert(i0), vert(i1), vert(i2)], cx = tri[0][P0] + tri[1][P0] + tri[2][P0], sd = cx > 0 ? 1 : -1;
      // (the quick case first: wholly outside one of the planes)
      let away = false; for (const [ax, sg, val] of PL[sd]) if (tri.every(v => sg * (v[P0 + ax] - val) >= 0)) { away = true; break; }
      if (away) { emit('body', tri); continue; }
      let poly = tri; any = true;
      for (const pl of PL[sd]) { const [ins, outs] = split(poly, pl); if (outs) emit('body', outs); poly = ins; if (!poly) break; }
      if (poly) emit(sd, poly);
    }
    if (!any || (!out[1].length && !out[-1].length)) continue;
    // New geometries (the body's own, so other cars made from the same model keep their doors shut and whole).
    const build = key => {
      // (with several materials: the triangles in order of material, a group for each)
      let list = out[key]; const q = new THREE.BufferGeometry(); let off = 0;
      if (multi) { const ord = mi[key].map((m, k) => k).sort((a, b) => mi[key][a] - mi[key][b] || a - b), l2 = []; for (const k of ord) l2.push(list[k * 3], list[k * 3 + 1], list[k * 3 + 2]); list = l2; let st = 0; for (let k = 1; k <= ord.length; k++) if (k === ord.length || mi[key][ord[k]] !== mi[key][ord[st]]) { q.addGroup(st * 3, (k - st) * 3, mi[key][ord[st]]); st = k; } }
      for (let a = 0; a < names.length; a++) { const sz = sizes[a], arr = new Float32Array(list.length * sz); for (let k = 0; k < list.length; k++) for (let c = 0; c < sz; c++) arr[k * sz + c] = list[k][off + c]; q.setAttribute(names[a], new THREE.BufferAttribute(arr, sz)); off += sz; }
      q.computeBoundingBox(); q.computeBoundingSphere(); return q;
    };
    o.geometry = build('body');
    for (const side of [1, -1]) {
      if (!out[side].length) continue; cut += out[side].length / 3;
      const twin = m => m.side === THREE.FrontSide ? (m._doorTwin || (m._doorTwin = Object.assign(m.clone(), { side: THREE.DoubleSide }))) : m;
      const dm = new THREE.Mesh(build(side), multi ? o.material.map(twin) : twin(o.material)); dm.castShadow = o.castShadow; dm.receiveShadow = o.receiveShadow; dm.layers.mask = o.layers.mask; dm.renderOrder = o.renderOrder;
      dm.matrixAutoUpdate = false; dm.matrix.multiplyMatrices(pivInv[side], M); dm.frustumCulled = false; doors[side].pivot.add(dm); doors[side].parts.push(dm);
      if (o.onBeforeRender) dm.onBeforeRender = o.onBeforeRender;
    }
  }
  if (!cut) { for (const s of [1, -1]) body.remove(doors[s].pivot); return null; }
  ud.doors = doors; doors.cut = cut; doors.box = { xIn, zf, zr, y0, y1, half };
  return doors;
}
// Open a door (side 1 or -1: which side of the car, in its own frame) to k (0 shut, 1 open).
export function setDoor(mesh, side, k) {
  const D = mesh && mesh.userData && mesh.userData.doors; if (!D || !D[side]) return;
  const d = D[side]; d.k = k; const e = k * k * (3 - 2 * k);
  d.pivot.rotation.y = -side * DOOR_OPEN * e; d.pivot.rotation.x = 0;
}
