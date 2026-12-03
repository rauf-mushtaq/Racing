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
  if (cp.group) cp.group.traverse(k => skip.add(k));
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
  let cut = 0;
  for (const [o, M] of parts) {
    const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, keep = [], door = { [1]: [], [-1]: [] };
    for (let t = 0; t < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      _a.fromBufferAttribute(pos, i0).applyMatrix4(M); _b.fromBufferAttribute(pos, i1).applyMatrix4(M); _c.fromBufferAttribute(pos, i2).applyMatrix4(M);
      const cx = (_a.x + _b.x + _c.x) / 3, cy = (_a.y + _b.y + _c.y) / 3, cz = (_a.z + _b.z + _c.z) / 3;
      if (Math.abs(cx) > xIn && cz > zr && cz < zf && cy > y0 && cy < y1) door[cx > 0 ? 1 : -1].push(i0, i1, i2); else keep.push(i0, i1, i2);
    }
    if (!door[1].length && !door[-1].length) continue;
    // The body keeps the rest (a geometry of its own, so other cars made from the same model keep their doors shut and whole).
    const shallow = idx2 => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(idx2); q.groups = []; q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q; };
    o.geometry = shallow(keep);
    for (const side of [1, -1]) {
      if (!door[side].length) continue; cut += door[side].length / 3;
      const dm = new THREE.Mesh(shallow(door[side]), o.material); dm.castShadow = o.castShadow; dm.receiveShadow = o.receiveShadow; dm.layers.mask = o.layers.mask; dm.renderOrder = o.renderOrder;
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
