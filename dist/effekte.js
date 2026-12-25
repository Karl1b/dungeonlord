// Schlagbögen, Einschläge, Blitze und brennende Klingen. Alles landet als Dreiecke in der Liste der Klingenspuren (gfx.js, setSpuren).
import { ELEMENTFARBE } from './protokoll.js';

const TAU = 6.28319;
const ecke = (out, p, c, a, v) => out.push(p[0], p[1], p[2], c[0], c[1], c[2], a, v);
/** Viereck aus vier Ecken, je Ecke Deckkraft und Lage v (1 = heller Rand) */
function band(out, p, q, r, s, c, ap, aq, vi, va) {
  ecke(out, p, c, ap, vi); ecke(out, q, c, ap, va); ecke(out, r, c, aq, va); ecke(out, p, c, ap, vi); ecke(out, r, c, aq, va); ecke(out, s, c, aq, vi);
}
const weich = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Punkt eines Bogens: w Winkel zur Blickrichtung, r Abstand. Ebene um die Blickachse gerollt oder senkrecht gestellt. */
function lage(b, w, r) {
  let s, y, f;
  if (b.steil) { s = Math.sin(b.steil === 2 ? .22 : -.16) * Math.cos(w) * r; y = Math.sin(w) * r * .82; f = Math.cos(w) * r; }
  else { const q = Math.sin(w) * r; s = q * Math.cos(b.roll); y = q * Math.sin(b.roll); f = Math.cos(w) * r; }
  return [b.x + b.dz * s + b.dx * f, Math.max(.03, b.y + y), b.z - b.dx * s + b.dz * f];
}
/**
 * Mondsichel im Anime-Stil. Der äußere Rand liegt genau auf der Reichweite.
 * b: x, y, z, dx, dz, R Reichweite, von, bis Winkel, roll, steil, col, kraft. t: Verlauf 0 bis 1
 */
