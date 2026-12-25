// Einrichtung seit Schleife 15: Schankraum mit Tresen, Kompost, Premiumkraut, Schädel am Herz, entweihte Kathedrale, Kapellen der Helden.
// Maße in Feldern, Blickrichtung +z.
import { rund, glied, ball, block, flamme, totenkopf, groesser, koerper, viereck, M } from './figuren.js';
const EICHE = [.31, .19, .1], EICHE2 = [.22, .13, .07], EICHE3 = [.41, .27, .15], EISEN = [.24, .23, .25], STAHL = [.46, .47, .5], MESSING = [.62, .45, .17], STEIN = [.24, .23, .25], STEIN2 = [.17, .16, .18], KNOCHEN = [.62, .56, .43], GLUT = [2, .62, .12], WACHS = [.6, .54, .42];
const rad = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2));
const licht = (x, y, z, h = .1, r = .02) => [rund([[y, r, r, z, x], [y + h, r * .85, r * .85, z, x]], WACHS, 0, M.HAUT, 6), glied([[x, y + h, z, .011], [x, y + h + .05, z, .002]], [1.8, 1.0, .3], 4, M.MATT, 4)];
const flasche = (x, y, z, c, k = 1) => [rund([[y, .022 * k, .022 * k, z, x], [y + .05 * k, .024 * k, .024 * k, z, x], [y + .07 * k, .009 * k, .009 * k, z, x], [y + .1 * k, .009 * k, .009 * k, z, x]], c, 0, M.METALL, 6)];
const krug = (x, y, z, k = 1) => [rund([[y, .024 * k, .024 * k, z, x], [y + .055 * k, .022 * k, .022 * k, z, x]], EICHE3, 0, M.HAAR, 7), rund([[y + .055 * k, .02 * k, .02 * k, z, x], [y + .064 * k, .014 * k, .014 * k, z, x]], [.85, .78, .6], 0, M.MATT, 7)];

// ---- Schankraum. Rückwand bei z = -.5, Kante zum Gastraum bei z = +.5 ----
// Theke: gebogene Front aus Dauben, dicke Platte, Fußreling, Schädelbeschlag
const theke = [
  block(0, .115, .36, 1, .23, .14, EICHE2, 0, M.HAAR), ...[-.42, -.25, -.08, .09, .26, .43].map((x, i) => block(x, .115, .437, .15, .205, .025, i % 2 ? EICHE : [.27, .16, .085], 0, M.HAAR, { o: [.94, 1] })),
  block(0, .035, .445, 1, .05, .03, EICHE2, 0, M.HAAR), block(0, .245, .36, 1.01, .035, .25, EICHE3, 0, M.LEDER), block(0, .226, .478, 1.01, .012, .02, MESSING, 0, M.METALL),
  glied([[-.5, .055, .52, .011], [.5, .055, .52, .011]], MESSING, 0, M.METALL, 6), ...[-.33, .33].map(x => glied([[x, .0, .52, .013], [x, .055, .52, .013]], MESSING, 0, M.METALL, 5)),
  ...groesser(totenkopf(0, null, KNOCHEN), .75).map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0], e[1] + .1, e[2] + .425, ...e.slice(3)])) })),
  ...krug(-.3, .262, .4), ...krug(-.23, .262, .34, .9), block(.24, .266, .36, .1, .008, .07, [.55, .5, .4], 0, M.TUCH, { r: [0, .4, 0] }),
];
const rueckwand = [block(0, .02, -.36, 1, .04, .24, STEIN2, 0, M.MATT)];
const b_regal = [...rueckwand, ...[-.46, .46].map(x => block(x, .4, -.42, .05, .8, .14, EICHE2, 0, M.HAAR)), ...[.16, .36, .56, .78].map(y => block(0, y, -.42, .92, .025, .16, EICHE, 0, M.HAAR)),
  ...[[-.36, .37, [.12, .3, .12]], [-.27, .37, [.36, .1, .08]], [-.19, .37, [.4, .3, .1]], [.3, .37, [.1, .16, .34]], [.38, .37, [.3, .09, .28]], [-.34, .575, [.36, .1, .08]], [-.22, .575, [.1, .3, .28]], [.0, .575, [.42, .34, .12]], [.12, .575, [.14, .28, .1]], [.33, .575, [.34, .12, .06]]].flatMap(([x, y, c], i) => flasche(x, y, -.42 + (i % 3) * .015, c, 1 + (i % 4) * .13)),
  block(0, .87, -.43, .5, .13, .03, EICHE3, 0, M.HAAR), glied([[-.12, .87, -.41, .012], [.12, .87, -.41, .012]], MESSING, 0, M.METALL, 5), glied([[0, .81, -.41, .012], [0, .93, -.41, .012]], MESSING, 0, M.METALL, 5)];
