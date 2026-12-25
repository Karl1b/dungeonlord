// Gegenstück zu sim/src/lib.rs und defs.rs. Reihenfolgen müssen übereinstimmen.
const HUD_KEYS = ['tick', 'gold', 'goldCap', 'heart', 'heartMax', 'workers', 'crew', 'heroes', 'waveNo', 'waveIn', 'over', 'lord', 'lordHp', 'lordMax', 'mana',
  'level', 'exp', 'wait', 'workerCost', 'payday', 'food', 'step', 'stepPart', 'steps', 'slain', 'mined', 'dug', 'filled', 'lost', 'left',
  'mood', 'claimed', 'owed', 'waveAt', 'alarm', 'stuck', 'beds', 'portal',
  'fame', 'difficulty', 'adaptive', 'adapt', 'strength', 'cells', 'caught', 'freed', 'stolen', 'blade', 'parts', 'partsCap', 'fireCd', 'healCd', 'waveCd', 'trophies', 'nemeses', 'nemesis', 'lostMarks', 'prunk', 'stam', 'stamMax', 'flask', 'meals', 'shrooms', 'meat', 'forge', 'forgeTier', 'forgeSlot', 'forgeOff', 'rackFree', 'rackCap',
  'grudges', 'danger', 'banner',
  'close', 'killer', 'victim', 'style', 'finale', 'feed', 'skullCount', 'barOpen', 'load', 'limit', 'bands', 'tavern', 'wrecks', 'export', 'dry', 'jars', 'toBar', 'krautFest', 'faul', 'nachhut', 'ohnmacht'];
export const readHud = a => Object.fromEntries(HUD_KEYS.map((k, i) => [k, a[i]]));

