// Oberfläche über dem Spielbild, in voller Auflösung.
import { X, SPRACHEN } from './sprache.js';
import { icon } from './texturen.js';
import { U, US, R, ROOM_COST, TRAP_COST, TRAP_PARTS, SPELLS, FLASKS, RETURN, DEAD, isCreature, isHero, CMD, TASK, USE, isThreat, FASSUNG, KUNST_MANA, merkmal, HAND, MAG, MAGNICHT, gewicht, TRUPPS, SUCHT, kennt, STUFEN } from './protokoll.js';
import { settings, saveSettings, TASTEN, KAMPF } from './speicher.js';
import { Karte } from './karte.js';
import { gruppen, bestenliste, punkte } from './chronik.js';

export const $ = id => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null));
  return e;
}
// Hinter dem Lebensbalken läuft der verlorene Teil gelb nach
const bar = (cls, nach) => { const i = el('i'), s = el('span'), u = nach ? el('u') : null, b = el('div', { className: 'leiste ' + cls }, u ?? '', i, s); b.show = (f, t = '') => { i.style.width = Math.max(0, Math.min(1, f)) * 100 + '%'; if (u) u.style.width = i.style.width; if (s.textContent !== t) s.textContent = t; }; return b; };
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
// Namen der Tasten auf der Tastatur des Spielers, soweit der Browser sie verrät. Sonst nach Sprache.
let belegung = /^de/i.test(navigator.language ?? '') ? new Map([['KeyY', 'z'], ['KeyZ', 'y'], ['Minus', 'ß'], ['BracketLeft', 'ü'], ['BracketRight', '+'], ['Equal', '´']]) : new Map();
export const tastatur = navigator.keyboard?.getLayoutMap?.().then(m => { if (m.size) belegung = m; }).catch(() => {}) ?? Promise.resolve();
export const keyName = c => /^Key/.test(c) && belegung.get(c)?.toUpperCase() || (/^(Minus|Bracket|Equal)/.test(c) ? belegung.get(c) ?? { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']' }[c] : '') || (({ Space: X.UI.tasten.Space, Comma: ',', Period: '.', Escape: 'Esc' })[c] ?? c.replace(/^Key|^Digit/, '').replace('Arrow', X.UI.tasten.Arrow));

export const TOOLS = ['hand', 'graben', 'fuellen', 'raum1', 'raum2', 'raum3', 'raum4', 'raum5', 'raum6', 'raum7', 'raum8', 'raum9', 'raum10', 'raum11', 'raum13', 'raum14', 'raum15', 'raum16', 'falle1', 'falle2', 'falle3', 'falle7', 'falle6', 'falle8', 'falle9', 'falle10', 'falle11', 'falle4', 'falle5', 'banner', 'verkauf', 'frage'];
const ICON = { hand: 'hand', graben: 'graben', fuellen: 'fuellen', raum1: 'schatz', raum2: 'schlaf', raum3: 'pilz', raum4: 'hantel', raum5: 'buch', raum6: 'kerker', raum7: 'fleisch', raum8: 'schmiede', raum9: 'waffen', raum10: 'speise', raum11: 'krug', raum13: 'folter', raum14: 'kraut', raum15: 'leine', raum16: 'kompost', falle1: 'falle1', falle2: 'falle2', falle3: 'falle3', falle4: 'falle4', falle5: 'falle5', falle6: 'falle6', falle7: 'falle7', falle8: 'falle8', falle9: 'falle9', falle10: 'falle10', falle11: 'falle11', banner: 'banner', verkauf: 'verkauf', frage: 'frage' };

