// Startet Server und Headless-Chromium. Playwright-Pfad über PLAYWRIGHT, Projektordner über WURZEL.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const WURZEL = process.env.WURZEL ?? fileURLToPath(new URL('..', import.meta.url));

export async function start({ port, query = '', script = null, kino = false, vorher = null, alter = false, sprache = 'de' }) {
  const srv = script ? spawn('sh', [script, '--ohne-browser', '--port', port], { cwd: WURZEL, detached: true }) : spawn('python3', ['server.py', '--ohne-browser', '--port', port], { cwd: WURZEL, detached: true });
  await new Promise((ok, no) => { srv.stdout.once('data', ok); srv.once('exit', () => no(new Error('Server beendet'))); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // Die Prüfungen lesen deutsche Texte, der Headless-Browser meldet sich englisch
  if (sprache) await page.addInitScript(l => { const s = JSON.parse(localStorage.getItem('dungeonlord-einstellungen') ?? '{}'); if (!s.sprache) localStorage.setItem('dungeonlord-einstellungen', JSON.stringify({ ...s, sprache: l })); }, sprache);
  // Kleinere interne Auflösung (270, 360, 540) macht den Lauf ohne Grafikkarte schneller
  if (process.env.AUFLOESUNG) await page.addInitScript(h => { const s = JSON.parse(localStorage.getItem('dungeonlord-einstellungen') ?? '{}'); localStorage.setItem('dungeonlord-einstellungen', JSON.stringify({ ...s, stand: 3, hoehe: h })); }, +process.env.AUFLOESUNG);
  // Die einmalige Altersfrage kommt nur, wenn das Skript sie sehen will
  if (!alter) await page.addInitScript(() => { const s = JSON.parse(localStorage.getItem('dungeonlord-einstellungen') ?? '{}'); localStorage.setItem('dungeonlord-einstellungen', JSON.stringify({ ...s, erwachsen: true })); });
  // Auftritte neuer Kreaturen nur dort, wo sie geprüft werden
  if (!kino) await page.addInitScript(() => { const s = JSON.parse(localStorage.getItem('dungeonlord-einstellungen') ?? '{}'); if (s.auftritte === undefined) localStorage.setItem('dungeonlord-einstellungen', JSON.stringify({ ...s, auftritte: false })); });
  // Mit eingefangener Maus wächst der Headless-Browser um 15 MB je Sekunde, bis der Speicher voll ist. Das Spiel kommt ohne aus.
  await page.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('Im Test keine Zeigersperre')); });
  if (vorher) await page.addInitScript(vorher);
  const fehler = [];
  // Hinweise des Software-Treibers beim Auslesen von Screenshots sind kein Fehler des Spiels
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall due to ReadPixels/.test(m.text())) fehler.push(m.text()); });
  page.on('pageerror', e => fehler.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/${query}`);
  try { await page.waitForFunction(() => window.__spiel?.cur && document.querySelector('dialog[open] button')); }
  catch (e) { const text = await page.locator('#error').textContent().catch(() => ''); await browser.close(); process.kill(-srv.pid); throw new Error(`Start fehlgeschlagen: ${fehler.join(' | ')} ${text}`, { cause: e }); }
  return {
    page, fehler, port,
    cmd: (...c) => page.evaluate(c => __spiel.app.cmd(...c), c),
    hud: () => page.evaluate(() => ({ ...__spiel.hud })),
    /** Bildschirmpunkt der Feldmitte am Boden oder auf der Wandkrone */
    punkt: (x, z, oben = false) => page.evaluate(a => __spiel.screen(a[0] + .5, a[2] ? __spiel.wallH : 0, a[1] + .5), [x, z, oben]),
    async neu(nr) {
      await page.getByRole('button', { name: 'Neuer Dungeon' }).click();
      await page.getByLabel('Kartennummer').or(page.locator('dialog input')).first().fill(String(nr));
      await page.getByRole('button', { name: 'Beginnen' }).click();
      await page.waitForFunction(() => __spiel.app.started && __spiel.S.speed === 1);
    },
    async ende() { await browser.close(); process.kill(-srv.pid); },
  };
}
