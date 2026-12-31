// Lokalita Medvědí jáma: zatopená krasová propast s kolmými stěnami, dno v 62 m. Jen se fotí. Je vymyšlená.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { V3, rnd, fbm, M4, mg, smooth, box, cyl, tube, lathe, lerp, sat, ss, tex, tile, branch, inst, rocks, body, school, swim, makeBoat, SHIP, LINE } from './svet.js';
import { motivy, ZVER } from './gautsch.js';
import { mk, D, sever } from './mapka.js';
const { sin, cos, PI, abs, hypot, min, max, atan2 } = Math;

// ---------- tvar jámy: okraj v 8 m, police v 24 a 42 m (každá jen na kus obvodu), dno v 62 m ----------
const uhel = (a, s, w) => ss(w, w * .55, abs(atan2(sin(a - s), cos(a - s))));
export function groundJ(x, z) {
  const r = hypot(x, z), a = atan2(z, x), n = (fbm(cos(a) * 2.2 + 20, sin(a) * 2.2 + 20, 3) - .44) * 5, e = r + n, p1 = 2.6 * uhel(a, 2.5, 1.1), p2 = 2.8 * uhel(a, -.5, 1.3), b = fbm(x * .5 + 40, z * .5 + 40, 3) - .44;
  let h = -62 + .5 * b * ss(6, 11, r) + 2.2 * ss(9, 15, e) * ss(11, 14.5, r);
  h += ss(14.6, 16, e) * 17.8; h += ss(16 + p1, 17.3 + p1, e) * 18; h += ss(17.3 + p1 + p2, 19 + p1 + p2, e) * 16;
  return h + b * ss(24, 34, r) * 3 + ss(30, 60, r) * 1.5;
}
// bod u stěny ve směru a a hloubce d, odsazený o k metrů dovnitř
const stena = (a, d, k = 0) => { let r = 8; while (r < 40 && groundJ(cos(a) * r, sin(a) * r) < -d) r += .05; r -= k; return V3(cos(a) * r, -d, sin(a) * r); };

function skala(scene) {
  const A = LOW ? 150 : 240, R = [0]; for (let r = 1.2; r < 13; r += 1.2) R.push(r); for (let r = 13; r < 27.5; r += LOW ? .26 : .17) R.push(r); for (let r = 28; r < 120; r *= 1.12) R.push(r);
  const P = [], T = [], ix = [], n = R.length; for (let j = 0; j < n; j++) for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, q = i % A / A * 2 * PI, x0 = cos(q) * R[j], z0 = sin(q) * R[j], y = groundJ(x0, z0), s = ss(.8, 4, abs(groundJ(x0 * 1.03, z0 * 1.03) - groundJ(x0 * .97, z0 * .97))), d = s * (fbm(cos(q) * 14 + y * .13 + 50, sin(q) * 14 + y * .55 + 50, 4) - .46) * 1.7, k = 1 + d / max(R[j], 1); P.push(x0 * k, y, z0 * k); T.push(a * 17 * .22, (R[j] + y) * .22); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < n; j++) { const a = j * (A + 1), b = a + A, v = V3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); for (const i of [a, b]) N.setXYZ(i, v.x, v.y, v.z); }
  const C = [], c = new THREE.Color(), pis = new THREE.Color(0xe2d6b4), vap = new THREE.Color(0xc9c2ae), tma = new THREE.Color(0x77705f), ruz = new THREE.Color(0xa8486a), oran = new THREE.Color(0xc8702e), ras = new THREE.Color(0x76803c);
  for (let i = 0; i < N.count; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], q = atan2(z, x) * 9, f = fbm(q * .5 + 30, y * .35 + 30, 3), h = fbm(q * 1.5 + 60, y * 1.2 + 60, 3), st = ss(.9, .6, N.getY(i));
    c.copy(vap).lerp(tma, sat(f * 2 - .5) * .8).lerp(ras, ss(-28, -10, y) * sat(h * 2.4 - .6)).lerp(h > .46 ? ruz : oran, ss(-18, -30, y) * sat(abs(h - .46) * 7 - .12)); if (st < 1) c.lerp(pis, (1 - st) * ss(-18, -30, y)); C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const t = tex(256, (u, v) => { const a = tile((x, y) => fbm(x * 8 + 4, y * 8 + 4, 5), u, v), b = tile((x, y) => fbm(x * 30 + 4, y * 30 + 7, 3), u, v), k = .5 + a * .8 - b * .28; return [k, k, k * .98]; }, 1);
  const m = new THREE.Mesh(g, mat({ vertexColors: true, map: t, bumpMap: t, bumpScale: 3.6, roughness: .96 })); m.receiveShadow = true; scene.add(m);
}

