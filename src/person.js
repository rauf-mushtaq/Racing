// A person: a jointed figure built from smooth parts (lathes and spheres), with a walk, run, crouch, jump, idle and fall
// animation worked out in code. The same rig serves the player's character (real meshes on the bones) and the pedestrians
// (the bones are only used to find where each part goes, and the parts are drawn as instanced meshes; see peds.js).
//
// The figure faces +z, stands on y = 0 and is about 1.78 m tall. Rotating a limb about x by a positive angle swings its
// lower end backwards, so a forward swing is a negative x rotation (the helpers below take care of that).
import * as THREE from 'three';
import { mergeGeomsUV as mergeGeoms } from './geom.js';
import { clamp, lerp } from './util.js';

export const SKINS = [0xf1c9a5, 0xe0ac86, 0xc68863, 0x9a6540, 0x6e452b, 0xf4d6bc];
export const HAIRS = [0x15110e, 0x2b1d14, 0x4a3020, 0x8a6a3c, 0xc9a35e, 0x6b3a22, 0x9a9a9a, 0x0e0e10];

// ---- Part shapes ---------------------------------------------------------------------------------------------------
const colorize = (g, c) => {
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
// Shade a part darker towards one end (cheap ambient occlusion in the vertex colours: under the arms, inside the collar...).
const shade = (g, y0, y1, k0, k1) => {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - y0) / (y1 - y0), 0, 1), k = lerp(k0, k1, t); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
};
const place = (g, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  return g.applyMatrix4(m);
};
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, wseg = 18, hseg = 12) => place(colorize(new THREE.SphereGeometry(r, wseg, hseg), c), x, y, z, sx, sy, sz);
// A limb segment hanging down from its joint at y = 0: a lathe with a dome at each end and a taper (rTop at the joint, rBot at the far end).
function limb(rTop, rBot, L, bulge = 0, seg = 14) {
  const pts = [], cap = 4;
  for (let i = cap; i >= 0; i--) { const a = i / cap * Math.PI / 2; pts.push(new THREE.Vector2(rBot * Math.cos(a), -L - rBot * Math.sin(a) * 0.9)); }
  for (let i = 5; i >= 1; i--) { const t = i / 6; pts.push(new THREE.Vector2(lerp(rTop, rBot, t) + bulge * Math.sin(Math.PI * t), -t * L)); }
  for (let i = cap; i >= 0; i--) { const a = i / cap * Math.PI / 2; pts.push(new THREE.Vector2(rTop * Math.sin(a), rTop * Math.cos(a) * 0.85)); }
  // (the points run from the far end up to the joint, so the normals face outwards)
  return new THREE.LatheGeometry(pts, seg);
}
function lathe(profile, seg = 18) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); }

// Builds the geometry of every part for an outfit. `tintable` makes the clothes white so a pedestrian's instance colour can dye
// them; the player's own colours come from the outfit.
export function bodyParts(o = {}, tintable = false) {
  const jacket = tintable ? 0xffffff : (o.jacket ?? 0x2a2d33), pants = tintable ? 0xffffff : (o.pants ?? 0x2f4366), shoes = tintable ? 0xffffff : (o.shoes ?? 0xf0f0f0), sole = o.sole ?? 0xe8e4dc;
  const skin = o.skin ?? SKINS[0], hair = tintable ? 0xffffff : (o.hair ?? HAIRS[1]), trim = tintable ? 0xcfcfcf : (o.trim ?? 0xd8d8d8);
  const P = {};
  // Torso: a lathe (rounded and tapered towards the waist), flattened front to back.
  const torso = place(colorize(lathe([[0.0, -0.02], [0.15, -0.02], [0.158, 0.03], [0.152, 0.13], [0.158, 0.22], [0.18, 0.30], [0.2, 0.38], [0.21, 0.44], [0.204, 0.48], [0.18, 0.52], [0.12, 0.548], [0.074, 0.562], [0.0, 0.566]], 22), jacket), 0, 0, 0, 1, 1, 0.64);
  shade(torso, 0, 0.5, 0.82, 1.05);
  const parts = [torso];
  // Ribbed hem and cuffs, a collar and a zip down the front.
  parts.push(place(colorize(new THREE.TorusGeometry(0.152, 0.014, 6, 24), trim), 0, 0.02, 0, 1, 1, 0.64, Math.PI / 2, 0, 0));
  parts.push(place(colorize(new THREE.TorusGeometry(0.083, 0.024, 8, 18), jacket), 0, 0.555, 0.003, 1, 1, 0.9, Math.PI / 2 - 0.2, 0, 0));
  // A strap across the chest (a small shoulder bag) when the outfit has one.
  if (o.bag) { const g = colorize(new THREE.TorusGeometry(0.205, 0.017, 6, 28), o.bag); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.68); g.rotateZ(0.75); g.translate(0, 0.28, 0); parts.push(g); }
  P.torso = mergeGeoms(parts);
  // Pelvis and the tops of the legs.
  P.pelvis = mergeGeoms([place(colorize(lathe([[0.0, -0.11], [0.12, -0.11], [0.156, -0.05], [0.162, 0.03], [0.15, 0.09], [0.0, 0.1]], 20), pants), 0, 0, 0, 1, 1, 0.68),
    place(colorize(new THREE.TorusGeometry(0.152, 0.011, 6, 22), 0x1a1a1c), 0, 0.075, 0, 1, 1, 0.68, Math.PI / 2, 0, 0)]);
  P.uArm = shade(colorize(limb(0.058, 0.046, 0.29, 0.004), jacket), -0.3, 0, 0.88, 1.0);
  P.fArm = mergeGeoms([shade(colorize(limb(0.045, 0.036, 0.255, 0.002), jacket), -0.26, 0, 0.9, 1.0), place(colorize(new THREE.TorusGeometry(0.037, 0.011, 6, 14), trim), 0, -0.248, 0, 1, 1, 1, Math.PI / 2, 0, 0)]);
  P.hand = mergeGeoms([ball(0.04, skin, 0, -0.03, 0.005, 0.9, 1.25, 0.65), ball(0.016, skin, 0.005, -0.012, 0.03, 0.8, 1.6, 0.8)]);
  P.thigh = shade(colorize(limb(0.092, 0.068, 0.45, 0.004, 16), pants), -0.45, 0, 0.9, 1.0);
  P.shin = shade(colorize(limb(0.066, 0.05, 0.44, 0.003, 14), pants), -0.45, 0, 0.9, 1.0);
  // A trainer: a soft upper, a chunky sole and a toe cap.
  P.shoe = mergeGeoms([place(colorize(new THREE.SphereGeometry(0.05, 14, 10), shoes), 0, -0.035, 0.065, 1.05, 0.95, 2.35),
    place(colorize(new THREE.CylinderGeometry(0.052, 0.058, 0.044, 14), shoes), 0, -0.012, -0.0, 1, 1, 1),
    place(colorize(new THREE.SphereGeometry(0.052, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sole), 0, -0.052, 0.07, 1.04, 0.8, 2.3),
    place(colorize(new THREE.SphereGeometry(0.03, 8, 6), 0x2a2a2c), 0, -0.032, 0.14, 1.2, 0.6, 1)]);
  // Head: one egg-shaped surface (a sphere pulled in towards the chin), with the nose, ears, eyes, brows and mouth on it.
  const hg = new THREE.SphereGeometry(1, 26, 18), hp0 = hg.attributes.position;
  for (let i = 0; i < hp0.count; i++) {
    const x = hp0.getX(i), y = hp0.getY(i), z = hp0.getZ(i), low = Math.max(0, -y), k = 1 - 0.3 * low * low - 0.06 * low;
    hp0.setXYZ(i, x * 0.093 * k, 0.118 * y + 0.135, z * 0.1 * (1 - 0.1 * low) + (y < -0.4 && z > 0 ? 0.012 * low : 0));
  }
  hg.computeVertexNormals();
  const head = [colorize(hg, skin),
    ball(0.0165, skin, 0, 0.106, 0.097, 0.7, 1.1, 1.15, 8, 6), ball(0.02, skin, -0.091, 0.13, -0.006, 0.5, 1.1, 0.8, 8, 6), ball(0.02, skin, 0.091, 0.13, -0.006, 0.5, 1.1, 0.8, 8, 6),
    place(colorize(new THREE.CylinderGeometry(0.037, 0.043, 0.1, 10), skin), 0, 0.012, 0, 1, 1, 0.95)];
  if (!o.glasses) for (const s of [-1, 1]) {
    head.push(ball(0.0125, 0xf1efe9, s * 0.036, 0.145, 0.085, 1.5, 0.82, 0.7, 10, 8)); head.push(ball(0.0072, o.eyes ?? 0x4a301c, s * 0.036, 0.145, 0.0925, 1, 1, 0.55, 10, 8)); head.push(ball(0.0036, 0x060606, s * 0.036, 0.145, 0.0968, 1, 1, 0.5, 8, 6));
    head.push(place(colorize(new THREE.BoxGeometry(0.034, 0.006, 0.009), tintable ? 0x40302a : hair), s * 0.037, 0.168, 0.088, 1, 1, 1, 0, 0, s * 0.07));
  }
  head.push(place(colorize(new THREE.BoxGeometry(0.044, 0.006, 0.008), 0x93564a), 0, 0.066, 0.094, 1, 1, 1));
  P.head = mergeGeoms(head); shade(P.head, 0.0, 0.24, 0.88, 1.0);
  // Hair: a cap over the top of the head, with a fringe and the sides; the styles differ in length and in a few tufts.
  const style = o.hairStyle ?? 'short', hp = [];
  if (style !== 'bald') {
    const sc = (g, y = 0.152, z = -0.008) => place(colorize(g, hair), 0, y, z, 0.99, 1.15, 1.1);
    hp.push(sc(new THREE.SphereGeometry(0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.38)));                                        // the top
    hp.push(sc(new THREE.SphereGeometry(0.1, 20, 10, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.38, Math.PI * (style === 'long' ? 0.3 : 0.2))));   // the sides and back, leaving the face clear
    if (style === 'long') hp.push(place(colorize(limb(0.09, 0.055, 0.27, 0.0, 12), hair), 0, 0.12, -0.085, 1.0, 1, 0.5));
    if (style === 'tousled') for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; hp.push(place(colorize(new THREE.SphereGeometry(0.03, 8, 6), hair), Math.sin(a) * 0.05, 0.252, Math.cos(a) * 0.045 - 0.012, 1.3, 0.8, 1.2, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5)); }
  }
  P.hair = hp.length ? mergeGeoms(hp) : null;
  if (o.glasses) P.glasses = mergeGeoms([place(colorize(new THREE.BoxGeometry(0.062, 0.034, 0.012), 0x0a0b0e), -0.037, 0.145, 0.094), place(colorize(new THREE.BoxGeometry(0.062, 0.034, 0.012), 0x0a0b0e), 0.037, 0.145, 0.094),
    place(colorize(new THREE.BoxGeometry(0.018, 0.008, 0.01), 0x0a0b0e), 0, 0.152, 0.094), place(colorize(new THREE.BoxGeometry(0.008, 0.008, 0.1), 0x0a0b0e), -0.077, 0.15, 0.045), place(colorize(new THREE.BoxGeometry(0.008, 0.008, 0.1), 0x0a0b0e), 0.077, 0.15, 0.045)]);
  return P;
}

