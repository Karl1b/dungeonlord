//! Gemüt der Kreaturen: Wesenszüge, Zuneigung zwischen den Arten, Freundschaften und Feindschaften, Wünsche und Trotz.
use crate::ai::*;
use crate::defs::*;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::{io_fields, world::*};

// Wesenszüge, Namen in web/texte.js (WESEN)
pub const TR_LAZY: u8 = 1;
pub const TR_BUSY: u8 = 2;
pub const TR_GREEDY: u8 = 3;
pub const TR_GLUTTON: u8 = 4;
pub const TR_COWARD: u8 = 5;
pub const TR_BOLD: u8 = 6;
pub const TR_HOTHEAD: u8 = 7;
pub const TR_SOCIAL: u8 = 8;
pub const TR_LONER: u8 = 9;
pub const TR_VAIN: u8 = 10;
pub const TR_LOYAL: u8 = 11;
pub const TR_GRUDGE: u8 = 12;
pub const TRAITS: u8 = 12;

// Wünsche, Namen in web/texte.js (WUNSCH)
pub const W_PAY: u8 = 1;
pub const W_MEAT: u8 = 2;
pub const W_PARTY: u8 = 3;
pub const W_GEAR: u8 = 4;
pub const W_FIGHT: u8 = 5;
pub const W_AWAY: u8 = 6;
pub const W_KRAUT: u8 = 7;

/// Ab dieser Zuneigung sind sie Kumpels, darunter gespiegelt Feinde
pub const FRIEND: i16 = 40;
/// Ab hier wird die Arbeit verweigert
pub const DEFIANT: f32 = 60.0;
const BONDS: usize = 10;
/// Alle zwei Sekunden kommt jede Kreatur einmal dran
const BEAT: u32 = 40;

#[derive(Clone, Copy, Default)]
pub struct Bond {
    pub id: u32,
    pub v: i16,
}
impl Io for Bond {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; id v);
    }
}

/// Kennzeichen im Ziel eines Plans: Der Weg ist ein Umzug
pub const MOVING: u32 = u32::MAX;
/// Dauer des Treueschwurs in Ticks
pub const OATH_TIME: u16 = 96;
/// Jemand, dem man lieber aus dem Weg geht
pub struct Rival {
    pub tile: usize,
    pub room: u16,
    /// Echte Abneigung, nicht nur eine Art, die man nicht mag
    pub hard: bool,
}
impl Rival {
    pub fn off(&self, t: usize, n: usize) -> usize {
        (t % n).abs_diff(self.tile % n).max((t / n).abs_diff(self.tile / n))
    }
    /// Umweg, den man für einen Platz ohne ihn in Kauf nimmt
    pub fn cost(&self, t: usize, n: usize, rooms: &[u16]) -> u16 {
        let k = if self.hard { 2 } else { 1 };
        if self.room != u16::MAX && rooms[t] == self.room { 14 * k } else if self.off(t, n) <= 2 { 6 * k } else { 0 }
    }
}

/// Mögen sich zwei Arten? Gilt in beide Richtungen.
pub fn affinity(a: u8, b: u8) -> i16 {
    if a == b {
        return 1;
    }
    match (a.min(b), a.max(b)) {
        (SCHRAT, ORK) | (DAEMON, ORK) | (HEXER, HEXE) | (MORCHLING, HEXE) | (DAEMON, HEXER) | (ZELLENGEIST, DOMINA) | (ZELLENGEIST, NACHTMAHR) | (ROSTKNECHT, DUNKELRITTER) | (NACHTMAHR, DUNKELRITTER) | (ZELLENGEIST, SCHURKE) => 2,
        (SCHRAT, MORCHLING) | (MORCHLING, DAEMON) | (HEXER, ORK) | (ORK, HEXE) | (DAEMON, NACHTMAHR) | (ROSTKNECHT, DOMINA) | (HEXER, ZELLENGEIST) | (SCHURKE, DUNKELRITTER) | (SCHRAT, SCHURKE) => -2,
        _ => 0,
    }
}
/// Zulage, mit der sich eine Forderung nach Gold erledigt
pub fn raise_cost(u: &Unit) -> u32 {
    (15 + 12 * u.level as u32) * if u.has(TR_GREEDY) { 3 } else { 2 } / 2
}