// ---------- motivy ----------
const OKNO = stena(1.55, 27), KRAP = stena(-1.6, 47), KOT = (() => { const p = stena(2.5, 43, 0); for (let k = 0; k < 40; k++) { const q = V3(p.x + cos(2.5) * k * .1, 0, p.z + sin(2.5) * k * .1), y = groundJ(q.x, q.z); if (y > -42.7 && abs(groundJ(q.x * 1.02, q.z * 1.02) - y) < .4) return V3(q.x, y, q.z); } return p; })();
const polozit = (a, r, up = 0) => V3(cos(a) * r, groundJ(cos(a) * r, sin(a) * r) + up, sin(a) * r), AMF = polozit(2.9, 9.5), SOC = polozit(.35, 10.5), GOR = stena(-2.7, 32, .5);
const ITEMS = [
  { id: 'jokno', name: 'Skalní okno', cena: 2500, where: 'v jižní stěně ve 27\u00a0m', at: OKNO.clone().multiplyScalar(.86).setY(-26.4).toArray(), r: 9 },
  { id: 'jgorg', name: 'Rudé gorgonie', cena: 3000, where: 've stěně ve 32\u00a0m', at: GOR.toArray(), r: 6 },
  { id: 'jkotva', name: 'Kotva na polici', cena: 5000, where: 'na polici ve 42\u00a0m', at: [KOT.x, KOT.y + .7, KOT.z], r: 7 },
  { id: 'jkrap', name: 'Krápníky', cena: 6000, where: 'pod převisem ve 48\u00a0m', at: KRAP.clone().multiplyScalar(.9).setY(-48.2).toArray(), r: 7 },
  { id: 'jamfory', name: 'Hromada amfor', cena: 9000, where: 'na dně u stěny', at: [AMF.x, AMF.y + .5, AMF.z], r: 7 },
  { id: 'jsocha', name: 'Socha bez hlavy', cena: 9000, where: 'na dně v 62\u00a0m', at: [SOC.x, SOC.y + 1.2, SOC.z], r: 7 },
].map(i => ({ ...i, foto: true }));
export const SOCHA = SOC;
const dno = (a, r) => [...polozit(a, r).toArray(), a * 2 + 1];
const ZV = [ZVER.find(z => z[0] === 'Humr'), ZVER.find(z => z[0] === 'Ropušnice'), ZVER.find(z => z[0] === 'Máčka skvrnitá')].map(([n, c, f, s], i) => [n, c + 300, f, s, [[-1.9, 8.8], [1.9, 9.5], [3.9, 8.6]].map(([a, r]) => dno(a + i * .5, r))]);

