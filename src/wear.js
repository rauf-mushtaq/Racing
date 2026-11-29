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
// ---- Clothes: tops and trousers --------------------------------------------------------------------------------------------------------------------
// The clothes a character comes in are part of their model, so new ones are made from the body itself: the triangles of the torso and arms (a top),
// or of the hips and legs (trousers, shorts), chosen by which bones move them and how high they stand, pushed out a little along their normals, and
// given a fabric (a weave, a knit, denim's twill, leather's grain, a puffer's quilting). They share the body's skeleton, so they bend and stretch
// with it exactly, over the clothes underneath. Made once per model and kind of garment (the colours are materials).
// GARMENTS: part 'top' (sleeves 'long' | 'short') or 'legs' (len 'long' | 'short'); off: how far out from the body (cm); fabric; colour; rough.
export const GARMENTS = {
  tee_white: { part: 'top', sleeves: 'short', off: 0.9, fabric: 'cotton', colour: 0xe6e3dc },
  tee_black: { part: 'top', sleeves: 'short', off: 0.9, fabric: 'cotton', colour: 0x18181a },
  polo_navy: { part: 'top', sleeves: 'short', off: 1.0, fabric: 'pique', colour: 0x1c2842 },
  sweat_grey: { part: 'top', sleeves: 'long', off: 1.5, fabric: 'fleece', colour: 0x85878b },
  knit_cream: { part: 'top', sleeves: 'long', off: 1.6, fabric: 'knit', colour: 0xd6cbb4 },
  denim_jacket: { part: 'top', sleeves: 'long', off: 1.9, fabric: 'denim', colour: 0x4d6c96 },
  bomber: { part: 'top', sleeves: 'long', off: 2.1, fabric: 'nylon', colour: 0x3e4832 },
  leather_jacket: { part: 'top', sleeves: 'long', off: 2.0, fabric: 'leather', colour: 0x1d1714 },
  puffer: { part: 'top', sleeves: 'long', off: 3.2, fabric: 'quilted', colour: 0x131416 },
  jeans_blue: { part: 'legs', len: 'long', off: 1.0, fabric: 'denim', colour: 0x2d4264 },
  jeans_black: { part: 'legs', len: 'long', off: 1.0, fabric: 'denim', colour: 0x1d1e23 },
  chinos: { part: 'legs', len: 'long', off: 1.0, fabric: 'twill', colour: 0xa38f68 },
  joggers: { part: 'legs', len: 'long', off: 1.3, fabric: 'fleece', colour: 0x6c6e72 },
  cargo: { part: 'legs', len: 'long', off: 1.3, fabric: 'twill', colour: 0x4b5038 },
  shorts: { part: 'legs', len: 'short', off: 1.1, fabric: 'cotton', colour: 0x22304c },
  // What you have on with your own clothes taken off and nothing else on: a plain vest, and boxer shorts.
  vest: { part: 'top', sleeves: 'none', off: 0.45, fabric: 'cotton', colour: 0xe9e7e1 },
  boxers: { part: 'legs', len: 'brief', off: 0.55, fabric: 'cotton', colour: 0x2b2d33 },
};
const GEO = new Map(), FAB = new Map(), GMAT = new Map();
// A fabric's surface: a tiling height map (for bumpMap) and a little variation in its colour, drawn once.
function fabricTex(kind) {
  if (FAB.has(kind)) return FAB.get(kind);
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const h = (x, y) => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = n - Math.floor(n);
    switch (kind) {
      case 'denim': case 'twill': return 0.5 + 0.35 * Math.sin((x + y) * (kind === 'denim' ? 1.6 : 2.2)) + 0.15 * r;       // diagonal ribs
      case 'knit': return 0.5 + 0.45 * Math.abs(Math.sin(y * 0.45)) * (0.6 + 0.4 * Math.abs(Math.sin(x * 0.8 + (y % 14 < 7 ? 0 : 1.6)))) + 0.05 * r;   // rows of loops
      case 'pique': return 0.5 + 0.3 * Math.sin(x * 1.3) * Math.sin(y * 1.3) + 0.15 * r;
      case 'quilted': { const q = ((x + y) % 48 < 2 || (x - y + 512) % 48 < 2) ? 0 : 1; return 0.25 + 0.65 * q + 0.1 * r; }          // stitched diamonds
      case 'leather': return 0.5 + 0.4 * (r * r) - 0.2 * Math.abs(Math.sin(x * 0.11 + y * 0.07));
      case 'nylon': return 0.5 + 0.08 * r;
      default: return 0.5 + 0.12 * Math.sin(x * 2.8) * Math.sin(y * 2.8) + 0.2 * r;                                          // a plain weave
    }
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = Math.max(0, Math.min(1, h(x, y))) * 255, i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.anisotropy = 4;
  const col = new THREE.CanvasTexture(c); col.wrapS = col.wrapT = THREE.RepeatWrapping; col.colorSpace = THREE.SRGBColorSpace; col.anisotropy = 4;
  const t = { bump, col }; FAB.set(kind, t); return t;
}
function garmentMat(id) {
  if (GMAT.has(id)) return GMAT.get(id);
  const G = GARMENTS[id], F = fabricTex(G.fabric), base = new THREE.Color(G.colour);
  const rough = { leather: 0.48, nylon: 0.55, quilted: 0.5, denim: 0.9, knit: 0.97, fleece: 0.96 }[G.fabric] ?? 0.88;
  // (the colour map is the fabric's own light and shade, pale and soft, tinted by the garment's colour)
  const m = new THREE.MeshStandardMaterial({ color: base, roughness: rough, metalness: 0, bumpMap: F.bump, bumpScale: G.fabric === 'quilted' ? 2.2 : G.fabric === 'leather' ? 0.6 : 1.0, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= 0.82 + 0.3 * texture2D(bumpMap, vBumpMapUv).r;'); };
  m.customProgramCacheKey = () => 'garment';
  m.envMapIntensity = G.fabric === 'leather' || G.fabric === 'nylon' ? 0.9 : 0.5;
  GMAT.set(id, m); return m;
}
// The garment's shape for one model: the body's triangles it covers, pushed out, with a cloth texture's coordinates (wrapped round the body).
const bodyOf = P => P.meshes.find(o => o.isSkinnedMesh && [].concat(o.material).some(m => m && m.name === 'body'));
// Which of the body's vertices a garment covers: part 'top' (sleeves 'long' | 'short' | 'none') or 'legs' (len 'long' | 'short' | 'brief').
function select(P, part, opt, strip = false) {          // (strip: what is taken off: a little more generous, to the wrists and over the waist)
  const body = P.body0 ? { geometry: P.body0, skeleton: bodyOf(P).skeleton } : bodyOf(P);
  const geo = body.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, sk = body.skeleton;
  const names = sk.bones.map(b => b.name), bz = n => { const i = names.indexOf(n); return i < 0 ? null : _m.copy(sk.boneInverses[i]).invert().elements[14]; };
  const bp = n => { const i = names.indexOf(n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert()); };
  const waist = bz('Bip01_Pelvis') + 7, neck = bz('Bip01_Neck') - 1.5, ankle = bz('Bip01_L_Foot') + 6, knee = bz('Bip01_L_Calf') + 4, shoulders = [bp('Bip01_L_UpperArm'), bp('Bip01_R_UpperArm')];
  const cls = n => /Head|Neck|Eye|Jaw|Ponytail|Hair|Brow|Lip|Teeth|Tongue/.test(n) ? 'head' : /Hand|Finger/.test(n) ? 'hand' : /UpperArm/.test(n) ? 'up' : /Forearm/.test(n) ? 'fore' : /Thigh|Calf/.test(n) ? 'leg' : /Foot|Toe/.test(n) ? 'foot' : /Pelvis/.test(n) ? 'pelvis' : 'trunk';
  const C = names.map(cls), keep = new Uint8Array(pos.count), v = new THREE.Vector3(), low = opt === 'short' ? knee : opt === 'brief' ? knee + 0.55 * (waist - knee) : ankle;
  for (let i = 0; i < pos.count; i++) {
    const w = { head: 0, hand: 0, up: 0, fore: 0, leg: 0, foot: 0, pelvis: 0, trunk: 0 };
    for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k); if (wk > 0) w[C[si.getComponent(i, k)]] += wk; }
    const z = pos.getZ(i); v.fromBufferAttribute(pos, i);
    if (w.head > 0.3 || w.hand > (strip ? 0.85 : 0.25) || w.foot > 0.4) continue;
    if (part === 'top') {
      const arm = w.up + w.fore;
      if (arm >= 0.5) { if (opt === 'long' || (opt === 'short' && w.fore < 0.25 && Math.min(...shoulders.map(s => s ? v.distanceTo(s) : 1e9)) < 17)) keep[i] = 1; }
      else if ((strip || w.leg < 0.5) && z >= waist - 5 && z < neck) keep[i] = 1;
    } else if (arm0(w) < 0.3 && z < waist + 10 && z > low) keep[i] = 1;          // (a top's hem and trousers' waistband overlap: no gap between them)
  }
  return keep;
}
function garmentGeo(P, id) {
  const G = GARMENTS[id], key = P.file + '|' + G.part + '|' + (G.sleeves || G.len) + '|' + G.off; if (GEO.has(key)) return GEO.get(key);
  const body = bodyOf(P); if (!body) return null;
  const geo = P.body0 || body.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index;
  const keep = select(P, G.part, G.sleeves || G.len);
  // The triangles all of whose corners are kept, on vertices of their own.
  const map = new Int32Array(pos.count).fill(-1), tri = [], src = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (!(keep[a] && keep[b] && keep[c])) continue;
    for (const q of [a, b, c]) { if (map[q] < 0) { map[q] = src.length; src.push(q); } tri.push(map[q]); }
  }
  if (!tri.length) return null;
  const n = src.length, P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), UV = new Float32Array(n * 2), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  for (let j = 0; j < n; j++) {
    const i = src[j], nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    P3[j * 3] = x + nx * G.off; P3[j * 3 + 1] = y + ny * G.off; P3[j * 3 + 2] = z + nz * G.off; N3[j * 3] = nx; N3[j * 3 + 1] = ny; N3[j * 3 + 2] = nz;
    UV[j * 2] = (Math.atan2(x, y) / (Math.PI * 2) + 0.5) * 6; UV[j * 2 + 1] = z / 14;                                     // (the weave about 1.4 cm a repeat... wrapped round the body)
    for (let k = 0; k < 4; k++) { SI[j * 4 + k] = si.getComponent(i, k); SW[j * 4 + k] = sw.getComponent(i, k); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P3, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); out.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); out.setIndex(tri);
  out.computeBoundingSphere(); GEO.set(key, out); return out;
}
const arm0 = w => w.up + w.fore;
function garmentMesh(P, id) {
  const g = garmentGeo(P, id); if (!g) return null;
  const body = P.meshes.find(o => o.isSkinnedMesh && [].concat(o.material).some(m => m && m.name === 'body'));
  const m = new THREE.SkinnedMesh(g, garmentMat(id)); m.bind(body.skeleton, body.bindMatrix); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
  m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); m.name = 'wear-' + id; m.userData.sharedGeo = true; m.layers.enable(1);
  body.parent.add(m); return m;
}