impl Unit {
    pub fn has(&self, t: u8) -> bool {
        self.nature.0 == t || self.nature.1 == t
    }
    pub fn bond(&self, id: u32) -> i16 {
        self.bonds.iter().find(|b| b.id == id).map_or(0, |b| b.v)
    }
    pub fn feel(&mut self, id: u32, d: i16) {
        if let Some(b) = self.bonds.iter_mut().find(|b| b.id == id) {
            b.v = (b.v + d).clamp(-100, 100);
            return;
        }
        if self.bonds.len() >= BONDS {
            // Der gleichgültigste Bekannte wird vergessen
            let k = (0..self.bonds.len()).min_by_key(|&k| self.bonds[k].v.abs()).unwrap();
            if self.bonds[k].v.abs() > 25 {
                return;
            }
            self.bonds.remove(k);
        }
        self.bonds.push(Bond { id, v: d });
    }
    /// Arbeitseifer als Faktor
    pub fn drive(&self) -> f32 {
        (if self.has(TR_BUSY) { 1.2 } else if self.has(TR_LAZY) { 0.8 } else { 1.0 }) * if self.zeal > 0 { 1.35 } else { 1.0 } * if self.high > 0 { 0.6 } else { 1.0 }
    }
    /// Wesenszüge aus der Kennung, zwei verschiedene, keine Gegensätze
    pub fn born(&mut self, r: &mut u32) {
        let a = (rng(r) % TRAITS as u32) as u8 + 1;
        let mut b = (rng(r) % TRAITS as u32) as u8 + 1;
        let clash = |a: u8, b: u8| a == b || matches!((a.min(b), a.max(b)), (TR_LAZY, TR_BUSY) | (TR_COWARD, TR_BOLD) | (TR_SOCIAL, TR_LONER));
        while clash(a, b) {
            b = b % TRAITS + 1;
        }
        self.nature = (a, b);
        self.want_t = 60 + (rng(r) % 90) as u16;
    }
}

impl World {
    /// Ein Wunsch geht in Erfüllung
    pub fn satisfy(&mut self, k: usize, w: u8) {
        let u = &mut self.units[k];
        if u.want != w {
            return;
        }
        please(u);
        let (x, z, id) = (u.x, u.z, u.id);
        self.event(E_PLEASED, x, z, id as f32);
    }

    /// Zulage auszahlen
    pub fn pay_raise(&mut self, id: u32) -> u32 {
        let Some(k) = self.units.iter().position(|u| u.id == id && creature(u.kind) && u.hp > 0.0) else { return 0 };
        let cost = raise_cost(&self.units[k]);
        if !self.spend(cost) {
            self.event(E_NOGOLD, 0.0, 0.0, 0.0);
            return 0;
        }
        let u = &mut self.units[k];
        u.purse = u.purse.saturating_add(cost as u16).min(900);
        u.mood = (u.mood + 8.0).min(100.0);
        u.spite = (u.spite - 12.0).max(0.0);
        self.satisfy(k, W_PAY);
        1
    }

