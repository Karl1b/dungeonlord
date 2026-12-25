// Durchspieltest mit echten Maus- und Tastatureingaben gegen das gebaute Spiel.
// Aufruf: PLAYWRIGHT=<Pfad> WURZEL=<entpackte ZIP> node tests/spiel.mjs [Bilderordner]
import { start } from './hilfe.mjs';
import { readFileSync } from 'node:fs';
const out = process.argv[2];
let bad = 0;
const texte = [];
const ok = (c, t) => { console.log((c ? 'ok      ' : 'FEHLER  ') + t); if (!c) { bad++; lage(bad); } };
/** Zustand und Bild zu einer roten Prüfung */
const lage = n => { bild('fehler' + n).catch(() => {}); return p.evaluate(() => JSON.stringify({ tick: __spiel.hud.tick, tempo: __spiel.S.speed, vorbei: __spiel.hud.over, herz: __spiel.hud.heart | 0, helden: __spiel.hud.heroes, truppe: __spiel.hud.crew, gold: __spiel.hud.gold, szene: [__spiel.szene.an, __spiel.szene.w, __spiel.hud.finale], ticks: __spiel.cur.step, lord: [__spiel.hud.lord, __spiel.S.ego, __spiel.blend], film: [__spiel.szene.p, __spiel.szene.zeit, __spiel.szene.rate, __spiel.szene.dt, __spiel.szene.vor, __spiel.szene.rund?.t, __spiel.hud.killer, __spiel.hud.victim], fenster: document.querySelector('dialog[open]')?.innerText.slice(0, 60), fehler: document.querySelector('#error').textContent })).then(t => console.log('        ' + t), () => {}); };
const g = await start({ port: 8610, script: 'start.sh', alter: true });
const { page: p } = g;
process.once('uncaughtException', async e => {
  process.on('uncaughtException', () => process.exit(1));
  console.log('FEHLER  Abbruch: ' + e.message.split('\n').slice(0, 12).join(' | ')); await bild('abbruch'); await g.ende(); process.exit(1); });
const bild = async n => out && p.screenshot({ path: `${out}/${n}.png` });
const S = (f, a) => p.evaluate(f, a);
// Während eines Todesstoßes steht der Dungeon: Die Wartezeit zählt dann nicht, und Eingaben warten das Ende ab
const inSzene = () => p.evaluate(() => !!(window.__spiel?.szene.an || window.__spiel?.szene.w > 0)).catch(() => false), ausgespielt = async () => { for (let k = 0; k < 400 && await inSzene(); k++) await p.waitForTimeout(150); };
const until = async (f, ms = 60000, arg) => {
  for (let rest = ms, ende = Date.now() + ms + 600000; rest > 0 && Date.now() < ende;) {
    const t = Date.now();
    if (await p.waitForFunction(f, arg, { timeout: Math.min(rest, 3000) }).then(() => true, () => false)) return true;
    if (!(await inSzene())) rest -= Date.now() - t;
  }
  return false;
};
let haengt = 0, steht = 0, tickAlt = -1;
const wache = setInterval(async () => {
  const s = await Promise.race([p.evaluate(() => [window.__spiel?.hud?.tick, window.__spiel?.S.speed, window.__spiel?.szene.an]).catch(() => []), new Promise(r => setTimeout(r, 9000, null))]);
  if (!s) return console.log('        Seite antwortet seit 9 s nicht');
  haengt = s[2] ? haengt + 1 : 0; steht = s[1] && s[0] === tickAlt ? steht + 1 : 0; tickAlt = s[0];
  if (haengt && haengt % 9 === 0 || steht && steht % 3 === 0) { console.log(`        Szene seit ${haengt * 10} s, Takt steht seit ${steht * 10} s`); lage(90 + haengt); }
}, 10000); wache.unref();
const roh = {};
for (const [o, n] of [[p.keyboard, 'press'], [p.keyboard, 'down'], [p.mouse, 'down']]) { const f = roh[(o === p.mouse ? 'maus' : '') + n] = o[n].bind(o); o[n] = async (...a) => { await ausgespielt(); return f(...a); }; }
const punkt = g.punkt; g.punkt = async (...a) => { await ausgespielt(); return punkt(...a); };
const tile = (x, z) => p.evaluate(([x, z]) => __spiel.S.map[z * __spiel.S.n + x], [x, z]);
const view = async (x, z, d = 15) => { await ausgespielt(); await p.evaluate(a => Object.assign(__spiel.cam, { x: a[0], z: a[1], d: a[2], yaw: 0 }), [x, z, d]); await p.waitForTimeout(250); };
const drag = async (x0, z0, x1, z1, oben = false, mal = 0) => {
  const a = await g.punkt(x0, z0, oben), b = await g.punkt(x1, z1, oben);
  // Erst weitermachen, wenn das Spiel das Feld unter dem Zeiger kennt. Ohne Grafikkarte dauert ein Bild bis zu 400 ms.
  const auf = (x, z) => until(q => __spiel.hover && __spiel.hover[0] === q[0] && __spiel.hover[1] === q[1], 3000, [x, z]);
  await p.mouse.move(...a); await auf(x0, z0); const zahl = await S(() => __spiel.szene.zahl); await p.mouse.down(); await p.mouse.move(...b, { steps: 6 }); await auf(x1, z1); await p.mouse.up(); await p.waitForTimeout(400);
  // Beginnt mittendrin ein Todesstoß, verfällt das Ziehen. Dann noch einmal.
  if (mal < 3 && await S(() => __spiel.szene.zahl) !== zahl) return drag(x0, z0, x1, z1, oben, mal + 1);
};

/** Erste Einheit, auf die der Ausdruck passt: u Werte, i Anfang. Liefert Kennung, x, z */
const wer = f => p.evaluate(f => { const u = __spiel.cur.units, t = new Function('u', 'i', 'return ' + f); for (let i = 0; i < u.length; i += 28) if (t(u, i)) return [u[i], u[i + 2], u[i + 3]]; return null; }, f);
const zeigeAuf = async id => { const [, x, z] = await wer(`u[i] === ${id}`); await view(x, z + .6, 8); const [, a, b] = await wer(`u[i] === ${id}`); await ausgespielt(); await p.mouse.move(...await p.evaluate(a => __spiel.screen(a[0], .2, a[1]), [a, b])); await until(id => __spiel.unitHover === id, 3000, id); };
/** Mit der Hand aufnehmen und auf einem Feld fallen lassen, in der Pause, damit niemand wegläuft */
const greife = async id => { await zeigeAuf(id); await p.mouse.down(); await p.mouse.up(); return until(id => __spiel.S.hand.some(g => g.unit === id), 4000, id); };
const lege = async (x, z) => { const n = await S(() => __spiel.S.carry); await view(x + .5, z + 1, 8); await p.mouse.move(...await g.punkt(x, z)); await p.waitForTimeout(350); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); return until(n => __spiel.S.carry < n, 4000, n); };
const pause = an => S(an ? () => { window.tempo = __spiel.S.speed; __spiel.app.setSpeed(0); } : () => __spiel.app.setSpeed(window.tempo)).then(() => p.waitForTimeout(200));
// Ein Todesstoß sperrt die Eingabe, dann ein zweiter Versuch
const trage = async (id, x, z, mal = 0) => { await pause(true); await p.keyboard.press('h'); const a = await greife(id), b = a && await lege(x, z); await pause(false); if (!(a && b) && !mal) { await ausgespielt(); return trage(id, x, z, 1); } return a && b; };

ok(await S(() => crossOriginIsolated && __spiel.info.par === 1), 'Threads aktiv');

// Altersfrage: Nein führt zur Kindersuchmaschine, Ja einmalig zum Startmenü
ok(/Bist du über 18/.test(await p.textContent('dialog[open]')) && await p.locator('dialog[open] .knoepfe button').count() === 2, 'Vor dem ersten Start kommt die Altersfrage'); await bild('t0_alter');
{ let ziel = ''; await p.route(/fragfinn/, r => { ziel = r.request().url(); return r.fulfill({ contentType: 'text/html', body: 'fragFINN' }); }); await p.getByRole('button', { name: 'Nein', exact: true }).click(); await p.waitForTimeout(800);
  ok(ziel === 'https://www.fragfinn.de/', 'Nein führt zu ' + ziel); await p.goto('http://127.0.0.1:8610/'); await p.waitForFunction(() => window.__spiel?.cur && document.querySelector('dialog[open] button')); }
await p.getByRole('button', { name: 'Ja', exact: true }).click(); ok(await until(() => /Dungeon Lord\s*- in copyright infringement/.test(document.querySelector('dialog[open] h1')?.textContent), 4000), 'Ja öffnet das Startmenü mit dem neuen Titel'); await bild('t0_titel');
await p.reload(); await p.waitForFunction(() => window.__spiel?.cur && document.querySelector('dialog[open] button')); ok(await p.getByRole('button', { name: 'Neuer Dungeon' }).isVisible(), 'Die Altersfrage kommt nur einmal');
{ const knopf = n => p.getByRole('button', { name: n, exact: true });
  await knopf('English').click(); ok(await knopf('New Dungeon').isVisible() && await S(() => document.documentElement.lang === 'en' && document.querySelector('#leiste button').ariaLabel === 'Hand' && document.querySelector('#leiste button:nth-of-type(2)').ariaLabel === 'Dig'), 'Startbildschirm schaltet auf Englisch');
  await knopf('Deutsch').click(); ok(await knopf('Neuer Dungeon').isVisible() && await S(() => __spiel.settings.sprache === 'de' && document.querySelector('#leiste button:nth-of-type(2)').ariaLabel === 'Graben'), 'Und zurück auf Deutsch'); }

