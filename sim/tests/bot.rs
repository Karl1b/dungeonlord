//! Ein Bot spielt so, wie es die ersten Schritte im Spiel vorschlagen. Dient dem Balancing.
use sim::defs::*;
use sim::world::*;

struct Bot {
    plan: Vec<(i32, i32, i32, i32, u8)>,
    next: usize,
    done: usize,
    /// Seit wann der Plan auf diesen Schritt wartet
    since: u32,
    /// Jeden wievielten Gefangenen freilassen, 0 = nie
    free: u32,
}
impl Bot {
    fn new(w: &World) -> Bot {
        let c = w.n as i32 / 2;
        let p = (w.portal as i32 % w.n as i32, w.portal as i32 / w.n as i32);
        // Gang zum Spalt, dann Räume im Startsaal, dann Kammern an den Ecken
        let (ax, az, bx, bz) = if (p.0 - c).abs() > (p.1 - c).abs() { (c, p.1, p.0 - (p.0 - c).signum() * 2, p.1) } else { (p.0, c, p.0, p.1 - (p.1 - c).signum() * 2) };
        let mut plan = vec![
            (ax, az, bx, bz, 255),
            (c - 5, c - 5, c - 3, c - 3, R_TREASURY),
            (c + 3, c - 5, c + 5, c - 3, R_LAIR),
            (c - 5, c + 3, c - 3, c + 5, R_FARM),
            (c + 3, c + 3, c + 5, c + 5, R_LIBRARY),
        ];
        for (sx, sz, r) in [(1, 1, R_LAIR), (-1, 1, R_FARM), (-1, -1, R_TREASURY), (1, -1, R_TRAIN)] {
            let (x, z) = (c + sx * 10, c + sz * 9);
            plan.push((c + sx * 5, c + sz * 6, x, z, 255));
            plan.push((x - 2, z - 2, x + 2, z + 2, r));
        }
        plan.push((c - 1, c + 5, c + 1, c + 12, 255));
        plan.push((c - 3, c + 9, c + 3, c + 12, R_PRISON));
        for (sx, r) in [(1, R_PANTRY), (-1, R_ARMORY)] {
            plan.push((c + sx * 5, c - 1, c + sx * 9, c, 255));
            plan.push((c + sx * 9, c - 3, c + sx * 11, c + 2, r));
        }
        plan.push((c + 12, c - 3, c + 15, c + 2, R_GROW));
        plan.push((c - 14, c - 3, c - 12, c + 2, R_DRY));
        plan.push((c + 16, c - 1, c + 17, c + 1, R_COMPOST));
        plan.push((c - 1, c - 12, c + 1, c - 5, 255));
        plan.push((c - 3, c - 14, c + 3, c - 10, R_TAVERN));
        plan.push((c + 1, c + 9, c + 3, c + 12, R_SMITH));
        plan.push((c - 1, c + 12, c + 1, c + 15, 255));
        plan.push((c - 5, c + 15, c - 1, c + 18, R_TORTURE));
        plan.push((c + 2, c + 13, c + 4, c + 14, R_BUTCHER));
        Bot { plan, next: 0, since: 0, free: 0, done: 0 }
    }
    fn act(&mut self, w: &mut World) {
        let n = w.n;
        // Was noch nicht erforscht ist, muss warten
        if let Some(k) = (0..self.plan.len()).find(|&k| self.plan[k].4 == 255 || w.known(self.plan[k].4)) {
            self.next = k;
        } else {
            (self.next, self.since) = (usize::MAX, w.tick);
        }
        if let Some(&(x0, z0, x1, z1, r)) = self.plan.get(self.next) {
            let rect: Vec<usize> = (z0.min(z1)..=z0.max(z1)).flat_map(|z| (x0.min(x1)..=x0.max(x1)).map(move |x| z as usize * n + x as usize)).collect();
            w.cmd(1, x0, z0, x1, z1, 1);
            let open = rect.iter().all(|&t| w.map[t] == CLAIMED || w.map[t] == HEART || !diggable(w.map[t]) && w.map[t] != FLOOR);
            // Was sich nicht freilegen lässt, wird übersprungen
            if !open && w.tick - self.since > 20 * 60 * 5 {
                self.plan.remove(self.next);
                (self.done, self.since) = (self.done + 1, w.tick);
            } else if open && r == 255 {
                self.plan.remove(self.next);
                (self.done, self.since) = (self.done + 1, w.tick);
            } else if open {
                let cost = rect.iter().filter(|&&t| w.buildable(t)).count() as u32 * ROOM_COST[r as usize];
                let whole = w.gold() >= cost + 100;
                // Teure Räume entstehen nach und nach, wie bei einem Menschen: je Zug eine Handvoll Felder
                if !whole && w.gold() >= 500 && r > R_TRAIN {
                    for t in rect.iter().filter(|&&t| w.buildable(t)).take(4).copied().collect::<Vec<_>>() {
                        w.cmd(2, (t % n) as i32, (t / n) as i32, (t % n) as i32, (t / n) as i32, r as i32);
                    }
                }
                if whole {
                    w.cmd(2, x0, z0, x1, z1, r as i32);
                    self.plan.remove(self.next);
                    (self.done, self.since) = (self.done + 1, w.tick);
                }
            }
        }
        // Nächste Goldader samt Zugang
        if w.mark.iter().filter(|&&m| m == MARK_DIG).count() < 6 + w.unreachable().len() {
            let c = n as i32 / 2;
            let best = (0..n * n).filter(|&t| matches!(w.map[t], GOLD | GEM) && w.dig[t] != u16::MAX).min_by_key(|&t| if w.map[t] == GEM { 25 } else { 0 } + ((t % n) as i32 - c).abs() + ((t / n) as i32 - c).abs());
            // Zugang entlang des Grabfelds, damit Fels umgangen wird
            if let Some(mut t) = best {
                while w.dig[t] != u16::MAX && !walk(w.map[t]) && w.map[t] != HEART {
                    let (x, z) = ((t % n) as i32, (t / n) as i32);
                    w.cmd(1, x, z, x, z, 1);
                    t = [t - 1, t + 1, t - n, t + n].into_iter().min_by_key(|&j| w.dig[j]).unwrap();
                }
            }
        }
        // Ohne Weg zur Treppe kein Export: Gang vom Eingang der Helden herüber
        if w.room_tiles[R_DRY as usize] > 0 && w.tick % 400 == 0 {
            let s = w.stairs[0] as usize;
            if let Some(mut t) = (0..n * n).filter(|&t| w.dig[t] != u16::MAX && w.dig[t] > 0 && (t % n).abs_diff(s % n).max((t / n).abs_diff(s / n)) <= 5).min_by_key(|&t| (w.dig[t], t)) {
                while w.dig[t] != u16::MAX && !walk(w.map[t]) && w.map[t] != HEART {
                    let (x, z) = ((t % n) as i32, (t / n) as i32);
                    w.cmd(1, x, z, x, z, 1);
                    t = [t - 1, t + 1, t - n, t + n].into_iter().min_by_key(|&j| w.dig[j]).unwrap();
                }
            }
        }
        // Mal wird verkauft, mal selbst geraucht
        w.to_bar = w.tick / 12_000 % 3 == 2;
        if w.units.iter().filter(|u| u.kind == WORKER).count() < 20 && w.gold() > w.worker_cost() + 500 {
            w.cmd(8, 0, 0, 0, 0, 0);
        }
        if let Some(i) = w.stash.iter().filter(|i| !i.worn && i.might() > w.gear(i.slot as usize)).map(|i| i.id).next() {
            w.cmd(12, i as i32, 0, 0, 0, 0);
        }
        let jail: Vec<u32> = w.units.iter().filter(|u| u.task == sim::ai::T_JAIL).map(|u| u.id).collect();
        // Hebel auf Futter, damit niemand umsonst sitzt
        w.feed = true;
        // Mit Folterkammer erst brechen, dann freilassen. Der Rest geht in den Bottich oder in die Küche.
        let rack = w.room_tiles[R_TORTURE as usize] > 0;
        for id in jail {
            let use_ = w.units.iter().find(|u| u.id == id).map_or(0, |u| u.usage);
            if self.free > 0 && id % self.free == 0 {
                if !rack || use_ & BROKEN != 0 {
                    w.cmd(11, id as i32, 1, 0, 0, 0);
                } else if use_ & USE_RACK == 0 {
                    w.cmd(11, id as i32, 4, 0, 0, 0);
                }
            }
        }
    }
}