function motiv(scene, R) {
  const kam = mat({ vertexColors: true, roughness: .9 }), add = (it, m = kam) => { const o = new THREE.Mesh(mg(it, .4), m); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const hrbol = (g, k) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = fbm(v.x * .9 + 70, v.y * .9 + v.z * .7 + 70, 4) - .46; const n = g.attributes.normal; p.setXYZ(i, v.x + n.getX(i) * q * k, v.y + n.getY(i) * q * k, v.z + n.getZ(i) * q * k); } g.computeVertexNormals(); return g; };
  // skalní okno: oblouk ze stěny, dá se podplavat
  { const u = V3(cos(1.55), 0, sin(1.55)), pts = [], A = [[1, 3.2], [-2.2, 3], [-4.1, 1], [-4.3, -1.6], [-2.6, -3.8], [1, -4.2]].map(([k, y]) => OKNO.clone().addScaledVector(u, k).setY(-26.4 + y)); add([[hrbol(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(A), LOW ? 50 : 90, .95, 18), 1.3), null, 0xb9ab90]]); const c = new THREE.CatmullRomCurve3(A); for (let i = 0; i <= 14; i++) { const p = c.getPoint(i / 14); pts.push(p); R.push([p.x, p.y, p.z, 1.05]); } }
  // převis s krápníky: vyrostly na suchu, než jámu zalilo moře
  { const u = V3(cos(-1.6), 0, sin(-1.6)), l = [[], [], []], st = []; for (let i = -3; i <= 3; i++) { const p = KRAP.clone().addScaledVector(u, -.9 - .5 * cos(i * .5)).add(V3(-u.z * i * 1.15, 1.2 + .15 * sin(i * 2), u.x * i * 1.15)); l[(i + 3) % 3].push([M4(p.toArray(), [0, i, 0], [1.9, 1.05, 1.9]), 0xb3a68c]); R.push([p.x, p.y, p.z, 1.35]); }
    rocks(scene, l); for (let i = 0; i < 44; i++) { const w = rnd(-3.6, 3.6), k = -rnd(.3, 2.2), h = rnd(.35, 1.5) * (1.25 - abs(w) * .16), p = KRAP.clone().addScaledVector(u, k).add(V3(-u.z * w, .75, u.x * w)); st.push([new THREE.ConeGeometry(rnd(.05, .13), h, 7).rotateX(PI).translate(0, -h / 2, 0), M4(p.toArray()), 0xe6dcc0, .12]); } add(st); }
  // kotva admirálka
  { const m = M4([KOT.x, KOT.y + .55, KOT.z], [.25, .9, 1.05]), F = 0x6a4028, o = add([[cyl(.075, .1, 2.6, 10), null, F], [tube([[-.95, -.65, 0], [-.6, -1.15, 0], [0, -1.35, 0], [.6, -1.15, 0], [.95, -.65, 0]], .09, 20, 8), null, F], [cyl(.06, .06, 1.9, 8), M4([0, 1.05, 0], [PI / 2, 0, 0]), F], [new THREE.TorusGeometry(.2, .035, 8, 18), M4([0, 1.5, 0]), F], ...[-1, 1].map(s => [box(.36, .05, .34), M4([s * .92, -.68, 0], [0, 0, s * .95]), F])]); o.applyMatrix4(m); }
  // amfory
  { const am = lathe([[0, -.5], [.03, -.5], [.06, -.42], [.15, -.15], [.19, .1], [.16, .27], [.07, .36], [.055, .52], [.085, .56], [.05, .56], [.04, .4], [0, .38]], 18), u = [-1, 1].map(s => tube([[s * .05, .5, 0], [s * .15, .48, 0], [s * .17, .36, 0], [s * .14, .27, 0]], .017, 8, 5)), it = []; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = .32 * Math.sqrt(i), m = M4([AMF.x + cos(a) * r * 1.2, 0, AMF.z + sin(a) * r], [rnd(-.4, .4), rnd(6), i % 5 ? 1.45 + rnd(-.25, .25) : .2]); m.elements[13] = groundJ(m.elements[12], m.elements[14]) + .16 + max(0, .52 - r * .33) + (i % 5 ? 0 : .3); const c = [0x9a5632, 0x8c4a2a, 0xa86a44][i % 3]; it.push([am, m, c, .12], ...u.map(g => [g, m, c])); } add(it); }
  // socha bez hlavy
  { const it = [[box(1.1, .5, 1.1), M4([0, .2, 0]), 0x8f887a], [lathe([[.36, .45], [.33, .8], [.27, 1.3], [.24, 1.6], [.28, 1.85], [.3, 2.05], [.22, 2.22], [.09, 2.28], [.085, 2.4], [0, 2.4]], 28), M4([0, 0, 0], [0, 0, 0], [1.08, 1, .72]), 0x7f796c]]; for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI; it.push([tube([[cos(a) * .37, .46, sin(a) * .27], [cos(a + .12) * .31, 1.1, sin(a + .12) * .22], [cos(a + .3) * .26, 1.65, sin(a + .3) * .18]], .03, 10, 5), null, 0x777164]); }
    it.push([tube([[-.3, 2.02, 0], [-.45, 1.7, .05], [-.36, 1.4, .24], [-.1, 1.42, .3]], .075, 14, 8), null, 0x7f796c], [tube([[.3, 2.02, 0], [.52, 2, -.02], [.7, 2.2, .04]], .075, 10, 8), null, 0x7f796c]); const o = add(it); o.position.set(SOC.x, SOC.y - .1, SOC.z); o.rotation.set(.06, atan2(-SOC.x, -SOC.z), .05); R.push([SOC.x, SOC.y + .9, SOC.z, .5], [SOC.x, SOC.y + 1.8, SOC.z, .4]); }
}

