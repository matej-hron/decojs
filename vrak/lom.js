// Lokalita Zatopený lom: jáma s etážemi, příjezdová cesta, autobus, auto, plošina a sladkovodní ryby.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, mg, smooth, box, cyl, tube, lathe, loft, lerp, sat, ss, rod, fin, tex, tile, plate, branch, inst, rocks, body, school, swim, makeItems, SHIP, LINE } from './svet.js';
const { sin, cos, PI, abs, hypot, min, max } = Math;

// ---------- tvar jámy ----------
export function groundL(x, z) {
  const e = hypot(x / 44, z / 32) + (fbm(x * .07 + 10, z * .07 + 30, 3) - .44) * .22 + (fbm(x * .4 + 60, z * .4 + 60, 2) - .37) * .05;
  let h = -17.7 + ss(.60, .66, e) * 5.8 + ss(.76, .81, e) * 5.6 + ss(.90, .95, e) * 4 + ss(.98, 1.08, e) * 12;
  h += (fbm(x * .16 + 5, z * .16 + 5, 3) - .44) * 1.3 + (fbm(x * .8, z * .8, 2) - .37) * .28 - .9 * Math.exp(-((x + 21) ** 2 + (z + 6) ** 2) / 40);
  const q = abs(z - 12 - 2 * sin(x * .07)), m = (1 - ss(2.6, 5.4, q)) * ss(2, 7, x); // příjezdová cesta
  return lerp(h, lerp(-17.7, 2.2, sat((x - 5) / 37)) + (fbm(x * .5, z * .5, 2) - .37) * .3, m);
}
const cesta = x => 12 + 2 * sin(x * .07);
// místo na etáži v dané hloubce ve směru úhlu a
const etaz = (a, d) => { const R = []; for (let r = 4; r < 60; r += .25) if (abs(groundL(cos(a) * r, sin(a) * r) + d) < .8) R.push(r); const r = R[R.length >> 1] ?? 20; return V3(cos(a) * r, groundL(cos(a) * r, sin(a) * r), sin(a) * r); };

function dno(scene) {
  const g = new THREE.PlaneGeometry(124, 100, LOW ? 150 : 210, LOW ? 120 : 170).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = groundL(x, z); p.setY(i, y); uv.setXY(i, (x + y * .8) * .22, (z + y * .8) * .22); }
  g.computeVertexNormals(); const n = g.attributes.normal, mud = new THREE.Color(0x8f8562), mud2 = new THREE.Color(0x5f5a3c), rock = new THREE.Color(0x9a978a), dark = new THREE.Color(0x5a5c50), alg = new THREE.Color(0x6a7f35);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), f = fbm(x * .3 + 9, z * .3 + 9), st = ss(.9, .66, n.getY(i)), pas = .5 + .5 * sin(y * 5.5 + f * 3);
    c.copy(mud).lerp(mud2, sat(f * 1.7 - .4)).lerp(alg, ss(-9, -3, y) * sat(f * 1.6 - .2) * .8).lerp(dark.clone().lerp(rock, pas * .8), st); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const t = tex(256, (u, v) => { const a = tile((x, y) => fbm(x * 8 + 4, y * 8 + 4, 5), u, v), b = tile((x, y) => fbm(x * 30 + 4, y * 30 + 7, 3), u, v), k = .5 + a * .75 - b * .25; return [k, k, k * .96]; }, 1);
  const m = new THREE.Mesh(g, mat({ vertexColors: true, map: t, bumpMap: t, bumpScale: 3.4, roughness: .97 })); m.receiveShadow = true; scene.add(m);
}