// ---- The skeleton --------------------------------------------------------------------------------------------------
const J = { hipY: 0.93, hipX: 0.098, thigh: 0.45, shin: 0.44, shoulderX: 0.212, shoulderY: 0.465, uArm: 0.29, fArm: 0.255, neckY: 0.565 };
export const PERSON_H = 1.78;

// A set of joints (empty groups). `meshes` is given for the player: each part is added to its bone.
export function buildRig(parts, materials, bones = false) {
  const root = new THREE.Group(), B = { root }; root.rotation.order = 'YXZ';         // turn to face a way first, then (when knocked down) tip over
  const add = (name, parent, x = 0, y = 0, z = 0) => { const g = bones ? new THREE.Bone() : new THREE.Group(); g.position.set(x, y, z); parent.add(g); B[name] = g; return g; };
  add('hips', root, 0, J.hipY, 0); add('torso', B.hips, 0, 0.02, 0); add('head', B.torso, 0, J.neckY, 0);
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    add('shoulder' + n, B.torso, s * J.shoulderX, J.shoulderY, 0); add('elbow' + n, B['shoulder' + n], 0, -J.uArm, 0); add('wrist' + n, B['elbow' + n], 0, -J.fArm, 0);
    add('hipJ' + n, B.hips, s * J.hipX, -0.02, 0); add('knee' + n, B['hipJ' + n], 0, -J.thigh, 0); add('ankle' + n, B['knee' + n], 0, -J.shin, 0);
  }
  B.parts = {
    torso: [B.torso], pelvis: [B.hips], uArm: [B.shoulderL, B.shoulderR], fArm: [B.elbowL, B.elbowR], hand: [B.wristL, B.wristR],
    thigh: [B.hipJL, B.hipJR], shin: [B.kneeL, B.kneeR], shoe: [B.ankleL, B.ankleR], head: [B.head], hair: [B.head], glasses: [B.head],
  };
  B.meshes = [];
  if (parts) attachParts(B, parts, materials);
  return B;
}
// Put a mesh for each part on its bones (replacing any there already).
export function attachParts(B, parts, materials) {
  for (const m of B.meshes) m.parent.remove(m);
  B.meshes = [];
  for (const [k, bones] of Object.entries(B.parts)) {
    if (!parts[k]) continue;
    for (const b of bones) {
      const m = new THREE.Mesh(parts[k], k === 'glasses' ? materials.glass : k === 'head' || k === 'hand' ? materials.skin : materials.cloth);
      m.castShadow = true; b.add(m); B.meshes.push(m);
      if (k === 'hand' && b === B.wristL) m.scale.x = -1;       // hands are mirrored left to right
    }
  }
}

export function personMaterials() {
  return {
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.55 }),
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.0, envMapIntensity: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.6 }),
  };
}

