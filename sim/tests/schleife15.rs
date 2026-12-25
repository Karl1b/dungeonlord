use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::kneipe::*;
use sim::wirtschaft::*;
use sim::world::*;

const M: usize = 64 * 64;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(91, 9000, 0, 0, 0, 0);
    w
}
fn at(x: usize, z: usize) -> usize {
    z * 64 + x
}
fn plain(w: &mut World, kind: u8, x: f32, z: f32) -> u32 {
    let id = w.add_unit(kind, 3, x, z);
    let u = w.units.last_mut().unwrap();
    (u.nature, u.hunger, u.tired, u.think) = ((TR_LOYAL, TR_BOLD), 5.0, 5.0, 0);
    id
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
fn room(w: &mut World, a: (i32, i32), b: (i32, i32), k: u8) {
    assert!(w.cmd(2, a.0, a.1, b.0, b.1, k as i32) > 0);
    w.step(false);
}

#[test]
fn taverns_open_at_five_by_five() {
    for (b, open) in [((28, 27), false), ((27, 28), false), ((28, 28), true)] {
        let mut w = hall();
        room(&mut w, (24, 24), b, R_TAVERN);
        assert_eq!(w.room_tiles[R_TAVERN as usize] > 0, open, "{b:?}");
        assert_eq!(w.bar.iter().any(|&b| b > 0), open);
    }
    let mut w = hall();
    room(&mut w, (24, 24), (31, 29), R_TAVERN);
    let row: Vec<u8> = (24..32).map(|x| w.bar[at(x, 24)]).collect();
    // Die Nordwand trägt den Tresen, genau ein Durchgang
    assert!(row.iter().all(|b| b >> 4 == 0 && b & 15 >= B_PASS) && row.iter().filter(|&&b| b & 15 == B_PASS).count() == 1, "{row:?}");
    assert!((25..30).all(|z| (24..32).all(|x| w.bar[at(x, z)] == B_GUEST)));
}

#[test]
fn maids_fetch_at_the_counter_and_serve_at_the_table() {
    let mut w = hall();
    room(&mut w, (24, 24), (30, 30), R_TAVERN);
    (0..M).filter(|&t| w.bar_store(t)).collect::<Vec<_>>().into_iter().for_each(|t| w.store[t] = 6 + 4 * 256);
    for k in 0..5 {
        plain(&mut w, SCHRAT, 26.5 + k as f32 * 0.5, 28.5);
        let u = w.units.last_mut().unwrap();
        (u.purse, u.hunger) = (200, 60.0);
    }
    let gold = w.gold();
    let (mut tap, mut tray, mut served) = (0, 0, 0);
    for _ in 0..2400 {
        w.step(false);
        for u in w.units.iter().filter(|u| u.kind == WORKER) {
            if u.task == T_TAP && u.path.is_empty() {
                tap += 1;
                let c = w.counter(u.at(64));
                assert!(c.is_some_and(|c| w.bar_store(c)), "bedient sich vor dem Tresen");
            }
            tray += u.pack.first().is_some_and(|d| d.age == TRAY) as u32;
        }
        served += w.events.drain(..).filter(|e| e.code == E_SERVE).count();
    }
    assert!(tap > 40 && tray > 40 && served >= 5, "{tap} {tray} {served}");
    assert!(w.stats.roasts > 0 && w.gold() > gold && w.stats.tavern >= w.gold() - gold);
    // Gäste stehen nie hinter dem Tresen
    assert!(w.units.iter().filter(|u| creature(u.kind)).all(|u| w.bar[u.at(64)] & 15 <= B_PASS));
}

#[test]
fn bodies_become_dung_and_dung_makes_premium() {
    let mut w = hall();
    room(&mut w, (24, 24), (26, 26), R_COMPOST);
    room(&mut w, (24, 36), (26, 38), R_GROW);
    room(&mut w, (36, 24), (38, 26), R_DRY);
    w.add_unit(KNIGHT, 1, 29.5, 27.5);
    w.units.last_mut().unwrap().hp = 0.0;
    plain(&mut w, ORK, 28.5, 28.5);
    // Bewusstlos und zu spät gefunden
    (w.units.last_mut().unwrap().task, w.units.last_mut().unwrap().timer) = (T_FAINT, 1);
    let (mut carried, mut wet_fine, mut dry_fine) = (false, false, false);
    for _ in 0..20 * 60 * 6 {
        w.step(false);
        carried |= w.units.iter().any(|u| u.kind == WORKER && u.pack.first().is_some_and(|d| d.kind == G_DUNG));
        for t in 0..M {
            if w.room[t] == R_DRY {
                (wet_fine, dry_fine) = (wet_fine || w.jar[t] & 15 > 0, dry_fine || w.jar[t] >> 4 > 0);
            }
        }
        w.events.clear();
    }
    assert_eq!(w.stats.bodies, 2, "auch die eigenen Toten");
    assert_eq!(w.stats.dung, 4);
    assert!(carried && wet_fine && dry_fine, "{carried} {wet_fine} {dry_fine}");
    assert!(w.stats.grown_p > 0 && w.stats.grown >= w.stats.grown_p);
}

#[test]
fn dung_speeds_up_the_plants_and_pays_better() {
    let grow = |dung: bool| {
        let mut w = hall();
        room(&mut w, (24, 24), (26, 26), R_GROW);
        w.units.truncate(1);
        let t = at(25, 25);
        if dung {
            w.store[t] = 2 << 8;
        }
        (0..60000).find(|_| { w.step(false); w.store[t] & 255 > 2 }).unwrap()
    };
    let (slow, fast) = (grow(false), grow(true));
    assert!(slow > fast * 2, "ohne {slow}, mit {fast}");
    assert!(sim::kraut::PREMIUM > 2 * sim::kraut::EXPORT);
}

#[test]
fn a_locked_door_stops_everybody() {
    let mut w = hall();
    // Gang nach Westen mit Tür
    for x in 14..24 {
        w.set_tile(at(x, 32), CLAIMED);
        w.set_tile(at(x, 31), WALL);
        w.set_tile(at(x, 33), WALL);
    }
    w.set_tile(at(20, 32), DOOR);
    (w.trap[at(20, 32)], w.trap_t[at(20, 32)]) = (4, 0);
    w.step(false);
    let id = plain(&mut w, ORK, 20.5, 32.5);
    assert_eq!(w.cmd(28, 20, 32, 0, 0, 0), 0, "steht darin");
    w.units.iter_mut().find(|u| u.id == id).unwrap().x = 16.5;
    let hp = w.hp[at(20, 32)];
    assert_eq!(w.cmd(28, 20, 32, 0, 0, 0), 1);
    assert_eq!((w.map[at(20, 32)], w.hp[at(20, 32)]), (DOOR_SHUT, hp));
    for _ in 0..600 {
        w.step(false);
        assert!(unit(&w, id).x < 20.2, "eingesperrt");
    }
    assert_eq!(w.cmd(28, 20, 32, 0, 0, 0), 1);
    assert_eq!(w.map[at(20, 32)], DOOR);
    w.units.iter_mut().find(|u| u.id == id).unwrap().hunger = 95.0;
    w.cmd(21, 28, 28, 0, 0, 0);
    let out = (0..1500).any(|_| { w.step(false); unit(&w, id).x > 21.0 });
    assert!(out, "wieder frei");
    // Helden kommen durch keine Tür, ob abgeschlossen oder nicht, sie schlagen sie ein
    w.cmd(21, -1, 0, 0, 0, 0);
    w.cmd(28, 20, 32, 0, 0, 0);
    let k = w.add_unit(KNIGHT, 5, 17.5, 32.5);
    w.units.last_mut().unwrap().task = T_MARCH;
    let broke = (0..4000).any(|_| { w.step(false); w.map[at(20, 32)] == CLAIMED || !w.units.iter().any(|u| u.id == k) });
    assert!(broke && w.map[at(20, 32)] != DOOR_SHUT);
}

#[test]
fn dropped_creatures_are_dazed_for_three_seconds() {
    let mut w = hall();
    let id = plain(&mut w, ORK, 28.5, 28.5);
    assert_eq!(w.cmd(4, id as i32, 0, 0, 0, 0), 1);
    assert_eq!(w.cmd(5, 36 * 256 + 128, 28 * 256 + 128, 0, 0, 0), 1);
    let from = (unit(&w, id).x, unit(&w, id).z);
    for k in 0..56 {
        w.step(false);
        let u = unit(&w, id);
        assert!((u.x - from.0).hypot(u.z - from.1) < 0.05 && u.daze > 0, "Tick {k}");
    }
    assert!((0..400).any(|_| { w.step(false); let u = unit(&w, id); u.daze == 0 && (u.x - from.0).hypot(u.z - from.1) > 0.3 }));
    // Wühler legen sofort los
    let id = w.units.iter().find(|u| u.kind == WORKER).unwrap().id;
    w.cmd(4, id as i32, 0, 0, 0, 0);
    w.cmd(5, 36 * 256 + 128, 28 * 256 + 128, 0, 0, 0);
    assert_eq!(unit(&w, id).daze, 0);
}

#[test]
fn the_unicorn_ranks_between_angel_and_archangel() {
    let of = |k: u8| Unit { kind: k, level: 5, ..Default::default() };
    let hp = [ANGEL, UNICORN, ARCHANGEL].map(|k| of(k).max_hp());
    assert!(hp[0] < hp[1] && hp[1] < hp[2], "{hp:?}");
    let dmg = [ANGEL, UNICORN, ARCHANGEL].map(|k| sim::defs::power(k, 5));
    assert!(dmg[0] <= dmg[1] && dmg[1] < dmg[2], "{dmg:?}");
}

#[test]
fn waves_grow_when_nobody_gets_near_the_heart() {
    let size = |bored: u8| {
        let mut w = World::new(3, 64, false);
    w.cmd(83, 0, 0, 0, 0, 0);
        w.cmd(93, 9, 40, 0, 0, 0);
        // Verstärkt wird nur bis zu einem Anteil der eigenen Kampfkraft
        w.cmd(90, ORK as i32, 40, 8, 0, 0);
        w.tale.bored = bored;
        w.cmd(10, 0, 0, 0, 0, 0);
        (0..5).for_each(|_| w.step(false));
        // Vorhut und Nachrückende zusammen
        let rear: f32 = w.bands.iter().flat_map(|b| &b.rear).map(|&e| power(e as u8, (e >> 8) as u8)).sum();
        rear + w.units.iter().filter(|u| hero(u.kind)).map(|u| power(u.kind, u.level)).sum::<f32>()
    };
    let (a, b) = (size(0), size(10));
    assert!(b > a * 1.15, "{a} {b}");
}

#[test]
fn leaders_leave_a_skull_or_a_helmet() {
    let mut w = World::new(3, 64, false);
    w.cmd(83, 0, 0, 0, 0, 0);
    w.cmd(10, 0, 0, 0, 0, 0);
    (0..5).for_each(|_| w.step(false));
    w.wave_in = u32::MAX;
    let head = w.bands.last().unwrap().head;
    assert!(head > 0);
    for u in w.units.iter_mut().filter(|u| hero(u.kind)) {
        u.hp = 0.0;
    }
    for _ in 0..400 {
        w.step(false);
    }
    assert_eq!(w.skulls.len(), 1);
    assert_eq!(w.skulls[0] & 4096, 0, "gefallen");
    assert_eq!(w.stats.bosses, 1);
    let mut b = World::load(w.save(), false).unwrap();
    assert_eq!((b.skulls.clone(), b.save()), (w.skulls.clone(), w.save()));
}

#[test]
fn first_of_each_kind_is_announced_once() {
    let mut w = hall();
    let p = w.portal as usize;
    let (mut x, mut z) = (p % 64, p / 64);
    while x.abs_diff(32).max(z.abs_diff(32)) > 7 {
        if x.abs_diff(32) > z.abs_diff(32) { x = if x > 32 { x - 1 } else { x + 1 } } else { z = if z > 32 { z - 1 } else { z + 1 } }
        w.set_tile(at(x, z), CLAIMED);
    }
    room(&mut w, (24, 24), (28, 28), R_LAIR);
    room(&mut w, (36, 24), (38, 28), R_TREASURY);
    room(&mut w, (36, 36), (39, 39), R_FARM);
    let mut firsts = vec![];
    let mut born = 0;
    for _ in 0..20 * 60 * 12 {
        w.step(false);
        w.units.iter_mut().for_each(|u| u.hunger = 0.0);
        for e in std::mem::take(&mut w.events) {
            born += (e.code == E_ARRIVE) as u32;
            if e.code == E_FIRST {
                firsts.push(unit(&w, e.a as u32).kind);
            }
        }
    }
    let mut once = firsts.clone();
    once.sort();
    once.dedup();
    assert!(born as usize > firsts.len() && !firsts.is_empty() && once.len() == firsts.len(), "{born} {firsts:?}");
}
