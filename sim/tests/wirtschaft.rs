use sim::ai::*;
use sim::defs::*;
use sim::world::*;

fn quiet() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.cmd(90, WORKER as i32, 4, 1, 0, 0);
    w
}
fn run(w: &mut World, t: u32) {
    for _ in 0..t {
        w.step(false);
    }
}
/// Speisekammer unten links, Wirtschaft unten rechts, Garten oben links
fn kitchen(w: &mut World) {
    w.cmd(2, 27, 27, 29, 29, R_FARM as i32);
    w.cmd(2, 27, 35, 29, 37, R_PANTRY as i32);
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(2, 35, 35, 39, 40, R_TAVERN as i32);
    w.step(false);
}

#[test]
fn mushrooms_travel_from_garden_to_table_and_gold_comes_back() {
    let mut w = quiet();
    kitchen(&mut w);
    let mut seen = [false; 3];
    for _ in 0..9000 {
        w.step(false);
        for u in w.units.iter().filter(|u| u.kind == WORKER) {
            if let Some(p) = u.pack.first() {
                seen[0] |= p.kind == G_SHROOM && !p.dish;
                seen[1] |= p.kind == G_SHROOM && p.dish;
            }
            seen[2] |= u.task == T_COOK;
        }
    }
    assert!(seen[0], "Pilze werden getragen");
    // Ohne Gäste wird kaum gekocht, mit ihnen schon
    w.cmd(90, SCHRAT as i32, 3, 1, 0, 0);
    w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.hunger, u.purse) = (40.0, 60));
    let (mut fed, mut paid) = (0, false);
    for _ in 0..6000 {
        w.step(false);
        paid |= w.units.iter().any(|u| creature(u.kind) && u.purse < 60);
        for u in &w.units {
            if let Some(p) = u.pack.first() {
                seen[1] |= p.dish;
            }
            seen[2] |= u.task == T_COOK;
        }
        fed += w.events.drain(..).filter(|e| e.code == E_SERVE).count();
    }
    assert!(seen[1] && seen[2], "{seen:?}");
    assert!(fed >= 3, "{fed} Mahlzeiten");
    assert!(paid, "Gäste zahlen");
    assert!(w.units.iter().filter(|u| creature(u.kind)).all(|u| u.mood > 80.0));
}

#[test]
fn smith_equips_the_crew_through_the_armory() {
    let mut w = quiet();
    w.cmd(2, 27, 27, 29, 29, R_SMITH as i32);
    w.cmd(2, 35, 27, 37, 29, R_ARMORY as i32);
    w.cmd(90, ROSTKNECHT as i32, 2, 3, 0, 0);
    let gold = w.gold();
    let (mut lying, mut carried, mut hung) = (false, false, false);
    for _ in 0..16000 {
        w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.hunger, u.tired, u.mood) = (0.0, 0.0, 90.0));
        w.step(false);
        lying |= w.drops.iter().any(|d| d.kind == G_ITEM);
        carried |= w.units.iter().any(|u| u.kind == WORKER && u.pack.first().is_some_and(|p| p.kind == G_ITEM));
        hung |= w.stash.iter().any(|i| i.at > 0);
    }
    assert!(lying && carried && hung, "liegt {lying}, getragen {carried}, hängt {hung} {:?}", w.units.iter().map(|u| (u.kind, u.task, u.gear.len())).collect::<Vec<_>>());
    assert!(w.gold() < gold);
    let worn: usize = w.units.iter().filter(|u| u.kind == ROSTKNECHT).map(|u| u.gear.len()).sum();
    assert!(worn >= 4, "{worn} Stücke angelegt");
    assert!(w.units.iter().flat_map(|u| &u.gear).all(|i| i.rarity == 0), "Geschmiedet wird nur Weißes");
    assert!(w.stash.iter().filter(|i| i.at > 0).all(|i| w.room[i.at as usize] == R_ARMORY));
}

#[test]
fn the_lever_stops_the_smithy() {
    let mut w = quiet();
    w.cmd(2, 27, 27, 29, 29, R_SMITH as i32);
    w.cmd(90, ROSTKNECHT as i32, 1, 3, 0, 0);
    w.step(false);
    assert_eq!(w.cmd(26, 27, 27, 0, 0, 0), 1);
    let (gold, parts) = (w.gold(), w.parts);
    run(&mut w, 1500);
    assert_eq!((w.gold(), w.parts), (gold, parts), "Kalte Esse kostet nichts");
    assert_eq!(w.cmd(26, 27, 27, 0, 0, 0), 1);
    for _ in 0..3000 {
        w.units.iter_mut().for_each(|u| (u.hunger, u.tired) = (0.0, 0.0));
        w.step(false);
    }
    let made: Vec<u8> = w.stash.iter().filter(|i| !i.worn).chain(w.drops.iter().map(|d| &d.item)).chain(w.units.iter().flat_map(|u| &u.gear)).map(|i| i.slot).collect();
    assert!(!made.is_empty());
}