const fassliegend = (x, y, r, l) => [glied([[x, y, -.44, r * .82], [x, y, -.44 + l * .3, r], [x, y, -.44 + l * .7, r], [x, y, -.44 + l, r * .84]], [.4, .25, .13], 0, M.HAAR, 11), ...[.12, .32, .68, .88].map(k => glied([[x, y, -.44 + l * k - .012, r * 1.02], [x, y, -.44 + l * k + .012, r * 1.02]], EISEN, 0, M.METALL, 11)),
  glied([[x, y - r * .45, -.44 + l, .012], [x, y - r * .45, -.4 + l, .012], [x, y - r * .75, -.39 + l, .009]], MESSING, 0, M.METALL, 5), block(x, y - r * .3, -.4 + l, .012, .04, .012, MESSING, 0, M.METALL)];
const b_fass = [...rueckwand, ...fassliegend(-.24, .25, .19, .38), ...fassliegend(.22, .25, .19, .38), ...fassliegend(-.01, .57, .17, .36), ...[-.44, 0, .43].map(x => block(x, .07, -.25, .07, .14, .34, EICHE2, 0, M.HAAR)), rund([[0, .06, .06, .0, -.24], [.05, .07, .07, .0, -.24]], EICHE, 0, M.HAAR, 8), rund([[.045, .055, .055, .0, -.24], [.05, .055, .055, .0, -.24]], [.5, .36, .12], 0, M.METALL, 8)];
// Herd mit Kessel unter gemauertem Bogen
const herd = [block(0, .1, -.3, .92, .2, .36, STEIN, 0, M.MATT), block(0, .205, -.3, .96, .03, .4, STEIN2, 0, M.MATT), ...[-.42, .42].map(x => block(x, .42, -.4, .14, .44, .18, STEIN, 0, M.MATT)), block(0, .7, -.4, .98, .14, .2, STEIN2, 0, M.MATT), block(0, .86, -.42, .6, .22, .16, STEIN, 0, M.MATT, { o: [.6, .8] }), block(0, .1, -.112, .34, .13, .02, [.05, .04, .045], 0, M.MATT), ...flamme(0, .05, -.1, .09, .07, [1.8, .8, .2], 3)];
const b_kessel = [...herd, block(0, .225, -.28, .4, .02, .28, GLUT, 0, M.MATT), ...flamme(-.1, .23, -.28, .1, .05, [1.7, .75, .2], 2), ...flamme(.12, .23, -.26, .08, .05, [1.7, .7, .2], 2), rund([[.27, .1, .1, -.28], [.3, .17, .17, -.28], [.4, .2, .2, -.28], [.47, .17, .17, -.28], [.49, .19, .19, -.28]], [.1, .1, .11], 0, M.METALL, 12), rund([[.475, .16, .16, -.28], [.485, .15, .15, -.28]], [.46, .34, .12], 0, M.HAUT, 12), glied([[.05, .47, -.26, .01], [.15, .66, -.2, .012]], EICHE3, 0, M.HAAR, 5), ...[[-.06, -.3], [.06, -.33], [0, -.22]].map(([x, z]) => ball(x, .49, z, .035, .018, .03, [.5, .26, .16], 0, M.HAUT, 6))];
const b_grill = [...herd, block(0, .225, -.28, .7, .025, .28, [1.7, .42, .08], 0, M.MATT), ...[-.34, .34].map(x => glied([[x, .22, -.28, .014], [x, .42, -.28, .012]], EISEN, 0, M.METALL, 5)), glied([[-.4, .4, -.28, .01], [.44, .4, -.28, .01]], STAHL, 0, M.METALL, 5), glied([[.44, .4, -.28, .009], [.44, .34, -.28, .009], [.5, .34, -.28, .009]], STAHL, 0, M.METALL, 5),
  glied([[-.2, .4, -.28, .03], [-.12, .4, -.28, .07], [.08, .4, -.28, .085], [.2, .4, -.28, .04]], [.36, .15, .07], 0, M.HAUT, 9), glied([[.2, .4, -.28, .018], [.29, .4, -.28, .014]], KNOCHEN, 0, M.BEIN, 5), ...[-.05, .06].map(x => glied([[x, .4, -.2, .03], [x + .03, .33, -.18, .02]], [.33, .13, .06], 0, M.HAUT, 6)), ...flamme(-.2, .235, -.26, .08, .04, [1.7, .7, .18], 2), ...flamme(.18, .235, -.3, .08, .04, [1.7, .7, .18], 2)];
