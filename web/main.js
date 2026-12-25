import { camera, schief, WALL_H } from './gfx.js';
import { waechter } from './grafik.js';
import { zaehlen as zaehler, eintragen } from './chronik.js';
import { UNIT_MODEL, SHOT_MODEL, HEIGHT, SCALE, GRIFF, KLINGEN, VIERBEINER, waffe } from './modelle.js';
import { Haltungen, klinge, probe, STUMPF, LINKS, MARKEN, BOGEN, POSE_TEXEL, STERBEN, zug } from './haltung.js';
import { Effekte, klingenElement, zacken } from './effekte.js';
import { Schwaden, MAL } from './flammen.js';
import { wirkungen } from './wirkung.js';
import { readHud, U, US, T, R, CMD, EV, SEAT, EGO, RETURN, DEAD, TASK, isThreat, FILL_COST, ROOM_COST, TRAP_COST, TRAP_PARTS, BIT, ACT, readItems, GOODS, DS, UNBUILT, WRECK, istTuer, istZaun, istZu, kennt, STUFEN, BAR, dichtesFeld, merkmal, ELEMENTFARBE, USE, device, turngeraet, isHero, isCreature, LAGE, FASSUNG, flies, readHand, readAbout, HAND, NICHT, hebel, leuchte } from './protokoll.js';
import { X, sprich } from './sprache.js';
import * as db from './speicher.js';
import { settings, saveSettings } from './speicher.js';
import { zeiger } from './texturen.js';
import { Hud, Menu, $, el } from './hud.js';
import { play, wake, ambience, measure, luftholen, herzschlag, tonlage } from './ton.js';

const q = new URLSearchParams(location.search), cores = navigator.hardwareConcurrency || 2;
// Ein Kern bleibt für Haupt-Thread und Browser frei
const threads = Math.min(16, Math.max(1, +q.get('threads') || Math.max(2, Math.min(8, cores - 1))));
const reason = q.has('basis') ? 'basis' : !crossOriginIsolated ? 'kopf' : '';

const fail = t => { $('error').textContent = t; $('error').hidden = false; };
onerror = (m, s, l) => fail(`${m} (${s}:${l})`);
onunhandledrejection = e => fail(String(e.reason?.message ?? e.reason));

// Eingabefläche. Gemalt wird dahinter auf #bild, das nach einem Ausfall der Grafik ausgetauscht wird (grafik.js).
const canvas = $('view');
let G = null, bereit = false;

// ---- Zustand ----
const S = { n: 64, map: null, room: null, store: null, loose: null, tiles: null, units: new Float32Array(0), rooms: new Array(17).fill(0), items: [], high: null, lock: 0, essen: new Set(), rumours: new Float32Array(0), worn: 0, tool: 'graben', speed: 0, ego: false, carry: 0, hand: [], folge: 0, akte: null };
let prev = null, cur = null, prevAt = new Map(), recv = 0, step = 50, info = {}, h = null, egoSeen = false, best = 0, benchOn = null;
S.grafik = settings.grafik;
waechter(S, neu => { G = neu; if (bereit) neuesBild(); }, (n, nochmal, ausfaelle) => {
  const b = $('notbild'); b.hidden = n === null; document.body.classList.toggle('not3d', n !== null);
  if (n !== null) b.replaceChildren(el('span', {}, X.NOTBILD(n)), el('button', { onclick: nochmal }, X.UI.jetztVersuchen));
  // Fällt die Grafik wiederholt aus, ist sie vermutlich überlastet
  else if (ausfaelle > 1 && settings.grafik > 0) { settings.grafik--; saveSettings(); S.grafik = G.grade = settings.grafik; app.hud?.log(() => X.UI.grafikGesenkt, true); }
});
/** Neue Fläche mit allem füllen, was die Simulation zuletzt geschickt hat */
function neuesBild() { G.grade = settings.grafik; if (S.map) G.setMap(S.n); G.w = G.h = 0; resize(); S.schilder = ''; if (S.map && !G.not) sim.postMessage({ type: 'repaint' }); }
const perf = { ticks: [], frames: [], cpu: [], bytes: 0, lost: 0, remesh: 0 };
const keys = new Set(), cam = { x: 32.5, z: 35, d: 11, yaw: 0, tilt: 1.12 }, look = { yaw: 0, pitch: -.22, d: 1.08, now: 1.08 }, mouse = { x: 0, y: 0, px: 0, py: 0, in: false, b: 0 };
let shown = { w: innerWidth, h: innerHeight };
let egoSpeed = 1, blend = 0, drag = null, hover = null, unitHover = null, lockFailed = false, wound = 0, shake = 0, lastHp = 0;
let doors = [], sprung = [];
let stains = []; // Blutlachen: x, z, Drehung, Größe
let turnTo = null, beat = 0, panic = 0; // Zieldrehung der Karte, laufender Herzschlag
let blitze = []; // kurze Lichtblitze: x, z, Radius, Farbe, Beginn, Dauer
const blitz = (x, z, r, c, ms) => blitze.push([x, z, r, c, performance.now(), ms]);
// Wucht im Bild: Federnde Kamera, kurzer Blickruck, Gefallene, die noch umkippen
const pose = new Haltungen(), kick = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, folge = { x: 0, z: 0, ok: false };
let punch = 0, tote = [], fallAt = 0;
const eff = new Effekte(), hiebe = new Map(), gefroren = new Map(), schuetz = new Map(); // Schlagbögen, letzter Stand je Hieb, Eingefrorene, Geschütze je Feld
const stoss = (dx, dz, k, y = 0) => { kick.vx += dx * k; kick.vz += dz * k; kick.vy += y * k; };
// Flammen, Rauch, Bodenzeichen und Trümmer. orte: wo jede Figur im letzten Bild stand. geworfen: wer gerade von einer Druckwelle hochgerissen wird
const dunst = new Schwaden(), orte = new Map(), geworfen = new Map(); let wellen = [], koepfe = [], ursachen = [], spaeter = [], stopp = 0, ruhe = 0, vorSchuss = [], spalt = null;
const begehbar = (x, z) => S.map ? S.map[(z | 0) * S.n + (x | 0)] >= T.FLOOR : false;
const welle = (x, y, z, r, k, ms, art) => { if (wellen.length < 24) wellen.push({ x, y, z, r, k, ms, art, t: 0 }); };
/** Die Welt steht für einen Augenblick. Nur beim Lord und nie so dicht hintereinander, dass die Steuerung leidet. */
function trefferpause(x, z, ms) { const t = performance.now(); if (S.ego && !szene.an && !benchOn && S.speed && t > ruhe && nah(x, z, 4)) { stopp = t + ms; ruhe = t + ms + 420; luftholen(ms); } }
const W = wirkungen({
  dunst, eff, blitz, frei: begehbar, film: () => szene.an, burst: (...a) => burst(...a), stain: (...a) => stain(...a),
  druck: (x, y, z, r, k, ms) => welle(x, y, z, r, k, ms, 1), hitze: (x, y, z, r, k, ms) => welle(x, y, z, r, k, ms, 0),
  wucht(x, z, k, dx = 0, dz = 0) { if (nah(x, z, 6)) { shake = Math.max(shake, k); stoss(dx, dz, k * 3, -k * 1.5); if (k > .12) punch = Math.min(punch, -k * .5); } else if (!S.ego && !szene.an && cam.d < 16) shake = Math.max(shake, k * .5); },
  halt: trefferpause,
});
let gequaelt = new Map(), stand = { becken: [] }, augen = null, spukAt = 0, schlag = 0; // Folter: Feld und Zeitpunkt, Plätze der Einrichtung
const greifend = new Set();
let bits = [], waiting = new Map(), warned = {};
// Hand des Bösen: Boden unter dem Zeiger, Ding darunter, Bewegung der Finger. rechts: Zeitpunkt des nächsten Ablegens, solange die Taste gehalten wird
const faust = { zu: 0, schlag: 1, x: 0, z: 0, kipp: 0 };
let boden = null, ding = null, rechts = 0, freude = new Map(), folgt = 0;
// Todesstoß: Kamerawinkel, Überblendung, wer beteiligt ist
const szene = { an: false, w: 0, yaw: 0, x: 0, z: 0, opfer: 0, stil: 0, bild: -1, seite: 1, zeit: 1, gesandt: 1, q: [0, 0, 0], z3: [0, 0, 1], roll: 0, fov: 1, hoehe: .26, quelle: 0, seelen: 0, sieg: '', uhr: 0, vor: 0, rund: null, dt: 16, rate: 1, zahl: 0 };
const wer = id => { const i = findUnit(id); return i < 0 ? null : { kind: S.units[i + U.kind], want: S.units[i + U.want], get name() { return X.rufname(id, this.kind); } }; };

const sim = new Worker('sim-worker.js');
sim.onerror = e => fail('Sim-Worker: ' + e.message);
sim.onmessage = ({ data: d }) => handlers[d.type](d);
const handlers = {
  ready(d) { info = d; },
  error(d) { fail(d.text); },
  crew(d) { waiting.get('crew')?.(readItems(d.items)); waiting.delete('crew'); },
  hash(d) { waiting.get('hash')?.(d); },
  stats(d) { waiting.get('stats')?.(zaehler(d.data)); waiting.delete('stats'); },
  about(d) { if (S.akte?.id === d.id) app.hud.akte(S.akte, readAbout(d.data), readItems(d.items)); },
  saved(d) { waiting.get(d.id)?.(d.data); waiting.delete(d.id); },
  loaded(d) { waiting.get('load')?.(d.ok); waiting.delete('load'); },
  snap(d) {
    if (d.bild) G.setMap(d.n);
    else if (d.n) {
      S.n = d.n; G.setMap(d.n); cur = null; gequaelt.clear(); augen = null; bits = []; stains = []; tote = []; hiebe.clear(); gefroren.clear(); schuetz.clear(); eff.liste = []; dunst.leer(); wellen = []; koepfe = []; ursachen = []; spaeter = []; vorSchuss = []; geworfen.clear();
      Object.assign(cam, { x: d.n / 2 + .5, z: d.n / 2 + 1, d: 15, yaw: 0, tilt: 1.12 }); turnTo = null;
    }
    if (d.moves) S.moves = d.moves;
    prev = cur ?? d; cur = d; recv = performance.now(); step = d.step || 50;
    prevAt = new Map();
    for (let i = 0; i < prev.units.length; i += US) prevAt.set(prev.units[i], i);
    h = app.hudData = readHud(d.hud);
    const weg = prev !== d ? prev.units : null;
    S.units = d.units; S.tiles = d.tiles; S.probe = d.room; S.hall = d.hall;
    S.items = readItems(d.items); S.rumours = d.rumours; S.worn = S.items.filter(i => i.worn).length;
    if (d.high) S.high = d.high;
    G.setTiles(d.tiles);
    if (d.blocks) { for (const b of d.blocks) G.setBlock(b.chunk, b.rgba, b.dir); G.setAmbient(d.ambient); }
    if (d.veins) G.setVeins(d.veins);
    if (d.trace) G.setTrace(d.trace);
    if (d.objs) setObjects(d.objs);
    if (S.map && (d.objs || d.bild)) G.setUmwelt(S.map, T);
    if (d.glim) glimmen(d.glim);
    if (d.meshes) { for (const m of d.meshes) G.setChunk(m.chunk, m.verts); perf.remesh = d.meshes.length; }
    if (d.ms) { perf.ticks.push(d.ms); if (perf.ticks.length > 2400) perf.ticks.shift(); }
    perf.bytes = d.bytes; perf.lost = d.lost;
    S.hand = readHand(d.hand); S.carry = S.hand.length; S.folge = d.folge;
    szene.f0 = h.finale < 0 ? null : szene.f1 ?? h.finale; szene.f1 = h.finale < 0 ? null : h.finale;
    if (h.finale >= 0) Object.assign(szene, { opfer: h.victim, stil: h.style });
    // Wer eben starb, kippt sichtbar um, bevor die Überreste liegen
    if (weg && S.speed && S.speed < 4) {
      merken(d.events); verpufft();
      const da = new Set(); for (let i = 0; i < d.units.length; i += US) da.add(d.units[i]);
      for (let e = 0; e < d.events.length; e += 4) if (d.events[e] === EV.DEATH) {
        for (let i = 0; i < weg.length; i += US) if (!da.has(weg[i]) && Math.abs(weg[i + U.x] - d.events[e + 1]) + Math.abs(weg[i + U.z] - d.events[e + 2]) < .4) { if (weg[i + U.task] !== TASK.BOUND) sterben(weg, i, weg[i] === szene.opfer && 10 + szene.stil); da.add(weg[i]); break; }
      }
    }
    if (S.ego && h.lord === DEAD && sent.ego) {
      // Nach dem Tod bleibt der Blick noch kurz auf dem Lord
      if (!fallAt) { fallAt = performance.now(); sterben(d.units, 0, szene.opfer === d.units[0] && 10 + szene.stil); document.body.classList.add('gefallen'); play('gefallen'); }
      else if (performance.now() - fallAt > 2300) leaveEgo();
    } else if (S.ego && h.lord === SEAT && sent.ego) leaveEgo();
    for (let i = 0; i < d.events.length; i += 4) react(d.events[i], d.events[i + 1], d.events[i + 2], d.events[i + 3]);
  },
};
const cmd = (...c) => sim.postMessage({ type: 'cmd', c });
const sent = { ego: false, input: '' };