export class Hud {
  /** alt: Leisten der vorigen Sprache. Die Karte bleibt, alles andere entsteht neu. */
  constructor(app, alt) {
    this.app = app;
    for (const id of ['oben', 'ruf', 'zellen', 'truppe', 'leiste', 'lord', 'gegner', 'dreh']) $(id).replaceChildren();
    $('gefallen').textContent = X.GEFALLEN;
    for (const li of $('meldungen').children) { li.firstChild.data = li.satz(); if (li.ort) li.title = X.UI.meldungTipp; }
    const wert = (name, titel) => { const b = el('b'), w = el('span', { className: 'wert', title: titel }, icon(name, 20), b); w.zahl = b; return w; }, sym = (name, titel, f, cls = '') => { const b = el('b'), k = el('button', { className: 'sym ' + cls, onclick: f, title: titel, 'aria-label': titel }, icon(name, 22), b); k.zahl = b; return k; };
    const g = this.gold = el('b', { className: 'zahl' }), w = this.workers = el('b', { className: 'kopf' });
    this.summon = el('button', { onclick: () => app.cmd(CMD.WORKER), title: X.UI.beschwoeren });
    this.wuehler = el('button', { className: 'greif', onclick: () => app.nimmWuehler(), 'aria-label': X.UI.wuehlerNehmen }, icon('wuehler', 24), w, this.faul = el('i', { className: 'zahl', hidden: true }));
    this.wuehler.onmouseenter = () => app.tip(X.WUEHLER_HAND(app.hudData.workers, app.hudData.faul), this.wuehler); this.wuehler.onmouseleave = () => app.tip(null);
    this.heart = bar('');
    this.heartBox = el('div', { className: 'weit', role: 'button', tabIndex: 0, title: X.UI.herzAnsehen, 'aria-label': X.UI.herz, onclick: () => app.menu.heart(), onkeydown: e => e.key === 'Enter' && app.menu.heart() }, icon('herz', 22), this.heart);
    this.speed = [0, 1, 2, 4].map(v => sym(v ? 'tempo' + v : 'pause', v ? X.UI.tempo(v) : X.UI.pauseTipp, () => app.setSpeed(v)));
    this.fameBar = bar('ruf'); this.fameName = el('span'); this.fameWhy = el('small');
    $('ruf').append(this.fameName, this.fameBar, this.fameWhy);
    $('ruf').onmouseenter = () => app.tip(this.fameLines(), $('ruf')); $('ruf').onmouseleave = () => app.tip(null);
    this.gearBtn = sym('beute', X.UI.ausruestung, () => app.menu.gear());
    this.werte = { crew: wert('kreatur', X.UI.kreaturen), beds: wert('nest', X.UI.nester), essen: wert('speise', X.UI.mahlzeiten), teile: wert('teile', X.UI.bauteile), kraut: wert('kraut', X.UI.kraut), hilfe: wert('hilfe2', X.UI.bewusstlose) };
    this.crew = el('div', { className: 'werte' }, ...Object.values(this.werte));
    $('oben').append(
      el('div', { title: X.UI.goldTipp }, icon('gold', 24), g),
      el('div', {}, this.wuehler, this.summon),
      this.crew, this.heartBox, el('div', {}, this.gearBtn),
      el('div', {}, ...this.speed), el('div', {}, sym('statistik', X.UI.statistik, () => app.menu.chronik(), 'leise'), sym('menue', X.UI.menue, () => app.menu.main())));
    this.karte = alt?.karte ?? new Karte(app, $('rechts'));
    this.tools = {};
    // Fallen und Türen liegen in einer eigenen Auswahl über der Leiste
    const zahl = el('i', { className: 'zahl', hidden: true }), liste = el('div', { className: 'fallen', hidden: true, role: 'group', 'aria-label': X.FALLEN[0] });
    this.fallen = { box: liste, zahl, knopf: el('button', { onclick: () => this.klappe(), 'aria-label': X.FALLEN[0], ariaExpanded: 'false' }, icon('fallen', 32), el('small', {}, '\u25b4'), el('kbd'), zahl) };
    this.fallen.knopf.onmouseenter = () => liste.hidden && app.tip([...X.FALLEN, this.offen ? X.UI.zerstoert(this.offen) : ''], this.fallen.knopf);
    this.fallen.knopf.onmouseleave = () => app.tip(null);
    for (const t of TOOLS) {
      if (t === 'raum1' || t === 'banner') $('leiste').append(el('hr'));
      if (t === 'falle1') $('leiste').append(el('hr'), this.fallen.knopf, liste);
      const room = t.startsWith('raum'), r = room ? +t.slice(4) : 0, f = t.startsWith('falle') ? +t.slice(5) : 0, price = f ? TRAP_COST[f] : ROOM_COST[r], cost = el('small', {}, price ? String(price) : '');
      const b = this.tools[t] = el('button', { onclick: () => app.setTool(t), 'aria-label': this.label(t) }, icon(ICON[t], 32), cost, el('kbd'), el('i', { className: 'zahl', hidden: true }));
      b.cost = price; b.parts = TRAP_PARTS[f];
      b.onmouseenter = () => app.tip(!kennt(t, app.hudData.steps) ? [this.label(t), X.GESPERRT(app.hudData, STUFEN, t), room ? X.RAUM_INFO[r] : X.FALLE_INFO[f]] : [this.label(t), room ? X.UI.jeFeld(X.RAUM_INFO[r], price) : f ? X.UI.fallenPreis(X.FALLE_INFO[f], price, b.parts) : X.WERKZEUG_INFO[t], X.ANZAHL(b.orte?.length ?? 0, b.felder, f)], b);
      // Rechtsklick fährt reihum zu allen Räumen oder Fallen dieser Art
      b.oncontextmenu = e => { e.preventDefault(); if (!b.orte?.length) return; b.reihe = ((b.reihe ?? -1) + 1) % b.orte.length; app.hin(...b.orte[b.reihe]); };
      b.onmouseleave = () => app.tip(null);
      if (f) b.append(el('span', {}, X.FALLE[f]));
      (f ? liste : $('leiste')).append(b);
    }
    this.ego = el('button', { onclick: () => app.toggleEgo(), 'aria-label': X.AKTION.ego }, icon('ego', 32), el('small'), el('kbd'));
    this.ego.onmouseenter = () => app.tip([X.AKTION.ego, X.UI.egoTipp], this.ego);
    this.ego.onmouseleave = () => app.tip(null);
    $('leiste').append(el('hr'), this.ego);
    this.hp = bar('', true); this.stam = bar('kraft'); this.mana = bar('mana'); this.exp = bar('exp'); this.lordName = el('span'); this.flask = el('span', { className: 'trank' });
    this.foe = bar('', true); this.foeName = el('b'); this.foeHit = el('span', { className: 'schaden' }); $('gegner').append(el('div', {}, this.foeName, this.foeHit), this.foe);
    this.spells = SPELLS.map(() => el('span'));
    $('lord').append(this.hp, this.stam, this.mana, this.exp, el('div', { className: 'zauber' }, this.lordName, this.flask), el('div', { className: 'zauber' }, this.kunst = el('span'), ...this.spells));
    $('dreh').append(...[[X.DREHEN[0], -1], [X.UI.gerade, 0], [X.DREHEN[1], 1]].map(([t, d]) => el('button', { onclick: e => { app.turn(d); e.currentTarget.blur(); } }, t)));
    this.keys(); tastatur.then(() => this.keys());
  }
  /** Auswahl der Fallen auf- oder zuklappen */
  klappe(auf = this.fallen.box.hidden) {
    this.fallen.box.hidden = !auf; this.fallen.knopf.ariaExpanded = String(auf); this.app.tip(null);
  }
  label(t) { return X.WERKZEUG[t] ?? X.AKTION[t]; }
  /** Zusammenhängende Räume und Fallen je Kachel: Werkzeug, Liste der Mitten, Zahl der Felder */
  orte(l) {
    for (const t in this.tools) {
      const b = this.tools[t], o = l[t]; if (!t.startsWith('raum') && !t.startsWith('falle')) continue;
      b.orte = o?.orte ?? []; b.felder = o?.felder ?? 0;
      const z = b.querySelector('.zahl'); z.hidden = !b.orte.length; put(z, String(b.orte.length));
    }
    const k = Object.keys(this.tools).filter(t => t.startsWith('falle')).reduce((a, t) => a + this.tools[t].felder, 0);
    this.fallen.zahl.hidden = !k; put(this.fallen.zahl, String(k));
  }
  keys() {
    for (const t in this.tools) this.tools[t].querySelector('kbd').textContent = keyName(settings.tasten[t]);
    this.ego.querySelector('kbd').textContent = keyName(settings.tasten.ego);
    this.fallen.knopf.querySelector('kbd').textContent = keyName(settings.tasten.fallen);
  }

