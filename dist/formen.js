// Baukasten für alle Modelle: Glieder, Klumpen, Schalen, Lappen. Maße in Körperhöhen, Blickrichtung +z, Waffenhand bei -x.
// Teile: 0 Rumpf, 1 Bein der Schildseite, 2 Bein der Waffenseite, 3 Waffenarm, 4 Flamme, 5 Schildarm, 6 Waffe, 7 Flügel
// Stoffe, für den Glanz im Shader: 0 stumpf, 1 Metall, 2 Tuch, 3 Leder, 4 Haut, 5 Knochen, 6 Haar, 7 Lack
const M = { MATT: 0, METALL: 1, TUCH: 2, LEDER: 3, HAUT: 4, BEIN: 5, HAAR: 6, LACK: 7 };
const { MATT, METALL, TUCH, LEDER, HAUT, BEIN, HAAR, LACK } = M;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dreh = ([x, y, z], [a, b, c]) => {
  let s = Math.sin(a), k = Math.cos(a); [y, z] = [y * k - z * s, y * s + z * k];
  s = Math.sin(b); k = Math.cos(b); [x, z] = [x * k + z * s, -x * s + z * k];
  s = Math.sin(c); k = Math.cos(c); return [x * k - y * s, x * s + y * k, z];
};

/** Ein Körper: Liste von Vierecken aus Ecken [x, y, z, nx, ny, nz, r, g, b, u, v, halb u, halb v, Lockerheit?] */
const koerper = (q, t, m) => ({ q, t, m });
function viereck(out, p, n, c, e) {
  // Umlaufsinn nach der Normalen richten
  const g = cross(sub(p[1], p[0]), sub(p[2], p[0])), h = cross(sub(p[2], p[0]), sub(p[3], p[0])), s = dot(add(g, h), add(add(n[0], n[1]), add(n[2], n[3])));
  const o = s >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
  out.push(o.map(i => [...p[i], ...n[i], ...c[i], ...e[i]]));
}
/** Schlauch durch Ringe [Mitte, u, v, Farbe?]: rundum weiche Normalen, Enden geschlossen */
function schlauch(ringe, seiten, c, t, m) {
  const out = [], k = ringe.length, pt = (r, i) => { const a = (i + .5) / seiten * 6.28319, s = Math.sin(a), q = Math.cos(a); return add(add(r[0], r[1], q), r[2], s); };
  const pts = ringe.map(r => Array.from({ length: seiten }, (_, i) => pt(r, i)));
  const ns = pts.map((l, a) => l.map((p, i) => {
    const w = sub(l[(i + 1) % seiten], l[(i + seiten - 1) % seiten]), h = sub(pts[Math.min(k - 1, a + 1)][i], pts[Math.max(0, a - 1)][i]), r = sub(p, ringe[a][0]);
    let n = norm(cross(w, h)); if (dot(n, r) < 0) n = n.map(v => -v);
    return Math.hypot(...w) < 1e-6 ? norm(r) : n;
  }));
  const fern = [0, 0, 9, 9];
  for (let a = 0; a + 1 < k; a++) for (let i = 0; i < seiten; i++) {
    const j = (i + 1) % seiten, c0 = ringe[a][3] ?? c, c1 = ringe[a + 1][3] ?? c;
    viereck(out, [pts[a][i], pts[a][j], pts[a + 1][j], pts[a + 1][i]], [ns[a][i], ns[a][j], ns[a + 1][j], ns[a + 1][i]], [c0, c0, c1, c1], [fern, fern, fern, fern]);
  }
  for (const [a, b] of [[0, 1], [k - 1, k - 2]]) {
    const r = ringe[a], n = norm(sub(r[0], ringe[b][0])), f = r[3] ?? c;
    if (Math.max(Math.hypot(...r[1]), Math.hypot(...r[2])) < .004) continue;
    for (let i = 1; i + 1 < seiten; i += 2) { const l = pts[a], p = [l[0], l[i], l[i + 1], l[(i + 2) % seiten]]; viereck(out, p, [n, n, n, n], [f, f, f, f], [fern, fern, fern, fern]); }
  }
  return koerper(out, t, m);
}
/** Senkrechter Körper: Ringe [y, Halbbreite, Halbtiefe, z = 0, x = 0, Farbe?] */
const rund = (l, c, t = 0, m = TUCH, s = 8) => schlauch(l.map(([y, a, b, z = 0, x = 0, f]) => [[x, y, z], [a, 0, 0], [0, 0, b], f]), s, c, t, m);
/** Glied entlang von Punkten [x, y, z, r, r2 = r] */
function glied(l, c, t = 0, m = TUCH, s = 6) {
  const p = l.map(q => q.slice(0, 3));
  return schlauch(l.map((q, i) => {
    const d = norm(sub(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)])), h = Math.abs(d[0]) > .9 ? [0, 1, 0] : [1, 0, 0], v = norm(cross(d, h)), u = norm(cross(v, d));
    return [p[i], u.map(k => k * q[3]), v.map(k => k * (q[4] ?? q[3])), q[5]];
  }), s, c, t, m);
}
/** Quader mit scharfen Kanten: oben verjüngt (sx, sz), gedreht um die eigene Mitte */
function block(x, y, z, w, h, d, c, t = 0, m = METALL, { o = [1, 1], r = [0, 0, 0] } = {}) {
  const out = [], P = (i, j, k) => { const a = j > 0 ? o : [1, 1]; return add([x, y, z], dreh([i * w / 2 * a[0], j * h / 2, k * d / 2 * a[1]], r)); };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, g = [w, h, d], p = [], e = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = s; q[u] = i; q[v] = j; p.push(P(...q)); e.push([i * g[u] / 2, j * g[v] / 2, g[u] / 2, g[v] / 2]); }
    let n = norm(cross(sub(p[1], p[0]), sub(p[3], p[0]))); const mid = p.reduce((a, b) => add(a, b, .25), [0, 0, 0]);
    if (dot(n, sub(mid, [x, y, z])) < 0) n = n.map(q => -q);
    viereck(out, p, [n, n, n, n], [c, c, c, c], e);
  }
  return koerper(out, t, m);
}
/** Kugelige Form: Mitte, Halbachsen */
const ball = (x, y, z, a, b, d, c, t = 0, m = HAUT, s = 6) => rund([-.98, -.6, 0, .6, .98].map(h => [y + h * b, a * Math.sqrt(1 - h * h * .98), d * Math.sqrt(1 - h * h * .98), z, x]), c, t, m, s);
/** Alles um einen Punkt neigen und verschieben */
const neige = (l, [px, py, pz], r, [vx, vy, vz] = [0, 0, 0]) => l.map(k => ({ ...k, q: k.q.map(f => f.map(e => {
  const p = dreh([e[0] - px, e[1] - py, e[2] - pz], r), n = dreh(e.slice(3, 6), r); return [p[0] + px + vx, p[1] + py + vy, p[2] + pz + vz, ...n, ...e.slice(6)]; })) }));
