//! Kraut: wächst im Growroom, hängt im Trockenraum, geht danach nach draußen zu den Helden oder in die eigene Wirtschaft.
use crate::ai::*;
use crate::defs::*;
use crate::gemuet::*;
use crate::halle::hash;
use crate::nav::*;
use crate::wirtschaft::*;
use crate::world::*;

/// Reif ab so vielen Wuchsstufen, dann gibt eine Pflanze so viele Bündel
pub const RIPE: u16 = 3;
pub const CROP: u16 = 2;
/// Bündel je Feld im Trockenraum und Dosen je Tisch in der Wirtschaft
pub const DRY_CAP: u16 = 6;
pub const JAR_CAP: u8 = 12;
/// So viel trägt ein Wühler auf einmal zum Eingang und das zahlt ein Held je Bündel
pub const BALE: u16 = 4;
pub const EXPORT: u32 = 40;
/// Gedüngtes Kraut ist Premium. In `jar` steht im Trockenraum, wie viel davon feucht (unteres Halbbyte) und trocken ist, in der Wirtschaft normal und Premium.
pub const PREMIUM: u32 = 95;
/// Wirkung einer Tüte in Ticks und Obergrenze
const HIGH: u16 = 20 * 75;
const HIGH_MAX: u16 = 20 * 180;
/// Ab dieser Gewöhnung ist eine Kreatur süchtig
pub const HOOKED: f32 = 55.0;
/// So lange bleibt man danach friedlich, bei Premium fast doppelt so lange. Wer nur daneben steht, kürzer.
pub const MELLOW: u16 = 20 * 240;
pub const HAZE: u16 = 20 * 45;
/// So lange dauert der Entzug
const COLD: u16 = 20 * 150;

impl Unit {
    pub fn hooked(&self) -> bool {
        self.habit >= HOOKED
    }
    /// Süchtig und gerade ohne
    pub fn craving(&self) -> bool {
        self.cold > 0 && self.high == 0
    }
}

impl World {
    /// Schalthebel: nordwestliche Ecke eines Trockenraums. Gleiche Regel in web/main.js (hebel).
    pub fn lever(&self, t: usize) -> bool {
        self.room[t] == R_DRY && self.room[t - 1] != R_DRY && self.room[t - self.n] != R_DRY
    }
    /// Hebel am Gefängnis, gleiche Ecke
    pub fn latch(&self, t: usize) -> bool {
        self.room[t] == R_PRISON && self.room[t - 1] != R_PRISON && self.room[t - self.n] != R_PRISON
    }
    /// Wachsen und trocknen
    pub fn garden(&mut self) {
        if self.tick % 36 != 0 || self.room_tiles[R_GROW as usize] + self.room_tiles[R_DRY as usize] == 0 {
            return;
        }
        for t in 0..self.n * self.n {
            let r = self.room[t];
            let (wet, dry) = split(self.store[t]);
            let k = match r {
                // Mit Dünger geht es fast dreimal so schnell
                R_GROW if wet < RIPE => if dry > 0 { 12.5 } else { 4.6 },
                R_DRY if wet > 0 => 9.0,
                _ => continue,
            } * self.rooms[self.room_id[t] as usize].eff;
            if (self.work[t] as f32 + k) < 200.0 {
                self.work[t] += k as u8;
                continue;
            }
            self.work[t] = 0;
            if r == R_GROW {
                self.store[t] += 1;
            } else {
                self.store[t] = (wet - 1) + ((dry + 1) << 8);
                if self.jar[t] & 15 > 0 {
                    self.jar[t] += 15;
                }
            }
            self.objs = true;
        }
    }
    pub fn count_kraut(&self, s: &mut Stock) {
        (s.dry, s.dry_free, s.jars, s.jar_free, s.market) = (0, 0, 0, 0, false);
        if self.room_tiles[R_DRY as usize] + self.room_tiles[R_TAVERN as usize] == 0 {
            return;
        }
        for t in 0..self.n * self.n {
            match self.room[t] {
                R_DRY => {
                    let (a, b) = split(self.store[t]);
                    s.dry += b as u32;
                    s.dry_free += DRY_CAP.saturating_sub(a + b) as u32;
                }
                R_TAVERN if self.jar_place(t) => {
                    let k = (self.jar[t] & 15) + (self.jar[t] >> 4);
                    s.jars += k as u32;
                    s.jar_free += JAR_CAP.saturating_sub(k) as u32;
                }
                _ => {}
            }
        }
        // Unterwegs zu den Käufern ist es nur ruhig, wenn gerade niemand angreift
        s.market = !self.raid && !self.danger && !self.units.iter().any(|u| u.threat()) && self.stairs.iter().any(|&t| self.dh[t as usize] != FAR);
        if s.dry > 0 && !self.to_bar && self.stairs.iter().all(|&t| self.dh[t as usize] == FAR) {
            s.stuck = true;
        } else {
            s.stuck = false;
        }
    }
    /// Lohnt es sich, getrocknetes Kraut von der Leine zu nehmen?
    pub fn kraut_out(&self) -> bool {
        if self.to_bar { self.stock.jar_free > 0 } else { self.stock.market }
    }
    /// Ziel für ein Bündel. fresh: noch feucht
    pub fn bring_kraut(&self, at: usize, fresh: bool) -> Option<(u8, usize, Vec<u16>)> {
        let n = self.n;
        if !fresh && self.to_bar {
            let free = nearest(n, &self.map, at, FAR, |t, _| (self.jar_place(t) && self.jar_room(t) > 0).then_some(0));
            if let Some((t, p)) = free.and_then(|(t, _)| self.behind_bar(at, t)) {
                return Some((T_STOW, t, p));
            }
        }
        if !fresh && !self.to_bar && self.stock.market {
            if let Some((t, p)) = nearest(n, &self.map, at, FAR, |t, _| (self.map[t] == STAIRS).then_some(0)) {
                return Some((T_SELL, t, p));
            }
        }
        nearest(n, &self.map, at, FAR, |t, _| {
            let (a, b) = split(self.store[t]);
            (self.room[t] == R_DRY && a + b < DRY_CAP).then_some((a + b) / 2)
        }).map(|(t, p)| (T_STOW, t, p))
    }
    pub fn jar_room(&self, t: usize) -> u8 {
        JAR_CAP.saturating_sub((self.jar[t] & 15) + (self.jar[t] >> 4))
    }
    /// Wühler ist am Eingang der Helden angekommen
    pub fn sell_kraut(&mut self, u: &mut Unit) {
        u.anim = A_WORK;
        u.timer += 1;
        if u.timer < 40 {
            return;
        }
        if self.map[u.at(self.n)] == STAIRS && u.pack.first().is_some_and(|d| d.kind == G_KRAUT) {
            let d = u.pack.remove(0);
            let k = d.n as u32;
            let gold = k * if d.item.tier > 0 { PREMIUM } else { EXPORT };
            self.stats.sold += k;
            self.stats.sold_p += if d.item.tier > 0 { k } else { 0 };
            self.income(gold);
            self.stats.export += gold;
            self.buzz = (self.buzz + k as u16).min(60);
            self.event(E_SOLD, u.x, u.z, gold as f32);
        }
        u.idle();
    }

