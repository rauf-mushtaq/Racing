// Your life in the city, beyond the chases: the money you have, the things you buy and what they do, the houses you own, and what an arrest costs you.
//   You start as an ordinary person: casual clothes and about what someone on an average wage has put by (store.js: lifeV).
//   The gym café sells drinks. Good ones (water, a protein shake, a sports drink) build strength or stamina a little and make training quicker for a
//   few minutes; bad ones (a fizzy drink, an energy drink, a beer) take some away and slow training down (the energy drink gives a short burst of speed
//   first). See DRINKS.
//   The jeweller sells watches, chains, rings and earrings, and the clothing store hats, caps and glasses: you wear them (wear.js puts them on you).
//   Any house can be bought: walk in and buy it (its price from its size and where it is). Yours stand empty for you, and you can rest in them.
//   Every arrest costs legal fees, more each time you are arrested (ARREST_FEE): paid from your money, and if that is not enough your houses are sold
//   (the cheapest first) to pay what is owed. Arrested often enough, you are poorer for it.
// The shop card (one for every shop): what is for sale, what it does, the price and what you have; buy, wear or take off.
import { hash3 } from './util.js';

const money = n => '$' + Math.round(n).toLocaleString('en-US');
export const START_CASH = 4200;                // (savings, on an average single wage)

