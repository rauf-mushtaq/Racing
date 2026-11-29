// The Sketchfab scans (tools/scans/sketchfab.json; credited in assets/CREDITS.md) brought into the game: scanned people on the new city's pavements
// (standing about, one idling, one walking up and down), scanned building fronts and a shop front on some of its plots, and a wrecked saloon left by the kerb. Each is loaded once, in the background; until it
// has come (or if it never does) the game carries on with its own models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const DIR = new URL('../assets/scans/', import.meta.url).href, DRACO = new URL('../assets/draco/', import.meta.url).href;
let loader = null;
const cache = {};
export function loadGlb(name) {
  if (cache[name]) return cache[name];
  if (!loader) { const d = new DRACOLoader(); d.setDecoderPath(DRACO); loader = new GLTFLoader(); loader.setDRACOLoader(d); }
  return (cache[name] = loader.loadAsync(DIR + name + '.glb'));
}


// ---- Placing them ----------------------------------------------------------------------------------------------------------------------------------------
// What each is: the file, the scale to metres, which way its front faces (yaw added so that its front looks along +z), whether it is animated, and how
// far its base sits below its origin (lift).
export const KINDS = {
  facade_a: { file: 'scan_facade_a', scale: 1, yaw: Math.PI, w: 16.3, h: 16.4 },
  facade_b: { file: 'scan_facade_b', scale: 1, yaw: 0, w: 15.4, h: 10.6 },
  storefront: { file: 'scan_storefront', scale: 1, yaw: 0, mirror: true, w: 6.0, h: 4.2 },
  man_stand: { file: 'scan_man_stand', scale: 0.01, yaw: 0 },
  woman_stand: { file: 'scan_woman_stand', scale: 0.01, yaw: 0 },
  woman_idle: { file: 'scan_woman_walk', scale: 0.01, yaw: 0, anim: true },
  man_walk: { file: 'scan_man_walk', scale: 0.01, yaw: 0, anim: true, walks: true },
  wreck: { file: 'scan_sedan', len: 4.85, yaw: 0 },
};
const templates = {}, mixers = new Set();
// (one promise per kind, shared by every request made while it loads: each building its own from the one loaded scene would take the model away from
// the others, and the first regions built would get empty shells)
function template(kind) {
  const K = KINDS[kind]; if (templates[kind]) return templates[kind];
  return (templates[kind] = loadGlb(K.file).then(g => {
    const root = g.scene; root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(root), sc = K.len ? K.len / (bb.max.z - bb.min.z) : K.scale;
    // (sat on the ground, centred: the base of the box at y = 0, the middle of it at x = z = 0)
    const holder = new THREE.Group(), turn = new THREE.Group(); const mx = K.mirror ? -1 : 1; root.position.set(-(bb.min.x + bb.max.x) / 2 * sc * mx, -bb.min.y * sc, -(bb.min.z + bb.max.z) / 2 * sc); root.scale.set(sc * mx, sc, sc);      // (mirror: a scan that came out mirror-imaged)
    turn.rotation.y = K.yaw || 0; turn.add(root); holder.add(turn);                                  // (holder: placed and turned by placeScans; turn: the model's own front to +z)
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; for (const m of [].concat(o.material)) { if (m.transparent && /glass/i.test(m.name || '')) { m.opacity = Math.min(m.opacity, 0.35); m.depthWrite = false; } if ('envMapIntensity' in m) m.envMapIntensity = 0.7; } } });
    return { holder, clips: g.animations, K };
  }));
}
// Put the scans listed for a region (city.js: ctx.L.scans: { kind, x, z, y, h, and for a walker a, b: the two ends of its beat }) into its group as
// they load. (A region gone before its scans have loaded is simply skipped.)
export function placeScans(group, list) {
  for (const e of list) template(e.kind).then(T => {
    const o = T.K.anim ? SkeletonUtils.clone(T.holder) : T.holder.clone(); o.position.set(e.x, e.y || 0, e.z); o.rotation.y = e.h || 0; group.add(o);
    if (T.K.anim && T.clips.length) {
      const mx = new THREE.AnimationMixer(o), act = mx.clipAction(T.clips[0]); act.time = Math.random() * T.clips[0].duration; act.play();
      mixers.add({ mx, o, e, walk: T.K.walks ? { t: Math.random(), dir: 1, speed: 1.25 } : null });
    }
  }).catch(err => { if (!placeScans.warned) { placeScans.warned = true; console.warn('a scan did not load', err); } });
}
// Each frame: the animated ones move (a walker walks its beat, turning at each end), and those whose region has gone are let go.
export function tickScans(dt) {
  for (const M of mixers) {
    let p = M.o; while (p.parent) p = p.parent; if (!p.isScene) { mixers.delete(M); continue; }
    if (!M.o.parent || !M.o.parent.visible) continue;                                              // (its region is too far off for its details to be drawn)
    M.mx.update(dt);
    if (M.walk && M.e.a) {
      const W = M.walk, a = M.e.a, b = M.e.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; W.t += W.dir * W.speed * dt / L;
      if (W.t > 1 || W.t < 0) { W.t = Math.max(0, Math.min(1, W.t)); W.dir = -W.dir; }
      M.o.position.x = a[0] + (b[0] - a[0]) * W.t; M.o.position.z = a[1] + (b[1] - a[1]) * W.t;
      const want = Math.atan2((b[0] - a[0]) * W.dir, (b[1] - a[1]) * W.dir); let d = want - M.o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); M.o.rotation.y += d * Math.min(1, dt * 5);
    }
  }
}
// (for the tests: how many animated scans are about)
export const scanStats = () => ({ animated: mixers.size });
