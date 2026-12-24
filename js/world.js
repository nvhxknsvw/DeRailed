// Shared by host and guests: hex maths, map generation, movement, and "what would the action button do".
import { BIOMES, PERKS, CARS, ORES } from './content.js';

export const RZ = Math.sqrt(3) / 2;
export const T = { GROUND: 0, TREE: 1, ROCK: 2, WATER: 3, WALL: 4, PLANK: 5, ICE: 6, DRIFT: 7, JELLY: 8, VENT: 9, BIG: 10, HILL: 11, PIT: 12, CLIFF: 13, GRADE: 14, TRESTLE: 15, TUNNEL: 16, ORE: 17, CRATE: 18 };
const BLOCK = new Set([T.TREE, T.ROCK, T.WATER, T.WALL, T.DRIFT, T.BIG, T.PIT, T.CLIFF, T.ORE, T.CRATE]);
const LAYABLE = new Set([T.GROUND, T.PLANK, T.ICE, T.GRADE, T.TRESTLE, T.TUNNEL]);
export const HP = { [T.TREE]: 3, [T.ROCK]: 3, [T.DRIFT]: 1, [T.BIG]: 5, [T.ORE]: 4, [T.CRATE]: 2 };
// Terrain that needs a carried material before rails can cross it, and what it turns into.
export const BUILD = { [T.WATER]: T.PLANK, [T.HILL]: T.GRADE, [T.PIT]: T.TRESTLE, [T.CLIFF]: T.TUNNEL };
export const needs = (w, t) => t === T.WATER ? 'wood' : BUILD[t] ? BIOMES[w.biome].ore : null;
export const TOOLS = new Set(['axe', 'pick', 'bucket', 'bucketful']);
export const isOre = k => Object.hasOwn(ORES, k || '-');
export const ht = (w, i) => { const t = w.t[i]; return t === T.HILL || t === T.GRADE ? (w.h?.[i] || 1) * .42 : t === T.PIT ? -1.15 : 0; };
export const blocked = t => BLOCK.has(t);
export const layable = t => LAYABLE.has(t);

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const hx = (w, i) => i % w.W + (Math.floor(i / w.W) & 1) * .5;
export const hz = (w, i) => Math.floor(i / w.W) * RZ;
// Directions: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE
export function nb(w, i, d) {
  const x = i % w.W, y = Math.floor(i / w.W), o = y & 1;
  let nx = x, ny = y;
  if (d === 0) nx++; else if (d === 3) nx--;
  else { ny += d < 3 ? 1 : -1; const east = d === 1 || d === 5; nx += east ? o : o - 1; }
  return nx < 0 || ny < 0 || nx >= w.W || ny >= w.H ? -1 : ny * w.W + nx;
}
export function hexAt(w, x, z) {
  let best = -1, bd = 9; const y0 = Math.round(z / RZ);
  for (let y = y0 - 1; y <= y0 + 1; y++) {
    if (y < 0 || y >= w.H) continue;
    const cx = Math.max(0, Math.min(w.W - 1, Math.round(x - (y & 1) * .5)));
    const dx = cx + (y & 1) * .5 - x, dz = y * RZ - z, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = y * w.W + cx; }
  }
  return best;
}
export function near(w, x, z, r) {
  const out = [], y0 = Math.max(0, Math.floor((z - r) / RZ)), y1 = Math.min(w.H - 1, Math.ceil((z + r) / RZ));
  for (let y = y0; y <= y1; y++) for (let c = Math.max(0, Math.floor(x - r - .5)); c <= Math.min(w.W - 1, Math.ceil(x + r)); c++) {
    const dx = c + (y & 1) * .5 - x, dz = y * RZ - z, d = Math.hypot(dx, dz);
    if (d <= r) out.push({ i: y * w.W + c, d, dx, dz });
  }
  return out;
}
export function dirOf(w, a, b) { for (let d = 0; d < 6; d++) if (nb(w, a, d) === b) return d; return -1; }
const gentle = (a, b) => { const k = (b - a + 6) % 6; return k === 0 || k === 1 || k === 5; };

