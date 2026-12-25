use sim::ai::*;
use sim::defs::*;
use sim::erzaehler::*;
use sim::fallen::*;
use sim::gemuet::*;
use sim::trupp::*;
use sim::wirtschaft::*;
use sim::world::*;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.heart_gold = 1400;
    w
}
fn at(x: usize, z: usize) -> usize {
    z * 64 + x
}
fn plain(w: &mut World, kind: u8, lv: u8, x: f32, z: f32) -> u32 {
    let id = w.add_unit(kind, lv, x, z);
    let u = w.units.last_mut().unwrap();
    if creature(kind) {
        (u.nature, u.hunger, u.tired) = ((TR_LOYAL, TR_LOYAL), 5.0, 5.0);
    }
    id
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
fn edit(w: &mut World, id: u32) -> &mut Unit {
    w.units.iter_mut().find(|u| u.id == id).unwrap()
}
fn seen(w: &mut World, code: u8) -> bool {
    w.events.drain(..).any(|e| e.code == code)
}

#[test]
fn creatures_faint_and_workers_carry_them_to_bed() {
    let mut w = hall();
    w.cmd(2, 27, 27, 28, 28, R_LAIR as i32);
    w.step(false);
    let id = plain(&mut w, ORK, 2, 36.5, 36.5);
    edit(&mut w, id).hp = 0.0;
    w.step(false);
    assert!(unit(&w, id).fainted() && w.stats.lost == 0 && seen(&mut w, E_FAINT));
    let mut saved = false;
    for _ in 0..900 {
        w.step(false);
        saved |= seen(&mut w, E_SAVED);
        if saved { break; }
    }
    let u = unit(&w, id);
    assert!(saved && u.task == T_SLEEP && w.room[u.at(64)] == R_LAIR && u.bed > 0 && u.hp > 10.0);
    // Ohne Hilfe ist nach neunzig Sekunden Schluss, Beutel und Ausrüstung bleiben liegen
    let mut w = hall();
    w.units.truncate(1);
    let id = plain(&mut w, ORK, 2, 36.5, 36.5);
    let u = edit(&mut w, id);
    (u.hp, u.purse) = (0.0, 77);
    for _ in 0..20 * 88 {
        w.step(false);
        w.units.retain(|u| u.kind != WORKER);
    }
    assert!(unit(&w, id).fainted());
    let mut w = World::load(w.save(), false).unwrap();
    for _ in 0..60 {
        w.step(false);
        w.units.retain(|u| u.kind != WORKER);
    }
    assert!(w.units.iter().all(|u| u.id != id) && w.stats.lost == 1 && w.loose[at(36, 36)] == 77);
}

#[test]
fn fainted_creatures_are_left_alone() {
    let mut w = hall();
    w.units.truncate(1);
    let id = plain(&mut w, ORK, 2, 30.5, 36.5);
    edit(&mut w, id).hp = 0.0;
    w.step(false);
    let foe = plain(&mut w, KNIGHT, 3, 30.5, 36.9);
    for _ in 0..200 { w.step(false); }
    assert!(unit(&w, id).fainted() && unit(&w, foe).target != id);
    // Mit der Hand ins Bett gelegt, erholt sie sich
    w.units.retain(|u| !hero(u.kind));
    w.cmd(2, 27, 27, 28, 28, R_LAIR as i32);
    w.step(false);
    assert_eq!(w.cmd(4, id as i32, 0, 0, 0, 0), 1);
    assert_eq!(w.cmd(5, 27 * 256 + 128, 27 * 256 + 128, 0, 0, 0), 1);
    assert_eq!(unit(&w, id).task, T_SLEEP);
}

#[test]
fn weak_or_outnumbered_creatures_run_unless_the_heart_calls() {
    let run = |hp: f32, foes: i32, call: bool| {
        let mut w = hall();
        for x in 38..50 { w.set_tile(at(x, 32), CLAIMED); }
        w.units.truncate(1);
        w.step(false);
        let id = plain(&mut w, SCHRAT, 3, 45.5, 32.5);
        let u = edit(&mut w, id);
        u.hp = u.max_hp() * hp;
        u.think = 0;
        for k in 0..foes { plain(&mut w, KNIGHT, 3, 48.5 + k as f32 * 0.2, 32.5); }
        if call { w.alarm = 200; }
        w.step(false);
        unit(&w, id).task
    };
    assert_eq!(run(1.0, 1, false), T_FIGHT);
    assert_eq!(run(0.3, 1, false), T_FLEE);
    assert_eq!(run(1.0, 5, false), T_FLEE);
    assert_eq!(run(0.3, 5, true), T_FIGHT);
}

#[test]
fn workers_only_fight_when_the_heart_calls() {
    let mut w = hall();
    plain(&mut w, KNIGHT, 1, 36.5, 36.5);
    let me = w.units[1].id;
    (w.units[1].x, w.units[1].z) = (35.5, 35.5);
    for _ in 0..9 { w.step(false); }
    assert_ne!(unit(&w, me).task, T_FIGHT);
    w.alarm = 300;
    w.heart_hp = w.heart_max() * 0.4;
    for _ in 0..30 { w.step(false); }
    assert!(w.units.iter().any(|u| u.kind == WORKER && u.task == T_FIGHT));
}

#[test]
fn spoils_go_to_the_victor_and_worse_gear_is_dropped() {
    let mut w = hall();
    let id = plain(&mut w, ORK, 5, 30.5, 36.5);
    let old = Item { id: 700, slot: 0, tier: 1, roll: 10, ..Default::default() };
    let u = edit(&mut w, id);
    u.gear.push(old);
    let mut swapped = false;
    for k in 0..60 {
        let foe = plain(&mut w, PALADIN, 8, 30.5, 36.0);
        let u = edit(&mut w, foe);
        (u.hp, u.by, u.rng) = (0.0, id, 99 + k);
        edit(&mut w, id).purse = 5;
        let before = 5;
        w.step(false);
        assert!(unit(&w, id).purse >= before + 200, "das Gold wandert in den Beutel");
        swapped |= w.drops.iter().any(|d| d.item.id == 700);
    }
    let g = &unit(&w, id).gear;
    assert!(swapped && !g.iter().any(|i| i.id == 700) && g.len() > 4);
    // Was sie nicht brauchen kann, bleibt liegen
    assert!(w.drops.iter().any(|d| d.kind == G_ITEM));
    // Eine andere Kreatur holt sich, was herumliegt
    w.units.retain(|u| u.kind != WORKER);
    w.events.clear();
    let poor = plain(&mut w, SCHRAT, 3, 33.5, 36.5);
    for _ in 0..300 { w.step(false); }
    assert!(!unit(&w, poor).gear.is_empty());
}

#[test]
fn workers_claim_in_one_go_and_learn_while_digging() {
    let mut w = hall();
    w.units.truncate(2);
    for x in 38..46 { for z in 30..33 { w.set_tile(at(x, z), FLOOR); } }
    w.step(false);
    let me = w.units[1].id;
    let (mut left, mut pause) = (24, 0);
    for _ in 0..4000 {
        w.step(false);
        let now = (38..46).flat_map(|x| (30..33).map(move |z| at(x, z))).filter(|&t| w.map[t] == FLOOR).count();
        if now < 24 && now > 0 && unit(&w, me).task != T_CLAIM { pause += 1; }
        left = now;
        if now == 0 { break; }
    }
    assert!(left == 0 && pause < 40, "{left} übrig, {pause} Ticks Pause");
    edit(&mut w, me).exp = 139.0;
    w.cmd(1, 32, 21, 33, 26, 1);
    for _ in 0..1500 { w.step(false); }
    assert!(unit(&w, me).level > 1);
}

#[test]
fn trap_ward_grows_with_the_level_up_to_immunity() {
    assert_eq!(trap_ward(SOLDIER, 10, false, 0), 0.0);
    assert!(trap_ward(RITTER, 1, false, 0) > 0.2 && trap_ward(PALADIN, 10, false, 0) > 0.9);
    assert_eq!(trap_ward(RITTER, 10, true, 0), 1.0);
    assert!(trap_ward(KNIGHT, 3, true, 0) > 0.3 && trap_ward(KNIGHT, 3, false, ELITE) > 0.3);
    let hit = |ward: f32| {
        let mut w = hall();
        w.units.truncate(1);
        let id = plain(&mut w, SOLDIER, 5, 30.5, 36.5);
        edit(&mut w, id).ward_trap = ward;
        let t = at(30, 36);
        (w.trap[t], w.hp[t]) = (TR_SPIKE, TRAP_HP);
        let hp = unit(&w, id).hp;
        let mut us = std::mem::take(&mut w.units);
        w.spring_traps(&mut us);
        hp - us[1].hp
    };
    assert!(hit(0.0) > 40.0 && hit(0.5) < 22.0 && hit(1.0) == 0.0);
}

#[test]
fn barricades_stop_heroes_but_not_shots_and_heal() {
    let mut w = hall();
    w.parts = 20.0;
    for x in 38..52 { w.set_tile(at(x, 32), CLAIMED); }
    w.step(false);
    assert_eq!(w.cmd(16, 44, 32, 44, 32, TR_FENCE as i32), 1);
    w.cmd(87, 0, 0, 0, 0, 0);
    let t = at(44, 32);
    assert_eq!(w.map[t], FENCE);
    w.step(false);
    // Eigene Leute klettern hinüber, Blicke gehen darüber hinweg
    assert!(w.dh[at(50, 32)] < 30 && clear(&w, 40.5, 50.5));
    let hero = plain(&mut w, KNIGHT, 2, 50.5, 32.5);
    let mut low = u16::MAX;
    for _ in 0..200 {
        w.step(false);
        low = low.min(w.hp[t]);
        assert!(w.map[t] != FENCE || unit(&w, hero).x > 44.9);
    }
    assert!(low < tile_hp(FENCE));
    w.units.truncate(1);
    w.set_tile(t, FENCE);
    (w.trap_t[t], w.hp[t]) = (0, 100);
    for _ in 0..200 { w.step(false); }
    assert!(w.hp[t] > 130 && w.hp[t] < 200, "heilt langsam: {}", w.hp[t]);
    // Mit freiem Umweg bleibt sie stehen
    let mut w = hall();
    for z in 30..35 { for x in 38..52 { w.set_tile(at(x, z), CLAIMED); } }
    w.set_tile(at(44, 32), FENCE);
    (w.trap[at(44, 32)], w.trap_t[at(44, 32)]) = (TR_FENCE, 0);
    w.units.truncate(1);
    w.step(false);
    let id = plain(&mut w, KNIGHT, 1, 50.5, 32.5);
    for _ in 0..260 { w.step(false); }
    assert!(w.map[at(44, 32)] == FENCE && unit(&w, id).x < 43.0);
}
fn clear(w: &World, a: f32, b: f32) -> bool {
    sim::nav::clear_line(64, &w.map, a, 32.5, b, 32.5, 0.0)
}

#[test]
fn ground_around_the_entrance_is_blessed() {
    let mut w = hall();
    w.parts = 50.0;
    let s = w.stairs[0] as usize;
    for z in s / 64 - 2..=s / 64 + 2 {
        for x in s % 64 - 2..=s % 64 + 2 {
            let t = at(x, z);
            assert!(w.holy(t));
            if t != s { w.map[t] = CLAIMED; }
            assert!(!w.fillable(t) && !w.buildable(t) && !w.trap_fits(t, TR_SPIKE));
        }
    }
    assert!(!w.holy(at(s % 64 + 3, s / 64)) || w.stairs.len() > 1);
    // Wer sich dort sammelt, ist unverwundbar, danach nicht mehr
    let mut w = World::wide(5, 64, false);
    w.wave_in = 1;
    w.step(false);
    w.step(false);
    let k = w.units.iter().position(|u| u.threat()).unwrap();
    let hp = w.units[k].hp;
    let id = w.units[k].id;
    let mut us = std::mem::take(&mut w.units);
    w.hurt(&mut us, k, 500.0, 0);
    w.units = us;
    assert_eq!(w.units[k].hp, hp);
    for _ in 0..20 * 40 {
        w.step(false);
        if w.units.iter().any(|u| u.id == id && !u.sacred) { return; }
    }
    panic!("der Schutz endet nie");
}

#[test]
fn the_teller_varies_waves_and_the_rear_pours_out_after_the_march() {
    let mut modes = [0; 5];
    let mut most = 0;
    let mut sizes = vec![];
    for seed in 1..5 {
        let mut w = World::wide(seed, 64, false);
        w.fame = 75.0;
        w.wave_no = 9;
        for _ in 0..25 { w.add_unit(ORK, 6, 32.5, 36.5); }
        for _ in 0..20 {
            w.nemesis = 0;
            w.bands.clear();
            w.units.retain(|u| !hero(u.kind));
            w.wave_in = 1;
            w.step(false);
            let b = w.bands.last().unwrap();
            modes[b.mode as usize] += 1;
            most = most.max(b.size);
            sizes.push((b.mode, b.size));
            assert!(b.size as usize <= CROWD + 3);
            let van = w.units.iter().filter(|u| u.threat()).count();
            assert!(van <= 13, "Vorhut {van}");
        }
    }
    let mean = |m: u8| { let v: Vec<u32> = sizes.iter().filter(|s| s.0 == m).map(|s| s.1).collect(); v.iter().sum::<u32>() as f32 / v.len().max(1) as f32 };
    println!("{modes:?} größte {most}, im Mittel {:?}", (0..5).map(mean).collect::<Vec<_>>());
    assert!(modes.iter().all(|&m| m > 3), "{modes:?}");
    assert!(mean(M_HORDE) > 3.0 * mean(M_ELITE) && most > 50);

    let mut w = World::wide(3, 64, false);
    (w.fame, w.wave_no) = (75.0, 6);
    for _ in 0..25 { w.add_unit(ORK, 6, 32.5, 36.5); }
    w.wave_in = 1;
    w.step(false);
    let (rear, no) = (w.bands[0].rear.len(), w.bands[0].no);
    assert!(rear > 20);
    let mut w = World::load(w.save(), false).unwrap();
    let mut peak = 0;
    for _ in 0..20 * 30 {
        w.heart_hp = w.heart_max();
        if w.bands[0].gather > 0 { assert_eq!(w.bands[0].rear.len(), rear); }
        w.step(false);
        peak = peak.max(w.units.iter().filter(|u| u.threat() && u.band == no).count());
        if w.bands[0].rear.is_empty() { break; }
    }
    assert!(w.bands[0].rear.is_empty() && peak > 20, "{peak}");
}

#[test]
fn smithy_makes_parts_once_the_crew_is_served() {
    let mut w = hall();
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.cmd(2, 27, 27, 29, 29, R_SMITH as i32);
    w.step(false);
    // Die Truppe besteht nur aus ihm, und er ist gut ausgerüstet
    assert_eq!(w.parts_cap(), 27.0);
    plain(&mut w, ROSTKNECHT, 1, 28.5, 28.5);
    let gear: Vec<Item> = (0..9).flat_map(|s| [Item { id: 700 + s as u32, slot: s, tier: 4, roll: 90, ..Default::default() }; 2]).collect();
    w.units.last_mut().unwrap().gear = gear;
    for _ in 0..2500 { w.step(false); }
    assert!(w.parts > 1.0 && w.forge_tier == 0 && w.stats.lost == 0);
    let _ = World::load(w.save(), false).unwrap();
}

#[test]
fn rooms_keep_unique_names() {
    let mut w = hall();
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.events.clear();
    w.cmd(2, 27, 27, 28, 28, R_TAVERN as i32);
    w.cmd(2, 35, 27, 36, 28, R_TAVERN as i32);
    w.step(false);
    let (a, b) = (w.names[at(27, 27)], w.names[at(36, 28)]);
    assert!(a > 0 && b > 0 && a != b && w.names[at(28, 28)] == a);
    assert_eq!(w.events.iter().filter(|e| e.code == E_ROOM).count(), 2);
    // Wächst und schrumpft, der Name bleibt, auch nach dem Laden
    w.cmd(2, 27, 29, 28, 30, R_TAVERN as i32);
    w.cmd(3, 27, 27, 28, 28, 0);
    let mut w = World::load(w.save(), false).unwrap();
    w.step(false);
    assert!(w.names[at(27, 30)] == a && w.names[at(27, 27)] == 0);
}

#[test]
fn a_long_game_with_big_waves_stays_sound() {
    for seed in [3, 8] {
        let mut w = World::new(seed, 64, false);
        w.cmd(83, 0, 0, 0, 0, 0);
        w.cmd(91, 60000, 0, 0, 0, 0);
        w.cmd(85, 9, 0, 0, 0, 0);
        w.parts = 99.0;
        for (x, z, r) in [(24, 24, R_LAIR), (28, 24, R_LAIR), (24, 36, R_TRAIN), (36, 24, R_TAVERN), (36, 36, R_PRISON), (30, 37, R_TREASURY)] {
            w.cmd(2, x, z, x + 3, z + 3, r as i32);
        }
        for k in [SCHRAT, ORK, HEXER, SCHURKE, DUNKELRITTER] { w.cmd(90, k as i32, 4, 6, 0, 0); }
        w.fame = 70.0;
        w.wave_no = 8;
        w.wave_in = 100;
        for t in 0..20 * 60 * 8 {
            w.step(false);
            if t % 900 == 0 {
                let x = 25 + (t / 900) as i32 % 15;
                w.cmd(16, x, 34, x, 34, [TR_FENCE, TR_PALISADE, TR_CANNON, TR_SPIKE][t / 900 % 4] as i32);
                w.heart_hp = w.heart_max();
            }
            if t % 4000 == 0 { w.wave_in = w.wave_in.min(50); }
            if t % 2500 == 0 {
                let h = w.hash();
                w = World::load(w.save(), false).expect("lädt");
                assert_eq!(h, w.hash());
            }
            assert!(w.units.iter().all(|u| u.hp.is_finite() && u.x.is_finite() && u.task <= T_LAST));
        }
        println!("Karte {seed}: Wellen {} besiegt {} verloren {} bewusstlos {}", w.wave_no, w.stats.slain, w.stats.lost, w.stats.fainted);
        assert!(is_door(TR_DOOR) && !is_door(TR_FENCE) && w.bands.len() <= BANDS);
    }
}
