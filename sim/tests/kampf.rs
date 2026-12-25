use sim::ai::*;
use sim::beute::*;
use sim::defs::*;
use sim::kampf::*;
use sim::world::*;

const LIGHT: i32 = 1;
const HEAVY: i32 = 16;
const BLOCK: i32 = 32;
const ROLL: i32 = 64;
const PARRY: i32 = 128;
const DRINK: i32 = 256;

/// Lord steht im Startsaal, Blick nach Süden, Gegner davor
fn duel(kind: u8, level: u8, gap: f32) -> World {
    let mut w = World::wide(9, 64, false);
    w.wave_in = u32::MAX;
    w.units.truncate(1);
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    let (x, z) = (w.units[0].x, w.units[0].z);
    w.add_unit(kind, level, x, z + gap);
    w
}
fn press(w: &mut World, keys: i32) {
    w.cmd(7, 0, 0, 0, 1024, keys);
}
/// Gegner holt im nächsten Tick zu seinem Treffer aus
fn swing_at_lord(w: &mut World) {
    let u = &mut w.units[1];
    (u.dx, u.dz) = (0.0, -1.0);
    u.swing(31);
    u.act_t = u.phases().0 - 1;
    u.cd = 200;
}

#[test]
fn stamina_limits_attacks_and_recovers() {
    let mut w = duel(PALADIN, 1, 6.0);
    w.units.truncate(1);
    let mut swings = 0;
    for t in 0..200 {
        press(&mut w, if t % 2 == 0 { LIGHT } else { 0 });
        w.step(false);
        swings += w.events.drain(..).filter(|e| e.code == E_SWING).count();
    }
    // Zehn Sekunden Dauerhieb: ohne Ausdauer wären es über 20
    assert!((5..15).contains(&swings), "{swings} Hiebe");
    assert!(w.units[0].stam < 60.0);
    press(&mut w, 0);
    for _ in 0..120 {
        w.step(false);
    }
    assert_eq!(w.units[0].stam, w.units[0].max_stam());
}

#[test]
fn block_roll_and_parry_change_the_outcome() {
    let hit = |keys: i32, lead: u32| {
        let mut w = duel(STOLLENBRECHER, 1, 0.34);
        w.units[1].cd = 500;
        for k in 0..lead {
            press(&mut w, if k == 0 || keys == BLOCK { keys } else { 0 });
            w.step(false);
        }
        let hp = w.units[0].hp;
        w.units[0].x = 32.5;
        w.units[0].z = 35.5;
        (w.units[1].x, w.units[1].z) = (32.5, 35.84);
        swing_at_lord(&mut w);
        w.step(false);
        w.step(false);
        (hp - w.units[0].hp, w.units[1].act)
    };
    let plain = hit(0, 1).0;
    assert!(plain > 5.0, "{plain}");
    let blocked = hit(BLOCK, 3).0;
    assert!(blocked > 0.0 && blocked < plain * 0.8, "{blocked} von {plain}");
    assert!(hit(ROLL, 3).0 <= 0.0, "Rolle schützt");
    let (dmg, act) = hit(PARRY, 3);
    assert!(dmg <= 0.0 && act == C_OPEN, "Parade öffnet die Deckung");
}
const STOLLENBRECHER: u8 = DIGGER;

#[test]
fn riposte_hits_much_harder_than_a_slash() {
    let dmg = |open: bool| {
        let mut w = duel(PALADIN, 1, 0.38);
        w.units[1].cd = 500;
        (w.units[1].dx, w.units[1].dz) = (0.0, -1.0);
        w.units[1].begin(if open { C_OPEN } else { C_STAGGER }, 60);
        let hp = w.units[1].hp;
        press(&mut w, LIGHT);
        for _ in 0..11 {
            w.step(false);
            press(&mut w, 0);
            w.units[1].cd = 500;
        }
        hp - w.units[1].hp
    };
    let (slash, riposte) = (dmg(false), dmg(true));
    assert!(slash > 10.0 && riposte > slash * 2.5, "{slash} und {riposte}");
}

