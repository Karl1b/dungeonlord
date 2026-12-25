// Alle Figuren zusammengeführt, dazu die Hand des Bösen, die Ausrüstung des Lords und Zeichen über den Köpfen.
import { schlauch, rund, glied, block, ball, neige, groesser, spiegel, beide, dunkler, LEDERB, kopf, totenkopf, HAND, leib, guertel, harnisch, schulter, beinzeug, topfhelm, schaller, stange, amArm, rundschild, MATT, METALL, TUCH, LEDER, HAUT, BEIN, HAAR, EISEN, BRUNIERT, BRONZE, MESSING, ROST, ROST2, LEDERS, HOLZ, KNOCHEN2, HAUTB, NACHTBLAU } from './formen.js';
import { KREATUREN, LEDERN } from './kreaturen.js';
import { HELDEN } from './helden.js';
export { rund, glied, ball, block, flamme, totenkopf, groesser, koerper, viereck, schlauch, M } from './formen.js';
const F = { ...KREATUREN, ...HELDEN };
// ---- Die Hand des Bösen: liegt waagerecht, Finger nach +z. Finger sind Teil 3, der Daumen Teil 5, Gelenke auf Höhe der Knöchel. ----
const KLAUE = [.1, .085, .095], KLAUE2 = [.2, .185, .2], NAGEL = [.32, .28, .22];
const finger = (x, l, r, s) => [
  ball(x, .5, .0, r * 1.25, r * 1.2, r * 1.25, KLAUE2, 0, METALL), glied([[x, .5, 0, r * 1.1], [x + s * .01, .515, l * .22, r], [x + s * .02, .5, l * .44, r * .9]], KLAUE, 3, METALL, 7), ball(x + s * .02, .5, l * .45, r * 1.02, r, r * 1.02, KLAUE2, 3, METALL), glied([[x + s * .02, .5, l * .44, r * .88], [x + s * .03, .465, l * .72, r * .75], [x + s * .03, .425, l * .86, r * .62]], KLAUE, 3, METALL, 7),
  glied([[x + s * .03, .43, l * .84, r * .6], [x + s * .032, .385, l * .98, r * .4], [x + s * .034, .32, l * 1.06, r * .04]], NAGEL, 3, BEIN, 5)];
F.hand = { h: 1, hip: .5, sh: .5, sx: .001, g: [0, .5, 0], w: 0, k: [0, 0], l: [
  glied([[0, .5, .02, .15, .06], [0, .515, -.14, .165, .075], [0, .51, -.3, .13, .075], [0, .5, -.4, .085, .07]], KLAUE, 0, LEDER, 10), ...[-.1, -.035, .035, .1].map((x, i) => glied([[x, .56, .0, .018], [x * .9, .585, -.16, .024], [x * .7, .57, -.32, .012]], KLAUE2, 0, METALL, 5)), rund([[.535, .05, .05, -.17], [.59, .035, .035, -.17], [.6, .01, .01, -.17]], [1.15, .1, .06], 0, MATT, 7), rund([[.55, .07, .07, -.17], [.575, .062, .062, -.17]], BRONZE, 0, METALL, 9),
  ...finger(-.125, .3, .033, -1), ...finger(-.042, .36, .036, -.4), ...finger(.042, .37, .036, .4), ...finger(.122, .32, .033, 1),
  glied([[.13, .49, -.22, .046], [.2, .47, -.12, .04], [.235, .45, -.02, .035]], KLAUE, 5, METALL, 7), glied([[.235, .45, -.03, .034], [.23, .42, .06, .028]], KLAUE, 5, METALL, 7), glied([[.23, .425, .05, .024], [.215, .38, .12, .014], [.2, .33, .14, .002]], NAGEL, 5, BEIN, 5),
  // Stulpe mit Zacken, dahinter verliert sich der Arm im Dunst
  glied([[0, .5, -.36, .1, .085], [0, .505, -.5, .13, .12], [0, .505, -.54, .15, .14]], KLAUE2, 0, METALL, 11), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * .898; return glied([[Math.cos(a) * .13, .505 + Math.sin(a) * .12, -.5, .016], [Math.cos(a) * .2, .505 + Math.sin(a) * .18, -.6, .001]], BRONZE, 0, METALL, 4); }), glied([[0, .5, -.5, .09, .08], [0, .49, -.72, .08, .07], [0, .47, -.92, .02]], [.06, .035, .05], 0, TUCH, 8),
] };
export const FIGUREN = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, groesser(f.l, f.h)]));
/** Höhe, Gelenke und Griff je Figur, in Modellmaßen */
export const KOERPER = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, { h: f.h, hip: f.hip * f.h, sh: f.sh * f.h, sx: f.sx * f.h, griff: [...(f.g ?? HAND).map(v => v * f.h), f.w, f.k[0] * f.h, f.k[1] * f.h] }]));

