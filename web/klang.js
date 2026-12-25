// Klangwerk: rechnet jedes Geräusch als fertige Aufnahme, ohne WebAudio. Läuft im Worker und im Test unter Node.
// Zeiten in Sekunden, Frequenzen in Hz. Eine Frequenz darf eine Liste sein, dann gleitet der Klang durch alle Werte.
export const SR = 44100;
const { sin, cos, tan, exp, PI, max, min, abs, sqrt, tanh, pow } = Math, TAU = 2 * PI;
const wert = (f, x) => { if (typeof f === 'number') return f; const n = f.length - 1, i = min(n - 1, x * n | 0), q = min(1, x * n - i); return f[i] * pow(f[i + 1] / f[i], q); };

// Eigenschwingungen je Stoff: Verhältnisse zum Grundton, Stärke, Dämpfung der hohen Teiltöne
const STOFF = {
  stahl: [[1, 2.756, 5.404, 8.933, 13.34, 18.6], [1, .8, .62, .45, .3, .2], .45],
  platte: [[1, 1.42, 1.93, 2.34, 2.86, 3.41, 4.13, 5.22, 6.31, 7.7], [1, .8, .9, .6, .7, .5, .45, .35, .3, .2], .5],
  glocke: [[.5, 1, 1.19, 1.5, 2, 2.67, 3.01, 4.1, 5.43], [.5, 1, .7, .4, .6, .35, .25, .2, .12], .6],
  holz: [[1, 2.57, 4.19, 6.1, 8.7], [1, .55, .3, .16, .08], .7],
  stein: [[1, 1.83, 2.71, 3.9, 5.3, 6.9], [1, .8, .7, .5, .35, .2], .35],
  knochen: [[1, 2.13, 3.42, 5.2, 7.4], [1, .75, .6, .35, .2], .3],
  eis: [[1, 2.32, 4.25, 6.63, 9.38], [1, .7, .55, .35, .2], .4],
  muenze: [[1, 1.52, 2.42, 3.1, 4.6], [1, .8, .55, .4, .2], .35],
  fell: [[1, 1.593, 2.136, 2.296, 2.653, 2.918, 3.5], [1, .6, .42, .35, .25, .2, .12], .9],
};
// Selbstlaute als Formanten: Lage und Stärke
const LAUT = {
  a: [[730, 1090, 2440, 3400], [1, .62, .25, .14]], o: [[500, 850, 2400, 3300], [1, .5, .1, .07]], u: [[320, 780, 2240, 3200], [1, .3, .06, .04]],
  i: [[290, 2250, 2900, 3500], [.8, .5, .4, .25]], e: [[480, 1850, 2500, 3450], [1, .5, .35, .2]], q: [[680, 1650, 2450, 3400], [1, .6, .35, .2]], x: [[490, 1350, 1750, 3300], [1, .5, .3, .1]],
};

