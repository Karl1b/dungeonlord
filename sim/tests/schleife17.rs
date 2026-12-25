use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::kraut::*;
use sim::world::*;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(85, 8, 0, 0, 0, 0);
    w
}

/// Zehn Todfeinde auf engem Raum, zehn Minuten lang. smokers: so viele rauchen alle drei Minuten eine Tüte.
fn brawls(smokers: usize, fine: bool) -> usize {
    let mut w = hall();
    let ids: Vec<u32> = (0..10).map(|i| w.add_unit(if i % 2 == 0 { SCHRAT } else { MORCHLING }, 3, 28.0 + (i % 5) as f32 * 0.9, 36.0 + (i / 5) as f32 * 0.9)).collect();
    let mut n = 0;
    for t in 0..20 * 600 {
        for (k, &id) in ids.iter().enumerate() {
            let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
            (u.hunger, u.tired, u.hp, u.leaving, u.spite) = (5.0, 5.0, u.max_hp(), false, 0.0);
            if t % 40 == 0 && u.task != T_QUARREL {
                (u.x, u.z) = (28.0 + (k % 5) as f32 * 0.9, 36.0 + (k / 5) as f32 * 0.9);
                u.bonds = ids.iter().filter(|&&o| o != id).map(|&o| Bond { id: o, v: -90 }).collect();
            }
            if k < smokers && t % 3600 == 20 {
                World::puff(u, fine);
            }
        }
        w.step(false);
        n += w.events.drain(..).filter(|e| e.code == E_QUARREL).count();
    }
    n
}

#[test]
fn kraut_ends_most_brawls_even_for_bystanders() {
    let (none, some, all) = (brawls(0, false), brawls(3, false), brawls(10, false));
    println!("Schlägereien ohne Kraut {none}, drei von zehn rauchen {some}, alle rauchen {all}");
    assert!(none > 8 && some * 2 < none && all * 8 < none, "{none} {some} {all}");
}

#[test]
fn premium_cheers_up_more_and_calm_outlasts_the_high() {
    let (mut a, mut b) = (Unit { kind: ORK, mood: 40.0, spite: 50.0, ..Default::default() }, Unit { kind: ORK, mood: 40.0, spite: 50.0, ..Default::default() });
    World::puff(&mut a, false);
    World::puff(&mut b, true);
    assert!(a.mood >= 60.0 && b.mood > a.mood + 8.0 && b.spite < a.spite && b.mellow > a.mellow);
    while a.high > 0 {
        World::stoned(&mut a);
    }
    assert!(a.mood > 80.0 && a.mellow > 20 * 120, "{} {}", a.mood, a.mellow);
}
