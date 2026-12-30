// Profil ponoru: plán a skutečnost v jednom grafu (SVG), s odečtem pod prstem nebo myší.
const N = 'http://www.w3.org/2000/svg', nb = '\u00a0', cz = (x, n = 0) => x.toFixed(n).replace('.', ','), mk = (n, a, p, t) => { const e = document.createElementNS(N, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; p?.append(e); return e; };
// log: [čas min, hloubka m, strop m]; plan: body [čas, hloubka] nebo null
export function profil(box, log, plan) {
  box.replaceChildren(); const W = Math.max(280, box.clientWidth || 440), H = 190, L = 34, R = 10, T = 10, B = 26;
  const tm = Math.max(5, log.at(-1)[0], plan?.at(-1)[0] ?? 0), dm = Math.ceil((Math.max(12, ...log.map(x => x[1]), ...(plan ?? []).map(x => x[1])) + 1) / 5) * 5;
  const X = t => L + t / tm * (W - L - R), Y = d => T + d / dm * (H - T - B), path = (a, i = 1) => a.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[i]).toFixed(1)}`).join('');
  const s = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Profil ponoru: největší hloubka ${cz(Math.max(...log.map(x => x[1])), 1)} m, doba ${Math.round(log.at(-1)[0])} min` }); box.append(s);
  for (let d = 0; d <= dm; d += dm > 25 ? 10 : 5) { mk('line', { x1: L, x2: W - R, y1: Y(d), y2: Y(d), class: 'g' }, s); mk('text', { x: L - 6, y: Y(d) + 4, 'text-anchor': 'end' }, s, d + (d ? '' : nb + 'm')); }
  const st = tm > 60 ? 20 : tm > 25 ? 10 : 5; for (let t = st; t <= tm; t += st) mk('text', { x: X(t), y: H - 7, 'text-anchor': t + st > tm && X(t) > W - 45 ? 'end' : 'middle' }, s, t + (t + st > tm ? nb + 'min' : ''));
  if (log.some(x => x[2] > 0)) mk('path', { d: path(log.map(x => [x[0], x[2]])) + `L${X(log.at(-1)[0])} ${Y(0)}L${L} ${Y(0)}Z`, class: 'cl' }, s);
  if (plan) mk('path', { d: path(plan), class: 'pl' }, s); mk('path', { d: path(log), class: 'sk' }, s);
  const h = mk('line', { y1: T, y2: H - B, class: 'h', visibility: 'hidden' }, s), dot = mk('circle', { r: 5, class: 'dt', visibility: 'hidden' }, s), tip = document.createElement('p'); tip.className = 'tip'; box.append(tip);
  const lab = () => { tip.textContent = ''; for (const [c, n] of [['sk', 'Tvůj ponor'], ...(plan ? [['pl', 'Plán']] : []), ...(log.some(x => x[2] > 0) ? [['cl', 'Strop podle modelu']] : [])]) { const e = document.createElement('span'); e.className = c; e.textContent = n; tip.append(e); } };
  lab(); const at = (P, t) => { for (let i = 1; i < P.length; i++) if (P[i][0] >= t) { const a = P[i - 1], b = P[i], k = (t - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return null; };
  s.addEventListener('pointermove', e => { const q = s.getBoundingClientRect(), t = Math.max(0, Math.min(tm, ((e.clientX - q.left) / q.width * W - L) / (W - L - R) * tm)), p = log.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), pd = plan && at(plan, p[0]);
    h.setAttribute('x1', X(p[0])); h.setAttribute('x2', X(p[0])); dot.setAttribute('cx', X(p[0])); dot.setAttribute('cy', Y(p[1])); h.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible');
    lab(); const k = tip.querySelectorAll('span'); k[0].textContent = `${cz(p[1], 1)}${nb}m ve ${cz(p[0], 1)}${nb}min`; if (plan) k[1].textContent = pd == null ? 'Plán: hladina' : `Plán ${cz(pd, 1)}${nb}m`; });
  s.addEventListener('pointerleave', () => { h.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); lab(); });
}
