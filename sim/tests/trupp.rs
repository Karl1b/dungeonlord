use sim::ai::*;
use sim::defs::*;
use sim::gemuet::*;
use sim::trupp::*;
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
    w.units.last_mut().unwrap().nature = (TR_GREEDY, TR_GREEDY);
    id
}

#[test]
fn heroes_gather_before_they_march() {
    let mut w = World::wide(5, 64, false);
    w.fame = 40.0;
    w.wave_in = 1;
    w.step(false);
    w.step(false);
    let b = w.bands[0].clone();
    let (x, z) = ((b.at % 64) as f32 + 0.5, (b.at / 64) as f32 + 0.5);
    assert!(b.size > 2 && b.gather > 100);
    let mut marched = false;
    for _ in 0..b.gather + 3 {
        if w.bands[0].gather > 0 {
            assert!(w.units.iter().filter(|u| u.threat()).all(|u| (u.x - x).abs() < 3.2 && (u.z - z).abs() < 3.2));
        }
        w.step(false);
        marched |= w.events.drain(..).any(|e| e.code == E_MARCH);
    }
    assert!(marched && w.units.iter().any(|u| u.threat() && u.task != T_GATHER));
}

#[test]
fn several_bands_at_once_and_each_is_settled() {
    let mut w = World::wide(5, 64, false);
    for k in 1..=4 {
        w.wave_in = 1;
        w.step(false);
        w.step(false);
        assert_eq!(w.bands.len(), k.min(BANDS), "höchstens {BANDS} zugleich");
    }
    let mut w = World::load(w.save(), false).unwrap();
    let no = w.bands[1].no;
    w.wave_in = u32::MAX;
    w.units.retain(|u| u.band != no);
    w.step(false);
    assert!(w.bands.len() == 2 && w.bands.iter().all(|b| b.no != no));
    assert!(w.events.iter().any(|e| e.code == E_WAVE_DONE && e.a == no as f32));
}

#[test]
fn heart_calls_when_a_foe_is_one_step_away() {
    let mut w = hall();
    let id = w.add_unit(KNIGHT, 1, 32.5, 27.0);
    for _ in 0..10 {
        let u = w.units.iter_mut().find(|u| u.id == id).unwrap();
        (u.x, u.z, u.cd, u.think, u.task) = (37.5, 32.5, 50, 9, T_MARCH);
        w.step(false);
        assert!(!w.danger && w.close <= HEART_CALL);
    }
    w.units.iter_mut().find(|u| u.id == id).unwrap().x = 36.5;
    w.step(false);
    w.step(false);
    assert!(w.danger && w.heart_hp == w.heart_max());
}

#[test]
fn doors_improve_rooms() {
    let mut w = hall();
    // Kammer mit einem einzigen Zugang
    for z in 34..37 { for x in 20..23 { w.set_tile(z * 64 + x, CLAIMED); } }
    for x in 23..27 { w.set_tile(35 * 64 + x, CLAIMED); }
    w.cmd(2, 20, 34, 22, 36, R_LIBRARY as i32);
    w.step(false);
    let eff = |w: &World| w.rooms.iter().find(|r| r.kind == R_LIBRARY).unwrap().eff;
    let before = eff(&w);
    w.set_tile(35 * 64 + 23, DOOR);
    w.step(false);
    assert!((eff(&w) - before - DOOR_BASE - DOOR_FULL).abs() < 0.02, "{before} {}", eff(&w));
}

#[test]
fn workers_disturb_those_who_work() {
    let run = |guest: bool| {
        let mut w = hall();
        w.cmd(2, 27, 27, 29, 29, R_TRAIN as i32);
        let id = plain(&mut w, SCHRAT, 28.5, 28.5);
        w.cmd(4, id as i32, 0, 0, 0, 0);
        w.cmd(5, 28 * 256 + 128, 28 * 256 + 128, 0, 0, 0);
        let digger = w.units.iter().find(|u| u.kind == WORKER).unwrap().id;
        let mut kicks = 0;
        for _ in 0..1000 {
            for u in w.units.iter_mut().filter(|u| u.kind == WORKER) {
                (u.x, u.z) = if guest && u.id == digger { (28.5, 29.4) } else { (36.5, 36.5) };
            }
            w.step(false);
            kicks += w.events.drain(..).filter(|e| e.code == E_KICK).count();
        }
        let u = unit(&w, id);
        (u.exp + u.level as f32 * 100.0, u.mood, kicks)
    };
    let (quiet, noisy) = (run(false), run(true));
    assert!(noisy.0 < quiet.0 && noisy.1 < quiet.1 && noisy.2 > 0 && quiet.2 == 0, "{quiet:?} {noisy:?}");
}

#[test]
fn food_has_a_pecking_order() {
    let mut w = hall();
    w.cmd(2, 27, 27, 28, 28, R_FARM as i32);
    w.cmd(85, 8, 0, 0, 0, 0);
    w.cmd(2, 34, 24, 39, 29, R_TAVERN as i32);
    w.step(false);
    let farm = 27 * 64 + 27;
    let inn = (0..64 * 64).find(|&t| w.bar_store(t)).expect("Tresen");
    let eat = |w: &mut World, hunger: f32| {
        w.units.retain(|u| !creature(u.kind));
        let id = plain(w, SCHRAT, 32.5, 36.5);
        let u = w.units.last_mut().unwrap();
        (u.hunger, u.mood, u.tired) = (hunger, 50.0, 0.0);
        for _ in 0..400 {
            w.step(false);
            if unit(w, id).hunger < hunger - 20.0 { break; }
        }
        (unit(w, id).mood - 50.0, unit(w, id).hunger < hunger)
    };
    w.store[farm] = 3;
    assert!(!eat(&mut w, 60.0).1, "rohe Pilze nur aus Not");
    let raw = eat(&mut w, 90.0);
    w.store[inn] = 2;
    let soup = eat(&mut w, 60.0);
    w.store[inn] = 2 * 256;
    let roast = eat(&mut w, 40.0);
    assert!(raw.1 && raw.0 < -3.0 && soup.1 && soup.0 > 0.0 && soup.0 < 8.0 && roast.1 && roast.0 > 20.0, "{raw:?} {soup:?} {roast:?}");
}