  update(h, S) {
    put(this.gold, `${h.gold} / ${h.goldCap}`);
    put(this.workers, String(h.workers)); this.faul.hidden = !h.faul; put(this.faul, String(h.faul)); this.wuehler.disabled = !h.workers || S.ego;
    put(this.summon, X.UI.wuehlerPreis(h.workerCost));
    this.summon.disabled = h.gold < h.workerCost;
    const W = this.werte, zeig = (w, v, titel, an = true) => { w.hidden = !an; put(w.zahl, String(v)); if (w.title !== titel) w.title = titel; };
    zeig(W.crew, h.crew, X.UI.nKreaturen(h.crew)); zeig(W.beds, h.beds, X.UI.nNester(h.beds));
    zeig(W.essen, h.barOpen ? h.meals : h.food, h.barOpen ? X.UI.nMahlzeiten(h.meals) : X.UI.reifePilze(h.food));
    zeig(W.teile, Math.floor(h.parts), X.UI.teileVon(Math.floor(h.parts), Math.floor(h.partsCap)), !!(h.partsCap || h.parts)); zeig(W.kraut, h.dry + h.jars, X.UI.krautVorrat(X.KRAUT.vorrat(h.dry, h.jars)), !!(S.rooms[R.DRY] || S.rooms[R.GROW]));
    zeig(W.hilfe, h.ohnmacht, X.UI.nBewusstlos(h.ohnmacht), h.ohnmacht > 0); W.hilfe.classList.toggle('not2', h.ohnmacht > 0);
    this.heart.show(h.heart / h.heartMax, `${Math.ceil(h.heart)} / ${h.heartMax}`);
    this.heartBox.classList.toggle('not', h.alarm > 0);
    [0, 1, 2, 4].forEach((v, i) => this.speed[i].ariaPressed = String(S.speed === v));
    const spare = S.items.length - S.worn;
    put(this.gearBtn.zahl, spare ? String(spare) : '');
    this.fameBar.show(h.fame / 100, String(Math.round(h.fame)));
    put(this.fameName, X.UI.bekanntheitIst(X.RUF(h.fame)));
    put(this.fameWhy, S.rumours.length ? this.fameLines().slice(-1)[0] : '');
    for (const t in this.tools) {
      this.tools[t].ariaPressed = String(S.tool === t);
      const zu = !kennt(t, h.steps); this.tools[t].classList.toggle('gesperrt', zu); this.tools[t].ariaDisabled = String(zu);
      this.tools[t].classList.toggle('teuer', this.tools[t].cost > h.gold || this.tools[t].parts > h.parts);
    }
    this.fallen.knopf.classList.toggle('gesperrt', !Object.keys(this.tools).some(t => t.startsWith('falle') && kennt(t, h.steps))); this.fallen.knopf.ariaPressed = String(S.tool.startsWith('falle')); this.offen = h.wrecks; this.fallen.knopf.classList.toggle('offen', h.wrecks > 0);
    this.griff(S);
    this.ego.disabled = h.lord === DEAD;
    put(this.ego.querySelector('small'), h.lord === DEAD ? Math.ceil(h.wait / 20 / settings.tempo) + ' s' : '');
    let wach = 0; for (let i = 0; i < S.units.length; i += US) wach += isThreat(S.units[i + U.kind], S.units[i + U.task]) && S.units[i + U.task] !== TASK.GATHER;
    const warn = X.warnung(h, wach);
    put($('warnung'), warn);
    $('warnung').className = h.heroes > 0 || h.waveIn < 1200 ? 'nah' : '';

    $('lord').hidden = !S.ego;
    if (S.ego) {
      put(this.lordName, X.UI.lordStufe(h.level));
      this.hp.show(h.lordHp / h.lordMax, `${Math.ceil(h.lordHp)} / ${Math.round(h.lordMax)}`);
      this.stam.show(h.stam / h.stamMax);
      const wk = X.KUNST[(S.items.find(q => q.worn && !q.slot)?.name ?? 0) % 5]; put(this.flask, X.UI.traenke(keyName(settings.kampf.trank), h.flask, FLASKS));
      put(this.kunst, `${keyName(settings.kampf.kunst)}: ${wk[0]}`); this.kunst.className = h.mana >= KUNST_MANA ? 'geht' : ''; this.kunst.title = wk[1];
      this.flask.classList.toggle('geht', h.flask > 0);
      this.mana.show(h.mana / 100, `Mana ${Math.floor(h.mana)}`);
      const u = S.units; let t = -1;
      for (let i = US; i < u.length; i += US) if (u[i] === (S.lock || h.nemesis)) t = i;
      $('gegner').hidden = t < 0 || !isThreat(u[t + U.kind], u[t + U.task]);
      const frisch = performance.now() - (this.hit?.t ?? -1e9) < 1600;
      put(this.foeHit, frisch ? String(this.hit.n) : '');
      if (t >= 0) { put(this.foeName, u[t] === h.nemesis ? X.erzfeind(h.nemeses) : X.UI.gegner(X.rufname(u[t], u[t + U.kind]), X.EINHEIT[u[t + U.kind]], u[t + U.level], u[t + U.mark] & 1)); this.foe.show(u[t + U.hp]); }
      this.exp.show(h.exp);
      SPELLS.forEach(([a, lv, mana, cd], i) => {
        const wait = Math.ceil(h[cd] / 20), can = h.level >= lv && !wait && h.mana >= mana;
        put(this.spells[i], `${keyName(settings.kampf[a])}: ${X.KAMPF[a]}${h.level < lv ? X.UI.abStufe(lv) : wait ? `, ${wait} s` : ''}`);
        this.spells[i].className = can ? 'geht' : '';
        this.spells[i].title = X.ZAUBER_INFO[a];
      });
    } else $('gegner').hidden = true;
    const k = settings.tasten, m = settings.kampf;
    $('dreh').hidden = S.ego;
    $('dreh').title = X.DREH_INFO(keyName(k.zauber1), keyName(k.zauber2), keyName(k.norden));
    put($('hilfe'), S.ego
      ? (document.pointerLockElement ? X.KAMPF_HILFE(keyName(m.rolle), keyName(m.parade), keyName(m.ziel), keyName(k.ego), keyName(m.schwer), keyName(m.tritt), keyName(m.kunst)) : X.UI.mausFangen(keyName(k.ego)))
      : S.tool === 'hand' && S.speed ? S.carry ? X.UI.handVoll : X.UI.handLeer
      : S.tool === 'frage' && S.speed ? X.UI.frageHilfe
      : h.lord === DEAD ? X.UI.lordBereit(Math.ceil(h.wait / 20 / settings.tempo))
      : h.lord === RETURN ? X.UI.lordZurueck : S.speed === 0 ? X.UI.pauseHilfe
      : h.lostMarks ? X.UI.unerreichbar(h.lostMarks) : '');
  }

  /** Letzte Änderungen der Bekanntheit mit Grund, die neueste zuletzt. */
  fameLines() {
    const r = this.app.S.rumours, l = [];
    for (let i = 0; i < r.length; i += 3) l.push([r[i + 2], `${r[i + 1] > 0 ? '+' : '-'}${X.UI.komma(Math.abs(r[i + 1]), 1)} ${X.RUF_GRUND[r[i]]}`]);
    l.sort((a, b) => b[0] - a[0]);
    return [X.UI.bekanntheit, X.UI.bekanntheitTipp, ...l.map(k => k[1])];
  }

