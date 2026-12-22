// Every character is built from simple shapes: 20 species x colours x hats x faces x extras.
import * as THREE from '../vendor/three.module.min.js';
import { COLORS } from './content.js';

let ramp;
export function toon(color, o = {}) {
  if (!ramp) { ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; }
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o });
}
const cache = new Map, mat = (c, glow) => { const k = c + (glow ? 'g' : ''); if (!cache.has(k)) cache.set(k, toon(c, glow ? { emissive: c, emissiveIntensity: .7 } : {})); return cache.get(k); };
const G = {
  ball: new THREE.SphereGeometry(1, 18, 14), pill: new THREE.CapsuleGeometry(1, 1, 6, 16), box: new THREE.BoxGeometry(1, 1, 1), cone: new THREE.ConeGeometry(1, 1, 14),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 18), tap: new THREE.CylinderGeometry(.7, 1, 1, 18), ring: new THREE.TorusGeometry(1, .22, 8, 22), half: new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), wing: new THREE.CircleGeometry(1, 14, 0, Math.PI),
};
const DARK = '#241f33', WHITE = '#fffaf0', PINK = '#ff9aa8';

export function buildCharacter(look) {
  const root = new THREE.Group, body = new THREE.Group, c = COLORS[look.c], d = COLORS[look.d]; root.add(body);
  const add = (g, col, p, s, r, to = body, glow) => { const m = new THREE.Mesh(G[g], mat(col, glow)); m.position.set(...p); typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s); if (r) m.rotation.set(...r); m.castShadow = true; to.add(m); return m; };
  const two = (g, col, p, s, r, to) => [1, -1].map(k => add(g, col, [p[0] * k, p[1], p[2]], s, r && [r[0], r[1] * k, r[2] * k], to));
  // eye height, depth, spacing, hat height, hat size, waist radius
  let E = { y: .56, z: .27, g: .12, hat: .78, hs: 1, w: .3 };
  const pill = (r = .3, h = .28) => add('pill', c, [0, .44, 0], [r, h, r * .92]);
  switch (look.s) {
    case 'capy': pill(.31, .28); add('box', c, [0, .52, .28], [.3, .22, .22]); add('ball', DARK, [0, .58, .4], [.09, .05, .03]); two('ball', d, [.2, .8, -.04], .07); E = { ...E, y: .69, z: .25, g: .17, hat: .84 }; break;
    case 'axo': pill(.29, .27); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) add('pill', d, [k * (.36 + (i === 1 ? .05 : 0)), .72 - i * .13, -.03], [.045, .075, .045], [0, 0, k * (-1 + i * .5)]); add('cone', d, [0, .25, -.36], [.06, .32, .14], [-1.9, 0, 0]); E = { ...E, g: .19, y: .6, z: .235 }; break;
    case 'goose': add('ball', c, [0, .33, -.04], [.29, .25, .34]); add('pill', c, [0, .7, .12], [.1, .22, .1]); add('ball', c, [0, .96, .15], .145); add('cone', '#ff9d3c', [0, .94, .34], [.07, .18, .05], [1.57, 0, 0]); two('ball', d, [.26, .36, -.06], [.07, .15, .24]); E = { y: 1, z: .25, g: .075, hat: 1.06, hs: .62, w: .3, hz: .14 }; break;
    case 'frog': add('ball', c, [0, .42, 0], [.36, .32, .31]); two('ball', c, [.17, .72, .1], .125); add('ball', WHITE, [0, .34, .14], [.24, .22, .2]); E = { ...E, y: .74, z: .2, g: .17, hat: .74, w: .34 }; break;
    case 'coon': pill(); add('box', DARK, [0, .57, .235], [.44, .13, .1]); two('cone', c, [.19, .84, 0], [.1, .17, .06]); add('ball', DARK, [0, .47, .3], .04); for (let i = 0; i < 4; i++) add('ball', i % 2 ? DARK : d, [0, .22 + i * .09, -.32 - i * .06], .12 - i * .012); E = { ...E, z: .275, hat: .78 }; break;
    case 'shroom': add('pill', WHITE, [0, .38, 0], [.23, .23, .22]); add('half', c, [0, .62, 0], [.46, .36, .46]); for (const [x, y, z] of [[.22, .82, .22], [-.26, .76, .2], [0, .95, .05], [.1, .78, -.32], [-.24, .84, -.14]]) add('ball', d, [x, y, z], .07); E = { ...E, y: .45, z: .2, g: .1, hat: .97, w: .23 }; break;
    case 'cactus': add('pill', c, [0, .5, 0], [.25, .37, .25]); two('pill', c, [.36, .56, 0], [.075, .1, .075]); two('ball', c, [.28, .46, 0], .08); add('ball', d, [.12, 1, 0], .08); add('ball', d, [.02, 1.03, .05], .07); E = { ...E, y: .64, z: .225, hat: .98, hs: .85, w: .25 }; break;
    case 'toast': add('box', c, [0, .45, 0], [.62, .5, .42]); two('cyl', c, [.31, .45, 0], [.21, .02, .25], [0, 0, 1.57]); two('box', '#e0a35c', [.12, .76, 0], [.18, .2, .07]); add('box', d, [.35, .5, .06], [.08, .06, .1]); E = { ...E, y: .5, z: .215, hat: .84, w: .3 }; break;
    case 'teapot': add('ball', c, [0, .42, 0], [.33, .31, .31]); add('cyl', d, [0, .72, 0], [.17, .04, .17]); add('ball', d, [0, .78, 0], .055); add('cone', c, [.4, .5, 0], [.07, .3, .07], [0, 0, -.8]); add('ring', c, [-.36, .44, 0], [.14, .17, .14]); E = { ...E, y: .48, z: .29, hat: .76, hs: .8 }; break;
    case 'moth': add('pill', c, [0, .44, 0], [.24, .28, .23]); add('ball', WHITE, [0, .6, .02], [.27, .13, .25]); for (const k of [-1, 1]) { add('ball', d, [k * .4, .58, -.16], [.26, .27, .03], [0, k * .5, k * .3]); add('ball', c, [k * .34, .32, -.16], [.17, .18, .03], [0, k * .5, 0]); add('pill', DARK, [k * .12, .93, .04], [.018, .09, .018], [0, 0, -k * .5]); } E = { ...E, y: .7, z: .2, hat: .82, hs: .8, w: .24 }; break;
    case 'spud': add('ball', c, [.02, .42, 0], [.31, .37, .29], [0, 0, .14]); for (const [x, y, z] of [[.22, .28, .18], [-.2, .66, .16], [.1, .2, -.24], [-.24, .4, -.1]]) add('ball', d, [x, y, z], .035); E = { ...E, y: .52, z: .27, hat: .74 }; break;
    case 'sock': add('pill', c, [0, .5, -.02], [.2, .36, .2]); add('ball', c, [0, .22, .16], [.2, .17, .26]); add('cyl', d, [0, .92, -.02], [.225, .13, .225]); for (let i = 0; i < 2; i++) add('cyl', d, [0, .62 - i * .24, -.02], [.21, .06, .21]); E = { ...E, y: .75, z: .17, g: .085, hat: .98, hs: .75, w: .22 }; break;
    case 'yak': add('ball', c, [0, .45, 0], [.36, .34, .34]); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; add('cone', c, [Math.sin(a) * .3, .22, Math.cos(a) * .28], [.1, .28, .1], [3.14, 0, 0]); } add('ball', d, [0, .46, .3], [.15, .1, .08]); two('cone', WHITE, [.34, .82, 0], [.06, .26, .06], [0, 0, -.9]); E = { ...E, y: .62, z: .295, hat: .78, w: .36 }; break;
    case 'snail': add('ball', d, [0, .52, -.14], [.2, .34, .34]); two('ring', c, [.17, .52, -.14], [.18, .18, .12], [0, 1.57, 0]); add('pill', c, [0, .4, .16], [.16, .24, .15]); two('pill', c, [.09, .82, .2], [.03, .09, .03]); add('ball', c, [0, .14, 0], [.2, .08, .38]); E = { ...E, y: .56, z: .3, g: .08, hat: .72, hs: .7, w: .16, hz: .14 }; break;
    case 'bat': add('ball', c, [0, .5, 0], [.29, .28, .27]); two('cone', c, [.17, .85, 0], [.11, .28, .06], [0, 0, -.2]); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) add('cone', d, [k * (.36 + i * .1), .52 - i * .03, -.1], [.09, .34 - i * .06, .03], [0, 0, 3.14 + k * i * .25]); two('cone', WHITE, [.05, .41, .25], [.02, .06, .02], [3.14, 0, 0]); E = { ...E, y: .56, z: .245, hat: .76 }; break;
    case 'cloud': for (const [x, y, z, r] of [[0, .55, 0, .28], [.24, .5, 0, .2], [-.24, .5, 0, .2], [.1, .72, -.02, .19], [-.13, .69, .02, .17], [0, .48, -.18, .2]]) add('ball', c, [x, y, z], r); for (const x of [-.18, 0, .18]) add('ball', d, [x, .2 + Math.abs(x) * .3, 0], [.03, .06, .03]); E = { ...E, y: .56, z: .27, hat: .86, w: .34 }; break;
    case 'octo': add('ball', c, [0, .58, 0], [.31, .33, .3]); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; add('pill', i % 2 ? d : c, [Math.sin(a) * .25, .18, Math.cos(a) * .24], [.065, .09, .065], [Math.cos(a) * .5, 0, -Math.sin(a) * .5]); } E = { ...E, y: .6, z: .285, hat: .86 }; break;
    case 'bun': pill(.28, .27); two('pill', c, [.11, .98, -.02], [.06, .14, .045], [0, 0, -.16]); two('pill', d, [.11, .98, .03], [.03, .1, .02], [0, 0, -.16]); add('ball', WHITE, [0, .28, -.3], .1); add('ball', PINK, [0, .5, .27], .03); E = { ...E, hat: .78, hs: .8, w: .28 }; break;
    case 'cheese': { const s = new THREE.Shape; s.moveTo(-.4, 0); s.lineTo(.4, 0); s.lineTo(.4, .56); s.lineTo(-.4, .3); const g = new THREE.ExtrudeGeometry(s, { depth: .36, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }); const m = new THREE.Mesh(g, mat(c)); m.position.set(0, .2, -.18); m.castShadow = true; body.add(m); for (const [x, y, r] of [[.27, .33, .07], [-.28, .3, .05], [.28, .62, .045]]) add('ball', d, [x, y, .2], [r, r, .035]); E = { ...E, y: .5, z: .23, g: .1, hat: .66, hs: .8, w: .38 }; break; }
    case 'robot': add('box', c, [0, .34, 0], [.42, .34, .34]); add('box', d, [0, .68, 0], [.48, .3, .38]); add('ball', '#ffd36b', [0, .34, .17], [.06, .06, .03], 0, body, true); two('cyl', DARK, [.26, .68, 0], [.06, .06, .06], [0, 0, 1.57]); E = { ...E, y: .69, z: .195, hat: .84, w: .24 }; break;
  }
  // face
  const eyes = new THREE.Group; body.add(eyes); eyes.position.set(0, E.y, E.z);
  const eye = (x, r, col = DARK, z = 0) => add('ball', col, [x, 0, z], [r, r, r * .55], 0, eyes), g = E.g, r = Math.min(.05, g * .5);
  switch (look.f) {
    case 'sleepy': for (const k of [-1, 1]) add('box', DARK, [k * g, -.01, .02], [r * 2.1, .018, .03], 0, eyes); break;
    case 'wide': for (const k of [-1, 1]) { eye(k * g, r * 1.55, WHITE); eye(k * g, r * .6, DARK, .03); } break;
    case 'angry': for (const k of [-1, 1]) { eye(k * g, r); add('box', DARK, [k * g, r * 1.5, .02], [r * 2.4, .022, .03], [0, 0, k * .5], eyes); } break;
    case 'wink': eye(-g, r); add('box', DARK, [g, 0, .02], [r * 2, .02, .03], [0, 0, .25], eyes); break;
    case 'shades': for (const k of [-1, 1]) add('box', DARK, [k * g, 0, .03], [g * 1.5, r * 2.2, .04], 0, eyes); add('box', DARK, [0, r * .8, .03], [g * 2, .02, .04], 0, eyes); break;
    case 'cyclops': eye(0, r * 2.2, WHITE); eye(0, r, DARK, .05); break;
    case 'star': for (const k of [-1, 1]) for (let i = 0; i < 2; i++) add('box', '#ffcf4d', [k * g, 0, .025], [r * 1.7, r * 1.7, .02], [0, 0, i * .785], eyes, true); break;
    case 'specs': for (const k of [-1, 1]) { eye(k * g, r * .8); add('ring', DARK, [k * g, 0, .03], [g * .72, g * .72, .05], 0, eyes); } break;
    case 'dizzy': for (const k of [-1, 1]) for (const a of [.785, -.785]) add('box', DARK, [k * g, 0, .02], [r * 2.2, .02, .03], [0, 0, a], eyes); break;
    default: for (const k of [-1, 1]) { eye(k * g, r); add('ball', WHITE, [k * g + .012, .015, r * .5], r * .3, 0, eyes); }
  }
  // hat
  const hat = new THREE.Group; hat.position.set(0, E.hat, E.hz || 0); hat.scale.setScalar(E.hs); body.add(hat); const H = (...a) => add(a[0], a[1], a[2], a[3], a[4], hat, a[5]); let spin;
  switch (look.h) {
    case 'cap': H('cyl', '#2f4f8f', [0, .05, 0], [.24, .13, .24]); H('cyl', '#3a61ad', [0, .13, 0], [.27, .06, .27]); H('box', DARK, [0, 0, .22], [.28, .03, .16]); H('ball', '#ffcf4d', [0, .07, .24], .035, 0, 1); break;
    case 'cone': H('cone', '#ff7a35', [0, .2, 0], [.17, .42, .17]); H('cyl', WHITE, [0, .17, 0], [.125, .07, .125]); H('box', '#ff7a35', [0, 0, 0], [.42, .04, .42]); break;
    case 'crown': H('cyl', '#ffc83d', [0, .05, 0], [.2, .12, .2]); for (let i = 0; i < 6; i++) H('cone', '#ffc83d', [Math.sin(i * 1.047) * .17, .16, Math.cos(i * 1.047) * .17], [.05, .13, .05]); H('ball', '#e85d4e', [0, .06, .2], .035); break;
    case 'chef': H('cyl', WHITE, [0, .07, 0], [.18, .17, .18]); for (let i = 0; i < 5; i++) H('ball', WHITE, [Math.sin(i * 1.257) * .11, .21, Math.cos(i * 1.257) * .11], .13); break;
    case 'sprout': H('cyl', '#5da35c', [0, .08, 0], [.02, .18, .02]); for (const k of [-1, 1]) H('ball', '#7fcf6d', [k * .1, .19, 0], [.11, .03, .06], [0, 0, k * .4]); break;
    case 'bucket': H('tap', '#9aa7b8', [0, .1, 0], [.25, .28, .25]); H('cyl', '#7c8a9c', [0, -.02, 0], [.27, .03, .27]); break;
    case 'top': H('cyl', DARK, [0, 0, 0], [.29, .03, .29]); H('cyl', DARK, [0, .18, 0], [.19, .34, .19]); H('cyl', d, [0, .06, 0], [.195, .07, .195]); break;
    case 'prop': H('half', '#e85d4e', [0, -.03, 0], [.24, .17, .24]); H('cyl', DARK, [0, .16, 0], [.015, .09, .015]); spin = new THREE.Group; spin.position.y = .21; hat.add(spin); add('box', '#ffcf4d', [0, 0, 0], [.42, .02, .07], 0, spin); break;
    case 'party': H('cone', '#b18ae0', [0, .19, 0], [.15, .4, .15]); H('ball', '#ffcf4d', [0, .4, 0], .055); H('cyl', '#ffcf4d', [0, .12, 0], [.115, .03, .115]); break;
    case 'egg': H('ball', WHITE, [.02, .01, 0], [.27, .035, .23]); H('ball', '#ffb52e', [0, .05, .01], [.1, .07, .1]); break;
    case 'horns': for (const k of [-1, 1]) H('cone', '#f3e3c3', [k * .19, .1, 0], [.06, .26, .06], [0, 0, -k * .45]); break;
    case 'beanie': H('half', d, [0, -.05, 0], [.26, .24, .26]); H('cyl', WHITE, [0, -.02, 0], [.27, .07, .27]); H('ball', WHITE, [0, .21, 0], .07); break;
    case 'halo': H('ring', '#ffe28a', [0, .2, 0], [.18, .18, .12], [1.57, 0, 0], 1); break;
    case 'duck': H('ball', '#ffd23d', [0, .08, 0], [.11, .09, .14]); H('ball', '#ffd23d', [0, .2, .06], .075); H('cone', '#ff8a3c', [0, .19, .15], [.03, .07, .02], [1.57, 0, 0]); for (const k of [-1, 1]) H('ball', DARK, [k * .035, .22, .12], .012); break;
    case 'antenna': for (const k of [-1, 1]) { H('cyl', DARK, [k * .09, .13, 0], [.012, .26, .012], [0, 0, -k * .3]); H('ball', '#ff6b4a', [k * .13, .26, 0], .045, 0, 1); } break;
    case 'miner': H('half', '#ffb52e', [0, -.04, 0], [.27, .2, .27]); H('cyl', '#ffb52e', [0, -.03, .03], [.3, .025, .33]); H('cyl', '#fff3c4', [0, .06, .24], [.06, .05, .06], [1.57, 0, 0], 1); break;
    case 'cake': H('tap', '#c98f5e', [0, .05, 0], [.15, .15, .15], [3.14, 0, 0]); H('ball', PINK, [0, .16, 0], [.17, .1, .17]); H('ball', PINK, [0, .24, 0], [.1, .08, .1]); H('ball', '#e02f4a', [0, .32, 0], .045); break;
  }
  // extras
  const w = E.w; let bal;
  switch (look.x) {
    case 'scarf': add('ring', d, [0, Math.max(.4, E.y - .16), 0], [w * 1.02, w * .98, .3], [1.57, 0, 0]); add('box', d, [w * .6, E.y - .32, w * .75], [.1, .24, .05]); break;
    case 'cape': add('box', d, [0, .42, -w - .06], [w * 1.7, .5, .035], [.22, 0, 0]); break;
    case 'pack': add('box', d, [0, .45, -w - .08], [.32, .34, .18]); add('cyl', WHITE, [0, .66, -w - .08], [.06, .34, .06], [0, 0, 1.57]); break;
    case 'wings': for (const k of [-1, 1]) add('cone', WHITE, [k * .3, .55, -w], [.12, .44, .02], [0, 0, k * 2.1]); break;
    case 'bow': for (const k of [-1, 1]) add('cone', d, [k * .07, E.y - .18, E.z + .03], [.06, .12, .04], [0, 0, k * 1.57]); add('ball', WHITE, [0, E.y - .18, E.z + .04], .03); break;
    case 'key': bal = new THREE.Group; bal.position.set(0, .45, -w - .06); body.add(bal); add('cyl', '#ffcf4d', [0, 0, 0], [.025, .16, .025], [1.57, 0, 0], bal); for (const k of [-1, 1]) add('ring', '#ffcf4d', [k * .08, 0, -.09], [.065, .065, .06], 0, bal); bal.name = 'key'; break;
    case 'stache': for (const k of [-1, 1]) add('ball', DARK, [k * .06, E.y - .12, E.z + .045], [.075, .035, .03], [0, 0, k * -.35]); break;
    case 'balloon': add('cyl', WHITE, [-w, .95, -.1], [.006, .8, .006]); add('ball', d, [-w, 1.45, -.1], [.17, .2, .17]); break;
  }
  // hands and feet
  const lim = look.s === 'toast' || look.s === 'robot' ? '#6e7688' : c;
  const feet = look.s === 'octo' || look.s === 'snail' ? [] : two('ball', look.s === 'goose' ? '#ff9d3c' : look.s === 'cloud' ? c : DARK, [.12, .07, .04], [.095, .07, .13], 0, root);
  const arms = two('ball', lim, [w + .06, .4, .06], .085, 0, body);
  const carry = new THREE.Group; carry.position.set(0, .42, w + .26); body.add(carry);
  const tool = new THREE.Group; tool.position.set(-w - .1, .42, .1); body.add(tool); // swings from the right hand
  add('cyl', '#b98a5a', [0, .16, 0], [.025, .5, .025], 0, tool);
  const axe = new THREE.Group, pick = new THREE.Group; tool.add(axe, pick);
  add('box', '#d9e2ee', [0, .36, .09], [.045, .17, .17], 0, axe); add('box', '#ff6b4a', [0, .36, -.01], [.055, .12, .07], 0, axe);
  add('cone', '#d9e2ee', [0, .37, .13], [.04, .26, .035], [1.75, 0, 0], pick); add('cone', '#d9e2ee', [0, .37, -.13], [.04, .26, .035], [-1.75, 0, 0], pick);
  root.userData = { body, eyes, feet, arms, tool, axe, pick, carry, spin, key: bal, dance: look.m, t: Math.random() * 9, h: Math.max(E.hat + .35, 1), s: look.s };
  return root;
}

