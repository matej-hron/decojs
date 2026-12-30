// Mapky: řez a pohled shora. U vraku se obrys počítá ze stejných křivek jako 3D model; čísla odpovídají seznamu nálezů.
import { V3, SHIP, karolina, HL, hx, sheer, half, deckY } from './svet.js';
const N = 'http://www.w3.org/2000/svg', nb = '\u00a0', K = 6.35, X = x => 190 + x * K, Y = y => 118 - y * K, Z = z => 214 + z * K;
export const mk = (n, a, p, t) => { const e = document.createElementNS(N, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; p.append(e); return e; };
export const D = (P, z) => P.map((p, i) => (i ? 'L' : 'M') + p.map(v => v.toFixed(1)).join(' ')).join('') + (z ? 'Z' : ''), U = Array.from({ length: 41 }, (_, i) => i / 20 - 1);
const hl = (x, y) => Math.round(-V3(x, y, 0).applyMatrix4(karolina.F?.m ?? SHIP.m).y) + nb + 'm'; // skutečná hloubka místa na lodi
// found: vylovené dřív, bag: v síťce, vrak: má vrakový kurz, me: { p, yaw } poloha potápěče nebo null
export const mapka = (box, l, o) => l.mapa ? l.mapa(box, o) : (l.id === 'lom' ? mapaLom : mapaVrak)(box, l, o);
function mapaVrak(box, { ITEMS }, { found, bag = [], vrak, me = null }) {
  box.replaceChildren(); const s = mk('svg', { viewBox: '0 0 380 288', role: 'img', 'aria-label': 'Mapka vraku z boku a shora s očíslovanými nálezy' }, box), P = (x, y) => [X(x), Y(y)], R = (x0, y0, x1, y1, c) => mk('path', { d: D([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], 1), class: c }, s);
  // z boku
  mk('path', { d: D([...U.map(u => P(hx(u, 1), sheer(u))), ...U.slice().reverse().map(u => P(hx(u, 0), 0))], 1), class: 'tr' }, s); R(-18, 5.72, -9.7, 8.75, 'tr'); R(-14.2, 8.75, -9.7, 11.3, 'tr'); R(-17.7, 8.75, -15.6, 13.2, 'tr');
  mk('path', { d: D(U.slice(1, -1).map(u => P(hx(u, .87), deckY(u)))), class: 'pa' }, s); for (const u of [.46, .05, -.36, -.86]) mk('path', { d: D([P(u * HL, 1.3), P(u * HL, deckY(u))]), class: 'pa' }, s);
  for (const L of [[[1.2, deckY(.05)], [1.8, 15]], [[16.2, deckY(.7)], [16.4, 12.2]]]) mk('path', { d: D(L.map(p => P(...p))), class: 'st' }, s);
  mk('path', { d: D([P(16.3, 9.5), P(19.6, 17.5)]), class: 'la' }, s); mk('text', { x: X(20.4), y: Y(15.6) }, s, 'lano');
  mk('path', { d: D([[4, Y(1.9)], [376, Y(1.1)]]), class: 'dn' }, s); mk('text', { x: 6, y: Y(-2.7) }, s, 'dno ' + hl(0, 1.2)); mk('text', { x: 6, y: Y(10) }, s, 'záď ' + hl(-20, 7)); mk('text', { x: 376, y: Y(9.8), 'text-anchor': 'end' }, s, 'příď ' + hl(18, 8));
  // shora: z kladné je na mapce dole
  mk('path', { d: D([...U.map(u => [X(hx(u, 1)), Z(-half(u, 1))]), ...U.slice().reverse().map(u => [X(hx(u, 1)), Z(half(u, 1))])], 1), class: 'tr' }, s);
  const r = (x0, x1, w, c) => mk('rect', { x: X(x0), y: Z(-w), width: (x1 - x0) * K, height: 2 * w * K, class: c }, s); r(.14 * HL, .38 * HL, 2, 'ot'); r(-.28 * HL, -.04 * HL, 2, 'ot'); r(-18, -9.7, 3.1, 'tr'); mk('circle', { cx: X(-16.6), cy: Z(0), r: 7, class: 'ot' }, s); for (const x of [1.4, 16.3]) mk('circle', { cx: X(x), cy: Z(0), r: 2.2, class: 'bo' }, s);
  // nálezy
  ITEMS.forEach((i, k) => { const [x, y, z] = i.at, c = found.includes(i.id) || bag.includes(i.id) ? 'got' : i.uvnitr && !vrak ? 'zam' : ''; for (const cy of [i.dno ? Y(2.7) : Y(y), Z(z)]) { const g = mk('g', { class: 'n ' + c }, s); mk('circle', { cx: X(x), cy, r: 8.5 }, g); mk('text', { x: X(x), y: cy + 5, 'text-anchor': 'middle' }, g, k + 1); } });
  if (me) { const l = me.p.clone().applyMatrix4(SHIP.inv), d = V3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)).transformDirection(SHIP.inv), c = (v, a, b) => Math.max(a, Math.min(b, v)), x = c(X(l.x), 10, 370);
    mk('circle', { cx: x, cy: c(Y(l.y), 9, 122), r: 6, class: 'me' }, s); mk('path', { d: 'M11 0L-7 -7L-3 0L-7 7Z', transform: `translate(${x} ${c(Z(l.z), 146, 279)}) rotate(${Math.atan2(d.z, d.x) * 180 / Math.PI})`, class: 'me' }, s); }
}
// Lom: podélný řez a vrstevnice počítané ze skutečného dna.
function mapaLom(box, { ITEMS, ground: g }, { found, bag = [], me = null }) {
  box.replaceChildren(); const k = 3.6, X = x => 188 + x * k, Y = y => 14 - y * 4, Z = z => 186 + z * k * .78, c = (v, a, b) => Math.max(a, Math.min(b, v)), s = mk('svg', { viewBox: '0 0 380 288', role: 'img', 'aria-label': 'Mapka lomu z boku a shora s očíslovanými nálezy' }, box);
  // řez vedený autobusem
  const xs = Array.from({ length: 95 }, (_, i) => i - 47), dno = x => g(x, -5); mk('path', { d: D(xs.map(x => [X(x), Y(Math.min(dno(x), 2))])), class: 'dn' }, s); mk('path', { d: D([[X(-42), Y(0)], [X(42), Y(0)]]), class: 'pa' }, s);
  const A = 188 - 9 * k; mk('rect', { x: A - 17, y: Y(-15.1), width: 34, height: 11, rx: 3, class: 'tr' }, s); mk('rect', { x: X(4.5) - 8, y: Y(-6), width: 16, height: 3, class: 'tr' }, s); mk('path', { d: D([[X(1.4), Y(0)], [X(-2.2), Y(-17.2)]]), class: 'la' }, s);
  mk('text', { x: X(8), y: Y(-5.4) }, s, 'plošina 6' + nb + 'm'); mk('text', { x: X(9), y: Y(-15) }, s, 'dno 18' + nb + 'm');
  // vrstevnice
  for (const [d, cl] of [[0, 'tr'], [4, 'pa'], [9, 'pa'], [14.5, 'ot']]) { const P = []; for (let i = 0; i < 120; i++) { const a = i / 60 * Math.PI, x = Math.cos(a), z = Math.sin(a); let r = 1; while (r < 60 && g(x * r - 2, z * r - 4) < -d) r += .4; P.push([X(x * r - 2), Z(z * r - 4)]); } mk('path', { d: D(P, 1), class: cl }, s); }
  mk('rect', { x: -5.1 * k, y: -1.25 * k, width: 10.2 * k, height: 2.5 * k * .9, rx: 2, class: 'bu', transform: `translate(${X(-9)} ${Z(-5)}) rotate(${-.55 * 57.3 * .85})` }, s); mk('rect', { x: X(2.5), y: Z(-11.5), width: 4 * k, height: 4 * k * .78, class: 'pl' }, s); mk('rect', { x: -7, y: -3, width: 14, height: 6, rx: 2, class: 'bu', transform: `translate(${X(21)} ${Z(14)}) rotate(-10)` }, s); mk('circle', { cx: X(1.4), cy: Z(-6.6), r: 2.4, class: 'bo' }, s);
  for (const [x, z, r] of [[-3.5, -16, 30], [2, 7.5, -25], [-20, 7.5, 45]]) mk('rect', { x: -7, y: -3, width: 14, height: 6, rx: 2, class: 'bu', transform: `translate(${X(x)} ${Z(z)}) rotate(${r})` }, s);
  { const v = mk('g', { transform: `translate(${X(14)} ${Z(-2)}) rotate(-30)`, class: 'he' }, s); mk('path', { d: 'M0 0H36M36 -5V5M-13 -11L13 11M-13 11L13 -11' }, v); mk('ellipse', { rx: 12, ry: 5 }, v); }
  mk('text', { x: X(2), y: Z(7.5) + 18, 'text-anchor': 'middle' }, s, 'auta'); mk('text', { x: X(17), y: Z(-2) + 14 }, s, 'vrtulník'); mk('text', { x: X(1.4) + 5, y: Z(-6.6) + 14 }, s, 'lano');
  ITEMS.forEach((i, n) => { const [x, , z] = i.w ? i.at ?? [0, 0, 0] : [-6.2, 0, -7.2], m = mk('g', { class: 'n ' + (found.includes(i.id) || bag.includes(i.id) ? 'got' : '') }, s); mk('circle', { cx: X(x), cy: Z(z), r: 8.5 }, m); mk('text', { x: X(x), y: Z(z) + 5, 'text-anchor': 'middle' }, m, n + 1); });
  if (me) { const x = c(X(me.p.x), 10, 370); mk('circle', { cx: x, cy: c(Y(me.p.y), 9, 100), r: 6, class: 'me' }, s); mk('path', { d: 'M11 0L-7 -7L-3 0L-7 7Z', transform: `translate(${x} ${c(Z(me.p.z), 100, 279)}) rotate(${Math.atan2(-Math.cos(me.yaw), -Math.sin(me.yaw)) * 180 / Math.PI})`, class: 'me' }, s); }
}
