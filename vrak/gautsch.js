// Lokalita Baron Gautsch: skutečný vrak u Rovinje, model je vlastní a zjednodušený.
// Podle veřejných popisů: délka asi 85 m, šířka 11,6 m, vzpřímeně na písku, nejvyšší paluba 28 m, dno 40 m; chybí můstek, přední komín a tři šrouby,
// zadní komín je zřícený dovnitř, dřevěné paluby zmizely a levobok roztrhla mina (13. 8. 1914). Je to chráněná památka, proto se tu nic nesbírá, jen fotí.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, mg, smooth, box, cyl, tube, loft, lerp, sat, ss, rod, fin, hash, plate, quadMesh, inst, body, school, swim, rez, makeGround, makeBoat, SHIP, ground } from './svet.js';
import { mk, D } from './mapka.js';
const { sin, cos, PI, abs, hypot, min, max, floor, sqrt } = Math;

// ---------- tvar trupu (místní metry: x k přídi, y od kýlu, z k pravoboku) ----------
const L = 41.5, B = 5.8, NAT = .4;
const pal = u => 7 + 1.5 * max(0, u) ** 3 + .4 * u * u, yA = u => pal(u) + 2.6, YB = 12.35;
const pul = (u, v) => { const f = u > .5 ? 1 - ((u - .5) / .5) ** 2.2 : u < -.6 ? 1 - .72 * ((-.6 - u) / .4) ** 2.2 : 1, b = ss(.45, 1, u), z = ss(-.62, -.95, u); return B * f * (1 - (1 - v) ** (5 - 2.6 * b)) * lerp(1, .5 + .5 * v, b) * lerp(1, v ** 1.25, z); };
const xu = (u, v) => u * L + .9 * ss(.7, 1, u) * v + 6 * ss(-.72, -1, u) * (1 - v) ** 1.3;

export function groundG(x, z) {
  const c = cos(NAT), s = sin(NAT), lx = x * c - z * s, lz = x * s + z * c, d = hypot(max(0, abs(lx) - 36), lz);
  return -40.2 + (fbm(x * .04 + 20, z * .04 + 20, 3) - .44) * 2.2 + (fbm(x * .2 + 7, z * .2, 3) - .44) * .5 + .7 * Math.exp(-((d - 9) ** 2) / 14) - .5 * Math.exp(-d * d / 40);
}

