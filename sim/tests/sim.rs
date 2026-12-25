use sim::ai::*;
use sim::defs::*;
use sim::nav::*;
use sim::world::*;

fn run(w: &mut World, ticks: u32) {
    for _ in 0..ticks {
        w.step(false);
    }
}
fn peaceful(seed: u32) -> World {
    let mut w = World::wide(seed, 64, false);
    w.wave_in = u32::MAX;
    w
}
/// Gang ab der Ostwand des Startraums
fn corridor(w: &mut World, len: i32) {
    for x in 38..38 + len {
        w.set_tile(32 * 64 + x as usize, EARTH);
    }
    w.cmd(1, 38, 32, 37 + len, 32, 1);
}

#[test]
fn deterministic() {
    assert_eq!(sim::selftest(1500, 0), sim::selftest(1500, 0));
}

#[cfg(feature = "threads")]
#[test]
fn threads_do_not_change_result() {
    sim::par::init(3);
    for _ in 0..3 {
        std::thread::spawn(sim::par::run_thread);
    }
    assert_eq!(sim::selftest(1500, 0), sim::selftest(1500, 1));
}

#[test]
fn every_seed_gives_a_playable_map() {
    for n in [64, 128] {
        for seed in 0..60 {
            let w = World::wide(seed, n, false);
            assert_eq!(w.stairs.len(), 3);
            for &s in &w.stairs {
                assert_ne!(w.dig[s as usize], FAR, "Karte {seed}: Treppe abgeriegelt");
            }
            assert_ne!(w.dig[w.portal as usize + 1], FAR, "Karte {seed}: Spalt abgeriegelt");
            let c = n / 2;
            let near = (c - 13..c + 13).flat_map(|y| (c - 13..c + 13).map(move |x| y * n + x)).filter(|&t| w.map[t] == GOLD).count();
            assert!(near >= 4, "Karte {seed}: nur {near} Goldfelder in Herznähe");
        }
    }
}

#[test]
fn dig_claim_and_reinforce() {
    let mut w = peaceful(7);
    corridor(&mut w, 6);
    run(&mut w, 1500);
    for x in 38..44 {
        assert_eq!(w.map[32 * 64 + x], CLAIMED);
        assert_ne!(w.dh[32 * 64 + x], FAR);
    }
    assert!((38..43).any(|x| w.map[31 * 64 + x] == WALL));
}

#[test]
fn fill_costs_gold_and_can_be_dug_again() {
    let mut w = peaceful(7);
    corridor(&mut w, 6);
    run(&mut w, 1500);
    let gold = w.gold();
    w.cmd(1, 38, 32, 43, 32, 2);
    run(&mut w, 2500);
    for x in 38..44 {
        assert!(matches!(w.map[32 * 64 + x], EARTH | WALL), "Feld {x} ist {}", w.map[32 * 64 + x]);
        assert_eq!(w.dh[32 * 64 + x], FAR);
    }
    assert_eq!(w.gold(), gold - 6 * FILL_COST);
    assert_eq!(w.stats.filled, 6);
    // Niemand bleibt draußen
    assert!(w.units.iter().all(|u| w.dh[u.at(64)] != FAR));
    let mined = w.stats.mined;
    w.cmd(1, 38, 32, 43, 32, 1);
    run(&mut w, 2500);
    assert_ne!(w.dh[32 * 64 + 43], FAR);
    assert_eq!(w.stats.mined, mined, "Aufgeschüttete Erde darf kein Gold enthalten");
}

#[test]
fn fill_never_traps_or_crushes() {
    // Kreaturen stehen im hinteren Gang, der Eingang wird zugeschüttet
    for seed in 1..12 {
        let mut w = peaceful(seed);
        for x in 38..50 {
            for z in 31..34 {
                w.set_tile(z * 64 + x, CLAIMED);
            }
        }
        w.step(false);
        for k in 0..6 {
            w.add_unit(SCHRAT, 1, 44.5 + k as f32, 32.5);
        }
        w.step(false);
        w.cmd(1, 40, 31, 41, 33, 2);
        for _ in 0..4000 {
            w.step(false);
            for u in &w.units {
                assert!(walk(w.map[u.at(64)]), "Einheit {} steckt in Feld {}", u.id, w.map[u.at(64)]);
                assert!(u.kind == LORD || w.dh[u.at(64)] != FAR, "Einheit {} eingeschlossen", u.id);
            }
        }
        assert_eq!(w.stats.filled, 6, "Karte {seed}");
    }
}

