// Lokalita Blue Hole v Dahabu: skutečné místo, model je vlastní a zmenšený.
// Podle veřejných popisů: díra asi 60 m široká a přes 100 m hluboká, sedlo v 6–7 m, Bells komín do 27 m, Arch má strop v 55 m, je na východní straně a ne přímo pod sedlem.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, sat, ss, lerp, rocks, body, school, swim, SHIP } from './svet.js';
import { mk, D, sever } from './mapka.js';
import { motivy, ZVER } from './gautsch.js';
import { perutyn, murena, trnucha, koraly, lano, kamen, cisla, N0 } from './znama.js';
const { sin, cos, PI, abs, hypot, min, max, atan2 } = Math;
const ZA = -3, WA = 4.6, BZ = -42, f3 = (a, b, c) => fbm(a + 40, b + 40, c) - .46;
const Rin = (a, y) => 20 + 4 * f3(cos(a) * 2, sin(a) * 2, 3) + 1.6 * f3(cos(a) * 9 + y * .1, sin(a) * 9 + y * .32, 4) - y * .03;
const Xout = (z, y) => 33 + 5 * f3(z * .06, 3, 3) + 1.9 * f3(z * .45, y * .3, 4) - y * .05 - 3.6 * Math.exp(-(((z - BZ) / 1.35) ** 2)) * ss(-29.5, -26, y);
const strop = (dz, x) => -55 - 5 * (dz / WA) ** 4 - .8 * f3(x * .5, dz * .8, 3);
const vrch = (x, z) => { const h = -1.5 + 1.6 * f3(x * .25, z * .25, 4) + ss(-21, -29, x) * 3.4, s = x > 0 ? ss(6.4, 3.8, abs(z - 12)) : 0; return lerp(h, -6.7 + .8 * f3(x * .4, z * .4, 3), s); };
export function groundD(x, z) { const q = hypot(x, z), a = atan2(z, x); if (q < Rin(a, -10) + 2.6) return -97; if (x > Xout(z, -10) - 2.6) return -119; if (x > 0 && abs(z - ZA) < WA + 1.6) return -98; return vrch(x, z); }
// vrací posun do volné vody, nebo null, když v ní bod je
function pevne(x, y, z, r) {
  const t = vrch(x, z) + r; if (y >= t) return null; const q = hypot(x, z), Ri = Rin(atan2(z, x), y) - r; if (q <= Ri) return null; const Xo = Xout(z, y) + r; if (x >= Xo) return null; const c = [[t - y, 0, 1, 0], [q - Ri, -x / q, 0, -z / q], [Xo - x, 1, 0, 0]];
  if (x > 8 && y < -50) { const d = z - ZA, w = WA - r, s = strop(min(abs(d), WA), x) - r; if (abs(d) <= w && y <= s) return null; if (abs(d) < WA + 1 && y < strop(min(abs(d), WA), x) + 1) { const a = max(0, abs(d) - w), b = max(0, y - s), l = hypot(a, b); return [min(l, .15), 0, -b / l, -Math.sign(d) * a / l]; } } return c.reduce((a, b) => b[0] < a[0] ? b : a);
}
function utes(scene, R) {
  const t = kamen(1.1), M = mat({ vertexColors: true, map: t, bumpMap: t, bumpScale: 3.2, roughness: .95, side: THREE.DoubleSide }), c = new THREE.Color();
  const sit = (nu, nv, F, pryc) => { const P = [], C = [], T = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, u, v] = F(i / nu, j / nv); P.push(x, y, z); T.push(u * .22, v * .22); const f = fbm(u * .5 + 60, v * .5 + 60, 3), g = fbm(u * 1.6 + 90, v * 1.6 + 90, 3); c.setHex(0xb0a07c).lerp(new THREE.Color(0x6a6248), sat(f * 2 - .55)); if (y > -45) c.lerp(new THREE.Color(g > .52 ? 0xa86a5a : g > .42 ? 0x7a8a4a : 0x9a7a9a), .5 * ss(-45, -8, y) * sat(abs(g - .46) * 9)); if (y > -.4) c.setHex(0xd0b890); C.push(c.r, c.g, c.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (pryc && [a, a + 1, b, b + 1].every(k => pryc(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]))) continue; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, M); m.receiveShadow = true; scene.add(m); };
  const okno = (x, y, z) => x > 8 && abs(z - ZA) < WA && y < strop(abs(z - ZA), x), q = LOW ? .7 : 1;
  sit(220 * q | 0, 130 * q | 0, (u, v) => { const a = (u % 1) * 2 * PI, e = Rin(a, -2), y = lerp(vrch(cos(a) * e, sin(a) * e), -98, v ** 1.15), r = Rin(a, y); return [cos(a) * r, y, sin(a) * r, u * 126, y]; }, okno);
  sit(330 * q | 0, 130 * q | 0, (u, v) => { const z = -100 + u * 200, y = lerp(vrch(Xout(z, -2), z), -120, v ** 1.15); return [Xout(z, y), y, z, z, y]; }, okno);
  sit(24, 60, (u, v) => { const k = v < .4 ? -1 : v > .6 ? 1 : (v - .5) / .1, w = k * WA, x0 = Rin(atan2(ZA + w, 20), -58) - .2, x1 = Xout(ZA + w, -58) + .2, x = lerp(x0, x1, u), s = strop(abs(w), x), y = v < .4 ? lerp(-99, s, v / .4) : v > .6 ? lerp(s, -99, (v - .6) / .4) : s, o = abs(k) === 1 ? .5 * f3(x * .5, y * .4, 3) : 0; return [x, y, ZA + w + k * max(0, o), x + v * 20, y + v * 30]; });
  // vršek útesu přichycený k hranám obou stěn
  sit(170, 230, (u, v) => { let x = -70 + u * 108, z = -100 + v * 200; const r = hypot(x, z), a = atan2(z, x), i = Rin(a, -2); if (r < i && r > i - 1.6) { x *= i / r; z *= i / r; } const o = Xout(z, -2); if (x > o && x < o + 1.6) x = o; return [x, vrch(x, z), z, x, z]; }, (x, y, z) => hypot(x, z) < Rin(atan2(z, x), -2) - .05 || x > Xout(z, -2) + .05);
  sit(20, 20, (u, v) => { const x = -26 + u * 52, z = -26 + v * 52; return [x, -96.5 + 2 * f3(x * .2, z * .2, 3), z, x, z]; }); sit(40, 40, (u, v) => { const x = 20 + u * 160, z = -120 + v * 240; return [x, -118 - u * 30, z, x, z]; });
  // Bells: puklina, kterou na několika místech přemosťují balvany
  const L = [[], [], []]; [[-4.5, 1.5], [-9, 1.25], [-13.5, 1.45], [-18.5, 1.3], [-23, 1.4]].forEach(([y, s], i) => { const x = Xout(BZ + 3, y) + .1, p = [x, y, BZ + (i % 2 ? .3 : -.3)]; L[i % 3].push([M4(p, [i, i * 2, 0], [s * .75, s * .8, s * 1.7]), 0xa8946e]); for (const k of [-1, 0, 1]) R.push([x, y, p[2] + k * s * .8, s * .72]); });
  for (const k of [0, 1]) for (let i = 0; i < 46; i++) { const v = i / 45, w = v < .42 ? -1 : v > .58 ? 1 : (v - .5) / .08, d = w * WA, X = k ? Xout(ZA + d, -58) - .1 : Rin(atan2(ZA + d, 20), -58) + .1, top = strop(abs(d), X), y = v < .42 ? lerp(-90, top, v / .42) : v > .58 ? lerp(top, -90, (v - .58) / .42) : top, s = rnd(.7, 1.15); L[i % 3].push([M4([X, y + (abs(w) < 1 ? .45 : 0), ZA + d * 1.07], [rnd(6), rnd(6), 0], [s, s * 1.3, s]), 0x9a8c6c]); }
  for (let i = 0; i < 70; i++) { const x = rnd(-26, 32), z = rnd(-60, 55), s = rnd(.3, 1); if (pevne(x, -30, z, 0) === null || abs(z - 12) < 5) continue; L[i % 3].push([M4([x, vrch(x, z), z], [rnd(6), rnd(6), 0], s), 0xa89870]); } rocks(scene, L);
  // korály: hustě na mělkých hranách a na vnější stěně, dole řídnou
  const S = [], bod = (x, y, z, n) => S.push([V3(x, y, z), n]); for (let i = 0; i < (LOW ? 700 : 1500); i++) { const z = rnd(-62, 50), y = -1.6 - rnd() ** 1.7 * 42; if (y > vrch(33, z)) continue; bod(Xout(z, y), y, z, V3(1, .1, 0)); } for (let i = 0; i < (LOW ? 220 : 520); i++) { const a = rnd(2 * PI), y = -1.6 - rnd() ** 2 * 30, r = Rin(a, y); if (y < vrch(cos(a) * r, sin(a) * r)) bod(cos(a) * r, y, sin(a) * r, V3(-cos(a), .1, -sin(a))); }
  for (let i = 0; i < 2600 && S.length < (LOW ? 1300 : 2900); i++) { const x = rnd(14, 34), z = rnd(-62, 50), y = vrch(x, z); if (y < -1 && hypot(x, z) > Rin(atan2(z, x), -2) && x < Xout(z, -2)) bod(x, y, z, V3(0, 1, 0)); } koraly(scene, S);
}
const zed = (z, y, k = .5) => [Xout(z, y) + k, y, z];
const ITEMS = [
  { id: 'dhsedlo', name: 'Sedlo', cena: 1500, where: 've východním okraji díry', at: [27, -5.2, 12], r: 9 },
  { id: 'dhbells', name: 'Komín Bells', cena: 3500, where: 've vnější stěně na severu', at: zed(BZ, -16, 1.4), r: 9 },
  { id: 'dhstena', name: 'Korálová stěna', cena: 2500, where: 'vnější stěna mezi komínem a\u00a0sedlem', at: zed(-20, -15), r: 8 },
  { id: 'dhlano', name: 'Lano freediverů', cena: 2000, where: 'uprostřed díry', at: [-7, -20, 6], r: 8 },
  { id: 'dharch', name: 'Arch shora', cena: 6000, where: 've východní stěně, foť ze 40\u00a0m', at: [20, -56, ZA], r: 23 },
].map(i => ({ ...i, foto: true }));
const ZV = [['Perutýn', 900, perutyn, 1.2, [zed(-30, -12, .6), zed(4, -14, .6), [18.4, -14, 6]].map((p, i) => [...p, i * 2])], ['Muréna obrovská', 1100, murena, 1.2, [zed(-24, -20, .3), zed(-8, -11, .3), zed(22, -10, .3)].map(p => [...p, -PI / 2])], ['Trnucha modroskvrnná', 1000, trnucha, 1.1, [[23, 12], [27, 10.6], [29, 13.4]].map(([x, z]) => [x, vrch(x, z) + .1, z, x])]];
class RybyD {
  constructor(scene) {
    this.s = [school(scene, LOW ? 120 : 320, body(0xf07a2a, 0xf8a86a, 0xf0702a, .2), .11, [1.6, 3, 9], t => [36.4, -8 + sin(t * .1), -14 + 5 * sin(t * .05)], .6), school(scene, LOW ? 60 : 130, body(0x2a6ad0, 0x9ac8f0, 0xe8c83a, .15), .26, [3, 2, 6], t => [42 + 2 * sin(t * .07), -16 + 2 * sin(t * .06), 24 * sin(t * .04)], 1.1),
      school(scene, LOW ? 60 : 120, body(0xf07a2a, 0xf8a86a, 0xf0702a, .2), .11, [3, .9, 2.4], t => [24 + 3 * sin(t * .06), -5, 12 + sin(t * .09)], .6), school(scene, 12, body(0x3a5a80, 0xa8b8c8, 0x2a4460, .24), .7, [4, 2, 6], t => [48, -24 + 3 * sin(t * .05), 20 * cos(t * .035)], 1.3)];
  }
  update(t, dt, dv) { swim(this.s, t, dt, dv); }
}
function mapa(boxEl, o) {
  boxEl.replaceChildren(); const X = x => 62 + x * 2.4, Y = y => 26 - y * 1.8, X2 = x => 216 + (x + 24) * 2.05, Z = z => 142 + z * 2.05, s = mk('svg', { viewBox: '0 0 380 262', role: 'img', 'aria-label': 'Mapka Blue Hole v řezu a shora s očíslovanými motivy' }, boxEl), H = Array.from({ length: 25 }, (_, i) => -2 - i * 4);
  mk('path', { d: D([[X(18), Y(-2)], ...H.filter(y => y > -55).map(y => [X(Rin(0, y)), Y(y)]), [X(22), Y(-55)], [X(36), Y(-55)], ...H.filter(y => y > -55).reverse().map(y => [X(Xout(0, y)), Y(y)])], 1), class: 'tr' }, s); mk('path', { d: D([[X(-18), Y(0)], ...H.map(y => [X(-Rin(PI, y)), Y(y)]), [X(-18), Y(-112)], [X(40), Y(-118)]]), class: 'dn' }, s); mk('path', { d: D([[X(-18), Y(0)], [X(52), Y(0)]]), class: 'pa' }, s);
  mk('text', { x: X(24), y: Y(-68) }, s, 'Arch'); mk('text', { x: X(24), y: Y(-77) }, s, 'strop 55\u00a0m'); mk('text', { x: X(-4), y: Y(-106) }, s, 'přes 100\u00a0m'); mk('text', { x: X(-18), y: 14 }, s, 'řez'); mk('text', { x: X2(-4), y: Z(-24) }, s, 'díra'); mk('text', { x: X2(39), y: Z(38) }, s, 'moře');
  const Q = []; for (let i = 0; i < 60; i++) { const a = i / 30 * PI; Q.push([X2(cos(a) * Rin(a, -6)), Z(sin(a) * Rin(a, -6))]); } mk('path', { d: D(Q, 1), class: 'ot' }, s); mk('path', { d: D(Array.from({ length: 52 }, (_, i) => { const z = -52 + i * 2; return [X2(Xout(z, -6)), Z(z)]; })), class: 'dn' }, s); for (const z of [7.5, 16.5]) mk('path', { d: D([[X2(18), Z(z)], [X2(33), Z(z)]]), class: 'pa' }, s); mk('circle', { cx: X2(-7), cy: Z(6), r: 4.5, class: 'lb' }, s);
  cisla(s, ITEMS, o, ([x, y, z]) => abs(z) < 10 ? [[X(x), Y(y)], [X2(x), Z(z)]] : [[X2(x), Z(z)]]); const g = mk('g', { transform: 'translate(334 0)' }, s); sever(g, X, Z, null, 32);
}
export const dahab = {
  id: 'dahab', name: 'Blue Hole', hloubka: 100, kurz: 'hloubka', foto: true, D: [8, 40, 35, 9], tab: [10, 20, 30, 35, 40], uvod: 'Skutečná díra v\u00a0útesu u\u00a0Dahabu, hlubší než sto metrů. Proslavil ji Arch, tunel do moře se stropem v\u00a055\u00a0metrech. Zahynulo tu hodně potápěčů a\u00a0jejich jména jsou na deskách na břehu. Arch jen vyfoť shora.',
  vtip: 'Do Archu na vzduch neplav.', dolu: 'Sleduj lano freediverů dolů', lano: 'Lano k hladině', zpet: 'Zpátky na břehu', hotovo: ['Blue Hole je zdokumentovaná', 'Máš všech pět snímků a\u00a0do Archu se vracet nemusíš.'], male: 'Zvířata', vykup: 'Snímky jsou v\u00a0archivu.', prazdno: 'Zatím žádný snímek', nic: 'Bez snímku, ale', ztrata: 'Fotoaparát zůstal na dně.',
  drobne: 'Zvířata jsou při každém ponoru jinde a\u00a0platí se pokaždé. Model je zmenšený a\u00a0zjednodušený podle veřejných popisů, skutečný ponor podle něj neplánuj. Arch je jen pro technické potápěče s\u00a0trimixem.', pozor: [43, 'Arch začíná v\u00a055\u00a0metrech. Vyfoť ho odsud a\u00a0stoupej'],
  ITEMS, zvirata: ZV.map(z => z[0]), ground: groundD, dosah: [0, 0, 0], R: 66, minD: 8, bonus: [1200, 2800], odvoz: 'Sanitka tě veze do komory v\u00a0Dahabu.', stred: 'k\u00a0díře', kal: .3, sed: 8, slunce: [22, -14, -8, 40, 40], boxes: N0, inside: () => 0, overL: (x, y, z) => x > 21 && x < 34 && y < -54 && abs(z - ZA) < WA, blizko: () => 99, mapa,
  tlak: (p, r) => { let n = 0; for (; n < 4; n++) { const v = pevne(p.x, p.y, p.z, r); if (!v) break; const k = min(v[0] + .002, 1.2); p.x += v[1] * k; p.y += v[2] * k; p.z += v[3] * k; } return n > 0; }, pevne: (x, y, z) => pevne(x, y, z, .15) !== null,
  voda: { uExt: [.12, .034, .026], uSunK: [.046, .0145, .0092], uDeep: [.002, .028, .085], uShal: [.05, .42, .68], uGlow: [.06, .18, .2], uDk: .026 }, kalC: [.12, .13, .11],
  menu: (t, S, c, l) => { const a = t * .04, w = innerWidth > 700; S.pos.set(38 + sin(a), -25 + .5 * sin(a * 3), -10 + 5 * sin(a)); S.yaw = .1; c.set(45, -22 + .5 * sin(a * 2), -4 + 5 * sin(a)); l.set(w ? 34 : 38, w ? -26 : -30, w ? -9 + 5 * sin(a) : -11 + 5 * sin(a)); },
  build(scene) { SHIP.tris = new Float32Array(0); SHIP.n = 0; utes(scene, this.rocks); const boat = new THREE.Group(); boat.position.set(-7, 0, 6); scene.add(boat); lano(scene, [-7, 0, 6], [-7, -30, 6], true, 0xf2c02f); const M = motivy(scene, ITEMS, ZV); M.items.slice(ITEMS.length).forEach(i => { i.where = 'na útesu'; }); return { fish: new RybyD(scene), boat, items: M.items, deal: M.deal }; },
};
