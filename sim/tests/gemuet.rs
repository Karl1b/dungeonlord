use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::hand::*;
use sim::world::*;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.step(false);
    w
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
fn plain(w: &mut World, k: u8, lv: u8, x: f32, z: f32) -> u32 {
    let id = w.add_unit(k, lv, x, z);
    w.units.last_mut().unwrap().nature = (TR_LOYAL, TR_LOYAL);
    id
}
/// Ablegen auf Feldmitte
fn put(w: &mut World, x: i32, z: i32) -> u32 {
    w.cmd(5, x * 256 + 128, z * 256 + 128, 0, 0, 0)
}
fn captive(w: &mut World, k: u8) -> u32 {
    let id = w.add_unit(k, 2, 29.5, 36.5);
    let u = w.units.last_mut().unwrap();
    (u.task, u.timer) = (T_DOWN, 1200);
    id
}

#[test]
fn hand_holds_eight_and_drops_last_first() {
    let mut w = hall();
    let ids: Vec<u32> = (0..9).map(|k| plain(&mut w, SCHRAT, 1, 28.5 + k as f32 * 0.5, 36.5)).collect();
    for (k, id) in ids.iter().enumerate() {
        assert_eq!(w.cmd(4, *id as i32, 0, 0, 0, 0), (k < 8) as u32);
    }
    for _ in 0..40 {
        w.step(false);
    }
    assert!(ids[..8].iter().all(|&i| unit(&w, i).held) && !unit(&w, ids[8]).held);
    let mut w = World::load(w.save(), false).unwrap();
    assert_eq!(put(&mut w, 30, 28), 1);
    assert!(!unit(&w, ids[7]).held && unit(&w, ids[6]).held);
    assert_eq!(put(&mut w, 2, 2), 0, "nicht in den Fels");
    for k in 0..7 {
        assert_eq!(put(&mut w, 28 + k, 28), 1);
    }
    assert!(w.hand.is_empty() && w.units.iter().all(|u| !u.held));
}

#[test]
fn rooms_decide_what_happens_to_captives() {
    let mut w = hall();
    w.cmd(2, 27, 27, 28, 28, R_PRISON as i32);
    w.cmd(2, 27, 30, 28, 31, R_TORTURE as i32);
    w.cmd(2, 35, 27, 36, 28, R_BUTCHER as i32);
    w.cmd(2, 35, 30, 36, 31, R_LIBRARY as i32);
    w.step(false);
    let id = captive(&mut w, KNIGHT);
    let go = |w: &mut World, id: u32, x: i32, z: i32| {
        assert_eq!(w.cmd(4, id as i32, 0, 0, 0, 0), 1);
        put(w, x, z)
    };
    assert_eq!(go(&mut w, id, 27, 27), 1);
    assert_eq!(unit(&w, id).task, T_JAIL);
    assert_eq!(go(&mut w, id, 27, 30), 1);
    for _ in 0..60 {
        w.step(false);
    }
    assert!(unit(&w, id).task == T_BOUND && unit(&w, id).usage & USE_RACK != 0 && unit(&w, id).mood < 80.0);
    // In die Bibliothek gehört er nicht: bleibt in der Hand
    assert_eq!(go(&mut w, id, 35, 30), 0);
    assert_eq!(w.hand.len(), 1);
    assert_eq!(put(&mut w, 35, 27), 1);
    assert!(!w.units.iter().any(|u| u.id == id));
    assert_eq!(w.store[27 * 64 + 35] >> 8, 4, "vier Portionen Fleisch");
    // Auf freiem Boden abgesetzt darf er gehen
    let id = captive(&mut w, ARCHER);
    go(&mut w, id, 27, 27);
    assert_eq!(go(&mut w, id, 32, 37), 1);
    assert_eq!(unit(&w, id).task, T_FREED);
    // An der Treppe ist er sofort weg
    let id = captive(&mut w, ARCHER);
    go(&mut w, id, 27, 27);
    let s = w.stairs[0] as i32;
    assert_eq!(go(&mut w, id, s % 64, s / 64), 1);
    for _ in 0..5 {
        w.step(false);
    }
    assert!(!w.units.iter().any(|u| u.id == id));
}

