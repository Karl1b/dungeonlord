import { FIGUREN, KOERPER, LORDWAFFEN, RUESTUNG, DINGE, rund, glied, ball, block, flamme, M } from './figuren.js';
import { NEUES } from './einrichtung.js';
import { BAUTEN } from './bauten.js';
// Modelle aus Quadern: [x, y, z, Breite, Höhe, Tiefe, Farbe, Teil]
// Teile: 0 Rumpf, 1 und 2 Beine, 3 Waffenarm, 4 Flamme, 5 Schildarm, 6 Waffe in der Hand. Rot über 1 leuchtet von selbst. Blickrichtung +z.
const B = [.09, .08, .1], BONE = [.78, .72, .6], GOLD = [.85, .62, .2], STEEL = [.5, .52, .58], RED = [.5, .06, .06];
const ST = [.3, .29, .33], DK = [.2, .19, .23], WOOD = [.36, .23, .13], SHINE = [1.6, 1.1, .3];
const HIDE = [.38, .22, .13], STEM = [.8, .74, .6], ROBE = [.2, .18, .42], WEISS = [.86, .84, .78];
export { KLINGEN } from './figuren.js';
export const waffe = (art, stufe) => `waffe${art}${stufe > 4 ? 3 : stufe > 2 ? 2 : stufe ? 1 : 0}`;
const ALT = [.62, .56, .44], ALT2 = [.5, .44, .34];
// Der Thron passt zur Größe des Lords
// Wandfackel: z = 0 liegt an der Wand
// Rubin in der Wandfassung, leuchtet statt einer Fackel
const RUB = [1.02, .05, .09], RUB2 = [1.3, .22, .25];
const GLOW = [.16, 1.02, .82], GLOW2 = [.45, 1.35, 1.12], FAHL = [.55, .72, .62];
const leuchtpilz = [[0, 0, .26, 1], [.17, .08, .15, .62], [-.15, .11, .1, .5], [-.07, -.15, .18, .55], [.1, -.14, .04, .3]].flatMap(([x, z, h, r]) => [glied([[x, 0, z, .035 * r], [x * 1.05, h, z, .026 * r]], FAHL, 0, M.HAUT, 5), rund([[h - .02, .02 * r, .02 * r, z, x * 1.05, GLOW], [h, .14 * r, .14 * r, z, x * 1.05, GLOW], [h + .045 * r, .1 * r, .1 * r, z, x * 1.05, GLOW2], [h + .08 * r, .02 * r, .02 * r, z, x * 1.05, GLOW2]], GLOW, 0, M.MATT, 7)]);
// Ursprung an der Decke
const leuchter = [[0, -.28, 0, .03, .6, .03, DK, 0], [0, -.62, 0, .66, .05, .06, GOLD, 0], [0, -.62, 0, .06, .05, .66, GOLD, 0], [0, -.7, 0, .13, .16, .13, RUB, 0], [0, -.8, 0, .06, .07, .06, RUB2, 0],
  ...[[.3, 0], [-.3, 0], [0, .3], [0, -.3]].flatMap(([x, z]) => [[x, -.55, z, .07, .12, .07, BONE, 0], [x, -.44, z, .05, .1, .05, [2.4, 1.6, .5], 4]])];
