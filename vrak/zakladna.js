// Základna: plán ponoru, výstroj, kurzy a úspory. Postup se ukládá v prohlížeči.
import { plan, MODELS, gfName, AIR_N2, pAmb, DESC, ASC } from './deko.js';
import { LOKALITY, lok } from './lokality.js';
import { mapka } from './mapka.js';
const $ = i => document.getElementById(i), nb = '\u00a0', { max, min, round, ceil } = Math;
export const kc = x => String(round(x)).replace(/\B(?=(\d{3})+$)/g, nb) + nb + 'Kč', cz = (x, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−');
// text s parciálním tlakem: značka p kurzívou, O₂ jako index
export const text = (e, x) => { e.textContent = ''; String(x).split('pO₂').forEach((q, i) => { if (i) { const v = document.createElement('var'), s = document.createElement('sub'); v.textContent = 'p'; s.textContent = 'O₂'; e.append(v, s); } e.append(q); }); return e; };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; return x == null ? e : text(e, x); };

// slot: z jedné skupiny se používá vždy jen jeden kus
export const VYSTROJ = [
  { id: 'jacket', slot: 'bcd', name: 'Jacket', cena: 0, txt: 'Základ. Ve vraku tě drží nohama dolů, takže víří.' },
  { id: 'kridlo', slot: 'bcd', name: 'Křídlo s backplate', cena: 15000, txt: 'Vodorovná poloha: o 40' + nb + '% méně kalu a o 5' + nb + '% nižší spotřeba.' },
  { id: 'guma', slot: 'ploutve', name: 'Obyčejné ploutve', cena: 0, txt: 'Kraulový kop, proud vody jde přímo do dna.' },
  { id: 'tech', slot: 'ploutve', name: 'Tech ploutve', cena: 3100, txt: 'Žabí kop: kalu zbude třetina. Umí i couvat. Sprint je pořád kraul.' },
  { id: 'l12', slot: 'lahev', name: 'Láhev 12' + nb + 'l', cena: 0, vol: 12, txt: 'Plněná na 200' + nb + 'bar.' },
  { id: 'l15', slot: 'lahev', name: 'Láhev 15' + nb + 'l', cena: 11500, vol: 15, txt: 'O čtvrtinu víc plynu.' },
  { id: 'dvojce', slot: 'lahev', name: 'Dvojče 2×12' + nb + 'l', cena: 26000, vol: 24, need: 'kridlo', txt: 'Dvojnásobek plynu. Nese ho jen křídlo.' },
  { id: 'mala', slot: 'svetlo', name: 'Malá svítilna', cena: 0, svit: 30, sila: .7, txt: 'Svítí 30' + nb + 'min.' },
  { id: 'hlavni', slot: 'svetlo', name: 'Hlavní světlo', cena: 18000, svit: 120, sila: 1.7, txt: 'Svítí 120' + nb + 'min a dosvítí dál.' },
  { id: 'reel', name: 'Reel', cena: 1800, txt: 'Šňůra ven z vraku. V kalu ukazuje cestu, když nic jiného nevidíš.' },
  { id: 'zaloha', name: 'Záložní svítilna', cena: 2500, svit: 40, txt: 'Zapne se sama, když hlavní dosvítí. Vydrží 40' + nb + 'min.' },
];
export const KURZY = [
  { id: 'nitrox', name: 'Nitrox', cena: 3700, txt: 'EAN32 místo vzduchu: delší NDL a jasnější hlava. MOD 33' + nb + 'm při ' + 'pO₂ 1,4' + nb + 'bar.' },
  { id: 'hloubka', name: 'Hloubkové potápění', cena: 5500, txt: 'Do 40' + nb + 'm. Otevře ti vrak Baron Gautsch u' + nb + 'Rovinje.' },
  { id: 'vrak', name: 'Potápění na vracích', cena: 8000, need: 'reel', txt: 'Smíš dovnitř a vynést odtud předměty.' },
  { id: 'deko', name: 'Dekompresní ponory', cena: 14000, need: 'dvojce', txt: 'Smíš překročit NDL a udělat povinné zastávky.' },
];
const by = id => VYSTROJ.find(v => v.id === id) ?? KURZY.find(k => k.id === id);
const KEY = 'karolina2', NEW = () => ({ v: 1, ceny: 2, kc: 0, have: ['jacket', 'guma', 'l12', 'mala'], kurzy: [], use: { bcd: 'jacket', ploutve: 'guma', lahev: 'l12', svetlo: 'mala' }, found: [], ponory: 0, set: { gas: 'air', gf: 0, gauge: false, D: 30, T: 14, auto: false } });