// Erst ein kurzer Dungeon für den Start, die Wühler aus der Kopfleiste und das Kraut
await g.neu(7); await p.waitForTimeout(400);
{
  const s = await g.hud(), feld = (x, z) => p.evaluate(a => __spiel.S.map[a[1] * 64 + a[0]], [x, z]);
  ok(s.workers === 20 && s.workerCost === 1000, `Start mit ${s.workers} Wühlern, der nächste kostet ${s.workerCost}`);
  ok(await feld(36, 32) === 6 && await feld(37, 32) === 4 && await feld(28, 32) === 6 && await feld(27, 32) === 4, 'Herzraum misst 9 x 9 Felder'); await bild('t0_start');
  // Forschung: zu Beginn fünf Räume, der Rest ist gesperrt
  const zu = () => S(() => Object.entries(__spiel.app.hud.tools).filter(([, b]) => b.classList.contains('gesperrt')).map(([t]) => t)); { const l = await zu(); ok(l.length === 21 && ![1, 2, 3, 4, 5].some(k => l.includes('raum' + k)) && !l.includes('raum12'), `Am Anfang sind fünf Räume frei, ${l.length} Räume und Fallen gesperrt`); }
  await p.keyboard.press('j'); ok(await S(() => __spiel.S.tool !== 'raum8' && /Schmiede ist noch nicht erforscht/.test(document.querySelector('#meldungen').textContent)), 'Gesperrter Raum nennt den Grund'); await p.locator('#leiste button').nth(10).hover(); await p.waitForTimeout(300); texte.push(await p.innerText('body')); await bild('t0_gesperrt');
  await g.cmd(83, 1); ok(await until(() => __spiel.hud.steps === 1 && /Erforscht: Speisekammer/.test(document.querySelector('#meldungen').textContent), 4000) && (await zu()).length === 20, 'Zuerst wird die Speisekammer erforscht');
  await g.cmd(83); ok(await until(() => !document.querySelector('#leiste .gesperrt, .fallen .gesperrt'), 4000), 'Nach der Forschung ist alles frei');
  ok(await S(() => !['Schmiede', 'Alchemie', 'Forschung'].some(n => [...document.querySelectorAll('#oben button')].some(b => b.ariaLabel === n || b.title === n))), 'Kopfleiste ohne Schmiede, Alchemie und Forschung');
  await g.cmd(91, 9000); await g.cmd(85, 8); await S(() => __spiel.app.setSpeed(0));
  // Wühler vom Symbol in die Hand, Untätige zuerst, abgesetzt neben Arbeit
  await S(() => __spiel.app.setSpeed(1)); await g.cmd(1, 32, 23, 33, 23, 1); await p.locator('#oben .greif').click();
  ok(await until(() => __spiel.S.carry === 1 && __spiel.S.tool === 'hand', 4000), 'Wühler vom Symbol in die Hand genommen');
  const w = await S(() => __spiel.S.hand[0].unit); await view(32.5, 27, 9); await p.mouse.move(...await g.punkt(32, 25)); await p.waitForTimeout(400); await g.cmd(1, 34, 23, 36, 23, 1); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' });
  ok(await until(id => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i] === id) return u[i + 10] === 1 && u[i + 3] < 27; }, 8000, w), 'Abgesetzt nimmt er die nächste Arbeit im Umkreis');
  // Growroom, Trockenraum und Wirtschaft mit ihren Tasten
  await view(32.5, 30, 20); await p.keyboard.press('z'); await drag(25, 26, 27, 28); await p.keyboard.press('-'); await drag(30, 26, 33, 27); await p.keyboard.press('l'); await drag(36, 25, 40, 29);
  ok(await until(() => __spiel.S.rooms[14] === 9 && __spiel.S.rooms[15] === 8 && __spiel.S.rooms[11] === 25, 5000), 'Growroom, Trockenraum und Wirtschaft gebaut');
  await S(() => { window.k = { tick: 0 }; setInterval(() => { const u = __spiel.cur.units, k = window.k; for (let i = 0; i < u.length; i += 28) { if (u[i + 20]) k['last' + u[i + 20] % 10] = 1; if (u[i + 7] === 10) k[u[i + 1] > 15 ? 'held' : u[i + 1] === 1 ? 'wuehler' : 'truppe'] = 1; if (u[i + 27] >> 14 & 1) k.high = 1; if (u[i + 10] === 53) k.handel = 1; } k.rauch = Math.max(k.rauch ?? 0, __spiel.rauch); }, 30); __spiel.app.setSpeed(4); });
  await g.cmd(84, 30, 0); ok(await until(() => window.k.last6, 60000), 'Wühler ernten das Kraut und tragen es weg');
  ok(await until(() => { const s = __spiel.S; return s.room.some((r, i) => r === 15 && s.store[i] & 255); }, 60000), 'Frisches Kraut hängt an der Leine');
  ok(await until(() => __spiel.hud.dry > 0, 90000), 'Es trocknet');
  // Hebel mit der Hand umlegen
  await S(() => __spiel.app.setSpeed(1)); await view(31.5, 28, 8); await p.keyboard.press('h'); await p.mouse.move(...await S(() => __spiel.screen(30.52, .6, 26.88))); await p.waitForTimeout(700);
  ok(await until(() => __spiel.hebel > 0 && /Schalthebel/.test(document.querySelector('#tipp').textContent) && /Export/.test(document.querySelector('#tipp').textContent), 4000), 'Hebel zeigt seine Stellung'); await bild('t0_hebel');
  await p.mouse.down(); await p.mouse.up(); ok(await until(() => __spiel.hud.toBar === 1, 4000), 'Hebel auf Bar umgelegt');
  await S(() => __spiel.app.setSpeed(4)); ok(await until(() => __spiel.hud.jars > 0, 60000), 'Wühler bringen das Kraut in die Wirtschaft');
  await g.cmd(84, 33, 5, 80, 0); for (const q of [2, 9, 11, 13]) await g.cmd(90, q, 1, 3); await g.cmd(2, 25, 34, 28, 36, 2); await p.waitForTimeout(1500); await g.cmd(88, 200, 20); await g.cmd(84, 33, 5, 80, 0);
  ok(await until(() => window.k.truppe && window.k.high && window.k.rauch > 3, 120000), 'Kreaturen kaufen Kraut, rauchen es und sind berauscht'); ok((await g.hud()).tavern > 0, `Die Wirtschaft verdient daran (${(await g.hud()).tavern} Gold)`); await view(38, 28, 5); await p.waitForTimeout(500); await bild('t0_raucher');
  await pause(true); await g.cmd(84, 33, 5, 80, 2000); await p.waitForTimeout(300); const r = await wer('u[i + 1] === 9'); await zeigeAuf(r[0]); await p.evaluate(id => __spiel.app.zeigeAkte({ id }), r[0]);
  ok(await until(() => /Berauscht, noch/.test(document.querySelector('#akte').textContent) && /süchtig/.test(document.querySelector('#akte').textContent), 5000), 'Steckbrief nennt Rausch und Sucht'); texte.push(await p.innerText('#akte')); await p.keyboard.press('Escape'); await pause(false);
  // Wer neben Rauchern steht, wird mit gelassen
  { await S(() => __spiel.app.setSpeed(1)); const o = await S(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i + 1] === 9) return [u[i + 2] | 0, u[i + 3] | 0]; }); await g.cmd(86, 5, ...o, 2); await p.waitForTimeout(300); const n = await wer('u[i + 1] === 5'); await p.evaluate(id => __spiel.app.zeigeAkte({ id }), n[0]);
    ok(await until(() => /Gelassen, noch|Berauscht, noch/.test(document.querySelector('#akte').textContent), 15000), 'Kraut entspannt auch Umstehende'); await p.keyboard.press('Escape'); }
  // Export: Gang zur Treppe, Hebel zurück
  const [tx, tz] = await S(() => { let b; const { map, n } = __spiel.S; map.forEach((t, i) => { const x = i % n, z = i / n | 0, d = Math.hypot(x - 32, z - 32); if (t === 11 && (!b || d < b[2])) b = [x, z, d]; }); return b; });
  await g.cmd(1, Math.min(tx, 32), 31, Math.max(tx, 32), 31, 1); await g.cmd(1, tx, Math.min(31, tz), tx, Math.max(31, tz), 1); await g.cmd(1, tx + (tx < 32 ? 1 : -1), Math.min(31, tz), tx + (tx < 32 ? 1 : -1), Math.max(31, tz), 1);
  await S(() => __spiel.app.setSpeed(1)); await view(31.5, 28, 8); await p.mouse.move(...await S(() => __spiel.screen(30.52, .6, 26.88))); await p.waitForTimeout(600); await p.mouse.down(); await p.mouse.up(); ok(await until(() => __spiel.hud.toBar === 0, 4000), 'Hebel zurück auf Export'); await S(() => __spiel.app.setSpeed(4));
  ok(await until(() => { __spiel.app.cmd(84, 33, 5, 0, 0); return window.k.handel && __spiel.hud.export > 0; }, 200000), `Wühler verkaufen Kraut am Eingang der Helden (${(await g.hud()).export} Gold)`); await view(tx + .5, tz + .5, 8); await p.waitForTimeout(500); await bild('t0_export');
  await g.cmd(10); ok(await until(() => window.k.held, 60000), 'Helden rauchen am Treffpunkt'); await bild('t0_heldenrauch');
  await p.reload(); await until(() => window.__spiel?.cur && document.querySelector('dialog[open] button'), 20000);
}
if (process.env.NUR) { ok(g.fehler.length === 0, 'Keine Fehler in der Konsole ' + g.fehler.join(' | ')); await g.ende(); process.exit(bad ? 1 : 0); }
await g.neu(54); await g.cmd(83); await g.cmd(85, 5);
await p.keyboard.press('Space');
ok(await until(() => __spiel.S.speed === 0), 'Pause per Leertaste');

// Graben zum Tiefenspalt, in der Pause geplant
const h0 = await g.hud(), px = h0.portal % 64, pz = h0.portal / 64 | 0;
await view(23, 33);
await p.keyboard.press('g');
await drag(26, pz, px + 2, pz, true);
ok(await until(([a, b]) => __spiel.S.tiles[(b * 64 + a) * 4 + 2] === 1, 3000, [24, pz]), 'Grabmarkierung in der Pause');
await bild('t1_markiert');

