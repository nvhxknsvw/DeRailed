import { BIOMES, TWISTS, DIFFS, MODES, MOBS, PERKS, CARS, TRIP, SPECIES, COLORS, HATS, FACES, EXTRAS, DANCES, EMOTES, randomLook, cleanLook } from './content.js';
import { T, RZ, hx, hz, hexAt, apply, movePlayer, bestAction, altAction, gatherTarget, hasTool, cap, capOf, NAME, carV, carAt, perk, makeWorld } from './world.js';
import { Sim } from './sim.js';
import { Host, Guest, newCode } from './net.js';
import { View, Portrait } from './render.js';
import { wake, sfx, voice, music, setVol } from './audio.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hts-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hts-' + k, JSON.stringify(v)); } catch {} } };
const KEYS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', act: 'KeyE', alt: 'KeyQ', dash: 'ShiftLeft', order: 'KeyB' };
const KEYN = { up: 'Move up', down: 'Move down', left: 'Move left', right: 'Move right', act: 'Do the thing', alt: 'Throw, swap tool, pull up rail', dash: 'Dash', order: 'Give robots an order' };
const me = { name: store.get('name', ''), look: cleanLook(store.get('look', randomLook())) };
const opt = Object.assign({ sfx: .7, music: .45, q: 'auto', shake: true, zoom: 1, keys: {} }, store.get('opt', {})); opt.keys = { ...KEYS, ...opt.keys }; setVol(opt.sfx, opt.music);
let pid; try { pid = sessionStorage.getItem('hts-id') || 'p' + Math.random().toString(36).slice(2, 9); sessionStorage.setItem('hts-id', pid); } catch { pid = 'p' + Math.random().toString(36).slice(2, 9); }
const keyName = c => c.replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift').replace('Arrow', '').replace('Space', 'Space');
let toastT; const toast = (s, ms = 2600) => { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };

const view = new View($('#c')); if (opt.q !== 'auto') view.quality(+opt.q);
const g = { mode: 'title', w: null, snap: null, meta: null, roster: new Map, pl: new Map, self: { x: 5, z: 6, a: 0, perks: {}, k: null, n: 0 }, says: new Map, seen: 0 };
let host = null, sim = null, guest = null, code = '', paused = false, tips = store.get('tips', {});

// ---------- title backdrop ----------
function backdrop() { g.w = makeWorld({ seed: 4242, len: 26, biome: 'meadow' }); const w = g.w; for (let i = 0; i < 26; i++) { const a = w.path.at(-1) + 1; if (a % w.W > w.W - 8) break; w.t[a] = 0; w.path.push(a); } w.lamps = []; view.setWorld(w); g.snap = null; }
const mkIdle = () => [0, 1, 2, 3].map(i => ({ id: 'idle' + i, look: i ? [{ s: 'goose', c: 2, d: 6, h: 'cap', f: 'angry', x: 'bow', m: 'bop' }, { s: 'toast', c: 5, d: 7, h: 'egg', f: 'wide', x: 'none', m: 'jump' }, { s: 'shroom', c: 9, d: 2, h: 'miner', f: 'sleepy', x: 'pack', m: 'worm' }][i - 1] : me.look })); let idle = mkIdle();