export const US = 28; // Werte je Einheit
export const U = { id: 0, kind: 1, x: 2, z: 3, dx: 4, dz: 5, hp: 6, anim: 7, level: 8, flash: 9, task: 10, held: 11, hunger: 12, tired: 13, mood: 14, carry: 15, act: 16, actT: 17, stam: 18, gear: 19, pack: 20, purse: 21, usage: 22, power: 23, nature: 24, want: 25, spite: 26, mark: 27 };
export const T = { ROCK: 0, EARTH: 1, GOLD: 2, GEM: 3, WALL: 4, FLOOR: 5, CLAIMED: 6, WATER: 7, LAVA: 8, HEART: 9, PORTAL: 10, STAIRS: 11, DOOR: 12, IRON: 13, FENCE: 14, PALISADE: 15, DOOR_SHUT: 16, IRON_SHUT: 17 };
export const R = { TREASURY: 1, LAIR: 2, FARM: 3, TRAIN: 4, LIBRARY: 5, PRISON: 6, BUTCHER: 7, SMITH: 8, ARMORY: 9, PANTRY: 10, TAVERN: 11, TORTURE: 13, GROW: 14, DRY: 15, COMPOST: 16 };
export const ROOM_COST = [0, 25, 40, 50, 75, 50, 70, 65, 95, 35, 35, 60, 0, 95, 85, 55, 45], FILL_COST = 6;
export const TRAP_COST = [0, 40, 80, 30, 40, 120, 110, 50, 150, 200, 15, 60], TRAP_PARTS = [0, 2, 4, 2, 2, 5, 5, 3, 6, 8, 1, 4], UNBUILT = 65535, WRECK = 65534;
/** Türen haben die Nummern 4 und 5, alles andere sind Fallen */
export const istTuer = k => k === 4 || k === 5;
/** Barrikaden: hüfthoch, Blicke und Schüsse gehen darüber hinweg */
export const istZaun = k => k === 10 || k === 11;
/** Verdeckt dieses Feld die Sicht? */
export const dichtesFeld = t => t < T.FLOOR || t === T.DOOR || t === T.IRON || t >= T.DOOR_SHUT;
/** Von der Hand abgeschlossene Tür */
export const istZu = t => t >= T.DOOR_SHUT;
/** Aufgaben der Felder in einer Wirtschaft, wie B_ in kneipe.rs. Oberes Halbbyte: Wand dahinter (Nord, Süd, West, Ost) */
export const BAR = { GAST: 1, TOR: 2, REGAL: 3, FASS: 4, KESSEL: 5, GRILL: 6 };
/** Reihenfolge der Forschung, wie RESEARCH in defs.rs: Räume nach Nummer, Fallen mit 100 dazu */
export const STUFEN = [10, 11, 14, 15, 6, 8, 9, 16, 7, 13, 104, 101, 110, 103, 102, 105, 107, 106, 111, 108, 109];
/** Nummer eines Werkzeugs in der Forschung, 0 für alles andere */
export const stufe = t => t.startsWith('raum') ? +t.slice(4) : t.startsWith('falle') ? 100 + +t.slice(5) : 0;
/** Schon bekannt? steps: Zahl der erforschten Schritte */
export const kennt = (t, steps) => { const k = STUFEN.indexOf(stufe(t)); return k < 0 || k < steps; };
/** Zauber: Taste, Stufe, Mana, Name der Abklingzeit */
export const SPELLS = [['feuer', 1, 18, 'fireCd'], ['segen', 2, 40, 'healCd'], ['welle', 3, 45, 'waveCd']];
/** Kampftasten und ihr Bit in der Eingabe, wie command_lord in kampf.rs */
export const BIT = { hieb: 1, feuer: 2, segen: 4, welle: 8, schwer: 16, block: 32, rolle: 64, parade: 128, trank: 256, sprint: 512, tritt: 1024, kunst: 2048 };
/** Mana je Waffenkunst, wie ART_MANA in kampf.rs */
export const KUNST_MANA = 26;
/** Kampfhandlungen, wie in kampf.rs */
export const ACT = { LIGHT: 1, HEAVY: 2, ROLL: 3, BLOCK: 4, PARRY: 5, STAGGER: 6, DRINK: 7, SHOOT: 8, CRIT: 9, OPEN: 10, DOWN: 11, FLINCH: 12, GLORY: 13, DOOM: 14, OATH: 15 };
export const FLASKS = 5, IW = 25; // Werte je Gegenstand
export function readItems(a) {
  const l = [];
  for (let i = 0; i < a.length; i += IW) {
    const [id, slot, tier, might, price, worn, rarity, name, score, owner, at] = a.subarray(i, i + 11), affix = [];
    for (let k = 0; k < 6; k++) if (a[i + 11 + k * 2]) affix.push([a[i + 11 + k * 2], a[i + 12 + k * 2]]);
    l.push({ id, slot, tier, might, price, worn: !!worn, rarity, name, score, owner, at, affix, elem: a[i + 23], spark: a[i + 24] });
  }
  return l;
}
export const SEAT = 0, EGO = 1, RETURN = 2, DEAD = 3;
export const isHero = k => k >= 16, isCreature = k => k > 1 && k < 16;
export const CMD = { MARK: 1, BUILD: 2, SELL: 3, GRAB: 4, DROP: 5, EGO: 6, INPUT: 7, WORKER: 8, CALL: 10, PRISONER: 11, WEAR: 12, SELLITEM: 13, SELLWEAK: 14, DIFFICULTY: 15, TRAP: 16, BANNER: 21, TAKE: 23, SLAP: 24, RAISE: 25, LEVER: 26, WORKERHAND: 27, LOCK: 28, SPAWN: 90, GOLD: 91, PARTS: 92, ITEM: 94 };
export const EV = { DUG: 1, FILLED: 2, HIT: 3, DEATH: 4, ARRIVE: 5, WAVE: 6, HEART: 7, NOSPACE: 8, NOGOLD: 9, LEVEL: 10, LEAVE: 11, PAYDAY: 12, UNPAID: 13, RESEARCH: 14,
  LORD_DEAD: 15, LORD_BACK: 16, OVER: 17, SHOT: 18, BUILD: 19, EVAC: 20, LOOT: 21, WAVE_DONE: 22, HUNGRY: 23, NOBED: 24, BREACH: 25, SWING: 26, EAT: 27, CAUGHT: 28, JAILED: 29, FREED: 30, STOLEN: 31, ITEM: 32, HEAL: 33, ESCAPED: 34, BASH: 35, TRAP: 36, NOPARTS: 37, SPELL: 38, READY: 39, NEMESIS: 40, TROPHY: 41, HEARTUP: 42, BLOCK: 43, PARRY: 44, BREAK: 45, STAGGER: 46, CRIT: 47, DODGE: 48, ROLL: 49, DRINK: 50, EQUIP: 51, COOK: 52, FORGED: 53, SLAY: 54, STOW: 55, CHEERS: 56, ROBBED: 57, IMPACT: 58, WINDUP: 59, RAGE: 60, CHARGED: 61, PANIC: 62, BOUND: 63, TORMENT: 64, BROKEN: 65, DEFECT: 66, VOW: 67, HORROR: 68, AVENGER: 69, ROUT: 72, FLED: 73, DISARM: 74, BLESS: 75, HALLOW: 76, RISE: 77, FEAR: 78, FURY: 79, HEX: 80, PUT: 81, REFUSE: 82, SLAP: 83, WISH: 84, PLEASED: 85, SULK: 86, QUARREL: 87, PEACE: 88, GLORY: 89, GORE: 90, LEADER: 91, CLANK: 94, MARCH: 95, KICK: 96, RAW: 97, OATH: 98, SWORN: 99, OUTRAGE: 100, MOVE: 101, BLIGHT: 102, ELEM: 103, ARC: 104, FREEZE: 105, SMASH: 106, REBUY: 107, LACK: 108, SERVE: 109, DICE: 110, RESCUED: 111, GRAB: 112, ART: 113, BOOM: 114, SOLD: 115, NOEXIT: 116, COLD: 117, LEVER: 118, FAINT: 119, SAVED: 120, PURSE: 121, ROOM: 122, WARD: 123, SURGE: 124, DUNG: 125, MANURE: 126, FIRST: 127, INTRO: 128, LOCK: 129, SKULL: 130, STRIP: 131 };