  /** Was die Hand hält, das Letzte steht rechts und fällt zuerst */
  griff(S) {
    const l = S.hand.map(g => this.app.dingName(g, true)), key = S.ego ? '' : l.join('|');
    if (key === this.griffKey) return;
    this.griffKey = key;
    $('griff').hidden = !key;
    $('griff').replaceChildren(el('b', {}, X.UI.handHaelt(l.length, HAND)), ...l.map((t, i) => el('span', { className: i === l.length - 1 ? 'zuerst' : '' }, t)));
  }

  /** Treffer am Gegner im Visier zusammenzählen */
  schaden(n, x, z) {
    const S = this.app.S, u = S.units; let d = .5, id = 0;
    for (let i = US; i < u.length; i += US) if (isHero(u[i + U.kind])) { const q = Math.hypot(u[i + U.x] - x, u[i + U.z] - z); if (q < d) { d = q; id = u[i]; } }
    if (!id || id !== S.lock) return;
    const t = performance.now();
    this.hit = this.hit?.id === id && t - this.hit.t < 1600 ? { id, n: this.hit.n + n, t } : { id, n, t };
  }

  prisoners(units) {
    const list = [], S = this.app.S;
    for (let i = 0; i < units.length; i += US) if (isHero(units[i + U.kind]) && [TASK.JAIL, TASK.BOUND, TASK.DOWN].includes(units[i + U.task]) && !units[i + U.held]) {
      const use = units[i + U.usage], task = units[i + U.task];
      // Widerstand beginnt bei 80 und sinkt auf 0
      const lage = task === TASK.DOWN ? X.UI.liegtBewusstlos : use & USE.BROKEN ? X.UI.gebrochen : use & USE.RACK ? X.UI.teilsGebrochen(Math.max(0, Math.min(9, 10 - Math.ceil(units[i + U.mood] / 8))) * 10) : X.UI.inZelle;
      list.push([units[i], X.rufname(units[i], units[i + U.kind]), `${X.EINHEIT[units[i + U.kind]]} ${units[i + U.level]}, ${lage}`]);
    }
    const key = list.join();
    if (key === this.jailKey) return;
    this.jailKey = key;
    // Zeilen bleiben bestehen und werden nur beschriftet, sonst ginge ein Klick während der Änderung verloren
    this.cells ??= new Map();
    const rows = list.slice(0, 6).map(([id, name, lage]) => {
      let r = this.cells.get(id);
      if (!r) {
        const n = el('b'), w = el('span'), akte = e => { e.preventDefault(); this.app.zeigeAkte({ id }); };
        this.cells.set(id, r = { n, w, box: el('button', { onclick: () => this.app.nimm([id]), oncontextmenu: akte, title: X.UI.zelleTipp }, n, w) });
      }
      put(r.n, name); put(r.w, lage);
      return r.box;
    });
    const order = list.map(l => l[0]).join();
    if (order === this.cellOrder) return;
    this.cellOrder = order;
    for (const id of this.cells.keys()) if (!list.some(l => l[0] === id)) this.cells.delete(id);
    $('zellen').title = X.GEFANGEN;
    $('zellen').replaceChildren(...(list.length ? [el('b', {}, X.UI.gefangene), el('small', {}, X.UI.gefangeneTipp)] : []), ...rows, ...(list.length > 6 ? [el('span', {}, X.UI.weitere(list.length - 6))] : []));
  }

  crewList(units) {
    const m = new Map();
    for (let i = 0; i < units.length; i += US) {
      const k = units[i + U.kind];
      if (!isCreature(k)) continue;
      const e = m.get(k) ?? { ids: [], lv: 0, mood: 100, want: 0, spite: 0 };
      e.ids.push(units[i]); e.lv = Math.max(e.lv, units[i + U.level]); e.mood = Math.min(e.mood, units[i + U.mood]); e.want += units[i + U.want] > 0; e.spite += units[i + U.spite] > 60;
      m.set(k, e);
    }
    this.rows ??= new Map();
    const list = [...m].sort((a, b) => a[0] - b[0]).map(([k, e]) => {
      let r = this.rows.get(k);
      if (!r) {
        const n = el('b'), t = el('span'), w = el('em');
        // Links nimmt die nächste dieser Art in die Hand, rechts öffnet reihum die Steckbriefe
        this.rows.set(k, r = { n, t, w, at: -1, box: el('button', { onclick: () => this.app.nimm(r.ids), oncontextmenu: ev => { ev.preventDefault(); r.at = (r.at + 1) % r.ids.length; this.app.zeigeAkte({ id: r.ids[r.at] }); } }, n, t, w) });
      }
      r.ids = e.ids;
      put(r.n, `${e.ids.length} ${(e.ids.length > 1 ? X.EINHEITEN : X.EINHEIT)[k]}`); put(r.t, X.UI.truppStufe(e.lv, e.mood <= 50 && X.laune(e.mood)));
      put(r.w, e.spite ? X.UI.trotzig : e.want ? X.UI.wunsch : '');
      r.box.className = e.mood <= 25 || e.spite ? 'schlecht' : ''; r.box.title = X.UI.truppTipp(e.lv, Math.round(e.mood));
      return r.box;
    });
    const key = [...m.keys()].join();
    if (key !== this.crewKey) { this.crewKey = key; $('truppe').replaceChildren(...list); }
  }

