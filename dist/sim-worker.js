// Feste Simulation mit 20 Ticks/s. Der Haupt-Thread bekommt nur Kopien und wartet nie.
const TICK = 50, STACK = 1 << 20;
let x, mem, par = 0, threads = 1, queue = [], next = 0, speed = 0, lost = 0, loaded = 0, probe = 0, spot = 0, parked = null;

async function load(url, imports = {}) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const bin = await r.arrayBuffer();
  loaded += bin.byteLength;
  const module = await WebAssembly.compile(bin);
  return { module, inst: await WebAssembly.instantiate(module, imports) };
}

async function startThreads(n) {
  const memory = new WebAssembly.Memory({ initial: 512, maximum: 4096, shared: true });
  const { module, inst } = await load('sim-threads.wasm', { env: { memory } });
  x = inst.exports; mem = memory;
  const ready = [];
  // Speicher vorab holen, damit während des Starts kein Thread wächst
  for (let i = 0; i < n; i++) {
    const stack = x.thread_alloc(STACK), tls = x.thread_alloc(x.__tls_size.value + 64);
    ready.push([new Worker('pool-worker.js'), { module, memory, stack, tls }]);
  }
  x.pool_init(n);
  await Promise.all(ready.map(([w, msg]) => new Promise((ok, no) => {
    w.onmessage = ok;
    w.onerror = e => no(new Error('Pool-Worker: ' + e.message));
    w.postMessage(msg);
  })));
  par = 1; threads = n;
}

const copy = (T, name) => new T(mem.buffer, x[name + '_ptr'](), x[name + '_len']()).slice();

function snapshot(ms, boot) {
  x.publish();
  const m = {
    type: 'snap', ms, step: speed ? TICK / speed : 0, bytes: mem.buffer.byteLength, lost,
    units: copy(Float32Array, 'units'), shots: copy(Float32Array, 'shots'), corpses: copy(Float32Array, 'corpses'),
    events: copy(Float32Array, 'events'), hud: copy(Float32Array, 'hud'), items: copy(Float32Array, 'items'), drops: copy(Float32Array, 'drops'), hand: copy(Float32Array, 'hand'), folge: x.hand_verdict(probe), rumours: copy(Float32Array, 'rumours'), tiles: copy(Uint8Array, 'tiles'), room: [probe, x.room_info(probe), x.ceiling(probe), x.room_doors(probe)], hall: [x.ceiling(spot), x.ceiling_height(spot)],
  };
  if (boot) { m.n = x.map_size(); m.bild = boot === 'bild'; x.tell_moves(); m.moves = copy(Float32Array, 'moves'); }
  if (x.take_objs() || boot) {
    m.objs = { map: copy(Uint8Array, 'map'), room: copy(Uint8Array, 'room'), store: copy(Uint16Array, 'store'), loose: copy(Uint16Array, 'loose'), trap: copy(Uint8Array, 'trap'), trapT: copy(Uint16Array, 'trap_t'), jar: copy(Uint8Array, 'jar'), names: copy(Uint16Array, 'names'), bar: copy(Uint8Array, 'bar'), skulls: copy(Uint16Array, 'skulls'), lamps: copy(Float32Array, 'lamps') };
  }
  if (x.take_veins() || boot) m.veins = copy(Float32Array, 'veins');
  if (x.take_trace() || boot) m.trace = copy(Uint8Array, 'trace');
  if (x.take_glim() || m.objs) m.glim = copy(Uint8Array, 'glim');
  if (x.take_high() || boot) m.high = copy(Uint8Array, 'high');
  const lit = x.block_count();
  if (lit) {
    const k = x.block_cells() ** 2, cut = (ptr, len) => new Uint8Array(mem.buffer, ptr, len).slice();
    m.ambient = copy(Uint8Array, 'amb');
    m.blocks = [];
    for (let i = 0; i < lit; i++) m.blocks.push({ chunk: x.block_chunk(i), rgba: cut(x.block_rgba(i), k * 4), dir: cut(x.block_dir(i), k * 2) });
  }
  const count = x.mesh_count();
  if (count) {
    m.meshes = [];
    for (let i = 0; i < count; i++) m.meshes.push({ chunk: x.mesh_chunk(i), verts: new Float32Array(mem.buffer, x.mesh_ptr(i), x.mesh_len(i)).slice() });
  }
  const buffers = [m.units, m.shots, m.corpses, m.events, m.hud, m.items, m.drops, m.hand, m.rumours, m.tiles, ...Object.values(m.objs ?? {}), ...(m.meshes ?? []).map(k => k.verts), ...(m.blocks ?? []).flatMap(b => [b.rgba, b.dir]), ...(m.ambient ? [m.ambient] : []), ...(m.veins ? [m.veins] : []), ...(m.high ? [m.high] : []), ...(m.trace ? [m.trace] : []), ...(m.glim ? [m.glim] : [])];
  postMessage(m, buffers.map(b => b.buffer));
}

