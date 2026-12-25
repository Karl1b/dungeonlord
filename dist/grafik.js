// Sorgt dafür, dass immer ein Bild da ist: WebGL2 mit mehreren Anläufen, Wiederaufbau nach einem Ausfall der Grafikkarte,
// dazwischen eine einfache Notansicht auf einer 2D-Fläche. Das Spiel läuft in jedem Fall weiter.
import { Renderer } from './gfx.js';
import { UNIT_MODEL } from './modelle.js';
import { T } from './protokoll.js';
import { X } from './sprache.js';

const ARTEN = [{ powerPreference: 'high-performance' }, {}, { powerPreference: 'low-power' }, { failIfMajorPerformanceCaveat: false, desynchronized: false }];
/** Fläche hinter der Oberfläche austauschen. Eine Fläche behält ihre Art, deshalb immer eine frische. */
function flaeche() { const n = document.createElement('canvas'), alt = document.getElementById('bild'); n.id = 'bild'; alt.replaceWith(n); return n; }

/** Ein Anlauf für WebGL2. null, wenn der Browser gerade keine 3D-Grafik hergibt. */
export function anlauf() {
  let grund = '';
  for (const art of ARTEN) {
    const c = flaeche();
    c.addEventListener('webglcontextcreationerror', e => { grund = e.statusMessage || grund; });
    try {
      const gl = c.getContext('webgl2', { antialias: false, alpha: false, depth: false, ...art });
      if (gl && !gl.isContextLost()) { const G = new Renderer(c, gl); if (!gl.isContextLost()) return G; }
    } catch (e) { grund = String(e.message ?? e); }
  }
  anlauf.grund = grund;
  return null;
}

const FELD = { [T.ROCK]: [15, 14, 17], [T.EARTH]: [52, 40, 30], [T.GOLD]: [140, 104, 40], [T.GEM]: [96, 52, 140], [T.WALL]: [70, 64, 62], [T.FLOOR]: [44, 40, 38], [T.CLAIMED]: [78, 62, 58], [T.WATER]: [30, 58, 78], [T.LAVA]: [190, 74, 20], [T.HEART]: [120, 24, 22], [T.PORTAL]: [90, 40, 130], [T.STAIRS]: [150, 140, 110], [T.DOOR]: [120, 78, 40], [T.IRON]: [120, 120, 128], [T.FENCE]: [104, 70, 40], [T.PALISADE]: [110, 110, 116], [T.DOOR_SHUT]: [150, 96, 40], [T.IRON_SHUT]: [150, 150, 160] };
export const RAUMFARBE = [null, [176, 132, 46], [92, 70, 128], [98, 124, 58], [150, 74, 58], [74, 88, 150], [104, 108, 118], [160, 52, 52], [168, 92, 44], [126, 132, 146], [142, 104, 62], [186, 122, 52], [62, 150, 116], [140, 44, 66], [86, 160, 64], [128, 146, 70], [92, 74, 40]];
/** Farbe eines Feldes für Notansicht und Minimap */
export const feldfarbe = (map, room, i) => room[i] ? RAUMFARBE[room[i]] ?? FELD[T.CLAIMED] : FELD[map[i]] ?? FELD[T.ROCK];