  /** Angeheftete Erklärung oder Steckbrief. a: Werte aus readAbout */
  akte(o, a, items = []) {
    const box = $('akte'), app = this.app, S = app.S;
    box.hidden = !o;
    if (!o) { this.akteKey = ''; return; }
    const zu = el('button', { className: 'zu', 'aria-label': X.UI.schliessen, title: X.UI.schliessen, onclick: () => app.zeigeAkte(null) }, '×');
    if (o.zeilen) { this.akteKey = ''; return box.replaceChildren(el('h3', {}, o.zeilen[0], zu), ...o.zeilen.slice(1).filter(Boolean).map(l => l.startsWith('!') ? el('p', { className: 'rot' }, l.slice(1)) : el('p', {}, l))); }
    if (!a) { if (this.akteKey !== 'weg') { this.akteKey = 'weg'; box.replaceChildren(el('h3', {}, o.name ?? X.UI.nichtMehrDa, zu), el('p', {}, X.UI.nichtImDungeon)); } return; }
    let i = 0; while (i < S.units.length && S.units[i] !== a.id) i += US;
    if (i >= S.units.length) return;
    const g = k => S.units[i + U[k]], k = a.kind, eigen = isCreature(k), name = k < 16 ? X.rufname(a.id, k) : a.id === app.hudData.nemesis ? X.erzfeind(app.hudData.nemeses) : X.rufname(a.id, k);
    o.name = name; o.ties = a.ties;
    const lagen = Object.keys(X.LAGE).filter(b => g('usage') & b).map(b => X.LAGE[b]);
    // Aufbau nur bei Änderungen, damit Knöpfe nicht unter dem Zeiger verschwinden. Laufende Werte werden nur beschriftet.
    const key = [a.id, a.level, a.want, a.kills, a.bed, a.raise, a.owed, ...a.ties.map(t => t.id + X.bande(t.v)), items.map(q => q.id + X.gegenstand(q)), g('mark'), lagen.join(), a.rausch > 0, a.entzug > 0, a.ruhe > 0, a.sucht > 5].join();
    if (key !== this.akteKey) {
      this.akteKey = key;
      this.akteTut = el('p', { className: 'tut' }); this.akteLeben = bar(''); this.akteWerte = {};
      const wert = (n, cls) => { const b = bar(cls); this.akteWerte[n] = b; return [el('label', {}, X.WERTE[n]), b]; };
      const wesen = [a.wesen1, a.wesen2].filter(Boolean).map(w => el('p', {}, el('b', {}, X.WESEN[w][0]), '. ' + X.WESEN[w][1]));
      const arten = l => l.filter(p => p.includes(k)).map(p => X.EINHEITEN[p[0] === k ? p[1] : p[0]]).join(', ');
      this.akteFrist = el('small'); this.akteKraut = el('p', { className: a.entzug > 0 && a.rausch <= 0 ? 'rot' : 'rausch' });
      box.replaceChildren(...[
        el('h3', {}, name, zu), el('p', { className: 'art' }, X.UI.artStufe(X.EINHEIT[k], a.level)), this.akteTut, this.akteLeben,
        eigen ? el('div', { className: 'werte' }, ...wert('erfahrung', 'exp'), ...wert('satt', 'gut'), ...wert('ausgeruht', 'gut'), ...wert('laune', 'gut'), ...wert('trotz', 'schlimm'), ...(a.sucht > 5 ? wert('sucht', 'rauch') : [])) : null, a.rausch > 0 || a.entzug > 0 || a.ruhe > 0 ? this.akteKraut : null,
        ...lagen.map(t => el('p', {}, t + '.')), g('mark') & 2 ? el('p', {}, X.MARKEN.eifer) : null, g('mark') & 4 ? el('p', { className: 'rot' }, X.MARKEN.stoert) : null, g('mark') & 1 ? el('p', {}, X.MARKEN.fuehrt) : null, merkmal(g('mark')).elite ? el('p', {}, X.MARKEN.elite) : null, merkmal(g('mark')).gesegnet ? el('p', {}, X.MARKEN.gesegnet) : null, a.fallen > 0 ? el('p', {}, X.MARKEN.fallen(Math.round(a.fallen * 100))) : null,
        eigen && a.want ? el('div', { className: 'wunsch' }, el('b', {}, X.WUNSCH[a.want][0]), el('p', {}, X.WUNSCH[a.want][1]), this.akteFrist) : null,
        ...(eigen ? wesen : [el('p', {}, X.EINHEIT_INFO[k])]),
        isHero(k) ? el('p', {}, [TASK.DOWN, TASK.JAIL, TASK.BOUND].includes(g('task')) ? X.GEFANGEN : X.UI.wegtragen) : null,
        ...(a.ties.length ? [el('h4', {}, X.UI.beziehungen), ...a.ties.map(t => el('button', { className: 'band ' + (t.v > 0 ? 'freund' : 'feind'), onclick: () => app.zeigeAkte({ id: t.id }) }, el('span', {}, X.rufname(t.id, t.kind)), el('small', {}, `${X.EINHEIT[t.kind]}, ${X.bande(t.v)}`)))] : eigen ? [el('h4', {}, X.UI.beziehungen), el('p', {}, X.UI.kenntNiemand)] : []),
        eigen ? el('p', { className: 'leise' }, [arten(MAG) ? X.UI.mag(arten(MAG)) : '', arten(MAGNICHT) ? X.UI.magNicht(arten(MAGNICHT)) : ''].join(' ')) : null,
        k > 1 ? el('h4', {}, X.UI.imKampf) : null, k > 1 && a.elem ? el('p', { className: 'element' + a.elem }, X.UI.fuehrtElement(X.ELEMENT[a.elem], Math.round(a.epow * 100), X.ELEMENT_INFO[a.elem])) : null, k > 1 ? el('p', {}, [[X.ELEMENT[1], a.gegenFeuer], [X.ELEMENT[2], a.gegenEis], [X.ELEMENT[3], a.gegenBlitz]].filter(q => q[1] < .9 || q[1] > 1.1).map(([n, v]) => X.UI.gegenElement(n, v)).join(', ')) : null, k > 1 ? el('p', {}, X.UI.kampfwerte(Math.round(a.dmg), Math.round(a.armor * 100), a.kills)) : null,
        ...items.map(q => el('p', { className: 'guete' + q.rarity }, X.gegenstand(q))),
        eigen ? el('p', { className: 'leise' }, X.EINHEIT_INFO[k]) : null,
        eigen ? el('p', { className: 'leise' }, X.UI.soldUndNest(a.wage, a.owed, a.bed > 1 && X.raumname(a.bed - 1, X.raumsalz()), Math.max(1, Math.round(a.age / 1200)))) : null,
        eigen || [TASK.DOWN, TASK.JAIL, TASK.BOUND].includes(g('task')) ? el('button', { onclick: () => app.nimm([a.id]) }, X.UI.inDieHand) : null,
        eigen ? el('button', { title: X.UI.zulageTipp, onclick: () => app.cmd(CMD.RAISE, a.id) }, X.UI.zulage(a.raise)) : null].filter(Boolean));
    }
    put(this.akteTut, ((g('task') === TASK.LOUNGE || g('anim') === 10) && X.KNEIPE[g('anim')] || X.TUT[g('task')]).replace(/^./, c => c.toUpperCase()) + (app.ortsname(g('x'), g('z')) ? X.UI.ort(app.ortsname(g('x'), g('z'))) : '.'));
    this.akteLeben.show(a.hp / a.max, `${Math.ceil(a.hp)} / ${Math.round(a.max)}`);
    if (eigen) { const w = this.akteWerte; w.erfahrung.show(a.exp); w.satt.show(1 - g('hunger') / 100); w.ausgeruht.show(1 - g('tired') / 100); w.laune.show(g('mood') / 100, X.laune(g('mood'))); w.trotz.show(a.spite / 100, a.spite > 60 ? X.UI.verweigert : ''); w.sucht?.show(a.sucht / 100, a.sucht >= SUCHT ? X.KRAUT.sucht : ''); put(this.akteKraut, a.rausch > 0 ? X.KRAUT.rausch(Math.ceil(a.rausch)) : a.entzug > 0 ? X.KRAUT.entzug(Math.ceil(a.entzug)) : X.KRAUT.ruhe(Math.ceil(a.ruhe))); put(this.akteFrist, X.UI.wartetNoch(Math.ceil(a.wantT / 60))); }
  }