const stalaktit = [rund([[-.62, .004, .004, .01, .01], [-.42, .03, .03, .0, .01], [-.2, .07, .06], [.02, .12, .11]], [.4, .34, .33], 0, M.MATT, 6), rund([[-.3, .004, .004, .1, .17], [-.12, .03, .035, .1, .17], [.02, .07, .07, .1, .17]], [.42, .36, .34], 0, M.MATT, 5)];
// Reste und Schmuck. Kette und Netz: Blickrichtung zeigt von der Wand weg
const STEINE = [.3, .27, .25], STEINE2 = [.22, .2, .19], EISEN = [.28, .18, .14];
const fels = (x, z, r, h, c, w = 0) => rund([[-.01, r, r * .8, z, x], [h * .5, r * .95, r * .72, z + r * .1, x - r * .08 * w], [h, r * .5, r * .4, z - r * .1, x + r * .15]], c, 0, M.MATT, 5);
const kette = [[-.14, .98, -.03, .08, .08, .05, EISEN, 0], [.14, .98, -.03, .08, .08, .05, EISEN, 0], ...[0, 1, 2, 3, 4, 5].flatMap(i => [-1, 1].map(s => [s * (.14 + (i % 2) * .008), .9 - i * .075, -.035 - .004 * i, i % 2 ? .045 : .018, .065, i % 2 ? .018 : .045, i % 2 ? EISEN : [.33, .27, .23], 0])), [-.14, .42, -.05, .1, .06, .1, EISEN, 0], [.14, .42, -.05, .1, .06, .1, EISEN, 0]];
const FADEN = [.5, .5, .5];
const webe = [0, 1, 2, 3].flatMap(i => { const r = .16 + i * .11, h = 1.02 - r * .75; return [[r * .5, h + .1, .012 + r * .5, .006, .006, r * 1.3, FADEN, 0], [r * .3, h + .22, .012 + r * .3, r * .9, .006, .006, FADEN, 0]]; }).concat([[.2, .82, .2, .008, .5, .008, FADEN, 0], [.09, .9, .28, .006, .36, .006, FADEN, 0], [.28, .9, .09, .006, .36, .006, FADEN, 0]]);
const PURP = [1.15, .35, 1.7];
const BALKEN0 = [.28, .18, .11];
/** Flach hinlegen: um die eigene Mitte kippen */
const neigeX = (b, x, y, z) => ({ ...b, q: b.q.map(f => f.map(e => [e[0], y + (e[2] - z), z - (e[1] - y), e[3], e[5], -e[4], ...e.slice(6)])) });
const C1 = [.62, .46, .17], C2 = [.46, .33, .11];
const pilz = [glied([[0, 0, 0, .035], [.01, .1, 0, .026], [0, .17, 0, .03]], STEM, 0, M.HAUT), rund([[.155, .03, .03, 0, 0, [.2, .14, .1]], [.165, .115, .115, 0, 0, [.3, .16, .1]], [.2, .1, .1], [.235, .05, .05], [.245, .01, .01]], [.5, .25, .15], 0, M.HAUT, 8)];
// ---- Schlafstätten, je Art eine eigene. Maße in Feldern, Kopf bei -z. ----
const STROH = [.44, .34, .16], FELL = [.2, .135, .085], FELL2 = [.13, .1, .08], TUCHR = [.24, .04, .045], ERDE = [.13, .1, .07], SARG = [.16, .1, .07];
const kissen = (c, z = -.3, y = .12) => ball(0, y, z, .2, .055, .11, c, 0, M.TUCH, 7);
const kerze = (x, z, y = 0) => [rund([[y, .022, .022, z, x], [y + .1, .018, .018, z, x]], [.55, .5, .4], 0, M.HAUT, 5), glied([[x, y + .1, z, .01], [x, y + .15, z, .002]], [1.6, .9, .25], 4, M.MATT, 4)];
const fels2 = (x, z, r, h, c) => rund([[0, r, r * .9, z, x], [h * .6, r * .85, r * .8, z, x], [h, r * .35, r * .3, z, x]], c, 0, M.MATT, 6);
// ---- Neue Fallen ----
const wuerfel = [block(-.03, .018, 0, .032, .032, .032, [.62, .58, .48], 0, M.BEIN, { r: [0, .5, 0] }), block(.03, .018, .02, .032, .032, .032, [.62, .58, .48], 0, M.BEIN, { r: [0, 1.1, 0] }), ...[[-.03, .036, 0], [.024, .036, .014], [.036, .036, .026]].map(([x, y, z]) => block(x, y, z, .008, .004, .008, B, 0, M.MATT)), rund([[0, .034, .034, -.05, -.02], [.075, .04, .04, -.05, -.02]], [.2, .12, .08], 0, M.LEDER, 7)];
// ---- Gym: Hantelbank, Kniebeugenständer, Sandsack, Gewichte. Die Langhantel liegt frei, wenn niemand sie stemmt. ----
const POLSTER = [.34, .07, .06], RAHMEN2 = [.2, .19, .21], SCHEIBE = [.13, .13, .14];
const hantelbank = [[0, .17, .04, .15, .045, .58, POLSTER, 0], [0, .135, .04, .1, .03, .54, RAHMEN2, 0], ...[-.2, .26].map(z => [0, .07, z, .07, .14, .05, RAHMEN2, 0]), [0, .012, -.2, .3, .024, .06, RAHMEN2, 0], [0, .012, .26, .3, .024, .06, RAHMEN2, 0], ...[-1, 1].flatMap(s => [[s * .22, .2, -.24, .035, .4, .035, STEEL, 0], [s * .22, .41, -.215, .05, .02, .06, STEEL, 0], [s * .22, .015, -.24, .06, .03, .16, RAHMEN2, 0]])];
const hantel = [glied([[-.42, 0, 0, .011], [.42, 0, 0, .011]], [.5, .5, .54], 0, M.METALL, 6), ...[-1, 1].flatMap(s => [[.27, .105], [.31, .105], [.35, .075]].map(([x, r]) => glied([[s * x, 0, 0, r], [s * (x + .028), 0, 0, r]], SCHEIBE, 0, M.METALL, 12)))];
const staenderk = [...[-1, 1].flatMap(s => [[s * .24, .36, -.2, .04, .72, .04, RAHMEN2, 0], [s * .24, .015, -.08, .06, .03, .4, RAHMEN2, 0], [s * .24, .43, -.165, .045, .02, .07, STEEL, 0]]), [0, .7, -.2, .5, .035, .035, RAHMEN2, 0]];
const galgen = [[0, .015, -.2, .44, .03, .36, RAHMEN2, 0], [0, .5, -.34, .06, 1, .06, RAHMEN2, 0], [0, .985, -.15, .05, .04, .42, RAHMEN2, 0], [0, .86, -.29, .035, .24, .035, RAHMEN2, 0]];
const sandsack = [glied([[0, .5, 0, .008], [0, .36, 0, .012]], EISEN, 0, M.METALL, 4), rund([[-.02, .05, .05], [0, .085, .085], [.16, .095, .095], [.32, .085, .085], [.36, .03, .03]], [.3, .17, .1], 0, M.LEDER, 9), rund([[.13, .098, .098], [.17, .098, .098]], [.14, .04, .035], 0, M.LEDER, 9)];
const gewichte = [...[[-.2, .1, .095], [-.2, .14, .08], [-.19, .18, .06]].map(([x, y, r]) => rund([[y - .098, r, r, -.18, x], [y - .062, r, r, -.18, x]], SCHEIBE, 0, M.METALL, 11)), ...[[.12, -.2, 1], [.28, -.14, .8]].flatMap(([x, z, k]) => [ball(x, .055 * k, z, .055 * k, .055 * k, .055 * k, SCHEIBE, 0, M.METALL, 7), glied([[x - .03 * k, .09 * k, z, .009], [x, .145 * k, z, .01], [x + .03 * k, .09 * k, z, .009]], SCHEIBE, 0, M.METALL, 5)]), [.02, .008, .16, .5, .016, .3, [.12, .05, .05], 0]];
// ---- Schlachterei: Hackklotz und Hakenrahmen ----
const hackblock = [rund([[0, .2, .18], [.05, .185, .165], [.26, .19, .17], [.28, .2, .18]], [.33, .22, .14], 0, M.HAAR, 9), rund([[.281, .15, .13, .01, -.02], [.287, .13, .11, .01, -.02]], [.24, .03, .025], 0, M.LEDER, 8), [.22, .02, .2, .2, .012, .14, [.2, .02, .02], 0], [-.24, .06, .18, .16, .12, .14, WOOD, 0], [-.24, .125, .18, .13, .02, .11, [.3, .05, .05], 0]];
const beil = [[0, .11, 0, .012, .13, .17, STEEL, 0], [0, .05, 0, .008, .02, .17, [.72, .74, .78], 0], glied([[0, .15, -.08, .014], [0, .17, -.26, .012]], WOOD, 0, M.HAAR, 5)];
const haken = [...[-1, 1].flatMap(s => [[s * .42, .42, -.1, .05, .84, .05, BALKEN0, 0], [s * .42, .02, -.1, .07, .04, .3, BALKEN0, 0]]), [0, .84, -.1, .92, .05, .06, BALKEN0, 0], ...[-.27, -.09, .09, .27].flatMap(x => [glied([[x, .82, -.1, .005], [x, .72, -.1, .005]], EISEN, 0, M.METALL, 4), glied([[x, .72, -.1, .006], [x, .68, -.075, .006], [x, .665, -.1, .006], [x, .68, -.12, .002]], STEEL, 0, M.METALL, 4)]), [0, .008, -.1, .5, .012, .26, [.19, .02, .02], 0]];
const haelfte = [glied([[0, 0, 0, .012], [0, -.05, 0, .045, .03], [0, -.18, .01, .06, .042], [0, -.3, 0, .05, .036], [0, -.36, 0, .014]], [.42, .1, .09], 0, M.HAUT, 7), ...[-.12, -.17, -.22].map(y => glied([[-.05, y, .03, .006], [.05, y - .012, .03, .006]], BONE, 0, M.BEIN, 4)), glied([[0, -.34, 0, .012], [0, -.41, 0, .01]], BONE, 0, M.BEIN, 4)];
// ---- Barrikaden: ein Drittel Feld hoch, quer zum Weg ----
// Weihekreis um den Eingang der Helden: flache Rune über fünf Felder, Kerzen in den Ecken
const LICHTGOLD = [1.02, .78, .36];
const kreisband = (r, d, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; return glied([[Math.cos(a) * r, .012, Math.sin(a) * r, .003, d], [Math.cos(b) * r, .012, Math.sin(b) * r, .003, d]], LICHTGOLD, 0, M.MATT, 4); });
const weihe = [...kreisband(2.25, .022, 28), ...kreisband(1.95, .012, 28), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const a = i * Math.PI / 4 + .2, r = 2.1; return [glied([[Math.cos(a) * (r - .1), .012, Math.sin(a) * (r - .1), .003, .012], [Math.cos(a) * (r + .1), .012, Math.sin(a) * (r + .1), .003, .012]], LICHTGOLD, 0, M.MATT, 4)]; }), ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [rund([[0, .05, .05, b * 2.15, a * 2.15], [.03, .04, .04, b * 2.15, a * 2.15]], STEINE, 0, M.MATT, 6), ...kerze(a * 2.15, b * 2.15, .03)]))];
// ---- Kraut: Lampen, Leine, Hebel, Tüte. Pflanzen stehen in einrichtung.js ----
const STIEL = [.34, .44, .18], LILA = [1.15, .4, 1.5];
// Stativ mit zwei violetten Röhren, schmal genug, um von oben nicht zu verdecken
const growlampe = [glied([[-.44, 0, -.42, .016], [-.44, .86, -.42, .012]], EISEN, 0, M.METALL, 5), rund([[0, .07, .07, -.42, -.44], [.03, .05, .05, -.42, -.44]], EISEN, 0, M.METALL, 7), glied([[-.44, .85, -.42, .011], [.3, .87, -.06, .009]], EISEN, 0, M.METALL, 4), ...[-.14, .1].map(z => block(0, .84, z, .72, .018, .05, [.12, .11, .13], 0, M.METALL)), ...[-.14, .1].map(z => glied([[-.34, .826, z, .014], [.34, .826, z, .014]], LILA, 0, M.MATT, 5)), glied([[-.04, .85, -.2, .008], [-.04, .85, .14, .008]], EISEN, 0, M.METALL, 4)];
const leine = [...[-1, 1].flatMap(s => [glied([[s * .45, 0, 0, .024], [s * .45, .8, 0, .02]], BALKEN0, 0, M.HAAR, 6), glied([[s * .45, .74, -.24, .014], [s * .45, .76, .24, .014]], BALKEN0, 0, M.HAAR, 5), rund([[0, .06, .1, 0, s * .45], [.03, .045, .08, 0, s * .45]], BALKEN0, 0, M.HAAR, 6)]), ...[-.2, .2].map(z => glied([[-.45, .765, z, .006], [0, .735, z, .006], [.45, .765, z, .006]], [.5, .42, .28], 0, M.TUCH, 4))];
// Hebel: links die Münze für den Export, rechts der Krug für die Bar
const hebelfuss = [rund([[0, .17, .13], [.04, .16, .12], [.06, .11, .085], [.34, .095, .075], [.36, .2, .1], [.42, .2, .1], [.44, .17, .08]], STEINE, 0, M.MATT, 8), block(0, .39, .1, .34, .05, .012, GOLD, 0, M.METALL), rund([[.44, .03, .06], [.47, .024, .05]], EISEN, 0, M.METALL, 7),
  glied([[-.15, .47, .02, .045], [-.15, .47, .036, .045]], [1.05, .74, .2], 0, M.METALL, 10), block(.145, .475, .025, .055, .075, .05, [.5, .34, .18], 0, M.HAAR), block(.145, .52, .025, .062, .018, .056, [.8, .76, .66], 0, M.HAUT), block(.185, .475, .025, .02, .045, .015, [.4, .26, .14], 0, M.HAAR)];
