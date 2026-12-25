//! Schnittstelle zum Sim-Worker. Alle Zugriffe laufen über einen einzigen Aufrufer.
pub mod adern;
pub mod ai;
pub mod arten;
pub mod finale;
pub mod gemuet;
pub mod hand;
pub mod beute;
pub mod defs;
pub mod element;
pub mod erzaehler;
pub mod fallen;
pub mod halle;
pub mod kampf;
pub mod kneipe;
pub mod kompost;
pub mod kraut;
pub mod licht;
pub mod mesh;
pub mod nav;
pub mod ohnmacht;
pub mod par;
pub mod save;
pub mod trupp;
pub mod ritual;
pub mod wirtschaft;
pub mod vorsicht;
pub mod world;

use defs::*;
use std::cell::UnsafeCell;
use world::*;

pub const UNIT_STRIDE: usize = 28;
pub const SHOT_STRIDE: usize = 5;
pub const EVENT_STRIDE: usize = 4;

#[derive(Default)]
struct Out {
    units: Vec<f32>,
    shots: Vec<f32>,
    corpses: Vec<f32>,
    events: Vec<f32>,
    lamps: Vec<f32>,
    hand: Vec<f32>,
    about: Vec<f32>,
    stats: Vec<u32>,
    items: Vec<f32>,
    crew: Vec<f32>,
    drops: Vec<f32>,
    rumours: Vec<f32>,
    hud: Vec<f32>,
    moves: Vec<f32>,
    io: Vec<u8>,
}
struct Global(UnsafeCell<Option<(World, Out)>>);
// Zugriff nur aus dem Sim-Worker; Pool-Threads erhalten ausschließlich Rust-Referenzen.
unsafe impl Sync for Global {}
static WORLD: Global = Global(UnsafeCell::new(None));

fn g() -> &'static mut (World, Out) {
    unsafe { (*WORLD.0.get()).as_mut().expect("boot fehlt") }
}
fn w() -> &'static mut World {
    &mut g().0
}

#[no_mangle]
pub extern "C" fn boot(seed: u32, n: u32, par: u32) {
    let n = if matches!(n, 64 | 96 | 128) { n } else { 64 };
    unsafe { *WORLD.0.get() = Some((World::new(seed, n as usize, par != 0), Out::default())) }
    w().show(par != 0)
}
#[no_mangle]
pub extern "C" fn tick(par: u32) {
    w().step(par != 0)
}
#[no_mangle]
pub extern "C" fn cmd(op: u32, a: i32, b: i32, c: i32, d: i32, e: i32) -> u32 {
    w().cmd(op, a, b, c, d, e)
}
/// In der Pause: Änderungen sofort sichtbar machen, ohne die Zeit weiterlaufen zu lassen.
#[no_mangle]
pub extern "C" fn settle(par: u32) {
    w().meshes.clear();
    w().blocks.clear();
    w().refresh(par != 0);
    w().draw(par != 0)
}

/// 25 Werte je Gegenstand, Gegenstück: readItem in web/protokoll.js
fn push_item(o: &mut Vec<f32>, i: &Item, owner: u8) {
    o.extend([i.id as f32, i.slot as f32, i.tier as f32, i.might(), i.price() as f32, i.worn as u8 as f32, i.rarity as f32, i.name as f32, i.score(), owner as f32, i.at as f32]);
    (0..6).for_each(|k| o.extend([i.affix[k] as f32, i.amount(k)]));
    o.extend([i.elem as f32, i.spark()]);
}
/// Ausrüstung aller Kreaturen, nur auf Anfrage
#[no_mangle]
pub extern "C" fn crew_gear() {
    let (w, o) = g();
    o.crew.clear();
    w.units.iter().for_each(|u| u.gear.iter().for_each(|i| push_item(&mut o.crew, i, u.kind)));
}