const wantSpeed = { play: 1 };
const app = {
  S, hudData: null, started: false, get n() { return S.n; }, cmd,
  setSpeed(v) { S.speed = v; if (v) wantSpeed.play = v; this.takt(); },
  /** Tatsächliches Tempo: in der Draufsicht nach Einstellung, beim Lord voll, in der Szene gedehnt */
  takt() { szene.gesandt = szene.zeit; sim.postMessage({ type: 'speed', v: (szene.an ? Math.min(1, S.speed) * (szene.rate = Math.min(1, 100 / szene.dt)) : S.speed * (S.ego || benchOn ? 1 : settings.tempo)) * szene.zeit }); },
  setTool(t) {
    if (!kennt(t, h.steps)) { play('nein'); return this.hud.log(() => X.GESPERRT(h, STUFEN, t), true); }
    S.tool = t; drag = null; this.hud.klappe(t.startsWith('falle')); canvas.style.cursor = ZEIGER[t] ?? KREUZ; play('klick'); },
  /** Erklärung oder Steckbrief anheften. Eigenen Kreaturen folgt die Ansicht. */
  zeigeAkte(a) {
    S.akte = a; folgt = 0;
    if (!a) return this.hud.akte(null);
    if (a.id) { const k = wer(a.id)?.kind; if (k > 0 && k < 16) { folgt = a.id; fahrt = null; } sim.postMessage({ type: 'about', id: a.id }); }
    else this.hud.akte(a);
  },
  /** Karte in Schritten von 45 Grad drehen, 0 stellt Norden nach oben */
  turn(dir) { if (!S.ego) turnTo = dir ? Math.round((turnTo ?? cam.yaw) / (Math.PI / 4) - dir) * Math.PI / 4 : 0; },
  lookAt(x, z) { cam.x = x; cam.z = z; },
  /** Kamera zügig zu einem Ort fahren und ihn kurz aufleuchten lassen */
  hin(x, z) {
    if (S.ego) return;
    folgt = 0; fahrt = { x, z, t: 0, x0: cam.x, z0: cam.z }; play('klick');
    setTimeout(() => blitz(x, z, 3.5, [1.1, .85, .4], 900), 420);
  },
  /** Aus der Liste direkt in die Hand: Untätige zuerst, wer kämpft zuletzt */
  nimm(ids) {
    if (S.ego || !cur) return;
    if (S.carry + greifend.size >= HAND) { play('nein'); return this.hud.log(() => X.UI.handIstVoll, true); }
    const rang = id => { const t = S.units[findUnit(id) + U.task]; return t === TASK.FIGHT ? 3 : t === TASK.OATH ? 2 : t ? 1 : 0; };
    const id = ids.filter(id => greifbar(id) && !S.units[findUnit(id) + U.held] && !greifend.has(id)).sort((a, b) => rang(a) - rang(b))[0];
    if (!id) return play('nein');
    greifend.add(id); setTimeout(() => greifend.delete(id), 400);
    if (S.tool !== 'hand') this.setTool('hand');
    cmd(CMD.GRAB, id); faust.zu = 1; play('greifen');
  },
  /** Vom Symbol in der Kopfleiste: faule Wühler zuerst, die Auswahl trifft die Simulation */
  nimmWuehler() {
    if (S.ego || !cur || szene.an || kino.id || benchOn) return;
    if (S.carry >= HAND) { play('nein'); return this.hud.log(() => X.UI.handIstVoll, true); }
    if (S.tool !== 'hand') this.setTool('hand');
    cmd(CMD.WORKERHAND); faust.zu = 1; play('greifen');
  },
  tip, toggleEgo, bench, zeige,
  crewGear: () => new Promise(ok => { waiting.set('crew', ok); sim.postMessage({ type: 'crew' }); }),
  menuOpened() { this.resume = S.speed; if (this.started) this.setSpeed(0); document.exitPointerLock?.(); keys.clear(); mouse.b = 0; },
  menuClosed() {
    // Manche Browser schließen Dialoge beim zweiten Escape trotz Sperre
    if (!this.started) return this.menu.title();
    if (this.ended && h.over) return this.menu.over();
    if (this.started && this.resume) this.setSpeed(this.resume); this.resume = 0; },
  applySettings() { resize(); this.takt(); S.grafik = G.grade = settings.grafik; this.hud.keys(); this.hud.stepKey = ''; },
  /** Sprache sofort umstellen: Leisten neu aufbauen, Schilder und offene Erklärungen neu beschriften */
  setSprache(s) {
    if (s === settings.sprache) return;
    sprich(s); saveSettings(); tip(null); this.hud = new Hud(this, this.hud);
    if (S.map) { beschildern(S); zaehlen(S); }
    if (h) this.hud.update(h, S);
    // Angeheftete Erklärungen zu einem Feld gelten nur für den Augenblick, ein Steckbrief wird neu geholt
    if (S.akte?.id) sim.postMessage({ type: 'about', id: S.akte.id }); else if (S.akte) this.zeigeAkte(null);
  },
  saves: () => db.list(),
  standname: s => s.id === 'auto' ? X.UI.autoStand : s.name,
  /** Zähler der Simulation, siehe Stats in world.rs */
  stats: () => new Promise(ok => { waiting.set('stats', ok); sim.postMessage({ type: 'stats' }); }),
  lauf: '',
  dropSave: db.del,
  grab(id) { return new Promise(ok => { waiting.set(id, ok); sim.postMessage({ type: 'save', id }); }); },
  async save(id, name) {
    if (!this.started || benchOn) return;
    const data = await this.grab(id), m = Math.floor(h.tick / 1200);
    await db.put({ id, name, lauf: this.lauf, fassung: FASSUNG, zeit: Date.now(), stand: { min: m, wellen: h.waveNo, n: S.n }, data });
  },
  restore(data) { return new Promise(ok => { waiting.set('load', ok); sim.postMessage({ type: 'load', data }); }); },
  async loadSave(id) {
    const s = await db.get(id);
    if (s && await this.restore(s.data)) { this.lauf = s.lauf ?? crypto.randomUUID(); this.begin(); } else fail(X.UI.standKaputt);
  },
  begin() {
    // Erst hier melden, im Titelbild wäre der Hinweis schon wieder verschwunden
    if (!this.started && !info.par) this.hud.log(() => X.UI.einThread(X.UI.grund(info.reason)), true);
    this.started = true; this.ended = false; this.resume = 1; $('hud').hidden = false; $('error').hidden = true;
    leaveEgo(); vorhang(); kino.q = []; kino.w = 0; blend = 0; best = 0; egoSeen = false; this.zeigeAkte(null); szene.w = 0;
    if (this.menu.open) this.menu.close(); else this.setSpeed(1);
  },
  async newGame(n, seed) {
    if (this.started && !h.over) await this.save('auto', 'auto');
    sim.postMessage({ type: 'fresh', n, seed }); S.speed = 0; this.lauf = crypto.randomUUID(); this.begin();
  },
  async exportSave(id) {
    const s = await db.get(id), a = el('a', { href: URL.createObjectURL(new Blob([s.data])), download: this.standname(s).replace(/[^\wäöüÄÖÜß -]+/g, '-') + '.dungeon' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async importFile(f) {
    const data = new Uint8Array(await f.arrayBuffer());
    if (!await this.restore(data)) return fail(X.UI.dateiUnlesbar);
    this.lauf = crypto.randomUUID(); this.begin();
    await this.save(crypto.randomUUID(), f.name.replace(/\.dungeon$/, '') + X.UI.importiert);
  },
};
// Eigene Mauszeiger für die Werkzeuge. Die Hand wird in der Welt gezeichnet.
const ZEIGER = Object.fromEntries(['frage', 'graben', 'fuellen', 'verkauf', 'banner'].map(t => [t, zeiger(t)])), KREUZ = zeiger();
app.hud = new Hud(app); app.menu = new Menu(app);
const autosave = () => app.started && !h?.over && !benchOn && app.save('auto', 'auto').catch(e => app.hud.log(() => X.UI.speichernFehler + e.message, true));
setInterval(() => S.speed && autosave(), 120000);
/** Bestenliste fortschreiben, damit auch ein geschlossener Reiter nichts verliert */
const punkten = () => app.started && !benchOn && app.stats().then(z => eintragen(app.lauf, h, z));
setInterval(punkten, 30000);
addEventListener('visibilitychange', () => document.hidden && autosave());

// ---- Ereignisse aus der Simulation ----
/** Meldungen, die keinen bestimmten Ort haben */
const OHNE_ORT = new Set([EV.SURGE, EV.NOGOLD, EV.RESEARCH, EV.NOPARTS, EV.PAYDAY, EV.UNPAID]);
/** Geräusch an einem Ort: Lautstärke, Richtung und Ferne, wie sie Ohr oder Kamera dort wahrnehmen */
function hoeren(x, z) {
  const ego = !szene.an && blend > .5, dicht = ego || szene.an, dx = x - (szene.an ? szene.x : ego ? cur.units[U.x] : cam.x), dz = z - (szene.an ? szene.z : ego ? cur.units[U.z] : cam.z), weit = Math.hypot(dx, dz);
  const near = Math.max(0, 1 - weit / (dicht ? 16 : cam.d * 1.3)), w = ego ? look.yaw : cam.yaw + Math.PI, seite = dz * Math.sin(w) - dx * Math.cos(w), pan = szene.an ? 0 : ego ? seite / Math.max(2.5, weit) * .75 : seite / 14;
  return (n, v = 1) => play(n, near * v, pan, 1 - near);
}
function react(code, x, z, a) {
  const dicht = blend > .5 || szene.an, snd = hoeren(x, z);
  const text = X.MELDUNG[code];
  if (text && !([EV.PANIC, EV.KICK, EV.LACK, EV.GRAB, EV.COLD].includes(code) && performance.now() - (warned[code] ?? -1e9) < (code === EV.NOEXIT ? 90000 : 15000))) { warned[code] = performance.now(); const w = wer(a), satz = () => X.MELDUNG[code](a, w); if (satz()) { const mit = x > 1 && z > 1 && !OHNE_ORT.has(code), raum = mit && code !== EV.ROOM && S.names?.[(z | 0) * S.n + (x | 0)]; app.hud.log(() => raum ? `${satz()} (${X.raumname(raum, X.raumsalz())})` : satz(), X.SCHLIMM.has(code), mit ? [x, z] : null); } }
  switch (code) {
    case EV.NEMESIS: play('erzfeind'); break;
    case EV.TROPHY: play('horn', .7); burst('muenze', x, .8, z, 40, .08); blitz(x, z, 5, [1.8, 1.3, .4], 900); break;
    case EV.DUG: snd('bruch', .8); burst('staub', x, .5, z, 14, .045); dunst.wolke(3, x, .5, z, 6, { v: .6, s: .2, d: 1.4 }); dunst.steine(x, .6, z, 7, 1, { s: 1.2, hoch: 1 }); break;
    case EV.FILLED: snd('fuellen'); burst('staub', x, 1.1, z, 12, .03); break;
    case EV.HIT: { const dmg = a / 100 | 0; a %= 100; if (dmg && S.ego && isHero(a)) app.hud.schaden(dmg, x, z); snd('treffer', .45); if (dicht || cam.d < 13) eff.stern(x, .28, z, .17, [1.2, .95, .7], 5, 130, 1); if ([6, 7, 13, 22, 24, 27].includes(a)) burst('funke', x, .3, z, 3, .035); else { burst('blut', x, .3, z, 4, .035); if (Math.random() < .25) stain(x, z, .5); } break; }
    case EV.IMPACT: treffer(x, z, a, snd); break;
    case EV.DEATH: snd('tod'); burst('blut', x, .25, z, 12, .045); burst('knochen', x, .25, z, 3, .04); stain(x, z, 1.1); break;
    case EV.ARRIVE: play('spalt', .7); burst('funke', x, .4, z, 12, .04); break;
    case EV.WAVE: play('horn'); break;
    case EV.HEART: play('herz', .8); if (blend < .5) shake = Math.max(shake, .15); break;
    case EV.LEVEL: snd('stufe', .8); burst('muenze', x, .9, z, 8, .035); if (a === 0) { const n = h.level; app.hud.log(() => X.UI.lordSteigt(n)); } break;
    case EV.SOLD: snd('muenze', .9); burst('muenze', x, .5, z, Math.min(16, 3 + a / 12), .045); break;
    case EV.LEVER: snd('hebel', 1); burst('staub', x, .4, z, 6, .03); blitz(x, z, 2.6, a ? [.5, 1, .3] : [1.2, .85, .3], 500); break;
    case EV.LOOT: snd('muenze', .7); break;
    case EV.SHOT: { snd('feuer', a === 0 ? .9 : .5); if (a === 0) { const i = wen(x, z); if (i >= 0) { const l = Math.hypot(S.units[i + U.dx], S.units[i + U.dz]) || 1; W.zuenden(x, .34, z, S.units[i + U.dx] / l, S.units[i + U.dz] / l); } } break; }
    case EV.SWING: snd('schwung' + a % 10, a >= 10 ? 1 : .45); break;
    case EV.BLOCK: { snd([0, 6, 13, 22, 23, 24, 27].includes(a) ? 'prall' : 'block', a === 0 ? 1 : .8); burst('funke', x, .3, z, 9, .05); blitz(x, z, 1.3, [.9, .7, .35], 90); const [dx, dz] = woher(x, z); if (a === 0) { shake = Math.max(shake, .05); stoss(dx, dz, .5); } else if (nah(x, z)) stoss(-dx, -dz, .3); break; }
    case EV.PARRY: snd('parade'); burst('funke', x, .32, z, 26, .08); dunst.glut(x, .34, z, 18, 2.4); eff.stern(x, .34, z, .7, [2, 1.8, 1.2], 13, 260, 2.1); welle(x, .34, z, 1.1, .06, 260, 1); if (a === 0) trefferpause(x, z, 70); blitz(x, z, 2.6, [2.2, 1.9, 1.1], 240); if (a === 0) { punch = -.09; shake = Math.max(shake, .08); } break;
    case EV.BREAK: snd('prall'); snd('bruch', .8); burst('funke', x, .3, z, 18, .07); blitz(x, z, 1.8, [1.6, 1, .4], 160); if (a === 0) { shake = .16; punch = .07; } break;
    case EV.CRIT: {
      snd('konter'); snd('wucht3', .8); const [dx, dz] = woher(x, z);
      W.kritisch(x, z, dx, dz, a >= 100 || nah(x, z, 2) ? 1.15 : .8);
      if (a >= 100) punch = -.16; break;
    }
    case EV.STAGGER: if (a === 0) shake = Math.max(shake, .14); else if (nah(x, z)) { snd('fall', .6); burst('staub', x, .05, z, 8, .035); } break;
    case EV.WINDUP: if (nah(x, z)) { snd(a === 9 ? 'grunzen' : a === 4 ? 'bruellen' : a === 11 ? 'wiehern' : flies(a) ? 'fluegel' : 'knurren', .8); } break;
    case EV.RAGE: snd('wut', 1); blitz(x, z, 5, [2, .4, .15], 900); burst('funke', x, .3, z, 34, .09); W.tempo(x, z, 0, 1, 1); dunst.walze(3, x, z, .15, 1.8, 18, .14); dunst.mal(MAL.RISS, x, z, .7, 5, [1.5, .2, .06]); welle(x, .3, z, 1.8, .07, 420, 1); if (nah(x, z)) shake = Math.max(shake, .16); app.hud.log(() => X.UI.rast(X.EINHEIT[a]), true); break;
    case EV.CHARGED: snd('laden'); blitz(x, z, 1.8, [1.8, .8, .3], 260); burst('funke', x, .5, z, 8, .03); break;
    case EV.ROLL: snd('rolle'); burst('staub', x, .05, z, 7, .03); break;
    case EV.DRINK: play('trank'); burst('funke', x, .4, z, 10, .03); blitz(x, z, 2.4, [1.3, .6, .15], 500); break;
    case EV.COOK: snd('schmatz', .5); burst('staub', x, .4, z, 8, .02); break;
    case EV.FORGED: snd('parade', .5); burst('funke', x, .4, z, 14, .05); break;
    case EV.OATH: snd('schwur', 1.6); break;
    case EV.OUTRAGE: snd('empoert', 1.3); break;
    case EV.MOVE: snd('murren', .8); break;
    case EV.BLIGHT: snd('brand'); blitz(x, z, 2.4, [.7, .25, 1.5], 380); for (let i = 0; i < 18; i++) { const w = i / 18 * 6.283; bits.push({ kind: 'schatten', x, y: .12, z, vx: Math.sin(w) * .05, vy: .02 + Math.random() * .02, vz: Math.cos(w) * .05, life: 20, s: .03 }); } break;
    case EV.SLAY: snd('beil', 1.3); burst('knochen', x, .3, z, 5, .05); burst('blut', x, .3, z, 34, .07); stain(x, z, 1.3); stain(x + .2, z - .1, .8); break;
    case EV.STOW: snd('bau', .25); break;
    case EV.CHEERS: snd('muenze', .3); burst('muenze', x, .4, z, 2, .02); break;
    case EV.ROBBED: snd('nein', .6); break;
    case EV.EQUIP: snd('bau', .4); burst('muenze', x, .4, z, 4, .03); break;
    case EV.EAT: if (a === 3) { snd('wuergen'); burst('schleim', x, .25, z, 4, .02); } else { snd('schmatz'); if (a === 1) { snd('freude', .5); for (let i = 0; i < S.units.length; i += US) if (isCreature(S.units[i + U.kind]) && Math.hypot(S.units[i + U.x] - x, S.units[i + U.z] - z) < .1) freude.set(S.units[i], performance.now()); } } break;
    case EV.MARCH: play('trommel', .7); if (nah(x, z, 12)) play('horn', .3); break;
    case EV.KICK: snd('tritt'); burst('staub', x, .1, z, 7, .045); break;
    case EV.BUILD: play('bau', .8); break;
    case EV.ITEM: play('muenze', .8); play('stufe', .4); break;
    case EV.BASH: snd('bau', .9); burst('staub', x, .5, z, 5, .04); break;
    case EV.NOPARTS: play('nein'); break;
    case EV.READY: if (a === 1) play('trank', .5); else snd('bau', .5); break;
    case EV.SPELL: play(a ? 'schockwelle' : 'segen'); if (a) W.schockwelle(x, z); zaubern(x, z, a); break;
    case EV.TRAP: falle(x, z, a % 10, a / 10 | 0, snd); break;
    case EV.ELEM: element(x, z, a % 10, a / 10 | 0, snd); break;
    case EV.ARC: {
      const v = Math.floor(a), tx = Math.floor(v / 2048) / 16, tz = v % 2048 / 16, hoch = a % 1 > .2 ? .62 : .27;
      W.entladung([x, hoch, z], [tx, .27, tz], a % 1 > .2 ? 1.5 : 1); if (hoch > .5) dunst.mal(MAL.BRAND, tx, tz, .3, 5, [.7, .7, 1.8]); snd(hoch > .5 ? 'donner' : 'blitz', .8); break;
    }
    case EV.FREEZE: {
      const j = wen(x, z); if (j >= 0) gefroren.set(S.units[j], performance.now());
      snd('einfrieren'); W.frostschlag(x, z, .5); break;
    }
    case EV.SMASH: {
      const e = schussBei(x, z), [ux, uz] = e ? [e[2], e[3]] : [0, 0];
      snd('mauer', 1.1); W.kugelschlag(x, z, ux, uz, a !== 100); if (a !== 100) { snd('knochen'); stain(x, z, 1); } break;
    }
    case EV.BOOM: snd('platzen', 1.1); W.feuerball(x, z, 1.25); break;
    case EV.ART: snd('kunst', .8); eff.ring(x, z, .8, lordfarbe(), 460, 1.3, .05, .2); dunst.mal(MAL.RUNEN, x, z, .75, .9, lordfarbe(), { auf: .12, wind: 7, kraft: 1.2 }); blitz(x, z, 3, lordfarbe().map(v => v * 1.2), 320); punch = -.08; break;
    case EV.SERVE: snd('anstossen', .8); snd('muenze', .25); burst('muenze', x, .4, z, 2, .02); break;
    case EV.DICE: snd('wuerfel', .7); if (Math.random() < .3) snd('gelaechter', .7); if (a) freude.set(a, performance.now() - 1500); break;
    case EV.RESCUED: snd('kette', 3); play('wut', .5); blitz(x, z, 3, [1.2, 1, .6], 500); break;
    case EV.GRAB: play('nein', .6); snd('muenze'); burst('muenze', x, .4, z, 14, .05); break;
    case EV.REBUY: snd('bau', .7); burst('staub', x, .2, z, 8, .04); break;
    case EV.PANIC: play('panik'); if (blend < .5) shake = Math.max(shake, .1); break;
    case EV.BOUND: snd('kette', 4); snd('bau', .5); break;
    case EV.TORMENT: {
      const t = (z | 0) * S.n + (x | 0), lacht = a === 8 || geraet(t) === 4;
      gequaelt.set(t, performance.now());
      if (geraet(t) === 4) snd('kichern', .8); else { snd('peitsche', .8); snd(lacht ? 'kichern' : 'schrei', .55); burst('blut', x, .22, z, 7, .035); if (Math.random() < .3) stain(x, z, .5); }
      break;
    }
    case EV.BROKEN: snd('schrei', .9); snd('kette', 3); burst('blut', x, .2, z, 16, .05); stain(x, z, .9); break;
    case EV.DEFECT: snd('spalt', .9); burst('schleim', x, .3, z, 24, .05); blitz(x, z, 3.5, [.6, 1.5, 1.3], 900); break;
    case EV.VOW: play('nein', .7); play('wut', .35); break;
    case EV.HORROR: play('schrei', .3); break;
    case EV.AVENGER: play('wut', .9); play('erzfeind', .6); break;
    case EV.STRIP: snd('scharten', .5); burst('funke', x, .3, z, 5, .03); break;
    case EV.FAINT: snd('fall', .9); snd('tod', .4); burst('staub', x, .08, z, 12, .04); burst('blut', x, .2, z, 6, .035); break;
    case EV.SAVED: { play('stufe', .4); eff.ring(x, z, .6, [.5, 1.2, .5], 600, 1.2, .04, .1); burst('muenze', x, .3, z, 6, .03); freude.set(a, performance.now()); break; }
    case EV.PURSE: snd('muenze', .7); burst('muenze', x, .35, z, Math.min(14, 4 + a / 30), .035); break;
    case EV.WARD: snd('parade', .35); eff.ring(x, z, .45 + a / 400, [1.3, 1, .45], 320, 1.1, .04, .2); burst('funke', x, .25, z, 4, .035); break;
    case EV.SURGE: play('aufbaeumen', 1); play('herz', 1); shake = .3; for (const [r, d] of [[3, 700], [6, 1100], [9, 1500]]) eff.ring(x, z, r, [1.8, .16, .12], d, 1.6, .06, .15); blitz(x, z, 9, [2.6, .25, .18], 1400); burst('ader', x, .6, z, 70, .16); break;
    case EV.HEAL: burst('muenze', x, .6, z, 5, .03); break;
    case EV.ROUT: snd('schrei', .6); break;
    case EV.FLED: play('nein', .7); break;
    case EV.DISARM: snd('klirr', .8); burst('funke', x, .1, z, 8, .04); break;
    case EV.BLESS: snd('chor'); blitz(x, z, 4, [1.1, .85, .4], 900); burst('muenze', x, .4, z, 8, .03); break;
    case EV.RISE: snd('chor', 1); blitz(x, z, 5, [1.6, 1.3, .7], 1300); burst('muenze', x, .3, z, 30, .06); break;
    case EV.FEAR: snd('wiehern', .7); break;
    case EV.FURY: snd('bruellen', .9); blitz(x, z, 2.5, [1.3, .2, .1], 500); burst('blut', x, .3, z, 8, .05); break;
    case EV.HEX: snd('fluch', .8); burst('schleim', x, .3, z, 9, .035); break;
    case EV.JAILED: snd('bau'); snd('kette', 3); break;
    case EV.PUT: snd('loslassen'); burst('staub', x, .05, z, 7, .035); if (a === 31 || a === 32) snd('muenze', .5); break;
    case EV.REFUSE: play('nein'); break;
    case EV.SLAP: snd('schelle', 1.6); burst('staub', x, .3, z, 6, .05); if (nah(x, z) || !S.ego) shake = Math.max(shake, .05); if (a === S.akte?.id) sim.postMessage({ type: 'about', id: a }); break;
    case EV.WISH: snd('murren', .6); break;
    case EV.SULK: snd('murren'); break;
    case EV.PLEASED: case EV.PEACE: snd('freude'); freude.set(a, performance.now()); break;
    case EV.QUARREL: snd('raufen'); snd('murren', .8); burst('staub', x, .1, z, 10, .05); break;
    case EV.GLORY: {
      const v = h.victim, j = findUnit(v);
      snd('finale', 1.4); blitz(x, z, 3, a >= 200 ? [1.5, .12, .08] : [1.5, 1.1, .6], 260); if (nah(x, z)) punch = -.06;
      szene.sieg = a >= 100 && a < 200 && j >= 0 ? (v === h.nemesis ? X.erzfeind(h.nemeses) : X.UI.gegner(X.rufname(v, S.units[j + U.kind]), X.EINHEIT[S.units[j + U.kind]], S.units[j + U.level])) : '';
      break;
    }
    case EV.GORE: {
      const last = a >= 100, metal = [6, 13, 16, 20, 22, 23, 24, 27].includes(a % 100), k = findUnit(h.killer), st = szene.stil;
      let dx = 0, dz = 0; if (k >= 0) { dx = x - S.units[k + U.x]; dz = z - S.units[k + U.z]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
      snd(last ? 'gnade' : 'konter', last ? 1 : .9); if (metal) snd('klirr', .7);
      const m = MARKEN[st] ?? [1], nr = last ? m.length - 1 : m.reduce((b, q, i) => Math.abs(q - h.finale) < Math.abs(m[b] - h.finale) ? i : b, 0);
      W.todesstoss(st, nr, last, x, z, dx, dz, (p, tun) => spaeter.push([p, tun]), (vx, vy, vz) => { const j = findUnit(h.victim); if (j >= 0) kopfab(S.units, j, x, .42, z, vx, vy, vz); });
      // Wer beim letzten Treffer schon liegt, blutet am Boden
      const tief = last && [3, 5, 6, 9].includes(st) ? .1 : .3;
      burst('blut', x, tief, z, last ? 170 : 75, last ? .12 : .08, dx, dz); burst('blut', x, tief + .04, z, last ? 60 : 26, .07); if (last) burst('blut', x, tief + .06, z, 60, .045);
      for (let i = 0; i < (last ? 7 : 3); i++) { const w = Math.random() * 6.283, q = Math.random() * .3 * Math.min(1, i); stain(x + dx * .16 * i + Math.sin(w) * q, z + dz * .16 * i + Math.cos(w) * q, .28 + Math.random() * .42); }
      eff.stern(x, tief + .02, z, last ? .3 : .2, [1.5, .5, .32], last ? 15 : 9, last ? 130 : 100, 1);
      // Aus der Wunde schießt es noch eine Weile
      szene.quelle = szene.uhr + (last ? 3000 : 1100); szene.blutX = x; szene.blutZ = z; szene.dx = dx; szene.dz = dz; snd('sprudeln', .8);
      if (last && [1, 2, 3, 5, 9].includes(st)) {
        snd('aufprall'); if (nah(x, z, 5)) shake = .24;
      }
      if (last && st > 7) blitz(x, z, 4.5, [2, 1.7, 1], 700);
      if (last) szene.seelen = szene.uhr + 700;
      if (nah(x, z, 5)) { shake = Math.max(shake, last ? .18 : .1); punch = last ? -.16 : -.08; stoss(dx, dz, last ? .8 : .4, last ? -.8 : 0); blitz(x, z, 1.8, [1.4, .3, .15], last ? 320 : 160); if (szene.an) spritzer(last ? 30 : 10); }
      break;
    }
    case EV.LEADER: snd('schrei', .8); if (szene.sieg) triumph(szene.sieg); else play('horn', .35); szene.sieg = ''; break;
    case EV.DUNG: burst('staub', x, .2, z, 8, .03); snd('fuellen', .3); break;
    case EV.MANURE: snd('fuellen', .6); burst('schleim', x, .15, z, 9, .03); eff.ring(x, z, .4, [.5, 1.1, .4], 500, 1.1, .03, .08); break;
    case EV.FIRST: ruft('neu', a); break;
    case EV.INTRO: ruft('held', a); break;
    case EV.SWORN: if (kino.id === a) kino.ende = kino.t + 1.8; break;
    case EV.LOCK: snd('schloss', 1); burst('funke', x, .4, z, 5, .02); break;
    case EV.SKULL: play('schaedel', .6); burst('knochen', x + .5, 1, z + 2.1, 8, .04); blitz(x, z + 2, 3, [1.2, .3, .2], 900); break;
    case EV.CLANK: snd('scharten'); burst('funke', x, .35, z, 12, .07); if (nah(x, z, 1)) { shake = Math.max(shake, .05); punch = Math.max(punch, .02); } break;
    case EV.CAUGHT: snd('tod', .7); burst('staub', x, .4, z, 8, .04); break;
    case EV.NOGOLD: play('nein'); break;
    case EV.RESEARCH: play('stufe'); break;
    case EV.LORD_BACK: play('spalt', .8); break;
    case EV.OVER: play('ende'); burst('funke', x, 2, z, 60, .12); if (S.ego) leaveEgo(); app.ended = true; db.del('auto'); setTimeout(() => app.ended && app.menu.over(), 2200); break;
  }
}
/** Was auf diesem Feld steht: 2 Streckbank, 3 Kreuz, 4 Kitzelstuhl, 0 nichts. Zahlen wie FESSEL in haltung.js */
const geraet = i => !device(i, S.n) ? 0 : S.room[i] === R.TORTURE ? 2 + ((i % S.n + 3 * (i / S.n | 0)) >> 1) % 3 : 0;
// Wie der Gefesselte darauf sitzt oder liegt: Höhe und Versatz nach vorn
const PLATZ = { 2: [.15, .04], 3: [.04, -.045], 4: [.1, -.03], 5: [.19, 0] };
const nah = (x, z, r = 3) => S.ego && Math.hypot(x - S.units[U.x], z - S.units[U.z]) < r || szene.an && Math.hypot(x - szene.x, z - szene.z) < r;
/** Wer genau dort steht, -1 wenn niemand */
const wen = (x, z) => { let d = .3, b = -1; for (let i = 0; i < S.units.length; i += US) { const q = Math.hypot(S.units[i + U.x] - x, S.units[i + U.z] - z); if (q < d) { d = q; b = i; } } return b; };
const lordfarbe = () => { const e = merkmal(S.units[U.mark]).elem; return e ? ELEMENTFARBE[e] : [1.3, 1.1, .8]; };
/** Elementtreffer. stark: 1 anfällig, 2 widersteht */
function element(x, z, el, stark, snd) {
  const col = ELEMENTFARBE[el], k = stark === 1 ? 1.5 : stark === 2 ? .5 : 1;
  snd(['', 'zisch', 'frost', 'blitz'][el], .6 * k); if (stark === 2) snd('klirr', .4);
  eff.stern(x, .28, z, .3 * k, stark === 2 ? col.map(v => v * .4 + .2) : col, el === 2 ? 6 : 9, 200 * k, 1.5); if (stark === 1) eff.ring(x, z, .55, col, 340, 1.2, .06, .12);
  blitz(x, z, 1.3 * k, col.map(v => v * .8 * k), 150);
  W.element(x, z, el, k);
}
/** Auslösen einer Falle. dir: Richtung der Geschütze, 0 nach oben, dann im Uhrzeigersinn */
function falle(x, z, k, dir, snd) {
  const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
  if (k === 1) { snd('stacheln'); sprung.push([x, z, performance.now()]); W.stacheln(x, z, wen(x, z) >= 0); }
  else if (k === 2) { snd('feuer', 1.2); snd('verbrennen', .6); W.flammenwand(x, z); }
  else if (k === 3) { snd('leim'); W.leim(x, z); }
  else if (k === 7) { snd('frost', 1.2); snd('einfrieren', .5); W.frostschlag(x, z, 1.35); }
  else if (k === 8) { snd('laden', .5); eff.stern(x, .62, z, .55, ELEMENTFARBE[3], 13, 260, 1.9); welle(x, .62, z, .9, .04, 240, 1); for (let i = 0; i < 7; i++) { const w = i / 7 * 6.283; eff.blitz([x, .62, z], [x + Math.sin(w) * .4, .04, z + Math.cos(w) * .4], ELEMENTFARBE[3], 210, .009); } }
  else {
    const e = schuetz.get((z | 0) * S.n + (x | 0)); if (e) { e.w = Math.atan2(dx, dz); e.t = performance.now(); }
    const mx = x + dx * .42, mz = z + dz * .42;
    if (k === 6) { snd('speien', 1.2); W.drache(mx, mz, dx, dz); }
    else {
      // Kanone: Mündungsblitz, Druckwelle und Rauch
      snd('kanone', 1.5); W.kanone(mx, mz, dx, dz);
    }
  }
}
/** Richtung, aus der ein Treffer kam: vom nächsten Angreifer zum Getroffenen */
function woher(x, z) {
  let best = 1.4, r = [0, 0];
  for (let i = 0; i < S.units.length; i += US) {
    const act = S.units[i + U.act] % 100, d = Math.hypot(x - S.units[i + U.x], z - S.units[i + U.z]);
    if ((act === ACT.LIGHT || act === ACT.HEAVY || act === ACT.CRIT) && d > .05 && d < best) { best = d; r = [(x - S.units[i + U.x]) / d, (z - S.units[i + U.z]) / d]; }
  }
  return r;
}
/** Nahkampftreffer: Klang, Blut in Hiebrichtung und Ruck nach Wucht. a siehe E_IMPACT in defs.rs */
function treffer(x, z, a, snd) {
  const w = a % 10, mine = (a / 10 | 0) & 1, me = (a / 20 | 0) & 1, metal = (a / 40 | 0) & 1, dead = a >= 80, [dx, dz] = woher(x, z);
  snd('wucht' + w, mine || me ? 1 : .5);
  if (blend > .5 || szene.an || cam.d < 14) { eff.stern(x, .28, z, (mine ? .32 : .24) + .13 * w + (dead ? .15 : 0), me ? [1.7, .4, .3] : metal ? [1.5, 1.3, .9] : [1.6, 1.15, .8], 7 + w * 2, 150 + 45 * w, mine ? 1.9 : 1.2); if (w > 2 && mine) eff.ring(x, z, .4 + .15 * w, me ? [1.4, .4, .3] : [1.3, 1.1, .8], 260 + 50 * w, mine ? 1.2 : .7, .28); }
  if (metal) { snd('klirr', mine || me ? .8 : .35); burst('funke', x, .3, z, 5 + w * 4, .05, dx, dz); }
  if (dead) snd('knochen', mine ? 1 : .5);
  burst('blut', x, .28, z, 6 + w * 6 + (dead ? 10 : 0), .035 + w * .01, dx, dz);
  if (w > 1 || dead) { stain(x + dx * .25, z + dz * .25, .5 + w * .2); if (w > 1) burst('staub', x, .04, z, 6, .04); }
  W.wuchtig(x, z, dx, dz, w, mine);
  if (mine || me) {
    blitz(x, z, 1.1 + w * .3, me ? [1.2, .25, .12] : [1, .75, .45], 80 + w * 25);
    stoss(dx, dz, (me ? .5 : .32) + w * .22, w > 1 ? -.5 : 0);
    shake = Math.max(shake, .02 + w * .028 + (me ? .03 : 0)); if (w > 1) punch = Math.min(punch, -.025 * w);
  }
}
/** Woran jemand gerade gestorben sein kann: Element, Explosion, wuchtiger Hieb. Geordnet nach Vorrang */
function merken(ev) {
  const t = performance.now(); ursachen = ursachen.filter(u => t - u.t < 450);
  for (let e = 0; e < ev.length; e += 4) {
    const [code, x, z, a] = ev.subarray(e, e + 4);
    if (code === EV.ELEM) ursachen.push({ x, z, t, r: .5, art: a % 10 === 1 ? 'brand' : a % 10 === 2 ? 'eis' : 'strom', v: 2 });
    else if (code === EV.BOOM) ursachen.push({ x, z, t, r: 1.5, art: 'spreng', v: 3 }); else if (code === EV.SMASH) ursachen.push({ x, z, t, r: .8, art: 'spreng', v: 4 });
    else if (code === EV.ARC) { const v = Math.floor(a); ursachen.push({ x: Math.floor(v / 2048) / 16, z: v % 2048 / 16, t, r: .6, art: 'strom', v: 3 }); }
    else if (code === EV.SPELL && a) ursachen.push({ x, z, t, r: 2.9, art: 'spreng', v: 3 });
    else if (code === EV.CRIT || code === EV.IMPACT && a % 10 > 2) ursachen.push({ x, z, t, r: .5, art: 'kopf', v: 1 });
  }
}
/** Fliegender Kopf: dieselbe Figur, von der nur der Kopf gezeichnet wird */
function kopfab(u, i, x, y, z, vx, vy, vz) {
  const kind = u[i + U.kind]; if (VIERBEINER.has(kind) || koepfe.length > 8) return;
  koepfe.push({ id: u[i], kind, x, y, z, vx, vy, vz, dx: u[i + U.dx], dz: u[i + U.dz], w: 0, vw: 9 + Math.random() * 7, lv: SCALE * wuchs(kind, u[i + U.level], u[i + U.mark]), t: 0 }); hoeren(x, z)('knochen', .9);
}
/** Merkt sich eine Figur zum Umkippen. Wie sie fällt, hängt davon ab, was sie getötet hat */
function sterben(u, i, starr) {
  const x = u[i + U.x], z = u[i + U.z], kind = u[i + U.kind], vier = VIERBEINER.has(kind);
  let [dx, dz] = starr ? [0, 0] : woher(x, z), art = starr, weit = .22, d = .75, brand = false;
  if (!starr) {
    const g = ursachen.filter(q => Math.hypot(q.x - x, q.z - z) < q.r).sort((a, b) => b.v - a.v)[0];
    art = 1 + (dx * u[i + U.dx] + dz * u[i + U.dz] > .3 ? 1 : u[i] % 3 === 0 ? 2 : 0);
    if (g?.art === 'eis') { W.zerspringen(x, z); hoeren(x, z)('zerspringen'); return; }
    if (g?.art === 'spreng') {
      const s = schussBei(g.x, g.z), l = Math.hypot(x - g.x, z - g.z); [dx, dz] = s ? [s[2], s[3]] : l > .05 ? [(x - g.x) / l, (z - g.z) / l] : [-u[i + U.dx], -u[i + U.dz]];
      hoeren(x, z)('zerfetzt'); art = vier ? 1 : STERBEN.SPRENG; d = 1.05; weit = 0; while (weit < .9 && begehbar(x + dx * (weit + .25), z + dz * (weit + .25))) weit += .15; W.blutstoss(x, .3, z, 30, dx, dz, 1.5);
    } else if (g?.art === 'strom') { hoeren(x, z)('strom'); art = vier ? 3 : STERBEN.STROM; d = 1; weit = 0; dunst.wolke(1, x, .3, z, 5, { v: .15, s: .1, hoch: .5, d: 1.4, w: .6 }); }
    else if (g?.art === 'brand') { hoeren(x, z)('verbrennen'); art = vier ? 3 : STERBEN.BRAND; d = 1.6; weit = .1; brand = true; }
    else if (g?.art === 'kopf' && !vier && u[i] % 5 < 2) { art = STERBEN.KOPF; d = 1.5; weit = .06; kopfab(u, i, x, .42, z, dx * 1.5 + (Math.random() - .5), 2.8, dz * 1.5 + (Math.random() - .5)); for (let k = 0; k < 4; k++) setTimeout(() => burst('blut', x, .44, z, 16, .045), k * 130); }
    else if (!vier && u[i] % 4 === 1) { art = STERBEN.SACK; d = .95; weit = .08; }
  }
  const t = { id: 1e6 + u[i], kind, x, z, dx: u[i + U.dx], dz: u[i + U.dz], wx: dx, wz: dz, lv: SCALE * wuchs(kind, u[i + U.level], u[i + U.mark]), t: 0, d, weit, art, brand, gear: u[i + U.gear] / 100 | 0 };
  tote.push(t);
  if (brand) dunst.herd(x, .1, z, .16, 3.4, () => tote.includes(t) ? [t.nx ?? x, t.t < t.d * .7 ? .12 : .03, t.nz ?? z] : null);
}
/** Geschoss, das eben noch in der Nähe flog: [x, z, Richtung] */
const schussBei = (x, z) => { let b = null, q = 1.3; for (const o of [prev?.shots, cur?.shots]) for (let i = 0; o && i < o.length; i += 5) { const l = Math.hypot(o[i] - x, o[i + 1] - z), v = Math.hypot(o[i + 2], o[i + 3]); if (l < q && v > .01) { q = l; b = [o[i], o[i + 1], o[i + 2] / v, o[i + 3] / v]; } } return b; };
/** Feuerstöße melden ihren Einschlag nicht. Wer keinen Nachfolger mehr hat, ist zerplatzt. */
function verpufft() {
  const o = prev.shots, n = cur.shots; if (!o || !n) return;
  for (let i = 0; i < o.length; i += 5) {
    if (o[i + 4] !== 0) continue; const dx = o[i + 2], dz = o[i + 3], v = Math.hypot(dx, dz) || 1; let lebt = false;
    for (let j = 0; j < n.length && !lebt; j += 5) lebt = n[j + 4] === 0 && Math.abs(n[j + 2] - dx) + Math.abs(n[j + 3] - dz) < .02 && Math.hypot(n[j] - o[i] - dx, n[j + 1] - o[i + 1] - dz) < v * 1.6 + .05;
    if (!lebt) { let x = o[i] + dx * .6, z = o[i + 1] + dz * .6; if (!begehbar(x, z)) { x = o[i]; z = o[i + 1]; } W.feuerball(x, z, .8, dx / v, dz / v); hoeren(x, z)('einschlag'); trefferpause(x, z, 45); }
  }
}
/** Segen und Schockwelle: Wer sie abbekommt, trägt Runen oder verliert den Boden unter den Füßen */
function zaubern(x, z, wellig) {
  const t = performance.now(), ziele = [];
  for (let i = 0; i < S.units.length; i += US) {
    const id = S.units[i], kind = S.units[i + U.kind], ex = S.units[i + U.x] - x, ez = S.units[i + U.z] - z, q = Math.hypot(ex, ez);
    if (wellig) { if (isHero(kind) && q < 3.2) geworfen.set(id, [t, .3 + .28 * Math.max(0, 1 - q / 3.2)]); }
    else if (!isHero(kind) && !S.units[i + U.held] && Math.max(Math.abs(ex), Math.abs(ez)) < 5) ziele.push([() => orte.get(id), !kind]);
  }
  if (ziele.length) W.segen(ziele.slice(0, 26));
}
/** Blut bleibt eine Weile liegen */
function stain(x, z, s) {
  const r = Math.random() * 6.283;
  stains.push([x + (Math.random() - .5) * .2, z + (Math.random() - .5) * .2, r, s * (.6 + Math.random() * .5)]);
  if (stains.length > 130) stains.shift();
}
/** Treueschwur: Aus dem Herz fließt Blutglut zur Brust, dann zeichnet es den Neuen */
const eide = new Map();
function schwoeren(id, x, z, p, f) {
  const m = S.n / 2 + .5, war = eide.get(id) ?? 0; eide.set(id, p);
  if (!S.speed) return;
  if (p > .2 && p < .55 && bits.length < 800) for (let i = 0; i < 5; i++) if (Math.random() < .8 * f) {
    const w = Math.random() * 6.283, zeit = 26 + Math.random() * 10, x0 = m + Math.sin(w) * .35, z0 = m + Math.cos(w) * .35, y0 = 1.5 + Math.random() * .7;
    bits.push({ kind: 'ader', frei: 1, x: x0, y: y0, z: z0, vx: (x - x0) / zeit, vy: (.24 - y0) / zeit, vz: (z - z0) / zeit, life: zeit, s: .03 + Math.random() * .03 });
    // Kreis zu seinen Füßen, der sich zuzieht
    if (i < 2) { const r = .42, v = Math.random() * 6.283; bits.push({ kind: 'ader', frei: 1, x: x + Math.sin(v) * r, y: .03, z: z + Math.cos(v) * r, vx: -Math.sin(v) * .008 + Math.cos(v) * .012, vy: .003, vz: -Math.cos(v) * .008 - Math.sin(v) * .012, life: 34, s: .022 }); }
  }
  if (war < .56 && p >= .56) {
    blitz(x, z, 2.8, [1.1, .2, .1], 650); play('gelobt', Math.max(.12, blend > .5 ? 1 - Math.hypot(x - S.units[U.x], z - S.units[U.z]) / 14 : 1 - Math.hypot(x - cam.x, z - cam.z) / (cam.d * 1.5)));
    for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283; bits.push({ kind: 'ader', x, y: .06, z, vx: Math.sin(w) * .045, vy: .018 + Math.random() * .03, vz: Math.cos(w) * .045, life: 26, s: .022 }); }
    if (nah(x, z, 5)) shake = Math.max(shake, .06);
  }
  if (p > .95) eide.delete(id);
}
function burst(kind, x, y, z, n, v, dx = 0, dz = 0) {
  if (bits.length > (szene.an ? 1700 : 600)) return;
  if (kind === 'blut') n = Math.round(n * 1.6);
  for (let i = 0; i < n; i++) { const k = v * 2.2 * Math.random(); bits.push({ kind, x, y, z, vx: (Math.random() - .5) * v * 2 + dx * k, vy: Math.random() * v * 1.6, vz: (Math.random() - .5) * v * 2 + dz * k, life: 18 + Math.random() * 22, s: (.03 + Math.random() * .045) * (kind === 'blut' ? szene.an ? .13 : .2 : kind === 'muenze' ? .24 : .4) }); }
}

// Lampenarten: Modell, Höhe des Lichts, Radius und Farbe des Lichthofs
const LAMP = [['fackel', .95, .7, [.3, .145, .045]], ['rubin', .74, .5, [.24, .035, .045]], ['leuchtpilz', .2, .45, [.02, .11, .09]], ['leuchter', -.5, 1, [.22, .135, .05]], ['stalaktit', 0], ['schutt', 0], ['gebein', 0], ['kette', 0], ['webe', 0]];
let lamps = [], fackeln = []; // Lichthöfe: Art, x, y, z, Leuchtkraft. Fackeln als fertige Instanzen mit ihrer Nummer
let glut = null;
/** Leuchtkraft jeder Lampe, 200 = voll. Flammen und Lichthöfe folgen ihr. */
function glimmen(v) {
  glut = v;
  for (const l of lamps) l[4] = v[l[5]] / 200;
  G.set('fackel', fackeln.flatMap(([i, inst]) => { inst[6] = 10 + Math.min(12, v[i] / 20); return inst; }));
}

/** Größe nach Stufe, 5 % je Stufe. Der Lord wächst nicht, Elitekämpfer sind etwas kräftiger. */
const wuchs = (kind, stufe, mark) => kind ? (1 + (stufe - 1) * .05) * (merkmal(mark).elite ? 1.08 : 1) : 1;
app.ortsname = (x, z) => S.names ? X.raumname(S.names[(z | 0) * S.n + (x | 0)], X.raumsalz()) : '';
/** Gesegneter Boden: fünf mal fünf Felder um jede Treppe */
const heilig = i => S.treppen?.some(t => Math.abs(t % S.n - i % S.n) < 3 && Math.abs((t / S.n | 0) - (i / S.n | 0)) < 3);
/** Schilder an den Nordwänden der Räume, möglichst mittig */
function beschildern(o) {
  const n = S.n, je = new Map(), l = [];
  for (let i = n; i < n * n; i++) if (o.names[i] && o.map[i - n] < T.FLOOR) { if (!je.has(o.names[i])) je.set(o.names[i], []); je.get(o.names[i]).push(i); }
  for (const [k, f] of je) {
    // Zwei Wandfelder nebeneinander tragen das Brett, die Fuge zwischen ihnen liegt in seiner Mitte
    const paar = f.filter(i => f.includes(i + 1)), mitte = f.reduce((a, i) => a + i % n, 0) / f.length;
    if (!paar.length) continue;
    const i = paar.reduce((a, b) => Math.abs(b % n + .5 - mitte) < Math.abs(a % n + .5 - mitte) ? b : a);
    l.push({ x: i % n + 1, y: .93, z: (i / n | 0) + .11, text: X.raumname(k, X.raumsalz()) });
  }
  const key = JSON.stringify(l); if (key !== S.schilder) { S.schilder = key; G.setSchilder(l); }
}

// ---- Feste Objekte: nur bei Änderungen neu aufbauen ----
const MOEBEL = ['theke', 'b_regal', 'b_fass', 'b_kessel', 'b_grill', 'b_tor', 'hocker', 'schanktisch', 'kompost', 'duenger', 'glasp', 'bundwp', 'bundtp', 'kraut0p', 'kraut1p', 'kraut2p', 'kraut3p', 'schaedel', 'schaedel_k', 'schaedel_h', 'helm_h', 'kreuz_um', 'gefallener', 'kirchenbank', 'taufbecken', 'kapelle', 'schrein', 'moder'];
/** Tresen vor diesem Feld? Liefert die Blickrichtung zum Tresen. */
const tresenVor = i => { const n = S.n, b = S.bar; if (!b) return null; for (const [j, s, dx, dz] of [[i - n, 0, 0, -1], [i + n, 1, 0, 1], [i - 1, 2, -1, 0], [i + 1, 3, 1, 0]]) if ((b[j] & 15) >= BAR.TOR && b[j] >> 4 === s) return [dx, dz]; return null; };
function setObjects(o) {
  Object.assign(S, { map: o.map, room: o.room, store: o.store, loose: o.loose, trap: o.trap, trapT: o.trapT, jar: o.jar, names: o.names, bar: o.bar, skulls: o.skulls, treppen: [] });
  o.map.forEach((t, i) => { if (t === T.STAIRS) S.treppen.push(i); });
  app.hud.karte.male(S);
  X.raumsalz((o.map.indexOf(T.PORTAL) + 1) * 7 % 101); beschildern(o);
  doors = []; S.rooms.fallen = 0; zaehlen(o); S.essen = new Set(); // Essen verdecken die Kamera wie Wände
  const alt = new Map(schuetz); schuetz.clear();
  const L = { ...Object.fromEntries(MOEBEL.map(k => [k, []])), barrikade: [], eisenwehr: [], weihe: [], eisplatte: [], spule: [], truemmer: [], ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(k => ['bett' + k, []])), haufen: [], pilz: [], hantelbank: [], staenderk: [], galgen: [], gewichte: [], hackblock: [], beil: [], haken: [], haelfte: [], werkbank: [], schleifstein: [], teilekiste: [], pult: [], fackel: [], rubin: [], leuchtpilz: [], leuchter: [], stalaktit: [], schutt: [], gebein: [], kette: [], webe: [], zelle: [], amboss: [], esse: [], staender: [], regal: [], tisch: [], fass: [], kessel: [], korb: [], keule: [], teller: [], braten: [], krugm: [], bank: [], kreuz: [], stuhl: [], becken: [], platte: [], rost: [], leim: [], bauplan: [], rahmen: [], spalt: [], treppe: [], kraut0: [], kraut1: [], kraut2: [], kraut3: [], growlampe: [], leine: [], bundw: [], bundt: [], hebelfuss: [], kandelaber: [], glas: [] }, n = S.n, c = n / 2 + .5;
  const add = (k, x, z, dx = 0, dz = 1, y = 0, s = 1) => L[k].push(x, z, dx, dz, y, s, 0, 0);
  S.rooms.fill(0); stand = { becken: [], gym: [], spulen: [], hebel: [], kerzen: [], feuer: [], moder: [], zu: [], kapellen: [] }; wuerfe.clear();
  for (let i = 0; i < n * n; i++) {
    const x = i % n + .5, z = (i / n | 0) + .5, r = o.room[i], s = o.store[i], odd = (i % n + (i / n | 0)) & 1;
    S.rooms[r]++;
    if (o.loose[i]) add('haufen', x + .1, z - .08, odd ? .6 : 0, 1, 0, .25 + Math.min(.3, o.loose[i] / 800));
    if (r === R.TREASURY && s) add('haufen', x, z, odd ? 1 : .3, odd ? .2 : 1, 0, .3 + Math.min(.56, s / 440));
    if (r === R.LAIR && s) add('bett' + Math.max(2, Math.min(13, s - 1)), x, z, odd ? .3 : -.2, 1, 0, .62);
    if (r === R.FARM) for (let k = 0; k < 3; k++) add('pilz', x + [-.22, .24, .02][k], z + [-.18, -.05, .26][k], 0, 1, 0, k < s ? .75 + k * .12 : .28);
    if (r === R.TRAIN) { const q = turngeraet(i, n); if (q < 4) { add(['', 'hantelbank', 'staenderk', 'galgen'][q], x, z, 0, 1, 0, [0, .8, .8, .75][q]); stand.gym.push(i); } else if ((i % n + 2 * (i / n | 0)) % 4 === 0) add('gewichte', x, z - .16, 0, 1, 0, .7); }
    if (r === R.LIBRARY && odd) add('pult', x, z - .08, 0, 1, 0, .56);
    if (r === R.PRISON && !odd) add('zelle', x, z);
    if (r === R.BUTCHER) {
      const f = s >> 8, quad = !odd && (i % n + 2 * (i / n | 0)) % 4 === 0;
      if (quad) { add('haken', x, z, 0, 1, 0, .8); for (let k = 0; k < Math.min(4, f); k++) add('haelfte', x + (-.27 + k * .18) * .8, z - .08, k & 1 ? .4 : -.2, 1, .54, .8); }
      else if (odd) { add('hackblock', x, z, 0, 1, 0, .85); add('beil', x + .05, z + .03, .8, 1, .215, .8); for (let k = 0; k < Math.min(3, f); k++) add('keule', x - .1 + k * .1, z - .06 + (k & 1) * .1, k - 1, 1, .26, .5); }
      else for (let k = 0; k < Math.min(4, f); k++) add('keule', x - .18 + k * .12, z + (k & 1) * .14, .3, 1, .03, .62);
    }
    if (r === R.SMITH) {
      const v = i % n + 2 * (i / n | 0);
      if (odd) add((v + (i / n | 0)) % 3 === 1 ? 'schleifstein' : 'amboss', x, z, 1, .3, 0, .56);
      else if (v % 4 === 0) { if ((v >> 2) & 1) add('werkbank', x, z - .1, 0, 1, 0, .8); else { add('esse', x, z, 0, 1, 0, .8); S.essen.add(i); } }
      else if ((v >> 2) & 1) add('teilekiste', x - .2, z - .24, .3, 1, 0, .6);
    }
    if (r === R.ARMORY) add('staender', x, z, 0, 1, 0, .6);
    if (r === R.PANTRY) {
      const a = s & 255, b = s >> 8;
      add('regal', x, z, 0, 1, 0, .62);
      for (let k = 0; k < Math.min(4, Math.ceil(a / 1.5)); k++) add('korb', x + [-.14, .14, -.14, .14][k], z - .17, 0, 1, k < 2 ? .04 : .2, .46);
      for (let k = 0; k < Math.min(4, b); k++) add('keule', x - .19 + k * .125, z - .13, .3, 1, .35, .52);
    }
    if (r === R.TAVERN) {
      const b = o.bar[i], art = b & 15, [bx, bz] = [[0, 1], [0, -1], [1, 0], [-1, 0]][b >> 4];
      // Lage im Feld des Tresens: a quer zur Theke, b von der Wand zum Gastraum
      const ort = (a, v) => [x + bz * a + bx * v, z - bx * a + bz * v];
      if (!b) { if (odd) add('schanktisch', x, z); }
      else if (art === BAR.GAST) {
        const vor = tresenVor(i);
        if (vor) for (const q of [-.25, .25]) add('hocker', x + vor[0] * .26 + vor[1] * q, z + vor[1] * .26 + vor[0] * q);
        else if (odd) { add('schanktisch', x, z); stand.kerzen.push([x + .02, .36, z, .34, .2, .11, .035]); }
        else if ((i % n * 5 + (i / n | 0) * 3) % 11 === 0) add('fass', x, z, .4, 1, 0, .54);
      } else {
        add(['', '', 'b_tor', 'b_regal', 'b_fass', 'b_kessel', 'b_grill'][art], x, z, bx, bz); if (art !== BAR.TOR) add('theke', x, z, bx, bz);
        if (art >= BAR.KESSEL) { const [kx, kz] = ort(0, -.26); stand.feuer.push([kx, .4, kz, art === BAR.GRILL ? [1.5, .55, .13] : [1.3, .6, .18]]); stand.kerzen.push([kx, .34, kz, .75, .42, .17, .035]); }
        const suppe = s & 255, braten = s >> 8, normal = o.jar[i] & 15, fein = o.jar[i] >> 4;
        for (let k = 0; k < Math.min(4, suppe); k++) { const [a, c] = ort(-.4 + k * .1, .33); add('krugm', a, c, .4, 1, .262, .55); }
        for (let k = 0; k < Math.min(3, braten); k++) { const [a, c] = ort(.12 + k * .13, .33); add('braten', a, c, .3, 1, .262, .55); }
        for (let k = 0; k < Math.min(10, normal + fein); k++) { const [a, c] = ort(-.38 + (k % 5) * .19, art === BAR.REGAL ? -.42 : .27); add(k < fein ? 'glasp' : 'glas', a, c, bx, bz, art === BAR.REGAL ? .175 + (k > 4 ? .62 : 0) : .262, 1.25); }
      }
    }
    if (r === R.COMPOST) {
      const tote = s & 255, duenger = s >> 8;
      add('kompost', x, z);
      for (let k = 0; k < tote; k++) add('moder', x + [-.05, .1, -.12, .05][k], z + [.02, -.1, .1, -.02][k], [1, .3, -.6, -1][k], [.2, 1, .8, -.3][k], .16 + k * .075, SCALE * 1.5);
      for (let k = 0; k < Math.min(6, duenger); k++) add('duenger', x + .52 - (k % 3) * .16, z + .56 - (k > 2 ? .13 : 0), k - 2, 2, k > 2 ? .0 : 0, 1);
      stand.moder.push([x, z]);
    }
    if (r === R.GROW) {
      const w = Math.min(3, s & 255), fein = s >> 8 > 0;
      for (const [px, pz, k] of [[-.24, -.16, 0], [.22, -.06, 1], [-.04, .24, 2]]) add('kraut' + w + (fein ? 'p' : ''), x + px, z + pz, k - 1, .7, 0, 1.45 + ((i * 7 + k * 5) % 5) * .07);
      if (odd) { add('growlampe', x, z); stand.kerzen.push([x, .82, z, .8, .2, .05, .3]); }
    }
    if (r === R.DRY) {
      const nass = s & 255, trocken = s >> 8, gutN = o.jar[i] & 15, gutT = o.jar[i] >> 4;
      add('leine', x, z);
      for (let k = 0; k < Math.min(6, nass + trocken); k++) add(k < trocken ? k < gutT ? 'bundtp' : 'bundt' : k - trocken < gutN ? 'bundwp' : 'bundw', x - .29 + (k % 3) * .29, z + (k < 3 ? .2 : -.2), k & 1 ? .5 : -.3, 1, .75, 1.15);
      if (hebel(o.room, i, n)) { stand.hebel.push([i, x + .02, z + .38, 0]); add('hebelfuss', x + .02, z + .38, 0, 1, 0, 1.25); }
    }
    if ((r === R.PRISON || r === R.SMITH) && hebel(o.room, i, n, r)) { stand.hebel.push([i, x + .02, z + .38, hebelArt(r)]); add('hebelfuss', x + .02, z + .38, 0, 1, 0, 1.25); }
    if (leuchte(o.room, i, n)) { add('kandelaber', x + .36, z - .36, .3, 1); stand.kerzen.push([x + .36, .5, z - .36, .55, .27, .15, .05]); }
    const g = geraet(i);
    if (g) add(['', '', 'bank', 'kreuz', 'stuhl'][g], x, z, 0, 1, 0, g === 3 ? .8 : 1);
    if (r === R.TORTURE && (i % n + 2 * (i / n | 0)) % 4 === 0) { add('becken', x, z); stand.becken.push([x, z]); }
    const k = o.trap[i];
    if (k) S.rooms.fallen++;
    if (k && o.trapT[i] === UNBUILT) add('bauplan', x, z, .4, 1, 0, .7);
    else if (k && o.trapT[i] === WRECK) add('truemmer', x, z, odd ? .5 : -.3, 1);
    else if (istTuer(k)) {
      const across = o.map[i - 1] < T.FLOOR && o.map[i + 1] < T.FLOOR;
      add('rahmen', x, z, across ? 0 : 1, across ? 1 : 0);
      doors.push([x, z, across, k, 0, istZu(o.map[i])]); if (istZu(o.map[i])) stand.zu.push([x, z]);
    } else if (istZaun(k)) {
      // Quer zum Weg: Wände oder weitere Barrikaden links und rechts geben die Richtung vor
      const an = j => o.map[j] < T.FLOOR || istZaun(o.trap[j]) || istTuer(o.trap[j]), quer = an(i - 1) + an(i + 1) >= an(i - n) + an(i + n);
      add(k === 10 ? 'barrikade' : 'eisenwehr', x, z, quer ? 0 : 1, quer ? 1 : 0);
    } else if (k === 6 || k === 9) {
      // Geschütze zeigen anfangs in die Richtung mit der freiesten Bahn
      const frei = d => { let q = 0; for (let j = i + d; q < 9 && !dichtesFeld(o.map[j]); j += d) q++; return q; }, bahn = [[n, 0], [1, 1.5708], [-n, 3.1416], [-1, -1.5708]].sort((a, b) => frei(b[0]) - frei(a[0]))[0][1];
      schuetz.set(i, { ...(alt.get(i) ?? { w: bahn, ist: bahn, t: -1e9 }), x, z, k });
    } else if (k) { add(['', 'platte', 'rost', 'leim', '', '', '', 'eisplatte', 'spule'][k], x, z); if (k === 8) stand.spulen.push([x, z]); }
    if (o.map[i] === T.PORTAL) add('spalt', x, z, 0, 1, 0, 1.15);
    if (o.map[i] === T.STAIRS) { add('weihe', x, z); { const dx = c - x, dz = c - z, [ax, az] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)]; add('kapelle', x - ax * .05, z - az * .05, ax, az); stand.kapellen.push([x, z]); for (const q of [-1, 1]) { const sx = x + ax * 1.2 + az * q * 1.75, sz = z + az * 1.2 + ax * q * 1.75; if (o.map[(sz | 0) * n + (sx | 0)] === T.FLOOR) add('schrein', sx, sz, -ax, -az); } } const dx = c - x, dz = c - z; Math.abs(dx) > Math.abs(dz) ? add('treppe', x, z, Math.sign(dx), 0) : add('treppe', x, z, 0, Math.sign(dz)); }
    if (o.map[i] === T.PORTAL) S.rooms.spalt = [i - 1, i + 1, i - n, i + n].some(j => o.map[j] === T.CLAIMED);
  }
  S.rooms[0] = 0;
  // Entweihte Kathedrale rings um das Herz, soweit dort nichts gebaut ist
  const frei = (x, z) => { const i = (z | 0) * n + (x | 0); return o.map[i] === T.CLAIMED && !o.room[i] && !o.trap[i]; };
  for (const [k, dx, dz, bx, bz] of [['kreuz_um', -3.55, -3.55, 1, 1], ['kreuz_um', 3.55, -3.55, -1, 1], ['gefallener', -3.6, 3.6, 1, -1], ['gefallener', 3.6, 3.6, -1, -1], ['taufbecken', 0, 3.7, 0, -1], ...[-2.35, 2.35].flatMap(q => [3.25, 3.75].map(v => ['kirchenbank', q, v, 0, -1]))])
    if (frei(c + dx, c + dz)) { add(k, c + dx, c + dz, bx, bz); if (k === 'kreuz_um') stand.kerzen.push([c + dx, .3, c + dz, .6, .28, .13, .04]); if (k === 'gefallener') stand.kerzen.push([c + dx, .32, c + dz, .4, .22, .1, .03]); }
  // Schädel der Anführer: Pyramiden zu zehn auf der untersten Stufe, vorn in der Mitte beginnend
  const lage = [[-1, -1], [0, -1], [1, -1], [-.5, 0], [.5, 0], [0, 1]].map(([a, b]) => [a, b * .87, 0]).concat([[-.5, -.55], [.5, -.55], [0, .32]].map(([a, b]) => [a, b, 1]), [[0, -.25, 2]]), dick = .104;
  (o.skulls ?? []).slice(-360).forEach((v, k) => {
    const haufen = Math.floor(k / 10), [a, b, hoch] = lage[k % 10], seite = Math.min(3, Math.floor(haufen / 9)), q = haufen % 9, l = (q % 2 ? -1 : 1) * Math.ceil(q / 2) * .42, r0 = 2.13, [nx, nz] = [[0, 1], [1, 0], [-1, 0], [0, -1]][seite];
    const px = c + nx * r0 + nz * (l + a * dick) + nx * b * dick, pz = c + nz * r0 + nx * (l + a * dick) + nz * b * dick, art = v & 255, dreh = ((k * 37) % 9 - 4) * .07;
    add(v & 4096 ? 'helm_h' : v & 8192 ? 'schaedel_k' : art === 28 ? 'schaedel_h' : 'schaedel', px, pz, nx + nz * dreh, nz + nx * dreh, .16 + hoch * .085, .8);
  });
  lamps = []; fackeln = [];
  for (let i = 0; i < o.lamps.length; i += 6) {
    let [x, y, z, dx, dz, kind] = o.lamps.subarray(i, i + 6);
    // Wandlampen passend zu den kleineren Figuren, sonst verdecken sie in Gängen die Sicht
    const wall = kind < 2, q = wall ? .66 : 1, up = wall ? .28 : 0;
    // Was an der Wand hängt, macht deren Verzug mit
    if (wall || kind > 6) [x, , z] = schief(x, wall ? .8 : .6, z);
    if (kind === 0) fackeln.push([i / 6, [x, z, dx, dz, y + up, q, 20, 0]]);
    else add(LAMP[kind][0], x, z, dx, dz, y + up, kind === 2 ? .7 + ((x * 7 + z * 3) % 1) * .5 : kind === 6 ? .52 : kind === 5 ? .75 : q);
    if (LAMP[kind][1]) lamps.push([kind, x + dx * (wall ? .12 : 0), y + up + LAMP[kind][1] * q, z + dz * (wall ? .12 : 0), 1, i / 6]);
  }
  delete L.fackel;
  for (const k in L) G.set(k, L[k]);
  G.set('altar', [c, c, 0, 1, 0, 1, 0, 0]);
}

