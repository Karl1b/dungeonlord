// Haltungen und Bewegungen im Kampf. Jede Bewegung ist eine Liste von Schlüsselbildern über den Verlauf p:
// Angriffe laufen von 0 bis 1 (Ausholen), 1 bis 2 (Treffer), 2 bis 3 (Erholung), alles andere von 0 bis 1.
// Vorwärts ist +z, die Waffenhand liegt bei -x. Winkel in Bogenmaß, Strecken in Körperhöhen.
import { ACT } from './protokoll.js';
import { GRIFF, HEIGHT, LEIB, VIERBEINER } from './modelle.js';

// ap, ay Waffenarm heben und schwenken; bp, by, br Klinge neigen, schwenken, um die eigene Achse drehen; az Waffenarm vor.
// op, oy, oz Schildarm. tw, ln, sd, cr Rumpf drehen, vorbeugen, seitlich neigen, ducken. z, y Versatz, sp, tu ganze Figur drehen und überschlagen.
// st Schrittweite, kk Tritt, xx Waffe weg. hl, hr Fuß heben, fl Flügelschlag, ro ganze Figur auf die Seite rollen.
// hx, hz, ht Nachhang loser Teile (seitlich, vor, Drehung), qu stauchen und strecken.
// kn, kr, kd Kopf nicken, neigen, drehen. ko über .5: Kopf ab, unter -.5: nur der Kopf.
const FELD = ['ap', 'ay', 'bp', 'by', 'op', 'oy', 'oz', 'az', 'tw', 'ln', 'sd', 'cr', 'z', 'y', 'sp', 'tu', 'st', 'br', 'kk', 'xx', 'hl', 'hr', 'fl', 'ro', 'hx', 'hz', 'ht', 'qu', 'kn', 'kr', 'kd', 'ko'], N = FELD.length;
const at = Object.fromEntries(FELD.map((f, i) => [f, i]));
export const ROWS = 512, POSE_TEXEL = N / 4;

const wach = { ap: -.4, ay: .1, bp: .5, by: .15, op: -.35, oy: -.35, tw: -.22, ln: .1, cr: .03, st: .1 };
// Grundhaltung je Waffenart: Schwert, Großschwert, Streitkolben, Speer, Dolche
const STAND = [wach, { ...wach, ap: -.75, ay: .25, bp: -.75, by: -.3, tw: -.32 }, { ...wach, bp: .1 }, { ...wach, ap: -.55, bp: 1.15, by: .1, tw: -.4 }, { ...wach, ap: -.75, bp: .9, op: -.75, oy: -.15, cr: .06, ln: .18 }];

// ---- Bausteine ----
const hieb = (k = 1) => [ // von rechts nach links
  [.65, { ap: -1.2, ay: -1.35 * k, bp: 1.05, by: -2 * k, br: 1.5, tw: -.6 * k, ln: -.02, cr: .05, st: -.12, op: -.6, oy: -.5 }],
  [1, { ap: -1.25, ay: -1.6 * k, bp: 1.1, by: -2.4 * k, br: 1.5, tw: -.8 * k, ln: -.06, cr: .06, st: -.16, op: -.7, oy: -.6, z: -.05 }],
  [1.45, { ap: -1.15, ay: -.1, bp: 1.55, by: .1, br: 1.5, tw: .2, ln: .16, cr: .06, st: .3, op: -.2, z: .04 }],
  [2, { ap: -1.05, ay: 1.05 * k, bp: 1.62, by: 1.55 * k, br: 1.5, tw: .8 * k, ln: .24, cr: .07, st: .38, op: .35, z: .05 }],
  [2.35, { ap: -1, ay: 1.12 * k, bp: 1.75, by: 1.8 * k, br: 1.5, tw: .86 * k, ln: .24, cr: .07, st: .38, op: .4, z: .05 }]];
const rueck = (k = 1) => [ // Rückhand von links nach rechts
  [.6, { ap: -1.15, ay: 1.05 * k, bp: 1.2, by: 1.9 * k, br: -1.5, tw: .75 * k, ln: .1, cr: .06, st: .25, op: .1 }],
  [1, { ap: -1.2, ay: 1.2 * k, bp: 1.15, by: 2.3 * k, br: -1.5, tw: .9 * k, ln: .06, cr: .07, st: .22 }],
  [1.45, { ap: -1.15, ay: .1, bp: 1.55, by: .1, br: -1.5, tw: .1, ln: .18, cr: .06, st: -.2, z: .04 }],
  [2, { ap: -1.1, ay: -1.2 * k, bp: 1.55, by: -1.7 * k, br: -1.5, tw: -.75 * k, ln: .16, cr: .06, st: -.34, op: -.7, z: .05 }],
  [2.35, { ap: -1.1, ay: -1.3 * k, bp: 1.6, by: -1.95 * k, br: -1.5, tw: -.8 * k, ln: .14, cr: .06, st: -.34, op: -.7, z: .05 }]];
const oben = (k = 1, hop = 0, beide = 0) => [ // Überkopf
  [.6, { ap: -2.6, ay: .1, bp: -.7, ln: -.16 * k, tw: -.25, cr: .04, st: -.12, op: beide ? -2.6 : -.9, oy: .2, y: hop * .5 }],
  [1, { ap: -2.95, ay: .15, bp: -1.25 * k, ln: -.28 * k, tw: -.32, cr: 0, st: -.18, op: beide ? -2.95 : -1, oy: .2, y: hop, z: -.05 }],
  [1.4, { ap: -1.8, ay: .1, bp: .9, ln: .15, tw: .05, cr: .05, st: .25, op: beide ? -1.8 : -.4, y: hop * .35, z: .06 }],
  [1.8, { ap: -.7, ay: .1, bp: 2.05, ln: .52 * k, tw: .22, cr: .11, st: .42, op: beide ? -.7 : .4, z: .1 }],
  [2.45, { ap: -.62, ay: .1, bp: 2.12, ln: .55 * k, tw: .24, cr: .12, st: .42, op: beide ? -.62 : .4, z: .1 }]];
const stich = (k = 1) => [
  [.6, { ap: -.45, ay: -.25, bp: 1.45, by: .1, az: -.24, tw: -.65, ln: .02, cr: .07, st: -.12, op: -1, oy: -.1 }],
  [1, { ap: -.4, ay: -.3, bp: 1.5, by: .12, az: -.32, tw: -.8, ln: -.02, cr: .09, st: -.18, op: -1.1, oy: -.1, z: -.07 }],
  [1.35, { ap: -1.2, ay: .3, bp: 1.57, by: -.1, az: .2 * k, tw: .55, ln: .3 * k, cr: .08, st: .5, op: .3, z: .1 }],
  [2, { ap: -1.22, ay: .32, bp: 1.57, by: -.12, az: .26 * k, tw: .62, ln: .36 * k, cr: .09, st: .55, op: .4, z: .12 }],
  [2.3, { ap: -1.2, ay: .3, bp: 1.57, by: -.12, az: .22 * k, tw: .6, ln: .34 * k, cr: .09, st: .52, op: .4, z: .1 }]];
const kreisel = (n = 1) => [
  [.65, { ap: -1.15, ay: -1, bp: 1.3, by: -1.6, br: 1.5, tw: -.6, sp: -.55, cr: .07, st: .2, op: -.6 }],
  [1, { ap: -1.2, ay: -1.1, bp: 1.4, by: -1.8, br: 1.5, tw: -.7, sp: -.8, cr: .1, st: .24, op: -.6 }],
  [1.5, { ap: -1.35, ay: -.7, bp: 1.57, by: -.8, br: 1.5, tw: .1, sp: 3 * n, ln: .1, cr: .06, st: .3, op: .3 }],
  [2, { ap: -1.35, ay: .5, bp: 1.57, by: .8, br: 1.5, tw: .5, sp: 6.283 * n, ln: .18, cr: .09, st: .36, op: .5 }],
  [2.5, { ap: -1.3, ay: .7, bp: 1.6, by: 1.1, br: 1.5, tw: .6, sp: 6.283 * n, ln: .2, cr: .1, st: .36, op: .5 }],
  [3, { sp: 6.283 * n }]];
const stampf = [
  [.5, { ap: -2.4, ay: 0, bp: -.4, op: -2.4, oy: 0, ln: -.22, cr: .08, st: .1 }],
  [.85, { ap: -3, ay: 0, bp: -.9, op: -3, oy: 0, ln: -.36, cr: 0, y: .1, st: .12 }],
  [1, { ap: -3.05, ay: 0, bp: -1.1, op: -3.05, oy: 0, ln: -.4, y: .16, st: .12 }],
  [1.4, { ap: -.7, ay: .2, bp: 2.2, op: -.7, oy: -.2, ln: .62, cr: .16, y: 0, st: .3, z: .06 }],
  [2.55, { ap: -.6, ay: .2, bp: 2.25, op: -.6, oy: -.2, ln: .66, cr: .17, st: .3, z: .06 }]];
const pranke = s => [
  [.6, { [s ? 'op' : 'ap']: -2.2, [s ? 'oy' : 'ay']: s ? .9 : -.9, tw: s ? .55 : -.55, ln: -.08, bp: .4, by: s ? 0 : -1.2, cr: .05, st: s ? .15 : -.15 }],
  [1, { [s ? 'op' : 'ap']: -2.45, [s ? 'oy' : 'ay']: s ? 1.15 : -1.15, tw: s ? .75 : -.75, ln: -.14, bp: .2, by: s ? 0 : -1.5, cr: .07, st: s ? .2 : -.2 }],
  [1.5, { [s ? 'op' : 'ap']: -1.3, [s ? 'oy' : 'ay']: s ? -.4 : .4, tw: s ? -.35 : .35, ln: .28, bp: 1.5, by: s ? 0 : .5, cr: .08, st: s ? -.25 : .25, z: .06 }],
  [2.2, { [s ? 'op' : 'ap']: -.6, [s ? 'oy' : 'ay']: s ? -.9 : .9, tw: s ? -.65 : .65, ln: .34, bp: 1.9, by: s ? 0 : 1.1, cr: .09, st: s ? -.32 : .32, z: .08 }]];
const sprung = [
  [.6, { ln: .1, cr: .16, z: -.16, st: .1, ap: -.3, op: -.3 }], [1, { ln: -.05, cr: .2, z: -.22, st: .05, ap: -.2, op: -.2 }],
  [1.3, { ln: -.35, cr: 0, y: .3, z: .1, st: .5, ap: -1.6, op: -1.6 }], [1.9, { ln: .4, y: .1, z: .2, st: .3, ap: -1, op: -1 }], [2.3, { ln: .3, cr: .12, z: .14, ap: -.7, op: -.7 }]];
const biss = [[.7, { ln: -.2, z: -.12, cr: .06 }], [1, { ln: -.26, z: -.16, cr: .07 }], [1.4, { ln: .34, z: .2, st: .3 }], [2.2, { ln: .22, z: .16, sd: .25, st: .3 }]];
const doppel = [ // beide Dolche
  [.6, { ap: -1.3, ay: -1.2, by: -1.4, bp: 1.2, op: -1.3, oy: 1.2, ln: -.1, cr: .1, z: -.05 }], [1, { ap: -1.4, ay: -1.4, by: -1.7, bp: 1.2, op: -1.4, oy: 1.4, ln: -.16, cr: .12, z: -.08 }],
  [1.5, { ap: -1.2, ay: .6, by: .5, bp: 1.6, op: -1.2, oy: -.6, ln: .3, cr: .08, z: .1, st: .4 }], [2.3, { ap: -.9, ay: 1, by: 1.2, bp: 1.8, op: -.9, oy: -1, ln: .34, cr: .09, z: .12, st: .44 }]];
