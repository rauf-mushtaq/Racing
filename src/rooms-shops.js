// The insides of the small businesses along the streets, each what its sign says it is (city.js records the sign on the building: bld.sign, a cell of
// the sign atlas, textures.js SIGN_NAMES). Not places to rob (those are rooms.js): places to walk into and look round, with people in them.
//   a diner (and the pizza place, the taco bar, the burger joint and the sushi bar: the same plan in their own colours and with their own kitchen):
//     a counter with stools, booths along one wall, tables, the kitchen behind a pass, a menu board;
//   a café (coffee, donuts, a bakery): a counter with a glass case of cakes, an espresso machine, small tables, a bench along the wall;
//   a launderette: washing machines in a row, dryers stacked two high, a folding table, plastic chairs, a soap machine;
//   a bowling alley: eight lanes of maple with their pins set, ball returns, scores over the lanes, sofas, the shoe counter and a snack bar;
//   a tyre shop and garage (tyres, garage, auto parts): two bays with lifts, a wall of tyres, workbenches and tool chests, a parts counter;
//   a motel's reception: a desk with a bell, a board of keys, a vending machine, chairs, and the corridor to the rooms.
// Each has its name lit on the wall inside (and a menu where there is food).
import * as THREE from 'three';
import { C } from './interior.js';
import { kit, plant, glassBox } from './rooms.js';
import { sofa } from './rooms-visit.js';

const GRAPH = C(0x2a2d32), STEEL = C(0xb9bec4), BLACK = C(0x151618), WHITE = C(0xf2f0ea), CHROME = C(0xd8dde2);
const people = (R, list) => { for (const [role, x, z, face, o] of list) R.spot(role, x, z, face, o || {}); };
const SIT = { sit: 'sit', seat: 0.46 };
// The sign's name for a venue (bld.sign: its cell in the atlas), or a default.
const NAMES = ['DINER', 'TACOS', 'MOTEL', 'DONUTS', 'PIZZA', 'COFFEE', 'TIRES', 'GARAGE', 'BURGERS', 'LAUNDRY', 'SUSHI', 'BOWLING', 'VIDEO', 'GYM', 'BAKERY', 'AUTO PARTS'];
const TITLES = { DINER: 'THE DINER', PIZZA: 'THE PIZZERIA', TACOS: 'THE TACO BAR', BURGERS: 'THE BURGER JOINT', SUSHI: 'THE SUSHI BAR', COFFEE: 'THE COFFEE SHOP', DONUTS: 'THE DONUT SHOP', BAKERY: 'THE BAKERY', TIRES: 'THE TYRE SHOP', GARAGE: 'THE GARAGE', 'AUTO PARTS': 'AUTO PARTS AND SERVICE' };
export const signName = v => (v && v.bld && v.bld.sign != null && NAMES[v.bld.sign]) || null;
// ---- Lit boards with words on them (a canvas each) -------------------------------------------------------------------------------------------------
// A board on a wall: (x, z) its middle at the wall's face, y its foot, w by h, facing (fx, fz). draw(g, W, H) paints it.
function board(R, x, y, z, w, h, fx, fz, draw, glow = 1.1) {
  const cw = 512, ch = Math.max(64, Math.round(512 * h / w)), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d'); draw(g, cw, ch);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.6 }));
  m.position.set(R.ox + x + fx * 0.03, R.oy + y + h / 2, R.oz + z + fz * 0.03); m.rotation.y = Math.atan2(fx, fz); R.loose.push(m); return m;
}
// The name in big lit letters on a dark panel, with a coloured edge.
function nameBoard(R, name, x, y, z, w, fx, fz, fg, bg = '#121215') {
  return board(R, x, y, z, w, w * 0.22, fx, fz, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = fg; g.shadowColor = fg; g.shadowBlur = 18; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = H * 0.62; g.font = `800 ${fs}px 'Barlow Condensed', Barlow, sans-serif`; while (g.measureText(name).width > W * 0.86 && fs > 10) { fs -= 2; g.font = `800 ${fs}px 'Barlow Condensed', Barlow, sans-serif`; }
    g.fillText(name, W / 2, H / 2 + 2);
  }, 1.4);
}
// A menu: a title and lines of "THING ... PRICE".
function menuBoard(R, title, lines, x, y, z, w, h, fx, fz, fg = '#f4ead2', bg = '#1b1a19', accent = '#e8b04a') {
  return board(R, x, y, z, w, h, fx, fz, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
    g.fillStyle = accent; g.font = `800 ${H * 0.13}px 'Barlow Condensed', Barlow, sans-serif`; g.textAlign = 'center'; g.fillText(title, W / 2, H * 0.12);
    const n = lines.length, top = H * 0.26, step = (H * 0.7) / n; g.font = `600 ${Math.min(step * 0.6, H * 0.09)}px Barlow, sans-serif`;
    lines.forEach(([a, p], i) => { const yy = top + step * (i + 0.5); g.fillStyle = fg; g.textAlign = 'left'; g.fillText(a, W * 0.07, yy); g.textAlign = 'right'; g.fillStyle = accent; g.fillText(p, W * 0.93, yy); });
  }, 0.9);
}
// A bar stool: a chrome pole and a round seat.
function stool(R, x, z, top) { R.drum('metal', x, z, 0.03, 0, 0.72, CHROME, false, 8); R.drum('prop', x, z, 0.2, 0.68, 0.76, top, false, 14); R.drum('metal', x, z, 0.2, 0, 0.03, CHROME, false, 14); R.circs.push({ x: R.ox + x, z: R.oz + z, r: 0.25, y0: R.oy, y1: R.oy + 0.8 }); }
function chair(R, x, z, f, col) { const K = kit(R, x, z, f); K.box('prop', -0.21, -0.21, 0.21, 0.21, 0.44, 0.49, col); K.box('prop', -0.21, -0.25, 0.21, -0.2, 0.49, 0.9, col); for (const [u, w] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) K.box('metal', u - 0.015, w - 0.015, u + 0.015, w + 0.015, 0, 0.44, GRAPH); R.circs.push({ x: R.ox + x, z: R.oz + z, r: 0.27, y0: R.oy, y1: R.oy + 0.9 }); }
function table(R, x0, z0, x1, z1, h, top, leg = GRAPH) { R.box('prop', x0, z0, x1, z1, h - 0.04, h, top, true); for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.06, z0 + 0.06], [x0 + 0.06, z1 - 0.06], [x1 - 0.06, z1 - 0.06]]) R.box('metal', x - 0.02, z - 0.02, x + 0.02, z + 0.02, 0, h - 0.04, leg); }
function roundTable(R, x, z, r, h, top) { R.drum('prop', x, z, r, h - 0.04, h, top, true, 18); R.drum('metal', x, z, 0.035, 0, h - 0.04, GRAPH, false, 8); R.drum('metal', x, z, 0.22, 0, 0.03, GRAPH, false, 12); }
function pendant(R, x, z, y, r, col, H) { R.box('metal', x - 0.006, z - 0.006, x + 0.006, z + 0.006, y + 0.2, H, BLACK); R.drum('prop', x, z, r, y + 0.12, y + 0.2, GRAPH, false, 14); R.drum('emit', x, z, r * 0.9, y, y + 0.12, col, false, 14); }
// A strip of neon along a wall, side 'left' | 'right' | 'back', at height y, a0..a1 along it.
function neon(R, side, a0, a1, y, col, k = 2.2) {
  const c = col.clone().multiplyScalar(k), W = R.W, D = R.D;
  if (side === 'back') R.box('emit', a0, D - 0.06, a1, D - 0.02, y, y + 0.05, c); else if (side === 'left') R.box('emit', -W / 2 + 0.02, a0, -W / 2 + 0.06, a1, y, y + 0.05, c); else R.box('emit', W / 2 - 0.06, a0, W / 2 - 0.02, a1, y, y + 0.05, c);
}
// Windows in the front wall either side of the door, the day bright through them.
function frontWindows(R, y0, y1, frame = GRAPH) {
  const W = R.W, day = C(0xd8ecff).multiplyScalar(1.8);
  for (const [a0, a1] of [[-W / 2 + 0.8, -1.6], [1.6, W / 2 - 0.8]]) {
    R.box('emit', a0, -0.02, a1, 0, y0, y1, day); const n = Math.max(1, Math.round((a1 - a0) / 1.6));
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; R.box('metal', a - 0.04, -0.02, a + 0.04, 0.05, y0 - 0.04, y1 + 0.04, frame); }
    for (const y of [y0 - 0.06, y1]) R.box('metal', a0, -0.01, a1, 0.06, y, y + 0.06, frame);
  }
}

