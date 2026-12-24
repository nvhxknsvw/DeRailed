// All sound is synthesised here: no files, no samples. The music is a small generative night-train shuffle.
let A, master, sfxG, musG, noise; const vol = { sfx: .7, music: .45 };
export function wake() {
  if (A) { if (A.state === 'suspended') A.resume(); return; }
  const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X; master = A.createDynamicsCompressor(); master.connect(A.destination);
  sfxG = A.createGain(); musG = A.createGain(); sfxG.connect(master); musG.connect(master); setVol();
  noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; next = A.currentTime + .1; setInterval(score, 90);
}
export function setVol(s = vol.sfx, m = vol.music) { vol.sfx = s; vol.music = m; if (A) { sfxG.gain.value = s; musG.gain.value = m * .5; } }
function tone(f, d, { type = 'triangle', to = f, v = .2, at = 0, out = sfxG, a = .006 } = {}) { const t = (at || A.currentTime), o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
function hiss(d, { f = 1800, q = 1, v = .2, at = 0, out = sfxG, type = 'bandpass', to = f } = {}) { const t = at || A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d); }
const seq = (n, gap, o) => n.forEach((f, i) => tone(f, .22, { ...o, at: A.currentTime + i * gap }));
const R = {
  chop: () => { hiss(.08, { f: 900, v: .35 }); tone(170, .09, { to: 90, v: .25 }); }, mine: () => { tone(1500 + Math.random() * 400, .09, { type: 'square', to: 900, v: .06 }); hiss(.05, { f: 4200, v: .2 }); },
  break: () => { hiss(.2, { f: 700, to: 200, v: .4 }); tone(260, .14, { to: 520, v: .16 }); }, grab: () => tone(420, .08, { to: 700, v: .13 }), load: () => { tone(200, .1, { to: 120, v: .25 }); tone(620, .1, { v: .07 }); }, take: () => seq([700, 930], .05, { type: 'square', v: .05 }),
  lay: () => { tone(880, .16, { v: .16 }); tone(1320, .2, { v: .08 }); hiss(.05, { f: 2600, v: .25 }); }, craft: () => { tone(660, .12, { v: .11 }); tone(990, .16, { at: A.currentTime + .07, v: .11 }); }, toss: () => hiss(.22, { f: 500, to: 1800, v: .16, q: 3 }), catch: () => seq([520, 780], .05, { v: .12 }),
  lamp: () => seq([784, 988, 1175, 1568], .07, { v: .14 }), connect: () => seq([523, 659, 784, 1047, 1319], .08, { v: .17 }), arrive: () => { seq([392, 523, 659, 784, 659, 1047], .11, { v: .17 }); whistle(); }, win: () => seq([523, 659, 784, 1047, 784, 1047, 1319, 1568], .14, { v: .18 }), go: () => whistle(),
  screech: () => { hiss(.7, { f: 3400, to: 2400, q: 9, v: .4 }); tone(1900, .6, { type: 'sawtooth', to: 1500, v: .04 }); }, tick: () => tone(1250, .06, { type: 'square', v: .06 }), crash: () => { hiss(1, { f: 900, to: 90, v: .7, q: .6 }); seq([400, 340, 280, 190], .16, { type: 'sawtooth', v: .1 }); }, tantrum: () => seq([330, 311, 330, 311, 220], .09, { type: 'sawtooth', v: .09 }), pour: () => { hiss(.5, { f: 3000, to: 900, v: .2 }); tone(500, .3, { to: 900, v: .1 }); }, fill: () => tone(300, .2, { to: 800, type: 'sine', v: .2 }),
  bounce: () => tone(200, .4, { to: 900, type: 'sine', v: .3 }), dash: () => hiss(.16, { f: 1200, to: 400, v: .14 }), windup: () => hiss(1.8, { f: 300, to: 900, q: 4, v: .2 }), gust: () => hiss(2, { f: 900, to: 300, q: 2, v: .4 }), vent: () => { hiss(.4, { f: 400, to: 1600, v: .3 }); tone(90, .3, { v: .3 }); }, ouch: () => tone(600, .35, { to: 200, type: 'square', v: .08 }), puff: () => seq([900, 1100, 900], .07, { type: 'sine', v: .07 }), nab: () => tone(1100, .18, { to: 1700, type: 'sine', v: .12 }), poof: () => { hiss(.2, { f: 1500, v: .2 }); tone(1200, .2, { to: 400, type: 'sine', v: .15 }); }, bridge: () => { tone(240, .12, { to: 160, v: .3 }); hiss(.15, { f: 1200, v: .15 }); }, swap: () => seq([500, 380], .06, { v: .12 }), click: () => tone(720, .05, { v: .08 }), buy: () => seq([660, 880, 1100], .06, { type: 'square', v: .05 }), perk: () => seq([587, 740, 880, 1175], .06, { v: .12 }), bonk: () => { tone(300, .12, { to: 120, type: 'square', v: .1 }); hiss(.07, { f: 1400, v: .3 }); }, pop: () => tone(400, .1, { to: 1200, v: .2 }),
};
function whistle() { for (const f of [587, 698, 880]) { tone(f, .5, { type: 'square', v: .03, a: .05, to: f * .98 }); tone(f, .8, { type: 'square', v: .03, a: .05, at: A.currentTime + .6, to: f * .97 }); } }
export function sfx(k, far = 0) { if (!A || !R[k] || far > 12) return; const g = sfxG; if (far > 5) { const t = A.createGain(); t.gain.value = .35; t.connect(sfxG); sfxG = t; } try { R[k](); } finally { sfxG = g; } }
// Every species says hello in its own voice.
const VOICE = { capy: [220, 180, 'triangle', 2], axo: [700, 900, 'sine', 3], goose: [320, 250, 'sawtooth', 2], frog: [130, 210, 'square', 2], coon: [520, 640, 'triangle', 4], shroom: [420, 300, 'sine', 2], cactus: [260, 330, 'square', 1], toast: [1200, 1200, 'square', 2], teapot: [900, 1700, 'sine', 1], moth: [1000, 1100, 'triangle', 5], spud: [150, 120, 'triangle', 2], sock: [300, 600, 'sine', 1], yak: [110, 90, 'sawtooth', 1], snail: [500, 420, 'sine', 1], bat: [1800, 2300, 'sine', 4], cloud: [180, 90, 'triangle', 1], octo: [260, 520, 'sine', 3], bun: [1100, 1400, 'triangle', 2], cheese: [600, 900, 'square', 3], robot: [440, 660, 'square', 3] };
export function voice(s) { if (!A) return; const [a, b, type, n] = VOICE[s] || VOICE.capy; for (let i = 0; i < n; i++) tone(a * (1 + i * .07), .13, { type, to: b, v: type === 'triangle' || type === 'sine' ? .2 : .07, at: A.currentTime + i * .1 }); }