// ---------- messages from the host ----------
function onMsg(m) {
  switch (m.t) {
    case 'leg': g.w = m.w; g.legPhase = m.phase; view.setWorld(g.w); g.snap = null; g.pl.clear(); g.predWarp = -1; if (m.phase === 'run') closeModal(); break;
    case 'd': for (const x of m.m || []) { apply(g.w, x); if (x[0] === 't' || x[0] === 'i' || x[0] === 'l') view.dirty = true; if (x[0] === 'p' || x[0] === 'o' || x[0] === 'c') { view.trackDirty = true; view.dirty = true; } } for (const e of m.e || []) onEvent(e); break;
    case 's': onSnap(m); break;
    case 'meta': onMeta(m); break;
    case 'say': say(m.id, m.i); break;
    case 'gap': send({ t: 'sync' }); break;
    case 'bye': guest?.fail('left'); break;
  }
}
function onSnap(m) {
  if (!g.w) return; g.snap = m; g.seen = performance.now(); const ids = new Set;
  for (const [id, x, z, a, mv, k, n, water, stun, swing, y, warp, slow] of m.p) {
    ids.add(id); let p = g.pl.get(id); if (!p) g.pl.set(id, p = { id, x, z, a, rx: x, rz: z, ra: a });
    if (id === pid) { const s = g.self; if (g.predWarp !== warp) { g.predWarp = warp; Object.assign(s, { x, z, a, vx: 0, vz: 0, air: null, y: 0 }); } Object.assign(s, { k: k || null, n, water, stun: stun ? 1 : 0, swing, slow }); }
    Object.assign(p, { x, z, a, mv, k: k || null, n, water, stun, swing, y });
  }
  for (const id of g.pl.keys()) if (!ids.has(id)) g.pl.delete(id);
}
function onMeta(m) {
  const old = g.meta; g.meta = m; g.roster = new Map(m.ps.map(p => [p.id, p])); const mine = g.roster.get(pid); if (mine) { g.self.perks = mine.perks; g.self.tool = mine.tool; }
  if (['depot', 'win'].includes(m.phase)) store.set('save', { ...m.save, when: Date.now(), crew: m.ps.filter(p => !p.bot).map(p => p.name) });
  if (m.phase === 'over' && old?.phase !== 'over') store.set('save', null);
  if (m.phase === 'lobby') yard(); else { if (g.mode === 'yard') $('#ui').innerHTML = ''; g.mode = 'run'; }
  if (m.phase === 'depot' || m.phase === 'win') setTimeout(() => ['depot', 'win'].includes(g.meta?.phase) && depot(), old?.phase === m.phase || g.modal === 'depot' ? 0 : 900); else if (m.phase === 'over') over(); else if (g.modal === 'depot' || g.modal === 'over') closeModal();
}
const far = i => g.w ? Math.hypot(hx(g.w, i) - g.self.x, hz(g.w, i) - g.self.z) : 0;
function onEvent([k, a, b, c, d, e, f]) {
  const w = g.w, B = BIOMES[w.biome], at = id => id === pid ? g.self : g.pl.get(id), P = i => [hx(w, i), hz(w, i)], F = () => { const p = carAt(w, g.snap?.s ?? 6.5, 1); return [p.x, p.z]; };
  const chips = t => t === T.ROCK ? [B.rock3, '#e6e3f2'] : t === T.DRIFT ? ['#fff', '#dfeaf7'] : [...B.leaf, '#a8744d'];
  if (k === 'hit') { view.shake.set(a, 1); view.burst(hx(w, a), .5, hz(w, a), chips(b), 4, 1.6, .06, 1.8); sfx(b === T.ROCK ? 'mine' : 'chop', far(a)); }
  else if (k === 'break') { view.burst(hx(w, a), .5, hz(w, a), chips(b), 14, 2.4, .09); sfx('break', far(a)); }
  else if (k === 'lay') { const [x, z] = P(b); view.burst(x, .1, z, ['#ffe08a', '#e2c078'], 7, 1.8, .05, 1.8); sfx('lay', far(b)); if (a === pid) tip('lay'); }
  else if (k === 'load') { const p = at(a); if (p) view.fly(b, [p.x, p.z], F()); sfx('load', a === pid ? 0 : 6); if (a === pid) tip('load'); }
  else if (k === 'take') { const p = at(a); if (p) view.fly('rail', F(), [p.x, p.z]); sfx('take', a === pid ? 0 : 6); }
  else if (k === 'zip') view.fly(b, P(a), F()); else if (k === 'toss') { view.fly(b, [c, d], [e, f]); sfx('toss'); } else if (k === 'catch') { sfx('catch'); const p = at(a); if (p) view.burst(p.x, 1.2, p.z, ['#ffe08a', '#fff'], 6, 1.4, .05); }
  else if (k === 'lamp') { const [x, z] = P(a); view.burst(x, .7, z, ['#ffe08a', '#ffbe45', '#fff'], 26, 3, .08, 3.6); sfx('lamp'); toast(`Lost lamp found. +${b} spark${b > 1 ? 's' : ''}`); }
  else if (k === 'connect') { sfx('connect'); banner('Track complete!'); const [x, z] = P(w.end[0]); view.burst(x, .3, z, ['#ffbe45', '#e8573c', '#7fd6c2', '#fff'], 40, 4, .09, 4); }
  else if (k === 'crash') { sfx('crash'); view.bump = 1.6; const p = carAt(w, g.snap?.s ?? 6, 0); view.burst(p.x, .6, p.z, ['#e8573c', '#ffbe45', '#cfc9e0', '#7d5438'], 50, 4, .12, 4); }
  else if (k === 'screech') { sfx('screech'); view.bump = .5; } else if (k === 'tantrum') { sfx('tantrum'); view.bump = .7; tip('tantrum', 1); } else if (k === 'pour') { const p = carAt(w, g.snap?.s ?? 6, 2); view.burst(p.x, 1.6, p.z, ['#8fdcff', '#d8f5ff'], 18, 1.6, .07, 2.4); sfx('pour'); }
  else if (k === 'fill') { if (a === pid) { sfx('fill'); tip('fill'); } } else if (k === 'bridge') { const [x, z] = P(b); view.burst(x, .1, z, ['#8fdcff', '#c8976a'], 12, 2, .07); sfx('bridge', far(b)); }
  else if (k === 'vent') { const [x, z] = P(a); view.burst(x, .3, z, ['#ffb45a', '#ff5a3a', '#ffe08a'], 16, 1.4, .1, 5); sfx('vent', far(a)); } else if (k === 'ouch') { if (a === pid) { sfx('ouch'); view.bump = .8; } }
  else if (k === 'poof') { view.burst(a, .4, b, ['#cdb6ef', '#fff', '#b79be0'], 16, 2.2, .08); sfx('poof'); } else if (k === 'puff') { sfx('puff'); tip('puff', 1); } else if (k === 'nab') sfx('nab', far(a));
  else if (k === 'mob') { sfx(a === 'boss' ? 'tantrum' : 'puff'); if (a === 'boss') banner('The Grumblemoth is here!'); if ((tips['m-' + a] || 0) < 2) { tips['m-' + a] = (tips['m-' + a] || 0) + 1; store.set('tips', tips); note(MOBS[a].note); } }
  else if (k === 'bonk') { sfx('bonk', Math.hypot(a - g.self.x, b - g.self.z)); view.burst(a, .6, b, ['#fff', '#ffe08a'], 7, 2, .07, 2); } else if (k === 'stolen') { sfx('crash'); toast(a ? `Bandits took the ${CARS[a].name}! Chase them down to get it back.` : 'Bandits grabbed your sparks! Chase them!', 4500); } else if (k === 'saved') { sfx('connect'); toast(`You got the ${CARS[a].name} back!`); } else if (k === 'bossdown') { sfx('win'); banner('Grumblemoth beaten! +3 sparks'); }
  else if (k === 'ball') { view.ring(c, d, .8, .85, '#ff5a3a'); sfx('toss', Math.hypot(a - g.self.x, b - g.self.z)); } else if (k === 'fall') { view.ring(hx(w, a), hz(w, a), 2.2, 1, '#ff5a3a', B.env === 'cave' ? '#7a7398' : w.biome === 'peaks' ? '#ffffff' : '#ffd977'); } else if (k === 'land') { sfx('vent', far(a)); const [x, z] = P(a); view.burst(x, .3, z, ['#fff', '#ffd977', B.rock3], 18, 2.6, .1, 3.4); }
  else if (k === 'boom') { sfx('crash', Math.hypot(a - g.self.x, b - g.self.z)); view.bump = 1.2; view.burst(a, .4, b, ['#ffe08a', '#ff7a3a', '#fff', '#5b4a66'], 46, 4.5, .15, 4.5); } else if (k === 'ink') { if (a === pid) { sfx('gust'); $('#ink').className = 'on'; clearTimeout(g.inkT); g.inkT = setTimeout(() => $('#ink').className = '', 3800); } }
  else if (k === 'dig' || k === 'snip') { sfx('break', far(a)); const [x, z] = P(a); view.burst(x, .2, z, [B.rock3, '#e2c078'], 12, 2, .08); } else if (k === 'shot') { view.burst(c, .6, d, ['#b8f07a'], 8, 1.6, .07); sfx('pop'); } else if (k === 'home') toast(`The ${NAME[a]} was left behind, so it hopped back to the forge.`); else if (k === 'burn') sfx('fill', 6);
  else if (k === 'windup') { sfx('windup'); tip('wind', 1); } else if (k === 'buy') { sfx('buy'); toast(`${CARS[a].name} added to the train`); } else if (k === 'perk') { if (a === pid) sfx('perk'); }
  else if (k === 'go') { sfx('go'); banner('All aboard!'); } else if (k === 'swap') { if (a === pid) sfx('swap'); } else if (k === 'grab') { if (a === pid) sfx('grab'); } else sfx(k);
}
let bannerT; function banner(s) { g.banner = s; clearTimeout(bannerT); bannerT = setTimeout(() => g.banner = '', 1800); }
const TIPS = {
  start: () => 'Face a tree or rock and stand close. Your tool swings by itself.', load: () => 'The forge turns 1 wood + 1 stone into rails.', lay: () => 'Glowing rings show where the next rail can go. Reach the station before the train runs out of track.',
  fill: () => 'Canteen full. Walk up to the Sun to cool it down.', tantrum: () => 'The Sun is overheating and the train sped up! Touch water, then run to the Sun.', puff: () => 'A Pilferpuff wants your loose piles. Run into it to scare it off.', wind: () => 'Wind is coming. Loose piles will slide.', shared: () => 'Pick up the axe, pickaxe or bucket to use it. Your hands hold one thing at a time, and the button swaps.', tools: () => `With 3 or more people, everyone holds one tool. Swap at the forge with ${touch ? 'the Swap button' : keyName(opt.keys.alt)}.`,
};
const note = s => { $('#note').textContent = s; clearTimeout(tipT); tipT = setTimeout(() => $('#note').textContent = '', 6500); };
let tipT; function tip(k, always) { if (tips[k] && !always) return; if (tips[k] > 2) return; tips[k] = (tips[k] || 0) + 1; store.set('tips', tips); $('#note').textContent = TIPS[k](); clearTimeout(tipT); tipT = setTimeout(() => $('#note').textContent = '', 6500); }
function say(id, i) { if (!EMOTES[i]) return; g.says.set(id, { i, t: performance.now() }); const p = g.roster.get(id); if (p) voice(p.look.s); if (i === 7) (g.dance ||= new Map).set(id, performance.now() + 4000); }