#[test]
fn rooms_and_heart_ring_cannot_be_filled() {
    let mut w = peaceful(3);
    assert_eq!(w.cmd(2, 27, 27, 29, 29, 1), 9);
    assert_eq!(w.cmd(1, 27, 27, 29, 29, 2), 0);
    assert_eq!(w.cmd(1, 32, 35, 32, 35, 2), 0);
    assert_eq!(w.cmd(1, 32, 36, 32, 36, 2), 1);
    let gold = w.gold();
    assert_eq!(w.cmd(3, 27, 27, 29, 29, 0), 9);
    assert!(w.gold() > gold);
    assert_eq!(w.cmd(1, 27, 27, 29, 29, 2), 9);
}

#[test]
fn gold_reaches_the_treasury_and_none_is_lost() {
    let mut w = peaceful(5);
    w.cmd(2, 27, 27, 29, 29, 1);
    for x in 38..42 {
        w.set_tile(32 * 64 + x, GOLD);
    }
    let before = w.gold();
    w.cmd(1, 38, 32, 41, 32, 1);
    run(&mut w, 4000);
    let loose: u32 = w.loose.iter().map(|&g| g as u32).sum();
    let carried: u32 = w.units.iter().map(|u| u.carry as u32).sum();
    assert_eq!(w.stats.mined, 1200);
    assert_eq!(w.gold() + loose + carried, before + 1200);
    assert!(carried < 60 && loose == 0);
}

#[test]
fn heroes_dig_through_sealed_walls_and_walls_slow_them() {
    let time = |wall: bool| {
        let mut w = World::wide(11, 64, false);
        w.wave_in = u32::MAX;
        for t in 0..64 * 64 {
            let (x, y) = (t % 64, t / 64);
            let q = (x as i32 - 32).abs().max((y as i32 - 32).abs());
            if q == 7 || q == 8 {
                w.set_tile(t, if wall { WALL } else { EARTH });
            }
        }
        w.units.truncate(1);
        w.step(false);
        w.cmd(90, KNIGHT as i32, 3, 1, 0, 0);
        for t in 0..20 * 900 {
            w.step(false);
            if w.heart_hp < HEART_HP {
                return t;
            }
        }
        panic!("Helden kommen nicht an");
    };
    let (earth, wall) = (time(false), time(true));
    assert!(wall > earth + 400, "Erde {earth}, Mauer {wall}");
}

#[test]
fn heroes_prefer_an_open_path() {
    let mut w = World::wide(11, 64, false);
    w.wave_in = u32::MAX;
    let s = w.stairs[0] as usize;
    let (mut x, mut y) = ((s % 64) as i32, (s / 64) as i32);
    while (x - 32).abs() > 2 || (y - 32).abs() > 2 {
        if (x - 32).abs() > 2 { x -= (x - 32).signum() } else { y -= (y - 32).signum() }
        let t = y as usize * 64 + x as usize;
        if !walk(w.map[t]) && w.map[t] != HEART {
            w.set_tile(t, FLOOR);
        }
    }
    w.units.truncate(1);
    w.step(false);
    let dug = w.map.iter().filter(|&&t| walk(t)).count();
    w.add_unit(KNIGHT, 1, (s % 64) as f32 + 0.5, (s / 64) as f32 + 0.5);
    for _ in 0..4000 {
        w.step(false);
        if w.heart_hp < HEART_HP {
            assert_eq!(dug, w.map.iter().filter(|&&t| walk(t)).count());
            return;
        }
    }
    panic!("Held kommt nicht an");
}