  /** Meldung unten links. satz: Funktion, die den Text in der gerade gewählten Sprache liefert. Mit Ort führt ein Rechtsklick dorthin, dann bleibt sie auch länger stehen. */
  log(satz, bad, ort) {
    const text = satz();
    const li = el('li', { className: (bad ? 'schlimm' : '') + (ort ? ' ort' : '') }, text), box = $('meldungen'), l = box.lastChild;
    li.satz = satz;
    if (l?.textContent === text && !l.classList.contains('alt')) { if (ort) l.ort = ort; return; }
    if (ort) { li.ort = ort; li.title = X.UI.meldungTipp; li.oncontextmenu = e => { e.preventDefault(); this.app.hin(...li.ort); }; }
    box.append(li);
    while (box.children.length > 7) box.firstChild.remove();
    const weg = () => { if (li.matches(':hover')) return setTimeout(weg, 1500); li.classList.add('alt'); setTimeout(() => li.remove(), 1200); };
    setTimeout(weg, ort ? 20000 : 9000);
  }

  steps(h, info) {
    const box = $('schritte');
    box.hidden = !settings.schritte;
    if (box.hidden) return;
    const done = X.SCHRITTE.map(s => s[1](h, info)), open = done.findIndex(d => !d);
    const from = open < 0 ? done.length - 3 : Math.max(0, Math.min(open - 1, done.length - 4));
    const now = X.SCHRITTE[open];
    for (const t in this.tools) this.tools[t].classList.toggle('tippen', !!now?.[3].includes(t));
    this.fallen.knopf.classList.toggle('tippen', !!now?.[3].some(t => t.startsWith('falle')));
    this.ego.classList.toggle('tippen', !!now?.[3].includes('ego'));
    const key = done.join() + from;
    if (key === this.stepKey) return;
    this.stepKey = key;
    box.replaceChildren(
      el('h3', {}, open < 0 ? X.UI.allesErledigt : X.UI.naechsteSchritte, el('button', { 'aria-label': X.UI.ausblenden, title: X.UI.ausblendenTipp, onclick: () => { settings.schritte = false; saveSettings(); this.stepKey = ''; box.hidden = true; for (const b of document.querySelectorAll('.tippen')) b.classList.remove('tippen'); } }, '×')),
      el('ol', { start: from + 1 }, ...X.SCHRITTE.slice(from, from + 4).map((s, i) => el('li', { className: done[from + i] ? 'gut' : '' }, s[0],
        from + i === open ? el('p', {}, s[2], s[4] ? el('button', { onclick: () => this.app.zeige(s[4]) }, X.UI.zeigen) : null) : null))));
  }
}

export class Menu {
  constructor(app) {
    this.app = app; this.box = $('fenster'); this.key = null;
    this.box.addEventListener('cancel', e => { if (!this.closable) e.preventDefault(); });
    this.box.addEventListener('close', () => { this.key = null; this.app.menuClosed(); });
  }
  get open() { return this.box.open; }
  show(cls, closable, ...kids) {
    this.closable = closable;
    this.box.className = cls;
    this.box.replaceChildren(...kids.filter(k => k != null));
    if (!this.box.open) { this.app.menuOpened(); this.box.showModal(); }
  }
  close() { this.box.close(); }
  btn(text, f, props = {}) { return el('button', { onclick: f, ...props }, text); }
  back() { return this.btn(X.UI.zurueck, () => this.app.started ? this.main() : this.title()); }