// ---- A diner (pizza, tacos, burgers, sushi: the same plan, its own look and kitchen) ------------------------------------------------------------------
const DINERS = {
  DINER: { wall: 0x2f8f8a, low: 0xe8e2d4, accent: 0xd8323a, seat: 0xc8262e, top: 0xe8e6e0, fg: '#ff5a6a', menu: ['ALL DAY BREAKFAST', [['PANCAKE STACK', '6.50'], ['EGGS ANY STYLE', '5.95'], ['PATTY MELT', '8.25'], ['CHILI FRIES', '4.75'], ['MILKSHAKE', '4.50'], ['COFFEE, BOTTOMLESS', '2.00']]] },
  PIZZA: { wall: 0xf1ebe0, low: 0x2f6b3a, accent: 0xc8302a, seat: 0x2f6b3a, top: 0xf4f0e6, fg: '#ff6a4a', menu: ['WOOD FIRED', [['MARGHERITA', '11.00'], ['PEPPERONI', '13.00'], ['FOUR CHEESE', '13.50'], ['VEGETABLE', '12.00'], ['GARLIC BREAD', '4.50'], ['SLICE OF THE DAY', '3.75']]] },
  TACOS: { wall: 0xe0782e, low: 0x1f8a8a, accent: 0xf2c230, seat: 0x1f8a8a, top: 0xf0e2c4, fg: '#ffd84a', menu: ['TACO BAR', [['CARNITAS', '3.50'], ['CHICKEN TINGA', '3.25'], ['FISH, BAJA STYLE', '3.95'], ['BURRITO BOWL', '9.50'], ['CHIPS AND SALSA', '3.00'], ['HORCHATA', '2.75']]] },
  BURGERS: { wall: 0xb3202a, low: 0x1a1a1c, accent: 0xf2c230, seat: 0x1a1a1c, top: 0xe8e4dc, fg: '#ffd23a', menu: ['GRILLED TO ORDER', [['CLASSIC BURGER', '8.50'], ['DOUBLE CHEESE', '10.50'], ['BACON SMASH', '11.00'], ['VEGGIE BURGER', '9.00'], ['FRIES', '3.50'], ['ONION RINGS', '4.00']]] },
  SUSHI: { wall: 0x2a2522, low: 0x8a6a48, accent: 0xc8a46a, seat: 0x3a2e26, top: 0xc8a882, fg: '#f4d6a0', menu: ['SUSHI BAR', [['SALMON NIGIRI', '5.50'], ['TUNA ROLL', '7.00'], ['DRAGON ROLL', '12.50'], ['MISO SOUP', '3.00'], ['EDAMAME', '4.00'], ['GREEN TEA', '2.50']]] },
};
function diner(R, v, rnd) {
  const name = signName(v) || 'DINER', T = DINERS[name] || DINERS.DINER, W = 20, D = 14, H = 4; R.title = TITLES[name];
  R.shell(W, D, H, { floor: C(0xffffff), floorS: name === 'SUSHI' ? 3 : 1.2, wall: C(T.wall), trim: C(T.accent), ceil: C(0xf0ece4) });
  // A wainscot below the windows, in the second colour, with a chrome rail on top.
  for (const [x0, z0, x1, z1] of [[-W / 2, 0.02, -W / 2 + 0.05, D], [W / 2 - 0.05, 0.02, W / 2, D], [-W / 2, D - 0.05, W / 2, D]]) { R.box('prop', x0, z0, x1, z1, 0, 1.05, C(T.low)); R.box('metal', x0, z0, x1, z1, 1.05, 1.1, CHROME); }
  frontWindows(R, 0.95, 2.7);
  // The counter, across the back, stools in front of it; the kitchen behind, through the pass.
  const cz = D - 3.6, wood = name === 'SUSHI';
  R.slab('prop', -8, cz, 5, cz + 0.75, 0, 1.06, wood ? C(0x8a6a48) : C(T.low), wood ? C(0xd8b88a) : C(T.top));
  R.box('metal', -8, cz - 0.02, 5, cz, 0.12, 0.2, CHROME);
  for (let k = 0; k < 9; k++) stool(R, -7.2 + k * 1.45, cz - 0.55, C(T.seat));
  if (wood) for (let k = 0; k < 12; k++) { const x = -7.5 + k * 1.05; R.box('prop', x - 0.14, cz + 0.2, x + 0.14, cz + 0.5, 1.06, 1.08, BLACK); R.box('prop', x - 0.08, cz + 0.28, x + 0.08, cz + 0.42, 1.08, 1.12, k % 2 ? C(0xf06a4a) : C(0xf4f0e6)); }      // (plates of nigiri along the bar)
  else for (let k = 0; k < 4; k++) { const x = -6.5 + k * 3.2; R.drum('metal', x, cz + 0.35, 0.07, 1.06, 1.24, CHROME, false, 10); R.drum('prop', x + 0.4, cz + 0.4, 0.05, 1.06, 1.2, C(0xc8202a), false, 8); R.drum('prop', x + 0.55, cz + 0.4, 0.05, 1.06, 1.2, C(0xe8c030), false, 8); }   // (napkins, ketchup and mustard)
  // Behind the counter: a back bar, and the pass to the kitchen (lit), with the kitchen's fittings beyond.
  R.slab('prop', -8, D - 0.8, 5, D - 0.05, 0, 0.95, C(T.low), STEEL);
  R.box('prop', -8, D - 0.06, 5, D - 0.02, 1.4, 2.2, C(0x2a2a2a)); R.box('emit', -5.5, D - 0.07, 2.5, D - 0.05, 1.45, 2.15, C(0xfff2d8).multiplyScalar(1.3));
  R.box('metal', -5.5, D - 0.85, 2.5, D - 0.6, 1.42, 1.46, STEEL);
  if (name === 'PIZZA') { R.drum('prop', 6.6, D - 1.6, 1.25, 0, 1.0, C(0x9a3a2a), true, 20); R.drum('prop', 6.6, D - 1.6, 1.15, 1.0, 1.9, C(0xb8604a), false, 20); R.drum('prop', 6.6, D - 1.6, 0.7, 1.9, 2.35, C(0xb8604a), false, 16); R.box('emit', 6.15, D - 2.86, 7.05, D - 2.8, 0.95, 1.45, C(0xff7a2a).multiplyScalar(2.6)); R.box('prop', 6.35, D - 1.8, 6.85, D - 1.4, 2.35, H, C(0x5a5048)); }   // (the wood-fired oven, glowing)
  else { R.box('metal', 5.6, D - 1.2, 9.6, D - 0.1, 0, 0.92, STEEL, true); R.box('prop', 5.7, D - 1.1, 9.5, D - 0.2, 0.92, 0.96, BLACK); R.box('metal', 5.4, D - 1.4, 9.8, D - 0.05, 2.5, 3.0, STEEL); R.box('emit', 5.6, D - 1.3, 9.6, D - 1.25, 2.48, 2.5, C(0xffe8c0).multiplyScalar(1.6)); }   // (the griddle and its hood)
  // Booths down the left wall: high-backed benches facing each other over a table.
  const boothZ = [2.6, 5.0, 7.4, 9.8];
  for (const z of boothZ) {
    table(R, -W / 2 + 0.3, z - 0.45, -W / 2 + 1.7, z + 0.45, 0.76, C(T.top), CHROME);
    for (const s of [-1, 1]) { const bz = z + s * 0.95; R.box('prop', -W / 2 + 0.2, bz - 0.25, -W / 2 + 1.8, bz + 0.25, 0, 0.46, C(T.seat), true); R.box('prop', -W / 2 + 0.2, bz + s * 0.2 - 0.05, -W / 2 + 1.8, bz + s * 0.2 + 0.05, 0.46, 1.25, C(T.seat)); }
    R.drum('emit', -W / 2 + 1.0, z, 0.16, H - 1.3, H - 1.2, C(0xffd8a0).multiplyScalar(2), false, 12); R.box('metal', -W / 2 + 0.995, z - 0.005, -W / 2 + 1.005, z + 0.005, H - 1.2, H, BLACK);
  }
  // Tables on the right.
  for (const [x, z] of [[5.6, 3.2], [8.2, 3.2], [5.6, 6.6], [8.2, 6.6]]) { table(R, x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0.76, C(T.top), CHROME); chair(R, x, z - 0.75, 0, C(T.seat)); chair(R, x, z + 0.75, Math.PI, C(T.seat)); }
  // Neon along the walls; the name over the pass; the menu beside it.
  neon(R, 'left', 1, D - 1, 2.95, C(T.accent)); neon(R, 'right', 1, D - 1, 2.95, C(T.accent));
  nameBoard(R, name, -1.5, 2.55, D - 0.06, 4.2, 0, -1, T.fg);
  menuBoard(R, T.menu[0], T.menu[1], 4.1, 2.35, D - 0.06, 2.6, 1.4, 0, -1);
  for (const x of [-6, -2, 2]) R.panel(x, cz - 2.4, 1.2, 0.6, H, C(0xfff2dc), 2.6);
  R.light(-4, 3.2, 4, 0.8, 0xffe8c8); R.light(4, 3.2, 4, 0.7, 0xffe8c8); R.light(-2, 3.2, D - 2, 0.6, 0xfff2dc);
  plant(R, W / 2 - 0.6, 0.7, 1.2);
  people(R, [['cook', -1.5, D - 1.3, Math.PI], ['server', 1.5, cz - 1.1, 0, { route: [[1.5, cz - 1.1], [-W / 2 + 2.3, 5.0], [-W / 2 + 2.3, 9.8], [6.9, 5.0], [1.5, cz - 1.1]] }],
    ['diner', -W / 2 + 1.0, boothZ[0] - 0.85, 0, SIT], ['diner', -W / 2 + 1.0, boothZ[0] + 0.85, Math.PI, SIT], ['diner', -W / 2 + 1.0, boothZ[2] + 0.85, Math.PI, SIT],
    ['diner', -4.3, cz - 0.6, 0, { sit: 'sit', seat: 0.74 }], ['diner', 5.6, 6.6 - 0.75, 0, SIT]]);
}