#[test]
fn heart_destruction_ends_the_game() {
    let mut w = World::wide(2, 64, false);
    w.cmd(90, KNIGHT as i32, 30, 5, 0, 0);
    run(&mut w, 20 * 400);
    assert!(w.over && w.heart_hp == 0.0);
    let t = w.tick;
    run(&mut w, 10);
    assert_eq!(w.tick, t);
}

#[test]
fn lord_leaves_returns_dies_and_respawns() {
    let mut w = peaceful(9);
    run(&mut w, 5);
    assert_eq!(w.cmd(6, 1, 0, 0, 0, 0), 1);
    for _ in 0..12 {
        w.cmd(7, 1024, 0, 1024, 0, 0);
        w.step(false);
    }
    let x = w.units[0].x;
    assert!(x > 33.3);
    w.cmd(6, 0, 0, 0, 0, 0);
    w.step(false);
    assert_eq!(w.lord.state, RETURN);
    assert!((w.units[0].x - x).abs() < 0.3, "Kein Sprung zum Thron");
    run(&mut w, 200);
    assert_eq!(w.lord.state, SEAT);
    // Tod in der Ego-Ansicht
    w.cmd(6, 1, 0, 0, 0, 0);
    w.units[0].level = 3;
    w.units[0].hp = 1.0;
    let (lx, lz) = (w.units[0].x, w.units[0].z);
    w.add_unit(KNIGHT, 1, lx + 0.6, lz);
    (w.lord.keys, w.lord.mx) = (0, 0.0);
    for _ in 0..200 {
        w.step(false);
    }
    assert_eq!(w.lord.state, DEAD);
    assert_eq!(w.cmd(6, 1, 0, 0, 0, 0), 0);
    run(&mut w, RESPAWN as u32 + 5);
    assert_eq!(w.lord.state, SEAT);
    assert!(w.units[0].level >= 3);
}

#[test]
fn melee_and_fire_kill_heroes_and_drop_gold() {
    for key in [1, 2] {
        let mut w = peaceful(9);
        w.units.truncate(1);
        w.cmd(6, 1, 0, 0, 0, 0);
        w.step(false);
        w.add_unit(KNIGHT, 1, 34.6, 35.5);
        for t in 0..900 {
            let (a, b) = (&w.units[0], w.units.get(1));
            let Some(b) = b else { break };
            let (dx, dz) = (b.x - a.x, b.z - a.z);
            let l = (dx * dx + dz * dz).sqrt();
            w.cmd(7, 0, 0, (dx / l * 1024.0) as i32, (dz / l * 1024.0) as i32, key * (t % 2));
            w.step(false);
        }
        assert_eq!(w.stats.slain, 1, "Taste {key}");
        assert!(w.loose.iter().any(|&g| g >= 65));
        assert!(w.units[0].exp > 0.0);
    }
}

#[test]
fn creatures_live_eat_sleep_train_and_get_paid() {
    let mut w = peaceful(4);
    w.research = 0;
    w.cmd(91, 5000, 0, 0, 0, 0);
    w.cmd(2, 27, 27, 29, 31, 2);
    w.cmd(2, 35, 27, 37, 31, 3);
    w.cmd(2, 27, 33, 29, 37, 4);
    w.cmd(2, 35, 33, 37, 37, 5);
    for k in [SCHRAT, MORCHLING, DAEMON, HEXER] {
        w.cmd(90, k as i32, 2, 1, 0, 0);
    }
    let mut seen = [false; 64];
    for _ in 0..20 * 60 * 14 {
        w.step(false);
        w.units.iter().for_each(|u| seen[u.task as usize] = true);
    }
    for (t, name) in [(T_SLEEP, "Schlaf"), (T_EAT, "Essen"), (T_TRAIN, "Training"), (T_STUDY, "Forschung")] {
        assert!(seen[t as usize], "{name} kam nie vor");
    }
    assert!(w.units.iter().any(|u| u.purse > 0) && w.units.iter().all(|u| u.owed == 0), "Sold");
    assert_eq!(w.stats.left, 0);
    assert!(w.units.iter().any(|u| creature(u.kind) && u.level >= 3));
}