// ---- Taking off what a character came in -------------------------------------------------------------------------------------------------------------
// Their own clothes are painted on their body, so taking them off hides the body's top half (the torso and arms) or bottom half (hips to ankles) and
// draws it again in skin (the colour of their own face), and over that goes what you put on: a new top or trousers, or, with nothing chosen, a plain
// vest and boxer shorts. (A long skirt or a robe cannot come off: the legs under it are not in the model, so there would be nothing to show.)
const REG = new Map(), SKIN = new Map();
function regions(P) {
  if (REG.has(P.file)) return REG.get(P.file);
  const body = bodyOf(P), geo = P.body0 || body.geometry, idx = geo.index, pos = geo.attributes.position, top = select(P, 'top', 'long', true), legs = select(P, 'legs', 'long', true);
  // (a skirt or a robe: at mid-thigh, the cloth stands well out from the bones of the legs; trousers stay within about 11 cm of them)
  const sk = body.skeleton, names = sk.bones.map(b => b.name), bm = n => _m.copy(sk.boneInverses[names.indexOf(n)]).invert(), bp = n => new THREE.Vector3().setFromMatrixPosition(bm(n));
  const lo = bm('Bip01_L_Calf').elements[14] + 6, hi = bm('Bip01_Pelvis').elements[14] - 14, segs = ['L', 'R'].map(s => [bp(`Bip01_${s}_Thigh`), bp(`Bip01_${s}_Calf`)]), line = new THREE.Line3(), q = new THREE.Vector3(), v = new THREE.Vector3();
  const used = new Uint8Array(pos.count); for (let t = 0; t < idx.count; t++) used[idx.getX(t)] = 1;
  const d = []; for (let i = 0; i < pos.count; i++) { if (!used[i]) continue; const z = pos.getZ(i); if (z < lo || z > hi) continue; v.fromBufferAttribute(pos, i); let m = 1e9; for (const [a, b] of segs) { line.set(a, b); line.closestPointToPoint(v, true, q); m = Math.min(m, q.distanceTo(v)); } d.push(m); }
  d.sort((a, b) => a - b); const p90 = d.length ? d[Math.floor(d.length * 0.9)] : 0;
  const R = { top, legs, skirt: p90 > 12.5, geo: new Map(), idx };
  REG.set(P.file, R); return R;
}
// The body with the stripped parts left out (which: 'body'), or only those parts (which: 'skin'). Shares the body's own vertices.
function partGeo(P, R, stripTop, stripLegs, which) {
  const key = which + (stripTop ? 'T' : '') + (stripLegs ? 'L' : ''); if (R.geo.has(key)) return R.geo.get(key);
  const src = P.body0, idx = src.index, out = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2), m = i => (stripTop && R.top[i]) || (stripLegs && R.legs[i]);       // (both off: one area, so nothing is left where they meet)
    if (!!(m(a) && m(b) && m(c)) === (which === 'skin')) out.push(a, b, c);
  }
  const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(out); g.boundingSphere = src.boundingSphere; g.boundingBox = src.boundingBox;
  R.geo.set(key, g); return g;
}
// Skin: the average of the skin-coloured pixels of the character's face texture.
function skinMat(P) {
  if (SKIN.has(P.file)) return SKIN.get(P.file);
  const head = P.meshes.map(o => o.material).find(m => m && m.name === 'head'), img = head && head.map && head.map.image; let col = new THREE.Color(0xc4906f);
  try {
    if (img && typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data;
      let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2]; if (R > 80 && G > 40 && B > 25 && R > G && G > B && R - B > 25 && R - G < 90) { r += R; gg += G; b += B; n++; } }
      if (n > 40) col = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
    }
  } catch (e) { /* (a texture that cannot be read: the default) */ }
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.62, metalness: 0, envMapIntensity: 0.5 }); m.name = 'skin';
  SKIN.set(P.file, m); return m;
}
// Can this character's own trousers (or skirt) come off?
export function canStripLegs(P) { return !!(P && bodyOf(P) && P.file) && !regions(P).skirt; }