/// Alles über eine Einheit, Gegenstück: readAbout in web/protokoll.js. Ihre Ausrüstung landet im Puffer `crew`.
#[no_mangle]
pub extern "C" fn tell_about(id: u32) {
    let (w, o) = g();
    o.about.clear();
    o.crew.clear();
    let Some(u) = w.units.iter().find(|u| u.id == id) else { return };
    let bed = if u.bed > 0 { w.names[u.bed as usize] as f32 + 1.0 } else { 0.0 };
    o.about.extend([u.id as f32, u.kind as f32, u.level as f32, u.hp.max(0.0), u.max_hp(), u.exp / exp_need(u.level), u.nature.0 as f32, u.nature.1 as f32, u.want as f32, u.want_t as f32 * 2.0, u.spite, u.kills as f32,
        u.owed as f32, (def(u.kind).wage * (3 + u.level as u32) / 4) as f32, u.purse as f32, (w.tick - u.since.min(w.tick)) as f32, raise_cost(u) as f32, bed, def(u.kind).dmg * level_factor(u.level) * (1.0 + u.perk.dmg), u.perk.armor,
        u.weapon().0 as f32, u.weapon().1, u.weak(1), u.weak(2), u.weak(3), u.high as f32 / 20.0, u.cold as f32 / 20.0, u.habit, u.ward_trap, u.mellow as f32 / 20.0]);
    let mut ties: Vec<&Bond> = u.bonds.iter().filter(|b| b.v.abs() >= 12).collect();
    ties.sort_by_key(|b| -b.v.abs());
    for b in ties.into_iter().take(8) {
        if let Some(k) = w.units.iter().find(|k| k.id == b.id) {
            o.about.extend([b.id as f32, k.kind as f32, b.v as f32]);
        }
    }
    u.gear.iter().for_each(|i| push_item(&mut o.crew, i, u.kind));
}

/// Reichweite (Faktor), Kosinus des halben Winkels und Merkmale je Bewegung, danach die Grundreichweite je Art. Für die Schlagbögen.
#[no_mangle]
pub extern "C" fn tell_moves() {
    let o = &mut g().1;
    o.moves.clear();
    kampf::MOVES.iter().for_each(|m| o.moves.extend([m.reach, m.arc, m.flags as f32]));
    (0..=LAST_HERO).for_each(|k| o.moves.push(Unit { kind: k, ..Default::default() }.reach()));
}

/// Alles Sichtbare neu aufbauen, nach einem Ausfall der Grafik
#[no_mangle]
pub extern "C" fn repaint(par: u32) {
    let w = w();
    w.show(par != 0);
    w.objs = true;
}

/// Statistik zusammentragen, Reihenfolge siehe Stats
#[no_mangle]
pub extern "C" fn tell_stats() {
    let (w, o) = g();
    o.stats = w.stats.list();
}

/// Was geschähe, wenn die Hand hier etwas ablegt? Nummern wie V_ in hand.rs
#[no_mangle]
pub extern "C" fn hand_verdict(t: u32) -> u32 {
    w().verdict(t as usize) as u32
}