    /// Einmal je Tick, jede Kreatur alle zwei Sekunden
    pub fn society(&mut self) {
        self.slap_t = self.slap_t.saturating_sub(1);
        let tick = self.tick;
        if !self.units.iter().any(|u| creature(u.kind) && (tick + u.id * 7) % BEAT == 0) {
            return;
        }
        let calm = !self.danger && !self.raid;
        let mut us = std::mem::take(&mut self.units);
        let mut rows = us.iter().filter(|u| u.task == T_QUARREL).count();
        for i in 1..us.len() {
            if !creature(us[i].kind) || us[i].held || us[i].hp <= 0.0 || (tick + us[i].id * 7) % BEAT != 0 {
                continue;
            }
            let mut u = std::mem::take(&mut us[i]);
            let awake = !matches!(u.task, T_SLEEP | T_BOUND);
            let (mut near, mut pals) = (0, 0);
            for o in us.iter().filter(|o| creature(o.kind) && !o.held && o.hp > 0.0) {
                let q = (o.x - u.x).hypot(o.z - u.z);
                if q > 3.0 {
                    continue;
                }
                // Mitrauchen entspannt und hebt die Laune ein wenig
                if o.high > 0 && u.high == 0 {
                    u.mellow = u.mellow.max(crate::kraut::HAZE);
                    u.mood = (u.mood + 0.4).min(u.mood.max(85.0));
                }
                let v = u.bond(o.id);
                if u.task == T_FIGHT && v >= FRIEND {
                    pals += 1;
                }
                if q > 1.7 || !awake {
                    continue;
                }
                near += 1;
                // Zuneigung wächst mit gemeinsam verbrachter Zeit
                let mut d = affinity(u.kind, o.kind).max(if u.high > 0 { 2 } else if u.mellow > 0 { 1 } else { -9 });
                if u.task == T_FIGHT && o.task == T_FIGHT {
                    d += 3;
                } else if u.task == T_PARTY && o.task == T_PARTY {
                    d += 2;
                }
                d += u.has(TR_SOCIAL) as i16 - u.has(TR_HOTHEAD) as i16 - (u.spite > DEFIANT) as i16;
                // Gleichgültige lernen sich nur zufällig kennen
                if d == 0 {
                    d = (rng(&mut u.rng) % 7 == 0) as i16 * if rng(&mut u.rng) % 5 < 3 { 1 } else { -1 };
                }
                if d != 0 && (v != 0 || rng(&mut u.rng) % 3 == 0) && (v.abs() < 60 || rng(&mut u.rng) % 4 == 0) {
                    u.feel(o.id, d);
                }
                u.mood = (u.mood + if v >= FRIEND { 0.8 } else if v <= -FRIEND { -0.9 } else { 0.0 }).clamp(2.0, 100.0);
            }
            u.pals = pals.min(2);
            if u.has(TR_LONER) && near > 3 {
                u.mood = (u.mood - 0.5).max(5.0);
            }
            if u.has(TR_SOCIAL) && near == 0 && awake {
                u.mood = (u.mood - 0.15).max(20.0);
            }
            // Ältere Gefühle verblassen, außer bei Nachtragenden
            if rng(&mut u.rng) % 40 == 0 {
                let keep = u.has(TR_GRUDGE);
                for b in u.bonds.iter_mut() {
                    if b.v > 0 || !keep {
                        b.v -= b.v.signum();
                    }
                }
                u.bonds.retain(|b| b.v != 0);
            }
            // Trotz legt sich, bei Mächtigen langsam und nie ganz
            let floor = (u.level as f32 - 3.0).max(0.0) * 3.0;
            let ease = (0.62 - 0.05 * u.level as f32).max(0.1) * if u.has(TR_LOYAL) { 2.0 } else { 1.0 };
            u.spite = if u.spite > floor { (u.spite - ease).max(floor) } else { (u.spite + 0.05).min(floor) };
            self.wishes(&mut u, &us);
            self.bother(&mut u, &mut us);
            if u.spite >= 100.0 && !u.leaving {
                u.leaving = true;
                u.idle();
                self.event(E_LEAVE, u.x, u.z, u.kind as f32);
            }
            // Streit: Feinde, die sich im Frieden zu nahe kommen
            if calm && rows < 4 && awake && u.high == 0 && u.mellow == 0 && !u.leaving && u.level > 0 && u.hp > u.max_hp() * 0.6 && !matches!(u.task, T_FIGHT | T_QUARREL | T_EVAC | T_LEAVE | T_FLEE | T_OATH) {
                let hot = u.has(TR_HOTHEAD);
                let rival = (1..us.len()).find(|&j| {
                    let o = &us[j];
                    let v = u.bond(o.id);
                    creature(o.kind) && !o.held && o.high == 0 && o.mellow == 0 && o.hp > o.max_hp() * 0.5 && (o.x - u.x).hypot(o.z - u.z) < 1.8 && v <= if hot { -26 } else { -FRIEND - 14 } && !matches!(o.task, T_FIGHT | T_QUARREL | T_BOUND | T_SLEEP | T_EVAC | T_LEAVE | T_OATH | T_FAINT)
                });
                if let Some(j) = rival.filter(|_| rng(&mut u.rng) % 100 < 5 + (u.spite * 0.14) as u32 + 5 * hot as u32) {
                    let o = &mut us[j];
                    o.idle();
                    (o.task, o.target, o.timer, o.think) = (T_QUARREL, u.id, 0, 40);
                    let id = o.id;
                    o.feel(u.id, -4);
                    u.idle();
                    (u.task, u.target, u.timer, u.think) = (T_QUARREL, id, 0, 40);
                    rows += 2;
                    self.stats.quarrels += 1;
                    self.event(E_QUARREL, u.x, u.z, u.id as f32);
                }
            }
            us[i] = u;
        }
        self.units = us;
    }