// Einführung zeigt den Ort, unerreichbare Markierungen werden gemeldet
const c0 = await S(() => __spiel.cam.x);
await p.getByRole('button', { name: 'Zeigen' }).click(); await p.waitForTimeout(900);
ok(await S(() => __spiel.cam.x) !== c0, 'Einführung fährt zur Goldader');
ok(await S(() => { const c = document.querySelector('#karte'), d = c.getContext('2d').getImageData(104, 104, 1, 1).data; return c.offsetWidth > 100 && d[0] > 60; }), 'Minimap zeigt das Herz in der Mitte');
// Drehbare Karte: Taste und Knopf
await p.waitForTimeout(1200);
await p.keyboard.down('e'); await p.waitForTimeout(500); await p.keyboard.up('e');
const dreh = await S(() => __spiel.cam.yaw); ok(dreh < -.1, `E dreht die Draufsicht (${dreh.toFixed(2)})`);
await p.locator('#dreh button').nth(1).click(); await p.waitForTimeout(1500);
ok(await S(() => __spiel.cam.yaw) === 0, 'Knopf Gerade richtet den Blick aus');
await p.mouse.move(600, 400); await p.keyboard.down('Control'); await p.mouse.move(700, 340, { steps: 5 }); await p.keyboard.up('Control');
const [cy, ct] = await S(() => [__spiel.cam.yaw, __spiel.cam.tilt]);
ok(cy < -.3 && ct < 1, `Strg und Mausbewegung drehen und neigen (${cy.toFixed(2)}, ${ct.toFixed(2)})`);
await p.locator('#dreh button').nth(1).click(); await p.waitForTimeout(1200); await S(() => { __spiel.cam.tilt = 1.12; });
await g.cmd(1, 50, 50, 51, 50, 1);
ok(await until(() => __spiel.hud.lostMarks === 2, 3000), 'Unerreichbare Markierungen erkannt');
await g.cmd(1, 50, 50, 51, 50, 0);

// Räume mit der Maus aufziehen
await view(32.5, 32, 18);
await p.keyboard.press('1'); await drag(27, 27, 29, 29);
await p.keyboard.press('2'); await drag(35, 27, 37, 28);
await view(32.5, 36, 18);
await p.keyboard.press('3'); await drag(35, 35, 37, 37);
ok(await until(() => __spiel.S.rooms[1] === 9 && __spiel.S.rooms[2] === 6 && __spiel.S.rooms[3] === 9, 3000), 'Drei Räume gebaut');
const g1 = (await g.hud()).gold;
ok(g1 === 1200 - 225 - 240 - 450, `Baukosten stimmen (${g1} Gold übrig)`);
await bild('t2_raeume');
await p.keyboard.press('Space');
await p.keyboard.press('.'); await p.keyboard.press('.');
ok(await until(() => __spiel.S.speed === 4, 2000), 'Geschwindigkeit 4x');
// Mitschreiben: Die ersten Kreaturen können kommen, während noch Gold geschürft wird
await S(() => { window.schwur = 0; window.gelobt = 0; setInterval(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i + 16] % 100 === 15) window.schwur = Math.max(window.schwur, u[i + 17]); window.gelobt |= /Treue geschworen/.test(document.querySelector('#meldungen').textContent); }, 15); });
ok(await until(a => __spiel.S.map[a[1] * 64 + a[0]] === 6, 60000, [px + 2, pz]), 'Gang gegraben und beansprucht');

// Gold abbauen
const gold = await S(() => { let b; const { map, n } = __spiel.S; for (let i = 0; i < n * n; i++) if (map[i] === 2) { const x = i % n, z = i / n | 0, d = Math.max(Math.abs(x - 32), Math.abs(z - 32)); if (d >= 7 && (!b || d < b[2])) b = [x, z, d]; } return b; });
const sx = Math.sign(gold[0] - 32) * (Math.abs(gold[0] - 32) >= Math.abs(gold[1] - 32)), sz = sx ? 0 : Math.sign(gold[1] - 32);
await view(gold[0], gold[1] + 3);
await p.keyboard.press('g');
await drag(sx ? 32 + sx * 6 : gold[0], sz ? 32 + sz * 6 : gold[1], gold[0], gold[1], true);
ok(await until(() => __spiel.hud.mined > 0), 'Gold abgebaut');
ok(await until(() => __spiel.hud.crew >= 1, 60000), 'Kreatur durch den Spalt gekommen');
ok(await until(() => window.schwur > .5 && window.gelobt, 60000), 'Neue Kreatur schwört am Herz die Treue');
// Rechtsklick auf die Meldung führt zum Ort, Rechtsklick auf die Kachel zum Raum
await g.cmd(90, 2, 1, 1, 1); await until(() => /Treue geschworen/.test(document.querySelector('#meldungen').textContent), 30000); await view(10, 10); const ort = await S(() => [...document.querySelectorAll('#meldungen li.ort')].find(l => /geschworen/.test(l.textContent)).ort);
await p.locator('#meldungen li.ort', { hasText: 'geschworen' }).first().click({ button: 'right' });
ok(await until(o => Math.hypot(__spiel.cam.x - o[0], __spiel.cam.z - o[1]) < .1, 4000, ort), 'Rechtsklick auf die Meldung zeigt den Ort');
const kachel = r => p.locator('#leiste button').nth(2 + r);
ok(await kachel(1).locator('.zahl').textContent() === '1' && await kachel(5).locator('.zahl').isHidden(), 'Kachel zählt zusammenhängende Räume');
await kachel(3).click({ button: 'right' }); ok(await until(() => Math.hypot(__spiel.cam.x - 36.5, __spiel.cam.z - 36.5) < .1, 4000), 'Rechtsklick auf die Kachel fährt zum Raum');
await g.cmd(91, 400); await g.cmd(2, 32, 28, 32, 28, 3); await until(() => document.querySelectorAll('#leiste button .zahl')[5].textContent === '2', 4000);
const ziele = []; for (let k = 0; k < 2; k++) { await kachel(3).click({ button: 'right' }); await p.waitForTimeout(1300); ziele.push(await S(() => Math.round(__spiel.cam.z))); }
ok(ziele[0] !== ziele[1], `Reihum durch alle Räume dieser Art (${ziele})`); await g.cmd(3, 32, 28, 32, 28);

// Aufschütten und wieder aufgraben
await view(32.5, 35);
await p.keyboard.press('f');
await drag(27, 34, 27, 35);
ok(await until(() => __spiel.hud.filled >= 2 && __spiel.S.map[34 * 64 + 27] < 5), 'Zwei Felder aufgeschüttet');
await bild('t3_aufgeschuettet');
await p.keyboard.press('g');
await drag(27, 34, 27, 35, true);
ok(await until(() => __spiel.S.map[34 * 64 + 27] >= 5 && __spiel.S.map[35 * 64 + 27] >= 5), 'Aufgeschüttete Erde wieder abgegraben');

// Hand: Kreatur aufnehmen und absetzen
await p.keyboard.press(','); await p.keyboard.press(','); await p.keyboard.press('Space');
const u = await S(() => { const a = __spiel.S.units; for (let i = 0; i < a.length; i += 28) if (a[i + 1] > 1 && a[i + 1] < 16) return [a[i], a[i + 2], a[i + 3], a[i + 1]]; });
await view(u[1], u[2] + 1);
await p.keyboard.press('h');
const at = await p.evaluate(a => __spiel.screen(a[1], .22, a[2]), u);
await p.mouse.move(...at); await p.waitForTimeout(500); await p.mouse.down(); await p.mouse.up();
ok(await until(() => __spiel.S.carry > 0, 3000), 'Kreatur aufgenommen');
await view(32.5, 35);
await p.mouse.move(...await g.punkt(32, 36)); await p.waitForTimeout(300);
await bild('t4_hand');
await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' });
ok(await until(id => { const a = __spiel.S.units; for (let i = 0; i < a.length; i += 28) if (a[i] === id) return !a[i + 11] && Math.hypot(a[i + 2] - 32.5, a[i + 3] - 36.5) < .1; }, 3000, u[0]), 'Kreatur mit Rechtsklick abgesetzt');
// Leere Hand: Rechtsklick ist die Respektschelle
await zeigeAuf(u[0]); await bild('t4a_leere_hand');
await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' });
ok(await until(id => { const a = __spiel.S.units; for (let i = 0; i < a.length; i += 28) if (a[i] === id) return a[i + 27] & 2; }, 4000, u[0]), 'Respektschelle macht Beine');
// Aus der Liste direkt in die Hand, Rechtsklick zeigt den Steckbrief
await p.locator('#truppe button').first().click(); ok(await until(() => __spiel.S.carry === 1, 4000), 'Kreatur aus der Liste in die Hand genommen');
await view(32.5, 35); await p.mouse.move(...await g.punkt(32, 36)); await p.waitForTimeout(300); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); await until(() => __spiel.S.carry === 0, 4000);
await p.locator('#truppe button').first().click({ button: 'right' }); ok(await until(() => /Beziehungen/.test(document.querySelector('#akte').textContent), 5000), 'Rechtsklick in der Liste öffnet den Steckbrief'); await p.keyboard.press('Escape');
// Volle Hand, dann halten: eins nach dem anderen
await g.cmd(90, 1, 9, 1); await p.waitForTimeout(400);
const neun = await S(() => { const a = __spiel.S.units, l = []; for (let i = 0; i < a.length; i += 28) if (a[i + 1] === 1) l.push(a[i]); return l.slice(-9); });
ok(await greife(neun[0]), 'Erstes Ding in der Hand'); for (const i of neun.slice(1)) await g.cmd(4, i);
await until(() => __spiel.S.carry === 8, 4000); await p.waitForTimeout(400);
ok(await S(() => __spiel.S.carry === 8 && /Hand 8 von 8/.test(document.querySelector('#griff').textContent)), 'Hand fasst genau acht Dinge');
await view(32.5, 36, 8); await p.mouse.move(...await g.punkt(32, 36)); await p.waitForTimeout(500); await bild('t4b_volle_hand');
await p.mouse.down({ button: 'right' }); ok(await until(() => __spiel.S.carry === 0, 15000), 'Rechte Taste halten leert die Hand'); await p.mouse.up({ button: 'right' });
// Fragezeichen und Steckbrief
await p.keyboard.press('i'); await p.mouse.move(...await g.punkt(32, 36)); await p.waitForTimeout(500);
ok(/Adern verbinden|Beanspruchter Boden/.test(await p.textContent('#tipp')) || await S(() => __spiel.unitHover > 0), 'Fragezeichen erklärt das Feld'); await bild('t4c_frage');
await g.cmd(90, 5, 2, 1); await p.waitForTimeout(400); await pause(true);
const tint = await S(() => { const a = __spiel.S.units, l = []; for (let i = 0; i < a.length; i += 28) if (a[i + 1] === 5) l.push(a[i]); return l; });
await zeigeAuf(tint[0]); const wen = await S(() => __spiel.unitHover); await g.cmd(99, wen, 1, 30, 80, tint.find(t => t !== wen)); await g.cmd(99, wen, 1, 30, -80, u[0]); await p.waitForTimeout(300); await p.mouse.down(); await p.mouse.up();
ok(await until(() => /Beziehungen/.test(document.querySelector('#akte').textContent), 5000) && await S(() => /unzertrennlich/.test(document.querySelector('#akte').textContent) && /Todfeind/.test(document.querySelector('#akte').textContent)), 'Steckbrief mit Freund und Feind');
await p.waitForTimeout(600); await bild('t4d_steckbrief'); texte.push(await p.innerText('#akte'));
ok(await S(() => __spiel.folgt > 0), 'Ansicht folgt der Kreatur');
await g.cmd(91, 2000); await p.waitForTimeout(300); await p.locator('#akte button', { hasText: 'Zulage' }).click();
ok(await until(id => { const a = __spiel.S.units; for (let i = 0; i < a.length; i += 28) if (a[i] === id) return a[i + 25] === 0; }, 4000, wen), 'Zulage erfüllt den Wunsch'); await pause(false);
await p.mouse.move(640, 330); await p.keyboard.down('d'); await p.waitForTimeout(400); await p.keyboard.up('d'); ok(await S(() => __spiel.folgt === 0), 'Eigenes Lenken löst die Verfolgung');
await p.keyboard.press('Escape'); ok(await p.locator('#akte').isHidden() && await S(() => !document.querySelector('dialog[open]')), 'Escape schließt den Steckbrief');
await p.keyboard.press('Space');

