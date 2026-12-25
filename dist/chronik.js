// Statistik und Bestenliste. Die Zähler kommen aus Stats in world.rs, die Liste liegt lokal im Browser.
import { X } from './sprache.js';
/** Reihenfolge wie Stats in sim/src/world.rs */
const ZAEHLER = ['slain', 'mined', 'dug', 'filled', 'lost', 'left', 'waves', 'caught', 'freed', 'stolen', 'fainted', 'tavern', 'export', 'grown', 'grownP', 'sold', 'soldP', 'smoked', 'smokedP', 'bodies', 'dung', 'beers', 'roasts', 'goldIn', 'wages', 'quarrels', 'saved', 'bosses', 'butchered', 'broken', 'forged', 'levels', 'falls', 'born', 'biggest', 'near'];
export const zaehlen = a => Object.fromEntries(ZAEHLER.map((k, i) => [k, a[i] ?? 0]));
const FAKTOR = [.25, .7, 1, 1.4, 2];
/** Punkte aus allem, was ein Dungeon-Lord vorzuweisen hat */
export const punkte = (h, z) => Math.round((Math.max(0, z.waves - 1) * 60 + z.slain * 12 + z.bosses * 90 + h.nemeses * 350 + z.caught * 8 + z.goldIn / 25 + z.export / 12 + z.tavern / 15 + z.grownP * 2 + h.claimed + h.tick / 1200 * 6) * (FAKTOR[h.difficulty] ?? 1));
const zahl = v => Math.round(v).toLocaleString(X.GEBIET), zeit = t => { const m = Math.floor(t / 1200); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
/** Gruppen für das Fenster: Überschrift, Zeilen aus Name und Wert */
export const gruppen = (h, z) => {
  const W = X.EINHEITSWORT, felder = v => `${zahl(v)} ${W.felder}`, buendel = v => `${zahl(v)} ${W.buendel}`, gold = v => `${zahl(v)} ${W.gold}`, tueten = v => `${zahl(v)} ${W.tueten}`;
  return [
    [zeit(h.tick), zahl(punkte(h, z)), felder(h.claimed), felder(z.dug), felder(z.filled), h.prunk, Math.round(h.fame)],
    [h.waveNo, `${z.biggest} ${W.koepfe}`, `${z.near} ${W.gruppen}`, zahl(z.slain), z.bosses, h.nemeses, h.skullCount, zahl(z.caught), z.broken, z.freed],
    [buendel(z.grown), buendel(z.grownP), buendel(z.sold), buendel(z.soldP), tueten(z.smoked), tueten(z.smokedP), gold(z.export), zahl(z.bodies), `${zahl(z.dung)} ${W.saecke}`],
    [gold(z.goldIn), gold(z.mined), gold(z.tavern), zahl(z.beers), zahl(z.roasts), z.butchered, gold(z.wages), gold(z.stolen), z.forged],
    [z.born, zahl(z.levels), z.fainted, z.saved, z.lost, z.left, z.quarrels, z.falls],
  ].map((werte, i) => [X.CHRONIK[i][0], werte.map((w, k) => [X.CHRONIK[i][k + 1], w])]);
};

const KEY = 'dungeonlord-bestenliste';
export function bestenliste() { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
/** Stand eines Dungeons eintragen. Jeder Dungeon steht einmal in der Liste, mit seinem besten Wert. */
export function eintragen(lauf, h, z) {
  if (!lauf || !h || h.tick < 1200) return;
  const l = bestenliste().filter(e => e.lauf !== lauf || e.punkte > punkte(h, z)); if (l.some(e => e.lauf === lauf)) return;
  l.push({ lauf, punkte: punkte(h, z), wellen: h.waveNo, helden: z.slain, zeit: zeit(h.tick), stufe: h.difficulty, am: Date.now(), vorbei: !!h.over });
  l.sort((a, b) => b.punkte - a.punkte);
  try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 10))); } catch { /* Speicher gesperrt */ }
}