// ---- A café (coffee, donuts, a bakery) ---------------------------------------------------------------------------------------------------------------
const CAFES = {
  COFFEE: { wall: 0x3c4a3e, top: 0x8a6a48, fg: '#f2d8a8', cake: [0x6a4028, 0xd8b078, 0xf2e8d8], menu: ['ESPRESSO BAR', [['ESPRESSO', '2.20'], ['FLAT WHITE', '3.40'], ['CAPPUCCINO', '3.30'], ['COLD BREW', '3.80'], ['CROISSANT', '2.60'], ['BANANA BREAD', '3.00']]] },
  DONUTS: { wall: 0xf2a0b8, top: 0xf4f0ea, fg: '#ff4fa8', cake: [0xf27aa8, 0x6a3a20, 0xf4e0a0], menu: ['FRESH ALL DAY', [['GLAZED RING', '1.50'], ['CHOCOLATE FROSTED', '1.80'], ['JAM FILLED', '1.90'], ['MAPLE BAR', '2.10'], ['DOZEN BOX', '14.00'], ['DRIP COFFEE', '1.75']]] },
  BAKERY: { wall: 0xe8dcc4, top: 0xa8805a, fg: '#c86a2a', cake: [0xd8a060, 0xb87a40, 0xf0d8a8], menu: ['BAKED THIS MORNING', [['SOURDOUGH LOAF', '5.50'], ['BAGUETTE', '2.80'], ['CINNAMON BUN', '3.20'], ['APPLE TART', '3.60'], ['PAIN AU CHOCOLAT', '2.70'], ['TEA', '2.00']]] },
};
function cafe(R, v, rnd) {
  const name = signName(v) || 'COFFEE', T = CAFES[name] || CAFES.COFFEE, W = 14, D = 11, H = 3.6; R.title = TITLES[name];
  R.shell(W, D, H, { floor: C(0xffffff), floorS: 2.4, wall: C(T.wall), trim: C(0x2a2018), ceil: C(0xf2eee6) });
  frontWindows(R, 0.5, 2.8, C(0x2a2018));
  // The counter along the right, with the glass case of cakes at its front end; the espresso machine and the grinder on the back counter.
  const cx0 = 1.6, cx1 = 6.8, cz0 = 5.0, cz1 = 5.8;
  R.slab('wood', cx0, cz0, cx1, cz1, 0, 1.0, C(T.top), C(0x2a2522));
  glassBox(R, cx0 + 0.1, cz0 - 0.05, cx0 + 2.6, cz1 - 0.1, 1.0, 1.5); R.box('emit', cx0 + 0.1, cz0, cx0 + 2.6, cz1 - 0.15, 1.46, 1.48, C(0xfff2d8).multiplyScalar(1.4));
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const x = cx0 + 0.3 + k * 0.33, z = cz0 + 0.2 + r * 0.3, c = C(T.cake[(k + r) % 3]); if (name === 'DONUTS') { R.drum('prop', x, z, 0.12, 1.03 + r * 0.0, 1.09, c, false, 12); R.drum('prop', x, z, 0.04, 1.09, 1.091, C(0x2a1a10), false, 8); } else R.box('prop', x - 0.12, z - 0.1, x + 0.12, z + 0.1, 1.03, 1.03 + 0.06 + 0.06 * ((k + r) % 2), c); }
  R.slab('wood', 1.0, D - 0.7, W / 2 - 0.05, D - 0.05, 0, 0.92, C(T.top), C(0x2a2522));
  R.box('metal', 3.0, D - 0.65, 4.2, D - 0.15, 0.92, 1.42, STEEL); R.box('prop', 3.05, D - 0.7, 4.15, D - 0.62, 1.1, 1.35, BLACK); for (const x of [3.3, 3.9]) R.drum('metal', x, D - 0.75, 0.04, 1.0, 1.08, CHROME, false, 8);
  R.box('prop', 4.6, D - 0.55, 4.9, D - 0.25, 0.92, 1.35, BLACK); R.drum('prop', 4.75, D - 0.4, 0.1, 1.35, 1.55, C(0x5a3a20), false, 10);
  for (let k = 0; k < 2; k++) R.goods(1.2, D - 0.06, W / 2 - 0.3, D - 0.06, 1.7 + k * 0.42, 2.06 + k * 0.42, 0, -1);
  nameBoard(R, name, 3.9, 2.45, D - 0.06, 3.2, 0, -1, T.fg);
  menuBoard(R, T.menu[0], T.menu[1], -1.6, 1.6, D - 0.06, 2.6, 1.5, 0, -1);
  // Seats: a bench along the left wall with small tables before it, round tables in the middle, stools at a ledge in the window.
  R.box('wood', -W / 2 + 0.05, 2.2, -W / 2 + 0.6, D - 1.2, 0, 0.46, C(T.top), true); R.box('prop', -W / 2 + 0.05, 2.2, -W / 2 + 0.15, D - 1.2, 0.46, 1.1, C(0x6a4a3a));
  for (const z of [3.2, 5.4, 7.6]) { table(R, -W / 2 + 0.9, z - 0.35, -W / 2 + 1.6, z + 0.35, 0.74, C(0xece6da)); chair(R, -W / 2 + 2.1, z, -Math.PI / 2, C(0x2a2522)); }
  for (const [x, z] of [[-2.2, 3.6], [-2.2, 6.6]]) { roundTable(R, x, z, 0.38, 0.74, C(0xece6da)); chair(R, x - 0.65, z, Math.PI / 2, C(0x2a2522)); chair(R, x + 0.65, z, -Math.PI / 2, C(0x2a2522)); }
  R.box('wood', -W / 2 + 0.8, 0.05, -1.7, 0.4, 0, 1.05, C(T.top), true); for (let k = 0; k < 4; k++) stool(R, -W / 2 + 1.4 + k * 1.1, 0.85, C(0x2a2522));
  for (const x of [-4, -1, 2, 5]) pendant(R, x, 4.4, 2.5, 0.16, C(0xffd8a0).multiplyScalar(2.2), H);
  R.light(-3, 2.8, 4, 0.7, 0xffe2b8); R.light(3.5, 2.8, 7, 0.7, 0xffe2b8);
  plant(R, W / 2 - 0.6, 0.7, 1.3); plant(R, -W / 2 + 0.5, D - 0.6, 1.6);
  people(R, [['barista', 4.3, 7.6, Math.PI], ['barista', 2.4, 6.6, Math.PI], ['customer', 3.6, 4.2, 0],
    ['customer', -W / 2 + 0.4, 5.4, Math.PI / 2, SIT], ['customer', -2.85, 3.6, Math.PI / 2, SIT], ['customer', -1.55, 6.6, -Math.PI / 2, SIT], ['customer', -W / 2 + 2.5, 0.85, Math.PI, { sit: 'sit', seat: 0.74 }]]);
}