// ---- Sichtbare Ausrüstung des Lords ----
// Fünf Waffenarten in vier Güten: Metall, Schneide, Zierrat
const GUT = [[ROST, [.36, .2, .13], BRONZE], [[.24, .23, .23], [.34, .33, .33], EISEN], [[.36, .37, .41], [.5, .52, .56], MESSING], [[.12, .1, .14], [1.05, .28, 1.35], KNOCHEN2]];
const klingeL = (l, w, [m, e, z], g, griff = .12) => [stange(-griff * .6, .04, .013, LEDERS), ball(0, -griff * .7, 0, .018, .018, .018, z, 6, METALL), block(0, .05, 0, .03, .022, .16 + g * .02, z, 6), block(0, .05 + l * .45, 0, .014, l * .9, w, m, 6, METALL, { o: [.65, .75] }), ...[-1, 1].map(s => block(0, .05 + l * .44, s * w * .44, .006, l * .86, w * .16, e, 6, g > 2 ? MATT : METALL)), block(0, .05 + l * .95, 0, .008, l * .12, w * .7, e, 6, g > 2 ? MATT : METALL, { o: [.4, .06] }), ...(g > 2 ? [...[-1, 1].map(s => glied([[0, .05, s * .08, .012], [0, .1, s * .1, .002]], z, 6, BEIN, 4)), ball(0, .06, 0, .024, .026, .024, KNOCHEN2, 6, BEIN)] : [])];
const WAFFEN = [
  (c, g) => klingeL(.62, .058, c, g),
  (c, g) => [...klingeL(.95, .095, c, g, .3), block(0, .2, 0, .026, .1, .06, c[0], 6)],
  ([m, e, z], g) => [stange(-.14, .5, .017), glied([[0, .42, 0, .022], [0, .46, 0, .05], [0, .56, 0, .056], [0, .62, 0, .03], [0, .66, 0, .004]], m, 6, METALL, 7), ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.047; return block(Math.cos(a) * .058, .51, Math.sin(a) * .058, .012, .13, .05, e, 6, g > 2 ? MATT : METALL, { r: [0, 1.571 - a, 0], o: [1, .5] }); }), glied([[0, .06, 0, .02], [0, .1, 0, .02]], z, 6, METALL)],
  ([m, e, z], g) => [stange(-.48, .86, .014), glied([[0, .8, 0, .02], [0, .87, 0, .014]], z, 6, METALL), block(0, .97, 0, .012, .22, .07, m, 6, METALL, { o: [.4, .06] }), block(0, .95, 0, .016, .16, .018, e, 6, g > 2 ? MATT : METALL), ...(g > 1 ? [-1, 1].map(s => glied([[0, .84, s * .01, .012], [0, .86, s * .07, .008], [0, .93, s * .085, .001]], m, 6, METALL, 4)) : [])],
  (c, g) => { const l = klingeL(.32, .045, c, g, .09); return [...l, ...spiegel(l).map(b => ({ ...b, t: 5, links: true }))]; },
];
const HL = HAND.map(v => v * F.lord.h), hin = (l, h) => l.map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0] + h[0], e[1] + h[1], e[2] + h[2], ...e.slice(3)])) }));
export const LORDWAFFEN = Object.fromEntries(WAFFEN.flatMap((w, a) => GUT.map((c, g) => [`waffe${a}${g}`, w(c, g).flatMap(b => hin(b.links ? neige([b], [0, 0, 0], [1.57, 0, 0]) : [b], b.links ? [-HL[0], HL[1], HL[2]] : HL))])));
/** Reichweite der Klinge ab Griff: Ansatz und Spitze */
export const KLINGEN = [[.12, .68], [.2, 1.04], [.42, .64], [.84, 1.07], [.08, .38]];
const lordG = l => groesser(l, F.lord.h), [ax, ay, az] = amArm(1);
const schildL = (c, rand, k, form) => schlauch(form.map(([h, w]) => [[ax + .004, ay + h * k, az], [.014, 0, 0], [0, 0, w * k]]), 10, c, 5, rand);
export const RUESTUNG = {
  schild1: lordG(rundschild([.2, .13, .08], ROST2, 1, .18)),
  schild2: lordG([schildL([.17, .17, .19], METALL, 1.1, [[.2, .11], [.1, .13], [-.08, .11], [-.24, .01]]), schlauch([[.17, .09], [.08, .108], [-.07, .09], [-.2, .008]].map(([h, w]) => [[ax + .014, ay + h * 1.1, az], [.012, 0, 0], [0, 0, w * 1.1]]), 10, [.19, .035, .035], 5, TUCH), ball(ax + .03, ay + .03, az, .02, .045, .045, BRONZE, 5, METALL), glied([[ax + .024, ay + .2, az, .008], [ax + .03, ay - .22, az, .005]], BRONZE, 5, METALL, 4)]),
  schild3: lordG([schildL([.1, .09, .11], METALL, 1.2, [[.22, .1], [.12, .14], [-.06, .12], [-.27, .01]]), ...neige(groesser(totenkopf(0, [1.4, .2, .08]).map(b => ({ ...b, t: 5 })), 1.7), [0, 0, 0], [0, 1.571, 0], [ax + .01, ay - .06, az]), ...[-1, 1].map(s => glied([[ax + .01, ay + .2, az + s * .1, .02], [ax + .03, ay + .3, az + s * .15, .014], [ax + .02, ay + .39, az + s * .13, .002]], KNOCHEN2, 5, BEIN))]),
  helm1: lordG([...schaller([.2, .19, .19]).map(b => b), ...neige(schaller([.2, .19, .19]), [0, .85, 0], [0, 0, 0], [0, .004, 0]).slice(0, 1)]),
  helm2: lordG([...neige(groesser(topfhelm([.12, .11, .13]), 1.12, [0, .845, 0]), [0, .85, 0], [0, 0, 0], [0, .006, 0]), block(0, .932, .082, .085, .009, .008, [1.4, .2, .07], 0, MATT), rund([[.985, .056, .064], [1.005, .06, .068]], MESSING, 0, METALL, 10), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * .8976; return glied([[Math.sin(a) * .056, 1.0, Math.cos(a) * .064, .01], [Math.sin(a) * .068, 1.075, Math.cos(a) * .078, .001]], MESSING, 0, METALL, 4); })]),
  panzer1: lordG([...groesser(harnisch([.25, .23, .23], 1.06), 1.02, [0, .7, 0]), ...schulter([.24, .22, .22], 1, 1.25), ...guertel(LEDERB, 1.06, .52, .08)]),
  panzer2: lordG([...groesser(harnisch([.13, .12, .145], 1.1), 1.04, [0, .7, 0]), ...schulter([.15, .135, .16], 1, 1.45), ...beinzeug([.13, .12, .145]), ...beide(s => [glied([[s * .15, .85, 0, .016], [s * .2, .93, -.01, .01], [s * .19, 1.0, .01, .001]], KNOCHEN2, s < 0 ? 3 : 5, BEIN), glied([[s * .1, .845, .05, .007], [s * .175, .825, .055, .007]], MESSING, s < 0 ? 3 : 5, METALL, 4)]), block(0, .69, .1, .012, .13, .01, MESSING), block(0, .72, .102, .07, .012, .01, MESSING)]),
};

