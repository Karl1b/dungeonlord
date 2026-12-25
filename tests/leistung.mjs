// Messlauf im Headless-Browser: 300 Einheiten auf 128 x 128 Feldern. Bildrate ohne echte GPU nicht aussagekräftig.
import { start } from './hilfe.mjs';
const g = await start({ port: 8630, query: process.argv[2] ?? '' });
await g.neu(7);
console.log('Ohne Rendern:', JSON.stringify(await g.page.evaluate(() => __spiel.compare(1200)), (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
const r = await g.page.evaluate(() => __spiel.bench(12));
if (process.argv[3]) { await g.page.waitForTimeout(300); await g.page.screenshot({ path: process.argv[3] }); }
console.log(JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v), g.fehler);
await g.ende();