// ---- A launderette ----------------------------------------------------------------------------------------------------------------------------------
// A front-loading machine facing (fx: +1 or -1 along x / fz along z) from its middle; `two`: a dryer stacked on top.
function washer(R, x, z, f, dryer = false, y = 0, running = false) {
  const K = kit(R, x, z, f), h = 0.85;
  K.box('prop', -0.3, -0.3, 0.3, 0.3, y, y + h, WHITE, y === 0);
  K.box('prop', -0.3, 0.3, 0.3, 0.31, y + h - 0.14, y + h - 0.02, C(0xd8dcde)); K.box('emit', 0.12, 0.31, 0.24, 0.315, y + h - 0.1, y + h - 0.06, C(0x5dff8a).multiplyScalar(running ? 2 : 0.4));
  const [dx, dz] = K.P(0, 0.31); const door = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 22), new THREE.MeshStandardMaterial({ color: running ? 0x7a8ea0 : 0x2a3036, roughness: 0.1, metalness: 0.2 }));
  const dir = new THREE.Vector3(Math.sin(f), 0, Math.cos(f)); door.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); door.position.set(R.ox + dx, R.oy + y + 0.4, R.oz + dz); R.loose.push(door);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.25, metalness: 1 })); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); ring.position.copy(door.position); R.loose.push(ring);
}
function laundry(R, v, rnd) {
  const W = 14, D = 12, H = 3.2;
  R.shell(W, D, H, { floor: C(0xffffff), floorS: 1.4, wall: C(0xdfe8ea), trim: C(0x3a7ab0), ceil: C(0xf4f4f2) });
  frontWindows(R, 0.4, 2.6);
  // Washers down the left wall; dryers two high along the back.
  for (let k = 0; k < 8; k++) washer(R, -W / 2 + 0.35, 2.0 + k * 0.72, Math.PI / 2, false, 0, k % 3 === 1);
  for (let k = 0; k < 9; k++) { const x = -3.2 + k * 0.72; washer(R, x, D - 0.35, Math.PI, true, 0, k % 4 === 0); washer(R, x, D - 0.35, Math.PI, true, 0.88, k % 3 === 2); }
  R.box('prop', -3.6, D - 0.7, 3.3, D - 0.02, 1.76, 1.82, C(0xd8dcde)); R.block(-3.6, D - 0.7, 3.3, D - 0.02, 0, 1.8);
  // The folding table in the middle, a basket or two; chairs along the right; the soap machine and a change machine by the door.
  table(R, -2.6, 4.2, 1.2, 5.4, 0.9, C(0xe8eaec), STEEL);
  for (const [x, z, c] of [[-1.6, 4.8, 0x3a8ad8], [0.4, 4.7, 0xe85a4a]]) { R.box('prop', x - 0.3, z - 0.2, x + 0.3, z + 0.2, 0.9, 1.18, C(c)); R.box('prop', x - 0.26, z - 0.16, x + 0.26, z + 0.16, 1.18, 1.22, C(0xf2f0ea)); }
  for (let k = 0; k < 6; k++) chair(R, W / 2 - 0.45, 2.6 + k * 0.72, -Math.PI / 2, C([0xe8c030, 0x3a8ad8, 0xe85a4a][k % 3]));
  R.box('prop', W / 2 - 0.7, D - 1.5, W / 2 - 0.05, D - 0.6, 0, 1.75, C(0x2a6ab0), true); R.box('emit', W / 2 - 0.71, D - 1.4, W / 2 - 0.7, D - 0.7, 1.0, 1.6, C(0xfff2c8).multiplyScalar(1.5));
  R.box('prop', W / 2 - 0.6, 1.0, W / 2 - 0.05, 1.6, 0, 1.6, C(0x9aa0a6), true); R.box('emit', W / 2 - 0.61, 1.1, W / 2 - 0.6, 1.5, 1.1, 1.4, C(0x8affb0).multiplyScalar(1.2));
  // A television high on the right wall, a notice board.
  R.box('prop', W / 2 - 0.12, 6.4, W / 2 - 0.04, 7.8, 2.0, 2.8, BLACK); R.gb.screen.quad([R.ox + W / 2 - 0.125, R.oy + 2.05, R.oz + 6.45], [0, 0, 1.3], [0, 0.7, 0], 0, 0, 1, 1, new THREE.Color(0.85, 0.85, 0.85));
  menuBoard(R, 'PRICES', [['WASH, 8 KG', '4.00'], ['WASH, 14 KG', '6.50'], ['DRY, 10 MIN', '1.00'], ['SOAP', '0.75'], ['SERVICE WASH', '12.00']], -5.2, 1.4, D - 0.06, 1.6, 1.3, 0, -1, '#1a2a3a', '#f2f4f2', '#2a6ab0');
  nameBoard(R, 'LAUNDRY', 0, 2.25, D - 0.06, 3.0, 0, -1, '#4ff3ff');
  for (const [x, z] of [[-3, 3], [3, 3], [-3, 8], [3, 8]]) R.panel(x, z, 1.4, 0.5, H, C(0xf4fbff), 2.8);
  R.light(-2, 2.6, 4, 0.7, 0xf2f8ff); R.light(2.5, 2.6, 8, 0.6, 0xf2f8ff);
  people(R, [['waiting', W / 2 - 0.45, 3.32, -Math.PI / 2, SIT], ['waiting', W / 2 - 0.45, 5.48, -Math.PI / 2, SIT], ['folding', -0.6, 3.6, 0], ['loading', -W / 2 + 1.1, 5.0, -Math.PI / 2]]);
}