// ---------- předměty z lidských rukou ----------
const RED = 0xa83226, CRM = 0xd9cfb0, RST = 0x6e4426, DK = 0x24262a;
function autobus() { // osa x je podélná, dno na y = 0
  const W = 1.25, L = 5.1, side = (z, dv) => plate(-L, L, .55, 2.95, [...[-4.7, -3.2, -1.7, -.2, 1.3, 2.8].map(x => [x, x + 1.3, 1.55, 2.5]).filter(h => !dv.some(d => h[0] < d[1] && h[1] > d[0])), ...dv], (s, t) => [s, t, z * (1 - .06 * ss(2.4, 3, t))], .6);
  const front = (x, h) => plate(-W, W, .55, 2.95, h, (s, t) => [x + (x > 0 ? 1 : -1) * (.22 * (1 - (s / W) ** 2) - .12 * ss(1.4, 3, t)), t, s * (1 - .06 * ss(2.4, 3, t))], .5);
  const roof = plate(-L, L, -W, W, [], (s, t) => [s, 2.95 + .2 * (1 - (t / W) ** 2), t * .94], .5), floor = plate(-L, L, -W, W, [], (s, t) => [s, .55, t], 1);
  const hull = [[side(-W, []), null, 0xffffff], [side(W, [[3.5, 4.6, .7, 2.6], [-1.7, -.4, .7, 2.6]]), null, 0xffffff], [front(L, [[-1.05, 1.05, 1.45, 2.55]]), null, 0xffffff], [front(-L, [[-.8, .8, 1.35, 2.5]]), null, 0xffffff], [roof, null, 0xffffff], [floor, null, 0x6a5a48]];
  const det = []; for (const x of [-3.1, 3]) for (const z of [-1, 1]) det.push([cyl(.5, .5, .3, 18), M4([x, .42, z], [PI / 2, 0, 0]), DK], [cyl(.24, .24, .32, 10), M4([x, .42, z], [PI / 2, 0, 0]), 0x8a8a80]);
  for (let i = 0; i < 7; i++) for (const z of [-.78, .78]) { const x = -4.2 + i * 1.05; if (z > 0 && (i === 3 || i === 4)) continue; det.push([box(.5, .1, .78), M4([x, 1, z]), 0x4a2f24], [box(.09, .62, .78), M4([x - .24, 1.3, z], [0, 0, .12]), 0x4a2f24], [box(.08, .45, .6), M4([x, .77, z]), 0x55584f]); }
  for (const z of [-.5, .5]) det.push([rod([-4.8, 2.72, z], [4.6, 2.72, z], .02), null, 0xa8a89a]); for (const x of [-1.8, -.3, 3.4]) det.push([rod([x, .55, .6], [x, 3, .6], .02), null, 0xa8a89a]);
  for (const z of [-.95, .95]) det.push([cyl(.13, .13, .08, 14), M4([L + .13, 1, z], [0, 0, PI / 2]), 0xd8d4bc], [box(.06, .16, .2), M4([-L - .12, 1, z]), 0x9a2a1a]);
  det.push([box(.12, .2, 2.3), M4([L + .2, .62, 0]), 0x8a8a80], [box(.5, .5, 2.1), M4([4.6, .95, 0]), DK], [rod([4.35, 1.15, -.6], [4.1, 1.5, -.6], .025), null, DK]);
  return { hull, det };
}
function auto(c1 = 0xc79a2e, dod) { // sedan, nebo dodávka; délka 4 m podél x
  const S = (pts, w, bev) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, steps: 1 }).translate(0, 0, -(w - 2 * bev) / 2); };
  const b = dod ? S([[-1.95, .35], [1.85, .35], [1.98, .6], [1.95, 1.05], [1.6, 1.15], [1.15, 1.82], [-1.9, 1.86], [-2, .7]], 1.6, .08) : S([[-1.95, .35], [1.9, .35], [1.98, .6], [1.92, .82], [.85, .92], [-1.1, .94], [-1.95, .88], [-2, .6]], 1.55, .07), k = S([[-1.25, .92], [.95, .92], [.45, 1.34], [-.8, 1.36]], 1.4, .06), w = dod ? S([[.3, 1.18], [1.42, 1.18], [1.08, 1.7], [.3, 1.7]], 1.625, .02) : S([[-1.05, .97], [.72, .97], [.36, 1.28], [-.7, 1.29]], 1.425, .02), o = dod ? [[b, null, c1]] : [[b, null, c1], [k, null, new THREE.Color(c1).multiplyScalar(.9)]], d = [[w, null, 0x10161a], dod ? [box(.6, .1, 1.35), M4([1.4, 1.5, 0], [0, 0, -.98]), 0x10161a] : [box(.6, .26, 1.2), M4([.78, 1.13, 0], [0, 0, -.72]), 0x10161a]];
  for (const x of [-1.25, 1.25]) for (const z of [-.7, .7]) d.push([cyl(.29, .29, .18, 16), M4([x, .3, z], [PI / 2, 0, 0]), DK], [cyl(.15, .15, .2, 10), M4([x, .3, z], [PI / 2, 0, 0]), 0x8f8f86]);
  for (const z of [-.55, .55]) d.push([cyl(.1, .1, .06, 12), M4([1.99, .66, z], [0, 0, PI / 2]), 0xdcd8c0], [box(.05, .12, .24), M4([-2.02, .7, z]), 0x9a2a1a]); d.push([box(.08, .1, 1.6), M4([2.04, .46, 0]), 0x9a9a90], [box(.08, .1, 1.6), M4([-2.05, .46, 0]), 0x9a9a90]);
  return { o, d };
}

