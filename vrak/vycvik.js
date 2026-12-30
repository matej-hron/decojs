// Výcvik v bazénu: scénáře lekcí, instruktor a hodnocení. Čas je v sekundách hry.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, collide } from './svet.js';
import { Diver } from './potapec.js';
const { min, max, abs, sin, cos, PI, hypot, atan2 } = Math, nb = '\u00a0', cz = (x, n = 1) => x.toFixed(n).replace('.', ',');
export const LEKCE = [
  { id: 'vyv', name: 'Vyvážení', txt: 'Žaket, dech a visení na místě' },
  { id: 'vys', name: 'Výstup a zastávky', txt: 'Stoupat pomalu a zastavit přesně' },
  { id: 'obr', name: 'Obruče', txt: 'Plavat a měnit hloubku zároveň' },
  { id: 'ooa', name: 'Parťák bez vzduchu', txt: 'Drill: podat octopus a bezpečně nahoru', dril: true },
  { id: 'ja', name: 'Došel ti vzduch', txt: 'Drill: najít parťáka a dýchat od něj', dril: true },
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
    if (!this.i) { this.i = new Diver(this.scene, true); this.i.dress({ bcd: 'kridlo', ploutve: 'guma', lahev: 'l12' }); this.i.root.traverse(o => { if (o.isMesh && o.material.roughness > .7) { o.material = o.material.clone(); o.material.onBeforeCompile = this.i.mat0.onBeforeCompile; o.material.customProgramCacheKey = this.i.mat0.customProgramCacheKey; o.material.color.setRGB(5, 2.6, .5); } }); }
    Object.assign(this, { h, id, on: true, t: 0, k: 0, s: null, chyby: [], cd: 0, bez: false, sdili: false, sig: '', ip: V3(5.6, -6, 0), iv: V3(), iy: 0, eff: .1, rq: 0, cil: null, oh: 0, reakce: null, konec: null, cas: 0, br: .5 });
    const { S, dv } = h, hl = id === 'vyv' ? 1 : 6.2; S.pos.set(3, -hl, 0); S.yaw = -PI / 2; S.pitch = 0; this.ip.y = id === 'vyv' ? -3 : -6; dv.vel.set(0, 0, 0); if (id !== 'vyv') dv.bcd -= dv.buoy(hl);
    this.kroky = this[id](); this.krok(0); this.i.root.visible = true; this.ho.forEach(o => { o.visible = id === 'obr'; });
  }
  stop() { this.on = false; if (this.i) { this.i.root.visible = this.i.pts.visible = false; } this.ring.visible = this.had.visible = false; this.ho.forEach(o => { o.visible = false; }); }
  krok(k) { this.k = k; this.s = { h: 0, t: 0, ...this.kroky[k] }; this.sig = this.s.sig ?? 'ok'; this.i.pts.visible = true; if (this.s.start) this.s.start(this.s); }
  chyba(x) { if (this.cd > 0) return; this.cd = 3; this.chyby.push(x); this.h.say(x, true, 2.6); this.h.snd.beep(); }
  // ---------- stavební kameny ----------
  drz(d, tol, s, tx, sig = 'stop', x = {}) { let bylo = false; return { tx, sig, hl: d, ...x, f: (dt, q) => { const D = this.h.dv.d, v = abs(D - d) <= tol; if (v) { bylo = true; q.h += dt; } else if (bylo && abs(D - d) > tol + 1) { this.chyba(D < d ? 'Moc vysoko, upusť' : 'Moc hluboko, přifoukni'); bylo = false; } return q.h / s; } }; }
  // ---------- lekce ----------
  vyv() { const T = this.h.touch, U = T ? 'Upustit' : 'C'; return [
    { tx: `Vypusť žaket a klesni ke mně na dno. Drž ${U}`, sig: 'dolu', hl: 6.2, f: () => (this.h.dv.d - 1) / 6.2 },
    { tx: T ? 'Teď po troškách přifukuj, až se zvedneš ode dna. Ťukej Nafouknout' : 'Teď po troškách přifukuj, až se zvedneš ode dna. Ťukej mezerník', sig: 'nahoru', hl: 6, f: () => this.h.dv.d < 6.7 ? 1 : (7.6 - this.h.dv.d) / .9 },
    this.drz(6, .5, 9, `Zůstaň viset v${nb}6${nb}metrech, u${nb}žlutého kruhu`),
    { tx: `A teď 8${nb}sekund nesahej na žaket. Drobnosti dorovná dech`, sig: 'ok', klid: true, f: (dt, q) => { const d = this.h.dv.d; if (this.ud || q.d0 == null || abs(d - q.d0) > 1.2) { q.d0 = d; q.h = 0; } else q.h += dt; return q.h / 8; } },
    this.drz(4, .5, 8, `Vystup do 4${nb}metrů. Vzduch se rozpíná, tak cestou upouštěj`, 'nahoru')]; }
  vys() { return [
    this.drz(5, .5, 7, `Pomalu nahoru a zastav v${nb}5${nb}metrech, u${nb}modré čáry`, 'nahoru'),
    this.drz(3, .5, 9, `Dál do 3${nb}metrů, u${nb}oranžové čáry. Zastav a vydrž`, 'nahoru'),
    this.drz(5, .5, 6, `Zpátky dolů do 5${nb}metrů. To se hodí, když zastávku přejedeš`, 'dolu'),
    this.drz(3, .5, 7, `A znovu 3${nb}metry`, 'nahoru'), this.hladina()]; }
  hladina() { return { tx: 'Na hladinu, úplně pomalu', sig: 'nahoru', hl: .6, f: () => this.h.dv.d < 1.1 ? 1 : 1 - this.h.dv.d / 6 }; }
  obr() { return OBR.map((o, k) => ({ tx: `Proplav obručí ${k + 1} z${nb}${OBR.length}`, sig: 'ok', kam: this.ho[k], f: () => { const p = this.h.S.pos, d = p.distanceTo(this.ho[k].position); if (d < .85) { this.h.snd.get(); this.ho[k].material.color.set(0x3ad07a); this.ho[k].material.emissive.set(0x3ad07a); return 1; } return 0; },
    start: () => { if (!k) this.ho.forEach(h => { h.material.color.set(0xffffff); h.material.emissive.set(0xffffff); }); this.ho[k].material.color.set(0xffb21c); this.ho[k].material.emissive.set(0xffb21c); } })); }
  spolu() { const sd = { spolu: true }; return [this.drz(3, .6, 5, `Drží se tě. Stoupejte spolu a zastavte v${nb}3${nb}metrech`, 'nahoru', sd), { ...this.hladina(), ...sd, tx: 'Spolu na hladinu' },
    { tx: this.h.touch ? 'Na hladině napřed žaket. Drž Nafouknout' : 'Na hladině napřed žaket. Drž mezerník', sig: 'nahoru', hl: .6, ...sd, f: () => (this.h.dv.bcd - 3) / 7 }]; }
  plav(tx) { const c = 5 + Math.random() * 5; return { tx, sig: '', veze: true, f: (dt, q) => { if (this.ip.distanceTo(this.h.S.pos) < 4) q.h += dt; return q.h >= c ? 1 : min(.5, q.h / 20); } }; }
  ooa() { const E = this.h.touch ? 'Podat' : 'E'; return [this.plav('Plav vedle mě a sleduj mě. Hraju tvého parťáka'),
    { tx: `Nemá vzduch! K${nb}němu a podej octopus: ${E}`, sig: 'ooa', kE: 'Podat', bliz: 1.7, start: () => this.h.snd.beep(), f: (dt, q) => { if (q.t > 14) this.konci(false, 'Parťák se nedočkal. V bazénu si dýchl ze své láhve, venku by to nešlo.'); return 0; }, e: q => { this.reakce = q.t; this.sdili = true; if (q.t > 7) this.chyba('Trvalo to dlouho'); return true; } }, ...this.spolu()]; }
  ja() { const E = this.h.touch ? 'Vzít' : 'E'; return [this.plav('Plav vedle mě. Za chvíli ti zavřu vzduch'),
    { tx: `Nejde se nadechnout! Ke mně a vezmi si octopus: ${E}`, sig: 'dej', kE: 'Vzít', stoji: true, start: () => { this.bez = true; this.h.snd.beep(); }, f: (dt, q) => { this.h.dv.bar = 0; if (q.t > 16) this.konci(false, 'Dech ti nevydržel. Zkus to znovu a plav rovnou k instruktorovi, ne nahoru.'); return 0; }, e: q => { this.reakce = q.t; this.sdili = true; this.bez = false; this.h.dv.bar = 160; if (q.t > 9) this.chyba('Trvalo to dlouho'); return true; } }, ...this.spolu()]; }
  // klávesa E nebo tlačítko
  akce() { const q = this.s; if (!q?.e) return; if (this.ip.distanceTo(this.h.S.pos) > 2.6) return this.h.say('Jsi moc daleko, doplav blíž', false, 1.6); if (q.e(q)) { this.h.snd.get(); this.krok(this.k + 1); } }
  konci(ok, text) { const n = this.chyby.length; this.konec = { ok, text, hv: ok ? n === 0 ? 3 : n <= 3 ? 2 : 1 : 0, chyby: this.chyby, reakce: this.reakce, cas: this.t }; }
  update(dt, t, ud) {
    const { S, dv } = this.h, q = this.s; this.ud = ud; this.t += dt; q.t += dt; this.cd -= dt;
    if (!this.bez && dv.bar < 60) dv.bar = 60;
    // rychlost výstupu hlídá instruktor vždycky
    this.rq = dv.rate > 13 && dv.d > .8 ? this.rq + dt : 0; if (this.rq > .35) { this.chyba('Moc rychle! Upouštěj'); this.rq = -2; }
    const p = this.p = max(0, min(1, q.f(dt, q))); if (p >= 1 && !this.konec) { if (this.k + 1 < this.kroky.length) { this.h.snd.click(); this.krok(this.k + 1); } else this.konci(true); }
    // instruktor: drží se kousek před tebou a ukazuje cílovou hloubku
    const g = this.ip, c = g.clone().sub(S.pos); c.y = 0; if (c.length() < .3) c.set(1, 0, 0); c.normalize(); const k = V3();
    if (q.veze) { const a = this.t * .22; k.set(4.6 + 4 * sin(a), -5.6 + .5 * sin(a * 1.7), 3.6 * sin(a * 2)); if (g.distanceTo(S.pos) > 4) k.copy(g); }
    else if (q.stoji) k.copy(g); else if (q.kam) k.copy(q.kam.position).add(V3(cos(q.kam.rotation.y) * 1.9, .2, -sin(q.kam.rotation.y) * 1.9));
    else k.copy(S.pos).addScaledVector(c, q.bliz ?? (q.spolu ? 1.5 : 2.7)).addScaledVector(V3(-c.z, 0, c.x), q.bliz || q.spolu ? .95 : 0).setY(q.spolu ? S.pos.y : -(q.hl ?? dv.d));
    const v = k.sub(g), l = v.length(), sp = min(l * 1.6, q.bliz ? 2.6 : q.kam ? 2.6 : 1.5); v.multiplyScalar(l > .01 ? sp / l : 0); this.iv.lerp(v, min(1, dt * 3)); g.addScaledVector(this.iv, dt); collide(g, .4);
    const w = hypot(this.iv.x, this.iv.z), kY = w > .7 && !q.bliz ? atan2(-this.iv.x, -this.iv.z) : atan2(-(S.pos.x - g.x), -(S.pos.z - g.z)), dY = atan2(sin(kY - this.iy), cos(kY - this.iy)); this.iy += dY * min(1, dt * 3); this.eff += (min(1, w * .5 + .06) - this.eff) * min(1, dt * 3);
    const P = w > .7 && !q.bliz ? .1 : .95; this.ipit = (this.ipit ?? P) + (P - (this.ipit ?? P)) * min(1, dt * 2.5);
    this.i.update(dt, t, { pos: g, yaw: this.iy, pitch: this.ipit, eff: this.eff, dir: V3() }); this.gesto(t);
    this.br = (this.br + dt / 4.4) % 1; if (this.br < .35 && q.sig !== 'ooa' && (this.oh += dt) > .1) { this.oh = 0; this.i.exhale(this.i.head.localToWorld(V3(0, -.08, -.22)), 5); }
    // cílový kruh
    const R = this.ring; R.visible = q.hl != null && !q.spolu && q.hl > 1; if (R.visible) { const ok = abs(dv.d - q.hl) <= .5; R.position.set(S.pos.x, -q.hl, S.pos.z); this.rm.color.set(ok ? 0x3ad07a : 0xffb21c); this.rm.emissive.copy(this.rm.color); }
    // hadice octopusu
    const H = this.had; H.visible = this.sdili; if (H.visible) { const a = S.pos.clone().add(V3(0, .12, 0)), b = this.i.head.localToWorld(V3(0, -.06, -.2)); H.position.copy(a); H.scale.y = a.distanceTo(b); H.quaternion.setFromUnitVectors(V3(0, 1, 0), b.sub(a).normalize()); }
    this.cil = q.kam ? { p: q.kam.position, n: 'Obruč' } : { p: g, n: 'Instruktor' };
  }
  // ruce: a = [rameno x, y, loket x, y], mávnutí v čase
  gesto(t) { const G = { ok: [-.25, -.35, .9, -.2], stop: [.25, 0, .5, 0], nahoru: [.35 + .22 * sin(t * 5), 0, .45, 0], dolu: [-1.55 + .22 * sin(t * 5), 0, -.2, 0], ooa: [-.55, -.5, 1.1, -1.35 + .4 * sin(t * 9)], dej: [-.3, -.55, 1.3, -1.1 + .15 * sin(t * 6)] }[this.sig]; if (!G) return;
    const [a, f] = this.i.al, Q = this.gq ??= [-.62, .16, .5, -.42]; G.forEach((x, j) => { Q[j] += (x - Q[j]) * .16; }); a.rotation.x = Q[0]; a.rotation.y = -Q[1]; f.rotation.x = Q[2]; f.rotation.y = Q[3]; }
}