const groesser = (l, k, [px, py, pz] = [0, 0, 0]) => l.map(b => ({ ...b, q: b.q.map(f => f.map(e => [px + (e[0] - px) * k, py + (e[1] - py) * k, pz + (e[2] - pz) * k, ...e.slice(3, 9), ...e.slice(9, 13).map(v => v * k), ...e.slice(13)])) }));
const spiegel = l => l.map(b => ({ ...b, t: b.t === 3 ? 5 : b.t === 5 ? 3 : b.t === 1 ? 2 : b.t === 2 ? 1 : b.t, q: b.q.map(f => [0, 3, 2, 1].map(i => [-f[i][0], ...f[i].slice(1, 3), -f[i][3], ...f[i].slice(4)])) }));
const beide = f => [...f(-1), ...f(1)];
const dunkler = (c, k = .6) => c.map(v => v * k);

// ---- Organisches ----
const mische = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), nutz = v => Math.max(0, Math.min(1, v));
const wuerfel = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const gitter = (x, y, z) => wuerfel(x * 1.37 + y * 57.3 + z * 113.9);
/** Weiches Rauschen -1 bis 1 */
const rausch = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), w = f => f * f * (3 - 2 * f), a = w(x - i), b = w(y - j), c = w(z - k), L = (p, q, f) => p + (q - p) * f;
  const e = (u, v) => L(gitter(i + u, j + v, k), gitter(i + u, j + v, k + 1), c); return L(L(e(0, 0), e(1, 0), a), L(e(0, 1), e(1, 1), a), b) * 2 - 1;
};
/** Stützpunkte weich verbinden. n Zwischenschritte. Eine Farbe steht an sechster Stelle */
const kurve = (l, n = 2) => {
  const len = Math.max(...l.map(p => p.filter(v => typeof v === 'number').length)), farbig = l.some(p => Array.isArray(p[5])), out = [];
  const voll = l.map(p => Array.from({ length: Math.max(len, farbig ? 5 : 0) }, (_, i) => typeof p[i] === 'number' ? p[i] : 0)), farbe = l.map(p => Array.isArray(p[5]) ? p[5] : null);
  for (let a = 0; a + 1 < l.length; a++) for (let s = 0; s < n; s++) {
    const f = s / n, p0 = voll[Math.max(0, a - 1)], p1 = voll[a], p2 = voll[a + 1], p3 = voll[Math.min(l.length - 1, a + 2)], ff = f * f, q = f * ff;
    const p = p1.map((_, i) => .5 * (2 * p1[i] + (p2[i] - p0[i]) * f + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * ff + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * q));
    if (farbig) p[5] = farbe[a] && farbe[a + 1] ? mische(farbe[a], farbe[a + 1], f) : f < .5 ? farbe[a] ?? undefined : farbe[a + 1] ?? undefined;
    out.push(p);
  }
  const p = [...voll.at(-1)]; if (farbig) p[5] = farbe.at(-1) ?? undefined; out.push(p); return out;
};
const rundW = (l, c, t = 0, m = HAUT, s = 10, n = 2) => rund(kurve(l, n).map(p => { p[1] = Math.max(p[1], .001); if (p[2] !== undefined) p[2] = Math.max(p[2], .001); return p; }), c, t, m, s);
const gliedW = (l, c, t = 0, m = HAUT, s = 7, n = 2) => { const q = l.map(p => typeof p[4] === 'number' ? p : [p[0], p[1], p[2], p[3], p[3], ...(Array.isArray(p[4]) ? [p[4]] : Array.isArray(p[5]) ? [p[5]] : [])]); return glied(kurve(q, n).map(p => { p[3] = Math.max(p[3], .0008); p[4] = Math.max(p[4], .0008); return p; }), c, t, m, s); };
/** Fläche fn(u, v) → [x, y, z, Farbe?] mit weichen Normalen. zwei: beidseitig, Rückseite dunkler. um: Vorderseite tauschen */
function flaeche(fn, nu, nv, c, t = 0, m = TUCH, { zwei = 0, lose, um, aussen } = {}) {
  const P = [], out = [], fern = [0, 0, 9, 9];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv, i, j));
  const at = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
  const N = P.map((_, k) => { const i = k % (nu + 1), j = k / (nu + 1) | 0; return norm(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))); });
  // Normalen nach außen: gewölbte Schalen richten sich nach ihrer Mitte, ebene Bahnen nach dem Aufrufer
  const mit = P.reduce((a, p) => add(a, p, 1 / P.length), [0, 0, 0]), mn = N.reduce((a, n) => add(a, n, 1 / N.length), [0, 0, 0]);
  if (um ?? (aussen ? mn[0] * mit[0] + mn[2] * mit[2] < 0 : Math.hypot(...mn) < .75 && N.reduce((a, n, i) => a + dot(n, norm(sub(P[i], mit))), 0) < 0)) for (const n of N) for (let k = 0; k < 3; k++) n[k] = -n[k];
  const e = lose ? (i, j) => [...fern, lose(i / nu, j / nv)] : () => fern;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], id = k.map(([a, b]) => b * (nu + 1) + a), p = id.map(q => P[q].slice(0, 3)), n = id.map(q => N[q]), f = id.map(q => P[q][3] ?? c), l = k.map(([a, b]) => e(a, b));
    viereck(out, p, n, f, l);
    if (zwei) viereck(out, p.map((q, z) => add(q, n[z], -.0025)), n.map(q => q.map(v => -v)), f.map(q => dunkler(q, zwei === 1 ? .5 : zwei)), l);
  }
  return koerper(out, t, m);
}
/**
 * Klumpen: verbeulte Kugel. m Mitte, r Halbachsen, beulen [Richtung x, y, z, Höhe, Schärfe, Farbe?].
 * Negative Höhen sind Gruben und werden dunkler. Damit entstehen Schädel, Bäuche und Höcker aus einem Stück.
 */