const tritt = [
  [.7, { ln: -.12, tw: .3, kk: -.35, ap: -.9, op: -.9, oy: -.4 }], [1, { ln: -.18, tw: .35, kk: -.45, ap: -1, op: -1, oy: -.4 }],
  [1.4, { ln: -.3, tw: -.3, kk: 1.35, z: .08, ap: -.4, op: -.3 }], [2.2, { ln: -.28, tw: -.3, kk: 1.25, z: .08, ap: -.4, op: -.3 }]];
const schildstoss = [
  [.7, { op: -.3, oy: -1.1, oz: -.18, tw: -.1, ln: -.05, cr: .09, z: -.08 }], [1, { op: -.3, oy: -1.15, oz: -.24, tw: .05, ln: -.08, cr: .1, z: -.1 }],
  [1.4, { op: -.5, oy: -1.35, oz: .34, tw: -.75, ln: .3, cr: .06, z: .14, st: .5 }], [2.3, { op: -.5, oy: -1.35, oz: .3, tw: -.7, ln: .28, cr: .06, z: .12, st: .48 }]];
const stossen = [[.7, { ap: -.9, op: -.9, az: -.12, oz: -.12, ln: -.1 }], [1, { ap: -.95, op: -.95, az: -.16, oz: -.16, ln: -.16 }], [1.4, { ap: -1.4, op: -1.4, az: .25, oz: .25, ln: .3, st: .3 }], [2.3, { ap: -1.4, op: -1.4, az: .2, oz: .2, ln: .26, st: .3 }]];

const auf = (k = 1) => [ // Aufwärtshieb von unten nach oben
  [.6, { ap: -.2, ay: -.5, bp: 2.5, by: -.3, tw: -.5, ln: .28, cr: .16, st: -.1, op: -.6 }], [1, { ap: -.1, ay: -.6, bp: 2.7, by: -.4, tw: -.65 * k, ln: .34, cr: .2, st: -.12, op: -.7 }],
  [1.5, { ap: -1.6, ay: .1, bp: 1.2, by: .1, tw: .2, ln: 0, cr: .04, st: .3, op: -.2, z: .08 }], [2, { ap: -2.75, ay: .35, bp: -.1, by: .3, tw: .6 * k, ln: -.2, st: .36, y: .05, z: .1 }], [2.4, { ap: -2.8, ay: .4, bp: -.2, by: .35, tw: .62 * k, ln: -.2, st: .34, z: .1 }]];
const tanz = [ // Schattentanz: drei Drehungen mit beiden Klingen
  [.7, { ap: -1.3, ay: -1.2, bp: 1.3, by: -1.4, op: -1.3, oy: 1.2, cr: .14, ln: .1, sp: -.4 }], [1, { ap: -1.35, ay: -1.35, bp: 1.4, by: -1.6, op: -1.35, oy: 1.35, cr: .16, ln: .14, sp: -.6 }],
  [1.33, { ap: -1.4, ay: -.6, bp: 1.57, by: -.7, op: -1.4, oy: .6, cr: .1, ln: .16, sp: 6.283, y: .05 }], [1.66, { ap: -1.4, ay: -.6, bp: 1.57, by: -.7, op: -1.4, oy: .6, cr: .12, ln: .12, sp: 12.566 }], [2, { ap: -1.2, ay: .8, bp: 1.6, by: 1, op: -1.2, oy: -.8, cr: .1, ln: .3, sp: 18.85, st: .4, z: .1 }], [2.5, { ap: -.9, ay: 1, bp: 1.8, by: 1.2, op: -.9, oy: -1, ln: .34, cr: .1, sp: 18.85, st: .42, z: .1 }], [3, { sp: 18.85 }]];
const durchbohren = [ // Speer waagerecht, ganzer Körper dahinter
  [.6, { ap: -.4, ay: -.3, az: -.34, bp: 1.52, by: .1, tw: -.85, ln: .1, cr: .16, st: -.25, op: -1.1, z: -.08 }], [1, { ap: -.4, ay: -.32, az: -.38, bp: 1.54, by: .12, tw: -.95, ln: .06, cr: .2, st: -.3, op: -1.2, z: -.12 }],
  [1.2, { ap: -1.25, ay: .3, az: .3, bp: 1.57, by: -.12, tw: .6, ln: .5, cr: .1, st: .65, op: -.4, z: .12, y: .04 }], [2, { ap: -1.25, ay: .32, az: .32, bp: 1.57, by: -.12, tw: .65, ln: .52, cr: .1, st: .6, op: -.2, z: .14 }], [2.4, { ap: -1.2, ay: .3, az: .2, bp: 1.6, by: -.1, tw: .55, ln: .36, cr: .12, st: .5, z: .1 }]];

// Peitsche: weit ausholen, aus dem Handgelenk schnalzen, Hüfte geht mit
const peitsche = [
  [.55, { ap: -1.7, ay: -1.2, bp: -.4, by: -.8, tw: -.55, ln: -.1, st: -.18, op: -.5, oy: .7 }], [1, { ap: -2.0, ay: -1.45, bp: -.9, by: -1.1, tw: -.75, ln: -.16, st: -.22, op: -.4, oy: .9 }],
  [1.3, { ap: -1.55, ay: -.2, bp: .9, by: -.2, tw: .1, ln: .1, st: .15, op: -.3, oy: .8 }], [1.7, { ap: -1.4, ay: .75, bp: 1.75, by: .9, tw: .6, ln: .2, st: .3, op: -.2, oy: .5, sd: .1 }], [2.4, { ap: -1.1, ay: .9, bp: 1.9, by: 1.2, tw: .62, ln: .16, st: .28, op: -.3 }]];
const knall = [
  [.6, { ap: -2.6, ay: -.3, bp: -1.2, tw: -.4, ln: -.2, st: -.2, y: .02, op: -.9, oy: .5 }], [1, { ap: -3.0, ay: -.35, bp: -1.7, tw: -.5, ln: -.28, st: -.25, y: .04, op: -1, oy: .6 }],
  [1.25, { ap: -2.0, ay: .05, bp: .6, tw: .1, ln: .12, st: .25, op: -.5 }], [1.6, { ap: -1.35, ay: .1, bp: 1.65, tw: .3, ln: .34, st: .42, z: .05, op: -.3 }], [2.4, { ap: -1.1, ay: .15, bp: 1.75, tw: .3, ln: .28, st: .4, z: .05 }]];