const hebelarm = s => [glied([[0, .45, 0, .018], [s * .15, .72, 0, .014]], STEEL, 0, M.METALL, 6), ball(s * .165, .75, 0, .045, .045, .045, s < 0 ? [1.2, .75, .15] : [.45, 1.05, .2], 0, M.MATT, 8)];
const kandelaber = [rund([[0, .09, .09], [.02, .07, .07], [.04, .02, .02]], EISEN, 0, M.METALL, 8), glied([[0, .03, 0, .014], [0, .42, 0, .011]], EISEN, 0, M.METALL, 6), glied([[-.11, .43, 0, .008], [-.06, .37, 0, .009], [0, .36, 0, .011], [.06, .37, 0, .009], [.11, .43, 0, .008]], EISEN, 0, M.METALL, 5), ...[[-.11, .43], [0, .43], [.11, .43]].flatMap(([x, y]) => [rund([[y, .026, .026, 0, x], [y + .012, .022, .022, 0, x]], EISEN, 0, M.METALL, 6), rund([[y + .01, .016, .016, 0, x], [y + .075, .013, .013, 0, x]], [.6, .55, .44], 0, M.HAUT, 5), glied([[x, y + .075, 0, .011], [x, y + .125, 0, .002]], [1.7, 1, .3], 4, M.MATT, 4)])];
// Tüte: Mundstück im Ursprung, Glut vorn
const tuete = [glied([[0, 0, 0, .008], [0, .002, .05, .011], [0, .004, .1, .015]], [.8, .77, .68], 0, M.TUCH, 6), glied([[0, .004, .1, .015], [0, .004, .118, .009]], [1.7, .55, .12], 0, M.MATT, 6)];
// ---- Schmiede: Werkbank mit Schraubstock und Zahnrädern, Schleifstein, Kiste mit Bauteilen ----
const zahnrad = (x, y, z, r, c = [.36, .27, .14]) => [glied([[x, y, z - .012, r], [x, y, z + .012, r]], c, 0, M.METALL, 9), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => block(x + Math.cos(i * .785) * r, y + Math.sin(i * .785) * r, z, r * .34, r * .34, .022, c, 0, M.METALL, { r: [0, 0, i * .785] }))];
const werkbank = [[0, .3, 0, .82, .06, .42, [.4, .26, .15], 0], ...[-1, 1].flatMap(a => [-1, 1].map(b => [a * .35, .14, b * .15, .07, .28, .07, WOOD, 0])), [0, .1, 0, .66, .03, .3, WOOD, 0], [0, .55, -.2, .82, .46, .03, [.3, .2, .12], 0],
  [.28, .37, .12, .1, .1, .12, STEEL, 0], [.28, .42, .19, .11, .06, .03, STEEL, 0], glied([[.28, .38, .2, .01], [.28, .38, .28, .01]], [.4, .4, .43], 0, M.METALL, 5), glied([[.23, .38, .28, .007], [.33, .38, .28, .007]], [.4, .4, .43], 0, M.METALL, 4), ...zahnrad(-.22, .62, -.17, .075), ...zahnrad(-.09, .55, -.17, .05, [.3, .3, .33]), [.1, .62, -.175, .03, .2, .02, STEEL, 0], [.1, .71, -.175, .1, .05, .03, STEEL, 0], [.2, .58, -.175, .02, .24, .015, WOOD, 0], [-.24, .345, .06, .2, .03, .16, [.62, .58, .48], 0], ...zahnrad(-.02, .345, .1, .04).map(b => neigeX(b, -.02, .345, .1))];