function vrtulnik() { // záchranářský vrtulník, příď k +x, dá se proplavat dveřmi i přídí
  const kor = s => { const q = ss(1.7, 3.5, s), z = ss(-1.7, -3.1, s); return [1.32 * (1 - .52 * q * q) * (1 - .72 * z), 1.18 * (1 - .5 * q * q) * (1 - .72 * z), 1.5 - .3 * q + .72 * z]; };
  const sup = (c, p) => Math.sign(c) * Math.abs(c) ** p, sh = plate(-3.1, 3.5, -PI, PI, [[-.9, .75, .82, 2.15], [-.9, .75, -2.15, -.82], [1.95, 3.5, -1.62, 1.62], [1.05, 1.65, .85, 1.55], [1.05, 1.65, -1.55, -.85], [-1.7, -1.15, .9, 1.45], [-1.7, -1.15, -1.45, -.9]], (s, t) => { const [w, h, y] = kor(s); return [s, y + h * sup(cos(t), .72), w * sup(sin(t), .72)]; }, .28);
  const hull = [[sh, null, 0xffffff], [plate(-2.6, 2.6, -.8, .8, [], (s, t) => [s, .5, t], 1), null, 0x6a6a60]], it = [], O = 0xd0502a, G = 0x4a4c48;
  hull.push([cyl(.17, .36, 6.6, 14), M4([-6.2, 2.42, 0], [0, 0, PI / 2 - .05]), 0xffffff], [box(.9, 1.7, .1), M4([-9.7, 3.2, 0], [0, 0, .5]), O], [loft([[-1.6, .3, .2], [-1.2, .55, .34], [.6, .6, .38], [1.3, .35, .2]], 14), M4([-.5, 3.04, 0], [0, -PI / 2, 0]), O]);
  it.push([cyl(.09, .12, .7, 10), M4([-.4, 3.45, 0]), G], [cyl(.24, .24, .14, 14), M4([-.4, 3.8, 0]), G]); for (const [a, l, d] of [[.35, 5.4, .1], [2.5, 5.4, .13], [4.55, 2.4, .2]]) it.push([box(l, .035, .26).translate(l / 2, 0, 0), M4([-.4, 3.82, 0], [0, a, -d]), G]); it.push([box(2.9, .035, .26), M4([1.5, -.02, 4.6], [.05, .9, .03]), G]); // zlomený list leží na dně
  for (const a of [.3, .3 + PI / 2]) it.push([box(1.5, .14, .025), M4([-9.9, 3.75, .16], [0, 0, a]), G]); it.push([box(.5, .04, 1.9), M4([-8.6, 2.7, 0]), O]);
  for (const [x, z] of [[2.1, 0], [-1.3, 1.45], [-1.3, -1.45]]) it.push([cyl(.27, .27, .2, 16), M4([x, .26, z], [PI / 2, 0, 0]), DK], [rod([x, .3, z * .95], [x, .8, z * .6], .05), null, G]);
  for (const x of [.5, 1.4]) it.push([box(.45, .1, .5), M4([x + .3, .85, x > 1 ? .5 : -.62]), DK], [box(.08, .6, .5), M4([x + .06, 1.15, x > 1 ? .5 : -.62], [0, 0, .12]), DK]); it.push([box(.35, .45, 1.1), M4([2.55, .95, 0]), DK]);
  return { hull, it };
}