// Durchgang: halbhohe Schwingtüren und das Schild mit dem Krug
const b_tor = [...rueckwand, ...[-.47, .47].map(x => block(x, .18, .4, .06, .36, .08, EICHE2, 0, M.HAAR)), ...[-1, 1].map(s => block(s * .24, .17, .42 - .1, .4, .17, .02, EICHE, 0, M.HAAR, { r: [0, s * .5, 0] })), block(0, .52, -.46, .62, .32, .03, EICHE, 0, M.HAAR), ...krug(-.12, .44, -.42, 2.4), ...krug(.14, .44, -.42, 2.4), ...licht(-.36, .04, -.3, .14, .025), ...licht(.36, .04, -.34, .1, .025), block(0, .1, -.34, .36, .12, .18, EICHE3, 0, M.HAAR), ball(-.06, .19, -.34, .05, .04, .05, [.5, .3, .14], 0, M.HAUT), ball(.07, .185, -.32, .05, .04, .05, [.42, .24, .12], 0, M.HAUT)];
const hocker = [rund([[.13, .06, .06], [.15, .065, .065], [.16, .055, .055]], [.32, .06, .05], 0, M.LEDER, 9), ...rad(3, (i, a) => glied([[Math.cos(a) * .035, .13, Math.sin(a) * .035, .009], [Math.cos(a) * .065, 0, Math.sin(a) * .065, .009]], EICHE, 0, M.HAAR, 5))];
// Tisch der Schänke: schwere Platte auf Fässchen, Bänke, Kerze in der Flasche
const schanktisch = [block(0, .195, 0, .56, .028, .3, EICHE3, 0, M.HAAR), ...[-.18, 0, .18].map(x => block(x, .2105, 0, .012, .004, .29, EICHE2, 0, M.HAAR)), rund([[0, .1, .1], [.09, .125, .125], [.18, .1, .1]], EICHE, 0, M.HAAR, 10), ...[.04, .14].map(y => rund([[y - .008, .122, .122], [y + .008, .122, .122]], EISEN, 0, M.METALL, 10)),
  ...[-1, 1].flatMap(s => [block(0, .1, s * .27, .5, .022, .09, EICHE, 0, M.HAAR), ...[-.18, .18].map(x => block(x, .05, s * .27, .03, .1, .07, EICHE2, 0, M.HAAR))]), ...flasche(.02, .21, 0, [.1, .2, .1], .8), glied([[.02, .29, 0, .008], [.02, .33, 0, .008]], WACHS, 0, M.HAUT, 5), glied([[.02, .33, 0, .009], [.02, .365, 0, .002]], [1.8, 1.0, .3], 4, M.MATT, 4)];

// ---- Kompost: Bretterverschlag, dunkler Haufen, Säcke mit Dünger ----
const ERDE = [.105, .075, .045], ERDE2 = [.16, .11, .06];
const kompost = [...[-1, 1].flatMap(s => [.06, .15, .24].map((y, i) => block(0, y, s * .44, .92 - i * .02, .07, .035, i % 2 ? EICHE2 : [.2, .15, .09], 0, M.HAAR, { r: [0, 0, s * .01 * (i - 1)] }))), ...[.06, .15, .24].map((y, i) => block(-.45, y, 0, .035, .07, .88, i % 2 ? [.2, .15, .09] : EICHE2, 0, M.HAAR)), ...[-1, 1].flatMap(a => [-1, 1].map(b => block(a * .45, .16, b * .44, .06, .32, .06, EICHE2, 0, M.HAAR))),
  rund([[0, .43, .41], [.07, .4, .37, -.01], [.14, .28, .26, -.03], [.19, .13, .12, -.05], [.21, .02, .02, -.05]], ERDE, 0, M.MATT, 11), ...[[.2, .09, .2], [-.24, .1, .1], [.1, .14, -.2], [-.12, .12, -.22], [.28, .07, -.1]].map(([x, y, z], i) => ball(x, y, z, .07 + i % 2 * .03, .04, .07, i % 2 ? ERDE2 : [.12, .13, .05], 0, M.MATT, 6)),
  ...[[-.1, .17, .06], [.14, .13, .1]].map(([x, y, z]) => glied([[x - .03, y, z, .007], [x, y + .02, z + .01, .008], [x + .04, y, z - .01, .006]], [.5, .24, .2], 0, M.HAUT, 5)), ...[[.3, .1, .28], [-.3, .11, -.26]].map(([x, y, z]) => glied([[x, y, z, .012], [x + .08, y + .02, z - .03, .01]], KNOCHEN, 0, M.BEIN, 5)), glied([[.36, .0, .36, .011], [.33, .62, .4, .01]], EICHE3, 0, M.HAAR, 5), ...[-.03, 0, .03].map(d => glied([[.36 + d, .1, .36, .005], [.36 + d, 0, .37, .003]], EISEN, 0, M.METALL, 4))];
const duenger = [rund([[0, .07, .055], [.05, .085, .065], [.11, .07, .055], [.135, .03, .025], [.15, .045, .035]], [.4, .32, .19], 0, M.TUCH, 9), rund([[.13, .032, .027], [.137, .032, .027]], [.14, .07, .04], 0, M.LEDER, 8), glied([[-.02, .06, .066, .012, .004], [.0, .09, .067, .016, .004], [.02, .06, .066, .012, .004]], [.2, .5, .1], 0, M.MATT, 4)];