/** Dieselbe Reihenfolge wie MOVES in kampf.rs */
const BEWEGUNG = [
  hieb(), rueck(), stich(.9), oben(), stich(1.15), hieb(.8),
  hieb(1.15), rueck(1.1), oben(1.15, 0, 1), kreisel(), oben(1.2, .22, 1), hieb(),
  oben(.85), rueck(), oben(1, .06, 1), stampf, oben(1, .16), hieb(.9),
  stich(.9), stich(1), hieb(1.05), stich(1.25), stich(1.3), stich(.9),
  hieb(.75), rueck(.75), stich(.7), doppel, stich(.9), doppel,
  tritt, hieb(), rueck(), oben(), schildstoss, stich(),
  hieb(1.2), stampf, oben(1.1, .34, 1), stich(.75), stich(1.1),
  pranke(0), pranke(1), sprung, biss, stossen, kreisel(),
  // Je Waffenart: Abschluss, zweiter schwerer Hieb, Ausfall nach dem Satz, Waffenkunst
  auf(), kreisel(), stich(1.2), hieb(1.35),
  kreisel(), oben(1.35, .3, 1), auf(1.2), stampf,
  auf(1.1), kreisel(), oben(.95), oben(1.3, .5, 1),
  oben(1.05), kreisel(), stich(1.35), durchbohren,
  kreisel(), doppel, stich(.95), tanz,
  peitsche, knall,
];
/** Form des Schlagbogens je Bewegung: r von rechts nach links, l zurück, o von oben, u von unten, s Stich, k rundum, b Boden, p Pranke, x gekreuzt, - keiner */
export const BOGEN = 'rlsosr' + 'rlokor' + 'olobor' + 'ssrsss' + 'rlsxsx' + '-' + 'rlo-s' + 'rbo' + 'ss' + 'ppo--k' + 'uksr' + 'koub' + 'ukob' + 'okss' + 'kxsk' + 'ro';
const HANDLUNG = {
  [ACT.ROLL]: [[.12, { ln: .5, cr: .14, ap: -.9, op: -.9, tu: .5 }], [.5, { ln: .65, cr: .16, y: -.1, ap: -1.2, op: -1.2, tu: 3.4 }], [.85, { ln: .55, cr: .16, ap: -.9, op: -.9, tu: 6.283 }], [1, { cr: .06, tu: 6.283 }]],
  satz: [[.2, { ln: .18, cr: .12, st: .2 }], [.45, { ln: -.12, y: .13, st: -.25, ap: -.8, op: -.8 }], [.75, { ln: .22, cr: .13, st: .2 }], [1, {}]],
  [ACT.PARRY]: [[.12, { op: -.9, oy: -1.5, tw: -.4, ln: .04 }], [.4, { op: -1.2, oy: .7, oz: .16, tw: .35, ln: .16, st: .2 }], [.6, { op: -1.1, oy: .8, oz: .1, tw: .4, ln: .14 }], [1, {}]],
  [ACT.STAGGER]: [[.1, { ln: -.55, sd: .2, tw: .5, ap: -1.9, ay: -1, op: -1.6, oy: .8, st: -.45, cr: .03, z: -.06, kn: -.9, kr: .4, qu: -.08 }], [.3, { ln: -.3, sd: -.2, tw: .1, ap: -1.1, op: -1.3, st: .3, cr: .12, kn: .6, kr: -.3, qu: .04 }], [.55, { ln: .16, sd: .16, tw: -.25, ap: -.6, op: -.9, st: -.2, cr: .13, kn: .3, kr: .2 }], [.8, { ln: .22, cr: .1, kn: .2 }], [1, {}]],
  // Treueschwur: niederknien, Waffe senken, Haupt neigen, vom Herz gezeichnet werden, aufspringen und brüllen
  [ACT.OATH]: [[.08, { st: .3, ln: .06, ap: -.3 }], [.2, { cr: .27, ln: .2, st: .34, ap: -1, ay: .55, bp: 2.7, op: -1, oy: -.55 }], [.34, { cr: .29, ln: .5, st: .34, ap: -.9, ay: .6, bp: 2.8, op: -.9, oy: -.6 }], [.5, { cr: .29, ln: .56, st: .34, ap: -.9, ay: .6, bp: 2.8, op: -.9, oy: -.6 }], [.58, { cr: .2, ln: -.34, st: .3, ap: -.5, ay: -1.1, bp: 1.9, op: -.6, oy: 1.1, y: .02 }], [.68, { cr: .16, ln: -.4, st: .28, ap: -.6, ay: -1.2, bp: 1.9, op: -.7, oy: 1.2, y: .03 }], [.78, { ln: -.1, ap: -2.7, bp: .1, op: -.5, oy: .5, y: .1, st: .12 }], [.92, { ln: -.2, ap: -2.95, bp: -.05, op: -2.7, st: .18 }], [1, {}]],
  [ACT.FLINCH]: [[.18, { ln: -.34, tw: .4, sd: .14, ap: -.9, op: -.9, st: -.2, kn: -.6, kd: .4, qu: -.05 }], [.45, { ln: .08, tw: -.12, cr: .05, kn: .3 }], [1, {}]],
  [ACT.DRINK]: [[.25, { op: -2.3, oy: -.35, ln: -.1 }], [.75, { op: -2.5, oy: -.4, ln: -.2 }], [1, {}]],
  [ACT.SHOOT]: [[.35, { ap: -1.1, az: -.2, bp: -.3, op: -1.5, ln: -.12, tw: -.4 }], [.5, { ap: -1.5, az: .2, bp: .9, op: -1.2, ln: .16, tw: .3, st: .2 }], [.75, { ap: -1.4, az: .12, bp: .8, ln: .12, tw: .25 }], [1, {}]],
  [ACT.OPEN]: [[.08, { ln: -.35, ap: -1.7, ay: -1, bp: -.4, op: -1.5, oy: .8, st: -.3 }], [.25, { ln: .42, cr: .16, ap: -.1, bp: 2.3, op: .1, st: .2 }], [.85, { ln: .46, cr: .17, ap: -.1, bp: 2.35, op: .1, st: .2 }], [1, {}]],
  [ACT.DOWN]: [[.1, { tu: -.8, y: .08, ap: -1.7, op: -1.7, st: .3 }], [.22, { tu: -1.62, y: -.23, ap: -2.2, ay: -.6, op: -2.2, oy: .6, st: .1 }], [.28, { tu: -1.5, y: -.17, ap: -2, ay: -.6, op: -2, oy: .6 }], [.34, { tu: -1.57, y: -.23, ap: -2.1, ay: -.6, op: -2.1, oy: .6 }], [.68, { tu: -1.57, y: -.23, ap: -1.8, ay: -.5, op: -1.8, oy: .5 }], [.86, { tu: -.5, y: -.05, ln: .5, cr: .16 }], [1, {}]],
};
const KONTER = [[.6, { ap: -.5, az: -.3, bp: 1.4, tw: -.7, op: -1.3, oy: -.2, oz: .1, cr: .06 }], [1, { ap: -.5, az: -.36, bp: 1.5, tw: -.85, op: -1.4, oy: -.2, oz: .15, cr: .08, z: -.05 }], [1.5, { ap: -1.1, az: .24, bp: 1.57, tw: .5, ln: .3, st: .5, cr: .08, z: .1, op: -1 }], [2.45, { ap: -1.15, az: .28, bp: 1.5, tw: .55, ln: .34, st: .5, cr: .08, z: .12, op: -1 }], [2.65, { ap: -.6, az: -.2, bp: 1.3, tw: -.4, ln: 0, op: -1.4, oz: .2 }]];
const LIEGT = { tu: -1.57, y: -.23, ap: -1.5, ay: -.6, op: -1.4, oy: .7, bp: -1.2, st: .05 };
const TOD = [
  [[.12, { ln: -.5, tw: .5, ap: -1.7, op: -1.5, kn: -.8, st: -.2 }], [.45, { tu: -1, y: .07, ap: -2.1, op: -2, kn: -.5 }], [.6, LIEGT], [.7, { ...LIEGT, y: -.13, tu: -1.38, kn: .5 }], [.8, LIEGT], [.88, { ...LIEGT, y: -.2, st: .25 }], [1, LIEGT]],
  [[.15, { ln: .5, cr: .16, op: .3, kn: .6 }], [.32, { ln: .3, cr: .24, ap: 0, bp: 2.4, op: 0, kr: .4, sd: .15 }], [.5, { ln: .6, cr: .25, ap: 0, bp: 2.4, op: 0, kn: .7 }], [.8, { tu: 1.55, y: -.25, ap: -2.4, op: -2.2, bp: 1.4 }], [.88, { tu: 1.5, y: -.2, ap: -2.4, op: -2.2, bp: 1.4, st: .2 }], [1, { tu: 1.55, y: -.26, ap: -2.4, op: -2.2, bp: 1.4 }]],
  [[.2, { ln: -.25, tw: 1.1, sp: 1.6, ap: -1.8, ay: -1.2, op: -1.4, oy: .9, kd: .7 }], [.6, { sp: 4.6, tu: -1.1, y: .05, ap: -2.1, op: -2.1, kn: -.6 }], [.8, { ...LIEGT, sp: 5.4 }], [1, { ...LIEGT, sp: 5.4 }]],
  // Weggesprengt: überschlägt sich im Flug, prallt auf, rutscht aus
  [[.08, { ln: .7, qu: -.18, ap: -.3, op: -.3, kn: .8, y: .05 }], [.35, { tu: -2.7, y: .5, ap: -2.6, ay: -.8, op: -2.6, oy: .8, st: .5, kn: -.7 }], [.6, { tu: -6.2, y: .22, ap: -2.2, op: -2.4, st: -.4 }], [.72, { tu: -7.85, y: -.22, ap: -2.4, ay: -.7, op: -2.4, oy: .7, qu: -.1 }], [.8, { tu: -7.6, y: -.08, ap: -2, op: -2, st: .3 }], [.9, { ...LIEGT, tu: -7.85 }], [1, { ...LIEGT, tu: -7.85 }]],
  // Unter Strom: steif wie ein Brett, zuckt, fällt am Stück um
  [[.06, { ap: -1.57, ay: -1.5, op: -1.57, oy: 1.5, ln: -.2, kn: -.6, y: .06, qu: .08 }], [.6, { ap: -1.6, ay: -1.4, op: -1.6, oy: 1.4, ln: -.16, kn: -.5, y: .04, qu: .06 }], [.8, { ap: -1.57, ay: -1.5, op: -1.57, oy: 1.5, tu: 1.55, y: -.25 }], [.86, { ap: -1.57, ay: -1.5, op: -1.57, oy: 1.5, tu: 1.46, y: -.16 }], [1, { ap: -1.8, ay: -1.2, op: -1.8, oy: 1.2, tu: 1.55, y: -.25 }]],
  // Brennt: rudert mit den Armen, dreht sich im Kreis, bricht zusammen
  [[.1, { ap: -2.6, ay: -.8, op: -1.4, oy: .9, ln: -.3, kn: -.6, st: .4 }], [.22, { ap: -1.2, ay: -1, op: -2.8, oy: .5, ln: .3, st: -.4, sp: 1.5, sd: .2 }], [.34, { ap: -2.8, ay: -.4, op: -1.1, oy: 1.1, ln: -.2, st: .45, sp: 3.2, sd: -.2, kd: .6 }], [.46, { ap: -1.4, ay: -1.1, op: -2.7, oy: .4, ln: .3, st: -.4, sp: 4.8, sd: .2, kd: -.6 }], [.6, { cr: .26, ln: .3, ap: -2.4, op: -2.4, sp: 6.1, kn: -.7 }], [.74, { cr: .27, ln: .7, ap: -.4, op: -.4, sp: 6.283, kn: .6 }], [.88, { tu: 1.55, y: -.25, ap: -2.4, op: -2.2, bp: 1.4, sp: 6.283 }], [1, { tu: 1.55, y: -.25, ap: -2.4, op: -2.2, bp: 1.4, sp: 6.283 }]],
  // Knickt in sich zusammen wie ein leerer Sack
  [[.14, { ln: .3, kn: .7, y: .02, qu: .06 }], [.4, { cr: .24, ln: .1, qu: -.28, kn: -.5, ap: .1, op: .1 }], [.52, { cr: .22, qu: -.1, kn: .3, sd: .3 }], [.8, { tu: -1.5, y: -.22, ap: -1.7, ay: -.9, op: -1.1, oy: .4, sd: .2 }], [1, { ...LIEGT, sd: .2 }]],
  // Kopf ab: Der Rumpf tastet noch nach ihm
  [[.04, { ko: 1, ln: -.12, y: .03 }], [.2, { ko: 1, ap: -2.5, ay: .4, op: -2.5, oy: -.4, sd: .12, ln: -.05 }], [.34, { ko: 1, ap: -2.2, ay: .7, op: -2.7, oy: -.5, sd: -.14, ln: .1 }], [.48, { ko: 1, ap: -.4, op: -.4, cr: .2, ln: .25 }], [.62, { ko: 1, ap: 0, op: 0, cr: .27, ln: .2, bp: 2.2 }], [.84, { ko: 1, tu: 1.55, y: -.25, ap: -2.4, op: -2.2, bp: 1.4 }], [1, { ko: 1, tu: 1.55, y: -.26, ap: -2.4, op: -2.2, bp: 1.4 }]],
];
/** Todesarten, Nummer wie dead in put() */
export const STERBEN = { RUECKEN: 1, BAUCH: 2, WIRBEL: 3, SPRENG: 4, STROM: 5, BRAND: 6, SACK: 7, KOPF: 8 };