#[test]
fn neglected_creatures_leave() {
    let mut w = peaceful(4);
    let p = w.portal as usize;
    let (mut x, mut y) = ((p % 64) as i32, (p / 64) as i32);
    while (x - 32).abs() > 2 || (y - 32).abs() > 2 {
        if (x - 32).abs() > 2 { x -= (x - 32).signum() } else { y -= (y - 32).signum() }
        let t = y as usize * 64 + x as usize;
        if w.map[t] != HEART {
            w.set_tile(t, CLAIMED);
        }
    }
    w.cmd(90, SCHRAT as i32, 3, 1, 0, 0);
    w.heart_gold = 0;
    run(&mut w, 20 * 60 * 25);
    assert_eq!(w.stats.left, 3);
}

#[test]
fn hand_moves_creatures() {
    let mut w = peaceful(4);
    w.cmd(90, SCHRAT as i32, 1, 1, 0, 0);
    let id = w.units.last().unwrap().id as i32;
    assert_eq!(w.cmd(4, id, 0, 0, 0, 0), 1);
    run(&mut w, 40);
    assert_eq!(w.cmd(5, 10 * 256, 10 * 256, 0, 0, 0), 0, "Nicht in Erde absetzen");
    assert_eq!(w.cmd(5, 28 * 256 + 128, 28 * 256 + 128, 0, 0, 0), 1);
    let u = w.units.last().unwrap();
    assert!(!u.held && u.x == 28.5 && u.z == 28.5);
}

#[test]
fn save_and_load_continue_identically() {
    let mut a = sim::scenario(64, 1100, false);
    let bytes = a.save();
    let mut b = World::load(bytes.clone(), false).expect("Laden");
    assert_eq!(a.hash(), b.hash());
    for k in 0..1500 {
        a.step(false);
        b.step(false);
        if a.hash() != b.hash() {
            println!("Schritt {k}");
            for (p, q) in a.units.iter().zip(&b.units) {
                if (p.x, p.z, p.task, p.target, p.timer) != (q.x, q.z, q.task, q.target, q.timer) { println!("{} {}: {:?} {:?}", p.id, p.kind, (p.x, p.z, p.task, p.target, p.timer), (q.x, q.z, q.task, q.target, q.timer)); }
            }
            let (p, q) = (a.save(), b.save());
            println!("{} {} {:?}", p.len(), q.len(), p.iter().zip(&q).enumerate().filter(|(_, (x, y))| x != y).map(|(i, _)| i).take(12).collect::<Vec<_>>());
            let (m, r) = (&a.stats, &b.stats); println!("{:?}\n{:?}", m.list(), r.list()); println!("{:?} {:?} {} {}", a.peak, b.peak, a.seen, b.seen);
            break;
        }
    }
    assert_eq!(a.hash(), b.hash(), "Geladener Stand läuft anders weiter");
    // Beschädigte Dateien werden abgelehnt
    let mut bad = bytes.clone();
    bad[500] ^= 1;
    assert!(World::load(bad, false).is_none());
    assert!(World::load(bytes[..bytes.len() / 2].to_vec(), false).is_none());
    assert!(World::load(vec![], false).is_none());
}