// ---------- map ----------
export function makeWorld({ seed, len, biome, twist = 'calm', lobby = false, crates: cfgCrates = 0, bands = 9 }) {
  const B = BIOMES[biome], r = rng(seed), H = 11, W = lobby ? 24 : 11 + len + 7;
  const w = { W, H, biome, twist, lobby, seed, t: new Array(W * H).fill(0), items: {}, path: [], conn: false, lamps: [], end: [] };
  const id = (x, y) => y * W + x, row0 = 5, row1 = lobby ? 5 : 2 + Math.floor(r() * 7);
  for (let x = 0; x <= 10; x++) w.path.push(id(x, row0));
  for (let x = W - 6; x < W; x++) w.end.push(id(x, row1));
  const dens = twist === 'dense' ? 1.45 : 1;
  const free = (x, y = 5) => x < 9 && y > 2 && y < 8 || x < 12 && y > 3 && y < 7 || x > W - 8;
  // Clumps: seeds that grow outward give shapes people can read at a glance.
  const grow = (type, share, size) => {
    let left = Math.round(share * W * H);
    while (left > 0) {
      let i = id(Math.floor(r() * W), Math.floor(r() * H)); const n = 1 + Math.floor(r() * size);
      for (let k = 0; k < n && left > 0; k++) {
        if (!free(i % W, Math.floor(i / W)) && w.t[i] === 0) { w.t[i] = type; left--; } else left -= .4; const j = nb(w, i, Math.floor(r() * 6)); if (j >= 0) i = j;
      }
    }
  };
  if (lobby) {
    for (const [x, y, t] of [[4,1,1],[5,1,1],[5,2,1],[6,1,1],[3,2,1],[13,8,18],[14,1,2],[15,1,2],[15,2,2],[16,2,2],[16,1,2],[5,9,3],[6,9,3],[6,10,3],[7,9,3],[7,10,3],[16,9,8],[18,8,1],[19,8,2]]) w.t[id(x, y)] = t;
    return w;
  }
  if (biome === 'marsh') { // two meandering streams
    for (const f of [.36, .7]) { let x = Math.round(9 + len * f); for (let y = 0; y < H; y++) { for (let k = 0; k < 2; k++) if (!free(x + k)) w.t[id(x + k, y)] = T.WATER; x += Math.floor(r() * 3) - 1; } }
  }
  grow(T.WATER, B.water, 6); grow(T.WALL, B.wall, 4);
  if (B.ice) grow(T.ICE, B.ice, 12);
  grow(T.TREE, B.tree * dens, 7); grow(T.ROCK, B.rock * dens, 6);
  if (B.drift) grow(T.DRIFT, B.drift, 5);
  if (B.jelly) grow(T.JELLY, B.jelly, 1);
  if (B.vent) grow(T.VENT, B.vent, 1);
  if (B.big) for (let i = 0; i < w.t.length; i++) if (w.t[i] === T.TREE && r() < B.big) w.t[i] = T.BIG;
  // Ridges, canyons and mountain walls run right across the map, with plenty of ore on the near side.
  w.h = {};
  if (B.ridge) {
    const n = Math.min(bands, B.bands), span = W - 29;
    for (let b = 0; b < n; b++) {
      const kind = B.ridge[Math.floor(r() * B.ridge.length)], ty = { hill: T.HILL, pit: T.PIT, cliff: T.CLIFF }[kind], th = kind === 'hill' ? 3 : 1 + (r() < .45 ? 1 : 0);
      let x = Math.round(18 + span * (b + .25 + r() * .3) / n); const x0 = x;
      for (let y = 0; y < H; y++) { for (let k = 0; k < th; k++) if (!free(x + k)) { const i = id(x + k, y); w.t[i] = ty; if (ty === T.HILL) w.h[i] = k === 1 ? 2 : 1; } x += Math.floor(r() * 3) - 1; x = Math.max(x0 - 2, Math.min(x0 + 2, x)); }
      let ore = 5 + th * 2; for (let g = 0; g < 300 && ore > 0; g++) { const i = id(x0 - 3 - Math.floor(r() * 7), Math.floor(r() * H)), t = w.t[i]; if (!free(i % W) && [T.GROUND, T.TREE, T.ROCK, T.WALL].includes(t)) { w.t[i] = T.ORE; ore--; } }
    }
    for (let k = 0; k < W / 9; k++) { let i = id(9 + Math.floor(r() * (W - 18)), Math.floor(r() * H)); const ty = B.ridge[Math.floor(r() * B.ridge.length)] === 'hill' ? T.HILL : r() < .5 ? T.PIT : T.HILL; for (let q = 0; q < 3; q++) { if (!free(i % W, Math.floor(i / W)) && w.t[i] === 0) { w.t[i] = ty; if (ty === T.HILL) w.h[i] = 1; } const j = nb(w, i, Math.floor(r() * 6)); if (j >= 0) i = j; } }
  }
  if (cfgCrates) for (let k = 0, g = 0; k < cfgCrates && g < 200; g++) { const i = id(9 + Math.floor(r() * (W - 19)), Math.floor(r() * H)); if (w.t[i] === 0 && !free(i % W)) { w.t[i] = T.CRATE; k++; } }
  // Never short of anything: every stretch of 10 columns gets enough wood, stone and one pond.
  for (let x0 = 9; x0 < W - 8; x0 += 10) for (const [type, need] of [[T.TREE, 12], [T.ROCK, 12], [T.WATER, 2]]) {
    const x1 = Math.min(W - 8, x0 + 10), n = need * (x1 - x0) / 10; let have = 0;
    for (let x = x0; x < x1; x++) for (let y = 0; y < H; y++) { const t = w.t[id(x, y)]; if (t === type || type === T.TREE && t === T.BIG) have++; }
    for (let g = 0; have < n && g < 400; g++) { const i = id(x0 + Math.floor(r() * (x1 - x0)), type === T.WATER ? (r() < .5 ? 0 : H - 1) : Math.floor(r() * H)); if (w.t[i] === 0) { w.t[i] = type; have++; } }
  }
  // Never a dead end: if no route exists, melt walls, jellies and vents until one does.
  let route = planRoute(w);
  if (!route) { for (let i = 0; i < w.t.length; i++) if ([T.WALL, T.JELLY, T.VENT].includes(w.t[i])) w.t[i] = 0; route = planRoute(w); }
  // Lost lamps sit a little off the easy route.
  const lamps = twist === 'lamps' ? 5 : 2;
  for (let k = 0; k < lamps && route; k++) for (let g = 0; g < 40; g++) {
    const a = route[Math.floor((k + .3 + r() * .5) / lamps * (route.length - 3))], y = Math.floor(a / W), y2 = y + (r() < .5 ? -1 : 1) * (1 + Math.floor(r() * 2));
    if (y2 < 1 || y2 > H - 2) continue; const i = id(a % W, y2);
    if (free(i % W) || w.lamps.includes(i)) continue; w.t[i] = 0; w.lamps.push(i); break;
  }
  return w;
}