// Todesstöße, Reihenfolge und Trefferzeiten wie SCENES in finale.rs. Je Szene zwei Rollen: wer zuschlägt, wer fällt.
const BAUCH = { tu: 1.55, y: -.25, ap: -2.4, op: -2.2, bp: 1.4 }, KNIET = { cr: .27, ln: .12, ap: -.2, op: -.2, bp: 2 };
/** Trefferzeiten als Anteil und Dauer in Ticks, wie SCENES in finale.rs */
export const MARKEN = [[.3, .56, .72], [.24, .66], [.24, .62], [.26, .7], [.2, .3, .4, .68], [.5, .74], [.26, .46, .58, .7], [.62], [.22, .6], [.52, .8]], DAUER = [118, 128, 120, 130, 116, 126, 114, 120, 134, 142];
export const FINALE = [
  [ // Schwert: aufspießen, am Stahl hochhebeln, drehen, mit einem Tritt quer durch den Raum schicken
    [[.12, { ap: -.4, az: -.3, bp: 1.5, tw: -.95, cr: .12, st: -.2, op: -1, z: -.06, kd: .5 }], [.27, { ap: -.35, az: -.4, bp: 1.5, tw: -1.2, ln: -.12, cr: .19, st: -.3, op: -1.2, z: -.13, kd: .7 }], [.303, { ap: -1.2, az: .28, bp: 1.57, tw: .75, ln: .5, st: .75, cr: .13, op: .4, z: .14, kn: -.3 }], [.4, { ap: -1.22, az: .28, bp: 1.57, tw: .7, ln: .46, st: .72, cr: .14, op: -.9, z: .13, kn: -.3 }], [.5, { ap: -1.75, az: .2, bp: 1.2, tw: .45, ln: .1, st: .5, cr: .05, op: -1.5, oy: -.2, z: .1 }], [.56, { ap: -1.95, az: .18, bp: 1.05, br: 2.7, tw: .3, ln: -.12, st: .4, cr: .02, op: -1.7, z: .08, kn: .2 }], [.66, { ap: -1.1, az: .06, bp: 1.57, tw: -.3, ln: -.12, kk: .9, op: -1.2, cr: .03 }], [.72, { ap: -.4, az: -.18, bp: 1.4, tw: -.6, ln: -.55, kk: 1.75, op: -.5, z: .1, y: .03, sd: -.12 }], [.76, { ap: -.4, az: -.18, bp: 1.4, tw: -.55, ln: -.5, kk: 1.65, op: -.5, z: .1, sd: -.1 }], [.85, { ap: -.25, ay: -.9, bp: 1.95, by: -.9, tw: -.35, st: .16, cr: .06, ln: .1 }], [1, {}]],
    [[.12, { ln: -.25, ap: -1, op: -1.1, st: -.2, cr: .05, kn: -.2 }], [.292, { ln: -.12, ap: -.7, op: -1, cr: .07 }], [.312, { ln: .85, cr: .05, ap: -1.3, op: -1.3, z: -.08, y: .04, kn: .8, st: .2 }], [.42, { ln: .5, ap: -1.2, op: -1.3, cr: .05, kn: .3, kd: .3 }], [.5, { ln: .3, y: .2, ap: -.2, op: -.3, st: .3, kn: .6, sd: .08 }], [.56, { ln: -.45, y: .27, ap: -2, ay: -.7, op: -2, oy: .7, st: -.3, kn: -.9 }], [.67, { ln: .45, y: .14, ap: -.1, op: -.1, st: .15, kn: .8, kr: .3 }], [.722, { ln: .9, y: .1, ap: -1.4, op: -1.4, kn: .9, qu: -.14 }], [.78, { tu: -2.4, y: .34, z: -.4, ap: -2.4, op: -2.4, st: .4, kn: -.5 }], [.835, { tu: -5.6, y: .14, z: -.72, ap: -2, op: -2.2, st: -.4 }], [.865, { tu: -7.7, y: -.21, z: -.86, ap: -2.2, op: -2.2 }], [.89, { tu: -7.5, y: -.1, z: -.92, ap: -2, op: -2, st: .2 }], [.93, { tu: -7.854, y: -.23, z: -.95, ap: -2.1, ay: -.6, op: -2.1, oy: .6, kd: .8 }], [1, { tu: -7.854, y: -.23, z: -.95, ap: -1.9, ay: -.6, op: -1.8, oy: .7, kd: .9 }]]],
  [ // Großschwert: Beine wegfegen, einmal um die eigene Achse, das Opfer noch im Flug in den Boden hauen. Der Kopf springt ab
    [[.12, { ap: -1.1, ay: -1.6, bp: 1.7, by: -2.3, br: 1.5, tw: -1.15, sp: -.4, cr: .2, st: .3, kd: .8 }], [.24, { ap: -.75, ay: .2, bp: 2, by: .4, br: 1.5, tw: .35, cr: .22, ln: .4, st: .4 }], [.31, { ap: -.7, ay: 1.1, bp: 1.95, by: 1.7, br: 1.5, tw: 1, cr: .15, ln: .24, sp: 1.6, st: .3 }], [.43, { ap: -1.4, ay: .5, bp: 1.2, br: .8, tw: .4, sp: 6.283, cr: .08, ln: .05, st: .2 }], [.55, { ap: -3, bp: -1.4, op: -3, ln: -.42, tw: -.1, st: .2, sp: 6.283, cr: .06, kn: .4 }], [.62, { ap: -3.15, bp: -1.7, op: -3.15, ln: -.58, tw: -.1, st: .3, y: .26, sp: 6.283, kn: .5 }], [.662, { ap: -.7, bp: 2.2, op: -.7, ln: .9, cr: .25, st: .6, z: .13, sp: 6.283, kn: -.4 }], [.7, { ap: -.6, bp: 2.3, op: -.6, ln: .82, cr: .24, st: .58, z: .13, sp: 6.283, kn: -.4 }], [.85, { ap: -.65, bp: 2.2, op: -.65, ln: .6, cr: .18, st: .48, z: .1, sp: 6.283 }], [1, { sp: 6.283 }]],
    [[.2, { ln: -.15, ap: -1, op: -1.2, st: -.1, y: .02 }], [.25, { ro: .5, y: .06, ap: -1.6, op: -1, kr: -.5 }], [.33, { ro: 1.5, y: .3, tu: .3, ap: -2.3, op: -2.3, st: .5, kn: .5 }], [.46, { ro: 1.57, tu: .9, y: .46, ap: -2.5, ay: -.9, op: -2.5, oy: .9, st: -.4, kn: -.6 }], [.6, { ro: .6, tu: 1.4, y: .5, ap: -2.7, ay: -.7, op: -2.7, oy: .7, st: .4, kn: .5 }], [.664, { tu: 1.57, y: -.26, ap: -2.9, ay: -.9, op: -2.9, oy: .9, qu: .12 }], [.67, { tu: 1.57, y: -.26, ko: 1, ap: -2.9, ay: -1, op: -2.9, oy: 1 }], [.7, { tu: 1.5, y: -.1, ko: 1, st: .5, ap: -2.2, op: -2.2 }], [.75, { ...BAUCH, ko: 1 }], [.8, { ...BAUCH, y: -.2, ko: 1, st: .3 }], [.86, { ...BAUCH, ko: 1 }], [1, { ...BAUCH, ko: 1 }]]],
  [ // Streitkolben: Knie zertrümmern, dann den Schädel in den Rumpf treiben. Das Opfer wird gestaucht und federt zurück
    [[.13, { ap: -2.2, ay: -.9, bp: -.5, tw: -.95, ln: -.1, cr: .08, st: -.2, kd: .5 }], [.24, { ap: -.45, ay: .35, bp: 2.3, ln: .68, cr: .22, tw: .55, st: .45, sd: .1 }], [.33, { ap: -.6, bp: 1.8, ln: .3, cr: .12, tw: .3 }], [.48, { ap: -2.9, bp: -1, op: -2.9, tw: -.5, ln: -.35, st: -.1, cr: .1 }], [.58, { ap: -3.15, bp: -1.6, op: -3.1, tw: -.3, ln: -.55, st: .3, y: .3, kn: .5 }], [.62, { ap: -1, bp: 1.9, op: -1, ln: .85, cr: .2, tw: .1, st: .55, z: .1, kn: -.4 }], [.67, { ap: -.95, bp: 1.95, op: -.95, ln: .82, cr: .22, st: .55, z: .1, kn: -.4 }], [.73, { ap: -1.5, bp: .9, op: -.6, ln: -.05, cr: .02, st: .2, kr: .35, kn: .3 }], [.86, { ap: -.6, bp: 1.4, op: -.3, ln: .06, kr: -.35, kn: .35, st: .1 }], [1, {}]],
    [[.22, { ap: -.8, op: -1.2, ln: -.1 }], [.26, { cr: .22, sd: .55, ln: .34, ap: -.4, op: -1.6, kr: .5, kn: .5 }], [.36, { ...KNIET, op: -.6, sd: .15, kn: .5 }], [.5, { ...KNIET, ln: -.2, ap: -1.9, ay: -.3, op: -1.9, oy: .3, kn: -.6 }], [.612, { ...KNIET, ln: -.22, ap: -2.2, ay: .3, op: -2.2, oy: -.3, kn: -.4 }], [.63, { ...KNIET, qu: -.62, ap: .3, ay: -1.2, op: .3, oy: 1.2, ln: .1 }], [.67, { ...KNIET, qu: -.55, ap: .2, ay: -1.1, op: .2, oy: 1.1, ln: .1 }], [.705, { ...KNIET, cr: .1, y: .06, qu: .2, ap: -1, op: -1, kr: .4 }], [.74, { ...KNIET, qu: -.3, ap: -.2, op: -.2, kr: -.5, sd: .1 }], [.775, { ...KNIET, qu: .06, ap: -.3, op: -.3, kr: .6, sd: -.12 }], [.83, { ...KNIET, qu: -.08, sd: .2, kr: -.8 }], [.9, { tu: -1.1, y: -.05, ap: -1.8, op: -1.6, kr: .5 }], [.94, { tu: -1.57, y: -.23, ap: -2, ay: -.5, op: -1.7, oy: .7, kr: .7 }], [1, { tu: -1.57, y: -.23, ap: -1.9, ay: -.5, op: -1.6, oy: .7, kr: .7 }]]],
  [ // Speer: aufspießen, hochstemmen, am Schaft herabrutschen lassen, über den Kopf in den Boden rammen
    [[.13, { ap: -.4, az: -.32, bp: 1.5, tw: -.95, cr: .14, st: -.25, op: -1.1, kd: .5 }], [.245, { ap: -.35, az: -.42, bp: 1.5, tw: -1.15, cr: .2, st: -.35, op: -1.2, z: -.12, kd: .7 }], [.262, { ap: -1.2, az: .3, bp: 1.57, tw: .75, ln: .52, st: .8, z: .16, cr: .1, op: -1 }], [.37, { ap: -1.2, az: .28, bp: 1.57, tw: .55, ln: .34, st: .6, z: .12, cr: .14, op: -1.2 }], [.5, { ap: -2.5, op: -2.4, bp: .35, ln: -.26, tw: .1, cr: .1, st: .35, kn: -.3 }], [.56, { ap: -2.4, op: -2.3, bp: .4, ln: -.22, cr: .15, st: .35, kn: -.3 }], [.65, { ap: -3, op: -2.9, bp: -.1, ln: -.42, st: .3, cr: 0, y: .08, kn: -.3 }], [.7, { ap: -.65, op: -.7, bp: 2, ln: .85, cr: .24, st: .55, z: .1, kn: -.3 }], [.86, { ap: -.7, op: -.8, bp: 1.9, ln: .5, cr: .16, st: .45, z: .06 }], [1, {}]],
    [[.22, { ln: -.2, ap: -1, op: -1.1 }], [.27, { ln: .8, ap: -1.2, op: -1.2, kn: .8, z: -.06 }], [.38, { ln: .3, ap: -1.3, op: -1.3, kn: .2, kd: .4 }], [.5, { y: .66, z: .1, ln: .3, ap: -.2, op: -.2, tu: .6, st: .35, kn: .6 }], [.545, { y: .5, z: .12, ln: .1, ap: -.8, op: -.9, tu: .75, st: -.35, kn: -.4 }], [.65, { y: .92, z: .2, tu: 1.15, ap: .3, op: .3, st: .4, kn: .7 }], [.702, { tu: 1.57, y: -.26, z: -.1, ap: -2.8, ay: -.6, op: -2.8, oy: .6, qu: .1 }], [.735, { tu: 1.3, y: .06, z: -.1, ap: -2.2, op: -2, st: .4, kn: -.6 }], [.775, { ...BAUCH, z: -.1 }], [.805, { ...BAUCH, y: -.15, z: -.1, st: .25 }], [.84, { ...BAUCH, z: -.1 }], [1, { ...BAUCH, z: -.1 }]]],
  [ // Dolche: links, rechts, links, Pirouette, dann die Schere. Der Rumpf sucht noch nach dem Kopf
    [[.11, { ap: -.9, az: -.3, bp: 1.57, op: -.8, oz: -.1, tw: -.8, cr: .14, st: -.2, kd: .5 }], [.2, { ap: -1.3, az: .26, tw: .75, ln: .36, bp: 1.57, op: -.5, oz: -.25, cr: .08, st: .4, sd: .1 }], [.25, { ap: -.8, az: -.2, tw: .5, op: -.6, oz: -.3, cr: .12, ln: .1, bp: 1.5 }], [.3, { op: -1.3, oz: .26, tw: -.75, ap: -.6, az: -.26, ln: .4, bp: 1.4, cr: .08, st: -.4, sd: -.12 }], [.35, { op: -.8, oz: -.1, tw: -.8, ap: -.5, az: -.32, ln: .1, bp: 1.5, cr: .14 }], [.4, { ap: -1.4, az: .28, tw: .8, ln: .42, bp: 1.45, op: -.6, oz: -.25, cr: .05, st: .5 }], [.5, { ap: -1.2, ay: -.9, by: -1, bp: 1.57, op: -1.2, oy: .9, cr: .14, sp: 1.2, ln: .05 }], [.62, { ap: -1.75, ay: 1, by: 1.2, bp: 1.5, op: -1.75, oy: -1, sp: 6.283, ln: .1, cr: .05, y: .05 }], [.665, { ap: -1.8, ay: 1.15, by: 1.5, bp: 1.5, op: -1.8, oy: -1.15, sp: 6.283, ln: .14 }], [.69, { ap: -1.75, ay: -1.25, by: -1.6, bp: 1.5, op: -1.75, oy: 1.25, sp: 6.283, ln: .2, cr: .08, st: .4, z: .06 }], [.76, { ap: -1.6, ay: -1.35, by: -1.7, bp: 1.6, op: -1.6, oy: 1.35, sp: 6.283, ln: .16, cr: .12, st: .4 }], [.85, { ap: -.7, ay: -.6, by: -1, bp: 1.8, op: -.6, sp: 6.283, st: .2, kr: .3 }], [1, { sp: 6.283 }]],
    [[.19, { ln: -.1, ap: -.9, op: -1.1 }], [.21, { ln: .42, tw: .3, kn: .7, y: .03 }], [.27, { ln: 0, ap: -.6, op: -.4, kn: -.3 }], [.31, { ln: .36, tw: .55, ap: -.5, kd: .7, y: .03 }], [.37, { ln: 0, tw: .2 }], [.41, { ln: .5, tw: -.5, ap: -.9, op: -.9, kn: .8, y: .05 }], [.52, { ln: -.12, ap: -2.1, ay: .8, op: -2.1, oy: -.8, kn: -.4, sd: .1 }], [.665, { ln: -.1, ap: -2.1, ay: .8, op: -2.1, oy: -.8, kn: -.5, sd: -.1 }], [.685, { ln: -.2, ko: 1, ap: -2.2, ay: .2, op: -2.2, oy: -.2, y: .04 }], [.73, { ko: 1, ap: -2.7, ay: .3, op: -2.7, oy: -.3, sd: .1 }], [.77, { ko: 1, ap: -2.2, ay: .8, op: -2.8, oy: -.5, sd: -.12, st: .15 }], [.81, { ko: 1, ap: -2.8, ay: .5, op: -2.2, oy: -.8, sd: .12, st: -.15 }], [.87, { ...KNIET, ko: 1, ap: -.6, op: -.6 }], [.93, { ...BAUCH, ko: 1 }], [1, { ...BAUCH, ko: 1 }]]],
  [ // Rohling: am Hals packen, über den Kopf, in den Boden dreschen, auf die Brust trommeln, draufspringen
    [[.12, { op: -1.4, oz: .1, ln: .32, st: .4, ap: -.4, cr: .08 }], [.2, { op: -1.7, oz: .1, ln: .1, st: .2, ap: -.5 }], [.36, { op: -2.7, oz: .1, ln: -.2, ap: -2.2, ay: .3, cr: .08 }], [.45, { op: -3.15, oz: .02, ln: -.6, ap: -3.1, ay: .1, y: .05, st: .3, kn: -.3 }], [.5, { op: -.6, oz: .08, ln: 1.05, cr: .26, ap: -.6, st: .5, z: .1, kn: -.5 }], [.55, { op: -.5, ln: .9, cr: .24, ap: -.5, st: .5, z: .08, kn: -.5 }], [.6, { ln: -.3, ap: -1.5, ay: .9, op: -1, oy: -.6, tw: .3, cr: .06, st: .2, kn: -.5 }], [.635, { ln: -.34, ap: -1, ay: .6, op: -1.5, oy: -.9, tw: -.3, cr: .05, st: .2, kn: -.6 }], [.7, { kk: .7, y: .42, ln: -.05, op: -2.4, ap: -2.4, cr: .16, z: .12 }], [.742, { cr: .29, ln: .45, op: -.4, oy: .7, ap: -.4, ay: -.7, z: .16, st: .15, kn: -.4 }], [.8, { cr: .22, ln: .3, op: -.5, oy: .6, ap: -.5, ay: -.6, z: .14, st: .2 }], [1, {}]],
    [[.17, { ap: -1.8, ay: .5, op: -1.8, oy: -.5, ln: -.15, kn: -.4 }], [.28, { y: .3, ap: -1.9, ay: .5, op: -1.9, oy: -.5, st: .4 }], [.36, { y: .5, ap: -1.7, op: -2, st: -.45, kr: .3 }], [.45, { y: .95, z: .34, tu: -.9, ap: -2.6, op: -2.6, st: .4, kn: -.6 }], [.502, { tu: -1.62, y: -.27, ap: -2.9, ay: -.9, op: -2.9, oy: .9, qu: .12 }], [.54, { tu: -1.3, y: .1, ap: -1.6, op: -1.6, st: .5, kn: .8 }], [.585, { tu: -1.57, y: -.23, ap: -2, ay: -.8, op: -2, oy: .8 }], [.69, { tu: -1.57, y: -.23, ln: .3, ap: -2.6, ay: .2, op: -2.6, oy: -.2, kn: .7 }], [.738, { tu: -1.57, y: -.23, ln: .1, ap: -2.6, op: -2.6, kn: .5 }], [.752, { tu: -1.57, y: -.25, ln: .75, kk: 1.5, st: .3, ap: -1, op: -1, kn: 1 }], [.8, { tu: -1.57, y: -.22, ln: .3, kk: .6, ap: -1.6, op: -1.6, kn: .3 }], [.87, { tu: -1.57, y: -.23, ap: -1.8, ay: -.6, op: -1.7, oy: .6, kd: 1 }], [1, { tu: -1.57, y: -.23, ap: -1.8, ay: -.6, op: -1.7, oy: .6, kd: 1 }]]],
  [ // Bestie: Satz an die Kehle, umreißen, durchschütteln wie einen Lappen, heulen
    [[.15, { z: -.28, cr: .2, ln: .16, sd: .05 }], [.25, { y: .42, z: .26, ln: -.5 }], [.31, { y: .05, z: .34, ln: .5 }], [.4, { ln: .3, sd: -.4, z: .3, y: .03 }], [.46, { ln: .65, sd: .6, z: .38 }], [.52, { ln: .25, z: .3, sd: 0, y: .05 }], [.58, { ln: .65, sd: -.65, z: .38 }], [.64, { ln: .1, z: .28, sd: .3, y: .06 }], [.7, { ln: .8, sd: .55, z: .4 }], [.75, { ln: -.35, sd: -.2, z: .2, y: .04 }], [.82, { ln: -.5, y: .03, z: .2 }], [.9, { ln: -.42, z: .2 }], [1, {}]],
    [[.19, { ap: -1.6, op: -1.6, ln: -.25, st: -.2 }], [.27, { tu: -.8, y: .12, ap: -2.1, op: -2.1, kn: -.7 }], [.33, { tu: -1.62, y: -.25, z: -.12, ap: -1.3, op: -1.3, kn: .5 }], [.4, { tu: -1.57, y: -.2, z: -.1, sd: -.45, st: -.4, ap: -1, op: -1.4, kr: -.6 }], [.46, { tu: -1.4, y: -.1, z: -.1, sd: .55, sp: .4, st: .55, ap: -1.7, op: -.8, kr: .8 }], [.52, { tu: -1.57, y: -.22, z: -.1, st: 0, ap: -1.2, op: -1.2 }], [.58, { tu: -1.35, y: -.06, z: -.1, sd: -.6, sp: -.5, st: -.55, ap: -.8, op: -1.8, kr: -.8 }], [.64, { tu: -1.57, y: -.22, z: -.1, st: .1, ap: -1.4, op: -1.4 }], [.7, { tu: -1.2, y: .1, z: -.1, sd: .6, sp: .7, st: .6, ap: -2.2, op: -2.2, kn: -.8 }], [.76, { tu: -1.57, y: -.23, z: -.16, sp: 1, ap: -2.2, ay: -.7, op: -2.2, oy: .7, kd: .8 }], [.79, { tu: -1.5, y: -.16, z: -.16, sp: 1, ap: -2, op: -2, st: .3 }], [.84, { tu: -1.57, y: -.23, z: -.16, sp: 1, ap: -2, ay: -.6, op: -2, oy: .6, kd: .9 }], [1, { tu: -1.57, y: -.23, z: -.16, sp: 1, ap: -2, ay: -.6, op: -2, oy: .6, kd: .9 }]]],
  [ // Zauber: hochreißen, in die Länge ziehen, auswringen, zu einem Knäuel zerdrücken
    [[.18, { ap: -1.7, ay: -.5, op: -1.7, oy: .5, ln: .12, st: .2, cr: .06 }], [.36, { ap: -2.4, ay: -.9, op: -2.4, oy: .9, ln: -.16, y: .02 }], [.5, { ap: -2.6, ay: -1.3, op: -2.6, oy: 1.3, ln: -.3, y: .05, kn: -.3 }], [.6, { ap: -2.3, ay: -1.6, op: -2.3, oy: 1.6, ln: -.4, y: .07, kn: -.2 }], [.622, { ap: -1.45, ay: .75, op: -1.45, oy: -.75, ln: .4, cr: .12, st: .3, kn: .1 }], [.7, { ap: -1.35, ay: .8, op: -1.35, oy: -.8, ln: .36, cr: .12, st: .3 }], [.8, { ap: -.6, ay: -.8, op: -.6, oy: .8, ln: .1, cr: .05 }], [1, {}]],
    [[.18, { ap: -.8, op: -.8, ln: -.2, y: .05, kn: -.4 }], [.36, { y: .42, ap: -1.6, ay: -1.4, op: -1.6, oy: 1.4, ln: -.3, sp: 1.6, st: .3, kn: -.6 }], [.5, { y: .6, ap: -1.7, ay: -1.5, op: -1.7, oy: 1.5, ln: -.3, sp: 6, qu: .16, st: -.3, kn: -.8 }], [.612, { y: .66, ln: -.5, sp: 14, qu: .38, ap: -3, op: -3, kn: -.9 }], [.63, { y: .55, ln: 1, sp: 15.7, qu: -.6, cr: .24, ap: -1.3, ay: .9, op: -1.3, oy: -.9, kn: 1.2, kk: .8 }], [.69, { y: .5, ln: 1, sp: 15.7, qu: -.66, cr: .25, ap: -1.3, ay: .9, op: -1.3, oy: -.9, kn: 1.2, kk: .8 }], [.75, { y: -.1, tu: -1, ln: .7, sp: 15.7, qu: -.45, cr: .2, ap: -1.3, op: -1.3, kn: .9 }], [.78, { y: .06, tu: -1.3, ln: .5, sp: 15.7, qu: -.3, ap: -1.5, op: -1.5, kn: .5 }], [.84, { tu: -1.57, y: -.23, sp: 15.7, qu: -.1, ap: -2, op: -2 }], [1, { tu: -1.57, y: -.23, sp: 15.7, qu: -.06, ap: -1.9, ay: -.6, op: -1.8, oy: .6, kd: .7 }]]],
  [ // Ritterlich: auf die Knie schlagen, Klinge senkrecht durch die Schulter, dann mit dem Stiefel vom Stahl schieben
    [[.1, { ap: -1.25, ay: -1.75, bp: 1.1, by: -2.6, br: 1.5, tw: -1.1, cr: .1, st: -.2, kd: .7 }], [.22, { ap: -1.05, ay: 1.15, bp: 1.62, by: 1.7, br: 1.5, tw: 1, ln: .34, st: .5, cr: .1 }], [.34, { ap: -.6, bp: 1.1, tw: .1, st: .1 }], [.48, { ap: -2.8, op: -2.8, bp: 3, ln: -.2, y: .03, kn: .4 }], [.565, { ap: -3.1, op: -3.1, bp: 3.1, ln: -.42, y: .26, st: .2, kn: .6 }], [.6, { ap: -1.4, op: -1.4, bp: 2.95, ln: .55, cr: .18, st: .3, kn: .2 }], [.74, { ap: -1.4, op: -1.4, bp: 2.95, ln: .5, cr: .17, st: .3, kn: .3 }], [.82, { ap: -1.8, bp: 2.7, op: -1, ln: -.2, kk: 1.1, tw: -.2 }], [.86, { ap: -2.2, bp: 2.4, op: -.6, ln: -.35, kk: 1.5, tw: -.35, z: .05 }], [.92, { ap: -.5, bp: 1.9, tw: -.2 }], [1, {}]],
    [[.2, { ap: -.7, op: -1, ln: -.1 }], [.235, { tw: -.9, sd: -.3, ln: .3, ap: -1.5, op: -.5, st: -.25, kd: -.9, y: .03 }], [.34, { ...KNIET, kn: .5 }], [.5, { ...KNIET, ln: -.2, ap: -.4, op: -.4, kn: -.5 }], [.59, { ...KNIET, ln: -.3, ap: -.4, ay: -.6, op: -.4, oy: .6, kn: -.8 }], [.61, { ...KNIET, cr: .3, ln: .05, ap: -2.2, ay: -.9, op: -2.2, oy: .9, kn: -1.1, qu: -.14 }], [.68, { ...KNIET, cr: .29, ln: .1, ap: -.6, op: -.6, kn: .5, kr: .3 }], [.8, { ...KNIET, cr: .29, ln: .15, ap: 0, op: 0, kn: .9, kr: .4 }], [.862, { ...KNIET, cr: .2, ln: -.5, ap: -1.4, op: -1.4, kn: .4, y: .04, z: -.05 }], [.91, { tu: -1.2, y: -.05, z: -.25, ap: -2, op: -2, kn: -.4 }], [.935, { tu: -1.57, y: -.23, z: -.3, ap: -2.1, ay: -.7, op: -2.1, oy: .7 }], [1, { tu: -1.57, y: -.23, z: -.3, ap: -2.1, ay: -.7, op: -2.1, oy: .7, kd: .8 }]]],
  [ // Himmlisch: emporreißen, in der Luft durchbohren, wie ein Komet in den Boden fahren
    [[.13, { op: -1.5, oz: .07, ap: -.6, bp: 1.4, fl: 1, cr: .12 }], [.2, { y: .2, op: -1.55, oz: .07, ap: -.5, bp: 1.4, fl: 1.4, ln: -.1 }], [.4, { y: 1, op: -1.55, oz: .07, ap: -.35, az: -.32, bp: 1.5, tw: -.7, fl: 1 }], [.5, { y: 1.08, op: -1.55, oz: .07, ap: -.35, az: -.42, bp: 1.5, tw: -1, ln: -.15, fl: 1 }], [.522, { y: 1.05, op: -1.3, oz: .07, ap: -1.2, az: .3, bp: 1.57, tw: .75, ln: .35, fl: 1.5, st: .4 }], [.68, { y: 1.12, op: -1.3, ap: -1.2, az: .24, bp: 1.57, tw: .5, ln: .15, fl: 1.4 }], [.74, { y: 1.15, op: -1.6, ap: -1.7, az: .1, bp: 2, ln: .4, fl: .4, st: -.3 }], [.8, { y: .04, op: -.8, ap: -.9, bp: 2.3, ln: .85, cr: .24, st: .5, fl: -.4 }], [.86, { y: .02, op: -.6, ap: -.8, bp: 2.3, ln: .7, cr: .24, st: .5, fl: 0 }], [.93, { fl: 1.6, ln: -.15, op: -1.4, oy: 1, ap: -1, ay: -.8, bp: 1.6, y: .06 }], [1, {}]],
    [[.13, { ap: -1.8, ay: .5, op: -1.8, oy: -.5, ln: -.2, kn: -.3 }], [.26, { y: .4, ap: -1.7, op: -1.9, st: .4 }], [.4, { y: 1, ap: -1.5, op: -1.7, st: -.4, kr: .3 }], [.515, { y: 1.06, ap: -1.3, op: -1.3, st: .3, kn: -.3 }], [.53, { y: 1.02, ln: .8, ap: -.8, op: -.8, kn: .9, z: -.05 }], [.68, { y: 1.08, ln: .2, ap: 0, op: 0, kn: .7, st: .1 }], [.74, { y: 1.08, tu: -.7, ap: -2.4, op: -2.4, kn: -.6, st: .3 }], [.802, { tu: -1.62, y: -.27, ap: -2.9, ay: -.9, op: -2.9, oy: .9, qu: .12 }], [.835, { tu: -1.3, y: .02, ap: -1.8, op: -1.8, st: .4, kn: .6 }], [.875, { tu: -1.57, y: -.23, ap: -2.1, ay: -.8, op: -2.1, oy: .8 }], [1, { tu: -1.57, y: -.23, ap: -2.1, ay: -.6, op: -2.1, oy: .6, kd: .8 }]]],
];
/** Szenen, in denen der Kopf fliegt */
export const KOPFLOS = new Set([1, 4]);