/** Wohin eine Figur ihren Schatten wirft: weg von den nächsten Lichtern. Liefert Richtung und Länge. */
const wuerfe = new Map(), WEIT = 4.6;
function schattenwurf(x, z) {
  const t = (z | 0) * S.n + (x | 0);
  let l = wuerfe.get(t);
  if (!l) {
    const cx = (x | 0) + .5, cz = (z | 0) + .5, mid = S.n / 2 + .5;
    l = [...lamps.filter(q => q[0] < 4 && q[0] !== 3).map(q => [q[1], q[3], q]), ...stand.kerzen.map(q => [q[0], q[2]]), ...stand.becken.map(q => [q[0], q[1]]), [mid, mid]]
      .map(q => [Math.hypot(q[0] - cx, q[1] - cz), q]).filter(q => q[0] < WEIT).sort((a, b) => a[0] - b[0]).slice(0, 5).map(q => q[1]);
    wuerfe.set(t, l);
  }
  let vx = .05, vz = .07, sum = .12;
  for (const [qx, qz, lampe] of l) { const dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz) + .12, w = Math.max(0, 1 - d / WEIT) ** 2 * (lampe ? lampe[4] : .8); vx += dx / d * w; vz += dz / d * w; sum += w; }
  const v = Math.hypot(vx, vz) || 1;
  return [vx / v, vz / v, Math.min(1, v / sum * 1.15)];
}

/** Zusammenhängende Räume und Fallen je Werkzeug sammeln, mit dem Feld, das der Mitte am nächsten liegt */
function zaehlen(o) {
  const n = S.n, l = {}, seen = new Uint8Array(n * n), key = i => o.room[i] ? 'raum' + o.room[i] : o.trap[i] ? 'falle' + o.trap[i] : '';
  for (let s = 0; s < n * n; s++) {
    const k = seen[s] ? '' : key(s); if (!k) continue;
    const f = [s]; seen[s] = 1;
    for (let q = 0; q < f.length; q++) for (const j of [f[q] - 1, f[q] + 1, f[q] - n, f[q] + n]) if (!seen[j] && key(j) === k) { seen[j] = 1; f.push(j); }
    const mx = f.reduce((a, i) => a + i % n, 0) / f.length, mz = f.reduce((a, i) => a + (i / n | 0), 0) / f.length, d = i => (i % n - mx) ** 2 + ((i / n | 0) - mz) ** 2, m = f.reduce((a, i) => d(i) < d(a) ? i : a);
    const e = l[k] ??= { orte: [], felder: 0 }; e.orte.push([m % n + .5, (m / n | 0) + .5]); e.felder += f.length;
  }
  app.hud.orte(l);
}

/** Einführung: Kamera zu einem Ort fahren und ihn kurz leuchten lassen. */
function zeige(ort) {
  const n = S.n, c = n / 2 + .5;
  let x = c, z = c;
  const near = kind => { let b = 1e9; S.map.forEach((t, i) => { const px = i % n + .5, pz = (i / n | 0) + .5, d = Math.hypot(px - c, pz - c); if (t === kind && d < b) { b = d; x = px; z = pz; } }); };
  if (ort === 'gold') near(T.GOLD); else if (ort === 'spalt') near(T.PORTAL); else if (ort === 'treppe') { x = h.waveAt % n + .5; z = (h.waveAt / n | 0) + .5; }
  if (S.ego) leaveEgo();
  fahrt = { x, z, t: 0, x0: cam.x, z0: cam.z };
  setTimeout(() => { blitz(x, z, 5, [1.6, 1.3, .6], 1800); burst('muenze', x, 1, z, 18, .06); }, 550);
}
let fahrt = null;

// ---- Eingabe ----
function toggleEgo() {
  if (szene.an || kino.id || !app.started || h.lord === DEAD || h.over || benchOn) return;
  if (S.ego) return leaveEgo();
  S.ego = egoSeen = true; drag = null; rechts = 0; tip(null); app.zeigeAkte(null);
  // Steht der Lord schon im Dungeon, beginnt der Blick in seiner Laufrichtung
  const u = cur.units;
  look.yaw = h.lord === RETURN ? Math.atan2(u[U.dx], u[U.dz]) : 0; look.pitch = -.24; look.now = look.d; S.lock = 0;
  cmd(CMD.EGO, 1); sent.ego = false; setTimeout(() => sent.ego = S.ego, 400);
  // Schneller als 1x ist der Lord nicht steuerbar
  egoSpeed = S.speed || wantSpeed.play;
  app.setSpeed(1);
  lock(); document.body.classList.add('ego');
}
function leaveEgo() {
  mitte = null;
  fallAt = 0; document.body.classList.remove('gefallen');
  if (S.ego) { cmd(CMD.INPUT, 0, 0, 0, 0, 0); cmd(CMD.EGO, 0); if (cur) { cam.x = cur.units[U.x]; cam.z = cur.units[U.z]; } if (S.speed === 1 && egoSpeed > 1) app.setSpeed(egoSpeed); }
  S.lock = 0; sent.input = '';
  S.ego = sent.ego = false; szene.zeit = 1; app.takt(); document.exitPointerLock?.(); document.body.classList.remove('ego');
}
function lock() {
  const p = canvas.requestPointerLock?.();
  p?.catch?.(() => { lockFailed = true; });
}
document.addEventListener('pointerlockerror', () => lockFailed = true);
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) mouse.b = 0; });

