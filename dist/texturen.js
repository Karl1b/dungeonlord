// Prozedurale Texturen: schmutziges, unregelmäßiges Gemäuer mit Relief. Reihenfolge der Ebenen wie in sim/src/mesh.rs.
// Eine Textur deckt 2 x 2 Felder ab (64 Texel je Feld). Keine geraden, durchgehenden Fugen: Die lägen
// parallel zu den Bildzeilen und sähen wie Streifen aus.
import { wandbilder } from './wandbilder.js';
const ERSTES_BILD = 36;
/** Diese beiden Ebenen sind Kirchenfenster und leuchten */
export const FENSTER = ERSTES_BILD + 15;
export const LAYERS = ERSTES_BILD + 24, TEXELS = 128;
const S = TEXELS, H = S / 2;

export function textures() {
  const out = new Uint8Array(S * S * 4 * LAYERS), rel = new Uint8Array(S * S * 4 * LAYERS);
  let seed = 99;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const field = f => { const o = new Float32Array(S * S); for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) o[i] = f(x, y); return o; };
  // Kachelbares Rauschen in mehreren Stufen
  const noise = (cells, oct = 4) => {
    const g = [];
    for (let o = 0, n = cells; o < oct; o++, n *= 2) g.push([Math.min(n, S), Float32Array.from({ length: Math.min(n, S) ** 2 }, rnd)]);
    return field((x, y) => {
      let v = 0, amp = .5, sum = 0;
      for (const [n, d] of g) {
        const fx = x / S * n, fy = y / S * n, ix = fx | 0, iy = fy | 0, jx = (ix + 1) % n, jy = (iy + 1) % n;
        let tx = fx - ix, ty = fy - iy; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty);
        v += amp * ((d[iy * n + ix] * (1 - tx) + d[iy * n + jx] * tx) * (1 - ty) + (d[jy * n + ix] * (1 - tx) + d[jy * n + jx] * tx) * ty);
        sum += amp; amp *= .55;
      }
      return v / sum;
    });
  };
  const N = [noise(4, 5), noise(6, 5), noise(16, 3), noise(8, 4), noise(32, 2)], at = (n, x, y) => n[((y & S - 1) * S) + (x & S - 1)];
  // Steine: Voronoi auf verschobenem Raster. Liefert Abstand zur Fuge (0 = Fuge) und Nummer des Steins.
  const stones = (nx, ny, jitter, warp = 5) => {
    const px = [], py = [], val = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      px.push((i + .5 + (j % 2 ? .5 : 0) + (rnd() - .5) * jitter) * S / nx); py.push((j + .5 + (rnd() - .5) * jitter * .7) * S / ny); val.push(rnd());
    }
    const gap = new Float32Array(S * S), id = new Float32Array(S * S), sx = S / nx, sy = S / ny;
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const qx = x + (at(N[3], x, y) - .5) * warp, qy = y + (at(N[3], x + 41, y + 17) - .5) * warp, cx = Math.floor(qx / sx), cy = Math.floor(qy / sy);
      let a = 1e9, b = 1e9, w = 0;
      for (let j = cy - 2; j <= cy + 2; j++) for (let i = cx - 2; i <= cx + 2; i++) {
        const m = ((j % ny + ny) % ny) * nx + ((i % nx + nx) % nx);
        let dx = Math.abs(px[m] - qx) % S, dy = Math.abs(py[m] - qy) % S; if (dx > H) dx = S - dx; if (dy > H) dy = S - dy;
        const d = Math.max(dx / sx, dy / sy) * .75 + Math.hypot(dx / sx, dy / sy) * .25;
        if (d < a) { b = a; a = d; w = m; } else if (d < b && m !== w) b = d;
      }
      gap[k] = (b - a) * Math.min(sx, sy); id[k] = val[w];
    }
    return { gap, id };
  };
  const cracks = field((x, y) => Math.abs(at(N[0], x * 1, y) - at(N[1], x + 30, y + 9)) < .012 ? 1 : 0);
  /** Ebene schreiben: f liefert Farbe, Höhe 0 bis 1 und Glanz 0 bis 1. Das Relief wird als Normale abgelegt. */
  const put = (l, f, depth = 3) => {
    const h = new Float32Array(S * S), gl = new Float32Array(S * S);
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const [c, hh, g = .1] = f(x, y, k), o = (l * S * S + k) * 4;
      h[k] = hh; gl[k] = g;
      const grain = .93 + rnd() * .14;
      for (let q = 0; q < 3; q++) out[o + q] = Math.min(255, Math.max(0, c[q] * grain));
      out[o + 3] = 255;
    }
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const w = (a, b) => h[((b & S - 1) * S) + (a & S - 1)], dx = (w(x + 1, y) - w(x - 1, y)) * depth, dy = (w(x, y + 1) - w(x, y - 1)) * depth, n = 1 / Math.hypot(dx, dy, 1), o = (l * S * S + k) * 4;
      // Vertiefungen dunkler: billige Verschattung aus der Umgebung
      const cav = clamp(.5 + (h[k] - (w(x + 3, y) + w(x - 3, y) + w(x, y + 3) + w(x, y - 3)) / 4) * 1.6);
      for (let q = 0; q < 3; q++) out[o + q] = Math.min(255, out[o + q] * (.62 + .76 * cav));
      rel[o] = 128 - dx * n * 127; rel[o + 1] = 128 - dy * n * 127; rel[o + 2] = gl[k] * 255; rel[o + 3] = clamp(h[k] / 1.25) * 255;
    }
  };
  // Schmutz: feuchte dunkle Flecken, brauner Dreck, etwas Moos
  const dirt = (c, x, y, much = 1) => {
    const a = at(N[1], x, y), b = at(N[0], x + 50, y + 80), m = at(N[2], x + 9, y + 3);
    c = mixc(c, [38, 29, 22], step(.5, .72, a) * .75 * much);
    c = mixc(c, [24, 21, 20], step(.55, .75, b) * .7 * much);
    return mixc(c, [44, 50, 30], step(.6, .8, b) * step(.45, .65, m) * .5 * much);
  };
  const slabs = stones(5, 5, .62), ashlar = stones(5, 8, .5, 4), rubble = stones(9, 9, .9, 7), cobble = stones(8, 8, .75), upper = stones(4, 7, .55, 5);
  const stone = (st, tones, joint, much = 1, w = 2.2) => (x, y, k) => {
    const e = step(.2, w, st.gap[k]), t = st.id[k], n = at(N[2], x, y);
    let c = mixc(tones[0], tones[1], t); c = c.map(v => v * (.8 + n * .42));
    // Jeder Stein für sich: eigener Ton, manche rostig oder grünlich, gebuckelt, narbig oder an den Kanten abgeplatzt
    const eigen = t * 7.31 % 1, narbe = at(N[4], x * 2 + t * 90, y * 2), buckel = step(0, 13, st.gap[k]), platz = step(3.6, 1.4, st.gap[k]) * step(.5, .66, at(N[2], x + 23, y + 71));
    c = eigen > .86 ? mixc(c, [92, 58, 38], .38) : eigen < .12 ? mixc(c, [58, 68, 60], .4) : eigen > .6 ? c.map(v => v * 1.16) : c;
    const loch = eigen > .3 && eigen < .62 ? step(.74, .84, narbe) : 0;
    c = c.map(v => v * (1 - loch * .5) * (.9 + buckel * .14) * (1 + platz * .28));
    c = dirt(c, x, y, much);
    const crack = cracks[k] * (t > .5 ? 1 : 0);
    c = mixc(joint, c, e * (1 - crack * .6));
    return [c, e * (.5 + t * .2 + n * .18 + buckel * .14) - crack * .3 - loch * .22 - platz * .24, .1 + (1 - e) * .15 + step(.55, .75, at(N[0], x + 50, y + 80)) * .75];
  };
  const soil = (a, b, much = 1) => (x, y, k) => {
    const p = step(1.2, 3.2, rubble.gap[k]) * (rubble.id[k] > .62 ? 1 : 0), n = at(N[1], x, y), m = at(N[2], x, y);
    let c = mixc(a, b, n); c = c.map(v => v * (.7 + m * .6)); c = mixc(c, [92, 82, 72].map(v => v * (.7 + rubble.id[k] * .4)), p * .8);
    // Wurzeln und Trittspuren
    const wz = step(.02, .006, Math.abs(at(N[1], x + 11, y + 57) - at(N[3], x + 77, y + 5) - .06)) * step(.45, .6, n), tritt = step(.62, .72, at(N[3], x + 13, y + 29)) * (1 - p);
    c = mixc(c, [58, 40, 26], wz * .8).map(v => v * (1 - tritt * .28));
    return [dirt(c, x + 20, y, .6 * much), n * .5 + m * .25 + p * .35 + wz * .25 - tritt * .2, .06 + step(.6, .8, at(N[0], x, y)) * .4];
  };

  put(0, stone(slabs, [[84, 78, 74], [62, 58, 58]], [30, 26, 24]));
  put(1, soil([64, 47, 35], [42, 31, 25]), 4);
  // Wand: ein Feld mit Spitzbogennische und rostigem Kreuz, das nächste mit Pfeiler
  const mauer = stone(ashlar, [[88, 81, 76], [60, 56, 56]], [26, 23, 22]);
  put(2, (x, y, k) => {
    const X = x % H, Y = y % H, cx = Math.abs(X - 31.5), low = y >= H;
    let [c, h, g] = mauer(x, y, k);
    // Ruß und Wasserläufe von oben nach unten
    const run = step(.52, .7, at(N[3], x * 2, 7)) * step(.25, .8, at(N[1], x, y >> 1));
    c = mixc(c, [22, 19, 18], run * .55);
    if (!low) return [c, h, g + run * .3];
    if (x < H) {
      const bow = w => Y > 22 ? w : w - (22 - Y) * (22 - Y) * .042;
      if (cx < bow(15) && Y > 5 && Y < 61) {
        const deep = .15 + at(N[2], x, y) * .1, iron = (cx < 1.8 && Y > 20 && Y < 50) || (cx < 7.5 && Y > 38 && Y < 42);
        if (iron) return [mixc([104, 66, 36], [58, 38, 26], at(N[2], x, y) * 1.3), .55, .3];
        return [mixc([20, 17, 18], [34, 30, 29], at(N[1], x, y)), deep, .15];
      }
      if (cx < bow(20) && Y > 0) { const s = (Math.atan2(Y - 24, X - 31.5) * 5 | 0) & 1; return [dirt([112, 104, 95].map(v => v * (.72 + at(N[2], x, y) * .4 - s * .1)), x, y, .7), .95 - (cx > bow(18.5) ? .25 : 0), .15]; }
    } else {
      if (cx < 9) { const kant = Y < 9 || Y > 55 ? 1 : 0; if (cx < 6 + kant * 3) return [dirt([98, 91, 85].map(v => v * (.72 + at(N[2], x, y) * .42)), x + 8, y, .8), 1 - (cx > 4 + kant * 3 ? .2 : 0) + kant * .1, .15]; }
    }
    return [c, h, g + run * .3];
  }, 3.4);
  const vein = (base, a, b, shine) => (x, y, k) => {
    const [c, h, g] = base(x, y, k), v = step(.53, .6, at(N[3], x + 60, y + 11)) * step(1, 2.5, rubble.gap[k]);
    return v > .3 ? [mixc(a, b, rubble.id[k]).map(q => q * (.7 + at(N[2], x, y) * .6)), h + .35, shine] : [c, h, g];
  };
  put(3, vein(soil([62, 46, 35], [42, 32, 26]), [214, 150, 44], [150, 98, 26], .9), 4);
  put(4, stone(rubble, [[60, 62, 72], [40, 42, 52]], [20, 21, 27], .5, 3), 4);
  put(5, vein(soil([56, 44, 38], [38, 31, 29]), [90, 210, 200], [28, 108, 120], 1), 4);
  put(6, soil([70, 54, 41], [46, 35, 28]), 4);
  put(7, (x, y, k) => { const e = step(.5, 4, cobble.gap[k]), n = at(N[2], x, y); return [mixc([255, 150 + n * 60, 40], [70 + n * 30, 26, 16], e), e * .8, .1]; });
  put(8, (x, y) => { const n = at(N[1], x, y); return [mixc([16, 30, 36], [34, 54, 58], n), n * .5, 1]; }, 2);

  // Oberseiten: von oben muss jeder Feldtyp erkennbar sein
  put(9, stone(rubble, [[58, 61, 74], [38, 41, 53]], [23, 25, 33], .3, 3), 4);
  put(10, soil([46, 36, 30], [33, 27, 24], .5), 3);
  put(11, vein(soil([50, 39, 31], [36, 29, 25], .5), [204, 142, 40], [138, 90, 24], .9), 4);
  put(12, vein(soil([44, 38, 36], [32, 28, 28], .5), [110, 226, 214], [30, 120, 130], 1), 4);
  put(13, stone(cobble, [[80, 74, 70], [56, 52, 53]], [30, 27, 26], .8), 3);

  // Räume
  const flag = stone(slabs, [[84, 78, 74], [62, 58, 58]], [30, 26, 24]);
  put(14, (x, y, k) => {
    const X = x % H - 31.5, Y = y % H - 31.5, d = Math.abs(X) + Math.abs(Y), r = Math.abs(d - 21), worn = at(N[1], x, y);
    const [c, h, g] = flag(x, y, k);
    if (r < 1.6 && worn < .6) return [mixc([172, 124, 44], [96, 66, 26], at(N[2], x, y)), h + .15, .8];
    return [mixc(c, [92, 66, 38], .35), h, g];
  });
  put(15, (x, y) => { const a = at(N[4], x + y * 2, y >> 2), b = at(N[4], x >> 2, y + x * 2), n = at(N[1], x, y), s = Math.max(a, b); return [dirt(mixc([58, 42, 28], [128, 100, 58], step(.5, .9, s)), x, y, .8), s * .8 + n * .3, .05]; }, 3);
  put(16, (x, y, k) => { const m = step(.45, .68, at(N[1], x + 7, y)), [c, h] = soil([44, 36, 26], [30, 26, 20])(x, y, k), t = at(N[2], x, y); return [mixc(c, mixc([52, 68, 36], [96, 118, 60], t), m * .85), h + m * .3 * t, .2 + m * .2]; }, 4);
  put(17, (x, y, k) => { // Gym: dunkle Matten mit abgewetzten Stellen und Kreidestaub
    const fuge = Math.min(x & 63, y & 63) < 2 ? 1 : 0, noppe = ((x & 7) - 3.5) ** 2 + ((y & 7) - 3.5) ** 2 < 5 ? 1 : 0, w = step(.5, .8, at(N[0], x, y + 20)), kreide = step(.66, .84, at(N[1], x + 50, y));
    return [dirt(mixc(mixc([44, 40, 42], [66, 58, 54], w * .8), [112, 108, 100], kreide * .4).map(v => v * (1 - fuge * .6) * (1 + noppe * .13 * (1 - w))), x, y, .8), .5 + noppe * .25 * (1 - w) - fuge * .5, .1];
  }, 3);
  put(18, (x, y) => {
    // Abgewetzter Teppich mit Bordüre
    const X = x % H, Y = y % H, e = Math.min(X, Y, 63 - X, 63 - Y), w = at(N[1], x, y), th = at(N[4], x, y), hole = step(.66, .74, w);
    const d = Math.abs(X - 31.5) + Math.abs(Y - 31.5), pat = e > 2 && e < 6 ? [120, 90, 44] : Math.abs(d - 18) < 1.5 || d < 4 ? [100, 74, 40] : [52, 26, 62];
    return [dirt(mixc(pat, [54, 48, 46], hole).map(v => v * (.72 + th * .45)), x, y, .8), .5 + th * .3 - hole * .3, .05];
  }, 2);
  put(19, stone(cobble, [[66, 68, 68], [46, 49, 50]], [20, 22, 22], 1.2));
  const bohlen = (hell, dunkel, fleck, wie) => (x, y) => {
    // Bohlen quer zueinander, ungleich lang
    const X = x % H, tile = (x >= H) !== (y >= H), u = tile ? y : x, v = tile ? x : y, b = Math.floor((u + (at(N[3], x, y) - .5) * 3) / 10.7), end = Math.abs(((v + b * 23) % 47) - 23), edge = Math.abs(((u + (at(N[3], x, y) - .5) * 3) % 10.7) - 5.3);
    const g = at(N[4], tile ? x : x * 3, tile ? y * 3 : y), e = step(5.3, 4.3, edge) * (end < 22.4 ? 1 : .3);
    const s = step(.56, .7, at(N[0], x + 70, y + 20)) * wie;
    return [dirt(mixc(mixc([22, 16, 12], mixc(hell, dunkel, (b * 37 % 10) / 10).map(q => q * (.75 + g * .45)), e), fleck, s), x, y, .9), e * (.7 + g * .2), .1 + s * .5];
  };
  put(20, (x, y, k) => { // Schlachterei: glatte Fliesen, Abfluss, viel Blut
    const [c, h, g] = stone(cobble, [[104, 98, 92], [84, 78, 74]], [38, 32, 30], .7)(x, y, k), r = Math.hypot((x & 63) - 32, (y & 63) - 32), blut = step(.52, .72, at(N[0], x + 31, y + 9) * .7 + at(N[1], x, y) * .45 - r * .004), rinne = r < 6 && ((x & 3) < 2) ? 1 : 0;
    return [mixc(mixc(c, [62, 8, 8], blut * .85), [10, 9, 9], rinne), h - rinne * .5, g + blut * .45];
  }, 3);
  // Schmiede: verrußte Platten, in den Ritzen glimmt es
  put(21, (x, y, k) => { const [c, h, g] = flag(x, y, k), glut = step(3, .5, slabs.gap[k]) * step(.55, .7, at(N[1], x, y)); return [mixc(mixc(c, [26, 22, 22], .35 + step(.3, .7, at(N[0], x, y)) * .5), [230, 88, 22], glut * .85), h, g]; });
  // Waffenkammer: Platten mit Eisenbändern und Nieten
  put(28, (x, y, k) => {
    const X = x % H, Y = y % H, [c, h, g] = flag(x, y, k), band = X < 5 || Y < 5, rust = at(N[2], x, y);
    if (band) { const niet = Math.hypot((X < 5 ? Y : X) % 16 - 8, (X < 5 ? X : Y) - 2.5) < 1.9; return [mixc([92, 92, 100], [98, 58, 34], step(.45, .75, rust)).map(v => v * (niet ? 1.25 : .8)), 1 + (niet ? .25 : .05), .7]; }
    return [mixc(c, [56, 58, 68], .35), h, g];
  });
  // Speisekammer: kühler Stein mit verstreutem Stroh und Flecken
  put(29, (x, y, k) => { const [c, h, g] = stone(cobble, [[82, 76, 62], [58, 54, 44]], [28, 26, 20], 1)(x, y, k), s = step(.72, .85, Math.max(at(N[4], x + y * 2, y >> 2), at(N[4], x >> 2, y + x * 2))), b = step(.6, .72, at(N[0], x + 15, y + 40)); return [mixc(mixc(c, [150, 122, 66], s * .8), [70, 20, 18], b * .55), h + s * .2, g + b * .4]; });
  // Wirtschaft: Bohlen mit Bierlachen
  put(30, bohlen([124, 82, 46], [84, 54, 30], [58, 34, 14], .8));
  // Alchemie: Platten mit eingelassenem Messingkreis und Säureflecken
  put(31, (x, y, k) => {
    const X = x % H - 31.5, Y = y % H - 31.5, d = Math.hypot(X, Y), [c, h, g] = flag(x, y, k), n = at(N[2], x, y), worn = at(N[1], x, y), a = Math.abs(Math.atan2(Y, X)), star = Math.min(...[0, 2.094, 4.189].map(t => Math.abs(X * Math.cos(t) + Y * Math.sin(t) - 11)));
    if (worn < .62 && (Math.abs(d - 25) < 1.3 || Math.abs(d - 21.5) < .8 || (d < 21.5 && star < .9) || (d > 22 && d < 25 && (a * 9 % 1) < .22))) return [mixc([150, 112, 48], [58, 74, 52], n), h + .15, .8];
    return [mixc(mixc(c, [44, 40, 58], .4), [74, 128, 52], step(.64, .76, at(N[0], x + 33, y + 61)) * .7), h, g + step(.64, .76, at(N[0], x + 33, y + 61)) * .6];
  });
  // Folterkammer: dunkles Pflaster mit Abflussrinne und dem, was darin abfließt
  put(32, (x, y, k) => {
    const X = x % H, Y = y % H, [c, h, g] = stone(cobble, [[62, 54, 54], [42, 37, 40]], [18, 14, 15], 1.1)(x, y, k), rinne = Math.abs(X - 31.5 + (at(N[3], x, y) - .5) * 5), blut = Math.max(step(.55, .68, at(N[0], x + 90, y + 12)), step(5, 1, rinne) * step(.3, .5, at(N[1], x, y)));
    const cc = mixc(rinne < 3 ? c.map(v => v * .55) : c, [72, 9, 10], blut * .8);
    return [cc, rinne < 3 ? h * .4 : h, g + blut * .7];
  });

  // Growroom: dunkle feuchte Erde zwischen schmalen Stegen, ein Wasserschlauch schlängelt sich hindurch
  put(33, (x, y, k) => {
    const Y = y % H, steg = Y < 9 ? 1 : 0, [c, h, g] = soil([48, 35, 25], [29, 22, 17], .6)(x, y, k), n = at(N[2], x, y), gr = at(N[4], x, y * 3), moos = step(.6, .8, at(N[1], x + 40, y + 9)), schl = Math.abs(Y - 36 - Math.sin(x / S * 12.566) * 7 - (at(N[3], x, y) - .5) * 3);
    if (steg) { const f = Y < 1 || Y > 7 || (x + (y >= H ? 20 : 0)) % 42 < 2 ? .45 : 1; return [dirt([98, 72, 46].map(v => v * (.66 + gr * .5) * f), x, y, .7), .9 * f, .1]; }
    if (schl < 2.4) return [mixc([34, 66, 40], [16, 30, 20], schl / 2.4), .75 - schl * .1, .6];
    return [mixc(c, mixc([44, 70, 30], [78, 104, 46], n), moos * .7), h, g + .12];
  }, 3);
  // Trockenraum: helle Dielen, darauf Krümel und Blätter
  const diele = bohlen([134, 108, 74], [100, 78, 52], [78, 66, 38], .5);
  put(34, (x, y, k) => { const [c, h, g] = diele(x, y, k), b = step(.7, .8, at(N[2], x + 11, y + 60)) * step(.4, .6, at(N[1], x + 5, y)), n = at(N[4], x, y); return [mixc(c, mixc([70, 86, 34], [108, 112, 52], n), b * .85), h + b * .15, g]; }, 3);

  // Kompost: schwarze Erde, Halme, Schimmel und einzelne Knochen
  const erdig = soil([64, 45, 28], [30, 21, 14], .8);
  put(35, (x, y, k) => { const [c, h, g] = erdig(x, y, k), halm = Math.abs(Math.sin(x * .21 + at(N[3], x, y) * 9) * 9 - (y % 21) + 6) < .7 && at(N[2], x, y) > .5, pilz = step(.62, .72, at(N[1], x + 21, y + 5)) * .7; return halm ? [[112, 90, 48], h + .25, .08] : [mixc(c, [62, 78, 34], pilz), h, g + pilz * .1]; }, 4);

  // Decken: roher Fels, Balken, Kreuzgewölbe, Prunkgewölbe
  put(22, soil([58, 49, 44], [38, 32, 31], .7), 5);
  put(23, (x, y) => {
    const X = x % H, b = Math.min(X, 63 - X), g = at(N[4], x * 2, y >> 1), n = at(N[1], x, y);
    if (b < 9) return [dirt(mixc([92, 62, 38], [58, 38, 24], n).map(v => v * (.75 + g * .4)), x, y, .6), 1 - (b > 7 ? .3 : 0), .08];
    const q = (y + (X > 32 ? 0 : 0) + (at(N[3], x, y) - .5) * 4) % 21.3, e = step(0, 1.6, Math.min(q, 21.3 - q));
    return [dirt([66, 46, 31].map(v => v * (.6 + g * .5) * (.45 + e * .55)), x + 30, y, .9), .25 + e * .2 + g * .1, .06];
  }, 4);
  const rib = (x, y) => { const X = x % H, Y = y % H; return Math.min(Math.abs(X - Y), Math.abs(X + Y - 63), X, Y, 63 - X, 63 - Y); };
  put(24, (x, y, k) => { const r = rib(x, y), [c, h, g] = mauer(x, y, k); return r < 3.4 ? [dirt([110, 102, 94].map(v => v * (.72 + at(N[2], x, y) * .4)), x, y, .6), 1.1 - (r > 2.2 ? .25 : 0), .12] : [c.map(v => v * .8), h * .5, g * .6]; }, 4);
  put(25, (x, y, k) => {
    const r = rib(x, y), m = Math.hypot(x % H - 31.5, y % H - 31.5), n = at(N[2], x, y), t = at(N[1], x, y);
    if (m < 7) return [m < 3.5 ? [150, 22, 28] : mixc([150, 108, 42], [82, 56, 24], n), 1.3 - m * .06, .9];
    if (r < 3.2) return [mixc([156, 112, 44], [74, 52, 26], step(.35, .7, t)).map(v => v * (.75 + n * .35)), 1.1 - (r > 2 ? .25 : 0), .6];
    const star = at(N[4], x * 3, y * 3) > .93;
    return [star && t < .55 ? [168, 144, 84] : dirt(mixc([34, 26, 52], [24, 20, 34], t), x, y, .7), .3 + n * .15, .1];
  }, 4);
  put(26, (x, y, k) => { const [c, h, g] = stone(upper, [[80, 74, 70], [54, 50, 51]], [26, 23, 22])(x, y, k), run = step(.55, .72, at(N[3], x * 2, 70)) * step(.3, .7, at(N[1], x, y >> 1)); return [mixc(c, [20, 18, 17], run * .6), h, g + run * .4]; }, 3.4);
  put(27, stone(upper, [[98, 90, 82], [74, 68, 64]], [32, 28, 26], .8), 3);
  wandbilder(put, { S, mauer, soil, dirt, mixc, step, at, N, rnd, erste: ERSTES_BILD });
  return { size: S, data: out, relief: rel };
}