const schleifstein = [...[-1, 1].map(s => [s * .11, .17, 0, .05, .34, .1, WOOD, 0]), [0, .03, 0, .32, .05, .3, WOOD, 0], glied([[-.05, .33, 0, .2], [.05, .33, 0, .2]], [.42, .4, .38], 0, M.MATT, 13), glied([[-.2, .33, 0, .014], [.2, .33, 0, .014]], EISEN, 0, M.METALL, 5), glied([[.2, .33, 0, .012], [.2, .24, .05, .012], [.27, .24, .05, .011]], EISEN, 0, M.METALL, 5), [0, .09, .16, .18, .08, .12, WOOD, 0], [0, .125, .16, .15, .02, .1, [.1, .16, .2], 0]];
const teilekiste = [[0, .1, 0, .42, .2, .3, WOOD, 0], [0, .1, 0, .44, .03, .32, EISEN, 0], [0, .205, 0, .36, .02, .24, B, 0], ...zahnrad(-.08, .25, .02, .06).map(b => b), ...zahnrad(.09, .23, -.04, .05, [.3, .3, .33]), glied([[-.16, .22, -.08, .012], [.16, .27, .07, .012]], STEEL, 0, M.METALL, 5)];
const feuer = [ball(0, 0, 0, .09, .09, .1, [1.6, .75, .18], 0, M.MATT), ball(0, 0, .05, .05, .05, .07, [1.8, 1.3, .5], 0, M.MATT), glied([[0, 0, -.02, .08], [0, .01, -.14, .055], [.01, .02, -.27, .003]], [1.3, .35, .07], 4, M.MATT)];
const spore = [ball(0, 0, 0, .07, .07, .07, [1.05, .75, .22], 0, M.MATT, 5), ball(.07, .05, -.05, .03, .03, .03, [1.05, .45, .25], 0, M.MATT, 4)];
const tinte = [glied([[0, 0, .12, .006], [0, 0, .04, .045], [0, 0, -.08, .035], [0, 0, -.2, .003]], [.6, .35, 1.4], 0, M.MATT, 6)];
const fluch = [ball(0, 0, 0, .055, .055, .06, [.35, 1.15, .2], 0, M.MATT, 5), ...[0, 1, 2].map(i => glied([[Math.cos(i * 2.1) * .04, Math.sin(i * 2.1) * .04, 0, .022], [Math.cos(i * 2.1 + .9) * .08, Math.sin(i * 2.1 + .9) * .08, -.1, .014], [Math.cos(i * 2.1 + 1.8) * .05, Math.sin(i * 2.1 + 1.8) * .05, -.22, .002]], [.2, .5, 1.05], 4, M.MATT, 4))];
const licht = [glied([[0, 0, .16, .003], [0, 0, 0, .035], [0, 0, -.22, .003]], [1.35, 1.1, .6], 0, M.MATT, 6), ...[0, 1].map(i => glied([[i ? .09 : 0, i ? 0 : .09, 0, .003], [0, 0, 0, .012], [i ? -.09 : 0, i ? 0 : -.09, 0, .003]], [1.2, .9, .4], 0, M.MATT, 4))];
const pfeil = [[0, 0, 0, .025, .025, .36, WOOD, 0], [0, 0, .2, .06, .02, .06, STEEL, 0], [0, 0, -.16, .08, .01, .08, BONE, 0]];
// Zelle: Gitter auf zwei Seiten, Pritsche, Kugel
// Türen: Angel im Ursprung, Blatt nach +x
// Waren, wie sie getragen und gelagert werden
const HUT = [.72, .34, .2], FLEISCH = [.55, .16, .14], ROH = [.68, .28, .24];
// Aufgehängte Stücke
const EISEN2 = [.15, .14, .16], EISEN3 = [.25, .23, .25];
// Folterkammer: Streckbank, Kreuz, Kitzelstuhl und Kohlebecken
const BALKEN = [.31, .19, .11], BALKEN2 = [.23, .14, .08], BLUTIG = [.2, .02, .02];
const bank = [[0, .125, 0, .27, .04, .66, BALKEN, 0], ...[-1, 1].flatMap(a => [-1, 1].map(b => [a * .11, .06, b * .27, .05, .12, .05, BALKEN2, 0])), [0, .16, -.34, .36, .06, .06, EISEN, 0], [0, .16, .34, .36, .06, .06, EISEN, 0],
  [.21, .16, -.34, .03, .24, .05, BALKEN, 0], [.21, .16, -.34, .03, .05, .24, BALKEN, 0], [-.07, .17, -.27, .018, .018, .12, BONE, 0], [.07, .17, -.27, .018, .018, .12, BONE, 0], [-.05, .17, .25, .018, .018, .14, BONE, 0], [.05, .17, .25, .018, .018, .14, BONE, 0], [.03, .147, .02, .17, .006, .24, BLUTIG, 0], [.13, .1, .04, .008, .08, .06, BLUTIG, 0]];