export const nice = ['Bezpečnostní zastávka', 'Klidný výstup', 'Rezerva 50' + nb + 'bar'];
export function makeBase(touch) {
  let P = NEW(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o?.v === 1) P = { ...P, ...o, kc: o.ceny ? o.kc : round(o.kc * 3.5), ceny: 2, use: { ...P.use, ...o.use }, set: { ...P.set, ...o.set } }; else P.kc = 3 * min(800, +localStorage.getItem('karolina') || 0); if (!P.set.lok && (P.ponory || P.found.length)) P.set.lok = 'karolina'; } catch { }
  if (!P.set.zak) { P.set.zak = 1; P.set.auto = false; } // žaket se teď ovládá ručně, starší uložené volby se jednou přepnou
  // první návštěva začíná v lomu; Karolina se otevře po prvním dokončeném ponoru (kdo už tam byl, ten smí dál)
  const smiLok = l => l.id === 'lom' || (l.kurz ? P.kurzy.includes(l.kurz) : P.ponory > 0 || P.found.length > 0), dej = l => { P.set.lok = l.id; [, , P.set.D, P.set.T] = l.D; };
  if (!P.set.lok || !smiLok(lok(P.set.lok))) dej(LOKALITY[0]); const L = () => lok(P.set.lok);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { } };
  const has = id => P.have.includes(id) || P.kurzy.includes(id), V = s => by(P.use[s]);
  const opt = () => { const n = P.set.gas === 'nx' && has('nitrox'), [gfl, gfh] = MODELS[P.set.gf] ?? MODELS[0], w = P.use.bcd === 'kridlo', f = P.use.ploutve === 'tech';
    return { auto: P.set.auto, gauge: P.set.gauge, vol: V('lahev').vol, n2: n ? .68 : AIR_N2, gas: n ? 'EAN32' : 'vzduch', gfl, gfh, frog: f, odpor: w ? .95 : 1, kop: (w ? .6 : 1) * (f ? .33 : 1), svit: V('svetlo').svit, sila: V('svetlo').sila, zaloha: has('zaloha') ? by('zaloha').svit : 0, use: { ...P.use } }; };
  const thePlan = () => plan(P.set.D, P.set.T, opt(), 22);
  // body plánu pro graf a tabulku na destičce
  const body = pl => { const b = [[0, 0], [pl.depth / DESC, pl.depth], [pl.time, pl.depth]], rows = [{ d: pl.depth, od: 0, do: pl.time, t: pl.time, dno: true }]; let t = pl.time, d = pl.depth; for (const s of pl.stops.length ? pl.stops : pl.depth > 10 ? [{ d: 5, t: 3, bez: true }] : []) { t += (d - s.d) / ASC; b.push([t, s.d]); rows.push({ d: s.d, od: t, do: t + s.t, t: s.t, bez: s.bez }); t += s.t; b.push([t, s.d]); d = s.d; } b.push([t + d / ASC, 0]); return { b, rows, konec: t + d / ASC }; };

  // ---------- plán ----------
  const st = P.set, seg = (id, vals, get, set, off = () => null) => { const box = $(id); box.replaceChildren(); vals.forEach(([v, name]) => { const b = el('button', get() === v ? 'on' : '', name), w = off(v); b.type = 'button'; b.setAttribute('aria-pressed', get() === v); if (w) { b.disabled = true; b.title = w; } b.onclick = () => { set(v); save(); draw(); box.querySelectorAll('button')[vals.findIndex(x => x[0] === v)]?.focus({ preventScroll: true }); }; box.append(b); }); };
  function drawPlan() {
    seg('sgas', [['air', 'Vzduch'], ['nx', 'EAN32']], () => has('nitrox') ? st.gas : 'air', v => { st.gas = v; }, v => v === 'nx' && !has('nitrox') ? 'Potřebuje kurz Nitrox' : null);
    seg('sgf', MODELS.map((m, i) => [i, gfName({ gfl: m[0], gfh: m[1] })]), () => st.gf, v => { st.gf = v; });
    seg('smod', [[false, 'Počítač'], [true, 'Gauge']], () => st.gauge, v => { st.gauge = v; });
    $('pD').textContent = st.D + nb + 'm'; $('pT').textContent = st.T + nb + 'min'; $('auto').checked = st.auto;
    const o = opt(), pl = thePlan(), B = body(pl), cap = o.vol * 200, out = $('pout'); out.replaceChildren();
    const tb = el('table'), h = el('tr'); ['Hloubka', 'Pobyt', 'Odchod v'].forEach(x => h.append(el('th', '', x))); tb.append(h);
    B.rows.forEach(r => { const q = el('tr'); q.append(el('td', '', r.d + nb + 'm'), el('td', '', r.t + nb + 'min'), el('td', '', ceil(r.do) + '.' + nb + 'min')); tb.append(q); }); out.append(tb);
    const need = pl.gas + 50 * o.vol, po2 = (1 - o.n2) * pAmb(st.D), w = [];
    if (pl.stops.length && !has('deko')) w.push('Plán má povinné zastávky a ty nemáš kurz Dekompresní ponory. Bonusy ti propadnou.'); if (need > cap) w.push('Na tenhle plán ti nestačí plyn.'); if (po2 > 1.4) w.push(`pO₂ vychází ${cz(po2, 2)}${nb}bar, limit je 1,4${nb}bar.`);
    out.append(el('p', '', `${pl.stops.length ? 'Dekompresní ponor' : 'Bez povinných zastávek'}, na hladině za ${ceil(B.konec)}${nb}min. Plyn ${round(pl.gas / o.vol)}${nb}bar a rezerva 50${nb}bar, v láhvi je 200${nb}bar.`)); w.forEach(x => out.append(el('p', 'warn', x)));
    // tabulka NDL pro zvolený plyn a GF
    const t2 = $('tab'); t2.replaceChildren(); const r1 = el('tr'), r2 = el('tr'); r1.append(el('th', '', 'Hloubka')); r2.append(el('th', '', 'NDL')); for (const D of L().tab) { let n = 1; while (n < 120 && !plan(D, n + 1, o).stops.length) n++; r1.append(el('td', '', D + nb + 'm')); r2.append(el('td', '', n > 119 ? 'přes 2' + nb + 'h' : n + nb + 'min')); } t2.append(r1, r2);
    $('mdl').textContent = `Bühlmann ZH-L16C, 16 tkání, jen dusík. GF ${gfName(o)}, ${o.gas}, tlak na hladině 1,013${nb}bar, 0,1${nb}bar na metr, sestup ${DESC}${nb}m/min, výstup ${ASC}${nb}m/min, zastávky po 3${nb}m a po celých minutách, spotřeba 22${nb}l/min. Stejně počítá DecoJS na decotheory.eu, takže platí i plán odtamtud. Každý ponor začíná s čistými tkáněmi.`;
  }
  for (const [id, k, d, lo, hi] of [['dm', 'D', -1], ['dp', 'D', 1], ['tm', 'T', -1, 5, 60], ['tp', 'T', 1, 5, 60]]) $(id).onclick = () => { st[k] = max(lo ?? L().D[0], min(hi ?? L().D[1], st[k] + d)); save(); drawPlan(); };
  $('auto').onchange = () => { st.auto = $('auto').checked; save(); };

  // ---------- obchod a kurzy ----------
  function card(v, kurz) {
    const li = el('li'), own = has(v.id), on = !kurz && v.slot && P.use[v.slot] === v.id, L = el('div'), miss = v.need && !has(v.need); L.append(el('b', '', v.name), el('p', '', v.txt)); if (miss && !own) L.append(el('p', 'nd', `Nejdřív si pořiď: ${by(v.need).name}`)); li.append(L);
    if (own && (kurz || !v.slot)) li.append(el('span', 'own', kurz ? 'Máš' : 'V tašce'));
    else { const b = el('button', own ? on ? 'on' : 'alt' : '', own ? on ? 'Na sobě' : 'Použít' : kc(v.cena)); b.type = 'button'; b.setAttribute('aria-label', own ? `${v.name}: ${b.textContent}` : `Koupit ${v.name} za ${kc(v.cena)}`); b.disabled = on || !own && (miss || P.kc < v.cena);
      b.onclick = () => { if (!own) { P.kc -= v.cena; (kurz ? P.kurzy : P.have).push(v.id); } if (v.slot) { P.use[v.slot] = v.id; if (v.id === 'dvojce') P.use.bcd = 'kridlo'; if (v.id === 'jacket' && P.use.lahev === 'dvojce') P.use.lahev = has('l15') ? 'l15' : 'l12'; } if (v.id === 'nitrox') st.gas = 'nx'; save(); draw(); base.changed?.(); }; li.append(b); }
    return li;
  }
  // výběr lokality
  function drawLok() { $('lok').replaceChildren(...LOKALITY.map(l => { const b = el('button', l === L() ? 'on' : ''), ok = smiLok(l), n = l.ITEMS.filter(i => P.found.includes(i.id)).length; b.type = 'button'; b.setAttribute('aria-pressed', l === L()); b.disabled = !ok; b.append(el('b', '', l.name), el('span', '', ok ? `${l.hloubka}${nb}m, ${l.foto ? 'snímky' : 'nálezy'} ${n} z${nb}${l.ITEMS.length}` : `${l.hloubka}${nb}m, ${l.kurz ? 'kurz ' + by(l.kurz).name : `po prvním ponoru v${nb}lomu`}`)); b.onclick = () => { if (l === L()) return; dej(l); save(); draw(); base.changed?.(); $('lok').querySelector('.on')?.focus({ preventScroll: true }); }; return b; })); }
  function draw() { const { ITEMS, bonus } = L(), uv = ITEMS.some(i => i.uvnitr); $('kc').textContent = kc(P.kc); $('nal').textContent = `Ponorů: ${P.ponory}`; drawLok(); drawPlan(); $('leg').hidden = !uv; $('drobne').textContent = L().drobne; $('gb2').textContent = kc(bonus[1]); $('obchod').replaceChildren(...VYSTROJ.map(v => card(v))); $('skola').replaceChildren(...KURZY.map(v => card(v, true))); mapka($('mapa'), L(), { found: P.found, vrak: has('vrak') }); $('nalezy').replaceChildren(...ITEMS.map((i, k) => { const f = P.found.includes(i.id), li = el('li', f ? 'got' : ''); li.append(el('i', f ? 'c' : i.uvnitr && !has('vrak') ? 'c zam' : 'c', k + 1), el('b', '', i.name), el('span', '', f ? L().foto ? 'vyfoceno' : 'v muzeu' : i.where)); return li; })); }
  const tabs = [...document.querySelectorAll('#tabs button')]; tabs.forEach(b => { b.onclick = () => { tabs.forEach(x => { const s = x === b; x.setAttribute('aria-pressed', s); $(x.dataset.t).hidden = !s; }); }; });

  // ---------- vyúčtování ----------
  // v: { dv, plan, items, trest, ok }
  function settle({ dv, pl, bag, trest }) {
    const rows = [], main = bag.filter(i => !i.drobnost), small = bag.filter(i => i.drobnost); let sum = 0; const add = (a, v, no) => { rows.push([a, no ?? '+' + kc(v), !no]); if (!no) sum += v; };
    main.forEach(i => { add(i.name, i.cena); P.found.push(i.id); }); if (small.length) add(`${L().male ?? 'Drobnosti'} (${small.length})`, small.reduce((a, i) => a + i.cena, 0));
    const [bo, bp] = L().bonus, bad = trest ? 'propadlo, vrak bez kurzu' : dv.deko && !has('deko') ? 'propadlo, deko bez kurzu' : null;
    if (dv.max > 10) [dv.deko ? dv.viol < .3 : dv.stop <= 0, dv.fast < 1, dv.bar >= 50].forEach((k, i) => add(i === 0 && dv.deko ? 'Povinné zastávky' : nice[i], bo, k ? bad : 'nesplněno'));
    let check = null; if (dv.o.gauge) { check = verify(dv, pl); add('Ponor podle plánu', bp, bad ?? (check.every(c => c[2]) ? null : 'nesplněno')); }
    P.kc += sum; P.ponory++; save(); draw(); return { rows, sum, check };
  }
  // porovnání zapsaného profilu s plánem
  function verify(dv, pl) {
    const L = dv.log, R = [], B = body(pl), left = L.filter(x => x[1] > pl.depth - 3).at(-1)?.[0] ?? 0, ok = (n, v, k) => R.push([n, v, k]);
    ok('Největší hloubka', `${cz(dv.max)}${nb}m, plán ${pl.depth}${nb}m`, dv.max <= pl.depth + 1); ok('Konec pobytu na dně', `${cz(left)}${nb}min, plán ${pl.time}${nb}min`, left <= pl.time + 1);
    for (const s of B.rows.slice(1)) { let m = 0; for (let i = 1; i < L.length; i++) if (L[i][0] > min(left, pl.time) && abs(L[i][1] - s.d) < 1.6) m += L[i][0] - L[i - 1][0]; ok(`Zastávka ${s.d}${nb}m`, `${cz(m)} z${nb}${s.t}${nb}min`, m >= s.t - .6); }
    ok('Strop podle modelu', dv.viol < .3 ? 'dodržen' : `porušen na ${cz(dv.viol)}${nb}min`, dv.viol < .3); return R;
  }
  const abs = Math.abs, base = { get P() { return P; }, has, opt, plan: thePlan, body, settle, draw, save, changed: null };
  draw(); return base;
}
