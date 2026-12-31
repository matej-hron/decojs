// Společné nástroje světa (geometrie, kolize, ryby, předměty) a lokalita Karolina. Vše se generuje v kódu.
import * as THREE from 'three';
import { mat, U, LOW } from './voda.js';
import { More } from './more.js';

const { sin, cos, PI, abs, max, min, pow, floor, hypot } = Math;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const lerp = (a, b, t) => a + (b - a) * t, sat = x => min(1, max(0, x));
export const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export function noise(x, y) {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y, n = 4) => { let a = .5, s = 0; for (let k = 0; k < n; k++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };

// ---------- pomocné geometrie ----------
export const M4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? V3(s, s, s) : V3(...s));
// Spojí geometrie do jedné; barva jde do vrcholů, UV je krychlová projekce v metrech.
export function mg(items, uvs = .25) {
  const P = [], N = [], C = [], T = [], c = new THREE.Color(), v = V3(), nm = new THREE.Matrix3();
  for (const [g0, m, col = 0xffffff, jit = 0] of items) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, own = g.attributes.color;
    if (m) nm.getNormalMatrix(m);
    c.set(col); if (jit) c.multiplyScalar(1 + rnd(-jit, jit));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z);
      const [x, y, z] = v; v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      own ? C.push(own.getX(i) * c.r, own.getY(i) * c.g, own.getZ(i) * c.b) : C.push(c.r, c.g, c.b);
      const k = i - i % 3, a = abs(n.getX(k)), b = abs(n.getY(k)), d = abs(n.getZ(k));
      b > a && b > d ? T.push(x * uvs, z * uvs) : a > d ? T.push(z * uvs, y * uvs) : T.push(x * uvs, y * uvs);
    }
  }
  const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', A(P, 3)); g.setAttribute('normal', A(N, 3)); g.setAttribute('color', A(C, 3)); g.setAttribute('uv', A(T, 2));
  return g;
}
// Hladké normály i pro geometrii bez sdílených vrcholů
export function smooth(g) { const p = g.attributes.position, n = (g.computeVertexNormals(), g.attributes.normal), S = new Map(), K = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = K(i), v = S.get(k) ?? S.set(k, V3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = S.get(K(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const tube = (pts, r, n = 24, k = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), n, r, k);
export const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export const rod = (a, b, r, n = 6) => { a = V3(...a); b = V3(...b); const g = cyl(r, r, a.distanceTo(b), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.add(b).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
// Tělo z prstenců [z, poloměr x, poloměr y, posun y]
export function loft(R, n = 14) {
  const p = [], ix = [];
  for (const [z, a, b, y = 0] of R) for (let i = 0; i <= n; i++) { const t = i / n * PI * 2; p.push(cos(t) * a, y + sin(t) * b, z); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Plochá ploutev z obrysu v rovině (z, y), oboustranná
export const fin = (pts, th = .012) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }).translate(0, 0, -th / 2).rotateY(-PI / 2); };

// ---------- textury ----------
export function tex(n, f, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [r, g, b] = f(i / n, j / n), k = (j * n + i) * 4; d.data[k] = r * 255; d.data[k + 1] = g * 255; d.data[k + 2] = b * 255; d.data[k + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const tile = (f, u, v) => lerp(lerp(f(u, v), f(u - 1, v), u), lerp(f(u, v - 1), f(u - 1, v - 1), u), v);

// ---------- dno ----------
const SEA = -31;
function groundK(x, z) {
  const d = hypot(x, z * 1.5), far = ss(24, 60, d);
  let h = SEA + (fbm(x * .05 + 40, z * .05 + 40) - .5) * 3.2 + (fbm(x * .22, z * .22, 3) - .5) * .7 * (.4 + far);
  const w = -z - 20 + 9 * sin(x * .06 + 1) + 12 * (fbm(x * .06, z * .06 + 8) - .5);
  const reef = ss(0, 26, w);
  h += reef * (17 + 7 * (fbm(x * .09 + 3, z * .09, 5) - .5)) + reef * (fbm(x * .35, z * .35, 3) - .45) * 4.5;
  h -= ss(30, 95, z) * 9;
  return h - 1.1 * Math.exp(-(d * d) / 330);
}
export function makeGround(scene) {
  const g = new THREE.PlaneGeometry(260, 260, LOW ? 170 : 240, LOW ? 170 : 240).rotateX(-PI / 2), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); const n = g.attributes.normal;
  const sand = new THREE.Color(0xd9c79a), dark = new THREE.Color(0xa38d62), rock = new THREE.Color(0x6d6a55), alg = new THREE.Color(0x7d4a56), moss = new THREE.Color(0x6f7f3a);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), f = fbm(x * .3, z * .3), st = ss(.93, .74, n.getY(i)), up = ss(-28.5, -22, y);
    c.copy(sand).lerp(dark, sat(f * 1.5 - .4)).lerp(rock, max(st, up * .85)).lerp(f > .5 ? alg : moss, up * sat(abs(f - .5) * 5));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const rip = tex(256, (u, v) => { const w = tile((a, b) => fbm(a * 6 + 20, b * 6 + 20, 4), u, v), s = .5 + .5 * sin((v * 9 + w * 1.6) * PI * 2); const k = s * .72 + w * .5; return [k, k, k]; }, 52, false);
  const grain = tex(256, (u, v) => { const k = .74 + .34 * tile((a, b) => fbm(a * 34, b * 34, 3), u, v) - (hash(floor(u * 256), floor(v * 256)) > .985 ? .22 : 0); return [k, k, k * .98]; }, 60);
  const m = new THREE.Mesh(g, mat({ vertexColors: true, map: grain, bumpMap: rip, bumpScale: 2.6, roughness: .95 }));
  m.receiveShadow = true; scene.add(m);
}

// ---------- vrak ----------
const HL = 23, HB = 4.4;
const sheer = u => 6.5 + 1.9 * pow(max(0, u), 2.6) + .5 * u * u;
function half(u, v) {
  const f = u > .42 ? 1 - pow((u - .42) / .58, 2.1) : u < -.66 ? 1 - .5 * pow((-.66 - u) / .34, 2) : 1;
  const bow = ss(.35, 1, u), st = ss(-.6, -1, u);
  return HB * f * (1 - pow(1 - v, 5.5 - 2.5 * bow)) * lerp(1, .55 + .45 * v, bow) * lerp(1, pow(v, .55), st);
}
const hx = (u, v) => u * HL + 1.9 * ss(.6, 1, u) * v * v - 1.2 * ss(-.7, -1, u) * v * v * -1;
export const quadMesh = (qs, sm) => { // čtyřúhelníky → geometrie; sm = sdílené vrcholy pro hladké normály
  const p = [], ix = [], key = new Map();
  const id = a => { const k = sm ? a.map(x => x.toFixed(3)).join() : p.length; if (!key.has(k)) { key.set(k, p.length / 3); p.push(...a); } return key.get(k); };
  for (const [a, b, c, d] of qs) { const i = id(a), j = id(b), k = id(c), l = id(d); ix.push(i, j, k, i, k, l); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
// Deska s otvory: map(s,t) → bod; otvory [s0,s1,t0,t1]
export function plate(s0, s1, t0, t1, holes, map, step = 2) {
  const cut = (a, b, k) => { const S = new Set([a, b]); for (let x = a + step; x < b - .3; x += step) S.add(x); holes.forEach(h => { for (const x of [h[k], h[k + 1]]) if (x > a && x < b) S.add(x); }); return [...S].sort((x, y) => x - y); };
  const S = cut(s0, s1, 0), T = cut(t0, t1, 2), q = [];
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < T.length - 1; j++) {
    const s = (S[i] + S[i + 1]) / 2, t = (T[j] + T[j + 1]) / 2;
    if (holes.some(h => s > h[0] && s < h[1] && t > h[2] && t < h[3])) continue;
    q.push([map(S[i], T[j]), map(S[i + 1], T[j]), map(S[i + 1], T[j + 1]), map(S[i], T[j + 1])]);
  }
  return quadMesh(q);
}
// SHIP: soustava a trojúhelníky pro kolize v právě otevřené lokalitě
export const SHIP = { m: new THREE.Matrix4(), inv: new THREE.Matrix4(), tris: null, n: 0 };
const deckY = u => sheer(u) * .87;

let rezT;
export function rez() { // textura rezavého plechu, společná pro oba parníky
  if (rezT) return rezT;
  // rez: pláty, švy, nýty, stékance, zelenavý nárůst
  const N = 512, col = [], hgt = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N;
    const a = tile((x, y) => fbm(x * 7, y * 7, 5), u, v), b = tile((x, y) => fbm(x * 26 + 5, y * 9 + 3, 4), u, v), e = tile((x, y) => fbm(x * 3 + 9, y * 3 + 2, 3), u, v);
    const px = (u * 2 + (floor(v * 3) % 2) * .5) % 1, py = (v * 3) % 1, seam = min(px, 1 - px) * 256 < 2 || min(py, 1 - py) * 170 < 2;
    const near = min(px, 1 - px) < .045 || min(py, 1 - py) < .06, rv = near && hypot((u * 32) % 1 - .5, (v * 32) % 1 - .5) < .24;
    const k = sat((a - .34) * 3.4), g = sat((e - .44) * 6);
    let r = [lerp(.30, .64, k), lerp(.17, .33, k * b * 1.8), lerp(.11, .17, b)]; r = r.map((c, n) => lerp(c, [.36, .43, .30][n], g * .65 * b * 1.6)); const s = seam ? .5 : rv ? 1.2 : 1;
    col.push(r.map(c => sat(c * s * (.75 + b * .6)))); hgt.push(sat(a * .55 + b * .35 + (rv ? .35 : 0) - (seam ? .4 : 0))); }
  const at = (A, u, v) => A[Math.round(v * N) * N + Math.round(u * N)];
  const map = tex(N, (u, v) => at(col, u, v), 1), bump = tex(N, (u, v) => { const h = at(hgt, u, v); return [h, h, h]; }, 1, false);
  return rezT = { map, bumpMap: bump, bumpScale: 5, vertexColors: true, side: THREE.DoubleSide, roughness: .88 };
}
function makeWreck(scene) {
  const hull = [], solid = [], det = [];
  // plášť trupu
  const nu = 48, nv = 9, q = [];
  const hole = (u, v, s) => (s > 0 && u > -.17 && u < .02 && v > .18 && v < .74 && !(u < -.12 && v > .55)) || (s < 0 && u > .2 && u < .27 && v > .4 && v < .68) || (hash(floor(u * 24) + 9 * s, floor(v * 9)) > .982 && v > .3);
  for (const s of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u0 = i / nu * 2 - 1, u1 = (i + 1) / nu * 2 - 1, v0 = pow(j / nv, 1.35), v1 = pow((j + 1) / nv, 1.35);
    if (hole((u0 + u1) / 2, (v0 + v1) / 2, s)) continue;
    const P = (u, v) => [hx(u, v), v * sheer(u), s * half(u, v)], a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), d = P(u0, v1);
    q.push(s > 0 ? [a, b, c, d] : [b, a, d, c]);
  }
  hull.push([quadMesh(q, true), null, 0xffffff]);
  const tr = []; for (let j = 0; j < nv; j++) { const v0 = pow(j / nv, 1.35), v1 = pow((j + 1) / nv, 1.35), P = (v, s) => [hx(-1, v), v * sheer(-1), s * half(-1, v)]; tr.push([P(v0, -1), P(v0, 1), P(v1, 1), P(v1, -1)]); }
  hull.push([quadMesh(tr), null, 0xd8d0c8]);
  // paluba s jícny nákladových prostorů a sestupem do strojovny
  const dm = (u, w) => [hx(u, .87), deckY(u), w * half(u, .87)];
  solid.push([plate(-.99, .985, -1, 1, [[.14, .38, -.52, .52], [-.28, -.04, -.52, .52], [-.68, -.57, -.3, .3]], dm, .11), null, 0xc9b79c]);
  // jícny – límce
  for (const [a, b] of [[.14, .38], [-.28, -.04]]) { const x0 = a * HL, x1 = b * HL, w = .52 * half((a + b) / 2, .87), y = deckY((a + b) / 2) + .25;
    solid.push([box(x1 - x0 + .2, .75, .14), M4([(x0 + x1) / 2, y, w]), 0xb7a894], [box(x1 - x0 + .2, .75, .14), M4([(x0 + x1) / 2, y, -w]), 0xb7a894], [box(.14, .75, 2 * w), M4([x0, y, 0]), 0xb7a894], [box(.14, .75, 2 * w), M4([x1, y, 0]), 0xb7a894]); }
  solid.push([box(1.2, .1, 5), M4([-6.2, deckY(0) + .75, .3], [.12, .2, .06]), 0x9c7b54], [box(1.2, .1, 5), M4([-2.4, deckY(0) + .72, -.3], [-.08, -.12, 0]), 0x9c7b54], [box(1.2, .1, 4.6), M4([4.2, deckY(0) + .8, 0], [.1, .1, -.1]), 0x9c7b54]);
  // přepážky s průlezy
  for (const [u, ho] of [[.46, []], [.05, [[-.38, .02, .12, .5]]], [-.36, [[.0, .42, .1, .5]]], [-.86, []]])
    solid.push([plate(-1, 1, 0, .87, ho, (s, v) => [u * HL, v * sheer(u), s * half(u, max(v, .02))], .13), null, 0xa08a78]);
  // vnitřní dno a žebra
  solid.push([plate(-.86, .46, -1, 1, [], (u, w) => [u * HL, 1.3, w * half(u, .2)], .13), null, 0x8f7c62]);
  for (let u = -.82; u < .8; u += .066) for (const s of [1, -1]) { if (hole(u, .45, s)) continue;
    det.push([tube([.03, .12, .3, .55, .86].map(v => [u * HL, v * sheer(u), s * (half(u, v) - .08)]), .07, 8, 4), null, 0x8a705c]); }
  // nástavba
  const wall = (x0, z0, x1, z1, y0, y1, ho, c = 0xe2dccb) => { const L = hypot(x1 - x0, z1 - z0), F = (s, y) => [lerp(x0, x1, s / L), y, lerp(z0, z1, s / L)];
    solid.push([plate(0, L, y0, y1, ho, F), null, c]);
    for (const [a, b, d, e] of ho) for (const [p, r] of [[[a, d], [b, d]], [[b, d], [b, e]], [[b, e], [a, e]], [[a, e], [a, d]]]) det.push([rod(F(...p), F(...r), .055, 5), null, 0xb9a58c]); };
  const d0 = 5.72, r1 = 8.75, r2 = 11.3, win = (a, y, w = .9, h = .75) => [a, a + w, y, y + h];
  wall(-18, 3.1, -9.7, 3.1, d0, r1, [win(.9, 7.1), win(3, 7.1), [5.2, 6.6, d0, 8], win(7, 7.1)]);
  wall(-18, -3.1, -9.7, -3.1, d0, r1, [[1, 2.4, d0, 8], win(3.4, 7.1), win(5.2, 7.1), win(7, 7.1)]);
  wall(-9.7, -3.1, -9.7, 3.1, d0, r1, [win(.7, 7.1), [2.4, 3.8, d0, 8], win(4.6, 7.1)]);
  wall(-18, -3.1, -18, 3.1, d0, r1, [win(1, 7.1), win(4.3, 7.1)]);
  solid.push([plate(-18.4, -9.3, -3.5, 3.5, [[-13.6, -12.2, -2.6, -1]], (x, z) => [x, r1, z]), null, 0xc3b59a]);
  wall(-14.2, 2.7, -9.7, 2.7, r1, r2, [win(.6, 9.7, 1.4, .9), [2.6, 3.9, r1, 10.8]]);
  wall(-14.2, -2.7, -9.7, -2.7, r1, r2, [[.5, 1.8, r1, 10.8], win(2.4, 9.7, 1.4, .9)]);
  wall(-9.7, -2.7, -9.7, 2.7, r1, r2, [win(.3, 9.7, 1.3, .9), win(2.05, 9.7, 1.3, .9), win(3.8, 9.7, 1.3, .9)]);
  wall(-14.2, -2.7, -14.2, 2.7, r1, r2, [[2, 3.6, r1, 10.8]]);
  solid.push([plate(-14.6, -9.2, -3.1, 3.1, [[-11.4, -10.2, .4, 2]], (x, z) => [x, r2, z]), null, 0xb8ab93]);
  // kormidlo, komín, větráky
  det.push([new THREE.TorusGeometry(.5, .05, 6, 22), M4([-10.5, r1 + 1.1, 0], [0, PI / 2, 0]), 0x9a6a3a], [rod([-10.6, r1, 0], [-10.6, r1 + 1.1, 0], .12), null, 0x8a7a5a]);
  for (let i = 0; i < 8; i++) det.push([rod([-10.5, r1 + 1.1, 0], [-10.5, r1 + 1.1 + .68 * sin(i * PI / 4), .68 * cos(i * PI / 4)], .03, 5), null, 0x9a6a3a]);
  solid.push([cyl(1.05, 1.2, 4.6, 20, true), M4([-16.4, r1 + 2.1, 0], [0, 0, .09]), 0xc05a3c], [cyl(1.13, 1.13, .5, 20, true), M4([-16.6, r1 + 4.1, 0], [0, 0, .09]), 0x2a2624]);
  for (const s of [1, -1]) det.push([cyl(.22, .26, 1.6, 10), M4([-8, 6.6, 2 * s]), 0xd8cdb6], [new THREE.SphereGeometry(.42, 12, 8, 0, PI * 2, 0, PI / 1.7), M4([-7.9, 7.5, 2 * s], [0, 0, -1.2]), 0xc66a48]);
  // stěžně, ráhna, lana
  const my = deckY(.05);
  solid.push([cyl(.16, .27, 10, 10), M4([1.4, my + 4.6, 0], [.03, 0, -.05]), 0xb08a5c], [cyl(.1, .17, 8.5, 8), M4([5.6, my + 2.3, 1.2], [.18, .25, -1.32]), 0xa98357], [cyl(.12, .2, 6.5, 8), M4([16.2, deckY(.7) + 2.9, 0], [0, 0, -.12]), 0xb08a5c]);
  det.push([rod([1.2, my + 6.4, -1.7], [1.2, my + 6.4, 1.7], .09), null, 0xa98357]);
  for (const [a, b] of [[[1.8, my + 9.2, .2], [12, 6.7, 2.9]], [[1.8, my + 9.2, -.2], [11, 6.6, -3.2]], [[1.6, my + 9, 0], [-9.8, r2, 0]], [[1.8, my + 9, 0], [16.6, deckY(.7) + 6, 0]]])
    det.push([tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1, (a[2] + b[2]) / 2], b], .028, 14, 4), null, 0x8a8468]);
  // zábradlí
  for (const s of [1, -1]) for (let u = -.96; u < .93; u += .05) { if (hash(floor(u * 20), s) > .72) continue; const y = sheer(u) - .02, z = s * half(u, 1), z2 = s * half(u + .05, 1), y2 = sheer(u + .05), a = [hx(u, 1), y, z], b = [hx(u + .05, 1), y2, z2];
    det.push([rod(a, [a[0], y + .85, z], .035, 5), null, 0xb9a58c], [rod([a[0], y + .85, z], [b[0], y2 + .85, z2], .03, 5), null, 0xb9a58c], [rod([a[0], y + .45, z], [b[0], y2 + .45, z2], .022, 5), null, 0xb9a58c]); }
  // příď: naviják, kotva; záď: šroub a kormidlo
  det.push([cyl(.38, .38, 2.2, 14), M4([17.6, deckY(.76) + .6, 0], [PI / 2, 0, 0]), 0x9c8264], [box(.8, .7, 1.2), M4([17.6, deckY(.76) + .35, 0]), 0x86705a]);
  for (const s of [1, -1]) det.push([tube([[18, deckY(.76) + .7, .5 * s], [20.5, deckY(.88) + .15, .75 * s], [21.8, 6.6, 1.3 * s], [21.5, 5.2, 1.5 * s]], .09, 20, 5), null, 0x6e5a4c],
    [rod([21.5, 5.2, 1.5 * s], [21.2, 3.4, 1.35 * s], .11), null, 0x6e5a4c], [tube([[20.3, 4.2, 1.7 * s], [20.9, 3.4, 1.5 * s], [21.6, 3.3, 1.3 * s], [22.3, 4.1, 1.2 * s]], .1, 12, 6), null, 0x6e5a4c]);
  for (let i = 0; i < 4; i++) det.push([new THREE.SphereGeometry(1, 10, 8), new THREE.Matrix4().makeTranslation(-23.7, 1.75, 0).multiply(new THREE.Matrix4().makeRotationX(i * PI / 2 + .4)).multiply(M4([0, .85, 0], [0, .6, 0], [.07, .85, .42])), 0xb98d4e]);
  det.push([cyl(.22, .3, 1, 12), M4([-23.5, 1.75, 0], [0, 0, PI / 2]), 0xb98d4e]);
  solid.push([box(1.5, 3.6, .16), M4([-24.9, 2.1, 0], [0, .25, 0]), 0x9a8472]);
  // náklad: sudy, bedny, kotel
  for (let i = 0; i < 22; i++) { const x = rnd(-7.4, 9.6), z = rnd(-2, 2), l = rnd() > .5; solid.push([cyl(.32, .32, .95, 12), M4([x, 1.63 + (l ? 0 : .15), z], l ? [PI / 2, 0, rnd(3)] : [0, rnd(3), 0]), [0x8d5a3a, 0x6f7a6c, 0xa8663e][i % 3], .2]); }
  for (let i = 0; i < 16; i++) { const s = rnd(.6, 1.1); solid.push([box(s, s, s), M4([rnd(-7.6, 9.8), 1.3 + s / 2, rnd(1.2, 2) * (i % 2 ? 1 : -1)], [0, rnd(2), rnd(-.1, .1)]), 0x9b7a50, .2]); }
  solid.push([cyl(1.25, 1.25, 4.4, 20), M4([-11.6, 2.6, -1.8], [0, 0, PI / 2]), 0x7c5a48], [box(2, 1.4, 1.1), M4([-17.2, 2, 1.2]), 0x71655a], [cyl(.5, .5, 1.6, 14), M4([-17, 3.5, 1.2]), 0x86705a]);
  for (let i = 0; i < 6; i++) det.push([tube([[-12 + i * .5, 3.2, -1.2], [-12 + i * .5, 4.4, -1 + i * .2], [-14 + i * .3, 5, 1.5]], .06, 12, 5), null, 0x9a7a4a]);

  SHIP.m.copy(M4([0, SEA - 1.15, 0], [.21, .32, -.035])); SHIP.inv.copy(SHIP.m).invert(); 
  const o = rez();
  const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(SHIP.m);
  const add = (it, m) => { const x = new THREE.Mesh(mg(it), m); x.castShadow = x.receiveShadow = true; g.add(x); return x.geometry; };
  const gh = add(hull, mat({ ...o, color: 0xe8ded6 }, { hull: 1 })), gs = add(solid, mat({ ...o, color: 0xffffff })); add(det, mat({ ...o, color: 0xf0e6da }));
  scene.add(g);
  // trojúhelníky pro kolize a pro osazení nárůstem
  const T = [...gh.attributes.position.array, ...gs.attributes.position.array]; SHIP.tris = new Float32Array(T); SHIP.n = T.length / 9;
  return [gh, gs];
}