// ---- A bowling alley ------------------------------------------------------------------------------------------------------------------------------
function bowling(R, v, rnd) {
  const W = 32, D = 38, H = 6, lanes = 8, pitch = 1.65, L0 = 15, LD = D - 1.4, x0 = -(lanes * pitch) / 2 - 1.5;
  R.shell(W, D, H, { floor: C(0xffffff), floorS: 2, wall: C(0x1a1830), trim: C(0x6a2aa8), ceil: C(0x14121c) });
  // The lanes: maple, gutters either side, the foul line; the approach before them. Walkable (a deck at their height).
  for (let i = 0; i < lanes; i++) {
    const cx = x0 + pitch / 2 + i * pitch;
    R.box('wood', cx - 0.53, L0 - 4.5, cx + 0.53, LD, 0, 0.06, C(0xf2dcb0));
    for (const s of [-1, 1]) R.box('metal', cx + s * 0.53 - (s > 0 ? 0 : 0.24), L0, cx + s * 0.53 + (s > 0 ? 0.24 : 0), LD, 0, 0.02, C(0x2a2a30));
    R.box('prop', cx - 0.53, L0 - 0.02, cx + 0.53, L0 + 0.02, 0.06, 0.065, C(0x1a1a1a));
    for (let k = 0; k < 7; k++) R.box('prop', cx - 0.3 + k * 0.1, L0 + 4.4, cx - 0.27 + k * 0.1, L0 + 4.5, 0.06, 0.063, C(0x6a3a20));      // (the target arrows)
    // The pins: ten, in their triangle, at the far end.
    const pz = LD - 1.0; let n = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++, n++) { const x = cx + (c - r / 2) * 0.3, z = pz + r * 0.26; R.drum('prop', x, z, 0.06, 0.06, 0.44, WHITE, false, 10); R.drum('prop', x, z, 0.062, 0.33, 0.36, C(0xc8202a), false, 10); }
  }
  R.deck(x0, L0 - 4.5, x0 + lanes * pitch, LD, 0.06);
  // The pinsetters' masking over the far end, lit, in colours; dark beyond.
  R.box('prop', x0 - 0.3, LD - 0.2, x0 + lanes * pitch + 0.3, LD, 1.0, 3.2, C(0x0c0b14));
  for (let i = 0; i < lanes; i++) { const cx = x0 + pitch / 2 + i * pitch, col = C([0xff4fa8, 0x4ff3ff, 0xffd23f, 0x7aff6a][i % 4]); R.box('emit', cx - 0.7, LD - 0.22, cx + 0.7, LD - 0.2, 1.6, 2.9, col.multiplyScalar(1.3)); }
  // Ball returns between the pairs of lanes, with balls on them; seats behind; scores over the lanes.
  const BALL = [0x1a3a8a, 0xc8202a, 0x2a8a3a, 0x6a2aa8, 0xf2a020, 0x111111];
  for (let p = 0; p < lanes / 2; p++) {
    const cx = x0 + pitch * (2 * p + 1);
    R.box('prop', cx - 0.3, L0 - 6.4, cx + 0.3, L0 - 4.6, 0, 0.75, C(0x2a2838), true); R.box('metal', cx - 0.28, L0 - 6.3, cx + 0.28, L0 - 4.7, 0.75, 0.8, CHROME);
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: BALL[(p * 3 + k) % BALL.length], roughness: 0.15, metalness: 0.1 })); b.position.set(R.ox + cx, R.oy + 0.91, R.oz + L0 - 6.1 + k * 0.38); R.loose.push(b); }
    R.box('prop', cx - 1.2, L0 - 3.0, cx + 1.2, L0 - 2.95, 3.3, 4.3, BLACK); R.gb.screen.quad([R.ox + cx + 1.15, R.oy + 3.35, R.oz + L0 - 3.06], [-2.3, 0, 0], [0, 0.9, 0], 0, 0, 1, 1, new THREE.Color(0.9, 0.9, 0.9));
    R.box('metal', cx - 0.01, L0 - 3.0, cx + 0.01, L0 - 2.96, 4.3, H, BLACK);
    sofa(R, cx, L0 - 8.2, Math.PI, 2.6, C([0x6a2aa8, 0x1f6a8a][p % 2]));
  }
  // At the front: the shoe counter (right) with its cubbyholes of shoes, a snack bar (left), tables.
  R.slab('prop', 7.5, 3.0, 14.5, 3.8, 0, 1.05, C(0x2a2838), C(0xe8e4dc)); R.box('prop', 7.5, 0.4, 14.5, 0.9, 0, 2.6, C(0x3a3448), true);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) { const x = 7.8 + k * 0.55, y = 0.5 + r * 0.5; R.box('prop', x, 0.88, x + 0.45, 0.92, y, y + 0.4, C(0x1a1820)); R.box('prop', x + 0.06, 0.8, x + 0.39, 0.89, y + 0.05, y + 0.2, C([0xc8202a, 0x1a3a8a, 0xe8e4dc][(k + r) % 3])); }
  nameBoard(R, 'SHOES', 11, 2.8, 0.92, 2.6, 0, 1, '#ffd23f');
  R.slab('prop', -14.5, 3.0, -8.5, 3.8, 0, 1.05, C(0x6a2aa8), C(0xe8e4dc)); for (let k = 0; k < 5; k++) stool(R, -14 + k * 1.2, 2.4, C(0xc8202a));
  menuBoard(R, 'SNACK BAR', [['HOT DOG', '3.50'], ['NACHOS', '4.50'], ['PIZZA SLICE', '3.00'], ['POPCORN', '2.50'], ['SODA', '2.00']], -11.5, 2.0, 0.08, 2.6, 1.4, 0, 1);
  for (const [x, z] of [[-6, 5.5], [-3, 5.5], [3, 5.5], [6, 5.5]]) { roundTable(R, x, z, 0.45, 0.74, C(0xe8e4dc)); chair(R, x - 0.75, z, Math.PI / 2, C(0x2a2838)); chair(R, x + 0.75, z, -Math.PI / 2, C(0x2a2838)); }
  nameBoard(R, 'BOWLING', 0, 4.4, D - 0.06, 6, 0, -1, '#ff4fa8');
  for (const s of ['left', 'right']) neon(R, s, 2, D - 2, 3.6, C(0x6a2aa8), 2.6);
  for (let i = 0; i < lanes; i += 2) R.panel(x0 + pitch * (i + 1), L0 + 3, 1.4, 6, H, C(0xfff2e0), 1.6);
  R.light(0, 4.5, 6, 0.8, 0xffe8d0); R.light(0, 4.5, 22, 0.7, 0xd8c8ff); R.light(0, 3.5, D - 4, 0.6, 0xfff2e0); R.light(-11, 3, 3, 0.5, 0xffd8a8);
  people(R, [['bowler', x0 + pitch * 0.5, L0 - 1.6, 0, { y: 0.06 }], ['bowler', x0 + pitch * 3.5, L0 - 1.2, 0, { y: 0.06 }], ['bowler', x0 + pitch * 5.5, L0 - 2.0, 0.2, { y: 0.06 }],
    ['friend', x0 + pitch * 1 - 0.6, L0 - 8.15, 0, SIT], ['friend', x0 + pitch * 3 + 0.4, L0 - 8.15, 0, SIT], ['friend', x0 + pitch * 5, L0 - 8.15, 0, SIT],
    ['staff', 11, 2.4, Math.PI], ['staff', -11.5, 4.4, Math.PI], ['snacker', -12.8, 2.4, Math.PI, { sit: 'sit', seat: 0.74 }]]);
}