/** Ware am Boden oder in den Händen, wie in wirtschaft.rs */
export const GOODS = { ITEM: 0, SHROOM: 1, MEAT: 2, BODY: 3, WET: 5, KRAUT: 6, DUNG: 7, MUG: 8 }, DS = 6;
export const TASK = { FIGHT: 7, TRAIN: 10, DOWN: 22, JAIL: 23, FREED: 24, BOUND: 41, TORMENT: 43, DREAM: 44, ROUT: 45, RALLY: 46, QUARREL: 47, GATHER: 48, OATH: 49, DINE: 37, PARTY: 38, COOK: 34, LOUNGE: 50, SERVE: 51, RESCUE: 52, SELL: 53, FAINT: 54, GRAB: 55, TAP: 56 };
/** Freigaben eines Gefangenen und sein Zustand, Bits in U.usage wie in ritual.rs */
export const USE = { FOOD: 1, RACK: 4, BROKEN: 8, AVENGER: 16 };
/** Zustand einer Einheit, U.usage ab Bit 5 */
export const LAGE = { FEAR: 32, BLESS: 64, HEX: 128, FURY: 256 };
/** Aufbau der Spielstände, wie VERSION in save.rs. Andere werden nicht geladen. */
export const FASSUNG = 16;
/** Fliegt über Fallen hinweg */
export const flies = k => k === 26 || k === 27;
/** Turngerät auf jedem zweiten Feld: 1 Bank, 2 Kniebeugen, 3 Sandsack, sonst 4 für den freien Boden */
export const turngeraet = (i, n) => (i % n + (i / n | 0)) % 2 ? 1 + ((i % n + 3 * (i / n | 0)) >> 1) % 3 : 4;
export const device = (i, n) => (i % n + (i / n | 0)) % 2 === 1;
/** Schalthebel im Trockenraum: nordwestliche Ecke, wie lever in kraut.rs */
export const hebel = (room, i, n, r = R.DRY) => room[i] === r && room[i - 1] !== r && room[i - n] !== r;
const KERZEN = new Set([R.LAIR, R.TRAIN, R.LIBRARY, R.ARMORY, R.PANTRY, R.TREASURY, R.PRISON, R.BUTCHER, R.DRY, R.COMPOST]);
/** Kerzenleuchter in der Ecke eines Feldes, wie candle in licht.rs */
export const leuchte = (room, i, n) => KERZEN.has(room[i]) && (i % n + 3 * (i / n | 0)) % 5 === 0;
/** Ab dieser Gewöhnung süchtig, wie HOOKED in kraut.rs */
export const SUCHT = 55;
/** Kampffähiger Held, wie `threat` in der Simulation */
export const isThreat = (k, task) => k >= 16 && !(task >= 22 && task <= 24) && task !== 41;

