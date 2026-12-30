// Mapka vraku z boku a shora. Obrys počítá ze stejných křivek jako 3D model; čísla odpovídají seznamu nálezů.
import { V3, SHIP, ITEMS, HL, hx, sheer, half, deckY } from './svet.js';
const N = 'http://www.w3.org/2000/svg', nb = '\u00a0', K = 6.35, X = x => 190 + x * K, Y = y => 118 - y * K, Z = z => 214 + z * K;
const mk = (n, a, p, t) => { const e = document.createElementNS(N, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; p.append(e); return e; };
const D = (P, z) => P.map((p, i) => (i ? 'L' : 'M') + p.map(v => v.toFixed(1)).join(' ')).join('') + (z ? 'Z' : ''), U = Array.from({ length: 41 }, (_, i) => i / 20 - 1);
const hl = (x, y) => Math.round(-V3(x, y, 0).applyMatrix4(SHIP.m).y) + nb + 'm'; // skutečná hloubka místa na lodi
// found: vylovené dřív, bag: v síťce, vrak: má vrakový kurz, me: { p, yaw } poloha potápěče nebo null
export function mapka(box, { found, bag = [], vrak, me = null }) {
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
