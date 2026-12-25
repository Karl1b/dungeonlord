//! Elemente: Feuer brennt nach, Eis bremst und friert ein, Blitz springt über. Dazu Einheiten, die durch die Luft geschleudert werden.
use crate::defs::*;
use crate::kampf::*;
use crate::nav::*;
use crate::world::*;

pub const PHYS: u8 = 0;
pub const FIRE: u8 = 1;
pub const ICE: u8 = 2;
pub const BOLT: u8 = 3;
pub const ELEMENTS: usize = 4;

/// Faktor auf Elementschaden je Art: unter 1 widersteht sie, über 1 ist sie anfällig. Gegenstück: RESIST in web/protokoll.js
pub fn resist(kind: u8, el: u8) -> f32 {
    let (f, i, b) = match kind {
        DAEMON => (0.25, 1.5, 1.0),
        MORCHLING => (1.5, 0.8, 1.0),
        ROSTKNECHT => (0.7, 1.0, 1.6),
        ZELLENGEIST => (1.0, 0.4, 1.3),
        NACHTMAHR => (0.7, 0.8, 1.3),
        HEXER => (1.0, 1.2, 0.5),
        HEXE => (1.4, 1.0, 0.8),
        DUNKELRITTER => (1.0, 0.7, 1.4),
        SCHRAT => (1.3, 0.8, 1.0),
        ORK => (1.0, 0.7, 1.2),
        SCHURKE => (1.2, 1.2, 1.0),
        KNIGHT | SOLDIER | RITTER => (1.0, 1.0, 1.35),
        PALADIN => (0.8, 1.0, 1.35),
        ARCHER => (1.35, 1.0, 1.0),
        THIEF => (1.0, 1.35, 1.0),
        HEALER | PRIEST => (1.3, 1.0, 0.9),
        DIGGER => (1.0, 0.7, 1.3),
        MAGE => (0.7, 0.7, 0.7),
        ANGEL => (0.9, 1.3, 0.6),
        UNICORN => (0.9, 0.8, 0.7),
        ARCHANGEL => (0.7, 1.0, 0.5),
        _ => (1.0, 1.0, 1.0),
    };
    match el { FIRE => f, ICE => i, BOLT => b, _ => 1.0 }
}

/// Zwei Koordinaten in Sechzehnteln in einer Zahl, die f32 noch genau darstellt
pub fn pack_spot(x: f32, z: f32) -> f32 {
    ((z * 16.0) as u32 * 2048 + (x * 16.0) as u32) as f32
}

impl Unit {
    /// Was von einem Elementtreffer ankommt: Art, Schutz der Gruppe, Ausrüstung
    pub fn weak(&self, el: u8) -> f32 {
        if el == PHYS {
            return 1.0;
        }
        let ward = if self.ward_el == el { 1.0 - self.ward } else if matches!((self.ward_el, el), (FIRE, ICE) | (ICE, FIRE)) { 1.25 } else { 1.0 };
        resist(self.kind, el) * ward * if self.rank == crate::erzaehler::ELITE { 0.65 } else { 1.0 } * (1.0 - self.perk.ward[el as usize & 3])
    }
}