const BUS = [-9, -5], VRT = [14, -2], VOZ = etaz(2.35, 11.9);
function veci(scene) {
  const by = groundL(...BUS), yaw = .55; SHIP.m.copy(M4([BUS[0], by - .22, BUS[1]], [.05, yaw, -.045])); SHIP.inv.copy(SHIP.m).invert();
  const rez = tex(256, (u, v) => { const a = tile((x, y) => fbm(x * 6 + 3, y * 6 + 3, 5), u, v), b = tile((x, y) => fbm(x * 24, y * 10 + 2, 4), u, v), k = sat((a - .5) * 5), g = sat((b - .42) * 4) * .5; return [lerp(1, .5, k) * (1 - g * .5), lerp(1, .32, k) * (1 - g * .3), lerp(1, .2, k) * (1 - g * .55)]; }, 1);
  const M = mat({ vertexColors: true, map: rez, bumpMap: rez, bumpScale: 2, side: THREE.DoubleSide, roughness: .8 }), MD = mat({ vertexColors: true, roughness: .85 }), solid = [], put = (it, m, mt, hard = true) => { const g = mg(it, .3), o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; o.applyMatrix4(m); scene.add(o); if (hard) { const p = g.attributes.position, v = V3(), A = SHIP.inv.clone().multiply(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(A); solid.push(v.x, v.y, v.z); } } return g; };
  const B = autobus(), gb = put(B.hull, SHIP.m, M); put(B.det, SHIP.m, MD, false);
  { const p = gb.attributes.position, C = gb.attributes.color, r = new THREE.Color(RED), k = new THREE.Color(CRM), s = new THREE.Color(0xe8e2cc); for (let i = 0; i < p.count; i++) { const j = i - i % 3, y = (p.getY(j) + p.getY(j + 1) + p.getY(j + 2)) / 3; if (C.getX(i) < .9) continue; const c = y < 1.2 ? r : y < 1.5 ? s : k; C.setXYZ(i, c.r, c.g, c.b); } }
  const ax = 21, A = auto(), sl = Math.atan2(groundL(ax + 1.4, cesta(ax)) - groundL(ax - 1.4, cesta(ax)), 2.8), am = M4([ax, groundL(ax, cesta(ax)) - .06, cesta(ax)], [0, .22, sl]); put(A.o, am, M); put(A.d, am, MD, false);
  // další vraky: dodávka, auto na střeše a auto v koutě
  for (const [x, z, y, r, c, d] of [[-3.5, -16, 2.5, 0, 0xb9b39a, 1], [2, 7.5, .5, PI, 0x3f6f9a, 0], [-20, 7.5, -.9, .1, 0xb8b4a8, 0]]) { const o = auto(c, d), m = M4([x, groundL(x, z) + (r > 3 ? 1.3 : -.1), z], [r, y, .03]); put(o.o, m, M); put(o.d, m, MD, false); }
  // vrtulník
  { const H = vrtulnik(), m = M4([VRT[0], groundL(...VRT) - .12, VRT[1]], [.06, PI + .64, .02]), g = put(H.hull, m, M), p = g.attributes.position, C = g.attributes.color, a = new THREE.Color(0xe6e2d4), b = new THREE.Color(0xd0502a); put(H.it, m, MD, false);
    for (let i = 0; i < p.count; i++) { if (C.getX(i) < .95) continue; const j = i - i % 3, y = (p.getY(j) + p.getY(j + 1) + p.getY(j + 2)) / 3, c = y > .95 && y < 1.25 && p.getX(j) > -3.2 || p.getX(j) < -8 ? b : a; C.setXYZ(i, c.r, c.g, c.b); } }
  // výcviková plošina v 6 m
  const px = 4.5, pz = -9.5, pl = [], pd = []; for (let i = 0; i < 9; i++) pl.push([box(.36, .05, 4), M4([-1.8 + i * .45, 0, 0]), 0x9a9a8a, .1]); pl.push([box(4, .09, .09), M4([0, -.07, -1.9]), 0x7a6a50], [box(4, .09, .09), M4([0, -.07, 1.9]), 0x7a6a50]);
  for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) { pd.push([rod([x, 0, z], [x * 1.25, groundL(px + x * 1.25, pz + z * 1.25) + 6, z * 1.25], .016), null, 0xb8b09a], [rod([x, 0, z], [x, .95, z], .025), null, 0xc8a030], [cyl(.27, .27, .8, 14), M4([x, -.42, z * .72], [PI / 2, 0, 0]), 0x2f5f8a]); } for (const s of [-1.9, 1.9]) pd.push([rod([-1.9, .95, s], [1.9, .95, s], .022), null, 0xc8a030]);
  put(pl, M4([px, -6, pz]), MD); put(pd, M4([px, -6, pz]), MD, false);
  // důlní vozík na kolejích
  const v0 = VOZ, vm = M4([v0.x, v0.y, v0.z], [0, 2.35 + PI / 2 + PI, 0]), R = []; for (const z of [-.35, .35]) R.push([box(5, .08, .06), M4([0, .1, z]), RST]); for (let i = 0; i < 8; i++) R.push([box(.16, .08, 1.1), M4([-2.3 + i * .65, .03, 0]), 0x4a3a28, .2]);
  const T = [[box(1.5, .06, .9), M4([0, .45, 0]), 0x8a5a38]]; for (const s of [-1, 1]) T.push([box(1.6, .75, .05), M4([0, .8, s * .5], [s * .22, 0, 0]), 0x8a5a38], [box(.05, .75, 1), M4([s * .78, .8, 0], [0, 0, -s * .2]), 0x8a5a38]); put(T, vm, M); for (const x of [-.5, .5]) for (const z of [-.35, .35]) R.push([cyl(.17, .17, .07, 14), M4([x, .28, z], [PI / 2, 0, 0]), DK]); put(R, vm, MD, false);
  // zatopené stromy
  const tr = []; for (const [a, d, h] of [[.55 + PI, 11.9, 4], [3.9, 6.2, 3], [4.3, 11.9, 4.4], [5.2, 6.2, 3.2], [1.75, 11.9, 4.2], [2.05, 6.2, 3], [5.8, 11.9, 3.6]]) { const p = etaz(a, d); branch(tr, V3(p.x, p.y - .2, p.z), V3(rnd(-.12, .12), 1, rnd(-.12, .12)).normalize(), h * .42, .15, 4, false, 0x4f4636); } put(tr, new THREE.Matrix4(), MD, false);
  SHIP.tris = new Float32Array(solid); SHIP.n = solid.length / 9;
}