function vrak(scene) {
  const hull = [], solid = [], det = [], RZ = 0x8a705c, W = 0xd8cfbc, q = [], nu = 66, nv = 9, vv = j => (j / nv) ** 1.3;
  const mina = (u, v) => ((u + .19) / .085) ** 2 + ((v - .42) / .36) ** 2 + (hash(floor(u * 80), floor(v * 9)) - .5) * .5 < 1; // díra po mině na levoboku
  const pryc = (u, v, s) => s < 0 && mina(u, v) || v > .25 && hash(floor(u * 33) + 7 * s, floor(v * 9) + 3) > .985;
  for (const s of [1, -1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = i / nu * 2 - 1, u1 = (i + 1) / nu * 2 - 1, v0 = vv(j), v1 = vv(j + 1); if (pryc((u0 + u1) / 2, (v0 + v1) / 2, s)) continue;
    const P = (u, v) => [xu(u, v), v * pal(u), s * pul(u, v)], a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), d = P(u0, v1); q.push(s > 0 ? [a, b, c, d] : [b, a, d, c]); }
  for (let j = 0; j < nv; j++) { const P = (v, s) => [xu(-1, v), v * pal(-1), s * pul(-1, v)]; q.push([P(vv(j), -1), P(vv(j), 1), P(vv(j + 1), 1), P(vv(j + 1), -1)]); }
  hull.push([quadMesh(q, true), null, 0xffffff]);
  // zohýbané pláty kolem trhliny
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, u = -.19 + .088 * cos(a), v = sat(.42 + .37 * sin(a)); solid.push([box(.9, 1.1, .05), M4([xu(u, v), v * 7, -pul(u, v) + .1], [rnd(.4, 1.1), rnd(-.5, .5), a]), 0xe8c8a0, .2]); }
  // první patro nástavby navazuje na boky, okna jsou prázdná
  const w = []; for (const s of [1, -1]) for (let i = 0; i < 58; i++) { const u0 = -.7 + i * .0225, u1 = u0 + .0225, okno = i % 2, P = (u, h) => [xu(u, 1), pal(u) + h, s * pul(u, 1)], pas = (a, b) => w.push(s > 0 ? [P(u0, a), P(u1, a), P(u1, b), P(u0, b)] : [P(u1, a), P(u0, a), P(u0, b), P(u1, b)]); if (hash(i, s + 9) > .9) continue; if (!okno) pas(0, 2.6); else { pas(0, .95); pas(1.95, 2.6); } }
  hull.push([quadMesh(w, true), null, W]);
  const pric = (u, y0, y1, z, ho, c = 0xa08a78) => solid.push([plate(-z, z, y0, y1, ho, (t, y) => [u * L, y, t]), null, c]);
  pric(.605, pal(.6), yA(.6), pul(.605, 1), [[-3.6, -2.4, 7.4, 9.4], [2.2, 3.6, 7.4, 9.4], [-.8, .8, 8, 9.2]], W); pric(-.7, pal(-.7), yA(-.7), pul(-.7, 1), [[-1, 1, 7.2, 9.3]], W);
  // hlavní paluba: plech s otvory po komínech, jícnech a průlezech
  solid.push([plate(-.97, .975, -1, 1, [[.66, .76, -.5, .5], [.06, .22, -.42, .42], [-.3, -.11, -.5, .5], [-.68, -.58, -.55, .55], [.36, .42, .1, .62], [-.5, -.44, -.62, -.1]], (u, t) => [xu(u, 1), pal(u) - .08, t * pul(u, 1) * .985], .095), null, 0xb7a58c]);
  for (const [a, b] of [[.66, .76], [-.68, -.58]]) { const x0 = a * L, x1 = b * L, z = .5 * pul((a + b) / 2, 1), y = pal(a) + .25; for (const t of [z, -z]) solid.push([box(x1 - x0, .7, .12), M4([(x0 + x1) / 2, y, t]), RZ]); for (const x of [x0, x1]) solid.push([box(.12, .7, 2 * z), M4([x, y, 0]), RZ]); }
  // podpalubí: dno, přepážky, žebra, nosníky druhé paluby
  solid.push([plate(-.82, .8, -1, 1, [], (u, t) => [u * L, 1.15, t * pul(u, .2)], .16), null, 0x8f7c62]);
  for (const [u, h] of [[.58, []], [.3, [[-.2, .2, .16, .5]]], [-.03, [[.35, .75, .16, .5]]], [-.35, [[-.6, -.2, .16, .5]]], [-.57, []]]) solid.push([plate(-1, 1, 0, .985, h, (t, v) => [u * L, v * pal(u), t * pul(u, max(v, .02))], .16), null, 0xa08a78]);
  for (let u = -.84; u < .86; u += .045) for (const s of [1, -1]) { if (s < 0 && mina(u, .45)) continue; det.push([tube([.03, .14, .35, .6, .97].map(v => [xu(u, v), v * pal(u), s * (pul(u, v) - .09)]), .08, 7, 4), null, RZ]); }
  // nosníky palub, po kterých zbyla jen kostra; kolem komínů jsou otevřené šachty
  const nos = (x, y, z, sach) => { if (sach) for (const s of [1, -1]) solid.push([box(.14, .2, z - 2.1), M4([x, y, s * (z + 2.1) / 2]), RZ, .15]); else solid.push([box(.14, .2, 2 * z), M4([x, y, 0]), RZ, .15]); }, sachta = x => x > -13 && x < 0 || x > 2.5 && x < 9.5;
  for (let x = -28.4; x < 25; x += 1.55) if (hash(floor(x), 3) < .93) nos(x, yA(x / L), pul(x / L, 1), sachta(x)); for (let x = -21.8; x < 19; x += 1.55) if (hash(floor(x), 5) < .9) nos(x, YB, 5.5, sachta(x));
  for (let x = -22; x < 23; x += 3.1) if (abs(x + 8) > 6 && !sachta(x)) det.push([box(.12, .16, 2 * pul(x / L, .55)), M4([x, 4, 0]), RZ]);
  const pod = (y, x0, x1, zs) => { for (const z of zs) for (let x = x0; x < x1; x += 6) solid.push([rod([x, y(x), z], [min(x1, x + 6), y(min(x1, x + 6)), z], .1, 5), null, RZ]); }; pod(x => yA(x / L) - .12, -29, 25, [-5.6, -2.2, 2.2, 5.6]); pod(() => YB - .14, -22, 19, [-5.4, -3.2, 3.2, 5.4]);
  for (const [x, y, a, b] of [[-19, 1, 3, 2], [13, 1, 2.4, 3], [-24, 0, 4, 3], [16, 0, 3, 4], [11, 0, 2.4, 2.6]]) solid.push([box(a, .06, b), M4([x, y ? YB + .14 : yA(x / L) + .14, rnd(-2.4, 2.4)], [rnd(-.05, .05), rnd(-.2, .2), rnd(-.04, .04)]), 0x9c8264]);
  // druhé patro: užší domek, kolem něj promenáda se sloupky a zábradlím
  const dum = (z, s) => { const h = []; for (let i = 0; i < 13; i++) h.push([1 + i * 3, 2.1 + i * 3, 10.55, 11.5]); h.push([14, 21.5, 9.7, 12.2], [32.6, 33.9, 9.7, 11.8]); if (s > 0) h.push([24.6, 28.2, 9.9, 12.2]); else h.push([5.2, 6.4, 9.7, 11.8]); return plate(0, 40, 9.7, 12.3, h.filter((a, i) => i > 12 || !h.slice(13).some(b => a[0] < b[1] && a[1] > b[0])), (t, y) => [-21 + t, y, z], 3); };
  for (const s of [1, -1]) solid.push([dum(3.2 * s, s), null, W]); for (const [x, h] of [[-21, [[-1, .6, 9.7, 11.8]]], [19, [[-2.6, -1.2, 10.4, 11.5], [-.6, .8, 9.7, 11.8], [1.4, 2.6, 10.4, 11.5]]], [-1, [[-1.6, .4, 9.7, 11.8]]]]) solid.push([plate(-3.2, 3.2, 9.7, 12.3, h, (t, y) => [x, y, t]), null, W]);
  for (const s of [1, -1]) for (let x = -27; x < 24; x += 3.1) { const z = s * (pul(x / L, 1) - .1), y = yA(x / L); if (hash(floor(x), s) > .88) continue; if (x > -22 && x < 19) det.push([rod([x, y, z], [x, YB, s * 5.4], .06, 6), null, RZ]); det.push([rod([x, y + 1, z], [x + 3.1, yA((x + 3.1) / L) + 1, s * (pul((x + 3.1) / L, 1) - .1)], .035, 5), null, RZ], [rod([x, y + .55, z], [x + 3.1, yA((x + 3.1) / L) + .5, s * (pul((x + 3.1) / L, 1) - .1)], .025, 5), null, RZ], [rod([x, y, z], [x, y + 1, z], .035, 5), null, RZ]); }
  for (const s of [1, -1]) for (const [a, b] of [[.63, .97], [-.98, -.72]]) for (let u = a; u < b; u += .03) { if (hash(floor(u * 90), s) > .85) continue; const P = (u, h) => [xu(u, 1), pal(u) + h, s * (pul(u, 1) - .05)]; det.push([rod(P(u, 0), P(u, 1), .035, 5), null, RZ], [rod(P(u, 1), P(u + .03, 1), .035, 5), null, RZ], [rod(P(u, .5), P(u + .03, .5), .025, 5), null, RZ]); }
  // jeřábky záchranných člunů
  for (const s of [1, -1]) for (const x of [-18, -13.6, 1, 5.4, 11, 15.4]) if (!(s > 0 && x === -13.6)) solid.push([tube([[x, YB, 5.1 * s], [x, YB + 1.5, 5.1 * s], [x, YB + 2.5, 5.5 * s], [x + rnd(-.3, .3), YB + 2.75, 6.5 * s]], .11, 12, 6), null, 0xa98a66]);
  // zřícený zadní komín a stopa po předním
  { const a = V3(-1.6, 14.3, 1.3), b = V3(-8.8, 6.9, -.3), m = a.clone().add(b).multiplyScalar(.5), k = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), a.clone().sub(b).normalize()), T = new THREE.Matrix4().compose(m, k, V3(1, 1, .82)); solid.push([cyl(1.42, 1.5, a.distanceTo(b), 22, true), T, 0xb8894e]); det.push([new THREE.TorusGeometry(1.43, .09, 6, 22), new THREE.Matrix4().compose(a, k.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0))), V3(1, .82, 1)), RZ]); }
  det.push([new THREE.TorusGeometry(1.5, .12, 6, 24), M4([6, yA(.14) + .1, 0], [PI / 2, 0, 0]), RZ]); solid.push([cyl(1.5, 1.5, .7, 22, true), M4([6, yA(.14) - .25, 0]), RZ]);
  // zbytky můstku složené na přední straně nástavby
  for (let i = 0; i < 9; i++) solid.push([box(rnd(1.2, 3), .06, rnd(1, 2.6)), M4([rnd(19.6, 24), yA(.53) + .15 + i * .11, rnd(-2.6, 2.6)], [rnd(-.25, .25), rnd(3), rnd(-.35, .35)]), 0xa58d6c, .2]);
  // stěžně: pahýl a spadlý stěžeň na písku
  solid.push([cyl(.24, .28, 2.6, 10), M4([32.5, pal(.78) + 1.2, 0], [0, 0, .1]), 0x9a7c58], [cyl(.13, .26, 15, 9), M4([14, 1.35, 11.5], [PI / 2, 0, 1.25]), 0x8c7050], [cyl(.24, .28, 1.6, 10), M4([-31, pal(-.75) + .7, 0]), 0x9a7c58]);
  // příď: kotevní vrátek, pacholata, kotva ve výklenku
  solid.push([cyl(.42, .42, 2.3, 14), M4([35, pal(.84) + .65, 0], [PI / 2, 0, 0]), 0x8c7458], [box(.9, .8, 1.1), M4([35, pal(.84) + .4, 0]), 0x7c6650]); for (const s of [1, -1]) { for (const x of [37, 29.6, -33, -36]) det.push([cyl(.13, .15, .55, 10), M4([x, pal(x / L) + .25, s * pul(x / L, 1) * .72]), 0x7c6650], [cyl(.13, .15, .55, 10), M4([x + .55, pal(x / L) + .25, s * pul(x / L, 1) * .72]), 0x7c6650]);
    const u = .9, z = s * (pul(u, .72) + .12); det.push([rod([xu(u, .8), 6.7, z], [xu(u, .8) - .5, 4.6, z], .13), null, 0x5e5044], [tube([[xu(u, .8) - 1.5, 5.4, z + .1 * s], [xu(u, .8) - 1, 4.6, z + .15 * s], [xu(u, .8) - .5, 4.4, z + .12 * s], [xu(u, .8) + .1, 4.8, z + .1 * s], [xu(u, .8) + .5, 5.7, z]], .13, 14, 6), null, 0x5e5044]); }
  // kulatá okna v trupu
  for (const s of [1, -1]) for (const v of [.6, .84]) for (let u = -.8; u < .84; u += .042) { if (s < 0 && mina(u, v)) continue; const e = .004, n = V3(-(pul(u + e, v) - pul(u - e, v)) / (2 * e * L), 0, 1).normalize(); n.z *= s; const M = new THREE.Matrix4().compose(V3(xu(u, v), v * pal(u), s * (pul(u, v) + .005)), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), n), V3(1, 1, 1)); det.push([cyl(.19, .19, .03, 10), M, 0x0a0c0c], [new THREE.TorusGeometry(.21, .035, 5, 12).rotateX(PI / 2), M, 0x9a7f60]); }
  // záď: tři hřídele bez šroubů a kormidlo
  for (const z of [-2.7, 0, 2.7]) { const x = z ? -31.5 : -34.2; solid.push([cyl(.2, .2, z ? 7 : 3, 12), M4([x, 2.15, z], [0, 0, PI / 2]), 0x8a7258], [cyl(.34, .3, .8, 14), M4([x - (z ? 3.2 : 1.2), 2.15, z], [0, 0, PI / 2]), 0x7c6650]); if (z) det.push([rod([x - 2.6, 2.15, z], [x - 2.6, 4.2, z * .45], .13), null, 0x7c6650], [rod([x - 2.6, 2.15, z], [x - 2.6, 2.6, z * .15], .13), null, 0x7c6650]); }
  solid.push([box(1.5, 3, .18), M4([-37.4, 2.9, 0], [0, -.2, .06]), 0x86705a], [cyl(.12, .12, 5, 8), M4([-36.7, 4, 0]), 0x86705a]);
  // kotelna a strojovna
  for (const [x, z] of [[4.2, -2.5], [4.2, 2.5], [9.4, 0]]) { solid.push([cyl(1.95, 1.95, 4.4, 24), M4([x, 3.15, z], [0, 0, PI / 2]), 0x6e5648]); for (const d of [-.8, .8]) det.push([cyl(.45, .45, .1, 16), M4([x + 2.24, 2.5, z + d], [0, 0, PI / 2]), 0x18120e], [new THREE.TorusGeometry(.47, .06, 6, 16), M4([x + 2.26, 2.5, z + d], [0, PI / 2, 0]), 0x8f7458]); for (const d of [-1.3, 1.3]) det.push([new THREE.TorusGeometry(1.97, .05, 5, 26), M4([x + d, 3.15, z], [0, PI / 2, 0]), 0x8f7458]); }
  for (const z of [-3, 0, 3]) { solid.push([box(6, .5, 1.3), M4([-8.6, 1.5, z]), 0x6e5a48]); [[-6.8, .42], [-8.6, .58], [-10.6, .78]].forEach(([x, r]) => { solid.push([cyl(r, r, 1.4, 16), M4([x, 4.6, z]), 0x86684c]); for (const d of [-.55, .55]) det.push([rod([x - .5, 1.7, z + d], [x - .2, 3.95, z + d * .7], .1), null, 0x7c6650], [rod([x + .5, 1.7, z + d], [x + .2, 3.95, z + d * .7], .1), null, 0x7c6650]); det.push([rod([x, 1.9, z], [x, 4, z], .08), null, 0xb09468]); }); det.push([rod([-12, 2.1, z], [-5.4, 2.1, z], .14, 8), null, 0x8f7458]); }
  // trosky na písku
  const tr = []; for (let i = 0; i < 40; i++) { const s = rnd() > .45 ? -1 : 1, x = rnd(-36, 30), z = s * (7 + rnd() ** 2 * 9); tr.push([box(rnd(.3, 2.2), .07, rnd(.2, 1)), M4([x, 1.05, z], [rnd(-.3, .3), rnd(3), rnd(-.3, .3)]), RZ, .25]); }

  SHIP.m.copy(M4([0, -41.05, 0], [.045, NAT, -.006])); SHIP.inv.copy(SHIP.m).invert();
  const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(SHIP.m); scene.add(g); const o = rez(), add = (it, m) => { const x = new THREE.Mesh(mg(it), m); x.castShadow = x.receiveShadow = true; g.add(x); return x.geometry; };
  const gh = add(hull, mat({ ...o, color: new THREE.Color(1.9, 1.85, 1.75) }, { hull: 1 })), gs = add(solid, mat({ ...o, color: new THREE.Color(1.5, 1.45, 1.35) })); add(det, mat({ ...o, color: 0xeadfce })); add(tr, mat({ ...o }));
  SHIP.tris = new Float32Array([...gh.attributes.position.array, ...gs.attributes.position.array]); SHIP.n = SHIP.tris.length / 9;
}

