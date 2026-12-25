// Klangmischung über WebAudio. Die Geräusche selbst entstehen in klang.js und kommen fertig gerechnet aus klang-worker.js.
import { settings } from './speicher.js';
import { KLANG, SR, pegel, rechne, rechneBett, fassungen } from './klang.js';

const STIMMEN = 30, puffer = {}, betten = {}, zuletzt = {}, laufend = new Set();
let ctx, aus, werk, dumpf, wirkung, umgebung, hall, raum, lager = null, nahHerz = 0;

const werker = new Worker(new URL('./klang-worker.js', import.meta.url), { type: 'module' });
werker.onmessage = ({ data: { name, nr, sr, kanal } }) => {
  const b = new AudioBuffer({ length: kanal[0].length, numberOfChannels: kanal.length, sampleRate: sr });
  kanal.forEach((d, i) => b.copyToChannel(d, i));
  if (nr >= 0) return void (puffer[name] ??= []).push(b);
  betten[name] = b; if (ctx) bett(name);
};

/** Raumantwort eines Steingewölbes: frühe Rückwürfe, dann ein Nachhall, dessen Höhen schneller verklingen */
function gewoelbe(c, dauer) {
  const n = c.sampleRate * dauer | 0, ir = c.createBuffer(2, n, c.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = ir.getChannelData(k); let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, x = (Math.random() * 2 - 1) * Math.min(1, i / (c.sampleRate * .03)); a += (x - a) * (.75 * (1 - t) ** 2 + .05); b += (a - b) * .012;
      d[i] = (a - b) * Math.exp(-6.2 * t) * (1 - t);
    }
    for (let i = 0; i < 9; i++) { const j = (.007 + .058 * Math.random() ** 1.3) * c.sampleRate | 0; d[j] += (Math.random() < .5 ? -1 : 1) * (.9 - i * .07); }
  }
  return ir;
}
/** Mischpult in einem beliebigen Kontext, auch offline zum Messen */
export function mischpult(c) {
  const g = (v, ziel) => { const x = c.createGain(); x.gain.value = v; x.connect(ziel); return x; };
  // Erst sanft verdichten, dann hart begrenzen, damit große Kämpfe nicht übersteuern
  const grenze = c.createDynamicsCompressor(); grenze.threshold.value = -3; grenze.knee.value = 0; grenze.ratio.value = 20; grenze.attack.value = .001; grenze.release.value = .08; grenze.connect(c.destination);
  const dicht = c.createDynamicsCompressor(); dicht.threshold.value = -16; dicht.knee.value = 10; dicht.ratio.value = 3; dicht.attack.value = .008; dicht.release.value = .18;
  const aus = g(settings.ton, grenze), filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000; filter.Q.value = .4; filter.connect(dicht); dicht.connect(aus);
  const faltung = c.createConvolver(), raum = g(.12, filter); faltung.buffer = gewoelbe(c, 2.3); faltung.connect(raum);
  return { aus, dumpf: filter, wirkung: g(1, filter), umgebung: g(1, filter), hall: faltung, raum };
}
function bett(name) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = betten[name]; s.loop = true; g.gain.value = 0;
  s.connect(g).connect(umgebung); s.start(0, Math.random() * s.buffer.duration); lager[name] = g;
}
export function wake() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext(); werk = mischpult(ctx); ({ aus, dumpf, wirkung, umgebung, hall, raum } = werk); lager = {};
  for (const n of Object.keys(betten)) bett(n);
}
/** Ein Geräusch an das Mischpult hängen. fern: 0 nah bis 1 weit weg, nimmt Höhen und gibt Hall */
export function anlegen(c, m, b, name, vol, t, pan, fern) {
  const { rein, nass = .5 } = KLANG[name][3] ?? {}, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain();
  s.buffer = b; s.playbackRate.value = rein ? 1 : .95 + Math.random() * .1; g.gain.value = vol; p.pan.value = Math.max(-.8, Math.min(.8, pan)); w.gain.value = nass * (1 + fern);
  let k = s; if (fern > .08) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = 15000 * .09 ** Math.min(1, fern); k = s.connect(f); }
  k.connect(g).connect(p).connect(m.wirkung); p.connect(w).connect(m.hall); s.start(t);
  return s;
}
/** vol: 1 wie abgemischt, pan: -1 links bis 1 rechts, fern: 0 nah bis 1 weit weg */
export function play(name, vol = 1, pan = 0, fern = 0) {
  const [ziel] = KLANG[name];
  if (!ctx || ctx.state !== 'running' || vol < .03 || settings.ton <= 0) return;
  if (!puffer[name]) return werker.postMessage(name);
  const t = ctx.currentTime, z = zuletzt[name] ??= { t: -1, nr: -1 }, her = t - z.t;
  // Gleiche Geräusche nicht stapeln: dicht gedrängte fallen weg oder werden leiser
  if (her < .05) return;
  if (her < .2) vol *= .6 + her * 2;
  const laut = vol * 10 ** (ziel / 20);
  if (laufend.size >= STIMMEN) { let leise = null; for (const s of laufend) if (!leise || s.laut < leise.laut) leise = s; if (leise.laut >= laut) return; laufend.delete(leise); leise.quelle.stop(); }
  // Nie zweimal dieselbe Fassung hintereinander
  const n = puffer[name].length, nr = n > 1 ? (z.nr + 1 + Math.random() * (n - 1) | 0) % n : 0; z.t = t; z.nr = nr;
  const e = { laut, quelle: anlegen(ctx, werk, puffer[name][nr], name, vol, t, pan, fern) }; laufend.add(e); e.quelle.onended = () => laufend.delete(e);
  // Schweres drückt die Umgebung kurz weg
  if (laut > .13) { const g = umgebung.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.35, t, .02); g.setTargetAtTime(1, t + .25, .5); }
}
/** Trefferpause: Mit dem Bild hält auch der Klang kurz den Atem an */
export function luftholen(ms) {
  if (!ctx) return;
  const t = ctx.currentTime + .03, f = dumpf.frequency; f.cancelScheduledValues(ctx.currentTime); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(600, t + .03); f.setValueAtTime(600, t + ms / 1000); f.exponentialRampToValueAtTime(20000, t + ms / 1000 + .16);
}
/** Bei jedem sichtbaren Herzschlag: laut in Panik, sonst nach Nähe zum Herzen */
export const herzschlag = panik => play('herz', panik > .5 ? .75 : nahHerz);
/** Regelmäßig aufrufen. Nähe je Quelle von 0 bis 1, height: Deckenhöhe in Feldern, quiet: Spiel steht. */
export function ambience({ ego, torch, wet, lava, heart, jail, height, quiet }) {
  if (!ctx) return;
  const t = ctx.currentTime, u = settings.umgebung * 2, b = u * .38, laut = quiet ? .3 : 1, set = (g, v) => g?.gain.setTargetAtTime(v, t, .6);
  aus.gain.setTargetAtTime(settings.ton, t, .05);
  set(lager.grund, b * (quiet ? .4 : .8)); set(lager.wind, b * laut * (ego ? 1 : .5)); set(lager.lava, b * laut * lava * 1.4); set(lager.feuer, b * laut * torch); set(lager.nass, b * laut * wet * 1.2);
  set({ gain: raum.gain }, ego ? Math.min(.32, .1 + (height - 1.1) * .08) : .09);
  nahHerz = quiet || heart < .1 ? 0 : u * heart * .35;
  if (quiet) return;
  const r = Math.random;
  if (r() < torch * .12) play('knistern', u * torch, r() - .5);
  if (r() < .015 + wet * .1) play('tropfen', u * (.4 + wet * .6), r() * 1.6 - .8, .3);
  if (r() < jail * .06) play('kette', u * jail, r() - .5, .3);
}
/** Spitze, Mittelwert und gehörgerechter Pegel eines Geräuschs oder der Umgebung, ohne es abzuspielen. Für Tests. */
export function measure(name) {
  const { kanal, sr } = name === 'umgebung' ? rechneBett('wind') : rechne(name); let peak = 0, sum = 0;
  for (const v of kanal[0]) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / kanal[0].length), pegel: pegel(kanal[0], kanal[1], sr) };
}
/** Was schon gerechnet ist und was gerade klingt. Für Tests. */
export const tonlage = () => ({ fertig: Object.values(puffer).reduce((s, l) => s + l.length, 0), soll: Object.keys(KLANG).reduce((s, n) => s + fassungen(n), 0), betten: Object.keys(betten).length, laufend: laufend.size, zustand: ctx?.state ?? 'aus', sr: SR });
