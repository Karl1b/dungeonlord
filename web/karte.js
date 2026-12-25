// Minimap: dreht sich mit der Kamera, Norden steht als kleines N am Rand. Helden erscheinen nur auf eigenem Gebiet.
import { U, US, T, isHero, isThreat, isCreature, TASK } from './protokoll.js';
import { feldfarbe } from './grafik.js';
import { el } from './hud.js';
import { X } from './sprache.js';

export class Karte {
  constructor(app, ziel) {
    this.app = app; this.weit = 24; this.bild = document.createElement('canvas'); this.dreh = 0; this.x = this.z = 0;
    this.c = el('canvas', { id: 'karte', width: 208, height: 208, 'aria-label': 'Minimap' });
    this.c.onmousedown = e => { e.preventDefault(); const p = this.ort(e); if (p && !app.S.ego) app.hin(...p); };
    this.c.oncontextmenu = e => e.preventDefault();
    this.c.onwheel = e => { e.preventDefault(); this.weit = Math.max(10, Math.min(app.S.n * .75, this.weit * (e.deltaY > 0 ? 1.2 : 1 / 1.2))); };
    this.c.onmouseenter = () => app.tip(['Minimap', X.UI.minimapTipp], this.c); this.c.onmouseleave = () => app.tip(null);
    ziel.prepend(this.c);
  }
  /** Feldfarben neu malen, nur wenn sich am Bauwerk etwas geändert hat */
  male(S) {
    const n = S.n, b = this.bild, g = b.getContext('2d'); if (b.width !== n) { b.width = b.height = n; this.weit = Math.min(this.weit, n * .75); }
    const d = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const c = feldfarbe(S.map, S.room, i), hell = S.map[i] >= T.FLOOR ? 1.25 : .8; d.data[i * 4] = Math.min(255, c[0] * hell); d.data[i * 4 + 1] = Math.min(255, c[1] * hell); d.data[i * 4 + 2] = Math.min(255, c[2] * hell); d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
  }
  /** Weltort unter dem Zeiger */
  ort(e) {
    const r = this.c.getBoundingClientRect(), k = this.weit / (r.width / 2), a = e.clientX - r.left - r.width / 2, b = e.clientY - r.top - r.height / 2; if (Math.hypot(a, b) > r.width / 2) return null;
    const s = Math.sin(this.dreh), c = Math.cos(this.dreh), n = this.app.S.n; return [this.x + (a * c + b * s) * k, this.z + (-a * s + b * c) * k].map(v => Math.max(3, Math.min(n - 3, v)));
  }
  /** x, z: Mitte. dreh: Winkel, um den sich die Karte dreht */
  zeichne(S, h, x, z, dreh) {
    if (!S.map) return;
    this.x = x; this.z = z; this.dreh = dreh;
    const W = this.c.width, m = W / 2, g = this.c.getContext('2d'), k = m / this.weit; if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(m, m, m - 5, 0, 6.2832); g.fillStyle = '#08070a'; g.fill(); g.clip();
    g.translate(m, m); g.rotate(dreh); g.scale(k, k); g.translate(-x, -z); g.imageSmoothingEnabled = false; g.drawImage(this.bild, 0, 0);
    const punkt = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, 6.2832); g.fill(); }, px = 1 / k, u = S.units, puls = .5 + .5 * Math.sin(performance.now() / 180);
    // Herz, Spalt, Eingänge
    const mid = S.n / 2 + .5; punkt(mid, mid, Math.max(1.2, 5 * px), `rgb(${190 + 60 * puls | 0},40,34)`); for (const t of S.treppen ?? []) { const a = t % S.n + .5, b = (t / S.n | 0) + .5; g.fillStyle = '#f2dc9a'; g.fillRect(a - 1 * px, b - 5 * px, 2 * px, 10 * px); g.fillRect(a - 3.5 * px, b - 2.5 * px, 7 * px, 2 * px); }
    for (let i = u.length - US; i >= 0; i -= US) {
      const kind = u[i + U.kind], a = u[i + U.x], b = u[i + U.z], t = S.map[(b | 0) * S.n + (a | 0)];
      if (kind === 1) punkt(a, b, 1.5 * px, '#b98f68');
      else if (isCreature(kind)) punkt(a, b, 2.4 * px, u[i + U.task] === TASK.FAINT ? '#8a8a8a' : '#8be36f');
      else if (isHero(kind) && isThreat(kind, u[i + U.task]) && (t === T.CLAIMED || t === T.HEART || t >= T.DOOR)) punkt(a, b, (3 + puls) * px, '#ff4a34');
      else if (kind === 0) punkt(a, b, 3 * px, '#d58cff');
    }
    g.restore();
    // Blickrichtung ist immer oben, am Rand wandert das N
    g.strokeStyle = 'rgba(230,215,190,.55)'; g.lineWidth = 1.5; const w = Math.min(m * .42, 11 * k); g.strokeRect(m - w, m - w * .62, w * 2, w * 1.24);
    g.strokeStyle = '#57483d'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, m - 4, 0, 6.2832); g.stroke();
    const nx = m + Math.sin(dreh) * (m - 13), nz = m - Math.cos(dreh) * (m - 13); g.fillStyle = 'rgba(14,11,14,.8)'; g.beginPath(); g.arc(nx, nz, 8, 0, 6.2832); g.fill(); g.fillStyle = '#cdb98f'; g.font = '600 12px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, nz + .5);
  }
}