// Nachspiel des Mörders: Blut von der Klinge schleudern, brüllen, heulen, Arme ausbreiten
const SCHWENK = [[.915, { ap: -1.15, ay: -1, bp: 1.45, by: -1.3, tw: -.55, ln: -.08 }], [.945, { ap: -.55, ay: .75, bp: 1.95, by: 1.1, tw: .42, ln: .1, cr: .05, st: .14 }], [.965, { ap: -.45, ay: .85, bp: 2, by: 1.2, tw: .45, ln: .08, cr: .05, st: .14 }]];
const NACHSPIEL = [SCHWENK, SCHWENK, SCHWENK, SCHWENK, SCHWENK,
  [[.89, { ln: -.36, ap: -1, ay: -1.2, op: -1, oy: 1.2, cr: .07, st: .2 }], [.95, { ln: -.42, ap: -1.1, ay: -1.35, op: -1.1, oy: 1.35, cr: .09, st: .2 }]],
  [[.94, { ln: -.5, z: .16, cr: .05 }]],
  [[.88, { ap: -1.3, ay: -1.2, op: -1.3, oy: 1.2, ln: -.24, y: .03 }], [.95, { ap: -1.4, ay: -1.35, op: -1.4, oy: 1.35, ln: -.28, y: .04 }]],
  SCHWENK, []];