/** U.mark: 1 Anführer, 2 Eifer, 4 gestört, dann Element, Zustände, Bestellung und Krug, wie publish in lib.rs */
export const merkmal = m => ({ elem: m >> 3 & 3, brennt: m >> 5 & 1, kalt: m >> 6 & 1, strom: m >> 7 & 1, fliegt: m >> 8 & 1, bestellt: m >> 9 & 3, krug: m >> 11 & 3, stark: m >> 13 & 1, high: m >> 14 & 1, entzug: m >> 15 & 1, elite: m >> 16 & 1, gesegnet: m >> 17 & 1, benommen: m >> 18 & 1, fein: m >> 19 & 1 });
/** Farben der Elemente: nichts, Feuer, Eis, Blitz */
export const ELEMENTFARBE = [[1, .95, .85], [1.5, .55, .12], [.4, .95, 1.5], [1.1, 1, 1.6]];

/** Hand des Bösen: Fassungsvermögen, Werte je Griff, ab hier geht Ablegen nicht (V_FULL in hand.rs) */
export const HAND = 8, HS = 8, NICHT = 40;
export function readHand(a) {
  const l = [];
  for (let i = 0; i < a.length; i += HS) { const [unit, , kind, n, slot, tier, rarity, name] = a.subarray(i, i + HS); l.push({ unit, kind, n, item: { slot, tier, rarity, name, affix: [] } }); }
  return l;
}
/** Alles über eine Einheit, wie tell_about in lib.rs */
const ABOUT = ['id', 'kind', 'level', 'hp', 'max', 'exp', 'wesen1', 'wesen2', 'want', 'wantT', 'spite', 'kills', 'owed', 'wage', 'purse', 'age', 'raise', 'bed', 'dmg', 'armor', 'elem', 'epow', 'gegenFeuer', 'gegenEis', 'gegenBlitz', 'rausch', 'entzug', 'sucht', 'fallen', 'ruhe'];
export function readAbout(a) {
  if (!a.length) return null;
  const o = Object.fromEntries(ABOUT.map((k, i) => [k, a[i]])); o.ties = [];
  for (let i = ABOUT.length; i < a.length; i += 3) o.ties.push({ id: a[i], kind: a[i + 1], v: a[i + 2] });
  return o;
}
/** Zuneigung zwischen den Arten, wie affinity in gemuet.rs */
export const MAG = [[2, 9], [4, 9], [5, 10], [3, 10], [4, 5], [7, 8], [7, 11], [6, 13], [11, 13], [7, 12]], MAGNICHT = [[2, 3], [3, 4], [5, 9], [9, 10], [4, 11], [6, 8], [5, 7], [12, 13], [2, 12]];
/** Gewicht eines Stücks, wie Item::weight in beute.rs */
export const gewicht = i => i.slot === 0 ? [4, 9, 7, 5, 2.5][i.name % 5] : i.slot === 1 ? 1.5 + .7 * i.tier : i.slot === 2 ? 3 + 2 * i.tier : i.slot === 4 ? 2.5 + 1.1 * i.tier : i.slot > 4 && i.slot < 8 ? .6 + .4 * i.tier : .2;
/** So viele Heldentrupps dürfen zugleich da sein, wie BANDS in trupp.rs */
export const TRUPPS = 3;
