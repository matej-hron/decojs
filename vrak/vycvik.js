// Výcvik v bazénu: scénáře lekcí, instruktor a hodnocení. Čas je v sekundách hry.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, collide } from './svet.js';
import { Diver } from './potapec.js';
import { ruka } from './ruka.js';
const { min, max, abs, sin, cos, PI, hypot, atan2, sqrt } = Math, nb = '\u00a0', cz = (x, n = 1) => x.toFixed(n).replace('.', ',');
export const LEKCE = [
  { id: 'zan', name: 'První zanoření', txt: 'Signály, sestup a zastavení nad dnem' },
  { id: 'vyv', name: 'Vyvážení', txt: 'Krátké dávky do žaketu, dech a vznášení' },
  { id: 'vys', name: 'Výstup a zastávky', txt: 'Stoupat pomalu a zastavit přesně' },
  { id: 'mas', name: 'Vylití masky', txt: 'Nejdřív na místě, pak nečekaně za plavání' },
  { id: 'reg', name: 'Ztracená automatika', txt: 'Najít ji a mezitím mít co dýchat' },
  { id: 'ooa', name: 'Parťák bez vzduchu', txt: 'Dril: podat hlavní automatiku a rovnou nahoru', dril: true },
  { id: 'ja', name: 'Došel ti vzduch', txt: 'Dril: signál, parťákova automatika a žaket ústy', dril: true },
  { id: 'nez', name: 'Výstup bez vzduchu', txt: 'Dril: z malé hloubky a celou cestu vydechovat', dril: true },
  { id: 'obr', name: 'Obruče', txt: 'Navíc: plavat a měnit hloubku zároveň', navic: true },
];
const OBR = [[5, -6, -2, .2], [8.6, -4.6, .5, 1.2], [6, -2.8, 3.4, 2.4], [1, -3.6, 4, 3.1], [-1, -5.6, 1, 4.4], [2, -6.6, -3.4, 5.6]]; // x, y, z, natočení

