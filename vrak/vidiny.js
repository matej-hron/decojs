// Hloubkové opojení: co všechno dusík ukáže. Řídí se ekvivalentní hloubkou na vzduch, nahoře zase všechno zmizí.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, M4, mg, box, cyl, tube, lathe, loft, fin, rod } from './svet.js';
import { AIR_N2, pAmb } from './deko.js';
const { sin, cos, PI, min, max, atan2, hypot } = Math, sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const ekv = (d, n2) => (n2 * pAmb(d) / AIR_N2 - pAmb(0)) * 10;
// hlavní čísla: věty při setkání, po výstupu, do vyúčtování a konec, když u nich zůstaneš
const CISLA = [
  { jm: 'Medvěd na bruslích', vety: ['Medvěd na bruslích. No jasně', 'Medvěd tě zve na led. Zdvořile odmítni a\u00a0stoupej', 'Porota dala 5,9 a\u00a06,0. Tobě ubíhá plyn'], nahore: 'Medvěd? Jaký medvěd?', konec: ['Zůstáváš na ledě', 'Medvěd ti půjčil brusle a\u00a0nahoru se ti nechtělo.'] },
  { jm: 'Tramvaj číslo 22', vety: ['Dvaadvacítka. A\u00a0jede načas', 'Příští zastávka: 6\u00a0metrů. To není špatný nápad', 'Revizor chce vidět kvalifikaci'], nahore: 'Tady nikdy žádné koleje nebyly', konec: ['Konečná stanice', 'Tramvaj měla napsáno Hladina, ale jezdila jen dokola.'] },
  { jm: 'Telefon na dně', vety: ['Zvoní telefon. To bude pro tebe', 'Volá hladina, prý se máš vrátit', 'Volá komora. Ptá se, jestli má prostřít'], nahore: 'Kdo by volal do jámy?', konec: ['Zmeškaný výstup', 'Hovor byl dlouhý a\u00a0čas na návrat vypršel.'] },
];
const LED = V3(3.2, 0, 3.6), HN = 0x9a6236, SV = 0xd9a873, CE = 0x17181c;