/// Schreibt alles, was die Anzeige braucht, in flache Puffer.
#[no_mangle]
pub extern "C" fn publish() {
    let (w, o) = g();
    let lost = w.overlay();
    o.units.clear();
    for u in &w.units {
        let state = if u.kind == LORD { w.lord.state } else { u.task };
        o.units.extend([
            u.id as f32, u.kind as f32, u.x, u.z, u.dx, u.dz, (u.hp / u.max_hp()).max(0.0), u.anim as f32,
            u.level as f32, u.flash as f32, state as f32, u.held as u8 as f32, u.hunger, u.tired, u.mood, u.carry as f32,
            u.act as f32 + if u.act > 0 { u.mv as f32 * 100.0 } else { 0.0 }, u.stage(), u.stam / u.max_stam(),
            // Anzahl der Stücke, Schild als Hunderter
            u.gear.len() as f32 + if u.perk.shield > 0.0 { 100.0 * u.perk.shield.ceil() } else { 0.0 },
            // Last in den Händen: 1 + Art, dazu Güteklasse als Zehner
            u.pack.first().map_or(0.0, |d| 1.0 + d.kind as f32 + if d.kind == G_ITEM { d.item.rarity as f32 * 10.0 } else if matches!(d.kind, G_WET | G_KRAUT) { d.item.tier as f32 * 10.0 } else { 0.0 }), u.purse as f32,
            // Freigaben und Zustand: ab 32 Furcht, Segen, Fluch, Blutrausch
            (u.usage & 31) as f32 + 32.0 * ((u.fear > 0) as u8 + 2 * (u.bless > 0) as u8 + 4 * (u.hex > 0) as u8 + 8 * (u.fury > 0) as u8) as f32,
            // Aufladung 0 bis 1, rasend +2
            if u.kind == LORD && u.attacking() { u.act_n as f32 / kampf::CHARGE as f32 } else { 0.0 } + if u.rush & 2 != 0 { 2.0 } else { 0.0 },
            // Wesen, Wunsch, Trotz, Merkmale: 1 Anführer, 2 Eifer
            u.nature.0 as f32 + 16.0 * u.nature.1 as f32, u.want as f32, u.spite, (w.leads(u.id) && u.threat()) as u8 as f32 + 2.0 * (u.zeal > 0) as u8 as f32 + 4.0 * (u.irk > 0) as u8 as f32
                // ab 8: Element der Waffe, brennt, friert, unter Strom, geschleudert, Bestellung, voller Krug, stark geladen
                + 8.0 * u.weapon().0 as f32 + 32.0 * (u.burn > 0) as u8 as f32 + 64.0 * (u.chill > 0) as u8 as f32 + 128.0 * (u.shock > 0) as u8 as f32 + 256.0 * (u.fling > 0) as u8 as f32
                + 512.0 * u.order as f32 + 2048.0 * u.mug as f32 + 8192.0 * (u.weapon().1 > 0.5) as u8 as f32
                // im Rausch, auf Entzug
                + 16384.0 * (u.high > 0) as u8 as f32 + 32768.0 * u.craving() as u8 as f32
                // Elite, unter dem Schutz des gesegneten Bodens
                + 65536.0 * (u.rank == erzaehler::ELITE) as u8 as f32 + 131072.0 * (u.sacred && u.threat()) as u8 as f32
                // benommen, Premiumkraut in Bestellung oder Hand
                + 262144.0 * (u.daze > 0) as u8 as f32 + 524288.0 * u.fine as u8 as f32,
        ]);
    }
    o.hand.clear();
    w.hand.iter().for_each(|h| o.hand.extend([h.unit as f32, 0.0, h.drop.kind as f32, h.drop.n as f32, h.drop.item.slot as f32, h.drop.item.tier as f32, h.drop.item.rarity as f32, h.drop.item.name as f32]));
    o.shots.clear();
    w.shots.iter().for_each(|s| o.shots.extend([s.x, s.z, s.dx, s.dz, s.kind as f32]));
    o.corpses.clear();
    w.corpses.iter().for_each(|c| o.corpses.extend([c.x, c.z, c.age as f32, c.kind as f32]));
    o.lamps.clear();
    w.lamps.iter().for_each(|l| o.lamps.extend([l.x, l.y, l.z, l.dx, l.dz, l.kind as f32]));
    o.items.clear();
    w.stash.iter().for_each(|i| push_item(&mut o.items, i, 0));
    o.drops.clear();
    w.drops.iter().for_each(|d| o.drops.extend([d.x, d.z, d.item.slot as f32, d.item.tier as f32, d.item.rarity as f32, d.kind as f32]));
    o.rumours.clear();
    w.rumours.iter().for_each(|r| o.rumours.extend([r.why as f32, r.delta, w.tick as f32 - r.tick as f32]));
    o.events.clear();
    w.events.iter().for_each(|e| o.events.extend([e.code as f32, e.x, e.z, e.a]));
    w.events.clear();
    let count = |f: &dyn Fn(&Unit) -> bool| w.units.iter().filter(|u| f(u)).count() as f32;
    let l = &w.units[0];
    let food: u32 = (0..w.map.len()).filter(|&t| w.room[t] == R_FARM).map(|t| w.store[t] as u32).sum();
    let step = RESEARCH.get(w.research as usize).copied().unwrap_or(0);
    let crew = count(&|u| creature(u.kind));
    let mood: f32 = w.units.iter().filter(|u| creature(u.kind)).map(|u| u.mood).sum();
    let owed: u32 = w.units.iter().map(|u| u.owed as u32).sum();
    // Reihenfolge wie HUD in web/protokoll.js
    o.hud.clear();
    o.hud.extend([
        w.tick as f32, w.gold() as f32, w.gold_cap as f32, w.heart_hp, w.heart_max(),
        count(&|u| u.kind == WORKER), crew, count(&|u| u.threat()), w.wave_no as f32, w.wave_in as f32,
        w.over as u8 as f32, w.lord.state as f32, l.hp.max(0.0), l.max_hp(), w.lord.mana,
        l.level as f32, l.exp / exp_need(l.level), w.lord.wait as f32, w.worker_cost() as f32, w.payday as f32,
        food as f32, step as f32, (w.research_pts / RESEARCH_COST).min(1.0), w.research as f32, w.stats.slain as f32,
        w.stats.mined as f32, w.stats.dug as f32, w.stats.filled as f32, w.stats.lost as f32, w.stats.left as f32,
        if crew > 0.0 { mood / crew } else { 0.0 }, w.claimed as f32, owed as f32, w.wave_at as f32, w.alarm as f32, w.stuck as f32,
        w.room_tiles[R_LAIR as usize] as f32, w.portal as f32,
        w.fame, w.difficulty as f32, w.adaptive as u8 as f32, w.adapt, w.strength(), w.room_tiles[R_PRISON as usize] as f32 / 2.0,
        w.stats.caught as f32, w.stats.freed as f32, w.stats.stolen as f32, w.gear(0),
        w.parts, w.parts_cap(), w.lord.fire as f32, w.lord.heal as f32, w.lord.wave as f32,
        w.trophies as f32, w.nemeses as f32, w.nemesis as f32, lost as f32, w.rooms.iter().filter(|r| r.eff >= 1.05).count() as f32,
        l.stam, l.max_stam(), w.lord.flask as f32,
        w.stock.meals as f32, w.stock.shrooms as f32, w.stock.meat as f32, w.forge, w.forge_tier as f32, w.forge_slot as f32, w.forge_off as u8 as f32, w.stock.rack_free as f32, w.room_tiles[R_ARMORY as usize] as f32 * 4.0,
        w.grudges.len() as f32,
        if w.danger { 2.0 } else { (w.close <= HEART_CALL) as u8 as f32 }, w.banner as f32,
        w.close.min(999) as f32, w.finale.killer as f32, w.finale.victim as f32, w.finale.style as f32, if w.finale.n > 0 { w.finale.t as f32 / w.finale.n as f32 } else { -1.0 }, w.feed as u8 as f32, w.skulls.len() as f32, w.room_tiles[R_TAVERN as usize] as f32, l.perk.load, l.perk.limit(), w.bands.len() as f32, w.stats.tavern as f32, (0..w.trap.len()).filter(|&t| w.trap[t] > 0 && w.trap_t[t] == WRECK).count() as f32,
        w.stats.export as f32, w.stock.dry as f32, w.stock.jars as f32, w.to_bar as u8 as f32, w.stock.stuck as u8 as f32, count(&|u| u.kind == WORKER && !u.held && matches!(u.task, ai::T_IDLE | ai::T_WANDER)),
        w.bands.iter().filter(|b| b.gather == 0).map(|b| b.rear.len()).sum::<usize>() as f32, count(&|u| u.fainted()),
    ]);
}