// ---- Hand des Bösen ----
/** Lässt sich aufnehmen und schlagen: alles Eigene außer dem Lord, dazu Gefangene und Bewusstlose */
function greifbar(id) {
  const i = findUnit(id);
  return i > 0 && (!isHero(S.units[i + U.kind]) || [TASK.DOWN, TASK.JAIL, TASK.BOUND].includes(S.units[i + U.task]));
}
/** Legt das Letzte dort ab, wohin der Zeiger zeigt */
function ablegen() {
  if (!hover || !S.carry) return;
  const f = (v, t) => Math.round(Math.max(t + .12, Math.min(t + .88, v)) * 256), p = boden ?? [hover[0] + .5, hover[1] + .5];
  cmd(CMD.DROP, f(p[0], hover[0]), f(p[1], hover[1])); faust.zu = 0;
}
/** Was am Boden unter dem Zeiger liegt: Ware oder Überreste. Gold tragen nur Wühler. */
function pickThing() {
  if (!boden || !cur) return null;
  let best = null, d = .45;
  const pruefe = (x, z, o) => { const q = Math.hypot(x - boden[0], z - boden[1]); if (q < d) { d = q; best = { x, z, ...o }; } };
  for (let i = 0; i < cur.drops.length; i += DS) pruefe(cur.drops[i], cur.drops[i + 1], { ware: cur.drops[i + 5], slot: cur.drops[i + 2], tier: cur.drops[i + 3], rarity: cur.drops[i + 4] });
  for (let i = 0; i < cur.corpses.length; i += 4) pruefe(cur.corpses[i], cur.corpses[i + 1], { ware: GOODS.BODY });
  return best;
}
/** Name eines Dings in der Hand oder am Boden */
app.dingName = (g, kurz) => {
  if (g.unit) { const w = wer(g.unit), i = findUnit(g.unit); if (kurz && w) return `${X.kurzname(w.name)}${w.kind > 1 ? ' ' + S.units[i + U.level] : ''}`; return w ? `${w.name}, ${X.EINHEIT[w.kind]}${w.kind > 1 ? ' ' + S.units[i + U.level] : ''}` : ''; }
  const k = g.ware ?? g.kind;
  return k === GOODS.ITEM ? (g.item ? X.gegenstand(g.item) : X.PLATZ[g.slot]) : (k === GOODS.WET || k === GOODS.KRAUT) && (g.tier ?? g.item?.tier) ? k === GOODS.WET ? X.UI.premiumFeucht : X.UI.premiumKraut : X.UI.dinge[k];
};

// ---- Kampfsteuerung ----
const seesTile = (x, z, tx, tz) => { const k = Math.ceil(Math.hypot(tx - x, tz - z) * 6); for (let i = 1; i < k; i++) { const t = S.map[((z + (tz - z) * i / k) | 0) * S.n + ((x + (tx - x) * i / k) | 0)]; if (dichtesFeld(t)) return false; } return true; };
/** Gegner, die sich ins Visier nehmen lassen: Kennung, Winkel zur Blickrichtung, Entfernung */
function targets(max = 8) {
  const u = S.units, x = u[U.x], z = u[U.z], l = [];
  for (let i = US; i < u.length; i += US) {
    if (!isThreat(u[i + U.kind], u[i + U.task])) continue;
    const d = Math.hypot(u[i + U.x] - x, u[i + U.z] - z);
    if (d > max || !seesTile(x, z, u[i + U.x], u[i + U.z])) continue;
    const w = Math.atan2(u[i + U.x] - x, u[i + U.z] - z) - look.yaw;
    l.push([u[i], Math.atan2(Math.sin(w), Math.cos(w)), d]);
  }
  return l;
}
let mitte = null; // Zielwinkel, wenn die Kamera hinter den Lord schwenkt
function aim() {
  if (S.lock) { S.lock = 0; return; }
  // Nahe Gegner zählen auch im Rücken
  const l = targets().filter(t => Math.abs(t[1]) < 1.9 || t[2] < 2.5).sort((a, b) => Math.abs(a[1]) * 3 + a[2] - Math.abs(b[1]) * 3 - b[2]);
  if (l.length) { S.lock = l[0][0]; play('klick'); } else mitte = Math.atan2(S.units[U.dx], S.units[U.dz]);
}
/** Zum nächsten Ziel links (dir > 0) oder rechts */
function nextAim(dir) {
  const l = targets(), me = l.find(t => t[0] === S.lock)?.[1] ?? 0, side = l.filter(t => (t[1] - me) * dir > .01).sort((a, b) => Math.abs(a[1] - me) - Math.abs(b[1] - me));
  if (side.length) { S.lock = side[0][0]; play('klick'); }
}
let flick = 0;
/** Tasten, Laufrichtung und Blickziel an die Simulation. Sofort bei jedem Anschlag, damit kurze Klicks nicht verloren gehen. */
function sendInput() {
  if (!S.ego || !cur || szene.an) return;
  const down = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  const right = down('rechts') - down('links'), fwd = down('vor', 'ArrowUp') - down('zurueck', 'ArrowDown');
  const l = Math.hypot(right, fwd) || 1, sn = Math.sin(look.yaw), cs = Math.cos(look.yaw), k = v => Math.round(v * 1024);
  const mx = (sn * fwd - cs * right) / l, mz = (cs * fwd + sn * right) / l;
  let bits = 0;
  for (const a in settings.kampf) if (a !== 'ziel' && keys.has('k:' + a)) bits |= BIT[a];
  if (mouse.b & 1) bits |= BIT.hieb;
  if (mouse.b & 2) bits |= BIT.block;
  // Blick: auf das Ziel, sonst in Laufrichtung. Wer blockt oder Feuer wirft, schaut mit der Kamera.
  const t = S.lock ? findUnit(S.lock) : -1;
  let fx = 0, fz = 0;
  if (t >= 0 && !(bits & BIT.sprint && (right || fwd))) { const dx = S.units[t + U.x] - S.units[U.x], dz = S.units[t + U.z] - S.units[U.z], d = Math.hypot(dx, dz) || 1; fx = dx / d; fz = dz / d; }
  else if (bits & (BIT.block | BIT.feuer)) { fx = sn; fz = cs; }
  else if (right || fwd) { fx = mx; fz = mz; }
  const msg = [k(mx), k(mz), k(fx), k(fz), bits], key = msg.join();
  if (key !== sent.input) { sent.input = key; cmd(CMD.INPUT, ...msg); }
}

const action = code => Object.keys(settings.tasten).find(a => settings.tasten[a] === code);
addEventListener('keydown', e => {
  if (app.menu.capture(e)) return;
  if (e.code === 'F4') {
    // Bildfehler eingrenzen: schaltet reihum einzelne Stufen der Darstellung ab
    e.preventDefault(); G.diag = (G.diag + 1) % X.DIAGNOSE.length;
    $('diagnose').hidden = !G.diag; $('diagnose').textContent = X.UI.diagnose(G.diag, X.DIAGNOSE.length - 1, X.DIAGNOSE[G.diag]);
    return;
  }
  if (e.code === 'F3') { e.preventDefault(); $('stats').hidden = !$('stats').hidden; return; }
  // Ein Todesstoß läuft immer zu Ende
  if (szene.an) return e.preventDefault();
  if (kino.id) { e.preventDefault(); if (e.code === 'Space') kino.halt = true; return; }
  if (e.key === 'Control') document.body.classList.add('drehen');
  if (app.menu.open || e.target.matches?.('input, select') || e.metaKey || !app.started) return;
  if (e.ctrlKey && !S.ego) {
    // Beim Drehen mit Strg weiterlaufen können, ohne Speichern- oder Lesezeichen-Fenster des Browsers
    const a = action(e.code);
    if (['links', 'rechts', 'vor', 'zurueck'].includes(a)) { e.preventDefault(); keys.add(a); }
    return;
  }
  const a = action(e.code);
  if (a || e.code.startsWith('Arrow')) e.preventDefault();
  if (a) keys.add(a);
  keys.add(e.code);
  if (S.ego) {
    // Im Kampf gelten die Kampftasten, von den übrigen nur Laufen, Rückkehr, Ausrüstung und Menü
    const k = Object.keys(settings.kampf).find(k => settings.kampf[k] === e.code);
    if (k) { e.preventDefault(); keys.add('k:' + k); if (!e.repeat) { wake(); if (k === 'ziel') aim(); } sendInput(); return; }
    sendInput();
    if (!['ego', 'beute'].includes(a) && e.code !== 'Escape') return;
  }
  if (e.repeat) return;
  wake();
  if (a === 'ego') toggleEgo();
  else if (a === 'pause') app.setSpeed(S.speed ? 0 : wantSpeed.play);
  else if (a === 'schneller') app.setSpeed(S.speed === 0 ? 1 : Math.min(4, S.speed * 2));
  else if (a === 'langsamer') app.setSpeed(S.speed <= 1 ? 0 : S.speed / 2);
  else if (a === 'beute') app.menu.gear();
  else if (a === 'thron') { cam.x = S.n / 2 + .5; cam.z = S.n / 2 + 1; }
  else if (a === 'norden' && !S.ego) { turnTo = 0; cam.tilt = 1.12; }
  else if (e.code === 'Escape') { e.preventDefault(); /* sonst schließt derselbe Druck das Menü wieder */ if (drag) drag = null; else if (!app.hud.fallen.box.hidden) app.hud.klappe(false); else if (S.akte) app.zeigeAkte(null); else if (!S.ego || !document.pointerLockElement) app.menu.main(); }
  else if (a === 'fallen' && !S.ego) { app.hud.klappe(); play('klick'); }
  else if (!S.ego && app.hud.tools[a]) app.setTool(a);
});
addEventListener('keyup', e => {
  if (e.code === 'Space') kino.halt = false;
  if (e.key === 'Control') document.body.classList.remove('drehen');
  keys.delete(e.code); const a = action(e.code); if (a) keys.delete(a);
  for (const k in settings.kampf) if (settings.kampf[k] === e.code) keys.delete('k:' + k);
  sendInput();
});
// Angeklickte Knöpfe geben den Fokus ab, sonst löst die Leertaste sie erneut aus
$('hud').addEventListener('click', e => e.target.closest('button')?.blur());
addEventListener('blur', () => { keys.clear(); kino.halt = false; mouse.b = 0; document.body.classList.remove('drehen'); });
// Strg+W schließt den Reiter und lässt sich nicht abfangen: vorher nachfragen
addEventListener('beforeunload', e => { if (app.started && document.body.classList.contains('drehen')) e.preventDefault(); });
addEventListener('pointerdown', wake);
canvas.addEventListener('mousemove', e => {
  // Lage des Zeigers auch in der Szene merken, sonst zeigt er danach auf das alte Feld
  if (szene.an) { mouse.px = e.clientX; mouse.py = e.clientY; mouse.x = e.clientX / shown.w * 2 - 1; mouse.y = 1 - e.clientY / shown.h * 2; return; }
  // Strg halten oder mittlere Maustaste ziehen: Kamera drehen und neigen
  if ((e.ctrlKey || e.buttons & 4) && !S.ego && Math.abs(e.movementX) < 300) { cam.yaw -= e.movementX * .006; cam.tilt = Math.max(.42, Math.min(1.5, cam.tilt + e.movementY * .005)); turnTo = null; }
  mouse.px = e.clientX; mouse.py = e.clientY;
  mouse.x = e.clientX / shown.w * 2 - 1; mouse.y = 1 - e.clientY / shown.h * 2; mouse.in = true;
  // Manche Browser melden bei eingefangener Maus einzelne Sprünge
  if (S.ego && (document.pointerLockElement || lockFailed) && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) {
    if (S.lock) {
      // Mit Zielfixierung wechselt ein kräftiger Schwung zur Seite das Ziel
      flick = flick * .85 + e.movementX;
      if (Math.abs(flick) > 160) { nextAim(-Math.sign(flick)); flick = 0; }
    } else {
      look.yaw -= e.movementX * .0024 * settings.maus; mitte = null;
      look.pitch = Math.max(-1.25, Math.min(.55, look.pitch - e.movementY * .0024 * settings.maus));
    }
  }
});
canvas.addEventListener('mouseleave', () => { mouse.in = false; tip(null); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
  e.preventDefault(); document.activeElement?.blur?.();
  if (!app.started || benchOn || szene.an || kino.id) return;
  if (S.ego) {
    if (!document.pointerLockElement && !lockFailed) return lock();
    if (e.button === 1) return aim();
    mouse.b |= e.button === 2 ? 2 : e.button === 0 ? 1 : 0;
    return sendInput();
  }
  if (e.ctrlKey) return; // Strg dreht die Kamera, dabei nichts bauen
  if (e.button === 2) {
    if (drag) drag = null;
    else if (S.tool !== 'hand') app.setTool('hand');
    else if (S.carry) { ablegen(); rechts = performance.now() + 420; }
    else { faust.schlag = 0; if (unitHover && greifbar(unitHover)) cmd(CMD.SLAP, unitHover); else play('schwung0', .5); }
    return;
  }
  if (e.button) return;
  if (S.tool === 'hand') {
    if (hebelAn) { cmd(CMD.LEVER, hebelAn % S.n, hebelAn / S.n | 0); faust.zu = .8; return; }
    if (tuerAn) { cmd(CMD.LOCK, tuerAn % S.n, tuerAn / S.n | 0); faust.zu = .8; return; }
    if (!unitHover && !ding) return;
    if (S.carry >= HAND) { play('nein'); return app.hud.log(() => X.UI.handIstVoll, true); }
    if (unitHover ? !greifbar(unitHover) : !ding) return play('nein');
    if (unitHover) cmd(CMD.GRAB, unitHover); else cmd(CMD.TAKE, Math.round(ding.x * 256), Math.round(ding.z * 256));
    faust.zu = 1; return play('greifen');
  }
  if (S.tool === 'frage') {
    if (unitHover) app.zeigeAkte({ id: unitHover }); else { const l = describe(true); if (l) app.zeigeAkte({ zeilen: l, feld: [...hover] }); }
    return play('klick');
  }
  if (S.tool === 'banner') {
    if (!hover) return;
    const t = hover[1] * S.n + hover[0];
    if (t === h.banner) cmd(CMD.BANNER, -1); else if (![T.FLOOR, T.CLAIMED].includes(S.map[t])) return play('nein'); else cmd(CMD.BANNER, ...hover);
    return play('banner');
  }
  if (hover) {
    const mark = S.tiles[(hover[1] * S.n + hover[0]) * 4 + 2], want = S.tool === 'graben' ? 1 : S.tool === 'fuellen' ? 2 : 0;
    drag = { from: hover, clear: want > 0 && mark === want };
  }
});
addEventListener('mouseup', e => {
  if (e.button === 2) rechts = 0;
  mouse.b &= e.button === 2 ? ~2 : e.button === 0 ? ~1 : ~0;
  sendInput();
  if (e.button || !drag) return;
  const to = hover ?? drag.to ?? drag.from, r = [...drag.from, ...to];
  if (S.tool === 'graben' || S.tool === 'fuellen') { cmd(CMD.MARK, ...r, drag.clear ? 0 : S.tool === 'graben' ? 1 : 2); play('graben', .7); }
  else if (S.tool === 'verkauf') { cmd(CMD.SELL, ...r); play('muenze'); }
  else if (S.tool.startsWith('falle')) cmd(CMD.TRAP, ...r, +S.tool.slice(5));
  else cmd(CMD.BUILD, ...r, +S.tool.slice(4));
  drag = null;
});
canvas.addEventListener('wheel', e => { e.preventDefault(); if (szene.an || kino.id) return; if (!S.ego) cam.d = Math.max(3.2, Math.min(34, cam.d * (e.deltaY > 0 ? 1.1 : .9))); else if (S.lock) nextAim(Math.sign(e.deltaY)); else look.d = Math.max(.7, Math.min(2.6, look.d * (e.deltaY > 0 ? 1.08 : .93))); }, { passive: false });

// ---- Hinweis am Mauszeiger ----
function tip(lines, anchor) {
  const t = $('tipp');
  t.hidden = !lines;
  tip.held = !!(lines && anchor);
  if (!lines) return;
  const key = lines.join('|');
  if (key !== tip.key) { tip.key = key; t.replaceChildren(el('strong', {}, lines[0]), ...lines.slice(1).filter(Boolean).map(l => l.startsWith('!') ? el('p', { className: 'rot' }, l.slice(1)) : el('p', {}, l))); }
  const hand = !anchor && canvas.classList.contains('hand'), b = anchor?.getBoundingClientRect(), w = t.offsetWidth, k = t.offsetHeight;
  const x = b ? b.left + b.width / 2 - w / 2 : mouse.px + (hand ? 74 : 18), y = b ? b.top - k - 14 : mouse.py + (hand ? 34 : 18);
  t.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px';
  t.style.top = Math.max(6, y + k > innerHeight - 6 ? mouse.py - k - 12 : y) + 'px';
}
/** Hebel: 0 Trockenraum, 1 Gefängnis, 2 Schmiede. Dazu seine Stellung */
const hebelArt = r => r === R.PRISON ? 1 : r === R.SMITH ? 2 : 0, hebelStand = a => a === 2 ? !h.forgeOff : a ? h.feed : h.toBar;
function describe(ganz = S.tool === 'frage') {
  if (!hover) return null;
  if (S.carry && S.tool === 'hand') {
    const g = S.hand[S.carry - 1], da = S.probe?.[0] === hover[1] * S.n + hover[0], v = da ? S.folge : 0;
    return [app.dingName(g), v ? (v >= NICHT ? '!' : '') + X.GRIFF_FOLGE[v] : '', S.carry > 1 ? X.UI.dazu(S.carry - 1) : ''];
  }
  if (drag) {
    const n = S.n, [x0, z0] = drag.from, [x1, z1] = hover;
    let k = 0;
    const trap = S.tool.startsWith('falle') ? +S.tool.slice(5) : 0, wall = j => S.map[j] < T.FLOOR;
    const ring = i => [i - 1, i + 1, i - n, i + n].some(j => S.map[j] === T.HEART);
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      const i = z * n + x, t = S.map[i];
      if (S.tool === 'graben' ? t >= T.EARTH && t <= T.WALL : S.tool === 'fuellen' ? (t === T.FLOOR || t === T.CLAIMED) && !S.room[i] && !S.trap[i] && !ring(i) && !heilig(i) : S.tool === 'verkauf' ? S.room[i] || S.trap[i]
        : t === T.CLAIMED && !S.room[i] && !S.trap[i] && !heilig(i) && (!trap || (!ring(i) && (!istTuer(trap) || (wall(i - 1) && wall(i + 1)) || (wall(i - n) && wall(i + n)))))) k++;
    }
    if (drag.clear) return [X.UI.markierungLoeschen];
    const r = +S.tool.slice(4), cost = S.tool === 'fuellen' ? FILL_COST * k : S.tool.startsWith('raum') ? ROOM_COST[r] * k : TRAP_COST[trap] * k;
    return [X.UI.nFelder(k), cost ? `${cost > h.gold ? '!' : ''}${X.UI.kosten(cost)}` : trap && !k ? '!' + (S.treppen.length && heilig(hover[1] * S.n + hover[0]) ? X.HEILIG : istTuer(trap) ? X.UI.tuerWaende : X.UI.nurFrei) : ''];
  }
  if (unitHover) {
    const i = findUnit(unitHover), u = S.units, k = u[i + U.kind];
    if (i < 0) return null;
    if (!k) return X.ERKLAERT.lord;
    const l = [X.UI.einheitStufe(unitHover === h.nemesis ? X.erzfeind(h.nemeses) : `${u[i + U.usage] & USE.AVENGER && k > 15 ? X.UI.raecher : ''}${X.rufname(unitHover, k)}, ${X.EINHEIT[k]}`, u[i + U.level]), `${X.TUT[u[i + U.task]]}. ${X.EINHEIT_INFO[k]}`.replace(/^./, c => c.toUpperCase())];
    if (u[i + U.mark] & 1) l.push(X.MARKEN.fuehrt);
    const me = merkmal(u[i + U.mark]); if (me.gesegnet) l.push('!' + X.MARKEN.gesegnet); if (me.elite) l.push(X.MARKEN.elite); if (me.elem) l.push(X.UI.fuehrt(X.ELEMENT[me.elem], me.stark)); if (u[i + U.task] === TASK.LOUNGE && X.KNEIPE[u[i + U.anim]]) l[1] = `${X.KNEIPE[u[i + U.anim]]}. ${X.EINHEIT_INFO[k]}`.replace(/^./, c => c.toUpperCase());
    if (isCreature(k) && u[i + U.want]) l.push(X.WUNSCH[u[i + U.want]][0] + '.');
    if (isCreature(k) && u[i + U.spite] > 60) l.push(X.UI.trotzigSatz);
    if (u[i + U.mark] & 2) l.push(X.MARKEN.eifer);
    if (u[i + U.mark] & 4) l.push('!' + X.MARKEN.stoert);
    if (isHero(k) && greifbar(unitHover)) l.push(X.GEFANGEN);
    if (isCreature(k)) l.push(X.UI.beduerfnisse(Math.round(u[i + U.hunger]), Math.round(u[i + U.tired]), Math.round(u[i + U.mood])));
    if (isCreature(k) && u[i + U.gear] % 100) l.push(X.UI.traegtStuecke(u[i + U.gear] % 100));
    if (u[i + U.pack]) l.push(X.UI.traegt(X.WARE[u[i + U.pack] % 10 - 1]));
    { const q = merkmal(u[i + U.mark]); if (q.high) l.push(X.UI.berauscht); else if (q.entzug) l.push(X.UI.brauchtKraut); }
    if (isCreature(k) && u[i + U.purse]) l.push(X.UI.imBeutel(u[i + U.purse]));
    for (const b in X.LAGE) if (u[i + U.usage] & b) l.push(X.LAGE[b] + '.');
    if (u[i + U.carry]) l.push(X.UI.traegtGold(u[i + U.carry]));
    return l;
  }
  if (hebelAn) { const a = hebelArt(S.room[hebelAn]), H = [X.HEBEL, X.RIEGEL, X.AMBOSS][a], v = hebelStand(a); return [H[0], H[1](v), S.tool === 'hand' ? H[2](v) : X.UI.hebelHand]; }
  if (ding) return [app.dingName(ding), !ganz ? '' : ding.ware === GOODS.BODY ? X.ERKLAERT.leiche[1] : X.ERKLAERT.ware[ding.ware]];
  { const m = S.n / 2, d = Math.max(Math.abs(hover[0] + .5 - m), Math.abs(hover[1] + .5 - m)); if (S.map[hover[1] * S.n + hover[0]] === T.HEART && d > 1.6 && h.skullCount) return X.SCHAEDEL(h.skullCount); }
  const i = hover[1] * S.n + hover[0], r = S.room[i];
  if (i === h.banner) return ['Banner', X.UI.bannerTipp, S.tool === 'banner' ? X.UI.bannerWeg : ''];
  if (r) {
    const [at, v] = S.probe ?? [];
    const name = app.ortsname(hover[0], hover[1]), l = name ? [name, ganz ? `${X.RAUM[r]}. ${X.RAUM_INFO[r]}` : X.RAUM[r]] : [X.RAUM[r], ganz ? X.RAUM_INFO[r] : ''];
    if (at === i && v) {
      const zu = S.probe[3] % 100, offen = S.probe[3] / 100 | 0;
      l.push(X.UI.raumWirkung(v % 10000, v / 10000 | 0), zu ? X.TUERBONUS(zu, offen) : ganz ? X.TUERTIPP : '', X.DECKE[S.probe[2]]);
    }
    if (r === R.TREASURY) l.push(X.UI.goldHier(S.store[i]));
    if (r === R.LAIR) l.push(S.store[i] ? X.UI.belegt(X.EINHEIT[S.store[i] - 1]) : X.UI.frei);
    if (r === R.BUTCHER) l.push(X.UI.fleischHier(S.store[i] >> 8));
    if (r === R.PANTRY) l.push(X.UI.speise(S.store[i] & 255, S.store[i] >> 8));
    if (r === R.TAVERN) { const b = S.bar[i] & 15; l.push(b ? X.SCHANKRAUM[b] : '!' + X.SCHANKRAUM.zu); if (b) l.push(X.UI.imVorrat(h.meals, h.jars)); }
    if (r === R.COMPOST) l.push(X.UI.leichen(S.store[i] & 255, S.store[i] >> 8));
    if (r === R.GROW) l.push((S.store[i] & 255) > 2 ? X.UI.reif : X.UI.waechst(S.store[i] & 255), S.store[i] >> 8 ? X.UI.geduengt : X.UI.ungeduengt);
    if (r === R.DRY) l.push(X.UI.buendel(S.store[i] & 255, S.store[i] >> 8, (S.jar[i] & 15) + (S.jar[i] >> 4)), X.HEBEL[1](h.toBar), h.krautFest ? '!' + X.MELDUNG[116]() : '');
    if (r === R.ARMORY) l.push(...S.items.filter(q => q.at === i).map(q => X.gegenstand(q)));
    if (r === R.SMITH) l.push(h.forgeOff ? X.AMBOSS[1](0) : h.forgeTier ? X.UI.inArbeit(X.gegenstand({ slot: h.forgeSlot, tier: h.forgeTier, rarity: 0, affix: [] }), Math.floor(h.forge * 100)) : X.UI.versorgt, X.UI.bauteileIst(Math.floor(h.parts), Math.floor(h.partsCap)));
    if (r === R.LIBRARY) l.push(X.FORSCHT(h));
    if (r === R.TORTURE) l.push(geraet(i) ? X.UI.geraetIst(X.GERAET[geraet(i)], S.store[i]) : X.UI.ausholen, X.EIGENE_FOLTER);
    if (r === R.PRISON) l.push(S.store[i] ? X.UI.zelleBelegt : X.UI.zelleFrei, X.RIEGEL[1](h.feed));
    if (r === R.FARM) l.push(X.UI.pilzeReif(S.store[i]));
    return l;
  }
  if (S.trap[i]) return [X.FALLE[S.trap[i]], X.FALLE_INFO[S.trap[i]], S.trapT[i] === WRECK ? X.UI.falleZerstoert(TRAP_COST[S.trap[i]], TRAP_PARTS[S.trap[i]]) : S.trapT[i] === UNBUILT ? X.UI.bestellt : istTuer(S.trap[i]) || istZaun(S.trap[i]) ? X.UI.zustand(100 - Math.round(S.tiles[i * 4 + 3] / 2.55)) : '', istTuer(S.trap[i]) && S.trapT[i] !== WRECK && S.trapT[i] !== UNBUILT ? S.tool === 'hand' ? X.SCHLOSS[0](istZu(S.map[i])) : X.SCHLOSS[1] : ''];
  const mark = S.tiles[i * 4 + 2];
  if (ganz) return [X.FELD[S.map[i]], X.ERKLAERT.feld[S.map[i]], S.map[i] === T.CLAIMED ? X.ERKLAERT.adern : S.map[i] === T.HEART ? X.UI.herzLeben(Math.ceil(h.heart), h.heartMax) : '', S.tiles[i * 4 + 1] ? X.UI.keinWeg : mark === 1 ? X.UI.markiert : mark === 2 ? X.UI.wirdGefuellt : '', S.loose[i] ? X.ERKLAERT.gold(S.loose[i]) : '', heilig(i) ? X.HEILIG : ''];
  return [X.FELD[S.map[i]], S.tiles[i * 4 + 1] ? X.UI.keinWeg : mark === 1 ? X.UI.wirdGegraben : mark === 2 ? X.UI.wirdGefuellt : X.FELD_INFO[S.map[i]], S.loose[i] ? X.UI.goldLiegt(S.loose[i]) : '', heilig(i) && S.map[i] >= T.FLOOR ? X.HEILIG : ''];
}
function findUnit(id) { for (let i = 0; i < S.units.length; i += US) if (S.units[i] === id) return i; return -1; }

function pick(c) {
  if (!S.map || !mouse.in) return null;
  const d = c.ray(mouse.x, mouse.y), n = S.n;
  if (d[1] >= 0) return null;
  for (let t = (wallH - c.eye[1]) / d[1], k = 0; k < 4000; t += .04, k++) {
    const x = Math.floor(c.eye[0] + d[0] * t), z = Math.floor(c.eye[2] + d[2] * t), y = c.eye[1] + d[1] * t;
    if (x < 1 || z < 1 || x > n - 2 || z > n - 2) { if (y <= 0) return null; continue; }
    if (y <= 0 || S.map[z * n + x] < T.FLOOR) return [x, z];
  }
  return null;
}
function pickUnit(c) {
  let id = 0, near = 26;
  for (let i = S.tool === 'frage' && h.lord !== SEAT && h.lord !== DEAD ? 0 : US; i < S.units.length; i += US) {
    if (S.units[i + U.held]) continue;
    const p = c.project(S.units[i + U.x], HEIGHT[S.units[i + U.kind]] * SCALE * .5, S.units[i + U.z]);
    if (!p) continue;
    const d = Math.hypot((p[0] - mouse.x) * shown.w / 2, (p[1] - mouse.y) * shown.h / 2);
    if (d < near) { near = d; id = S.units[i]; }
  }
  return id;
}

function resize() {
  const s = devicePixelRatio || 1;
  G.resize(exact?.[0] ?? Math.round(innerWidth * s), exact?.[1] ?? Math.round(innerHeight * s), settings.hoehe);
  // Das vergrößerte Bild ragt höchstens ein Pixel über den Rand, Mausberechnungen brauchen das genaue Maß
  shown = { w: G.w * G.scale / s, h: G.h * G.scale / s };
  document.documentElement.style.setProperty('--kopf', ($('oben').offsetHeight || 46) + 10 + 'px');
  document.documentElement.style.setProperty('--fuss', $('leiste').offsetHeight + 20 + 'px');
}
// Genaue Größe in Gerätepixeln, auch bei krummem Zoom. Sonst verzerrt der Browser einzelne Zeilen.
let exact = null;
const watch = new ResizeObserver(([e]) => { const b = e.devicePixelContentBoxSize?.[0]; exact = b ? [b.inlineSize, b.blockSize] : null; resize(); });
try { watch.observe(canvas, { box: 'device-pixel-content-box' }); } catch { watch.observe(canvas); }
const leisten = new ResizeObserver(resize); leisten.observe($('oben')); leisten.observe($('leiste'));
addEventListener('resize', resize);

