// Vergleicht die Texte beider Sprachen: gleiche Namen, gleicher Aufbau, nichts leer, nichts Deutsches im Englischen.
// Aufruf ohne Browser: node tests/sprache.mjs
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, readdirSync } from 'node:fs';
const web = fileURLToPath(new URL('../web/', import.meta.url)), lade = f => import(pathToFileURL(web + f));
const de = await lade('texte.js'), en = await lade('texte_en.js');
let bad = 0;
const ok = (v, t) => { if (!v) { bad++; console.log('FEHLER  ' + t); } };
const GLEICH = new Set(['raumsalz', 'PUPPE', 'SCHLIMM', 'namenswahl']);
/** Nur Namen dürfen Umlaute oder deutsche Wörter tragen */
const deutsch = /[äöüßÄÖÜ]|\b(und|der|die|das|ist|nicht|kein|keine|mit|von|für|eine?|Wühler|Kraut|Wirtschaft|Schmiede|Herz|Stufe)\b/;
function vergleiche(a, b, pfad) {
  ok(typeof a === typeof b && Array.isArray(a) === Array.isArray(b), `${pfad}: verschiedene Art`);
  if (typeof a === 'string') { ok(!a === !b, `${pfad}: leer`); ok(!deutsch.test(b), `${pfad}: deutsch? ${b}`); }
  else if (typeof a === 'function') ok(a.length === b.length || pfad.startsWith('MELDUNG'), `${pfad}: andere Zahl von Werten`);
  else if (a && typeof a === 'object') {
    const k = Object.keys(a), l = Object.keys(b ?? {});
    ok(k.length === l.length && k.every(i => l.includes(i)), `${pfad}: ${k.filter(i => !l.includes(i))} fehlt, ${l.filter(i => !k.includes(i))} zu viel`);
    for (const i of k) if (b && i in b) vergleiche(a[i], b[i], `${pfad}.${i}`);
  }
}
for (const k of new Set([...Object.keys(de), ...Object.keys(en)])) {
  if (GLEICH.has(k)) continue;
  ok(k in de && k in en, `${k} gibt es nur in einer Sprache`);
  if (k in de && k in en) vergleiche(de[k], en[k], k);
}
// Funktionen mit Beispielwerten aufrufen
const w = { name: 'Morla', kind: 3, want: 1 }, h = { difficulty: 2, heroes: 3, nachhut: 2, bands: 2, waveIn: 100, step: 10, steps: 0, stepPart: .4 };
const zeige = (X, f) => { const l = []; f(X, t => l.push(t)); return l; };
const probe = (X, sag) => {
  for (const [k, f] of Object.entries(X.MELDUNG)) for (const a of ({ 6: [1, 5, 1003], 14: [10, 101], 32: [2, 258, 547], 82: Object.keys(X.GRIFF_FOLGE), 95: [1, 5, 4005], 118: [0, 1, 2, 3, 4, 5], 122: [1025, 11270], 107: [1, 5], 74: [1, 4], 12: [50], 31: [50], 112: [50], 40: [0, 40], 41: [3] })[k] ?? [2, 16, 21]) sag(f(a, w));
  sag(X.warnung(h, 1)); sag(X.warnung({ ...h, heroes: 0 }, 0)); sag(X.GESPERRT(h, [10, 11, 101], 'raum11')); sag(X.GESPERRT(h, [10, 11, 101], 'falle1')); sag(X.FORSCHT({ step: 0 }));
  for (const n of [0, 1, 2]) { for (const f of [X.HEBEL, X.RIEGEL, X.AMBOSS]) { sag(f[1](n)); sag(f[2](n)); } if (n) { X.WUEHLER_HAND(4, n).forEach(sag); X.SCHAEDEL(n).forEach(sag); sag(X.ANZAHL(n, 3, 0)); sag(X.ANZAHL(n, 3, 1)); } sag(X.TUERBONUS(5, n)); }
  for (let s = 0; s < 9; s++) for (let t = 1; t < 6; t++) for (const rarity of [0, 1, 2]) for (let name = 0; name < 60; name += 7) sag(X.gegenstand({ slot: s, tier: t, rarity, name, affix: rarity === 1 ? [[1 + t, .1], [7 + t, .1]] : [] }));
  for (let t = 1; t < 15; t++) sag(X.affix(t, .12)); for (const f of X.WIRKUNG) sag(f(2)); for (const s of [0, 1]) sag(X.elementZeile({ slot: s, elem: 1, spark: .2 }));
  for (const v of [-80, -50, 0, 10, 50, 90]) { sag(X.bande(v)); sag(X.laune(v)); sag(X.RUF(v)); }
  sag(X.UI.gegenElement(X.ELEMENT[1], .5)); sag(X.UI.gegenElement(X.ELEMENT[2], 1.5));
  for (const [k, f] of Object.entries(X.UI)) if (typeof f === 'function' && f !== X.UI.komma && f !== X.UI.gegenElement && f !== X.UI.standInfo) { const sagt = v => sag(v === undefined ? 'undefined ' + k : v); sagt(f(...[1, 1, 1, 1].map((v, i) => f.length > 1 && i < 2 ? 'Test' : v))); }
};
const a = zeige(de, probe), b = zeige(en, probe);
ok(a.length === b.length, `Beispiele: ${a.length} deutsche, ${b.length} englische`);
for (const [l, t] of [['de', a], ['en', b]]) t.forEach((v, i) => ok(typeof v === 'string' && v && !/undefined|NaN|null|\[object/.test(v), `${l} Beispiel ${i}: ${v}`));
b.forEach(v => ok(!deutsch.test(v), `Beispiel deutsch? ${v}`));
for (const X of [de, en]) {
  for (const k in X.EINHEIT) for (let id = 1; id < 4000; id++) { const n = X.rufname(id, +k); if (!n || /undefined/.test(n) || !X.kurzname(n)) { ok(false, `Name ${k}/${id}: ${n}`); break; } }
  for (let r = 1; r < 17; r++) if (r !== 12) { const s = new Set(); for (let i = 0; i < 40; i++) s.add(X.raumname(r * 1024 + i + 1, 5)); ok(s.size === 40 && !s.has(''), `Raum ${r}: ${s.size} Namen`); }
}
// Fest eingebaute Sätze gehören in die Textdateien
for (const f of readdirSync(web).filter(f => f.endsWith('.js') && !/^(texte|namen|gfx)/.test(f))) readFileSync(web + f, 'utf8').split('\n').forEach((z, i) => {
  for (const m of z.replace(/(^|\s)(\/\/|\/?\*).*$/, '').matchAll(/'[^'\n]*'|`[^`]*`/g)) if (/[äöüß][a-zäöüß]|\b(der|die|das|und|nicht|kein|noch|wird)\b [a-zA-ZÄÖÜ]/.test(m[0])) ok(false, `${f}:${i + 1}: ${m[0].slice(0, 80)}`);
});
// Jeder benutzte Text muss vorhanden sein
for (const f of ['hud.js', 'main.js', 'karte.js', 'chronik.js', 'grafik.js']) for (const m of readFileSync(web + f, 'utf8').matchAll(/\bX\.(UI\.)?(\w+)/g)) ok((m[1] ? de.UI : de)[m[2]] !== undefined, `${f}: ${m[0]} fehlt`);
console.log(bad ? `${bad} Fehler` : `Beide Sprachen vollständig, ${a.length} Beispieltexte geprüft`);
process.exit(bad ? 1 : 0);