// ---- Holding a weapon ----------------------------------------------------------------------------------------------
// Two-bone arm IK in the chest's own frame (x to the character's left, y up, z forward; the character's right shoulder is at -x). The shoulder
// is turned so the upper arm points at the elbow, with its local z axis along the way the forearm bends, and the elbow is then a simple hinge
// about local x: the forearm lies in the plane of shoulder, elbow and hand, like a real arm.
const _S = new THREE.Vector3(), _T = new THREE.Vector3(), _d = new THREE.Vector3(), _E = new THREE.Vector3(), _pv = new THREE.Vector3(), _dU = new THREE.Vector3(), _dF = new THREE.Vector3();
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _M = new THREE.Matrix4(), _Q1 = new THREE.Quaternion(), _Q2 = new THREE.Quaternion(), _pole = new THREE.Vector3();
const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3(), _palmR = new THREE.Vector3(), _palmL = new THREE.Vector3(), _o0 = new THREE.Vector3();
function solveArm(B, joint, shoulder, elbow, target, pole, k) {
  const u = J.uArm, f = J.fArm;
  _S.set(shoulder[0], shoulder[1], shoulder[2]); _d.copy(target).sub(_S); let len = _d.length(); const dir = _d.multiplyScalar(1 / (len || 1));
  len = clamp(len, 0.14, u + f - 0.004);
  const a = (u * u - f * f + len * len) / (2 * len), h = Math.sqrt(Math.max(0, u * u - a * a));
  _pv.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (_pv.lengthSq() < 1e-6) _pv.set(0, -1, 0); _pv.normalize();
  _E.copy(_S).addScaledVector(dir, a).addScaledVector(_pv, h);
  _dU.copy(_E).sub(_S).normalize(); _T.copy(_S).addScaledVector(dir, len); _dF.copy(_T).sub(_E).normalize();
  const cosE = clamp(_dU.dot(_dF), -1, 1), e = Math.acos(cosE);
  _bz.copy(_dF).addScaledVector(_dU, -cosE); if (_bz.lengthSq() < 1e-6) _bz.copy(_pv).negate(); _bz.normalize();
  _by.copy(_dU).negate(); _bx.crossVectors(_by, _bz);
  _M.makeBasis(_bx, _by, _bz); _Q1.setFromRotationMatrix(_M);
  _Q2.setFromAxisAngle(_bx.set(1, 0, 0), -e);
  B[shoulder_name(joint)].quaternion.slerp(_Q1, k); B[elbow].quaternion.slerp(_Q2, k);
}
const shoulder_name = j => 'shoulder' + j;
const ease = x => x * x * (3 - 2 * x), _bQ = new THREE.Quaternion();
// ---- Reloading ----------------------------------------------------------------------------------------------------------------
// A reload worked out step by step, the way it is done (W.reload runs 0..1 over the reload's time, W.kind says which gun):
//   a pistol or a submachine gun: the gun comes in and tips so the magazine well faces the other hand; the empty magazine drops out (weapons.js lets it fall);
//     the left hand goes to the pouch on the belt, brings a full one up, pushes it home and slaps it, then racks the slide (the cocking handle on the SMG);
//   the shotgun: three shells, one at a time, from the belt into the loading port under the gun, then the pump worked;
//   the rocket launcher: the left hand reaches back over the shoulder for a rocket and feeds it into the front of the tube.
// Returns how far the gun is brought in (0..1) and fills R: { tilt (muzzle up, radians), roll, pull (towards the chest), bump (the slap, the rack),
// left (where the left palm goes, in the gun's own frame relative to the right palm, or in the chest's frame when R.leftChest), leftK (0..1 from the grip
// to there), hold ('mag' | 'shell' | 'rocket' | null: what is in the left hand) }.
const sm = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
const RL = { left: new THREE.Vector3(), leftChest: false, leftK: 0, tilt: 0, roll: 0, pull: 0, bump: 0, hold: null };
const POUCH = new THREE.Vector3(0.17, 0.03, 0.07), POUCH_F = new THREE.Vector3(0.09, 0.02, 0.15), BACK = new THREE.Vector3(0.12, 0.66, -0.12);
const _k0 = new THREE.Vector3(), _k1 = new THREE.Vector3();
export function reloadKeys(kind, t, R = RL) {
  const e = Math.min(sm(t, 0, 0.14), 1 - sm(t, 0.9, 1)); R.leftChest = false; R.hold = null; R.bump = 0; R.leftK = 0;
  const seq = (pts) => {                                          // pts: [[time, where (a Vector3 in the gun's frame), chest frame?], ...]: the left hand from point to point
    let a = pts[0], b = pts[0];
    for (let i = 0; i < pts.length - 1; i++) if (t >= pts[i][0]) { a = pts[i]; b = pts[i + 1]; }
    const u = sm(t, a[0], b[0]);
    if (a[2] === b[2]) { R.left.copy(a[1]).lerp(b[1], u); R.leftChest = !!a[2]; }
    else { R.left.copy(u < 0.5 ? a[1] : b[1]); R.leftChest = !!(u < 0.5 ? a[2] : b[2]); }            // (crossing between frames: the IK blends the jump)
  };
  if (kind === 'shotgun') {
    R.tilt = 0.25 * e; R.roll = 0.55 * e; R.pull = 0.08 * e;
    const port = _k0.set(0.0, -0.06, 0.13), pump = _k1.set(0, -0.02, 0.2), ps = [[0.0, pump, false]];
    for (let i = 0; i < 3; i++) { const t0 = 0.06 + i * 0.24; ps.push([t0 + 0.04, pump.clone().setY(-0.05), false], [t0 + 0.1, POUCH, true], [t0 + 0.13, POUCH, true], [t0 + 0.2, port, false], [t0 + 0.24, port, false]); }
    ps.push([0.8, pump, false], [0.86, pump.clone().setZ(0.11), false], [0.93, pump, false], [1, pump, false]);
    seq(ps); R.leftK = 1 - sm(t, 0.95, 1);
    for (let i = 0; i < 3; i++) { const t0 = 0.06 + i * 0.24; if (t > t0 + 0.11 && t < t0 + 0.21) R.hold = 'shell'; }
    R.bump = t > 0.84 && t < 0.9 ? 1 : 0; return e;
  }
  if (kind === 'launcher') {
    R.tilt = -0.45 * e; R.roll = 0.2 * e; R.pull = 0.12 * e;
    seq([[0.0, _k0.set(0, 0, 0.2), false], [0.1, _k0.clone().setY(-0.08), false], [0.32, BACK, true], [0.4, BACK, true], [0.62, _k1.set(0, 0.1, 0.62), false], [0.75, _k1.clone().setZ(0.5), false], [0.86, _k1.clone().setZ(0.5), false], [1, _k0.set(-0.02, 0, 0.2), false]]);
    R.leftK = 1 - sm(t, 0.92, 1); if (t > 0.38 && t < 0.74) R.hold = 'rocket'; return e;
  }
  // A magazine.
  const smg = kind === 'smg', well = smg ? _k0.set(0, -0.16, 0.1) : _k0.set(0, -0.13, -0.035), below = well.clone().add(_k1.set(0, -0.07, smg ? 0 : -0.01));
  const rack = smg ? new THREE.Vector3(-0.05, 0.05, 0.03) : new THREE.Vector3(0, 0.075, 0.02), racked = rack.clone().add(_k1.set(0, 0, smg ? -0.07 : -0.065));
  const grip = smg ? new THREE.Vector3(0, -0.03, 0.17) : new THREE.Vector3(-0.03, -0.02, 0.0);
  R.tilt = (smg ? 0.3 : 0.4) * e; R.roll = (smg ? 0.5 : 0.65) * e; R.pull = (smg ? 0.1 : 0.14) * e;
  seq([[0.0, grip, false], [0.1, grip.clone().add(_k1.set(-0.06, -0.06, 0)), false], [0.3, POUCH_F.clone().lerp(POUCH, smg ? 0.3 : 1), true], [0.38, POUCH_F.clone().lerp(POUCH, smg ? 0.3 : 1), true],
    [0.58, below, false], [0.66, well, false], [0.72, well, false], [0.77, rack, false], [0.84, racked, false], [0.88, racked, false], [1, grip, false]]);
  R.leftK = 1 - sm(t, 0.94, 1); if (t > 0.34 && t < 0.67) R.hold = 'mag';
  R.bump = t > 0.66 && t < 0.71 ? 0.6 : t > 0.82 && t < 0.87 ? 1 : 0;
  return e;
}

// ---- Drawing and putting away -------------------------------------------------------------------------------------------------------------------
// With W.holster ('hip': a pistol or a knife at the right hip; 'back': a long gun slung across the back), W.draw runs evenly 0..1 over the draw: the right
// hand goes down to the holster (or up over the right shoulder) and takes hold (to about 0.35), pulls the gun out (muzzle down, or up), and brings it up
// and round to the ready (or the aim) by 1, the left hand coming across to it at the end. Putting it away runs the same backwards.
export const HOLSTER = { hip: new THREE.Vector3(-0.215, -0.05, 0.03), back: new THREE.Vector3(-0.13, 0.6, -0.17) };
const GRAB = 0.35;
export function drawWeight(W) { return W.holster ? ease(clamp(W.draw / 0.22, 0, 1)) : W.draw; }
function drawPath(W) { return W.holster && W.draw < 0.999 ? W.draw : 1; }
// W: { draw, aimK, pitch (up +), recoil, reload (0..1), kind, cfg: { rx, ry, rz (right palm: to the right, up, forward, in the aim frame), lx, ly, lz (left palm, from the right one), one }, out: filled in }
function aimArms(B, W, k) {
  const cfg = W.cfg, rel = W.reload > 0 && W.kind && W.kind !== 'knife' ? reloadKeys(W.kind, W.reload) : 0, R = RL, low = (1 - W.aimK) * (1 - rel);
  const dp = drawPath(W), hol = dp < 1 ? HOLSTER[W.holster] || HOLSTER.hip : null, out = hol ? sm(dp, GRAB, 1) : 1, back = W.holster === 'back';
  // The gun's direction: aimed along the crosshair, or (ready, not aimed) angled down across the belt; reloading, brought in and tipped.
  const pAim = W.pitch + W.recoil * 0.05, pLow = -0.5, pRel = -0.15 + (rel ? R.tilt : 0);
  _Q1.setFromAxisAngle(_bx.set(1, 0, 0), -pAim); _Q2.setFromAxisAngle(_bx.set(1, 0, 0), -pLow);
  _Q1.slerp(_Q2, low);
  if (rel) { _Q2.setFromAxisAngle(_bx.set(1, 0, 0), -pRel).multiply(_bQ.setFromAxisAngle(_by.set(0, 1, 0), 0.25 * rel)).multiply(_bQ.setFromAxisAngle(_bz.set(0, 0, 1), -R.roll)); _Q1.slerp(_Q2, rel); }
  _right.set(-1, 0, 0).applyQuaternion(_Q1); _up.set(0, 1, 0).applyQuaternion(_Q1); _fwd.set(0, 0, 1).applyQuaternion(_Q1);
  // Where the right palm goes: aimed, out in front of the chest; ready, low in front of the belt.
  _o0.set(0, J.shoulderY - 0.02, 0);
  _palmR.copy(_o0).addScaledVector(_right, cfg.rx).addScaledVector(_up, cfg.ry).addScaledVector(_fwd, cfg.rz - W.recoil * (cfg.kick ?? 0.05));
  if (low > 0.001) { _palmL.set(-cfg.rx * 0.6, cfg.lowY ?? 0.2, cfg.lowZ ?? 0.3); _palmR.lerp(_palmL, low); }
  if (rel) { _palmL.set(-0.06, J.shoulderY - 0.17 + R.bump * 0.015, 0.3 - R.pull); _palmR.lerp(_palmL, rel); }
  let kL = 1;
  if (hol) {
    // Out of the holster: from the hip (muzzle down) or the back (muzzle up), forward and up round an arc to where it is held.
    _Q2.setFromAxisAngle(_bx.set(1, 0, 0), back ? -1.25 : 1.45).premultiply(_bQ.setFromAxisAngle(_by.set(0, 1, 0), back ? -0.5 : 0.15)); _Q1.slerp(_Q2, 1 - sm(dp, GRAB + 0.05, 0.85));
    _right.set(-1, 0, 0).applyQuaternion(_Q1); _up.set(0, 1, 0).applyQuaternion(_Q1); _fwd.set(0, 0, 1).applyQuaternion(_Q1);
    _palmL.copy(hol).lerp(_palmR, out); _palmL.z += Math.sin(Math.PI * out) * (back ? 0.12 : 0.16); _palmL.y += Math.sin(Math.PI * out) * (back ? 0.06 : 0.02);
    _palmR.copy(_palmL); kL = sm(dp, 0.62, 1);
  }
  _palmL.copy(_palmR).addScaledVector(_right, cfg.lx).addScaledVector(_up, cfg.ly).addScaledVector(_fwd, cfg.lz);
  if (rel && R.leftK > 0.001) {                                                                     // the left hand off doing the reload
    if (R.leftChest) _o0.copy(R.left); else _o0.copy(_palmR).addScaledVector(_right, R.left.x).addScaledVector(_up, R.left.y).addScaledVector(_fwd, R.left.z);
    _palmL.lerp(_o0, R.leftK);
  }
  if (W.radio > 0.01) { _o0.set(0.14, 0.6, 0.1); _palmL.lerp(_o0, W.radio); }                       // the left hand up to the radio on the shoulder
  if (W.out) { W.out.palm.copy(_palmR); W.out.q.copy(_Q1); W.out.palmL.copy(_palmL); }
  // The character's right arm is the stick figure's 'L' joint (it stands at -x); its left arm is 'R'.
  _T.copy(_palmR).addScaledVector(_fwd, -0.075); _pole.set(-0.5, -1, -0.15);
  solveArm(B, 'L', [-J.shoulderX, J.shoulderY, 0], 'elbowL', _T, _pole, k);
  if (!cfg.one && kL > 0.001) { _T.copy(_palmL).addScaledVector(_fwd, -0.07); _pole.set(0.5, -1, -0.15); solveArm(B, 'R', [J.shoulderX, J.shoulderY, 0], 'elbowR', _T, _pole, k * kL); }
  B.wristL.rotation.set(-0.1 - W.recoil * (cfg.kick ?? 0.05) * 2.2, 0, 0); B.wristR.rotation.set(-0.1, 0, 0);      // (the gun hand's wrist flips up with the shot)
}