// st: moving, swinging 0-1, stunned, carrying, dancing, tool (0 axe, 1 pick, null none)
export function animateCharacter(ch, st, dt) {
  const u = ch.userData; u.t += dt * (st.moving ? 13 : 3); const t = u.t, b = u.body;
  let y = st.moving ? Math.abs(Math.sin(t)) * .09 : Math.sin(t) * .012, rz = st.moving ? Math.sin(t) * .07 : 0, ry = 0, sq = 1 + (st.moving ? 0 : Math.sin(t) * .02), rx = st.moving ? .1 : 0;
  if (u.s === 'cloud' || u.s === 'bat' || u.s === 'moth') y += .1 + Math.sin(performance.now() / 260) * .04;
  if (st.dancing) { const q = performance.now() / 1000 * 7; if (u.dance === 'spin') ry = q * 1.4; else if (u.dance === 'worm') { rz = Math.sin(q) * .4; sq = 1 + Math.sin(q * 2) * .16; } else if (u.dance === 'jump') { y += Math.abs(Math.sin(q)) * .5; ry = Math.floor(q / Math.PI) * 1.57; } else { sq = 1 + Math.sin(q * 2) * .13; ry = Math.sin(q) * .6; } }
  if (st.stunned) { rz = Math.sin(performance.now() / 60) * .15; rx = -.5; y = 0; }
  b.position.y = y; b.rotation.set(rx, ry, rz); b.scale.set(2 - sq, sq, 2 - sq);
  u.feet.forEach((f, k) => { f.position.z = .04 + (st.moving ? Math.sin(t + k * Math.PI) * .15 : 0); f.position.y = .07 + (st.moving ? Math.max(0, Math.cos(t + k * Math.PI)) * .09 : 0); });
  const hold = st.carrying; u.arms.forEach((a, k) => { a.position.z = hold ? .24 : .06 + (st.moving ? Math.sin(t + k * Math.PI) * .1 : 0); a.position.y = hold ? .42 : .38; });
  u.tool.visible = st.tool !== null && (!hold || st.swinging > 0); u.axe.visible = st.tool === 0; u.pick.visible = st.tool === 1;
  const sw = st.swinging > 0 ? st.swinging : 0; u.tool.rotation.x = sw ? -.9 + Math.pow(sw, 3) * 2.3 : .35; if (sw) b.rotation.x = -.12 + sw * sw * .3;
  if (u.spin) u.spin.rotation.y += dt * (st.moving ? 22 : 4); if (u.key) u.key.rotation.z += dt * 4;
  const bl = (performance.now() / 1000 + u.t * 0 + ch.id) % 3.7; u.eyes.scale.y = bl < .12 ? .15 : 1;
}