  /** Umschalter für die Sprache. neu: baut das offene Fenster noch einmal auf */
  sprachen(neu) {
    return el('div', { className: 'sprachen', role: 'group', 'aria-label': X.UI.sprache }, ...Object.entries(SPRACHEN).map(([k, name]) =>
      this.btn(name, () => { this.app.setSprache(k); neu(); }, { lang: k, ariaPressed: String(settings.sprache === k) })));
  }
  /** Einmalige Frage vor dem ersten Start */
  alter() {
    this.show('titel', false, el('h1', {}, X.ALTER[0]),
      el('div', { className: 'knoepfe' }, this.btn(X.ALTER[1], () => { settings.erwachsen = true; saveSettings(); this.title(); }), this.btn(X.ALTER[2], () => { location.href = 'https://www.fragfinn.de/'; })), this.sprachen(() => this.alter()));
  }
  async title() {
    if (!settings.erwachsen) return this.alter();
    const last = (await this.app.saves()).find(s => s.fassung === FASSUNG);
    this.show('titel', false, el('h1', {}, X.TITEL, el('small', {}, X.UNTERTITEL)), el('p', {}, X.UI.vorspruch),
      el('div', { className: 'knoepfe' },
        last ? this.btn(X.UI.fortsetzen, () => this.app.loadSave(last.id), { title: this.app.standname(last) }) : null,
        this.btn(X.UI.neuerDungeon, () => this.fresh()),
        this.btn(X.UI.spielstaende, () => this.saves()),
        this.btn(X.UI.einstellungen, () => this.options())), this.sprachen(() => this.title()));
  }
  fresh() {
    const size = el('select', {}, el('option', { value: 64 }, X.UI.klein), el('option', { value: 96 }, X.UI.mittel), el('option', { value: 128 }, X.UI.gross));
    const seed = el('input', { value: String(Math.floor(Math.random() * 1e6)), inputMode: 'numeric', maxLength: 9 });
    this.show('titel', this.app.started, el('h2', {}, X.UI.neuerDungeon),
      el('div', { className: 'feld', style: 'grid-template-columns: 1fr 180px' }, el('label', {}, X.UI.karte), size, el('label', { title: X.UI.kartennummerTipp }, X.UI.kartennummer), seed),
      this.app.started ? el('p', {}, X.UI.wirdGespeichert) : null,
      el('div', { className: 'knoepfe' }, this.btn(X.UI.beginnen, () => this.app.newGame(+size.value, parseInt(seed.value) || 1)), this.back()));
  }
  main() {
    const h = this.app.hudData;
    this.show('titel', true, el('h2', {}, 'Pause'), el('div', { className: 'knoepfe' },
      this.btn(X.UI.weiterspielen, () => this.close()), this.btn(X.UI.spielstaende, () => this.saves()), this.btn(X.UI.einstellungen, () => this.options()),
      this.btn(X.UI.statistik, () => this.chronik()),
      this.btn(X.UI.heldenRufen, () => { this.app.cmd(CMD.CALL); this.close(); }, { disabled: h.bands >= TRUPPS || h.difficulty === 0, title: X.UI.ungeduldig }),
      this.btn(X.UI.schwierigkeitIst(X.STUFE[h.difficulty]), () => this.difficulty()),
      this.btn(X.UI.messen, () => { this.close(); this.app.bench(); }), this.btn(X.UI.neuerDungeon, () => this.fresh())), this.sprachen(() => this.main()));
  }
  /** Statistik mit Bestenliste. Auch mitten im Spiel, die Zeit steht solange. */
  async chronik(ende) {
    const app = this.app, h = app.hudData, z = await app.stats(), liste = bestenliste();
    const kopf = ende ? [el('h2', {}, X.UI.herzZerbrochen), el('p', {}, X.UI.ende(punkte(h, z).toLocaleString(X.GEBIET)))] : [el('h2', {}, X.UI.statistik)];
    const saves = ende ? await app.saves() : [];
    this.show('chronik', !ende, ...kopf, el('div', { className: 'spalten' }, ...gruppen(h, z).map(([t, l]) => el('section', {}, el('h3', {}, t), el('dl', {}, ...l.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, String(b))]))))),
      el('h3', {}, X.UI.bestenliste), liste.length ? el('table', { className: 'bestenliste' }, el('tr', {}, ...X.UI.spalten.map(t => el('th', {}, t))), ...liste.map((e, i) => el('tr', { className: e.lauf === app.lauf ? 'hier' : '' }, ...[`${i + 1}.`, e.punkte.toLocaleString(X.GEBIET), e.wellen, e.helden, e.zeit, X.STUFE[e.stufe], new Date(e.am).toLocaleDateString(X.GEBIET)].map(v => el('td', {}, String(v)))))) : el('p', {}, X.UI.nochLeer),
      el('div', { className: 'knoepfe' }, ...(ende ? [saves.length ? this.btn(X.UI.standLaden, () => this.saves()) : null, this.btn(X.UI.neuerDungeon, () => this.fresh())].filter(Boolean) : [this.btn(X.UI.schliessen, () => this.close())])));
    document.querySelector('dialog.chronik').scrollTop = 0;
  }
  over() { return this.chronik(true); }
  async saves() {
    const app = this.app, list = await app.saves();
    const name = el('input', { value: X.UI.standName(new Date().toLocaleString(X.GEBIET, { dateStyle: 'short', timeStyle: 'short' })), className: 'weit', maxLength: 60, 'aria-label': X.UI.name });
    const file = el('input', { type: 'file', accept: '.dungeon', hidden: true, onchange: () => file.files[0] && app.importFile(file.files[0]) });
    const alive = app.started && !app.hudData.over;
    this.show('', app.started && !app.hudData?.over, el('h2', {}, X.UI.spielstaende),
      alive ? el('div', { className: 'reihe' }, name, this.btn(X.UI.speichern, async () => { await app.save(crypto.randomUUID(), name.value.trim() || X.UI.ohneNamen); this.saves(); })) : null,
      ...list.map(s => el('div', { className: 'reihe' },
        el('div', { className: 'weit' }, app.standname(s), el('small', {}, `${new Date(s.zeit).toLocaleString(X.GEBIET, { dateStyle: 'medium', timeStyle: 'short' })}, ${s.stand ? X.UI.standInfo(s.stand) : s.info}${s.fassung === FASSUNG ? '' : X.UI.veraltet}`)),
        this.btn(X.UI.laden, () => app.loadSave(s.id), { disabled: s.fassung !== FASSUNG }), this.btn(X.UI.exportieren, () => app.exportSave(s.id)),
        this.btn(X.UI.loeschen, e => { if (e.target.textContent === X.UI.wirklich) app.dropSave(s.id).then(() => this.saves()); else e.target.textContent = X.UI.wirklich; }))),
      list.length ? null : el('p', {}, X.UI.nichtsGespeichert),
      el('div', { className: 'knoepfe' }, this.btn(X.UI.importieren, () => file.click()), file, app.hudData?.over ? this.btn(X.UI.zurueck, () => this.over()) : this.back()));
  }
  options() {
    const s = settings, app = this.app, apply = () => { saveSettings(); app.applySettings(); };
    const range = (k, name, min, max, step) => el('input', { type: 'range', min, max, step, value: s[k], oninput: e => { s[k] = +e.target.value; apply(); }, 'aria-label': name });
    const pick = (k, opts) => { const e = el('select', { onchange: () => { s[k] = JSON.parse(e.value); apply(); } }, ...opts.map(([v, t]) => el('option', { value: JSON.stringify(v), selected: s[k] === v }, t))); return e; };
    const list = (set, names) => Object.keys(set).flatMap(a => {
      const b = this.btn(keyName(set[a]), () => { b.textContent = X.UI.tasteDruecken; this.key = { a, set }; });
      return [el('label', {}, names[a]), b];
    });
    this.show('', app.started, el('h2', {}, X.UI.einstellungen), el('div', { className: 'feld' },
      el('label', {}, X.UI.sprache), this.sprachen(() => this.options()),
      el('label', {}, X.UI.aufloesung), pick('hoehe', [[270, '480 x 270'], [360, '640 x 360'], [540, '960 x 540'], [720, '1280 x 720']]),
      el('label', {}, X.UI.grafikstufe), pick('grafik', [[2, X.UI.grafikVoll], [1, X.UI.grafikMittel], [0, X.UI.grafikEinfach]]),
      el('label', {}, X.UI.auftritte), pick('auftritte', [[true, X.UI.zeigen], [false, X.UI.ueberspringen]]),
      el('label', {}, X.UI.lautstaerke), range('ton', X.UI.lautstaerke, 0, 1, .05), el('label', {}, X.UI.umgebung), range('umgebung', X.UI.umgebung, 0, 1, .05), el('label', {}, X.UI.maus), range('maus', X.UI.maus, .2, 3, .1),
      el('label', { title: X.UI.spieltempoTipp }, X.UI.spieltempo), range('tempo', X.UI.spieltempo, .5, 1.2, .05),
      el('label', {}, X.UI.schritteZeigen), pick('schritte', [[true, X.UI.ja], [false, X.UI.nein]])),
      el('h3', {}, X.UI.tastenKampf), el('p', {}, X.UI.tastenKampfTipp), el('div', { className: 'feld' }, ...list(s.kampf, X.KAMPF)),
      el('h3', {}, X.UI.tastenDraufsicht), el('div', { className: 'feld' }, ...list(s.tasten, X.AKTION)),
      el('div', { className: 'knoepfe' }, this.btn(X.UI.tastenZurueck, () => { s.tasten = { ...TASTEN }; s.kampf = { ...KAMPF }; apply(); this.options(); }), this.back()));
  }
  /** Fängt die nächste Taste für eine Neubelegung ab. */
  capture(e) {
    if (!this.key) return false;
    e.preventDefault();
    const { a, set: t } = this.key;
    if (e.code !== 'Escape' && e.code !== 'F3') {
      const other = Object.keys(t).find(k => t[k] === e.code);
      if (other) t[other] = t[a]; // Doppelbelegung vermeiden: tauschen
      t[a] = e.code;
      saveSettings(); this.app.applySettings();
    }
    this.key = null; this.options();
    return true;
  }
  heart() {
    const h = this.app.hudData;
    this.show('titel', true, el('h2', {}, X.UI.dungeonHerz), el('p', {}, X.UI.herzText),
      el('dl', {}, el('dt', {}, X.UI.leben), el('dd', {}, `${Math.ceil(h.heart)} / ${h.heartMax}`), el('dt', {}, X.UI.trophaeen), el('dd', {}, String(h.trophies))),
      el('div', { className: 'knoepfe' }, this.btn(X.UI.schliessen, () => this.close())));
  }
  difficulty() {
    const h = this.app.hudData, set = (d, a) => { this.app.cmd(CMD.DIFFICULTY, d, a); setTimeout(() => this.difficulty(), 80); };
    this.show('', true, el('h2', {}, X.UI.schwierigkeit), el('p', {}, X.UI.schwierigkeitText),
      ...X.STUFE.map((n, i) => el('div', { className: 'reihe' }, el('div', { className: 'weit' }, n, el('small', {}, X.STUFE_INFO[i])), this.btn(h.difficulty === i ? X.UI.gewaehlt : X.UI.waehlen, () => set(i, h.adaptive), { ariaPressed: String(h.difficulty === i) }))),
      el('h3', {}, X.UI.adaptiv),
      el('div', { className: 'reihe' }, el('div', { className: 'weit' }, X.UI.aktuellerWert(X.UI.komma(h.adapt, 2)), el('small', {}, X.UI.adaptivText)),
        this.btn(h.adaptive ? X.UI.an : X.UI.aus, () => set(h.difficulty, h.adaptive ? 0 : 1), { ariaPressed: String(!!h.adaptive) })),
      el('div', { className: 'knoepfe' }, this.back()));
  }
  /** Ausrüstung: links die zehn Plätze, rechts das Lager. Kreaturen bedienen sich selbst. */
  gear(slot = -1) {
    const S = this.app.S, cmd = this.app.cmd, again = f => () => { f(); setTimeout(() => this.gear(slot), 80); };
    const name = i => el('b', { className: 'guete' + i.rarity }, X.gegenstand(i));
    const elem = i => i.elem ? [el('br'), el('span', { className: 'element' + i.elem }, X.elementZeile(i))] : [];
    const lines = i => el('small', {}, i.slot ? '' : `${X.WAFFENART[i.name % 5]}, ${X.WAFFENART_INFO[i.name % 5]}. `, X.WIRKUNG[i.slot](i.might), gewicht(i) >= 1 ? X.UI.gewicht(X.UI.komma(gewicht(i), 1)) : '', ...i.affix.flatMap(([t, v]) => [el('br'), el('span', { className: 'guete1' }, X.affix(t, v))]), ...elem(i), ...(i.slot ? [] : [el('br'), X.UI.waffenkunst(X.KUNST[i.name % 5][0])]));
    const worn = S.items.filter(i => i.worn), rings = worn.filter(i => i.slot === 3);
    const doll = X.PUPPE.map(([s, n]) => {
      const i = s === 3 ? rings[n] : worn.find(i => i.slot === s);
      return el('button', { className: 'platz', ariaPressed: String(slot === s), title: i ? '' : X.UI.leerTipp, onclick: () => this.gear(slot === s ? -1 : s) }, el('small', {}, X.PLATZ[s]), i ? name(i) : el('span', {}, X.UI.leer));
    });
    const list = S.items.filter(i => slot < 0 || i.slot === slot).sort((a, b) => b.worn - a.worn || b.score - a.score);
    const least = s => { const w = worn.filter(i => i.slot === s); return w.length < (s === 3 ? 2 : 1) ? 0 : Math.min(...w.map(i => i.score)); };
    const row = i => el('div', { className: 'reihe' + (i.worn ? ' getragen' : '') }, el('div', { className: 'weit' }, name(i), el('em', { className: i.worn ? '' : i.score > least(i.slot) ? 'besser' : 'schwaecher' }, i.worn ? X.UI.getragen : i.score > least(i.slot) ? X.UI.besser : X.UI.schwaecher), lines(i)),
      this.btn(i.worn ? X.UI.ablegen : X.UI.anlegen, again(() => cmd(CMD.WEAR, i.id)), { ariaPressed: String(i.worn) }),
      i.worn ? null : this.btn(X.UI.verkaufen(i.price), again(() => cmd(CMD.SELLITEM, i.id))));
    const hud = this.app.hudData, f = hud.load / hud.limit, last = f > .78 ? 2 : f > .35 ? 1 : 0;
    this.show('breit', true, el('h2', {}, X.UI.ausruestungLord), el('p', {}, X.SELBSTBEDIENUNG), el('p', { className: 'last' + last }, X.UI.last(Math.round(hud.load), Math.round(hud.limit), X.LASTEN[last])),
      (a => el('details', {}, el('summary', {}, X.UI.bewegungen(X.WAFFENART[a])), el('p', {}, X.MOVESET[a]), el('p', {}, el('b', {}, X.KUNST[a][0]), X.UI.kunstTaste(X.KUNST[a][1], keyName(settings.kampf.kunst), KUNST_MANA))))((worn.find(i => !i.slot)?.name ?? 0) % 5),
      el('div', { className: 'beute' }, el('div', { className: 'puppe' }, ...doll),
        el('div', { className: 'lager' }, el('h3', {}, slot < 0 ? X.UI.lager(S.items.length) : X.PLATZ[slot]), ...(list.length ? list.map(row) : [el('p', {}, X.UI.nichtsDabei)]))),
      el('div', { className: 'knoepfe' }, this.btn(X.UI.schwaecheresVerkaufen, again(() => cmd(CMD.SELLWEAK)), { disabled: !worn.length }), this.btn(X.UI.schliessen, () => this.close())));
  }
}