    /// Wer arbeitet oder schläft, will keine Wühler um sich haben. Manchmal setzt es einen Tritt.
    fn bother(&mut self, u: &mut Unit, us: &mut [Unit]) {
        if !u.path.is_empty() || !matches!(u.task, T_TRAIN | T_STUDY | T_FORGE | T_CRAFT | T_TORMENT | T_SLEEP) {
            return;
        }
        let near = (1..us.len()).find(|&j| us[j].kind == WORKER && !us[j].held && us[j].hp > 0.0 && (us[j].x - u.x).hypot(us[j].z - u.z) < 1.5 && clear_line(self.n, &self.map, u.x, u.z, us[j].x, us[j].z, 0.0));
        let Some(j) = near else { return };
        let k = if u.has(TR_HOTHEAD) || u.kind == HEXER { 2.0 } else if u.has(TR_LOYAL) || u.has(TR_SOCIAL) { 0.5 } else { 1.0 };
        u.irk = 70;
        u.mood = (u.mood - 0.9 * k).max(12.0f32.min(u.mood));
        if u.task == T_SLEEP || rng(&mut u.rng) % 100 >= (11.0 * k) as u32 {
            return;
        }
        let o = &mut us[j];
        let (dx, dz) = (o.x - u.x, o.z - u.z);
        let l = dx.hypot(dz).max(0.05);
        o.hp = (o.hp - o.max_hp() * 0.06).max((o.max_hp() * 0.15).min(o.hp));
        (o.flash, o.kx, o.kz, o.zeal) = (3, dx / l * 0.09, dz / l * 0.09, o.zeal.max(80));
        (u.dx, u.dz) = (dx / l, dz / l);
        let (x, z) = (o.x, o.z);
        self.event(E_KICK, x, z, u.id as f32);
    }

    /// Erfahrene Kreaturen haben Ansprüche
    fn wishes(&mut self, u: &mut Unit, us: &[Unit]) {
        u.want_t = u.want_t.saturating_sub(1);
        if u.want == W_AWAY && !us.iter().any(|o| creature(o.kind) && o.hp > 0.0 && u.bond(o.id) <= -FRIEND) {
            please(u);
            self.event(E_PLEASED, u.x, u.z, u.id as f32);
        }
        // Wer auf Entzug ist, denkt an nichts anderes
        if u.craving() && u.want != W_KRAUT {
            (u.want, u.want_t) = (W_KRAUT, 130);
            self.event(E_WISH, u.x, u.z, u.id as f32);
        }
        if u.want_t > 0 || (u.level < 4 && u.want == 0) {
            return;
        }
        if u.want == 0 {
            let mut list = vec![W_PAY, W_PAY];
            if self.room_tiles[R_TAVERN as usize] > 0 {
                list.extend([W_MEAT, W_PARTY, W_PARTY]);
            }
            if u.level >= 5 {
                list.push(W_FIGHT);
            }
            if u.perk.score < u.level as f32 * 1.2 {
                list.push(W_GEAR);
            }
            if us.iter().any(|o| creature(o.kind) && u.bond(o.id) <= -FRIEND) {
                list.extend([W_AWAY, W_AWAY]);
            }
            u.want = list[rng(&mut u.rng) as usize % list.len()];
            u.want_t = 130;
            self.event(E_WISH, u.x, u.z, u.id as f32);
        } else {
            u.want = 0;
            u.want_t = pause(u);
            let k = if u.has(TR_LOYAL) { 0.5 } else if u.has(TR_VAIN) { 1.4 } else { 1.0 };
            u.spite = (u.spite + (6.0 + 1.7 * u.level as f32) * k).min(100.0);
            u.mood = (u.mood - 6.0 * k).max(3.0);
            if u.spite > DEFIANT {
                self.event(E_SULK, u.x, u.z, u.id as f32);
            }
        }
    }

