// What you wear on top of the character (life.js sells it): caps, a beanie, a fedora, sunglasses and glasses, earrings, a chain, a watch, a ring.
// Each is built from simple shapes in real sizes (a cap's crown fitted to the head it goes on) and hung on a bone of the real person, so it moves with
// them. Where it goes is worked out once per person from their rest pose (people.js keeps it): the top and the width of the head from the head's own
// mesh, the eyes from the eye bones, the neck, the left wrist, the right hand's ring finger. So the same cap fits every character.
import * as THREE from 'three';

const M = {};
function mat(k) {
  if (M[k]) return M[k];
  const S = (c, r, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o));
  const map = {
    gold: () => S(0xd9a849, 0.22, 1), steel: () => S(0xc9cdd2, 0.28, 1), silver: () => S(0xd6d9dd, 0.2, 1), dial: () => S(0x101216, 0.3, 0.2), champagne: () => S(0xd8c08a, 0.35, 0.6),
    diamond: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transmission: 0.6, ior: 2.4, clearcoat: 1, envMapIntensity: 2.2 }),
    capBlack: () => S(0x18191b, 0.88), capRed: () => S(0x9a1a1c, 0.85), capNavy: () => S(0x1b2640, 0.86), wool: () => S(0x6d6e70, 0.95), felt: () => S(0x2b2b2e, 0.9), band: () => S(0x0c0c0d, 0.6),
    frameBlack: () => S(0x0b0b0c, 0.35), shade: () => new THREE.MeshPhysicalMaterial({ color: 0x0a0b0d, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.88, clearcoat: 1 }),
    smoke: () => new THREE.MeshPhysicalMaterial({ color: 0x3a3226, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.72, clearcoat: 1 }),
    clear: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0.95, transparent: true, opacity: 0.25, clearcoat: 1 }), tort: () => S(0x4a2a14, 0.4),
  };
  return (M[k] = map[k]());
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, mat(m)); o.castShadow = true; o.receiveShadow = true; return o; };