impl World {
    /// Elementschaden samt Nachwirkung
    pub fn sear(&mut self, us: &mut [Unit], j: usize, dmg: f32, by: u32, el: u8) {
        if el == PHYS || dmg <= 0.0 || us[j].hp <= 0.0 || self.finale.n > 0 {
            return;
        }
        let k = us[j].weak(el);
        let (x, z) = (us[j].x, us[j].z);
        self.event(E_ELEM, x, z, el as f32 + if k > 1.15 { 10.0 } else if k < 0.75 { 20.0 } else { 0.0 });
        self.hurt(us, j, dmg * k, by);
        if us[j].hp <= 0.0 || self.finale.n > 0 {
            return;
        }
        self.afflict(us, j, dmg * k, by, el);
    }
    /// Nur die Nachwirkung
    pub fn afflict(&mut self, us: &mut [Unit], j: usize, dmg: f32, by: u32, el: u8) {
        let k = us[j].weak(el);
        if k < 0.35 || us[j].hp <= 0.0 {
            return;
        }
        let big = crate::arten::heavy(us[j].kind) || us[j].id == self.nemesis;
        let (x, z) = (us[j].x, us[j].z);
        let u = &mut us[j];
        match el {
            FIRE => (u.burn, u.burn_d, u.burn_by) = (70, (1.0 + dmg * 0.1).max(u.burn_d * (u.burn > 0) as u8 as f32), by),
            ICE => {
                u.chill = 60;
                u.slow = u.slow.max(if u.kind == LORD { 24 } else { 45 });
                u.frost += 1;
                // Beim dritten Treffer friert er ein
                if u.frost >= if big || u.kind == LORD { 5 } else { 3 } {
                    u.frost = 0;
                    u.combo = 0;
                    u.begin(C_STAGGER, if big || u.kind == LORD { 12 } else { 26 });
                    self.event(E_FREEZE, x, z, us[j].kind as f32);
                }
            }
            BOLT => {
                u.shock = 8;
                if !big && u.kind != LORD && !matches!(u.act, C_OPEN | C_DOWN | C_STAGGER | C_CRIT | C_ROLL) {
                    u.combo = 0;
                    u.begin(C_FLINCH, 7);
                }
                // Der Funke springt auf den Nächsten über
                let side = hero(u.kind);
                let next = (0..us.len()).filter(|&k| k != j && hero(us[k].kind) == side && self.zappable(&us[k])).map(|k| ((us[k].x - x).hypot(us[k].z - z), k)).filter(|q| q.0 < 1.25).min_by(|a, b| a.0.total_cmp(&b.0));
                if let Some((_, k)) = next {
                    let (tx, tz) = (us[k].x, us[k].z);
                    self.event(E_ARC, x, z, pack_spot(tx, tz));
                    us[k].shock = 6;
                    let d = dmg * 0.45 * us[k].weak(BOLT);
                    self.hurt(us, k, d, by);
                }
            }
            _ => {}
        }
    }
    pub fn zappable(&self, o: &Unit) -> bool {
        o.hp > 0.0 && !o.held && if hero(o.kind) { o.foe() } else { !o.fainted() && (o.kind != LORD || matches!(self.lord.state, EGO | RETURN)) }
    }

    /// Nachbrennen und Abklingen, einmal je Tick
    pub fn smoulder(&mut self, us: &mut [Unit]) {
        for j in 0..us.len() {
            let u = &mut us[j];
            u.shock = u.shock.saturating_sub(1);
            if u.chill > 0 {
                u.chill -= 1;
                if u.chill == 0 {
                    u.frost = 0;
                }
            }
            if u.burn > 0 {
                u.burn -= 1;
                if self.map[u.at(self.n)] == WATER {
                    u.burn = 0;
                }
                if u.burn % 10 == 0 && u.hp > 0.0 && self.zappable(&us[j]) {
                    let (d, by) = (us[j].burn_d, us[j].burn_by);
                    self.hurt(us, j, d, by);
                }
            }
            if us[j].fling > 0 && us[j].fling != SMASHED {
                us[j].fling -= 1;
            }
            if us[j].fling == SMASHED {
                us[j].fling = 0;
                if us[j].hp > 0.0 {
                    let (x, z) = (us[j].x, us[j].z);
                    self.event(E_SMASH, x, z, us[j].kind as f32);
                    us[j].begin(C_DOWN, 60);
                    us[j].hold = 3;
                    self.hurt(us, j, 26.0, 0);
                }
            }
        }
    }
    /// Schleudert eine Einheit in Richtung (dx, dz), bis eine Mauer sie aufhält
    pub fn hurl(&mut self, u: &mut Unit, dx: f32, dz: f32) {
        (u.gx, u.gz, u.fling, u.combo) = (dx * 0.2, dz * 0.2, 60, 0);
        (u.dx, u.dz) = (-dx, -dz);
        u.begin(C_DOWN, 90);
    }
    /// Ein Tick Flug in kleinen Schritten. Läuft in der parallelen Bewegung, daher ohne Ereignisse.
    pub fn soar(&self, u: &mut Unit) {
        for _ in 0..3 {
            let (ox, oz) = (u.x, u.z);
            slide(self.n, &self.map, &mut u.x, &mut u.z, u.gx, u.gz, 0.08, false);
            if (u.x - ox).hypot(u.z - oz) < u.gx.hypot(u.gz) * 0.5 {
                u.fling = SMASHED;
                return;
            }
        }
    }
}
/// Gerade an eine Mauer geprallt
pub const SMASHED: u8 = 255;
