// Robot helpers. They plan around obstacles, share jobs instead of racing for the same one, and never block you.
import { T, HP, RZ, hx, hz, nb, hexAt, near, blocked, nextSpots, carAt, carV, cap, reach } from './world.js';

const D = (w, i, o) => Math.hypot(hx(w, i) - o.x, hz(w, i) - o.z);

// Walk map from the robot: breakable things are passable but slow.
function flood(w, from, avoidVents) {
  const N = w.W * w.H, dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), q = [from]; dist[from] = 0;
  while (q.length) {
    let b = 0; for (let k = 1; k < q.length; k++) if (dist[q[k]] < dist[q[b]]) b = k;
    const i = q[b]; q[b] = q[q.length - 1]; q.pop();
    for (let d = 0; d < 6; d++) {
      const j = nb(w, i, d); if (j < 0) continue; const t = w.t[j];
      if (t === T.WATER || t === T.WALL || t === T.JELLY) continue;
      const c = dist[i] + (HP[t] ? 1 + HP[t] * 1.3 : t === T.VENT && avoidVents ? 5 : 1);
      if (c < dist[j]) { if (dist[j] > 1e8) q.push(j); dist[j] = c; prev[j] = i; }
    }
  }
  return { dist, prev };
}

function choose(sim, p) {
  const w = sim.w, F = sim.forge, C = sim.run.cars, others = [...sim.players.values()].filter(q => q.bot && q !== p), hop = carV(C, 'hopper');
  const forge = carAt(w, sim.s, 1), sun = carAt(w, sim.s, 2), route = sim.plan() || [], left = w.path.length - 1 - sim.s;
  const taken = j => others.filter(q => q.job?.t === j).length, order = sim.order;
  const f = p.flood = flood(w, hexAt(w, p.x, p.z), w.biome === 'ember');
  const at = (o, r) => { let b = -1, bd = 1e9; for (const h of near(w, o.x, o.z, r)) if (!blocked(w.t[h.i]) && f.dist[h.i] < bd) { bd = f.dist[h.i]; b = h.i; } return b; };
  const aheadBlocked = route.slice(0, 7).find(i => blocked(w.t[i]));
  if (order === 'hold') return { t: 'hold', go: at(forge, 2.2) };
  if (p.k === 'rail') {
    if (w.conn) return { t: 'idle', go: at(forge, 2) };
    const n = route[0]; if (n !== undefined && !blocked(w.t[n])) return { t: 'lay', go: at({ x: hx(w, n), z: hz(w, n) }, 1.2), i: n };
    if (n !== undefined && w.t[n] !== T.WATER) return { t: 'clear', go: n, i: n };
    return { t: 'drop' };
  }
  if (sim.water < 45 && !taken('water') && order !== 'gather') {
    if (p.water > 0) return { t: 'water', go: at(sun, 1.35) };
    let b = -1, bd = 1e9; for (let i = 0; i < w.t.length; i++) if (w.t[i] === T.WATER) for (let d = 0; d < 6; d++) { const j = nb(w, i, d); if (j >= 0 && f.dist[j] < bd) { bd = f.dist[j]; b = j; } }
    if (b >= 0) return { t: 'water', go: b };
  }
  if (w.conn) return { t: 'idle', go: at(forge, 2) };
  if (p.k === 'wood' && aheadBlocked !== undefined && w.t[aheadBlocked] === T.WATER && !taken('bridge')) {
    let b = -1, bd = 1e9; for (let d = 0; d < 6; d++) { const j = nb(w, aheadBlocked, d); if (j >= 0 && f.dist[j] < bd) { bd = f.dist[j]; b = j; } } if (b >= 0) return { t: 'bridge', go: b, i: aheadBlocked };
  }
  const needBridge = aheadBlocked !== undefined && w.t[aheadBlocked] === T.WATER && F.wood >= 0 && !others.some(q => q.k === 'wood');
  const wantRail = F.rail >= (left < 3.5 ? 1 : Math.min(3, carV(C, 'rack')));
  if (!p.k && wantRail && !taken('rail') && !others.some(q => q.k === 'rail') && order !== 'gather' && route[0] !== undefined && w.t[route[0]] !== T.WATER) return { t: 'rail', go: at(forge, 1.3) };
  if (p.k && p.k !== 'rail' && p.n >= Math.min(cap(p), left < 4 ? 2 : 4) && F[p.k] < hop && !needBridge) return { t: 'load', go: at(forge, 1.3) };
  if (aheadBlocked !== undefined && w.t[aheadBlocked] !== T.WATER && !taken('clear') && (!p.k || p.k === (w.t[aheadBlocked] === T.ROCK ? 'stone' : 'wood')) && order !== 'gather') return { t: 'clear', go: aheadBlocked, i: aheadBlocked };
  // gather whichever the forge will run out of first, counting what everyone already carries
  const have = k => F[k] + others.reduce((s, q) => s + (q.k === k ? q.n : q.job?.want === k ? 2 : 0), 0) + [...sim.players.values()].reduce((s, q) => s + (!q.bot && q.k === k ? q.n : 0), 0);
  let k = p.k || (needBridge ? 'wood' : have('wood') <= have('stone') ? 'wood' : 'stone'), b = -1, bs = 1e9;
  if (F[k] >= hop && !needBridge) { if (p.k) return { t: 'drop' }; k = k === 'wood' ? 'stone' : 'wood'; }
  const x0 = forge.x - 1.5, claimed = new Set(others.map(q => q.job?.i).filter(i => i !== undefined));
  for (let i = 0; i < w.t.length; i++) {
    const t = w.t[i], it = w.items[i]; if (f.dist[i] > 1e8 || claimed.has(i)) continue;
    const yes = it?.k === k || (k === 'wood' ? t === T.TREE || t === T.BIG : t === T.ROCK); if (!yes) continue;
    const s = f.dist[i] + D(w, i, forge) * .45 + (hx(w, i) < x0 ? 3 : 0) - (it ? 1 + it.n : 0);
    if (s < bs) { bs = s; b = i; }
  }
  if (p.k && p.n >= 2 && bs > 9 && F[p.k] < hop) return { t: 'load', go: at(forge, 1.3) };
  return b < 0 ? p.k ? { t: 'load', go: at(forge, 1.3) } : { t: 'idle', go: at(forge, 2) } : { t: 'gather', go: b, i: b, want: k };
}