// ---- The things -------------------------------------------------------------------------------------------------------------------------------------
// Built in a frame where y is up, z forward (the way the face looks), x to the wearer's left; units metres. F: the fit (fitOf, below).
const BUILD = {
  cap(F, colour) {
    const g = new THREE.Group(), r = F.headR + 0.012;
    const crown = mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.82, 1.08), colour); g.add(crown);
    const brim = mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.98, 0.006, 24, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 1.25), colour);
    brim.position.set(0, 0.004, r * 0.55); brim.rotation.x = 0.12; g.add(brim);
    const btn = mesh(new THREE.SphereGeometry(0.007, 8, 6), colour); btn.position.y = r * 0.82; g.add(btn);
    g.position.y = -r * 0.36; return g;
  },
  beanie(F) { const r = F.headR - 0.001, g = new THREE.Group(), b = mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.84, 1.08), 'wool'); g.add(b); const cuff = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.02, 0.035, 28, 1, true).scale(1, 1, 1.06), 'wool'); cuff.position.y = -0.0175; g.add(cuff); g.position.y = -r * 0.62; return g; },
  fedora(F) {
    const r = F.headR + 0.012, g = new THREE.Group();
    const crown = mesh(new THREE.CylinderGeometry(r * 0.82, r, 0.11, 28).scale(1, 1, 1.12), 'felt'); crown.position.y = 0.04; g.add(crown);
    const dent = mesh(new THREE.SphereGeometry(r * 0.83, 20, 8, 0, Math.PI * 2, 0, 0.6).scale(1, 0.35, 1.12), 'felt'); dent.position.y = 0.09; g.add(dent);
    const brim = mesh(new THREE.CylinderGeometry(r * 1.75, r * 1.75, 0.006, 32).scale(1, 1, 1.12), 'felt'); brim.position.y = -0.012; g.add(brim);
    const band = mesh(new THREE.CylinderGeometry(r * 0.99, r * 1.0, 0.025, 28, 1, true).scale(1, 1, 1.12), 'band'); band.position.y = 0.0; g.add(band);
    g.position.y = -0.068; return g;                     // (the band at the forehead: the crown on the head, not above it)
  },
  glasses(F, frame, lens, round) {
    const g = new THREE.Group(), w = F.eyeW, lw = round ? 0.046 : 0.052, lh = round ? 0.038 : 0.036, t = 0.004;
    for (const s of [-1, 1]) {
      const L = mesh(new THREE.BoxGeometry(lw, lh, 0.003), lens); L.position.set(s * w / 2, 0, 0); g.add(L);
      for (const [dx, dy, sx, sy] of [[0, lh / 2, lw + t, t], [0, -lh / 2, lw + t, t], [lw / 2, 0, t, lh], [-lw / 2, 0, t, lh]]) { const b = mesh(new THREE.BoxGeometry(sx, sy, 0.005), frame); b.position.set(s * w / 2 + dx, dy, 0); g.add(b); }
      const ax = w / 2 + lw / 2 + 0.006;                                                   // (the arms run back from the outer corners of the frame, along the temples)
      const arm = mesh(new THREE.BoxGeometry(0.004, 0.005, F.toEar), frame); arm.position.set(s * ax, lh * 0.25, -F.toEar / 2); arm.rotation.y = s * 0.12; g.add(arm);
      const hinge = mesh(new THREE.BoxGeometry(0.008, 0.006, 0.006), frame); hinge.position.set(s * (ax - 0.002), lh * 0.25, 0); g.add(hinge);
    }
    const bridge = mesh(new THREE.BoxGeometry(Math.max(0.004, w - lw), 0.004, 0.004), frame); bridge.position.y = lh * 0.22; g.add(bridge);
    return g;
  },
  studs(F, diamond) { const g = new THREE.Group(); for (const s of [-1, 1]) { const o = diamond ? mesh(new THREE.OctahedronGeometry(0.0055), 'diamond') : mesh(new THREE.TorusGeometry(0.011, 0.0018, 6, 18).rotateY(Math.PI / 2), 'gold'); o.position.set(s * (F.headR - 0.004), diamond ? 0 : -0.01, 0); g.add(o); } return g; },
  chain(F, gold) {
    const g = new THREE.Group(), k = gold ? 'gold' : 'silver', rx = F.neckR + 0.022, rz = F.neckR + 0.03;
    const c = mesh(new THREE.TorusGeometry(1, gold ? 0.0042 : 0.0024, 8, 64).rotateX(Math.PI / 2).scale(rx, 1, rz), k); g.add(c);
    if (gold) { const p = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 18).rotateX(Math.PI / 2), 'gold'); p.position.set(0, -0.022, rz + 0.004); g.add(p); }
    g.rotation.x = 0.42; return g;
  },
  watch(F, gold) {
    const g = new THREE.Group(), r = F.wristR + 0.006;
    g.add(mesh(new THREE.TorusGeometry(r, 0.0065, 6, 28).rotateX(Math.PI / 2).scale(1, 2.6, 1), gold ? 'gold' : 'steel'));
    const face = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.009, 24), gold ? 'gold' : 'steel'); face.position.set(0, 0, r + 0.003); face.rotation.x = Math.PI / 2; g.add(face);
    const dial = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.002, 24), gold ? 'champagne' : 'dial'); dial.position.set(0, 0, r + 0.0085); dial.rotation.x = Math.PI / 2; g.add(dial);
    return g;
  },
  ring(F, diamond) { const g = new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(F.fingerR + 0.0015, 0.0018, 6, 18).rotateX(Math.PI / 2), 'gold')); if (diamond) { const d = mesh(new THREE.OctahedronGeometry(0.004), 'diamond'); d.position.z = F.fingerR + 0.004; g.add(d); } return g; },
};
const MAKE = {
  cap_black: F => BUILD.cap(F, 'capBlack'), cap_red: F => BUILD.cap(F, 'capRed'), cap_navy: F => BUILD.cap(F, 'capNavy'), beanie: F => BUILD.beanie(F), fedora: F => BUILD.fedora(F),
  shades: F => BUILD.glasses(F, 'frameBlack', 'shade', false), aviators: F => BUILD.glasses(F, 'gold', 'smoke', true), specs: F => BUILD.glasses(F, 'tort', 'clear', true),
  studs: F => BUILD.studs(F, true), hoops: F => BUILD.studs(F, false), chain_silver: F => BUILD.chain(F, false), chain_gold: F => BUILD.chain(F, true),
  watch_steel: F => BUILD.watch(F, false), watch_gold: F => BUILD.watch(F, true), ring_gold: F => BUILD.ring(F, false), ring_diamond: F => BUILD.ring(F, true),
};
const SLOT_OF = { cap_black: 'head', cap_red: 'head', cap_navy: 'head', beanie: 'head', fedora: 'head', shades: 'eyes', aviators: 'eyes', specs: 'eyes', studs: 'ears', hoops: 'ears', chain_silver: 'neck', chain_gold: 'neck', watch_steel: 'wrist', watch_gold: 'wrist', ring_gold: 'ring', ring_diamond: 'ring' };

