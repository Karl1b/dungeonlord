//! Kompost: Leichen stapeln sich, verrotten und werden zu Dünger. Den tragen Wühler in den Growroom.
use crate::defs::*;
use crate::nav::*;
use crate::wirtschaft::*;
use crate::world::*;

/// Je Feld: so viele Leichen (unteres Byte) und Portionen Dünger (oberes Byte)
pub const BODIES: u16 = 4;
pub const DUNG: u16 = 6;
/// Dünger aus einer Leiche, Ernten je Portion
const YIELD: u16 = 2;
pub const LASTS: u16 = 2;

impl World {
    pub fn compost(&mut self) {
        if self.tick % 36 != 9 || self.room_tiles[R_COMPOST as usize] == 0 {
            return;
        }
        for t in 0..self.n * self.n {
            if self.room[t] != R_COMPOST {
                continue;
            }
            let (body, dung) = split(self.store[t]);
            if body == 0 || dung + YIELD > DUNG {
                continue;
            }
            let k = 6.5 * self.rooms[self.room_id[t] as usize].eff;
            if self.work[t] as f32 + k < 200.0 {
                self.work[t] += k as u8;
                continue;
            }
            self.work[t] = 0;
            self.store[t] = (body - 1) + ((dung + YIELD) << 8);
            self.stats.dung += YIELD as u32;
            self.objs = true;
            self.event(E_DUNG, (t % self.n) as f32 + 0.5, (t / self.n) as f32 + 0.5, 0.0);
        }
    }
    /// Beete ohne Dünger
    pub fn barren(&self, t: usize) -> bool {
        self.room[t] == R_GROW && self.store[t] >> 8 == 0
    }
    pub fn bring_dung(&self, at: usize) -> Option<(usize, Vec<u16>)> {
        nearest(self.n, &self.map, at, FAR, |t, _| (self.barren(t) && self.claims[t] < 2).then_some(self.claims[t] as u16 * 4))
    }
    pub fn bring_body(&self, at: usize) -> Option<(usize, Vec<u16>)> {
        nearest(self.n, &self.map, at, FAR, |t, _| (self.room[t] == R_COMPOST && self.store[t] & 255 < BODIES).then(|| 3 * (self.store[t] & 255)))
    }
}