// Symbole für die Werkzeugleiste, 12 x 12 Pixel
const PAL = { k: '#120f13', g: '#e0a83a', G: '#8a5f1c', s: '#b9b4bd', S: '#6f6a78', b: '#8a5a34', B: '#54351f', r: '#c8402c', R: '#7a1f18', w: '#efe6d2', e: '#7a9a4e', E: '#4a6030', p: '#7a4aa0', P: '#4a2c66', o: '#f08a30', c: '#4fc4c0', l: '#c3d48e' };
const ICONS = {
  hand: ['............', '...w.w......', '..ww.w.w....', '..ww.w.w.w..', '..ww.w.w.w..', '..wwwwwwww..', 'w.wwwwwwww..', 'wwwwwwwwww..', '.wwwwwwwww..', '..wwwwwww...', '...wwwww....', '...rrrrr....'],
  graben: ['...ssssss...', '.sssSSSsss..', 'ssS..bb.Sss.', 'sS...bb..Ss.', 's....bb...s.', '.....bB.....', '.....bB.....', '.....bB.....', '.....bB.....', '.....bB.....', '.....bB.....', '.....BB.....'],
  fuellen: ['.........bb.', '........bB..', '.......bB...', '......bB....', '..ss.bB.....', '.ssssB......', '.sSSss......', '..sSSs......', '...ss..b....', '.....bbbb...', '..bbbbBbbbb.', 'bbbBbbbbbBbb'],
  schatz: ['............', '.BBBBBBBBBB.', 'BbbbbbbbbbbB', 'BbBBBBBBBBbB', 'BBBBBggBBBBB', 'BgggggggggGB', 'BbbbbkgbbbbB', 'BbbbbggbbbbB', 'BbbbbbbbbbbB', 'BbbbbbbbbbbB', 'BBBBBBBBBBBB', '............'],
  schlaf: ['............', '......wwww..', '.........w..', '........w...', '.......wwww.', '............', '.www........', '.wwwbbbbbbb.', 'BwwwbbbbbbbB', 'BBBBBBBBBBBB', 'B..........B', '............'],
  pilz: ['....rrrr....', '..rrwrrrrr..', '.rrrrrrwwrr.', 'rrwwrrrwwrrr', 'rrwwrrrrrrwr', 'RRRRRRRRRRRR', '...wwwwww...', '....wwww....', '....wwww....', '....wwww....', '..EewwwweE..', '.EeEeeeeEeE.'],
  drill: ['............', '....rrrr....', '..rrwwwwrr..', '..rwwrrwwr..', '.rwwrwwrwwr.', '.rwrwkkwrwr.', '.rwrwkkwrwr.', '.rwwrwwrwwr.', '..rwwrrwwr..', '..rrwwwwrr..', '....rrrr....', '...B....B...'],
  buch: ['............', 'PP........PP', 'PpwwwPPwwwpP', 'PpwSwwwwSwpP', 'PpwwwPPwwwpP', 'PpwSSwwSSwpP', 'PpwwwPPwwwpP', 'PpwSwwwwSwpP', 'PpwwwPPwwwpP', 'PPPPPwwPPPPP', '.....PP.....', '............'],
  kerker: ['ssssssssssss', 'SSSSSSSSSSSS', '.s.s.ss.s.s.', '.s.s.ss.s.s.', '.s.swwwws.s.', '.s.wkwwkw.s.', '.s.wwwwww.s.', '.s.swkkws.s.', '.s.s.ss.s.s.', '.s.s.ss.s.s.', 'ssssssssssss', 'SSSSSSSSSSSS'],
  fleisch: ['............', '.ssssssss...', '.sSSSSSSss..', '.sSSSSSSSs..', '.sSSSSSSSs..', '.sSSSSSSSs..', '.wwwwwwwbs..', '.r..r..rbb..', '....r....bb.', '.r......rrbb', '..r......rrb', '............'],
  hantel: ['............', '.kk......kk.', '.SS......SS.', 'kSS......SSk', 'sSS......SSs', 'sSSssssssSSs', 'sSSsssssSSSs', 'sSS......SSs', 'kSS......SSk', '.SS......SS.', '.kk......kk.', '............'],
  werkstatt: ['............', '............', 'SssssssssSS.', '.SsssssssS..', '...SsssS....', '....SsS.....', '....SsS.....', '...SsssS....', '..SSSSSSS...', '..o......o..', '...o..o.....', '............'],
  falle1: ['............', '.....s......', '.s...s...s..', '.s...s...s..', 'sss.sss.sss.', 'sSs.sSs.sSs.', 'sSs.sSs.sSs.', 'SSSSSSSSSSSS', 'BBBBBBBBBBBB', 'BbbbbbbbbbbB', 'BBBBBBBBBBBB', '............'],
  falle2: ['.....r......', '.....rr.....', '...r.rr.....', '...rrror.r..', '..rrooorrr..', '..rroggorr..', '..roggggor..', '...oggggo...', 'SSSSSSSSSSSS', 'S.S.S.S.S.S.', 'SSSSSSSSSSSS', '............'],
  falle3: ['............', '....eee.....', '...eeeee....', '...eeeee.e..', '..eeeeeeeee.', '.eewweeeeeee', '.eewweeeeeee', 'eeeeeeeeeeee', 'EeeeeeeeeeeE', '.EEEEeeEEEE.', '....EEEE....', '............'],
  falle4: ['.SSSSSSSSSS.', '.SBbBbbBbBS.', '.SBbBbbBbBS.', '.SssssssssS.', '.SBbBbbBbBS.', '.SBbBbbgbBS.', '.SBbBbbgbBS.', '.SBbBbbBbBS.', '.SssssssssS.', '.SBbBbbBbBS.', '.SBbBbbBbBS.', '.SSSSSSSSSS.'],
  falle5: ['.kkkkkkkkkk.', '.kSsSssSsSk.', '.ksSssssSsk.', '.kSSSSSSSSk.', '.kSsssssgSk.', '.kSsssssgSk.', '.kSssssssSk.', '.kSSSSSSSSk.', '.ksSssssSsk.', '.kSsSssSsSk.', '.kSsssssSSk.', '.kkkkkkkkkk.'],
  falle6: ['.w.......w..', '.ww.....ww..', '..wbbbbbw...', '..bBBBBBb...', '.bBgBBgBBb..', '.bBBBBBBBbrr', '..bwbwbrrooo', '..bbbbrroggg', '..bwbwbrrooo', '...bbbb..rr.', '...SSSS.....', '..SSSSSS....'],
  falle7: ['.....c......', '..c..c..c...', '...c.c.c....', '....ccc.....', '.ccccwcccc..', '....ccc.....', '...c.c.c....', '..c..c..c...', '.....c......', 'SSSSSSSSSSSS', 'SccccccccccS', 'SSSSSSSSSSSS'],
  falle8: ['.....ss.....', '....sccs....', '.c..scssc...', '..c..ss..c..', '.c..bbbb..c.', '..c..ss..c..', '....bbbb....', '.....ss.....', '...bbbbbb...', '.....ss.....', '...SSSSSS...', '..SSSSSSSS..'],
  falle10: ['............', '............', '..b......b..', '.bb.bb.bb.b.', '.bB.bB.bB.b.', 'bbbbbbbbbbbb', '.bB.bB.bB.b.', '.bB.bB.bB.b.', 'bbbbbbbbbbbb', '.bB.bB.bB.b.', '.BB.BB.BB.B.', '............'],
  falle11: ['............', '..s..s..s...', '.sSssSssSs..', '..S..S..S...', 'ssssssssssss', 'SSSSSSSSSSSS', '..S..S..S...', '..S..S..S...', 'ssssssssssss', 'SSSSSSSSSSSS', '.kk.kk.kk...', '............'],
  falle9: ['............', '.....r......', '....g.......', '..kkkkkkkk..', '.kSkkgkkgkkk', '.kkSkgkkgk.k', '.kkkkgkkgkkk', '..kkkkkkkk..', '...BBB.BB...', '..BbbB......', '..BbbB.kk...', '...BB..kk...'],
  fallen: ['.r...ss.....', '.rr.sccs.c..', 'rrgr.ss.c...', 'rggr.ss..c..', '.......... .', '.s..s.kkkkk.', 'sss.sskkkkkk', 'SSSSSSkkkkk.', '......BB.B..', 'SBbBbBSBkk..', 'SBbBgBS..kk.', 'SBbBbBS.....'],
  beute: ['..........ss', '.........sSs', '........sSs.', '.......sSs..', '......sSs...', '.g...sSs....', '.gg.sSs.....', '..ggSs......', '..bggg......', '.bb.ggg.....', 'bb....gg....', 'b...........'],
  schmiede: ['....oo......', '...oooo.....', '...orro.....', '..SSSSSS....', '............', 'SssssssssSS.', '.SsssssssS..', '...SsssS....', '....SsS.....', '...SsssS....', '..SSSSSSS...', '............'],
  waffen: ['............', '.s..s..RRRR.', '.s..s.RrwrR.', '.s..s.RwwwR.', '.s..s.RrwrR.', '.s..s.RrwrR.', '.s..s..RrR..', 'gggggg..R...', '.b..b.......', 'BBBBBBBBBBBB', 'bBbbbbbbbbBb', '............'],
  speise: ['............', 'BBBBBBBBBBBB', '..S.....S...', '..r.....r...', '.rrr...rrr..', '.rRr...rRr..', '.rrr...rrr..', '..w.....w...', 'BBBBBBBBBBBB', '.rr..rr..rr.', '.ww..ww..ww.', 'BBBBBBBBBBBB'],
  kraut: ['...eeee.....', '..eeeeeee...', '.eeEeeeeeee.', 'eeeeeeEeeeee', 'eeEeeeeeeEee', 'EeeeeEeeeeeE', '.EEeeeeEeEE.', '...EllllE...', '....llll....', '....llll....', '...lllll....', '............'],
  leine: ['BBBBBBBBBBBB', 'BssssssssssB', 'B..b..b..b.B', 'B..e..e..e.B', 'B.eEeeEeeEeB', 'B.eeeEeeeeEB', 'B.EeEeeEeEeB', 'B..E..E..E.B', 'B..e..e..e.B', 'B..........B', 'B..........B', 'BB........BB'],
  krug: ['............', '.wwwwwww....', 'wwwwwwwww...', 'bwwbbwwbbbb.', 'bgbgbgbgb.b.', 'bgbgbgbgb.b.', 'bgbgbgbgb.b.', 'bgbgbgbgb.b.', 'bgbgbgbgbbb.', 'bgbgbgbgb...', 'BBBBBBBBB...', '............'],
  kolben: ['....ssss....', '.....ww.....', '.....ww.....', '....swws....', '....w..w....', '...w.ee.w...', '..w.eeee.w..', '..weceeeew..', '.weeeeceeew.', '.wEeeeeeeEw.', '..wEEEEEEw..', '...ssssss...'],
  folter: ['............', '.BBBBBBBBBB.', '..R......R..', '..r......r..', '.bbbbbbbbbb.', '.bwwbbbbSSb.', '.bwwwwwwSSb.', '.bwwbbbbSSb.', '.bbbbbbbbbb.', '.rB.....rB..', '.RB......B..', '.R..........'],
  banner: ['....ww......', '...wkkw.....', '....ww......', '.BBBBBBBBB..', '..rrrrrrr...', '..rrwwwrr...', '..rrwkwrr...', '..rrrwrrr...', '..rrrrrrr...', '..rr.r.rr...', '..r..B..r...', '....BBB.....'],
  verkauf: ['....GGGG....', '..GGggggGG..', '.GggGkkGggG.', '.GgGkggkGgG.', 'GggkggggGggG', 'GgkkkkggGggG', 'GggkgggggggG', 'GgkkkkggGggG', '.GgkggggkgG.', '.GggkkkkggG.', '..GGggggGG..', '....GGGG....'],
  wuehler: ['............', '...bbbbbb...', '..bBBBBBBb..', '..bggBBggb..', '..bgkBBkgb..', '..bbbwwbbb..', '...bwrrwb...', '...bbwwbb...', '..bbbbbbbb..', '.bb.bbbb.bb.', '.w..bbbb..w.', '....B..B....'],
  ego: ['............', '...ssssss...', '.sswwwwwwss.', 'sswwRRRRwwss', 'swwRrkkrRwws', 'swwRrkkrRwws', 'sswwRRRRwwss', '.sswwwwwwss.', '...ssssss...', '............', '............', '............'],
  frage: ['...gggggg...', '..gGGGGGGg..', '.gGGkkkkGGg.', '.gGk....kGg.', '..k....kGGg.', '......kGGg..', '.....kGGg...', '.....gGg....', '.....kkk....', '............', '.....gGg....', '.....kkk....'],
  kompost: ['............', '....e..e....', '.....ee.....', '...l.ee.l...', '....eeee....', '..BBBBBBBB..', '.BbBBbBBbBB.', 'BBbwBBBbBBBB', 'BbBBBbwBBbBb', 'BBbBBBBBbBBB', 'bBbBbBbBbBbB', 'BBBBBBBBBBBB'],
  herz: ['............', '..rr....rr..', '.rrrr..rrrr.', 'rrwrrrrrrrrr', 'rwrrrrrrrrrr', 'rrrrrrrrrrrr', '.rrrrrrrrrR.', '..rrrrrrrR..', '...rrrrrR...', '....rrrR....', '.....rR.....', '............'],
  kreatur: ['..R......R..', '.RR......RR.', '.RReeeeeeRR.', '..eeeeeeee..', '..ekgeegke..', '..eeeeeeee..', '..eEkkkkEe..', '...ewkkwe...', '....eeee....', '..eeEeeEee..', '.ee.eeee.ee.', '....E..E....'],
  nest: ['............', '............', '..wwww......', '.wwwwwb.....', '.bwwwbbbbbb.', 'bbbbbbbbbbbb', 'bBbBbbBbBbBb', 'BbBbBBbBbBbB', '.BBBBBBBBBB.', '............', '............', '............'],
  teile: ['....s..s....', '..s.ssss.s..', '..ssssssss..', '..sssSSsss..', 'sssS....Ssss', '.ssS....Sss.', '.ssS....Sss.', 'sssS....Ssss', '..sssSSsss..', '..ssssssss..', '..s.ssss.s..', '....s..s....'],
  hilfe2: ['............', '.wwwwwwwwww.', '.wwwwrrwwww.', '.wwwwrrwwww.', '.wwwwrrwwww.', '.wrrrrrrrrw.', '.wrrrrrrrrw.', '.wwwwrrwwww.', '.wwwwrrwwww.', '.wwwwrrwwww.', '.wwwwwwwwww.', '............'],
  pause: ['............', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '............'],
  tempo1: ['............', '...ww.......', '...wwww.....', '...wwwwww...', '...wwwwwww..', '...wwwwwwww.', '...wwwwwwww.', '...wwwwwww..', '...wwwwww...', '...wwww.....', '...ww.......', '............'],
  tempo2: ['............', '.w....w.....', '.ww...ww....', '.www..www...', '.wwww.wwww..', '.wwwwwwwwww.', '.wwwwwwwwww.', '.wwww.wwww..', '.www..www...', '.ww...ww....', '.w....w.....', '............'],
  tempo4: ['............', 'w...w...w...', 'ww..ww..ww..', 'www.www.www.', 'wwwwwwwwwwww', 'wwwwwwwwwwww', 'wwwwwwwwwwww', 'wwwwwwwwwwww', 'www.www.www.', 'ww..ww..ww..', 'w...w...w...', '............'],
  statistik: ['............', '.........gg.', '.........gg.', '.........gg.', '.....ss..gg.', '.....ss..gg.', '.....ss..gg.', '.rr..ss..gg.', '.rr..ss..gg.', '.rr..ss..gg.', 'SSSSSSSSSSSS', '............'],
  menue: ['............', 'ssssssssssss', 'SSSSSSSSSSSS', '............', '............', 'ssssssssssss', 'SSSSSSSSSSSS', '............', '............', 'ssssssssssss', 'SSSSSSSSSSSS', '............'],
  gold: ['............', '............', '.....gg.....', '....gGGg....', '.....gg.....', '..gg....gg..', '.gGGg..gGGg.', '..gg.gg.gg..', '.gg.gGGg.gg.', 'gGGg.gg.gGGg', '.gg..gg..gg.', '............'],
};
export function icon(name, px = 28) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 12; c.className = 'icon'; c.style.width = c.style.height = px + 'px';
  ICONS[name].forEach((row, j) => [...row].forEach((k, i) => { if (PAL[k]) { x.fillStyle = PAL[k]; x.fillRect(i, j, 1, 1); } }));
  return c;
}

