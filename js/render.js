import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { BIOMES, CARS, TRIP } from './content.js';
import { mobParts, terrainParts, newTree, newBits } from './beasts.js';
import { T, HP, ht, hexAt, RZ, hx, hz, nextSpots, trackPoint, carAt, near } from './world.js';
import { toon, buildCharacter, animateCharacter } from './chars.js';

const M4 = new THREE.Matrix4, V = new THREE.Vector3, Qn = new THREE.Quaternion, S = new THREE.Vector3, C = new THREE.Color, E = new THREE.Euler;
const mtx = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => M4.compose(V.set(x, y, z), Qn.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
// Paint a primitive one colour and place it, so whole props merge into one cheap mesh.
function part(geo, color, x = 0, y = 0, z = 0, s = 1, r) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (r) g.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]); if (typeof s === 'number') g.scale(s, s, s); else { g.scale(...s); g.computeVertexNormals(); } g.translate(x, y, z);
  C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const P = { ball: new THREE.IcosahedronGeometry(1, 2), rough: new THREE.IcosahedronGeometry(1, 0), cone: new THREE.ConeGeometry(1, 1, 9), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), tap: new THREE.CylinderGeometry(.6, 1, 1, 10), box: new THREE.BoxGeometry(1, 1, 1), hex: new THREE.CylinderGeometry(.97, 1, 1, 6), dome: new THREE.SphereGeometry(1, 14, 8, 0, 6.29, 0, 1.6), ring: new THREE.TorusGeometry(1, .15, 6, 18) };
const merge = a => mergeGeometries(a);

function treeGeo(b, L, big) {
  const wood = '#8a5f45', k = big ? 1.5 : 1, a = newTree(b, L, part, P) || []; if (b === 'peaks') b = 'frost';
  if (a.length) ;
  else if (b === 'meadow') a.push(part(P.tap, wood, 0, .22, 0, [.1, .5, .1]), part(P.ball, L[0], 0, .72, 0, [.36, .32, .36]), part(P.ball, L[1], .06, 1.0, .03, [.25, .22, .25]));
  else if (b === 'marsh') a.push(part(P.tap, '#f2dfd0', 0, .35, 0, [.13, .75, .13]), part(P.dome, L[0], 0, .66, 0, [.42, .34, .42]), part(P.ball, L[1], .2, .9, .18, .07), part(P.ball, L[1], -.2, .87, .14, .09), part(P.ball, L[1], .02, .99, -.05, .08));
  else if (b === 'dunes') a.push(part(P.tap, L[2], 0, .5, 0, [.17, 1, .17]), part(P.ball, L[2], 0, 1, 0, [.13, .12, .13]), part(P.ball, L[0], .27, .62, 0, [.17, .24, .08]), part(P.ball, L[1], -.25, .74, .03, [.16, .22, .08]), part(P.ball, '#ff8fa0', 0, 1.12, 0, .07));
  else if (b === 'frost') a.push(part(P.tap, wood, 0, .16, 0, [.09, .4, .09]), part(P.cone, L[2], 0, .52, 0, [.4, .5, .4]), part(P.cone, L[0], 0, .82, 0, [.31, .45, .31]), part(P.cone, '#eaf3fb', 0, 1.1, 0, [.2, .36, .2]));
  else if (b === 'ember') a.push(part(P.tap, '#4b3540', 0, .28, 0, [.11, .6, .11]), part(P.cone, L[2], -.12, .75, 0, [.2, .6, .2], [0, 0, .25]), part(P.cone, L[0], .13, .8, .05, [.2, .65, .2], [0, 0, -.25]), part(P.cone, L[1], 0, 1, -.02, [.17, .65, .17]));
  else a.push(part(P.tap, '#7a5a78', 0, .38, 0, [.1, .8, .1]), part(P.ball, L[1], 0, .92, 0, [.46, .19, .46]), part(P.ball, L[0], .05, 1.1, 0, [.3, .15, .3]), part(P.ball, '#ff8f7a', .3, .78, .16, .06), part(P.ball, '#ff8f7a', -.22, .76, .26, .06));
  const g = merge(a); g.scale(k, k * .92, k); return g;
}
const rockGeo = c => { const l = '#' + new THREE.Color(c).lerp(new THREE.Color('#fff'), .25).getHexString(), d = '#' + new THREE.Color(c).lerp(new THREE.Color('#1a1830'), .22).getHexString(); return merge([part(P.rough, c, 0, .28, 0, [.4, .38, .38], [.4, .3, 0]), part(P.rough, l, .16, .5, .06, [.23, .24, .22], [1, .6, .2]), part(P.rough, d, -.25, .18, .2, [.2, .2, .2], [.2, 1, 0])]); };