#[test]
fn own_creatures_start_working_where_they_land() {
    let mut w = hall();
    w.cmd(2, 27, 27, 29, 29, R_TRAIN as i32);
    w.cmd(2, 27, 33, 29, 35, R_LIBRARY as i32);
    w.step(false);
    w.research = 0;
    let (a, b) = (plain(&mut w, ORK, 1, 32.5, 36.5), plain(&mut w, HEXER, 1, 33.5, 36.5));
    w.cmd(4, a as i32, 0, 0, 0, 0);
    w.cmd(4, b as i32, 0, 0, 0, 0);
    assert_eq!(w.verdict(33 * 64 + 28), V_STUDY);
    put(&mut w, 28, 33);
    put(&mut w, 28, 27);
    for _ in 0..20 {
        w.step(false);
    }
    assert_eq!((unit(&w, a).task, unit(&w, b).task), (T_TRAIN, T_STUDY));
}

#[test]
fn slap_makes_them_faster_and_the_mighty_defiant() {
    let mut w = hall();
    let id = plain(&mut w, SCHRAT, 1, 32.5, 36.5);
    assert_eq!(w.cmd(24, id as i32, 0, 0, 0, 0), 1);
    assert_eq!(w.cmd(24, id as i32, 0, 0, 0, 0), 0, "erst ausholen");
    assert!(unit(&w, id).zeal > 0 && unit(&w, id).hp < unit(&w, id).max_hp());
    let big = plain(&mut w, ORK, 10, 34.5, 36.5);
    let mut worst = 0.0f32;
    for _ in 0..12 {
        for _ in 0..7 {
            w.step(false);
        }
        w.cmd(24, big as i32, 0, 0, 0, 0);
        worst = worst.max(unit(&w, big).spite);
    }
    assert!(worst > 9.0, "Trotz {worst}");
    assert!(unit(&w, big).hp > 0.0);
}

#[test]
fn races_make_friends_and_enemies() {
    let mut w = hall();
    let a = plain(&mut w, SCHRAT, 1, 30.5, 36.5);
    let b = plain(&mut w, ORK, 1, 31.0, 36.5);
    let c = plain(&mut w, HEXE, 1, 31.0, 37.0);
    let mut fought = false;
    for _ in 0..3000 {
        for u in w.units.iter_mut().filter(|u| [a, b, c].contains(&u.id)) {
            // Beisammen halten, sonst dauert das Kennenlernen
            if u.task != T_QUARREL {
                (u.x, u.z) = (30.5 + (u.id - a) as f32 * 0.4, 36.5);
            }
            (u.hunger, u.tired) = (0.0, 0.0);
        }
        w.step(false);
        fought |= w.events.drain(..).any(|e| e.code == E_QUARREL);
    }
    assert!(unit(&w, a).bond(b) >= FRIEND, "Schrat und Ork: {}", unit(&w, a).bond(b));
    assert!(fought, "Ork und Hexe geraten aneinander");
    assert!(unit(&w, b).hp > 0.0 && unit(&w, c).hp > 0.0, "nie bis zum Tod");
}

#[test]
fn wishes_come_with_level_and_can_be_paid() {
    let mut w = hall();
    let low = plain(&mut w, ORK, 2, 30.5, 36.5);
    let id = plain(&mut w, ORK, 7, 34.5, 36.5);
    for _ in 0..20000 {
        for u in w.units.iter_mut() {
            (u.hunger, u.tired) = (0.0, 0.0);
        }
        w.step(false);
        assert_eq!(unit(&w, low).want, 0);
        if unit(&w, id).want > 0 {
            break;
        }
    }
    assert!(unit(&w, id).want > 0);
    let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
    (u.want, u.spite) = (W_PAY, 50.0);
    let gold = w.gold();
    assert_eq!(w.cmd(25, id as i32, 0, 0, 0, 0), 1);
    assert!(unit(&w, id).want == 0 && unit(&w, id).spite < 30.0 && w.gold() < gold);
}

#[test]
fn full_shelf_passes_on_to_the_next_one() {
    let mut w = hall();
    w.cmd(2, 35, 27, 36, 27, R_BUTCHER as i32);
    w.step(false);
    let at = |x: usize| 27 * 64 + x;
    w.store[at(35)] = 6;
    let id = captive(&mut w, KNIGHT);
    w.cmd(4, id as i32, 0, 0, 0, 0);
    assert_eq!(put(&mut w, 35, 27), 1);
    assert!(w.store[at(35)] == 6 && w.store[at(36)] == 4 * 256);
    w.store[at(36)] = 6;
    let id = captive(&mut w, KNIGHT);
    w.cmd(4, id as i32, 0, 0, 0, 0);
    assert_eq!(w.verdict(at(35)), V_FULL);
    assert_eq!(put(&mut w, 35, 27), 0);
}
