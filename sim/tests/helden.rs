use sim::ai::*;
use sim::defs::*;
use sim::world::*;

fn quiet(seed: u32) -> World {
    let mut w = World::wide(seed, 64, false);
    w.wave_in = u32::MAX;
    w
}
fn run(w: &mut World, t: u32) {
    for _ in 0..t {
        w.step(false);
    }
}
/// Offener Gang von der ersten Treppe zum Herz
fn open_road(w: &mut World) -> (f32, f32) {
    let s = w.stairs[0] as usize;
    let (mut x, mut y) = ((s % 64) as i32, (s / 64) as i32);
    while (x - 32).abs() > 2 || (y - 32).abs() > 2 {
        if (x - 32).abs() > 2 { x -= (x - 32).signum() } else { y -= (y - 32).signum() }
        let t = y as usize * 64 + x as usize;
        if w.map[t] != HEART && w.map[t] != CLAIMED {
            w.set_tile(t, FLOOR);
        }
    }
    w.step(false);
    ((s % 64) as f32 + 0.5, (s / 64) as f32 + 0.5)
}
fn find(w: &World, id: u32) -> Option<&Unit> {
    w.units.iter().find(|u| u.id == id)
}

#[test]
fn thief_steals_and_escapes() {
    let mut w = quiet(5);
    w.units.truncate(1);
    let (x, z) = open_road(&mut w);
    w.cmd(2, 27, 27, 29, 29, R_TREASURY as i32);
    w.income(500);
    let before = w.gold();
    let fame = w.fame;
    w.add_unit(THIEF, 1, x, z);
    run(&mut w, 2400);
    assert_eq!(w.stats.stolen, 90);
    assert_eq!(w.gold(), before - 90);
    assert!(w.fame > fame + 2.0);
    assert!(w.units.iter().all(|u| u.kind != THIEF));
}

#[test]
fn healer_heals_and_digger_takes_the_shortcut() {
    let mut w = quiet(5);
    w.units.truncate(1);
    w.step(false);
    let (a, _) = (w.add_unit(PALADIN, 1, 28.5, 28.5), w.add_unit(HEALER, 1, 28.5, 29.5));
    w.units[1].hp = 40.0;
    // Der Paladin ist sofort am Herz und bleibt dort stehen
    run(&mut w, 300);
    assert!(find(&w, a).unwrap().hp > 80.0);

    let mut w = quiet(5);
    w.units.truncate(1);
    let (x, z) = open_road(&mut w);
    // Umweg erzwingen: Der offene Weg ist da, der Stollenbrecher gräbt trotzdem, wenn es sich lohnt
    let id = w.add_unit(DIGGER, 1, x, z);
    run(&mut w, 3000);
    assert!(w.heart_hp < HEART_HP || find(&w, id).is_none());
}

#[test]
fn prison_eat_or_release() {
    let mut w = quiet(5);
    w.cmd(91, 3000, 0, 0, 0, 0);
    open_road(&mut w);
    assert_eq!(w.cmd(2, 27, 27, 28, 28, R_PRISON as i32), 4);
    for _ in 0..3 {
        w.cmd(90, SCHRAT as i32, 3, 4, 0, 0);
    }
    for k in 0..3 {
        w.add_unit(KNIGHT, 1, 28.5 + k as f32, 36.5);
    }
    run(&mut w, 1500);
    let jailed: Vec<u32> = w.units.iter().filter(|u| u.task == T_JAIL).map(|u| u.id).collect();
    assert_eq!(jailed.len(), 2, "Zwei Zellen, also zwei Gefangene");
    assert_eq!(w.stats.slain, 1);
    assert!(w.drops.is_empty() && w.units.iter().filter(|u| u.task == T_JAIL).all(|u| w.room[u.at(64)] == R_PRISON));

    // Freilassen steigert die Bekanntheit, sobald der Held draußen ist
    let fame = w.fame;
    assert_eq!(w.cmd(11, jailed[0] as i32, 1, 0, 0, 0), 1);
    run(&mut w, 100);
    assert!((w.fame - fame).abs() < 1.5);
    run(&mut w, 2500);
    assert!(find(&w, jailed[0]).is_none());
    assert!(w.rumours.iter().any(|r| r.why == F_FREED && r.delta >= 2.5));

    // Fressen lassen stillt Hunger
    w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| u.hunger = 90.0);
    assert_eq!(w.cmd(11, jailed[1] as i32, 0, 0, 0, 0), 1);
    w.step(false);
    assert_eq!(w.corpses.len(), 1);
    run(&mut w, 1500);
    assert!(w.corpses.is_empty());
    assert!(w.units.iter().any(|u| creature(u.kind) && u.hunger < 50.0));
    // Zellen sind wieder frei
    assert!((0..64 * 64).all(|t| w.room[t] != R_PRISON || w.store[t] == 0));
}

#[test]
fn sold_prison_sets_heroes_loose() {
    let mut w = quiet(5);
    w.cmd(2, 27, 27, 28, 28, R_PRISON as i32);
    w.step(false);
    let id = w.add_unit(KNIGHT, 1, 27.5, 27.5);
    w.units.last_mut().unwrap().task = T_JAIL;
    run(&mut w, 100);
    assert_eq!(find(&w, id).unwrap().task, T_JAIL);
    w.cmd(3, 27, 27, 28, 28, 0);
    run(&mut w, 3);
    assert!(find(&w, id).unwrap().threat());
}