// ---- Animation -----------------------------------------------------------------------------------------------------
// a: { phase (radians, advances with distance walked), speed (m/s), run (0 walking .. 1 sprinting), crouch (0..1), air (-1 rising .. 1 falling; 0 on the ground),
//      t (seconds, for the idle motion), turn (turning rate, for the lean), down (0..1: knocked flat), look (head yaw) }
const sw = (b, s) => { b.rotation.x = -s; };                      // swing a limb forward by s
export function animate(B, a) {
  const { phase: f = 0, speed = 0, run = 0, crouch = 0, air = 0, t = 0, turn = 0, down = 0, look = 0 } = a;
  const w = clamp(speed / 1.1, 0, 1) * (1 - Math.abs(air));                     // how much of a stride there is
  const A = lerp(0.46, 0.92, run), K = lerp(0.9, 1.65, run), armA = lerp(0.5, 1.05, run), lean = w * lerp(0.04, 0.3, run) + crouch * 0.28;
  const sL = Math.sin(f) * A * w, sR = Math.sin(f + Math.PI) * A * w;
  const flex = (psi) => w * (lerp(0.16, 0.42, run) + K * Math.pow(Math.max(0, Math.cos(psi + 0.25)), 1.3));
  const breathe = Math.sin(t * 1.9) * 0.5 + 0.5, idle = 1 - w;
  // Root and hips: the body rises over each planted foot and drops between steps; crouching lowers it.
  const bob = (Math.cos(2 * f) * lerp(0.016, 0.05, run)) * w;
  B.hips.position.y = J.hipY + bob - crouch * 0.34 + Math.sin(t * 1.9) * 0.002 * idle;
  B.hips.rotation.set(lean * 0.35, Math.sin(f) * 0.12 * w * lerp(1, 1.5, run), Math.sin(f) * 0.04 * w + Math.sin(t * 0.43) * 0.015 * idle);
  B.torso.rotation.set(lean * 0.65 + 0.012 * breathe * idle + crouch * 0.1, -Math.sin(f) * 0.17 * w * lerp(1, 1.8, run) + turn * 0.18, -Math.sin(f) * 0.03 * w + turn * -0.07);
  B.torso.scale.set(1 + 0.006 * breathe * idle, 1, 1 + 0.012 * breathe * idle);
  B.head.rotation.set(-lean * 0.55 + Math.sin(t * 0.7) * 0.025 * idle, look - B.torso.rotation.y * 0.7 + Math.sin(t * 0.31) * 0.2 * idle * (1 - crouch), -B.torso.rotation.z * 0.6);
  // A weapon in hand: the chest turns to where the gun points, the head looks along it (the arms follow below).
  // (Drawn from a holster (W.holster): the arm goes for it straight away, so its weight rises much faster than the draw; aimArms makes the path.)
  const W = a.weapon, wk = W ? drawWeight(W) * (1 - Math.abs(air) * 0.85) * (1 - down) : 0;
  if (wk > 0.001) {
    B.torso.rotation.y = lerp(B.torso.rotation.y, W.twist - B.hips.rotation.y, wk * W.aimK);
    B.torso.rotation.x += (-W.pitch * 0.38 - 0.03) * wk - W.recoil * (W.cfg.kick ?? 0.05) * 0.9 * wk;      // (each shot jolts the shoulders back a little)
    B.torso.rotation.z += W.recoil * (W.cfg.kick ?? 0.05) * 0.35 * wk;
    B.head.rotation.y = lerp(B.head.rotation.y, look, wk * 0.8); B.head.rotation.x = lerp(B.head.rotation.x, -W.pitch * 0.55 + 0.02, wk);
  }
  // Legs. (Crouching folds both: the thighs forward and the knees back by about the same, so the feet stay under the hips.)
  const c = crouch;
  const kL = flex(f) + c * 1.75, kR = flex(f + Math.PI) + c * 1.75;
  sw(B.hipJL, sL + c * 0.88); sw(B.hipJR, sR + c * 0.88); B.kneeL.rotation.x = kL; B.kneeR.rotation.x = kR;
  B.hipJL.rotation.z = -0.02 - crouch * 0.07; B.hipJR.rotation.z = 0.02 + crouch * 0.07;
  B.ankleL.rotation.x = (sL + c * 0.88 - kL) * 0.9; B.ankleR.rotation.x = (sR + c * 0.88 - kR) * 0.9;     // keeps each foot roughly level with the ground
  // Arms swing against the legs; the elbows bend more the faster it goes.
  const e0 = 0.1 + lerp(0.22, 1.35, run) * w, eL = e0 + 0.35 * w * Math.max(0, -Math.sin(f)) * run, eR = e0 + 0.35 * w * Math.max(0, Math.sin(f)) * run;
  const hang = 0.05 + 0.02 * breathe * idle;
  sw(B.shoulderL, -Math.sin(f) * armA * w + Math.sin(t * 1.3) * 0.03 * idle - crouch * 0.25); sw(B.shoulderR, Math.sin(f) * armA * w - Math.sin(t * 1.3) * 0.03 * idle - crouch * 0.25);
  B.shoulderL.rotation.z = -hang - 0.04 * w; B.shoulderR.rotation.z = hang + 0.04 * w;
  B.elbowL.rotation.x = -eL; B.elbowR.rotation.x = -eR; B.elbowL.rotation.z = 0.06 * w; B.elbowR.rotation.z = -0.06 * w;
  B.wristL.rotation.x = -0.1; B.wristR.rotation.x = -0.1;
  if (wk > 0.001) aimArms(B, W, wk);
  if (a.melee && !down && Math.abs(air) < 0.5) blowPose(B, a.melee, W && wk > 0.001 ? W : null);
  if (a.hands > 0.001 && !down) {                                                                              // hands up (someone being held up)
    const h = a.hands;
    B.shoulderL.rotation.x = lerp(B.shoulderL.rotation.x, -2.65, h); B.shoulderR.rotation.x = lerp(B.shoulderR.rotation.x, -2.65, h);
    B.shoulderL.rotation.z = lerp(B.shoulderL.rotation.z, -0.28, h); B.shoulderR.rotation.z = lerp(B.shoulderR.rotation.z, 0.28, h);
    B.elbowL.rotation.x = lerp(B.elbowL.rotation.x, -0.5, h); B.elbowR.rotation.x = lerp(B.elbowR.rotation.x, -0.5, h);
    // Frightened: the hands shake (two quick wobbles that do not line up, so it never looks like a loop) and the breathing is fast and shallow.
    const tr = h * (0.03 * Math.sin(t * 23.0) + 0.02 * Math.sin(t * 31.7 + 1.3)), br = h * 0.022 * Math.sin(t * 8.5);
    B.shoulderL.rotation.x += tr; B.shoulderR.rotation.x -= tr * 0.8; B.elbowL.rotation.x += tr * 1.4; B.elbowR.rotation.x -= tr * 1.1;
    B.torso.rotation.x += br; B.head.rotation.x -= br * 0.6;
  }
  if (a.captor > 0.001 && !down) captorPose(B, W && wk > 0.001 ? W : null, a.captor);              // holding a hostage (heist.js)
  if (a.captive > 0.001 && !down) captivePose(B, a.captive, t);                                    // being held
  // In the air: a stride held in the legs, the arms thrown up; falling spreads them.
  if (air) {
    const k = Math.abs(air), up = air < 0 ? 1 : 0.6;
    sw(B.hipJL, lerp(B.hipJL.rotation.x * -1, 0.62, k)); sw(B.hipJR, lerp(B.hipJR.rotation.x * -1, -0.18, k)); B.kneeL.rotation.x = lerp(B.kneeL.rotation.x, 1.0, k); B.kneeR.rotation.x = lerp(B.kneeR.rotation.x, 0.5, k);
    sw(B.shoulderL, lerp(B.shoulderL.rotation.x * -1, 1.2 * up, k)); sw(B.shoulderR, lerp(B.shoulderR.rotation.x * -1, 1.0 * up, k));
    B.shoulderL.rotation.z = lerp(B.shoulderL.rotation.z, -0.5, k); B.shoulderR.rotation.z = lerp(B.shoulderR.rotation.z, 0.5, k);
    B.elbowL.rotation.x = lerp(B.elbowL.rotation.x, -0.5, k); B.elbowR.rotation.x = lerp(B.elbowR.rotation.x, -0.5, k);
  }
  // Knocked flat: the whole body tips back about the feet (the walker lifts it a little so it lies on the ground), limbs flopping out.
  B.root.rotation.x = -down * 1.5;
  if (down) {
    B.shoulderL.rotation.z = lerp(B.shoulderL.rotation.z, -0.9, down); B.shoulderR.rotation.z = lerp(B.shoulderR.rotation.z, 0.9, down);
    B.hipJL.rotation.z = lerp(B.hipJL.rotation.z, -0.22, down); B.hipJR.rotation.z = lerp(B.hipJR.rotation.z, 0.26, down);
    B.kneeL.rotation.x = lerp(B.kneeL.rotation.x, 0.5, down); B.kneeR.rotation.x = lerp(B.kneeR.rotation.x, 0.15, down);
  }
}