function porost(scene, R) {
  const L = [[], [], []]; for (let i = 0, k = 0; i < 400 && k < 130; i++) { const x = rnd(-44, 44), z = rnd(-33, 33), y = groundL(x, z); if (y > -1.5 || hypot(x - BUS[0], z - BUS[1]) < 7.5 || hypot(x - VRT[0] - 2, z - VRT[1] + 2) < 9 || abs(z - cesta(x)) < 4 && x > 2) continue; const s = rnd(.25, 1) + rnd() ** 6 * 1.6; L[k++ % 3].push([M4([x, y + s * .05, z], [rnd(.6), rnd(6), rnd(.6)], [s, s * rnd(.6, 1), s * rnd(.8, 1.2)]), [0xb0ada0, 0x8f8d80, 0xa39c86][i % 3]]); if (s > .75) R.push([x, y + s * .05, z, s * .86]); }
  rocks(scene, L);
  const it = []; for (let i = 0; i < 17; i++) { const h = rnd(.35, 1.25); it.push([new THREE.PlaneGeometry(.034, h, 1, 4).translate(0, h / 2, 0), M4([sin(i * 2.4) * .05 * Math.sqrt(i), 0, cos(i * 2.4) * .05 * Math.sqrt(i)], [0, rnd(6), rnd(-.16, .16)]), 0xffffff, .3]); }
  const l = [], N = LOW ? 520 : 1000; for (let i = 0; i < 9000 && l.length < N; i++) { const x = rnd(-46, 46), z = rnd(-35, 35), y = groundL(x, z); if (y > -1.6 || y < -13 || fbm(x * .2 + 3, z * .2 + 3, 2) < .36 || abs(groundL(x + .5, z) - y) + abs(groundL(x, z + .5) - y) > .5) continue; const s = rnd(.45, 1) * ss(-13.5, -6, y) + .3; l.push([M4([x, y - .05, z], [0, rnd(6.3), 0], s), [0x5f8a30, 0x7a9a3a, 0x4a7030][i % 3]]); }
  inst(scene, mg(it), mat({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }, { sway: .22 }), l, false);
}

