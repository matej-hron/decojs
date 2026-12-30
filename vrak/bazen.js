// Výcvikový bazén: mělčina 3 m, svah a hluboká část 8 m, dlaždice, čáry a značky hloubky na stěně.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, M4, mg, box, rod, tex, lerp, sat, hash, SHIP, LINE } from './svet.js';
const { sin, cos, PI, abs, floor, min, max } = Math, X0 = -12, X1 = 12, Z0 = -7, Z1 = 7, nb = '\u00a0';
const dno = x => -lerp(3, 8, sat((x + 7) / 4));
export const groundB = (x, z) => x < X0 || x > X1 || z < Z0 || z > Z1 ? 1 : dno(x);

function dlazby(f) { return tex(256, (u, v) => { const n = 8, a = u * n % 1, b = v * n % 1, s = min(a, 1 - a, b, 1 - b) < .035, k = .93 + .07 * hash(floor(u * n), floor(v * n)); return s ? [.62, .70, .72] : f(k); }, 1); }
function stavba(scene) {
  const T = dlazby(k => [.70 * k, .88 * k, .92 * k]), M = mat({ map: T, side: THREE.DoubleSide, roughness: .35, vertexColors: true }), P = [], N = [], UVs = [], C = [], c = new THREE.Color();
  // stěna rozdělená na dílky, ať na ní hezky hraje světlo; uv v metrech
  const q = (a, b, e, d, n, col = 0xffffff) => { c.set(col); for (const v of [a, b, e, a, e, d]) { P.push(...v); N.push(...n); UVs.push((abs(n[0]) > .5 ? v[2] : v[0]) / 2, (abs(n[1]) > .5 ? v[2] : v[1]) / 2); C.push(c.r, c.g, c.b); } };
  const xs = [X0, -7, -3, X1]; for (let i = 0; i < 3; i++) { const a = xs[i], b = xs[i + 1], ya = dno(a), yb = dno(b), l = Math.hypot(b - a, yb - ya), n = [(ya - yb) / l, (b - a) / l, 0]; q([a, ya, Z0], [a, ya, Z1], [b, yb, Z1], [b, yb, Z0], n);
    for (const z of [-3.5, 0, 3.5]) q([a, ya + .012, z - .13], [a, ya + .012, z + .13], [b, yb + .012, z + .13], [b, yb + .012, z - .13], n, 0x174a78);
    for (const [z, s] of [[Z0, 1], [Z1, -1]]) q([a, ya, z], [b, yb, z], [b, .6, z], [a, .6, z], [0, 0, s]); }
  q([X0, -3, Z0], [X0, -3, Z1], [X0, .6, Z1], [X0, .6, Z0], [1, 0, 0]); q([X1, -8, Z0], [X1, -8, Z1], [X1, .6, Z1], [X1, .6, Z0], [-1, 0, 0]);
  for (const [z, s] of [[Z0 + .02, 1], [Z1 - .02, -1]]) for (const y of [-3, -5]) q([X0, y - .06, z], [X1, y - .06, z], [X1, y + .06, z], [X0, y + .06, z], [0, 0, s], y === -3 ? 0xffa030 : 0x2a78b8);
  for (const y of [-3, -5]) q([X1 - .02, y - .06, Z0], [X1 - .02, y - .06, Z1], [X1 - .02, y + .06, Z1], [X1 - .02, y + .06, Z0], [-1, 0, 0], y === -3 ? 0xffa030 : 0x2a78b8);
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', P, 3); F('normal', N, 3); F('uv', UVs, 2); F('color', C, 3); const m = new THREE.Mesh(g, M); m.receiveShadow = true; scene.add(m);
  // čísla hloubky
  for (const d of [1, 2, 3, 4, 5, 6, 7]) { const k = document.createElement('canvas'); k.width = 256; k.height = 128; const x = k.getContext('2d'); x.fillStyle = '#e9f4f4'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#123c5c'; x.font = '700 104px "Saira Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d + nb + 'm', 128, 70); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
    const mm = mat({ map: t, roughness: .4 }), G = new THREE.PlaneGeometry(1, .5); for (const [px, pz, r] of [[2, Z0 + .03, 0], [9, Z0 + .03, 0], [2, Z1 - .03, PI], [9, Z1 - .03, PI], [X1 - .03, 0, -PI / 2]]) { const o = new THREE.Mesh(G, mm); o.position.set(px, -d, pz); o.rotation.y = r; scene.add(o); } }
  const it = []; for (const s of [-.25, .25]) it.push([rod([-11.8, .5, s], [-11.8, -2.6, s], .03, 8), null, 0xd4dadc]); for (let i = 0; i < 8; i++) it.push([rod([-11.8, .1 - i * .34, -.25], [-11.8, .1 - i * .34, .25], .024, 8), null, 0xd4dadc]);
  // dvě závaží na dně, ať je k čemu se vztahovat
  for (const [x, z] of [[8.5, -4.5], [8.5, 4.5]]) it.push([box(.5, .3, .5), M4([x, -7.85, z]), 0x3a4247], [rod([x, -7.7, z], [x, -.1, z], .012), null, 0xf5d742]); scene.add(new THREE.Mesh(mg(it), mat({ vertexColors: true, roughness: .4, metalness: .2 })));
}

export const bazen = {
  id: 'bazen', name: 'Základní výcvik', hloubka: 8, D: [6, 8, 8, 10], tab: [], uvod: 'Bazén, osm metrů vody a\u00a0instruktor, který ukazuje, co dělat. Každá lekce trvá minutu nebo dvě.', dolu: '', lano: '', zpet: '', hotovo: ['', ''], drobne: '', odvoz: '', stred: 'do bazénu',
  ITEMS: [], ground: groundB, dosah: [1, 1, 1], meze: [X0, X1, Z0, Z1], R: 40, minD: 99, bonus: [0, 0], kal: 0, sed: 30, slunce: [0, -5, 0, 15, 12], boxes: [[0, -90, 0], [0, -90, 0], [0, -90, 0], [0, -90, 0]],
  inside: () => 0, overL: () => false, blizko: () => 99,
  voda: { uExt: [.075, .024, .017], uSunK: [.05, .016, .011], uDeep: [.02, .16, .24], uShal: [.10, .50, .62], uGlow: [.05, .14, .16], uDk: .02 }, kalC: [.1, .2, .22],
  menu: (t, S, c, l) => { const a = t * .09, w = innerWidth > 700; S.pos.set(4 + 3.4 * cos(a), -4.4 + .5 * sin(a * 2), 2.6 * sin(a)); S.yaw = -a - PI; c.set(-1.5 + .6 * sin(t * .07), -3.6, 5.2); l.set(w ? 2.6 : 5, w ? -4.2 : -6, 0); },
  build(scene) { stavba(scene); SHIP.tris = new Float32Array(0); SHIP.n = 0; LINE.top.set(3, 0, 0); LINE.bot.set(3, -7, 0); const boat = new THREE.Group(); scene.add(boat); return { fish: { update() { } }, boat, items: [], deal() { } }; },
};