/// Automatischer Spieler: gräbt, baut, schüttet zu und hält 70 Minuten durch.
#[test]
fn long_run_70_minutes() {
    for seed in [1, 21, 333] {
        let mut w = World::wide(seed, 64, false);
        let mut r = seed | 1;
        let mut sizes = vec![];
        let mut peak = 0;
        for t in 0..20 * 60 * 70u32 {
            if t % 400 == 0 {
                let (x, y) = ((rng(&mut r) % 50 + 6) as i32, (rng(&mut r) % 50 + 6) as i32);
                w.cmd(1, x, y, x + 5, y + 1, 1);
                w.cmd(1, x, y, x + 1, y + 6, 1);
                let (x, y) = ((rng(&mut r) % 50 + 6) as i32, (rng(&mut r) % 50 + 6) as i32);
                w.cmd(1, x, y, x + 3, y + 3, 2);
                if w.gold() > 600 {
                    let (x, y) = ((rng(&mut r) % 24 + 18) as i32, (rng(&mut r) % 24 + 18) as i32);
                    w.cmd(2, x, y, x + 3, y + 3, 1 + (rng(&mut r) % 7) as i32);
                    let (x, y) = ((rng(&mut r) % 30 + 15) as i32, (rng(&mut r) % 30 + 15) as i32);
                    w.parts += 3.0;
                    w.cmd(16, x, y, x + 5, y + 5, 1 + (rng(&mut r) % 5) as i32);
                }
                if t % 4000 == 0 {
                    w.cmd(15, (rng(&mut r) % 5) as i32, 1, 0, 0, 0);
                    w.cmd(14, 0, 0, 0, 0, 0);
                }
                let pick = |f: &dyn Fn(&Unit) -> bool, r: &mut u32| { let v: Vec<u32> = w.units.iter().filter(|u| f(u)).map(|u| u.id).collect(); if v.is_empty() { 0 } else { v[rng(r) as usize % v.len()] } };
                let (jail, grab) = (pick(&|u| u.task == T_JAIL, &mut r), pick(&|u| creature(u.kind), &mut r));
                w.cmd(11, jail as i32, (t / 400 % 2) as i32, 0, 0, 0);
                w.cmd(5, 32 * 256, 36 * 256, 0, 0, 0);
                w.cmd(4, grab as i32, 0, 0, 0, 0);
                if let Some(i) = w.stash.first().map(|i| i.id) {
                    w.cmd(12, i as i32, 0, 0, 0, 0);
                }
                // Der Lord läuft kreuz und quer und benutzt alles
                w.cmd(6, (t / 2000 % 2) as i32, 0, 0, 0, 0);
                let a = |r: &mut u32| (rng(r) % 2048) as i32 - 1024;
                w.cmd(7, a(&mut r), a(&mut r), a(&mut r), 1024, (rng(&mut r) % 16) as i32);
                if t % 6000 == 0 {
                    w.cmd(3, x, y, x + 8, y + 8, 0);
                }
                if w.units.len() < 8 {
                    w.cmd(8, 0, 0, 0, 0, 0);
                }
            }
            w.heart_hp = HEART_HP;
            w.step(false);
            for u in w.units.iter().filter(|u| !u.held) {
                assert!(walk(w.map[u.at(64)]), "Tick {t}: Einheit {} Art {} Aufgabe {} steckt in Feld {} bei {:.2}/{:.2}", u.id, u.kind, u.task, w.map[u.at(64)], u.x, u.z);
            }
            peak = peak.max(w.units.len());
            if t % (20 * 600) == 20 * 600 - 1 {
                sizes.push(w.save().len());
            }
        }
        println!("Karte {seed}: Spielstände {sizes:?}, höchstens {peak} Einheiten, {} Gruppen, {} erschlagen, {} verloren, {} gegangen, festgefahren {}",
            w.wave_no, w.stats.slain, w.stats.lost, w.stats.left, w.stuck);
        assert!(sizes.iter().all(|&s| s < 200_000));
        let again = World::load(w.save(), false).expect("Spielstand nach dem Lauf lesbar");
        assert_eq!(again.units.len(), w.units.len());
        assert!(!w.over);
    }
}

/// Alte Formate werden sauber abgelehnt, statt etwas Halbes zu laden
#[test]
fn other_formats_are_refused() {
    let mut buf = peaceful(3).save();
    assert!(World::load(buf.clone(), false).is_some());
    buf[4] = sim::save::VERSION as u8 - 1;
    let end = buf.len() - 4;
    let sum = buf[..end].iter().fold(0x811c_9dc5u32, |h, &v| (h ^ v as u32).wrapping_mul(0x0100_0193));
    buf[end..].copy_from_slice(&sum.to_le_bytes());
    assert!(World::load(buf, false).is_none());
}
