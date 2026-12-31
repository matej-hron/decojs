// Zakázky: ke každé lokalitě visí tři, na ponor se bere jedna. Za nesplnění se nic neplatí.
import { kg, SIT } from './vaky.js';
const nb = '\u00a0', sto = x => Math.round(x / 100) * 100, R = a => a[Math.floor(Math.random() * a.length)];
const POD = { bar: v => `vrať se aspoň s${nb}${v}${nb}bar`, cas: v => `buď zpátky do ${v}${nb}min`, klid: () => 'ani na chvíli nestoupej moc rychle' };
export const cil = z => ({ vyz: `Vyzvedni: ${z.jm}`, drob: `Přines ${z.n} drobnosti`, foto: `Vyfoť: ${z.jm}`, zvire: `Vyfoť: ${z.jm}`, vis: `Vznášej se ${z.n}${nb}min v${nb}5${nb}m` })[z.c];
export const popis = z => (z.c === 'vyz' && z.kg > SIT ? `${String(z.kg).replace('.', ',')}${nb}kg na vaku, ` : z.c === 'vis' ? `výkyv nejvýš půl metru, ` : '') + POD[z.p[0]](z.p[1]);
// o: smi(předmět), nos (kg vaku), vol, found
const plati = (z, l, o) => z.c === 'vyz' ? !o.found.includes(z.id) && l.ITEMS.some(i => i.id === z.id && o.smi(i)) && z.kg <= Math.max(SIT, o.nos) : true;
export function nabidka(l, stare = [], o) {
  const b = l.bonus[0], Z = stare.filter(z => plati(z, l, o)).slice(0, 3), pod = () => { const m = { bar: o.vol > 12 ? 100 : 80, cas: l.deko ? 35 : 25, klid: 1 }, k = R(Object.keys(m)); return [k, m[k]]; };
  const bazen = () => l.foto ? [...l.ITEMS.filter(o.smi).map(i => ({ c: 'foto', id: i.id, jm: i.name, kc: sto(i.cena * .4 + 1200) })), ...l.zvirata.map(n => ({ c: 'zvire', id: n, jm: n, kc: 1800 }))]
    : l.ITEMS.map(i => ({ c: 'vyz', id: i.id, jm: i.name, kg: kg(i), kc: sto(i.cena * .4 + b) })).filter(z => plati(z, l, o));
  const dalsi = [{ c: 'drob', id: 'drob', n: 3, kc: sto(b * 1.5) }, { c: 'vis', id: 'vis', n: 3, kc: sto(b * 1.5) }].filter(z => !(l.foto && z.c === 'drob'));
  for (let q = 0; Z.length < 3 && q < 60; q++) { const hl = Z.filter(z => z.c !== 'drob' && z.c !== 'vis').length, B = bazen(), z = hl < 2 && B.length && q < 30 ? R(B) : R(q < 45 ? dalsi : [...B, ...dalsi]); if (Z.some(x => x.id === z.id)) continue; Z.push({ ...z, p: pod() }); }
  return Z;
}
export const mamCil = (z, dv, bag) => z.c === 'drob' ? bag.filter(i => i.drobnost).length >= z.n : z.c === 'vis' ? (dv.vis ?? 0) >= z.n : bag.some(i => z.c === 'zvire' ? i.name === z.jm : i.id === z.id);
export const mamPod = (z, dv) => ({ bar: dv.bar >= z.p[1], cas: dv.t <= z.p[1], klid: dv.fast < .01 })[z.p[0]];