// Cheapest legal track from the last rail to the station, allowing only gentle turns.
export function planRoute(w, water = 7) {
  const N = w.W * w.H, a = w.path.at(-1), d0 = dirOf(w, w.path.at(-2), a), goal = w.end[0];
  const dist = new Float32Array(N * 6).fill(1e9), prev = new Int32Array(N * 6).fill(-1), used = new Set(w.path), done = new Uint8Array(N * 6);
  const q = [[0, a * 6 + d0]]; dist[a * 6 + d0] = 0;
  while (q.length) {
    let bi = 0; for (let k = 1; k < q.length; k++) if (q[k][0] < q[bi][0]) bi = k;
    const [c, s] = q[bi]; q[bi] = q[q.length - 1]; q.pop();
    if (done[s]) continue; done[s] = 1;
    const i = Math.floor(s / 6), d = s % 6;
    if (i === goal && gentle(d, 0)) { const out = []; for (let k = s; k >= 0; k = prev[k]) out.push(Math.floor(k / 6)); return out.reverse().slice(1); }
    for (const k of [d, (d + 1) % 6, (d + 5) % 6]) {
      const j = nb(w, i, k); if (j < 0 || used.has(j)) continue;
      const t = w.t[j]; let cost = 1;
      if (t === T.WALL || t === T.JELLY || t === T.VENT) continue;
      if (t === T.TREE || t === T.ROCK) cost = 1.9; else if (t === T.BIG) cost = 2.6; else if (t === T.DRIFT) cost = 1.3; else if (t === T.ORE) cost = 2.3; else if (t === T.CRATE) cost = 1.6; else if (BUILD[t]) cost = t === T.WATER ? water : 5;
      if (k !== d) cost += .05;
      const e = j * 6 + k, nc = c + cost;
      if (nc < dist[e]) { dist[e] = nc; prev[e] = s; q.push([nc, e]); }
    }
  }
  return null;
}