// ---- Blows ---------------------------------------------------------------------------------------------------------------------
// M: { kind: 'jab' | 'cross' | 'kick' | 'slash' | 'stab', k (0..1 through the blow), hit (where in it the blow lands), hand: 'left' | 'right' | null, blade }.
// A punch winds the fist back, throws it at the end of the arm with the chest turning into it, and brings it home to a guard by the chin; the
// other fist stays up. A kick lifts the knee, snaps the leg out at the moment of the hit and leans the body back against it. A slash swings the knife
// across from high on the right; a stab pulls it back to the hip and drives it forward. W (when a weapon is in hand) is told where the palm is.
const _bp = new THREE.Vector3(), _bo = new THREE.Vector3(), _bpoleS = new THREE.Vector3(), _bpoleO = new THREE.Vector3(), _be = new THREE.Euler();
const seg = (k, a, b) => clamp((k - a) / (b - a), 0, 1);
const toward = (v, arr, t) => v.set(lerp(v.x, arr[0], t), lerp(v.y, arr[1], t), lerp(v.z, arr[2], t));
function armTo(B, side, target, pole, k) {                                            // side 'L' is the character's right arm
  solveArm(B, side, [side === 'L' ? -J.shoulderX : J.shoulderX, J.shoulderY, 0], 'elbow' + side, target, pole, k);
  B['wrist' + side].rotation.set(-0.1, 0, 0);
}
export function blowPose(B, M, W) {
  const k = M.k, h = M.hit, env = ease(Math.min(seg(k, 0, 0.1), 1 - seg(k, 0.86, 1)));
  if (env <= 0.001) return;
  if (M.kind === 'kick') {
    const chamber = ease(seg(k, 0, h * 0.82)), snap = ease(seg(k, h * 0.82, h)), back = ease(seg(k, h + 0.1, 0.96));
    const thigh = (1.15 * chamber + 0.45 * snap) * (1 - back), knee = (1.9 * chamber * (1 - snap) + 0.1 * snap) * (1 - back);
    const lean = (0.22 * chamber + 0.2 * snap) * (1 - back);
    B.hipJL.rotation.x = -thigh; B.kneeL.rotation.x = knee; B.ankleL.rotation.x = (thigh - knee) * 0.9; B.hipJL.rotation.z = -0.05 - 0.14 * snap * (1 - back);
    B.hipJR.rotation.x = 0.06 * env; B.kneeR.rotation.x = 0.28 * env; B.ankleR.rotation.x = -0.2 * env; B.hipJR.rotation.z = 0.02;
    B.hips.position.y -= 0.05 * env; B.hips.rotation.x -= lean * 0.5; B.torso.rotation.x -= lean * 0.55; B.hips.rotation.y += 0.25 * snap * (1 - back);
    B.shoulderL.rotation.x = 0.35 * env; B.shoulderR.rotation.x = -0.5 * env;                                    // arms out for balance
    B.shoulderL.rotation.z = lerp(B.shoulderL.rotation.z, -0.75, env); B.shoulderR.rotation.z = lerp(B.shoulderR.rotation.z, 0.8, env);
    B.elbowL.rotation.x = lerp(B.elbowL.rotation.x, -0.5, env); B.elbowR.rotation.x = lerp(B.elbowR.rotation.x, -0.6, env);
    return;
  }
  const right = M.hand !== 'left', sk = right ? 'L' : 'R', ok = right ? 'R' : 'L', s = right ? -1 : 1;
  const guard = [s * 0.1, 0.5, 0.26], oguard = [-s * 0.1, 0.5, 0.26];
  _bpoleS.set(s * 0.5, -1, -0.15); _bpoleO.set(-s * 0.5, -1, -0.15);
  _bp.set(guard[0], guard[1], guard[2]);
  let wind, thrust, back, reach, cock;
  if (!M.blade) {
    const cross = M.kind === 'cross';
    wind = ease(seg(k, 0, h * 0.55)); thrust = ease(seg(k, h * 0.55, h)); back = ease(seg(k, h + 0.1, 0.96));
    toward(_bp, [s * 0.2, 0.42, 0.04], wind); toward(_bp, [s * 0.05, 0.48, cross ? 0.53 : 0.5], thrust); toward(_bp, guard, back);
    reach = thrust * (1 - back); cock = wind * (1 - thrust);
    const tw = (right ? 1 : -1) * (cross ? 0.5 : 0.24);
    B.torso.rotation.y += tw * (reach - 0.3 * cock) * env; B.hips.rotation.y += tw * 0.45 * (reach - 0.3 * cock) * env; B.torso.rotation.x += 0.1 * reach * env;
    B['hipJ' + ok].rotation.x += -0.22 * env;                                                              // a step in with the foot on the other side
    armTo(B, sk, _bp, _bpoleS, env);
    _bo.set(oguard[0], oguard[1], oguard[2]); _bo.x += -s * 0.04 * Math.sin(k * 6.28); armTo(B, ok, _bo, _bpoleO, env * 0.9);
    return;
  }
  // The knife is in the right hand.
  const stab = M.kind === 'stab';
  wind = ease(seg(k, 0, h * 0.62)); thrust = ease(seg(k, h * 0.62, h + 0.05)); back = ease(seg(k, h + 0.12, 0.96));
  toward(_bp, stab ? [-0.12, 0.4, 0.1] : [-0.3, 0.64, 0.22], wind); toward(_bp, stab ? [-0.05, 0.47, 0.56] : [0.22, 0.3, 0.42], thrust); toward(_bp, guard, back);
  reach = thrust * (1 - back); cock = wind * (1 - thrust);
  B.torso.rotation.y += (stab ? 0.18 * (reach - 0.5 * cock) : 0.42 * (reach * 1.2 - 0.8 * cock)) * env; B.torso.rotation.x += 0.12 * reach * env;
  B.hipJR.rotation.x += -0.2 * env;
  armTo(B, sk, _bp, _bpoleS, env);
  if (W) {                                                                                                   // the blade lies along the palm's direction: swept across, or driven straight
    _be.set(stab ? lerp(-0.5, -0.05, thrust) : lerp(-0.9, 0.1, thrust), stab ? 0 : lerp(-0.75, 0.8, thrust), stab ? 0 : lerp(0.5, -0.4, thrust));
    W.out.palm.lerp(_bp, env); W.out.q.slerp(_bQ.setFromEuler(_be), env);
  }
  _bo.set(-s * 0.16, 0.46, 0.2); armTo(B, ok, _bo, _bpoleO, env * 0.8);
}