// Lord steuern, mitten im laufenden Spiel
// Ab hier mitschreiben: Eine Gruppe kann schon vor dem Ruf kommen
await S(() => { window.puls = 0; window.not = 0; setInterval(() => { if (__spiel.cur.trace) window.puls = Math.max(window.puls, __spiel.cur.trace.filter(v => v > 0).length); window.not = Math.max(window.not, __spiel.hud.danger); }, 20); });
await p.keyboard.press('v');
ok(await until(() => __spiel.blend === 1 && __spiel.hud.lord === 1, 8000), 'Verfolgerkamera erreicht');
const p0 = await S(() => [__spiel.cur.units[2], __spiel.cur.units[3]]);
await p.keyboard.down('d'); await p.waitForTimeout(900); await p.keyboard.up('d');
const p1 = await S(() => [__spiel.cur.units[2], __spiel.cur.units[3]]);
ok(p1[0] < p0[0] - .7, `Lord läuft nach rechts (${p0.map(v => v.toFixed(1))} nach ${p1.map(v => v.toFixed(1))})`);
await p.mouse.move(640, 360); await p.mouse.down(); await p.mouse.up();
await p.waitForTimeout(400);
let yaw = await S(() => __spiel.look.yaw);
await p.keyboard.down('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.up('ArrowRight');
ok(await S(() => __spiel.look.yaw) < yaw, 'Pfeiltaste dreht den Blick');
// Headless-Chromium meldet bei eingefangener Maus keine brauchbaren Bewegungen, deshalb hier als Ereignis
yaw = await S(() => __spiel.look.yaw);
await S(() => document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 5, clientX: 640, clientY: 360 })));
ok(await S(() => __spiel.look.yaw) !== yaw, 'Blick folgt der Maus');
for (let q = 0; q < 3 && !(await until(() => __spiel.hud.mana < 95, q ? 2500 : 10)); q++) await p.keyboard.press('1');
ok(await until(() => __spiel.hud.mana < 95, 2500), 'Feuerstoß verbraucht Mana');
// Kampfhandlungen über die echten Tasten, in Zeitlupe, damit jeder Zustand sichtbar wird
await S(() => __spiel.app.setSpeed(.3));
// Handlungen im Takt der Simulation mitschreiben: Ein stockendes Bild würde kurze verpassen
await S(() => { window.taten = []; window.matt = 0; setInterval(() => { window.taten.push(__spiel.cur.units[16]); if (__spiel.hud.stam < __spiel.hud.stamMax) window.matt = 1; }, 15); });
const ruhe = async () => { await until(() => __spiel.cur.units[16] === 0, 15000); await S(() => { window.taten = []; }); }, tut = a => until(a => window.taten.some(t => t % 100 === a), 6000, a);
await ruhe(); await p.mouse.down(); await p.mouse.up();
ok(await tut(1), 'Linksklick: Hieb'); ok(await until(() => window.matt, 1500), 'Hieb kostet Ausdauer');
await ruhe(); await p.mouse.down({ button: 'right' }); ok(await tut(4), 'Rechte Maustaste blockt'); await p.mouse.up({ button: 'right' });
await ruhe(); await p.keyboard.press('Space'); ok(await tut(3), 'Leertaste rollt');
await ruhe(); await p.keyboard.press('e'); ok(await tut(2), 'Schwerer Hieb');
await ruhe(); await p.keyboard.press('c'); ok(await until(() => window.taten.includes(3001), 6000), 'Tritt');
await S(() => { window.spur = 0; setInterval(() => window.spur = Math.max(window.spur, __spiel.G.spuren.n), 10); });
await ruhe(); await p.keyboard.down('e'); ok(await until(() => __spiel.cur.units[23] % 2 > .9, 15000), 'Gehaltener schwerer Hieb lädt sich auf'); await p.keyboard.up('e');
for (let k = 0; k < 4 && !(await until(() => window.spur > 0, 4000)); k++) { await ruhe(); await p.keyboard.press('e'); }
ok(await S(() => window.spur > 0), 'Klingenspur beim Schlag');
await ruhe(); await p.keyboard.press('f'); ok(await tut(5), 'Parade');
await until(() => __spiel.hud.mana >= 30, 60000); await ruhe(); await p.keyboard.press('x'); ok(await until(() => window.taten.some(t => (t / 100 | 0) >= 47 && ((t / 100 | 0) - 47) % 4 === 3), 6000), 'Waffenkunst'); ok(await S(() => /Mondsichel/.test(document.querySelector('#lord').textContent)), 'Anzeige nennt die Waffenkunst');
ok(await S(() => { const m = __spiel.S.moves; return m.length === 69 * 3 + 29 && m[69 * 3] > .7; }), 'Reichweiten der Bewegungen liegen vor');
await ruhe();
// Gegner fixieren und besiegen
// Drehen, bis vor dem Lord Platz für den Gegner ist
await S(() => __spiel.app.setSpeed(.3));
// Nur wer nah vor dem Lord steht, zählt: Eine Gruppe kann zugleich am Eingang ankommen
const davor = () => { const u = __spiel.cur.units; for (let i = 28; i < u.length; i += 28) if (u[i + 1] > 15 && Math.hypot(u[i + 2] - u[2], u[i + 3] - u[3]) < 4) return true; };
for (let k = 0; k < 10; k++) {
  await g.cmd(95, 16, 1, 1);
  if (await until(davor, 2500)) break;
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(450); await p.keyboard.up('ArrowRight');
  await p.keyboard.down('w'); await p.waitForTimeout(250); await p.keyboard.up('w'); await p.waitForTimeout(200);
}
// Verbündete können ihm zuvorkommen, dann kommt ein neuer Gegner
let ziel = 0;
for (let k = 0; k < 9 && !ziel; k++) { if (!(await S(davor))) { await g.cmd(95, 16, 1, 1); await until(davor, 2500); } if (!(await S(() => __spiel.S.lock))) await p.keyboard.press('q'); if (await until(() => __spiel.S.lock > 0 && document.querySelector('#kreuz').classList.contains('ziel'), 1500)) ziel = await S(() => __spiel.S.lock); }
ok(ziel > 0, 'Ziel fixiert'); await S(() => __spiel.app.setSpeed(1));
await bild('t5b_kampf');
const lebt = () => p.evaluate(id => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i] === id) return u[i + 10] !== 22; return false; }, ziel);
for (let k = 0; k < 60 && await lebt(); k++) { if (await S(() => __spiel.S.lock)) await p.keyboard.down('w'); else { await p.keyboard.up('w'); await p.keyboard.press('q'); } await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(260); }
await p.keyboard.up('w');
ok(!(await lebt()) && await until(id => __spiel.S.lock !== id, 2000, ziel), 'Gegner im Zweikampf besiegt, Fixierung gelöst');
await bild('t5_ego');
// Stirbt der Lord im Gedränge, geht es weiter, sobald er zurück ist
for (let k = 0; k < 40 && !(await S(() => __spiel.S.ego && __spiel.hud.lord === 1)); k++) { if (await S(() => __spiel.hud.lord !== 3 && !__spiel.S.ego)) await p.keyboard.press('v'); await p.waitForTimeout(2500); }
await until(() => __spiel.hud.heroes === 0, 30000); for (let k = 0; k < 3 && await S(() => __spiel.hud.lordHp < __spiel.hud.lordMax * .7); k++) { await p.keyboard.press('r'); await p.waitForTimeout(2500); }
// Todesstoß: Anführer mit einem Hauch Leben
await S(() => { window.sz = { w: 0, blut: 0, hp: 1e9 }; setInterval(() => { if (__spiel.hud.finale >= 0) { window.sz.w = Math.max(window.sz.w, __spiel.szene.w); window.sz.blut = Math.max(window.sz.blut, __spiel.hud.finale); window.sz.hp = Math.min(window.sz.hp, __spiel.hud.lordHp); } }, 15); });
for (let k = 0; k < 14; k++) { await g.cmd(95, 24, 1, 1); if (await until(davor, 2500)) break; await p.keyboard.down('ArrowRight'); await p.waitForTimeout(450); await p.keyboard.up('ArrowRight'); await p.keyboard.down('w'); await p.waitForTimeout(400); await p.keyboard.up('w'); await p.waitForTimeout(300); }
await g.cmd(98, 1, 100); await p.keyboard.press('q');
// Sobald die Szene läuft: wild klicken und alle Tasten zum Abbrechen drücken. Als Ereignisse im Browser, denn echte Eingaben quittiert er hier erst nach über einer Sekunde.
await S(() => { const iv = setInterval(() => {
  const s = __spiel.szene; if (!s.an || s.w < .5 || !__spiel.S.ego) return;
  clearInterval(iv); const c = document.querySelector('#view');
  for (let k = 0; k < 5; k++) { for (const t of ['mousedown', 'mouseup']) c.dispatchEvent(new MouseEvent(t, { button: 0, bubbles: true })); for (const code of ['KeyV', 'Escape', 'Space', 'KeyP', 'KeyR']) for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code, key: code, cancelable: true })); }
  setTimeout(() => window.stoerung = { szene: 1, an: s.an, ego: __spiel.S.ego, fenster: !!document.querySelector('dialog[open]'), tempo: __spiel.S.speed }, 600);
}, 15); });
for (let k = 0; k < 90 && !(await S(() => window.sz.blut > 0)); k++) { if (!(await S(() => __spiel.S.lock))) { await p.keyboard.up('w'); await roh.press('q'); await p.waitForTimeout(150); } if (await S(() => __spiel.S.lock)) await roh.down('w'); await roh.mausdown(); await p.mouse.up(); await p.waitForTimeout(200); }
await p.keyboard.up('w');
ok(await until(() => window.stoerung?.szene, 12000), 'Todesstoß beginnt');
ok(await S(() => window.stoerung?.an && window.stoerung.ego && !window.stoerung.fenster && window.stoerung.tempo > 0), 'Todesstoß lässt sich nicht abbrechen');
ok(await until(() => window.sz.blut > .5, 12000), 'Todesstoß am Anführer läuft'); ok(await until(() => __spiel.szene.rund?.t > 1 || __spiel.szene.vor > 6, 40000), 'Kamera fährt um den letzten Treffer herum'); await bild('t5c_todesstoss');
// Nur das Opfer muss weg sein, eine zweite Gruppe darf schon unterwegs sein
const opfer = await S(() => __spiel.szene.opfer), vorbei = await until(o => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i] === o) return false; return __spiel.hud.finale < 0; }, 20000, opfer), stand = await S(() => ({ ...window.sz, helden: __spiel.hud.heroes }));
ok(vorbei && stand.w > .3 && stand.hp > 1, `Szene mit eigener Kamera bis zum Ende, Lord unverletzt (${JSON.stringify(stand)})`);
await p.keyboard.press('v');
ok(await until(() => __spiel.hud.lord !== 1, 3000), 'Lord kehrt zum Thron zurück');
// Derselbe Todesstoß in der Draufsicht: Kamera fliegt heran und wieder zurück
await S(() => { __spiel.app.setSpeed(1); window.oben = { w: 0, rund: 0, tief: 99 }; setInterval(() => { const s = __spiel.szene; if (s.an && !__spiel.S.ego) { window.oben.w = Math.max(window.oben.w, s.w); window.oben.rund = Math.max(window.oben.rund, s.rund?.t ?? 0); } }, 15); });
await g.cmd(90, 9, 3, 9);
for (let k = 0; k < 8 && !(await S(() => __spiel.szene.an)); k++) { await g.cmd(95, 24, 1, 1); await g.cmd(98, 2, 100); if (await until(() => __spiel.szene.an && !__spiel.S.ego, 9000)) break; }
ok(await until(() => window.oben.rund > .8, 40000), 'Todesstoß mit Kamerafahrt auch in der Draufsicht'); await bild('t5d_draufsicht');
await S(() => __spiel.app.setSpeed(0)); ok(await until(() => !__spiel.szene.an, 5000), 'Pause im selben Augenblick sperrt nichts'); await S(() => __spiel.app.setSpeed(1));
ok(await until(() => !__spiel.szene.an && __spiel.szene.w === 0 && !__spiel.S.ego && __spiel.S.speed === 1, 40000) && await S(() => window.oben.w === 1), 'Danach zurück in die Draufsicht');
ok(await until(() => __spiel.hud.lord === 0, 30000), 'Lord sitzt wieder auf dem Thron');