// ---- Bild ----
const mix = (a, b, t) => a + (b - a) * t, avg = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
let last = performance.now(), hudAt = 0, slowAt = 0, walkT = 0, lastCam = null, halt = false, squash = 1, wallH = WALL_H;

const WAFFEN = [0, 1, 2, 3, 4].flatMap(a => [0, 1, 2, 3].map(g => `waffe${a}${g}`));
/** Leuchtendes Band hinter der Klinge, gerechnet aus derselben Bewegung wie die Figur. Dazu ein Glanz beim Aufladen und vor wuchtigen Hieben. */
function schweif(out, glanz, kind, act, mv, p, cls, unit, power, tier, el) {
  const crit = act === ACT.CRIT;
  if (!(act === ACT.LIGHT || act === ACT.HEAVY || crit)) return;
  const g = GRIFF[kind], left = LINKS.has(mv), [k0, k1] = kind === 0 ? KLINGEN[cls] : g ? [g[4], g[5]] : [0, 0];
  if (!k1 || STUMPF.has(mv) && !crit) return;
  if (p < 1.02) {
    const load = kind === 0 ? power % 2 : act === ACT.HEAVY && p > .7 ? .5 : 0;
    if (load > 0) { const q = klinge(kind, k1 * .85, probe(mv, cls, kind, Math.min(p, 1), crit), unit, left); glanz.push([...q, .1 + load * .2, .9 * load, .5 * load, .2 * load]); }
    return;
  }
  const end = Math.min(p, 2.1), from = Math.max(1, end - (kind ? .55 : .7)), fade = p > 2 ? Math.max(0, 1 - (p - 2) * 2.4) : 1, n = 9;
  if (fade <= 0 || end <= from) return;
  const col = el ? ELEMENTFARBE[el] : tier > 4 ? [.75, .3, 1.1] : kind === 0 ? [1, .92, .8] : isHero(kind) ? [.8, .85, 1] : [1, .7, .45], str = (act === ACT.HEAVY || crit ? .75 : .5) * fade;
  let a = null;
  for (let i = 0; i <= n; i++) {
    const f = i / n, P = probe(mv, cls, kind, from + (end - from) * f, crit), q = [klinge(kind, k0, P, unit, left), klinge(kind, k1, P, unit, left), f * f * str];
    if (a) for (const [r, v] of [[a, 0], [a, 1], [q, 1], [a, 0], [q, 1], [q, 0]]) out.push(...r[v], ...col, r[2], v);
    a = q;
  }
}
/** Beginnt gerade ein Hieb, zeigt ein Schlagbogen seine volle Reichweite */
function bogen(id, kind, act, mv, p, x, z, dx, dz, lv, power, el) {
  const war = hiebe.get(id), los = (act === ACT.LIGHT || act === ACT.HEAVY || act === ACT.CRIT) && p >= .97 && p < 2.2;
  if (!los) { if (war !== undefined) hiebe.delete(id); return; }
  if (war === mv + act * 100 || !S.moves) return;
  hiebe.set(id, mv + act * 100);
  const form = act === ACT.CRIT ? 's' : BOGEN[mv]; if (!form || form === '-') return;
  const n = BOGEN.length * 3, R = (S.moves[n + kind] || .6) * (act === ACT.CRIT ? 1 : S.moves[mv * 3] || 1), A = Math.acos(Math.max(-1, Math.min(1, S.moves[mv * 3 + 1] ?? .5)));
  const kunst = mv > 46 && (mv - 47) % 4 === 3, wucht = kunst ? 3 : act === ACT.CRIT || act === ACT.HEAVY ? 2 : 1, lord = !kind;
  const l = Math.hypot(dx, dz) || 1, col = lord ? (kunst ? [1.4, 1.2, 1] : [1.15, 1.08, .95]) : isHero(kind) ? [.75, .85, 1.15] : [1.25, .55, .3];
  eff.hieb(form, { x, z, y: HEIGHT[kind] * lv * .55, dx: dx / l, dz: dz / l }, R, A, wucht, el, col, lord ? 1.25 + .3 * wucht + .3 * (power % 2) : szene.an ? 0 : .8 + .15 * wucht);
  if (lord && !kunst) play('schnitt' + Math.min(2, wucht), .8);
  if (kunst && lord) play('kunst' + ((mv - 47) / 4 | 0)); if (kunst && lord) W.kunst((mv - 47) / 4 | 0, x, z, dx / l, dz / l, R);
  // Schwere Körper lassen den Boden stauben
  else if (act === ACT.HEAVY && (kind === 2 || kind === 4 || kind === 6 || kind === 9)) { const px = x + dx / l * R * .7, pz = z + dz / l * R * .7; dunst.wolke(3, px, .06, pz, 7, { v: .9, s: .12, d: .9 }); dunst.steine(px, .05, pz, 4, 1, { s: .7 }); if (form === 'b' || form === 'o') { dunst.mal(MAL.RISS, px, pz, .5, 4, [.4, .2, .08], { auf: .08 }); welle(px, .1, pz, .9, .035, 260, 1); } }
}
/** Ist dort Wand, Boden, Decke oder Einrichtung? Für die Kameras im Dungeon. */
const shut = (x, y, z) => { const n = S.n, mid = n / 2 + .5, t = (z | 0) * n + (x | 0), m = S.map[t]; return m < T.FLOOR || y < .07 || (y > (S.high ? S.high[t] / 50 : 1.15) - .1) || (m === T.HEART && y < 2.3 && Math.abs(Math.abs(x - mid) - 1.95) < .3 && Math.abs(Math.abs(z - mid) - 1.95) < .3) || (S.essen.has(t) && y < 1.1 && Math.abs(x % 1 - .5) < .38 && Math.abs(z % 1 - .42) < .32) || (m === T.HEART && y < .75 - .3 * Math.max(Math.abs(x - mid), Math.abs(z - mid)) + .18); };
const ZEICHEN = ['z_gold', 'z_fleisch', 'z_bier', 'z_waffe', 'z_kampf', 'z_weg', 'z_zorn', 'z_herz', 'z_angst', 'z_kraut', 'z_hilfe', 'z_schloss', 'z_stern'], WUNSCHBILD = ['', 'z_gold', 'z_fleisch', 'z_bier', 'z_waffe', 'z_kampf', 'z_weg', 'z_kraut'], BESTELLT = ['', 'z_bier', 'z_fleisch', 'z_kraut'];
let hebelAn = 0, tuerAn = 0, wolken = [];
const zuege = new Map();
/** Jede Figur hat eigene Farben. Die Zahl dafür reist in der Länge der Blickrichtung mit, siehe saat in gfx.js. */
function tracht(inst, id, kind) {
  if (!kind) return;
  let w = Math.imul(id ^ 0x2f6b, 0x9e3779b1); w = Math.imul(w ^ w >>> 15, 0x85ebca6b); w = Math.imul(w ^ w >>> 13, 0xc2b2ae35) >>> 9;
  const l = Math.hypot(inst[2], inst[3]) || 1, f = (1.03 + .94 * (w % 4096) / 4096) / l;
  inst[2] *= f; inst[3] *= f;
}
const kbund = (g, fein) => (g === GOODS.WET ? 'kraut_f' : 'kraut_t') + (fein ? 'p' : '');
/** Rauch ausatmen: weiche Wölkchen, die aufsteigen und größer werden */
function qualm(x, y, z, dx, dz, k = 1) {
  if (wolken.length < 640) wolken.push({ x, y, z, vx: dx * .26 + (Math.random() - .5) * .1, vz: dz * .26 + (Math.random() - .5) * .1, vy: .06 + Math.random() * .08, t: 0, d: 2 + Math.random() * 1.8, k, r: .3 });
}
/** Schwaden, die noch lange grün im Raum hängen und langsam umherziehen */
function schwaden(x, y, z, dx, dz, fein) {
  if (wolken.length < 560) wolken.push({ x, y, z, vx: dx * .5 + (Math.random() - .5) * .3, vz: dz * .5 + (Math.random() - .5) * .3, fein, vy: .05 + Math.random() * .05, t: 0, d: 13 + Math.random() * 9, k: 1, r: .5 + Math.random() * .35, zieht: Math.random() * 6.283 });
}
/** Tüte in der Hand oder im Maul, Glut und Rauch. leib: [x, z, dx, dz, y, Größe] */
function raucht(L, glanz, id, kind, leib, ort, s, fein) {
  const [x, z, dx, dz, y, lv] = leib, k = zug(id), war = zuege.get(id) ?? k, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, H = HEIGHT[kind] * lv, zieht = k > .1 && k < .32;
  zuege.set(id, k);
  L.tuete.push(ort[0], ort[2], ux, uz, ort[1], .8, 0, 0);
  glanz.push([ort[0] + ux * .09, ort[1] + .03, ort[2] + uz * .09, zieht ? .11 : .06, .6, zieht ? .3 : .16, .05]);
  if (!S.speed) return;
  if (Math.random() < s * 3) qualm(ort[0] + ux * .08, ort[1] + .02, ort[2] + uz * .08, 0, 0, .22);
  if (k > .42 && k < .68 && Math.random() < s * 22) qualm(x + ux * .08, y + H * .9, z + uz * .08, ux, uz);
  if (k > .42 && k < .68 && Math.random() < s * 5) schwaden(x + ux * .14, y + H, z + uz * .14, ux, uz, fein);
  if (war <= .42 && k > .42) { const v = Math.max(0, 1 - Math.hypot(x - (blend > .5 ? S.units[U.x] : cam.x), z - (blend > .5 ? S.units[U.z] : cam.z)) / (blend > .5 ? 7 : cam.d)); if (v > .05) { play('rauch', v * .8); if (Math.random() < .16) setTimeout(() => play(Math.random() < .5 ? 'husten' : 'gekicher', v * .8), 500); } }
}
/** Zeichnet die Hand am Zeiger und liefert die Plätze für das, was sie hält */
function haltHand(c, L, s, now) {
  L.hand = [];
  const da = hover && S.tool === 'hand' && !drag;
  canvas.classList.toggle('hand', !!da);
  if (!da) return null;
  faust.schlag = Math.min(1, faust.schlag + s * 3.4);
  const will = S.carry ? .85 : unitHover || ding ? .3 : .08;
  faust.zu += (will - faust.zu) * Math.min(1, s * 14);
  // Über dem Boden, auf den gezeigt wird, damit der Zeiger dort liegt, wo die Finger sind
  const d = c.ray(mouse.x, mouse.y), y = wallH + .45, t = (y - c.eye[1]) / d[1], x = c.eye[0] + d[0] * t, z = c.eye[2] + d[2] * t, g = Math.max(.5, cam.d * .12);
  const p = faust.schlag, hieb = p < 1 ? Math.sin(p * Math.PI) : 0, w = cam.yaw + Math.PI + .3 - (p < 1 ? Math.sin(p * Math.PI * 2) * 1.1 : 0), sx = Math.sin(w), sz = Math.cos(w);
  const v = Math.max(-1, Math.min(1, (x - faust.x) * 3)); faust.kipp += (v - faust.kipp) * Math.min(1, s * 8); faust.x = x; faust.z = z;
  const f = faust.zu, row = pose.frei({ ap: .1 + f * .95, op: .1 + f * .7, oy: -f * .35, ln: .12 + f * .25 - hieb * .5, sd: -faust.kipp * .4 + hieb * .8, y: .02 * Math.sin(now / 700) });
  const hx = x - sx * .3 * g, hz = z - sz * .3 * g;
  L.hand.push(hx, hz, sx, sz, y - .5 * g * squash, g, row < 0 ? 0 : 100 + row, 0);
  const n = S.hand.length;
  return { x, z, platz: i => { const a = n > 1 ? (i - (n - 1) / 2) * Math.min(.62, 2.6 / n) : 0, r = n > 1 ? .2 + .035 * n : 0, q = Math.sin(now / 260 + i * 1.9) * .02; return [x + (Math.sin(a) * Math.cos(cam.yaw) + Math.cos(a) * Math.sin(cam.yaw)) * r, y - .12 - (i % 2) * .1 + q, z + (-Math.sin(a) * Math.sin(cam.yaw) + Math.cos(a) * Math.cos(cam.yaw)) * r]; } };
}
/** Blut auf der Linse, läuft langsam ab */
function spritzer(n) {
  const c = $('spritzer'), g = c.getContext('2d');
  if (performance.now() - (spritzer.t ?? -1e9) > 2600) { c.width = 480; c.height = 270; }
  spritzer.t = performance.now();
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 6.283, d = 90 + Math.random() * 190, x = 240 + Math.cos(w) * d, y = 135 + Math.sin(w) * d * .62, r = 1.5 + Math.random() * Math.random() * 13;
    g.fillStyle = `rgba(${70 + Math.random() * 60 | 0},${Math.random() * 8 | 0},4,${.55 + Math.random() * .35})`;
    g.beginPath(); g.ellipse(x, y, r * (1 + Math.random()), r, w, 0, 6.283); g.fill();
    if (r > 5) g.fillRect(x - 1, y, 1.5 + Math.random() * 1.5, r * (2 + Math.random() * 5));
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + Math.cos(w) * r * (1.5 + k) + Math.random() * 6 - 3, y + Math.sin(w) * r * (1.5 + k) + Math.random() * 6 - 3, r * .28 * Math.random() + .6, 0, 6.283); g.fill(); }
  }
  c.classList.remove('weg'); void c.offsetWidth; c.classList.add('weg');
}
/** Schriftzug nach dem Sieg über einen Anführer */
function triumph(name) {
  $('sieg').replaceChildren(el('b', {}, X.UI.anfuehrerGefallen), el('span', {}, name)); play('sieg');
  document.body.classList.remove('sieg'); void document.body.offsetWidth; document.body.classList.add('sieg');
  clearTimeout(triumph.t); triumph.t = setTimeout(() => document.body.classList.remove('sieg'), 3600);
}
// Einstellungen der Filmkamera: Winkel zur Linie Mörder und Opfer, Abstand, Höhe, Neigung, Brennweite. Alle auf derselben Seite, sonst springt die Handlung.
const BILDER = [[1.35, 1, .42, 0, .8], [2.25, .72, .2, .07, .74], [.9, .76, .16, -.13, .7], [1.65, .95, .3, 0, .84]];
// Wer in der Szene abhebt: Beginn, oben, Beginn des Falls, unten, Höhe. Reihenfolge wie FINALE.
const HUB = { 1: [.26, .5, .62, .67, .13], 3: [.38, .65, .66, .7, .26], 5: [.2, .44, .455, .5, .24], 7: [.18, .5, .69, .75, .24], 9: [.13, .4, .74, .8, .4] };
// Modelle, die Einschläge aus dem Boden reißen oder wachsen lassen, siehe flammen.js
const BROCKEN = ['scholle', 'brocken', 'zapfen'].flatMap(k => [1, 2, 3].map(i => k + i));
const sanft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const VORLAUF = () => S.ego ? .4 : 1.05, RUNDE = 2.9;
/** Todesstoß: Die Welt steht, die Kamera fliegt heran, dann vier Einstellungen mit Zeitlupe. Beim letzten Treffer steht die Zeit und die Kamera fährt einmal herum. */
function filmen(eye, dir, s, k) {
  const mk = findUnit(h.killer), mv = findUnit(h.victim), da = h.finale >= 0 && S.speed > 0 && app.started && !benchOn && (k > .95 || !S.ego) && mk >= 0 && mv >= 0;
  let zeit = 1;
  if (da) {
    const u = S.units, m = MARKEN[h.style], alt = szene.p ?? 0, letzter = m.at(-1);
    // Zwischen zwei Ticks weiterrechnen, sonst ruckt die Kamera in der Zeitlupe
    const p = szene.p = Math.max(szene.an ? alt : 0, mix(szene.f0 ?? h.finale, h.finale, Math.min(1, (performance.now() - recv) / step)));
    if (!szene.an) {
      const fern = Math.hypot(u[mk + U.x] - u[mv + U.x], u[mk + U.z] - u[mv + U.z]) > 1, o = fern ? .85 : .5;
      szene.x = mix(u[mk + U.x], u[mv + U.x], o); szene.z = mix(u[mk + U.z], u[mv + U.z], o);
      szene.quer = Math.atan2(u[mv + U.x] - u[mk + U.x], u[mv + U.z] - u[mk + U.z]); szene.bild = -1; szene.hoehe = .26; szene.vor = 0; szene.rund = null;
      szene.gross = Math.max(.95, Math.min(1.35, Math.max(HEIGHT[u[mk + U.kind]], HEIGHT[u[mv + U.kind]]) / HEIGHT[16]));
      // Die Seite mit mehr Platz gewinnt, bei Gleichstand die nähere
      const blick = S.ego ? look.yaw : cam.yaw + Math.PI, wert = q => BILDER.reduce((v, b) => v + Math.min(platzNach(szene.quer + q * b[0]), b[1] + .15), 0) + .3 * Math.cos(szene.quer + q * 1.35 - blick);
      szene.seite = wert(1) > wert(-1) ? 1 : -1;
      drag = null; rechts = 0; hover = null; mitte = null; tip(null); if (S.ego) cmd(CMD.INPUT, 0, 0, 0, 0, 0); sent.input = '';
      play('heran', S.ego ? .6 : 1);
    }
    szene.vor += s;
    const bild = p < Math.min(m[0], .34) - .05 ? 0 : p < letzter - .12 ? 1 : p < letzter + .1 ? 2 : 3;
    if (bild !== szene.bild) {
      szene.bild = bild; szene.start = p; let best = -9;
      for (const d of [0, .3, -.3, .6, -.6, .9]) { const w = szene.quer + szene.seite * (BILDER[bild][0] + d), v = Math.min(platzNach(w), BILDER[bild][1] * szene.gross + .1) - Math.abs(d) * .12; if (v > best) { best = v; szene.yaw = w; } }
    }
    for (const q of m) if (p > q - (q === letzter ? .035 : .02) && p < q + (q === letzter ? .055 : .025)) zeit = q === letzter ? .24 : .4;
    if (szene.vor < VORLAUF()) zeit = 0;
    const [, r0, y0, neig, brenn] = BILDER[bild], f = Math.min(1, (p - szene.start) / (bild === 3 ? 1 - letzter - .1 : .3)), g = szene.gross; let w = szene.yaw - szene.seite * f * [.22, .18, .1, .5][bild];
    const boden = bild === 3 || (h.style === 6 && p > .3) || (h.style === 5 && p > .52) || (h.style === 9 && p > .74), hub = HUB[h.style], hoch = hub ? hub[4] * sanft(hub[0], hub[1], p) * (1 - sanft(hub[2], hub[3], p)) : 0;
    szene.hoehe += ((boden ? .13 : .27 * g) - szene.hoehe) * Math.min(1, s * 6);
    let rad = Math.min(r0 * g * [1 - .14 * f, 1 - .08 * f, 1 - .12 * f, 1 + .3 * f][bild] + hoch * .4, Math.max(.32, platzNach(w) - .1)), y = y0 * g + (bild === 3 ? .55 * f * f : 0) + hoch * .6, roll = neig * szene.seite * (1 - .3 * f), fov = brenn - (bild === 2 ? .1 * f : 0);
    // Rundfahrt um den eingefrorenen Augenblick
    if (!szene.rund && h.finale >= letzter + .006) {
      const ring = Array.from({ length: 48 }, (_, i) => Math.min(1.02 * g, Math.max(.34, platzNach(i / 48 * 6.28319) - .12)));
      const eng = ring.map((_, i) => Math.min(ring[(i + 47) % 48], ring[i], ring[(i + 1) % 48]));
      szene.rund = { t: 0, w, y, rad, fov, roll, ring: eng.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((a, d) => a + eng[(i + d + 48) % 48], 0) / 7) }; play('drehen');
    }
    const R0 = szene.rund;
    if (R0 && R0.t < RUNDE) {
      R0.t += s; zeit = R0.t < RUNDE - .15 ? .035 : 1;
      const t = R0.t / RUNDE, e = t * t * (3 - 2 * t), an = sanft(0, .16, t); w = R0.w - szene.seite * e * 5.9;
      const q = ((w / 6.28319 * 48) % 48 + 48) % 48, i = Math.floor(q), eng = mix(R0.ring[i], R0.ring[(i + 1) % 48], q - i);
      rad = mix(R0.rad, eng, an); y = mix(R0.y, Math.min(.92, .24 * g + .2 * Math.sin(Math.PI * t) + Math.max(0, .85 * g - eng) * .7), an) + hoch * .5; roll = mix(R0.roll, -.1 * szene.seite * Math.sin(Math.PI * t), an); fov = mix(R0.fov, .8, an);
      szene.bild = 2; szene.start = p;
    }
    szene.q = [szene.x - Math.sin(w) * rad, y, szene.z - Math.cos(w) * rad]; const ziel = [szene.x - szene.q[0], szene.hoehe + hoch - y, szene.z - szene.q[2]], l = Math.hypot(...ziel);
    szene.z3 = ziel.map(v => v / l); szene.roll = roll; szene.fov = fov; szene.blick = w;
  }
  if (!da) { szene.p = 0; if (performance.now() < stopp) zeit = szene.zeit = .03; }
  if (da !== szene.an) { szene.an = da; spaeter = []; szene.zahl += da; document.body.classList.toggle('szene', da); szene.gesandt = -1; }
  szene.zeit += (zeit - szene.zeit) * Math.min(1, s * 22); if (Math.abs(szene.zeit - zeit) < .02) szene.zeit = zeit;
  // Auf langsamen Rechnern läuft die Szene langsamer, statt Bilder zu verschlucken
  if (S.speed && (Math.abs(szene.zeit - szene.gesandt) > (szene.zeit === zeit ? 0 : .12) || da && Math.abs(Math.min(1, 100 / szene.dt) - szene.rate) > .2)) { if (szene.zeit < .7 && szene.gesandt > .8 && szene.vor > VORLAUF()) play('dehnen', .8); app.takt(); }
  szene.uhr += s * 1000 * szene.zeit;
  szene.w = Math.max(0, Math.min(1, szene.w + (da ? s / (S.ego ? .35 : 1) : -s / (S.ego ? .55 : .9))));
  if (!szene.w) { szene.roll = 0; return 0; }
  const e = szene.w * szene.w * (3 - 2 * szene.w);
  if (S.ego) for (let i = 0; i < 3; i++) { eye[i] = mix(eye[i], szene.q[i], e); dir[i] = mix(dir[i], szene.z3[i], e); }
  else {
    // Aus der Höhe: erst über das Paar, dann hinab. Der Blick bleibt dabei auf ihm.
    const q = sanft(0, .62, szene.w); eye[0] = mix(eye[0], szene.q[0], q); eye[2] = mix(eye[2], szene.q[2], q); eye[1] = szene.q[1] + (eye[1] - szene.q[1]) * (1 - e) ** 2;
    const z = [szene.q[0] + szene.z3[0] - eye[0], 0, 0], d = Math.hypot(szene.x - szene.q[0], szene.z - szene.q[2]) || .3, t = d / (Math.hypot(szene.z3[0], szene.z3[2]) || 1), a = sanft(0, .4, szene.w);
    for (let i = 0; i < 3; i++) z[i] = szene.q[i] + szene.z3[i] * t - eye[i];
    const l = Math.hypot(...z) || 1; for (let i = 0; i < 3; i++) dir[i] = mix(dir[i], z[i] / l, a);
  }
  const m = Math.hypot(...dir) || 1; for (let i = 0; i < 3; i++) dir[i] /= m;
  for (let i = 0; i < 3; i++) eye[i] += (Math.random() - .5) * shake * .3 * e;
  return e;
}
/** Kamera aus der Draufsicht zu einem Ort q mit Blick z3 bringen, w von 0 bis 1. ziel: worauf sie schaut */
function anflug(eye, dir, q, z3, zx, zz, w) {
  const e = w * w * (3 - 2 * w), v = sanft(0, .62, w); eye[0] = mix(eye[0], q[0], v); eye[2] = mix(eye[2], q[2], v); eye[1] = q[1] + (eye[1] - q[1]) * (1 - e) ** 2;
  const t = (Math.hypot(zx - q[0], zz - q[2]) || .3) / (Math.hypot(z3[0], z3[2]) || 1), a = sanft(0, .4, w), z = [0, 1, 2].map(i => q[i] + z3[i] * t - eye[i]), l = Math.hypot(...z) || 1;
  for (let i = 0; i < 3; i++) dir[i] = mix(dir[i], z[i] / l, a);
  const m = Math.hypot(...dir) || 1; for (let i = 0; i < 3; i++) dir[i] /= m;
  return e;
}
// ---- Auftritte: Die erste Kreatur jeder Art und besondere Anführer bekommen eine Kamerafahrt. Der Dungeon läuft dabei weiter. ----
const kino = { q: [], id: 0, art: '', t: 0, w: 0, x: 0, z: 0, yaw: 0, ende: 0, druck: 0, halt: false, tempo: 1, zahl: 0 };
/** Auftritt anmelden. Er beginnt, sobald niemand sonst im Bild ist. */
function ruft(art, id) { if (settings.auftritte && !benchOn && !S.ego && kino.q.length < 3) kino.q.push({ art, id, t: performance.now() }); }
function vorhang() {
  if (!kino.id) return;
  kino.id = 0; kino.halt = false; kino.druck = 0; document.body.classList.remove('kino'); keys.clear();
  setTimeout(() => { if (!kino.id) $('kino').hidden = true; }, 600);
  if (S.speed === 1 && kino.tempo > 1) app.setSpeed(kino.tempo);
}
const KINO_NAH = 4.4, HALTEN = 2;
function auftritt(eye, dir, s, a) {
  const u = S.units;
  if (!kino.id && kino.q.length) {
    // Was zu lange warten musste, ist keine Neuigkeit mehr
    kino.q = kino.q.filter(q => performance.now() - q.t < 25000 && findUnit(q.id) >= 0);
    const q = kino.q[0];
    if (q && !S.ego && !blend && !szene.w && !app.menu.open && S.speed && app.started && !h.over && !h.danger && !kino.w && !S.carry && !drag) {
      kino.q.shift(); const i = findUnit(q.id), k = u[i + U.kind];
      Object.assign(kino, { id: q.id, art: q.art, t: 0, ende: 0, druck: 0, halt: false, x: u[i + U.x], z: u[i + U.z], yaw: Math.atan2(u[i + U.dx], u[i + U.dz]), tempo: S.speed, zahl: kino.zahl + 1, r: 9, v: 0, neben: Math.random() < .5 ? -1 : 1 });
      if (S.speed !== 1) app.setSpeed(1); drag = null; rechts = 0; folgt = 0; fahrt = null; app.zeigeAkte(null); tip(null); keys.clear();
      const held = q.art === 'held', w = wer(q.id);
      kino.ring = el('i', { className: 'ring' }); kino.schild = el('div', { className: 'name' }, el('small', {}, X.AUFTRITT[q.art]), el('b', {}, q.id === h.nemesis ? X.erzfeind(h.nemeses) : held ? X.UI.gegner(w.name, X.EINHEIT[k], u[i + U.level]) : X.EINHEIT[k]), el('span', {}, held ? X.VORSPANN_HELD[q.id % X.VORSPANN_HELD.length] : `${w.name}. ${X.VORSPANN[k] ?? ''}`));
      $('kino').hidden = false; $('kino').replaceChildren(kino.schild, el('div', { className: 'halten' }, X.AUFTRITT.halten, kino.ring)); void $('kino').offsetWidth; document.body.classList.add('kino'); play(held ? 'horn' : 'spalt', .8); play('heran', .8);
    }
  }
  const i = kino.id ? findUnit(kino.id) : -1;
  if (kino.id) {
    const lauft = S.speed > 0 ? s : 0; kino.t += lauft; kino.druck = Math.max(0, Math.min(HALTEN, kino.druck + (kino.halt ? s : -s * 2.5))); kino.ring.style.setProperty('--p', (kino.druck / HALTEN).toFixed(3));
    const held = kino.art === 'held', weg = i < 0 || u[i + U.held] || szene.an || app.menu.open || h.over || (!held && (h.danger || u[i + U.task] === TASK.FIGHT || u[i + U.task] === TASK.FAINT));
    if (weg || kino.druck >= HALTEN || (kino.ende && kino.t > kino.ende) || kino.t > (held ? 7.5 : 80)) vorhang();
    kino.schild.classList.toggle('weg', kino.t > (held ? 7 : 6));
  }
  if (kino.id && i >= 0) {
    const j = prevAt.get(kino.id) ?? -1, P = prev.units, x = j < 0 ? u[i + U.x] : mix(P[j + U.x], u[i + U.x], a), z = j < 0 ? u[i + U.z] : mix(P[j + U.z], u[i + U.z], a), k = u[i + U.kind], H = HEIGHT[k] * SCALE * wuchs(k, u[i + U.level], u[i + U.mark]), g = Math.max(.9, H / .37) * (VIERBEINER.has(k) ? 1.75 : 1), schwur = u[i + U.act] % 100 === ACT.OATH;
    const e = 1 - Math.exp(-s * 9); kino.x += (x - kino.x) * e; kino.z += (z - kino.z) * e;
    const d = Math.atan2(u[i + U.dx], u[i + U.dz]) - kino.yaw; kino.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-s * 2.2));
    // Erst von vorn um die Figur herum, dann hinterher, beim Schwur wieder nah
    const held = kino.art === 'held', v = held ? 0 : sanft(KINO_NAH - .4, KINO_NAH + 1.8, kino.t) * (schwur ? 0 : 1); kino.v = (kino.v ?? 0) + (v - (kino.v ?? 0)) * Math.min(1, s * 1.6); if (kino.t < .05) kino.v = 0;
    const w = kino.yaw + kino.neben * mix(.95 - Math.min(kino.t, 9) * .17 + (schwur ? kino.t * .05 : 0), 2.75, kino.v);
    const soll = mix((held ? .95 - .3 * Math.min(1, kino.t / 5) : .8) * g, 1.75, kino.v); let r = soll; for (let q = .22; q < soll + .1; q += .06) if (shut(kino.x + Math.sin(w) * q, .4, kino.z + Math.cos(w) * q)) { r = Math.max(.28, q - .12); break; }
    kino.r = kino.t < .05 ? r : r < kino.r ? r : Math.min(r, kino.r + s * .8);
    const y = mix(held ? .16 + .05 * kino.t : .3 * g, .95, kino.v) + (soll - kino.r) * .5, blickY = mix(H * .62, .18, kino.v);
    kino.e = [kino.x + Math.sin(w) * kino.r, y, kino.z + Math.cos(w) * kino.r]; const zz = [kino.x - kino.e[0], blickY - y, kino.z - kino.e[2]], l = Math.hypot(...zz); kino.z3 = zz.map(v => v / l); kino.blick = Math.atan2(zz[0], zz[2]);
  }
  kino.w = Math.max(0, Math.min(1, kino.w + (kino.id ? s / 1.1 : -s / .9)));
  if (!kino.w || !kino.e) return 0;
  // Zurück geht es dorthin, wo die Kreatur zuletzt war
  if (kino.id) { cam.x += (kino.x - cam.x) * Math.min(1, s * 3); cam.z += (kino.z + .4 - cam.z) * Math.min(1, s * 3); }
  return anflug(eye, dir, kino.e, kino.z3, kino.x, kino.z, kino.w);
}
const platzNach = w => { for (let r = .2; r < 1.3; r += .06) if (shut(szene.x - Math.sin(w) * r, .4, szene.z - Math.cos(w) * r)) return r; return 1.3; };
/** Geschwindigkeitslinie hinter etwas Schnellem */
const streif = (out, b, t) => { const l = b.lang ?? .7, a = 1.1 * (1 - t), w = .008, p = [b.x, b.y, b.z], q = [b.x + b.dx * l, b.y, b.z + b.dz * l]; for (const [v, x, y, z] of [[1, ...p], [1, p[0], p[1] + w, p[2]], [0, ...q], [1, ...p], [0, ...q], [1, p[0], p[1] - w, p[2]]]) out.push(x, y, z, 1.2, 1.15, 1.05, a * v, 1); };
const isThreatOderLord = (k, task) => k ? isThreat(k, task) : true;
function frame(now, again) {
  if (again !== true) requestAnimationFrame(frame);
  const dt = now - last; last = now;
  if (!cur || !S.map || halt) return;
  const t0 = performance.now(), s = Math.min(dt, 100) / 1000; szene.dt += (dt - szene.dt) * .3;
  const down = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  const right = down('rechts') - down('links'), fwd = down('vor', 'ArrowUp') - down('zurueck', 'ArrowDown'), turn = down('ArrowRight') - down('ArrowLeft');
  const a = Math.min(1, (performance.now() - recv) / step);
  if (S.ego) {
    look.yaw -= turn * s * 2.2;
    if (mitte !== null) { const w = Math.atan2(Math.sin(mitte - look.yaw), Math.cos(mitte - look.yaw)); look.yaw += w * Math.min(1, s * 10); if (Math.abs(w) < .02 || S.lock || turn) mitte = null; }
    let t = S.lock ? findUnit(S.lock) : -1;
    if (S.lock && (t < 0 || !isThreat(S.units[t + U.kind], S.units[t + U.task]) || Math.hypot(S.units[t + U.x] - S.units[U.x], S.units[t + U.z] - S.units[U.z]) > 10)) {
      // Ziel erledigt oder weg: das nächste in der Nähe nehmen
      S.lock = targets(4).sort((p, q) => p[2] - q[2])[0]?.[0] ?? 0; t = S.lock ? findUnit(S.lock) : -1;
    }
    if (t >= 0) {
      const w = Math.atan2(S.units[t + U.x] - S.units[U.x], S.units[t + U.z] - S.units[U.z]) - look.yaw;
      look.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, s * 7);
      look.pitch += (-.24 - .22 * Math.max(0, 1 - Math.hypot(S.units[t + U.x] - S.units[U.x], S.units[t + U.z] - S.units[U.z]) / 2) - look.pitch) * Math.min(1, s * 4);
    }
    sendInput();
  } else if (app.started && !app.menu.open) {
    const v = s * cam.d * 1.1;
    const spin = down('zauber2') - down('zauber1'), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), rt = Math.max(-1, Math.min(1, right + turn)) * v, fw = fwd * v;
    if (spin) { cam.yaw -= spin * s * 1.9; turnTo = null; }
    if (turnTo !== null) { const d = Math.atan2(Math.sin(turnTo - cam.yaw), Math.cos(turnTo - cam.yaw)); cam.yaw += d * Math.min(1, s * 9); if (Math.abs(d) < .002) { cam.yaw = turnTo; turnTo = null; } }
    // Bewegen relativ zur Blickrichtung
    cam.x = Math.max(3, Math.min(S.n - 3, cam.x + rt * cy - fw * sy));
    cam.z = Math.max(3, Math.min(S.n - 3, cam.z - rt * sy - fw * cy));
    // Der angehefteten Kreatur nachfahren, bis man selbst lenkt
    if (folgt && (rt || fw)) folgt = 0;
    const j = folgt ? findUnit(folgt) : -1;
    if (j >= 0) { const e = 1 - Math.exp(-s * 5); cam.x += (S.units[j + U.x] - cam.x) * e; cam.z += (S.units[j + U.z] + .4 * cy - cam.z) * e; if (cam.d > 5.5) cam.d += (5.5 - cam.d) * e * .5; }
  }
  if (fahrt) {
    if (right || fwd) fahrt = null;
    else { fahrt.t = Math.min(1, fahrt.t + s / .55); const e = 1 - Math.pow(1 - fahrt.t, 3); cam.x = mix(fahrt.x0, fahrt.x, e); cam.z = mix(fahrt.z0, fahrt.z, e); if (fahrt.t === 1) fahrt = null; }
  }
  if (benchOn) { const t = now / 1000; cam.x = 64 + Math.sin(t * .5) * 30; cam.z = 66 + Math.cos(t * .37) * 28; cam.d = 22; cam.yaw = t * .3; cam.tilt = 1.12; }
  blend = Math.max(0, Math.min(1, blend + (S.ego ? s : -s) / .8));
  const k = blend * blend * (3 - 2 * blend);

  // Draufsicht: niedrige Wände, damit Gänge einsehbar bleiben
  const film = Math.max(szene.w, kino.w), war = film * film * (3 - 2 * film); squash = mix(.55, 1, Math.min(1, Math.max(k, war) * 1.5)); wallH = WALL_H * squash;
  const P = prev.units, C = cur.units, lx = mix(P[U.x], C[U.x], a), lz = mix(P[U.z], C[U.z], a);
  shake = Math.max(0, shake - s * .5);
  const jx = (Math.random() - .5) * shake, jy = (Math.random() - .5) * shake;
  // Feder: Der Ruck läuft in Hiebrichtung aus und schwingt zurück
  for (const c of ['x', 'y', 'z']) { const v = 'v' + c; kick[v] += (-kick[c] * 260 - kick[v] * 24) * Math.min(s, .03); kick[c] += kick[v] * Math.min(s, .03); }
  punch += -punch * Math.min(1, s * 7);
  // Die Kamera folgt dem Lord etwas verzögert, so wirken Ausfallschritte und Rollen
  if (!folge.ok || Math.hypot(folge.x - lx, folge.z - lz) > 1.2) Object.assign(folge, { x: lx, z: lz, ok: true });
  const zieh = 1 - Math.exp(-s * 13); folge.x += (lx - folge.x) * zieh; folge.z += (lz - folge.z) * zieh;
  const reach = cam.d * 1.66, back = reach * Math.cos(cam.tilt), top = [cam.x + jx + Math.sin(cam.yaw) * back, reach * Math.sin(cam.tilt) + jy, cam.z + Math.cos(cam.yaw) * back], topYaw = Math.PI + cam.yaw;
  const cp = Math.cos(look.pitch), eg = [Math.sin(look.yaw) * cp, Math.sin(look.pitch), Math.cos(look.yaw) * cp];
  // Verfolgerkamera: hinter dem Lord, leicht über der Schulter, nie in Wand, Boden oder Decke
  const px = folge.x, py = SCALE * HEIGHT[0] * .98, pz = folge.z, off = S.lock ? .1 : .16;
  const want = [-eg[0] * look.d - Math.cos(look.yaw) * off, -eg[1] * look.d + .08, -eg[2] * look.d + Math.sin(look.yaw) * off];
  let free = 1;
  if (k > 0) {
    for (let i = 1; i <= 40; i++) {
      const f = i / 40, x = px + want[0] * f, y = py + want[1] * f, z = pz + want[2] * f;
      if (shut(x, y, z) || shut(x + .11, y, z) || shut(x - .11, y, z) || shut(x, y, z + .11) || shut(x, y, z - .11)) { free = Math.max(.08, (i - 1.5) / 40); break; }
    }
  }
  // Hindernisse sofort, zurück gemächlich
  look.now = free * look.d < look.now ? free * look.d : Math.min(free * look.d, look.now + s * 2.2);
  const near3 = look.now / look.d, spot = [px + want[0] * near3, py + want[1] * near3, pz + want[2] * near3];
  // Mit einer Wand im Rücken schaut sie dem Lord über den Kopf statt in den Nacken
  for (let q = (1 - near3) * .3; k > 0 && q > .02; q -= .05) if (!shut(spot[0], spot[1] + q, spot[2])) { spot[1] += q; break; }
  // Kameraflug: erst über den Lord, dann hinab. Der Blick bleibt lange unten, damit nie der leere Horizont zu sehen ist.
  const o1 = Math.min(1, blend / .5), over = o1 * o1 * (3 - 2 * o1);
  const eye = [spot[0] + jx * .3 + kick.x * near3, Math.max(.07, spot[1] + jy * .3 + kick.y * near3), spot[2] + kick.z * near3].map((v, i) => i === 1 ? v + (top[1] - v) * (1 - k) * (1 - k) : mix(top[i], v, over));
  // Blickrichtung über Winkel mischen, nicht über den Vektor, und auf dem kürzeren Weg
  const yawTo = topYaw + Math.atan2(Math.sin(look.yaw - topYaw), Math.cos(look.yaw - topYaw));
  const yaw = mix(topYaw, yawTo, k), pitch = mix(-cam.tilt, look.pitch, Math.pow(k, 2.2)) - .3 * Math.sin(Math.PI * k);
  const dir = blend === 1 ? eg : [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  // K: wie weit die Kamera im Dungeon ist, beim Lord oder in einer Szene
  const K = Math.max(k, filmen(eye, dir, s, k), auftritt(eye, dir, s, a)), dicht = blend > .9 || szene.w > .75;
  const c = camera(eye, dir, mix(.5, 1.08 * (1 + punch) * mix(mix(1, .82, kino.w), szene.fov, szene.w), K), G.w / G.h, mix(.5, .04, K), mix(130, 60, K), szene.roll * szene.w);

  lastCam = c;
  hover = !S.ego && !szene.w && !kino.w && !document.body.classList.contains('drehen') && blend < .02 && app.started && !app.menu.open && !benchOn ? pick(c) : null;
  if (drag && hover) drag.to = hover;
  if (hover) { const d = c.ray(mouse.x, mouse.y), t = -c.eye[1] / d[1]; boden = [c.eye[0] + d[0] * t, c.eye[2] + d[2] * t]; }
  const greift = hover && !drag && (S.tool === 'hand' || S.tool === 'frage');
  unitHover = greift ? pickUnit(c) : 0; ding = greift && !unitHover ? pickThing() : null; hebelAn = tuerAn = 0;
  if (greift) {
    let nahe = 30;
    for (const [t, x, z] of stand.hebel) { const p = c.project(x, .6, z); if (!p) continue; const d = Math.hypot((p[0] - mouse.x) * shown.w / 2, (p[1] - mouse.y) * shown.h / 2); if (d < nahe) { nahe = d; hebelAn = t; } }
    // Vor dem Hebel im Gefängnis kann ein Gefangener sitzen: Wer dem Zeiger näher ist, gewinnt
    if (hebelAn && unitHover) { const i = findUnit(unitHover), q = i < 0 ? null : c.project(S.units[i + U.x], .2, S.units[i + U.z]); if (q && Math.hypot((q[0] - mouse.x) * shown.w / 2, (q[1] - mouse.y) * shown.h / 2) < nahe) hebelAn = 0; }
    if (hebelAn) { unitHover = 0; ding = null; }
    tuerAn = !hebelAn && !unitHover && !ding && !S.carry && S.trapT[hover[1] * S.n + hover[0]] !== UNBUILT && istTuer(S.trap[hover[1] * S.n + hover[0]]) ? hover[1] * S.n + hover[0] : 0;
  }
  // Rechte Taste gehalten: eins nach dem anderen fallen lassen
  if (rechts && now > rechts) { if (S.carry && !S.ego) { ablegen(); rechts = now + 170; } else rechts = 0; }

  // Einheiten nach Modell sammeln
  const L = {}, bars = [], blobs = [];
  let bossAt = null;
  const f0 = Math.min(3, dt / 16.7);
  const leucht = [], spuren = [], glanz = [], wp = S.items.find(q => q.worn && q.slot === 0), cls = wp ? wp.name % 5 : 0;
  pose.start(); tote = tote.filter(t => (t.t += s * Math.max(1, S.speed)) < (t.kind ? t.d + .75 : 4)); orte.clear();
  for (const m of Object.values(UNIT_MODEL)) L[m] = [];
  const mid = S.n / 2 + .5;
  for (const m of ['korb2', 'keule2', 'geldsack', 'beutel', 'rest', 'hwaffe', 'hschild', 'hruest', 'schild1', 'schild2', 'schild3', 'helm1', 'helm2', 'panzer1', 'panzer2', 'flasche', 'eiskranz', 'feder', 'augen', 'hantel', 'sandsack', 'tablett', 'kraut_f', 'kraut_t', 'kraut_fp', 'kraut_tp', 'duenger2', 'glas2', 'glasp2', 'schankmagd', 'krug2', 'braten2', 'wuerfel', 'eisblock', 'drache', 'kanone', 'kugel', 'tuete', 'kraut_f', 'kraut_t', 'hebel0', 'hebel1']) L[m] = [];
  for (const [t, x, z, art] of stand.hebel) L['hebel' + (hebelStand(art) ? 1 : 0)].push(x, z, 0, 1, 0, 1.25, 0, t === hebelAn ? .5 : 0);
  const jetzt = performance.now(), qual = t => Math.max(0, 1 - (jetzt - (gequaelt.get(t) ?? -1e9)) / 900), raecher = [], lagen = [];
  let fahne = null;
  const amGeraet = new Set();
  L.standarte = []; for (const z of ZEICHEN) L[z] = [];
  const hand = haltHand(c, L, s, now);
  const zz = Math.sin(cam.yaw), zc = Math.cos(cam.yaw), oben = blend < .4 && !szene.w && !kino.w && cam.d < 17, bild = (n, x, y, z, q = 1) => (L[n] ??= []).push(x, z, zz, zc, y, (.45 + cam.d * .085) * q, 0, 0), griffe = new Map(S.hand.map((g, i) => [g.unit, i]));
  // Wer mit der angehefteten Kreatur verbunden ist, trägt ein Zeichen
  const ties = S.akte?.ties ? new Map(S.akte.ties.map(t => [t.id, t.v])) : null;
  // Plätze an den Tischen der Wirtschaft: zwei je Tisch, einander gegenüber
  const platz = new Map(), amTisch = new Map(), tische = [];
  const zecht = i => C[i + U.held] ? 0 : C[i + U.task] === TASK.LOUNGE ? (C[i + U.anim] > 5 && C[i + U.anim] < 11 ? C[i + U.anim] : 0) : C[i + U.anim] === 5 && S.room[(C[i + U.z] | 0) * S.n + (C[i + U.x] | 0)] === R.TAVERN ? C[i + U.task] === TASK.DINE ? 9 : C[i + U.task] === TASK.PARTY ? 6 : 0 : 0;
  for (let i = 0; i < C.length; i += US) if (zecht(i)) { const t = (C[i + U.z] | 0) * S.n + (C[i + U.x] | 0); (platz.get(t) ?? platz.set(t, []).get(t)).push(C[i]); }
  for (const [t, l] of platz) l.sort((a, b) => a - b).forEach((id, q) => amTisch.set(id, [t, q, l.length]));
  L.sitz = h.lord === SEAT && !h.over ? [mid, mid, 0, 1, 0, 1, 0, 0] : [];
  for (let i = 0; i < C.length; i += US) {
    const kind = C[i + U.kind], j = prevAt.get(C[i]) ?? -1, m = UNIT_MODEL[kind];
    if (!m || (kind === 0 && (h.lord === SEAT || h.lord === DEAD || (S.ego && blend > .9 && look.now < .3 && !szene.w)))) continue;
    let x = C[i + U.x], z = C[i + U.z], dx = C[i + U.dx], dz = C[i + U.dz], y = 0;
    if (j >= 0) {
      const ox = P[j + U.x], oz = P[j + U.z];
      if (Math.abs(ox - x) + Math.abs(oz - z) < 1.5) { x = mix(ox, x, a); z = mix(oz, z, a); }
      dx = mix(P[j + U.dx], dx, a); dz = mix(P[j + U.dz], dz, a);
    }
    if (C[i + U.held]) {
      if (!hand || !griffe.has(C[i])) continue;
      [x, y, z] = hand.platz(griffe.get(C[i])); dx = Math.sin(cam.yaw); dz = Math.cos(cam.yaw); y -= HEIGHT[kind] * SCALE * .6;
    } else if (flies(kind)) y = .05 + .02 * Math.sin(now / 420 + C[i]);
    else if (S.map[(z | 0) * S.n + (x | 0)] === T.WATER) y = -.15;
    if (dicht && (kind || szene.an) && !(szene.an && (C[i] === h.killer || C[i] === h.victim))) {
      // Wer zwischen Kamera und Lord steht, wird ausgeblendet
      const ax = (szene.an ? szene.x : lx) - eye[0], az = (szene.an ? szene.z : lz) - eye[2], L2 = ax * ax + az * az || 1, bx = x - eye[0], bz = z - eye[2], f = (bx * ax + bz * az) / L2;
      if (bx * bx + bz * bz < .2 || (f > -.1 && f < .92 && Math.abs(bx * az - bz * ax) / Math.sqrt(L2) < (szene.an ? .42 : .26))) continue;
    }
    // Hinter den Tresen geht es mit einem Satz darüber hinweg, wenn der Durchgang gerade nicht auf dem Weg liegt
    if (kind === 1 && S.bar) { const t = (z | 0) * S.n + (x | 0), b = S.bar[t]; if ((b & 15) > BAR.TOR) { const v = [z % 1, 1 - z % 1, x % 1, 1 - x % 1][b >> 4]; if (v > .66) y += .27 * Math.sin((v - .66) / .34 * Math.PI) + .02; } }
    const boss = C[i] === h.nemesis, lv = SCALE * wuchs(kind, C[i + U.level], C[i + U.mark]) * (boss ? 1.25 : 1);
    if (boss) bossAt = [x, z];
    const mk = merkmal(C[i + U.mark]);
    // Berauschte schlendern in Schlangenlinien, wer auf Entzug ist, zittert
    if (mk.high && !C[i + U.held] && !(C[i + U.act] % 100)) { const w = Math.sin(now / 560 + C[i] * 1.7) * (C[i + U.anim] === 1 ? .42 : .16), cw = Math.cos(w), sw = Math.sin(w); [dx, dz] = [dx * cw + dz * sw, dz * cw - dx * sw]; }
    else if (mk.entzug && S.speed) { x += Math.sin(now / 23 + C[i]) * .006; z += Math.sin(now / 19 + C[i]) * .005; }
    // Laufende Kampfhandlung samt Fortschritt, zwischen zwei Ticks weitergerechnet
    const act = C[i + U.act] % 100, mv = C[i + U.act] / 100 | 0, task = C[i + U.task], flash = C[i + U.flash], held = C[i + U.held];
    let an = held ? 1 : S.speed || kind === 0 ? C[i + U.anim] : 0;
    // Gefesselte: geführt oder auf ihrem Gerät
    let bound = 0;
    if (task === TASK.BOUND && !held) {
      const t = (z | 0) * S.n + (x | 0), still = j < 0 || (P[j + U.x] === C[i + U.x] && P[j + U.z] === C[i + U.z]);
      bound = still && geraet(t) ? geraet(t) : isHero(kind) ? 1 : 0;
      if (bound > 1) {
        const [py, pz] = PLATZ[bound], q = qual(t);
        const row = pose.put({ id: C[i], kind, act: 0, mv: 0, p: 0, cls: 0, bound, pain: q, step: 0, pace: 0, charge: 0, dt: s });
        if (row >= 0) an = 100 + row;
        y = py; z += pz;
        if (bound === 4) { const w = Math.sin(now / 45) * q; L.feder.push(x + .06 * w, z + .28, 1, .3 * w, .16 + .02 * Math.cos(now / 60) * q, 1, 0, 0); }
      }
    }
    // Im Gym: ans Gerät, solange er still auf seinem Feld steht
    let turnt = 0;
    if (task === TASK.TRAIN && !held && !act && !VIERBEINER.has(kind) && j >= 0 && P[j + U.x] === C[i + U.x] && P[j + U.z] === C[i + U.z]) {
      const t = (z | 0) * S.n + (x | 0), tx = (x | 0) + .5, tz = (z | 0) + .5;
      if (S.room[t] === R.TRAIN) {
        turnt = turngeraet(t, S.n); if (turnt < 4 && amGeraet.has(t)) turnt = 4; else amGeraet.add(t);
        const row = pose.put({ id: C[i], kind, act: 0, mv: 0, p: 0, cls: 0, turnt, step: 0, pace: 0, charge: 0, dt: s });
        if (row < 0) turnt = 0;
        else {
          an = 100 + row; const H = HEIGHT[kind] * lv;
          if (turnt === 1) [x, z, y, dx, dz] = [tx, tz + .05, .155 - .225 * H + .3 * H, 0, 1]; else if (turnt === 2) [x, z, dx, dz] = [tx, tz + .06, 0, 1]; else if (turnt === 3) [x, z, dx, dz] = [tx, tz + .2 + .09 * H / .36, 0, -1]; else [dx, dz] = [(C[i] & 1) * .6, 1];
          if (turnt < 3) { const [hx, hy, hz] = pose.haende(row, kind, [x, z, dx, dz, y, lv]); L.hantel.push(tx, hz, 0, 1, hy, .62, 0, 0); }
          else if (turnt === 3) { const w = Math.sin(now / 150 + C[i]); L.sandsack.push(tx + w * .014, tz - .035 - Math.abs(w) * .02, .1 * w, 1, .13, .72, 0, 0); }
        }
      }
    }
    // In der Wirtschaft: trinken, würfeln, lümmeln, essen
    const sitzt = !held && !act && amTisch.get(C[i]); let bar = 0;
    if (sitzt && !VIERBEINER.has(kind)) {
      const [t, q, viele] = sitzt, tx = t % S.n + .5, tz = (t / S.n | 0) + .5, tisch = device(t, S.n) && !tresenVor(t); bar = zecht(i);
      const theke = tresenVor(t);
      if (theke) { const v = (q % 3 - 1) * .27 * (viele > 1 ? 1 : .9) + (viele > 1 ? 0 : .24); x = tx + theke[0] * .17 + theke[1] * v; z = tz + theke[1] * .17 + theke[0] * v; [dx, dz] = theke; }
      else if (tisch) { const s = q % 2 ? -1 : 1; x = tx + (viele > 2 ? (q >> 1) * .36 - .18 : .04 * s); z = tz + s * .27; dx = 0; dz = -s; }
      const row = pose.put({ id: C[i], kind, act: 0, mv: 0, p: 0, cls: 0, bar, sitz: tisch, step: 0, pace: 0, charge: 0, dt: s });
      if (row >= 0) {
        an = 100 + row; const P = pose.data.subarray(row * POSE_TEXEL * 4, (row + 1) * POSE_TEXEL * 4), leib = [x, z, dx, dz, y, lv];
        if (bar === 6) { const [hx, hy, hz] = klinge(kind, .02, P, leib); L.krug2.push(hx, hz, dx, dz, hy - .03, .62, 0, 0); }
        else if (bar === 9) { const [hx, hy, hz] = pose.haende(row, kind, leib); L.braten2.push(hx, hz, -dz, dx, hy - .02, .62, 0, 0); }
        else if (bar === 10) raucht(L, glanz, C[i], kind, leib, klinge(kind, .03, P, leib), s, mk.fein);
        else if (bar === 7 && !q) { const w = Math.floor(now / 1700 + C[i]), wx = Math.sin(w * 7.3), wz = Math.cos(w * 4.1); L.wuerfel.push(tisch ? tx : x + dx * .2, tisch ? tz : z + dz * .2, wx, wz, tisch ? .21 : .02, 1, 0, 0); }
      }
      if (oben && mk.bestellt) bild(BESTELLT[mk.bestellt], x, y + HEIGHT[kind] * lv + .17, z, 1.05);
    }
    // Rauchen im Stehen: untätige Wühler, Helden am Eingang, Vierbeiner mit der Tüte im Maul
    if (C[i + U.anim] === 10 && !bar && !held && !act && bound < 2) {
      if (VIERBEINER.has(kind)) { const l = Math.hypot(dx, dz) || 1, H = HEIGHT[kind] * lv; raucht(L, glanz, C[i], kind, [x, z, dx, dz, y, lv], [x + dx / l * H * .66, y + H * .7, z + dz / l * H * .66], s); }
      else {
        const row = pose.put({ id: C[i], kind, act: 0, mv: 0, p: 0, cls: 0, bar: 10, sitz: false, step: 0, pace: 0, charge: 0, dt: s });
        if (row >= 0) { an = 100 + row; bar = 10; const leib = [x, z, dx, dz, y, lv]; raucht(L, glanz, C[i], kind, leib, klinge(kind, .03, pose.data.subarray(row * POSE_TEXEL * 4, (row + 1) * POSE_TEXEL * 4), leib), s); }
      }
    }
    if (mk.high && !held) { glanz.push([x, y + HEIGHT[kind] * lv * .8, z, .3, .05, .15 + .03 * Math.sin(now / 300 + C[i]), .03]); if (S.speed && Math.random() < s * .5) qualm(x, y + HEIGHT[kind] * lv, z, 0, 0, .5); }
    if (mk.benommen && !held) { x += Math.sin(now / 210 + C[i]) * .016; for (let q = 0; q < 3; q++) { const w = now / 300 + q * 2.094; if (K < .4 || szene.w || kino.w) bild('z_stern', x + Math.sin(w) * .13, y + HEIGHT[kind] * lv + .07 + .012 * Math.sin(now / 160 + q), z + Math.cos(w) * .13, .75); } }
    // Bewusstlose: Zeichen über dem Körper, dazu ein schwacher roter Schein. Gesegnete schimmern golden.
    if (task === TASK.FAINT && !held) { if (oben) bild('z_hilfe', x, y + .34 + .02 * Math.sin(now / 260 + C[i]), z, 1.15 + .12 * Math.sin(now / 200)); glanz.push([x, .1, z, .4, .12 + .04 * Math.sin(now / 200), .012, .008]); }
    if (mk.gesegnet) { glanz.push([x, y + HEIGHT[kind] * lv * .5, z, .42, .3, .22, .07]); if (S.speed && bits.length < 500 && Math.random() < .05) bits.push({ kind: 'muenze', frei: 1, x: x + (Math.random() - .5) * .3, y: .05, z: z + (Math.random() - .5) * .3, vx: 0, vy: .012, vz: 0, life: 30, s: .01 }); }
    if (kind === 4 && !held) {
      // Der Dämon glimmt, im Kampf brennt er
      const wild = task === TASK.FIGHT || (act > 0 && act !== ACT.OATH); lagen.push([x, z, wild ? -5 : -4]);
      if (S.speed && bits.length < 500 && Math.random() < (wild ? .7 : .06)) bits.push({ kind: 'funke', x: x + (Math.random() - .5) * .3, y: .1 + Math.random() * .3, z: z + (Math.random() - .5) * .3, vx: (Math.random() - .5) * .012, vy: .02 + Math.random() * .02, vz: (Math.random() - .5) * .012, life: 16 + Math.random() * 12, s: .012 + Math.random() * .014 });
    }
    if (C[i + U.mark] & 1) fahne = [x, z, dx, dz, y, lv * HEIGHT[kind] / HEIGHT[16]];
    if (oben && !held && isCreature(kind) && !mk.bestellt && task !== TASK.FAINT) {
      const top = y + HEIGHT[kind] * lv + .16 + .015 * Math.sin(now / 300 + C[i]), froh = now - (freude.get(C[i]) ?? -1e9), v = ties?.get(C[i]) ?? 0;
      if (froh < 2600) bild('z_herz', x, top + froh / 9000, z, 1.2);
      else if (task === TASK.QUARREL || C[i + U.spite] > 60) bild('z_zorn', x, top, z, 1 + .15 * Math.sin(now / 130));
      else if (Math.abs(v) >= 12) bild(v > 0 ? 'z_herz' : 'z_weg', x, top, z, .7 + Math.abs(v) / 180);
      else if (C[i + U.mark] & 4) bild('z_zorn', x, top, z, .65);
      else if (C[i + U.usage] & LAGE.FEAR) bild('z_angst', x, top, z);
      else if (mk.entzug) bild('z_kraut', x, top, z, .85 + .12 * Math.sin(now / 160));
      else if (C[i + U.want] && !mk.bestellt) bild(WUNSCHBILD[C[i + U.want]], x, top, z);
    }
    if (kind >= 16 && C[i + U.usage] & USE.AVENGER) raecher.push([x, z]);
    if (C[i + U.usage] >= 32) lagen.push([x, z, C[i + U.usage]]);
    if (kind === 11 || kind === 27) lagen.push([x, z, kind]);
    if (mk.fliegt) y = Math.max(y, .13);
    const wurf = geworfen.get(C[i]); if (wurf) { const f = (jetzt - wurf[0]) / 1000 / .55; if (f >= 1) { geworfen.delete(C[i]); burst('staub', x, .05, z, 7, .04); dunst.wolke(3, x, .05, z, 3, { v: .5, s: .09, d: .6 }); } else y += wurf[1] * 4 * f * (1 - f); }
    orte.set(C[i], [x, z, y]);
    let zeile = -1;
    if (!held && !turnt && !bar && bound < 2 && (bound || mk.elem || pose.wants(kind, act, task))) {
      const now = C[i + U.actT], was = j >= 0 && P[j + U.act] === C[i + U.act] && P[j + U.actT] <= now ? P[j + U.actT] : 0, p = mix(was, now, a);
      const ox = j >= 0 ? C[i + U.x] - P[j + U.x] : 0, oz = j >= 0 ? C[i + U.z] - P[j + U.z] : 0, go = S.speed ? Math.hypot(ox, oz) : 0, fwd = go > .004 ? (ox * dx + oz * dz) / go : 0;
      const power = C[i + U.power], pace = go > .004 ? Math.min(1, go / .06) * (fwd < -.3 ? -1 : 1) : 0;
      // Folterknecht: holt im Takt der Schreie aus
      const opfer = task === TASK.TORMENT ? ((z - .36) | 0) * S.n + (x | 0) : -1, seit = opfer >= 0 ? (jetzt - (gequaelt.get(opfer) ?? -1e9)) / 1000 * Math.max(1, S.speed) : 9;
      const schlagt = seit < 2.3 && geraet(opfer) !== 4;
      const row = schlagt ? pose.put({ id: C[i], kind, act: ACT.LIGHT, mv: 31, p: (1.6 + seit * 3 / 2.3) % 3, cls: 0, step: 0, pace: 0, charge: 0, dt: s }) : pose.put({ id: C[i], kind, act, mv, p, cls, bound, pain: 0, down: task === TASK.DOWN || task === TASK.FAINT, step: go * Math.sign(pace || 1) * s * 1000 / step, pace, run: kind === 0 && go > .115, charge: power % 2, dt: s });
      if (row >= 0) an = 100 + (zeile = row);
      if (act === ACT.OATH) { schwoeren(C[i], x, z, p, f0); lagen.push([x, z, -10 - Math.max(0, Math.min(1, (p - .15) / .4) - Math.max(0, (p - .75) * 4))]); }
      // Getroffene zittern, solange der Trefferstopp hält
      if (flash && S.speed && !szene.an) { x += (Math.random() - .5) * .022; z += (Math.random() - .5) * .022; }
      if (K > .3 || cam.d < 16) { schweif(spuren, glanz, kind, act, mv, p, cls, [x, z, dx, dz, y, lv], power, kind === 0 && wp ? wp.tier : 0, mk.elem); bogen(C[i], kind, act, mv, p, x, z, dx, dz, lv, power, mk.elem); }
    }
    // Elemente haften am Körper: Zungen, Kristalle, überspringende Funken
    if (!held && S.speed && (K > .3 || cam.d < 20)) {
      const H = HEIGHT[kind] * lv, vx = j >= 0 ? (C[i + U.x] - P[j + U.x]) * 1000 / step : 0, vz = j >= 0 ? (C[i + U.z] - P[j + U.z]) * 1000 / step : 0;
      if (mk.brennt) W.brennt(x, y, z, H, vx, vz, f0); if (mk.kalt) { W.friert(x, y, z, H, f0); L.eiskranz.push(x, z, Math.sin(C[i]), Math.cos(C[i]), y - .01, .5 + .7 * H, 0, 0); }
      if (mk.strom && Math.random() < .6 * f0) { let nb = null, w = 1.3; for (let q = 0; q < C.length; q += US) if (q !== i && !C[q + U.held]) { const l = Math.hypot(C[q + U.x] - x, C[q + U.z] - z); if (l > .1 && l < w && isHero(C[q + U.kind]) === isHero(kind)) { w = l; nb = [C[q + U.x], C[q + U.z]]; } } W.knistert(x, y, z, H, nb && Math.random() < .3 ? nb : null); }
      if (!kind && mv > 46 && (mv - 47) % 4 === 3 && (mv - 47) / 4 >> 0 === 4 && act && C[i + U.actT] > .9 && C[i + U.actT] < 2.1) W.schatten(x, z, f0);
    }
    // Feuer, Frost, Strom und heilige Waffen werfen echtes Licht auf Boden, Wände und Umstehende
    if (!held) {
      const mitteY = y + HEIGHT[kind] * lv * .55, zuck = .8 + .2 * Math.sin(now / 47 + C[i] * 3) * Math.sin(now / 83 + C[i]);
      if (mk.brennt) leucht.push([x, mitteY, z, 2.3, [1.5 * zuck, .62 * zuck, .14], 0]);
      if (mk.strom) { const f = Math.random() < .45 ? 1.4 : .35; leucht.push([x, mitteY, z, 2.2, [.85 * f, .8 * f, 1.5 * f], 0]); }
      if (mk.kalt || jetzt - (gefroren.get(C[i]) ?? -1e9) < 2200) leucht.push([x, mitteY, z, 1.7, [.22, .6, 1.05], .5]);
      if (mk.elem && !bound && isThreatOderLord(kind, task)) leucht.push([x + dx * .15, mitteY + .08, z + dz * .15, mk.stark || !kind ? 2.1 : 1.4, ELEMENTFARBE[mk.elem].map(v => v * (mk.stark || !kind ? .62 : .34) * zuck), 1]);
      if (kind === 27) leucht.push([x, mitteY + .2, z, 2.6, [1.0, .72, .3], .8]); else if (kind === 26 || kind === 28) leucht.push([x, mitteY + .15, z, 2.0, kind === 28 ? [.75, .7, .95] : [.6, .55, .42], 1.2]);
      if (kind === 4 && (task === TASK.FIGHT || act > 0)) leucht.push([x, mitteY, z, 2.0, [.95 * zuck, .3 * zuck, .06], 1]);
    }
    if (mk.elem && !held && !bound && isThreatOderLord(kind, task) && (K > .3 || cam.d < 24)) {
      // Die Waffe brennt, friert oder knistert. Um Anführer kreisen Funken ihres Elements.
      const col = ELEMENTFARBE[mk.elem], leib = [x, z, dx, dz, y, lv], stark = mk.stark || !kind, führt = C[i + U.mark] & 1;
      if (zeile >= 0 && !VIERBEINER.has(kind)) {
        const P = pose.data.subarray(zeile * POSE_TEXEL * 4, (zeile + 1) * POSE_TEXEL * 4), g = GRIFF[kind], [k0, k1] = kind === 0 ? KLINGEN[cls] : g && g[5] ? [g[4], g[5]] : [.02, .16], A = klinge(kind, k0, P, leib), B = klinge(kind, k1, P, leib);
        klingenElement(spuren, mk.elem, stark, A, B, now, C[i]);
        glanz.push([mix(A[0], B[0], .7), mix(A[1], B[1], .7), mix(A[2], B[2], .7), stark ? .34 : .22, ...col.map(v => v * (stark && !szene.an ? .3 : .16) * (.85 + .15 * Math.sin(now / 70 + C[i])))]);
        if (S.speed && bits.length < 500 && mk.elem < 3 && Math.random() < (stark ? .22 : .08) * f0) bits.push({ kind: mk.elem === 1 ? 'funke' : 'splitter', frei: 1, x: B[0], y: B[1], z: B[2], vx: (Math.random() - .5) * .006, vy: mk.elem === 1 ? .012 : -.006, vz: (Math.random() - .5) * .006, life: 22, s: .01 + Math.random() * .01 });
      }
      if (führt) {
        glanz.push([x, .2, z, .75, ...col.map(v => v * (szene.an ? .05 : .16))]);
        for (let q = 0; q < 4; q++) { const w = now / 620 + q * 1.5708, px = x + Math.sin(w) * .25, pz = z + Math.cos(w) * .25, py = y + .1 + .07 * Math.sin(now / 330 + q * 2); klingenElement(spuren, mk.elem, false, [px, py, pz], [px + Math.sin(w + .5) * .02, py + .09, pz + Math.cos(w + .5) * .02], now, q * 31); }
      }
    }
    if (mk.fliegt) { const l = Math.hypot(dx, dz) || 1; for (let q = -2; q < 3; q++) eff.neu(streif, 150, { x: x + dz / l * q * .05, y: y + .12 + (q & 1) * .1, z: z - dx / l * q * .05, dx: dx / l, dz: dz / l }); if (S.speed && Math.random() < .5) bits.push({ kind: 'staub', x, y: .06, z, vx: 0, vy: .01, vz: 0, life: 18, s: .02 }); }
    const eis = act === ACT.STAGGER && jetzt - (gefroren.get(C[i]) ?? -1e9) < 2200; if (eis) { L.eisblock.push(x, z, Math.sin(C[i]), Math.cos(C[i]), -.03, .66, 0, 0); L.eiskranz.push(x, z, Math.cos(C[i]), Math.sin(C[i]), 0, 1.25, 0, 0); } else if (gefroren.has(C[i]) && jetzt - gefroren.get(C[i]) > 200) { gefroren.delete(C[i]); burst('splitter', x, .2, z, 18, .06); }
    const inst = [x, z, dx, dz, y, lv * (flash > 2 && !szene.an ? 1.07 : 1), an, (szene.an ? C[i] === h.victim && MARKEN[h.style].some(q => szene.p > q && szene.p < q + .008) && !szene.rund : flash > 2) ? 6 : flash && !szene.an ? 1 : eis ? 3 : mk.strom ? 5 : mk.brennt ? 4 : mk.kalt ? 2 : unitHover === C[i] ? .5 : 0];
    tracht(inst, C[i], kind);
    L[kind === 1 && (task === TASK.SERVE || task === TASK.COOK || task === TASK.TAP) ? 'schankmagd' : m].push(...inst);
    if (C[i + U.mark] & 1) (L.standarte ??= []).push(...fahne, an, 0);
    const shield = C[i + U.gear] / 100 | 0;
    // Was ein Wühler oder ein Held mit sich schleppt, trägt er sichtbar über dem Kopf
    const load = C[i + U.pack];
    if (kind === 1 || load) {
      const what = load ? (load % 10) - 1 : -1, top = y + HEIGHT[kind] * lv + .01, sway = C[i + U.anim] === 1 ? Math.sin(now / 90 + C[i]) * .012 : 0;
      if (what === GOODS.ITEM) L.beutel.push(x, z, dx, dz, top + sway, .42, 0, 0);
      else if (what === GOODS.SHROOM) L.korb2.push(x, z, dx, dz, top + sway, .6, 0, 0);
      else if (what === GOODS.MEAT) L.keule2.push(x, z, dz, -dx, top + sway, .7, 0, 0);
      else if (what === GOODS.DUNG) L.duenger2.push(x, z, dx, dz, top + sway, 1.3, 0, 0);
      else if (what === GOODS.MUG) { L.tablett.push(x, z, dx, dz, top + sway, .8, 0, 0); for (const q of [-.05, .05]) L.krug2.push(x + dz * q, z - dx * q, dx, dz, top + sway + .02, .7, 0, 0); }
      else if (what === GOODS.WET || what === GOODS.KRAUT) L[task === TASK.SERVE || task === TASK.TAP ? load > 9 ? 'glasp2' : 'glas2' : kbund(what, load > 9)].push(x, z, dx, dz, top + sway, task === TASK.SERVE || task === TASK.TAP ? 1.4 : .95, 0, 0);
      else if (what === GOODS.BODY) L.rest.push(x, z, -dz, dx, top + sway, SCALE, 0, 0);
      else if (C[i + U.carry] >= 20) L.geldsack.push(x, z, dx, dz, top + sway, .3 + C[i + U.carry] / 400, 0, 0);
    }
    if (kind === 0) {
      const worn = p => S.items.find(q => q.worn && q.slot === p)?.tier ?? 0, w = worn(0), hm = worn(1), ar = worn(2);
      (L[waffe(cls, w)] ??= []).push(...inst);
      if (hm) L[hm > 3 ? 'helm2' : 'helm1'].push(...inst);
      if (ar) L[ar > 3 ? 'panzer2' : 'panzer1'].push(...inst);
      if (act === ACT.DRINK) L.flasche.push(x + dx * .13, z + dz * .13, dx, dz, .47, .5, 0, 0);
    }
    if (shield && kind < 13 && !turnt && !VIERBEINER.has(kind)) L[shield > 4 ? 'schild3' : shield > 2 ? 'schild2' : 'schild1'].push(x, z, dx, dz, y, lv * (kind ? HEIGHT[kind] / HEIGHT[0] : 1), an, 0);
    if (!C[i + U.held] && bound < 2) {
      // Weicher Fleck unter den Füßen und ein Schlagschatten weg vom nächsten Licht. Von oben kräftiger, damit sich die Figur abhebt.
      const H = HEIGHT[kind] * lv, br = H * (VIERBEINER.has(kind) ? .5 : .36), [wx, wz, wl] = schattenwurf(x, z);
      blobs.push(x, .013, z, br * mix(1.35, 1, K), 1, 0, 0, mix(.86, .62, K), x, .012, z, br * mix(.98, .8, K), wx, wz, H * mix(1.5, 1.15, K) * (.35 + .65 * wl), mix(.84, .5, K));
    }
    if ((C[i + U.hp] < .995 && !(kind >= 16 && !isThreat(kind, C[i + U.task]))) || (unitHover === C[i])) (kind || !S.ego) && bars.push(x, y + HEIGHT[kind] * lv + .09, z, C[i + U.hp], isHero(kind) ? 1 : 0);
  }
  // Geräte, an denen niemand trainiert: Hantel in der Ablage, Sandsack hängt still
  for (const t of stand.gym) if (!amGeraet.has(t)) {
    const q = turngeraet(t, S.n), x = t % S.n + .5, z = (t / S.n | 0) + .5;
    if (q === 3) L.sandsack.push(x, z - .035, 0, 1, .13, .72, 0, 0); else L.hantel.push(x, z + (q === 1 ? -.176 : -.135), 0, 1, q === 1 ? .345 : .362, .62, 0, 0);
  }
  // Fallende: gleiche Figur mit Todesbewegung, danach übernehmen die Überreste
  for (const t of tote) {
    const p = Math.min(1, t.t / t.d), e = 1 - (1 - p) * (1 - p), row = pose.put({ id: t.id, kind: t.kind, act: 0, mv: 0, p, cls: 0, dead: t.art, step: 0, pace: 0, charge: 0, dt: s }), sink = t.kind ? Math.max(0, t.t - t.d - .45) * -.5 : 0;
    let x = t.x + t.wx * t.weit * e, z = t.z + t.wz * t.weit * e; if (S.map[(z | 0) * S.n + (x | 0)] < T.FLOOR) { x = t.x; z = t.z; } t.nx = x; t.nz = z;
    const inst = [x, z, t.dx, t.dz, sink, t.lv, row < 0 ? 4 : 100 + row, t.t < .1 ? 1 : t.brand ? 4 : t.art === STERBEN.STROM && t.t < .7 ? 5 : 0];
    tracht(inst, t.id - 1e6, t.kind);
    if (t.art === STERBEN.STROM && t.t < .7 && Math.random() < .5) W.knistert(x, 0, z, HEIGHT[t.kind] * t.lv);
    L[UNIT_MODEL[t.kind]].push(...inst);
    if (!t.kind) (L[waffe(cls, wp?.tier ?? 0)] ??= []).push(...inst);
    if (t.gear && t.kind < 13 && !VIERBEINER.has(t.kind)) L[t.gear > 4 ? 'schild3' : t.gear > 2 ? 'schild2' : 'schild1'].push(x, z, t.dx, t.dz, sink, t.lv * (t.kind ? HEIGHT[t.kind] / HEIGHT[0] : 1), inst[6], 0);
  }
  // Geschütze drehen sich zu ihrem Ziel und stoßen beim Schuss zurück
  for (const g of schuetz.values()) {
    const d = Math.atan2(Math.sin(g.w - g.ist), Math.cos(g.w - g.ist)), t = (jetzt - g.t) / 1000, ruck = t < .9 ? Math.exp(-t * 6) * (g.k === 9 ? .2 : .08) : 0; g.ist += d * Math.min(1, t < .5 ? 1 : s * 6);
    const sx = Math.sin(g.ist), sz = Math.cos(g.ist); L[g.k === 9 ? 'kanone' : 'drache'].push(g.x - sx * ruck, g.z - sz * ruck, sx, sz, ruck * .12, 1, 0, 0);
    if (g.k === 6) glanz.push([g.x + sx * .34, .42, g.z + sz * .34, .24, .5 * (.7 + .3 * Math.sin(now / 90 + g.x)), .17, .03]);
  }
  for (const [x, z] of stand.spulen) { if (Math.random() < .14) { const w = Math.random() * 6.283, q = .1 + Math.random() * .16; eff.blitz([x, .62, z], [x + Math.sin(w) * q, .3 + Math.random() * .3, z + Math.cos(w) * q], ELEMENTFARBE[3], 90, .005); } glanz.push([x, .6, z, .26, .2, .18, .4]); }
  const hitzig = [];
  for (let i = 0; i < cur.shots.length; i += 5) {
    const [sx, sz, dx, dz, art] = cur.shots.subarray(i, i + 5), x = sx - dx * (1 - a), z = sz - dz * (1 - a), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    if (art === 40 || art === 41) { const e = merkmal(C[U.mark]).elem, col = e ? ELEMENTFARBE[e] : art === 41 ? [1.3, .85, .5] : [1.1, 1.1, 1.3]; eff.welle(spuren, x, z, ux, uz, art, col, now / 1000); if (S.speed && art === 40) W.mondsichel(x, z, ux, uz, f0); if (S.speed && art === 41 && (!spalt || Math.hypot(x - spalt[0], z - spalt[1]) > .42)) { spalt = [x, z]; W.spalte(x, z, ux, uz); } }
    else if (art === 31) for (let q = -2; q < 3; q++) streif(spuren, { x: x + uz * q * .05, y: .3 + (q & 1) * .06, z: z - ux * q * .05, dx: -ux, dz: -uz, lang: 1.3 }, 0);
    else if (art === 30 && S.speed && !0) W.flug(x, z, ux, uz, true, f0);
    else if (art === 0 && S.speed) W.flug(x, z, ux, uz, false, f0);
    if (art === 0 || art === 30) hitzig.push([x - ux * .12, .32, z - uz * .12, art ? .5 : .3, -(art ? .0075 : .005)]);
    if (art === 31 && S.speed && Math.random() < .7 * f0) dunst.neu(3, x, .3, z, 0, .05, 0, .08, .7, .5);
  }
  eff.malen(spuren, S.speed ? Math.min(dt, 60) * (szene.an ? Math.max(.45, szene.zeit) : 1) : 0, [c.right, c.up]);
  const zf = !S.speed ? 0 : (szene.an ? Math.max(.03, szene.zeit) : performance.now() < stopp ? .08 : Math.min(2, S.speed)) * Math.min(.05, dt / 1000);
  koepfe = koepfe.filter(k => {
    k.t += zf; k.vy -= 7.5 * zf; k.x += k.vx * zf; k.y += k.vy * zf; k.z += k.vz * zf; k.w += k.vw * zf;
    if (!begehbar(k.x, k.z)) { k.x -= k.vx * zf; k.z -= k.vz * zf; k.vx *= -.5; k.vz *= -.5; }
    if (k.y < .055) { k.y = .055; if (k.vy < -1) { burst('blut', k.x, .05, k.z, 9, .035); stain(k.x, k.z, .4); if (nah(k.x, k.z, 5)) play('aufprall', .4); } k.vy *= -.42; k.vx *= .7; k.vz *= .7; k.vw = Math.hypot(k.vx, k.vz) * 14; }
    if (S.speed && k.t < 1.6 && Math.random() < .8 * f0 * (szene.an ? szene.zeit + .1 : 1)) burst('blut', k.x, k.y, k.z, 2, .02);
    const H = HEIGHT[k.kind], row = pose.frei({ ko: -1, tu: -k.w, kd: 0 }), inst = [k.x, k.z, k.dx, k.dz, k.y - .35 * H * k.lv - Math.max(0, k.t - 5) * .08, k.lv, row < 0 ? 0 : 100 + row, 0];
    if (row >= 0) { tracht(inst, k.id, k.kind); L[UNIT_MODEL[k.kind]].push(...inst); if (!k.kind) { const hm = S.items.find(q => q.worn && q.slot === 1)?.tier ?? 0; if (hm) L[hm > 3 ? 'helm2' : 'helm1'].push(...inst); } }
    return k.t < 7;
  });
  if (szene.an && spaeter.length) spaeter = spaeter.filter(([p, tun]) => { if (szene.p < p) return true; tun(); return false; });
  if (szene.an && S.speed) { const m = orte.get(h.killer), v = orte.get(h.victim); if (m && v) { const st = h.style, hub = HUB[st], auf = hub ? hub[4] * 1.5 * sanft(hub[0], hub[1], szene.p) * (1 - sanft(hub[2], hub[3], szene.p)) : 0; W.szene(st, szene.p, [m[0], .34, m[1]], [v[0], .3 + auf, v[1]], f0 * Math.max(.05, szene.zeit)); } }
  for (const p of BROCKEN) L[p] = [];
  dunst.schritt(zf, begehbar); dunst.trage(L, w => pose.frei({ tu: w, sp: w * .7 }), eye);
  for (const p of dunst.brocken) if (p.herd) leucht.push([p.x, p.y + .18, p.z, 1.9, [1.25, .5, .11].map(v => v * (1 - p.t / p.d) * (.8 + .2 * Math.sin(now / 53 + p.x * 9))), .6]);
  wellen = wellen.filter(w => (w.t += S.speed ? dt * (szene.an ? Math.max(.12, szene.zeit) : 1) : 0) < w.ms);
  const bildW = [...wellen.map(w => { const f = w.t / w.ms; return w.art ? [w.x, w.y, w.z, w.r * (1 - (1 - f) ** 2), w.k * (1 - f) ** 1.5] : [w.x, w.y + .15 * f, w.z, w.r, -w.k * (1 - f)]; }), ...hitzig].map(([x, y, z, r, k]) => { const p = c.project(x, y, z), q = c.project(x + c.up[0] * r, y + c.up[1] * r, z + c.up[2] * r); return p && q ? [p[0] * .5 + .5, p[1] * .5 + .5, Math.max(.004, Math.hypot((q[0] - p[0]) * G.w / G.h, q[1] - p[1]) * .5), k] : null; }).filter(w => w && w[2] < 1.5).sort((a, b) => Math.abs(b[3]) * b[2] - Math.abs(a[3]) * a[2]).slice(0, 6);
  G.setSchwaden(settings.grafik > 0 || dunst.liste.length < 300 ? dunst.schreibe(eye) : dunst.schreibe(eye).subarray(-3600)); G.setMale(dunst.schreibeMale());
  pose.end(); G.setPoses(pose.data, pose.rows); G.setSpuren(spuren);
  for (const m of WAFFEN) L[m] ??= [];
  for (const m of Object.values(SHOT_MODEL)) L[m] = [];
  for (let i = 0; i < cur.shots.length; i += 5) {
    const [x, z, dx, dz, kind] = cur.shots.subarray(i, i + 5);
    if (kind < 40) L[SHOT_MODEL[kind] ?? 'feuer'].push(x - dx * (1 - a), z - dz * (1 - a), dx, dz, .3, kind === 30 ? 1.15 : kind === 31 ? 1 : .62, 0, 0);
  }
  for (const [x, z] of stand.zu) bild('z_schloss', x, .72 + .03 * Math.sin(now / 420), z, 1.25);
  L.banner = h.banner ? [h.banner % S.n + .5, (h.banner / S.n | 0) + .5, Math.sin(cam.yaw * .5), 1, 0, .8, 0, 0] : [];
  L.tuer = []; L.tuer2 = [];
  for (const d of doors) {
    // Türen schwingen auf, solange eigene Leute darin stehen
    let near = false;
    for (let i = 0; i < C.length && !near; i += US) near = (!isHero(C[i + U.kind]) || C[i + U.task] === TASK.FREED) && Math.hypot(C[i + U.x] - d[0], C[i + U.z] - d[1]) < .8 && (C[i + U.kind] !== 0 || h.lord === EGO || h.lord === RETURN);
    d[4] = Math.max(0, Math.min(1, (d[4] ?? 0) + (near && !d[5] ? s : -s) * 5));
    const w = d[4] * 1.45, [ax, az] = d[2] ? [1, 0] : [0, 1], cw = Math.cos(w), sw = Math.sin(w);
    // Blattrichtung (Modell-x) drehen; Blickrichtung steht senkrecht dazu
    const bx = ax * cw - az * sw, bz = ax * sw + az * cw;
    L[d[3] === 5 ? 'tuer2' : 'tuer'].push(d[0] - ax * .46, d[1] - az * .46, -bz, bx, 0, 1, 0, 0);
  }
  sprung = sprung.filter(t => now - t[2] < 700);
  L.dornen = sprung.flatMap(([x, z, t]) => { const p = (performance.now() - t) / 700; return [x, z, 0, 1, -.42 * Math.max(0, p < .15 ? 1 - p / .15 : (p - .5) * 2), 1, 0, 0]; });
  // Was außer Kreaturen noch in der Hand liegt
  if (hand) S.hand.forEach((g, i) => {
    if (g.unit) return;
    const [x, y, z] = hand.platz(i), art = g.kind === GOODS.SHROOM ? 'korb2' : g.kind === GOODS.MEAT ? 'keule2' : g.kind === GOODS.BODY ? 'rest' : g.kind === GOODS.WET || g.kind === GOODS.KRAUT ? kbund(g.kind, g.item.tier) : g.kind === GOODS.DUNG ? 'duenger2' : 'beutel';
    L[art].push(x, z, Math.sin(i), Math.cos(i), y - .08, g.kind === GOODS.BODY ? SCALE : .9, 0, 0);
  });
  // Am Boden liegende Waren
  for (let i = 0; i < cur.drops.length; i += DS) {
    const g = cur.drops[i + 5];
    if (g === GOODS.SHROOM) L.korb2.push(cur.drops[i], cur.drops[i + 1], .4, 1, 0, .7, 0, 0);
    else if (g === GOODS.DUNG) L.duenger2.push(cur.drops[i], cur.drops[i + 1], .5, 1, 0, 1.2, 0, 0);
    else if (g === GOODS.WET || g === GOODS.KRAUT) L[kbund(g, cur.drops[i + 3])].push(cur.drops[i], cur.drops[i + 1], .5, 1, 0, 1, 0, 0);
    else if (g === GOODS.MEAT) L.keule2.push(cur.drops[i], cur.drops[i + 1], 1, .3, 0, .8, 0, 0);
    else L.beutel.push(cur.drops[i], cur.drops[i + 1], Math.sin(now / 900), Math.cos(now / 900), .05 + Math.sin(now / 300) * .02, .55, 0, 0);
  }
  if (augen) {
    // Zwei Augen im Dunkeln: starren, blinzeln und sind weg, sobald man nachsieht
    const f = (now - augen.t) / 1000, dx = lx - augen.x, dz = lz - augen.z, d = Math.hypot(dx, dz) || 1;
    if (!S.ego || f > augen.dauer || d < 2.4) augen = null;
    else if (f % 2.7 > .13) L.augen.push(augen.x, augen.z, dx / d, dz / d, augen.y + Math.sin(f * .9) * .01, Math.min(1, f * 3, (augen.dauer - f) * 5), 0, 0);
  }
  // Eingelagerte Ausrüstung hängt am Ständer
  const hook = new Map();
  for (const q of S.items) {
    if (!q.at) continue;
    const k = hook.get(q.at) ?? 0; hook.set(q.at, k + 1);
    if (k < 4) L[q.slot === 0 ? 'hwaffe' : q.slot === 4 ? 'hschild' : 'hruest'].push(q.at % S.n + .5 - .2 + k * .135, (q.at / S.n | 0) + .5 - .13, 0, 1, .08, .6, 0, 0);
  }
  L.lache = stains.flatMap(([x, z, r, q]) => [x, z, Math.sin(r), Math.cos(r), 0, q, 0, 0]);
  for (let i = 0; i < cur.corpses.length; i += 4) if (!tote.some(t => t.kind && t.t < t.d + .4 && Math.abs(t.x - cur.corpses[i]) + Math.abs(t.z - cur.corpses[i + 1]) < .5)) L.rest.push(cur.corpses[i], cur.corpses[i + 1], Math.sin(i * 1.7), Math.cos(i * 1.7), 0, SCALE, 0, 0);
  for (const p of ['staub', 'funke', 'muenze', 'knochen', 'schleim', 'blut', 'schatten', 'ader', 'splitter']) L[p] = [];
  const f = Math.min(3, dt / 16.7) * (szene.an ? Math.max(.02, szene.zeit) : 1), uhr = szene.uhr;
  if (S.speed && uhr < szene.quelle && bits.length < 1600) {
    // Stoßweise wie ein Herzschlag
    const druck = .5 + .5 * Math.sin(uhr / 62), v = findUnit(szene.opfer), hoehe = v >= 0 && S.units[v + U.actT] > MARKEN[szene.stil].at(-1) + .05 ? .08 : .3;
    for (let i = Math.random(); i < (1 + 7 * druck) * f; i++) bits.push({ kind: 'blut', x: szene.blutX, y: hoehe, z: szene.blutZ, vx: szene.dx * .03 * druck + (Math.random() - .5) * .025, vy: .028 + .035 * druck * Math.random(), vz: szene.dz * .03 * druck + (Math.random() - .5) * .025, life: 34, s: .008 + Math.random() * .008 });
  }
  // Was vom Besiegten übrig bleibt, zieht es zum Sieger
  if (S.speed && uhr > szene.seelen && uhr < szene.seelen + 1300 && Math.random() < .7 * f) bits.push({ kind: 'schleim', zu: h.killer || (S.ego ? S.units[0] : 0), x: szene.blutX + (Math.random() - .5) * .3, y: .08, z: szene.blutZ + (Math.random() - .5) * .3, vx: (Math.random() - .5) * .03, vy: .02 + Math.random() * .015, vz: (Math.random() - .5) * .03, life: 75, s: .014 + Math.random() * .012 });
  if (S.speed) bits = bits.filter(b => {
    b.x += b.vx * f; b.y += b.vy * f; b.z += b.vz * f; b.life -= f;
    if (b.zu !== undefined) {
      const j = findUnit(b.zu); if (j < 0) return b.life > 0;
      const ex = S.units[j + U.x] - b.x, ey = .28 - b.y, ez = S.units[j + U.z] - b.z, l = Math.hypot(ex, ey, ez) || 1, z = .0022 * f, br = 1 - .035 * f;
      b.vx = b.vx * br + ex / l * z; b.vy = b.vy * br + ey / l * z + .0002; b.vz = b.vz * br + ez / l * z;
      return b.life > 0 && l > .07;
    }
    if (b.frei) return b.life > 0;
    b.vy -= .0032 * f;
    if (b.y < .03) { b.y = .03; b.vy *= -.3; b.vx *= .6; b.vz *= .6; }
    return b.life > 0;
  });
  // Was der Kamera zu nah kommt, würde das halbe Bild verdecken
  for (const b of bits) if (K < .5 || Math.abs(b.x - eye[0]) + Math.abs(b.y - eye[1]) + Math.abs(b.z - eye[2]) > .6) L[b.kind].push(b.x, b.z, 0, 1, b.y, b.s * Math.min(1, b.life / 8), 0, 0);
  // Herzschlag: Pulse laufen im selben Takt durch die Adern, bei Gefahr schneller
  // Ist das Herz in Gefahr, rast es in Panik, mit Aussetzern
  // Vorher steigt der Puls nur, wenn Helden wirklich nah sind
  panic += ((h.danger > 1 ? 1 : h.close < 12 ? .42 * (1 - h.close / 12) : 0) - panic) * Math.min(1, s * (h.danger > 1 ? 4 : .8));
  if (S.speed && !h.over) beat += s * (.6 + panic * (2.3 + .9 * Math.sin(now / 170) * Math.sin(now / 430)));
  if (Math.floor(beat) !== schlag) { schlag = Math.floor(beat); herzschlag(panic); }
  const bump = Math.exp(-(beat % 1) * 6) + Math.exp(-(1 - beat % 1) * 40);
  if (!h.over) L.herz = [mid, mid - .1, 0, 1, 2.25, (1 + (.17 + .17 * panic) * bump) * (.7 + .3 * h.heart / h.heartMax), 0, .12 + (.18 + .59 * panic) * bump]; else L.herz = [];
  // Getragenes und Gelagertes teilen sich ein Modell, haben aber eigene Listen
  for (const m in L) G.set(m, L[m]);
  if (S.speed) wolken = wolken.filter(w => { w.t += s; if (w.zieht !== undefined) { const q = w.zieht + w.t * .35; w.vx += Math.sin(q) * .16 * s; w.vz += Math.cos(q * 1.3) * .16 * s; if (w.y > .75) w.vy = 0; } w.x += w.vx * s; w.y += w.vy * s; w.z += w.vz * s; w.vx *= 1 - 1.4 * s; w.vz *= 1 - 1.4 * s; return w.t < w.d; });
  G.setBars(szene.w ? [] : bars); G.setBlobs(settings.grafik > 0 ? blobs : []);
  for (const [x, z] of stand.moder) if (S.speed && bits.length < 500 && Math.random() < .02) bits.push({ kind: 'schleim', frei: 1, x: x + (Math.random() - .5) * .6, y: .25, z: z + (Math.random() - .5) * .6, vx: (Math.random() - .5) * .012, vy: .008, vz: (Math.random() - .5) * .012, life: 40, s: .008 });
  const halo = [], ht = now / 1000, fogH = K * .072, flick = i => 1 + .12 * Math.sin(ht * 11 + i * 2.1) * Math.sin(ht * 7.3 + i);
  // Krautrauch deckt ab, statt zu leuchten: grün, mit langen Schwaden, die im Raum stehen bleiben
  if (settings.grafik > 0) for (const w of wolken) { const p = w.t / w.d, lang = w.zieht !== undefined, d = lang ? Math.min(1, w.t * .8) * (1 - p) ** .8 * .3 : w.k * (1 - p) * Math.min(1, w.t * 5) * .5; halo.push(w.x, w.y, w.z, lang ? .25 + w.r * Math.min(1, w.t / 7) : .07 + p * w.r, ...(w.fein ? [.46, .4, .6] : [.34, .56, .24]), -d * .5); }
  if (settings.grafik > 1) {
    lamps.forEach(([kind, x, y, z, v], i) => {
      if ((kind === 3 && K < .6) || v < .05) return;
      const [, , r, col] = LAMP[kind], zug = kind < 2 || kind === 3 ? 1 - .7 * Math.max(0, Math.min(1, (Math.sin(x * .37 + ht * .31) + Math.sin(z * .33 - ht * .23) + Math.sin((x - z) * .21 + ht * .47) - 2.1) / .65)) : 1;
      const f = (kind === 0 || kind === 3 ? flick(i) : 1 + .15 * Math.sin(ht * 1.7 + i)) * mix(.55, 1, K) * v * zug;
      halo.push(x, y, z, r, col[0] * f, col[1] * f, col[2] * f, fogH);
    });
    for (let i = 0; i < cur.shots.length; i += 5) { const m = cur.shots[i + 4], v = m === 30 ? [1.1, .45, .08] : m === 40 || m === 41 ? lordfarbe().map(v => v * .4) : m === 0 ? [.8, .35, .08] : m === 5 || m === 21 ? [.3, .12, .7] : m === 10 ? [.1, .4, .06] : m === 25 ? [.5, .4, .16] : null; if (v) halo.push(cur.shots[i] - cur.shots[i + 2] * (1 - a), .3, cur.shots[i + 1] - cur.shots[i + 3] * (1 - a), .5, ...v, fogH); }
    // Beute leuchtet in der Farbe ihrer Güteklasse
    const lit = new Set();
    for (let i = 0; i < cur.drops.length; i += DS) if (!cur.drops[i + 5] && lit.size < lit.add(cur.drops[i] + ',' + cur.drops[i + 1]).size) halo.push(cur.drops[i], .2, cur.drops[i + 1], .55, ...[[.12, .11, .1], [.06, .12, .42], [.42, .34, .05]][cur.drops[i + 4]], fogH);
    for (const q of stand.kerzen) halo.push(q[0], q[1], q[2], q[3], ...[q[4], q[5], q[6]].map(v => v * mix(.6, 1, K) * (q[6] > .2 ? 1 : flick(q[0] * 3 + q[2]))), fogH);
    for (const [, x, z, art] of stand.hebel) { const an = hebelStand(art); halo.push(x + (an ? .2 : -.2), .94, z, .34, ...(an ? art === 2 ? [.4, .18, .03] : art ? [.36, .06, .04] : [.1, .3, .05] : art ? [.12, .16, .3] : [.32, .19, .04]), fogH); }
    halo.push(...glanz.flatMap(g => [...g, fogH]));
    for (const [x, z] of stand.becken) halo.push(x, .3, z, .6, .4 * flick(x), .13, .03, fogH);
    for (const [x, z] of stand.kapellen) { const f = 1 + .08 * Math.sin(ht * 1.4 + x); halo.push(x, 1.5, z, 1.3, .3 * f, .24 * f, .12 * f, fogH, x, .7, z, 1.7, .13 * f, .11 * f, .06 * f, fogH); }
    for (const [x, z, l] of lagen) { const v = l <= -10 ? [.3, .035, .02].map(c => c * (-10 - l)) : l === -4 || l === -5 ? [.3, .09, .02].map(c => c * (l === -5 ? 1 - .65 * blend : .45 - .3 * blend)) : l === 11 ? [.07, .022, .12] : l === 27 ? [.3, .22, .08] : l & LAGE.FURY ? [.4, .04, .02] : l & LAGE.BLESS ? [.2, .16, .06] : l & LAGE.HEX ? [.05, .22, .03] : l & LAGE.FEAR ? [.1, .06, .2] : null; if (v) halo.push(x, l === 27 ? .4 : .24, z, l === 27 ? .9 : l === -5 ? .8 : l <= -10 ? .75 : .5, ...v, fogH); }
    for (const [x, z] of raecher) halo.push(x, .22, z, .5, .5, .03, .02, fogH);
    if (bossAt) halo.push(bossAt[0], .4, bossAt[1], 1.2, .34, .26, .08, fogH);
    if (!h.over) halo.push(mid, 2.3, mid, 1.3, (.065 + .1 * panic) * L.herz[5], .02, .016, fogH);
  }
  G.setHalos(halo);
  // Bewegte Lichter: Blitze zuerst, dann was in Blicknähe leuchtet. Mehr als LICHTER in gfx.js zählt der Shader nicht.
  const near0 = [];
  if (kino.w) near0.push([kino.x - Math.sin(kino.blick ?? 0) * .5, .85, kino.z - Math.cos(kino.blick ?? 0) * .5, 2.6, [.95, .78, .6].map(v => v * kino.w)]);
  const nowP = performance.now(), dyn = hand ? [[hand.x, 1.5, hand.z, 2.6, [.34, .25, .17]]] : [];
  blitze = blitze.filter(b => nowP - b[4] < b[5]);
  for (const [x, z, r, col, t, ms] of blitze) { const f = 1 - (nowP - t) / ms; dyn.push([x, .6, z, r, col.map(v => v * f)]); }
  dyn.unshift(...near0);
  if (szene.w) dyn.unshift([szene.x - Math.sin(szene.blick ?? szene.yaw) * .5, .95, szene.z - Math.cos(szene.blick ?? szene.yaw) * .5, 2.7, [1.05, .8, .62].map(v => v * szene.w)]);
  const fx = szene.w > .5 ? szene.x : blend > .5 ? lx : cam.x, fz = szene.w > .5 ? szene.z : blend > .5 ? lz : cam.z, near = [];
  for (let i = 0; i < cur.shots.length; i += 5) {
    const [x, z, dx, dz, m] = cur.shots.subarray(i, i + 5), col = m === 30 ? [2.2, .85, .2] : m === 40 || m === 41 ? lordfarbe() : m === 0 ? [1.5, .65, .2] : m === 5 || m === 21 ? [.55, .3, 1.3] : m === 10 ? [.25, .9, .2] : m === 25 ? [1.1, .9, .45] : null;
    if (col) near.push([Math.hypot(x - fx, z - fz), [x - dx * (1 - a), .3, z - dz * (1 - a), 3.2, col]]);
  }
  for (const [x, y, z, col] of stand.feuer) near.push([Math.hypot(x - fx, z - fz) + 1, [x, y, z, 2.6, col.map(v => v * .62 * flick(x + z))]]);
  for (const [x, z] of stand.kapellen) near.push([Math.hypot(x - fx, z - fz) + 1, [x, .9, z, 3.4, [.6, .5, .3]]]);
  for (const g of leucht) near.push([Math.hypot(g[0] - fx, g[2] - fz) + g[5], [g[0], g[1], g[2], g[3], g[4]]]);
  for (const b of bits) if (b.kind === 'funke' && b.life > 14 && b.s > .03 && near.length < 160) near.push([Math.hypot(b.x - fx, b.z - fz) + 3, [b.x, b.y, b.z, .8, [.7, .3, .06]]]);
  near.sort((p, q) => p[0] - q[0]).slice(0, 12 - Math.min(8, dyn.length)).forEach(q => dyn.push(q[1]));

  let cursor = null, visier = null;
  const goal = S.ego && S.lock ? findUnit(S.lock) : -1;
  if (goal >= 0) {
    const j = prevAt.get(S.lock) ?? -1, kind = C[goal + U.kind], x = j < 0 ? C[goal + U.x] : mix(P[j + U.x], C[goal + U.x], a), z = j < 0 ? C[goal + U.z] : mix(P[j + U.z], C[goal + U.z], a);
    visier = c.project(x, HEIGHT[kind] * SCALE * .55, z);
  }
  $('kreuz').style.transform = visier ? `translate(${visier[0] * shown.w / 2}px, ${-visier[1] * shown.h / 2}px)` : '';
  $('kreuz').classList.toggle('ziel', !!visier);
  if (hover) {
    const [x0, z0] = drag?.from ?? hover, wall = S.map[hover[1] * S.n + hover[0]] < T.FLOOR;
    const col = S.tool === 'hand' ? S.carry && S.folge >= NICHT ? [1, .2, .1] : [.9, .85, .7] : S.tool === 'frage' ? [.95, .8, .35] : S.tool === 'graben' ? [1, .35, .12] : S.tool === 'fuellen' ? [.3, .85, .9] : S.tool === 'verkauf' ? [.95, .75, .25] : [.5, .85, .4];
    cursor = { min: [Math.min(x0, hover[0]), .02, Math.min(z0, hover[1])], max: [Math.max(x0, hover[0]) + 1, wall || S.tool === 'graben' || S.tool === 'fuellen' ? wallH + .03 : .06, Math.max(z0, hover[1]) + 1], col };
  }
  G.draw({ ...c, dyn, sicht: K > .5, fog: K * .072, beat, flow: now / 1000 * 1.05, panic, fern: K < .05 && cam.d > 11, klar: 1 - K, amb: mix(.35, .17, K), hand: K * 1.05, rise: Math.max(0, Math.min(1, Math.max((blend - .5) / .38, S.ego ? 0 : (film - .72) / .26))), time: now / 1000, cursor, enge: K, wellen: bildW, bars: devicePixelRatio || 1, wall: squash });

  if (S.ego && h.lordHp < lastHp - .5) { const f = Math.min(1, (lastHp - h.lordHp) / h.lordMax * 5); wound = Math.max(wound, .25 + .75 * f); shake = Math.max(shake, .04 + .1 * f); }
  lastHp = h.lordHp;
  wound = Math.max(0, wound - s * 2);
  $('wunde').style.opacity = S.ego ? Math.max(wound * .8, h.lordHp < h.lordMax * .25 ? .45 : 0) : 0;
  perf.frames.push(dt); perf.cpu.push(performance.now() - t0);
  if (perf.frames.length > 3000) { perf.frames.shift(); perf.cpu.shift(); }

  if (now - hudAt > 100 && app.started) {
    hudAt = now;
    app.hud.update(h, S);
    if (!tip.held) tip(app.menu.open || benchOn || S.ego ? null : describe());
    if (S.akte?.id && now - (S.akte.at ?? 0) > 380) { S.akte.at = now; sim.postMessage({ type: 'about', id: S.akte.id }); }
    if (hover) { const t = hover[1] * S.n + hover[0]; if (t !== S.asked || S.carry !== S.askedN || now - (S.askedAt ?? 0) > 1000) { S.asked = t; S.askedN = S.carry; S.askedAt = now; sim.postMessage({ type: 'probe', t }); } }
  }
  if (app.started && !szene.w && !kino.w && (now - (S.karteAt ?? 0) > 60)) { S.karteAt = now; app.hud.karte.zeichne(S, h, S.ego ? lx : cam.x, S.ego ? lz : cam.z, S.ego ? look.yaw + Math.PI : cam.yaw); }
  if (now - slowAt > 400) {
    slowAt = now;
    if (app.started) {
      // Umgebungsklang nach dem, was in der Nähe ist
      const ox = blend > .5 ? lx : cam.x, oz = blend > .5 ? lz : cam.z, R0 = blend > .5 ? 6 : 9;
      let torch = 0, wet = 0, lava = 0, jail = 0;
      for (const [kind, x, , z, v] of lamps) { const f = v * Math.max(0, 1 - Math.hypot(x - ox, z - oz) / R0); if (kind === 0 || kind === 3) torch = Math.max(torch, f); if (kind === 2) wet = Math.max(wet, f); }
      for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const px = (ox | 0) + dx, pz = (oz | 0) + dz; if (px < 0 || pz < 0 || px >= S.n || pz >= S.n) continue; const i = pz * S.n + px, f = Math.max(0, 1 - Math.hypot(dx, dz) / 6); if (S.map[i] === T.LAVA) lava = Math.max(lava, f); if (S.map[i] === T.WATER) wet = Math.max(wet, f); if (S.room[i] === R.PRISON) jail = Math.max(jail, f); }
      const far = blend > .5 ? 1 : Math.min(1, 10 / cam.d);
      ambience({ ego: S.ego, torch: torch * far, wet: wet * far, lava: lava * far, jail: jail * far, heart: h.over ? 0 : Math.max(0, 1 - Math.hypot(ox - mid, oz - mid) / 9) * far, height: (S.hall?.[1] ?? 115) / 100, quiet: !S.speed });
      if (S.ego) sim.postMessage({ type: 'spot', t: (lz | 0) * S.n + (lx | 0) });
      
      spuk(lx, lz);
      if (freude.size > 40) freude.clear();
      app.hud.crewList(S.units);
      app.hud.prisoners(S.units);
      for (let i = 0; i < C.length; i += US) if (isCreature(C[i + U.kind])) best = Math.max(best, C[i + U.level]);
      app.hud.steps(h, Object.assign([...S.rooms], { spalt: S.rooms.spalt, ego: egoSeen, stufe: best, daemon: S.units.some((v, i) => i % US === U.kind && v === 4), traegt: S.items.some(i => i.worn && (i.tier > 1 || i.rarity || ![0, 4].includes(i.slot))), fallen: S.rooms.fallen }));
    }
    if (!$('stats').hidden) $('stats').textContent = perfText();
  }
}