/// Zuschlag der Türen eines Raums in Prozent, dazu 100 je offenem Zugang
#[no_mangle]
pub extern "C" fn room_doors(t: u32) -> u32 {
    let w = w();
    w.room_id.get(t as usize).and_then(|&r| w.rooms.get(r as usize)).map_or(0, |r| (r.shut * 100.0).round() as u32 + 100 * r.open)
}

/// Rauminfo unter einem Feld: Wirkungsgrad in Prozent * 1000 + Felder, 0 ohne Raum.
#[no_mangle]
pub extern "C" fn room_info(t: u32) -> u32 {
    let w = w();
    w.room_id.get(t as usize).and_then(|&r| w.rooms.get(r as usize)).map_or(0, |r| (r.eff * 100.0) as u32 * 10000 + r.tiles)
}

/// 1, wenn das Adernetz neu gebaut wurde.
#[no_mangle]
pub extern "C" fn take_veins() -> u32 {
    std::mem::take(&mut w().veins_new) as u32
}
/// 1, wenn sich der Reiz in den Adern geändert hat.
#[no_mangle]
pub extern "C" fn take_trace() -> u32 {
    std::mem::take(&mut w().trace_new) as u32
}
/// 1, wenn Fackeln heller oder dunkler wurden.
#[no_mangle]
pub extern "C" fn take_glim() -> u32 {
    std::mem::take(&mut w().glim_new) as u32
}
/// 1, wenn sich Deckenhöhen geändert haben.
#[no_mangle]
pub extern "C" fn take_high() -> u32 {
    std::mem::take(&mut w().high_new) as u32
}
/// Bauart der Decke über einem Feld, siehe halle.rs
#[no_mangle]
pub extern "C" fn ceiling(t: u32) -> u32 {
    w().tops.get(t as usize).map_or(0, |p| p.look as u32)
}

