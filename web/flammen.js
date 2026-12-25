// Feuer, Rauch, Frost, Schatten, Bodenzeichen und Trümmer. Gerechnet in Sekunden und Feldern, gezeichnet in gfx.js (setSchwaden, setMale).
export const ART = { FLAMME: 0, RAUCH: 1, FROST: 2, STAUB: 3, SCHATTEN: 4, GLUT: 5, BLUT: 6, SCHLEIM: 7 };
export const MAL = { RISS: 0, RUNEN: 1, BRAND: 2, SCHLEIM: 3, FROST: 4, DRUCK: 5, SPALT: 6 };
const TAU = 6.28319, zuf = (a = 1) => (Math.random() - .5) * 2 * a, HOECHST = 1500;
// Auftrieb, Bremsung, Verwirbelung, Wachstum je Sekunde
const STOFF = [
  [3.4, 2.1, 3.2, .1], [.55, 1.5, 1.1, .34], [-.12, 1.9, .5, .3], [-.35, 2.6, .5, .36], [.35, 1.8, 2.2, .1], [.5, .9, 3.4, 0], [-.5, 3, .4, .32], [-3.4, .5, 0, 0],
];

export class Schwaden {
  constructor() { this.liste = []; this.male = []; this.brocken = []; this.zeit = 0; }
  leer() { this.liste = []; this.male = []; this.brocken = []; }
  /** Ein Teilchen. w: Hitze einer Flamme oder Dichte einer Wolke, 0 bis 1 */
  neu(art, x, y, z, vx, vy, vz, s, d, w = 1) {
    if (this.liste.length < HOECHST) this.liste.push({ art, x, y, z, vx, vy, vz, s, d, t: 0, w, k: Math.random() * 64 });
  }
  /** Flammenstoß: n Zungen, v Tempo nach außen, Richtung dx, dz */
  feuer(x, y, z, n, { v = .5, s = .11, streu = .06, dx = 0, dz = 0, hoch = .3, d = .55, rauch = .25 } = {}) {
    for (let i = 0; i < n; i++) {
      const w = Math.random() * TAU, q = v * (.25 + .75 * Math.random());
      this.neu(ART.FLAMME, x + zuf(streu), y + zuf(streu * .6), z + zuf(streu), Math.sin(w) * q + dx, hoch * Math.random() + zuf(.1), Math.cos(w) * q + dz, s * (.6 + .8 * Math.random()), d * (.6 + .8 * Math.random()), .75 + .25 * Math.random());
      if (Math.random() < rauch) this.neu(ART.RAUCH, x + zuf(streu), y + .1, z + zuf(streu), Math.sin(w) * q * .5 + dx * .5, .3 + Math.random() * .3, Math.cos(w) * q * .5 + dz * .5, s * 1.1, 1.1 + Math.random() * .9, .8);
    }
  }
  wolke(art, x, y, z, n, { v = .5, s = .12, streu = .08, dx = 0, dz = 0, hoch = .15, d = 1.1, w = .7 } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (.3 + .7 * Math.random()); this.neu(art, x + zuf(streu), Math.max(.03, y + zuf(streu * .5)), z + zuf(streu), Math.sin(a) * q + dx * Math.random(), hoch * Math.random(), Math.cos(a) * q + dz * Math.random(), s * (.6 + .8 * Math.random()), d * (.6 + .8 * Math.random()), w); }
  }
  /** Ring aus Wolken, der flach über den Boden rollt */
  walze(art, x, z, r, v, n, s = .16, d = .9, w = .7) {
    for (let i = 0; i < n; i++) { const a = (i + Math.random()) / n * TAU, q = v * (.85 + .3 * Math.random()); this.neu(art, x + Math.sin(a) * r, .06, z + Math.cos(a) * r, Math.sin(a) * q, .12 + Math.random() * .2, Math.cos(a) * q, s * (.7 + .6 * Math.random()), d * (.7 + .6 * Math.random()), w); }
  }
  glut(x, y, z, n, v = 1.4, dx = 0, dz = 0) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * Math.random(); this.neu(ART.GLUT, x, y, z, Math.sin(a) * q + dx * Math.random(), .4 + v * .8 * Math.random(), Math.cos(a) * q + dz * Math.random(), .012 + .014 * Math.random(), .5 + .9 * Math.random()); }
  }
  /** Dauerfeuer: brennt ms lang an einer Stelle und wird dabei kleiner. folge liefert [x, y, z] oder null */
  herd(x, y, z, r, dauer, folge) { this.brocken.push({ herd: 1, x, y, z, r, d: dauer, t: 0, folge, art: null, k: Math.random() * 9 }); }
  /** Zeichen am Boden. dauer in Sekunden, auf: Zeit bis zur vollen Größe */
  mal(art, x, z, r, dauer, col = [1, .5, .1], { auf = .18, dreh = Math.random() * TAU, folge = null, wind = 0, y = .018, kraft = 1 } = {}) {
    if (this.male.length > 90) this.male.shift();
    this.male.push({ art, x, z, r, d: dauer, t: 0, col, auf, dreh, folge, wind, y, kraft, k: Math.random() * 40 });
  }
  /** Platten brechen im Ring aus dem Boden, stehen schräg und sinken zurück */
  schollen(x, z, r, n, { s = 1, dauer = 1.5, warten = 0, dreh = Math.random() * TAU, frei = () => true, art = 'scholle' } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dreh + (i + zuf(.25)) / n * TAU, q = r * (.88 + .24 * Math.random()), px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q;
      if (frei(px, pz) && this.brocken.length < 150) this.brocken.push({ art: art + (1 + Math.random() * 3 | 0), x: px, z: pz, y: -.3, dx: Math.sin(a + zuf(.3)), dz: Math.cos(a + zuf(.3)), s: s * (.7 + .6 * Math.random()), d: dauer * (.8 + .4 * Math.random()), t: -warten, steht: 1 });
    }
  }
  /** Brocken fliegen, drehen sich, prallen ab und bleiben kurz liegen */
  steine(x, y, z, n, v = 1.8, { dx = 0, dz = 0, s = 1, art = 'brocken', hoch = 2.2, d = 1.5 } = {}) {
    for (let i = 0; i < n && this.brocken.length < 170; i++) {
      const a = Math.random() * TAU, q = v * (.3 + .7 * Math.random());
      this.brocken.push({ art: art + (1 + Math.random() * 3 | 0), x, y, z, vx: Math.sin(a) * q + dx, vy: hoch * (.4 + .6 * Math.random()), vz: Math.cos(a) * q + dz, dx: Math.sin(a), dz: Math.cos(a), s: s * (.45 + .8 * Math.random()), d: d * (.7 + .5 * Math.random()), t: 0, w: Math.random() * TAU, vw: zuf(16) });
    }
  }
  /** Kristalle wachsen aus dem Boden, das Eis springt am Ende */
  kristalle(x, z, r, n, { s = 1, dauer = 2, frei = () => true } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, q = r * Math.sqrt(Math.random()), px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q;
      if (frei(px, pz) && this.brocken.length < 170) this.brocken.push({ art: 'zapfen' + (1 + Math.random() * 3 | 0), x: px, z: pz, y: 0, dx: Math.sin(a), dz: Math.cos(a), s: s * (.5 + .8 * Math.random()) * (1.15 - .5 * q / r), d: dauer * (.75 + .4 * Math.random()), t: -q / r * .22, waechst: 1 });
    }
  }
  /** dt in Sekunden. boden(x, z): begehbar */
  schritt(dt, boden) {
    this.zeit += dt; const T = this.zeit, neu = [];
    if (!(dt > 0)) return;
    this.liste = this.liste.filter(p => {
      p.t += dt; if (p.t >= p.d) return false;
      const [auf, br, wirbel, wuchs] = STOFF[p.art], f = p.t / p.d, heiss = p.art === 0 ? p.w * (1 - f) : 1, b = Math.exp(-br * dt);
      // Wirbel aus drei überlagerten Wellen, quellenfrei genug, damit Zungen sich einrollen statt zu zittern
      const wx = Math.sin(p.y * 9 + T * 5 + p.k) + Math.cos(p.z * 7 - T * 3), wz = Math.cos(p.y * 8 - T * 4 + p.k * 2) + Math.sin(p.x * 7 + T * 3.4);
      p.vx = p.vx * b + wx * wirbel * dt * .5; p.vz = p.vz * b + wz * wirbel * dt * .5; p.vy = p.vy * b + auf * heiss * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += wuchs * dt * (p.art ? 1 : .6);
      if (p.y < .03) { p.y = .03; p.vy = Math.abs(p.vy) * .25; p.vx *= p.art === 7 ? .2 : .9; p.vz *= p.art === 7 ? .2 : .9; }
      if (!boden(p.x, p.z)) { p.x -= p.vx * dt; p.z -= p.vz * dt; p.vx *= -.3; p.vz *= -.3; }
      // Abgekühlte Flamme wird zu Rauch
      if (p.art === 0 && f > .7 && !p.rauch && Math.random() < dt * 2.2) { p.rauch = 1; neu.push(p); }
      return true;
    });
    for (const p of neu) this.neu(ART.RAUCH, p.x, p.y, p.z, p.vx * .6, p.vy * .7, p.vz * .6, p.s * .8, .9 + Math.random() * .7, .6);
    this.male = this.male.filter(m => { m.t += dt; if (m.folge) { const q = m.folge(); if (q) { m.x = q[0]; m.z = q[1]; } } m.dreh += m.wind * dt; return m.t < m.d; });
    this.brocken = this.brocken.filter(p => {
      p.t += dt; if (p.t >= p.d) { if (p.waechst) this.wolke(ART.FROST, p.x, .08, p.z, 1, { v: .1, s: .06, d: .5, w: .5 }); return false; }
      if (p.herd) {
        const q = p.folge ? p.folge() : null; if (p.folge && !q) return false; if (q) [p.x, p.y, p.z] = q;
        const r = p.r * Math.min(1, p.t * 6) * (1 - (p.t / p.d) ** 3);
        p.k += dt * 34 * (.5 + r * 2.5);
        while (p.k > 1) { p.k--; const a = Math.random() * TAU, e = r * Math.sqrt(Math.random()); this.neu(ART.FLAMME, p.x + Math.sin(a) * e, p.y + Math.random() * .04, p.z + Math.cos(a) * e, 0, .15 + Math.random() * .25, 0, (.05 + r * .16) * (.6 + .8 * Math.random()), .32 + .35 * Math.random(), .85); if (Math.random() < .07) this.glut(p.x, p.y + .1, p.z, 1, .3); }
      } else if (p.vw !== undefined) {
        p.vy -= 7.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.vw * dt;
        if (p.y < .02) { p.y = .02; if (p.vy < -1) this.neu(ART.STAUB, p.x, .04, p.z, 0, .1, 0, .05, .5, .5); p.vy *= -.32; p.vx *= .55; p.vz *= .55; p.vw *= .4; }
        if (!boden(p.x, p.z)) { p.x -= p.vx * dt; p.z -= p.vz * dt; p.vx *= -.45; p.vz *= -.45; }
      }
      return true;
    });
  }
  /** Instanzen für die Zeichenlisten. drehen(w, a): Zeile für eine freie Drehung oder -1 */
  trage(L, drehen, eye) {
    for (const p of this.brocken) {
      if (p.herd || p.t < 0 || Math.hypot(p.x - eye[0], p.y + .1 - eye[1], p.z - eye[2]) < .62) continue;
      const f = p.t / p.d, aus = Math.min(1, (1 - f) * 5);
      if (p.steht) { const e = Math.min(1, p.t / .09), nach = Math.exp(-p.t * 9) * Math.sin(p.t * 40) * .02; L[p.art].push(p.x, p.z, p.dx, p.dz, -.34 * (1 - e * (2 - e)) - .3 * (1 - aus) + nach, p.s, 0, 0); }
      else if (p.waechst) { const e = Math.min(1, p.t / .16), ueber = 1 + .18 * Math.sin(Math.min(1, p.t / .3) * Math.PI); L[p.art].push(p.x, p.z, p.dx, p.dz, -.12 * (1 - e), p.s * (.2 + .8 * e) * ueber * (.3 + .7 * aus), 0, 0); }
      else { const row = drehen(p.w); L[p.art].push(p.x, p.z, p.dx, p.dz, p.y, p.s * aus, row < 0 ? 0 : 100 + row, 0); }
    }
  }
  /** Von hinten nach vorn, zwölf Zahlen je Teilchen */
  schreibe(eye) {
    const q = this.liste; for (const p of q) p.e = (p.x - eye[0]) ** 2 + (p.y - eye[1]) ** 2 + (p.z - eye[2]) ** 2;
    q.sort((a, b) => b.e - a.e);
    const o = new Float32Array(q.length * 12);
    q.forEach((p, i) => { const f = p.t / p.d; o.set([p.x, p.y, p.z, p.s, p.art, f, p.k, p.w, p.vx, p.vy, p.vz, 0], i * 12); });
    return o;
  }
  schreibeMale() {
    const o = new Float32Array(this.male.length * 12);
    this.male.forEach((m, i) => { const e = Math.min(1, m.t / m.auf), f = Math.min(1, (m.d - m.t) / Math.min(1.2, m.d * .5)); o.set([m.x, m.z, m.r, m.dreh, m.art, e * (2 - e), m.k, f * m.kraft, ...m.col, m.y], i * 12); });
    return o;
  }
}
