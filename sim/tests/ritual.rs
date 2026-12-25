use sim::ai::*;
use sim::defs::*;
use sim::world::*;

/// Gefängnis unten links, Folterkammer oben rechts, Gefangene sitzen schon
fn cellar(captives: &[(u8, u8)]) -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.cmd(90, WORKER as i32, 4, 1, 0, 0);
    w.cmd(2, 27, 35, 29, 37, R_PRISON as i32);
    w.cmd(2, 35, 27, 37, 29, R_TORTURE as i32);
    w.step(false);
    for (k, &(kind, lv)) in captives.iter().enumerate() {
        let t = (35 + k % 3) * 64 + 27 + k / 3;
        let id = w.add_unit(kind, lv, (t % 64) as f32 + 0.5, (t / 64) as f32 + 0.5);
        let u = w.units.last_mut().unwrap();
        assert_eq!(u.id, id);
        u.task = T_JAIL;
        w.store[t] = 1 + kind as u16;
    }
    w
}
fn captive(w: &World) -> &Unit {
    w.units.iter().find(|u| hero(u.kind)).expect("kein Gefangener")
}
fn until(w: &mut World, max: u32, mut f: impl FnMut(&World) -> bool) -> u32 {
    for t in 0..max {
        if f(w) {
            return t;
        }
        w.step(false);
    }
    panic!("nach {max} Ticks nicht erreicht");
}

#[test]
fn torture_breaks_captives_and_decides_what_they_do() {
    let mut w = cellar(&[(KNIGHT, 3)]);
    w.cmd(90, ZELLENGEIST as i32, 1, 2, 0, 0);
    let id = captive(&w).id;
    w.cmd(11, id as i32, 4, 0, 0, 0);
    until(&mut w, 1200, |w| w.device(captive(w).at(64)) && captive(w).task == T_BOUND);
    let mut helped = false;
    let t = until(&mut w, 4000, |w| { helped |= w.units.iter().any(|u| u.task == T_TORMENT && u.anim == A_HIT); captive(w).usage & BROKEN != 0 });
    println!("gebrochen nach {t} Ticks");
    assert!(helped);
    until(&mut w, 1500, |w| captive(w).task == T_JAIL);
    // Viele Freilassungen: alle drei Folgen kommen vor, die normale nie
    let mut seen = std::collections::BTreeMap::new();
    let mut base = w.save();
    for seed in 1..60u32 {
        let mut w = World::load(std::mem::take(&mut base), false).unwrap();
        base = w.save();
        w.rng = seed.wrapping_mul(0x9E37_79B9) | 1;
        w.cmd(11, id as i32, 1, 0, 0, 0);
        for _ in 0..3000 {
            if let Some(e) = w.events.iter().find(|e| [E_DEFECT, E_VOW, E_HORROR, E_FREED].contains(&e.code)) {
                *seen.entry(e.code).or_insert(0) += 1;
                if e.code == E_DEFECT {
                    assert!(w.units.iter().any(|u| u.id == id && u.kind == ORK && u.level == 3));
                }
                if e.code == E_VOW {
                    assert_eq!(w.grudges.len(), 1);
                    w.events.clear();
                    w.wave_in = 1;
                    w.step(false);
                    let a = w.units.iter().find(|u| u.usage & AVENGER != 0).expect("Rächer fehlt");
                    assert!(a.level == 5 && a.max_hp() > def(KNIGHT).hp * level_factor(5) * 1.3);
                }
                break;
            }
            w.events.clear();
            w.step(false);
        }
    }
    println!("{seen:?}");
    assert!(seen.len() == 3 && !seen.contains_key(&E_FREED), "{seen:?}");
}

