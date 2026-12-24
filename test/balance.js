// Robots ride until they fail, so the difficulty curve can be checked for every crew size.
// Usage: node test/balance.js [trips] [difficulty] [hands 0-1: how much of a full crew is working]
import { Sim } from '../js/sim.js';
import { rng } from '../js/world.js';
const trips = +process.argv[2] || 4, only = process.argv[3], hands = +process.argv[4] || 1;
for (const diff of only ? [only] : ['chill', 'regular', 'wild']) for (const crew of [1, 2, 4, 8]) {
  const ends = [], why = {}; let stolen = 0, first = [];
  for (let t = 0; t < trips; t++) {
    const r = rng(t * 97 + crew * 13 + 5), sim = new Sim({ diff, rand: r });
    for (let i = 0; i < Math.max(1, Math.round(crew * hands)); i++) sim.join('b' + i, 'B' + i, {}, true);
    Object.defineProperty(sim, 'power', { get: () => crew }); sim.begin(); let fails = 0, guard = 0, f1 = null;
    while (fails < 4 && sim.run.n < 40 && guard++ < 4e5) {
      sim.step(1 / 20); for (const e of sim.evs) if (e[0] === 'stolen') stolen++; sim.out.length = sim.muts.length = sim.evs.length = 0;
      if (sim.phase === 'fail') { f1 ??= sim.run.n + 1; fails++; why[sim.run.biome] = (why[sim.run.biome] || 0) + 1; sim.retry(); if (sim.phase === 'over') { sim.run.retries = 0; sim.saved.retries = 0; sim.leg(); } }
      else if (['depot', 'win'].includes(sim.phase)) {
        for (const k of [...sim.shop]) if (sim.price(k) <= sim.run.sparks && k !== 'tinker') { sim.run.sparks -= sim.price(k); sim.run.cars[k] = (sim.run.cars[k] || 0) + 1; }
        Object.assign(sim.run, sim.routes[Math.floor(r() * 3)]); sim.saved = structuredClone(sim.run); sim.leg();
      }
    }
    ends.push(sim.run.n + 1); first.push(f1);
  }
  console.log(diff.padEnd(8), 'crew', crew, '| first derail at stop', first.join(' '), '| 4th derail at stop', ends.join(' '), '| cars stolen', stolen, JSON.stringify(why));
}