function tabulka(txt) { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#fffdf0'; x.fillRect(0, 0, 128, 96); x.strokeStyle = '#17272e'; x.lineWidth = 8; x.strokeRect(4, 4, 120, 88); x.fillStyle = '#b02a06'; x.font = '700 66px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(.52, .39), mat({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35, side: THREE.DoubleSide })); }

export class Vidiny {
  constructor(scene) {
    this.scene = scene; this.hotovo = false; this.reset();
  }
  stav() { // postaví se až při prvním hlubokém ponoru
    this.hotovo = true; const G = () => { const g = new THREE.Group(); g.visible = false; g.k = 0; this.scene.add(g); return g; }, M = (e = 0x2a1c10) => mat({ vertexColors: true, roughness: .7, emissive: e, emissiveIntensity: 1, side: THREE.DoubleSide }), add = (p, it, m) => { const o = new THREE.Mesh(mg(it, 1), m); o.castShadow = true; p.add(o); return o; };
    // medvěd na bruslích, dívá se k −z
    const B = this.medved = G(), hn = M(0x3a2414), T = this.telo = new THREE.Group(); B.add(T);
    add(T, [[sph(.5, 22, 16), M4([0, 1.25, 0], [0, 0, 0], [1, 1.25, .88]), HN], [sph(.36, 18, 14), M4([0, 1.17, -.2], [0, 0, 0], [.95, 1.25, .8]), SV], [sph(.36, 20, 14), M4([0, 2.05, -.05]), HN], [sph(.17, 14, 10), M4([0, 1.96, -.36], [0, 0, 0], [1, .8, 1.1]), SV], [sph(.06, 10, 8), M4([0, 2.02, -.55]), CE], ...[-1, 1].flatMap(s => [[sph(.13, 12, 10), M4([s * .27, 2.34, 0], [0, 0, 0], [1, 1, .55]), HN], [sph(.08, 10, 8), M4([s * .27, 2.34, -.05], [0, 0, 0], [1, 1, .5]), SV], [sph(.035, 8, 8), M4([s * .13, 2.12, -.36]), CE]]),
      [tube([[-.13, 1.9, -.48], [0, 1.86, -.53], [.13, 1.9, -.48]], .013, 8, 5), null, CE], [new THREE.TorusGeometry(.3, .085, 10, 24), M4([0, 1.76, -.03], [PI / 2, 0, 0], [1.05, 1, 1]), 0xc42a22], [box(.17, .75, .06), M4([.2, 1.45, .43], [-.35, 0, .15]), 0xc42a22], [box(.17, .1, .065), M4([.24, 1.2, .52], [-.35, 0, .15]), 0xf2f0e6], [sph(.1), M4([0, 1, .46]), HN]], hn);
    const koncetina = (x, y, it) => { const g = new THREE.Group(); g.position.set(x, y, 0); T.add(g); add(g, it, hn); return g; };
    this.ruce = [-1, 1].map(s => koncetina(s * .43, 1.6, [[loft([[0, .16, .16], [.35, .15, .15], [.7, .12, .12], [.82, .04, .04]], 12), M4([0, 0, 0], [PI / 2, 0, 0]), HN], [sph(.13), M4([0, -.76, 0]), SV]]));
    this.nohy = [-1, 1].map(s => koncetina(s * .22, .85, [[loft([[0, .2, .2], [.35, .17, .18], [.5, .14, .15]], 12), M4([0, 0, 0], [PI / 2, 0, 0]), HN], [box(.22, .24, .3), M4([0, -.58, -.02]), 0xf2f0e6], [box(.2, .13, .2), M4([0, -.63, -.24]), 0xf2f0e6], [box(.025, .09, .62), M4([0, -.78, -.08]), 0xc8d4dc], [rod([0, -.69, .1], [0, -.76, .1], .02), null, 0xc8d4dc], [rod([0, -.69, -.24], [0, -.76, -.24], .02), null, 0xc8d4dc]]));
    // kluziště
    const L = this.led = G(); { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#d4ecf4'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#ffffff'; for (let i = 0; i < 46; i++) { x.lineWidth = 1 + i % 3; x.beginPath(); x.arc(256 + 40 * sin(i * 5), 256 + 40 * cos(i * 3), 40 + i * 37 % 200, i, i + 1.4 + i % 4); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.CircleGeometry(4.6, 56).rotateX(-PI / 2), mat({ map: t, roughness: .15, emissive: 0x9fd4e8, emissiveMap: t, emissiveIntensity: .32 })); o.receiveShadow = true; L.add(o); add(L, [[new THREE.TorusGeometry(4.65, .16, 8, 56), M4([0, 0, 0], [PI / 2, 0, 0]), 0xf4fafc]], M(0x4a6470)); }
    // kanic v cylindru
    const K = this.kanic = G(); add(K, [[loft([[-.6, .05, .05, -.03], [-.5, .13, .15, -.01], [-.25, .18, .26], [.05, .16, .25], [.35, .08, .13], [.55, .045, .09]], 16), null, 0x8a6238], [fin([[.5, 0], [.8, .17], [.86, 0], [.8, -.17]]), null, 0x5a4028], [fin([[-.1, .24], [.05, .36], [.3, .3], [.38, .12]]), null, 0x5a4028], ...[1, -1].flatMap(s => [[sph(.04), M4([s * .11, .08, -.46]), 0xf6f2e2], [sph(.022), M4([s * .13, .08, -.485]), CE]]), [new THREE.TorusGeometry(.065, .009, 6, 20), M4([.135, .08, -.49], [0, -.5, 0]), 0xe8b84a], [fin([[0, 0], [.2, .14], [.18, -.06]]), M4([-.17, -.04, -.18], [0, -.7, 0]), 0x5a4028]], M(0x2c2012));
    const H = this.cylindr = new THREE.Group(); H.position.set(0, .2, -.3); K.add(H); add(H, [[cyl(.21, .21, .02, 24), null, CE], [cyl(.135, .125, .27, 24), M4([0, .14, 0]), CE], [cyl(.131, .129, .05, 24), M4([0, .04, 0]), 0xc42a22]], M(0x14161c));
    // trpaslík z lomu v dokonalém trimu
    const R = this.trp = G(); add(R, [[lathe([[0, 0], [.1, 0], [.11, .1], [.07, .2], [0, .21]], 16), M4([0, 0, 0], [-PI / 2, 0, 0]), 0x2f5fa8], [sph(.066), M4([0, .01, -.25]), 0xe0b090], [new THREE.ConeGeometry(.075, .22, 16), M4([0, .06, -.36], [-1.15, 0, 0]), 0xc42a22], [new THREE.ConeGeometry(.055, .14, 10), M4([0, -.06, -.23], [PI - .3, 0, 0]), 0xf2f0e6], [cyl(.045, .045, .2, 12), M4([0, .13, -.08], [PI / 2, 0, 0]), 0xe8b84a], ...[-1, 1].flatMap(s => [[rod([s * .04, 0, 0], [s * .06, .03, .12], .02), null, 0x2f5fa8], [box(.07, .012, .2), M4([s * .07, .06, .2], [-.35, 0, 0]), CE], [rod([s * .09, 0, -.15], [s * .13, -.05, -.28], .018), null, 0x2f5fa8], [sph(.012), M4([s * .028, .02, -.312]), CE]])], M(0x2c2018)); R.scale.setScalar(1.8); R.m = 1.8;
    // tramvaj číslo 22, dívá se k −z
    { const V = this.tram = G(), CR = 0x8a8266, RE = 0x8a1814, SK = 0x243840, it = [[box(2.1, .95, 6), M4([0, .95, 0]), RE], [box(2.05, 1.05, 5.9), M4([0, 1.95, 0]), CR], [box(1.9, .18, 5.7), M4([0, 2.55, 0]), 0x5e5c54], [box(1.7, .3, 4.6), M4([0, .36, 0]), CE], [box(1.7, .75, .06), M4([0, 1.95, -2.97]), SK], [rod([0, 2.6, .4], [0, 3.4, -.5], .03), null, CE], [rod([-.6, 3.42, -.5], [.6, 3.42, -.5], .03), null, CE], ...[-.6, .6].map(x => [sph(.13), M4([x, .9, -3], [0, 0, 0], [1, 1, .4]), 0xfff4c0])]; for (const x of [-1, 1]) for (let i = 0; i < 5; i++) it.push([box(.05, .7, .85), M4([x * 1.03, 1.98, -2.2 + i * 1.1]), 0x1c2c30]); for (const z of [-1.7, 1.7]) for (const x of [-.75, .75]) it.push([cyl(.32, .32, .1, 18), M4([x, .32, z], [0, 0, PI / 2]), 0x6a6e70]); add(V, it, M(0x2a2018));
      const ko = (txt, w, y, h) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256 * h / w | 0; const x = c.getContext('2d'); x.fillStyle = '#10181b'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ffcf6b'; x.font = `700 ${c.height * .8 | 0}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, c.height / 2 + 2, 246); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .8 })); m.position.set(0, y, -3.02); m.rotation.y = PI; V.add(m); }; ko('HLADINA', 1.5, 2.5, .26); ko('22', .5, 1.35, .36);
      const r = this.kolej = G(); add(r, [6.1, 7.6].map(q => [new THREE.TorusGeometry(q, .045, 6, 90), M4([0, 0, 0], [PI / 2, 0, 0]), 0xaab2b4]), M(0x2a3234)); }
    // telefonní budka
    { const V = this.budka = G(), Z = 0x9a6a10, S0 = 0x5a7a80, it = [[box(1.15, .12, 1.15), M4([0, .06, 0]), 0x55524a], [box(1.15, .3, 1.15), M4([0, 2.45, 0]), Z], [box(.9, .1, .9), M4([0, 2.65, 0]), Z], [box(.95, 2.1, .03), M4([0, 1.2, .52]), S0], [box(.34, .5, .16), M4([0, 1.35, .42]), 0x6a7478], [box(.2, .16, .02), M4([.03, 1.28, .33]), CE], [box(.2, .06, .02), M4([.03, 1.48, .33]), 0xf6f2e2]]; for (const x of [-.52, .52]) for (const z of [-.52, .52]) it.push([box(.09, 2.3, .09), M4([x, 1.2, z]), Z]); for (const x of [-.52, .52]) for (const y of [.5, 1.25, 2]) it.push([box(.05, .05, 1), M4([x, y, 0]), Z]); add(V, it, M(0x20180a));
      const h = this.sluch = new THREE.Group(); h.position.set(-.13, 1.38, .3); V.add(h); add(h, [[tube([[0, -.16, 0], [0, -.13, -.05], [0, .13, -.05], [0, .16, 0]], .028, 12, 6), null, CE], [cyl(.05, .05, .05, 12), M4([0, .16, 0], [PI / 2, 0, 0]), CE], [cyl(.05, .05, .05, 12), M4([0, -.16, 0], [PI / 2, 0, 0]), CE]], M(0x14161c)); }
    const ta = this.tab = [['5,9', K, .34, -.55, 1], ['6,0', R, .28, -.42, .62]].map(([t, p, y, z, s]) => { const m = tabulka(t); m.position.set(0, -y, z); m.rotation.y = PI; m.scale.setScalar(s); p.add(m); m.visible = false; return m; });
  }
  get vse() { return [this.medved, this.led, this.kanic, this.trp, this.tram, this.kolej, this.budka]; }
  // co: které hlavní číslo dnes dusík předvede (0 medvěd, 1 tramvaj, 2 telefon)
  reset(co = 0) { this.co = co; this.e = 0; this.videl = false; this.foto = false; this.tm = 0; this.a = 0; this.opo = 0; this.zv = 0; if (this.hotovo) for (const g of this.vse) { g.k = 0; g.visible = false; } }
  get cislo() { return CISLA[this.co]; }
  get hlavni() { return [this.medved, this.tram, this.budka][this.co]; }
  // jde vidina vyfotit? musí být blízko a v záběru
  zaber(p, dir) { if (!this.hotovo || !this.videl || this.hlavni.k < .5) return false; const v = this.hlavni.position.clone(); v.y += 1.3; v.sub(p); const d = v.length(); return d < 12 && v.divideScalar(d).dot(dir) > .82; }
  // zátěž opojením roste pod 50 m ekvivalentní hloubky; při 1 už potápěč nahoru nevyrazí. Vrací prahovou hlášku.
  zatez(dt, d, n2) {
    const e = ekv(d, n2), o = this.opo; this.opo = max(0, min(1, o + dt * (e > 50 ? ((e - 50) / 12) ** 1.2 / 80 : -.06))); return [.4, .65, .85].findIndex(x => o < x && this.opo >= x);
  }
  // rekni(klíč, věta, vteřiny) mluví jen jednou a jen když zrovna nehlásí nic důležitějšího
  update(dt, t, S, d, n2, o) {
    const e = this.e = ekv(d, n2); if (!this.hotovo) { if (e < 26) return; this.stav(); } const J = this, r = o.rekni, led = e > (J.hlavni.k > .1 ? 48 : 54), co = J.co;
    if (led && !J.videl) { J.videl = true; J.tm = 0; } if (led) J.tm += dt;
    const vis = (g, on, v = 1.6) => { g.k = max(0, min(1, g.k + (on ? dt : -dt * 1.5) * v)); g.visible = g.k > 0; const k = g.k * g.k * (3 - 2 * g.k); g.scale.setScalar(max(.001, k * (g.m ?? 1) * (1 + .14 * sin(g.k * PI)))); };
    vis(J.kanic, e > (J.kanic.k > .1 ? 31 : 34)); vis(J.trp, e > (J.trp.k > .1 ? 39 : 44)); vis(J.led, led && co === 0, .8); vis(J.medved, led && co === 0 && J.tm > 1.2, .9); vis(J.kolej, led && co === 1, .8); vis(J.tram, led && co === 1 && J.tm > 1.2, .9); vis(J.budka, led && co === 2, .9); J.tab.forEach(m => { m.visible = led && co === 0; });
    // společníci plavou vedle, u kluziště si sednou do poroty
    const by = o.ground(LED.x, LED.z) + .3; J.led.position.set(LED.x, by, LED.z); J.budka.position.set(LED.x, by - .3, LED.z); J.kolej.position.set(0, by + .12, 0); const P = [[-1.6, 5.4, 1.4, 5.4], [-1.2, 9.4, 1.4, 9.2], [-1.5, -2.2, -2.9, -3]][co];
    const vedle = (g, s, f, y, p) => { if (!g.visible) return; const c = led ? V3((co === 1 ? 0 : LED.x) + p[0], by + 1.3 + .08 * sin(t * 1.3 + s), (co === 1 ? 0 : LED.z) + p[1]) : V3(S.pos.x - sin(S.yaw) * f + cos(S.yaw) * s, S.pos.y + y + .12 * sin(t * .9 + s), S.pos.z - cos(S.yaw) * f - sin(S.yaw) * s); c.y = max(c.y, o.ground(c.x, c.z) + .5); if (g.k < .15 && !led) g.position.copy(c); g.position.lerp(c, 1 - Math.exp(-dt * 1.7)); const q = led ? J.hlavni.position : S.pos, w = atan2(g.position.x - q.x, g.position.z - q.z) + (led ? 0 : s > 0 ? -.45 : .45); g.rotation.y += atan2(sin(w - g.rotation.y), cos(w - g.rotation.y)) * min(1, dt * 3); };
    vedle(J.kanic, 2, 4.2, .35, P.slice(0, 2)); vedle(J.trp, -1.7, 3.6, .2, P.slice(2));
    { const k = max(0, sin(t * .8)) ** 6; J.cylindr.position.y = .2 + .22 * k; J.cylindr.rotation.z = -.5 * k; }
    if (J.medved.visible) { // objíždí led a jednou za čas si dá piruetu
      const c = J.tm % 15, pir = c > 10 ? sin(min(1, (c - 10) / 5) * PI) ** .5 : 0; J.a += dt * .75 * (1 - .95 * pir); const a = J.a, ro = 3 * (1 - .35 * pir), T = J.telo; J.medved.position.set(LED.x + cos(a) * ro, by, LED.z + sin(a) * ro); J.medved.rotation.y = -a + PI; J.spin = pir > .02 ? (J.spin ?? 0) + dt * 9 * pir : 0; T.rotation.set(-.14 * (1 - pir), J.spin, (.16 + .12 * sin(t * 2.6)) * (1 - pir));
      J.ruce.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.set(-.4 * sin(t * 2.6) * (1 - pir), 0, s * ((1 - pir) * (1 + .25 * sin(t * 2.6 + i)) + pir * 2.75)); }); J.nohy.forEach((g, i) => { const w = max(0, sin(t * 2.6 + i * PI)); g.rotation.set((1 - pir) * w * .8 + (i ? pir * -.9 : 0), 0, (i ? 1 : -1) * (1 - pir) * w * .35); }); }
    if (J.tram.visible) { const c = J.tm % 18, v = c < 11 ? 1 : c < 12.5 ? 1 - (c - 11) / 1.5 : c < 16.5 ? 0 : (c - 16.5) / 1.5; J.a -= dt * .42 * v; const a = J.a + 2.4; J.tram.position.set(cos(a) * 6.85, by + .12, sin(a) * 6.85); J.tram.rotation.y = -a; } // zastaví, chvíli čeká a jede dál
    const zvoni = J.tm % 3 < 1.1; if (J.budka.visible) { J.budka.rotation.y = .9; J.sluch.rotation.z = zvoni ? .25 * sin(t * 55) : 0; if (zvoni && t > J.zv) { J.zv = t + 1.6; o.zvon?.(); } } else if (J.tram.visible && J.tm % 18 > 16.6 && t > J.zv) { J.zv = t + 3; o.cink?.(); }
    if (e > 34) r('v1', '„Dobrý den,“ řekl kanic a\u00a0smekl', 4.5); if (e > 44) r('v2', 'Trpaslík z\u00a0lomu má lepší trim než ty', 4.5);
    if (e > 44 && o.socha && hypot(S.pos.x - o.socha.x, S.pos.y - o.socha.y - 1.5, S.pos.z - o.socha.z) < 6) r('v3', 'Socha ti pokynula hlavou. Žádnou nemá', 4.5);
    if (led) J.cislo.vety.forEach((x, i) => { if (J.tm > [1.6, 9, 20][i]) r('v' + (4 + i), x, 5); }); if (J.videl && e < 40) r('v7', J.cislo.nahore, 4.5);
  }
  // hloubkoměr občas odpoví po svém
  get mate() { return this.e > 50 && this.tm % 11 > 9.6; }
  schovej() { if (this.hotovo) for (const g of this.vse) { g.visible = false; g.k = 0; } }
}