function porost(scene, R) {
  const L = [[], [], []]; for (let i = 0; i < 90; i++) { const a = rnd(2 * PI), r = i < 55 ? rnd(8.5, 13.5) : rnd(23, 46), x = cos(a) * r, z = sin(a) * r, s = rnd(.25, .9) + rnd() ** 5 * 1.1; if (hypot(x - SOC.x, z - SOC.z) < 2 || hypot(x - AMF.x, z - AMF.z) < 2.8) continue; const y = groundJ(x, z); L[i % 3].push([M4([x, y + s * .1, z], [rnd(.6), rnd(6), rnd(.6)], [s, s * .8, s]), [0xc4b9a0, 0xa99c86, 0xb0a07c][i % 3]]); if (s > .7) R.push([x, y + s * .1, z, s * .85]); } rocks(scene, L);
  // gorgonie: vějíře kolmo ke stěně
  const v = []; for (let i = 0; i < 4; i++) branch(v, V3(rnd(-.04, .04), 0, 0), V3(rnd(-.6, .6), 1, 0).normalize(), .34, .026, LOW ? 4 : 5, true, 0xffffff); const l = [], h = [], up = V3(0, 1, 0), q = new THREE.Quaternion();
  const N = LOW ? 110 : 190; for (let i = 0; i < N; i++) { const u = i < 34, a = u ? -2.7 + rnd(-.13, .13) : rnd(2 * PI), d = u ? 32 + rnd(-2.2, 2.2) : rnd(26, 56), p = stena(a, d, -.1); if (hypot(p.x - KRAP.x, p.y - KRAP.y, p.z - KRAP.z) < 5) continue; const s = rnd(.6, 1.2) * (u ? 1.2 : 1), o = a + rnd(-.35, .35), y = V3(-cos(o) * .6, .8, -sin(o) * .6).normalize(), x = V3(-sin(o), 0, cos(o)), m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).scale(V3(s, s, s)).setPosition(p); l.push([m, [0xb01838, 0xc42a48, 0x8e1a4a, 0xd8a02a][i % 9 ? i % 3 : 3]]); }
  inst(scene, mg(v), mat({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }, { sway: .08 }), l, false);
  const it = []; for (let i = 0; i < 5; i++) { const g = rnd(.25, .6); it.push([lathe([[.04, 0], [.055, g * .6], [.06, g], [.035, g], [.025, g * .6]], 8), M4([rnd(-.12, .12), 0, rnd(-.12, .12)], [rnd(-.4, .4), 0, rnd(-.4, .4)]), 0xffffff, .15]); }
  for (let i = 0; i < 110; i++) { const a = rnd(2 * PI), p = stena(a, rnd(14, 58), -.1); q.setFromUnitVectors(up, V3(-cos(a), .7, -sin(a)).normalize()); const s = rnd(.5, 1.2); h.push([new THREE.Matrix4().compose(p, q.clone(), V3(s, s, s)), [0xe0a020, 0xd8682a, 0xc8b89a, 0x8a4a80][i % 4]]); } inst(scene, mg(it), mat({ vertexColors: true, roughness: .8 }), h, false);
}

