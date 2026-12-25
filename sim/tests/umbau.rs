use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::hand::*;
use sim::kampf::*;
use sim::world::*;

fn hall() -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    w.cmd(91, 9000, 0, 0, 0, 0);
    w.step(false);
    w
}
fn unit(w: &World, id: u32) -> &Unit {
    w.units.iter().find(|u| u.id == id).unwrap()
}
fn plain(w: &mut World, k: u8, x: f32, z: f32) -> u32 {
    let id = w.add_unit(k, 1, x, z);
    let u = w.units.last_mut().unwrap();
    (u.nature, u.tired, u.hunger) = ((TR_GREEDY, TR_GREEDY), 0.0, 0.0);
    id
}

#[test]
fn demons_need_beds_at_lava() {
    let mut w = hall();
    w.cmd(2, 27, 27, 30, 28, R_LAIR as i32);
    w.step(false);
    assert_eq!(w.lured(DAEMON), 0);
    w.set_tile(26 * 64 + 28, LAVA);
    w.step(false);
    assert_eq!(w.lured(DAEMON), 1);
    for seed in 0..30 {
        let w = World::wide(seed, 64, false);
        let near = (0..64 * 64).filter(|&t| w.map[t] == LAVA && ((t % 64) as i32 - 32).abs().max(((t / 64) as i32 - 32).abs()) < 18).count();
        assert!(near > 0, "Karte {seed} ohne Lava in der Nähe");
    }
}

#[test]
fn newcomers_swear_at_the_heart() {
    let mut w = hall();
    let id = plain(&mut w, ORK, 27.5, 37.0);
    w.units.last_mut().unwrap().vow = 1;
    let (mut oath, mut sworn) = (false, false);
    for _ in 0..900 {
        w.step(false);
        for e in w.events.drain(..) {
            oath |= e.code == E_OATH && e.a == id as f32;
            sworn |= e.code == E_SWORN && e.a == id as f32;
        }
        if unit(&w, id).act == C_OATH {
            assert_eq!(w.dh[unit(&w, id).at(64)], 1);
        }
    }
    assert!(oath && sworn && unit(&w, id).vow == 0);
}

#[test]
fn butchering_a_friend_has_consequences_but_feeds_all() {
    let mut w = hall();
    w.cmd(2, 27, 27, 29, 28, R_BUTCHER as i32);
    w.step(false);
    let (victim, pal, foe, other) = (plain(&mut w, SCHRAT, 33.0, 36.5), plain(&mut w, ORK, 34.0, 36.5), plain(&mut w, HEXE, 31.0, 36.5), plain(&mut w, HEXER, 30.0, 36.5));
    let set = |w: &mut World, a: u32, v: i16| {
        let u = w.units.iter_mut().find(|u| u.id == a).unwrap();
        u.mood = 70.0;
        if v != 0 { u.feel(victim, v) }
    };
    set(&mut w, pal, 80);
    set(&mut w, foe, -80);
    set(&mut w, other, 0);
    w.cmd(4, victim as i32, 0, 0, 0, 0);
    assert_eq!(w.verdict(27 * 64 + 27), V_SLAY);
    w.cmd(5, 27 * 256 + 128, 27 * 256 + 128, 0, 0, 0);
    assert!(w.units.iter().all(|u| u.id != victim));
    let meat: u16 = (0..64 * 64).filter(|&t| w.room[t] == R_BUTCHER).map(|t| w.store[t] >> 8).sum();
    assert_eq!(meat, 4);
    assert!(unit(&w, pal).mood < 45.0 && unit(&w, pal).spite > 25.0);
    assert!(unit(&w, foe).mood > 70.0 && unit(&w, other).mood == 70.0);
    assert!(w.events.iter().any(|e| e.code == E_OUTRAGE && e.a == pal as f32));
}

#[test]
fn enemies_use_different_gyms() {
    let mut w = hall();
    w.cmd(2, 27, 27, 29, 29, R_TRAIN as i32);
    w.cmd(2, 35, 27, 37, 29, R_TRAIN as i32);
    w.step(false);
    let (a, b) = (plain(&mut w, SCHRAT, 28.5, 28.5), plain(&mut w, ORK, 27.5, 30.5));
    for (x, y) in [(a, b), (b, a)] {
        w.units.iter_mut().find(|u| u.id == x).unwrap().feel(y, -90);
    }
    let mut same = 0;
    let mut both = 0;
    for _ in 0..4000 {
        for u in w.units.iter_mut().filter(|u| u.id == a || u.id == b) {
            (u.hunger, u.tired, u.level, u.exp, u.mood) = (0.0, 0.0, 1, 0.0, 90.0);
            u.nature = (TR_BUSY, TR_LOYAL);
            u.bonds.iter_mut().for_each(|b| b.v = -90);
        }
        w.step(false);
        let (p, q) = (unit(&w, a), unit(&w, b));
        if p.task == T_TRAIN && q.task == T_TRAIN && p.path.is_empty() && q.path.is_empty() {
            both += 1;
            same += (w.room_id[p.at(64)] == w.room_id[q.at(64)]) as u32;
        }
    }
    assert!(both > 200 && same * 10 < both, "{same} von {both}");
}

#[test]
fn smithy_makes_parts_and_gear() {
    let mut w = hall();
    w.cmd(2, 27, 27, 29, 30, R_SMITH as i32);
    for k in 0..3 { plain(&mut w, ROSTKNECHT, 31.5 + k as f32, 36.5); }
    let mut gear = 0;
    for _ in 0..9000 {
        w.units.iter_mut().filter(|u| creature(u.kind)).for_each(|u| (u.hunger, u.tired) = (0.0, 0.0));
        w.step(false);
        gear += w.events.drain(..).filter(|e| e.code == E_FORGED).count();
    }
    assert!(w.parts >= 4.0 && gear > 0, "{} Teile, {gear} Stücke", w.parts);
}
