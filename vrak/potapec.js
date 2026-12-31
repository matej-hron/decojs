// Potápěč: model s animací, fyzika vztlaku, spotřeba, světlo a stav dekomprese (výpočet je v deko.js).
import * as THREE from 'three';
import { mat, shader, U } from './voda.js';
import { V3 } from './svet.js';
import { makeBody } from './telo.js';
import { AIR_N2, P0, pAmb, fresh, load, ndl, schedule, ceilAt, gfAt, gfNow } from './deko.js';
const { sin, cos, PI, max, min, exp, abs, pow } = Math;

// míra dusíkového opojení 0–1 podle parciálního tlaku dusíku: začíná kolem 2,4 bar (20 m na vzduch), naplno 3,3 bar (32 m)
export const narcosis = (d, n2 = AIR_N2) => max(0, min(1, (n2 * pAmb(d) - 2.4) / .9));

// ---------- model ----------
export class Diver {
  // host: další potápěč ve scéně, bez vlastního světla a částic
  constructor(scene, host = false) {
    this.host = host; const R = this.root = new THREE.Group(); Object.assign(this, makeBody(R, !host));
    scene.add(R); this.mat0 = this.leg[0].h.children[0].material;
    if (!host) { this.spot = new THREE.SpotLight(0xfff0d0, 0, 34, .42, .55, 1.25); scene.add(this.spot, this.spot.target); } this.ph = 0; this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.roll = 0;
    // bubliny – poloměr roste podle Boylea
    this.N = 420; this.bi = 0; this.bub = Array.from({ length: this.N }, () => ({ p: V3(0, 9, 0), r: 0, y0: 0, a: 0 }));
    const g = new THREE.BufferGeometry(); this.bp = new Float32Array(this.N * 4); g.setAttribute('b', new THREE.BufferAttribute(this.bp, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    this.scale = { value: 800 };
    this.pts = new THREE.Points(g, shader(`attribute vec4 b; uniform float sc; varying vec3 vP; varying float r; void main(){ vP=b.xyz; r=b.w; vec4 m=viewMatrix*vec4(b.xyz,1.); gl_Position=projectionMatrix*m; gl_PointSize=b.w>0.?clamp(sc*b.w*2./max(-m.z,.3),1.5,90.):0.; }`,
      `varying vec3 vP; varying float r; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y*=1.25; float d=dot(q,q); if(r<=0.||d>1.) discard; float rim=smoothstep(.35,1.,d); vec3 L=sunAtt(-vP.y)*vec3(1.,1.1,1.1);
       vec3 c=L*(.12+.75*rim*smoothstep(.9,-.6,q.y)+1.8*smoothstep(.16,.0,length(q-vec2(-.35,-.45)))+.35*rim); float a=.22+.75*rim; gl_FragColor=vec4(inWater(c,vP,cameraPosition),a); }`, { transparent: true, depthWrite: false }, { sc: this.scale })); this.pts.frustumCulled = false; scene.add(this.pts);
    if (host) return;
    // vznášející se částice
    const n = 1400, sp = new Float32Array(n * 3).map(() => Math.random()); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.snow = new THREE.Points(sg, shader(`uniform float sc,uT; varying vec3 vP; varying float o; void main(){ vec3 p=position*18.+vec3(uT*.12,-uT*.05,uT*.07)+.25*sin(uT*.4+position.zxy*40.); p=mod(p-cameraPosition,18.)-9.+cameraPosition; vP=p; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float z=-m.z; o=smoothstep(9.,4.,z)*smoothstep(.3,1.2,z)*step(p.y,-.2); gl_PointSize=clamp(sc*.007*(.5+position.x)/max(z,.3),1.,5.); }`.replace('uniform float sc,uT;', 'uniform float sc; uniform float uT;'),
      `uniform vec3 tP,tDir; uniform float tOn; varying vec3 vP; varying float o; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; vec3 e=vP-tP; float l=length(e), k=smoothstep(.9,.97,dot(e/max(l,.01),tDir))*tOn; float s=mix(1.,.15,uIn); gl_FragColor=vec4(sunAtt(-vP.y)*vec3(.75,.95,.9)*s+k*vec3(1.,.9,.7)*3./(1.+l*l*.08),(1.-d)*o*(.30+.5*k)); }`, { transparent: true, depthWrite: false }, this.tu = { sc: this.scale, tP: { value: V3() }, tDir: { value: V3() }, tOn: { value: 0 } })); this.snow.frustumCulled = false; scene.add(this.snow);
  }
  exhale(pos, n = 9, vel = 1) { for (let i = 0; i < n; i++) { const b = this.bub[this.bi++ % this.N]; b.p.copy(pos).add(V3((Math.random() - .5) * .16, (Math.random() - .5) * .1, (Math.random() - .5) * .16)); b.r = (.010 + .024 * pow(Math.random(), 2)) * vel; b.y0 = -pos.y; b.a = Math.random() * 6; } }
  update(dt, t, s) { // s: poloha, směr, úsilí, svítilna
    const R = this.root; R.position.copy(s.pos); const dy = Math.atan2(sin(s.yaw - (this.py ?? s.yaw)), cos(s.yaw - (this.py ?? s.yaw))); this.py = s.yaw;
    this.roll += (max(-.6, min(.6, dy / max(dt, .001) * .28)) + (s.naklon ?? 0) - this.roll) * min(1, dt * 3);
    this.e.set(s.pitch * .85 + .04 + .03 * sin(t * .9), s.yaw, this.roll); this.q.setFromEuler(this.e); R.quaternion.slerp(this.q, 1 - exp(-dt * 7));
    this.ph += dt * (1.6 + s.eff * 6.5) * (s.zpet ? -1 : 1); const am = .10 + .30 * s.eff;
    this.leg.forEach(({ h, k, f, b1, b2, s: q }) => { const p = this.ph + (q > 0 ? 0 : PI), w = o => sin(p - o); h.rotation.x = -.06 + w(0) * am; k.rotation.x = -.16 - max(0, cos(p - .4)) * am * 1.0; /* pata jen nahoru, nejvíc při kopu dolů */ f.rotation.x = .12 + w(1.4) * am * .6; b1.rotation.x = w(1.9) * am * 1.1; b2.rotation.x = w(2.6) * am * 1.5; h.rotation.y = q * .06; h.rotation.z = 0; f.rotation.y = 0;
      if (s.frog) { // žabí kop: skrčit, roztáhnout, sešlápnout a klouzat; ploutve zůstávají nad tělem a nevíří dno
        const c = ((this.ph * .16) % 1 + 1) % 1, sq = c < .35 ? c / .35 : c < .55 ? 1 - (c - .35) / .2 : 0, op = c < .2 ? 0 : c < .4 ? (c - .2) / .2 : c < .62 ? 1 - (c - .4) / .22 : 0, e = min(1, .25 + s.eff);
        h.rotation.x = .08 + .34 * sq * e; k.rotation.x = -.85 - .6 * sq * e; h.rotation.y = q * (.08 + .42 * op * e); f.rotation.x = .72 + .28 * sq * e; f.rotation.y = q * .6 * op * e; b1.rotation.x = -.10 * op * e; b2.rotation.x = -.22 * op * e; } });
    this.head.rotation.x = .22 + s.pitch * .1; this.ko = (this.ko ?? 0) + ((s.kouka ? 1 : 0) - (this.ko ?? 0)) * min(1, dt * 6); this.al[0].rotation.x = -.62 - .55 * this.ko + .05 * sin(t * 1.1); this.ar[0].rotation.x = -.42 + .04 * sin(t * .8 + 1);
    R.updateMatrixWorld(); if (!this.host) { const lp = this.tu.tP.value, ld = this.tu.tDir.value; this.lamp.getWorldPosition(lp); ld.copy(s.dir); lp.addScaledVector(ld, .15);
    this.spot.position.copy(lp); this.spot.target.position.copy(lp).add(ld); this.tu.tOn.value += ((s.torch ? 1 : 0) - this.tu.tOn.value) * min(1, dt * 12); this.spot.intensity = 70 * this.tu.tOn.value * (s.sila ?? 1); this.glass.material.color.setScalar(.1 + 7 * this.tu.tOn.value); }
    this.bub.forEach((b, i) => { const o = i * 4; if (b.r) { const k = pow(pAmb(b.y0) / pAmb(-b.p.y), 1 / 3), r = b.r * k; b.p.y += dt * (.75 + r * 14); b.p.x += dt * .35 * sin(t * 5 + b.a); b.p.z += dt * .35 * cos(t * 4.3 + b.a * 2); if (b.p.y > -.05) b.r = 0; this.bp[o + 3] = b.r ? r : 0; } else this.bp[o + 3] = 0; this.bp[o] = b.p.x; this.bp[o + 1] = b.p.y; this.bp[o + 2] = b.p.z; });
    this.pts.geometry.attributes.b.needsUpdate = true;
  }
}

// ---------- fyzika a stav ponoru ----------
export const TS = 6; // 1 s hry = 6 s ponoru
export const KROK = .25; // zápis profilu po čtvrt minutě
export class Dive {
  // o: auto, vol (l), n2, gfl, gfh, kop (násobek kalu), frog, svit (min), zaloha (min)
  constructor(o) { Object.assign(this, { o, auto: o.auto, p: fresh(), anchor: 0, bar: 200, t: 0, d: 0, max: 0, bcd: 0, dcs: 0, rate: 0, fast: 0, stop: 180, need: false, ndl: 99, stops: [], tts: 0, sd: 0, st: 0, over: false, plic: 0, vz: 0, viol: 0, deko: false, bat: o.svit, bat2: o.zaloha, log: [[0, 0, 0]], uv: 0 }); this.vel = V3(); this.ct = 0; }
  get svit() { return this.bat + this.bat2; }
  buoy(d) { return 7 / pAmb(d) * P0 + this.bcd - 9.4 + (200 - this.bar) * .001 * this.o.vol; } // litry nad neutrál: neopren + vak − olovo
  step(dt, c, pos) { // c: směr pohybu, ud (−1..1), sprint
    const d0 = max(0, -pos.y), want = c.move.clone().multiplyScalar(c.fast ? 3.9 : 2.5);
    this.vel.x += (want.x - this.vel.x) * (1 - exp(-dt * 2.4)); this.vel.z += (want.z - this.vel.z) * (1 - exp(-dt * 2.4));
    if (this.auto) { this.ud = (this.ud ?? 0) + (c.ud - (this.ud ?? 0)) * min(1, dt * 1.6); this.vel.y += (want.y + this.ud * .95 - this.vel.y) * (1 - exp(-dt * 2.4)); }
    else { // svisle rozhodují síly: vztlak, plíce a ploutve proti odporu vody, který roste s druhou mocninou rychlosti
      const q = this.bcd; this.bcd = max(0, min(18, this.bcd + (c.ud > 0 ? 1.7 : 2.6) * c.ud * dt)); if (this.bcd > q) this.bar -= (this.bcd - q) * pAmb(d0) / this.o.vol;
      const L = this.vz = this.buoy(d0), v = this.vel.y; // litry nad neutrál; plícemi se dorovná asi litr, s větší chybou se rozjíždíš a Boyle to zrychluje
      const cil = c.ud ? c.ud * .5 : max(-1.1, min(1.1, -L - v * 1.6)); this.plic += (cil - this.plic) * min(1, dt * 3.5);
      this.vel.y += dt * (1.3 * (L + this.plic + (c.dech ?? 0) + want.y * abs(want.y) - v * abs(v)) - .5 * v); }
    const y0 = pos.y; pos.addScaledVector(this.vel, dt); if (pos.y > -.25) { pos.y = -.25; this.vel.y = min(0, this.vel.y); }
    c.collide(pos); if (dt > 0) { const vy = (pos.y - y0) / dt; if (abs(vy) < 12) this.rate += (vy * 60 / TS - this.rate) * min(1, dt * 2.5); }
    const d = max(0, -pos.y), m = dt * TS / 60; if (!this.auto) this.bcd = min(16, this.bcd * pAmb(d0) / pAmb(d));
    this.d = d; this.t += m; this.max = max(this.max, d); if (this.max > 10) this.need = true; this.p = load(this.p, d, m, this.o.n2);
    if ((this.ct -= dt) <= 0) { this.ct = .4; this.calc(); }
    this.sac = (15 + 11 * c.eff + (c.fast && c.eff > .1 ? 26 : 0)) * this.o.odpor; this.bar = max(0, this.bar - this.sac * pAmb(d) / P0 * m / this.o.vol);
    if (c.torch) { if (this.bat > 0) this.bat = max(0, this.bat - m); else this.bat2 = max(0, this.bat2 - m); }
    if (this.need && !this.sd && d > 2.5 && d < 6.5) this.stop = max(0, this.stop - dt * TS);
    if (this.rate > 13 && d > .8) { this.dcs += dt * (this.rate - 13) * .02; this.fast += dt; } this.gf = gfNow(this.p, d);
    if (this.over) this.viol += m; if (this.gf > 1) this.dcs += dt * (.08 + (this.gf - 1)); else if (this.rate < 10) this.dcs = max(0, this.dcs - dt * .008);
    if (this.t - this.log[this.log.length - 1][0] >= KROK) this.log.push([this.t, d, this.strop]);
  }
  // počítač: NDL, zastávky a TTS; začátek náběhu GF se drží od první zastávky
  calc() { const o = this.o, d = this.d; this.ndl = ndl(this.p, d, o); const direct = ceilAt(this.p, o.gfh) <= 0 && !this.anchor; if (d > this.anchor || direct) this.anchor = 0;
    let s = schedule(this.p, d, o, this.anchor, 0); if (!this.anchor && s.stops.length) this.anchor = s.anchor; if (!s.stops.length) this.anchor = 0; if (s.stops.length) this.deko = true;
    this.stops = s.stops; this.sd = s.stops[0]?.d ?? 0; this.st = s.stops[0]?.t ?? 0; this.tts = s.tts + (this.need && !this.sd ? this.stop / 60 : 0);
    this.strop = max(0, ceilAt(this.p, gfAt(max(0, this.sd - 3), this.anchor, o))); this.over = this.sd > 0 && d < this.sd - .9 && this.strop > d; }
  get gfs() { return gfNow(this.p, 0); }
}