// ---- What is for sale ----------------------------------------------------------------------------------------------------------------------------------
// Drinks. str / sta: experience (gym.js: xpFor(n) = 25 n², so level 1 is 25 and level 4 is 400) added or taken away at once; train: how much quicker
// (or slower) training is for `mins` minutes; sprint: a quicker (or slower) sprint for `smins` minutes.
export const DRINKS = [
  { id: 'water',    name: 'MINERAL WATER',    price: 2,  good: true,  sta: 3,  train: 1.15, mins: 3, blurb: 'Hydrated: training 15% quicker for 3 minutes, a little stamina.' },
  { id: 'isotonic', name: 'SPORTS DRINK',     price: 4,  good: true,  sta: 6,  train: 1.25, mins: 4, blurb: 'Salts and sugar for the treadmill: stamina, and training 25% quicker for 4 minutes.' },
  { id: 'protein',  name: 'PROTEIN SHAKE',    price: 9,  good: true,  str: 8,  train: 1.45, mins: 5, blurb: 'Whey and oats: strength, and training 45% quicker for 5 minutes.' },
  { id: 'green',    name: 'GREEN SMOOTHIE',   price: 7,  good: true,  str: 3, sta: 3, train: 1.2, mins: 4, blurb: 'Spinach, banana, ginger: a little of both, training 20% quicker for 4 minutes.' },
  { id: 'soda',     name: 'FIZZY COLA',       price: 3,  good: false, sta: -4, train: 0.75, mins: 3, blurb: 'A sugar crash: stamina down, training 25% slower for 3 minutes.' },
  { id: 'energy',   name: 'ENERGY DRINK',     price: 5,  good: false, sta: -6, train: 0.7, mins: 3, sprint: 1.1, smins: 1, blurb: 'A rush (a quicker sprint for a minute), then the crash: stamina down, training 30% slower.' },
  { id: 'beer',     name: 'BEER',             price: 6,  good: false, str: -6, sta: -5, train: 0.6, mins: 4, sprint: 0.92, smins: 3, blurb: 'Strength and stamina down, training 40% slower and a slower sprint for a while.' },
];
// Things to wear (wear.js draws them). slot: where it goes (one thing in each).
export const JEWELLERY = [
  { id: 'watch_steel', slot: 'wrist', name: 'STEEL DIVE WATCH', price: 1800, blurb: 'Brushed steel, a black dial. On the left wrist.' },
  { id: 'watch_gold', slot: 'wrist', name: 'GOLD WATCH', price: 14500, blurb: 'Solid gold case and bracelet, a champagne dial.' },
  { id: 'chain_silver', slot: 'neck', name: 'SILVER CHAIN', price: 950, blurb: 'A fine curb chain in sterling silver.' },
  { id: 'chain_gold', slot: 'neck', name: 'GOLD CHAIN', price: 6800, blurb: 'A heavy Cuban link in 18 carat gold, with a pendant.' },
  { id: 'studs', slot: 'ears', name: 'DIAMOND STUDS', price: 3400, blurb: 'A pair of one-carat diamonds.' },
  { id: 'hoops', slot: 'ears', name: 'GOLD HOOPS', price: 1100, blurb: 'Small gold hoops.' },
  { id: 'ring_gold', slot: 'ring', name: 'GOLD SIGNET RING', price: 1300, blurb: 'On the right hand.' },
  { id: 'ring_diamond', slot: 'ring', name: 'DIAMOND RING', price: 9200, blurb: 'A band set with diamonds, on the right hand.' },
];
export const CLOTHES = [
  // Tops and trousers (wear.js makes them from the body of whoever you play, so they fit anyone).
  { id: 'tee_white', slot: 'top', name: 'WHITE T-SHIRT', price: 20, blurb: 'Plain cotton, short sleeves.' },
  { id: 'tee_black', slot: 'top', name: 'BLACK T-SHIRT', price: 20, blurb: 'Plain cotton, short sleeves.' },
  { id: 'polo_navy', slot: 'top', name: 'NAVY POLO SHIRT', price: 45, blurb: 'Cotton piqué.' },
  { id: 'sweat_grey', slot: 'top', name: 'GREY SWEATSHIRT', price: 55, blurb: 'Soft fleece, long sleeves.' },
  { id: 'knit_cream', slot: 'top', name: 'CREAM JUMPER', price: 85, blurb: 'A chunky wool knit.' },
  { id: 'denim_jacket', slot: 'top', name: 'DENIM JACKET', price: 120, blurb: 'Mid-blue denim.' },
  { id: 'bomber', slot: 'top', name: 'OLIVE BOMBER JACKET', price: 150, blurb: 'Nylon, a little sheen.' },
  { id: 'leather_jacket', slot: 'top', name: 'LEATHER JACKET', price: 420, blurb: 'Dark brown leather.' },
  { id: 'puffer', slot: 'top', name: 'BLACK PUFFER JACKET', price: 260, blurb: 'Quilted and padded.' },
  { id: 'jeans_blue', slot: 'legs', name: 'BLUE JEANS', price: 60, blurb: 'Classic indigo denim.' },
  { id: 'jeans_black', slot: 'legs', name: 'BLACK JEANS', price: 60, blurb: 'Black denim.' },
  { id: 'chinos', slot: 'legs', name: 'KHAKI CHINOS', price: 55, blurb: 'Cotton twill.' },
  { id: 'joggers', slot: 'legs', name: 'GREY JOGGERS', price: 40, blurb: 'Fleece, for the gym or not.' },
  { id: 'cargo', slot: 'legs', name: 'OLIVE CARGO TROUSERS', price: 70, blurb: 'Cotton twill, pockets.' },
  { id: 'shorts', slot: 'legs', name: 'NAVY SHORTS', price: 30, blurb: 'Cotton, above the knee.' },
  // Hats and glasses.
  { id: 'cap_black', slot: 'head', name: 'BLACK CAP', price: 35, blurb: 'A plain baseball cap.' },
  { id: 'cap_red', slot: 'head', name: 'RED CAP', price: 35, blurb: 'A baseball cap in red.' },
  { id: 'cap_navy', slot: 'head', name: 'NAVY CAP', price: 35, blurb: 'A baseball cap in navy blue.' },
  { id: 'beanie', slot: 'head', name: 'GREY BEANIE', price: 28, blurb: 'A knitted wool hat.' },
  { id: 'fedora', slot: 'head', name: 'FELT FEDORA', price: 140, blurb: 'Charcoal felt with a black band.' },
  { id: 'shades', slot: 'eyes', name: 'BLACK SUNGLASSES', price: 65, blurb: 'Square black frames, dark lenses.' },
  { id: 'aviators', slot: 'eyes', name: 'AVIATORS', price: 190, blurb: 'Thin gold wire frames, smoked lenses.' },
  { id: 'specs', slot: 'eyes', name: 'GLASSES', price: 95, blurb: 'Clear lenses in tortoiseshell frames.' },
];
export const WEAR_ITEMS = Object.fromEntries([...JEWELLERY, ...CLOTHES].map(i => [i.id, i]));
// The clothes the character came in (part of their model: wear.js takes them off by putting skin and a vest or boxer shorts in their place).
export const OWN = [
  { id: 'own_top', slot: 'top', own: true, name: 'THE TOP YOU CAME IN', price: 0, blurb: 'Take it off: underneath, a plain vest (or put a new top on, which takes it off too).' },
  { id: 'own_legs', slot: 'legs', own: true, name: 'THE TROUSERS YOU CAME IN', price: 0, blurb: 'Take them off: underneath, boxer shorts (or put new trousers on).' },
];
// ---- The gun shop ----------------------------------------------------------------------------------------------------------------------------------
// Guns you do not have yet (weapons.js), boxes of rounds and grenades on top of the full load (up to four times it), body armour (it takes most of a hit
// for you until it is used up), and add-ons for your own cars: armour plating (less damage in a chase), missile racks and a bomb bay (more of them in a
// chase), an engine tune (more power) and sport tyres (more grip). Each add-on has levels, bought one after another.
export const GUN_STOCK = [
  { id: 'gun_revolver', kind: 'gun', gun: 'revolver', name: 'HEAVY REVOLVER', price: 2800, blurb: 'Six big rounds: slow, and very hard-hitting. Key 6.' },
  { id: 'gun_rifle', kind: 'gun', gun: 'rifle', name: 'ASSAULT RIFLE', price: 9500, blurb: 'Thirty rounds, quick and accurate, a red-dot sight. Key 7.' },
  { id: 'gun_sniper', kind: 'gun', gun: 'sniper', name: 'SNIPER RIFLE', price: 16000, blurb: 'Five rounds, one shot is usually enough; aim to look through the scope. Key 8.' },
  { id: 'ammo_pistol', kind: 'ammo', gun: 'pistol', rounds: 48, name: 'PISTOL ROUNDS ×48', price: 90, blurb: 'For the silenced pistol.' },
  { id: 'ammo_smg', kind: 'ammo', gun: 'smg', rounds: 120, name: 'SMG ROUNDS ×120', price: 160, blurb: 'For the submachine gun.' },
  { id: 'ammo_shotgun', kind: 'ammo', gun: 'shotgun', rounds: 24, name: 'SHOTGUN SHELLS ×24', price: 140, blurb: 'For the pump shotgun.' },
  { id: 'ammo_launcher', kind: 'ammo', gun: 'launcher', rounds: 3, name: 'ROCKETS ×3', price: 1500, blurb: 'For the rocket launcher.' },
  { id: 'ammo_revolver', kind: 'ammo', gun: 'revolver', rounds: 24, name: 'REVOLVER ROUNDS ×24', price: 110, blurb: 'For the heavy revolver.' },
  { id: 'ammo_rifle', kind: 'ammo', gun: 'rifle', rounds: 120, name: 'RIFLE ROUNDS ×120', price: 240, blurb: 'For the assault rifle.' },
  { id: 'ammo_sniper', kind: 'ammo', gun: 'sniper', rounds: 15, name: 'SNIPER ROUNDS ×15', price: 300, blurb: 'For the sniper rifle.' },
  { id: 'grenades', kind: 'grenades', n: 4, name: 'GRENADES ×4', price: 600, blurb: 'Up to sixteen at once. G to throw.' },
  { id: 'armour_light', kind: 'armour', points: 50, name: 'LIGHT BODY ARMOUR', price: 900, blurb: 'A vest under your clothes: takes most of a hit for you, until 50 points are used up.' },
  { id: 'armour_heavy', kind: 'armour', points: 100, name: 'HEAVY BODY ARMOUR', price: 2200, blurb: 'Plates front and back: 100 points.' },
  { id: 'mod_plating', kind: 'mod', mod: 'plating', levels: [6000, 14000], name: 'CAR: ARMOUR PLATING', blurb: 'Your own cars take less damage in a chase: a quarter less, then nearly half.' },
  { id: 'mod_missiles', kind: 'mod', mod: 'missiles', levels: [5000, 11000], name: 'CAR: MISSILE RACKS', blurb: 'Four more missiles at the start of every chase (eight at the second level).' },
  { id: 'mod_bombs', kind: 'mod', mod: 'bombs', levels: [4000, 9000], name: 'CAR: BOMB BAY', blurb: 'Three more bombs at the start of every chase (six at the second level).' },
  { id: 'mod_engine', kind: 'mod', mod: 'engine', levels: [7500, 15000, 26000], name: 'CAR: ENGINE TUNE', blurb: 'More power: 10% more torque at each stage (three stages).' },
  { id: 'mod_tyres', kind: 'mod', mod: 'tyres', levels: [3500], name: 'CAR: SPORT TYRES', blurb: 'Softer, stickier tyres: 8% more grip.' },
];
export const MOD = (S, k) => (S.mods && S.mods[k]) | 0;
export const SLOTS = ['top', 'legs', 'head', 'eyes', 'ears', 'neck', 'wrist', 'ring'];
// What everyone starts with in the wardrobe besides what they have on: a white T-shirt and blue jeans (store.js).
export const STARTER_CLOTHES = ['tee_white', 'jeans_blue'];