// ---------- ryby ----------
const velka = (R, F, c1, c2, eye) => { const g = loft(R, 14).toNonIndexed(), p = g.attributes.position, C = [], a = new THREE.Color(c1), b = new THREE.Color(c2), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.copy(b).lerp(a, ss(-.07, .06, p.getY(i))).multiplyScalar(.85 + .3 * fbm(p.getX(i) * 30 + 9, p.getZ(i) * 22 + p.getY(i) * 20 + 40, 2)); C.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return mg([[g, null], ...F, ...[1, -1].map(s => [new THREE.SphereGeometry(.016, 8, 6), M4([s * eye[0], eye[1], eye[2]]), 0x080808])], 1); };
class RybyL {
  constructor(scene) {
    const okoun = body(0x55652a, 0xd6cf9c, 0xd2562a, .19), p = okoun.attributes.position, C = okoun.attributes.color; for (let i = 0; i < p.count; i++) if (p.getY(i) > -.07 && p.getZ(i) < .4 && sin(p.getZ(i) * 27) > .35) C.setXYZ(i, C.getX(i) * .35, C.getY(i) * .35, C.getZ(i) * .3);
    this.s = [school(scene, 70, okoun, .32, [3, 1.1, 2.6], t => [-9 + 5 * sin(t * .09), -14.4 + .5 * sin(t * .2), -5 + 5 * cos(t * .09)], .6),
      school(scene, 130, body(0x5a6a60, 0xdfe6d8, 0xc0503a, .15), .27, [5, 1.2, 5], t => [5 + 14 * cos(t * .05), -5.2 + 1.2 * sin(t * .11), -4 + 13 * sin(t * .05)], 1),
      school(scene, 9, body(0x5c451c, 0xb88f48, 0x6e4622, .21), .85, [5, .5, 4], t => [9 + 6 * sin(t * .035), -15.9, -1 + 7 * cos(t * .035)], .35)];
    // koi u hladiny pod molem: tři zbarvení
    const koi = (n, f, o) => { const g = body(0xffffff, 0xffffff, 0xf4ece0, .2), p = g.attributes.position, C = g.attributes.color, k = new THREE.Color(); for (let i = 0; i < p.count; i++) { if (C.getX(i) < .2) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i); k.set(f(fbm(z * 5 + o, x * 4 + 30, 2), y)); C.setXYZ(i, k.r, k.g, k.b); } this.s.push(school(scene, n, g, .62, [2.6, .7, 2.6], t => [4.4 + 4.2 * cos(t * .05 + o), -3.6 + .5 * sin(t * .1 + o), -8.5 + 3.6 * sin(t * .05 + o)], .45)); };
    koi(6, (n, y) => n > .38 && y > -.06 ? 0xe0401c : 0xfaf2e6, 1); koi(4, () => 0xf0a020, 2); koi(4, (n, y) => n > .46 ? 0x1c1a20 : n > .32 && y > -.1 ? 0xd83a1c : 0xf6efe2, 3);
    const M = (g, k, s) => { const o = new THREE.Mesh(g, mat({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }, { wag: k })); o.scale.setScalar(s); o.castShadow = true; scene.add(o); return o; };
    this.stika = M(velka([[-.75, .02, .012, -.01], [-.62, .05, .03], [-.42, .075, .075], [-.1, .085, .1], [.3, .075, .09], [.52, .04, .055], [.66, .025, .035]], [[fin([[.62, 0], [.86, .15], [.78, 0], [.86, -.15]]), null, 0x7a6a34], [fin([[.36, .08], [.42, .22], [.56, .05]]), null, 0x7a6a34], [fin([[.38, -.08], [.44, -.2], [.56, -.05]]), null, 0x7a6a34], [fin([[-.2, -.08], [-.1, -.18], [0, -.09]]), null, 0x7a6a34]], 0x4f5a26, 0xc9c48c, [.05, .035, -.5]), { a: 0, b: .8, s: 2.2, k: 2, m: .06 }, 1);
    this.jeseter = M(velka([[-.95, .012, .01, .02], [-.75, .05, .035, .01], [-.55, .085, .08], [-.2, .11, .125], [.2, .09, .1], [.6, .045, .05], [.85, .02, .025, .02]], [[fin([[.72, 0], [1.2, .3], [.98, .02], [1, -.13], [.84, -.02]], .02), null, 0x3c4038], [fin([[.45, .07], [.58, .2], [.68, .04]]), null, 0x3c4038], ...[1, -1].map(s => [fin([[-.45, 0], [-.1, .26], [-.2, 0]], .016), M4([s * .08, -.05, 0], [0, 0, -s * 1.75]), 0x3c4038]), ...Array.from({ length: 10 }, (_, i) => [new THREE.ConeGeometry(.028, .05, 4), M4([0, .13 - abs(i - 3.5) * .009, -.42 + i * .1]), 0xb8b49c])], 0x3a3f36, 0xcfc9b0, [.055, .03, -.66]), { a: -.3, b: 1.2, s: 2.6, k: 1.8, m: .2 }, 1.25);
    this.P = t => { const a = t * .06; return V3(1 + 17 * cos(a), -16.2 + .6 * sin(a * 3), -3 + 11 * sin(a)); }; this.st = V3(-15, -10.2, 9);
  }
  update(t, dt, dv) {
    swim(this.s, t, dt, dv); const o = this.jeseter; o.position.copy(this.P(t)); o.position.y = max(o.position.y, groundL(o.position.x, o.position.z) + .5); o.lookAt(o.position.clone().multiplyScalar(2).sub(this.P(t + .4)));
    // štika visí na místě a před potápěčem odpluje
    const s = this.stika, d = this.st.distanceTo(dv); if (d < 2.6) { this.st.add(V3(this.st.x - dv.x, 0, this.st.z - dv.z).normalize().multiplyScalar(dt * 3)); if (hypot(this.st.x, this.st.z) > 26) this.st.multiplyScalar(.97); this.st.y = max(-15, groundL(this.st.x, this.st.z) + 1.2); s.rotation.y = Math.atan2(dv.x - this.st.x, dv.z - this.st.z); }
    s.position.copy(this.st); s.position.y += .06 * sin(t * .5);
  }
}