const kreuz = [[0, .03, -.17, .46, .06, .2, BALKEN2, 0], ...[-3, -2, -1, 0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [s * i * .062, .29 + i * .075, -.17 + s * .012, .085, .1, .05, i & 1 ? BALKEN : BALKEN2, 0])), ...[-1, 1].flatMap(s => [[s * .17, .49, -.13, .06, .035, .05, STEEL, 0], [s * .14, .12, -.13, .06, .035, .05, STEEL, 0]]), [.02, .064, -.06, .2, .006, .16, BLUTIG, 0]];
const stuhl = [[0, .1, -.06, .22, .035, .22, BALKEN, 0], [0, .25, -.18, .22, .3, .035, BALKEN2, 0], ...[-1, 1].flatMap(a => [-1, 1].map(b => [a * .09, .05, -.06 + b * .09, .035, .1, .035, BALKEN2, 0])), [-.13, .17, -.07, .03, .03, .2, BALKEN, 0], [.13, .17, -.07, .03, .03, .2, BALKEN, 0], [0, .33, -.155, .16, .03, .02, HIDE, 0],
  [0, .08, .17, .3, .16, .045, BALKEN2, 0], [0, .17, .17, .3, .03, .055, EISEN, 0]];
const feder = [[0, 0, 0, .012, .2, .012, BONE, 0], [0, .06, 0, .055, .15, .014, [.86, .84, .8], 0], [0, .15, 0, .035, .05, .012, [.7, .3, .5], 0]];
const becken = [[0, .1, 0, .05, .2, .05, EISEN, 0], [0, .015, 0, .2, .03, .2, EISEN, 0], [0, .22, 0, .24, .06, .24, EISEN2, 0], [0, .255, 0, .18, .03, .18, [2, .6, .1], 0], [0, .3, 0, .1, .1, .1, [2.3, 1.1, .3], 4], [.07, .34, .05, .014, .22, .014, STEEL, 0], [-.06, .33, -.04, .014, .2, .014, STEEL, 0], [.07, .46, .05, .05, .02, .02, STEEL, 0]];
// Augenpaar im Dunkeln
const augen = [[-.028, 0, 0, .022, .016, .01, [2.2, 1.5, .25], 0], [.028, 0, 0, .022, .016, .01, [2.2, 1.5, .25], 0]];
const cube = c => [[0, 0, 0, 1, .4, 1, c, 0]], krume = (c, m = M.MATT) => [ball(0, 0, 0, .55, .42, .5, c, 0, m, 4)];

