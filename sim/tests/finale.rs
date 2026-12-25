use sim::defs::*;
use sim::trupp::*;
use sim::kampf::*;
use sim::world::*;

fn lead(w: &mut World, id: u32) {
    w.units.iter_mut().find(|u| u.id == id).unwrap().band = 99;
    w.bands.push(Band { no: 99, leader: id, size: 2, ..Default::default() });
}
fn duel() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    w
}

#[test]
fn leader_dies_in_a_scene_and_nobody_gets_hurt_meanwhile() {
    let mut w = duel();
    w.cmd(2, 27, 27, 28, 28, R_PRISON as i32);
    let (x, z) = (w.units[0].x, w.units[0].z);
    let boss = w.add_unit(RITTER, 1, x, z + 0.5);
    let other = w.add_unit(KNIGHT, 1, x + 1.0, z + 1.0);
    lead(&mut w, boss);
    let mut us = std::mem::take(&mut w.units);
    let me = us[0].id;
    let j = us.iter().position(|u| u.id == boss).unwrap();
    w.hurt(&mut us, j, 9999.0, me);
    w.units = us;
    assert!(w.finale.n > 0);
    let (n, hp) = (w.finale.n, w.units[0].hp);
    let k = w.units.iter().find(|u| u.id == other).unwrap().hp;
    let mut gore = 0;
    for t in 1..n {
        w.step(false);
        let v = w.units.iter().find(|u| u.id == boss).expect("lebt bis zum Schluss");
        assert!(v.hp > 0.0 && v.act == C_DOOM && w.units[0].act == C_GLORY, "Tick {t}");
        assert!(w.units[0].hp >= hp && w.units.iter().find(|u| u.id == other).unwrap().hp >= k);
        gore += w.events.drain(..).filter(|e| e.code == E_GORE).count();
    }
    // Mitten in der Szene gespeichert geht sie weiter
    let mut w = World::load(w.save(), false).unwrap();
    w.step(false);
    assert!(w.finale.n == 0 && !w.units.iter().any(|u| u.id == boss) && !w.leads(boss));
    assert!(gore >= 2 && w.stats.caught == 0 && w.corpses.len() == 1);
    assert!(w.events.iter().any(|e| e.code == E_LEADER));
}

#[test]
fn lord_is_executed_and_can_fetch_his_experience() {
    let mut w = duel();
    let (x, z) = (w.units[0].x, w.units[0].z);
    let k = w.add_unit(PALADIN, 3, x, z + 0.5);
    w.units[0].exp = 7.0;
    let mut us = std::mem::take(&mut w.units);
    w.hurt(&mut us, 0, 9999.0, k);
    w.units = us;
    assert_eq!(w.finale.style, 8);
    for _ in 0..w.finale.n {
        assert_eq!(w.lord.state, EGO);
        w.step(false);
    }
    assert_eq!(w.lord.state, DEAD);
    assert_eq!(w.units[0].exp, 0.0);
    w.units.retain(|u| u.id != k);
    while w.lord.state == DEAD {
        w.step(false);
    }
    assert_eq!(w.units[0].exp, 0.0, "Verlorene Erfahrung kommt nicht zurück");
}

#[test]
fn no_scene_for_the_rank_and_file_or_from_afar() {
    let mut w = duel();
    let (x, z) = (w.units[0].x, w.units[0].z);
    let a = w.add_unit(KNIGHT, 1, x, z + 0.5);
    let b = w.add_unit(KNIGHT, 1, x, z + 1.8);
    lead(&mut w, b);
    let mut us = std::mem::take(&mut w.units);
    let me = us[0].id;
    for id in [a, b] {
        let j = us.iter().position(|u| u.id == id).unwrap();
        w.hurt(&mut us, j, 9999.0, me);
        assert!(w.finale.n == 0 && us[j].hp <= 0.0);
    }
    w.units = us;
}

#[test]
fn every_wave_has_a_leader() {
    for seed in 0..8 {
        let mut w = World::wide(seed, 64, false);
        w.fame = seed as f32 * 10.0;
        w.wave_in = 1;
        w.step(false);
        w.step(false);
        let u = w.units.iter().find(|u| w.leads(u.id)).expect("Anführer");
        assert!(u.threat() && (u.kind != THIEF || w.bands[0].size == 1));
    }
}

#[test]
fn heavy_load_slows_the_roll() {
    use sim::beute::Item;
    let mut w = duel();
    assert_eq!(w.units[0].perk.burden(), 0);
    for (slot, name) in [(0, 1), (1, 0), (2, 0), (4, 0), (5, 0), (7, 0)] {
        w.stash.push(Item { id: 900 + slot as u32, slot, tier: 5, name, worn: true, ..Default::default() });
    }
    w.dress_lord();
    assert_eq!(w.units[0].perk.burden(), 2);
    assert!(w.units[0].roll().1 > ROLLS[0].1);
}

#[test]
fn spells_finish_from_afar_but_arrows_do_not() {
    for (kind, scene) in [(MAGE, true), (ARCHER, false)] {
        let mut w = duel();
        let (x, z) = (w.units[0].x, w.units[0].z);
        let k = w.add_unit(kind, 3, x, z + 1.8);
        let mut us = std::mem::take(&mut w.units);
        w.hurt(&mut us, 0, 9999.0, k);
        w.units = us;
        assert_eq!(w.finale.n > 0, scene);
        if scene {
            assert!(((w.units[0].z - z).abs()) < 0.01);
        }
    }
}