function molo(scene) {
  LINE.top.set(1.4, 0, -6.6); const [bx, bz] = [-2.2, -6.8]; LINE.bot.set(bx, groundL(bx, bz) + .25, bz);
  const b = new THREE.Group(), it = []; for (let i = 0; i < 14; i++) it.push([box(.4, .06, 2.6), M4([i * .44, .3, 0]), 0x9a7a50, .15]); for (const z of [-1.1, 1.1]) { it.push([box(6.1, .12, .1), M4([2.85, .2, z]), 0x6a5030]); for (const x of [.7, 2.8, 5]) it.push([cyl(.3, .3, .9, 16), M4([x, -.02, z * .85], [0, 0, PI / 2]), 0x2f5f8a]); }
  for (const s of [-.24, .24]) it.push([rod([-.3, .9, s], [-.3, -1.9, s], .025), null, 0xd8d8d0]); for (let i = 0; i < 6; i++) it.push([rod([-.3, -.1 - i * .34, -.24], [-.3, -.1 - i * .34, .24], .02), null, 0xd8d8d0]);
  const m = new THREE.Mesh(mg(it), mat({ vertexColors: true })); m.castShadow = true; b.add(m); b.position.set(LINE.top.x + 1.6, .15, LINE.top.z + 1.6); scene.add(b);
  const l = [[rod(LINE.top.toArray(), LINE.bot.toArray(), .022, 6), null, 0xf2f0e6], [box(.6, .35, .6), M4([bx, LINE.bot.y - .1, bz]), 0x8f8d84], [new THREE.SphereGeometry(.34, 16, 12), M4([LINE.top.x, -.03, LINE.top.z]), 0xf2c02f]], q = V3(); for (let d = 5; d < -LINE.bot.y; d += 5) { q.copy(LINE.top).lerp(LINE.bot, d / -LINE.bot.y); l.push([box(.05, .3, .22), M4(q.toArray()), d === 5 ? 0xff4f2a : 0xf5d742]); }
  scene.add(new THREE.Mesh(mg(l), mat({ vertexColors: true }))); return b;
}

// ---------- nálezy ----------
const BR = 0xc9a14a, WD = 0x7a5530, ST = 0x9aa0a2;
const gnome = () => [[lathe([[0, 0], [.1, 0], [.11, .1], [.07, .2], [0, .21]], 14), null, 0x2f5fa8], [new THREE.SphereGeometry(.062, 12, 10), M4([0, .24, 0]), 0xe0b090], [new THREE.ConeGeometry(.072, .2, 14), M4([0, .37, .01], [.12, 0, 0]), 0xc42a22], [new THREE.ConeGeometry(.055, .13, 10), M4([0, .18, .05], [PI - .2, 0, 0]), 0xf2f0e6], [box(.05, .03, .08), M4([.045, .01, .04]), DK], [box(.05, .03, .08), M4([-.045, .01, .04]), DK]];
const ITEMS = [
  { id: 'trpaslik', name: 'Zahradní trpaslík', cena: 1000, where: 'na výcvikové plošině', w: true, at: [5.6, -5.9, -10.6], f: gnome },
  { id: 'cedule', name: 'Cedule „Koupání zakázáno“', cena: 1500, where: 'na příjezdové cestě', w: true, at: [29.5, 0, cesta(29.5) + .8], dno: .35, f: () => [[box(.56, .36, .02), null, 0xf0ece0], [box(.56, .05, .024), M4([0, .13, 0]), 0xc42a22], [box(.4, .035, .024), M4([0, .02, 0]), DK], [box(.3, .035, .024), M4([0, -.07, 0]), DK]] },
  { id: 'spz', name: 'Poznávací značka', cena: 1500, where: 'u zádi autobusu', w: true, at: [-15.2, 0, -2.4], dno: .25, f: () => [[box(.5, .12, .012), null, 0xf0ece0], ...[-.19, -.12, -.05, .06, .13, .2].map(x => [box(.035, .07, .016), M4([x, 0, 0]), DK])] },
  { id: 'prilba', name: 'Lamačská přilba', cena: 2000, where: 'na etáži u vozíku', w: true, at: [VOZ.x * .97 + 1, 0, VOZ.z * .97], dno: .3, f: () => [[new THREE.SphereGeometry(.14, 18, 10, 0, PI * 2, 0, PI / 2), M4([0, 0, 0], [0, 0, 0], [1, .85, 1.2]), 0xe0a828], [cyl(.165, .165, .012, 20), M4([0, 0, .02], [0, 0, 0], [1, 1, 1.2]), 0xe0a828], [cyl(.035, .035, .05, 12), M4([0, .07, .16], [PI / 2, 0, 0]), 0xe8e4d0]] },
  { id: 'krumpac', name: 'Krumpáč', cena: 2000, where: 'pod severní stěnou', w: true, at: [6, 0, -17.2], dno: .4, f: () => [[cyl(.018, .022, .8, 8), M4([0, 0, 0], [0, 0, .5]), WD], [tube([[-.3, .22, 0], [-.19, .36, 0], [.05, .47, 0], [.18, .5, 0]], .02, 12, 6), M4([-.13, -.06, 0]), ST]] },
  { id: 'volant', name: 'Volant z autobusu', cena: 2500, where: 'v autobusu u řidiče', at: [3.55, 1.62, -.6], f: () => [[new THREE.TorusGeometry(.21, .018, 8, 26), null, 0x2a2420], [rod([-.2, 0, 0], [.2, 0, 0], .012), null, ST], [rod([0, 0, 0], [0, -.2, 0], .012), null, ST], [cyl(.04, .04, .04, 14), M4([0, 0, 0], [PI / 2, 0, 0]), BR]] },
  { id: 'pokladna', name: 'Závodní pokladna', cena: 5000, where: 'v nejhlubším rohu', w: true, at: [-21, 0, -6], dno: .3, f: () => [[box(.42, .28, .32), null, 0x3f6a4a], [cyl(.05, .05, .03, 18), M4([0, .02, .17], [PI / 2, 0, 0]), BR], [box(.1, .02, .02), M4([.12, .02, .17]), BR], [box(.44, .02, .34), M4([0, .14, 0]), 0x345a3e]] },
];
const DROB = [
  ['Ztracené olovo', 200, () => [[box(.16, .07, .11), null, 0x8a8f94], [box(.06, .09, .06), null, DK]]],
  ['Zapomenutá maska', 400, () => [[box(.19, .1, .05), null, DK], [box(.075, .07, .054), M4([.045, 0, 0]), 0x9ad0d8], [box(.075, .07, .054), M4([-.045, 0, 0]), 0x9ad0d8], [new THREE.TorusGeometry(.09, .01, 6, 16, PI), M4([0, 0, -.02], [PI / 2, 0, PI]), DK]]],
  ['Stará pivní láhev', 200, () => [[lathe([[0, -.12], [.034, -.12], [.034, .03], [.014, .09], [.015, .13], [0, .13]], 14), M4([0, 0, 0], [0, 0, 1.1]), 0x7a4a1a]]],
  ['Svazek klíčů', 300, () => [[new THREE.TorusGeometry(.04, .006, 6, 16), null, ST], ...[-.4, .1, .6].map(a => [box(.022, .13, .008), M4([sin(a) * .09, -.1 * cos(a), 0], [0, 0, a]), BR])]],
];

