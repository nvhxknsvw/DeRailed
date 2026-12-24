// Creatures. The host moves them; each kind wants something different from the crew.
import { BIOMES, CARS, MOBS } from './content.js';
import { T, RZ, hx, hz, hexAt, near, nb, blocked, carAt, carV, perk, TOOLS, nextSpots } from './world.js';

const L = (x, z, m) => Math.hypot(x - m.x, z - m.z);
const go = (m, x, z, v, dt) => { const d = L(x, z, m); if (d > .05) { const s = Math.min(1, v * dt / d); m.x += (x - m.x) * s; m.z += (z - m.z) * s; } return d; };
const cars = sim => Object.keys(sim.run.cars).filter(k => CARS[k].car);
export const rear = sim => carAt(sim.w, sim.s, 2 + cars(sim).length);

export function spawn(sim, type) {
  const w = sim.w, e = carAt(sim.w, sim.s, 0), r = sim.rand, top = r() < .5, hp = type === 'boss' ? 6 + sim.crew * 4 + sim.run.n : MOBS[type].hp + Math.floor(sim.run.n / 8);
  const m = { id: ++sim.tid, type, x: Math.max(1, Math.min(w.W - 2, e.x + (type === 'bandit' ? -5 : 3) + r() * 6)), z: top ? -1.4 : (w.H - 1) * RZ + 1.4, k: null, n: 0, hp, max: hp, t: 0, cd: 2 + r() * 2, top };
  sim.mobs.push(m); sim.ev('mob', type); return m;
}
export function hurt(sim, m, n, p) {
  if (m.hp <= 0) return; m.hp -= n; sim.ev('bonk', m.x, m.z); m.hit = .25;
  if (p) { const d = L(p.x, p.z, m) || 1; m.x += (m.x - p.x) / d * .5; m.z += (m.z - p.z) / d * .5; }
  if (m.hp > 0) return;
  sim.ev('poof', m.x, m.z); sim.run.bonks = (sim.run.bonks || 0) + 1; const at = hexAt(sim.w, Math.max(0, Math.min(sim.w.W - 1, m.x)), Math.max(0, Math.min(8.6, m.z)));
  if (m.car) { sim.run.cars[m.car[0]] = m.car[1]; sim.ev('saved', m.car[0]); sim.meta(); }
  else if (m.k === 'spark') { sim.run.sparks += m.n; sim.meta(); } else if (m.k) sim.addItem(at, m.k, m.n);
  if (m.type === 'boss') { sim.legLamps += 3; sim.ev('bossdown'); sim.addItem(at, 'bomb', 1); }
  if (m.type === 'bandit' && sim.run.twist === 'gang' && ++sim.bounty % 3 === 0) { sim.legLamps++; sim.ev('lamp', at, 1); }
}
const stun = (sim, p, t) => { p.stun = t * (perk(p, 'shoes') ? .5 : 1); sim.ev('ouch', p.id); };