// ---- Kraut ----
const STIEL = [.3, .42, .15], HOLZIG = [.27, .3, .12], HARZ = [.92, .44, .08];
const NORMAL = { blatt: [[.13, .37, .07], [.09, .27, .05], [.19, .45, .09]], alt: [.27, .38, .08], jung: [.26, .56, .11], bluete: [[.22, .5, .1], [.17, .42, .08], [.28, .56, .14]], haar: HARZ, reif: null, dick: 1 };
// Premium bleibt grün: ein Hauch Violett in jedem vierten Kelch und an den Blattspitzen, dafür dicke, harzige Blüten
const PREMIUM = { blatt: [[.1, .33, .09], [.08, .25, .08], [.15, .4, .11]], alt: [.16, .28, .11], spitze: [.13, .23, .13], jung: [.25, .53, .15], bluete: [[.24, .5, .15], [.18, .42, .12], [.32, .56, .23]], hauch: [.27, .27, .31], haar: [1.15, .52, .08], reif: [1.02, 1.0, .96], dick: 1.42 };
const FERN = [0, 0, 9, 9], hell = (c, k) => c.map(v => v * k);
/** Ein Blattfinger als gefaltete Fläche mit gesägtem Rand und heller Mittelrippe. o Ansatz, a Richtung, k Länge, b halbe Breite, z Zähne */
const finger = (q, [ox, oy, oz], a, k, b, c, z, hang, tip) => {
  const dx = Math.cos(a), dz = Math.sin(a), M_ = f => [ox + dx * k * f, oy + k * (.2 * f - (.2 + hang) * f * f), oz + dz * k * f], breit = f => b * 2.3 * Math.pow(f, .62) * Math.pow(Math.max(0, 1 - f), .72);
  for (let i = 0; i < z; i++) {
    const f0 = i / z, f1 = (i + 1) / z, p0 = M_(f0), p1 = M_(f1), fz = Math.min(1, f1 + .05), pz = M_(fz), w0 = breit(f0) * .66, w1 = breit(i + 1 < z ? f1 : .995), g = tip && f1 > .6 ? tip : c;
    for (const s of [-1, 1]) for (const u of [1, -1]) {
      const n = [-dz * -s * .4 * u, .9 * u, dx * -s * .4 * u], R = (p, w) => [p[0] - dz * s * w, p[1] + w * .3, p[2] + dx * s * w], d = u > 0 ? 1 : .6;
      viereck(q, [p0, p1, R(pz, w1), R(p0, w0)], [n, n, n, n], [hell(c, 1.45 * d), hell(g, 1.45 * d), hell(g, .8 * d), hell(c, .74 * d)], [FERN, FERN, FERN, FERN]);
    }
  }
};
/** Hanfblatt: fünf bis neun Finger an langem Stiel, der mittlere am längsten */
const blatt = (y, w, stiel, l, zahl, c, { z = 5, hang = .3, tip = null, x = 0, tz = 0 } = {}) => {
  const hx = x + Math.cos(w) * stiel, hz = tz + Math.sin(w) * stiel, hy = y + stiel * .55, q = [];
  for (let i = 0; i < zahl; i++) { const e = i - (zahl - 1) / 2, t = Math.abs(e); finger(q, [hx, hy, hz], w + e * .47, l * [1, .9, .7, .46, .26][t], l * [.092, .088, .075, .055, .035][t], c, Math.max(2, z - t), hang, tip); }
  return [glied([[x, y, tz, .0045], [hx, hy, hz, .003]], STIEL, 0, M.HAUT, 3), koerper(q, 0, M.HAAR)];
};
/** Blütenstand: Kern, darüber spitze Kelche wie Schuppen, Zuckerblätter, geschwungene Härchen, bei Premium Harzkristalle */
const cola = (x, y, z, h, r, A, n = 24) => {
  const s = Math.sign(h), H = Math.abs(h), form = f => r * (f < .18 ? .72 + f * 1.6 : 1.02 - Math.pow((f - .18) / .82, 1.5) * .8), an = (f, a, k, v = 0) => [x + Math.cos(a) * form(f) * k, y + s * (f * H + v), z + Math.sin(a) * form(f) * k];
  return [glied([0, .2, .6, 1].map(f => [x, y + s * f * H, z, form(f) * .72]), hell(A.bluete[1], .7), 0, M.HAAR, 7),
    ...Array.from({ length: n }, (_, i) => { const f = (i + .5) / n, a = i * 2.39996, g = r * (.44 - f * .14), c = A.hauch && i % 7 === 2 ? A.hauch : A.bluete[i % 3]; return glied([[...an(f, a, .6), g * .7], [...an(f, a, .92, g * .45), g * .78, g * .78, hell(c, 1.05)], [...an(f, a, 1.1, g * 1.75), .0008, .0008, hell(c, 1.45)]], hell(c, .75), 0, M.HAAR, 4); }),
    glied([[x, y + s * H * .93, z, r * .24], [x, y + s * (H + r * .5), z, .001]], A.bluete[2], 0, M.HAAR, 5),
    ...rad(Math.round(n / 4), (i, a) => { const f = .06 + i / (n / 4) * .8, b = a * 2.3 + 1, p = an(f, b, .9), q = []; finger(q, p, b, r * (2.1 - f * .7), r * .2, i % 3 === 2 && A.spitze ? A.spitze : A.blatt[i % 3], 2, -.35 * s, null); return koerper(q, 0, M.HAAR); }),
    ...rad(Math.round(n * .55), (i, a) => { const f = .05 + (i * .381) % .9, b = a * 3.1 + .4; return glied([[...an(f, b, 1.0, r * .2), .0026], [...an(f, b + .2, 1.28, r * .42), .0022], [...an(f, b + .55, 1.3, r * .75), .0007]], A.haar, 0, M.HAAR, 3); }),
    ...(A.reif ? rad(Math.round(n * .5), (i, a) => { const f = (i * .37 + .05) % .95, p = an(f, a * 2.3, 1.13, r * .2); return glied([[p[0], p[1] - .003, p[2], .0032], [p[0], p[1] + .003, p[2], .0032]], A.reif, 0, M.MATT, 4); }) : [])];
};
const topf = (A, s) => { const c = A.reif ? [.2, .13, .11] : [.36, .18, .1]; return [rund([[0, .074, .074], [.01, .078, .078], [.072, .098, .098], [.074, .108, .108], [.094, .109, .109], [.095, .097, .097], [.086, .092, .092, 0, 0, [.07, .045, .028]]], c, 0, M.MATT, 11), rund([[.084, .093, .093], [.09, .06, .06], [.093, .012, .012]], [.085, .055, .034], 0, M.MATT, 9),
  ...rad(4, (i, a) => ball(Math.cos(a * 2.2) * (.03 + i * .008), .093, Math.sin(a * 2.2) * (.03 + i * .008), .006, .004, .006, i % 2 ? [.6, .58, .52] : [.16, .1, .06], 0, M.MATT, 4)), rund([[0, .1, .1], [.008, .104, .104]], hell(c, .7), 0, M.MATT, 11),
  ...(A.reif ? [rund([[.05, .0935, .0935], [.064, .0985, .0985]], [.78, .56, .18], 0, M.METALL, 11)] : [glied([[.075, .085, .02, .004], [.085, .135, .02, .004]], [.5, .44, .3], 0, M.TUCH, 4), block(.087, .143, .02, .034, .024, .005, [.62, .56, .42], 0, M.TUCH)]),
  ...(s > 2 ? [glied([[-.03, .08, -.035, .0045], [-.02, .6 * (A.reif ? 1.08 : 1), -.03, .0035]], [.52, .42, .2], 0, M.HAAR, 5), ...[.24, .42].map(y => rund([[y, .014, .018, -.014, -.01], [y + .008, .014, .018, -.014, -.01]], [.16, .3, .16], 0, M.TUCH, 6))] : [])]; };