FINALE.forEach((f, i) => f[0].splice(-1, 0, ...NACHSPIEL[i].filter(([t]) => t > f[0].at(-2)[0]).map(([t, k]) => [t, { ...k, sp: f[0].at(-1)[1].sp ?? 0 }])));
const FLIESSEND = new Set(FINALE.flat());

/** Schlüsselbilder zu einer dichten Tabelle ausrechnen */
const cache = new Map();
const STEPS = 48;
/** Weiche Kurve durch alle Schlüsselbilder: hält nur an Umkehrpunkten an und schießt nie darüber hinaus */
function kurve(list, end) {
  const n = 144, tab = new Float32Array((n + 1) * N), h = list.slice(1).map((b, i) => Math.max(1e-4, b[0] - list[i][0]));
  for (let k = 0; k < N; k++) {
    const v = list.map(q => q[1][FELD[k]] ?? 0), d = h.map((w, i) => (v[i + 1] - v[i]) / w);
    const m = v.map((_, i) => i === 0 || i === d.length || d[i - 1] * d[i] <= 0 ? 0 : (h[i - 1] + h[i]) * 3 / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]));
    for (let s = 0, i = 0; s <= n; s++) {
      const t = s / n * end;
      while (i < h.length - 1 && list[i + 1][0] < t) i++;
      const f = Math.min(1, (t - list[i][0]) / h[i]), g = 1 - f;
      tab[s * N + k] = v[i] * (1 + 2 * f) * g * g + m[i] * h[i] * f * g * g + v[i + 1] * f * f * (3 - 2 * f) - m[i + 1] * h[i] * f * f * g;
    }
  }
  return tab;
}
function tafel(keys, rest, end) {
  let per = cache.get(keys);
  if (!per) cache.set(keys, per = new Map());
  let tab = per.get(rest);
  if (tab) return tab;
  tab = new Float32Array((STEPS + 1) * N);
  const list = [[0, rest], ...keys.map(([t, k]) => [t, t === end && !Object.keys(k).length ? rest : { ...(t === end ? rest : {}), ...k }])];
  if (list[list.length - 1][0] < end && end === 3) list.push([end, rest]);
  if (FLIESSEND.has(keys)) { per.set(rest, tab = kurve(list, end)); return tab; }
  for (let s = 0; s <= STEPS; s++) {
    const t = s / STEPS * end;
    let i = 0;
    while (i < list.length - 1 && list[i + 1][0] < t) i++;
    const a = list[i], b = list[Math.min(i + 1, list.length - 1)];
    let f = b[0] > a[0] ? Math.min(1, (t - a[0]) / (b[0] - a[0])) : 1;
    // Der Hieb selbst läuft geradlinig durch, alles andere läuft weich an und aus
    if (!(end === 3 && a[0] >= 1 && b[0] <= 2)) f = f * f * (3 - 2 * f);
    for (let k = 0; k < N; k++) { const u = a[1][FELD[k]] ?? 0, v = b[1][FELD[k]] ?? 0; tab[s * N + k] = u + (v - u) * f; }
  }
  per.set(rest, tab);
  return tab;
}
function lies(tab, p, end, out) {
  const n = tab.length / N - 1, s = Math.max(0, Math.min(1, p / end)) * n, i = Math.min(n - 1, s | 0), f = s - i;
  for (let k = 0; k < N; k++) out[k] = tab[i * N + k] * (1 - f) + tab[(i + 1) * N + k] * f;
  return out;
}