function sichel(out, b, t) {
  const kopf = weich(t / .42), ende = weich((t - .2) / .8), n = 22, w0 = b.von + (b.bis - b.von) * ende, w1 = b.von + (b.bis - b.von) * kopf, a = b.kraft * (1 - Math.max(0, t - .45) / .55);
  if (Math.abs(w1 - w0) < .02 || a <= 0) return;
  const R = b.R * (.94 + .06 * kopf);
  let alt = null;
  for (let i = 0; i <= n; i++) {
    const f = i / n, w = w0 + (w1 - w0) * f, dick = R * (b.dick ?? .42) * Math.sin(Math.PI * Math.min(1, f * .94 + .06)) ** .7 * (.35 + .65 * f), v = a * (.25 + .75 * f);
    const neu = [lage(b, w, R - dick), lage(b, w, R), lage(b, w, R - dick * .22), v];
    if (alt) {
      band(out, alt[0], alt[1], neu[1], neu[0], b.col, alt[3], neu[3], .3, 1); band(out, alt[2], alt[1], neu[1], neu[2], b.col, alt[3] * .7, neu[3] * .7, .7, 1);
      // Heller Kern am Rand
      band(out, alt[2], alt[1], neu[1], neu[2], b.kern ?? [1.4, 1.35, 1.25], alt[3] * .8, neu[3] * .8, .8, 1);
    }
    alt = neu;
  }
}
/** Stich: schmale Lanze bis zur Reichweite, dazu ein Ring an der Spitze */
function lanze(out, b, t) {
  const v = weich(t / .3), z = weich((t - .25) / .75), a = b.kraft * (1 - z), r0 = b.R * (.12 + .75 * z), r1 = b.R * v; if (r1 <= r0 || a <= 0) return;
  const p = (r, s, y) => [b.x + b.dx * r + b.dz * s, b.y + y, b.z + b.dz * r - b.dx * s];
  for (const [sx, sy] of [[1, 0], [0, 1], [.7, .7], [.7, -.7]]) {
    const w = .055 * (1 - z * .6), m = r0 + (r1 - r0) * .72;
    band(out, p(r0, 0, 0), p(m, w * sx, w * sy), p(r1, 0, 0), p(m, 0, 0), b.col, a, a, .3, 1); band(out, p(r0, 0, 0), p(m, -w * sx, -w * sy), p(r1, 0, 0), p(m, 0, 0), b.col, a, a, .3, 1);
  }
  for (let i = 0, k = null; i <= 12; i++) { const w = i / 12 * TAU, g = .05 + .16 * z, q = [p(b.R * .78, Math.cos(w) * g, Math.sin(w) * g), p(b.R * .78, Math.cos(w) * (g + .035), Math.sin(w) * (g + .035))]; if (k) band(out, k[0], k[1], q[1], q[0], b.col, a * .7, a * .7, .5, 1); k = q; }
}
/** Ring am Boden, der sich ausbreitet */
function ring(out, b, t) {
  const r = b.R * (1 - (1 - t) ** 3), d = b.R * .3 * (1 - t), a = b.kraft * (1 - t) * Math.min(1, .15 + t * 3);
  for (let i = 0, k = null; i <= 28; i++) { const w = i / 28 * TAU, s = Math.sin(w), c = Math.cos(w), q = [[b.x + s * Math.max(0, r - d), b.y, b.z + c * Math.max(0, r - d)], [b.x + s * r, b.y + (b.hoch ?? 0) * (1 - t), b.z + c * r]]; if (k) band(out, k[0], k[1], q[1], q[0], b.col, a, a, .2, 1); k = q; }
}
/** Einschlag: Zacken nach allen Seiten, zur Kamera gedreht. kam: Rechts- und Hochachse */
function stern(out, b, t, kam) {
  const a = b.kraft * (1 - t) ** 1.5, [u, o] = kam;
  for (let i = 0; i < b.n; i++) {
    const w = (i + b.dreh + .7 * Math.sin(i * 4.1 + b.saat)) / b.n * TAU, l = b.R * (.45 + .75 * ((i * 7 + b.saat) % 5) / 4) * (.35 + .65 * weich(t * 3)), k = Math.min(.045, b.R * (.02 + .032 * (1 - t))) * (.6 + .4 * Math.sin(i * 2.3)), c = Math.cos(w), s = Math.sin(w), r = b.R * .5 * weich(t * 1.4);
    const p = (e, q) => [0, 1, 2].map(j => [b.x, b.y, b.z][j] + u[j] * (c * e - s * q) + o[j] * (s * e + c * q));
    // Kern hell, Ränder laufen aus
    for (const z of [k, -k]) { ecke(out, p(r, 0), b.col, a * .2, 1); ecke(out, p(r + l * .3, 0), b.col, a, 1); ecke(out, p(r + l * .3, z), b.col, 0, 1); ecke(out, p(r + l * .3, 0), b.col, a, 1); ecke(out, p(r + l, 0), b.col, a * .3, 1); ecke(out, p(r + l * .3, z), b.col, 0, 1); }
  }
}
/** Tempolinie: schmaler Strich, der in Flugrichtung ausläuft */
function strich(out, b, t) {
  const l = b.lang ?? .7, a = 1.2 * (1 - t), w = .009 * (1 - t * .6), c = b.col ?? [1.2, 1.15, 1.05], v = t * .5, p = [b.x + b.dx * v, b.y, b.z + b.dz * v], q = [p[0] + b.dx * l, b.y, p[2] + b.dz * l], sx = b.dz * w, sz = -b.dx * w;
  for (const e of [[0, w, 0], [sx, 0, sz]]) { ecke(out, p, c, 0, 1); ecke(out, [(p[0] + q[0]) / 2 + e[0], b.y + e[1], (p[2] + q[2]) / 2 + e[2]], c, a, 1); ecke(out, q, c, a * .5, 1); ecke(out, p, c, 0, 1); ecke(out, q, c, a * .5, 1); ecke(out, [(p[0] + q[0]) / 2 - e[0], b.y - e[1], (p[2] + q[2]) / 2 - e[2]], c, a, 1); }
}
/** Druckkegel: Ringe, die sich in Stoßrichtung öffnen */
function kegel(out, b, t) {
  const c = b.col ?? [1.5, 1.4, 1.2];
  for (let k = 0; k < 3; k++) {
    const f = Math.min(1, t * 1.5) - k * .16; if (f <= 0) continue;
    const m = b.R * f, r = (.06 + .3 * f) * (1 - k * .18), a = 1.3 * (1 - t) * (1 - k * .25), g = .05 * (1 - t);
    for (let i = 0, alt = null; i <= 18; i++) { const w = i / 18 * TAU, s = Math.cos(w), h = Math.sin(w), z = 1 + .16 * Math.sin(w * 5 + k * 2), q = [0, 1].map(j => { const e = (r + g * j) * z; return [b.x + b.dx * (m - j * .06) + b.dz * s * e, Math.max(.02, b.y + h * e), b.z + b.dz * (m - j * .06) - b.dx * s * e]; }); if (alt) band(out, alt[0], alt[1], q[1], q[0], c, a, a, .4, 1); alt = q; }
  }
}
/** Lichtwand rund um eine Figur, steigt auf und verlischt nach oben */
function saeule(out, b, t) {
  const m = b.folge(); if (!m) return;
  const h = b.h * weich(t * 4), a = b.kraft * (1 - t) ** 1.3 * (.8 + .2 * Math.sin(t * 40));
  for (let i = 0; i < 16; i++) {
    const w0 = i / 16 * TAU + t * 3, w1 = w0 + TAU / 16 * .72, z = .55 + .45 * Math.abs(Math.sin(i * 2.7 + t * 9)), P = (w, y) => [m[0] + Math.sin(w) * b.r, y, m[1] + Math.cos(w) * b.r];
    band(out, P(w0, .02), P(w1, .02), P(w1, h * z), P(w0, h * z), b.col, a * .8, 0, .9, 1);
  }
}
/** Senkrechter Strahl aus dem Boden */
function strahl(out, b, t) {
  const h = b.h * weich(t * 5), a = 1.6 * (1 - t), g = .02 * (1 - t) + .004, [x, y, z] = b.p;
  for (const [u, v] of [[1, 0], [0, 1], [.7, .7]]) band(out, [x - u * g, y, z - v * g], [x + u * g, y, z + v * g], [x + u * g * .2, y + h, z + v * g * .2], [x - u * g * .2, y + h, z - v * g * .2], b.col, a, a * .2, 1, 1);
}
/** Gezackter Blitz zwischen zwei Punkten, bei jedem Bild neu geformt */
export function zacken(out, p, q, col, a, breite = .014, streu = .1, zuege = 2) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, n = Math.max(3, Math.ceil(l * 5)), sx = -d[2] / l, sz = d[0] / l;
  for (let z = 0; z < zuege; z++) for (let i = 1, k = p; i <= n; i++) {
    const f = i / n, r = i === n ? 0 : streu * Math.min(1, l) * (z ? 1.5 : 1), m = [p[0] + d[0] * f + (Math.random() - .5) * r * 2, Math.max(.03, p[1] + d[1] * f + (Math.random() - .5) * r * 1.6), p[2] + d[2] * f + (Math.random() - .5) * r * 2], b = breite * (z ? .5 : 1);
    band(out, [k[0] - sx * b, k[1], k[2] - sz * b], [k[0] + sx * b, k[1], k[2] + sz * b], [m[0] + sx * b, m[1], m[2] + sz * b], [m[0] - sx * b, m[1], m[2] - sz * b], col, a, a, 1, 1);
    band(out, [k[0], k[1] - b, k[2]], [k[0], k[1] + b, k[2]], [m[0], m[1] + b, m[2]], [m[0], m[1] - b, m[2]], col, a, a, 1, 1);
    k = m;
  }
}