/** Kleines umgedrehtes Kreuz. Der Schnittpunkt der Balken trägt ein x und ist der Punkt, auf den es ankommt. */
const KREUZ = 13;
function kreuzchen(x) {
  const strich = (f, d) => { x.fillStyle = f; x.fillRect(KREUZ - 1 - d, KREUZ - 9 - d, 3 + 2 * d, 15 + 2 * d); x.fillRect(KREUZ - 5 - d, KREUZ - 1 - d, 11 + 2 * d, 3 + 2 * d); };
  strich('rgba(12,8,10,.85)', 1); strich('#d9c9a4', 0);
  x.fillStyle = '#8c1d18'; for (const d of [-1, 0, 1]) { x.fillRect(KREUZ + d, KREUZ + d, 1, 1); x.fillRect(KREUZ + d, KREUZ - d, 1, 1); }
}
/** Mauszeiger: das Kreuz, daneben klein das Werkzeug */
export function zeiger(name) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return 'crosshair';
  c.width = c.height = 44; x.imageSmoothingEnabled = false;
  if (name) { const s = icon(name); x.filter = 'brightness(0)'; for (const [a, b] of [[18, 19], [20, 19], [19, 18], [19, 20]]) x.drawImage(s, a, b, 24, 24); x.filter = 'none'; x.drawImage(s, 19, 19, 24, 24); }
  kreuzchen(x);
  return `url(${c.toDataURL()}) ${KREUZ} ${KREUZ}, crosshair`;
}
