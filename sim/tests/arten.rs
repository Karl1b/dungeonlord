use sim::ai::*;
use sim::defs::*;
use sim::trupp::*;
use sim::world::*;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 5000, 0, 0, 0, 0);
    w.step(false);
    w
}
fn put(w: &mut World, k: u8, lv: u8, x: f32, z: f32) -> u32 {
    w.add_unit(k, lv, x, z)
}
fn get(w: &World, id: u32) -> Option<&Unit> {
    w.units.iter().find(|u| u.id == id)
}
/// Gang vom Herzsaal nach Westen bis x = 12, Falle auf halber Strecke
fn corridor(w: &mut World, trap: u8) -> usize {
    for x in 12..27 {
        w.set_tile(32 * 64 + x, CLAIMED);
        w.set_tile(31 * 64 + x, ROCK);
        w.set_tile(33 * 64 + x, ROCK);
    }
    let t = 32 * 64 + 19;
    w.trap[t] = trap;
    w.trap_t[t] = 0;
    w.step(false);
    t
}

#[test]
fn all_new_kinds_fight_and_fall() {
    for (k, foe) in [(ORK, KNIGHT), (HEXE, KNIGHT), (NACHTMAHR, KNIGHT), (SOLDIER, SCHRAT), (RITTER, SCHRAT), (PRIEST, SCHRAT), (ANGEL, SCHRAT), (ARCHANGEL, SCHRAT)] {
        let mut w = hall();
        let a = put(&mut w, k, 2, 29.5, 36.5);
        let b = put(&mut w, foe, 1, 31.5, 36.5);
        let full = get(&w, b).unwrap().hp;
        for _ in 0..1200 {
            w.step(false);
        }
        let hurt = get(&w, b).is_none_or(|u| u.hp < full || u.task == T_DOWN);
        assert!(hurt || get(&w, a).is_none(), "Art {k} hat nie getroffen");
    }
}

#[test]
fn nightmare_scares_the_weak_but_not_the_holy() {
    let mut w = hall();
    put(&mut w, NACHTMAHR, 9, 30.5, 36.5);
    let id = put(&mut w, KNIGHT, 1, 31.5, 36.5);
    let holy = put(&mut w, PALADIN, 1, 32.5, 36.5);
    let mut scared = false;
    for _ in 0..600 {
        w.step(false);
        scared |= get(&w, id).is_some_and(|u| u.fear > 0);
        assert!(get(&w, holy).is_none_or(|u| u.fear == 0));
    }
    assert!(scared);
}

#[test]
fn archangel_calls_the_fallen_back() {
    let mut w = hall();
    w.cmd(2, 27, 27, 30, 30, R_PRISON as i32);
    let id = put(&mut w, KNIGHT, 1, 28.5, 36.5);
    put(&mut w, ARCHANGEL, 1, 29.5, 36.5);
    w.units.iter_mut().find(|u| u.id == id).unwrap().hp = -5.0;
    w.step(false);
    assert_eq!(get(&w, id).unwrap().task, T_DOWN);
    for _ in 0..30 {
        w.step(false);
    }
    assert!(get(&w, id).is_some_and(|u| u.threat() && u.usage & RISEN != 0));
}

#[test]
fn heroes_learn_traps_and_thieves_disarm_them() {
    let mut w = hall();
    let t = corridor(&mut w, TR_SPIKE);
    let id = put(&mut w, KNIGHT, 1, 13.5, 32.5);
    for _ in 0..200 {
        w.step(false);
    }
    assert!(w.known[t] > 0 && get(&w, id).unwrap().hp < 100.0);
    let mut w = hall();
    let t = corridor(&mut w, TR_FIRE);
    w.cmd(2, 28, 32, 30, 34, R_TREASURY as i32);
    w.store[32 * 64 + 28] = 200;
    w.learn_trap(t);
    let id = put(&mut w, THIEF, 3, 13.5, 32.5);
    let full = get(&w, id).unwrap().hp;
    let mut done = false;
    for _ in 0..400 {
        w.step(false);
        done |= w.trap_t[t] >= WRECK;
        if done {
            break;
        }
    }
    assert!(done && get(&w, id).unwrap().hp == full);
}

#[test]
fn angels_fly_over_traps() {
    let mut w = hall();
    let t = corridor(&mut w, TR_SPIKE);
    put(&mut w, ANGEL, 1, 13.5, 32.5);
    for _ in 0..250 {
        w.step(false);
    }
    assert_eq!(w.known[t], 0);
}

#[test]
fn beaten_heroes_run_home() {
    let mut w = hall();
    corridor(&mut w, 0);
    // Treppe an das Ende des Gangs legen
    w.set_tile(32 * 64 + 12, STAIRS);
    w.bands.push(Band { size: 6, ..Default::default() });
    let id = put(&mut w, KNIGHT, 1, 22.5, 32.5);
    w.units.last_mut().unwrap().hp = 20.0;
    let fame = w.fame;
    for _ in 0..900 {
        w.step(false);
        if get(&w, id).is_none() {
            break;
        }
    }
    assert!(get(&w, id).is_none() && w.fame > fame && w.stats.slain == 0);
}

#[test]
fn creatures_gather_at_the_banner() {
    let mut w = hall();
    let ids: Vec<u32> = (0..6).map(|k| put(&mut w, if k % 2 == 0 { ORK } else { SCHRAT }, 1, 28.5 + k as f32, 36.5)).collect();
    assert_eq!(w.cmd(21, 28, 28, 0, 0, 0), 1);
    for _ in 0..500 {
        w.step(false);
    }
    for id in &ids {
        let u = get(&w, *id).unwrap();
        assert!((u.x - 28.5).abs() + (u.z - 28.5).abs() < 5.0, "{} steht bei {} {}", u.kind, u.x, u.z);
    }
    let mut copy = World::load(w.save(), false).unwrap();
    assert_eq!(copy.banner, w.banner);
    assert_eq!(copy.cmd(21, -1, 0, 0, 0, 0), 1);
    assert_eq!(copy.banner, 0);
}

#[test]
fn lord_does_not_walk_through_furniture() {
    let mut w = hall();
    w.cmd(2, 28, 28, 30, 30, R_TORTURE as i32);
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    let t = (28..31).flat_map(|z| (28..31).map(move |x| z * 64 + x)).find(|&t| w.device(t)).unwrap();
    let (x, z, r) = w.furniture(t).unwrap();
    (w.units[0].x, w.units[0].z) = (x, z + 0.75);
    for _ in 0..60 {
        w.cmd(7, 0, -1024, 0, -1024, 0);
        w.step(false);
        let u = &w.units[0];
        assert!((u.x - x).hypot(u.z - z) > r * 0.8, "steckt im Gerät");
    }
}

#[test]
fn high_fame_brings_the_new_heroes() {
    let mut seen = std::collections::BTreeSet::new();
    for seed in 0..14 {
        let mut w = World::wide(seed, 64, false);
        w.fame = 90.0;
        w.wave_in = 1;
        w.step(false);
        w.step(false);
        assert!(w.units.iter().filter(|u| u.kind == ARCHANGEL).count() <= 1);
        seen.extend(w.units.iter().filter(|u| hero(u.kind)).map(|u| u.kind));
    }
    for k in [SOLDIER, RITTER, PRIEST, ANGEL, ARCHANGEL] {
        assert!(seen.contains(&k), "Klasse {k} kam nie: {seen:?}");
    }
}
