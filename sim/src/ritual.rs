//! Folter: Gefangene werden aus der Zelle auf ein Gerät geführt, gefesselt und gebrochen. Führt auch zur Schlachterei.
use crate::ai::*;
use crate::defs::*;
use crate::halle::hash;
use crate::nav::*;
use crate::save::{Ar, Io};
use crate::{io_fields, world::*};

// Freigaben eines Gefangenen, Bits in Unit::usage
pub const USE_FOOD: u8 = 1;
/// Portionen Heldenfleisch aus einem Gefangenen
pub const CUTS: u16 = 4;
pub const USE_RACK: u8 = 4;
/// Gebrochen: Die Folter ist durch
pub const BROKEN: u8 = 8;
/// Kein Gefangener, sondern ein zurückgekehrter Rächer
pub const AVENGER: u8 = 16;
/// Wurde schon einmal von einem Erzengel zurückgeholt. Geht nicht an die Anzeige.
pub const RISEN: u8 = 128;

/// So lange liegt eine eigene Kreatur auf der Streckbank
const OWN_RACK: u16 = 20 * 24;

/// Freigelassener, der sich gemerkt hat, was hier war
#[derive(Clone, Copy, Default)]
pub struct Grudge {
    pub kind: u8,
    pub level: u8,
}
impl Io for Grudge {
    fn io(&mut self, a: &mut Ar) {
        io_fields!(a, self; kind level);
    }
}

impl World {
    /// Hier steht ein Tisch oder ein Foltergerät
    pub fn device(&self, t: usize) -> bool {
        self.room[t] == R_TORTURE && (t % self.n + t / self.n) % 2 == 1
    }
    pub fn room_eff(&self, kind: u8) -> f32 {
        self.rooms.iter().filter(|r| r.kind == kind).map(|r| r.eff).fold(0.5, f32::max)
    }

    /// Wer muss wohin geführt werden: Feld, Kennung, Ziel. Nur außerhalb des Ticks aufrufen.
    pub fn plan_leads(&self, out: &mut Vec<(usize, u32, usize)>, racks: &mut Vec<usize>, hooks: u32) {
        out.clear();
        racks.clear();
        if self.room_tiles[R_TORTURE as usize] == 0 && !self.feed {
            return;
        }
        let n = self.n;
        let captives: Vec<&Unit> = self.units.iter().filter(|u| hero(u.kind) && u.hp > 0.0 && !u.held && matches!(u.task, T_JAIL | T_BOUND)).collect();
        let led = |id: u32| self.units.iter().any(|w| w.kind == WORKER && matches!(w.task, T_FETCH | T_LEAD) && w.target == id);
        let mut free: Vec<usize> = (0..n * n).filter(|&t| self.store[t] == 0 && (self.device(t) || self.room[t] == R_PRISON)).collect();
        let mut spot = |r: u8| free.iter().position(|&t| self.room[t] == r).map(|k| free.remove(k));
        let bound = |u: &Unit, r: u8| u.task == T_BOUND && self.room[u.at(n)] == r;
        racks.extend(captives.iter().filter(|u| bound(u, R_TORTURE) && u.usage & (USE_RACK | BROKEN) == USE_RACK).map(|u| u.at(n)));
        for u in captives.iter().filter(|u| !led(u.id)) {
            if out.iter().any(|l| l.1 == u.id) {
                continue;
            }
            let back = bound(u, R_TORTURE) && u.usage & (USE_RACK | BROKEN) != USE_RACK;
            let to = if back {
                spot(R_PRISON)
            } else if u.task == T_JAIL && u.usage & (USE_RACK | BROKEN) == USE_RACK {
                spot(R_TORTURE)
            } else {
                None
            };
            if let Some(t) = to {
                out.push((u.at(n), u.id, t));
            }
        }
        // Hebel auf Futter: Wer in der Zelle sitzt und für nichts anderes vorgesehen ist, kommt unters Beil
        if self.feed && hooks >= CUTS as u32 {
            let block = (0..n * n).find(|&t| self.room[t] == R_BUTCHER && self.dh[t] != FAR);
            let busy = captives.iter().filter(|u| u.task == T_BOUND && self.room[u.at(n)] != R_TORTURE).count();
            if let Some(t) = block.filter(|_| busy < 2) {
                let next = captives.iter().find(|u| u.task == T_JAIL && u.usage & USE_RACK == 0 && !led(u.id) && !out.iter().any(|l| l.1 == u.id));
                out.extend(next.map(|u| (u.at(n), u.id, t)));
            }
        }
    }