class RybyJ {
  constructor(scene) {
    this.s = [school(scene, LOW ? 80 : 190, body(0x6a8088, 0xe8efee, 0xa8b8bc, .11), .2, [5, 2, 5], t => [9 * cos(t * .06), -14 + 1.5 * sin(t * .13), 9 * sin(t * .06)], 1.1),
      school(scene, LOW ? 50 : 110, body(0xd8562c, 0xf09a6a, 0xe8702c, .19), .13, [2.6, 2.6, 2.6], t => [12 * cos(2.2 + .25 * sin(t * .05)), -30 + 2 * sin(t * .09), 12 * sin(2.2 + .25 * sin(t * .05))], .5),
      school(scene, 14, body(0x8a9490, 0xe4e8e2, 0x55605c, .22), .45, [3, 1, 3], t => [8 * cos(-t * .05 + 2), -38 + sin(t * .1), 8 * sin(-t * .05 + 2)], .7)];
  }
  update(t, dt, dv) { swim(this.s, t, dt, dv); }
}

// ---------- mapka: vlevo řez od západu k východu, vpravo pohled shora, sever nahoře ----------
function mapa(boxEl, { found, bag = [] }) {
  boxEl.replaceChildren(); const X = x => 100 + x * 3.7, Y = y => 22 - y * 3.2, X2 = x => 285 + x * 3.7, Z = z => 122 + z * 3.7, s = mk('svg', { viewBox: '0 0 380 246', role: 'img', 'aria-label': 'Mapka Medvědí jámy v řezu a shora s očíslovanými motivy' }, boxEl);
  const P = []; for (let x = -25; x <= 25; x += .25) P.push([X(x), Y(groundJ(x, 0))]); mk('path', { d: D([...P, [X(25), 240], [X(-25), 240]], 1), class: 'ot' }, s); mk('path', { d: D(P), class: 'dn' }, s); mk('path', { d: D([[X(-25), Y(0)], [X(25), Y(0)]]), class: 'pa' }, s);
  mk('path', { d: D([[X(LINE.top.x), Y(0)], [X(LINE.bot.x), Y(LINE.bot.y)]]), class: 'la' }, s); mk('text', { x: X(LINE.top.x) + 7, y: Y(-6) }, s, 'lano'); mk('text', { x: X(0), y: 237, 'text-anchor': 'middle' }, s, 'dno 62\u00a0m'); mk('text', { x: X(-25), y: 16 }, s, 'okraj 8\u00a0m');
  for (const [d, c] of [[9, 'tr'], [25, 'pa'], [52, 'ot']]) { const Q = []; for (let i = 0; i < 90; i++) { const p = stena(i / 45 * PI, d); Q.push([X2(p.x), Z(p.z)]); } mk('path', { d: D(Q, 1), class: c }, s); } mk('circle', { cx: X2(LINE.top.x), cy: Z(LINE.top.z), r: 4.5, class: 'lb' }, s);
  ITEMS.forEach((i, k) => { const [x, y, z] = i.at, t = found.includes(i.id) || bag.includes(i.id) ? 'got' : ''; for (const [cx, cy] of [[X(x), Y(y)], [X2(x), Z(z)]]) { const g = mk('g', { class: 'n ' + t }, s); mk('circle', { cx, cy, r: 8.5 }, g); mk('text', { x: cx, y: cy + 5, 'text-anchor': 'middle' }, g, k + 1); } });
  const g = mk('g', { transform: 'translate(334 0)' }, s); sever(g, X, Z, null, 32);
}