// ---- Dinge, die nicht mehr aus Klötzen bestehen sollen ----
const HERZF = [.62, .045, .04], HERZ2 = [.34, .03, .035];
const ader = (l, r) => glied(l.map((p, i) => [...p, r * (1 - i / l.length * .6)]), [.2, .03, .06], 0, HAUT, 5);
const herz = [
  rund([[-.4, .02, .02, .03, .03], [-.3, .13, .12, .02, .02, HERZ2], [-.14, .23, .19, 0, .01], [.04, .28, .22, -.01], [.18, .26, .21, -.02, -.01], [.29, .16, .14, -.02, -.02, HERZ2], [.33, .06, .06, -.02, -.02]], HERZF, 0, HAUT, 12), ball(-.14, .16, .05, .14, .15, .14, [.55, .04, .04], 0, HAUT, 8), ball(.15, .19, .03, .13, .13, .13, [.5, .035, .04], 0, HAUT, 8),
  glied([[-.02, .24, 0, .085], [-.04, .38, 0, .075], [.03, .47, -.02, .07], [.13, .45, -.04, .062], [.17, .34, -.05, .05]], [.36, .05, .06], 0, HAUT, 8), glied([[-.13, .26, -.03, .055], [-.17, .42, -.02, .046], [-.15, .52, 0, .04]], [.2, .05, .11], 0, HAUT, 7), glied([[.02, .44, 0, .036], [.04, .56, .01, .03]], [.36, .05, .06], 0, HAUT, 6), glied([[.09, .45, -.03, .032], [.13, .55, -.02, .026]], [.36, .05, .06], 0, HAUT, 6),
  ader([[-.12, .2, .2], [-.05, .05, .225], [.02, -.1, .205], [.03, -.26, .14]], .022), ader([[-.05, .05, .225], [-.15, -.04, .18], [-.16, -.18, .13]], .015), ader([[.16, .14, .17], [.12, 0, .205], [.15, -.14, .15]], .016), ader([[.2, .15, -.12], [.1, 0, -.215], [.02, -.2, -.16]], .02), ader([[-.2, .1, -.12], [-.13, -.05, -.18], [-.05, -.24, -.12]], .016), ader([[.24, .02, .1], [.24, -.1, .02], [.15, -.22, .02]], .013)];
