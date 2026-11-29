// The story: SUNSET CITY — HOMECOMING. An original crime saga in five chapters, told in missions you start by walking into a marker on the street (a
// glowing column with a letter: the first letter of who is waiting there). You are Ace, back in Sunset City after five years driving for crews up north,
// because someone burned down the garage of the man who raised you. Silas Crane, a property developer, is buying Old Town by fire, and a crooked
// detective, Vance, keeps the police off his back.
//
//   Chapter 1  HOME AGAIN    Dez and Mama Lu; the men who lit the fire; money to rebuild.
//   Chapter 2  STREETS       four gangs, each with its own boss, its own initiation and its own perk. Join one (the others become your rivals).
//   Chapter 3  BIG SCORES    Crane's ledger, his jewellers, his casino, his bank.
//   Chapter 4  WINGS         learning to fly at the desert airfield; stealing Crane's jet.
//   Chapter 5  THE CROWN     every cop in the city after you; Vance; Crane himself.
//
// A mission is a list of steps (go somewhere, get in something, fight, chase and wreck a car, rob a kind of place, lose the police, fly through rings,
// land), with talk between them: face to face (the letterbox comes down, the camera cuts between the two of you) or on the phone (subtitles only). Fail
// (knocked out, arrested, out of time, the target gets away, the plane wrecked) and the marker is back where it was, to try again.
//
// The gangs hold their own turf. Their people hang about outside their boss's place; walk into a rival gang's turf and some of them come for you.
// Progress is kept with the settings (settings.story).
import * as THREE from 'three';
import { VENUES } from './venues.js';
import { AIRFIELD } from './world.js';
import { SP, N, hw, laneOffset } from './grid.js';
import { clamp, wrapAngle, hash3 } from './util.js';
import { NET, NODES, EDGES, laneSpot, nearestRoad } from './roadnet.js';