// Banner am Sammelpunkt: Tuch über dem Querholz, Schädel obenauf
const banner = [fels(0, 0, .16, .09, STEINE2), glied([[0, 0, 0, .022], [0, 1.02, 0, .018]], WOOD, 0, M.HAAR), glied([[-.2, .94, .01, .012], [.2, .94, .01, .012]], EISEN, 0, M.METALL, 5), rund([[.3, .01, .006, .03, .02], [.38, .11, .008, .035, .01, [.12, .02, .02]], [.6, .15, .009, .03, 0], [.94, .17, .01, .016]], [.24, .035, .035], 0, M.TUCH, 8),
  rund([[.62, .035, .006, .04], [.66, .06, .006, .04], [.74, .062, .006, .036], [.8, .035, .006, .034]], [.42, .37, .28], 0, M.TUCH, 7), ...[-1, 1].map(s => block(s * .026, .715, .045, .026, .026, .008, B, 0, M.MATT)), ...BAUTEN.gebein.slice(0, 13).map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0], e[1] + 1.0, e[2], ...e.slice(3)])) }))];

export const MODELS = {
  ...FIGUREN, ...NEUES, moder: DINGE.rest, glas2: NEUES.glas, glasp2: NEUES.glasp, wuerfel, ...LORDWAFFEN, ...RUESTUNG, ...DINGE, ...BAUTEN, leuchtpilz, leuchter, stalaktit, kette, webe, pilz, hantelbank, hantel, staenderk, galgen, sandsack, gewichte, weihe, growlampe, leine, hebelfuss, hebel0: hebelarm(-1), hebel1: hebelarm(1), kandelaber, tuete, hackblock, beil, haken, haelfte, werkbank, schleifstein, teilekiste,
  bank, kreuz, stuhl, feder, becken, augen,
  feuer, spore, tinte, pfeil, fluch, licht, banner, blut: [ball(0, 0, 0, .6, .75, .6, [.34, .02, .02], 0, M.LEDER, 4)], lache: [[0, .012, 0, .34, .01, .28, [.2, .02, .02], 0], [.14, .012, .1, .16, .008, .14, [.17, .015, .015], 0], [-.15, .012, -.08, .13, .008, .16, [.18, .02, .02], 0], [.02, .012, -.2, .07, .008, .08, [.2, .02, .02], 0]], staub: krume([.3, .26, .22]), funke: krume([1.5, .6, .15]), splitter: krume([.55, .95, 1.35]), muenze: cube([1.3, .95, .3]), knochen: krume([.5, .45, .36], M.BEIN), schleim: krume([.34, .46, .16], M.HAUT), rauch: krume([.42, .46, .4], M.MATT), schatten: krume([.6, .2, 1.4]), ader: krume([1.5, .16, .1]),
};
export const UNIT_MODEL = { 0: 'lord', 1: 'wuehler', 2: 'schrat', 3: 'morchling', 4: 'daemon', 5: 'hexer', 6: 'rostknecht', 7: 'zellengeist', 8: 'domina', 9: 'ork', 10: 'hexe', 11: 'nachtmahr', 12: 'schurke', 13: 'dunkelritter', 16: 'landsknecht', 17: 'wilderer', 18: 'langfinger', 19: 'feldscherin', 20: 'stollenbrecher', 21: 'hexenmeisterin', 22: 'paladin', 23: 'soldat', 24: 'ritter', 25: 'priester', 26: 'engel', 27: 'erzengel', 28: 'einhorn' };
export const SHOT_MODEL = { 0: 'feuer', 3: 'spore', 5: 'tinte', 10: 'fluch', 17: 'pfeil', 19: 'spore', 21: 'tinte', 25: 'licht', 30: 'feuer', 31: 'kugel' };
/** Vierbeiner haben keine Arme und fallen auf die Seite */
export const VIERBEINER = new Set([11, 28]);
/** Maßstab aller Figuren gegenüber ihrem Modell */
export const SCALE = .4;
/** Höhe und Gelenke je Figur: h, hip, sh, sx */
export const LEIB = Object.fromEntries(Object.entries(UNIT_MODEL).map(([k, m]) => [k, KOERPER[m]]));
export const HEIGHT = Object.fromEntries(Object.entries(LEIB).map(([k, b]) => [k, b.h]));
/** Griff je Figur: x, y, z, Ruhewinkel der Waffe (0 zeigt nach oben, 1.57 nach vorn), Klinge von, bis */
export const GRIFF = Object.fromEntries(Object.entries(LEIB).map(([k, b]) => [k, b.griff]));

/** Alte Quader und runde Körper zu einer Liste von Körpern machen. Flammen werden Zungen, bunte Farben gedämpft. */
export function bauen(teile) {
  return teile.flatMap(b => {
    if (b.q) return [b];
    const [x, y, z, w, h, d, c, t] = b, hell = Math.max(...c) > 1, L = c[0] * .3 + c[1] * .59 + c[2] * .11;
    if (t === 4) return flamme(x, y - h / 2, z, h * 1.3, Math.max(w, d) * .55, c.map(v => Math.min(v, 1.7)), w > .1 ? 4 : 1);
    return [block(x, y, z, w, h, d, hell ? c.map(v => Math.min(v, 1.7)) : c.map(v => (v + (L - v) * .28) * .74), t, c === STEEL || c === GOLD || c === EISEN || c === EISEN2 || c === EISEN3 ? M.METALL : c === HIDE ? M.LEDER : c === BONE || c === ALT ? M.BEIN : M.MATT)];
  });
}