const klumpen = (m, r, beulen, c, t = 0, mat = HAUT, nu = 14, nv = 9) => {
  const b = beulen.map(([x, y, z, h, s, f]) => [norm([x, y, z]), h, s, f]);
  return flaeche((u, v) => {
    const a = u * 6.28318, w = .02 + v * 3.1, d = [Math.sin(a) * Math.sin(w), Math.cos(w), Math.cos(a) * Math.sin(w)]; let k = 1, f = c;
    for (const [q, h, s, g] of b) { const e = Math.exp((dot(d, q) - 1) * s); k += h * e; if (g) f = mische(f, g, e); else if (h < 0) f = dunkler(f, Math.max(.25, 1 + h * e * 2.4)); }
    return [m[0] + d[0] * r[0] * k, m[1] + d[1] * r[1] * k, m[2] + d[2] * r[2] * k, f];
  }, nu, nv, c, t, mat);
};
/** Gewölbte Platte: Ausschnitt einer Kugelschale mit Dicke nach innen. kerb(u) kürzt den unteren Rand: Scharten und Brüche */
const schale = (m, r, [u0, u1], [v0, v1], c, t = 0, { mat = METALL, n = [7, 3], kerb = () => 0, rand = 1.3, r3 = [0, 0, 0], lose } = {}) => flaeche((u, v, i) => {
  const a = u0 + (u1 - u0) * u, w = v0 + (v1 - v0) * v * (1 - kerb(u, i)), p = dreh([Math.sin(a) * Math.sin(w) * r[0], Math.cos(w) * r[1], Math.cos(a) * Math.sin(w) * r[2]], r3);
  return [...add(m, p), dunkler(c, v > .99 ? rand : .8 + .25 * v)];
}, ...n, c, t, mat, { zwei: .4, lose });
/** Alle Punkte eines Körpers zusammenhängend verbeulen und Farbe fleckig machen, Normalen neu rechnen */
const knorrig = (l, amp, freq = 9, saat = 1, fleck = .22) => l.map(b => {
  const key = p => p.slice(0, 3).map(v => Math.round(v * 8000)).join(), weg = p => [0, 17, 41].map(o => rausch(p[0] * freq + saat + o, p[1] * freq + o * .7, p[2] * freq - saat)), glatt = b.q[0]?.[0][11] === 9;
  const q = b.q.map(f => f.map(e => { const w = weg(e), k = 1 + fleck * rausch(e[0] * freq * 1.7 + 5, e[1] * freq * 1.7, e[2] * freq * 1.7 + saat); return [e[0] + w[0] * amp, e[1] + w[1] * amp, e[2] + w[2] * amp, ...e.slice(3, 6), ...(Math.max(e[6], e[7], e[8]) > 1 ? e.slice(6, 9) : e.slice(6, 9).map(v => v * k)), ...e.slice(9)]; }));
  const fn = q.map((f, i) => { let n = add(cross(sub(f[1], f[0]), sub(f[2], f[0])), cross(sub(f[2], f[0]), sub(f[3], f[0]))); return dot(n, b.q[i][0].slice(3, 6)) < 0 ? n.map(v => -v) : n; });
  if (!glatt) return { ...b, q: q.map((f, i) => { const n = norm(fn[i]); return f.map(e => [...e.slice(0, 3), ...n, ...e.slice(6)]); }) };
  const sam = new Map(); q.forEach((f, i) => f.forEach(e => { const k = key(e); (sam.get(k) ?? sam.set(k, []).get(k)).push([norm(fn[i]), Math.hypot(...fn[i])]); }));
  return { ...b, q: q.map(f => f.map(e => { let n = [0, 0, 0]; const alt = e.slice(3, 6); for (const [m, g] of sam.get(key(e))) if (dot(m, alt) > .3) n = add(n, m, g); return [...e.slice(0, 3), ...(Math.hypot(...n) > 1e-9 ? norm(n) : alt), ...e.slice(6)]; })) };
});
/** Lockerheit je Punkt, 0 fest bis 1 hängt frei: schwingt im Shader nach */
const locker = (l, fn) => l.map(b => ({ ...b, q: b.q.map(f => f.map(e => [...e.slice(0, 13), nutz(typeof fn === 'number' ? fn : fn(e))])) }));
const teil = (l, t) => l.map(b => ({ ...b, t })), stoff = (l, m) => l.map(b => ({ ...b, m }));
/** Zerrissener Lappen von der Kante a-b bis zur Spitze z, wird nach unten schmaler und locker */
const lappen = (a, b, z, c, t = 0, m = TUCH, s = 1, n = 4) => flaeche((u, v) => {
  const mitte = mische(a, b, .5), w = (1 - v * .72) * (1 + .3 * rausch(v * 5 + s, s * 3.1, 0)), k = mische(mitte, z, v), q = add(k, sub(b, a), (u - .5) * w), y = v === 1 ? (u - .5) * .3 * Math.hypot(...sub(b, a)) * (s % 2 ? 1 : -1) : 0;
  return [q[0] + .012 * Math.sin(v * 5 + s), q[1] + y, q[2] + .012 * Math.cos(v * 4 + s * 2), dunkler(c, (1.05 - .5 * v) * (.9 + .2 * (u > .4 && u < .6)))];
}, 2, n, c, t, m, { zwei: 1, lose: (u, v) => v });
/** Umhang mit tiefen Falten, Rissen und ausgefranstem Saum. schief: 0 beidseitig, ±1 hängt nur über einer Schulter */
const mantel = (c, { y0 = .06, w = .15, b = 1, schief = 0, saat = 1, riss = .16, n = 16, t = 0, auf = .825, bogen = 1.45 } = {}) => {
  const ende = Array.from({ length: n + 1 }, (_, i) => y0 + riss * Math.pow(wuerfel(i * 3.7 + saat), 2.2) + (i % 2 ? .02 : 0));
  return flaeche((u, v, i) => {
    const a = (u * 2 - 1) * bogen + schief * .5, y = auf + (ende[i] - auf) * v, weit = [[0, .078 * b, .055], [.06, .128 * b, .092], [.3, .13 * b, .118], [.62, w, .14], [1, w * 1.18, .185]];
    let k = 0; while (k < 3 && v > weit[k + 1][0]) k++; const f = nutz((v - weit[k][0]) / (weit[k + 1][0] - weit[k][0])), [, rx, rz] = mische(weit[k], weit[k + 1], f);
    const falte = 1 + (.09 * Math.cos(u * 6.2832 * 4 + saat) + .05 * Math.sin(u * 21 + saat * 2)) * nutz(v * 1.4), s = schief ? 1 - .5 * nutz(schief * (u * 2 - 1)) * nutz(1 - v) : 1;
    return [Math.sin(a) * rx * falte, y * s + (1 - s) * y, -Math.cos(a) * rz * falte + .012, dunkler(c, (.42 + .62 * nutz(.5 + (falte - 1) * 4.5)) * (1 - .45 * v) * (.85 + .3 * wuerfel(i + saat * 7)))];
  }, n, 7, c, t, TUCH, { zwei: .45, lose: (u, v) => Math.pow(v, 1.4) });
};
/** Narbe mit Stichen entlang von zwei Punkten auf der Haut */
const narbe = (a, b, c = [.34, .13, .11], t = 0, n = 4, r = .005) => { const d = norm(sub(b, a)), q = norm(cross(d, [0, 0, 1])); return [gliedW([[...a, r * .3], [...add(mische(a, b, .5), q, r), r], [...b, r * .3]], c, t, HAUT, 4, 1), ...Array.from({ length: n }, (_, i) => { const p = mische(a, b, (i + .7) / (n + .4)); return glied([[...add(p, q, -r * 2.6), r * .4], [...add(add(p, q, r * 2.4), [0, 0, .002]), r * .4]], [.05, .04, .04], t, MATT, 3); })]; };
const niete = (x, y, z, r = .008, c = [.36, .33, .3], t = 0) => ball(x, y, z, r, r, r, c, t, METALL, 4);
/** Aufgenieteter Flicken: krummes Blech mit vier Nieten, r dreht ihn */
const flicken = (x, y, z, w, h, r, c, t = 0) => [block(x, y, z, w, h, .012, c, t, METALL, { r, o: [.86, 1] }), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = add([x, y, z], dreh([i * w * .36, j * h * .36, .008], r)); return ball(...p, .007, .007, .005, dunkler(c, 1.6), t, METALL, 4); })];
/** Kettenglieder entlang einer Linie, abwechselnd hochkant und quer */
const ketten = (l, r, c = [.22, .2, .2], t = 0, lose = 0) => { const out = []; let rest = 0; for (let i = 0; i + 1 < l.length; i++) { const d = sub(l[i + 1], l[i]), len = Math.hypot(...d), u = norm(d), h = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], v = norm(cross(u, h)), w = cross(v, u); for (; rest < len; rest += r * 2.7) { const p = add(l[i], u, rest), q = out.length % 2 ? v : w, z = out.length % 2 ? w : v;
  out.push(schlauch(Array.from({ length: 7 }, (_, k) => { const a = k / 6 * 6.2832, e = add(u.map(x => x * Math.cos(a) * 1.7), q, Math.sin(a)); return [add(p, e, r), norm(e).map(x => x * r * .32), z.map(x => x * r * .32)]; }), 3, dunkler(c, .8 + .5 * wuerfel(out.length)), t, METALL)); } rest -= len; } return lose ? locker(out, lose) : out; };