/// Deckenhöhe über einem Feld in Hundertsteln, für den Nachhall
#[no_mangle]
pub extern "C" fn ceiling_height(t: u32) -> u32 {
    w().tops.get(t as usize).map_or(115, |p| (p.h[4] * 100.0) as u32)
}

macro_rules! buffers { ($($ptr:ident $len:ident $t:ty, $e:expr;)*) => { $(
    #[no_mangle] pub extern "C" fn $ptr() -> *const $t { let g = g(); let f: fn(&'static mut (World, Out)) -> &'static [$t] = $e; f(g).as_ptr() }
    #[no_mangle] pub extern "C" fn $len() -> u32 { let g = g(); let f: fn(&'static mut (World, Out)) -> &'static [$t] = $e; f(g).len() as u32 }
)* } }
buffers! {
    units_ptr units_len f32, |g| &g.1.units;
    shots_ptr shots_len f32, |g| &g.1.shots;
    corpses_ptr corpses_len f32, |g| &g.1.corpses;
    events_ptr events_len f32, |g| &g.1.events;
    items_ptr items_len f32, |g| &g.1.items;
    crew_ptr crew_len f32, |g| &g.1.crew;
    hand_ptr hand_len f32, |g| &g.1.hand;
    about_ptr about_len f32, |g| &g.1.about;
    high_ptr high_len u8, |g| &g.0.high;
    drops_ptr drops_len f32, |g| &g.1.drops;
    rumours_ptr rumours_len f32, |g| &g.1.rumours;
    hud_ptr hud_len f32, |g| &g.1.hud;
    tiles_ptr tiles_len u8, |g| &g.0.tiles_out;
    map_ptr map_len u8, |g| &g.0.map;
    room_ptr room_len u8, |g| &g.0.room;
    store_ptr store_len u16, |g| &g.0.store;
    loose_ptr loose_len u16, |g| &g.0.loose;
    jar_ptr jar_len u8, |g| &g.0.jar;
    names_ptr names_len u16, |g| &g.0.names;
    bar_ptr bar_len u8, |g| &g.0.bar;
    skulls_ptr skulls_len u16, |g| &g.0.skulls;
    stats_ptr stats_len u32, |g| &g.1.stats;
    trap_ptr trap_len u8, |g| &g.0.trap;
    trap_t_ptr trap_t_len u16, |g| &g.0.trap_t;
    veins_ptr veins_len f32, |g| &g.0.veins.verts;
    trace_ptr trace_len u8, |g| &g.0.trace;
    glim_ptr glim_len u8, |g| &g.0.glim;
    lamps_ptr lamps_len f32, |g| &g.1.lamps;
    amb_ptr amb_len u8, |g| &g.0.amb_out;
    moves_ptr moves_len f32, |g| &g.1.moves;
    io_ptr io_len u8, |g| &g.1.io;
}

