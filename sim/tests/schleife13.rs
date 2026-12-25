use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::kneipe::*;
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
fn plain(w: &mut World, kind: u8, x: f32, z: f32) -> u32 {
    let id = w.add_unit(kind, 3, x, z);
    let u = w.units.last_mut().unwrap();
    (u.nature, u.hunger, u.tired, u.think) = ((TR_LOYAL, TR_BOLD), 5.0, 5.0, 0);
    id
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
/// Freier Gang vom Saal zu einer Treppe
fn way_out(w: &mut World) {
    let s = w.stairs[0] as usize;
    let (mut x, mut z) = (s % 64, s / 64);
    while x.abs_diff(32).max(z.abs_diff(32)) > 5 {
        if x.abs_diff(32) > z.abs_diff(32) { x = if x > 32 { x - 1 } else { x + 1 } } else { z = if z > 32 { z - 1 } else { z + 1 } }
        w.set_tile(at(x, z), CLAIMED);
    }
}

#[test]
fn a_new_game_starts_with_twenty_workers_in_a_smaller_hall() {
    for seed in 1..30 {
        let w = World::new(seed, 64, false);
        let crew: Vec<_> = w.units.iter().filter(|u| u.kind == WORKER).collect();
        assert_eq!(crew.len(), 20);
        assert!(crew.iter().all(|u| w.map[u.at(64)] == CLAIMED), "Karte {seed}");
        assert_eq!(w.map.iter().filter(|&&t| t == CLAIMED).count(), 81 - 25);
        assert_eq!(w.worker_cost(), 1000);
    }
}

#[test]
fn hand_takes_the_laziest_worker_and_he_works_where_he_lands() {
    let mut w = hall();
    w.cmd(1, 25, 32, 26, 32, 1);
    w.cmd(1, 38, 32, 39, 32, 1);
    for (k, task) in [T_DIG, T_WALL, T_WANDER, T_BUILD].into_iter().enumerate() {
        (w.units[k + 1].task, w.units[k + 1].think) = (task, 500);
    }
    let lazy = w.units[3].id;
    assert_eq!(w.cmd(27, 0, 0, 0, 0, 0), 1);
    assert_eq!(w.hand[0].unit, lazy);
    // Gleich neben dem östlichen Grabauftrag abgesetzt
    assert_eq!(w.cmd(5, 37 * 256 + 128, 32 * 256 + 128, 0, 0, 0), 1);
    w.step(false);
    let u = unit(&w, lazy);
    assert_eq!((u.task, u.tile as usize), (T_DIG, at(38, 32)));
    // Danach kommt der Nächste mit unwichtiger Arbeit
    w.units[2].task = T_WALL;
    let next = w.units[2].id;
    w.units[1].task = T_DIG;
    w.units[4].task = T_BUILD;
    w.cmd(27, 0, 0, 0, 0, 0);
    assert_eq!(w.hand[0].unit, next);
}

#[test]
fn gold_stays_out_of_the_hand_and_books_itself() {
    let mut w = hall();
    w.drop_gold(at(30, 36), 120);
    assert_eq!(w.cmd(23, 30 * 256 + 128, 36 * 256 + 128, 0, 0, 0), 0);
    assert_eq!(w.loose[at(30, 36)], 120);
    w.loose.fill(0);
    w.cmd(2, 27, 27, 28, 28, R_TREASURY as i32);
    w.cmd(85, 8, 0, 0, 0, 0);
    w.heart_gold = 1900;
    w.cmd(2, 35, 24, 40, 29, R_TAVERN as i32);
    w.step(false);
    let id = plain(&mut w, ORK, 37.5, 28.5);
    for t in 0..64 * 64 { if w.bar_store(t) { w.store[t] = 256; } }
    let k = w.units.len() - 1;
    (w.units[k].purse, w.units[k].hunger, w.units[k].tired) = (50, 60.0, 0.0);
    let before = w.gold();
    for _ in 0..2000 {
        w.step(false);
        if unit(&w, id).purse < 50 { break; }
    }
    assert_eq!(unit(&w, id).purse, 50 - PRICE[2]);
    assert_eq!(w.gold(), before + PRICE[2] as u32);
    assert!(w.loose.iter().all(|&g| g == 0), "Nichts bleibt auf dem Tisch liegen");
    // Sold ebenso
    w.units.last_mut().unwrap().owed = 40;
    let (gold, purse) = (w.gold(), w.units.last().unwrap().purse);
    for _ in 0..12 {
        w.step(false);
    }
    assert_eq!((w.gold(), unit(&w, id).purse, unit(&w, id).owed), (gold - 40, purse + 40, 0));
    // Eine verkaufte Schatzkammer verliert nichts
    let gold = w.gold();
    w.store[at(27, 27)] = 200;
    assert_eq!(w.cmd(3, 27, 27, 28, 28, 0), 4);
    assert_eq!(w.gold(), gold + 200 + 75);
}

#[test]
fn kraut_grows_dries_and_is_sold_at_the_heroes_entrance() {
    let mut w = hall();
    w.cmd(2, 27, 27, 29, 29, R_GROW as i32);
    w.cmd(2, 35, 27, 37, 29, R_DRY as i32);
    way_out(&mut w);
    w.step(false);
    let (mut wet, mut sold) = (false, 0.0);
    for _ in 0..20 * 60 * 12 {
        w.step(false);
        wet |= w.units.iter().any(|u| u.pack.first().is_some_and(|d| d.kind == G_WET));
        sold += w.events.drain(..).filter(|e| e.code == E_SOLD).map(|e| e.a).sum::<f32>();
    }
    assert!(wet && sold >= 200.0, "verkauft {sold}");
    assert_eq!(w.stats.export, sold as u32);
    assert_eq!(w.stock.jars, 0);
}

#[test]
fn without_a_way_out_it_stays_on_the_line_and_says_so() {
    let mut w = hall();
    w.cmd(2, 35, 27, 37, 29, R_DRY as i32);
    w.step(false);
    w.store[at(36, 28)] = 4 * 256;
    let mut told = false;
    for _ in 0..200 {
        w.step(false);
        told |= w.events.drain(..).any(|e| e.code == E_NOEXIT);
    }
    assert!(told);
    assert_eq!(w.store[at(36, 28)], 4 * 256);
}

#[test]
fn the_lever_sends_it_to_the_tavern_where_they_smoke() {
    let mut w = hall();
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.cmd(2, 24, 24, 29, 28, R_TAVERN as i32);
    w.cmd(2, 35, 27, 37, 29, R_DRY as i32);
    w.step(false);
    assert_eq!(w.cmd(26, 36, 28, 0, 0, 0), 0, "nur am Hebel");
    assert_eq!(w.cmd(26, 35, 27, 0, 0, 0), 1);
    assert!(w.to_bar);
    (35..38).for_each(|x| w.store[at(x, 28)] = 5 * 256);
    let ids: Vec<u32> = (0..5).map(|k| plain(&mut w, ORK, 31.5 + k as f32 * 0.4, 36.5)).collect();
    w.units.iter_mut().filter(|u| u.kind == ORK).for_each(|u| u.purse = 200);
    let gold = w.gold();
    let (mut smoked, mut high) = (false, 0);
    for _ in 0..20 * 60 * 8 {
        w.step(false);
        smoked |= w.units.iter().any(|u| creature(u.kind) && u.anim == A_SMOKE);
        high = high.max(ids.iter().filter(|&&i| unit(&w, i).high > 0).count());
        w.events.clear();
    }
    assert!(smoked && high >= 2, "berauscht {high}");
    assert!(w.stats.tavern > 0 && w.gold() > gold);
    assert_eq!(w.stats.export, 0);
}

#[test]
fn high_ones_are_slow_and_peaceful() {
    let mut w = hall();
    let run = |high: u16| {
        let mut w = hall();
        let id = plain(&mut w, ORK, 27.5, 36.5);
        let k = w.units.len() - 1;
        w.units[k].high = high;
        w.units[k].path = (28..38).rev().map(|x| at(x, 36) as u16).collect();
        (w.units[k].task, w.units[k].tile, w.units[k].think) = (T_WANDER, at(37, 36) as u16, 500);
        (0..60).for_each(|_| w.step(false));
        unit(&w, id).x - 27.5
    };
    let (sober, high) = (run(0), run(2000));
    assert!(high < sober * 0.75 && high > 0.5, "{high} gegen {sober}");
    let id = plain(&mut w, ORK, 30.5, 36.5);
    let calm = unit(&w, id).drive();
    w.units.last_mut().unwrap().high = 100;
    assert!(unit(&w, id).drive() < calm * 0.7);
    // Zwei Todfeinde nebeneinander
    let mut fights = [0; 2];
    for (k, high) in [0u16, 4000].into_iter().enumerate() {
        let mut w = hall();
        let (a, b) = (plain(&mut w, SCHRAT, 31.5, 36.5), plain(&mut w, MORCHLING, 32.0, 36.5));
        for _ in 0..3000 {
            for (me, other) in [(a, b), (b, a)] {
                let u = w.units.iter_mut().find(|u| u.id == me).unwrap();
                (u.high, u.hunger, u.tired) = (high, 5.0, 5.0);
                u.hp = u.max_hp();
                u.bonds = vec![Bond { id: other, v: -90 }];
                if u.task != T_QUARREL {
                    (u.x, u.z) = (if me == a { 31.5 } else { 32.0 }, 36.5);
                }
            }
            w.step(false);
            fights[k] += w.events.drain(..).filter(|e| e.code == E_QUARREL).count();
        }
    }
    assert!(fights[0] > 0 && fights[1] == 0, "{fights:?}");
}

#[test]
fn habit_turns_into_craving_and_passes() {
    let mut u = Unit { kind: ORK, mood: 80.0, ..Default::default() };
    (0..6).for_each(|_| World::puff(&mut u, false));
    assert!(u.hooked() && u.high > 0 && !u.craving());
    let mut told = 0;
    while u.high > 0 {
        told += World::stoned(&mut u) as u32;
    }
    assert!(told == 1 && u.craving());
    let mood = u.mood;
    let mut n = 0;
    while u.cold > 0 && n < 20 * 600 {
        World::stoned(&mut u);
        n += 1;
    }
    assert!(u.mood < mood - 20.0 && u.mood > 10.0);
    assert!(!u.craving() && !u.hooked());
    // Wer etwas bekommt, ist sofort wieder friedlich
    (0..6).for_each(|_| World::puff(&mut u, false));
    while u.high > 0 {
        World::stoned(&mut u);
    }
    World::puff(&mut u, false);
    assert!(!u.craving());
}

#[test]
fn everything_survives_saving() {
    let mut w = hall();
    w.cmd(2, 27, 27, 30, 30, R_TAVERN as i32);
    w.cmd(2, 35, 27, 37, 29, R_DRY as i32);
    w.cmd(26, 35, 27, 0, 0, 0);
    w.cmd(84, 4, 3, 70, 500, 0);
    plain(&mut w, HEXE, 31.5, 36.5);
    (0..50).for_each(|_| w.step(false));
    let h = w.hash();
    let mut v = World::load(w.save(), false).unwrap();
    assert_eq!(v.hash(), h);
    assert!(v.to_bar);
    (0..400).for_each(|_| {
        w.step(false);
        v.step(false);
    });
    assert_eq!(v.hash(), w.hash());
}