// What an arrest costs: legal fees that grow with your record (the first $1,500, then $1,500 more each time), plus a tenth of what you have on you.
export const ARREST_FEE = (n, cash) => 1500 * Math.max(1, n) + Math.round(Math.max(0, cash) * 0.1);
// A house's price: its floor area and where it is (nearer the middle is dearer), and a little of its own.
export function housePrice(v) {
  const area = Math.min(400, Math.max(80, v.area || 140)), d = Math.hypot(v.x, v.z), where = d < 700 ? 1.5 : d < 1200 ? 1.2 : 1;
  const k = 0.85 + 0.3 * hash3(Math.round(v.x), Math.round(v.z), 401);
  return Math.round(Math.min(1.6e6, Math.max(95000, area * 1150 * where * k)) / 5000) * 5000;
}

export class Life {
  // env: { settings, save(), toast(text, secs), gym (strength, stamina, settings), audio, dress() (put on what is worn), onChange() }
  constructor(env) { this.env = env; this.buffs = []; this.card = null; this.open = false; this.cur = null; }
  get S() { return this.env.settings; }
  get cash() { return this.S.cash || 0; }
  pay(n) { if (this.cash < n) return false; this.S.cash = this.cash - n; this.env.save(); return true; }
  owns(id) { return id === 'own_top' || id === 'own_legs' || !!(this.S.owned && this.S.owned[id]); }
  worn(slot) { return (this.S.wear || {})[slot] || null; }
  // ---- Drinks: what they do to you ----------------------------------------------------------------------------------------------------------------------
  // (How much quicker training is now, and how much quicker the sprint: all the drinks still working, multiplied.)
  get trainK() { let k = 1; for (const b of this.buffs) if (b.train) k *= b.train; return k; }
  get sprintK() { let k = 1; for (const b of this.buffs) if (b.sprint && b.st > 0) k *= b.sprint; return k; }
  drink(id) {
    const D = DRINKS.find(d => d.id === id); if (!D) return false;
    if (!this.pay(D.price)) { this.toast('NOT ENOUGH MONEY', 1.2); return false; }
    const S = this.S, xp = (key, n) => { if (!n) return; const v = S[key] || 0; S[key] = n > 0 ? Math.max(v, Math.min(v + n, this.capOf())) : Math.max(0, v + n); };
    xp('gymStr', D.str); xp('gymSta', D.sta);
    this.buffs = this.buffs.filter(b => b.id !== id); this.buffs.push({ id, t: D.mins * 60, train: D.train, sprint: D.sprint || 0, st: (D.smins || 0) * 60 });
    this.env.save(); this.env.audio && this.env.audio.beep && this.env.audio.beep(D.good ? 760 : 320, 0.06, 0.15);
    this.toast(`${D.name}: ${D.good ? '' : 'NOT GOOD FOR YOU. '}${D.blurb.toUpperCase()}`, 2.6);
    this.render(); return true;
  }
  capOf() { const g = this.env.gym; return g && g.maxLevel ? 25 * g.maxLevel * g.maxLevel : 25 * 16; }          // (the good drinks build you up as far as your membership lets you train: without one, to level 4)
  update(dt) { for (const b of this.buffs) { b.t -= dt; b.st -= dt; } this.buffs = this.buffs.filter(b => b.t > 0 || b.st > 0); }
  // ---- Things to wear ----------------------------------------------------------------------------------------------------------------------------------
  buyWear(id) {
    const it = WEAR_ITEMS[id]; if (!it) return false;
    if (!this.owns(id)) { if (!this.pay(it.price)) { this.toast('NOT ENOUGH MONEY', 1.2); return false; } (this.S.owned || (this.S.owned = {}))[id] = true; this.toast(it.name + ': YOURS', 1.4); }
    this.wear(id); return true;
  }
  // Put on, or take off. A top or trousers taken off leaves the vest or boxer shorts (null is what you came in: 'own_top', 'own_legs').
  wear(id) {
    const W = this.S.wear || (this.S.wear = {});
    if (id === 'own_top' || id === 'own_legs') {
      const slot = id === 'own_top' ? 'top' : 'legs';
      if (slot === 'legs' && W.legs == null && this.env.canStripLegs && !this.env.canStripLegs()) { this.toast('THESE CANNOT COME OFF: TRY ANOTHER CHARACTER', 1.8); return false; }
      W[slot] = W[slot] == null ? 'bare' : null;
    } else {
      const it = WEAR_ITEMS[id]; if (!it || !this.owns(id)) return false;
      W[it.slot] = this.worn(it.slot) === id ? (it.slot === 'top' || it.slot === 'legs' ? 'bare' : null) : id;
    }
    this.env.save(); this.env.dress && this.env.dress(); this.render(); return true;
  }
  wearing(it) { return it.own ? this.worn(it.slot) == null : this.worn(it.slot) === it.id; }
  // ---- Houses ----------------------------------------------------------------------------------------------------------------------------------------
  homes() { return this.S.homes || (this.S.homes = []); }
  ownsHouse(v) { return !!v && this.homes().some(h => h.id === v.id); }
  buyHouse(v) {
    if (!v || this.ownsHouse(v)) return false; const price = housePrice(v);
    if (!this.pay(price)) { this.toast(`THIS HOUSE IS ${money(price)}: YOU NEED ${money(price - this.cash)} MORE`, 2.2); return false; }
    this.homes().push({ id: v.id, x: Math.round(v.x), z: Math.round(v.z), price }); this.env.save();
    this.toast(`YOU BOUGHT THIS HOUSE FOR ${money(price)}: IT IS ON YOUR MAP`, 2.6); this.env.audio && this.env.audio.beep && this.env.audio.beep(1200, 0.1, 0.2);
    return true;
  }
  // ---- Arrested ------------------------------------------------------------------------------------------------------------------------------------------
  // The legal fees: paid from your money; if that is not enough, houses are sold (the cheapest first, at 80% of what you paid: a quick sale) until it is.
  // Returns { fee, paid, sold: [prices], left } for the booking sheet.
  arrested() {
    const n = (this.S.record && this.S.record.arrests) || 1, fee = ARREST_FEE(n, this.cash), sold = [];
    let cash = this.cash;
    if (cash < fee) {
      const H = this.homes().slice().sort((a, b) => a.price - b.price);
      while (cash < fee && H.length) { const h = H.shift(); cash += Math.round(h.price * 0.8); sold.push(h.price); this.S.homes = this.homes().filter(x => x !== h); }
    }
    const paid = Math.min(fee, cash); this.S.cash = cash - paid; this.env.save();
    return { fee, paid, sold, owed: fee - paid };
  }
  toast(t, s) { this.env.toast && this.env.toast(t, s); }