export const lom = {
  id: 'lom', name: 'Zatopený lom', hloubka: 18, D: [6, 18, 18, 20], tab: [9, 12, 15, 18], uvod: 'Studená zelená voda, dno v\u00a018\u00a0metrech a\u00a0na něm autobus, auta a\u00a0vrtulník, kterým se dá proplavat. Na první ponory je to správné místo: je mělčí a\u00a0NDL je delší.',
  vtip: 'Kapr není poklad. Neber ho.',  dolu: 'Sleduj lano dolů k autobusu', lano: 'Lano k molu', zpet: 'Zpátky na molu', hotovo: ['Lom je vybraný', 'Všech sedm předmětů je v\u00a0muzeu.'], drobne: 'Drobnosti po potápěčích leží při každém ponoru jinde a\u00a0platí se pokaždé.', odvoz: 'Sanitka tě veze do komory.', stred: 'k autobusu',
  ITEMS, ground: groundL, dosah: [75, 30, 75], R: 70, minD: 4, bonus: [500, 1000], kal: 1.5, sed: 32, slunce: [-1, -11, -3, 32, 22], boxes: [[-5.1, .55, -1.25], [5.1, 3, 1.25], [0, -90, 0], [0, -90, 0]],
  inside: p => { const l = p.clone().applyMatrix4(SHIP.inv); return abs(l.x) < 5 && l.y > .5 && l.y < 3 && abs(l.z) < 1.2 ? 1 : 0; }, overL: () => false, stoji: (x, y, z) => abs(x) < 5 && y > .4 && y < 3 && abs(z) < 1.3, blizko: () => 99,
  voda: { uExt: [.27, .135, .215], uSunK: [.10, .042, .078], uDeep: [.012, .034, .021], uShal: [.17, .37, .20], uGlow: [.12, .17, .04], uDk: .055 }, kalC: [.075, .085, .035],
  menu: (t, S, c, l) => { const a = t * .06 + 2.6, w = innerWidth > 700, b = SHIP.m; S.pos.set(2.5 + 6 * cos(a), 3.9 + .4 * sin(a * 2), 2.6 + 2.2 * sin(a)).applyMatrix4(b); S.yaw = -a - PI + .55; const q = .55 + .3 * sin(t * .05); c.set(9.2 * sin(q) + 2, 3.8 + .4 * sin(t * .1), 9.2 * cos(q)).applyMatrix4(b); l.set(w ? -1.5 : 1.2, w ? 2.2 : .6, 0).applyMatrix4(b); },
  build(scene) {
    dno(scene); veci(scene); porost(scene, this.rocks); const boat = molo(scene);
    const I = makeItems(scene, ITEMS, DROB, () => { for (let i = 0; i < 60; i++) { const x = -34 + Math.random() * 68, z = -24 + Math.random() * 48, y = groundL(x, z); if (y < -5 && abs(groundL(x + .6, z) - y) < .35 && hypot(x - BUS[0], z - BUS[1]) > 6) return [x, y, z]; } return [0, 0, 0]; }, 'v lomu', true);
    return { fish: new RybyL(scene), boat, items: I.all, deal: I.deal };
  },
};
