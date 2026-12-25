// Rechnet die Geräusche neben dem Spiel her. Eine Nachricht mit Namen zieht dieses Geräusch vor.
import { KLANG, BETT, rechne, rechneBett, fassungen } from './klang.js';
// Erst je eine Fassung von allem, dann die Umgebung, dann die übrigen Fassungen
const offen = Object.keys(KLANG).map(n => [n, 0]), rest = Object.keys(KLANG).flatMap(n => Array.from({ length: fassungen(n) - 1 }, (_, i) => [n, i + 1]));
offen.push(...Object.keys(BETT).map(n => [n, -1]), ...rest);
onmessage = ({ data }) => { const i = offen.findIndex(([n, nr]) => n === data && nr === 0); if (i > 0) offen.unshift(...offen.splice(i, 1)); };
const weiter = () => {
  const [name, nr] = offen.shift(), { sr, kanal } = nr < 0 ? rechneBett(name) : rechne(name, nr);
  postMessage({ name, nr, sr, kanal }, kanal.map(b => b.buffer));
  if (offen.length) setTimeout(weiter); else close();
};
weiter();