// ---------- nárůst: slávky, houby, polypi ----------
function narust(scene) {
  const it = [[], [], [], []]; for (let i = 0; i < 12; i++) it[0].push([new THREE.SphereGeometry(.07, 5, 3), M4([rnd(-.24, .24), .03, rnd(-.24, .24)], [rnd(3), rnd(3), 0], [.5, 1.1, .8]), i % 4 ? 0xffffff : 0xb0c0c8, .3]);
  { const g = new THREE.IcosahedronGeometry(.2, LOW ? 1 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = .7 + .7 * fbm(p.getX(i) * 9 + 20, p.getZ(i) * 9 + p.getY(i) * 7 + 20, 2); p.setXYZ(i, p.getX(i) * n, abs(p.getY(i)) * n * .8, p.getZ(i) * n); } smooth(g); it[1].push([g, null, 0xffffff]); }
  for (let i = 0; i < 22; i++) { const h = rnd(.12, .34); it[2].push([new THREE.ConeGeometry(.012, h, 3).translate(0, h / 2, 0), M4([rnd(-.1, .1), 0, rnd(-.1, .1)], [rnd(-.6, .6), 0, rnd(-.6, .6)]), 0xffffff, .2]); }
  for (let i = 0; i < 7; i++) { const h = rnd(.14, .34), x = rnd(-.12, .12), z = rnd(-.12, .12); it[3].push([cyl(.028, .035, h, 6).translate(0, h / 2, 0), M4([x, 0, z], [rnd(-.2, .2), 0, rnd(-.2, .2)]), 0xffffff, .15]); }
  const pl = [[0x4a5058, 0x5a5248, 0x3c4448], [0xc8682c, 0xb8482a, 0xc89a3a, 0x8a5a78], [0xd0c4a4, 0xb8a890, 0xc89a70], [0xc86a4a, 0xd8c8a8]], S = [[], [], [], []], T = SHIP.tris, a = V3(), b = V3(), c = V3(), up = V3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), N = LOW ? 900 : 1900; let k = 0;
  for (let i = 0; i < 40000 && k < N; i++) { const j = floor(rnd(SHIP.n)) * 9; a.fromArray(T, j); b.fromArray(T, j + 3); c.fromArray(T, j + 6); const n = b.clone().sub(a).cross(c.clone().sub(a)), A = n.length(); if (rnd() * 2.2 > A) continue; n.divideScalar(A); let s = rnd(), t = rnd(); if (s + t > 1) { s = 1 - s; t = 1 - t; } const p = a.clone().addScaledVector(b.clone().sub(a), s).addScaledVector(c.clone().sub(a), t);
    if (p.y < 1.2 || p.y < 6.6 && abs(p.z) < pul(sat((p.x / L + 1) / 2) * 2 - 1, sat(p.y / 7)) - .25) continue; if (abs(n.y) > .6 ? n.y < 0 : n.z * p.z < 0) n.negate(); if (fbm(p.x * .3 + 30, p.z * .3 + p.y * .4 + 30, 2) < .3) continue;
    p.applyMatrix4(SHIP.m); n.transformDirection(SHIP.m); const r = rnd(), y = r < .42 ? 0 : r < .68 ? 1 : r < .9 ? 2 : 3; qa.setFromUnitVectors(up, n); qb.setFromAxisAngle(up, rnd(6.3)); const m = rnd(.5, 1.25); S[y].push([new THREE.Matrix4().compose(p, qa.clone().multiply(qb), V3(m, m, m)), pl[y][k++ % pl[y].length]]); }
  S.forEach((l, i) => inst(scene, mg(it[i]), mat({ vertexColors: true, roughness: .8 }, i === 2 ? { sway: .5 } : {}), l, false));
}

