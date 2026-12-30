// Ruka v rukavici s ohebnými prsty a polohy signálů. Osy ruky: prsty +y, dlaň +z, palec +x (pravá ruka).
import { net, smin, cap, ell } from './telo.js';
const { sin, cos, min } = Math;
const X = [.030, .0105, -.0095, -.0285], Y = [.092, .097, .093, .083], L = [.95, 1.04, .97, .78];
const N = [.06, .1, .08], S = [1.5, 1.72, 1.15]; // natažený a sevřený prst: ohyb tří kloubů
const DLAN = [[.026, .022, .008], [.05, .046, .012], [.066, .072, .01], [.074, .097, .006]], PRES = [[.028, .024, .014], [.046, .05, .04], [.028, .064, .066], [-.002, .066, .069]];
// póza: ohyb prstů, rozevření, palec
export const POZY = {
  dlan: { o: [N, N, N, N], r: .02, p: [[.026, .022, .008], [.046, .046, .012], [.052, .074, .01], [.05, .1, .006]] },
  palec: { o: [S, S, S, S], r: 0, p: [[.026, .024, .01], [.052, .05, .016], [.09, .058, .014], [.122, .056, .004]] },
  pest: { o: [S, S, S, S], r: 0, p: PRES }, volna: { o: [[.35, .4, .3], [.45, .5, .3], [.55, .55, .35], [.6, .6, .4]], r: .06, p: DLAN },
  ok: { o: [[.8, .6, .5], [.42, .3, .2], [.08, .16, .12], [-.26, .08, .08]], r: .05, p: [[.027, .022, .016], [.045, .03, .062], [.044, .058, .098], [.031, .104, .092]] },
  p1: { o: [N, S, S, S], r: 0, p: PRES }, p2: { o: [N, N, S, S], r: .1, p: PRES }, p3: { o: [N, N, N, S], r: .1, p: [[.026, .022, .014], [.03, .046, .046], [.006, .058, .066], [-.018, .066, .066]] },
  p4: { o: [N, N, N, N], r: .11, p: [[.026, .022, .014], [.03, .044, .034], [.008, .056, .038], [-.014, .064, .036]] }, krec: { o: [N, N, N, N], r: .2, p: [[.026, .022, .008], [.055, .042, .012], [.086, .06, .012], [.112, .076, .008]] },
};
const cache = {}, RUK = 0xff7422, CER = 0x15191c;
// geometrie ruky; m = −1 levá, h = jemnost sítě
export function ruka(poza, m = 1, h = .0055) { return cache[poza + m + h] ??= (() => {
  const { o, r, p } = POZY[poza], K = [];
  o.forEach((b, i) => { let a = 0, x = X[i], y = Y[i], z = 0; const w = (1.4 - i) * r + (1.5 - i) * .012, pts = [[x, y - .03, z], [x, y, z]]; [.045, .029, .024].forEach((l, j) => { a += b[j]; l *= L[i]; x += sin(w) * l * Math.abs(cos(a)); y += cos(w) * l * cos(a); z += l * sin(a); pts.push([x, y, z]); });
    for (let j = 0; j < 4; j++) K.push([pts[j], pts[j + 1], [.0112, .0108, .0100, .0094][j] * (i === 3 ? .9 : 1), [.0108, .01, .0094, .0084][j] * (i === 3 ? .9 : 1), i]); });
  for (let j = 0; j < 3; j++) K.push([p[j], p[j + 1], [.0165, .0125, .011][j], [.0125, .011, .0095][j], 4]);
  // meze sítě a koule kolem prstů, ať se nepočítá prázdno
  const lo = [-.052, -.082, -.045], hi = [.055, .11, .045], G = [0, 1, 2, 3, 4].map(i => { const c = K.filter(k => k[4] === i), P = [c[0][0], ...c.map(k => k[1])], s = [0, 1, 2].map(j => P.reduce((u, q) => u + q[j], 0) / P.length); P.forEach(q => q.forEach((v, j) => { lo[j] = min(lo[j], v - .02); hi[j] = Math.max(hi[j], v + .02); })); return { c, s, r: Math.max(...P.map(q => Math.hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]))) + .017 }; });
  if (m < 0) [lo[0], hi[0]] = [-hi[0], -lo[0]];
  const f = (x, y, z) => { x *= m; let d = smin(cap(x, y, z, [0, -.012, 0], [0, .03, 0], .027, .03), ell(x, y, z, [.001, .055, 0], [.042, .05, .0165]), .02); d = smin(d, ell(x, y, z, [.027, .036, .01], [.017, .03, .015]), .014);
    for (let i = 0; i < 5; i++) { const { c, s, r } = G[i], far = Math.hypot(x - s[0], y - s[1], z - s[2]) - r; if (far > .012) { d = min(d, far); continue; } let g = 9; for (const [a, b, q, w] of c) g = smin(g, cap(x, y, z, a, b, q, w), .004); d = smin(d, g, i === 4 ? .006 : .0045); }
    return min(d, cap(x, y, z, [0, -.045, 0], [0, -.02, 0], .034, .0335), Math.hypot(Math.hypot(x, z) - .034, y + .018) - .0055); };
  return net(f, lo, hi, h, (x, y, z) => y < -.013 && Math.hypot(x, z) < .045 ? CER : RUK); })(); }
