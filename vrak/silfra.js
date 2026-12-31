// Lokalita Silfra: skutečná trhlina v národním parku Þingvellir na Islandu, model je vlastní, zkrácený a zjednodušený.
// Podle veřejných popisů: sladká ledovcová voda 2–4 °C, dohlednost kolem 100 m, úseky Big Crack, Hall, Cathedral a Lagoon, park dovoluje nejvýš 18 m.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, mg, box, rod, sat, ss, lerp, rocks, inst, SHIP } from './svet.js';
import { mk, D, sever } from './mapka.js';
import { motivy } from './gautsch.js';
import { siven, lano, kamen, cisla, N0 } from './znama.js';
const { sin, cos, PI, abs, hypot, min, max } = Math;
const krivka = (P, z) => { for (let i = 1; i < P.length; i++) if (z < P[i][0]) return lerp(P[i - 1][1], P[i][1], ss(P[i - 1][0], P[i][0], z)); return P.at(-1)[1]; };
export const osa = z => 3 * sin(z * .08) + 1.5 * sin(z * .19 + 1);
const sir = z => krivka([[-60, 1.9], [-40, 2.2], [-34, 1.7], [-20, 1.6], [-12, 4.4], [-3, 4.6], [4, 2.6], [12, 3.5], [30, 3.6], [38, 4]], z) * (.86 + .5 * (fbm(z * .35 + 30, 5, 3) - .1)), dno = z => krivka([[-60, -3], [-42, -5], [-33, -11.5], [-22, -9], [-10, -13], [-3, -12], [3, -8.5], [10, -17.6], [28, -17.8], [35, -4], [40, -2.6]], z);
const LG = [osa(42) + 15, 44, 19, 9.5];
export function groundS(x, z) {
  const o = osa(z), d = abs(x - o), s = x > o ? 7 : 0, n = (fbm(z * .5 + 20 + s, 3 + s, 3) - .44) * 1.2, w = sir(z) + n, f = dno(z) + (fbm(x * .7 + 30, z * .7 + 30, 3) - .44) * 1.6, k = .45 + .5 * fbm(z * .8 + s, 9, 2), zem = 1.3 + (fbm(x * .2 + 9, z * .2 + 9, 3) - .44) * 2;
  const kon = max(ss(-46, -48, z), ss(47, 49, z)), t = max(kon, k * ss(w, w + .45, d) + (1 - k) * ss(w + .7, w + 1.3, d)), e = hypot((x - LG[0]) / LG[2], (z - LG[1]) / LG[3]) + n * .05; let h = lerp(f, zem, t);
  return min(h, lerp(-2.7 + (fbm(x * .4 + 60, z * .4 + 60, 3) - .44) * 1.6, zem, ss(.88, 1.04, e)));
}
function skaly(scene, R) {
  const S = [0]; for (let s = .5; s < 1.2; s += .3) S.push(s); for (let s = 1.2; s < 7; s += LOW ? .2 : .13) S.push(s); for (let s = 7; s < 34; s += .55) S.push(s); for (let s = 34; s < 90; s *= 1.2) S.push(s); const X = [...S.slice(1).reverse().map(s => -s), ...S], Z = []; for (let z = -66; z < 72; z += LOW ? .55 : .38) Z.push(z);
  const P = [], T = [], C = [], ix = [], n = X.length, c = new THREE.Color(), H = (x, z) => groundS(x, z); for (const z of Z) for (const s of X) { const x = osa(z) + s, y = H(x, z), st = ss(1.2, 4, abs(H(x + .3, z) - H(x - .3, z)) / .6), q = (fbm(z * .9 + 40, y * 1.5 + 40, 4) - .46) * .9 * st; P.push(x + q, y, z); T.push((x + y * .7) * .24, (z + y * .35) * .24);
    const f = fbm(x * .6 + 8, z * .6 + y * .5 + 8, 3); c.setHex(0x6c6e74).lerp(new THREE.Color(0x3c3f46), sat(f * 2 - .6)); if (st < .4 && y < 0) c.lerp(new THREE.Color(0x9a9478), .55); const g = ss(-9, -1, y) * ss(.47, .66, fbm(x * .9 + 70, z * .9 + y * 1.4 + 70, 3)) * (1 - .55 * st); c.lerp(new THREE.Color(0x6f9a34), g * .55); if (y > .2) c.lerp(new THREE.Color(0x6a7a3a), .7); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals(); const t = kamen(), m = new THREE.Mesh(g, mat({ vertexColors: true, map: t, bumpMap: t, bumpScale: 3.4, roughness: .95 })); m.receiveShadow = m.castShadow = true; scene.add(m);
  // balvany na dně a několik zaklíněných mezi stěnami
  const L = [[], [], []], add = (p, s, i) => { L[i % 3].push([M4(p, [rnd(6), rnd(6), rnd(6)], [s, s * rnd(.7, 1), s * rnd(.8, 1.2)]), [0x5c5f63, 0x4a4d52, 0x6a6c68][i % 3]]); if (s > .4) R.push([...p, s * .85]); };
  for (let i = 0; i < 130; i++) { const z = rnd(-44, 36), x = osa(z) + rnd(-1, 1) * sir(z) * .9, s = rnd(.2, .75) + rnd() ** 4 * .8; add([x, groundS(x, z) + s * .25, z], s, i); } [[-25, -2.2, 1.25], [-22.4, -4.6, 1.15], [-20.6, -1.8, 1.05]].forEach(([z, y, s], i) => add([osa(z) + (i - 1) * .5, y, z], s, i)); rocks(scene, L);
  // jasně zelené řasy
  const r = []; for (let i = 0; i < 26; i++) { const h = rnd(.25, .8), a = rnd(6.3), q = rnd(.22), v = new THREE.ConeGeometry(.012, h, 3).translate(0, h / 2, 0); r.push([v, M4([cos(a) * q, 0, sin(a) * q], [rnd(-.35, .35), 0, rnd(-.35, .35)]), 0xffffff, .3]); }
  const l = []; for (let i = 0; i < 5000 && l.length < (LOW ? 420 : 900); i++) { const u = i % 3, z = u ? rnd(32, 53) : rnd(-44, 34), x = u ? rnd(osa(36) - 5, LG[0] + 19) : osa(z) + rnd(-1, 1) * (sir(z) + 1.2), y = groundS(x, z); if (y > -.6 || y < -11) continue; const s = rnd(.5, 1.25); l.push([M4([x, y - .03, z], [rnd(-.2, .2), rnd(6.3), 0], [s, min(s, -y * .8), s]), [0x7ad02a, 0x5cb82a, 0x9ad83a, 0x4a9a34][i % 4]]); }
  inst(scene, mg(r), mat({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }, { sway: .55 }), l, false);
}
const na = (z, y, k = 0) => [osa(z) + k, y, z];
const ITEMS = [
  { id: 'sftrhlina', name: 'Velká trhlina', cena: 1000, where: 'hned pod vstupem, nejužší místo', at: na(-32, -5.5), r: 7 },
  { id: 'sfbalvany', name: 'Zaklíněné balvany', cena: 1500, where: 'na konci Velké trhliny', at: na(-22.6, -3), r: 7 },
  { id: 'sfsin', name: 'Síň', cena: 1500, where: 'kde se trhlina rozšíří', at: na(-7, -8), r: 9 },
  { id: 'sfkatedrala', name: 'Katedrála', cena: 2500, where: 'nejhlubší úsek', at: na(17, -11), r: 10 },
  { id: 'sfrasy', name: 'Zelené řasy', cena: 1500, where: 'na prahu Laguny', at: na(37, -2.4, 1), r: 6 },
  { id: 'sflaguna', name: 'Laguna', cena: 2000, where: 'mělčina na jihovýchodě', at: [LG[0] + 4, -1.7, LG[1]], r: 9 },
].map(i => ({ ...i, foto: true }));
const ZV = [['Siven', 900, siven, 1.3, [na(-14, -12.6), na(23, -16.8), [LG[0] - 4, -2.3, LG[1] + 2]].map((p, i) => [...p, i * 2])]];
function mapa(boxEl, o) {
  boxEl.replaceChildren(); const X = z => 24 + (z + 48) * 3.3, Y = y => 24 - y * 4.2, X2 = X, Z = x => 214 - x * 2.6, s = mk('svg', { viewBox: '0 0 380 262', role: 'img', 'aria-label': 'Mapka trhliny Silfra podélně a shora s očíslovanými motivy' }, boxEl), U = Array.from({ length: 96 }, (_, i) => i - 47);
  mk('path', { d: D([...U.map(z => [X(z), Y(min(0, groundS(osa(z), z)))]), [X(48), 112], [X(-47), 112]], 1), class: 'ot' }, s); mk('path', { d: D(U.map(z => [X(z), Y(min(0, groundS(osa(z), z)))])), class: 'dn' }, s); mk('path', { d: D([[X(-47), Y(0)], [X(48), Y(0)]]), class: 'pa' }, s);
  mk('path', { d: D([...U.slice(0, 84).map(z => [X2(z), Z(osa(z) - sir(z) - .8)]), ...U.slice(0, 84).reverse().map(z => [X2(z), Z(osa(z) + sir(z) + .8)])], 1), class: 'tr' }, s); mk('ellipse', { cx: X2(LG[1]), cy: Z(LG[0]), rx: LG[3] * 3.3, ry: LG[2] * 2.6, class: 'tr' }, s);
  mk('text', { x: X(8), y: 109 }, s, 'nejvýš 18\u00a0m'); mk('text', { x: X(-46), y: 16 }, s, 'vstup'); mk('text', { x: X2(-46), y: 252 }, s, 'voda teče k\u00a0jihu'); mk('circle', { cx: X2(-41), cy: Z(osa(-41)), r: 4.5, class: 'lb' }, s);
  cisla(s, ITEMS, o, ([x, y, z]) => [[X(z), Y(y)], [X2(z), Z(x)]]);
  const g = mk('g', { transform: 'translate(32 150) rotate(-90)' }, s); mk('path', { d: 'M0 14V-12M-5 -5L0 -13L5 -5', class: 'st', fill: 'none' }, g); mk('text', { x: 6, y: 155 }, s, 'S');
}
export const silfra = {
  id: 'silfra', name: 'Silfra', hloubka: 18, foto: true, D: [6, 18, 16, 15], tab: [9, 12, 15, 18], uvod: 'Skutečná trhlina na Islandu mezi severoamerickou a\u00a0euroasijskou deskou. Voda z\u00a0ledovce má 2 až 4\u00a0°C a\u00a0je vidět snad sto metrů. Potápí se v\u00a0suchém obleku, nejvýš do 18\u00a0metrů.',
  vtip: 'Kontinentů se nedotýkat, ještě se hýbou.', dolu: 'Sleduj lano dolů do Velké trhliny', lano: 'Lano ke vstupu', zpet: 'Zpátky na plošině', hotovo: ['Silfra je zdokumentovaná', 'Máš všech šest snímků a\u00a0zmrzlé prsty.'], male: 'Zvířata', vykup: 'Snímky jsou v\u00a0archivu.', prazdno: 'Zatím žádný snímek', nic: 'Bez snímku, ale', ztrata: 'Fotoaparát zůstal na dně.',
  drobne: 'Život tu skoro není, siven je vzácný úlovek pro fotoaparát. Model je zkrácený a\u00a0zjednodušený podle veřejných popisů, skutečný ponor podle něj neplánuj. Do Silfry se smí jen s\u00a0průvodcem.',
  ITEMS, zvirata: ['Siven'], ground: groundS, dosah: [0, 0, 0], R: 72, minD: 4, bonus: [500, 1200], odvoz: 'Vrtulník tě veze do Reykjavíku.', stred: 'do trhliny', kal: .8, sed: 14, slunce: [0, -8, 0, 40, 40], boxes: N0, inside: () => 0, overL: () => false, blizko: () => 99, mapa,
  tlak: (p, r) => { if (p.y > .4) return false; let n = 0; const lg = p.z > 33, tx = lg ? LG[0] : osa(p.z), tz = lg ? min(LG[1], max(p.z, 38)) : p.z; while (n < 40) { const o = [[r, 0], [-r, 0], [0, r], [0, -r]].filter(([a, b]) => groundS(p.x + a, p.z + b) > p.y + .6); if (!o.length) break; let dx = 0, dz = 0; o.forEach(([a, b]) => { dx -= a; dz -= b; }); if (hypot(dx, dz) < .01) { dx = tx - p.x; dz = tz - p.z; } const l = hypot(dx, dz) || 1; p.x += dx / l * .06; p.z += dz / l * .06; n++; } return n > 0; },
  voda: { uExt: [.075, .024, .0105], uSunK: [.06, .026, .009], uDeep: [.004, .055, .22], uShal: [.06, .34, .86], uGlow: [.08, .18, .24], uDk: .024 }, kalC: [.12, .14, .13],
  menu: (t, S, c, l) => { const w = innerWidth > 700, z = 14 + 6 * sin(t * .05); S.pos.set(osa(z) + .4, -8.5 + .4 * sin(t * .2), z); S.yaw = PI; c.set(osa(z - 5) + 1.2, -6.6, z - 5.4); l.set(osa(z + 4) + (w ? 2.6 : .4), w ? -8.6 : -9.6, z + 4); },
  build(scene) {
    SHIP.tris = new Float32Array(0); SHIP.n = 0; skaly(scene, this.rocks); const x = osa(-42.6), y = groundS(osa(-41), -41); lano(scene, [osa(-43), 0, -43], [osa(-37), groundS(osa(-37), -37) + .4, -37]);
    // kovová plošina se schody do vody
    const b = new THREE.Group(), it = [[box(3, .1, 2.2), M4([0, .75, -2.9]), 0x8a9094]]; for (let i = 0; i < 7; i++) it.push([box(1.5, .05, .28), M4([0, .55 - i * .22, -1.7 + i * .26]), 0xa8aeb0]); for (const s of [1, -1]) it.push([rod([s * .78, 1.7, -1.8], [s * .78, .1, .2], .03), null, 0xc8ccce], [rod([s * .78, .7, -1.8], [s * .78, 1.7, -1.8], .03), null, 0xc8ccce], [rod([s * 1.4, -3, -2], [s * 1.4, .7, -2], .05), null, 0x70767a]); const m = new THREE.Mesh(mg(it), mat({ vertexColors: true, metalness: .4, roughness: .5 })); m.castShadow = true; b.add(m); b.position.set(x, .15, -43.4); scene.add(b);
    const M = motivy(scene, ITEMS, ZV); M.items.at(-1).where = 'v\u00a0trhlině'; return { fish: { update() {} }, boat: b, items: M.items, deal: M.deal };
  },
};
