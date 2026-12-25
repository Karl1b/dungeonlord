use sim::defs::*;
use sim::world::*;

fn quiet() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 5000, 0, 0, 0, 0);
    w.cmd(92, 60, 0, 0, 0, 0);
    // Gang nach Osten, eine Spur breit, davor eine Kammer
    for x in 38..52 {
        for z in 31..34 {
            w.set_tile(z * 64 + x, if z == 32 { CLAIMED } else { WALL });
        }
    }
    for z in 30..35 {
        for x in 52..56 {
            w.set_tile(z * 64 + x, CLAIMED);
        }
    }
    w.step(false);
    w
}
fn run(w: &mut World, t: u32) {
    for _ in 0..t {
        w.step(false);
    }
}
const T: usize = 32 * 64;

#[test]
fn traps_need_parts_and_are_built_by_workers() {
    let mut w = quiet();
    w.parts = 3.0;
    let gold = w.gold();
    assert_eq!(w.cmd(16, 44, 32, 47, 32, TR_SPIKE as i32), 1);
    assert_eq!(w.gold(), gold - 40);
    assert_eq!(w.trap_t[T + 44], UNBUILT);
    run(&mut w, 600);
    assert_eq!(w.trap_t[T + 44], 0);
    assert_eq!(w.cmd(1, 44, 32, 44, 32, 2), 0, "Fallen vor dem Aufschütten entfernen");
    assert_eq!(w.cmd(2, 44, 32, 44, 32, 1), 0);
    assert_eq!(w.cmd(3, 44, 32, 44, 32, 0), 1);
    assert_eq!(w.cmd(1, 44, 32, 44, 32, 2), 1);
}

#[test]
fn traps_hurt_and_slow_heroes_only() {
    let time = |kind: i32| {
        let mut w = quiet();
        if kind > 0 {
            w.cmd(16, 42, 32, 48, 32, kind);
            run(&mut w, 1500);
        }
        w.units.truncate(1);
        w.add_unit(SCHRAT, 1, 45.5, 32.5);
        run(&mut w, 60);
        assert!(w.units[1].hp >= w.units[1].max_hp() - 0.1, "Eigene Leute lösen nichts aus");
        w.units.truncate(1);
        let id = w.add_unit(PALADIN, 1, 53.5, 32.5);
        for t in 0..3000 {
            w.step(false);
            match w.units.iter().find(|u| u.id == id) {
                Some(u) if u.x < 39.0 => return (t, u.hp),
                None => return (t, 0.0),
                _ => {}
            }
        }
        panic!("Held steckt fest");
    };
    let bare = time(0);
    let (spike, fire, glue) = (time(TR_SPIKE as i32), time(TR_FIRE as i32), time(TR_GLUE as i32));
    assert!(spike.1 < bare.1 - 100.0 && fire.1 < bare.1 - 80.0, "{bare:?} {spike:?} {fire:?}");
    assert!(glue.0 as f32 > bare.0 as f32 * 1.8, "{bare:?} {glue:?}");
}

#[test]
fn doors_stop_heroes_but_not_friends() {
    let mut w = quiet();
    assert_eq!(w.cmd(16, 53, 32, 53, 32, TR_DOOR as i32), 0, "Tür braucht Wände auf zwei Seiten");
    assert_eq!(w.cmd(16, 45, 32, 45, 32, TR_DOOR as i32), 1);
    run(&mut w, 600);
    assert_eq!(w.map[T + 45], DOOR);
    // Eigene Einheit läuft hindurch
    let id = w.add_unit(WORKER, 1, 53.5, 32.5);
    w.cmd(1, 38, 25, 38, 25, 1);
    w.set_tile(33 * 64 + 40, EARTH);
    let mut through = false;
    for _ in 0..2500 {
        w.step(false);
        through |= w.units.iter().any(|u| u.id == id && u.x < 44.0);
    }
    assert!(through, "Wühler kommt nicht durch die eigene Tür");
    // Held muss sie einschlagen und braucht dafür Zeit
    w.units.truncate(1);
    w.step(false);
    let id = w.add_unit(KNIGHT, 1, 53.5, 32.5);
    let mut broke = 0;
    for t in 0..4000 {
        w.step(false);
        let u = w.units.iter().find(|u| u.id == id).unwrap();
        if w.map[T + 45] == DOOR {
            assert!(u.x > 45.9, "Held steht in der geschlossenen Tür: {}", u.x);
        } else if broke == 0 {
            broke = t;
        }
        if u.x < 39.0 {
            assert!(broke > 400, "Tür hielt nur {broke} Ticks");
            return;
        }
    }
    panic!("Held kommt nicht durch");
}

#[test]
fn heroes_walk_around_a_door_if_there_is_a_short_way() {
    let mut w = quiet();
    for x in 44..48 {
        w.set_tile(30 * 64 + x, CLAIMED);
    }
    for z in 30..32 {
        w.set_tile(z * 64 + 44, CLAIMED);
        w.set_tile(z * 64 + 47, CLAIMED);
    }
    w.step(false);
    w.cmd(16, 46, 32, 46, 32, TR_IRON as i32);
    run(&mut w, 600);
    assert_eq!(w.map[T + 46], IRON);
    w.units.truncate(1);
    let id = w.add_unit(KNIGHT, 1, 53.5, 32.5);
    for _ in 0..1500 {
        w.step(false);
        if w.units.iter().find(|u| u.id == id).unwrap().x < 40.0 {
            assert_eq!(w.hp[T + 46], tile_hp(IRON));
            return;
        }
    }
    panic!("Held findet den Umweg nicht");
}

#[test]
fn workshop_makes_parts_and_lures() {
    let mut w = quiet();
    w.parts = 0.0;
    w.cmd(2, 27, 27, 29, 30, R_SMITH as i32);
    w.cmd(90, ROSTKNECHT as i32, 1, 1, 0, 0);
    run(&mut w, 20 * 180);
    assert!(w.parts > 5.0 && w.parts <= w.parts_cap(), "{}", w.parts);
}

#[test]
fn lord_spells() {
    let mut w = quiet();
    w.units.truncate(1);
    w.units[0].level = 3;
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    w.units[0].hp = 100.0;
    w.cmd(7, 0, 0, 0, 1024, 4);
    w.step(false);
    assert!(w.units[0].hp > 180.0 && w.lord.mana < 65.0);
    w.lord.mana = 100.0;
    let (x, z) = (w.units[0].x, w.units[0].z);
    w.add_unit(KNIGHT, 1, x + 0.8, z);
    w.cmd(7, 0, 0, 0, 1024, 8);
    w.step(false);
    let k = &w.units[1];
    assert!(k.slow > 0 && k.hp < 70.0 && k.x > x + 1.2, "{} {} {}", k.slow, k.hp, k.x - x);
}