// ---- The people -------------------------------------------------------------------------------------------------------------------------------------
// key: the person model (people.js) they are drawn with; col: the colour of their name in the subtitles.
export const CAST = {
  you:     { name: 'ACE', col: '#ffffff' },
  dez:     { name: 'DEZ', col: '#ffb347', key: 'denim' },
  lu:      { name: 'MAMA LU', col: '#ff8fb8', key: 'ped_f2' },
  wire:    { name: 'WIRE', col: '#7fe3ff', key: 'hoodie' },
  juno:    { name: 'JUNO', col: '#9dffb8', key: 'ped_f3' },
  pops:    { name: 'POPS', col: '#ffd27a', key: 'ped_m3' },
  vance:   { name: 'DET. VANCE', col: '#9fb0ff', key: 'cop_vest' },
  crane:   { name: 'SILAS CRANE', col: '#d0d0d0', key: 'agent' },
  thug:    { name: 'THUG', col: '#ff7a6a' },
  rufus:   { name: 'KING RUFUS', col: '#f2c230', key: 'street' },
  admiral: { name: 'THE ADMIRAL', col: '#4fb0ff', key: 'leather' },
  snake:   { name: 'SNAKE', col: '#7dff5a', key: 'tee' },
  preacher:{ name: 'PREACHER', col: '#ff9a3a', key: 'denim' },
};
// ---- The gangs ----------------------------------------------------------------------------------------------------------------------------------------
// turf: where they hold (x, z, radius); hq: their boss's corner; key: what their people wear; perk: what membership gives you (main.js reads perk()).
export const GANGS = {
  kings:     { name: 'OLD TOWN KINGS', short: 'KINGS', col: '#f2c230', boss: 'rufus', hq: 'kings', turf: [-450, 640, 360], key: 'street', perk: 'cars', perkText: 'CAR THIEVES: nobody ever reports a car you take' },
  syndicate: { name: 'DOCKSIDE SYNDICATE', short: 'SYNDICATE', col: '#4fb0ff', boss: 'admiral', hq: 'syndicate', turf: [650, -40, 260], key: 'leather', perk: 'loot', perkText: 'FENCES: 30% more from every robbery' },
  vipers:    { name: 'BASIN VIPERS', short: 'VIPERS', col: '#7dff5a', boss: 'snake', hq: 'vipers', turf: [1060, 150, 260], key: 'tee', perk: 'tough', perkText: 'HARD AS NAILS: you take a third less damage' },
  saints:    { name: 'DESERT SAINTS', short: 'SAINTS', col: '#ff9a3a', boss: 'preacher', hq: 'saints', turf: [5900, 3300, 600], key: 'hoodie', perk: 'ghost', perkText: 'GHOSTS: the police lose you twice as fast, one star less' },
};
// ---- The places (x, z: the spot is found on the pavement nearest, when you come near) -----------------------------------------------------------------------
const A = AIRFIELD;
const PLACES = {
  garage: [-372, 590, 'Pops\'s garage, Old Town'], diner: [192, 300, 'Mama Lu\'s diner'], docks: [560, 80, 'the warehouses at the docks'],
  kings: [-552, 760, 'the Kings\' corner'], syndicate: [742, -96, 'the Syndicate\'s wharf'], vipers: [1092, 192, 'the Vipers\' block'], saints: [A.x + 534, 3290, 'the airfield gate'],
  vturf: [1012, 260, 'the Vipers\' corner'], wheel: [552, -372, 'the Big Wheel'], stadium: [718, 736, 'the stadium'], tower: [-18, 196, 'Sunset Tower'],
  airfield: [A.x + 40, 3296, 'Dry Lake Airfield'], stadiumCar: [548, 900, 'the stadium car park'], east: [1450, -200, 'the east side'],
};
// ---- The missions ---------------------------------------------------------------------------------------------------------------------------------------
// id, ch (chapter), title, who (the one waiting at the marker), at (the place), after (missions done first), gang (a gang's initiation: joining it),
// needGang (only once you are in a gang), intro / outro (talk), steps, pay.
const S = (who, text) => [who, text];
export const MISSIONS = [
  // ===== Chapter 1: HOME AGAIN =====
  { id: 'homecoming', ch: 1, title: 'HOMECOMING', who: 'dez', at: 'garage', after: [], pay: 1500,
    intro: [S('dez', 'Ace. Five years, and you turn up the week the garage burns down.'), S('you', 'Pops called me. He said he was in trouble. Where is he?'),
      S('dez', 'Hospital. Smoke in his lungs. The doctors say he\'ll live. The garage won\'t.'), S('you', 'Who did this?'),
      S('dez', 'Men in a grey van, two nights ago. Same as the bakery on Fifth, the laundry, the tyre place. Everyone who wouldn\'t sell.'), S('you', 'Sell to who?'),
      S('dez', 'Crane Development. Silas Crane wants Old Town flat, so he can put his glass towers on it.'), S('dez', 'Mama Lu hears everything in this city. Get some wheels and go and ask her.')],
    steps: [{ do: 'board', what: 'car', text: 'Get a car: walk up to one and press F.' },
      { do: 'goto', at: 'diner', drive: true, meet: 'lu', text: 'Drive to Mama Lu\'s diner downtown.',
        talk: [S('lu', 'Well, look what the wind dragged in. Ace, honey, you got thin.'), S('you', 'Lu. Who burned down Pops\'s garage?'),
          S('lu', 'You didn\'t hear it from me. Three of Crane\'s hired muscle drink by the docks every night. A grey van.'),
          S('lu', 'And Ace? There\'s a detective called Vance. Anyone who complains about Crane ends up in a cell. Or worse.')] }],
    outro: [S('you', 'Then I won\'t complain.')] },
  { id: 'torch', ch: 1, title: 'TORCH SONG', who: 'lu', at: 'diner', after: ['homecoming'], pay: 3000,
    intro: [S('lu', 'Those boys from the grey van are at the old warehouses by the docks right now. Bragging about it, I hear.'), S('you', 'Then I\'ll go and listen.'),
      S('lu', 'Don\'t you get yourself killed. I only just got you back.')],
    steps: [{ do: 'goto', at: 'docks', text: 'Go to the warehouses at the docks.' },
      { do: 'say', lines: [S('thug', 'Look who it is. The old mechanic\'s little friend.'), S('you', 'Which one of you lit the match?'), S('thug', 'Get them!')] },
      { do: 'fight', at: 'docks', n: 3, kinds: ['bruiser', 'armed', 'bruiser'], key: 'ped_m2', text: 'Beat the men who burned the garage.' },
      { do: 'say', lines: [S('you', 'One got away: the driver. He\'s in the grey van!')] },
      { do: 'chase', at: 'docks', hp: 90, speed: 21, model: 'van', color: 0x8a8e94, text: 'The driver is getting away in the grey van: ram it until it\'s wrecked.' }],
    outro: [S('you', 'Crane Development paperwork in the glovebox. So it\'s true.')] },
  { id: 'corner', ch: 1, title: 'A REFUND', who: 'dez', at: 'garage', after: ['torch'], pay: 1000,
    intro: [S('dez', 'Pops says thank you. Then he asked how we\'re going to pay to rebuild.'), S('you', 'The banks won\'t lend to a burned-out garage.'),
      S('dez', 'No. But the shop on the corner has a safe full of cash, and its owner sold out to Crane last month.'), S('you', 'Then it isn\'t stealing. It\'s a refund.')],
    steps: [{ do: 'rob', kind: 'shop', min: 1000, text: 'Rob a convenience store (a 24H SHOP sign): take the till and crack the safe.' },
      { do: 'lose', text: 'Lose the police.' },
      { do: 'goto', at: 'garage', meet: 'dez', text: 'Take the money back to Dez at the garage.',
        talk: [S('dez', 'That\'s a start. But Crane has half the police on his payroll. We need people, Ace. A crew.'), S('you', 'Lu will know who.')] }] },
  // ===== Chapter 2: STREETS =====
  { id: 'sides', ch: 2, title: 'PICK A SIDE', who: 'lu', at: 'diner', after: ['corner'], pay: 0,
    intro: [S('lu', 'Four crews run the streets of this city, Ace. Every one of them hates Crane, for reasons of its own.'),
      S('lu', 'The Old Town Kings steal cars. The Dockside Syndicate fences anything that isn\'t nailed down. The Basin Vipers fight for every corner.'),
      S('lu', 'And out in the desert, past the airfield, the Saints ride.'), S('you', 'And I join one of them.'),
      S('lu', 'Prove yourself to one boss. They\'re on your map now. The other three will not be your friends, so pick wisely.')],
    steps: [], outro: [] },
  { id: 'g_kings', ch: 2, title: 'JOYRIDE', who: 'rufus', at: 'kings', gang: 'kings', after: ['sides'], pay: 4000,
    intro: [S('rufus', 'Lu sent you? Lu only sends me people who can drive. Can you drive?'), S('you', 'Five years driving for crews up north.'),
      S('rufus', 'There\'s a car waiting for you outside the stadium. Bring it here in under three minutes. Scratch it and you walk home.')],
    steps: [{ do: 'goto', at: 'stadium', text: 'Go to the stadium.' }, { do: 'board', what: 'car', text: 'Take any car.' },
      { do: 'goto', at: 'kings', drive: true, limit: 180, text: 'Bring the car to the Kings\' corner in Old Town.' }],
    outro: [S('rufus', 'Not bad at all. Welcome to the Kings. From now on, nobody calls the police on a car you take.')] },
  { id: 'g_syndicate', ch: 2, title: 'SHAKEDOWN', who: 'admiral', at: 'syndicate', gang: 'syndicate', after: ['sides'], pay: 5000,
    intro: [S('admiral', 'I don\'t need muscle. I need someone who can walk into a shop and walk out richer.'), S('you', 'Name the shop.'),
      S('admiral', 'A pawn broker owes us. Take what\'s in his safe. He keeps a pistol under the counter, so mind it.')],
    steps: [{ do: 'rob', kind: 'pawn', min: 2000, text: 'Rob a pawn shop (a PAWN SHOP sign).' }, { do: 'lose', text: 'Lose the police.' },
      { do: 'goto', at: 'syndicate', text: 'Bring the Admiral his cut, at the wharf.' }],
    outro: [S('admiral', 'Ha. You\'ve a light touch. You\'re Syndicate now: our fences pay you more for everything you take.')] },
  { id: 'g_vipers', ch: 2, title: 'TURF WAR', who: 'snake', at: 'vipers', gang: 'vipers', after: ['sides'], pay: 4000,
    intro: [S('snake', 'The Kings think the Basin is theirs now. Five of them on my corner, right this minute.'), S('you', 'And you want them gone.'),
      S('snake', 'I want them sorry. Do it with your fists or do it loud, I don\'t care which.')],
    steps: [{ do: 'goto', at: 'vturf', text: 'Go to the corner the Kings have taken.' },
      { do: 'fight', at: 'vturf', n: 5, kinds: ['bruiser', 'armed', 'bruiser', 'enforcer', 'armed'], key: 'street', text: 'Beat the Kings off the Vipers\' corner.' }],
    outro: [S('snake', 'Now that is what I call a conversation. You\'re a Viper. Viper skin is thick: it takes a lot to put you down.')] },
  { id: 'g_saints', ch: 2, title: 'GHOST RIDER', who: 'preacher', at: 'saints', gang: 'saints', after: ['sides'], pay: 4000,
    intro: [S('preacher', 'Out here, a soul is only as good as how fast it can disappear.'),
      S('preacher', 'So light up the police, and then make them lose you. Do that, and you ride with the Saints.')],
    steps: [{ do: 'wanted', stars: 2, text: 'The police are coming.' }, { do: 'lose', text: 'Lose the police: get out of sight and stay there.' },
      { do: 'goto', at: 'saints', text: 'Go back to Preacher at the airfield gate.' }],
    outro: [S('preacher', 'Like smoke. You\'re a Saint now: the police will forget your face twice as fast.')] },
  // ===== Chapter 3: BIG SCORES =====
  { id: 'ledger', ch: 3, title: 'PAPER TRAIL', who: 'wire', at: 'wheel', needGang: true, after: ['sides'], pay: 6000,
    intro: [S('wire', 'So you\'re the one kicking Crane\'s hornets\' nest. I\'m Wire. I find things.'),
      S('wire', 'Detective Vance keeps a ledger of every bribe Crane has paid. Every judge, every cop, every councillor.'),
      S('wire', 'A courier takes it across town tonight: a black saloon, leaving from the stadium.'), S('you', 'And you want me to take it off him.'),
      S('wire', 'I want you to wreck it. Paper survives a crash.')],
    steps: [{ do: 'goto', at: 'stadiumCar', drive: true, limit: 150, text: 'Get to the stadium car park before the courier leaves.' },
      { do: 'chase', at: 'stadiumCar', hp: 110, speed: 23, model: 'saloon', color: 0x0c0c0e, text: 'Wreck the courier\'s black saloon.' },
      { do: 'say', lines: [S('wire', 'The ledger\'s in the boot. Bring it to me at the Big Wheel.')] },
      { do: 'goto', at: 'wheel', meet: 'wire', text: 'Take the ledger to Wire at the Big Wheel.',
        talk: [S('wire', 'Oh, this is beautiful. Names, dates, amounts. Crane has paid off half of City Hall.'), S('you', 'Is it enough to finish him?'),
          S('wire', 'Not on its own. A man like Crane only falls when his money does.')] }] },
  { id: 'ice', ch: 3, title: 'ICE COLD', who: 'wire', at: 'wheel', after: ['ledger'], pay: 8000,
    intro: [S('wire', 'Crane washes his money through the jewellers downtown. Diamond Jeweller: the big showrooms.'), S('wire', 'Hit one hard enough and his insurers start asking questions.'),
      S('you', 'Three guards. Cameras.'), S('wire', 'Smash fast, grab everything, run. You\'ll be fine. Probably.')],
    steps: [{ do: 'rob', kind: 'jeweller', min: 25000, text: 'Rob a Diamond Jeweller: take at least $25,000.' }, { do: 'lose', text: 'Lose the police.' }],
    outro: [S('wire', '(on the phone) Crane\'s insurers just called him. I could hear him shouting from here.')] },
  { id: 'highroller', ch: 3, title: 'HIGH ROLLER', who: 'lu', at: 'diner', after: ['ice'], pay: 10000,
    intro: [S('lu', 'Crane owns the casinos too, honey. Every chip on those tables is dirty money.'), S('lu', 'The pit boss carries the key card to the vault. Persuade him.'),
      S('you', 'Persuade him how?'), S('lu', 'However you like. Just get Pops his garage back.')],
    steps: [{ do: 'rob', kind: 'casino', min: 30000, text: 'Rob a casino: take at least $30,000. The pit boss has the vault\'s key card.' }, { do: 'lose', text: 'Lose the police.' }] },
  { id: 'vault', ch: 3, title: 'THE VAULT', who: 'dez', at: 'garage', after: ['highroller'], pay: 15000,
    intro: [S('dez', 'The garage walls are going back up. Pops cried when he saw them.'), S('dez', 'Wire found something else. Crane keeps his real money in the vaults of the banks. Fourteen vaults each.'),
      S('you', 'Then I\'ll need something bigger than a drill.'), S('dez', 'There\'s a rocket launcher in the boot of your car. Just saying.')],
    steps: [{ do: 'rob', kind: 'bank', min: 50000, text: 'Rob a bank: take at least $50,000. A rocket opens a vault.' }, { do: 'lose', text: 'Lose the police.' }] },
  // ===== Chapter 4: WINGS =====
  { id: 'wings', ch: 4, title: 'LEARNING TO FLY', who: 'juno', at: 'airfield', after: ['vault'], pay: 5000,
    intro: [S('juno', 'You must be Ace. Wire says you need a pilot. I say you need to be one.'), S('juno', 'Crane flies his cash out of this airfield. When it\'s time to take it, you\'ll have to fly.'),
      S('juno', 'Take the little propeller plane. Through every ring, then put her back down on the runway. Gently.')],
    steps: [{ do: 'board', what: 'prop', lend: true, text: 'Get in the light aircraft on the apron.' },
      { do: 'rings', pts: [[A.x, 2150, 60], [A.x - 400, 1750, 110], [A.x - 900, 2250, 150], [A.x - 1000, 3300, 150], [A.x - 600, 4400, 110], [A.x, 4900, 70]], r: 22, text: 'Fly through the rings. (W throttle up, SPACE pull up, A/D bank.)' },
      { do: 'land', text: 'Land on the runway and come to a stop.' }],
    outro: [S('juno', 'Not bad for a first time. You only scared me twice.')] },
  { id: 'jet', ch: 4, title: 'RED EYE', who: 'juno', at: 'airfield', after: ['wings'], pay: 20000, give: 'plane:jet',
    intro: [S('juno', 'Crane\'s jet leaves tonight with its hold full of cash. Unless it has already gone.'), S('juno', 'Steal it. Fly it low over the city, so his people see it go, and bring it back here in one piece.'),
      S('you', 'Over the city. In a stolen jet.'), S('juno', 'Showing off is half of this job.')],
    steps: [{ do: 'board', what: 'jet', text: 'Steal Crane\'s business jet on the apron.' },
      { do: 'rings', pts: [[A.x, 2050, 90], [3200, 1500, 280], [1200, 600, 330], [0, 0, 380], [-600, 700, 340], [1500, 1800, 300], [A.x - 600, 4300, 120]], r: 34, text: 'Fly over the city, through the rings.' },
      { do: 'land', text: 'Bring the jet back down on the runway.' }],
    outro: [S('juno', 'The jet is yours now. Crane is going to need a new one. And a new pilot.')] },
  // ===== Chapter 5: THE CROWN =====
  { id: 'burned', ch: 5, title: 'BURNED', who: 'lu', at: 'diner', after: ['jet'], pay: 3000,
    intro: [S('lu', 'Ace. Vance knows it\'s you. He\'s put your face on every police radio in the city.'), S('lu', 'They\'re on their way here now. Go! Lose them, and I\'ll call you.')],
    steps: [{ do: 'wanted', stars: 4, text: 'Every unit is after you.' }, { do: 'lose', text: 'Lose the police.' },
      { do: 'say', lines: [S('lu', '(on the phone) You\'re alive. Good. Go and see Dez. Something has happened to Pops.')] }] },
  { id: 'detective', ch: 5, title: 'DIRTY DETECTIVE', who: 'dez', at: 'garage', after: ['burned'], pay: 12000,
    intro: [S('dez', 'Vance arrested Pops this morning. Took him out of his hospital bed. Says he started the fire himself, for the insurance.'),
      S('you', 'Then Vance and I are going to have a talk.'), S('dez', 'He\'s at the stadium with his bodyguards. Ace... bring my dad home.')],
    steps: [{ do: 'goto', at: 'stadium', text: 'Find Vance at the stadium.' },
      { do: 'fight', at: 'stadium', n: 5, kinds: ['enforcer', 'armed', 'armed', 'enforcer', 'bruiser'], key: 'agent', text: 'Take out Vance\'s bodyguards.' },
      { do: 'say', lines: [S('vance', 'You don\'t know who you\'re dealing with!'), S('you', 'Your car is going nowhere, Vance.')] },
      { do: 'chase', at: 'stadium', hp: 150, speed: 25, model: 'suv', color: 0x1a2a4a, text: 'Vance is running: wreck his car.' },
      { do: 'say', lines: [S('vance', 'All right! All right! Crane gave the orders. Crane gave all the orders!'), S('you', 'Then you\'ll tell a judge. And Pops goes home today.')] }] },
  { id: 'crown', ch: 5, title: 'THE CROWN', who: 'wire', at: 'wheel', after: ['detective'], pay: 50000, end: true,
    intro: [S('wire', 'Vance is singing like a bird. And Crane knows. He\'s at Sunset Tower, packing his life into suitcases.'),
      S('wire', 'His security is waiting downstairs. After that, it\'s you and him.'), S('you', 'Then let\'s finish it.')],
    steps: [{ do: 'goto', at: 'tower', text: 'Go to Sunset Tower.' },
      { do: 'fight', at: 'tower', n: 6, kinds: ['enforcer', 'armed', 'enforcer', 'armed', 'bruiser', 'enforcer'], key: 'agent', text: 'Get through Crane\'s security.' },
      { do: 'say', lines: [S('crane', 'You think you\'ve won? I own this city!'), S('you', 'Not any more.')] },
      { do: 'chase', at: 'tower', hp: 190, speed: 27, model: 'sports', color: 0xd8d8dc, text: 'Crane is fleeing in his car: wreck it.' },
      { do: 'say', lines: [S('crane', 'Do you know how much money I have?'), S('you', 'Less than you did this morning. Old Town is not for sale.')] },
      { do: 'goto', at: 'garage', meet: 'pops', text: 'Go home to the garage.',
        talk: [S('pops', 'Five years away, and you come back and fix everything in a week.'), S('you', 'Not everything. The garage still needs a roof.'),
          S('dez', 'Then go and get a hammer, Ace. You\'re home.')] }] },
];
const BY_ID = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
const FAIL = { ko: 'YOU WERE KNOCKED OUT', arrest: 'YOU WERE ARRESTED', time: 'OUT OF TIME', escaped: 'THEY GOT AWAY', crash: 'THE PLANE IS WRECKED', left: 'YOU LEFT THE PLANE' };
const lineSecs = t => clamp(1.6 + t.length * 0.052, 2.2, 7.5);