export class Vycvik {
  constructor(scene) {
    this.scene = scene; this.on = false; this.i = null;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, .035, 8, 48).rotateX(PI / 2), this.rm = mat({ color: 0xffb21c, emissive: 0xffb21c, emissiveIntensity: .5 })); this.ring.visible = false; scene.add(this.ring);
    this.ho = OBR.map(([x, y, z, a]) => { const o = new THREE.Mesh(new THREE.TorusGeometry(.95, .05, 10, 40), mat({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .2 })); o.position.set(x, y, z); o.rotation.y = a; o.visible = false; scene.add(o); return o; });
    this.had = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, 1, 6).translate(0, .5, 0), mat({ color: 0xf5d020 })); this.had.visible = false; scene.add(this.had);
  }
  // h: { S, dv, touch, say, snd, dive } společné s hrou
  start(id, h) {
    if (!this.i) { this.i = new Diver(this.scene, true); this.i.dress({ bcd: 'kridlo', ploutve: 'guma', lahev: 'l12' }); this.i.root.traverse(o => { if (o.isMesh && o.material.roughness > .7) { o.material = o.material.clone(); o.material.onBeforeCompile = this.i.mat0.onBeforeCompile; o.material.customProgramCacheKey = this.i.mat0.customProgramCacheKey; o.material.color.setRGB(5, 2.6, .5); } }); this.i.lamp.visible = false; const rm = mat({ vertexColors: true, roughness: .6, color: 0xffc9b0 }); ['volna', 'dlan', 'palec', 'ok', 'p2'].forEach(p => ruka(p)); ['volna', 'krec'].forEach(p => ruka(p, -1)); this.ruce = [['ar', 1], ['al', -1]].map(([k, m]) => { const o = new THREE.Mesh(ruka('volna', m), rm); o.castShadow = true; o.position.z = -.225; this.i[k][1].add(o); return { a: this.i[k][0], f: this.i[k][1], o, m, w: null, q: new THREE.Quaternion() }; }); }
    Object.assign(this, { h, id, on: true, t: 0, k: 0, s: null, chyby: [], cd: 0, bez: false, sdili: false, sig: '', ip: V3(5.6, -6, 0), sy: null, iv: V3(), iy: 0, eff: .1, rq: 0, cil: null, oh: 0, reakce: null, konec: null, cas: 0, br: .5, prazdna: false, voda: 0, vd: 0, dech: 1, nz: 0 });
    const { S, dv } = h, hl = { zan: .3, vyv: 1, nez: 5, mas: 5, reg: 5 }[id] ?? 6.2; S.pos.set(3, -hl, 0); S.yaw = -PI / 2; S.pitch = 0; S.naklon = 0; this.ip.y = -max(hl, id === 'vyv' ? 3 : .5); dv.vel.set(0, 0, 0); if (id === 'zan') { dv.bcd = 9; dv.bar = 100 + 50 + 10 * (1 + Math.floor(Math.random() * 4)) + 2; } else if (id !== 'vyv') dv.bcd -= dv.buoy(hl);
    this.kroky = this[id](); this.krok(0); this.i.root.visible = true; this.ho.forEach(o => { o.visible = id === 'obr'; });
  }
  stop() { this.on = false; this.voda = 0; if (this.h) { this.h.S.naklon = 0; this.h.volby(null); } if (this.i) { this.i.root.visible = this.i.pts.visible = false; } this.ring.visible = this.had.visible = false; this.ho.forEach(o => { o.visible = false; }); }
  krok(k) { this.k = k; this.s = { h: 0, t: 0, ...this.kroky[k] }; this.sig = this.s.sig ?? 'ok'; this.i.pts.visible = true; if (this.s.start) this.s.start(this.s); this.vb = this.s.volby ? this.s.volby.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]) : null; this.h.volby(this.vb); }
  // odpověď na otázku: první z voleb v zápisu je správná, na obrazovce jsou zamíchané
  vyber(i) { const v = this.vb?.[i]; if (!v || this.konec) return; if (v !== this.s.volby[0]) { if (!v.zle) { v.zle = true; this.chyby.push(v[1]); this.h.snd.beep(); this.h.spatne(i, v[1]); } return; } this.h.snd.click(); if (this.s.po) this.s.po(this.s); this.dal(); }
  dal() { if (this.k + 1 < this.kroky.length) this.krok(this.k + 1); else this.konci(true); }
  chyba(x) { if (this.cd > 0) return; this.cd = 3; this.chyby.push(x); this.h.say(x, true, 2.6); this.h.snd.beep(); }
  // ---------- stavební kameny ----------
  drz(d, tol, s, tx, sig = 'stop', x = {}) { let bylo = false; return { tx, sig, hl: d, drzi: tol, ...x, f: (dt, q) => { const D = this.h.dv.d, v = abs(D - d) <= tol; if (x.dno) { if (D > 7.55 && !q.lezi) { q.lezi = true; if (q.t > .5) this.chyba('Dosedl jsi na dno, přifoukni dřív'); } else if (D < 7) q.lezi = false; } if (v) { bylo = true; q.h += dt; } else if (bylo && abs(D - d) > tol + 1) { this.chyba(D < d ? 'Moc vysoko, upusť' : 'Moc hluboko, přifoukni'); bylo = false; } return q.h / s; } }; }
  // ---------- lekce ----------
  ota(tx, sig, volby, x = {}) { return { tx, sig, volby, ceka: true, f: () => 0, ...x }; }
  get znak() { return { ooa: 'vzduch' }[this.sig] ?? this.sig; }
  get nouze() { return this.on && (this.s?.nouze || this.prazdna); }
  get K() { return this.h.touch ? { nf: 'Nafouknout', up: 'Upustit', e: x => x } : { nf: 'mezerník', up: 'C', e: () => 'E' }; }
  zan() { const { nf, up } = this.K, n = Math.floor(this.h.dv.bar / 10) - 15, b = 150 + 10 * n; return [
    this.ota('Jsme na hladině. Co odpovíš?', 'ok', [['', '', 'ok'], ['', 'Palec nahoru znamená výstup, ne souhlas', 'nahoru'], ['', `Pěst je rezerva 50${nb}bar`, 't50']]),
    this.ota('Jak odpovíš?', 'dolu', [['', '', 'ok dolu'], ['', 'Signál se potvrzuje: OK a zopakovat', 'dolu'], ['', 'To je výstup, a my jdeme dolů', 'ok nahoru']]),
    { tx: `Hadici žaketu nad hlavu a nohama napřed dolů. Drž ${up}`, sig: 'dolu', hl: 2, f: () => (this.h.dv.d - .3) / 1.5 },
    this.drz(7, .5, 5, `Cestou krátce přifukuj (${nf}) a zastav metr nade dnem, v${nb}7${nb}metrech`, 'stop', { dno: true }),
    this.ota(`Na manometru je ${b}${nb}bar. Co ukážeš?`, 'tlak', [['', '', `t100 t50 p${n}`], ['', `To je jen ${100 + 10 * n}${nb}bar. Téčko je 100, pěst 50, prst 10`, `t100 p${n}`], ['', 'Pět rozevřených prstů znamená křeč, padesát je pěst', `t100 krec p${n}`]], { start: () => { this.h.dv.bar = b + 1; } }),
    this.ota('Jak odpovíš?', 'nahoru', [['', '', 'ok nahoru'], ['', 'Chybí OK, tedy že rozumíš', 'nahoru'], ['', 'Dlaň u krku znamená Nemám vzduch', 'vzduch']]),
    this.hladina(), this.naplno()]; }
  vyv() { const { nf, up } = this.K; return [
    { tx: `Vypusť žaket a klesni ke mně na dno. Drž ${up}`, sig: 'dolu', hl: 6.8, f: () => (this.h.dv.d - 1) / 6.2 },
    { tx: `Přifukuj krátkými dávkami, vždycky jen vteřinu, až se zvedneš ode dna. Ťukej ${nf}`, sig: 'nahoru', hl: 6.8, f: () => this.h.dv.d < 6.9 ? 1 : (7.6 - this.h.dv.d) / .7 },
    this.drz(7, .5, 9, `Vznášej se metr nade dnem, u${nb}žlutého kruhu`, 'stop', { dno: true }),
    { tx: `A teď 8${nb}sekund nesahej na žaket. Drobnosti dorovná nádech a výdech`, sig: 'stop', klid: true, f: (dt, q) => { const d = this.h.dv.d; if (this.ud || q.d0 == null || abs(d - q.d0) > 1.2) { q.d0 = d; q.h = 0; } else q.h += dt; return q.h / 8; } },
    this.drz(4, .5, 8, `Vystup do 4${nb}metrů. Vzduch se rozpíná a žaket reaguje se zpožděním, tak cestou upouštěj`, 'nahoru')]; }
  vys() { return [
    this.ota('Jak odpovíš?', 'nahoru', [['', '', 'ok nahoru'], ['', 'Chybí OK, tedy že rozumíš', 'nahoru'], ['', 'To je dolů, a my jdeme nahoru', 'ok dolu']]),
    this.drz(5, .5, 7, `Dvě krátké dávky, pak upouštěj. Zastav v${nb}5${nb}metrech, u${nb}modré čáry`, 'nahoru'),
    this.drz(3, .5, 9, `Dál do 3${nb}metrů, u${nb}oranžové čáry. Nepředbíhej svoje malé bublinky`, 'nahoru'),
    this.drz(5, .5, 6, `Zpátky dolů do 5${nb}metrů. To se hodí, když zastávku přejedeš`, 'dolu'),
    this.drz(3, .5, 7, `A znovu 3${nb}metry`, 'nahoru'), this.hladina(), this.naplno()]; }
  hladina() { return { tx: 'Na hladinu, úplně pomalu. Poslední dva metry skoro pořád upouštěj', sig: 'nahoru', hl: .6, f: () => this.h.dv.d < 1.1 ? 1 : 1 - this.h.dv.d / 7 }; }
  naplno(x = {}) { return { tx: `Na hladině hned žaket naplno. Drž ${this.K.nf}`, sig: '', hl: .6, naplno: true, ...x, f: () => (this.h.dv.bcd - 3) / 7 }; }
  // vylití masky: táhlý výdech nosem se zakloněnou hlavou; v předklonu voda zůstane
  vylit(tx, x = {}) { return { tx, sig: 'maska', kE: 'Vydechnout', bliz: 1.3, ...x, start: () => { this.voda = 1; this.vd = 0; this.d0 = this.h.dv.d; this.h.snd.beep(); }, f: dt => {
    const E = this.h.keys.KeyE, zak = this.h.S.pitch > .1; if (E) { this.vd += dt; if (this.vd < 2.6) { this.voda = max(zak ? 0 : .45, this.voda - dt * .5); this.h.bublej(1); } if (!zak && this.voda <= .46) this.chyba('V předklonu voda zůstane. Zakloň hlavu'); }
    else { if (this.vd > 0 && this.vd < 1 && this.voda > .05) { this.chyba('Krátké frknutí nestačí, vydechuj táhle'); this.voda = min(1, this.voda + .25); } this.vd = 0; }
    if (abs(this.h.dv.d - this.d0) > 1.3) { this.chyba('Hlídej hloubku i se zaplavenou maskou'); this.d0 = this.h.dv.d; } return 1 - this.voda; } }; }
  mas() { const k = `Podívej se mírně nahoru a drž ${this.K.e('Vydechnout')}: táhlý výdech nosem`; return [
    this.vylit(`Držím tě za loket a pouštím ti vodu do masky. ${k}`), this.vylit(`Znovu, musí to vyjít pokaždé. ${k}`),
    this.plav('Teď plaveme. Masku ti nadzvednu, až to nebudeš čekat'), this.vylit(`Voda v${nb}masce! ${k}`),
    this.ota('Voda je venku a vidíš dobře. Co odpovíš?', 'ok', [['', '', 'ok'], ['', 'Tím bys nás poslal k hladině', 'nahoru'], ['', 'To znamená, že něco není v pořádku', 'neok']])]; }
  reg() { return [this.plav('Plaveme. Za chvíli ti vytáhnu automatiku z úst'),
    this.ota('Automatika je pryč! Co uděláš první?', '', [['Vezmu si záložní pod bradou'], ['Najdu ji na jeden nádech', 'Dech dojde dřív, než ji najdeš. Napřed záložní'], ['Vyrazím na hladinu', 'Vzduch máš pod bradou, není proč']], { start: () => { this.bez = true; this.h.snd.beep(); }, limit: 14, po: q => { this.reakce = q.t; this.bez = false; } }),
    this.ota('Dýcháš. Kam se podělo to hlavní?', '', [['Lehnu si na pravý bok a chvíli počkám'], ['Hned mávám rukou kolem sebe', 'Hadice padá pomalu, dej jí pár vteřin'], ['Lehnu si na levý bok', 'Hlavní automatika vede zprava, takže pravý bok']], { po: () => { this.h.S.naklon = -1.35; } }),
    { tx: 'Vydrž na boku. Automatika padá podél těla dolů', sig: 'stop', ceka: true, f: (dt, q) => q.t / 3.5 },
    this.ota('A teď ruka', '', [['Pravou velký oblouk od stehna dopředu'], ['Levou před obličejem', 'Hadice visí vpravo dole, tam levá nedosáhne'], ['Pravou krátce za hlavu', 'To je druhý způsob, kdyby oblouk nic nenašel. Napřed oblouk']], { po: () => { this.h.S.naklon = 0; } }),
    this.ota('Máš ji. Co s ní?', '', [['Vyměnit za záložní a', '', 'ok'], ['Nechat záložní, hlavní pustit', 'Hlavní by zase plavala za tebou'], ['Hned nahoru', 'Všechno funguje, plaveme dál']])]; }
  obr() { return OBR.map((o, k) => ({ tx: `Proplav obručí ${k + 1} z${nb}${OBR.length}`, sig: '', kam: this.ho[k], f: () => { const p = this.h.S.pos, d = p.distanceTo(this.ho[k].position); if (d < .85) { this.h.snd.get(); this.ho[k].material.color.set(0x3ad07a); this.ho[k].material.emissive.set(0x3ad07a); return 1; } return 0; },
    start: () => { if (!k) this.ho.forEach(h => { h.material.color.set(0xffffff); h.material.emissive.set(0xffffff); }); this.ho[k].material.color.set(0xffb21c); this.ho[k].material.emissive.set(0xffb21c); } })); }
  // nouzový výstup: rovnou nahoru, bez zastávky, nejvýš rychlostí malých bublinek (18 m/min)
  spolu(tx, x = {}) { return { tx, sig: '', spolu: true, nouze: true, start: q => { q.dm = this.h.dv.d; }, f: (dt, q) => { const d = this.h.dv.d; if (d > q.dm + .8) { this.chyba(this.prazdna ? 'Propadáš se, plav nahoru' : 'Propadáte se, přifoukni'); q.dm = d; } q.dm = min(q.dm, d); return d < .8 ? 1 : 1 - d / 7; } }; }
  plav(tx) { const c = 5 + Math.random() * 5; return { tx, sig: '', veze: true, f: (dt, q) => { if (this.ip.distanceTo(this.h.S.pos) < 4) q.h += dt; return q.h >= c ? 1 : min(.5, q.h / 20); } }; }
  // žaket ústy: držet = foukat, pustit = nadechnout
  usty() { return { tx: `Láhev je prázdná, žaket nafoukni ústy. Drž ${this.K.e('Fouknout')} a foukej, pusť a nadechni se`, sig: '', kE: 'Fouknout', hl: .6, spolu: true, usty: true, f: dt => { const dv = this.h.dv, S = this.h.S; if (this.h.keys.KeyE && this.dech > 0 && !this.nz) { this.dech -= dt / 1.8; dv.bcd += dt * 1.7; if (this.dech <= 0) this.nz = 1; } else if (!this.h.keys.KeyE) { this.dech = min(1, this.dech + dt / .9); if (this.dech > .7) this.nz = 0; } S.pos.y = max(S.pos.y, -.6); dv.bcd = max(dv.bcd, 1); return (dv.bcd - 1) / 8; }, start: () => { this.h.dv.bcd = min(this.h.dv.bcd, 2); } }; }
  ooa() { return [this.plav('Plav vedle mě a sleduj mě. Hraju tvého parťáka'),
    { tx: `K${nb}němu! Podej mu svou hlavní automatiku z${nb}úst: ${this.K.e('Podat')}`, sig: 'ooa', kE: 'Podat', bliz: 1.7, start: () => this.h.snd.beep(), f: (dt, q) => { if (q.t > 14) this.konci(false, 'Parťák se nedočkal. V bazénu si dýchl ze své láhve, venku by to nešlo.'); return 0; }, e: q => { this.reakce = q.t; this.sdili = true; if (q.t > 7) this.chyba('Trvalo to dlouho'); return true; } },
    this.ota('Dýchá z tvé hlavní a ty ze záložní pod bradou. Co teď?', '', [['Krátce přifouknout a rovnou spolu nahoru'], ['a čekat, co odpoví', 'Není OK. Ptaním ztrácíte čas a padáte dolů', 'ok'], ['a čekat na potvrzení', 'Jinam stejně nechce, nečekej', 'nahoru'], ['Držet dál hadici automatiky', 'Drží si ji v puse sám, hadicí mu ji vytáhneš']], { spolu: true, start: () => { this.h.dv.bcd = max(0, this.h.dv.bcd - 1.2); } }),
    this.spolu('Rovnou nahoru, teď bez zastávky. Krátce přifoukni, pak upouštěj a nepředbíhej malé bublinky'),
    this.naplno({ tx: `Nafoukni svůj žaket naplno a drž ho nad vodou: ${this.K.nf}`, spolu: true })]; }
  ja() { const konec = 'Dech ti nevydržel. Zkus to znovu: signál a rovnou k parťákovi, ne nahoru.'; return [this.plav('Plav vedle mě. Až to nebudeš čekat, zavřu ti láhev'),
    this.ota('Nejde se nadechnout! Co uděláš?', '', [['a plavat k parťákovi', '', 'vzduch'], ['Vezmu si svou záložní', 'Je na stejné láhvi, taky nedává'], ['Rychle na hladinu', 'Parťák je blíž než hladina']], { start: () => { this.bez = this.prazdna = true; this.t0 = this.t; this.h.snd.beep(); }, limit: 14, konec }),
    { tx: `Plav ke mně, já k${nb}tobě. Levou rukou vezmi moji automatiku a stiskni sprchu: ${this.K.e('Vzít')}`, sig: 'dej', kE: 'Vzít', bliz: 1.7, limit: 12, konec, f: () => 0, e: () => { this.reakce = this.t - this.t0; this.sdili = true; this.bez = false; if (this.reakce > 11) this.chyba('Trvalo to dlouho'); return true; } },
    this.ota('Dýcháš. Co s automatikou při výstupu?', '', [['Přidržovat si ji v puse'], ['Držet ji za hadici', 'Hadicí si ji snadno vytáhneš z úst'], ['Pustit ji, skusem ji udržím', 'Hadice je krátká a při výstupu za ni tahá']], { spolu: true }),
    this.spolu(`Nahoru spolu, těsně u sebe. Koukni nahoru a plav. Žaket se rozpíná, tak upouštěj (${this.K.up})`), this.usty()]; }
  nez() { return [
    this.ota('Kdy má smysl vystoupat bez vzduchu?', '', [['V malé hloubce, když je parťák moc daleko'], ['Kdykoli, je to nejrychlejší', 'Lepší je doplavat k parťákovi, i 10 až 15 metrů'], ['Když mám 50 bar', 'To je rezerva: signál, potvrzení a běžný výstup']]),
    this.ota('A co je cestou nahoru nejdůležitější?', '', [['Celou dobu mírně vydechovat'], ['Zadržet dech, ať vydrží', 'Vzduch v plicích se rozpíná, ze zadrženého dechu hrozí roztržení plic'], ['Odhodit automatiku', 'Drž ji u úst náustkem dolů, může se hodit']]),
    { tx: `Automatiku z${nb}úst, drž ${this.K.e('Vydechovat')} a vydechuj. Koukni nahoru a plav, ne rychleji než malé bublinky`, sig: 'nahoru', kE: 'Vydechovat', nouze: true, bliz: 1.8, limit: 30, konec: 'Bez vzduchu se nečeká. Vyraz hned a cestou vydechuj.', start: q => { q.b = this.cd = 0; this.bez = this.prazdna = true; }, f: (dt, q) => { const d = this.h.dv.d; if (this.h.keys.KeyE) { q.b = 0; this.h.bublej(1); } else if (d < 4.6) q.b += dt; if (q.b > .5) { this.chyba('Vydechuj! Zadržený dech trhá plíce'); q.b = 0; } if (d < .8) { this.bez = false; return 1; } return 1 - d / 5; } }, this.usty()]; }
  // klávesa E nebo tlačítko
  akce() { const q = this.s; if (!q?.e) return; if (this.ip.distanceTo(this.h.S.pos) > 2.6) return this.h.say('Jsi moc daleko, doplav blíž', false, 1.6); if (q.e(q)) { this.h.snd.get(); this.krok(this.k + 1); } }
  konci(ok, text) { const n = this.chyby.length; this.konec = { ok, text, hv: ok ? n === 0 ? 3 : n <= 3 ? 2 : 1 : 0, chyby: this.chyby, reakce: this.reakce, cas: this.t }; }
  update(dt, t, ud) {
    const { S, dv } = this.h, q = this.s; this.ud = ud; this.t += dt; q.t += dt; this.cd -= dt;
    if (this.prazdna) dv.bar = 0; else if (!this.bez && dv.bar < 60) dv.bar = 60; if (q.limit && q.t > q.limit && !this.konec) this.konci(false, q.konec ?? 'Dech ti nevydržel. Záložní automatika visí pod bradou, vezmi si ji hned.');
    if (this.prazdna && ud > 0) this.chyba('Láhev je prázdná, inflátor nefouká'); this.bezb = this.bez && (this.bezb ?? 0) + dt; if (this.bezb > .3) { this.bezb = 0; if (q.kE !== 'Vydechovat') this.h.bublej(1); }
    // rychlost výstupu hlídá instruktor vždycky
    this.rq = dv.rate > (q.nouze ? 19 : 13) && dv.d > .8 ? this.rq + dt : 0; if (this.rq > .15) this.po = 2; if (this.rq > .35) { this.chyba('Moc rychle! Upouštěj'); this.rq = -2; }
    const p = this.p = max(0, min(1, q.f(dt, q))); if (p >= 1 && !this.konec) { this.h.snd.click(); this.dal(); }
    // co právě ukazuje: při rychlém výstupu Pomaleji, ve správné hloubce Zůstat, jinak kam dál
    this.po = (this.po ?? 0) - dt; this.sig = this.po > 0 && !q.volby && !this.sdili ? 'pomalu' : q.drzi ? abs(dv.d - q.hl) <= q.drzi ? 'stop' : dv.d > q.hl ? 'nahoru' : 'dolu' : q.sig ?? 'ok'; if (this.sdili && this.id === 'ooa' && !this.sig) this.sig = 'drzi'; // parťák si přidržuje automatiku v puse
    // instruktor: drží se kousek před tebou a ukazuje cílovou hloubku
    const g = this.ip, k = V3(); this.sy ??= S.yaw; const od = atan2(sin(S.yaw - this.sy), cos(S.yaw - this.sy)); this.sy += (abs(od) > .35 ? od : 0) * min(1, dt * 1.2); const c = V3(-sin(this.sy), 0, -cos(this.sy)); // drží se ve výhledu žáka
    if (q.veze) { const a = this.t * .22; k.set(4.6 + 4 * sin(a), -5.6 + .5 * sin(a * 1.7), 3.6 * sin(a * 2)); if (g.distanceTo(S.pos) > 4) k.copy(g); }
    else if (q.kam) k.copy(q.kam.position).add(V3(cos(q.kam.rotation.y) * 1.9, .2, -sin(q.kam.rotation.y) * 1.9));
    else k.copy(S.pos).addScaledVector(c, q.bliz ?? (q.spolu ? 1.5 : 2.7)).addScaledVector(V3(-c.z, 0, c.x), q.bliz || q.spolu ? .95 : this.h.cam?.aspect < 1 ? .7 : 1.05).setY(q.spolu ? S.pos.y : -(q.hl ?? dv.d));
    const v = k.sub(g), l = v.length(), sp = min(l * 1.6, q.bliz ? 2.6 : q.kam ? 2.6 : 1.5); v.multiplyScalar(l > .01 ? sp / l : 0); this.iv.lerp(v, min(1, dt * 3)); g.addScaledVector(this.iv, dt); collide(g, .4);
    const w = hypot(this.iv.x, this.iv.z), ces = w > .7 && !q.bliz && l > 2, kY = ces ? atan2(-this.iv.x, -this.iv.z) : atan2(-(S.pos.x - g.x), -(S.pos.z - g.z)) + (g.y < -1.2 && !q.bliz ? -.3 : 0), dY = atan2(sin(kY - this.iy), cos(kY - this.iy)); this.iy += dY * min(1, dt * 3); this.eff += (min(1, w * .5 + .06) - this.eff) * min(1, dt * 3);
    // trim: vodorovně, při stoupání a klesání mírně šikmo hlavou výš, svisle jen na hladině
    const P = g.y > -1.2 ? .95 : ces ? .02 : abs(this.iv.y) > .25 ? .42 : .06; this.ipit = (this.ipit ?? P) + (P - (this.ipit ?? P)) * min(1, dt * 2.5);
    this.i.update(dt, t, { pos: g, yaw: this.iy, pitch: this.ipit, eff: this.eff, dir: V3(), frog: g.y < -1.2 }); this.gesto(t, dt);
    this.br = (this.br + dt / 4.4) % 1; if (this.br < .35 && q.sig !== 'ooa' && (this.oh += dt) > .1) { this.oh = 0; this.i.exhale(this.i.head.localToWorld(V3(0, -.08, -.22)), 5); }
    // cílový kruh
    const R = this.ring; R.visible = q.hl != null && !q.spolu && q.hl > 1; if (R.visible) { const ok = abs(dv.d - q.hl) <= .5; R.position.set(S.pos.x, -q.hl, S.pos.z); this.rm.color.set(ok ? 0x3ad07a : 0xffb21c); this.rm.emissive.copy(this.rm.color); }
    // hadice octopusu
    const H = this.had; H.visible = this.sdili; if (H.visible) { const a = S.pos.clone().add(V3(0, .12, 0)), b = this.i.head.localToWorld(V3(0, -.06, -.2)); H.position.copy(a); H.scale.y = a.distanceTo(b); H.quaternion.setFromUnitVectors(V3(0, 1, 0), b.sub(a).normalize()); }
    this.cil = q.kam ? { p: q.kam.position, n: 'Obruč' } : { p: g, n: 'Instruktor' };
  }
  // ruce: poloha zápěstí vůči hlavě, směr prstů (y) a dlaně (z) z pohledu žáka; x doprava, y nahoru, z k žákovi
  gesto(t, dt) {
    const v = V3(this.h.S.pos.x - this.ip.x, 0, this.h.S.pos.z - this.ip.z).normalize(), B = new THREE.Matrix4().makeBasis(V3(v.z, 0, -v.x), V3(0, 1, 0), v), Q = this.i.root.quaternion, H = this.i.head.getWorldPosition(V3()), s = sin(t * 4);
    const G = { ok: ['ok', [-.27, -.07, .13], [.1, 1, .05], [.75, 0, .6]], nahoru: ['palec', [-.27, .02 + .05 * s, .1], [-.55, 0, .8], [.8, 0, .55]], dolu: ['palec', [-.27, .06 + .05 * s, .1], [.55, 0, .8], [-.8, 0, .55]],
      stop: ['dlan', [-.24 + .06 * sin(t * 2.4), -.03, .1], [.75, 0, .6], [0, -1, .25]], pomalu: ['dlan', [-.24, .02 + .06 * sin(t * 5), .1], [.75, 0, .6], [0, -1, .25]], ooa: ['dlan', [-.13, -.13 + .08 * sin(t * 8), .13], [1, .05, 0], [0, 0, -1]],
      tlak: ['p2', [-.04, .0 + .02 * abs(sin(t * 6)), .2], [.4, -.85, -.1], [0, 0, -1], [.19, -.13, .16], [-1, .1, .1], [0, .5, .8]], drzi: ['volna', [-.1, -.09, .25], [.8, .5, -.2], [.2, .1, -1]], maska: ['dlan', [-.13, -.1, .16], [.45, .85, -.25], [0, 0, -1]] }[this.sig];
    for (const r of this.ruce) { const { a, f, o, m } = r, g = G && (m > 0 ? G.slice(1, 4) : G[4] && G.slice(4)), W = V3(), y = V3(), z = V3();
      if (g) { W.set(...g[0]).applyMatrix4(B).add(H); y.set(...g[1]).applyMatrix4(B); z.set(...g[2]).applyMatrix4(B); this.i.root.worldToLocal(W); } else { W.set(m * .1, -.12, -.6); y.set(-m * .35, -.1, -1).applyQuaternion(Q); z.set(-m * .5, -1, 0).applyQuaternion(Q); }
      o.geometry = ruka(g ? m > 0 ? G[0] : 'krec' : 'volna', m); const k = min(1, dt * 7); r.w = r.w ? r.w.lerp(W, k) : W;
      // dvoukloubová paže: rameno a loket dopočítané k zápěstí
      const d = r.w.clone().sub(a.position), l = max(.14, min(.5, d.length())); d.normalize(); const c = (.285 ** 2 + l * l - .225 ** 2) / (.57 * l), p = V3(m * .7, -.75, .25); p.addScaledVector(d, -p.dot(d)).normalize();
      const e = d.clone().multiplyScalar(.285 * c).addScaledVector(p, .285 * sqrt(max(0, 1 - c * c))), n = V3(0, 0, -1), u = d.multiplyScalar(l).sub(e).normalize(); a.quaternion.setFromUnitVectors(n, e.normalize()); f.quaternion.copy(a.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(n, u));
      y.normalize(); z.addScaledVector(y, -z.dot(y)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); r.q.slerp(q, k); a.updateMatrixWorld(true); o.quaternion.copy(f.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(r.q)); }
  }
}