/** Hand mit Fingern. p Handgelenk, d Richtung der Finger, h Handrücken, k Größe, kralle Länge der Nägel, faust 0 offen bis 1 geschlossen */
const pranke = (p, d, h, k, c, t, { kralle = .5, faust = .3, finger = 4, m = HAUT, nagel = [.12, .1, .09], daumen = 1 } = {}) => {
  d = norm(d); const q = norm(cross(d, h)), n = cross(q, d), P = (a, b, e) => add(add(add(p, d, a * k), q, b * k), n, e * k), l = [gliedW([[...p, k * .34, k * .28], [...P(.45, 0, .02), k * .5, k * .3], [...P(.95, 0, 0), k * .44, k * .24]], c, t, m, 7, 1)];
  for (let i = 0; i < finger; i++) { const b = (i - (finger - 1) / 2) * (.92 / finger), w = 1 - .12 * Math.abs(i - 1.2), e = faust * 1.7, a1 = [.9, b, 0], a2 = [.9 + .5 * w * Math.cos(e * .6), b * 1.15, -.5 * w * Math.sin(e * .6)], a3 = [a2[0] + .45 * w * Math.cos(e * 1.5), b * 1.2, a2[2] - .45 * w * Math.sin(e * 1.5)], a4 = [a3[0] + (.15 + kralle) * Math.cos(e * 1.9 + .3), b * 1.2, a3[2] - (.15 + kralle) * Math.sin(e * 1.9 + .3)], r = .5 / finger;
    l.push(glied([[...P(...a1), k * r], [...P(...a2), k * r * 1.06], [...P(...a3), k * r * .7]], c, t, m, 5), glied([[...P(...a3), k * r * .72], [...P(...a4), k * .015]], nagel, t, BEIN, 4)); }
  if (daumen) l.push(glied([[...P(.3, daumen * .34, 0), k * .17], [...P(.62, daumen * .66, -.18), k * .15], [...P(.95, daumen * .56, -.4), k * .1]], c, t, m, 5), glied([[...P(.93, daumen * .56, -.39), k * .1], [...P(1.1 + kralle * .4, daumen * .44, -.55 - kralle * .2), k * .015]], nagel, t, BEIN, 4));
  return l;
};
/** Fuß mit Zehen auf dem Boden */
const tatze = (x, z, k, c, t, { zehen = 3, kralle = .3, m = HAUT, quer = 0, nagel = [.12, .1, .09] } = {}) => { const R = a => [x + Math.sin(a) * k, z + Math.cos(a) * k]; return [gliedW([[x - Math.sin(quer) * k * .4, k * .3, z - Math.cos(quer) * k * .4, k * .26, k * .28], [x, k * .3, z + k * .2, k * .36, k * .3], [x + Math.sin(quer) * k * .7, k * .2, z + Math.cos(quer) * k * .7, k * .4, k * .19]], c, t, m, 7, 1), ...Array.from({ length: zehen }, (_, i) => { const a = quer + (i - (zehen - 1) / 2) * .48, [u, v] = R(a), g = a; return [glied([[x + (u - x) * .62, k * .2, z + (v - z) * .62, k * .17], [u, k * .17, v, k * .16], [x + (u - x) * 1.22, k * .11, z + (v - z) * 1.22, k * .1]], c, t, m, 5), glied([[x + (u - x) * 1.18, k * .13, z + (v - z) * 1.18, k * .09], [x + (u - x) * (1.35 + kralle), k * .03, z + (v - z) * (1.35 + kralle), k * .01]], nagel, t, BEIN, 4)]; }).flat()]; };
/** Horn entlang einer Kurve mit Ringen. bruch: endet stumpf und hell */
const gehoern = (l, c, t = 0, { bruch, s = 6, n = 3 } = {}) => { const q = kurve(l.map(p => [p[0], p[1], p[2], p[3], p[3]]), n); return [glied(q.map((p, i) => [p[0], p[1], p[2], Math.max(.001, p[3] * (i % 2 ? .9 : 1.08)), Math.max(.001, p[3] * (i % 2 ? .9 : 1.08)), dunkler(c, .6 + .7 * i / q.length)]), c, t, BEIN, s), ...(bruch ? [klumpen(q.at(-1).slice(0, 3), [q.at(-1)[3] * .95, q.at(-1)[3] * .7, q.at(-1)[3] * .95], [[.6, .6, 0, .5, 6], [-.5, .5, .5, -.4, 5]], bruch, t, BEIN, 6, 4)] : [])]; };
/** Feder: gewölbtes Blatt mit Kiel von p in Richtung d, h zeigt nach außen */
const feder = (p, d, h, len, w, c, t = 7, bieg = .15) => { d = norm(d); const q = norm(cross(d, h)), n = cross(q, d); return flaeche((u, v) => { const s = u * 2 - 1, b = w * Math.pow(Math.sin(Math.min(1, .18 + v * .82) * 3.05), .6) * .5, e = add(add(add(p, d, v * len), q, s * b), n, -bieg * len * v * v - Math.abs(s) * w * .12); return [...e, dunkler(c, (Math.abs(s) < .1 ? 1.25 : .92) * (.72 + .4 * v))]; }, 2, 4, c, t, HAAR, { zwei: .6, lose: (u, v) => v * .35 }); };
/** Zahnrad in der Ebene quer zu x */
const zahnrad = (x, y, z, r, d, c, t = 0, n = 8) => [schlauch([[[x - d, y, z], [0, r * .8, 0], [0, 0, r * .8]], [[x + d, y, z], [0, r * .8, 0], [0, 0, r * .8]]], 9, c, t, METALL), ...Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return block(x, y + Math.cos(a) * r * .88, z + Math.sin(a) * r * .88, d * 1.8, r * .3, r * .3, c, t, METALL, { r: [a, 0, 0], o: [1, .6] }); }), schlauch([[[x - d * 1.5, y, z], [0, r * .25, 0], [0, 0, r * .25]], [[x + d * 1.5, y, z], [0, r * .25, 0], [0, 0, r * .25]]], 6, dunkler(c, 1.5), t, METALL)];
/** Schlagscharte und Riss auf Metall: dunkle Kerbe mit blanker Kante */
const scharte = (x, y, z, l, r, t = 0) => [block(x, y, z, l, .007, .004, NACHT, t, MATT, { r: [0, 0, r], o: [.3, 1] }), block(x + .002, y - .006, z - .001, l * .8, .004, .004, [.6, .58, .55], t, METALL, { r: [0, 0, r], o: [.3, 1] })];
const versetzt = (l, h) => l.map(b => ({ ...b, q: b.q.map(f => f.map(e => [e[0] + h[0], e[1] + h[1], e[2] + h[2], ...e.slice(3)])) }));

