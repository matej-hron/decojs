// Had na počítači: krátí zastávku, ale jen dokud držíš hloubku. Řídí se šipkami nebo ťukáním na kraje displeje.
const W = 21, H = 9, C = 9;
export class Had {
  constructor(cv) { this.cv = cv; cv.width = W * C * 2; cv.height = H * C * 2; this.x = cv.getContext('2d'); this.on = false; }
  start() { this.on = true; this.b = [[6, 4], [5, 4], [4, 4]]; this.v = [1, 0]; this.q = []; this.t = 0; this.sk = 0; this.mrtvy = 0; this.zradlo(); this.kresli(); }
  zradlo() { do this.f = [Math.random() * W | 0, Math.random() * H | 0]; while (this.b.some(p => p[0] === this.f[0] && p[1] === this.f[1])); }
  smer(x, y) { const l = this.q.at(-1) ?? this.v; if (this.on && this.q.length < 3 && (x !== -l[0] || y !== -l[1]) && (x !== l[0] || y !== l[1])) this.q.push([x, y]); }
  // zatočení z pohledu hada: k = 1 doprava, −1 doleva
  zatoc(k) { const [x, y] = this.q.at(-1) ?? this.v; this.smer(-y * k, x * k); }
  // vrací 'jidlo' nebo 'konec'
  step(dt) {
    if (!this.on) return; if (this.mrtvy > 0) { if ((this.mrtvy -= dt) <= 0) { const s = this.sk; this.start(); this.minule = s; } return; }
    if ((this.t += dt) < Math.max(.11, .21 - this.sk * .005)) return; this.t = 0; if (this.q.length) this.v = this.q.shift();
    const h = [(this.b[0][0] + this.v[0] + W) % W, (this.b[0][1] + this.v[1] + H) % H], ji = h[0] === this.f[0] && h[1] === this.f[1]; if (!ji) this.b.pop();
    if (this.b.some(p => p[0] === h[0] && p[1] === h[1])) { this.mrtvy = 1.2; this.kresli(); return 'konec'; }
    this.b.unshift(h); if (ji) { this.sk++; this.zradlo(); } this.kresli(); return ji ? 'jidlo' : undefined;
  }
  kresli() {
    const x = this.x, k = C * 2; x.fillStyle = '#c9d8c4'; x.fillRect(0, 0, this.cv.width, this.cv.height); x.fillStyle = '#0a1e20';
    this.b.forEach(([a, b], i) => x.fillRect(a * k + 1, b * k + 1, k - 2, k - 2)); const [a, b] = this.b[0]; x.fillStyle = '#c9d8c4'; x.fillRect(a * k + 6, b * k + 6, 5, 5);
    x.fillStyle = '#b02a06'; x.beginPath(); x.arc((this.f[0] + .5) * k, (this.f[1] + .5) * k, k * .42, 0, 7); x.fill();
    if (this.mrtvy > 0) { x.fillStyle = '#0a1e20'; x.font = '700 40px "Saira Condensed",sans-serif'; x.textAlign = 'center'; x.fillText(`Kousl se: ${this.sk}`, this.cv.width / 2, this.cv.height / 2 + 14); }
  }
}
