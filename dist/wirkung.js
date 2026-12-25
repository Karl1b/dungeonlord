// Was Treffer, Zauber, Fallen und Todesstöße anrichten. Reine Darstellung: Hier wird nichts entschieden, nur gezeigt.
import { ART, MAL } from './flammen.js';
import { ELEMENTFARBE } from './protokoll.js';

const TAU = 6.28319, FEUER = ELEMENTFARBE[1], EIS = ELEMENTFARBE[2], STROM = ELEMENTFARBE[3];
const TIEFE = [1.5, .42, .06], VIOLETT = [.95, .3, 1.7], SILBER = [1.25, 1.35, 1.6], GOLD = [1.9, 1.45, .65], SEGEN = [.35, 1.35, .6];

/**
 * w: Schwaden dunst, Effekte eff, blitz(x, z, r, farbe, ms), burst, stain, frei(x, z) begehbar, wucht(x, z, k, dx, dz) Kameraruck,
 * druck(x, y, z, r, k, ms) Bildverzerrung, hitze(x, y, z, r, k, ms), halt(x, z, ms) Trefferstopp
 */
export function wirkungen(w) {
  const { dunst: D, eff, blitz, burst, stain, frei, wucht, druck, hitze, halt } = w;
  const offen = { frei };
  /** Ein Körper oder eine Waffe schlägt in den Boden */
  const krater = (x, z, k = 1, col = TIEFE) => {
    // In der Nahaufnahme eines Todesstoßes bleiben die Platten klein, sonst verdecken sie das Paar
    const film = w.film(), g = film ? .5 : 1;
    D.mal(MAL.RISS, x, z, .75 * k, 6 + 3 * k, col, { auf: .12 });
    D.schollen(x, z, .34 * k, 5 + 3 * k | 0, { s: .8 * k * g, ...offen }); if (k > 1) D.schollen(x, z, .62 * k, 7 + 3 * k | 0, { s: .62 * k * g, warten: .06, ...offen });
    D.steine(x, .08, z, 6 + 7 * k | 0, 1.1 + .7 * k, { s: (.9 + .3 * k) * (film ? .62 : 1), hoch: 1.8 + .7 * k });
    if (film) D.walze(ART.STAUB, x, z, .3, 1.9 * k, 7 + 4 * k | 0, .07 + .02 * k, .6, .4); else D.walze(ART.STAUB, x, z, .15, 1.5 * k, 12 + 8 * k | 0, .12 + .05 * k, 1.1);
    eff.ring(x, z, 1.15 * k, [1.2, 1, .75], film ? 260 : 420, film ? .35 : 1.1, .05, film ? .02 : .14 * k); druck(x, .1, z, 1.5 * k, .05 + .025 * k, 380);
  };
  /** Explosion einer Feuerkugel mit Flammen, die auf dem Boden weiterbrennen */
  const feuerball = (x, z, k = 1, dx = 0, dz = 0) => {
    D.feuer(x, .28, z, 26 * k | 0, { v: 1.9 * k, s: .15 * k, hoch: 1.1, d: .6, rauch: .5, dx: dx * .6, dz: dz * .6 }); D.feuer(x, .2, z, 8, { v: .5, s: .24 * k, hoch: .5, d: .4, rauch: 0 });
    D.walze(ART.FLAMME, x, z, .12, 2.1 * k, 18 * k | 0, .1, .5, .85); D.wolke(ART.RAUCH, x, .4, z, 9 * k | 0, { v: .7, s: .18 * k, hoch: .9, d: 1.7, w: .85 });
    D.glut(x, .3, z, 30 * k | 0, 2.6); D.steine(x, .1, z, 5 * k | 0, 1.4, { s: .7 });
    D.mal(MAL.BRAND, x, z, .75 * k, 9, [1.3, .4, .06], { auf: .2 });
    for (let i = 0; i < 3 + 3 * k; i++) { const a = Math.random() * TAU, q = (.2 + Math.random() * .55) * k, px = x + Math.sin(a) * q + dx * .25, pz = z + Math.cos(a) * q + dz * .25; if (frei(px, pz)) D.herd(px, .02, pz, .1 + .12 * Math.random(), 1.1 + Math.random() * 1.6); }
    eff.stern(x, .3, z, .75 * k, [2, 1.3, .5], 11, 240, 1.8); druck(x, .3, z, 1.6 * k, .07 * k, 360); hitze(x, .45, z, .6 * k, .006, 1500); blitz(x, z, 4.2 * k, [2.6, 1.05, .28], 420); wucht(x, z, .13 * k);
  };
  const frostschlag = (x, z, k = 1) => {
    D.kristalle(x, z, .75 * k, 13 * k | 0, { s: 1.05 * k, dauer: 2.2, ...offen }); D.mal(MAL.FROST, x, z, 1.15 * k, 5.5, EIS, { auf: .3 });
    D.walze(ART.FROST, x, z, .1, 1.1 * k, 20 * k | 0, .2, 1.9, .75); D.wolke(ART.FROST, x, .12, z, 9 * k | 0, { v: .3, s: .26, hoch: .1, d: 2.6, w: .6 });
    burst('splitter', x, .12, z, 20 * k | 0, .06); eff.ring(x, z, 1.2 * k, EIS, 460, 1.4, .04, .16); druck(x, .1, z, 1.3 * k, .04, 380); blitz(x, z, 2.9 * k, [.4, .95, 1.6], 460);
  };
  /** Blitz mit Verästelungen und Brandspur */
  const entladung = (p, q, k = 1) => {
    eff.blitz(p, q, STROM, 260, .028 * k); eff.blitz(p, q, [1.9, 1.95, 2.1], 130, .012 * k); eff.blitz(p, q, [.7, .55, 1.7], 380, .012 * k);
    const n = 3 + 2 * k | 0; for (let i = 0; i < n; i++) { const f = .15 + .75 * Math.random(), m = [0, 1, 2].map(j => p[j] + (q[j] - p[j]) * f), a = Math.random() * TAU, r = .18 + .3 * Math.random(); eff.blitz(m, [m[0] + Math.sin(a) * r, Math.max(.02, m[1] - .1 - Math.random() * .3), m[2] + Math.cos(a) * r], STROM, 170, .007); }
    D.glut(...q, 9 * k | 0, 1.7); D.wolke(ART.RAUCH, ...q, 2, { v: .15, s: .09, hoch: .4, d: .9, w: .5 });
    eff.stern(...q, .32 * k, STROM, 9, 200, 1.7); blitz(q[0], q[2], 2.5 * k, [1.1, 1.05, 2], 190);
  };
  const blutstoss = (x, y, z, n, dx, dz, k = 1) => {
    burst('blut', x, y, z, n * 2, .05 + .03 * k, dx, dz); burst('blut', x, y, z, n * .7 | 0, .055 * k);
    D.wolke(ART.BLUT, x, y, z, 3 + n * .12 | 0, { v: .35 * k, s: .08 + .04 * k, dx: dx * 1.4 * k, dz: dz * 1.4 * k, hoch: .3, d: .6, w: .75 });
  };
  const tempo = (x, z, dx, dz, n, lang = 1.2, breit = .28, col) => { for (let i = 0; i < n; i++) { const s = (Math.random() - .5) * 2 * breit, v = Math.random() * .6; eff.streif({ x: x + dz * s + dx * v, y: .08 + Math.random() * .5, z: z - dx * s + dz * v, dx, dz, lang: lang * (.5 + .7 * Math.random()), col }, 170 + Math.random() * 130, Math.random() * 70); } };

  return {
    krater, feuerball, frostschlag, entladung, blutstoss, tempo,
    /** Feuerstoß verlässt die Hand */
    zuenden(x, y, z, dx, dz) { D.feuer(x, y, z, 9, { v: .35, s: .1, dx: dx * 1.6, dz: dz * 1.6, d: .32, rauch: .2 }); D.glut(x, y, z, 8, 1, dx * 1.5, dz * 1.5); hitze(x, y, z, .35, .005, 260); },
    /** Schweif eines brennenden Geschosses, je Bild. f: Bilddauer bezogen auf 60 je Sekunde */
    flug(x, z, ux, uz, gross, f) {
      const n = (gross ? 2.6 : 1.5) * f;
      for (let i = Math.random(); i < n; i++) { const q = Math.random() * .22; D.neu(ART.FLAMME, x - ux * q + (Math.random() - .5) * .07, .3 + (Math.random() - .5) * .08, z - uz * q + (Math.random() - .5) * .07, ux * 1.1, .12, uz * 1.1, gross ? .13 : .085, gross ? .5 : .34, .95); }
      if (Math.random() < (gross ? .7 : .22) * f) D.neu(ART.RAUCH, x - ux * .3, .33, z - uz * .3, ux * .3, .22, uz * .3, gross ? .15 : .08, gross ? 1.8 : .8, .8);
      if (Math.random() < .5 * f) D.glut(x - ux * .1, .3, z - uz * .1, 1, .7, ux, uz);
    },
    /** Dunkler Segen. orte: je Empfänger [folge, lord] */
    segen(orte) {
      orte.forEach(([folge, lord], i) => {
        const p = folge(); if (!p) return; const [x, z] = p, r = lord ? 1.15 : .5;
        D.mal(MAL.RUNEN, x, z, r, 4.6, SEGEN, { auf: .45, folge, wind: lord ? .5 : -.9, y: .03 + i * .0006, kraft: 1.15 }); if (lord) D.mal(MAL.DRUCK, x, z, 5, .8, SEGEN, { auf: .7 });
        eff.saeule(folge, lord ? .5 : .24, lord ? 1.15 : .7, SEGEN, 2600, lord ? 1 : .75); eff.saeule(folge, lord ? .85 : .36, .3, [.5, .2, .95], 1500, .8);
        for (let k = 0; k < (lord ? 16 : 6); k++) { const a = k / (lord ? 16 : 6) * TAU; D.neu(ART.SCHATTEN, x + Math.sin(a) * r * .9, .06, z + Math.cos(a) * r * .9, Math.cos(a) * .7 - Math.sin(a) * .4, .35, -Math.sin(a) * .7 - Math.cos(a) * .4, .11, 1.3, .85); }
        blitz(x, z, lord ? 5 : 1.8, [.35, 1.35, .6], lord ? 900 : 700);
      });
    },
    schockwelle(x, z) {
      D.mal(MAL.RISS, x, z, 2.7, 8, TIEFE, { auf: .3, kraft: 1.2 }); [.55, 1.05, 1.6, 2.15].forEach((r, i) => D.schollen(x, z, r, 7 + i * 4, { s: 1.15 - i * .12, warten: i * .065, dauer: 1.7, ...offen }));
      D.walze(ART.STAUB, x, z, .25, 4.4, 34, .24, 1.2, .85); D.walze(ART.STAUB, x, z, .2, 2.4, 20, .2, 1.5, .7); D.steine(x, .1, z, 26, 2.6, { s: 1.3, hoch: 3 });
      eff.ring(x, z, 2.7, [1.7, 1.1, .6], 520, 1.7, .05, .3); eff.ring(x, z, 2.2, [1.3, .8, .4], 700, 1, .05, .12); eff.saeule(() => [x, z], .4, .9, [1.6, .8, .3], 380, 1);
      druck(x, .2, z, 3.6, .14, 620); blitz(x, z, 6, [2.2, 1.1, .4], 600); wucht(x, z, .3); halt(x, z, 90);
    },
    /** Waffenkunst im Augenblick des Schlags. art: Schwert, Großschwert, Streitkolben, Speer, Dolche */
    kunst(art, x, z, dx, dz, R) {
      const vx = x + dx * R * .7, vz = z + dz * R * .7;
      if (art === 0) { for (let i = 0; i < 4; i++) eff.bogen({ x, y: .2 + i * .07, z, dx, dz, R: R * (1.15 - i * .1), roll: .12 * (i % 2 ? -1 : 1), von: 3.1, bis: -3.2, col: i % 2 ? [.7, .85, 1.5] : SILBER, kern: [1.8, 1.9, 2.1], dick: .3, kraft: 1.5 - i * .2 }, 330 + i * 60, i * 45); D.wolke(ART.FROST, x, .1, z, 9, { v: 1.4, s: .1, d: .6, w: .4 }); tempo(x, z, dx, dz, 9, 1, .5, [1.1, 1.25, 1.6]); druck(x, .3, z, 1.8, .06, 340); }
      else if (art === 1) { krater(vx, vz, 1.45); D.mal(MAL.SPALT, x + dx * 1.3, z + dz * 1.3, 1.1, 8, TIEFE, { auf: .16, dreh: Math.atan2(dx, dz), kraft: 1.2 }); D.steine(vx, .1, vz, 16, 1.8, { dx: dx * 1.8, dz: dz * 1.8, s: 1.6, hoch: 3 }); }
      else if (art === 2) { krater(vx, vz, 1.6, [.7, .7, 1.8]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + Math.random(), r = .4 + Math.random() * 1.1, px = vx + Math.sin(a) * r, pz = vz + Math.cos(a) * r; entladung([px + (Math.random() - .5) * .5, 1.5, pz + (Math.random() - .5) * .5], [px, .03, pz], .8); D.mal(MAL.BRAND, px, pz, .22, 5, [.7, .7, 1.8]); } entladung([vx, 1.9, vz], [vx, .05, vz], 1.8); druck(vx, .2, vz, 2.6, .11, 460); blitz(vx, vz, 5.5, [1.4, 1.35, 2.6], 420); }
      else if (art === 3) { tempo(x - dx * .4, z - dz * .4, dx, dz, 26, 2.1, .4, [1.5, 1.4, 1.2]); for (let i = 0; i < 12; i++) { const q = i * .14, s = i % 2 ? 1 : -1; D.neu(ART.STAUB, x + dx * q, .06, z + dz * q, dz * s * 1.1 + dx * .6, .25, -dx * s * 1.1 + dz * .6, .13, .9, .8); } eff.kegel({ x, y: .3, z, dx, dz, R: R * 1.2 }, 300); D.mal(MAL.SPALT, x + dx * .9, z + dz * .9, .85, 4, [.5, .3, .1], { auf: .1, dreh: Math.atan2(dx, dz) }); druck(vx, .3, vz, 1.5, .08, 300); }
      else { for (let i = 0; i < 3; i++) { eff.bogen({ x, y: .16 + i * .13, z, dx, dz, R: R * (.75 + i * .15), roll: .4 - i * .4, von: 3.2, bis: -3.2, col: VIOLETT, kern: [.5, .1, .9], dick: .34, kraft: 1.4 }, 420, i * 90); eff.bogen({ x, y: .22 + i * .12, z, dx: -dx, dz: -dz, R: R * (.7 + i * .15), roll: -.4 + i * .3, von: -3.2, bis: 3.2, col: [.5, .18, 1.2], dick: .22, kraft: 1.1 }, 420, 45 + i * 90); } D.walze(ART.SCHATTEN, x, z, .15, 1.6, 22, .17, 1.2, .95); D.mal(MAL.RUNEN, x, z, .9, 1.3, VIOLETT, { auf: .15, wind: 5 }); druck(x, .3, z, 1.5, .05, 380); }
      wucht(x, z, [.1, .26, .3, .12, .1][art], dx, dz); halt(x, z, [50, 100, 110, 60, 40][art]);
    },
    /** Schatten hinter dem Tänzer, je Bild */
    schatten(x, z, f) { for (let i = Math.random(); i < 2.4 * f; i++) { const a = Math.random() * TAU; D.neu(ART.SCHATTEN, x + Math.sin(a) * .2, .08 + Math.random() * .4, z + Math.cos(a) * .2, Math.cos(a) * 1.3, .15, -Math.sin(a) * 1.3, .1, .8, .9); } },
    /** Erdspalter läuft: Der Boden reißt hinter der Welle auf */
    spalte(x, z, dx, dz) {
      D.mal(MAL.SPALT, x, z, .42, 7, TIEFE, { auf: .07, dreh: Math.atan2(dx, dz), kraft: 1.1 });
      for (const s of [-1, 1]) { const px = x + dz * s * .2, pz = z - dx * s * .2; if (frei(px, pz)) D.brocken.push({ art: 'scholle' + (1 + Math.random() * 3 | 0), x: px, z: pz, y: 0, dx: dz * s + dx * .4, dz: -dx * s + dz * .4, s: .7 + .35 * Math.random(), d: 1.3 + Math.random() * .5, t: 0, steht: 1 }); }
      D.steine(x, .06, z, 3, .9, { dx: dx * 1.1, dz: dz * 1.1, s: 1.1, hoch: 2.4 }); D.wolke(ART.STAUB, x, .08, z, 4, { v: .7, s: .14, hoch: .5, d: 1.1 });
    },
    mondsichel(x, z, dx, dz, f) { if (Math.random() < .8 * f) D.neu(ART.FROST, x + dz * (Math.random() - .5) * 1.2, .1, z - dx * (Math.random() - .5) * 1.2, dx * .7, .2, dz * .7, .09, .5, .45); if (Math.random() < .3 * f) eff.streif({ x: x + dz * (Math.random() - .5), y: .1 + Math.random() * .3, z: z - dx * (Math.random() - .5), dx: -dx, dz: -dz, lang: .8, col: [.9, 1.1, 1.6] }, 160); },

    // ---- Fallen ----
    stacheln(x, z, getroffen) {
      D.steine(x, .05, z, 7, .9, { s: .7 }); D.wolke(ART.STAUB, x, .08, z, 8, { v: .8, s: .11, hoch: .5, d: .8 }); for (const [a, b] of [[-.24, -.24], [.24, -.24], [0, 0], [-.24, .24], [.24, .24]]) eff.lichtstoss([x + a, .05, z + b], .75, [1.5, 1.45, 1.3], 170); eff.ring(x, z, .55, [1.1, 1, .9], 220, 1);
      if (getroffen) { for (const [a, b] of [[-.12, 0], [.1, .1], [.05, -.14]]) blutstoss(x + a, .3, z + b, 12, 0, 0, 1.1); for (let i = 0; i < 4; i++) stain(x, z, .5 + Math.random() * .5); halt(x, z, 60); } wucht(x, z, .07);
    },
    flammenwand(x, z) {
      for (let i = 0; i < 9; i++) { const a = i % 3 - 1, b = (i / 3 | 0) - 1, px = x + a * .55, pz = z + b * .55; if (!frei(px, pz)) continue; D.feuer(px, .06, pz, 6, { v: .35, s: .17, hoch: 2.4, streu: .16, d: .75, rauch: .35 }); D.herd(px + (Math.random() - .5) * .3, .02, pz + (Math.random() - .5) * .3, .16 + .1 * Math.random(), 1.5 + Math.random() * 1.3); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; D.neu(ART.FLAMME, x + Math.sin(a) * .35, .05, z + Math.cos(a) * .35, Math.cos(a) * 1.6 + Math.sin(a) * .6, 1.4 + Math.random() * 1.2, -Math.sin(a) * 1.6 + Math.cos(a) * .6, .17, .8, 1); }
      D.glut(x, .1, z, 30, 1.8); D.mal(MAL.BRAND, x, z, 1.25, 8, [1.5, .5, .08]); hitze(x, .5, z, 1, .008, 2200); druck(x, .1, z, 1.6, .05, 360); eff.ring(x, z, 1.4, FEUER, 420, 1.4, .05, .4); blitz(x, z, 4.6, [2.4, .95, .25], 900); wucht(x, z, .1);
    },
    leim(x, z) {
      D.mal(MAL.SCHLEIM, x, z, 1.15, 7.5, [.42, .62, .13], { auf: .22 }); for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, v = .5 + 1.5 * Math.random(); D.neu(ART.SCHLEIM, x, .1, z, Math.sin(a) * v, 1.3 + Math.random() * 1.5, Math.cos(a) * v, .022 + .03 * Math.random(), .9 + .5 * Math.random(), 1); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.random(); D.mal(MAL.SCHLEIM, x + Math.sin(a) * .95, z + Math.cos(a) * .95, .14 + .14 * Math.random(), 6, [.42, .62, .13], { auf: .1 }); } burst('schleim', x, .15, z, 26, .06); eff.ring(x, z, .9, [.5, .9, .2], 300, .9, .05, .22); druck(x, .1, z, .9, .03, 260);
    },
    drache(x, z, dx, dz) {
      for (let i = 0; i < 22; i++) { const s = (Math.random() - .5) * .8, v = 1.4 + Math.random() * 2.6; D.neu(ART.FLAMME, x, .42 + (Math.random() - .5) * .08, z, dx * v + dz * s, (Math.random() - .4) * .4, dz * v - dx * s, .1 + .05 * Math.random(), .5, 1); }
      D.wolke(ART.RAUCH, x, .5, z, 6, { v: .3, s: .13, dx, dz, hoch: .6, d: 1.6 }); D.glut(x, .42, z, 16, 1.4, dx * 3, dz * 3); eff.stern(x, .42, z, .5, FEUER, 9, 210, 1.7); druck(x, .42, z, 1, .05, 260); hitze(x + dx * .4, .45, z + dz * .4, .5, .008, 700); blitz(x, z, 3.4, [2.3, .9, .2], 320); wucht(x, z, .07, dx, dz);
    },
    kanone(x, z, dx, dz) {
      for (let i = 0; i < 16; i++) { const s = (Math.random() - .5) * 1.3, v = 1.5 + Math.random() * 4; D.neu(ART.FLAMME, x, .33, z, dx * v + dz * s, .1, dz * v - dx * s, .13, .22 + Math.random() * .14, 1); }
      for (let i = 0; i < 22; i++) { const s = (Math.random() - .5) * 1.5, v = .8 + Math.random() * 3.4; D.neu(i % 3 ? ART.STAUB : ART.RAUCH, x, .32, z, dx * v + dz * s, .15 + Math.random() * .3, dz * v - dx * s, .15, 1.3 + Math.random(), .85); }
      D.glut(x, .33, z, 26, 1.5, dx * 5, dz * 5); tempo(x, z, dx, dz, 22, 2.4, .22, [1.7, 1.4, .9]); eff.stern(x, .33, z, 1.15, [2.2, 1.7, .8], 15, 190, 2.2); eff.kegel({ x, y: .33, z, dx, dz, R: 1.5, col: [2, 1.3, .5] }, 190);
      D.walze(ART.STAUB, x - dx * .4, z - dz * .4, .2, 1.8, 16, .14, .8, .6); druck(x, .33, z, 2.2, .13, 380); blitz(x, z, 5.5, [2.8, 1.8, .75], 260); wucht(x, z, .24, dx, dz);
    },
    /** Kanonenkugel schlägt ein */
    kugelschlag(x, z, ux, uz, fleisch) { krater(x, z, 1.35); D.steine(x, .25, z, 16, 2, { dx: -ux * 1.6, dz: -uz * 1.6, s: 1.3 }); if (fleisch) { blutstoss(x, .3, z, 30, ux, uz, 1.6); burst('knochen', x, .3, z, 9, .09, ux, uz); for (let i = 0; i < 5; i++) stain(x + ux * i * .2, z + uz * i * .2, .6); } eff.stern(x, .3, z, .95, [1.9, 1.6, 1.1], 13, 260, 2.1); druck(x, .3, z, 2, .12, 400); blitz(x, z, 3, [1.8, 1.3, .7], 200); wucht(x, z, .24, ux, uz); halt(x, z, 80); },

    // ---- Elemente ----
    element(x, z, el, k) {
      if (el === 1) { D.feuer(x, .22, z, 9 * k | 0, { v: .7, s: .12, streu: .12, hoch: .9, d: .55 }); D.glut(x, .28, z, 9 * k | 0, 1.6); hitze(x, .35, z, .35, .005, 420); }
      else if (el === 2) { D.kristalle(x, z, .24, 4 * k | 0, { s: .75, dauer: 1.3, ...offen }); D.wolke(ART.FROST, x, .25, z, 7 * k | 0, { v: .5, s: .13, d: 1.1, w: .7 }); burst('splitter', x, .28, z, 9 * k | 0, .055); if (k > 1) D.mal(MAL.FROST, x, z, .55, 3, EIS); }
      else { for (let i = 0; i < 3 * k; i++) { const a = Math.random() * TAU; eff.blitz([x, .35, z], [x + Math.sin(a) * .42, .02 + Math.random() * .6, z + Math.cos(a) * .42], STROM, 190, .01); } D.glut(x, .3, z, 11 * k | 0, 1.9); }
    },
    /** Brennt, friert oder steht unter Strom: je Bild am Körper. H: Größe, vx, vz: Bewegung */
    brennt(x, y, z, H, vx, vz, f) { for (let i = Math.random(); i < 1.25 * f; i++) { const h = Math.random(), a = Math.random() * TAU, r = H * .24 * (1.1 - h * .6); D.neu(ART.FLAMME, x + Math.sin(a) * r, y + H * (.08 + .85 * h), z + Math.cos(a) * r, vx * .5, .25 + .3 * Math.random(), vz * .5, .055 + .06 * Math.random(), .32 + .3 * Math.random(), 1); } if (Math.random() < .1 * f) D.neu(ART.RAUCH, x, y + H, z, vx * .3, .4, vz * .3, .09, 1.2, .7); if (Math.random() < .12 * f) D.glut(x, y + H * .6, z, 1, .6); },
    friert(x, y, z, H, f) { if (Math.random() < .28 * f) { const a = Math.random() * TAU; D.neu(ART.FROST, x + Math.sin(a) * .14, y + .05 + Math.random() * H * .6, z + Math.cos(a) * .14, Math.sin(a) * .12, -.05, Math.cos(a) * .12, .085, 1.2, .5); } },
    knistert(x, y, z, H, nachbar) { const h = () => y + H * (.1 + .8 * Math.random()), a = Math.random() * TAU, b = a + 1 + Math.random() * 2, r = H * .28; eff.blitz([x + Math.sin(a) * r, h(), z + Math.cos(a) * r], [x + Math.sin(b) * r, h(), z + Math.cos(b) * r], STROM, 90, .008); if (nachbar) { eff.blitz([x, h(), z], [nachbar[0], .28, nachbar[1]], STROM, 130, .012); D.glut(nachbar[0], .28, nachbar[1], 2, 1); } },
    zerspringen(x, z) { D.steine(x, .25, z, 22, 1.9, { art: 'zapfen', s: .75, hoch: 2.4 }); burst('splitter', x, .3, z, 46, .09); D.wolke(ART.FROST, x, .25, z, 14, { v: 1, s: .18, hoch: .4, d: 1.3, w: .8 }); D.mal(MAL.FROST, x, z, .7, 5, EIS); eff.stern(x, .3, z, .7, EIS, 13, 260, 1.9); druck(x, .3, z, 1.3, .07, 320); wucht(x, z, .12); halt(x, z, 70); },

    // ---- Treffer ----
    kritisch(x, z, dx, dz, k = 1) {
      eff.stern(x, .3, z, 1.05 * k, [2.1, 1.7, 1.1], 17, 300, 2.3); eff.stern(x, .3, z, .6 * k, [2, .3, .18], 9, 420, 2); eff.kegel({ x, y: .3, z, dx, dz, R: 1.3 * k, col: [1.8, .35, .2] }, 260); tempo(x, z, dx, dz, 16, 1.5, .4, [1.6, .7, .5]);
      blutstoss(x, .3, z, 34 * k | 0, dx, dz, 1.6); for (let i = 1; i < 6; i++) stain(x + dx * i * .17, z + dz * i * .17, .75 - i * .07); D.mal(MAL.RISS, x, z, .5 * k, 4, [1.2, .12, .05], { auf: .08 }); D.steine(x, .05, z, 5, 1.2, { s: .6 });
      druck(x, .3, z, 2 * k, .13, 360); blitz(x, z, 3.2, [2.2, .5, .3], 200); halt(x, z, 120); wucht(x, z, .2, dx, dz);
    },
    wuchtig(x, z, dx, dz, w, mein) { if (w < 2) return; D.wolke(ART.STAUB, x, .06, z, 3 + 2 * w, { v: .6 + .2 * w, s: .1, dx: dx * .8, dz: dz * .8, d: .8, w: .6 }); if (w > 2) { druck(x, .3, z, .9 + .3 * w, .025 * w, 260); D.steine(x, .05, z, 2 + w, 1, { s: .6 }); if (mein) halt(x, z, 25 + 20 * w); } },

    // ---- Todesstöße ----
    /** st Szene, n Nummer des Treffers, spaeter(p, tun): sobald die Szene bei p ist, kopf(vx, vy, vz): Der Kopf fliegt */
    todesstoss(st, n, last, x, z, dx, dz, spaeter, kopf) {
      const seite = n % 2 ? 1 : -1, sx = dz * seite, sz = -dx * seite, k = [x - dx * .4, .4, z - dz * .4];
      blutstoss(x, last && [3, 5, 6, 9].includes(st) ? .1 : .3, z, last ? 60 : 26, dx, dz, last ? 1.9 : 1.2); druck(x, .28, z, last ? 1.6 : .8, last ? .12 : .05, last ? 420 : 240);
      if (st === 0) {
        if (n === 0) { blutstoss(x + dx * .12, .32, z + dz * .12, 40, dx * 1.6, dz * 1.6, 1.6); tempo(x - dx * .3, z - dz * .3, dx, dz, 14, 1.3, .16, [1.5, 1.3, 1.2]); }
        else if (n === 1) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU * 2; burst('blut', x, .3 + .006 * i, z, 2, .05, Math.sin(a), Math.cos(a)); }
        else { eff.kegel({ x, y: .3, z, dx, dz, R: 1.1 }, 260); tempo(x, z, dx, dz, 22, 1.7, .3); D.walze(ART.STAUB, x - dx * .2, z - dz * .2, .1, 1.3, 14, .11, .7); spaeter(.862, () => { krater(x + dx * .5, z + dz * .5, .8); wucht(x, z, .16); }); }
      } else if (st === 1) {
        if (!last) { eff.bogen({ x: k[0], y: .12, z: k[2], dx, dz, R: .85, roll: .05, von: 2.6, bis: -3, col: [1.5, .5, .4], dick: .35, kraft: 1.6 }, 380); blutstoss(x, .12, z, 34, sx, sz, 1.4); }
        else { krater(x, z, 1.5, [1.5, .16, .05]); D.mal(MAL.SPALT, x + dx * .35, z + dz * .35, .8, 9, [1.4, .14, .05], { auf: .08, dreh: Math.atan2(dx, dz) }); kopf(dx * .35 + sx * .4, 3.1, dz * .35 + sz * .4); }
      } else if (st === 2) {
        if (!last) { burst('knochen', x, .15, z, 10, .06, sx, sz); D.steine(x, .05, z, 6, 1, { s: .6 }); }
        else { krater(x, z, 1.1, [1.3, .2, .06]); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; burst('blut', x, .22, z, 4, .06, Math.sin(a) * 1.3, Math.cos(a) * 1.3); } burst('knochen', x, .35, z, 14, .07); eff.ring(x, z, .8, [1.8, .4, .25], 340, 1.5, .28, .02); spaeter(.705, () => eff.ring(x, z, .4, [1.4, 1.2, .9], 260, 1, .05, .3)); spaeter(.94, () => { D.walze(ART.STAUB, x, z, .15, .8, 10, .09, .7); wucht(x, z, .07); }); }
      } else if (st === 3) {
        if (!last) { tempo(x - dx * .5, z - dz * .5, dx, dz, 18, 1.7, .12, [1.6, 1.4, 1.2]); blutstoss(x + dx * .15, .3, z + dz * .15, 36, dx * 1.8, dz * 1.8, 1.7); spaeter(.5, () => blutstoss(x, .75, z, 26, 0, 0, .7)); spaeter(.63, () => blutstoss(x, .95, z, 20, 0, 0, .7)); }
        else krater(x, z, 1.6, [1.4, .2, .06]);
      } else if (st === 4) {
        if (!last) { eff.bogen({ x: k[0], y: .34, z: k[2], dx, dz, R: .6, roll: .7 * seite, von: 1.1 * seite, bis: -1.2 * seite, col: [1.4, .5, .5], dick: .2, kraft: 1.4 }, 200); burst('blut', x, .32, z, 30, .06, sx * 1.2 + dx * .5, sz * 1.2 + dz * .5); }
        else { for (const s of [1, -1]) eff.bogen({ x: k[0], y: .4, z: k[2], dx, dz, R: .75, roll: .5 * s, von: 1.7 * s, bis: -1.8 * s, col: [1.7, .3, .25], kern: [2, 1.8, 1.7], dick: .34, kraft: 2 }, 420); kopf(dx * .15, 3.3, dz * .15); for (let i = 0; i < 5; i++) spaeter(.7 + i * .03, () => { burst('blut', x, .44, z, 34, .035 + .012 * (5 - i)); D.wolke(ART.BLUT, x, .5, z, 3, { v: .15, s: .07, hoch: 1.4, d: .6 }); }); }
      } else if (st === 5) {
        krater(x, z, last ? 1.25 : 1.75, [1.4, .2, .06]); if (last) { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; burst('blut', x, .08, z, 5, .05, Math.sin(a) * 1.8, Math.cos(a) * 1.8); } burst('knochen', x, .15, z, 16, .09); }
      } else if (st === 6) {
        burst('blut', x, .16, z, 60, .07, sx * 1.6, sz * 1.6); burst('knochen', x, .16, z, last ? 12 : 4, .07, sx, sz); for (let i = -1; i < 2; i++) eff.bogen({ x: k[0], y: .26 + i * .06, z: k[2], dx, dz, R: .62, roll: .5 * seite, von: 1.2 * seite, bis: -1.2 * seite, col: [1.6, .28, .2], dick: .12, kraft: 1.6 }, 240, (i + 1) * 25); D.wolke(ART.STAUB, x, .05, z, 7, { v: .8, s: .1, dx: sx, dz: sz, d: .7 }); if (last) D.mal(MAL.RISS, x, z, .5, 5, [1.2, .12, .05]);
      } else if (st === 7) {
        D.walze(ART.SCHATTEN, x, z, .1, 2.2, 28, .2, 1.3, 1); D.mal(MAL.RUNEN, x, z, 1, 1.8, VIOLETT, { auf: .1, wind: 6, kraft: 1.4 }); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; burst('blut', x, .6, z, 4, .05, Math.sin(a) * 1.5, Math.cos(a) * 1.5); } eff.stern(x, .6, z, .42, VIOLETT, 19, 200, .7); eff.ring(x, z, 1.6, VIOLETT, 480, .55, .55, .03); druck(x, .6, z, 2.2, .16, 520); blitz(x, z, 5.5, [1.2, .4, 2.2], 700); spaeter(.752, () => { krater(x, z, .8, [.7, .2, 1.4]); wucht(x, z, .12); });
      } else if (st === 8) {
        if (!last) { eff.bogen({ x: k[0], y: .34, z: k[2], dx, dz, R: .8, roll: .3, von: 1.7, bis: -1.8, col: [1.5, 1.2, .9], dick: .4, kraft: 1.6 }, 280); burst('blut', x, .4, z, 34, .06, sx * 1.3, sz * 1.3); burst('knochen', x, .42, z, 3, .06, sx, sz); }
        else { eff.lichtstoss([x, .04, z], 1.7, GOLD, 520); eff.saeule(() => [x, z], .22, 1.3, GOLD, 420, .2); D.mal(MAL.RISS, x, z, .85, 7, [1.7, 1.1, .35], { auf: .08 }); D.steine(x, .06, z, 9, 1.2, { s: .8 }); D.glut(x, .2, z, 22, 1.8); spaeter(.935, () => D.walze(ART.STAUB, x + dx * .2, z + dz * .2, .15, .9, 12, .1, .8)); }
      } else {
        if (!last) { eff.stern(x, .8, z, .6, GOLD, 15, 220, 1.7); blutstoss(x, .8, z, 40, dx, dz, 1.4); eff.ring(x, z, 1.1, GOLD, 460, 1.4, .75, .05); }
        else { krater(x, z, 2, [1.9, 1.35, .5]); eff.saeule(() => [x, z], .5, 1.6, GOLD, 420, .16); eff.ring(x, z, 2.2, GOLD, 520, .6, .05, .04); D.glut(x, .2, z, 46, 3); druck(x, .2, z, 2.8, .17, 560); }
      }
    },
    /** Was in einer Szene laufend geschieht. a, b: Mörder und Opfer als [x, y, z] */
    szene(st, p, a, b, f) {
      if (st === 7 && p > .1 && p < .7) { if (Math.random() < .3 * f) for (const s of [-1, 1]) { const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = (b[2] - a[2]) / l * .16 * s, sz = -(b[0] - a[0]) / l * .16 * s; eff.blitz([a[0] + sx, a[1] + .1, a[2] + sz], b, [.38, .12, .75], 70, .0025); } if (Math.random() < .9 * f) { const w = Math.random() * TAU, r = .6; D.neu(ART.SCHATTEN, b[0] + Math.sin(w) * r, b[1] + (Math.random() - .5) * .5, b[2] + Math.cos(w) * r, -Math.sin(w) * 1.5 + Math.cos(w), 0, -Math.cos(w) * 1.5 - Math.sin(w), .1, .5, 1); } }
      if (st === 9 && p > .7 && p < .8) for (let i = Math.random(); i < 3 * f; i++) D.neu(ART.FLAMME, b[0] + (Math.random() - .5) * .3, b[1] + .2, b[2] + (Math.random() - .5) * .3, 0, 1.6, 0, .14, .5, 1);
      if (st === 9 && p > .1 && p < .7 && Math.random() < .3 * f) D.glut(b[0], b[1], b[2], 1, .5);
    },
  };
}
