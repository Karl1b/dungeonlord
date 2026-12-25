// Sucht Darstellungsfehler: dunkle Linien, die nur einen Bildpunkt breit sind, sowie ungleich hohe Pixelzeilen.
// Aufruf: node tests/streifen.mjs [Bilderordner], mit KURZ=1 nur eine Fenstergröße
import { start } from './hilfe.mjs';
const out = process.argv[2];
const g = await start({ port: 8690 }); const { page: p } = g;
let bad = 0;
const ok = (c, t) => { console.log((c ? 'ok      ' : 'FEHLER  ') + t); if (!c) bad++; };
await g.neu(7);
await g.cmd(91, 9000); await g.cmd(90, 1, 10, 1);
await g.cmd(2, 27, 27, 29, 29, 1); await g.cmd(2, 27, 34, 29, 37, 3); await g.cmd(1, 38, 32, 44, 32, 1); await g.cmd(1, 32, 38, 32, 44, 1);
await p.keyboard.press('.'); await p.keyboard.press('.'); await p.waitForTimeout(9000); await p.keyboard.press('Space');
/** Bild in interner Auflösung lesen, während die Szene steht, und verdächtige Zeilen zählen */
const pruefe = () => p.evaluate(() => new Promise(done => requestAnimationFrame(() => {
  const { G } = __spiel, gl = G.gl, W = G.canvas.width, H = G.canvas.height, s = G.scale;
  __spiel.redraw();
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const lum = (x, y) => { const i = ((H - 1 - y) * W + x) * 4; return px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; };
  let block = 0;
  // Jeder interne Bildpunkt muss genau s x s Gerätepixel groß sein
  for (let y = 0; y + s <= H; y += s * 7) for (let x = 0; x + s <= W; x += s * 7) for (let k = 1; k < s; k++) if (Math.abs(lum(x, y) - lum(x + k, y)) > .5 || Math.abs(lum(x, y) - lum(x, y + k)) > .5) block++;
  const w = Math.floor(W / s), h = Math.floor(H / s), L = (x, y) => lum(x * s, y * s);
  // Zeilen, die auf mehr als einem Viertel der Breite deutlich dunkler sind als die Zeilen darüber und darunter
  const rows = [];
  for (let y = 2; y < h - 2; y++) { let n = 0; for (let x = 0; x < w; x++) { const a = L(x, y - 2), b = L(x, y + 2), c = L(x, y); if (c < a * .5 && c < b * .5 && Math.min(a, b) > 24) n++; } if (n > w * .25) rows.push(y); }
  let black = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (L(x, y) < 1.5) black++;
  // Muster parallel zu den Bildzeilen: Streuung der Zeilenmittel gegen die der Spaltenmittel, ohne grobe Verläufe
  const mittel = (n, m, f) => { const v = []; for (let a = 0; a < n; a++) { let t = 0; for (let b = 0; b < m; b++) t += f(a, b); v.push(t / m); } return v; };
  const rau = v => { let t = 0, n = 0; for (let i = 4; i < v.length - 4; i++) { let m = 0; for (let k = -4; k <= 4; k++) m += v[i + k]; t += (v[i] - m / 9) ** 2; n++; } return Math.sqrt(t / n); };
  const linien = rau(mittel(h, w, (a, b) => L(b, a))) / rau(mittel(w, h, (a, b) => L(a, b)));
  done({ linien, block, rows, black: black / (w * h / 4), s, w, h });
})));
// Reiner Fels: ohne Räume darf keine Richtung hervortreten
await p.setViewportSize({ width: 1680, height: 917 });
for (const yaw of [0, .6]) {
  await p.evaluate(yaw => {
    // Mitte der ersten Fläche aus reiner Erde
    const { map, n } = __spiel.S; let ort = [32, 32];
    such: for (let z = 6; z < n - 6; z++) for (let x = 8; x < n - 8; x++) { let frei = true; for (let b = -4; b <= 4 && frei; b++) for (let a = -6; a <= 6; a++) if (map[(z + b) * n + x + a] !== 1) { frei = false; break; } if (frei) { ort = [x + .5, z + .5]; break such; } }
    Object.assign(__spiel.cam, { x: ort[0], z: ort[1], d: 5, yaw });
  }, yaw); await p.waitForTimeout(400);
  const r = await pruefe(); ok(r.linien < 1.5 && !r.block, `Fels, Drehung ${yaw}: Zeilen gegen Spalten ${r.linien.toFixed(2)}`);
  if (out) await p.screenshot({ path: `${out}/fels_${yaw}.png` });
}
await p.evaluate(() => { __spiel.cam.yaw = 0; });
const groessen = process.env.KURZ ? [[1680, 917]] : [[840, 917], [1280, 720], [1366, 768], [1680, 917], [1917, 1003]];
for (const [vw, vh] of groessen) {
  await p.setViewportSize({ width: vw, height: vh }); await p.waitForTimeout(500);
  for (const d of [8, 14, 20, 33]) {
    await p.evaluate(d => Object.assign(__spiel.cam, { x: 34, z: 34, d }), d); await p.waitForTimeout(250);
    const r = await pruefe();
    ok(!r.block && !r.rows.length, `${vw} x ${vh}, Abstand ${d}: ${r.w} x ${r.h} mal ${r.s}, Streifen ${r.rows.length}, verzerrte Pixel ${r.block}`);
  }
  await p.keyboard.press('v'); await p.waitForTimeout(1300);
  for (const [y, t] of [[Math.PI, .2], [0, 0], [1.4, -.3], [-2, .4]]) {
    await p.evaluate(a => { [__spiel.look.yaw, __spiel.look.pitch] = a; }, [y, t]); await p.waitForTimeout(250);
    const r = await pruefe();
    ok(!r.block && !r.rows.length && r.black < .02, `${vw} x ${vh}, Ego ${y.toFixed(1)}: Streifen ${r.rows.length}, verzerrte Pixel ${r.block}, Zeilen gegen Spalten ${r.linien.toFixed(2)}, reines Schwarz ${(r.black * 100).toFixed(1)} %`);
    if (out && vw === 840) await p.screenshot({ path: `${out}/streifen_${y.toFixed(1)}.png` });
  }
  await p.keyboard.press('v'); await p.waitForTimeout(1300);
}
ok(g.fehler.length === 0, 'Keine Fehler in der Konsole ' + g.fehler.join(' | '));
await g.ende(); process.exit(bad ? 1 : 0);