// ---------- hosting ----------
const tickURL = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })); let ticker, lastT = 0, acc = 0, snapN = 0;
function startHost(c, save, opts = {}) {
  code = c; sim = new Sim({ diff: opts.diff || store.get('diff', 'regular'), mode: opts.mode || store.get('mode', 'belt'), save }); const D = m => onMsg(JSON.parse(JSON.stringify(m)));
  const hello = id => { host.send(id, { t: 'leg', w: sim.w, phase: sim.phase }); host.send(id, sim.metaMsg()); };
  sim.run.names ||= {};
  host = new Host(code, { state: n => { g.relays = n; if (g.mode === 'yard') yard(); }, join: () => {}, leave: id => { const p = sim.players.get(id); if (p && !p.gone) { toastAll(`${p.name} left`); sim.leave(id); } },
    msg: (id, m) => { if (m.t === 'hello') { adopt(id, m.name); sim.join(id, m.name, m.look); hello(id); toastAll(`${sim.players.get(id).name} hopped on`); } else if (m.t === 'sync') hello(id); else if (sim.players.has(id)) command(id, m); } });
  const toastAll = s => { toast(s); }; adopt(pid, me.name); sim.join(pid, me.name, me.look); if (opts.bots ?? store.get('bots', 0)) sim.setBots(opts.bots ?? store.get('bots', 0));
  let first = true; ticker = new Worker(tickURL); lastT = performance.now(); acc = 0;
  ticker.onmessage = () => {
    const now = performance.now(); acc = Math.min(.25, acc + (now - lastT) / 1000); lastT = now; if (paused && sim.humans.length === 1) acc = 0;
    while (acc >= 1 / 30) { acc -= 1 / 30; sim.step(1 / 30); }
    for (const m of sim.out.splice(0)) { host.all(m); D(m); }
    if (sim.metaDirty) { sim.metaDirty = false; const m = sim.metaMsg(); host.all(m); D(m); }
    if (sim.muts.length || sim.evs.length) { const m = { t: 'd', m: sim.muts.splice(0), e: sim.evs.splice(0) }; host.all(m); D(m); }
    const s = sim.snap(); D(s); if (++snapN % 2 === 0) host.all(s, true); if (first) { first = false; }
  };
  if (save?.n) { sim.phase = 'depot'; sim.gain = null; sim.w && sim.openDepot(); }
}
// A friend who comes back later gets their old perks, matched by name.
function adopt(id, name) { const R = sim.run, N = R.names ||= {}; if (!R.perks[id]) for (const old in R.perks) if (N[old] && N[old] === name && !sim.players.has(old)) { R.perks[id] = R.perks[old]; if (R.got) R.got[id] = R.got[old]; delete R.perks[old]; delete N[old]; } N[id] = name; sim.saved.names = { ...N }; sim.saved.perks = structuredClone(R.perks); }
function command(id, m) {
  const p = sim.players.get(id); if (!p) return; const num = v => Number.isFinite(v);
  if (num(m.x) && num(m.z) && num(m.a) && m.w === p.warp) { p.x = clamp(m.x, -1, sim.w.W); p.z = clamp(m.z, -1, 10); p.a = m.a; p.mv = !!m.v; if (m.d) { p.dashT = .45; for (const u of sim.mobs) if (u.type === 'glomp' && Math.hypot(u.x - p.x, u.z - p.z) < 1.3) u.x += 1.6; } p.y = num(m.y) ? m.y : 0; p.air = m.y > 0 ? { t: 0 } : null; }
  if (m.t === 'e') sim.act(p); else if (m.t === 'q') sim.alt(p); else if (m.t === 'h') p.hold = !!m.on; else if (m.t === 'say') { const o = { t: 'say', id, i: m.i | 0 }; host.all(o); onMsg(o); }
  else if (m.t === 'perk') sim.pickPerk(id, m.k); else if (m.t === 'vote') sim.vote(id, m.k); else if (m.t === 'ready') sim.setReady(id, m.on); else if (m.t === 'look') { p.look = cleanLook(m.look); if (m.name) p.name = String(m.name).slice(0, 14); sim.meta(); }
  else if (m.t === 'order') { const o = ['auto', 'gather', 'hold']; sim.order = o[(o.indexOf(sim.order) + 1) % 3]; sim.meta(); }
}
function send(m, lossy) { if (sim) command(pid, m); else guest?.send(m, lossy); }

// ---------- joining ----------
let tries = 0;
function join(c, again) {
  code = c.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.length < 4) return toast('Room codes have four letters.'); if (!again) busy(`Looking for room ${code}…`);
  guest = new Guest(code, pid, { state: n => g.relays = n, up: mode => { tries = 0; g.link = mode; guest.send({ t: 'hello', name: me.name, look: me.look }); if (mode === 'relay') toast('Connected through a relay. Expect a little delay.', 5000); }, msg: onMsg,
    down: why => { guest = null; if (g.mode === 'title') { if (again && tries++ < 5) return join(code, true); title(); toast({ noroom: `No room called ${code}. Check the letters with the host.`, full: 'That room already has eight people.', offline: 'Could not reach the meeting servers. Check your internet connection.' }[why] || 'The connection dropped.', 5000); return; } lostHost(); } });
}
// If the host disappears, the next person in line reopens the same room from the last station.
function lostHost() {
  const m = g.meta, people = m ? m.ps.filter(p => !p.bot).map(p => p.id).slice(1) : [], turn = people.indexOf(pid); closeModal(); $('#hud').hidden = true; g.mode = 'title'; $('#ui').innerHTML = ''; tries = 0;
  if (!m || turn < 0) { title(); return toast('The host left.'); }
  if (turn === 0) { busy('The host dropped. Reopening the room from the last station…'); setTimeout(() => { startHost(code, m.phase === 'lobby' ? null : m.save, { diff: m.run.diff, mode: m.run.mode, bots: m.ps.filter(p => p.bot && !p.spare).length }); }, 1500); }
  else { busy('The host dropped. Moving everyone to a new host…'); setTimeout(() => join(code, true), 4500); }
}
function quit() { ticker?.terminate(); host?.close(); guest?.close(); host = sim = guest = ticker = null; paused = false; g.meta = g.snap = null; g.pl.clear(); g.roster.clear(); g.says.clear(); closeModal(); history.replaceState(null, '', location.pathname + location.search); title(); }

