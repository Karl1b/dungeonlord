use sim::adern::{width, STRIDE};
use sim::world::*;

#[test]
fn veins_lead_to_the_heart_and_thicken() {
    let mut w = World::wide(5, 64, false);
    w.show(false);
    assert!(!w.veins.verts.is_empty() && w.veins.verts.len() % (STRIDE * 4) == 0);
    assert!(w.veins.verts.iter().all(|v| v.is_finite()));
    let c = 32.5;
    for v in w.veins.verts.chunks(STRIDE) {
        let away = (v[0] - c).abs().max((v[2] - c).abs());
        // Der mitgeführte Abstand ist ein Weg, also nie kürzer als die Luftlinie (Spiel: Windungen)
        assert!(v[9] >= 0.0 && v[9] + 2.2 >= away, "Abstand {} bei {away}", v[9]);
    }
    assert!((1..60).all(|d| width(d as f32) < width(d as f32 - 1.0)));
}

#[test]
fn veins_do_not_touch_the_simulation() {
    let (mut a, mut b) = (World::wide(9, 64, false), World::wide(9, 64, false));
    b.show(false);
    for _ in 0..400 {
        a.step(false);
        b.step(false);
        b.draw(false);
    }
    assert_eq!(a.hash(), b.hash());
}