#[test]
fn sensible_play_survives_and_stays_interesting() {
    let mut fell = [0; 5];
    for (d, free) in [(1, 4), (2, 0), (2, 4), (3, 0), (4, 0)] {
        for seed in [7, 40, 99] {
            let mut w = World::new(seed, 64, false);
            w.cmd(15, d, 1, 0, 0, 0);
            let mut bot = Bot::new(&w);
            bot.free = free;
            let mut line = String::new();
            let mut low = HEART_HP;
            let mut all = [0.0f32; 2];
            // Flucht begonnen, entkommen, entschärft, gesegnet, erweckt, Blutrausch
            let mut seen = [0u32; 6];
            for t in 0..20 * 60 * 75u32 {
                if t % 40 == 0 {
                    bot.act(&mut w);
                }
                w.step(false);
                for e in w.events.drain(..) {
                    if let Some(k) = [E_ROUT, E_FLED, E_DISARM, E_BLESS, E_RISE, E_FURY].iter().position(|&c| c == e.code) {
                        seen[k] += 1;
                    }
                }
                low = low.min(w.heart_hp);
                for (k, at) in [(0, 10), (1, RESEARCH.len())] {
                    if all[k] == 0.0 && w.research as usize >= at { all[k] = t as f32 / 1200.0; }
                }
                if t % (20 * 60 * 15) == 20 * 60 * 15 - 1 {
                    let crew: Vec<u8> = w.units.iter().filter(|u| creature(u.kind)).map(|u| u.level).collect();
                    line += &format!("| {:2.0}min G{} K{} L{:.1} R{:.0} W{} A{:.2} ", t as f32 / 1200.0, w.gold(), crew.len(), crew.iter().map(|&l| l as f32).sum::<f32>() / crew.len().max(1) as f32, w.fame, w.wave_no, w.adapt);
                }
                if w.over {
                    line += &format!("| gefallen nach {} min, Gruppe {}", t / 1200, w.wave_no);
                    fell[d as usize] += (free == 0 || d == 1) as u32;
                    break;
                }
            }
            println!("Stufe {d} frei {free} Karte {seed}: Plan {} offen {} Forschung {} Räume nach {:.1} min, alles nach {:.1} min, Herz min {low:.0}, Helden {}/{} gefangen {} verloren {} gegangen {} fest {} Export {} Bar {} Premium {}/{} Nah {}/{} {line}", bot.done, bot.plan.len(), w.research, all[0], all[1], w.stats.slain, w.stats.stolen, w.stats.caught, w.stats.lost, w.stats.left, w.stuck, w.stats.export, w.stats.tavern, w.stats.grown_p, w.stats.grown, w.stats.near, w.wave_no);
        }
    }
    assert_eq!(fell[1], 0, "Leicht muss mit vernünftigem Spiel zu halten sein");
    assert_eq!(fell[2], 0, "Normal muss mit vernünftigem Spiel zu halten sein");
}