// ---- A tyre shop and garage ---------------------------------------------------------------------------------------------------------------------
function garage(R, v, rnd) {
  const name = signName(v) || 'GARAGE', W = 24, D = 18, H = 6.2; R.title = TITLES[name];
  R.shell(W, D, H, { floor: C(0xffffff), floorS: 3, wall: C(0xd8dadc), trim: C(0xc82a2a), ceil: C(0xb8bcc0) });
  // A roll-up door in the back wall for each bay (shut, the day showing under it), the bays marked on the floor.
  for (const cx of [-5.5, 3.5]) {
    R.box('metal', cx - 2.2, D - 0.12, cx + 2.2, D - 0.02, 0.06, 4.0, C(0xa8acb0)); for (let k = 0; k < 16; k++) R.box('metal', cx - 2.2, D - 0.14, cx + 2.2, D - 0.12, 0.25 * k + 0.1, 0.25 * k + 0.13, C(0x8a8e92));
    R.box('emit', cx - 2.2, D - 0.13, cx + 2.2, D - 0.11, 0, 0.06, C(0xd8ecff).multiplyScalar(2.2));
    for (const s of [-1, 1]) R.box('prop', cx + s * 2.0 - 0.06, 5, cx + s * 2.0 + 0.06, D - 0.5, 0, 0.005, C(0xf2c230));
    // The lift: two posts with their arms swung in, the yellow and black base plates.
    for (const s of [-1, 1]) { R.box('metal', cx + s * 1.7 - 0.18, 10.2, cx + s * 1.7 + 0.18, 10.6, 0, 3.6, C(0x2a5ab0), true); R.box('metal', cx + s * 1.7 - 0.25, 10.1, cx + s * 1.7 + 0.25, 10.7, 0, 0.03, C(0xf2c230)); R.box('metal', cx + s * 1.7 - 0.04, 9.0, cx + s * 1.7 + 0.04, 11.8, 0.18, 0.26, GRAPH); }
    R.box('metal', cx - 1.9, 10.3, cx + 1.9, 10.5, 3.6, 3.75, C(0x2a5ab0));
  }
  // A car up on the near lift: a body of boxes, its wheels.
  const car = (cx, cz, y, col) => {
    R.box('prop', cx - 0.9, cz - 2.2, cx + 0.9, cz + 2.2, y + 0.3, y + 0.95, C(col)); R.box('prop', cx - 0.8, cz - 1.0, cx + 0.8, cz + 0.9, y + 0.95, y + 1.4, C(col));
    R.box('prop', cx - 0.78, cz - 1.05, cx + 0.78, cz - 0.98, y + 0.98, y + 1.36, C(0x1a2a3a)); R.box('prop', cx - 0.78, cz + 0.88, cx + 0.78, cz + 0.94, y + 0.98, y + 1.36, C(0x1a2a3a));
    for (const [u, w] of [[-0.85, -1.4], [0.85, -1.4], [-0.85, 1.45], [0.85, 1.45]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 })); t.rotation.z = Math.PI / 2; t.position.set(R.ox + cx + u, R.oy + y + 0.33, R.oz + cz + w); R.loose.push(t); }
  };
  car(-5.5, 10.4, 1.7, 0x8a1a22); car(3.5, 10.4, 0, 0x2a4a6a); R.block(2.5, 8.0, 4.5, 12.8, 0, 1.4);
  // A wall of tyres (on racks, standing up) down the left side; stacks of them by the counter.
  const tyres = [], tg = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18), tm = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 });
  for (let r = 0; r < 3; r++) { R.box('metal', -W / 2 + 0.05, 1.0, -W / 2 + 0.7, 9.0, 0.02 + r * 0.85, 0.06 + r * 0.85, C(0xc82a2a)); for (let k = 0; k < 28; k++) tyres.push([-W / 2 + 0.38, 0.4 + r * 0.85, 1.2 + k * 0.28, 0]); }
  for (const [x, z, n] of [[7.0, 2.2, 5], [7.8, 2.2, 4], [7.4, 3.0, 6]]) for (let k = 0; k < n; k++) tyres.push([x, 0.11 + k * 0.22, z, 1]);
  const im = new THREE.InstancedMesh(tg, tm, tyres.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
  tyres.forEach(([x, y, z, flat], i) => { q.setFromEuler(new THREE.Euler(0, 0, flat ? 0 : Math.PI / 2)); M.compose(new THREE.Vector3(R.ox + x, R.oy + y, R.oz + z), q, s1); im.setMatrixAt(i, M); });
  im.castShadow = true; R.loose.push(im); R.block(-W / 2, 1, -W / 2 + 0.75, 9.1, 0, 2.6);
  for (const [x, z] of [[7.0, 2.2], [7.8, 2.2], [7.4, 3.0]]) R.circs.push({ x: R.ox + x, z: R.oz + z, r: 0.36, y0: R.oy, y1: R.oy + 1.3 });
  // Workbenches and red tool chests along the right; a compressor; oil drums.
  R.slab('metal', W / 2 - 0.8, 6, W / 2 - 0.05, 12, 0, 0.92, C(0x5a5e62), C(0x8a6a48));
  R.box('prop', W / 2 - 0.06, 6.2, W / 2 - 0.02, 11.8, 1.1, 2.3, C(0x9aa0a6)); for (let k = 0; k < 14; k++) R.box('metal', W / 2 - 0.12, 6.4 + k * 0.38, W / 2 - 0.06, 6.46 + k * 0.38, 1.4 + (k % 3) * 0.25, 1.6 + (k % 3) * 0.25 + 0.2, GRAPH);       // (tools on the pegboard)
  for (const z of [12.6, 13.5]) { R.box('prop', W / 2 - 0.75, z - 0.4, W / 2 - 0.05, z + 0.4, 0, 1.1, C(0xc82a2a), true); for (let k = 0; k < 6; k++) R.box('metal', W / 2 - 0.76, z - 0.35, W / 2 - 0.74, z + 0.35, 0.12 + k * 0.16, 0.14 + k * 0.16, CHROME); }
  R.drum('prop', W / 2 - 0.6, 14.9, 0.32, 0, 0.9, C(0xc82a2a), true, 16); R.drum('prop', W / 2 - 0.6, 14.9, 0.2, 0.9, 1.3, C(0x2a2d32), false, 12);
  for (const [x, z, c] of [[W / 2 - 0.5, 16.2, 0x2a5ab0], [W / 2 - 1.15, 16.4, 0x2a5ab0], [W / 2 - 0.5, 16.95, 0x2a8a3a]]) R.drum('prop', x, z, 0.29, 0, 0.88, C(c), true, 16);
  // The parts counter by the door, with a till, shelves of boxed parts behind it, a waiting bench.
  R.slab('prop', 3.0, 3.2, 6.2, 4.0, 0, 1.05, C(0x3a3e44), C(0xd8d4cc)); R.box('prop', 3.6, 3.4, 4.1, 3.8, 1.05, 1.32, BLACK);
  for (let k = 0; k < 4; k++) R.goods(2.6, 6.0, 6.6, 6.0, 0.3 + k * 0.45, 0.7 + k * 0.45, 0, -1); R.box('metal', 2.6, 6.0, 6.6, 6.4, 0, 2.2, C(0x5a5e62), true);
  R.box('prop', -3.8, 0.3, -1.6, 0.75, 0, 0.45, C(0x2a2d32), true); R.box('prop', -3.8, 0.3, -1.6, 0.4, 0.45, 0.95, C(0x2a2d32));
  nameBoard(R, name, 4.6, 3.6, 6.42, 3.8, 0, -1, '#ffd23a');
  menuBoard(R, 'SERVICES', [['TYRE FITTING', '15.00'], ['OIL CHANGE', '39.00'], ['BRAKE PADS', '85.00'], ['WHEEL ALIGNMENT', '49.00'], ['MOT TEST', '54.00']], -2.7, 1.6, 0.08, 2.2, 1.4, 0, 1, '#f2f0ea', '#1a1c20', '#ffd23a');
  for (const x of [-6, 0, 6]) for (const z of [4, 10, 15]) R.panel(x, z, 1.8, 0.3, H, C(0xf4fbff), 2.6);
  R.light(-5.5, 4.5, 9, 0.9, 0xf2f8ff); R.light(4, 4.5, 9, 0.8, 0xf2f8ff); R.light(4, 3, 3, 0.5, 0xfff2dc);
  people(R, [['mechanic', -5.5, 11.6, Math.PI, { key: 'denim' }], ['mechanic', W / 2 - 1.2, 9.0, -Math.PI / 2, { key: 'tee' }], ['clerk', 4.6, 4.7, Math.PI], ['customer', 4.6, 2.5, 0], ['waiting', -2.7, 0.55, 0, SIT]]);
}