#[test]
fn heavy_blows_stagger_and_break_guards() {
    let mut w = duel(KNIGHT, 1, 0.38);
    w.units[1].stam = 12.0;
    (w.units[1].dx, w.units[1].dz) = (0.0, -1.0);
    w.units[1].begin(C_BLOCK, 60);
    press(&mut w, HEAVY);
    let mut broke = false;
    for _ in 0..18 {
        (w.units[1].x, w.units[1].z) = (w.units[0].x, w.units[0].z + 0.38);
        w.step(false);
        press(&mut w, 0);
        broke |= w.units.get(1).is_none_or(|u| u.act == C_OPEN);
    }
    assert!(broke);
}

#[test]
fn flasks_heal_run_out_and_refill_at_the_heart() {
    let mut w = duel(KNIGHT, 1, 5.0);
    w.units.truncate(1);
    for left in (0..FLASKS).rev() {
        w.units[0].hp = 40.0;
        press(&mut w, DRINK);
        for _ in 0..30 {
            w.step(false);
            press(&mut w, 0);
        }
        assert!(w.units[0].hp > 130.0);
        // Direkt am Herz läuft das Auffüllen schon mit
        assert!(w.lord.flask <= left + 3);
    }
    w.lord.flask = 0;
    for _ in 0..400 {
        w.step(false);
    }
    assert_eq!(w.lord.flask, FLASKS);
}

#[test]
fn everyone_uses_the_whole_repertoire() {
    let mut w = World::wide(4, 64, false);
    w.wave_in = u32::MAX;
    let mut seen = [0u32; C_LAST as usize + 1];
    for round in 0..12 {
        for k in [SCHRAT, DAEMON, ZELLENGEIST, ROSTKNECHT] {
            w.cmd(90, k as i32, 2, 5, 0, 0);
        }
        for k in 0..6 {
            w.add_unit([KNIGHT, PALADIN, THIEF, DIGGER, KNIGHT, ARCHER][k], 7, 28.5 + k as f32, 37.0);
        }
        for _ in 0..500 {
            let old: Vec<(u32, u8)> = w.units.iter().map(|u| (u.id, u.act)).collect();
            w.step(false);
            for u in &w.units {
                if old.binary_search_by_key(&u.id, |o| o.0).is_ok_and(|k| old[k].1 != u.act) {
                    seen[u.act as usize] += 1;
                }
            }
        }
        assert!(w.units.iter().all(|u| u.stam >= 0.0 && u.stam <= u.max_stam()), "Runde {round}");
    }
    for a in [C_LIGHT, C_HEAVY, C_ROLL, C_BLOCK, C_PARRY, C_STAGGER, C_SHOOT, C_DOWN, C_FLINCH] {
        assert!(seen[a as usize] > 0, "Handlung {a} kam nie vor: {seen:?}");
    }
}

#[test]
fn rarities_follow_the_rules() {
    let mut r = 77;
    let mut counts = std::collections::HashSet::new();
    for k in 0..3000 {
        let i = Item::make(&mut r, k, (k % 9) as u8, 1 + (k % 5) as u8, (k % 3) as u8);
        assert!(i.valid());
        let (pre, suf) = (i.affix.iter().filter(|a| (1..=7).contains(*a)).count(), i.affix.iter().filter(|&&a| a >= 8).count());
        let mut list: Vec<u8> = i.affix.iter().copied().filter(|&a| a > 0).collect();
        list.sort();
        list.dedup();
        assert_eq!(list.len(), pre + suf, "Keine doppelten Eigenschaften");
        match i.rarity {
            WHITE => assert_eq!(pre + suf, 0),
            BLUE => assert!(pre <= 1 && suf <= 1 && pre + suf > 0),
            _ => {
                assert!((3..=6).contains(&(pre + suf)) && pre <= 3 && suf <= 3);
                counts.insert(pre + suf);
            }
        }
    }
    assert_eq!(counts.len(), 4);
}

#[test]
fn two_rings_but_only_one_helmet() {
    let mut w = World::wide(9, 64, false);
    w.stash.clear();
    for (id, slot) in [(900, 3), (901, 3), (902, 3), (903, 1), (904, 1)] {
        w.stash.push(Item { id, slot, tier: 1 + (id % 3) as u8, roll: 50, ..Default::default() });
        w.cmd(12, id as i32, 0, 0, 0, 0);
    }
    let worn = |s: u8| w.stash.iter().filter(|i| i.worn && i.slot == s).count();
    assert_eq!((worn(3), worn(1)), (2, 1));
}