// ---- Bits of the world: the markers, the rings, the arrows over enemies -------------------------------------------------------------------------------------
function letterTex(letter, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#111'; g.font = '900 72px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function arrowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ff3a3a'; g.strokeStyle = '#300'; g.lineWidth = 4; g.beginPath(); g.moveTo(8, 10); g.lineTo(56, 10); g.lineTo(32, 54); g.closePath(); g.fill(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beacon(col, r = 1.4, letter = null) {
  const g = new THREE.Group(), c = new THREE.Color(col);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.6, 28, 1, true), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), opacity: 0.32, ...add })); cyl.position.y = 1.3; g.add(cyl);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.2), opacity: 0.85, ...add })); ring.position.y = 0.06; g.add(ring);
  const col2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 90, 10, 1, true), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.2), opacity: 0.12, ...add })); col2.position.y = 45; g.add(col2);
  if (letter) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTex(letter, col), depthWrite: false })); s.scale.set(1.3, 1.3, 1); s.position.y = 3.6; g.add(s); g.userData.sprite = s; }
  g.userData.cyl = cyl; g.userData.ring = ring; g.traverse(o => o.layers.enableAll && o.layers.enableAll());
  return g;
}

// ---- A car to chase: it drives a route on the city's grid of streets, in the right-hand lane, slowing for the corners; ramming it wrecks it -----------------
class Target {
  constructor(env, mesh, x, z, h, o) {
    this.env = env; this.mesh = mesh; this.hp = this.maxHp = o.hp || 100; this.base = o.speed || 22; this.v = 0; this.wreck = false; this.hitT = 0; this.farT = 0;
    this.seed = Math.round(x * 3 + z * 7); this.path = []; this.cum = [0]; this.s = 0;
    if (NET.on && Math.abs(x) < 2200 && Math.abs(z) < 2200) {                                       // the new city: along its streets (extendNet)
      const R = nearestRoad(x, z); if (R) {
        const e = R.e, d = e.tx[R.i] * Math.sin(h) + e.tz[R.i] * Math.cos(h) >= 0 ? 1 : -1, sp = laneSpot(x, z, h);
        this.net = { e, dir: d, s: e.s[R.i] + (e.s[R.i + 1] - e.s[R.i]) * R.t }; this.path.push([sp.x, sp.z]); this.k = 0; this.extendNet(6);
        this.x = sp.x; this.z = sp.z; this.h = sp.h; return;
      }
    }
    // Start at the nearest street line through (x, z), heading along it the way h points, towards the next corner ahead.
    const ix = Math.round(x / SP), iz = Math.round(z / SP), alongZ = Math.abs(x - ix * SP) < Math.abs(z - iz * SP);
    let p0;
    if (alongZ) { const d = Math.cos(h) >= 0 ? 1 : -1; this.dir = [0, d]; this.node = [ix, d > 0 ? Math.floor(z / SP) + 1 : Math.ceil(z / SP) - 1]; p0 = [ix * SP - d * laneOffset(ix, 1), z]; }
    else { const e = Math.sin(h) >= 0 ? 1 : -1; this.dir = [e, 0]; this.node = [e > 0 ? Math.floor(x / SP) + 1 : Math.ceil(x / SP) - 1, iz]; p0 = [x, iz * SP + e * laneOffset(iz, 1)]; }
    this.node[0] = clamp(this.node[0], -N + 1, N - 1); this.node[1] = clamp(this.node[1], -N + 1, N - 1);
    this.path.push(p0); this.k = 0; this.extend(10);
    this.x = p0[0]; this.z = p0[1]; this.h = Math.atan2(this.dir[0], this.dir[1]);
  }
  // The lane point at a street corner, turning from direction a to b at grid node n.
  corner(n, a, b) {
    const cx = n[0] * SP, cz = n[1] * SP, oa = laneOffset(a[0] ? n[1] : n[0], 1), ob = laneOffset(b[0] ? n[1] : n[0], 1);
    return [cx + (-a[1]) * oa + (-b[1]) * ob * (a[0] === b[0] && a[1] === b[1] ? 0 : 1), cz + a[0] * oa + b[0] * ob * (a[0] === b[0] && a[1] === b[1] ? 0 : 1)];
  }
  extend(n) {
    for (let q = 0; q < n; q++) {
      const a = this.dir, nd = this.node, r = hash3(nd[0], nd[1], this.seed + this.k++);
      const left = [-a[1], a[0]], right = [a[1], -a[0]];
      let b = r < 0.45 ? a : r < 0.72 ? left : right;
      const nx = nd[0] + b[0], nz = nd[1] + b[1];
      if (Math.abs(nx) > N - 1 || Math.abs(nz) > N - 1) b = Math.abs(nd[0] + left[0]) <= N - 1 && Math.abs(nd[1] + left[1]) <= N - 1 ? left : right;
      const p = this.corner(nd, a, b); this.push(p);
      this.dir = b; this.node = [nd[0] + b[0], nd[1] + b[1]];
    }
  }
  // The new city: on along the street it is on to the junction at its end, through it (round a roundabout's island) and into a street chosen there.
  extendNet(n) {
    const lp = (E, i, d) => { const off = E.median + (E.hw - E.median) * (E.lanes > 1 ? 0.62 : 0.5); return [E.x[i] - E.tz[i] * d * off, E.z[i] + E.tx[i] * d * off]; };
    for (let q = 0; q < n; q++) {
      const { e, dir, s: s0 } = this.net, endN = NODES[dir > 0 ? e.b : e.a], startN = NODES[dir > 0 ? e.a : e.b];
      for (let k = 0; k < e.n; k++) {
        const i = dir > 0 ? k : e.n - 1 - k; if (dir > 0 ? e.s[i] <= s0 + 2 : e.s[i] >= s0 - 2) continue;
        if (Math.hypot(e.x[i] - endN.x, e.z[i] - endN.z) < endN.r * 0.85 || Math.hypot(e.x[i] - startN.x, e.z[i] - startN.z) < startN.r * 0.85) continue;
        this.push(lp(e, i, dir));
      }
      const opts = endN.edges.filter(id => id !== e.id), nx = opts.length ? EDGES[opts[Math.floor(hash3(endN.id, this.seed, this.k++) * opts.length)]] : e, nd = nx.a === endN.id ? 1 : -1;
      if (endN.kind === 'round') {
        const R = endN.island + 3.2, L = this.path[this.path.length - 1], j = nd > 0 ? Math.min(nx.n - 1, 4) : Math.max(0, nx.n - 5), a0 = Math.atan2(L[1] - endN.z, L[0] - endN.x);
        let sw = a0 - Math.atan2(nx.z[j] - endN.z, nx.x[j] - endN.x); while (sw <= 0.2) sw += Math.PI * 2;
        const m = Math.max(2, Math.ceil(sw / 0.3)); for (let k = 1; k <= m; k++) { const a = a0 - sw * k / m; this.push([endN.x + Math.cos(a) * R, endN.z + Math.sin(a) * R]); }
      }
      this.net = { e: nx, dir: nd, s: nd > 0 ? 0 : nx.length };
    }
  }
  push(p) { const l = this.path[this.path.length - 1]; this.path.push(p); this.cum.push(this.cum[this.cum.length - 1] + Math.hypot(p[0] - l[0], p[1] - l[1])); }
  at(s, out) {
    let i = 0; while (i < this.cum.length - 2 && this.cum[i + 1] < s) i++;
    const a = this.path[i], b = this.path[i + 1], t = clamp((s - this.cum[i]) / ((this.cum[i + 1] - this.cum[i]) || 1), 0, 1);
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; return i;
  }
  update(dt, P) {
    const E = this.env; this.hitT -= dt;
    if (this.wreck) { this.v *= Math.exp(-dt * 2.5); }
    else {
      if (this.cum[this.cum.length - 1] - this.s < 400) { if (this.net) this.extendNet(3); else this.extend(4); }
      // Slow for the next corner; keep a little ahead of you (not so far that the chase is lost at once, not so close that it is caught at once).
      const p = [0, 0], i = this.at(this.s, p), next = this.cum[Math.min(i + 1, this.cum.length - 1)], toCorner = next - this.s;
      const d = Math.hypot(P.x - this.x, P.z - this.z), band = d > 140 ? 0.55 : d > 80 ? 0.8 : d < 20 ? 1.12 : 1;
      const want = Math.min(this.base * band, toCorner < 34 ? 10 + toCorner * 0.45 : 1e9);
      this.v += clamp(want - this.v, -9 * dt, 7.5 * dt);
      this.farT = d > 330 ? this.farT + dt : 0;
    }
    this.s += this.v * dt;
    const p = [0, 0], q = [0, 0]; this.at(this.s, p); this.at(this.s + 7, q);
    this.x = p[0]; this.z = p[1]; const hh = Math.atan2(q[0] - p[0], q[1] - p[1]); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.5) this.h += wrapAngle(hh - this.h) * Math.min(1, dt * 6);
    this.mesh.position.set(this.x, E.ground(this.x, this.z), this.z); this.mesh.rotation.y = this.h;
    if (this.wreck) this.mesh.rotation.z = Math.min(0.12, this.mesh.rotation.z + dt * 0.3);
    // Rammed: by how hard you hit it.
    const C = E.car(); if (!C || this.wreck) return;
    const dx = C.x - this.x, dz = C.z - this.z, dd = Math.hypot(dx, dz);
    if (dd < 3.6 && this.hitT <= 0) {
      const tvx = Math.sin(this.h) * this.v, tvz = Math.cos(this.h) * this.v, [cvx, cvz] = C.vel, rel = Math.hypot(cvx - tvx, cvz - tvz);
      this.hitT = 0.45; E.bump(dx / (dd || 1), dz / (dd || 1), 3.6 - dd, rel);
      if (rel > 3) { this.hp -= rel * 2.4; E.thump(Math.min(1, rel / 18)); this.v *= 0.82; if (this.hp <= 0) { this.wreck = true; E.boom(this.x, this.z); } }
    }
  }
}

