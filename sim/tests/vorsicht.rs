//! Kreaturen sind vorsichtig, bis das Herz ruft.
use sim::ai::*;
use sim::defs::*;
use sim::world::*;

/// Herzsaal mit langem Gang nach Osten und zwölf Kreaturen darin
fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    for x in 38..58 {
        for z in 30..35 { w.set_tile(z * 64 + x, CLAIMED); }
    }
    w.refresh(false);
    for k in [SCHRAT, DAEMON, ROSTKNECHT, SCHURKE] {
        w.cmd(90, k as i32, 3, 3, 0, 0);
    }
    for (k, u) in w.units.iter_mut().filter(|u| creature(u.kind)).enumerate() {
        (u.x, u.z, u.vow, u.nature) = (45.5 + (k % 4) as f32, 30.7 + (k / 4) as f32 * 1.4, 0, (0, 0));
    }
    w
}
fn pin(w: &mut World, id: u32, x: f32, z: f32) {
    let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
    (u.x, u.z, u.hp, u.task, u.think, u.cd) = (x, z, 5000.0, T_MARCH, 50, 50);
}
fn fighters(w: &World) -> usize {
    w.units.iter().filter(|u| creature(u.kind) && u.task == T_FIGHT).count()
}

#[test]
fn only_a_few_dare_a_skirmish() {
    let mut w = hall();
    let id = w.add_unit(KNIGHT, 3, 52.5, 32.5);
    let (mut most, mut sum) = (0, 0);
    for t in 0..1200 {
        pin(&mut w, id, 52.5, 32.5);
        w.step(false);
        assert!(!w.danger);
        if t >= 100 {
            most = most.max(fighters(&w));
            sum += fighters(&w);
        }
    }
    println!("höchstens {most}, im Mittel {:.2}", sum as f32 / 1100.0);
    assert!(most <= 4, "{most} stürmen los");
    let far = w.units.iter().filter(|u| creature(u.kind) && (u.x - 52.5).hypot(u.z - 32.5) > 5.5).count();
    assert!(far >= 8, "nur {far} halten Abstand");
}

#[test]
fn the_call_brings_everyone_and_lasts() {
    let mut w = hall();
    let id = w.add_unit(KNIGHT, 3, 36.5, 32.5);
    for _ in 0..60 {
        pin(&mut w, id, 36.5, 32.5);
        w.step(false);
    }
    assert!(w.danger && fighters(&w) >= 11, "{}", fighters(&w));
    // Ein paar Schritte zurückgedrängt, trotzdem lassen sie nicht ab
    for _ in 0..300 {
        pin(&mut w, id, 41.5, 32.5);
        w.step(false);
    }
    assert!(w.danger && fighters(&w) >= 11, "{}", fighters(&w));
    // Wühler halten sich heraus, bis das Herz halb zerstört ist
    let diggers = |w: &World| w.units.iter().filter(|u| u.kind == WORKER && u.task == T_FIGHT).count();
    assert_eq!(diggers(&w), 0);
    w.heart_hp = w.heart_max() * 0.49;
    for _ in 0..60 {
        pin(&mut w, id, 36.5, 32.5);
        w.step(false);
    }
    assert!(diggers(&w) > 0);
    for _ in 0..200 {
        pin(&mut w, id, 56.5, 32.5);
        w.step(false);
    }
    assert!(!w.danger);
}

#[test]
fn the_call_ignores_stragglers() {
    let mut w = hall();
    let near = w.add_unit(KNIGHT, 3, 36.5, 32.5);
    let late = w.add_unit(KNIGHT, 3, 56.5, 32.5);
    for _ in 0..60 {
        pin(&mut w, near, 36.5, 32.5);
        pin(&mut w, late, 56.5, 32.5);
        w.step(false);
    }
    assert!(w.units.iter().filter(|u| creature(u.kind) && u.target == near).count() >= 11);
}

#[test]
fn guards_at_the_banner_hold_their_ground() {
    let mut w = hall();
    w.banner = 32 * 64 + 47;
    let id = w.add_unit(KNIGHT, 1, 51.5, 32.5);
    for _ in 0..30 {
        pin(&mut w, id, 51.5, 32.5);
        // Gewöhnliche Lebenskraft, sonst gilt er als Übermacht
        let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
        u.hp = u.max_hp();
        w.step(false);
    }
    let tasks: Vec<u8> = w.units.iter().filter(|u| creature(u.kind)).map(|u| u.task).collect();
    // Mehr als bei einem Scharmützel, und niemand läuft davon
    assert!(!w.danger && fighters(&w) >= 8 && !tasks.contains(&T_FLEE), "{tasks:?}");
}