// Host and guests change the world only through these small messages.
export function apply(w, m) {
  if (m[0] === 't') w.t[m[1]] = m[2];
  else if (m[0] === 'i') { if (m[3] > 0) w.items[m[1]] = { k: m[2], n: m[3] }; else delete w.items[m[1]]; }
  else if (m[0] === 'p') w.path.push(m[1]);
  else if (m[0] === 'o') w.path.pop();
  else if (m[0] === 'c') { w.path.push(...w.end); w.conn = true; }
  else if (m[0] === 'l') w.lamps = w.lamps.filter(i => i !== m[1]);
}
export function nextSpots(w) {
  if (w.conn || w.lobby) return [];
  const a = w.path.at(-1), d = dirOf(w, w.path.at(-2), a), out = [];
  for (const k of [d, (d + 1) % 6, (d + 5) % 6]) { const j = nb(w, a, k); if (j >= 0 && layable(w.t[j]) && !w.path.includes(j) && !w.end.includes(j)) out.push(j); }
  return out;
}
export function connects(w) {
  const a = w.path.at(-1), d = dirOf(w, w.path.at(-2), a), k = dirOf(w, a, w.end[0]);
  return k >= 0 && gentle(d, k) && gentle(k, 0);
}

// ---------- train ----------
export const CARGAP = 1.16;
export function trackPoint(w, s) {
  const c = i => { const n = w.path.length; if (i < 0) return [hx(w, w.path[0]) + i, hz(w, w.path[0]), 0]; if (i >= n) { const a = w.path[n - 1], b = w.path[n - 2]; return [hx(w, a) * 2 - hx(w, b), hz(w, a) * 2 - hz(w, b), w.t ? ht(w, a) : 0]; } return [hx(w, w.path[i]), hz(w, w.path[i]), w.t ? ht(w, w.path[i]) : 0]; };
  const i = Math.round(s), f = s - i + .5, C = c(i), P = c(i - 1), N = c(i + 1);
  const ax = (P[0] + C[0]) / 2, az = (P[1] + C[1]) / 2, bx = (N[0] + C[0]) / 2, bz = (N[1] + C[1]) / 2, g = 1 - f;
  return { x: g * g * ax + 2 * g * f * C[0] + f * f * bx, z: g * g * az + 2 * g * f * C[1] + f * f * bz, y: g * g * (P[2] + C[2]) / 2 + 2 * g * f * C[2] + f * f * (N[2] + C[2]) / 2, up: g * (C[2] - P[2]) + f * (N[2] - C[2]),
    a: Math.atan2(g * (C[1] - az) + f * (bz - C[1]), g * (C[0] - ax) + f * (bx - C[0])) };
}
export const carAt = (w, s, k) => trackPoint(w, s - .55 - k * CARGAP); // 0 engine, 1 forge, 2 Sun, 3+ extras

// ---------- players ----------
export const perk = (p, k) => { const l = p.perks?.[k]; return l ? PERKS[k].v[l - 1] : 0; };
export const carV = (cars, k) => { const l = cars[k]; return l ? CARS[k].v[l - 1] : CARS[k].base ?? 0; };
export const cap = p => 4 + perk(p, 'pockets');
export const capOf = (p, k) => TOOLS.has(k) || k === 'bomb' ? 1 : cap(p);
export const reach = p => 1.28 + perk(p, 'arms');
// crew is -1 when the whole crew shares one set of tools
export const hasTool = (p, k, crew) => crew < 0 ? p.bot || p.k === (k ? 'pick' : 'axe') : crew < 3 || p.bot || p.perks?.hands ? true : p.tool === k;
export const RUN = 3.15;