// ---------- screens ----------
const busy = s => { g.mode = 'title'; $('#ui').innerHTML = `<div class="title"><h1><span>Haul the</span>Sun</h1><p>${esc(s)}</p><button class="link" id="x" style="justify-self:start">Cancel</button></div>`; $('#x').onclick = quit; };
function title() {
  g.mode = 'title'; $('#hud').hidden = true; $('#touch').hidden = true; $('#tags').innerHTML = ''; tags.clear(); backdrop(); const save = store.get('save', null), c = location.hash.slice(1).toUpperCase();
  $('#ui').innerHTML = `<div class="title"><h1><span>Haul the</span>Sun</h1><p>Chop, mine and lay track ahead of a train that never stops. The Sun fell asleep on the wrong side of the world. Take it home.</p>
    <input class="field" id="name" maxlength="14" placeholder="Your name" value="${esc(me.name)}" autocomplete="off">
    <form class="join" id="jf"><input class="field" id="code" maxlength="4" placeholder="Room code" value="${esc(c)}" autocomplete="off" autocapitalize="characters"><button class="btn ${c ? 'y' : 'b'}">Join friends</button></form>
    <div class="row"><button class="btn ${c ? 'b' : ''}" id="new">Start a room</button>${save?.n ? `<button class="btn y" id="cont">Continue from stop ${save.n}</button>` : ''}</div>
    <div class="row" style="gap:4px;margin-left:-.5em"><button class="link" id="wd">Change character</button><button class="link" id="how">How to play</button><button class="link" id="st">Settings</button></div></div>`;
  const nm = () => { me.name = $('#name').value.trim() || SPECIES[me.look.s]; store.set('name', me.name); wake(); };
  $('#new').onclick = () => { nm(); startHost(newCode()); }; if (save?.n) $('#cont').onclick = () => { nm(); startHost(newCode(), save, { diff: save.diff, mode: save.mode }); };
  $('#jf').onsubmit = e => { e.preventDefault(); const v = $('#code').value; nm(); join(v); }; $('#wd').onclick = () => { nm(); wardrobe(); }; $('#how').onclick = howto; $('#st').onclick = settings;
}
function yard() {
  const m = g.meta; if (!m) return; if (g.mode !== 'yard') { g.mode = 'yard'; tip('start'); history.replaceState(null, '', location.pathname + location.search + '#' + code); }
  const people = m.ps.filter(p => !p.spare), bots = people.filter(p => p.bot).length, D = m.run.diff;
  $('#ui').innerHTML = `<div class="yard"><div><small>Room code</small><div class="code">${code}</div>${sim ? `<small>${g.relays === 0 ? 'Connecting to the meeting servers. You can play solo meanwhile.' : 'Friends open the link or type the code.'}</small>` : ''}</div>
    <div class="row"><button class="btn b" id="cp">Copy invite link</button></div>
    <div class="crew">${people.map(p => `<div><i style="background:${COLORS[p.look.c]}"></i>${esc(p.name)}${p.id === pid ? ' <small>you</small>' : p.bot ? ' <small>robot</small>' : ''}</div>`).join('')}</div>
    ${sim ? `<div><small>Difficulty</small><div class="seg">${Object.keys(DIFFS).map(k => `<button data-d="${k}" aria-pressed="${k === D}">${DIFFS[k].name}</button>`).join('')}</div><small>${DIFFS[D].note}</small></div>
    <div><small>Tools</small><div class="seg">${Object.keys(MODES).map(k => `<button data-m="${k}" aria-pressed="${k === (m.run.mode || 'belt')}">${MODES[k].name}</button>`).join('')}</div><small>${MODES[m.run.mode || 'belt'].note}</small></div>
    <div><small>Robot helpers</small><div class="seg">${[0, 1, 2, 3].map(n => `<button data-n="${n}" aria-pressed="${n === bots}">${n}</button>`).join('')}</div></div><button class="btn" id="go" style="position:sticky;bottom:0;z-index:1">Start the trip</button>` : `<p>${DIFFS[D].name} trip, ${MODES[m.run.mode || 'belt'].name.toLowerCase()}. Waiting for the host to start. Practice on the trees, or throw things at people.</p>`}
    <button class="link" id="wd">Change character</button></div>`;
  $('#cp').onclick = async () => { const u = location.origin + location.pathname + location.search + '#' + code; try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch { toast(u, 8000); } }; $('#wd').onclick = wardrobe;
  if (sim) { $('#ui').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { sim.run.mode = sim.saved.mode = b.dataset.m; store.set('mode', b.dataset.m); sfx('click'); sim.lobby(); sim.meta(); }); $('#ui').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sim.run.diff = sim.saved.diff = b.dataset.d; store.set('diff', b.dataset.d); sfx('click'); sim.meta(); }); $('#ui').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { store.set('bots', +b.dataset.n); sfx('click'); sim.setBots(+b.dataset.n); }); $('#go').onclick = () => { b4(); sim.begin(); }; }
  const b4 = () => document.activeElement?.blur();
}
function openModal(kind, html) { const m = $('#modal'), top = g.modal === kind ? m.scrollTop : 0; g.modal = kind; m.innerHTML = html; m.hidden = false; m.scrollTop = top; g.keys = {}; return m; }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; g.modal = null; paused = false; portrait = null; }
const pl = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
function depot() {
  const m = g.meta, d = m.depot; if (!d) return; if (g.modal && g.modal !== 'depot') return; const R = m.run, G = d.gain, won = m.phase === 'win', humans = m.ps.filter(p => !p.bot), my = g.roster.get(pid)?.perks || {}, V = d.votes[pid] || {}, got = d.picked[pid], off = d.offers[pid] || [];
  const who = k => humans.filter(p => k(d.votes[p.id] || {})).map(p => esc(p.name)).join(', '), mode = R.diff;
  const M = openModal('depot', `<div class="sheet"><div><h2>${won ? 'Daybreak! The Sun made it home.' : `Stop ${R.n} reached`}</h2>
    ${won ? `<p>${pl(R.rails, 'rail')} laid, ${pl(R.lamps, 'lamp')} found, ${pl(R.retries, 'retry').replace('retrys', 'retries')}, ${Math.round(R.time / 60)} minutes on the move. Now it wants to see the rest of the world. How far can you get?</p>` : `<p>Saved. ${m.retriesLeft < 0 ? 'If you derail, you restart from here.' : `Retries left: ${m.retriesLeft}.`} The next train runs at ${m.pace.toFixed(1)}x the starting speed.</p>`}
    ${G ? `<p class="gain" style="margin-top:8px"><span>+${G.stop} for arriving</span>${G.lamps ? `<span>+${G.lamps} from lamps</span>` : ''}${G.twist ? `<span>+${G.twist} route bonus</span>` : ''}${G.clean ? '<span>+1 brakes never used</span>' : ''}${G.retry ? '<span>+1 retry for five more stops</span>' : ''}</p>` : ''}</div>
    <section><h3>${got ? 'Your new perk' : off.length ? 'Pick your perk. Nobody else can have it.' : 'You already picked a perk here'}</h3><div class="tix">${off.map(k => { const l = my[k] || 0, now = got ? l - (got === k ? 1 : 0) : l, P = PERKS[k]; return `<button class="tk ${got === k ? 'on' : ''}" data-p="${k}" ${got ? 'disabled' : ''}><b>${P.name}${now ? ` ${now + 1}` : ''}</b><span>${P.txt(P.v[now])}</span>${now ? `<span class="was">Now: ${P.txt(P.v[now - 1])}</span>` : ''}</button>`; }).join('')}</div></section>
    <section><h3>Upgrade the train. The crew has ${pl(R.sparks, 'spark')}.</h3><div class="tix">${d.shop.map(k => { const X = CARS[k], l = R.cars[k] || 0, c = X.cost + l, poor = c > R.sparks, w = who(v => v[k]); return `<button class="tk ${V[k] ? 'on' : ''}" data-c="${k}" ${poor ? 'disabled' : ''}><b>${X.name}${l ? ` ${l + 1}` : ''}</b><span>${X.txt(X.v[l])}</span>${l ? `<span class="was">Now: ${X.txt(X.v[l - 1])}</span>` : X.base ? `<span class="was">Now: ${X.txt(X.base)}</span>` : ''}<span class="ft">${pl(c, 'spark')}${poor ? ', not enough yet' : w ? `, wanted by ${w}` : ''}</span></button>`; }).join('')}</div>${humans.length > 2 ? '<p style="margin-top:10px">Half the crew has to want it.</p>' : ''}</section>
    <section><h3>Choose the way</h3><div class="tix">${d.routes.map((r, i) => { const B = BIOMES[r.biome], X = TWISTS[r.twist], w = who(v => v.route === i); return `<button class="tk rt ${V.route === i ? 'on' : ''}" style="background:${B.side}" data-r="${i}"><b>${B.name}</b><span>${B.note}</span><span><strong>${X.name}.</strong> ${X.note}</span><span class="ft">${X.bonus ? `+${pl(X.bonus, 'extra spark')}` : 'No bonus'}${w ? `. Picked by ${w}` : ''}</span></button>`; }).join('')}</div></section></div>
    <div class="dock"><span>${humans.map(p => `${esc(p.name)}${d.ready[p.id] ? ' is ready' : ' is choosing'}`).join(', ')}</span><button class="btn y" id="rd">${d.ready[pid] ? 'Wait, not ready' : 'Ready to roll'}</button>${won || R.n > TRIP ? '<button class="link" id="end">End the trip</button>' : ''}</div>`);
  M.querySelectorAll('[data-p]').forEach(b => b.onclick = () => send({ t: 'perk', k: b.dataset.p })); M.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sfx('click'); send({ t: 'vote', k: 'car:' + b.dataset.c }); }); M.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { sfx('click'); send({ t: 'vote', k: 'route:' + b.dataset.r }); });
  $('#rd').onclick = () => { if (!d.ready[pid] && off.length && !got) return toast('Pick your perk first'); send({ t: 'ready', on: !d.ready[pid] }); }; if ($('#end')) $('#end').onclick = () => sim ? (store.set('save', null), sim.home()) : quit();
}
const bestKey = R => 'best-' + R.diff + '-' + (R.mode || 'belt');
function over() { const R = g.meta.run, old = store.get(bestKey(R), 0), top = R.n > old; if (top) store.set(bestKey(R), R.n); openModal('over', `<div class="sheet s"><h2>The Sun rolled off into the night</h2><p>You made it past ${pl(R.n, 'stop')} and laid ${pl(R.rails, 'rail')}${R.bonks ? ` and bonked ${pl(R.bonks, 'creature')}` : ''}.</p><p>${top ? 'That is your best on ' : `Your best is ${pl(old, 'stop')} on `}${DIFFS[R.diff].name}, ${MODES[R.mode || 'belt'].name.toLowerCase()}.${top ? ' New record!' : ''}</p>${sim ? '<button class="btn y" id="ag">Back to the yard</button>' : '<p>Waiting for the host.</p>'}</div>`); if (sim) $('#ag').onclick = () => sim.home(); }
let portrait = null;
function wardrobe() {
  const back = me.look; let tab = 's'; const thumbs = wardrobe.t ||= (() => { const c = document.createElement('canvas'), p = new Portrait(c), o = {}; for (const s in SPECIES) o[s] = p.shot({ s, c: { frog: 3, coon: 4, shroom: 5, cactus: 6, toast: 14, teapot: 8, moth: 9, spud: 0, sock: 11, yak: 10, snail: 12, bat: 9, cloud: 2, octo: 13, bun: 2, cheese: 7, robot: 4, axo: 1, goose: 2 }[s] ?? 0, d: { shroom: 2, frog: 7, axo: 5, snail: 11, robot: 12, cheese: 11, sock: 2, octo: 1, moth: 7, teapot: 7 }[s] ?? 10, h: 'none', f: 'dot', x: 'none', m: 'bop' }); p.r.dispose(); p.r.forceContextLoss(); return o; })();
  const M = openModal('ward', `<div class="sheet"><div class="ward"><div class="l"><canvas id="pc"></canvas><div class="row"><button class="btn b" id="rnd">Surprise me</button><button class="btn y" id="ok">Done</button></div></div><div id="opts" style="display:grid;gap:24px"></div></div></div>`), p = new Portrait($('#pc')); p.set(me.look); portrait = p;
  const draw = () => { const L = me.look, list = (t, o, k) => `<section><h3>${t}</h3><div class="picks">${Object.keys(o).map(v => k === 's' ? `<button class="sp" data-k="s" data-v="${v}" aria-pressed="${L.s === v}"><img src="${thumbs[v]}" alt="">${o[v]}</button>` : `<button data-k="${k}" data-v="${v}" aria-pressed="${L[k] === v}">${o[v]}</button>`).join('')}</div></section>`, cols = (t, k) => `<section><h3>${t}</h3><div class="picks">${COLORS.map((c, i) => `<button class="co" style="background:${c}" data-k="${k}" data-v="${i}" aria-label="Colour ${i + 1}" aria-pressed="${L[k] === i}"></button>`).join('')}</div></section>`;
    $('#opts').innerHTML = list('Who are you?', SPECIES, 's') + cols('Main colour', 'c') + cols('Second colour', 'd') + list('Hat', HATS, 'h') + list('Face', FACES, 'f') + list('Extra', EXTRAS, 'x') + list('Dance', DANCES, 'm');
    $('#opts').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k, v = b.dataset.v; me.look = { ...me.look, [k]: k === 'c' || k === 'd' ? +v : v }; wake(); k === 's' ? voice(v) : sfx('click'); if (k === 'm') portrait.dance = performance.now() + 2500; p.set(me.look); draw(); }); };
  draw(); $('#rnd').onclick = () => { me.look = randomLook(); wake(); voice(me.look.s); p.set(me.look); draw(); };
  $('#ok').onclick = () => { p.r.dispose(); p.r.forceContextLoss(); store.set('look', me.look); if (me.look !== back && (sim || guest)) send({ t: 'look', look: me.look, name: me.name }); idle = mkIdle(); closeModal(); if (g.meta?.depot) depot(); };
}
function howto() { const k = a => `<kbd>${keyName(opt.keys[a])}</kbd>`; openModal('how', `<div class="sheet s"><h2>How to play</h2><p><strong>Gather.</strong> Move with ${k('up')} ${k('left')} ${k('down')} ${k('right')} or the arrows. Face a tree or rock and your tool swings by itself.</p><p><strong>Forge.</strong> Press ${k('act')} by the forge car to load wood and stone. One of each becomes rails. Press ${k('act')} again to take them.</p><p><strong>Lay.</strong> Carry rails to the glowing rings and press or hold ${k('act')}. Curves are gentle, never sharp.</p><p><strong>Hills, canyons, cliffs and trenches</strong> need iron, crystal or coral. Mine it nearby, carry it over and press ${k('act')} at the obstacle. Four spare pieces melt into a spark at the forge.</p><p><strong>Creatures.</strong> Run into them to bonk them. Dashing hits three times as hard, and so does throwing things. Bandits need 5 seconds to unhook your last car.</p><p><strong>Crates</strong> hide dynamite, rails and sparks. Dynamite clears almost anything.</p><p><strong>Cool the Sun.</strong> With tool belts, your canteen fills when you touch water and pours when you reach the Sun. With one of each, carry the bucket to water and back. A thirsty Sun makes the train speed up.</p><p><strong>Move things.</strong> ${k('alt')} throws what you hold. Friends catch it, and so does the forge. ${k('dash')} dashes. Wood turns water into a bridge.</p><p><strong>Running out of track is not instant doom.</strong> The brakes screech for a few seconds first.</p><p>Gamepads work too: A does things, X throws, B dashes.</p><button class="btn y" id="ok" style="justify-self:start">Got it</button></div>`); $('#ok').onclick = closeModal; }
function settings() {
  paused = !!sim; const inGame = !!g.meta;
  openModal('set', `<div class="sheet s"><h2>${inGame ? 'Menu' : 'Settings'}</h2>${inGame ? `<div class="row"><button class="btn y" id="ok">Back to the train</button><button class="btn b" id="hw">How to play</button><button class="btn" id="lv">Leave room</button></div>${sim && sim.humans.length === 1 ? '<p>The train is paused.</p>' : `<p>Room ${code}. The train keeps rolling while others play.</p>`}` : ''}
    <div class="set"><label for="s1">Sound effects</label><input id="s1" type="range" min="0" max="1" step=".05" value="${opt.sfx}"><label for="s2">Music</label><input id="s2" type="range" min="0" max="1" step=".05" value="${opt.music}"><label for="s3">Camera distance</label><input id="s3" type="range" min=".75" max="1.4" step=".05" value="${opt.zoom}">
    <label for="s4">Graphics</label><select id="s4">${[['auto', 'Automatic'], ['2', 'High'], ['1', 'Medium'], ['0', 'Low']].map(([v, n]) => `<option value="${v}" ${opt.q === v ? 'selected' : ''}>${n}</option>`).join('')}</select><label for="s5">Screen shake</label><input id="s5" type="checkbox" ${opt.shake ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--sun)">
    ${Object.keys(KEYS).map(k => `<span>${KEYN[k]}</span><button class="k" data-k="${k}">${keyName(opt.keys[k])}</button>`).join('')}</div>${inGame ? '' : '<button class="btn y" id="ok" style="justify-self:start">Done</button>'}</div>`);
  const sv = () => { store.set('opt', opt); setVol(opt.sfx, opt.music); }; $('#s1').oninput = e => { opt.sfx = +e.target.value; sv(); wake(); sfx('lay'); }; $('#s2').oninput = e => { opt.music = +e.target.value; sv(); }; $('#s3').oninput = e => { opt.zoom = +e.target.value; sv(); }; $('#s4').onchange = e => { opt.q = e.target.value; view.quality(opt.q === 'auto' ? 2 : +opt.q); sv(); }; $('#s5').onchange = e => { opt.shake = e.target.checked; sv(); };
  document.querySelectorAll('#modal [data-k]').forEach(b => b.onclick = () => { b.textContent = 'Press a key'; g.bind = c => { if (c !== 'Escape') { for (const o in opt.keys) if (opt.keys[o] === c) opt.keys[o] = opt.keys[b.dataset.k]; opt.keys[b.dataset.k] = c; sv(); } settings(); }; });
  $('#ok').onclick = () => { closeModal(); if (g.meta?.depot) depot(); }; if (inGame) { $('#lv').onclick = quit; $('#hw').onclick = howto; }
}