#[test]
fn creatures_help_themselves_to_the_best_gear() {
    let mut w = World::wide(9, 64, false);
    w.stash.clear();
    w.wave_in = u32::MAX;
    w.cmd(90, SCHRAT as i32, 1, 1, 0, 0);
    let id = w.units.last().unwrap().id;
    w.stash.push(Item { id: 900, slot: 0, tier: 2, roll: 50, ..Default::default() });
    w.stash.push(Item { id: 901, slot: 0, tier: 3, roll: 50, ..Default::default() });
    for _ in 0..600 {
        w.step(false);
    }
    let u = w.units.iter().find(|u| u.id == id).unwrap();
    assert_eq!(u.gear.iter().map(|i| i.id).collect::<Vec<_>>(), [901], "das Beste zuerst");
    assert!(u.perk.dmg > 0.2);
    assert_eq!(w.stash.len(), 1, "Das Schwächere bleibt liegen");
    // Stirbt die Kreatur, bleibt die Ausrüstung erhalten
    let k = w.units.iter().position(|u| u.id == id).unwrap();
    (w.units[k].hp, w.units[k].task) = (0.0, T_FAINT);
    w.step(false);
    assert!(w.drops.iter().any(|d| d.item.id == 901) || w.stash.iter().any(|i| i.id == 901));
    assert!(w.units.iter().all(|u| u.task <= T_LAST));
}

/// Kampf im Startsaal. Umsichtig: blocken oder rollen, wenn jemand ausholt, trinken, Ausdauer schonen. Sonst nur drauflos hauen.
fn brawl(group: &[(u8, u8)], level: u8, careful: bool, seed: u32) -> bool {
    let mut w = World::wide(seed, 64, false);
    w.wave_in = u32::MAX;
    w.units.truncate(1);
    w.units[0].level = level;
    w.units[0].hp = w.units[0].max_hp();
    w.cmd(6, 1, 0, 0, 0, 0);
    w.step(false);
    for (k, &(kind, l)) in group.iter().enumerate() {
        w.add_unit(kind, l, 31.5 + k as f32 * 0.7, 37.3);
    }
    let mut tired = false;
    for t in 0..3600u32 {
        if w.lord.state == DEAD || !w.units.iter().any(|u| u.threat()) {
            if std::env::var("LAUT").is_ok() {
                println!("{} nach {} s, LP {:.0}, Tränke {}, Gegner {}", if w.lord.state == DEAD { "tot" } else { "Sieg" }, t / 20, w.units[0].hp, w.lord.flask, w.units.iter().filter(|u| u.threat()).count());
            }
            return w.lord.state != DEAD;
        }
        let me = &w.units[0];
        let far = |u: &Unit| (u.x - me.x).hypot(u.z - me.z).max(0.01);
        let foe = w.units[1..].iter().filter(|u| u.threat()).min_by(|a, b| far(a).total_cmp(&far(b))).unwrap();
        let q = far(foe);
        let (dx, dz) = ((foe.x - me.x) / q, (foe.z - me.z) / q);
        // Menschliche Reaktion: Ein Ausholen fällt erst nach 200 ms auf
        let danger = w.units[1..].iter().any(|u| {
            let (hit, act, _) = u.phases();
            u.attacking() && u.act_t >= 4 && u.act_t + 4 >= hit && u.act_t < hit + act && far(u) < u.reach() * MOVES[u.mv as usize].reach + MOVES[u.mv as usize].lunge + 0.15
        });
        let gap_in_guard = {
            let (h, a, _) = foe.phases();
            matches!(foe.act, C_STAGGER | C_OPEN | C_FLINCH | C_DRINK) || (foe.attacking() && foe.act_t >= h + a)
        };
        tired = if tired { me.stam < 70.0 } else { me.stam < 24.0 };
        let low = me.hp < me.max_hp() * 0.5 && w.lord.flask > 0;
        let (mut mx, mut mz, mut keys) = (0.0, 0.0, 0);
        if !careful {
            if q > 0.42 { (mx, mz) = (dx, dz) }
            if q < 0.56 { keys = LIGHT }
        } else if danger && !me.attacking() && me.stam > 0.0 {
            // Seitlich am Hieb vorbeirollen
            keys = ROLL;
            (mx, mz) = (dx * 0.4 - dz, dz * 0.4 + dx);
        } else if low {
            keys = if q > 0.8 { DRINK } else { 512 };
            if keys == 512 { (mx, mz) = (-dx, -dz) }
        } else if foe.act == C_BLOCK && q < 0.45 && me.stam > 40.0 {
            keys = KICK;
        } else if tired && !gap_in_guard {
            (mx, mz) = (-dx - dz * 0.5, -dz + dx * 0.5);
        } else {
            if q > 0.42 { (mx, mz) = (dx, dz) }
            if q < 0.58 { keys = LIGHT }
        }
        let held = keys == 512;
        let k = |v: f32| (v * 1024.0) as i32;
        w.cmd(7, k(mx), k(mz), k(dx), k(dz), if held || t % 2 == 0 { keys } else { 0 });
        w.step(false);
    }
    if std::env::var("LAUT").is_ok() {
        println!("Zeit um, LP {:.0}, Tränke {}, Gegner {:?}", w.units[0].hp, w.lord.flask, w.units.iter().filter(|u| u.threat()).map(|u| (u.kind, u.hp as i32, u.act)).collect::<Vec<_>>());
    }
    false
}

