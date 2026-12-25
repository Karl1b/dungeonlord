use sim::ai::*;
use sim::beute::*;
use sim::defs::*;
use sim::element::*;

use sim::kampf::*;
use sim::trupp::Band;
use sim::wirtschaft::*;
use sim::world::*;

/// Leerer Saal, Uhr angehalten
fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.heart_gold = 1400;
    w.parts = 60.0;
    w
}
/// Gang mit Mauern oben und unten von x 8 bis 24 in Zeile 32
fn corridor(w: &mut World) {
    for x in 7..28 {
        for z in 30..35 {
            w.map[z * 64 + x] = if z == 32 && x > 7 { CLAIMED } else { ROCK };
        }
    }
    w.set_tile(32 * 64 + 20, CLAIMED);
    w.step(false);
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
fn build(w: &mut World, x: i32, z: i32, k: u8) -> usize {
    assert_eq!(w.cmd(16, x, z, x, z, k as i32), 1);
    let t = z as usize * 64 + x as usize;
    w.trap_t[t] = 0;
    t
}
fn codes(w: &mut World) -> Vec<u8> {
    w.events.drain(..).map(|e| e.code).collect()
}

#[test]
fn turrets_shoot_down_the_line() {
    for (k, d) in [(TR_BALL, 5.0), (TR_CANNON, 6.0), (TR_BOLT, 2.5)] {
        let mut w = hall();
        corridor(&mut w);
        build(&mut w, 20, 32, k);
        let id = w.add_unit(PALADIN, 3, 20.5 - d, 32.5);
        w.units.last_mut().unwrap().ward_trap = 0.0;
        let hp = unit(&w, id).hp;
        let mut seen = vec![];
        for _ in 0..30 {
            w.step(false);
            seen.extend(codes(&mut w));
        }
        assert!(unit(&w, id).hp < hp - 15.0, "Falle {k}: {}", unit(&w, id).hp);
        assert!(seen.contains(&E_TRAP) && seen.contains(&match k { TR_BALL => E_BOOM, TR_BOLT => E_ARC, _ => E_SMASH }), "{k} {seen:?}");
        if k == TR_CANNON {
            // Bis zur Mauer am Ende des Gangs, dort betäubt
            assert!(unit(&w, id).x < 9.2 && unit(&w, id).act == C_DOWN, "{} {}", unit(&w, id).x, unit(&w, id).act);
        }
    }
}

#[test]
fn ice_slows_friend_and_foe_but_only_foes_trigger_it() {
    let mut w = hall();
    let t = build(&mut w, 28, 35, TR_ICE);
    let pal = w.add_unit(ORK, 1, 28.5, 35.5);
    for _ in 0..5 { w.step(false); }
    assert!(w.trap_t[t] == 0 && unit(&w, pal).slow == 0);
    let foe = w.add_unit(KNIGHT, 1, 28.5, 35.6);
    w.step(false);
    assert!(unit(&w, foe).slow > 100 && unit(&w, pal).slow > 100 && w.trap_t[t] > 0);
    assert!(unit(&w, pal).hp >= unit(&w, pal).max_hp() - 20.0);
}

#[test]
fn wrecked_traps_and_doors_are_paid_for_again() {
    let mut w = hall();
    corridor(&mut w);
    let t = build(&mut w, 20, 32, TR_DOOR);
    w.set_tile(t, DOOR);
    w.wreck(t);
    w.set_tile(t, CLAIMED);
    let (gold, parts) = (w.gold(), w.parts);
    for _ in 0..400 { w.step(false); }
    assert!(w.map[t] == DOOR && w.trap[t] == TR_DOOR, "Tür steht wieder");
    assert!(w.gold() == gold - 40 && w.parts == parts - 2.0);
    // Ohne Bauteile bleibt der Schutt liegen
    let t = build(&mut w, 28, 35, TR_CANNON);
    w.parts = 1.0;
    w.wreck(t);
    for _ in 0..60 { w.step(false); }
    assert!(w.trap_t[t] == WRECK && codes(&mut w).contains(&E_LACK));
    w.parts = 8.0;
    for _ in 0..400 { w.step(false); }
    assert!(w.trap_stands(t) && w.parts < 1.0);
}

#[test]
fn elements_burn_freeze_and_jump() {
    let mut w = hall();
    let a = w.add_unit(KNIGHT, 5, 30.5, 36.5);
    let b = w.add_unit(KNIGHT, 5, 31.2, 36.5);
    let mut us = std::mem::take(&mut w.units);
    let i = us.iter().position(|u| u.id == a).unwrap();
    w.sear(&mut us, i, 10.0, 0, FIRE);
    assert!(us[i].burn > 0);
    w.sear(&mut us, i, 10.0, 0, BOLT);
    assert!(us[i + 1].hp < us[i + 1].max_hp(), "springt über");
    for _ in 0..3 { w.sear(&mut us, i, 5.0, 0, ICE); }
    assert!(us[i].act == C_STAGGER && us[i].slow > 0);
    // Schutz des Trupps
    (us[i].ward_el, us[i].ward) = (FIRE, 0.65);
    assert!(us[i].weak(FIRE) < 0.4 && us[i].weak(ICE) > 1.2 && us[i].weak(PHYS) == 1.0);
    w.units = us;
    let hp = unit(&w, a).hp;
    for _ in 0..30 { w.step(false); }
    assert!(unit(&w, a).hp < hp, "brennt nach");
    let _ = b;
}

#[test]
fn waves_carry_an_element_and_drop_it() {
    let mut w = World::wide(9, 64, false);
    w.fame = 60.0;
    let mut kinds = [0; 4];
    for _ in 0..40 {
        w.wave_in = 1;
        w.nemesis = 0;
        w.bands.clear();
        w.units.truncate(1);
        w.step(false);
        let b = w.bands.last().unwrap().clone();
        kinds[b.elem as usize] += 1;
        let team: Vec<&Unit> = w.units.iter().filter(|u| u.band == b.no).collect();
        assert!(team.iter().all(|u| u.elem == 0 || u.elem == b.elem));
        if b.elem > 0 {
            let boss = team.iter().find(|u| u.id == b.leader).unwrap();
            assert!(boss.elem == b.elem && team.iter().all(|u| u.epow <= boss.epow + 0.2));
        }
    }
    assert!(kinds[1..].iter().all(|&k| k > 3), "{kinds:?}");
    // Der Anführer lässt meist etwas Passendes fallen
    let (mut fits, mut all) = (0, 0);
    for k in 0..60 {
        let id = w.add_unit(KNIGHT, 4, 30.5, 36.5);
        let u = w.units.last_mut().unwrap();
        (u.elem, u.epow, u.hp, u.rng) = (ICE, 0.5, 0.0, 77 + k);
        w.drops.clear();
        w.step(false);
        for d in w.drops.iter().filter(|d| d.kind == G_ITEM) {
            all += 1;
            fits += (d.item.elem == ICE) as u32;
        }
        w.units.retain(|u| u.id != id);
    }
    assert!(all > 35 && fits * 2 > all, "{fits} von {all}");
}

#[test]
fn elemental_gear_counts() {
    let mut p = Item { id: 1, slot: 0, tier: 4, elem: BOLT, power: 80, ..Default::default() };
    let q = Perk::of([p].iter());
    assert!(q.elem == BOLT && q.epow > 0.4);
    p.slot = 2;
    let q = Perk::of([p, p].iter());
    assert!(q.elem == 0 && q.ward[3] > 0.25 && q.ward[1] == 0.0);
}

#[test]
fn heroes_free_prisoners_and_take_gold() {
    let mut w = hall();
    w.cmd(2, 27, 27, 28, 28, R_PRISON as i32);
    w.cmd(2, 35, 27, 36, 28, R_TREASURY as i32);
    for z in [27, 28] { for x in [35, 36] { w.store[z * 64 + x] = 200; } }
    let c = w.add_unit(KNIGHT, 2, 27.5, 27.5);
    let u = w.units.last_mut().unwrap();
    u.task = T_JAIL;
    w.store[27 * 64 + 27] = 1 + KNIGHT as u16;
    w.units.retain(|u| u.kind != WORKER);
    w.lord.state = SEAT;
    let ids: Vec<u32> = (0..12).map(|k| w.add_unit(SOLDIER, 2, 29.6 + 0.4 * k as f32, 28.5)).collect();
    ids.iter().for_each(|&i| w.units.iter_mut().find(|u| u.id == i).unwrap().band = 1);
    w.bands.push(Band { no: 1, leader: ids[0], size: 12, ..Default::default() });
    let own = w.claimed;
    let mut seen = vec![];
    for _ in 0..500 {
        w.step(false);
        w.heart_hp = 2500.0;
        seen.extend(codes(&mut w));
    }
    assert!(seen.contains(&E_RESCUED) && seen.contains(&E_GRAB), "{seen:?}");
    assert!(w.units.iter().find(|u| u.id == c).is_none_or(|u| u.task != T_JAIL));
    assert_eq!(w.claimed, own, "Helden erobern kein Gebiet zurück");
}

#[test]
fn tavern_life_costs_their_wages() {
    let mut w = hall();
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.cmd(2, 24, 24, 29, 28, R_TAVERN as i32);
    w.step(false);
    for t in 0..w.store.len() { if w.bar_store(t) { w.store[t] = 8 + 4 * 256; } }
    for k in 0..6 {
        w.add_unit(ORK, 1, 28.0 + 0.4 * k as f32, 35.5);
        let u = w.units.last_mut().unwrap();
        (u.purse, u.hunger, u.tired) = (60, 10.0, 5.0);
    }
    let (mut at, mut served, mut dice, mut total) = (0, 0, 0, 0);
    for t in 0..6000 {
        w.step(false);
        if t % 50 == 0 {
            total += 6;
            at += w.units.iter().filter(|u| u.kind == ORK && matches!(u.task, T_LOUNGE | T_DINE | T_PARTY)).count();
        }
        for e in w.events.drain(..) {
            served += (e.code == E_SERVE) as u32;
            dice += (e.code == E_DICE) as u32;
        }
    }
    assert!(at * 100 / total >= 35, "nur {at} von {total} in der Wirtschaft");
    assert!(served > 8 && dice > 2 && w.stats.tavern > 40, "{served} {dice} {}", w.stats.tavern);
}

#[test]
fn every_weapon_has_its_art_and_the_world_waits_for_scenes() {
    for class in 0..5u8 {
        let mut w = hall();
        w.cmd(6, 1, 0, 0, 0, 0);
        let mut it = Item { id: 900, slot: 0, tier: 3, name: class as u16, worn: true, ..Default::default() };
        it.roll = 50;
        w.stash.retain(|i| i.slot != 0);
        w.stash.push(it);
        w.dress_lord();
        w.step(false);
        let (x, z) = (w.units[0].x, w.units[0].z);
        let id = w.add_unit(PALADIN, 6, x, z + 0.8);
        let hp = unit(&w, id).hp;
        // Blick nach unten, Waffenkunst
        w.cmd(7, 0, 0, 0, 1024, 2048);
        w.step(false);
        w.cmd(7, 0, 0, 0, 1024, 0);
        assert_eq!(w.units[0].mv, special(class, 3), "Klasse {class}");
        for _ in 0..30 { w.step(false); }
        assert!(unit(&w, id).hp < hp && w.lord.mana < 90.0, "Klasse {class}");
    }
    // Vierter Hieb der Folge
    let mut w = hall();
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    let class = w.units[0].perk.class.min(4);
    let mut used = vec![];
    for t in 0..120 {
        w.cmd(7, 0, 0, 0, 0, if t % 2 == 0 { 1 } else { 0 });
        w.units[0].stam = 100.0;
        w.step(false);
        if used.last() != Some(&w.units[0].mv) { used.push(w.units[0].mv); }
    }
    assert!(used.contains(&special(class, 0)), "{used:?}");
}

/// Dauerlauf mit allem auf einmal: alle Räume, Fallen, Heldenarten, Elemente, Waffenkünste, Laden mitten im Geschehen
#[test]
fn long_run_with_everything() {
    #[cfg(feature = "threads")]
    {
        sim::par::init(3);
        (0..3).for_each(|_| drop(std::thread::spawn(sim::par::run_thread)));
    }
    for seed in 1..std::env::var("KARTEN").ok().and_then(|v| v.parse().ok()).unwrap_or(9u32) {
        let mut w = World::wide(seed, 64, false);
        w.fancy = seed % 4 == 1;
        let mut r = seed * 7919 | 1;
        for x in 24..42 {
            for z in 24..42 {
                if w.map[z * 64 + x] < FLOOR {
                    w.set_tile(z * 64 + x, CLAIMED);
                }
            }
        }
        for t in 0..14_000u32 {
            let mut d = |n: u32| (rng(&mut r) % n) as i32;
            if t % 150 == 0 {
                (w.parts, w.heart_gold) = (80.0, 4000);
                let (x, z) = (d(18) + 23, d(18) + 23);
                w.cmd(16, x, z, x + d(3), z + d(3), 1 + d(9));
                let (x, z) = (d(18) + 23, d(18) + 23);
                w.cmd(2, x, z, x + 2, z + 2, 1 + d(15));
                w.cmd(84, d(6), d(6), d(100), d(2000), 0);
                w.to_bar = d(2) == 0;
                w.cmd(27, 0, 0, 0, 0, 0);
                w.cmd(5, (d(18) + 23) * 256, (d(18) + 23) * 256, 0, 0, 0);
                w.cmd(87, 0, 0, 0, 0, 0);
            }
            if t % 700 == 0 && w.units.len() < 60 {
                w.cmd(90, 16 + d(12), 1 + d(5), 1 + d(9), 0, 0);
                w.cmd(90, 2 + d(12), 1 + d(3), 1 + d(9), 0, 0);
                w.cmd(95, 16 + d(12), 1 + d(3), 1 + d(5), 0, 0);
                w.cmd(89, d(4), d(100), 0, 0, 0);
                w.cmd(98, 5 + d(90), 100, 0, 0, 0);
                w.cmd(88, 100, d(90), 0, 0, 0);
                w.cmd(94, d(9), 1 + d(5), d(3), d(4), 0);
            }
            if t % 1100 == 0 {
                w.cmd(6, d(2), 0, 0, 0, 0);
                let x = d(18) + 23;
                w.cmd(3, x, 24, x + 1, 41, 0);
                if let Some(i) = w.stash.last().map(|i| i.id) {
                    w.cmd(12, i as i32, 0, 0, 0, 0);
                }
            }
            if t % 7 == 0 {
                w.cmd(7, d(2048) - 1024, d(2048) - 1024, d(2048) - 1024, 1024, d(4096));
            }
            w.heart_hp = HEART_HP;
            w.step(true);
            if t % 97 == 0 {
                let a = w.save();
                w = World::load(a, false).unwrap_or_else(|| panic!("Spielstand unlesbar, Karte {seed}, Tick {t}"));
                w.fancy = seed % 4 == 1;
            }
            for u in &w.units {
                assert!(u.x.is_finite() && u.z.is_finite() && u.hp.is_finite(), "Karte {seed}, Tick {t}, Art {}", u.kind);
            }
            assert!(w.finale.n == 0 || w.finale.t <= w.finale.n);
            w.events.clear();
        }
    }
}