// ---------- kolize ----------
const tr = new THREE.Triangle(), cp = V3(), lp = V3(), ray = new THREE.Ray();
export function collide(p, r) { // vytlačí kouli z vraku a ze dna; vrací, zda došlo k dotyku
  let hit = false; lp.copy(p).applyMatrix4(SHIP.inv); const T = SHIP.tris;
  const [bx, by, bz] = loc.dosah; if (abs(lp.x) < bx && abs(lp.z) < bz && lp.y < by && lp.y > -4) {
    for (let it = 0; it < 2; it++) for (let i = 0; i < T.length; i += 9) {
      if (min(T[i], T[i + 3], T[i + 6]) > lp.x + r || max(T[i], T[i + 3], T[i + 6]) < lp.x - r || min(T[i + 1], T[i + 4], T[i + 7]) > lp.y + r || max(T[i + 1], T[i + 4], T[i + 7]) < lp.y - r || min(T[i + 2], T[i + 5], T[i + 8]) > lp.z + r || max(T[i + 2], T[i + 5], T[i + 8]) < lp.z - r) continue;
      tr.a.fromArray(T, i); tr.b.fromArray(T, i + 3); tr.c.fromArray(T, i + 6); tr.closestPointToPoint(lp, cp);
      const d = cp.distanceTo(lp); if (d < r && d > 1e-5) { lp.sub(cp).multiplyScalar(r / d).add(cp); hit = true; }
    }
    if (hit) p.copy(lp).applyMatrix4(SHIP.m);
  }
  for (const [x, y, z, R] of loc.rocks) { const d = hypot(p.x - x, p.y - y, p.z - z); if (d < R + r) { const k = (R + r) / d; p.set(x + (p.x - x) * k, y + (p.y - y) * k, z + (p.z - z) * k); hit = true; } }
  if (loc.tlak?.(p, r)) hit = true;
  if (loc.meze) { const [a, b, c, d] = loc.meze; p.x = max(a + r, min(b - r, p.x)); p.z = max(c + r, min(d - r, p.z)); }
  // dno: na mírném svahu vytlačí nahoru, u stěny do strany
  for (let i = 0; i < 4; i++) { const h = ground(p.x, p.z), pen = h + r - p.y; if (pen <= 0) break; hit = true; const e = .3, gx = (ground(p.x + e, p.z) - h) / e, gz = (ground(p.x, p.z + e) - h) / e, q = min(pen, 1.2) / (1 + gx * gx + gz * gz); p.x -= gx * q; p.z -= gz * q; p.y += q; }
  const h = ground(p.x, p.z) + r * .3; if (p.y < h) p.y += min(h - p.y, .25);
  return hit;
}
export function castRay(o, d, far) { // vzdálenost k vraku nebo dnu ve směru d (pro kameru)
  ray.origin.copy(o).applyMatrix4(SHIP.inv); ray.direction.copy(d).transformDirection(SHIP.inv); const T = SHIP.tris; let best = far;
  if (abs(ray.origin.x) < loc.dosah[0] + 5 && abs(ray.origin.z) < loc.dosah[2] + 5) for (let i = 0; i < T.length; i += 9) {
    tr.a.fromArray(T, i); tr.b.fromArray(T, i + 3); tr.c.fromArray(T, i + 6);
    if (ray.intersectTriangle(tr.a, tr.b, tr.c, false, cp)) best = min(best, cp.distanceTo(ray.origin)); }
  for (let t = .4; t < best; t += .3) if (o.y + d.y * t < ground(o.x + d.x * t, o.z + d.z * t) + .15 || loc.pevne?.(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) { best = t; break; }
  return best;
}
const insideK = p => { lp.copy(p).applyMatrix4(SHIP.inv); return (lp.x > -20 && lp.x < 17 && lp.y > .1 && lp.y < 5.5 && abs(lp.z) < 4) || (lp.x > -18 && lp.x < -9.7 && lp.y > 5.4 && lp.y < 8.7 && abs(lp.z) < 3.1) ? 1 : 0; };

// ---------- útes a porost ----------
export function branch(it, a, dir, len, r, dep, flat, c) {
  const b = a.clone().addScaledVector(dir, len); const g = cyl(r * .72, r, len, 4, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir)); const m = a.clone().lerp(b, .5);
  it.push([g.translate(m.x, m.y, m.z), null, new THREE.Color(c).lerp(new THREE.Color(0xffffff), (4 - dep) * .09)]);
  if (dep > 1) for (let i = 0; i < 3; i++) { const d = dir.clone().add(V3(rnd(-.8, .8), rnd(.05, .55), flat ? rnd(-.05, .05) : rnd(-.8, .8))).normalize(); branch(it, b, d, len * rnd(.65, .9), r * .7, dep - 1, flat, c); }
}
export function inst(scene, geo, m, list, shadow) {
  const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach(([mt, c], i) => { o.setMatrixAt(i, mt); o.setColorAt(i, new THREE.Color(c ?? 0xffffff)); });
  o.castShadow = !!shadow; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o;
}
export function rocks(scene, L) {
  const rock = k => { const g = new THREE.IcosahedronGeometry(1, LOW ? 4 : 6), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = fbm(v.x * 1.3 + k * 9 + 20, v.y * 1.3 + v.z * 1.7 + 20, 4); v.multiplyScalar(.62 + n * .85); p.setXYZ(i, v.x, v.y * .8, v.z); } smooth(g); return mg([[g, null, 0xffffff]], .7); };
  const rt = tex(256, (u, v) => { const a = tile((x, y) => fbm(x * 9 + 4, y * 9 + 4, 5), u, v), b = tile((x, y) => fbm(x * 30 + 4, y * 30, 3), u, v); return [.42 + a * .55 - b * .25, .40 + a * .42 - b * .2, .34 + a * .4 - b * .15]; }, 1);
  const rm = mat({ map: rt, bumpMap: rt, bumpScale: 6 });
  L.forEach((l, k) => inst(scene, rock(k), rm, l, true));
}
function makeReef(scene, wreckGeo) {
  const L = [[], [], []];
  for (let i = 0; i < 190; i++) { const x = rnd(-75, 75), z = i < 130 ? rnd(-62, -12) : rnd(-30, 45), y = ground(x, z); const s = i < 130 ? rnd(.5, 3.2) : rnd(.25, 1.1); if (hypot(x * .8, z * 2) < 25) continue;
    L[i % 3].push([M4([x, y + s * .1, z], [rnd(.6), rnd(6), rnd(.6)], [s, s * rnd(.7, 1.2), s]), [0xcabfae, 0xb59aa0, 0xa9ad86, 0xc9a58b][i % 4]]); if (s > .8) loc.rocks.push([x, y + s * .1, z, s * .92]); }
  rocks(scene, L);

  const kinds = [];
  const K = (n, f, sway) => { const it = []; f(it); kinds.push({ g: mg(it), m: mat({ vertexColors: true, roughness: .75 }, sway ? { sway } : {}), n, l: [] }); };
  K('paroh', it => { for (let i = 0; i < 6; i++) branch(it, V3(rnd(-.12, .12), 0, rnd(-.12, .12)), V3(rnd(-.6, .6), 1, rnd(-.6, .6)).normalize(), .3, .05, 3, false, 0xffffff); });
  K('vejir', it => { for (let i = 0; i < 3; i++) branch(it, V3(rnd(-.05, .05), 0, 0), V3(rnd(-.5, .5), 1, 0).normalize(), .4, .034, 4, true, 0xffffff); }, .10);
  K('houba', it => { for (let i = 0; i < 6; i++) { const h = rnd(.35, .95), r = rnd(.07, .13); it.push([lathe([[r * .7, 0], [r, h * .6], [r * 1.12, h], [r * .8, h], [r * .6, h * .5]], 10), M4([rnd(-.2, .2), 0, rnd(-.2, .2)], [rnd(-.25, .25), 0, rnd(-.25, .25)]), 0xffffff, .15]); } });
  K('mozek', it => { const g = new THREE.IcosahedronGeometry(.42, LOW ? 4 : 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .05 * sin(x * 38 + 5 * sin(z * 14)) + .03 * sin(z * 34 + 4 * sin(y * 13)); p.setXYZ(i, x * k, y * k * .75, z * k); } smooth(g); it.push([g, null, 0xffffff]); });
  K('sasanka', it => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .02 + .2 * Math.sqrt(i / 26), h = rnd(.26, .4); it.push([new THREE.CylinderGeometry(.013, .024, h, 3, 3, true).translate(0, h / 2, 0), M4([cos(a) * r, 0, sin(a) * r], [sin(a) * r * 3, 0, -cos(a) * r * 3]), i % 5 ? 0xffffff : 0xd8c0ff]); } }, .55);
  K('trava', it => { for (let i = 0; i < 12; i++) { const h = rnd(.5, 1.3); it.push([new THREE.PlaneGeometry(.045, h, 1, 5).translate(0, h / 2, 0), M4([rnd(-.25, .25), 0, rnd(-.25, .25)], [0, rnd(3), rnd(-.12, .12)]), 0xffffff, .25]); } }, .28);
  kinds[5].m.side = THREE.DoubleSide;
  const pal = [[0xc99468, 0xcfc0a0, 0xa87c8c, 0xd8cfc0], [0xb8405a, 0xc86a44, 0x8c4a7c, 0xb98a4a], [0xc8a050, 0xc0704a, 0x8c6a94], [0x8f8a5a, 0xa8845c, 0x94707a], [0xe0d4c0, 0xc9c4a4, 0xd8a4ac], [0x5f7a3a, 0x748444, 0x4f6a48]];
  const up = V3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), put = (k, p, n, s) => { qa.setFromUnitVectors(up, n); qb.setFromAxisAngle(up, rnd(6.3)); kinds[k].l.push([new THREE.Matrix4().compose(p, qa.clone().multiply(qb), V3(s, s, s)), pal[k][floor(rnd(pal[k].length))]]); };
  for (let i = 0; i < 1500; i++) { const x = rnd(-62, 62), z = rnd(-58, 26), y = ground(x, z), r = ss(-29, -22, y); if (rnd() > .12 + r) continue;
    const e = .5, n = V3(ground(x - e, z) - ground(x + e, z), 1, ground(x, z - e) - ground(x, z + e)).normalize(); const t = rnd();
    put(r < .15 ? (t < .8 ? 5 : 3) : t < .3 ? 0 : t < .45 ? 1 : t < .6 ? 2 : t < .75 ? 3 : t < .85 ? 4 : 5, V3(x, y - .05, z), n.lerp(up, .4).normalize(), rnd(.6, 1.9)); }
  // nárůst na vraku: náhodné body na povrchu
  const a = V3(), b = V3(), c = V3(), T = SHIP.tris, mid = V3(1, 1.5, 0);
  for (let i = 0; i < 9000; i++) { const k = floor(rnd(SHIP.n)) * 9; a.fromArray(T, k); b.fromArray(T, k + 3); c.fromArray(T, k + 6); const ab = b.clone().sub(a), ac = c.clone().sub(a), n = ab.clone().cross(ac), area = n.length(); if (rnd() * 2.4 > area) continue; n.divideScalar(area);
    let s = rnd(), t = rnd(); if (s + t > 1) { s = 1 - s; t = 1 - t; } const p = a.clone().addScaledVector(ab, s).addScaledVector(ac, t);
    if (abs(n.y) > .75) { if (n.y < 0) n.negate(); if (p.y < 1) continue; } else if (n.dot(p.clone().sub(mid).setY(0)) < 0) n.negate();
    if (p.y > .3 && p.y < 5.4 && abs(p.z) < half(p.x / HL, sat(p.y / 6.5)) - .3 && p.x < 18) continue;
    p.applyMatrix4(SHIP.m); n.transformDirection(SHIP.m); if (p.y < ground(p.x, p.z)) continue;
    const cl = fbm(p.x * .42 + 30, p.z * .42 + p.y * .5 + 30, 2); if (cl < (n.y > .5 ? .40 : .47) || rnd() > .55) continue; const q = sat(noise(p.x * .8 + 50, p.z * .8 + p.y + 50) * 1.3 - .15 + rnd(-.15, .15)); put(q < .24 ? 1 : q < .42 ? 2 : q < .62 ? 4 : q < .8 ? 0 : 3, p, n.lerp(up, n.y > .5 ? .5 : .12).normalize(), rnd(.2, .5) + rnd() ** 4 * .7); }
  kinds.forEach(k => inst(scene, k.g, k.m, LOW ? k.l.filter((_, i) => i % 5 < 3) : k.l, false));
}