/** Wuchs von 0 bis 3: Keimling, Jungpflanze, Busch, blühend. Blattpaare stehen über Kreuz. */
const pflanze = (s, A) => {
  const h = [.05, .17, .35, .47][s] * (A.reif ? 1.08 : 1), o = .09, tip = A.spitze;
  const stamm = glied([[0, .08, 0, .008 + s * .0032], [.005, o + h * .34, -.004, .007 + s * .0025], [-.004, o + h * .66, .003, .006 + s * .0012], [0, o + h, 0, .0045]], s > 1 ? HOLZIG : STIEL, 0, M.HAUT, 6);
  if (!s) return [...topf(A, s), stamm, ...[0, Math.PI].flatMap(w => blatt(o + .03, w, .014, .042, 1, A.jung, { z: 2, hang: .1 })), ...[1.57, 4.71].flatMap(w => blatt(o + .046, w, .012, .06, 3, A.jung, { z: 4, hang: .15 }))];
  if (s === 1) return [...topf(A, s), stamm, ...[[.26, .3, .035, .1, 5], [.3, 3.4, .035, .1, 5], [.55, 1.9, .036, .125, 7], [.6, 5.0, .036, .125, 7]].flatMap(([f, w, st, l, n], i) => blatt(o + h * f, w, st, l, n, A.blatt[i % 3], { z: 4 })), ...[.4, 2.4, 4.5].flatMap(w => blatt(o + h * .95, w, .014, .072, 5, A.jung, { z: 3, hang: .05 }))];
  const laub = [[.1, .3, .075, .16, 7, 1], [.13, 3.5, .07, .16, 7], [.28, 1.9, .075, .19, 7], [.31, 5.1, .075, .185, 7], [.47, .4, .062, .18, 7], [.5, 3.6, .062, .175, 7], [.66, 2.1, .05, .15, 7], [.7, 5.2, .05, .145, 7]];
  const blaetter = laub.flatMap(([f, w, st, l, n, alt], i) => blatt(o + h * f, w, st, l, n, alt ? A.alt : A.blatt[i % 3], { z: s < 3 ? 5 : A.reif ? 3 : 4, hang: .42 - f * .3, tip: i % 3 === 1 ? tip : null }));
  if (s === 2) return [...topf(A, s), stamm, ...blaetter, ...[.9, 2.9, 5.0].flatMap(w => blatt(o + h * .88, w, .026, .1, 5, A.blatt[2], { z: 4, hang: .1 })), ...[.2, 1.8, 3.4, 5.0].flatMap(w => blatt(o + h * .99, w, .01, .055, 3, A.jung, { z: 3, hang: -.2 }))];
  const aeste = A.reif ? [[.24, .95, .115], [.29, 3.0, .115], [.36, 5.05, .11], [.5, 2.0, .085], [.54, 4.1, .08]] : [[.3, .95, .115], [.36, 3.05, .11], [.42, 5.1, .105]];
  return [...topf(A, s), stamm, ...blaetter, ...cola(0, o + h * .72, 0, A.reif ? .25 : .22, .047 * A.dick, A, A.reif ? 44 : 36),
    ...aeste.flatMap(([f, w, d], i) => { const x = Math.cos(w) * d, z = Math.sin(w) * d, y = o + h * f; return [glied([[0, y, 0, .006], [x * .75, y + .05, z * .75, .005], [x, y + .1, z, .004]], STIEL, 0, M.HAUT, 4), ...cola(x, y + .085, z, (A.reif ? .125 : .11) - i * .004, .03 * A.dick, A, A.reif ? 16 : 18), ...blatt(y + .06, w + 1.2, .03, .085, 5, A.blatt[(i + 1) % 3], { z: 3, x: x * .8, tz: z * .8 })]; })];
};
/** Bündel an der Leine: kopfüber, Blüten dicht am Stiel, trockene Blätter hängen herab */
const zweig = (A, welk) => { const c = welk ? { ...A, hauch: A.hauch && hell(A.hauch, .72), bluete: A.bluete.map(v => v.map((q, i) => q * [.86, .72, .62][i])), blatt: A.blatt.map(v => v.map((q, i) => q * [1.35, .8, .7][i])) } : A;
  return [glied([[0, 0, 0, .006], [0, -.31, 0, .004]], STIEL, 0, M.HAAR, 4), ...cola(0, -.08, 0, -.21, .032 * A.dick * (A.reif ? 1.12 : 1), c, 22), ...rad(4, (i, a) => glied([[0, -.05 - i * .035, 0, .003, .006], [Math.cos(a) * .05, -.1 - i * .035, Math.sin(a) * .05, .003, .014], [Math.cos(a) * .065, -.19 - i * .03, Math.sin(a) * .065, .001]], c.blatt[i % 3], 0, M.HAAR, 4)), ...(A.reif ? [rund([[-.045, .016, .016], [-.025, .016, .016]], [.85, .6, .18], 0, M.METALL, 6)] : [])]; };