const T_FIGHT = 7, tmp = new Float32Array(N), scratch = new Float32Array(N);
/** Zustand je Einheit: aktuelle und vorige Haltung, damit nichts springt */
export class Haltungen {
  constructor() { this.data = new Float32Array(ROWS * N); this.map = new Map(); this.rows = 0; this.stamp = 0; }
  start() { this.rows = 0; this.stamp++; }
  end() { for (const [id, s] of this.map) if (s.stamp !== this.stamp) this.map.delete(id); }
  /** Zeile ohne Figur dahinter, etwa für die Hand: Felder nach Namen */
  frei(p) {
    if (this.rows >= ROWS) return -1;
    const row = this.rows++;
    for (let k = 0; k < N; k++) this.data[row * N + k] = p[FELD[k]] ?? 0;
    return row;
  }
  /** Braucht diese Einheit eine Kampfhaltung? */
  wants(kind, act, task) { return kind === 0 || task === 43 || act > 0 || task === T_FIGHT || (task === 22 && kind >= 16) || task === 54; }
  /** Wo die Hände dieser Zeile gerade sind, Mitte zwischen beiden. Für Hanteln. */
  haende(row, kind, unit) {
    const P = this.data.subarray(row * N, row * N + N), a = klinge(kind, 0, P, unit, false), b = klinge(kind, 0, P, unit, true);
    return a.map((v, i) => (v + b[i]) / 2);
  }
  /**
   * Haltung berechnen und eintragen. u: id, kind, act, mv, p (Verlauf), cls (Waffenart), down, gait (Strecke), pace (Tempo von -1 bis 1),
   * charge, run, dt in s. Liefert die Zeile für den Shader oder -1.
   */
  put(u) {
    if (this.rows >= ROWS) return -1;
    let s = this.map.get(u.id);
    const rest = STAND[u.kind === 0 ? u.cls : 0];
    if (!s) this.map.set(u.id, s = { cur: Float32Array.from(FELD, f => rest[f] ?? 0), from: new Float32Array(N), key: '', w: 1, dur: .1, gait: 0, p: 0 });
    s.stamp = this.stamp;
    const key = u.bar ? 'bar' + u.bar : u.turnt ? 'turnt' + u.turnt : u.dead ? 'tod' + u.dead : u.down ? 'liegt' : u.bound ? 'fessel' + u.bound : u.act * 100 + (u.act < 3 || u.act === 3 || u.act > 12 ? u.mv : 0);
    if (key !== s.key || u.p < s.p - .3) {
      s.key = key; s.from.set(s.cur); s.w = 0;
      s.from[at.sp] = Math.atan2(Math.sin(s.from[at.sp]), Math.cos(s.from[at.sp])); s.from[at.tu] = Math.atan2(Math.sin(s.from[at.tu]), Math.cos(s.from[at.tu]));
      s.dur = u.dead > 9 ? .001 : [ACT.STAGGER, ACT.FLINCH, ACT.DOWN].includes(u.act) || u.dead ? .035 : u.act === ACT.ROLL ? .05 : u.act ? .08 : .14;
    }
    s.p = u.p;
    ziel(u, rest, tmp);
    // Schritte: Beine nach zurückgelegter Strecke, nicht nach der Uhr
    s.gait += u.step * 13 / (HEIGHT[u.kind] ?? 1);
    const pace = Math.max(-1, Math.min(1, u.pace));
    if (Math.abs(pace) > .05 && ![1, 2, 3, 6, 9, 11, 13, 14].includes(u.act) && !u.down && !u.dead && !(u.bound > 1)) {
      const g = Math.sin(s.gait), k = Math.abs(pace);
      tmp[at.st] = tmp[at.st] * (1 - k) + g * (u.run ? .62 : .42) * k; tmp[at.y] += Math.abs(Math.cos(s.gait)) * .03 * k; tmp[at.ln] += (u.run ? .26 : .07) * pace; tmp[at.tw] += g * .12 * k;
      const c = Math.cos(s.gait); tmp[at.hl] = Math.max(0, -c) * k; tmp[at.hr] = Math.max(0, c) * k;
      if (u.act !== ACT.BLOCK) { tmp[at.op] += g * .25 * k; tmp[at.ap] -= g * .12 * k; }
    } else if (!u.act && !u.down && !u.bound && !u.turnt && !u.bar) { const b = Math.sin(performance.now() / 620 + u.id); tmp[at.cr] += .008 * b; tmp[at.ap] += .03 * b; }
    // Die Domina steht und geht aufrecht: Kinn hoch, ruhiger Blick zur Seite, kein Wippen. Im Stand lässt sie die Peitsche langsam pendeln
    if (u.kind === 8 && !u.act && !u.down && !u.dead && !u.bound && !u.turnt && !u.bar) {
      const t = performance.now() / 1000 + u.id * 1.9, k = Math.min(1, Math.abs(pace));
      tmp[at.ln] = -.05 * (1 - k) + .015 * k; tmp[at.y] *= .45; tmp[at.sd] += .02 * Math.sin(t * .7) * (1 - k); tmp[at.kn] -= .09;
      tmp[at.kd] += .38 * Math.tanh(2.2 * Math.sin(t * .53)) * (1 - k); tmp[at.ay] += .12 * Math.sin(t * 1.3) * (1 - k); tmp[at.op] += .08; tmp[at.oy] += .14;
    }
    if (u.charge > 0 && u.p < 1) { const z = (Math.random() - .5) * .05 * u.charge; tmp[at.ap] += z; tmp[at.ln] -= .1 * u.charge; tmp[at.sd] += z; tmp[at.cr] += .04 * u.charge; }
    if (u.act && !u.down && u.act !== ACT.DOOM) tmp[at.fl] = 1;
    // Vierbeiner kippen auf die Seite statt auf den Rücken
    if (VIERBEINER.has(u.kind)) { if (u.dead || u.down || u.act === ACT.DOWN) { tmp[at.ro] = Math.min(1.5, Math.abs(tmp[at.tu])); tmp[at.y] *= .4; } if (u.act !== ACT.ROLL) tmp[at.tu] = 0; tmp[at.tw] *= .3; }
    s.w = Math.min(1, s.w + u.dt / s.dur);
    const e = s.w * s.w * (3 - 2 * s.w), row = this.rows++;
    for (let k = 0; k < N; k++) s.cur[k] = s.from[k] + (tmp[k] - s.from[k]) * e;
    haengen(s, pace * (u.run ? .3 : .16), Math.min(.05, u.dt));
    this.data.set(s.cur, row * N);
    return row;
  }
}
/** Lose Teile hängen dem Rumpf nach: gedämpfte Federn, die Tempo und Drehung erst verspätet mitbekommen und dann überschwingen */
function haengen(s, lauf, dt) {
  const c = s.cur, will = [c[at.sd] * -.75 + c[at.ro] * .5, c[at.ln] * .7 + c[at.z] * 1.6 + c[at.tu] * .5, c[at.tw] + c[at.sp]], h = s.hang ??= { p: [...will], v: [0, 0, 0] };
  if (Math.abs(will[2] - h.p[2]) > 5 || Math.abs(will[1] - h.p[1]) > 4) { h.p = [...will]; h.v = [0, 0, 0]; }
  for (let n = 0; n < 2; n++) for (let i = 0; i < 3; i++) { h.v[i] += ((will[i] - h.p[i]) * 95 - h.v[i] * 8.5) * dt / 2; h.p[i] += h.v[i] * dt / 2; }
  const g = (v, m) => Math.max(-m, Math.min(m, v));
  c[at.hx] = g(h.p[0] - will[0], .3); c[at.hz] = g(h.p[1] - will[1] - lauf * .55, .38); c[at.ht] = g(h.p[2] - will[2], 1.1);
}
// Körpermasse: Wie weit Rumpf, Hüfte und Kopf in einen Schlag hineingerissen werden
const MASSE = { 0: .4, 1: .3, 2: 1, 3: .7, 4: .85, 6: .8, 8: .35, 9: .75, 13: .6 }, kante = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ausholen gegen die Schlagrichtung, Durchreißen des ganzen Körpers, Nachfedern. p von 0 bis 3 */
function wucht(kind, p, o) {
  const m = MASSE[kind] ?? .42, los = kante(.97, 1.35, p), aus = 1 - kante(2.55, 3, p), hol = kante(.15, .95, p) * (1 - los), q = Math.max(0, p - 1.85), nach = p > 1.85 ? Math.exp(-q * 4.2) * aus : 0, dreh = o[at.tw];
  // Erst in die Knie, dann hoch in den Schlag
  o[at.cr] += m * (.07 * kante(0, .45, p) * (1 - kante(.6, 1.05, p)) + .09 * los * aus);
  o[at.tw] *= 1 + .4 * m * aus; o[at.sp] += m * aus * (hol * dreh * .32 + los * dreh * .42);
  o[at.ln] += m * (-.15 * hol + .15 * los * aus + .24 * nach * Math.cos(q * 17));
  o[at.sd] += m * (.12 * hol * Math.sign(dreh) - .1 * los * aus * Math.sign(dreh) + .14 * nach * Math.sin(q * 15));
  o[at.z] += m * (-.07 * hol + .1 * los * aus); o[at.st] += m * .16 * los * aus * (Math.sign(o[at.st]) || 1);
  o[at.ap] += .2 * m * nach * Math.sin(q * 19); o[at.op] += .28 * m * nach * Math.sin(q * 16 + 1);
  // Der Kopf hält den Blick aufs Ziel und nickt beim Aufprall nach
  o[at.kd] -= dreh * .5 * aus; o[at.kn] += aus * (-.45 * o[at.ln]) + m * .8 * nach * Math.cos(q * 15);
  o[at.qu] += m * (.05 * kante(.95, 1.25, p) * (1 - kante(1.5, 1.8, p)) - .1 * nach * Math.cos(q * 20));
  return o;
}
function ziel(u, rest, out) {
  if (u.bar) return zechen(u, out);
  if (u.turnt) return turnen(u, out);
  if (u.dead > 9) { const e = FINALE[u.dead - 10][1].at(-1)[1]; for (let k = 0; k < N; k++) out[k] = e[FELD[k]] ?? 0; out[at.bp] = Math.max(out[at.bp], 2.2); return out; }
  if (u.act === ACT.GLORY || u.act === ACT.DOOM) {
    lies(tafel(FINALE[u.mv][u.act - ACT.GLORY], rest, 1), u.p, 1, out);
    // Dem Sterbenden sinkt die Waffe aus der Haltung
    if (u.act === ACT.DOOM) out[at.bp] = Math.max(out[at.bp], 2.2 * Math.min(1, u.p * 4));
    beben(u, out);
    return out;
  }
  if (u.dead) return lies(tafel(TOD[(u.dead - 1) % TOD.length], rest, 1), u.p, 1, out);
  if (u.bound) return windet(u, out), out;
  if (u.down) { for (let k = 0; k < N; k++) out[k] = LIEGT[FELD[k]] ?? 0; return out; }
  if (u.act === ACT.LIGHT || u.act === ACT.HEAVY) return wucht(u.kind, u.p, lies(tafel(BEWEGUNG[u.mv] ?? BEWEGUNG[0], rest, 3), u.p, 3, out));
  if (u.act === ACT.CRIT) return wucht(u.kind, u.p, lies(tafel(KONTER, rest, 3), u.p, 3, out));
  if (u.act === ACT.BLOCK) { for (let k = 0; k < N; k++) out[k] = BLOCK[FELD[k]] ?? rest[FELD[k]] ?? 0; return out; }
  const keys = u.act === ACT.ROLL && u.mv === 1 ? HANDLUNG.satz : HANDLUNG[u.act];
  if (keys) return lies(tafel(keys, rest, 1), u.p, 1, out);
  for (let k = 0; k < N; k++) out[k] = rest[FELD[k]] ?? 0;
  return out;
}
/** Verlauf eines Zuges an der Tüte: 0 bis 1, je Figur eigener Takt. Ausgeatmet wird ab .42. */
export const zug = id => (performance.now() / 1000 * (.16 + id % 5 * .008) + id * .37) % 1;
/** In der Wirtschaft: 6 trinken, 7 würfeln, 8 lümmeln, 9 essen, 10 rauchen (Nummern wie A_ in ai.rs). sitz: auf der Bank */
function zechen(u, out) {
  const t = performance.now() / 1000 * (.9 + u.id % 5 * .05) + u.id * 1.9, unten = u.sitz ? { cr: .2, st: .3 } : { cr: .03, st: .12 }, s = Math.sin(t * 1.1), w = x => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };
  let P;
  if (u.bar === 6) { const k = t * .3 % 1, z = w(k * 5) * w((.55 - k) * 6); P = { ap: -.95 - 1.35 * z, ay: .35 * z + .1, bp: 0, ln: .12 - .34 * z, op: -.7, oy: -.3, sd: .05 * s, tw: .08 * s }; }
  else if (u.bar === 7) { const k = t * .42 % 1, r = k < .55 ? Math.sin(t * 27) * .16 : 0, z = w((k - .55) * 9) * w((1 - k) * 4); P = { ap: -1.5 + r + .7 * z, az: .16 * z, ay: .2, bp: .5, ln: .16 + .22 * z, op: -.75, oy: -.25, tw: .2 * z - .1, sd: r * .1 }; }
  else if (u.bar === 9) { const k = Math.abs(Math.sin(t * 2.2)); P = { ap: -1.7 - .5 * k, ay: .55, op: -1.7 - .5 * k, oy: -.55, bp: .4, ln: .26 - .16 * k, tw: .06 * s, sd: .03 * Math.sin(t * 7) }; }
  else if (u.bar === 10) { const k = zug(u.id), z = w(k * 8) * w((.36 - k) * 10), aus = w((k - .4) * 9) * w((.8 - k) * 5); P = { ap: -.85 - 1.5 * z, ay: .5 * z + .25, az: .03 * z, bp: 1.4, ln: .1 * z - .3 * aus - .02, op: u.sitz ? -.6 : -.15, oy: -.2, sd: .07 * s, tw: .1 * Math.sin(t * .4) }; }
  else { const lacht = Math.sin(t * .37) > .72; P = { ap: -.5, ay: -.5, op: -.55, oy: .5, bp: 1.6, ln: -.14 + (lacht ? .1 * Math.sin(t * 13) : .04 * s), sd: .07 * s, tw: .16 * Math.sin(t * .43) }; }
  for (let k = 0; k < N; k++) out[k] = P[FELD[k]] ?? unten[FELD[k]] ?? 0;
  out[at.xx] = 1;
  return out;
}
/** Im Gym: 1 Bankdrücken, 2 Kniebeugen, 3 Sandsack, 4 Liegestütze. Jede in ihrem eigenen Takt, zwischendurch Pause. */
function turnen(u, out) {
  const t = performance.now() / 1000 * (.9 + u.id % 5 * .06) + u.id * 1.7, satz = (t * .11) % 1 > .84, z = satz ? .5 + .5 * Math.sin(t * 1.6) * .15 : .5 - .5 * Math.cos(t * 2.6), muehe = satz ? 0 : Math.sin(t * 31) * .012 * z;
  const P = [null,
    { tu: -1.57, y: -.3, ap: -1.57, ay: -.12, op: -1.57, oy: .12, az: -.1 + .22 * z, oz: -.1 + .22 * z, st: .16, xx: 1, sd: muehe * 2 },
    { cr: .3 * (1 - z), ln: .1 + .34 * (1 - z), ap: -2.25, ay: -.35, op: -2.25, oy: .35, az: -.06, oz: -.06, st: .1, xx: 1, sd: muehe },
    (() => { const k = satz ? 0 : t * 3.4, a = Math.max(0, Math.sin(k)) ** 3, b = Math.max(0, -Math.sin(k)) ** 3; return { ap: -1.25 - .2 * a, az: -.08 + .3 * a, ay: .15, op: -1.25 - .2 * b, oz: -.08 + .3 * b, oy: -.15, tw: .5 * (a - b), ln: .14 + .1 * (a + b), cr: .06 + .02 * Math.sin(k * 2), st: .22, xx: 1 }; })(),
    { tu: 1.45 - .1 * z, y: -.24 + .11 * z, ap: -1.5, ay: -.15, op: -1.5, oy: .15, az: -.08 + .1 * z, oz: -.08 + .1 * z, xx: 1, sd: muehe }][u.turnt];
  for (let k = 0; k < N; k++) out[k] = P[FELD[k]] ?? 0;
  return out;
}
/** Treffer eines Todesstoßes durchlaufen beide Körper: Das Opfer zuckt, der Mörder federt nach */
function beben(u, out) {
  const m = MARKEN[u.mv], d = DAUER[u.mv] / 20, opfer = u.act === ACT.DOOM, liegt = Math.abs(out[at.tu]) > 1.1 ? .4 : 1, z = u.p - m[0];
  if (z < 0) return;
  for (const q of m) {
    const t = (u.p - q) * d; if (t < 0) break;
    const k = Math.exp(-t * (opfer ? 5.5 : 9)) * (q === m.at(-1) ? 1.35 : 1);
    if (opfer) { out[at.ln] += Math.sin(t * 30) * .2 * k * liegt; out[at.tw] += Math.sin(t * 23 + 1) * .24 * k * liegt; out[at.sd] += Math.sin(t * 19) * .13 * k * liegt; out[at.ap] += Math.sin(t * 26) * .6 * k; out[at.op] += Math.sin(t * 29 + 2) * .6 * k; out[at.st] += Math.sin(t * 21) * .25 * k; out[at.kn] += Math.sin(t * 24) * .55 * k; out[at.kr] += Math.sin(t * 18 + 1) * .4 * k; }
    else { out[at.cr] += .05 * k; out[at.ln] += .08 * k * Math.cos(t * 34); out[at.ap] += .1 * k * Math.sin(t * 40); out[at.kn] += .3 * k * Math.cos(t * 28); }
  }
  // Bis zum letzten Treffer zittert es vor Schmerz
  if (opfer && u.p < m.at(-1)) { const t = u.p * d; out[at.tw] += Math.sin(t * 47) * .035; out[at.ln] += Math.sin(t * 53) * .02; out[at.ap] += Math.sin(t * 41) * .06; out[at.op] += Math.sin(t * 44) * .06; }
}
/** Gefesselte: 1 geführt, 2 Streckbank, 3 Kreuz, 4 Kitzelstuhl, 5 Bottich, 6 in der Zelle */
const FESSEL = [null,
  { ap: -.75, ay: .5, op: -.75, oy: -.5, ln: .3, cr: .04 },
  { tu: -1.57, y: -.23, ap: -2.9, ay: -.15, op: -2.9, oy: .15 },
  { ap: -2.25, ay: -1.15, op: -2.25, oy: 1.15, ln: .1 },
  { tu: -.95, y: -.05, ap: -.6, ay: -.5, op: -.6, oy: .5, ln: .25 },
  { ap: -1.35, ay: -.9, op: -1.35, oy: .9 },
];
/** pain von 0 bis 1: wie stark er sich gerade windet */
function windet(u, out) {
  const f = FESSEL[u.bound], t = performance.now() / 1000 + u.id * 1.7, w = Math.sin(t * 17), s = Math.sin(t * 2.1), p = u.pain;
  for (let k = 0; k < N; k++) out[k] = f[FELD[k]] ?? 0;
  out[at.xx] = u.kind >= 16 ? 1 : 0;
  if (u.bound === 1) return;
  out[at.tw] += w * .3 * p + s * .05; out[at.sd] += Math.sin(t * 13) * .14 * p; out[at.ln] += (u.bound === 2 ? -.3 : .25) * p * Math.abs(Math.sin(t * 9)) + (1 - p) * (u.bound === 3 ? .16 : .04) + s * .02;
  out[at.st] += Math.sin(t * 23) * (u.bound === 4 ? .75 : .2) * p; out[at.ap] += w * .12 * p; out[at.op] -= w * .12 * p;
  if (u.bound === 5) { out[at.y] += .04 * s - .05; out[at.ap] += .25 * Math.sin(t * 3.1); out[at.op] += .25 * Math.sin(t * 3.7); }
}
const BLOCK = { ...wach, op: -.3, oy: -1.3, oz: .12, tw: -.42, ln: .12, cr: .08, st: .2, ap: -.3, bp: .8 };

