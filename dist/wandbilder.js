// Motive an verstärkten Wänden: je Ebene zwei Felder nebeneinander, 64 Texel breit und hoch, y = 0 ist oben.
// Reihenfolge wie `art` in sim/src/mesh.rs.
const klemm = v => v < 0 ? 0 : v > 1 ? 1 : v;
// Formen liefern Deckung von 0 bis 1
const kreis = (x, y, r, k = 1) => (a, b) => klemm(r - Math.hypot(a - x, (b - y) * k) + .5);
const oval = (x, y, rx, ry) => (a, b) => klemm((1 - Math.hypot((a - x) / rx, (b - y) / ry)) * Math.min(rx, ry) + .5);
const strich = (x0, y0, x1, y1, r, r1 = r) => (a, b) => { const dx = x1 - x0, dy = y1 - y0, t = klemm(((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1)); return klemm(r + (r1 - r) * t - Math.hypot(a - x0 - dx * t, b - y0 - dy * t) + .5); };
const zug = (p, r, r1 = r) => (a, b) => { let m = 0; for (let i = 0; i + 1 < p.length; i++) m = Math.max(m, strich(...p[i], ...p[i + 1], r + (r1 - r) * i / (p.length - 1), r + (r1 - r) * (i + 1) / (p.length - 1))(a, b)); return m; };
const feld = (x, y, w, h) => (a, b) => klemm(Math.min(a - x, x + w - a, b - y, y + h - b) + .5);
const bogen = (x, y0, y1, w) => (a, b) => { const o = y0 + w * 1.1, d = Math.abs(a - x), q = b >= o ? w : w * Math.sqrt(klemm(1 - ((o - b) / (w * 1.1)) ** 2 * .98)); return klemm(Math.min(q - d, y1 - b, b - y0 + .5) + .5); };
const oder = (...f) => (a, b) => Math.max(...f.map(g => g(a, b))), ohne = (f, g) => (a, b) => Math.min(f(a, b), 1 - g(a, b)), und = (f, g) => (a, b) => Math.min(f(a, b), g(a, b));

export function wandbilder(put, { S, mauer, soil, dirt, mixc, step, at, N, rnd, erste }) {
  const H = S / 2;
  /** Eine Ebene malen. links und rechts bekommen Werkzeuge für ihr Feld. */
  const tafel = (l, links, rechts) => {
    const C = [], T = new Float32Array(S * S), G = new Float32Array(S * S);
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const [c, h, g] = mauer(x, y, k), lauf = step(.54, .72, at(N[3], x * 2 + l * 13, 7)) * step(.25, .8, at(N[1], x + l * 29, y >> 1));
      C.push(mixc(c, [20, 17, 16], lauf * .6)); T[k] = h; G[k] = g + lauf * .3;
    }
    const malen = ox => {
      const n = (i, x, y) => at(N[i], x + ox + l * 37, y + H + l * 11);
      /** f Form, c Farbe oder (x, y, Deckung) => Farbe, h Höhe oder Funktion, m Deckkraft, g Glanz. h = null lässt das Relief stehen. */
      const m = (f, c, h = null, o = 1, g = null) => {
        for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
          const t = f(x + .5, y + .5) * (typeof o === 'function' ? o(x, y) : o); if (t <= .02) continue;
          const k = (y + H) * S + x + ox, q = typeof c === 'function' ? c(x, y) : c;
          C[k] = mixc(C[k], q.map(v => v * (.78 + n(2, x, y) * .44)), t); if (h !== null) T[k] += ((typeof h === 'function' ? h(x, y) : h) - T[k]) * t; if (g !== null) G[k] += (g - G[k]) * t;
        }
      };
      m.n = n; return m;
    };
    links(malen(0)); rechts(malen(H));
    // Das Alter liegt über jedem Motiv: Ruß von oben, Moder von unten, Risse, Ausblühungen, abgegriffene Grate
    if (l < erste + 15 || l > erste + 16) for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const Y = y % H, a = at(N[1], x + l * 23, y + l * 7), b = at(N[0], x + l * 41, y), f = at(N[4], x, y + l * 3);
      const russ = step(20, 0, Y + a * 16) * .5, moder = step(44, 62, Y + (b - .5) * 26) * step(.42, .62, a), riss = Math.abs(at(N[3], x + l * 19, y) - at(N[1], x + 30, y + l * 9)) < .011 ? 1 : 0, salz = step(.7, .82, b) * step(.45, .7, f), grat = step(.9, 1.25, T[k]);
      let c = mixc(C[k], [16, 14, 14], russ); c = mixc(c, mixc([30, 27, 20], [46, 56, 32], f), moder * .62); c = mixc(c, [128, 122, 108], salz * .3);
      C[k] = c.map(v => v * (1 - riss * .55) * (1 + grat * .22 * f)); T[k] -= riss * .22; G[k] = Math.min(1, G[k] + moder * .35);
    }
    put(l, (x, y, k) => [C[k], T[k], G[k]], 3.4);
  };
  const STEIN = [98, 91, 84], TIEF = [17, 14, 15], EISEN = [62, 56, 54], ROST = [92, 54, 32], KNOCHEN = [138, 126, 100], KNOCHEN2 = [92, 82, 64], BLUT = [58, 9, 9], HOLZ = [66, 45, 29], HOLZ2 = [44, 30, 20], GOLD = [128, 94, 40];
  const rahmen = (m, x, y0, y1, w, d = 4) => { m(bogen(x, y0 - d, y1 + d * .4, w + d), STEIN, .95, 1, .12); m(bogen(x, y0, y1, w), (a, b) => mixc(TIEF, [30, 26, 25], m.n(1, a, b)), .12, 1, .1); };
  const schaedel = (m, x, y, r, c = KNOCHEN, leer = TIEF) => {
    m(oder(oval(x, y, r, r * .95), feld(x - r * .58, y + r * .4, r * 1.16, r * .85)), c, (a, b) => 1.15 - Math.hypot(a - x, b - y) / r * .35, 1, .2);
    for (const s of [-1, 1]) m(oval(x + s * r * .4, y + r * .12, r * .27, r * .3), leer, .3); m(strich(x, y + r * .42, x, y + r * .62, r * .1), leer, .4);
    if (r > 3.5) for (const s of [-.34, -.1, .14, .38]) m(strich(x + s * r, y + r * .92, x + s * r, y + r * 1.2, .35), leer, .5, .8);
  };
  const wurzel = (m, x, y, l, w) => { const p = [[x, y]]; for (let i = 0; i < 6; i++) { w += (rnd() - .5) * 1.1; x += Math.cos(w) * l / 6; y += Math.sin(w) * l / 6; p.push([x, y]); } m(zug(p, 1.5, .5), [52, 37, 25], 1, 1, .1); return p; };
  /** Putz, an vielen Stellen abgefallen */
  const putz = (m, f, c = [104, 94, 78]) => { const heil = (a, b) => step(.36, .5, m.n(1, a, b) * .75 + m.n(2, a, b) * .25); m(f, (a, b) => mixc(c, [70, 60, 50], m.n(0, a, b)), .78, heil, .06); return heil; };

  // 0 Schlicht: einmal glatt mit Wasserläufen, einmal mit Riss und herausgefallenem Stein
  tafel(erste, () => {}, m => { m(zug([[14, 4], [18, 15], [15, 26], [23, 37], [20, 50], [26, 62]], 1.1, .5), TIEF, .1); m(zug([[15, 26], [8, 34], [9, 42]], .7, .3), TIEF, .2); m(oval(43, 22, 7.5, 4.6), TIEF, .1); m(oval(43, 24.5, 5, 1.6), [58, 50, 46], .35); });
  // 1 Beinhaus: Reihen von Schädeln über gestapelten Knochen
  const beinhaus = v => m => {
    m(feld(4, 4, 56, 56), STEIN, 1, 1, .1); m(feld(7, 7, 50, 50), TIEF, .1);
    for (let r = 0; r < 3; r++) { const y = 14 + r * 17; for (let k = 0; k < 4; k++) if ((k + r * 3 + v) % 7 !== 5) schaedel(m, 13.5 + k * 12.2 + (r & 1) * .8, y + (rnd() - .5), 5.1 + rnd() * .5, mixc(KNOCHEN, KNOCHEN2, rnd() * .9)); for (let k = 0; k < 11; k++) m(kreis(9.5 + k * 4.6, y + 8.2, 1.9), mixc(KNOCHEN2, [60, 52, 42], rnd()), .7); }
  };
  tafel(erste + 1, beinhaus(0), beinhaus(3));
  // 2 Gitterfenster: dahinter Augen, daneben Hände an den Stäben
  const gitter = (m, inhalt) => { rahmen(m, 32, 13, 50, 14); inhalt(); for (const x of [22, 27, 32, 37, 42]) m(strich(x, 14, x, 50, 1.05), ROST, .7, bogen(32, 13, 50, 14), .5); for (const y of [27, 40]) m(feld(18, y, 28, 2.2), ROST, .75, 1, .5); };
  tafel(erste + 2, m => gitter(m, () => { for (const [x, y] of [[29.4, 33], [34.6, 33.4]]) m(oval(x, y, 1.5, .9), [188, 150, 60], .2, 1, 0); }), m => {
    gitter(m, () => m(oval(33, 34, 7, 8), [34, 29, 28], .2)); for (const [x, y] of [[27, 31], [37, 34]]) { for (let f = 0; f < 4; f++) m(strich(x - 2.6, y + f * 1.7, x + 2.4, y + f * 1.7 + .5, .75), [112, 90, 76], 1); m(strich(x + 2, y + 2, x + 5, y + 9, 1.4), [74, 58, 50], .5); }
    m(strich(27, 41, 26.5, 56, 1, .4), BLUT, null, .8, .7); });
  // 3 Fratzen: gehörnter Dämon, Wasserspeier mit offenem Maul
  const fratze = (m, maul) => {
    m(kreis(32, 32, 22), STEIN, .82); m(kreis(32, 32, 19.5), [66, 60, 58], .5);
    for (const s of [-1, 1]) { m(zug([[32 + s * 9, 21], [32 + s * 17, 14], [32 + s * 19, 5], [32 + s * 14, 2]], 3, .8), [80, 72, 66], 1.15); m(zug([[32 + s * 13, 32], [32 + s * 20, 29], [32 + s * 23, 24]], 2.4, .6), [86, 79, 73], 1); }
    m(oval(32, 32, 14, 16), [94, 87, 80], (a, b) => 1.25 - Math.hypot((a - 32) / 14, (b - 32) / 16) * .3);
    for (const s of [-1, 1]) { m(strich(32 + s * 3, 27, 32 + s * 11, 22.5, 2), [104, 96, 88], 1.4); m(oval(32 + s * 6.4, 29, 3.2, 2), TIEF, .5); m(kreis(32 + s * 6, 29.2, .9), maul ? [40, 32, 30] : [150, 34, 20], .8, 1, .8); m(strich(32 + s * 4, 36, 32 + s * 10, 42, 1), [58, 52, 50], .8); }
    m(oval(32, 34, 3, 4), [106, 98, 90], 1.45); for (const s of [-1, 1]) m(kreis(32 + s * 1.7, 36.6, .9), TIEF, .8);
    if (maul) { m(oval(32, 43.5, 6.5, 5.4), TIEF, .1); for (const [x, y] of [[27, 40.5], [37, 40.5], [29, 47], [35, 47]]) m(strich(x, y, x + (32 - x) * .15, y + (y < 43 ? 3.4 : -2.8), 1.1, .3), KNOCHEN2, 1); m(zug([[32, 45], [31.5, 53], [32.5, 63]], 2.4, 1.4), [50, 12, 11], null, .85, .9); }
    else { m(oval(32, 43, 8, 3), TIEF, .3); for (let k = -3; k < 4; k++) m(strich(32 + k * 2.2, 41, 32 + k * 2.2, 43.6, .9, .3), KNOCHEN2, 1); }
  };
  tafel(erste + 3, m => fratze(m, false), m => fratze(m, true));
  // 4 Totentanz auf altem Putz: Tod mit Sense, König mit Gerippe
  const gerippe = (m, x, y, o, c, k = 1) => { m(kreis(x, y, 4 * k), c, null, o); for (const s of [-1, 1]) m(kreis(x + s * 1.5 * k, y, 1 * k), [40, 34, 30], null, o); m(strich(x, y + 4 * k, x, y + 22 * k, .9 * k), c, null, o); for (let i = 0; i < 4; i++) m(strich(x - 4.5 * k + i * .4, y + (8 + i * 2.6) * k, x + 4.5 * k - i * .4, y + (7.4 + i * 2.6) * k, .7 * k), c, null, o); m(strich(x - 3.4 * k, y + 21 * k, x + 3.4 * k, y + 21 * k, 1.4 * k), c, null, o); };
  tafel(erste + 4, m => {
    const o = putz(m, feld(3, 3, 58, 58)), d = [44, 30, 28], c = [126, 112, 88];
    m(ohne(kreis(44, 14, 9), kreis(48, 12, 8)), [120, 50, 34], null, o); m(zug([[22, 16], [14, 34], [12, 58], [40, 58], [34, 34], [28, 16]], 3.5), d, null, o); m(feld(16, 26, 18, 32), d, null, o); m(kreis(25, 15, 6.4), d, null, o); m(kreis(25.5, 16, 4), c, null, o); for (const s of [-1, 1]) m(kreis(25.5 + s * 1.6, 15.6, 1.1), [22, 15, 14], null, o); m(feld(23.6, 19.2, 4, .8), [22, 15, 14], null, o);
    m(strich(46, 14, 39, 58, .9), [62, 40, 26], null, o); m(zug([[46, 14], [36, 8], [24, 7], [14, 11]], 1.5, .4), [96, 92, 86], null, o); m(strich(30, 28, 42, 34, 1.7), d, null, o); m(kreis(42.6, 34, 1.6), c, null, o); }, m => {
    const o = putz(m, feld(3, 3, 58, 58)); m(feld(4, 54, 56, 5), [70, 62, 44], null, o); gerippe(m, 18, 14, o, [124, 112, 90]); for (const [a, b, c, e] of [[16, 35, 11, 45], [11, 45, 15, 55], [20, 35, 25, 44], [25, 44, 22, 55], [14, 22, 9, 31], [22, 22, 31, 27]]) m(strich(a, b, c, e, 1), [124, 112, 90], null, o);
    m(zug([[44, 24], [36, 54], [54, 54]], 3), [92, 26, 24], null, o); m(feld(38, 32, 13, 24), [92, 26, 24], null, o); m(oval(45, 26, 6, 7), [92, 26, 24], null, o); m(kreis(45, 16, 4), [130, 100, 80], null, o); m(feld(41, 9.5, 8, 2.6), GOLD, null, o); for (const x of [41.6, 45, 48.4]) m(strich(x, 10, x, 7, .8), GOLD, null, o); m(strich(40, 26, 31, 27, 1.3), [92, 26, 24], null, o); });
  // 5 Runenkreis und das Auge im Herzen
  const runen = [[[0, -3, 0, 3], [0, -2, 2.4, -.4], [2.4, -.4, 0, 1]], [[-2, -3, -2, 3], [2, -3, 2, 3], [-2, 0, 2, 0]], [[0, -3, 0, 3], [-2, -1, 2, 1]], [[-2, 3, 0, -3], [0, -3, 2, 3], [-1, 1, 1, 1]], [[-1, -3, -1, 3], [-1, -3, 2, -1.4], [-1, 0, 2, 1.6]], [[0, -3, -2, 0], [-2, 0, 2, 0], [2, 0, 0, 3]]];
  tafel(erste + 5, m => {
    const c = [126, 30, 24], ring = (r, w) => (a, b) => klemm(w - Math.abs(Math.hypot(a - 32, b - 32) - r) + .5), o = (a, b) => .55 + .45 * step(.3, .5, m.n(1, a, b)); m(ring(26, .8), c, .3, o, .5); m(ring(17.5, .7), c, .3, o, .5);
    for (let k = 0; k < 10; k++) { const w = k * .6283, x = 32 + Math.sin(w) * 21.8, y = 32 - Math.cos(w) * 21.8; for (const [a, b, d, e] of runen[k * 5 % 6]) m(strich(x + a * .8, y + b * .8, x + d * .8, y + e * .8, .55), c, .3, o, .5); }
    for (let k = 0; k < 5; k++) { const p = i => [32 + Math.sin(i * 2.513) * 16, 32 - Math.cos(i * 2.513) * 16]; m(strich(...p(k), ...p(k + 1), .7), c, .3, o, .5); } m(kreis(32, 32, 3), TIEF, .1); for (const [x, y, l] of [[20, 50, 8], [41, 53, 7], [32, 48, 12]]) m(strich(x, y, x, y + l, .7, .3), BLUT, null, .8, .6); }, m => {
    const o = putz(m, kreis(32, 32, 28), [84, 74, 66]); for (let k = 0; k < 16; k++) { const w = k * .3927; m(strich(32 + Math.cos(w) * 17, 32 + Math.sin(w) * 17, 32 + Math.cos(w) * (k & 1 ? 23 : 27), 32 + Math.sin(w) * (k & 1 ? 23 : 27), 1.3, .3), [116, 70, 34], null, o); }
    m(oder(kreis(26, 26, 8), kreis(38, 26, 8), zug([[32, 26], [32, 36]], 10, 6), strich(32, 34, 32, 46, 8, 1)), [98, 22, 22], null, o); m(oval(32, 31, 8.5, 4.6), [122, 112, 92], null, o); m(kreis(32, 31, 3.5), [116, 78, 24], null, o); m(oval(32, 31, .9, 3.2), [16, 10, 10], null, o); for (const x of [26, 32, 37]) m(strich(x, 36, x, 48 + x % 7, .8, .3), [70, 12, 12], null, o); });
  // 6 Behänge, von Motten und Klingen zerrissen
  const behang = (m, c, d, zeichen) => {
    const saum = x => 53 + 4 * Math.sin(x * .9) - 9 * step(.55, .7, m.n(1, x, 3)), stoff = (a, b) => klemm(Math.min(a - 11, 53 - a, b - 7, saum(a) - b) + .5) * (1 - step(.66, .72, m.n(3, a * 1.5, b * 1.5)) * .95);
    m((a, b) => stoff(a - 2, b - 2), [10, 8, 8], .4, .7); m(stoff, (a, b) => { const falte = .72 + .28 * Math.sin(a * .55 + Math.sin(b * .07) * 1.2), rand = a < 14 || a > 50 || b < 11; return (rand ? d : c).map(v => v * falte * (1 - b * .006)); }, (a) => .95 + .1 * Math.sin(a * .55), 1, .03);
    zeichen((f, q) => m(und(f, stoff), q, null, .9)); m(feld(7, 5, 50, 2.6), HOLZ, 1.2); for (const x of [7, 57]) m(kreis(x, 6.3, 2.5), ROST, 1.25, 1, .5);
  };
  tafel(erste + 6, m => behang(m, [88, 18, 18], [104, 76, 34], z => { z(kreis(32, 27, 8), [132, 118, 92]); z(feld(28, 32, 8, 6), [132, 118, 92]); for (const s of [-1, 1]) { z(oval(32 + s * 3.3, 27.5, 2.2, 2.6), [34, 9, 9]); z(zug([[32 + s * 7, 22], [32 + s * 12, 18], [32 + s * 12, 12]], 1.8, .6), [132, 118, 92]); } z(feld(27, 34.5, 10, .8), [34, 9, 9]); }), m => behang(m, [28, 26, 34], [96, 90, 80], z => { z(strich(32, 15, 32, 45, 1.4), [122, 112, 94]); z(feld(25, 21, 14, 2), [122, 112, 94]); z(strich(32, 44, 32, 49, 1.8, .3), [122, 112, 94]); for (const s of [-1, 1]) z(zug([[32 + s * 5, 27], [32 + s * 10, 33], [32 + s * 7, 41]], 1.1, .5), [98, 20, 20]); }));
  // 7 Zugemauerter Bogen und Mauerbruch mit Wurzeln
  tafel(erste + 7, m => {
    m(bogen(32, 6, 64, 21), STEIN, .95); const f = bogen(32, 10, 64, 17); m(f, [30, 25, 23], .3);
    for (let r = 0; r < 10; r++) for (let k = -1; k < 4; k++) { const x = 15 + k * 11.5 + (r & 1) * 5.7, y = 9 + r * 5.6; if ((r * 7 + k * 3) % 13 !== 4) m(und(feld(x + .6, y + .5 + rnd(), 10.2, 4.2), f), mixc([86, 62, 50], [58, 46, 42], rnd()), .6 + rnd() * .2); } m(zug([[26, 63], [30, 48], [27, 36], [33, 26]], 1, .4), TIEF, .1); }, m => {
    const loch = (a, b) => klemm((17 + 9 * m.n(3, a * 1.3, b * 1.3) - Math.hypot(a - 31, (b - 35) * 1.05)) * .6), erde = soil([54, 40, 31], [30, 23, 19]); m((a, b) => loch((a - 31) * .86 + 31, (b - 35) * .86 + 35), [40, 35, 33], .5); m(loch, (a, b) => erde(a | 0, b | 0, (b | 0) * S + (a | 0))[0], .12);
    for (const [x, y, l, w] of [[22, 22, 34, 1.4], [32, 17, 42, 1.7], [41, 24, 32, 1.9], [36, 30, 26, .7], [25, 32, 26, 2.4]]) { const p = wurzel(m, x, y, l, w); wurzel(m, ...p[3], l * .4, w + .8); } });
  // 8 Blut: Hände, die abgerutscht sind, und ein gezählter Kalender
  const hand = (m, x, y, r, o, zieh) => { const p = (a, b) => [x + a * Math.cos(r) - b * Math.sin(r), y + a * Math.sin(r) + b * Math.cos(r)]; m(kreis(x, y, 3.3), BLUT, null, o, .4); for (const [a, b] of [[-3.4, -5.4], [-1.2, -7.2], [1.2, -7], [3.2, -5.6], [5.4, -.4]]) m(strich(...p(a * .5, b * .4), ...p(a, b), .95), BLUT, null, o, .4); if (zieh) for (const d of [-2, 0, 1.8]) m(strich(x + d, y, x + d * 1.3, y + zieh + d, 1, .4), BLUT, null, o * .7, .4); };
  tafel(erste + 8, m => { hand(m, 22, 22, -.2, .95, 26); hand(m, 38, 28, .25, .85, 18); hand(m, 48, 16, .5, .5, 0); m(oval(30, 60, 17, 4), BLUT, null, .8, .8); }, m => {
    for (let r = 0; r < 4; r++) for (let g = 0; g < 4; g++) { if (r === 3 && g > 1) break; const x = 9 + g * 12.5, y = 9 + r * 11; for (let k = 0; k < 4; k++) m(strich(x + k * 2.2, y + rnd(), x + k * 2.2 + .4, y + 6.5 + rnd(), .5), [124, 114, 102], .25); m(strich(x - 1.4, y + 5.5, x + 8.4, y + 1.4, .5), [124, 114, 102], .25); } hand(m, 47, 48, .4, .7, 9); });
  // 9 Vergessene: Gerippe in Ketten, leere Eisen
  const glieder = (m, x, y0, y1) => { for (let y = y0, i = 0; y < y1; y += 3.1, i++) m(i & 1 ? strich(x, y, x, y + 2.4, .7) : ohne(oval(x, y + 1.2, 1.8, 2.2), oval(x, y + 1.2, .7, 1)), ROST, .95, 1, .5); };
  tafel(erste + 9, m => {
    const c = KNOCHEN2, b = (...a) => m(strich(...a), c, 1); m(oval(32, 40, 15, 22), [26, 22, 21], .4, .6); for (const x of [17, 47]) { m(kreis(x, 7, 2.4), EISEN, 1.1, 1, .6); glieder(m, x, 9, 17); m(feld(x - 2.4, 17, 4.8, 3), ROST, 1.1, 1, .5); }
    b(17, 19, 22, 29, 1.1); b(22, 29, 28, 29, 1.1); b(47, 19, 42, 29, 1.1); b(42, 29, 36, 29, 1.1); schaedel(m, 34, 23, 5, KNOCHEN); b(32, 28, 32, 46, 1.2); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m(zug([[32, 31 + i * 2.7], [32 + s * (6 - i * .5), 32 + i * 2.7], [32 + s * (5 - i * .5), 34 + i * 2.7]], .8, .5), c, .95); m(oval(32, 46.5, 6, 3), c, .9); m(oval(32, 46.5, 2, 1.3), TIEF, .4); b(28, 47, 24, 55, 1.3); b(24, 55, 27, 63, 1.1); b(36, 47, 39, 55, 1.3); b(39, 55, 36, 63, 1.1); m(feld(27, 44, 11, 7), [54, 40, 32], .8, .55); }, m => {
    for (const x of [20, 44]) { m(kreis(x, 11, 3), EISEN, 1.1, 1, .6); m(kreis(x, 11, 1.2), TIEF, .4); glieder(m, x, 13, 34); m(ohne(oval(x, 37, 4, 3.6), oval(x, 37.4, 2.3, 2)), ROST, 1.1, 1, .5); } m(oval(32, 38, 12, 20), [40, 30, 27], null, .5); m(ohne(kreis(32, 20, 6), kreis(32, 20.6, 4)), ROST, 1.15, 1, .5); glieder(m, 32, 4, 13); m(strich(20, 40, 19, 52, .8, .3), BLUT, null, .8, .5); });
  // 10 Mönch in der Nische, Grabplatte
  tafel(erste + 10, m => {
    rahmen(m, 32, 6, 60, 15); const c = [90, 83, 76]; m(oder(zug([[32, 24], [32, 58]], 7, 11), oval(32, 27, 9.5, 8)), c, (a) => 1 - Math.abs(a - 32) * .035, bogen(32, 6, 60, 15)); for (const x of [25, 29.5, 34.5, 39]) m(strich(x, 38, x + (x - 32) * .25, 59, .6), [44, 40, 38], .55); m(oval(32, 19, 6.6, 8), c, 1.1); m(oval(32, 20, 4, 5.2), TIEF, .2); m(zug([[24, 31], [31, 38], [40, 31]], 2.4), [102, 94, 86], 1.2); m(oval(32, 37, 3, 2.4), [108, 100, 92], 1.3); m(strich(32, 40, 32, 48, .7), [70, 62, 56], 1.1); m(feld(30, 43.5, 4, 1.3), [70, 62, 56], 1.1); m(feld(19, 57, 26, 5), STEIN, 1); }, m => {
    m(feld(9, 5, 46, 54), STEIN, .95); m(feld(12, 8, 40, 48), [76, 70, 66], .8); schaedel(m, 32, 17, 6, [112, 104, 94], [38, 34, 32]); for (const s of [-1, 1]) { m(strich(32 - s * 11, 24, 32 + s * 11, 30, 1.1), [108, 100, 90], 1); m(kreis(32 + s * 11, 30, 1.7), [108, 100, 90], 1); m(kreis(32 - s * 11, 24, 1.7), [108, 100, 90], 1); }
    for (let r = 0; r < 5; r++) for (let x = 15 + (r % 2) * 2; x < 48 - (r === 4 ? 14 : 0);) { const w = 1.5 + rnd() * 5; m(feld(x, 35.5 + r * 4.1, w, 1.5), [36, 32, 31], .4); x += w + 1.6; } m(zug([[52, 10], [42, 24], [46, 38], [38, 56]], .9, .4), TIEF, .2); });
  // 11 Bücherwand
  const buecher = v => m => {
    m(feld(1, 2, 62, 62), HOLZ2, .3); m(feld(3, 4, 58, 60), [16, 12, 10], .1);
    for (let r = 0; r < 4; r++) { const y0 = 5 + r * 14.8, y1 = y0 + 12.2; let x = 4;
      while (x < 58) { const w = 1.9 + rnd() * 2.8, h = 7 + rnd() * 4.6; if (rnd() < .12) { x += 3 + rnd() * 4; continue; }
        if (rnd() < .05 && x < 50) { schaedel(m, x + 4, y1 - 5, 3.6); x += 9; continue; }
        const c = [[70, 24, 22], [34, 40, 58], [44, 52, 34], [72, 54, 32], [48, 32, 52], [62, 56, 48]][(rnd() * 6) | 0], lehn = rnd() < .14 ? 2.4 : 0; m(strich(x + w / 2 + lehn, y1 - h + 1, x + w / 2, y1 - 1, w / 2 - .1), c, a => .75 - Math.abs(a + .5 - x - w / 2) * .06); if (w > 3 && !lehn) for (const q of [.25, .75]) m(feld(x + .4, y1 - h * q - .5, w - .8, .9), GOLD, .8, .7, .5); x += w + .25 + lehn; }
      m(feld(1, y1, 62, 2.6), HOLZ, 1); }
    m(feld(0, 0, 64, 4), HOLZ, 1.1); m(feld(v ? 0 : 60.5, 0, 3.5, 64), HOLZ, 1.1); };
  tafel(erste + 11, buecher(1), buecher(0));
  // 12 Alchemie: Glaswerk im Regal, Tafel mit Zeichen
  tafel(erste + 12, m => {
    for (const y of [22, 42, 60]) { m(feld(3, y, 58, 2.6), HOLZ, 1); for (const x of [8, 54]) m(strich(x, y + 3, x, y + 6, 1), ROST, .8, 1, .4); }
    const glas = (x, y, r, c, hals = 3) => { m(kreis(x, y - r, r), c, 1.05, 1, .95); m(feld(x - 1.1, y - r * 2 - hals, 2.2, hals + 1.5), [92, 100, 94], 1, 1, .9); m(feld(x - 1.6, y - r * 2 - hals - 1, 3.2, 1.4), HOLZ, 1.05); m(kreis(x - r * .4, y - r * 1.35, .7), [190, 200, 190], null, .7); };
    glas(12, 22, 4.4, [44, 104, 48]); glas(24, 22, 3.2, [120, 40, 26], 6); glas(37, 22, 5, [62, 42, 104]); glas(52, 22, 3.6, [106, 84, 32], 4); glas(10, 42, 3.4, [70, 78, 76], 5); schaedel(m, 24, 36, 4.8); glas(39, 42, 4.6, [96, 30, 60]); glas(53, 42, 3.4, [36, 92, 96], 6); for (const [x, w] of [[7, 9], [18, 7], [48, 10]]) { m(feld(x, 50, w, 10), [84, 70, 52], .95); m(feld(x - .5, 49, w + 1, 1.8), HOLZ, 1.05); } m(oval(35, 56, 6, 4.4), [70, 48, 34], 1); }, m => {
    m(feld(6, 6, 52, 46), HOLZ, 1); m(feld(9, 9, 46, 40), [32, 36, 34], .7); const k = [128, 130, 118], s = (...a) => m(strich(...a), k, null, .75), ring = (x, y, r) => m((a, b) => klemm(.9 - Math.abs(Math.hypot(a - x, b - y) - r)), k, null, .75);
    ring(22, 22, 7); s(22, 15, 16, 26, .4); s(22, 15, 28, 26, .4); s(16, 26, 28, 26, .4); ring(22, 22.6, 2.4); ring(43, 17, 3.4); s(43, 20.4, 43, 28, .5); s(40, 24.5, 46, 24.5, .5); s(38, 12, 41, 14.4, .5); s(48, 12, 45, 14.4, .5); for (let r = 0; r < 4; r++) for (let x = 13; x < 49;) { const w = 1 + rnd() * 5; s(x, 34 + r * 3.7, Math.min(51, x + w), 34 + r * 3.7 + rnd() - .5, .4); x += w + 2.2; } m(oval(36, 41, 9, 4), [44, 48, 46], null, .6); });
  // 13 Waffenwand
  tafel(erste + 13, m => {
    for (const s of [-1, 1]) { m(strich(32 - s * 20, 58, 32 + s * 17, 9, 1), HOLZ, 1); m(strich(32 + s * 17, 9, 32 + s * 21, 3, 1.8, .3), [116, 114, 112], 1.1, 1, .9); m(zug([[32 + s * 12, 12], [32 + s * 19, 17], [32 + s * 20, 11]], 2.6, 1.6), [102, 100, 100], 1.1, 1, .9); }
    m(oder(kreis(32, 32, 13)), EISEN, 1.2, 1, .7); m(kreis(32, 32, 11), [74, 22, 20], 1.25, 1, .15); m(kreis(32, 32, 3.4), [100, 98, 96], 1.5, 1, .9); for (let k = 0; k < 8; k++) m(kreis(32 + Math.cos(k * .785) * 12, 32 + Math.sin(k * .785) * 12, .8), [120, 116, 112], 1.4, 1, .9); m(strich(24, 25, 38, 37, .5), TIEF, 1); }, m => {
    m(feld(5, 12, 54, 4), HOLZ, 1); m(feld(5, 44, 54, 4), HOLZ, 1); [[12, 0], [24, 1], [38, 0], [51, 2]].forEach(([x, a]) => { if (a === 2) { m(strich(x, 9, x, 56, 1.1), HOLZ2, 1.15); m(ohne(kreis(x + 2, 15, 7), kreis(x + 9, 15, 7)), [104, 102, 102], 1.3, 1, .9); } else { m(strich(x, 20, x, 52, a ? 1.9 : 1.4, .4), [110, 108, 108], 1.25, 1, .9); m(feld(x - 5, 17.6, 10, 2), ROST, 1.35, 1, .5); m(strich(x, 9, x, 18, 1.1), HOLZ2, 1.25); m(kreis(x, 8, 1.7), ROST, 1.3, 1, .5); m(strich(x, 23, x, 40, .35), [54, 52, 54], 1.1); } }); });
  // 14 Wirtschaft und Vorräte: Fachwerk mit Schinken und Kräutern, Regal mit Krügen
  tafel(erste + 14, m => {
    m(feld(0, 0, 64, 64), [92, 80, 62], .4, (a, b) => .8 * step(.3, .45, m.n(1, a, b))); for (const f of [feld(0, 0, 64, 6), feld(0, 58, 64, 6), feld(0, 0, 5, 64), feld(59, 0, 5, 64), strich(5, 57, 59, 7, 2.6)]) m(f, HOLZ, 1); for (const [x, l] of [[14, 11], [26, 8], [42, 14], [52, 9]]) m(strich(x, 5, x, 5 + l, .4), [80, 68, 50], 1); m(oder(oval(14, 23, 4.6, 7), strich(14, 16, 14, 20, 1.4)), [86, 36, 28], 1.3, 1, .4); for (let k = 0; k < 5; k++) m(strich(26, 13, 22 + k * 2, 22, .7), [58, 68, 38], 1.2); for (let k = 0; k < 4; k++) m(oval(42, 21 + k * 5.4, 2.3, 2.9), [96, 44, 32], 1.25, 1, .4); m(kreis(52, 17, 3), [104, 92, 66], 1.2); }, m => {
    for (const y of [20, 38, 56]) m(feld(4, y, 56, 3), HOLZ, 1.05); for (const x of [5, 57]) m(feld(x, 6, 2.6, 56), HOLZ2, 1); const krug = (x, y, w, h, c) => { m(feld(x, y - h, w, h), c, a => 1.2 - Math.abs(a - x - w / 2) * .07, 1, .3); m(feld(x - .6, y - h - .5, w + 1.2, 1.6), mixc(c, [150, 140, 120], .3), 1.25); };
    krug(10, 20, 6, 9, [92, 66, 44]); krug(20, 20, 7, 7, [70, 72, 70]); krug(32, 20, 5, 10, [104, 58, 36]); krug(43, 20, 9, 8, [84, 74, 56]); krug(9, 38, 9, 10, [64, 46, 34]); m(oval(26, 34, 5, 4), [128, 96, 52], 1.2); m(oval(35, 34.6, 4, 3.4), [118, 84, 44], 1.2); krug(44, 38, 8, 9, [90, 40, 32]); m(kreis(17, 49, 7), HOLZ, 1.15); m(kreis(17, 49, 5.4), HOLZ2, 1.05); m(kreis(39, 49, 7), HOLZ, 1.15); m(kreis(39, 49, 5.4), HOLZ2, 1.05); for (const x of [17, 39]) m(kreis(x, 52, 1), GOLD, 1.3); });
  // ---- Entweihte Kathedrale ----
  // Kirchenfenster: Bleiruten, farbiges Glas. Der Shader lässt die Ebenen ab FENSTER von innen leuchten.
  const blei = [16, 14, 17], ROT = [170, 26, 22], BLAU = [28, 52, 150], VIOL = [104, 34, 128], GELB = [214, 150, 40], GRUENG = [34, 112, 62], HAUTG = [190, 150, 112], WEISSG = [196, 188, 170];
  const fenster = (m, bild) => {
    m(bogen(32, 1, 63, 26), STEIN, 1.1, 1, .12); m(bogen(32, 4, 61, 22.5), blei, .3, 1, .4); const glas = bogen(32, 5.5, 59.5, 21);
    // Scherben: Zellen mit wechselndem Ton, dazwischen Blei
    m(glas, (a, b) => { const k = ((a >> 3) * 7 + (b >> 3) * 13 + ((a + b) >> 4) * 5) % 5, c = [BLAU, VIOL, BLAU, [20, 34, 96], [66, 24, 92]][k]; return c.map(v => v * .8); }, .5, 1, .8);
    bild((f, c) => { m(und((a, b) => { let v = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) v = Math.max(v, f(a + dx, b + dy)); return v; }, glas), blei, .6, 1, .4); m(und(f, glas), c, .5, 1, .8); });
    for (const y of [22, 40]) m(und(feld(8, y, 48, .9), glas), blei, .7, 1, .4); m(und(feld(31.6, 5, .8, 55), glas), blei, .7, .55, .4);
    for (let k = 0; k < 7; k++) m(und(zug([[11 + k * 7, 5], [9 + k * 7.6, 62]], .35), glas), blei, .6, .5, .4);
    // Ein paar Scheiben fehlen
    m(und(kreis(16 + rnd() * 4, 50, 3.2), glas), TIEF, .1); m(und(strich(44, 52, 49, 57, 2), glas), TIEF, .1);
  };
  const strahlen = (z, x, y, r, c) => { for (let k = 0; k < 12; k++) { const w = k * .5236; z(strich(x + Math.cos(w) * r * .6, y + Math.sin(w) * r * .6, x + Math.cos(w) * r * 1.5, y + Math.sin(w) * r * 1.5, 1.5, .3), c); } };
  // 15 Der Morgenstern stürzt; umgedrehtes Kreuz mit Schlange
  tafel(erste + 15, m => fenster(m, z => { strahlen(z, 32, 15, 7, GELB); z(kreis(32, 15, 5), GELB); for (const s of [-1, 1]) { z(zug([[32 + s * 4, 38], [32 + s * 13, 30], [32 + s * 18, 20]], 3.6, 1), [90, 20, 30]); z(zug([[32 + s * 5, 42], [32 + s * 15, 38], [32 + s * 19, 30]], 3, .8), ROT); } z(zug([[32, 33], [32, 46]], 4.4, 3), HAUTG); z(kreis(32, 51.5, 3.6), HAUTG); for (const s of [-1, 1]) { z(zug([[32 + s * 3, 46], [32 + s * 9, 52], [32 + s * 6, 58]], 1.6, 1), HAUTG); z(strich(32 + s * 2, 33, 32 + s * 4, 25, 1.8), HAUTG); z(zug([[32 + s * 2, 54], [32 + s * 5, 57]], 1.1, .4), WEISSG); } }),
    m => fenster(m, z => { z(feld(29, 9, 6, 47), ROT); z(feld(19, 38, 26, 6), ROT); z(zug([[24, 57], [38, 52], [26, 45], [38, 37], [26, 30], [37, 23], [31, 16]], 2.3, 1.6), GRUENG); z(oval(31, 13.5, 3.6, 2.8), GRUENG); z(kreis(32, 13, .9), GELB); strahlen(z, 32, 41, 5, GELB); }));
  // 16 Rosette mit Auge; Dornenkrone über brennendem Herzen
  tafel(erste + 16, m => fenster(m, z => { for (let k = 0; k < 8; k++) { const w = k * .7854; z(oval(32 + Math.cos(w) * 12, 30 + Math.sin(w) * 12, 5, 5), k & 1 ? ROT : VIOL); z(kreis(32 + Math.cos(w + .39) * 17.5, 30 + Math.sin(w + .39) * 17.5, 2.4), GELB); } z(oval(32, 30, 8.4, 5.2), WEISSG); z(kreis(32, 30, 3.8), ROT); z(oval(32, 30, 1, 3.6), [14, 8, 10]); z(oval(32, 54, 9, 2.4), GRUENG); }),
    m => fenster(m, z => { for (const [x, h] of [[24, 9], [32, 13], [40, 9]]) z(zug([[x, 24], [x + 2, 24 - h * .6], [x, 24 - h]], 3.4, .5), GELB); z(oder(kreis(26, 31, 7.5), kreis(38, 31, 7.5), zug([[32, 32], [32, 50]], 11, 1)), ROT); for (let k = 0; k < 7; k++) z(strich(18 + k * 4.4, 33 + (k & 1) * 3, 23 + k * 4.4, 36 - (k & 1) * 3, 1), GRUENG); for (const x of [26, 33, 38]) z(strich(x, 38, x, 47, 1, .4), [96, 8, 12]); z(strich(20, 22, 45, 47, 1.1), WEISSG); }));
  // ---- Die sieben Todsünden und zwei große Szenen, als Fresken auf Putz ----
  const PUTZ = [112, 100, 80], dunkelB = [40, 28, 26];
  const fresko = (m, bild, c = PUTZ) => { const o = putz(m, feld(3, 3, 58, 58), c); for (const f of [feld(3, 3, 58, 2), feld(3, 59, 58, 2), feld(3, 3, 2, 58), feld(59, 3, 2, 58)]) m(f, [110, 76, 32], null, o); bild((f, q, k = 1) => m(f, q, null, (a, b) => o(a, b) * k)); };
  const gestalt = (z, x, y, k, kleid, kopf = [130, 100, 78]) => { z(zug([[x, y + 4 * k], [x, y + 22 * k]], 4 * k, 8 * k), kleid); z(kreis(x, y, 4 * k), kopf); };
  const heilig = (z, x, y, r) => z((a, b) => klemm(1.2 - Math.abs(Math.hypot(a - x, b - y) - r)), [150, 112, 44]);
  // 17 Abendmahl der Ungeheuer, linke und rechte Hälfte; der Teller in der Mitte ist nie leer
  const mahl = v => m => fresko(m, z => {
    z(feld(5, 8, 54, 26), [70, 58, 52], .7); for (const x of [14, 32, 50]) z(bogen(x, 10, 30, 5), [46, 44, 62], .8);
    const gaeste = v ? [[12, [70, 30, 28], 1], [25, [44, 60, 36], 0], [38, [80, 58, 26], 2], [51, [50, 36, 66], 1]] : [[13, [46, 40, 70], 2], [26, [84, 34, 26], 1], [39, [60, 66, 40], 0], [52, [110, 26, 24], 3]];
    for (const [x, c, art] of gaeste) { gestalt(z, x, 27, .82, c, art === 1 ? [120, 60, 46] : art === 2 ? [132, 122, 96] : [84, 104, 62]); if (art === 1) for (const s of [-1, 1]) z(zug([[x + s * 2.4, 25], [x + s * 5, 21], [x + s * 4, 18]], 1.1, .3), [40, 30, 28]); if (art === 2) for (const s of [-1, 1]) z(kreis(x + s * 1.4, 27, .9), [30, 22, 20]); if (art === 3) { heilig(z, x, 26, 6.4); for (const s of [-1, 1]) z(zug([[x + s * 2.4, 24.5], [x + s * 4.6, 20]], 1.2, .3), [30, 20, 20]); } }
    z(feld(4, 41, 56, 5), [150, 142, 124]); z(feld(4, 46, 56, 10), [124, 114, 98]); for (let x = 8; x < 60; x += 6) z(strich(x, 46, x - 1, 56, .5), [90, 82, 70]); for (const [x, c] of [[10, [120, 30, 26]], [22, [96, 62, 30]], [33, [128, 116, 90]], [46, [120, 30, 26]], [55, [96, 62, 30]]]) z(oval(x, 40.4, 3.4, 1.7), c); for (const x of [16, 28, 41, 51]) z(feld(x, 36.5, 2, 4), [120, 88, 40]); });
  tafel(erste + 17, mahl(0), mahl(1));
  // 18 Höllensturz: Engel fallen kopfüber, unten Flammen; der Erzengel mit dem Schwert darüber
  tafel(erste + 18, m => fresko(m, z => { z(feld(5, 5, 54, 20), [96, 92, 86], .7); for (const [x, y, k] of [[18, 20, 1], [36, 13, .8], [47, 27, 1.1], [28, 36, 1.15]]) { for (const s of [-1, 1]) z(zug([[x + s * 2, y], [x + s * 8 * k, y - 5 * k], [x + s * 10 * k, y - 11 * k]], 2.2 * k, .5), [60, 40, 44]); z(strich(x, y - 7 * k, x, y + 3 * k, 2 * k), [140, 104, 80]); z(kreis(x, y + 6 * k, 2.2 * k), [140, 104, 80]); } for (let x = 6; x < 60; x += 5) z(zug([[x, 60], [x + 2 * Math.sin(x), 53], [x + 3, 44 + 6 * Math.sin(x * 1.7)]], 3.4, .4), x % 2 ? [168, 66, 20] : [186, 112, 30]); }), m => fresko(m, z => {
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) z(zug([[32 + s * 3, 26], [32 + s * (14 + k), 16 + k * 5], [32 + s * (22 - k * 2), 26 + k * 6]], 2.6, .6), [152, 144, 128]); gestalt(z, 32, 18, 1.05, [120, 34, 30], [146, 118, 94]); heilig(z, 32, 17, 7); z(strich(40, 30, 49, 9, 1.2, .5), [150, 150, 148]); z(strich(37, 27, 43, 31, 1), [140, 100, 40]); z(oval(32, 54, 20, 5), dunkelB); for (const x of [20, 32, 45]) z(zug([[x, 54], [x + 4, 49], [x + 2, 45]], 1.8, .5), [90, 30, 26]); }));
  // 19 Völlerei und Habgier
  tafel(erste + 19, m => fresko(m, z => { z(oval(32, 42, 17, 14), [120, 74, 50]); z(oval(32, 45, 12, 9), [140, 92, 66]); z(kreis(32, 22, 8), [130, 84, 60]); for (const s of [-1, 1]) { z(kreis(32 + s * 3, 20, 1.2), dunkelB); z(zug([[32 + s * 15, 38], [32 + s * 20, 30], [32 + s * 9, 25]], 3, 2), [120, 74, 50]); } z(oval(32, 26, 4.4, 3), [60, 14, 14]); z(oval(41, 25, 5, 2.6), [110, 40, 24]); z(strich(45, 24, 50, 20, 1), [140, 130, 104]); z(feld(8, 55, 48, 3), [84, 58, 34]); for (const x of [14, 26, 40, 50]) z(oval(x, 53.6, 3.4, 2), [130, 60, 30]); }), m => fresko(m, z => {
    z(zug([[8, 58], [30, 40], [56, 58]], 6), [150, 112, 38]); z(feld(6, 52, 52, 7), [150, 112, 38]); for (let k = 0; k < 22; k++) z(kreis(8 + (k * 17) % 50, 58 - (k * 7) % 12, 1.3), [182, 142, 56]); gestalt(z, 32, 20, .95, [44, 52, 38], [120, 112, 84]); for (const s of [-1, 1]) { z(kreis(32 + s * 1.6, 19.6, 1), [180, 140, 40]); z(zug([[32 + s * 6, 30], [32 + s * 14, 38], [32 + s * 8, 46]], 1.7, 1), [120, 112, 84]); for (const d of [-1, 0, 1]) z(strich(32 + s * 8, 46, 32 + s * 8 + d * 2.4, 50, .7, .3), [120, 112, 84]); } }));
  // 20 Neid und Zorn
  tafel(erste + 20, m => fresko(m, z => { gestalt(z, 20, 24, .95, [40, 74, 44], [92, 122, 74]); gestalt(z, 45, 26, .85, [120, 90, 34], [140, 112, 88]); for (const s of [-1, 1]) z(zug([[20 + s * 3, 21], [20 + s * 7, 15], [20 + s * 5, 10]], 1.3, .5), [50, 96, 52]); z(feld(18, 22.5, 8, 1.1), [180, 180, 60]); z(zug([[25, 32], [34, 33], [39, 31]], 1.6, .8), [92, 122, 74]); heilig(z, 45, 25, 6); z(kreis(45, 40, 2.4), [170, 30, 26]); }), m => fresko(m, z => {
    for (let k = 0; k < 12; k++) { const w = k * .5236; z(strich(32 + Math.cos(w) * 12, 28 + Math.sin(w) * 12, 32 + Math.cos(w) * 27, 28 + Math.sin(w) * 27, 3, .4), [150, 50, 20], .8); } z(kreis(32, 28, 12), [140, 30, 24]); for (const s of [-1, 1]) { z(strich(32 + s * 2, 24, 32 + s * 9, 19, 1.7), dunkelB); z(kreis(32 + s * 5, 26, 1.9), [210, 170, 60]); z(zug([[32 + s * 9, 18], [32 + s * 14, 11], [32 + s * 11, 6]], 2.2, .5), dunkelB); } z(oval(32, 35, 7, 3.4), [40, 8, 8]); for (let k = -2; k < 3; k++) { z(strich(32 + k * 2.6, 32, 32 + k * 2.6, 35, 1, .3), [170, 160, 130]); } z(strich(12, 58, 52, 46, 1.4), [140, 140, 140]); z(strich(12, 46, 52, 58, 1.4), [140, 140, 140]); }));
  // 21 Hochmut und Trägheit
  tafel(erste + 21, m => fresko(m, z => { gestalt(z, 23, 22, 1.1, [84, 30, 66], [150, 122, 98]); z(oval(47, 26, 8, 12), [120, 86, 34]); z(oval(47, 26, 6, 10), [96, 108, 116]); schaedel(m, 47, 25, 4.4); z(feld(46, 38, 2.4, 18), [120, 86, 34]); z(feld(18, 14.6, 10, 3), [170, 128, 48]); for (const x of [18.6, 23, 27.4]) z(strich(x, 15, x, 11, 1, .3), [170, 128, 48]); z(zug([[29, 32], [36, 30], [40, 28]], 1.6, 1), [150, 122, 98]); }), m => fresko(m, z => {
    z(feld(6, 44, 52, 6), [76, 52, 32]); for (const x of [9, 53]) z(feld(x, 44, 3, 14), [60, 40, 26]); z(oval(35, 40, 20, 6.5), [70, 76, 104]); z(oval(14, 38, 6, 4), [150, 144, 130]); z(kreis(16, 34.5, 5), [136, 106, 84]); z(strich(14, 34, 18, 34.4, .5), dunkelB); for (const [x, y, k] of [[26, 24, 1], [35, 16, 1.4], [46, 9, 1.8]]) { z(strich(x - 2 * k, y - 2 * k, x + 2 * k, y - 2 * k, .6), dunkelB); z(strich(x + 2 * k, y - 2 * k, x - 2 * k, y + 2 * k, .6), dunkelB); z(strich(x - 2 * k, y + 2 * k, x + 2 * k, y + 2 * k, .6), dunkelB); } z(oval(46, 55, 4, 2), [110, 104, 96]); }));
  // 22 Wollust: Paradiesbaum mit Schlange und Apfel; Plakat der Dungeon-Kapelle
  tafel(erste + 22, m => fresko(m, z => { z(zug([[32, 60], [31, 44], [33, 30]], 4, 2.6), [74, 48, 30]); for (const [x, y, r] of [[22, 20, 9], [41, 18, 10], [32, 13, 9], [32, 25, 8]]) z(kreis(x, y, r), [48, 78, 34]); for (const [x, y] of [[20, 24], [30, 17], [44, 22], [37, 29], [25, 13]]) z(kreis(x, y, 2.1), [168, 26, 24]); z(zug([[26, 56], [37, 51], [27, 45], [37, 39], [29, 34], [40, 30]], 1.8, 1.4), [134, 116, 40]); z(oval(42, 29, 3, 2.1), [134, 116, 40]); z(strich(44.6, 29.4, 48, 30.4, .4), [170, 30, 26]); z(kreis(50, 46, 4), [168, 26, 24]); z(ohne(kreis(50, 46, 4), kreis(54, 45, 3)), [168, 26, 24]); }), m => {
    m(feld(8, 4, 48, 56), [22, 18, 20], .95, 1, .05); m(feld(10, 6, 44, 52), [34, 24, 26], .97); for (let k = 0; k < 9; k++) m(strich(32, 36, 12 + k * 5, 7, 1.4, .3), [120, 34, 20], null, .5);
    // Zum Teufelsgruß gereckte Knochenhand
    m(feld(26, 34, 13, 15), KNOCHEN, 1.05); for (const [x, y] of [[27.4, 18], [37.6, 18]]) m(strich(x, 34, x, y, 1.7, 1.3), KNOCHEN, 1.05); for (const x of [31, 34.4]) m(strich(x, 35, x, 30, 1.7), KNOCHEN2, 1.05); m(strich(27, 41, 34, 37, 1.7), KNOCHEN2, 1.1); m(feld(28, 49, 9, 8), KNOCHEN2, 1.05); for (const y of [36, 40, 44]) m(feld(26, y, 13, .6), [70, 60, 48], .95);
    // Zackiger Schriftzug, lesbar nur für Eingeweihte
    m(zug([[12, 15], [15, 9], [17, 15], [20, 9], [22, 15], [27, 8], [28, 15], [33, 9], [36, 15], [40, 8], [43, 15], [47, 9], [51, 15]], .9), [170, 150, 120], null); for (const [x, y] of [[10, 6], [54, 6], [10, 58], [54, 58]]) m(kreis(x, y, 1.1), ROST, 1.15, 1, .6); });
  // 23 Rollenspiel: Zwanzigflächner und Kerkerplan; Tür, durch die jemand mit der Axt schaut
  tafel(erste + 23, m => { m(feld(6, 6, 52, 52), [112, 98, 72], .85, 1, .04); for (let k = 0; k < 8; k++) { m(feld(8 + k * 6.4, 8, .5, 48), [88, 76, 56], null, .7); m(feld(8, 8 + k * 6.4, 48, .5), [88, 76, 56], null, .7); } for (const [a, b, c, d] of [[8, 14, 14, 10], [22, 18, 20, 2.4], [40, 12, 14, 14], [46, 26, 2.4, 16], [34, 42, 18, 12], [12, 24, 2.4, 20], [9, 44, 16, 11], [25, 48, 9, 2.4]]) m(feld(a, b, c, d), [62, 46, 36], null, .85);
    const p = k => [32 + Math.sin(k * 1.0472) * 13, 30 - Math.cos(k * 1.0472) * 13]; for (let k = 0; k < 6; k++) m(zug([p(k), p(k + 1)], 1), [30, 8, 8], 1); m((a, b) => klemm(12 - Math.hypot(a - 32, b - 30)), [120, 20, 20], 1.05, 1, .6); const q = k => [32 + Math.sin(k * 2.0944) * 8, 31 - Math.cos(k * 2.0944) * 8]; for (let k = 0; k < 3; k++) { m(zug([q(k), q(k + 1)], .6), [190, 160, 90], 1.1); for (const j of [2 * k - 1, 2 * k, 2 * k + 1]) m(zug([q(k), p((j + 6) % 6)], .5), [190, 160, 90], 1.1); } m(strich(29, 28, 32, 28, .7), [220, 200, 130], 1.15); m(strich(32, 28, 29, 33, .7), [220, 200, 130], 1.15); m(strich(29, 33, 32, 33, .7), [220, 200, 130], 1.15); m((a, b) => klemm(.9 - Math.abs(Math.hypot((a - 35) * 1.4, b - 30.5) - 2.6)), [220, 200, 130], 1.15); }, m => {
    rahmen(m, 32, 5, 62, 19, 5); for (let k = 0; k < 6; k++) m(und(feld(14 + k * 6.1, 5, 5.4, 58), bogen(32, 5, 62, 19)), mixc([92, 62, 38], [62, 40, 26], rnd()), .7 + rnd() * .1); for (const y of [17, 50]) m(und(feld(13, y, 38, 3), bogen(32, 5, 62, 19)), ROST, .95, 1, .5);
    const loch = (a, b) => klemm((9 + 5 * m.n(3, a * 2, b * 2) - Math.hypot((a - 31) * 1.25, b - 33)) * .8); m(loch, [8, 6, 8], .1); m(und(oval(31, 34, 6, 8), loch), [120, 92, 74], .3); for (const s of [-1, 1]) { m(oval(31 + s * 2.6, 32, 1.5, 1.1), [190, 180, 160], .35); m(kreis(31 + s * 2.6, 32, .7), [10, 8, 8], .35); m(strich(31 + s * 1, 30.6, 31 + s * 5, 28.6, .7), [40, 26, 22], .4); } m(und(oval(31, 38, 3.8, 1.5), loch), [40, 8, 8], .3); for (let k = -3; k < 4; k++) m(strich(31 + k * 1.05, 37, 31 + k * 1.05, 38.6, .4), [190, 180, 150], .35, loch);
    m(zug([[44, 26], [50, 21]], 3.4, 4.6), [126, 126, 126], 1.2, 1, .9); m(strich(42, 27, 36, 32, 1.3), HOLZ, 1.15); });
}