/** Ist es ruhig, meldet sich der Dungeon selbst: ferne Geräusche und Augen im Dunkeln */
function spuk(lx, lz) {
  const t = performance.now(), r = Math.random;
  if (!S.speed || h.over || benchOn || h.danger) return;
  if (t > spukAt && r() < .04) { spukAt = t + 16000 + r() * 20000; play(['raunen', 'knarren', 'fernkette', 'fernschrei', 'schritte'][r() * 5 | 0], settings.umgebung * (S.ego ? 2.4 : 1.4), r() * 1.6 - .8); }
  if (!S.ego || augen || S.lock || blend < 1 || r() > .06) return;
  for (let k = 0; k < 14; k++) {
    const w = look.yaw + (r() - .5) * 1.5, d = 3.6 + r() * 5, x = Math.floor(lx + Math.sin(w) * d) + .5, z = Math.floor(lz + Math.cos(w) * d) + .5, i = (z | 0) * S.n + (x | 0);
    if (![T.FLOOR, T.CLAIMED].includes(S.map[i]) || S.room[i] || !seesTile(lx, lz, x, z)) continue;
    if (lamps.some(([kind, a, , b, v]) => kind !== 2 && v > .3 && Math.hypot(a - x, b - z) < 3)) continue;
    augen = { x: x + (r() - .5) * .5, z: z + (r() - .5) * .5, y: .1 + r() * .26, t: last, dauer: 3 + r() * 5 };
    if (r() < .4) play('raunen', settings.umgebung * 1.8, Math.sin(look.yaw - w));
    return;
  }
}