function flush() {
  const n = queue.length;
  for (const c of queue.splice(0)) x.cmd(...c, 0, 0, 0, 0, 0);
  return n;
}

function loop() {
  const now = performance.now(), step = TICK / (speed || 1);
  if (speed && now >= next) {
    if (now - next > 250) { lost += Math.floor((now - next) / step); next = now; }
    next += step;
    flush();
    const t = performance.now();
    x.tick(par);
    snapshot(performance.now() - t);
  } else if (!speed) {
    // In der Pause wirken Befehle sofort, die Zeit steht
    if (queue.length) {
      flush();
      x.settle(par);
      snapshot(0);
    }
    next = now + TICK;
  }
  setTimeout(loop, Math.max(0, Math.min(TICK, next - performance.now())));
}

function restore(data) {
  new Uint8Array(mem.buffer, x.load_buffer(data.length), data.length).set(data);
  return x.load(par);
}
function saveBytes() { x.save(); return copy(Uint8Array, 'io'); }

const hex = v => BigInt.asUintN(64, v).toString(16).padStart(16, '0');
const actions = {
  cmd: d => queue.push(d.c),
  // Nach einer Zeitlupe nicht noch den langen Tick abwarten
  speed: d => { const now = performance.now(); if (!speed) next = now; speed = d.v; if (speed) next = Math.min(next, now + TICK / speed); },
  // In der Pause gleich antworten, sonst bleibt der Hinweis am Zeiger stehen
  probe: d => { probe = d.t; if (!speed) queue.push([0]); },
  about: d => { x.tell_about(d.id); postMessage({ type: 'about', id: d.id, data: copy(Float32Array, 'about'), items: copy(Float32Array, 'crew') }); },
  stats: () => { x.tell_stats(); postMessage({ type: 'stats', data: copy(Uint32Array, 'stats') }); },
  // Grafikfläche neu aufgebaut: alles Sichtbare noch einmal schicken
  repaint: () => { x.repaint(par); snapshot(0, 'bild'); },
  crew: d => { x.crew_gear(); postMessage({ type: 'crew', items: copy(Float32Array, 'crew') }); },
  spot: d => { spot = d.t; },
  save: d => { const data = saveBytes(); postMessage({ ...d, type: 'saved', data }, [data.buffer]); },
  load: d => { const ok = restore(d.data); if (ok) { queue = []; snapshot(0, true); } postMessage({ type: 'loaded', ok: !!ok, tag: d.tag }); },
  fresh: d => { queue = []; x.boot(d.seed, d.n, par); snapshot(0, true); },
  // Messlauf auf eigener Karte, danach zurück zum Spielstand
  bench: d => {
    if (d.on) { parked = saveBytes(); x.bench_boot(par); snapshot(0, true); }
    else if (parked) { restore(parked); parked = null; queue = []; snapshot(0, true); }
    lost = 0;
  },
  // Vergleich ohne Rendern: gleicher Ablauf mit und ohne Pool, Zeiten je Tick
  compare: d => {
    const old = saveBytes(), r = {};
    for (const [name, p] of [['one', 0], ['pool', par], ['one2', 0], ['pool2', par]]) {
      x.bench_boot(p);
      for (let i = 0; i < 40; i++) x.tick(p);
      const t = [];
      for (let i = 0; i < d.ticks; i++) { const a = performance.now(); x.tick(p); t.push(performance.now() - a); }
      t.sort((a, b) => a - b);
      r[name] = { avg: t.reduce((a, b) => a + b) / t.length, p95: t[t.length * .95 | 0], max: t[t.length - 1], stuck: 0 };
    }
    restore(old); snapshot(0, true);
    postMessage({ type: 'hash', ...r });
  },
  hash: async d => {
    const basis = (await load('sim-basis.wasm')).inst.exports;
    postMessage({ type: 'hash', basis: hex(basis.selftest(d.ticks, 0)), one: hex(x.selftest(d.ticks, 0)), many: hex(x.selftest(d.ticks, par)) });
  },
  init: async d => {
    let reason = d.reason;
    if (!reason) {
      try { await startThreads(d.threads); } catch (e) { reason = e.message; }
    }
    if (reason) {
      x = (await load('sim-basis.wasm')).inst.exports; mem = x.memory; par = 0; threads = 1;
    }
    postMessage({ type: 'ready', threads, par, reason, loaded });
    x.boot(d.seed, d.n, par);
    snapshot(0, true);
    loop();
  },
};
onmessage = async ({ data }) => {
  try { await actions[data.type](data); } catch (e) { postMessage({ type: 'error', text: String(e?.stack ?? e) }); }
};