// Angriff überstehen
await p.keyboard.press('.'); await p.keyboard.press('.');
await until(() => __spiel.hud.crew >= 2, 60000);
if (!(await g.hud()).heroes) {
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Heldengruppe jetzt rufen' }).click();
}
ok(await until(() => __spiel.hud.heroes > 0, 5000), 'Heldengruppe kommt');
const zwei0 = (await g.hud()).bands; await g.cmd(10);
ok(await until(n => __spiel.hud.bands > n, 5000, zwei0), 'Zweite Gruppe kommt, während die erste noch da ist');
ok(await until(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i + 10] === 48) return true; }, 5000), 'Helden sammeln sich am Eingang');
ok(await until(() => /sammeln|Eingang|im Dungeon/.test(document.querySelector('#warnung').textContent), 3000) && await until(() => /ziehen los|zieht los/.test(document.querySelector('#meldungen').textContent), 30000), 'Danach ziehen sie los');
ok(await until(() => window.puls > 6, 60000), 'Schwarze Pulse laufen vom Helden zum Herz'); await bild('t6a_pulse');
ok(await until(() => __spiel.hud.slain > 0 && __spiel.hud.heroes === 0, 120000), 'Angriff überstanden');
await bild('t6_nach_angriff');
const h1 = await g.hud();
ok(h1.heart > 0 && !h1.over, `Herz steht (${Math.round(h1.heart)})`);

// 1x läuft in der Draufsicht mit 80 %
await S(() => { __spiel.app.setSpeed(1); }); await p.waitForTimeout(300); const tk = await S(() => [performance.now(), __spiel.hud.tick]); await p.waitForTimeout(4000); const tl = await S(() => [performance.now(), __spiel.hud.tick]), rate = (tl[1] - tk[1]) / (tl[0] - tk[0]) * 1000;
ok(rate > 13 && rate < 17.5, `Grundtempo ${rate.toFixed(1)} Ticks je Sekunde`); await S(() => __spiel.app.setSpeed(4));
// Fallen und Tür setzen
await g.cmd(92, 30); await g.cmd(91, 4000);
await view(32.5, 36, 18);
await p.keyboard.press('o'); ok(await p.locator('.fallen').isVisible() && await p.locator('.fallen button').count() === 11, 'Fallen, Türen und Barrikaden in eigener Auswahl'); await bild('t6b_fallen');
await p.keyboard.press('8'); await drag(31, 37, 33, 37);
await p.keyboard.press('6'); await drag(36, 30, 37, 33);
await view(25, 33);
await p.keyboard.press('n'); await drag(25, pz, 25, pz);
ok(await until(() => __spiel.S.rooms.fallen === 4 && __spiel.S.rooms[6] === 8, 4000), 'Drei Stachelplatten, eine Tür und ein Gefängnis gesetzt');
ok(await until(a => __spiel.S.map[a * 64 + 25] === 12, 60000, pz), 'Wühler haben die Tür eingebaut');
await view(32.5, 36, 14); let feld = 30;
for (const [t, k] of [['F6', 6], ['F7', 7], ['F8', 8], ['F9', 9]]) { for (let q = 0; q < 3 && !(await until(a => __spiel.S.trap[36 * 64 + a[0]] === a[1], q ? 1500 : 10, [feld, k])); q++) { await p.keyboard.press(t); await p.mouse.move(...await g.punkt(feld, 36)); await p.waitForTimeout(300); await drag(feld, 36, feld, 36); } feld += feld === 31 ? 2 : 1; }
ok(await until(() => [[30, 6], [31, 7], [33, 8], [34, 9]].every(([x, k]) => __spiel.S.trap[36 * 64 + x] === k), 4000), 'Feuerballkanone, Eisplatte, Blitzwerfer und Kanone gesetzt');
ok(await until(() => [30, 31, 33, 34].every(x => __spiel.S.trapT[36 * 64 + x] < 65534), 60000), 'Wühler haben sie aufgebaut');
await p.keyboard.press('h'); ok(await p.locator('.fallen').isHidden(), 'Auswahl schließt sich mit dem nächsten Werkzeug');
await S(() => { window.schuss = 0; setInterval(() => { for (let i = 0; i < __spiel.cur.shots.length; i += 5) window.schuss = Math.max(window.schuss, __spiel.cur.shots[i + 4]); }, 15); });
await g.cmd(87); await S(() => __spiel.app.setSpeed(1)); await g.cmd(86, 23, 28, 36, 5); await g.cmd(86, 23, 35, 34, 5); let gefeuert = await until(() => window.schuss >= 30 && [8, 6, 9].some(k => [...__spiel.S.trapT].some((v, i) => __spiel.S.trap[i] === k && v > 0 && v < 65534)), 30000);
await S(() => __spiel.app.setSpeed(4));
ok(gefeuert, 'Geschütze feuern auf Helden');
await until(() => __spiel.hud.heroes === 0, 120000); await g.cmd(3, 30, 36, 34, 36); await S(() => __spiel.app.setSpeed(4));

// Wirtschaft: neue Räume mit ihren Tasten, danach läuft alles von selbst
await g.cmd(91, 6000); await view(32.5, 32, 18);
await p.keyboard.press('j'); await drag(27, 30, 28, 32);
await p.keyboard.press('k'); await drag(30, 27, 33, 28);
await p.keyboard.press('l'); await drag(35, 34, 37, 34);
ok(await until(() => __spiel.S.rooms[11] === 3, 4000) && (await g.hud()).barOpen === 0, 'Kleine Wirtschaft bleibt geschlossen'); await g.cmd(3, 35, 34, 37, 34); await g.cmd(85, 10); await p.waitForTimeout(600);
await view(32.5, 36, 18); await p.keyboard.press('u'); await drag(29, 36, 30, 37); await view(31, 38.5, 15); await p.keyboard.press('l'); await drag(28, 38, 33, 42);
ok(await until(() => [8, 9, 10, 11].every(r => __spiel.S.rooms[r] >= 4), 6000), 'Schmiede, Waffenkammer, Speisekammer und Wirtschaft gebaut');
ok(await until(() => __spiel.hud.barOpen >= 25 && [3, 4, 5, 6].every(k => __spiel.S.bar.some(b => (b & 15) === k)), 4000), 'Ab 5 x 5 Feldern steht ein Tresen mit Regal, Fässern, Kessel und Grill');
await g.cmd(90, 6, 2, 4);
// In jedem Schnappschuss nachsehen, was getragen wird und was in den Räumen steht
await S(() => { window.gesehen = {}; setInterval(() => { const u = __spiel.cur.units, s = __spiel.S, h = __spiel.hud, w = window.gesehen; for (let i = 0; i < u.length; i += 28) { if (u[i + 20]) w['last' + u[i + 20] % 10] = 1; w['tut' + u[i + 10]] = 1; if (u[i + 10] === 51 && u[i + 1] === 1) w.magd = 1; if (u[i + 10] === 56) w.tresen = 1; if (u[i + 10] === 50) w['bar' + u[i + 7]] = 1; } if (h.meals) w.mahl = 1; if (s.items.some(i => i.at)) w.haken = 1; }, 60); });
ok(await until(() => window.gesehen.haken, 200000), 'Geschmiedetes hängt in der Waffenkammer');
ok(await until(() => window.gesehen.last1, 90000), 'Wühler tragen Ausrüstung');
ok(await until(() => window.gesehen.last2 && window.gesehen.mahl, 200000), 'Pilze getragen und gekocht');
await g.cmd(88, 120, 20); ok(await until(() => window.gesehen.magd && window.gesehen.bar6 && window.gesehen.bar8, 200000), 'Kreaturen sitzen in der Wirtschaft, trinken und werden bedient'); ok(await until(() => window.gesehen.tresen, 60000), 'Wühler holen Bestellungen am Tresen ab');
ok(await until(() => __spiel.hud.tavern > 0, 60000), `Die Wirtschaft nimmt Gold ein (${(await g.hud()).tavern})`);
// Hebel an der Schmiede
{ await S(() => __spiel.app.setSpeed(1)); const h = await S(() => __spiel.stand().hebel.find(h => h[3] === 2)); ok(h, 'Hebel an der Schmiede'); const leg = async an => { for (let q = 0; q < 3; q++) { await view(h[1], h[2], 7); await p.keyboard.press('h'); await p.mouse.move(...await S(h => __spiel.screen(h[1], .7, h[2]), h)); await p.waitForTimeout(500); texte.push(await p.innerText('#tipp')); await p.mouse.down(); await p.mouse.up(); if (await until(a => __spiel.hud.forgeOff === a, 2500, an)) return true; } return false; };
  ok(await leg(1) && await until(() => /Schmieden stehen still/.test(document.querySelector('#meldungen').textContent), 4000), 'Hand schaltet die Schmieden ab'); await bild('t8a_schmiedehebel'); ok(await leg(0), 'Und wieder an'); await S(() => __spiel.app.setSpeed(4)); }