/** Gleiche Aufrufe wie Renderer, aber mit 2D-Zeichnung aus derselben Kamera. So stimmen Klicks und Bild überein. */
class Notbild {
  constructor(S) {
    this.S = S; this.not = true; this.canvas = flaeche(); this.g = this.canvas.getContext('2d'); this.gpu = X.UI.notansicht; this.stat = { calls: 0, tris: 0, chunks: 0 }; this.grade = 0; this.diag = 0;
    this.listen = {}; this.arten = new Map(Object.entries(UNIT_MODEL).map(([k, m]) => [m, +k])); this.w = this.h = 1; this.scale = 1; this.per = 0;
    for (const f of ['setTiles', 'setTrace', 'setAmbient', 'setBlock', 'setVeins', 'setPoses', 'setSpuren', 'setBlobs', 'setHalos', 'setChunk', 'setSchilder', 'setSchwaden', 'setMale', 'setUmwelt']) this[f] = () => {};
  }
  setMap(n) { this.n = n; }
  setBars(l) { this.balken = l; }
  set(name, l) { if (this.arten.has(name) || name === 'hand') this.listen[name] = l; }
  resize(W, H) { this.canvas.width = W; this.canvas.height = H; this.w = W; this.h = H; }
  draw({ project, eye, cursor }) {
    const { g, w, h, S } = this, n = S.n, p = (x, y, z) => { const q = project(x, y, z); return q && [(q[0] + 1) * w / 2, (1 - q[1]) * h / 2]; };
    g.fillStyle = '#07060a'; g.fillRect(0, 0, w, h); if (!S.map) return;
    const R = 34, cx = Math.floor(eye[0]), cz = Math.floor(eye[2]);
    const vier = (x0, z0, x1, z1, y, f) => { const q = [p(x0, y, z0), p(x1, y, z0), p(x1, y, z1), p(x0, y, z1)]; if (q.some(v => !v) || q.every(v => v[0] < 0) || q.every(v => v[0] > w) || q.every(v => v[1] < 0) || q.every(v => v[1] > h)) return false; g.beginPath(); q.forEach((v, i) => i ? g.lineTo(...v) : g.moveTo(...v)); g.closePath(); f(); return true; };
    for (let z = Math.max(0, cz - R); z < Math.min(n, cz + R); z++) for (let x = Math.max(0, cx - R); x < Math.min(n, cx + R); x++) {
      const i = z * n + x, t = S.map[i], c = feldfarbe(S.map, S.room, i), hoch = t < T.FLOOR ? .3 : 0, k = 1 + ((x * 7 + z * 13) % 5 - 2) * .03;
      vier(x, z, x + 1.02, z + 1.02, hoch, () => { g.fillStyle = `rgb(${c.map(v => v * k | 0)})`; g.fill(); const m = S.tiles?.[i * 4 + 2]; if (m) { g.fillStyle = m === 1 ? 'rgba(255,110,40,.4)' : 'rgba(60,200,220,.4)'; g.fill(); } });
    }
    for (const [m, l] of Object.entries(this.listen)) {
      const k = this.arten.get(m); g.fillStyle = m === 'hand' ? '#8a7a80' : k === 0 ? '#c05af0' : k === 1 ? '#c8966a' : k < 16 ? '#7ad06a' : '#ff5a4a'; g.strokeStyle = '#000'; g.lineWidth = 2;
      for (let i = 0; i < (l?.length ?? 0); i += 8) { const a = p(l[i], l[i + 4] + .12, l[i + 1]), b = p(l[i], l[i + 4] + .42, l[i + 1]); if (!a || !b) continue; const r = Math.max(3, Math.hypot(a[0] - b[0], a[1] - b[1]) * .55); g.beginPath(); g.arc(a[0], a[1], r, 0, 6.283); g.fill(); g.stroke(); }
    }
    if (cursor) vier(cursor.min[0], cursor.min[2], cursor.max[0], cursor.max[2], cursor.max[1], () => { g.strokeStyle = `rgb(${cursor.col.map(v => v * 255 | 0)})`; g.lineWidth = 2; g.stroke(); });
  }
}

/** Wartezeiten zwischen den Anläufen. Chrome sperrt eine Seite nach einem Absturz der Grafikkarte bis zu zwei Minuten lang. */
const PAUSEN = [300, 1200, 2500, 5000, 8000];
/**
 * Hält das Bild am Leben. setze(G) übernimmt eine neue Fläche, melde(text, knopf) zeigt dem Spieler den Stand (null = alles gut).
 */
export function waechter(S, setze, melde) {
  let G = null, versuch = 0, uhr = 0, ausfaelle = [];
  const los = () => {
    clearTimeout(uhr);
    const neu = anlauf();
    if (neu) { versuch = 0; nimm(neu); melde(null, null, ausfaelle.length); return true; }
    if (!G?.not) nimm(new Notbild(S)); else { const c = document.getElementById('bild'); if (c !== G.canvas) c.replaceWith(G.canvas); }
    uhr = setTimeout(los, PAUSEN[Math.min(versuch++, PAUSEN.length - 1)]);
    melde(versuch, los, ausfaelle.length);
    return false;
  };
  const nimm = neu => {
    G = neu; G.grade = S.grafik ?? 2;
    if (!G.not) G.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); if (G !== neu) return;
      ausfaelle = ausfaelle.filter(t => performance.now() - t < 900000).concat(performance.now());
      nimm(new Notbild(S)); melde(0, los, ausfaelle.length); clearTimeout(uhr); uhr = setTimeout(los, PAUSEN[0]);
    });
    setze(G);
  };
  los();
  return { versuche: () => los() };
}