/** Schädel eines Menschen aus einem Stück: Brauen, Augenhöhlen, Nase, Wangen, Kiefer. y ist das Kinn */
const gesicht = (c = HAUTM, { y = .845, bart, haar, nase = 1, auge = [.05, .035, .03], alt = 0, breit = 1 } = {}) => [
  klumpen([0, y + .066, .002], [.045 * breit, .068, .054], [[0, -.02, 1, -.03, 16], [0, -.42, .9, .13 * nase, 60], [0, -.2, .98, .07 * nase, 60], ...[-1, 1].flatMap(s => [[s * .36, -.03, .92, -.16, 38], [s * .34, .2, .9, .07, 30], [s * .62, -.32, .7, .08, 16], [s, -.05, 0, .0, 8]]), [0, -.8, .75, .14, 14], [0, -.62, .8, -.05, 60, dunkler(c, .55)], [0, 1, -.3, .02, 4]], c, 0, HAUT, 16, 11),
  ...beide(s => [ball(s * .0185, y + .063, .043, .0085, .0065, .007, [.42, .4, .36], 0, MATT, 5), block(s * .0185, y + .063, .0505, .005, .006, .003, auge, 0, MATT), klumpen([s * .0455 * breit, y + .06, -.004], [.008, .018, .013], [[s, 0, .4, -.3, 6]], dunkler(c, .9), 0, HAUT, 6, 5)]),
  glied([[-.014, y + .028, .05, .0025], [0, y + .0265, .055, .0035], [.014, y + .028, .05, .0025]], dunkler(c, .55), 0, HAUT, 4),
  ...(alt ? [-1, 1].map(s => glied([[s * .014, y + .046, .053, .002], [s * .024, y + .026, .046, .001]], dunkler(c, .5), 0, HAUT, 3)) : []),
  ...(haar ? [klumpen([0, y + .082, -.008], [.051 * breit, .062, .058], [[0, -.75, 1, -.6, 3], [0, -.1, 1, -.22, 9], [.5, .7, .4, .08, 9], [-.6, .3, -.6, .1, 6]], haar, 0, HAAR, 10, 7)] : []),
  ...(bart ? [klumpen([0, y + .012, .034], [.04, .05, .026], [[0, -1, .4, .5, 6], [0, .7, .8, -.45, 8]], bart, 0, HAAR, 9, 6), ...[-1, 1].map(s => glied([[0, y + .034, .056, .006], [s * .018, y + .031, .052, .006], [s * .032, y + .016, .04, .002]], bart, 0, HAAR, 4))] : []),
];
/** Totenschädel aus einem Stück: Jochbögen, tiefe Höhlen, Zähne, Sprung */
const schaedel = (y = .845, glut = [1.5, .22, .08], c = KNOCHEN, { bruch = 1, kiefer = 1, grob } = {}) => grob ? [
  klumpen([0, y + .08, -.002], [.047, .057, .058], [...[-1, 1].flatMap(s => [[s * .42, -.12, .88, -.5, 26, NACHT], [s * .72, -.42, .62, .13, 16]]), [0, -.55, .85, -.2, 60, NACHT], [0, -.9, .55, .22, 7]], c, 0, BEIN, 12, 7), ...[-.018, 0, .018].map(x => block(x, y + .03, .046 - Math.abs(x) * .5, .012, .018, .008, dunkler(c, 1.1), 0, BEIN)), ...(glut ? beide(s => [ball(s * .0205, y + .071, .046, .0055, .005, .004, glut, 0, MATT, 4)]) : [])] : [
  klumpen([0, y + .082, -.002], [.047, .057, .058], [...[-1, 1].flatMap(s => [[s * .42, -.18, .88, -.42, 30], [s * .72, -.42, .62, .13, 16], [s * .95, .05, .25, -.08, 10], [s * .4, .22, .9, .06, 26]]), [0, -.52, .85, -.3, 60], [0, -.9, .55, .1, 9], [.3, .9, .3, .04, 5]], c, 0, BEIN, 16, 11),
  ...beide(s => [ball(s * .0205, y + .071, .037, .012, .0115, .01, NACHT, 0, MATT, 6)]), ball(0, y + .05, .046, .006, .008, .006, NACHT, 0, MATT, 4),
  ...(kiefer ? [gliedW([[-.036, y + .042, .0, .008], [-.034, y + .008, .022, .01], [0, y - .002, .046, .012, .011], [.034, y + .008, .022, .01], [.036, y + .042, .0, .008]], dunkler(c, .86), 0, BEIN, 5, 2)] : []),
  ...[-.0225, -.0135, -.0045, .0045, .0135, .0225].flatMap((x, i) => [block(x, y + .029, .049 - Math.abs(x) * .5, .0068, .013, .007, dunkler(c, 1.12), 0, BEIN, { o: [1.1, 1] }), ...(kiefer && i !== 4 ? [block(x, y + .0145, .048 - Math.abs(x) * .5, .0066, .011, .007, dunkler(c, .95), 0, BEIN, { o: [.8, 1] })] : [])]),
  ...(bruch ? [glied([[.012, y + .137, .012, .0018], [.02, y + .12, .034, .003], [.012, y + .108, .045, .002], [.022, y + .096, .047, .001]], NACHT, 0, MATT, 3)] : []),
  ...(glut ? beide(s => [ball(s * .0205, y + .071, .046, .0055, .005, .004, glut, 0, MATT, 5)]) : [])];
// ---- Farben: gebrochen und schwer, Leuchtendes nur in den Augen ----
const EISEN = [.27, .27, .29], STAHL = [.42, .43, .46], BRUNIERT = [.13, .13, .15], BRONZE = [.36, .26, .13], MESSING = [.46, .34, .16], ROST = [.31, .17, .1], ROST2 = [.2, .12, .08];
const LEDERB = [.19, .125, .08], LEDERS = [.08, .065, .065], HOLZ = [.22, .145, .085], KNOCHEN = [.52, .47, .37], KNOCHEN2 = [.34, .3, .23], HAUTM = [.5, .35, .27], HAUTB = [.45, .38, .34], NACHT = [.018, .016, .02];
const LEINEN = [.4, .36, .28], BLUT = [.23, .035, .03], WEINROT = [.24, .05, .05], NACHTBLAU = [.1, .13, .22], MOOS = [.14, .17, .1];
const aug = (x, y, z, c, w = .011, h = .007) => beide(s => [block(s * x, y, z, w, h, .006, c, 0, MATT)]);
/** Flamme aus Zungen: Fuß bei y, Höhe h, Radius r */
const flamme = (x, y, z, h, r, c = [1.5, .8, .2], zungen = 4, t = 4) => [[0, 0, 1, 0], [.45, .2, .72, 1], [-.4, .35, .6, 1], [.1, -.5, .5, 0]].slice(0, zungen).map(([a, b, k, w]) => glied([[x + a * r, y, z + b * r, r * .35], [x + a * r, y + h * .22 * k, z + b * r, r * (.62 - w * .2)], [x + a * r * 1.3, y + h * .6 * k, z + b * r, r * .32], [x + a * r * .8, y + h * k, z + b * r, r * .02]], w ? [c[0] * .85, c[1] * .55, c[2] * .4] : c, t, MATT, 5));