#[test]
fn prisoners_are_only_slaughtered_when_released_and_needed() {
    let mut w = quiet();
    kitchen(&mut w);
    w.cmd(2, 27, 31, 28, 33, R_PRISON as i32);
    w.cmd(2, 36, 27, 37, 29, R_BUTCHER as i32);
    w.cmd(90, SCHRAT as i32, 2, 1, 0, 0);
    w.step(false);
    let id = w.add_unit(KNIGHT, 1, 27.5, 31.5);
    w.units.last_mut().unwrap().task = T_JAIL;
    w.store[31 * 64 + 27] = 1 + KNIGHT as u16;
    run(&mut w, 1500);
    assert!(w.units.iter().any(|u| u.id == id), "Ohne Freigabe geschieht nichts");
    // Hebel auf Futter: Ein Wühler führt ihn in die Schlachterei
    assert_eq!(w.cmd(26, 27, 31, 0, 0, 0), 1);
    let (mut led, mut meat) = (false, false);
    for _ in 0..1500 {
        w.step(false);
        led |= w.units.iter().any(|u| u.task == T_LEAD);
        meat |= (0..64 * 64).any(|t| matches!(w.room[t], R_PANTRY | R_BUTCHER) && split(w.store[t]).1 > 0);
    }
    assert!(w.units.iter().all(|u| u.id != id));
    assert!(led && meat, "Vorgeführt {led}, Fleisch gelagert {meat}");
}

#[test]
fn without_storage_goods_stay_on_the_floor_and_get_stolen() {
    let mut w = quiet();
    // Lager am Herz voll
    for k in 0..20 {
        w.cmd(94, k % 9, 5, 0, 0, 0);
    }
    w.units.retain(|u| !creature(u.kind));
    w.drops.push(Drop { x: 28.5, z: 28.5, item: Item { id: 5000, tier: 2, roll: 5, ..Default::default() }, ..Default::default() });
    w.drops.push(Drop { x: 36.5, z: 28.5, kind: G_MEAT, n: 2, ..Default::default() });
    run(&mut w, 600);
    assert_eq!(w.drops.len(), 2);
    run(&mut w, 1400);
    assert_eq!(w.drops.len(), 1, "Fleisch verdirbt");
    w.units.truncate(1);
    w.add_unit(DIGGER, 1, 28.5, 28.5);
    run(&mut w, 40);
    assert!(w.drops.is_empty() && w.units.iter().any(|u| hero(u.kind) && u.pack.len() == 1), "Helden greifen zu");
    // Wer ihn besiegt, bekommt es zurück
    w.units.last_mut().unwrap().hp = 0.0;
    w.step(false);
    assert!(w.drops.iter().any(|d| d.item.id == 5000));
}

#[test]
fn selling_storage_spills_its_contents() {
    let mut w = quiet();
    w.cmd(2, 27, 35, 29, 37, R_PANTRY as i32);
    w.cmd(2, 35, 35, 37, 37, R_ARMORY as i32);
    w.step(false);
    w.store[35 * 64 + 27] = 3 + 2 * 256;
    w.stash.push(Item { id: 5000, tier: 1, at: (35 * 64 + 35) as u16, ..Default::default() });
    w.cmd(3, 27, 35, 37, 37, 0);
    assert_eq!(w.drops.len(), 3);
    assert!(w.stash.iter().all(|i| i.at == 0));
    let mut b = World::load(w.save(), false).unwrap();
    assert_eq!(b.hash(), w.hash());
}

#[test]
fn only_a_few_fighters_crowd_one_target() {
    let mut w = quiet();
    w.units.truncate(1);
    w.cmd(90, SCHRAT as i32, 10, 5, 0, 0);
    let id = w.add_unit(KNIGHT, 10, 32.5, 37.0);
    let (mut near, mut ticks) = (0, 0);
    for t in 0..400 {
        if let Some(u) = w.units.iter_mut().find(|u| u.id == id) {
            u.hp = u.max_hp();
        }
        w.step(false);
        let Some(k) = w.units.iter().find(|u| u.id == id).cloned() else { break };
        if t > 120 {
            near += w.units.iter().filter(|u| u.kind == SCHRAT && (u.x - k.x).hypot(u.z - k.z) < 0.6).count();
            ticks += 1;
        }
    }
    let avg = near as f32 / ticks as f32;
    assert!((1.0..4.5).contains(&avg), "{avg} von 10 stehen dicht am Ziel");
}