#[test]
fn gear_has_noticeable_effect() {
    let hits = |tier: u8| {
        let mut w = quiet(9);
        w.units.truncate(1);
        w.stash.clear();
        w.dress_lord();
        if tier > 0 {
            for slot in 0..4 {
                w.stash.push(Item { id: 900 + slot as u32, slot, tier, roll: 50, ..Default::default() });
                w.cmd(12, 900 + slot as i32, 0, 0, 0, 0);
            }
        }
        let hp = w.units[0].max_hp();
        w.cmd(6, 1, 0, 0, 0, 0);
        w.step(false);
        w.add_unit(PALADIN, 3, 33.0, 35.5);
        let mut t = 0;
        while w.units.len() > 1 && t < 5000 {
            let (dx, dz) = (w.units[1].x - w.units[0].x, w.units[1].z - w.units[0].z);
            let l = (dx * dx + dz * dz).sqrt();
            w.units[0].hp = hp;
            let go = if l > 0.4 { 1024.0 } else { 0.0 };
            w.cmd(7, (dx / l * go) as i32, (dz / l * go) as i32, (dx / l * 1024.0) as i32, (dz / l * 1024.0) as i32, (t % 2) as i32);
            w.step(false);
            t += 1;
        }
        (t, hp)
    };
    let (bare, geared) = (hits(0), hits(3));
    assert!(geared.0 * 3 < bare.0 * 2, "ohne {bare:?}, mit {geared:?}");
    assert!(geared.1 > bare.1 + 40.0);
}

#[test]
fn stash_equip_and_sell() {
    let mut w = quiet(9);
    w.stash.clear();
    for (id, tier) in [(900, 1), (901, 3), (902, 2)] {
        w.stash.push(Item { id, slot: 0, tier, roll: 50, ..Default::default() });
    }
    w.cmd(12, 902, 0, 0, 0, 0);
    w.cmd(12, 901, 0, 0, 0, 0);
    assert_eq!(w.stash.iter().filter(|i| i.worn).count(), 1);
    assert_eq!(w.cmd(13, 901, 0, 0, 0, 0), 0, "Getragenes wird nicht verkauft");
    let gold = w.gold();
    assert_eq!(w.cmd(14, 0, 0, 0, 0, 0), 2);
    assert!(w.gold() > gold && w.stash.len() == 1);
}

#[test]
fn peaceful_withdraws_heroes_at_once() {
    let mut w = quiet(5);
    let (x, z) = open_road(&mut w);
    let fame = w.fame;
    for _ in 0..4 {
        w.add_unit(KNIGHT, 1, x, z);
    }
    run(&mut w, 200);
    assert_eq!(w.cmd(15, 0, 1, 0, 0, 0), 1);
    assert!(w.units.iter().all(|u| !u.threat()));
    run(&mut w, 1500);
    assert!(w.units.iter().all(|u| !hero(u.kind)));
    assert!(w.fame < fame + 2.0, "Abzug ist keine Freilassung");
    w.wave_in = 10;
    run(&mut w, 1000);
    assert!(w.units.iter().all(|u| !hero(u.kind)));
}

#[test]
fn difficulty_scales_next_group_only() {
    let group = |d: i32| {
        let mut total = 0.0;
        for seed in 1..12 {
            let mut w = World::wide(seed, 64, false);
            w.fame = 40.0;
            w.cmd(15, d, 0, 0, 0, 0);
            w.wave_in = 1;
            w.step(false);
            let sum = |w: &World| w.units.iter().filter(|u| u.threat()).map(|u| power(u.kind, u.level)).sum::<f32>();
            total += sum(&w) + w.bands[0].rear.iter().map(|&e| power(e as u8, (e >> 8) as u8)).sum::<f32>();
            let before: Vec<(u32, u8)> = w.units.iter().map(|u| (u.id, u.level)).collect();
            w.cmd(15, 4, 1, 0, 0, 0);
            w.step(false);
            assert_eq!(before, w.units.iter().map(|u| (u.id, u.level)).collect::<Vec<_>>(), "Laufende Gruppe bleibt unverändert");
        }
        total
    };
    let v: Vec<f32> = (1..5).map(group).collect();
    assert!(v.windows(2).all(|p| p[1] > p[0] * 1.15), "{v:?}");
}

#[test]
fn adaptive_steps_are_small_and_bounded() {
    let mut w = World::wide(3, 64, false);
    w.cmd(90, SCHRAT as i32, 12, 6, 0, 0);
    let mut last = w.adapt;
    for _ in 0..30 {
        w.units.iter_mut().for_each(|u| (u.hunger, u.mood, u.hp) = (0.0, 90.0, u.max_hp()));
        w.wave_in = 1;
        for _ in 0..3000 {
            w.step(false);
            // Zwei Gruppen können zugleich unterwegs sein, jede Abrechnung zählt für sich
            assert!((w.adapt - last).abs() <= 0.1251, "Sprung von {last} auf {}", w.adapt);
            last = w.adapt;
            if w.bands.is_empty() {
                break;
            }
        }
        let (lo, hi) = DIFF_RANGE[2];
        assert!(w.adapt >= lo && w.adapt <= hi);
    }
}