export const jama = {
  id: 'jama', name: 'Medvědí jáma', hloubka: 62, kurz: 'deko', deko: true, foto: true, vidiny: true, D: [20, 62, 60, 6], tab: [20, 30, 40, 50, 60], uvod: 'Zatopená krasová propast. Okraj je v\u00a08\u00a0metrech, dno v\u00a062\u00a0a\u00a0stěny padají kolmo dolů. Proč se jmenuje Medvědí, ti nikdo neřekne. Prý to uvidíš, když tam vydržíš dost dlouho.',
  vtip: 'Kdo dole uvidí medvěda, stoupá!', dolu: 'Sleduj lano dolů do jámy', lano: 'Lano k lodi', zpet: 'Zpátky na palubě', hotovo: ['Medvědí jáma je zdokumentovaná', 'Máš všech šest snímků. Medvěd na žádném není.'], male: 'Zvířata', vykup: 'Snímky jsou v\u00a0archivu.', prazdno: 'Zatím žádný snímek', nic: 'Bez snímku, ale', ztrata: 'Fotoaparát zůstal na dně.',
  drobne: 'Zvířata jsou při každém ponoru jinde a\u00a0platí se pokaždé. Jáma je vymyšlená. Tak hluboko na vzduch už dusík silně omamuje, proto se tam ve skutečnosti plave s\u00a0trimixem.',
  ITEMS, zvirata: ZV.map(z => z[0]), ground: groundJ, dosah: [0, 0, 0], R: 40, minD: 8, bonus: [2000, 4500], motor: true, odvoz: 'Loď tě veze do komory.', stred: 'k\u00a0jámě', kal: .7, sed: 12, slunce: [0, -30, 0, 30, 32], boxes: [[0, -90, 0], [0, -90, 0], [0, -90, 0], [0, -90, 0]],
  inside: () => 0, overL: () => false, blizko: () => 99, mapa,
  // kolmá stěna: výškové pole by potápěče zvedalo nahoru, proto se odtlačuje ke středu
  tlak: (p, r) => { const q = hypot(p.x, p.z); if (q < 6 || p.y > -7) return false; const ux = p.x / q, uz = p.z / q; let n = 0; while (n < 40 && groundJ(p.x + ux * r, p.z + uz * r) > p.y + .7) { p.x -= ux * .06; p.z -= uz * .06; n++; } return n > 0; },
  voda: { uExt: [.13, .043, .038], uSunK: [.044, .0165, .0112], uDeep: [.002, .016, .044], uShal: [.05, .36, .58], uGlow: [.05, .17, .2], uDk: .037 }, kalC: [.07, .11, .11],
  menu: (t, S, c, l) => { const a = t * .05 + 2, w = innerWidth > 700; S.pos.set(3 + 4 * cos(a), -19 + .6 * sin(a * 2), 4 * sin(a)); S.yaw = -a - PI; const q = 1.2 + .4 * sin(t * .04); c.set(10.5 * cos(q), -23.5 + .8 * sin(t * .1), 10.5 * sin(q)); l.set(w ? -5 : 1, w ? -17 : -20, -2); },
  build(scene) { SHIP.tris = new Float32Array(0); SHIP.n = 0; skala(scene); motiv(scene, this.rocks); porost(scene, this.rocks); const M = motivy(scene, ITEMS, ZV), boat = makeBoat(scene, [-2, groundJ(-2, -6) + .3, -6]); return { fish: new RybyJ(scene), boat, items: M.items, deal: M.deal }; },
};