class Werk {
  constructor(dauer, saat, breit, sr = SR) { this.sr = sr; this.n = dauer * sr | 0; this.l = new Float32Array(this.n); this.r = breit ? new Float32Array(this.n) : null; this.s = Math.imul(saat, 0x9e3779b1) | 1; }
  /** Zufall von a bis b */
  z(a = 0, b = 1) { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return a + (b - a) * ((s >>> 0) / 4294967296); }
  mal(n, f) { for (let i = 0; i < n; i++) f(i); return this; }
  /** Schreibt n Werte ab t in die Aufnahme, p: links -1 bis rechts 1 */
  aus(t, n, p, f) {
    const i0 = max(0, t * this.sr | 0), m = min(n, this.n - i0), { l, r } = this;
    if (!r) for (let i = 0; i < m; i++) l[i0 + i] += f(i);
    else { const a = cos((p + 1) * PI / 4) * 1.414, b = sin((p + 1) * PI / 4) * 1.414; for (let i = 0; i < m; i++) { const v = f(i); l[i0 + i] += v * a; r[i0 + i] += v * b; } }
    return this;
  }
  /** Lautstärkeverlauf. form: ab (Schlag, der ausklingt), bauch (schwillt an und ab), halt (stehender Ton) */
  huelle({ d, an = .002, form = 'ab', ab = 4, aus = .08, spitze = .5 }) {
    const w = 1 / (1 - exp(-ab));
    if (form === 'bauch') return x => pow(sin(PI * pow(x, Math.log(.5) / Math.log(spitze))), 2);
    if (form === 'halt') return x => min(1, x * d / an) * min(1, (1 - x) * d / aus) ** 1.5;
    return x => min(1, x * d / an) * (1 - (1 - exp(-ab * x)) * w);
  }
  /** Gefiltertes Rauschen. Gleiches v klingt bei jeder Frequenz etwa gleich kräftig. art: b Band, t tief, h hoch. zuck: Flackern je Sekunde */
  rausch(o) {
    const { t = 0, d, f, q = .9, v = 1, art = 'b', p = 0, zuck = 0 } = o, { sr } = this, n = d * sr | 0, h = this.huelle(o), k = 1 / q;
    let a = 0, b = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, laut = 0, z0 = 1, z1 = 1, zi = 0; const zn = zuck ? sr / zuck | 0 : 0;
    return this.aus(t, n, p, i => {
      if (!(i & 31)) {
        const c = min(sr * .45, wert(f, i / n)); g = tan(PI * c / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
        laut = v * .5 * h(i / n) / sqrt(max(.004, min(1, (art === 'b' ? c / q * 1.57 : art === 't' ? c * 1.2 : sr / 2 - c) / (sr / 2))));
      }
      const x = this.z(-1, 1), c = x - b, y1 = a1 * a + a2 * c, y2 = b + a2 * a + a3 * c; a = 2 * y1 - a; b = 2 * y2 - b;
      let s = (art === 'b' ? k * y1 : art === 't' ? y2 : x - k * y1 - y2) * laut;
      if (zn) { if (!(zi++ % zn)) { z0 = z1; z1 = this.z(.05, 1) ** 2 * 2; } s *= z0 + (z1 - z0) * (zi % zn) / zn; }
      return s;
    });
  }
  /** Angeschlagener Körper aus einem Stoff. hart: bis zu welcher Frequenz der Schlag anregt */
  koerper({ t = 0, f, aus: stoff, d, v = 1, hart = 9000, p = 0, streu = .02, fall = 0 }) {
    const [r, a, daempf] = STOFF[stoff], { sr } = this;
    r.forEach((q, j) => {
      const w = f * q * (1 + this.z(-streu, streu)); if (w > sr * .42) return;
      const dj = d / pow(q, daempf), amp = v * a[j] * exp(-w / hart) * this.z(.75, 1.15) * .6, n = min(this.n, dj * 1.4 * sr | 0), ab = exp(-6.9 / (dj * sr)), an = sr * .0006;
      // Zwei eng verstimmte Schwingungen geben Metall sein Flirren
      for (const [u, m] of stoff === 'stahl' || stoff === 'platte' || stoff === 'glocke' ? [[1, .6], [1 + this.z(.0015, .005), .4]] : [[1, 1]]) {
        let ph = this.z(0, .4), e = amp * m; const dw = TAU * w * u / sr;
        this.aus(t, n, max(-1, min(1, p + (this.r ? this.z(-.3, .3) : 0))), i => { ph += dw * (fall ? 1 + fall * exp(-i / (sr * .02)) : 1); e *= ab; return sin(ph) * e * min(1, i / an); });
      }
    });
    return this;
  }
  /** Dumpfer Schlag: fallende Tonhöhe, leicht übersteuert, damit ihn auch kleine Lautsprecher zeigen */
  wumm({ t = 0, f, f2 = f * .35, d, v = 1, zerr = 2.2, tau = .035, p = 0, ab = 4, an = .0015 }) {
    const { sr } = this, n = d * sr | 0, h = this.huelle({ d, ab, an }), c = 1 / tanh(zerr); let ph = 0;
    return this.aus(t, n, p, i => { ph += TAU * (f2 + (f - f2) * exp(-i / (tau * sr))) / sr; const e = h(i / n); return tanh(sin(ph) * zerr * (.35 + .65 * e)) * c * e * v * .8; });
  }
  /** Stehender oder gleitender Ton. art: sinus, saege, dreieck. tief: Tiefpass, darf gleiten. chor: Zahl verstimmter Stimmen */
  ton(o) {
    const { t = 0, d, f, v = 1, art = 'sinus', p = 0, tief = 0, vib = 0, vibf = 5.2, chor = 1, weit = .006, q = .8 } = o, { sr } = this, n = d * sr | 0, h = this.huelle({ an: .006, ...o });
    for (let c = 0; c < chor; c++) {
      let ph = this.z(), a = 0, b = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, dp = 0, e = 0, ea = 0; const u = chor > 1 ? 1 + weit * (c / (chor - 1) * 2 - 1) : 1, vp = this.z(0, 6), k = 1 / q;
      this.aus(t, n, this.r && chor > 1 ? (c / (chor - 1) * 2 - 1) * .8 : p, i => {
        if (!(i & 31)) { const x = i / n; dp = wert(f, x) * u * (1 + vib * min(1, x * d * 3) * sin(vp + TAU * vibf * i / sr)) / sr; e = h(x) * v * .6 / sqrt(chor); if (tief) { g = tan(PI * min(sr * .4, wert(tief, x)) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; } }
        ea += (e - ea) * .03; ph += dp; if (ph >= 1) ph -= 1;
        let s;
        if (art === 'sinus') s = sin(TAU * ph); else if (art === 'dreieck') s = 1 - 4 * abs(ph - .5);
        else { s = 2 * ph - 1; if (ph < dp) { const w = ph / dp; s -= 2 * w - w * w - 1; } else if (ph > 1 - dp) { const w = (ph - 1) / dp; s -= w * w + 2 * w + 1; } }
        if (tief) { const c1 = s - b, y1 = a1 * a + a2 * c1, y2 = b + a2 * a + a3 * c1; a = 2 * y1 - a; b = 2 * y2 - b; s = y2; }
        return s * ea;
      });
    }
    return this;
  }
  /** Kehle: Stimmlippen, vier Formanten, Hauch und Heiserkeit. laut: Folge von Selbstlauten, gr: Körpergröße (1 Mensch, 1.5 Ungetüm) */
  kehle(o) {
    const { t = 0, d, f, laut = 'a', v = 1, rauh = .2, hauch = .15, gr = 1, p = 0, zerr = 1.5, vib = 0 } = o, { sr } = this, n = d * sr | 0, h = this.huelle({ form: 'halt', an: .03, aus: d * .45, ...o });
    const F = [0, 1, 2, 3].map(() => ({ a: 0, b: 0, a1: 0, a2: 0, k: 0, g: 0, v: 0 })), L = [...laut], vp = this.z(0, 6);
    let ph = 0, dp = 0, lp = 0, e = 0, ea = 0, zit = 0, zz = 0, halb = 0, kratz = 0, kr = 0, wo = 0, wp = 0;
    return this.aus(t, n, p, i => {
      if (!(i & 63)) {
        const x = i / n; zit += (this.z(-1, 1) - zit) * .25; kr = this.z(0, 1);
        dp = wert(f, x) * (1 + zit * .05 * (1 + rauh * 2) + vib * sin(vp + TAU * 5.5 * i / sr)) / sr; e = h(x);
        const y = x * (L.length - 1), j = min(L.length - 1, y | 0), A = LAUT[L[j]], B = LAUT[L[min(L.length - 1, j + 1)]], w = y - j;
        F.forEach((s, m) => { const c = (A[0][m] + (B[0][m] - A[0][m]) * w) / gr; s.g = tan(PI * min(sr * .4, c) / sr); s.k = [.11, .085, .07, .07][m]; s.a1 = 1 / (1 + s.g * (s.g + s.k)); s.a2 = s.g * s.a1; s.v = pow(A[1][m] + (B[1][m] - A[1][m]) * w, .6); });
      }
      ea += (e - ea) * .01; kratz += (kr - kratz) * .004; ph += dp; if (ph >= 1) { ph -= 1; halb = 1 - halb; zz = this.z(-1, 1); }
      let s = 2 * ph - 1; if (ph < dp) { const w = ph / dp; s -= 2 * w - w * w - 1; } else if (ph > 1 - dp) { const w = (ph - 1) / dp; s -= w * w + 2 * w + 1; }
      s *= 1 - rauh * (.55 * halb + .3 * zz + .5 * kratz); wo = this.z(-1, 1); const luft = (wo - wp) * .5; wp = wo;
      lp += (s - lp) * .45; const quelle = lp + luft * hauch * (ph < .6 ? 1.6 : .5); let y = 0;
      for (const r of F) { const c = quelle - r.b, y1 = r.a1 * r.a + r.a2 * c, y2 = r.b + r.g * y1; r.a = 2 * y1 - r.a; r.b = 2 * y2 - r.b; y += y1 * r.k * r.v * 3; }
      return tanh(y * zerr) * ea * v;
    });
  }
  /** Viele kleine Teile: Splitter, Kiesel, Münzen, Funken. dicht: über 1 drängt sie an den Anfang */
  teile({ t = 0, d, n, v = 1, f, f2 = f * 2.2, aus = '', len = .02, dicht = 1.8, q = 1.6, weit = .7, hart = 12000 }) {
    return this.mal(n, () => {
      const x = this.z() ** dicht, u = t + d * x, w = v * this.z(.25, 1) ** 1.6 * (1 - .75 * x), g = f * pow(f2 / f, this.z()), l = len * this.z(.5, 1.6), p = this.z(-weit, weit);
      if (aus) this.koerper({ t: u, f: g, aus, d: l, v: w, p, hart, streu: .04 }); else this.rausch({ t: u, d: l, f: g, q, v: w, an: .0005, ab: 5, p });
    });
  }
  /** Aufsteigende Luftblasen */
  blasen({ t = 0, d, n, f, f2 = f * 3, len = .06, steig = .6, v = 1, weit = .5 }) {
    return this.mal(n, i => { const g = f * pow(f2 / f, this.z()), l = len * this.z(.6, 1.5) * sqrt(f / g); this.ton({ t: t + d * (n > 1 ? (i + this.z(0, .8)) / n : 0), d: l, f: [g, g * (1 + steig)], v: v * this.z(.4, 1), an: .003, ab: 3.5, p: this.z(-weit, weit) }); });
  }
  /** Haften und Losreißen: Knarren von Holz, Leder, Eisen. rate: Rucke je Sekunde */
  knarz({ t = 0, d, rate, f, aus = 'holz', len = .05, v = 1, hart = 4000, p = 0 }) {
    for (let u = 0; u < d;) { const x = u / d; this.koerper({ t: t + u, f: f * this.z(.97, 1.03), aus, d: len, v: v * this.z(.5, 1) * sin(PI * min(1, x * .9 + .08)), hart, p }); u += 1 / wert(rate, x) * this.z(.75, 1.3); }
    return this;
  }
  /** Übersteuern der ganzen bisherigen Aufnahme, macht Schläge dicht */
  zerren(k = 1.5) { for (const b of [this.l, this.r]) if (b) for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * k) / k ** .7; return this; }
  // Bausteine, die in vielen Geräuschen stecken
  klinge(t, f, d, v, p = 0) { return this.koerper({ t, f, aus: 'stahl', d, v, p, hart: 11000 }).koerper({ t: t + .0015, f: f * 1.31, aus: 'stahl', d: d * .7, v: v * .5, p, hart: 9000 }).rausch({ t, d: .012, f: 6500, q: .7, v: v * .7, ab: 5, an: .0003, p }); }
  fleisch(t, v, tief = 1) { return this.rausch({ t, d: .05, f: [1500 * tief, 420 * tief], q: .7, v, ab: 5, an: .0006 }).rausch({ t: t + .004, d: .09, f: [650 * tief, 240 * tief], q: .8, v: v * .8, ab: 4 }).blasen({ t: t + .012, d: .05, n: 4, f: 260, f2: 900, len: .025, v: v * .25 }); }
  luft(t, d, f, v, spitze = .6, p = 0) { return this.rausch({ t, d, f, q: 1.3, v, form: 'bauch', spitze, p }).rausch({ t: t + d * .06, d: d * .9, f: f.map(x => x * 2.3), q: 3.5, v: v * .35, form: 'bauch', spitze, p }); }
  knacks(t, v, f = 900) { return this.koerper({ t, f, aus: 'knochen', d: .05, v, hart: 7000 }).rausch({ t, d: .02, f: f * 2.6, q: 1, v: v * .8, an: .0003, ab: 5 }).koerper({ t: t + this.z(.012, .03), f: f * 1.4, aus: 'knochen', d: .035, v: v * .6, hart: 7000 }); }
  donner(t, v, f = 90, d = .7) { return this.wumm({ t, f, f2: f * .38, d, v, zerr: 3, tau: .05 }).rausch({ t, d: d * 1.1, f: [1400, 90], art: 't', v: v * .7, ab: 4.5, an: .001 }).rausch({ t, d: .03, f: 3800, q: .5, v: v * .6, an: .0003, ab: 5 }); }
  horn(t, f, d, v, hell = 5) { return this.ton({ t, d, f: [f * .97, f, f, f, f, f * .995], art: 'saege', chor: 4, weit: .004, v, form: 'halt', an: .09, aus: min(.5, d * .4), tief: [f * 2, f * hell, f * hell * .9, f * hell * .7, f * 2], q: 1.1, vib: .004 }).rausch({ t, d: d * .9, f: f * 4, q: 2, v: v * .05, form: 'halt', an: .05, aus: d * .3 }); }
  glocke(t, f, d, v, p = 0) { return this.koerper({ t, f, aus: 'glocke', d, v, hart: 5000, p, streu: .003 }); }
  kette(t, d, n, v) { return this.mal(n, i => { const u = t + d * (i + this.z(0, .9)) / n, f = this.z(1500, 3100); this.koerper({ t: u, f, aus: 'platte', d: this.z(.05, .16), v: v * this.z(.4, 1), p: this.z(-.4, .4), hart: 7000 }).rausch({ t: u, d: .008, f: 5200, q: .8, v: v * .4, an: .0003, ab: 5 }); }); }
}

/** Pegel (gehörgerecht gemessen, dB), Dauer, Rezept, Zusatz. breit: zweikanalig. n: Zahl der Fassungen. rein: Tonhöhe bleibt fest. nass: Anteil am Raumhall */
export const KLANG = {
  // Oberfläche
  klick: [-31, .1, k => k.koerper({ f: 1050, aus: 'stein', d: .045, v: .8, hart: 5000 }).wumm({ f: 260, f2: 170, d: .05, v: .5, zerr: 1 }), { nass: .1 }],
  nein: [-27, .32, k => k.wumm({ f: 150, f2: 92, d: .16, v: 1 }).koerper({ f: 210, aus: 'holz', d: .12, v: .7, hart: 1500 }).wumm({ t: .1, f: 125, f2: 78, d: .18, v: .8 }).koerper({ t: .1, f: 176, aus: 'holz', d: .12, v: .5, hart: 1500 }), { nass: .15 }],
  stufe: [-22, 2, k => [294, 440, 587, 880].forEach((f, i) => k.glocke(i * .085, f, 1.5, .8 - i * .12, i * .25 - .4).ton({ t: i * .085, d: 1, f, v: .16, ab: 3 })), { breit: 1, rein: 1, nass: .8 }],
  muenze: [-24, .55, k => k.mal(4, i => k.koerper({ t: i * .055 + k.z(0, .025), f: k.z(3300, 4700), aus: 'muenze', d: .22, v: 1 - i * .18, hart: 14000 }).rausch({ t: i * .055, d: .006, f: 8000, v: .3, an: .0003 })).koerper({ t: .02, f: 1900, aus: 'muenze', d: .1, v: .35 }), { n: 4 }],
  schloss: [-24, .55, k => k.koerper({ f: 620, aus: 'platte', d: .09, v: .8, hart: 4000 }).rausch({ t: .06, d: .12, f: [1600, 900], q: 2, v: .3, form: 'bauch' }).koerper({ t: .19, f: 340, aus: 'platte', d: .16, v: 1.2, hart: 3500 }).wumm({ t: .19, f: 160, f2: 80, d: .1, v: .8 }).koerper({ t: .235, f: 1500, aus: 'stahl', d: .12, v: .25 })],
  schaedel: [-19, 2.2, k => { k.donner(0, .7, 80, .5); [.09, .19, .26, .31].forEach((t, i) => k.knacks(t, .6 - i * .1, 620 + i * 90)); k.kehle({ t: .1, d: 1.7, f: [70, 62], laut: 'ou', gr: 1.4, v: .25, hauch: .6, an: .5, vib: .02 }); }, { breit: 1 }],
  banner: [-20, .7, k => k.luft(0, .2, [300, 900, 500], .5).wumm({ t: .13, f: 150, f2: 60, d: .18, v: 1 }).koerper({ t: .13, f: 230, aus: 'holz', d: .16, v: .8, hart: 2600 }).teile({ t: .14, d: .15, n: 10, f: 900, v: .3 }).rausch({ t: .22, d: .4, f: [500, 900, 420], v: .4, zuck: 26, ab: 2.5 })],
  // Hand
  greifen: [-25, .22, k => k.rausch({ d: .12, f: [420, 1300], v: .7, form: 'bauch', spitze: .7 }).wumm({ t: .085, f: 190, f2: 100, d: .07, v: .7 }).knarz({ t: .06, d: .1, rate: [90, 50], f: 420, len: .02, v: .4 })],
  loslassen: [-22, .3, k => k.wumm({ f: 145, f2: 62, d: .14, v: 1 }).rausch({ d: .13, f: [900, 250], v: .5 }).teile({ t: .02, d: .15, n: 8, f: 700, f2: 2200, v: .25 })],
  schelle: [-21, .3, k => k.rausch({ d: .045, f: [3600, 1500], q: .5, v: 1.2, an: .0003, ab: 5 }).rausch({ t: .002, d: .1, f: [1100, 700], q: 1.4, v: .6, ab: 5 }).wumm({ f: 330, f2: 120, d: .06, v: .7 }), { n: 3 }],
  schwung0: [-28, .2, k => k.luft(0, .14, [900, 2900, 1500], 1), { n: 4 }],
  // Graben und Bauen
  graben: [-24, .35, k => k.koerper({ f: k.z(850, 1150), aus: 'stein', d: .07, v: 1, hart: 5000 }).koerper({ f: 2300, aus: 'stahl', d: .09, v: .22 }).wumm({ f: 170, f2: 90, d: .07, v: .7 }).teile({ t: .03, d: .22, n: 12, f: 900, f2: 3200, v: .4 }), { n: 4 }],
  bruch: [-18, 1.15, k => { k.donner(0, .8, 105, .45); k.mal(5, i => k.koerper({ t: k.z(0, .16), f: k.z(180, 520), aus: 'stein', d: .12, v: .9, p: k.z(-.6, .6), hart: 3000 })); k.teile({ t: .05, d: .8, n: 34, f: 420, f2: 2600, aus: 'stein', len: .05, v: .7 }).teile({ t: .03, d: .7, n: 30, f: 1200, f2: 4500, v: .35 }).rausch({ d: .7, f: [900, 220], q: .6, v: .4 }); }, { breit: 1, n: 3 }],
  fuellen: [-22, .8, k => k.rausch({ d: .55, f: [700, 260], q: .6, v: .8, an: .05, ab: 3, zuck: 34 }).teile({ d: .55, n: 34, f: 380, f2: 1900, v: .5, dicht: 1.2 }).wumm({ t: .3, f: 105, f2: 55, d: .2, v: .8 }), { n: 3 }],
  hebel: [-20, .75, k => k.knarz({ d: .22, rate: [40, 85], f: 330, aus: 'holz', len: .045, v: .6 }).koerper({ t: .23, f: 250, aus: 'platte', d: .28, v: 1, hart: 3200 }).wumm({ t: .23, f: 150, f2: 65, d: .14, v: 1 }).mal(3, i => k.koerper({ t: .3 + i * .055, f: 900 - i * 90, aus: 'platte', d: .05, v: .35, hart: 6000 }))],
  bau: [-21, .5, k => [0, .13, .25].forEach((t, i) => { k.koerper({ t, f: k.z(300, 390), aus: 'holz', d: .09, v: 1, hart: 3200 }).wumm({ t, f: 180, f2: 95, d: .06, v: .6 }).koerper({ t, f: 1700, aus: 'stahl', d: .07, v: .25 }); if (i === 2) k.teile({ t, d: .14, n: 7, f: 1000, v: .25 }); }), { n: 3 }],
  hantel: [-26, .4, k => k.koerper({ f: 310, aus: 'platte', d: .22, v: 1, hart: 3600 }).wumm({ f: 120, f2: 65, d: .1, v: .6 }).koerper({ t: .05, f: 365, aus: 'platte', d: .16, v: .4 }), { n: 3 }],
  // Nahkampf: Luft
  schwung: [-24, .3, k => k.luft(0, .22, [500, 2200, 900], 1)],
  schwung1: [-24, .3, k => k.luft(0, .2, [420, 1900, 800], 1), { n: 4 }],
  schwung2: [-21, .4, k => k.luft(0, .3, [220, 1050, 420], 1).rausch({ d: .3, f: [90, 260, 120], v: .7, form: 'bauch', spitze: .6 }), { n: 3 }],
  schwung3: [-18, .55, k => k.luft(0, .42, [130, 760, 240], 1).rausch({ d: .44, f: [60, 190, 80], v: 1, form: 'bauch', spitze: .62 }).rausch({ t: .12, d: .25, f: 2400, q: 2, v: .18, form: 'bauch' }), { n: 3 }],
  schnitt0: [-23, .25, k => k.luft(0, .13, [1500, 5200, 2600], 1, .45).koerper({ t: .03, f: 2900, aus: 'stahl', d: .12, v: .1 }), { n: 4 }],
  schnitt1: [-21, .32, k => k.luft(0, .18, [900, 4200, 1700], 1, .5).rausch({ d: .16, f: [260, 700, 300], v: .4, form: 'bauch' }).koerper({ t: .04, f: 2300, aus: 'stahl', d: .2, v: .12 }), { n: 4 }],
  schnitt2: [-18, .5, k => k.luft(0, .26, [420, 3100, 900], 1, .5).rausch({ d: .28, f: [90, 330, 110], v: .9, form: 'bauch', spitze: .5 }).koerper({ t: .06, f: 1500, aus: 'stahl', d: .34, v: .16 }), { n: 3 }],
  // Nahkampf: Treffer
  treffer: [-22, .22, k => k.fleisch(0, 1).wumm({ f: 200, f2: 90, d: .07, v: .8 }), { n: 5 }],
  wucht0: [-22, .22, k => k.fleisch(0, 1, 1.25).wumm({ f: 230, f2: 100, d: .07, v: .8 }), { n: 5 }],
  wucht1: [-19, .32, k => k.fleisch(0, 1).wumm({ f: 175, f2: 68, d: .13, v: 1.1 }).rausch({ d: .008, f: 4200, v: .5, an: .0002 }).koerper({ t: .003, f: 420, aus: 'knochen', d: .04, v: .3 }), { n: 5 }],
  wucht2: [-16.5, .5, k => k.fleisch(0, 1.7, 1).wumm({ f: 150, f2: 50, d: .24, v: 1.4, zerr: 3 }).knacks(.008, .6, 640).rausch({ t: .02, d: .2, f: [500, 130], v: .5 }).zerren(1.4), { n: 4 }],
  wucht3: [-14, .95, k => k.fleisch(0, 2, .9).wumm({ f: 135, f2: 38, d: .46, v: 1.7, zerr: 3.4, tau: .05 }).knacks(.01, .8, 520).knacks(.045, .5, 740).rausch({ t: .01, d: .45, f: [900, 80], art: 't', v: .8 }).teile({ t: .06, d: .5, n: 16, f: 500, f2: 2200, v: .25 }).zerren(1.6), { n: 3 }],
  klirr: [-22, .75, k => k.klinge(0, k.z(1050, 1350), .5, 1).koerper({ f: 480, aus: 'platte', d: .12, v: .5, hart: 5000 }), { n: 4 }],
  prall: [-18, .85, k => k.koerper({ f: k.z(300, 370), aus: 'platte', d: .5, v: 1.1, hart: 5200 }).wumm({ f: 170, f2: 70, d: .16, v: 1.2 }).rausch({ d: .02, f: 3400, q: .6, v: .8, an: .0003 }).klinge(.002, 1500, .25, .25), { n: 4 }],
  block: [-21, .4, k => k.koerper({ f: k.z(250, 310), aus: 'holz', d: .13, v: 1.2, hart: 2800 }).wumm({ f: 170, f2: 80, d: .11, v: 1 }).koerper({ f: 720, aus: 'platte', d: .1, v: .4 }).rausch({ d: .03, f: 1500, v: .5 }), { n: 4 }],
  parade: [-17.5, 1.7, k => k.klinge(0, 1480, 1.3, 1, -.2).klinge(.006, 1960, 1, .7, .25).koerper({ f: 560, aus: 'platte', d: .25, v: .5 }).wumm({ f: 200, f2: 90, d: .09, v: .7 }).luft(.02, .3, [2600, 6500, 4000], .18), { breit: 1, n: 3 }],
  konter: [-15, 1, k => k.fleisch(0, 1, .7).wumm({ f: 165, f2: 45, d: .36, v: 1.6, zerr: 3 }).klinge(0, 1150, .6, .35).knacks(.012, .8, 580).luft(0, .14, [3000, 900], .5, .3).blasen({ t: .04, d: .2, n: 8, f: 240, f2: 900, len: .04, v: .2 }).zerren(1.4), { n: 3 }],
  scharten: [-21, .55, k => k.klinge(0, 1750, .35, .8).rausch({ t: .005, d: .16, f: [5200, 2600], q: 3, v: .7, ab: 3, zuck: 90 }).koerper({ f: 380, aus: 'stein', d: .06, v: .8 }).teile({ t: .02, d: .2, n: 8, f: 3500, f2: 8000, v: .25, len: .01 }), { n: 3 }],
  knochen: [-19, .45, k => { k.knacks(0, 1, 760).knacks(.035, .8, 1050).knacks(.08, .5, 640); k.fleisch(.01, .5, .8).wumm({ f: 150, f2: 60, d: .12, v: .8 }).teile({ t: .06, d: .2, n: 6, f: 900, f2: 1900, aus: 'knochen', len: .03, v: .3 }); }, { n: 4 }],
  fall: [-19, .6, k => k.wumm({ f: 115, f2: 44, d: .24, v: 1.3 }).rausch({ d: .16, f: [700, 150], v: .7 }).koerper({ t: .05, f: 420, aus: 'platte', d: .09, v: .3 }).wumm({ t: .13, f: 100, f2: 48, d: .14, v: .6 }).teile({ t: .03, d: .35, n: 12, f: 600, f2: 2400, v: .22 }), { n: 3 }],
  aufprall: [-14.5, 1.3, k => k.donner(0, 1.1, 98, .6).fleisch(0, .7, .6).knacks(.015, .7, 460).knacks(.06, .4, 700).teile({ t: .05, d: .9, n: 26, f: 380, f2: 1900, aus: 'stein', len: .05, v: .5 }).zerren(1.4), { breit: 1, n: 2 }],
  rolle: [-26, .4, k => k.rausch({ d: .3, f: [260, 620, 300], v: .9, form: 'bauch', spitze: .45, zuck: 30 }).wumm({ t: .05, f: 120, f2: 70, d: .1, v: .5 }).mal(3, i => k.koerper({ t: .06 + i * .07, f: k.z(1300, 2100), aus: 'platte', d: .05, v: .14 })), { n: 3 }],
  tritt: [-19, .35, k => k.wumm({ f: 170, f2: 62, d: .13, v: 1.3 }).fleisch(0, .8, .9).luft(0, .08, [500, 1200], .3).kehle({ t: .04, d: .16, f: [210, 140], laut: 'xu', v: .3, hauch: .5 }), { n: 3 }],
  raufen: [-20, .5, k => [0, .13, .27].forEach(t => k.fleisch(t, k.z(.6, 1), .9).wumm({ t, f: k.z(150, 200), f2: 75, d: .09, v: .9 })), { n: 3 }],
  beil: [-16, .95, k => { [0, .33].forEach((t, i) => k.rausch({ t, d: .012, f: 4200, v: .9, an: .0003 }).fleisch(t, 1, .8).knacks(t + .006, .9, 560).wumm({ t, f: 190, f2: 60, d: .13, v: 1.2 }).koerper({ t: t + .01, f: 240, aus: 'holz', d: .12, v: i ? 1 : .6, hart: 2200 })); k.blasen({ t: .38, d: .35, n: 9, f: 200, f2: 700, len: .05, v: .2 }); }],
  peitsche: [-19, .4, k => k.luft(0, .12, [700, 2200, 5200], .5, .85).rausch({ t: .115, d: .03, f: [7500, 2600], q: .4, v: 1.6, an: .0002, ab: 6 }).rausch({ t: .118, d: .12, f: [2600, 700], v: .5, ab: 5 }).wumm({ t: .116, f: 280, f2: 110, d: .05, v: .5 }), { n: 3 }],
  laden: [-23, .7, k => k.koerper({ f: 1250, aus: 'stahl', d: .6, v: .6 }).ton({ d: .5, f: [280, 560], v: .3, art: 'saege', tief: [600, 3000], form: 'bauch', spitze: .75, chor: 2 }).rausch({ d: .5, f: [900, 5000], q: 2.5, v: .5, form: 'bauch', spitze: .8 })],
  // Todesstoß
  heran: [-19, 1, k => k.rausch({ d: .75, f: [140, 500, 2600], q: 1.1, v: 1, form: 'bauch', spitze: .86 }).ton({ d: .8, f: [48, 96], v: .8, form: 'bauch', spitze: .85, art: 'saege', tief: [120, 420] }).wumm({ t: .66, f: 90, f2: 42, d: .3, v: .8 }), { breit: 1 }],
  dehnen: [-19, 1.5, k => k.ton({ d: 1.2, f: [105, 58, 34], v: 1, art: 'saege', tief: [900, 200, 90], ab: 2, an: .02 }).rausch({ d: 1.1, f: [2600, 260, 110], v: .7, ab: 2.5, an: .02 }).koerper({ f: 210, aus: 'glocke', d: 1.3, v: .3, fall: .4 }), { breit: 1 }],
  drehen: [-23, 2.6, k => k.ton({ d: 2.4, f: [49, 55], v: .9, art: 'saege', tief: [140, 420, 160], form: 'bauch', chor: 3, weit: .012 }).rausch({ d: 2.4, f: [250, 900, 300], q: 2, v: .6, form: 'bauch', p: -.5 }).rausch({ d: 2.4, f: [300, 760, 260], q: 2, v: .6, form: 'bauch', p: .5 }).mal(4, i => k.wumm({ t: .1 + i * .62, f: 62, f2: 40, d: .24, v: .7 })), { breit: 1 }],
  finale: [-18, 2, k => { k.wumm({ f: 78, f2: 41, d: 1.1, v: 1.3, zerr: 2.6 }).horn(0, 73.4, 1.4, .55, 5).horn(.02, 110, 1.3, .3, 4).rausch({ d: 1, f: [200, 1300], v: .35, form: 'bauch', spitze: .7 }); }, { breit: 1, rein: 1 }],
  gnade: [-13.5, 1.6, k => k.rausch({ d: .02, f: 4500, q: .5, v: 2, an: .0002 }).fleisch(0, 2.4, .9).knacks(.008, 1, 480).knacks(.05, .8, 690).wumm({ f: 150, f2: 34, d: .6, v: 2, zerr: 3.6, tau: .055 }).rausch({ d: .7, f: [1800, 90], art: 't', v: .7 }).blasen({ t: .06, d: .6, n: 20, f: 180, f2: 800, len: .06, v: .28 }).teile({ t: .08, d: .7, n: 14, f: 500, f2: 2000, v: .25 }).zerren(1.7), { breit: 1, n: 2 }],
  sprudeln: [-24, 1, k => k.rausch({ d: .8, f: [1900, 800], q: .8, v: .6, zuck: 22, ab: 2.5 }).blasen({ d: .75, n: 26, f: 260, f2: 1100, len: .045, v: .5 }).teile({ t: .2, d: .7, n: 14, f: 900, f2: 2400, v: .4, len: .012 }), { n: 2 }],
  seele: [-23, 2.4, k => k.kehle({ d: 2.1, f: [330, 392, 440, 494], laut: 'uoa', v: .35, hauch: .9, rauh: 0, an: .5, aus: 1, vib: .015, p: -.3 }).kehle({ t: .15, d: 1.9, f: [247, 294, 330], laut: 'uo', v: .3, hauch: .9, rauh: 0, an: .5, aus: 1, vib: .015, p: .35 }).rausch({ d: 2, f: [900, 3800], q: 3, v: .25, form: 'bauch' }), { breit: 1 }],
  sieg: [-18, 3.6, k => { k.wumm({ f: 95, f2: 50, d: .7, v: 1.1 }); [[73.4, 0], [110, 0], [147, .22], [220, .44], [294, .66], [370, .66]].forEach(([f, t], i) => k.horn(t, f, 2.9 - t, i < 2 ? .5 : .3, 6)); k.glocke(.66, 587, 2.4, .25); k.wumm({ t: .66, f: 90, f2: 48, d: .8, v: 1 }); }, { breit: 1, rein: 1 }],
  // Tod, Schmerz, Kehlen ohne Worte
  tod: [-20, 1, k => k.kehle({ d: .55, f: [185, 160, 85], laut: 'qao', v: .8, rauh: .6, hauch: .4, gr: k.z(1, 1.25), an: .015 }).rausch({ t: .3, d: .4, f: [1100, 400], v: .25, form: 'bauch', spitze: .3 }).wumm({ t: .42, f: 110, f2: 48, d: .2, v: .9 }).rausch({ t: .42, d: .14, f: [600, 180], v: .4 }), { n: 5 }],
  schrei: [-20, .95, k => k.kehle({ d: .75, f: [380, 640, 600, 330], laut: 'qaaq', v: .9, rauh: .45, hauch: .35, zerr: 2.4, an: .03, aus: .4 }), { n: 3 }],
  empoert: [-20, .75, k => k.kehle({ d: .2, f: [170, 260], laut: 'uo', v: .8, rauh: .4, gr: 1.15 }).kehle({ t: .2, d: .42, f: [280, 230, 130], laut: 'aqx', v: 1, rauh: .5, gr: 1.15, zerr: 2 }), { n: 2 }],
  grunzen: [-21, .45, k => k.kehle({ d: .32, f: [105, 88, 66], laut: 'xo', v: 1, rauh: .8, hauch: .5, gr: 1.35, an: .015 }).rausch({ t: .02, d: .2, f: [500, 260], q: 2, v: .35, zuck: 45 }), { n: 3 }],
  knurren: [-22, .65, k => k.kehle({ d: .55, f: [62, 82, 70], laut: 'uox', v: 1, rauh: .9, hauch: .45, gr: 1.3, an: .1, aus: .2, zerr: 2.2 }), { n: 3 }],
  bruellen: [-16.5, 1.5, k => k.kehle({ d: 1.25, f: [92, 165, 150, 78], laut: 'oaaqo', v: 1, rauh: .8, hauch: .5, gr: 1.5, an: .06, aus: .6, zerr: 3 }).kehle({ t: .02, d: 1.2, f: [47, 82, 74, 40], laut: 'oaao', v: .6, rauh: .5, gr: 1.6, an: .08, aus: .6, zerr: 2 }).rausch({ t: .05, d: 1.1, f: [600, 1200, 400], v: .25, form: 'bauch', spitze: .35, zuck: 40 }), { n: 2 }],
  wut: [-16.5, 1.9, k => k.kehle({ d: 1.6, f: [80, 128, 140, 118, 62], laut: 'uaaqo', v: 1, rauh: .9, hauch: .5, gr: 1.4, an: .12, aus: .6, zerr: 3.2 }).kehle({ t: .03, d: 1.5, f: [54, 86, 92, 45], laut: 'oaao', v: .7, rauh: .7, gr: 1.7, an: .12, aus: .6, zerr: 2.5 }).wumm({ t: .1, f: 85, f2: 40, d: .6, v: .6 }), { breit: 1 }],
  wiehern: [-19, 1.3, k => k.kehle({ d: 1.1, f: [620, 1080, 980, 760, 420], laut: 'iqaqx', v: 1, rauh: .5, hauch: .4, gr: .8, vib: .09, an: .04, aus: .4, zerr: 2 }).rausch({ t: .85, d: .4, f: [900, 420], v: .5, zuck: 24, ab: 2.5 }), { n: 2 }],
  murren: [-23, .8, k => k.kehle({ d: .3, f: [122, 96], laut: 'uo', v: 1, rauh: .5, gr: 1.15, an: .04 }).kehle({ t: .34, d: .34, f: [104, 78], laut: 'ou', v: .8, rauh: .6, gr: 1.15, an: .04 }), { n: 3 }],
  freude: [-23, .6, k => k.kehle({ d: .16, f: [170, 230], laut: 'uo', v: .8, rauh: .3, gr: 1.1 }).kehle({ t: .17, d: .3, f: [230, 300, 220], laut: 'oae', v: 1, rauh: .3, gr: 1.1 }), { n: 3 }],
  gekicher: [-23, .85, k => k.mal(6, i => k.kehle({ t: i * .105 + k.z(0, .02), d: .085, f: [300 - i * 12, 235 - i * 12], laut: i & 1 ? 'e' : 'i', v: 1 - i * .11, rauh: .35, hauch: .6, an: .008 })), { n: 3 }],
  kichern: [-23, .85, k => k.mal(7, i => k.kehle({ t: i * .092 + k.z(0, .015), d: .07, f: [560 - i * 26, 440 - i * 24], laut: 'i', v: 1 - i * .1, rauh: .15, hauch: .6, gr: .88, an: .006 })), { n: 3 }],
  gelaechter: [-22, 1, k => k.mal(5, i => k.kehle({ t: i * .16 + k.z(0, .02), d: .13, f: [165 - i * 9, 112 - i * 7], laut: 'ao', v: 1 - i * .13, rauh: .5, hauch: .5, gr: 1.25, an: .01 })), { n: 3 }],
  husten: [-22, .7, k => [0, .27].forEach(t => k.rausch({ t, d: .15, f: [1300, 520], q: .9, v: 1, an: .004, ab: 4 }).kehle({ t: t + .01, d: .15, f: [175, 115], laut: 'xo', v: .6, rauh: .8, hauch: 1, an: .006 }).wumm({ t, f: 150, f2: 85, d: .05, v: .4 })), { n: 3 }],
  wuergen: [-23, .75, k => [0, .3].forEach(t => k.kehle({ t, d: .26, f: [112, 78], laut: 'xu', v: 1, rauh: .9, hauch: .6, gr: 1.1, an: .02 }).blasen({ t: t + .05, d: .16, n: 6, f: 220, f2: 650, len: .035, v: .4 })), { n: 2 }],
  schmatz: [-24, .5, k => [0, .14, .29].forEach(t => k.rausch({ t, d: .07, f: [700, 2100], q: 1.8, v: .8, form: 'bauch', spitze: .7 }).blasen({ t: t + .03, d: .05, n: 4, f: 420, f2: 1300, len: .02, v: .5 }).rausch({ t: t + .06, d: .01, f: 2600, v: .5, an: .0004 })), { n: 3 }],
  // Fanfaren und Zeichen
  horn: [-17.5, 2.7, k => k.horn(0, 146.8, .55, .7, 5).horn(.5, 220, 1.8, .8, 6).horn(.5, 146.8, 1.8, .5, 5).horn(0, 73.4, 2.3, .5, 6), { breit: 1, rein: 1, nass: 1.4 }],
  erzfeind: [-16.5, 3.9, k => { [[98, 0, .8], [147, .55, .75], [116.5, 1.1, 2.3], [58.3, 1.1, 2.4], [174.6, 1.1, 2.2]].forEach(([f, t, d]) => k.horn(t, f, d, .6, 6)); [0, .55, 1.1].forEach((t, i) => k.wumm({ t, f: 90, f2: 40, d: i > 1 ? 1.1 : .4, v: i > 1 ? 1.6 : 1, zerr: 3 })); k.kehle({ t: 1.2, d: 2, f: [58, 55], laut: 'ao', v: .3, gr: 1.6, rauh: .5, hauch: .5, an: .5, aus: .9 }).koerper({ t: 1.1, f: 180, aus: 'platte', d: 2.2, v: .35, hart: 3000 }); }, { breit: 1, rein: 1, nass: 1.2 }],
  trommel: [-17.5, 1.3, k => { [0, .28, .56].forEach((t, i) => k.koerper({ t, f: 82, aus: 'fell', d: .5, v: i > 1 ? 1.3 : .9, hart: 900, fall: .5, p: i * .3 - .3 }).wumm({ t, f: 120, f2: 58, d: .22, v: .9 }).rausch({ t, d: .05, f: 1300, q: .6, v: .9, an: .0005 })); k.kette(.57, .2, 4, .12); }, { breit: 1, rein: 1 }],
  chor: [-20, 2.6, k => [[220, -.6], [277, .1], [330, .6], [440, -.1], [110, 0]].forEach(([f, p], i) => k.kehle({ t: i * .05, d: 2.3, f: [f * .985, f, f, f], laut: 'uaao', v: .4, rauh: .03, hauch: .25, an: .35, aus: 1.1, vib: .008, zerr: 1, p }).kehle({ t: i * .05 + .03, d: 2.2, f: [f * 1.012, f * 1.004, f * 1.006], laut: 'oaa', v: .25, rauh: .03, hauch: .25, an: .4, aus: 1.1, vib: .01, zerr: 1, gr: .92, p: -p })), { breit: 1, rein: 1, nass: 1.3 }],
  weihe: [-22, 1.6, k => k.glocke(0, 660, 1.4, .8).glocke(.07, 990, 1.1, .4, .4).rausch({ d: .9, f: [2400, 5200, 1800], q: 2, v: .35, form: 'bauch', spitze: .3 }), { breit: 1, rein: 1 }],
  schwur: [-19, 2.6, k => { [[55, -.5], [82.4, .5], [110, 0]].forEach(([f, p]) => k.kehle({ d: 2.3, f: [f * .94, f, f, f * 1.03], laut: 'uooa', v: .6, gr: 1.3, rauh: .3, hauch: .35, an: .5, aus: .6, p })); k.wumm({ f: 75, f2: 42, d: .7, v: 1 }).wumm({ t: 1.1, f: 75, f2: 42, d: .7, v: 1 }).rausch({ d: 2.3, f: [180, 1300], v: .3, form: 'bauch', spitze: .8 }); }, { breit: 1 }],
  gelobt: [-17, 1.9, k => { k.donner(0, 1, 92, .7); [[73.4, 1.4], [110, 1.3], [147, 1.15]].forEach(([f, gr], i) => k.kehle({ t: .05 + i * .02, d: 1.1, f: [f * .9, f * 1.12, f * .85], laut: 'oaao', v: .6, gr, rauh: .55, hauch: .4, an: .06, aus: .6, zerr: 2, p: i * .5 - .5 })); }, { breit: 1 }],
  herz: [-18, .8, k => [[0, 1, 78], [.23, .65, 70]].forEach(([t, v, f]) => k.wumm({ t, f: f * 1.5, f2: f * .55, d: .22, v: 1.5 * v, zerr: 2.6, tau: .03 }).rausch({ t, d: .1, f: [260, 90], art: 't', v: .5 * v, an: .006 }).blasen({ t: t + .04, d: .07, n: 3, f: 130, f2: 260, len: .05, v: .16 * v })), { n: 2, nass: .7 }],
  panik: [-15.5, 2.2, k => { [0, .26, .5].forEach(t => k.wumm({ t, f: 110, f2: 40, d: .24, v: 1.5, zerr: 3 }).koerper({ t, f: 78, aus: 'fell', d: .3, v: .6, hart: 700 })); k.ton({ t: .02, d: 1.9, f: [233, 226, 196], art: 'saege', chor: 5, weit: .06, v: .55, tief: [2600, 900], ab: 2.2, an: .02 }).rausch({ d: 1.4, f: [260, 2400], v: .3, form: 'bauch', spitze: .7 }); }, { breit: 1 }],
  aufbaeumen: [-13, 3, k => { k.ton({ d: 1.15, f: [36, 130], art: 'saege', chor: 4, weit: .02, v: 1, tief: [120, 2600], form: 'bauch', spitze: .9 }).rausch({ d: 1.18, f: [120, 3200], v: .8, form: 'bauch', spitze: .92 }).kehle({ d: 1.2, f: [52, 140], laut: 'uoa', gr: 1.6, rauh: .8, v: .6, an: .5, aus: .1, zerr: 3 }); k.donner(1.12, 2, 95, 1.4).teile({ t: 1.2, d: 1.3, n: 36, f: 300, f2: 2200, aus: 'stein', len: .05, v: .5 }).koerper({ t: 1.12, f: 92, aus: 'platte', d: 1.7, v: .5, hart: 1500 }).zerren(1.4); }, { breit: 1 }],
  gefallen: [-17, 3.8, k => { k.wumm({ f: 90, f2: 32, d: 1.8, v: 1.5, zerr: 2.6, tau: .12 }).glocke(.02, 98, 3.4, 1).glocke(.02, 104, 3, .4, .4); [[98, -.4], [104, .4]].forEach(([f, p]) => k.kehle({ t: .15, d: 3, f: [f, f * .97, f * .5], laut: 'aou', v: .3, gr: 1.2, rauh: .15, hauch: .4, an: .5, aus: 1.8, p })); k.rausch({ d: 2.5, f: [500, 70], v: .3, an: .05, ab: 3 }); }, { breit: 1, rein: 1 }],
  ende: [-14.5, 4.6, k => { k.donner(0, 1.6, 90, 1.6).ton({ d: 3.6, f: [110, 55, 28], art: 'saege', chor: 5, weit: .03, v: .8, tief: [2200, 300, 90], ab: 2 }).teile({ t: .1, d: 2.6, n: 60, f: 200, f2: 1800, aus: 'stein', len: .07, v: .7, dicht: 1.3 }).wumm({ t: .8, f: 80, f2: 34, d: .8, v: 1.1 }).wumm({ t: 1.7, f: 70, f2: 30, d: 1.2, v: 1 }).glocke(.05, 73.4, 4.2, .8).rausch({ d: 3.5, f: [900, 60], art: 't', v: .7, ab: 2.5 }).zerren(1.3); }, { breit: 1, rein: 1 }],
  spalt: [-19, 1.6, k => k.ton({ d: 1.1, f: [70, 190, 420], v: .6, art: 'saege', chor: 4, weit: .02, tief: [200, 1800, 500], form: 'bauch', spitze: .6 }).rausch({ d: 1.2, f: [300, 2600, 800], q: 3, v: .8, form: 'bauch', spitze: .6, zuck: 30 }).teile({ t: .2, d: .8, n: 16, f: 1500, f2: 5000, aus: 'eis', len: .1, v: .2, dicht: 1 }).wumm({ t: .62, f: 105, f2: 45, d: .4, v: 1 }), { breit: 1 }],
  // Verbrauch, Wirtschaft
  trank: [-23, .95, k => k.koerper({ f: 700, aus: 'holz', d: .06, v: .6 }).rausch({ d: .02, f: 1700, v: .5 }).mal(3, i => k.ton({ t: .12 + i * .15, d: .1, f: [190, 340 + i * 30], v: .9, an: .01, ab: 3 }).blasen({ t: .14 + i * .15, d: .06, n: 3, f: 400, f2: 900, len: .03, v: .4 })).glocke(.55, 1320, .4, .12)],
  blubbern: [-24, .9, k => k.blasen({ d: .75, n: 9, f: 130, f2: 420, len: .11, steig: 1.2, v: 1 }).blasen({ d: .8, n: 12, f: 500, f2: 1300, len: .04, v: .25 }), { n: 3 }],
  rauch: [-29, 1, k => k.rausch({ d: .85, f: [2200, 1100, 700], q: .7, v: 1, form: 'bauch', spitze: .3 }), { n: 2 }],
  anstossen: [-25, .7, k => k.koerper({ f: k.z(1500, 1800), aus: 'glocke', d: .5, v: 1, hart: 7000 }).koerper({ t: .004, f: 2100, aus: 'eis', d: .25, v: .5 }).wumm({ f: 240, f2: 130, d: .05, v: .5 }).blasen({ t: .05, d: .15, n: 5, f: 600, f2: 1400, len: .02, v: .15 }), { n: 4 }],
  wuerfel: [-24, .6, k => { let t = 0; for (let i = 0; i < 8; i++) { k.koerper({ t, f: k.z(1100, 1700), aus: 'knochen', d: .035, v: 1 - i * .1, hart: 6000 }).koerper({ t, f: 340, aus: 'holz', d: .05, v: .5 - i * .05, hart: 2000 }); t += k.z(.03, .07) * (1 + i * .12); } }, { n: 4 }],
  // Feuer, Eis, Blitz
  feuer: [-19, .85, k => k.rausch({ d: .6, f: [300, 1700, 500], q: .6, v: 1, an: .02, ab: 3, zuck: 28 }).rausch({ d: .5, f: [120, 260, 90], v: .9, an: .015, ab: 3 }).wumm({ f: 130, f2: 60, d: .18, v: .7 }).teile({ t: .05, d: .5, n: 14, f: 2200, f2: 6500, v: .3, len: .008 }), { n: 3 }],
  zisch: [-21, .7, k => k.rausch({ d: .5, f: [2600, 5800, 3200], q: .6, v: .8, an: .004, ab: 3.5, zuck: 50 }).rausch({ d: .3, f: [400, 900], v: .7, an: .01 }).teile({ d: .4, n: 14, f: 2500, f2: 7000, v: .4, len: .007 }), { n: 3 }],
  brand: [-19, .9, k => k.wumm({ f: 120, f2: 45, d: .4, v: 1.1 }).rausch({ d: .6, f: [250, 1900, 400], q: .7, v: .9, an: .03, ab: 3, zuck: 30 }).kehle({ d: .6, f: [90, 60], laut: 'ou', gr: 1.5, rauh: .8, hauch: .8, v: .5, an: .05 }), { n: 2 }],
  verbrennen: [-19, 2.1, k => k.rausch({ d: 1.9, f: [500, 1100, 700, 350], q: .6, v: .9, an: .08, ab: 2, zuck: 24 }).rausch({ d: 1.8, f: [140, 220, 110], v: .8, an: .06, ab: 2, zuck: 13 }).rausch({ d: 1.4, f: 5200, q: .7, v: .25, ab: 2.5, zuck: 60 }).teile({ d: 1.8, n: 44, f: 1500, f2: 6500, v: .55, len: .009, dicht: 1.1 }), { n: 2 }],
  speien: [-17.5, 1.3, k => k.kehle({ d: .5, f: [75, 130, 95], laut: 'oaq', gr: 1.6, rauh: .9, hauch: .6, v: .7, an: .03, zerr: 2.6 }).rausch({ t: .08, d: 1, f: [300, 2000, 600], q: .55, v: 1.1, an: .06, ab: 2.8, zuck: 30 }).rausch({ t: .08, d: .9, f: [100, 260, 110], v: 1, an: .05, ab: 2.8 }).teile({ t: .15, d: .8, n: 16, f: 2200, f2: 6000, v: .3, len: .009 }), { breit: 1, n: 2 }],
  platzen: [-14.5, 1.6, k => k.donner(0, 1.3, 125, .7).rausch({ t: .01, d: 1.1, f: [2200, 500, 180], q: .5, v: .9, ab: 3.2, zuck: 26 }).teile({ t: .06, d: 1.1, n: 26, f: 1500, f2: 6000, v: .3, len: .01 }).teile({ t: .1, d: .9, n: 14, f: 350, f2: 1500, aus: 'stein', len: .05, v: .35 }).zerren(1.5), { breit: 1, n: 3 }],
  einschlag: [-17.5, 1.1, k => k.wumm({ f: 160, f2: 55, d: .3, v: 1.2 }).rausch({ d: .8, f: [2600, 700, 300], q: .5, v: 1, ab: 3.5, zuck: 30, an: .002 }).teile({ t: .03, d: .7, n: 20, f: 1800, f2: 6500, v: .4, len: .009 }), { breit: 1, n: 3 }],
  kanone: [-13, 2.2, k => k.rausch({ d: .02, f: 4500, q: .4, v: 1.6, an: .0002 }).donner(0, 2, 120, 1.1).rausch({ t: .02, d: 1.6, f: [700, 90], art: 't', v: .8, ab: 3 }).koerper({ f: 145, aus: 'platte', d: .8, v: .5, hart: 1600 }).rausch({ t: .1, d: .8, f: [4200, 1500], v: .15, ab: 3 }).zerren(2), { breit: 1, n: 2 }],
  mauer: [-14, 1.8, k => { k.donner(0, 1.5, 115, .7).mal(8, () => k.koerper({ t: k.z(0, .35) ** 1.4, f: k.z(140, 480), aus: 'stein', d: .14, v: 1, p: k.z(-.7, .7), hart: 2600 })); k.teile({ t: .08, d: 1.4, n: 50, f: 350, f2: 2600, aus: 'stein', len: .05, v: .6 }).rausch({ t: .03, d: 1.2, f: [1000, 200], q: .5, v: .35, ab: 3 }).zerren(1.4); }, { breit: 1, n: 2 }],
  frost: [-20, 1, k => k.rausch({ d: .5, f: [7500, 3200], q: .7, v: .6, ab: 4 }).teile({ d: .5, n: 18, f: 1900, f2: 5200, aus: 'eis', len: .12, v: .5, dicht: 1.5 }).rausch({ d: .4, f: [600, 1500], q: 1.5, v: .3, form: 'bauch', spitze: .3 }), { n: 3 }],
  einfrieren: [-18.5, 1.4, k => k.mal(12, i => { const t = (i / 12) ** 1.4 * .5; k.koerper({ t, f: k.z(900, 1500) * (1 + i * .1), aus: 'eis', d: .1, v: .7, p: k.z(-.6, .6) }).rausch({ t, d: .012, f: k.z(3000, 6500), v: .7, an: .0003 }); }).rausch({ d: .8, f: [1200, 6500], q: 1, v: .4, form: 'bauch', spitze: .6 }).koerper({ t: .5, f: 1250, aus: 'eis', d: .7, v: .5 }).wumm({ t: .48, f: 170, f2: 80, d: .12, v: .6 }), { breit: 1, n: 2 }],
  zerspringen: [-16.5, 1.5, k => k.wumm({ f: 170, f2: 60, d: .16, v: 1 }).rausch({ d: .06, f: 5200, q: .4, v: 1.3, an: .0003, ab: 5 }).teile({ d: 1, n: 60, f: 1300, f2: 6800, aus: 'eis', len: .11, v: .7, dicht: 2.4 }).teile({ t: .02, d: 1.1, n: 34, f: 2600, f2: 8500, v: .3, len: .012, dicht: 1.8 }), { breit: 1, n: 3 }],
  blitz: [-18.5, .6, k => { k.rausch({ d: .02, f: 6500, q: .4, v: 1.4, an: .0002 }); for (let t = .01; t < .34; t += k.z(.012, .035)) k.rausch({ t, d: k.z(.006, .02), f: k.z(2500, 7500), q: .8, v: k.z(.3, 1) * (1 - t * 2), an: .0003, ab: 4 }); k.ton({ d: .3, f: [118, 100], art: 'saege', v: .3, tief: [6000, 1500], ab: 3 }).wumm({ f: 190, f2: 80, d: .08, v: .4 }); }, { n: 4 }],
  donner: [-15, 1.9, k => { k.rausch({ d: .03, f: 5500, q: .35, v: 1.8, an: .0002 }); for (let t = .01; t < .25; t += k.z(.01, .03)) k.rausch({ t, d: .02, f: k.z(1800, 6500), q: .8, v: k.z(.3, 1), an: .0003, p: k.z(-.7, .7) }); k.donner(.015, 1.4, 110, .8).rausch({ t: .1, d: 1.6, f: [420, 80], art: 't', v: .9, an: .04, ab: 2.8, zuck: 11 }).zerren(1.5); }, { breit: 1, n: 3 }],
  strom: [-19.5, 1.3, k => { for (let t = 0; t < 1.05; t += k.z(.02, .07)) k.rausch({ t, d: k.z(.008, .03), f: k.z(2000, 7000), q: .8, v: k.z(.3, 1) * (1 - t * .6), an: .0003, p: k.z(-.6, .6) }); k.ton({ d: 1.1, f: 100, art: 'saege', v: .22, tief: [5200, 1800], form: 'halt', aus: .4 }).kehle({ d: .8, f: [190, 230, 150], laut: 'qeq', rauh: 1, vib: .1, v: .35 }); }, { breit: 1, n: 2 }],
  zerfetzt: [-17, 1, k => k.fleisch(0, 1.2, .7).wumm({ f: 150, f2: 45, d: .3, v: 1.3 }).knacks(.02, .7, 560).knacks(.07, .5, 800).mal(7, () => { const t = k.z(.12, .7); k.fleisch(t, k.z(.2, .5), 1.1).wumm({ t, f: 170, f2: 90, d: .05, v: .25 }); }).blasen({ t: .05, d: .5, n: 14, f: 240, f2: 900, len: .04, v: .25 }), { breit: 1, n: 3 }],
  // Fallen
  stacheln: [-17.5, .95, k => { k.koerper({ f: 260, aus: 'platte', d: .2, v: 1, hart: 3500 }).wumm({ f: 170, f2: 70, d: .13, v: 1 }); k.mal(6, i => k.rausch({ t: .015 + i * .009, d: .1, f: [1800, 6000], q: 2.5, v: .5, form: 'bauch', spitze: .4 }).koerper({ t: .05 + i * .012, f: k.z(1500, 2600), aus: 'stahl', d: .3, v: .3, p: k.z(-.6, .6) })); k.fleisch(.07, .5); }, { breit: 1, n: 3 }],
  leim: [-20, .95, k => k.wumm({ f: 140, f2: 65, d: .13, v: .9 }).rausch({ d: .22, f: [500, 1500, 600], q: 1.6, v: .9, an: .008, ab: 3 }).blasen({ t: .03, d: .7, n: 20, f: 170, f2: 750, len: .07, steig: 1, v: .6 }).rausch({ t: .3, d: .45, f: [900, 350], q: 2.5, v: .4, form: 'bauch', zuck: 34 }), { n: 3 }],
  // Zauber und Waffenkünste
  segen: [-19, 2.7, k => { [[110, 0], [165, -.4], [220, .4], [262, 0]].forEach(([f, p], i) => k.kehle({ t: i * .07, d: 2.2, f: [f, f, f * 1.01], laut: 'uoo', v: .5, gr: 1.3, rauh: .15, hauch: .5, an: .3, aus: 1, vib: .006, p })); [0, .42, .84].forEach((t, i) => k.wumm({ t, f: 85, f2: 50, d: .35, v: .9 - i * .2 }).glocke(t, 440 * [1, 1.19, 1.5][i], 1.3, .3, i * .5 - .5)); k.rausch({ d: 2.2, f: [500, 3000, 900], q: 2.5, v: .3, form: 'bauch' }); }, { breit: 1, rein: 1 }],
  schockwelle: [-13.5, 2.1, k => { k.rausch({ d: .12, f: [300, 1600], v: .7, form: 'bauch', spitze: .85 }); k.donner(.09, 2, 130, 1).rausch({ t: .12, d: 1.1, f: [1900, 300, 120], q: .6, v: .8, ab: 3, an: .03 }).mal(6, () => k.koerper({ t: k.z(.1, .4), f: k.z(150, 420), aus: 'stein', d: .14, v: .8, p: k.z(-.7, .7), hart: 2500 })); k.teile({ t: .2, d: 1.5, n: 44, f: 300, f2: 2400, aus: 'stein', len: .05, v: .45, dicht: 1.4 }).zerren(1.6); }, { breit: 1 }],
  kunst: [-19, .9, k => k.ton({ d: .5, f: [110, 440], art: 'saege', chor: 4, weit: .02, v: .6, tief: [300, 4200], form: 'bauch', spitze: .85 }).rausch({ d: .5, f: [300, 5200], v: .6, form: 'bauch', spitze: .85 }).glocke(.4, 880, .5, .25), { breit: 1 }],
  kunst0: [-16.5, 1.6, k => k.luft(0, .42, [500, 5200, 1400], 1.1, .45, -.4).luft(.06, .45, [400, 3600, 900], .8, .5, .5).klinge(.05, 1900, 1.3, .4).glocke(.08, 1175, 1.3, .3).rausch({ d: .4, f: [90, 300, 100], v: .7, form: 'bauch' }), { breit: 1 }],
  kunst1: [-14, 1.8, k => { k.donner(0, 1.6, 110, .8).mal(9, i => k.koerper({ t: .03 + i * .055, f: k.z(170, 460), aus: 'stein', d: .13, v: 1 - i * .07, p: k.z(-.7, .7), hart: 2800 }).wumm({ t: .03 + i * .055, f: 120, f2: 60, d: .09, v: .5 })); k.teile({ t: .1, d: 1.3, n: 40, f: 350, f2: 2600, aus: 'stein', len: .05, v: .5, dicht: 1.3 }).zerren(1.4); }, { breit: 1 }],
  kunst2: [-13.5, 2, k => { k.rausch({ d: .05, f: 5000, q: .35, v: 1.4, an: .0003 }); k.donner(0, 1.9, 120, 1).mal(16, () => k.rausch({ t: k.z(.01, .4), d: .018, f: k.z(1800, 6500), q: .8, v: k.z(.3, .9), an: .0003, p: k.z(-.8, .8) })); k.rausch({ t: .15, d: 1.6, f: [360, 80], art: 't', v: .8, an: .05, ab: 2.8, zuck: 10 }).teile({ t: .1, d: .8, n: 18, f: 400, f2: 2000, aus: 'stein', len: .05, v: .35 }).zerren(1.6); }, { breit: 1 }],
  kunst3: [-16, 1.3, k => k.luft(0, .5, [260, 1500, 4200], 1.1, .8).rausch({ d: .5, f: [80, 260], v: .9, form: 'bauch', spitze: .8 }).wumm({ t: .38, f: 160, f2: 50, d: .3, v: 1.3 }).fleisch(.38, .8, .8).koerper({ t: .38, f: 1350, aus: 'stahl', d: .7, v: .35 }).mal(5, i => k.wumm({ t: i * .08, f: 110, f2: 65, d: .07, v: .4 })), { breit: 1 }],
  kunst4: [-16.5, 1.5, k => k.mal(6, i => k.luft(i * .1, .16, [1100, 4600, 1900], .9, .5, i & 1 ? .7 : -.7).koerper({ t: i * .1 + .05, f: 2100 + i * 130, aus: 'stahl', d: .25, v: .16, p: i & 1 ? .6 : -.6 })).kehle({ d: 1.1, f: [70, 58], laut: 'uo', hauch: 1, rauh: .3, gr: 1.5, v: .35, an: .2, aus: .6 }).rausch({ d: 1.1, f: [200, 500, 150], v: .5, form: 'bauch' }), { breit: 1 }],
  fluch: [-20, 1.3, k => k.kehle({ d: .9, f: [210, 150, 74], laut: 'eox', v: .7, rauh: .7, hauch: .9, gr: 1.1, an: .04, aus: .5 }).ton({ d: .9, f: [620, 330, 160], v: .3, chor: 3, weit: .05, ab: 2.5 }).rausch({ d: .8, f: [900, 3000, 700], q: 3, v: .5, form: 'bauch', zuck: 20 }), { n: 2 }],
  fluegel: [-22, .75, k => [0, .3].forEach((t, i) => k.rausch({ t, d: .26, f: [150, 650, 200], q: .8, v: 1 - i * .2, form: 'bauch', spitze: .45 }).rausch({ t: t + .08, d: .06, f: [1400, 600], v: .4, form: 'bauch' }).wumm({ t: t + .1, f: 95, f2: 60, d: .1, v: .4 })), { n: 3 }],
  // Aus der Ferne
  raunen: [-31, 2.6, k => k.mal(3, i => { for (let t = i * .12; t < 2.1; t += k.z(.18, .42)) k.rausch({ t, d: k.z(.12, .3), f: [k.z(700, 1800), k.z(900, 2600)], q: 3, v: k.z(.4, 1), form: 'bauch', p: i - 1 }); }), { breit: 1, n: 3, nass: 1.8 }],
  knarren: [-29, 1.3, k => k.knarz({ d: 1.1, rate: [14, 38, 22, 55], f: 290, len: .06, v: 1, hart: 2400 }), { n: 3, nass: 1.8 }],
  fernkette: [-31, 1.6, k => k.kette(0, 1.3, 9, 1).rausch({ t: .2, d: 1, f: [900, 500], q: 2, v: .4, form: 'bauch' }), { n: 2, nass: 1.8 }],
  fernschrei: [-29, 2, k => k.kehle({ d: 1.7, f: [300, 520, 480, 230], laut: 'uaao', v: 1, rauh: .35, hauch: .5, an: .15, aus: 1, vib: .02 }), { n: 3, nass: 2.2 }],
  schritte: [-27, 3, k => k.mal(5, i => { const t = i * .54 + k.z(0, .04); k.wumm({ t, f: 88, f2: 44, d: .16, v: .6 + i * .1 }).rausch({ t: t + .02, d: .09, f: [500, 200], v: .3 }).koerper({ t: t + .03, f: 1500, aus: 'platte', d: .06, v: .05 }); }), { n: 2, nass: 1.8 }],
  // Umgebung
  knistern: [-31, .4, k => k.teile({ d: .3, n: 5, f: 1300, f2: 5500, v: 1, len: .012, dicht: 1 }).koerper({ t: k.z(0, .1), f: k.z(500, 900), aus: 'holz', d: .03, v: .6 }), { n: 5, nass: .5 }],
  tropfen: [-29, .5, k => { [0, k.z(.12, .26)].forEach((t, i) => { const f = k.z(900, 1700); k.rausch({ t, d: .005, f: 5000, v: .2, an: .0003 }).ton({ t: t + .004, d: .09, f: [f, f * 1.5], v: i ? .5 : 1, an: .002, ab: 5 }).ton({ t: t + .03, d: .06, f: [f * .6, f * .8], v: .3, an: .003 }); }); }, { n: 5, nass: 2 }],
  kette: [-31, .75, k => k.kette(0, .5, 7, 1).rausch({ d: .4, f: [2600, 1400], q: 2, v: .15, form: 'bauch' }), { n: 4, nass: 1 }],
};

/** Durchgehende Umgebung, nahtlos wiederholt: Pegel, Länge, Rezept. Halbe Abtastrate, wo keine Höhen vorkommen */
export const BETT = {
  grund: [-30, 17, k => { [[41.2, .8], [55, 1], [61.7, .4], [82.4, .5], [110, .3], [165, .12]].forEach(([f, v], i) => k.ton({ d: k.n / k.sr, f, v: v * .5, chor: 3, weit: .004, form: 'halt', an: .001, aus: .001 })); k.rausch({ d: k.n / k.sr, f: 95, art: 't', v: .5, form: 'halt', an: .001, aus: .001, p: -.5 }).rausch({ d: k.n / k.sr, f: 110, art: 't', v: .5, form: 'halt', an: .001, aus: .001, p: .5 }); k.mal(7, i => k.rausch({ t: i * 2.6 + k.z(0, 1), d: k.z(3, 5), f: [185, 220, 277, 330, 415][k.z(0, 5) | 0], q: 26, v: k.z(.15, .4), form: 'bauch', p: k.z(-.8, .8) })); }, 22050],
  wind: [-31, 19, k => { [-.8, .8, 0].forEach(p => { const f = () => [0, 1, 2, 3, 4, 5].map(() => k.z(170, 620)); k.rausch({ d: k.n / k.sr, f: f(), q: 1.4, v: .7, p, zuck: .7, form: 'halt', an: .001, aus: .001 }).rausch({ d: k.n / k.sr, f: f().map(x => x * 1.9), q: 9, v: .22, p: -p, zuck: .5, form: 'halt', an: .001, aus: .001 }); }); }, 22050],
  lava: [-25, 11, k => { const d = k.n / k.sr; for (const p of [-.6, .6]) k.rausch({ d, f: 120, art: 't', v: .8, p, zuck: 3, form: 'halt', an: .001, aus: .001 }).rausch({ d, f: [300, 420, 280, 360], q: .8, v: .25, p, zuck: 5, form: 'halt', an: .001, aus: .001 }); k.mal(26, () => { const t = k.z(0, d - .4), f = k.z(65, 170); k.ton({ t, d: .16, f: [f, f * 2.2], v: k.z(.5, 1.3), an: .02, ab: 2.5, p: k.z(-.7, .7) }).rausch({ t: t + .11, d: .07, f: [500, 1100], q: 1.5, v: .3, p: k.z(-.5, .5) }); }).teile({ d, n: 60, f: 900, f2: 4000, v: .2, len: .012, dicht: 1 }); }, 22050],
  feuer: [-27, 13, k => { const d = k.n / k.sr; for (const p of [-.6, .6]) k.rausch({ d, f: 260, q: .6, v: .7, p, zuck: 9, form: 'halt', an: .001, aus: .001 }).rausch({ d, f: 950, q: .7, v: .3, p, zuck: 14, form: 'halt', an: .001, aus: .001 }).rausch({ d, f: 5200, q: .7, v: .07, p, zuck: 5, form: 'halt', an: .001, aus: .001 }); k.mal(110, () => k.rausch({ t: k.z(0, d - .05), d: k.z(.004, .018), f: k.z(1100, 6500), q: 1.4, v: k.z(.2, 1) ** 3 * 1.8, an: .0004, ab: 5, p: k.z(-.7, .7) })).mal(9, () => k.koerper({ t: k.z(0, d - .1), f: k.z(420, 900), aus: 'holz', d: .04, v: .5, p: k.z(-.5, .5) })); }, SR],
  nass: [-31, 13, k => { const d = k.n / k.sr; k.blasen({ d, n: 420, f: 620, f2: 2600, len: .035, steig: .4, v: .35, weit: .9 }); for (const p of [-.7, .7]) k.rausch({ d, f: 1500, q: .6, v: .09, p, zuck: 6, form: 'halt', an: .001, aus: .001 }); k.mal(10, () => { const t = k.z(0, d - .3), f = k.z(800, 1500), p = k.z(-.9, .9); k.ton({ t, d: .09, f: [f, f * 1.45], v: .9, an: .002, ab: 5, p }); }); }, SR],
};

/** Gehörgerechter Filter: nimmt Bässe zurück, hebt Höhen etwas an (nach ITU-R BS.1770, je Abtastrate gerechnet) */
function gehoer(b, sr) {
  const o = new Float32Array(b.length), stufe = (f, q, g) => { const k = tan(PI * f / sr), a0 = 1 + k / q + k * k, v = g ? pow(10, g / 20) : 0, vb = g ? pow(v, .4996667741545416) : 0; return g ? [(v + vb * k / q + k * k) / a0, 2 * (k * k - v) / a0, (v - vb * k / q + k * k) / a0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0] : [1, -2, 1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]; };
  o.set(b);
  for (const [b0, b1, b2, a1, a2] of [stufe(1681.97, .7072, 4), stufe(38.135, .5003, 0)]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < o.length; i++) { const x = o[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } }
  return o;
}
/** Lautester Abschnitt in dB. fenster: Länge in Sekunden */
export function pegel(l, r, sr = SR, fenster = .1) {
  const a = gehoer(l, sr), b = r ? gehoer(r, sr) : a, w = fenster * sr | 0; let s = 0, m = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * a[i] + b[i] * b[i]; if (i >= w) s -= a[i - w] ** 2 + b[i - w] ** 2; m = max(m, s); }
  return 10 * Math.log10(m / w / 2 + 1e-12);
}
const DECKEL = .97, weich = x => { const a = abs(x); return a < .7 ? x : Math.sign(x) * (.7 + (DECKEL - .7) * tanh((a - .7) / (DECKEL - .7))); };
/** Gleichanteil weg, auf Zielpegel bringen, Spitzen rund abfangen */
function fertig(k, ziel, fenster) {
  const B = [k.l, k.r].filter(Boolean), c = 1 - TAU * 24 / k.sr;
  for (const b of B) { let x1 = 0, y = 0; for (let i = 0; i < b.length; i++) { const x = b[i]; y = c * (y + x - x1); x1 = x; b[i] = y; } }
  for (let j = 0; j < 3; j++) { const g = pow(10, (ziel - pegel(k.l, k.r, k.sr, fenster)) / 20); for (const b of B) for (let i = 0; i < b.length; i++) b[i] = weich(b[i] * g); }
  return B;
}
/** Eine Fassung eines Geräuschs: { sr, kanal: [links, rechts?] } */
export function rechne(name, nr = 0) {
  const [ziel, dauer, bau, { breit } = {}] = KLANG[name];
  let saat = 7 + nr * 101; for (const c of name) saat = Math.imul(saat, 31) + c.charCodeAt(0) | 0;
  const k = new Werk(dauer, saat, breit); bau(k);
  const B = fertig(k, ziel, .1); let e = k.n;
  while (e > 500 && B.every(b => abs(b[e - 1]) < 4e-4)) e--;
  const aus = min(e, .012 * SR | 0); for (const b of B) for (let i = 0; i < aus; i++) b[e - 1 - i] *= i / aus;
  return { sr: SR, kanal: B.map(b => b.slice(0, e)) };
}
/** Umgebung als Schleife: Das Ende blendet in den Anfang über */
export function rechneBett(name) {
  const [ziel, dauer, bau, sr] = BETT[name], naht = 1.5, k = new Werk(dauer + naht, 99 + name.length * 7, true, sr); bau(k);
  const B = fertig(k, ziel, 3), n = dauer * sr | 0, m = naht * sr | 0;
  return { sr, kanal: B.map(b => { const o = b.slice(0, n); for (let i = 0; i < m; i++) { const x = i / m; o[i] = b[i] * sqrt(x) + b[n + i] * sqrt(1 - x); } return o; }) };
}
export const fassungen = name => KLANG[name][3]?.n ?? 1;