export function movePlayer(w, p, inp, dt, env) {
  // p owns: x,z,a,vx,vz,dash,cd,air. inp: x,z (unit), dash (pressed)
  if (p.air) { // jellycap hop
    const q = p.air; q.t += dt; const f = Math.min(1, q.t / .6);
    p.x = q.x0 + (q.x1 - q.x0) * f; p.z = q.z0 + (q.z1 - q.z0) * f; p.y = Math.sin(f * Math.PI) * 1.7;
    if (f >= 1) { p.air = null; p.y = 0; } return;
  }
  const len = Math.hypot(inp.x, inp.z), soft = perk(p, 'shoes');
  let sp = RUN * (1 + perk(p, 'zoom') + (env.nearTrain ? perk(p, 'sunny') + env.juke : 0));
  p.cd = Math.max(0, (p.cd || 0) - dt); p.dash = Math.max(0, (p.dash || 0) - dt);
  if (inp.dash && !p.cd && len > .1) { p.dash = env.floaty ? .34 : .2; p.cd = 1.3 * (1 - perk(p, 'dash')); p.dashed = 1; }
  if (p.dash) sp *= 2.5; if (env.slow) sp *= .5;
  const goat = perk(p, 'goat'), under = w.t[hexAt(w, p.x, p.z)]; if (under === T.HILL) sp *= goat ? 1 + goat : .8;
  const tx = len > .1 ? inp.x / Math.max(1, len) * sp : 0, tz = len > .1 ? inp.z / Math.max(1, len) * sp : 0;
  const i = hexAt(w, p.x, p.z), ice = w.t[i] === T.ICE && !soft, k = 1 - Math.exp(-dt * (ice ? 2.6 : BIOMES[w.biome].env === 'sea' && !soft ? 8 : 22));
  p.vx = (p.vx || 0) + (tx - (p.vx || 0)) * k; p.vz = (p.vz || 0) + (tz - (p.vz || 0)) * k;
  p.x += p.vx * dt; p.z += p.vz * dt;
  if (env.gust && !soft) { p.x += Math.cos(env.gust.a) * 1.5 * dt; p.z += Math.sin(env.gust.a) * 1.5 * dt; }
  if (len > .1) { const a = Math.atan2(inp.z, inp.x); let da = a - p.a; da = Math.atan2(Math.sin(da), Math.cos(da)); p.a += da * (1 - Math.exp(-dt * 20)); }
  for (let n = 0; n < 2; n++) for (const h of near(w, p.x, p.z, .82)) if (blocked(w.t[h.i])) {
    const q = (.82 - h.d) / (h.d || .01); p.x -= h.dx * q; p.z -= h.dz * q;
  }
  p.x = Math.max(-.2, Math.min(w.W - .5, p.x)); p.z = Math.max(-.1, Math.min((w.H - 1) * RZ + .1, p.z));
  if (w.t[hexAt(w, p.x, p.z)] === T.JELLY && Math.hypot(p.vx, p.vz) > 1) {
    const a = Math.atan2(p.vz, p.vx);
    for (const d of [3.6, 3, 4.2, 2.4, 1.6]) {
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, j = hexAt(w, x, z);
      if (x < 0 || x > w.W - 1 || z < 0 || z > (w.H - 1) * RZ || j < 0 || blocked(w.t[j]) || w.t[j] === T.JELLY) continue;
      p.air = { t: 0, x0: p.x, z0: p.z, x1: hx(w, j), z1: hz(w, j) }; p.bounced = 1; break;
    }
  }
}