#[test]
#[ignore]
fn waves_in_detail() {
    // KARTE und STUFE als Umgebungsvariablen
    let var = |k: &str, d: u32| std::env::var(k).ok().and_then(|v| v.parse().ok()).unwrap_or(d);
    let mut w = World::new(var("KARTE", 7), 64, false);
    w.cmd(15, var("STUFE", 2) as i32, 1, 0, 0, 0);
    let mut bot = Bot::new(&w);
    let mut no = 0;
    for t in 0..20 * 60 * 75u32 {
        if t % 40 == 0 { bot.act(&mut w); }
        w.step(false);
        w.events.clear();
        if w.wave_no != no {
            no = w.wave_no;
            let b = w.bands.last().unwrap();
            let sum = |f: &dyn Fn(&Unit) -> bool| w.units.iter().filter(|u| f(u)).map(|u| power(u.kind, u.level)).sum::<f32>();
            println!("min {:.1} Welle {no} Art {} Köpfe {} Kraft {:.0} gegen {:.0} ({} Kreaturen) Ruf {:.0} adapt {:.2} Herz {:.0}", t as f32 / 1200., b.mode, b.size, sum(&|u| u.threat()) + b.rear.iter().map(|&e| power(e as u8, (e >> 8) as u8)).sum::<f32>(), w.strength(), w.units.iter().filter(|u| creature(u.kind)).count(), w.fame, w.adapt, w.heart_hp);
        }
        if t % 400 == 0 && !w.bands.is_empty() && w.bands.iter().any(|b| b.gather == 0) {
            let mut tasks = std::collections::BTreeMap::new();
            w.units.iter().filter(|u| u.threat()).for_each(|u| *tasks.entry(u.task).or_insert(0) += 1);
            let mut ours = std::collections::BTreeMap::new();
            w.units.iter().filter(|u| creature(u.kind)).for_each(|u| *ours.entry(u.task).or_insert(0) += 1);
            println!("   {:.1} Helden {tasks:?} nah {} | wir {ours:?} | Herz {:.0} ruft {} verloren {} bewusstlos {}", t as f32 / 1200., w.close, w.heart_hp, w.danger, w.stats.lost, w.stats.fainted);
        }
        if w.over { println!("gefallen {}", t / 1200); break; }
    }
}