/** Zwei Spalten in fester Breite */
const tafel = (namen, werte) => namen.map((n, i) => n.padEnd(16) + werte[i]).join('\n');
function perfText() {
  const f = perf.frames.slice(-120), tk = perf.ticks.slice(-100), st = G.stat, mem = performance.memory?.usedJSHeapSize;
  const T = X.UI, w = [
    `${(1000 / avg(f)).toFixed(0)} FPS, p95 ${pct(f, .95).toFixed(1)} ms`,
    `${avg(perf.cpu.slice(-120)).toFixed(2)} ms`,
    `${st.calls}, ${T.dreiecke} ${st.tris}`,
    T.chunks(st.chunks, G.per * G.per, perf.remesh),
    `${avg(tk).toFixed(2)} ms, p95 ${pct(tk, .95).toFixed(2)} ms, max ${Math.max(0, ...tk).toFixed(2)} ms`,
    T.einheiten(S.units.length / US, perf.lost, h.stuck),
    `${info.par ? info.threads : 1} (${T.kerne(cores)})${info.par ? '' : ', ' + T.grund(info.reason)}`,
    `WASM ${(perf.bytes / 1048576).toFixed(0)} MB${mem ? `, JS ${(mem / 1048576).toFixed(0)} MB` : ''}`,
    `${G.w} x ${G.h}, ${T.ausgabe} ${G.canvas.width} x ${G.canvas.height}`,
    G.gpu];
  return tafel(T.messwerte, w);
}