// ---- The story itself -----------------------------------------------------------------------------------------------------------------------------------
export class Story {
  // env: { scene, hud, audio, settings, save, walker, game, brawl, ground(x,z), spot(x,z,foot) -> {x,z,h}|null, canStart(), vehicle() -> 'foot'|'car'|'bike'|'heli'|'prop'|'jet'|'boat',
  //        craft(), startWanted(stars), wanted(), pay(n), car() -> { x, z, vel:[vx,vz] } | null, bump(nx,nz,depth,rel), thump(k), boom(x,z), makeCar(model, color) -> mesh, dropCar(mesh), own(key) }
  constructor(env) {
    this.env = env; const S = env.settings; S.story = Object.assign({ done: [], gang: null, gangs: [] }, S.story || {});
    this.d = S.story; this.m = null; this.si = 0; this.st = null; this.cut = null; this.say = null; this.npcs = new Map(); this.markers = new Map(); this.spots = new Map();
    this.group = new THREE.Group(); env.scene.add(this.group); this.arrowMat = new THREE.SpriteMaterial({ map: arrowTex(), depthTest: false, depthWrite: false }); this.arrows = [];
    this.objMarker = beacon('#ffd23f', 4); this.objMarker.visible = false; this.group.add(this.objMarker);
    this.rings = []; this.enemies = []; this.target = null; this.hang = new Map(); this.rivalT = 40; this.t = 0; this.cooldown = 0;
    this.el = { sub: document.getElementById('sub'), who: document.getElementById('sub-who'), txt: document.getElementById('sub-txt'), obj: document.getElementById('obj'), title: document.getElementById('mtitle'), hint: document.getElementById('story-hint') };
    const skip = e => { if (!this.cut && !this.say) return; if (e.type === 'keydown' && !['Space', 'Enter', 'KeyF'].includes(e.code)) return; this.next(); if (e.type === 'keydown') e.preventDefault(); };
    addEventListener('keydown', skip, true); if (this.el.sub) this.el.sub.addEventListener('click', skip);
  }
  // ---- What is open, and where --------------------------------------------------------------------------------------------------------------------------
  done(id) { return this.d.done.includes(id); }
  available() {
    if (this.m) return [];
    return MISSIONS.filter(M => !this.done(M.id) && M.after.every(a => this.done(a)) && (!M.needGang || this.d.gang) && !(M.gang && this.d.gang === M.gang));
  }
  perk(p) { const g = this.d.gang && GANGS[this.d.gang]; return !!g && g.perk === p; }
  place(key) { return PLACES[key]; }
  // The spot of a place on the pavement (worked out once, when you are near enough for the street to be there).
  spotOf(key, near) {
    if (this.spots.has(key)) return this.spots.get(key);
    const P = PLACES[key]; if (!near) return { x: P[0], z: P[1], h: 0, raw: true };
    const s = this.env.spot(P[0], P[1], true) || { x: P[0], z: P[1], h: 0 }; this.spots.set(key, s); return s;
  }
  // The markers for the map: the missions you can start, and the gang bosses.
  mapMarks() {
    const out = [];
    for (const M of this.available()) { const P = PLACES[M.at], c = CAST[M.who], g = M.gang ? GANGS[M.gang] : null; out.push({ x: P[0], z: P[1], g: c.name[0] === 'D' && M.who === 'dez' ? 'D' : c.name.replace(/^(MAMA |DET\. |KING |THE )/, '')[0], col: g ? g.col : '#ffd23f', name: (g ? g.short + ': ' : '') + M.title }); }
    const T = this.objective(); if (T) out.push({ x: T.x, z: T.z, g: '•', col: '#ffd23f', name: 'OBJECTIVE', obj: true });
    return out;
  }
  // Where the current step wants you (for the arrow, the map and the minimap), or null.
  objective() {
    const st = this.st; if (!this.m || !st || this.cut) return null;
    if (st.def.do === 'goto') return st.spot || this.spotOf(st.def.at, false);
    if (st.def.do === 'fight') return st.spawned ? (this.enemies.find(b => !b.beaten && b.alive) || null) : this.spotOf(st.def.at, false);
    if (st.def.do === 'chase') return this.target || this.spotOf(st.def.at, false);
    if (st.def.do === 'rings') { const p = st.def.pts[st.i]; return p ? { x: p[0], z: p[1] } : null; }
    if (st.def.do === 'land') return { x: A.x, z: 3300 };
    if (st.def.do === 'rob') return st.venue || null;
    if (st.def.do === 'board' && (st.def.what === 'prop' || st.def.what === 'jet')) return st.def.what === 'jet' ? { x: A.x + 74, z: 3262 } : { x: A.x + 64, z: 3338 };
    return null;
  }
  // ---- Events from the game (main.js) -----------------------------------------------------------------------------------------------------------------------
  event(kind, o = {}) {
    if (!this.m) return;
    if (kind === 'ko' || kind === 'arrest') { this.fail(FAIL[kind]); return; }
    const st = this.st; if (!st) return;
    if (kind === 'crash' && (st.def.do === 'rings' || st.def.do === 'land')) { this.fail(FAIL.crash); return; }
    if (kind === 'robbed' && st.def.do === 'rob' && o.kind === st.def.kind) { if (o.loot >= st.def.min) this.advance(); else if (o.loot > 0) this.env.hud.toast('NOT ENOUGH: $' + st.def.min.toLocaleString('en-US') + ' WANTED', 2.4); }
  }
  // ---- Starting, passing and failing ----------------------------------------------------------------------------------------------------------------------
  start(M) {
    const E = this.env; this.m = M; this.si = -1; this.st = null; this.failed = false;
    this.title(M.title, 'CHAPTER ' + M.ch + (M.gang ? ' · ' + GANGS[M.gang].name : ''));
    E.audio.beep && (E.audio.beep(520, 0.1, 0.18), setTimeout(() => E.audio.beep(780, 0.16, 0.18), 120));
    const npc = this.npcs.get(M.id);
    this.talk(M.intro, npc ? npc.w : null, () => this.advance());
  }
  advance() {
    const M = this.m; if (!M) return; this.clearStep(); this.si++;
    if (this.si >= M.steps.length) { this.talk(M.outro || [], null, () => this.pass()); return; }
    const def = M.steps[this.si]; this.st = { def, t: 0, i: 0 }; this.begin(this.st);
  }
  pass() {
    const M = this.m, E = this.env; if (!M) return;
    this.d.done.push(M.id); if (M.gang) { this.d.gang = M.gang; if (!this.d.gangs.includes(M.gang)) this.d.gangs.push(M.gang); }
    if (M.give) E.own(M.give);
    if (M.pay) E.pay(M.pay); E.save();
    this.m = null; this.st = null; this.clearStep(); this.cooldown = 4;
    this.title('MISSION PASSED', (M.pay ? '+ $' + M.pay.toLocaleString('en-US') : '') + (M.gang ? '   ·   YOU ARE ONE OF THE ' + GANGS[M.gang].name + ': ' + GANGS[M.gang].perkText : ''), M.gang ? 6 : 4, 'pass');
    E.audio.beep && [660, 880, 1320].forEach((f, i) => setTimeout(() => E.audio.beep(f, 0.18, 0.2), i * 140));
    if (M.end) setTimeout(() => this.title('THE END', 'SUNSET CITY IS YOURS. EVERYTHING IN IT IS STILL OPEN: KEEP PLAYING.', 8, 'pass'), 6000);
    else { const nx = this.available()[0]; if (nx) setTimeout(() => E.hud.toast('NEW MISSION: ' + nx.title + ' (' + CAST[nx.who].name + ' ON THE MAP)', 3.2), 4500); }
  }
  fail(why) {
    if (!this.m) return; const E = this.env; this.m = null; this.endTalk(); this.clearStep(); this.st = null; this.cooldown = 6;
    this.title('MISSION FAILED', why, 3.6, 'fail'); E.audio.beep && E.audio.beep(220, 0.4, 0.25);
  }
  abandon() { if (this.m) this.fail('ABANDONED'); }
  // ---- Talk ------------------------------------------------------------------------------------------------------------------------------------------------
  // Face to face (with `npc`: the bars come down and the camera cuts between you) or not (subtitles only, and you can carry on).
  talk(lines, npc, then) {
    if (!lines || !lines.length) { then && then(); return; }
    const face = !!npc; this.endTalk();
    const T = { lines, i: 0, t: 0, then, npc, face }; if (face) { this.cut = T; document.body.classList.add('cutscene'); } else this.say = T;
    this.show(T);
  }
  show(T) { const [who, text] = T.lines[T.i], c = CAST[who] || CAST.you; this.el.sub.classList.remove('hidden'); this.el.who.textContent = c.name; this.el.who.style.color = c.col; this.el.txt.textContent = text; T.t = 0; T.dur = lineSecs(text); }
  next() { const T = this.cut || this.say; if (!T) return; T.i++; if (T.i >= T.lines.length) { const f = T.then; this.endTalk(); f && f(); } else this.show(T); }
  endTalk() { if (this.cut) document.body.classList.remove('cutscene'); this.cut = null; this.say = null; if (this.el.sub) this.el.sub.classList.add('hidden'); }
  // The cutscene's camera: over the shoulder of whoever is listening, onto whoever is speaking.
  cutCam(camera) {
    const T = this.cut; if (!T || !T.npc) return false;
    const P = this.env.walker, Nw = T.npc, dx = Nw.x - P.x, dz = Nw.z - P.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sx = -uz, sz = ux;
    const you = T.lines[T.i][0] === 'you', from = you ? Nw : P, to = you ? P : Nw, k = you ? -1 : 1;
    camera.position.set(from.x - ux * k * 1.5 + sx * 0.75, from.y + 1.72, from.z - uz * k * 1.5 + sz * 0.75);
    camera.lookAt(to.x, to.y + 1.55, to.z); if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); }
    return true;
  }
  // The big title over the screen (the mission's name, MISSION PASSED, MISSION FAILED).
  title(t, s, secs = 3.2, cls = '') {
    const el = this.el.title; if (!el) return; el.querySelector('.t').textContent = t; el.querySelector('.s').textContent = s || ''; el.className = 'show ' + cls;
    clearTimeout(this._tt); this._tt = setTimeout(() => { el.className = ''; }, secs * 1000);
  }
  // ---- The steps -------------------------------------------------------------------------------------------------------------------------------------------
  begin(st) {
    const d = st.def, E = this.env;
    if (d.do === 'say') { this.talk(d.lines, null, () => this.advance()); return; }
    if (d.do === 'wanted') { E.startWanted(d.stars); setTimeout(() => { if (this.st === st) this.advance(); }, 600); return; }
    if (d.do === 'lose' && !E.wanted()) { setTimeout(() => { if (this.st === st) this.advance(); }, 300); return; }
    if (d.do === 'goto') { st.spot = this.spotOf(d.at, false); if (d.limit) st.left = d.limit; }
    if (d.do === 'rings') this.makeRings(d.pts, d.r);
    if (d.do === 'rob') st.venue = this.nearestVenue(d.kind);
    if (d.do === 'board' && d.lend) E.lend(d.what);
  }
  clearStep() {
    for (const r of this.rings) { this.group.remove(r); r.geometry.dispose(); r.material.dispose(); } this.rings.length = 0;
    this.enemies.length = 0; for (const a of this.arrows) a.visible = false;
    if (this.target) { const T = this.target; this.target = null; setTimeout(() => this.env.dropCar(T.mesh), T.wreck ? 9000 : 0); }
    this.objMarker.visible = false;
  }
  nearestVenue(kind) { const P = this.env.walker; let best = null, bd = 1e18; for (const v of VENUES.values()) { if (v.kind !== kind) continue; const d = (v.x - P.x) ** 2 + (v.z - P.z) ** 2; if (d < bd) { bd = d; best = v; } } return best; }
  makeRings(pts, r) {
    for (let i = 0; i < pts.length; i++) {
      const [x, z, h] = pts[i], y = Math.max(A.y, this.env.ground(x, z)) + h, m = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.6, r * 0.05), 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.2), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.position.set(x, y, z); const nx = pts[i + 1] || [A.x, 3300]; m.lookAt(nx[0], y, nx[1]); m.userData.y = y; m.layers.enableAll(); this.group.add(m); this.rings.push(m);
    }
  }
  step(dt) {
    const st = this.st, d = st.def, E = this.env, P = E.walker, F = E.focus(), veh = E.vehicle(); st.t += dt;
    const near = (o, r) => Math.hypot(F.x - o.x, F.z - o.z) < r;
    switch (d.do) {
      case 'board': { if (veh === d.what || (d.what === 'car' && (veh === 'car' || veh === 'bike'))) this.advance(); break; }
      case 'goto': {
        if (st.left != null) { st.left -= dt; if (st.left <= 0) { this.fail(FAIL.time); return; } }
        if (!st.spot || st.spot.raw) { if (near(st.spot, 380)) st.spot = this.spotOf(d.at, true); }
        if (d.meet && !st.spot.raw && !st.npc && near(st.spot, 300)) st.npc = this.meetNpc(d.meet, d.at);
        if (d.drive && !d.meet && veh === 'foot' && near(st.spot, 30)) { this.objText(d.text + '   (IN A VEHICLE)'); return; }
        const r = veh === 'foot' ? 3 : 9;
        if (near(st.spot, r) && !E.inside()) {
          if (d.meet) { const n = st.npc; if (veh !== 'foot') { this.objText('GET OUT TO TALK'); return; } this.talk(d.talk, n ? n.w : null, () => this.advance()); this.st = null; }
          else this.advance();
        }
        break;
      }
      case 'fight': {
        const at = this.spotOf(d.at, near(this.spotOf(d.at, false), 380));
        if (!st.spawned && near(at, 75)) { st.spawned = true; this.spawnGroup(at, d.n, d.kinds, d.key, this.enemies); }
        for (const b of this.enemies) if (!b.alive || b.remove) b.beaten = true;
        if (st.spawned && this.enemies.every(b => b.beaten)) this.advance();
        break;
      }
      case 'chase': {
        const at = this.spotOf(d.at, near(this.spotOf(d.at, false), 380));
        if (!this.target && near(at, 220)) { const mesh = E.makeCar(d.model, d.color); if (mesh) { this.target = new Target(E, mesh, at.x, at.z, Math.atan2(at.x - F.x, at.z - F.z), d); } }          // (it drives off, away from you)
        if (this.target) {
          this.target.update(dt, F);
          if (this.target.wreck) { if ((st.wt = (st.wt || 0) + dt) > 1.2) this.advance(); }
          else if (this.target.farT > 6) { this.fail(FAIL.escaped); return; }
        }
        break;
      }
      case 'rob': { if (!st.venue || (st.t % 4) < dt) st.venue = this.nearestVenue(d.kind) || st.venue; break; }
      case 'lose': { if (!E.wanted()) this.advance(); break; }
      case 'rings': {
        const c = E.craft(); if (!c || !c.cfg || !c.cfg.aircraft) { if ((st.off = (st.off || 0) + dt) > 4) { this.fail(FAIL.left); return; } break; } st.off = 0;
        const R = this.rings[st.i]; if (!R) { this.advance(); break; }
        for (let k = 0; k < this.rings.length; k++) { const m = this.rings[k]; m.visible = k >= st.i && k <= st.i + 1; m.material.opacity = k === st.i ? 0.6 + 0.3 * Math.sin(this.t * 6) : 0.25; }
        if (Math.hypot(c.x - R.position.x, c.y - R.position.y, c.z - R.position.z) < d.r * 1.15) { st.i++; E.audio.beep && E.audio.beep(990 + st.i * 60, 0.1, 0.2); if (st.i >= this.rings.length) this.advance(); }
        break;
      }
      case 'land': {
        const c = E.craft(); if (!c || !c.cfg || !c.cfg.aircraft) { if ((st.off = (st.off || 0) + dt) > 4) { this.fail(FAIL.left); return; } break; } st.off = 0;
        if (c.onGround && c.speed < 4 && Math.abs(c.x - A.x) < A.hw + 160 && c.z > A.runwayZ0 - 200 && c.z < A.runwayZ1 + 200) this.advance();
        break;
      }
    }
    if (this.st === st) this.objText(this.stepText(st));
  }
  stepText(st) {
    const d = st.def; let t = d.text || '';
    if (d.do === 'goto' && st.left != null) t += '   ' + Math.floor(st.left / 60) + ':' + String(Math.ceil(st.left % 60) % 60).padStart(2, '0');
    if (d.do === 'fight' && st.spawned) t += '   ' + this.enemies.filter(b => b.beaten).length + ' / ' + this.enemies.length;
    if (d.do === 'chase' && this.target) t += '   DAMAGE ' + Math.round((1 - Math.max(0, this.target.hp) / this.target.maxHp) * 100) + '%';
    if (d.do === 'rings') t += '   ' + st.i + ' / ' + d.pts.length;
    if (d.do === 'rob' && !st.venue) t += '   (FIND ONE IN THE CITY)';
    return t;
  }
  objText(t) { const el = this.el.obj; if (!el) return; if (el.textContent !== t) el.textContent = t; el.classList.toggle('hidden', !t); }
  // A gang's people, or a group of enemies, standing about a spot.
  spawnGroup(at, n, kinds, key, into) {
    const E = this.env;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + 0.4, r = 6 + (i % 3) * 2.5; let x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (!E.clear(x, z)) { x = at.x + Math.cos(a) * 2; z = at.z + Math.sin(a) * 2; }
      const b = E.brawl.spawn(kinds[i % kinds.length], key, { x, z, h: Math.atan2(E.walker.x - x, E.walker.z - z), y: E.ground(x, z) }); if (b) into.push(b);
    }
  }
  // ---- Who stands where -------------------------------------------------------------------------------------------------------------------------------------
  ensureNpc(id, who, at) {
    if (this.npcs.has(id)) return this.npcs.get(id);
    for (const [k, n] of this.npcs) if (n.who === who && n.at === at) { this.npcs.delete(k); this.npcs.set(id, n); return n; }          // (the same person, still standing there: theirs now)
    const c = CAST[who]; if (!c || !c.key) return null; const s = this.spotOf(at, true), W = this.env.makeWalker(c.key);
    const h = s.h || 0, x = s.x + Math.sin(h) * 1.2, z = s.z + Math.cos(h) * 1.2; W.place(x, z, h); W.show(true);
    const n = { w: W, who, at }; this.npcs.set(id, n); return n;
  }
  // Someone you go to meet: the one already standing there (the same person at the same place), or someone new.
  meetNpc(who, at) { for (const n of this.npcs.values()) if (n.who === who && n.at === at) return n; return this.ensureNpc('met' + (this.metN = (this.metN || 0) + 1), who, at); }
  dropNpc(id) { const n = this.npcs.get(id); if (!n) return; this.npcs.delete(id); this.env.dropWalker(n.w); }
  // ---- Every frame ----------------------------------------------------------------------------------------------------------------------------------------
  update(dt) {
    const E = this.env, F = E.focus(); this.t += dt; this.cooldown = Math.max(0, this.cooldown - dt);
    // Talk moves on by itself after a while (or at once with Space, Enter or F).
    const T = this.cut || this.say; if (T) { T.t += dt; if (T.t > T.dur) this.next(); }
    if (this.cut && this.cut.npc) { const P = E.walker, n = this.cut.npc; P.h = Math.atan2(n.x - P.x, n.z - P.z); n.h = Math.atan2(P.x - n.x, P.z - n.z); }
    // The markers of the missions you can start, and who waits at each.
    const open = this.available(), want = new Set();
    for (const M of open) {
      const P0 = PLACES[M.at], d = Math.hypot(F.x - P0[0], F.z - P0[1]); if (d > 420) continue;
      want.add(M.id); const s = this.spotOf(M.at, true);
      let mk = this.markers.get(M.id); if (!mk) { const g = M.gang ? GANGS[M.gang] : null; mk = beacon(g ? g.col : '#ffd23f', 1.4, CAST[M.who].name.replace(/^(MAMA |DET\. |KING |THE )/, '')[0]); this.group.add(mk); this.markers.set(M.id, mk); }
      mk.position.set(s.x, E.ground(s.x, s.z), s.z); mk.visible = true; mk.userData.cyl.material.opacity = 0.24 + 0.1 * Math.sin(this.t * 3);
      if (mk.userData.sprite) mk.userData.sprite.position.y = 3.5 + Math.sin(this.t * 2) * 0.15;
      this.ensureNpc(M.id, M.who, M.at);
      const veh = E.vehicle();
      if (Math.hypot(F.x - s.x, F.z - s.z) < 1.6 && this.cooldown <= 0 && !this.m) {
        if (veh !== 'foot') { if (Math.hypot(F.x - s.x, F.z - s.z) < 1.6) E.hud.toast('GET OUT TO START THE MISSION', 0.8); }
        else if (E.canStart()) { mk.visible = false; this.start(M); break; }
      }
    }
    for (const [id, mk] of this.markers) if (!want.has(id) || this.m) { mk.visible = false; if (!this.m || this.m.id !== id) { this.group.remove(mk); this.markers.delete(id); } }
    // (the people stay while you are near them: they go once you have walked off, and nobody needs them any more)
    for (const [id, n] of this.npcs) {
      const busy = (want.has(id) && !this.m) || (this.m && this.m.id === id) || (this.st && this.st.npc === n) || (this.cut && this.cut.npc === n.w);
      if (!busy && Math.hypot(F.x - n.w.x, F.z - n.w.z) > 70) this.dropNpc(id);
    }
    for (const n of this.npcs.values()) { const w = n.w; if (!this.cut || this.cut.npc !== w) { const P = E.walker, dd = Math.hypot(P.x - w.x, P.z - w.z); if (dd < 12) w.h += wrapAngle(Math.atan2(P.x - w.x, P.z - w.z) - w.h) * Math.min(1, dt * 3); } w.update(dt, { mx: 0, my: 0, sprint: false, jump: false, crouch: false }, 0, null); }
    // The current step.
    if (this.m && this.st && !this.cut) { if (E.inside() && this.st.def.do !== 'rob') this.objText(''); else this.step(dt); }
    else if (!this.m) this.objText('');
    // The objective's marker and the arrows over the enemies.
    const O = this.m && this.st && !this.cut ? this.st.def : null;
    if (O && O.do === 'goto' && this.st.spot && !this.st.spot.raw) { const s = this.st.spot, big = O.drive || E.vehicle() !== 'foot'; this.objMarker.visible = true; this.objMarker.position.set(s.x, E.ground(s.x, s.z), s.z); this.objMarker.scale.setScalar(big ? 1 : 0.4); }
    else this.objMarker.visible = false;
    const tagged = O ? [...this.enemies.filter(b => !b.beaten && b.alive && !b.remove), ...(this.target && !this.target.wreck ? [this.target] : [])] : [];
    while (this.arrows.length < tagged.length) { const s = new THREE.Sprite(this.arrowMat); s.scale.set(0.7, 0.7, 1); s.renderOrder = 10; s.layers.enableAll(); this.group.add(s); this.arrows.push(s); }
    this.arrows.forEach((s, i) => { const b = tagged[i]; s.visible = !!b; if (b) s.position.set(b.x, (b.mesh ? b.mesh.position.y + 2.4 : b.y + 2.35) + Math.sin(this.t * 4) * 0.12, b.z); s.scale.setScalar(b && b.mesh ? 1.4 : 0.7); });
    this.gangs(dt, F);
    this.hintText();
  }
  hintText() {
    const el = this.el.hint; if (!el) return; let t = '';
    if (!this.m && !this.cut && this.env.showHint()) {
      const open = this.available();
      if (!this.d.done.includes('homecoming')) t = 'STORY: MEET DEZ AT POPS\'S GARAGE IN OLD TOWN (D ON THE MAP)';
      else if (this.done('sides') && !this.d.gang) t = 'STORY: JOIN A GANG. EACH BOSS IS ON THE MAP: KINGS, SYNDICATE, VIPERS, SAINTS';
      else if (open.length) { const M = open.find(m => !m.gang) || open[0]; t = 'STORY: ' + M.title + ' · ' + CAST[M.who].name + ' AT ' + PLACES[M.at][2].toUpperCase(); }
    }
    if (el.textContent !== t) el.textContent = t; el.classList.toggle('hidden', !t);
  }
  // ---- The gangs on their turf ------------------------------------------------------------------------------------------------------------------------------
  gangs(dt, F) {
    const E = this.env, mine = this.d.gang;
    for (const [id, G] of Object.entries(GANGS)) {
      const hq = PLACES[G.hq], d = Math.hypot(F.x - hq[0], F.z - hq[1]); let H = this.hang.get(id);
      // Three of them hang about outside the boss's place, when you are near.
      if (d < 160 && !H && E.vehicle() !== 'jet' && E.vehicle() !== 'prop') {
        const s = this.spotOf(G.hq, true); H = { list: [], hostile: false }; this.hang.set(id, H);
        for (let i = 0; i < 3; i++) { const a = 1.2 + i * 1.9, x = s.x + Math.cos(a) * 4.5, z = s.z + Math.sin(a) * 4.5; if (!E.clear(x, z)) continue; const W = E.makeWalker(G.key); W.place(x, z, a + Math.PI); W.show(true); H.list.push(W); }
      } else if (H && d > 220) { for (const W of H.list) E.dropWalker(W); this.hang.delete(id); continue; }
      if (!H) continue;
      // A rival: they come for you when you get close.
      if (mine && mine !== id && !H.hostile && E.vehicle() === 'foot' && H.list.some(W => Math.hypot(W.x - F.x, W.z - F.z) < 16)) {
        H.hostile = true; E.hud.toast(G.name + ': YOU ARE ON THEIR TURF', 2.2);
        for (const W of H.list) { E.brawl.spawn(['bruiser', 'armed', 'enforcer'][H.list.indexOf(W) % 3], G.key, { x: W.x, z: W.z, h: W.h, y: W.y }); E.dropWalker(W); } H.list.length = 0;
      }
      for (const W of H.list) { if (Math.hypot(W.x - F.x, W.z - F.z) < 10) W.h += wrapAngle(Math.atan2(F.x - W.x, F.z - W.z) - W.h) * Math.min(1, dt * 2); W.update(dt, { mx: 0, my: 0, sprint: false, jump: false, crouch: false }, 0, null); }
    }
    // Deep in a rival's turf, now and then a few of them come looking for you.
    if (!mine || this.m || !E.canStart()) return;
    this.rivalT -= dt; if (this.rivalT > 0) return; this.rivalT = 70 + Math.random() * 60;
    for (const [id, G] of Object.entries(GANGS)) {
      if (id === mine || id === 'saints') continue; const [tx, tz, tr] = G.turf; if (Math.hypot(F.x - tx, F.z - tz) > tr) continue;
      if (E.vehicle() !== 'foot') continue;
      const a = Math.random() * Math.PI * 2, at = { x: F.x + Math.cos(a) * 26, z: F.z + Math.sin(a) * 26 }; if (!E.clear(at.x, at.z)) continue;
      E.hud.toast(G.name + ' ARE COMING FOR YOU', 2.2); this.spawnGroup(at, 2 + (Math.random() < 0.5 ? 1 : 0), ['armed', 'bruiser', 'enforcer'], G.key, []); break;
    }
  }
  // For the tests and the pause screen.
  get summary() { return { done: this.d.done.length, total: MISSIONS.length, gang: this.d.gang, current: this.m ? this.m.id : null, step: this.st ? this.st.def.do : null }; }
  reset() { this.abandon(); this.d.done.length = 0; this.d.gang = null; this.d.gangs.length = 0; this.env.save(); }
  find(id) { return BY_ID[id]; }
}