const buendel = (A, welk) => rad(5, (i, a) => { const r = i ? .055 : 0; return zweig(A, welk).map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0] + Math.cos(a) * r, .33 + e[1], e[2] + Math.sin(a) * r, ...e.slice(3)])) })); }).flat().concat(rund([[.27, .05, .05], [.3, .05, .05]], A.reif ? [.85, .6, .18] : [.5, .4, .24], 0, A.reif ? M.METALL : M.TUCH, 8));
const glas = A => [rund([[0, .032, .032], [.008, .038, .038], [.055, .038, .038], [.066, .03, .03]], A.reif ? [.31, .36, .25] : [.24, .36, .14], 0, M.METALL, 9), rund([[.066, .032, .032], [.08, .032, .032]], A.reif ? [.85, .62, .2] : [.36, .25, .14], 0, A.reif ? M.METALL : M.HAAR, 9), ...(A.reif ? rad(4, (i, a) => ball(Math.cos(a) * .037, .02 + i * .01, Math.sin(a) * .037, .005, .005, .005, A.reif, 0, M.MATT, 4)) : [])];

// ---- Schädel am Herz ----
const krone = [rund([[.128, .05, .05, -.004], [.15, .053, .053, -.004]], [.85, .6, .18], 0, M.METALL, 10), ...rad(5, (i, a) => glied([[Math.cos(a) * .05, .148, Math.sin(a) * .05 - .004, .012], [Math.cos(a) * .056, .185, Math.sin(a) * .056 - .004, .001]], [.85, .6, .18], 0, M.METALL, 4))];
const kopfe = (l, dy = -.014) => groesser(l, 1.15).map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0], e[1] + dy, e[2], ...e.slice(3)])) }));
const helm = [rund([[.0, .058, .066], [.05, .06, .068], [.1, .048, .056], [.135, .02, .024], [.145, .004, .004]], [.36, .36, .39], 0, M.METALL, 10), block(0, .055, .064, .07, .012, .012, [.03, .03, .035], 0, M.MATT), glied([[0, .02, .068, .008], [0, .14, .0, .009], [0, .05, -.07, .006]], [.5, .4, .2], 0, M.METALL, 4)];