// Put on a person what is worn: wear = { slot: item id }; for 'top' and 'legs', null (or nothing) is what they came in, 'bare' is that taken off with
// nothing chosen, and a garment is that garment (their own taken off under it). Anything else they had on comes off.
export function dress(P, wear = {}) {
  if (!P || !P.fit) return;
  for (const o of P.worn || []) { o.parent && o.parent.remove(o); if (!o.userData.sharedGeo) o.traverse(c => c.geometry && c.geometry.dispose()); }
  P.worn = [];
  const body = bodyOf(P);
  if (body && P.file) {
    if (!P.body0) P.body0 = body.geometry;
    const R = regions(P), stripTop = wear.top != null, stripLegs = wear.legs != null && !R.skirt;
    if (stripTop || stripLegs) {
      body.geometry = partGeo(P, R, stripTop, stripLegs, 'body');
      const sk = new THREE.SkinnedMesh(partGeo(P, R, stripTop, stripLegs, 'skin'), skinMat(P)); sk.bind(body.skeleton, body.bindMatrix); sk.frustumCulled = false; sk.castShadow = sk.receiveShadow = true;
      sk.position.copy(body.position); sk.quaternion.copy(body.quaternion); sk.scale.copy(body.scale); sk.name = 'skin'; sk.userData.sharedGeo = true; sk.layers.enable(1); body.parent.add(sk); P.worn.push(sk);
    } else body.geometry = P.body0;
    wear = Object.assign({}, wear, { top: wear.top === 'bare' ? 'vest' : wear.top, legs: wear.legs === 'bare' ? (R.skirt ? null : 'boxers') : wear.legs });
  }
  for (const slot in wear) {
    const id = wear[slot]; if (!id) continue;
    if ((slot === 'top' || slot === 'legs') && GARMENTS[id] && GARMENTS[id].part === slot) { const m = garmentMesh(P, id); if (m) P.worn.push(m); continue; }
    if (!MAKE[id] || SLOT_OF[id] !== slot) continue; const pl = P.fit.places[slot]; if (!pl) continue;
    const o = new THREE.Group(); o.add(MAKE[id](P.fit)); o.matrixAutoUpdate = false; o.matrix.copy(pl.m); o.name = 'wear-' + id;
    o.traverse(c => { c.layers.enable(1); }); P.bones[pl.bone].add(o); P.worn.push(o);
  }
}