/** Was gerade aufblitzt. Uhr in Millisekunden, damit es auch bei Zeitlupe weich ausklingt. */
export class Effekte {
  constructor() { this.liste = []; this.uhr = 0; }
  neu(art, dauer, b, warten = 0) { if (this.liste.length > 260) this.liste.shift(); this.liste.push({ art, dauer, t: -warten, ...b }); }
  ring(x, z, R, col, dauer = 380, kraft = 1, y = .05, hoch = 0) { this.neu(ring, dauer, { x, y, z, R, col, kraft, hoch }); }
  stern(x, y, z, R, col, n = 7, dauer = 190, kraft = 1.5) { this.neu(stern, dauer, { x, y, z, R, col, n, kraft, dreh: Math.random(), saat: Math.random() * 5 | 0 }); }
  streif(b, dauer, warten = 0) { this.neu(strich, dauer, b, warten); }
  kegel(b, dauer) { this.neu(kegel, dauer, b); }
  bogen(b, dauer, warten = 0) { this.neu(sichel, dauer, b, warten); }
  saeule(folge, r, h, col, dauer, kraft) { this.neu(saeule, dauer, { folge, r, h, col, kraft }); }
  lichtstoss(p, h, col, dauer) { this.neu(strahl, dauer, { p, h, col }); }
  blitz(p, q, col = ELEMENTFARBE[3], dauer = 220, breite = .018) { this.neu((o, b, t) => zacken(o, b.p, b.q, b.col, 1.5 * (1 - t), breite, .12, 3), dauer, { p, q, col }); }
  /** Bogen eines Hiebs. form: Zeichen aus BOGEN, wucht 0 bis 3 */
  hieb(form, u, R, A, wucht, elem, col, kraft) {
    const farbe = elem ? ELEMENTFARBE[elem] : col, kern = elem === 1 ? [1.6, 1.1, .4] : elem === 2 ? [1, 1.4, 1.6] : elem === 3 ? [1.5, 1.5, 1.7] : undefined, dauer = 210 + 45 * wucht, b = { x: u.x, z: u.z, y: u.y, dx: u.dx, dz: u.dz, R, col: farbe, kern, kraft, roll: 0 };
    A = Math.max(.7, Math.min(2.5, A));
    if (form === 'r') this.neu(sichel, dauer, { ...b, von: A, bis: -A, roll: .28 });
    else if (form === 'l') this.neu(sichel, dauer, { ...b, von: -A, bis: A, roll: .32 });
    else if (form === 'o') this.neu(sichel, dauer + 40, { ...b, von: 2.1, bis: -.25, steil: 1, dick: .5 });
    else if (form === 'u') this.neu(sichel, dauer, { ...b, von: -.35, bis: 2, steil: 2, dick: .5 });
    else if (form === 's') this.neu(lanze, dauer, b);
    else if (form === 'k') { this.neu(sichel, dauer + 90, { ...b, von: 3.3, bis: -3.1, dick: .36 }); if (wucht > 1) this.neu(sichel, dauer + 90, { ...b, y: b.y + .08, R: R * .82, von: 2.9, bis: -3.4, dick: .3, kraft: kraft * .6 }, 40); }
    else if (form === 'b') { this.ring(u.x, u.z, R, farbe, 480, kraft * 1.3, .05, .16); this.ring(u.x, u.z, R * .7, farbe, 380, kraft, .06, .24); this.neu(sichel, dauer, { ...b, von: 2.1, bis: -.3, steil: 1, dick: .5 }); }
    else if (form === 'x') { this.neu(sichel, dauer, { ...b, von: A * .8, bis: -A * .8, roll: .75 }); this.neu(sichel, dauer, { ...b, von: -A * .8, bis: A * .8, roll: -.75 }, 45); }
    else if (form === 'p') for (const k of [-1, 0, 1]) this.neu(sichel, dauer, { ...b, y: b.y + k * .045, R: R * (1 - Math.abs(k) * .06), von: A * .8, bis: -A * .8, roll: .4, dick: .12 });
  }
  /** Breite Welle, die über den Boden läuft: Klingenwelle (40) oder Erdspalter (41) */
  welle(out, x, z, dx, dz, kind, col, puls) {
    const b = { x: x - dx * .42, y: kind === 41 ? .1 : .24, z: z - dz * .42, dx, dz, R: .72, roll: kind === 41 ? 0 : .12 * Math.sin(puls * 9), von: -1, bis: 1, col, kraft: 1.5, dick: .5 };
    for (let i = 0, alt = null; i <= 14; i++) { const w = -1.05 + i / 14 * 2.1, d = b.R * .4 * Math.cos(w * 1.4), q = [lage(b, w, b.R - d), lage(b, w, b.R)]; if (kind === 41) q[1][1] += .2 * Math.abs(Math.cos(i * 1.9 + puls * 20)); if (alt) { band(out, alt[0], alt[1], q[1], q[0], col, 1.5, 1.5, .15, 1); } alt = q; }
  }
  malen(out, ms, kam) {
    this.uhr += ms;
    this.liste = this.liste.filter(e => { e.t += ms; const t = e.t / e.dauer; if (t >= 0 && t < 1) e.art(out, e, t, kam); return t < 1; });
  }
}