// ---- Entweihte Kathedrale ----
const SANDSTEIN = [.3, .28, .27], SAND2 = [.21, .195, .195], GOLDALT = [.5, .37, .14], BLUTROT = [.28, .035, .035];
/** Umgedrehtes Kreuz auf Stufen, Rosenkranz, Kerzen am Fuß */
const kreuz_um = [block(0, .03, 0, .56, .06, .5, SAND2, 0, M.MATT), block(0, .08, 0, .38, .05, .32, SANDSTEIN, 0, M.MATT), block(0, .62, 0, .09, 1.06, .075, [.2, .125, .075], 0, M.HAAR, { r: [0, 0, .035] }), block(.004, .36, .005, .52, .09, .08, [.23, .145, .085], 0, M.HAAR, { r: [0, 0, .035] }), ...[-.2, .2].map(x => ball(x, .36 + x * .035, .05, .014, .014, .014, EISEN, 0, M.METALL, 5)), ball(-.015, 1.07, .045, .014, .014, .014, EISEN, 0, M.METALL, 5),
  ...rad(9, (i, a) => ball(Math.cos(a) * .09, .4 + Math.sin(a) * .12, .06, .012, .012, .012, BLUTROT, 0, M.METALL, 5)), block(0, .72, .045, .05, .2, .008, [.55, .5, .38], 0, M.TUCH), ...licht(-.22, .06, .14, .13, .026), ...licht(-.15, .06, .19, .08, .024), ...licht(.2, .06, .16, .1, .026), ...licht(.13, .06, .2, .15, .022)];
/** Gebrochene Engelsstatue auf hohem Sockel, ein Flügel fehlt */
const gefallener = [block(0, .1, 0, .36, .2, .36, SAND2, 0, M.MATT), block(0, .21, 0, .4, .03, .4, SANDSTEIN, 0, M.MATT), rund([[.22, .1, .09], [.4, .085, .075], [.55, .075, .06, .01], [.66, .085, .06, .03], [.72, .045, .04, .04]], SANDSTEIN, 0, M.MATT, 9), ball(0, .77, .07, .042, .05, .045, SANDSTEIN, 0, M.MATT, 7), ...[-1, 1].map(s => glied([[s * .08, .66, .03, .025], [s * .09, .56, .08, .022], [s * .02, .62, .12, .016]], SANDSTEIN, 0, M.MATT, 6)), ...[0, 1, 2, 3].map(i => glied([[.05, .66 - i * .03, -.03, .02], [.2 + i * .02, .82 - i * .09, -.08, .035, .012], [.27 - i * .02, .6 - i * .1, -.09, .004]], SAND2, 0, M.MATT, 5)), glied([[-.05, .66, -.03, .024], [-.11, .72, -.05, .018]], SAND2, 0, M.MATT, 5), glied([[-.02, .77, .11, .006], [-.02, .7, .115, .005], [-.022, .5, .09, .002]], [.4, .03, .03], 0, M.LEDER, 4), ...licht(.12, .22, .16, .07), ...licht(-.13, .22, .14, .05)];
const kirchenbank = [block(0, .11, 0, .8, .025, .16, [.2, .125, .07], 0, M.HAAR), block(0, .21, -.085, .8, .17, .022, [.24, .15, .085], 0, M.HAAR, { r: [-.12, 0, 0] }), ...[-1, 1].flatMap(s => [block(s * .41, .14, -.02, .03, .28, .2, [.17, .105, .06], 0, M.HAAR), ball(s * .41, .29, -.05, .022, .022, .022, GOLDALT, 0, M.METALL, 6)])];
/** Taufbecken voller Blut */
const taufbecken = [rund([[0, .17, .17], [.05, .15, .15], [.08, .07, .07], [.2, .055, .055], [.25, .13, .13], [.34, .19, .19], [.36, .19, .19]], SANDSTEIN, 0, M.MATT, 8), rund([[.362, .17, .17], [.366, .165, .165]], [.42, .02, .025], 0, M.METALL, 10), ...rad(4, (i, a) => glied([[Math.cos(a) * .19, .35, Math.sin(a) * .19, .008], [Math.cos(a) * .195, .24 - i * .03, Math.sin(a) * .195, .003]], [.36, .02, .02], 0, M.LEDER, 4))];

