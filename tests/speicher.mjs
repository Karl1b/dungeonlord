// Speicherverlauf im Browser bei 4x: node tests/speicher.mjs [Sekunden]
import { start } from './hilfe.mjs';
import { execSync } from 'node:child_process';
const sek = +(process.argv[2] ?? 120);
const g = await start({ port: 8640 }); const { page: p } = g;
await g.neu(7);
await g.cmd(91, 9000);
await g.cmd(2, 27, 27, 29, 29, 1); await g.cmd(2, 35, 27, 37, 30, 2); await g.cmd(2, 27, 34, 29, 37, 3); await g.cmd(2, 35, 34, 37, 37, 4);
for (const k of [2, 3, 4, 5, 6, 7]) await g.cmd(90, k, 3, 3);
await g.cmd(1, 38, 25, 50, 40, 1);
await p.keyboard.press('.'); await p.keyboard.press('.');
for (let t = 0; t <= sek; t += 20) {
  const rss = execSync('ps -eo rss,args').toString().split('\n').filter(l => /chrom|headless_shell/.test(l)).map(l => [+l.trim().split(' ')[0], (l.match(/--type=([a-z-]+)/) ?? [, 'haupt'])[1]]);
  const sum = {}; for (const [r, k] of rss) sum[k] = (sum[k] ?? 0) + Math.round(r / 1024);
  const h = await p.evaluate(() => [__spiel.hud.tick, Math.round(performance.memory.usedJSHeapSize / 1048576), __spiel.S.units.length / 16, __spiel.S.bytes]);
  console.log(`${t} s, Tick ${h[0]}, JS ${h[1]} MB, Einheiten ${h[2]}, Prozesse ${JSON.stringify(sum)}`);
  await p.waitForTimeout(20000);
}
console.log(g.fehler); await g.ende();