/**
 * Element auf der Klinge. a Griff, b Spitze in der Welt. Feuer züngelt nach oben, Eis steht als kalter Saum, Blitz kriecht um die Schneide.
 */
export function klingenElement(out, el, stark, a, b, now, id) {
  const col = ELEMENTFARBE[el], k = stark ? 1 : .55, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, sx = -d[2] / l, sz = d[0] / l, w = (stark ? .04 : .026);
  const puls = .8 + .2 * Math.sin(now / 90 + id);
  // Schein entlang der Klinge, in zwei Ebenen
  for (const [ux, uy, uz] of [[sx, 0, sz], [0, 1, 0]]) for (const s of [1, -1]) band(out, a, [a[0] + ux * w * s, a[1] + uy * w * s, a[2] + uz * w * s], [b[0] + ux * w * .4 * s, b[1] + uy * w * .4 * s, b[2] + uz * w * .4 * s], b, col, .9 * k * puls, .7 * k * puls, 1, .1);
  if (el === 1) for (let i = 0; i < (stark ? 6 : 3); i++) {
    const f = .15 + (i + .5) / (stark ? 6 : 3) * .85, h = (.035 + .05 * Math.abs(Math.sin(now / 70 + i * 2.4 + id))) * (stark ? 1.35 : .9), p = [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f], g = .017 * (stark ? 1.25 : .85), wx = Math.sin(now / 110 + i) * .014, c = i % 2 ? [1.6, .5, .08] : [1.6, .9, .25];
    // Zunge: heiße Mitte, weiche Ränder, nach oben verlöschend
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = [p[0] + wx * .4, p[1] + h * .35, p[2]], e = [p[0] + ux * g, p[1] + h * .28, p[2] + uz * g]; ecke(out, p, c, .7, 1); ecke(out, m, c, 1, 1); ecke(out, e, c, 0, 1); ecke(out, m, c, 1, 1); ecke(out, [p[0] + wx, p[1] + h, p[2]], c, 0, 1); ecke(out, e, c, 0, 1); }
  }
  else if (el === 3 && (now + id * 37) % 260 < (stark ? 210 : 110)) zacken(out, a, b, col, 1.2 * k, .006, .1, stark ? 2 : 1);
  else if (el === 2) for (let i = 0; i < (stark ? 5 : 3); i++) { const f = .25 + i / (stark ? 5 : 3) * .75, p = [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f], s = i % 2 ? 1 : -1, g = .045 * (stark ? 1.2 : .8); band(out, p, [p[0] + d[0] / l * .03, p[1] + d[1] / l * .03, p[2] + d[2] / l * .03], [p[0] + sx * g * s, p[1] + .015, p[2] + sz * g * s], p, [.7, 1.2, 1.6], 1, .6, 1, 1); }
}