// ---- Heldenseite: Kapelle über der Treppe ----
const HELL = [.5, .48, .43], HELL2 = [.38, .36, .33], GOLDH = [.8, .6, .22];
const kapelle = [...[-1, 1].flatMap(s => [block(s * .66, .06, -.1, .3, .12, .3, HELL2, 0, M.MATT), rund([[.12, .1, .1, -.1, s * .66], [.16, .075, .075, -.1, s * .66], [.86, .07, .07, -.1, s * .66], [.9, .1, .1, -.1, s * .66], [.95, .11, .11, -.1, s * .66]], HELL, 0, M.MATT, 9), glied([[s * .66, .95, -.1, .06], [s * .5, 1.16, -.1, .055], [s * .24, 1.33, -.1, .05], [0, 1.44, -.1, .05]], HELL, 0, M.MATT, 7),
    // Fialen mit vergoldeten Spitzen, Weihwasser und Opferkerzen am Fuß
    glied([[s * .66, .95, -.1, .055], [s * .66, 1.2, -.1, .035], [s * .66, 1.4, -.1, .002]], HELL2, 0, M.MATT, 6), ball(s * .66, 1.4, -.1, .022, .022, .022, GOLDH, 0, M.METALL, 6), ...licht(s * .58, .12, .06, .1, .02), ...licht(s * .7, .12, .08, .14, .02), ...licht(s * .77, .12, .04, .07, .02)]),
  block(0, 1.68, -.1, .045, .42, .045, GOLDH, 0, M.METALL), block(0, 1.76, -.1, .26, .045, .045, GOLDH, 0, M.METALL), rund([[1.44, .05, .05, -.1], [1.49, .035, .035, -.1]], GOLDH, 0, M.METALL, 8), ...rad(12, (i, a) => glied([[Math.cos(a) * .09, 1.76 + Math.sin(a) * .09, -.1, .007], [Math.cos(a) * (i % 2 ? .15 : .19), 1.76 + Math.sin(a) * (i % 2 ? .15 : .19), -.1, .001]], [1.25, .95, .4], 0, M.MATT, 4)),
  // Banner mit Kreuz an den Säulen
  ...[-1, 1].flatMap(s => [block(s * .66, .62, -.01, .13, .34, .012, [.5, .47, .4], 0, M.TUCH), block(s * .66, .64, -.002, .024, .2, .006, [.42, .05, .05], 0, M.TUCH), block(s * .66, .68, -.002, .09, .024, .006, [.42, .05, .05], 0, M.TUCH)])];
/** Reliquienschrein der Helden auf dem gesegneten Boden */
const schrein = [block(0, .08, 0, .3, .16, .2, HELL2, 0, M.MATT), block(0, .19, 0, .26, .08, .15, GOLDH, 0, M.METALL), block(0, .26, 0, .26, .07, .15, GOLDH, 0, M.METALL, { o: [1, .15] }), ...[-.1, 0, .1].map(x => ball(x, .19, .078, .014, .014, .008, [.5, .06, .1], 0, M.METALL, 6)), glied([[0, .29, 0, .008], [0, .37, 0, .008]], GOLDH, 0, M.METALL, 4), glied([[-.03, .34, 0, .008], [.03, .34, 0, .008]], GOLDH, 0, M.METALL, 4), ...licht(-.2, 0, .06, .11), ...licht(.2, 0, .04, .08)];

export const NEUES = {
  theke, b_regal, b_fass, b_kessel, b_grill, b_tor, hocker, schanktisch, kompost, duenger, duenger2: duenger,
  ...Object.fromEntries([0, 1, 2, 3].flatMap(s => [['kraut' + s, pflanze(s, NORMAL)], ['kraut' + s + 'p', pflanze(s, PREMIUM)]])),
  bundw: zweig(NORMAL), bundt: zweig(NORMAL, true), bundwp: zweig(PREMIUM), bundtp: zweig(PREMIUM, true),
  kraut_f: buendel(NORMAL), kraut_t: buendel(NORMAL, true), kraut_fp: buendel(PREMIUM), kraut_tp: buendel(PREMIUM, true), glas: glas(NORMAL), glasp: glas(PREMIUM),
  schaedel: kopfe(totenkopf(0, null)), schaedel_k: kopfe([...totenkopf(0, [1.5, .22, .08]), ...krone]), schaedel_h: kopfe([...totenkopf(0, null, [.7, .66, .58]), glied([[0, .12, .03, .012], [0, .2, .06, .008], [0, .28, .085, .001]], [.85, .66, .3], 0, M.METALL, 5)]), helm_h: helm,
  kreuz_um, gefallener, kirchenbank, taufbecken, kapelle, schrein,
};
/** Zum Bauwerk zählt alles, was zarte Konturen bekommt */
export const FEST = ['theke', 'b_regal', 'b_fass', 'b_kessel', 'b_grill', 'b_tor', 'kompost', 'kreuz_um', 'gefallener', 'taufbecken', 'kapelle', 'schrein', 'kirchenbank', 'schanktisch', 'hocker'];
