// Dekompresní jádro: Bühlmann ZH-L16C (dusík) s gradientovými faktory. Konstanty i pravidla plánu jsou stejné jako v DecoJS (decotheory.eu).
export const P0 = 1.01325, PV = .0627, AIR_N2 = .7902, DESC = 20, ASC = 10; // bar, bar, –, m/min, m/min; 0,1 bar na metr
const HT = [5, 8, 12.5, 18.5, 27, 38.3, 54.3, 77, 109, 146, 187, 239, 305, 390, 498, 635];
const A = [1.1696, 1, .8618, .7562, .62, .5043, .441, .4, .375, .35, .3295, .3065, .2835, .261, .248, .2327];
const B = [.5578, .6514, .7222, .7825, .8126, .8434, .8693, .891, .9092, .9222, .9319, .9403, .9477, .9544, .9602, .9653];
const { max, min, exp, log, abs, round, ceil, floor } = Math;
export const pAmb = d => P0 + max(0, d) * .1;
export const MODELS = [[.85, .85], [.5, .8], [.4, .85], [.3, .7]];
export const gfName = o => `${round(o.gfl * 100)}/${round(o.gfh * 100)}`;

export const fresh = () => HT.map(() => (P0 - PV) * AIR_N2);
export const load = (p, d, m, n2) => { const i = (pAmb(d) - PV) * n2; return p.map((x, k) => i + (x - i) * exp(-m * Math.LN2 / HT[k])); };
const travel = (p, a, b, v, n2) => { const T = abs(b - a) / v, n = max(1, ceil(T / .1)); for (let i = 0; i < n; i++) p = load(p, a + (b - a) * (i + .5) / n, T / n, n2); return p; };
// strop v metrech pro daný GF (může být záporný) a okamžitý GF v dané hloubce
export const ceilAt = (p, gf) => { let c = -99; p.forEach((x, k) => { c = max(c, ((x - A[k] * gf) / (gf / B[k] + 1 - gf) - P0) * 10); }); return c; };
export const gfNow = (p, d) => { const a = pAmb(d); let g = 0; p.forEach((x, k) => { g = max(g, (x - a) / (A[k] + a / B[k] - a)); }); return g; };
export const gfAt = (d, anchor, o) => !anchor ? o.gfh : d >= anchor ? o.gfl : o.gfh + (o.gfl - o.gfh) * d / anchor;
export function ndl(p, d, o) { const i = (pAmb(d) - PV) * o.n2; let t = 99; p.forEach((x, k) => { const M = P0 + o.gfh * (A[k] + P0 / B[k] - P0); if (x >= M) t = 0; else if (i > M) t = min(t, HT[k] / Math.LN2 * log((i - x) / (i - M))); }); return t; }

// výstupový plán z dané hloubky: zastávky po 3 m, celé minuty, výstup 10 m/min
export function schedule(p, d, o, anchor = 0, least = 1) { // least: nejkratší zastávka v plánu (min); počítač v běhu má 0
  const start = d, stops = [];
  if (!anchor) {
    if (ceilAt(travel(p, d, 0, ASC, o.n2), o.gfh) <= 0) return { stops, tts: d / ASC, anchor: 0 };
    for (;;) { const n = d % 3 ? floor(d / 3) * 3 : d - 3; if (n <= 0) { anchor = 3; break; } const q = travel(p, d, n, ASC, o.n2); if (ceilAt(p, o.gfl) > n) { anchor = ceil(d / 3) * 3; break; } p = q; d = n; }
  }
  let t = 0; d = min(anchor, max(3, round(d / 3) * 3));
  while (d > 0) { const n = d - 3; let w = least; if (w) p = load(p, d, w, o.n2); while (w < 300 && ceilAt(p, gfAt(n, anchor, o)) > n) { p = load(p, d, 1, o.n2); w++; } if (w) stops.push({ d, t: w }); t += w; p = travel(p, d, n, ASC, o.n2); d = n; }
  return { stops, tts: start / ASC + t, anchor };
}

// plán ponoru: čas na dně se počítá včetně sestupu (stejně jako v tabulkách)
export function plan(D, T, o, sac = 20) {
  const td = D / DESC; let p = travel(fresh(), 0, D, DESC, o.n2); p = load(p, D, max(0, T - td), o.n2); const s = schedule(p, D, o);
  const g = (d, m) => sac * pAmb(d) / P0 * m; let gas = g(D / 2, td) + g(D, max(0, T - td)) + g(D / 2, D / ASC); s.stops.forEach(x => { gas += g(x.d, x.t); }); if (!s.stops.length) gas += g(5, 3);
  return { depth: D, time: T, stops: s.stops, tts: s.tts, gas };
}