export const NAME = { axe: 'axe', pick: 'pickaxe', bucket: 'bucket', bucketful: 'full bucket', bomb: 'dynamite', wood: 'wood', stone: 'stone', rail: 'rails', iron: 'iron', crystal: 'crystal', coral: 'coral' };
// One function decides what the action button does, so the on-screen label is always the truth.
export function bestAction(w, st, p) {
  const R = reach(p), fx = p.x + Math.cos(p.a) * .7, fz = p.z + Math.sin(p.a) * .7;
  const d2 = i => Math.hypot(hx(w, i) - fx, hz(w, i) - fz), dp = i => Math.hypot(hx(w, i) - p.x, hz(w, i) - p.z);
  const forge = carAt(w, st.s, 1), fd = Math.hypot(forge.x - p.x, forge.z - p.z), room = capOf(p, p.k) - (p.n || 0);
  const hop = carV(st.cars, 'hopper'), tool = TOOLS.has(p.k);
  if (p.k === 'rail') {
    const s = nextSpots(w).filter(i => dp(i) < R + .35).sort((a, b) => d2(a) - d2(b))[0];
    if (s !== undefined) return { a: 'lay', i: s, label: 'Lay rail' };
  }
  if ((p.k === 'wood' || p.k === 'stone') && fd < R + .35) {
    if (st.forge[p.k] < hop) return { a: 'load', label: `Load ${p.k}` };
    if (!w.lobby) return { a: 'none', label: `Forge is full of ${p.k}` };
  }
  if ((!p.k || p.k === 'rail' && room > 0) && fd < R + .35 && st.forge.rail > 0) return { a: 'take', label: `Take ${Math.min(room, st.forge.rail)} rail${Math.min(room, st.forge.rail) > 1 ? 's' : ''}` };
  if (p.k === 'wood' || isOre(p.k)) { // the tile the track needs next always wins
    const last = w.path.at(-1), next = i => dirOf(w, last, i) >= 0 ? 0 : 1, s = near(w, p.x, p.z, R).filter(h => needs(w, w.t[h.i]) === p.k && (h.d < .5 || (h.dx * Math.cos(p.a) + h.dz * Math.sin(p.a)) / h.d > .5)).sort((a, b) => next(a.i) - next(b.i) || d2(a.i) - d2(b.i))[0];
    if (s) return { a: 'bridge', i: s.i, label: ({ [T.WATER]: 'Bridge', [T.HILL]: 'Level the hill', [T.PIT]: 'Build a trestle', [T.CLIFF]: 'Dig a tunnel' })[w.t[s.i]] + ` (1 ${p.k})` };
  }
  if (p.k === 'bomb') return { a: 'toss', label: 'Throw dynamite' };
  if (isOre(p.k) && fd < R + .35 && !w.lobby) return { a: 'melt', label: `Melt for sparks (${st.melt || 0}/4)` };
  if (!p.k || room > 0 && !tool) {
    const s = near(w, p.x, p.z, R - .1).filter(h => w.items[h.i] && (!p.k || w.items[h.i].k === p.k)).sort((a, b) => d2(a.i) - d2(b.i))[0];
    if (s) { const it = w.items[s.i], n = Math.min(capOf(p, it.k) - (p.n || 0), it.n); return { a: 'grab', i: s.i, label: `Pick up ${n > 1 || !TOOLS.has(it.k) && it.k !== 'bomb' ? n + ' ' : ''}${NAME[it.k] || it.k}` }; }
  }
  if (p.k) { // hands full: trade what you hold for what is on the ground
    const s = near(w, p.x, p.z, R - .1).filter(h => w.items[h.i] && w.items[h.i].k !== p.k && (tool || TOOLS.has(w.items[h.i].k))).sort((a, b) => d2(a.i) - d2(b.i))[0];
    if (s) return { a: 'trade', i: s.i, label: `Swap for ${NAME[w.items[s.i].k] || w.items[s.i].k}` };
  }
  return null;
}
export function altAction(w, st, p, crew) {
  if (p.k) return { a: 'toss', label: `Throw ${NAME[p.k]}` };
  const f = carAt(w, st.s, 1), last = w.path.at(-1);
  if (crew > 0 && !hasTool(p, p.tool ? 0 : 1, crew) && Math.hypot(f.x - p.x, f.z - p.z) < reach(p) + .5) return { a: 'swap', label: `Swap to ${p.tool ? 'axe' : 'pickaxe'}` };
  if (!w.conn && !w.lobby && w.path.length > 11 && w.path.length - 1 > st.s + 1.2 && Math.hypot(hx(w, last) - p.x, hz(w, last) - p.z) < reach(p)) return { a: 'lift', label: 'Pull up last rail' };
  return null;
}
// What this player would chop right now, if anything.
export function gatherTarget(w, p, crew) {
  let best = null, bs = .35;
  for (const h of near(w, p.x, p.z, reach(p) - .05)) {
    const t = w.t[h.i]; if (!HP[t]) continue;
    const need = t === T.ROCK || t === T.ORE ? 1 : t === T.DRIFT || t === T.CRATE ? -1 : 0;
    if (need >= 0 && !hasTool(p, need, crew)) continue;
    const c = (h.dx * Math.cos(p.a) + h.dz * Math.sin(p.a)) / (h.d || 1), s = c - h.d * .3 + .35;
    if (c > .55 && s > bs) { bs = s; best = h.i; }
  }
  return best;
}