#[no_mangle]
pub extern "C" fn map_size() -> u32 {
    w().n as u32
}
/// 1, wenn sich Räume, Lager oder Gegenstände seit dem letzten Aufruf geändert haben.
#[no_mangle]
pub extern "C" fn take_objs() -> u32 {
    std::mem::take(&mut w().objs) as u32
}
#[no_mangle]
pub extern "C" fn mesh_count() -> u32 {
    w().meshes.len() as u32
}
#[no_mangle]
pub extern "C" fn mesh_chunk(i: u32) -> u32 {
    w().meshes[i as usize].chunk
}
#[no_mangle]
pub extern "C" fn mesh_ptr(i: u32) -> *const f32 {
    w().meshes[i as usize].verts.as_ptr()
}
#[no_mangle]
pub extern "C" fn mesh_len(i: u32) -> u32 {
    w().meshes[i as usize].verts.len() as u32
}

// Lichtkarte: geänderte Blöcke, ein Block je Chunk
#[no_mangle]
pub extern "C" fn block_count() -> u32 {
    w().blocks.len() as u32
}
#[no_mangle]
pub extern "C" fn block_chunk(i: u32) -> u32 {
    w().blocks[i as usize].chunk
}
#[no_mangle]
pub extern "C" fn block_rgba(i: u32) -> *const u8 {
    w().blocks[i as usize].rgba.as_ptr()
}
#[no_mangle]
pub extern "C" fn block_dir(i: u32) -> *const u8 {
    w().blocks[i as usize].dir.as_ptr()
}
#[no_mangle]
pub extern "C" fn block_cells() -> u32 {
    licht::CELLS as u32
}

// Spielstand
#[no_mangle]
pub extern "C" fn save() {
    let (w, o) = g();
    o.io = w.save();
}
#[no_mangle]
pub extern "C" fn load_buffer(len: u32) -> *mut u8 {
    let o = &mut g().1;
    o.io = vec![0; len as usize];
    o.io.as_mut_ptr()
}
#[no_mangle]
pub extern "C" fn load(par: u32) -> u32 {
    let buf = std::mem::take(&mut g().1.io);
    match World::load(buf, par != 0) {
        Some(new) => {
            g().0 = new;
            w().show(par != 0);
            1
        }
        None => 0,
    }
}

