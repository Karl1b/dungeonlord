// Sprache der Oberfläche. X zeigt immer auf die Texte der gewählten Sprache, auch nach dem Umschalten.
import * as de from './texte.js';
import * as en from './texte_en.js';
import { settings } from './speicher.js';

const TEXTE = { de, en };
export const SPRACHEN = { de: 'Deutsch', en: 'English' };
export let X;
export function sprich(s) {
  settings.sprache = TEXTE[s] ? s : 'de';
  X = TEXTE[settings.sprache];
  document.documentElement.lang = settings.sprache;
}
sprich(settings.sprache);