// ---- A hostage ---------------------------------------------------------------------------------------------------------
// Holding one (k 0..1, the grab blending in): the hostage stands just in front (heist.js puts them 0.36 m ahead), the left arm round them, across their
// chest to the far shoulder, pulling them back; the gun hand, unless it is aimed, holds the muzzle to the side of their head (W.out is set so the gun
// goes there: placeGun). Aimed, the gun arm aims as usual, over the hostage's shoulder, one-handed.
const _cq = new THREE.Quaternion(), _cd = new THREE.Vector3(), _cz = new THREE.Vector3(0, 0, 1), _ct = new THREE.Vector3();
export function captorPose(B, W, k) {
  handTo(B, 'R', -0.12, 0.38, 0.4, 1, -0.4, 0, false, k); B.wristR.rotation.set(0.1 * k, 0, 0.5 * k);
  B.torso.rotation.x -= 0.04 * k;                                                                 // (leaning back a little, taking the weight)
  if (!W) { handTo(B, 'L', -0.2, 0.42, 0.3, 0.6, -1, -0.2, false, k * 0.7); return; }         // (no gun: the other hand on them too)
  const low = (1 - W.aimK) * (1 - (W.reload > 0 ? 1 : 0)) * k; if (low <= 0.001) return;
  // The palm beside their head, the muzzle at their temple: worked out in the hips' frame, then put in the chest's (where the gun is placed from).
  _cd.set(0.85, 0.4, 0.38).normalize(); _cq.setFromUnitVectors(_cz, _cd); _bQ.copy(B.torso.quaternion).invert(); _cq.premultiply(_bQ);
  _ct.set(-0.27, 0.6, 0.29).applyQuaternion(_bQ);
  W.out.palm.lerp(_ct, low); W.out.q.slerp(_cq, low);
  _T.copy(_ct).addScaledVector(_cd.applyQuaternion(_bQ), -0.075); _pole.set(-1, -0.6, -0.3);
  solveArm(B, 'L', [-J.shoulderX, J.shoulderY, 0], 'elbowL', _T, _pole, low);
  B.wristL.rotation.set(0, 0, 0);
  B.head.rotation.y = lerp(B.head.rotation.y, 0.15, low); B.head.rotation.x = lerp(B.head.rotation.x, 0.08, low);   // (looking past them)
}
// Held (k 0..1): hands up beside the head, open, shaking; the chin up and the head turned away from the gun; leaning back against whoever has them.
export function captivePose(B, k, t) {
  const sh = Math.sin(t * 23) * 0.012 + Math.sin(t * 31 + 1) * 0.008;
  handTo(B, 'L', -0.3, 0.78 + sh, 0.12, 0.6, -1, -0.3, false, k); handTo(B, 'R', 0.3, 0.78 - sh, 0.12, 0.6, -1, -0.3, false, k);
  B.wristL.rotation.set(0.5 * k, 0, 0); B.wristR.rotation.set(0.5 * k, 0, 0);
  B.torso.rotation.x -= 0.08 * k; B.head.rotation.x -= 0.16 * k; B.head.rotation.y += 0.28 * k; B.head.rotation.z += 0.1 * k + sh * k;
}

// ---- Sitting at the wheel ------------------------------------------------------------------------------------------
// The rig's origin is put at the hip point of the seat (the car's body carries it). o: { t, steer (-1..1, left of the car is +), gas, brake, look (head yaw),
// gripR, gripL (where the character's right and left hands go, in the torso's own frame; null leaves the arms down) }.
export function seatedPose(B, o) {
  const { t = 0, steer = 0, gas = 0, brake = 0, look = 0 } = o, breathe = Math.sin(t * 1.9) * 0.5 + 0.5;
  B.hips.position.set(0, 0, 0); B.hips.rotation.set(0, 0, 0);
  B.torso.rotation.set(-0.1 + 0.012 * breathe, -steer * 0.14, steer * 0.05); B.torso.scale.set(1 + 0.006 * breathe, 1, 1 + 0.012 * breathe);
  B.head.rotation.set(0.12 + Math.sin(t * 0.7) * 0.015, look - B.torso.rotation.y * 0.7, -B.torso.rotation.z * 0.6);
  // Legs: the thighs forward (a little below level) and a little apart, the shins nearly down, the feet on the pedals (the right foot works the throttle and the brake).
  const th = 1.3, kn = 1.0, shin = th - kn;
  sw(B.hipJL, th + 0.02); sw(B.hipJR, th - 0.02); B.kneeL.rotation.x = kn; B.kneeR.rotation.x = kn + 0.08;
  B.hipJL.rotation.z = -0.09; B.hipJR.rotation.z = 0.09;
  B.ankleL.rotation.x = shin + 0.42 + gas * 0.2 - brake * 0.12; B.ankleR.rotation.x = shin + 0.3;
  B.ankleL.rotation.z = 0.05; B.ankleR.rotation.z = -0.05;
  // Arms: the hands on the wheel.
  B.shoulderL.rotation.set(0, 0, 0); B.shoulderR.rotation.set(0, 0, 0);
  if (o.gripR) { _pole.set(-0.6, -1, 0.1); solveArm(B, 'L', [-J.shoulderX, J.shoulderY, 0], 'elbowL', o.gripR, _pole, 1); }
  else { sw(B.shoulderL, 0.5); B.elbowL.rotation.x = -0.9; }
  if (o.gripL) { _pole.set(0.6, -1, 0.1); solveArm(B, 'R', [J.shoulderX, J.shoulderY, 0], 'elbowR', o.gripL, _pole, 1); }
  else { sw(B.shoulderR, 0.5); B.elbowR.rotation.x = -0.9; }
  B.wristL.rotation.set(-0.15, 0, 0); B.wristR.rotation.set(-0.15, 0, 0);
  B.root.rotation.set(0, 0, 0);
  // Astride a motorbike or a jet ski: leaning forward to the bars, knees in against the tank, feet back on the pegs.
  if (o.bike) {
    B.torso.rotation.x = 0.42 + 0.01 * breathe; B.head.rotation.x = -0.32;
    footTo(B, 'L', 0.06, -0.5, 0.2, 0.2); footTo(B, 'R', 0.06, -0.5, 0.2, 0.2);
    if (o.gripR) { _pole.set(-0.6, -1, 0.1); solveArm(B, 'L', [-J.shoulderX, J.shoulderY, 0], 'elbowL', o.gripR, _pole, 1); }
    if (o.gripL) { _pole.set(0.6, -1, 0.1); solveArm(B, 'R', [J.shoulderX, J.shoulderY, 0], 'elbowR', o.gripL, _pole, 1); }
  }
}

// ---- On a machine, on a seat: exercises and sitting ------------------------------------------------------------------------
// The whole stick figure is set for one moment of an exercise (or for sitting), and the walker then shifts or tips the figure as a whole (ex.dy up,
// ex.dz forward, ex.pitch tipped back to lie down). ex: { kind, p (where in a repetition, 0..1, running on), t (seconds), seat (height of the seat, or
// of what is held: a bar), legs (set here: 1 the legs come from this pose, 0 from the walk cycle underneath) }.
// Targets for the hands and feet are given in the hips' frame: x to the figure's left, y up, z forward (the hips stand at the origin).
const _hv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _pl = new THREE.Vector3();
function handTo(B, side, x, y, z, px = 0, py = -1, pz = -0.2, torsoFrame = false, k = 1) {          // side 'L' is the character's right arm (at -x)
  _hv.set(x, y, z);
  if (!torsoFrame) { _hv.y -= 0.02; _tq.copy(B.torso.quaternion).invert(); _hv.applyQuaternion(_tq); }
  _pl.set(side === 'L' ? -Math.abs(px) - 0.4 : Math.abs(px) + 0.4, py, pz);
  solveArm(B, side, [side === 'L' ? -J.shoulderX : J.shoulderX, J.shoulderY, 0], 'elbow' + side, _hv, _pl, k);
  if (k >= 0.999) B['wrist' + side].rotation.set(-0.1, 0, 0);
}

// ---- A phone in hand (peds.js): filming something (held up in front of the face in both hands), on a call (at the right ear), or texting (low in
// front, the head down). Over whatever the arms were doing; k blends it in.
export function phonePose(B, mode, k = 1) {
  if (k <= 0.001) return;
  if (mode === 3) { handTo(B, 'L', -0.07, 0.55, 0.3, 0.3, -1, -0.2, false, k); handTo(B, 'R', 0.07, 0.55, 0.3, 0.3, -1, -0.2, false, k); B.head.rotation.x += -0.05 * k; }
  else if (mode === 1) { handTo(B, 'L', -0.11, 0.64, 0.04, 0.5, -1, 0.2, false, k); B.head.rotation.z += 0.12 * k; }
  else if (mode === 2) { handTo(B, 'L', -0.05, 0.3, 0.26, 0.3, -1, -0.2, false, k); handTo(B, 'R', 0.05, 0.3, 0.26, 0.3, -1, -0.2, false, k); B.head.rotation.x += 0.45 * k; }
}