await bild('t8a_wirtschaft');

// Gefangene, Bekanntheit, Ausrüstung
await g.cmd(90, 2, 8, 6); await g.cmd(90, 22, 4, 1);
const inZelle = 'u[i + 1] > 15 && u[i + 10] === 23 && !u[i + 11]', zwei = () => { const u = __spiel.cur.units; let k = 0; for (let i = 0; i < u.length; i += 28) k += u[i + 1] > 15 && u[i + 10] === 23; return k >= 2; };
ok(await until(zwei, 150000), 'Helden sitzen im Gefängnis');
await view(36, 33, 10); await bild('t8_gefaengnis');
ok(await S(() => !/Freilassen|Nahrung|Foltern|Opfer/.test(document.querySelector('#zellen').textContent)), 'Gefangenenliste ohne Aktionsknöpfe');
const ruf = (await g.hud()).fame;
await g.cmd(91, 1000); await view(32.5, 32, 18); await p.keyboard.press('7'); await drag(29, 30, 29, 32); ok(await until(() => __spiel.S.rooms[7] === 3, 4000), 'Schlachterei gebaut');
ok(await trage((await wer(inZelle))[0], 29, 31), 'Gefangener in die Schlachterei getragen');
ok(await until(() => /wurde geschlachtet/.test(document.querySelector('#meldungen').textContent), 5000), 'Gefangener ist jetzt Fleisch');
ok(await S(() => __spiel.S.store[30 * 64 + 29] + __spiel.S.store[31 * 64 + 29] + __spiel.S.store[32 * 64 + 29] >= 256), 'Fleisch hängt in der Schlachterei');
// Eigene Kreatur schlachten: Der Freund tobt
await g.cmd(90, 3, 2, 1); await p.waitForTimeout(400); const paar = await S(() => { const a = __spiel.S.units, l = []; for (let i = 0; i < a.length; i += 28) if (a[i + 1] === 3) l.push(a[i]); return l.slice(-2); });
await g.cmd(99, paar[0], 0, 0, 90, paar[1]); await p.waitForTimeout(200); ok((await g.cmd(94, 1, 3, 1), await trage(paar[1], 29, 31)), 'Eigene Kreatur in die Schlachterei geworfen');
ok(await until(() => /außer sich/.test(document.querySelector('#meldungen').textContent), 5000), 'Ihr Freund ist außer sich'); await view(30, 32, 6); await p.waitForTimeout(500); await bild('t8b_schlachterei');
ok(await trage((await wer(inZelle))[0], 32, 35), 'Gefangener auf freien Boden gesetzt');
ok(await until(() => { const r = __spiel.S.rumours; for (let i = 0; i < r.length; i += 3) if (r[i] === 2) return r[i + 1] > 1; }, 90000), `Freigelassener erhöht die Bekanntheit (vorher ${ruf.toFixed(1)}, jetzt ${(await g.hud()).fame.toFixed(1)})`);
ok(await until(() => __spiel.app.hud.fameLines().some(l => /Freigelassene Helden/.test(l)), 4000), 'HUD nennt den Grund');
ok(await until(() => __spiel.S.items.length > 2, 60000), 'Ausrüstung erbeutet');
const trug = await S(() => __spiel.S.items.filter(i => i.worn).map(i => i.id).join());
await p.keyboard.press('b');
// Eine Kreatur kann dem Lord das Stück wegschnappen, dann kommt ein neues
const angelegt = ms => until(t => __spiel.S.items.filter(i => i.worn).map(i => i.id).join() !== t, ms, trug);
for (let q = 0; q < 3 && !(await angelegt(10)); q++) { if (q) { await p.getByRole('button', { name: 'Schließen' }).click(); await g.cmd(94, 1, 2, 1); await p.waitForTimeout(600); await p.keyboard.press('b'); } const b = p.getByRole('button', { name: 'Anlegen' }).first(); if (await b.waitFor({ timeout: 4000 }).then(() => true, () => false)) await b.click(); await angelegt(3000); }
ok(await angelegt(1000), 'Beutestück angelegt');
await bild('t9_ausruestung');
ok(await p.getByRole('button', { name: 'Kreaturen', exact: true }).count() === 0 && /bedienen sich selbst/.test(await p.textContent('dialog[open]')), 'Ausrüstung zeigt nur den Lord');
texte.push(await p.innerText('body'));
await p.getByRole('button', { name: 'Schließen' }).click();

// Folterkammer
await g.cmd(91, 9000); await g.cmd(90, 5, 2, 4); await g.cmd(90, 8, 1, 4);
await view(32.5, 35, 18);
for (const [t, r, k, ...f] of [['p', 13, 6, 27, 35, 28, 37]]) for (let q = 0; q < 3 && !(await until(a => __spiel.S.rooms[a[0]] === a[1], q ? 2000 : 10, [r, k])); q++) { await S(() => document.querySelector('#meldungen').replaceChildren()); await p.keyboard.press(t); await drag(...f); }
ok(await until(() => __spiel.S.rooms[13] === 6, 5000), 'Folterkammer gebaut');
await p.keyboard.press('3'); await p.keyboard.press('h');
await g.cmd(90, 16, 3, 1);
ok(await until(zwei, 150000), 'Zwei Gefangene für die neuen Räume');
await S(() => { window.bank = 0; setInterval(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i + 10] === 41 && u[i + 1] > 15 && __spiel.S.room[(u[i + 3] | 0) * 64 + (u[i + 2] | 0)] === 13) window.bank = 1; }, 40); });
ok(await trage((await wer(inZelle))[0], 27, 36) && await until(() => window.bank, 8000), 'Gefangener mit der Hand auf ein Foltergerät gesetzt'); await view(28, 36, 5); await p.waitForTimeout(500); await bild('t10_folter');
ok(await until(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) if (u[i + 1] > 15 && u[i + 22] & 8) return true; }, 120000), 'Gefangener ist gebrochen');
ok(await trage((await wer('u[i + 1] > 15 && u[i + 22] & 8'))[0], 32, 35), 'Gebrochenen freigelassen');
ok(await until(() => /schwört Rache|mag nicht mehr nach Hause|keiner hören will/.test(document.querySelector('#meldungen').textContent), 120000), 'Freilassen hat eine Folge');

// Schwierigkeit: Friedlich beendet laufende Angriffe
await g.cmd(90, 16, 3, 1);
await until(() => __spiel.hud.heroes >= 3, 5000);
await p.keyboard.press('Escape');
await p.getByRole('button', { name: /Schwierigkeit/ }).click();
await p.getByRole('button', { name: 'Wählen' }).first().click();
ok(await until(() => __spiel.hud.difficulty === 0 && __spiel.hud.heroes === 0, 4000), 'Friedlich: Helden ziehen sofort ab');
await p.waitForTimeout(200);
await p.getByRole('button', { name: 'Wählen' }).nth(1).click();
ok(await until(() => __spiel.hud.difficulty === 2, 3000), 'Zurück auf Normal');
await p.waitForTimeout(200);
await p.getByRole('button', { name: 'Zurück', exact: true }).click();
await p.getByRole('button', { name: 'Weiterspielen' }).click();

// Speichern, weiterspielen, laden
await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Spielstände' }).click();
await p.locator('dialog input[aria-label=Name]').fill('Testlauf');
await p.getByRole('button', { name: 'Speichern', exact: true }).click();
await p.getByText('Testlauf').waitFor();
texte.push(await p.innerText('body'));
const saved = await g.hud();
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportieren' }).first().click()]);
const file = await dl.path(), size = readFileSync(file).length;
ok(size > 10000, `Export als Datei (${dl.suggestedFilename()}, ${size} Byte)`);
await p.getByRole('button', { name: 'Zurück', exact: true }).click();
await p.getByRole('button', { name: 'Weiterspielen' }).click();
await until(t => __spiel.hud.tick > t + 200, 20000, saved.tick);
await p.reload();
await p.getByRole('button', { name: 'Fortsetzen' }).click();
ok(await until(() => __spiel.app.started, 8000), 'Nach Neuladen der Seite fortgesetzt');
const back = await g.hud();
ok(back.tick >= saved.tick && back.tick < saved.tick + 60 && back.slain === saved.slain, `Stand stimmt (Tick ${saved.tick}, geladen ${back.tick})`);
await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Spielstände' }).click();
await p.locator('dialog input[type=file]').setInputFiles({ name: 'kopie.dungeon', mimeType: 'application/octet-stream', buffer: readFileSync(file) });
ok(await until(() => !document.querySelector('dialog[open]') && __spiel.S.speed > 0, 5000), 'Import aus Datei');

