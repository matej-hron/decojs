// Tutoriál v bazénu: učí ovládání hry, ne potápění. Instruktor ukazuje, kam dál. Čas je v sekundách hry.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, collide } from './svet.js';
import { Diver } from './potapec.js';
import { ruka } from './ruka.js';
const { min, max, abs, sin, cos, PI, hypot, atan2, sqrt } = Math, nb = '\u00a0', cz = (x, n = 1) => x.toFixed(n).replace('.', ',');
export const LEKCE = [
  { id: 'uvod', name: 'Ovládání', txt: 'Pohled, plavání, žaket, počítač a výstup' },
  { id: 'obr', name: 'Obruče', txt: 'Šest obručí na čas, když si chceš zaplavat', navic: true },
];
const OBR = [[5, -6, -2, .2], [8.6, -4.6, .5, 1.2], [6, -2.8, 3.4, 2.4], [1, -3.6, 4, 3.1], [-1, -5.6, 1, 4.4], [2, -6.6, -3.4, 5.6]]; // x, y, z, natočení

export class Vycvik {
  constructor(scene) {
    this.scene = scene; this.on = false; this.i = null;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, .035, 8, 48).rotateX(PI / 2), this.rm = mat({ color: 0xffb21c, emissive: 0xffb21c, emissiveIntensity: .5 })); this.ring.visible = false; scene.add(this.ring);
    this.ho = OBR.map(([x, y, z, a]) => { const o = new THREE.Mesh(new THREE.TorusGeometry(.95, .05, 10, 40), mat({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .2 })); o.position.set(x, y, z); o.rotation.y = a; o.visible = false; scene.add(o); return o; });
  }
  // h: { S, dv, touch, say, snd, dive } společné s hrou
  start(id, h) {
    if (!this.i) { this.i = new Diver(this.scene, true); this.i.dress({ bcd: 'kridlo', ploutve: 'guma', lahev: 'l12' }); this.i.root.traverse(o => { if (o.isMesh && o.material.roughness > .7) { o.material = o.material.clone(); o.material.onBeforeCompile = this.i.mat0.onBeforeCompile; o.material.customProgramCacheKey = this.i.mat0.customProgramCacheKey; o.material.color.setRGB(5, 2.6, .5); } }); this.i.lamp.visible = false; const rm = mat({ vertexColors: true, roughness: .6, color: 0xffc9b0 }); ['volna', 'dlan', 'palec', 'ok'].forEach(p => ruka(p)); ruka('volna', -1); this.ruce = [['ar', 1], ['al', -1]].map(([k, m]) => { const o = new THREE.Mesh(ruka('volna', m), rm); o.castShadow = true; o.position.z = -.225; this.i[k][1].add(o); return { a: this.i[k][0], f: this.i[k][1], o, m, w: null, q: new THREE.Quaternion() }; }); }
    Object.assign(this, { h, id, on: true, t: 0, k: 0, s: null, cd: 0, sig: '', ip: V3(6.2, -5, 0), sy: null, iv: V3(), iy: 0, eff: .1, rq: 0, po: 0, cil: null, oh: 0, konec: null, br: .5 });
    const { S, dv } = h; S.pos.set(3, -5, 0); S.yaw = id === 'uvod' ? 0 : -PI / 2; S.pitch = 0; dv.vel.set(0, 0, 0); dv.bcd -= dv.buoy(5);
    this.kroky = this[id](); this.krok(0); this.i.root.visible = true;
  }
  stop() { this.on = false; if (this.h) this.h.volby(null); if (this.i) this.i.root.visible = this.i.pts.visible = false; this.ring.visible = false; this.ho.forEach(o => { o.visible = false; }); }
  krok(k) { this.k = k; this.s = { h: 0, t: 0, ...this.kroky[k] }; this.sig = this.s.sig ?? ''; this.i.pts.visible = true; if (this.s.start) this.s.start(this.s); this.h.volby(this.s.dal ?? null); }
  // tlačítko nebo klávesa 1 u kroku, který jen něco vysvětluje
  potvrd() { if (this.s?.dal && !this.konec) { this.h.snd.click(); this.dal(); } }
  dal() { if (this.k + 1 < this.kroky.length) this.krok(this.k + 1); else this.konec = { cas: this.t }; }
  rada(x) { if (this.cd > 0) return; this.cd = 3; this.h.say(x, true, 2.6); this.h.snd.beep(); }
  get K() { return this.h.touch ? { nf: 'Nafouknout', up: 'Upustit', sv: 'Světlo', ry: 'Rychle' } : { nf: 'mezerník', up: 'C', sv: 'F', ry: 'Shift' }; }
  // ---------- stavební kameny ----------
  hloubka(d, s, tx, sig) { return { tx, sig, hl: d, drzi: .6, f: (dt, q) => { if (abs(this.h.dv.d - d) <= .6) q.h += dt; return q.h / s; } }; }
  obruce(o, tx) { return o.map((i, k) => { const b = this.ho[i], barva = (m, c) => { m.color.set(c); m.emissive.set(c); }; return { tx: tx(k), sig: '', kam: b, f: () => { if (this.h.S.pos.distanceTo(b.position) > .95) return 0; this.h.snd.get(); barva(b.material, 0x3ad07a); return 1; },
    start: () => { if (!k) this.ho.forEach((x, j) => { x.visible = o.includes(j); barva(x.material, 0xffffff); }); barva(b.material, 0xffb21c); } }; }); }
  // ---------- lekce ----------
  obr() { return this.obruce([0, 1, 2, 3, 4, 5], k => `Proplav obručí ${k + 1} z${nb}6`); }
  uvod() { const { nf, up, sv, ry } = this.K, T = this.h.touch, zhas = () => this.ho.forEach(o => { o.visible = false; }); return [
    { tx: T ? 'Rozhlížíš se tahem po obrazovce. Otoč se doprava a najdi mě' : 'Rozhlížíš se myší. Otoč se doprava a najdi mě', sig: '', stoj: true, f: (dt, q) => { const d = this.ip.clone().sub(this.h.S.pos).normalize(); if (d.dot(this.h.S.dir) > .9) q.h += dt; return q.h / .5; } },
    ...this.obruce([1, 2], k => k ? 'A teď druhou, míř pohledem nahoru' : T ? 'Plaveš levým palcem tam, kam se díváš. Proplav obručí' : 'Klávesou W plaveš tam, kam se díváš. Proplav obručí'),
    { ...this.hloubka(6, 2, `Hloubku mění i${nb}žaket. Drž ${up}, klesni do 6${nb}metrů`, 'dolu'), start: zhas },
    this.hloubka(4, 2, `${T ? 'Ťukej na' : 'Ťukej'} ${nf} a vystup do 4${nb}metrů. Vzduch se cestou rozpíná, tak pak kousek upusť`, 'nahoru'),
    { tx: `Teď 4${nb}sekundy na žaket nesahej. Drobnosti dorovná dech sám`, sig: 'stop', f: (dt, q) => { const d = this.h.dv.d; if (this.ud || q.d0 == null || abs(d - q.d0) > 1.2) { q.d0 = d; q.h = 0; } else q.h += dt; return q.h / 4; } },
    { tx: `Tohle je tvůj počítač. NDL: kolik minut můžeš zůstat bez povinné zastávky. TTS: za kolik minut budeš nahoře. Proužek vlevo hlídá rychlost výstupu`, sig: '', comp: true, dal: 'Rozumím', f: () => 0 },
    { tx: T ? `Uvnitř vraku je tma. Zapni si ${sv}` : `Uvnitř vraku je tma. Zapni si světlo: ${sv}`, sig: '', f: () => this.h.S.torch ? 1 : 0 },
    { tx: T ? `Zapni ${ry} a plav. Jde to, ale vzduch v${nb}láhvi mizí rychleji` : `Drž ${ry} a plav. Jde to, ale vzduch v${nb}láhvi mizí rychleji`, sig: '', f: (dt, q) => { const K = this.h.keys; if ((K.ShiftLeft || K.ShiftRight) && this.h.S.eff > .35) q.h += dt; return q.h / 2; } },
    { ...this.hloubka(5, 4, `U${nb}hlubších ponorů se cestou nahoru čeká v${nb}5${nb}metrech. Zkus tam na chvilku zastavit`, 'nahoru'), start: () => { this.h.keys.ShiftLeft = false; this.h.rychle(); } },
    { tx: 'A na hladinu, pomalu. Když proužek na počítači zčervená, upouštěj. Na hladině ponor končí', sig: 'nahoru', hl: .6, f: () => this.h.dv.d < 1.2 ? 1 : 1 - this.h.dv.d / 6 }]; }
  update(dt, t, ud) {
    const { S, dv } = this.h, q = this.s; this.ud = ud; this.t += dt; q.t += dt; this.cd -= dt; if (dv.bar < 60) dv.bar = 60;
    this.rq = dv.rate > 13 && dv.d > .8 ? this.rq + dt : 0; if (this.rq > .15) this.po = 2; if (this.rq > .5) { this.rada(`Moc rychle, upouštěj: ${this.K.up}`); this.rq = -2; }
    const p = this.p = max(0, min(1, q.f(dt, q))); if (p >= 1 && !this.konec) { this.h.snd.click(); this.dal(); }
    // co právě ukazuje: při rychlém výstupu Pomaleji, ve správné hloubce Zůstat, jinak kam dál
    this.po -= dt; this.sig = this.po > 0 && !q.dal ? 'pomalu' : q.drzi ? abs(dv.d - q.hl) <= q.drzi ? 'stop' : dv.d > q.hl ? 'nahoru' : 'dolu' : q.sig ?? '';
    // instruktor: drží se kousek před tebou a ukazuje cílovou hloubku
    const g = this.ip, k = V3(); if (q.stoj) k.copy(g); else { this.sy ??= S.yaw; const od = atan2(sin(S.yaw - this.sy), cos(S.yaw - this.sy)); this.sy += (abs(od) > .35 ? od : 0) * min(1, dt * 1.2); const c = V3(-sin(this.sy), 0, -cos(this.sy)); // drží se ve výhledu
      if (q.kam) k.copy(q.kam.position).add(V3(cos(q.kam.rotation.y) * 1.9, .2, -sin(q.kam.rotation.y) * 1.9));
      else k.copy(S.pos).addScaledVector(c, 2.7).addScaledVector(V3(-c.z, 0, c.x), this.h.cam.aspect < 1 ? .7 : 1.05).setY(-(q.hl ?? dv.d)); }
    const v = k.sub(g), l = v.length(), sp = min(l * 1.6, q.kam ? 2.6 : 1.5); v.multiplyScalar(l > .01 ? sp / l : 0); this.iv.lerp(v, min(1, dt * 3)); g.addScaledVector(this.iv, dt); collide(g, .4);
    const w = hypot(this.iv.x, this.iv.z), ces = w > .7 && l > 2, kY = ces ? atan2(-this.iv.x, -this.iv.z) : atan2(-(S.pos.x - g.x), -(S.pos.z - g.z)) + (g.y < -1.2 ? -.3 : 0), dY = atan2(sin(kY - this.iy), cos(kY - this.iy)); this.iy += dY * min(1, dt * 3); this.eff += (min(1, w * .5 + .06) - this.eff) * min(1, dt * 3);
    // trim: vodorovně, při stoupání a klesání mírně šikmo hlavou výš, svisle jen na hladině
    const P = g.y > -1.2 ? .95 : ces ? .02 : abs(this.iv.y) > .25 ? .42 : .06; this.ipit = (this.ipit ?? P) + (P - (this.ipit ?? P)) * min(1, dt * 2.5);
    this.i.update(dt, t, { pos: g, yaw: this.iy, pitch: this.ipit, eff: this.eff, dir: V3(), frog: g.y < -1.2 }); this.gesto(t, dt);
    this.br = (this.br + dt / 4.4) % 1; if (this.br < .35 && (this.oh += dt) > .1) { this.oh = 0; this.i.exhale(this.i.head.localToWorld(V3(0, -.08, -.22)), 5); }
    // cílový kruh
    const R = this.ring; R.visible = q.hl > 1; if (R.visible) { const ok = abs(dv.d - q.hl) <= .6; R.position.set(S.pos.x, -q.hl, S.pos.z); this.rm.color.set(ok ? 0x3ad07a : 0xffb21c); this.rm.emissive.copy(this.rm.color); }
    this.cil = q.kam ? { p: q.kam.position, n: 'Obruč' } : { p: g, n: 'Instruktor' };
  }
  // ruce: poloha zápěstí vůči hlavě, směr prstů (y) a dlaně (z) z pohledu žáka; x doprava, y nahoru, z k žákovi
  gesto(t, dt) {
    const v = V3(this.h.S.pos.x - this.ip.x, 0, this.h.S.pos.z - this.ip.z).normalize(), B = new THREE.Matrix4().makeBasis(V3(v.z, 0, -v.x), V3(0, 1, 0), v), Q = this.i.root.quaternion, H = this.i.head.getWorldPosition(V3()), s = sin(t * 4);
    const G = { ok: ['ok', [-.27, -.07, .13], [.1, 1, .05], [.75, 0, .6]], nahoru: ['palec', [-.27, .02 + .05 * s, .1], [-.55, 0, .8], [.8, 0, .55]], dolu: ['palec', [-.27, .06 + .05 * s, .1], [.55, 0, .8], [-.8, 0, .55]],
      stop: ['dlan', [-.24 + .06 * sin(t * 2.4), -.03, .1], [.75, 0, .6], [0, -1, .25]], pomalu: ['dlan', [-.24, .02 + .06 * sin(t * 5), .1], [.75, 0, .6], [0, -1, .25]] }[this.sig];
    for (const r of this.ruce) { const { a, f, o, m } = r, g = m > 0 && G?.slice(1), W = V3(), y = V3(), z = V3();
      if (g) { W.set(...g[0]).applyMatrix4(B).add(H); y.set(...g[1]).applyMatrix4(B); z.set(...g[2]).applyMatrix4(B); this.i.root.worldToLocal(W); } else { W.set(m * .1, -.12, -.6); y.set(-m * .35, -.1, -1).applyQuaternion(Q); z.set(-m * .5, -1, 0).applyQuaternion(Q); }
      o.geometry = ruka(g ? G[0] : 'volna', m); const k = min(1, dt * 7); r.w = r.w ? r.w.lerp(W, k) : W;
      // dvoukloubová paže: rameno a loket dopočítané k zápěstí
      const d = r.w.clone().sub(a.position), l = max(.14, min(.5, d.length())); d.normalize(); const c = (.285 ** 2 + l * l - .225 ** 2) / (.57 * l), p = V3(m * .7, -.75, .25); p.addScaledVector(d, -p.dot(d)).normalize();
      const e = d.clone().multiplyScalar(.285 * c).addScaledVector(p, .285 * sqrt(max(0, 1 - c * c))), n = V3(0, 0, -1), u = d.multiplyScalar(l).sub(e).normalize(); a.quaternion.setFromUnitVectors(n, e.normalize()); f.quaternion.copy(a.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(n, u));
      y.normalize(); z.addScaledVector(y, -z.dot(y)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); r.q.slerp(q, k); a.updateMatrixWorld(true); o.quaternion.copy(f.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(r.q)); }
  }
}
