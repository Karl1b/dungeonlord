// Prüft alle Geräusche ohne Browser: node tests/klang.mjs
import { readFileSync } from 'node:fs';
import { KLANG, BETT, SR, pegel, rechne, rechneBett, fassungen } from '../web/klang.js';
let bad = 0;
const ok = (c, t) => { if (!c) { bad++; console.log('FEHLER  ' + t); } };
const spitze = kanal => Math.max(...kanal.map(b => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
let zahl = 0;
for (const n in KLANG) for (let i = 0; i < fassungen(n); i++, zahl++) {
  const { kanal } = rechne(n, i), p = pegel(kanal[0], kanal[1]);
  ok(kanal.every(b => b.every(Number.isFinite)), `${n} ${i}: ungültige Werte`);
  ok(Math.abs(p - KLANG[n][0]) < 1, `${n} ${i}: Pegel ${p.toFixed(1)} statt ${KLANG[n][0]}`);
  ok(spitze(kanal) < 1, `${n} ${i}: übersteuert`);
  ok(kanal.every(b => Math.abs(b.at(-1)) < .002), `${n} ${i}: knackt am Ende`);
}
for (const n in BETT) {
  const { kanal, sr } = rechneBett(n); ok(Math.abs(pegel(kanal[0], kanal[1], sr, 3) - BETT[n][0]) < 1.5, `${n}: Pegel`); ok(spitze(kanal) < 1, `${n}: übersteuert`);
  // Der Sprung an der Naht darf nicht größer sein als die Sprünge im Inneren
  for (const b of kanal) { let m = 0; for (let i = 1; i < b.length; i++) m = Math.max(m, Math.abs(b[i] - b[i - 1])); ok(Math.abs(b[0] - b.at(-1)) <= m, `${n}: Naht`); }
}
// Jedes Geräusch, das das Spiel verlangt, muss es geben
const text = ['main.js', 'ton.js'].map(f => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8')).join('\n');
for (const [, n] of text.matchAll(/(?:\bplay|\bsnd|hoeren\(x, z\))\('([a-z]+\d?)'(?! \+)/g)) ok(KLANG[n], `${n} fehlt`);
for (const n of ['schwung0', 'schwung1', 'schwung2', 'schwung3', 'wucht0', 'wucht1', 'wucht2', 'wucht3', 'schnitt0', 'schnitt1', 'schnitt2', 'kunst0', 'kunst1', 'kunst2', 'kunst3', 'kunst4']) ok(KLANG[n], `${n} fehlt`);
console.log(`${zahl} Fassungen von ${Object.keys(KLANG).length} Geräuschen und ${Object.keys(BETT).length} Umgebungen bei ${SR} Hz geprüft, ${bad} Fehler`);
process.exit(bad ? 1 : 0);