// Stände anderer Fassungen werden mit Meldung abgelehnt, das laufende Spiel bleibt
await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Spielstände' }).click();
const alt = readFileSync(file); alt[4]--; let summe = 0x811c9dc5;
for (const v of alt.subarray(0, -4)) summe = Math.imul(summe ^ v, 0x01000193) >>> 0;
alt.writeUInt32LE(summe, alt.length - 4);
await p.locator('dialog input[type=file]').setInputFiles({ name: 'alt.dungeon', mimeType: 'application/octet-stream', buffer: alt });
ok(await until(() => /kein lesbarer Spielstand/.test(document.body.innerText), 5000) && (await g.hud()).tick >= saved.tick, 'Stand aus anderer Fassung wird abgelehnt');
await p.reload(); await p.getByRole('button', { name: 'Fortsetzen' }).click(); await until(() => __spiel.app.started, 8000);
if (await S(() => !!document.querySelector('dialog[open]'))) await p.keyboard.press('Escape');

// Schmales Fenster: Alle Werkzeuge bleiben erreichbar
for (const [w, k] of [[1200, 700], [1000, 700], [820, 640]]) {
  await p.setViewportSize({ width: w, height: k }); await S(() => __spiel.app.hud.klappe(true)); await p.waitForTimeout(300);
  ok(await S(() => [...document.querySelectorAll('#leiste button, #oben button')].filter(b => b.offsetWidth).every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), `Leisten passen in ${w} x ${k}`);
}
await bild('t11_schmal'); await S(() => __spiel.app.hud.klappe(false)); await p.setViewportSize({ width: 1280, height: 720 });

// Banner setzen, sammeln, aufheben
await S(() => { window.arten = new Set(); window.tun = new Set(); window.lage = 0; setInterval(() => { const u = __spiel.cur.units; for (let i = 0; i < u.length; i += 28) { window.arten.add(u[i + 1]); window.tun.add(u[i + 10]); window.lage |= u[i + 22] & ~31; } }, 30); });
await g.cmd(91, 9000); for (const k of [2, 4, 9]) await g.cmd(90, k, 6, 9); for (const k of [10, 11]) await g.cmd(90, k, 3, 9); for (const k of [4, 5, 12, 13]) await g.cmd(90, k, 1, 9);
await view(32.5, 36, 14); await p.keyboard.press('y'); await p.mouse.move(...await g.punkt(32, 37)); await p.waitForTimeout(200); await p.mouse.down(); await p.mouse.up();
ok(await until(() => __spiel.hud.banner === 37 * 64 + 32, 4000), 'Banner gesetzt');
ok(await until(() => { const u = __spiel.cur.units; let k = 0; for (let i = 0; i < u.length; i += 28) k += u[i + 10] === 46 && Math.hypot(u[i + 2] - 32.5, u[i + 3] - 37.5) < 4.5; return k >= 4; }, 60000), 'Kreaturen sammeln sich am Banner'); await view(32.5, 38, 5); await p.waitForTimeout(600); await bild('t12_banner');
await view(32.5, 36, 14); await p.mouse.move(...await g.punkt(32, 37)); await p.waitForTimeout(200); await p.mouse.down(); await p.mouse.up();
ok(await until(() => __spiel.hud.banner === 0, 4000), 'Banner wieder eingeholt'); await p.keyboard.press('h');

// Alle neuen Heldenarten gegen die neue Truppe
for (const k of [23, 24, 25, 26, 27, 28]) await g.cmd(95, k, 1, 2);
await g.cmd(90, 23, 3, 1); await g.cmd(90, 24, 1, 2); await g.cmd(90, 25, 1, 2); await g.cmd(90, 26, 1, 2); await g.cmd(90, 27, 1, 2);
await p.waitForTimeout(700); await bild('t13_neue_helden');
ok(await until(() => __spiel.hud.heroes === 0, 200000), 'Neue Helden besiegt');
const arten = await S(() => [4, 5, 9, 10, 11, 12, 13, 23, 24, 25, 26, 27, 28].filter(k => !window.arten.has(k)));
ok(!arten.length, 'Alle Kreaturen und Helden waren im Spiel ' + arten.join());
ok(await S(() => (window.lage & 64) && (window.lage & 384)), 'Segen, Fluch oder Blutrausch werden angezeigt');

// Erzfeind und Trophäe
await g.cmd(91, 9000);
await until(() => __spiel.hud.heroes === 0, 120000);
await g.cmd(93, 6); await g.cmd(10);
ok(await until(() => __spiel.hud.nemesis > 0, 5000), 'Siebte Gruppe bringt einen Erzfeind');
ok(/Erzfeind im Anmarsch/.test(await p.textContent('#meldungen')), 'Erzfeind wird mit Namen angekündigt');
await p.keyboard.press('.'); await p.keyboard.press('.');
ok(await until(() => __spiel.hud.trophies > 0, 150000), 'Trophäe erbeutet');
await p.locator('#oben [role=button]').click();
ok(await until(() => /Trophäen/.test(document.querySelector('dialog').textContent), 4000) && await p.getByRole('button', { name: 'Ausbauen' }).count() === 0 && (await g.hud()).heartMax === 2500, 'Herz zeigt Leben und Trophäen, kein Ausbau'); await p.getByRole('button', { name: 'Schließen' }).click();

// Gleiche Rechnung in allen Varianten
const hash = await S(() => __spiel.hash(1500));
ok(hash.basis === hash.one && hash.one === hash.many, `Determinismus: ohne Threads und SIMD ${hash.basis}, ein Thread ${hash.one}, Pool ${hash.many}`);

// Schleife 14: Namen, Barrikaden, Bauteile, gesegneter Boden, Bewusstlose, Nachzügler
await S(() => __spiel.app.setSpeed(1)); await g.cmd(91, 6000); await g.cmd(92, 60);
const frei = (b, h) => S(([b, h]) => { const { map, room, trap, n } = __spiel.S; let best = null; for (let z = 3; z < n - h - 3; z++) for (let x = 3; x < n - b - 3; x++) { let gut = true; for (let q = z - 1; q <= z + h && gut; q++) for (let r = x - 1; r <= x + b && gut; r++) { const i = q * n + r; gut = map[i] === __spiel.claimed && !room[i] && !trap[i]; } const d = Math.hypot(x - 32, z - 32); if (gut && (!best || d < best[2])) best = [x, z, d]; } return best; }, [b, h]);
await S(() => { __spiel.claimed = __spiel.S.map[__spiel.S.room.findIndex(r => r > 0)]; }); await g.cmd(85, 11); await p.waitForTimeout(800);
const sm = await frei(3, 3); ok(sm, 'Platz für eine Schmiede'); await view(sm[0] + 1.5, sm[1] + 1.5, 11); await p.keyboard.press('j'); const schm0 = await S(() => __spiel.S.rooms[8]); await drag(sm[0], sm[1], sm[0] + 2, sm[1] + 2);
ok(await until(n => __spiel.S.rooms[8] >= n + 9, 4000, schm0) && await until(() => /Neuer Raum: /.test(document.querySelector('#meldungen').textContent), 4000), 'Neuer Raum meldet seinen Namen');
await p.keyboard.press('h'); await p.mouse.move(...await g.punkt(sm[0] + 1, sm[1] + 1)); const rn = await S(([x, z]) => __spiel.app.ortsname(x, z), sm);
ok(rn.length > 5 && await until(n => document.querySelector('#tipp').textContent.startsWith(n), 4000, rn), `Hinweis nennt den Raum: ${rn}`); await bild('t15_name');
const za = await frei(3, 1); await view(za[0] + 1.5, za[1] + .5, 9); await p.keyboard.press('o'); await p.locator('.fallen button', { hasText: 'Holzbarrikade' }).click(); await drag(za[0], za[1], za[0], za[1]);
if (!(await p.locator('.fallen').isVisible())) await p.keyboard.press('o'); await p.locator('.fallen button', { hasText: 'Eisenbarrikade' }).click(); await drag(za[0] + 2, za[1], za[0] + 2, za[1]);
ok(await until(([x, z]) => __spiel.S.map[z * 64 + x] === 14 && __spiel.S.map[z * 64 + x + 2] === 15, 60000, za), 'Barrikaden aus Holz und Eisen aufgebaut'); await p.waitForTimeout(400); await bild('t15_barrikaden');
const tp = await S(() => { const t = __spiel.S.treppen[0]; return [t % 64, t / 64 | 0]; }), hb = await S(([x, z]) => { const s = __spiel.S; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1]]) if (s.map[(z + b) * 64 + x + a] === 5) return [x + a, z + b]; }, tp);
await view(tp[0] + .5, tp[1] + .5, 10); await p.keyboard.press('h'); await p.mouse.move(...await g.punkt(...hb)); ok(await until(() => /Gesegneter Boden/.test(document.querySelector('#tipp').textContent), 4000), 'Gesegneter Boden ist erklärt'); await bild('t15_gesegnet');
await p.keyboard.press('f'); await drag(...hb, ...hb); await p.waitForTimeout(500); ok(await S(([x, z]) => __spiel.S.tiles[(z * 64 + x) * 4 + 2] === 0, hb), 'Gesegneter Boden lässt sich nicht aufschütten'); await p.keyboard.press('h');
// Schleife 15: Minimap, Statistik, Türschloss, Hebel am Gefängnis, Kompost, Benommenheit, Ausfall der Grafik, Auftritt
await until(() => __spiel.hud.heroes === 0, 60000); await S(() => __spiel.app.setSpeed(1)); await p.keyboard.press('h');
{ const v = await S(() => ({ x: __spiel.cam.x, z: __spiel.cam.z })), b = await p.locator('#karte').boundingBox(); await p.mouse.click(b.x + b.width * .7, b.y + b.height / 2);
  ok(await until(v => __spiel.cam.x > v.x + 3 && Math.abs(__spiel.cam.z - v.z) < 1.5, 5000, v), 'Klick auf die Minimap fährt dorthin');
  await S(() => { __spiel.cam.yaw = Math.PI / 2; }); await p.waitForTimeout(400); const w = await S(() => ({ x: __spiel.cam.x, z: __spiel.cam.z })); await p.mouse.click(b.x + b.width / 2, b.y + b.height * .3);
  const [dx, dz, fx, fz] = await S(async w => { await new Promise(r => setTimeout(r, 1500)); const a = __spiel.screen(__spiel.cam.x, 0, __spiel.cam.z), c = __spiel.cam; return [c.x - w.x, c.z - w.z, -Math.sin(c.yaw), -Math.cos(c.yaw)]; }, w); ok((dx * fx + dz * fz) / Math.hypot(dx, dz) > .95, 'Gedrehte Minimap: oben ist, wohin die Kamera blickt'); await bild('t16_karte'); await S(() => { __spiel.cam.yaw = 0; }); }