// ---- Messlauf: 300 Einheiten auf 128 x 128 Feldern ----
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function bench(sec = 12) {
  if (benchOn) return;
  if (S.ego) leaveEgo();
  const back = S.speed || wantSpeed.play, view = { ...cam };
  benchOn = true; drag = null; tip(null);
  $('stats').hidden = false; $('hud').hidden = true;
  sim.postMessage({ type: 'bench', on: true });
  app.setSpeed(1);
  await sleep(2000);
  perf.frames = []; perf.cpu = []; perf.ticks = [];
  let calls = 0, tris = 0, units = 0;
  const poll = setInterval(() => { calls = Math.max(calls, G.stat.calls); tris = Math.max(tris, G.stat.tris); units = Math.max(units, S.units.length / US); }, 50);
  await sleep(sec * 1000);
  clearInterval(poll);
  const r = { fps: 1000 / avg(perf.frames), p95: pct(perf.frames, .95), cpu: avg(perf.cpu), tick: avg(perf.ticks), tickP95: pct(perf.ticks, .95), tickMax: Math.max(...perf.ticks), calls, tris, units, lost: perf.lost, mb: (perf.bytes + (performance.memory?.usedJSHeapSize ?? 0)) / 1048576 };
  app.setSpeed(0);
  sim.postMessage({ type: 'bench', on: false });
  await sleep(300);
  const cmp = info.par ? await __spiel.compare(600) : null;
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(G.gpu);
  const T = X.UI, text = tafel(T.messlauf, [
    T.aufFeldern(r.units),
    `${r.fps.toFixed(0)} FPS, p95 ${r.p95.toFixed(1)} ms ${T.ziel.fps}${soft ? T.software : ''}`,
    `${r.tick.toFixed(2)} ms, p95 ${r.tickP95.toFixed(2)} ms, max ${r.tickMax.toFixed(2)} ms ${T.ziel.tick}`,
    cmp ? T.vergleich(((cmp.one.avg + cmp.one2.avg) / 2).toFixed(2), info.threads, ((cmp.pool.avg + cmp.pool2.avg) / 2).toFixed(2)) : T.keinVergleich,
    `${r.calls} ${T.ziel.calls}, ${T.dreiecke} ${r.tris}`,
    `${r.mb.toFixed(0)} MB ${T.ziel.mb}`,
    r.lost, `${info.par ? info.threads : 1}, ${T.kerneIst(cores)}`, `${G.w} x ${G.h} ${T.auf} ${G.canvas.width} x ${G.canvas.height}`, G.gpu]) + '\n' + navigator.userAgent;
  await sleep(300);
  benchOn = null; Object.assign(cam, view); $('stats').hidden = true; $('hud').hidden = false;
  app.menu.show('', true, el('h2', {}, X.UI.messergebnis), el('pre', {}, text), el('div', { className: 'knoepfe' },
    app.menu.btn(X.UI.kopieren, e => navigator.clipboard.writeText(text).then(() => e.target.textContent = X.UI.kopiert)), app.menu.btn(X.UI.schliessen, () => app.menu.close())));
  app.resume = back;
  return r;
}

// ---- Start ----
app.applySettings();
sim.postMessage({ type: 'init', threads, reason, seed: 7, n: 64 });
app.menu.title();
requestAnimationFrame(frame);

// Zugriff für den automatischen Browsertest
bereit = true; canvas.style.cursor = KREUZ;
window.__spiel = { app, S, eff, schuetz, stand: () => stand, get G() { return G; }, kino, redraw: () => frame(last, true), cam, look, get hud() { return h; }, get cur() { return cur; }, get blend() { return blend; }, set blend(v) { blend = v; }, get info() { return info; }, get stat() { return G.stat; }, bench, szene, settings, faust, get folgt() { return folgt; }, get ding() { return ding; }, get unitHover() { return unitHover; }, get hebel() { return hebelAn; }, get rauch() { return wolken.length; }, get hover() { return hover; },
  // Rendern anhalten, damit sich Bild und Rechnung nicht die Kerne teilen
  measure, tonlage, play,
  compare: ticks => new Promise(ok => { halt = true; waiting.set('hash', r => { halt = false; ok(r); }); sim.postMessage({ type: 'compare', ticks }); }),
  hash: ticks => new Promise(ok => { waiting.set('hash', ok); sim.postMessage({ type: 'hash', ticks }); }), glError: () => G.gl.getError(),
  get wallH() { return wallH; },
  screen(x, y, z) { const p = lastCam.project(x, y, z); return p && [(p[0] + 1) * shown.w / 2, (1 - p[1]) * shown.h / 2]; } };
