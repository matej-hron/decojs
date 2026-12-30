// Tělo potápěče. Měkké tvary vznikají z distančních polí (SDF) převedených na síť metodou „surface nets“.
// Osy: −z dopředu (hlava), +y záda, x do stran. Rozměry v metrech.
import * as THREE from 'three';
import { mat, LOW } from './voda.js';
import { mg, M4, box, cyl, tube, lathe, V3 } from './svet.js';
const { sin, cos, PI, max, min, abs, hypot, floor, pow } = Math;
const mix = (a, b, t) => a + (b - a) * t, sat = x => min(1, max(0, x)), ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, c, r) => { x -= c[0]; y -= c[1]; z -= c[2]; const a = hypot(x / r[0], y / r[1], z / r[2]), b = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return b ? a * (a - 1) / b : -min(...r); };
export const cap = (x, y, z, a, b, r, q = r) => { const X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], u = x - a[0], v = y - a[1], w = z - a[2], h = sat((u * X + v * Y + w * Z) / (X * X + Y * Y + Z * Z)); return hypot(u - X * h, v - Y * h, w - Z * h) - mix(r, q, h); };
const rbox = (x, y, z, c, s, r) => { const a = abs(x - c[0]) - s[0] + r, b = abs(y - c[1]) - s[1] + r, d = abs(z - c[2]) - s[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };

// SDF → hladká síť; col(x,y,z) vrací barvu
export function net(f, lo, hi, h, col) {
  if (LOW) h *= 1.5; const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [A, B, C] = n, F = new Float32Array(A * B * C), I = new Int32Array(A * B * C).fill(-1), id = (i, j, k) => i + A * (j + B * k), P = [], N = [], K = [], X = [], c = new THREE.Color();
  for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) F[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) {
    const v = []; let neg = 0; for (let q = 0; q < 8; q++) { const d = F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; v.push(d); if (d < 0) neg++; } if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
    x = lo[0] + (i + x / m) * h; y = lo[1] + (j + y / m) * h; z = lo[2] + (k + z / m) * h; I[id(i, j, k)] = P.length / 3; P.push(x, y, z);
    const e = h * .6, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = hypot(gx, gy, gz) || 1; N.push(gx / l, gy / l, gz / l); c.set(col(x, y, z)); K.push(c.r, c.g, c.b);
  }
  const quad = (a, b, c, d, s) => { if (min(a, b, c, d) < 0) return; s ? X.push(a, b, c, a, c, d) : X.push(a, c, b, a, d, c); };
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) { const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(I[id(i, j - 1, k - 1)], I[id(i, j, k - 1)], I[id(i, j, k)], I[id(i, j - 1, k)], s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(I[id(i - 1, j, k - 1)], I[id(i - 1, j, k)], I[id(i, j, k)], I[id(i, j, k - 1)], s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(I[id(i - 1, j - 1, k)], I[id(i, j - 1, k)], I[id(i, j, k)], I[id(i - 1, j, k)], s); }
  const g = new THREE.BufferGeometry(), T = (a) => new THREE.Float32BufferAttribute(a, 3); g.setAttribute('position', T(P)); g.setAttribute('normal', T(N)); g.setAttribute('color', T(K)); g.setIndex(X); return g;
}

const SUIT = 0x23292e, PAN = 0x434d54, RED = 0xd93a22, BLK = 0x101316, GR = 0x6d777d, SIL = 0xaab3b6, YEL = 0xf0cc36;
const torso = (x, y, z) => { x = abs(x); let d = ell(x, y, z, [0, .005, -.13], [.178, .122, .25]);
  d = smin(d, ell(x, y, z, [0, 0, .13], [.142, .102, .24]), .08); d = smin(d, ell(x, y, z, [0, .008, .31], [.162, .108, .14]), .08); d = smin(d, ell(x, y, z, [.075, .05, .34], [.078, .068, .1]), .05);
  d = smin(d, cap(x, y, z, [.08, .025, -.27], [.195, .0, -.255], .066, .064), .07); d = smin(d, cap(x, y, z, [0, .02, -.3], [0, .035, -.45], .066, .058), .07); d = smin(d, cap(x, y, z, [.085, 0, .34], [.09, 0, .42], .088, .084), .05);
  return d + .0022 * sin(z * 85 + 5 * sin(x * 22) + y * 20) * ss(.05, .16, z) * ss(.34, .24, z); };
const vest = (x, y, z) => { const a = abs(x); let d = torso(x, y, z) - .026; d = smin(d, ell(a, y, z, [.15, .055, .03], [.075, .078, .2]), .04); d = smin(d, ell(a, y, z, [.165, -.055, .1], [.05, .06, .085]), .025); d += .0035 * pow(abs(cos(z * 26)), 6);
  d = smax(d, abs(z + .035) - .245, .03); d = smax(d, .1 - hypot(a - .245, (z + .27) * .95, y * .55), .03); // průramky
  d = smax(d, .062 - hypot(a * .8, max(y + .02, 0) * 1.2, (z + .33) * .62), .03); return y < 0 ? smax(d, .034 - a - ss(-.08, .2, z) * .01 + ss(.05, .16, z) * .03, .012) : d; };

export function makeBody(R, ruce = true) {
  const suit = mat({ vertexColors: true, roughness: .72 }), gloss = mat({ vertexColors: true, roughness: .22, metalness: .35 }), O = {};
  const add = (it, par, m = suit) => { const o = new THREE.Mesh(mg(it, 2), m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const S = (r, n = 16) => new THREE.SphereGeometry(r, n, n * .7 | 0), Zc = (a, b, h, n = 20) => cyl(a, b, h, n).rotateX(PI / 2), Tz = (r, t, a = 6, b = 28) => new THREE.TorusGeometry(r, t, a, b);

  O.jacket = new THREE.Group(); O.wing = new THREE.Group(); O.t1 = new THREE.Group(); O.t2 = new THREE.Group(); O.wing.visible = O.t2.visible = false; R.add(O.jacket, O.wing, O.t1, O.t2); O.fin = [];
  // trup a jacket
  add([[net(torso, [-.3, -.17, -.5], [.3, .19, .47], .0105, (x, y, z) => abs(x) > .118 && z > -.2 && z < .3 ? PAN : z < -.16 && y > .0 && abs(x) > .1 ? PAN : SUIT)]], R);
  add([[net(vest, [-.27, -.19, -.31], [.27, .2, .24], .0095, (x, y, z) => { const a = abs(x); return y < -.02 && a > .055 && a < .098 && z < .1 ? RED : a > .2 && z > -.12 ? 0x2c343a : a > .165 && y > .03 && abs(z) < .16 ? RED : BLK; })]], O.jacket);
  add([[net((x, y, z) => max(torso(x, y, z) - .017, abs(z - .245) - .024), [-.21, -.15, .2], [.21, .17, .29], .0085, () => BLK)], ...[-.1, -.045, .045, .1].map(x => [box(.044, .03, .056), M4([x, -.112 + abs(x) * .16, .245], [0, 0, x * 2.2]), 0x3a4247]),
    [box(.05, .02, .05), M4([0, -.124, .245]), SIL], [box(.17, .014, .03), M4([0, -.152, -.09]), 0x2c343a], [box(.036, .02, .036), M4([0, -.158, -.09]), YEL], [box(.17, .014, .03), M4([0, -.14, .05]), 0x2c343a], [box(.036, .02, .036), M4([0, -.146, .05]), GR],
    [box(.13, .055, .36), M4([0, .15, .0]), BLK], [new THREE.CapsuleGeometry(.03, .16, 6, 12).rotateX(PI / 2), M4([-.2, -.1, .12]), 0xff5a2a]], R);
  for (const s of [1, -1]) add([[Tz(.017, .003, 6, 18), M4([s * .085, -.153, -.16], [PI / 2.4, 0, 0]), SIL], [Tz(.017, .003, 6, 18), M4([s * .105, -.135, .1], [PI / 2.4, 0, 0]), SIL]], R, gloss);
  // láhev: hliník, gumová patka, popruhy, ventil a první stupeň
  add([[lathe([[0, -0.312], [0.026, -0.312], [0.028, -0.292], [0.045, -0.282], [0.066, -0.262], [0.081, -0.232], [0.085, -0.2], [0.085, 0.235], [0.078, 0.255], [0.05, 0.27], [0, 0.272]], 32), M4([0, .247, .055], [PI / 2, 0, 0]), 0x8f9a9c], [Zc(.0858, .0858, .1, 32), M4([0, .247, .1]), RED], [Zc(.0862, .0862, .012, 32), M4([0, .247, .155]), 0xe9e7dc], [Zc(.0862, .0862, .012, 32), M4([0, .247, .045]), 0xe9e7dc],
    [Zc(.02, .024, .06), M4([0, .247, -.275]), SIL], [cyl(.012, .012, .1, 12), M4([.045, .247, -.285], [0, 0, PI / 2]), SIL], [Zc(.027, .027, .045), M4([0, .247, -.325]), SIL], [Zc(.018, .024, .03), M4([0, .247, -.36]), GR], [cyl(.017, .017, .1, 14), M4([0, .247, -.33], [0, 0, PI / 2]), SIL]], O.t1, gloss);
  add([[lathe([[0.086, 0.21], [0.0925, 0.215], [0.0925, 0.275], [0.088, 0.285], [0, 0.285]], 32), M4([0, .247, .055], [PI / 2, 0, 0]), BLK], [Zc(.089, .089, .038, 32), M4([0, .247, -.05]), 0x1c2125], [Zc(.089, .089, .038, 32), M4([0, .247, .195]), 0x1c2125], [box(.05, .02, .03), M4([.05, .328, -.05], [0, 0, -.6]), GR],
    [cyl(.021, .021, .035, 10), M4([.105, .247, -.285], [0, 0, PI / 2]), BLK]], O.t1);
  O.t1.children.forEach(c => { const o = new THREE.Mesh(c.geometry, c.material); o.castShadow = true; O.t2.add(o); });
  // křídlo s backplate: vzduch na zádech kolem láhve, vpředu jen popruhy
  add([[net((x, y, z) => { const a = abs(x); let d = hypot(max(0, hypot(max(a - .02, 0) * 1.05, (z + .02) * .62) - .135), (y - .172) * .92) - .05; d = smin(d, ell(a, y, z, [.15, .165, .02], [.07, .058, .22]), .05); return d + .003 * pow(abs(cos(z * 24)), 6); }, [-.26, .07, -.36], [.26, .27, .32], .0105, (x, y, z) => abs(x) > .185 ? 0x7a2418 : BLK)],
    [net((x, y, z) => max(torso(x, y, z) - .014, abs(abs(x) - .088 + max(0, -y) * .1) - .024, abs(z + .03) - .26), [-.2, -.17, -.3], [.2, .17, .25], .0085, () => 0x15191c)], [box(.15, .008, .38), M4([0, .143, 0]), SIL], [box(.2, .012, .024), M4([0, -.137, -.1]), 0x15191c]], O.wing);
  // hadice: automatika, octopus, inflátor, manometr
  add([[tube([[.05, .247, -.33], [.13, .25, -.38], [.2, .17, -.47], [.185, .06, -.58], [.1, .012, -.635], [.045, .008, -.632]], .0095, 34, 8), null, BLK], [tube([[.05, .255, -.33], [.17, .2, -.3], [.262, .06, -.2], [.225, -.09, -.1], [.12, -.158, -.03]], .009, 32, 8), null, YEL],
    [tube([[-.05, .247, -.33], [-.12, .23, -.36], [-.15, .13, -.33], [-.13, .02, -.3], [-.105, -.1, -.24], [-.1, -.15, -.13]], .0095, 30, 8), null, BLK], [tube([[-.09, .17, -.27], [-.13, .1, -.3], [-.12, -.03, -.285], [-.095, -.125, -.2], [-.09, -.158, -.12]], .017, 30, 10), null, 0x1c2125],
    [tube([[-.05, .25, -.33], [-.2, .19, -.28], [-.265, .03, -.1], [-.225, -.09, .06], [-.17, -.13, .14]], .008, 32, 8), null, BLK], [cyl(.034, .034, .022, 20), M4([.105, -.166, -.02], [.1, 0, 0]), YEL], [cyl(.02, .02, .026, 16), M4([.105, -.168, -.02], [.1, 0, 0]), BLK],
    [new THREE.CapsuleGeometry(.018, .05, 5, 12).rotateX(PI / 2), M4([-.09, -.165, -.09]), GR], [cyl(.009, .009, .02, 10), M4([-.09, -.186, -.08]), RED], [cyl(.032, .032, .022, 20), M4([-.165, -.142, .17], [.2, 0, .2]), BLK], [cyl(.026, .026, .004, 20), M4([-.167, -.154, .168], [.2, 0, .2]), 0xe9efe6]], R);

  // hlava
  const H = O.head = new THREE.Group(); H.position.set(0, .03, -.42); R.add(H);
  const skull = (x, y, z) => { let d = ell(x, y, z, [0, .018, -.085], [.09, .108, .115]); d = smin(d, ell(x, y, z, [0, -.045, -.13], [.056, .05, .062]), .045); return smin(d, cap(x, y, z, [0, .0, -.04], [0, -.01, .09], .062, .064), .06); };
  const face = (x, y, z) => z < -.12 && hypot(x / .067, (y + .012) / .083) < 1;
  add([[net((x, y, z) => skull(x, y, z) - (z < -.1 ? .008 * ss(.98, 1.1, hypot(x / .067, (y + .012) / .083)) : .008), [-.12, -.12, -.23], [.12, .15, .12], .0065, (x, y, z) => face(x, y, z) ? 0xc98f70 : abs(x) < .012 && y > .05 ? RED : SUIT)],
    [net((x, y, z) => max(skull(x, y, z) - .0125, abs(y - .034 - z * .06) - .013, -.165 - z), [-.12, 0, -.19], [.12, .07, .06], .006, () => BLK)]], H);
  const frame = (x, y, z) => { let d = rbox(x, y, z, [0, .036, -.198], [.083, .046, .034], .024); d = smin(d, ell(x, y, z, [0, -.002, -.212], [.02, .026, .026]), .02); return smax(d, -rbox(abs(x), y, z, [.04, .04, -.235], [.034, .031, .016], .014), .003); };
  add([[net(frame, [-.095, -.04, -.25], [.095, .095, -.15], .005, (x, y, z) => z < -.219 && y > .004 ? RED : BLK)]], H);
  const lens = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(), a = .034, b = .031, r = .014; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; })(), { depth: .002, bevelEnabled: false });
  const lm = mat({ vertexColors: true, roughness: .04, metalness: .55, emissive: 0x0d4a52, emissiveIntensity: .35 }); add([[lens, M4([.04, .04, -.2215]), 0x5fb4bd], [lens, M4([-.04, .04, -.2215]), 0x5fb4bd]], H, lm);
  add([[lathe([[0, -.024], [.026, -.024], [.036, -.012], [.037, .006], [.03, .016], [.012, .02], [0, .02]], 24), M4([0, -.058, -.218], [-PI / 2, 0, 0]), 0x1c2125], [Zc(.021, .023, .008, 22), M4([0, -.058, -.24]), RED], [Zc(.009, .009, .004, 14), M4([0, -.058, -.245]), 0xe9e7dc],
    [new THREE.CapsuleGeometry(.012, .07, 5, 12).rotateZ(PI / 2), M4([0, -.094, -.2]), BLK], [cyl(.011, .011, .05, 12), M4([.045, -.058, -.215], [0, 0, PI / 2]), SIL], [Zc(.017, .02, .04, 14), M4([0, -.058, -.185]), BLK]], H, gloss);

  // paže a rukavice; right = drží svítilnu
  const arm = (s, up, fo, right) => { const a = new THREE.Group(); a.position.set(s * .2, -.005, -.255); a.rotation.set(...up); R.add(a);
    add([[net((x, y, z) => { let d = cap(x, y, z, [0, 0, .02], [0, 0, -.285], .063, .046); d = smin(d, ell(x, y, z, [0, .01, -.12], [.057, .058, .1]), .04); return d + .002 * sin(z * 130 + x * 40) * ss(-.2, -.26, z); }, [-.085, -.085, -.35], [.085, .085, .1], .0095, (x, y, z) => s * x > .022 && z > -.24 ? PAN : SUIT)]], a);
    const f = new THREE.Group(); f.position.z = -.285; f.rotation.set(...fo); a.add(f);
    const arm2 = (x, y, z) => smin(cap(x, y, z, [0, 0, .01], [0, 0, -.225], .047, .031), ell(x, y, z, [0, 0, -.07], [.049, .047, .08]), .03) + .0016 * sin(z * 140 + y * 50) * ss(-.05, 0, z);
    const fing = right ? [0, 1, 2, 3].map(i => { const z = -.262 - i * .019; return [[.03, .012, z], [.036, -.028, z], [.012, -.05, z], [-.018, -.047, z]]; }).concat([[[-.02, .012, -.26], [-.036, -.012, -.285], [-.03, -.03, -.315]]])
      : [0, 1, 2, 3].map(i => { const x = (i - 1.5) * .0185, l = [.9, 1, .96, .78][i]; return [[x, 0, -.29], [x * 1.12, -.006, -.29 - .04 * l], [x * 1.15, -.022, -.29 - .072 * l], [x * 1.1, -.038, -.29 - .09 * l]]; }).concat([[[-s * .024, -.004, -.262], [-s * .046, -.014, -.29], [-s * .046, -.026, -.318]]]);
    add([[net(arm2, [-.07, -.07, -.27], [.07, .07, .08], .0085, () => SUIT)], ...(ruce ? [[net((x, y, z) => { let d = smin(cap(x, y, z, [0, 0, -.205], [0, 0, -.25], .036, .03), ell(x, y, z, right ? [.004, .012, -.285] : [0, 0, -.272], right ? [.036, .019, .05] : [.041, .02, .045]), .025); for (const p of fing) for (let i = 0; i < p.length - 1; i++) d = smin(d, cap(x, y, z, p[i], p[i + 1], .0105, .0095), .007); return d; }, [-.07, -.075, -.41], [.07, .055, -.15], .0055, (x, y, z) => z > -.222 ? RED : BLK)]] : [])], f); return [a, f]; };
  O.al = arm(-1, [-.62, .16, 0], [.5, -.42, 0], false); O.ar = arm(1, [-.42, .05, 0], [.42, .12, 0], true);
  add([[box(.056, .02, .062), M4([0, .044, -.165]), BLK], [box(.046, .004, .05), M4([0, .0555, -.165]), 0xc4ead9], [Tz(.041, .007, 6, 24), M4([0, .002, -.15]), BLK], [Tz(.041, .007, 6, 24), M4([0, .002, -.18]), BLK]], O.al[1], gloss);
  O.lamp = new THREE.Group(); O.lamp.position.set(0, -.018, -.33); O.ar[1].add(O.lamp);
  add([[lathe([[0, -.09], [.02, -.09], [.024, -.082], [.024, .045], [.028, .055], [.04, .078], [.041, .108], [.037, .11], [.034, .104]], 24), M4([0, 0, 0], [-PI / 2, 0, 0]), 0x2a3136], [Tz(.0415, .004), M4([0, 0, -.1]), RED], [Tz(.0415, .003), M4([0, 0, -.088]), GR]], O.lamp, gloss);
  O.glass = new THREE.Mesh(new THREE.CircleGeometry(.035, 20).rotateY(PI), mat({ color: 0xffffff }, { basic: 1 })); O.glass.position.z = -.106; O.lamp.add(O.glass);

  // nohy, botičky a ploutve
  const blade = (t0, t1, l) => { const W = t => .058 + .052 * ss(0, .55, t) + .006 * t, p = [], ix = [], c = [], nx = 20, nz = 10, C = new THREE.Color(); // profil s podélnými kanály
    for (const sd of [1, -1]) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, t = mix(t0, t1, j / nz), tip = t1 === 1 ? .035 * (1 - u * u) * ss(.75, 1, t) - .05 * Math.exp(-u * u * 40) * ss(.8, 1, t) : 0; p.push(u * W(t), .008 * cos(u * PI * 3) * (1 - .5 * t) + sd * (.006 - .004 * t), j / nz * l + tip); C.set(abs(u) < .28 || abs(u) > .9 ? 0x1b1f22 : t > .93 ? 0xf0eee4 : RED); c.push(C.r, C.g, C.b); }
    const m = (nx + 1) * (nz + 1); for (let q = 0; q < 2; q++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = q * m + j * (nx + 1) + i, b = a + nx + 1; q ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const rail = s => [tube([0, .33, .66, 1].map(k => { const t = mix(t0, t1, k); return [s * W(t), 0, k * l * (t1 === 1 ? .97 : 1)]; }), .011 - .006 * t1, 12, 6), null, 0x1b1f22]; return [[g], rail(1), rail(-1)]; };
  O.leg = [1, -1].map(s => { const h = new THREE.Group(); h.position.set(s * .09, 0, .38); R.add(h);
    add([[net((x, y, z) => { let d = cap(x, y, z, [0, 0, 0], [0, 0, .4], .088, .056); d = smin(d, ell(x, y, z, [s * .01, -.012, .13], [.083, .084, .16]), .05); return d + .002 * sin(z * 110 + x * 30) * ss(.31, .39, z); }, [-.115, -.12, -.1], [.115, .115, .475], .0105, (x, y, z) => s * x > .038 && z > .02 && z < .36 ? PAN : SUIT)]], h);
    const k = new THREE.Group(); k.position.z = .4; h.add(k);
    add([[net((x, y, z) => { let d = cap(x, y, z, [0, 0, 0], [0, 0, .37], .056, .037); d = smin(d, ell(x, y, z, [s * .006, .02, .12], [.054, .052, .115]), .04); return d - .004 * ss(.05, .02, hypot(x, z - .01)) * (y < 0 ? 1 : 0) + .0018 * sin(z * 120) * ss(.3, .36, z); }, [-.08, -.08, -.075], [.08, .09, .425], .0095, (x, y, z) => y < -.018 && z < .075 && z > -.05 && abs(x) < .042 ? 0x59646b : SUIT)]], k);
    if (s < 0) add([[box(.022, .02, .17), M4([-.058, 0, .15]), BLK], [box(.02, .022, .07), M4([-.06, 0, .04]), YEL], [Tz(.052, .005), M4([0, .004, .1], [0, 0, 0], [1.1, 1.1, 1]), BLK], [Tz(.047, .005), M4([0, .004, .2], [0, 0, 0], [1.1, 1.1, 1]), BLK]], k);
    const f = new THREE.Group(); f.position.z = .38; k.add(f);
    add([[net((x, y, z) => smin(cap(x, y, z, [0, 0, -.045], [0, -.004, .02], .043, .043), cap(x, y, z, [0, -.012, .02], [0, -.028, .16], .043, .037), .03), [-.07, -.09, -.11], [.07, .06, .22], .0085, (x, y, z) => z < -.058 ? RED : 0x1a1e21)],
      [net((x, y, z) => smax(rbox(x, y, z, [0, -.028, .135], [.062, .05, .085], .042), -.075 + .02 - z + .115, .01), [-.08, -.09, .04], [.08, .04, .235], .0085, () => 0x1b1f22)], [tube([[.056, -.025, .1], [.054, .0, .0], [.035, .022, -.045], [0, .03, -.058], [-.035, .022, -.045], [-.054, 0, 0], [-.056, -.025, .1]], .007, 30, 6), null, BLK], [box(.012, .022, .034), M4([.06, -.022, .085]), GR], [box(.012, .022, .034), M4([-.06, -.022, .085]), GR]], f);
    const b1 = new THREE.Group(); b1.position.set(0, -.032, .195); f.add(b1); O.fin.push(add(blade(0, .55, .23), b1)); const b2 = new THREE.Group(); b2.position.z = .23; b1.add(b2); O.fin.push(add(blade(.55, 1, .22), b2)); return { h, k, f, b1, b2, s }; });
  const fr = O.fin[0].material, ft = mat({ vertexColors: true, roughness: .8, color: 0x4a5560 });
  // vzhled podle zakoupené výstroje
  O.dress = w => { O.jacket.visible = w.bcd === 'jacket'; O.wing.visible = !O.jacket.visible; const two = w.lahev === 'dvojce'; O.t2.visible = two; O.t1.position.x = two ? -.094 : 0; O.t2.position.x = .094; const k = w.lahev === 'l15' ? 1.09 : 1; O.t1.scale.set(k, 1, k); O.t1.position.y = O.t2.position.y = O.jacket.visible ? 0 : .035; O.fin.forEach(f => { f.material = w.ploutve === 'tech' ? ft : fr; }); };
  return O;
}
