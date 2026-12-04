// Two small shader additions that make surfaces look like what they are made of. Both patch a standard material's shader (and chain with any patch it already has).
//  paintFlakes: metallic car paint is a layer of tiny aluminium flakes under a smooth clear lacquer. Each flake lies at its own angle, so up close the paint glitters in the sun while
//     the lacquer on top stays smooth and mirror-like (three.js keeps the clear coat's normal apart from the base layer's, so tilting the base normal does exactly that). The flakes are
//     fixed to the body (they are cells of its own coordinates, so they do not crawl as the car or the camera moves) and fade out with distance, so a far car is just smooth paint.
//  backlight:   skin, hair and thin cloth glow where the sun comes through them at their edges (a cheap stand-in for light scattering under the skin: ears, noses, fingers and the
//     rims of a head lit from behind go warm and bright instead of flat and dark).
import * as THREE from 'three';

const keyOf = m => Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : (m.onBeforeCompile ? m.onBeforeCompile.toString() : '');

// Grime on the paint: dust settles on every car in dry weather (most on the bonnet, roof and boot, the surfaces that face up) and the rain washes it
// off; mud is thrown up the sides and the sills of your own car when you drive on grass, sand or dirt (the lower body, in blotches), and rain washes that
// off too, more slowly. Dirt is matt: where it lies, the paint loses its gloss and its clear coat. (dust, mud: 0..1, set by main.js; a material's
// userData.mine.value is 1 on the car you are driving.)
export const GRIME = { dust: { value: 0.15 }, mud: { value: 0 } };
export function paintFlakes(m, strength = 1) {
  if (m.userData.flakes) return m; m.userData.flakes = true; m.userData.mine = { value: 0 };
  const prev = m.onBeforeCompile, key = keyOf(m);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uFlake = { value: strength }; sh.uniforms.uDust = GRIME.dust; sh.uniforms.uMud = GRIME.mud; sh.uniforms.uMine = m.userData.mine;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlakeP; varying vec3 vFlakeN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlakeP = position; vFlakeN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vFlakeP; varying vec3 vFlakeN; uniform float uFlake, uDust, uMud, uMine; float grimeK;
        float gH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float gN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(gH(i), gH(i + vec3(1, 0, 0)), f.x), mix(gH(i + vec3(0, 1, 0)), gH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(gH(i + vec3(0, 0, 1)), gH(i + vec3(1, 0, 1)), f.x), mix(gH(i + vec3(0, 1, 1)), gH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n = gN(vFlakeP * 2.7) * 0.65 + gN(vFlakeP * 9.0) * 0.35, up = max(normalize(vFlakeN).y, 0.0);
          float mud = uMud * uMine * (1.0 - smoothstep(0.2, 0.95, vFlakeP.y)) * smoothstep(0.35, 0.65, n + 0.25 * uMud);
          float dust = uDust * (0.25 + 0.75 * up) * (0.55 + 0.45 * n);
          grimeK = clamp(mud * 0.95 + dust * 0.55, 0.0, 0.92);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.38, 0.32), vec3(0.27, 0.21, 0.15), clamp(mud * 2.0, 0.0, 1.0)), grimeK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.92, grimeK);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= 1.0 - grimeK; \n #endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fk = uFlake * (1.0 - smoothstep(3.0, 10.0, length(vViewPosition)));
          if (fk > 0.0) {
            vec3 cell = floor(vFlakeP * 480.0);
            vec3 h = vec3(fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453), fract(sin(dot(cell, vec3(39.346, 11.135, 83.155))) * 24634.6345), fract(sin(dot(cell, vec3(73.156, 52.235, 9.151))) * 31415.9265));
            normal = normalize(normal + (h - 0.5) * 0.3 * fk);
          } }`);
  };
  m.customProgramCacheKey = () => key + '|flakes2' + strength;
  return m;
}

export function backlight(m, k = 0.4, tint = [1.0, 0.62, 0.45]) {
  if (m.userData.backlit) return m; m.userData.backlit = true;
  const prev = m.onBeforeCompile, key = keyOf(m);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uBack = { value: k }; sh.uniforms.uBackTint = { value: new THREE.Color(tint[0], tint[1], tint[2]) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBack; uniform vec3 uBackTint;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 Ld = directionalLights[0].direction, Vv = normalize(vViewPosition);
          float t = pow(clamp(dot(Vv, -(Ld + normal * 0.35)), 0.0, 1.0), 3.0) * (0.35 + 0.65 * (1.0 - clamp(dot(normal, Vv), 0.0, 1.0)));
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * uBackTint * (t * uBack); }
        #endif`);
  };
  m.customProgramCacheKey = () => key + '|back' + k;
  return m;
}

// Skin: light goes a little way into skin and comes out redder, so the edge between lit and shadowed is soft and warm, not a hard grey line, and the
// thin parts (ears, nose, fingers) glow when the sun is behind. Only where the texture looks like skin (redder than it is green, greener than blue;
// not cloth of other colours on the same material). After the sun's light (its shadow included), so nothing in shadow lights up. k: how much.
export function skin(m, k = 1) {
  if (m.userData.skin) return m; m.userData.skin = true;
  const prev = m.onBeforeCompile, key = keyOf(m);
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uSkin = m.userData.skinU = m.userData.skinU || { value: k };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSkin;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
        { vec3 a = diffuseColor.rgb; float mx = max(a.r, max(a.g, a.b)), mn = min(a.r, min(a.g, a.b));
          float mask = smoothstep(0.015, 0.07, a.r - a.g) * smoothstep(-0.01, 0.03, a.g - a.b) * smoothstep(0.05, 0.12, mx) * (1.0 - smoothstep(0.75, 0.95, (mx - mn) / max(mx, 1e-3)));
          float nl = dot(normal, directLight.direction), lam = max(nl, 0.0), wrap = clamp((nl + 0.45) / 1.45, 0.0, 1.0);
          vec3 sc = vec3(1.0, 0.5, 0.36) * max(wrap * wrap - lam, 0.0) * 0.65 + vec3(0.05, -0.012, -0.02) * lam;
          reflectedLight.directDiffuse += directLight.color * a * sc * (mask * uSkin);
          reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.05, 0.97, 0.95), mask * uSkin); }
        #endif`);
  };
  m.customProgramCacheKey = () => key + '|skin' + k;
  return m;
}
