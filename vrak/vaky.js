// Zvedací vaky: těžké věci nahoru nenese žaket, ale vak. Přivázat, vyvážit, vytáhnout pod volnou vodu a pustit.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, mg, M4, lathe, rod, castRay, collide } from './svet.js';
import { pAmb } from './deko.js';
const { min, max, sqrt, sin } = Math, UP = V3(0, 1, 0), DN = V3(0, -1, 0);
// váha pod vodou v kg; co tu není, váží půl kila
const KG = { zvon: 22, okenko: 7, kompas: 9, jmenovka: 4, sextant: 1.5, lucerna: 4, truhlicka: 14, telegraf: 40, trpaslik: 6, cedule: 4, spz: .3, prilba: 1, krumpac: 3.5, volant: 2.5, pokladna: 18, 'Ztracené olovo': 2, 'Mosazný ventil': 1.2 };
export const kg = i => KG[i.id] ?? KG[i.name] ?? .5;
export const SIT = 3; // kolik kg se vejde do síťky
export const tezky = i => !i.foto && kg(i) > SIT;

export class Vaky {
  constructor(scene) { this.scene = scene; this.list = []; this.n = 0; this.cap = 10; this.drzim = null;
    this.gb = lathe([[.05, 0], [.3, .28], [.42, .62], [.36, .92], [.18, 1.08], [0, 1.12]], 18); this.gr = mg([[rod([0, -.75, 0], [.22, .2, 0], .008, 4), null, 0xf2f0e6], [rod([0, -.75, 0], [-.22, .2, 0], .008, 4), null, 0xf2f0e6], [rod([0, -.75, 0], [0, .2, .22], .008, 4), null, 0xf2f0e6]]); }
  reset(n, cap) { this.list.forEach(w => { this.scene.remove(w.g); w.i.vak = null; }); this.list = []; this.n = n; this.cap = cap; this.drzim = null; }
  privaz(i) { const g = new THREE.Group(), b = new THREE.Mesh(this.gb, mat({ color: 0xffb21c, roughness: .6, side: THREE.DoubleSide })), r = new THREE.Mesh(this.gr, mat({ vertexColors: true })); b.castShadow = true; g.add(b, r); this.scene.add(g);
    const w = { i, g, b, kg: kg(i), l: 0, d: -i.g.position.y, v: 0, stav: 'lezi', drz: true, hnul: false, strop: true, ts: 0, od: 0, st: [] }; i.vak = w; this.list.push(w); this.n--; return w; }
  // vak s nákladem v dosahu ruky, který ještě neodletěl
  blizko(p, r = 2.3) { return this.list.filter(w => w.stav !== 'leti' && w.stav !== 'nahore' && w.i.g.position.distanceTo(p) < r)[0] ?? null; }
  visi(w) { return w.l >= w.kg * .95; }
  // ev(co, w): lehky, start, strop, pustil, nahore; bub(místo, kolik)
  update(dt, t, S, dv, ev, bub) {
    let vlek = false; this.plni = false;
    for (const w of this.list) { if (w.stav === 'nahore') continue; const p = w.i.g.position, near = p.distanceTo(S.pos) < 2.6;
      // plyn ve vaku se cestou nahoru rozpíná, přebytek uteče spodem
      const d = max(0, -p.y); let l = w.l * pAmb(w.d) / pAmb(d); w.d = d;
      if ((w.ts -= dt) < 0) { w.ts = .25; const o = p.clone().add(V3(0, .5, 0)); w.strop = castRay(o, UP, d) < d - 1.2; }
      const lim = w.strop && w.stav !== 'leti' ? w.kg * 1.03 : this.cap;
      if (this.drzim === w && near && w.stav !== 'leti') { const add = min(max(4, w.kg * .5) * dt, lim - l); if (add > 0) { l += add; dv.bar = max(0, dv.bar - add * pAmb(d) / dv.o.vol); this.plni = true; } else if (w.strop) ev('strop', w); }
      if (l > lim) { if (l - lim > .002) bub(V3(p.x, p.y + .9, p.z), 2); l = lim; }
      const byl = this.visi(w); w.l = l; if (!byl && this.visi(w)) ev('lehky', w);
      if (w.stav === 'leti') { w.od += dt; w.v += (min(4, 1 + .8 * sqrt(max(0, l - w.kg))) - w.v) * min(1, dt * 1.2); p.y += w.v * dt; if (this.drzim === w && near && w.od > .6) { dv.vel.y += (w.v - dv.vel.y) * min(1, dt * 4); ev('tahne', w); }
        if (p.y > -.7) { p.y = -.7; w.stav = 'nahore'; w.g.visible = w.i.g.visible = false; if (this.drzim === w) this.drzim = null; ev('nahore', w); continue; } }
      else if (l > w.kg * 1.06 + .1 && !w.strop) { w.stav = 'leti'; w.v = .2; ev('start', w); }
      else if (this.visi(w) && w.drz) { // vyvážený náklad jde za potápěčem na krátkém laně
        const c = S.pos.clone().addScaledVector(S.dir, -.5).add(V3(0, -.35, 0)).sub(p), D = c.length(); if (D > 4.5) { w.drz = false; w.st = []; ev('pustil', w); } else {
          // jde po stopě potápěče, takže se nezasekne za rohem
          if (!w.st.length || w.st.at(-1).distanceTo(S.pos) > .35) w.st.push(S.pos.clone()); if (D <= 1.3) { if (w.st.length > 1 && castRay(p, c.clone().divideScalar(D || 1), D) >= D - .05) w.st = [S.pos.clone()]; }
          else { let k = min(D - 1.3, 4 * dt); w.hnul = true; while (k > 1e-4 && w.st.length) { const m = w.st[0].clone().sub(p), L = m.length(); if (L > k) { p.addScaledVector(m, k / L); k = 0; } else { p.copy(w.st.shift()); k -= L; } } collide(p, .15); } } if (D < 4.5 && w.hnul) vlek = true; }
      else if (w.hnul && !this.visi(w) && castRay(p, DN, 2) > .4) p.y -= dt * 1.2; // málo plynu: klesá na dno
      const k = max(.02, l / this.cap); w.g.position.copy(p).add(V3(0, .85, 0)); w.b.scale.set(.35 + .65 * k ** .4, .35 + .65 * k ** .5, .35 + .65 * k ** .4); w.b.position.y = .1; w.g.rotation.z = .06 * sin(t * 1.3 + w.kg); w.g.scale.setScalar(.7 + this.cap * .012); }
    this.vlek = vlek;
  }
}