#[test]
fn care_beats_button_mashing() {
    let wins = |g: &[(u8, u8)], level: u8, careful: bool| (1..13).filter(|&s| brawl(g, level, careful, s)).count();
    // Leichte Gegner fallen auch ohne Können
    assert!(wins(&[(KNIGHT, 1)], 1, false) >= 11);
    for (g, level) in [(&[(KNIGHT, 1); 3][..], 1), (&[(KNIGHT, 3), (KNIGHT, 3), (PALADIN, 3)], 6), (&[(PALADIN, 3)], 3), (&[(KNIGHT, 2), (KNIGHT, 2), (ARCHER, 2)], 3)] {
        let (mash, care) = (wins(g, level, false), wins(g, level, true));
        println!("Lord {level} gegen {g:?}: drauflos {mash}, umsichtig {care} von 12");
        assert!(mash <= 5 && care >= mash + 4);
    }
}

/// Ein Hieb des Lords mit der Waffenart `class` gegen einen wehrlosen Rostknecht-Ersatz
fn blow(class: u8, keys: i32, hold: u32) -> (f32, f32, u32) {
    let mut w = duel(PALADIN, 9, 0.4);
    w.stash.clear();
    w.units[0].perk = Perk { class, ..Default::default() };
    (w.units[1].dx, w.units[1].dz) = (0.0, -1.0);
    w.units[1].begin(C_STAGGER, 200);
    let (hp, z) = (w.units[1].hp, w.units[1].z);
    let mut when = 0;
    for t in 0..60 {
        press(&mut w, if t <= hold { keys } else { 0 });
        w.step(false);
        if when == 0 && w.units[1].hp < hp {
            when = t;
        }
        if when > 0 && t > when + 8 {
            break;
        }
    }
    (hp - w.units[1].hp, w.units[1].z - z, when)
}
#[test]
fn weapon_classes_differ_in_weight() {
    let all: Vec<_> = (0..5).map(|c| blow(c, LIGHT, 0)).collect();
    println!("Schaden, Rückstoß, Treffer im Tick: {all:?}");
    let (sword, great, mace, dagger) = (all[0], all[1], all[2], all[4]);
    assert!(great.0 > sword.0 * 1.5 && great.1 > sword.1 * 1.4 && great.2 > sword.2 + 2, "Großschwert: langsam und wuchtig");
    assert!(mace.1 > sword.1 && dagger.2 < sword.2 && dagger.0 < sword.0);
}
#[test]
fn holding_heavy_charges_it() {
    let (tap, held) = (blow(0, HEAVY, 0), blow(0, HEAVY, 40));
    assert!(held.0 > tap.0 * 1.6 && held.2 >= tap.2 + CHARGE as u32 - 1, "{tap:?} {held:?}");
}
#[test]
fn backstab_and_kick() {
    // Von hinten: Stich in den Rücken
    let mut w = duel(KNIGHT, 5, 0.32);
    (w.units[1].dx, w.units[1].dz) = (0.0, 1.0);
    w.units[1].begin(C_STAGGER, 90);
    let hp = w.units[1].hp;
    press(&mut w, LIGHT);
    let mut crit = false;
    for _ in 0..12 {
        w.step(false);
        press(&mut w, 0);
        crit |= w.events.iter().any(|e| e.code == E_CRIT);
    }
    assert!(crit && w.units.get(1).is_none_or(|u| hp - u.hp > 55.0));
    // Tritt: bricht einen Schild, an dem ein Hieb abprallt
    let after = |keys: i32, kind: u8| {
        let mut w = duel(kind, 1, 0.34);
        (w.units[1].dx, w.units[1].dz) = (0.0, -1.0);
        w.units[1].stam = 45.0;
        w.units[1].begin(C_BLOCK, 60);
        press(&mut w, keys);
        let mut seen = [false; C_LAST as usize + 1];
        let mut lord = seen;
        for _ in 0..12 {
            w.units[1].cd = 500;
            (w.units[1].x, w.units[1].z) = (w.units[0].x, w.units[0].z + 0.34);
            w.step(false);
            press(&mut w, 0);
            lord[w.units[0].act as usize] = true;
            seen[w.units[1].act as usize] = true;
        }
        (seen[C_OPEN as usize], lord[C_FLINCH as usize])
    };
    assert_eq!(after(KICK, KNIGHT), (true, false));
    assert_eq!(after(LIGHT, PALADIN), (false, true));
}
const KICK: i32 = 1024;
#[test]
fn hit_stop_freezes_both() {
    let mut w = duel(PALADIN, 9, 0.4);
    w.units[1].begin(C_STAGGER, 200);
    press(&mut w, LIGHT);
    let mut stop = 0;
    for _ in 0..14 {
        w.step(false);
        press(&mut w, 0);
        stop += (w.units[0].hold > 0 && w.units[1].hold > 0) as u32;
    }
    assert!((1..4).contains(&stop), "{stop}");
}
/// Mehrere Gegner schlagen den Lord nicht alle auf einmal
#[test]
fn a_mob_takes_turns() {
    let mut w = duel(KNIGHT, 3, 1.2);
    for k in 0..5 {
        w.add_unit([KNIGHT, DIGGER, THIEF][k % 3], 3, 30.8 + k as f32 * 0.8, 37.5);
    }
    let (mut both, mut any, mut close, mut clump) = (0, 0, 0f32, 0f32);
    for _ in 0..600 {
        w.units[0].hp = 200.0;
        w.step(false);
        let n = w.units[1..].iter().filter(|u| u.attacking() && u.act_t <= u.phases().0).count();
        any += (n > 0) as u32;
        both += (n > 2) as u32;
        let me = (w.units[0].x, w.units[0].z);
        for (i, a) in w.units[1..].iter().enumerate() {
            clump += w.units[i + 2..].iter().filter(|b| (a.x - b.x).hypot(a.z - b.z) < 0.22).count() as f32 / 600.0;
        }
        close += w.units[1..].iter().filter(|u| (u.x - me.0).hypot(u.z - me.1) < 0.8).count() as f32 / 600.0;
    }
    println!("Ausholen in {any} Ticks, mehr als zwei zugleich in {both}, im Schnitt {close:.1} dicht am Lord, {clump:.2} Paare aneinandergedrängt");
    assert!(any > 60 && both < any / 8 && close < 3.6 && clump < 1.0);
}
/// Übersicht zum Abstimmen: cargo test --release --test kampf wer_gewinnt -- --ignored --nocapture
#[test]
#[ignore]
fn wer_gewinnt() {
    let groups: [&[(u8, u8)]; 9] = [
        &[(KNIGHT, 1)], &[(KNIGHT, 3)], &[(KNIGHT, 1); 2], &[(KNIGHT, 1); 3], &[(KNIGHT, 3), (THIEF, 3)],
        &[(KNIGHT, 2), (KNIGHT, 2), (ARCHER, 2)], &[(PALADIN, 3)], &[(KNIGHT, 3), (KNIGHT, 3), (PALADIN, 3)], &[(DIGGER, 3), (MAGE, 3), (KNIGHT, 3)],
    ];
    for g in groups {
        for level in [1u8, 3, 6] {
            let w = |c: bool| (1..13).filter(|&s| brawl(g, level, c, s)).count();
            println!("Lord {level} gegen {g:?}: drauflos {} umsichtig {}", w(false), w(true));
        }
    }
}
