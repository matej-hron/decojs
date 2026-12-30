// Zvířený kal (hustota v mřížce buněk) a šňůra z reelu.
import * as THREE from 'three';
import { mat } from './voda.js';
import { V3, SHIP, loc, collide } from './svet.js';
const H = 1.6, l = V3(), key = (a, b, c) => a + ',' + b + ',' + c;
export class Silt {
  constructor() { this.m = new Map(); this.t = 0; }
  // celky počítáme v souřadnicích lodi, aby mřížka seděla k podpalubí
  add(p, k) { l.copy(p).applyMatrix4(SHIP.inv).divideScalar(H); const a = Math.round(l.x), b = Math.round(l.y), c = Math.round(l.z); for (const [x, y, z, w] of [[0, 0, 0, 1], [1, 0, 0, .4], [-1, 0, 0, .4], [0, 0, 1, .4], [0, 0, -1, .4], [0, 1, 0, .4], [0, -1, 0, .4]]) { const q = key(a + x, b + y, c + z); this.m.set(q, Math.min(2.6, (this.m.get(q) || 0) + k * w)); } }
  at(p) { l.copy(p).applyMatrix4(SHIP.inv).divideScalar(H); const a = Math.floor(l.x), b = Math.floor(l.y), c = Math.floor(l.z), u = l.x - a, v = l.y - b, w = l.z - c; let s = 0; for (let i = 0; i < 8; i++) { const x = i & 1, y = i >> 1 & 1, z = i >> 2; s += (this.m.get(key(a + x, b + y, c + z)) || 0) * (x ? u : 1 - u) * (y ? v : 1 - v) * (z ? w : 1 - w); } return s; }
  step(dt, within) { if ((this.t += dt) < .5) return; const T = this.t; this.t = 0; for (const [k, v] of this.m) { const [a, b, c] = k.split(',').map(Number), n = v * Math.exp(-T / (within(a * H, b * H, c * H) ? 75 : loc.sed)); n < .012 ? this.m.delete(k) : this.m.set(k, n); } }
}

const UP = V3(0, 1, 0), a = V3(), b = V3();
// nejbližší pevné místo, kam jde šňůru uvázat; ve volné vodě null
export function uvaz(p, far = 2.2) { for (let r = .25; r <= far; r += .15) { a.copy(p); if (!collide(a, r)) continue; b.copy(a).sub(p); const L = b.length(); if (L > 1e-4) return p.clone().addScaledVector(b.divideScalar(L), -Math.max(0, r - L - .02)); } return null; }
export class Reel {
  constructor(scene) { this.N = 90; this.pts = []; this.on = false; this.i = 0; const M = mat({ color: 0xe6dfb8 }, { basic: 1 });
    this.o = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), M, this.N); this.o.count = 0; this.o.frustumCulled = false; scene.add(this.o); this.d = new THREE.Object3D();
    this.uz = [0, 1].map(() => { const u = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), M); u.visible = false; scene.add(u); return u; }); // uzly na koncích
    // reel v levé ruce: cívka se šňůrou mezi dvěma kotouči
    const G = this.civka = new THREE.Group(), k = (r, h, y, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), mat({ color: c, roughness: .5 })); m.position.y = y; G.add(m); }; k(.05, .035, 0, 0xe6dfb8); k(.066, .008, .021, 0xff5a1f); k(.066, .008, -.021, 0xff5a1f); G.rotation.z = Math.PI / 2; G.visible = false; }
  get len() { let s = 0; for (let i = 1; i < this.pts.length; i++) s += this.pts[i].distanceTo(this.pts[i - 1]); return s; }
  clear() { this.pts = []; this.on = false; this.o.count = 0; this.civka.visible = this.uz[0].visible = this.uz[1].visible = false; }
  start(p) { const u = uvaz(p); if (!u) return false; this.clear(); this.pts = [u]; this.on = this.civka.visible = this.uz[0].visible = true; this.uz[0].position.copy(u); return true; }
  konec(p) { const u = uvaz(p); if (!u) return false; this.pts.push(u); this.on = this.civka.visible = false; this.uz[1].visible = true; this.uz[1].position.copy(u); return true; }
  update(p) { const P = this.pts; if (!P.length) return;
    // zpátky se šňůra sama navíjí, dál se odvíjí
    if (this.on) { if (P.length > 1 && p.distanceTo(P[P.length - 2]) < .75) P.pop(); else if (p.distanceTo(P[P.length - 1]) > .8 && P.length < this.N - 1) P.push(p.clone()); }
    // napnutí: body táhne k sousedům a opře je o vrak nebo o dno; krok je kratší než odstup, takže stěnou neprojdou
    const n = P.length, napni = i => { if (i < 1 || i >= n - (this.on ? 0 : 1)) return; const q = P[i]; a.copy(P[i - 1]).add(P[i + 1] ?? p).multiplyScalar(.5).sub(q); const L = a.length(); if (L < .004) return; q.addScaledVector(a, Math.min(1, .1 / L)); collide(q, .16); };
    for (let k = 1; k < 3; k++) napni(n - k); for (let k = 0; k < 2; k++) napni(1 + this.i++ % Math.max(1, n - 1)); }
  // ruka: kde šňůra odchází z cívky; tloušťka s dálkou roste, aby nezmizela mezi pixely
  draw(ruka, cam) { const P = this.on ? [...this.pts, ruka] : this.pts; let n = 0; for (let i = 1; i < P.length; i++) { b.copy(P[i]).sub(P[i - 1]); const L = b.length(); if (L < .02) continue; this.d.position.copy(P[i]).add(P[i - 1]).multiplyScalar(.5); this.d.quaternion.setFromUnitVectors(UP, b.divideScalar(L)); const w = Math.max(.004, Math.min(.014, this.d.position.distanceTo(cam) * .0011)); this.d.scale.set(w, L, w); this.d.updateMatrix(); this.o.setMatrixAt(n++, this.d.matrix); } this.o.count = n; this.o.instanceMatrix.needsUpdate = true; }
  // další bod po šňůře směrem ven
  out(p) { const P = this.pts; if (P.length < 2) return P[0] ?? null; let b = 0, m = 1e9; P.forEach((q, i) => { const d = q.distanceTo(p); if (d < m) { m = d; b = i; } }); return P[Math.max(0, b - 3)]; }
}