    /// Eine Tüte ist geraucht. Premium wirkt länger und hebt die Laune stärker.
    pub fn puff(u: &mut Unit, fine: bool) {
        u.high = (u.high + if fine { HIGH * 9 / 5 } else { HIGH }).min(if fine { HIGH_MAX * 3 / 2 } else { HIGH_MAX });
        u.cold = 0;
        u.habit = (u.habit + if u.has(TR_GLUTTON) { 24.0 } else if u.has(TR_BUSY) { 10.0 } else { 16.0 }).min(100.0);
        u.mellow = u.mellow.max(if fine { MELLOW * 7 / 4 } else { MELLOW });
        u.spite = (u.spite - if fine { 32.0 } else { 22.0 }).max(0.0);
        u.mood = (u.mood + if fine { 34.0 } else { 22.0 }).min(100.0);
        u.fine = false;
        if u.want == W_KRAUT {
            please(u);
        }
    }
    /// Rausch, Gewöhnung und Entzug, je Kreatur und Tick
    pub fn stoned(u: &mut Unit) -> bool {
        u.mellow = u.mellow.saturating_sub(1);
        if u.high > 0 {
            u.high -= 1;
            u.mood = (u.mood + 0.014).min(100.0);
            // Kraut macht hungrig
            u.hunger = (u.hunger + 0.008).min(90.0f32.max(u.hunger));
            if u.high == 0 && u.hooked() {
                u.cold = COLD;
                return true;
            }
        } else if u.cold > 0 {
            u.cold -= 1;
            u.mood = (u.mood - 0.012).max(12.0f32.min(u.mood));
            if u.cold == 0 {
                // Überstanden, vorerst
                u.habit = HOOKED * 0.5;
                if u.want == W_KRAUT {
                    u.want = 0;
                }
            }
        } else {
            u.habit = (u.habit - 0.001).max(0.0);
        }
        false
    }
    /// Raucht der Held am Treffpunkt gerade?
    pub fn smoke_break(&self, u: &Unit) -> bool {
        hash(u.id as usize * 5 + 3, (self.tick / 260) as usize) % 100 < if self.buzz > 0 { 55 } else { 22 }
    }
}