// ---------- input ----------
g.keys = {}; const typing = () => /INPUT|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range'; const pressed = { act: 0, alt: 0, dash: 0 }; let holding = false;
const press = k => { wake(); if (!g.w || g.modal || !g.meta) return; if (k === 'act') { pose('e'); hold(true); } else if (k === 'alt') pose('q'); else pressed[k] = 1; }, hold = on => { if (holding !== on) { holding = on; pose('h', { on }); } }, pose = (t, o) => { const s = g.self; send({ t, ...o, x: s.x, z: s.z, a: s.a, w: g.predWarp, v: s.mv ? 1 : 0, y: s.y || 0, d: s.dj || 0 }, t === 'm' && !s.dj); s.dj = 0; };
addEventListener('keydown', e => {
  if (g.bind) { e.preventDefault(); const f = g.bind; g.bind = null; return f(e.code); } if (typing()) return; if (e.code === 'Escape') { if (g.modal === 'set' || g.modal === 'how') { closeModal(); if (g.meta?.depot) depot(); } else if (!g.modal && g.meta) settings(); return; }
  if (e.metaKey || e.ctrlKey || g.modal) return; const K = opt.keys, c = e.code; if (/^Arrow|Space/.test(c)) e.preventDefault(); if (e.repeat) return; g.keys[c] = 1; if (c === K.act || c === 'Space') { document.activeElement?.blur?.(); press('act'); } else if (c === K.alt) press('alt'); else if (c === K.dash) press('dash'); else if (c === K.order && g.meta) { send({ t: 'order' }); } else if (/^Digit[1-8]$/.test(c) && g.meta) send({ t: 'say', i: +c[5] - 1 });
});
addEventListener('keyup', e => { delete g.keys[e.code]; if (e.code === opt.keys.act || e.code === 'Space') hold(false); }); addEventListener('blur', () => { g.keys = {}; hold(false); }); addEventListener('pointerdown', wake);
$('#menuB').onclick = () => { if (!g.modal) settings(); }; $('#emos').innerHTML = EMOTES.map(([i, t], n) => `<button data-k="${n + 1}" data-i="${n}" title="${t}" aria-label="${t}">${i}</button>`).join(''); $('#emos').onclick = e => { const b = e.target.closest('button'); if (b) { send({ t: 'say', i: +b.dataset.i }); b.blur(); } };
const stick = { x: 0, z: 0, id: null }, touch = matchMedia('(pointer: coarse)').matches; if (touch) { document.body.classList.add('t'); const S = $('#stick'), n = S.firstElementChild, mv = e => { if (e.pointerId !== stick.id) return; const r = S.getBoundingClientRect(); let x = (e.clientX - r.left - 64) / 50, z = (e.clientY - r.top - 64) / 50; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } stick.x = x; stick.z = z; n.style.transform = `translate(${x * 40}px,${z * 40}px)`; }, up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.z = 0; n.style.transform = ''; } }; S.onpointerdown = e => { stick.id = e.pointerId; S.setPointerCapture(e.pointerId); mv(e); }; S.onpointermove = mv; S.onpointerup = S.onpointercancel = up; document.querySelectorAll('#touch button').forEach(b => { b.onpointerdown = e => { e.preventDefault(); press(b.dataset.b); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { if (b.dataset.b === 'act') hold(false); }; }); }
let padB = []; function input() {
  const K = opt.keys, k = g.keys, d = (a, b) => k[K[a]] || k[b] ? 1 : 0; let x = d('right', 'ArrowRight') - d('left', 'ArrowLeft') + stick.x, z = d('down', 'ArrowDown') - d('up', 'ArrowUp') + stick.z;
  const gp = navigator.getGamepads?.().find?.(p => p && p.mapping === 'standard'); if (gp) { const b = gp.buttons.map(q => q.pressed); if (Math.hypot(gp.axes[0], gp.axes[1]) > .25) { x += gp.axes[0]; z += gp.axes[1]; } x += b[15] - b[14] || 0; z += b[13] - b[12] || 0; if (b[0] && !padB[0]) press('act'); if (!b[0] && padB[0]) hold(false); if (b[2] && !padB[2]) press('alt'); if (b[1] && !padB[1]) press('dash'); if (b[9] && !padB[9]) g.modal ? closeModal() : g.meta && settings(); padB = b; }
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const o = g.modal ? { x: 0, z: 0 } : { x, z, dash: pressed.dash }; pressed.dash = 0; return o;
}