/// Festes Szenario mit Graben, Aufschütten, Räumen und Kampf. Liefert den Hash des Spielstands.
pub fn scenario(n: usize, ticks: u32, par: bool) -> World {
    let mut s = World::new(4711, n, par);
    let c = n as i32 / 2;
    s.cmd(83, 0, 0, 0, 0, 0);
    s.cmd(91, 5000, 0, 0, 0, 0);
    s.cmd(2, c - 5, c - 5, c - 3, c - 3, 1);
    s.cmd(2, c + 3, c - 5, c + 5, c - 1, 2);
    s.cmd(2, c - 5, c + 1, c - 3, c + 5, 3);
    s.cmd(2, c + 3, c + 1, c + 5, c + 5, 4);
    s.cmd(2, c - 1, c - 5, c + 1, c - 4, 6);
    for k in 2..8 {
        s.cmd(90, k, 5, 1, 0, 0);
    }
    s.cmd(92, 50, 0, 0, 0, 0);
    s.cmd(16, c - 2, c + 4, c + 2, c + 4, 1 + (ticks % 3) as i32);
    for k in KNIGHT..=LAST_HERO {
        s.cmd(90, k as i32, 3, 1, 0, 0);
    }
    s.cmd(1, c + 6, c, c + 16, c + 1, 1);
    s.cmd(1, c - 16, c, c - 6, c + 1, 1);
    for t in 0..ticks {
        if t == 700 {
            s.cmd(16, c + 8, c, c + 8, c + 1, 4);
            s.cmd(16, c - 8, c, c - 8, c, 5);
        }
        if t == ticks / 2 {
            s.cmd(1, c + 9, c, c + 14, c + 1, 2);
        }
        s.step(par);
    }
    s
}
#[no_mangle]
pub extern "C" fn selftest(ticks: u32, par: u32) -> u64 {
    scenario(64, ticks, par != 0).hash()
}

/// Messlauf: wie `tick`, aber auf einer eigenen Welt mit 300 Einheiten auf 128 x 128 Feldern.
#[no_mangle]
pub extern "C" fn bench_boot(par: u32) {
    let mut s = World::new(99, 128, par != 0);
    s.cmd(83, 0, 0, 0, 0, 0);
    s.cmd(91, 60000, 0, 0, 0, 0);
    for t in 0..s.map.len() {
        let (x, y) = ((t % 128) as i32 - 64, (t / 128) as i32 - 64);
        // Großer Dungeon mit Gängen und Sälen
        if x.abs() < 48 && y.abs() < 48 && s.map[t] != HEART && s.map[t] != PORTAL && s.map[t] != STAIRS {
            let hall = (x.rem_euclid(16) < 9 && y.rem_euclid(16) < 9) || x.rem_euclid(16) == 12 || y.rem_euclid(16) == 12
                || x.rem_euclid(16) == 4 || y.rem_euclid(16) == 4;
            s.set_tile(t, if hall { CLAIMED } else { WALL });
        }
    }
    for (i, r) in [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 2), (6, 3), (7, 4)] {
        let (x, y) = (16 + 16 * (i % 5) + 2, 16 + 16 * (i / 5) + 2);
        s.cmd(2, x, y, x + 4, y + 4, r);
    }
    s.cmd(90, WORKER as i32, 40, 1, 0, 0);
    for k in SCHRAT..=LAST_OWN {
        s.cmd(90, k as i32, 16, 3, 0, 0);
    }
    for k in KNIGHT..=LAST_HERO {
        s.cmd(90, k as i32, 9, 3, 0, 0);
    }
    s.heart_hp = 1e9;
    let mut r = 77;
    for u in &mut s.units[1..] {
        if !hero(u.kind) {
            loop {
                let (x, y) = (rng(&mut r) % 90 + 19, rng(&mut r) % 90 + 19);
                if s.map[(y * 128 + x) as usize] == CLAIMED {
                    (u.x, u.z) = (x as f32 + 0.5, y as f32 + 0.5);
                    break;
                }
            }
        }
    }
    s.cmd(1, 10, 10, 118, 14, 1);
    unsafe { *WORLD.0.get() = Some((s, Out::default())) }
    w().refresh(par != 0);
    w().show(par != 0)
}

#[cfg(feature = "threads")]
mod thread_exports {
    #[no_mangle]
    pub extern "C" fn pool_init(n: u32) {
        crate::par::init(n as usize)
    }
    /// Kehrt nicht zurück, solange der Pool lebt.
    #[no_mangle]
    pub extern "C" fn thread_run() {
        crate::par::run_thread()
    }
    #[no_mangle]
    pub extern "C" fn thread_alloc(size: u32) -> *mut u8 {
        unsafe { std::alloc::alloc_zeroed(std::alloc::Layout::from_size_align(size as usize, 64).unwrap()) }
    }
}