    /// Prügelei unter Kreaturen. Gekämpft wird mit Fäusten und nie bis zum Tod.
    pub fn quarrel(&mut self, us: &mut [Unit], i: usize) {
        let id = us[i].id;
        let j = us.binary_search_by_key(&us[i].target, |o| o.id).ok().filter(|&j| us[j].task == T_QUARREL && us[j].target == id && !us[j].held && us[j].hp > 0.0);
        let Some(j) = j.filter(|_| !self.danger) else { return us[i].idle() };
        let (ex, ez) = (us[j].x - us[i].x, us[j].z - us[i].z);
        let q = ex.hypot(ez).max(0.01);
        us[i].timer = us[i].timer.saturating_add(1);
        us[i].think = us[i].think.max(2);
        if q > 3.0 || us[i].timer > 340 {
            us[j].idle();
            return us[i].idle();
        }
        if q > 0.42 {
            let u = &mut us[i];
            return self.head(u, ex / q, ez / q, q);
        }
        let u = &mut us[i];
        (u.dx, u.dz, u.anim) = (ex / q, ez / q, A_HIT);
        if (self.tick + id * 5) % 24 != 0 {
            return;
        }
        let hit = def(u.kind).dmg * level_factor(u.level) * 0.35;
        let o = &mut us[j];
        let low = o.max_hp() * 0.3;
        o.hp = (o.hp - hit).max(low.min(o.hp));
        o.flash = 2;
        (o.kx, o.kz) = (ex / q * 0.03, ez / q * 0.03);
        let (x, z, kind, oid) = (o.x, o.z, o.kind, o.id);
        let beaten = o.hp < o.max_hp() * 0.45 || us[i].timer > 260;
        self.event(E_HIT, x, z, kind as f32);
        if beaten {
            // Manchmal ist danach alles geklärt
            let peace = rng(&mut us[i].rng) % 100 < 32;
            let d = if peace { 70 } else { -8 };
            us[i].feel(oid, d);
            us[j].feel(id, d);
            us[i].mood = (us[i].mood + 5.0).min(100.0);
            us[i].spite = (us[i].spite - 6.0).max(0.0);
            us[j].mood = (us[j].mood - if peace { 0.0 } else { 6.0 }).max(3.0);
            us[i].idle();
            us[j].idle();
            if peace {
                self.event(E_PEACE, x, z, id as f32);
            }
        }
    }

    /// Wem geht diese Kreatur gerade lieber aus dem Weg?
    pub fn rivals(&self, us: &[Unit], u: &Unit) -> Vec<Rival> {
        us.iter()
            .filter(|o| creature(o.kind) && o.id != u.id && !o.held && o.hp > 0.0)
            .filter_map(|o| {
                let v = u.bond(o.id);
                let hard = v <= -25;
                (hard || v < 10 && affinity(u.kind, o.kind) < 0).then(|| Rival { tile: o.at(self.n), room: self.room_id[o.at(self.n)], hard })
            })
            .collect()
    }

    /// Eine eigene Kreatur wurde geschlachtet. Wer sie mochte, nimmt es übel. Ihr Fleisch essen sie trotzdem.
    pub fn betray(&mut self, id: u32, kind: u8) {
        let mut said = 0;
        for k in 0..self.units.len() {
            let u = &mut self.units[k];
            if !creature(u.kind) || u.id == id || u.hp <= 0.0 {
                continue;
            }
            let v = u.bond(id);
            u.bonds.retain(|b| b.id != id);
            let (mood, spite) = if v >= FRIEND { (-32.0, 34.0) } else if v >= 12 { (-14.0, 14.0) } else if v <= -FRIEND { (10.0, -6.0) } else if u.kind == kind { (-6.0, 5.0) } else { continue };
            let soft = if u.has(TR_LOYAL) && spite > 0.0 { 0.6 } else if u.has(TR_GRUDGE) && spite > 0.0 { 1.3 } else { 1.0 };
            u.mood = (u.mood + mood * soft).clamp(1.0, 100.0);
            u.spite = (u.spite + spite * soft).clamp(0.0, 99.0);
            if v >= 12 && said < 4 {
                said += 1;
                let (x, z, a) = (u.x, u.z, u.id as f32);
                self.event(E_OUTRAGE, x, z, a);
            }
        }
    }

    /// Jemand ist gestorben: Kumpels trauern und werden wütend, Feinde freuen sich
    pub fn mourn(&mut self, us: &mut [Unit], id: u32) {
        for u in us.iter_mut().filter(|u| creature(u.kind) && u.hp > 0.0) {
            let v = u.bond(id);
            if v >= FRIEND {
                u.mood = (u.mood - 14.0).max(4.0);
                if u.task == T_FIGHT {
                    (u.fury, u.rush) = (u.fury.max(160), u.rush | 2);
                    self.event(E_FURY, u.x, u.z, u.kind as f32);
                }
            } else if v <= -FRIEND {
                u.mood = (u.mood + 10.0).min(100.0);
            }
            u.bonds.retain(|b| b.id != id);
        }
    }
}
fn pause(u: &mut Unit) -> u16 {
    (90 + rng(&mut u.rng) % 110) as u16 * (16 - u.level.min(10) as u16) / 10
}
pub fn please(u: &mut Unit) {
    u.want = 0;
    u.want_t = pause(u);
    u.mood = (u.mood + 14.0).min(100.0);
    u.spite = (u.spite - 24.0).max(0.0);
}