#[test]
fn own_creatures_hate_the_rack_unless_they_do_not() {
    let mut w = cellar(&[]);
    for kind in [SCHRAT, DOMINA] {
        w.cmd(90, kind as i32, 1, 1, 0, 0);
        let id = w.units.last().unwrap().id;
        w.units.last_mut().unwrap().mood = 60.0;
        assert_eq!(w.cmd(4, id as i32, 0, 0, 0, 0), 1);
        let t = (27..30).flat_map(|z| (35..38).map(move |x| z * 64 + x)).find(|&t| w.device(t) && w.store[t] == 0).unwrap();
        assert_eq!(w.cmd(5, (t % 64) as i32 * 256 + 128, (t / 64) as i32 * 256 + 128, 0, 0, 0), 1);
        for _ in 0..300 {
            w.step(false);
        }
        let u = w.units.iter().find(|u| u.id == id).unwrap();
        println!("{kind}: Laune {}, Aufgabe {}", u.mood, u.task);
        assert!(if kind == DOMINA { u.mood > 85.0 } else { u.mood < 30.0 });
        until(&mut w, 600, |w| w.units.iter().find(|u| u.id == id).unwrap().task != T_BOUND);
    }
}

/// Kreaturen laufen einer fernen Heldengruppe nicht entgegen. Steht sie im Herzsaal, kommen alle.
#[test]
fn crew_stays_home_until_the_heart_calls() {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    for x in 38..58 {
        for z in 31..34 {
            if w.map[z * 64 + x] != HEART { w.set_tile(z * 64 + x, CLAIMED); }
        }
    }
    w.refresh(false);
    for k in [SCHRAT, DAEMON, ROSTKNECHT, ZELLENGEIST] {
        w.cmd(90, k as i32, 2, 2, 0, 0);
    }
    w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.x, u.z) = (28.5, 28.5 + (u.id % 6) as f32));
    let id = w.add_unit(KNIGHT, 9, 56.5, 32.5);
    // Der Held steht still, damit nur das Verhalten der Kreaturen zählt
    let hold = |w: &mut World, x: f32, z: f32| {
        let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
        (u.x, u.z, u.hp, u.task, u.think, u.cd) = (x, z, 5000.0, T_MARCH, 50, 50);
    };
    let mut rushed = 0;
    for _ in 0..200 {
        hold(&mut w, 56.5, 32.5);
        w.step(false);
        rushed = rushed.max(w.units.iter().filter(|u| creature(u.kind) && u.task == T_FIGHT).count());
        assert!(w.raid && !w.danger);
    }
    assert!(rushed <= 1, "{rushed} rennen einem fernen Helden entgegen");
    // Erst ein Treffer am Herz ruft alle herbei
    for _ in 0..40 {
        hold(&mut w, 36.5, 32.5);
        w.alarm = 100;
        w.step(false);
    }
    assert!(w.danger);
    let idle: Vec<_> = w.units.iter().filter(|u| creature(u.kind) && u.task != T_FIGHT).map(|u| (u.kind, u.task, u.nature, u.hp, u.x, u.z)).collect();
    // Eine darf gerade zwischen zwei Entschlüssen stecken
    assert!(idle.len() <= 1, "{idle:?}");
}

#[test]
fn several_captives_are_led_away_at_once() {
    let mut w = cellar(&[(KNIGHT, 1), (KNIGHT, 2), (KNIGHT, 3), (KNIGHT, 4)]);
    let ids: Vec<u32> = w.units.iter().filter(|u| hero(u.kind)).map(|u| u.id).collect();
    for id in &ids {
        w.cmd(11, *id as i32, 4, 0, 0, 0);
    }
    let mut seen = std::collections::BTreeMap::new();
    for t in 0..2400 {
        w.step(false);
        for u in w.units.iter().filter(|u| u.task == sim::ai::T_BOUND && w.room[u.at(w.n)] == R_TORTURE) {
            seen.entry(u.id).or_insert(t);
        }
    }
    println!("{seen:?} {:?}", w.units.iter().filter(|u| u.kind == WORKER).count());
    assert_eq!(seen.len(), ids.len());
}