  // ---- The shop card ---------------------------------------------------------------------------------------------------------------------------------
  // kind: 'cafe' (drinks), 'jewellery', 'clothes'.
  shop(kind) { this.cur = kind; this.open = true; this.render(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); }
  close() { this.open = false; this.cur = null; if (this.card) this.card.classList.add('hidden'); }
  render() {
    if (!this.open || typeof document === 'undefined') return;
    if (!this.card) {
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const el = document.createElement('div'); el.id = 'shopmenu'; el.className = 'hidden'; document.body.appendChild(el); this.card = el;
      el.addEventListener('click', e => { const t = e.target.closest('[data-i],[data-close]'); if (!t) return; e.stopPropagation(); if (t.dataset.close) this.close(); else this.act(t.dataset.i); });
      addEventListener('keydown', e => {
        if (!this.open) return;
        if (e.code === 'Escape') { this.close(); e.preventDefault(); e.stopPropagation(); }
        else if (/^Digit[1-9]$/.test(e.code)) { const it = this.items()[+e.code.slice(5) - 1]; if (it) this.act(it.id); e.preventDefault(); e.stopPropagation(); }
      }, true);
    }
    const kind = this.cur, list = this.items(), title = kind === 'cafe' ? 'THE CAFÉ BAR' : kind === 'jewellery' ? 'DIAMOND JEWELLER' : kind === 'wardrobe' ? 'YOUR WARDROBE' : kind === 'guns' ? 'THE GUN SHOP' : 'THE CLOTHING STORE';
    const sub = kind === 'guns' ? this.gunSub() : kind === 'cafe' ? 'Drinks. The good ones help you train; the bad ones set you back.' : kind === 'wardrobe' ? 'Everything you own: tap to put it on or take it off. With nothing on top or below, you are in your own clothes.' : 'Bought, it is yours for good: tap it again to put it on or take it off.';
    if (kind === 'wardrobe' && !list.length) { this.card.innerHTML = `<div class="sm-box"><div class="sm-head"><b>${title}</b></div><p class="sm-sub">Nothing yet: the clothing store and the jeweller sell things to wear.</p><button class="sm-close" data-close="1">CLOSE (ESC)</button></div>`; this.card.classList.remove('hidden'); return; }
    const rows = kind === 'guns' ? list.map((it, i) => this.gunRow(it, i)).join('') : list.map((it, i) => {
      const own = kind !== 'cafe' && this.owns(it.id), on = own && this.wearing(it);
      const btn = kind === 'cafe' ? `BUY ${money(it.price)}` : on ? 'TAKE OFF' : it.own ? 'PUT BACK ON' : own ? 'WEAR' : `BUY ${money(it.price)}`;
      const dis = kind === 'cafe' || !own ? this.cash < it.price : false;
      return `<div class="sm-row ${on ? 'on' : ''} ${it.good === false ? 'bad' : it.good ? 'good' : ''}"><div><b>${i + 1}. ${it.name}</b><p>${it.blurb}</p></div><button data-i="${it.id}" ${dis ? 'disabled' : ''}>${btn}</button></div>`;
    }).join('');
    const fx = kind === 'cafe' ? this.effects() : '';
    this.card.innerHTML = `<div class="sm-box"><div class="sm-head"><b>${title}</b><em>${money(this.cash)}</em></div><p class="sm-sub">${sub}</p>${fx}<div class="sm-list">${rows}</div><button class="sm-close" data-close="1">CLOSE (ESC)</button></div>`;
    this.card.classList.remove('hidden');
  }
  effects() {
    if (!this.buffs.length) return '';
    const t = Math.round((this.trainK - 1) * 100), s = Math.round((this.sprintK - 1) * 100);
    return `<p class="sm-fx">Right now: training ${t >= 0 ? t + '% quicker' : -t + '% slower'}${s ? `, sprint ${s > 0 ? s + '% quicker' : -s + '% slower'}` : ''}.</p>`;
  }
  items() { return this.cur === 'guns' ? GUN_STOCK : this.cur === 'cafe' ? DRINKS : this.cur === 'jewellery' ? JEWELLERY : this.cur === 'wardrobe' ? [...OWN, ...CLOTHES, ...JEWELLERY].filter(i => this.owns(i.id)).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)) : [...OWN, ...CLOTHES]; }
  // ---- The gun shop's card ------------------------------------------------------------------------------------------------------------------------------
  gunSub() { const S = this.S, A = this.env.arsenal; return `Body armour: ${S.armour | 0} points. Grenades: ${A ? A.gren : 0}. Car add-ons are for your own cars (not ones taken from the street).`; }
  gunState(it) {
    const S = this.S, A = this.env.arsenal;
    if (it.kind === 'gun') return A && A.owns(it.gun) ? { btn: 'YOURS', dis: true } : { btn: `BUY ${money(it.price)}`, price: it.price };
    if (it.kind === 'ammo') { if (A && !A.owns(it.gun)) return { btn: 'NEED THE GUN', dis: true }; const a = A && A.ammo[it.gun]; return { btn: `BUY ${money(it.price)}`, price: it.price, note: a ? `${a.mag + a.reserve} now` : '' }; }
    if (it.kind === 'grenades') return { btn: `BUY ${money(it.price)}`, price: it.price };
    if (it.kind === 'armour') return (S.armour | 0) >= it.points ? { btn: 'WEARING IT', dis: true } : { btn: `BUY ${money(it.price)}`, price: it.price };
    const lv = MOD(S, it.mod); return lv >= it.levels.length ? { btn: 'FITTED', dis: true, note: `level ${lv}` } : { btn: `${lv ? 'UPGRADE' : 'FIT'} ${money(it.levels[lv])}`, price: it.levels[lv], note: lv ? `level ${lv} of ${it.levels.length}` : '' };
  }
  gunRow(it, i) {
    const st = this.gunState(it), dis = st.dis || this.cash < (st.price || 0), head = i === 0 || GUN_STOCK[i - 1].kind !== it.kind && !(it.kind === 'grenades' && GUN_STOCK[i - 1].kind === 'ammo') ? `<h4 class="sm-h">${{ gun: 'GUNS', ammo: 'AMMUNITION AND GRENADES', grenades: 'AMMUNITION AND GRENADES', armour: 'BODY ARMOUR', mod: 'CAR ADD-ONS' }[it.kind]}</h4>` : '';
    return `${head}<div class="sm-row"><div><b>${it.name}</b><p>${it.blurb}${st.note ? ` <em>(${st.note})</em>` : ''}</p></div><button data-i="${it.id}" ${dis ? 'disabled' : ''}>${st.btn}</button></div>`;
  }
  buyGun(id) {
    const it = GUN_STOCK.find(g => g.id === id), A = this.env.arsenal, S = this.S; if (!it) return false;
    const st = this.gunState(it); if (st.dis) return false;
    if (!this.pay(st.price)) { this.toast('NOT ENOUGH MONEY', 1.2); return false; }
    let ok = true;
    if (it.kind === 'gun') { (S.guns || (S.guns = {}))[it.gun] = true; this.toast(it.name + ': YOURS (KEY ' + { revolver: 6, rifle: 7, sniper: 8 }[it.gun] + ')', 2); }
    else if (it.kind === 'ammo') { ok = A && A.buyAmmo(it.gun, it.rounds); this.toast(ok ? it.name + ': LOADED UP' : 'YOU CANNOT CARRY ANY MORE OF THOSE', 1.4); }
    else if (it.kind === 'grenades') { ok = A && A.buyGrenades(it.n); this.toast(ok ? 'GRENADES: ' + A.gren : 'YOU CANNOT CARRY ANY MORE GRENADES', 1.4); }
    else if (it.kind === 'armour') { S.armour = it.points; this.toast(it.name + ': ON', 1.4); }
    else { (S.mods || (S.mods = {}))[it.mod] = MOD(S, it.mod) + 1; this.toast(it.name.replace('CAR: ', '') + ': FITTED TO YOUR CARS (LEVEL ' + S.mods[it.mod] + ')', 2); }
    if (!ok) { S.cash = this.cash + st.price; }                                                 // (nothing to give: no charge)
    this.env.save(); this.env.saveArsenal && this.env.saveArsenal(); this.env.audio && this.env.audio.beep && this.env.audio.beep(ok ? 1000 : 300, 0.07, 0.15);
    this.render(); return ok;
  }
  // Body armour: takes 70% of a hit until its points are used up. Returns what gets through.
  absorb(d) { const a = this.S.armour || 0; if (a <= 0 || !(d > 0)) return d; const take = Math.min(a, d * 0.7); this.S.armour = a - take; if (this.S.armour <= 0.01) { this.S.armour = 0; this.toast('YOUR BODY ARMOUR IS GONE', 1.4); } return d - take; }
  act(id) { if (this.cur === 'guns') { this.buyGun(id); this.env.onChange && this.env.onChange(); return; } if (this.cur === 'cafe') this.drink(id); else if (this.owns(id)) this.wear(id); else this.buyWear(id); this.render(); this.env.onChange && this.env.onChange(); }
}