const M1 = [.5, .37, .14], M2 = [.34, .24, .08];
/** Haufen aus Münzen, dazu, was sonst noch hineingeriet */
const haufen = [rund([[0, .42, .4, 0, 0, dunkler(M2, .5)], [.05, .4, .38, 0, 0, M2], [.14, .29, .27, .01], [.24, .17, .16, .0, .03], [.31, .07, .07, 0, .03], [.33, .01, .01, 0, .03]], M1, 0, METALL, 11), ...[[.28, .12, .12], [-.2, .2, .08], [.05, .28, .14], [-.1, .22, -.17], [.2, .2, -.1], [-.33, .07, .1], [.36, .06, -.12], [.02, .11, .32], [-.24, .1, -.24], [.14, .1, -.32], [-.06, .3, .02], [.12, .17, .22]].map(([x, y, z], i) => block(x, y, z, .07, .016, .07, i % 3 ? [.56, .42, .17] : [.62, .5, .24], 0, METALL, { r: [i * .7 % 1 - .5, i, i * .4 % .8 - .4] })),
  block(-.18, .2, .2, .05, .05, .05, [.3, .03, .04], 0, METALL, { r: [.6, .5, 0] }), block(.24, .15, .2, .045, .045, .045, [.05, .2, .16], 0, METALL, { r: [.3, .9, .4] }), rund([[.2, .045, .045, -.12, .12], [.27, .03, .03, -.12, .12], [.3, .05, .05, -.12, .12], [.34, .055, .055, -.12, .12]], [.44, .33, .15], 0, METALL, 7), glied([[-.3, .1, .02, .012], [-.12, .3, .1, .012]], EISEN, 0, METALL, 4)];