    /// Wühler hat die Zelle erreicht und nimmt den Gefangenen mit
    pub fn fetch(&mut self, us: &mut [Unit], i: usize) {
        let n = self.n;
        let (id, at) = (us[i].target, us[i].at(n));
        let to = self.stock.leads.iter().find(|l| l.1 == id).map(|l| l.2).filter(|&t| self.store[t] == 0 || self.room[t] == R_BUTCHER);
        let j = us.binary_search_by_key(&id, |u| u.id).ok().filter(|&j| matches!(us[j].task, T_JAIL | T_BOUND) && us[j].hp > 0.0);
        let way = to.and_then(|to| nearest(n, &self.map, at, FAR, |t, _| (t == to).then_some(0)));
        let (Some(j), Some((t, path))) = (j, way) else { return us[i].idle() };
        let from = us[j].at(n);
        self.store[from] = 0;
        if self.room[t] != R_BUTCHER {
            self.store[t] = 1;
        }
        (us[j].task, us[j].timer) = (T_BOUND, 12);
        (us[i].task, us[i].tile, us[i].path) = (T_LEAD, t as u16, path);
        self.objs = true;
    }

    /// Führt den Gefesselten an seinen Platz
    pub fn lead(&mut self, us: &mut [Unit], i: usize, arrived: bool) {
        let n = self.n;
        let t = us[i].tile as usize;
        let j = us.binary_search_by_key(&us[i].target, |u| u.id).ok().filter(|&j| us[j].task == T_BOUND && us[j].hp > 0.0);
        let Some(j) = j.filter(|_| matches!(self.room[t], R_TORTURE | R_PRISON | R_BUTCHER)) else {
            if matches!(self.room[t], R_TORTURE | R_PRISON) {
                self.store[t] = 0;
            }
            return us[i].idle();
        };
        us[i].vx *= 0.75;
        us[i].vz *= 0.75;
        let (x, z, dx, dz) = (us[i].x, us[i].z, us[i].dx, us[i].dz);
        let h = &mut us[j];
        h.timer = 12;
        (h.x, h.z, h.dx, h.dz) = (x - dx * 0.2, z - dz * 0.2, dx, dz);
        if !walk(self.map[h.at(n)]) {
            (h.x, h.z) = (x, z);
        }
        if arrived && self.room[t] == R_BUTCHER {
            // bury() zerlegt ihn
            h.hp = 0.0;
            return us[i].idle();
        }
        if arrived {
            (h.x, h.z, h.dx, h.dz) = ((t % n) as f32 + 0.5, (t / n) as f32 + 0.5, 0.0, 1.0);
            self.store[t] = 1 + h.kind as u16;
            self.objs = true;
            let (kind, room) = (h.kind, self.room[t]);
            if room == R_PRISON {
                h.task = T_JAIL;
            } else {
                self.event(E_BOUND, x, z, kind as f32);
            }
            us[i].idle();
        }
    }

    /// Gefesselter Held, einmal je Tick
    pub fn bound(&mut self, u: &mut Unit) {
        u.anim = A_SLEEP;
        let at = u.at(self.n);
        let room = self.room[at];
        if u.timer > 0 {
            u.timer -= 1;
        }
        if room == R_TORTURE && u.timer == 0 && u.usage & (USE_RACK | BROKEN) == USE_RACK {
            let eff = self.rooms.get(self.room_id[at] as usize).map_or(0.5, |r| r.eff);
            let helped = self.claims[at] > 0;
            u.mood -= if helped { 0.12 * eff } else { 0.03 };
            if (self.tick + u.id * 7) % if helped { 46 } else { 130 } == 0 {
                self.event(E_TORMENT, u.x, u.z, u.kind as f32);
            }
            if u.mood <= 0.0 {
                u.mood = 0.0;
                u.usage = (u.usage & !USE_RACK) | BROKEN;
                self.stats.broken += 1;
                self.event(E_BROKEN, u.x, u.z, u.kind as f32);
            }
        }
        if u.timer == 0 && room != R_TORTURE {
            // Niemand hält ihn mehr
            if room == R_PRISON {
                u.task = T_JAIL;
                self.store[at] = 1 + u.kind as u16;
            } else {
                u.task = T_MARCH;
                u.think = 0;
                self.event(E_ESCAPED, u.x, u.z, u.kind as f32);
            }
        }
    }

