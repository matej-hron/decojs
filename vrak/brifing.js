// Brífing před ponorem s úkolem: cíl na mapce, plán spočítaný pro něj a postup ve třech krocích.
import { plan, pAmb } from './deko.js';
import { cil, popis } from './zakazky.js';
import { tezky } from './vaky.js';
const nb = '\u00a0', { ceil, max, min, round } = Math, st = a => String(a).padStart(3, '0') + '°', SAC = 22, REZ = 50;
// nejdelší pobyt bez povinné zastávky, na který stačí plyn i podmínka úkolu; dvě minuty NDL zůstávají v záloze
export function navrh(uk, D, O, body, deko) {
  const rez = uk.p[0] === 'bar' ? max(REZ, uk.p[1]) : REZ, limit = uk.p[0] === 'cas' ? uk.p[1] - 2 : 99; let v = null, ndl = 1; while (ndl < 99 && !plan(D, ndl + 1, O, SAC).stops.length) ndl++;
  for (let T = 5; T <= (deko ? 12 : min(30, max(5, ndl - 2))); T++) { const pl = plan(D, T, O, SAC), konec = ceil(body(pl).konec); if (v && (!deko && pl.stops.length || pl.gas / O.vol + rez > 195 || konec > limit)) break; v = { D, T, ndl, stops: pl.stops, konec, rez, otoc: min(190, ceil((rez + SAC * (konec - T) * pAmb(D / 2) / O.vol) / 10) * 10), ok: (deko || !pl.stops.length) && pl.gas / O.vol + rez <= 200 && konec <= limit + 2 }; }
  return v;
}
// vypíše brífing do karty (b…) nebo do zápisníku (z…)
export function brifing({ uk, loc, items, namery, lano, O, body, touch, kc, deko }, p = 'b') {
  const $ = i => document.getElementById(p + i);
  const q = namery.find(n => n.id === uk.id), i = q && items.find(x => x.id === uk.id), D = min(loc.D[1], max(loc.D[0], i ? ceil(-i.g.position.y) : loc.D[2])), n = navrh(uk, D, O, body, deko && loc.deko);
  $('t1').textContent = cil(uk); $('p').textContent = `${popis(uk)[0].toUpperCase()}${popis(uk).slice(1)}. Odměna ${kc(uk.kc)}.`;
  $('c').replaceChildren(...[['Hloubka', D + nb + 'm'], ['Čas na dně', n.T + nb + 'min'], ['NDL', (n.ndl > 98 ? 'přes 98' : n.ndl) + nb + 'min'], ['Otoč nejpozději', 'na' + nb + n.otoc + nb + 'bar']].map(([a, b]) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('span'), { textContent: a }), Object.assign(document.createElement('b'), { textContent: b })); return d; }));
  const dolu = `Po laně do ${min(round(lano), D)}${nb}m`, zast = n.stops.length ? ` Zastávky: ${n.stops.map(s => `${s.d}${nb}m ${s.t}${nb}min`).join(', ')}.` : D > 10 ? ` V${nb}5${nb}metrech počkej 3${nb}minuty.` : '', k = [];
  if (q) { k.push(q.m < 4 ? `${dolu}, cíl je hned u${nb}něj. Místo: ${i.where}.` : `${dolu}, pak kurz ${st(q.a)}, ${q.m}${nb}m. Místo: ${i.where}.`);
    const F = touch ? 'ťukni na Foto' : 'stiskni E'; if (loc.foto) k.push(i.uvnitr ? `Je to uvnitř. Rozsviť, natahuj šňůru, namiř a${nb}${F}.` : `Rozsviť, namiř a${nb}${F}.`); else if (i.uvnitr && !tezky(i)) k.push(`Je to uvnitř. Rozsviť a${nb}od vstupu natahuj šňůru.`); else if (tezky(i)) k.push(`${i.uvnitr ? `Je uvnitř, rozsviť a${nb}natahuj šňůru. ` : ''}Váží ${String(uk.kg).replace('.', ',')}${nb}kg, přivaž vak${i.uvnitr ? ' a vytáhni ho ven' : `, naplň ho a${nb}pošli nahoru`}.`);
    k.push(q.m < 4 ? `Vynoř se u${nb}lana.${zast}` : `Zpátky kurz ${st((q.a + 180) % 360)} k${nb}lanu.${zast}`); }
  else { k.push(`${dolu} a${nb}zapamatuj si kurz, kterým od něj odplaveš.`, uk.c === 'vis' ? `Cestou nahoru se zastav v${nb}5${nb}m. Drž hloubku na půl metru, žaket měň jen kousek po kousku.` : uk.c === 'zvire' ? `Zvíře je pokaždé jinde, prohlédni místo zblízka. Bez světla fotka neplatí.` : `Drobnosti leží pokaždé jinde. Kroužek je ukáže, až budeš blízko.`, `Vrať se k${nb}lanu.${uk.c === 'vis' ? '' : zast}`); }
  $('k').replaceChildren(...k.map(x => Object.assign(document.createElement('li'), { textContent: x })));
  $('w').hidden = n.ok; $('w').textContent = n.stops.length && !deko ? 'Bez povinných zastávek to nejde a na ty potřebuješ kurz Dekompresní ponory.' : 'S touhle výstrojí je to na plyn těsné. Vezmi větší láhev, nebo se drž výš.'; return { D, T: n.T, kurz: q && q.m >= 4 ? q.a : null };
}