// ---- A motel's reception ------------------------------------------------------------------------------------------------------------------------
function motel(R, v, rnd) {
  const W = 12, D = 10, H = 3;
  R.shell(W, D, H, { floor: C(0xffffff), floorS: 1.6, wall: C(0xb89a6a), trim: C(0x4a3424), ceil: C(0xf0ead8) });
  // Wood panelling to the dado, a frieze of colour above.
  for (const [x0, z0, x1, z1] of [[-W / 2, 0.02, -W / 2 + 0.04, D], [W / 2 - 0.04, 0.02, W / 2, D], [-W / 2, D - 0.04, W / 2, D]]) R.box('wood', x0, z0, x1, z1, 0, 1.2, C(0x8a6a48));
  frontWindows(R, 0.9, 2.4, C(0x4a3424));
  // The desk, a bell and a register on it, a board of keys behind, a door marked OFFICE.
  R.slab('wood', -1.5, 6.2, 3.5, 6.9, 0, 1.08, C(0x6a4a30), C(0xd8c8a8)); R.drum('metal', 0, 6.45, 0.07, 1.08, 1.14, C(0xc9a24a), false, 12); R.box('prop', 1.6, 6.4, 2.2, 6.8, 1.08, 1.3, BLACK);
  R.box('wood', -0.8, D - 0.08, 2.8, D - 0.04, 1.3, 2.2, C(0x5a3a24)); for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const x = -0.6 + k * 0.44, y = 1.45 + r * 0.26; R.box('metal', x - 0.01, D - 0.12, x + 0.01, D - 0.08, y, y + 0.05, C(0xc9a24a)); if ((k * 3 + r) % 4) R.box('prop', x - 0.04, D - 0.11, x + 0.04, D - 0.09, y - 0.14, y - 0.02, C(0xd8c070)); }
  R.box('wood', 3.6, D - 0.06, 4.6, D - 0.02, 0, 2.1, C(0x5a3a24));
  nameBoard(R, 'MOTEL', -3.6, 1.7, D - 0.06, 2.6, 0, -1, '#ff4fa8');
  menuBoard(R, 'ROOMS', [['SINGLE, A NIGHT', '49.00'], ['DOUBLE, A NIGHT', '64.00'], ['WEEKLY RATE', '280.00'], ['CHECK OUT', '11 AM'], ['VACANCY', 'YES']], W / 2 - 0.06, 1.3, 5.0, 1.6, 1.2, -1, 0, '#f2e8d0', '#2a1e16', '#ff4fa8');
  // The corridor to the rooms (a dark opening at the side), a vending machine and an ice machine, two chairs and a table with leaflets.
  R.box('prop', -W / 2 + 0.02, 6.6, -W / 2 + 0.05, 8.8, 0, 2.3, C(0x14100c)); R.box('emit', -W / 2 + 0.05, 7.4, -W / 2 + 0.06, 8.0, 2.35, 2.5, C(0x5dff8a).multiplyScalar(1.5));
  R.box('prop', W / 2 - 0.85, 1.0, W / 2 - 0.05, 1.9, 0, 1.85, C(0xc8202a), true); R.box('emit', W / 2 - 0.86, 1.1, W / 2 - 0.85, 1.8, 0.7, 1.75, C(0xf2f4ff).multiplyScalar(1.5));
  R.box('prop', W / 2 - 0.8, 2.2, W / 2 - 0.05, 2.9, 0, 1.3, C(0xd8dcde), true);
  for (const z of [2.4, 3.6]) chair(R, -W / 2 + 0.6, z, Math.PI / 2, C(0x6a3a2a)); table(R, -W / 2 + 0.3, 4.2, -W / 2 + 1.0, 4.8, 0.5, C(0x8a6a48)); R.box('prop', -W / 2 + 0.4, 4.3, -W / 2 + 0.9, 4.7, 0.5, 0.53, C(0xe8d8b0));
  plant(R, 4.8, 7.6, 1.3);
  // A sofa under the window, a brochure rack, a coffee station, a water cooler, a brass luggage cart, a ceiling fan.
  sofa(R, -3.0, 0.75, 0, 2.2, C(0x6a3a2a));
  R.box('wood', -W / 2 + 0.05, 5.4, -W / 2 + 0.35, 6.2, 0, 1.6, C(0x5a3a24), true); for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) R.box('prop', -W / 2 + 0.3, 5.48 + k * 0.25, -W / 2 + 0.36, 5.68 + k * 0.25, 0.3 + r * 0.33, 0.55 + r * 0.33, C([0x3a8ad8, 0xe8c030, 0xd8323a, 0x2a8a3a][(r + k) % 4]));
  table(R, 3.0, 0.4, 4.4, 0.9, 0.9, C(0x8a6a48)); R.drum('metal', 3.4, 0.65, 0.09, 0.9, 1.15, BLACK, false, 10); R.drum('prop', 3.9, 0.65, 0.05, 0.9, 1.0, WHITE, false, 8); R.drum('prop', 4.1, 0.65, 0.05, 0.9, 1.0, WHITE, false, 8);
  R.box('prop', W / 2 - 0.5, 3.4, W / 2 - 0.1, 3.8, 0, 1.05, WHITE, true); R.drum('prop', W / 2 - 0.3, 3.6, 0.15, 1.05, 1.45, C(0x8ac8ff), false, 14);
  for (const s of [-1, 1]) R.box('metal', 4.2 + s * 0.4 - 0.02, 6.0, 4.2 + s * 0.4 + 0.02, 6.04, 0.1, 1.8, C(0xc9a24a)); R.box('metal', 3.75, 5.7, 4.65, 6.3, 0.1, 0.16, C(0x8a1a22), true); R.box('metal', 3.8, 6.0, 4.6, 6.04, 1.76, 1.8, C(0xc9a24a));
  R.drum('metal', 0, 3.4, 0.12, H - 0.35, H - 0.2, C(0x5a3a24), false, 10); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, ex = Math.cos(a) * 0.55, ez = Math.sin(a) * 0.55; R.box('wood', Math.min(0, ex) - 0.07 * Math.abs(Math.sin(a)), 3.4 + Math.min(0, ez) - 0.07 * Math.abs(Math.cos(a)), Math.max(0, ex) + 0.07 * Math.abs(Math.sin(a)), 3.4 + Math.max(0, ez) + 0.07 * Math.abs(Math.cos(a)), H - 0.3, H - 0.28, C(0x8a6a48)); }
  pendant(R, 1, 4.8, 2.1, 0.18, C(0xffd8a0).multiplyScalar(2), H); R.light(0, 2.4, 4, 0.7, 0xffdcb0);
  people(R, [['clerk', 1.0, 7.6, Math.PI], ['guest', 1.4, 5.4, 0], ['guest', -W / 2 + 0.6, 3.6, Math.PI / 2, SIT], ['guest', -3.4, 0.77, 0, { sit: 'sofa', seat: 0.42 }]]);
}

export const SHOP_PLANS = { diner, cafe, laundry, bowling, garage, motel };