const CSS = `
  #shopmenu.hidden { display: none; }
  #shopmenu { position: fixed; inset: 0; z-index: 55; display: grid; place-items: center; background: rgba(4,4,8,0.45); pointer-events: auto; }
  #shopmenu .sm-box { width: min(620px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto; background: rgba(12,13,16,0.95); border: 1px solid rgba(255,255,255,0.16); border-radius: 16px; padding: 16px 18px; color: #fff; font: 500 14px Barlow, sans-serif; }
  #shopmenu .sm-head { display: flex; align-items: baseline; gap: 10px; } #shopmenu .sm-head b { font: 800 italic 28px 'Barlow Condensed', sans-serif; } #shopmenu .sm-head em { margin-left: auto; font: 700 20px 'Barlow Condensed', sans-serif; font-style: normal; color: #7dffa8; }
  #shopmenu h4.sm-h { margin: 12px 0 6px; font: 800 14px 'Barlow Condensed', sans-serif; letter-spacing: 0.18em; opacity: 0.7; }
  #shopmenu .sm-sub, #shopmenu .sm-fx { margin: 2px 0 10px; opacity: 0.75; } #shopmenu .sm-fx { color: #f2c230; opacity: 1; }
  #shopmenu .sm-row { display: flex; gap: 10px; align-items: center; border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; padding: 8px 10px; margin-bottom: 7px; }
  #shopmenu .sm-row.good { border-left: 4px solid #4fd17a; } #shopmenu .sm-row.bad { border-left: 4px solid #e0503a; } #shopmenu .sm-row.on { border-color: #f2c230; background: rgba(242,194,48,0.1); }
  #shopmenu .sm-row div { flex: 1; } #shopmenu .sm-row b { font: 700 16px 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; } #shopmenu .sm-row p { margin: 2px 0 0; font-size: 12.5px; opacity: 0.75; }
  #shopmenu button { font: 800 italic 15px 'Barlow Condensed', sans-serif; border: 0; border-radius: 8px; padding: 8px 12px; color: #1a0c06; background: linear-gradient(90deg, #f2c230, #ff7a2a); cursor: pointer; white-space: nowrap; }
  #shopmenu button[disabled] { background: rgba(255,255,255,0.14); color: rgba(255,255,255,0.55); cursor: default; } #shopmenu .sm-close { background: rgba(255,255,255,0.14); color: #fff; margin-top: 6px; }`;