await p.locator('#oben').getByRole('button', { name: 'Statistik' }).click(); ok(await until(() => /davon Premium/.test(document.querySelector('dialog.chronik')?.textContent) && /Bestenliste/.test(document.querySelector('dialog.chronik').textContent) && document.querySelectorAll('.bestenliste .hier').length === 1, 5000), 'Statistik mit Bestenliste, dieser Dungeon steht darin'); await bild('t16_statistik'); texte.push(await p.innerText('body')); await p.getByRole('button', { name: 'Schließen' }).click();
const tuer = await S(() => { const s = __spiel.S, i = s.map.findIndex((t, i) => (t === 12 || t === 13) && s.trapT[i] < 65534); return i < 0 ? null : [i % s.n, i / s.n | 0]; }); ok(tuer, 'Eine Tür steht noch');
if (tuer) { const art = async (a, ms = 4000) => until(([x, z, a]) => (__spiel.S.map[z * 64 + x] >= 16) === a, ms, [...tuer, a]); const klick = async a => { for (let q = 0; q < 4; q++) { await view(tuer[0] + .5, tuer[1] + .5, 8); await p.mouse.move(...await g.punkt(...tuer)); await p.waitForTimeout(400); await p.mouse.down(); await p.mouse.up(); if (await art(a, 2500)) return true; } return false; };
  ok(await klick(true), 'Hand schließt die Tür ab'); await p.waitForTimeout(500); await bild('t16_schloss'); ok(await S(() => __spiel.stand().zu.length === 1), 'Schlüssel schwebt darüber'); ok(await klick(false), 'Hand schließt sie wieder auf'); }
const he = await S(() => __spiel.stand().hebel.find(h => h[3] === 1)); ok(he, 'Hebel am Gefängnis'); if (he) { await view(he[1], he[2], 7); await p.mouse.move(...await S(h => __spiel.screen(h[1], .7, h[2]), he)); await p.waitForTimeout(400); texte.push(await p.innerText('#tipp')); await p.mouse.down(); await p.mouse.up(); ok(await until(() => __spiel.hud.feed === 1, 4000) && await until(() => /Hebel auf Futter/.test(document.querySelector('#meldungen').textContent), 4000), 'Hebel steht auf Futter'); await bild('t16_hebel'); }
{ const k = await frei(3, 3); await view(k[0] + 1.5, k[1] + 1.5, 10); await p.keyboard.press('='); await drag(k[0], k[1], k[0] + 2, k[1] + 2); ok(await until(() => __spiel.S.rooms[16] === 9, 4000), 'Kompost gebaut'); await g.cmd(84, 23, 0, 0, 0, 1); ok(await until(() => __spiel.S.store.some((v, i) => __spiel.S.room[i] === 16 && v & 255), 4000), 'Leichen liegen auf dem Kompost'); await p.waitForTimeout(400); await bild('t16_kompost'); await p.keyboard.press('h');
  await g.cmd(90, 9, 1, 3); await p.waitForTimeout(500); const id = (await wer('u[i + 1] === 9'))[0]; const wo = await frei(1, 1); ok(await trage(id, wo[0], wo[1]), 'Kreatur mit der Hand umgesetzt'); ok(await until(id => { const u = __spiel.S.units; for (let i = 0; i < u.length; i += 28) if (u[i] === id) return u[i + 27] >> 18 & 1; }, 3000, id), 'Abgesetzte Kreatur ist benommen'); await bild('t16_benommen'); ok(await until(id => { const u = __spiel.S.units; for (let i = 0; i < u.length; i += 28) if (u[i] === id) return !(u[i + 27] >> 18 & 1); }, 20000, id), 'Und erholt sich'); }
// Grafikkarte fällt aus und der Browser verweigert erst einmal WebGL
await S(() => { const o = HTMLCanvasElement.prototype.getContext; window.sperre = true; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' && window.sperre ? null : o.call(this, t, ...a); }; __spiel.G.gl.getExtension('WEBGL_lose_context').loseContext(); });
ok(await until(() => __spiel.G.not && !document.querySelector('#notbild').hidden, 5000), 'Ausfall der Grafik: Notansicht statt Fehler'); { const t = (await g.hud()).tick; ok(await until(t => __spiel.hud.tick > t + 20, 10000, t), 'Das Spiel läuft dabei weiter'); await bild('t16_not'); }
await S(() => { window.sperre = false; }); ok(await until(() => !__spiel.G.not && document.querySelector('#notbild').hidden && __spiel.G.stat.calls > 10, 30000), 'Volle Grafik kommt von selbst zurück'); await p.waitForTimeout(600); await bild('t16_zurueck');
// Auftritt einer neuen Kreatur, abgebrochen mit gehaltener Leertaste
await until(() => __spiel.hud.heroes === 0 && !__spiel.hud.danger, 60000); await S(() => { __spiel.settings.auftritte = true; }); await g.cmd(90, 8, 1, 3, 1); await p.waitForTimeout(400); { const id = await S(() => { const u = __spiel.S.units; for (let i = u.length - 28; i > 0; i -= 28) if (u[i + 1] === 8) return u[i]; }); await S(id => __spiel.kino.q.push({ art: 'neu', id, t: performance.now() }), id);
  ok(await until(() => __spiel.kino.w > .95, 20000), 'Auftritt der Domina läuft'); texte.push(await p.innerText('#kino')); await bild('t16_auftritt'); const t = (await g.hud()).tick; await p.keyboard.down('Space'); await p.waitForTimeout(300); ok(await S(() => __spiel.kino.id > 0 || __spiel.kino.druck === 0), 'Kurzes Drücken bricht nicht ab'); ok(await until(() => !__spiel.kino.id, 9000), 'Zwei Sekunden Leertaste brechen ab'); await p.keyboard.up('Space'); ok((await g.hud()).tick > t, 'Der Dungeon läuft während des Auftritts weiter'); ok(await until(() => __spiel.kino.w === 0 && getComputedStyle(document.querySelector('#hud')).opacity > .9, 9000), 'Danach ist alles wie vorher'); await S(() => { __spiel.settings.auftritte = false; }); }
// Bewusstlos geschlagen und von Wühlern ins Bett gebracht
await until(() => __spiel.hud.heroes === 0, 60000); await S(() => { window.lag = 0; window.gerettet = 0; const l = document.querySelector('#meldungen'); new MutationObserver(() => { if (/bewusstlos/.test(l.textContent)) window.lag = 1; if (/gerettet/.test(l.textContent)) window.gerettet = 1; }).observe(l, { childList: true, subtree: true, characterData: true }); });
{ const b = await frei(4, 3); if (b) await g.cmd(2, b[0], b[1], b[0] + 3, b[1] + 2, 2); } await g.cmd(90, 10, 3, 1); await p.waitForTimeout(300);
for (let q = 0; q < 5 && !(await S(() => window.lag)); q++) { const v = await S(() => { const u = __spiel.S.units; for (let i = u.length - 28; i > 0; i -= 28) if (u[i + 1] === 10 && u[i + 4] < 3) return [u[i + 2] | 0, u[i + 3] | 0]; return [30, 36]; }); for (let r = 0; r < 2; r++) await g.cmd(86, 22, ...v, 9 + q); await until(() => window.lag, 12000); }
ok(await S(() => window.lag) && await S(() => __spiel.hud.ohnmacht > 0 || window.gerettet), 'Besiegte Kreatur ist erst bewusstlos'); { const u = await wer('u[i + 10] === 54'); if (u) { await view(u[1], u[2], 6); await p.waitForTimeout(400); await bild('t15_ohnmacht'); } }
await S(() => __spiel.app.setSpeed(4)); ok(await until(() => window.gerettet, 120000), 'Wühler retten sie ins Bett');
await S(() => __spiel.app.setSpeed(4)); await g.cmd(93, 27, 90); await g.cmd(10); ok(await until(() => /strömen \d+ weitere aus dem Eingang/.test(document.querySelector('#meldungen').textContent), 60000), 'Nachzügler strömen aus dem Eingang'); ok(await until(() => __spiel.hud.heroes > 24, 60000), `Horde im Dungeon (${(await g.hud()).heroes} Helden)`); await view(tp[0] + .5, tp[1] + .5, 14); await bild('t15_horde');

// Niederlage
// Deutlich mehr, als eine erfahrene Truppe aufhalten kann
await g.cmd(90, 16, 60, 10); await g.cmd(90, 22, 30, 10); await g.cmd(90, 27, 16, 10);
await p.keyboard.press('.'); await p.keyboard.press('.');
ok(await until(() => __spiel.hud.over === 1, 180000), 'Herz zerstört beendet das Spiel');
ok(await S(() => window.not >= 2 || __spiel.hud.danger >= 2) || /Das Herz wird angegriffen/.test(await p.textContent('#meldungen')), 'Herz ruft bei Gefahr um Hilfe');
ok(await p.getByText('Das Herz ist zerbrochen').waitFor({ timeout: 8000 }).then(() => true, () => false), 'Niederlage-Fenster mit Statistik');
await bild('t7_niederlage'); texte.push(await p.innerText('body'));
ok(await S(() => __spiel.glError()) === 0, 'Keine WebGL-Fehler');
ok(!/\b(null|undefined|NaN)\b/.test(texte.join(' ')), 'Keine leeren Werte in Fenstern ' + (texte.join(' ').match(/.{0,60}\b(null|undefined|NaN)\b.{0,30}/s)?.[0] ?? ''));
ok(g.fehler.length === 0, 'Keine Fehler in der Konsole ' + g.fehler.join(' | '));
await g.ende();

// Rückfall ohne Threads
const b = await start({ port: 8611, query: '?basis=1' });
await b.neu(3); await b.page.waitForTimeout(1500);
ok(await b.page.evaluate(() => __spiel.info.par === 0 && __spiel.hud.tick > 10), 'Rückfall mit einem Thread läuft');
ok(/einem Thread/.test(await b.page.textContent('#meldungen')), 'Hinweis auf fehlende Threads');
ok(b.fehler.length === 0, 'Keine Fehler im Rückfall ' + b.fehler.join(' | '));
await b.ende();
console.log(bad ? `${bad} Prüfungen fehlgeschlagen` : 'Alle Prüfungen bestanden');
process.exit(bad ? 1 : 0);