// ---- Getting out: of a car, a helicopter or a plane, off the motorbike -----------------------------------------------------------------------
// The whole stick figure for one moment of climbing out (walker.js moves the figure as a whole: round to face the door, then up and out over the feet).
// e: { kind ('car' | 'bike' | 'heli' | 'plane'), a (0..1: turned to the door, the legs swung out over the sill and the feet put down; on the bike, the
// left foot put down on the ground), u (0..1: stood up; on the bike, the right leg brought up and back over the seat), hy (the hips' height above where
// the feet will stand, seated), fz (how far out in front of the hips the feet are put down), t }
export function getOutPose(B, e) {
  const a = e.a, u = e.u, eu = ease(u), t = e.t || 0, breathe = Math.sin(t * 1.9) * 0.01;
  B.root.rotation.set(0, 0, 0); B.hips.rotation.set(0, 0, 0); B.torso.scale.set(1, 1, 1); B.torso.rotation.set(0, 0, 0); B.head.rotation.set(0, 0, 0);
  for (const n of ['L', 'R']) for (const j of ['hipJ', 'knee', 'ankle', 'shoulder', 'elbow', 'wrist']) B[j + n].rotation.set(0, 0, 0);
  const hy = lerp(e.hy, J.hipY, eu), gy = -hy + 0.09; B.hips.position.set(0, hy, 0);
  if (e.kind === 'bike') {
    // The left foot (the stick figure's 'R' leg) comes off its peg and down to the ground beside the bike; the right leg (the stick 'L') stays on its
    // peg, then lifts up and back over the seat (the knee bent, the foot kept high) as the hips come across onto the left foot, and comes down beside it.
    const v = sm(u, 0.05, 0.9), up = Math.sin(Math.PI * v);
    const lz = lerp(0.06, 0.04, a), ly = lerp(-0.5, -e.hy + 0.09, a) + Math.sin(Math.PI * a) * 0.06;
    footTo(B, 'R', lz, u > 0 ? gy : ly, lerp(lerp(0.2, 0.34, a), 0.05, eu));
    footTo(B, 'L', lerp(0.06, 0.02, v) - up * 0.34, lerp(-0.5, gy, v) + up * 0.42, lerp(0.2, 0.05, v) + up * 0.1, up * 0.4);
    B.torso.rotation.set(0.42 * (1 - eu) + 0.22 * up + breathe, 0, -0.12 * a * (1 - eu)); B.head.rotation.set(-0.32 * (1 - eu) - 0.1 * up, 0, 0.1 * a * (1 - eu));
    // The hands: on the bars, then let go as the leg comes over (the left one last).
    for (const [s, k0] of [['L', 0.55], ['R', 0.85]]) { const off = sm(u, k0 - 0.4, k0); sw(B['shoulder' + s], lerp(0.75, 0.08, off)); B['elbow' + s].rotation.x = -lerp(0.55, 0.2, off); B['shoulder' + s].rotation.z = (s === 'L' ? -1 : 1) * 0.08; }
    return;
  }
  // Seated: the feet on the pedals (or the floor), ahead and a little up; swung round, out over the sill and down on the ground (one after the other);
  // then they stay where they are put as the hips come up and forward over them.
  const pedZ = 0.5, pedY = -0.3;
  const fz = lerp(e.fz, 0.04, eu);
  for (const [s, a0, a1, dz] of [['R', 0, 0.7, 0], ['L', 0.3, 1, 0.04]]) {
    const k = sm(a, a0, a1), lift = Math.sin(Math.PI * k) * 0.14;
    const z = u > 0 ? fz + dz * (1 - eu) : lerp(pedZ, e.fz + dz, k), y = u > 0 ? gy : lerp(pedY, -e.hy + 0.09, k) + lift;
    footTo(B, s, z, y, 0.07);
  }
  // The body: leaning forward to get the weight over the feet, and up.
  const push = Math.sin(Math.PI * Math.min(1, eu * 1.15));
  B.torso.rotation.set(-0.08 * (1 - eu) + 0.62 * push + breathe, 0, 0); B.head.rotation.set(0.1 * (1 - eu) - 0.45 * push, 0, 0);
  // The hands: off the wheel onto the thighs as the legs swing out, then pushing down on them to stand, then hanging.
  for (const s of ['L', 'R']) { sw(B['shoulder' + s], lerp(0.5, 0.3, a) * (1 - eu) + 0.06); B['elbow' + s].rotation.x = -lerp(0.9, 0.35, a) * (1 - eu) - 0.12; B['shoulder' + s].rotation.z = (s === 'L' ? -1 : 1) * 0.06; }
  const kh = sm(a, 0.35, 1) * (1 - sm(u, 0.45, 0.85));
  if (kh > 0.01) for (const s of ['L', 'R']) {
    const th = -B['hipJ' + s].rotation.x, x = (s === 'L' ? -1 : 1) * (J.hipX + 0.03);
    handTo(B, s, x, -Math.cos(th) * J.thigh * 0.8 + 0.06, Math.sin(th) * J.thigh * 0.8 - 0.02, 0.3, -1, 0.2, false, kh);
  }
}
function footTo(B, side, z, y, spread = 0, toe = 0) {                                        // the ankle to (z, y) in the leg's plane; the knee forward, the foot level
  const L1 = J.thigh, L2 = J.shin, fy = y + 0.02, d = clamp(Math.hypot(z, fy), 0.12, L1 + L2 - 0.002);
  const b = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), a = Math.atan2(z, -fy) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  sw(B['hipJ' + side], a); B['knee' + side].rotation.x = b; B['ankle' + side].rotation.x = a - b + toe; B['hipJ' + side].rotation.z = (side === 'L' ? -1 : 1) * spread;
}
const rep = p => 0.5 - 0.5 * Math.cos(p * Math.PI * 2);                                    // 0 at the start of a repetition, 1 at its hardest point, 0 again
export function exercisePose(B, ex) {
  const p = ex.p || 0, s = rep(p), t = ex.t || 0, seat = ex.seat ?? 0.55, k = ex.kind;
  ex.dy = 0; ex.dz = 0; ex.pitch = 0; ex.legs = 1;
  B.root.rotation.set(0, 0, 0); B.hips.position.set(0, J.hipY, 0); B.hips.rotation.set(0, 0, 0); B.torso.rotation.set(0, 0, 0); B.head.rotation.set(0, 0, 0);
  for (const n of ['L', 'R']) { B['hipJ' + n].rotation.set(0, 0, 0); B['knee' + n].rotation.set(0, 0, 0); B['ankle' + n].rotation.set(0, 0, 0); B['shoulder' + n].rotation.set(0, 0, 0); B['elbow' + n].rotation.set(0, 0, 0); B['wrist' + n].rotation.set(0, 0, 0); }
  const sitAt = (hy, lean, fz = 0.42) => { B.hips.position.y = hy; B.torso.rotation.x = lean; footTo(B, 'L', fz, -hy + 0.09, 0.08); footTo(B, 'R', fz, -hy + 0.09, 0.08); };
  const both = (x, y, z, px, py, pz, tf) => { handTo(B, 'L', -x, y, z, px, py, pz, tf); handTo(B, 'R', x, y, z, px, py, pz, tf); };
  const breathe = Math.sin(t * 1.9) * 0.012;
  switch (k) {
    // Sitting: on a chair or a sofa (hands on the thighs), at a desk (hands on it), in a pew or a cinema seat (hands in the lap).
    case 'sit': case 'desk': case 'sofa': {
      const hy = seat + 0.1; sitAt(hy, k === 'sofa' ? -0.28 : -0.06 + breathe, k === 'sofa' ? 0.5 : 0.42);
      if (k === 'desk') { both(0.2, 0.3 + 0.01 * Math.sin(t * 9), 0.44 + 0.015 * Math.sin(t * 7.3), 0.3, -1, -0.3); B.head.rotation.x = 0.18; }
      else both(0.15, k === 'sofa' ? 0.02 : 0.06, 0.3, 0.2, -1, 0.1);
      B.head.rotation.y = 0.25 * Math.sin(t * 0.21 + (ex.seed || 0)); break;
    }
    // Seated presses: the handles from by the chest out in front (chest), from the shoulders overhead (shoulder), arms from wide to together (pec fly).
    case 'chest': sitAt(seat + 0.09, -0.12); both(0.2, 1.05 - seat - 0.09, 0.14 + 0.36 * s, 0.5, -1, -0.4); break;
    case 'shoulder': sitAt(seat + 0.09, -0.08); both(0.27 - 0.06 * s, 0.6 + 0.38 * s, 0.07, 0.6, -1, 0); break;
    case 'pec': sitAt(seat + 0.09, -0.1); both(0.52 - 0.42 * s, 0.46, 0.1 + 0.28 * s, 0.1, -1, -0.6); break;
    // A lat pulldown: the bar from overhead (arms up, wide) down to the top of the chest, leaning back a little.
    case 'lat': sitAt(seat + 0.09, -0.12 - 0.12 * s); both(0.44 - 0.12 * s, 1.0 - 0.48 * s, 0.08 + 0.04 * s, 0.6, -0.3, 0.2); break;
    // A seated row: the handles pulled from arms' length to the waist, the feet on the plate.
    case 'row': { const hy = seat + 0.09; B.hips.position.y = hy; B.torso.rotation.x = 0.08 - 0.18 * s; footTo(B, 'L', 0.52, -hy + 0.32, 0.1); footTo(B, 'R', 0.52, -hy + 0.32, 0.1); both(0.17, 1.0 - hy, 0.52 - 0.38 * s, 0.6, -1, -0.6); break; }
    // Leg extension and leg curl: the thighs on the seat, the shins swinging; hands on the grips at the sides.
    case 'legext': case 'legcurl': {
      const hy = seat + 0.09; B.hips.position.y = hy; B.torso.rotation.x = -0.1;
      const kn = k === 'legext' ? 1.5 - 1.3 * s : 0.25 + 1.3 * s;
      for (const n of ['L', 'R']) { sw(B['hipJ' + n], 1.45); B['knee' + n].rotation.x = kn; B['ankle' + n].rotation.x = 0.2; B['hipJ' + n].rotation.z = (n === 'L' ? -1 : 1) * 0.06; }
      both(0.3, 0.62 - hy, 0.05, 0.2, -1, -0.2); break;
    }
    // A leg press: lying back in the seat, the feet on the plate pushing it away and letting it come back.
    case 'legpress': { const hy = seat + 0.08; B.hips.position.y = hy; B.torso.rotation.x = -0.62; footTo(B, 'L', 0.46 + 0.32 * s, 0.22, 0.12, -0.6); footTo(B, 'R', 0.46 + 0.32 * s, 0.22, 0.12, -0.6); both(0.3, 0.05, 0.05, 0.2, -1, -0.2); break; }
    // A rowing machine: drive with the legs (the seat runs back), swing the back, pull the handle to the ribs; then the same in reverse, slower.
    case 'rower': {
      const drv = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6, legs = clamp(drv * 1.4, 0, 1), swing = clamp((drv - 0.25) / 0.5, 0, 1), arms = clamp((drv - 0.6) / 0.4, 0, 1);
      const hy = seat + 0.09; B.hips.position.y = hy; ex.dz = -0.42 * legs; B.torso.rotation.x = 0.38 - 0.66 * swing;
      footTo(B, 'L', 0.48 + 0.42 * legs, -hy + 0.42, 0.1, -0.5); footTo(B, 'R', 0.48 + 0.42 * legs, -hy + 0.42, 0.1, -0.5);
      handTo(B, 'L', -0.14, 0.3, 0.62 - 0.4 * arms, 0.5, -1, -0.6); handTo(B, 'R', 0.14, 0.3, 0.62 - 0.4 * arms, 0.5, -1, -0.6); break;
    }
    // Spin bike or upright bike: in the saddle, leaning to the bars, the feet on the pedals going round.
    case 'spin': case 'bike': {
      const hy = seat + 0.09, a = p * Math.PI * 2, cz = 0.27, cy = 0.4 - hy, r = 0.17; B.hips.position.y = hy; B.torso.rotation.x = k === 'spin' ? 0.62 : 0.25;
      footTo(B, 'L', cz + Math.sin(a) * r, cy - Math.cos(a) * r, 0.07, -0.15); footTo(B, 'R', cz - Math.sin(a) * r, cy + Math.cos(a) * r, 0.07, -0.15);
      both(0.24, (ex.bar ?? 1.08) - hy, ex.barZ ?? 0.57, 0.5, -1, -0.3); B.head.rotation.x = k === 'spin' ? -0.45 : -0.15; break;
    }
    // Stair climber: standing on the steps, one foot up then the other, hands on the rails.
    case 'climber': {
      const hy = J.hipY + 0.3, a = p * Math.PI * 2; B.hips.position.y = hy + 0.04 * Math.sin(a * 2); B.torso.rotation.x = 0.12;
      footTo(B, 'L', 0.12, -hy + 0.32 + 0.2 * Math.max(0, Math.sin(a)), 0.06); footTo(B, 'R', 0.12, -hy + 0.32 + 0.2 * Math.max(0, -Math.sin(a)), 0.06);
      both(0.38, 1.17 - hy, 0.2, 0.3, -1, -0.2); break;
    }
    // Cross trainer: the feet on the pedals going round an ellipse, the arms pushing and pulling the handles against them.
    case 'cross': {
      const hy = J.hipY + 0.36, a = p * Math.PI * 2; B.hips.position.y = hy + 0.015 * Math.sin(a * 2); B.torso.rotation.x = 0.06;
      footTo(B, 'L', 0.02 + 0.2 * Math.sin(a), -hy + 0.42 + 0.06 * Math.cos(a), 0.06); footTo(B, 'R', 0.02 - 0.2 * Math.sin(a), -hy + 0.42 - 0.06 * Math.cos(a), 0.06);
      handTo(B, 'L', -0.3, 1.32 - hy, 0.38 - 0.16 * Math.sin(a), 0.4, -1, -0.3); handTo(B, 'R', 0.3, 1.32 - hy, 0.38 + 0.16 * Math.sin(a), 0.4, -1, -0.3); break;
    }
    // A squat (in the rack or the Smith machine): the bar across the back of the shoulders, down until the thighs are level, and up.
    case 'squat': {
      const hy = J.hipY - 0.43 * s, back = 0.24 * s; B.hips.position.y = hy; ex.dz = -back; B.torso.rotation.x = 0.5 * s; B.head.rotation.x = -0.35 * s;
      footTo(B, 'L', back + 0.04, -hy + 0.09, 0.14); footTo(B, 'R', back + 0.04, -hy + 0.09, 0.14);
      both(0.44, J.shoulderY + 0.06, -0.12, 0.3, -1, -0.5, true); break;
    }
    // Bench press: lying on the bench (the figure tipped back), the feet on the floor, the bar from the chest to arms' length.
    case 'bench': {
      ex.pitch = -Math.PI / 2; ex.dy = seat + 0.11; B.hips.position.y = J.hipY;
      for (const n of ['L', 'R']) { sw(B['hipJ' + n], -0.3); B['knee' + n].rotation.x = 1.45; B['ankle' + n].rotation.x = -0.2; B['hipJ' + n].rotation.z = (n === 'L' ? -1 : 1) * 0.2; }
      both(0.4, J.shoulderY - 0.02, 0.16 + 0.42 * s, 0.6, -0.5, -0.8, true); break;
    }
    // Pull-ups: hanging from the bar, pulled up until the chin is over it.
    case 'pullup': {
      const hy = J.hipY, hand = 0.99 - 0.42 * s; B.hips.position.y = hy; ex.dy = (ex.bar ?? 2.6) - (hy + 0.02 + hand);
      for (const n of ['L', 'R']) { sw(B['hipJ' + n], 0.15); B['knee' + n].rotation.x = 0.55; B['ankle' + n].rotation.x = 0.5; }
      both(0.3, hand, 0.06 + 0.06 * s, 0.6, 0.5, 0.2, true); B.head.rotation.x = -0.15; break;
    }
    // Battle ropes: half squatting, the arms slamming up and down by turns.
    case 'ropes': {
      const hy = 0.76, a = p * Math.PI * 2; B.hips.position.y = hy; B.torso.rotation.x = 0.32;
      footTo(B, 'L', 0.06, -hy + 0.09, 0.2); footTo(B, 'R', 0.06, -hy + 0.09, 0.2);
      handTo(B, 'L', -0.2, 0.22 + 0.17 * Math.sin(a), 0.5, 0.4, -1, -0.4); handTo(B, 'R', 0.2, 0.22 - 0.17 * Math.sin(a), 0.5, 0.4, -1, -0.4); break;
    }
    // Pushing the sled: the legs walk (the walk cycle underneath), the body leans hard into the poles, arms out straight.
    case 'sled': ex.legs = 0; B.torso.rotation.x = 0.72; both(0.3, 0.4, 0.62, 0.4, -1, -0.3); B.head.rotation.x = -0.5; break;
    // Kettlebell swing: hinge at the hips with the bell between the legs, then drive it up to chest height on straight arms.
    case 'kbswing': {
      const hy = J.hipY - 0.12 * (1 - s); B.hips.position.y = hy; B.torso.rotation.x = 0.85 * (1 - s) + 0.05; ex.dz = -0.12 * (1 - s);
      footTo(B, 'L', 0.12 * (1 - s), -hy + 0.09, 0.2); footTo(B, 'R', 0.12 * (1 - s), -hy + 0.09, 0.2);
      both(0.05, J.shoulderY - 0.53 + 0.4 * s, 0.1 + 0.42 * s, 0.4, -1, 0.3, true); break;
    }
    default: break;
  }
  return ex;
}