// ---- Baukasten für Menschenähnliche ----
const MENSCH = { hip: .47, sh: .79, sx: .125 };
/** Kopf mit Gesicht. y ist das Kinn. */
const kopf = (c = HAUTM, { y = .845, k = 1, bart, haar, finster } = {}) => groesser([
  rund([[y, .02, .022, .016], [y + .02, .036, .042, .01], [y + .055, .044, .054, .002], [y + .09, .045, .054, -.002], [y + .12, .032, .038, -.004], [y + .132, .012, .014, -.004]], c, 0, HAUT),
  block(0, y + .052, .058, .013, .03, .018, c, 0, HAUT, { o: [.6, .5] }), block(0, y + .072, .052, .06, .008, .012, dunkler(c, .7), 0, HAUT),
  ...beide(s => [block(s * .019, y + .062, .0505, .018, .012, .01, finster ?? [.05, .035, .03], 0, MATT)]), block(0, y + .024, .0485, .026, .005, .008, dunkler(BLUT, .7), 0, MATT),
  ...(haar ? [rund([[y - .01, .043, .02, -.036], [y + .05, .05, .036, -.026], [y + .1, .05, .05, -.012], [y + .135, .034, .038, -.008], [y + .145, .01, .01, -.006]], haar, 0, HAAR)] : []),
  ...(bart ? [rund([[y - .06, .012, .01, .05], [y - .02, .034, .022, .046], [y + .03, .043, .03, .034]], bart, 0, HAAR, 6)] : []),
], k, [0, y, 0]);
const totenkopf = (y = .845, glut = [1.5, .22, .08], c = KNOCHEN) => [
  rund([[y + .036, .032, .036, .012], [y + .055, .043, .052, .002], [y + .09, .046, .056, -.004], [y + .12, .034, .042, -.006], [y + .134, .012, .014, -.006]], c, 0, BEIN), block(0, y + .018, .026, .046, .024, .046, dunkler(c, .8), 0, BEIN, { o: [1.1, 1] }),
  ...beide(s => [block(s * .019, y + .065, .05, .022, .02, .014, NACHT, 0, MATT), block(s * .034, y + .042, .036, .014, .01, .03, c, 0, BEIN)]), block(0, y + .044, .0535, .009, .014, .008, NACHT, 0, MATT), block(0, y + .026, .0505, .04, .003, .004, NACHT, 0, MATT), ...[-.012, 0, .012].map(x => block(x, y + .027, .051, .002, .014, .004, NACHT, 0, MATT)),
  ...(glut ? aug(.019, y + .065, .058, glut, .007, .006) : [])];
const kapuze = (c, y = .82, tief = 1) => [rund([[y - .03, .085, .07, -.004], [y + .02, .062, .062, -.004], [y + .08, .061, .066, -.004], [y + .125, .054, .058, -.012], [y + .165, .024, .03, -.03], [y + .175, .006, .008, -.045]], c, 0, TUCH), rund([[y + .022, .036, .012, .052 * tief + .006], [y + .07, .043, .014, .056 * tief + .006], [y + .115, .03, .012, .048 * tief]], NACHT, 0, MATT, 6)];
/**
 * Beine, Rumpf und Arme. b Breite, bein, schuh, rumpf, arm, hand je [Farbe, Stoff]; robe statt Beinen; bauch wölbt.
 * Hände liegen bei HAND.
 */