    /// Eigene Kreatur auf dem Gerät. Bringt nur Ärger, außer bei der Domina.
    pub fn own_rack(&mut self, u: &mut Unit) {
        let at = u.at(self.n);
        if self.room[at] != R_TORTURE {
            return u.idle();
        }
        let t = u.tile as usize;
        (u.x, u.z, u.dx, u.dz) = ((at % self.n) as f32 + 0.5, (at / self.n) as f32 + 0.5, 0.0, 1.0);
        u.anim = A_SLEEP;
        self.store[t] = 1 + u.kind as u16;
        let floor = u.max_hp() * 0.3;
        u.hp = (u.hp - 0.03).max(floor.min(u.hp));
        if u.kind == DOMINA {
            u.mood = (u.mood + 0.12).min(100.0);
            u.tired = (u.tired - 0.03).max(0.0);
        } else {
            u.mood = (u.mood - 0.13).max(0.0);
        }
        if u.timer % 50 == 20 {
            self.event(E_TORMENT, u.x, u.z, u.kind as f32);
        }
        if u.timer > OWN_RACK {
            self.store[t] = 0;
            u.idle();
        }
    }

    /// Freigabe nach der Folter: Wird er einer von uns? Sonst entscheidet sich an der Treppe, was er daraus macht.
    pub fn set_free(&mut self, id: u32) {
        let r = rng(&mut self.rng) % 100;
        let Some(u) = self.units.iter_mut().find(|u| u.id == id) else { return };
        if u.usage & BROKEN != 0 && r < 14 {
            // Läuft über: Aus ihm wird eine Kreatur, die zu ihm passt, mit seiner ganzen Erfahrung
            let old = u.kind;
            u.kind = turncoat(old);
            (u.usage, u.carry, u.owed, u.bed) = (0, 0, 0, 0);
            (u.hunger, u.tired, u.mood, u.extra) = (30.0, 30.0, 90.0, 0.0);
            u.hp = u.max_hp();
            u.idle();
            let mut r = u.rng | 1;
            u.born(&mut r);
            u.vow = 1;
            let (x, z) = (u.x, u.z);
            self.event(E_DEFECT, x, z, old as f32);
            return;
        }
        u.task = T_FREED;
        (u.think, u.timer) = (0, 0);
        self.stats.freed += 1;
    }
    /// Der Freigelassene hat die Treppe erreicht
    pub fn gone_home(&mut self, u: &Unit) {
        let fame = (3.0 + 0.4 * u.level as f32) * (1.0 - self.fame / 125.0);
        if u.usage & BROKEN == 0 {
            self.add_fame(F_FREED, fame);
            return self.event(E_FREED, u.x, u.z, u.kind as f32);
        }
        if rng(&mut self.rng) % 100 < 46 {
            self.grudges.push(Grudge { kind: u.kind, level: u.level });
            self.event(E_VOW, u.x, u.z, u.kind as f32);
        } else {
            self.add_fame(F_TORTURED, fame * 2.5);
            self.event(E_HORROR, u.x, u.z, u.kind as f32);
        }
    }
    /// Rächer schließen sich der nächsten Gruppe an
    pub fn send_avengers(&mut self, x: f32, z: f32) -> u32 {
        let k = self.grudges.len().min(2);
        for g in self.grudges.drain(..k).collect::<Vec<_>>() {
            self.add_unit(g.kind, (g.level + 2).min(MAX_LEVEL), x, z);
            let u = self.units.last_mut().unwrap();
            u.extra = u.max_hp() * 0.35;
            u.hp = u.max_hp();
            u.usage = AVENGER;
            self.event(E_AVENGER, x, z, g.kind as f32);
        }
        k as u32
    }

    /// Einmal je Tick nach allen Einheiten
    pub fn rituals(&mut self) {
        let n = self.n;
        // Verwaiste Plätze freigeben
        if self.tick % 60 == 0 && self.room_tiles[R_TORTURE as usize] > 0 {
            for t in 0..n * n {
                if self.room[t] == R_TORTURE && self.store[t] > 0 {
                    let used = self.units.iter().any(|u| (u.task == T_BOUND && u.at(n) == t) || (matches!(u.task, T_LEAD | T_BOUND) && u.tile as usize == t && u.kind < 16));
                    if !used {
                        self.store[t] = 0;
                        self.objs = true;
                    }
                }
            }
        }
    }

    /// Freizeit und Arbeit in den neuen Räumen
    pub fn plan_ritual(&self, u: &Unit, at: usize) -> Option<(u8, usize, Vec<u16>)> {
        let n = self.n;
        if u.kind == DOMINA && self.room_tiles[R_TORTURE as usize] > 0 && (u.mood < 70.0 || hash(u.id as usize + 9, (self.tick / 1400) as usize) % 100 < 28) {
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.room[t] == R_TORTURE && self.device(t) && self.store[t] == 0 && self.claims[t] == 0).then_some(0)) {
                return Some((T_BOUND, t, p));
            }
        }
        if matches!(u.kind, ZELLENGEIST | DOMINA) && !self.stock.racks.is_empty() {
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.stock.racks.contains(&t) && self.claims[t] == 0).then_some(0)) {
                return Some((T_TORMENT, t, p));
            }
        }
        None
    }
}