// ---- Klinge im Raum, dieselbe Rechnung wie im Shader ----
const rx = (v, a) => { const c = Math.cos(a), s = Math.sin(a), y = v[1]; v[1] = y * c - v[2] * s; v[2] = y * s + v[2] * c; };
const ry = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = x * c + v[2] * s; v[2] = -x * s + v[2] * c; };
const rz = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = x * c - v[1] * s; v[1] = x * s + v[1] * c; };
/** Punkt der Klinge in Weltkoordinaten. l: Abstand vom Griff in Modellmaßen, unit: [x, z, dx, dz, y, Größe] */
export function klinge(kind, l, P, unit, left) {
  const H = HEIGHT[kind], b = LEIB[kind], G = GRIFF[kind] ?? GRIFF[0], g = v => P[at[v]];
  const sx = (left ? 1 : -1) * b.sx, sy = b.sh, h = [(left ? -1 : 1) * G[0] - sx, G[1] - sy, G[2]];
  rx(h, left ? g('op') : g('ap')); ry(h, left ? g('oy') : g('ay'));
  const v = [0, l, 0];
  if (left) { rx(v, g('op') + 1.57); ry(v, g('oy')); } else { rx(v, g('bp')); ry(v, g('by')); }
  const q = [h[0] + sx + v[0], h[1] + sy + v[1], h[2] + v[2] + (left ? g('oz') : g('az')) * H], hip = b.hip;
  q[1] -= hip; ry(q, g('tw')); rx(q, g('ln')); rz(q, g('sd')); q[1] += hip - g('cr') * H;
  const f = g('qu'); q[1] *= 1 + f; q[0] *= 1 - f * .45; q[2] *= 1 - f * .45;
  q[1] -= .35 * H; rx(q, g('tu')); q[1] += .35 * H; ry(q, g('sp'));
  q[2] += g('z') * H; q[1] += g('y') * H;
  const [x, z, dx, dz, y, k] = unit, m = Math.hypot(dx, dz) || 1;
  return [x + (dz / m * q[0] + dx / m * q[2]) * k, y + q[1] * k, z + (-dx / m * q[0] + dz / m * q[2]) * k];
}
/** Haltung einer Bewegung an einer Stelle, unabhängig vom laufenden Zustand. Für die Klingenspur. */
export const probe = (mv, cls, kind, p, crit) => wucht(kind, p, lies(tafel(crit ? KONTER : BEWEGUNG[mv] ?? BEWEGUNG[0], STAND[kind === 0 ? cls : 0], 3), p, 3, scratch));
/** Bewegungen ohne Klinge: Tritt, Schildstoß, Biss, Ansprung, Wegstoßen */
export const STUMPF = new Set([30, 34, 43, 44, 45]);
export const LINKS = new Set([42]);