// ---------- zvířata k focení ----------
const skvrny = (g, f) => { const p = g.attributes.position, C = [], k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(f(p.getX(i), p.getY(i), p.getZ(i))); C.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const oci = (x, y, z, r, c = 0x080808) => [1, -1].map(s => [new THREE.SphereGeometry(r, 8, 6), M4([s * x, y, z]), c]);
const uhor = () => mg([[skvrny(loft([[-.6, .02, .025, .01], [-.5, .06, .055], [-.34, .08, .085], [0, .075, .1], [.6, .065, .085], [1.3, .025, .035]], 12).toNonIndexed(), (x, y) => y < -.03 ? 0xb8b8b0 : 0x55595c), null], [box(.012, .07, 1.3), M4([0, .1, .45]), 0x3a3e42], ...oci(.055, .03, -.5, .016)], 1);
const humr = () => mg([[loft([[-.22, .02, .02], [-.14, .06, .055], [.02, .065, .06], [.1, .055, .05], [.28, .045, .035], [.36, .06, .012]], 12), null, 0x2c3f66], ...[1, -1].flatMap(s => [[rod([.05 * s, 0, -.12], [.16 * s, .02, -.24], .018), null, 0x2c3f66], [new THREE.SphereGeometry(.05, 10, 8), M4([.17 * s, .03, -.36], [0, s * .2, 0], [.75, .5, 2]), 0x2a3a5c], [tube([[.02 * s, .04, -.2], [.1 * s, .16, -.4], [.3 * s, .2, -.6]], .005, 10, 4), null, 0xb84a2a], ...[0, 1, 2].map(i => [tube([[.05 * s, 0, -.06 + i * .06], [.15 * s, .05, -.08 + i * .08], [.21 * s, -.05, -.08 + i * .1]], .008, 8, 4), null, 0x4a5a7a])]), ...oci(.03, .04, -.2, .012)], 1);
const ropusnice = () => mg([[skvrny(loft([[-.26, .05, .04, -.01], [-.2, .11, .09], [-.05, .11, .12], [.12, .06, .08], [.24, .025, .045]], 14).toNonIndexed(), (x, y, z) => fbm(x * 22 + 9, z * 20 + y * 15 + 9, 2) > .4 ? 0xa8452c : 0x5c2e22), null], [fin([[.22, 0], [.38, .08], [.4, 0], [.38, -.08]]), null, 0xa8553a], [fin([[-.14, .1], [-.12, .2], [-.04, .14], [0, .21], [.05, .12], [.09, .16], [.16, .05]]), null, 0x9a4028], ...[1, -1].map(s => [fin([[-.08, 0], [.02, .2], [.14, .1], [.08, -.03]]), M4([s * .09, -.03, 0], [0, 0, -s * 1.4]), 0xa85a3c]), ...oci(.065, .08, -.18, .02, 0xd8a040)], 1);
const macka = () => mg([[skvrny(loft([[-.5, .03, .02], [-.42, .08, .045], [-.25, .085, .065], [.05, .055, .055], [.4, .025, .03], [.62, .01, .015]], 12).toNonIndexed(), (x, y, z) => y < -.02 ? 0xe0d4bc : fbm(x * 40 + 9, z * 34 + 9, 2) > .5 ? 0x5a4028 : 0xb09468), null], [fin([[.45, 0], [.78, .07], [.74, -.04], [.55, -.03]]), null, 0xa08458], [fin([[.12, .04], [.22, .13], [.24, .03]]), null, 0xa08458], ...[1, -1].map(s => [fin([[-.22, 0], [-.02, .15], [-.05, 0]]), M4([s * .07, -.03, 0], [0, 0, -s * 1.7]), 0xa08458]), ...oci(.062, .025, -.39, .012)], 1);
const ZVER = [
  ['Úhoř mořský', 700, uhor, 1.15, [[-13.2, 7.1, 3.9, 2.2], [14.6, 7.2, -4, -.6], [-28, 7.25, 1.2, .4]]],
  ['Humr', 900, humr, 1, [[-15, 1.35, -7.4, 1], [21, 1.4, 7, 2.4], [-33.5, 1.3, 4, -.8]]],
  ['Ropušnice', 600, ropusnice, 1.1, [[23, 10.65, 1, .5], [-24, 9.95, -1.5, 2], [36, 8.45, -.9, 3]]],
  ['Máčka skvrnitá', 800, macka, 1.1, [[31, 1.35, 7, .7], [-18, 1.35, 9, 2.6], [6, 1.35, -9.5, 4]]],
];
// at: místo na lodi, r: z jaké dálky se motiv vejde do záběru
const ITEMS = [
  { id: 'bgprid', name: 'Příď s kotvou', cena: 2000, where: 'na přídi', at: [38.4, 5.6, 2.6], r: 9 },
  { id: 'bgjerab', name: 'Jeřábky záchranných člunů', cena: 2000, where: 'nahoře na pravoboku', at: [13.2, 14.2, 5.9], r: 8 },
  { id: 'bgmustek', name: 'Místo po můstku', cena: 2000, where: 'před nástavbou', at: [21.6, 10.9, 0], r: 8 },
  { id: 'bgkomin', name: 'Zřícený zadní komín', cena: 3000, where: 'uprostřed lodi', at: [-2.4, 13.6, 1.1], r: 9 },
  { id: 'bgotvor', name: 'Šachta předního komínu', cena: 2500, where: 'v nástavbě', at: [6, 9.8, 0], r: 7 },
  { id: 'bgpromenada', name: 'Promenádní paluba', cena: 2500, where: 'na levoboku', at: [-4, 10.7, -4.5], r: 8 },
  { id: 'bgmina', name: 'Trhlina po mině', cena: 5000, where: 'na levoboku u dna', at: [-7.9, 3.3, -5.7], r: 9 },
  { id: 'bghridele', name: 'Hřídele bez šroubů', cena: 5000, where: 'pod zádí', at: [-35, 2.3, 1.4], r: 8 },
  { id: 'bgkotle', name: 'Kotelna', cena: 9000, where: 'v podpalubí', at: [7.2, 3.6, 0], r: 8, uvnitr: true },
  { id: 'bgstroje', name: 'Strojovna', cena: 9000, where: 'v podpalubí', at: [-8.6, 4, 0], r: 8, uvnitr: true },
].map(i => ({ ...i, foto: true }));

function motivy(scene) {
  const mkI = (o, k, g) => { scene.add(g); return { ...o, g, k, m: { emissiveIntensity: 0 }, y: 0, got: false, gone: false }; };
  const big = ITEMS.map((o, k) => { const i = mkI(o, k, new THREE.Object3D()); i.g.position.set(...o.at).applyMatrix4(SHIP.m); i.y = i.g.position.y; return i; });
  const small = ZVER.map(([name, cena, f, s, mista], k) => { const g = new THREE.Mesh(f(), mat({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }, { wag: { a: 0, b: 1.2, s: 1.6, k: 2.4, m: k === 0 ? .12 : .02 } })); g.scale.setScalar(s); g.castShadow = true; return mkI({ id: 'z' + k, name, cena, foto: true, drobnost: true, where: 'na vraku', r: 4.5, mista }, 20 + k, g); });
  const deal = found => { big.forEach(i => { i.got = false; i.gone = found.includes(i.id); }); small.forEach(i => { i.got = i.gone = false; const [x, y, z, a] = i.mista[floor(Math.random() * i.mista.length)]; i.g.position.set(x, y, z).applyMatrix4(SHIP.m); if (y < 2) i.g.position.y = ground(i.g.position.x, i.g.position.z) + .1; i.g.rotation.set(0, a, 0); i.y = i.g.position.y; }); };
  return { items: [...big, ...small], deal };
}

class RybyG {
  constructor(scene) {
    const W = (x, y, z) => V3(x, y, z).applyMatrix4(SHIP.m).toArray(), kolem = (x, y, z, a, b, w, f = 0) => { const v = V3(); return t => { v.set(x + a * cos(t * w + f), y + .8 * sin(t * w * 2.3), z + b * sin(t * w + f)).applyMatrix4(SHIP.m); return [v.x, v.y, v.z]; }; };
    this.s = [school(scene, LOW ? 90 : 230, body(0x6a8088, 0xe8efee, 0xa8b8bc, .11), .2, [5, 1.8, 4], kolem(-2, 15.5, 0, 15, 5, .06), 1.1), // smuhy nad lodí
      school(scene, LOW ? 40 : 80, body(0x231c30, 0x3a3048, 0x1a1424, .2), .16, [4, 1.2, 3], kolem(14, 13.4, 0, 6, 2.5, .08), .6), // sapíni
      school(scene, LOW ? 16 : 30, body(0x8a9490, 0xe4e8e2, 0x55605c, .22), .42, [3.5, 1, 3], kolem(-20, 11, 7.5, 9, 3, .07, 2), .7), // mořani
      school(scene, 14, body(0x6a4a34, 0xc8a888, 0x4a3426, .2), .36, [2, .6, 1.8], kolem(-24, 8, 0, 4, 1.4, .06, 4), .4)]; // tresky ve stínu nástavby
  }
  update(t, dt, dv) { swim(this.s, t, dt, dv); }
}

// ---------- mapka ----------
function mapa(boxEl, { found, bag = [], vrak: kurz, me = null }) {
  boxEl.replaceChildren(); const K = 4.05, X = x => 190 + x * K, Y = y => 112 - y * 4.8, Z = z => 214 + z * 4.6, U = Array.from({ length: 41 }, (_, i) => i / 20 - 1), c = (v, a, b) => max(a, min(b, v));
  const s = mk('svg', { viewBox: '0 0 380 262', role: 'img', 'aria-label': 'Mapka vraku Baron Gautsch z boku a shora s očíslovanými motivy' }, boxEl), P = (x, y) => [X(x), Y(y)], hr = (y0, y1, x0, x1, t) => mk('path', { d: D([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], 1), class: t }, s);
  mk('path', { d: D([...U.map(u => P(xu(u, 1), pal(u))), ...U.slice().reverse().map(u => P(xu(u, 0), 0))], 1), class: 'tr' }, s); hr(7.1, 9.7, -29, 25, 'tr'); hr(9.7, 12.35, -21, 19, 'pa');
  for (let x = -20; x < 19; x += 3) mk('path', { d: D([P(x, 9.7), P(x, 12.3)]), class: 'pa' }, s); for (const u of [.58, .3, -.03, -.35, -.57]) mk('path', { d: D([P(u * L, 1), P(u * L, 7)]), class: 'pa' }, s);
  mk('path', { d: D([P(-1.6, 14.3), P(-8.8, 6.9)]), class: 'st', 'stroke-width': 5 }, s); mk('ellipse', { cx: X(-7.9), cy: Y(3), rx: 14, ry: 12, class: 'ot' }, s); mk('path', { d: D([P(17, 12.6), P(19.4, 22)]), class: 'la' }, s); mk('path', { d: D([[4, Y(1.1)], [376, Y(1.1)]]), class: 'dn' }, s);
  mk('text', { x: 6, y: Y(-2.4) }, s, 'dno 40\u00a0m'); mk('text', { x: X(-30), y: Y(14) }, s, 'paluba 28\u00a0m'); mk('text', { x: X(21), y: Y(18) }, s, 'lano');
  mk('path', { d: D([...U.map(u => [X(xu(u, 1)), Z(-pul(u, 1))]), ...U.slice().reverse().map(u => [X(xu(u, 1)), Z(pul(u, 1))])], 1), class: 'tr' }, s); mk('rect', { x: X(-21), y: Z(-3.2), width: 40 * K, height: 6.4 * 4.6, class: 'tr' }, s); mk('circle', { cx: X(6), cy: Z(0), r: 7, class: 'ot' }, s); mk('rect', { x: X(-12.4), y: Z(-2), width: 32, height: 18, class: 'ot' }, s);
  mk('text', { x: X(-41), y: Z(-7.2) }, s, 'levobok'); mk('text', { x: X(-41), y: Z(9.4) }, s, 'pravobok');
  ITEMS.forEach((i, k) => { const [x, y, z] = i.at, t = found.includes(i.id) || bag.includes(i.id) ? 'got' : i.uvnitr && !kurz ? 'zam' : ''; for (const cy of [Y(y), Z(z)]) { const g = mk('g', { class: 'n ' + t }, s); mk('circle', { cx: X(x), cy, r: 8.5 }, g); mk('text', { x: X(x), y: cy + 5, 'text-anchor': 'middle' }, g, k + 1); } });
  if (me) { const l = me.p.clone().applyMatrix4(SHIP.inv), d = V3(-sin(me.yaw), 0, -cos(me.yaw)).transformDirection(SHIP.inv), x = c(X(l.x), 10, 370); mk('circle', { cx: x, cy: c(Y(l.y), 9, 118), r: 6, class: 'me' }, s); mk('path', { d: 'M11 0L-7 -7L-3 0L-7 7Z', transform: `translate(${x} ${c(Z(l.z), 148, 254)}) rotate(${Math.atan2(d.z, d.x) * 180 / PI})`, class: 'me' }, s); }
}

const lp = V3(), dole = (x, y, z) => abs(x) < 36 && y > .1 && y < 6.5 && abs(z) < pul(x / L, sat(y / 7)) - .15;
export const gautsch = {
  id: 'gautsch', name: 'Baron Gautsch', hloubka: 40, kurz: 'hloubka', foto: true, D: [24, 40, 33, 12], tab: [27, 30, 33, 36, 39], uvod: 'Skutečný vrak u\u00a0Rovinje. Rakousko-uherský parník najel 13.\u00a0srpna 1914 na minu. Paluba je ve 28\u00a0metrech, dno ve 40. Je to chráněná památka a\u00a0hrob, proto odsud neodneseš nic než fotky.',
  dolu: 'Sleduj lano dolů na nástavbu', lano: 'Lano k lodi', zpet: 'Zpátky na palubě', hotovo: ['Baron Gautsch je zdokumentovaný', 'Máš všech deset snímků.'], male: 'Zvířata', vykup: 'Snímky jsou v\u00a0dokumentaci vraku.', prazdno: 'Zatím žádný snímek', nic: 'Bez snímku, ale', ztrata: 'Fotoaparát zůstal na dně.',
  drobne: 'Zvířata jsou při každém ponoru jinde a\u00a0platí se pokaždé. Model je zjednodušený podle veřejných popisů, skutečný ponor podle něj neplánuj. Na skutečný vrak se smí jen s\u00a0oprávněným centrem.',
  ITEMS, zvirata: ZVER.map(z => z[0]), ground: groundG, dosah: [46, 20, 13], R: 66, minD: 8, bonus: [1500, 3500], motor: true, odvoz: 'Loď tě veze do komory.', stred: 'k\u00a0vraku', kal: .5, sed: 10, slunce: [0, -34, 0, 44, 24], boxes: [[-37, .1, -5.6], [37, 6.95, 5.6], [0, -90, 0], [0, -90, 0]],
  inside: p => { lp.copy(p).applyMatrix4(SHIP.inv); return dole(lp.x, lp.y, lp.z) ? 1 : 0; }, overL: dole, blizko: p => { lp.copy(p).applyMatrix4(SHIP.inv); return hypot(max(0, abs(lp.x) - 40), max(0, lp.y - 12, -lp.y), max(0, abs(lp.z) - 5.8)); },
  voda: { uExt: [.15, .058, .058], uSunK: [.05, .0155, .0145], uDeep: [.004, .030, .042], uShal: [.055, .40, .43], uGlow: [.05, .17, .14], uDk: .034 }, kalC: [.05, .10, .085], mapa,
  menu: (t, S, c, l) => { const a = t * .05 + 1, w = innerWidth > 700, b = SHIP.m; S.pos.set(12 + 4 * cos(a), 15.4 + .5 * sin(a * 2), 3 + 3 * sin(a)).applyMatrix4(b); S.yaw = -a - PI + NAT; const q = .7 + .25 * sin(t * .05); c.set(14 + 17 * sin(q), 17.6 + .8 * sin(t * .1), 17 * cos(q) + 2).applyMatrix4(b); l.set(w ? 0 : 7, w ? 11.5 : 9, 0).applyMatrix4(b); },
  build(scene) { makeGround(scene); vrak(scene); narust(scene); const M = motivy(scene); return { fish: new RybyG(scene), boat: makeBoat(scene, [17, YB + .3, 0]), items: M.items, deal: M.deal }; },
};
