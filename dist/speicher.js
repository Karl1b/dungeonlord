// Spielstände in IndexedDB, Einstellungen in localStorage.
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('dungeonlord', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('staende', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
let db;
async function run(mode, f) {
  db ??= await open();
  return new Promise((ok, no) => {
    const t = db.transaction('staende', mode), r = f(t.objectStore('staende'));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const put = s => run('readwrite', o => o.put(s));
export const get = id => run('readonly', o => o.get(id));
export const del = id => run('readwrite', o => o.delete(id));
export const list = async () => (await run('readonly', o => o.getAll())).sort((a, b) => b.zeit - a.zeit);

const KEY = 'dungeonlord-einstellungen';
export const TASTEN = { links: 'KeyA', rechts: 'KeyD', vor: 'KeyW', zurueck: 'KeyS', ego: 'KeyV', pause: 'Space', langsamer: 'Comma', schneller: 'Period', hand: 'KeyH', graben: 'KeyG', fuellen: 'KeyF', banner: 'KeyY', frage: 'KeyI', verkauf: 'KeyX', thron: 'KeyT', raum1: 'Digit1', raum2: 'Digit2', raum3: 'Digit3', raum4: 'Digit4', raum5: 'Digit5', raum6: 'Digit6', raum7: 'Digit7', raum8: 'KeyJ', raum9: 'KeyK', raum10: 'KeyU', raum11: 'KeyL', raum13: 'KeyP', raum14: 'KeyZ', raum15: 'Minus', raum16: 'Equal', falle1: 'Digit8', falle2: 'Digit9', falle3: 'Digit0', falle4: 'KeyN', falle5: 'KeyM', falle6: 'F6', falle7: 'F7', falle8: 'F8', falle9: 'F9', falle10: 'BracketLeft', falle11: 'BracketRight', fallen: 'KeyO', zauber1: 'KeyQ', zauber2: 'KeyE', norden: 'KeyR', beute: 'KeyB' };
// Tasten, solange du den Lord steuerst. Dürfen sich mit den Tasten der Draufsicht überschneiden.
export const KAMPF = { schwer: 'KeyE', tritt: 'KeyC', kunst: 'KeyX', rolle: 'Space', parade: 'KeyF', ziel: 'KeyQ', trank: 'KeyR', sprint: 'ShiftLeft', feuer: 'Digit1', segen: 'Digit2', welle: 'Digit3' };
// Beim ersten Start entscheidet die Sprache des Browsers
export const settings = { sprache: /^de/i.test(navigator.language ?? '') ? 'de' : 'en', stand: 3, hoehe: 540, grafik: 2, ton: .6, umgebung: .5, maus: 1, tempo: .8, schritte: true, auftritte: true, tasten: { ...TASTEN }, kampf: { ...KAMPF } };
try {
  const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { sprache: settings.sprache };
  // Einstellungen aus der Zeit vor der Sprachwahl: Das Spiel bleibt deutsch
  s.sprache ??= 'de';
  // Ab Stand 3 ist das Bild feiner aufgelöst
  if ((s.stand ?? 0) < 3) { s.stand = 3; s.hoehe = 540; }
  Object.assign(settings, s, { tasten: { ...TASTEN, ...s.tasten }, kampf: { ...KAMPF, ...s.kampf } });
} catch { /* unlesbare Einstellungen: Vorgaben behalten */ }
export const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* Speicher gesperrt */ } };