const HAND = [-.165, .455, .075];
/** Faust um einen Griff: Handballen, vier Fingerrücken, Daumen */
const faust = (x, y, z, k, c, t, m) => [klumpen([x, y, z], [k * .72, k, k * .8], [[0, 1, -.4, .12, 5], [0, -.2, 1, .08, 6]], c, t, m, 7, 5), ...[.55, .18, -.19, -.55].map((h, i) => glied([[x - k * .5, y + h * k, z + k * .62, k * .2], [x + k * .1, y + h * k * .95, z + k * (.98 - i * .05), k * .24], [x + k * .55, y + h * k, z + k * .5, k * .18]], dunkler(c, .9 + .1 * (i & 1)), t, m, 4)), glied([[x, y + k * .7, z + k * .2, k * .24], [x + k * .3, y + k * .85, z + k * .75, k * .18]], c, t, m, 4)];
function leib({ b = 1, bein = [LEDERB, TUCH], schuh = [LEDERS, LEDER], rumpf = [LEINEN, TUCH], arm = rumpf, hand = [HAUTM, HAUT], robe, bauch = 0, dick = 1, h: hip = MENSCH.hip, dunkel = 1 }) {
  const l = [], [rc, rm] = rumpf, d2 = c => dunkler(c, .72 * dunkel), a = dick;
  if (robe) l.push(flaeche((u, v, i) => { const w = u * 6.2832, y = hip + .04 - (hip + .036 - .05 * wuerfel(i % 14 + 3)) * v, k = 1 + (.07 * Math.cos(w * 7) + .04 * Math.sin(w * 3 + 1)) * v, r = .08 + .075 * Math.pow(v, .8); return [Math.sin(w) * r * b * k, y, Math.cos(w) * (r * .9 + bauch * (1 - v)) * k + bauch * .5 * (1 - v), dunkler(robe, (.5 + .5 * nutz(.5 + (k - 1) * 6)) * (1.05 - .55 * v))]; }, 14, 6, robe, 0, TUCH, { lose: (u, v) => v * .55 }), ...[[.035, 1, .05], [-.045, 2, -.03]].map(([x, t, q]) => gliedW([[x * 1.2, .04, .07, .026, .03], [x * 1.25 + q * .1, .028, .13, .032, .024], [x * 1.3 + q * .2, .018, .175, .02, .014]], schuh[0], t, LEDER, 6, 1)));
  else for (const [s, t] of [[1, 1], [-1, 2]]) l.push(
    gliedW([[s * .048 * b, hip + .03, -.004, .054 * a * b, .056 * a], [s * .056 * b, hip - .07, .006, .058 * a * b, .056 * a], [s * .06 * b, .3, .016, .04 * a], [s * .062 * b, .25, .02, .037 * a, .04 * a, d2(bein[0])]], bein[0], t, bein[1], 7),
    gliedW([[s * .062 * b, .27, .014, .043 * a, .045 * a, dunkler(schuh[0], 1.25)], [s * .062 * b, .255, .012, .037 * a], [s * .064 * b, .18, -.008, .041 * a, .044 * a], [s * .066 * b, .08, -.004, .028 * a], [s * .067 * b, .035, .0, .033 * a, .036 * a]], schuh[0], t, schuh[1], 7),
    gliedW([[s * .067 * b, .036, -.032, .026 * a, .034 * a], [s * .07 * b, .034, .03, .031 * a, .034 * a], [s * .076 * b, .022, .085, .028 * a, .02 * a], [s * .078 * b, .016, .108, .012 * a, .01 * a]], dunkler(schuh[0], .85), t, schuh[1], 7, 1), block(s * .071 * b, .006, .03, .058 * a, .012, .145 * a, dunkler(schuh[0], .5), t, LEDER, { o: [1.02, .98] }));
  l.push(rundW([[hip - .04, .066 * b, .052, -.004, 0, d2(rc)], [hip + .02, .085 * b, .064 + bauch, bauch * .5, 0, d2(rc)], [hip + .09, .076 * b, .056 + bauch, bauch * .6 + .003], [.66, .097 * b, .07 + bauch * .5, bauch * .3 + .003], [.735, .113 * b, .076, .002], [.79, .098 * b, .062, -.008], [.825, .05 * b, .042, -.01]], rc, 0, rm, 10),
    gliedW([[0, .8, -.008, .036, .038], [0, .835, -.002, .03, .031], [0, .87, .004, .03]], hand[1] === HAUT ? hand[0] : rc, 0, hand[1] === HAUT ? HAUT : rm, 7, 1));
  for (const [s, t] of [[-1, 3], [1, 5]]) { const x = MENSCH.sx * b; l.push(
    gliedW([[s * (x - .026), .806, -.002, .034 * a], [s * (x + .004), .782, 0, .044 * a, .046 * a], [s * (x + .018), .71, -.004, .037 * a, .041 * a], [s * (x + .025), .63, -.014, .029 * a]], arm[0], t, arm[1], 7),
    gliedW([[s * (x + .025), .645, -.014, .029 * a], [s * (x + .03), .59, .008, .034 * a, .033 * a], [s * (x + .036), .52, .044, .026 * a], [s * (x + .039), .485, .062, .02 * a]], dunkler(arm[0], .88), t, arm[1], 7),
    ...faust(s * (x + .04), .458, .074, .027 * a, hand[0], t, hand[1])); }
  return l;
}
const guertel = (c = LEDERS, b = 1, y = .5, tiefe = .07) => [rund([[y - .012, .087 * b, tiefe], [y + .014, .086 * b, tiefe]], c, 0, LEDER, 10), block(0, y, tiefe + .002, .026, .024, .008, MESSING)];
const kragen = (c, m = TUCH, b = 1) => rund([[.755, .125 * b, .083, -.004, 0, dunkler(c, .6)], [.8, .095 * b, .067, -.004], [.835, .05, .048, 0]], c, 0, m, 10);
/** Umhang: Bahn um den Rücken, von den Schultern bis y0, unten weit und in Falten */
const umhang = (c, y0 = .06, w = .15) => {
  const out = [], fern = [0, 0, 9, 9], n = 10, reihen = [[.825, .075, .052, 0], [.77, .125, .085, .1], [.6, .13, .115, .5], [.4, w * .98, .135, .8], [.2, w * 1.08, .155, 1], [y0, w * 1.15, .17, 1.15]].filter(r => r[0] >= y0);
  const p = (r, i, d) => { const a = -1.45 + i / n * 2.9, k = 1 + (i % 2 ? .1 : -.05) * r[3] - d; return [Math.sin(a) * r[1] * k, r[0] - (r[0] === y0 ? (i * 7 % 5) * .008 : 0), -Math.cos(a) * r[2] * k + .012]; };
  for (let a = 0; a + 1 < reihen.length; a++) for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const A = reihen[a], B = reihen[a + 1], d = s > 0 ? 0 : .03, q = [p(A, i, d), p(A, i + 1, d), p(B, i + 1, d), p(B, i, d)], nr = e => norm([s * e[0] / A[1], .15 * s, s * (e[2] - .012) / A[2]]), f = (y, k) => dunkler(c, (s > 0 ? 1 : .4) * (.5 + .5 * Math.min(1, y / .6)) * (k % 2 ? 1.12 : .62 + .3 * Math.min(1, Math.max(0, y - .45) * 3)));
    viereck(out, q, q.map(nr), q.map((e, k) => f(e[1], i + (k === 1 || k === 2 ? 1 : 0))), [fern, fern, fern, fern]);
  }
  return [koerper(out, 0, TUCH)];
};
/** Brustharnisch mit Grat */
const harnisch = (c = STAHL, b = 1, y0 = .56) => [rund([[y0, .084 * b, .068, .002, 0, dunkler(c, .7)], [y0 + .05, .092 * b, .074, .004], [.69, .11 * b, .084, .006], [.755, .114 * b, .08, .002], [.8, .078 * b, .056, -.002]], c, 0, METALL, 10), rund([[y0 + .01, .006, .006, .076], [.69, .008, .01, .088], [.77, .005, .006, .078]], dunkler(c, 1.25), 0, METALL, 4)];
const schulter = (c = STAHL, b = 1, k = 1) => beide(s => { const x = MENSCH.sx * b * s, t = s < 0 ? 3 : 5; return [schlauch([[[x - s * .025, .825, 0], [0, .02 * k, 0], [0, 0, .045 * k]], [[x + s * .012, .812, 0], [s * .02, .038 * k, 0], [0, 0, .056 * k]], [[x + s * .044, .768, 0], [s * .012, .03 * k, 0], [0, 0, .05 * k]]], 8, c, t, METALL), glied([[x + s * .022, .75, -.004, .042 * k], [x + s * .028, .71, -.006, .038 * k]], dunkler(c, .8), t, METALL, 8)]; });
const armzeug = (c = STAHL, b = 1) => beide(s => { const x = MENSCH.sx * b, t = s < 0 ? 3 : 5; return [ball(s * (x + .026), .632, -.016, .034, .032, .034, c, t, METALL), glied([[s * (x + .03), .6, .006, .034], [s * (x + .037), .5, .054, .028]], c, t, METALL, 8), glied([[s * (x + .037), .505, .052, .033], [s * (x + .04), .45, .076, .026]], dunkler(c, .7), t, METALL, 6)]; });
const beinzeug = (c = STAHL, b = 1) => [[1, 1], [-1, 2]].flatMap(([s, t]) => [glied([[s * .056 * b, .44, .004, .06 * b], [s * .06 * b, .29, .014, .044]], c, t, METALL, 8), ball(s * .061 * b, .262, .026, .038, .036, .036, dunkler(c, 1.1), t, METALL), glied([[s * .063 * b, .235, .012, .042], [s * .064 * b, .16, 0, .042], [s * .066 * b, .055, -.004, .032]], c, t, METALL, 8), block(s * .068 * b, .026, .03, .056, .05, .14, dunkler(c, .8), t, METALL, { o: [.72, .6] })]);
const schoss = (c, m = TUCH, b = 1, y0 = .3) => [rund([[y0, .112 * b, .098, 0, 0, dunkler(c, .55)], [.42, .1 * b, .086, 0, 0, dunkler(c, .85)], [.52, .086 * b, .069]], c, 0, m, 10)];
const wappenrock = (c, zeichen, y0 = .24) => [rund([[y0, .068, .012, .088, 0, dunkler(c, .6)], [.45, .07, .012, .082], [.52, .068, .01, .076]], c, 0, TUCH, 6), rund([[y0, .07, .012, -.088, 0, dunkler(c, .6)], [.5, .07, .012, -.078]], c, 0, TUCH, 6), rund([[.54, .086, .078, .002], [.68, .1, .086, .006], [.75, .102, .084, .002]], c, 0, TUCH, 10), ...(zeichen ? [block(0, .67, .092, .012, .11, .006, zeichen, 0, METALL), block(0, .7, .093, .055, .012, .006, zeichen, 0, METALL)] : [])];