/** Gefallener: liegt auf dem Rücken, die Rüstung bleibt */
const rest = groesser(neige([...leib({ bein: [[.16, .14, .12], TUCH], rumpf: [[.22, .2, .17], TUCH], hand: [HAUTB, HAUT] }), ...harnisch(dunkler(EISEN, .9)), ...kopf(HAUTB), ...schaller(dunkler(EISEN, .9))], [0, 0, 0], [-1.571, .15, 0], [0, .075, .45]).map(b => ({ ...b, t: 0 })), .85);
/** Der Lord auf dem Thron: dieselbe Gestalt, gebeugt */
const thronend = (() => {
  const q = F.lord.l.filter(b => ![1, 2].includes(b.t)), c = LEDERN, beine = beide(s => [glied([[s * .055, .48, 0, .056], [s * .075, .47, .12, .05], [s * .085, .46, .23, .042]], c, 0, LEDER), glied([[s * .085, .47, .22, .04], [s * .09, .3, .25, .036], [s * .09, .1, .23, .026]], BRUNIERT, 0, METALL), block(s * .092, .045, .27, .052, .05, .13, BRUNIERT, 0, METALL, { o: [.8, .7] })]);
  return [...q.filter(b => b.t === 0 && !(b.q.some(f => f.some(e => e[1] < .4)))), ...beine, ...beide(s => neige(q.filter(b => b.t === (s < 0 ? 3 : 5)), [s * .125, .79, 0], [-.55, 0, 0]))].map(b => ({ ...b, t: 0 }));
})();
export const sitz = hin(groesser(thronend, F.lord.h), [0, .36, .63]);
// ---- Zeichen über den Köpfen: Wünsche, Zorn, Freude. Flach, zur Kamera gedreht ----
const Z = (...l) => l, strich2 = (p, r, c) => glied(p.map(q => [q[0], q[1], 0, r]), c, 0, MATT, 4);
const zeichen = {
  z_gold: Z(rund([[-.05, .04, .012], [0, .062, .014], [.05, .04, .012]], [1.1, .78, .22], 0, MATT, 8), block(0, 0, .016, .012, .06, .004, [.4, .26, .06], 0, MATT)),
  z_fleisch: Z(glied([[-.05, -.03, 0, .02], [-.01, 0, 0, .05], [.04, .035, 0, .02]], [1.05, .3, .2], 0, MATT, 6), strich2([[.04, .035], [.085, .07]], .01, [1.05, 1, .85])),
  z_bier: Z(block(0, -.01, 0, .07, .08, .03, [1.05, .66, .16], 0, MATT), block(0, .045, 0, .08, .025, .034, [1.1, 1.05, .9], 0, MATT), strich2([[.04, .02], [.07, .01], [.065, -.03], [.04, -.04]], .009, [.8, .5, .2])),
  z_waffe: Z(strich2([[-.05, -.06], [.05, .06]], .012, [1.05, 1.08, 1.15]), strich2([[-.055, -.015], [-.005, -.06]], .01, [1.05, .7, .2])),
  z_kampf: Z(strich2([[-.055, -.06], [.055, .06]], .011, [1.1, .5, .35]), strich2([[.055, -.06], [-.055, .06]], .011, [1.1, .5, .35])),
  z_weg: Z(strich2([[-.05, -.05], [.05, .05]], .014, [1.2, .12, .08]), strich2([[.05, -.05], [-.05, .05]], .014, [1.2, .12, .08])),
  z_zorn: Z(strich2([[-.03, .07], [.012, .012], [-.014, 0], [.03, -.07]], .013, [1.4, .3, .08])),
  z_herz: Z(rund([[-.06, .005, .01], [-.01, .045, .015], [.02, .055, .016], [.035, .05, .014]], [1.15, .16, .2], 0, MATT, 6), ball(-.028, .036, 0, .028, .026, .014, [1.15, .16, .2], 0, MATT, 6), ball(.028, .036, 0, .028, .026, .014, [1.15, .16, .2], 0, MATT, 6)),
  z_kraut: Z(strich2([[0, -.065], [0, .0]], .02, [.75, .95, .5]), strich2([[0, -.02], [.035, .012]], .012, [.75, .95, .5]), ...[[-.045, .012, .032], [.045, .012, .032], [-.022, .045, .034], [.025, .046, .034], [0, .02, .034]].map(([x, y, r], i) => ball(x, y, .004 * (i & 1), r, r * .9, .014, i & 1 ? [.35, 1, .2] : [.22, .8, .14], 0, MATT, 7))),
  z_hilfe: Z(block(0, 0, -.004, .15, .15, .008, [1, .96, .88], 0, MATT), block(0, 0, .002, .035, .11, .01, [1.25, .1, .08], 0, MATT), block(0, 0, .002, .11, .035, .01, [1.25, .1, .08], 0, MATT)),
  z_schloss: Z(ball(0, .045, .0, .04, .04, .012, [1.15, .85, .3], 0, MATT, 9), ball(0, .045, .004, .017, .017, .012, [.1, .07, .05], 0, MATT, 7), block(0, -.035, 0, .02, .11, .014, [1.15, .85, .3], 0, MATT), block(.026, -.075, 0, .035, .016, .014, [1.15, .85, .3], 0, MATT), block(.022, -.045, 0, .028, .016, .014, [1.15, .85, .3], 0, MATT)),
  z_stern: Z(...[0, 1, 2, 3, 4].map(i => { const a = i * 1.2566 + 1.5708; return glied([[0, 0, 0, .018, .008], [Math.cos(a) * .055, Math.sin(a) * .055, 0, .001]], [1.4, 1.15, .4], 0, MATT, 4); })),
  z_angst: Z(strich2([[0, .065], [0, -.015]], .014, [.75, .85, 1.25]), ball(0, -.05, 0, .015, .015, .015, [.75, .85, 1.25], 0, MATT, 5)),
};
/** Standarte des Anführers, auf dem Rücken getragen. Maße in Körperhöhen eines Menschen. */
const standarte = [glied([[.03, .5, -.1, .008], [.05, 1.42, -.13, .007]], HOLZ, 0, HAAR, 5), glied([[-.1, 1.37, -.13, .007], [.2, 1.37, -.13, .007]], EISEN, 0, METALL, 4), rund([[1.02, .01, .004, -.14, .05, dunkler(NACHTBLAU, .5)], [1.08, .1, .005, -.145, .05, dunkler(NACHTBLAU, .8)], [1.2, .125, .005, -.135, .05], [1.36, .13, .006, -.13, .05]], [.13, .17, .3], 0, TUCH, 6), ...[1, -1].map(s => block(.05, 1.22, -.13 + s * .01, .02, .17, .004, [.62, .5, .24], 0, METALL)), ...[1, -1].map(s => block(.05, 1.25, -.13 + s * .01, .1, .02, .004, [.62, .5, .24], 0, METALL)), rund([[1.42, .012, .012, -.13, .05], [1.46, .02, .02, -.13, .05], [1.52, .002, .002, -.13, .05]], MESSING, 0, METALL, 5)];
/** Verlorene Erfahrung des Lords */
const seele = [0, 1, 2, 3, 4].map(i => { const a = i * 1.257; return glied([[Math.cos(a) * .05, .02, Math.sin(a) * .05, .03], [Math.cos(a + .9) * .1, .16 + i * .02, Math.sin(a + .9) * .1, .022], [Math.cos(a + 1.9) * .05, .34 + i * .03, Math.sin(a + 1.9) * .05, .001]], [.25, 1.05, .8], 4, MATT, 5); });
export const DINGE = { ...zeichen, standarte: groesser(standarte, F.landsknecht.h), seele, herz, haufen, rest, sitz };
// Zwischenstände freigeben, gebraucht werden nur die fertigen Listen
for (const f of Object.values(F)) f.l = null;
