// Společné díly skutečných lokalit: korály a zvířata Rudého moře, lano a pomůcky na mapky. Všechno je vlastní a zjednodušené.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, mg, smooth, box, cyl, tube, loft, rod, fin, tex, tile, branch, inst, LINE } from './svet.js';
import { mk } from './mapka.js';
const { sin, cos, PI, abs, max, min, floor } = Math;
export const N0 = [[0, -90, 0], [0, -90, 0], [0, -90, 0], [0, -90, 0]];
const skvrny = (g, f) => { const p = g.attributes.position, C = [], k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(f(p.getX(i), p.getY(i), p.getZ(i))); C.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const oci = (x, y, z, r, c = 0x080808) => [1, -1].map(s => [new THREE.SphereGeometry(r, 8, 6), M4([s * x, y, z]), c]);
export const perutyn = () => mg([[skvrny(loft([[-.22, .03, .03], [-.15, .06, .08], [0, .06, .1], [.14, .035, .06], [.22, .015, .035]], 14).toNonIndexed(), (x, y, z) => sin(z * 95 + y * 20) > 0 ? 0x8a2a1c : 0xf0dcc8), null], ...Array.from({ length: 11 }, (_, i) => [rod([0, .07, -.12 + i * .025], [0, .3 - abs(i - 4) * .012, -.08 + i * .034], .006, 4), null, i % 2 ? 0xa83a26 : 0xf0dcc8]), ...[1, -1].flatMap(s => Array.from({ length: 8 }, (_, i) => { const a = -.9 + i * .3; return [rod([s * .05, -.01, -.06], [s * (.05 + .26 * cos(a * .8)), .24 * sin(a), .02 + i * .012], .007, 4), null, i % 2 ? 0xa83a26 : 0xf0dcc8]; })), [fin([[.2, .03], [.36, .1], [.38, -.06], [.2, -.03]]), null, 0xd8a890], ...oci(.045, .03, -.17, .013)], 1);
export const murena = () => mg([[skvrny(loft([[-.6, .02, .03, .01], [-.5, .07, .075], [-.32, .08, .1], [0, .07, .11], [.6, .06, .09], [1.4, .02, .035]], 14).toNonIndexed(), (x, y, z) => fbm(z * 22 + 9, y * 24 + x * 20 + 9, 2) > .47 ? 0x3a2a16 : 0x8a6a34), null], ...oci(.055, .04, -.52, .014)], 1);
export const trnucha = () => { const g = new THREE.SphereGeometry(.42, 26, 14).scale(1, .16, 1); return mg([[skvrny(g.toNonIndexed(), (x, y, z) => y > 0 && Math.hypot((x * 9 + 90) % 1 - .5, (z * 9 + 90) % 1 - .5) < .3 ? 0x2a7ae0 : y > 0 ? 0xb0985a : 0xe8e0cc), null], [tube([[0, 0, .36], [0, .03, .7], [.05, 0, 1.15]], .016, 14, 5), null, 0x5a86c0], ...oci(.09, .07, -.25, .03, 0x1a1408)], 1); };
export const siven = () => mg([[skvrny(loft([[-.15, .012, .015], [-.11, .03, .036], [0, .032, .042], [.1, .018, .025], [.15, .01, .015]], 12).toNonIndexed(), (x, y, z) => y < -.018 ? 0xe0985a : fbm(x * 60 + 9, z * 50 + y * 40 + 9, 2) > .5 ? 0x8a8a6a : 0x3a4434), null], [fin([[.14, 0], [.21, .05], [.2, 0], [.21, -.05]]), null, 0x4a5440], [fin([[-.02, .035], [.02, .075], [.06, .03]]), null, 0x4a5440], ...oci(.025, .01, -.12, .007)], 1);
// lano od hladiny dolů; dol: místo úchytu ve světě, u: kde je bóje
export function lano(scene, top, bot, zatez = true, barva = 0xff4f2a) {
  LINE.top.set(...top); LINE.bot.set(...bot); const l = [[rod(top, bot, .022, 6), null, 0xf2f0e6], [new THREE.SphereGeometry(.36, 16, 12), M4([top[0], -.04, top[2]]), barva]], q = V3(); if (zatez) l.push([cyl(.13, .16, .5, 12), M4([bot[0], bot[1] - .2, bot[2]]), 0x6a6e6c]);
  for (let d = 5; d < -bot[1]; d += 5) { q.copy(LINE.top).lerp(LINE.bot, d / -bot[1]); l.push([box(.05, .3, .22), M4(q.toArray()), d === 5 ? 0xff4f2a : 0xf5d742]); } const m = new THREE.Mesh(mg(l), mat({ vertexColors: true })); scene.add(m); return m;
}
// korály na místa [pozice, normála]: měkké růžové, stolovité, keříkové a mozkovité
export function koraly(scene, S, k = 1) {
  const it = [[], [], [], []], tm = new THREE.Color(); for (let i = 0; i < 3; i++) branch(it[0], V3(), V3(rnd(-.4, .4), 1, rnd(-.4, .4)).normalize(), .15, .04, 4, false, 0xffffff);
  { const g = cyl(.55, .1, .22, 22).translate(0, .3, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (fbm(p.getX(i) * 6 + 20, p.getZ(i) * 6 + 20, 2) - .4) * .16); it[1].push([smooth(g.toNonIndexed()), null, 0xffffff], [cyl(.07, .12, .3, 8).translate(0, .12, 0), null, 0xb0a890]); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .05 * Math.sqrt(i); it[2].push([cyl(.018, .034, rnd(.18, .34), 5).translate(0, .14, 0), M4([cos(a) * r, 0, sin(a) * r], [sin(a) * r * 2.6, 0, -cos(a) * r * 2.6]), 0xffffff, .12]); }
  { const g = new THREE.IcosahedronGeometry(.3, LOW ? 2 : 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = .9 + .22 * fbm(p.getX(i) * 14 + 20, p.getZ(i) * 14 + p.getY(i) * 11 + 20, 2); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * .75 - .1, p.getZ(i) * n); } it[3].push([smooth(g), null, 0xffffff]); }
  const B = [[0xe04a7a, 0xc83a92, 0xe8745a, 0x9a4ab8], [0xb89a62, 0x8a8a5a, 0xa87a52], [0xe0b04a, 0xd8d0b0, 0xc8a878, 0xc87a4a], [0x9aa05a, 0xb08a5a, 0x7a8a6a]], L = [[], [], [], []], up = V3(0, 1, 0), q = new THREE.Quaternion(), r = new THREE.Quaternion();
  S.forEach(([p, n], i) => { const w = rnd(), t = n.y > .6 ? (w < .2 ? 0 : w < .45 ? 1 : w < .8 ? 2 : 3) : w < .55 ? 0 : w < .7 ? 1 : w < .9 ? 2 : 3, m = rnd(.55, 1.45) * k; q.setFromUnitVectors(up, V3(n.x, n.y + .75, n.z).normalize()); r.setFromAxisAngle(up, rnd(6.3)); L[t].push([new THREE.Matrix4().compose(p, q.clone().multiply(r), V3(m, m, m)), tm.set(B[t][floor(rnd(B[t].length))]).getHex()]); });
  L.forEach((l, i) => l.length && inst(scene, mg(it[i]), mat({ vertexColors: true, roughness: .8, side: i === 1 ? THREE.DoubleSide : THREE.FrontSide }, i === 0 ? { sway: .1 } : {}), l, false));
}
export const kamen = (f = 1) => tex(256, (u, v) => { const a = tile((x, y) => fbm(x * 8 + 4, y * 8 + 4, 5), u, v), b = tile((x, y) => fbm(x * 30 + 4, y * 30 + 7, 3), u, v), k = .5 + a * .8 * f - b * .28; return [k, k, k * .98]; }, 1);
// čísla na mapce
export const cisla = (s, IT, { found, bag = [], vrak }, kde) => IT.forEach((i, k) => { const t = found.includes(i.id) || bag.includes(i.id) ? 'got' : i.uvnitr && !vrak ? 'zam' : ''; for (const [cx, cy] of kde(i.at)) { const g = mk('g', { class: 'n ' + t }, s); mk('circle', { cx, cy, r: 8.5 }, g); mk('text', { x: cx, y: cy + 5, 'text-anchor': 'middle' }, g, k + 1); } });