// ---- Helme ----
const topfhelm = (c = STAHL, y = .835) => [rund([[y, .05, .058, .004, 0, dunkler(c, .7)], [y + .05, .056, .066, .004], [y + .11, .054, .062], [y + .14, .04, .046], [y + .146, .01, .01]], c, 0, METALL, 10), block(0, y + .08, .066, .092, .008, .01, NACHT, 0, MATT), block(0, y + .066, .068, .01, .105, .008, dunkler(c, 1.2)), ...[-.022, .022].flatMap(x => [.02, .038].map(d => block(x, y + d, .062, .006, .006, .008, NACHT, 0, MATT)))];
const schaller = (c = STAHL, y = .85) => [rund([[y + .05, .066, .084, -.018, 0, dunkler(c, .7)], [y + .075, .058, .068, -.008], [y + .115, .048, .056, -.004], [y + .142, .02, .024, -.004]], c, 0, METALL, 10), block(0, y + .066, .062, .086, .011, .012, NACHT, 0, MATT), rund([[y + .076, .004, .06, -.004], [y + .15, .004, .04, -.004]], dunkler(c, 1.15), 0, METALL, 4)];
const eisenhut = (c = EISEN, y = .84) => [rund([[y + .068, .088, .094, 0, 0, dunkler(c, .6)], [y + .084, .06, .066], [y + .125, .048, .054], [y + .15, .016, .018]], c, 0, METALL, 10), rund([[y + .0, .052, .05, -.012], [y + .06, .05, .054, -.012]], dunkler(EISEN, .7), 0, METALL, 8)];
const federbusch = (c, y = .97) => [glied([[0, y, -.01, .012], [0, y + .05, -.04, .024], [0, y + .03, -.1, .026], [0, y - .05, -.14, .014], [0, y - .1, -.14, .004]], c, 0, HAAR)];

// ---- Waffen: Griff im Ursprung, Klinge nach +y. w ist der Ruhewinkel, 0 zeigt nach oben, 1.57 nach vorn. ----
const inHand = (l, w, h = HAND) => neige(l, [0, 0, 0], [w, 0, 0], h);
const stange = (y0, y1, r, c = HOLZ, t = 6) => glied([[0, y0, 0, r], [0, y1, 0, r * .85]], c, t, HAAR, 5);
const schwert = (len, w = .03, c = STAHL, z = BRONZE, griff = .1) => [stange(-griff * .55, .035, .011, LEDERS), ball(0, -griff * .62, 0, .014, .014, .014, z, 6, METALL), block(0, .04, 0, w * 1.0 + .012, .016, .14, z, 6), block(0, .04 + len * .46, 0, .011, len * .92, w, c, 6, METALL, { o: [.6, .72] }), block(0, .04 + len * .4, 0, .014, len * .74, w * .22, dunkler(c, .5), 6), block(0, .04 + len * .96, 0, .007, len * .1, w * .72, c, 6, METALL, { o: [.4, .1] })];
const speer = (y0, y1, c = STAHL) => [stange(y0, y1, .011), glied([[0, y1 - .03, 0, .014], [0, y1 + .01, 0, .01]], EISEN, 6, METALL), block(0, y1 + .07, 0, .009, .13, .042, c, 6, METALL, { o: [.4, .08] })];
const axtblatt = (y, s, c = EISEN) => [block(0, y, s * .075, .014, .1, .11, c, 6, METALL, { r: [s * .0, 0, 0] }), block(0, y, s * .14, .009, .21, .045, dunkler(c, 1.5), 6, METALL)];
const spitze = [.08, .66];

// ---- Schilde am linken Arm ----
const amArm = (b = 1) => [MENSCH.sx * b + .066, .54, .055];
const rundschild = (c, rand = EISEN, b = 1, r = .15) => { const [x, y, z] = amArm(b), rad = (x0, q, f, m) => schlauch([[[x + x0, y, z], [0, q, 0], [0, 0, q]], [[x + x0 + .018, y, z], [0, q * .94, 0], [0, 0, q * .94]]], 10, f, 5, m); return [rad(0, r, rand, METALL), rad(.008, r * .9, c, HAAR), ball(x + .034, y, z, .02, .036, .036, rand, 5, METALL)]; };
const dreieckschild = (c, zeichen, b = 1, k = 1, rand = EISEN) => { const [x, y, z] = amArm(b), blatt = (x0, d, q, f, m) => schlauch([[y + .15 * k, .1], [y + .06 * k, .108], [y - .06 * k, .08], [y - .19 * k, .008]].map(([h, w]) => [[x + x0, y + (h - y) * q, z], [d, 0, 0], [0, 0, w * k * q]]), 8, f, 5, m); return [blatt(0, .012, 1.08, rand, METALL), blatt(.006, .014, .98, c, TUCH), ...(zeichen ? [block(x + .021, y + .01, z, .008, .22 * k, .02, zeichen, 5), block(x + .022, y + .05 * k, z, .008, .02, .12 * k, zeichen, 5)] : [])]; };
export { M, sub, dot, norm, dreh, koerper, viereck, schlauch, rund, glied, block, ball, neige, groesser, spiegel, beide, dunkler, LEDERB, LEINEN, aug, flamme, MENSCH, kopf, totenkopf, kapuze, HAND, leib, guertel, kragen, umhang, harnisch, schulter, armzeug, beinzeug, schoss, wappenrock, topfhelm, schaller, eisenhut, federbusch, inHand, stange, schwert, speer, axtblatt, spitze, amArm, rundschild, dreieckschild, MATT, METALL, TUCH, LEDER, HAUT, BEIN, HAAR, LACK, EISEN, STAHL, BRUNIERT, BRONZE, MESSING, ROST, ROST2, LEDERS, HOLZ, KNOCHEN, KNOCHEN2, HAUTM, HAUTB, NACHT, BLUT, WEINROT, NACHTBLAU, MOOS, add, cross, mische, nutz, wuerfel, rausch, kurve, rundW, gliedW, flaeche, klumpen, schale, knorrig, locker, teil, stoff, lappen, mantel, narbe, niete, flicken, ketten, pranke, tatze, gehoern, feder, zahnrad, scharte, versetzt, faust, gesicht, schaedel };