// ---------- every frame ----------
const tags = new Map; function tag(id, cls, html, x, y) { let t = tags.get(id); if (!t) { t = { e: document.createElement('div'), h: '' }; $('#tags').append(t.e); tags.set(id, t); } t.on = 1; if (t.h !== cls + html) { t.h = cls + html; t.e.className = 'tag ' + cls; t.e.innerHTML = html; t.w = t.e.offsetWidth; } t.e.style.transform = `translate(${Math.round(clamp(x - t.w / 2, 6, innerWidth - t.w - 6))}px,${Math.round(clamp(y, 70, innerHeight - 40))}px)`; }
const setT = (s, v) => { const e = $(s); if (e._v !== v) { e._v = v; e.innerHTML = v; } };
let last = performance.now(), sendT = 0, slow = 0, tickS = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (!g.w) return;
  if (opt.q === 'auto' && view.q > 0 && !document.hidden) { slow = raw > .024 && raw < .3 ? slow + raw : Math.max(0, slow - raw * .6); if (slow > 2.5) { slow = 0; view.quality(view.q - 1); } } // step graphics down before it stutters
  const w = g.w, sn = g.snap, S = g.self, m = g.meta;
  if (g.mode === 'title' || !sn || !m) {
    const t = now / 1000, s = 7 + (t * .35) % 17; const ps = idle.map((p, i) => { const q = carAt(w, s, i ? i + 1.7 : 3.2); return { ...p, x: q.x + [1.2, 1.6, 3.4, 6.2][i], z: q.z + [-1.25, 1.35, -1.5, 1.2][i], a: 0, mv: 1, tool: i % 2, k: i === 1 ? 'rail' : i === 3 ? 'wood' : null, n: 3, dance: 0, swing: 0 }; });
    view.frame(dt, { s, v: .35, st: 0, tm: t, cars: {}, forge: { wood: 3, stone: 2, rail: 3 }, hop: 6, water: 60, mood: 'sleep', n: 1, players: g.mode === 'title' ? ps : [], puffs: [], me: null, focus: { x: carAt(w, s, 1).x - (innerWidth > 760 ? 3.2 : 0), z: innerWidth > 760 ? 4.3 : 6.4 }, zoom: innerWidth > 760 ? .72 : .9 }); if (portrait) portrait.draw(dt, performance.now() < (portrait.dance || 0)); music({ on: true, heat: 0 }); return;
  }
  const R = m.run, crew = m.crew, st = g.st = { s: (g.st && Math.abs(g.st.s - sn.s) < 1 ? g.st.s + (sn.s + sn.v * Math.min(.2, (now - g.seen) / 1000) - g.st.s) * Math.min(1, dt * 12) : sn.s), forge: { wood: sn.f[0], stone: sn.f[1], rail: sn.f[2] }, cars: R.cars, melt: sn.ml };
  // my own character moves instantly on my screen; the host just hears where I am
  const inp = input(), eng = carAt(w, st.s, 1); S.nearTrain = Math.hypot(eng.x - S.x, eng.z - S.z) < 5; S.stun = sn.p.find(p => p[0] === pid)?.[8]; if (S.stun) inp.x = inp.z = 0; if (!paused) movePlayer(w, S, inp, dt, { slow: S.slow, nearTrain: S.nearTrain, juke: carV(R.cars, 'juke') || 0, floaty: R.twist === 'floaty', gust: sn.g && sn.g[1] <= 0 ? { a: sn.g[0] } : null });
  S.mv = Math.hypot(inp.x, inp.z) > .1; if (S.dashed) { S.dashed = 0; S.dj = 1; sendT = 0; sfx('dash'); view.burst(S.x, .1, S.z, ['#fff', '#e8dcc8'], 6, 1, .07, 1); } if (S.bounced) { S.bounced = 0; sfx('bounce'); }
  if ((sendT -= dt) <= 0) { sendT = .05; pose('m'); }
  const act = bestAction(w, st, S), alt = altAction(w, st, S, m.tc), gt = gatherTarget(w, S, m.tc); g.act = act;
  const players = []; for (const p of g.pl.values()) { const r = g.roster.get(p.id); if (!r) continue; const k = 1 - Math.exp(-dt * 13), mine = p.id === pid; if (mine) { p.rx = S.x; p.rz = S.z; p.ra = S.a; } else { if (Math.hypot(p.x - p.rx, p.z - p.rz) > 4) { p.rx = p.x; p.rz = p.z; } p.rx += (p.x - p.rx) * k; p.rz += (p.z - p.rz) * k; const da = Math.atan2(Math.sin(p.a - p.ra), Math.cos(p.a - p.ra)); p.ra += da * k; }
    const tg = p.swing > 0 ? gatherTarget(w, { ...p, x: p.rx, z: p.rz, a: p.ra, perks: r.perks, tool: r.tool, bot: r.bot }, m.tc) : null, both = m.tc < 0 || crew < 3 || r.bot, held = p.k === 'axe' ? 0 : p.k === 'pick' ? 1 : null; players.push({ id: p.id, look: r.look, x: p.rx, z: p.rz, a: p.ra, y: mine ? S.y : p.y, mv: mine ? S.mv : p.mv, k: p.k, n: p.n, swing: p.swing, stun: p.stun, swingTool: tg !== null && tg !== undefined ? (w.t[tg] === T.ROCK || w.t[tg] === T.ORE ? 1 : 0) : r.tool, tool: held !== null ? held : both ? null : r.tool, dance: (g.dance?.get(p.id) || 0) > performance.now() }); }
  const end = w.path.at(-1), lead = w.conn ? carAt(w, st.s, 0).x : hx(w, end);
  view.frame(dt, { s: st.s, v: sn.v, st: sn.st, tm: sn.tm, cars: R.cars, forge: st.forge, hop: carV(R.cars, 'hopper'), water: sn.wa, mood: m.phase === 'lobby' ? 'sleep' : m.phase === 'fail' ? 'mad' : m.phase === 'win' || m.phase === 'depot' ? 'happy' : null, n: R.n, fog: R.twist === 'fog' && m.phase === 'run', players, puffs: sn.u.map(([id, x, z, k, type, hp, hit, land]) => ({ id, x, z, k, type, hp, hit, land })), me: S, act, gather: gt, lead: clamp(lead, S.x - 7, S.x + 7), zoom: opt.zoom, noShake: !opt.shake });
  if (portrait) portrait.draw(dt, performance.now() < (portrait.dance || 0));
  hud(players, act, alt, st); 
}
function hud(players, act, alt, st) {
  const m = g.meta, sn = g.snap, w = g.w, S = g.self, R = m.run, run = m.phase === 'run', lob = m.phase === 'lobby'; $('#hud').hidden = false; $('#touch').hidden = !touch || !!g.modal; $('#line').style.visibility = lob ? 'hidden' : ''; $('#stop').hidden = $('#sparks').hidden = lob;
  for (const t of tags.values()) t.on = 0;
  setT('#stop', R.n >= TRIP ? `<span>Beyond, stop </span>${R.n + 1}` : `<span>Stop </span>${R.n + 1}/${TRIP}`); setT('#sparks', `${R.sparks}<span> ${R.sparks === 1 ? 'spark' : 'sparks'}</span>`); if (!lob) { const X = x => clamp((x - 6) / (w.W - 11), 0, 1) * 100 + '%'; $('#laid').style.width = X(w.conn ? w.W : hx(w, w.path.at(-1))); $('#loco').style.left = X(carAt(w, st.s, 0).x); setT('#dots', players.map(p => `<i style="background:${COLORS[p.look.c]};left:${X(p.x)}"></i>`).join('')); }
  // warnings
  const left = w.path.length - 1 + .35 - st.s, v = Math.max(.03, sn.v), eta = left / v; let warn = '', hot = false; if (m.phase === 'fail') { warn = 'Derailed! Rolling back to the last stop…'; } else if (run) { if (sn.st) { warn = `Brakes! Lay a rail: ${sn.br.toFixed(1)}`; hot = true; } else if (g.banner) warn = g.banner; else if (sn.wt > 0) warn = sn.wt <= 5 ? `Leaving in ${sn.wt}` : `Get ready: ${sn.wt}`; else if (sn.hk) { warn = `Bandits! Car gone in ${sn.hk.toFixed(1)}`; hot = true; } else if (sn.wa <= 0) { warn = 'The Sun is boiling! Bring water'; hot = true; } else if (sn.wd) warn = 'Cog Ticks are winding up the engine!'; else if (!w.conn && eta < 11) warn = `Track ends in ${Math.ceil(eta)}`; } else if (g.banner) warn = g.banner;
  if (sn.g && sn.g[1] > 0 && !warn) warn = 'Gust coming'; if (sn.st) { const t = Math.floor(performance.now() / (sn.br < 3 ? 180 : 420)); if (t !== tickS) { tickS = t; sfx('tick'); } } setT('#warn', warn); $('#warn').className = hot ? 'hot' : ''; music({ on: !['fail'].includes(m.phase), heat: run && !w.conn && !sn.wt ? clamp(1 - eta / 40, 0, 1) : .1 });
  if (run && m.tc >= 3) tip('tools'); if (run && m.tc < 0) tip('shared');
  // my hands
  const c = m.tc, tools = [0, 1].filter(t => hasTool(S, t, c)).map(t => t ? 'Pickaxe' : 'Axe').join(' + '); setT('#hands', `<div class="chip">${S.k ? capOf(S, S.k) > 1 ? `${S.n}/${cap(S)} ${NAME[S.k]}` : `Holding ${NAME[S.k]}` : 'Hands free'}</div>${c < 0 ? '' : `<div class="chip">${tools}</div>`}<div class="chip" ${c < 0 ? 'hidden' : ''} style="${S.water ? '' : 'opacity:.6'}">${S.water ? 'Water' + (S.water > 1 ? ` x${S.water}` : '') : 'Canteen empty'}</div>${m.ps.some(p => p.bot) && !lob ? `<div class="chip"><kbd style="background:var(--ink);color:var(--paper)">${keyName(opt.keys.order)}</kbd> Robots: ${{ auto: 'do everything', gather: 'only gather', hold: 'wait' }[m.order]}</div>` : ''}`);
  const A = (id, k, a) => { const e = $(id); e.classList.toggle('on', !!a && !g.modal); if (a) setT(id, `${a.a === 'none' ? '' : `<kbd>${keyName(opt.keys[k])}</kbd>`}${esc(a.label)}`); }; A('#aE', 'act', act); A('#aQ', 'alt', alt); if (touch) { const b = document.querySelector('[data-b=alt]'); b.textContent = alt?.a === 'swap' ? 'Swap' : alt?.a === 'lift' ? 'Pull up' : 'Throw'; }
  if (!g.modal) {
    const f = carAt(w, st.s, 1), q = view.project(f.x, 1.7 + (f.y || 0), f.z), hop = carV(R.cars, 'hopper'), z = n => n ? '' : ' class="z"'; tag('forge', 'forge', `<b${z(sn.f[0])}>Wood ${sn.f[0]}/${hop}</b><b${z(sn.f[1])}>Stone ${sn.f[1]}/${hop}</b><b>Rails ${sn.f[2]}</b>`, q.x, q.y - 22);
    if (run && sn.wa < 45) { const u = carAt(w, st.s, 2), p = view.project(u.x, 1.6, u.z); tag('sun', 'edge', sn.wa <= 0 ? 'Water now!' : 'Thirsty', p.x, p.y - 58); }
    if (run && !w.conn) { const e = w.path.at(-1), p = view.project(hx(w, e), .3, hz(w, e)); if (p.off) tag('end', 'edge', 'End of track', p.x, p.y); }
    for (const u of sn.u) if (u[4] === 'boss' || u[5] < 1) { const p = view.project(u[1], u[4] === 'boss' ? 3.6 : 1.5, u[2]); if (!p.off) tag('u' + u[0], 'hp', `<i style="width:${Math.round(u[5] * 100)}%"></i>`, p.x, p.y); }
    for (const p of players) { const h = view.project(p.x, (view.chars.get(p.id)?.y || 0) + 1.55, p.z), s = g.says.get(p.id), on = s && performance.now() - s.t < 2600, r = g.roster.get(p.id); if (!s || !on) g.says.delete(p.id); if (p.id !== pid || on) tag('p' + p.id, '', `${on ? `<div class="say">${EMOTES[s.i][0]} ${EMOTES[s.i][1]}</div>` : ''}${p.id === pid ? '' : esc(r.name)}`, h.x, h.y - 14); }
  }
  for (const [k, t] of tags) if (!t.on) { t.e.remove(); tags.delete(k); }
}
Object.assign(window, { HTS: { g, view, get sim() { return sim; }, get guest() { return guest; }, get code() { return code; }, send } }); // handy for testing
title(); requestAnimationFrame(frame); addEventListener('hashchange', () => { if (g.mode === 'title') title(); }); addEventListener('pagehide', () => { host?.close(); guest?.close(); });