const WHITE1 = new THREE.Color('#ffffff'), DIRT = new THREE.Color('#a08460');
export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene; this.cam = new THREE.PerspectiveCamera(38, 1, .1, 90); this.scene.fog = new THREE.Fog('#17233f', 18, 40);
    this.hemi = new THREE.HemisphereLight('#b9ccff', '#3a3550', 1.5); this.moon = new THREE.DirectionalLight('#cfdcff', 1.5); this.moon.castShadow = true; this.moon.shadow.mapSize.set(1024, 1024); Object.assign(this.moon.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 }); this.moon.shadow.bias = -.002; this.moon.shadow.normalBias = .03;
    this.sunL = new THREE.PointLight('#ffc78a', 15, 13, 1.4); this.scene.add(this.hemi, this.moon, this.moon.target, this.sunL);
    this.land = new THREE.Group; this.scene.add(this.land); this.chars = new Map; this.puffs = new Map; this.fx = []; this.shake = new Map; this.look = { x: 5, z: 4 }; this.bump = 0; this.q = 2;
    this.vmat = toon('#ffffff', { vertexColors: true }); this.makeGlow(); this.makeSparks(); this.makeTrain({}); this.makeGhosts(); this.makeFlies(); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 2][this.q])); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  quality(q) { if (q === this.q) return; this.q = q; this.r.shadowMap.enabled = q > 0; this.moon.castShadow = q > 0; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this.resize(); }
  makeGlow() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, 'rgba(255,220,140,.95)'); d.addColorStop(.35, 'rgba(255,170,70,.35)'); d.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); this.glowTex = new THREE.CanvasTexture(c); }
  glow(s, op = 1) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op })); m.scale.setScalar(s); return m; }

  // ---------- land ----------
  setWorld(w) {
    this.w = w; for (const o of [...this.land.children]) { this.land.remove(o); if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }
    const B = BIOMES[w.biome], N = w.W * w.H, inst = (g, m, n, sh = true) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = sh; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.land.add(o); return o; };
    const tile = new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.sin(i * Math.PI / 3) * .53, Math.cos(i * Math.PI / 3) * .53))), { depth: .5, bevelSize: .035, bevelThickness: .045, bevelSegments: 2 }); tile.rotateX(-Math.PI / 2); tile.translate(0, -.545, 0);
    this.gmat = new THREE.MeshLambertMaterial({ color: '#fff' }); this.ground = inst(tile, this.gmat, N, false);
    this.waterMat = new THREE.MeshPhongMaterial({ color: B.water3, shininess: 90, specular: '#9fd0ff', emissive: B.water3, emissiveIntensity: .18 }); this.waterM = inst(tile.clone(), this.waterMat, N, false);
    this.props = {
      [T.TREE]: inst(treeGeo(w.biome, B.leaf), this.vmat, N), [T.BIG]: inst(treeGeo(w.biome, B.leaf, true), this.vmat, N), [T.ROCK]: inst(rockGeo(B.rock3), this.vmat, N),
      [T.WALL]: inst(merge([part(P.hex, B.side, 0, .55, 0, [.52, 1.2, .52]), part(P.hex, '#' + new THREE.Color(B.side).lerp(new THREE.Color('#c9c2e0'), .28).getHexString(), .05, 1.2, -.04, [.4, .35, .4]), part(P.hex, B.side, -.22, .3, .28, [.22, .7, .22])]), this.vmat, N),
      [T.DRIFT]: inst(merge([part(P.dome, '#f3f8ff', 0, 0, 0, [.5, .42, .46]), part(P.dome, '#dfeaf7', .22, 0, .18, [.26, .26, .26])]), this.vmat, N),
      [T.JELLY]: inst(merge([part(P.tap, '#ffe9d6', 0, .14, 0, [.2, .3, .2]), part(P.dome, '#ff7fa5', 0, .24, 0, [.46, .28, .46]), part(P.ball, '#ffd1df', .18, .44, .15, .07), part(P.ball, '#ffd1df', -.18, .45, .05, .09)]), this.vmat, 80),
      [T.VENT]: inst(merge([part(P.tap, '#3c2a35', 0, .09, 0, [.44, .22, .44]), part(P.cyl, '#ff7a3a', 0, .2, 0, [.24, .02, .24])]), this.vmat, 80),
      ...Object.fromEntries([['HILL', 'grade', 0], ['CLIFF', 'cliff', 1], ['TUNNEL', 'tunnel', 1], ['TRESTLE', 'trestle', 1], ['GRADE', 'grade', 1], ['ORE', 'ore', 1], ['CRATE', 'crate', 1]].filter(q => q[2]).map(([t, k]) => [T[t], inst(merge(terrainParts(k, B, part, P)), this.vmat, k === 'cliff' || k === 'ore' ? N : 260)])),
      [T.PLANK]: inst(merge([-.3, 0, .3].map((z, i) => part(P.box, ['#b8855a', '#c8976a', '#aa784f'][i], 0, -.03, z, [.86 - Math.abs(z) * .7, .09, .26]))), this.vmat, 200),
    };
    this.items = { wood: inst(merge([part(P.cyl, '#a8744d', 0, 0, 0, [.085, .5, .085], [0, 0, 1.57]), part(P.cyl, '#f0d2a4', .252, 0, 0, [.07, .01, .07], [0, 0, 1.57]), part(P.cyl, '#f0d2a4', -.252, 0, 0, [.07, .01, .07], [0, 0, 1.57])]), this.vmat, 600), stone: inst(merge([part(P.rough, B.rock3, 0, 0, 0, [.17, .12, .15])]), this.vmat, 600), rail: inst(railBundle(), this.vmat, 300),
      ...Object.fromEntries(['iron', 'crystal', 'coral'].map(k => [k, inst(k === 'iron' ? merge([part(P.box, '#e08a4f', 0, 0, 0, [.3, .11, .15]), part(P.box, '#ffc08a', 0, .06, 0, [.22, .03, .1])]) : k === 'crystal' ? merge([part(P.hex, '#5fd8ff', 0, 0, 0, [.08, .3, .08], [0, 0, 1.3]), part(P.hex, '#c8f4ff', .05, .04, .07, [.05, .2, .05], [0, .5, 1.5])]) : merge([part(P.tap, '#ff6f91', 0, 0, 0, [.05, .28, .05], [0, 0, 1.4]), part(P.ball, '#ffb3c4', .14, .03, 0, .07), part(P.ball, '#ffb3c4', -.1, .04, .06, .06)]), this.vmat, 200)])),
      axe: inst(merge([part(P.cyl, '#b98a5a', 0, .3, 0, [.035, .7, .035]), part(P.box, '#d9e2ee', .13, .55, 0, [.24, .24, .06]), part(P.box, '#ff6b4a', 0, .55, 0, [.1, .17, .08])]), this.vmat, 9), pick: inst(merge([part(P.cyl, '#b98a5a', 0, .3, 0, [.035, .7, .035]), part(P.cone, '#d9e2ee', .17, .58, 0, [.06, .36, .05], [0, 0, -1.8]), part(P.cone, '#d9e2ee', -.17, .58, 0, [.06, .36, .05], [0, 0, 1.8])]), this.vmat, 9),
      bucket: inst(merge([part(P.cyl, '#8fa3b8', 0, .17, 0, [.17, .32, .17]), part(P.cyl, '#3a4658', 0, .335, 0, [.14, .01, .14]), part(P.ring, '#5b6b80', 0, .4, 0, [.16, .16, .4])]), this.vmat, 9), bucketful: inst(merge([part(P.cyl, '#8fa3b8', 0, .17, 0, [.17, .32, .17]), part(P.cyl, '#5fd0ff', 0, .335, 0, [.15, .03, .15]), part(P.ring, '#5b6b80', 0, .4, 0, [.16, .16, .4])]), this.vmat, 9),
      bomb: inst(merge([-.09, 0, .09].map(x => part(P.cyl, '#e8413c', x, .16, 0, [.055, .32, .055])).concat(part(P.box, '#fff3da', 0, .16, 0, [.31, .08, .13]), part(P.cyl, '#ffd977', 0, .38, 0, [.015, .14, .015]))), this.vmat, 40) };
    this.ties = inst(part(P.box, '#7d5438', 0, .035, 0, [.13, .07, .56]), this.vmat, 700); this.rails = inst(part(P.box, '#e2c078', 0, .1, 0, [.29, .06, .055]), this.vmat, 1600);
    this.lampM = inst(merge([part(P.cyl, '#5b4a66', 0, .3, 0, [.03, .6, .03]), part(P.ball, '#ffd977', 0, .72, 0, [.2, .22, .2]), part(P.cyl, '#e8573c', 0, .95, 0, [.08, .06, .08]), part(P.cyl, '#e8573c', 0, .52, 0, [.11, .05, .11])]), this.vmat, 12);
    this.lampG = w.lamps.map(i => { const g = this.glow(1.7, .9); g.position.set(hx(w, i), .75, hz(w, i)); g.userData.i = i; this.land.add(g); return g; });
    this.scenery(w, B, tile, inst); if (!w.lobby) this.station(w); else this.yard(w);
    this.dirty = true; this.trackDirty = true; this.baseSky = new THREE.Color(B.sky);
  }
  // Things you cannot touch: flowers and tufts on open ground, and lower terraces beyond the edge of the map.
  scenery(w, B, tile, inst) {
    const h = i => ((i + 7) * 2246822519 >>> 0) / 4294967296, b = w.biome, L = B.leaf;
    const bits = { meadow: [part(P.cyl, L[0], 0, .1, 0, [.012, .2, .012]), part(P.ball, '#fff6d8', 0, .22, 0, .06), part(P.cone, L[1], .12, .07, .05, [.03, .16, .03]), part(P.cone, L[1], .17, .06, 0, [.03, .12, .03])], marsh: [part(P.tap, '#ffe9d6', 0, .06, 0, [.035, .13, .035]), part(P.dome, L[1], 0, .11, 0, [.09, .07, .09]), part(P.cone, '#6fae9f', .15, .1, 0, [.025, .24, .025])], dunes: [part(P.cone, '#d9b37c', 0, .06, 0, [.03, .15, .03], [0, 0, .3]), part(P.cone, '#d9b37c', .06, .08, .02, [.03, .18, .03]), part(P.rough, '#d6a878', -.12, .03, .06, .06)], frost: [part(P.cone, '#d8f4ff', 0, .1, 0, [.05, .24, .05]), part(P.cone, '#bfe6fb', .09, .06, .02, [.035, .15, .035], [0, 0, -.4])], ember: [part(P.rough, '#8c4a4a', 0, .03, 0, .08), part(P.ball, '#ff9a4d', .11, .04, .04, .035), part(P.ball, '#ff7a3a', -.08, .03, .09, .025)], ...(newBits(b, L, part, P) ? { [b]: newBits(b, L, part, P) } : {}), orchard: [part(P.cone, '#7f8cc4', 0, .09, 0, [.03, .2, .03]), part(P.cone, '#7f8cc4', .07, .07, .03, [.03, .15, .03]), part(P.ball, '#ffb0a0', -.12, .05, .05, .05)] }[b];
    const D = this.decor = inst(merge(bits), this.vmat, w.t.length, false); this.decorAt = w.t.map((_, i) => h(i) < .4 ? [hx(w, i) + (h(i + 91) - .5) * .5, hz(w, i) + (h(i + 47) - .5) * .5, h(i + 13) * 6.28] : null); D.receiveShadow = false;
    const rows = [-1, -2, -3, -4, w.H, w.H + 1, w.H + 2], n = rows.length * (w.W + 16), G = inst(tile.clone(), new THREE.MeshLambertMaterial(), n, false), Tr = inst(treeGeo(b, L), this.vmat, n, false), Ro = inst(rockGeo(B.rock3), this.vmat, n, false); let k = 0, a = 0, r = 0;
    for (const y of rows) for (let x = -8; x < w.W + 8; x++) { const q = h(y * 977 + x * 31 + 5000), far = y < 0 ? -y : y - w.H + 1, up = (B.env === 'cave' || b === 'peaks' || b === 'highland') && y < 0, dy = up ? .5 * far + Math.floor(q * 4) * .3 : B.env === 'sky' ? -2.4 - q * 1.5 : -.55 * far - Math.floor(q * 3) * .16, px = x + (y & 1) * .5, pz = y * RZ; if (far > 2 && q < .25 || B.env === 'sky' && q < .72) continue; G.setMatrixAt(k, mtx(px, dy, pz, 0, 1, 1 + Math.abs(dy) * 2.4, 1)); G.setColorAt(k++, C.set(B.ground[Math.floor(q * 3)]).multiplyScalar(up ? .7 - far * .06 : .86 - far * .1)); if (y < 0) { if (q > .72) Tr.setMatrixAt(a++, mtx(px, dy, pz, q * 90, .8 + q * .3)); else if (q > .63) Ro.setMatrixAt(r++, mtx(px, dy, pz, q * 70, .9)); } }
    G.count = k; Tr.count = a; Ro.count = r;
  }
  station(w) {
    const y = Math.floor(w.end[0] / w.W), x = w.W - 3, z = (y > 5 ? y - 2.1 : y + 2.1) * RZ, k = y > 5 ? -1 : 1;
    const g = merge([part(P.box, '#c9875a', 0, .1, 0, [3.4, .2, 1.1]), part(P.box, '#fff0d2', 0, .8, .18 * k, [2.2, 1.2, .6]), part(P.box, '#e85d4e', 0, 1.5, 0, [2.8, .16, 1.15], [.12 * k, 0, 0]), part(P.box, '#3a4a78', -.5, .7, -.14 * k, [.4, .8, .06]), part(P.box, '#ffd977', .45, .9, -.14 * k, [.7, .5, .06]), part(P.cyl, '#5b4a66', 1.5, .9, 0, [.05, 1.5, .05]), part(P.ball, '#ffd977', 1.5, 1.7, 0, .16)]);
    const m = new THREE.Mesh(g, this.vmat); m.position.set(x, 0, z); m.castShadow = true; this.land.add(m); const gl = this.glow(5, .5); gl.position.set(x, 1, z); this.land.add(gl);
  }
  yard() {
    const m = new THREE.Mesh(merge([part(P.box, '#fff0d2', 0, .7, 0, [2.6, 1.4, 1.2]), part(P.cone, '#e85d4e', 0, 1.75, 0, [2.1, .8, 1.2], [0, .39, 0]), part(P.box, '#3a4a78', 0, .55, .62, [.6, 1.1, .06]), part(P.box, '#ffd977', .85, .8, .62, [.5, .5, .06]), part(P.box, '#ffd977', -.85, .8, .62, [.5, .5, .06])]), this.vmat);
    m.position.set(10, 0, .4); m.castShadow = true; this.land.add(m);
  }
  rebuild() {
    this.dirty = false; const w = this.w, B = BIOMES[w.biome], n = {}; let g = 0, wa = 0; this.slot = new Map;
    for (let i = 0; i < w.t.length; i++) {
      const t = w.t[i], x = hx(w, i), z = hz(w, i), h = (i * 2654435761 >>> 0) / 4294967296;
      const y = ht(w, i);
      if (t === T.WATER || t === T.PLANK) this.waterM.setMatrixAt(wa++, mtx(x, -.17, z)); else if (t === T.TRESTLE || t === T.PIT && B.env === 'sky') ;
      else { this.ground.setMatrixAt(g, mtx(x, y, z, 0, 1, t === T.PIT ? 1 : B.ridge ? 2.5 + y * 2 : 1 + y * 2, 1)); C.set(t === T.ICE ? '#dff4ff' : B.ground[Math.floor(h * 3)]); if (t === T.ICE) C.lerp(new THREE.Color('#9fdcff'), h * .5); if (t === T.PIT) C.multiplyScalar(.34); else if (t === T.HILL) C.lerp(WHITE1, .1 * w.h[i]); else if (t === T.GRADE) C.lerp(DIRT, .6); this.ground.setColorAt(g++, C); }
      if (this.props[t]) { n[t] ||= 0; this.slot.set(i, n[t]); this.props[t].setMatrixAt(n[t]++, this.propM(i, 0)); }
    }
    this.ground.count = g; this.waterM.count = wa; for (const t in this.props) { this.props[t].count = n[t] || 0; this.props[t].instanceMatrix.needsUpdate = true; }
    this.ground.instanceMatrix.needsUpdate = this.waterM.instanceMatrix.needsUpdate = true; if (this.ground.instanceColor) this.ground.instanceColor.needsUpdate = true;
    let dn = 0; const onTrack = new Set(w.path); this.decorAt.forEach((d, i) => { if (d && w.t[i] === 0 && !onTrack.has(i) && !w.end.includes(i)) this.decor.setMatrixAt(dn++, mtx(d[0], 0, d[1], d[2])); }); this.decor.count = dn; this.decor.instanceMatrix.needsUpdate = true;
    const c = Object.fromEntries(Object.keys(this.items).map(k => [k, 0]));
    for (const k in w.items) { const it = w.items[k], x = hx(w, +k), z = hz(w, +k), on = (w.path.includes(+k) ? .12 : 0) + ht(w, +k); for (let j = 0; j < Math.min(it.n, 9); j++) { const a = this.items[it.k]; if (c[it.k] < a.instanceMatrix.count) a.setMatrixAt(c[it.k]++, stackM(it.k, j, x, on, z)); } }
    for (const k in c) { this.items[k].count = c[k]; this.items[k].instanceMatrix.needsUpdate = true; }
    this.lampM.count = w.lamps.length; w.lamps.forEach((i, j) => this.lampM.setMatrixAt(j, mtx(hx(w, i), 0, hz(w, i)))); this.lampM.instanceMatrix.needsUpdate = true; for (const s of this.lampG) s.visible = w.lamps.includes(s.userData.i);
  }
  propM(i, sh) { const w = this.w, t = w.t[i], h = (i * 2654435761 >>> 0) / 4294967296, fix = [T.PLANK, T.TRESTLE, T.TUNNEL, T.GRADE].includes(t), s = fix || t === T.WALL ? 1 : t === T.CLIFF ? .95 + h * .1 : .92 + h * .2; return mtx(hx(w, i), ht(w, i), hz(w, i), fix ? 0 : t === T.CLIFF ? Math.floor(h * 6) * 1.0472 : h * 6.28, s * (1 + sh * .1), s * (1 - sh * .18), s * (1 + sh * .1), 0, Math.sin(sh * 22) * sh * .16); }
  rebuildTrack() {
    this.trackDirty = false; let a = 0, b = 0; const w = this.w;
    const run = (tw, from, to) => {
      for (let s = from; s <= to + .01; s += 1 / 3) { const p = trackPoint(tw, s); this.ties.setMatrixAt(a++, mtx(p.x, p.y, p.z, -p.a)); }
      for (let s = from; s <= to + .01; s += .25) { const p = trackPoint(tw, s); for (const k of [-.19, .19]) this.rails.setMatrixAt(b++, mtx(p.x - Math.sin(p.a) * k, p.y, p.z + Math.cos(p.a) * k, -p.a)); }
    };
    run(w, -8, w.path.length - .6); if (!w.conn && w.end.length) run({ W: w.W, H: w.H, path: w.end }, -.35, w.end.length + 1);
    this.ties.count = a; this.rails.count = b; this.ties.instanceMatrix.needsUpdate = this.rails.instanceMatrix.needsUpdate = true;
  }

  // ---------- train ----------
  makeTrain(cars) {
    if (this.train) this.scene.remove(this.train); this.train = new THREE.Group; this.scene.add(this.train); this.carKey = JSON.stringify(cars); this.cars = [];
    const wheels = (c = '#3d3350') => [-.3, .3].flatMap(x => [-.27, .27].map(z => part(P.cyl, c, x, .16, z, [.15, .07, .15], [1.57, 0, 0]))), bed = c => [part(P.box, c, 0, .27, 0, [.98, .12, .56]), part(P.box, '#3d3350', .55, .2, 0, [.16, .05, .08]), ...wheels()];
    const car = g => { const o = new THREE.Group, m = new THREE.Mesh(merge(g), this.vmat); m.castShadow = true; o.add(m); this.train.add(o); this.cars.push(o); return o; };
    // engine: a round copper kettle with a whistle and a lamp nose
    const e = car([...bed('#2d5f78'), part(P.ball, '#e8694a', .12, .62, 0, [.42, .34, .3]), part(P.ring, '#ffcf6b', .12, .62, 0, [.3, .345, .31], [0, 1.57, 0]), part(P.box, '#2d5f78', -.34, .68, 0, [.3, .7, .54]), part(P.box, '#ffcf6b', -.34, 1.06, 0, [.42, .08, .66]), part(P.box, '#fff0b8', -.185, .82, 0, [.02, .24, .34]), part(P.cone, '#ffcf6b', .28, 1.02, 0, [.12, .28, .12], [3.14, 0, 0]), part(P.cyl, '#2d5f78', .28, .9, 0, [.06, .2, .06]), part(P.ball, '#fff2c0', .54, .62, 0, .1), part(P.cone, '#ffcf6b', .6, .2, 0, [.22, .3, .3], [0, 0, -1.9])]);
    // forge: stone oven with two bins, rack on the side
    const f = this.forgeCar = car([...bed('#6a4a6e'), part(P.dome, '#c9beb0', 0, .33, 0, [.27, .42, .25]), part(P.cyl, '#8d8296', 0, .82, 0, [.075, .3, .075]), part(P.box, '#ff8a3c', 0, .45, .235, [.2, .16, .04]), ...[-1, 1].flatMap(k => [part(P.box, k > 0 ? '#9a6b48' : '#7a8096', k * .37, .43, .2, [.22, .2, .04]), part(P.box, k > 0 ? '#9a6b48' : '#7a8096', k * .37, .43, -.2, [.22, .2, .04]), part(P.box, k > 0 ? '#9a6b48' : '#7a8096', k * .48, .43, 0, [.03, .2, .42])])]);
    this.load = { wood: [], stone: [], rail: [] }; for (let i = 0; i < 6; i++) for (const k of ['wood', 'stone', 'rail']) { const m = new THREE.Mesh(k === 'wood' ? part(P.cyl, '#b98257', 0, 0, 0, [.045, .34, .045], [1.57, 0, 0]) : k === 'stone' ? part(P.rough, '#a5abc0', 0, 0, 0, .075) : railBundle(.62), this.vmat); m.position.set(k === 'rail' ? 0 : (k === 'wood' ? .37 : -.37) + (i % 2 ? .05 : -.05), k === 'rail' ? .96 + i * .085 : .4 + Math.floor(i / 2) * .085, k === 'stone' ? (i % 3 - 1) * .11 : k === 'rail' ? 0 : 0); if (k === 'rail') { m.position.set(-.02, .36 + i * .07, -.37); } f.add(m); this.load[k].push(m); }
    // the Sun, tucked into a little bed
    const s = this.sunCar = car([...bed('#4a4f8c'), part(P.box, '#f7e6c8', 0, .4, 0, [.9, .14, .56]), part(P.box, '#7d5438', -.47, .55, 0, [.06, .5, .6]), part(P.box, '#7d5438', .47, .42, 0, [.06, .26, .6]), part(P.ball, '#fffaf0', -.3, .5, 0, [.14, .09, .24]), part(P.ball, '#6fa8c9', .18, .5, 0, [.3, .13, .31])]);
    this.sunBall = new THREE.Group; const ball = new THREE.Mesh(new THREE.SphereGeometry(.36, 26, 18), this.sunMat = new THREE.MeshBasicMaterial({ color: '#ffc04a' })); this.sunBall.add(ball); this.rays = new THREE.Group; for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(P.cone, this.rayMat ||= new THREE.MeshBasicMaterial({ color: '#ffdc7a' })); const a = i / 10 * 6.283; r.position.set(Math.cos(a) * .47, Math.sin(a) * .47, 0); r.rotation.z = a - 1.57; r.scale.set(.07, .16, .03); this.rays.add(r); } this.sunBall.add(this.rays);
    const fc = this.faceC = document.createElement('canvas'); fc.width = fc.height = 128; this.faceT = new THREE.CanvasTexture(fc); this.face = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: this.faceT, transparent: true, depthWrite: false })); this.face.position.z = .37; this.sunBall.add(this.face); this.sunBall.position.y = .86; s.add(this.sunBall); this.sunGlow = this.glow(3.4, .75); this.sunGlow.position.y = .86; s.add(this.sunGlow); this.mood = '';
    const X = {
      magnet: () => [part(P.cyl, '#4b5878', 0, .42, 0, [.12, .2, .12]), part(P.ring, '#e24b4b', 0, .85, 0, [.27, .27, .9]), part(P.box, '#eef2f8', -.24, 1.12, 0, [.14, .12, .16]), part(P.box, '#eef2f8', .24, 1.12, 0, [.14, .12, .16])],
      saw: () => [part(P.ball, '#9a6442', 0, .58, 0, [.38, .29, .28]), part(P.ball, '#9a6442', .3, .74, 0, [.2, .19, .2]), part(P.box, '#fffaf0', .5, .64, 0, [.05, .14, .12]), part(P.box, '#5f3d2c', -.5, .5, 0, [.34, .07, .3], [0, 0, .3]), part(P.ball, '#241f33', .43, .82, .1, .035), part(P.ball, '#241f33', .43, .82, -.1, .035)],
      drill: () => [part(P.ball, '#3f64b0', -.1, .6, 0, [.24, .32, .22]), part(P.ball, '#fff4e0', .02, .92, 0, .18), part(P.cone, '#d9e2ee', .33, .92, 0, [.07, .44, .07], [0, 0, -1.57]), part(P.cone, '#e24b4b', -.06, 1.16, 0, [.1, .24, .06], [0, 0, .5]), part(P.ball, '#241f33', .12, .98, .14, .035), part(P.ball, '#241f33', .12, .98, -.14, .035)],
      sling: () => [part(P.box, '#5a8f7b', 0, .4, 0, [.6, .14, .4]), part(P.box, '#b98a5a', .1, .68, .2, [.07, .6, .07], [0, 0, -.5]), part(P.box, '#b98a5a', .1, .68, -.2, [.07, .6, .07], [0, 0, -.5]), part(P.box, '#ff6b4a', .24, .94, 0, [.06, .06, .5]), part(P.box, '#e2c078', -.15, .55, 0, [.7, .06, .26], [0, 0, .35])],
      icecream: () => [part(P.box, '#ffd9e4', 0, .52, 0, [.8, .4, .5]), ...[-.24, 0, .24].map((x, i) => part(P.ball, ['#ff9fb8', '#fff4d8', '#9fe0c8'][i], x, .77, 0, .13)), part(P.cyl, '#fffaf0', 0, 1.0, 0, [.02, .5, .02]), part(P.cone, '#ff6f91', 0, 1.32, 0, [.52, .2, .42])],
      green: () => [part(P.box, '#6b4a35', 0, .4, 0, [.86, .16, .48]), ...[-.26, 0, .26].flatMap((x, i) => [part(P.cyl, '#5da35c', x, .6, 0, [.025, .3, .025]), part(P.ball, '#8bdc7a', x, .78 + (i % 2) * .1, 0, .12)]), ...[-.42, .42].map(x => part(P.box, '#d8f3ee', x, .75, 0, [.03, .6, .03])), part(P.box, '#d8f3ee', 0, 1.06, 0, [.9, .03, .5])],
      hen: () => [part(P.box, '#c96f4a', -.15, .55, 0, [.5, .44, .46]), part(P.cone, '#fff0d2', -.15, .9, 0, [.42, .28, .4], [0, .78, 0]), part(P.ball, '#fff8ea', .28, .5, 0, [.16, .14, .13]), part(P.ball, '#fff8ea', .38, .66, 0, .08), part(P.cone, '#ff9d3c', .48, .65, 0, [.03, .08, .03], [0, 0, -1.57]), part(P.ball, '#e24b4b', .38, .75, 0, .04)],
      juke: () => [part(P.box, '#8c4fc4', 0, .6, 0, [.62, .56, .4]), part(P.cyl, '#8c4fc4', 0, .88, 0, [.31, .4, .31], [1.57, 0, 0]), part(P.ring, '#ffcf4d', 0, .86, .2, [.22, .22, .5]), part(P.ring, '#3fc1c9', 0, .5, .2, [.13, .13, .5]), part(P.ring, '#ffcf4d', 0, .86, -.2, [.22, .22, .5])],
      scare: () => [part(P.cyl, '#8a5f45', 0, .75, 0, [.035, .9, .035]), part(P.cyl, '#8a5f45', 0, .88, 0, [.03, .8, .03], [1.57, 0, 0]), part(P.cone, '#5b8def', 0, .72, 0, [.26, .42, .2]), part(P.ball, '#f2c879', 0, 1.14, 0, .16), part(P.cone, '#c99445', 0, 1.36, 0, [.24, .26, .24])],
      cannon: () => [part(P.ball, '#3f7f5a', -.08, .5, 0, [.3, .22, .26]), part(P.cyl, '#5fae7a', .18, .72, 0, [.12, .62, .12], [0, 0, -1.05]), part(P.ring, '#d8f07a', .42, .86, 0, [.13, .13, .5], [0, 1.57, 0]), ...[-.16, 0, .16].map(z => part(P.ball, '#b8f07a', -.38, .42, z, .09))],
      goose: () => [part(P.ball, '#f6f0df', -.05, .52, 0, [.32, .24, .24]), part(P.tap, '#f6f0df', .2, .85, 0, [.09, .56, .09]), part(P.ball, '#f6f0df', .24, 1.16, 0, .13), part(P.cone, '#ff9d3c', .42, 1.14, 0, [.06, .18, .06], [0, 0, -1.57]), part(P.ball, '#1d1830', .3, 1.2, .1, .025), part(P.ball, '#1d1830', .3, 1.2, -.1, .025), part(P.dome, '#2f4f8f', .22, 1.24, 0, [.13, .12, .13])],
      crane: () => [part(P.box, '#ffbe45', -.2, .5, 0, [.36, .36, .4]), part(P.box, '#2b2440', .06, .95, 0, [.08, .95, .08], [0, 0, -.5]), part(P.box, '#2b2440', .42, 1.3, 0, [.42, .07, .07]), part(P.cyl, '#c9d2de', .6, 1.08, 0, [.015, .4, .015]), part(P.cone, '#c9d2de', .6, .86, 0, [.12, .14, .12])],
    }, K = { cannon: '#2f5f48', goose: '#5b8def', crane: '#8a6a3a', magnet: '#38476e', saw: '#6e8f4e', drill: '#4d6b8f', sling: '#39584d', icecream: '#ff9fb8', green: '#4f8a66', hen: '#b98a4a', juke: '#3a2a66', scare: '#a8763c' };
    for (const k in cars) if (CARS[k].car) { const o = car([...bed(K[k]), ...X[k]()]); o.userData.k = k; }
  }
  drawFace(mood) {
    if (mood === this.mood) return; this.mood = mood; const g = this.faceC.getContext('2d'); g.clearRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#7a3412'; g.lineWidth = 7; g.lineCap = 'round'; const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    if (mood === 'sleep') { arc(38, 52, 11, .3, 2.84); arc(90, 52, 11, .3, 2.84); dot(64, 82, 6); }
    else if (mood === 'happy') { arc(38, 58, 11, 3.4, 6.0); arc(90, 58, 11, 3.4, 6.0); arc(64, 72, 17, .3, 2.84); }
    else if (mood === 'worry') { dot(38, 54, 8); dot(90, 54, 8); arc(64, 96, 13, 3.6, 5.8); }
    else { g.beginPath(); g.moveTo(24, 36); g.lineTo(48, 48); g.moveTo(104, 36); g.lineTo(80, 48); g.stroke(); dot(38, 58, 8); dot(90, 58, 8); g.beginPath(); g.ellipse(64, 90, 17, 12, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,110,80,.5)'; dot(22, 76, 10); dot(106, 76, 10); this.faceT.needsUpdate = true;
  }
  makeGhosts() { this.ghosts = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.36, .47, 6), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m; }); this.target = new THREE.Mesh(new THREE.RingGeometry(.4, .5, 6), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .9, depthWrite: false })); this.target.rotation.x = -Math.PI / 2; this.target.visible = false; this.scene.add(this.target); }
  makeFlies() { const n = 70, g = new THREE.BufferGeometry, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = Math.random() * 26; a[i * 3 + 1] = .4 + Math.random() * 2; a[i * 3 + 2] = Math.random() * 12 - 1; } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.flies = new THREE.Points(g, new THREE.PointsMaterial({ map: this.glowTex, size: .22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe9a8' })); this.flies.frustumCulled = false; this.scene.add(this.flies); }
  // particles: one instanced pool
  makeSparks() { this.pool = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: .12 }), 240); this.pool.frustumCulled = false; this.pool.count = 0; this.scene.add(this.pool); this.bits = []; }
  burst(x, y, z, colors, n = 10, v = 2.4, size = .08, up = 2.6) { if (!this.q) n = Math.ceil(n / 2); for (let i = 0; i < n && this.bits.length < 240; i++) { const a = Math.random() * 6.28, s = Math.random() * v; this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: up * (.4 + Math.random() * .8), vz: Math.sin(a) * s, l: .5 + Math.random() * .4, s: size * (.6 + Math.random() * .8), c: colors[i % colors.length] }); } }
  fly(kind, a, b) { const m = new THREE.Mesh(this.items[kind].geometry, this.vmat); this.scene.add(m); this.fx.push({ m, a, b, t: 0 }); }

  ring(x, z, t, r, color = '#ff5a3a', ball) { const m = new THREE.Mesh(new THREE.RingGeometry(r * .72, r, 24), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .1, z); this.scene.add(m); let b = null; if (ball) { b = new THREE.Mesh(P.rough, toon(ball)); b.scale.setScalar(.35); b.position.set(x, t * 7, z); b.castShadow = true; this.scene.add(b); } (this.aim ||= []).push({ r: m, m: b, t }); }
  charFor(id, look) { const key = JSON.stringify(look); let c = this.chars.get(id); if (!c || c.key !== key) { if (c) this.scene.remove(c.g); const g = buildCharacter(look); this.scene.add(g); c = { g, key, held: '' }; this.chars.set(id, c); } return c; }

  // f: everything the frame needs, prepared by the game client
  frame(dt, f) {
    const w = this.w; if (!w) return; const now = performance.now() / 1000;
    if (this.dirty) this.rebuild(); if (this.trackDirty) this.rebuildTrack();
    const key = JSON.stringify(f.cars); if (key !== this.carKey) this.makeTrain(f.cars);
    for (const [i, t] of this.shake) { const n = t - dt * 3.5, sl = this.slot.get(i), m = this.props[w.t[i]]; if (sl !== undefined && m) { m.setMatrixAt(sl, this.propM(i, Math.max(0, n))); m.instanceMatrix.needsUpdate = true; } if (n <= 0) this.shake.delete(i); else this.shake.set(i, n); }
    this.waterM.position.y = Math.sin(now * 1.4) * .025; if (w.biome === 'ember') { const ph = f.tm % 7; this.props[T.VENT].position.y = ph > 5.6 ? Math.sin(now * 50) * .03 : 0; if (ph > 5.6 && Math.random() < .5) { const v = w.t.map((t, i) => t === T.VENT ? i : -1).filter(i => i >= 0), i = v[Math.floor(Math.random() * v.length)]; if (i !== undefined) this.burst(hx(w, i), .3, hz(w, i), ['#ffb45a', '#ff7a3a'], 2, .5, .06, 2); } }
    // train
    this.cars.forEach((c, k) => { const p = carAt(w, f.s, k); c.rotation.order = 'YZX'; c.rotation.z = Math.atan(p.up || 0); c.position.set(p.x, .06 + p.y + (f.v > .02 ? Math.abs(Math.sin(now * (6 + f.v * 6) + k * 1.3)) * .022 : 0), p.z); c.rotation.y = -p.a; if (f.st) c.position.x += Math.sin(now * 70 + k) * .012; });
    if (f.v > .02 && Math.random() < dt * 5) { const p = carAt(w, f.s, 0); this.burst(p.x + .28 * Math.cos(p.a), 1.25 + p.y, p.z, ['#e8e4f2', '#cfc9e0'], 1, .3, .13, 1.6); }
    if (f.st) { const p = carAt(w, f.s, 0); this.burst(p.x, .12, p.z + (Math.random() < .5 ? .3 : -.3), ['#ffe08a', '#ff8a3c'], 2, 2, .045, 1.8); }
    for (const k of ['wood', 'stone', 'rail']) this.load[k].forEach((m, i) => m.visible = i < Math.ceil(f.forge[k] * (k === 'rail' ? 1 : 6 / f.hop)));
    const sp = carAt(w, f.s, 2), mad = f.water <= 0; this.drawFace(f.mood || (mad ? 'mad' : f.water < 30 ? 'worry' : f.water > 75 ? 'sleep' : 'happy')); this.sunBall.rotation.y = this.sunCar.rotation.y * -1; this.sunBall.rotation.x = -.5; this.sunBall.position.x = mad ? Math.sin(now * 40) * .04 : 0; this.sunBall.scale.setScalar((mad ? 1.22 : 1) + Math.sin(now * (mad ? 12 : 1.6)) * .025); this.rays.rotation.z = now * (mad ? 3 : .3); this.sunMat.color.set('#ffc04a').lerp(C.set('#ff4e2a'), Math.max(0, 1 - f.water / 45) * .8);
    this.sunL.position.set(sp.x, 2.1 + sp.y, sp.z + .4); this.sunL.intensity = (mad ? 26 : 15) + Math.sin(now * 3) * .7; this.sunL.color.set(mad ? '#ff7a45' : '#ffc78a');
    // sky slowly turns to morning over the trip
    const env = BIOMES[w.biome].env, day = env ? 0 : f.n > TRIP ? Math.abs(Math.cos((f.n - TRIP) * .5)) * .8 : f.n / TRIP, dark = env === 'cave' ? .5 : w.biome === 'trench' ? .6 : w.biome === 'hush' ? .75 : env === 'sky' ? 1.35 : 1, fog = (f.fog ? .32 : 1) * dark; C.copy(this.baseSky).lerp(new THREE.Color('#e88a6a'), day * day * .75); this.scene.background = (this.scene.background || new THREE.Color).copy(C); this.scene.fog.color.copy(C); this.scene.fog.near = f.fog ? 13 : env === 'sea' ? 11 : 20; this.scene.fog.far = f.fog ? 24 : env === 'sea' ? 27 : 42; if (env === 'sea' && Math.random() < dt * 9) this.bits.length < 200 && this.bits.push({ x: this.look.x + Math.random() * 18 - 9, y: .1, z: Math.random() * 9, vx: 0, vy: 1.6, vz: 0, l: 1.9, s: .05 + Math.random() * .05, c: '#d8f8ff', up: 1 }); this.hemi.intensity = (1.5 + day * .9) * fog; this.moon.intensity = (1.5 + day * .8) * fog; this.moon.color.set(env === 'sea' ? '#8fe0ff' : env === 'cave' ? '#b9a8ff' : '#cfdcff').lerp(C.set('#ffd0a0'), day);
    // next rail spots
    const spots = f.me?.k === 'rail' ? nextSpots(w) : []; this.ghosts.forEach((g, i) => { g.visible = spots[i] !== undefined; if (g.visible) { g.position.set(hx(w, spots[i]), .07 + ht(w, spots[i]), hz(w, spots[i])); g.material.opacity = f.act?.i === spots[i] ? 1 : .3 + Math.sin(now * 5) * .12; g.scale.setScalar(f.act?.i === spots[i] ? 1.12 : .9); } });
    const ti = f.act && f.act.a !== 'lay' && f.act.i !== undefined ? f.act.i : f.gather; this.target.visible = ti !== undefined && ti !== null; if (this.target.visible) { this.target.position.set(hx(w, ti), .08 + Math.max(0, ht(w, ti)), hz(w, ti)); this.target.rotation.z = now; }
    // people
    const seen = new Set; for (const p of f.players) {
      seen.add(p.id); const c = this.charFor(p.id, p.look), g = c.g; let y = p.y || 0; if (!y) for (let k = 0; k < this.cars.length; k++) { const q = this.cars[k].position; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < .62) y = Math.max(y, .95 * Math.min(1, (.62 - d) * 6) + this.cars[k].position.y); } const under = Math.max(0, ht(w, hexAt(w, p.x, p.z))); y = p.y ? y + under : Math.max(y, under);
      c.y = (c.y || 0) + (y - (c.y || 0)) * (p.y ? 1 : 1 - Math.exp(-dt * 14)); g.position.set(p.x, c.y, p.z); g.rotation.y = Math.PI / 2 - p.a; g.scale.setScalar(1.12);
      animateCharacter(g, { moving: p.mv, swinging: p.swing, stunned: p.stun, carrying: !!p.k && p.k !== 'axe' && p.k !== 'pick', dancing: p.dance, tool: p.swing > 0 ? p.swingTool : p.tool }, dt);
      const held = p.k ? p.k + p.n : ''; if (held !== c.held) { c.held = held; const h = g.userData.carry; h.clear(); if (p.k && p.k !== 'axe' && p.k !== 'pick') for (let j = 0; j < Math.min(p.n, 8); j++) { const m = new THREE.Mesh(this.items[p.k].geometry, this.vmat); m.matrixAutoUpdate = false; m.matrix.copy(stackM(p.k, j, 0, -.05, 0, true)); m.castShadow = true; h.add(m); } }
      if (p.mv && this.q && Math.random() < dt * 5) this.burst(p.x, .05, p.z, ['#e8dcc8'], 1, .4, .05, .7);
    }
    for (const [id, c] of this.chars) if (!seen.has(id)) { this.scene.remove(c.g); this.chars.delete(id); }
    this.aim = (this.aim || []).filter(a => { a.t -= dt; a.r.material.opacity = .4 + Math.sin(now * 20) * .25; if (a.m) a.m.position.y = Math.max(0, a.t) * 7; if (a.t > 0) return true; this.scene.remove(a.r); if (a.m) this.scene.remove(a.m); return false; });
    const us = new Set; for (const u of f.puffs) { us.add(u.id); let m = this.puffs.get(u.id); if (!m) { m = new THREE.Mesh(merge(mobParts(u.type, part, P)), this.vmat); m.castShadow = true; this.scene.add(m); m.position.set(u.x, 0, u.z); this.puffs.set(u.id, m); } const dx = u.x - m.position.x, dz = u.z - m.position.z; if (Math.hypot(dx, dz) > .01) { const want = Math.atan2(dx, dz), da = Math.atan2(Math.sin(want - m.rotation.y), Math.cos(want - m.rotation.y)); m.rotation.y += da * Math.min(1, dt * 9); }
      const fl = ['bat', 'blot', 'glint', 'hush', 'boss'].includes(u.type), far = Math.hypot(dx, dz) > 4 ? 1 : Math.min(1, dt * 14), base = Math.max(0, ht(w, Math.max(0, hexAt(w, u.x, u.z)))) + (u.type === 'boss' && u.land ? .4 : u.type === 'boss' ? 1.4 : 0);
      m.position.set(m.position.x + dx * far, base + (fl ? .12 + Math.sin(now * 4 + u.id) * .12 : Math.abs(Math.sin(now * 9 + u.id)) * .13), m.position.z + dz * far); const flap = fl ? 1 + Math.sin(now * (u.type === 'boss' ? 9 : 16)) * .13 : 1, big = (u.type === 'boss' ? 1.15 : 1.18) * (u.hit ? 1.25 : 1); m.scale.set(big * flap, big / flap, big);
      if (u.k && !m.userData.k) { m.userData.k = u.k; const it = this.items[u.k]; if (it) { const c = new THREE.Mesh(it.geometry, this.vmat); c.position.y = 1.05; m.add(c); } else if (u.k.startsWith('car:')) { const c = this.cars[1].children[0].clone(); c.scale.setScalar(.8); c.position.z = -.9; m.add(c); } } }
    for (const [id, m] of this.puffs) if (!us.has(id)) { this.scene.remove(m); m.geometry.dispose(); this.puffs.delete(id); }
    // flying loot and sparks
    this.fx = this.fx.filter(o => { o.t += dt / .38; const k = Math.min(1, o.t); o.m.position.set(o.a[0] + (o.b[0] - o.a[0]) * k, .5 + Math.sin(k * 3.14) * 1.2, o.a[1] + (o.b[1] - o.a[1]) * k); o.m.rotation.y += dt * 12; if (k < 1) return true; this.scene.remove(o.m); return false; });
    let n = 0; this.bits = this.bits.filter(b => { b.l -= dt; if (b.l <= 0) return false; if (!b.up) b.vy -= 6 * dt; b.x += b.vx * dt; b.y = Math.max(.03, b.y + b.vy * dt); b.z += b.vz * dt; this.pool.setMatrixAt(n, mtx(b.x, b.y, b.z, b.l * 9, b.s * Math.min(1, b.l * 3))); this.pool.setColorAt(n++, C.set(b.c)); return true; }); this.pool.count = n; this.pool.instanceMatrix.needsUpdate = true; if (this.pool.instanceColor) this.pool.instanceColor.needsUpdate = true;
    // camera: close to you, but always keeping the end of the track in mind
    const me = f.me || { x: 5, z: 4.3 }, fr = f.focus || { x: me.x * .72 + (f.lead ?? me.x) * .28, z: me.z * .45 + 4.33 * .55 }; const k = 1 - Math.exp(-dt * 5); this.look.x += (fr.x - this.look.x) * k; this.look.z += (fr.z - this.look.z) * k; this.bump = Math.max(0, this.bump - dt * 1.8);
    const tall = Math.max(1, 1.35 / this.cam.aspect), d = (f.zoom || 1) * (this.cam.aspect < 1 ? 13.5 * Math.min(1.35, tall * .72) : 13.2), sh = f.noShake ? 0 : this.bump * .16;
    this.cam.position.set(this.look.x + Math.sin(now * 53) * sh, d * .8, this.look.z + d * .62 + Math.cos(now * 47) * sh); this.cam.lookAt(this.look.x, 0, this.look.z - .1);
    this.moon.position.set(this.look.x - 6, 14, this.look.z + 5); this.moon.target.position.set(this.look.x, 0, this.look.z); this.flies.position.set(Math.round(this.look.x / 26) * 0 + this.look.x - 13 + Math.sin(now * .3) * .8, Math.sin(now * .6) * .2, Math.cos(now * .25) * .6);
    this.r.render(this.scene, this.cam);
  }
  project(x, y, z) { V.set(x, y, z).project(this.cam); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, off: V.x < -.97 || V.x > .97 || V.y < -.97 || V.y > .97 }; }
}
function railBundle(k = 1) { return merge([part(P.box, '#7d5438', -.14 * k, 0, 0, [.07 * k, .05, .4 * k]), part(P.box, '#7d5438', .14 * k, 0, 0, [.07 * k, .05, .4 * k]), part(P.box, '#e2c078', 0, .035, -.12 * k, [.46 * k, .04, .045]), part(P.box, '#e2c078', 0, .035, .12 * k, [.46 * k, .04, .045])]); }
function stackM(k, j, x, y, z, held) { if (k === 'rail') return mtx(x, y + .06 + j * .085, z, 0); if (k === 'wood') { const lay = Math.floor(j / 2); return mtx(x + (lay % 2 ? (j % 2 ? .09 : -.09) : 0), y + .09 + lay * .15, z + (lay % 2 ? 0 : (j % 2 ? .09 : -.09)), lay % 2 ? 1.57 : 0, held ? .85 : 1); } if (['axe', 'pick', 'bucket', 'bucketful', 'bomb'].includes(k)) return mtx(x + j * .16, y, z, held ? 0 : .6); const l = Math.floor(j / 3), a = j * 2.09 + l; return mtx(x + Math.cos(a) * .13, y + .09 + l * .17, z + Math.sin(a) * .13, a, held ? .85 : 1); }

