use sim::ai::*;
use sim::beute::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::world::*;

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

#[test]
fn workers_run_from_heroes_until_the_heart_is_half_gone() {
    let mut w = hall();
    w.cmd(90, WORKER as i32, 10, 1, 0, 0);
    let hero = w.add_unit(KNIGHT, 1, 28.5, 36.5);
    let mut near = 0;
    for _ in 0..600 {
        // Unverwundbarer Ritter am Herz: Es ruft, aber es ist noch fast heil
        let k = w.units.iter().position(|u| u.id == hero).unwrap();
        w.units[k].hp = w.units[k].max_hp();
        w.heart_hp = w.heart_max() * 0.8;
        w.alarm = 100;
        w.step(false);
        assert!(!w.units.iter().any(|u| u.kind == WORKER && u.task == T_FIGHT), "kämpft zu früh");
        let (x, z) = (unit(&w, hero).x, unit(&w, hero).z);
        near += w.units.iter().filter(|u| u.kind == WORKER && !u.fainted() && (u.x - x).hypot(u.z - z) < 2.0).count();
    }
    assert!(near < 900, "Wühler stehen dem Helden im Weg: {near}");
    let mut fights = 0;
    for _ in 0..400 {
        w.heart_hp = w.heart_max() * 0.4;
        w.alarm = 100;
        w.step(false);
        fights += w.units.iter().filter(|u| u.kind == WORKER && u.task == T_FIGHT).count();
    }
    assert!(fights > 100, "Zuletzt kämpfen auch sie: {fights}");
}

#[test]
fn nobody_digs_next_to_a_hero() {
    let mut w = hall();
    w.cmd(1, 28, 41, 32, 42, 1);
    let hero = w.add_unit(KNIGHT, 1, 30.5, 39.5);
    let mut digging = 0;
    for _ in 0..400 {
        let u = w.units.iter_mut().find(|u| u.id == hero).unwrap();
        (u.x, u.z, u.hp) = (30.5, 39.5, 200.0);
        w.step(false);
        digging += w.units.iter().filter(|u| u.kind == WORKER && u.task == T_DIG && u.path.is_empty()).count();
    }
    assert!(digging < 40, "{digging}");
}

#[test]
fn more_workers_than_at_the_start_cost_a_fortune() {
    let mut w = World::new(5, 64, false);
    assert_eq!(w.worker_cost(), 1000);
    w.cmd(91, 9000, 0, 0, 0, 0);
    assert_eq!(w.cmd(8, 0, 0, 0, 0, 0), 1);
    assert_eq!(w.worker_cost(), 1250);
    w.units.truncate(10);
    assert_eq!(w.worker_cost(), 60, "Verluste ersetzen bleibt billig");
}

#[test]
fn the_library_opens_rooms_first_and_then_traps() {
    let mut w = World::new(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.parts = 99.0;
    for r in 1..ROOMS as i32 {
        let open = [R_TREASURY, R_LAIR, R_FARM, R_TRAIN, R_LIBRARY].contains(&(r as u8));
        assert_eq!(w.cmd(2, 24, 24, 24, 24, r) > 0, open, "Raum {r}");
        w.cmd(3, 24, 24, 24, 24, 0);
    }
    assert!((1..TRAPS as i32).all(|t| w.cmd(16, 28, 28, 28, 28, t) == 0));
    let first_trap = RESEARCH.iter().position(|&s| s >= 100).unwrap();
    assert!(first_trap == 10 && RESEARCH[first_trap..].iter().all(|&s| s >= 100) && RESEARCH.len() == 10 + TRAPS - 1);
    assert!(w.cmd(2, 24, 24, 27, 27, R_LIBRARY as i32) > 0);
    for k in 0..2 {
        plain(&mut w, HEXER, 26.5 + k as f32, 28.5);
    }
    let mut order = vec![];
    for _ in 0..20 * 60 * 40 {
        w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.hunger, u.tired) = (5.0, 5.0));
        w.step(false);
        order.extend(w.events.drain(..).filter(|e| e.code == E_RESEARCH).map(|e| e.a as u8));
    }
    assert_eq!(order, RESEARCH.to_vec());
    assert!(!w.research_open() && w.cmd(16, 28, 28, 28, 28, TR_CANNON as i32) == 1);
    let b = World::load(w.save(), false).unwrap();
    assert_eq!(b.research as usize, RESEARCH.len());
}

#[test]
fn creatures_lose_their_gear_on_the_rack_and_in_the_butchery() {
    let mut w = hall();
    w.cmd(2, 24, 24, 27, 27, R_TORTURE as i32);
    w.cmd(2, 36, 24, 39, 27, R_BUTCHER as i32);
    w.cmd(2, 24, 36, 26, 38, R_ARMORY as i32);
    w.step(false);
    let rack = (24..28).flat_map(|z| (24..28).map(move |x| at(x, z))).find(|&t| w.device(t)).unwrap();
    for (n, spot) in [(700, rack), (800, at(37, 25))] {
        w.stash.clear();
        let id = plain(&mut w, ORK, 30.5, 28.5);
        w.units.last_mut().unwrap().gear = (0..3).map(|s| Item { id: n + s as u32, slot: s, tier: 3, roll: 60, ..Default::default() }).collect();
        assert_eq!(w.cmd(4, id as i32, 0, 0, 0, 0), 1);
        assert_eq!(w.cmd(5, (spot % 64) as i32 * 256 + 128, (spot / 64) as i32 * 256 + 128, 0, 0, 0), 1);
        assert_eq!(w.drops.iter().filter(|d| d.item.id >= n && d.item.id < n + 3).count(), 3);
        for _ in 0..700 {
            w.step(false);
            if let Some(u) = w.units.iter().find(|u| u.id == id) {
                assert!(u.gear.is_empty(), "nimmt sich noch nichts");
            }
        }
        assert_eq!(w.stash.iter().filter(|i| i.id >= n && i.id < n + 3 && i.at > 0).count(), 3, "Wühler bringen sie in die Waffenkammer");
    }
}

#[test]
fn magic_comes_from_heroes_only() {
    let mut w = hall();
    w.cmd(2, 24, 24, 27, 27, R_SMITH as i32);
    for k in 0..60 {
        w.add_unit(PALADIN, 8, 30.0 + (k % 8) as f32 * 0.5, 36.0 + (k / 8) as f32 * 0.4);
        w.units.last_mut().unwrap().hp = 0.0;
        w.step(false);
    }
    let magic = w.drops.iter().map(|d| &d.item).chain(&w.stash).chain(w.units.iter().flat_map(|u| u.gear.iter().chain(u.pack.iter().map(|p| &p.item)))).filter(|i| i.rarity > 0).count();
    assert!(magic > 10, "{magic}");
    assert!(w.drops.iter().all(|d| d.kind != 4), "keine Edelsteine mehr");
}
