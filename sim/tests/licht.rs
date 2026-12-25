use sim::defs::*;
use sim::world::*;

fn hall(eff_walls: bool) -> World {
    let mut w = World::wide(5, 64, false);
    w.wave_in = u32::MAX;
    for z in 44..53 {
        for x in 20..29 {
            let edge = z == 44 || z == 52 || x == 20 || x == 28;
            w.set_tile(z * 64 + x, if edge { if eff_walls { WALL } else { EARTH } } else { CLAIMED });
        }
    }
    w.refresh(false);
    w.show(false);
    w
}

#[test]
fn wide_and_good_rooms_have_higher_ceilings() {
    let w = hall(true);
    let mid = 48 * 64 + 24;
    let plain = w.tops[mid].h[4];
    assert!(plain > 2.0, "Halle nur {plain} hoch");
    // Startsaal am Herz ist am höchsten, Gänge bleiben niedrig
    assert!(w.tops[32 * 64 + 32].h[4] > plain);
    let mut w = hall(true);
    w.cmd(91, 5000, 0, 0, 0, 0);
    w.cmd(2, 21, 45, 27, 51, R_LAIR as i32);
    w.refresh(false);
    w.draw(false);
    assert!(w.goal[mid].h[4] > plain + 0.2, "Gute Räume müssen höher sein");
    let mut poor = hall(false);
    poor.cmd(2, 21, 48, 27, 48, R_LAIR as i32);
    poor.refresh(false);
    poor.draw(false);
    assert!(poor.tops[mid].look < w.tops[mid].look);
}

#[test]
fn partial_updates_match_a_full_rebuild() {
    // Nur betroffene Chunks werden neu gerechnet. Das Ergebnis muss dem vollständigen Aufbau gleichen.
    let mut w = sim::scenario(64, 1, false);
    w.show(false);
    let n = 16;
    let (mut lm, mut mesh) = (vec![vec![]; n], std::collections::HashMap::new());
    let mut take = |w: &World| {
        w.blocks.iter().for_each(|b| lm[b.chunk as usize] = [&b.rgba[..], &b.dir[..]].concat());
        w.meshes.iter().for_each(|m| { mesh.insert(m.chunk, m.verts.clone()); });
    };
    take(&w);
    for _ in 0..1500 {
        w.step(false);
        take(&w);
    }
    // Decken fertig wachsen lassen
    while w.tops != w.goal {
        w.step(false);
        take(&w);
    }
    w.meshes.clear();
    w.blocks.clear();
    w.show(false);
    assert_eq!(w.blocks.len(), n);
    for b in &w.blocks {
        assert!(lm[b.chunk as usize] == [&b.rgba[..], &b.dir[..]].concat(), "Lichtblock {} veraltet", b.chunk);
    }
    for m in &w.meshes {
        assert!(mesh[&m.chunk] == m.verts, "Netz {} veraltet", m.chunk);
    }
}

#[test]
fn walls_and_doors_cast_shadows() {
    let w = hall(true);
    // Die Halle ist geschlossen: Licht darin kommt nur von ihren eigenen Lampen, außen am Herz bleibt es hell
    let lum = |w: &World, x: usize, z: usize| {
        let b = w.blocks.iter().find(|b| b.chunk as usize == z / 16 * 4 + x / 16).unwrap();
        let o = ((z % 16) * 4 + 2) * 64 + (x % 16) * 4 + 2;
        b.rgba[o * 4..o * 4 + 3].iter().map(|&v| v as u32).sum::<u32>()
    };
    assert!(lum(&w, 24, 48) > 60);
    assert!(lum(&w, 32, 36) > 60);
    assert_eq!(lum(&w, 24, 58), 0, "Licht dringt durch Erde");
}

#[test]
fn picture_does_not_influence_the_game() {
    let mut a = sim::scenario(64, 10, false);
    let mut b = sim::scenario(64, 10, false);
    b.show(false);
    for _ in 0..1200 {
        a.step(false);
        b.step(false);
    }
    assert_eq!(a.hash(), b.hash());
}

#[test]
fn ceilings_join_without_steps_and_rise_slowly() {
    let mut w = hall(true);
    w.set_tile(48 * 64 + 28, CLAIMED);
    w.set_tile(48 * 64 + 29, CLAIMED);
    w.refresh(false);
    w.show(false);
    // Gemeinsame Kanten offener Felder liegen gleich hoch
    for t in 64..63 * 64 {
        if open(w.map[t]) && open(w.map[t + 1]) {
            for (a, b) in [(2, 0), (5, 3), (8, 6)] {
                assert!((w.tops[t].h[a] - w.tops[t + 1].h[b]).abs() < 1e-4, "Stufe bei {} {}", t % 64, t / 64);
            }
        }
    }
    // Ein vergrößerter Raum hebt seine Decke Tick für Tick
    let mid = 48 * 64 + 24;
    let before = w.tops[mid].h[4];
    for z in 41..45 {
        for x in 18..31 {
            w.set_tile(z * 64 + x, CLAIMED);
        }
    }
    for z in 45..56 {
        for x in [18, 19, 20, 28, 29, 30] {
            w.set_tile(z * 64 + x, CLAIMED);
        }
    }
    let mut last = before;
    let mut steps = 0;
    for _ in 0..200 {
        w.step(false);
        let h = w.tops[mid].h[4];
        assert!((h - last).abs() < 0.051);
        steps += (h != last) as u32;
        last = h;
    }
    assert!(last > before + 0.2 && steps > 4, "{before} auf {last} in {steps} Schritten");
    assert!(w.tops == w.goal);
}