// Character portraits for menus, drawn with their own small canvas.
export class Portrait {
  constructor(canvas) { this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); this.scene = new THREE.Scene; this.cam = new THREE.PerspectiveCamera(28, 1, .1, 20); this.cam.position.set(0, .95, 3.05); this.cam.lookAt(0, .64, 0); const l = new THREE.DirectionalLight('#fff', 2.2); l.position.set(2, 3, 4); this.scene.add(new THREE.HemisphereLight('#fff', '#8a7aa8', 1.7), l); this.a = 0; }
  set(look) { if (this.g) this.scene.remove(this.g); this.g = buildCharacter(look); this.scene.add(this.g); }
  draw(dt, dancing, a) { const s = this.r.domElement.clientWidth || 96; if (this.s !== s) { this.s = s; this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.setSize(s, this.r.domElement.clientHeight || s, false); this.cam.aspect = s / (this.r.domElement.clientHeight || s); this.cam.updateProjectionMatrix(); } this.g.rotation.y = a ?? (this.a += dt * .7); animateCharacter(this.g, { moving: false, tool: null, dancing }, dt); this.r.render(this.scene, this.cam); }
  shot(look, px = 88) { this.r.setPixelRatio(1); this.r.setSize(px, px, false); this.cam.aspect = 1; this.cam.updateProjectionMatrix(); this.s = 0; this.set(look); this.g.rotation.y = .35; animateCharacter(this.g, { moving: false, tool: null }, 0); this.g.userData.eyes.scale.y = 1; this.r.render(this.scene, this.cam); return this.r.domElement.toDataURL(); }
}
