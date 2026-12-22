// Robots play whole trips so difficulty can be checked for every crew size. Usage: node test/balance.js [trips] [difficulty]
import { Sim } from '../js/sim.js';
import { rng } from '../js/world.js';
const trips = +process.argv[2] || 6, only = process.argv[3], hands = +process.argv[4] || 1; // hands .6 = a crew that wastes 40% of its time
for (const diff of only ? [only] : ['chill', 'regular', 'wild']) for (const crew of [1, 2, 3, 4, 6, 8]) {
  const fails = Array(10).fill(0), mins = []; let brake = 0, legs = 0, stuck = 0;
  for (let t = 0; t < trips; t++) {
    const r = rng(t * 97 + crew * 13 + 5), sim = new Sim({ diff, rand: r });
    // count these robots as people, so the pace is the one a human crew gets
    for (let i = 0; i < Math.max(1, Math.round(crew * hands)); i++) { const p = sim.join('b' + i, 'B' + i, {}, true); }
    Object.defineProperty(sim, 'power', { get: () => crew });
    sim.begin(); let tries = 0, guard = 0;
    while (sim.run.n < 10 && guard++ < 3e5) {
      sim.step(1 / 20); sim.out.length = sim.muts.length = sim.evs.length = 0;
      if (sim.phase === 'fail') { fails[sim.run.n]++; if (++tries > 3) { tries = 0; sim.run.n++; sim.saved = structuredClone(sim.run); } sim.retry(); if (sim.phase === 'over') { sim.run.retries = 0; sim.saved.retries = 0; sim.leg(); } }
      else if (sim.phase === 'depot') {
        legs++; tries = 0; if (sim.usedBrake) brake++; mins.push(sim.time / 60);
        for (const k of [...sim.shop]) if (sim.price(k) <= sim.run.sparks && k !== 'tinker') { sim.run.sparks -= sim.price(k); sim.run.cars[k] = (sim.run.cars[k] || 0) + 1; }
        Object.assign(sim.run, sim.routes[r() < .5 ? 0 : 1]); sim.saved = structuredClone(sim.run); sim.leg();
      } else if (sim.phase === 'win') { legs++; break; }
    }
    if (guard >= 3e5) stuck++;
  }
  console.log(diff.padEnd(8), 'crew', crew, '| crashes by stop', fails.map(f => (f / trips).toFixed(1)).join(' '), '| min/stop', (mins.reduce((a, b) => a + b, 0) / mins.length).toFixed(1), '| used brakes', Math.round(brake / legs * 100) + '%', stuck ? 'STUCK ' + stuck : '');
}