// The player's character: a rig with meshes. `outfit` colours the clothes.
export const OUTFITS = {
  street: { name: 'Street', jacket: 0x46607e, pants: 0x25282f, shoes: 0xf2f2f2, trim: 0xe0662c, hair: HAIRS[1], skin: SKINS[1], hairStyle: 'tousled' },
  night: { name: 'Night', jacket: 0x101114, pants: 0x1b1c20, shoes: 0x1c1c1e, sole: 0x303034, trim: 0x9a9aa2, hair: HAIRS[7], skin: SKINS[0], hairStyle: 'short', glasses: true },
  sunset: { name: 'Sunset', jacket: 0xc4472c, pants: 0x2a2a2e, shoes: 0xf2e8d8, trim: 0xf4ead8, hair: HAIRS[3], skin: SKINS[2], hairStyle: 'long' },
  olive: { name: 'Olive', jacket: 0x59613c, pants: 0x8c7a5a, shoes: 0x3a2c22, sole: 0xc9c0b0, trim: 0x2a2f1c, hair: HAIRS[0], skin: SKINS[3], hairStyle: 'short', bag: 0x2c2a26 },
  arctic: { name: 'Arctic', jacket: 0xdfe6ee, pants: 0x3a3f4a, shoes: 0xd0d6de, trim: 0x2a8fd0, hair: HAIRS[4], skin: SKINS[5], hairStyle: 'tousled' },
};
export function makePlayerFigure(outfitKey = 'street', materials = personMaterials()) {
  const o = OUTFITS[outfitKey] || OUTFITS.street, parts = bodyParts(o, false), rig = buildRig(parts, materials);
  rig.materials = materials; rig.outfit = outfitKey;
  return rig;
}
export function setOutfit(rig, key) {
  const o = OUTFITS[key] || OUTFITS.street;
  attachParts(rig, bodyParts(o, false), rig.materials); rig.outfit = key;
}
export const JOINTS = J;