export function stepMobs(sim, dt, live) {
  const w = sim.w, R = sim.run, B = BIOMES[w.biome], eng = carAt(w, sim.s, 0), forge = carAt(w, sim.s, 1), sun = carAt(w, sim.s, 2), tail = rear(sim), Z = (w.H - 1) * RZ;
  // who comes, and how often: more every stop
  if (R.n >= 1 && !w.conn) {
    if ((sim.mobT -= dt) <= 0) {
      const busy = R.twist === 'puffs' || B.puffs, kinds = [...(B.mobs || []), ...(B.mobs || []), 'puff']; if (busy) kinds.push('puff', 'puff'); if (R.twist === 'gang') kinds.push('bandit', 'bandit', 'bandit'); else if (R.n >= 3) kinds.push('bandit');
      sim.mobT = Math.max(5, (busy ? 12 : 20) - R.n * .9) * (.7 + sim.rand() * .6) * (sim.crew < 3 ? 1.3 : 1);
      if (sim.mobs.length < 3 + R.n / 2) { const k = kinds[Math.floor(sim.rand() * kinds.length)]; const n = k === 'bandit' ? Math.min(3, 1 + Math.floor(sim.crew / 3)) : k === 'puff' && busy ? 2 : 1; for (let i = 0; i < n; i++) spawn(sim, k); }
    }
    if ((R.n + 1) % 5 === 0 && !sim.boss && sim.time > sim.bossAt) { sim.boss = 1; spawn(sim, 'boss'); }
  }
  let hook = 0; sim.wound = 0; for (const p of live) p.slow = 0;
  for (const m of sim.mobs) {
    m.t += dt; m.cd -= dt; m.hit = Math.max(0, (m.hit || 0) - dt);
    const P = live.reduce((a, p) => !a || L(p.x, p.z, m) < L(a.x, a.z, m) ? p : a, null), pd = P ? L(P.x, P.z, m) : 99, away = z => z < Z / 2 ? -3 : Z + 3;
    switch (m.type) {
      case 'puff': {
        if (m.k) { go(m, m.x, away(m.z), 1.7, dt); break; }
        let b = 99, bi = -1; for (const i in w.items) if (!TOOLS.has(w.items[i].k)) { const d = L(hx(w, +i), hz(w, +i), m); if (d < b) { b = d; bi = +i; } }
        if (bi < 0) go(m, m.x, m.t > 12 ? -4 : 2 + Math.sin(m.t) * 2, 1, dt); else if (go(m, hx(w, bi), hz(w, bi), 1.6, dt) < .3) { const it = w.items[bi]; m.k = it.k; m.n = Math.min(2, it.n); sim.mut('i', bi, it.k, it.n - m.n); sim.ev('nab', bi); } break;
      }
      case 'bandit':
        if (m.car || m.k) { if (go(m, m.x - 2, m.top ? -4 : Z + 4, 1.05, dt) < 1 || m.x < -3) m.x = -9; }
        else if (go(m, tail.x + (m.id % 2 ? .3 : -.3), tail.z + (m.top ? -.55 : .55), 1.9, dt) < .5) { hook++; m.held = 1; } break;
      case 'brute': // keeps its distance and lobs snowballs
        if (pd > 5) go(m, P.x, P.z, 1.1, dt); else if (m.cd <= 0 && P) { if (!m.aim) { m.aim = { x: P.x, z: P.z }; m.cd = .8; sim.ev('ball', m.x, m.z, P.x, P.z); } else { for (const p of live) if (L(p.x, p.z, m.aim) < .85) stun(sim, p, 1.1); m.aim = null; m.cd = 2.6; } } break;
      case 'bat': { const q = live.filter(p => p.k).sort((a, b) => L(a.x, a.z, m) - L(b.x, b.z, m))[0] || P; if (m.cd > 0) go(m, m.x + Math.sin(m.t * 2) * 3, 1 + Math.cos(m.t) * 4 + 3, 2, dt); else if (q && go(m, q.x, q.z, 3.1, dt) < .5) { if (q.k) { sim.drop(q); sim.ev('ouch', q.id); } m.cd = 5; } break; }
      case 'digger': { const a = w.path.at(-1), tx = Math.min(w.W - 8, hx(w, a) + 2.5), tz = hz(w, a); if (go(m, tx, tz + Math.sin(m.id) * 1.2, 1.5, dt) < .6 && m.cd <= 0 && !w.conn) { m.cd = 5; for (const h of near(w, m.x, m.z, 1.2)) if (w.t[h.i] === 0 && !w.path.includes(h.i) && !w.items[h.i] && !w.lamps.includes(h.i) && !live.some(p => L(hx(w, h.i), hz(w, h.i), p) < .85)) { sim.mut('t', h.i, T.ROCK); sim.ev('dig', h.i); break; } } break; }
      case 'tick': if (go(m, eng.x - .2, eng.z + (m.id % 2 ? .4 : -.4), 2, dt) < .4) sim.wound++; break;
      case 'crab': { const a = w.path.at(-1); if (w.conn) { go(m, m.x, away(m.z), 1.5, dt); break; } if (go(m, hx(w, a), hz(w, a), 1.4, dt) < .35 && w.path.length > 12 && w.path.length - 1 > sim.s + 1.3) { m.snip = (m.snip || 0) + dt; if (m.snip > 2.5) { m.snip = 0; sim.mut('o'); sim.addItem(a, 'rail', 1); sim.ev('snip', a); m.cd = 2; } } else m.snip = 0; break; }
      case 'blot': if (pd > 2.4) go(m, P.x, P.z, 1.5, dt); else if (m.cd <= 0) { m.cd = 7; sim.ev('ink', P.id); } break;
      case 'glint': if (m.k) go(m, m.x, away(m.z), 2, dt); else if (sim.forge.rail < 1 && m.t > 15) go(m, m.x, away(m.z), 2, dt); else if (go(m, forge.x, forge.z, 2, dt) < .4 && sim.forge.rail > 0) { m.k = 'rail'; m.n = 1; sim.forge.rail--; sim.ev('nab', hexAt(w, m.x, m.z)); } break;
      case 'hush': if (go(m, sun.x, sun.z + .4, 1.4, dt) < .7) sim.water = Math.max(0, sim.water - 5 * dt); break;
      case 'glomp': if (P && go(m, P.x, P.z, 1.9, dt) < .45) P.slow = 1; break;
      case 'sting': if (P && go(m, P.x, P.z, m.cd > 0 ? .8 : 2.7, dt) < .6 && m.cd <= 0) { stun(sim, P, 1.2); m.cd = 4; } break;
      case 'cinder': if (go(m, forge.x, forge.z + .5, 1.6, dt) < .6 && m.cd <= 0) { m.cd = 2.5; if (sim.forge.wood > 0) { sim.forge.wood--; sim.ev('burn'); } } break;
      case 'boss': { const c = m.t % 13; if (c < 6) { m.land = 0; go(m, sun.x + Math.cos(m.t * 1.3) * 4, 4.3 + Math.sin(m.t * 1.3) * 3.4, 4, dt); } else { if (!m.land && go(m, sun.x, sun.z, 5, dt) < .4) { m.land = 1; sim.ev('slam'); } if (m.land) { m.x = sun.x; m.z = sun.z; sim.water = Math.max(0, sim.water - 6 * dt); } } break; }
    }
    // bonking: just run into them. Dashing hits harder.
    if (m.type !== 'boss' || m.land) for (const p of live) if (!p.stun || p.stun <= 0) { p.bk = (p.bk || 0); if (p.bk <= 0 && L(p.x, p.z, m) < (m.type === 'boss' ? 1.7 : .95)) { p.bk = .45; hurt(sim, m, (p.dashT > 0 ? 3 : 1) + perk(p, 'bonk'), p); if (m.type === 'boss') { m.x = sun.x; m.z = sun.z; } } }
    const fear = m.type === 'puff' && (live.some(p => perk(p, 'scary') && L(p.x, p.z, m) < perk(p, 'scary')) || carV(R.cars, 'scare') && L(forge.x, forge.z, m) < carV(R.cars, 'scare')); if (fear) hurt(sim, m, 9);
  }
  for (const p of live) { p.bk = Math.max(0, (p.bk || 0) - dt); p.dashT = Math.max(0, (p.dashT || 0) - dt); }
  const need = 5 + (carV(R.cars, 'goose') || 0); sim.hookMax = need;
  if (hook) { sim.hook += dt; if (sim.hook >= need) { sim.hook = 0; const m = sim.mobs.find(q => q.held && q.hp > 0 && !q.car && !q.k), k = cars(sim).at(-1); if (m) { if (k) { m.car = [k, R.cars[k]]; delete R.cars[k]; sim.ev('stolen', k); } else { m.k = 'spark'; m.n = Math.min(2, R.sparks); R.sparks -= m.n; sim.ev('stolen', ''); } sim.meta(); } } } else sim.hook = Math.max(0, sim.hook - dt * 2);
  sim.mobs = sim.mobs.filter(m => m.hp > 0 && m.z > -2.6 && m.z < Z + 2.6 && m.x > -8);
  if (carV(R.cars, 'cannon')) { sim.pea = (sim.pea || 0) + dt; if (sim.pea > carV(R.cars, 'cannon')) { const m = sim.mobs.filter(q => L(eng.x, eng.z, q) < 7).sort((a, b) => L(eng.x, eng.z, a) - L(eng.x, eng.z, b))[0]; if (m) { sim.pea = 0; sim.ev('shot', eng.x, eng.z, m.x, m.z); hurt(sim, m, 1); } } }
  // things that fall from above and leave treasure
  if ((B.fall || R.twist === 'meteors') && (sim.fallT -= dt) <= 0) { sim.fallT = (R.twist === 'meteors' ? 9 : 17) + sim.rand() * 6; for (let k = 0; k < 3; k++) { const i = hexAt(w, eng.x + 2 + sim.rand() * 9, sim.rand() * Z); if (w.t[i] === 0 && !w.path.includes(i)) { sim.falls.push({ i, t: 2.2 }); sim.ev('fall', i); } } }
  for (const f of sim.falls) if ((f.t -= dt) <= 0) { const x = hx(w, f.i), z = hz(w, f.i); for (const p of live) if (L(p.x, p.z, { x, z }) < 1) stun(sim, p, 1.2); sim.ev('land', f.i); if (w.t[f.i] === 0 && !w.path.includes(f.i) && !w.items[f.i] && !live.some(p => L(p.x, p.z, { x, z }) < .85)) sim.mut('t', f.i, R.twist === 'meteors' && sim.rand() < .5 ? T.CRATE : B.ore ? T.ORE : T.CRATE); }
  sim.falls = sim.falls.filter(f => f.t > 0);
}
