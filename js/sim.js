// The host runs this. No graphics or network code in here, so it can also be played by bots in Node.
import { BIOMES, TWISTS, DIFFS, PERKS, CARS, MAXCARS, TRIP, cleanLook } from './content.js';
import { T, HP, RZ, hx, hz, nb, hexAt, near, blocked, makeWorld, apply, nextSpots, connects, planRoute, carAt, bestAction, altAction, gatherTarget, movePlayer, perk, carV, cap, reach, dirOf, layable, needs, BUILD, TOOLS, isOre, capOf } from './world.js';
import { think } from './bot.js';
import { stepMobs, hurt } from './mobs.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Sim {
  constructor({ diff = 'regular', mode = 'belt', save = null, rand = Math.random } = {}) {
    this.rand = rand; this.players = new Map(); this.out = []; this.muts = []; this.evs = []; this.metaDirty = true;
    this.run = save ? structuredClone(save) : { n: 0, diff, mode, sparks: 0, cars: {}, perks: {}, retries: 0, lamps: 0, rails: 0, time: 0, biome: 'meadow', twist: 'calm' };
    this.saved = structuredClone(this.run); this.order = 'auto'; this.tid = 0; this.lobby();
  }
  get humans() { return [...this.players.values()].filter(p => !p.bot && !p.gone); }
  get crew() { return Math.max(1, [...this.players.values()].filter(p => !p.gone && !p.spare).length); }
  get shared() { return this.run.mode === 'shared'; }
  get tc() { return this.shared ? -1 : this.crew; } // tool rules: see hasTool
  get power() { // robots count for less than people when setting the pace
    let n = 0; for (const p of this.players.values()) if (!p.gone && !p.spare) n += p.bot ? .7 : 1; return Math.max(1, n);
  }
  ev(...e) { this.evs.push(e); }
  mut(...m) { apply(this.w, m); this.muts.push(m); }
  meta() { this.metaDirty = true; }

  // ----- crew -----
  join(id, name, look, bot = false, spare = false) {
    let p = this.players.get(id);
    if (!p) { p = { id, tool: this.players.size % 2, k: null, n: 0, water: 0, stun: 0, swing: 0, got: 0, bot, spare }; this.players.set(id, p); this.place(p, this.players.size - 1); }
    p.gone = false; p.name = String(name || 'Friend').slice(0, 14); p.look = cleanLook(look); p.perks = this.run.perks[id] || {};
    if (this.phase === 'depot' && !this.offers[id]) this.offers[id] = this.offerFor(p);
    this.meta(); return p;
  }
  leave(id) { const p = this.players.get(id); if (!p) return; if (p.k) this.drop(p); if (p.bot || this.phase === 'lobby') this.players.delete(id); else p.gone = true; this.meta(); }
  place(p, k) { p.x = 4.5 + (k % 4) * .9; p.z = (5 + (k < 4 ? 1.6 : -1.6)) * RZ; p.a = 0; p.k = null; p.n = 0; p.stun = 0; p.air = null; p.vx = p.vz = 0; p.warp = (p.warp || 0) + 1; p.water = this.canteen(p); p.path = null; }
  canteen(p) { return 1 + perk(p, 'camel'); }
  setBots(n) {
    const want = Math.max(0, Math.min(8 - this.humans.length, n)), names = ['Bolt', 'Sprocket', 'Rusty', 'Widget', 'Clank', 'Gizmo', 'Pistons'];
    const bots = [...this.players.values()].filter(p => p.bot && !p.spare);
    for (const b of bots.slice(want)) this.players.delete(b.id);
    for (let i = bots.length; i < want; i++) this.join('bot' + i, names[i], { s: 'robot', c: (i * 5 + 8) % 16, d: 7, h: 'none', f: ['wide', 'cyclops', 'specs'][i % 3], x: 'key', m: 'bop' }, true);
    this.meta();
  }
  spares() { for (let i = 0; i < carV(this.run.cars, 'tinker'); i++) this.join('spare' + i, i ? 'Tock' : 'Tick', { s: 'robot', c: 7, d: 5, h: 'antenna', f: 'cyclops', x: 'key', m: 'bop' }, true, true); }

  // ----- phases -----
  lobby() { this.phase = 'lobby'; this.start({ seed: 7, len: 0, biome: 'meadow', lobby: true }); }
  begin() { this.leg(); }
  leg() {
    const R = this.run, first = R.n === 0; this.spares();
    this.phase = 'run'; this.start({ seed: Math.floor(this.rand() * 1e9), len: Math.min(50, 27 + R.n * 2), biome: R.biome, twist: R.twist, bands: R.n < 4 ? 1 : R.n < 8 ? 2 : 3, crates: R.n < 1 ? 1 : R.twist === 'crates' ? 9 : 3 });
    const c = this.crew; this.wait = first ? 14 : 9;
    this.forge.rail = 4; if (R.twist === 'stocked') { this.forge.wood = this.forge.stone = carV(R.cars, 'hopper'); }
    this.forge.wood = Math.max(this.forge.wood, c < 3 ? 2 : 0); this.forge.stone = Math.max(this.forge.stone, c < 3 ? 2 : 0); this.meta();
  }
  start(cfg) {
    this.w = makeWorld(cfg); this.cfg = cfg; this.s = 6.55; this.time = 0; this.muts = []; this.bombs = []; this.speed = 0; this.water = 100;
    this.brakeMax = Math.max(3, DIFFS[this.run.diff].brake * .96 ** this.run.n) + carV(this.run.cars, 'brakes'); this.brake = this.brakeMax; this.stopped = false; this.usedBrake = false;
    this.forge = { wood: 0, stone: 0, rail: 0, p: 0 }; this.mobs = []; this.mobT = 14; this.boss = 0; this.bossAt = 22; this.hook = 0; this.hookMax = 5; this.bounty = 0; this.falls = []; this.fallT = 12; this.melt = 0; this.wound = 0; this.toolT = 0; this.gust = null; this.gustT = 14; this.regrow = []; this.carT = {}; this.legLamps = 0; this.route = null; this.wait = 0;
    let k = 0; for (const p of this.players.values()) this.place(p, k++);
    if (this.shared) { const n = k => 1 + [...this.players.values()].reduce((s, p) => s + perk(p, k), 0); [['axe', 'axe2'], ['pick', 'pick2'], ['bucket', 'pail2']].forEach(([t, pk], j) => { for (let q = 0; q < n(pk); q++) this.w.items[7 * this.w.W + 3 + j * 2 + (q % 2) + this.w.W * Math.floor(q / 2)] = { k: t, n: 1 }; }); }
    if (!cfg.lobby) { let b = 0; for (const p of this.players.values()) b += perk(p, 'boom'); if (b) this.w.items[3 * this.w.W + 5] = { k: 'bomb', n: b }; }
    this.out.push({ t: 'leg', w: structuredClone(this.w), phase: this.phase });
  }
  baseSpeed() {
    const R = this.run, c = this.power; // one friend more or less must not break the game
    const crew = [0, .62, .84, 1, 1.15, 1.33, 1.5, 1.65, 1.8][Math.floor(c)] ?? 1.8, next = [0, .62, .84, 1, 1.15, 1.33, 1.5, 1.65, 1.8][Math.ceil(c)] ?? 1.8;
    // Exponential on purpose: every stop multiplies the last one, so every trip ends eventually.
    return DIFFS[R.diff].speed * (crew + (next - crew) * (c % 1)) * DIFFS[R.diff].grow ** R.n * (R.twist === 'hurry' ? 1.15 : 1) * (1 - carV(R.cars, 'gears')) * (1 + (this.wound || 0) * .15);
  }
  // Small crews get more rails from the same wood and stone.
  get yield() { return this.power < 1.5 ? 2 : this.power < 2.6 ? 1.5 : 1; }

  arrive() {
    const R = this.run, clean = !this.usedBrake, gain = { stop: 2, lamps: this.legLamps, twist: TWISTS[R.twist].bonus, clean: clean ? 1 : 0 };
    R.sparks += gain.stop + gain.lamps + gain.twist + gain.clean; R.lamps += this.legLamps; R.time += this.time; R.n++;
    this.gain = gain; if (R.n % 5 === 0 && R.retries > 0) { R.retries--; gain.retry = 1; } (R.past ||= []).push(R.biome); R.past = R.past.slice(-4); this.phase = R.n === TRIP ? 'win' : 'depot'; this.ev(this.phase === 'win' ? 'win' : 'arrive');
    this.openDepot();
  }
  openDepot() {
    const R = this.run, r = this.rand, take = (a, n) => { a = [...a]; const o = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(r() * a.length), 1)[0]); return o; };
    this.offers = {}; this.ready = {}; this.votes = {}; this.picked = {};
    for (const p of this.players.values()) if (!p.gone) { if (p.bot) this.botPerk(p); else this.offers[p.id] = this.offerFor(p); }
    const cars = Object.keys(R.cars).filter(k => CARS[k].car).length;
    this.shop = take(Object.keys(CARS).filter(k => (R.cars[k] || 0) < CARS[k].v.length && (!CARS[k].car || R.cars[k] || cars < MAXCARS)), 4);
    const past = new Set([R.biome, ...(R.past || [])]), open = Object.keys(BIOMES).filter(b => (BIOMES[b].min || 0) <= R.n && b !== R.biome), fresh = open.filter(b => !past.has(b));
    const nexts = take(fresh.length >= 3 ? fresh : open, 3), tw = Object.keys(TWISTS).filter(t => t !== 'gang' || R.n > 1), hard = take(tw.filter(t => TWISTS[t].bonus > 0), 2), easy = take(tw.filter(t => !TWISTS[t].bonus), 1);
    this.routes = nexts.map((biome, i) => ({ biome, twist: i ? hard[i - 1] : easy[0] }));
    this.saved = structuredClone(R); this.meta();
  }
  offerFor(p) {
    if (this.run.got?.[p.id] === this.run.n) return [];
    const taken = new Set(); for (const q of this.players.values()) if (q !== p) { for (const k in q.perks) taken.add(k); for (const k of this.offers?.[q.id] || []) taken.add(k); }
    const pool = Object.keys(PERKS).filter(k => !taken.has(k) && (p.perks[k] || 0) < PERKS[k].v.length && (!PERKS[k].min || this.crew >= PERKS[k].min) && !(PERKS[k].shared && !this.shared) && !(PERKS[k].belt && this.shared)), o = [];
    while (o.length < 3 && pool.length) o.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    return o;
  }
  botPerk(p) { const o = this.offerFor(p); if (o[0]) { p.perks[o[0]] = (p.perks[o[0]] || 0) + 1; this.run.perks[p.id] = p.perks; (this.run.got ||= {})[p.id] = this.run.n; } }
  pickPerk(id, k) {
    const p = this.players.get(id); if (!p || !['depot', 'win'].includes(this.phase) || this.picked[id] || !this.offers[id]?.includes(k)) return;
    p.perks[k] = (p.perks[k] || 0) + 1; this.run.perks[id] = p.perks; (this.run.got ||= {})[id] = this.run.n; this.picked[id] = k; this.saved = structuredClone(this.run); this.ev('perk', id, k); this.meta();
  }
  vote(id, what) { // 'car:x' or 'route:0'
    if (!['depot', 'win'].includes(this.phase) || !this.players.has(id)) return;
    const v = this.votes[id] ||= {}, [kind, val] = String(what).split(':');
    if (kind === 'route' && this.routes[+val]) v.route = +val;
    if (kind === 'car' && this.shop.includes(val)) {
      v[val] = !v[val]; const R = this.run, cost = this.price(val);
      if (v[val] && R.sparks >= cost && this.humans.filter(h => this.votes[h.id]?.[val]).length * 2 >= this.humans.length) {
        R.sparks -= cost; R.cars[val] = (R.cars[val] || 0) + 1; this.shop = this.shop.filter(k => k !== val); for (const q in this.votes) delete this.votes[q][val];
        this.saved = structuredClone(R); this.ev('buy', val);
      }
    }
    this.meta();
  }
  price(k) { return CARS[k].cost + (this.run.cars[k] || 0); }
  setReady(id, on) {
    if (!['depot', 'win'].includes(this.phase)) return; this.ready[id] = !!on; this.meta();
    if (this.humans.every(h => this.ready[h.id])) {
const c = this.routes.map(() => 0); for (const h of this.humans) { const r = this.votes[h.id]?.route; if (r !== undefined) c[r]++; }
      Object.assign(this.run, this.routes[c.indexOf(Math.max(...c))]); this.saved = structuredClone(this.run); this.leg();
    }
  }
  crash() { this.phase = 'fail'; this.failT = 4.5; this.speed = 0; this.ev('crash'); this.meta(); }
  retry() {
    const R = this.run, D = DIFFS[R.diff]; Object.assign(R, structuredClone(this.saved)); R.retries++;
    if (R.retries > D.tries) { this.phase = 'over'; this.meta(); return; }
    this.saved = structuredClone(R); for (const p of this.players.values()) p.perks = R.perks[p.id] || {};
    this.leg();
  }
  home() { this.run = { names: this.run.names, n: 0, diff: this.run.diff, mode: this.run.mode, sparks: 0, cars: {}, perks: {}, retries: 0, lamps: 0, rails: 0, time: 0, biome: 'meadow', twist: 'calm' }; this.saved = structuredClone(this.run); for (const p of [...this.players.values()]) { p.perks = {}; if (p.spare) this.players.delete(p.id); } this.lobby(); this.meta(); }

  // ----- stuff on the ground -----
  addItem(i, k, n) { // piles never vanish: they slide to the nearest free tile
    const seen = new Set([i]), q = [i];
    while (q.length) { const j = q.shift(), it = this.w.items[j]; if (!blocked(this.w.t[j]) && (!it || it.k === k)) { this.mut('i', j, k, (it?.n || 0) + n); return j; } for (let d = 0; d < 6; d++) { const m = nb(this.w, j, d); if (m >= 0 && !seen.has(m)) { seen.add(m); q.push(m); } } }
  }
  drop(p) { if (p.k) this.addItem(hexAt(this.w, p.x, p.z), p.k, p.n); p.k = null; p.n = 0; }
  give(p, k, n, at) {
    if (!p.k || p.k === k) { const m = Math.min(n, capOf(p, k) - p.n); if (m > 0) { p.k = k; p.n += m; n -= m; } }
    if (n > 0) this.addItem(at, k, n);
  }
  use(p, n) { p.n -= n; if (p.n <= 0) { p.n = 0; p.k = null; } }
  act(p) {
    if (p.stun > 0 || p.air || !['run', 'lobby'].includes(this.phase)) return false;
    const a = bestAction(this.w, this.view(), p); if (!a || a.a === 'none') return false;
    const F = this.forge;
    if (a.a === 'lay') this.lay(p, a.i);
    else if (a.a === 'load') { const n = Math.min(p.n, carV(this.run.cars, 'hopper') - F[p.k]); F[p.k] += n; this.ev('load', p.id, p.k); this.use(p, n); }
    else if (a.a === 'take') { const n = Math.min(cap(p) - p.n, F.rail); F.rail -= n; p.k = 'rail'; p.n += n; this.ev('take', p.id); }
    else if (a.a === 'grab') { const it = this.w.items[a.i], n = Math.min(it.n, capOf(p, it.k) - p.n); p.k = it.k; p.n += n; this.mut('i', a.i, it.k, it.n - n); this.ev('grab', p.id); }
    else if (a.a === 'toss') { this.alt(p); p.hold = false; }
    else if (a.a === 'trade') { const it = { ...this.w.items[a.i] }, k = p.k, n = p.n, m = Math.min(it.n, capOf(p, it.k)); this.mut('i', a.i, it.k, it.n - m); p.k = it.k; p.n = m; this.addItem(a.i, k, n); p.hold = false; this.ev('grab', p.id); }
    else if (a.a === 'melt') { this.use(p, 1); this.ev('load', p.id, 'stone'); if (++this.melt >= 4) { this.melt = 0; this.legLamps++; this.ev('lamp', hexAt(this.w, p.x, p.z), 1); } }
    else if (a.a === 'bridge') { let i = a.i; const was = this.w.t[i], d = this.towards(p, i); let more = perk(p, was === T.WATER ? 'raft' : 'span'); this.mut('t', i, BUILD[was]); while (more-- > 0) { i = nb(this.w, i, d); if (i < 0 || this.w.t[i] !== was) break; this.mut('t', i, BUILD[was]); } this.use(p, 1); this.ev('bridge', p.id, a.i); }
    return true;
  }
  towards(p, i) { const a = Math.atan2(hz(this.w, i) - p.z, hx(this.w, i) - p.x); return (Math.round(a / (Math.PI / 3)) + 6) % 6; }
  lay(p, i) {
    if (!nextSpots(this.w).includes(i)) return false;
    this.mut('p', i); if (p) { this.use(p, 1); } this.run.rails++; this.ev('lay', p?.id || '', i);
    if (this.w.lamps.includes(i)) { this.mut('l', i); let n = 1; for (const q of this.players.values()) n += perk(q, 'lamp'); this.legLamps += n; this.ev('lamp', i, n); }
    if (connects(this.w)) { this.mut('c'); this.ev('connect'); }
    return true;
  }
  alt(p) {
    if (p.stun > 0 || p.air || !['run', 'lobby'].includes(this.phase)) return;
    const a = altAction(this.w, this.view(), p, this.tc); if (!a) return;
    if (a.a === 'swap') { p.tool ^= 1; this.ev('swap', p.id); this.meta(); }
    else if (a.a === 'lift') { if (p.k) return; this.mut('o'); p.k = 'rail'; p.n = 1; this.ev('grab', p.id); }
    else if (a.a === 'toss') {
      const r = 3 + perk(p, 'cannon') + (this.run.twist === 'floaty' ? 2.5 : 0); let x = p.x + Math.cos(p.a) * r, z = p.z + Math.sin(p.a) * r;
      x = Math.max(0, Math.min(this.w.W - 1, x)); z = Math.max(0, Math.min((this.w.H - 1) * RZ, z));
      let k = p.k; const n = p.n; if (k === 'bucketful') k = 'bucket'; let to = null, best = 1.5, foe = null;
      for (const m of this.mobs) for (let f = .3; f <= 1.15 && !foe; f += .1) if (Math.hypot(p.x + (x - p.x) * f - m.x, p.z + (z - p.z) * f - m.z) < (m.type === 'boss' ? 1.6 : .8)) foe = m;
      if (!foe && k !== 'bomb') for (const q of this.players.values()) if (q !== p && !q.gone && (!q.k || q.k === k && q.n < capOf(q, k))) for (let f = .4; f <= 1.15; f += .15) { const d = Math.hypot(p.x + (x - p.x) * f - q.x, p.z + (z - p.z) * f - q.z); if (d < best && d < 1.1) { best = d; to = q; } }
      const F = carAt(this.w, this.s, 1); let hit = false;
      if (!to && !foe && (k === 'wood' || k === 'stone')) for (let f = .3; f <= 1.15; f += .1) if (Math.hypot(p.x + (x - p.x) * f - F.x, p.z + (z - p.z) * f - F.z) < .9) hit = true;
      p.k = null; p.n = 0;
      if (foe) { x = foe.x; z = foe.z; }
      if (k === 'bomb') { this.ev('toss', p.id, k, p.x, p.z, x, z); this.bombs.push({ x, z, t: .4 }); return; }
      if (foe) { hurt(this, foe, 2 + perk(p, 'bonk'), null); this.addItem(hexAt(this.w, Math.max(0, Math.min(this.w.W - 1, x)), Math.max(0, Math.min(8.6, z))), k, n); }
      else if (to) { x = to.x; z = to.z; this.give(to, k, n, hexAt(this.w, x, z)); this.ev('catch', to.id); }
      else if (hit) { x = F.x; z = F.z; const m = Math.min(n, carV(this.run.cars, 'hopper') - this.forge[k]); this.forge[k] += m; if (n > m) this.addItem(hexAt(this.w, p.x, p.z), k, n - m); this.ev('load', p.id, k); }
      else { const j = this.addItem(hexAt(this.w, x, z), k, n); x = hx(this.w, j); z = hz(this.w, j); }
      this.ev('toss', p.id, k, p.x, p.z, x, z);
    }
  }
  view() { return { melt: this.melt, s: this.s, forge: this.forge, cars: this.run.cars }; }
  hit(i, p) { // p may be null when a train car does the work
    const w = this.w, t = w.t[i], all = p && perk(p, 'roll') && (p.got + 1) % perk(p, 'roll') === 0;
    const hp = (w.hp ||= {})[i] = (w.hp[i] ?? HP[t]) - (all ? 9 : 1);
    if (hp > 0) { this.ev('hit', i, t); return false; }
    delete w.hp[i]; this.mut('t', i, T.GROUND); this.ev('break', i, t);
    if (t === T.DRIFT || t === T.WALL || t === T.CLIFF || t === T.HILL) return true;
    if (t === T.CRATE) { const r = this.rand(), B = BIOMES[this.w.biome]; if (r < .35) this.addItem(i, 'bomb', 1); else if (r < .6) this.addItem(i, 'rail', 2); else if (r < .8 && !this.w.lobby) { this.legLamps++; this.ev('lamp', i, 1); } else this.addItem(i, B.ore || 'wood', 3); if (this.w.lobby) this.regrow.push([this.time + 12, i, t]); return true; }
    const k = t === T.ROCK ? 'stone' : t === T.ORE ? BIOMES[this.w.biome].ore : 'wood'; let n = t === T.BIG ? 2 : 1;
    if (p) {
      p.got++; if (this.rand() < perk(p, k === 'wood' ? 'lucky' : k === 'stone' ? 'geode' : 'prospect')) n++;
      if (k === 'wood' && this.rand() < perk(p, 'acorn')) this.regrow.push([this.time + 25, i, T.TREE]);
      if (perk(p, 'popcorn') && p.got % perk(p, 'popcorn') === 0) { this.addItem(i, 'rail', 1); this.ev('pop', i); }
      this.give(p, k, n, i);
    } else this.addItem(i, k, n);
    if (this.w.lobby) this.regrow.push([this.time + 8, i, t]);
    return true;
  }

  boom(x, z) {
    this.ev('boom', x, z); const w = this.w;
    for (const h of near(w, x, z, 1.75)) { const t = w.t[h.i]; if (w.path.includes(h.i)) continue; if (HP[t] || t === T.WALL || t === T.CLIFF || t === T.HILL) { (w.hp ||= {})[h.i] = 1; this.hit(h.i, null); } }
    for (const m of this.mobs) if (Math.hypot(m.x - x, m.z - z) < 2.3) hurt(this, m, 6, null);
    for (const p of this.players.values()) if (!p.gone && Math.hypot(p.x - x, p.z - z) < 1.3) { p.stun = .9; this.ev('ouch', p.id); }
  }
  // ----- tick -----
  step(dt) {
    this.time += dt; const R = this.run, w = this.w;
    if (this.phase === 'fail') { this.failT -= dt; if (this.failT <= 0) this.retry(); return; }
    if (this.phase !== 'run' && this.phase !== 'lobby') return;
    const live = [...this.players.values()].filter(p => !p.gone), eng = carAt(w, this.s, 0), sun = carAt(w, this.s, 2), forge = carAt(w, this.s, 1), crew = this.crew;
    for (const b of this.bombs) if ((b.t -= dt) <= 0) this.boom(b.x, b.z); this.bombs = this.bombs.filter(b => b.t > 0);
    if (this.shared && (this.toolT -= dt) <= 0) { this.toolT = 1; for (const i of Object.keys(w.items).map(Number)) if (TOOLS.has(w.items[i]?.k) && hx(w, i) < eng.x - 9) { const it = { ...w.items[i] }; this.mut('i', i, it.k, 0); this.addItem(hexAt(w, forge.x, forge.z + 1.7), it.k, it.n); this.ev('home', it.k); } } // forgotten tools walk home
    // people
    for (const p of live) {
      p.nearTrain = Math.min(dist(p, eng), dist(p, forge), dist(p, sun)) < 4.5;
      if (p.stun > 0) p.stun -= dt;
      if (p.bot && this.phase === 'run') { const inp = p.stun > 0 ? { x: 0, z: 0 } : think(this, p, dt); movePlayer(w, p, inp, dt, this.env(p)); }
      if (p.stun > 0) { p.swing = 0; continue; }
      const g = p.air ? null : gatherTarget(w, p, this.tc);
      if (g !== null && g !== undefined && g !== -1) {
        const rock = w.t[g] === T.ROCK || w.t[g] === T.ORE; let v = (p.bot && this.shared ? .5 : 1) + perk(p, rock ? 'miner' : 'lumber') + (p.nearTrain ? 0 : perk(p, 'owl'));
        for (const q of live) if (perk(q, 'duo') && dist(p, q) < 2.2 && live.length > 1) { v += perk(q, 'duo'); break; }
        p.swing += dt * v / .38; if (p.swing >= 1) { p.swing = 0; this.hit(g, p); }
      } else p.swing = Math.max(0, p.swing - dt * 2);
      if (p.hold) { p.rep = (p.rep || 0) - dt; if (p.rep <= 0) { p.rep = .17; this.act(p); } } else p.rep = .28;
      if (this.shared) { // the bucket is a real thing you carry
        if (p.k === 'bucket' && near(w, p.x, p.z, 1.3).some(h => w.t[h.i] === T.WATER)) { p.k = 'bucketful'; this.ev('fill', p.id); }
        else if (p.k === 'bucketful' && this.water < 90 && dist(p, sun) < 1.7 && this.phase === 'run') { p.k = 'bucket'; this.water = Math.min(100, this.water + 65); this.ev('pour', p.id); }
        if (!p.bot) p.water = 0;
      }
      // canteen fills and pours by itself
      const c = this.canteen(p);
      if ((!this.shared || p.bot) && p.water < c && near(w, p.x, p.z, 1.3).some(h => w.t[h.i] === T.WATER)) { p.water = c; this.ev('fill', p.id); }
      if (p.water > 0 && this.water < 72 && dist(p, sun) < 1.7 && this.phase === 'run') { p.water--; this.water = Math.min(100, this.water + 55); this.ev('pour', p.id); }
      if (p.k && p.n < capOf(p, p.k)) { // matching piles hop into your hands
        const r = Math.max(.55, perk(p, 'mitts')); for (const h of near(w, p.x, p.z, r)) { const it = w.items[h.i]; if (it?.k === p.k && p.n < cap(p)) { const n = Math.min(it.n, cap(p) - p.n); p.n += n; this.mut('i', h.i, it.k, it.n - n); this.ev('grab', p.id); } }
      }
    }
    for (const r of this.regrow) if (this.time > r[0] && w.t[r[1]] === 0 && !w.path.includes(r[1]) && !w.items[r[1]] && !live.some(p => Math.hypot(hx(w, r[1]) - p.x, hz(w, r[1]) - p.z) < .9)) { this.mut('t', r[1], r[2]); r[0] = 1e9; }
    this.regrow = this.regrow.filter(r => r[0] < 1e8);
    // forge
    const F = this.forge, C = R.cars;
    if (F.wood > 0 && F.stone > 0 && F.rail < carV(C, 'rack')) {
      let v = 1; for (const p of live) if (perk(p, 'forge') && dist(p, forge) < 2.2) v += perk(p, 'forge');
      F.p += dt * v / carV(C, 'bellows');
      if (F.p >= 1) { F.p = 0; F.wood--; F.stone--; F.half = (F.half || 0) + this.yield; const n = Math.floor(F.half); F.half -= n; F.rail += n; this.ev('craft'); }
    }
    if (this.phase === 'lobby') { if (F.rail >= 5) F.rail = 0; return; }
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.ev('go'); return; }
    // the Sun and the train
    const calm = live.some(p => perk(p, 'calm') && dist(p, eng) < 2.4) ? 1 - Math.max(...live.map(p => perk(p, 'calm'))) : 1;
    this.water = Math.max(0, this.water - dt * (R.twist === 'thirsty' ? 1.9 : 1) * (1 - carV(C, 'icecream')) * (crew < 3 ? .75 : 1) * 1.15);
    const mad = this.water <= 0; if (mad && !this.mad) this.ev('tantrum'); this.mad = mad;
    let v = this.baseSpeed() * (mad ? 1.5 : 1); if (w.conn) v = Math.max(3.4, v * 2);
    const end = w.path.length - 1 + .35;
    this.speed += (v - this.speed) * Math.min(1, dt * 1.5);
    if (this.s >= end && !w.conn) {
      this.s = end; if (!this.stopped) { this.stopped = true; this.usedBrake = true; this.ev('screech'); }
      this.brake -= dt * calm; this.speed = 0; if (this.brake <= 0) return this.crash();
    } else { this.stopped = false; this.s = Math.min(w.conn ? 1e9 : end, this.s + this.speed * dt); this.brake = Math.min(this.brakeMax, this.brake + dt * .12); }
    if (w.conn && this.s >= w.path.length - 2) return this.arrive();
    this.cars(dt, C); this.hazards(dt, live);
  }
  env(p) { return { nearTrain: p.nearTrain, juke: carV(this.run.cars, 'juke') || 0, floaty: this.run.twist === 'floaty', slow: p.slow, gust: this.gust && this.gust.t <= 0 ? this.gust : null }; }
  cars(dt, C) {
    const w = this.w, order = Object.keys(C).filter(k => CARS[k].car);
    order.forEach((k, n) => {
      const at = carAt(w, this.s, 3 + n), v = carV(C, k), tick = every => { this.carT[k] = (this.carT[k] || 0) + dt; if (this.carT[k] < every) return false; return true; };
      if (k === 'magnet') { if (tick(.5)) { this.carT[k] = 0; for (const h of near(w, at.x, at.z, v)) { const it = w.items[h.i]; if (it && (it.k === 'wood' || it.k === 'stone') && this.forge[it.k] < carV(C, 'hopper')) { this.forge[it.k]++; this.mut('i', h.i, it.k, it.n - 1); this.ev('zip', h.i, it.k); break; } } } }
      else if (k === 'saw' || k === 'drill' || k === 'crane') { if (tick(v)) { const h = near(w, at.x, at.z, 2.6).filter(h => k === 'saw' ? w.t[h.i] === T.TREE || w.t[h.i] === T.BIG : w.t[h.i] === (k === 'crane' ? T.ORE : T.ROCK)).sort((a, b) => a.d - b.d)[0]; if (h) { this.carT[k] = 0; (w.hp ||= {})[h.i] = 1; this.hit(h.i, null); } } }
      else if (k === 'sling') { if (tick(v) && this.forge.rail > 0) { const i = this.plan()?.[0]; if (i !== undefined && i !== w.end[0] && layable(w.t[i]) && nextSpots(w).includes(i)) { this.carT[k] = 0; this.forge.rail--; this.lay(null, i); } } }
      else if (k === 'green' || k === 'hen') { if (tick(v)) { this.carT[k] = 0; const m = k === 'green' ? 'wood' : 'stone'; if (this.forge[m] < carV(C, 'hopper')) this.forge[m]++; } }
    });
  }
  plan() { const key = this.w.path.length + ':' + this.w.path.at(-1); if (!this.route || this.routeKey !== key || this.time - this.routeT > 4) { this.route = planRoute(this.w); this.routeKey = key; this.routeT = this.time; } return this.route; }
  hazards(dt, live) {
    const w = this.w, B = BIOMES[w.biome], R = this.run;
    if (B.wind) {
      if (this.gust) { this.gust.t -= dt; if (this.gust.t <= 0 && !this.gust.on) { this.gust.on = 1; this.ev('gust'); const d = Math.round(this.gust.a / (Math.PI / 3) + 6) % 6; for (const i of Object.keys(w.items).map(Number)) { const it = w.items[i], j = nb(w, i, d); if (j >= 0 && !blocked(w.t[j]) && !w.items[j]) { this.mut('i', i, it.k, 0); this.mut('i', j, it.k, it.n); } } } if (this.gust.t < -2.2) { this.gust = null; this.gustT = 14 + this.rand() * 8; } }
      else if ((this.gustT -= dt) <= 0) { this.gust = { a: Math.floor(this.rand() * 6) * Math.PI / 3, t: 2 }; this.ev('windup'); }
    }
    if (B.vent) { const ph = this.time % 7; if (ph < this.lastPh) for (let i = 0; i < w.t.length; i++) if (w.t[i] === T.VENT) { this.ev('vent', i); if (w.items[i] && !TOOLS.has(w.items[i].k)) this.mut('i', i, w.items[i].k, 0); for (const p of live) if (!perk(p, 'shoes') && Math.hypot(hx(w, i) - p.x, hz(w, i) - p.z) < .95) { p.stun = 1.3; this.ev('ouch', p.id); } } this.lastPh = ph; }
    stepMobs(this, dt, live);
  }

  // ----- what guests see -----
  snap() {
    const r = v => Math.round(v * 100) / 100;
    return { t: 's', s: Math.round(this.s * 1000) / 1000, v: r(this.speed), wt: Math.ceil(this.wait), tm: r(this.time), wa: Math.round(this.water), br: r(this.brake), bm: this.brakeMax, st: this.stopped ? 1 : 0,
      f: [this.forge.wood, this.forge.stone, this.forge.rail, r(this.forge.p)], g: this.gust ? [r(this.gust.a), r(this.gust.t)] : 0,
      p: [...this.players.values()].filter(p => !p.gone).map(p => [p.id, r(p.x), r(p.z), r(p.a), p.mv ? 1 : 0, p.k || 0, p.n, p.water, p.stun > 0 ? 1 : 0, r(p.swing), p.y ? r(p.y) : 0, p.warp, p.slow ? 1 : 0]),
      hk: this.hook > 0 ? r(this.hookMax - this.hook) : 0, ml: this.melt, wd: this.wound || 0, u: this.mobs.map(u => [u.id, r(u.x), r(u.z), u.car ? 'car:' + u.car[0] : u.k || 0, u.type, r(u.hp / u.max), u.hit > 0 ? 1 : 0, u.land || 0]) };
  }
  metaMsg() {
    const R = this.run, dep = ['depot', 'win'].includes(this.phase);
    return { t: 'meta', phase: this.phase, run: R, crew: this.crew, tc: this.tc, pace: this.baseSpeed() / (DIFFS[R.diff].speed || 1), order: this.order, retriesLeft: DIFFS[R.diff].tries === Infinity ? -1 : Math.max(0, DIFFS[R.diff].tries - R.retries),
      ps: [...this.players.values()].filter(p => !p.gone).map(p => ({ id: p.id, name: p.name, look: p.look, tool: p.tool, perks: p.perks, bot: !!p.bot, spare: !!p.spare })),
      save: this.saved, depot: dep ? { gain: this.gain, offers: this.offers, picked: this.picked, shop: this.shop, votes: this.votes, routes: this.routes, ready: this.ready } : null };
  }
}