// ---- music: brushed drums like wheels on rails, walking bass, a wandering melody that tightens when the track runs short ----
let next = 0, st = 0, mood = { on: false, heat: 0, key: 0 }, mel = 4;
export const music = m => Object.assign(mood, m);
const CH = [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [10, 14, 17, 20], [8, 12, 15, 19], [5, 8, 12, 14], [7, 10, 14, 17], [7, 11, 14, 17]], SC = [0, 3, 5, 7, 10, 12, 15, 17, 19];
function score() {
  if (!A || A.state !== 'running') return; if (next < A.currentTime - .5) next = A.currentTime + .05;
  while (next < A.currentTime + .25) {
    const beat = 60 / (92 + mood.heat * 44), sw = st % 2 ? .4 : .6, f = n => 130.8 * 2 ** ((n + mood.key) / 12), o = v => ({ out: musG, at: next, v });
    if (mood.on) {
      const bar = Math.floor(st / 8) % 8, s = st % 8, c = CH[bar];
      hiss(.05, { ...o(s % 4 === 2 ? .16 : .06), f: 6500, type: 'highpass' }); if (s === 0 || s === 5) tone(74, .16, { ...o(.42), to: 42 });
      if (s % 2 === 0) tone(f([c[0], c[2], c[0] + 12, c[2]][s / 2]) / 2, beat * .8, { ...o(.26), type: 'triangle' });
      if (s === 3 || s === 6 && mood.heat < .6) for (const n of c.slice(1)) tone(f(n), .26, { ...o(.05), type: 'triangle' });
      if (Math.random() < (s % 2 ? .28 : .5) + mood.heat * .25) { mel = Math.max(0, Math.min(8, mel + Math.floor(Math.random() * 5) - 2)); tone(f(SC[mel] + 12), .34, { ...o(.095), type: 'sine', a: .012 }); tone(f(SC[mel] + 24), .16, { ...o(.02), type: 'sine' }); }
      if (mood.heat > .55 && s % 2 === 0) tone(f(c[0] + 24), .07, { ...o(.03), type: 'square' });
    }
    next += beat * sw; st++;
  }
}