// ---- Fitting -----------------------------------------------------------------------------------------------------------------------------------------
// From a person standing in their rest pose (people.js calls this in the constructor, while it is): the head's top, middle and width, the eyes, the neck,
// the left wrist and the right ring finger, each as a matrix in the person's own frame (metres, y up, z forward), and the bone each hangs on.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
export function fitOf(P) {
  const bones = P.bones, at = n => bones[n] ? bones[n].getWorldPosition(new THREE.Vector3()) : null;
  const head = new THREE.Box3(); for (const o of P.meshes) if ([].concat(o.material).some(m => m && m.name === 'head')) head.expandByObject(o, true);
  const hair = new THREE.Box3(); for (const o of P.meshes) if ([].concat(o.material).some(m => m && m.name === 'opacity')) hair.expandByObject(o, true);
  const hc = head.isEmpty() ? at('Bip01_Head').add(_a.set(0, 0.1, 0.02)) : head.getCenter(new THREE.Vector3()), hs = head.isEmpty() ? new THREE.Vector3(0.16, 0.24, 0.2) : head.getSize(new THREE.Vector3());
  const top = Math.max(head.isEmpty() ? hc.y + 0.12 : head.max.y, hair.isEmpty() ? -1 : Math.min(hair.max.y, (head.isEmpty() ? hc.y + 0.12 : head.max.y) + 0.03));
  const eL = at('Bip01_LEye'), eR = at('Bip01_REye'), eye = eL && eR ? eL.clone().add(eR).multiplyScalar(0.5) : new THREE.Vector3(hc.x, hc.y + 0.02, hc.z + 0.08);
  const F = { headR: Math.min(0.105, Math.max(0.075, Math.max(hs.x, hs.z * 0.85) / 2)), eyeW: eL && eR ? Math.min(0.075, Math.max(0.055, eL.distanceTo(eR))) : 0.064, neckR: 0.06, wristR: 0.028, fingerR: 0.0085, toEar: 0.1, places: {} };
  F.toEar = Math.max(0.07, eye.z - hc.z + 0.02);
  const place = (slot, bone, pos, quat = _q.identity()) => { const b = bones[bone]; if (!b) return; b.updateWorldMatrix(true, false); F.places[slot] = { bone, m: new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(_m.compose(pos, quat, _s)) }; };
  place('head', 'Bip01_Head', new THREE.Vector3(hc.x, top - 0.015, hc.z - 0.006));
  place('eyes', 'Bip01_Head', new THREE.Vector3(eye.x, eye.y - 0.019, eye.z + 0.02));          // (the lenses' middle a little below the eye bones: the bones sit at the top of the eyeball)
  place('ears', 'Bip01_Head', new THREE.Vector3(hc.x, eye.y - 0.035, eye.z - F.toEar + 0.01));
  const nk = at('Bip01_Neck'), sp = at('Bip01_Spine2'); if (nk) place('neck', 'Bip01_Neck', nk.clone().lerp(sp || nk, 0.12).add(_a.set(0, -0.025, 0.012)));
  const fa = at('Bip01_L_Forearm'), hd = at('Bip01_L_Hand'); if (fa && hd) { _b.subVectors(hd, fa).normalize(); place('wrist', 'Bip01_L_Forearm', fa.clone().lerp(hd, 0.86), new THREE.Quaternion().setFromUnitVectors(Y, _b)); }
  const f0 = at('Bip01_R_Finger3'), f1 = at('Bip01_R_Finger31'); if (f0 && f1) { _c.subVectors(f1, f0).normalize(); place('ring', 'Bip01_R_Finger3', f0.clone().lerp(f1, 0.45), new THREE.Quaternion().setFromUnitVectors(Y, _c)); }
  return F;
}
// Put on a person what is worn: wear = { slot: item id } (anything else they had on comes off).
export function dress(P, wear = {}) {
  if (!P || !P.fit) return;
  for (const o of P.worn || []) { o.parent && o.parent.remove(o); o.traverse(c => c.geometry && c.geometry.dispose()); }
  P.worn = [];
  for (const slot in wear) {
    const id = wear[slot]; if (!id || !MAKE[id] || SLOT_OF[id] !== slot) continue; const pl = P.fit.places[slot]; if (!pl) continue;
    const o = new THREE.Group(); o.add(MAKE[id](P.fit)); o.matrixAutoUpdate = false; o.matrix.copy(pl.m); o.name = 'wear-' + id;
    o.traverse(c => { c.layers.enable(1); }); P.bones[pl.bone].add(o); P.worn.push(o);
  }
}
