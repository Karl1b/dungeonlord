use sim::defs::*;
use sim::world::*;

#[test]
fn nemesis_leads_every_seventh_group_and_leaves_a_trophy() {
    let mut w = World::wide(5, 64, false);
    w.wave_no = NEMESIS_EVERY - 1;
    w.wave_in = 1;
    w.step(false);
    let boss = w.units.iter().find(|u| u.id == w.nemesis).expect("Erzfeind fehlt").clone();
    assert!(boss.hp > def(boss.kind).hp * level_factor(boss.level) * 1.7);
    w.units.iter_mut().filter(|u| hero(u.kind)).for_each(|u| u.hp = 0.0);
    w.step(false);
    assert_eq!((w.trophies, w.nemeses, w.nemesis), (1, 1, 0));
    assert!(!w.drops.is_empty(), "Erzfeind lässt immer Ausrüstung fallen");
}

#[test]
fn heart_neither_levels_nor_fights_but_heals() {
    let mut w = World::wide(5, 64, false);
    w.trophies = 3;
    w.cmd(91, 9000, 0, 0, 0, 0);
    assert_eq!(w.cmd(17, 0, 0, 0, 0, 0), 0);
    w.wave_in = u32::MAX;
    w.units.retain(|u| u.kind == LORD);
    w.heart_hp = 1000.0;
    let id = w.add_unit(KNIGHT, 1, 38.0, 32.5);
    for _ in 0..200 {
        (w.units[1].x, w.units[1].z, w.units[1].think) = (38.0, 32.5, 9);
        w.step(false);
    }
    let u = w.units.iter().find(|u| u.id == id).unwrap();
    assert!(u.hp >= u.max_hp() && w.shots.is_empty(), "das Herz wehrt sich nicht");
    assert!(w.heart_hp > 1010.0 && w.heart_max() == HEART_HP);
}

#[test]
fn unreachable_marks_are_found() {
    let mut w = World::wide(5, 64, false);
    // Einzelnes Feld mitten in der Erde: unerreichbar. Mit Zugang erreichbar.
    for x in 38..46 {
        w.set_tile(32 * 64 + x, EARTH);
    }
    w.refresh(false);
    w.cmd(1, 44, 32, 44, 32, 1);
    assert_eq!(w.unreachable(), vec![32 * 64 + 44]);
    w.cmd(1, 38, 32, 43, 32, 1);
    assert!(w.unreachable().is_empty());
    w.set_tile(32 * 64 + 40, ROCK);
    w.refresh(false);
    assert_eq!(w.unreachable().len(), 4);
}