// ---------- živočichové ----------
export const body = (c1, c2, c3, h, tail) => { const L = [[-.5, .02, .03], [-.42, .06, h * .42], [-.25, .095, h * .85], [-.05, .1, h], [.18, .07, h * .72], [.36, .03, h * .3], [.46, .015, h * .2]];
      const g = loft(L, 10).toNonIndexed(), p = g.attributes.position, C = [], a = new THREE.Color(c1), b = new THREE.Color(c2), d = new THREE.Color(c3), k = new THREE.Color();
      g.computeVertexNormals(); for (let i = 0; i < p.count; i++) { k.copy(b).lerp(a, ss(-h * .5, h * .4, p.getY(i))); if (tail && abs(p.getZ(i) + .12) < .07) k.copy(d); C.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return mg([[g, null], [fin([[.42, 0], [.68, h * .85], [.6, 0], [.68, -h * .85]]), null, c3], [fin([[-.2, h * .8], [.0, h * 1.5], [.3, h * .5]]), null, c3], [fin([[0, -h * .8], [.15, -h * 1.35], [.3, -h * .5]]), null, c3], [new THREE.SphereGeometry(.028, 6, 5), M4([.06, h * .18, -.37]), 0x101010], [new THREE.SphereGeometry(.028, 6, 5), M4([-.06, h * .18, -.37]), 0x101010]]); };
export const school = (scene, n, g, size, R, path, sp) => { const o = new THREE.InstancedMesh(g, mat({ vertexColors: true, roughness: .38, metalness: .12, side: THREE.DoubleSide }, { wag: { a: -.35, b: .6, s: 11, k: 4, m: .13 } }), n); o.frustumCulled = false; scene.add(o);
      return { o, path, sp, f: Array.from({ length: n }, () => { const v = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(pow(rnd(), .4)); return { o: V3(v.x * R[0], v.y * R[1], v.z * R[2]), p: V3(), v: V3(0, 0, -1), a: rnd(6.3), s: size * rnd(.75, 1.25), flee: V3(), ok: 0 }; }) }; };
const fm = new THREE.Object3D(), fq = V3();
export function swim(list, t, dt, dv) {
  const m = fm, q = fq;
    for (const S of list) { const c = S.path(t), k = S.sp;
      S.f.forEach((f, i) => { const a = t * .25 * k + f.a, ca = cos(a * .5), sa = sin(a * .5);
        q.set(c[0] + f.o.x * ca - f.o.z * sa, c[1] + f.o.y + .3 * sin(a * 2.3), c[2] + f.o.x * sa + f.o.z * ca);
        const d = f.p.distanceTo(dv); if (d < 3.2) f.flee.add(f.p.clone().sub(dv).multiplyScalar((3.2 - d) * dt * 3 / max(d, .3))); f.flee.multiplyScalar(1 - min(1, dt * .8)); q.add(f.flee); q.y = max(q.y, ground(q.x, q.z) + .4);
        if (f.ok) { q.sub(f.p); f.v.lerp(q.clone().divideScalar(max(dt, .004)), min(1, dt * 4)); f.p.add(q); } else { f.p.copy(q); f.ok = 1; }
        m.position.copy(f.p); if (f.v.lengthSq() > 1e-4) m.lookAt(q.copy(f.p).sub(f.v)); m.scale.setScalar(f.s); m.updateMatrix(); S.o.setMatrixAt(i, m.matrix); });
      S.o.instanceMatrix.needsUpdate = true; }
}
class Fishes {
  constructor(scene) {
    this.s = [];
    const mk = (...a) => this.s.push(school(scene, ...a));
    mk(170, body(0xf2a92a, 0xffe28a, 0xffc93c, .17, 0), .34, [4.5, 1.6, 4], t => [-13 + 6 * sin(t * .13), -19.5 + 1.2 * sin(t * .21), 3 + 5 * cos(t * .13)], .8);
    mk(200, body(0x4d7f92, 0xe8f4f2, 0x8fb4b8, .11, 0), .42, [7, 2.2, 7], t => [22 * cos(t * .06), -14 + 3 * sin(t * .1), 20 * sin(t * .06)], 1.3);
    mk(60, body(0xe8582c, 0xf08a4a, 0xffffff, .2, 1), .24, [2.6, .9, 2.2], t => [12 + 1.5 * sin(t * .2), -24 + .5 * sin(t * .33), -4.5 + cos(t * .17)], .5);
    mk(50, body(0x2f5fc8, 0x7a5ad0, 0xf2d13c, .22, 0), .38, [14, 2.5, 5], t => [6 * sin(t * .04), -18.5, -31 + 2 * cos(t * .05)], .6);
    // žraloci
    const sh = mg([[(() => { const g = loft([[-1.25, .02, .02, .02], [-1.1, .13, .1, .02], [-.8, .22, .2], [-.35, .27, .29], [.1, .24, .27], [.6, .13, .15], [1, .055, .07], [1.15, .03, .06]], 16).toNonIndexed(), p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const k = ss(-.09, .03, p.getY(i)); C.push(lerp(.78, .20, k), lerp(.82, .27, k), lerp(.80, .31, k)); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; })()],
      [fin([[1.05, 0], [1.55, .62], [1.38, .1], [1.42, -.26]], .025), null, 0x39474e], [fin([[-.3, .24], [.08, .72], [.12, .2]], .03), null, 0x39474e], [fin([[.7, .1], [.85, .26], [.88, .08]], .02), null, 0x39474e],
      ...[1, -1].map(s => [fin([[-.45, 0], [.05, .78], [.02, 0]], .03), M4([s * .2, -.1, 0], [0, 0, -s * 1.9]), 0x39474e]), ...[1, -1].map(s => [new THREE.SphereGeometry(.026, 8, 6), M4([s * .175, .05, -.96]), 0x050505])], 1);
    this.sh = [0, 1].map(i => { const o = new THREE.Mesh(sh, mat({ vertexColors: true, roughness: .5 }, { wag: { a: -.5, b: 1.5, s: 3.2, k: 1.6, m: .3 } })); o.scale.setScalar(1.05 + .25 * i); o.castShadow = true; scene.add(o); return o; });
    // želva
    const T = this.tu = new THREE.Group(), tm = mat({ vertexColors: true, roughness: .6 }), add = (it, par = T) => { const o = new THREE.Mesh(mg(it, 1), tm); o.castShadow = true; par.add(o); return o; };
    const shell = new THREE.SphereGeometry(.5, 24, 16).toNonIndexed(), sp = shell.attributes.position, sc = []; for (let i = 0; i < sp.count; i++) { const k = abs(sin(sp.getX(i) * 11)) * abs(sin(sp.getZ(i) * 9 + (abs(sp.getX(i)) > .15 ? 1.2 : 0))) > .22 ? 1 : .45; const y = sp.getY(i) > -.03; sc.push((y ? .42 : .8) * k, (y ? .31 : .72) * k, (y ? .13 : .45) * k); } shell.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    add([[shell, M4([0, 0, 0], [0, 0, 0], [.95, .42, 1.15])], [new THREE.SphereGeometry(.13, 12, 10), M4([0, .02, -.72], [0, 0, 0], [.9, .85, 1.35]), 0x7a7a42], [new THREE.SphereGeometry(.022, 6, 6), M4([.1, .05, -.8]), 0x080808], [new THREE.SphereGeometry(.022, 6, 6), M4([-.1, .05, -.8]), 0x080808]]);
    this.fl = [[1, -.38, .85], [-1, -.38, .85], [1, .5, .4], [-1, .5, .4]].map(([s, z, l]) => { const g = new THREE.Group(); g.position.set(s * .36, -.03, z); T.add(g); add([[new THREE.SphereGeometry(.5, 12, 8), M4([s * l * .45, 0, .12 * l], [0, -s * .5, 0], [l, .05, .3 * l + .08]), 0x6f7440]], g); return { g, s, l }; });
    scene.add(T);
  }
  update(t, dt, dv) {
    swim(this.s, t, dt, dv);
    this.sh.forEach((o, i) => { const P = t => { const a = t * .085 * (i ? -1 : 1) + i * 2.5, R = 25 + 6 * i; return V3(R * cos(a), -20.5 + 3.5 * i + 1.6 * sin(a * 2), (R - 5) * sin(a) + 3); }; o.position.copy(P(t)); o.position.y = max(o.position.y, ground(o.position.x, o.position.z) + 2); o.lookAt(o.position.clone().multiplyScalar(2).sub(P(t + .3))); });
    const P = t => V3(-4 + 15 * cos(t * .07), -15.5 + 2 * sin(t * .15), -9 + 9 * sin(t * .07)); this.tu.position.copy(P(t)); this.tu.lookAt(P(t).multiplyScalar(2).sub(P(t + .5)));
    this.fl.forEach(({ g, s, l }) => { const w = sin(t * 1.9 + (l < .5 ? 1.5 : 0)); g.rotation.z = s * w * (l > .5 ? .6 : .25); g.rotation.y = s * .25 * cos(t * 1.9); });
  }
}

// ---------- loď na hladině a spouštěcí lano ----------
export const LINE = { top: V3(), bot: V3() };
export function makeBoat(scene, bot = [16.2, deckY(.7) + 3.2, 0]) {
  LINE.bot.set(...bot).applyMatrix4(SHIP.m); LINE.top.set(LINE.bot.x + 3, 0, LINE.bot.z + 5);
  const b = new THREE.Group(), R = [[-4.6, .05, .1, .5], [-3.6, .9, .55, .2], [-2, 1.45, .8], [1, 1.6, .85], [4, 1.45, .75], [4.05, .01, .01]];
  b.add(new THREE.Mesh(mg([[loft(R, 18), null, 0xb83a2a], [box(.5, .9, .12), M4([0, -.9, 3.9]), 0x3a3a3a], [new THREE.TorusGeometry(.22, .05, 6, 12), M4([0, -1.15, 4.2]), 0xc8a050]]), mat({ vertexColors: true, roughness: .5 })));
  const la = []; for (const s of [-.24, .24]) la.push([rod([1.75 + 0, .4, 1 + s], [1.95, -1.9, 1 + s], .025), null, 0xe8e8e8]); for (let i = 0; i < 6; i++) la.push([rod([1.78 + i * .03, -.1 - i * .34, .76], [1.78 + i * .03, -.1 - i * .34, 1.24], .02), null, 0xe8e8e8]);
  b.add(new THREE.Mesh(mg(la), mat({ vertexColors: true })));
  b.position.copy(LINE.top).add(V3(-3.4, .15, -1)); scene.add(b);
  const it = [[rod(LINE.top.toArray(), LINE.bot.toArray(), .022, 6), null, 0xf2f0e6]], L = LINE.bot.clone().sub(LINE.top);
  for (let d = 5; d < -LINE.bot.y; d += 5) { const p = LINE.top.clone().addScaledVector(L, d / -LINE.bot.y); it.push([box(.05, .3, .22), M4(p.toArray()), d === 5 ? 0xff4f2a : 0xf5d742]); }
  it.push([new THREE.SphereGeometry(.38, 16, 12), M4([LINE.top.x, -.05, LINE.top.z]), 0xff4f2a]);
  scene.add(new THREE.Mesh(mg(it), mat({ vertexColors: true })));
  return b;
}

// ---------- předměty ----------
const BR = 0xd9a441, DK = 0x7a5524;
// uvnitr: k předmětu se musí do vraku (jen s vrakovou kvalifikací); at: souřadnice v lodi, dno: položit na dno
const ITEMS = [
  { id: 'zvon', name: 'Lodní zvon', where: 'příď', cena: 9000, at: [16.75, deckY(.7) + 1.5, 0], f: () => [[lathe([[.0, .38], [.1, .38], [.15, .3], [.17, .12], [.21, .03], [.27, -.03], [.25, -.05], [.18, .02], [.1, .2]], 28), null, BR], [new THREE.SphereGeometry(.05, 10, 8), M4([0, -.06, 0]), DK], [new THREE.TorusGeometry(.06, .02, 6, 14), M4([0, .43, 0]), BR]] },
  { id: 'okenko', name: 'Lodní okénko', where: 'dno u šroubu', cena: 4000, at: [-26.5, 0, 3.5], dno: .55, f: () => [[new THREE.TorusGeometry(.25, .055, 10, 30), null, BR], [cyl(.23, .23, .02, 26), M4([0, 0, 0], [PI / 2, 0, 0]), 0x8fc4c4], ...Array.from({ length: 8 }, (_, i) => [new THREE.SphereGeometry(.024, 8, 6), M4([.25 * cos(i * PI / 4), .25 * sin(i * PI / 4), .05]), DK])] },
  { id: 'kompas', name: 'Lodní kompas', where: 'paluba na zádi', cena: 6000, at: [-20.6, deckY(-.9) + .8, 0], f: () => [[cyl(.13, .2, .5, 18), M4([0, -.2, 0]), DK], [cyl(.21, .17, .16, 24), M4([0, .1, 0]), BR], [new THREE.SphereGeometry(.18, 20, 10, 0, PI * 2, 0, PI / 2), M4([0, .17, 0], [0, 0, 0], [1, .55, 1]), 0xa9d4d6], [new THREE.SphereGeometry(.07, 10, 8), M4([.27, .1, 0]), 0xb82a1a], [new THREE.SphereGeometry(.07, 10, 8), M4([-.27, .1, 0]), 0x2a7a4a]] },
  { id: 'jmenovka', name: 'Deska se jménem', where: 'dno u přídě', cena: 4000, at: [15, 0, 8.5], dno: .45, f: () => [[box(1.1, .3, .04), null, 0x6a4a2a], [box(1.02, .22, .05), null, 0x2a4a5a], ...[-.42, -.3, -.18, -.06, .06, .18, .3, .42].map((x, i) => [box(i % 3 ? .06 : .075, .13, .06), M4([x, 0, 0]), BR])] },
  { id: 'sextant', name: 'Sextant', where: 'kapitánský můstek', cena: 14000, uvnitr: true, at: [-11.2, 9.65, -1.3], f: () => [[new THREE.TorusGeometry(.26, .022, 8, 24, PI / 2.6), M4([0, .08, 0], [0, 0, -PI / 2 - PI / 5.2]), BR], [rod([0, .1, 0], [-.15, -.14, 0], .017), null, BR], [rod([0, .1, 0], [.15, -.14, 0], .017), null, BR], [rod([0, .1, .02], [.04, -.2, .02], .02), null, DK], [cyl(.035, .045, .2, 12), M4([.04, .06, .06], [0, 0, PI / 2]), DK], [box(.07, .09, .015), M4([0, .13, .03]), 0xcfe6ea]] },
  { id: 'lucerna', name: 'Palubní lucerna', where: 'přední nákladový prostor', cena: 7000, uvnitr: true, at: [8.6, 2.0, 0], f: () => [[cyl(.15, .17, .07, 16), M4([0, -.22, 0]), BR], [cyl(.12, .12, .3, 16), M4([0, -.03, 0]), 0xffd79a], [cyl(.05, .16, .14, 16), M4([0, .19, 0]), BR], [new THREE.TorusGeometry(.13, .013, 6, 20), M4([0, .3, 0]), DK], ...[0, 1, 2, 3].map(i => [rod([.13 * cos(i * PI / 2), -.2, .13 * sin(i * PI / 2)], [.13 * cos(i * PI / 2), .14, .13 * sin(i * PI / 2)], .012), null, BR])] },
  { id: 'truhlicka', name: 'Kapitánova truhlička', where: 'kajuta v nástavbě', cena: 20000, uvnitr: true, at: [-11.3, 6.35, 1.7], f: () => [[box(.5, .24, .32), M4([0, -.05, 0]), 0x5a3a20], [cyl(.16, .16, .5, 18), M4([0, .07, 0], [0, 0, PI / 2], [1, 1, 1]), 0x6a4626], ...[-.18, .18].map(x => [box(.05, .3, .34), M4([x, -.02, 0]), BR]), [box(.08, .1, .02), M4([0, .02, .17]), BR]] },
  { id: 'telegraf', name: 'Strojní telegraf', where: 'strojovna v podpalubí', cena: 28000, uvnitr: true, at: [-14.6, 2.1, -.1], f: () => [[cyl(.06, .1, .8, 14), M4([0, -.2, 0]), BR], [cyl(.16, .18, .06, 18), M4([0, -.62, 0]), DK], [cyl(.27, .27, .13, 28), M4([0, .36, 0], [PI / 2, 0, 0]), BR], [cyl(.22, .22, .15, 28), M4([0, .36, 0], [PI / 2, 0, 0]), 0xf2ead2], [rod([0, .36, .09], [.13, .56, .09], .015), null, 0xb82a1a], [rod([0, .36, 0], [-.12, .75, 0], .025), null, BR]] },
];
// drobnosti kolem vraku, při každém ponoru jinde
const DROB = [
  ['Porcelánový talíř', 800, () => [[lathe([[0, -.02], [.09, -.02], [.17, .02], [.175, .03], [.1, 0], [0, -.005]], 24), M4([0, 0, 0], [.9, 0, 0]), 0xf2f0e6]]],
  ['Stará láhev', 600, () => [[lathe([[0, -.16], [.055, -.16], [.058, -.02], [.05, .03], [.02, .08], [.02, .15], [.026, .16], [0, .16]], 16), M4([0, 0, 0], [0, 0, .7]), 0x3f8a5a]]],
  ['Mosazný ventil', 1200, () => [[new THREE.TorusGeometry(.12, .022, 8, 22), null, BR], [rod([-.12, 0, 0], [.12, 0, 0], .014), null, BR], [rod([0, -.12, 0], [0, .12, 0], .014), null, BR], [cyl(.03, .04, .16, 12), M4([0, 0, -.08], [PI / 2, 0, 0]), DK]]],
  ['Plechový hrnek', 500, () => [[lathe([[0, -.07], [.06, -.07], [.065, .07], [.058, .07], [.055, -.06]], 18), M4([0, 0, 0], [0, 0, 1.1]), 0xb8c4c8], [new THREE.TorusGeometry(.04, .009, 6, 14, PI), M4([.0, -.065, 0], [0, 0, PI]), 0xb8c4c8]]],
];
const overK = (x, y, z, m = 0) => (x > -20 && x < 17 && y > .1 && y < 5.4 - m && abs(z) < 4) || (x > -18 && x < -9.7 && y > 5.3 && y < 8.7 && abs(z) < 3.1) || (x > -14.2 && x < -9.7 && y >= 8.7 && y < 11.3 && abs(z) < 2.7);

export function makeItems(scene, ITEMS, DROB, kde, where, w) { // kde(n): náhodné místo pro drobnost ve světě
  const mk = (o, k) => { const g = new THREE.Group(), m = mat({ vertexColors: true, roughness: .3, metalness: .45, emissive: 0x7a4a10, emissiveIntensity: .35 }); g.add(new THREE.Mesh(mg(o.f()), m)); scene.add(g); return { ...o, g, m, k, y: 0, got: false, gone: false }; };
  const put = (i, at, dno) => { i.g.position.set(...at); if (!i.w) i.g.position.applyMatrix4(SHIP.m); if (dno) i.g.position.y = ground(i.g.position.x, i.g.position.z) + dno; i.y = i.g.position.y; };
  const big = ITEMS.map((o, k) => { const i = mk(o, k); put(i, o.at, o.dno); return i; });
  const small = Array.from({ length: 8 }, (_, k) => { const [name, cena, f] = DROB[k % 4]; return mk({ id: 'd' + k, name, cena, f, drobnost: true, where, w }, k + 20); });
  const t = V3();
  // nový ponor: už vylovené zmizí, rozházejí se 4 drobnosti (jen tam, kam se dá doplavat)
  const deal = found => { big.forEach(i => { i.got = false; i.gone = found.includes(i.id); i.g.visible = !i.gone; }); const ch = small.map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    ch.forEach((i, n) => { i.got = false; i.gone = n >= 4; i.g.visible = !i.gone; if (i.gone) return; for (let q = 0; q < 40; q++) { put(i, kde(n), .3); t.copy(i.g.position); t.y += .35; const c = t.clone(); if (!collide(c, .42) || c.distanceTo(t) < .25) break; } }); };
  return { all: [...big, ...small], deal };
}

export { HL, hx, sheer, half, deckY };
export const karolina = { id: 'karolina', name: 'Vrak Karolina', hloubka: 30, D: [12, 33, 30, 14], uvod: 'Parník leží ve 30\u00a0metrech. Vynes, co najdeš kolem něj, a\u00a0muzeum ti zaplatí. Dovnitř plav, až na to budeš mít kurz a\u00a0výstroj.',
  vtip: 'Kotva zůstane tam. Do auta se nevejde.',  dolu: 'Sleduj lano dolů na příď', lano: 'Lano k lodi', zpet: 'Zpátky na palubě', hotovo: ['Karolina je kompletní', 'Všech osm předmětů je v\u00a0muzeu.'], drobne: 'Drobnosti kolem vraku se při každém ponoru objeví jinde a\u00a0platí se pokaždé.',
  ITEMS, ground: groundK, inside: insideK, overL: overK, dosah: [27, 18, 8], R: 52, kal: .5, sed: 8, motor: true, minD: 8, tab: [18, 21, 24, 27, 30, 33], bonus: [1000, 2500], odvoz: 'Loď tě veze do komory.', stred: 'k\u00a0vraku', slunce: [0, -26, 0, 30, 24], boxes: [[-20.5, .1, -4], [17.5, 5.55, 4], [-18, 5.4, -3.1], [-9.6, 8.7, 3.1]],
  voda: { uExt: [.115, .043, .036], uSunK: [.052, .019, .014], uDeep: [.003, .028, .052], uShal: [.05, .44, .52], uGlow: [.05, .17, .16], uDk: .04 }, kalC: [.05, .11, .10],
  blizko: p => { lp.copy(p).applyMatrix4(SHIP.inv); return hypot(max(0, abs(lp.x) - 23), max(0, lp.y - 9, -lp.y), max(0, abs(lp.z) - 4.4)); }, // vzdálenost k vraku kvůli skřípání
  menu: (t, S, c, l) => { const a = t * .05 + 1.1, b = .55 + .22 * sin(t * .06), w = innerWidth > 700; S.pos.set(20 + 2.4 * cos(a * 2), -21.5 + sin(a * 3) * .5, 4 + 2.4 * sin(a * 2)); S.yaw = -a * 2 - PI; c.set(27 * cos(b) + 2, -21.5 + 1.2 * sin(t * .1), 22 * sin(b) + 8); l.set(w ? 3 : 9, w ? -24 : -27, -1); },
  build(scene) { makeGround(scene); const w = makeWreck(scene); makeReef(scene, w); const I = makeItems(scene, ITEMS, DROB, n => V3(-24 + Math.random() * 44, 0, (n % 2 ? 1 : -1) * (6.5 + Math.random() * 6)).toArray(), 'kolem vraku');
    const F = [new Fishes(scene), new More(scene)]; return { fish: { update: (...a) => F.forEach(f => f.update(...a)) }, boat: makeBoat(scene), items: I.all, deal: I.deal }; } };

// ---------- otevřená lokalita ----------
// Lokalita se postaví až při prvním otevření; pak se jen schovává a ukazuje.
export let loc = karolina, ground = groundK;
export const inside = p => loc.inside(p), overL = (x, y, z) => loc.overL(x, y, z);
export const overhead = p => { lp.copy(p).applyMatrix4(SHIP.inv); return loc.overL(lp.x, lp.y, lp.z, 0); };
export function otevri(l, scene) {
  if (loc.w) loc.w.g.visible = false; loc = l; ground = l.ground; const v = k => LINE[k];
  if (!l.w) { seed = 7; l.rocks = []; SHIP.m.identity(); SHIP.inv.identity(); const g = new THREE.Group(); scene.add(g); l.w = { ...l.build(g), g }; l.F = { m: SHIP.m.clone(), tris: SHIP.tris, n: SHIP.n, top: v('top').clone(), bot: v('bot').clone() }; }
  SHIP.m.copy(l.F.m); SHIP.inv.copy(l.F.m).invert(); SHIP.tris = l.F.tris; SHIP.n = l.F.n; LINE.top.copy(l.F.top); LINE.bot.copy(l.F.bot); l.w.g.visible = true; U.uShip.value.copy(SHIP.inv); l.boxes.forEach((b, i) => U.uBox.value[i].set(...b)); voda(l.voda); return l.w;
}
export const voda = o => { for (const k in o) Array.isArray(o[k]) ? U[k].value.set(...o[k]) : U[k].value = o[k]; };