export function think(sim, p, dt) {
  const w = sim.w; p.thinkT = (p.thinkT || 0) - dt;
  if (p.thinkT <= 0 || !p.job) {
    p.thinkT = .3 + sim.rand() * .1; p.job = choose(sim, p);
    const go = p.job.go; p.steps = [];
    if (go >= 0) for (let i = go; i >= 0; i = p.flood.prev[i]) p.steps.unshift(i);
    p.steps.shift();
  }
  const J = p.job; p.actT = (p.actT || 0) - dt;
  if (p.actT <= 0) {
    p.actT = .22; const face = i => { p.a = Math.atan2(hz(w, i) - p.z, hx(w, i) - p.x); };
    if (J.t === 'lay' && nextSpots(w).includes(J.i) && D(w, J.i, p) < reach(p) + .3) { if (sim.lay(p, J.i)) p.thinkT = 0; }
    else if (J.t === 'bridge' && D(w, J.i, p) < reach(p)) { face(J.i); if (sim.act(p)) p.thinkT = 0; }
    else if (J.t === 'load' || J.t === 'rail') { const f = carAt(w, sim.s, 1); if (Math.hypot(f.x - p.x, f.z - p.z) < reach(p) + .3 && sim.act(p)) p.thinkT = 0; }
    else if (J.t === 'gather' && w.items[J.i] && D(w, J.i, p) < reach(p) - .15) { face(J.i); if (sim.act(p)) p.thinkT = 0; }
    else if (J.t === 'drop') { sim.drop(p); p.thinkT = 0; }
  }
  while (p.steps?.length && D(w, p.steps[0], p) < .28) p.steps.shift();
  let tx = 0, tz = 0; const n = p.steps?.[0] ?? (J.go >= 0 ? J.go : undefined);
  if (n !== undefined) {
    tx = hx(w, n) - p.x; tz = hz(w, n) - p.z; const d = Math.hypot(tx, tz) || 1; tx /= d; tz /= d;
    if (HP[w.t[n]] && d < 1.05) { p.a = Math.atan2(tz, tx); p.mv = false; return { x: 0, z: 0 }; } // stand still and chop
    if (d < .12) tx = tz = 0;
  }
  // step aside for people
  if (Math.hypot(tx, tz) < .1) for (const q of sim.players.values()) if (!q.bot && !q.gone) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < .7) { tx = (p.x - q.x) / (d || 1); tz = (p.z - q.z) / (d || 1) || .5; } }
  p.mv = Math.hypot(tx, tz) > .1;
  return { x: tx, z: tz };
}
